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

function loadCelebrations(customWindow = {}) {
  const timers = [];
  const cleared = [];
  const sandbox = {
    window: undefined,
    document: customWindow.document,
    localStorage: { getItem: () => null, setItem: () => {} },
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
});
