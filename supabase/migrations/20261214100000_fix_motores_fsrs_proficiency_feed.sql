-- Correção metodológica dos motores de Memorização (FSRS), Proficiência e Feed (Ondas 1 e 2)
-- 1. Desacopla erros (>= 13ª tentativa/dia) do teto diário no FSRS sem inflar Proficiência ou ganhos positivos.
-- 2. Fecha "Revisar" (review_since) passando p_event.is_correct real para schedule_topic (sem premiar erro na 3ª tentativa) e penalizando erros durante a revisão.
-- 3. Impede que re-respostas de caderno_erros/salvos ou repetições do mesmo card_id na janela recente (20) inflam Proficiência ou estendam FSRS, preservando user_error_notebook.
-- 4. Filtra due_revisions e reinforce_cards pelo v_template_id ativo em get_for_you_queue.
-- 5. Alinha dificuldade em get_for_you_queue ao estágio de Proficiência (papiragram_topic_progress.analytics_topic->>'stage').
-- 6. Prioriza concept_key com erro recente na volta do FSRS (due_revisions).

BEGIN;

-- Coluna de origem operacional da resposta (ex.: 'errors', 'saved', 'caderno_erros', 'salvos')
-- preservando o domínio canônico de feed_source ('for_you', 'explore', 'weekend_challenge') e o replay determinístico.
ALTER TABLE public.user_card_interactions
  ADD COLUMN IF NOT EXISTS answer_mode text;

-- 1. compute_topic_proficiency: bloqueia repetições (is_repeated ou mesmo card_id em recent[0..19])
--    sem alterar a assinatura pública usada pelo painel e pelos testes.
CREATE OR REPLACE FUNCTION public.compute_topic_proficiency(
  p_topic jsonb,
  p_catalog integer,
  p_seen integer,
  p_n2_n3_catalog integer,
  p_priority text,
  p_has_fsrs boolean,
  p_due timestamp with time zone,
  p_as_of timestamp with time zone,
  p_attempt jsonb DEFAULT NULL::jsonb,
  p_daily_count integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
SET "TimeZone" TO 'UTC'
AS $$
declare
  v_state jsonb := coalesce(p_topic, '{}'::jsonb);
  v_catalog integer := coalesce(p_catalog, 0);
  v_previous text := coalesce(v_state->>'stage', 'novo');
  v_earned integer := (v_state->>'stage_coverage_required')::int;
  v_recent jsonb := coalesce(v_state->'recent', '[]'::jsonb);
  v_review jsonb := coalesce(v_state->'review_recent', '[]'::jsonb);
  v_day date := (p_attempt->>'day')::date;
  v_first date := (v_state->>'first_day')::date;
  v_last date := (v_state->>'last_day')::date;
  v_seen_at timestamptz := (v_state->>'last')::timestamptz;
  v_review_since timestamptz := (v_state->>'review_since')::timestamptz;
  v_fallback integer := case p_priority when 'P1' then 14 when 'P2' then 21 else 30 end;
  v_at timestamptz := (p_attempt->>'at')::timestamptz;
  v_is_repeated boolean := p_attempt is not null and (
    coalesce((p_attempt->>'is_repeated')::boolean, false)
    or (
      nullif(p_attempt->>'card_id', '') is not null
      and exists (
        select 1 from jsonb_array_elements(v_recent) r
        where r.value->>'card_id' = (p_attempt->>'card_id')
      )
    )
  );
  v_counted boolean := p_attempt is not null and p_daily_count < 12 and not v_is_repeated;
  v_completed boolean := false;
  v_attempts bigint := coalesce((v_state->>'attempts')::bigint, 0);
  v_days integer := coalesce((v_state->>'days')::int, 0);
  v_correct bigint := coalesce((v_state->>'correct')::bigint, 0);
  v_n integer;
  v_hits integer;
  v_objective integer;
  v_hard integer;
  v_hard_hits integer;
  v_review_hits integer;
  v_stage text := 'novo';
  v_stage_coverage integer := 0;
  v_rule record;
begin
  if v_previous in ('dominado', 'perito') and v_review_since is null then
    if p_has_fsrs and p_due <= p_as_of then
      v_review_since := p_due;
    elsif not coalesce(p_has_fsrs, false) and
      p_as_of > v_seen_at + v_fallback * interval '24 hours' then
      v_review_since := v_seen_at + v_fallback * interval '24 hours';
    end if;
  end if;

  if v_counted then
    v_attempts := v_attempts + 1;
    v_days := v_days + (p_daily_count = 0)::int;
    v_first := least(v_first, v_day);
    v_last := greatest(v_last, v_day);
    v_seen_at := greatest(v_seen_at, v_at);
    v_correct := v_correct + (p_attempt->>'correct')::boolean::int;
    select jsonb_agg(r.value order by r.at desc, r.n desc) into v_recent
    from (
      select e.value, (e.value->>'at')::timestamptz as at, (e.value->>'n')::bigint as n
      from jsonb_array_elements(v_recent || jsonb_build_array(p_attempt - 'day' - 'is_repeated')) e
      order by at desc, n desc limit 20
    ) r;
    if v_review_since is not null and v_at >= v_review_since then
      v_review := v_review || jsonb_build_array((p_attempt->>'correct')::boolean);
      if jsonb_array_length(v_review) > 3 then v_review := v_review - 0; end if;
      select count(*) filter (where r.value::boolean) into v_review_hits from jsonb_array_elements(v_review) r;
      v_completed := case when v_catalog < 4
        then (p_attempt->>'correct')::boolean and (p_attempt->>'objective')::boolean
        else jsonb_array_length(v_review) = 3 and v_review_hits >= 2 end;
      if v_completed then
        v_review := '[]'::jsonb;
        v_review_since := null;
      end if;
    end if;
  end if;

  select count(*), count(*) filter (where (r.value->>'correct')::boolean),
    count(*) filter (where (r.value->>'objective')::boolean),
    count(*) filter (where (r.value->>'difficulty')::int >= 2),
    count(*) filter (where (r.value->>'difficulty')::int >= 2 and (r.value->>'correct')::boolean)
  into v_n, v_hits, v_objective, v_hard, v_hard_hits
  from jsonb_array_elements(v_recent) r;

  for v_rule in
    select * from (values
      ('perito', 50, 12, 30, 80, 25, 85, 75, v_previous = 'perito'),
      ('dominado', 30, 7, 14, 75, 18, 80, 70, v_previous in ('perito', 'dominado')),
      ('consolidacao', 15, 3, 5, 50, 8, 65, 65, v_previous = 'consolidacao')
    ) as x(stage, attempts, days, span, coverage, coverage_cap, promotion, retention, retained)
  loop
    v_stage_coverage := least(ceil(v_rule.coverage * v_catalog / 100.0)::int, v_rule.coverage_cap);
    if v_rule.retained and v_earned is not null then
      v_stage_coverage := least(v_stage_coverage, v_earned);
    end if;
    if v_attempts >= v_rule.attempts and v_days >= v_rule.days and v_last - v_first >= v_rule.span
      and p_seen >= v_stage_coverage and v_objective >= greatest(1, least(v_catalog, ceil(0.70 * v_n)::int))
      and 100 * v_hits >= v_n * (case when v_rule.retained then v_rule.retention else v_rule.promotion end)
      and (v_rule.stage <> 'perito' or p_n2_n3_catalog < 5 or (v_hard >= 3 and 100 * v_hard_hits >= 75 * v_hard))
    then
      v_stage := v_rule.stage;
      exit;
    end if;
  end loop;
  if v_stage = 'novo' then
    v_stage_coverage := 0;
    if v_attempts >= 1 and v_days >= 1 then v_stage := 'descoberta'; end if;
  end if;

  return v_state || jsonb_build_object(
    'attempts', v_attempts, 'correct', v_correct, 'days', v_days,
    'first_day', v_first, 'last_day', v_last, 'span_days', coalesce(v_last - v_first, 0), 'last', v_seen_at,
    'recent', v_recent, 'recent_accuracy_pct', coalesce(100.0 * v_hits / nullif(v_n, 0), 0),
    'recent_objective', v_objective, 'recent_n2_n3', v_hard, 'recent_n2_n3_hits', v_hard_hits,
    'stage', v_stage, 'stage_coverage_required', v_stage_coverage,
    'previous_stage', case when v_counted then v_previous else coalesce(v_state->>'previous_stage', v_previous) end,
    'is_proficiency_counted', v_counted, 'daily_valid_count', p_daily_count + v_counted::int,
    'is_at_risk', v_attempts >= 5 and 100 * v_hits < 65 * v_n,
    'needs_review', v_review_since is not null,
    'review_completed', v_completed, 'review_since', v_review_since, 'review_recent', v_review,
    'review_streak_attempts', jsonb_array_length(v_review),
    'review_streak_hits', (select count(*) from jsonb_array_elements(v_review) r where r.value::boolean)
  );
end;
$$;

REVOKE EXECUTE ON FUNCTION public.compute_topic_proficiency(jsonb,integer,integer,integer,text,boolean,timestamptz,timestamptz,jsonb,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.compute_topic_proficiency(jsonb,integer,integer,integer,text,boolean,timestamptz,timestamptz,jsonb,integer) TO authenticated;

-- 2. accumulate_topic_event:
--    - identifica re-respostas de caderno_erros/salvos ou repetição na janela recente de 20
--    - envia sempre p_event.is_correct real para schedule_topic (inclusive no fechamento de revisão 2/3)
--    - desacopla erros (>= 13ª tentativa/dia) do teto diário para reduzir stability e antecipar due_date
CREATE OR REPLACE FUNCTION papiragram_private.accumulate_topic_event(p_event public.user_card_interactions)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
declare
  v_state jsonb;
  v_daily integer;
  v_catalog integer;
  v_hard integer;
  v_seen integer;
  v_due timestamptz;
  v_has_fsrs boolean;
  v_priority text;
  v_counted boolean;
  v_is_repeated boolean := false;
begin
  if p_event.node_id is null or p_event.proficiency_kind is null or p_event.invalidated_at is not null
    or p_event.is_correct is null or p_event.study_date is null then return; end if;

  select s.analytics_topic into v_state from public.papiragram_topic_progress s
  where s.user_id = p_event.user_id and s.node_id = p_event.node_id;
  select d.valid_count into v_daily from public.papiragram_topic_day d
  where d.user_id = p_event.user_id and d.node_id = p_event.node_id and d.study_date = p_event.study_date;
  select et.editorial_tier into v_priority from public.papiragram_profiles p
  join public.exam_template_nodes et on et.template_id = p.active_exam_template_id and et.node_id = p_event.node_id
  where p.user_id = p_event.user_id;
  select f.due_date into v_due from public.user_node_fsrs f
  where f.user_id = p_event.user_id and f.node_id = p_event.node_id;
  v_has_fsrs := found;

  if coalesce(p_event.answer_mode, '') in ('errors', 'saved', 'caderno_erros', 'salvos') then
    v_is_repeated := true;
  else
    select exists (
      select 1 from (
        select i.card_id
        from public.user_card_interactions i
        where i.user_id = p_event.user_id
          and i.node_id = p_event.node_id
          and i.is_proficiency_counted
          and i.invalidated_at is null
          and i.id <> p_event.id
          and (i.answered_at, coalesce(i.analytics_order, 0), i.id) < (p_event.answered_at, coalesce(p_event.analytics_order, 0), p_event.id)
        order by i.answered_at desc, i.analytics_order desc, i.id desc
        limit 20
      ) rec
      where rec.card_id = p_event.card_id
    ) into v_is_repeated;
    v_is_repeated := coalesce(v_is_repeated, false);
  end if;

  select count(*)::int,
    count(*) filter (where public.papiragram_question_level(f.difficulty_tier::text, f.content_payload) >= 2)::int,
    count(*) filter (where (not v_is_repeated and f.id = p_event.card_id) or exists (
      select 1 from public.user_card_interactions i
      where i.user_id = p_event.user_id and i.node_id = p_event.node_id and i.card_id = f.id
        and i.is_proficiency_counted and i.invalidated_at is null
    ))::int
  into v_catalog, v_hard, v_seen
  from public.feed_cards f where f.primary_node_id = p_event.node_id and f.status = 'aprovado'
    and f.card_type = 'question' and public.papiragram_proficiency_kind(f.card_type::text, f.content_payload) = 'objective';

  v_state := public.compute_topic_proficiency(v_state, v_catalog, v_seen, v_hard,
    v_priority, v_has_fsrs, v_due, p_event.answered_at,
    jsonb_build_object(
      'at', p_event.answered_at,
      'n', p_event.analytics_order,
      'day', p_event.study_date,
      'card_id', p_event.card_id,
      'is_repeated', v_is_repeated,
      'correct', p_event.is_correct,
      'objective', p_event.proficiency_kind = 'objective',
      'difficulty', p_event.proficiency_difficulty
    ), coalesce(v_daily, 0));
  v_counted := (v_state->>'is_proficiency_counted')::boolean;

  if v_counted then
    insert into public.papiragram_topic_progress values (p_event.user_id, p_event.node_id, v_state)
    on conflict (user_id, node_id) do update set analytics_topic = excluded.analytics_topic;

    insert into public.papiragram_topic_day values
      (p_event.user_id, p_event.node_id, p_event.study_date, (v_state->>'daily_valid_count')::int)
    on conflict (user_id, node_id, study_date) do update set valid_count = excluded.valid_count;

    update public.user_card_interactions set is_proficiency_counted = true, analytics_topic = v_state
    where id = p_event.id;

    if (v_state->>'review_completed')::boolean
       or v_state->>'review_since' is null
       or not p_event.is_correct then
      perform papiragram_private.schedule_topic(
        p_event.user_id, p_event.node_id, p_event.answered_at,
        p_event.is_correct, p_event.response_time_ms
      );
    end if;
  elsif not p_event.is_correct then
    perform papiragram_private.schedule_topic(
      p_event.user_id, p_event.node_id, p_event.answered_at,
      false, p_event.response_time_ms
    );
  end if;
end;
$$;

REVOKE EXECUTE ON FUNCTION papiragram_private.accumulate_topic_event(public.user_card_interactions) FROM PUBLIC, anon, authenticated;

-- 3. Helper de ordenação por estágio da Proficiência compartilhado entre os baldes de get_for_you_queue
CREATE OR REPLACE FUNCTION papiragram_private.stage_difficulty_rank(
  p_stage text,
  p_lvl smallint,
  p_tier text,
  p_lvl_slot bigint,
  p_n1 integer,
  p_n2 integer,
  p_n3 integer
)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN COALESCE(p_stage, 'novo') IN ('novo', 'descoberta') THEN
      COALESCE(p_lvl, 2)::numeric
        + CASE WHEN p_lvl = 1 AND COALESCE(p_tier, '') <> 'letra_lei' THEN 0.1 ELSE 0 END
    WHEN p_stage = 'consolidacao' THEN
      (
        CASE COALESCE(p_lvl, 2)
          WHEN 1 THEN (COALESCE(p_n1, 0) + GREATEST(COALESCE(p_lvl_slot, 1), 1)) / 0.40
          WHEN 2 THEN (COALESCE(p_n2, 0) + GREATEST(COALESCE(p_lvl_slot, 1), 1)) / 0.40
          ELSE (COALESCE(p_n3, 0) + GREATEST(COALESCE(p_lvl_slot, 1), 1)) / 0.20
        END
      ) + (COALESCE(p_lvl, 2) * 0.01)
    ELSE
      CASE
        WHEN COALESCE(p_lvl, 2) >= 2 THEN
          CASE COALESCE(p_tier, '')
            WHEN 'fgv' THEN 1.0
            WHEN 'fcc_outras' THEN 2.0
            WHEN 'cebraspe' THEN 3.0
            ELSE CASE WHEN p_lvl = 3 THEN 1.5 ELSE 3.5 END
          END
        ELSE 5.0
      END
  END;
$$;

REVOKE EXECUTE ON FUNCTION papiragram_private.stage_difficulty_rank(text, smallint, text, bigint, integer, integer, integer) FROM PUBLIC, anon, authenticated;

-- 4. get_for_you_queue:
--    - due_revisions e reinforce_cards filtram por v_template_id ativo
--    - complexidade alinhada ao estágio em papiragram_topic_progress
--    - due_revisions prioriza concept_key com erro recente naquele assunto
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
      uan.created_at AS sort_ts,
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
    FROM public.user_active_nodes uan
    JOIN eligible_nodes en ON en.node_id = uan.node_id
    JOIN public.feed_cards fc ON fc.primary_node_id = uan.node_id
    LEFT JOIN topic_proficiency tp ON tp.node_id = uan.node_id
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
  ),
  focus_cards_scored AS (
    SELECT
      b.id,
      b.discipline_id,
      b.card_created_at,
      2 AS tier_rank,
      1 AS concept_rank,
      0::double precision AS sub_rank,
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
        ORDER BY s.sort_ts ASC, s.board_rank ASC, s.difficulty_rank ASC, s.card_created_at DESC, s.id
      ),
      s.sort_ts ASC,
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
      en.priority_order::double precision AS sub_rank,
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
    LEFT JOIN topic_proficiency tp ON tp.node_id = en.node_id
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
        ORDER BY s.board_rank ASC, s.sub_rank ASC, s.difficulty_rank ASC, s.card_created_at DESC, s.id
      ),
      s.board_rank ASC,
      s.sub_rank ASC,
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
    SELECT c.*, row_number() OVER (
      PARTITION BY fc.discipline_id
      ORDER BY c.tier_rank, c.sort_ts, c.concept_rank, c.sub_rank, c.board_rank, c.difficulty_rank, c.id
    ) AS discipline_slot
    FROM candidates c
    JOIN public.feed_cards fc ON fc.id = c.id
    ORDER BY discipline_slot, c.tier_rank, c.sort_ts, c.concept_rank, c.sub_rank, c.board_rank, c.difficulty_rank, c.id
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
    ORDER BY c.discipline_slot, c.tier_rank, c.sort_ts, c.concept_rank, c.sub_rank, c.board_rank, c.difficulty_rank, c.id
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

-- 5. submit_card_answer: persiste answer_mode (ex.: 'errors', 'saved', 'caderno_erros', 'salvos')
--    em user_card_interactions para impedir inflação na Proficiência/FSRS preservando user_error_notebook.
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

REVOKE EXECUTE ON FUNCTION public.submit_card_answer(uuid, text, boolean, integer, text, text, uuid, boolean, timestamptz) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_card_answer(uuid, text, boolean, integer, text, text, uuid, boolean, timestamptz) TO authenticated;

COMMIT;
