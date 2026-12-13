BEGIN;

ALTER TABLE public.shared_mock_exam_attempts ADD COLUMN IF NOT EXISTS attempt_key uuid;

CREATE UNIQUE INDEX IF NOT EXISTS shared_mock_exam_attempt_key_idx
  ON public.shared_mock_exam_attempts (shared_exam_id, user_id, attempt_key)
  WHERE attempt_key IS NOT NULL;

CREATE OR REPLACE FUNCTION papiragram_private.sample_mock_exam_questions(
  uid uuid, exam_id uuid, p_quantity integer, v_discipline_ids uuid[], v_node_ids uuid[],
  v_bancas text[], v_tiers smallint[], v_source_mode text, v_obj_only boolean, v_v2_only boolean
)
RETURNS jsonb
LANGUAGE sql STABLE
SET search_path = ''
AS $function$
  WITH candidate_pool AS (
    SELECT
      f.id,
      f.primary_node_id AS node_id,
      f.discipline_id,
      f.concept_key,
      f.difficulty_tier,
      f.content_payload,
      COALESCE(tn.name, 'Tópico') AS topic_name,
      COALESCE(dn.name, 'Disciplina') AS discipline_name,
      md5(exam_id::text || f.id::text) AS shuffle,
      CASE
        WHEN v_source_mode = 'pontos_fracos' AND EXISTS (
          SELECT 1 FROM public.user_error_notebook uen
          WHERE uen.user_id = uid AND uen.card_id = f.id
            AND uen.resolved_at IS NULL AND uen.invalidated_at IS NULL
        ) THEN 0
        WHEN v_source_mode = 'misto' AND NOT EXISTS (
          SELECT 1 FROM public.user_card_interactions uci
          WHERE uci.user_id = uid AND uci.card_id = f.id AND uci.invalidated_at IS NULL
        ) THEN 0
        ELSE 1
      END AS priority_bucket
    FROM public.feed_cards f
    LEFT JOIN public.taxonomy_nodes tn ON tn.id = f.primary_node_id
    LEFT JOIN public.taxonomy_nodes dn ON dn.id = f.discipline_id
    WHERE f.status = 'aprovado'
      AND public.papiragram_is_objective_question(f.card_type::text, f.content_payload)
      AND public.papiragram_card_matches_catalog_policy(
        f.card_type::text, f.content_payload, f.dossier_id, v_obj_only, v_v2_only
      )
      AND COALESCE(tn.is_active, true)
      AND COALESCE(dn.is_active, true)
      AND COALESCE(f.content_payload->>'enunciado', '') <> ''
      AND COALESCE(f.content_payload->>'gabarito', '') <> ''
      AND jsonb_typeof(f.content_payload->'alternativas') = 'array'
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(f.content_payload->'alternativas') opt
        WHERE opt->>'id' = f.content_payload->>'gabarito'
      )
      AND (
        (cardinality(v_discipline_ids) = 0 AND cardinality(v_node_ids) = 0)
        OR f.discipline_id = ANY(v_discipline_ids)
        OR f.primary_node_id = ANY(v_node_ids)
        OR COALESCE(f.secondary_node_ids, '{}'::uuid[]) && v_node_ids
      )
      AND (cardinality(v_bancas) = 0 OR public.papiragram_normalize_banca(f.content_payload->>'banca') = ANY(v_bancas))
      AND (cardinality(v_tiers) = 0 OR public.papiragram_question_level(f.difficulty_tier::text, f.content_payload) = ANY(v_tiers))
      AND (
        v_source_mode = 'misto'
        OR (
          v_source_mode = 'ineditas'
          AND NOT EXISTS (
            SELECT 1 FROM public.user_card_interactions uci
            WHERE uci.user_id = uid AND uci.card_id = f.id AND uci.invalidated_at IS NULL
          )
        )
        OR (
          v_source_mode = 'pontos_fracos'
          AND (
            EXISTS (
              SELECT 1 FROM public.user_error_notebook uen
              WHERE uen.user_id = uid AND uen.card_id = f.id
                AND uen.resolved_at IS NULL AND uen.invalidated_at IS NULL
            )
            OR EXISTS (
              SELECT 1 FROM public.papiragram_topic_progress ptp
              WHERE ptp.user_id = uid AND ptp.node_id = f.primary_node_id
                AND (
                  ptp.analytics_topic->>'is_at_risk' = 'true'
                  OR (
                    COALESCE((ptp.analytics_topic->>'attempts')::int, 0) >= 1
                    AND COALESCE((ptp.analytics_topic->>'recent_accuracy_pct')::numeric, 100) < 65
                  )
                )
            )
            OR EXISTS (
              SELECT 1 FROM public.user_node_fsrs unf
              WHERE unf.user_id = uid AND unf.node_id = f.primary_node_id
                AND (unf.needs_sandwich_reinforcement IS TRUE OR COALESCE(unf.lapses, 0) > 0)
            )
            OR EXISTS (
              SELECT 1 FROM (
                SELECT DISTINCT ON (uci.card_id) uci.is_correct
                FROM public.user_card_interactions uci
                WHERE uci.user_id = uid AND uci.card_id = f.id AND uci.invalidated_at IS NULL
                ORDER BY uci.card_id, uci.answered_at DESC, uci.id DESC
              ) last_i
              WHERE last_i.is_correct IS FALSE
            )
          )
        )
      )
  ), distributed AS (
    SELECT c.*,
      row_number() OVER (PARTITION BY COALESCE(c.discipline_id, c.node_id, c.id) ORDER BY c.priority_bucket, c.shuffle) AS disc_slot
    FROM candidate_pool c
  ), selected AS (
    SELECT d.*,
      row_number() OVER (ORDER BY d.disc_slot, d.priority_bucket, d.shuffle) AS position
    FROM distributed d
    ORDER BY position
    LIMIT p_quantity
  )
  SELECT jsonb_agg(jsonb_build_object(
    'card_id', s.id,
    'node_id', s.node_id,
    'discipline_id', s.discipline_id,
    'discipline', s.discipline_name,
    'topic', s.topic_name,
    'concept_key', s.concept_key,
    'formato', COALESCE(s.content_payload->>'formato', ''),
    'banca', COALESCE(public.papiragram_normalize_banca(s.content_payload->>'banca'), s.content_payload->>'banca', ''),
    'cognitive_tier', 'N' || public.papiragram_question_level(s.difficulty_tier::text, s.content_payload)::text,
    'enunciado', s.content_payload->>'enunciado',
    'alternativas', (SELECT jsonb_agg(jsonb_build_object('id', opt->>'id', 'texto', opt->>'texto') ORDER BY ord)
      FROM jsonb_array_elements(s.content_payload->'alternativas') WITH ORDINALITY a(opt, ord)),
    'gabarito', s.content_payload->>'gabarito',
    'comentario', s.content_payload->>'comentario',
    'ponto_chave', s.content_payload->>'ponto_chave',
    'normative_basis', s.content_payload->'normative_basis'
  ) ORDER BY s.position)
  FROM selected s;
$function$;

REVOKE EXECUTE ON FUNCTION papiragram_private.sample_mock_exam_questions(
  uuid, uuid, integer, uuid[], uuid[], text[], smallint[], text, boolean, boolean
) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.count_mock_exam_candidates(p_filters jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  uid uuid := auth.uid();
  v_filters jsonb := COALESCE(p_filters, '{}'::jsonb);
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
  v_discipline_ids uuid[] := '{}'::uuid[];
  v_node_ids uuid[] := '{}'::uuid[];
  v_bancas text[] := '{}'::text[];
  v_tiers smallint[] := '{}'::smallint[];
  v_source_mode text := COALESCE(NULLIF(LOWER(TRIM(v_filters->>'source_mode')), ''), 'misto');
  v_has_bancas boolean := false;
  v_has_tiers boolean := false;
  v_total integer := 0;
  v_ce_count integer := 0;
  v_me_count integer := 0;
  v_by_banca jsonb := '{}'::jsonb;
  v_by_tier jsonb := '{}'::jsonb;
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED');
  END IF;

  IF jsonb_typeof(v_filters) <> 'object' THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_CONFIG');
  END IF;

  IF v_source_mode NOT IN ('misto', 'ineditas', 'pontos_fracos') THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_CONFIG');
  END IF;

  IF jsonb_typeof(v_filters->'discipline_ids') = 'array' THEN
    SELECT COALESCE(ARRAY(
      SELECT DISTINCT val::uuid
      FROM jsonb_array_elements_text(v_filters->'discipline_ids') AS val
      WHERE val ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    ), '{}'::uuid[]) INTO v_discipline_ids;
  END IF;

  IF jsonb_typeof(v_filters->'node_ids') = 'array' THEN
    SELECT COALESCE(ARRAY(
      SELECT DISTINCT val::uuid
      FROM jsonb_array_elements_text(v_filters->'node_ids') AS val
      WHERE val ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    ), '{}'::uuid[]) INTO v_node_ids;
  END IF;

  IF jsonb_typeof(v_filters->'bancas') = 'array' THEN
    SELECT COALESCE(ARRAY(
      SELECT DISTINCT public.papiragram_normalize_banca(val)
      FROM jsonb_array_elements_text(v_filters->'bancas') AS val
      WHERE UPPER(TRIM(val)) NOT IN ('', 'TODAS', 'ALL')
        AND public.papiragram_normalize_banca(val) IS NOT NULL
    ), '{}'::text[]) INTO v_bancas;
  END IF;
  v_has_bancas := COALESCE(cardinality(v_bancas), 0) > 0;

  IF jsonb_typeof(v_filters->'cognitive_tiers') = 'array' THEN
    SELECT COALESCE(ARRAY(
      SELECT DISTINCT public.papiragram_normalize_cognitive_tier(val)
      FROM jsonb_array_elements_text(v_filters->'cognitive_tiers') AS val
      WHERE public.papiragram_normalize_cognitive_tier(val) IS NOT NULL
    ), '{}'::smallint[]) INTO v_tiers;
  END IF;
  v_has_tiers := COALESCE(cardinality(v_tiers), 0) > 0;

  WITH eligible AS (
    SELECT
      f.id,
      COALESCE(f.content_payload->>'formato', '') AS formato,
      COALESCE(public.papiragram_normalize_banca(f.content_payload->>'banca'), 'PAPIRAGRAM') AS banca_norm,
      public.papiragram_question_level(f.difficulty_tier::text, f.content_payload) AS tier_num
    FROM public.feed_cards f
    LEFT JOIN public.taxonomy_nodes tn ON tn.id = f.primary_node_id
    LEFT JOIN public.taxonomy_nodes dn ON dn.id = f.discipline_id
    WHERE f.status = 'aprovado'
      AND public.papiragram_is_objective_question(f.card_type::text, f.content_payload)
      AND public.papiragram_card_matches_catalog_policy(
        f.card_type::text, f.content_payload, f.dossier_id, v_obj_only, v_v2_only
      )
      AND COALESCE(tn.is_active, true)
      AND COALESCE(dn.is_active, true)
      AND COALESCE(f.content_payload->>'enunciado', '') <> ''
      AND COALESCE(f.content_payload->>'gabarito', '') <> ''
      AND jsonb_typeof(f.content_payload->'alternativas') = 'array'
      AND EXISTS (
        SELECT 1
        FROM jsonb_array_elements(f.content_payload->'alternativas') opt
        WHERE opt->>'id' = f.content_payload->>'gabarito'
      )
      AND (
        (cardinality(v_discipline_ids) = 0 AND cardinality(v_node_ids) = 0)
        OR f.discipline_id = ANY(v_discipline_ids)
        OR f.primary_node_id = ANY(v_node_ids)
        OR COALESCE(f.secondary_node_ids, '{}'::uuid[]) && v_node_ids
      )
      AND (
        NOT v_has_bancas
        OR public.papiragram_normalize_banca(f.content_payload->>'banca') = ANY(v_bancas)
      )
      AND (
        NOT v_has_tiers
        OR public.papiragram_question_level(f.difficulty_tier::text, f.content_payload) = ANY(v_tiers)
      )
      AND (
        v_source_mode = 'misto'
        OR (
          v_source_mode = 'ineditas'
          AND NOT EXISTS (
            SELECT 1
            FROM public.user_card_interactions uci
            WHERE uci.user_id = uid
              AND uci.card_id = f.id
              AND uci.invalidated_at IS NULL
          )
        )
        OR (
          v_source_mode = 'pontos_fracos'
          AND (
            EXISTS (
              SELECT 1
              FROM public.user_error_notebook uen
              WHERE uen.user_id = uid
                AND uen.card_id = f.id
                AND uen.resolved_at IS NULL
                AND uen.invalidated_at IS NULL
            )
            OR EXISTS (
              SELECT 1
              FROM public.papiragram_topic_progress ptp
              WHERE ptp.user_id = uid
                AND ptp.node_id = f.primary_node_id
                AND (
                  ptp.analytics_topic->>'is_at_risk' = 'true'
                  OR (
                    COALESCE((ptp.analytics_topic->>'attempts')::int, 0) >= 1
                    AND COALESCE((ptp.analytics_topic->>'recent_accuracy_pct')::numeric, 100) < 65
                  )
                )
            )
            OR EXISTS (
              SELECT 1
              FROM public.user_node_fsrs unf
              WHERE unf.user_id = uid
                AND unf.node_id = f.primary_node_id
                AND (unf.needs_sandwich_reinforcement IS TRUE OR COALESCE(unf.lapses, 0) > 0)
            )
            OR EXISTS (
              SELECT 1
              FROM (
                SELECT DISTINCT ON (uci.card_id) uci.is_correct
                FROM public.user_card_interactions uci
                WHERE uci.user_id = uid
                  AND uci.card_id = f.id
                  AND uci.invalidated_at IS NULL
                ORDER BY uci.card_id, uci.answered_at DESC, uci.id DESC
              ) last_i
              WHERE last_i.is_correct IS FALSE
            )
          )
        )
      )
  )
  SELECT
    COUNT(*)::int,
    COUNT(*) FILTER (WHERE formato = 'certo_errado')::int,
    COUNT(*) FILTER (WHERE formato = 'multipla_escolha')::int,
    COALESCE((SELECT jsonb_object_agg(banca_norm, cnt) FROM (SELECT banca_norm, COUNT(*)::int AS cnt FROM eligible GROUP BY banca_norm) b), '{}'::jsonb),
    COALESCE((SELECT jsonb_object_agg('N' || tier_num::text, cnt) FROM (SELECT tier_num, COUNT(*)::int AS cnt FROM eligible GROUP BY tier_num) t), '{}'::jsonb)
  INTO v_total, v_ce_count, v_me_count, v_by_banca, v_by_tier
  FROM eligible;

  RETURN jsonb_build_object(
    'success', true,
    'total', COALESCE(v_total, 0),
    'certo_errado_count', COALESCE(v_ce_count, 0),
    'multipla_escolha_count', COALESCE(v_me_count, 0),
    'by_banca', COALESCE(v_by_banca, '{}'::jsonb),
    'by_tier', COALESCE(v_by_tier, '{}'::jsonb),
    'auto_cebraspe_rule', (v_has_bancas AND v_bancas = ARRAY['CEBRASPE'])
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.start_papiragram_mock_exam(p_mode text DEFAULT 'custom'::text, p_quantity integer DEFAULT 20, p_criterion text DEFAULT NULL::text, p_discipline_ids uuid[] DEFAULT NULL::uuid[], p_node_ids uuid[] DEFAULT NULL::uuid[], p_bancas text[] DEFAULT NULL::text[], p_cognitive_tiers text[] DEFAULT NULL::text[], p_source_mode text DEFAULT 'misto'::text, p_timer_mode text DEFAULT 'free'::text, p_timer_seconds integer DEFAULT 0, p_scoring_rule text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  uid uuid := auth.uid();
  template uuid;
  exam_id uuid := gen_random_uuid();
  analytics jsonb;
  bank jsonb;
  public_bank jsonb;
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
  v_mode text := COALESCE(NULLIF(LOWER(TRIM(p_mode)), ''), 'custom');
  v_source_mode text := COALESCE(NULLIF(LOWER(TRIM(p_source_mode)), ''), 'misto');
  v_timer_mode text := COALESCE(NULLIF(LOWER(TRIM(p_timer_mode)), ''), 'free');
  v_discipline_ids uuid[] := COALESCE(p_discipline_ids, '{}'::uuid[]);
  v_node_ids uuid[] := COALESCE(p_node_ids, '{}'::uuid[]);
  v_bancas text[] := '{}'::text[];
  v_tiers smallint[] := '{}'::smallint[];
  v_has_bancas boolean := false;
  v_has_tiers boolean := false;
  v_scoring_rule text;
  v_timer_seconds integer := 0;
  v_config jsonb;
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED');
  END IF;

  IF papiragram_private.freemium_enabled() AND NOT papiragram_private.is_pro(uid) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PRO_REQUIRED', 'trigger', 'simulado');
  END IF;

  IF v_mode NOT IN ('edital', 'blind_spots', 'disciplines', 'custom')
     OR p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 50
     OR v_source_mode NOT IN ('misto', 'ineditas', 'pontos_fracos')
     OR v_timer_mode NOT IN ('free', 'exam', 'manual') THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_CONFIG');
  END IF;

  SELECT COALESCE(ARRAY(
    SELECT DISTINCT public.papiragram_normalize_banca(val)
    FROM unnest(COALESCE(p_bancas, '{}'::text[])) AS val
    WHERE UPPER(TRIM(val)) NOT IN ('', 'TODAS', 'ALL')
      AND public.papiragram_normalize_banca(val) IS NOT NULL
  ), '{}'::text[]) INTO v_bancas;
  v_has_bancas := COALESCE(cardinality(v_bancas), 0) > 0;

  SELECT COALESCE(ARRAY(
    SELECT DISTINCT public.papiragram_normalize_cognitive_tier(val)
    FROM unnest(COALESCE(p_cognitive_tiers, '{}'::text[])) AS val
    WHERE public.papiragram_normalize_cognitive_tier(val) IS NOT NULL
  ), '{}'::smallint[]) INTO v_tiers;
  v_has_tiers := COALESCE(cardinality(v_tiers), 0) > 0;

  IF v_has_bancas AND v_bancas = ARRAY['CEBRASPE'] THEN
    v_scoring_rule := 'cebraspe';
  ELSE
    v_scoring_rule := COALESCE(
      NULLIF(LOWER(TRIM(p_scoring_rule)), ''),
      NULLIF(LOWER(TRIM(p_criterion)), ''),
      'standard'
    );
  END IF;

  IF v_scoring_rule NOT IN ('standard', 'cebraspe') THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_CONFIG');
  END IF;

  IF v_timer_mode = 'manual' AND COALESCE(p_timer_seconds, 0) <= 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_CONFIG');
  END IF;

  IF v_mode = 'disciplines'
     AND cardinality(v_discipline_ids) = 0
     AND cardinality(v_node_ids) = 0
     AND NOT v_has_bancas
     AND NOT v_has_tiers
     AND v_source_mode = 'misto' THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_CONFIG');
  END IF;

  SELECT p.active_exam_template_id INTO template
  FROM public.papiragram_profiles p
  JOIN public.exam_templates e ON e.id = p.active_exam_template_id AND e.is_active
  WHERE p.user_id = uid;

  IF v_mode IN ('edital', 'blind_spots') AND template IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NO_EXAM_TEMPLATE');
  END IF;

  IF v_mode = 'blind_spots' THEN
    analytics := public.get_user_analytics_snapshot(template, 1);
  END IF;

  IF v_mode IN ('edital', 'blind_spots') THEN
    WITH risk AS (
      SELECT (topic->>'node_id')::uuid AS node_id
      FROM jsonb_array_elements(analytics->'disciplines') d
      CROSS JOIN LATERAL jsonb_array_elements(d->'topics') topic
      WHERE topic->>'is_at_risk' = 'true'
    ), blind AS (
      SELECT (topic->>'node_id')::uuid AS node_id, ordinal
      FROM jsonb_array_elements(analytics->'blind_spots') WITH ORDINALITY AS b(topic, ordinal)
    ), eligible AS (
      SELECT n.node_id, n.editorial_tier, n.priority_order,
        CASE n.editorial_tier WHEN 'P1' THEN 3 WHEN 'P2' THEN 2 ELSE 1 END AS tier_weight,
        CASE WHEN b.node_id IS NOT NULL THEN 0 WHEN r.node_id IS NOT NULL THEN 1 ELSE 2 END AS urgency,
        COALESCE(b.ordinal, 100) AS blind_order,
        t.name AS topic_name, f.*, row_number() OVER (PARTITION BY n.node_id ORDER BY f.shuffle) AS topic_position
      FROM public.exam_template_nodes n
      JOIN public.taxonomy_nodes t ON t.id = n.node_id AND t.is_active
      left JOIN risk r ON r.node_id = n.node_id
      left JOIN blind b ON b.node_id = n.node_id
      CROSS JOIN LATERAL (
        SELECT f.id, f.discipline_id, f.concept_key, f.difficulty_tier, f.content_payload,
          md5(exam_id::text || f.id::text) AS shuffle
        FROM public.feed_cards f
        WHERE f.primary_node_id = n.node_id
          AND f.status = 'aprovado'
          AND public.papiragram_is_objective_question(f.card_type::text, f.content_payload)
          AND public.papiragram_card_matches_catalog_policy(
            f.card_type::text, f.content_payload, f.dossier_id, v_obj_only, v_v2_only
          )
          AND (NOT v_has_bancas OR public.papiragram_normalize_banca(f.content_payload->>'banca') = ANY(v_bancas))
          AND (NOT v_has_tiers OR public.papiragram_question_level(f.difficulty_tier::text, f.content_payload) = ANY(v_tiers))
          AND COALESCE(f.content_payload->>'enunciado', '') <> ''
          AND COALESCE(f.content_payload->>'gabarito', '') <> ''
          AND jsonb_typeof(f.content_payload->'alternativas') = 'array'
          AND EXISTS (
            SELECT 1 FROM jsonb_array_elements(f.content_payload->'alternativas') opt
            WHERE opt->>'id' = f.content_payload->>'gabarito'
          )
        ORDER BY shuffle
        LIMIT p_quantity
      ) f
      WHERE n.template_id = template
    ), distributed AS (
      SELECT e.*, row_number() OVER (PARTITION BY discipline_id ORDER BY topic_position, priority_order, shuffle) AS discipline_position
      FROM eligible e
    ), selected AS (
      SELECT d.*, row_number() OVER (ORDER BY
        CASE WHEN v_mode = 'blind_spots' THEN urgency ELSE 0 END,
        topic_position::numeric / tier_weight,
        CASE WHEN v_mode = 'blind_spots' THEN blind_order ELSE 0 END,
        -tier_weight,
        shuffle
      ) AS position
      FROM distributed d
      ORDER BY position LIMIT p_quantity
    )
    SELECT jsonb_agg(jsonb_build_object(
      'card_id', s.id,
      'node_id', s.node_id,
      'discipline_id', s.discipline_id,
      'discipline', COALESCE(d.name, 'Disciplina'),
      'topic', COALESCE(s.topic_name, 'Tópico'),
      'concept_key', s.concept_key,
      'formato', COALESCE(s.content_payload->>'formato', ''),
      'banca', COALESCE(public.papiragram_normalize_banca(s.content_payload->>'banca'), s.content_payload->>'banca', ''),
      'cognitive_tier', 'N' || public.papiragram_question_level(s.difficulty_tier::text, s.content_payload)::text,
      'enunciado', s.content_payload->>'enunciado',
      'alternativas', (SELECT jsonb_agg(jsonb_build_object('id', opt->>'id', 'texto', opt->>'texto') ORDER BY ord)
        FROM jsonb_array_elements(s.content_payload->'alternativas') WITH ORDINALITY a(opt, ord)),
      'gabarito', s.content_payload->>'gabarito',
      'comentario', s.content_payload->>'comentario',
      'ponto_chave', s.content_payload->>'ponto_chave',
      'normative_basis', s.content_payload->'normative_basis'
    ) ORDER BY s.position)
    INTO bank
    FROM selected s
    LEFT JOIN public.taxonomy_nodes d ON d.id = s.discipline_id;
  ELSE
    bank := papiragram_private.sample_mock_exam_questions(
      uid, exam_id, p_quantity, v_discipline_ids, v_node_ids, v_bancas, v_tiers,
      v_source_mode, v_obj_only, v_v2_only
    );
  END IF;

  IF bank IS NULL OR jsonb_array_length(bank) = 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'NO_QUESTIONS');
  END IF;

  IF v_timer_mode = 'exam' THEN
    SELECT COALESCE(SUM(
      CASE WHEN q->>'formato' = 'certo_errado' THEN 60 ELSE 120 END
    ), 0)::int
    INTO v_timer_seconds
    FROM jsonb_array_elements(bank) q;
  ELSIF v_timer_mode = 'manual' THEN
    v_timer_seconds := GREATEST(60, LEAST(14400, COALESCE(p_timer_seconds, 0)));
  ELSE
    v_timer_seconds := 0;
  END IF;

  v_config := jsonb_build_object(
    'discipline_ids', to_jsonb(v_discipline_ids),
    'node_ids', to_jsonb(v_node_ids),
    'bancas', to_jsonb(v_bancas),
    'cognitive_tiers', to_jsonb(v_tiers),
    'source_mode', v_source_mode,
    'question_count', jsonb_array_length(bank),
    'timer_mode', v_timer_mode,
    'timer_seconds', v_timer_seconds,
    'scoring_rule', v_scoring_rule
  );

  INSERT INTO public.papiragram_mock_exams (
    id, user_id, template_id, mode, criterion, scoring_rule, timer_mode, timer_seconds, config, questions
  )
  VALUES (
    exam_id, uid, template, v_mode, v_scoring_rule, v_scoring_rule, v_timer_mode, v_timer_seconds, v_config, bank
  );

  SELECT jsonb_agg(q - ARRAY['gabarito', 'comentario', 'ponto_chave', 'normative_basis'] ORDER BY ord)
  INTO public_bank
  FROM jsonb_array_elements(bank) WITH ORDINALITY data(q, ord);

  RETURN jsonb_build_object(
    'success', true,
    'id', exam_id,
    'mode', v_mode,
    'criterion', v_scoring_rule,
    'scoring_rule', v_scoring_rule,
    'timer_mode', v_timer_mode,
    'timer_seconds', v_timer_seconds,
    'template_id', template,
    'config', v_config,
    'questions', public_bank
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.create_shared_mock_exam(p_source_exam_id uuid DEFAULT NULL::uuid, p_title text DEFAULT NULL::text, p_discipline_ids uuid[] DEFAULT NULL::uuid[], p_node_ids uuid[] DEFAULT NULL::uuid[], p_bancas text[] DEFAULT NULL::text[], p_cognitive_tiers text[] DEFAULT NULL::text[], p_source_mode text DEFAULT 'misto'::text, p_quantity integer DEFAULT 5, p_timer_mode text DEFAULT 'free'::text, p_timer_seconds integer DEFAULT 0, p_scoring_rule text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  uid uuid := auth.uid();
  v_shared_id uuid := gen_random_uuid();
  v_token text;
  v_source public.papiragram_mock_exams%rowtype;
  v_questions jsonb;
  v_q_count integer;
  v_rule text;
  v_timer_mode text := COALESCE(NULLIF(LOWER(TRIM(p_timer_mode)), ''), 'free');
  v_timer_seconds integer := 0;
  v_creator_name text := 'Concurseiro';
  v_creator_raw integer;
  v_creator_net integer;
  v_creator_pct numeric(5, 1);
  v_creator_ms integer;
  v_title text := COALESCE(NULLIF(TRIM(p_title), ''), 'Simulado compartilhado');
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
  v_discipline_ids uuid[] := COALESCE(p_discipline_ids, '{}'::uuid[]);
  v_node_ids uuid[] := COALESCE(p_node_ids, '{}'::uuid[]);
  v_bancas text[] := '{}'::text[];
  v_tiers smallint[] := '{}'::smallint[];
  v_has_bancas boolean := false;
  v_source_mode text := COALESCE(NULLIF(LOWER(TRIM(p_source_mode)), ''), 'misto');
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED');
  END IF;

  IF NOT papiragram_private.is_pro(uid) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PRO_REQUIRED', 'trigger', 'shared_mock_exam');
  END IF;

  SELECT COALESCE(NULLIF(TRIM(display_name), ''), 'Concurseiro')
  INTO v_creator_name
  FROM public.papiragram_profiles
  WHERE user_id = uid;

  IF p_source_exam_id IS NOT NULL THEN
    SELECT * INTO v_source
    FROM public.papiragram_mock_exams
    WHERE id = p_source_exam_id AND user_id = uid AND finished_at IS NOT NULL;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'code', 'EXAM_NOT_FOUND');
    END IF;

    v_q_count := jsonb_array_length(v_source.questions);
    IF v_q_count NOT IN (5, 10) THEN
      RETURN jsonb_build_object('success', false, 'code', 'INVALID_QUANTITY', 'error', 'Apenas simulados de 5 ou 10 questões podem ser compartilhados.');
    END IF;

    -- Preserva apenas campos canônicos da questão no snapshot compartilhado (sem respostas do criador dentro das questões)
    SELECT jsonb_agg(
      jsonb_build_object(
        'card_id', q->>'card_id',
        'node_id', q->>'node_id',
        'discipline_id', q->>'discipline_id',
        'discipline', COALESCE(q->>'discipline', 'Disciplina'),
        'topic', COALESCE(q->>'topic', 'Tópico'),
        'concept_key', q->>'concept_key',
        'formato', COALESCE(q->>'formato', ''),
        'banca', COALESCE(q->>'banca', ''),
        'cognitive_tier', COALESCE(q->>'cognitive_tier', ''),
        'enunciado', q->>'enunciado',
        'alternativas', q->'alternativas',
        'gabarito', q->>'gabarito',
        'comentario', q->>'comentario',
        'ponto_chave', q->>'ponto_chave',
        'normative_basis', q->'normative_basis'
      )
      ORDER BY ord
    )
    INTO v_questions
    FROM jsonb_array_elements(v_source.questions) WITH ORDINALITY t(q, ord);

    v_rule := COALESCE(NULLIF(v_source.scoring_rule, ''), v_source.criterion, 'standard');
    v_timer_mode := COALESCE(NULLIF(v_source.timer_mode, ''), 'free');
    v_timer_seconds := COALESCE(v_source.timer_seconds, 0);

    IF v_source.report IS NOT NULL THEN
      v_creator_raw := (v_source.report->>'score_raw')::int;
      v_creator_net := (v_source.report->>'score_net')::int;
      v_creator_pct := (v_source.report->>'utilization_pct')::numeric;
      v_creator_ms := (v_source.report->>'elapsed_ms')::int;
    END IF;
  ELSE
    IF p_quantity IS NULL OR p_quantity NOT IN (5, 10) THEN
      RETURN jsonb_build_object('success', false, 'code', 'INVALID_QUANTITY', 'error', 'Escolha 5 ou 10 questões para compartilhar.');
    END IF;

    IF v_source_mode NOT IN ('misto', 'ineditas', 'pontos_fracos')
       OR v_timer_mode NOT IN ('free', 'exam', 'manual') THEN
      RETURN jsonb_build_object('success', false, 'code', 'INVALID_CONFIG');
    END IF;

    SELECT COALESCE(ARRAY(
      SELECT DISTINCT public.papiragram_normalize_banca(val)
      FROM unnest(COALESCE(p_bancas, '{}'::text[])) AS val
      WHERE UPPER(TRIM(val)) NOT IN ('', 'TODAS', 'ALL')
        AND public.papiragram_normalize_banca(val) IS NOT NULL
    ), '{}'::text[]) INTO v_bancas;
    v_has_bancas := COALESCE(cardinality(v_bancas), 0) > 0;

    SELECT COALESCE(ARRAY(
      SELECT DISTINCT public.papiragram_normalize_cognitive_tier(val)
      FROM unnest(COALESCE(p_cognitive_tiers, '{}'::text[])) AS val
      WHERE public.papiragram_normalize_cognitive_tier(val) IS NOT NULL
    ), '{}'::smallint[]) INTO v_tiers;

    IF v_has_bancas AND v_bancas = ARRAY['CEBRASPE'] THEN
      v_rule := 'cebraspe';
    ELSE
      v_rule := COALESCE(NULLIF(LOWER(TRIM(p_scoring_rule)), ''), 'standard');
    END IF;

    IF v_rule NOT IN ('standard', 'cebraspe') THEN
      RETURN jsonb_build_object('success', false, 'code', 'INVALID_CONFIG');
    END IF;

    IF v_timer_mode = 'manual' AND COALESCE(p_timer_seconds, 0) <= 0 THEN
      RETURN jsonb_build_object('success', false, 'code', 'INVALID_CONFIG');
    END IF;

    v_questions := papiragram_private.sample_mock_exam_questions(
      uid, v_shared_id, p_quantity, v_discipline_ids, v_node_ids, v_bancas, v_tiers,
      v_source_mode, v_obj_only, v_v2_only
    );

    v_q_count := COALESCE(jsonb_array_length(v_questions), 0);
    IF v_q_count < p_quantity THEN
      RETURN jsonb_build_object('success', false, 'code', 'NO_QUESTIONS');
    END IF;

    IF v_timer_mode = 'exam' THEN
      SELECT COALESCE(SUM(CASE WHEN q->>'formato' = 'certo_errado' THEN 60 ELSE 120 END), 0)::int
      INTO v_timer_seconds
      FROM jsonb_array_elements(v_questions) q;
    ELSIF v_timer_mode = 'manual' THEN
      v_timer_seconds := GREATEST(60, LEAST(14400, COALESCE(p_timer_seconds, 0)));
    ELSE
      v_timer_seconds := 0;
    END IF;
  END IF;

  v_token := papiragram_private.generate_short_exam_token();

  INSERT INTO public.shared_mock_exams (
    id, token, creator_id, source_exam_id, title, scoring_rule, timer_mode, timer_seconds,
    question_count, questions, creator_name, creator_score_raw, creator_score_net,
    creator_utilization_pct, creator_elapsed_ms
  )
  VALUES (
    v_shared_id, v_token, uid, p_source_exam_id, v_title, v_rule, v_timer_mode, v_timer_seconds,
    v_q_count::smallint, v_questions, v_creator_name, v_creator_raw, v_creator_net,
    v_creator_pct, v_creator_ms
  );

  RETURN jsonb_build_object(
    'success', true,
    'id', v_shared_id,
    'token', v_token,
    'title', v_title,
    'question_count', v_q_count,
    'scoring_rule', v_rule,
    'timer_mode', v_timer_mode,
    'timer_seconds', v_timer_seconds,
    'share_path', '/reels.html?simulado=' || v_token
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.submit_shared_mock_exam(p_token text, p_elapsed_ms integer, p_responses jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  uid uuid := auth.uid();
  v_is_pro boolean := false;
  v_attempt_key uuid;
  v_raw_attempt_key text := p_responses->>'attempt_id';
  v_token text := LOWER(TRIM(COALESCE(p_token, '')));
  v_exam public.shared_mock_exams%rowtype;
  q jsonb;
  q_ord integer := 0;
  response jsonb;
  chosen text;
  hit boolean;
  is_doubt boolean;
  raw_tempo text;
  duration integer;
  hits integer := 0;
  misses integer := 0;
  answered_count integer := 0;
  blank_count integer := 0;
  net integer;
  count_questions integer;
  elapsed integer := greatest(0, coalesce(p_elapsed_ms, 0));
  sum_tempo bigint := 0;
  report_rows jsonb := '[]'::jsonb;
  radar jsonb := '[]'::jsonb;
  comparison jsonb;
  result jsonb;
  ended timestamptz := now();
  v_pct numeric(5, 1);
BEGIN
  IF v_token !~ '^[a-z0-9]{6,16}$' THEN
    RETURN jsonb_build_object('success', false, 'code', 'NOT_FOUND');
  END IF;

  SELECT * INTO v_exam
  FROM public.shared_mock_exams
  WHERE token = v_token
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'NOT_FOUND');
  END IF;

  IF jsonb_typeof(p_responses) IS DISTINCT FROM 'object'
     OR octet_length(p_responses::text) > 65536 THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_ANSWERS');
  END IF;

  IF v_raw_attempt_key IS NOT NULL THEN
    IF v_raw_attempt_key !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN
      RETURN jsonb_build_object('success', false, 'code', 'INVALID_ANSWERS');
    END IF;
    v_attempt_key := v_raw_attempt_key::uuid;
  END IF;

  v_is_pro := (uid IS NOT NULL) AND papiragram_private.is_pro(uid);
  IF v_is_pro THEN
    IF v_attempt_key IS NOT NULL THEN
      SELECT report INTO result
      FROM public.shared_mock_exam_attempts
      WHERE shared_exam_id = v_exam.id AND user_id = uid AND attempt_key = v_attempt_key;
    ELSE
      -- Compatibilidade com clientes sem identidade de tentativa e registros anteriores.
      SELECT report INTO result
      FROM public.shared_mock_exam_attempts
      WHERE shared_exam_id = v_exam.id AND user_id = uid AND attempt_key IS NULL
      ORDER BY created_at DESC, id DESC LIMIT 1;
    END IF;
    IF FOUND THEN
      RETURN jsonb_build_object('success', true, 'report', result);
    END IF;
  END IF;

  count_questions := jsonb_array_length(v_exam.questions);
  IF count_questions IS NULL OR count_questions = 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'NOT_FOUND');
  END IF;

  FOR q IN SELECT value FROM jsonb_array_elements(v_exam.questions) LOOP
    response := p_responses->(q->>'card_id');
    chosen := response->>'option_id';
    raw_tempo := COALESCE(NULLIF(response->>'tempo_ms', ''), NULLIF(response->>'elapsed_ms', ''));
    IF (chosen IS NOT NULL AND NOT EXISTS (
          SELECT 1 FROM jsonb_array_elements(q->'alternativas') opt WHERE opt->>'id' = chosen
        ))
       OR (raw_tempo IS NOT NULL AND raw_tempo !~ '^[0-9]{1,10}$') THEN
      RETURN jsonb_build_object('success', false, 'code', 'INVALID_ANSWERS');
    END IF;
    sum_tempo := sum_tempo + COALESCE(raw_tempo::bigint, 0);
    IF chosen IS NOT NULL THEN
      answered_count := answered_count + 1;
    END IF;
  END LOOP;

  IF elapsed = 0 AND sum_tempo > 0 THEN
    elapsed := least(2147483647, sum_tempo)::int;
  END IF;
  blank_count := count_questions - answered_count;

  -- Bloqueio na entrega: visitante ou Grátis recebe apenas prévia sem nota, comparação ou gabarito
  IF NOT v_is_pro THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PRO_REQUIRED',
      'trigger', 'shared_mock_exam_result',
      'locked_preview', jsonb_build_object(
        'token', v_exam.token,
        'title', v_exam.title,
        'creator_name', v_exam.creator_name,
        'question_count', count_questions,
        'answered', answered_count,
        'blank', blank_count,
        'elapsed_ms', elapsed,
        'has_creator_benchmark', (v_exam.creator_score_net IS NOT NULL)
      )
    );
  END IF;

  q_ord := 0;
  FOR q IN SELECT value FROM jsonb_array_elements(v_exam.questions) LOOP
    q_ord := q_ord + 1;
    response := p_responses->(q->>'card_id');
    chosen := response->>'option_id';
    raw_tempo := COALESCE(NULLIF(response->>'tempo_ms', ''), NULLIF(response->>'elapsed_ms', ''));
    duration := least(greatest(elapsed, 0), coalesce(raw_tempo::bigint, 0))::int;
    is_doubt := coalesce(
      (response->>'doubt')::boolean,
      (response->>'is_doubt')::boolean,
      (response->>'flagged')::boolean,
      false
    );

    IF chosen IS NULL THEN
      hit := NULL;
    ELSE
      hit := (chosen = q->>'gabarito');
      IF hit THEN hits := hits + 1; ELSE misses := misses + 1; END IF;
    END IF;

    report_rows := report_rows || jsonb_build_array(
      q || jsonb_build_object(
        'question_number', q_ord,
        'selected_option', chosen,
        'is_correct', hit,
        'tempo_ms', duration,
        'elapsed_ms', duration,
        'doubt', is_doubt,
        'logged_error', false,
        'archived_during_exam', false
      )
    );
  END LOOP;

  SELECT COALESCE(jsonb_agg(item ORDER BY tempo_ms DESC, question_number ASC), '[]'::jsonb)
  INTO radar
  FROM (
    SELECT
      jsonb_build_object(
        'card_id', r->>'card_id',
        'question_number', (r->>'question_number')::int,
        'discipline', r->>'discipline',
        'topic', r->>'topic',
        'banca', r->>'banca',
        'tempo_ms', (r->>'tempo_ms')::int,
        'is_correct', r->'is_correct',
        'selected_option', r->'selected_option',
        'doubt', COALESCE((r->>'doubt')::boolean, false)
      ) AS item,
      (r->>'tempo_ms')::int AS tempo_ms,
      (r->>'question_number')::int AS question_number
    FROM jsonb_array_elements(report_rows) r
    WHERE (r->>'tempo_ms')::int > 0
    ORDER BY (r->>'tempo_ms')::int DESC, (r->>'question_number')::int ASC
    LIMIT 3
  ) top_slow;

  net := greatest(0, hits - case when v_exam.scoring_rule = 'cebraspe' then misses else 0 end);
  v_pct := round(100.0 * net / count_questions, 1);

  IF uid = v_exam.creator_id AND v_exam.creator_score_net IS NULL THEN
    UPDATE public.shared_mock_exams
    SET
      creator_score_raw = hits,
      creator_score_net = net,
      creator_utilization_pct = v_pct,
      creator_elapsed_ms = elapsed
    WHERE id = v_exam.id;

    v_exam.creator_score_raw := hits;
    v_exam.creator_score_net := net;
    v_exam.creator_utilization_pct := v_pct;
    v_exam.creator_elapsed_ms := elapsed;
  END IF;

  comparison := jsonb_build_object(
    'creator_name', v_exam.creator_name,
    'has_creator_benchmark', (v_exam.creator_score_net IS NOT NULL),
    'creator_score_raw', v_exam.creator_score_raw,
    'creator_score_net', v_exam.creator_score_net,
    'creator_utilization_pct', v_exam.creator_utilization_pct,
    'creator_elapsed_ms', v_exam.creator_elapsed_ms,
    'score_diff', CASE WHEN v_exam.creator_score_net IS NOT NULL THEN net - v_exam.creator_score_net END,
    'elapsed_diff_ms', CASE WHEN v_exam.creator_elapsed_ms IS NOT NULL THEN elapsed - v_exam.creator_elapsed_ms END
  );

  result := jsonb_build_object(
    'id', v_exam.id,
    'token', v_exam.token,
    'title', v_exam.title,
    'mode', 'shared',
    'criterion', v_exam.scoring_rule,
    'scoring_rule', v_exam.scoring_rule,
    'timer_mode', v_exam.timer_mode,
    'timer_seconds', v_exam.timer_seconds,
    'finished_at', ended,
    'total', count_questions,
    'correct', hits,
    'incorrect', misses,
    'blank', count_questions - hits - misses,
    'score_raw', hits,
    'score_net', net,
    'utilization_pct', v_pct,
    'elapsed_ms', elapsed,
    'avg_ms', round(elapsed::numeric / count_questions),
    'lost_time_radar', radar,
    'comparison', comparison,
    'questions', report_rows
  );

  INSERT INTO public.shared_mock_exam_attempts (
    shared_exam_id, user_id, attempt_key, score_raw, score_net, correct, incorrect, blank,
    utilization_pct, elapsed_ms, report
  )
  VALUES (
    v_exam.id, uid, v_attempt_key, hits, net, hits, misses, count_questions - hits - misses,
    v_pct, elapsed, result
  );

  RETURN jsonb_build_object('success', true, 'report', result);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_papiragram_mock_exams(p_exam_id uuid DEFAULT NULL::uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
  WITH caller AS (
    SELECT auth.uid() AS uid
  ), owned AS (
    SELECT e.id, e.finished_at,
      COALESCE(e.report, '{}'::jsonb) || jsonb_build_object('id', e.id, 'finished_at', e.finished_at) || CASE
      WHEN t.title IS NOT NULL THEN jsonb_build_object('template_title', t.title)
      ELSE '{}'::jsonb
    END AS report
    FROM caller c
    JOIN public.papiragram_mock_exams e ON e.user_id = c.uid
    LEFT JOIN public.exam_templates t ON t.id = e.template_id
    WHERE e.finished_at IS NOT NULL AND (p_exam_id IS NULL OR e.id = p_exam_id)
    UNION ALL
    SELECT a.id, a.created_at, a.report || jsonb_build_object('id', a.id, 'finished_at', a.created_at)
    FROM caller c
    JOIN public.shared_mock_exam_attempts a ON a.user_id = c.uid
    WHERE papiragram_private.is_pro(c.uid) AND (p_exam_id IS NULL OR a.id = p_exam_id)
  )
  SELECT CASE
    WHEN (SELECT uid FROM caller) IS NULL THEN jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED')
    WHEN p_exam_id IS NOT NULL THEN COALESCE((
      SELECT jsonb_build_object('success', true, 'report', report)
      FROM owned LIMIT 1
    ), jsonb_build_object('success', false, 'code', 'EXAM_NOT_FOUND'))
    ELSE jsonb_build_object(
      'success', true,
      'items', COALESCE((
        SELECT jsonb_agg(report - 'questions' ORDER BY finished_at DESC, id DESC)
        FROM (SELECT * FROM owned ORDER BY finished_at DESC, id DESC LIMIT 12) history
      ), '[]'::jsonb)
    )
  END;
$function$;

CREATE INDEX IF NOT EXISTS shared_mock_exam_attempt_user_history_idx
  ON public.shared_mock_exam_attempts (user_id, created_at DESC, id DESC);

CREATE OR REPLACE FUNCTION public.abort_unbeaten_run(p_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED');
  END IF;

  -- O mesmo encerramento já usado ao trocar de corrida preserva o recorde.
  UPDATE public.user_unbeaten_sessions
  SET is_active = false, ended_reason = 'aborted', finished_at = now(), current_card_id = NULL
  WHERE id = p_session_id AND user_id = uid AND is_active;

  RETURN jsonb_build_object('success', true);
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.abort_unbeaten_run(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.abort_unbeaten_run(uuid) TO authenticated, service_role;

COMMIT;
