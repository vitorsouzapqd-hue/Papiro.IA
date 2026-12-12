begin;

-- REST continues to create profiles and edit only presentation/preferences.
revoke insert, update, delete, truncate, trigger on public.papiragram_profiles from public, anon, authenticated;
grant insert (user_id, display_name) on public.papiragram_profiles to authenticated;
grant update (display_name, avatar_url, career_group, is_league_private, equipped_badge, equipped_title, equipped_frame)
  on public.papiragram_profiles to authenticated;
revoke insert, update, delete, truncate, trigger on public.user_daily_stats, public.user_card_interactions from public, anon, authenticated;
revoke insert, update, delete, truncate, trigger on public.user_saved_cards from public, anon, authenticated;

create table papiragram_private.achievement_rules (
  id text primary key,
  event text not null,
  metric text not null,
  target integer not null check (target > 0),
  xp integer not null check (xp > 0)
);

-- Generated from core/papiragram-achievements-catalog.js. Checked by tests/achievements.test.cjs.
insert into papiragram_private.achievement_rules values
  ('cards_1', 'answer', 'cards', 1, 15),
  ('cards_2', 'answer', 'cards', 10, 25),
  ('cards_3', 'answer', 'cards', 25, 40),
  ('cards_4', 'answer', 'cards', 60, 70),
  ('cards_5', 'answer', 'cards', 150, 110),
  ('cards_6', 'answer', 'cards', 350, 175),
  ('cards_7', 'answer', 'cards', 750, 300),
  ('goal_streak_1', 'answer', 'goal_streak', 2, 15),
  ('goal_streak_2', 'answer', 'goal_streak', 3, 25),
  ('goal_streak_3', 'answer', 'goal_streak', 5, 40),
  ('goal_streak_4', 'answer', 'goal_streak', 7, 70),
  ('goal_streak_5', 'answer', 'goal_streak', 14, 110),
  ('goal_streak_6', 'answer', 'goal_streak', 30, 175),
  ('goal_streak_7', 'answer', 'goal_streak', 60, 300),
  ('goal_days_1', 'answer', 'goal_days', 1, 15),
  ('goal_days_2', 'answer', 'goal_days', 4, 25),
  ('goal_days_3', 'answer', 'goal_days', 10, 40),
  ('goal_days_4', 'answer', 'goal_days', 20, 70),
  ('goal_days_5', 'answer', 'goal_days', 35, 110),
  ('goal_days_6', 'answer', 'goal_days', 60, 175),
  ('goal_days_7', 'answer', 'goal_days', 100, 300),
  ('correct_1', 'answer', 'correct', 3, 15),
  ('correct_2', 'answer', 'correct', 10, 25),
  ('correct_3', 'answer', 'correct', 25, 40),
  ('correct_4', 'answer', 'correct', 60, 70),
  ('correct_5', 'answer', 'correct', 120, 110),
  ('correct_6', 'answer', 'correct', 250, 175),
  ('correct_7', 'answer', 'correct', 500, 300),
  ('combo_1', 'answer', 'combo', 3, 15),
  ('combo_2', 'answer', 'combo', 5, 25),
  ('combo_3', 'answer', 'combo', 8, 40),
  ('combo_4', 'answer', 'combo', 12, 70),
  ('combo_5', 'answer', 'combo', 16, 110),
  ('combo_6', 'answer', 'combo', 22, 175),
  ('combo_7', 'answer', 'combo', 30, 300),
  ('n3_1', 'answer', 'n3', 1, 15),
  ('n3_2', 'answer', 'n3', 3, 25),
  ('n3_3', 'answer', 'n3', 8, 40),
  ('n3_4', 'answer', 'n3', 15, 70),
  ('n3_5', 'answer', 'n3', 30, 110),
  ('n3_6', 'answer', 'n3', 60, 175),
  ('n3_7', 'answer', 'n3', 120, 300),
  ('cebraspe_1', 'answer', 'cebraspe', 3, 15),
  ('cebraspe_2', 'answer', 'cebraspe', 10, 25),
  ('cebraspe_3', 'answer', 'cebraspe', 20, 40),
  ('cebraspe_4', 'answer', 'cebraspe', 40, 70),
  ('cebraspe_5', 'answer', 'cebraspe', 80, 110),
  ('cebraspe_6', 'answer', 'cebraspe', 150, 175),
  ('cebraspe_7', 'answer', 'cebraspe', 300, 300),
  ('fgv_1', 'answer', 'fgv', 3, 15),
  ('fgv_2', 'answer', 'fgv', 10, 25),
  ('fgv_3', 'answer', 'fgv', 20, 40),
  ('fgv_4', 'answer', 'fgv', 40, 70),
  ('fgv_5', 'answer', 'fgv', 80, 110),
  ('fgv_6', 'answer', 'fgv', 150, 175),
  ('fgv_7', 'answer', 'fgv', 300, 300),
  ('fcc_1', 'answer', 'fcc', 3, 15),
  ('fcc_2', 'answer', 'fcc', 10, 25),
  ('fcc_3', 'answer', 'fcc', 20, 40),
  ('fcc_4', 'answer', 'fcc', 40, 70),
  ('fcc_5', 'answer', 'fcc', 80, 110),
  ('fcc_6', 'answer', 'fcc', 150, 175),
  ('fcc_7', 'answer', 'fcc', 300, 300),
  ('recover_1', 'answer', 'recover', 1, 15),
  ('recover_2', 'answer', 'recover', 3, 25),
  ('recover_3', 'answer', 'recover', 6, 40),
  ('recover_4', 'answer', 'recover', 12, 70),
  ('recover_5', 'answer', 'recover', 25, 110),
  ('recover_6', 'answer', 'recover', 50, 175),
  ('recover_7', 'answer', 'recover', 100, 300),
  ('theory_1', 'theory', 'theory', 1, 15),
  ('theory_2', 'theory', 'theory', 5, 25),
  ('theory_3', 'theory', 'theory', 12, 40),
  ('theory_4', 'theory', 'theory', 25, 70),
  ('theory_5', 'theory', 'theory', 50, 110),
  ('theory_6', 'theory', 'theory', 100, 175),
  ('theory_7', 'theory', 'theory', 200, 300),
  ('mastered_1', 'answer', 'mastered', 1, 15),
  ('mastered_2', 'answer', 'mastered', 2, 25),
  ('mastered_3', 'answer', 'mastered', 4, 40),
  ('mastered_4', 'answer', 'mastered', 7, 70),
  ('mastered_5', 'answer', 'mastered', 12, 110),
  ('mastered_6', 'answer', 'mastered', 18, 175),
  ('mastered_7', 'answer', 'mastered', 25, 300),
  ('expert_1', 'answer', 'expert', 1, 15),
  ('expert_2', 'answer', 'expert', 2, 25),
  ('expert_3', 'answer', 'expert', 3, 40),
  ('expert_4', 'answer', 'expert', 5, 70),
  ('expert_5', 'answer', 'expert', 8, 110),
  ('expert_6', 'answer', 'expert', 12, 175),
  ('expert_7', 'answer', 'expert', 18, 300),
  ('saved_1', 'save', 'saved', 1, 15),
  ('saved_2', 'save', 'saved', 3, 25),
  ('saved_3', 'save', 'saved', 7, 40),
  ('saved_4', 'save', 'saved', 15, 70),
  ('saved_5', 'save', 'saved', 30, 110),
  ('saved_6', 'save', 'saved', 50, 175),
  ('saved_7', 'save', 'saved', 100, 300),
  ('shared_1', 'share', 'shared', 1, 15),
  ('shared_2', 'share', 'shared', 2, 25),
  ('shared_3', 'share', 'shared', 4, 40),
  ('shared_4', 'share', 'shared', 8, 70),
  ('shared_5', 'share', 'shared', 15, 110),
  ('shared_6', 'share', 'shared', 25, 175),
  ('shared_7', 'share', 'shared', 40, 300),
  ('secret_early', 'answer', 'early', 1, 50),
  ('secret_night', 'answer', 'night', 1, 50),
  ('secret_lunch', 'answer', 'lunch', 1, 50),
  ('secret_early_goal', 'answer', 'early_goal', 1, 80),
  ('secret_late_goal', 'answer', 'late_goal', 1, 50),
  ('secret_friday', 'answer', 'friday', 1, 80),
  ('secret_saturday', 'answer', 'saturday', 1, 50),
  ('secret_sunday', 'answer', 'sunday', 1, 50),
  ('secret_weekend', 'answer', 'weekend', 1, 120),
  ('secret_double_goal', 'answer', 'double_goal', 1, 80),
  ('secret_fifty', 'answer', 'fifty', 1, 120),
  ('secret_comeback', 'answer', 'comeback', 1, 80),
  ('secret_rebound', 'answer', 'rebound', 1, 80),
  ('secret_chaos', 'answer', 'chaos', 1, 80),
  ('secret_same_discipline', 'answer', 'same_discipline', 1, 50),
  ('secret_rancor', 'answer', 'rancor', 1, 80),
  ('secret_fgv_run', 'answer', 'fgv_run', 1, 120),
  ('secret_cebraspe_run', 'answer', 'cebraspe_run', 1, 120),
  ('secret_fcc_run', 'answer', 'fcc_run', 1, 120),
  ('secret_all_boards', 'answer', 'all_boards', 1, 120),
  ('secret_four_disciplines', 'answer', 'four_disciplines', 1, 80),
  ('secret_filter_run', 'answer', 'filter_run', 1, 80),
  ('secret_mix', 'answer', 'mix', 1, 80),
  ('secret_personalize', 'personalize', 'personalize', 1, 50),
  ('secret_progress', 'progress', 'progress', 1, 50),
  ('secret_save_error', 'save', 'save_error', 1, 50),
  ('secret_saved_review', 'answer', 'saved_review', 1, 80),
  ('secret_carousel_next', 'answer', 'carousel_next', 1, 50),
  ('secret_report', 'report', 'report', 1, 120),
  ('secret_share_n3', 'share', 'share_n3', 1, 80);

create table papiragram_private.achievement_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  cards integer not null default 0,
  goal_streak integer not null default 0,
  goal_days integer not null default 0,
  lost_streak boolean not null default false,
  correct integer not null default 0,
  combo integer not null default 0,
  n3 integer not null default 0,
  cebraspe integer not null default 0,
  fgv integer not null default 0,
  fcc integer not null default 0,
  recover integer not null default 0,
  theory integer not null default 0,
  mastered integer not null default 0,
  expert integer not null default 0,
  saved integer not null default 0,
  shared integer not null default 0,
  session_id uuid,
  session_at timestamptz,
  session_context jsonb not null default '{}' check (octet_length(session_context::text) <= 6144),
  progress_context jsonb not null default '{}' check (octet_length(progress_context::text) <= 512)
);
create table papiragram_private.achievement_unique (
  user_id uuid not null references auth.users(id) on delete cascade,
  metric text not null,
  subject_id uuid not null,
  primary key (user_id, metric, subject_id)
);
create table papiragram_private.achievement_day (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  scope text not null check (scope in ('goal','civil')),
  goal smallint,
  count integer not null default 0,
  completed_at timestamptz,
  civil_day date,
  minutes smallint,
  answer_cards uuid[] not null default '{}' check (cardinality(answer_cards) <= 60),
  early_cards uuid[] not null default '{}' check (cardinality(early_cards) <= 5),
  night_cards uuid[] not null default '{}' check (cardinality(night_cards) <= 5),
  lunch_cards uuid[] not null default '{}' check (cardinality(lunch_cards) <= 10),
  friday_cards uuid[] not null default '{}' check (cardinality(friday_cards) <= 10),
  boards smallint not null default 0,
  disciplines uuid[] not null default '{}' check (cardinality(disciplines) <= 4),
  -- Earliest accepted answers only, needed to resolve the true threshold time on delayed replay.
  first_answers jsonb not null default '[]' check (jsonb_array_length(first_answers) <= 30),
  primary key (user_id, scope, day)
);
create index achievement_day_civil_goals on papiragram_private.achievement_day (user_id, civil_day)
  where scope = 'goal' and completed_at is not null;
create table papiragram_private.achievement_unlocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id text not null references papiragram_private.achievement_rules(id),
  unlocked_at timestamptz not null default now(),
  xp integer not null check (xp >= 0),
  historical boolean not null default false,
  primary key (user_id, achievement_id)
);
create table papiragram_private.achievement_control (
  singleton boolean primary key default true check (singleton),
  enabled_at timestamptz
);
insert into papiragram_private.achievement_control default values;

alter table papiragram_private.achievement_rules enable row level security;
alter table papiragram_private.achievement_state enable row level security;
alter table papiragram_private.achievement_unique enable row level security;
alter table papiragram_private.achievement_day enable row level security;
alter table papiragram_private.achievement_unlocks enable row level security;
alter table papiragram_private.achievement_control enable row level security;
revoke all on papiragram_private.achievement_rules, papiragram_private.achievement_state,
  papiragram_private.achievement_unique, papiragram_private.achievement_day,
  papiragram_private.achievement_unlocks, papiragram_private.achievement_control from public, anon, authenticated;

create function papiragram_private.achievement_once(p_user uuid, p_metric text, p_subject uuid)
returns integer language sql set search_path = '' as $$
  with inserted as (
    insert into papiragram_private.achievement_unique values (p_user, p_metric, p_subject)
    on conflict do nothing returning 1
  ) select count(*)::integer from inserted;
$$;

create function papiragram_private.achievement_board(p_payload jsonb, p_tier text)
returns text language sql immutable set search_path = '' as $$
  select case
    when board in ('fgv', 'fundacao getulio vargas', 'fundação getúlio vargas') then 'fgv'
    when board in ('cebraspe', 'cespe', 'cespe/unb', 'cespe cebraspe') then 'cebraspe'
    when board in ('fcc', 'fundacao carlos chagas', 'fundação carlos chagas') then 'fcc'
    when board = '' and p_tier in ('fgv', 'cebraspe') then p_tier
  end
  from (select regexp_replace(lower(trim(coalesce(nullif(trim(p_payload->>'banca'), ''),
    nullif(trim(p_payload->>'exam_board'), ''), nullif(trim(p_payload->>'board'), ''), ''))),
    '^(estilo|padrão|padrao)\s+', '') board) candidate;
$$;

create function papiragram_private.achievement_credit(p_user uuid, p_event text, p_metrics jsonb,
  p_historical boolean default false)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_added jsonb;
  v_xp integer;
  v_total bigint;
begin
  with inserted as (
    insert into papiragram_private.achievement_unlocks (user_id, achievement_id, xp, historical)
      select p_user, r.id, case when p_historical then 0 else r.xp end, p_historical
      from papiragram_private.achievement_rules r
      where (p_event is null or r.event = p_event) and r.target <= (p_metrics->>r.metric)::integer
      on conflict do nothing returning achievement_id, unlocked_at, xp, historical
  )
  select coalesce(jsonb_agg(to_jsonb(i) order by r.metric, r.target), '[]'), coalesce(sum(i.xp), 0)
  into v_added, v_xp from inserted i join papiragram_private.achievement_rules r on r.id = i.achievement_id;

  if v_xp > 0 then
    update public.papiragram_profiles set total_xp = coalesce(total_xp, 0) + v_xp
    where user_id = p_user returning total_xp into v_total;
  else
    select coalesce(total_xp, 0) into v_total from public.papiragram_profiles where user_id = p_user;
  end if;
  return jsonb_build_object('new_achievements', v_added, 'achievement_xp', v_xp, 'total_xp', v_total);
end;
$$;

create function papiragram_private.achievement_metrics(s papiragram_private.achievement_state)
returns jsonb language sql immutable set search_path = '' as $$
  select to_jsonb(s) - array['user_id','lost_streak','session_id','session_at','session_context','progress_context'];
$$;

create function public.get_papiragram_achievements()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise insufficient_privilege; end if;
  return jsonb_build_object(
    'active', exists(select 1 from papiragram_private.achievement_state where user_id = v_user) or exists (
      select 1 from public.papiragram_profiles p, papiragram_private.achievement_control a
      where p.user_id = v_user and p.created_at >= a.enabled_at
    ),
    'metrics', coalesce((select papiragram_private.achievement_metrics(s)
      from papiragram_private.achievement_state s where s.user_id = v_user), '{}'),
    'unlocks', coalesce((select jsonb_agg(to_jsonb(u) - 'user_id' order by u.unlocked_at, u.achievement_id)
      from papiragram_private.achievement_unlocks u where u.user_id = v_user), '[]'),
    'total_xp', (select total_xp from public.papiragram_profiles where user_id = v_user)
  );
end;
$$;


create function papiragram_private.achievement_uuid(p_input text)
returns uuid language sql immutable set search_path = '' as $$
  select case when p_input ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then p_input::uuid end;
$$;

create function papiragram_private.achievement_local(p_at timestamptz, p_tz text)
returns timestamp language plpgsql stable set search_path = '' as $$
begin
  if p_tz is null or length(p_tz) > 80 or p_tz !~ '^(UTC|[A-Za-z_]+(/[A-Za-z0-9_+-]+){1,2})$'
    then return null; end if;
  return p_at at time zone p_tz;
exception when invalid_parameter_value then return null;
end;
$$;

create function papiragram_private.achievement_ready(p_user uuid)
returns boolean language sql set search_path = '' as $$
  with initialized as (
    insert into papiragram_private.achievement_state (user_id)
    select p_user where exists (
      select 1 from public.papiragram_profiles p, papiragram_private.achievement_control a
      where p.user_id = p_user and p.created_at >= a.enabled_at
    ) and not exists (select 1 from papiragram_private.achievement_state where user_id = p_user)
    on conflict do nothing returning 1
  ) select exists (select 1 from initialized) or exists (
    select 1 from papiragram_private.achievement_state where user_id = p_user
  );
$$;

create function papiragram_private.achievement_add_distinct(p_set uuid[], p_value uuid, p_limit integer)
returns uuid[] language sql immutable set search_path = '' as $$
  select case when p_value is not null and cardinality(p_set) < p_limit and not (p_value = any(p_set))
    then array_append(p_set, p_value) else p_set end;
$$;

create function papiragram_private.achievement_daily(p_user uuid, p_card uuid, p_at timestamptz, p_day date,
  p_local timestamp, p_goal integer, p_discipline uuid, p_board text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_civil papiragram_private.achievement_day;
  v_goal papiragram_private.achievement_day;
  v_min integer := extract(hour from p_local)::integer * 60 + extract(minute from p_local)::integer;
  v_weekday integer := extract(isodow from p_local)::integer;
  v_board integer := case p_board when 'cebraspe' then 1 when 'fgv' then 2 when 'fcc' then 4 else 0 end;
  v_first jsonb;
  v_cross jsonb;
  v_new boolean;
  v_result jsonb := '{}';
  v_run integer;
begin
  if p_local is not null then
    insert into papiragram_private.achievement_day as d
      (user_id, day, scope, early_cards, night_cards, lunch_cards, friday_cards, boards, disciplines)
    values (p_user, p_local::date, 'civil',
      case when v_min between 300 and 419 then array[p_card] else '{}' end,
      case when v_min between 0 and 239 then array[p_card] else '{}' end,
      case when v_min between 720 and 839 then array[p_card] else '{}' end,
      case when v_weekday = 5 and v_min >= 1200 then array[p_card] else '{}' end, v_board,
      case when p_discipline is null then '{}'::uuid[] else array[p_discipline] end)
    on conflict (user_id, scope, day) do update set
      early_cards = papiragram_private.achievement_add_distinct(d.early_cards, excluded.early_cards[1], 5),
      night_cards = papiragram_private.achievement_add_distinct(d.night_cards, excluded.night_cards[1], 5),
      lunch_cards = papiragram_private.achievement_add_distinct(d.lunch_cards, excluded.lunch_cards[1], 10),
      friday_cards = papiragram_private.achievement_add_distinct(d.friday_cards, excluded.friday_cards[1], 10),
      boards = d.boards | excluded.boards,
      disciplines = papiragram_private.achievement_add_distinct(d.disciplines, p_discipline, 4)
    returning * into v_civil;
    v_result := jsonb_build_object('early', (cardinality(v_civil.early_cards) >= 5)::int,
      'night', (cardinality(v_civil.night_cards) >= 5)::int,
      'lunch', (cardinality(v_civil.lunch_cards) >= 10)::int, 'friday', (cardinality(v_civil.friday_cards) >= 10)::int,
      'all_boards', (v_civil.boards = 7)::int, 'four_disciplines', (cardinality(v_civil.disciplines) >= 4)::int);
  end if;

  insert into papiragram_private.achievement_day (user_id, day, scope, goal)
    values (p_user, p_day, 'goal', greatest(1, least(coalesce(p_goal, 10), 30))) on conflict do nothing;
  select * into v_goal from papiragram_private.achievement_day where user_id = p_user and scope = 'goal' and day = p_day;
  -- After the first confirmed completion, an older replay cannot change its time or zone.
  if p_card = any(v_goal.answer_cards) or v_goal.count >= 60 then return v_result; end if;
  if v_goal.completed_at is null then
    select jsonb_agg(a order by (a->>0)::timestamptz) into v_first from (
      select a from jsonb_array_elements(v_goal.first_answers ||
        jsonb_build_array(jsonb_build_array(p_at, p_local::date, v_min))) x(a)
      order by (a->>0)::timestamptz limit v_goal.goal
    ) first_answers;
    v_cross := v_first -> (v_goal.goal - 1);
  end if;
  v_new := v_cross is not null;
  update papiragram_private.achievement_day set count = count + 1, answer_cards = array_append(answer_cards, p_card),
    first_answers = case when v_new then '[]' else coalesce(v_first, first_answers) end,
    completed_at = coalesce(completed_at, (v_cross->>0)::timestamptz),
    civil_day = case when v_new then (v_cross->>1)::date else civil_day end,
    minutes = case when v_new then (v_cross->>2)::smallint else minutes end
  where user_id = p_user and scope = 'goal' and day = p_day returning * into v_goal;
  v_result := v_result || jsonb_build_object('double_goal', (v_goal.count >= 2 * v_goal.goal)::int,
    'fifty', (v_goal.count >= 50)::int);
  if v_goal.completed_at is null then return v_result; end if;

  if v_new then
    -- A late day can bridge two runs. Read at most 119 dates, independently of lifetime activity.
    with completed as (
      select day, day - row_number() over (order by day)::integer island
      from papiragram_private.achievement_day where user_id = p_user and scope = 'goal'
      and day between p_day - 59 and p_day + 59 and completed_at is not null
    )
    select least(60, count(*))::int into v_run from completed
    where island = (select island from completed where day = p_day);
    update papiragram_private.achievement_state
    set goal_days = least(100, goal_days + 1), goal_streak = greatest(goal_streak, v_run)
    where user_id = p_user;
    v_result := v_result || jsonb_build_object('comeback', (v_run >= 3 and exists(
      select 1 from papiragram_private.achievement_state where user_id = p_user and lost_streak
    ))::int);
  end if;

  v_weekday := extract(isodow from v_goal.civil_day)::integer;
  return v_result || jsonb_build_object(
    'early_goal', coalesce((v_goal.minutes < 480)::int, 0),
    'late_goal', coalesce((v_goal.minutes >= 1410)::int, 0),
    'saturday', coalesce((v_weekday = 6)::int, 0),
    'sunday', coalesce((v_weekday = 7)::int, 0),
    'weekend', (v_weekday in (6, 7) and exists(
      select 1 from papiragram_private.achievement_day d where d.user_id = p_user
      and d.scope = 'goal' and d.completed_at is not null
      and d.civil_day = v_goal.civil_day + case when v_weekday = 6 then 1 else -1 end
    ))::int);
end;
$$;

create function papiragram_private.achievement_answer(p_event public.user_card_interactions,
  p_card public.feed_cards, p_before_error timestamptz, p_goal int, p_tz text, p_context jsonb, p_already_consumed boolean, p_lost_streak boolean)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_user uuid := p_event.user_id;
  v_state papiragram_private.achievement_state;
  v_local timestamp := case when p_context->>'ignore_clock' is distinct from 'true'
    then papiragram_private.achievement_local(p_event.answered_at, p_tz) end;
  v_session uuid := papiragram_private.achievement_uuid(p_context->>'session');
  v_filter uuid := papiragram_private.achievement_uuid(p_context->>'filter');
  v_ctx jsonb;
  v_seen jsonb;
  v_daily jsonb; v_theory jsonb; v_answer jsonb;
  v_flags jsonb := '{}';
  v_kind text := public.papiragram_proficiency_kind(p_card.card_type::text, p_card.content_payload);
  v_objective boolean := coalesce(v_kind = 'objective', false) and p_event.is_correct is not null;
  v_level int := public.papiragram_question_level(p_card.difficulty_tier::text, p_card.content_payload);
  v_hit boolean := v_objective and p_event.is_correct is true;
  v_board text := case when v_objective then papiragram_private.achievement_board(
    p_card.content_payload, p_card.difficulty_tier::text) end;
  v_counted int := 0;
  v_recovered int := 0;
  v_stage text := p_event.analytics_topic->>'stage';
  v_review boolean := p_event.feed_source = 'explore' and p_context->>'mode' in ('errors','saved','light_review');
  v_run int;
  v_misses int;
  v_board_run int;
  v_subject_run int;
  v_mix int;
  v_card_key text := p_event.card_id::text;
begin
  if p_event.invalidated_at is not null or not papiragram_private.achievement_ready(v_user) then return '{}'; end if;

  select * into v_state from papiragram_private.achievement_state where user_id = v_user;
  if p_lost_streak and not v_state.lost_streak then
    update papiragram_private.achievement_state set lost_streak = true where user_id = v_user;
  end if;
  v_daily := case when p_already_consumed then '{}'::jsonb else
    papiragram_private.achievement_daily(v_user, p_event.card_id, p_event.answered_at, p_event.study_date, v_local,
      p_goal, p_card.discipline_id, case when v_hit then v_board end) end;
  if v_state.cards < 750 then
    v_state.cards := v_state.cards + papiragram_private.achievement_once(v_user, 'cards', p_event.card_id);
  end if;

  if v_hit then
    v_counted := case when v_state.correct < 500 or (v_level = 3 and v_state.n3 < 120) or
      (v_board = 'fgv' and v_state.fgv < 300) or (v_board = 'fcc' and v_state.fcc < 300) or
      (v_board = 'cebraspe' and v_state.cebraspe < 300)
      then papiragram_private.achievement_once(v_user, 'correct', p_event.card_id) else 0 end;
    if p_before_error is not null and v_state.recover < 100 then
      v_recovered := papiragram_private.achievement_once(v_user, 'recover', p_event.card_id);
    end if;
    v_state.correct := least(500, v_state.correct + v_counted);
    v_state.n3 := least(120, v_state.n3 + case when v_level = 3 then v_counted else 0 end);
    v_state.cebraspe := least(300, v_state.cebraspe + case when v_board = 'cebraspe' then v_counted else 0 end);
    v_state.fgv := least(300, v_state.fgv + case when v_board = 'fgv' then v_counted else 0 end);
    v_state.fcc := least(300, v_state.fcc + case when v_board = 'fcc' then v_counted else 0 end);
    v_state.recover := v_state.recover + v_recovered;
    if v_review and p_before_error < p_event.answered_at and
      p_before_error at time zone public.resolve_safe_tz(null, (select timezone from public.papiragram_profiles
        where user_id = v_user)) < p_event.study_date::timestamp then
      v_flags := v_flags || '{"rancor":1}';
    end if;
    if v_review and p_context->>'mode' = 'saved' and exists (
      select 1 from public.user_saved_cards where user_id = v_user and card_id = p_event.card_id
        and saved_at <= p_event.answered_at
    ) then
      perform papiragram_private.achievement_once(v_user, 'saved_review', p_event.card_id)
        where not exists (select 1 from papiragram_private.achievement_unlocks
          where user_id = v_user and achievement_id = 'secret_saved_review');
      v_flags := v_flags || jsonb_build_object('saved_review', (
        select (count(*) >= 5)::int from papiragram_private.achievement_unique
        where user_id = v_user and metric = 'saved_review'
      ));
    end if;
  end if;

  if p_event.is_proficiency_counted and v_stage in ('dominado','perito') and p_event.node_id is not null then
    if v_state.mastered < 25 then
      v_state.mastered := v_state.mastered + papiragram_private.achievement_once(v_user, 'mastered', p_event.node_id);
    end if;
    if v_stage = 'perito' and v_state.expert < 18 then
      v_state.expert := v_state.expert + papiragram_private.achievement_once(v_user, 'expert', p_event.node_id);
    end if;
  end if;

  -- Session proofs are best-effort for offline arrival. A late response cannot overwrite newer context.
  if not p_already_consumed and (v_state.session_at is null or p_event.answered_at >= v_state.session_at) then
    v_ctx := case when v_session is not distinct from v_state.session_id then v_state.session_context else '{}' end;
    v_seen := coalesce(v_ctx->'seen', '[]');
    v_run := coalesce((v_ctx->>'run')::int, 0);
    v_misses := coalesce((v_ctx->>'misses')::int, 0);
    v_board_run := coalesce((v_ctx->>'board_run')::int, 0);
    v_subject_run := case when v_filter is not null and v_filter::text = v_ctx->>'filter'
      and p_card.discipline_id::text = v_ctx->>'subject' then coalesce((v_ctx->>'subject_run')::int, 0)
      when v_filter is not null and p_card.discipline_id is not null then 0 else -1 end;
    v_mix := coalesce((v_ctx->>'mix')::int, 0);
    if v_filter is not null and (v_ctx->>'filter' is distinct from v_filter::text or
      p_card.discipline_id::text is distinct from v_ctx->>'subject') then
      v_ctx := v_ctx - 'subject_seen';
    end if;
    if v_subject_run >= 0 and not coalesce(v_ctx->'subject_seen', '[]') ? v_card_key then
      if v_subject_run < 15 then
        v_ctx := jsonb_set(v_ctx, '{subject_seen}', coalesce(v_ctx->'subject_seen','[]') || to_jsonb(v_card_key));
      end if;
      v_subject_run := least(15, v_subject_run + 1);
    end if;
    if v_session is not null and p_event.feed_source = 'for_you' and p_context->>'mode' = 'mix'
      and v_mix < 15 and not coalesce(v_ctx->'mix_seen', '[]') ? v_card_key then
      v_ctx := jsonb_set(v_ctx, '{mix_seen}', coalesce(v_ctx->'mix_seen','[]') || to_jsonb(v_card_key));
      v_mix := v_mix + 1;
    end if;

    if v_objective then
      if v_hit then
        if not v_seen ? v_card_key then
          if v_run < 30 then v_seen := v_seen || to_jsonb(v_card_key); end if;
          v_run := least(30, v_run + 1);
          v_board_run := case when v_board = v_ctx->>'board' then least(8, v_board_run + 1)
            when v_board is not null then 1 else 0 end;
        elsif v_board is distinct from v_ctx->>'board' then v_board_run := 0;
        end if;
        v_state.combo := greatest(v_state.combo, v_run);
        if v_session is not null then
          v_flags := v_flags || jsonb_build_object(
            'rebound', (v_misses >= 3 and v_run >= 3)::int,
            'chaos', coalesce(((v_ctx->>'hit')::boolean = false and (v_ctx->>'difficulty')::int = 1 and v_level = 3)::int, 0),
            'same_discipline', coalesce(((v_ctx->>'hit')::boolean = false and
              p_card.discipline_id::text = v_ctx->>'objective_subject')::int, 0),
            'carousel_next', coalesce(((v_ctx->>'carousel_at')::timestamptz <= p_event.answered_at)::int, 0)
          );
        end if;
        v_flags := v_flags || jsonb_build_object('fgv_run', (v_board_run >= 5 and v_board = 'fgv')::int,
          'fcc_run', (v_board_run >= 5 and v_board = 'fcc')::int,
          'cebraspe_run', (v_board_run >= 8 and v_board = 'cebraspe')::int);
      else
        if v_run > 0 then v_ctx := v_ctx - 'miss_seen'; v_misses := 0; end if;
        if v_misses < 3 and not coalesce(v_ctx->'miss_seen', '[]') ? v_card_key then
          v_misses := v_misses + 1;
          v_ctx := jsonb_set(v_ctx, '{miss_seen}', coalesce(v_ctx->'miss_seen','[]') || to_jsonb(v_card_key));
        end if;
        v_run := 0; v_seen := '[]'; v_board_run := 0;
      end if;
      v_ctx := (v_ctx - 'carousel_at') || jsonb_build_object('hit', v_hit, 'difficulty', v_level,
        'objective_subject', p_card.discipline_id, 'objective_card', p_event.card_id,
        'objective_at', p_event.answered_at, 'objective_event', p_event.client_event_id, 'board', v_board);
    end if;
    v_state.session_id := v_session;
    v_state.session_at := p_event.answered_at;
    v_state.session_context := v_ctx || jsonb_build_object('seen', v_seen, 'run', v_run, 'misses', v_misses,
      'board_run', v_board_run, 'subject', p_card.discipline_id, 'subject_run', greatest(v_subject_run, 0),
      'filter', v_filter, 'mix', v_mix);
    v_flags := v_flags || jsonb_build_object('filter_run', (v_subject_run >= 15)::int, 'mix', (v_mix >= 15)::int);
  end if;
  update papiragram_private.achievement_state s set
    cards = v_state.cards, correct = v_state.correct, combo = v_state.combo, n3 = v_state.n3,
    cebraspe = v_state.cebraspe, fgv = v_state.fgv, fcc = v_state.fcc, recover = v_state.recover,
    mastered = v_state.mastered, expert = v_state.expert, session_id = v_state.session_id,
    session_at = v_state.session_at, session_context = v_state.session_context
  where s.user_id = v_user returning * into v_state;
  v_answer := papiragram_private.achievement_credit(v_user, 'answer',
    papiragram_private.achievement_metrics(v_state) || v_daily || v_flags);
  if p_card.card_type in ('short_post','photo_post') and p_event.feed_source = 'explore' and
    p_context->>'mode' = 'light_review' and p_context->>'quick' = 'true' then
    if v_state.theory < 200 then
      update papiragram_private.achievement_state set theory = theory +
        papiragram_private.achievement_once(v_user, 'theory', p_card.id)
      where user_id = v_user returning * into v_state;
    end if;
    v_theory := papiragram_private.achievement_credit(v_user, 'theory', papiragram_private.achievement_metrics(v_state));
    v_answer := v_theory || jsonb_build_object(
      'new_achievements', (v_answer->'new_achievements') || (v_theory->'new_achievements'),
      'achievement_xp', (v_answer->>'achievement_xp')::int + (v_theory->>'achievement_xp')::int
    );
  end if;
  return v_answer || jsonb_build_object('achievement_metrics', papiragram_private.achievement_metrics(v_state));
end;
$$;


create function public.record_papiragram_achievement_events(p_events jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_event jsonb;
  v_id uuid;
  v_type text;
  v_card uuid;
  v_session uuid;
  v_at timestamptz;
  v_state papiragram_private.achievement_state;
  v_result jsonb;
  v_added jsonb := '[]';
  v_xp int := 0;
  v_extra jsonb;
  v_previous jsonb;
begin
  if v_user is null then raise insufficient_privilege; end if;
  if jsonb_typeof(p_events) is distinct from 'array' or jsonb_array_length(p_events) > 20
    or octet_length(p_events::text) > 16000 then raise invalid_parameter_value; end if;
  perform 1 from public.papiragram_profiles where user_id = v_user for update;
  if not found or not papiragram_private.achievement_ready(v_user) then
    return jsonb_build_object('success', true, 'new_achievements', '[]'::jsonb);
  end if;
  select * into v_state from papiragram_private.achievement_state where user_id = v_user;
  for v_event in select value from jsonb_array_elements(p_events) loop
    v_id := papiragram_private.achievement_uuid(v_event->>'id');
    v_card := papiragram_private.achievement_uuid(v_event->>'subject');
    v_session := papiragram_private.achievement_uuid(v_event->>'session');
    v_type := v_event->>'type';
    if v_id is null or v_session is null or v_type is null then continue; end if;
    begin
      v_at := (v_event->>'at')::timestamptz;
    exception when data_exception then continue;
    end;
    if v_at is null or v_at < now() - interval '7 days' or v_at > now() + interval '5 minutes' then continue; end if;
    v_extra := '{}';

    if v_type = 'carousel' and exists (
      select 1 from public.feed_cards where id = v_card and status = 'aprovado' and card_type = 'carousel'
    ) then
      -- Store only one accepted carousel fact per card for volume, and one bounded session marker for adjacency.
      if v_state.theory < 200 then
        v_state.theory := v_state.theory + papiragram_private.achievement_once(v_user, 'theory', v_card);
      end if;
      if v_state.session_at is null or v_at > v_state.session_at then
        if v_state.session_id is distinct from v_session then v_state.session_context := '{}'; end if;
        v_state.session_context := v_state.session_context || jsonb_build_object('carousel_at', v_at);
        v_state.session_id := v_session;
        v_state.session_at := v_at;
      end if;
      v_type := 'theory';
    elsif v_type = 'share' and v_event->>'method' in ('native','clipboard') and exists (
      select 1 from public.feed_cards where id = v_card and status = 'aprovado'
    ) then
      if v_state.shared < 40 then
        v_state.shared := v_state.shared + papiragram_private.achievement_once(v_user, 'shared', v_card);
      end if;
      v_previous := v_state.session_context;
      if v_state.session_id = v_session and v_previous->>'objective_card' = v_card::text
        and v_previous->>'objective_event' = v_event->>'answer'
        and (v_previous->>'hit')::boolean and (v_previous->>'difficulty')::integer = 3
        and v_state.session_at = (v_previous->>'objective_at')::timestamptz
        and v_at >= v_state.session_at then
        v_extra := '{"share_n3":1}';
      end if;
    elsif v_type = 'personalize' then
      v_extra := '{"personalize":1}';
    elsif v_type = 'progress' and exists (
      select 1 from public.taxonomy_nodes where id = v_card and parent_id is null
    ) then
      v_previous := v_state.progress_context;
      if v_previous->>'session' is distinct from v_session::text then
        if v_at < (v_previous->>'at')::timestamptz then continue; end if;
        v_previous := jsonb_build_object('session', v_session, 'at', v_at, 'disciplines', '[]'::jsonb);
      end if;
      if jsonb_array_length(v_previous->'disciplines') < 3 and not (v_previous->'disciplines' ? v_card::text) then
        v_previous := jsonb_set(v_previous, '{disciplines}', (v_previous->'disciplines') || to_jsonb(v_card::text));
      end if;
      v_state.progress_context := v_previous;
      v_extra := jsonb_build_object('progress', (jsonb_array_length(v_previous->'disciplines') >= 3)::int);
    else
      continue;
    end if;
    v_result := papiragram_private.achievement_credit(v_user, v_type,
      papiragram_private.achievement_metrics(v_state) || v_extra);
    v_added := v_added || (v_result->'new_achievements');
    v_xp := v_xp + (v_result->>'achievement_xp')::int;
  end loop;
  update papiragram_private.achievement_state set theory = v_state.theory, shared = v_state.shared,
    session_id = v_state.session_id, session_at = v_state.session_at, session_context = v_state.session_context,
    progress_context = v_state.progress_context where user_id = v_user;
  return jsonb_build_object('success', true, 'new_achievements', v_added, 'achievement_xp', v_xp,
    'achievement_metrics', papiragram_private.achievement_metrics(v_state),
    'total_xp', (select total_xp from public.papiragram_profiles where user_id = v_user));
end;
$$;

create function public.set_papiragram_card_saved(p_card_id uuid, p_saved boolean, p_answer_event uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_state papiragram_private.achievement_state;
  v_changed boolean;
  v_extra jsonb := '{}';
begin
  if v_user is null or p_saved is null then raise insufficient_privilege; end if;
  perform 1 from public.papiragram_profiles where user_id = v_user for update;
  if not found then raise insufficient_privilege; end if;
  if not p_saved then
    delete from public.user_saved_cards where user_id = v_user and card_id = p_card_id;
    return '{"success":true,"saved":false}';
  end if;
  if not exists (select 1 from public.feed_cards where id = p_card_id and status = 'aprovado') and not exists (
    select 1 from public.user_saved_cards where user_id = v_user and card_id = p_card_id
  ) then raise insufficient_privilege; end if;
  insert into public.user_saved_cards (user_id, card_id) values (v_user, p_card_id) on conflict do nothing;
  v_changed := found;
  if not v_changed or not papiragram_private.achievement_ready(v_user) then return '{"success":true,"saved":true}'; end if;
  select * into v_state from papiragram_private.achievement_state where user_id = v_user;
  if v_state.saved < 100 then
    update papiragram_private.achievement_state set saved = saved +
      papiragram_private.achievement_once(v_user, 'saved', p_card_id)
    where user_id = v_user returning * into v_state;
  end if;
  if p_answer_event::text = v_state.session_context->>'objective_event' and
    p_card_id::text = v_state.session_context->>'objective_card' and
    v_state.session_at = (v_state.session_context->>'objective_at')::timestamptz and
    (v_state.session_context->>'hit')::boolean = false then
    v_extra := '{"save_error":1}';
  end if;
  return '{"success":true,"saved":true}'::jsonb ||
    papiragram_private.achievement_credit(v_user, 'save', papiragram_private.achievement_metrics(v_state) || v_extra)
    || jsonb_build_object('achievement_metrics', papiragram_private.achievement_metrics(v_state));
end;
$$;

create or replace function public.is_papiragram_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_admin from public.papiragram_profiles p where p.user_id = auth.uid()), false);
$$;

-- A moderator identifies the report. The reporter and reward come only from the locked report row.
-- The reporter's profile is locked before touching a report that may invalidate interactions.
revoke update on public.card_reports from public, anon, authenticated;
create policy achievement_report_author on public.card_reports as restrictive for insert to anon, authenticated
  with check (status = 'aberto' and (user_id is null or user_id = (select auth.uid()))
    and resolved_at is null and resolution_note is null);
create function public.resolve_papiragram_card_report(p_report_id uuid, p_status text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_report public.card_reports;
begin
  if auth.uid() is null or not public.is_papiragram_admin() then raise insufficient_privilege; end if;
  if p_status is null or p_status not in ('corrigido','anulado','improcedente') then raise invalid_parameter_value; end if;
  select * into v_report from public.card_reports where id = p_report_id;
  if not found then return '{"success":false}'; end if;
  if v_report.user_id is not null then
    perform 1 from public.papiragram_profiles where user_id = v_report.user_id for update;
  end if;
  update public.card_reports set status = p_status, resolution_note = nullif(left(trim(p_note), 280), ''), resolved_at = now()
  where id = p_report_id and status not in ('corrigido','anulado','improcedente') returning * into v_report;
  return jsonb_build_object('success', true, 'changed', found);
end;
$$;

create function papiragram_private.achievement_report()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_papiragram_admin() or old.user_id is null
    or new.user_id is distinct from old.user_id then return null; end if;
  perform 1 from public.papiragram_profiles where user_id = old.user_id for update;
  if found and papiragram_private.achievement_ready(old.user_id) then
    perform papiragram_private.achievement_credit(old.user_id, 'report', '{"report":1}');
  end if;
  return null;
end;
$$;
create trigger trg_achievement_report after update of status on public.card_reports for each row
  when (old.status is distinct from new.status and new.status in ('corrigido','anulado'))
  execute function papiragram_private.achievement_report();


-- Run after the schema is installed, in small transactions. The profile lock is also the
-- answer/save/report lock, so the switch from historical to live happens once per account.
create function papiragram_private.backfill_achievements(p_limit integer default 25)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_control papiragram_private.achievement_control;
  v_user uuid;
  v_state papiragram_private.achievement_state;
  v_count int := 0;
begin
  select * into v_control from papiragram_private.achievement_control for update;
  for v_user in select user_id from public.papiragram_profiles
    where created_at < v_control.enabled_at and not exists (
      select 1 from papiragram_private.achievement_state s where s.user_id = papiragram_profiles.user_id
    )
    order by user_id limit greatest(1, least(coalesce(p_limit, 25), 100))
  loop
    perform 1 from public.papiragram_profiles where user_id = v_user for update;
    if not found then continue; end if;
    insert into papiragram_private.achievement_state (user_id) values (v_user) on conflict do nothing;
    if found then
      insert into papiragram_private.achievement_unique
      with evidence as materialized (
        select i.card_id, i.answered_at, i.is_correct,
          public.papiragram_proficiency_kind(c.card_type::text, c.content_payload) = 'objective' objective
        from public.user_card_interactions i join public.feed_cards c on c.id = i.card_id
        where i.user_id = v_user and i.invalidated_at is null
      )
      select v_user, 'cards', card_id from evidence group by card_id
      union all
      select v_user, 'correct', card_id from evidence where objective and is_correct group by card_id
      union all
      select v_user, 'recover', card_id from evidence where objective group by card_id
        having min(answered_at) filter (where not is_correct) < max(answered_at) filter (where is_correct)
      union all
      select v_user, 'saved', card_id from public.user_saved_cards where user_id = v_user
      union all
      select v_user, 'mastered', node_id from public.papiragram_topic_progress where user_id = v_user
        and analytics_topic->>'stage' in ('dominado','perito')
      union all
      select v_user, 'expert', node_id from public.papiragram_topic_progress where user_id = v_user
        and analytics_topic->>'stage' = 'perito';

      update papiragram_private.achievement_state s set
        cards = least(750, evidence.cards), correct = least(500, evidence.correct), n3 = least(120, evidence.n3),
        cebraspe = least(300, evidence.cebraspe), fgv = least(300, evidence.fgv), fcc = least(300, evidence.fcc),
        recover = least(100, evidence.recover), saved = least(100, evidence.saved),
        mastered = least(25, evidence.mastered), expert = least(18, evidence.expert)
      from (
        select count(*) filter (where u.metric = 'cards') cards,
          count(*) filter (where u.metric = 'correct') correct,
          count(*) filter (where u.metric = 'correct' and public.papiragram_question_level(c.difficulty_tier::text, c.content_payload) = 3) n3,
          count(*) filter (where papiragram_private.achievement_board(c.content_payload, c.difficulty_tier::text) = 'cebraspe') cebraspe,
          count(*) filter (where papiragram_private.achievement_board(c.content_payload, c.difficulty_tier::text) = 'fgv') fgv,
          count(*) filter (where papiragram_private.achievement_board(c.content_payload, c.difficulty_tier::text) = 'fcc') fcc,
          count(*) filter (where u.metric = 'recover') recover, count(*) filter (where u.metric = 'saved') saved,
          count(*) filter (where u.metric = 'mastered') mastered, count(*) filter (where u.metric = 'expert') expert
        from papiragram_private.achievement_unique u left join public.feed_cards c
          on c.id = u.subject_id and u.metric = 'correct' where u.user_id = v_user
      ) evidence where s.user_id = v_user returning s.* into v_state;

      -- Historical answers lack the device zone, filter and session. Only reconstruct
      -- the record across consecutive objective attempts, deduplicating within each run.
      with ordered as (
        select i.card_id, i.is_correct, i.study_date, count(*) filter (where not i.is_correct) over (
          partition by i.study_date order by i.answered_at, i.id
        ) as run
        from public.user_card_interactions i join public.feed_cards c on c.id = i.card_id
        where i.user_id = v_user and i.invalidated_at is null and i.is_correct is not null
          and public.papiragram_proficiency_kind(c.card_type::text, c.content_payload) = 'objective'
      ), runs as (
        select count(distinct card_id) n from ordered where is_correct group by study_date, run
      )
      update papiragram_private.achievement_state set combo = least(30, coalesce((select max(n) from runs), 0))
      where user_id = v_user returning * into v_state;

      perform papiragram_private.achievement_credit(v_user, null, papiragram_private.achievement_metrics(v_state)
        || jsonb_build_object('report', exists (select 1 from public.card_reports where user_id = v_user
          and status in ('corrigido','anulado'))::int), true);
    end if;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- The ninth-argument entry point keeps all existing callers working. The additional
-- overload carries declared context only. Option validation stays in the canonical RPC.
CREATE OR REPLACE FUNCTION public.submit_card_answer(p_card_id uuid, p_feed_source text, p_is_correct boolean, p_response_time_ms integer, p_selected_option text, p_tz text, p_client_event_id uuid, p_after_carousel boolean, p_answered_at timestamp with time zone)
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

  v_achievement_result := papiragram_private.achievement_answer(v_event, v_card, v_prior_error,
    v_profile.daily_goal, p_tz, v_context, v_already_consumed,
    v_today > v_profile.last_activity_date + 1 and v_profile.streak_count > 0 and not v_freeze_used);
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
  ) || v_achievement_result;
END;
$function$;

create function public.submit_card_answer(p_card_id uuid, p_feed_source text, p_is_correct boolean,
  p_response_time_ms integer, p_selected_option text, p_tz text, p_client_event_id uuid,
  p_after_carousel boolean, p_answered_at timestamptz, p_achievement_context jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare v_result jsonb;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  if jsonb_typeof(p_achievement_context) is distinct from 'object'
    or octet_length(p_achievement_context::text) > 512 then raise invalid_parameter_value; end if;
  perform set_config('app.papiragram_achievement_context', p_achievement_context::text, true);
  v_result := public.submit_card_answer(p_card_id, p_feed_source, p_is_correct, p_response_time_ms,
    p_selected_option, p_tz, p_client_event_id, p_after_carousel, p_answered_at);
  perform set_config('app.papiragram_achievement_context', '', true);
  return v_result;
end;
$$;

revoke execute on function papiragram_private.achievement_once(uuid,text,uuid),
  papiragram_private.achievement_board(jsonb,text), papiragram_private.achievement_credit(uuid,text,jsonb,boolean),
  papiragram_private.achievement_metrics(papiragram_private.achievement_state),
  papiragram_private.achievement_uuid(text), papiragram_private.achievement_local(timestamptz,text),
  papiragram_private.achievement_ready(uuid), papiragram_private.achievement_add_distinct(uuid[],uuid,integer),
  papiragram_private.achievement_daily(uuid,uuid,timestamptz,date,timestamp,integer,uuid,text),
  papiragram_private.achievement_answer(public.user_card_interactions,public.feed_cards,timestamptz,int,text,jsonb,boolean,boolean),
  papiragram_private.achievement_report(), papiragram_private.backfill_achievements(integer)
  from public, anon, authenticated;
revoke execute on function public.get_papiragram_achievements(), public.record_papiragram_achievement_events(jsonb),
  public.set_papiragram_card_saved(uuid,boolean,uuid), public.resolve_papiragram_card_report(uuid,text,text),
  public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid,boolean,timestamptz,jsonb) from public, anon, authenticated;
grant execute on function public.get_papiragram_achievements(), public.record_papiragram_achievement_events(jsonb),
  public.set_papiragram_card_saved(uuid,boolean,uuid), public.resolve_papiragram_card_report(uuid,text,text),
  public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid,boolean,timestamptz,jsonb) to authenticated;

update papiragram_private.achievement_control set enabled_at = clock_timestamp();
commit;
