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
      const walk = n => {
        for (const c of (n.children || [])) {
          if (!c || typeof c !== "object") continue;
          if (clsMatch && c.classList?.contains(clsMatch[1])) results.push(c);
          else if (notHiddenCls && c.classList?.contains(notHiddenCls[1]) && !c.hidden) results.push(c);
          else if (idMatch && c.id === idMatch[1]) results.push(c);
          walk(c);
        }
      };
      walk(node);
      return results;
    },
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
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

test("Hub abre a montagem direto e mantém o dock durante a prova, o mapa, o riscado e a entrega", async () => {
  const shell = require("../core/papiragram-shell.js");

  // 1. Rotas e URL helpers
  assert.deepEqual(shell.VALID_TABS, ["explorar", "simulado", "feed", "progresso", "perfil"]);
  assert.deepEqual(shell.DOCK_ROUTES, ["explorar", "simulado", "feed", "progresso", "perfil"]);
  assert.equal(shell.resolveTabFromUrl("?tab=simulado", "/reels.html"), "simulado");
  assert.equal(shell.resolveTabFromUrl("?modo=simulado", "/reels.html"), "simulado");
  assert.equal(shell.resolveTabFromUrl("?tab=explorar", "/reels.html"), "explorar");
  assert.equal(shell.resolveTabFromUrl("?tab=simulado", "/progresso.html"), "progresso");

  assert.equal(
    shell.buildTabUrl("simulado", "https://papiroia.vercel.app/progresso.html?teste-onboarding=1"),
    "/reels.html?teste-onboarding=1&tab=simulado"
  );
  assert.equal(
    shell.buildTabUrl("progresso", "https://papiroia.vercel.app/reels.html?teste-onboarding=1&tab=simulado"),
    "/progresso.html?teste-onboarding=1"
  );
  assert.equal(
    shell.buildTabUrl("explorar", "https://papiroia.vercel.app/reels.html"),
    "/reels.html?tab=explorar"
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
  let stockChecked;
  const assignedUrls = [];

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
    performance: { now: () => now },
    Papiragram: {
      __shellBridge: {
        getProfile: () => ({ user_id: "u1", display_name: "Ana", is_pro: true }),
        getState: () => ({ feedSource: "for_you" }),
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
  vm.runInContext(read("core/papiragram-exam.js"), ctx);
  const ui = {
    element: makeNode,
    button(label, action) {
      const btn = makeNode("button", label);
      btn.addEventListener("click", action);
      return btn;
    }
  };
  exam = ctx.Papiragram.exam.create({
    host: examHost,
    ui,
    api: {
      countMockExamCandidates: async () => { stockChecked?.(); return { success: true, total: 2119 }; },
      getMockExamHistory: async () => ({
        success: true,
        items: [{ id: "previous", finished_at: "2026-12-13T14:00:00Z", utilization_pct: 75, elapsed_ms: 128000 }]
      }),
      finishMockExam: async (id, result) => {
        submitted = { id, result };
        return { success: true, report: { total: 3, utilization_pct: 75, elapsed_ms: 5000, questions: [] } };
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

  // Dock com exatamente 5 botões na ordem: Explorar -> Simulado -> Feed (centro) -> Progresso -> Perfil
  const dock = body.querySelector(".pg-dock");
  assert.ok(dock);
  assert.equal(dock.hidden, false);

  const items = dock.querySelector(".pg-dock-inner").children;
  assert.equal(items.length, 5);
  assert.deepEqual(items.map(b => b.dataset.dockTab), ["explorar", "simulado", "feed", "progresso", "perfil"]);
  assert.equal(items[2].classList.contains("pg-dock-item--center"), true);
  assert.equal(items[2].classList.contains("is-active"), true);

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
  assert.equal(hub.querySelectorAll(".pg-gam-tab").length, 2);
  assert.ok(textOf(hub).includes("Retomar simulado em andamento"));
  assert.ok(textOf(hub).includes("1 de 3 respondidas"));
  assert.equal(findButton(hub, "Montar simulado"), undefined);
  assert.ok(findButton(hub, "Iniciar simulado (20 questões)"), textOf(hub));
  assert.ok(textOf(hub).includes("2.119 questões disponíveis"));
  const historyCard = hub.querySelector(".pg-exam-history-card");
  for (const value of ["13/12", "75%", "Tempo 02:08", "Revisar gabarito"]) {
    assert.ok(textOf(historyCard).includes(value), value);
  }

  // Alterna para aba Sequência Invicta
  const invictaTab = collectNodes(hub).find(n => n.tagName === "BUTTON" && textOf(n) === "Sequência Invicta");
  assert.ok(invictaTab);
  invictaTab.click();
  assert.ok(textOf(hub).includes("Iniciar Sequência Invicta"));

  // Volta à aba Simulado e retoma simulado em andamento
  const simTab = findButton(hub, "Montar prova");
  simTab.click();
  const resumeBtn = collectNodes(hub).find(n => n.tagName === "BUTTON" && textOf(n).includes("Retomar simulado em andamento"));
  resumeBtn.click();
  assert.equal(examOpenedOpts?.inShell, true);
  assert.equal(hub.hidden, true);
  assert.ok(examHost.querySelector(".pg-exam-run-page"));
  assert.equal(body.classList.contains("is-exam-executing"), false);
  ctx.Papiragram.shell.syncDock();
  assert.equal(dock.hidden, false);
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
  findButton(confirmation, "Continuar prova").click();

  findButton(examHost, "Marcar dúvida").click();
  findButton(examHost, "1/3").click();
  const map = body.querySelector(".pg-exam-map-sheet");
  assert.equal(map.open, true);
  const jumps = map.querySelectorAll(".pg-exam-jump-btn");
  assert.equal(jumps[0].getAttribute("aria-current"), "step");
  assert.equal(jumps[0].dataset.state, "doubt");
  assert.equal(jumps[1].dataset.state, "unanswered");
  jumps[1].click();
  assert.equal(map.open, false);
  examHost.querySelector(".pg-exam-choice").click();
  const questionPage = examHost.querySelector(".pg-exam-run-page");
  const timer = examHost.querySelector(".pg-exam-timer");
  const timeAtExit = timer.textContent;

  // Troca para o Feed, mantém a aba clicável e retoma a mesma questão, resposta e tempo.
  items[2].click();
  assert.equal(simuladoView.hidden, true);
  assert.equal(stage.hidden, false);
  assert.equal(dock.hidden, false);
  assert.equal(simBtn.classList.contains("is-active"), false);
  now += 15000;
  tick();
  simBtn.click();
  assert.equal(simuladoView.hidden, false);
  assert.equal(simBtn.classList.contains("is-active"), true);
  assert.equal(examHost.querySelector(".pg-exam-run-page"), questionPage);
  assert.equal(examHost.querySelector(".pg-exam-choice").getAttribute("aria-pressed"), "true");
  assert.ok(textOf(questionPage).includes("Questão 2 de 3"));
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
  findButton(confirmation, "Entregar simulado").click();
  await Promise.resolve();
  assert.equal(submitted.id, "sim-1");
  assert.equal(submitted.result.responses.q2.option_id, "A");

  items[2].click();
  items[2].click();
  assert.equal(refreshCount, 1);

  // Toque em Progresso navega para progresso.html
  items[3].click();
  assert.equal(assignedUrls.length, 1);
  assert.equal(assignedUrls[0], "/progresso.html");

  // Ocultação em provas imersivas fora da rota, modal de resposta e guest/auth/setup.
  body.dataset.examActive = "1";
  ctx.Papiragram.shell.syncDock();
  assert.equal(dock.hidden, true);
  delete body.dataset.examActive;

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

  // Confirma CSS sem FAB e dock em grid de 5 colunas
  const shellCss = read("styles/papiragram-shell.css");
  assert.match(shellCss, /\.pg-dock-inner\s*\{[^}]*repeat\(5,\s*minmax\(0,\s*1fr\)\)[^}]*max-width:\s*var\(--pg-reels-max-width\)/);
  assert.match(shellCss, /\.pg-sim-view\s*\{[^}]*padding:\s*0 0 calc\(74px \+ env\(safe-area-inset-bottom, 0px\)\)/);
  assert.equal(/\.pg-fab-/.test(shellCss), false, "Não deve restar nenhuma regra .pg-fab-* no CSS");
});
