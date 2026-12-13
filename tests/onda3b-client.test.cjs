const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { webcrypto } = require("node:crypto");

const root = join(__dirname, "..");
const read = rel => readFileSync(join(root, rel), "utf8");

function makeNode(tag, text = null, className = "") {
  const attrs = new Map();
  const classes = new Set(String(className || "").split(/\s+/).filter(Boolean));
  const listeners = new Map();
  const node = {
    tagName: String(tag || "div").toUpperCase(),
    textContent: text == null ? "" : String(text),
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
    dataset: {},
    style: {},
    hidden: false,
    disabled: false,
    value: "",
    parentNode: null,
    get isConnected() { return this.tagName === "BODY" || Boolean(this.parentNode?.isConnected); },
    open: false,
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    removeAttribute(k) { attrs.delete(k); },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of (listeners.get(type) || [])) fn({ target: node, currentTarget: node, stopPropagation: () => {}, preventDefault: () => {}, ...event });
    },
    click() {
      if (!node.disabled) node.dispatch("click");
    },
    append(...items) {
      for (const item of items) {
        if (item == null) continue;
        if (typeof item === "object") {
          item.remove();
          item.parentNode = node;
        }
        this.children.push(item);
      }
    },
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx !== -1) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    },
    replaceChildren(...items) {
      for (const c of [...this.children]) if (c && typeof c === "object") c.remove();
      this.append(...items);
    },
    focus() {},
    showModal() { node.open = true; },
    close() { node.open = false; node.dispatch("close"); },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const results = [];
      const clsMatch = sel.match(/^\.([a-z0-9_-]+)$/i);
      const tagMatch = /^[a-z]+$/i.test(sel) ? sel.toUpperCase() : "";
      const walk = n => {
        for (const c of (n.children || [])) {
          if (typeof c !== "object") continue;
          if ((clsMatch && c.classList?.contains(clsMatch[1])) || c.tagName === tagMatch) results.push(c);
          walk(c);
        }
      };
      walk(node);
      return results;
    }
  };
  return node;
}

function collectNodes(node, out = []) {
  if (!node || typeof node !== "object") return out;
  out.push(node);
  for (const c of (node.children || [])) collectNodes(c, out);
  return out;
}

function textOf(node) {
  return collectNodes(node).map(n => n.textContent || "").join("");
}

function makeMemoryStorage() {
  const store = new Map();
  return {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(String(k), String(v)); },
    removeItem: k => { store.delete(String(k)); },
    keys: () => [...store.keys()],
    get length() { return store.size; },
    key: index => [...store.keys()][index] ?? null
  };
}

function makeWindow() {
  const docListeners = new Map();
  const win = {
    location: { href: "https://papiroia.vercel.app/reels.html", pathname: "/reels.html", origin: "https://papiroia.vercel.app" },
    localStorage: makeMemoryStorage(),
    crypto: webcrypto,
    CustomEvent: function CustomEvent(type, init = {}) { this.type = type; this.detail = init.detail; },
    document: {
      hidden: false,
      body: makeNode("body"),
      createElement: tag => {
        const node = makeNode(tag);
        if (tag === "dialog") node.isConnected = false;
        return node;
      },
      createElementNS: (_ns, tag) => makeNode(tag),
      createTextNode: txt => makeNode("#text", txt),
      addEventListener(type, fn) {
        if (!docListeners.has(type)) docListeners.set(type, []);
        docListeners.get(type).push(fn);
      },
      dispatchEvent(ev) {
        for (const fn of (docListeners.get(ev.type) || [])) fn(ev);
      }
    },
    dispatchEvent() {},
    addEventListener() {},
    performance: { now: () => Date.now() },
    setTimeout,
    clearTimeout,
    setInterval() { return 1; },
    clearInterval() {},
    AbortController,
    Papiragram: {},
    navigator: { clipboard: { writeText: async () => {} } }
  };
  win.window = win;
  win.self = win;
  Object.assign(win, { Map, Set, Array, Object, Number, String, Boolean, Math, Date, JSON, Promise, Error, URL, URLSearchParams });
  return vm.createContext(win);
}

const uiHelpers = {
  element: (tag, text, cls) => makeNode(tag, text, cls),
  button: (text, onClick, primary = false) => {
    const b = makeNode("button", text, primary ? "ig-btn is-primary" : "ig-btn");
    if (onClick) b.addEventListener("click", onClick);
    return b;
  },
  textBlock: txt => makeNode("p", txt),
  number: n => String(n ?? 0)
};

test("Onda 3B · Cliente: Shared Mock Exam (persistência, fluxo visitante bloqueado -> desbloqueio Pro)", async () => {
  const win = makeWindow();
  vm.runInContext(read("core/papiragram-ui-kit.js"), win);
  win.Papiragram.uiKit = {
    ...win.Papiragram.uiKit,
    formatTime: ms => `${Math.floor((ms || 0) / 1000)}s`
  };
  const sharedStoryCalls = [];
  win.Papiragram.storyTemplates = {
    extractExam: report => report,
    openExamPreview: (card, cb) => sharedStoryCalls.push({ card, cb })
  };

  vm.runInContext(read("core/papiragram-exam-engine.js"), win);
  vm.runInContext(read("core/papiragram-exam-setup.js"), win);
  vm.runInContext(read("core/papiragram-exam-report.js"), win);
  vm.runInContext(read("core/papiragram-exam-shared.js"), win);
  vm.runInContext(read("core/papiragram-exam-run-view.js"), win);
  vm.runInContext(read("core/papiragram-exam.js"), win);

  const shared = win.Papiragram.examShared;
  assert.ok(shared);
  assert.equal(shared.SHARED_RUN_PREFIX.startsWith("mh-estudos-"), true);
  assert.equal(shared.SHARED_PENDING_PREFIX.startsWith("mh-estudos-"), true);
  for (const value of [" Ab12Cd34 ", "/reels.html?simulado=Ab12Cd34", "https://papiroia.vercel.app/reels.html?tab=simulado&simulado=AB12CD34#nota"]) {
    assert.equal(shared.parseSharedToken(value), "ab12cd34");
  }
  for (const value of ["abc", "nao e um codigo 123456", "https://papiroia.vercel.app/ab12cd34", "?simulado=ab12cd34&simulado=acb12345", "javascript:?simulado=ab12cd34"]) {
    assert.equal(shared.parseSharedToken(value), "");
  }

  const host = makeNode("section");
  const paywallTriggers = [];
  let isPro = false;
  let publicReads = 0;
  const submittedAttempts = [];

  const publicExam = {
    success: true,
    token: "ab12cd34",
    title: "Desafio FGV",
    criterion: "standard",
    scoring_rule: "standard",
    timer_mode: "free",
    timer_seconds: 0,
    question_count: 5,
    questions: [1, 2, 3, 4, 5].map(n => ({
      card_id: `q-${n}`,
      discipline: "Direito",
      topic: "Atos",
      banca: "FGV",
      cognitive_tier: "N2",
      enunciado: `Questão compartilhada ${n}`,
      alternativas: [{ id: "A", texto: "Alpha" }, { id: "B", texto: "Beta" }]
    }))
  };

  const fullReport = {
    title: "Desafio FGV",
    criterion: "standard",
    scoring_rule: "standard",
    total: 5,
    question_count: 5,
    correct: 5,
    incorrect: 0,
    blank: 0,
    score_raw: 5,
    score_net: 5,
    utilization_pct: 100,
    elapsed_ms: 42000,
    lost_time_radar: [{ question_number: 1, discipline: "Direito", topic: "Atos", tempo_ms: 15000, is_correct: true }],
    comparison: {
      creator_name: "Ana Pro",
      has_creator_benchmark: true,
      creator_score_net: 4,
      creator_utilization_pct: 80,
      creator_elapsed_ms: 50000,
      score_diff: 1,
      elapsed_diff_ms: -8000
    },
    questions: publicExam.questions.map((q, idx) => ({
      ...q,
      question_number: idx + 1,
      selected_option: "A",
      gabarito: "A",
      is_correct: true,
      tempo_ms: 8000,
      comentario: "Comentário detalhado"
    }))
  };

  const api = {
    async createSharedMockExam(payload) {
      return { success: true, token: "xy98zt76", question_count: payload.quantity };
    },
    async getSharedMockExam(token) {
      publicReads++;
      assert.equal(token, "ab12cd34");
      return publicExam;
    },
    async submitSharedMockExam(token, payload) {
      submittedAttempts.push(payload.attemptId);
      assert.equal(token, "ab12cd34");
      if (!isPro) {
        return {
          success: false,
          code: "PRO_REQUIRED",
          trigger: "shared_mock_exam_result",
          locked_preview: {
            token,
            title: "Desafio FGV",
            creator_name: "Ana Pro",
            question_count: 5,
            answered: Object.keys(payload.responses || {}).length,
            blank: 5 - Object.keys(payload.responses || {}).length,
            elapsed_ms: 30000,
            has_creator_benchmark: true
          }
        };
      }
      return { success: true, report: fullReport };
    }
  };

  // Testa helper publishAndCopyLink com prefixo mh-estudos
  const copiedUrls = [];
  win.navigator.clipboard.writeText = async u => { copiedUrls.push(u); };
  let lastStatus = "";
  const pubResult = await shared.publishAndCopyLink(api, { quantity: 5 }, {
    onPaywall: trigger => paywallTriggers.push(trigger),
    setStatus: s => { lastStatus = s; }
  });
  assert.equal(pubResult.success, true);
  assert.equal(pubResult.token, "xy98zt76");
  assert.equal(pubResult.shareUrl, "https://papiroia.vercel.app/reels.html?simulado=xy98zt76");
  assert.equal(copiedUrls[0], "https://papiroia.vercel.app/reels.html?simulado=xy98zt76");
  assert.equal(lastStatus, "Link copiado.");
  win.navigator.share = async () => {};
  await shared.publishAndCopyLink(api, { quantity: 5 }, { setStatus: value => { lastStatus = value; } });
  assert.equal(lastStatus, "Compartilhado.");
  win.navigator.share = async () => { throw Object.assign(new Error(), { name: "AbortError" }); };
  await shared.publishAndCopyLink(api, { quantity: 5 }, { setStatus: value => { lastStatus = value; } });
  assert.match(lastStatus, /cancelado/);
  assert.equal(copiedUrls.length, 1);

  const openedDialogs = [];
  // Abre fluxo compartilhado anônimo
  const ctrl = win.Papiragram.exam.create({
    host,
    api,
    analytics: {},
    charts: { renderExamBadge: () => makeNode("span"), percent: v => `${Number(v || 0)}%` },
    ui: uiHelpers,
    dialog: (cls, title) => {
      const rootNode = makeNode("dialog", null, cls);
      const closeBtn = makeNode("button", "×");
      openedDialogs.push(rootNode);
      return { root: rootNode, close: closeBtn };
    },
    richText: (el, txt) => el.append(makeNode("span", txt)),
    getProfile: () => (isPro ? { user_id: "u-pro", is_pro: true } : null),
    getDisciplines: () => [{ id: "d1", name: "Direito" }],
    onClose: () => ctrl.close(),
    onOpenErrors: () => {},
    onPaywall: trigger => paywallTriggers.push(trigger),
    onOpenAuth: () => {}
  });

  await ctrl.openShared("ab12cd34");
  const examScreenText = textOf(host);
  assert.equal(examScreenText.includes("Atos"), false, "Assunto não deve aparecer na tela da questão do simulado");
  assert.equal(examScreenText.includes("Direito"), false, "Disciplina não deve aparecer na tela da questão do simulado");
  const optA = collectNodes(host).find(n => n.tagName === "BUTTON" && textOf(n).includes("Alpha"));
  assert.ok(optA, "Sem optA; host=" + textOf(host));
  optA.click();
  const attemptId = shared.loadSharedRun(win.localStorage, "ab12cd34").exam.attemptId;
  collectNodes(host).find(n => n.tagName === "BUTTON" && textOf(n) === "Sair").click();
  await ctrl.openShared("ab12cd34");
  assert.equal(publicReads, 1);
  assert.equal(shared.listSharedDrafts(win.localStorage)[0].answered, 1);
  assert.equal(shared.loadSharedRun(win.localStorage, "ab12cd34").exam.attemptId, attemptId);

  // Verifica que salvou localmente com prefixo mh-estudos-
  assert.ok(win.localStorage.keys().some(k => k.startsWith(shared.SHARED_RUN_PREFIX)));

  const submitBtn = collectNodes(host).find(n => n.tagName === "BUTTON" && textOf(n) === "Entregar");
  assert.ok(submitBtn);
  submitBtn.click();

  // Confirma entrega no modal -> bate PRO_REQUIRED e dispara Paywall + salva pendência
  assert.equal(openedDialogs.length, 1);
  const confirmSubmitBtn = collectNodes(openedDialogs[0]).find(n => n.tagName === "BUTTON" && textOf(n) === "Entregar simulado");
  assert.ok(confirmSubmitBtn);
  confirmSubmitBtn.click();
  await new Promise(resolve => setTimeout(resolve, 10));

  assert.equal(paywallTriggers.includes("shared_mock_exam_result"), true);
  assert.ok(shared.loadPendingSubmission(win.localStorage, "ab12cd34"));
  assert.equal(shared.listSharedDrafts(win.localStorage)[0].pending, true);
  assert.ok(collectNodes(host).some(n => textOf(n).includes("Nota, comparação e gabarito bloqueados")));
  const unlockBtn = collectNodes(host).find(n => n.tagName === "BUTTON" && textOf(n).includes("Desbloquear minha nota e gabarito"));
  assert.ok(unlockBtn);
  unlockBtn.click();
  assert.equal(paywallTriggers.filter(t => t === "shared_mock_exam_result").length, 2);

  // Vira Pro e dispara evento de desbloqueio -> carrega relatório + comparação e limpa pendência
  isPro = true;
  win.document.dispatchEvent(new win.CustomEvent("papiragram:pro-activated"));
  await new Promise(resolve => setTimeout(resolve, 10));

  const allText = collectNodes(host).map(n => textOf(n)).join("\n");
  assert.ok(allText.includes("Comparação com Ana Pro"), "Deveria exibir comparação após desbloqueio Pro: " + allText);
  assert.deepEqual(submittedAttempts, [attemptId, attemptId]);
  assert.equal(shared.loadPendingSubmission(win.localStorage, "ab12cd34"), null);
});

test("Onda 3B · Cliente: Sequência Invicta (sheet Filtrar, fim no 1º erro, Story, filtros e nova corrida)", async () => {
  const win = makeWindow();
  vm.runInContext(read("core/papiragram-ui-kit.js"), win);
  const storyPreviews = [];
  win.Papiragram.storyTemplates = {
    openUnbeatenPreview: (payload, summary, trigger, onStatus) => storyPreviews.push({ payload, summary, trigger, onStatus })
  };

  vm.runInContext(read("core/papiragram-unbeaten.js"), win);
  const host = makeNode("section");
  const paywallCalls = [];
  const screenHistory = [];
  const startedPayloads = [];
  let answerStep = 0;

  const api = {
    async getUnbeatenRecords() {
      return {
        success: true,
        general_best_streak: 3,
        records: [
          { scope_key: "ALL", discipline_id: null, best_streak: 3, last_streak: 2, total_runs: 5 },
          { scope_key: "d-1", discipline_id: "d-1", best_streak: 2, last_streak: 1, total_runs: 2 }
        ]
      };
    },
    async startUnbeatenRun({ disciplineId, banca } = {}) {
      startedPayloads.push({ disciplineId, banca });
      return {
        success: true,
        session_id: "sess-1",
        scope_key: disciplineId || "ALL",
        discipline_id: disciplineId || null,
        banca: banca || null,
        current_streak: 0,
        best_streak: 3,
        general_best_streak: 3,
        daily_remaining: 15,
        card: {
          id: "c-1",
          discipline: "Direito Penal",
          topic: "Tipicidade",
          banca: "FGV",
          enunciado: "Primeira questão da sequência invicta.",
          alternativas: [{ id: "A", texto: "Certa" }, { id: "B", texto: "Errada" }]
        }
      };
    },
    async submitUnbeatenAnswer({ cardId, selectedOption } = {}) {
      answerStep++;
      if (answerStep === 1) {
        assert.equal(cardId, "c-1");
        assert.equal(selectedOption, "A");
        return {
          success: true,
          is_correct: true,
          ended: false,
          current_streak: 1,
          best_streak: 3,
          general_best_streak: 3,
          daily_remaining: 14,
          feedback: { gabarito: "A", comentario: "Mandou bem na tipicidade." },
          next_card: {
            id: "c-2",
            discipline: "Direito Penal",
            topic: "Culpabilidade",
            banca: "FGV",
            enunciado: "Segunda questão invicta.",
            alternativas: [{ id: "A", texto: "Correta" }, { id: "B", texto: "Incorreta" }]
          }
        };
      }
      if (answerStep === 2) {
        return {
          success: true,
          is_correct: false,
          ended: true,
          ended_reason: "wrong_answer",
          current_streak: 1,
          best_streak: 3,
          general_best_streak: 3,
          daily_remaining: 13,
          feedback: { gabarito: "A", comentario: "A alternativa A era a correta." },
          next_card: null
        };
      }
      return { success: false, code: "DAILY_LIMIT_REACHED" };
    },
    async abortUnbeatenRun() {
      return { success: true };
    }
  };

  const unbeaten = win.Papiragram.unbeaten.create({
    host,
    api,
    ui: uiHelpers,
    richText: (el, txt) => el.append(makeNode("span", txt)),
    getProfile: () => ({ user_id: "u1", display_name: "Ana", is_pro: false }),
    getDisciplines: () => [{ id: "d-1", name: "Direito Penal" }],
    onScreenChange: screen => screenHistory.push(screen),
    onPaywall: t => paywallCalls.push(t)
  });

  // Abre o sheet Filtrar sem iniciar a corrida.
  unbeaten.open();
  await new Promise(resolve => setTimeout(resolve, 10));
  const sheet = win.document.body.querySelector(".pg-unbeaten-filter-sheet");
  assert.ok(sheet);
  const sheetText = textOf(sheet);
  assert.equal((sheetText.match(/Recorde geral/g) || []).length, 1);
  assert.match(sheetText, /Última corrida/);
  assert.match(sheetText, /Total de corridas/);
  assert.ok(collectNodes(sheet).find(n => n.tagName === "BUTTON" && textOf(n) === "Compartilhar recorde"));

  const select = collectNodes(sheet).find(n => n.tagName === "SELECT");
  assert.ok(select);
  select.value = "d-1";
  select.dispatch("change");
  assert.match(textOf(sheet), /Recorde na matéria/);
  const fgvChip = collectNodes(sheet).find(n => n.tagName === "BUTTON" && textOf(n) === "FGV");
  assert.ok(fgvChip);
  fgvChip.click();

  const startFromSheet = collectNodes(sheet).find(n => n.tagName === "BUTTON" && textOf(n) === "Iniciar Sequência Invicta");
  assert.ok(startFromSheet);
  startFromSheet.click();
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.deepEqual(startedPayloads.at(-1), { disciplineId: "d-1", banca: "FGV" });

  const unbeatenScreenText = textOf(host);
  assert.equal(unbeatenScreenText.includes("Tipicidade"), false, "Assunto não deve aparecer na tela da questão da Sequência Invicta");
  assert.equal(unbeatenScreenText.includes("Direito Penal"), false, "Disciplina não deve aparecer na tela da questão da Sequência Invicta");
  const btns1 = collectNodes(host).filter(n => n.tagName === "BUTTON");
  const chooseA = btns1.find(b => textOf(b).includes("Certa"));
  assert.ok(chooseA, "Sem chooseA; host=" + textOf(host));
  chooseA.click();
  await new Promise(resolve => setTimeout(resolve, 10));

  // Feedback revelado item a item e botão Próxima questão
  let textNow = collectNodes(host).map(n => textOf(n)).join("\n");
  assert.ok(textNow.includes("Mandou bem na tipicidade."), "TEXTNOW=" + textNow);
  const nextBtn = collectNodes(host).find(n => n.tagName === "BUTTON" && textOf(n) === "Próxima questão");
  assert.ok(nextBtn);
  nextBtn.click();

  // Erra a 2ª questão -> encerra imediatamente
  const chooseB = collectNodes(host).find(n => n.tagName === "BUTTON" && textOf(n).includes("Incorreta"));
  assert.ok(chooseB);
  chooseB.click();
  await new Promise(resolve => setTimeout(resolve, 10));

  textNow = collectNodes(host).map(n => textOf(n)).join("\n");
  assert.ok(textNow.includes("A corrida terminou com um erro"));
  assert.ok(textNow.includes("Você marcou") && textNow.includes("Incorreta") && textNow.includes("Correta"));

  const shareStoryBtn = collectNodes(host).find(n => n.tagName === "BUTTON" && textOf(n) === "Compartilhar");
  assert.ok(shareStoryBtn);
  shareStoryBtn.click();
  assert.equal(storyPreviews.length, 1);
  assert.equal(storyPreviews[0].payload.bestStreak, 3);
  assert.equal(storyPreviews[0].summary.display_name, "Ana");
  assert.equal(storyPreviews[0].trigger, shareStoryBtn);
  assert.equal(typeof storyPreviews[0].onStatus, "function");

  // Jogar de novo mantém o mesmo recorte da corrida recém-encerrada
  const replayBtn = collectNodes(host).find(n => n.tagName === "BUTTON" && textOf(n) === "Jogar de novo");
  assert.ok(replayBtn);
  replayBtn.click();
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.deepEqual(startedPayloads.at(-1), { disciplineId: "d-1", banca: "FGV" });

  // Sair (< 2 acertos) volta para idle sem modal extra
  const exitBtn = collectNodes(host).find(n => n.tagName === "BUTTON" && textOf(n) === "Sair");
  assert.ok(exitBtn);
  exitBtn.click();
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(screenHistory.at(-1), "idle");

  // Caso crítico: Jogar agora depois de corrida filtrada inicia sem filtro (disc: null, banca: null)
  unbeaten.open({ disciplineId: null, banca: null, autoStart: true });
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.deepEqual(startedPayloads.at(-1), { disciplineId: null, banca: null });

  // Simula limite diário na abertura
  let resetFilters;
  api.startUnbeatenRun = async filters => {
    resetFilters = filters;
    return { success: false, code: "DAILY_LIMIT_REACHED" };
  };
  unbeaten.open({ autoStart: true });
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(paywallCalls.includes("daily_limit"), true);
  assert.equal(resetFilters.disciplineId, null);
  assert.equal(resetFilters.banca, null);
});

test("Sequência Invicta confirma a saída após dois acertos e limpa os dois filtros no sheet Filtrar", async () => {
  const win = makeWindow();
  vm.runInContext(read("core/papiragram-ui-kit.js"), win);
  vm.runInContext(read("core/papiragram-unbeaten.js"), win);
  const host = makeNode("section");
  const starts = [];
  const aborted = [];
  const screens = [];
  let streak = 0;
  const card = () => ({
    id: "c-" + streak, enunciado: "Enunciado " + streak,
    alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }]
  });
  const api = {
    async startUnbeatenRun(filters) {
      starts.push(filters);
      streak = 0;
      return { success: true, session_id: "uuid-" + starts.length, card: card() };
    },
    async submitUnbeatenAnswer() {
      streak++;
      return { success: true, is_correct: true, current_streak: streak, feedback: { gabarito: "C" }, next_card: card() };
    },
    async abortUnbeatenRun(id) {
      aborted.push(id);
      return { success: true };
    }
  };
  const unbeaten = win.Papiragram.unbeaten.create({
    host, api, ui: uiHelpers, richText: (node, value) => { node.textContent = value; },
    getDisciplines: () => [{ id: "d1", name: "Português" }],
    onScreenChange: screen => screens.push(screen)
  });
  const findButton = (container, label) => collectNodes(container).find(n => n.tagName === "BUTTON" && textOf(n) === label);
  unbeaten.open({ disciplineId: "d1", banca: "FCC", autoStart: true });
  await new Promise(setImmediate);
  assert.equal(starts[0].banca, "FCC");
  for (let i = 0; i < 2; i++) {
    findButton(host, "Certo").click();
    await new Promise(setImmediate);
    findButton(host, "Próxima questão").click();
  }
  findButton(host, "Sair").click();
  assert.equal(aborted.length, 0);
  const exitDialog = win.document.body.querySelector(".pg-sheet");
  assert.ok(exitDialog.open);
  findButton(exitDialog, "Sair da corrida").click();
  await new Promise(setImmediate);
  assert.deepEqual(aborted, ["uuid-1"]);
  assert.equal(screens.at(-1), "idle");

  // Reabre sheet Filtrar, mantém última seleção e permite limpar filtros
  unbeaten.openFilters({ disciplineId: "d1", banca: "FCC" });
  const filterSheet = win.document.body.querySelector(".pg-unbeaten-filter-sheet");
  assert.ok(filterSheet);
  const select = filterSheet.querySelector("select");
  assert.equal(select.value, "d1");
  select.value = "";
  select.dispatch("change");
  findButton(filterSheet, "Todas").click();
  findButton(filterSheet, "Iniciar Sequência Invicta").click();
  await new Promise(setImmediate);
  assert.equal(starts[1].disciplineId, null);
  assert.equal(starts[1].banca, null);
  assert.equal(screens.at(-1), "run");
});
