-- Keep the student catalog on the same approved topics as the proficiency snapshot.
create or replace view public.papiragram_student_taxonomy with (security_invoker = true) as
with recursive branches as (
  select n.id, n.parent_id, n.level, n.name, n.slug, n.handle, n.avatar_url, n.sort_order, n.is_active
  from public.taxonomy_nodes n join public.papiragram_student_topics s on s.node_id = n.id
  union
  select p.id, p.parent_id, p.level, p.name, p.slug, p.handle, p.avatar_url, p.sort_order, p.is_active
  from public.taxonomy_nodes p join branches c on c.parent_id = p.id and p.level < c.level
  where p.is_active
)
select * from branches;
revoke all on public.papiragram_student_taxonomy from public, anon, authenticated;
grant select on public.papiragram_student_taxonomy to authenticated;

create or replace function public.get_papiragram_story_disciplines()
returns table(id uuid, name text, slug text, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select t.id, t.name, t.slug, t.avatar_url
  from public.papiragram_student_taxonomy t where t.level = 1
  order by t.sort_order, t.name, t.id;
$$;
revoke execute on function public.get_papiragram_story_disciplines() from public;
grant execute on function public.get_papiragram_story_disciplines() to anon, authenticated;

-- PostgreSQL requires replacing the function to change an input parameter name.
-- Keep one implementation and accept the old named REST contract during PWA updates.
do $$
declare
  v_oid regprocedure := 'public.get_user_analytics_snapshot(uuid,integer,boolean)'::regprocedure;
  v_definition text;
begin
  if (select proargnames[1] from pg_proc where oid = v_oid) = 'p_template_id' then
    v_definition := replace(pg_get_functiondef(v_oid), 'p_template_id', 'p_exam_template_id');
    drop function public.get_user_analytics_snapshot(uuid, integer, boolean);
    execute v_definition;
  end if;
end;
$$;
revoke execute on function public.get_user_analytics_snapshot(uuid,integer,boolean) from public, anon;
grant execute on function public.get_user_analytics_snapshot(uuid,integer,boolean) to authenticated;

create or replace function public.get_user_analytics_snapshot(p_template_id uuid default null, p_days int default 84)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select public.get_user_analytics_snapshot(
    p_exam_template_id => p_template_id, p_days => p_days, p_include_catalog => false);
$$;

create or replace function public.get_user_analytics_snapshot(p_template_id uuid, p_days bigint, p_include_catalog boolean)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select public.get_user_analytics_snapshot(p_exam_template_id => p_template_id,
    p_days => least(365, greatest(1, coalesce(p_days, 84)))::int, p_include_catalog => p_include_catalog);
$$;
revoke execute on function public.get_user_analytics_snapshot(uuid,bigint,boolean) from public, anon;
grant execute on function public.get_user_analytics_snapshot(uuid,bigint,boolean) to authenticated;

create or replace function papiragram_private.on_card_invalidated()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_card uuid;
begin
  if tg_table_name = 'feed_cards' then
    if new.status::text in ('revisao', 'desatualizado', 'arquivado') then
      perform public.recompute_topic_analytics_for_card(new.id);
    end if;
  else
    v_card := new.card_id;
    update public.feed_cards set status = 'desatualizado' where id = v_card and status = 'aprovado';
    if not found then perform public.recompute_topic_analytics_for_card(v_card); end if;
  end if;
  return null;
end;
$$;

notify pgrst, 'reload schema';
