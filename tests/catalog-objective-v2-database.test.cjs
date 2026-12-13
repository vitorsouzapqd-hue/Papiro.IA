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
    grant select on public.user_active_nodes, public.user_node_fsrs to authenticated, service_role;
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

  return db;
}

test("Entrega 1C · Matriz de política de catálogo, falhas seguras e ciclo de arquivamento no Postgres local", { skip: !hasPglite }, async t => {
  const db = await setupDatabase(t);
  const one = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.value;
  const act = async (id = "", role = "authenticated") => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    if (role !== "postgres") await db.exec("set role " + role);
  };
  const reset = () => act("", "postgres");

  const admin = randomUUID();
  const proStudent = randomUUID();
  const freeStudent = randomUUID();
  const emptyTemplateStudent = randomUUID();
  await db.query("insert into auth.users (id, created_at, email_confirmed_at) values ($1, now(), now()), ($2, now(), now()), ($3, now(), now()), ($4, now(), now())",
    [admin, proStudent, freeStudent, emptyTemplateStudent]);
  await db.query("insert into public.papiragram_profiles (user_id, is_admin, is_pro) values ($1, true, true), ($2, false, true), ($3, false, false), ($4, false, true)",
    [admin, proStudent, freeStudent, emptyTemplateStudent]);
  await db.query(`insert into papiragram_private.user_subscriptions (user_id, provider, period_key, status, current_period_start, current_period_end)
    values ($1::uuid, 'legacy', $1::text, 'active', '-infinity', 'infinity'),
           ($2::uuid, 'legacy', $2::text, 'active', '-infinity', 'infinity'),
           ($3::uuid, 'legacy', $3::text, 'active', '-infinity', 'infinity')`,
    [admin, proStudent, emptyTemplateStudent]);

  // Taxonomia: 2 disciplinas, sendo uma com folha P (terá 25 v2 + legado) e outra só com legado
  const disc1 = randomUUID();
  const leaf1 = randomUUID();
  const disc2 = randomUUID();
  const leaf2 = randomUUID();
  await db.query(`insert into public.taxonomy_nodes (id, parent_id, level, slug, name, sort_order, is_active) values
    ($1, null, 1, 'direito-const', 'Direito Constitucional', 1, true),
    ($2, $1, 2, 'direitos-fundamentais', 'Direitos Fundamentais', 1, true),
    ($3, null, 1, 'portugues', 'Português', 2, true),
    ($4, $3, 2, 'crase', 'Crase', 1, true)`,
    [disc1, leaf1, disc2, leaf2]);

  const templateMain = randomUUID();
  const templateEmptyV2 = randomUUID();
  await db.query("insert into public.exam_templates (id, title, is_active) values ($1, 'Edital Principal', true), ($2, 'Edital Só Legado', true)",
    [templateMain, templateEmptyV2]);
  await db.query("insert into public.exam_template_nodes (template_id, node_id, editorial_tier, priority_order) values ($1, $2, 'P1', 1), ($1, $3, 'P2', 2), ($4, $3, 'P1', 1)",
    [templateMain, leaf1, leaf2, templateEmptyV2]);
  await db.query("update public.papiragram_profiles set active_exam_template_id = $1 where user_id in ($2, $3)", [templateMain, proStudent, freeStudent]);
  await db.query("update public.papiragram_profiles set active_exam_template_id = $1 where user_id = $2", [templateEmptyV2, emptyTemplateStudent]);
  await db.query("insert into public.user_active_nodes (user_id, node_id, discipline_id, template_id) values ($1, $2, $3, $4), ($1, $5, $6, $4)",
    [proStudent, leaf1, disc1, templateMain, leaf2, disc2]);
  await db.query("insert into public.user_active_nodes (user_id, node_id, discipline_id, template_id) values ($1, $2, $3, $4)",
    [emptyTemplateStudent, leaf2, disc2, templateEmptyV2]);

  // Configura leaf1 como P (meta 25 questões) e cria dossiê v2 aprovado com 25 questões
  await act(admin);
  await db.query("select public.factory_set_mrp_target($1, 'P', 'P1', '{}'::jsonb)", [leaf1]);
  await reset();

  const dossierId = randomUUID();
  await db.query("insert into public.editorial_dossiers (id, primary_node_id, block_slug, batch_id, source_title, page_range, atomic_facts, status) values ($1, $2, 'bloco-1', 'lote-1', 'CF/88', '1-10', '[]'::jsonb, 'aprovado')",
    [dossierId, leaf1]);

  const v2Ids = [];
  for (let i = 0; i < 25; i++) {
    const id = randomUUID();
    v2Ids.push(id);
    const isN1 = i < 10;
    await db.query(`insert into public.feed_cards (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, style, dossier_id, content_payload)
      values ($1, 'question', 'gerado_ia', $2, $3, $4, 'papiragram', $5, $6)`,
      [
        id, disc1, leaf1, isN1 ? "letra_lei" : "fgv", dossierId,
        {
          formato: "certo_errado",
          cognitive_tier: isN1 ? "memorizacao" : "caso_concreto",
          banca: isN1 ? "PAPIRAGRAM" : "FGV",
          enunciado: `Questão v2 ${i + 1} sobre direitos fundamentais`,
          alternativas: [{ id: "certo", texto: "Certo" }, { id: "errado", texto: "Errado" }],
          gabarito: "certo",
          comentario: "Comentário técnico v2.",
          sub_angle: "angulo-" + i
        }
      ]);
  }
  // Um carrossel v2 para testar objective_questions_only=false + factory_v2_catalog_only=true
  const v2CarouselId = randomUUID();
  await db.query(`insert into public.feed_cards (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, dossier_id, content_payload)
    values ($1, 'carousel', 'gerado_ia', $2, $3, 'letra_lei', $4, $5)`,
    [v2CarouselId, disc1, leaf1, dossierId, { titulo: "Carrossel v2", slides: [{ heading: "Tela 1", body: "Texto" }], sub_angle: "carrossel-1" }]);

  // Aceite individual e publicação do lote pelo fluxo real da 1B
  const v2Drafts = (await db.query("select id, public.card_version_token(f) as token from public.feed_cards f where dossier_id = $1", [dossierId])).rows;
  await act(admin);
  for (const row of v2Drafts) {
    await db.query("select public.studio_approve_factory_card($1, $2, false)", [row.id, row.token]);
  }
  await db.query("select public.studio_publish_factory_batch($1)", [dossierId]);
  await reset();

  // Legados em leaf1: 1 objetiva, 1 flashcard legado (card_type='question', formato='flashcard'), 1 carrossel legado
  const legacyQuestionId = randomUUID();
  const legacyFlashcardId = randomUUID();
  const legacyCarouselId = randomUUID();
  const legacyLeaf2Id = randomUUID();
  const otherArchivedId = randomUUID();

  await db.query(`insert into public.feed_cards (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload) values
    ($1, 'question', 'aprovado', $5, $6, 'letra_lei', $9),
    ($2, 'question', 'aprovado', $5, $6, 'letra_lei', $10),
    ($3, 'carousel', 'aprovado', $5, $6, 'letra_lei', $11),
    ($4, 'question', 'aprovado', $7, $8, 'cebraspe', $12),
    ($13, 'question', 'arquivado', $7, $8, 'cebraspe', $14)`,
    [
      legacyQuestionId, legacyFlashcardId, legacyCarouselId, legacyLeaf2Id,
      disc1, leaf1, disc2, leaf2,
      { formato: "multipla_escolha", enunciado: "Legado objetivo leaf1", alternativas: [{ id: "a", texto: "A" }, { id: "b", texto: "B" }], gabarito: "a", comentario: "OK" },
      { formato: "flashcard", frente: "Flashcard legado disfarçado", verso: "Verso" },
      { titulo: "Carrossel legado leaf1", slides: [{ heading: "S1", body: "B1" }] },
      { formato: "certo_errado", enunciado: "Legado objetivo leaf2 crase", alternativas: [{ id: "certo", texto: "Certo" }, { id: "errado", texto: "Errado" }], gabarito: "certo", comentario: "OK" },
      otherArchivedId,
      { formato: "certo_errado", enunciado: "Arquivado sem desafio", alternativas: [{ id: "certo", texto: "Certo" }, { id: "errado", texto: "Errado" }], gabarito: "certo" }
    ]);

  // 1. Permissões: anon e authenticated não-admin não alteram política
  await act("", "anon");
  await assert.rejects(() => db.query("select public.set_papiragram_catalog_policy(false, true)"));
  await act(proStudent);
  await assert.rejects(() => db.query("select public.set_papiragram_catalog_policy(false, true)"), /42501|Acesso administrativo/);

  // 2. Onboarding respeita flags e retorna is_onboarding_active=false quando steps=[]
  const onbCarouselId = randomUUID();
  await reset();
  await db.query("insert into public.feed_cards (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload) values ($1, 'carousel', 'aprovado', $2, $3, 'letra_lei', $4)",
    [onbCarouselId, disc1, leaf1, { titulo: "Onb Carrossel", slides: [{ heading: "T", body: "B" }] }]);
  await db.query("insert into public.onboarding_sequence_cards (exam_template_id, step_order, card_id, reinforcement_card_id, bonus_card_id, is_active) values ($1, 1, $2, $3, $4, true)",
    [templateMain, legacyQuestionId, legacyCarouselId, legacyFlashcardId]);

  await act(proStudent);
  const onbDefault = await one("select public.get_onboarding_sequence($1) value", [templateMain]);
  assert.equal(onbDefault.is_onboarding_active, true);
  assert.equal(onbDefault.steps.length, 1);
  assert.equal(onbDefault.steps[0].reinforcement_card, null, "Não deve vazar carrossel no onboarding com objective_questions_only=true");
  assert.equal(onbDefault.steps[0].bonus_card, null, "Não deve vazar flashcard legado no onboarding com objective_questions_only=true");

  // Liga factory_v2_catalog_only=true: onboarding só tinha card legado -> steps=[] -> is_onboarding_active=false
  await act(admin);
  await db.query("select public.set_papiragram_catalog_policy(true, true)");
  await act(proStudent);
  const onbV2Empty = await one("select public.get_onboarding_sequence($1) value", [templateMain]);
  assert.equal(onbV2Empty.steps.length, 0);
  assert.equal(onbV2Empty.is_onboarding_active, false);

  // get_papiragram_first_card retorna NULL quando não há candidato v2 para templateEmptyV2 (sem relaxar para legado)
  await reset();
  await db.query("insert into papiragram_private.onboarding_completion (user_id, skipped, boards) values ($1, false, '{PAPIRAGRAM}')", [emptyTemplateStudent]);
  await act(emptyTemplateStudent);
  const firstCardNull = await one("select public.get_papiragram_first_card() value");
  assert.equal(firstCardNull, null, "get_papiragram_first_card não pode relaxar factory_v2_catalog_only");

  // 3. Matriz 2x2x2: testar objective_questions_only=false + factory_v2_catalog_only=true nos 4 baldes de get_for_you_queue
  await reset();
  await db.query("insert into public.user_node_fsrs (user_id, node_id, discipline_id, focus_state, due_date, stability) values ($1, $2, $3, 'active', now() - interval '1 hour', 1.0)",
    [proStudent, leaf1, disc1]);
  await act(admin);
  await db.query("select public.set_papiragram_catalog_policy(false, true)");
  await act(proStudent);
  const qFalseTrue = await one("select public.get_for_you_queue(30, '{}'::uuid[]) value");
  assert.equal(qFalseTrue.success, true);
  assert.ok(qFalseTrue.cards.length > 0);
  for (const c of qFalseTrue.cards) {
    assert.ok(v2Ids.includes(c.id) || c.id === v2CarouselId, "Com factory_v2_catalog_only=true todos os 4 baldes devem retornar apenas cards v2");
  }

  // Testar freemium true/false em get_explore_feed e search_focus_cards
  await reset();
  await db.query("update papiragram_private.access_policy set enforce_freemium = true where singleton");
  await act(freeStudent);
  const freeExplore = await one("select public.get_explore_feed('browse', null, null, null, 20, 0) value");
  assert.equal(freeExplore.success, true);
  const freeFocus = await one("select public.search_focus_cards('', null, 20, 0) value");
  assert.equal(freeFocus.code, "PRO_REQUIRED");
  await reset();
  await db.query("update papiragram_private.access_policy set enforce_freemium = false where singleton");
  await act(freeStudent);
  const nonFreemiumExplore = await one("select public.get_explore_feed('browse', null, null, null, 20, 0) value");
  assert.equal(nonFreemiumExplore.code, "PRO_REQUIRED");

  // Voltar para objective_questions_only=true, factory_v2_catalog_only=false
  await act(admin);
  await db.query("select public.set_papiragram_catalog_policy(true, false)");

  // 4. Exclusão rigorosa de flashcards legados em todas as entradas novas + error_notebook
  await reset();
  // Registra erro no legacyQuestionId, legacyFlashcardId e legacyLeaf2Id para proStudent
  await db.query(`insert into public.user_card_interactions (user_id, card_id, node_id, is_correct, feed_source, answered_at)
    values ($1, $2, $3, false, 'for_you', now() - interval '2 days'),
           ($1, $4, $3, false, 'for_you', now() - interval '2 days'),
           ($1, $5, $6, false, 'for_you', now() - interval '2 days')`,
    [proStudent, legacyQuestionId, leaf1, legacyFlashcardId, legacyLeaf2Id, leaf2]);
  await db.query(`insert into public.user_error_notebook (user_id, card_id, mistakes, consecutive_correct, last_error_at)
    values ($1, $2, 1, 0, now() - interval '2 days'),
           ($1, $3, 1, 0, now() - interval '2 days')
    on conflict do nothing`,
    [proStudent, legacyQuestionId, legacyFlashcardId]);
  await db.query("insert into public.user_saved_cards (user_id, card_id) values ($1, $2)", [proStudent, legacyQuestionId]);

  await act(proStudent);
  const nbBefore = await one("select public.get_error_notebook($1, null, null, false, 20, null, null, true) value", [disc1]);
  assert.equal(nbBefore.total, 1, "Flashcard legado não deve aparecer no Caderno de Erros com objective_questions_only=true");
  assert.equal(nbBefore.items[0].card_id, legacyQuestionId);

  const focusAll = await one("select public.search_focus_cards('', null, 50, 0) value");
  assert.ok(!focusAll.items.some(i => i.id === legacyFlashcardId || i.id === legacyCarouselId || i.id === v2CarouselId));

  // light_review prioriza N1 e nunca retorna carrossel/flashcard
  const lightRev = await one("select public.get_explore_feed('light_review', $1, null, null, 30, 0) value", [disc1]);
  assert.equal(lightRev.success, true);
  assert.ok(lightRev.items.length > 0);
  assert.equal(lightRev.items[0].difficulty_tier, "letra_lei");
  assert.ok(lightRev.items.every(i => i.card_type === "question" && i.content_payload.formato !== "flashcard"));

  // 5. Descoberta vs. Progresso com factory_v2_catalog_only=true
  await act(admin);
  await db.query("select public.set_papiragram_catalog_policy(true, true)");
  await act(proStudent);
  const storiesV2 = (await db.query("select id from public.get_papiragram_story_disciplines()")).rows.map(r => r.id);
  assert.deepEqual(storiesV2, [disc1], "Stories deve listar apenas disc1 que tem oferta v2");
  const snapshotTopicsCount = await one("select (public.get_user_analytics_snapshot($1, 84, false)->>'topics_count')::int value", [templateMain]);
  assert.equal(snapshotTopicsCount, 2, "papiragram_student_topics não deve filtrar por dossier_id para proteger Progresso");

  // 6. Ciclo antes e depois de archive_legacy_node_cards com o MESMO card (legacyQuestionId)
  // Registrar desafio publicado e iniciar simulado antes do arquivamento
  await act(proStudent);
  const pubChal = await one("select public.register_published_challenge($1, null) value", [legacyQuestionId]);
  assert.equal(pubChal.success, true);

  await act(admin);
  await db.query("select public.set_papiragram_catalog_policy(true, false)");
  await act(proStudent);
  const examStart = await one("select public.start_papiragram_mock_exam('disciplines', 10, 'standard', ARRAY[$1]::uuid[]) value", [disc1]);
  assert.equal(examStart.success, true);

  // Prévia de arquivamento em leaf1: só objetivas legadas (carrossel e flashcard ficam intactos)
  await act(admin);
  const preview = await one("select public.factory_legacy_archive_preview($1) value", [leaf1]);
  assert.equal(preview.total, 1);
  assert.deepEqual(preview.ids, [legacyQuestionId]);

  // Token obsoleto se cobertura v2 mudar (ex.: aprovar/desatualizar 1 card v2 ou alterar conjunto)
  await reset();
  await db.query("update public.feed_cards set status = 'desatualizado' where id = $1", [v2Ids[0]]);
  await act(admin);
  await assert.rejects(() => db.query("select public.archive_legacy_node_cards($1, $2)", [leaf1, preview.token]), /40001|escopo|cobertura/);
  await act(admin);
  await db.query("update public.feed_cards set status = 'aprovado' where id = $1", [v2Ids[0]]);

  // Executa arquivamento válido
  await act(admin);
  const archivedCount = await one("select public.archive_legacy_node_cards($1, $2) value", [leaf1, preview.token]);
  assert.equal(archivedCount, 1);

  // Confirma que carrossel legado e flashcard legado continuam aprovados (não foram arquivados porque meta=0)
  const untouched = (await db.query("select id, status from public.feed_cards where id = any($1::uuid[])", [[legacyCarouselId, legacyFlashcardId]])).rows;
  assert.ok(untouched.every(r => r.status === "aprovado"));

  // Após arquivamento:
  await act(proStudent);
  // 6a. Salvos: get_explore_feed('saved') exclui arquivado; RLS direta em feed_cards ainda permite leitura na Biblioteca
  const savedFeedAfter = await one("select public.get_explore_feed('saved', null, null, null, 20, 0) value");
  assert.equal(savedFeedAfter.items.length, 0);
  const savedDirect = (await db.query("select id, status from public.feed_cards where id = $1", [legacyQuestionId])).rows;
  assert.equal(savedDirect.length, 1);
  assert.equal(savedDirect[0].status, "arquivado");

  // 6b. Caderno de Erros: sai da fila e do total
  const nbAfter = await one("select public.get_error_notebook($1, null, null, false, 20, null, null, true) value", [disc1]);
  assert.equal(nbAfter.total, 0);

  // 6c. submit_card_answer bloqueia arquivado
  const ansArchived = await one("select public.submit_card_answer($1, 'for_you', null, 1500, 'a', 'UTC', $2, false, null) value",
    [legacyQuestionId, randomUUID()]);
  assert.equal(ansArchived.success, false);

  // 6d. Simulado iniciado antes continua concluível normalmente
  const responses = {};
  for (const q of examStart.questions) {
    responses[q.card_id] = { option_id: q.alternativas[0].id, elapsed_ms: 1000 };
  }
  const examFinish = await one("select public.finish_papiragram_mock_exam($1, 15000, $2::jsonb) value", [examStart.id, responses]);
  assert.equal(examFinish.success, true);

  // 6e. Desafio publicado arquivado continua acessível via get_published_challenge_card; outro arquivado sem desafio permanece bloqueado
  await act("", "anon");
  const pubFound = await one("select public.get_published_challenge_card($1, null, null) value", [legacyQuestionId]);
  assert.equal(pubFound.id, legacyQuestionId);
  assert.equal(pubFound.challenge_archived, true);
  const unpubBlocked = await one("select public.get_published_challenge_card($1, null, null) value", [otherArchivedId]);
  assert.equal(unpubBlocked, null);
});
