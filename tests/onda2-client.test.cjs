const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = join(__dirname, "..");
const read = rel => readFileSync(join(root, rel), "utf8");

function loadBrowserScripts(files, extraWindow = {}) {
  const store = new Map();
  const windowObj = {
    location: { protocol: "https:", hostname: "papiragram.vercel.app", origin: "https://papiragram.vercel.app", search: "" },
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    document: {
      body: { classList: { contains: () => false, add: () => {}, remove: () => {} } },
      dispatchEvent: () => {}
    },
    CustomEvent: function CustomEvent(name, init) { this.name = name; this.detail = init?.detail; },
    DOMException: class DOMException extends Error {},
    ESTUDOS_SYNC_CONFIG: { url: "https://example.supabase.co", anonKey: "anon-key" },
    mhSync: {
      getAccessSession: async () => ({ userId: "11111111-1111-4111-8111-111111111111", accessToken: "tok" }),
      getSessionUserId: () => "11111111-1111-4111-8111-111111111111"
    },
    Papiragram: {},
    setTimeout,
    clearTimeout,
    requestAnimationFrame: fn => fn(),
    ...extraWindow
  };
  windowObj.window = windowObj;
  windowObj.self = windowObj;
  Object.assign(windowObj, {
    URL,
    URLSearchParams,
    Intl,
    Map,
    Set,
    Promise,
    Error,
    TypeError,
    RangeError,
    Date,
    Math,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    RegExp
  });
  const context = vm.createContext(windowObj);
  for (const file of files) {
    vm.runInContext(read(file), context, { filename: file });
  }
  return context;
}

function makeUiKitStub() {
  const el = (tag, text = null, className = "") => ({
    tagName: String(tag || "div").toUpperCase(),
    textContent: text == null ? "" : String(text),
    className: className || "",
    children: [],
    dataset: {},
    replaceChildren(...nodes) { this.children = nodes; },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    append(...nodes) { this.children.push(...nodes); }
  });
  return {
    element: el,
    ICONS: { sliders: () => el("svg"), chevron: () => el("svg") },
    number: n => String(n),
    applyAvatarStyle: () => {},
    applyDisciplineAvatar: () => {},
    disciplineInitials: s => String(s || "").slice(0, 2),
    haptic: () => {},
    playFeedbackSound: () => {},
    spawnXpPop: () => {},
    button: (label, fn, primary = false) => ({ label, fn, primary, className: "" })
  };
}

function objectiveCard(id, discId = "d1", nodeId = "n1", banca = "FGV") {
  return {
    id,
    card_type: "question",
    discipline_id: discId,
    primary_node_id: nodeId,
    difficulty_tier: "fgv",
    content_payload: {
      formato: "multipla_escolha",
      banca,
      enunciado: "Questão " + id,
      alternativas: [{ id: "A", texto: "A" }, { id: "B", texto: "B" }],
      gabarito: "A",
      explicacao_curta: "Resumo",
      explicacao: { resumo: "Resumo" }
    }
  };
}

test("Onda 2 · Bloco 1: shown não dispara na montagem/prefetch e dispara uma única vez na exposição real ou interação", async () => {
  const observers = [];
  class FakeIntersectionObserver {
    constructor(cb, options) {
      this.cb = cb;
      this.options = options;
      this.observed = new Set();
      this.disconnected = false;
      observers.push(this);
    }
    observe(target) { this.observed.add(target); }
    unobserve(target) { this.observed.delete(target); }
    disconnect() { this.disconnected = true; this.observed.clear(); }
  }

  const ctx = loadBrowserScripts([
    "core/papiragram-contracts.js",
    "core/papiragram-proficiency.js",
    "core/papiragram-feed-engine.js",
    "core/papiragram-feed.js"
  ], { IntersectionObserver: FakeIntersectionObserver });

  ctx.Papiragram.uiKit = makeUiKitStub();
  const shownRecordCalls = [];
  ctx.Papiragram.analytics = {
    getSnapshot: () => ({ disciplines: [], summary: { cards_today: 0 } }),
    getTopicStats: () => null,
    finishResponse: () => 1200,
    afterCarousel: () => false,
    recordLocalAttempt: () => null
  };

  const state = {
    feedSource: "for_you",
    onboarding: false,
    focus: null,
    pending: [],
    skippedIds: new Set(),
    exhausted: false,
    recovery: null,
    batch: { cards: 0, xp: 0, questions: 0, correct: 0, maxCombo: 0 },
    page: { mode: "browse", difficultyTier: null, bancas: [], disciplineId: null, nodeId: null, disciplineIds: [], nodeIds: [], limit: 20, offset: 0 }
  };

  const cards = [1, 2, 3, 4, 5, 6].map(i => objectiveCard("c-" + i, "d1", "n1"));
  const renderedBatches = [];
  let controller = null;
  let observer = null;
  const stageEl = {};

  const api = {
    getCatalogPolicy: async () => ({ objective_questions_only: true, factory_v2_catalog_only: false }),
    getForYouQueue: async () => ({ success: true, cards }),
    getUserQuestionSignals: async () => {
      shownRecordCalls.push("signal_checked");
      return [];
    },
    submitCardAnswer: async () => ({ success: true, xp_awarded: 10, lives_count: 5 })
  };

  const study = {
    allTopics: () => [{ node_id: "n1", discipline_id: "d1" }],
    topics: () => [{ node_id: "n1", discipline_id: "d1" }],
    nextQuestion: async () => null,
    recordQuestion: async () => true
  };

  observer = ctx.Papiragram.feedEngine.createExposureObserver({
    rootEl: stageEl,
    threshold: 0.5,
    minDurationMs: 25,
    onExpose: item => {
      if (controller.markItemShown(item)) shownRecordCalls.push(item.card.id);
    }
  });

  const controlsStub = makeUiKitStub().element("div");
  controller = ctx.Papiragram.feed.createOfficialFeed({
    api,
    study,
    state,
    onbMod: {},
    dom: { controls: controlsStub, stage: stageEl },
    getProfile: () => ({ user_id: "u1", is_pro: true, daily_goal: 15, access: { onboarding_completed: true, freemium: true } }),
    isBusy: () => false,
    setBusy: () => {},
    showStatus: () => {},
    showCurrentCard: () => {},
    renderContinuousBatch: batch => {
      renderedBatches.push(batch);
      for (const item of batch) {
        const el = { id: item.card.id };
        item._el = el;
        observer.observe(el, item);
      }
    },
    triggerCardShown: item => observer.triggerNow(item),
    onFeedReset: () => observer.disconnect(),
    panel: () => {},
    block: () => {},
    openNotebook: () => {},
    closeNotebook: () => {},
    openExam: () => {},
    closeExam: () => {},
    updateHUD: () => {},
    showToast: () => {},
    showCombo: () => {},
    isContinuousMode: () => true
  });

  await controller.loadFeed("for_you");
  assert.equal(renderedBatches.length, 1);
  assert.equal(renderedBatches[0].length, 6);
  // Nenhuma exposição deve ter disparado durante montagem/prefetch de 6 cards
  assert.deepEqual(shownRecordCalls, []);
  assert.equal(observers[0].options.threshold, 0.5);

  const firstItem = renderedBatches[0][0];
  const secondItem = renderedBatches[0][1];

  // Entrada abaixo de threshold 0.5 não dispara
  observers[0].cb([{ target: firstItem._el, isIntersecting: true, intersectionRatio: 0.3 }]);
  await new Promise(r => setTimeout(r, 40));
  assert.deepEqual(shownRecordCalls, []);

  // Entrada >= 0.5 dispara exatamente 1 vez (idempotência)
  observers[0].cb([{ target: firstItem._el, isIntersecting: true, intersectionRatio: 0.6 }]);
  observers[0].cb([{ target: firstItem._el, isIntersecting: true, intersectionRatio: 0.9 }]);
  await new Promise(r => setTimeout(r, 45));
  assert.deepEqual(shownRecordCalls, [firstItem.card.id]);
  assert.ok(firstItem.adaptivePosition >= 1);

  // Interação direta via complete() em card recém-montado registra shown imediatamente sem timer
  controller.complete("A", null, secondItem);
  await secondItem.persisted;
  assert.deepEqual(shownRecordCalls, [firstItem.card.id, secondItem.card.id]);
  // Re-exposição posterior do mesmo card é idempotente
  observer.triggerNow(secondItem);
  assert.deepEqual(shownRecordCalls, [firstItem.card.id, secondItem.card.id]);

  // Reset limpa os observadores ativos
  observer.disconnect();
  assert.equal(observers[0].disconnected, true);
});

test("Onda 2 · Bloco 3: trava contra bypass em candidates[0], bloqueio de denunciados e teto de tentativas", async () => {
  const ctx = loadBrowserScripts([
    "core/papiragram-contracts.js",
    "core/papiragram-proficiency.js",
    "core/papiragram-feed-engine.js",
    "core/papiragram-feed.js"
  ]);
  ctx.Papiragram.uiKit = makeUiKitStub();
  const reportedIds = new Set(["bad-1", "bad-2"]);
  ctx.Papiragram.reports = { isCardReported: id => reportedIds.has(id) };

  const state = {
    feedSource: "explore",
    onboarding: false,
    focus: null,
    pending: [],
    skippedIds: new Set(),
    exhausted: false,
    recovery: null,
    batch: { cards: 0, xp: 0, questions: 0, correct: 0, maxCombo: 0 },
    page: { mode: "browse", difficultyTier: null, bancas: ["FGV"], disciplineId: null, nodeId: null, disciplineIds: [], nodeIds: [], limit: 20, offset: 0 }
  };

  let exploreCalls = 0;
  const panels = [];
  const shown = [];
  const controller = ctx.Papiragram.feed.createOfficialFeed({
    api: {
      getCatalogPolicy: async () => ({ objective_questions_only: true, factory_v2_catalog_only: false }),
      getExploreFeed: async () => {
        exploreCalls++;
        if (exploreCalls === 1) {
          return {
            success: true,
            cards: [objectiveCard("bad-1"), objectiveCard("bad-2")],
            pagination: { has_more: true }
          };
        }
        return {
          success: true,
          cards: [objectiveCard("bad-1")],
          pagination: { has_more: true }
        };
      }
    },
    study: { allTopics: () => [{ node_id: "n1", discipline_id: "d1" }], topics: () => [{ node_id: "n1", discipline_id: "d1" }] },
    state,
    onbMod: {},
    dom: { controls: makeUiKitStub().element("div"), stage: {} },
    getProfile: () => ({ user_id: "u1", is_pro: true, daily_goal: 15, access: { freemium: true } }),
    isBusy: () => false,
    setBusy: () => {},
    showStatus: () => {},
    showCurrentCard: () => shown.push(state.current),
    panel: (title, body) => panels.push({ title, body }),
    block: () => {},
    openNotebook: () => {},
    closeNotebook: () => {},
    openExam: () => {},
    closeExam: () => {},
    updateHUD: () => {},
    showToast: () => {},
    showCombo: () => {}
  });

  await controller.loadFeed("explore");
  // loadFeed chama 1 página + pullSingleItem tenta no máximo MAX_FETCH_ATTEMPTS=3 sem furar para card denunciado
  assert.equal(shown.length, 0, "Nunca deve exibir card denunciado via candidates[0]");
  assert.ok(exploreCalls <= 4, "Deve respeitar teto finito de requisições (" + exploreCalls + ")");
  assert.equal(panels.length, 1);
  assert.equal(panels[0].title, "Tudo em dia");
});

test("Onda 2 · Bloco 5 e 6: meta diária vs fim de recorte, openSavedMode, Caderno de Erros, XP e paginação Explorar", async () => {
  const ctx = loadBrowserScripts([
    "core/papiragram-contracts.js",
    "core/papiragram-proficiency.js",
    "core/papiragram-notebook.js",
    "core/papiragram-feed-engine.js",
    "core/papiragram-feed.js",
    "core/papiragram-api.js"
  ]);
  ctx.Papiragram.uiKit = makeUiKitStub();

  // 1. Copy do Caderno de Erros reflete 2 acertos ou 1 após 24h
  assert.equal(ctx.Papiragram.notebook.progressLabel({ resolved_at: "2026-12-13T12:00:00Z" }), "Superado · 2 acertos ou 1 após 24h");
  assert.equal(ctx.Papiragram.notebook.progressLabel({ consecutive_correct: 1, resolved_at: null }), "1/2 acertos seguidos ou 1 após 24h");

  // 2. Contrato único de XP entre cliente e backend
  assert.equal(ctx.mhPapiragramContracts.computeAnswerXp({ cardType: "question", isCorrect: true, feedSource: "for_you", doubleXpActive: false }), 10);
  assert.equal(ctx.mhPapiragramContracts.computeAnswerXp({ cardType: "question", isCorrect: true, feedSource: "for_you", doubleXpActive: true }), 20);
  assert.equal(ctx.mhPapiragramContracts.computeAnswerXp({ cardType: "question", isCorrect: true, feedSource: "explore", doubleXpActive: false }), 2);
  assert.equal(ctx.mhPapiragramContracts.computeAnswerXp({ cardType: "question", isCorrect: false, feedSource: "for_you", doubleXpActive: false }), 0);
  assert.equal(ctx.mhPapiragramContracts.computeAnswerXp({ cardType: "poll", isCorrect: null, feedSource: "for_you", doubleXpActive: false }), 2);

  // 3. Meta diária não batida vs meta batida em fim de fila do Para Você
  let goalReachedFlag = false;
  let goalCount = 4;
  ctx.Papiragram.celebrations = {
    getDailyGoalState: () => ({ target: 15, count: goalCount, remaining: Math.max(0, 15 - goalCount), reached: goalReachedFlag })
  };

  const panels = [];
  const state = {
    feedSource: "for_you",
    onboarding: false,
    focus: null,
    pending: [],
    skippedIds: new Set(),
    exhausted: false,
    recovery: null,
    batch: { cards: 4, xp: 40, questions: 4, correct: 4, maxCombo: 4 },
    page: { mode: "browse", difficultyTier: "fgv", bancas: ["FGV", "CEBRASPE"], disciplineId: "d1", nodeId: "n1", disciplineIds: ["d1"], nodeIds: ["n1"], limit: 20, offset: 40 }
  };

  const controller = ctx.Papiragram.feed.createOfficialFeed({
    api: {
      getCatalogPolicy: async () => ({ objective_questions_only: true, factory_v2_catalog_only: false }),
      getForYouQueue: async () => ({ success: true, cards: [] }),
      getExploreFeed: async () => ({ success: true, items: [], pagination: { has_more: false } })
    },
    study: { allTopics: () => [{ node_id: "n1", discipline_id: "d1" }], topics: () => [{ node_id: "n1", discipline_id: "d1" }], nextQuestion: async () => null },
    state,
    onbMod: {},
    dom: { controls: makeUiKitStub().element("div"), stage: {} },
    getProfile: () => ({ user_id: "u1", is_pro: true, daily_goal: 15, access: { onboarding_completed: true, freemium: true } }),
    isBusy: () => false,
    setBusy: () => {},
    showStatus: () => {},
    showCurrentCard: () => {},
    panel: (title, body) => panels.push({ title, body }),
    block: () => {},
    openNotebook: () => {},
    closeNotebook: () => {},
    openExam: () => {},
    closeExam: () => {},
    updateHUD: () => {},
    showToast: () => {},
    showCombo: () => {}
  });

  await controller.loadFeed("for_you");
  assert.equal(panels[0].title, "Você chegou ao fim deste recorte por agora");
  assert.match(panels[0].body, /faltam 11 cards/i);

  goalReachedFlag = true;
  goalCount = 15;
  await controller.loadFeed("for_you");
  assert.equal(panels[1].title, "Você fechou a meta de hoje!");

  // 4. openSavedMode limpa difficultyTier e bancas
  await controller.openSavedMode();
  assert.equal(state.page.mode, "saved");
  assert.equal(state.page.difficultyTier, null);
  assert.deepEqual([...state.page.bancas], []);
  assert.equal(state.page.disciplineId, null);
  assert.equal(state.page.nodeId, null);
  assert.deepEqual([...state.page.disciplineIds], []);
  assert.deepEqual([...state.page.nodeIds], []);

  // 5. createExplorePager envia excludeIds sem pular/duplicar e api.getExploreFeed envia p_bancas normalizadas e p_exclude_ids
  const pagerRequests = [];
  const allExploreCards = [objectiveCard("e1"), objectiveCard("e2"), objectiveCard("e3"), objectiveCard("e4")];
  const pager = ctx.Papiragram.feedEngine.createExplorePager(
    { mode: "browse", bancas: ["FGV"], limit: 2 },
    async req => {
      pagerRequests.push(req);
      const ex = new Set(req.excludeIds || []);
      const slice = allExploreCards.filter(c => !ex.has(c.id)).slice(req.offset, req.offset + req.limit);
      return { success: true, cards: slice, pagination: { has_more: slice.length === req.limit } };
    },
    new Map()
  );
  const p1 = await pager();
  const p2 = await pager();
  assert.deepEqual(Array.from(p1.cards, c => c.id), ["e1", "e2"]);
  assert.deepEqual(Array.from(p2.cards, c => c.id), ["e3", "e4"]);
  assert.deepEqual([...pagerRequests[1].excludeIds], ["e1", "e2"]);
  assert.equal(pagerRequests[1].offset, 0);

  // Valida que api.getExploreFeed envia p_bancas e p_exclude_ids normalizados
  const rpcCalls = [];
  ctx.fetch = async (url, init) => {
    rpcCalls.push({ url: String(url), body: init?.body ? JSON.parse(init.body) : null });
    return {
      ok: true,
      status: 200,
      json: async () => ({ success: true, mode: "browse", count: 0, items: [] })
    };
  };
  const validUuid1 = "11111111-1111-4111-8111-111111111111";
  const validUuid2 = "22222222-2222-4222-8222-222222222222";
  await ctx.mhPapiragramApi.getExploreFeed({
    mode: "browse",
    bancas: ["cespe", "fgv"],
    excludeIds: [validUuid1, validUuid2],
    limit: 20,
    offset: 20
  });
  const exploreRpc = rpcCalls.find(c => c.url.includes("rpc/get_explore_feed"));
  assert.ok(exploreRpc, "Deve chamar rpc/get_explore_feed");
  assert.deepEqual([...exploreRpc.body.p_bancas], ["CEBRASPE", "FGV"]);
  assert.deepEqual([...exploreRpc.body.p_exclude_ids], [validUuid1, validUuid2]);
  assert.equal(exploreRpc.body.p_offset, 0);

  // 6. Prioridade de banca preferida no feedEngine não bloqueia estoque baixo
  const ranked = ctx.Papiragram.feedEngine.rankCards([
    { card: objectiveCard("other-1", "d1", "n1", "CEBRASPE") },
    { card: objectiveCard("pref-1", "d1", "n1", "FGV") }
  ], {
    preferredBoards: ["FGV"]
  });
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].entry.card.id, "pref-1");
});
