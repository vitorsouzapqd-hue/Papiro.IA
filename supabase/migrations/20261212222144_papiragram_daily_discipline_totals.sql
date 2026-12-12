create table public.papiragram_daily_discipline_totals (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  discipline_id uuid not null,
  total integer not null check (total > 0),
  primary key (user_id, day, discipline_id)
);

alter table public.papiragram_daily_discipline_totals enable row level security;
revoke all on public.papiragram_daily_discipline_totals from public, anon, authenticated;
grant select on public.papiragram_daily_discipline_totals to authenticated;
create policy "Read own daily discipline totals" on public.papiragram_daily_discipline_totals
  for select to authenticated using ((select auth.uid()) = user_id);

create function papiragram_private.count_daily_discipline_answer()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.papiragram_daily_discipline_totals as totals (user_id, day, discipline_id, total)
    select new.user_id, new.analytics_day, card.discipline_id, 1
    from public.feed_cards card
    where card.id = new.card_id and card.card_type = 'question' and card.discipline_id is not null
  on conflict (user_id, day, discipline_id) do update set total = totals.total + 1;
  return new;
end;
$$;

revoke all on function papiragram_private.count_daily_discipline_answer() from public, anon, authenticated;
create trigger count_daily_discipline_answer
  after insert on public.user_card_interactions for each row
  when (new.analytics_day is not null and new.is_correct is not null)
  execute function papiragram_private.count_daily_discipline_answer();

-- This one-time backfill covers the dates selectable in the 12-week heatmap.
insert into public.papiragram_daily_discipline_totals (user_id, day, discipline_id, total)
select interaction.user_id, interaction.analytics_day, card.discipline_id, count(*)::integer
from public.user_card_interactions interaction
join public.feed_cards card on card.id = interaction.card_id
where interaction.analytics_day >= current_date - 84
  and interaction.is_correct is not null and card.card_type = 'question' and card.discipline_id is not null
group by interaction.user_id, interaction.analytics_day, card.discipline_id;

create function public.get_papiragram_daily_disciplines(p_day date)
returns table (name text, slug text, handle text, avatar_url text, total integer)
language sql stable security invoker set search_path = '' as $$
  select coalesce(node.name, 'Matéria sem nome')::text, node.slug::text, node.handle::text, node.avatar_url::text, totals.total
  from public.papiragram_daily_discipline_totals totals
  left join public.taxonomy_nodes node on node.id = totals.discipline_id
  where totals.user_id = (select auth.uid()) and totals.day = p_day
  order by totals.total desc, node.name, totals.discipline_id;
$$;

revoke all on function public.get_papiragram_daily_disciplines(date) from public, anon, authenticated;
grant execute on function public.get_papiragram_daily_disciplines(date) to authenticated;
