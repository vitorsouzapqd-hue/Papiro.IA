-- Carga manual em banco local, para uma conta de demonstração nova e marcada.
do $$
declare
  demo_user uuid;
  demo_state papiragram_private.achievement_state;
  secret_facts constant jsonb := '{
    "early": 1, "early_goal": 1, "weekend": 1, "double_goal": 1,
    "chaos": 1, "cebraspe_run": 1, "filter_run": 1, "saved_review": 1
  }';
  expected_levels constant text[] := array['shared_1', 'saved_2', 'fcc_3', 'fgv_4', 'combo_5', 'correct_6', 'cards_7'];
  level_count integer;
  secret_count integer;
begin
  if current_setting('papiragram.local_demo_seed', true) is distinct from 'on' then
    raise exception 'Habilite papiragram.local_demo_seed na sessão do banco local.';
  end if;
  select p.user_id into strict demo_user
  from public.papiragram_profiles p
  join auth.users u on u.id = p.user_id
  where lower(u.email) = 'teste@teste.com'
    and u.raw_app_meta_data @> '{"papiragram_demo_v1": true}'
    and p.is_admin is false
  for update of p, u;

  -- Preserve a deduplicação do histórico real que já existe na conta de demonstração.
  with evidence as materialized (
    select i.card_id, i.is_correct, i.answered_at,
      public.papiragram_proficiency_kind(c.card_type::text, c.content_payload) = 'objective' as objective
    from public.user_card_interactions i join public.feed_cards c on c.id = i.card_id
    where i.user_id = demo_user and i.invalidated_at is null
  )
  insert into papiragram_private.achievement_unique (user_id, metric, subject_id)
  select demo_user, 'cards', card_id from evidence group by card_id
  union all
  select demo_user, 'correct', card_id from evidence where objective and is_correct group by card_id
  union all
  select demo_user, 'recover', card_id from evidence where objective group by card_id
    having min(answered_at) filter (where not is_correct) < max(answered_at) filter (where is_correct)
  union all
  select demo_user, 'saved', card_id from public.user_saved_cards where user_id = demo_user
  on conflict do nothing;

  -- A carga usa os agregados de conquistas e fatos de demonstração.
  -- A função do catálogo determina quais metas atingiram o limiar e credita cada XP uma vez.
  insert into papiragram_private.achievement_state as previous
    (user_id, cards, correct, combo, cebraspe, fgv, fcc, shared, recover, saved)
  select demo_user, 750, 250, 16, 80, 40, 20, 1,
    count(*) filter (where metric = 'recover'), greatest(3, count(*) filter (where metric = 'saved'))
  from papiragram_private.achievement_unique
  where user_id = demo_user and metric in ('recover', 'saved')
  on conflict (user_id) do update set
    cards = greatest(previous.cards, excluded.cards),
    correct = greatest(previous.correct, excluded.correct),
    combo = greatest(previous.combo, excluded.combo),
    cebraspe = greatest(previous.cebraspe, excluded.cebraspe),
    fgv = greatest(previous.fgv, excluded.fgv),
    fcc = greatest(previous.fcc, excluded.fcc),
    shared = greatest(previous.shared, excluded.shared),
    recover = greatest(previous.recover, excluded.recover),
    saved = greatest(previous.saved, excluded.saved)
  returning * into demo_state;

  perform papiragram_private.achievement_credit(demo_user, null,
    papiragram_private.achievement_metrics(demo_state) || secret_facts);

  select count(*) into level_count from (
    select r.metric, max(r.id) as highest_level
    from papiragram_private.achievement_unlocks u
    join papiragram_private.achievement_rules r on r.id = u.achievement_id
    where u.user_id = demo_user and left(r.id, 7) <> 'secret_'
    group by r.metric
  ) trails where highest_level = any(expected_levels);

  select count(*) into secret_count
  from papiragram_private.achievement_unlocks
  where user_id = demo_user and achievement_id in (
    select 'secret_' || fact from jsonb_object_keys(secret_facts) as fact
  );

  if level_count <> 7 or secret_count <> 8 or exists (
    select 1 from papiragram_private.achievement_unlocks
    where user_id = demo_user and left(achievement_id, 7) = 'secret_' and achievement_id not in (
      select 'secret_' || fact from jsonb_object_keys(secret_facts) as fact
    )
  ) then
    raise exception 'Seed de demonstração exige 7 níveis distintos e as 8 secretas previstas.';
  end if;
end;
$$;
