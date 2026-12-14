(function (root) {
  "use strict";

  const listeners = new Map();
  const swrCache = new Map();
  const SWR_TTL_MS = 30000;

  const stateData = {
    profile: null,
    activeTab: "for_you",
    feedSource: "for_you"
  };

  function on(event, handler) {
    if (typeof handler !== "function") return () => {};
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(handler);
    return () => listeners.get(event)?.delete(handler);
  }

  function emit(event, payload) {
    const set = listeners.get(event);
    if (!set) return;
    for (const fn of [...set]) {
      try { fn(payload); } catch (_) {}
    }
  }

  function setProfile(next) {
    stateData.profile = next ? { ...next } : null;
    emit("profile:changed", stateData.profile);
    return stateData.profile;
  }

  function patchProfile(patch) {
    const merged = { ...(stateData.profile || {}), ...(patch || {}) };
    return setProfile(merged);
  }

  function getProfile() {
    return stateData.profile;
  }

  async function swr(key, fetcher, { force = false, ttlMs = SWR_TTL_MS } = {}) {
    const hit = swrCache.get(key);
    const now = Date.now();
    if (!force && hit && now - hit.ts < ttlMs) {
      return hit.value;
    }
    if (!force && hit) {
      Promise.resolve().then(() => fetcher()).then(val => {
        swrCache.set(key, { ts: Date.now(), value: val });
        emit("swr:updated", { key, value: val });
      }).catch(() => {});
      return hit.value;
    }
    const value = await fetcher();
    swrCache.set(key, { ts: Date.now(), value });
    return value;
  }

  function invalidate(prefix = "") {
    if (!prefix) {
      swrCache.clear();
      return;
    }
    for (const key of swrCache.keys()) {
      if (String(key).startsWith(prefix)) swrCache.delete(key);
    }
  }

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = String(text);
    if (className) node.className = className;
    return node;
  }

  function clearNode(node) {
    if (!node) return node;
    while (node.firstChild) node.removeChild(node.firstChild);
    return node;
  }

  function appendCapsOrPlain(target, text) {
    const pattern = /\b(?:[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,}-[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,}|[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{4,})\b/g;
    let last = 0;
    for (const m of text.matchAll(pattern)) {
      if (m.index > last) target.append(document.createTextNode(text.slice(last, m.index)));
      const s = document.createElement("strong");
      s.textContent = m[0];
      target.append(s);
      last = m.index + m[0].length;
    }
    if (last < text.length) target.append(document.createTextNode(text.slice(last)));
  }

  function appendCodeAndText(target, text, allowCaps = true) {
    const parts = String(text ?? "").split(/(`[^`]+`)/g);
    for (const part of parts) {
      if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
        const code = document.createElement("code");
        code.textContent = part.slice(1, -1);
        target.append(code);
      } else if (part) {
        if (allowCaps) appendCapsOrPlain(target, part);
        else target.append(document.createTextNode(part));
      }
    }
  }

  const MATH_DELIMITER_RE = /\$\$|\\\(|\\\[/;
  let katexLoadPromise = null;

  function hasMathDelimiters(text) {
    return typeof text === "string" && MATH_DELIMITER_RE.test(text);
  }

  function renderMathNode(runtime, node, tex, displayMode, fallbackText) {
    try {
      if (!runtime) throw new Error("KaTeX indisponível");
      runtime.render(tex, node, {
        output: "mathml", displayMode, trust: false, maxExpand: 250, maxSize: 12, strict: "ignore"
      });
      return true;
    } catch (_) {
      node.textContent = fallbackText;
      return false;
    }
  }

  function hydratePendingMath() {
    const runtime = typeof window !== "undefined" && window.katex;
    if (!runtime || typeof document === "undefined") return;
    document.querySelectorAll("[data-math-pending='1']").forEach(node => {
      const tex = node.dataset.math || "";
      const displayMode = node.dataset.display === "1";
      const fallback = node.textContent || tex;
      delete node.dataset.mathPending;
      delete node.dataset.math;
      delete node.dataset.display;
      renderMathNode(runtime, node, tex, displayMode, fallback);
    });
  }

  function loadKatexScript(src) {
    return new Promise((resolve, reject) => {
      if (typeof document === "undefined" || !document.head) return reject(new Error("DOM indisponível"));
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = () => resolve(window.katex || null);
      script.onerror = () => {
        script.remove();
        reject(new Error("Falha ao carregar KaTeX: " + src));
      };
      document.head.appendChild(script);
    });
  }

  function ensureKatex() {
    if (typeof window !== "undefined" && window.katex) {
      return Promise.resolve(window.katex);
    }
    if (typeof document === "undefined") return Promise.resolve(null);
    if (!katexLoadPromise) {
      katexLoadPromise = loadKatexScript("design-system/vendor/katex.min.js")
        .catch(() => loadKatexScript("node_modules/katex/dist/katex.min.js"))
        .then(runtime => {
          hydratePendingMath();
          return runtime;
        })
        .catch(() => {
          katexLoadPromise = null;
          return null;
        });
    }
    return katexLoadPromise;
  }

  function appendInline(target, raw, allowBold) {
    const math = /(?<![\\$])\$\$(?!\$)([\s\S]+?)(?<!\\)\$\$|(?<![\\$])(?<!\bR)(?<!\bUS)\$(?!\$)([^\n]+?)(?<![\\$])(?<!\bR)(?<!\bUS)\$(?!\$)/;
    const italic = /(?<![\p{L}\p{N}_])_(?!\s)([^_\n]+?)(?<!\s)_(?![\p{L}\p{N}_])|\*(?!\s)([^*\n]+?)(?<!\s)\*/;
    const tokens = new RegExp(
      math.source + "|`[^`]+`" + (allowBold ? "|\\*\\*([\\s\\S]+?)\\*\\*" : "") + "|" + italic.source,
      "gu"
    );
    let cursor = 0;
    for (const token of raw.matchAll(tokens)) {
      appendCodeAndText(target, raw.slice(cursor, token.index), allowBold);
      const boldText = allowBold ? token[3] : null;
      const italicText = allowBold ? (token[4] ?? token[5]) : (token[3] ?? token[4]);
      if (boldText) {
        const strong = document.createElement("strong");
        appendInline(strong, boldText, false);
        target.append(strong);
      } else if (italicText) {
        const em = document.createElement("em");
        appendInline(em, italicText, false);
        target.append(em);
      } else if (token[1] || token[2]) {
        const runtime = typeof window !== "undefined" && window.katex;
        const tex = token[1] ?? token[2];
        const displayMode = Boolean(token[1]);
        const node = el("span", null, displayMode ? "ig-math ig-math-display" : "ig-math");
        if (runtime) {
          if (renderMathNode(runtime, node, tex, displayMode, token[0])) {
            target.append(node);
          } else {
            target.append(document.createTextNode(token[0]));
          }
        } else {
          node.dataset.mathPending = "1";
          node.dataset.math = tex;
          node.dataset.display = displayMode ? "1" : "0";
          node.textContent = token[0];
          target.append(node);
          ensureKatex().catch(() => {});
        }
      } else {
        appendCodeAndText(target, token[0], allowBold);
      }
      cursor = token.index + token[0].length;
    }
    appendCodeAndText(target, raw.slice(cursor), allowBold);
  }

  function appendInlineBold(target, text, { literal = false } = {}) {
    if (literal) {
      const parts = String(text ?? "").split(/(\*\*[\s\S]+?\*\*)/g);
      parts.forEach((part, index) => {
        if (index % 2) target.append(el("strong", part.slice(2, -2)));
        else if (part) target.append(document.createTextNode(part));
      });
      return target;
    }
    appendInline(target, String(text ?? ""), true);
    return target;
  }

  const normativeLabels = new Map([
    ["constituicao", ["Constituição", "trecho da Constituição"]],
    ["lei", ["Texto da lei", "texto da lei"]],
    ["sumula", ["Súmula", "texto da súmula"]],
    ["jurisprudencia", ["Jurisprudência", "trecho da decisão"]],
    ["normativo", ["Norma oficial", "texto da norma"]]
  ]);

  function normativeBasisBlock(basis, { expanded = false } = {}) {
    const labels = normativeLabels.get(basis?.kind);
    if (!labels || typeof basis.ref !== "string" || typeof basis.excerpt !== "string" ||
        !basis.ref.trim() || !basis.excerpt.trim()) return null;

    const [label, source] = labels;
    const collapsible = Array.from(basis.excerpt).length > 240;
    const block = el(collapsible ? "details" : "div", null, "ig-normative-basis");
    const heading = el(collapsible ? "summary" : "div");
    heading.append(el("span", label + " · ", "ig-normative-basis__kind"), el("span", basis.ref));
    if (collapsible) {
      block.open = expanded;
      const toggle = el("span", null, "ig-normative-basis__toggle");
      function syncLabel() {
        toggle.textContent = (block.open ? "Ocultar " : "Ver ") + source;
      }
      syncLabel();
      block.addEventListener("toggle", syncLabel);
      heading.append(toggle);
    }
    const excerpt = el("blockquote", null, "ig-normative-basis__excerpt");
    appendInlineBold(excerpt, basis.excerpt, { literal: true });
    block.append(heading, excerpt);
    return block;
  }

  function appendRichText(container, text, { listClass = "ig-rich-list", paraClass = "ig-rich-p" } = {}) {
    let list = null;
    const lines = String(text ?? "").split(/((?<!\\)\$\$[\s\S]+?(?<!\\)\$\$)|\r?\n/);
    for (const raw of lines.filter(value => value !== undefined)) {
      const line = raw.trim();
      if (!line) { list = null; continue; }
      const item = line.match(/^(?:[•\-*]|\d+[.)])\s+(.+)$/);
      if (!item) {
        const p = el("p", null, paraClass);
        appendInlineBold(p, line);
        container.append(p);
        list = null;
        continue;
      }
      const ordered = /^\d+[.)]\s+/.test(line);
      const tag = ordered ? "OL" : "UL";
      if (list?.tagName !== tag) {
        list = el(tag.toLowerCase(), null, listClass);
        container.append(list);
      }
      const li = document.createElement("li");
      const bodyText = item[1];
      const colon = !bodyText.includes("**") ? bodyText.match(/^([^:`]{2,42}):\s+(.+)$/) : null;
      if (colon) {
        const strong = document.createElement("strong");
        appendInlineBold(strong, colon[1] + ":");
        li.append(strong, document.createTextNode(" "));
        appendInlineBold(li, colon[2]);
      } else {
        appendInlineBold(li, bodyText);
      }
      list.append(li);
    }
    return container;
  }

  const XP_PHASES = Object.freeze([
    { maxLevel: 5, step: 150, name: "Fase de Entrada", desc: "A cada 150 XP (Níveis 1 a 5)" },
    { maxLevel: 15, step: 400, name: "Fase de Ritmo", desc: "A cada 400 XP (Níveis 6 a 15)" },
    { maxLevel: 30, step: 800, name: "Fase de Consistência", desc: "A cada 800 XP (Níveis 16 a 30)" },
    { maxLevel: Infinity, step: 1500, name: "Fase de Domínio", desc: "A cada 1.500 XP (Nível 31+)" }
  ]);

  function levelFromXp(totalXp) {
    const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
    let level = 1;
    let floor = 0;
    let phase = XP_PHASES[0];
    for (const p of XP_PHASES) {
      const levelsInPhase = p.maxLevel === Infinity ? Infinity : (p.maxLevel - level + 1);
      const span = levelsInPhase === Infinity ? Infinity : levelsInPhase * p.step;
      if (xp < floor + span) {
        const offset = Math.floor((xp - floor) / p.step);
        level += offset;
        floor += offset * p.step;
        phase = p;
        break;
      }
      level += levelsInPhase;
      floor += span;
    }
    const currentXp = xp - floor;
    const nextLevelXp = phase.step;
    const nextXp = floor + nextLevelXp;
    const pct = Math.min(100, Math.max(0, Math.round((currentXp / nextLevelXp) * 100)));
    return {
      level,
      currentXp,
      nextLevelXp,
      pct,
      xp,
      phase: phase.name,
      phaseDesc: phase.desc,
      floorXp: floor,
      nextXp,
      remaining: Math.max(0, nextXp - xp),
      stepXp: nextLevelXp,
      phases: XP_PHASES
    };
  }

  function fluencyLabel(ms) {
    const n = Number(ms);
    if (!Number.isFinite(n) || n <= 0) return "Seguro";
    if (n < 20000) return "Automático";
    if (n <= 45000) return "Seguro";
    return "Hesitante";
  }

  function generateClientEventId() {
    if (root.crypto && typeof root.crypto.randomUUID === "function") {
      return root.crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, ch => {
      const r = (Math.random() * 16) | 0;
      return (ch === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  const CYCLE_STORAGE_KEY = "mh-estudos-papiragram-cycle-v1";

  function readCycleStorage() {
    try {
      const raw = root.localStorage?.getItem(CYCLE_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function writeCycleStorage(data) {
    try {
      root.localStorage?.setItem(CYCLE_STORAGE_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function cycleBucketKey(userId) {
    return String(userId || getProfile()?.user_id || "default");
  }

  function getCycleIds(userId) {
    const store = readCycleStorage();
    const bucket = store[cycleBucketKey(userId)];
    return Array.isArray(bucket?.ids) ? [...bucket.ids] : null;
  }

  function setCycleIds(ids, userId) {
    const clean = [...new Set((Array.isArray(ids) ? ids : []).filter(Boolean).map(String))];
    const store = readCycleStorage();
    store[cycleBucketKey(userId)] = { ids: clean, updatedAt: Date.now() };
    writeCycleStorage(store);
    emit("cycle:changed", clean);
    return clean;
  }

  function resolveActiveCycleIds(disciplines, publishedIds, userId) {
    const allIds = (disciplines || []).map(d => d?.id || d).filter(Boolean).map(String);
    const allSet = new Set(allIds);
    const saved = getCycleIds(userId);
    if (saved !== null) return saved.filter(id => allSet.has(id));
    const pub = (publishedIds || []).filter(id => allSet.has(String(id))).map(String);
    return pub.length ? [...new Set(pub)] : allIds;
  }

  const cycle = Object.freeze({
    STORAGE_KEY: CYCLE_STORAGE_KEY,
    getIds: getCycleIds,
    setIds: setCycleIds,
    resolveActiveIds: resolveActiveCycleIds
  });

  function compareTaxonomyNodes(a, b) {
    const left = a.sort_order ?? Infinity;
    const right = b.sort_order ?? Infinity;
    if (left !== right) return left < right ? -1 : 1;
    return String(a.name ?? a.title ?? "").localeCompare(String(b.name ?? b.title ?? ""), "pt-BR");
  }

  function orderTaxonomyTree(nodes) {
    const ids = new Set(nodes.map(node => node.id));
    const siblings = new Map();
    for (const node of nodes) {
      const parent = ids.has(node.parent_id) ? node.parent_id : null;
      if (!siblings.has(parent)) siblings.set(parent, []);
      siblings.get(parent).push(node);
    }
    const ordered = [];
    function appendChildren(parent) {
      for (const node of (siblings.get(parent) || []).sort(compareTaxonomyNodes)) {
        ordered.push(node);
        appendChildren(node.id);
      }
    }
    appendChildren(null);
    return ordered;
  }

  const api = Object.freeze({
    state: Object.freeze({
      getProfile,
      setProfile,
      patchProfile,
      on,
      emit,
      swr,
      invalidate,
      data: stateData
    }),
    cycle,
    compareTaxonomyNodes,
    orderTaxonomyTree,
    el,
    clearNode,
    appendInlineBold,
    appendRichText,
    normativeBasisBlock,
    renderFormattedText: appendInlineBold,
    hasMathDelimiters,
    ensureKatex,
    levelFromXp,
    fluencyLabel,
    generateClientEventId
  });

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, api);
  }
})(typeof window !== "undefined" ? window : globalThis);
