const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const { runInNewContext } = require("node:vm");
const { catalogGroups, hasCatalogGoal, draftApprovalCopy } = require("../core/papiragram-studio.js");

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
    showModal() { this.open = true; }
  };
}

const descendants = root => root.children.flatMap(child => [child, ...descendants(child)]);
const labeled = (root, label) => descendants(root).filter(el => el.textContent === label);

function studio(module, ui) {
  const controls = new Map();
  const confirmations = [];
  const window = { Papiragram: { uiKit: {
    element: node, ICONS: { clipboard: () => node("svg"), chevronDown: () => node("svg") },
    applyDisciplineAvatar() {}, disciplineInitials: () => "D"
  } }, mhPapiragramUi: { httpsUrl: () => null }, mhPapiragramContracts: { isFlashcard: () => false } };
  runInNewContext(readFileSync(join(__dirname, "../core/papiragram-studio-" + module + ".js"), "utf8"),
    { window, AbortController });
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
