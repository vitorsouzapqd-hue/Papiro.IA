const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { mkdtemp, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const test = require("node:test");
const { runInNewContext } = require("node:vm");
const { catalogGroups, hasCatalogGoal, draftApprovalCopy, matrixFallback, tabUrl, makeCsv, makeMarkdown } = require("../core/papiragram-studio.js");
const { inspect } = require("../factory/scripts/lib/batch.cjs");
const { stableId, writeJson } = require("../factory/scripts/lib/workspace.cjs");
const { createPlan } = require("../factory/scripts/lib/editorial-matrix.cjs");

function node(tag, text, className) {
  const children = [];
  const events = {};
  const attributes = {};
  return {
    tag, textContent: text || "", className, children, events, dataset: {}, value: "",
    classList: { add() {}, remove() {} }, isConnected: true,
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

function studio(module, ui, globals = {}) {
  const controls = new Map();
  const confirmations = [];
  const window = { Papiragram: { uiKit: {
    element: node, ICONS: { clipboard: () => node("svg"), chevronDown: () => node("svg") },
    applyDisciplineAvatar() {}, disciplineInitials: () => "D"
  }, appendRichText() {}, normativeBasisBlock: () => null }, mhPapiragramUi: { httpsUrl: () => null },
    mhPapiragramContracts: { isFlashcard: () => false, normalizePayload: (_, payload) => payload }, ...globals };
  const globalsForStudio = { window, AbortController, Option: function (label, value) { return { ...node("option", label), value }; } };
  for (const name of module === "factory" ? ["factory-form", "factory"] : [module]) {
    runInNewContext(readFileSync(join(__dirname, "../core/papiragram-studio-" + name + ".js"), "utf8"), globalsForStudio);
  }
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
  const order = { primary_node_id: "node", topic_name: "Assunto", discipline_name: "Direito", density_tier: "G", production_blocked: false,
    priority: "P1", target_overrides: {}, targets: formats, replacement: formats, published: formats,
    pending: formats, gaps: formats, gap_total: 2, legacy_count: 2, approval_gap: 3, can_archive: false,
    style_mix: { papiragram: 40 }, style_gaps: { papiragram: 1 }, difficulty_mix: { N1: 60 },
    difficulty_gaps: { N1: 2 }, returned_cards: [] };
  let sort, saved, archived;
  const fixture = studio("factory", {
    types: { question: "Questão", flashcard: "Flashcard" }, toast() {}, refreshCatalog() {},
    client: {
      listMrp: async args => { sort = args.p_sort; return [order,
        { ...order, primary_node_id: "grupo", topic_name: "Grupo", density_tier: "P", production_blocked: true, can_archive: true }]; },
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
  assert.equal(labeled(host, "Copiar comando local").length, 1);
  assert.equal(labeled(host, "Planeje a substituição nos subassuntos.").length, 1);
  assert.equal(labeled(host, "N1 (60%) · 2").length, 1);
  assert.ok(labeled(host, "Arquivar legado do assunto").every(button => button.disabled));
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
  assert.deepEqual(labeled(host, "Arquivar legado do assunto").map(button => button.disabled), [false, true]);
  await labeled(host, "Arquivar legado do assunto")[0].events.click();
  assert.match(control("factory-copy").textContent, /2 cards legados/);
  assert.equal(labeled(fields, "Questão · 1\nFlashcard · 1").length, 1);
  assert.match(fields.children[1].textContent, /Caderno de Erros e a proficiência/);
  assert.equal(archived, undefined);
  await submit();
  assert.deepEqual(archived, ["node", "preview"]);
});

test("Fila faz triagem individual por tecla e clique e publica somente o total pronto", async () => {
  const document = node("document");
  const first = { id: "questao", dossier_id: "lote-id", block_slug: "lote", card_type: "question",
    concept_key: "conceito", legal_refs: ["Art. 4"], qa_flags: [], status: "gerado_ia", card_version_token: "v1",
    review_status: "pending", content_payload: { enunciado: "Questão", cognitive_tier: "memorizacao",
      gabarito: "C", alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }], sub_angle: "regra" } };
  const second = { ...first, id: "enquete", card_type: "poll", content_payload: {
    pergunta: "Enquete", gabarito: "A", opcoes: [{ id: "A", texto: "Opção A" }, { id: "B", texto: "Opção B" }]
  } };
  const cards = [first, second];
  const actions = [];
  const fixture = studio("factory", {
    types: {}, toast() {}, copy: async value => actions.push(value), refreshCatalog: async () => {},
    client: {
      reviewFactory: async () => {
        const drafts = cards.filter(card => card.status === "gerado_ia");
        const ready = drafts.filter(card => card.review_status.endsWith("approved")).length;
        return { batches: [{ id: "lote-id", block_slug: "lote", topic_name: "Assunto", pending: drafts.length }],
          cards, ready_count: ready, pending_count: drafts.length - ready, total: cards.length };
      },
      listMrp: async () => [],
      approveFactoryCard: async card => { actions.push(["approve", card.id]); card.review_status = "approved"; },
      editAndApproveFactoryCard: async (card, patch, gold, note) => {
        actions.push(["edit", card.id, JSON.parse(JSON.stringify(patch)), note || null]);
        card.review_status = "edited_approved";
      },
      setFactoryGoldExample: async (card, gold) => { actions.push(["gold", card.id, gold]); card.is_gold_example = gold; },
      rejectFactoryCard: async (card, reason, note) => {
        actions.push(["reject", card.id, reason, note]);
        card.review_status = "rejected";
        card.status = "arquivado";
        card.reason_category = reason;
      },
      publishFactoryBatch: async id => {
        actions.push(["publish", id]);
        cards.shift();
        return { published: 1, pending: 0 };
      }
    }
  }, { document, mhPapiragramContracts: { COGNITIVE_TIERS: ["memorizacao", "atencao", "caso_concreto"] } });
  const { control } = fixture.ui;
  const host = control("review-host");
  const publish = control("review-publish");
  const listItems = () => descendants(host).filter(item => item.tag === "button" && item.className === "pg-studio-review-item");
  const inlineForm = () => descendants(host).find(item => item.tag === "form");
  const inlineError = () => descendants(inlineForm()).find(item => String(item.className || "").includes("pg-studio-validation"));
  const key = (value, input = false) => document.events.keydown({ key: value, preventDefault() {},
    target: { closest: () => input } });
  const submit = () => inlineForm().events.submit({ preventDefault() {} });
  control("review-batch").value = "lote-id";
  fixture.pg.studioFactory.init(fixture.ui);
  await fixture.pg.studioFactory.loadReview();
  assert.equal(labeled(host, "Pendente").length, 2);
  assert.equal(listItems()[0].dataset.active, "true");
  assert.equal(listItems()[0].getAttribute("aria-current"), "true");
  assert.equal(publish.disabled, true);
  await key("a", true);
  assert.deepEqual(actions, []);
  await key("a");
  assert.equal(labeled(host, "Aprovado").length, 1);
  assert.equal(publish.textContent, "Publicar aprovados (1/2)");
  assert.equal(publish.title, "1 aprovado (1 pendente segue em rascunho)");
  assert.equal(publish.disabled, false);
  await key("g");
  assert.equal(labeled(host, "Padrão ouro").filter(item => item.tag === "span").length, 1);
  const previewPane = descendants(host).find(item => item.className === "pg-studio-review-preview-host");
  previewPane.scrollTop = 0;
  key("ArrowDown");
  assert.equal(listItems()[0].dataset.active, "true", "ArrowDown rola a questão no preview central sem trocar o card ativo");
  assert.equal(previewPane.scrollTop, 120, "ArrowDown rola a questão na coluna do meio para baixo");
  key("ArrowUp");
  assert.equal(previewPane.scrollTop, 0, "ArrowUp rola a questão na coluna do meio para cima");
  key("ArrowRight");
  assert.equal(listItems()[1].dataset.active, "true");
  assert.equal(listItems()[1].getAttribute("aria-current"), "true");
  assert.equal(listItems()[0].dataset.active, "false");
  key("ArrowLeft");
  assert.equal(listItems()[0].dataset.active, "true");
  key("5");
  assert.equal(listItems()[1].dataset.active, "true");
  key("2");
  assert.ok(inlineForm(), "Atalho 2 abre formulário de edição inline na coluna direita");
  key("Escape");
  assert.equal(inlineForm(), undefined, "Escape fecha o formulário inline");
  key("e");
  labeled(inlineForm(), "Alternativa B")[0].children[0].value = "Opção revista";
  const editNote = labeled(inlineForm(), "Observação opcional")[0].children[0];
  assert.equal(editNote.maxLength, 2000);
  editNote.value = "  Melhorar clareza da opção. ";
  await submit();
  assert.equal(labeled(host, "Editado e aprovado").length, 1);
  labeled(host, "Reprovar")[0].events.click();
  await submit();
  assert.match(inlineError().textContent, /Escolha um motivo/);
  assert.equal(labeled(inlineForm(), "Comentário circular").length, 1);
  assert.equal(labeled(inlineForm(), "Explicação rasa de distrator").length, 1);
  assert.equal(labeled(inlineForm(), "Macete fraco").length, 1);
  assert.equal(labeled(inlineForm(), "Comentário longo").length, 1);
  labeled(inlineForm(), "Gabarito ambíguo")[0].events.click();
  labeled(inlineForm(), "Observação opcional")[0].children[0].value = "  Ajuste a opção. ";
  await submit();
  assert.equal(labeled(host, "Reprovado").length, 1);
  await publish.events.click();
  assert.equal(publish.disabled, true);
  assert.deepEqual(actions, [
    ["approve", "questao"], ["gold", "questao", true],
    ["edit", "enquete", { opcoes: { B: "Opção revista" } }, "Melhorar clareza da opção."],
    ["reject", "enquete", "ambiguidade_gabarito", "Ajuste a opção."], ["publish", "lote-id"]
  ]);
});

test("Preview compartilhado abre questão pós-resposta, flashcard revelado e aplica patch ao vivo", () => {
  const rendered = [];
  const window = {
    Papiragram: {
      uiKit: { element: node },
      cards: {
        createCardRenderer: () => ({
          renderCard(item) {
            rendered.push(item);
            return node("article");
          }
        })
      }
    },
    mhPapiragramContracts: { isFlashcard: card => card?.content_payload?.formato === "flashcard" }
  };
  runInNewContext(readFileSync(join(__dirname, "../core/papiragram-studio-import.js"), "utf8"), { window });
  runInNewContext(readFileSync(join(__dirname, "../core/papiragram-studio-factory-form.js"), "utf8"), { window });

  const qCard = {
    id: "q1", card_type: "question", primary_node_id: "n1",
    content_payload: {
      formato: "certo_errado", enunciado: "Original", gabarito: "C",
      alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }],
      commentary: { verdict: "V1", legal_anchor: "A1", trap_alert: "T1" },
      comentario: "V1\n\nA1\n\nT1"
    }
  };
  const patched = window.Papiragram.studioFactoryForm.applyPreviewPatch(qCard, {
    enunciado: "Editado", commentary: { verdict: "V2" }
  });
  assert.equal(patched.content_payload.enunciado, "Editado");
  assert.equal(patched.content_payload.comentario, "V2\n\nA1\n\nT1");

  window.Papiragram.studioImport.renderMobilePreview(node("div"), patched, { el: node, postAnswer: true });
  assert.equal(rendered[0].resolved, true);
  assert.equal(rendered[0].chosen, "C");
  assert.equal(rendered[0].correct, true);
  assert.equal(rendered[0].commentOpen, true);

  const fcCard = {
    id: "f1", card_type: "question",
    content_payload: { formato: "flashcard", front: "Frente", back: "Verso" }
  };
  window.Papiragram.studioImport.renderMobilePreview(node("div"), fcCard, { el: node, postAnswer: true });
  assert.equal(rendered[1].card.card_type, "flashcard");
  assert.equal(rendered[1].resolved, true);
  assert.equal(rendered[1].flashcardRevealed, true);
});

test("MRP grava a memória dos estilos planejados e mantém o arquivo idêntico na retomada", async t => {
  const dir = await mkdtemp(join(tmpdir(), "papiro-mrp-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const args = { node: "066042df-df49-4631-b04f-cc9289d371ef", batch: "lote-memoria", quantity: "10" };
  const source = readFileSync(join(__dirname, "../factory/scripts/mrp.cjs"), "utf8");
  const calls = [];
  const memory = { top_rejection_patterns: [{ reason_category: "outro", count: 3 }],
    recent_corrections: [], gold_examples: [] };
  const stock = { primary_node_id: args.node, factory_matrix_version: 2, production_blocked: false, question_stock: {},
    density_tier: "M", priority: "P1", targets: { questions: 50 }, gaps: { questions: 1 },
    published: { questions: 49 }, style_gaps: {}, difficulty_gaps: {}, blocked_sub_angles: [] };
  function run() {
    const module = {};
    runInNewContext(source, { module, console: { log() {}, table() {} }, require(name) {
      if (name === "./lib/workspace.cjs") {
        return { ...require("../factory/scripts/lib/workspace.cjs"), run: (_, execute) => execute(args, dir) };
      }
      if (name === "./lib/supabase-admin.cjs") return { result: value => value, client: () => ({
        rpc(method, params) {
          calls.push([method, JSON.parse(JSON.stringify(params))]);
          return method === "get_mrp_production_order" ? stock : memory;
        }
      }) };
      return require("../factory/scripts/lib/editorial-matrix.cjs");
    } });
    return module.exports;
  }
  await run();
  const path = join(dir, "00-order.json");
  const saved = readFileSync(path, "utf8");
  assert.deepEqual(JSON.parse(saved).editorial_memory, memory);
  assert.deepEqual(calls, [
    ["get_mrp_production_order", { p_node_id: args.node }],
    ["get_mrp_editorial_memory", { p_node_id: args.node, p_styles: ["papiragram"] }]
  ]);
  memory.top_rejection_patterns[0].count = 99;
  await run();
  assert.equal(readFileSync(path, "utf8"), saved);
  assert.equal(calls.length, 2);
});

test("O validador do CLI reusa o ID pelos ângulos do próprio dossiê e bloqueia os de outros lotes", async t => {
  const dir = await mkdtemp(join(tmpdir(), "papiro-studio-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const subject = "066042df-df49-4631-b04f-cc9289d371ef";
  const discipline = "eb781ece-cba4-4cf4-a2c8-6e4be7362667";
  const lot = "lote-de-revisao";
  const batch = "lote-01";
  const angle = "regra-geral";
  const dossierId = stableId("dossier-batch", subject, batch);
  const order = { primary_node_id: subject, discipline_id: discipline, discipline_name: "Direito",
    factory_matrix_version: 2, production_blocked: false, targets: { questions: 25, flashcards: 1 },
    gaps: { questions: 0, flashcards: 1 }, question_stock: {}, batch_id: batch, dossier_id: dossierId,
    density_tier: "P", blocked_sub_angles: [angle], dossier_sub_angles: { [dossierId]: [angle] } };
  order.batch_plan = createPlan(order, 20);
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
  const initial = await inspect(dir, subject, batch);
  assert.deepEqual(initial.report.blocking_errors, []);
  assert.equal(initial.dossier.id, dossierId);
  assert.equal(initial.cards[0].id, stableId("card", subject, lot, angle));
  const otherBatch = "lote-02";
  await writeJson(dir, "00-order.json", { ...order, batch_id: otherBatch, dossier_id: stableId("dossier-batch", subject, otherBatch) });
  assert.match((await inspect(dir, subject, otherBatch)).report.blocking_errors[0], /Ângulo duplicado ou em uso/);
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

test("Matriz de contingência exclui flashcards, respeita prioridade e desempata pela árvore", () => {
  const links = [{ node_id: "a", priority_order: 5 }, { node_id: "b", priority_order: 2 }, { node_id: "c", priority_order: 2 }];
  const mix = [{ status: "aprovado", kind: "flashcard", count: 11 },
    { status: "aprovado", kind: "certo_errado", count: 3 }, { status: "gerado_ia", kind: "question", count: 6 }];
  const topics = ["a", "c", "b"].map(node_id => ({ node_id, mix }));
  assert.deepEqual(matrixFallback(links, topics).map(row => [row.node_id, row.questions]), [["c", 3], ["b", 3], ["a", 3]]);
  assert.equal(matrixFallback(links, [])[0].questions, null);
});

test("Links de Catálogo, MRP e Radar preservam UUID, aba e parâmetros externos após reabrir a URL", () => {
  const id = "9917755d-974f-40bb-a85d-c357b214eaa4";
  const lot = "lote de revisão";
  const base = "https://example.test/studio?outra=1&tab=review";
  let url = tabUrl(base, "curate", { card: id, lot });
  assert.equal(url.searchParams.get("card"), id);
  assert.equal(url.searchParams.get("lot"), lot);
  const open = value => new URL(value.href).searchParams;
  for (const tab of ["catalog", "mrp", "curate", "catalog"]) {
    url = tabUrl(url, tab, { node: id });
    assert.equal(open(url).get("tab"), tab);
    assert.equal(open(url).get("node"), id);
    assert.equal(open(url).get("outra"), "1");
    assert.equal(open(url).has("lot"), false);
    assert.equal(open(url).has("card"), false);
  }
  const source = readFileSync(join(__dirname, "../core/papiragram-studio.js"), "utf8");
  assert.match(source, /history\.replaceState\([^\n]+tabUrl/);
  assert.match(source, /params\.get\("tab"\)/);
});

test("Catálogo informa a origem filtrada e o recorte nos dois formatos de exportação", () => {
  const topic = { node_id: "assunto", discipline_id: "disciplina", discipline_name: "Direito",
    topic_name: "Atos", is_topic: true, is_leaf: true, mix: [
      { status: "aprovado", kind: "question", count: 5, factory_count: 2, legacy_count: 3 },
      { status: "gerado_ia", kind: "question", count: 3, factory_count: 3, legacy_count: 0 }
    ] };
  const filters = { search: "Atos", status: "aprovado", goal: 50, kind: "question", sort: "deficit" };
  const groups = catalogGroups([topic], filters);
  assert.equal(groups[0].counts.factory, 2);
  assert.equal(groups[0].counts.legacy, 3);
  assert.match(makeCsv(groups, filters).split("\r\n")[0], /Status Aprovados.*Busca Atos.*Maior déficit/);
  assert.match(makeMarkdown(groups, filters), /Status Aprovados[\s\S]+Busca Atos/);
});

test("Radar aplica UUID, assunto e lote, mantém os filtros antigos e pagina 23 denúncias", async () => {
  const id = "9917755d-974f-40bb-a85d-c357b214eaa4";
  const requests = [];
  const reportPages = [];
  const card = { id, status: "gerado_ia", card_type: "question", dossier_id: null, report_count: 23 };
  const fixture = studio("curate", { addOptions() {}, types: {}, statuses: {}, tiers: {}, curatePageSize: 50,
    client: {
      async curate(args) {
        requests.push({ ...args });
        return { cards: [card], total: 1, standalone_draft_count: 1 };
      },
      async cardReports(cardId, offset) {
        assert.equal(cardId, id);
        reportPages.push(offset);
        return Array.from({ length: offset ? 3 : 20 }, (_, i) => ({ id: i + offset, reason: "gabarito_errado" }));
      }
    }
  });
  const { control } = fixture.ui;
  fixture.pg.studioCurate.init(fixture.ui);
  fixture.pg.studioCurate.filterRadar({ card: id, node: "Direito", lot: "lote X" });
  control("curate-status").value = "gerado_ia";
  control("curate-ref").value = "artigo 15";
  control("curate-reports").setAttribute("aria-pressed", "true");
  await fixture.pg.studioCurate.load();
  assert.deepEqual(requests[0], { p_card_id: id, p_subject: "Direito", p_batch: "lote X",
    p_status: "gerado_ia", p_query: "artigo 15", p_reports: true, p_limit: 50, p_offset: 0 });
  const host = control("curate-host");
  const detail = descendants(host).find(item => item.tag === "details");
  detail.open = true;
  await detail.events.toggle();
  assert.equal(labeled(host, "Denúncias 1 a 20 de 23 pendentes.").length, 1);
  await labeled(host, "Mais denúncias")[0].events.click();
  assert.equal(labeled(host, "Denúncias 21 a 23 de 23 pendentes.").length, 1);
  assert.equal(labeled(host, "Mais denúncias").length, 0);
  await labeled(host, "Denúncias anteriores")[0].events.click();
  assert.deepEqual(reportPages, [0, 20, 0]);
});

test("Importador começa em rascunho, grava o payload da prévia e confirma a publicação", async () => {
  const contracts = require("../core/papiragram-contracts.js");
  const inserts = [];
  let seen;
  let accepts = false;
  let confirmations = 0;
  const fixture = studio("import", {
    client: { importCards: async rows => inserts.push(...rows) },
    toast() {}, types: { short_post: "Post curto" }, refreshCatalog() {}
  }, { mhPapiragramContracts: contracts, confirm() { confirmations++; return accepts; } });
  fixture.pg.studioCurate = { load() {} };
  fixture.pg.cards = { createCardRenderer: () => ({ renderCard: item => { seen = item.card.content_payload; return node("article"); } }) };
  const { control } = fixture.ui;
  const status = control("import-status");
  const raw = { id: "9917755d-974f-40bb-a85d-c357b214eaa4", card_type: "short_post",
    content_payload: { handle: "papiro", autor: "Resumo", texto: "Texto", campo_avulso: "descartar" } };
  fixture.pg.studioImport.init(fixture.ui);
  assert.equal(status.value, "gerado_ia");
  control("json-input").value = JSON.stringify([raw]);
  control("validate-btn").events.click();
  labeled(control("import-report"), "1 · Post curto")[0].events.click();
  await control("save-batch-btn").events.click();
  assert.equal(inserts[0].status, "gerado_ia");
  assert.equal(inserts[0].content_payload, seen);
  assert.equal(Object.hasOwn(seen, "campo_avulso"), false);
  control("validate-btn").events.click();
  status.value = "aprovado";
  await control("save-batch-btn").events.click();
  assert.equal(confirmations, 1);
  assert.equal(inserts.length, 1);
  accepts = true;
  await control("save-batch-btn").events.click();
  assert.equal(inserts[1].status, "aprovado");
});

test("Viewport do Studio permite zoom do usuário", () => {
  const html = readFileSync(join(__dirname, "../studio.html"), "utf8");
  const viewport = html.match(/<meta name="viewport"[^>]+>/)[0];
  assert.match(viewport, /width=device-width/);
  assert.doesNotMatch(viewport, /maximum-scale|user-scalable/);
});
