BEGIN;

-- ============================================================================
-- Migration: Foco de 4 Assuntos no Servidor e Validação Direta do Sanduíche
-- Data: 2026-12-14
-- ============================================================================

-- 1. Helper privado para resolver a disciplina raiz de um nó na taxonomia
CREATE OR REPLACE FUNCTION papiragram_private.resolve_node_discipline_id(p_node_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  WITH RECURSIVE tree AS (
    SELECT id, parent_id, level
    FROM public.taxonomy_nodes
    WHERE id = p_node_id
    UNION ALL
    SELECT tn.id, tn.parent_id, tn.level
    FROM public.taxonomy_nodes tn
    JOIN tree t ON t.parent_id = tn.id
  )
  SELECT id
  FROM tree
  ORDER BY level ASC, id ASC
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION papiragram_private.resolve_node_discipline_id(uuid) FROM PUBLIC, anon, authenticated;

-- 2. get_for_you_queue:
--    - Mantém até 4 assuntos em user_node_fsrs.focus_state = 'active' no edital ativo
--    - Gira automaticamente quando atinge consolidacao/dominado/perito ou esgota questões fora da quarentena
--    - Preenche vagas livres seguindo P1 -> P2 -> P3 e priority_order
--    - Em sessões longas (12/dia atingido nos 4 em foco), alimenta via escape_cards sem travar o Feed
--    - Prioriza due_revisions + focus_cards antes de escape_cards e reinforce_cards
CREATE OR REPLACE FUNCTION public.get_for_you_queue(
  p_limit integer DEFAULT 10,
  p_exclude_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_template_id uuid;
  v_profile_tz text := 'America/Sao_Paulo';
  v_tz text := 'America/Sao_Paulo';
  v_today date;
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 10), 1), 30);
  v_rev_cap integer;
  v_cards jsonb := '[]'::jsonb;
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
  v_preferred_boards text[] := '{}'::text[];
  v_has_preferred_boards boolean := false;
  v_has_active_nodes boolean := false;
  v_active_cnt integer := 0;
  v_slots integer := 0;
  v_rec record;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  SELECT active_exam_template_id, COALESCE(NULLIF(timezone, ''), 'America/Sao_Paulo')
  INTO v_template_id, v_profile_tz
  FROM public.papiragram_profiles
  WHERE user_id = v_user_id;

  v_tz := public.resolve_safe_tz(NULL, v_profile_tz);
  v_today := (now() AT TIME ZONE v_tz)::date;

  IF v_template_id IS NULL THEN
    SELECT id INTO v_template_id
    FROM public.exam_templates
    WHERE is_active = true
    ORDER BY id ASC
    LIMIT 1;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.user_active_nodes uan
    WHERE uan.user_id = v_user_id
      AND uan.template_id = v_template_id
  ) INTO v_has_active_nodes;

  SELECT COALESCE(
    ARRAY(
      SELECT DISTINCT public.papiragram_normalize_banca(b)
      FROM unnest(oc.boards) AS b
      WHERE public.papiragram_normalize_banca(b) IS NOT NULL
    ),
    '{}'::text[]
  )
  INTO v_preferred_boards
  FROM papiragram_private.onboarding_completion oc
  WHERE oc.user_id = v_user_id
    AND NOT oc.skipped;

  v_preferred_boards := COALESCE(v_preferred_boards, '{}'::text[]);
  v_has_preferred_boards := COALESCE(cardinality(v_preferred_boards), 0) > 0;
  v_rev_cap := GREATEST(1, FLOOR(v_limit * 0.40)::integer);

  -- Giro automático dos 4 slots de foco ativo (apenas dentro do edital ativo)
  IF v_template_id IS NOT NULL THEN
    WITH node_counts AS (
      SELECT
        etn.node_id,
        etn.priority_order,
        COALESCE(etn.editorial_tier, 'P2') AS editorial_tier,
        COUNT(fc.id) FILTER (
          WHERE fc.status = 'aprovado'
            AND public.papiragram_card_matches_catalog_policy(
              fc.card_type::text, fc.content_payload, fc.dossier_id, true, v_v2_only
            )
        ) AS q_cnt,
        COUNT(fc.id) FILTER (
          WHERE fc.status = 'aprovado'
            AND fc.card_type = 'carousel'
            AND (NOT v_v2_only OR fc.dossier_id IS NOT NULL)
        ) AS c_cnt,
        COUNT(fc.id) FILTER (
          WHERE fc.status = 'aprovado'
            AND fc.card_type = 'short_post'
            AND (NOT v_v2_only OR fc.dossier_id IS NOT NULL)
        ) AS s_cnt
      FROM public.exam_template_nodes etn
      LEFT JOIN public.feed_cards fc ON fc.primary_node_id = etn.node_id
      WHERE etn.template_id = v_template_id
        AND (
          NOT v_has_active_nodes
          OR EXISTS (
            SELECT 1
            FROM public.user_active_nodes uan
            WHERE uan.user_id = v_user_id
              AND uan.template_id = v_template_id
              AND uan.node_id = etn.node_id
          )
        )
      GROUP BY etn.node_id, etn.priority_order, etn.editorial_tier
    ),
    p3_check AS (
      SELECT
        COUNT(*) FILTER (WHERE q_cnt >= 6 AND c_cnt >= 2 AND s_cnt >= 1) AS p3_ready_cnt,
        COUNT(*) FILTER (WHERE q_cnt >= 6) AS obj6_cnt,
        COUNT(*) FILTER (WHERE q_cnt >= 3) AS obj3_cnt
      FROM node_counts
    ),
    eligible_nodes AS (
      SELECT nc.node_id
      FROM node_counts nc, p3_check pc
      WHERE (
        v_obj_only AND (
          (pc.obj6_cnt >= 4 AND nc.q_cnt >= 6)
          OR (pc.obj6_cnt < 4 AND pc.obj3_cnt >= 1 AND nc.q_cnt >= 3)
          OR (pc.obj6_cnt < 4 AND pc.obj3_cnt = 0 AND nc.q_cnt >= 1)
        )
      ) OR (
        NOT v_obj_only AND (
          (pc.p3_ready_cnt >= 4 AND nc.q_cnt >= 6 AND nc.c_cnt >= 2 AND nc.s_cnt >= 1)
          OR (pc.p3_ready_cnt < 4 AND nc.q_cnt >= 3 AND (nc.c_cnt + nc.s_cnt) >= 1)
        )
      )
    ),
    last_seen AS (
      SELECT DISTINCT ON (uci.card_id)
        uci.card_id,
        uci.is_correct,
        uci.answered_at
      FROM public.user_card_interactions uci
      WHERE uci.user_id = v_user_id
        AND uci.invalidated_at IS NULL
      ORDER BY uci.card_id, uci.answered_at DESC, uci.id DESC
    ),
    available_nodes AS (
      SELECT DISTINCT fc.primary_node_id AS node_id
      FROM public.feed_cards fc
      JOIN eligible_nodes en ON en.node_id = fc.primary_node_id
      LEFT JOIN last_seen ls ON ls.card_id = fc.id
      WHERE fc.status = 'aprovado'
        AND public.papiragram_card_matches_catalog_policy(
          fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
        )
        AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
        AND (
          ls.card_id IS NULL
          OR (fc.card_type = 'question' AND ls.is_correct IS TRUE AND ls.answered_at <= now() - interval '72 hours')
          OR (fc.card_type = 'question' AND ls.is_correct IS FALSE AND ls.answered_at <= now() - interval '12 hours')
          OR (fc.card_type <> 'question' AND ls.answered_at <= now() - interval '14 days')
        )
    )
    UPDATE public.user_node_fsrs unf
    SET focus_state = 'queued'::public.node_focus_state_enum
    WHERE unf.user_id = v_user_id
      AND unf.focus_state = 'active'::public.node_focus_state_enum
      AND (
        NOT EXISTS (SELECT 1 FROM available_nodes an WHERE an.node_id = unf.node_id)
        OR EXISTS (
          SELECT 1
          FROM public.papiragram_topic_progress ptp
          WHERE ptp.user_id = v_user_id
            AND ptp.node_id = unf.node_id
            AND COALESCE(ptp.analytics_topic->>'stage', 'novo') IN ('consolidacao', 'dominado', 'perito')
        )
      );

    -- Garante teto máximo de 4 assuntos ativos mantendo os mais prioritários
    WITH ranked_active AS (
      SELECT
        unf.node_id,
        row_number() OVER (
          ORDER BY
            CASE WHEN COALESCE(ptd.valid_count, 0) < 12 THEN 0 ELSE 1 END ASC,
            CASE COALESCE(etn.editorial_tier, 'P2')
              WHEN 'P1' THEN 1 WHEN 'P2' THEN 2 WHEN 'P3' THEN 3 ELSE 4
            END ASC,
            COALESCE(etn.priority_order, 100) ASC,
            unf.node_id ASC
        ) AS rn
      FROM public.user_node_fsrs unf
      LEFT JOIN public.exam_template_nodes etn
        ON etn.template_id = v_template_id AND etn.node_id = unf.node_id
      LEFT JOIN public.papiragram_topic_day ptd
        ON ptd.user_id = v_user_id AND ptd.node_id = unf.node_id AND ptd.study_date = v_today
      WHERE unf.user_id = v_user_id
        AND unf.focus_state = 'active'::public.node_focus_state_enum
    )
    UPDATE public.user_node_fsrs unf
    SET focus_state = 'queued'::public.node_focus_state_enum
    FROM ranked_active ra
    WHERE unf.user_id = v_user_id
      AND unf.node_id = ra.node_id
      AND ra.rn > 4;

    SELECT COUNT(*)::integer INTO v_active_cnt
    FROM public.user_node_fsrs unf
    WHERE unf.user_id = v_user_id
      AND unf.focus_state = 'active'::public.node_focus_state_enum;

    v_slots := GREATEST(0, 4 - COALESCE(v_active_cnt, 0));

    IF v_slots > 0 THEN
      FOR v_rec IN (
        WITH node_counts AS (
          SELECT
            etn.node_id,
            etn.priority_order,
            COALESCE(etn.editorial_tier, 'P2') AS editorial_tier,
            COUNT(fc.id) FILTER (
              WHERE fc.status = 'aprovado'
                AND public.papiragram_card_matches_catalog_policy(
                  fc.card_type::text, fc.content_payload, fc.dossier_id, true, v_v2_only
                )
            ) AS q_cnt,
            COUNT(fc.id) FILTER (
              WHERE fc.status = 'aprovado'
                AND fc.card_type = 'carousel'
                AND (NOT v_v2_only OR fc.dossier_id IS NOT NULL)
            ) AS c_cnt,
            COUNT(fc.id) FILTER (
              WHERE fc.status = 'aprovado'
                AND fc.card_type = 'short_post'
                AND (NOT v_v2_only OR fc.dossier_id IS NOT NULL)
            ) AS s_cnt
          FROM public.exam_template_nodes etn
          LEFT JOIN public.feed_cards fc ON fc.primary_node_id = etn.node_id
          WHERE etn.template_id = v_template_id
            AND (
              NOT v_has_active_nodes
              OR EXISTS (
                SELECT 1
                FROM public.user_active_nodes uan
                WHERE uan.user_id = v_user_id
                  AND uan.template_id = v_template_id
                  AND uan.node_id = etn.node_id
              )
            )
          GROUP BY etn.node_id, etn.priority_order, etn.editorial_tier
        ),
        p3_check AS (
          SELECT
            COUNT(*) FILTER (WHERE q_cnt >= 6 AND c_cnt >= 2 AND s_cnt >= 1) AS p3_ready_cnt,
            COUNT(*) FILTER (WHERE q_cnt >= 6) AS obj6_cnt,
            COUNT(*) FILTER (WHERE q_cnt >= 3) AS obj3_cnt
          FROM node_counts
        ),
        eligible_nodes AS (
          SELECT nc.node_id, nc.priority_order, nc.editorial_tier
          FROM node_counts nc, p3_check pc
          WHERE (
            v_obj_only AND (
              (pc.obj6_cnt >= 4 AND nc.q_cnt >= 6)
              OR (pc.obj6_cnt < 4 AND pc.obj3_cnt >= 1 AND nc.q_cnt >= 3)
              OR (pc.obj6_cnt < 4 AND pc.obj3_cnt = 0 AND nc.q_cnt >= 1)
            )
          ) OR (
            NOT v_obj_only AND (
              (pc.p3_ready_cnt >= 4 AND nc.q_cnt >= 6 AND nc.c_cnt >= 2 AND nc.s_cnt >= 1)
              OR (pc.p3_ready_cnt < 4 AND nc.q_cnt >= 3 AND (nc.c_cnt + nc.s_cnt) >= 1)
            )
          )
        ),
        last_seen AS (
          SELECT DISTINCT ON (uci.card_id)
            uci.card_id,
            uci.is_correct,
            uci.answered_at
          FROM public.user_card_interactions uci
          WHERE uci.user_id = v_user_id
            AND uci.invalidated_at IS NULL
          ORDER BY uci.card_id, uci.answered_at DESC, uci.id DESC
        ),
        available_nodes AS (
          SELECT DISTINCT
            fc.primary_node_id AS node_id,
            COALESCE(
              uan.discipline_id,
              fc.discipline_id,
              papiragram_private.resolve_node_discipline_id(fc.primary_node_id)
            ) AS discipline_id
          FROM public.feed_cards fc
          JOIN eligible_nodes en ON en.node_id = fc.primary_node_id
          LEFT JOIN public.user_active_nodes uan
            ON uan.user_id = v_user_id AND uan.template_id = v_template_id AND uan.node_id = fc.primary_node_id
          LEFT JOIN last_seen ls ON ls.card_id = fc.id
          WHERE fc.status = 'aprovado'
            AND public.papiragram_card_matches_catalog_policy(
              fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
            )
            AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
            AND (
              ls.card_id IS NULL
              OR (fc.card_type = 'question' AND ls.is_correct IS TRUE AND ls.answered_at <= now() - interval '72 hours')
              OR (fc.card_type = 'question' AND ls.is_correct IS FALSE AND ls.answered_at <= now() - interval '12 hours')
              OR (fc.card_type <> 'question' AND ls.answered_at <= now() - interval '14 days')
            )
        )
        SELECT
          en.node_id,
          an.discipline_id
        FROM eligible_nodes en
        JOIN available_nodes an ON an.node_id = en.node_id
        LEFT JOIN public.user_node_fsrs unf
          ON unf.user_id = v_user_id AND unf.node_id = en.node_id
        LEFT JOIN public.papiragram_topic_progress ptp
          ON ptp.user_id = v_user_id AND ptp.node_id = en.node_id
        LEFT JOIN public.papiragram_topic_day ptd
          ON ptd.user_id = v_user_id AND ptd.node_id = en.node_id AND ptd.study_date = v_today
        LEFT JOIN public.user_active_nodes uan
          ON uan.user_id = v_user_id AND uan.template_id = v_template_id AND uan.node_id = en.node_id
        WHERE COALESCE(unf.focus_state::text, 'queued') = 'queued'
          AND COALESCE(ptp.analytics_topic->>'stage', 'novo') NOT IN ('consolidacao', 'dominado', 'perito')
          AND an.discipline_id IS NOT NULL
        ORDER BY
          CASE WHEN COALESCE(ptd.valid_count, 0) < 12 THEN 0 ELSE 1 END ASC,
          CASE en.editorial_tier WHEN 'P1' THEN 1 WHEN 'P2' THEN 2 WHEN 'P3' THEN 3 ELSE 4 END ASC,
          en.priority_order ASC,
          uan.created_at ASC NULLS LAST,
          en.node_id ASC
        LIMIT v_slots
      )
      LOOP
        INSERT INTO public.user_node_fsrs (user_id, node_id, discipline_id, focus_state)
        VALUES (v_user_id, v_rec.node_id, v_rec.discipline_id, 'active'::public.node_focus_state_enum)
        ON CONFLICT (user_id, node_id) DO UPDATE
        SET focus_state = 'active'::public.node_focus_state_enum
        WHERE public.user_node_fsrs.focus_state = 'queued'::public.node_focus_state_enum;
      END LOOP;
    END IF;
  END IF;

  WITH node_counts AS (
    SELECT
      etn.node_id,
      etn.priority_order,
      COALESCE(etn.editorial_tier, 'P2') AS editorial_tier,
      COUNT(fc.id) FILTER (
        WHERE fc.status = 'aprovado'
          AND public.papiragram_card_matches_catalog_policy(
            fc.card_type::text, fc.content_payload, fc.dossier_id, true, v_v2_only
          )
      ) AS q_cnt,
      COUNT(fc.id) FILTER (
        WHERE fc.status = 'aprovado'
          AND fc.card_type = 'carousel'
          AND (NOT v_v2_only OR fc.dossier_id IS NOT NULL)
      ) AS c_cnt,
      COUNT(fc.id) FILTER (
        WHERE fc.status = 'aprovado'
          AND fc.card_type = 'short_post'
          AND (NOT v_v2_only OR fc.dossier_id IS NOT NULL)
      ) AS s_cnt
    FROM public.exam_template_nodes etn
    LEFT JOIN public.feed_cards fc ON fc.primary_node_id = etn.node_id
    WHERE etn.template_id = v_template_id
      AND (
        NOT v_has_active_nodes
        OR EXISTS (
          SELECT 1
          FROM public.user_active_nodes uan
          WHERE uan.user_id = v_user_id
            AND uan.template_id = v_template_id
            AND uan.node_id = etn.node_id
        )
      )
    GROUP BY etn.node_id, etn.priority_order, etn.editorial_tier
  ),
  p3_check AS (
    SELECT
      COUNT(*) FILTER (WHERE q_cnt >= 6 AND c_cnt >= 2 AND s_cnt >= 1) AS p3_ready_cnt,
      COUNT(*) FILTER (WHERE q_cnt >= 6) AS obj6_cnt,
      COUNT(*) FILTER (WHERE q_cnt >= 3) AS obj3_cnt
    FROM node_counts
  ),
  eligible_nodes AS (
    SELECT
      nc.node_id,
      nc.priority_order,
      nc.editorial_tier,
      CASE
        WHEN v_obj_only THEN (nc.q_cnt >= 6)
        ELSE (nc.q_cnt >= 6 AND nc.c_cnt >= 2 AND nc.s_cnt >= 1)
      END AS is_p3
    FROM node_counts nc, p3_check pc
    WHERE (
      v_obj_only AND (
        (pc.obj6_cnt >= 4 AND nc.q_cnt >= 6)
        OR (pc.obj6_cnt < 4 AND pc.obj3_cnt >= 1 AND nc.q_cnt >= 3)
        OR (pc.obj6_cnt < 4 AND pc.obj3_cnt = 0 AND nc.q_cnt >= 1)
      )
    ) OR (
      NOT v_obj_only AND (
        (pc.p3_ready_cnt >= 4 AND nc.q_cnt >= 6 AND nc.c_cnt >= 2 AND nc.s_cnt >= 1)
        OR (pc.p3_ready_cnt < 4 AND nc.q_cnt >= 3 AND (nc.c_cnt + nc.s_cnt) >= 1)
      )
    )
  ),
  last_seen AS (
    SELECT DISTINCT ON (uci.card_id)
      uci.card_id,
      uci.is_correct,
      uci.answered_at
    FROM public.user_card_interactions uci
    WHERE uci.user_id = v_user_id
      AND uci.invalidated_at IS NULL
    ORDER BY uci.card_id, uci.answered_at DESC, uci.id DESC
  ),
  topic_proficiency AS (
    SELECT
      ptp.node_id,
      COALESCE(ptp.analytics_topic->>'stage', 'novo') AS stage,
      COUNT(*) FILTER (WHERE (r.value->>'difficulty')::int = 1)::integer AS recent_n1,
      COUNT(*) FILTER (WHERE (r.value->>'difficulty')::int = 2)::integer AS recent_n2,
      COUNT(*) FILTER (WHERE (r.value->>'difficulty')::int = 3)::integer AS recent_n3
    FROM public.papiragram_topic_progress ptp
    LEFT JOIN LATERAL jsonb_array_elements(COALESCE(ptp.analytics_topic->'recent', '[]'::jsonb)) r ON true
    WHERE ptp.user_id = v_user_id
    GROUP BY ptp.node_id, ptp.analytics_topic->>'stage'
  ),
  recent_error_concepts AS (
    SELECT
      COALESCE(uci.node_id, fc_err.primary_node_id) AS node_id,
      fc_err.concept_key,
      MAX(uci.answered_at) AS last_error_at
    FROM public.user_card_interactions uci
    JOIN public.feed_cards fc_err ON fc_err.id = uci.card_id
    WHERE uci.user_id = v_user_id
      AND uci.invalidated_at IS NULL
      AND uci.is_correct IS FALSE
      AND fc_err.concept_key IS NOT NULL
      AND (
        uci.answered_at >= now() - interval '30 days'
        OR EXISTS (
          SELECT 1 FROM public.user_error_notebook uen
          WHERE uen.user_id = v_user_id
            AND uen.card_id = uci.card_id
            AND uen.invalidated_at IS NULL
            AND uen.resolved_at IS NULL
        )
      )
    GROUP BY COALESCE(uci.node_id, fc_err.primary_node_id), fc_err.concept_key
  ),
  due_revisions_base AS (
    SELECT
      fc.id,
      fc.discipline_id,
      fc.difficulty_tier::text AS difficulty_tier_text,
      COALESCE(tp.stage, 'novo') AS stage,
      COALESCE(tp.recent_n1, 0) AS recent_n1,
      COALESCE(tp.recent_n2, 0) AS recent_n2,
      COALESCE(tp.recent_n3, 0) AS recent_n3,
      CASE
        WHEN fc.card_type = 'question'
          THEN public.papiragram_question_level(fc.difficulty_tier::text, fc.content_payload)
        ELSE 1::smallint
      END AS lvl,
      CASE
        WHEN rec.concept_key IS NOT NULL THEN 0
        ELSE 1
      END AS concept_rank,
      COALESCE(rec.last_error_at, '1970-01-01'::timestamptz) AS concept_error_ts,
      CASE
        WHEN v_has_preferred_boards
          AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
        THEN 0 ELSE 1
      END AS board_rank,
      f.due_date AS sort_ts,
      row_number() OVER (
        PARTITION BY
          fc.primary_node_id,
          CASE
            WHEN fc.card_type = 'question'
              THEN public.papiragram_question_level(fc.difficulty_tier::text, fc.content_payload)
            ELSE 1::smallint
          END
        ORDER BY
          CASE WHEN rec.concept_key IS NOT NULL THEN 0 ELSE 1 END ASC,
          COALESCE(rec.last_error_at, '1970-01-01'::timestamptz) DESC,
          CASE
            WHEN v_has_preferred_boards
              AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
            THEN 0 ELSE 1
          END ASC,
          fc.created_at DESC,
          fc.id
      ) AS lvl_slot
    FROM public.user_node_fsrs f
    JOIN public.feed_cards fc ON fc.primary_node_id = f.node_id
    LEFT JOIN topic_proficiency tp ON tp.node_id = f.node_id
    LEFT JOIN recent_error_concepts rec
      ON rec.node_id = f.node_id
     AND rec.concept_key = fc.concept_key
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE f.user_id = v_user_id
      AND f.due_date IS NOT NULL
      AND f.due_date <= now()
      AND EXISTS (
        SELECT 1
        FROM public.exam_template_nodes etn
        WHERE etn.template_id = v_template_id
          AND etn.node_id = f.node_id
      )
      AND fc.status = 'aprovado'
      AND fc.card_type = 'question'
      AND public.papiragram_card_matches_catalog_policy(
        fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
      )
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
      AND (
        ls.card_id IS NULL
        OR (ls.is_correct IS TRUE AND ls.answered_at <= now() - interval '72 hours')
        OR (ls.is_correct IS FALSE AND ls.answered_at <= now() - interval '12 hours')
      )
  ),
  due_revisions_scored AS (
    SELECT
      b.id,
      b.discipline_id,
      1 AS tier_rank,
      b.concept_rank,
      CASE
        WHEN b.concept_rank = 0 THEN -extract(epoch from b.concept_error_ts)::double precision
        ELSE 0::double precision
      END AS sub_rank,
      b.board_rank,
      b.sort_ts,
      papiragram_private.stage_difficulty_rank(
        b.stage, b.lvl, b.difficulty_tier_text, b.lvl_slot, b.recent_n1, b.recent_n2, b.recent_n3
      ) AS difficulty_rank
    FROM due_revisions_base b
  ),
  due_revisions AS (
    SELECT
      s.id,
      s.tier_rank,
      s.concept_rank,
      s.sub_rank,
      s.board_rank,
      s.sort_ts,
      s.difficulty_rank
    FROM due_revisions_scored s
    ORDER BY
      row_number() OVER (
        PARTITION BY s.discipline_id
        ORDER BY s.sort_ts ASC, s.concept_rank ASC, s.sub_rank ASC, s.board_rank ASC, s.difficulty_rank ASC, s.id
      ),
      s.sort_ts ASC,
      s.concept_rank ASC,
      s.sub_rank ASC,
      s.board_rank ASC,
      s.difficulty_rank ASC,
      s.id
    LIMIT v_rev_cap
  ),
  focus_cards_base AS (
    SELECT
      fc.id,
      fc.discipline_id,
      fc.created_at AS card_created_at,
      fc.difficulty_tier::text AS difficulty_tier_text,
      COALESCE(tp.stage, 'novo') AS stage,
      COALESCE(tp.recent_n1, 0) AS recent_n1,
      COALESCE(tp.recent_n2, 0) AS recent_n2,
      COALESCE(tp.recent_n3, 0) AS recent_n3,
      CASE
        WHEN fc.card_type = 'question'
          THEN public.papiragram_question_level(fc.difficulty_tier::text, fc.content_payload)
        ELSE 1::smallint
      END AS lvl,
      CASE
        WHEN v_has_preferred_boards
          AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
        THEN 0 ELSE 1
      END AS board_rank,
      COALESCE(uan.created_at, '1970-01-01'::timestamptz) AS sort_ts,
      (
        (CASE en.editorial_tier WHEN 'P1' THEN 1 WHEN 'P2' THEN 2 WHEN 'P3' THEN 3 ELSE 4 END) * 1000000
        + COALESCE(en.priority_order, 100)
      )::double precision AS sub_rank,
      row_number() OVER (
        PARTITION BY
          fc.primary_node_id,
          CASE
            WHEN fc.card_type = 'question'
              THEN public.papiragram_question_level(fc.difficulty_tier::text, fc.content_payload)
            ELSE 1::smallint
          END
        ORDER BY
          CASE
            WHEN v_has_preferred_boards
              AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
            THEN 0 ELSE 1
          END ASC,
          fc.created_at DESC,
          fc.id
      ) AS lvl_slot
    FROM public.user_node_fsrs unf
    JOIN eligible_nodes en ON en.node_id = unf.node_id
    JOIN public.feed_cards fc ON fc.primary_node_id = unf.node_id
    LEFT JOIN public.user_active_nodes uan
      ON uan.user_id = v_user_id AND uan.template_id = v_template_id AND uan.node_id = unf.node_id
    LEFT JOIN topic_proficiency tp ON tp.node_id = unf.node_id
    LEFT JOIN public.papiragram_topic_day ptd
      ON ptd.user_id = v_user_id AND ptd.node_id = unf.node_id AND ptd.study_date = v_today
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE unf.user_id = v_user_id
      AND unf.focus_state = 'active'::public.node_focus_state_enum
      AND COALESCE(ptd.valid_count, 0) < 12
      AND fc.status = 'aprovado'
      AND public.papiragram_card_matches_catalog_policy(
        fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
      )
      AND fc.id NOT IN (SELECT id FROM due_revisions)
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
      AND (
        ls.card_id IS NULL
        OR (fc.card_type = 'question' AND ls.is_correct IS TRUE AND ls.answered_at <= now() - interval '72 hours')
        OR (fc.card_type = 'question' AND ls.is_correct IS FALSE AND ls.answered_at <= now() - interval '12 hours')
        OR (fc.card_type <> 'question' AND ls.answered_at <= now() - interval '14 days')
      )
  ),
  focus_cards_scored AS (
    SELECT
      b.id,
      b.discipline_id,
      b.card_created_at,
      2 AS tier_rank,
      1 AS concept_rank,
      b.sub_rank,
      b.board_rank,
      b.sort_ts,
      papiragram_private.stage_difficulty_rank(
        b.stage, b.lvl, b.difficulty_tier_text, b.lvl_slot, b.recent_n1, b.recent_n2, b.recent_n3
      ) AS difficulty_rank
    FROM focus_cards_base b
  ),
  focus_cards AS (
    SELECT
      s.id,
      s.tier_rank,
      s.concept_rank,
      s.sub_rank,
      s.board_rank,
      s.sort_ts,
      s.difficulty_rank
    FROM focus_cards_scored s
    ORDER BY
      row_number() OVER (
        PARTITION BY s.discipline_id
        ORDER BY s.sub_rank ASC, s.board_rank ASC, s.difficulty_rank ASC, s.card_created_at DESC, s.id
      ),
      s.sub_rank ASC,
      s.board_rank ASC,
      s.difficulty_rank ASC,
      s.card_created_at DESC,
      s.id
    LIMIT v_limit
  ),
  escape_cards_base AS (
    SELECT
      fc.id,
      fc.discipline_id,
      fc.created_at AS card_created_at,
      fc.difficulty_tier::text AS difficulty_tier_text,
      COALESCE(tp.stage, 'novo') AS stage,
      COALESCE(tp.recent_n1, 0) AS recent_n1,
      COALESCE(tp.recent_n2, 0) AS recent_n2,
      COALESCE(tp.recent_n3, 0) AS recent_n3,
      CASE
        WHEN fc.card_type = 'question'
          THEN public.papiragram_question_level(fc.difficulty_tier::text, fc.content_payload)
        ELSE 1::smallint
      END AS lvl,
      CASE
        WHEN v_has_preferred_boards
          AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
        THEN 0 ELSE 1
      END AS board_rank,
      (
        (CASE WHEN COALESCE(ptd.valid_count, 0) < 12 THEN 0 ELSE 1 END) * 10000000
        + (CASE en.editorial_tier WHEN 'P1' THEN 1 WHEN 'P2' THEN 2 WHEN 'P3' THEN 3 ELSE 4 END) * 1000000
        + COALESCE(en.priority_order, 100)
      )::double precision AS sub_rank,
      row_number() OVER (
        PARTITION BY
          fc.primary_node_id,
          CASE
            WHEN fc.card_type = 'question'
              THEN public.papiragram_question_level(fc.difficulty_tier::text, fc.content_payload)
            ELSE 1::smallint
          END
        ORDER BY
          CASE
            WHEN v_has_preferred_boards
              AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
            THEN 0 ELSE 1
          END ASC,
          fc.created_at DESC,
          fc.id
      ) AS lvl_slot
    FROM eligible_nodes en
    JOIN public.feed_cards fc ON fc.primary_node_id = en.node_id
    LEFT JOIN public.user_node_fsrs unf
      ON unf.user_id = v_user_id AND unf.node_id = en.node_id
    LEFT JOIN topic_proficiency tp ON tp.node_id = en.node_id
    LEFT JOIN public.papiragram_topic_day ptd
      ON ptd.user_id = v_user_id AND ptd.node_id = en.node_id AND ptd.study_date = v_today
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE COALESCE(unf.focus_state::text, 'queued') <> 'active'
      AND fc.status = 'aprovado'
      AND (v_obj_only OR fc.card_type = 'question')
      AND public.papiragram_card_matches_catalog_policy(
        fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
      )
      AND fc.id NOT IN (SELECT id FROM due_revisions UNION ALL SELECT id FROM focus_cards)
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
      AND (
        ls.card_id IS NULL
        OR (ls.is_correct IS TRUE AND ls.answered_at <= now() - interval '72 hours')
        OR (ls.is_correct IS FALSE AND ls.answered_at <= now() - interval '12 hours')
      )
  ),
  escape_cards_scored AS (
    SELECT
      b.id,
      b.discipline_id,
      b.card_created_at,
      3 AS tier_rank,
      1 AS concept_rank,
      b.sub_rank,
      b.board_rank,
      '1970-01-01'::timestamptz AS sort_ts,
      papiragram_private.stage_difficulty_rank(
        b.stage, b.lvl, b.difficulty_tier_text, b.lvl_slot, b.recent_n1, b.recent_n2, b.recent_n3
      ) AS difficulty_rank
    FROM escape_cards_base b
  ),
  escape_cards AS (
    SELECT
      s.id,
      s.tier_rank,
      s.concept_rank,
      s.sub_rank,
      s.board_rank,
      s.sort_ts,
      s.difficulty_rank
    FROM escape_cards_scored s
    ORDER BY
      row_number() OVER (
        PARTITION BY s.discipline_id
        ORDER BY s.sub_rank ASC, s.board_rank ASC, s.difficulty_rank ASC, s.card_created_at DESC, s.id
      ),
      s.sub_rank ASC,
      s.board_rank ASC,
      s.difficulty_rank ASC,
      s.card_created_at DESC,
      s.id
    LIMIT v_limit
  ),
  reinforce_cards_base AS (
    SELECT
      fc.id,
      fc.discipline_id,
      fc.difficulty_tier::text AS difficulty_tier_text,
      COALESCE(tp.stage, 'novo') AS stage,
      COALESCE(tp.recent_n1, 0) AS recent_n1,
      COALESCE(tp.recent_n2, 0) AS recent_n2,
      COALESCE(tp.recent_n3, 0) AS recent_n3,
      CASE
        WHEN fc.card_type = 'question'
          THEN public.papiragram_question_level(fc.difficulty_tier::text, fc.content_payload)
        ELSE 1::smallint
      END AS lvl,
      CASE
        WHEN v_has_preferred_boards
          AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
        THEN 0 ELSE 1
      END AS board_rank,
      CASE
        WHEN ls.is_correct IS FALSE THEN '1970-01-01'::timestamptz
        ELSE COALESCE(ls.answered_at, '1970-01-02'::timestamptz)
      END AS sort_ts,
      COALESCE(extract(epoch from ls.answered_at), 0)::double precision AS sub_rank,
      row_number() OVER (
        PARTITION BY
          fc.primary_node_id,
          CASE
            WHEN fc.card_type = 'question'
              THEN public.papiragram_question_level(fc.difficulty_tier::text, fc.content_payload)
            ELSE 1::smallint
          END
        ORDER BY
          CASE WHEN ls.is_correct IS FALSE THEN 0 ELSE 1 END ASC,
          CASE
            WHEN v_has_preferred_boards
              AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
            THEN 0 ELSE 1
          END ASC,
          COALESCE(ls.answered_at, '1970-01-01'::timestamptz) ASC,
          fc.id
      ) AS lvl_slot
    FROM public.feed_cards fc
    LEFT JOIN topic_proficiency tp ON tp.node_id = fc.primary_node_id
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE fc.status = 'aprovado'
      AND (v_obj_only OR fc.card_type = 'question')
      AND EXISTS (
        SELECT 1
        FROM public.exam_template_nodes etn
        WHERE etn.template_id = v_template_id
          AND etn.node_id = fc.primary_node_id
      )
      AND public.papiragram_card_matches_catalog_policy(
        fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
      )
      AND fc.id NOT IN (
        SELECT id FROM due_revisions
        UNION ALL SELECT id FROM focus_cards
        UNION ALL SELECT id FROM escape_cards
      )
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
      AND (
        ls.card_id IS NULL
        OR (ls.is_correct IS TRUE AND ls.answered_at <= now() - interval '72 hours')
        OR (ls.is_correct IS FALSE AND ls.answered_at <= now() - interval '12 hours')
        OR (ls.is_correct IS NULL AND ls.answered_at <= now() - interval '14 days')
      )
  ),
  reinforce_cards_scored AS (
    SELECT
      b.id,
      b.discipline_id,
      4 AS tier_rank,
      1 AS concept_rank,
      b.sub_rank,
      b.board_rank,
      b.sort_ts,
      papiragram_private.stage_difficulty_rank(
        b.stage, b.lvl, b.difficulty_tier_text, b.lvl_slot, b.recent_n1, b.recent_n2, b.recent_n3
      ) AS difficulty_rank
    FROM reinforce_cards_base b
  ),
  reinforce_cards AS (
    SELECT
      s.id,
      s.tier_rank,
      s.concept_rank,
      s.sub_rank,
      s.board_rank,
      s.sort_ts,
      s.difficulty_rank
    FROM reinforce_cards_scored s
    ORDER BY
      row_number() OVER (
        PARTITION BY s.discipline_id
        ORDER BY s.sort_ts ASC, s.sub_rank ASC, s.board_rank ASC, s.difficulty_rank ASC, s.id
      ),
      s.sort_ts ASC,
      s.sub_rank ASC,
      s.board_rank ASC,
      s.difficulty_rank ASC,
      s.id
    LIMIT v_limit
  ),
  candidates AS (
    SELECT id, tier_rank, concept_rank, sub_rank, board_rank, sort_ts, difficulty_rank FROM due_revisions
    UNION ALL SELECT id, tier_rank, concept_rank, sub_rank, board_rank, sort_ts, difficulty_rank FROM focus_cards
    UNION ALL SELECT id, tier_rank, concept_rank, sub_rank, board_rank, sort_ts, difficulty_rank FROM escape_cards
    UNION ALL SELECT id, tier_rank, concept_rank, sub_rank, board_rank, sort_ts, difficulty_rank FROM reinforce_cards
  ),
  combined AS (
    SELECT
      c.*,
      CASE WHEN c.tier_rank <= 2 THEN 1 ELSE c.tier_rank END AS tier_group,
      row_number() OVER (
        PARTITION BY CASE WHEN c.tier_rank <= 2 THEN 1 ELSE c.tier_rank END, fc.discipline_id
        ORDER BY c.tier_rank, c.sub_rank, c.sort_ts, c.concept_rank, c.board_rank, c.difficulty_rank, c.id
      ) AS discipline_slot
    FROM candidates c
    JOIN public.feed_cards fc ON fc.id = c.id
    ORDER BY tier_group, discipline_slot, c.tier_rank, c.sub_rank, c.sort_ts, c.concept_rank, c.board_rank, c.difficulty_rank, c.id
    LIMIT v_limit
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', fc.id,
      'card_type', fc.card_type,
      'status', fc.status,
      'discipline_id', fc.discipline_id,
      'primary_node_id', fc.primary_node_id,
      'difficulty_tier', fc.difficulty_tier,
      'concept_key', fc.concept_key,
      'legal_refs', fc.legal_refs,
      'content_payload', fc.content_payload
    )
    ORDER BY c.tier_group, c.discipline_slot, c.tier_rank, c.sub_rank, c.sort_ts, c.concept_rank, c.board_rank, c.difficulty_rank, c.id
  ), '[]'::jsonb)
  INTO v_cards
  FROM combined c
  JOIN public.feed_cards fc ON fc.id = c.id;

  RETURN jsonb_build_object(
    'success', true,
    'template_id', v_template_id,
    'cards', v_cards
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_for_you_queue(integer, uuid[]) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_for_you_queue(integer, uuid[]) TO authenticated;

-- 3. submit_card_answer:
--    - Coerência exata de sandwich_total e sandwich_recovered via needs_sandwich_reinforcement no For You
--    - INSERT em user_node_fsrs explicita focus_state = 'queued' para nunca criar slot 'active' acidental
CREATE OR REPLACE FUNCTION public.submit_card_answer(
  p_card_id uuid,
  p_feed_source text,
  p_is_correct boolean,
  p_response_time_ms integer,
  p_selected_option text,
  p_tz text,
  p_client_event_id uuid,
  p_after_carousel boolean,
  p_answered_at timestamp with time zone
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_profile RECORD;
  v_card public.feed_cards%rowtype;
  v_prior_error timestamptz;
  v_achievement_result jsonb := '{}';
  v_context jsonb := coalesce(nullif(current_setting('app.papiragram_achievement_context', true), '')::jsonb, '{}');
  v_fsrs RECORD;
  v_source TEXT := COALESCE(p_feed_source, 'for_you');
  v_answer_mode TEXT := NULLIF(btrim(COALESCE(v_context->>'mode', '')), '');
  v_tz TEXT := 'America/Sao_Paulo';
  v_today DATE;
  v_answered_at timestamptz := now();
  v_correct boolean;
  v_quota jsonb := '{}';
  v_result jsonb;
  v_freemium boolean := papiragram_private.freemium_enabled();
  v_exempt boolean := false;
  v_local_time timestamp;
  v_kind text;
  v_event public.user_card_interactions%rowtype;
  v_notebook public.user_error_notebook%rowtype;

  v_already_consumed BOOLEAN := false;
  v_recent_duplicate BOOLEAN := false;
  v_xp_mult INT := 1;
  v_xp_awarded INT := 0;
  v_coins_awarded INT := 0;
  v_new_combo INT := 0;
  v_broken_combo INT := 0;
  v_new_lives SMALLINT := 5;
  v_new_streak INT := 0;
  v_new_freezes INT := 0;
  v_freeze_used BOOLEAN := false;
  v_new_lifetime INT := 0;
  v_trial_limit INT := 10;
  v_interaction_id UUID;
  v_clamped_ms INT := 0;
  v_is_sandwich_validation BOOLEAN := false;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  IF v_source NOT IN ('for_you', 'explore', 'weekend_challenge', 'caderno_erros', 'salvos') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Origem do feed inválida.');
  END IF;

  IF v_source IN ('caderno_erros', 'salvos') THEN
    v_answer_mode := COALESCE(v_answer_mode, v_source);
    v_source := 'explore';
  END IF;

  SELECT
    papiragram_private.is_pro(v_user_id) as is_pro,
    timezone,
    coins,
    total_xp,
    weekly_xp,
    streak_count,
    streak_freeze_count,
    last_activity_date,
    current_combo,
    COALESCE(lives_count, lives, 5) AS lives_count,
    last_life_lost_at,
    lifetime_questions_count,
    trial_questions_limit,
    double_xp_until,
    created_at,
    daily_goal
  INTO v_profile
  FROM public.papiragram_profiles
  WHERE user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Perfil não encontrado.');
  END IF;

  IF p_client_event_id IS NOT NULL THEN
    SELECT result INTO v_result FROM papiragram_private.answer_receipts
    WHERE user_id = v_user_id AND client_event_id = p_client_event_id;
    IF FOUND THEN
      RETURN v_result || '{"idempotent_replay":true}'::jsonb;
    END IF;
    SELECT id, is_correct, is_proficiency_counted INTO v_interaction_id, v_correct, v_event.is_proficiency_counted
    FROM public.user_card_interactions
    WHERE user_id = v_user_id
      AND client_event_id = p_client_event_id
    LIMIT 1;

    IF v_interaction_id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'success', true,
        'idempotent_replay', true,
        'new_achievements', '[]'::jsonb,
        'achievement_xp', 0,
        'interaction_id', v_interaction_id,
        'is_correct', v_correct,
        'is_proficiency_counted', v_event.is_proficiency_counted,
        'feed_source', v_source,
        'xp_awarded', 0,
        'coins_awarded', 0,
        'combo', COALESCE(v_profile.current_combo, 0),
        'streak_count', COALESCE(v_profile.streak_count, 0),
        'lives_count', COALESCE(v_profile.lives_count, 5),
        'total_xp', COALESCE(v_profile.total_xp, 0),
        'weekly_xp', COALESCE(v_profile.weekly_xp, 0),
        'coins', COALESCE(v_profile.coins, 0),
        'lifetime_questions_count', COALESCE(v_profile.lifetime_questions_count, 0),
        'trial_questions_limit', COALESCE(v_profile.trial_questions_limit, 10)
      );
    END IF;
  END IF;

  SELECT *
  INTO v_card
  FROM public.feed_cards
  WHERE id = p_card_id AND status = 'aprovado'
  FOR SHARE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Card não encontrado ou não aprovado.');
  END IF;

  if p_answered_at is not null then
    if p_answered_at > now() + interval '5 minutes' or p_answered_at <
      greatest((select created_at from auth.users where id = v_user_id), now() - interval '7 days') then
      return jsonb_build_object('success', false, 'code', 'INVALID_ANSWERED_AT',
        'error', 'Respostas offline podem ser sincronizadas por até 7 dias.');
    end if;
    v_answered_at := p_answered_at;
  end if;

  v_kind := public.papiragram_proficiency_kind(v_card.card_type::text, v_card.content_payload);
  if v_kind = 'objective' then
    if p_selected_option is null and v_source = 'weekend_challenge' and p_response_time_ms >= 90000 then
      v_correct := false;
    elsif p_selected_option is null or not exists (
      select 1 from jsonb_array_elements(v_card.content_payload->'alternativas') a where a->>'id' = p_selected_option
    ) then
      return jsonb_build_object('success', false, 'code', 'INVALID_OPTION', 'error', 'Alternativa inválida.');
    else
      v_correct := p_selected_option = (v_card.content_payload->>'gabarito');
    end if;
  elsif v_kind = 'flashcard' then
    if p_selected_option is null or p_selected_option not in ('lembrei', 'esqueci')
      or p_is_correct is distinct from (p_selected_option = 'lembrei') then
      return jsonb_build_object('success', false, 'code', 'INVALID_OPTION', 'error', 'Autoavaliação inválida.');
    end if;
    v_correct := p_is_correct;
  end if;

  IF v_freemium AND v_kind IS NULL AND v_card.card_type = 'poll' AND
    (p_selected_option IS NULL OR NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(coalesce(v_card.content_payload->'opcoes',
        v_card.content_payload->'options', '[]'::jsonb)) option_item
      WHERE option_item->>'id' = p_selected_option
    )) THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_OPTION', 'error', 'Opção inválida.');
  END IF;

  IF NOT v_freemium AND v_source = 'explore' AND NOT COALESCE(v_profile.is_pro, false) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PRO_REQUIRED',
      'error', 'A aba Explorar é exclusiva do plano Pro.'
    );
  END IF;

  v_new_lifetime := COALESCE(v_profile.lifetime_questions_count, 0);
  v_trial_limit := COALESCE(v_profile.trial_questions_limit, 10);
  v_new_lives := COALESCE(v_profile.lives_count, 5);
  v_new_combo := COALESCE(v_profile.current_combo, 0);
  v_new_streak := COALESCE(v_profile.streak_count, 0);
  v_new_freezes := COALESCE(v_profile.streak_freeze_count, 0);

  IF NOT v_freemium AND v_kind = 'objective' AND NOT COALESCE(v_profile.is_pro, false) THEN
    IF v_new_lifetime >= v_trial_limit THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'TRIAL_LIMIT_REACHED',
        'error', 'Limite de degustação atingido. Libere o plano Pro para continuar.'
      );
    END IF;

    IF v_new_lives <= 0 THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'OUT_OF_LIVES',
        'error', 'Suas 5 vidas do teste acabaram. Libere o Pro para vidas infinitas.'
      );
    END IF;
  END IF;

  IF v_kind IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.user_card_interactions
      WHERE user_id = v_user_id
        AND card_id = p_card_id
        AND invalidated_at IS NULL
        AND answered_at > v_answered_at - interval '2 seconds'
        AND answered_at < v_answered_at + interval '2 seconds'
    ) INTO v_recent_duplicate;

    IF v_recent_duplicate THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'DUPLICATE_SUBMISSION',
        'error', 'Resposta duplicada ignorada.'
      );
    END IF;
  ELSE
    SELECT EXISTS (
      SELECT 1
      FROM public.user_card_interactions
      WHERE user_id = v_user_id
        AND card_id = p_card_id
    ) INTO v_already_consumed;
  END IF;

  IF v_freemium AND v_source = 'weekend_challenge' THEN
    v_local_time := clock_timestamp() AT TIME ZONE public.resolve_safe_tz(null, v_profile.timezone);
    v_exempt := (extract(isodow from v_local_time) = 6
      OR (extract(isodow from v_local_time) = 5 AND v_local_time::time >= time '18:00')
      OR (extract(isodow from v_local_time) = 7 AND v_local_time::time < time '22:00'))
      AND v_kind = 'objective'
      AND EXISTS (
        SELECT 1 FROM (
          SELECT c.id FROM public.feed_cards c WHERE c.status = 'aprovado' AND c.card_type = 'question'
            AND c.difficulty_tier = v_card.difficulty_tier
            AND (c.difficulty_tier::text, c.content_payload->>'formato') IN
              (('cebraspe','certo_errado'), ('fgv','multipla_escolha'))
          ORDER BY c.created_at DESC, c.id DESC LIMIT 10
        ) weekend WHERE weekend.id = p_card_id
      );
    IF NOT v_exempt THEN RETURN '{"success":false,"code":"INVALID_CHALLENGE"}'; END IF;
  ELSIF v_freemium AND v_source = 'for_you' AND v_kind = 'objective' THEN
    IF v_context->>'challenge' ~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$' THEN
      v_exempt := EXISTS (SELECT 1 FROM public.user_card_interactions
        WHERE id = (v_context->>'challenge')::uuid AND card_id = p_card_id AND user_id <> v_user_id
          AND invalidated_at IS NULL);
    ELSIF v_context->>'challenge' = 'legacy' THEN
      v_exempt := EXISTS (SELECT 1 FROM papiragram_private.achievement_unique
        WHERE metric = 'shared' AND subject_id = p_card_id AND user_id <> v_user_id);
    END IF;
  END IF;
  IF NOT v_exempt THEN
    v_quota := papiragram_private.consume_card(v_user_id, p_card_id, v_card.card_type::text,
      v_source, papiragram_private.sao_paulo_day(clock_timestamp()));
  END IF;
  IF v_quota->>'code' = 'DAILY_LIMIT_REACHED' THEN RETURN v_quota; END IF;

  v_tz := public.resolve_safe_tz(null, v_profile.timezone);
  v_today := (v_answered_at AT TIME ZONE v_tz)::DATE;

  IF v_profile.double_xp_until IS NOT NULL AND v_profile.double_xp_until > now() THEN
    v_xp_mult := 2;
  END IF;

  IF v_kind = 'objective' THEN
    IF v_source = 'for_you' THEN
      v_new_lifetime := v_new_lifetime + 1;

      IF v_correct IS TRUE THEN
        v_new_combo := v_new_combo + 1;
        v_xp_awarded := 10 * v_xp_mult;
        v_coins_awarded := 2;

        IF v_new_combo = 3 THEN
          v_coins_awarded := v_coins_awarded + 3;
        ELSIF v_new_combo = 5 THEN
          v_coins_awarded := v_coins_awarded + 5;
        ELSIF v_new_combo >= 10 AND (v_new_combo % 10 = 0) THEN
          v_coins_awarded := v_coins_awarded + 10;
        END IF;
      ELSE
        IF v_new_combo >= 5 THEN
          v_broken_combo := v_new_combo;
        END IF;
        v_new_combo := 0;

        IF NOT v_freemium AND NOT COALESCE(v_profile.is_pro, false) THEN
          v_new_lives := GREATEST(v_new_lives - 1, 0);
        END IF;
      END IF;

    ELSIF v_source = 'explore' THEN
      IF v_correct IS TRUE THEN
        v_xp_awarded := 2 * v_xp_mult;
      END IF;

    ELSIF v_source = 'weekend_challenge' THEN
      IF v_correct IS TRUE THEN
        v_xp_awarded := 10 * v_xp_mult;
        v_coins_awarded := 2;
      END IF;
    END IF;

  ELSIF v_kind = 'flashcard' THEN
    IF v_correct THEN
      v_xp_awarded := (case when v_source = 'explore' then 2 else 10 end) * v_xp_mult;
    END IF;

  ELSIF v_card.card_type IN ('carousel', 'short_post', 'photo_post') THEN
    IF NOT v_already_consumed THEN
      v_xp_awarded := 3 * v_xp_mult;
    END IF;

  ELSIF v_card.card_type = 'poll' THEN
    IF NOT v_already_consumed THEN
      v_xp_awarded := 2 * v_xp_mult;
    END IF;
  END IF;

  IF v_profile.last_activity_date IS NULL THEN
    v_new_streak := 1;
  ELSIF v_today <= v_profile.last_activity_date THEN
    v_new_streak := GREATEST(v_new_streak, 1);
  ELSIF v_profile.last_activity_date = (v_today - 1) THEN
    v_new_streak := v_new_streak + 1;
  ELSIF v_profile.last_activity_date = (v_today - 2) AND v_new_freezes > 0 THEN
    v_new_freezes := v_new_freezes - 1;
    v_new_streak := v_new_streak + 1;
    v_freeze_used := true;
  ELSE
    v_new_streak := 1;
  END IF;

  IF v_source = 'for_you' AND v_kind = 'objective' AND v_correct IS NOT NULL AND v_card.primary_node_id IS NOT NULL THEN
    SELECT needs_sandwich_reinforcement
    INTO v_fsrs
    FROM public.user_node_fsrs
    WHERE user_id = v_user_id AND node_id = v_card.primary_node_id;

    IF FOUND AND COALESCE(v_fsrs.needs_sandwich_reinforcement, false) = TRUE THEN
      v_is_sandwich_validation := TRUE;
    END IF;
  END IF;

  if v_kind = 'objective' and v_correct is true then
    select last_error_at into v_prior_error from public.user_error_notebook
    where user_id = v_user_id and card_id = p_card_id and invalidated_at is null;
    if v_prior_error >= v_answered_at then
      select answered_at into v_prior_error from public.user_card_interactions
      where user_id = v_user_id and card_id = p_card_id and invalidated_at is null
        and is_correct = false and answered_at < v_answered_at
      order by answered_at desc limit 1;
    end if;
  end if;

  INSERT INTO public.user_card_interactions (
    user_id,
    card_id,
    node_id,
    feed_source,
    answer_mode,
    is_correct,
    xp_earned,
    response_time_ms,
    selected_option,
    answered_at,
    client_event_id,
    after_carousel
  )
  VALUES (
    v_user_id,
    p_card_id,
    v_card.primary_node_id,
    v_source,
    v_answer_mode,
    v_correct,
    v_xp_awarded,
    p_response_time_ms,
    p_selected_option,
    v_answered_at,
    p_client_event_id,
    coalesce(p_after_carousel, false)
  )
  RETURNING id INTO v_interaction_id;
  select * into v_event from public.user_card_interactions where id = v_interaction_id;
  select * into v_notebook from public.user_error_notebook
    where user_id = v_user_id and card_id = p_card_id and invalidated_at is null and v_kind = 'objective';

  IF v_kind = 'objective' AND v_correct IS NOT NULL THEN
    IF v_correct IS TRUE THEN
      v_clamped_ms := LEAST(GREATEST(COALESCE(p_response_time_ms, 0), 1000), 120000);
    END IF;

    INSERT INTO public.user_daily_stats (
      user_id, stat_date, correct_time_sum_ms, sandwich_total, sandwich_recovered
    )
    VALUES (
      v_user_id,
      v_today,
      v_clamped_ms,
      CASE WHEN v_is_sandwich_validation THEN 1 ELSE 0 END,
      CASE WHEN v_is_sandwich_validation AND v_correct IS TRUE THEN 1 ELSE 0 END
    )
    ON CONFLICT (user_id, stat_date) DO UPDATE
    SET
      correct_time_sum_ms = COALESCE(public.user_daily_stats.correct_time_sum_ms, 0) + v_clamped_ms,
      sandwich_total = COALESCE(public.user_daily_stats.sandwich_total, 0) + CASE WHEN v_is_sandwich_validation THEN 1 ELSE 0 END,
      sandwich_recovered = COALESCE(public.user_daily_stats.sandwich_recovered, 0) + CASE WHEN v_is_sandwich_validation AND v_correct IS TRUE THEN 1 ELSE 0 END,
      updated_at = now();

    IF v_card.primary_node_id IS NOT NULL THEN
      INSERT INTO public.user_node_fsrs (
        user_id, node_id, discipline_id, focus_state, attempts_count, correct_count, last_sandwich_failed
      )
      VALUES (
        v_user_id,
        v_card.primary_node_id,
        v_card.discipline_id,
        'queued'::public.node_focus_state_enum,
        1,
        CASE WHEN v_correct IS TRUE THEN 1 ELSE 0 END,
        CASE WHEN v_is_sandwich_validation AND v_correct IS FALSE THEN TRUE ELSE FALSE END
      )
      ON CONFLICT (user_id, node_id) DO UPDATE
      SET
        attempts_count = COALESCE(public.user_node_fsrs.attempts_count, 0) + 1,
        correct_count = COALESCE(public.user_node_fsrs.correct_count, 0) + CASE WHEN v_correct IS TRUE THEN 1 ELSE 0 END,
        last_sandwich_failed = CASE
          WHEN v_is_sandwich_validation THEN NOT v_correct
          ELSE public.user_node_fsrs.last_sandwich_failed
        END;
    END IF;
  END IF;

  PERFORM set_config('app.bypass_profile_guard', 'true', true);

  UPDATE public.papiragram_profiles
  SET
    coins = COALESCE(coins, 0) + v_coins_awarded,
    total_xp = COALESCE(total_xp, 0) + v_xp_awarded,
    weekly_xp = COALESCE(weekly_xp, 0) + v_xp_awarded,
    current_combo = v_new_combo,
    lives_count = v_new_lives,
    lives = v_new_lives,
    last_life_lost_at = CASE
      WHEN v_new_lives >= 5 THEN NULL
      WHEN v_new_lives < COALESCE(v_profile.lives_count, 5) THEN COALESCE(v_profile.last_life_lost_at, now())
      ELSE v_profile.last_life_lost_at
    END,
    streak_count = v_new_streak,
    streak_freeze_count = v_new_freezes,
    last_activity_date = GREATEST(COALESCE(last_activity_date, v_today), v_today),
    lifetime_questions_count = v_new_lifetime
  WHERE user_id = v_user_id;

  v_achievement_result := papiragram_private.achievement_answer(v_event, v_card, v_prior_error,
    v_profile.daily_goal, p_tz, v_context, v_already_consumed,
    v_today > v_profile.last_activity_date + 1 and v_profile.streak_count > 0 and not v_freeze_used);
  v_result := jsonb_build_object(
    'success', true,
    'interaction_id', v_interaction_id,
    'is_correct', v_correct,
    'is_proficiency_counted', v_event.is_proficiency_counted,
    'answered_at', v_event.answered_at,
    'error_entry', case when v_notebook.card_id is not null then jsonb_build_object(
      'card_id', v_notebook.card_id, 'mistakes', v_notebook.mistakes,
      'consecutive_correct', v_notebook.consecutive_correct, 'resolved_at', v_notebook.resolved_at) end,
    'error_recovered', coalesce(v_notebook.resolution_id = v_interaction_id, false),
    'error_notebook', jsonb_build_object(
      'total_logged', coalesce((v_event.analytics_totals->>'logged')::bigint, 0),
      'resolved_count', coalesce((v_event.analytics_totals->>'resolved')::bigint, 0),
      'pending_count', coalesce((v_event.analytics_totals->>'logged')::bigint, 0) -
        coalesce((v_event.analytics_totals->>'resolved')::bigint, 0),
      'recovery_rate_pct', coalesce(round(100.0 * (v_event.analytics_totals->>'resolved')::numeric /
        nullif((v_event.analytics_totals->>'logged')::numeric, 0), 1), 0)),
    'feed_source', v_source,
    'xp_awarded', v_xp_awarded,
    'coins_awarded', v_coins_awarded,
    'already_consumed', v_already_consumed,
    'combo', v_new_combo,
    'broken_combo', v_broken_combo,
    'streak_count', v_new_streak,
    'freeze_used', v_freeze_used,
    'lives_count', v_new_lives,
    'total_xp', COALESCE(v_profile.total_xp, 0) + v_xp_awarded,
    'weekly_xp', COALESCE(v_profile.weekly_xp, 0) + v_xp_awarded,
    'coins', COALESCE(v_profile.coins, 0) + v_coins_awarded,
    'lifetime_questions_count', v_new_lifetime,
    'trial_questions_limit', v_trial_limit,
    'trial_completed', (NOT v_freemium AND NOT v_profile.is_pro AND v_new_lifetime >= v_trial_limit)
  ) || v_achievement_result || v_quota;
  IF v_source <> 'weekend_challenge' THEN
    UPDATE papiragram_private.onboarding_completion SET confirmed_cards = confirmed_cards + 1
    WHERE user_id = v_user_id AND confirmed_cards < 3
    RETURNING v_result || jsonb_build_object('confirmed_cards', confirmed_cards) INTO v_achievement_result;
    IF FOUND THEN v_result := v_achievement_result; END IF;
  END IF;
  IF p_client_event_id IS NOT NULL THEN
    INSERT INTO papiragram_private.answer_receipts (user_id, client_event_id, result)
    VALUES (v_user_id, p_client_event_id, v_result);
  END IF;
  RETURN v_result;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.submit_card_answer(uuid, text, boolean, integer, text, text, uuid, boolean, timestamptz) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_card_answer(uuid, text, boolean, integer, text, text, uuid, boolean, timestamptz) TO authenticated;

COMMIT;
