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

  return db;
}

function makePayload({ formato = "multipla_escolha", banca = "FGV", cognitive_tier = "atencao", tag = "q" }) {
  const alts = formato === "certo_errado"
    ? [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }]
    : [{ id: "A", texto: "Alt A " + tag }, { id: "B", texto: "Alt B " + tag }, { id: "C", texto: "Alt C " + tag }];
  return JSON.stringify({
    formato,
    banca,
    cognitive_tier,
    enunciado: "Enunciado Onda 3A " + tag + " sobre princípios constitucionais.",
    alternativas: alts,
    gabarito: alts[0].id,
    comentario: "Comentário técnico " + tag,
    ponto_chave: "Ponto chave " + tag,
    normative_basis: { kind: "constituicao", ref: "CF/88, art. 37", excerpt: "A **administração pública direta** obedecerá aos princípios." }
  });
}

test("Onda 3A · Banco: count_mock_exam_candidates, start e finish (CEBRASPE líquida, arquivado na prova, Radar, Caderno de Erros, sem duplicar proficiência e freemium)", { skip: !hasPglite }, async t => {
  const db = await setupDatabase(t);
  const one = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.value;
  const act = async (id = "", role = "authenticated") => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    if (role !== "postgres") await db.exec("set role " + role);
  };
  const reset = () => act("", "postgres");

  // 1. Idempotência da migration 20261213200000
  await db.exec(migration("20261213200000_onda3a_simulados"));

  const adminUser = randomUUID();
  const proUser = randomUUID();
  const freeUser = randomUUID();
  await db.query(
    "insert into auth.users (id, created_at, email_confirmed_at) values ($1, now(), now()), ($2, now(), now()), ($3, now(), now())",
    [adminUser, proUser, freeUser]
  );
  await db.query(
    "insert into public.papiragram_profiles (user_id, is_admin, is_pro, lives, lives_count, coins, total_xp, weekly_xp) values ($1, true, true, 5, 5, 0, 0, 0), ($2, false, true, 5, 5, 0, 0, 0), ($3, false, false, 5, 5, 0, 0, 0)",
    [adminUser, proUser, freeUser]
  );
  await db.query(
    "insert into papiragram_private.user_subscriptions (user_id, provider, period_key, status, current_period_start, current_period_end) values ($1::uuid, 'legacy', $1::text, 'active', '-infinity', 'infinity'), ($2::uuid, 'legacy', $2::text, 'active', '-infinity', 'infinity')",
    [adminUser, proUser]
  );

  // Taxonomia: 2 disciplinas, 2 assuntos
  const disc1 = randomUUID();
  const disc2 = randomUUID();
  const node1 = randomUUID();
  const node2 = randomUUID();
  await db.query(
    `insert into public.taxonomy_nodes (id, parent_id, level, name, slug, sort_order) values
     ($1, null, 1, 'Direito Administrativo', 'direito-administrativo', 1),
     ($2, null, 1, 'Direito Constitucional', 'direito-constitucional', 2),
     ($3, $1, 2, 'Atos', 'atos', 1),
     ($4, $2, 2, 'Direitos Fundamentais', 'direitos-fundamentais', 1)`,
    [disc1, disc2, node1, node2]
  );

  // Dossiê v2 para testar factory_v2_catalog_only com publicação real da Entrega 1B
  const dossierId = randomUUID();
  await db.query(
    "insert into public.editorial_dossiers (id, primary_node_id, block_slug, batch_id, source_title, page_range, atomic_facts, status) values ($1, $2, 'blk-1', 'lote-1', 'Fonte', '1-5', '[]'::jsonb, 'aprovado')",
    [dossierId, node1]
  );

  // Cards: 3 CEBRASPE (1 como CESPE, 1 N1, 1 N2, 1 N3), 1 FGV (N3, c/ dossiê v2), 1 FCC (N2), 1 flashcard (ignorado)
  const qCeb1 = "10000000-0000-4000-8000-000000000001";
  const qCeb2 = "10000000-0000-4000-8000-000000000002";
  const qCeb3 = "10000000-0000-4000-8000-000000000003";
  const qFgv = "10000000-0000-4000-8000-000000000004";
  const qFcc = "10000000-0000-4000-8000-000000000005";
  const qFlash = "10000000-0000-4000-8000-000000000006";

  await db.query(
    `insert into public.feed_cards (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, dossier_id, content_payload) values
     ($1, 'question', 'gerado_ia', $7, $9, 'letra_lei', $11, $12::jsonb),
     ($2, 'question', 'aprovado', $7, $9, 'cebraspe', null, $13::jsonb),
     ($3, 'question', 'aprovado', $8, $10, 'cebraspe', null, $14::jsonb),
     ($4, 'question', 'gerado_ia', $7, $9, 'fgv', $11, $15::jsonb),
     ($5, 'question', 'aprovado', $8, $10, 'fcc_outras', null, $16::jsonb),
     ($6, 'flashcard', 'aprovado', $7, $9, 'letra_lei', null, '{"formato":"flashcard","front":"Frente","back":"Verso"}'::jsonb)`,
    [
      qCeb1, qCeb2, qCeb3, qFgv, qFcc, qFlash,
      disc1, disc2, node1, node2, dossierId,
      makePayload({ formato: "certo_errado", banca: "CESPE", cognitive_tier: "memorizacao", tag: "ceb1" }),
      makePayload({ formato: "certo_errado", banca: "CEBRASPE", cognitive_tier: "atencao", tag: "ceb2" }),
      makePayload({ formato: "certo_errado", banca: "cebraspe", cognitive_tier: "caso_concreto", tag: "ceb3" }),
      makePayload({ formato: "multipla_escolha", banca: "FGV", cognitive_tier: "caso_concreto", tag: "fgv" }),
      makePayload({ formato: "multipla_escolha", banca: "FCC", cognitive_tier: "atencao", tag: "fcc" })
    ]
  );

  const drafts = (await db.query("select id, public.card_version_token(f) as token from public.feed_cards f where dossier_id = $1", [dossierId])).rows;
  await act(adminUser);
  for (const row of drafts) {
    await db.query("select public.studio_approve_factory_card($1, $2, false)", [row.id, row.token]);
  }
  await db.query("select public.studio_publish_factory_batch($1)", [dossierId]);
  await reset();

  // 2. count_mock_exam_candidates: todos os filtros e políticas
  await act(proUser);
  const allCount = await one("select public.count_mock_exam_candidates('{}'::jsonb) as value");
  assert.equal(allCount.success, true);
  assert.equal(allCount.total, 5, "Deve contar 5 questões objetivas e ignorar flashcard");
  assert.equal(allCount.certo_errado_count, 3);
  assert.equal(allCount.multipla_escolha_count, 2);

  const cebCount = await one("select public.count_mock_exam_candidates($1::jsonb) as value", [
    JSON.stringify({ bancas: ["cebraspe"] })
  ]);
  assert.equal(cebCount.total, 3);
  assert.equal(cebCount.auto_cebraspe_rule, true);

  const n3Count = await one("select public.count_mock_exam_candidates($1::jsonb) as value", [
    JSON.stringify({ cognitive_tiers: ["N3"], discipline_ids: [disc1] })
  ]);
  assert.equal(n3Count.total, 1);

  // Política factory_v2_catalog_only = true restringe para cards com dossier_id
  await reset();
  await db.query("update papiragram_private.access_policy set factory_v2_catalog_only = true");
  await act(proUser);
  const v2Count = await one("select public.count_mock_exam_candidates('{}'::jsonb) as value");
  assert.equal(v2Count.total, 2);
  await reset();
  await db.query("update papiragram_private.access_policy set factory_v2_catalog_only = false");

  // Registra 1 interação já vista (qCeb1 correta) e 1 erro pendente (qFgv errada) para testar ineditas e pontos_fracos
  await act(proUser);
  await one("select public.submit_card_answer($1::uuid, 'for_you', true, 1200, 'C', 'America/Sao_Paulo', $2::uuid, false, now()) as value",
    [qCeb1, randomUUID()]);
  await one("select public.submit_card_answer($1::uuid, 'for_you', false, 1800, 'B', 'America/Sao_Paulo', $2::uuid, false, now()) as value",
    [qFgv, randomUUID()]);

  const ineditasCount = await one("select public.count_mock_exam_candidates($1::jsonb) as value", [
    JSON.stringify({ source_mode: "ineditas" })
  ]);
  assert.equal(ineditasCount.total, 3, "Exclui qCeb1 e qFgv já respondidas");

  const weakCount = await one("select public.count_mock_exam_candidates($1::jsonb) as value", [
    JSON.stringify({ source_mode: "pontos_fracos" })
  ]);
  assert.ok(weakCount.total >= 1, "Inclui qFgv errada e tópicos em risco");

  // 3. Freemium: enforce_freemium = true bloqueia Free e libera Pro
  await reset();
  await db.query("update papiragram_private.access_policy set enforce_freemium = true");
  await act(freeUser);
  const freeStart = await one("select public.start_papiragram_mock_exam('custom', 5, null, null, null, null, null, 'misto', 'free', 0, null) as value");
  assert.equal(freeStart.success, false);
  assert.equal(freeStart.code, "PRO_REQUIRED");
  assert.equal(freeStart.trigger, "simulado");

  // 4. start_papiragram_mock_exam com apenas CEBRASPE ativa regra CEBRASPE automaticamente + timer_mode='exam' (3*60s = 180s)
  await act(proUser);
  const cebExam = await one(
    "select public.start_papiragram_mock_exam('custom', 10, null, null, null, ARRAY['CEBRASPE'], null, 'misto', 'exam', 0, 'standard') as value"
  );
  assert.equal(cebExam.success, true, JSON.stringify(cebExam));
  assert.equal(cebExam.criterion, "cebraspe", "Apenas CEBRASPE deve ativar regra CEBRASPE automaticamente");
  assert.equal(cebExam.scoring_rule, "cebraspe");
  assert.equal(cebExam.timer_mode, "exam");
  assert.equal(cebExam.timer_seconds, 180, "3 questões C/E = 3 * 60s = 180s");
  assert.equal(cebExam.questions.length, 3);
  assert.equal(cebExam.questions[0].gabarito, undefined, "Não pode vazar gabarito antes da entrega");

  // Arquivar 1 card (qCeb3) DURANTE a prova ativa
  await reset();
  await db.query("update public.feed_cards set status = 'arquivado' where id = $1::uuid", [qCeb3]);

  // 5. finish_papiragram_mock_exam:
  //    - qCeb1: certa ('C', 15000ms)
  //    - qCeb2: errada ('E', 45000ms, dúvida=true) -> vai para Caderno de Erros
  //    - qCeb3 (arquivada durante a prova): errada ('E', 30000ms) -> pontua na prova, mas NÃO vai pro Caderno de Erros nem user_card_interactions
  await act(proUser);
  const responses = {
    [qCeb1]: { option_id: "C", tempo_ms: 15000, doubt: false },
    [qCeb2]: { option_id: "E", tempo_ms: 45000, doubt: true },
    [qCeb3]: { option_id: "E", tempo_ms: 30000, doubt: false }
  };

  const progressBefore = await one("select analytics_topic as value from public.papiragram_topic_progress where user_id = $1::uuid and node_id = $2::uuid", [proUser, node1]);
  const attemptsBefore = Number(progressBefore?.attempts || 0);

  const finishRes = await one("select public.finish_papiragram_mock_exam($1::uuid, 90000, $2::jsonb) as value", [
    cebExam.id, JSON.stringify(responses)
  ]);
  assert.equal(finishRes.success, true, JSON.stringify(finishRes));
  const rep = finishRes.report;
  assert.equal(rep.criterion, "cebraspe");
  assert.equal(rep.correct, 1);
  assert.equal(rep.incorrect, 2);
  assert.equal(rep.blank, 0);
  assert.equal(rep.score_raw, 1);
  assert.equal(rep.score_net, 0, "1 certa - 2 erradas = max(0, -1) = 0 no CEBRASPE");
  assert.equal(rep.errors_logged, 1, "Apenas qCeb2 aprovada deve ser logada como erro");
  assert.equal(rep.lost_time_radar.length, 3);
  assert.equal(rep.lost_time_radar[0].card_id, qCeb2, "Mais demorada (45s) primeiro no Radar");
  assert.equal(rep.lost_time_radar[1].card_id, qCeb3, "Segunda mais demorada (30s) no Radar");
  assert.equal(rep.lost_time_radar[2].card_id, qCeb1, "Terceira (15s) no Radar");

  const qRow2 = rep.questions.find(q => q.card_id === qCeb2);
  const qRow3 = rep.questions.find(q => q.card_id === qCeb3);
  assert.equal(qRow2.tempo_ms, 45000);
  assert.equal(qRow2.doubt, true);
  assert.equal(qRow2.logged_error, true);
  assert.equal(qRow3.archived_during_exam, true);
  assert.equal(qRow3.logged_error, false);

  // Rechamada idempotente não pode duplicar proficiência nem erros
  const finishAgain = await one("select public.finish_papiragram_mock_exam($1::uuid, 90000, $2::jsonb) as value", [
    cebExam.id, JSON.stringify(responses)
  ]);
  assert.equal(finishAgain.success, true);

  await reset();
  // Verifica snapshot persistido com tempo_ms e doubt na tabela
  const savedQuestions = await one("select questions as value from public.papiragram_mock_exams where id = $1::uuid", [cebExam.id]);
  const savedCeb2 = savedQuestions.find(q => q.card_id === qCeb2);
  assert.equal(savedCeb2.tempo_ms, 45000);
  assert.equal(savedCeb2.doubt, true);

  // qCeb2 foi para user_error_notebook com mistakes=1; qCeb3 arquivado NÃO foi
  const errCeb2 = await one("select mistakes as value from public.user_error_notebook where user_id = $1::uuid and card_id = $2::uuid", [proUser, qCeb2]);
  const errCeb3 = await one("select mistakes as value from public.user_error_notebook where user_id = $1::uuid and card_id = $2::uuid", [proUser, qCeb3]);
  assert.equal(errCeb2, 1);
  assert.equal(errCeb3, undefined);

  // qCeb3 arquivado NÃO foi para user_card_interactions
  const uciCeb3 = await one("select count(*)::int as value from public.user_card_interactions where user_id = $1::uuid and card_id = $2::uuid", [proUser, qCeb3]);
  assert.equal(uciCeb3, 0);

  // Proficiência em node1 avançou exatamente pelas 2 questões aprovadas do simulado (não duplicou na rechamada)
  const progressAfter = await one("select analytics_topic as value from public.papiragram_topic_progress where user_id = $1::uuid and node_id = $2::uuid", [proUser, node1]);
  assert.equal(Number(progressAfter.attempts), attemptsBefore + 2);

  // 6. Simulado padrão (FGV + FCC) com em branco permitido e nota bruta = líquida
  await act(proUser);
  const stdExam = await one(
    "select public.start_papiragram_mock_exam('custom', 10, null, null, null, ARRAY['FGV', 'FCC'], null, 'misto', 'manual', 600, null) as value"
  );
  assert.equal(stdExam.success, true);
  assert.equal(stdExam.criterion, "standard");
  assert.equal(stdExam.timer_seconds, 600);
  assert.equal(stdExam.questions.length, 2);

  const stdFinish = await one("select public.finish_papiragram_mock_exam($1::uuid, 40000, $2::jsonb) as value", [
    stdExam.id,
    JSON.stringify({
      [qFgv]: { option_id: "A", tempo_ms: 25000, doubt: false },
      [qFcc]: { option_id: null, tempo_ms: 15000, doubt: true }
    })
  ]);
  assert.equal(stdFinish.success, true, JSON.stringify(stdFinish));
  assert.equal(stdFinish.report.correct, 1);
  assert.equal(stdFinish.report.blank, 1);
  assert.equal(stdFinish.report.score_raw, 1);
  assert.equal(stdFinish.report.score_net, 1);
});
