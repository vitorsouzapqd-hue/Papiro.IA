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
    id: "",
    textContent: text == null ? "" : String(text),
    get className() { return [...classes].join(" "); },
    set className(val) {
      classes.clear();
      String(val || "").split(/\s+/).filter(Boolean).forEach(c => classes.add(c));
    },
    get childNodes() { return this.children; },
    get firstChild() { return this.children[0]; },
    get lastChild() { return this.children.at(-1); },
    get childElementCount() { return this.children.length; },
    get isConnected() { return this.tagName === "BODY" || Boolean(this.parentNode?.isConnected); },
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
    dataset: {},
    style: {},
    hidden: false,
    disabled: false,
    open: false,
    parentNode: null,
    nextSibling: null,
    value: "",
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    removeAttribute(k) { attrs.delete(k); },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of (listeners.get(type) || [])) {
        fn({ target: node, currentTarget: node, stopPropagation: () => {}, preventDefault: () => {}, ...event });
      }
    },
    click() {
      if (!node.disabled) node.dispatch("click");
    },
    focus() { this.focused = true; },
    showModal() { this.open = true; },
    close() { this.open = false; this.dispatch("close"); },
    append(...items) {
      for (const item of items) {
        if (item == null) continue;
        if (typeof item === "object" && typeof item.remove === "function") {
          item.remove();
          item.parentNode = node;
        }
        this.children.push(item);
      }
    },
    prepend(...items) {
      for (const item of [...items].reverse()) {
        if (item == null) continue;
        if (typeof item === "object" && typeof item.remove === "function") {
          item.remove();
          item.parentNode = node;
        }
        this.children.unshift(item);
      }
    },
    insertBefore(newNode, refNode) {
      if (newNode && typeof newNode === "object") newNode.parentNode = node;
      const idx = refNode ? this.children.indexOf(refNode) : -1;
      if (idx === -1) this.children.push(newNode);
      else this.children.splice(idx, 0, newNode);
      return newNode;
    },
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx !== -1) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    },
    replaceChildren(...items) {
      for (const child of [...this.children]) {
        if (child && typeof child.remove === "function") child.remove();
      }
      this.children.length = 0;
      this.append(...items);
    },
    querySelectorAll(sel) {
      const results = [];
      const matches = el => {
        if (!el || typeof el !== "object" || !el.tagName) return false;
        if (sel.startsWith(".")) return el.classList.contains(sel.slice(1));
        if (sel.startsWith("#")) return el.id === sel.slice(1);
        return el.tagName.toLowerCase() === sel.toLowerCase();
      };
      const walk = cur => {
        for (const ch of (cur.children || [])) {
          if (matches(ch)) results.push(ch);
          if (ch && typeof ch === "object") walk(ch);
        }
      };
      walk(this);
      return results;
    },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  };
  return node;
}

function textOf(node) {
  if (!node) return "";
  if (typeof node === "string") return node;
  if (node.nodeType === 3) return node.textContent || "";
  if (node.children?.length) return node.children.map(textOf).join(" ");
  return node.textContent || "";
}

function makeSandbox(files) {
  const body = makeNode("body");
  const byId = new Map();
  const winListeners = new Map();
  const doc = {
    body,
    documentElement: { dataset: { theme: "dark" } },
    createElement: tag => makeNode(tag),
    createElementNS: (_ns, tag) => makeNode(tag),
    createTextNode: txt => ({ nodeType: 3, textContent: String(txt ?? ""), remove() {} }),
    getElementById: id => byId.get(id) || body.querySelector("#" + id),
    querySelector: sel => body.querySelector(sel),
    querySelectorAll: sel => body.querySelectorAll(sel),
    addEventListener: () => {}
  };
  const sandbox = {
    document: doc,
    location: { search: "", pathname: "/reels.html", href: "https://papiroia.vercel.app/reels.html" },
    history: { replaceState: () => {} },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    CustomEvent: class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    URL,
    URLSearchParams,
    Intl,
    Map,
    Set,
    Math,
    Number,
    String,
    Array,
    Object,
    Promise,
    Date,
    RegExp,
    Error,
    setTimeout,
    clearTimeout,
    AbortController,
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    dispatchEvent(event) {
      for (const fn of (winListeners.get(event.type) || [])) fn(event);
    },
    Papiragram: {},
    console
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const rel of files) vm.runInContext(read(rel), sandbox, { filename: rel });
  return { sandbox, doc, body, byId };
}

test("Caderno de Erros: oculta topbar do Feed, mantém dock com Treinar ativo, usa hero KPI e filtros em chips", async () => {
  const shellCss = read("styles/papiragram-shell.css");
  assert.match(shellCss, /body\[data-notebook-active="1"\]\s+\.pg-official-header/);
  assert.match(shellCss, /body:is\([^)]*\.is-recovery-executing[^)]*\)\s+\.pg-dock/);

  const { sandbox, body } = makeSandbox([
    "core/papiragram-core.js",
    "core/papiragram-proficiency.js",
    "core/papiragram-gamification.js",
    "core/papiragram-analytics.js",
    "core/papiragram-ui.js",
    "core/papiragram-ui-kit.js",
    "core/papiragram-charts.js",
    "core/papiragram-notebook.js"
  ]);

  const calls = [];
  const items = [
    {
      card_id: "c1",
      node_id: "n1",
      discipline_name: "Direito Constitucional",
      topic_title: "Direitos Fundamentais",
      priority_tier: "P3",
      mistakes: 2,
      consecutive_correct: 0,
      prompt: "O **habeas corpus** protege a `locomoção` do indivíduo."
    },
    {
      card_id: "c2",
      node_id: "n2",
      discipline_name: "Português",
      topic_title: "Crase",
      priority_tier: "P2",
      mistakes: 1,
      consecutive_correct: 1,
      prompt: "A crase é **obrigatória** antes de locuções femininas."
    }
  ];

  const api = {
    async getErrorNotebook(params) {
      calls.push(params);
      let filtered = [...items];
      if (params.priority) filtered = filtered.filter(i => i.priority_tier === params.priority);
      if (params.disciplineId === "d1") filtered = filtered.filter(i => i.discipline_name === "Direito Constitucional");
      return {
        success: true,
        total: filtered.length,
        has_more: false,
        disciplines: [
          { id: "d1", name: "Direito Constitucional" },
          { id: "d2", name: "Português" }
        ],
        items: filtered
      };
    }
  };
  const analytics = {
    getSnapshot: () => ({
      retention: { error_notebook: { total_logged: 67, resolved_count: 7, pending_count: 60, recovery_rate_pct: 10.4 } },
      disciplines: []
    }),
    getTopicStats: () => ({ proficiency_level: "descoberta" })
  };

  const host = makeNode("section", null, "pg-notebook");
  body.append(host);
  let backed = false;
  const nb = sandbox.Papiragram.notebook.create({
    host,
    api,
    analytics,
    charts: sandbox.Papiragram.charts,
    ui: sandbox.Papiragram.uiKit,
    startSession: () => {}
  });

  nb.open("u1", null, { backLabel: "Treinar", onBack: () => { backed = true; } });
  await new Promise(r => setTimeout(r, 10));

  assert.equal(host.querySelectorAll("select").length, 0, "Não deve haver <select> nativo");
  const headerText = textOf(host.querySelector(".pg-native-header"));
  assert.match(headerText, /Caderno de Erros/);
  assert.equal(host.querySelector(".pg-native-header").querySelector(".pg-circle-btn")?.getAttribute("aria-label"), "Voltar para Treinar");

  const heroText = textOf(host.querySelector(".pg-notebook-summary-flat"));
  assert.match(heroText, /10,4%/);
  assert.match(heroText, /Pendentes/);
  assert.match(heroText, /60/);
  assert.match(heroText, /Superados/);
  assert.match(heroText, /7 de 67/);
  assert.match(heroText, /Sessão de Recuperação \(5 questões\)/);
  assert.match(heroText, /Revisar todas \(2\)/);
  assert.equal(/SESSÃO COMPLETA/.test(heroText), false);
  assert.ok(host.querySelector(".pg-topic-segments"), "Hero deve reutilizar barra segmentada do Progresso");

  // Linhas planas sem markdown cru e com 2 steps visuais
  const cards = host.querySelectorAll(".pg-notebook-row");
  assert.equal(cards.length, 2);
  const firstText = textOf(cards[0]);
  assert.equal(/\*\*|`/.test(firstText), false, "Não pode vazar ** ou ` crus");
  assert.equal(cards[0].querySelectorAll(".pg-notebook-step").length, 2);

  // Filtrar por Alta prioridade (P3)
  const p3Chip = host.querySelectorAll(".pg-chip").find(b => b.textContent === "Alta prioridade (P3)");
  assert.ok(p3Chip);
  p3Chip.click();
  await new Promise(r => setTimeout(r, 10));
  assert.equal(calls.at(-1).priority, "P3");
  assert.equal(host.querySelectorAll(".pg-notebook-row").length, 1);

  // Filtrar por Em evolução (1/2)
  const evoChip = host.querySelectorAll(".pg-chip").find(b => b.textContent === "Em evolução (1/2)");
  assert.ok(evoChip);
  evoChip.click();
  await new Promise(r => setTimeout(r, 10));
  assert.equal(host.querySelectorAll(".pg-notebook-row").length, 1);
  assert.match(textOf(host.querySelectorAll(".pg-notebook-row")[0]), /Crase/);

  host.querySelector(".pg-native-header").querySelector(".pg-circle-btn").click();
  assert.equal(backed, true);
});

test("Salvos: tela nativa (sem modal/details), sem Markdown cru, expande gabarito e atualiza contador ao remover", async () => {
  const { sandbox, body } = makeSandbox([
    "core/papiragram-core.js",
    "core/papiragram-ui-kit.js",
    "core/papiragram-saved.js"
  ]);

  const savedCards = [
    { card_id: "q1" },
    { card_id: "q2" }
  ];
  const cardById = {
    q1: {
      id: "q1",
      card_type: "question",
      discipline_id: "d1",
      primary_node_id: "t1",
      banca: "CEBRASPE",
      content_payload: {
        enunciado: "A **Constituição** assegura o `devido processo legal`.",
        alternativas: [
          { id: "C", texto: "**Certo** conforme art. 5º", correta: true },
          { id: "E", texto: "Errado" }
        ],
        comentario: "O art. 5º, LIV, exige **devido processo** e `ampla defesa`."
      }
    },
    q2: {
      id: "q2",
      card_type: "question",
      discipline_id: "d2",
      primary_node_id: "t2",
      banca: "FGV",
      content_payload: {
        enunciado: "Assinale a alternativa correta sobre **concordância**.",
        alternativas: [{ id: "A", texto: "Opção A", correta: true }],
        comentario: "Regra geral de concordância verbal."
      }
    }
  };
  const nodes = { d1: "Direito Constitucional", t1: "Garantias", d2: "Português", t2: "Concordância" };
  const profile = { user_id: "u1", is_pro: false, access: { freemium: true, saved_count: 2 } };
  let updatedEvents = [];
  sandbox.addEventListener("papiragram:saved-count-updated", e => updatedEvents.push(e.detail));

  const api = {
    async listSavedCards() { return [...savedCards]; },
    async getSavedCard(id) { return cardById[id]; },
    async setCardSaved(id, flag) {
      assert.equal(flag, false);
      return { success: true, card_id: id };
    }
  };

  const host = makeNode("section", null, "pg-saved");
  body.append(host);
  const saved = sandbox.Papiragram.saved.create({
    host,
    api,
    ui: sandbox.Papiragram.uiKit,
    getProfile: () => profile,
    resolveNodeName: id => nodes[id] || "",
    onBack: () => {},
    onReview: () => {},
    onRefreshAccess: () => {}
  });

  saved.open(profile);
  await new Promise(r => setTimeout(r, 10));

  assert.equal(host.querySelectorAll("dialog").length, 0, "Salvos não deve usar <dialog>");
  assert.equal(host.querySelectorAll("details").length, 0, "Salvos não deve usar <details>");
  assert.match(textOf(host.querySelector(".pg-native-header-title")), /Salvos/);
  assert.match(textOf(host.querySelector(".pg-saved-top-flat").querySelector(".pg-section-sub")), /2 questões salvas/);
  assert.match(textOf(host.querySelector(".pg-saved-top-flat")), /Revisar nos Salvos \(2\)/);
  assert.match(textOf(host.querySelector(".pg-saved-top-flat")), /Pro/);

  const cards = host.querySelectorAll(".pg-saved-row");
  assert.equal(cards.length, 2);
  assert.equal(/\*\*|`/.test(textOf(cards[0])), false, "Não pode vazar ** ou ` crus no card");

  // Expansão limpa ao clicar no card
  const toggle = cards[0].querySelector(".pg-saved-card-toggle");
  const details = cards[0].querySelector(".pg-saved-card-details");
  assert.equal(details.hidden, true);
  toggle.click();
  assert.equal(details.hidden, false);
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  assert.match(textOf(details), /Gabarito/);
  assert.equal(/\*\*|`/.test(textOf(details)), false, "Não pode vazar ** ou ` crus no comentário");

  // Remover item atualiza contador imediatamente
  cards[0].querySelector(".pg-saved-remove-btn").click();
  await new Promise(r => setTimeout(r, 10));
  assert.equal(host.querySelectorAll(".pg-saved-row").length, 1);
  assert.match(textOf(host.querySelector(".pg-saved-top-flat").querySelector(".pg-section-sub")), /1 questão salva/);
  assert.match(textOf(host.querySelector(".pg-saved-top-flat")), /Revisar nos Salvos \(1\)/);
  assert.equal(updatedEvents.at(-1).savedCount, 1);
});

test("Modal 'Como a proficiência funciona' em Progresso renderiza níveis estruturados em cards compactos", async () => {
  const html = read("progresso.html");
  assert.match(html, /id="pg-topic-guide"/);
  assert.match(html, /class="pg-sheet-body pg-topic-guide-body"/);

  const { sandbox, body, byId } = makeSandbox([
    "core/papiragram-core.js",
    "core/papiragram-proficiency.js",
    "core/papiragram-gamification.js",
    "core/papiragram-analytics.js",
    "core/papiragram-ui.js",
    "core/papiragram-charts.js",
    "core/papiragram-ui-kit.js"
  ]);

  // Monta DOM mínimo exigido por core/papiragram-progresso.js
  const ids = [
    ["pg-topic-list", "section"],
    ["pg-topic-summary", "section"],
    ["pg-topic-metric-mastered", "span"],
    ["pg-topic-metric-started", "span"],
    ["pg-topic-metric-precision", "span"],
    ["pg-topic-summary-bar", "div"],
    ["pg-topic-legend", "ul"],
    ["pg-topic-guide", "dialog"],
    ["pg-topic-guide-intro", "p"],
    ["pg-topic-guide-levels", "ul"],
    ["pg-topic-guide-review", "div"],
    ["pg-topic-help", "button"],
    ["pg-topic-edit-cycle", "button"]
  ];
  for (const [id, tag] of ids) {
    const n = makeNode(tag);
    n.id = id;
    byId.set(id, n);
    body.append(n);
  }
  sandbox.mhSync = { getAccessSession: async () => null };
  sandbox.mhPapiragramApi = {};
  sandbox.Papiragram.cycle = { getIds: () => null };
  sandbox.Papiragram.auth = { openAuthModal: () => {} };

  vm.runInContext(read("core/papiragram-progresso.js"), sandbox, { filename: "core/papiragram-progresso.js" });

  const guideLevels = byId.get("pg-topic-guide-levels");
  const cards = guideLevels.querySelectorAll(".pg-topic-guide-card");
  assert.equal(cards.length, 5, "Deve renderizar os 5 estágios oficiais de proficiência");
  const labels = cards.map(c => textOf(c.querySelector(".pg-proficiency-badge")).trim());
  assert.deepEqual(labels, ["Novo", "Descoberta", "Consolidação", "Dominado", "Perito"]);
  assert.ok(cards.every(c => c.querySelector(".pg-topic-guide-criteria")), "Cada card deve exibir critério objetivo");
  assert.ok(byId.get("pg-topic-guide-review").querySelector(".pg-topic-guide-review-box"), "Bloco final de revisão estruturado");
});
