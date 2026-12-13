BEGIN;

-- 1. Helper canônico de normalização de banca (PAPIRAGRAM, CEBRASPE, FGV, FCC)
CREATE OR REPLACE FUNCTION public.papiragram_normalize_banca(p_raw text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN clean IN ('PAPIRAGRAM', 'PAPIRO', 'PAPIRO.IA', 'PAPIRAGRAM OFICIAL') THEN 'PAPIRAGRAM'
    WHEN clean IN ('CEBRASPE', 'CESPE', 'CESPE/UNB', 'CESPE CEBRASPE', 'CEBRASPE/CESPE') THEN 'CEBRASPE'
    WHEN clean IN ('FGV', 'FUNDACAO GETULIO VARGAS', 'FUNDAÇÃO GETÚLIO VARGAS') THEN 'FGV'
    WHEN clean IN ('FCC', 'FUNDACAO CARLOS CHAGAS', 'FUNDAÇÃO CARLOS CHAGAS') THEN 'FCC'
    ELSE NULLIF(clean, '')
  END
  FROM (
    SELECT regexp_replace(
      UPPER(TRIM(COALESCE(p_raw, ''))),
      '^(ESTILO|PADR[ÃA]O)\s+',
      ''
    ) AS clean
  ) t;
$$;

REVOKE EXECUTE ON FUNCTION public.papiragram_normalize_banca(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.papiragram_normalize_banca(text) TO anon, authenticated, service_role;

-- 2. Reconciliação idempotente de lives (alias) com lives_count (canônica)
DO $$
BEGIN
  PERFORM set_config('app.bypass_profile_guard', 'true', true);
  UPDATE public.papiragram_profiles
  SET
    lives_count = LEAST(COALESCE(lives_count, 5), COALESCE(lives, 5)),
    lives = LEAST(COALESCE(lives_count, 5), COALESCE(lives, 5))
  WHERE lives_count IS DISTINCT FROM lives;
END;
$$;

-- 3. get_for_you_queue: last_seen determinístico (invalidated_at IS NULL + id DESC),
-- cooldown mínimo no balde 4 (12h erro / 72h acerto) e prioridade por bancas do onboarding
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
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 10), 1), 30);
  v_rev_cap integer;
  v_cards jsonb := '[]'::jsonb;
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
  v_preferred_boards text[] := '{}'::text[];
  v_has_preferred_boards boolean := false;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  SELECT active_exam_template_id INTO v_template_id
  FROM public.papiragram_profiles
  WHERE user_id = v_user_id;

  IF v_template_id IS NULL THEN
    SELECT id INTO v_template_id
    FROM public.exam_templates
    WHERE is_active = true
    ORDER BY id ASC
    LIMIT 1;
  END IF;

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

  WITH node_counts AS (
    SELECT
      etn.node_id,
      etn.priority_order,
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
    GROUP BY etn.node_id, etn.priority_order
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
  due_revisions AS (
    SELECT
      fc.id,
      1 AS tier_rank,
      CASE
        WHEN v_has_preferred_boards
          AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
        THEN 0 ELSE 1
      END AS board_rank,
      f.due_date AS sort_ts,
      COALESCE(f.stability, 0) AS stab
    FROM public.user_node_fsrs f
    JOIN public.feed_cards fc ON fc.primary_node_id = f.node_id
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE f.user_id = v_user_id
      AND f.due_date IS NOT NULL
      AND f.due_date <= now()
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
    ORDER BY row_number() OVER (
      PARTITION BY fc.discipline_id
      ORDER BY
        CASE
          WHEN v_has_preferred_boards
            AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
          THEN 0 ELSE 1
        END ASC,
        f.due_date ASC,
        CASE
          WHEN COALESCE(f.stability, 0) < 2 THEN CASE fc.difficulty_tier::text WHEN 'letra_lei' THEN 1 WHEN 'lei_seca_modificada' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
          WHEN COALESCE(f.stability, 0) < 5 THEN CASE fc.difficulty_tier::text WHEN 'lei_seca_modificada' THEN 1 WHEN 'cebraspe' THEN 2 WHEN 'fgv' THEN 3 ELSE 4 END
          ELSE CASE fc.difficulty_tier::text WHEN 'fgv' THEN 1 WHEN 'fcc_outras' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
        END ASC, fc.id
    ),
      CASE
        WHEN v_has_preferred_boards
          AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
        THEN 0 ELSE 1
      END ASC,
      f.due_date ASC,
      CASE
        WHEN COALESCE(f.stability, 0) < 2 THEN CASE fc.difficulty_tier::text WHEN 'letra_lei' THEN 1 WHEN 'lei_seca_modificada' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
        WHEN COALESCE(f.stability, 0) < 5 THEN CASE fc.difficulty_tier::text WHEN 'lei_seca_modificada' THEN 1 WHEN 'cebraspe' THEN 2 WHEN 'fgv' THEN 3 ELSE 4 END
        ELSE CASE fc.difficulty_tier::text WHEN 'fgv' THEN 1 WHEN 'fcc_outras' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
      END ASC, fc.id
    LIMIT v_rev_cap
  ),
  focus_cards AS (
    SELECT
      fc.id,
      2 AS tier_rank,
      CASE
        WHEN v_has_preferred_boards
          AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
        THEN 0 ELSE 1
      END AS board_rank,
      uan.created_at AS sort_ts,
      COALESCE(f.stability, 0) AS stab
    FROM public.user_active_nodes uan
    JOIN eligible_nodes en ON en.node_id = uan.node_id
    JOIN public.feed_cards fc ON fc.primary_node_id = uan.node_id
    LEFT JOIN public.user_node_fsrs f ON f.user_id = v_user_id AND f.node_id = uan.node_id
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE uan.user_id = v_user_id
      AND uan.template_id = v_template_id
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
    ORDER BY row_number() OVER (
      PARTITION BY fc.discipline_id
      ORDER BY
        CASE
          WHEN v_has_preferred_boards
            AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
          THEN 0 ELSE 1
        END ASC,
        CASE
          WHEN COALESCE(f.stability, 0) < 2 THEN CASE fc.difficulty_tier::text WHEN 'letra_lei' THEN 1 WHEN 'lei_seca_modificada' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
          WHEN COALESCE(f.stability, 0) < 5 THEN CASE fc.difficulty_tier::text WHEN 'lei_seca_modificada' THEN 1 WHEN 'cebraspe' THEN 2 WHEN 'fgv' THEN 3 ELSE 4 END
          ELSE CASE fc.difficulty_tier::text WHEN 'fgv' THEN 1 WHEN 'fcc_outras' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
        END ASC,
        fc.created_at DESC, fc.id
    ),
      CASE
        WHEN v_has_preferred_boards
          AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
        THEN 0 ELSE 1
      END ASC,
      CASE
        WHEN COALESCE(f.stability, 0) < 2 THEN CASE fc.difficulty_tier::text WHEN 'letra_lei' THEN 1 WHEN 'lei_seca_modificada' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
        WHEN COALESCE(f.stability, 0) < 5 THEN CASE fc.difficulty_tier::text WHEN 'lei_seca_modificada' THEN 1 WHEN 'cebraspe' THEN 2 WHEN 'fgv' THEN 3 ELSE 4 END
        ELSE CASE fc.difficulty_tier::text WHEN 'fgv' THEN 1 WHEN 'fcc_outras' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
      END ASC,
      fc.created_at DESC, fc.id
    LIMIT v_limit
  ),
  escape_cards AS (
    SELECT
      fc.id,
      3 AS tier_rank,
      CASE
        WHEN v_has_preferred_boards
          AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
        THEN 0 ELSE 1
      END AS board_rank,
      fc.created_at AS sort_ts,
      0::numeric AS stab
    FROM eligible_nodes en
    JOIN public.feed_cards fc ON fc.primary_node_id = en.node_id
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE en.node_id NOT IN (
      SELECT node_id FROM public.user_active_nodes
      WHERE user_id = v_user_id AND template_id = v_template_id
    )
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
    ORDER BY row_number() OVER (
      PARTITION BY fc.discipline_id
      ORDER BY
        CASE
          WHEN v_has_preferred_boards
            AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
          THEN 0 ELSE 1
        END ASC,
        en.priority_order ASC, fc.created_at DESC, fc.id
    ),
      CASE
        WHEN v_has_preferred_boards
          AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
        THEN 0 ELSE 1
      END ASC,
      en.priority_order ASC, fc.created_at DESC, fc.id
    LIMIT v_limit
  ),
  reinforce_cards AS (
    SELECT
      fc.id,
      4 AS tier_rank,
      CASE
        WHEN v_has_preferred_boards
          AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
        THEN 0 ELSE 1
      END AS board_rank,
      COALESCE(ls.answered_at, fc.created_at) AS sort_ts,
      0::numeric AS stab
    FROM public.feed_cards fc
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE fc.status = 'aprovado'
      AND (v_obj_only OR fc.card_type = 'question')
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
    ORDER BY row_number() OVER (
      PARTITION BY fc.discipline_id
      ORDER BY
        CASE WHEN ls.is_correct IS FALSE THEN 0 ELSE 1 END ASC,
        CASE
          WHEN v_has_preferred_boards
            AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
          THEN 0 ELSE 1
        END ASC,
        COALESCE(ls.answered_at, '1970-01-01'::timestamptz) ASC, fc.id
    ),
      CASE WHEN ls.is_correct IS FALSE THEN 0 ELSE 1 END ASC,
      CASE
        WHEN v_has_preferred_boards
          AND public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_preferred_boards)
        THEN 0 ELSE 1
      END ASC,
      COALESCE(ls.answered_at, '1970-01-01'::timestamptz) ASC, fc.id
    LIMIT v_limit
  ),
  candidates AS (
    SELECT id, tier_rank, board_rank, sort_ts FROM due_revisions
    UNION ALL SELECT id, tier_rank, board_rank, sort_ts FROM focus_cards
    UNION ALL SELECT id, tier_rank, board_rank, sort_ts FROM escape_cards
    UNION ALL SELECT id, tier_rank, board_rank, sort_ts FROM reinforce_cards
  ),
  combined AS (
    SELECT c.*, row_number() OVER (
      PARTITION BY fc.discipline_id ORDER BY c.tier_rank, c.board_rank, c.sort_ts, c.id
    ) AS discipline_slot
    FROM candidates c
    JOIN public.feed_cards fc ON fc.id = c.id
    ORDER BY discipline_slot, c.tier_rank, c.board_rank, c.sort_ts, c.id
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
    ORDER BY c.discipline_slot, c.tier_rank, c.board_rank, c.sort_ts, c.id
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

-- 4. get_explore_feed: filtro real por p_bancas (UPPER/TRIM via helper),
-- compatibilidade com p_difficulty_tier e freemium, last_seen determinístico e p_exclude_ids
DROP FUNCTION IF EXISTS public.get_explore_feed(text, uuid, uuid, text, integer, integer);

CREATE OR REPLACE FUNCTION public.get_explore_feed(
  p_mode text DEFAULT 'browse'::text,
  p_discipline_id uuid DEFAULT NULL::uuid,
  p_node_id uuid DEFAULT NULL::uuid,
  p_difficulty_tier text DEFAULT NULL::text,
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0,
  p_bancas text[] DEFAULT NULL::text[],
  p_exclude_ids uuid[] DEFAULT NULL::uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_is_pro boolean := false;
  v_has_active_nodes boolean := false;
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50);
  v_offset integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_mode text := COALESCE(p_mode, 'browse');
  v_items jsonb;
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
  v_bancas text[] := '{}'::text[];
  v_has_banca_filter boolean := false;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  SELECT COALESCE(
    ARRAY(
      SELECT DISTINCT public.papiragram_normalize_banca(b)
      FROM unnest(COALESCE(p_bancas, '{}'::text[])) AS b
      WHERE public.papiragram_normalize_banca(b) IS NOT NULL
    ),
    '{}'::text[]
  ) INTO v_bancas;

  v_bancas := COALESCE(v_bancas, '{}'::text[]);
  v_has_banca_filter := COALESCE(cardinality(v_bancas), 0) > 0;

  v_is_pro := papiragram_private.is_pro(v_user_id);
  IF v_mode NOT IN ('browse', 'saved', 'errors', 'light_review') THEN
    v_mode := 'browse';
  END IF;
  IF NOT v_is_pro AND (NOT papiragram_private.freemium_enabled()
    OR v_mode IN ('saved', 'errors') OR p_discipline_id IS NOT NULL
    OR p_node_id IS NOT NULL OR p_difficulty_tier IS NOT NULL OR v_has_banca_filter) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PRO_REQUIRED',
      'trigger', CASE v_mode WHEN 'saved' THEN 'caderno_cirurgico'
        WHEN 'errors' THEN 'virada_de_chave' ELSE 'filter' END
    );
  END IF;

  IF v_mode IN ('browse', 'light_review')
     AND p_discipline_id IS NULL
     AND p_node_id IS NULL
     AND p_difficulty_tier IS NULL
     AND NOT v_has_banca_filter THEN
    SELECT EXISTS (
      SELECT 1 FROM public.user_active_nodes WHERE user_id = v_user_id
    ) INTO v_has_active_nodes;

    IF NOT v_has_active_nodes AND NOT papiragram_private.freemium_enabled() THEN
      RETURN jsonb_build_object(
        'success', true,
        'mode', v_mode,
        'count', 0,
        'items', '[]'::jsonb,
        'notice', 'Selecione uma disciplina, tópico ou configure seu edital ativo.'
      );
    END IF;
  END IF;

  WITH latest_interactions AS (
    SELECT DISTINCT ON (uci.card_id)
      uci.card_id,
      uci.is_correct,
      uci.answered_at
    FROM public.user_card_interactions uci
    WHERE uci.user_id = v_user_id
      AND uci.invalidated_at IS NULL
    ORDER BY uci.card_id, uci.answered_at DESC, uci.id DESC
  ),
  ranked_cards AS (
    SELECT
      fc.id,
      fc.card_type,
      fc.discipline_id,
      fc.primary_node_id,
      fc.difficulty_tier,
      fc.content_payload,
      fc.created_at,
      li.is_correct AS last_is_correct,
      li.answered_at AS last_answered_at,
      (usc.card_id IS NOT NULL) AS is_saved,
      CASE
        WHEN li.card_id IS NULL THEN 0
        WHEN li.is_correct IS FALSE THEN 1
        ELSE 2
      END AS priority_rank,
      CASE
        WHEN v_mode = 'light_review' AND v_obj_only THEN
          CASE
            WHEN fc.content_payload->>'cognitive_tier' = 'memorizacao'
              OR fc.difficulty_tier::text = 'letra_lei'
              OR upper(COALESCE(fc.content_payload->>'banca', '')) = 'PAPIRAGRAM'
            THEN 0
            ELSE 1
          END
        ELSE 0
      END AS light_rank
    FROM public.feed_cards fc
    LEFT JOIN latest_interactions li ON li.card_id = fc.id
    LEFT JOIN public.user_saved_cards usc
      ON usc.user_id = v_user_id AND usc.card_id = fc.id
    WHERE fc.status = 'aprovado'
      AND (p_exclude_ids IS NULL OR NOT (fc.id = ANY(p_exclude_ids)))
      AND (p_discipline_id IS NULL OR fc.discipline_id = p_discipline_id)
      AND (
        p_node_id IS NULL
        OR fc.primary_node_id = p_node_id
        OR fc.secondary_node_ids @> ARRAY[p_node_id]
      )
      AND (
        p_discipline_id IS NOT NULL
        OR p_node_id IS NOT NULL
        OR p_difficulty_tier IS NOT NULL
        OR v_has_banca_filter
        OR v_mode IN ('saved', 'errors')
        OR (papiragram_private.freemium_enabled() AND NOT v_has_active_nodes)
        OR fc.primary_node_id IN (
          SELECT uan.node_id
          FROM public.user_active_nodes uan
          WHERE uan.user_id = v_user_id
        )
      )
      AND (NOT v_has_banca_filter OR public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_bancas))
      AND (p_difficulty_tier IS NULL OR fc.difficulty_tier::text = p_difficulty_tier)
      AND (
        (v_mode = 'browse' AND public.papiragram_card_matches_catalog_policy(
          fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
        ))
        OR (v_mode = 'saved' AND usc.card_id IS NOT NULL)
        OR (v_mode = 'errors' AND li.is_correct IS FALSE AND (
          CASE WHEN v_obj_only
            THEN public.papiragram_is_objective_question(fc.card_type::text, fc.content_payload)
            ELSE fc.card_type = 'question'
          END
        ))
        OR (v_mode = 'light_review' AND (
          CASE WHEN v_obj_only THEN
            public.papiragram_card_matches_catalog_policy(
              fc.card_type::text, fc.content_payload, fc.dossier_id, true, v_v2_only
            )
          ELSE
            fc.card_type IN ('carousel', 'short_post', 'photo_post')
            AND (NOT v_v2_only OR fc.dossier_id IS NOT NULL)
          END
        ))
      )
    ORDER BY
      light_rank ASC,
      priority_rank ASC,
      li.answered_at ASC NULLS FIRST,
      fc.created_at DESC,
      fc.id DESC
    LIMIT v_limit
    OFFSET v_offset
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'card_type', card_type,
        'discipline_id', discipline_id,
        'primary_node_id', primary_node_id,
        'difficulty_tier', difficulty_tier,
        'content_payload', content_payload,
        'created_at', created_at,
        'last_is_correct', last_is_correct,
        'last_answered_at', last_answered_at,
        'is_saved', is_saved
      )
      ORDER BY light_rank ASC, priority_rank ASC, last_answered_at ASC NULLS FIRST, created_at DESC, id DESC
    ),
    '[]'::jsonb
  )
  INTO v_items
  FROM ranked_cards;

  RETURN jsonb_build_object(
    'success', true,
    'mode', v_mode,
    'count', jsonb_array_length(v_items),
    'items', v_items
  );
END;
$$;

-- 5. get_sandwich_pair: ignorar interações invalidadas em last_answered_at
CREATE OR REPLACE FUNCTION public.get_sandwich_pair(
  p_card_id uuid,
  p_exclude_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_origin record;
  v_reinforcement jsonb := NULL;
  v_validation jsonb := NULL;
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  SELECT id, discipline_id, primary_node_id, concept_key
  INTO v_origin
  FROM public.feed_cards
  WHERE id = p_card_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Card de origem não encontrado.');
  END IF;

  IF NOT v_obj_only THEN
    SELECT jsonb_build_object(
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
    INTO v_reinforcement
    FROM public.feed_cards fc
    WHERE fc.status = 'aprovado'
      AND fc.id <> p_card_id
      AND fc.card_type IN ('carousel', 'short_post', 'poll')
      AND (NOT v_v2_only OR fc.dossier_id IS NOT NULL)
      AND (
        (v_origin.concept_key IS NOT NULL AND fc.concept_key = v_origin.concept_key)
        OR fc.primary_node_id = v_origin.primary_node_id
      )
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
    ORDER BY
      CASE WHEN v_origin.concept_key IS NOT NULL AND fc.concept_key = v_origin.concept_key THEN 0 ELSE 1 END ASC,
      CASE fc.card_type WHEN 'carousel' THEN 0 WHEN 'short_post' THEN 1 ELSE 2 END ASC,
      fc.created_at DESC
    LIMIT 1;
  END IF;

  SELECT jsonb_build_object(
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
  INTO v_validation
  FROM public.feed_cards fc
  LEFT JOIN LATERAL (
    SELECT max(uci.answered_at) AS last_answered_at
    FROM public.user_card_interactions uci
    WHERE uci.user_id = v_user_id
      AND uci.card_id = fc.id
      AND uci.invalidated_at IS NULL
  ) ls ON true
  WHERE fc.status = 'aprovado'
    AND fc.id <> p_card_id
    AND public.papiragram_card_matches_catalog_policy(
      fc.card_type::text, fc.content_payload, fc.dossier_id, true, v_v2_only
    )
    AND (
      (v_origin.concept_key IS NOT NULL AND fc.concept_key = v_origin.concept_key)
      OR fc.primary_node_id = v_origin.primary_node_id
    )
    AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
  ORDER BY
    CASE WHEN v_origin.concept_key IS NOT NULL AND fc.concept_key = v_origin.concept_key THEN 0 ELSE 1 END ASC,
    COALESCE(ls.last_answered_at, '1970-01-01'::timestamptz) ASC,
    fc.created_at DESC
  LIMIT 1;

  RETURN jsonb_build_object(
    'success', true,
    'reinforcement', v_reinforcement,
    'validation', v_validation
  );
END;
$$;

-- 6. submit_card_answer: gravar xp_earned real em user_card_interactions e unificar vidas (lives_count canônica + sync lives + last_life_lost_at)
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

  IF v_source NOT IN ('for_you', 'explore', 'weekend_challenge') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Origem do feed inválida.');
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

  IF v_kind = 'objective' AND v_correct IS NOT NULL AND v_card.primary_node_id IS NOT NULL THEN
    SELECT needs_sandwich_reinforcement, last_error_at
    INTO v_fsrs
    FROM public.user_node_fsrs
    WHERE user_id = v_user_id AND node_id = v_card.primary_node_id;

    IF FOUND AND (
      COALESCE(v_fsrs.needs_sandwich_reinforcement, false) = TRUE
      OR (v_fsrs.last_error_at IS NOT NULL AND v_fsrs.last_error_at >= now() - INTERVAL '24 hours')
    ) THEN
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
        user_id, node_id, discipline_id, attempts_count, correct_count, last_sandwich_failed
      )
      VALUES (
        v_user_id,
        v_card.primary_node_id,
        v_card.discipline_id,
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

-- 7. sync_user_daily_state: operar sobre a mesma coluna canônica lives_count e manter lives sincronizada
CREATE OR REPLACE FUNCTION public.sync_user_daily_state(
  p_display_name text DEFAULT 'Estudante'::text,
  p_avatar_url text DEFAULT NULL::text,
  p_timezone text DEFAULT 'America/Sao_Paulo'::text
)
RETURNS public.papiragram_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_profile public.papiragram_profiles;
  v_local_today DATE;
  v_local_yesterday DATE;
  v_hours_elapsed NUMERIC;
  v_lives_to_add INTEGER;
  v_current_lives SMALLINT;
  v_bronze_league_id UUID;
  v_valid_tz BOOLEAN := FALSE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;

  IF NULLIF(p_timezone, '') IS NOT NULL THEN
    SELECT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = p_timezone) INTO v_valid_tz;
  END IF;

  INSERT INTO public.papiragram_profiles (user_id, display_name, avatar_url, timezone, timezone_updated_at)
  VALUES (
    v_user_id,
    COALESCE(NULLIF(p_display_name, ''), 'Estudante'),
    p_avatar_url,
    CASE WHEN v_valid_tz THEN p_timezone ELSE 'America/Sao_Paulo' END,
    CASE WHEN v_valid_tz THEN now() ELSE NULL END
  )
  ON CONFLICT (user_id) DO UPDATE
  SET
    timezone = CASE
      WHEN v_valid_tz
        AND p_timezone IS DISTINCT FROM public.papiragram_profiles.timezone
        AND (
          public.papiragram_profiles.timezone_updated_at IS NULL
          OR public.papiragram_profiles.timezone_updated_at <= now() - INTERVAL '24 hours'
        )
      THEN p_timezone
      ELSE public.papiragram_profiles.timezone
    END,
    timezone_updated_at = CASE
      WHEN v_valid_tz
        AND p_timezone IS DISTINCT FROM public.papiragram_profiles.timezone
        AND (
          public.papiragram_profiles.timezone_updated_at IS NULL
          OR public.papiragram_profiles.timezone_updated_at <= now() - INTERVAL '24 hours'
        )
      THEN now()
      ELSE public.papiragram_profiles.timezone_updated_at
    END
  RETURNING * INTO v_profile;

  IF NOT EXISTS (
    SELECT 1 FROM public.league_members lm
    JOIN public.leagues l ON l.id = lm.league_id
    WHERE lm.user_id = v_user_id AND l.is_private = false
  ) THEN
    SELECT id INTO v_bronze_league_id FROM public.leagues WHERE is_private = false AND tier_level = 1 LIMIT 1;
    IF v_bronze_league_id IS NOT NULL THEN
      INSERT INTO public.league_members (league_id, user_id) VALUES (v_bronze_league_id, v_user_id) ON CONFLICT DO NOTHING;
    END IF;
  END IF;

  v_local_today := (now() AT TIME ZONE COALESCE(NULLIF(v_profile.timezone, ''), 'America/Sao_Paulo'))::DATE;
  v_local_yesterday := v_local_today - INTERVAL '1 day';

  v_current_lives := COALESCE(v_profile.lives_count, v_profile.lives, 5);
  IF v_current_lives < 5 AND v_profile.last_life_lost_at IS NOT NULL THEN
    v_hours_elapsed := EXTRACT(EPOCH FROM (now() - v_profile.last_life_lost_at)) / 3600.0;
    v_lives_to_add := FLOOR(v_hours_elapsed / 4.0)::INTEGER;
    IF v_lives_to_add > 0 THEN
      v_current_lives := LEAST(5, v_current_lives + v_lives_to_add)::SMALLINT;
      IF v_current_lives = 5 THEN
        v_profile.last_life_lost_at := NULL;
      ELSE
        v_profile.last_life_lost_at := v_profile.last_life_lost_at + (v_lives_to_add * INTERVAL '4 hours');
      END IF;
    END IF;
  END IF;

  IF v_profile.last_goal_completed_date IS NOT NULL AND v_profile.last_goal_completed_date < v_local_yesterday THEN
    IF v_profile.streak_freeze_count > 0 AND v_profile.last_goal_completed_date = (v_local_today - INTERVAL '2 days')::DATE THEN
      v_profile.streak_freeze_count := v_profile.streak_freeze_count - 1;
      v_profile.last_goal_completed_date := v_local_yesterday;
    ELSE
      v_profile.streak_count := 0;
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.user_daily_quests
    WHERE user_id = v_user_id AND quest_date = v_local_today
  ) THEN
    v_profile.daily_questions_count := 0;
    v_profile.current_combo_count := 0;

    INSERT INTO public.user_daily_quests (user_id, quest_date, quest_code, target_value, reward_coins)
    VALUES
      (v_user_id, v_local_today, 'DAILY_GOAL_20', 20, 20),
      (v_user_id, v_local_today, 'COMBO_5', 5, 15),
      (v_user_id, v_local_today, 'COMPLETE_2_CAROUSELS', 2, 15)
    ON CONFLICT (user_id, quest_date, quest_code) DO NOTHING;
  END IF;

  PERFORM set_config('app.bypass_profile_guard', 'true', true);

  UPDATE public.papiragram_profiles
  SET
    lives_count = v_current_lives,
    lives = v_current_lives,
    last_life_lost_at = v_profile.last_life_lost_at,
    streak_count = v_profile.streak_count,
    streak_freeze_count = v_profile.streak_freeze_count,
    last_goal_completed_date = v_profile.last_goal_completed_date,
    daily_questions_count = v_profile.daily_questions_count,
    current_combo_count = v_profile.current_combo_count
  WHERE user_id = v_user_id
  RETURNING * INTO v_profile;

  RETURN v_profile;
END;
$function$;

-- 8. Permissões explícitas nas RPCs atualizadas
REVOKE EXECUTE ON FUNCTION
  public.get_for_you_queue(integer, uuid[]),
  public.get_explore_feed(text, uuid, uuid, text, integer, integer, text[], uuid[]),
  public.get_sandwich_pair(uuid, uuid[]),
  public.submit_card_answer(uuid, text, boolean, integer, text, text, uuid, boolean, timestamptz),
  public.sync_user_daily_state(text, text, text)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
  public.get_for_you_queue(integer, uuid[]),
  public.get_explore_feed(text, uuid, uuid, text, integer, integer, text[], uuid[]),
  public.get_sandwich_pair(uuid, uuid[]),
  public.submit_card_answer(uuid, text, boolean, integer, text, text, uuid, boolean, timestamptz),
  public.sync_user_daily_state(text, text, text)
TO authenticated;

COMMIT;
