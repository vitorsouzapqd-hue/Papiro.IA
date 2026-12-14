"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = join(__dirname, "..");
const read = rel => readFileSync(join(root, rel), "utf8");

function makeDom() {
  const byId = new Map();
  const makeNode = tag => {
    const classes = new Set();
    const attrs = new Map();
    let idVal = "";
    const node = {
      tagName: String(tag || "div").toUpperCase(),
      children: [],
      parentNode: null,
      textContent: "",
      get id() { return idVal; },
      set id(v) {
        if (idVal) byId.delete(idVal);
        idVal = String(v || "");
        if (idVal) byId.set(idVal, node);
      },
      get className() { return [...classes].join(" "); },
      set className(v) {
        classes.clear();
        String(v || "").split(/\s+/).filter(Boolean).forEach(c => classes.add(c));
      },
      classList: {
        add: (...cs) => cs.forEach(c => classes.add(c)),
        remove: (...cs) => cs.forEach(c => classes.delete(c)),
        contains: c => classes.has(c)
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      append(...items) {
        for (const item of items) {
          if (!item || typeof item !== "object") continue;
          if (item.parentNode && Array.isArray(item.parentNode.children)) {
            item.parentNode.children = item.parentNode.children.filter(c => c !== item);
          }
          item.parentNode = node;
          node.children.push(item);
        }
      }
    };
    return node;
  };
  const body = makeNode("body");
  const document = {
    body,
    documentElement: makeNode("html"),
    createElement: tag => makeNode(tag),
    getElementById: id => byId.get(id) || null
  };
  return { document, body };
}

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(String(k), String(v)); },
    removeItem: k => { store.delete(String(k)); },
    clear: () => { store.clear(); }
  };
}

function loadCelebrations(customWindow = {}) {
  const timers = [];
  const cleared = [];
  const sandbox = {
    window: undefined,
    document: customWindow.document,
    localStorage: customWindow.localStorage || { getItem: () => null, setItem: () => {} },
    setTimeout: (fn, ms) => {
      const id = timers.length + 1;
      timers.push({ id, fn, ms });
      return id;
    },
    clearTimeout: id => cleared.push(id),
    mhPapiragramContracts: {},
    ...customWindow
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(read("core/papiragram-celebrations.js"), sandbox, { filename: "papiragram-celebrations.js" });
  return { celebrations: sandbox.Papiragram.celebrations, timers, cleared };
}

test("Hit Streak tracker incrementa nos acertos, dispara nos marcos, evita duplicata e zera ao errar", () => {
  const { celebrations } = loadCelebrations();
  const fired = [];
  const tracker = celebrations.createHitStreakTracker({
    onMilestone: (streak, msg) => fired.push({ streak, msg })
  });

  // 1º e 2º acertos: sem toast ainda
  assert.equal(tracker.record(true, { itemKey: "q1", account: "u1" }).streak, 1);
  assert.equal(tracker.record(true, { itemKey: "q2", account: "u1" }).streak, 2);
  assert.equal(fired.length, 0);

  // Reenvio / clique duplo no mesmo item não duplica
  const dup = tracker.record(true, { itemKey: "q2", account: "u1" });
  assert.equal(dup.duplicate, true);
  assert.equal(dup.streak, 2);

  // 3º acerto: dispara marco 3
  const r3 = tracker.record(true, { itemKey: "q3", account: "u1" });
  assert.equal(r3.streak, 3);
  assert.ok(r3.milestone);
  assert.equal(fired.length, 1);
  assert.equal(fired[0].streak, 3);

  // 4º e 5º acertos: dispara marco 5
  tracker.record(true, { itemKey: "q4", account: "u1" });
  const r5 = tracker.record(true, { itemKey: "q5", account: "u1" });
  assert.equal(r5.streak, 5);
  assert.equal(fired.length, 2);
  assert.equal(fired[1].streak, 5);

  // Erro zera imediatamente
  const miss = tracker.record(false, { itemKey: "q6", account: "u1" });
  assert.equal(miss.streak, 0);
  assert.equal(miss.milestone, null);
  assert.equal(tracker.getStreak(), 0);

  // Recomeça do zero após erro
  assert.equal(tracker.record(true, { itemKey: "q7", account: "u1" }).streak, 1);
});

test("showComboToast cria #pg-official-combo dinamicamente no DOM, exibe sem travessão e oculta após timeout", () => {
  const { document, body } = makeDom();
  const { celebrations, timers } = loadCelebrations({ document });

  assert.equal(document.getElementById("pg-official-combo"), null);
  const msg = celebrations.getHitStreakMessage(3);
  assert.ok(msg && !msg.includes("—"));

  const shown = celebrations.showComboToast(msg, { duration: 3800 });
  assert.equal(shown, true);

  const banner = document.getElementById("pg-official-combo");
  assert.ok(banner, "Banner deve ser criado dinamicamente quando ausente no HTML");
  assert.equal(banner.parentNode, body);
  assert.equal(banner.classList.contains("is-show"), true);
  assert.equal(banner.textContent, msg);
  assert.equal(banner.getAttribute("aria-live"), "polite");

  assert.equal(timers.length, 1);
  assert.equal(timers[0].ms, 3800);
  timers[0].fn();
  assert.equal(banner.classList.contains("is-show"), false);
  assert.equal(banner.textContent, "");
});

test("CSS de .ig-combo-banner usa position: fixed, pointer-events: none e z-index acima da dock", () => {
  const css = read("styles/papiragram.css");
  const shellCss = read("styles/papiragram-shell.css");

  const comboMatch = css.match(/\.ig-combo-banner\s*\{([^}]+)\}/);
  assert.ok(comboMatch, ".ig-combo-banner deve existir em styles/papiragram.css");
  assert.match(comboMatch[1], /position:\s*fixed/);
  assert.match(comboMatch[1], /pointer-events:\s*none/);

  const zCombo = Number(comboMatch[1].match(/z-index:\s*(\d+)/)?.[1] || 0);
  const dockMatch = shellCss.match(/\.pg-dock\s*\{([^}]+)\}/);
  const zDock = Number(dockMatch?.[1].match(/z-index:\s*(\d+)/)?.[1] || 65);
  assert.ok(zCombo > zDock, `z-index do combo (${zCombo}) deve ser maior que o da dock (${zDock})`);
  assert.match(css, /@keyframes\s+pg-combo-enter/, "Animação de entrada @keyframes pg-combo-enter deve existir");
  assert.match(css, /\.ig-combo-banner\.is-show[\s\S]*?animation:\s*pg-combo-enter/, ".ig-combo-banner.is-show deve aplicar pg-combo-enter");
  assert.match(comboMatch[1], /-webkit-line-clamp:\s*2/, ".ig-combo-banner deve limitar texto a no máximo 2 linhas");
  assert.match(comboMatch[1], /--surface-strong/, ".ig-combo-banner deve usar contraste invertido (--surface-strong)");
});

test("HIT_STREAK_POOLS tem 115 mensagens exatas, zero travessões e zero duplicatas", () => {
  const { celebrations } = loadCelebrations();
  const pools = celebrations.HIT_STREAK_POOLS;
  const expectedCounts = { "3": 25, "5": 20, "8": 15, "10": 10, "15": 8, "20": 7, "25+": 30 };

  let total = 0;
  const allMessages = [];
  for (const [key, expectedLen] of Object.entries(expectedCounts)) {
    assert.ok(Array.isArray(pools[key]), `Pool ${key} deve ser um array`);
    assert.equal(pools[key].length, expectedLen, `Pool ${key} deve ter ${expectedLen} mensagens`);
    total += pools[key].length;
    for (const msg of pools[key]) {
      assert.equal(typeof msg, "string");
      assert.ok(!msg.includes("—"), `Mensagem não pode conter travessão: ${msg}`);
      if (key === "25+") {
        assert.ok(msg.includes("{n}"), `Template de 25+ deve conter {n}: ${msg}`);
      }
      allMessages.push(msg);
    }
  }
  assert.equal(total, 115);
  assert.equal(new Set(allMessages).size, 115, "Não pode haver mensagens duplicadas no catálogo");
});

test("Shuffle bag no marco 3 sorteia 25 frases distintas sem repetir na virada do ciclo", () => {
  const storage = createMemoryStorage();
  const { celebrations } = loadCelebrations({ localStorage: storage });

  const firstCycle = [];
  for (let i = 0; i < 25; i++) {
    firstCycle.push(celebrations.getHitStreakMessage(3));
  }
  assert.equal(new Set(firstCycle).size, 25, "As 25 primeiras chamadas do marco 3 devem ser distintas");

  const nextCycleFirst = celebrations.getHitStreakMessage(3);
  assert.ok(celebrations.HIT_STREAK_POOLS["3"].includes(nextCycleFirst));
  assert.notEqual(nextCycleFirst, firstCycle[24], "A 26ª chamada não pode repetir imediatamente a 25ª");
});

test("Baralho persiste em localStorage e retoma sem repetir o ciclo em nova instância de VM", () => {
  const storage = createMemoryStorage();
  const storageKey = "mh-estudos-papiragram-hit-streak-bags-v1";
  const firstVm = loadCelebrations({ localStorage: storage });

  const seenFirstVm = [];
  for (let i = 0; i < 15; i++) {
    seenFirstVm.push(firstVm.celebrations.getHitStreakMessage(3));
  }
  const rawSaved = storage.getItem(storageKey);
  assert.ok(rawSaved, "Estado do baralho deve ser persistido em localStorage");
  const parsedSaved = JSON.parse(rawSaved);
  assert.equal(parsedSaved["3"].queue.length, 10);

  const secondVm = loadCelebrations({ localStorage: storage });
  const seenSecondVm = [];
  for (let i = 0; i < 10; i++) {
    seenSecondVm.push(secondVm.celebrations.getHitStreakMessage(3));
  }

  const combined = [...seenFirstVm, ...seenSecondVm];
  assert.equal(new Set(combined).size, 25, "Nova instância de VM deve completar o ciclo de 25 sem repetir");
});

test("getHitStreakMessage substitui {n} em 25, 30, 35 e retorna null fora dos marcos", () => {
  const { celebrations } = loadCelebrations({ localStorage: createMemoryStorage() });

  for (const milestone of [25, 30, 35]) {
    const msg = celebrations.getHitStreakMessage(milestone);
    assert.ok(msg && msg.includes(String(milestone)), `Marco ${milestone} deve conter o número`);
    assert.ok(!msg.includes("{n}"), `Marco ${milestone} não pode deixar {n} sem substituir`);
  }

  for (const nonMilestone of [0, 1, 2, 4, 6, 7, 9, 11, 21, 24]) {
    assert.equal(celebrations.getHitStreakMessage(nonMilestone), null, `Marco inválido ${nonMilestone} deve retornar null`);
  }
});

test("core/papiragram-acervo.js delega para showComboToast e limpa textContent no fallback", () => {
  const src = read("core/papiragram-acervo.js");
  assert.match(src, /getHitStreakMessage/);
  assert.match(src, /showComboToast/);
  assert.doesNotMatch(src, /Combo 3x · Tá fácil hoje/);

  const fnMatch = src.match(/function triggerComboBanner\(streak\)\s*\{[\s\S]*?\n\s{6}\}/);
  assert.ok(fnMatch, "triggerComboBanner deve existir em core/papiragram-acervo.js");
  assert.doesNotMatch(fnMatch[0], /innerHTML/);

  const { celebrations } = loadCelebrations({ localStorage: createMemoryStorage() });
  const toasted = [];
  const delegatedCelebrations = {
    ...celebrations,
    showComboToast: msg => {
      toasted.push(msg);
      return true;
    }
  };
  const elComboBanner = {
    textContent: "",
    classList: {
      added: [],
      removed: [],
      add(c) { this.added.push(c); },
      remove(c) { this.removed.push(c); }
    }
  };
  const delegatedSandbox = {
    elComboBanner,
    elSessionPill: {},
    comboTimer: null,
    haptic: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    window: { Papiragram: { celebrations: delegatedCelebrations } }
  };
  vm.runInNewContext(`${fnMatch[0]}; this.triggerComboBanner = triggerComboBanner;`, delegatedSandbox);

  for (const streak of [8, 15, 20]) {
    delegatedSandbox.triggerComboBanner(streak);
    assert.ok(
      celebrations.HIT_STREAK_POOLS[String(streak)].includes(toasted.at(-1)),
      `Acervo deve delegar mensagem de HIT_STREAK_POOLS para showComboToast no streak ${streak}`
    );
  }
  assert.equal(elComboBanner.textContent, "", "Quando showComboToast existe, não deve usar elComboBanner");

  const fallbackTimers = [];
  const fallbackSandbox = {
    elComboBanner,
    elSessionPill: {},
    comboTimer: null,
    haptic: () => {},
    setTimeout: (fn, ms) => { fallbackTimers.push({ fn, ms }); return fallbackTimers.length; },
    clearTimeout: () => {},
    window: {}
  };
  vm.runInNewContext(`${fnMatch[0]}; this.triggerComboBanner = triggerComboBanner;`, fallbackSandbox);

  fallbackSandbox.triggerComboBanner(8);
  assert.equal(elComboBanner.textContent, "8 seguidas!");
  assert.equal(fallbackTimers.at(-1).ms, 3800);
  fallbackTimers.at(-1).fn();
  assert.equal(elComboBanner.textContent, "", "Fallback deve limpar textContent ao ocultar o banner");
});
