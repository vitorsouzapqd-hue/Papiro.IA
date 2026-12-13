begin;

create function public.complete_papiragram_onboarding(p_template uuid, p_boards text[], p_skipped boolean, p_tz text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_profile public.papiragram_profiles;
  v_preferences jsonb;
begin
  if v_user is null then raise insufficient_privilege; end if;
  if p_skipped is null or p_boards is null or cardinality(p_boards) > 3 or
    array_position(p_boards, null) is not null or not p_boards <@ array['CEBRASPE','FGV','FCC'] then
    raise invalid_parameter_value;
  end if;
  select * into v_profile from public.papiragram_profiles where user_id = v_user for update;
  if not found then raise insufficient_privilege; end if;
  if exists (select 1 from papiragram_private.onboarding_completion where user_id = v_user) then
    return public.get_papiragram_access();
  end if;
  if not exists (select 1 from auth.users u cross join papiragram_private.access_policy f
    where u.id = v_user and u.created_at >= f.onboarding_since) then return public.get_papiragram_access(); end if;
  if p_template is not null and not exists (select 1 from public.exam_templates where id = p_template and is_active) then
    raise invalid_parameter_value;
  end if;
  if p_template is not null and not p_skipped then
    v_preferences := public.update_onboarding_preferences(p_template, coalesce(v_profile.daily_goal,15)::smallint, p_tz);
    if not coalesce((v_preferences->>'success')::boolean, false) then raise invalid_parameter_value; end if;
  end if;
  insert into papiragram_private.onboarding_completion (user_id,skipped,boards)
    values (v_user,p_skipped,case when p_skipped then '{}'::text[] else p_boards end);
  return public.get_papiragram_access();
end;
$$;

create function public.get_papiragram_first_card()
returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(f)
  from public.papiragram_profiles p
  join papiragram_private.onboarding_completion setup on setup.user_id = p.user_id
  join public.exam_template_nodes n on n.template_id = p.active_exam_template_id
  join public.feed_cards f on f.primary_node_id = n.node_id and f.status = 'aprovado' and f.card_type = 'question'
  where p.user_id = auth.uid() and not setup.skipped
  order by coalesce(upper(trim(f.content_payload->>'banca')) = any(setup.boards), false) desc,
    n.priority_order, f.created_at desc, f.id
  limit 1;
$$;

revoke execute on function public.complete_papiragram_onboarding(uuid,text[],boolean,text),
  public.get_papiragram_first_card(), public.update_onboarding_preferences(uuid,smallint,text)
  from public, anon, authenticated, service_role;
grant execute on function public.complete_papiragram_onboarding(uuid,text[],boolean,text),
  public.get_papiragram_first_card(), public.update_onboarding_preferences(uuid,smallint,text) to authenticated;

commit;
