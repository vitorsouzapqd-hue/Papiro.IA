const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");

const pglite = process.env.PAPIRO_ACHIEVEMENTS_PGLITE;
const migration = name => readFileSync(join(__dirname, "../supabase/migrations", name + ".sql"), "utf8");

function before(sql, statement) {
  const end = sql.indexOf(statement);
  assert.ok(end > 0, statement);
  return sql.slice(0, end);
}

test("Etapa 1 do Studio com as migrations de denúncias e conquistas no Postgres local", { skip: !pglite }, async t => {
  const { PGlite } = require(pglite);
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(readFileSync(join(__dirname, "fixtures/achievement-database.sql"), "utf8"));
  await db.exec(`set check_function_bodies = true;
    alter table auth.users add column created_at timestamptz default now();
    create table public.exam_template_nodes (template_id uuid, node_id uuid, editorial_tier text);
    grant select on public.feed_cards, public.taxonomy_nodes to authenticated, service_role;
    grant update on public.feed_cards to authenticated;`);

  const contracts = migration("20261211190322_contratos_motor_proficiencia_v2");
  await db.exec(migration("20261211141425_studio_editorial"));
  await db.exec(before(migration("20261211185838_motor_proficiencia_v2"),
    "create or replace function public.accumulate_papiragram_analytics()"));
  await db.exec(contracts.slice(contracts.indexOf("create or replace function papiragram_private.on_card_invalidated()")));
  await db.exec(migration("20261211191030_pesos_quarentena_proficiencia_v2"));
  await db.exec(`create trigger trg_evaluate_card_report_quarantine after insert on public.card_reports
    for each row execute function public.fn_evaluate_card_report_quarantine();`);
  await db.exec(migration("20261211193055_content_factory_v2"));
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
});
