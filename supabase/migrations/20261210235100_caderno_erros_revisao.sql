begin;

create table if not exists public.user_error_notebook (
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id uuid not null,
  mistakes integer not null check (mistakes >= 1),
  consecutive_correct smallint not null check (consecutive_correct between 0 and 2),
  last_error_at timestamptz not null,
  resolved_at timestamptz,
  resolution_id uuid,
  primary key (user_id, card_id),
  check ((consecutive_correct = 2) = (resolved_at is not null))
);

alter table public.user_error_notebook enable row level security;
drop policy if exists "Users read their own notebook" on public.user_error_notebook;
create policy "Users read their own notebook" on public.user_error_notebook
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.user_error_notebook from public, anon, authenticated;
grant select on public.user_error_notebook to authenticated;

create index if not exists idx_error_notebook_pending on public.user_error_notebook
  (user_id, last_error_at desc, card_id desc) where resolved_at is null;
create index if not exists idx_error_notebook_resolved on public.user_error_notebook
  (user_id, resolved_at desc, card_id desc) where resolved_at is not null;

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

create or replace function public.sync_papiragram_error_notebook()
returns trigger language plpgsql set search_path = '' as $$
declare
  prior jsonb;
  delta record;
begin
  if new.analytics_card_has_error is null then return new; end if;
  select i.analytics_totals into prior from public.user_card_interactions i
  where i.user_id = new.user_id and i.analytics_order is not null and i.analytics_order < new.analytics_order
  order by i.analytics_order desc limit 1;

  if new.analytics_card_has_error and current_user not in ('anon', 'authenticated') then
    select * into delta from public.apply_papiragram_error_attempt(new);
  else
    select 0 as logged_delta, 0 as resolved_delta into delta;
  end if;

  update public.user_card_interactions i set analytics_totals = new.analytics_totals || jsonb_build_object(
    'logged', coalesce((prior->>'logged')::bigint, 0) + delta.logged_delta,
    'resolved', coalesce((prior->>'resolved')::bigint, 0) + delta.resolved_delta
  ) where i.id = new.id;
  return new;
end;
$$;
revoke execute on function public.sync_papiragram_error_notebook() from public, anon, authenticated;

-- Bootstrap under the same interaction-write lock that protects trigger installation.
lock table public.user_card_interactions in share row exclusive mode;
do $$
declare event public.user_card_interactions%rowtype;
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.user_card_interactions'::regclass
    and tgname = 'trg_sync_papiragram_error_notebook') then
    for event in select i.* from public.user_card_interactions i
      where i.analytics_card_has_error
      order by i.user_id, i.answered_at, i.analytics_order
    loop
      perform public.apply_papiragram_error_attempt(event);
    end loop;

    with counts as (
      select n.user_id, count(*) as logged, count(*) filter (where n.resolved_at is not null) as resolved
      from public.user_error_notebook n group by n.user_id
    )
    update public.user_card_interactions i set analytics_totals = i.analytics_totals ||
      jsonb_build_object('logged', c.logged, 'resolved', c.resolved)
    from counts c cross join lateral (
      select a.id from public.user_card_interactions a
      where a.user_id = c.user_id and a.analytics_order is not null
      order by a.analytics_order desc limit 1
    ) latest where i.id = latest.id;
  end if;
end;
$$;

create or replace trigger trg_sync_papiragram_error_notebook after insert on public.user_card_interactions
for each row execute function public.sync_papiragram_error_notebook();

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
  where (n.resolved_at is not null) = p_resolved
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

-- Return the authoritative notebook progress together with the accepted answer.
create or replace function public.submit_card_answer(
  p_card_id uuid, p_feed_source text, p_is_correct boolean, p_response_time_ms integer,
  p_selected_option text, p_tz text, p_client_event_id uuid, p_after_carousel boolean
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_result jsonb;
  v_totals jsonb;
  v_notebook public.user_error_notebook%rowtype;
  v_logged bigint;
  v_resolved bigint;
  v_event_id uuid;
begin
  perform set_config('papiragram.after_carousel_card',
    case when p_after_carousel then p_card_id::text else '' end, true);
  v_result := public.submit_card_answer(p_card_id, p_feed_source, p_is_correct, p_response_time_ms,
    p_selected_option, p_tz, p_client_event_id);
  perform set_config('papiragram.after_carousel_card', '', true);

  if not coalesce((v_result->>'success')::boolean, false) or p_is_correct is null then return v_result; end if;
  v_event_id := (v_result->>'interaction_id')::uuid;
  select n.* into v_notebook from public.user_error_notebook n
    where n.user_id = (select auth.uid()) and n.card_id = p_card_id;
  if v_notebook.card_id is null then return v_result; end if;

  select i.analytics_totals into v_totals from public.user_card_interactions i
  where i.user_id = (select auth.uid()) and i.analytics_order is not null
  order by i.analytics_order desc limit 1;
  v_logged := coalesce((v_totals->>'logged')::bigint, 0);
  v_resolved := coalesce((v_totals->>'resolved')::bigint, 0);
  return v_result || jsonb_build_object(
    'error_entry', jsonb_build_object('card_id', p_card_id, 'mistakes', v_notebook.mistakes,
      'consecutive_correct', v_notebook.consecutive_correct, 'resolved_at', v_notebook.resolved_at),
    'error_recovered', coalesce(v_notebook.resolution_id = v_event_id, false)
      and not coalesce((v_result->>'idempotent_replay')::boolean, false),
    'error_notebook', jsonb_build_object('total_logged', v_logged, 'resolved_count', v_resolved,
      'pending_count', v_logged - v_resolved,
      'recovery_rate_pct', coalesce(round(100.0 * v_resolved / nullif(v_logged, 0), 1), 0))
  );
end;
$$;

notify pgrst, 'reload schema';
commit;
