const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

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
  `);

  const motorV2 = migration("20261211185838_motor_proficiencia_v2");
  const contracts = migration("20261211190322_contratos_motor_proficiencia_v2");
  await db.exec(migration("20261211141425_studio_editorial"));
  await db.exec("drop trigger if exists test_answer_day on public.user_card_interactions;");
  await db.exec(before(motorV2, "CREATE OR REPLACE FUNCTION public.submit_card_answer("));
  await db.exec(`
    create or replace trigger trg_papiragram_analytics_insert
    before insert on public.user_card_interactions
    for each row execute function public.accumulate_papiragram_analytics();
  `);
  await db.exec(contracts.slice(contracts.indexOf("create or replace function papiragram_private.on_card_invalidated()")));
  await db.exec(migration("20261211191030_pesos_quarentena_proficiencia_v2"));
  await db.exec(migration("20261211193055_content_factory_v2"));
  await db.exec(migration("20261211193956_factory_review_snapshot"));
  await db.exec(before(migration("20261211235110_canonical_taxonomy_order"),
    "CREATE OR REPLACE FUNCTION public.get_user_analytics_snapshot("));
  await db.exec(`
    create or replace function public.get_user_analytics_snapshot(p_exam_template_id uuid default null, p_days integer default 84, p_include_catalog boolean default false)
    returns jsonb language sql stable security definer set search_path = '' as $$
      select jsonb_build_object('disciplines', '[]'::jsonb, 'blind_spots', '[]'::jsonb);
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
  await db.exec(migration("20261214100000_fix_motores_fsrs_proficiency_feed"));
  // Reaplica para confirmar idempotência
  await db.exec(migration("20261214100000_fix_motores_fsrs_proficiency_feed"));

  return db;
}

function makePayload(tag, { banca = "PAPIRAGRAM", cognitiveTier = "memorizacao", enunciado } = {}) {
  return JSON.stringify({
    formato: "multipla_escolha",
    banca,
    cognitive_tier: cognitiveTier,
    enunciado: enunciado || ("Questão " + tag + " sobre regras constitucionais."),
    alternativas: [
      { id: "A", texto: "Correta " + tag },
      { id: "B", texto: "Errada " + tag }
    ],
    gabarito: "A",
    explicacao_curta: "Resumo " + tag,
    explicacao: { resumo: "Explicação " + tag }
  });
}

function loadFeedEngine() {
  const context = vm.createContext({
    window: {},
    self: {},
    Papiragram: {},
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    Map, Set, Array, Object, Number, String, Boolean, Math, Date, JSON, RegExp, URL, URLSearchParams, Intl
  });
  context.window = context;
  context.self = context;
  vm.runInContext(read("core/papiragram-contracts.js"), context, { filename: "core/papiragram-contracts.js" });
  vm.runInContext(read("core/papiragram-proficiency.js"), context, { filename: "core/papiragram-proficiency.js" });
  vm.runInContext(read("core/papiragram-feed-engine.js"), context, { filename: "core/papiragram-feed-engine.js" });
  return context.Papiragram.feedEngine;
}

test("Correções 1, 2 e 3 · FSRS após 12ª tentativa/dia, fechamento de Revisar sem premiar erro, repetições/Caderno/Salvos e replay_topic", { skip: !hasPglite }, async t => {
  const db = await setupDatabase(t);
  const one = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.value;
  const act = async (id = "", role = "authenticated") => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    if (role !== "postgres") await db.exec("set role " + role);
  };
  const reset = () => act("", "postgres");

  const uCap = randomUUID();
  const uRevErr = randomUUID();
  const uRevClose = randomUUID();
  const uRepeat = randomUUID();
  await db.query(
    `insert into auth.users (id, created_at, email_confirmed_at) values
     ($1, now() - interval '60 days', now()),
     ($2, now() - interval '60 days', now()),
     ($3, now() - interval '60 days', now()),
     ($4, now() - interval '60 days', now())`,
    [uCap, uRevErr, uRevClose, uRepeat]
  );
  await db.query(
    `insert into public.papiragram_profiles (user_id, is_pro, timezone) values
     ($1, true, 'America/Sao_Paulo'),
     ($2, true, 'America/Sao_Paulo'),
     ($3, true, 'America/Sao_Paulo'),
     ($4, true, 'America/Sao_Paulo')`,
    [uCap, uRevErr, uRevClose, uRepeat]
  );
  await db.query(
    `insert into papiragram_private.user_subscriptions (user_id, provider, period_key, status, current_period_start, current_period_end) values
     ($1::uuid, 'legacy', $1::text, 'active', '-infinity', 'infinity'),
     ($2::uuid, 'legacy', $2::text, 'active', '-infinity', 'infinity'),
     ($3::uuid, 'legacy', $3::text, 'active', '-infinity', 'infinity'),
     ($4::uuid, 'legacy', $4::text, 'active', '-infinity', 'infinity')`,
    [uCap, uRevErr, uRevClose, uRepeat]
  );

  const disc = randomUUID();
  const node = randomUUID();
  const tpl = randomUUID();
  await db.query("insert into public.exam_templates (id, title, is_active) values ($1, 'Edital Motores', true)", [tpl]);
  await db.query(
    `insert into public.taxonomy_nodes (id, parent_id, level, name, slug, sort_order) values
     ($1, null, 1, 'Direito Administrativo', 'direito-administrativo', 1),
     ($2, $1, 2, 'Atos Administrativos', 'atos-administrativos', 2)`,
    [disc, node]
  );
  await db.query("insert into public.exam_template_nodes (template_id, node_id, editorial_tier, priority_order) values ($1, $2, 'P1', 1)", [tpl, node]);
  await db.query("update public.papiragram_profiles set active_exam_template_id = $1", [tpl]);

  // 15 cards objetivos distintos no mesmo tópico
  const cards = [];
  for (let i = 0; i < 15; i++) {
    const cid = randomUUID();
    cards.push(cid);
    await db.query(
      `insert into public.feed_cards (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload)
       values ($1, 'question', 'aprovado', $2, $3, 'letra_lei', $4::jsonb)`,
      [cid, disc, node, makePayload("c-" + i)]
    );
  }

  // --- Cenário 1: Erro após a 12ª tentativa/dia reduz stability e antecipa due_date sem contar na Proficiência; acerto na 13ª não infla ---
  await act(uCap);
  const baseDay = new Date(Date.now() - 2 * 3600 * 1000);
  for (let i = 0; i < 12; i++) {
    const ts = new Date(baseDay.getTime() + i * 10000).toISOString();
    const r = await one(
      "select public.submit_card_answer($1::uuid, 'for_you', null, 20000, 'A', 'America/Sao_Paulo', $2::uuid, false, $3::timestamptz) as value",
      [cards[i], randomUUID(), ts]
    );
    assert.equal(r.success, true, "i=" + i + " res=" + JSON.stringify(r));
    assert.equal(r.is_proficiency_counted, true, "i=" + i + " res=" + JSON.stringify(r));
  }
  await reset();
  const fsrsAfter12 = (await db.query("select stability, lapses, due_date from public.user_node_fsrs where user_id = $1 and node_id = $2", [uCap, node])).rows[0];
  const topicAfter12 = await one("select analytics_topic as value from public.papiragram_topic_progress where user_id = $1 and node_id = $2", [uCap, node]);
  assert.equal(Number(topicAfter12.attempts), 12);
  assert.equal(Number(topicAfter12.daily_valid_count), 12);
  assert.ok(fsrsAfter12.stability > 1);

  // 13ª tentativa com ACERTO não infla nem Proficiência nem stability
  await act(uCap);
  const ts13 = new Date(baseDay.getTime() + 13 * 10000).toISOString();
  const r13 = await one(
    "select public.submit_card_answer($1::uuid, 'for_you', null, 20000, 'A', 'America/Sao_Paulo', $2::uuid, false, $3::timestamptz) as value",
    [cards[12], randomUUID(), ts13]
  );
  assert.equal(r13.is_proficiency_counted, false);
  await reset();
  const fsrsAfter13 = (await db.query("select stability, lapses from public.user_node_fsrs where user_id = $1 and node_id = $2", [uCap, node])).rows[0];
  const topicAfter13 = await one("select analytics_topic as value from public.papiragram_topic_progress where user_id = $1 and node_id = $2", [uCap, node]);
  assert.equal(Number(topicAfter13.attempts), 12, "13º acerto não pode incrementar attempts");
  assert.equal(fsrsAfter13.stability, fsrsAfter12.stability, "13º acerto não pode aumentar stability");

  // 14ª tentativa com ERRO mantém attempts=12, mas reduz stability e antecipa due_date imediata
  await act(uCap);
  const ts14 = new Date(baseDay.getTime() + 14 * 10000).toISOString();
  const r14 = await one(
    "select public.submit_card_answer($1::uuid, 'for_you', null, 20000, 'B', 'America/Sao_Paulo', $2::uuid, false, $3::timestamptz) as value",
    [cards[13], randomUUID(), ts14]
  );
  assert.equal(r14.is_proficiency_counted, false);
  assert.equal(r14.is_correct, false);
  await reset();
  const fsrsAfter14 = (await db.query("select stability, lapses, due_date, scheduled_days from public.user_node_fsrs where user_id = $1 and node_id = $2", [uCap, node])).rows[0];
  const topicAfter14 = await one("select analytics_topic as value from public.papiragram_topic_progress where user_id = $1 and node_id = $2", [uCap, node]);
  assert.equal(Number(topicAfter14.attempts), 12, "14º erro não pode incrementar attempts");
  assert.ok(fsrsAfter14.stability < fsrsAfter13.stability, "Erro após 12ª tentativa deve reduzir stability");
  assert.equal(fsrsAfter14.lapses, fsrsAfter13.lapses + 1);
  assert.equal(fsrsAfter14.scheduled_days, 0);
  assert.equal(new Date(fsrsAfter14.due_date).getTime(), new Date(ts14).getTime(), "Erro deve antecipar due_date imediata");

  // --- Cenário 2: Revisão vencida em dominado/perito (erro durante revisão reduz stability; fechar 2/3 com erro na 3ª não envia p_hit=true) ---
  const seedDominado = async userId => {
    const dueTs = new Date(Date.now() - 2 * 86400 * 1000).toISOString();
    const recent = [];
    for (let i = 0; i < 15; i++) {
      recent.push({
        at: new Date(Date.now() - (20 - i) * 86400 * 1000).toISOString(),
        n: i + 1,
        card_id: randomUUID(),
        correct: true,
        objective: true,
        difficulty: 2
      });
    }
    const state = {
      stage: "dominado",
      previous_stage: "dominado",
      stage_coverage_required: 12,
      attempts: 35,
      correct: 32,
      days: 8,
      first_day: "2026-11-01",
      last_day: "2026-12-10",
      span_days: 39,
      last: "2026-12-10T12:00:00Z",
      recent,
      review_since: dueTs,
      review_recent: []
    };
    await db.query("insert into public.papiragram_topic_progress values ($1, $2, $3::jsonb)", [userId, node, JSON.stringify(state)]);
    await db.query(
      `insert into public.user_node_fsrs (user_id, node_id, discipline_id, focus_state, stability, difficulty, reps, lapses, fsrs_state, due_date, last_review_at)
       values ($1, $2, $3, 'mastered', 10.0, 4.0, 8, 0, 2, $4::timestamptz, $4::timestamptz - interval '10 days')`,
      [userId, node, disc, dueTs]
    );
  };

  await seedDominado(uRevErr);
  await act(uRevErr);
  const errRev = await one(
    "select public.submit_card_answer($1::uuid, 'for_you', null, 20000, 'B', 'America/Sao_Paulo', $2::uuid, false, now() - interval '1 hour') as value",
    [cards[0], randomUUID()]
  );
  assert.equal(errRev.is_correct, false);
  await reset();
  const fsrsRevErr = (await db.query("select stability, lapses, scheduled_days, focus_state from public.user_node_fsrs where user_id = $1 and node_id = $2", [uRevErr, node])).rows[0];
  assert.ok(fsrsRevErr.stability < 10.0, "Erro durante revisão aberta deve reduzir stability");
  assert.equal(fsrsRevErr.lapses, 1);
  assert.equal(fsrsRevErr.scheduled_days, 0);
  assert.equal(fsrsRevErr.focus_state, "queued");

  await seedDominado(uRevClose);
  await act(uRevClose);
  const t1 = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const t2 = new Date(Date.now() - 20 * 60 * 1000).toISOString();
  const t3 = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  await one("select public.submit_card_answer($1::uuid, 'for_you', null, 20000, 'A', 'America/Sao_Paulo', $2::uuid, false, $3::timestamptz) as value", [cards[0], randomUUID(), t1]);
  await one("select public.submit_card_answer($1::uuid, 'for_you', null, 20000, 'A', 'America/Sao_Paulo', $2::uuid, false, $3::timestamptz) as value", [cards[1], randomUUID(), t2]);
  const rClose3 = await one("select public.submit_card_answer($1::uuid, 'for_you', null, 20000, 'B', 'America/Sao_Paulo', $2::uuid, false, $3::timestamptz) as value", [cards[2], randomUUID(), t3]);
  assert.equal(rClose3.is_correct, false);
  await reset();
  const fsrsClose = (await db.query("select stability, lapses, due_date, scheduled_days from public.user_node_fsrs where user_id = $1 and node_id = $2", [uRevClose, node])).rows[0];
  const topicClose = await one("select analytics_topic as value from public.papiragram_topic_progress where user_id = $1 and node_id = $2", [uRevClose, node]);
  assert.equal(topicClose.review_completed, true, "Fechou 2/3 no motor de proficiência");
  assert.ok(fsrsClose.stability < 10.0, "Fechar 2/3 com erro na 3ª tentativa não pode enviar p_hit=true para schedule_topic");
  assert.equal(fsrsClose.lapses, 1);
  assert.equal(fsrsClose.scheduled_days, 0);
  assert.equal(new Date(fsrsClose.due_date).getTime(), new Date(t3).getTime());

  // --- Cenário 3: Re-responder questão via caderno_erros, salvos ou repetição na janela de 20 não infla Proficiência nem FSRS, mas atualiza user_error_notebook ---
  await act(uRepeat);
  const errAt = new Date(Date.now() - 36 * 3600 * 1000).toISOString();
  const rFirstErr = await one(
    "select public.submit_card_answer($1::uuid, 'for_you', null, 20000, 'B', 'America/Sao_Paulo', $2::uuid, false, $3::timestamptz) as value",
    [cards[0], randomUUID(), errAt]
  );
  assert.equal(rFirstErr.is_proficiency_counted, true);
  assert.equal(rFirstErr.is_correct, false);
  await reset();
  const fsrsBeforeRepeat = (await db.query("select stability from public.user_node_fsrs where user_id = $1 and node_id = $2", [uRepeat, node])).rows[0];
  const topicBeforeRepeat = await one("select analytics_topic as value from public.papiragram_topic_progress where user_id = $1 and node_id = $2", [uRepeat, node]);
  assert.equal(Number(topicBeforeRepeat.recent_accuracy_pct), 0);
  assert.equal(Number(topicBeforeRepeat.attempts), 1);

  // 3a) Repetição do mesmo card_id em for_you na janela recente de 20 não infla nem Proficiência nem FSRS
  await act(uRepeat);
  const rRepeatSame = await one(
    "select public.submit_card_answer($1::uuid, 'for_you', null, 20000, 'A', 'America/Sao_Paulo', $2::uuid, false, now() - interval '25 hours') as value",
    [cards[0], randomUUID()]
  );
  assert.equal(rRepeatSame.is_proficiency_counted, false);
  await reset();
  const fsrsAfterSame = (await db.query("select stability from public.user_node_fsrs where user_id = $1 and node_id = $2", [uRepeat, node])).rows[0];
  const topicAfterSame = await one("select analytics_topic as value from public.papiragram_topic_progress where user_id = $1 and node_id = $2", [uRepeat, node]);
  assert.equal(Number(topicAfterSame.recent_accuracy_pct), 0, "Repetição do mesmo card_id na janela de 20 não infla recent_accuracy_pct");
  assert.equal(Number(topicAfterSame.attempts), 1);
  assert.equal(fsrsAfterSame.stability, fsrsBeforeRepeat.stability, "Repetição do mesmo card_id não estende stability FSRS");

  // 3b) Re-resposta via caderno_erros (achievementContext.mode='errors') com outro card errado, recuperando user_error_notebook sem inflar Proficiência nem FSRS
  await act(uRepeat);
  const rSecondErr = await one(
    "select public.submit_card_answer($1::uuid, 'for_you', null, 20000, 'B', 'America/Sao_Paulo', $2::uuid, false, $3::timestamptz) as value",
    [cards[1], randomUUID(), errAt]
  );
  assert.equal(rSecondErr.is_proficiency_counted, true);
  const rNotebookHit = await one(
    `select public.submit_card_answer($1::uuid, 'explore', null, 20000, 'A', 'America/Sao_Paulo', $2::uuid, false, now() - interval '1 hour', '{"mode":"errors"}'::jsonb) as value`,
    [cards[1], randomUUID()]
  );
  assert.equal(rNotebookHit.is_proficiency_counted, false);
  assert.equal(rNotebookHit.error_recovered, true, "Caderno de Erros deve seguir resolvendo user_error_notebook normalmente");

  // 3c) Re-resposta via salvos (achievementContext.mode='saved') em card novo salvo também não infla Proficiência nem FSRS
  const rSavedHit = await one(
    `select public.submit_card_answer($1::uuid, 'explore', null, 20000, 'A', 'America/Sao_Paulo', $2::uuid, false, now() - interval '30 minutes', '{"mode":"saved"}'::jsonb) as value`,
    [cards[2], randomUUID()]
  );
  assert.equal(rSavedHit.is_proficiency_counted, false);

  await reset();
  const topicAfterModes = await one("select analytics_topic as value from public.papiragram_topic_progress where user_id = $1 and node_id = $2", [uRepeat, node]);
  const fsrsAfterModes = (await db.query("select stability from public.user_node_fsrs where user_id = $1 and node_id = $2", [uRepeat, node])).rows[0];
  const nbRow = (await db.query("select resolved_at from public.user_error_notebook where user_id = $1 and card_id = $2", [uRepeat, cards[1]])).rows[0];
  assert.ok(nbRow.resolved_at, "user_error_notebook deve estar resolvido");
  assert.equal(Number(topicAfterModes.attempts), 2);
  assert.equal(Number(topicAfterModes.recent_accuracy_pct), 0);
  assert.ok(fsrsAfterModes.stability <= fsrsBeforeRepeat.stability, "caderno_erros/salvos não podem estender stability");

  // 3d) replay_topic reproduz exatamente o mesmo estado após anulação de card irrelevante
  const preReplayTopic = topicAfterModes;
  const preReplayStability = fsrsAfterModes.stability;
  await db.query("select papiragram_private.replay_topic($1::uuid, $2::uuid)", [uRepeat, node]);
  const postReplayTopic = await one("select analytics_topic as value from public.papiragram_topic_progress where user_id = $1 and node_id = $2", [uRepeat, node]);
  const postReplayStability = await one("select stability as value from public.user_node_fsrs where user_id = $1 and node_id = $2", [uRepeat, node]);
  assert.equal(Number(postReplayTopic.attempts), Number(preReplayTopic.attempts));
  assert.equal(Number(postReplayTopic.recent_accuracy_pct), Number(preReplayTopic.recent_accuracy_pct));
  assert.equal(postReplayStability, preReplayStability);
});

test("Correções 4, 5 e 6 · Edital ativo em due_revisions/reinforce_cards, dificuldade por estágio e concept_key na volta do FSRS", { skip: !hasPglite }, async t => {
  const db = await setupDatabase(t);
  const one = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.value;
  const act = async (id = "", role = "authenticated") => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    if (role !== "postgres") await db.exec("set role " + role);
  };
  const reset = () => act("", "postgres");

  const user = randomUUID();
  await db.query("insert into auth.users (id, created_at, email_confirmed_at) values ($1, now() - interval '30 days', now())", [user]);
  await db.query("insert into public.papiragram_profiles (user_id, is_pro) values ($1, true)", [user]);

  const disc1 = randomUUID();
  const disc2 = randomUUID();
  const nodeOld = randomUUID();
  const nodeNew = randomUUID();
  const tplOld = randomUUID();
  const tplNew = randomUUID();

  await db.query("insert into public.exam_templates (id, title, is_active) values ($1, 'Edital Antigo', true), ($2, 'Edital Novo', true)", [tplOld, tplNew]);
  await db.query(
    `insert into public.taxonomy_nodes (id, parent_id, level, name, slug, sort_order) values
     ($1, null, 1, 'Dir. Tributário', 'tributario', 1),
     ($2, null, 1, 'Dir. Constitucional', 'constitucional', 2),
     ($3, $1, 2, 'Tributo Antigo', 'tributo-antigo', 3),
     ($4, $2, 2, 'Direitos Fundamentais', 'direitos-fundamentais', 4)`,
    [disc1, disc2, nodeOld, nodeNew]
  );
  await db.query(
    `insert into public.exam_template_nodes (template_id, node_id, editorial_tier, priority_order) values
     ($1, $3, 'P1', 1),
     ($2, $4, 'P1', 1)`,
    [tplOld, tplNew, nodeOld, nodeNew]
  );
  // Usuário trocou de edital para tplNew, mas tem FSRS vencido em nodeOld (do tplOld)
  await db.query("update public.papiragram_profiles set active_exam_template_id = $1 where user_id = $2", [tplNew, user]);
  await db.query(
    `insert into public.user_node_fsrs (user_id, node_id, discipline_id, focus_state, stability, due_date)
     values ($1, $2, $3, 'active', 2.0, now() - interval '2 days')`,
    [user, nodeOld, disc1]
  );

  const cardOld = randomUUID();
  const cardOldReinforce = randomUUID();
  await db.query(
    `insert into public.feed_cards (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload)
     values ($1, 'question', 'aprovado', $3, $4, 'letra_lei', $5::jsonb),
            ($2, 'question', 'aprovado', $3, $4, 'letra_lei', $6::jsonb)`,
    [cardOld, cardOldReinforce, disc1, nodeOld, makePayload("old-edital"), makePayload("old-reinforce")]
  );

  // Cards em nodeNew (edital ativo): 1 N1, 1 N2 cebraspe, 1 N3 fgv (criado mais recentemente para testar que não fura para novo!)
  const cN1 = randomUUID();
  const cN2 = randomUUID();
  const cN3 = randomUUID();
  await db.query(
    `insert into public.feed_cards (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, concept_key, content_payload, created_at) values
     ($1, 'question', 'aprovado', $4, $5, 'letra_lei', 'conceito_a', $6::jsonb, now() - interval '3 hours'),
     ($2, 'question', 'aprovado', $4, $5, 'cebraspe', 'conceito_b', $7::jsonb, now() - interval '2 hours'),
     ($3, 'question', 'aprovado', $4, $5, 'fgv', 'conceito_c', $8::jsonb, now() - interval '1 hour')`,
    [
      cN1, cN2, cN3, disc2, nodeNew,
      makePayload("n1", { cognitiveTier: "memorizacao" }),
      makePayload("n2", { cognitiveTier: "atencao" }),
      makePayload("n3", { cognitiveTier: "caso_concreto" })
    ]
  );

  // --- Cenário 4 + 5a: edital antigo excluído de due_revisions/reinforce_cards; estágio novo/descoberta recebe N1 antes de N2 e N3 ---
  await db.query(
    "insert into public.user_active_nodes (user_id, node_id, discipline_id, template_id) values ($1, $2, $3, $4)",
    [user, nodeNew, disc2, tplNew]
  );
  await act(user);
  const qNovo = await one("select public.get_for_you_queue(10, ARRAY[]::uuid[]) as value");
  assert.equal(qNovo.success, true);
  assert.equal(qNovo.template_id, tplNew);
  const idsNovo = qNovo.cards.map(c => c.id);
  assert.ok(!idsNovo.includes(cardOld), "Edital antigo não pode vazar via due_revisions ou reinforce_cards");
  assert.ok(!idsNovo.includes(cardOldReinforce), "Edital antigo não pode vazar via reinforce_cards");
  assert.deepEqual(idsNovo, [cN1, cN2, cN3], "Estágio novo deve ordenar N1 -> N2 -> N3 sem mandar N3 na frente");

  // Mesmo quando todas as questões do edital ativo estão excluídas, reinforce_cards não pode puxar card de edital antigo
  const qReinforceOnly = await one("select public.get_for_you_queue(10, $1::uuid[]) as value", [[cN1, cN2, cN3]]);
  assert.deepEqual(qReinforceOnly.cards, [], "reinforce_cards não deve retornar cards fora do v_template_id ativo");

  // --- Cenário 5a.2: estágio consolidacao com recent saturado em N1 reequilibra para N2/N3 (40/40/20) ---
  await reset();
  const skewedRecent = Array.from({ length: 15 }, (_, idx) => ({ difficulty: 1, correct: true, objective: true, n: idx + 1 }));
  await db.query(
    `insert into public.papiragram_topic_progress (user_id, node_id, analytics_topic)
     values ($1, $2, $3::jsonb)
     on conflict (user_id, node_id) do update set analytics_topic = excluded.analytics_topic`,
    [user, nodeNew, JSON.stringify({ stage: "consolidacao", recent: skewedRecent })]
  );
  await act(user);
  const qConsolidacao = await one("select public.get_for_you_queue(10, ARRAY[]::uuid[]) as value");
  assert.notEqual(qConsolidacao.cards[0].id, cN1, "Consolidação saturada em N1 deve priorizar N2/N3 para equilibrar");

  // --- Cenário 5b: estágio dominado/perito recebe N2/N3 (fgv/fcc_outras/cebraspe) antes de N1 ---
  await reset();
  await db.query(
    `insert into public.papiragram_topic_progress (user_id, node_id, analytics_topic)
     values ($1, $2, '{"stage":"dominado","recent":[]}'::jsonb)
     on conflict (user_id, node_id) do update set analytics_topic = excluded.analytics_topic`,
    [user, nodeNew]
  );
  await act(user);
  const qDominado = await one("select public.get_for_you_queue(10, ARRAY[]::uuid[]) as value");
  assert.deepEqual(qDominado.cards.map(c => c.id), [cN3, cN2, cN1], "Estágio dominado deve priorizar N3/N2 antes de N1");

  // --- Cenário 6: na volta do FSRS (due_revisions), priorizar concept_key com erro recente antes de outras questões do mesmo node_id ---
  await reset();
  await db.query(
    `insert into public.user_node_fsrs (user_id, node_id, discipline_id, focus_state, stability, due_date)
     values ($1, $2, $3, 'queued', 3.0, now() - interval '1 hour')
     on conflict (user_id, node_id) do update set due_date = excluded.due_date, stability = excluded.stability`,
    [user, nodeNew, disc2]
  );
  // Card já errado há 2h (em cooldown de 12h) com concept_key = 'conceito_a', enquanto cN1 também tem 'conceito_a'
  const cErrPast = randomUUID();
  await db.query(
    `insert into public.feed_cards (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, concept_key, content_payload)
     values ($1, 'question', 'aprovado', $2, $3, 'fgv', 'conceito_a', $4::jsonb)`,
    [cErrPast, disc2, nodeNew, makePayload("err-conceito-a", { cognitiveTier: "caso_concreto" })]
  );
  await db.query(
    `insert into public.user_card_interactions (user_id, card_id, node_id, is_correct, answered_at, feed_source)
     values ($1, $2, $3, false, now() - interval '2 hours', 'for_you')`,
    [user, cErrPast, nodeNew]
  );

  await act(user);
  const qConcept = await one("select public.get_for_you_queue(10, ARRAY[]::uuid[]) as value");
  assert.equal(qConcept.cards[0].id, cN1, "due_revisions deve priorizar questão com mesmo concept_key do erro recente");
});

test("Correção 5 e 6 (Cliente) · scoreCard e rankCards alinham dificuldade ao estágio e balanceiam consolidação por recent", () => {
  const engine = loadFeedEngine();
  const cN1 = { id: "q1", card_type: "question", discipline_id: "d1", primary_node_id: "n1", difficulty_tier: "letra_lei", concept_key: "c1", content_payload: { cognitive_tier: "memorizacao", enunciado: "Curta." } };
  const cN2 = { id: "q2", card_type: "question", discipline_id: "d1", primary_node_id: "n1", difficulty_tier: "cebraspe", concept_key: "c2", content_payload: { cognitive_tier: "atencao", enunciado: "Média." } };
  const cN3 = { id: "q3", card_type: "question", discipline_id: "d1", primary_node_id: "n1", difficulty_tier: "fgv", concept_key: "c3", content_payload: { cognitive_tier: "caso_concreto", enunciado: "Caso longo." } };

  // Novo -> N1, N2, N3
  const novoRanked = engine.rankCards([{ card: cN3 }, { card: cN2 }, { card: cN1 }], {
    snapshot: { disciplines: [{ id: "d1", topics: [{ node_id: "n1", proficiency_level: "novo" }] }] }
  });
  assert.deepEqual(novoRanked.map(r => r.entry.card.id), ["q1", "q2", "q3"]);

  // Dominado -> N3, N2, N1
  const domRanked = engine.rankCards([{ card: cN1 }, { card: cN2 }, { card: cN3 }], {
    snapshot: { disciplines: [{ id: "d1", topics: [{ node_id: "n1", proficiency_level: "dominado" }] }] }
  });
  assert.deepEqual(domRanked.map(r => r.entry.card.id), ["q3", "q2", "q1"]);

  // Consolidação com recent lotado de N1 usa fallback de snapshot.client_context.topics[n1].recent para puxar N2/N3
  const consRanked = engine.rankCards([{ card: cN1 }, { card: cN2 }, { card: cN3 }], {
    snapshot: {
      disciplines: [{ id: "d1", topics: [{ node_id: "n1", proficiency_level: "consolidacao" }] }],
      client_context: { topics: { n1: { recent: Array.from({ length: 15 }, () => ({ difficulty: 1, correct: true, objective: true })) } } }
    }
  });
  assert.notEqual(consRanked[0].entry.card.id, "q1", "Consolidação saturada em N1 deve priorizar N2/N3");

  // needs_review + recentErrorConcepts prioriza concept_key com erro recente
  const revRanked = engine.rankCards([{ card: cN3 }, { card: cN2 }], {
    snapshot: { disciplines: [{ id: "d1", topics: [{ node_id: "n1", proficiency_level: "dominado", needs_review: true }] }] },
    recentErrorConcepts: new Map([["n1", new Set(["c2"])]])
  });
  assert.equal(revRanked[0].entry.card.id, "q2");
});
