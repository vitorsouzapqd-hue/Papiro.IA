const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { mkdtemp, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const test = require("node:test");
const { runInNewContext } = require("node:vm");
const { catalogGroups, hasCatalogGoal, draftApprovalCopy } = require("../core/papiragram-studio.js");
const { inspect } = require("../factory/scripts/lib/batch.cjs");
const { stableId, writeJson } = require("../factory/scripts/lib/workspace.cjs");

function node(tag, text, className) {
  const children = [];
  const events = {};
  const attributes = {};
  return {
    tag, textContent: text || "", className, children, events, dataset: {}, value: "",
    classList: { add() {}, remove() {} },
    setAttribute(key, value) { attributes[key] = value; },
    getAttribute(key) { return attributes[key]; },
    append(...nodes) { children.push(...nodes); },
    replaceChildren(...nodes) { children.splice(0, children.length, ...nodes); },
    insertRow() { const row = node("tr"); children.push(row); return row; },
    querySelector(query) {
      if (query === '[value="aprovado"]') return this.approvedOption ??= node("option");
      return descendants(this).find(item => query === "[data-select-page]" && Object.hasOwn(item.dataset, "selectPage"));
    },
    addEventListener(key, callback) { events[key] = callback; },
    showModal() { this.open = true; },
    close() { this.open = false; },
    focus() {},
    get valueAsNumber() { return Number(this.value); }
  };
}

const descendants = root => root.children.filter(child => typeof child === "object")
  .flatMap(child => [child, ...descendants(child)]);
const labeled = (root, label) => descendants(root).filter(el => el.textContent === label);

function studio(module, ui) {
  const controls = new Map();
  const confirmations = [];
  const window = { Papiragram: { uiKit: {
    element: node, ICONS: { clipboard: () => node("svg"), chevronDown: () => node("svg") },
    applyDisciplineAvatar() {}, disciplineInitials: () => "D"
  }, appendRichText() {}, normativeBasisBlock: () => null }, mhPapiragramUi: { httpsUrl: () => null },
    mhPapiragramContracts: { isFlashcard: () => false, normalizePayload: (_, payload) => payload } };
  runInNewContext(readFileSync(join(__dirname, "../core/papiragram-studio-" + module + ".js"), "utf8"),
    { window, AbortController, Option: function (label, value) { return { ...node("option", label), value }; } });
  return { pg: window.Papiragram, confirmations, ui: {
    control(id) {
      if (!controls.has(id)) controls.set(id, node("control"));
      return controls.get(id);
    },
    el: node,
    table(headers, body) { const table = node("table"); table.append(...(Array.isArray(body) ? body : [body])); return table; },
    button(label, click) { const button = node("button", label); button.events.click = click; return button; },
    pill: label => node("span", label), number: String, draftApprovalCopy,
    notice(host, text) { host.replaceChildren(node("p", text)); },
    confirm(title, copy, action) { confirmations.push({ title, copy, action }); },
    ...ui
  } };
}

test("Catálogo identifica assuntos inativos e confirma só os avulsos do assunto", async () => {
  const approved = [];
  const fixture = studio("catalog", { catalog: node("div"), approveTopic: (...args) => approved.push(args),
    catalogGroups, hasCatalogGoal, openGroups: new Set(["d"]), TYPES: {}, SHORT_TYPES: [], TIERS: {} });
  const topic = { discipline_id: "d", discipline_name: "Direito", is_topic: true, is_leaf: true, mix: [], total_cards: 2, draft_count: 2 };
  const topics = [
    { ...topic, node_id: "mixed", topic_name: "Misto", is_active: true, standalone_draft_count: 1, factory_draft_count: 1 },
    { ...topic, node_id: "factory", topic_name: "Só fábrica", is_active: false, standalone_draft_count: 0, factory_draft_count: 2 }
  ];
  fixture.pg.studioCatalog.createRenderer(fixture.ui)({ topics }, { goal: 50, sort: "catalog" });
  const actions = labeled(fixture.ui.catalog, "Aprovar rascunhos avulsos");
  assert.equal(actions.length, 1);
  assert.equal(labeled(fixture.ui.catalog, "Inativo").length, 1);
  assert.equal(catalogGroups(topics, { goal: 50 })[0].rows[1].missing, 0);
  actions[0].events.click();
  const confirmation = fixture.confirmations[0];
  assert.match(confirmation.copy, /aprovar 1 rascunho avulso de Misto/);
  assert.match(confirmation.copy, /1 rascunho da Fábrica v2 fica na Fila de revisão/);
  await confirmation.action();
  assert.deepEqual(approved, [["mixed", 1]]);
});

test("MRP mostra a lacuna e o bloqueio, salva os overrides e confirma a prévia exata", async () => {
  const formats = { questions: 2, carousels: 0, flashcards: 0, pills: 0, polls: 0 };
  const order = { primary_node_id: "node", topic_name: "Assunto", discipline_name: "Direito", density_tier: "P",
    priority: "P1", target_overrides: {}, targets: formats, replacement: formats, published: formats,
    pending: formats, gaps: formats, gap_total: 2, legacy_count: 2, approval_gap: 3, can_archive: false,
    style_mix: { papiragram: 40 }, style_gaps: { papiragram: 1 }, difficulty_mix: { N1: 60 },
    difficulty_gaps: { N1: 2 }, returned_cards: [] };
  let sort, saved, archived;
  const fixture = studio("factory", {
    types: { question: "Questão", flashcard: "Flashcard" }, toast() {}, refreshCatalog() {},
    client: {
      listMrp: async args => { sort = args.p_sort; return [order]; },
      setMrpTarget: async args => { saved = args; },
      previewLegacy: async () => ({ total: 2, formats: { question: 1, flashcard: 1 }, token: "preview" }),
      archiveLegacy: async (...args) => { archived = args; return 2; }
    }
  });
  const { control } = fixture.ui;
  control("mrp-sort").value = "need";
  fixture.pg.studioFactory.init(fixture.ui);
  await fixture.pg.studioFactory.loadMrp();
  const host = control("mrp-host");
  assert.equal(sort, "need");
  assert.equal(labeled(host, "2 faltam").length, 1);
  assert.equal(labeled(host, "N1 (60%) · 2").length, 1);
  assert.equal(labeled(host, "Arquivar legado do assunto")[0].disabled, true);
  assert.equal(labeled(host, "Faltam 3 cards novos aprovados para cobrir a meta.").length, 1);
  labeled(host, "Configurar meta")[0].events.click();
  const fields = control("factory-fields");
  const [density, priority] = descendants(fields).filter(item => item.tag === "select");
  density.value = "M";
  priority.value = "P2";
  descendants(fields).find(item => item.tag === "input").value = "0";
  const submit = () => control("factory-form").events.submit({ preventDefault() {} });
  await submit();
  assert.equal(saved.p_node_id, "node");
  assert.equal(saved.p_density, "M");
  assert.equal(saved.p_priority, "P2");
  assert.equal(saved.p_targets.questions, 0);
  assert.equal(saved.p_targets.flashcards, null);
  order.can_archive = true;
  await fixture.pg.studioFactory.loadMrp();
  await labeled(host, "Arquivar legado do assunto")[0].events.click();
  assert.match(control("factory-copy").textContent, /2 cards legados/);
  assert.equal(labeled(fields, "Questão · 1\nFlashcard · 1").length, 1);
  assert.match(fields.children[1].textContent, /Caderno de Erros e a proficiência/);
  assert.equal(archived, undefined);
  await submit();
  assert.deepEqual(archived, ["node", "preview"]);
});

test("Fila inspeciona a amostra e os demais, devolve com motivo e recarrega os três recortes", async () => {
  const sample = { id: "uuid-amostra", dossier_id: "lote-id", block_slug: "lote", card_type: "question",
    concept_key: "conceito", legal_refs: ["Art. 4"], qa_flags: [], status: "gerado_ia", review_token: "card-token",
    content_payload: { enunciado: "Questão de amostra" } };
  const other = { ...sample, id: "uuid-fora-amostra", content_payload: { enunciado: "Questão fora da amostra" } };
  const updates = { queue: 0, mrp: 0, catalog: 0 };
  const copied = [], decisions = [];
  let editor;
  const fixture = studio("factory", {
    types: {}, toast() {}, copy: async value => copied.push(value), refreshCatalog: async () => { updates.catalog++; },
    editReview: (card, onSave) => { editor = { card, onSave }; },
    client: {
      reviewFactory: async () => {
        updates.queue++;
        return { batches: [{ id: "lote-id", block_slug: "lote", topic_name: "Assunto", pending: 2 }],
          flagged: [], flagged_count: 0, clean_count: 2, sample: [sample], remaining: [other], clean_token: "batch-token" };
      },
      listMrp: async () => { updates.mrp++; return []; },
      returnFactoryCard: async (card, reason) => { decisions.push([card.id, reason]); },
      approveFactory: async args => { decisions.push([args.p_dossier_id, args.p_clean_token]); return 2; }
    }
  });
  const { control } = fixture.ui;
  const host = control("review-host");
  control("review-batch").value = "lote-id";
  fixture.pg.studioFactory.init(fixture.ui);
  await fixture.pg.studioFactory.loadReview();
  assert.equal(labeled(host, "Amostra obrigatória (15%)").length, 1);
  assert.equal(labeled(host, "Demais cards sem alerta (1)")[0].tag, "summary");
  assert.equal(labeled(host, "Card uuid-fora-amostra").length, 1);
  assert.equal(labeled(host, "Lote lote · lote-id").length, 2);
  assert.equal(labeled(host, "Referência legal · Art. 4").length, 2);
  await labeled(host, "Copiar UUID")[0].events.click();
  assert.deepEqual(copied, ["uuid-amostra"]);
  labeled(host, "Editar")[1].events.click();
  assert.equal(editor.card.id, other.id);
  await editor.onSave();
  assert.deepEqual(updates, { queue: 2, mrp: 1, catalog: 1 });
  labeled(host, "Devolver card")[0].events.click();
  const reason = descendants(control("factory-fields")).find(item => item.tag === "textarea");
  const submit = () => control("factory-form").events.submit({ preventDefault() {} });
  reason.value = "   ";
  await submit();
  assert.equal(decisions.length, 0);
  assert.match(control("factory-error").textContent, /motivo/);
  reason.value = "  Revisar o inciso. ";
  await submit();
  assert.deepEqual(decisions, [["uuid-amostra", "Revisar o inciso."]]);
  assert.deepEqual(updates, { queue: 3, mrp: 2, catalog: 2 });
  const approval = labeled(host, "Aprovar lote limpo")[0];
  assert.equal(approval.disabled, true);
  const ack = descendants(host).find(item => item.type === "checkbox");
  ack.checked = true;
  ack.events.change();
  assert.equal(approval.disabled, false);
  await approval.events.click();
  assert.deepEqual(decisions[1], ["lote-id", "batch-token"]);
  assert.deepEqual(updates, { queue: 4, mrp: 3, catalog: 3 });
});

test("O modal compartilhado salva o card da Fila com o token e mantém o status", async () => {
  let saved, refreshed = 0;
  const fixture = studio("curate", {
    types: {}, statuses: {}, tiers: {}, addOptions() {}, toast() {},
    client: { editFactoryCard: async (...args) => { saved = args; } }
  });
  fixture.pg.studioCurate.init(fixture.ui);
  const card = { id: "id", dossier_id: "lote", card_type: "question", review_token: "token",
    status: "gerado_ia", difficulty_tier: "letra_lei", legal_refs: ["Art. 1"], content_payload: { sub_angle: "regra" } };
  const { control } = fixture.ui;
  fixture.pg.studioCurate.editReview(card, async () => { refreshed++; });
  assert.equal(control("edit-dialog").open, true);
  assert.equal(control("edit-status-field").hidden, true);
  control("edit-concept").value = "novo-conceito";
  await control("edit-form").events.submit({ preventDefault() {} });
  assert.equal(saved[0].review_token, "token");
  assert.equal(saved[1].concept_key, "novo-conceito");
  assert.equal(saved[1].content_payload.sub_angle, "regra");
  assert.equal(Object.hasOwn(saved[1], "status"), false);
  assert.equal(refreshed, 1);
  assert.equal(control("edit-dialog").open, false);
});

test("O validador do CLI reusa o ID pelos ângulos do próprio dossiê e bloqueia os de outros lotes", async t => {
  const dir = await mkdtemp(join(tmpdir(), "papiro-studio-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const subject = "066042df-df49-4631-b04f-cc9289d371ef";
  const discipline = "eb781ece-cba4-4cf4-a2c8-6e4be7362667";
  const lot = "lote-de-revisao";
  const angle = "regra-geral";
  const dossierId = stableId("dossier", subject, lot);
  const order = { primary_node_id: subject, discipline_id: discipline, discipline_name: "Direito",
    density_tier: "P", blocked_sub_angles: [angle], dossier_sub_angles: { [dossierId]: [angle] } };
  const dossier = { primary_node_id: subject, block_slug: lot, source_title: "Fonte", page_range: "1", status: "aprovado",
    atomic_facts: [{ id: "regra", topic: "Regra", rule: "Redação da regra.", exceptions: [], deadlines: [],
      legal_ref: "Art. 1", is_divergent: false }], normative_conflicts: [], divergences: [], mnemonics: [],
    jurisprudence: [], exam_insights: [], missing_gaps: [] };
  const plan = { sub_angle: angle, cluster_id: "regra", card_type: "flashcard", style: "flashcard",
    difficulty: 1, fact_ids: ["regra"] };
  const retention = { ...plan, primary_node_id: subject, concept_key: angle, legal_refs: ["Art. 1"],
    content_payload: { front: "Qual é a regra?", back: "A regra é esta.", explanation: "Confira o artigo.", timer_seconds: 10 } };
  await Promise.all(Object.entries({ "00-order.json": order, "02-dossier.json": dossier, "03-angles.json": [plan],
    "04-questions.json": [], "05-retention.json": [retention] }).map(([file, data]) => writeJson(dir, file, data)));
  const initial = await inspect(dir, subject);
  assert.deepEqual(initial.report.blocking_errors, []);
  assert.equal(initial.dossier.id, dossierId);
  assert.equal(initial.cards[0].id, stableId("card", subject, lot, angle));
  await writeJson(dir, "02-dossier.json", { ...dossier, block_slug: "outro-lote" });
  assert.match((await inspect(dir, subject)).report.blocking_errors[0], /Ângulo duplicado ou em uso/);
});

test("Radar bloqueia lote só da Fábrica e aplica dossier_id e reviewed_by nas ações individuais", async () => {
  const base = { status: "gerado_ia", card_type: "question", content_payload: {}, reviewed_by: null };
  const factory = { ...base, id: "v2", dossier_id: "lot" };
  const standalone = { ...base, id: "standalone", dossier_id: null, content_payload: { sub_angle: "legado" } };
  const approved = { ...base, id: "published", status: "aprovado", dossier_id: "lot", reviewed_by: "admin" };
  const reviewed = { ...approved, id: "reviewed", status: "arquivado" };
  let page = { cards: [factory], total: 1, draft_count: 1, standalone_draft_count: 0, factory_draft_count: 1 };
  const matches = [];
  const fixture = studio("curate", { client: { curate: async () => page, approveDrafts: args => matches.push(args) },
    addOptions() {}, types: {}, statuses: {}, tiers: {}, curatePageSize: 50 });
  fixture.pg.studioCurate.init(fixture.ui);
  const bulk = fixture.ui.control("curate-all-drafts");
  const host = fixture.ui.control("curate-host");
  await fixture.pg.studioCurate.load();
  assert.equal(bulk.disabled, true);
  bulk.events.click();
  assert.equal(fixture.confirmations.length, 0);
  assert.equal(labeled(host, "Aprovar").length, 0);
  assert.equal(labeled(host, "Editar").length, 1);

  page = { ...page, cards: [factory, standalone, approved, reviewed], total: 4, draft_count: 2, standalone_draft_count: 1 };
  await fixture.pg.studioCurate.load();
  assert.equal(bulk.disabled, false);
  const rows = descendants(host).filter(item => item.tag === "tr");
  assert.deepEqual(rows.map(row => labeled(row, "Aprovar").length), [0, 1, 0, 1]);
  assert.deepEqual(rows.map(row => labeled(row, "Editar").length), [1, 1, 0, 0]);
  bulk.events.click();
  const confirmation = fixture.confirmations[0];
  assert.match(confirmation.copy, /aprovar 1 rascunho avulso deste recorte/);
  assert.match(confirmation.copy, /1 rascunho da Fábrica v2 fica na Fila de revisão/);
  await confirmation.action();
  assert.equal(matches[0].count, 1);
});
