-- Exercise the real achievement rules and counters with deterministic study events.
create function pg_temp.study(
  account uuid, card uuid, answered_at timestamptz, study_session uuid,
  correct boolean default true, mode text default 'mix', prior_error timestamptz default null,
  stage text default null, lost_streak boolean default false
) returns uuid language plpgsql as $$
declare
  content public.feed_cards;
  interaction public.user_card_interactions;
begin
  select * into strict content from public.feed_cards where id = card;
  interaction.user_id := account;
  interaction.card_id := card;
  interaction.node_id := content.primary_node_id;
  interaction.answered_at := answered_at;
  interaction.study_date := (answered_at at time zone 'UTC')::date;
  interaction.is_correct := correct;
  interaction.client_event_id := gen_random_uuid();
  interaction.feed_source := case when mode in ('saved', 'errors') then 'explore' else 'for_you' end;
  interaction.is_proficiency_counted := stage is not null;
  interaction.analytics_topic := jsonb_build_object('stage', stage);
  perform papiragram_private.achievement_answer(interaction, content, prior_error, 5, 'UTC',
    jsonb_build_object('session', study_session, 'filter', study_session, 'mode', mode), false, lost_streak);
  return interaction.client_event_id;
end;
$$;

do $$
declare
  account uuid := gen_random_uuid();
  moderator uuid := gen_random_uuid();
  report uuid := gen_random_uuid();
  disciplines uuid[];
  topics uuid[];
  questions uuid[];
  carousels uuid[];
  study_session uuid;
  answer_id uuid;
  at_time timestamptz;
  facts jsonb;
  board text;
  discipline uuid;
  question_index int := 0;
begin
  insert into auth.users (id) values (account), (moderator);
  insert into public.papiragram_profiles (user_id, timezone, is_admin)
  values (account, 'UTC', false), (moderator, 'UTC', true);
  select array_agg(gen_random_uuid()) into disciplines from generate_series(1, 4);
  select array_agg(gen_random_uuid()) into topics from generate_series(1, 28);
  select array_agg(gen_random_uuid()) into questions from generate_series(1, 951);
  select array_agg(gen_random_uuid()) into carousels from generate_series(1, 200);
  insert into public.taxonomy_nodes (id, level, name, slug)
  select id, 1, 'Matéria ' || nr, 'materia-' || nr from unnest(disciplines) with ordinality as d(id, nr);

  for i in 1..cardinality(questions) loop
    board := case when i <= 330 then 'CEBRASPE' when i <= 660 then 'FGV' when i <= 725 then 'FCC' end;
    discipline := disciplines[case when i <= 60 then 1 else (i % 4)::int + 1 end];
    insert into public.feed_cards (id, card_type, status, difficulty_tier, discipline_id, primary_node_id, content_payload)
    values (questions[i], 'question', 'aprovado', 'letra_lei', discipline, topics[(i - 1) % 28 + 1],
      jsonb_build_object('formato','multipla_escolha', 'banca', board,
        'cognitive_tier', case when board = 'FGV' then 'dificil' else 'facil' end));
  end loop;
  insert into public.feed_cards (id, card_type, status, content_payload)
  select id, 'carousel', 'aprovado', '{}' from unnest(carousels) as c(id);

  -- Calendar streaks, volume, boards, difficult questions, recovery and proficiency.
  for day_offset in 0..99 loop
    study_session := gen_random_uuid();
    for card_offset in 1..(case when day_offset = 0 then 60 else 9 end) loop
      question_index := question_index + 1;
      at_time := '2026-01-01 05:00Z'::timestamptz + make_interval(days => day_offset, mins => card_offset);
      perform pg_temp.study(account, questions[question_index], at_time, study_session, true, 'mix',
        case when question_index <= 100 then at_time - interval '1 day' end,
        case when question_index <= 18 then 'perito' when question_index <= 28 then 'dominado' end);
    end loop;
  end loop;

  study_session := gen_random_uuid();
  -- Friday night window, Friday evening window, Saturday late goal and Sunday lunch.
  for i in 1..10 loop
    if i <= 5 then
      perform pg_temp.study(account, questions[i], '2026-04-17 00:30Z', study_session, lost_streak => true);
      perform pg_temp.study(account, questions[i + 20], '2026-04-18 23:45Z', study_session);
    end if;
    perform pg_temp.study(account, questions[i + 5], '2026-04-17 21:00Z', study_session);
    perform pg_temp.study(account, questions[i + 30], '2026-04-19 12:30Z', study_session);
  end loop;
  for i in 1..3 loop
    perform pg_temp.study(account, questions[i], '2026-04-20 07:00Z', study_session, false);
  end loop;
  perform pg_temp.study(account, questions[332], '2026-04-20 07:01Z', study_session);
  perform pg_temp.study(account, questions[661], '2026-04-20 07:02Z', study_session);
  perform pg_temp.study(account, questions[10], '2026-04-20 07:03Z', study_session);
  perform pg_temp.study(account, questions[11], '2026-04-20 07:04Z', study_session, true,
    'errors', '2026-04-19 07:04Z');

  perform set_config('request.jwt.claim.sub', account::text, true);
  study_session := gen_random_uuid();
  at_time := clock_timestamp();
  answer_id := pg_temp.study(account, questions[1], at_time, study_session, false);
  perform public.set_papiragram_card_saved(questions[1], true, answer_id);
  for i in 2..100 loop
    perform public.set_papiragram_card_saved(questions[i], true, null);
  end loop;
  for i in 1..5 loop
    perform pg_temp.study(account, questions[i], clock_timestamp() + interval '1 second', study_session, true, 'saved');
  end loop;

  -- Events sent by the UI are tested through the real public RPC.
  at_time := clock_timestamp() + interval '2 seconds';
  for batch in 0..9 loop
    select jsonb_agg(jsonb_build_object('id', gen_random_uuid(), 'type', 'carousel', 'subject', carousels[i],
      'at', at_time, 'session', study_session)) into facts from generate_series(batch * 20 + 1, batch * 20 + 20) as indexes(i);
    perform public.record_papiragram_achievement_events(facts);
  end loop;
  answer_id := pg_temp.study(account, questions[332], at_time + interval '1 second', study_session);
  for batch in 0..1 loop
    select jsonb_agg(jsonb_build_object('id', gen_random_uuid(), 'type', 'share',
      'subject', case when i = 1 then questions[332] else questions[i] end, 'method', 'clipboard',
      'at', at_time + interval '2 seconds', 'session', study_session, 'answer', answer_id))
    into facts from generate_series(batch * 20 + 1, batch * 20 + 20) as indexes(i);
    perform public.record_papiragram_achievement_events(facts);
  end loop;
  select jsonb_agg(jsonb_build_object('id', gen_random_uuid(), 'type', 'progress', 'subject', disciplines[i],
    'at', at_time, 'session', study_session)) into facts from generate_series(1, 3) as indexes(i);
  perform public.record_papiragram_achievement_events(facts || jsonb_build_array(jsonb_build_object(
    'id', gen_random_uuid(), 'type', 'personalize', 'at', at_time, 'session', study_session)));

  insert into public.card_reports (id, card_id, reporter_key, user_id, reason, card_snapshot)
  values (report, questions[1], 'auditoria', account, 'gabarito_errado', '{}');
  perform set_config('request.jwt.claim.sub', moderator::text, true);
  perform public.resolve_papiragram_card_report(report, 'corrigido');
  perform set_config('request.jwt.claim.sub', account::text, false);
end;
$$;
