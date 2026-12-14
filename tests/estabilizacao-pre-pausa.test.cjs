const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = join(__dirname, "..");
const read = rel => readFileSync(join(root, rel), "utf8");

function makeNode(tag, text = null, className = "") {
  const attrs = new Map();
  const classes = new Set(String(className || "").split(/\s+/).filter(Boolean));
  const listeners = new Map();
  const node = {
    tagName: String(tag || "div").toUpperCase(),
    _text: text == null ? "" : String(text),
    get textContent() {
      if (this.children.length) {
        return this.children.map(c => (typeof c === "string" ? c : c.textContent)).join("");
      }
      return this._text;
    },
    set textContent(v) {
      this._text = v == null ? "" : String(v);
      this.children.length = 0;
    },
    get className() { return [...classes].join(" "); },
    set className(val) {
      classes.clear();
      String(val || "").split(/\s+/).filter(Boolean).forEach(c => classes.add(c));
    },
    classList: {
      add: (...c) => c.forEach(x => classes.add(x)),
      remove: (...c) => c.forEach(x => classes.delete(x)),
      toggle: (x, force) => {
        const on = force === undefined ? !classes.has(x) : Boolean(force);
        if (on) classes.add(x); else classes.delete(x);
        return on;
      },
      contains: x => classes.has(x)
    },
    children: [],
    get childNodes() { return this.children; },
    dataset: {},
    style: {},
    hidden: false,
    disabled: false,
    value: "",
    open: false,
    parentNode: null,
    get isConnected() { return this.tagName === "BODY" || Boolean(this.parentNode?.isConnected); },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === "id") this.id = String(v);
    },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    removeAttribute(k) { attrs.delete(k); },
    addEventListener(type, fn, opts) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push({ fn, signal: opts?.signal });
    },
    dispatch(type, event = {}) {
      for (const entry of (listeners.get(type) || [])) {
        if (entry.signal?.aborted) continue;
        entry.fn({ target: node, currentTarget: node, stopPropagation() {}, preventDefault() {}, ...event });
      }
    },
    click() {
      if (!this.disabled) this.dispatch("click");
    },
    focus() {},
    scrollIntoView() {},
    append(...items) {
      for (const item of items) {
        if (item == null) continue;
        if (typeof item === "object") {
          item.remove?.();
          item.parentNode = node;
          this.children.push(item);
        } else {
          this.children.push(makeTextNode(String(item)));
        }
      }
    },
    replaceChildren(...items) {
      for (const child of this.children) {
        if (child && typeof child === "object") child.parentNode = null;
      }
      this.children.length = 0;
      this._text = "";
      this.append(...items);
    },
    replaceWith(next) {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx === -1) return;
      next.remove?.();
      next.parentNode = this.parentNode;
      this.parentNode.children[idx] = next;
      this.parentNode = null;
    },
    insertBefore(item, ref) {
      item.remove?.();
      item.parentNode = node;
      const idx = ref ? this.children.indexOf(ref) : -1;
      if (idx === -1) this.children.push(item);
      else this.children.splice(idx, 0, item);
    },
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx !== -1) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = cur => {
        for (const child of cur.children || []) {
          if (typeof child !== "object" || child.nodeType === 3) continue;
          if (matchesSelector(child, sel)) out.push(child);
          walk(child);
        }
      };
      walk(node);
      return out;
    },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  };
  return node;
}

function makeTextNode(text) {
  return { nodeType: 3, textContent: String(text), parentNode: null, remove() {} };
}

function matchesSelector(node, sel) {
  const s = String(sel || "").trim();
  if (s.startsWith(".")) return node.classList.contains(s.slice(1));
  if (s.startsWith("#")) return node.id === s.slice(1);
  if (s.startsWith("[") && s.endsWith("]")) {
    const attr = s.slice(1, -1);
    if (attr.startsWith("data-")) {
      const key = attr.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      return node.dataset && key in node.dataset;
    }
    return node.getAttribute(attr) !== null;
  }
  return node.tagName === s.toUpperCase();
}

function createDomSandbox() {
  const body = makeNode("body");
  const docEl = makeNode("html");
  docEl.dataset = { theme: "dark" };
  docEl.append(body);
  const listeners = new Map();
  const document = {
    body,
    documentElement: docEl,
    activeElement: null,
    createElement: tag => makeNode(tag),
    createElementNS: (_ns, tag) => makeNode(tag),
    createTextNode: txt => makeTextNode(txt),
    querySelector: sel => body.querySelector(sel),
    querySelectorAll: sel => body.querySelectorAll(sel),
    getElementById: id => body.querySelector("#" + id),
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    }
  };
  const storageMap = new Map();
  const localStorage = {
    get length() { return storageMap.size; },
    key: idx => [...storageMap.keys()][idx] ?? null,
    getItem: k => storageMap.has(k) ? storageMap.get(k) : null,
    setItem: (k, v) => storageMap.set(String(k), String(v)),
    removeItem: k => storageMap.delete(String(k))
  };
  const win = {
    document,
    localStorage,
    AbortController,
    CustomEvent: class CustomEvent { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
    requestAnimationFrame: fn => { fn(); return 1; },
    cancelAnimationFrame() {},
    setTimeout,
    clearTimeout,
    URLSearchParams,
    Intl,
    Math,
    Date,
    Array,
    Object,
    Map,
    Set,
    Promise,
    Error,
    Number,
    String,
    Boolean,
    RegExp,
    JSON,
    Papiragram: {}
  };
  win.window = win;
  win.globalThis = win;
  return { win, document, body, localStorage, storageMap };
}

test("P0.1 · openFilterModal() abre sem ReferenceError e sem duplicar o DOM na 2ª abertura", async () => {
  const { win, document, body } = createDomSandbox();
  vm.runInNewContext(read("core/papiragram-core.js"), win);
  vm.runInNewContext(read("core/papiragram-ui-kit.js"), win);
  vm.runInNewContext(read("core/papiragram-feed-engine.js"), win);
  vm.runInNewContext(read("core/papiragram-feed.js"), win);

  win.Papiragram.charts = {
    renderProficiencyBadge(level) {
      const span = document.createElement("span");
      span.className = "pg-proficiency-badge";
      span.dataset.level = level;
      span.textContent = level;
      return span;
    }
  };
  win.Papiragram.analytics = {
    getSnapshot: () => ({
      disciplines: [{
        id: discId,
        topics: [
          { node_id: topicDominado, proficiency_level: "dominado" },
          { node_id: topicNovo, proficiency_level: "novo" }
        ]
      }]
    }),
    loadTopicProgress: async () => []
  };

  const discId = "11111111-1111-4111-8111-111111111111";
  const topicDominado = "22222222-2222-4222-8222-222222222222";
  const topicNovo = "33333333-3333-4333-8333-333333333333";

  const filterBackdrop = makeNode("div", null, "pg-sheet-backdrop");
  filterBackdrop.hidden = true;
  const filterBody = makeNode("div", null, "pg-sheet-body");
  const filterFooter = makeNode("div", null, "pg-sheet-footer");
  const filterCloseBtn = makeNode("button");
  filterBackdrop.append(filterBody, filterFooter, filterCloseBtn);
  body.append(filterBackdrop);

  const state = {
    planLoaded: true,
    feedSource: "explore",
    onboarding: null,
    page: {
      mode: "browse",
      disciplineId: null,
      nodeId: null,
      disciplineIds: [discId],
      nodeIds: [topicDominado],
      difficultyTier: null,
      bancas: [],
      limit: 20,
      offset: 0
    },
    pending: [],
    skippedIds: new Set(),
    batch: { cards: 0, xp: 0, questions: 0, correct: 0, maxCombo: 0 }
  };

  const feedCtrl = win.Papiragram.feed.createOfficialFeed({
    api: {},
    study: {
      topics: () => [
        { discipline_id: discId, node_id: topicDominado },
        { discipline_id: discId, node_id: topicNovo }
      ],
      allTopics: () => [
        { discipline_id: discId, node_id: topicDominado },
        { discipline_id: discId, node_id: topicNovo }
      ],
      node: id => ({
        [discId]: { id: discId, name: "Direito Constitucional", slug: "direito-constitucional" },
        [topicDominado]: { id: topicDominado, name: "Direitos Fundamentais" },
        [topicNovo]: { id: topicNovo, name: "Controle de Constitucionalidade" }
      }[id] || null)
    },
    analytics: {
      getSnapshot: () => ({
        disciplines: [{
          id: discId,
          topics: [
            { node_id: topicDominado, proficiency_level: "dominado" },
            { node_id: topicNovo, proficiency_level: "novo" }
          ]
        }]
      }),
      loadTopicProgress: async () => []
    },
    uiKit: win.Papiragram.uiKit,
    state,
    dom: {
      filterBackdrop,
      filterBody,
      filterFooter,
      filterCloseBtn,
      controls: makeNode("div"),
      stage: makeNode("div"),
      storiesBar: makeNode("div")
    },
    getProfile: () => ({ user_id: "u-pro", is_pro: true, active_exam_template_id: "tpl-1" }),
    isBusy: () => false,
    block() {}
  });

  // 1ª abertura
  assert.doesNotThrow(() => feedCtrl.openFilterModal());
  assert.equal(filterBackdrop.hidden, false);
  const firstChildCount = filterBody.children.length;
  assert.equal(firstChildCount, 7, "Deve renderizar 4 seções + 3 divisores");
  const badges = filterBody.querySelectorAll(".pg-proficiency-badge");
  assert.equal(badges.length, 1, "Deve exibir badge apenas para tópico não-novo");
  assert.equal(badges[0].dataset.level, "dominado");

  // Fecha e reabre (2ª abertura)
  feedCtrl.closeFilterModal();
  assert.equal(filterBackdrop.hidden, true);
  assert.doesNotThrow(() => feedCtrl.openFilterModal());
  assert.equal(filterBody.children.length, firstChildCount, "Não pode duplicar o formulário na 2ª abertura");
});

test("P0.2 · 'Focar em <Matéria>' aceita discipline_id no fallback local do feed-engine", () => {
  const { win } = createDomSandbox();
  vm.runInNewContext(read("core/papiragram-feed-engine.js"), win);
  const engine = win.Papiragram.feedEngine;
  const discPenal = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const discAdm = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const topicoPenal = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  const cards = [
    { id: "c1", discipline_id: discPenal, primary_node_id: topicoPenal, secondary_node_ids: [], content_payload: {} },
    { id: "c2", discipline_id: discAdm, primary_node_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", secondary_node_ids: [], content_payload: {} }
  ];

  assert.equal(engine.cardMatchesNode(cards[0], discPenal), true);
  assert.equal(engine.cardMatchesNode(cards[1], discPenal), false);
  const filtered = engine.filterCardsByFocus(cards, { nodeId: discPenal });
  assert.deepEqual(filtered.map(c => c.id), ["c1"]);
});

test("P0.3 · Até Errar: exitRun offline restaura dock, envia clientEventId determinístico, sincroniza quota e não duplica recorde", async () => {
  const { win, body } = createDomSandbox();
  vm.runInNewContext(read("core/papiragram-core.js"), win);
  vm.runInNewContext(read("core/papiragram-ui-kit.js"), win);
  vm.runInNewContext(read("core/papiragram-unbeaten.js"), win);

  const host = makeNode("div");
  body.append(host);
  const screens = [];
  const submitCalls = [];
  const profile = {
    user_id: "u-free",
    is_pro: false,
    access: { freemium: true, usage_day: "2026-12-13", remaining: 15, counted_ids: [] }
  };
  let quotaCallbacks = 0;

  const sessionId = "10000000-0000-4000-8000-000000000001";
  const card1 = {
    id: "20000000-0000-4000-8000-000000000001",
    enunciado: "Enunciado 1",
    formato: "certo_errado",
    alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }]
  };
  const card2 = {
    id: "20000000-0000-4000-8000-000000000002",
    enunciado: "Enunciado 2",
    formato: "certo_errado",
    alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }]
  };

  const api = {
    getUnbeatenRecords: async () => ({ success: true, general_best_streak: 4, records: [] }),
    startUnbeatenRun: async () => ({
      success: true,
      session_id: sessionId,
      current_streak: 0,
      best_streak: 4,
      general_best_streak: 4,
      daily_remaining: 15,
      card: card1
    }),
    submitUnbeatenAnswer: async payload => {
      submitCalls.push(payload);
      if (payload.cardId === card1.id) {
        return {
          success: true,
          is_correct: true,
          ended: false,
          current_streak: 1,
          best_streak: 4,
          general_best_streak: 4,
          new_record: false,
          daily_remaining: 14,
          usage_day: "2026-12-13",
          counted_card: card1.id,
          feedback: { gabarito: "C", comentario: "Correto." },
          next_card: card2
        };
      }
      return {
        success: true,
        is_correct: false,
        ended: true,
        ended_reason: "wrong_answer",
        current_streak: 1,
        best_streak: 4,
        general_best_streak: 4,
        new_record: false,
        daily_remaining: 13,
        usage_day: "2026-12-13",
        counted_card: card2.id,
        feedback: { gabarito: "C", comentario: "Errou." },
        next_card: null
      };
    },
    abortUnbeatenRun: async () => { throw new Error("Sem conexão"); }
  };

  const ctrl = win.Papiragram.unbeaten.create({
    host,
    api,
    ui: win.Papiragram.uiKit,
    richText: win.Papiragram.appendRichText,
    getProfile: () => profile,
    getDisciplines: () => [],
    onScreenChange: s => screens.push(s),
    onQuotaUpdate: () => { quotaCallbacks++; }
  });

  // 1) Inicia corrida sem filtro e sai offline: deve restaurar idle/dock mesmo com abortUnbeatenRun rejeitando
  await ctrl.open({ autoStart: true });
  assert.equal(screens.at(-1), "run");
  const backBtn = host.querySelectorAll("button").find(b => b.getAttribute("aria-label") === "Sair");
  assert.ok(backBtn);
  backBtn.click();
  await new Promise(r => setImmediate(r));
  assert.equal(screens.at(-1), "idle", "exitRun() deve sempre restaurar tela/dock mesmo offline");
  assert.equal(host.hidden, true);

  // 2) Nova corrida: responde 1ª certa (propaga quota + clientEventId), avança e erra 2ª (tela final sem recorde duplicado)
  await ctrl.open({ autoStart: true });
  const optBtns = host.querySelectorAll(".ig-opt");
  optBtns[0].click();
  await new Promise(r => setImmediate(r));
  assert.equal(submitCalls.length, 1);
  assert.equal(submitCalls[0].clientEventId, "unbeaten:" + sessionId + ":" + card1.id);
  assert.equal(profile.access.remaining, 14);
  assert.deepEqual(profile.access.counted_ids, [card1.id]);
  assert.ok(quotaCallbacks >= 1);

  const nextBtn = host.querySelectorAll("button").find(b => b.textContent.includes("Próxima questão"));
  assert.ok(nextBtn);
  nextBtn.click();
  const optBtns2 = host.querySelectorAll(".ig-opt");
  optBtns2[1].click();
  await new Promise(r => setImmediate(r));

  assert.equal(screens.at(-1), "end");
  const recordBoxes = host.querySelector(".pg-unbeaten-record-stats").querySelectorAll(".pg-profile-stat");
  assert.equal(recordBoxes.length, 1, "Sem filtro de matéria deve exibir apenas 1 caixa de recorde");
  assert.equal(host.textContent.includes("Recorde em Geral"), false);
  assert.equal(host.textContent.includes("Recorde geral"), true);
});

test("P1.1 · Sessão de Recuperação (modo contínuo Pro) progride 1/5..5/5, remove is-recovery-executing e chama syncDock()", async () => {
  const { win, body } = createDomSandbox();
  vm.runInNewContext(read("core/papiragram-contracts.js"), win);
  vm.runInNewContext(read("core/papiragram-core.js"), win);
  vm.runInNewContext(read("core/papiragram-ui.js"), win);
  vm.runInNewContext(read("core/papiragram-ui-kit.js"), win);
  vm.runInNewContext(read("core/papiragram-feed-engine.js"), win);
  vm.runInNewContext(read("core/papiragram-notebook.js"), win);
  vm.runInNewContext(read("core/papiragram-feed.js"), win);

  let syncDockCalls = 0;
  win.Papiragram.shell = { syncDock: () => { syncDockCalls++; } };

  const cards = Array.from({ length: 5 }, (_, i) => ({
    card_id: "00000000-0000-4000-8000-00000000000" + (i + 1),
    consecutive_correct: 1,
    cursor_at: "2026-12-13T10:00:0" + i + "Z",
    card: {
      id: "00000000-0000-4000-8000-00000000000" + (i + 1),
      card_type: "question",
      status: "aprovado",
      discipline_id: "11111111-1111-4111-8111-111111111111",
      primary_node_id: "22222222-2222-4222-8222-222222222222",
      content_payload: { enunciado: "Q" + (i + 1), alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }], gabarito: "C" }
    }
  }));

  const notebookCalls = [];
  const recoverySteps = [];
  let finishedPanel = null;
  let renderedBatch = [];

  const state = {
    planLoaded: true,
    feedSource: "errors",
    onboarding: null,
    page: { mode: "browse", disciplineIds: [], nodeIds: [], bancas: [], limit: 20, offset: 0 },
    pending: [],
    skippedIds: new Set(),
    batch: { cards: 0, xp: 0, questions: 0, correct: 0, maxCombo: 0 }
  };

  win.Papiragram.analytics = {
    getSnapshot: () => null,
    getTopicStats: () => null,
    recordLocalAttempt() {},
    applyServerAttempt() {},
    applyErrorNotebook() {},
    applyAttempt() {},
    finishResponse: () => 1200,
    afterCarousel: () => false
  };

  const feedCtrl = win.Papiragram.feed.createOfficialFeed({
    api: {
      getErrorNotebook: async opts => {
        notebookCalls.push(opts);
        return { success: true, total: 5, items: cards, has_more: false, disciplines: [] };
      },
      submitCardAnswer: async () => ({
        success: true,
        is_correct: true,
        xp_awarded: 10,
        error_recovered: true
      })
    },
    study: { topics: () => [], node: () => null, recordQuestion: () => {} },
    uiKit: win.Papiragram.uiKit,
    state,
    dom: { controls: makeNode("div"), stage: makeNode("div"), storiesBar: makeNode("div") },
    getProfile: () => ({ user_id: "u-pro", is_pro: true, access: { freemium: true } }),
    isBusy: () => false,
    setBusy() {},
    isContinuousMode: () => true,
    renderRecovery: session => {
      body.classList.add("is-recovery-executing");
      recoverySteps.push(session.shown + "/" + session.total);
    },
    renderContinuousBatch: batch => { renderedBatch = batch; },
    panel: (title, copy) => { finishedPanel = { title, copy }; },
    showStatus() {},
    showCombo() {},
    showToast() {},
    updateHUD() {},
    closeNotebook() {},
    closeExam() {}
  });

  await feedCtrl.startRecovery({ status: "in_progress" }, 5);
  assert.equal(notebookCalls[0].onlyEvolving, true, "Chip Em evolução deve passar onlyEvolving: true");
  assert.equal(renderedBatch.length, 5);
  assert.equal(recoverySteps[0], "1/5", "Sessão contínua deve iniciar em 1/5, não 5/5");
  assert.equal(body.classList.contains("is-recovery-executing"), true);

  for (let i = 0; i < 5; i++) {
    feedCtrl.complete("C", null, renderedBatch[i]);
    await renderedBatch[i].persisted;
  }

  assert.deepEqual(recoverySteps, ["1/5", "2/5", "3/5", "4/5", "5/5"]);
  assert.ok(finishedPanel, "Deve exibir conclusão automaticamente ao terminar a 5ª questão");
  assert.equal(finishedPanel.title, "Sessão concluída");
  assert.equal(body.classList.contains("is-recovery-executing"), false, "Deve remover is-recovery-executing ao concluir");
  assert.ok(syncDockCalls >= 1, "Deve chamar syncDock() ao concluir");
});

test("P1.2 · Caderno de Erros exibe estado neutro (—) quando snapshot ainda é null em open()", async () => {
  const { win, body } = createDomSandbox();
  vm.runInNewContext(read("core/papiragram-core.js"), win);
  vm.runInNewContext(read("core/papiragram-ui-kit.js"), win);
  vm.runInNewContext(read("core/papiragram-notebook.js"), win);

  const host = makeNode("div");
  body.append(host);
  const nb = win.Papiragram.notebook.create({
    host,
    api: { getErrorNotebook: async () => ({ success: true, total: 0, items: [], has_more: false, disciplines: [] }) },
    analytics: { getSnapshot: () => null },
    charts: { percent: v => v + "%", renderProficiencyBadge: () => makeNode("span") },
    ui: win.Papiragram.uiKit,
    startSession() {}
  });

  nb.open("u-1");
  const heroRate = host.querySelector(".pg-notebook-summary-flat").querySelector(".pg-insight-val");
  assert.equal(heroRate.textContent, "—");
  assert.equal(host.textContent.includes("Nenhum tópico com revisão vencida agora."), false);
  assert.equal(host.textContent.includes("Carregando revisões"), true);
});

test("P1.3 · Salvos renderiza normative_basis, formata _itálico_ sem Markdown cru e exclui arquivados do CTA", async () => {
  const { win, body } = createDomSandbox();
  vm.runInNewContext(read("core/papiragram-core.js"), win);
  vm.runInNewContext(read("core/papiragram-ui-kit.js"), win);
  vm.runInNewContext(read("core/papiragram-saved.js"), win);

  // Verifica formatação de _itálico_ e *itálico* preservando snake_case em appendInlineBold
  const inlineHost = makeNode("div");
  win.Papiragram.appendInlineBold(inlineHost, "Termo _em itálico_, *outro itálico* e campo snake_case intacto.");
  assert.equal(inlineHost.querySelectorAll("em").length, 2);
  assert.equal(inlineHost.textContent.includes("_em itálico_"), false);
  assert.equal(inlineHost.textContent.includes("*outro itálico*"), false);
  assert.equal(inlineHost.textContent.includes("snake_case"), true);

  const host = makeNode("div");
  body.append(host);
  const savedItems = [
    {
      card_id: "card-ok",
      saved_at: "2026-12-13T10:00:00Z",
      card: {
        id: "card-ok",
        status: "aprovado",
        card_type: "question",
        discipline_name: "Direito Penal",
        content_payload: {
          enunciado: "No _dolo eventual_, o agente assume o risco.",
          alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }],
          gabarito: "C",
          comentario: "Conforme _doutrina majoritária_ e *jurisprudência*.",
          normative_basis: {
            kind: "lei",
            ref: "CP, art. 18, I",
            excerpt: "Diz-se o crime doloso, quando o agente quis o resultado ou assumiu o risco de produzi-lo."
          }
        }
      }
    },
    {
      card_id: "card-archived",
      saved_at: "2026-12-12T10:00:00Z",
      card: {
        id: "card-archived",
        status: "arquivado",
        card_type: "question",
        discipline_name: "Direito Penal",
        content_payload: {
          enunciado: "Questão arquivada",
          alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }],
          gabarito: "C"
        }
      }
    }
  ];

  const account = { user_id: "u-pro", is_pro: true, access: { saved_count: 2, freemium: true } };
  const byId = new Map(savedItems.map(item => [item.card_id, item.card]));
  const savedCtrl = win.Papiragram.saved.create({
    host,
    api: {
      listSavedCards: async () => savedItems.map(({ card_id, saved_at }) => ({ card_id, saved_at })),
      getSavedCard: async cardId => byId.get(cardId) || null
    },
    ui: win.Papiragram.uiKit,
    getProfile: () => account,
    resolveNodeName: () => ""
  });

  savedCtrl.open(account);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  const reviewBtn = host.querySelector(".pg-saved-top-flat").querySelector("button");
  assert.ok(reviewBtn);
  assert.equal(reviewBtn.textContent, "Revisar nos Salvos (1)", "Deve contar apenas itens elegíveis (excluindo arquivados)");
  assert.equal(reviewBtn.disabled, false);

  const basisEl = host.querySelector(".ig-normative-basis");
  assert.ok(basisEl, "Deve renderizar payload.normative_basis");
  assert.equal(basisEl.textContent.includes("CP, art. 18, I"), true);
  assert.equal(host.textContent.includes("_dolo eventual_"), false, "Não pode vazar _itálico_ cru no enunciado");
  assert.equal(host.textContent.includes("_doutrina majoritária_"), false, "Não pode vazar _itálico_ cru no comentário");
});

test("P1.4 · signOut() limpa chaves globais de localStorage sem vazar entre contas", () => {
  class Storage {
    constructor() { this.data = new Map(); }
    get length() { return this.data.size; }
    key(i) { return [...this.data.keys()][i] ?? null; }
    getItem(k) { return this.data.get(k) ?? null; }
    setItem(k, v) { this.data.set(String(k), String(v)); }
    removeItem(k) { this.data.delete(String(k)); }
  }
  const localStorage = new Storage();
  localStorage.setItem("mh-sync-session", JSON.stringify({ user_id: "u-conta-a", access_token: "tok" }));

  const globalKeys = [
    "mh-estudos-papiragram-shared-exam-v1:abc123",
    "mh-estudos-papiragram-shared-pending-v1:xyz987",
    "mh-estudos-papiragram-feed-cache-v1:u-conta-a",
    "mh-estudos-papiragram-access-cache-v1:u-conta-a",
    "mh-estudos-papiragram-daily-goal-v1",
    "mh-estudos-papiragram-preferred-boards-v1",
    "mh-estudos-papiragram-reported-cards-v1",
    "mh-estudos-papiragram-disputed-cards-v1",
    "mh-estudos-papiragram-report-outbox-v1",
    "mh-estudos-papiragram-curator-summary-v1",
    "mh-estudos-papiragram-mock-exam-v1",
    "mh-estudos-papiragram-sprint-best-v1",
    "mh-estudos-papiragram-hit-streak-bags-v1"
  ];
  for (const k of globalKeys) localStorage.setItem(k, "valor");
  localStorage.setItem("mh-estudos-theme", "dark");

  const window = { location: { reload() {} } };
  const document = { readyState: "loading", addEventListener() {}, getElementById() { return null; } };
  vm.runInNewContext(read("core/sync.js"), { window, document, Storage, localStorage, clearTimeout });

  assert.equal(window.mhSync.signOut(), true);
  for (const k of globalKeys) {
    assert.equal(localStorage.getItem(k), null, "Chave global deveria ter sido limpa no signOut(): " + k);
  }
  assert.equal(localStorage.getItem("mh-estudos-theme"), "dark", "Preferência de tema não deve ser apagada");
});
