begin;

create table papiragram_private.analytics_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_name text not null check (event_name in (
    'signup_completed','onboarding_completed','card_answered','daily_limit_reached',
    'paywall_viewed','paywall_plan_selected','checkout_started','checkout_completed',
    'pwa_install_prompt_shown','pwa_installed','share_card_generated','share_card_shared'
  )),
  event_key text not null,
  occurred_at timestamptz not null default clock_timestamp(),
  plan text not null check (plan in ('free','pro')),
  properties jsonb not null default '{}',
  unique (user_id, event_name, event_key),
  check (octet_length(properties::text) <= 300)
);
create index analytics_events_name_time on papiragram_private.analytics_events (event_name, occurred_at);
alter table papiragram_private.analytics_events enable row level security;
revoke all on papiragram_private.analytics_events from public, anon, authenticated, service_role;
revoke all on sequence papiragram_private.analytics_events_id_seq from public, anon, authenticated, service_role;

create function papiragram_private.record_funnel(
  p_user uuid, p_name text, p_key text, p_properties jsonb, p_at timestamptz default clock_timestamp()
) returns void language sql set search_path = '' as $$
  insert into papiragram_private.analytics_events (user_id,event_name,event_key,properties,occurred_at,plan)
  values (p_user,p_name,p_key,p_properties,p_at,case when papiragram_private.is_pro(p_user) then 'pro' else 'free' end)
  on conflict (user_id,event_name,event_key) do nothing;
$$;

create function public.record_papiragram_funnel(p_name text, p_key uuid, p_properties jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_trigger text := p_properties->>'trigger';
  v_cycle text := p_properties->>'cycle';
  v_method text := p_properties->>'method';
  v_view text := p_properties->>'view';
  v_properties jsonb;
begin
  if v_user is null then raise insufficient_privilege; end if;
  if p_key is null or jsonb_typeof(p_properties) <> 'object'
    or octet_length(p_properties::text) > 300 then return false; end if;

  case p_name
    when 'paywall_viewed', 'paywall_plan_selected' then
      if v_trigger is null or v_trigger not in ('daily_limit','filter','virada_de_chave','caderno_cirurgico','settings')
        or v_view is null or v_view !~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then return false; end if;
      v_properties := jsonb_build_object('trigger',v_trigger,'view',v_view);
      if p_name = 'paywall_viewed' then
        if p_key::text <> v_view then return false; end if;
      else
        if v_cycle is null or v_cycle not in ('monthly','annual') then return false; end if;
        v_properties := v_properties || jsonb_build_object('cycle',v_cycle);
      end if;
    when 'pwa_install_prompt_shown' then
      if v_method is null or v_method not in ('native','ios') then return false; end if;
      v_properties := jsonb_build_object('method',v_method);
    when 'pwa_installed', 'share_card_generated', 'share_card_shared' then
      v_properties := '{}';
    else return false;
  end case;

  if (select count(*) from (
    select 1 from papiragram_private.analytics_events
    where user_id = v_user and event_name = p_name and occurred_at > now() - interval '1 minute' limit 30
  ) hits) >= 30 then return false; end if;
  perform papiragram_private.record_funnel(v_user,p_name,p_key::text,v_properties);
  return true;
end;
$$;

create function papiragram_private.funnel_on_signup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null then
    if tg_op = 'INSERT' or old.email_confirmed_at is null then
      perform papiragram_private.record_funnel(new.id,'signup_completed',new.id::text,'{}',new.email_confirmed_at);
    end if;
  end if;
  return new;
end;
$$;
create trigger papiragram_signup_funnel after insert or update of email_confirmed_at on auth.users
  for each row execute function papiragram_private.funnel_on_signup();

create function papiragram_private.funnel_on_onboarding()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform papiragram_private.record_funnel(new.user_id,'onboarding_completed',new.user_id::text,
    jsonb_build_object('skipped',new.skipped),new.completed_at);
  return new;
end;
$$;
create trigger papiragram_onboarding_funnel after insert on papiragram_private.onboarding_completion
  for each row execute function papiragram_private.funnel_on_onboarding();

create function papiragram_private.funnel_on_answer()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform papiragram_private.record_funnel(new.user_id,'card_answered',coalesce(new.client_event_id,new.id)::text,
    jsonb_build_object('source',new.feed_source));
  return new;
end;
$$;
create trigger papiragram_answer_funnel after insert on public.user_card_interactions
  for each row execute function papiragram_private.funnel_on_answer();

create function papiragram_private.funnel_on_usage()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from papiragram_private.daily_card_usage where user_id = new.user_id
    and usage_day = new.usage_day) = 15 then
    perform papiragram_private.record_funnel(new.user_id,'daily_limit_reached',new.usage_day::text,'{}');
  end if;
  return new;
end;
$$;
create trigger papiragram_usage_funnel after insert on papiragram_private.daily_card_usage
  for each row execute function papiragram_private.funnel_on_usage();

create function papiragram_private.funnel_on_checkout()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_props jsonb := jsonb_build_object('cycle',new.cycle,'trigger',new.trigger,'view',new.view_id,
    'environment', new.environment);
begin
  if old.checkout_id is null and new.checkout_id is not null then
    perform papiragram_private.record_funnel(new.user_id,'checkout_started',new.id::text,v_props,new.created_at);
  end if;
  if old.first_paid_at is null and new.first_paid_at is not null then
    perform papiragram_private.record_funnel(new.user_id,'checkout_completed',new.id::text,v_props,new.first_paid_at);
  end if;
  return new;
end;
$$;
create trigger papiragram_checkout_funnel after update on papiragram_private.checkout_orders
  for each row execute function papiragram_private.funnel_on_checkout();

create view papiragram_private.v_funnel_daily with (security_invoker = true) as
with events as (
  select * from papiragram_private.analytics_events where coalesce(properties->>'environment','production') = 'production'
), counts_by_name as (
  select papiragram_private.sao_paulo_day(occurred_at) as day, event_name,
    count(*) as events, count(distinct user_id) as accounts
  from events group by 1,2
), activity as (
  select day,jsonb_object_agg(event_name,jsonb_build_object('events',events,'accounts',accounts)) activity
  from counts_by_name group by day
), signup_cohort as (
  select papiragram_private.sao_paulo_day(s.occurred_at) as day, count(*) as signups,
    count(*) filter (where exists (select 1 from events x where x.user_id = s.user_id
      and x.event_name = 'onboarding_completed' and x.occurred_at >= s.occurred_at
      and x.occurred_at < s.occurred_at + interval '7 days')) onboarded_7d,
    count(*) filter (where exists (select 1 from events x where x.user_id = s.user_id
      and x.event_name = 'card_answered' and x.occurred_at >= s.occurred_at
      and x.occurred_at < s.occurred_at + interval '7 days')) studied_7d,
    count(*) filter (where exists (select 1 from events x where x.user_id = s.user_id
      and x.event_name = 'checkout_completed' and x.occurred_at >= s.occurred_at
      and x.occurred_at < s.occurred_at + interval '7 days')) paid_7d
  from events s where s.event_name = 'signup_completed'
  group by 1
)
select day, a.activity, coalesce(s.signups,0) signups,
  coalesce(s.onboarded_7d,0) onboarded_7d, coalesce(s.studied_7d,0) studied_7d, coalesce(s.paid_7d,0) paid_7d,
  round(s.paid_7d * 100.0 / nullif(s.signups,0),2) paid_pct_7d
from activity a full join signup_cohort s using (day);

create view papiragram_private.v_paywall_conversion_by_trigger with (security_invoker = true) as
with visits as (
  select user_id,event_key,occurred_at,papiragram_private.sao_paulo_day(occurred_at) as day,properties->>'trigger' as trigger
  from papiragram_private.analytics_events where event_name = 'paywall_viewed'
), attributed as (
  select v.*, exists (
    select 1 from papiragram_private.analytics_events s where s.user_id = v.user_id
      and s.event_name = 'checkout_started' and s.properties->>'view' = v.event_key and s.properties->>'trigger' = v.trigger
      and s.properties->>'environment' = 'production' and s.occurred_at >= v.occurred_at
      and s.occurred_at < v.occurred_at + interval '30 minutes'
  ) started, exists (
    select 1 from papiragram_private.analytics_events s join papiragram_private.analytics_events c
      on c.user_id = s.user_id and c.event_name = 'checkout_completed' and c.event_key = s.event_key
      and c.occurred_at >= s.occurred_at and c.occurred_at < v.occurred_at + interval '7 days'
    where s.user_id = v.user_id and s.event_name = 'checkout_started'
      and s.properties->>'view' = v.event_key and s.properties->>'trigger' = v.trigger
      and s.properties->>'environment' = 'production' and s.occurred_at >= v.occurred_at
      and s.occurred_at < v.occurred_at + interval '30 minutes'
  ) converted
  from visits v
), accounts as (
  select day,trigger,user_id,bool_or(started) started,bool_or(converted) converted
  from attributed group by 1,2,3
)
select day, trigger, count(*) as accounts,
  count(*) filter (where started) as started_accounts,
  count(*) filter (where converted) as paid_accounts_7d,
  round(100.0 * count(*) filter (where converted) / nullif(count(*),0),2) paid_pct_7d
from accounts group by 1,2;

revoke all on papiragram_private.v_funnel_daily, papiragram_private.v_paywall_conversion_by_trigger
  from public, anon, authenticated, service_role;
revoke execute on function papiragram_private.record_funnel(uuid,text,text,jsonb,timestamptz),
  papiragram_private.funnel_on_signup(), papiragram_private.funnel_on_onboarding(),
  papiragram_private.funnel_on_answer(), papiragram_private.funnel_on_usage(), papiragram_private.funnel_on_checkout(),
  public.record_papiragram_funnel(text,uuid,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.record_papiragram_funnel(text,uuid,jsonb) to authenticated;

commit;
