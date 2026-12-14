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

function loadFeedEngine() {
  const storage = new Map();
  const context = {
    Map, Set, Date, Math, Array, Number, String, Boolean, Object, JSON,
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k)
    }
  };
  context.window = context;
  context.globalThis = context;
  context.Papiragram = {};
  vm.createContext(context);
  vm.runInContext(read("core/papiragram-contracts.js"), context);
  vm.runInContext(read("core/papiragram-proficiency.js"), context);
  vm.runInContext(read("core/papiragram-feed-engine.js"), context);
  return context.Papiragram.feedEngine;
}

function makeQuestion(id, { nodeId, discId, conceptKey = null, tier = "cebraspe" } = {}) {
  return {
    id,
    card_type: "question",
    status: "aprovado",
    discipline_id: discId,
    primary_node_id: nodeId,
    concept_key: conceptKey,
    difficulty_tier: tier,
    content_payload: {
      enunciado: "Enunciado da questão " + id,
      formato: "certo_errado",
      alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }],
      gabarito: "C"
    }
  };
}

test("Sanduíche direto (objectiveOnly = true): agenda validação +180 para 2 posições à frente sem conflitar com -350", async () => {
  const engine = loadFeedEngine();
  const disc1 = randomUUID();
  const node1 = randomUUID();
  const disc2 = randomUUID();
  const node2 = randomUUID();

  const qOrigin = makeQuestion(randomUUID(), { nodeId: node1, discId: disc1, conceptKey: "conceito-x" });
  const qVal = makeQuestion(randomUUID(), { nodeId: node1, discId: disc1, conceptKey: "conceito-x", tier: "fgv" });
  const qOther1 = makeQuestion(randomUUID(), { nodeId: node2, discId: disc2, conceptKey: "conceito-y" });
  const qOther2 = makeQuestion(randomUUID(), { nodeId: node2, discId: disc2, conceptKey: "conceito-z" });
  const qSameNode = makeQuestion(randomUUID(), { nodeId: node1, discId: disc1, conceptKey: "conceito-outro" });
  const carousel = {
    id: randomUUID(),
    card_type: "carousel",
    status: "aprovado",
    discipline_id: disc1,
    primary_node_id: node1,
    concept_key: "conceito-x",
    content_payload: { title: "Teoria", slides: [] }
  };

  let pairCalls = 0;
  const api = {
    async getSandwichPair({ cardId }) {
      pairCalls++;
      assert.equal(cardId, qOrigin.id);
      return { success: true, reinforcement: carousel, validation: qVal };
    }
  };
  const today = new Date().toISOString().slice(0, 10);
  const analytics = {
    getSnapshot: () => ({
      client_context: { today, timezone: "America/Sao_Paulo", topics: {} },
      disciplines: [
        { id: disc1, topics: [{ node_id: node1, priority_tier: "P1", proficiency_level: "descoberta", daily_valid_count: 12, study_date: today }] },
        { id: disc2, topics: [{ node_id: node2, priority_tier: "P1", proficiency_level: "descoberta", daily_valid_count: 0, study_date: today }] }
      ]
    }),
    getNextLevelProgress: () => 20
  };

  const adaptive = engine.createAdaptiveQueue(api, analytics);
  adaptive.setContext({ user_id: "u1", active_exam_template_id: "t1" });
  adaptive.setObjectiveOnly(true);

  const pending = [{ card: qOrigin }, { card: qOther1 }, { card: qOther2 }, { card: qSameNode }];
  await adaptive.prepare(pending);

  // Exibe qOrigin (posição 1) e erra
  adaptive.shown(qOrigin, true);
  adaptive.answer(false);

  assert.equal(adaptive.reinforceFromMemory(pending, qOrigin), false);
  assert.equal(adaptive.scheduleDirectValidation(qOrigin), true);
  const injected = await adaptive.fetchReinforcement(qOrigin);
  assert.equal(injected, null);
  assert.equal(pairCalls, 1);

  // Próximas 2 posições: validação ainda não está pronta (deferred), nenhum carrossel injetado
  const pick1 = adaptive.pick(pending);
  assert.ok(pick1);
  assert.notEqual(pick1.card.id, qVal.id);
  assert.notEqual(pick1.card.card_type, "carousel");
  adaptive.shown(pick1.card, true);

  const pick2 = adaptive.pick(pending);
  assert.ok(pick2);
  assert.notEqual(pick2.card.id, qVal.id);
  adaptive.shown(pick2.card, true);

  // 2 posições à frente (position === 3): qVal deve ser escolhida mesmo com node1 saturado (12/dia, -350)!
  const pick3 = adaptive.pick(pending);
  assert.ok(pick3);
  assert.equal(pick3.card.id, qVal.id);
  assert.equal(pick3.adaptiveReason, "validation");
});

test("Sanduíche clássico (objectiveOnly = false): preserva injeção de reforço teórico e validação após leitura", async () => {
  const engine = loadFeedEngine();
  const disc1 = randomUUID();
  const node1 = randomUUID();
  const qOrigin = makeQuestion(randomUUID(), { nodeId: node1, discId: disc1, conceptKey: "conceito-a" });
  const qVal = makeQuestion(randomUUID(), { nodeId: node1, discId: disc1, conceptKey: "conceito-a" });
  const qOther1 = makeQuestion(randomUUID(), { nodeId: node1, discId: disc1, conceptKey: "conceito-b" });
  const qOther2 = makeQuestion(randomUUID(), { nodeId: node1, discId: disc1, conceptKey: "conceito-c" });
  const carousel = {
    id: randomUUID(),
    card_type: "carousel",
    status: "aprovado",
    discipline_id: disc1,
    primary_node_id: node1,
    concept_key: "conceito-a",
    content_payload: { title: "Carrossel", slides: [] }
  };

  const api = {
    async getSandwichPair() {
      return { success: true, reinforcement: carousel, validation: qVal };
    }
  };
  const adaptive = engine.createAdaptiveQueue(api, null);
  adaptive.setContext({ user_id: "u1", active_exam_template_id: "t1" });
  adaptive.setObjectiveOnly(false);

  const pending = [{ card: qOrigin }, { card: qOther1 }, { card: qOther2 }];
  adaptive.shown(qOrigin, true);
  adaptive.answer(false);

  const candidate = await adaptive.fetchReinforcement(qOrigin);
  assert.equal(candidate?.id, carousel.id);
  assert.equal(adaptive.inject(pending, qOrigin, candidate), true);

  const next = adaptive.pick(pending);
  assert.equal(next.card.id, carousel.id);
  assert.equal(next.reinforces.id, qOrigin.id);

  adaptive.shown(next.card, true);
  adaptive.readReinforcement(next);

  const after1 = adaptive.pick(pending);
  assert.notEqual(after1.card.id, qVal.id);
  adaptive.shown(after1.card, true);

  const after2 = adaptive.pick(pending);
  assert.notEqual(after2.card.id, qVal.id);
  adaptive.shown(after2.card, true);

  const after3 = adaptive.pick(pending);
  assert.equal(after3.card.id, qVal.id);
  assert.equal(after3.adaptiveReason, "validation");
});

test("Sessão longa: quando os 4 assuntos em foco saturam 12/dia, rankCards prioriza novos assuntos sem travar", () => {
  const engine = loadFeedEngine();
  const today = new Date().toISOString().slice(0, 10);
  const disc = randomUUID();
  const n1 = randomUUID();
  const n2 = randomUUID();
  const qSaturated = makeQuestion(randomUUID(), { nodeId: n1, discId: disc });
  const qFresh = makeQuestion(randomUUID(), { nodeId: n2, discId: disc });

  const snapshot = {
    client_context: { today, timezone: "America/Sao_Paulo", topics: {} },
    disciplines: [{
      id: disc,
      topics: [
        { node_id: n1, priority_tier: "P1", proficiency_level: "descoberta", daily_valid_count: 12, study_date: today },
        { node_id: n2, priority_tier: "P2", proficiency_level: "novo", daily_valid_count: 0, study_date: today }
      ]
    }]
  };

  const ranked = engine.rankCards([{ card: qSaturated }, { card: qFresh }], { snapshot, now: Date.now() });
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].entry.card.id, qFresh.id);
  assert.equal(ranked[0].quotaCapped, false);
  assert.equal(ranked[1].entry.card.id, qSaturated.id);
  assert.equal(ranked[1].quotaCapped, true);
});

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
  `);

  await db.exec(migration("20261211185838_motor_proficiencia_v2"));
  await db.exec(migration("20261213180000_onda1_onboarding_foco_adaptativo"));

  const onda2 = migration("20261213190000_onda2_feed_banca_metricas");
  await db.exec(before(onda2, "DROP TRIGGER IF EXISTS trg_papiragram_onboarding_audit"));
  await db.exec(onda2.slice(onda2.indexOf("CREATE OR REPLACE FUNCTION public.get_for_you_queue")));

  await db.exec(migration("20261213240000_estabilizacao_pre_pausa"));
  await db.exec(migration("20261214100000_fix_motores_fsrs_proficiency_feed"));
  await db.exec(migration("20261214110000_focus4_e_sanduiche_direto"));

  await db.exec(`
    ALTER TABLE public.user_card_interactions ADD COLUMN IF NOT EXISTS answer_mode text;
    CREATE OR REPLACE FUNCTION papiragram_private.objective_questions_only() RETURNS boolean LANGUAGE sql IMMUTABLE AS $$ SELECT true; $$;
    CREATE OR REPLACE FUNCTION papiragram_private.factory_v2_catalog_only() RETURNS boolean LANGUAGE sql IMMUTABLE AS $$ SELECT false; $$;
    CREATE OR REPLACE FUNCTION papiragram_private.freemium_enabled() RETURNS boolean LANGUAGE sql IMMUTABLE AS $$ SELECT false; $$;
    CREATE OR REPLACE FUNCTION papiragram_private.is_pro(p_user uuid) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$ SELECT true; $$;
    CREATE OR REPLACE FUNCTION papiragram_private.consume_card(p_user uuid, p_card uuid, p_type text, p_source text, p_day date)
      RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$ SELECT '{"success":true}'::jsonb; $$;
    CREATE OR REPLACE FUNCTION public.papiragram_card_matches_catalog_policy(
      p_card_type text, p_payload jsonb, p_dossier_id uuid, p_obj_only boolean, p_v2_only boolean
    ) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
      SELECT CASE WHEN p_obj_only THEN p_card_type = 'question' ELSE true END;
    $$;
    CREATE OR REPLACE FUNCTION public.papiragram_normalize_banca(p_value text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
      SELECT upper(trim(p_value));
    $$;
    CREATE OR REPLACE FUNCTION public.papiragram_question_level(p_tier text, p_payload jsonb) RETURNS smallint LANGUAGE sql IMMUTABLE AS $$
      SELECT CASE lower(coalesce(p_tier, ''))
        WHEN 'fgv' THEN 3 WHEN 'dificil' THEN 3 WHEN 'caso_concreto' THEN 3
        WHEN 'letra_lei' THEN 1 WHEN 'facil' THEN 1 WHEN 'memorizacao' THEN 1
        ELSE 2
      END::smallint;
    $$;
    CREATE OR REPLACE FUNCTION public.resolve_safe_tz(p_req text, p_prof text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
      SELECT coalesce(nullif(p_req, ''), nullif(p_prof, ''), 'America/Sao_Paulo');
    $$;
    CREATE OR REPLACE FUNCTION papiragram_private.sao_paulo_day(p_ts timestamptz) RETURNS date LANGUAGE sql IMMUTABLE AS $$
      SELECT (p_ts AT TIME ZONE 'America/Sao_Paulo')::date;
    $$;
  `);

  return db;
}

test("Banco: Foco de 4 assuntos, giro automático em Consolidação/sessão longa e métricas do Sanduíche", { skip: !hasPglite }, async t => {
  const db = await setupDatabase(t);
  const userId = randomUUID();
  const templateId = randomUUID();
  const discId = randomUUID();
  const nodes = Array.from({ length: 10 }, () => randomUUID());

  await db.query("insert into auth.users (id, created_at, email_confirmed_at) values ($1, now() - interval '30 days', now())", [userId]);
  await db.query("insert into public.papiragram_profiles (user_id, active_exam_template_id, timezone) values ($1, $2, 'America/Sao_Paulo')", [userId, templateId]);
  await db.query("insert into public.exam_templates (id, title, is_active) values ($1, 'Edital Teste', true)", [templateId]);
  await db.query("insert into public.taxonomy_nodes (id, level, name, slug) values ($1, 1, 'Direito Administrativo', 'direito-administrativo')", [discId]);

  const cardToNode = new Map();
  for (let i = 0; i < nodes.length; i++) {
    const nodeId = nodes[i];
    const tier = i < 4 ? "P1" : i < 7 ? "P2" : "P3";
    await db.query("insert into public.taxonomy_nodes (id, parent_id, level, name, slug, sort_order) values ($1, $2, 2, $3, $4, $5)",
      [nodeId, discId, "Assunto " + (i + 1), "assunto-" + (i + 1), i + 1]);
    await db.query("insert into public.exam_template_nodes (template_id, node_id, editorial_tier, priority_order) values ($1, $2, $3, $4)",
      [templateId, nodeId, tier, i + 1]);
    await db.query("insert into public.user_active_nodes (user_id, node_id, discipline_id, template_id) values ($1, $2, $3, $4)",
      [userId, nodeId, discId, templateId]);

    for (let q = 0; q < 6; q++) {
      const cardId = randomUUID();
      cardToNode.set(cardId, nodeId);
      await db.query(
        `insert into public.feed_cards (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, concept_key, content_payload)
         values ($1, 'question', 'aprovado', $2, $3, 'cebraspe', $4, $5::jsonb)`,
        [cardId, discId, nodeId, "concept-" + i, JSON.stringify({
          enunciado: "Questão " + i + "-" + q,
          formato: "certo_errado",
          alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }],
          gabarito: "C"
        })]
      );
    }
  }

  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);

  // 1. Primeira chamada: ativa exatamente os 4 primeiros assuntos (P1) e retorna apenas cards desses 4 assuntos
  const q1 = await db.query("select public.get_for_you_queue(10, '{}'::uuid[]) as res");
  assert.equal(q1.rows[0].res.success, true);
  assert.equal(q1.rows[0].res.cards.length, 10);
  const activeRes1 = await db.query("select node_id from public.user_node_fsrs where user_id = $1 and focus_state = 'active'", [userId]);
  assert.equal(activeRes1.rows.length, 4);
  const activeSet1 = new Set(activeRes1.rows.map(r => r.node_id));
  for (let i = 0; i < 4; i++) assert.ok(activeSet1.has(nodes[i]));
  for (const c of q1.rows[0].res.cards) assert.ok(activeSet1.has(c.primary_node_id));

  // 2. Assunto 1 atinge Consolidação -> gira automaticamente para o Assunto 5 (index 4)
  await db.query(
    `insert into public.papiragram_topic_progress (user_id, node_id, analytics_topic)
     values ($1, $2, '{"stage":"consolidacao"}'::jsonb)`,
    [userId, nodes[0]]
  );
  const q2 = await db.query("select public.get_for_you_queue(10, '{}'::uuid[]) as res");
  assert.equal(q2.rows[0].res.cards.length, 10);
  const activeRes2 = await db.query("select node_id from public.user_node_fsrs where user_id = $1 and focus_state = 'active'", [userId]);
  const activeSet2 = new Set(activeRes2.rows.map(r => r.node_id));
  assert.equal(activeSet2.size, 4);
  assert.equal(activeSet2.has(nodes[0]), false);
  assert.ok(activeSet2.has(nodes[4]));

  // 3. Sessão longa: os 4 assuntos em foco saturam 12/dia -> escape_cards alimenta com os próximos assuntos sem travar
  const todayRes = await db.query("select (now() AT TIME ZONE 'America/Sao_Paulo')::date as d");
  const today = todayRes.rows[0].d;
  for (const nid of activeSet2) {
    await db.query(
      `insert into public.papiragram_topic_day (user_id, node_id, study_date, valid_count)
       values ($1, $2, $3, 12)
       on conflict (user_id, node_id, study_date) do update set valid_count = 12`,
      [userId, nid, today]
    );
  }
  const q3 = await db.query("select public.get_for_you_queue(10, '{}'::uuid[]) as res");
  assert.equal(q3.rows[0].res.cards.length, 10);
  const escapedNodes = new Set(q3.rows[0].res.cards.map(c => c.primary_node_id));
  for (const nid of escapedNodes) assert.equal(activeSet2.has(nid), false);

  // 4. Métricas do Sanduíche em submit_card_answer: erro ativa needs_sandwich_reinforcement, acerto seguinte conta 1/1 e limpa
  const nodeTarget = nodes[1];
  const cardsNode = await db.query("select id from public.feed_cards where primary_node_id = $1 order by id limit 3", [nodeTarget]);
  const [cErr, cVal, cAfter] = cardsNode.rows.map(r => r.id);

  await db.query(
    "select public.submit_card_answer($1, 'for_you', false, 5000, 'E', 'America/Sao_Paulo', $2, false, now())",
    [cErr, randomUUID()]
  );
  const fsrsAfterErr = await db.query("select needs_sandwich_reinforcement from public.user_node_fsrs where user_id = $1 and node_id = $2", [userId, nodeTarget]);
  assert.equal(fsrsAfterErr.rows[0].needs_sandwich_reinforcement, true);

  await db.query(
    "select public.submit_card_answer($1, 'for_you', true, 4000, 'C', 'America/Sao_Paulo', $2, false, now() + interval '1 second')",
    [cVal, randomUUID()]
  );
  const stats1 = await db.query("select sandwich_total, sandwich_recovered from public.user_daily_stats where user_id = $1 and stat_date = $2", [userId, today]);
  assert.equal(stats1.rows[0].sandwich_total, 1);
  assert.equal(stats1.rows[0].sandwich_recovered, 1);

  const fsrsAfterVal = await db.query("select needs_sandwich_reinforcement from public.user_node_fsrs where user_id = $1 and node_id = $2", [userId, nodeTarget]);
  assert.equal(fsrsAfterVal.rows[0].needs_sandwich_reinforcement, false);

  await db.query(
    "select public.submit_card_answer($1, 'for_you', true, 4000, 'C', 'America/Sao_Paulo', $2, false, now() + interval '2 seconds')",
    [cAfter, randomUUID()]
  );
  const stats2 = await db.query("select sandwich_total, sandwich_recovered from public.user_daily_stats where user_id = $1 and stat_date = $2", [userId, today]);
  assert.equal(stats2.rows[0].sandwich_total, 1);
  assert.equal(stats2.rows[0].sandwich_recovered, 1);
});
