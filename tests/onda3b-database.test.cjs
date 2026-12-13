const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");
const { tmpdir } = require("node:os");
const { setTimeout: delay } = require("node:timers/promises");
const test = require("node:test");

const pglitePath = process.env.PAPIRO_ACHIEVEMENTS_PGLITE || "@electric-sql/pglite";
const hasDatabaseRuntime = Boolean(process.env.PAPIRO_NATIVE_POSTGRES) || (() => {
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
  let db;
  const nativeWorkspace = process.env.PAPIRO_NATIVE_POSTGRES;
  if (nativeWorkspace) {
    const entry = join(nativeWorkspace, "node_modules", "embedded-postgres", "dist", "index.js");
    const { default: EmbeddedPostgres } = await import(pathToFileURL(entry).href);
    const native = new EmbeddedPostgres({
      databaseDir: join(tmpdir(), "papiro-simulado-test-" + randomUUID()),
      port: 55441, password: randomUUID(), persistent: false,
      postgresFlags: ["-c", "listen_addresses=127.0.0.1"], onLog: () => {}
    });
    await native.initialise();
    await native.start();
    const client = native.getPgClient("postgres", "127.0.0.1");
    await client.connect();
    t.after(async () => {
      await client.end();
      await native.stop();
    });
    db = {
      exec: sql => client.query(sql),
      query: (sql, params) => client.query(sql, params),
      connect: async () => {
        const connection = native.getPgClient("postgres", "127.0.0.1");
        await connection.connect();
        return connection;
      }
    };
  } else {
    const { PGlite } = require(pglitePath);
    db = new PGlite();
    t.after(() => db.close());
  }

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
    "create or replace function public.get_error_notebook("));
  await db.exec(`
    drop trigger if exists test_answer_day on public.user_card_interactions;
    create or replace trigger trg_papiragram_analytics_insert
      before insert on public.user_card_interactions
      for each row execute function public.accumulate_papiragram_analytics();
  `);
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
  await db.exec(migration("20261210235300_titulo_simulado_stories"));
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
  await db.exec(migration("20261213200000_onda3a_simulados"));
  await db.exec(migration("20261213210000_onda3b_shared_exams_invicta"));
  await db.exec(migration("20261213230000_simulado_invicta_fluxos"));

  return db;
}

const FORBIDDEN_PUBLIC_KEYS = [
  "gabarito",
  "comentario",
  "explicacao",
  "explicacao_curta",
  "ponto_chave",
  "macete",
  "normative_basis"
];

function collectObjectKeys(value, out = new Set()) {
  if (!value || typeof value !== "object") return out;
  if (Array.isArray(value)) {
    for (const item of value) collectObjectKeys(item, out);
    return out;
  }
  for (const [k, v] of Object.entries(value)) {
    out.add(k);
    collectObjectKeys(v, out);
  }
  return out;
}

function makeRichQuestionPayload({ formato = "multipla_escolha", banca = "FGV", cognitive_tier = "atencao", tag = "q" }) {
  const alts = formato === "certo_errado"
    ? [{ id: "C", texto: "Certo " + tag }, { id: "E", texto: "Errado " + tag }]
    : [{ id: "A", texto: "Alt A " + tag }, { id: "B", texto: "Alt B " + tag }, { id: "C", texto: "Alt C " + tag }];
  return JSON.stringify({
    formato,
    banca,
    cognitive_tier,
    enunciado: "Enunciado Onda 3B " + tag + " sobre controle administrativo.",
    alternativas: alts,
    gabarito: alts[0].id,
    comentario: "SEGREDO_COMENTARIO_" + tag,
    explicacao: "SEGREDO_EXPLICACAO_" + tag,
    explicacao_curta: "SEGREDO_EXPLICACAO_CURTA_" + tag,
    ponto_chave: "SEGREDO_PONTO_CHAVE_" + tag,
    macete: "SEGREDO_MACETE_" + tag,
    normative_basis: { kind: "lei", ref: "SEGREDO_LEI_" + tag, excerpt: "SEGREDO_ARTIGO_" + tag }
  });
}

test("Onda 3B · Banco: Simulado Compartilhado (zero vazamento de gabarito, paywall na entrega vs Pro comparação) e Sequência Invicta (recorde + cota diária)", { skip: !hasDatabaseRuntime }, async t => {
  const db = await setupDatabase(t);
  const one = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.value;
  const act = async (id = "", role = "authenticated") => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    if (role !== "postgres") await db.exec("set role " + role);
  };
  const reset = () => act("", "postgres");

  // 1. Idempotência da migration 20261213210000
  await db.exec(migration("20261213210000_onda3b_shared_exams_invicta"));
  await db.exec(migration("20261213230000_simulado_invicta_fluxos"));

  const proCreator = randomUUID();
  const proFriend = randomUUID();
  const freeUser = randomUUID();

  await db.query(
    "insert into auth.users (id, created_at, email_confirmed_at) values ($1, now(), now()), ($2, now(), now()), ($3, now(), now())",
    [proCreator, proFriend, freeUser]
  );
  await db.query(
    "insert into public.papiragram_profiles (user_id, display_name, is_admin, is_pro, lives, lives_count, coins, total_xp, weekly_xp) values ($1, 'Ana Pro', false, true, 5, 5, 0, 0, 0), ($2, 'Beto Pro', false, true, 5, 5, 0, 0, 0), ($3, 'Clara Grátis', false, false, 5, 5, 0, 0, 0)",
    [proCreator, proFriend, freeUser]
  );
  await db.query(
    "insert into papiragram_private.user_subscriptions (user_id, provider, period_key, status, current_period_start, current_period_end) values ($1::uuid, 'legacy', $1::text, 'active', '-infinity', 'infinity'), ($2::uuid, 'legacy', $2::text, 'active', '-infinity', 'infinity')",
    [proCreator, proFriend]
  );

  // Taxonomia: 2 disciplinas, 2 nós folha ativos
  const disc1 = randomUUID();
  const disc2 = randomUUID();
  const node1 = randomUUID();
  const node2 = randomUUID();
  const otherNode = randomUUID();
  await db.query(
    `insert into public.taxonomy_nodes (id, parent_id, level, name, slug, sort_order) values
     ($1, null, 1, 'Direito Administrativo', 'direito-administrativo', 1),
     ($2, null, 1, 'Direito Constitucional', 'direito-constitucional', 2),
     ($3, $1, 2, 'Poderes', 'poderes', 1),
     ($4, $2, 2, 'Controle', 'controle', 1),
     ($5, $2, 2, 'Outros', 'outros', 2)`,
    [disc1, disc2, node1, node2, otherNode]
  );

  // Semeia 18 questões aprovadas (para testar 5/10 no compartilhado e cota 15/dia na Invicta)
  const cardIds = [];
  for (let i = 1; i <= 18; i++) {
    const cid = `20000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
    cardIds.push(cid);
    const isDisc1 = i <= 12;
    const banca = i % 3 === 0 ? "CEBRASPE" : (i % 2 === 0 ? "FGV" : "FCC");
    const formato = banca === "CEBRASPE" ? "certo_errado" : "multipla_escolha";
    await db.query(
      `insert into public.feed_cards (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload, secondary_node_ids)
       values ($1, 'question', 'aprovado', $2, $3, 'fgv', $4::jsonb, $5)`,
      [
        cid,
        isDisc1 ? disc1 : disc2,
        isDisc1 ? node1 : i === 13 || i === 15 ? node2 : otherNode,
        makeRichQuestionPayload({
          formato, banca, tag: "K" + i,
          cognitive_tier: [1, 2, 13, 14, 15, 16, 17, 18].includes(i) ? "caso_concreto" : "atencao"
        }),
        i === 14 ? [node2] : []
      ]
    );
  }

  // Ativa política freemium real
  await db.query("update papiragram_private.access_policy set enforce_freemium = true");

  // 2. Restrições na criação do simulado compartilhado (apenas Pro e 5 ou 10 questões)
  await act("", "anon");
  await assert.rejects(
    () => one("select public.create_shared_mock_exam(null::uuid, null::text) as value"),
    /permission denied/
  );

  await act(freeUser);
  const createFree = await one("select public.create_shared_mock_exam(null::uuid, null::text) as value");
  assert.equal(createFree.success, false);
  assert.equal(createFree.code, "PRO_REQUIRED");

  await act(proCreator);
  const mixedCards = [0, 1, 12, 13, 14].map(index => cardIds[index]);
  const mixedFilters = { discipline_ids: [disc1], node_ids: [node2], cognitive_tiers: ["N3"] };
  const count = await one("select public.count_mock_exam_candidates($1::jsonb) as value", [JSON.stringify(mixedFilters)]);
  assert.equal(count.total, 5);
  const countFgv = async filters => (await one("select public.count_mock_exam_candidates($1::jsonb) as value",
    [JSON.stringify({ ...filters, bancas: ["FGV"] })])).total;
  // q2 vem da matéria inteira, q14 do assunto secundário e q16, da mesma banca no assunto vizinho, fica fora.
  assert.equal(await countFgv(mixedFilters), 2);
  assert.equal(await countFgv({ ...mixedFilters, discipline_ids: [] }), 1);
  assert.equal((await one("select public.count_mock_exam_candidates('{}') as value")).total, 18);
  const mixed = await one(`select public.start_papiragram_mock_exam(
    p_quantity => 5, p_discipline_ids => $1, p_node_ids => $2, p_cognitive_tiers => ARRAY['N3']) as value`, [[disc1], [node2]]);
  assert.deepEqual(new Set(mixed.questions.map(q => q.card_id)), new Set(mixedCards));
  const mixedLink = await one(`select public.create_shared_mock_exam(
    p_quantity => 5, p_discipline_ids => $1, p_node_ids => $2, p_cognitive_tiers => ARRAY['N3']) as value`, [[disc1], [node2]]);
  assert.equal(mixedLink.success, true, JSON.stringify(mixedLink));
  const sharedMixed = await one("select public.get_shared_mock_exam($1) as value", [mixedLink.token]);
  assert.deepEqual(new Set(sharedMixed.questions.map(q => q.card_id)), new Set(mixedCards));
  const finishedMixed = await one("select public.finish_papiragram_mock_exam($1, 45000, '{}') as value", [mixed.id]);
  assert.equal(finishedMixed.success, true);
  const snapshotLink = await one("select public.create_shared_mock_exam(p_source_exam_id => $1) as value", [mixed.id]);
  assert.equal(snapshotLink.success, true);
  const snapshot = await one("select public.get_shared_mock_exam($1) as value", [snapshotLink.token]);
  assert.deepEqual(snapshot.questions.map(q => q.card_id), mixed.questions.map(q => q.card_id));
  // Cada questão do recorte tem erro pendente para o criador, mesmo com banca e dificuldade cumulativas.
  for (const id of mixedCards) {
    const wrongOption = id === cardIds[14] ? "E" : "B";
    const answer = await one("select public.submit_card_answer($1::uuid, 'for_you', false, 1200, $3, 'America/Sao_Paulo', $2::uuid, false, now()) as value", [id, randomUUID(), wrongOption]);
    assert.equal(answer.success, true, JSON.stringify(answer));
  }
  const freshMixed = await one(`select public.create_shared_mock_exam(
    p_quantity => 5, p_discipline_ids => $1, p_node_ids => $2,
    p_cognitive_tiers => ARRAY['N3'], p_source_mode => 'ineditas') as value`, [[disc1], [node2]]);
  assert.equal(freshMixed.code, "NO_QUESTIONS");
  const weakMixed = await one(`select public.create_shared_mock_exam(
    p_quantity => 5, p_discipline_ids => $1, p_node_ids => $2,
    p_cognitive_tiers => ARRAY['N3'], p_source_mode => 'pontos_fracos') as value`, [[disc1], [node2]]);
  assert.equal(weakMixed.success, true, JSON.stringify(weakMixed));
  const weakPublished = await one("select public.get_shared_mock_exam($1) as value", [weakMixed.token]);
  assert.deepEqual(new Set(weakPublished.questions.map(q => q.card_id)), new Set(mixedCards));

  const badQty = await one("select public.create_shared_mock_exam(p_quantity => 7) as value");
  assert.equal(badQty.success, false);
  assert.equal(badQty.code, "INVALID_QUANTITY");

  const created = await one("select public.create_shared_mock_exam(p_quantity => 5, p_title => 'Desafio 5Q') as value");
  assert.equal(created.success, true, JSON.stringify(created));
  assert.match(created.token, /^[a-z0-9]{6,16}$/);
  assert.equal(created.question_count, 5);
  assert.equal(created.title, "Desafio 5Q");

  // 3. REGRA DE SEGURANÇA CRÍTICA: get_shared_mock_exam para anon e usuário Grátis nunca vaza gabarito nem comentários
  for (const caller of [["", "anon"], [freeUser, "authenticated"]]) {
    await act(caller[0], caller[1]);
    const pub = await one("select public.get_shared_mock_exam($1) as value", [created.token]);
    assert.equal(pub.success, true);
    assert.equal(pub.questions.length, 5);

    const keys = collectObjectKeys(pub.questions);
    for (const forbidden of FORBIDDEN_PUBLIC_KEYS) {
      assert.equal(keys.has(forbidden), false, "Chave proibida encontrada no payload público: " + forbidden);
    }
    const serialized = JSON.stringify(pub);
    assert.equal(serialized.includes("SEGREDO_"), false, "Conteúdo sensível vazou no payload público");
  }

  // Pega IDs das questões do link público para montar respostas determinísticas
  await act("", "anon");
  const pubExam = await one("select public.get_shared_mock_exam($1) as value", [created.token]);
  const fullAnswers = {};
  const wrongAnswers = {};
  for (const q of pubExam.questions) {
    fullAnswers[q.card_id] = { option_id: q.alternativas[0].id, tempo_ms: 12000, doubt: false };
    wrongAnswers[q.card_id] = { option_id: q.alternativas[1].id, tempo_ms: 8000, doubt: true };
  }

  // 4. Criador Pro entrega o simulado para registrar o benchmark de comparação
  await act(proCreator);
  const creatorSubmit = await one("select public.submit_shared_mock_exam($1, 60000, $2::jsonb) as value", [
    created.token, JSON.stringify(fullAnswers)
  ]);
  assert.equal(creatorSubmit.success, true, JSON.stringify(creatorSubmit));
  assert.equal(creatorSubmit.report.score_net, 5);

  // 5. Visitante (anon) e Usuário Grátis caem no Paywall ao entregar (sem nota, comparação nem gabarito)
  for (const caller of [["", "anon"], [freeUser, "authenticated"]]) {
    await act(caller[0], caller[1]);
    const blocked = await one("select public.submit_shared_mock_exam($1, 45000, $2::jsonb) as value", [
      created.token, JSON.stringify(fullAnswers)
    ]);
    assert.equal(blocked.success, false);
    assert.equal(blocked.code, "PRO_REQUIRED");
    assert.equal(blocked.trigger, "shared_mock_exam_result");
    assert.ok(blocked.locked_preview);
    assert.equal(blocked.locked_preview.question_count, 5);
    assert.equal(blocked.locked_preview.answered, 5);
    assert.equal(blocked.locked_preview.has_creator_benchmark, true);
    assert.equal(blocked.report, undefined);
    const blockedKeys = collectObjectKeys(blocked);
    for (const forbidden of FORBIDDEN_PUBLIC_KEYS) {
      assert.equal(blockedKeys.has(forbidden), false, "Paywall vazou campo proibido: " + forbidden);
    }
  }

  // 6. Amigo Pro recebe placar, gabarito comentado e comparação direta com criador
  await act(proFriend);
  const friendSubmit = await one("select public.submit_shared_mock_exam($1, 40000, $2::jsonb) as value", [
    created.token, JSON.stringify(wrongAnswers)
  ]);
  assert.equal(friendSubmit.success, true, JSON.stringify(friendSubmit));
  assert.equal(friendSubmit.report.score_net, 0);
  assert.equal(friendSubmit.report.questions.length, 5);
  assert.ok(friendSubmit.report.questions[0].gabarito);
  assert.ok(friendSubmit.report.comparison);
  assert.equal(friendSubmit.report.comparison.creator_name, "Ana Pro");
  assert.equal(friendSubmit.report.comparison.creator_score_net, 5);
  assert.equal(friendSubmit.report.comparison.creator_elapsed_ms, 60000);
  assert.equal(friendSubmit.report.comparison.score_diff, -5);
  assert.equal(friendSubmit.report.comparison.elapsed_diff_ms, -20000);

  const attemptId = randomUUID();
  const send = (key, answers = wrongAnswers) => one(
    "select public.submit_shared_mock_exam($1, 40000, $2::jsonb) as value",
    [created.token, JSON.stringify({ ...answers, attempt_id: key })]
  );
  let repeated;
  if (db.connect) {
    const contender = await db.connect();
    await contender.query("select set_config('request.jwt.claim.sub', $1, false)", [proFriend]);
    await contender.query("set role authenticated");
    await db.exec("begin");
    try {
      const first = await send(attemptId);
      await db.exec("reset role");
      const second = contender.query("select public.submit_shared_mock_exam($1, 40000, $2::jsonb) as value", [
        created.token, JSON.stringify({ ...wrongAnswers, attempt_id: attemptId })
      ]);
      let waiting = false;
      for (let i = 0; i < 20 && !waiting; i++) {
        await db.exec("select pg_stat_clear_snapshot()");
        waiting = (await db.query("select wait_event_type = 'Lock' as waiting from pg_stat_activity where pid = $1", [contender.processID])).rows[0]?.waiting;
        if (!waiting) await delay(15);
      }
      await db.exec("commit");
      await db.exec("set role authenticated");
      repeated = [first, (await second).rows[0].value];
      assert.equal(waiting, true, "O reenvio precisa aguardar a primeira transação");
    } finally {
      await db.exec("rollback");
      await contender.end();
    }
  } else {
    repeated = await Promise.all([send(attemptId), send(attemptId)]);
  }
  assert.deepEqual(repeated[0], repeated[1]);
  assert.deepEqual(await send(attemptId, fullAnswers), repeated[0]);
  assert.equal((await send(randomUUID(), fullAnswers)).report.score_net, 5);
  const friendHistory = await one("select public.get_papiragram_mock_exams() as value");
  assert.equal(friendHistory.items.filter(entry => entry.mode === "shared").length, 3);
  const friendReportId = friendHistory.items[0].id;
  const friendReport = await one("select public.get_papiragram_mock_exams($1) as value", [friendReportId]);
  assert.equal(friendReport.report.questions.length, 5);
  await act(proCreator);
  assert.equal((await one("select public.get_papiragram_mock_exams($1) as value", [friendReportId])).code, "EXAM_NOT_FOUND");
  await reset();
  assert.equal(await one(`select count(*)::int as value from public.shared_mock_exam_attempts
    where shared_exam_id = $1 and user_id = $2`, [created.id, proFriend]), 3);

  // 7. Sequência Invicta: start_unbeaten_run sem vazamento + gravação de recorde + encerramento no 1º erro
  await act(proFriend);
  const invStart = await one("select public.start_unbeaten_run($1::uuid, null) as value", [disc1]);
  assert.equal(invStart.success, true, JSON.stringify(invStart));
  assert.ok(invStart.session_id);
  assert.ok(invStart.card?.id);

  // Payload inicial da Invicta NUNCA pode vazar gabarito ou comentário
  const invKeys = collectObjectKeys(invStart.card);
  for (const forbidden of FORBIDDEN_PUBLIC_KEYS) {
    assert.equal(invKeys.has(forbidden), false, "Invicta vazou chave proibida antes da resposta: " + forbidden);
  }

  // Responde 2 acertos seguidos (alternativas[0].id sempre é o gabarito nos dados de teste) e depois 1 erro
  let currentCard = invStart.card;
  const step1 = await one("select public.submit_unbeaten_answer($1::uuid, $2::uuid, $3) as value", [
    invStart.session_id, currentCard.id, currentCard.alternativas[0].id
  ]);
  assert.equal(step1.success, true, JSON.stringify(step1));
  assert.equal(step1.is_correct, true);
  assert.equal(step1.ended, false);
  assert.equal(step1.current_streak, 1);
  assert.equal(step1.best_streak, 1);
  assert.equal(step1.general_best_streak, 1);
  assert.ok(step1.feedback?.gabarito);
  assert.ok(step1.next_card?.id);

  currentCard = step1.next_card;
  const step2 = await one("select public.submit_unbeaten_answer($1::uuid, $2::uuid, $3) as value", [
    invStart.session_id, currentCard.id, currentCard.alternativas[0].id
  ]);
  assert.equal(step2.success, true);
  assert.equal(step2.is_correct, true);
  assert.equal(step2.current_streak, 2);
  assert.equal(step2.best_streak, 2);

  // Erro na 3ª questão encerra imediatamente e mantém recorde = 2
  currentCard = step2.next_card;
  const step3Wrong = await one("select public.submit_unbeaten_answer($1::uuid, $2::uuid, $3) as value", [
    invStart.session_id, currentCard.id, currentCard.alternativas[1].id
  ]);
  assert.equal(step3Wrong.success, true);
  assert.equal(step3Wrong.is_correct, false);
  assert.equal(step3Wrong.ended, true);
  assert.equal(step3Wrong.ended_reason, "wrong_answer");
  assert.equal(step3Wrong.current_streak, 2);
  assert.equal(step3Wrong.best_streak, 2);
  assert.equal(step3Wrong.general_best_streak, 2);

  // Confirma persistência em get_unbeaten_records (geral e por disciplina)
  const recs = await one("select public.get_unbeaten_records() as value");
  assert.equal(recs.success, true);
  assert.equal(recs.general_best_streak, 2);
  assert.ok(recs.records.some(r => r.scope_key === "ALL" && r.best_streak === 2));
  assert.ok(recs.records.some(r => r.scope_key === disc1 && r.best_streak === 2));

  // Tentar responder novamente na sessão encerrada deve falhar com INVALID_SESSION
  const afterEnd = await one("select public.submit_unbeaten_answer($1::uuid, $2::uuid, $3) as value", [
    invStart.session_id, currentCard.id, currentCard.alternativas[0].id
  ]);
  assert.equal(afterEnd.success, false);
  assert.equal(afterEnd.code, "INVALID_SESSION");

  const abandoned = await one("select public.start_unbeaten_run($1::uuid, null) as value", [disc1]);
  let abandonedCard = abandoned.card;
  for (let i = 0; i < 2; i++) {
    const answer = await one("select public.submit_unbeaten_answer($1, $2, $3) as value",
      [abandoned.session_id, abandonedCard.id, abandonedCard.alternativas[0].id]);
    abandonedCard = answer.next_card;
  }
  assert.equal((await one("select public.abort_unbeaten_run($1) as value", [abandoned.session_id])).success, true);
  const abortedRecords = await one("select public.get_unbeaten_records() as value");
  assert.deepEqual(abortedRecords.records.map(r => [r.scope_key, r.best_streak, r.last_streak, r.total_runs]),
    recs.records.map(r => [r.scope_key, r.best_streak, r.last_streak, r.total_runs]));
  await reset();
  const closed = (await db.query("select is_active, ended_reason, current_card_id, current_streak from public.user_unbeaten_sessions where id = $1", [abandoned.session_id])).rows[0];
  assert.deepEqual(closed, { is_active: false, ended_reason: "aborted", current_card_id: null, current_streak: 2 });

  // 8. Cota diária (15/dia) na Sequência Invicta para usuário Grátis quando enforce_freemium=true
  await act(freeUser);
  const freeRun = await one("select public.start_unbeaten_run(null, null) as value");
  assert.equal(freeRun.success, true, JSON.stringify(freeRun));
  assert.equal(freeRun.daily_remaining, 15);

  let freeCard = freeRun.card;
  let lastRemaining = 15;
  for (let n = 1; n <= 15; n++) {
    const res = await one("select public.submit_unbeaten_answer($1::uuid, $2::uuid, $3) as value", [
      freeRun.session_id, freeCard.id, freeCard.alternativas[0].id
    ]);
    assert.equal(res.success, true, `Passo ${n} falhou: ${JSON.stringify(res)}`);
    lastRemaining = res.daily_remaining;
    freeCard = res.next_card;
  }
  assert.equal(lastRemaining, 0);

  // 16ª questão bloqueia pelo limite diário, e nova tentativa em start_unbeaten_run também bloqueia
  const step16 = await one("select public.submit_unbeaten_answer($1::uuid, $2::uuid, $3) as value", [
    freeRun.session_id, freeCard.id, freeCard.alternativas[0].id
  ]);
  assert.equal(step16.success, false);
  assert.equal(step16.code, "DAILY_LIMIT_REACHED");

  const restartBlocked = await one("select public.start_unbeaten_run(null, null) as value");
  assert.equal(restartBlocked.success, false);
  assert.equal(restartBlocked.code, "DAILY_LIMIT_REACHED");

  // Pro continua ilimitado após 16+ questões
  await act(proCreator);
  const proRun = await one("select public.start_unbeaten_run(null, null) as value");
  assert.equal(proRun.success, true);
  let proCard = proRun.card;
  for (let n = 1; n <= 16; n++) {
    const res = await one("select public.submit_unbeaten_answer($1::uuid, $2::uuid, $3) as value", [
      proRun.session_id, proCard.id, proCard.alternativas[0].id
    ]);
    assert.equal(res.success, true);
    proCard = res.next_card;
  }

  await reset();
});
