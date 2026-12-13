"use strict";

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
    open: false,
    isConnected: false,
    parentNode: null,
    get lastChild() { return this.children[this.children.length - 1] || null; },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    removeAttribute(k) { attrs.delete(k); },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of (listeners.get(type) || [])) {
        fn({ target: node, preventDefault() {}, stopPropagation() {}, ...event });
      }
    },
    click() {
      if (!node.disabled) node.dispatch("click");
    },
    focus() { node.focused = true; },
    append(...items) {
      for (const item of items) {
        if (item == null) continue;
        if (typeof item === "object") {
          item.parentNode = node;
          item.isConnected = node.isConnected || node.tagName === "BODY";
        }
        this.children.push(item);
      }
    },
    prepend(...items) {
      for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        if (item == null) continue;
        if (typeof item === "object") item.parentNode = node;
        this.children.unshift(item);
      }
    },
    replaceChildren(...items) {
      this.children = [];
      this.append(...items);
    },
    remove() {
      if (this.parentNode) {
        const idx = this.parentNode.children.indexOf(this);
        if (idx !== -1) this.parentNode.children.splice(idx, 1);
      }
      this.parentNode = null;
      this.isConnected = false;
    },
    showModal() { node.open = true; },
    close() {
      node.open = false;
      node.dispatch("close");
    }
  };
  return node;
}

function loadUiKit() {
  const body = makeNode("body");
  body.isConnected = true;
  const opener = makeNode("button", "Abrir");
  opener.isConnected = true;
  const document = {
    body,
    activeElement: opener,
    createElement: tag => makeNode(tag),
    createElementNS: (_ns, tag) => makeNode(tag),
    createTextNode: txt => makeNode("#text", txt)
  };
  const win = {
    document,
    Papiragram: {},
    setTimeout,
    clearTimeout,
    AbortController
  };
  win.window = win;
  win.self = win;
  const ctx = vm.createContext(win);
  vm.runInContext(read("core/papiragram-ui-kit.js"), ctx, { filename: "core/papiragram-ui-kit.js" });
  return { uiKit: ctx.Papiragram.uiKit, document, opener };
}

test("uiKit.actionButton padroniza variantes primária, secundária e texto", () => {
  const { uiKit } = loadUiKit();

  const primary = uiKit.actionButton({ label: "Iniciar simulado", variant: "primary", brand: true });
  assert.equal(primary.tagName, "BUTTON");
  assert.equal(primary.type, "button");
  assert.equal(primary.textContent, "Iniciar simulado");
  assert.equal(primary.classList.contains("pg-btn"), true);
  assert.equal(primary.classList.contains("pg-btn--primary"), true);
  assert.equal(primary.classList.contains("pg-btn--block"), true);
  assert.equal(primary.classList.contains("pg-btn--brand"), true);

  const secondary = uiKit.actionButton({ label: "Compartilhar", variant: "secondary" });
  assert.equal(secondary.classList.contains("pg-btn--secondary"), true);
  assert.equal(secondary.classList.contains("pg-btn--block"), false);

  let clicks = 0;
  const textBtn = uiKit.actionButton({ label: "Limpar", variant: "text", onClick: () => { clicks++; } });
  assert.equal(textBtn.classList.contains("pg-btn--text"), true);
  textBtn.click();
  assert.equal(clicks, 1);
});

test("uiKit.chipBar cria faixa única rolável, gerencia aria-pressed e sincroniza estado", () => {
  const { uiKit } = loadUiKit();
  const picked = [];
  let current = "todas";

  const bar = uiKit.chipBar({
    ariaLabel: "Filtrar por banca",
    flush: true,
    items: [
      { id: "todas", label: "Todas" },
      { id: "fgv", label: "FGV" },
      { id: "cebraspe", label: "CEBRASPE" }
    ],
    value: current,
    onSelect: id => {
      current = id;
      picked.push(id);
      bar.sync(current);
    }
  });

  assert.equal(bar.classList.contains("pg-chip-bar"), true);
  assert.equal(bar.classList.contains("pg-chip-bar--flush"), true);
  assert.equal(bar.getAttribute("role"), "group");
  assert.equal(bar.buttons.length, 3);
  assert.equal(bar.buttons[0].classList.contains("pg-chip"), true);
  assert.equal(bar.buttons[0].getAttribute("aria-pressed"), "true");
  assert.equal(bar.buttons[0].classList.contains("is-active"), true);
  assert.equal(bar.buttons[1].getAttribute("aria-pressed"), "false");

  bar.buttons[1].click();
  assert.deepEqual(picked, ["fgv"]);
  assert.equal(bar.buttons[0].getAttribute("aria-pressed"), "false");
  assert.equal(bar.buttons[1].getAttribute("aria-pressed"), "true");
  assert.equal(bar.buttons[1].classList.contains("is-active"), true);
});

test("uiKit.nativeHeader cria slots simétricos e botões circulares", () => {
  const { uiKit } = loadUiKit();
  let backCount = 0;
  let closeCount = 0;

  const header = uiKit.nativeHeader({
    title: "Ranking de Ligas",
    leftAction: { ariaLabel: "Voltar", onClick: () => { backCount++; } },
    rightAction: { ariaLabel: "Fechar", onClick: () => { closeCount++; } }
  });

  assert.equal(header.tagName, "HEADER");
  assert.equal(header.classList.contains("pg-native-header"), true);
  assert.equal(header.children.length, 3);
  assert.equal(header.children[0].classList.contains("pg-native-header-slot"), true);
  assert.equal(header.titleEl.textContent, "Ranking de Ligas");
  assert.equal(header.titleEl.classList.contains("pg-native-header-title"), true);
  assert.equal(header.leftBtn.classList.contains("pg-circle-btn"), true);
  assert.equal(header.rightBtn.classList.contains("pg-circle-btn"), true);

  header.leftBtn.click();
  header.rightBtn.click();
  assert.equal(backCount, 1);
  assert.equal(closeCount, 1);
});

test("uiKit.bottomSheet suporta overlay div e <dialog> nativo com handle, header, body e footer", () => {
  const { uiKit, document, opener } = loadUiKit();

  let overlayClosed = 0;
  const overlay = uiKit.bottomSheet({
    mode: "overlay",
    id: "pg-test-overlay",
    title: "Filtro rápido",
    subtitle: "Escolha uma ou mais matérias.",
    padded: true,
    onClose: () => { overlayClosed++; }
  });

  overlay.open();
  assert.equal(overlay.root.id, "pg-test-overlay");
  assert.equal(overlay.backdrop.classList.contains("pg-sheet-backdrop"), true);
  assert.equal(overlay.sheet.classList.contains("pg-sheet"), true);
  assert.equal(overlay.handle.classList.contains("pg-sheet-handle"), true);
  assert.equal(overlay.header.classList.contains("pg-sheet-header"), true);
  assert.equal(overlay.body.classList.contains("pg-sheet-body--padded"), true);
  assert.equal(overlay.footer.classList.contains("pg-sheet-footer"), true);
  assert.equal(document.body.children.includes(overlay.backdrop), true);

  overlay.backdrop.dispatch("keydown", { key: "Escape" });
  assert.equal(overlayClosed, 1);
  assert.equal(document.body.children.includes(overlay.backdrop), false);
  assert.equal(opener.focused, true);

  let dialogClosed = 0;
  const dlg = uiKit.bottomSheet({
    mode: "dialog",
    title: "Matérias",
    onClose: () => { dialogClosed++; }
  });
  dlg.open();
  assert.equal(dlg.sheet.tagName, "DIALOG");
  assert.equal(dlg.sheet.open, true);
  assert.equal(dlg.sheet.classList.contains("pg-sheet"), true);
  dlg.close();
  assert.equal(dlg.sheet.open, false);
  assert.equal(dialogClosed, 1);
});

test("Consistência CSS e orçamento modular: fonte única de chips 30px e ui-kit enxuto", () => {
  const uiKitSrc = read("core/papiragram-ui-kit.js");
  const uiSheetsSrc = read("core/papiragram-ui-sheets.js");
  assert.ok(uiKitSrc.split(/\r?\n/).length <= 540, "papiragram-ui-kit.js deve ficar próximo ao limite modular");
  assert.ok(uiSheetsSrc.split(/\r?\n/).length <= 420, "papiragram-ui-sheets.js deve permanecer enxuto");

  const mainCss = read("styles/papiragram.css");
  const chipMatch = mainCss.match(/\.pg-chip\s*\{([^}]+)\}/);
  assert.ok(chipMatch, "styles/papiragram.css deve definir .pg-chip");
  assert.match(chipMatch[1], /height:\s*30px/);
  assert.match(chipMatch[1], /font-size:\s*12\.5px/);
  assert.match(chipMatch[1], /white-space:\s*nowrap/);

  const barMatch = mainCss.match(/\.pg-chip-bar\s*\{([^}]+)\}/);
  assert.ok(barMatch, "styles/papiragram.css deve definir .pg-chip-bar");
  assert.match(barMatch[1], /flex-wrap:\s*nowrap/);
  assert.match(barMatch[1], /overflow-x:\s*auto/);
  assert.match(barMatch[1], /scrollbar-width:\s*none/);

  const viewportCss = read("styles/pwa-viewport.css");
  assert.doesNotMatch(viewportCss, /\.pg-native-chip[^}]*min-height:\s*44px/);
  assert.match(viewportCss, /\.pg-chip::after\s*\{/);

  const analyticsCss = read("styles/papiragram-analytics.css");
  assert.doesNotMatch(analyticsCss, /\.pg-exam-chips-scroll\b/);
  assert.doesNotMatch(analyticsCss, /\.pg-exam-sec-btn\b/);

  const shellCss = read("styles/papiragram-shell.css");
  assert.doesNotMatch(shellCss, /\.pg-native-chip\b/);
  assert.doesNotMatch(shellCss, /\.pg-progress-share-theme-options\s+\.pg-nf-chip\b/);
});
