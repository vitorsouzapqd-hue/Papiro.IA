const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const { stableId } = require("../factory/scripts/lib/workspace.cjs");
const { createPlan } = require("../factory/scripts/lib/editorial-matrix.cjs");

const pglite = process.env.PAPIRO_ACHIEVEMENTS_PGLITE;
const migration = name => readFileSync(join(__dirname, "../supabase/migrations", name + ".sql"), "utf8");

function before(sql, statement) {
  const end = sql.indexOf(statement);
  assert.ok(end > 0, statement);
  return sql.slice(0, end);
}

test("Studio Editorial com as migrations versionadas no Postgres local", { skip: !pglite }, async t => {
  const { PGlite } = require(pglite);
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(readFileSync(join(__dirname, "fixtures/achievement-database.sql"), "utf8"));
  await db.exec(`set check_function_bodies = true;
    alter role service_role bypassrls;
    alter table auth.users add column created_at timestamptz default now();
    create table public.exam_template_nodes (
      template_id uuid, node_id uuid, editorial_tier text, priority_order integer not null default 100
    );
    grant select on public.feed_cards, public.taxonomy_nodes to authenticated, service_role;
    grant update on public.feed_cards to authenticated;
    grant update on public.taxonomy_nodes to service_role;
    grant insert, update on public.feed_cards to service_role;`);

  const contracts = migration("20261211190322_contratos_motor_proficiencia_v2");
  await db.exec(migration("20261211141425_studio_editorial"));
  await db.exec(before(migration("20261211185838_motor_proficiencia_v2"),
    "create or replace function public.accumulate_papiragram_analytics()"));
  await db.exec(contracts.slice(contracts.indexOf("create or replace function papiragram_private.on_card_invalidated()")));
  await db.exec(migration("20261211191030_pesos_quarentena_proficiencia_v2"));
  await db.exec(`create trigger trg_evaluate_card_report_quarantine after insert on public.card_reports
    for each row execute function public.fn_evaluate_card_report_quarantine();`);
  await db.exec(migration("20261211193055_content_factory_v2"));
  await db.exec(migration("20261211193956_factory_review_snapshot"));
  await db.exec(before(migration("20261211235110_canonical_taxonomy_order"),
    "CREATE OR REPLACE FUNCTION public.get_user_analytics_snapshot("));

  await db.exec(migration("20261212003500_papiragram_achievements"));
  await db.exec(migration("20261212044949_studio_editorial_stage_one"));

  const one = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.value;
  const admin = randomUUID();
  const student = randomUUID();
  await db.query("insert into auth.users (id) values ($1),($2)", [admin, student]);
  await db.query("insert into public.papiragram_profiles (user_id,is_admin) values ($1,true),($2,false)", [admin, student]);
  const act = async (id, role = "authenticated") => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
    await db.exec("set role " + role);
  };
  const node = (name, parent, level, order, active = true) => one(
    `insert into public.taxonomy_nodes (name,slug,parent_id,level,sort_order,is_active)
     values ($1,$1,$2,$3,$4,$5) returning id value`, [name, parent, level, order, active]);
  const discipline = await node("Direito", null, 1, 1);
  const group = await node("Grupo", discipline, 2, 1);
  const child = await node("Filho ativo", group, 3, 1);
  const leaf = await node("Folha com filho inativo", discipline, 2, 2);
  const inactive = await node("Filho inativo", leaf, 3, 1, false);
  await node("Inativo sem cards", discipline, 2, 3, false);
  const dossier = await one(`insert into public.editorial_dossiers (primary_node_id,block_slug,source_title,page_range)
    values ($1,'lote','Fonte','1') returning id value`, [child]);

  const card = (name, subject, status, lot = null, reviewer = null, subAngle = null) => one(
    `insert into public.feed_cards (discipline_id, primary_node_id, card_type, status, concept_key,
       content_payload, dossier_id, reviewed_by)
     values ($1,$2,'question',$3,$4,$5,$6,$7) returning id value`,
    [discipline, subject, status, name, { formato: "certo_errado", gabarito: "C", enunciado: name, sub_angle: subAngle }, lot, reviewer]);
  const report = (id, key) => one(`insert into public.card_reports (card_id,reporter_key,user_id,reason,card_snapshot)
    values ($1,$2,$3,'gabarito_errado','{}') returning id value`, [id, key, student]);
  const standalone = await card("Radar avulso", child, "gerado_ia", null, null, "conceito-legado");
  const factory = await card("Radar v2", child, "gerado_ia", dossier);
  const reviewed = await card("Radar revisado", child, "arquivado", dossier, admin);
  await card("Legado inativo", inactive, "aprovado");
  await report(standalone, "avulso");
  await report(factory, "fabrica");

  await t.test("Etapa 3 separa estoque e filtra o Radar no Postgres", async () => {
    await db.exec(migration("20261212150000_studio_editorial_stage_three"));
    const template = randomUUID();
    await db.query(`insert into public.exam_template_nodes (template_id, node_id, editorial_tier, priority_order)
      values ($1,$2,'P3',9),($1,$3,'P2',1),($1,$4,'P1',1)`, [template, group, child, leaf]);
    await db.query("update public.feed_cards set ai_batch_id = 'lote-avulso' where id = $1", [standalone]);
    await db.exec("begin");
    try {
      await card("Objetiva", child, "aprovado");
      await db.query(`insert into public.feed_cards (discipline_id,primary_node_id,card_type,status,content_payload,dossier_id)
        values ($1,$2,'question','aprovado','{"formato":"flashcard"}',$3),
          ($1,$2,'flashcard','aprovado','{"formato":"flashcard"}',$3)`, [discipline, child, dossier]);
      await act(admin);
      const catalog = await one("select public.get_studio_catalog_summary() value");
      const mix = catalog.topics.find(topic => topic.node_id === child).mix.filter(bucket => bucket.status === "aprovado");
      assert.equal(mix.reduce((total, bucket) => total + bucket.factory_count, 0), 2);
      assert.equal(mix.reduce((total, bucket) => total + bucket.legacy_count, 0), 1);

      const coverage = await one("select public.get_studio_exam_coverage($1) value", [template]);
      assert.deepEqual(coverage.map(row => row.node_id), [child, leaf, group]);
      assert.deepEqual(coverage.map(row => row.questions), [1, 0, 0]);
      const radar = (filterCard, subject, batch) => one(
        "select public.get_studio_curate_page('gerado_ia','Radar',true,50,0,$1,$2,$3) value",
        [filterCard, subject, batch]);
      assert.deepEqual((await radar(standalone, child, "lote-avulso")).cards.map(card => card.id), [standalone]);
      assert.deepEqual((await radar(null, "filho ativo", dossier)).cards.map(card => card.id), [factory]);
      assert.equal((await radar(factory, null, "lote-avulso")).total, 0);
      const approved = await one("select public.studio_approve_filtered_drafts(null,'Radar',true,1,$1,$2,$3) value",
        [standalone, child, "lote-avulso"]);
      assert.equal(approved, 1);
      await act(student);
      await assert.rejects(radar(null, child, null), { code: "42501" });
    } finally {
      await db.exec("rollback");
    }
  });

  await t.test("folhas ativas, MRP estrutural, override e ordem canônica", async () => {
    await act(admin);
    const catalog = await one("select public.get_studio_catalog_summary() value");
    const rows = new Map(catalog.topics.map(row => [row.node_id, row]));
    assert.equal(catalog.metrics.covered, 0);
    assert.equal(catalog.metrics.empty, 2);
    assert.equal(rows.get(leaf).is_leaf, true);
    assert.equal(rows.get(inactive).is_active, false);
    assert.equal(rows.get(inactive).approved_count, 1);
    assert.equal(rows.get(group).is_leaf, false);
    assert.equal(rows.get(child).standalone_draft_count, 1);
    assert.equal(rows.get(child).factory_draft_count, 1);
    const list = () => one("select public.factory_list_mrp(null,20,0) value");
    const orders = await list();
    assert.deepEqual(orders.map(row => row.primary_node_id), [group, child, leaf]);
    assert.equal(orders[0].density_tier, "G");
    assert.equal(orders[0].can_archive, false);
    assert.ok(Object.values(orders[0].targets).every(target => target === 0));
    assert.ok(Object.values(orders[0].gaps).every(gap => gap === 0));
    assert.equal(orders[2].density_tier, "M");
    await assert.rejects(one("select public.archive_legacy_node_cards($1) value", [group]), { code: "22023" });
    await db.query("insert into public.editorial_mrp_targets (primary_node_id,density_tier,priority) values ($1,'P','P2')", [group]);
    assert.equal((await list())[0].density_tier, "P");
    assert.equal((await list())[0].priority, "P2");
    await act("", "service_role");
    assert.equal((await one("select public.get_mrp_production_order($1) value", [leaf])).density_tier, "M");
  });

  await t.test("Catálogo e Radar aprovam só avulsos e retornam metadados da Fábrica", async () => {
    await act(admin);
    const page = (status, query, reports, limit = 50) => one(
      "select public.get_studio_curate_page($1,$2,$3,$4,0) value", [status, query, reports, limit]);
    const narrow = await page("gerado_ia", "Radar", true, 1);
    assert.equal(narrow.cards.length, 1);
    assert.equal(narrow.draft_count, 2);
    assert.equal(narrow.standalone_draft_count, 1);
    assert.equal(narrow.factory_draft_count, 1);
    const { cards } = await page(null, "Radar", false);
    const byId = new Map(cards.map(row => [row.id, row]));
    assert.equal(byId.get(standalone).dossier_id, null);
    assert.equal(byId.get(factory).dossier_id, dossier);
    assert.equal(byId.get(factory).reviewed_by, null);
    assert.equal(byId.get(reviewed).reviewed_by, admin);
    assert.equal((await page("gerado_ia", "Radar v2", true)).standalone_draft_count, 0);
    assert.equal((await page("arquivado", "Radar", false)).standalone_draft_count, 0);
    const approve = (subject, query, reports, count) => one(
      "select public.studio_approve_filtered_drafts($1,$2,$3,$4) value", [subject, query, reports, count]);
    await assert.rejects(approve(child, "Radar", false, 2), { code: "40001" });
    assert.equal(await approve(null, "Radar v2", true, 0), 0);
    assert.equal(await approve(null, "Radar", true, 1), 1);
    await db.exec("reset role");
    const catalogDraft = await card("Catálogo avulso", child, "gerado_ia");
    await act(admin);
    assert.equal(await approve(child, "", false, 1), 1);
    const updated = await page("aprovado", "Catálogo", false);
    assert.equal(updated.cards[0].id, catalogDraft);
    assert.equal((await page("gerado_ia", "Radar v2", true)).factory_draft_count, 1);
    assert.equal(await one("select public.studio_batch_update_card_status(array[$1]::uuid[],'approved') value", [factory]), 0);
    assert.equal(await one("select public.studio_batch_update_card_status(array[$1]::uuid[],'approved') value", [reviewed]), 1);
  });

  await t.test("Arquivar preserva o histórico e anular ou desatualizar refaz a proficiência", async () => {
    await db.exec("reset role");
    const mrpTopic = await node("Assunto com reposição", discipline, 2, 4);
    const replacementLot = await one(`insert into public.editorial_dossiers (primary_node_id,block_slug,source_title,page_range)
      values ($1,'reposicao','Fonte','2') returning id value`, [mrpTopic]);
    await card("Reposição aprovada", mrpTopic, "aprovado", replacementLot, admin);
    const archived = await card("Substituição", leaf, "aprovado");
    const legacy = await card("Substituição no MRP", mrpTopic, "aprovado");
    const invalid = await card("Invalidada", leaf, "aprovado");
    const corrected = await card("Corrigida", leaf, "aprovado");
    const annulled = await card("Anulada", leaf, "aprovado");
    const rejected = await card("Improcedente", leaf, "aprovado");
    const archivedReport = await report(archived, "historico");
    const decisions = new Map();
    for (const id of [corrected, annulled, rejected]) decisions.set(id, await report(id, id));
    await db.query(`insert into public.editorial_mrp_targets (primary_node_id, target_questions, target_carousels,
      target_flashcards, target_pills, target_polls) values ($1,1,0,0,0,0)`, [mrpTopic]);
    await db.query(`insert into public.user_card_interactions (user_id,card_id,node_id,is_correct,answered_at,
      study_date,analytics_order,proficiency_kind,proficiency_difficulty)
      values ($1,$2,$3,false,now(),current_date,0,'objective',2)`, [student, legacy, mrpTopic]);
    for (const [order, id] of [archived, invalid, corrected, annulled, rejected].entries()) {
      await db.query(`insert into public.user_card_interactions (user_id,card_id,node_id,is_correct,answered_at,
        study_date,analytics_order,proficiency_kind,proficiency_difficulty)
        values ($1,$2,$3,false,now() + $4 * interval '1 minute',current_date,$4,'objective',2)`, [student, id, leaf, order + 1]);
    }
    const progress = () => one("select analytics_topic value from public.papiragram_topic_progress where user_id=$1 and node_id=$2", [student, leaf]);
    const history = id => one(`select jsonb_build_object('status',f.status,'counted',i.is_proficiency_counted,
      'valid',i.invalidated_at is null,'notebook',n.invalidated_at is null) value
      from public.feed_cards f join public.user_card_interactions i on i.card_id=f.id
      join public.user_error_notebook n on n.card_id=i.card_id and n.user_id=i.user_id
      where f.id=$1 and i.user_id=$2`, [id, student]);
    const initial = await progress();
    const mrpProgress = () => one("select analytics_topic value from public.papiragram_topic_progress where user_id=$1 and node_id=$2", [student, mrpTopic]);
    const beforeMrpArchive = await mrpProgress();
    assert.equal(initial.attempts, 5);
    await act(admin);
    assert.equal(await one("select public.studio_batch_update_card_status(array[$1]::uuid[],'archived') value", [archived]), 1);
    assert.equal(await one("select public.archive_legacy_node_cards($1) value", [mrpTopic]), 1);
    await db.exec("reset role");
    for (const id of [archived, legacy]) {
      assert.deepEqual(await history(id), { status: "arquivado", counted: true, valid: true, notebook: true });
    }
    assert.deepEqual(await progress(), initial);
    assert.deepEqual(await mrpProgress(), beforeMrpArchive);
    await db.query("select public.recompute_topic_analytics_for_card($1)", [archived]);
    await db.query("update public.feed_cards set status='revisao' where id=$1", [annulled]);
    assert.deepEqual(await progress(), initial);
    await db.query("update public.feed_cards set status='desatualizado' where id=$1", [invalid]);
    assert.equal((await progress()).attempts, 4);
    assert.deepEqual(await history(invalid), { status: "desatualizado", counted: false, valid: false, notebook: false });

    const resolve = (id, status) => one("select public.resolve_papiragram_card_report($1,$2) value", [id, status]);
    await act("", "anon");
    await assert.rejects(resolve(decisions.get(annulled), "anulado"), { code: "42501" });
    await act(student);
    await assert.rejects(resolve(decisions.get(annulled), "anulado"), { code: "42501" });
    await act(admin);
    await assert.rejects(db.query("update public.card_reports set status='anulado' where id=$1", [decisions.get(annulled)]), { code: "42501" });
    for (const [id, status] of [[corrected, "corrigido"], [rejected, "improcedente"], [annulled, "anulado"]]) {
      assert.deepEqual(await resolve(decisions.get(id), status), { success: true, changed: true });
    }
    assert.deepEqual(await resolve(decisions.get(annulled), "improcedente"), { success: true, changed: false });
    await db.exec("reset role");
    const { rows } = await db.query(`select id,status,resolved_at is not null as resolved from public.card_reports
      where id=any($1::uuid[])`, [[...decisions.values()]]);
    const states = new Map(rows.map(row => [row.id, [row.status, row.resolved]]));
    assert.deepEqual([...decisions.values()].map(id => states.get(id)), [["corrigido", true], ["anulado", true], ["improcedente", true]]);
    assert.equal((await progress()).attempts, 3);
    assert.deepEqual(await history(annulled), { status: "desatualizado", counted: false, valid: false, notebook: false });
    for (const id of [corrected, rejected]) {
      assert.deepEqual(await history(id), { status: "aprovado", counted: true, valid: true, notebook: true });
    }
    await act(admin);
    assert.deepEqual(await resolve(archivedReport, "anulado"), { success: true, changed: true });
    await db.exec("reset role");
    assert.deepEqual(await history(archived), { status: "arquivado", counted: false, valid: false, notebook: false });
    assert.equal((await progress()).attempts, 2);
  });

  await db.exec(migration("20261212050544_studio_editorial_stage_two"));

  await t.test("MRP ordena antes de paginar, edita overrides e confere o escopo do legado", async () => {
    await db.exec("reset role");
    const subject = await node("Planejamento", discipline, 2, 12);
    const lot = await one(`insert into public.editorial_dossiers (primary_node_id,block_slug,source_title,page_range)
      values ($1,'planejamento','Fonte','7') returning id value`, [subject]);
    await card("Aprovado novo", subject, "aprovado", lot, admin);
    const pending = await card("Pendente novo", subject, "gerado_ia", lot);
    const question = await card("Questão antiga", subject, "aprovado");
    const flashcard = await card("Flashcard antigo", subject, "aprovado");
    await db.query("update public.feed_cards set content_payload = $2 where id=$1", [flashcard, { formato: "flashcard" }]);
    const targets = { questions: 3, carousels: 0, flashcards: 0, pills: 0, polls: 0 };
    const save = (density, priority, values) =>
      one("select public.factory_set_mrp_target($1,$2,$3,$4) value", [subject, density, priority, values]);
    const order = () => one("select public.get_mrp_production_order($1) value", [subject]);
    const preview = () => one("select public.factory_legacy_archive_preview($1) value", [subject]);
    const archive = token => one("select public.archive_legacy_node_cards($1,$2) value", [subject, token]);
    await act(student);
    await assert.rejects(save("P", "P2", targets), { code: "42501" });
    await assert.rejects(preview(), { code: "42501" });
    await act(admin);
    await save("P", "P2", { ...targets, flashcards: null });
    assert.equal((await order()).targets.flashcards, 6);
    assert.equal((await order()).target_overrides.flashcards, null);
    await save("M", "P3", { ...targets, questions: 1000 });
    const byNeed = await one("select public.factory_list_mrp('Direito',1,0,'need') value");
    assert.equal(byNeed[0].primary_node_id, subject);
    assert.equal(byNeed[0].priority, "P3");
    assert.equal(byNeed[0].gap_total, 998);
    const canonical = await one("select public.factory_list_mrp('Direito',1,0,'canonical') value");
    assert.equal(canonical[0].primary_node_id, group);
    assert.equal((await one("select public.factory_list_mrp($1,1,0,'canonical') value", [subject.toUpperCase()]))[0].primary_node_id, subject);
    await save("P", "P2", targets);
    const current = await order();
    assert.equal(current.gap_total, 1);
    assert.equal(current.gaps.questions, 1);
    assert.equal(current.approval_gap, 2);
    assert.equal(current.legacy_count, 2);
    assert.equal(current.can_archive, false);
    await assert.rejects(preview(), { code: "22023" });
    await save("P", "P2", { ...targets, questions: 1 });
    const scope = await preview();
    assert.deepEqual(scope.formats, { question: 1, flashcard: 1 });
    assert.deepEqual(new Set(scope.ids), new Set([question, flashcard]));
    assert.equal(scope.total, 2);
    await db.exec("reset role");
    await card("Legado incluído em paralelo", subject, "aprovado");
    await act(admin);
    await assert.rejects(archive(scope.token), { code: "40001" });
    assert.equal((await preview()).total, 3);
    assert.equal(await archive((await preview()).token), 3);
    assert.equal((await order()).legacy_count, 0);
    assert.equal(await one("select status::text value from public.feed_cards where id=$1", [pending]), "gerado_ia");
  });

  await t.test("Fila invalida tokens, audita a devolução e reenvia o mesmo ID pelo CLI", async () => {
    await db.exec("reset role");
    const subject = await node("Lote revisável", discipline, 2, 13);
    const slug = "lote-revisavel";
    const lotId = stableId("dossier", subject, slug);
    const lot = { id: lotId, primary_node_id: subject, block_slug: slug, source_title: "Fonte", page_range: "3",
      status: "aprovado", atomic_facts: [], normative_conflicts: [], divergences: [], mnemonics: [],
      jurisprudence: [], exam_insights: [], missing_gaps: [] };
    const draft = (angle, flags = []) => ({
      id: stableId("card", subject, slug, angle), dossier_id: lotId, card_type: "question", status: "gerado_ia",
      discipline_id: discipline, primary_node_id: subject, difficulty_tier: "letra_lei", concept_key: angle,
      legal_refs: ["Art. 1"], qa_flags: flags, style: "cebraspe",
      content_payload: { formato: "certo_errado", enunciado: "Card " + angle, sub_angle: angle }
    });
    const flagged = draft("alerta", ["Conferir gabarito"]);
    const clean = Array.from({ length: 8 }, (_, index) => draft("limpo-" + index));
    const stage = cards => one("select public.factory_stage_batch($1,$2) value", [lot, JSON.stringify(cards)]);
    const queue = (limit = 20, offset = 0) =>
      one("select public.factory_review_queue($1,$2,0,$3) value", [lotId, limit, offset]);
    const approve = (token, id = null) => one("select public.factory_approve_batch($1,$2,$3) value", [lotId, token, id]);
    const edit = (card, fields) => one("select public.factory_edit_review_card($1,$2,$3) value", [card.id, card.review_token, fields]);
    const returnCard = (card, reason) =>
      one("select public.factory_return_card($1,$2,$3) value", [card.id, card.review_token, reason]);
    await act(admin);
    await assert.rejects(stage([flagged]), { code: "42501" });
    await act("", "service_role");
    assert.deepEqual(await stage([flagged, ...clean]), { inserted: 9, revised: 0, existing: 0 });
    assert.deepEqual(await stage([flagged, ...clean]), { inserted: 0, revised: 0, existing: 9 });
    await act(admin);
    const first = await queue(2);
    assert.equal(first.sample.length, 2);
    assert.equal(first.remaining.length, 2);
    assert.equal(first.flagged[0].block_slug, slug);
    assert.equal(first.flagged[0].difficulty_tier, "letra_lei");
    const anotherPage = await queue(2, 2);
    assert.equal(first.clean_token, anotherPage.clean_token);
    assert.equal(new Set([...first.sample, ...first.remaining, ...anotherPage.remaining].map(row => row.id)).size, 6);
    for (const [field, value] of [["style", "papiragram"], ["difficulty_tier", "cebraspe"], ["concept_key", "revisado"]]) {
      const before = await queue();
      await db.query("update public.feed_cards set " + field + "=$1 where id=any($2::uuid[])", [value, [flagged.id, clean[0].id]]);
      await assert.rejects(approve(before.clean_token), { code: "40001" });
      await assert.rejects(approve(before.flagged[0].review_token, flagged.id), { code: "40001" });
    }
    const pending = (await queue()).flagged[0];
    const patch = { concept_key: "editado", legal_refs: ["Art. 2"], difficulty_tier: pending.difficulty_tier,
      content_payload: { ...pending.content_payload, enunciado: "Edição no Studio" } };
    await edit(pending, patch);
    await assert.rejects(edit(pending, patch), { code: "40001" });
    await assert.rejects(approve(pending.review_token, flagged.id), { code: "40001" });
    const edited = (await queue()).flagged[0];
    assert.equal(edited.content_payload.enunciado, "Edição no Studio");
    assert.equal(edited.concept_key, "editado");
    await assert.rejects(returnCard(edited, " \n\t "), { code: "22023" });
    await act(student);
    await assert.rejects(returnCard(edited, "Sem acesso"), { code: "42501" });
    await assert.rejects(edit(edited, patch), { code: "42501" });
    await act(admin);
    await returnCard(edited, "  Explique o inciso II. ");
    assert.equal((await queue()).flagged_count, 0);
    assert.equal(await one("select status::text value from public.feed_cards where id=$1", [flagged.id]), "arquivado");
    const reason = () => one("select reason value from public.editorial_factory_returns where card_id=$1", [flagged.id]);
    assert.equal(await reason(), "Explique o inciso II.");
    await act(student);
    assert.equal(await reason(), undefined);
    await act("", "service_role");
    const order = await one("select public.get_mrp_production_order($1) value", [subject]);
    assert.equal(order.returned_cards[0].reviewer_id, admin);
    assert.equal(order.returned_cards[0].id, flagged.id);
    assert.equal(order.returned_cards[0].reason, "Explique o inciso II.");
    assert.ok(order.dossier_sub_angles[lotId].includes("limpo-0"));
    const unchanged = { ...flagged, ...patch, style: edited.style };
    assert.deepEqual(await stage([unchanged]), { inserted: 0, revised: 0, existing: 1 });
    const fixed = { ...unchanged, content_payload: { ...patch.content_payload, enunciado: "Correção do inciso II" } };
    assert.deepEqual(await stage([fixed]), { inserted: 0, revised: 1, existing: 0 });
    assert.deepEqual(await stage([fixed]), { inserted: 0, revised: 0, existing: 1 });
    await act(admin);
    const ready = await queue();
    assert.equal(ready.flagged[0].id, flagged.id);
    assert.equal(await reason(), "Explique o inciso II.");
    const metrics = () => one("select public.get_studio_catalog_summary()->'metrics' value");
    const beforeBatch = await metrics();
    assert.equal(await approve(ready.clean_token), 8);
    const afterBatch = await metrics();
    assert.equal(afterBatch.approved, beforeBatch.approved + 8);
    assert.equal(afterBatch.drafts, beforeBatch.drafts - 8);
    assert.equal(await approve(ready.flagged[0].review_token, flagged.id), 1);
  });

  await t.test("Entrega 1A separa estoque e lotes e protege agrupadores no Postgres", async () => {
    await db.exec("reset role");
    const install = migration("20261213140841_factory_batch_matrix");
    await db.exec(install);
    await db.exec(install);
    const small = await node("Folha-P", discipline, 2, 21);
    const medium = await node("Folha-M", discipline, 2, 22);
    const large = await node("Folha-G", discipline, 2, 23);
    await db.query(`insert into public.editorial_mrp_targets (primary_node_id,density_tier) values ($1,'P'),($2,'G')`, [small, large]);
    const order = subject => one("select public.get_mrp_production_order($1) value", [subject]);
    await act("", "service_role");
    for (const [subject, questions, distribution] of [[small, 25, [10, 10, 5]], [medium, 50, [20, 20, 10]], [large, 100, [40, 40, 20]]]) {
      const current = await order(subject);
      assert.deepEqual(current.targets, { questions, carousels: 0, flashcards: 0, pills: 0, polls: 0 });
      assert.deepEqual(Object.values(current.difficulty_gaps), distribution);
      assert.equal(current.production_blocked, false);
      assert.deepEqual(current.style_mix, { papiragram: 30, cebraspe: 25, fgv: 25, fcc: 20 });
    }
    for (const subject of [group, inactive]) {
      const current = await order(subject);
      assert.equal(current.production_blocked, true);
      assert.equal(current.gap_total, 0);
      assert.equal(createPlan(current, 20).quantity, 0);
    }
    await db.exec("reset role");
    await db.query("update public.editorial_mrp_targets set target_questions=3, target_carousels=2 where primary_node_id=$1", [small]);
    await act("", "service_role");
    const current = await order(small);
    assert.deepEqual(current.targets, { questions: 3, carousels: 2, flashcards: 0, pills: 0, polls: 0 });
    assert.equal(createPlan(current, 20).quantity, 3);

    const dossierFor = (batchId, subject = small) => ({
      id: stableId("dossier-batch", subject, batchId), batch_id: batchId, primary_node_id: subject, block_slug: "mesmo-bloco",
      source_title: "Fonte", page_range: "1", status: "aprovado", atomic_facts: [], normative_conflicts: [],
      divergences: [], mnemonics: [], jurisprudence: [], exam_insights: [], missing_gaps: []
    });
    const question = (dossier, subAngle) => ({
      id: stableId("card", dossier.primary_node_id, dossier.block_slug, subAngle), dossier_id: dossier.id,
      primary_node_id: dossier.primary_node_id, discipline_id: discipline, card_type: "question", status: "gerado_ia",
      style: "papiragram", difficulty_tier: "letra_lei", qa_flags: [], legal_refs: [], concept_key: subAngle,
      content_payload: { sub_angle: subAngle, formato: "certo_errado", banca: "PAPIRAGRAM", cognitive_tier: "memorizacao" }
    });
    const stage = (lot, cards) => one("select public.factory_stage_batch($1,$2) value", [lot, JSON.stringify(cards)]);
    const blocked = dossierFor("lote-grupo", group);
    await assert.rejects(stage(blocked, [question(blocked, "sem-producao")]), /folhas ativas/);
    const first = dossierFor("lote-01");
    const second = dossierFor("lote-02");
    const original = question(first, "primeiro");
    assert.deepEqual(await stage(first, [original]), { inserted: 1, revised: 0, existing: 0 });
    assert.deepEqual(await stage(second, [question(second, "segundo")]), { inserted: 1, revised: 0, existing: 0 });
    const updated = await order(small);
    assert.equal(updated.question_stock.papiragram.N1, 2);
    assert.equal(updated.gaps.questions, 1);
    assert.equal(createPlan(updated, 20).quantity, 1);
    const third = dossierFor("lote-03");
    await assert.rejects(stage(third, [question(third, "terceiro"), question(third, "quarto")]), /lacuna de questões mudou/);
    await db.exec("reset role");
    await db.query("update public.feed_cards set status='arquivado' where id=$1", [original.id]);
    await db.query("insert into public.editorial_factory_returns (card_id,reviewer_id,reason) values ($1,$2,'Corrija a assertiva')", [original.id, admin]);
    await act("", "service_role");
    const returned = await order(small);
    assert.equal(returned.returned_cards[0].batch_id, first.batch_id);
    assert.ok(returned.blocked_sub_angles.includes("primeiro"));
    assert.ok(returned.dossier_sub_angles[first.id].includes("primeiro"));
    const otherBlock = { ...third, block_slug: "bloco-diferente" };
    await assert.rejects(stage(otherBlock, [question(otherBlock, "primeiro")]), /ângulos já usados/);
    const correction = { ...original, content_payload: { ...original.content_payload, enunciado: "Correção" } };
    assert.deepEqual(await stage(first, [correction]), { inserted: 0, revised: 1, existing: 0 });
    assert.deepEqual(await stage(first, [correction]), { inserted: 0, revised: 0, existing: 1 });
    const { rows } = await db.query("select id,batch_id from public.editorial_dossiers where primary_node_id=$1 order by batch_id", [small]);
    assert.deepEqual(rows, [first, second].map(({ id, batch_id }) => ({ id, batch_id })));
  });

  await t.test("Entrega 1B exige aceite da versão exata e preserva restaurações comprovadas", async t => {
    await db.exec("reset role");
    const beforeMigration = await node("Versões anteriores", discipline, 2, 25);
    const lotId = await one(`insert into public.editorial_dossiers (primary_node_id,block_slug,source_title,page_range,status)
      values ($1,'revisao-individual','Fonte','1','aprovado') returning id value`, [beforeMigration]);
    const quarantined = await card("Analisada", beforeMigration, "aprovado", lotId, admin);
    const archived = await card("Arquivada", beforeMigration, "arquivado", lotId, admin);
    const changed = await card("Anterior", beforeMigration, "revisao", lotId, admin);
    await db.query("update public.feed_cards set status='revisao' where id=$1", [quarantined]);

    const install = migration("20261213160000_factory_individual_review");
    await db.exec(install);
    await db.exec(install);
    const publisher = randomUUID();
    await db.query("insert into auth.users (id) values ($1)", [publisher]);
    await db.query("insert into public.papiragram_profiles (user_id,is_admin) values ($1,true)", [publisher]);
    const lot = await one("select to_jsonb(d) value from public.editorial_dossiers d where id=$1", [lotId]);
    const draft = (question, style = "cebraspe") => ({
      id: randomUUID(), dossier_id: lotId, card_type: "question", status: "gerado_ia",
      primary_node_id: beforeMigration, discipline_id: discipline, difficulty_tier: "letra_lei",
      style, concept_key: question, legal_refs: ["Art. 1"], qa_flags: [],
      content_payload: {
        formato: style === "fgv" ? "multipla_escolha" : "certo_errado", banca: style.toUpperCase(),
        enunciado: question, cognitive_tier: "memorizacao", sub_angle: question, block_slug: lot.block_slug,
        comentario: "Comentário", ponto_chave: "Ponto-chave", internal: { legal: "Art. 1" },
        gabarito: style === "fgv" ? "A" : "C",
        alternativas: Array.from(style === "fgv" ? "ABCDE" : "CE", id => ({ id, texto: "Opção " + id, internal: id }))
      }
    });
    const accepted = draft("Aceite");
    const edited = draft("Edição", "fgv");
    const rejected = draft("Devolução");
    const stale = draft("Edição concorrente");
    const resent = draft("Reenvio");
    const retention = { ...draft("Carrossel"), card_type: "carousel", content_payload: {
      title: "Título", legal_basis: "Art. 1", sub_angle: "carrossel",
      slides: [{ heading: "Anterior", layout: "cover", micro_check: {
        question: "Confere?", correct_option: "C", feedback_short: "Sim", extra: "preservar"
      } }]
    } };
    const untouched = draft("Sem decisão");
    const stage = cards => one("select public.factory_stage_batch($1,$2) value", [lot, JSON.stringify(cards)]);
    const queue = () => one("select public.factory_review_queue($1,51,0) value", [lotId]);
    const cardInQueue = async id => (await queue()).cards.find(row => row.id === id);
    const status = id => one(`select to_jsonb(f) || jsonb_build_object('token',public.card_version_token(f)) value
      from public.feed_cards f where id=$1`, [id]);
    const decide = (name, row, ...args) =>
      one("select public." + name + "(" + [row.id, row.card_version_token, ...args].map((_, i) => "$" + (i + 1)) +
        ") value", [row.id, row.card_version_token, ...args]);
    const approve = (row, gold = false) => decide("studio_approve_factory_card", row, gold);
    const edit = (row, patch, gold = false) => decide("studio_edit_and_approve_factory_card", row, patch, gold);
    const reject = (row, reason = "ambiguidade_gabarito") => decide("studio_reject_factory_card", row, reason, "Confira.");
    const gold = row => decide("studio_set_factory_gold_example", row, true);
    const publish = () => one("select public.studio_publish_factory_batch($1) value", [lotId]);
    const curate = id => one("select public.studio_batch_update_card_status(array[$1]::uuid[],'approved') value", [id]);
    const memory = styles => one("select public.get_mrp_editorial_memory($1,$2) value", [beforeMigration, styles]);
    const legacy = token => one("select public.factory_approve_batch($1,$2,null) value", [lotId, token]);
    const decisions = id => one(`select jsonb_agg(to_jsonb(d) order by created_at, id) value
      from public.editorial_review_decisions d where card_id=$1`, [id]);

    await assert.rejects(card("Inserção direta", beforeMigration, "aprovado", lotId, admin), { code: "42501" });
    await act("", "service_role");
    await stage([accepted, edited, rejected, stale, resent, retention, untouched]);
    await act(admin);
    assert.equal(await curate(untouched.id), 0);
    assert.equal(await legacy((await queue()).clean_token), 0);
    await db.exec("select set_config('papiragram.factory_approval','on',false)");
    await assert.rejects(db.query(`update public.feed_cards set status='aprovado',reviewed_by=$2,
      published_version_token='forjado' where id=$1`, [untouched.id, admin]), { code: "42501" });
    assert.equal(await curate(quarantined), 1);
    assert.equal(await curate(archived), 1);
    assert.equal(await decisions(archived), null);
    await db.query("update public.feed_cards set concept_key='mudou' where id=$1", [changed]);
    assert.equal(await curate(changed), 0);
    await assert.rejects(db.query("update public.feed_cards set status='aprovado' where id=$1", [changed]), { code: "42501" });

    const a = await cardInQueue(accepted.id);
    const b = await cardInQueue(edited.id);
    const r = await cardInQueue(rejected.id);
    const s = await cardInQueue(stale.id);
    const re = await cardInQueue(resent.id);
    const c = await cardInQueue(retention.id);
    await assert.rejects(gold(a), { code: "40001" });
    await approve(a);
    await approve(a, true);
    assert.equal((await decisions(a.id)).length, 1);
    assert.equal((await decisions(a.id))[0].is_gold_example, true);
    await assert.rejects(edit(b, { sub_angle: "Outro" }), { code: "22023" });
    await assert.rejects(edit(b, { banca: "FCC" }), { code: "22023" });
    await assert.rejects(edit(b, { cognitive_tier: "inválido" }), { code: "22023" });
    await assert.rejects(edit(b, { gabarito: "F" }), { code: "22023" });
    await assert.rejects(edit(b, { alternativas: { E: "" } }), { code: "22023" });
    await db.query("update public.feed_cards set content_payload = jsonb_set(content_payload,'{alternativas}',(content_payload->'alternativas')-4) where id=$1", [b.id]);
    await assert.rejects(edit(await cardInQueue(b.id), { enunciado: "Sem a quinta" }), { code: "22023" });
    await db.query("update public.feed_cards set content_payload=$2 where id=$1", [b.id, b.content_payload]);
    await edit(b, { enunciado: "Enunciado corrigido", gabarito: "E", alternativas: { E: "Nova alternativa" } }, true);
    const [editedDecision] = await decisions(b.id);
    assert.equal(editedDecision.decision, "edited_approved");
    assert.notEqual(editedDecision.card_version_token, b.card_version_token);
    assert.deepEqual(editedDecision.payload_before, b.content_payload);
    assert.deepEqual(editedDecision.payload_after.internal, b.content_payload.internal);
    assert.equal(editedDecision.payload_after.sub_angle, b.content_payload.sub_angle);
    assert.equal(editedDecision.payload_after.block_slug, lot.block_slug);
    assert.deepEqual(editedDecision.payload_after.alternativas[4], { id: "E", texto: "Nova alternativa", internal: "E" });
    await assert.rejects(edit(c, { slides: { 0: { layout: "summary" } } }), { code: "22023" });
    await edit(c, { title: "Título revisto", slides: { 0: { heading: "Nova", micro_check: { feedback_short: "Revisto" } } } });
    const [carouselDecision] = await decisions(c.id);
    assert.equal(carouselDecision.payload_after.legal_basis, "Art. 1");
    assert.equal(carouselDecision.payload_after.slides[0].micro_check.extra, "preservar");
    await assert.rejects(reject(r, null), { code: "22023" });
    await reject(r);
    const [rejection] = await decisions(r.id);
    assert.deepEqual(rejection.payload_before, r.content_payload);
    assert.equal(rejection.payload_after, null);
    assert.equal((await cardInQueue(r.id)).review_status, "rejected");
    assert.equal(await one("select reason value from public.editorial_factory_returns where card_id=$1", [r.id]), "Confira.");

    await approve(s);
    await approve(re);
    const staleSnapshot = await queue();
    assert.equal(staleSnapshot.ready_count, 5);
    await one("select public.factory_edit_review_card($1,$2,$3) value", [s.id, s.card_version_token, { enunciado: "Nova edição" }]);
    await assert.rejects(approve(s), { code: "40001" });
    await assert.rejects(legacy(staleSnapshot.clean_token), { code: "40001" });
    await act("", "service_role");
    const newPayload = { ...resent.content_payload, enunciado: "Reenvio atualizado" };
    assert.deepEqual(await stage([{ ...resent, content_payload: newPayload }]), { inserted: 0, revised: 1, existing: 0 });
    assert.deepEqual((await memory(["cebraspe"])).gold_examples, []);
    await db.exec("reset role");
    for (const row of [a, b, r, s, re]) assert.equal((await status(row.id)).reviewed_by, null);
    await act(publisher);
    assert.equal((await cardInQueue(re.id)).review_status, "stale");
    assert.notEqual((await cardInQueue(re.id)).card_version_token, re.card_version_token);
    assert.deepEqual(await publish(), { published: 3, pending: 3 });
    assert.deepEqual(await publish(), { published: 0, pending: 3 });
    await db.exec("reset role");
    const published = await status(a.id);
    assert.equal(published.reviewed_by, admin);
    assert.equal(published.published_by, publisher);
    assert.ok(published.published_at);
    assert.equal(published.token, a.card_version_token);
    assert.equal(published.published_version_token, a.card_version_token);
    assert.equal((await status(s.id)).status, "gerado_ia");
    assert.equal((await status(archived)).reviewed_by, admin);
    assert.equal((await status(quarantined)).published_by, null);

    await act("", "service_role");
    assert.deepEqual((await memory(["fgv"])).gold_examples.map(x => [x.style, x.level]), [["fgv", "N1"], ["cebraspe", "N1"]]);
    const fixed = { ...rejected, content_payload: { ...rejected.content_payload, enunciado: "Devolução corrigida" } };
    assert.deepEqual(await stage([fixed]), { inserted: 0, revised: 1, existing: 0 });
    await act(admin);
    assert.equal((await cardInQueue(r.id)).review_status, "stale");
    await db.query("update public.feed_cards set content_payload=$2 where id=$1", [s.id, s.content_payload]);
    assert.equal((await cardInQueue(s.id)).card_version_token, s.card_version_token);
    assert.equal((await cardInQueue(s.id)).review_status, "stale");
    assert.equal(await curate(s.id), 0);
    const mrp = await one("select public.factory_list_mrp($1,20,0,'canonical') value", [beforeMigration]);
    assert.equal(mrp[0].editorial_memory, undefined);
    const calls = [() => approve(a), () => edit(b, {}), () => reject(r), () => gold(a), publish, queue,
      () => legacy(null), () => curate(a.id),
      () => one("select public.factory_edit_review_card($1,$2,'{}') value", [a.id, a.card_version_token]),
      () => one("select public.factory_return_card($1,$2,'Motivo') value", [a.id, a.card_version_token]),
      () => one("select public.studio_approve_filtered_drafts(null,'',false,0) value")];
    for (const [id, role] of [[student, "authenticated"], ["", "anon"], [admin, "service_role"], ["", "authenticated"]]) {
      await act(id, role);
      for (const call of calls) await assert.rejects(call(), { code: "42501" });
    }
    for (const [id, role] of [[admin, "authenticated"], [student, "authenticated"], ["", "anon"], ["", "service_role"]]) {
      await act(id, role);
      await assert.rejects(db.exec("insert into public.editorial_review_decisions default values"), { code: "42501" });
      await assert.rejects(db.exec("update public.editorial_review_decisions set is_gold_example=true"), { code: "42501" });
      await assert.rejects(db.exec("delete from public.editorial_review_decisions"), { code: "42501" });
    }
    await act(student);
    assert.equal(await decisions(a.id), null);
    await assert.rejects(memory(["fgv"]), { code: "42501" });

    await t.test("Memória prioriza assunto, disciplina e estilos com janela e limites exatos", async () => {
      await db.exec("reset role");
      const otherDiscipline = await node("Outra disciplina", null, 1, 30);
      const sameDiscipline = await node("Outra folha de Direito", discipline, 2, 30);
      const historic = [
        ["fora_padrao_banca", 91, beforeMigration, discipline, "fgv"],
        ["enunciado_longo", 6, beforeMigration, discipline, "fgv"],
        ["enunciado_longo", 5, beforeMigration, discipline, "fgv"],
        ["enunciado_longo", 1, sameDiscipline, discipline, "fgv"],
        ["distrator_obvio", 4, sameDiscipline, discipline, "fgv"],
        ["pegadinha_rasa", 3, otherDiscipline, otherDiscipline, "fgv"],
        ["tom_didatico_ia", 2, otherDiscipline, otherDiscipline, "fgv"],
        ["desatualizado_lei", 1, otherDiscipline, otherDiscipline, "fgv"],
        ["outro", 1, otherDiscipline, otherDiscipline, "fgv"],
        ["duplicidade_angulo", 1, beforeMigration, discipline, "fgv"],
        ["duplicidade_angulo", 2, beforeMigration, discipline, "fgv"],
        ["duplicidade_angulo", 3, beforeMigration, discipline, "fgv"],
        ["enunciado_longo", 6, beforeMigration, discipline, "cebraspe"]
      ];
      for (const [reason, days, subject, categoryDiscipline, style] of historic) {
        await db.query(`insert into public.editorial_review_decisions (card_id, node_id, discipline_id, style,
          card_version_token, decision, reason_category, reason_note, payload_before, reviewer_id, created_at)
          values ($1,$2,$3,$4,'histórico','rejected',$5,'Nota editorial',jsonb_build_object('enunciado',repeat('á',600)),
            $6,now() - $7 * interval '1 day')`, [r.id, subject, categoryDiscipline, style, reason, admin, days]);
      }
      const examples = Array.from({ length: 8 }, (_, i) => {
        const newCard = draft("Ouro " + i, i % 2 ? "fgv" : "cebraspe");
        newCard.content_payload.enunciado += " " + "á".repeat(740);
        return newCard;
      });
      await act("", "service_role");
      await stage(examples);
      await act(admin);
      for (const example of examples) await approve(await cardInQueue(example.id), true);
      await act("", "service_role");
      const before = await memory(["fgv"]);
      assert.deepEqual(before.top_rejection_patterns, [
        { reason_category: "duplicidade_angulo", count: 3 }, { reason_category: "enunciado_longo", count: 3 },
        { reason_category: "ambiguidade_gabarito", count: 1 }, { reason_category: "distrator_obvio", count: 1 },
        { reason_category: "desatualizado_lei", count: 1 }, { reason_category: "outro", count: 1 }
      ]);
      assert.equal(before.recent_corrections.length, 8);
      assert.ok(before.recent_corrections.slice(0, 7).every(row => row.style === "fgv"));
      const correction = before.recent_corrections.find(row => row.reason_note === "Nota editorial");
      assert.equal(correction.before.length, 350);
      assert.equal(correction.after, null);
      assert.equal(before.gold_examples.length, 2);
      await act(publisher);
      assert.deepEqual(await publish(), { published: 8, pending: 4 });
      await act("", "service_role");
      const after = await memory(["fgv"]);
      assert.equal(after.gold_examples.length, 6);
      assert.deepEqual(after.gold_examples.map(row => row.style), ["fgv", "fgv", "fgv", "fgv", "fgv", "cebraspe"]);
      assert.equal(after.gold_examples[0].example.length, 550);
      assert.match(after.gold_examples[0].example, /^A · Ponto-chave · Ouro /);
    });

    await t.test("Aprendizado contínuo expõe comentários completos e aceita p_reason_note na edição", async () => {
      await db.exec("reset role");
      await db.exec(migration("20261213250000_factory_patch_legal_anchor"));
      await db.exec(migration("20261214130000_editorial_continuous_learning"));
      const longCommentBefore = "Comentário inicial longo: " + "x".repeat(420);
      const longCommentAfter = "Comentário revisado completo: " + "y".repeat(480);
      const fullTip = "Regra de bolso completa sem corte para o próximo lote.";
      const cardOne = draft("Aprendizado 1 " + "e".repeat(220), "fgv");
      cardOne.content_payload.comentario = longCommentBefore;
      cardOne.content_payload.ponto_chave = fullTip;
      const cardTwo = draft("Aprendizado 2", "cebraspe");
      await act("", "service_role");
      await stage([cardOne, cardTwo]);
      await act(admin);
      const q1 = await cardInQueue(cardOne.id);
      const q2 = await cardInQueue(cardTwo.id);
      await one("select public.studio_edit_and_approve_factory_card($1,$2,$3,$4,$5) value", [
        q1.id, q1.card_version_token, { comentario: longCommentAfter }, true, "  Ajuste de fluidez e clareza.  "
      ]);
      await reject(q2, "comentario_circular");
      const [editedRec] = await decisions(q1.id);
      assert.equal(editedRec.reason_note, "Ajuste de fluidez e clareza.");
      await act(publisher);
      await publish();
      await act("", "service_role");
      const mem = await memory(["fgv"]);
      const rec = mem.recent_corrections.find(item => item.reason_note === "Ajuste de fluidez e clareza.");
      assert.ok(rec);
      assert.equal(rec.statement_summary.length, 180);
      assert.equal(rec.before.comentario, longCommentBefore);
      assert.equal(rec.after.comentario, longCommentAfter);
      assert.equal(rec.after.ponto_chave, fullTip);
      const goldItem = mem.gold_examples.find(item => item.comentario === longCommentAfter);
      assert.ok(goldItem);
      assert.equal(goldItem.ponto_chave, fullTip);
      assert.equal(goldItem.gabarito, "A");
    });

    await t.test("studio_edit_and_approve_factory_card preserva p_reason_note quando original = amended sem duplicar decisão", async () => {
      await db.exec("reset role");
      await db.exec(migration("20261214140000_studio_preserve_note_on_noop_edit"));
      const cardNoop = draft("Noop edit com nota", "fgv");
      await act("", "service_role");
      await stage([cardNoop]);
      await act(admin);
      const q = await cardInQueue(cardNoop.id);
      await one("select public.studio_edit_and_approve_factory_card($1,$2,$3,$4,$5) value", [
        q.id, q.card_version_token, { enunciado: q.content_payload.enunciado }, true, "  Aprovado sem edição, ótimo exemplo.  "
      ]);
      const rows = await decisions(q.id);
      assert.equal(rows.length, 1);
      assert.equal(rows[0].decision, "approved");
      assert.equal(rows[0].is_gold_example, true);
      assert.equal(rows[0].reason_note, "Aprovado sem edição, ótimo exemplo.");
    });
  });
});
