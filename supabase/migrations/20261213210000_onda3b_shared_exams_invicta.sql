BEGIN;

-- 1. Simulados compartilhados por link (Onda 3B)
CREATE TABLE IF NOT EXISTS public.shared_mock_exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  creator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_exam_id uuid REFERENCES public.papiragram_mock_exams(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT 'Simulado compartilhado',
  scoring_rule text NOT NULL DEFAULT 'standard' CHECK (scoring_rule IN ('standard', 'cebraspe')),
  timer_mode text NOT NULL DEFAULT 'free' CHECK (timer_mode IN ('free', 'exam', 'manual')),
  timer_seconds integer NOT NULL DEFAULT 0 CHECK (timer_seconds >= 0),
  question_count smallint NOT NULL CHECK (question_count IN (5, 10)),
  questions jsonb NOT NULL,
  creator_name text NOT NULL DEFAULT 'Concurseiro',
  creator_score_raw integer,
  creator_score_net integer,
  creator_utilization_pct numeric(5, 1),
  creator_elapsed_ms integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shared_mock_exam_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shared_exam_id uuid NOT NULL REFERENCES public.shared_mock_exams(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  score_raw integer NOT NULL,
  score_net integer NOT NULL,
  correct integer NOT NULL,
  incorrect integer NOT NULL,
  blank integer NOT NULL,
  utilization_pct numeric(5, 1) NOT NULL,
  elapsed_ms integer NOT NULL,
  report jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.shared_mock_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_mock_exam_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shared_mock_exams, public.shared_mock_exam_attempts FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS idx_shared_mock_exams_token ON public.shared_mock_exams (token);
CREATE INDEX IF NOT EXISTS idx_shared_mock_attempts_exam_user ON public.shared_mock_exam_attempts (shared_exam_id, user_id, created_at DESC);

-- Helper interno: whitelist estrita de leitura pública (NUNCA vaza gabarito/comentário/explicação/macete/base normativa)
CREATE OR REPLACE FUNCTION papiragram_private.public_exam_questions(p_questions jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object(
        'card_id', q->>'card_id',
        'node_id', q->>'node_id',
        'discipline_id', q->>'discipline_id',
        'discipline', COALESCE(q->>'discipline', 'Disciplina'),
        'topic', COALESCE(q->>'topic', 'Tópico'),
        'formato', COALESCE(q->>'formato', ''),
        'banca', COALESCE(q->>'banca', ''),
        'cognitive_tier', COALESCE(q->>'cognitive_tier', ''),
        'enunciado', q->>'enunciado',
        'alternativas', COALESCE((
          SELECT jsonb_agg(
            jsonb_build_object('id', opt->>'id', 'texto', opt->>'texto')
            ORDER BY a_ord
          )
          FROM jsonb_array_elements(
            CASE WHEN jsonb_typeof(q->'alternativas') = 'array' THEN q->'alternativas' ELSE '[]'::jsonb END
          ) WITH ORDINALITY a(opt, a_ord)
        ), '[]'::jsonb)
      )
      ORDER BY q_ord
    )
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(p_questions) = 'array' THEN p_questions ELSE '[]'::jsonb END
    ) WITH ORDINALITY t(q, q_ord)
  ), '[]'::jsonb);
$$;

REVOKE EXECUTE ON FUNCTION papiragram_private.public_exam_questions(jsonb) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION papiragram_private.generate_short_exam_token()
RETURNS text
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_chars text := 'abcdefghjkmnpqrstuvwxyz23456789';
  v_len int := length('abcdefghjkmnpqrstuvwxyz23456789');
  v_token text;
  i int;
BEGIN
  LOOP
    v_token := '';
    FOR i IN 1..8 LOOP
      v_token := v_token || substr(v_chars, 1 + floor(random() * v_len)::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.shared_mock_exams WHERE token = v_token);
  END LOOP;
  RETURN v_token;
END;
$$;

REVOKE EXECUTE ON FUNCTION papiragram_private.generate_short_exam_token() FROM PUBLIC, anon, authenticated, service_role;

-- 2. Criar simulado compartilhado por link (somente Pro + 5 ou 10 questões)
CREATE OR REPLACE FUNCTION public.create_shared_mock_exam(
  p_source_exam_id uuid DEFAULT NULL,
  p_title text DEFAULT NULL,
  p_discipline_ids uuid[] DEFAULT NULL,
  p_node_ids uuid[] DEFAULT NULL,
  p_bancas text[] DEFAULT NULL,
  p_cognitive_tiers text[] DEFAULT NULL,
  p_source_mode text DEFAULT 'misto',
  p_quantity integer DEFAULT 5,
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
  v_has_tiers boolean := false;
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
    WHERE id = p_source_exam_id AND user_id = uid;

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
    v_has_tiers := COALESCE(cardinality(v_tiers), 0) > 0;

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

    WITH pool AS (
      SELECT
        f.id,
        f.primary_node_id AS node_id,
        f.discipline_id,
        f.concept_key,
        f.difficulty_tier,
        f.content_payload,
        COALESCE(tn.name, 'Tópico') AS topic_name,
        COALESCE(dn.name, 'Disciplina') AS discipline_name,
        md5(v_shared_id::text || f.id::text) AS shuffle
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
    ), distributed AS (
      SELECT p.*, row_number() OVER (PARTITION BY COALESCE(p.discipline_id, p.node_id, p.id) ORDER BY p.shuffle) AS disc_slot
      FROM pool p
    ), selected AS (
      SELECT d.*, row_number() OVER (ORDER BY d.disc_slot, d.shuffle) AS position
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
    INTO v_questions
    FROM selected s;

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
$$;

REVOKE EXECUTE ON FUNCTION public.create_shared_mock_exam(uuid, text, uuid[], uuid[], text[], text[], text, integer, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_shared_mock_exam(uuid, text, uuid[], uuid[], text[], text[], text, integer, text, integer, text) TO authenticated;

-- 3. Abrir simulado compartilhado por token (público: whitelist estrita sem gabarito/comentário)
CREATE OR REPLACE FUNCTION public.get_shared_mock_exam(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_token text := LOWER(TRIM(COALESCE(p_token, '')));
  v_exam public.shared_mock_exams%rowtype;
BEGIN
  IF v_token !~ '^[a-z0-9]{6,16}$' THEN
    RETURN jsonb_build_object('success', false, 'code', 'NOT_FOUND');
  END IF;

  SELECT * INTO v_exam
  FROM public.shared_mock_exams
  WHERE token = v_token;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'NOT_FOUND');
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'id', v_exam.id,
    'token', v_exam.token,
    'title', v_exam.title,
    'creator_name', v_exam.creator_name,
    'question_count', v_exam.question_count,
    'criterion', v_exam.scoring_rule,
    'scoring_rule', v_exam.scoring_rule,
    'timer_mode', v_exam.timer_mode,
    'timer_seconds', v_exam.timer_seconds,
    'has_creator_benchmark', (v_exam.creator_score_net IS NOT NULL),
    'questions', papiragram_private.public_exam_questions(v_exam.questions)
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_shared_mock_exam(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_mock_exam(text) TO anon, authenticated, service_role;

-- 4. Submeter tentativa no simulado compartilhado (correção 100% servidor; paywall para visitante/Grátis)
CREATE OR REPLACE FUNCTION public.submit_shared_mock_exam(
  p_token text,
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
  v_is_pro boolean := false;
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

  v_is_pro := (uid IS NOT NULL) AND papiragram_private.is_pro(uid);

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
    shared_exam_id, user_id, score_raw, score_net, correct, incorrect, blank,
    utilization_pct, elapsed_ms, report
  )
  VALUES (
    v_exam.id, uid, hits, net, hits, misses, count_questions - hits - misses,
    v_pct, elapsed, result
  );

  RETURN jsonb_build_object('success', true, 'report', result);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_shared_mock_exam(text, integer, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_shared_mock_exam(text, integer, jsonb) TO anon, authenticated, service_role;

-- 5. Modo Sequência Invicta: recordes por disciplina e geral + sessões server-side
CREATE TABLE IF NOT EXISTS public.user_unbeaten_records (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope_key text NOT NULL,
  discipline_id uuid REFERENCES public.taxonomy_nodes(id) ON DELETE CASCADE,
  best_streak integer NOT NULL DEFAULT 0 CHECK (best_streak >= 0),
  last_streak integer NOT NULL DEFAULT 0 CHECK (last_streak >= 0),
  total_runs integer NOT NULL DEFAULT 0 CHECK (total_runs >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, scope_key)
);

ALTER TABLE public.user_unbeaten_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users read own unbeaten records" ON public.user_unbeaten_records;
CREATE POLICY "Users read own unbeaten records" ON public.user_unbeaten_records
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
REVOKE ALL ON public.user_unbeaten_records FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_unbeaten_records TO authenticated;

CREATE TABLE IF NOT EXISTS public.user_unbeaten_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope_key text NOT NULL,
  discipline_id uuid,
  banca text,
  current_streak integer NOT NULL DEFAULT 0,
  seen_card_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  current_card_id uuid,
  is_active boolean NOT NULL DEFAULT true,
  ended_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

ALTER TABLE public.user_unbeaten_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_unbeaten_sessions FROM PUBLIC, anon, authenticated;

-- Helper interno: seleciona próxima questão objetiva para Sequência Invicta (sem gabarito/comentário)
CREATE OR REPLACE FUNCTION papiragram_private.pick_unbeaten_question(
  p_discipline_id uuid,
  p_banca text,
  p_exclude_ids uuid[]
)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', f.id,
    'card_type', f.card_type,
    'discipline_id', f.discipline_id,
    'primary_node_id', f.primary_node_id,
    'discipline', COALESCE(dn.name, 'Disciplina'),
    'topic', COALESCE(tn.name, 'Tópico'),
    'formato', COALESCE(f.content_payload->>'formato', ''),
    'banca', COALESCE(public.papiragram_normalize_banca(f.content_payload->>'banca'), f.content_payload->>'banca', ''),
    'cognitive_tier', 'N' || public.papiragram_question_level(f.difficulty_tier::text, f.content_payload)::text,
    'enunciado', f.content_payload->>'enunciado',
    'alternativas', (
      SELECT jsonb_agg(jsonb_build_object('id', opt->>'id', 'texto', opt->>'texto') ORDER BY ord)
      FROM jsonb_array_elements(f.content_payload->'alternativas') WITH ORDINALITY a(opt, ord)
    )
  )
  FROM public.feed_cards f
  LEFT JOIN public.taxonomy_nodes tn ON tn.id = f.primary_node_id
  LEFT JOIN public.taxonomy_nodes dn ON dn.id = f.discipline_id
  WHERE f.status = 'aprovado'
    AND public.papiragram_is_objective_question(f.card_type::text, f.content_payload)
    AND public.papiragram_card_matches_catalog_policy(
      f.card_type::text, f.content_payload, f.dossier_id,
      papiragram_private.objective_questions_only(),
      papiragram_private.factory_v2_catalog_only()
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
    AND (p_discipline_id IS NULL OR f.discipline_id = p_discipline_id)
    AND (p_banca IS NULL OR public.papiragram_normalize_banca(f.content_payload->>'banca') = p_banca)
    AND NOT (f.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
  ORDER BY random()
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION papiragram_private.pick_unbeaten_question(uuid, text, uuid[]) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_unbeaten_records()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  v_general int := 0;
  v_items jsonb := '[]'::jsonb;
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED');
  END IF;

  SELECT COALESCE(best_streak, 0) INTO v_general
  FROM public.user_unbeaten_records
  WHERE user_id = uid AND scope_key = 'ALL';

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'scope_key', r.scope_key,
      'discipline_id', r.discipline_id,
      'discipline_name', COALESCE(dn.name, CASE WHEN r.scope_key = 'ALL' THEN 'Geral' ELSE 'Disciplina' END),
      'best_streak', r.best_streak,
      'last_streak', r.last_streak,
      'total_runs', r.total_runs,
      'updated_at', r.updated_at
    )
    ORDER BY (r.scope_key = 'ALL') DESC, r.best_streak DESC, r.updated_at DESC
  ), '[]'::jsonb)
  INTO v_items
  FROM public.user_unbeaten_records r
  LEFT JOIN public.taxonomy_nodes dn ON dn.id = r.discipline_id
  WHERE r.user_id = uid;

  RETURN jsonb_build_object(
    'success', true,
    'general_best_streak', COALESCE(v_general, 0),
    'records', v_items
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_unbeaten_records() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_unbeaten_records() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.start_unbeaten_run(
  p_discipline_id uuid DEFAULT NULL,
  p_banca text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  v_banca text := CASE
    WHEN UPPER(TRIM(COALESCE(p_banca, ''))) IN ('', 'TODAS', 'ALL') THEN NULL
    ELSE public.papiragram_normalize_banca(p_banca)
  END;
  v_scope_key text := COALESCE(p_discipline_id::text, 'ALL');
  v_session_id uuid := gen_random_uuid();
  v_card jsonb;
  v_best int := 0;
  v_gen_best int := 0;
  v_is_pro boolean;
  v_freemium boolean := papiragram_private.freemium_enabled();
  v_remaining int := NULL;
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED');
  END IF;

  v_is_pro := papiragram_private.is_pro(uid);
  IF v_freemium AND NOT v_is_pro THEN
    SELECT 15 - count(*)::int INTO v_remaining
    FROM papiragram_private.daily_card_usage
    WHERE user_id = uid AND usage_day = papiragram_private.sao_paulo_day(clock_timestamp());

    IF COALESCE(v_remaining, 15) <= 0 THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'DAILY_LIMIT_REACHED',
        'daily_remaining', 0
      );
    END IF;
  END IF;

  v_card := papiragram_private.pick_unbeaten_question(p_discipline_id, v_banca, '{}'::uuid[]);
  IF v_card IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'NO_QUESTIONS');
  END IF;

  UPDATE public.user_unbeaten_sessions
  SET is_active = false, ended_reason = 'aborted', finished_at = now(), current_card_id = NULL
  WHERE user_id = uid AND is_active = true;

  INSERT INTO public.user_unbeaten_sessions (
    id, user_id, scope_key, discipline_id, banca, current_streak, seen_card_ids, current_card_id
  )
  VALUES (
    v_session_id, uid, v_scope_key, p_discipline_id, v_banca, 0, ARRAY[(v_card->>'id')::uuid], (v_card->>'id')::uuid
  );

  SELECT COALESCE(best_streak, 0) INTO v_best
  FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = v_scope_key;
  SELECT COALESCE(best_streak, 0) INTO v_gen_best
  FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = 'ALL';

  RETURN jsonb_build_object(
    'success', true,
    'session_id', v_session_id,
    'scope_key', v_scope_key,
    'discipline_id', p_discipline_id,
    'banca', v_banca,
    'current_streak', 0,
    'best_streak', COALESCE(v_best, 0),
    'general_best_streak', COALESCE(v_gen_best, 0),
    'daily_remaining', v_remaining,
    'card', v_card
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.start_unbeaten_run(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_unbeaten_run(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_unbeaten_answer(
  p_session_id uuid,
  p_card_id uuid,
  p_selected_option text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  v_session public.user_unbeaten_sessions%rowtype;
  v_card public.feed_cards%rowtype;
  v_quota jsonb := '{}'::jsonb;
  v_is_correct boolean;
  v_new_streak integer;
  v_scope_best integer := 0;
  v_gen_best integer := 0;
  v_new_record boolean := false;
  v_next_card jsonb := NULL;
  v_feedback jsonb;
  v_daily_remaining integer := NULL;
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED');
  END IF;

  SELECT * INTO v_session
  FROM public.user_unbeaten_sessions
  WHERE id = p_session_id AND user_id = uid
  FOR UPDATE;

  IF NOT FOUND OR NOT v_session.is_active OR v_session.current_card_id IS DISTINCT FROM p_card_id THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_SESSION');
  END IF;

  SELECT * INTO v_card
  FROM public.feed_cards
  WHERE id = p_card_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'CARD_NOT_FOUND');
  END IF;

  IF p_selected_option IS NULL OR NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_card.content_payload->'alternativas') a
    WHERE a->>'id' = p_selected_option
  ) THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_OPTION');
  END IF;

  -- Consome cota diária (15/dia no Grátis quando enforce_freemium=true; ilimitado no Pro)
  v_quota := papiragram_private.consume_card(
    uid, p_card_id, 'question', 'for_you', papiragram_private.sao_paulo_day(clock_timestamp())
  );

  IF v_quota->>'code' = 'DAILY_LIMIT_REACHED' THEN
    UPDATE public.user_unbeaten_sessions
    SET is_active = false, ended_reason = 'daily_limit', finished_at = now(), current_card_id = NULL
    WHERE id = v_session.id;

    INSERT INTO public.user_unbeaten_records (user_id, scope_key, discipline_id, best_streak, last_streak, total_runs, updated_at)
    VALUES (uid, v_session.scope_key, v_session.discipline_id, v_session.current_streak, v_session.current_streak, 1, now())
    ON CONFLICT (user_id, scope_key) DO UPDATE
    SET best_streak = GREATEST(public.user_unbeaten_records.best_streak, v_session.current_streak),
        last_streak = v_session.current_streak,
        total_runs = public.user_unbeaten_records.total_runs + 1,
        updated_at = now();

    IF v_session.scope_key <> 'ALL' THEN
      INSERT INTO public.user_unbeaten_records (user_id, scope_key, discipline_id, best_streak, last_streak, total_runs, updated_at)
      VALUES (uid, 'ALL', NULL, v_session.current_streak, v_session.current_streak, 1, now())
      ON CONFLICT (user_id, scope_key) DO UPDATE
      SET best_streak = GREATEST(public.user_unbeaten_records.best_streak, v_session.current_streak),
          last_streak = v_session.current_streak,
          total_runs = public.user_unbeaten_records.total_runs + 1,
          updated_at = now();
    END IF;

    SELECT COALESCE(best_streak, 0) INTO v_scope_best FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = v_session.scope_key;
    SELECT COALESCE(best_streak, 0) INTO v_gen_best FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = 'ALL';

    RETURN jsonb_build_object(
      'success', false,
      'code', 'DAILY_LIMIT_REACHED',
      'daily_remaining', 0,
      'ended', true,
      'ended_reason', 'daily_limit',
      'current_streak', v_session.current_streak,
      'best_streak', COALESCE(v_scope_best, 0),
      'general_best_streak', COALESCE(v_gen_best, 0)
    );
  END IF;

  IF v_quota ? 'daily_remaining' THEN
    v_daily_remaining := (v_quota->>'daily_remaining')::int;
  END IF;

  v_is_correct := (p_selected_option = (v_card.content_payload->>'gabarito'));
  v_feedback := jsonb_build_object(
    'gabarito', v_card.content_payload->>'gabarito',
    'comentario', v_card.content_payload->>'comentario',
    'ponto_chave', v_card.content_payload->>'ponto_chave',
    'normative_basis', v_card.content_payload->'normative_basis'
  );

  IF NOT v_is_correct THEN
    UPDATE public.user_unbeaten_sessions
    SET is_active = false, ended_reason = 'wrong_answer', finished_at = now(), current_card_id = NULL
    WHERE id = v_session.id;

    INSERT INTO public.user_unbeaten_records (user_id, scope_key, discipline_id, best_streak, last_streak, total_runs, updated_at)
    VALUES (uid, v_session.scope_key, v_session.discipline_id, v_session.current_streak, v_session.current_streak, 1, now())
    ON CONFLICT (user_id, scope_key) DO UPDATE
    SET best_streak = GREATEST(public.user_unbeaten_records.best_streak, v_session.current_streak),
        last_streak = v_session.current_streak,
        total_runs = public.user_unbeaten_records.total_runs + 1,
        updated_at = now();

    IF v_session.scope_key <> 'ALL' THEN
      INSERT INTO public.user_unbeaten_records (user_id, scope_key, discipline_id, best_streak, last_streak, total_runs, updated_at)
      VALUES (uid, 'ALL', NULL, v_session.current_streak, v_session.current_streak, 1, now())
      ON CONFLICT (user_id, scope_key) DO UPDATE
      SET best_streak = GREATEST(public.user_unbeaten_records.best_streak, v_session.current_streak),
          last_streak = v_session.current_streak,
          total_runs = public.user_unbeaten_records.total_runs + 1,
          updated_at = now();
    END IF;

    SELECT COALESCE(best_streak, 0) INTO v_scope_best FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = v_session.scope_key;
    SELECT COALESCE(best_streak, 0) INTO v_gen_best FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = 'ALL';

    RETURN jsonb_build_object(
      'success', true,
      'is_correct', false,
      'ended', true,
      'ended_reason', 'wrong_answer',
      'current_streak', v_session.current_streak,
      'best_streak', COALESCE(v_scope_best, 0),
      'general_best_streak', COALESCE(v_gen_best, 0),
      'new_record', false,
      'daily_remaining', v_daily_remaining,
      'usage_day', v_quota->>'usage_day',
      'counted_card', v_quota->>'counted_card',
      'feedback', v_feedback,
      'next_card', NULL
    );
  END IF;

  -- Acertou: incrementa sequência e atualiza recorde
  v_new_streak := v_session.current_streak + 1;

  SELECT COALESCE(best_streak, 0) INTO v_scope_best
  FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = v_session.scope_key;
  v_new_record := (v_new_streak > COALESCE(v_scope_best, 0));

  INSERT INTO public.user_unbeaten_records (user_id, scope_key, discipline_id, best_streak, last_streak, total_runs, updated_at)
  VALUES (uid, v_session.scope_key, v_session.discipline_id, v_new_streak, v_new_streak, 0, now())
  ON CONFLICT (user_id, scope_key) DO UPDATE
  SET best_streak = GREATEST(public.user_unbeaten_records.best_streak, v_new_streak),
      last_streak = v_new_streak,
      updated_at = now();

  IF v_session.scope_key <> 'ALL' THEN
    INSERT INTO public.user_unbeaten_records (user_id, scope_key, discipline_id, best_streak, last_streak, total_runs, updated_at)
    VALUES (uid, 'ALL', NULL, v_new_streak, v_new_streak, 0, now())
    ON CONFLICT (user_id, scope_key) DO UPDATE
    SET best_streak = GREATEST(public.user_unbeaten_records.best_streak, v_new_streak),
        last_streak = v_new_streak,
        updated_at = now();
  END IF;

  v_next_card := papiragram_private.pick_unbeaten_question(
    v_session.discipline_id, v_session.banca, v_session.seen_card_ids
  );

  IF v_next_card IS NULL THEN
    UPDATE public.user_unbeaten_sessions
    SET current_streak = v_new_streak, is_active = false, ended_reason = 'exhausted', finished_at = now(), current_card_id = NULL
    WHERE id = v_session.id;

    UPDATE public.user_unbeaten_records
    SET total_runs = total_runs + 1, updated_at = now()
    WHERE user_id = uid AND scope_key IN (v_session.scope_key, 'ALL');
  ELSE
    UPDATE public.user_unbeaten_sessions
    SET current_streak = v_new_streak,
        current_card_id = (v_next_card->>'id')::uuid,
        seen_card_ids = seen_card_ids || (v_next_card->>'id')::uuid
    WHERE id = v_session.id;
  END IF;

  SELECT COALESCE(best_streak, 0) INTO v_scope_best FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = v_session.scope_key;
  SELECT COALESCE(best_streak, 0) INTO v_gen_best FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = 'ALL';

  RETURN jsonb_build_object(
    'success', true,
    'is_correct', true,
    'ended', (v_next_card IS NULL),
    'ended_reason', CASE WHEN v_next_card IS NULL THEN 'exhausted' ELSE NULL END,
    'current_streak', v_new_streak,
    'best_streak', COALESCE(v_scope_best, 0),
    'general_best_streak', COALESCE(v_gen_best, 0),
    'new_record', v_new_record,
    'daily_remaining', v_daily_remaining,
    'usage_day', v_quota->>'usage_day',
    'counted_card', v_quota->>'counted_card',
    'feedback', v_feedback,
    'next_card', v_next_card
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_unbeaten_answer(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_unbeaten_answer(uuid, uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
