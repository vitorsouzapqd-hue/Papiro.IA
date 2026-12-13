const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");

const pglitePath = process.env.PAPIRO_ACHIEVEMENTS_PGLITE || "@electric-sql/pglite";
const hasPglite = (() => {
  try {
    require.resolve(pglitePath);
    return true;
  } catch (_) {
    return false;
  }
})();
const root = join(__dirname, "..");
const read = rel => readFileSync(join(root, rel), "utf8");
const migration = name => read(join("supabase/migrations", name + ".sql"));

function before(sql, statement) {
  const end = sql.indexOf(statement);
  assert.ok(end > 0, "Trecho não encontrado: " + statement);
  return sql.slice(0, end);
}

async function setupDatabase(t) {
  const { PGlite } = require(pglitePath);
  const db = new PGlite();
  t.after(() => db.close());

  await db.exec(read("tests/fixtures/achievement-database.sql"));
  await db.exec(`
    set check_function_bodies = true;
    alter role service_role bypassrls;
    alter table auth.users add column if not exists created_at timestamptz not null default now();
    alter table auth.users add column if not exists email_confirmed_at timestamptz;
    create table if not exists public.exam_templates (
      id uuid primary key default gen_random_uuid(),
      title text,
      is_active boolean not null default true
    );
    create table if not exists public.exam_template_nodes (
      template_id uuid,
      node_id uuid,
      editorial_tier text,
      priority_order integer not null default 100
    );
    create table if not exists public.user_active_nodes (
      user_id uuid,
      node_id uuid,
      discipline_id uuid,
      template_id uuid,
      created_at timestamptz not null default now()
    );
    create table if not exists public.leagues (
      id uuid primary key default gen_random_uuid(),
      is_private boolean not null default false,
      tier_level smallint not null default 1
    );
    create table if not exists public.league_members (
      league_id uuid not null,
      user_id uuid not null,
      primary key (league_id, user_id)
    );
    create table if not exists public.user_daily_quests (
      user_id uuid not null,
      quest_date date not null,
      quest_code text not null,
      target_value integer not null default 1,
      progress integer not null default 0,
      reward_coins integer not null default 0,
      primary key (user_id, quest_date, quest_code)
    );
    insert into public.leagues (is_private, tier_level) values (false, 1);

    create or replace function public.update_onboarding_preferences(p_exam_template_id uuid, p_daily_goal smallint, p_tz text)
    returns jsonb language sql as $$
      update public.papiragram_profiles set active_exam_template_id = p_exam_template_id, daily_goal = p_daily_goal
      where user_id = auth.uid() returning '{"success":true}'::jsonb;
    $$;
    create or replace function public.get_user_analytics_dashboard(p_days integer, p_tz text)
    returns jsonb language plpgsql security definer as $$
    declare v_user_id uuid := auth.uid(); v_profile record;
    begin
      select
    is_pro,
    timezone into v_profile from public.papiragram_profiles where user_id = v_user_id;
      return jsonb_build_object('is_pro', v_profile.is_pro);
    end;
    $$;
    grant select on public.feed_cards, public.taxonomy_nodes, public.exam_templates, public.exam_template_nodes to anon, authenticated, service_role;
    grant select on public.user_active_nodes, public.user_node_fsrs, public.leagues, public.league_members, public.user_daily_quests to authenticated, service_role;
    grant update on public.feed_cards to authenticated;
    grant insert, update on public.feed_cards to service_role;
    alter table public.user_saved_cards enable row level security;
    create policy saved_self on public.user_saved_cards for select to authenticated using (user_id = auth.uid());
  `);

  const contracts = migration("20261211190322_contratos_motor_proficiencia_v2");
  await db.exec(migration("20261211141425_studio_editorial"));
  await db.exec(before(migration("20261211185838_motor_proficiencia_v2"),
    "create or replace function public.accumulate_papiragram_analytics()"));
  await db.exec(contracts.slice(contracts.indexOf("create or replace function papiragram_private.on_card_invalidated()")));
  await db.exec(migration("20261211191030_pesos_quarentena_proficiencia_v2"));
  await db.exec(`
    create trigger trg_evaluate_card_report_quarantine after insert on public.card_reports
      for each row execute function public.fn_evaluate_card_report_quarantine();
  `);
  await db.exec(migration("20261211193055_content_factory_v2"));
  await db.exec(migration("20261211193956_factory_review_snapshot"));
  await db.exec(before(migration("20261211235110_canonical_taxonomy_order"),
    "CREATE OR REPLACE FUNCTION public.get_user_analytics_snapshot("));
  await db.exec(`
    create or replace function public.get_user_analytics_snapshot(p_exam_template_id uuid default null, p_days integer default 84, p_include_catalog boolean default false)
    returns jsonb language sql stable security definer set search_path = '' as $$
      select jsonb_build_object(
        'disciplines', '[]'::jsonb,
        'blind_spots', '[]'::jsonb,
        'topics_count', (select count(*) from public.papiragram_student_topics)
      );
    $$;
    create or replace function public.get_user_analytics_snapshot(p_template_id uuid, p_days integer)
    returns jsonb language sql stable security invoker set search_path = '' as $$
      select public.get_user_analytics_snapshot(p_template_id, p_days, false);
    $$;
  `);
  await db.exec(migration("20261212003500_papiragram_achievements"));
  await db.exec(migration("20261210235200_simulados_papiragram"));
  await db.exec(migration("20261211020000_busca_modo_foco"));
  await db.exec(migration("20261211040000_papiragram_intercala_materias_feed"));
  await db.exec(migration("20261212044949_studio_editorial_stage_one"));
  await db.exec(migration("20261212050544_studio_editorial_stage_two"));
  await db.exec(migration("20261212150000_studio_editorial_stage_three"));
  await db.exec(migration("20261212233000_papiragram_access"));
  await db.exec(migration("20261212233100_papiragram_access_rpcs"));
  await db.exec(migration("20261212233300_papiragram_first_card"));
  await db.exec(migration("20261213140841_factory_batch_matrix"));
  await db.exec(migration("20261213160000_factory_individual_review"));
  await db.exec(migration("20261213180000_catalog_objective_v2_policy"));
  await db.exec(migration("20261213190000_onda2_feed_banca_metricas"));

  return db;
}

function objectivePayload(tag, banca, tier = "fgv") {
  return JSON.stringify({
    formato: "multipla_escolha",
    banca,
    cognitive_tier: tier,
    enunciado: "Enunciado Onda 2 " + tag + " sobre processo administrativo e poderes.",
    alternativas: [
      { id: "A", texto: "Alternativa A " + tag },
      { id: "B", texto: "Alternativa B " + tag }
    ],
    gabarito: "A",
    explicacao_curta: "Resumo técnico " + tag,
    explicacao: { resumo: "Explicação completa " + tag }
  });
}

test("Onda 2 · SQL idempotente, filtro real por banca, prioridade onboarding, cooldown, XP e vidas no Postgres local", { skip: !hasPglite }, async t => {
  const db = await setupDatabase(t);
  const one = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.value;
  const act = async (id = "", role = "authenticated") => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    if (role !== "postgres") await db.exec("set role " + role);
  };
  const reset = () => act("", "postgres");

  // 1. Reaplicar migration Onda 2 deve ser idempotente
  await db.exec(migration("20261213190000_onda2_feed_banca_metricas"));

  const proUser = randomUUID();
  const freeUser = randomUUID();
  const cooldownUser = randomUUID();
  await db.query(
    "insert into auth.users (id, created_at, email_confirmed_at) values ($1, now(), now()), ($2, now(), now()), ($3, now(), now())",
    [proUser, freeUser, cooldownUser]
  );
  await db.query(
    `insert into public.papiragram_profiles (user_id, is_pro, lives, lives_count, coins, total_xp, weekly_xp)
     values ($1, true, 5, 5, 0, 0, 0),
            ($2, false, 5, 5, 0, 0, 0),
            ($3, true, 5, 5, 0, 0, 0)`,
    [proUser, freeUser, cooldownUser]
  );
  await db.query(
    `insert into papiragram_private.user_subscriptions (user_id, provider, period_key, status, current_period_start, current_period_end)
     values ($1::uuid, 'legacy', $1::text, 'active', '-infinity', 'infinity'),
            ($2::uuid, 'legacy', $2::text, 'active', '-infinity', 'infinity')`,
    [proUser, cooldownUser]
  );
  await db.query(
    `insert into papiragram_private.onboarding_completion (user_id, completed_at, skipped, boards)
     values ($1, now(), false, ARRAY['FGV']::text[])`,
    [proUser]
  );

  // Taxonomia: 1 template, 1 disciplina, 2 tópicos ativos + 1 mastered para testar cooldown balde 4
  const disc1 = randomUUID();
  const nodeActive = randomUUID();
  const nodeMastered = randomUUID();
  const tplId = randomUUID();
  await db.query("insert into public.exam_templates (id, title, is_active) values ($1, 'Carreira Teste', true)", [tplId]);
  await db.query(
    `insert into public.taxonomy_nodes (id, parent_id, level, name, slug, sort_order) values
     ($1, null, 1, 'Direito Administrativo', 'direito-administrativo', 1),
     ($2, $1, 2, 'Atos Administrativos', 'atos-administrativos', 2),
     ($3, $1, 2, 'Poderes Administrativos', 'poderes-administrativos', 3)`,
    [disc1, nodeActive, nodeMastered]
  );
  await db.query(
    "insert into public.exam_template_nodes (template_id, node_id, editorial_tier, priority_order) values ($1, $2, 'M', 1), ($1, $3, 'P', 2)",
    [tplId, nodeActive, nodeMastered]
  );
  await db.query(
    "update public.papiragram_profiles set active_exam_template_id = $1 where user_id in ($2, $3, $4)",
    [tplId, proUser, freeUser, cooldownUser]
  );

  await db.query(
    `insert into public.user_node_fsrs (user_id, node_id, discipline_id, focus_state, due_date) values
     ($1, $2, $4, 'active', now() - interval '1 day'),
     ($3, $2, $4, 'active', now() - interval '1 day'),
     ($3, $5, $4, 'mastered', now() + interval '5 days')`,
    [proUser, nodeActive, cooldownUser, disc1, nodeMastered]
  );

  // Cards em nodeActive: 1 FGV, 2 CEBRASPE (1 como 'CESPE'), 1 FCC, 1 flashcard (barrado pela política 1C)
  const qFgv = "00000000-0000-4000-8000-000000000001";
  const qCespe = "00000000-0000-4000-8000-000000000002";
  const qCebraspe = "00000000-0000-4000-8000-000000000003";
  const qFcc = "00000000-0000-4000-8000-000000000004";
  const qFlash = "00000000-0000-4000-8000-000000000005";

  await db.query(
    `insert into public.feed_cards (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload, created_at) values
     ($1, 'question', 'aprovado', $6, $7, 'cebraspe', $8::jsonb, now() - interval '5 hours'),
     ($2, 'question', 'aprovado', $6, $7, 'fgv', $9::jsonb, now() - interval '4 hours'),
     ($3, 'question', 'aprovado', $6, $7, 'fcc_outras', $10::jsonb, now() - interval '3 hours'),
     ($4, 'question', 'aprovado', $6, $7, 'cebraspe', $11::jsonb, now() - interval '2 hours'),
     ($5, 'flashcard', 'aprovado', $6, $7, 'letra_lei', '{"frente":"Frente","verso":"Verso","banca":"FGV"}'::jsonb, now() - interval '1 hour')`,
    [
      qFgv, qCespe, qCebraspe, qFcc, qFlash, disc1, nodeActive,
      objectivePayload("fgv-1", "FGV", "fgv"),
      objectivePayload("cespe-1", "CESPE", "cebraspe"),
      objectivePayload("cebraspe-2", "cebraspe", "cebraspe"),
      objectivePayload("fcc-1", "FCC", "fcc_outras")
    ]
  );

  // 2. Explorar: filtro por banca única ('fgv') e múltiplas bancas (['cespe', 'fcc']) + política 1C
  await act(proUser);
  const resFgv = await one("select public.get_explore_feed('browse', null, null, null, 20, 0, ARRAY['fgv'], null) as value");
  assert.equal(resFgv.success, true);
  assert.deepEqual(resFgv.items.map(i => i.id), [qFgv]);

  const resMulti = await one("select public.get_explore_feed('browse', null, null, null, 20, 0, ARRAY['cespe', 'FCC'], null) as value");
  assert.equal(resMulti.success, true);
  assert.equal(resMulti.items.length, 3);
  assert.ok(resMulti.items.some(i => i.id === qCespe));
  assert.ok(resMulti.items.some(i => i.id === qCebraspe));
  assert.ok(resMulti.items.some(i => i.id === qFcc));
  assert.ok(!resMulti.items.some(i => i.id === qFlash), "Flashcard deve permanecer bloqueado pela 1C");

  // Compatibilidade retroativa com p_difficulty_tier sem p_bancas
  const resLegacyTier = await one("select public.get_explore_feed('browse', null, null, 'fcc_outras', 20, 0) as value");
  assert.equal(resLegacyTier.success, true);
  assert.deepEqual(resLegacyTier.items.map(i => i.id), [qCebraspe]);

  // 3. Freemium: p_bancas ativo exige Pro quando enforce_freemium=true; browse sem filtro passa
  await reset();
  await db.query("update papiragram_private.access_policy set enforce_freemium = true");
  await act(freeUser);
  const freeFiltered = await one("select public.get_explore_feed('browse', null, null, null, 20, 0, ARRAY['FGV'], null) as value");
  assert.equal(freeFiltered.success, false);
  assert.equal(freeFiltered.code, "PRO_REQUIRED");

  const freeUnfiltered = await one("select public.get_explore_feed('browse', null, null, null, 20, 0, null, null) as value");
  assert.equal(freeUnfiltered.success, true);
  assert.equal(freeUnfiltered.items.length, 4);

  // 4. get_for_you_queue prioriza FGV de onboarding_completion.boards sem esvaziar fila
  await act(proUser);
  const forYouQueue = await one("select public.get_for_you_queue(10, ARRAY[]::uuid[]) as value");
  assert.equal(forYouQueue.success, true);
  assert.equal(forYouQueue.cards.length, 4, "Não deve bloquear os 3 cards de outras bancas quando FGV tem só 1");
  assert.equal(forYouQueue.cards[0].id, qFgv, "Banca preferida do onboarding deve vir priorizada no topo");

  // 5. last_seen: ignora invalidated_at IS NOT NULL e desempata answered_at igual por id DESC
  await reset();
  const tiedTs = "2026-12-10T12:00:00Z";
  const newerTs = "2026-12-10T13:00:00Z";
  const uciLow = "10000000-0000-4000-8000-000000000001";
  const uciHigh = "20000000-0000-4000-8000-000000000001";
  const uciInvalid = "30000000-0000-4000-8000-000000000001";
  await db.query(
    `insert into public.user_card_interactions (id, user_id, card_id, is_correct, xp_earned, answered_at, feed_source, invalidated_at) values
     ($1, $4, $5, false, 0, $6::timestamptz, 'for_you', null),
     ($2, $4, $5, true, 10, $6::timestamptz, 'for_you', null),
     ($3, $4, $5, false, 0, $7::timestamptz, 'for_you', now())`,
    [uciLow, uciHigh, uciInvalid, proUser, qFcc, tiedTs, newerTs]
  );

  await act(proUser);
  const exploreTie = await one("select public.get_explore_feed('browse', null, null, null, 20, 0, ARRAY['FCC'], null) as value");
  assert.equal(exploreTie.items[0].last_is_correct, true, "Deve ignorar interação invalidada e desempatar por id DESC");
  assert.equal(new Date(exploreTie.items[0].last_answered_at).toISOString(), new Date(tiedTs).toISOString());

  // 6. Paginação estável no Explorar com p_exclude_ids após respostas intermediárias
  const page1 = await one("select public.get_explore_feed('browse', null, null, null, 2, 0, null, null) as value");
  assert.equal(page1.items.length, 2);
  const delivered = page1.items.map(i => i.id);

  // Simula resposta intermediária no item entregue sem duplicar nem pular na página 2
  await one("select public.submit_card_answer($1::uuid, 'explore', true, 1200, 'A', 'America/Sao_Paulo', $2::uuid, false, now()) as value",
    [delivered[0], randomUUID()]);

  const page2 = await one("select public.get_explore_feed('browse', null, null, null, 2, 0, null, $1::uuid[]) as value", [delivered]);
  assert.equal(page2.items.length, 2);
  const allPagedIds = [...delivered, ...page2.items.map(i => i.id)].sort();
  assert.deepEqual(allPagedIds, [qFgv, qCespe, qCebraspe, qFcc].sort());

  // 7. Balde 4 (reinforce_cards) respeitando cooldown de 12h (erro) e 72h (acerto) + preservação 1C
  await reset();
  const cRecentErr = "00000000-0000-4000-8000-000000000011";
  const cOldErr = "00000000-0000-4000-8000-000000000012";
  const cRecentHit = "00000000-0000-4000-8000-000000000013";
  const cOldHit = "00000000-0000-4000-8000-000000000014";
  await db.query(
    `insert into public.feed_cards (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload) values
     ($1, 'question', 'aprovado', $5, $6, 'fgv', $7::jsonb),
     ($2, 'question', 'aprovado', $5, $6, 'fgv', $8::jsonb),
     ($3, 'question', 'aprovado', $5, $6, 'fgv', $9::jsonb),
     ($4, 'question', 'aprovado', $5, $6, 'fgv', $10::jsonb)`,
    [
      cRecentErr, cOldErr, cRecentHit, cOldHit, disc1, nodeMastered,
      objectivePayload("err-6h", "FGV"),
      objectivePayload("err-13h", "FGV"),
      objectivePayload("hit-48h", "FGV"),
      objectivePayload("hit-80h", "FGV")
    ]
  );
  await db.query(
    `insert into public.user_card_interactions (user_id, card_id, is_correct, xp_earned, answered_at, feed_source) values
     ($1, $2, false, 0, now() - interval '6 hours', 'for_you'),
     ($1, $3, false, 0, now() - interval '13 hours', 'for_you'),
     ($1, $4, true, 10, now() - interval '48 hours', 'for_you'),
     ($1, $5, true, 10, now() - interval '80 hours', 'for_you')`,
    [cooldownUser, cRecentErr, cOldErr, cRecentHit, cOldHit]
  );

  await act(cooldownUser);
  const bucket4Queue = await one(
    "select public.get_for_you_queue(10, $1::uuid[]) as value",
    [[qFgv, qCespe, qCebraspe, qFcc]]
  );
  assert.equal(bucket4Queue.success, true);
  const bucket4Ids = bucket4Queue.cards.map(c => c.id);
  assert.ok(!bucket4Ids.includes(cRecentErr), "Erro recente (< 12h) não deve repetir no Balde 4");
  assert.ok(!bucket4Ids.includes(cRecentHit), "Acerto recente (< 72h) não deve repetir no Balde 4");
  assert.ok(bucket4Ids.includes(cOldErr), "Erro com > 12h pode reforçar no Balde 4");
  assert.ok(bucket4Ids.includes(cOldHit), "Acerto com > 72h pode reforçar no Balde 4");
  assert.ok(!bucket4Ids.includes(qFlash), "Política 1C segue bloqueando flashcard no Balde 4");

  // 8. submit_card_answer grava xp_earned real, agrega em user_daily_stats e unifica lives_count / lives com sync_user_daily_state
  await act(proUser);
  const hitEventId = randomUUID();
  const ansHit = await one(
    "select public.submit_card_answer($1::uuid, 'for_you', true, 1500, 'A', 'America/Sao_Paulo', $2::uuid, false, now()) as value",
    [qCespe, hitEventId]
  );
  assert.equal(ansHit.success, true, JSON.stringify(ansHit));
  assert.equal(ansHit.xp_awarded, 10);

  await reset();
  const interactionXp = await one("select xp_earned as value from public.user_card_interactions where client_event_id = $1::uuid", [hitEventId]);
  assert.equal(interactionXp, 10, "user_card_interactions.xp_earned deve receber valor real concedido");
  const dailyXp = await one("select coalesce(sum(xp_earned), 0)::int as value from public.user_daily_stats where user_id = $1::uuid", [proUser]);
  assert.equal(dailyXp, 22, "user_daily_stats.xp_earned deve somar 10 (setup) + 2 (explore) + 10 (for_you)");

  // Testar desconto e regeneração na mesma coluna canônica em usuário Free (modo com desconto de vidas ativo)
  await db.query("update papiragram_private.access_policy set enforce_freemium = false");
  await act(freeUser);
  const wrongFree = await one(
    "select public.submit_card_answer($1::uuid, 'for_you', false, 1800, 'B', 'America/Sao_Paulo', $2::uuid, false, now()) as value",
    [qFgv, randomUUID()]
  );
  assert.equal(wrongFree.success, true, JSON.stringify(wrongFree));
  assert.equal(wrongFree.lives_count, 4);

  await reset();
  const profileAfterWrong = (await db.query(
    "select lives, lives_count, last_life_lost_at from public.papiragram_profiles where user_id = $1::uuid",
    [freeUser]
  )).rows[0];
  assert.equal(profileAfterWrong.lives_count, 4);
  assert.equal(profileAfterWrong.lives, 4);
  assert.ok(profileAfterWrong.last_life_lost_at, "last_life_lost_at deve ser gravado ao descontar vida");

  // Simular passagem de 4h30 e rodar sync_user_daily_state
  await db.query(
    "update public.papiragram_profiles set last_life_lost_at = now() - interval '4 hours 30 minutes' where user_id = $1::uuid",
    [freeUser]
  );
  await act(freeUser);
  await db.query("select public.sync_user_daily_state('Free', null, 'America/Sao_Paulo')");
  await reset();
  const profileRegen = (await db.query(
    "select lives, lives_count from public.papiragram_profiles where user_id = $1::uuid",
    [freeUser]
  )).rows[0];
  assert.equal(profileRegen.lives_count, 5);
  assert.equal(profileRegen.lives, 5);
});
