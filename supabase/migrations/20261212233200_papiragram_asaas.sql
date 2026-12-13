begin;

create table papiragram_private.checkout_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  environment text not null check (environment in ('sandbox','production')),
  cycle text not null check (cycle in ('monthly','annual')),
  method text not null check (method in ('pix','card')),
  cents integer not null check (cents in (1990,19990)),
  trigger text not null check (trigger in ('daily_limit','filter','virada_de_chave','caderno_cirurgico','settings')),
  view_id uuid,
  state text not null default 'reserved' check (state in ('reserved','pending','processing','paid','expired','canceled','reversed')),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null default (clock_timestamp() + interval '32 minutes'),
  first_paid_at timestamptz,
  renewal_canceled_at timestamptz,
  checkout_id text,
  customer_id text,
  subscription_id text,
  installment_id text,
  unique (environment, checkout_id),
  unique (environment, subscription_id),
  unique (environment, installment_id)
);
create index checkout_orders_by_account on papiragram_private.checkout_orders (user_id, environment, created_at desc);

create table papiragram_private.webhook_events (
  provider text not null,
  environment text not null,
  event_id text not null,
  order_id uuid not null references papiragram_private.checkout_orders(id) on delete cascade,
  kind text not null,
  received_at timestamptz not null default clock_timestamp(),
  primary key (provider, environment, event_id)
);
create table papiragram_private.checkout_charges (
  environment text not null,
  charge_id text not null,
  order_id uuid not null references papiragram_private.checkout_orders(id) on delete cascade,
  period_key text not null,
  due_date date not null,
  state text not null check (state in ('paid','late','reversed','disputed')),
  event_at timestamptz not null,
  primary key (environment, charge_id)
);
create index checkout_charges_by_period on papiragram_private.checkout_charges (order_id, period_key, state);

alter table papiragram_private.checkout_orders enable row level security;
alter table papiragram_private.webhook_events enable row level security;
alter table papiragram_private.checkout_charges enable row level security;
revoke all on papiragram_private.checkout_orders, papiragram_private.webhook_events,
  papiragram_private.checkout_charges from public, anon, authenticated, service_role;

create function public.reserve_papiragram_checkout(
  p_user uuid, p_environment text, p_cycle text, p_method text, p_trigger text, p_view uuid
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_order papiragram_private.checkout_orders;
begin
  if p_cycle not in ('annual','monthly') or p_method not in ('pix','card')
    or (p_cycle = 'monthly' and p_method <> 'card') then raise invalid_parameter_value; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 492110));
  select * into v_order from papiragram_private.checkout_orders
    where user_id = p_user and environment = p_environment and (
      (state in ('reserved','pending') and expires_at > clock_timestamp())
      or (state = 'processing' and expires_at + interval '1 day' > clock_timestamp())
      or (cycle = 'monthly' and first_paid_at is not null and renewal_canceled_at is null)
    ) order by created_at desc limit 1;
  if found then
    if v_order.state = 'pending' and v_order.cycle = p_cycle and v_order.method = p_method then
      return jsonb_build_object('checkout_id',v_order.checkout_id);
    end if;
    return '{"code":"CHECKOUT_ALREADY_OPEN"}';
  end if;
  insert into papiragram_private.checkout_orders (user_id, environment, cycle, method, cents, trigger, view_id)
    values (p_user, p_environment, p_cycle, p_method, case p_cycle when 'monthly' then 1990 else 19990 end,
      p_trigger, p_view) returning * into v_order;
  return jsonb_build_object('order',v_order.id,'cents',v_order.cents);
end;
$$;

create function public.attach_papiragram_checkout(p_order uuid, p_environment text, p_checkout text, p_refused boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update papiragram_private.checkout_orders
  set checkout_id = coalesce(checkout_id, p_checkout),
    state = case when state = 'reserved' then case when p_refused then 'canceled' else 'pending' end else state end
  where id = p_order and environment = p_environment
    and (checkout_id is null or checkout_id = p_checkout);
  return found;
end;
$$;

create function public.get_papiragram_checkout_status(p_order uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('state',case when o.state in ('reserved','pending')
    and o.expires_at <= statement_timestamp() then 'expired' else o.state end)
  from papiragram_private.checkout_orders o where o.id = p_order and o.user_id = auth.uid();
$$;

-- p_event is a normalized subset supplied exclusively by the authenticated Asaas handler.
create function public.apply_papiragram_asaas_event(p_environment text, p_event jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_order papiragram_private.checkout_orders;
  v_kind text := p_event->>'kind';
  v_reference text := p_event->>'reference';
  v_checkout text := p_event->>'checkout';
  v_customer text := p_event->>'customer';
  v_subscription text := p_event->>'subscription';
  v_installment text := p_event->>'installment';
  v_charge text := p_event->>'charge';
  v_due date := (p_event->>'due')::date;
  v_at timestamptz := (p_event->>'at')::timestamptz;
  v_cents integer := (p_event->>'cents')::integer;
  v_period text;
  v_start timestamptz;
  v_end timestamptz;
  v_target text;
  v_grace timestamptz;
begin
  if exists (select 1 from papiragram_private.webhook_events where provider = 'asaas'
    and environment = p_environment and event_id = p_event->>'id') then return 'duplicate'; end if;

  select o.* into v_order from papiragram_private.checkout_orders o
  where o.environment = p_environment and (
    o.id = v_reference::uuid or o.checkout_id = v_checkout or o.subscription_id = v_subscription
    or o.installment_id = v_installment or o.id = (
      select c.order_id from papiragram_private.checkout_charges c
      where c.environment = p_environment and c.charge_id = v_charge
    )
  ) order by o.id limit 1 for update;
  if not found then return 'unmatched'; end if;
  perform 1 from public.papiragram_profiles where user_id = v_order.user_id for update;

  if (v_reference is not null and v_reference <> v_order.id::text)
    or (v_checkout is not null and v_order.checkout_id is not null and v_checkout <> v_order.checkout_id)
    or (v_customer is not null and v_order.customer_id is not null and v_customer <> v_order.customer_id)
    or (v_subscription is not null and (v_order.cycle <> 'monthly' or
      (v_order.subscription_id is not null and v_subscription <> v_order.subscription_id)))
    or (v_installment is not null and ((v_order.cycle, v_order.method) <> ('annual','card') or
      (v_order.installment_id is not null and v_installment <> v_order.installment_id)))
    or (v_cents is not null and v_cents <> v_order.cents) then return 'mismatch'; end if;

  if v_kind in ('paid','late','reversed','disputed') and (
    v_charge is null or v_customer is null or v_due is null or v_cents is distinct from v_order.cents
    or (v_order.cycle = 'monthly' and v_subscription is null)
    or (v_order.cycle = 'annual' and v_order.method = 'card' and v_installment is null)
    or p_event->>'billing' is distinct from case v_order.method when 'pix' then 'PIX' else 'CREDIT_CARD' end
  ) then return 'mismatch'; end if;

  insert into papiragram_private.webhook_events (provider,environment,event_id,order_id,kind)
    values ('asaas',p_environment,p_event->>'id',v_order.id,v_kind) on conflict do nothing;
  if not found then return 'duplicate'; end if;

  update papiragram_private.checkout_orders set
    checkout_id = coalesce(checkout_id,v_checkout),
    customer_id = coalesce(customer_id,v_customer),
    subscription_id = coalesce(subscription_id,v_subscription),
    installment_id = coalesce(installment_id,v_installment),
    renewal_canceled_at = case when v_kind = 'subscription_canceled' then coalesce(renewal_canceled_at,v_at)
      else renewal_canceled_at end,
    state = case
      when state in ('paid','reversed') then state
      when v_kind = 'checkout_paid' then 'processing'
      when v_kind = 'checkout_created' and state = 'reserved' then 'pending'
      when v_kind = 'checkout_expired' and state in ('reserved','pending') then 'expired'
      when v_kind = 'checkout_canceled' and state in ('reserved','pending') then 'canceled'
      else state end
  where id = v_order.id returning * into v_order;

  if v_kind = 'subscription_canceled' then
    update papiragram_private.user_subscriptions set status = case when status = 'past_due' then 'reversed' else 'canceled' end,
      grace_until = null
    where provider = 'asaas' and period_key like v_order.id::text || ':%' and status in ('active','past_due');
  end if;
  if v_kind not in ('paid','late','reversed','disputed') then return 'accepted'; end if;
  if v_kind = 'late' and v_order.cycle <> 'monthly' then return 'accepted'; end if;

  v_period := v_order.id::text || ':' || case when v_order.cycle = 'monthly' then v_due::text else 'annual' end;
  select coalesce((select period_key from papiragram_private.checkout_charges
      where environment = p_environment and charge_id = v_charge), v_period) into v_period;

  insert into papiragram_private.checkout_charges (environment,charge_id,order_id,period_key,due_date,state,event_at)
    values (p_environment,v_charge,v_order.id,v_period,v_due,v_kind,v_at)
    on conflict (environment,charge_id) do update set state = excluded.state,event_at = excluded.event_at
    where checkout_charges.order_id = excluded.order_id and checkout_charges.state <> 'reversed'
      and not (excluded.state = 'late' and checkout_charges.state <> 'late')
      and (excluded.event_at > checkout_charges.event_at or (
        excluded.event_at = checkout_charges.event_at and excluded.state in ('reversed','disputed')));
  if not found then return 'accepted'; end if;

  v_start := case when v_order.cycle = 'annual' then
    papiragram_private.sao_paulo_day(v_at)::timestamp at time zone 'America/Sao_Paulo'
    else substring(v_period from 38)::date::timestamp at time zone 'America/Sao_Paulo' end;
  if v_order.cycle = 'annual' then
    v_start := greatest(v_start, (
      select max(current_period_end) from papiragram_private.user_subscriptions
      where user_id = v_order.user_id and provider = 'asaas' and billing_cycle = 'annual'
        and status in ('active','canceled') and period_key <> v_period
    ));
  end if;
  v_end := ((v_start at time zone 'America/Sao_Paulo') + case v_order.cycle
    when 'monthly' then interval '1 month' else interval '12 months' end) at time zone 'America/Sao_Paulo';

  if exists (select 1 from papiragram_private.checkout_charges where order_id = v_order.id and period_key = v_period
    and state in ('reversed','disputed')) then
    update papiragram_private.user_subscriptions set status = 'reversed', grace_until = null
    where provider = 'asaas' and period_key = v_period;
    if v_order.cycle = 'annual' or not exists (
      select 1 from papiragram_private.user_subscriptions where provider = 'asaas' and period_key like v_order.id::text || ':%'
        and status in ('active','canceled') and current_period_end > statement_timestamp()
    ) then update papiragram_private.checkout_orders set state = 'reversed' where id = v_order.id; end if;
    return 'accepted';
  end if;

  if v_kind = 'late' then
    if v_order.renewal_canceled_at is not null or not exists (
      select 1 from papiragram_private.user_subscriptions where provider = 'asaas'
        and period_key like v_order.id::text || ':%' and current_period_start < v_start
        and current_period_end between v_start - interval '3 days' and v_start + interval '3 days'
        and status = 'active'
    ) then return 'accepted'; end if;
    v_target := 'past_due';
    v_grace := v_start + interval '3 days';
  else
    v_target := case when v_order.renewal_canceled_at is not null then 'canceled' else 'active' end;
    if v_order.cycle = 'monthly' and v_target = 'active' then v_grace := v_end + interval '3 days'; end if;
  end if;

  insert into papiragram_private.user_subscriptions
    (user_id,provider,period_key,billing_cycle,status,current_period_start,current_period_end,grace_until,provider_customer_id)
    values (v_order.user_id,'asaas',v_period,v_order.cycle,v_target,v_start,v_end,v_grace,v_order.customer_id)
    on conflict (provider,period_key) do update set status = excluded.status, grace_until = excluded.grace_until
    where excluded.status in ('active','canceled')
      and (user_subscriptions.status = 'past_due' or user_subscriptions.status = 'reversed');
  if v_kind = 'paid' then
    update papiragram_private.checkout_orders set state = 'paid', first_paid_at = coalesce(first_paid_at,v_at)
    where id = v_order.id;
  end if;
  return 'accepted';
end;
$$;

revoke execute on function public.reserve_papiragram_checkout(uuid,text,text,text,text,uuid),
  public.attach_papiragram_checkout(uuid,text,text,boolean), public.apply_papiragram_asaas_event(text,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.reserve_papiragram_checkout(uuid,text,text,text,text,uuid),
  public.attach_papiragram_checkout(uuid,text,text,boolean), public.apply_papiragram_asaas_event(text,jsonb)
  to service_role;
revoke execute on function public.get_papiragram_checkout_status(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_papiragram_checkout_status(uuid) to authenticated;

commit;
