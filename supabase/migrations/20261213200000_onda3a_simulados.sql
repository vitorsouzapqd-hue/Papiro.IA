BEGIN;

-- 1. Evolução idempotente da tabela papiragram_mock_exams para Onda 3A
ALTER TABLE public.papiragram_mock_exams
  ALTER COLUMN template_id DROP NOT NULL;

DO $$
DECLARE
  v_con record;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.papiragram_mock_exams'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%mode%'
      AND pg_get_constraintdef(oid) NOT ILIKE '%timer_mode%'
  LOOP
    EXECUTE format('ALTER TABLE public.papiragram_mock_exams DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;
END;
$$;

ALTER TABLE public.papiragram_mock_exams
  ADD CONSTRAINT papiragram_mock_exams_mode_check
  CHECK (mode IN ('edital', 'blind_spots', 'disciplines', 'custom'));

ALTER TABLE public.papiragram_mock_exams
  ADD COLUMN IF NOT EXISTS scoring_rule text NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS timer_mode text NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS timer_seconds integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS config jsonb NOT NULL DEFAULT '{}'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.papiragram_mock_exams'::regclass
      AND conname = 'papiragram_mock_exams_scoring_rule_check'
  ) THEN
    ALTER TABLE public.papiragram_mock_exams
      ADD CONSTRAINT papiragram_mock_exams_scoring_rule_check
      CHECK (scoring_rule IN ('standard', 'cebraspe'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.papiragram_mock_exams'::regclass
      AND conname = 'papiragram_mock_exams_timer_mode_check'
  ) THEN
    ALTER TABLE public.papiragram_mock_exams
      ADD CONSTRAINT papiragram_mock_exams_timer_mode_check
      CHECK (timer_mode IN ('free', 'exam', 'manual'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.papiragram_mock_exams'::regclass
      AND conname = 'papiragram_mock_exams_timer_seconds_check'
  ) THEN
    ALTER TABLE public.papiragram_mock_exams
      ADD CONSTRAINT papiragram_mock_exams_timer_seconds_check
      CHECK (timer_seconds >= 0);
  END IF;
END;
$$;

-- 2. Normalização canônica de nível cognitivo (N1, N2, N3)
CREATE OR REPLACE FUNCTION public.papiragram_normalize_cognitive_tier(p_raw text)
RETURNS smallint
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE UPPER(TRIM(COALESCE(p_raw, '')))
    WHEN 'N1' THEN 1
    WHEN '1' THEN 1
    WHEN 'MEMORIZACAO' THEN 1
    WHEN 'FACIL' THEN 1
    WHEN 'EASY' THEN 1
    WHEN 'LETRA_LEI' THEN 1
    WHEN 'N2' THEN 2
    WHEN '2' THEN 2
    WHEN 'ATENCAO' THEN 2
    WHEN 'MEDIA' THEN 2
    WHEN 'CEBRASPE' THEN 2
    WHEN 'LEI_SECA_MODIFICADA' THEN 2
    WHEN 'FCC_OUTRAS' THEN 2
    WHEN 'N3' THEN 3
    WHEN '3' THEN 3
    WHEN 'CASO_CONCRETO' THEN 3
    WHEN 'DIFICIL' THEN 3
    WHEN 'HARD' THEN 3
    WHEN 'FGV' THEN 3
    ELSE NULL
  END::smallint;
$$;

REVOKE EXECUTE ON FUNCTION public.papiragram_normalize_cognitive_tier(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.papiragram_normalize_cognitive_tier(text) TO anon, authenticated, service_role;

-- 3. RPC leve somente leitura: prévia de estoque em tempo real para Simulado
CREATE OR REPLACE FUNCTION public.count_mock_exam_candidates(p_filters jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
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
      AND (cardinality(v_discipline_ids) = 0 OR f.discipline_id = ANY(v_discipline_ids))
      AND (
        cardinality(v_node_ids) = 0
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
$$;

REVOKE EXECUTE ON FUNCTION public.count_mock_exam_candidates(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.count_mock_exam_candidates(jsonb) TO authenticated, service_role;

-- 4. start_papiragram_mock_exam estendida (assinatura única compatível com chamadas antigas e Onda 3A)
DROP FUNCTION IF EXISTS public.start_papiragram_mock_exam(text, integer, text, uuid[]);

CREATE OR REPLACE FUNCTION public.start_papiragram_mock_exam(
  p_mode text DEFAULT 'custom',
  p_quantity integer DEFAULT 20,
  p_criterion text DEFAULT NULL,
  p_discipline_ids uuid[] DEFAULT NULL,
  p_node_ids uuid[] DEFAULT NULL,
  p_bancas text[] DEFAULT NULL,
  p_cognitive_tiers text[] DEFAULT NULL,
  p_source_mode text DEFAULT 'misto',
  p_timer_mode text DEFAULT 'free',
  p_timer_seconds integer DEFAULT 0,
  p_scoring_rule text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
        AND (cardinality(v_discipline_ids) = 0 OR f.discipline_id = ANY(v_discipline_ids))
        AND (
          cardinality(v_node_ids) = 0
          OR f.primary_node_id = ANY(v_node_ids)
          OR COALESCE(f.secondary_node_ids, '{}'::uuid[]) && v_node_ids
        )
        AND (NOT v_has_bancas OR public.papiragram_normalize_banca(f.content_payload->>'banca') = ANY(v_bancas))
        AND (NOT v_has_tiers OR public.papiragram_question_level(f.difficulty_tier::text, f.content_payload) = ANY(v_tiers))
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
    INTO bank
    FROM selected s;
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
$$;

REVOKE EXECUTE ON FUNCTION public.start_papiragram_mock_exam(text, integer, text, uuid[], uuid[], text[], text[], text, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_papiragram_mock_exam(text, integer, text, uuid[], uuid[], text[], text[], text, text, integer, text) TO authenticated;

-- 5. finish_papiragram_mock_exam atualizada para Onda 3A
CREATE OR REPLACE FUNCTION public.finish_papiragram_mock_exam(
  p_exam_id uuid,
  p_elapsed_ms integer,
  p_responses jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  uid uuid := auth.uid();
  exam public.papiragram_mock_exams%rowtype;
  q jsonb;
  q_ord integer := 0;
  response jsonb;
  chosen text;
  hit boolean;
  logged boolean;
  archived_card boolean;
  is_doubt boolean;
  raw_tempo text;
  duration int;
  hits int := 0;
  misses int := 0;
  net int;
  count_questions int;
  ended timestamptz := now();
  elapsed int := greatest(0, coalesce(p_elapsed_ms, 0));
  sum_tempo bigint := 0;
  report_rows jsonb := '[]'::jsonb;
  radar jsonb := '[]'::jsonb;
  result jsonb;
  v_card record;
  v_hash text;
  v_event_id uuid;
  v_errors_logged int := 0;
  v_rule text;
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED');
  END IF;

  SELECT e.* INTO exam
  FROM public.papiragram_mock_exams e
  WHERE e.id = p_exam_id AND e.user_id = uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'EXAM_NOT_FOUND');
  END IF;

  IF exam.report IS NOT NULL THEN
    RETURN jsonb_build_object('success', true, 'report', exam.report);
  END IF;

  IF jsonb_typeof(p_responses) IS DISTINCT FROM 'object'
     OR octet_length(p_responses::text) > 65536 THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_ANSWERS');
  END IF;

  count_questions := jsonb_array_length(exam.questions);
  IF count_questions IS NULL OR count_questions = 0 THEN
    RETURN jsonb_build_object('success', false, 'code', 'EXAM_NOT_FOUND');
  END IF;

  v_rule := COALESCE(NULLIF(exam.scoring_rule, ''), exam.criterion, 'standard');

  FOR q IN SELECT value FROM jsonb_array_elements(exam.questions) LOOP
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
  END LOOP;

  IF elapsed = 0 AND sum_tempo > 0 THEN
    elapsed := least(2147483647, sum_tempo)::int;
  END IF;

  q_ord := 0;
  FOR q IN SELECT value FROM jsonb_array_elements(exam.questions) LOOP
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

    SELECT f.id, f.primary_node_id, f.status, f.card_type
    INTO v_card
    FROM public.feed_cards f
    WHERE f.id = (q->>'card_id')::uuid;

    archived_card := NOT (FOUND AND v_card.status = 'aprovado' AND v_card.card_type = 'question');
    logged := false;

    IF chosen IS NOT NULL AND NOT archived_card THEN
      v_hash := md5(exam.id::text || ':' || (q->>'card_id'));
      v_event_id := (
        substring(v_hash, 1, 8) || '-' ||
        substring(v_hash, 9, 4) || '-4' ||
        substring(v_hash, 14, 3) || '-8' ||
        substring(v_hash, 18, 3) || '-' ||
        substring(v_hash, 21, 12)
      )::uuid;

      INSERT INTO public.user_card_interactions (
        user_id, card_id, node_id, is_correct, feed_source, xp_earned,
        answered_at, response_time_ms, selected_option, after_carousel, client_event_id
      )
      SELECT
        uid, v_card.id, v_card.primary_node_id, hit, 'explore', 0,
        ended, least(180000, greatest(300, duration)), chosen,
        coalesce(response->>'after_carousel' = 'true', false), v_event_id
      WHERE NOT EXISTS (
        SELECT 1
        FROM public.user_card_interactions u
        WHERE u.user_id = uid AND u.client_event_id = v_event_id
      );

      logged := (hit IS FALSE);
      IF logged THEN
        v_errors_logged := v_errors_logged + 1;
      END IF;
    END IF;

    report_rows := report_rows || jsonb_build_array(
      q || jsonb_build_object(
        'question_number', q_ord,
        'selected_option', chosen,
        'is_correct', hit,
        'tempo_ms', duration,
        'elapsed_ms', duration,
        'doubt', is_doubt,
        'logged_error', logged,
        'archived_during_exam', archived_card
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

  net := greatest(0, hits - case when v_rule = 'cebraspe' then misses else 0 end);
  result := jsonb_build_object(
    'id', exam.id,
    'mode', exam.mode,
    'criterion', v_rule,
    'scoring_rule', v_rule,
    'timer_mode', exam.timer_mode,
    'timer_seconds', exam.timer_seconds,
    'config', COALESCE(exam.config, '{}'::jsonb),
    'finished_at', ended,
    'total', count_questions,
    'correct', hits,
    'incorrect', misses,
    'blank', count_questions - hits - misses,
    'score_raw', hits,
    'score_net', net,
    'utilization_pct', round(100.0 * net / count_questions, 1),
    'elapsed_ms', elapsed,
    'avg_ms', round(elapsed::numeric / count_questions),
    'errors_logged', v_errors_logged,
    'lost_time_radar', radar,
    'questions', report_rows
  );

  UPDATE public.papiragram_mock_exams
  SET questions = report_rows, report = result, finished_at = ended
  WHERE id = exam.id;

  RETURN jsonb_build_object('success', true, 'report', result);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.finish_papiragram_mock_exam(uuid, integer, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finish_papiragram_mock_exam(uuid, integer, jsonb) TO authenticated;

-- 6. Ajuste em get_papiragram_mock_exams para lidar com template_id nulo em simulado personalizado
CREATE OR REPLACE FUNCTION public.get_papiragram_mock_exams(p_exam_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NULL THEN jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED')
    WHEN p_exam_id IS NOT NULL THEN COALESCE((
      SELECT jsonb_build_object(
        'success', true,
        'report', e.report || CASE
          WHEN t.title IS NOT NULL THEN jsonb_build_object('template_title', t.title)
          ELSE '{}'::jsonb
        END
      )
      FROM public.papiragram_mock_exams e
      LEFT JOIN public.exam_templates t ON t.id = e.template_id
      WHERE e.user_id = (select auth.uid()) AND e.id = p_exam_id AND e.finished_at IS NOT NULL
    ), jsonb_build_object('success', false, 'code', 'EXAM_NOT_FOUND'))
    ELSE jsonb_build_object(
      'success', true,
      'items', COALESCE((
        SELECT jsonb_agg(summary ORDER BY finished_at DESC, id DESC)
        FROM (
          SELECT
            e.report - 'questions' || CASE
              WHEN t.title IS NOT NULL THEN jsonb_build_object('template_title', t.title)
              ELSE '{}'::jsonb
            END AS summary,
            e.finished_at,
            e.id
          FROM public.papiragram_mock_exams e
          LEFT JOIN public.exam_templates t ON t.id = e.template_id
          WHERE e.user_id = (select auth.uid()) AND e.finished_at IS NOT NULL
          ORDER BY e.finished_at DESC, e.id DESC
          LIMIT 12
        ) history
      ), '[]'::jsonb)
    )
  END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_papiragram_mock_exams(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_papiragram_mock_exams(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
