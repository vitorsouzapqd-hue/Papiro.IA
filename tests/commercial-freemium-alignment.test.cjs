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
    style: { setProperty() {}, removeProperty() {} },
    hidden: false,
    disabled: false,
    value: "",
    checked: false,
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
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (!list) return;
      listeners.set(type, list.filter(entry => entry.fn !== fn));
    },
    dispatch(type, event = {}) {
      for (const entry of (listeners.get(type) || [])) {
        if (entry.signal?.aborted) continue;
        entry.fn({ target: node, currentTarget: node, stopPropagation() {}, preventDefault() {}, ...event });
      }
    },
    click() {
      if (!this.disabled) {
        if (this.tagName === "INPUT" && this.type === "radio") this.checked = true;
        this.dispatch("click");
        if (this.tagName === "INPUT" && this.type === "radio") this.dispatch("change");
        if (typeof this.onclick === "function") this.onclick();
      }
    },
    focus() {},
    select() {},
    showModal() { this.open = true; },
    close() {
      this.open = false;
      this.dispatch("close");
    },
    scrollIntoView() {},
    scrollTo() {},
    closest() { return null; },
    contains(other) {
      let cur = other;
      while (cur) {
        if (cur === node) return true;
        cur = cur.parentNode;
      }
      return false;
    },
    append(...items) {
      for (const item of items) {
        if (item == null) continue;
        if (typeof item === "object") {
          item.remove?.();
          item.parentNode = node;
          this.children.push(item);
        } else {
          this.children.push({ nodeType: 3, textContent: String(item), parentNode: node, remove() {} });
        }
      }
    },
    prepend(...items) {
      for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        if (item == null) continue;
        if (typeof item === "object") {
          item.remove?.();
          item.parentNode = node;
          this.children.unshift(item);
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
    insertBefore(item, ref) {
      item.remove?.();
      item.parentNode = node;
      const idx = ref ? this.children.indexOf(ref) : -1;
      if (idx === -1) this.children.push(item);
      else this.children.splice(idx, 0, item);
    },
    after(item) {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      item.remove?.();
      item.parentNode = this.parentNode;
      this.parentNode.children.splice(idx + 1, 0, item);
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

function matchSimpleSelector(node, sel) {
  let rest = String(sel || "").trim();
  if (!rest) return false;
  const tagMatch = rest.match(/^[a-z0-9-]+/i);
  if (tagMatch) {
    if (node.tagName !== tagMatch[0].toUpperCase()) return false;
    rest = rest.slice(tagMatch[0].length);
  }
  while (rest) {
    if (rest.startsWith("#")) {
      const m = rest.match(/^#([a-z0-9_-]+)/i);
      if (!m || node.id !== m[1]) return false;
      rest = rest.slice(m[0].length);
    } else if (rest.startsWith(".")) {
      const m = rest.match(/^\.([a-z0-9_-]+)/i);
      if (!m || !node.classList.contains(m[1])) return false;
      rest = rest.slice(m[0].length);
    } else if (rest.startsWith("[")) {
      const end = rest.indexOf("]");
      if (end === -1) return false;
      const inner = rest.slice(1, end);
      const eq = inner.indexOf("=");
      if (eq === -1) {
        if (node.getAttribute(inner) === null && !(inner === "open" && node.open)) return false;
      } else {
        const key = inner.slice(0, eq).trim();
        const val = inner.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
        if (node.getAttribute(key) !== val) return false;
      }
      rest = rest.slice(end + 1);
    } else {
      return false;
    }
  }
  return true;
}

function matchesSelector(node, sel) {
  return String(sel || "").split(",").some(part => {
    const chain = part.trim().split(/\s+/).filter(Boolean);
    if (!chain.length) return false;
    if (!matchSimpleSelector(node, chain[chain.length - 1])) return false;
    let cur = node.parentNode;
    for (let i = chain.length - 2; i >= 0; i--) {
      while (cur && !matchSimpleSelector(cur, chain[i])) cur = cur.parentNode;
      if (!cur) return false;
      cur = cur.parentNode;
    }
    return true;
  });
}

function createDoc() {
  const listeners = new Map();
  const body = makeNode("body");
  const docEl = makeNode("html");
  docEl.dataset = { theme: "dark" };
  return {
    documentElement: docEl,
    body,
    hidden: false,
    readyState: "complete",
    activeElement: null,
    createElement: tag => makeNode(tag),
    createElementNS: (_ns, tag) => makeNode(tag),
    createTextNode: text => ({ nodeType: 3, textContent: String(text), remove() {} }),
    getElementById: id => body.querySelector("#" + id),
    querySelector: sel => body.querySelector(sel),
    querySelectorAll: sel => body.querySelectorAll(sel),
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(event) {
      for (const fn of (listeners.get(event.type) || [])) fn(event);
      return !event.defaultPrevented;
    }
  };
}

function makeStorage() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(String(k), String(v)),
    removeItem: k => map.delete(String(k)),
    key: i => [...map.keys()][i] || null,
    get length() { return map.size; }
  };
}

function makeWindow(doc, extra = {}) {
  const listeners = new Map();
  const win = {
    document: doc,
    location: {
      href: "https://papiroia.vercel.app/reels.html",
      pathname: "/reels.html",
      origin: "https://papiroia.vercel.app",
      search: "",
      hash: "",
      assign() {}
    },
    history: { state: null, replaceState() {} },
    localStorage: makeStorage(),
    sessionStorage: makeStorage(),
    CustomEvent: function CustomEvent(type, init) {
      this.type = type;
      this.detail = init?.detail;
      this.cancelable = Boolean(init?.cancelable);
      this.defaultPrevented = false;
      this.preventDefault = () => { this.defaultPrevented = true; };
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(event) {
      for (const fn of (listeners.get(event.type) || [])) fn(event);
      return !event.defaultPrevented;
    },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    AbortController,
    URL,
    URLSearchParams,
    Map,
    Set,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Math,
    Date,
    JSON,
    Promise,
    Error,
    Intl,
    atob: b => Buffer.from(b, "base64").toString("binary"),
    ...extra
  };
  win.window = win;
  win.self = win;
  win.globalThis = win;
  return win;
}

test("Paywall e Checkout: selo 2 MESES GRÁTIS, tag PRO, footerClassName, fallback CHECKOUT_UNCONFIGURED e visitante deslogado", async () => {
  const doc = createDoc();
  const recorded = [];
  const authOpens = [];
  const bottomSheetCalls = [];
  let fetchResponse = { ok: false, status: 503, async json() { return { code: "CHECKOUT_UNCONFIGURED" }; } };
  let sessionObj = { accessToken: "tok-123" };

  const win = makeWindow(doc, {
    fetch: async () => fetchResponse,
    AbortSignal: { timeout: () => undefined },
    mhSync: { getAccessSession: async () => sessionObj },
    mhPapiragramUi: {
      element: (tag, text, className) => makeNode(tag, text, className),
      button: (text, fn) => {
        const b = makeNode("button", text);
        b.addEventListener("click", fn);
        return b;
      },
      dialog: (cls, title) => {
        const rootEl = makeNode("dialog", null, cls);
        rootEl.setAttribute("aria-label", title || "");
        const closeBtn = makeNode("button", "×");
        closeBtn.addEventListener("click", () => rootEl.close());
        return { root: rootEl, close: closeBtn };
      }
    },
    Papiragram: {
      generateClientEventId: () => "11111111-1111-4111-8111-111111111111",
      funnel: { record: async (ev, props) => recorded.push({ ev, props }) },
      auth: { openAuthModal: opts => authOpens.push(opts) }
    }
  });

  vm.runInNewContext(read("core/brand.js"), win);
  vm.runInNewContext(read("core/papiragram-ui-kit.js"), win);
  const origBottomSheet = win.Papiragram.uiKit.bottomSheet;
  win.Papiragram.uiKit = {
    ...win.Papiragram.uiKit,
    bottomSheet(opts) {
      bottomSheetCalls.push(opts);
      return origBottomSheet(opts);
    }
  };
  vm.runInNewContext(read("core/papiragram-checkout.js"), win);
  vm.runInNewContext(read("core/papiragram-paywall.js"), win);

  doc.dispatchEvent(new win.CustomEvent("papiragram:access-blocked", { detail: { trigger: "daily_limit" } }));
  const dlg = doc.querySelector("dialog.pg-paywall");
  assert.ok(dlg);
  assert.equal(dlg.open, true);
  assert.equal(bottomSheetCalls[0].footerClassName, "pg-paywall-footer");
  assert.ok(dlg.querySelector(".pg-paywall-footer"));
  assert.equal(dlg.querySelector(".pg-paywall-pro-tag")?.textContent, "PRO");
  assert.equal(dlg.querySelector(".pg-paywall-plan__badge")?.textContent, "2 MESES GRÁTIS");
  assert.ok(dlg.querySelector(".pg-paywall-plan__head"));
  assert.ok(dlg.querySelector(".pg-paywall-plan__check"));
  assert.ok(dlg.querySelector(".pg-paywall-plan__price"));
  assert.match(dlg.textContent, /Virada de Chave/);
  assert.match(dlg.textContent, /Caderno Cirúrgico ilimitado/);
  assert.equal(/Asaas/i.test(dlg.textContent), false);
  assert.equal(dlg.textContent.includes("—"), false);

  // Seleciona plano mensal -> registra funil
  const radios = dlg.querySelectorAll("input").filter(n => n.name === "pg-pro-cycle");
  assert.equal(radios.length, 2);
  radios[1].click();
  assert.equal(recorded.some(r => r.ev === "paywall_viewed" && r.props.trigger === "daily_limit"), true);
  assert.equal(recorded.some(r => r.ev === "paywall_plan_selected" && r.props.cycle === "monthly"), true);

  // 503 CHECKOUT_UNCONFIGURED -> mensagem amigável neutra (.is-info) sem citar Asaas
  const submit = dlg.querySelector(".pg-paywall-cta");
  submit.click();
  await new Promise(r => setTimeout(r, 20));
  const status = dlg.querySelector(".pg-paywall-status");
  assert.equal(status.classList.contains("is-info"), true);
  assert.match(status.textContent, /liberação|em breve/i);
  assert.equal(/Asaas/i.test(status.textContent), false);

  // Visitante deslogado -> não diz "Sua sessão venceu" e abre cadastro (signup)
  sessionObj = null;
  submit.click();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(/Sua sessão venceu/i.test(status.textContent), false);
  assert.equal(dlg.open, false);
  assert.equal(authOpens.length, 1);
  assert.equal(authOpens[0].initialTab, "signup");
});

test("Auth: aba inicial Criar conta no 1º acesso sem sessão e Entrar acessível", () => {
  const doc = createDoc();
  const win = makeWindow(doc);
  vm.runInNewContext(read("core/brand.js"), win);
  vm.runInNewContext(read("core/papiragram-auth.js"), win);

  const slot = makeNode("div");
  win.Papiragram.auth.renderAuthCard(slot);
  const tabs = slot.querySelectorAll(".pg-auth-tab");
  assert.equal(tabs.length, 2);
  const signupTab = tabs.find(t => t.textContent === "Criar conta");
  const loginTab = tabs.find(t => t.textContent === "Entrar");
  assert.ok(signupTab);
  assert.ok(loginTab);
  assert.equal(signupTab.classList.contains("is-active"), true);
  assert.equal(signupTab.getAttribute("aria-selected"), "true");
  assert.equal(loginTab.classList.contains("is-active"), false);
  assert.ok(slot.querySelector("#pg-auth-signup-email"));

  loginTab.click();
  assert.equal(loginTab.classList.contains("is-active"), true);
  assert.ok(slot.querySelector("#pg-auth-login-email"));
});

test("Gating consistente com enforce_freemium = true e false em feed.js, saved.js, exam-setup.js, unbeaten.js e shell.js", async () => {
  // 1. feed.js (Stories, openFilterModal, errors, explore, openSavedMode)
  const docFeed = createDoc();
  const winFeed = makeWindow(docFeed, { Papiragram: {} });
  vm.runInNewContext(read("core/papiragram-ui-kit.js"), winFeed);
  vm.runInNewContext(read("core/papiragram-proficiency.js"), winFeed);
  vm.runInNewContext(read("core/papiragram-feed-engine.js"), winFeed);
  vm.runInNewContext(read("core/papiragram-feed.js"), winFeed);

  let currentProfile = { user_id: "u1", is_pro: false, access: { freemium: true, onboarding_completed: true } };
  const blockedCalls = [];
  const feedState = {
    feedSource: "for_you",
    planLoaded: true,
    onboarding: false,
    pending: [],
    current: null,
    focus: null,
    page: { mode: "browse", disciplineId: null, nodeId: null, disciplineIds: [], nodeIds: [], difficultyTier: null, bancas: [], limit: 20, offset: 0 },
    exhausted: false,
    skippedIds: new Set(),
    outcomes: new Map(),
    sequenceSteps: [],
    reinforcedSteps: new Set(),
    summaries: [],
    batch: { cards: 0, correct: 0, questions: 0, xp: 0, maxCombo: 0 }
  };
  const storiesBar = makeNode("div");
  const filterBackdrop = makeNode("div");
  filterBackdrop.hidden = true;
  const filterBody = makeNode("div");
  const filterFooter = makeNode("div");

  const feedCtrl = winFeed.Papiragram.feed.createOfficialFeed({
    api: {
      getCatalogPolicy: async () => ({ objective_questions_only: true, factory_v2_catalog_only: false }),
      getExploreFeed: async () => ({ success: true, cards: [], pagination: { has_more: false } }),
      listTaxonomyTree: async () => [],
      getActiveStudyNodes: async () => []
    },
    study: {
      topics: () => [{ node_id: "n-1", discipline_id: "d-1", name: "Atos" }],
      allTopics: () => [{ node_id: "n-1", discipline_id: "d-1", name: "Atos" }],
      allNodes: () => [{ id: "d-1", name: "Administrativo", slug: "direito-administrativo", level: 1, is_active: true }],
      node: id => id === "d-1" ? { id: "d-1", name: "Administrativo", slug: "direito-administrativo" } : null
    },
    state: feedState,
    onbMod: {},
    network: "erro",
    failure: e => new Error(e?.error || "erro"),
    dom: {
      app: makeNode("div"), stage: makeNode("div"), deck: makeNode("div"),
      controls: makeNode("div"), storiesBar,
      filterBackdrop, filterBody, filterFooter, filterCloseBtn: makeNode("button"),
      searchBackdrop: makeNode("div"), searchInput: makeNode("input"),
      searchClear: makeNode("button"), searchSuggestions: makeNode("div"),
      searchBody: makeNode("div"), searchCloseBtn: makeNode("button")
    },
    getProfile: () => currentProfile,
    isBusy: () => false,
    setBusy: () => {},
    isAnimating: () => false,
    showStatus: () => {},
    showCombo: () => {},
    showToast: () => {},
    updateHUD: () => {},
    panel: () => {},
    block: (code, res) => blockedCalls.push({ code, res }),
    openNotebook: () => {},
    closeNotebook: () => {},
    openExam: () => {},
    closeExam: () => {},
    showCurrentCard: () => {}
  });

  // Com freemium = true, !is_pro: Stories, openFilterModal, errors, explore filtrado e openSavedMode bloqueiam
  feedCtrl.renderStories();
  const discStory = storiesBar.children.find(b => b.dataset.storyKey === "d-1");
  discStory.click();
  feedCtrl.openFilterModal();
  await feedCtrl.loadFeed("errors");
  feedCtrl.openSavedMode();
  feedState.page.disciplineIds = ["d-1"];
  await feedCtrl.loadFeed("explore");
  assert.equal(blockedCalls.length, 5);
  assert.equal(blockedCalls.every(c => c.code === "PRO_REQUIRED"), true);

  // Com freemium = false, !is_pro: nenhum deles deve bloquear com PRO_REQUIRED
  blockedCalls.length = 0;
  currentProfile = { user_id: "u1", is_pro: false, access: { freemium: false, onboarding_completed: true } };
  feedState.page.disciplineIds = [];
  feedCtrl.renderStories();
  storiesBar.children.find(b => b.dataset.storyKey === "d-1").click();
  await feedCtrl.loadFeed("errors");
  feedCtrl.openSavedMode();
  feedState.page.disciplineIds = ["d-1"];
  await feedCtrl.loadFeed("explore");
  assert.equal(blockedCalls.length, 0);

  // 2. saved.js: badge Pro só aparece quando freemium && !is_pro
  const docSaved = createDoc();
  const winSaved = makeWindow(docSaved);
  vm.runInNewContext(read("core/papiragram-ui-kit.js"), winSaved);
  vm.runInNewContext(read("core/papiragram-saved.js"), winSaved);
  const savedHost = makeNode("section");
  const savedCtrl = winSaved.Papiragram.saved.create({
    host: savedHost,
    api: {
      listSavedCards: async () => [{ card_id: "c-1" }],
      getSavedCard: async id => ({ id, card_type: "question", status: "aprovado", content_payload: { enunciado: "Q1", alternativas: [{ id: "A", texto: "Certo" }] } })
    },
    ui: winSaved.Papiragram.uiKit,
    getProfile: () => currentProfile
  });
  currentProfile = { user_id: "u1", is_pro: false, access: { freemium: true, saved_count: 1 } };
  savedCtrl.open(currentProfile);
  await new Promise(r => setTimeout(r, 15));
  assert.ok(savedHost.querySelector(".pg-saved-review-wrap .pg-profile-pro-tag"));

  currentProfile = { user_id: "u1", is_pro: false, access: { freemium: false, saved_count: 1 } };
  savedCtrl.open(currentProfile);
  await new Promise(r => setTimeout(r, 15));
  assert.equal(savedHost.querySelector(".pg-saved-review-wrap .pg-profile-pro-tag"), null);

  // 3. exam-setup.js: botão Iniciar simulado indica Pro apenas quando freemium && !is_pro
  const docExam = createDoc();
  const winExam = makeWindow(docExam);
  vm.runInNewContext(read("core/papiragram-ui-kit.js"), winExam);
  vm.runInNewContext(read("core/papiragram-exam-engine.js"), winExam);
  vm.runInNewContext(read("core/papiragram-exam-setup.js"), winExam);
  const examHost = makeNode("div");
  const setupMod = winExam.Papiragram.examSetup.buildSetupModule({
    ui: winExam.Papiragram.uiKit,
    uiKit: winExam.Papiragram.uiKit,
    api: { countMockExamCandidates: async () => ({ success: true, total: 10 }) },
    charts: { percent: v => v + "%" },
    engine: winExam.Papiragram.examEngine,
    getProfile: () => currentProfile,
    onStart: () => {}
  });
  currentProfile = { user_id: "u1", is_pro: false, access: { freemium: true } };
  setupMod.render({ host: examHost, config: setupMod.createDefaultConfig(), catalog: { disciplines: [], topicMap: new Map() }, savedState: null, history: [], starting: false, embedded: true });
  await new Promise(r => setTimeout(r, 80));
  assert.equal(examHost.querySelector(".pg-exam-start-box .pg-nf-apply .pg-profile-pro-tag")?.textContent, "Pro");

  currentProfile = { user_id: "u1", is_pro: false, access: { freemium: false } };
  setupMod.render({ host: examHost, config: setupMod.createDefaultConfig(), catalog: { disciplines: [], topicMap: new Map() }, savedState: null, history: [], starting: false, embedded: true });
  await new Promise(r => setTimeout(r, 80));
  assert.equal(examHost.querySelector(".pg-exam-start-box .pg-nf-apply .pg-profile-pro-tag"), null);

  // 4. unbeaten.js: fim por daily_limit oferece CTA direto para Paywall ("daily_limit")
  const docUnb = createDoc();
  const winUnb = makeWindow(docUnb);
  vm.runInNewContext(read("core/papiragram-ui-kit.js"), winUnb);
  vm.runInNewContext(read("core/papiragram-unbeaten.js"), winUnb);
  const unbHost = makeNode("section");
  const unbPaywalls = [];
  const unbeaten = winUnb.Papiragram.unbeaten.create({
    host: unbHost,
    api: {
      getUnbeatenRecords: async () => ({ success: true, records: [], general_best_streak: 0 }),
      startUnbeatenRun: async () => ({
        success: true, session_id: "s-1", current_streak: 0, best_streak: 0, general_best_streak: 0,
        card: { id: "q-1", enunciado: "Enunciado", alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }] }
      }),
      submitUnbeatenAnswer: async () => ({
        success: false, ended_reason: "daily_limit", current_streak: 0, best_streak: 0, general_best_streak: 0
      })
    },
    ui: winUnb.Papiragram.uiKit,
    richText: (el, txt) => { el.textContent = txt; },
    getProfile: () => ({ user_id: "u1", is_pro: false, access: { freemium: true } }),
    getDisciplines: () => [],
    onPaywall: trigger => unbPaywalls.push(trigger)
  });
  await unbeaten.open({ autoStart: true });
  unbHost.querySelector(".ig-opt").click();
  await new Promise(r => setTimeout(r, 15));
  const paywallCta = unbHost.querySelector(".pg-unbeaten-end-actions .pg-btn--primary");
  assert.equal(paywallCta?.textContent, "Liberar Papiragram Pro");
  paywallCta.click();
  assert.deepEqual(unbPaywalls, ["daily_limit"]);

  // 5. shell.js: não chama getFocusCatalogCounts quando isFreeGate = true, exibe "Grátis" e selo Pro no Simulado
  const docShell = createDoc();
  const frame = makeNode("div");
  frame.className = "pg-official-frame";
  const stage = makeNode("main");
  stage.id = "pg-official-stage";
  const simView = makeNode("section");
  simView.id = "pg-sim-view";
  simView.hidden = true;
  const simHub = makeNode("div");
  simHub.id = "pg-sim-hub";
  simView.append(simHub);
  const officialApp = makeNode("div");
  officialApp.id = "papiragram-official";
  frame.append(stage, simView);
  officialApp.append(frame);
  docShell.body.append(officialApp);

  let focusCountCalls = 0;
  let shellProfile = { user_id: "u1", is_pro: false, access: { freemium: true } };
  const shellPaywalls = [];
  const winShell = makeWindow(docShell, {
    Papiragram: {
      brand: { BRAND_NAME: "Papiragram", BRAND_SLOGAN: "Dopamina que aprova." },
      __shellBridge: {
        getProfile: () => shellProfile,
        getState: () => ({ feedSource: "for_you" }),
        getApi: () => ({ getFocusCatalogCounts: async () => { focusCountCalls++; return { success: true, counts: [] }; } }),
        ensureCatalog: async () => ({ disciplines: [], topicsByDiscipline: new Map(), leafTopics: [], nodeMap: new Map() }),
        openPaywall: trigger => shellPaywalls.push(trigger),
        openErrors: () => {},
        openExam: () => {},
        getUnbeatenBest: () => 0,
        isUnbeatenRecordsLoaded: () => true
      }
    }
  });
  vm.runInNewContext(read("core/papiragram-ui-kit.js"), winShell);
  vm.runInNewContext(read("core/papiragram-shell.js"), winShell);
  winShell.Papiragram.shell.navigate("treinar");
  await new Promise(r => setTimeout(r, 15));
  assert.equal(focusCountCalls, 0, "isFreeGate=true não deve chamar get_focus_catalog_counts à toa");
  const cadernosText = docShell.body.querySelector(".pg-train-cadernos-list").textContent;
  assert.match(cadernosText, /Caderno de Erros/);
  assert.match(cadernosText, /Pro/);

  winShell.Papiragram.shell.navigate("perfil");
  const profileText = docShell.body.querySelector(".pg-profile-view").textContent;
  assert.match(profileText, /Grátis/);
  assert.equal(profileText.includes("Gratuito"), false);

  winShell.Papiragram.shell.navigate("simulado");
  const simLinkBtn = simHub.querySelector(".pg-sim-link-btn");
  assert.ok(simLinkBtn);
  assert.equal(simLinkBtn.getAttribute("aria-label"), "Simulado por link (Pro)");
  assert.equal(simLinkBtn.querySelector(".pg-profile-pro-tag")?.textContent, "Pro");

  shellProfile = { user_id: "u1", is_pro: false, access: { freemium: false } };
  winShell.Papiragram.shell.sync();
  assert.equal(simLinkBtn.getAttribute("aria-label"), "Simulado por link");
  assert.equal(simLinkBtn.querySelector(".pg-profile-pro-tag"), null);
});

test("Higiene editorial e marca: zero Asaas, zero travessões e zero ✓/ALL CAPS proibidos", async () => {
  for (const rel of ["core/papiragram-paywall.js", "core/papiragram-checkout.js"]) {
    const src = read(rel);
    assert.equal(/\bAsaas\b/.test(src), false, rel + " não deve expor 'Asaas' na interface");
    assert.equal(src.includes("—"), false, rel + " não deve conter travessão");
  }
  assert.equal(read("core/brand.js").includes("—"), false);
  assert.equal(read("api/desafio.js").includes("—"), false);
  assert.equal(read("reels.html").includes("—"), false);
  assert.match(read("ligas.html"), /design-system\/icons\/lucide\.min\.js/);

  const cardsSrc = read("core/papiragram-cards.js");
  const leaguesSrc = read("core/papiragram-leagues.js");
  assert.equal(cardsSrc.includes("✓"), false);
  assert.equal(leaguesSrc.includes("✓"), false);
  assert.equal(/ZONA DE |AO VIVO|ABRE SEXTA/.test(leaguesSrc), false);

  // Verifica api/desafio.js com crawler sem travessão
  const handler = require("../api/desafio.js");
  let statusCode = 0;
  let html = "";
  const req = {
    url: "/desafio/direito-12345678",
    headers: { "user-agent": "WhatsApp/2.23", host: "papiragram.vercel.app", "x-forwarded-proto": "https" },
    query: {}
  };
  const res = {
    setHeader() {},
    end(body) { html = String(body || ""); },
    set statusCode(v) { statusCode = v; },
    get statusCode() { return statusCode; }
  };
  const origFetch = global.fetch;
  global.fetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return { id: "12345678-1111-4111-8111-111111111111", discipline_name: "Direito Penal", content_payload: { enunciado: "Questão teste." } };
    }
  });
  try {
    await handler(req, res);
  } finally {
    global.fetch = origFetch;
  }
  assert.equal(statusCode, 200);
  assert.equal(html.includes("—"), false);
  assert.match(html, /Responda agora/);
});

test("official.js: dropdown explore corrigido, block(OUT_OF_LIVES/PRO_REQUIRED) sem cadeado atrás e installPapiragram com pg-paywall-footer", async () => {
  const src = read("core/papiragram-official.js");
  assert.match(src, /if \(source === "explore" && profile\?\.access\?\.freemium && !profile\?\.is_pro\)/);
  assert.match(src, /OUT_OF_LIVES:\s*"Você atingiu o limite diário"/);
  assert.match(src, /if \(code === "DAILY_LIMIT_REACHED" \|\| code === "OUT_OF_LIVES"\) return openPaywall\("daily_limit"\);/);
  assert.match(src, /if \(code === "PRO_REQUIRED"\) return openPaywall\(result\.trigger \|\| "filter"\);/);
  assert.match(src, /footerClassName:\s*"pg-paywall-footer"/);
  assert.match(src, /function renderAuthGate\(initialTab = "signup"\)/);
});
