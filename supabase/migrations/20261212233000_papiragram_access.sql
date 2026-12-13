begin;

create table papiragram_private.access_policy (
  singleton boolean primary key default true check (singleton),
  enforce_freemium boolean not null default false,
  quota_types text[] not null default array['question','flashcard','poll','carousel','short_post','photo_post'],
  onboarding_since timestamptz not null default clock_timestamp(),
  check (not enforce_freemium or coalesce(cardinality(quota_types), 0) > 0),
  check (quota_types <@ array['question','flashcard','poll','carousel','short_post','photo_post'])
);
insert into papiragram_private.access_policy default values;

-- Each purchased period is separate, so reversing it cannot revoke a later one.
create table papiragram_private.user_subscriptions (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('legacy','asaas')),
  period_key text not null,
  plan text not null default 'pro' check (plan = 'pro'),
  billing_cycle text check (billing_cycle in ('monthly','annual')),
  status text not null check (status in ('active','past_due','canceled','reversed')),
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  grace_until timestamptz,
  provider_customer_id text,
  primary key (provider, period_key),
  check (current_period_end > current_period_start)
);
create index user_subscriptions_account_period
  on papiragram_private.user_subscriptions (user_id, current_period_end desc);

insert into papiragram_private.user_subscriptions
  (user_id, provider, period_key, status, current_period_start, current_period_end)
select user_id, 'legacy', user_id::text, 'active', '-infinity', 'infinity'
from public.papiragram_profiles where is_pro;

create table papiragram_private.daily_card_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_day date not null,
  card_id uuid not null,
  primary key (user_id, usage_day, card_id)
);

create table papiragram_private.answer_receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  client_event_id uuid not null,
  result jsonb not null,
  primary key (user_id, client_event_id)
);

create table papiragram_private.onboarding_completion (
  user_id uuid primary key references auth.users(id) on delete cascade,
  skipped boolean not null,
  boards text[] not null,
  completed_at timestamptz not null default now(),
  confirmed_cards smallint not null default 0 check (confirmed_cards between 0 and 3)
);

alter table papiragram_private.access_policy enable row level security;
alter table papiragram_private.user_subscriptions enable row level security;
alter table papiragram_private.daily_card_usage enable row level security;
alter table papiragram_private.answer_receipts enable row level security;
alter table papiragram_private.onboarding_completion enable row level security;
revoke all on papiragram_private.access_policy, papiragram_private.user_subscriptions,
  papiragram_private.daily_card_usage, papiragram_private.answer_receipts,
  papiragram_private.onboarding_completion from public, anon, authenticated, service_role;

create function papiragram_private.is_pro(p_user uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from papiragram_private.user_subscriptions
    where user_id = p_user and current_period_start <= statement_timestamp()
      and case status
        when 'active' then coalesce(grace_until,current_period_end) > statement_timestamp()
        when 'canceled' then current_period_end > statement_timestamp()
        when 'past_due' then grace_until > statement_timestamp()
        else false
      end
  );
$$;

create function papiragram_private.freemium_enabled()
returns boolean language sql stable set search_path = '' as $$
  select enforce_freemium from papiragram_private.access_policy where singleton;
$$;

create function papiragram_private.sao_paulo_day(p_time timestamptz)
returns date language sql immutable set search_path = '' as $$
  select (p_time at time zone 'America/Sao_Paulo')::date;
$$;

create function public.get_papiragram_access()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_day date := papiragram_private.sao_paulo_day(statement_timestamp());
  v_policy papiragram_private.access_policy;
  v_pro boolean;
  v_setup papiragram_private.onboarding_completion;
begin
  if v_user is null then raise insufficient_privilege; end if;
  select * into strict v_policy from papiragram_private.access_policy where singleton;
  select * into v_setup from papiragram_private.onboarding_completion where user_id = v_user;
  v_pro := papiragram_private.is_pro(v_user);
  return jsonb_build_object(
    'plan', case when v_pro then 'pro' else 'free' end,
    'freemium', v_policy.enforce_freemium,
    'usage_day', v_day,
    'quota_types', coalesce(v_policy.quota_types, '{}'::text[]),
    'remaining', case when not v_pro and v_policy.enforce_freemium then 15 - (
      select count(*) from papiragram_private.daily_card_usage where user_id = v_user and usage_day = v_day
    ) end,
    'counted_ids', case when not v_pro and v_policy.enforce_freemium then coalesce((
      select jsonb_agg(card_id) from papiragram_private.daily_card_usage where user_id = v_user and usage_day = v_day
    ), '[]'::jsonb) end,
    'saved_count', (select count(*) from public.user_saved_cards where user_id = v_user),
    'onboarding_required', v_setup.user_id is null and exists (
      select 1 from auth.users where id = v_user and created_at >= v_policy.onboarding_since
    ),
    'onboarding_completed', v_setup.user_id is not null,
    'active_exam_template_id', (select active_exam_template_id from public.papiragram_profiles where user_id = v_user),
    'confirmed_cards', coalesce(v_setup.confirmed_cards, 0),
    'boards', coalesce(v_setup.boards, '{}'::text[])
  );
end;
$$;

-- The same account lock is held by the answer and save engines.
create function papiragram_private.consume_card(
  p_user uuid, p_card uuid, p_type text, p_source text, p_day date
) returns jsonb language plpgsql set search_path = '' as $$
declare
  v_policy papiragram_private.access_policy;
  v_remaining integer;
begin
  select * into strict v_policy from papiragram_private.access_policy where singleton;
  if not v_policy.enforce_freemium or papiragram_private.is_pro(p_user)
    or not coalesce(p_type = any(v_policy.quota_types), false)
    or p_source = 'weekend_challenge' then return '{}'; end if;
  select 15 - count(*) into v_remaining from papiragram_private.daily_card_usage
    where user_id = p_user and usage_day = p_day;
  if exists (select 1 from papiragram_private.daily_card_usage
    where user_id = p_user and usage_day = p_day and card_id = p_card) then
    return jsonb_build_object('daily_remaining', v_remaining, 'usage_day', p_day, 'counted_card', p_card);
  end if;
  if v_remaining <= 0 then
    return jsonb_build_object('success', false, 'code', 'DAILY_LIMIT_REACHED',
      'daily_remaining', 0, 'usage_day', p_day);
  end if;
  insert into papiragram_private.daily_card_usage (user_id, usage_day, card_id)
    values (p_user, p_day, p_card);
  return jsonb_build_object('daily_remaining', v_remaining - 1, 'usage_day', p_day, 'counted_card', p_card);
end;
$$;

revoke insert, update, delete, truncate on public.user_saved_cards from public, anon, authenticated;
revoke insert (is_pro), update (is_pro) on public.papiragram_profiles from public, anon, authenticated;
revoke execute on function papiragram_private.is_pro(uuid), papiragram_private.freemium_enabled(),
  papiragram_private.sao_paulo_day(timestamptz), papiragram_private.consume_card(uuid,uuid,text,text,date)
  from public, anon, authenticated, service_role;
revoke execute on function public.get_papiragram_access() from public, anon, authenticated, service_role;
grant execute on function public.get_papiragram_access() to authenticated;

commit;
