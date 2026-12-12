begin;

update papiragram_private.achievement_rules as rule
set target = revised.target
from (values ('fcc_5', 50), ('fcc_6', 60), ('fcc_7', 65)) as revised(id, target)
where rule.id = revised.id and rule.target <> revised.target;

-- Reconcile users who already crossed a revised target. Use the same profile
-- lock and unique unlock constraint as normal study events.
do $$
declare
  account record;
begin
  for account in
    select p.user_id, s.fcc
    from public.papiragram_profiles p
    join papiragram_private.achievement_state s using (user_id)
    where exists (
      select 1 from papiragram_private.achievement_rules r
      where r.id in ('fcc_5', 'fcc_6', 'fcc_7') and r.target <= s.fcc
      and not exists (
        select 1 from papiragram_private.achievement_unlocks u
        where u.user_id = p.user_id and u.achievement_id = r.id
      )
    )
    order by p.user_id for update of p
  loop
    perform papiragram_private.achievement_credit(account.user_id, 'answer', jsonb_build_object('fcc', account.fcc));
  end loop;
end;
$$;

commit;
