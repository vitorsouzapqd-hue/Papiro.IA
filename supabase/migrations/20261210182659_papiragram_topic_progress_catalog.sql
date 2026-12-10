create or replace function public.get_user_analytics_snapshot(p_template_id uuid, p_days int, p_include_catalog boolean)
returns jsonb language sql stable security invoker set search_path = '' as $$
with recursive account as (
  select auth.uid() as user_id, now() as as_of,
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
  where n.is_active and case when p_include_catalog then n.level > 1 and not exists (
    select 1 from public.taxonomy_nodes child where child.parent_id = n.id and child.is_active
  ) else etn.node_id is not null end
  union all
  select t.node_id, p.id, p.parent_id, p.level, t.name, t.slug, t.editorial_tier, t.priority_order
  from tree t join public.taxonomy_nodes p on p.id = t.parent_id and p.level < t.level and p.is_active
), topic_stats as (
  select t.node_id, t.slug, t.name as title, t.ancestor_id as discipline_id, t.priority_order,
    coalesce(t.editorial_tier, 'P3') as priority_tier, c.catalog_total, c.seen_cards, c.seen_ids,
    coalesce((s.v->>'attempts')::bigint, 0) as total_attempts,
    coalesce((s.v->>'correct')::bigint, 0) as correct_count,
    coalesce((s.v->>'days')::int, 0) as distinct_days,
    coalesce(((s.v->>'last')::timestamptz at time zone 'UTC')::date -
      ((s.v->>'first')::timestamptz at time zone 'UTC')::date, 0) as span_days,
    coalesce(100.0 * c.seen_cards / nullif(c.catalog_total, 0), 0) as unique_coverage_pct,
    coalesce(r.accuracy, 0) as recent_accuracy_pct,
    coalesce(100.0 * (s.v->>'correct')::bigint / nullif((s.v->>'attempts')::bigint, 0), 0) as accuracy_pct,
    (s.v->>'last')::timestamptz as last_seen_at, s.v->'recent' as recent, a.as_of
  from tree t cross join account a
  left join lateral (
    select i.analytics_topic as v from public.user_card_interactions i
    where i.user_id = a.user_id and i.node_id = t.node_id and i.analytics_topic is not null
    order by i.analytics_order desc limit 1
  ) s on true
  cross join lateral (
    select count(*) as catalog_total, count(*) filter(where f.seen) as seen_cards,
      coalesce(jsonb_agg(f.id) filter(where f.seen), '[]'::jsonb) as seen_ids
    from (
      select fc.id, exists (select 1 from public.user_card_interactions i where i.user_id = a.user_id
        and i.card_id = fc.id and i.analytics_card_has_error is not null) as seen
      from public.feed_cards fc where fc.primary_node_id = t.node_id and fc.card_type = 'question' and fc.status = 'aprovado'
    ) f
  ) c
  cross join lateral (
    select 100.0 * count(*) filter(where (r.value->>'correct')::boolean) / nullif(count(*), 0) as accuracy
    from jsonb_array_elements(s.v->'recent') r
  ) r
  where t.parent_id is null
), ranked as (
  select t.*, case
    when total_attempts >= 25 and distinct_days >= 5 and span_days >= 14
      and unique_coverage_pct >= 80 and recent_accuracy_pct >= 85 then 'perito'
    when total_attempts >= 15 and distinct_days >= 3 and unique_coverage_pct >= 75
      and recent_accuracy_pct >= 80 then 'dominado'
    when total_attempts >= 8 and distinct_days >= 2 then 'consolidacao'
    when total_attempts >= 1 then 'descoberta' else 'novo' end as proficiency_level
  from topic_stats t
), topics as (
  select r.*, total_attempts >= 5 and recent_accuracy_pct < 65 as is_at_risk,
    coalesce(proficiency_level in ('dominado', 'perito') and as_of - last_seen_at >
      make_interval(days => case priority_tier when 'P1' then 14 when 'P2' then 21 else 30 end), false) as needs_review
  from ranked r
), topic_json as (
  select t.*, to_jsonb(t) - array['discipline_id', 'priority_order', 'correct_count', 'seen_ids', 'recent', 'as_of'] as payload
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
    'today', today, 'time_sum', coalesce((totals->>'time_sum')::bigint, 0),
    'time_count', coalesce((totals->>'time_count')::bigint, 0),
    'today_time_sum', (select time_sum from dates where age = 0),
    'today_time_count', (select time_count from dates where age = 0),
    'after_correct', after_correct,
    'topics', coalesce((select jsonb_object_agg(node_id, jsonb_build_object('seen_ids', seen_ids,
      'recent', coalesce(recent, '[]'::jsonb), 'correct', correct_count)) from topics), '{}'::jsonb)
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
