const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = join(__dirname, "..");
const read = rel => readFileSync(join(root, rel), "utf8");

function loadBrowserScripts(files, extraWindow = {}) {
  const windowObj = {
    location: { protocol: "https:", hostname: "papiragram.vercel.app", origin: "https://papiragram.vercel.app", search: "" },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    document: { body: { classList: { contains: () => false, add: () => {}, remove: () => {} } }, dispatchEvent: () => {} },
    CustomEvent: function CustomEvent(name, init) { this.name = name; this.detail = init?.detail; },
    DOMException: class DOMException extends Error {},
    ESTUDOS_SYNC_CONFIG: { url: "https://example.supabase.co", anonKey: "anon-key" },
    mhSync: {
      getAccessSession: async () => ({ userId: "11111111-1111-4111-8111-111111111111", accessToken: "tok" }),
      getSessionUserId: () => "11111111-1111-4111-8111-111111111111"
    },
    Papiragram: {},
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

test("Entrega 1C · Feed Engine usa alvos 40/40/20 e bloqueia teoria em objectiveOnly=true", async () => {
  const ctx = loadBrowserScripts([
    "core/papiragram-contracts.js",
    "core/papiragram-proficiency.js",
    "core/papiragram-feed-engine.js"
  ]);
  const contracts = ctx.mhPapiragramContracts;
  const engine = ctx.Papiragram.feedEngine;
  assert.deepEqual(JSON.parse(JSON.stringify(contracts.FEED_CADENCE.consolidationTargets)), { 1: 0.4, 2: 0.4, 3: 0.2 });

  let listedBreather = false;
  const queue = engine.createAdaptiveQueue({
    listApprovedCards: async () => { listedBreather = true; return []; },
    getSandwichPair: async () => ({
      success: true,
      reinforcement: { id: "c1", card_type: "carousel", primary_node_id: "n1" },
      validation: { id: "q2", card_type: "question", primary_node_id: "n1" }
    })
  });
  queue.setObjectiveOnly(true);
  const origin = { id: "q1", card_type: "question", primary_node_id: "n1", difficulty_tier: "fgv" };
  const addedBreather = await queue.addBreather([{ card: origin }], origin);
  assert.equal(addedBreather, false);
  assert.equal(listedBreather, false);

  const injectedMem = queue.reinforceFromMemory([{ card: { id: "c1", card_type: "carousel", primary_node_id: "n1" } }], origin);
  assert.equal(injectedMem, false);

  const fetchedReinf = await queue.fetchReinforcement(origin);
  assert.equal(fetchedReinf, null);
});

test("Entrega 1C · API é fail-closed para política de catálogo e aplica filtros antes de LIMIT", async () => {
  let mode = "error_500";
  const capturedUrls = [];
  const ctx = loadBrowserScripts([
    "core/papiragram-contracts.js",
    "core/papiragram-api.js"
  ], {
    fetch: async url => {
      const u = String(url);
      capturedUrls.push(u);
      if (u.includes("/rpc/get_papiragram_catalog_policy")) {
        if (mode === "error_500") {
          return { ok: false, status: 500, json: async () => ({ message: "erro temporário" }) };
        }
        if (mode === "pgrst202") {
          return { ok: false, status: 404, json: async () => ({ code: "PGRST202", message: "not found" }) };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({ objective_questions_only: true, factory_v2_catalog_only: true })
        };
      }
      return { ok: true, status: 200, json: async () => [] };
    }
  });

  const api = ctx.mhPapiragramApi;
  await assert.rejects(() => api.getCatalogPolicy(), /erro temporário/);
  await assert.rejects(() => api.listApprovedCards({ limit: 10 }), /erro temporário/);

  mode = "ok_v2";
  const policy = await api.getCatalogPolicy({ force: true });
  assert.deepEqual(JSON.parse(JSON.stringify(policy)), { objective_questions_only: true, factory_v2_catalog_only: true });

  await api.listApprovedCards({ limit: 10, offset: 0 });
  const feedReq = capturedUrls.find(u => u.includes("/rest/v1/feed_cards?"));
  assert.ok(feedReq);
  assert.ok(feedReq.includes("dossier_id=not.is.null"));
  assert.ok(feedReq.includes("card_type=eq.question"));
  assert.ok(feedReq.includes("certo_errado"));
  assert.ok(feedReq.includes("limit=10"));

  mode = "pgrst202";
  const fallbackPolicy = await api.getCatalogPolicy({ force: true });
  assert.deepEqual(JSON.parse(JSON.stringify(fallbackPolicy)), { objective_questions_only: true, factory_v2_catalog_only: false });
});

test("Entrega 1C · Feed exibe estado vazio honesto sem oferta v2 (sem fingir meta batida)", async () => {
  const ctx = loadBrowserScripts([
    "core/papiragram-contracts.js",
    "core/papiragram-proficiency.js",
    "core/papiragram-feed-engine.js",
    "core/papiragram-feed.js"
  ], {
    Papiragram: {
      uiKit: {
        element: () => ({ append: () => {}, classList: { add: () => {}, remove: () => {} }, setAttribute: () => {}, style: {}, dataset: {} }),
        button: (label, onClick) => ({ label, onClick, className: "" }),
        ICONS: { stories: () => ({}), close: () => ({}), filter: () => ({}), search: () => ({}) },
        number: n => String(n),
        applyDisciplineAvatar: () => {},
        applyAvatarStyle: () => {},
        disciplineInitials: name => String(name || "").slice(0, 2).toUpperCase()
      }
    }
  });

  let panelTitle = null;
  const ctrl = ctx.Papiragram.feed.createOfficialFeed({
    api: {
      getCatalogPolicy: async () => ({ objective_questions_only: true, factory_v2_catalog_only: true }),
      getForYouQueue: async () => ({ success: true, cards: [] }),
      getOnboardingSequence: async () => ({ success: true, is_onboarding_active: false, steps: [] })
    },
    study: {
      nextQuestion: async () => null,
      topics: () => [],
      allTopics: () => []
    },
    analytics: {
      getSnapshot: () => ({ disciplines: [] }),
      getTopicStats: () => null,
      getNextLevelProgress: () => 0
    },
    state: {
      feedSource: "for_you",
      pending: [],
      skippedIds: new Set(),
      batch: { cards: 0, questions: 0, correct: 0, xp: 0, maxCombo: 0 },
      page: { mode: "browse", offset: 0 }
    },
    dom: {
      app: { classList: { contains: () => false, add: () => {}, remove: () => {} } },
      controls: { replaceChildren: () => {}, querySelector: () => null },
      storiesBar: { replaceChildren: () => {}, insertBefore: () => {}, hidden: false, children: [] }
    },
    element: () => ({ append: () => {}, classList: { add: () => {}, remove: () => {} }, setAttribute: () => {}, style: {} }),
    icons: { stories: () => ({}), close: () => ({}), filter: () => ({}), search: () => ({}) },
    getProfile: () => ({ user_id: "u1", access: { onboarding_completed: true } }),
    panel: title => { panelTitle = title; },
    showStatus: () => {},
    showCurrentCard: () => {},
    renderStories: () => {},
    setBusy: () => {},
    isBusy: () => false,
    isAnimating: () => false,
    updateHUD: () => {},
    failure: err => err,
    network: "Erro de rede",
    number: n => String(n)
  });

  await ctrl.loadFeed("for_you");
  assert.equal(panelTitle, "Nenhuma questão disponível neste recorte");
});

test("Entrega 1C · api/desafio.js resolve desafio publicado arquivado com aviso controlado", async () => {
  const originalFetch = global.fetch;
  global.fetch = async url => {
    if (String(url).includes("/rpc/get_published_challenge_card")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          card_type: "question",
          status: "arquivado",
          challenge_archived: true,
          discipline_name: "Direito Constitucional",
          content_payload: { enunciado: "Texto arquivado" }
        })
      };
    }
    return { ok: false, status: 404, json: async () => null };
  };
  try {
    const handler = require("../api/desafio.js");
    const headers = {};
    let body = "";
    await handler(
      {
        url: "/desafio/direito-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        headers: { "user-agent": "WhatsApp/2.23" }
      },
      {
        statusCode: 200,
        setHeader: (k, v) => { headers[k] = v; },
        end: chunk => { body = String(chunk || ""); }
      }
    );
    assert.ok(body.includes("Desafio encerrado"));
    assert.match(body, /og:image" content="https:\/\/papiragram\.vercel\.app\/assets\/brand\/papiragram-social\.png"/);
    assert.match(body, /og:image:alt" content="Papiragram · Dopamina que aprova\."/);
  } finally {
    global.fetch = originalFetch;
  }
});
