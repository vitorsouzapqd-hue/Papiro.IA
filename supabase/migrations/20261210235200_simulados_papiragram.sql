begin;

create table if not exists public.papiragram_mock_exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  template_id uuid not null,
  mode text not null check (mode in ('edital', 'blind_spots', 'disciplines')),
  criterion text not null check (criterion in ('standard', 'cebraspe')),
  questions jsonb not null,
  report jsonb,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  check ((finished_at is null) = (report is null))
);

alter table public.papiragram_mock_exams enable row level security;
-- Answers in the stored question snapshot are served only after grading.
revoke all on public.papiragram_mock_exams from public, anon, authenticated;
create index if not exists idx_papiragram_mock_history on public.papiragram_mock_exams (user_id, finished_at desc)
  where finished_at is not null;

create or replace function public.start_papiragram_mock_exam(
  p_mode text, p_quantity int, p_criterion text, p_discipline_ids uuid[] default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  template uuid;
  exam_id uuid := gen_random_uuid();
  analytics jsonb;
  bank jsonb;
  public_bank jsonb;
begin
  if uid is null then return jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED'); end if;
  if p_mode is null or p_mode not in ('edital', 'blind_spots', 'disciplines') or
    p_criterion is null or p_criterion not in ('standard', 'cebraspe') or
    p_quantity is null or p_quantity not in (10, 20, 30) or
    (p_mode = 'disciplines' and coalesce(cardinality(p_discipline_ids), 0) = 0) then
    return jsonb_build_object('success', false, 'code', 'INVALID_CONFIG');
  end if;

  select p.active_exam_template_id into template
  from public.papiragram_profiles p join public.exam_templates e on e.id = p.active_exam_template_id and e.is_active
  where p.user_id = uid;
  if template is null then return jsonb_build_object('success', false, 'code', 'NO_EXAM_TEMPLATE'); end if;

  if p_mode = 'blind_spots' then
    analytics := public.get_user_analytics_snapshot(template, 1);
  end if;

  with risk as (
    select (topic->>'node_id')::uuid as node_id
    from jsonb_array_elements(analytics->'disciplines') d
    cross join lateral jsonb_array_elements(d->'topics') topic
    where topic->>'is_at_risk' = 'true'
  ), blind as (
    select (topic->>'node_id')::uuid as node_id, ordinal
    from jsonb_array_elements(analytics->'blind_spots') with ordinality as b(topic, ordinal)
  ), eligible as (
    select n.node_id, n.editorial_tier, n.priority_order,
      case n.editorial_tier when 'P1' then 3 when 'P2' then 2 else 1 end as tier_weight,
      case when b.node_id is not null then 0 when r.node_id is not null then 1 else 2 end as urgency,
      coalesce(b.ordinal, 100) as blind_order,
      t.name as topic_name, f.*, row_number() over (partition by n.node_id order by f.shuffle) as topic_position
    from public.exam_template_nodes n
    join public.taxonomy_nodes t on t.id = n.node_id and t.is_active
    left join risk r on r.node_id = n.node_id
    left join blind b on b.node_id = n.node_id
    cross join lateral (
      select f.id, f.discipline_id, f.concept_key, f.content_payload, md5(exam_id::text || f.id::text) as shuffle
      from public.feed_cards f
      where f.primary_node_id = n.node_id and f.status = 'aprovado' and f.card_type = 'question'
        and (p_mode <> 'disciplines' or f.discipline_id = any(p_discipline_ids))
        and f.content_payload->>'enunciado' <> ''
        and f.content_payload->>'gabarito' <> ''
        and jsonb_typeof(f.content_payload->'alternativas') = 'array'
        and exists (
          select 1 from jsonb_array_elements(case when jsonb_typeof(f.content_payload->'alternativas') = 'array'
            then f.content_payload->'alternativas' else '[]'::jsonb end) opt
          where opt->>'id' = f.content_payload->>'gabarito'
        )
      order by shuffle
      limit p_quantity
    ) f
    where n.template_id = template
  ), distributed as (
    select e.*, row_number() over (partition by discipline_id order by topic_position, priority_order, shuffle) as discipline_position
    from eligible e
  ), selected as (
    select d.*, row_number() over (order by
      case when p_mode = 'blind_spots' then urgency else 0 end,
      case when p_mode = 'disciplines' then discipline_position::numeric else topic_position::numeric / tier_weight end,
      case when p_mode = 'blind_spots' then blind_order else 0 end,
      case when p_mode = 'disciplines' then 0 else -tier_weight end,
      shuffle
    ) as position
    from distributed d
    order by position limit p_quantity
  )
  select jsonb_agg(jsonb_build_object(
    'card_id', s.id, 'node_id', s.node_id, 'discipline_id', s.discipline_id,
    'discipline', coalesce(d.name, 'Disciplina'), 'topic', s.topic_name, 'concept_key', s.concept_key,
    'enunciado', s.content_payload->>'enunciado', 'banca', s.content_payload->>'banca',
    'alternativas', (select jsonb_agg(jsonb_build_object('id', opt->>'id', 'texto', opt->>'texto') order by ord)
      from jsonb_array_elements(s.content_payload->'alternativas') with ordinality a(opt, ord)),
    'gabarito', s.content_payload->>'gabarito',
    'comentario', s.content_payload->>'comentario', 'ponto_chave', s.content_payload->>'ponto_chave'
  ) order by s.position)
  into bank from selected s left join public.taxonomy_nodes d on d.id = s.discipline_id;

  if bank is null then return jsonb_build_object('success', false, 'code', 'NO_QUESTIONS'); end if;
  insert into public.papiragram_mock_exams (id, user_id, template_id, mode, criterion, questions)
    values (exam_id, uid, template, p_mode, p_criterion, bank);

  select jsonb_agg(q - array['gabarito', 'comentario', 'ponto_chave'] order by ord)
    into public_bank from jsonb_array_elements(bank) with ordinality data(q, ord);
  return jsonb_build_object('success', true, 'id', exam_id, 'mode', p_mode, 'criterion', p_criterion, 'questions', public_bank);
end;
$$;

create or replace function public.finish_papiragram_mock_exam(p_exam_id uuid, p_elapsed_ms int, p_responses jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  uid uuid := auth.uid();
  exam public.papiragram_mock_exams%rowtype;
  q jsonb;
  response jsonb;
  chosen text;
  hit boolean;
  logged boolean;
  duration int;
  hits int := 0;
  misses int := 0;
  net int;
  count_questions int;
  ended timestamptz := now();
  elapsed int := greatest(0, coalesce(p_elapsed_ms, 0));
  report_rows jsonb := '[]'::jsonb;
  result jsonb;
begin
  if uid is null then return jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED'); end if;

  select e.* into exam from public.papiragram_mock_exams e where e.id = p_exam_id and e.user_id = uid for update;
  if not found then return jsonb_build_object('success', false, 'code', 'EXAM_NOT_FOUND'); end if;
  if exam.report is not null then return jsonb_build_object('success', true, 'report', exam.report); end if;

  if jsonb_typeof(p_responses) is distinct from 'object'
    or octet_length(p_responses::text) > 30000 then
    return jsonb_build_object('success', false, 'code', 'INVALID_ANSWERS');
  end if;

  count_questions := jsonb_array_length(exam.questions);
  -- Validate all planned responses before sending any attempts to the telemetry triggers.
  for q in select value from jsonb_array_elements(exam.questions) loop
    response := p_responses->(q->>'card_id');
    chosen := response->>'option_id';
    if (exam.criterion = 'standard' and chosen is null)
      or (chosen is not null and not exists (select 1 from jsonb_array_elements(q->'alternativas') opt where opt->>'id' = chosen))
      or ((response->>'elapsed_ms') is not null and (response->>'elapsed_ms') !~ '^[0-9]{1,10}$') then
      return jsonb_build_object('success', false, 'code', 'INVALID_ANSWERS');
    end if;
  end loop;

  for q in select value from jsonb_array_elements(exam.questions) loop
    response := p_responses->(q->>'card_id');
    chosen := response->>'option_id';
    duration := least(elapsed, coalesce((response->>'elapsed_ms')::bigint, 0));
    hit := chosen = q->>'gabarito';
    logged := false;
    if chosen is not null then
      if hit then hits := hits + 1; else misses := misses + 1; end if;
      -- Use the exploration telemetry bucket without awarding XP, spending lives, or changing the starter sequence.
      -- A removed card can still be reviewed from the historical snapshot.
      insert into public.user_card_interactions (user_id, card_id, node_id, is_correct, feed_source, xp_earned,
        answered_at, response_time_ms, selected_option, after_carousel)
      select uid, f.id, f.primary_node_id, hit, 'explore', 0,
        ended, least(180000, greatest(300, duration)), chosen, coalesce(response->>'after_carousel' = 'true', false)
      from public.feed_cards f where f.id = (q->>'card_id')::uuid and f.card_type = 'question';
      logged := found and not hit;
    end if;
    report_rows := report_rows || jsonb_build_array(q || jsonb_build_object(
      'selected_option', chosen, 'is_correct', hit, 'elapsed_ms', duration, 'logged_error', logged
    ));
  end loop;

  net := greatest(0, hits - case when exam.criterion = 'cebraspe' then misses else 0 end);
  result := jsonb_build_object(
    'id', exam.id, 'mode', exam.mode, 'criterion', exam.criterion, 'finished_at', ended,
    'total', count_questions, 'correct', hits, 'incorrect', misses, 'blank', count_questions - hits - misses,
    'score_raw', hits, 'score_net', net, 'utilization_pct', round(100.0 * net / count_questions, 1),
    'elapsed_ms', elapsed, 'avg_ms', round(elapsed::numeric / count_questions), 'questions', report_rows
  );
  update public.papiragram_mock_exams set report = result, finished_at = ended where id = exam.id;
  return jsonb_build_object('success', true, 'report', result);
end;
$$;

create or replace function public.get_papiragram_mock_exams(p_exam_id uuid default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when (select auth.uid()) is null then jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED')
    when p_exam_id is not null then coalesce((
      select jsonb_build_object('success', true, 'report', e.report)
      from public.papiragram_mock_exams e
      where e.user_id = (select auth.uid()) and e.id = p_exam_id and e.finished_at is not null
    ), jsonb_build_object('success', false, 'code', 'EXAM_NOT_FOUND'))
    else jsonb_build_object('success', true, 'items', coalesce((
      select jsonb_agg(summary order by finished_at desc, id desc)
      from (
        select e.report - 'questions' as summary, e.finished_at, e.id
        from public.papiragram_mock_exams e
        where e.user_id = (select auth.uid()) and e.finished_at is not null
        order by e.finished_at desc, e.id desc limit 12
      ) history
    ), '[]'::jsonb)) end;
$$;

revoke execute on function public.start_papiragram_mock_exam(text,int,text,uuid[]) from public, anon;
revoke execute on function public.finish_papiragram_mock_exam(uuid,int,jsonb) from public, anon;
revoke execute on function public.get_papiragram_mock_exams(uuid) from public, anon;
grant execute on function public.start_papiragram_mock_exam(text,int,text,uuid[]) to authenticated;
grant execute on function public.finish_papiragram_mock_exam(uuid,int,jsonb) to authenticated;
grant execute on function public.get_papiragram_mock_exams(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
