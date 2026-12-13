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
    isConnected: true,
    open: false,
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    removeAttribute(k) { attrs.delete(k); },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of (listeners.get(type) || [])) fn({ target: node, stopPropagation: () => {}, ...event });
    },
    click() {
      if (!node.disabled) node.dispatch("click");
    },
    append(...items) { this.children.push(...items.filter(x => x != null)); },
    replaceChildren(...items) { this.children = items.filter(x => x != null); },
    focus() {},
    showModal() { node.open = true; },
    close() { node.open = false; node.dispatch("close"); },
    querySelectorAll(sel) {
      const results = [];
      const clsMatch = sel.match(/^\.([a-z0-9_-]+)$/i);
      const walk = n => {
        for (const c of (n.children || [])) {
          if (typeof c !== "object") continue;
          if (clsMatch && c.classList?.contains(clsMatch[1])) results.push(c);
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
    keys: () => [...store.keys()]
  };
}

function makeWindow() {
  const docListeners = new Map();
  const win = {
    location: { href: "https://papiroia.vercel.app/reels.html", pathname: "/reels.html", origin: "https://papiroia.vercel.app" },
    localStorage: makeMemoryStorage(),
    CustomEvent: function CustomEvent(type, init = {}) { this.type = type; this.detail = init.detail; },
    document: {
      hidden: false,
      body: makeNode("body"),
      createElement: tag => makeNode(tag),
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
  vm.runInContext(read("core/papiragram-exam.js"), win);

  const shared = win.Papiragram.examShared;
  assert.ok(shared);
  assert.equal(shared.SHARED_RUN_PREFIX.startsWith("mh-estudos-"), true);
  assert.equal(shared.SHARED_PENDING_PREFIX.startsWith("mh-estudos-"), true);

  const host = makeNode("section");
  const paywallTriggers = [];
  let isPro = false;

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
      assert.equal(token, "ab12cd34");
      return publicExam;
    },
    async submitSharedMockExam(token, payload) {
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
  assert.ok(lastStatus.includes("xy98zt76"));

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
    onClose: () => {},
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

  // Verifica que salvou localmente com prefixo mh-estudos-
  assert.ok(win.localStorage.keys().some(k => k.startsWith(shared.SHARED_RUN_PREFIX)));

  const submitBtn = collectNodes(host).find(n => n.tagName === "BUTTON" && textOf(n) === "Entregar simulado");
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
  assert.ok(allText.includes("Comparação direta · Ana Pro"), "Deveria exibir comparação direta após desbloqueio Pro: " + allText);
  assert.equal(shared.loadPendingSubmission(win.localStorage, "ab12cd34"), null);
});

test("Onda 3B · Cliente: Gaveta 2 abas do Dock Simulado e Sequência Invicta (fluxo item-a-item, fim no 1º erro, cota diária e Story)", async () => {
  const shell = require("../core/papiragram-shell.js");
  assert.deepEqual(shell.SIMULADO_TABS, ["simulado", "invicta"]);
  assert.equal(shell.normalizeSimuladoTab("invicta"), "invicta");
  assert.equal(shell.normalizeSimuladoTab("outro"), "simulado");

  const simData = shell.buildSimuladoSheetData({
    savedExam: { answered: 3, total: 10 },
    records: {
      general_best: 7,
      by_discipline: { "d-1": { best_streak: 4 } }
    },
    disciplines: [{ id: "d-1", name: "Direito Penal" }],
    selectedDisciplineId: "d-1",
    selectedBanca: "FGV"
  });
  assert.equal(simData.hasSavedExam, true);
  assert.equal(simData.savedLabel, "3 de 10 respondidas");
  assert.equal(simData.generalBest, 7);
  assert.equal(simData.disciplineBest, 4);
  assert.equal(simData.activeBest, 4);
  assert.equal(simData.scopeLabel, "Direito Penal");
  assert.equal(simData.selectedBanca, "FGV");

  // Testa módulo Sequência Invicta (core/papiragram-unbeaten.js)
  const win = makeWindow();
  vm.runInContext(read("core/papiragram-ui-kit.js"), win);
  const storyPreviews = [];
  win.Papiragram.storyTemplates = {
    openUnbeatenPreview: (payload, onStatus) => storyPreviews.push({ payload, onStatus })
  };

  vm.runInContext(read("core/papiragram-unbeaten.js"), win);
  const host = makeNode("section");
  const paywallCalls = [];
  let answerStep = 0;

  const api = {
    async getUnbeatenRecords() {
      return {
        success: true,
        general_best_streak: 3,
        records: [{ scope_key: "ALL", discipline_id: null, best_streak: 3 }]
      };
    },
    async startUnbeatenRun({ disciplineId, banca } = {}) {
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
    }
  };

  const unbeaten = win.Papiragram.unbeaten.create({
    host,
    api,
    ui: uiHelpers,
    richText: (el, txt) => el.append(makeNode("span", txt)),
    getProfile: () => ({ user_id: "u1", display_name: "Ana", is_pro: false }),
    getDisciplines: () => [{ id: "d-1", name: "Direito Penal" }],
    onClose: () => {},
    onPaywall: t => paywallCalls.push(t)
  });

  unbeaten.open({ disciplineId: "d-1", banca: "FGV", autoStart: true });
  await new Promise(resolve => setTimeout(resolve, 10));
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
  assert.ok(textNow.includes("Sequência encerrada"));

  const shareStoryBtn = collectNodes(host).find(n => n.tagName === "BUTTON" && textOf(n) === "Compartilhar recorde");
  assert.ok(shareStoryBtn);
  shareStoryBtn.click();
  assert.equal(storyPreviews.length, 1);
  assert.equal(storyPreviews[0].payload.bestStreak, 3);

  // Simula limite diário na abertura
  api.startUnbeatenRun = async () => ({ success: false, code: "DAILY_LIMIT_REACHED" });
  unbeaten.open({ autoStart: true });
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(paywallCalls.includes("daily_limit"), true);
});
