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
    get childNodes() { return this.children; },
    get firstChild() { return this.children[0]; },
    get lastChild() { return this.children.at(-1); },
    get childElementCount() { return this.children.length; },
    get isConnected() { return this.tagName === "BODY" || Boolean(this.parentNode?.isConnected); },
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
      for (const fn of (listeners.get(type) || [])) fn({ target: node, stopPropagation: () => {}, preventDefault: () => {}, ...event });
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
        if (typeof item === "object") {
          item.remove();
          item.parentNode = node;
        }
        this.children.push(item);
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
      for (const child of [...this.children]) child.remove();
      this.append(...items);
    },
    querySelectorAll(sel) {
      const results = [];
      const clsMatch = sel.match(/^\.([a-z0-9_-]+)$/i);
      const notHiddenCls = sel.match(/^\.([a-z0-9_-]+):not\(\[hidden\]\)$/i);
      const idMatch = sel.match(/^#([a-z0-9_-]+)$/i);
      const tagMatch = /^[a-z]+$/i.test(sel) ? sel.toUpperCase() : "";
      const walk = n => {
        for (const c of (n.children || [])) {
          if (!c || typeof c !== "object") continue;
          if (clsMatch && c.classList?.contains(clsMatch[1])) results.push(c);
          else if (notHiddenCls && c.classList?.contains(notHiddenCls[1]) && !c.hidden) results.push(c);
          else if (idMatch && c.id === idMatch[1]) results.push(c);
          else if (c.tagName === tagMatch || (sel === "[data-review-card-id]" && c.dataset.reviewCardId)) results.push(c);
          walk(c);
        }
      };
      walk(node);
      return results;
    },
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    },
    contains(target) {
      let cur = target;
      while (cur) {
        if (cur === node) return true;
        cur = cur.parentNode;
      }
      return false;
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

const findButton = (node, label) => collectNodes(node).find(n => n.tagName === "BUTTON" && textOf(n) === label);

test("Hub, foco, pausa, timeout com reenvio e navegação para o gabarito", async () => {
  const shell = require("../core/papiragram-shell.js");

  // 1. Rotas e URL helpers
  assert.deepEqual(shell.VALID_TABS, ["treinar", "simulado", "feed", "progresso", "perfil"]);
  assert.deepEqual(shell.DOCK_ROUTES, ["treinar", "simulado", "feed", "progresso", "perfil"]);
  assert.equal(shell.resolveTabFromUrl("?tab=treinar", "/reels.html"), "treinar");
  assert.equal(shell.resolveTabFromUrl("?tab=explorar", "/reels.html"), "treinar");
  assert.equal(shell.resolveTabFromUrl("?modo=invicta&disc=d-1&banca=FGV&auto=1", "/reels.html"), "treinar");
  assert.equal(shell.resolveTabFromUrl("?tab=simulado", "/reels.html"), "simulado");
  assert.equal(shell.resolveTabFromUrl("?modo=simulado", "/reels.html"), "simulado");
  assert.equal(shell.resolveTabFromUrl("?retomar=1", "/reels.html"), "simulado");
  assert.equal(shell.resolveTabFromUrl("?tab=simulado", "/progresso.html"), "progresso");

  assert.equal(
    shell.buildTabUrl("simulado", "https://papiroia.vercel.app/progresso.html?teste-onboarding=1"),
    "/reels.html?teste-onboarding=1&tab=simulado"
  );
  assert.equal(
    shell.buildTabUrl("progresso", "https://papiroia.vercel.app/reels.html?teste-onboarding=1&tab=treinar"),
    "/progresso.html?teste-onboarding=1"
  );
  assert.equal(
    shell.buildTabUrl("treinar", "https://papiroia.vercel.app/reels.html"),
    "/reels.html?tab=treinar"
  );
  assert.equal(
    shell.buildTabUrl("explorar", "https://papiroia.vercel.app/reels.html"),
    "/reels.html?tab=treinar"
  );
  assert.equal(
    shell.buildTabUrl("feed", "https://papiroia.vercel.app/reels.html?tab=perfil"),
    "/reels.html"
  );

  // 2. Renderiza shell em VM DOM para inspecionar .pg-dock completa
  const body = makeNode("body");
  const app = makeNode("div");
  app.id = "papiragram-official";
  const frame = makeNode("div", null, "pg-official-frame");
  const stage = makeNode("main", null, "pg-official-stage");
  stage.id = "pg-official-stage";
  const unbeatenHost = makeNode("section", null, "pg-exam");
  unbeatenHost.id = "pg-unbeaten";
  unbeatenHost.hidden = true;
  stage.append(unbeatenHost);
  const simuladoView = makeNode("main", null, "pg-shell-view pg-sim-view");
  simuladoView.id = "pg-sim-view";
  simuladoView.hidden = true;
  const hub = makeNode("div");
  hub.id = "pg-sim-hub";
  const examHost = makeNode("section");
  examHost.hidden = true;
  simuladoView.append(hub, examHost);
  frame.append(stage, simuladoView);
  app.append(frame);
  body.append(app);

  const localStore = new Map();
  localStore.set("mh-estudos-papiragram-mock-exam-v1:u1", JSON.stringify({
    exam: {
      id: "sim-1",
      timer_mode: "manual",
      timer_seconds: 60,
      questions: ["q1", "q2", "q3"].map(card_id => ({
        card_id, enunciado: card_id, formato: "multipla_escolha",
        alternativas: [{ id: "A", texto: "Alternativa A" }, { id: "B", texto: "Alternativa B" }, { id: "C", texto: "Alternativa C" }]
      }))
    },
    answers: [["q1", { option_id: "A" }]]
  }));

  let refreshCount = 0;
  let examOpenedOpts = null;
  let openExam;
  let exam;
  let tick;
  let now = 0;
  let submitted;
  let finishCount = 0;
  let failFirstDelivery;
  let stockChecked;
  const assignedUrls = [];
  const feedState = {
    feedSource: "explore",
    page: { mode: "browse", disciplineIds: ["d-1"], nodeIds: ["n-1"], bancas: ["FGV"], difficultyTier: "N2" }
  };
  const unbeatenStarts = [];
  let unbeatenStep = 0;
  let unbeatenAborted = 0;
  let unbeaten;

  const doc = {
    hidden: false,
    body,
    documentElement: makeNode("html"),
    createElement: t => makeNode(t),
    createElementNS: (_ns, t) => makeNode(t),
    createTextNode: txt => makeNode("#text", txt),
    getElementById: id => body.querySelector("#" + id),
    querySelector: sel => body.querySelector(sel),
    querySelectorAll: sel => body.querySelectorAll(sel),
    addEventListener: () => {},
    dispatchEvent: () => {}
  };

  const ctx = vm.createContext({
    document: doc,
    location: {
      href: "https://papiroia.vercel.app/reels.html",
      pathname: "/reels.html",
      origin: "https://papiroia.vercel.app",
      search: "",
      assign: u => assignedUrls.push(u)
    },
    history: { state: null, replaceState: () => {} },
    localStorage: {
      getItem: k => (localStore.has(k) ? localStore.get(k) : null),
      setItem: (k, v) => localStore.set(String(k), String(v)),
      removeItem: k => localStore.delete(String(k))
    },
    CustomEvent: function CustomEvent(t, i) { this.type = t; this.detail = i?.detail; },
    addEventListener: () => {},
    dispatchEvent: () => {},
    setTimeout,
    clearTimeout,
    setInterval: callback => { tick = callback; return 1; },
    clearInterval: () => { tick = null; },
    AbortController,
    performance: { now: () => now },
    Papiragram: {
      __shellBridge: {
        getProfile: () => ({ user_id: "u1", display_name: "Ana", is_pro: true }),
        getState: () => feedState,
        getApi: () => ({
          getUnbeatenRecords: async () => ({ success: true, general_best_streak: 4, records: [] })
        }),
        refreshFromTop: () => { refreshCount++; },
        openExam: opts => {
          const setupPanel = doc.getElementById("pg-sim-setup-panel");
          if (!examHost.hidden && examHost.parentNode === setupPanel) return;
          examOpenedOpts = opts;
          setupPanel.append(examHost);
          openExam = exam.open("u1", opts);
        },
        setExamRouteVisible: active => exam.setViewActive(active),
        openUnbeaten: (opts = {}) => {
          if (ctx.Papiragram.shell.getActiveTab() !== "treinar") {
            ctx.Papiragram.shell.navigate("treinar", { keepUrl: Boolean(opts.keepUrl) });
          }
          return unbeaten.open(opts);
        },
        openUnbeatenFilters: opts => ctx.Papiragram.__shellBridge.openUnbeaten(opts),
        closeUnbeaten: () => unbeaten.close(),
        getUnbeatenBest: () => unbeaten.getGeneralBest(),
        isUnbeatenRecordsLoaded: () => unbeaten.getRecordsSummary().loaded,
        loadUnbeatenRecords: () => unbeaten.loadRecords(),
        switchFeed: () => {}
      }
    },
    Map, Set, Array, Object, Number, String, Boolean, Math, Date, JSON, Promise, Error, URL, URLSearchParams
  });
  ctx.window = ctx;
  ctx.self = ctx;

  vm.runInContext(read("core/papiragram-ui-kit.js"), ctx);
  vm.runInContext(read("core/papiragram-exam-engine.js"), ctx);
  vm.runInContext(read("core/papiragram-exam-setup.js"), ctx);
  vm.runInContext(read("core/papiragram-exam-report.js"), ctx);
  vm.runInContext(read("core/papiragram-exam-shared.js"), ctx);
  vm.runInContext(read("core/papiragram-exam-run-view.js"), ctx);
  vm.runInContext(read("core/papiragram-exam.js"), ctx);
  vm.runInContext(read("core/papiragram-unbeaten.js"), ctx);
  const ui = {
    element: makeNode,
    button(label, action) {
      const btn = makeNode("button", label);
      btn.addEventListener("click", action);
      return btn;
    }
  };
  unbeaten = ctx.Papiragram.unbeaten.create({
    host: unbeatenHost,
    ui,
    api: {
      getUnbeatenRecords: async () => ({
        success: true,
        general_best_streak: 4,
        records: [
          { scope_key: "ALL", discipline_id: null, best_streak: 4, last_streak: 2, total_runs: 6 },
          { scope_key: "d-1", discipline_id: "d-1", best_streak: 2, last_streak: 1, total_runs: 2 }
        ]
      }),
      startUnbeatenRun: async ({ disciplineId = null, banca = null } = {}) => {
        unbeatenStarts.push({ disciplineId, banca });
        unbeatenStep = 0;
        return {
          success: true,
          session_id: "inv-sess-" + unbeatenStarts.length,
          current_streak: 0,
          best_streak: disciplineId ? 2 : 4,
          general_best_streak: 4,
          daily_remaining: 15,
          card: {
            id: "inv-q1",
            enunciado: "Questão 1 da Invicta",
            alternativas: [{ id: "A", texto: "Certa" }, { id: "B", texto: "Errada" }]
          }
        };
      },
      submitUnbeatenAnswer: async () => {
        unbeatenStep++;
        if (unbeatenStep <= 2) {
          return {
            success: true,
            is_correct: true,
            ended: false,
            current_streak: unbeatenStep,
            best_streak: 4,
            general_best_streak: 4,
            daily_remaining: 15 - unbeatenStep,
            feedback: { gabarito: "A", comentario: "Boa!" },
            next_card: {
              id: "inv-q" + (unbeatenStep + 1),
              enunciado: "Questão " + (unbeatenStep + 1) + " da Invicta",
              alternativas: [{ id: "A", texto: "Certa" }, { id: "B", texto: "Errada" }]
            }
          };
        }
        return {
          success: true,
          is_correct: false,
          ended: true,
          ended_reason: "wrong_answer",
          current_streak: 2,
          best_streak: 4,
          general_best_streak: 4,
          daily_remaining: 12,
          feedback: { gabarito: "A", comentario: "Explicação do erro." },
          next_card: null
        };
      },
      abortUnbeatenRun: async () => {
        unbeatenAborted++;
        return { success: true };
      }
    },
    getProfile: () => ({ user_id: "u1", display_name: "Ana", is_pro: true }),
    getDisciplines: () => [{ id: "d-1", name: "Direito Penal" }],
    onScreenChange: screen => {
      body.classList.toggle("is-unbeaten-executing", screen === "run");
      ctx.Papiragram.shell.setTrainUnbeatenScreen(screen, unbeatenHost);
      ctx.Papiragram.shell.syncDock();
    },
    onRecordsChange: () => ctx.Papiragram.shell.refreshTrainView(),
    richText: (node, value) => { node.textContent = value; }
  });
  exam = ctx.Papiragram.exam.create({
    host: examHost,
    ui,
    api: {
      countMockExamCandidates: async () => { stockChecked?.(); return { success: true, total: 2119 }; },
      getMockExamHistory: async id => id ? ({
        success: true, report: { total: 2, correct: 1, questions: [
          { card_id: "old-q1", enunciado: "Questão antiga", is_correct: true },
          { card_id: "old-q2", enunciado: "Sem metadados" }
        ] }
      }) : ({
        success: true,
        items: [{ id: "previous", template_title: "TJ-AM", total: 20, finished_at: "2026-12-13T14:00:00Z", utilization_pct: 75, elapsed_ms: 128000 }]
      }),
      finishMockExam: async (id, result) => {
        finishCount++;
        submitted = { id, result };
        if (finishCount === 1) return new Promise((_, reject) => { failFirstDelivery = reject; });
        return { success: true, report: {
          total: 3, utilization_pct: 75, elapsed_ms: 60000, correct: 1, incorrect: 1, blank: 1,
          questions: [
            { card_id: "q1", discipline: "Direito", is_correct: true, tempo_ms: 2000 },
            { card_id: "q2", discipline: "Direito", topic: "Atos", is_correct: false, tempo_ms: 50000 },
            { card_id: "q3", discipline: "Português", is_correct: null, tempo_ms: 8000 }
          ]
        } };
      }
    },
    charts: { percent: value => value + "%" },
    dialog: () => ({ root: makeNode("dialog"), close: makeNode("button") }),
    isShellView: () => true,
    onScreenChange(screen) {
      const isSetup = screen === "setup";
      (isSetup ? doc.getElementById("pg-sim-setup-panel") : simuladoView).append(examHost);
      hub.hidden = !isSetup;
    },
    richText: (node, value) => { node.textContent = value; }
  });
  vm.runInContext(read("core/papiragram-shell.js"), ctx);

  // Nenhum FAB separado deve existir no DOM
  assert.equal(body.querySelector(".pg-fab-wrap"), null);
  assert.equal(body.querySelector(".pg-fab-btn"), null);

  // Dock com exatamente 5 botões na ordem: Treinar -> Simulado -> Feed (centro) -> Progresso -> Perfil
  const dock = body.querySelector(".pg-dock");
  assert.ok(dock);
  assert.equal(dock.hidden, false);

  const items = dock.querySelector(".pg-dock-inner").children;
  assert.equal(items.length, 5);
  assert.deepEqual(items.map(b => b.dataset.dockTab), ["treinar", "simulado", "feed", "progresso", "perfil"]);
  assert.deepEqual(items.map(b => b.dataset.tab), ["treinar", "simulado", "feed", "progresso", "perfil"]);
  assert.deepEqual(items.map(b => b.getAttribute("aria-label")), ["Treinar", "Simulado, prova em andamento", "Feed", "Progresso", "Perfil"]);
  assert.deepEqual(items.map(b => b.title), ["Treinar", "Simulado, prova em andamento", "Feed", "Progresso", "Perfil"]);
  assert.equal(dock.querySelector(".pg-dock-lbl"), null, "Não deve existir .pg-dock-lbl no DOM");
  assert.equal(textOf(items[0]), "");
  assert.equal(items[0].querySelectorAll("circle").length, 3, "Ícone de alvo deve usar círculos concêntricos");
  assert.equal(items[2].classList.contains("pg-dock-item--center"), true);
  assert.equal(items[2].classList.contains("is-active"), true);
  assert.equal(items[2].getAttribute("aria-current"), "page");

  // Indicador discreto de simulado em andamento no botão Simulado do dock
  const simBtn = items[1];
  assert.ok(simBtn.querySelector(".pg-dock-dot"));
  assert.equal(simBtn.classList.contains("has-active-exam"), true);
  assert.equal(simBtn.getAttribute("aria-label"), "Simulado, prova em andamento");

  // A rota abre o hub no frame, com o dock fora do contêiner e ativo.
  const stockReady = new Promise(resolve => { stockChecked = resolve; });
  simBtn.click();
  await openExam;
  await stockReady;
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(simuladoView.hidden, false);
  assert.equal(simuladoView.parentNode, frame);
  assert.equal(stage.hidden, true);
  assert.equal(dock.parentNode, body);
  assert.equal(dock.hidden, false);
  assert.equal(simBtn.classList.contains("is-active"), true);
  assert.equal(simBtn.getAttribute("aria-current"), "page");
  assert.equal(simBtn.getAttribute("aria-haspopup"), null);
  assert.equal(examOpenedOpts?.fromHub, true);
  assert.equal(hub.querySelector(".pg-native-header").leftBtn, null);
  assert.ok(hub.querySelector(".pg-exam-subject-row"));
  assert.equal(hub.querySelectorAll(".pg-gam-tab").length, 0, "Simulado não deve ter seletor segmentado nem sub-aba da Invicta");
  assert.equal(findButton(hub, "Sequência Invicta"), undefined);
  assert.equal(findButton(hub, "Até Errar"), undefined);
  assert.ok(textOf(hub).includes("Simulado em andamento"));
  assert.ok(textOf(hub).includes("1 de 3 respondidas"));
  assert.equal(findButton(hub, "Montar simulado"), undefined);
  assert.ok(findButton(hub, "Iniciar simulado (20 questões)"), textOf(hub));
  assert.ok(textOf(hub).includes("2.119 questões disponíveis"));
  const historyCard = hub.querySelector(".pg-exam-history-row");
  assert.doesNotMatch(textOf(historyCard), /TJ-AM/);
  for (const value of ["Simulado de 20 questões", "13/12", "75%", "Tempo 02:08", "Resultado", "Gabarito"]) {
    assert.ok(textOf(historyCard).includes(value), value);
  }
  findButton(historyCard, "Gabarito").click();
  await new Promise(setImmediate);
  assert.equal(examHost.querySelector("#pg-exam-tab-answerKey")?.getAttribute("aria-selected"), "true", textOf(examHost));
  assert.match(textOf(examHost), /Questão antiga/);
  assert.doesNotMatch(textOf(examHost), /00:00|Em branco \(1\)/);
  examHost.querySelector(".pg-native-header").leftBtn.click();

  // Retoma simulado em andamento diretamente no Simulado (sem alternar sub-aba)
  const resumeBtn = findButton(hub, "Retomar");
  resumeBtn.click();
  assert.equal(examOpenedOpts?.inShell, true);
  assert.equal(hub.hidden, true);
  assert.ok(examHost.querySelector(".pg-exam-run-page"));
  assert.equal(body.classList.contains("is-exam-executing"), true);
  ctx.Papiragram.shell.syncDock();
  assert.equal(dock.hidden, true);
  assert.equal(simBtn.classList.contains("is-active"), true);

  now += 2000;
  const firstStrike = examHost.querySelector(".pg-exam-strike-btn");
  const firstChoice = examHost.querySelector(".pg-exam-choice");
  assert.equal(firstStrike.getAttribute("aria-label"), "Riscar alternativa");
  assert.equal(firstStrike.title, "Riscar alternativa");
  assert.equal(firstStrike.getAttribute("aria-pressed"), "false");
  firstStrike.click();
  assert.equal(firstStrike.getAttribute("aria-pressed"), "true");
  assert.equal(firstChoice.classList.contains("is-crossed-out"), true);
  firstStrike.click();
  assert.equal(firstStrike.getAttribute("aria-pressed"), "false");
  assert.equal(firstChoice.classList.contains("is-crossed-out"), false);

  const header = examHost.querySelector(".pg-exam-run-topbar");
  assert.equal(findButton(examHost.querySelector(".pg-exam-run-footer"), "Entregar simulado"), undefined);
  findButton(header, "Entregar").click();
  let confirmation = body.querySelector(".pg-exam-confirm-body").parentNode;
  assert.equal(confirmation.open, true);
  assert.equal(submitted, undefined);
  assert.ok(findButton(confirmation, "Ir à primeira em branco"));
  const confirmTime = examHost.querySelector(".pg-exam-timer").textContent;
  now += 2000;
  tick();
  assert.notEqual(examHost.querySelector(".pg-exam-timer").textContent, confirmTime);
  confirmation.close();

  findButton(examHost, "Marcar dúvida").click();
  findButton(examHost, "1/3").click();
  const map = body.querySelector(".pg-exam-map-sheet");
  assert.equal(map.open, true);
  const mapTime = examHost.querySelector(".pg-exam-timer").textContent;
  now += 2000;
  tick();
  assert.notEqual(examHost.querySelector(".pg-exam-timer").textContent, mapTime);
  const jumps = map.querySelectorAll(".pg-exam-jump-btn");
  assert.equal(jumps[0].getAttribute("aria-current"), "step");
  assert.equal(jumps[0].dataset.state, "doubt");
  assert.equal(jumps[1].dataset.state, "unanswered");
  jumps[1].click();
  assert.equal(map.open, false);
  examHost.querySelector(".pg-exam-choice").click();
  findButton(examHost, "Limpar resposta").click();
  assert.equal(examHost.querySelector(".pg-exam-choice").getAttribute("aria-pressed"), "false");
  examHost.querySelector(".pg-exam-choice").click();
  const timeAtExit = examHost.querySelector(".pg-exam-timer").textContent;

  examHost.querySelector(".pg-circle-btn").click();
  ctx.Papiragram.shell.syncDock();
  assert.equal(dock.hidden, false);
  now += 15000;
  tick();
  findButton(hub, "Retomar").click();
  assert.equal(simuladoView.hidden, false);
  assert.equal(simBtn.classList.contains("is-active"), true);
  assert.equal(examHost.querySelector(".pg-exam-choice").getAttribute("aria-pressed"), "true");
  assert.ok(textOf(examHost).includes("Questão 2 de 3"));
  const timer = examHost.querySelector(".pg-exam-timer");
  assert.equal(timer.textContent, timeAtExit);
  now += 3000;
  tick();
  assert.notEqual(timer.textContent, timeAtExit);

  const counter = findButton(examHost, "2/3");
  counter.click();
  const answeredJump = body.querySelector(".pg-exam-map-sheet").querySelectorAll(".pg-exam-jump-btn")[1];
  assert.equal(answeredJump.dataset.state, "answered");
  body.querySelector(".pg-exam-map-sheet").close();
  assert.equal(counter.getAttribute("aria-expanded"), "false");
  findButton(examHost.querySelector(".pg-exam-run-footer"), "Próxima").click();
  assert.ok(findButton(examHost, "3/3"));
  findButton(examHost.querySelector(".pg-exam-run-footer"), "Finalizar e entregar").click();
  confirmation = body.querySelector(".pg-exam-confirm-body").parentNode;
  assert.equal(confirmation.open, true);
  const manualSend = findButton(confirmation, "Entregar simulado");
  now += 60000;
  tick();
  manualSend.click();
  assert.equal(finishCount, 1);
  assert.equal(confirmation.open, false);
  assert.equal(submitted.id, "sim-1");
  assert.equal(submitted.result.responses.q2.option_id, "A");
  const firstPayload = submitted.result;
  failFirstDelivery(new Error("offline"));
  await new Promise(setImmediate);
  for (let i = 0; i < 3; i++) tick();
  assert.equal(finishCount, 1);
  assert.match(textOf(examHost), /Tempo esgotado/);
  assert.ok(localStore.has("mh-estudos-papiragram-mock-exam-v1:u1"));
  findButton(examHost, "Tentar enviar novamente").click();
  await new Promise(setImmediate);
  assert.equal(finishCount, 2);
  assert.deepEqual(submitted.result, firstPayload);
  ctx.Papiragram.shell.syncDock();
  assert.equal(dock.hidden, false);
  assert.match(textOf(examHost), /Tempo esgotado/);
  assert.match(textOf(examHost), /Acertos por matéria/);
  const radar = collectNodes(examHost).find(node => node.tagName === "BUTTON" && textOf(node).includes("Questão 2 · Atos"));
  radar.click();
  assert.equal(examHost.querySelector("#pg-exam-tab-answerKey").getAttribute("aria-selected"), "true");
  assert.ok(collectNodes(examHost).find(node => node.dataset.reviewCardId === "q2").open);

  items[2].click();
  items[2].click();
  assert.equal(refreshCount, 1);
  // Preservação dos filtros do Feed ao navegar entre abas
  assert.equal(feedState.feedSource, "explore");
  assert.deepEqual(feedState.page.disciplineIds, ["d-1"]);
  assert.deepEqual(feedState.page.bancas, ["FGV"]);

  // Treinar contém a folha única e preserva o atalho para jogar sem filtro.
  const trainBtn = items[0];
  trainBtn.click();
  await new Promise(setImmediate);
  const trainView = doc.getElementById("pg-train-view");
  const trainHub = doc.getElementById("pg-train-hub");
  assert.ok(trainView && !trainView.hidden);
  assert.ok(textOf(trainHub).includes("Até Errar"));
  assert.ok(textOf(trainHub).includes("Recorde: 4 seguidas"));
  assert.equal(dock.hidden, false);
  findButton(trainHub, "Filtrar").click();
  await new Promise(setImmediate);
  const filterSheet = body.querySelector(".pg-unbeaten-filter-sheet");
  assert.ok(filterSheet?.open);
  assert.equal(dock.hidden, false);
  const discBar = collectNodes(filterSheet).find(n => n.getAttribute("aria-label") === "Selecionar matéria");
  const discBtn = collectNodes(discBar).find(n => n.tagName === "BUTTON" && textOf(n) !== "Todas");
  discBtn.click();
  findButton(filterSheet, "FGV").click();
  findButton(filterSheet, "Iniciar Até Errar").click();
  await new Promise(setImmediate);
  assert.deepEqual(unbeatenStarts.at(-1), { disciplineId: "d-1", banca: "FGV" });
  assert.equal(dock.hidden, true);
  assert.equal(unbeatenHost.parentNode, trainView);

  async function answerInvicta(label) {
    collectNodes(unbeatenHost).find(n => n.tagName === "BUTTON" && textOf(n).includes(label)).click();
    await new Promise(setImmediate);
  }

  for (let i = 0; i < 2; i++) {
    await answerInvicta("Certa");
    findButton(unbeatenHost, "Próxima questão").click();
  }
  unbeatenHost.querySelector(".pg-circle-btn").click();
  const exitDialog = collectNodes(body).find(n => n.tagName === "DIALOG" && n.open);
  assert.ok(exitDialog);
  findButton(exitDialog, "Sair da corrida").click();
  await new Promise(setImmediate);
  assert.equal(unbeatenAborted, 1);
  assert.equal(dock.hidden, false);
  assert.equal(unbeatenHost.hidden, true);

  findButton(trainHub, "Jogar agora").click();
  await new Promise(setImmediate);
  assert.deepEqual(unbeatenStarts.at(-1), { disciplineId: null, banca: null });
  assert.equal(dock.hidden, true);
  for (let i = 0; i < 2; i++) {
    await answerInvicta("Certa");
    findButton(unbeatenHost, "Próxima questão").click();
  }
  await answerInvicta("Errada");
  assert.equal(dock.hidden, false);
  assert.equal(trainBtn.classList.contains("is-active"), true);
  assert.match(textOf(unbeatenHost), /Até Errar/);
  assert.match(textOf(unbeatenHost), /Fim de linha/);
  assert.match(textOf(unbeatenHost), /Esquentou, mas a banca não perdoou\./);
  assert.ok(findButton(unbeatenHost, "Compartilhar"));

  findButton(unbeatenHost, "Trocar filtros").click();
  assert.equal(dock.hidden, false);
  assert.equal(unbeatenHost.hidden, true);
  const reopened = body.querySelector(".pg-unbeaten-filter-sheet");
  assert.ok(reopened?.open);
  reopened.close();

  assert.equal(ctx.Papiragram.shell.resolveTabFromUrl("?modo=invicta&disc=d-1&banca=FGV&auto=1", "/reels.html"), "treinar");
  ctx.Papiragram.__shellBridge.openUnbeaten({ disciplineId: "d-1", banca: "FGV", autoStart: true, keepUrl: true });
  await new Promise(setImmediate);
  assert.equal(ctx.Papiragram.shell.getActiveTab(), "treinar");
  assert.deepEqual(unbeatenStarts.at(-1), { disciplineId: "d-1", banca: "FGV" });
  assert.equal(dock.hidden, true);
  unbeatenHost.querySelector(".pg-circle-btn").click();
  await new Promise(setImmediate);
  assert.equal(dock.hidden, false);
  assert.equal(trainBtn.classList.contains("is-active"), true);

  // Preservação dos filtros do Feed intactos após todo o ciclo
  assert.equal(feedState.feedSource, "explore");
  assert.deepEqual(feedState.page.disciplineIds, ["d-1"]);
  assert.deepEqual(feedState.page.bancas, ["FGV"]);

  // Toque em Progresso navega para progresso.html
  items[3].click();
  assert.equal(assignedUrls.length, 1);
  assert.equal(assignedUrls[0], "/progresso.html");

  // Ocultação em provas imersivas fora da rota, modal de resposta e guest/auth/setup.
  body.classList.add("is-unbeaten-executing");
  ctx.Papiragram.shell.syncDock();
  assert.equal(dock.hidden, true);
  body.classList.remove("is-unbeaten-executing");

  body.classList.add("is-recovery-executing");
  ctx.Papiragram.shell.syncDock();
  assert.equal(dock.hidden, true);
  body.classList.remove("is-recovery-executing");

  body.classList.add("is-answer-modal-open");
  ctx.Papiragram.shell.syncDock();
  assert.equal(dock.hidden, true);
  body.classList.remove("is-answer-modal-open");

  body.classList.add("is-guest-challenge");
  ctx.Papiragram.shell.syncDock();
  assert.equal(dock.hidden, true);
  body.classList.remove("is-guest-challenge");

  app.classList.add("is-auth");
  ctx.Papiragram.shell.syncDock();
  assert.equal(dock.hidden, true);
  app.classList.remove("is-auth");

  app.classList.add("is-setting-up");
  ctx.Papiragram.shell.syncDock();
  assert.equal(dock.hidden, true);
  app.classList.remove("is-setting-up");

  ctx.Papiragram.shell.syncDock();
  assert.equal(dock.hidden, false);

  // Confirma CSS sem FAB, sem .pg-dock-lbl e dock cápsula flutuante em grid de 5 colunas
  const shellCss = read("styles/papiragram-shell.css");
  assert.match(shellCss, /\.pg-dock\s*\{[^}]*border-radius:\s*999px[^}]*\}/);
  assert.match(shellCss, /\.pg-dock-inner\s*\{[^}]*repeat\(5,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(shellCss, /\.pg-sim-view\s*\{[^}]*padding:\s*0 0 calc\(88px \+ env\(safe-area-inset-bottom, 0px\)\)/);
  assert.equal(/\.pg-dock-lbl\b/.test(shellCss), false, "Não deve restar nenhuma regra .pg-dock-lbl no CSS");
  assert.equal(/\.pg-fab-/.test(shellCss), false, "Não deve restar nenhuma regra .pg-fab-* no CSS");
});

test("Etapa 2: Busca blindada, Cadernos neutros/atualizados, Matérias sem soma e remoção do Sprint", async () => {
  const localStore = new Map();
  const windowListeners = new Map();
  const body = makeNode("body");
  const app = makeNode("div");
  app.id = "papiragram-official";
  const frame = makeNode("div", null, "pg-official-frame");
  const stage = makeNode("div");
  stage.id = "pg-official-stage";
  const deck = makeNode("div");
  deck.id = "pg-official-deck";
  const header = makeNode("header", null, "pg-official-header");
  const topLeft = makeNode("div", null, "ig-top-left");
  const brandBtn = makeNode("button", "Papiragram", "pg-brand-trigger");
  topLeft.append(brandBtn);
  header.append(topLeft);
  stage.append(deck);
  frame.append(header, stage);
  app.append(frame);
  body.append(app);

  const doc = {
    hidden: false,
    body,
    documentElement: makeNode("html"),
    createElement: t => makeNode(t),
    createElementNS: (_ns, t) => makeNode(t),
    createTextNode: txt => makeNode("#text", txt),
    getElementById: id => body.querySelector("#" + id),
    querySelector: sel => body.querySelector(sel),
    querySelectorAll: sel => body.querySelectorAll(sel),
    addEventListener: () => {},
    dispatchEvent: () => {}
  };

  let profile = {
    user_id: "u-free",
    display_name: "Aluno",
    is_pro: false,
    access: { freemium: true, saved_count: null }
  };
  let snapshot = null;
  let countsResponse = { success: false, code: "PRO_REQUIRED", counts: [] };
  const paywallTriggers = [];
  const focusCalls = [];
  const openErrorsOpts = [];
  const feedState = {
    feedSource: "explore",
    page: { mode: "browse", disciplineIds: ["d-1"], nodeIds: ["n-1"], bancas: ["FGV"], difficultyTier: "N2" }
  };
  const catalogData = {
    nodeMap: new Map([
      ["d-1", { id: "d-1", name: "Direito Constitucional", slug: "direito-constitucional", level: 1 }],
      ["n-1", { id: "n-1", name: "Direitos Fundamentais", displayTitle: "Direitos Fundamentais", discipline_id: "d-1" }],
      ["n-2", { id: "n-2", name: "Controle de Constitucionalidade", displayTitle: "Controle de Constitucionalidade", discipline_id: "d-1" }],
      ["n-0", { id: "n-0", name: "Tópico Zerado", displayTitle: "Tópico Zerado", discipline_id: "d-1" }]
    ]),
    disciplines: [{ id: "d-1", name: "Direito Constitucional", slug: "direito-constitucional", level: 1 }],
    topicsByDiscipline: new Map([
      ["d-1", [
        { id: "n-1", name: "Direitos Fundamentais", displayTitle: "Direitos Fundamentais", discipline_id: "d-1" },
        { id: "n-2", name: "Controle de Constitucionalidade", displayTitle: "Controle de Constitucionalidade", discipline_id: "d-1" },
        { id: "n-0", name: "Tópico Zerado", displayTitle: "Tópico Zerado", discipline_id: "d-1" }
      ]]
    ]),
    leafTopics: [
      { id: "n-1", name: "Direitos Fundamentais", displayTitle: "Direitos Fundamentais", discipline_id: "d-1" },
      { id: "n-2", name: "Controle de Constitucionalidade", displayTitle: "Controle de Constitucionalidade", discipline_id: "d-1" },
      { id: "n-0", name: "Tópico Zerado", displayTitle: "Tópico Zerado", discipline_id: "d-1" }
    ]
  };

  let resolvers = {};
  const ctx = vm.createContext({
    document: doc,
    location: {
      href: "https://papiroia.vercel.app/reels.html?tab=treinar",
      pathname: "/reels.html",
      origin: "https://papiroia.vercel.app",
      search: "?tab=treinar",
      assign: () => {}
    },
    history: { state: null, replaceState: () => {} },
    localStorage: {
      getItem: k => (localStore.has(k) ? localStore.get(k) : null),
      setItem: (k, v) => localStore.set(String(k), String(v)),
      removeItem: k => localStore.delete(String(k))
    },
    CustomEvent: function CustomEvent(t, i) { this.type = t; this.detail = i?.detail; },
    addEventListener(type, fn) {
      if (!windowListeners.has(type)) windowListeners.set(type, []);
      windowListeners.get(type).push(fn);
    },
    dispatchEvent(event) {
      for (const fn of (windowListeners.get(event.type) || [])) fn(event);
    },
    setTimeout,
    clearTimeout,
    AbortController,
    Papiragram: {
      analytics: { getSnapshot: () => snapshot },
      __shellBridge: {
        getProfile: () => profile,
        getState: () => feedState,
        getApi: () => ({
          getFocusCatalogCounts: async () => countsResponse,
          listSavedCards: async () => Array.from({ length: 50 }, (_, i) => ({ card_id: "c-" + i })),
          searchFocusCards: ({ query }) => new Promise(resolve => {
            resolvers[query] = resolve;
          })
        }),
        ensureCatalog: async () => catalogData,
        openPaywall: trigger => paywallTriggers.push(trigger),
        openErrors: opts => openErrorsOpts.push(opts),
        openFocusNode: (nodeId, label) => focusCalls.push({ type: "node", nodeId, label }),
        openFocusQuery: (query, extra) => focusCalls.push({ type: "query", query, extra }),
        getUnbeatenBest: () => 5,
        isUnbeatenRecordsLoaded: () => true,
        switchFeed: () => {}
      }
    },
    Map, Set, Array, Object, Number, String, Boolean, Math, Date, JSON, Promise, Error, URL, URLSearchParams
  });
  ctx.window = ctx;
  ctx.self = ctx;
  vm.runInContext(read("core/papiragram-ui-kit.js"), ctx);
  vm.runInContext(read("core/papiragram-shell.js"), ctx);
  await new Promise(setImmediate);

  const trainHub = body.querySelector(".pg-train-hub");
  assert.ok(trainHub);

  // 1. Itens removidos, nomenclatura e estado neutro dos Cadernos (nunca "Em dia" nem página de 50)
  const initialText = textOf(trainHub);
  assert.equal(/Sprint 60s|Revisão Espaçada|Revisões Rápidas|Caderno de Ouro|Caderno Cirúrgico/i.test(initialText), false);
  const cadernos = trainHub.querySelector(".pg-train-cadernos-list");
  assert.ok(cadernos);
  assert.match(textOf(trainHub), /Até Errar/);
  assert.match(textOf(cadernos), /Caderno de Erros/);
  assert.match(textOf(cadernos), /Salvos/);
  const errorsRow = cadernos.querySelectorAll(".pg-native-row").find(c => textOf(c).includes("Caderno de Erros"));
  const errorsSvg = errorsRow?.querySelector(".pg-native-row-ico")?.querySelector("svg");
  assert.ok(errorsSvg, "Caderno de Erros deve renderizar ícone SVG inline visível");
  assert.equal(errorsSvg.getAttribute("width"), "20");
  assert.equal(errorsSvg.getAttribute("height"), "20");
  assert.equal(/Em dia/.test(textOf(cadernos)), false);
  assert.equal(/50 salvos/.test(textOf(cadernos)), false);

  // 2. Matérias visível no Free mesmo com PRO_REQUIRED em get_focus_catalog_counts, sem <img> ou avatar, e com badge Pro
  const materiasSec = trainHub.querySelector(".pg-train-materias-sec");
  assert.equal(materiasSec.querySelectorAll("img").length, 0, "Linhas de Matérias não devem conter <img>");
  assert.equal(materiasSec.querySelectorAll(".pg-filter-disc-av").length, 0, "Linhas de Matérias não devem renderizar avatar");
  assert.match(textOf(materiasSec), /Direito Constitucional/);
  assert.match(textOf(materiasSec), /3 assuntos/);
  assert.equal(/questão|questões/.test(textOf(materiasSec.querySelector(".pg-train-materia-toggle"))), false);
  const firstMateria = materiasSec.querySelector(".pg-train-materia-item");
  firstMateria.open = true;
  assert.match(textOf(materiasSec), /Direitos Fundamentais/);
  assert.match(textOf(materiasSec), /Tópico Zerado/);
  assert.match(textOf(materiasSec), /Pro/);
  materiasSec.querySelector(".pg-train-materia-panel").querySelector(".pg-native-row").click();
  assert.equal(paywallTriggers.at(-1), "filter");

  // 3. Atualização de snapshot e saved_count + atualização local sem sobrescrever outros usuários
  snapshot = { retention: { error_notebook: { pending_count: 3 } } };
  profile = { user_id: "u-pro", display_name: "Pro", is_pro: true, access: { freemium: true, saved_count: 4 } };
  ctx.dispatchEvent(new ctx.CustomEvent("papiragram:analytics-updated"));
  await new Promise(setImmediate);
  assert.match(textOf(trainHub.querySelector(".pg-train-cadernos-list")), /3 pendentes/);
  assert.match(textOf(trainHub.querySelector(".pg-train-cadernos-list")), /4 salvos/);

  profile.access.saved_count = 3;
  ctx.dispatchEvent(new ctx.CustomEvent("papiragram:saved-count-updated", { detail: { userId: "u-pro", savedCount: 3 } }));
  assert.match(textOf(trainHub.querySelector(".pg-train-cadernos-list")), /3 salvos/);

  // 4. Com usuário Pro e RPC válida, Matérias NÃO soma filhos (2 + 2) no pai, exibe contagem só nos assuntos-folha e oculta 0 questões
  countsResponse = {
    success: true,
    counts: [
      { node_id: "d-1", card_count: 1, question_count: 1 },
      { node_id: "n-1", card_count: 2, question_count: 2 },
      { node_id: "n-2", card_count: 2, question_count: 2 },
      { node_id: "n-0", card_count: 0, question_count: 0 }
    ]
  };
  ctx.Papiragram.shell.refreshTrainView();
  await new Promise(setImmediate);
  const toggleText = textOf(trainHub.querySelector(".pg-train-materia-toggle"));
  assert.match(toggleText, /2 assuntos/);
  assert.equal(/questão|questões/.test(toggleText), false, "Linha da matéria pai deve exibir apenas N assuntos");
  const proMateriasText = textOf(trainHub.querySelector(".pg-train-materias-sec"));
  assert.match(proMateriasText, /2 assuntos/);
  assert.equal(/4 questões/.test(proMateriasText), false, "Matéria pai não deve somar contagens dos assuntos-folha");
  assert.equal(/Tópico Zerado/.test(proMateriasText), false, "Assunto com 0 questões deve ficar oculto após carga válida");

  // Entrar em Modo Foco por matéria/assunto preserva state.page do Feed Personalizado
  const proMateria = trainHub.querySelector(".pg-train-materia-item");
  proMateria.open = true;
  const topicBtns = trainHub.querySelector(".pg-train-materia-panel").querySelectorAll(".pg-native-row");
  assert.equal(topicBtns.length, 2);
  assert.doesNotMatch(textOf(proMateria), /Focar em Direito Constitucional/);
  assert.ok(proMateria.querySelector(".pg-topic-avatar"));
  topicBtns[0].click();
  assert.equal(focusCalls.at(-1).nodeId, "n-1");
  assert.deepEqual(feedState.page.disciplineIds, ["d-1"]);
  assert.deepEqual(feedState.page.nodeIds, ["n-1"]);
  assert.deepEqual(feedState.page.bancas, ["FGV"]);

  // Volta para Treinar para testar busca blindada
  ctx.Papiragram.shell.navigate("treinar", { keepUrl: true });

  // 5. Busca preservada em analytics-updated, descarte de resposta fora de ordem e contador exato (10 vs 15)
  const searchInput = trainHub.querySelector(".pg-native-search-input");
  assert.equal(trainHub.querySelector(".pg-train-suggestions"), null);

  searchInput.value = "antiga";
  searchInput.dispatch("input");
  await new Promise(r => setTimeout(r, 270));
  searchInput.value = "nova";
  searchInput.dispatch("input");
  await new Promise(r => setTimeout(r, 270));

  const fakeCards = name => Array.from({ length: 15 }, (_, i) => ({
    id: name + "-" + i,
    card_type: "question",
    discipline_id: "d-1",
    primary_node_id: "n-1",
    legal_refs: ["CF/88 art. 5º"],
    content_payload: { enunciado: name + " enunciado " + i }
  }));

  resolvers.nova({ success: true, cards: fakeCards("nova") });
  await new Promise(setImmediate);
  resolvers.antiga({ success: true, cards: fakeCards("antiga") });
  await new Promise(setImmediate);

  const resultsBox = trainHub.querySelector(".pg-native-results-list");
  assert.equal(searchInput.value, "nova");
  assert.equal(resultsBox.querySelectorAll(".pg-search-card-row").length, 10);
  assert.equal(textOf(resultsBox).includes("antiga enunciado"), false, "Resposta atrasada deve ser descartada");
  assert.match(textOf(resultsBox), /CF\/88 art\. 5º/);
  assert.match(textOf(resultsBox), /Focar em "nova"/);
  const leisHead = resultsBox.querySelectorAll(".pg-section-head").find(h => /Leis e enunciados/.test(textOf(h)));
  assert.equal(leisHead.querySelector(".pg-section-sub").textContent, "10");

  ctx.dispatchEvent(new ctx.CustomEvent("papiragram:analytics-updated"));
  assert.equal(trainHub.querySelector(".pg-native-search-input"), searchInput, "Input não deve ser recriado em analytics-updated");
  assert.equal(searchInput.value, "nova");
  assert.equal(resultsBox.querySelectorAll(".pg-search-card-row").length, 10);
});
