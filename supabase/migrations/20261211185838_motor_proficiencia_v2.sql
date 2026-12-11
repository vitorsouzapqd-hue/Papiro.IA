-- Topic-scoped proficiency. The interaction log remains the source for audited replays.
create schema if not exists papiragram_private;
revoke all on schema papiragram_private from public, anon, authenticated;

alter table public.user_card_interactions
  add column if not exists study_date date,
  add column if not exists is_proficiency_counted boolean not null default false,
  add column if not exists invalidated_at timestamptz,
  add column if not exists proficiency_kind text,
  add column if not exists proficiency_difficulty smallint;

create index if not exists idx_uci_proficiency_replay
  on public.user_card_interactions (user_id, node_id, answered_at, analytics_order, id)
  where proficiency_kind is not null and invalidated_at is null;
create index if not exists idx_uci_proficiency_coverage
  on public.user_card_interactions (user_id, node_id, card_id)
  where is_proficiency_counted and invalidated_at is null;
create index if not exists idx_uci_proficiency_card on public.user_card_interactions (card_id, user_id);

create table if not exists public.papiragram_topic_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  node_id uuid not null references public.taxonomy_nodes(id) on delete cascade,
  analytics_topic jsonb not null,
  primary key (user_id, node_id)
);
create table if not exists public.papiragram_topic_day (
  user_id uuid not null,
  node_id uuid not null,
  study_date date not null,
  valid_count integer not null check (valid_count > 0),
  primary key (user_id, node_id, study_date),
  foreign key (user_id, node_id) references public.papiragram_topic_progress on delete cascade
);
alter table public.papiragram_topic_progress enable row level security;
alter table public.papiragram_topic_day enable row level security;
drop policy if exists own_topic_progress on public.papiragram_topic_progress;
create policy own_topic_progress on public.papiragram_topic_progress for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists own_topic_day on public.papiragram_topic_day;
create policy own_topic_day on public.papiragram_topic_day for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.papiragram_topic_progress, public.papiragram_topic_day from public, anon, authenticated;
grant select on public.papiragram_topic_progress, public.papiragram_topic_day to authenticated;

-- Answers may only be written by the validated RPC. FSRS data is server-owned.
revoke insert, update, delete on public.user_card_interactions from public, anon, authenticated;
revoke insert, update, delete on public.user_node_fsrs from public, anon, authenticated;

create or replace function public.compute_topic_proficiency(
  p_topic jsonb, p_catalog integer, p_seen integer, p_n2_n3_catalog integer,
  p_priority text, p_has_fsrs boolean, p_due timestamptz, p_as_of timestamptz,
  p_attempt jsonb default null, p_daily_count integer default 0
) returns jsonb language plpgsql immutable set search_path = '' as $$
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
  v_counted boolean := p_attempt is not null and p_daily_count < 12;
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
      from jsonb_array_elements(v_recent || jsonb_build_array(p_attempt - 'day')) e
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

revoke execute on function public.compute_topic_proficiency(jsonb,integer,integer,integer,text,boolean,timestamptz,timestamptz,jsonb,integer) from public, anon;
grant execute on function public.compute_topic_proficiency(jsonb,integer,integer,integer,text,boolean,timestamptz,timestamptz,jsonb,integer) to authenticated;

create or replace function public.papiragram_proficiency_kind(p_type text, p_payload jsonb)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_type = 'flashcard' or p_type = 'question' and p_payload->>'formato' = 'flashcard' then 'flashcard'
    when p_type = 'question' and p_payload->>'formato' in ('certo_errado', 'multipla_escolha') then 'objective'
  end;
$$;

create or replace function public.papiragram_question_level(p_tier text, p_payload jsonb)
returns smallint language sql immutable set search_path = '' as $$
  select case
    when lower(btrim(p_payload->>'cognitive_tier')) in ('letra_lei', 'facil', 'easy', 'memorizacao') then 1
    when lower(btrim(p_payload->>'cognitive_tier')) in ('cebraspe', 'lei_seca_modificada', 'media', 'fcc_outras', 'atencao') then 2
    when lower(btrim(p_payload->>'cognitive_tier')) in ('fgv', 'dificil', 'hard', 'caso_concreto') then 3
    when p_tier = 'fgv' or length(btrim(coalesce(p_payload->>'enunciado', p_payload->>'stem', p_payload->>'prompt', ''))) > 400 then 3
    when p_tier = 'letra_lei' or length(btrim(coalesce(p_payload->>'enunciado', p_payload->>'stem', p_payload->>'prompt', ''))) between 1 and 200 then 1
    else 2
  end::smallint;
$$;

create index if not exists idx_feed_proficiency_catalog on public.feed_cards (primary_node_id)
  where status = 'aprovado' and card_type = 'question';

create or replace view public.papiragram_student_topics with (security_invoker = true) as
select n.id as node_id,
  (array_agg(distinct f.discipline_id order by f.discipline_id) filter (where f.discipline_id is not null))[1] as discipline_id,
  count(*)::int as approved_questions_count,
  count(*) filter (where public.papiragram_question_level(f.difficulty_tier::text, f.content_payload) >= 2)::int as n2_n3_catalog
from public.taxonomy_nodes n join public.feed_cards f on f.primary_node_id = n.id
where n.is_active and n.level > 1 and f.status = 'aprovado' and f.card_type = 'question'
  and public.papiragram_proficiency_kind(f.card_type::text, f.content_payload) = 'objective'
  and not exists (select 1 from public.taxonomy_nodes c where c.parent_id = n.id and c.is_active)
group by n.id;
revoke all on public.papiragram_student_topics from public, anon, authenticated;
grant select on public.papiragram_student_topics to authenticated;

create or replace function public.get_latest_card_interactions(p_card_ids uuid[])
returns table(card_id uuid, answered_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select candidates.id, latest.answered_at
  from (select distinct id from unnest(p_card_ids[1:200]) ids(id)) candidates
  cross join lateral (
    select i.answered_at from public.user_card_interactions i
    where i.user_id = (select auth.uid()) and i.card_id = candidates.id and i.invalidated_at is null
    order by i.answered_at desc limit 1
  ) latest;
$$;
revoke execute on function public.get_latest_card_interactions(uuid[]) from public, anon;
grant execute on function public.get_latest_card_interactions(uuid[]) to authenticated;

create or replace function public.set_papiragram_topic_focus(p_node_id uuid, p_focus_state text, p_initialize boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_discipline uuid;
begin
  if v_user is null or p_focus_state not in ('active', 'queued') then return; end if;
  select d.discipline_id into v_discipline from public.papiragram_student_topics d
  where d.node_id = p_node_id and d.discipline_id is not null order by d.discipline_id limit 1;
  if v_discipline is null then return; end if;
  insert into public.user_node_fsrs (user_id, node_id, discipline_id, focus_state)
  values (v_user, p_node_id, v_discipline, p_focus_state::public.node_focus_state_enum)
  on conflict (user_id, node_id) do update set focus_state = excluded.focus_state
  where not p_initialize and public.user_node_fsrs.focus_state <> 'mastered';
end;
$$;
revoke execute on function public.set_papiragram_topic_focus(uuid,text,boolean) from public, anon;
grant execute on function public.set_papiragram_topic_focus(uuid,text,boolean) to authenticated;

create or replace function papiragram_private.schedule_topic(
  p_user uuid, p_node uuid, p_at timestamptz, p_hit boolean, p_ms integer
) returns void language plpgsql set search_path = '' as $$
declare
  m public.user_node_fsrs%rowtype;
  v_discipline uuid;
  v_elapsed double precision;
  v_stability double precision;
  v_difficulty double precision;
  v_rating integer;
  v_recall double precision;
  v_next double precision;
  v_interval integer;
begin
  select * into m from public.user_node_fsrs where user_id = p_user and node_id = p_node for update;
  if m.last_review_at > p_at then return; end if;
  if m.discipline_id is null then
    select f.discipline_id into v_discipline from public.feed_cards f
    where f.primary_node_id = p_node and f.discipline_id is not null order by f.id limit 1;
    if v_discipline is null then return; end if;
  end if;
  v_elapsed := greatest(0, extract(epoch from p_at - m.last_review_at) / 86400);
  v_stability := case when m.reps > 0 then greatest(0.1, m.stability) else 1 end;
  v_difficulty := coalesce(nullif(m.difficulty, 0), 5);
  v_rating := case when not p_hit then 1 when p_ms > 75000 then 2
    when p_ms < 15000 and m.reps > 0 then 4 else 3 end;
  v_recall := power(1 + (19.0 / 81) * v_elapsed / v_stability, -0.5);
  v_next := case when p_hit then least(365, v_stability +
    (array[0.0, 0.18, 0.32, 0.65])[v_rating] * (1 + v_stability / 3) * (2 - v_recall) * (1.2 - v_difficulty / 15))
    else greatest(0.1, v_stability * 0.55) end;
  v_interval := case when p_hit then greatest(1, round(v_next)::int) else 0 end;
  insert into public.user_node_fsrs (user_id, node_id, discipline_id, focus_state,
    stability, difficulty, elapsed_days, scheduled_days, reps, lapses, fsrs_state, due_date,
    last_review_at, last_error_at, needs_sandwich_reinforcement)
  values (p_user, p_node, coalesce(m.discipline_id, v_discipline),
    (case when v_next >= 7 then 'mastered' when not p_hit and m.focus_state = 'mastered' then 'queued'
      else coalesce(m.focus_state::text, 'queued') end)::public.node_focus_state_enum,
    v_next, least(10, greatest(1, v_difficulty + (array[0.8, 0.2, -0.15, -0.45])[v_rating])),
    floor(v_elapsed)::int, v_interval, coalesce(m.reps, 0) + 1, coalesce(m.lapses, 0) + (not p_hit)::int,
    case when p_hit then 2 when m.reps > 0 then 3 else 1 end,
    p_at + v_interval * interval '24 hours', p_at,
    case when p_hit then m.last_error_at else p_at end, not p_hit)
  on conflict (user_id, node_id) do update set focus_state = excluded.focus_state,
    stability = excluded.stability, difficulty = excluded.difficulty, elapsed_days = excluded.elapsed_days,
    scheduled_days = excluded.scheduled_days, reps = excluded.reps, lapses = excluded.lapses,
    fsrs_state = excluded.fsrs_state, due_date = excluded.due_date, last_review_at = excluded.last_review_at,
    last_error_at = excluded.last_error_at, needs_sandwich_reinforcement = excluded.needs_sandwich_reinforcement;
end;
$$;

create or replace function papiragram_private.accumulate_topic_event(p_event public.user_card_interactions)
returns void language plpgsql set search_path = '' as $$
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
  where f.user_id = p_event.user_id and f.node_id = p_event.node_id ;
  v_has_fsrs := found;

  select count(*)::int,
    count(*) filter (where public.papiragram_question_level(f.difficulty_tier::text, f.content_payload) >= 2)::int,
    count(*) filter (where f.id = p_event.card_id or exists (
      select 1 from public.user_card_interactions i
      where i.user_id = p_event.user_id and i.node_id = p_event.node_id and i.card_id = f.id
        and i.is_proficiency_counted and i.invalidated_at is null
    ))::int
  into v_catalog, v_hard, v_seen
  from public.feed_cards f where f.primary_node_id = p_event.node_id and f.status = 'aprovado'
    and f.card_type = 'question' and public.papiragram_proficiency_kind(f.card_type::text, f.content_payload) = 'objective';

  v_state := public.compute_topic_proficiency(v_state, v_catalog, v_seen, v_hard,
    v_priority, v_has_fsrs, v_due, p_event.answered_at,
    jsonb_build_object('at', p_event.answered_at, 'n', p_event.analytics_order, 'day', p_event.study_date,
      'correct', p_event.is_correct, 'objective', p_event.proficiency_kind = 'objective',
      'difficulty', p_event.proficiency_difficulty), coalesce(v_daily, 0));
  v_counted := (v_state->>'is_proficiency_counted')::boolean;
  if not v_counted then return; end if;

  insert into public.papiragram_topic_progress values (p_event.user_id, p_event.node_id, v_state)
  on conflict (user_id, node_id) do update set analytics_topic = excluded.analytics_topic;

  insert into public.papiragram_topic_day values
    (p_event.user_id, p_event.node_id, p_event.study_date, (v_state->>'daily_valid_count')::int)
  on conflict (user_id, node_id, study_date) do update set valid_count = excluded.valid_count;

  update public.user_card_interactions set is_proficiency_counted = true, analytics_topic = v_state
  where id = p_event.id;

  if (v_state->>'review_completed')::boolean or v_state->>'review_since' is null then
    perform papiragram_private.schedule_topic(p_event.user_id, p_event.node_id, p_event.answered_at,
      (v_state->>'review_completed')::boolean or p_event.is_correct, p_event.response_time_ms);
  end if;
end;
$$;

create or replace function papiragram_private.accumulate_topic_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform papiragram_private.accumulate_topic_event(new);
  return null;
end;
$$;
create or replace trigger trg_papiragram_topic_insert after insert on public.user_card_interactions
for each row execute function papiragram_private.accumulate_topic_insert();

create or replace function papiragram_private.replay_topic(p_user uuid, p_node uuid)
returns void language plpgsql set search_path = '' as $$
declare event public.user_card_interactions%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 48172));
  -- Removing one derived topic row also resets that topic's derived day counters.
  delete from public.papiragram_topic_progress where user_id = p_user and node_id = p_node;
  update public.user_card_interactions set is_proficiency_counted = false, analytics_topic = null
  where user_id = p_user and node_id = p_node and (is_proficiency_counted or analytics_topic is not null);
  update public.user_node_fsrs set stability = 0, difficulty = 0, elapsed_days = 0, scheduled_days = 0,
    reps = 0, lapses = 0, fsrs_state = 0, due_date = now(), last_review_at = null, last_error_at = null,
    needs_sandwich_reinforcement = false,
    focus_state = case when focus_state = 'mastered' then 'queued'::public.node_focus_state_enum else focus_state end
  where user_id = p_user and node_id = p_node;
  for event in select i.* from public.user_card_interactions i
    where i.user_id = p_user and i.node_id = p_node and i.proficiency_kind is not null and i.invalidated_at is null
    order by i.answered_at, i.analytics_order, i.id
  loop
    perform papiragram_private.accumulate_topic_event(event);
  end loop;
end;
$$;

alter table public.user_error_notebook add column if not exists invalidated_at timestamptz;

create or replace function papiragram_private.refresh_notebook_totals(p_user uuid)
returns void language sql set search_path = '' as $$
  update public.user_card_interactions a set analytics_totals = a.analytics_totals || (
    select jsonb_build_object('logged', count(*), 'resolved', count(*) filter (where resolved_at is not null))
    from public.user_error_notebook where user_id = p_user and invalidated_at is null
  )
  where a.id = (select i.id from public.user_card_interactions i where i.user_id = p_user
    and i.analytics_order is not null order by i.analytics_order desc limit 1);
$$;

create or replace function public.recompute_topic_analytics_for_card(p_card_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  affected record;
  v_user uuid;
begin
  if not exists (select 1 from public.feed_cards where id = p_card_id and status::text in ('revisao', 'desatualizado', 'arquivado'))
    and not exists (select 1 from public.card_reports where card_id = p_card_id and status = 'anulado') then
    return;
  end if;
  for v_user in select distinct user_id from public.user_card_interactions
    where card_id = p_card_id and invalidated_at is null order by user_id
  loop
    perform pg_advisory_xact_lock(hashtextextended(v_user::text, 48172));
    for affected in
      with invalidated as (
        update public.user_card_interactions set invalidated_at = now(),
          is_proficiency_counted = false, analytics_topic = null, analytics_card_has_error = null
        where user_id = v_user and card_id = p_card_id and invalidated_at is null
        returning node_id, proficiency_kind
      )
      select distinct node_id from invalidated where node_id is not null and proficiency_kind is not null
    loop
      perform papiragram_private.replay_topic(v_user, affected.node_id);
    end loop;
    update public.user_error_notebook set invalidated_at = now()
    where user_id = v_user and card_id = p_card_id and invalidated_at is null;
    perform papiragram_private.refresh_notebook_totals(v_user);
  end loop;
end;
$$;
revoke execute on function public.recompute_topic_analytics_for_card(uuid) from public, anon, authenticated;

create or replace function papiragram_private.on_card_invalidated()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.recompute_topic_analytics_for_card(case when tg_table_name = 'feed_cards'
    then (to_jsonb(new)->>'id')::uuid else (to_jsonb(new)->>'card_id')::uuid end);
  return null;
end;
$$;
create or replace trigger trg_topic_card_invalidated after update of status on public.feed_cards
for each row when (old.status is distinct from new.status)
execute function papiragram_private.on_card_invalidated();
create or replace trigger trg_topic_report_annulled after update of status on public.card_reports
for each row when (old.status is distinct from new.status and new.status = 'anulado')
execute function papiragram_private.on_card_invalidated();

create or replace function public.accumulate_papiragram_analytics()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_kind text;
  v_profile record;
  v_last record;
  v_daily jsonb;
  v_totals jsonb;
  v_card record;
  v_bucket text;
  v_day date;
  v_streak int;
  v_answer int;
  v_correct int;
  v_ms int;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 48172));

  select p.timezone, p.streak_count into v_profile
  from public.papiragram_profiles p where p.user_id = new.user_id;

  select public.papiragram_proficiency_kind(f.card_type::text, f.content_payload),
    public.papiragram_question_level(f.difficulty_tier::text, f.content_payload)
  into v_kind, new.proficiency_difficulty from public.feed_cards f where f.id = new.card_id;
  new.proficiency_kind := case when new.is_correct is not null then v_kind end;
  if new.proficiency_kind is distinct from 'objective' then new.proficiency_difficulty := null; end if;
  new.is_proficiency_counted := false;
  v_day := (new.answered_at at time zone public.resolve_safe_tz(null, v_profile.timezone))::date;
  v_answer := case when v_kind = 'objective' and new.is_correct is not null then 1 else 0 end;
  v_correct := case when v_answer = 1 and new.is_correct then 1 else 0 end;
  v_ms := case when v_answer = 1 and new.response_time_ms between 500 and 180000 then new.response_time_ms end;
  new.after_carousel := v_answer = 1 and (new.after_carousel or
    (tg_op = 'INSERT' and current_setting('papiragram.after_carousel_card', true) = new.card_id::text) is true);

  select i.analytics_order, i.analytics_totals into v_last
  from public.user_card_interactions i
  where i.user_id = new.user_id and i.analytics_order is not null
  order by i.analytics_order desc limit 1;
  new.analytics_order := coalesce(v_last.analytics_order, 0) + 1;
  new.analytics_day := v_day;
  new.study_date := v_day;
  v_totals := coalesce(v_last.analytics_totals, '{}'::jsonb);
  v_streak := case
    when v_day <= (v_totals->>'streak_date')::date then coalesce((v_totals->>'streak')::int, 1)
    when v_day - 1 = (v_totals->>'streak_date')::date then coalesce((v_totals->>'streak')::int, 0) + 1
    else 1 end;

  select i.analytics_daily into v_daily from public.user_card_interactions i
  where i.user_id = new.user_id and i.analytics_day = v_day and i.analytics_order is not null
  order by i.analytics_order desc limit 1;
  new.analytics_daily := jsonb_build_object(
    'cards', coalesce((v_daily->>'cards')::int, 0) + 1,
    'answers', coalesce((v_daily->>'answers')::int, 0) + v_answer,
    'correct', coalesce((v_daily->>'correct')::int, 0) + v_correct,
    'time_sum', coalesce((v_daily->>'time_sum')::bigint, 0) + coalesce(v_ms, 0),
    'time_count', coalesce((v_daily->>'time_count')::int, 0) + (v_ms is not null)::int
  );
  new.analytics_totals := v_totals || jsonb_build_object(
    'answers', coalesce((v_totals->>'answers')::bigint, 0) + v_answer,
    'correct', coalesce((v_totals->>'correct')::bigint, 0) + v_correct,
    'time_sum', coalesce((v_totals->>'time_sum')::bigint, 0) + coalesce(v_ms, 0),
    'time_count', coalesce((v_totals->>'time_count')::bigint, 0) + (v_ms is not null)::int,
    'streak', v_streak,
    'streak_date', greatest(v_day, (v_totals->>'streak_date')::date),
    'best_streak', greatest(v_streak, coalesce(v_profile.streak_count, 0), (v_totals->>'best_streak')::int)
  );
  new.analytics_topic := null;
  new.analytics_card_has_error := null;
  if v_answer = 0 then return new; end if;

  select i.analytics_card_has_error as had_error, i.is_correct into v_card
  from public.user_card_interactions i
  where i.user_id = new.user_id and i.card_id = new.card_id and i.analytics_card_has_error is not null
  order by i.analytics_order desc limit 1;
  new.analytics_card_has_error := coalesce(v_card.had_error, false) or not new.is_correct;
  new.analytics_totals := new.analytics_totals || jsonb_build_object(
    'logged', coalesce((v_totals->>'logged')::bigint, 0)
      + (new.analytics_card_has_error and not coalesce(v_card.had_error, false))::int,
    'resolved', coalesce((v_totals->>'resolved')::bigint, 0)
      + (coalesce(v_card.had_error, false) and new.is_correct)::int
      - (coalesce(v_card.had_error, false) and coalesce(v_card.is_correct, false))::int,
    'after_count', coalesce((v_totals->>'after_count')::bigint, 0) + new.after_carousel::int,
    'after_correct', coalesce((v_totals->>'after_correct')::bigint, 0) + new.after_carousel::int * v_correct
  );
  if v_ms is not null then
    v_bucket := case when v_ms < 6000 then 'fast' when v_ms <= 50000 then 'ideal' else 'slow' end;
    new.analytics_totals := new.analytics_totals || jsonb_build_object(
      v_bucket || '_count', coalesce((v_totals->>(v_bucket || '_count'))::bigint, 0) + 1,
      v_bucket || '_correct', coalesce((v_totals->>(v_bucket || '_correct'))::bigint, 0) + v_correct
    );
  end if;
  return new;
end;
$$;

create or replace function public.apply_papiragram_error_attempt(event public.user_card_interactions)
returns table (logged_delta integer, resolved_delta integer)
language plpgsql set search_path = '' as $$
declare
  existing public.user_error_notebook%rowtype;
  hits smallint;
begin
  logged_delta := 0;
  resolved_delta := 0;
  select * into existing from public.user_error_notebook n
  where n.user_id = event.user_id and n.card_id = event.card_id for update;

  if existing.invalidated_at is not null then
    if event.is_correct is not false then return next; return; end if;
    update public.user_error_notebook set invalidated_at = null, mistakes = 1, consecutive_correct = 0,
      last_error_at = event.answered_at, resolved_at = null, resolution_id = null
    where user_id = event.user_id and card_id = event.card_id;
    logged_delta := 1;
    return next;
    return;
  end if;

  if event.is_correct is false then
    if existing.card_id is null then
      insert into public.user_error_notebook (user_id, card_id, mistakes, consecutive_correct, last_error_at)
      values (event.user_id, event.card_id, 1, 0, event.answered_at);
      logged_delta := 1;
    else
      update public.user_error_notebook n set mistakes = existing.mistakes + 1,
        consecutive_correct = 0, last_error_at = greatest(existing.last_error_at, event.answered_at),
        resolved_at = null, resolution_id = null
      where n.user_id = event.user_id and n.card_id = event.card_id;
      resolved_delta := -(existing.resolved_at is not null)::integer;
    end if;
  elsif event.is_correct is true and existing.card_id is not null and existing.resolved_at is null then
    hits := case when event.answered_at >= existing.last_error_at + interval '24 hours' then 2
      else existing.consecutive_correct + 1 end;
    update public.user_error_notebook n set consecutive_correct = hits,
      resolved_at = case when hits = 2 then event.answered_at end,
      resolution_id = case when hits = 2 then event.id end
    where n.user_id = event.user_id and n.card_id = event.card_id;
    resolved_delta := (hits = 2)::integer;
  end if;
  return next;
end;
$$;
revoke execute on function public.apply_papiragram_error_attempt(public.user_card_interactions) from public, anon, authenticated;


create or replace function public.get_error_notebook(
  p_discipline_id uuid default null, p_priority text default null, p_node_id uuid default null,
  p_resolved boolean default false, p_limit int default 20,
  p_before_at timestamptz default null, p_before_id uuid default null, p_include_cards boolean default false
) returns jsonb language sql stable security invoker set search_path = '' as $$
with account as (
  select p.user_id, p.active_exam_template_id as template_id
  from public.papiragram_profiles p where p.user_id = (select auth.uid()) and p.is_pro
), candidates as (
  select n.card_id, n.mistakes, n.consecutive_correct, n.last_error_at, n.resolved_at,
    case when p_resolved then n.resolved_at else n.last_error_at end as cursor_at,
    f.discipline_id, coalesce(d.name, 'Disciplina') as discipline_name, f.primary_node_id as node_id,
    coalesce(t.name, 'Tópico') as topic_title, coalesce(e.editorial_tier, 'P3') as priority_tier
  from account a join public.user_error_notebook n on n.user_id = a.user_id
  join public.feed_cards f on f.id = n.card_id and f.status = 'aprovado' and f.card_type = 'question'
  left join public.taxonomy_nodes d on d.id = f.discipline_id
  left join public.taxonomy_nodes t on t.id = f.primary_node_id
  left join public.exam_template_nodes e on e.template_id = a.template_id and e.node_id = f.primary_node_id
  where n.invalidated_at is null and (n.resolved_at is not null) = p_resolved
    and (p_node_id is null or f.primary_node_id = p_node_id or p_node_id = any(f.secondary_node_ids))
), filtered as (
  select * from candidates c where (p_discipline_id is null or c.discipline_id = p_discipline_id)
    and (p_priority is null or c.priority_tier = p_priority)
), page_size as (
  select least(50, greatest(1, coalesce(p_limit, 20))) as n
), page as (
  select * from filtered where p_before_at is null or (cursor_at, card_id) < (p_before_at, p_before_id)
  order by cursor_at desc, card_id desc limit (select n + 1 from page_size)
), visible as (
  select * from page order by cursor_at desc, card_id desc limit (select n from page_size)
), rows as (
  select v.*, left(f.content_payload->>'enunciado', 240) as prompt,
    case when p_include_cards then jsonb_build_object('id', f.id, 'status', f.status,
      'card_type', f.card_type, 'discipline_id', f.discipline_id, 'primary_node_id', f.primary_node_id,
      'secondary_node_ids', f.secondary_node_ids, 'difficulty_tier', f.difficulty_tier,
      'concept_key', f.concept_key, 'content_payload', f.content_payload, 'created_at', f.created_at) end as card
  from visible v join public.feed_cards f on f.id = v.card_id
)
select case when not exists (select 1 from account) then jsonb_build_object('success', false, 'code', 'PRO_REQUIRED')
else jsonb_build_object(
  'success', true, 'total', (select count(*) from filtered),
  'items', coalesce((select jsonb_agg(to_jsonb(rows) order by cursor_at desc, card_id desc) from rows), '[]'::jsonb),
  'has_more', (select count(*) from page) > (select n from page_size),
  'disciplines', coalesce((select jsonb_agg(to_jsonb(d) order by d.name) from (
    select distinct discipline_id as id, discipline_name as name from candidates where discipline_id is not null
  ) d), '[]'::jsonb)
) end;
$$;
revoke execute on function public.get_error_notebook(uuid,text,uuid,boolean,int,timestamptz,uuid,boolean) from public, anon;
grant execute on function public.get_error_notebook(uuid,text,uuid,boolean,int,timestamptz,uuid,boolean) to authenticated;


CREATE OR REPLACE FUNCTION public.submit_card_answer(
  p_card_id uuid,
  p_feed_source text,
  p_is_correct boolean,
  p_response_time_ms integer,
  p_selected_option text,
  p_tz text,
  p_client_event_id uuid,
  p_after_carousel boolean,
  p_answered_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_profile RECORD;
  v_card RECORD;
  v_fsrs RECORD;
  v_source TEXT := COALESCE(p_feed_source, 'for_you');
  v_tz TEXT := 'America/Sao_Paulo';
  v_today DATE;
  v_answered_at timestamptz := now();
  v_correct boolean;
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
    is_pro,
    timezone,
    coins,
    total_xp,
    weekly_xp,
    streak_count,
    streak_freeze_count,
    last_activity_date,
    current_combo,
    lives_count,
    lifetime_questions_count,
    trial_questions_limit,
    double_xp_until,
    created_at
  INTO v_profile
  FROM public.papiragram_profiles
  WHERE user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Perfil não encontrado.');
  END IF;

  IF p_client_event_id IS NOT NULL THEN
    SELECT id, is_correct, is_proficiency_counted INTO v_interaction_id, v_correct, v_event.is_proficiency_counted
    FROM public.user_card_interactions
    WHERE user_id = v_user_id
      AND client_event_id = p_client_event_id
    LIMIT 1;

    IF v_interaction_id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'success', true,
        'idempotent_replay', true,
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

  SELECT id, card_type, discipline_id, primary_node_id, content_payload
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

  IF v_source = 'explore' AND NOT COALESCE(v_profile.is_pro, false) THEN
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

  IF v_kind = 'objective' AND NOT COALESCE(v_profile.is_pro, false) THEN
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

        IF NOT COALESCE(v_profile.is_pro, false) THEN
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

  INSERT INTO public.user_card_interactions (
    user_id,
    card_id,
    node_id,
    feed_source,
    is_correct,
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
    streak_count = v_new_streak,
    streak_freeze_count = v_new_freezes,
    last_activity_date = GREATEST(COALESCE(last_activity_date, v_today), v_today),
    lifetime_questions_count = v_new_lifetime
  WHERE user_id = v_user_id;

  RETURN jsonb_build_object(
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
    'trial_completed', (NOT COALESCE(v_profile.is_pro, false) AND v_new_lifetime >= v_trial_limit)
  );
END;
$function$;


revoke execute on function public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid,boolean,timestamptz) from public, anon;
grant execute on function public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid,boolean,timestamptz) to authenticated;

create or replace function public.submit_card_answer(
  p_card_id uuid, p_feed_source text default 'for_you', p_is_correct boolean default null,
  p_response_time_ms integer default null, p_selected_option text default null,
  p_tz text default null, p_client_event_id uuid default null
) returns jsonb language sql security invoker set search_path = '' as $$
  select public.submit_card_answer(p_card_id, p_feed_source, p_is_correct, p_response_time_ms,
    p_selected_option, p_tz, p_client_event_id, false, null);
$$;

create or replace function public.submit_card_answer(
  p_card_id uuid, p_feed_source text, p_is_correct boolean, p_response_time_ms integer,
  p_selected_option text, p_tz text, p_client_event_id uuid, p_after_carousel boolean
) returns jsonb language sql security invoker set search_path = '' as $$
  select public.submit_card_answer(p_card_id, p_feed_source, p_is_correct, p_response_time_ms,
    p_selected_option, p_tz, p_client_event_id, p_after_carousel, null);
$$;
revoke execute on function public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid),
  public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid,boolean) from public, anon;
grant execute on function public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid),
  public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid,boolean) to authenticated;

drop policy if exists "Public insert card reports" on public.card_reports;
create policy "Public insert card reports" on public.card_reports for insert to anon, authenticated
  with check (card_id is not null and char_length(trim(reporter_key)) > 0
    and (user_id is null or user_id = (select auth.uid())) and status = 'aberto'
    and resolved_at is null and resolution_note is null);

-- Preserve the current PostgREST argument names for installed PWA shells.
create or replace function public.get_user_analytics_snapshot(p_template_id uuid, p_days int, p_include_catalog boolean)
returns jsonb language sql stable security invoker set search_path = '' as $$
with recursive account as (
  select auth.uid() as user_id, now() as as_of,
    public.resolve_safe_tz(null, p.timezone) as timezone,
    (now() at time zone public.resolve_safe_tz(null, p.timezone))::date as today,
    coalesce(p_template_id, p.active_exam_template_id) as template_id,
    coalesce(p.streak_count, 0) as streak,
    p.last_activity_date,
    coalesce(p.daily_goal, 15) as goal,
    coalesce(p.total_xp, 0) as xp
  from (select auth.uid() as id) u left join public.papiragram_profiles p on p.user_id = u.id
  where u.id is not null
), totals as (
  select a.*, coalesce(s.analytics_totals, '{}'::jsonb) as totals
  from account a left join lateral (
    select i.analytics_totals from public.user_card_interactions i
    where i.user_id = a.user_id and i.analytics_order is not null
    order by i.analytics_order desc limit 1
  ) s on true
), dates as (
  select a.today - g.n as date, g.n as age,
    coalesce((s.analytics_daily->>'cards')::int, 0) as total_cards,
    coalesce((s.analytics_daily->>'answers')::int, 0) as questions_answered,
    coalesce((s.analytics_daily->>'correct')::int, 0) as questions_correct,
    coalesce((s.analytics_daily->>'time_sum')::bigint, 0) as time_sum,
    coalesce((s.analytics_daily->>'time_count')::int, 0) as time_count
  from account a cross join generate_series(0, greatest(14, least(365, greatest(1, coalesce(p_days, 84)))) - 1) g(n)
  left join lateral (
    select i.analytics_daily from public.user_card_interactions i
    where i.user_id = a.user_id and i.analytics_day = a.today - g.n and i.analytics_order is not null
    order by i.analytics_order desc limit 1
  ) s on true
), weeks as (
  select max(total_cards) filter(where age = 0) as cards_today,
    coalesce(100.0 * sum(questions_correct) filter(where age < 7) /
      nullif(sum(questions_answered) filter(where age < 7), 0), 0) as last_pct,
    coalesce(100.0 * sum(questions_correct) filter(where age between 7 and 13) /
      nullif(sum(questions_answered) filter(where age between 7 and 13), 0), 0) as prev_pct
  from dates
), template as (
  select e.id, e.title from public.exam_templates e join account a on e.id = a.template_id where e.is_active
), tree as (
  select n.id as node_id, n.id as ancestor_id, n.parent_id, n.level, n.name, n.slug,
    etn.editorial_tier, etn.priority_order
  from public.taxonomy_nodes n
  left join public.exam_template_nodes etn
    on etn.node_id = n.id and etn.template_id = (select id from template)
  where n.is_active and (p_include_catalog or etn.node_id is not null or (select id from template) is null)
    and exists (select 1 from public.papiragram_student_topics catalog where catalog.node_id = n.id)
  union all
  select t.node_id, p.id, p.parent_id, p.level, t.name, t.slug, t.editorial_tier, t.priority_order
  from tree t join public.taxonomy_nodes p on p.id = t.parent_id and p.level < t.level and p.is_active
), topic_stats as (
  select t.node_id, t.slug, t.name as title, t.ancestor_id as discipline_id, t.priority_order,
    coalesce(t.editorial_tier, 'P3') as priority_tier, c.catalog_total, c.seen_cards, c.seen_ids, c.n2_n3_catalog,
    coalesce((s.analytics_topic->>'attempts')::bigint, 0) as total_attempts,
    coalesce((s.analytics_topic->>'correct')::bigint, 0) as correct_count,
    coalesce((s.analytics_topic->>'days')::int, 0) as distinct_days,
    coalesce((s.analytics_topic->>'span_days')::int, 0) as span_days,
    coalesce(100.0 * c.seen_cards / nullif(c.catalog_total, 0), 0) as unique_coverage_pct,
    coalesce(100.0 * (s.analytics_topic->>'correct')::bigint / nullif((s.analytics_topic->>'attempts')::bigint, 0), 0) as accuracy_pct,
    (s.analytics_topic->>'last')::timestamptz as last_seen_at,
    s.analytics_topic as state, coalesce(day.valid_count, 0) as daily_valid_count,
    f.node_id is not null as fsrs_exists, f.due_date as fsrs_due_at, a.as_of
  from tree t cross join account a
  left join public.papiragram_topic_progress s on s.user_id = a.user_id and s.node_id = t.node_id
  left join public.papiragram_topic_day day on day.user_id = a.user_id and day.node_id = t.node_id and day.study_date = a.today
  left join public.user_node_fsrs f on f.user_id = a.user_id and f.node_id = t.node_id
  cross join lateral (
    select count(*)::int as catalog_total, count(*) filter(where fc.seen)::int as seen_cards,
      count(*) filter(where fc.difficulty >= 2)::int as n2_n3_catalog,
      coalesce(jsonb_agg(fc.id) filter(where fc.seen), '[]'::jsonb) as seen_ids
    from (
      select card.id, public.papiragram_question_level(card.difficulty_tier::text, card.content_payload) as difficulty,
        exists (select 1 from public.user_card_interactions i where i.user_id = a.user_id
          and i.node_id = t.node_id and i.card_id = card.id and i.is_proficiency_counted and i.invalidated_at is null) as seen
      from public.feed_cards card where card.primary_node_id = t.node_id and card.card_type = 'question'
        and card.status = 'aprovado' and public.papiragram_proficiency_kind(card.card_type::text, card.content_payload) = 'objective'
    ) fc
  ) c
  where t.parent_id is null and c.catalog_total > 0
), topics as (
  select t.*, r.value->>'stage' as proficiency_level,
    (r.value->>'recent_accuracy_pct')::numeric as recent_accuracy_pct,
    (r.value->>'is_at_risk')::boolean as is_at_risk,
    (r.value->>'needs_review')::boolean as needs_review
  from topic_stats t cross join lateral (
    select public.compute_topic_proficiency(t.state, t.catalog_total, t.seen_cards, t.n2_n3_catalog,
      t.priority_tier, t.fsrs_exists, t.fsrs_due_at, t.as_of, null, t.daily_valid_count) as value
  ) r
), topic_json as (
  select t.*, to_jsonb(t) - array['discipline_id', 'priority_order', 'correct_count', 'seen_ids', 'state',
    'as_of', 'fsrs_due_at', 'fsrs_exists'] as payload
  from topics t
), disciplines as (
  select d.sort_order, d.name, jsonb_build_object(
    'id', d.id, 'name', d.name, 'slug', d.slug, 'accent_color', null,
    'total_topics', count(*), 'started_topics', count(*) filter(where t.total_attempts > 0),
    'coverage_pct', 100.0 * count(*) filter(where t.total_attempts > 0) / count(*),
    'accuracy_pct', coalesce(100.0 * sum(t.correct_count) / nullif(sum(t.total_attempts), 0), 0),
    'topics', jsonb_agg(t.payload order by t.priority_order, t.title, t.node_id)
  ) as payload
  from topic_json t join public.taxonomy_nodes d on d.id = t.discipline_id
  group by d.id, d.sort_order, d.name, d.slug
), blind_spots as (
  select t.*, case
    when priority_tier = 'P1' and (is_at_risk or needs_review) then 1
    when priority_tier = 'P1' and proficiency_level in ('novo', 'descoberta') then 2
    when priority_tier = 'P2' and (is_at_risk or needs_review) then 3 end as severity
  from topic_json t
), metrics as (
  select t.*, coalesce((totals->>'answers')::bigint, 0) as answers,
    coalesce((totals->>'correct')::bigint, 0) as correct,
    coalesce((totals->>'after_count')::bigint, 0) as after_count,
    coalesce((totals->>'after_correct')::bigint, 0) as after_correct,
    coalesce((totals->>'logged')::bigint, 0) as logged,
    coalesce((totals->>'resolved')::bigint, 0) as resolved
  from totals t
), rates as (
  select m.*, coalesce(100.0 * after_correct / nullif(after_count, 0), 0) as after_pct,
    coalesce(100.0 * (correct - after_correct) / nullif(answers - after_count, 0), 0) as without_pct
  from metrics m
)
select jsonb_build_object(
  'summary', jsonb_build_object(
    'current_streak', case when last_activity_date >= today - 1 then streak else 0 end,
    'best_streak', greatest(streak, coalesce((totals->>'best_streak')::int, 0)),
    'total_answered', answers, 'total_correct', correct,
    'accuracy_pct', coalesce(round(100.0 * correct / nullif(answers, 0), 1), 0),
    'accuracy_last_7d', round(w.last_pct, 1), 'accuracy_prev_7d', round(w.prev_pct, 1),
    'accuracy_delta_pp', round(w.last_pct - w.prev_pct, 1),
    'avg_response_ms', coalesce(round((totals->>'time_sum')::numeric / nullif((totals->>'time_count')::bigint, 0)), 0),
    'cards_today', w.cards_today, 'daily_goal', goal, 'total_xp', xp,
    'level', case when xp < 750 then 1 + xp / 150 when xp < 4750 then 6 + (xp - 750) / 400
      when xp < 16750 then 16 + (xp - 4750) / 800 else 31 + (xp - 16750) / 1500 end
  ),
  'daily_series', (select jsonb_agg(jsonb_build_object(
    'date', date, 'total_cards', total_cards, 'questions_answered', questions_answered,
    'questions_correct', questions_correct,
    'accuracy_pct', coalesce(round(100.0 * questions_correct / nullif(questions_answered, 0), 1), 0),
    'avg_time_ms', coalesce(round(time_sum::numeric / nullif(time_count, 0)), 0),
    'intensity', case when total_cards = 0 then 0 when total_cards < 10 then 1
      when total_cards < 20 then 2 when total_cards < 30 then 3 else 4 end
  ) order by date) from dates where age < greatest(1, coalesce(p_days, 84))),
  'edital_overview', (select jsonb_build_object(
    'template_id', (select id from template), 'template_title', (select title from template),
    'total_topics', count(*), 'started_topics', count(*) filter(where total_attempts > 0),
    'coverage_pct', coalesce(100.0 * count(*) filter(where total_attempts > 0) / nullif(count(*), 0), 0),
    'overall_accuracy_pct', coalesce(100.0 * sum(correct_count) / nullif(sum(total_attempts), 0), 0),
    'proficiency_counts', jsonb_build_object('novo', count(*) filter(where proficiency_level = 'novo'),
      'descoberta', count(*) filter(where proficiency_level = 'descoberta'),
      'consolidacao', count(*) filter(where proficiency_level = 'consolidacao'),
      'dominado', count(*) filter(where proficiency_level = 'dominado'),
      'perito', count(*) filter(where proficiency_level = 'perito'))
  ) from topics),
  'disciplines', coalesce((select jsonb_agg(payload order by sort_order, name) from disciplines), '[]'::jsonb),
  'blind_spots', coalesce((select jsonb_agg(payload order by severity, priority_order, recent_accuracy_pct, node_id)
    from (select * from blind_spots where severity is not null
      order by severity, priority_order, recent_accuracy_pct, node_id limit 5) b), '[]'::jsonb),
  'retention', jsonb_build_object(
    'error_notebook', jsonb_build_object('total_logged', logged, 'resolved_count', resolved,
      'pending_count', logged - resolved, 'recovery_rate_pct', coalesce(round(100.0 * resolved / nullif(logged, 0), 1), 0)),
    'sandwich_protocol', jsonb_build_object('after_carousel_count', after_count, 'after_carousel_accuracy_pct', round(after_pct, 1),
      'without_carousel_count', answers - after_count, 'without_carousel_accuracy_pct', round(without_pct, 1),
      'lift_pp', round(after_pct - without_pct, 1)),
    'speed_profile', (select jsonb_object_agg(b.band, jsonb_build_object('count', b.n, 'correct', b.c,
      'accuracy_pct', coalesce(round(100.0 * b.c / nullif(b.n, 0), 1), 0)))
      from (select band, coalesce((totals->>(band || '_count'))::bigint, 0) as n,
        coalesce((totals->>(band || '_correct'))::bigint, 0) as c
        from unnest(array['fast', 'ideal', 'slow']) as band) b)
  ),
  'client_context', jsonb_build_object(
    'today', today, 'timezone', timezone, 'time_sum', coalesce((totals->>'time_sum')::bigint, 0),
    'time_count', coalesce((totals->>'time_count')::bigint, 0),
    'today_time_sum', (select time_sum from dates where age = 0),
    'today_time_count', (select time_count from dates where age = 0),
    'after_correct', after_correct,
    'topics', coalesce((select jsonb_object_agg(node_id, coalesce(state, '{}'::jsonb) || jsonb_build_object(
      'seen_ids', seen_ids, 'recent', coalesce(state->'recent', '[]'::jsonb), 'correct', correct_count,
      'fsrs_exists', fsrs_exists, 'fsrs_due_at', fsrs_due_at, 'daily_valid_count', daily_valid_count))
      from topics), '{}'::jsonb)
  )
)
from rates cross join weeks w;
$$;

revoke execute on function public.get_user_analytics_snapshot(uuid, int, boolean) from public, anon;
grant execute on function public.get_user_analytics_snapshot(uuid, int, boolean) to authenticated;

create or replace function public.get_user_analytics_snapshot(p_template_id uuid default null, p_days int default 84)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select public.get_user_analytics_snapshot(p_template_id, p_days, false);
$$;

notify pgrst, 'reload schema';

-- Backfill existing events once. Original interactions remain available for audit.
do $$
declare
  affected record;
begin
  if not exists (select 1 from public.user_card_interactions where study_date is null) then return; end if;

  update public.user_card_interactions i set
    study_date = (i.answered_at at time zone public.resolve_safe_tz(null, p.timezone))::date,
    proficiency_kind = case when i.is_correct is not null
      then public.papiragram_proficiency_kind(f.card_type::text, f.content_payload) end,
    proficiency_difficulty = case when public.papiragram_proficiency_kind(f.card_type::text, f.content_payload) = 'objective'
      then public.papiragram_question_level(f.difficulty_tier::text, f.content_payload) end
  from auth.users u left join public.papiragram_profiles p on p.user_id = u.id, public.feed_cards f
  where i.study_date is null and u.id = i.user_id and f.id = i.card_id;

  update public.user_card_interactions i set invalidated_at = coalesce(i.invalidated_at, now()),
    analytics_card_has_error = null
  from public.feed_cards f
  where i.card_id = f.id and (f.status::text in ('revisao', 'desatualizado', 'arquivado') or exists (
    select 1 from public.card_reports r where r.card_id = f.id and r.status = 'anulado'
      and i.answered_at <= coalesce(r.resolved_at, r.created_at)
  ));

  update public.user_error_notebook n set invalidated_at = now()
  from public.feed_cards f
  where n.card_id = f.id and n.invalidated_at is null and (
    public.papiragram_proficiency_kind(f.card_type::text, f.content_payload) is distinct from 'objective'
    or f.status::text in ('revisao', 'desatualizado', 'arquivado')
    or not exists (select 1 from public.user_card_interactions i
      where i.user_id = n.user_id and i.card_id = n.card_id and i.is_correct = false and i.invalidated_at is null)
  );

  for affected in select distinct user_id, node_id from public.user_card_interactions
    where node_id is not null and (proficiency_kind is not null or analytics_topic is not null)
    order by user_id, node_id
  loop
    perform papiragram_private.replay_topic(affected.user_id, affected.node_id);
  end loop;
  for affected in select distinct user_id from public.user_error_notebook loop
    perform papiragram_private.refresh_notebook_totals(affected.user_id);
  end loop;
end;
$$;

notify pgrst, 'reload schema';

-- Guests still enter the editorial queue. Automatic quarantine counts distinct
-- authenticated students with a recorded answer and never trusts client weights.
create or replace function public.fn_evaluate_card_report_quarantine()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'aberto' or new.user_id is null then return new; end if;
  if (
    select count(distinct r.user_id)
    from public.card_reports r
    where r.card_id = new.card_id and r.status = 'aberto'
      and r.reason in ('gabarito_errado', 'desatualizada', 'enunciado_ambiguo', 'assunto_trocado')
      and exists (select 1 from public.user_card_interactions i
        where i.user_id = r.user_id and i.card_id = r.card_id and i.is_correct is not null and i.invalidated_at is null)
  ) >= 4 then
    update public.feed_cards set status = 'revisao' where id = new.card_id and status = 'aprovado';
  end if;
  return new;
end;
$$;
revoke execute on function public.fn_evaluate_card_report_quarantine() from public, anon, authenticated;
