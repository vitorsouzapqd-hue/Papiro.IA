const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = join(__dirname, "..");
const read = rel => readFileSync(join(root, rel), "utf8");

function makeNode(tag, text = null, className = "", ownerDocument = null) {
  const attrs = new Map();
  const classes = new Set(String(className || "").split(/\s+/).filter(Boolean));
  const listeners = new Map();
  const doc = ownerDocument || {
    createElement: t => makeNode(t, null, "", doc)
  };
  const node = {
    tagName: String(tag || "div").toUpperCase(),
    ownerDocument: doc,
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
    querySelector(sel) {
      const roleMatch = sel.match(/^\[role=['"]([^'"]+)['"]\]$/);
      const clsMatch = sel.match(/^\.([a-z0-9_-]+)$/i);
      const walk = n => {
        for (const c of (n.children || [])) {
          if (typeof c !== "object") continue;
          if (roleMatch && c.getAttribute?.("role") === roleMatch[1]) return c;
          if (clsMatch && c.classList?.contains(clsMatch[1])) return c;
          const deep = walk(c);
          if (deep) return deep;
        }
        return null;
      };
      return walk(node);
    },
    querySelectorAll() { return []; },
    showModal() { node.open = true; },
    close() { node.open = false; node.dispatch("close"); },
    scrollIntoView() {}
  };
  return node;
}

function loadContext(files, extra = {}) {
  const store = new Map();
  const localStorage = {
    getItem: k => store.has(k) ? store.get(k) : null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  };
  const win = {
    localStorage,
    location: { protocol: "https:", hostname: "papiragram.vercel.app", origin: "https://papiragram.vercel.app", search: "", pathname: "/reels.html" },
    document: {
      hidden: false,
      body: makeNode("body"),
      documentElement: makeNode("html"),
      createElement: t => makeNode(t),
      createElementNS: (_ns, t) => makeNode(t),
      createTextNode: txt => makeNode("#text", txt),
      addEventListener: () => {},
      getElementById: () => null,
      querySelector: () => null
    },
    CustomEvent: function CustomEvent(name, init) { this.name = name; this.detail = init?.detail; },
    dispatchEvent: () => {},
    addEventListener: () => {},
    setTimeout,
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    Papiragram: {
      appendRichText: (el, txt) => { el.textContent = txt; }
    },
    ...extra
  };
  win.window = win;
  win.self = win;
  Object.assign(win, { Map, Set, Array, Object, Number, String, Boolean, Math, Date, JSON, Promise, Error, URL, URLSearchParams });
  const ctx = vm.createContext(win);
  for (const file of files) vm.runInContext(read(file), ctx, { filename: file });
  return { ctx, store, localStorage };
}

test("Onda 3A · Cliente: riscador exclusivo ME, dúvida, Deixar em branco CEBRASPE, mapa 3 estados, timer e persistência local", () => {
  const { ctx, store, localStorage } = loadContext(["core/papiragram-exam-engine.js"]);
  const engine = ctx.Papiragram.examEngine;

  assert.equal(engine.computeAutoScoringRule(["CEBRASPE"]), "cebraspe");
  assert.equal(engine.computeAutoScoringRule(["cebraspe", "FGV"]), "standard");
  assert.equal(engine.computeExamTimerSeconds({ certo_errado_count: 2, multipla_escolha_count: 3, quantity: 5 }, "exam"), 480);

  let clock = 1000;
  const exam = {
    id: "exam-1",
    mode: "custom",
    criterion: "cebraspe",
    scoring_rule: "cebraspe",
    timer_mode: "manual",
    timer_seconds: 120,
    questions: [
      {
        card_id: "q-me",
        formato: "multipla_escolha",
        banca: "FGV",
        discipline: "Admin",
        topic: "Atos",
        alternativas: [{ id: "A", texto: "A" }, { id: "B", texto: "B" }, { id: "C", texto: "C" }]
      },
      {
        card_id: "q-ce",
        formato: "certo_errado",
        banca: "CEBRASPE",
        discipline: "Const",
        topic: "Princípios",
        alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }]
      }
    ]
  };

  const run = engine.createRun(exam, () => clock);
  run.resume();
  assert.equal(run.questionState(0), "unanswered");
  assert.equal(run.questionState(1), "unanswered");

  // Riscador funciona em múltipla escolha
  assert.equal(run.toggleStrike("B"), true);
  assert.equal(run.isStruck("q-me", "B"), true);
  // Selecionar alternativa riscada desrisca automaticamente
  assert.equal(run.choose("B"), true);
  assert.equal(run.isStruck("q-me", "B"), false);
  // Riscar alternativa já selecionada limpa seleção
  assert.equal(run.toggleStrike("B"), true);
  assert.equal(run.answered, 0);
  // Seleciona A e marca dúvida
  assert.equal(run.choose("A"), true);
  assert.equal(run.toggleDoubt("q-me"), true);
  assert.equal(run.questionState(0), "doubt");

  clock += 15000; // 15s na q-me
  run.go(1);
  // Riscador bloqueado em Certo/Errado
  assert.equal(run.toggleStrike("C"), false);
  // Deixar em branco explícito no CEBRASPE
  assert.equal(run.choose(null), true);
  assert.equal(run.questionState(1), "unanswered");

  clock += 20000; // 20s na q-ce
  assert.equal(run.remainingMs(), 85000);
  assert.equal(run.isTimeExpired(), false);

  // Persistência em localStorage com prefixo mh-estudos-
  assert.ok(engine.EXAM_STORAGE_PREFIX.startsWith("mh-estudos-"));
  assert.equal(engine.saveExamState(localStorage, "u1", run), true);
  assert.ok(store.has("mh-estudos-papiragram-mock-exam-v1:u1"));

  const loaded = engine.loadExamState(localStorage, "u1");
  const restored = engine.createRun(loaded.exam, { now: () => clock, initialState: loaded });
  assert.equal(restored.index, 1);
  assert.equal(restored.isDoubt("q-me"), true);
  assert.equal(restored.isStruck("q-me", "B"), true);
  assert.equal(restored.getQuestionElapsed(0), 15000);
  assert.equal(restored.getQuestionElapsed(1), 20000);

  const sub = restored.submission();
  assert.equal(sub.elapsedMs, 35000);
  assert.equal(sub.responses["q-me"].option_id, "A");
  assert.equal(sub.responses["q-me"].tempo_ms, 15000);
  assert.equal(sub.responses["q-me"].doubt, true);
  assert.equal(sub.responses["q-ce"].option_id, null);
  assert.equal(sub.responses["q-ce"].tempo_ms, 20000);

  // Expiração do timer
  restored.resume();
  clock += 90000;
  assert.equal(restored.remainingMs(), 0);
  assert.equal(restored.isTimeExpired(), true);

  engine.clearExamState(localStorage, "u1");
  assert.equal(engine.loadExamState(localStorage, "u1"), null);
});

test("Onda 3A · Cliente: montagem personalizada com prévia de estoque em tempo real e bloqueio com estoque 0", async () => {
  const { ctx } = loadContext(["core/papiragram-ui-kit.js", "core/papiragram-exam-engine.js", "core/papiragram-exam-picker.js", "core/papiragram-exam-setup.js"]);
  const engine = ctx.Papiragram.examEngine;
  const setupMod = ctx.Papiragram.examSetup;

  const openedDialogs = [];
  const createdImgs = [];
  const docRef = {
    createElement: t => {
      const n = makeNode(t, null, "", docRef);
      if (t === "img") createdImgs.push(n);
      return n;
    }
  };
  const ui = {
    element: (t, text, cls) => makeNode(t, text, cls, docRef),
    button: (text, fn) => {
      const b = makeNode("button", text, "", docRef);
      b.addEventListener("click", fn);
      return b;
    }
  };
  const dialogFn = cls => {
    const rootNode = makeNode("dialog", null, cls);
    openedDialogs.push(rootNode);
    return { root: rootNode, close: makeNode("button") };
  };

  let mockStock = 0;
  const host = makeNode("section");
  const mod = setupMod.buildSetupModule({
    ui,
    dialog: dialogFn,
    uiKit: ctx.Papiragram.uiKit,
    api: {
      countMockExamCandidates: async () => ({
        success: true,
        total: mockStock,
        certo_errado_count: mockStock,
        multipla_escolha_count: 0
      })
    },
    charts: { percent: v => v + "%" },
    engine,
    onStart: () => {},
    onResumeSaved: () => {},
    onDiscardSaved: () => {},
    onOpenReport: () => {},
    onBackToFeed: () => {}
  });

  const cfg = mod.createDefaultConfig();
  const sampleCatalog = {
    disciplines: [{
      id: "d-penal",
      name: "Direito Penal",
      slug: "direito-penal",
      avatar_url: "https://cdn.example.com/penal.webp",
      topics: [{ id: "t-1", name: "Tipicidade", discipline_id: "d-penal" }]
    }],
    topicMap: new Map([["t-1", { id: "t-1", name: "Tipicidade", discipline_id: "d-penal" }]])
  };
  mod.render({ host, config: cfg, catalog: sampleCatalog, savedState: null, history: [], starting: false, onConfigChanged: () => {} });

  // Testa abertura do seletor de matérias quando dialog é passado separado de ui (como em papiragram-official.js)
  const subjectRow = host.querySelector(".pg-exam-subject-row");
  assert.ok(subjectRow);
  subjectRow.click();
  assert.equal(openedDialogs.length, 1);
  assert.equal(openedDialogs[0].open, true);
  const discAv = openedDialogs[0].querySelector(".pg-nf-disc-av");
  assert.ok(discAv);
  assert.equal(createdImgs.length, 1);
  assert.equal(createdImgs[0].src, "https://cdn.example.com/penal.webp");
  createdImgs[0].dispatch("load");
  assert.equal(discAv.children[0], createdImgs[0]);
  const discCheck = openedDialogs[0].querySelector(".pg-nf-disc-check");
  assert.ok(discCheck);
  discCheck.click();
  const applyPickerBtn = openedDialogs[0].querySelector(".pg-nf-apply");
  assert.ok(applyPickerBtn);
  applyPickerBtn.click();
  assert.equal(cfg.disciplineIds.has("d-penal"), true);
  cfg.nodeIds.add("t-outra-materia");
  const mixed = mod.buildFilterPayload(cfg);
  assert.deepEqual([...mixed.disciplineIds], ["d-penal"]);
  assert.deepEqual([...mixed.nodeIds], ["t-outra-materia"]);

  await new Promise(r => setTimeout(r, 90));
  const findStartBtn = rootNode => {
    const walk = n => {
      for (const c of (n.children || [])) {
        if (c.classList?.contains("pg-nf-apply")) return c;
        const found = walk(c);
        if (found) return found;
      }
      return null;
    };
    return walk(rootNode);
  };

  let btn = findStartBtn(host);
  assert.equal(btn.disabled, true);
  assert.equal(btn.textContent, "Iniciar simulado");

  mockStock = 14;
  cfg.quantity = 20;
  mod.render({ host, config: cfg, catalog: { disciplines: [], topicMap: new Map() }, savedState: null, history: [], starting: false, onConfigChanged: () => {} });
  await new Promise(r => setTimeout(r, 90));
  btn = findStartBtn(host);
  assert.equal(btn.disabled, false);
  assert.equal(btn.textContent, "Iniciar simulado (14 questões)");
});

test("Onda 3A · Cliente: Radar de Tempo Perdido, filtros do gabarito e FAB visibilidade + retomada", () => {
  const { ctx, localStorage } = loadContext(["core/papiragram-exam-engine.js", "core/papiragram-shell.js"]);
  const engine = ctx.Papiragram.examEngine;
  const shell = ctx.Papiragram.shell || ctx.module?.exports;

  // Radar de Tempo Perdido e filtros de gabarito
  const report = {
    questions: [
      { card_id: "q1", question_number: 1, tempo_ms: 8000, is_correct: true, selected_option: "A", doubt: false },
      { card_id: "q2", question_number: 2, tempo_ms: 54000, is_correct: false, selected_option: "B", doubt: true },
      { card_id: "q3", question_number: 3, tempo_ms: 32000, is_correct: null, selected_option: null, doubt: false },
      { card_id: "q4", question_number: 4, tempo_ms: 41000, is_correct: false, selected_option: "C", doubt: false }
    ]
  };
  const radar = engine.computeLostTimeRadar(report, 3);
  assert.deepEqual(radar.map(r => r.card_id), ["q2", "q4", "q3"]);
  assert.deepEqual(engine.filterReportQuestions(report.questions, "wrong").map(q => q.card_id), ["q2", "q4"]);
  assert.deepEqual(engine.filterReportQuestions(report.questions, "blank").map(q => q.card_id), ["q3"]);
  assert.deepEqual(engine.filterReportQuestions(report.questions, "doubt").map(q => q.card_id), ["q2"]);

  // Ocultação do dock e leitura do simulado salvo
  const shellMod = require("../core/papiragram-shell.js");
  assert.deepEqual(shellMod.VALID_TABS, ["treinar", "simulado", "feed", "progresso", "perfil"]);
  assert.equal(shellMod.shouldHideDock({ isHidden: false, isExamActive: false, hasAnswerModal: false }), false);
  assert.equal(shellMod.shouldHideDock({ isExamActive: true }), true);
  assert.equal(shellMod.shouldHideDock({ hasAnswerModal: true }), true);
  assert.equal(shellMod.shouldHideDock({ isHidden: true }), true);

  localStorage.setItem("mh-estudos-papiragram-mock-exam-v1:u9", JSON.stringify({
    exam: { id: "ex-9", questions: [{ card_id: "1" }, { card_id: "2" }] },
    answers: [["1", { option_id: "A" }]]
  }));
  const summary = shellMod.readActiveMockExamSummary(localStorage, "u9");
  assert.deepEqual({ id: summary.id, total: summary.total, answered: summary.answered }, { id: "ex-9", total: 2, answered: 1 });
});
