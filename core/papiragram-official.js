(function () {
  "use strict";

  const app = document.getElementById("papiragram-official");
  if (!app || app.hidden) return;

  const api = window.mhPapiragramApi;
  const { create, all } = window.mhPapiragramStudy;
  const study = create(api);

  const stage = app.querySelector("#pg-official-stage");
  const deck = app.querySelector("#pg-official-deck");
  const comboBanner = app.querySelector("#pg-official-combo");
  const controls = app.querySelector("#pg-official-controls");
  const hud = app.querySelector("#pg-official-hud");
  const status = app.querySelector("#pg-official-status");
  const header = app.querySelector(".pg-official-header");
  const subbar = app.querySelector(".pg-official-subbar");
  const storiesBar = app.querySelector("#pg-official-stories");
  const linksBar = app.querySelector(".pg-official-links");
  const hubBackdrop = document.getElementById("pg-hub-backdrop");
  const hubCloseBtn = document.getElementById("btn-pg-hub-close");
  const filterBackdrop = document.getElementById("pg-filter-backdrop");
  const filterBody = document.getElementById("pg-filter-body");
  const filterFooter = document.getElementById("pg-filter-footer");
  const filterCloseBtn = document.getElementById("btn-pg-filter-close");
  const achBanner = app.querySelector("#pg-official-ach-banner");
  const progressBar = app.querySelector("#pg-onboarding-progress");
  const progressLabel = progressBar?.querySelector(".pg-onboarding-progress__label");
  const progressFill = progressBar?.querySelector(".pg-onboarding-progress__fill");
  const tabs = [...app.querySelectorAll("[data-feed]")];

  const network = "A conexão deu aquela travada igual site de inscrição no último dia. Tenta de novo.";
  const locks = {
    PRO_REQUIRED: "Escolha exatamente o que estudar hoje",
    TRIAL_LIMIT_REACHED: "Seu diagnóstico inicial está pronto."
  };
  const modes = { browse: "Todos", saved: "Seus Salvos", errors: "Caderno de Erros", light_review: "Revisão Leve" };
  const LETTERS = ["A", "B", "C", "D", "E"];

  let profile;
  let feedSource = "for_you";
  let planLoaded = false;
  let onboarding = false;
  let busy = false;
  let animating = false;
  let pending = [];
  let current;
  let page = { mode: "browse", disciplineId: null, nodeId: null, disciplineIds: [], nodeIds: [], difficultyTier: null, limit: 20, offset: 0 };
  let exhausted = false;
  let exploreSandwich = false;
  let explorePromptShown = false;
  let skippedIds = new Set();
  let outcomes = new Map();
  let sequenceSteps = [];
  let reinforcedSteps = new Set();
  let summaries = [];
  let batch = newBatch();
  let batchesToday = 0;
  let comboTimer = null;
  let statusTimer = null;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function svgEl(viewBox, paths, attrs = {}) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("aria-hidden", "true");
    if (attrs.fill === "currentColor") {
      svg.setAttribute("fill", "currentColor");
    } else {
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", attrs.strokeWidth || "2");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
    }
    if (attrs.width) svg.setAttribute("width", String(attrs.width));
    if (attrs.height) svg.setAttribute("height", String(attrs.height));
    if (attrs.className) svg.setAttribute("class", attrs.className);
    for (const [tag, map] of paths) {
      const child = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(map)) child.setAttribute(k, String(v));
      svg.append(child);
    }
    return svg;
  }

  const ICONS = {
    arrowLeft: () => svgEl("0 0 24 24", [["path", { d: "M19 12H5" }], ["path", { d: "m12 19-7-7 7-7" }]]),
    arrowRight: () => svgEl("0 0 24 24", [["path", { d: "M5 12h14" }], ["path", { d: "m12 5 7 7-7 7" }]]),
    chevronLeft: () => svgEl("0 0 24 24", [["path", { d: "m15 18-6-6 6-6" }]]),
    chevronRight: () => svgEl("0 0 24 24", [["path", { d: "m9 18 6-6-6-6" }]]),
    chevronDown: () => svgEl("0 0 24 24", [["path", { d: "m6 9 6 6 6-6" }]]),
    search: () => svgEl("0 0 24 24", [
      ["circle", { cx: 11, cy: 11, r: 8 }],
      ["path", { d: "m21 21-4.3-4.3" }]
    ]),
    chevronsUp: () => svgEl("0 0 24 24", [["path", { d: "m17 11-5-5-5 5" }], ["path", { d: "m17 18-5-5-5 5" }]]),
    sliders: () => svgEl("0 0 24 24", [
      ["line", { x1: 4, y1: 21, x2: 4, y2: 14 }],
      ["line", { x1: 4, y1: 10, x2: 4, y2: 3 }],
      ["line", { x1: 12, y1: 21, x2: 12, y2: 12 }],
      ["line", { x1: 12, y1: 8, x2: 12, y2: 3 }],
      ["line", { x1: 20, y1: 21, x2: 20, y2: 16 }],
      ["line", { x1: 20, y1: 12, x2: 20, y2: 3 }],
      ["line", { x1: 2, y1: 14, x2: 6, y2: 14 }],
      ["line", { x1: 10, y1: 8, x2: 14, y2: 8 }],
      ["line", { x1: 18, y1: 16, x2: 22, y2: 16 }]
    ]),
    sun: () => svgEl("0 0 24 24", [
      ["circle", { cx: 12, cy: 12, r: 4 }],
      ["path", { d: "M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" }]
    ]),
    moon: () => svgEl("0 0 24 24", [["path", { d: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" }]]),
    verified: () => svgEl("0 0 24 24", [
      ["path", { d: "M12 2l2.4 2.1 3.1-.3.8 3 2.8 1.5-.8 3.1 1.7 2.7-2.2 2.3.1 3.1-3.1.8-1.6 2.8-3.1-.9-2.8 1.7-2.2-2.2-3.1.1-.8-3.1-2.8-1.6.9-3.1-1.7-2.8 2.2-2.2-.1-3.1 3.1-.8 1.5-2.8 3.1.8L12 2zm-1.2 13.7l5.3-5.3-1.4-1.4-3.9 3.9-1.9-1.9-1.4 1.4 3.3 3.3z" }]
    ], { fill: "currentColor", className: "ig-verified" }),
    heart: () => svgEl("0 0 24 24", [["path", { d: "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" }]], { width: 19, height: 19 }),
    heartSolid: () => svgEl("0 0 24 24", [["path", { d: "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" }]], { fill: "currentColor" }),
    heartBig: () => svgEl("0 0 24 24", [["path", { d: "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" }]], { fill: "currentColor", width: 86, height: 86 }),
    comment: () => svgEl("0 0 24 24", [["path", { d: "M7.9 20A9 9 0 1 0 4 16.1L2 22Z" }]], { width: 18, height: 18 }),
    bookmark: () => svgEl("0 0 24 24", [["path", { d: "m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" }]], { width: 18, height: 18 }),
    send: () => svgEl("0 0 24 24", [["path", { d: "m22 2-7 20-4-9-9-4Z" }], ["path", { d: "M22 2 11 13" }]], { width: 18, height: 18 }),
    grid: () => svgEl("0 0 24 24", [
      ["rect", { x: 3, y: 3, width: 7, height: 7, rx: 1.5 }],
      ["rect", { x: 14, y: 3, width: 7, height: 7, rx: 1.5 }],
      ["rect", { x: 14, y: 14, width: 7, height: 7, rx: 1.5 }],
      ["rect", { x: 3, y: 14, width: 7, height: 7, rx: 1.5 }]
    ]),
    flame: () => svgEl("0 0 24 24", [["path", { "fill-rule": "evenodd", d: "M14.2 2.1c.3 3.1 1.9 5 3.7 7.2 1.5 1.9 2.6 3.7 2.6 6.1a8.5 8.5 0 0 1-17 0c0-2.6 1.1-5 3.3-7.1-.2 2 .5 3.2 1.4 3.9.3-3.6 2.4-7 6-10.1Zm-2 10.4c-2.4 2-3.7 3.5-3.7 5.3a3.5 3.5 0 0 0 7 0c0-1.3-.6-2.5-1.5-3.5-.2 1.1-.7 1.9-1.4 2.3.2-1.7 0-2.8-.4-4.1Z" }]], { fill: "currentColor" }),
    clipboard: () => svgEl("0 0 24 24", [["rect", { x: 5, y: 4, width: 14, height: 17, rx: 2 }], ["path", { d: "M9 4V2h6v2M9 13l2 2 4-4" }]]),
    zap: () => svgEl("0 0 24 24", [["path", { d: "M13 2 3 14h9l-1 8 10-12h-9l1-8z" }]]),
    dice: () => svgEl("0 0 24 24", [
      ["rect", { x: 3, y: 3, width: 18, height: 18, rx: 4 }],
      ["circle", { cx: 8.5, cy: 8.5, r: 1, fill: "currentColor" }],
      ["circle", { cx: 15.5, cy: 8.5, r: 1, fill: "currentColor" }],
      ["circle", { cx: 12, cy: 12, r: 1, fill: "currentColor" }],
      ["circle", { cx: 8.5, cy: 15.5, r: 1, fill: "currentColor" }],
      ["circle", { cx: 15.5, cy: 15.5, r: 1, fill: "currentColor" }]
    ]),
    lock: () => svgEl("0 0 24 24", [["rect", { x: 3, y: 11, width: 18, height: 11, rx: 2 }], ["path", { d: "M7 11V7a5 5 0 0 1 10 0v4" }]], { width: 24, height: 24 }),
    trophy: () => svgEl("0 0 24 24", [
      ["path", { d: "M6 9H4.5a2.5 2.5 0 0 1 0-5H6" }],
      ["path", { d: "M18 9h1.5a2.5 2.5 0 0 0 0-5H18" }],
      ["path", { d: "M4 22h16" }],
      ["path", { d: "M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" }],
      ["path", { d: "M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" }],
      ["path", { d: "M18 2H6v7a6 6 0 0 0 12 0V2Z" }]
    ], { width: 24, height: 24 }),
    sparkles: () => svgEl("0 0 24 24", [["path", { d: "m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z" }]], { width: 24, height: 24 }),
    xBrand: () => svgEl("0 0 24 24", [["path", { d: "M4 4l16 16" }], ["path", { d: "M20 4L4 20" }]], { width: 16, height: 16, className: "ig-tweet-x" }),
    repost: () => svgEl("0 0 24 24", [
      ["path", { d: "m17 2 4 4-4 4" }],
      ["path", { d: "M3 11v-1a4 4 0 0 1 4-4h14" }],
      ["path", { d: "m7 22-4-4 4-4" }],
      ["path", { d: "M21 13v1a4 4 0 0 1-4 4H3" }]
    ], { width: 14, height: 14 }),
    check: () => svgEl("0 0 24 24", [["path", { d: "M20 6 9 17l-5-5" }]])
  };

  function setupIcon(name, className) {
    const glyph = window.lucide?.icons?.[name];
    if (glyph) {
      const icon = window.lucide.createElement(glyph);
      icon.setAttribute("aria-hidden", "true");
      if (className) icon.setAttribute("class", className);
      return icon;
    }
    const fallback = { ArrowLeft: "arrowLeft", ArrowRight: "arrowRight", Check: "check", Zap: "zap" }[name];
    return fallback ? ICONS[fallback]() : element("span", "", className);
  }

  function button(text, action, primary = false) {
    const node = element("button", text, primary ? "ig-demo-btn" : "mh-btn mh-btn--secondary");
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  function appendHighlightedText(parent, text) {
    const pattern = /\b(?:[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,}-[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,}|[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{4,})\b/g;
    let lastIndex = 0;
    for (const match of String(text || "").matchAll(pattern)) {
      if (match.index > lastIndex) parent.append(document.createTextNode(text.slice(lastIndex, match.index)));
      parent.append(element("strong", match[0]));
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < text.length) parent.append(document.createTextNode(text.slice(lastIndex)));
  }

  function richInto(parent, value, { listClass = "ig-rich-list", paraClass = "ig-rich-p" } = {}) {
    let list;
    for (const raw of String(value || "").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) { list = null; continue; }
      const item = line.match(/^(?:[•\-*]|\d+[.)])\s+(.+)$/);
      if (!item) {
        const p = element("p", null, paraClass);
        appendHighlightedText(p, line);
        parent.append(p);
        list = null;
        continue;
      }
      const ordered = /^\d+[.)]\s+/.test(line);
      const tag = ordered ? "OL" : "UL";
      if (list?.tagName !== tag) {
        list = element(tag.toLowerCase(), null, listClass);
        parent.append(list);
      }
      const li = element("li");
      const colon = item[1].match(/^([^:]{2,42}):\s+(.+)$/);
      if (colon) {
        const strong = element("strong");
        appendHighlightedText(strong, colon[1] + ":");
        li.append(strong, document.createTextNode(" "));
        appendHighlightedText(li, colon[2]);
      } else {
        appendHighlightedText(li, item[1]);
      }
      list.append(li);
    }
  }

  function newBatch() { return { cards: 0, correct: 0, questions: 0, xp: 0, maxCombo: 0 }; }
  function number(value) { return Number(value ?? 0).toLocaleString("pt-BR"); }
  function hashText(value) {
    let h = 2166136261;
    const str = String(value || "papiro");
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function applyAvatarStyle(el, key) {
    if (!el || !key) return;
    const h = hashText(key);
    el.dataset.avatarTone = String(h % 6);
    el.dataset.avatarPattern = String((h >>> 3) % 4);
  }
  function engagementFor(card) {
    const h = hashText(card?.id || card?.content_payload?.enunciado || card?.content_payload?.titulo);
    return {
      likes: 64 + (h % 318),
      saves: 14 + ((h >>> 8) % 126),
      sends: 7 + ((h >>> 16) % 78)
    };
  }
  function failure(result) { return new Error(result.error || "O Papiragram não conseguiu salvar essa ação."); }

  function showStatus(message, persist = false) {
    clearTimeout(statusTimer);
    status.textContent = message || "";
    if (message && !persist) {
      statusTimer = setTimeout(() => {
        if (status.textContent === message) status.textContent = "";
      }, 2800);
    }
  }

  function showCombo(text) {
    if (!comboBanner || !text) return;
    clearTimeout(comboTimer);
    comboBanner.textContent = text;
    comboBanner.classList.remove("is-show");
    void comboBanner.offsetWidth;
    comboBanner.classList.add("is-show");
    comboTimer = setTimeout(() => comboBanner.classList.remove("is-show"), 2300);
  }

  function buildTopbar() {
    const brand = element("div", null, "ig-brand");
    brand.append(element("span", "Papiragram", "ig-brand__word ig-wordmark-font"));

    const themeBtn = element("button", null, "ig-icon-btn");
    themeBtn.type = "button";
    function updateTheme() {
      const dark = document.documentElement.dataset.theme === "dark";
      themeBtn.setAttribute("aria-label", dark ? "Ativar tema claro" : "Ativar tema escuro");
      themeBtn.title = dark ? "Ativar tema claro" : "Ativar tema escuro";
      themeBtn.replaceChildren(dark ? ICONS.sun() : ICONS.moon());
    }
    themeBtn.addEventListener("click", () => {
      if (window.mhMotion?.toggleTheme) window.mhMotion.toggleTheme(themeBtn, updateTheme);
      else {
        const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = nextTheme;
        localStorage.setItem("mh-estudos-theme", nextTheme);
        updateTheme();
      }
    });
    updateTheme();

    header.replaceChildren(brand, hud);
    return themeBtn;
  }

  const themeBtn = buildTopbar();

  const rouletteBtn = element("button", null, "ig-icon-btn ig-dice-btn");
  rouletteBtn.type = "button";
  rouletteBtn.id = "pg-official-roulette";
  rouletteBtn.setAttribute("aria-label", "Embaralhar questões na roleta");
  rouletteBtn.title = "Girar roleta";
  rouletteBtn.append(ICONS.dice());

  const hubBtn = element("button", null, "ig-icon-btn pg-hub-btn");
  hubBtn.type = "button";
  hubBtn.id = "pg-official-hub-btn";
  hubBtn.setAttribute("aria-label", "Abrir Progresso, Loja e Ligas");
  hubBtn.setAttribute("aria-haspopup", "dialog");
  hubBtn.setAttribute("aria-controls", "pg-hub-backdrop");
  hubBtn.title = "Progresso, Loja e Ligas";
  hubBtn.append(ICONS.grid());

  const filterBtn = element("button", null, "ig-icon-btn pg-filter-btn");
  filterBtn.type = "button";
  filterBtn.id = "pg-official-filter-btn";
  filterBtn.setAttribute("aria-label", "Montar feed personalizado");
  filterBtn.setAttribute("aria-haspopup", "dialog");
  filterBtn.setAttribute("aria-controls", "pg-filter-backdrop");
  filterBtn.title = "Montar feed personalizado";
  filterBtn.append(ICONS.sliders());

  function hasCustomFilters() {
    return Boolean(
      feedSource === "explore" && (
        page.mode !== "browse" ||
        page.difficultyTier ||
        page.disciplineId ||
        page.nodeId ||
        (page.disciplineIds && page.disciplineIds.length) ||
        (page.nodeIds && page.nodeIds.length)
      )
    );
  }

  function syncHubLinks() {
    if (!hubBackdrop) return;
    const vaultEl = document.getElementById("pg-vault");
    hubBtn.classList.toggle("has-alert", Boolean(vaultEl && !vaultEl.hidden));
    if (window.PAPIRAGRAM_LOCAL_ONBOARDING) {
      hubBackdrop.querySelectorAll("a.pg-hub-card").forEach(link => {
        const rawHref = link.getAttribute("href") || "";
        if (rawHref.startsWith("reels.html?acervo=1")) {
          link.hidden = true;
        } else if (/^(progresso|loja|ligas)\.html$/.test(rawHref)) {
          link.setAttribute("href", rawHref + "?teste-onboarding=1");
        }
      });
    }
  }
  function openHubSheet() {
    if (!hubBackdrop) return;
    syncHubLinks();
    hubBackdrop.hidden = false;
    hubCloseBtn?.focus();
  }
  function closeHubSheet() {
    if (!hubBackdrop) return;
    hubBackdrop.hidden = true;
    if (!hubBtn.hidden) hubBtn.focus();
  }
  hubBtn.addEventListener("click", openHubSheet);
  hubCloseBtn?.addEventListener("click", closeHubSheet);
  hubBackdrop?.addEventListener("click", event => { if (event.target === hubBackdrop) closeHubSheet(); });
  hubBackdrop?.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); closeHubSheet(); }
  });
  const vaultNode = document.getElementById("pg-vault");
  if (vaultNode && typeof MutationObserver === "function") {
    new MutationObserver(syncHubLinks).observe(vaultNode, { attributes: true, attributeFilter: ["hidden"] });
  }

  function makeHudPill(className, icon, text, title, onClick = null) {
    const pill = element(onClick ? "button" : "span", null, className);
    if (onClick) {
      pill.type = "button";
      pill.setAttribute("aria-haspopup", "dialog");
      pill.setAttribute("aria-controls", "pg-sheet-backdrop");
      pill.addEventListener("click", () => onClick(pill));
    }
    pill.title = title;
    pill.setAttribute("aria-label", title);
    pill.append(icon, element("span", text));
    return pill;
  }

  let achEngine = null;
  function progressPageHref() {
    return window.PAPIRAGRAM_LOCAL_ONBOARDING ? "progresso.html?teste-onboarding=1" : "progresso.html";
  }
  function openOfficialSheet(triggerEl) {
    if (!achEngine) return;
    achEngine.openSheet({
      triggerEl,
      totalXp: Number(profile?.total_xp || 0),
      sessionHits: batch.correct,
      sessionAnswered: batch.answered,
      remoteStreak: profile?.streak_count || 0,
      progressHref: progressPageHref()
    });
  }
  achEngine = window.mhPapiragramAchievements ? window.mhPapiragramAchievements.create({
    bannerEl: achBanner,
    sheetBackdropEl: document.getElementById("pg-sheet-backdrop"),
    sheetBodyEl: document.getElementById("pg-sheet-body"),
    sheetCloseEl: document.getElementById("btn-pg-sheet-close"),
    skipMeta: () => false,
    onMetaChange: () => { if (profile) updateHUD(); }
  }) : null;
  if (achBanner) achBanner.addEventListener("click", () => openOfficialSheet(achBanner));

  function updateHUD() {
    const immersive = app.classList.contains("is-auth") || app.classList.contains("is-setting-up");
    if (!profile || immersive) {
      hud.replaceChildren(themeBtn);
      if (progressBar) progressBar.hidden = true;
      return;
    }

    const studyCycle = !!current?.sandwich || pending.some(item => item.sandwich);
    const items = [];

    if (onboarding) {
      const done = Math.min(profile.trial_questions_limit, profile.lifetime_questions_count);
      const total = profile.trial_questions_limit || 10;
      items.push(makeHudPill(
        "ig-daily-count",
        ICONS.clipboard(),
        number(done) + "/" + number(total),
        number(done) + " de " + number(total) + " questões do lote inicial"
      ));
      if (progressBar) {
        progressBar.hidden = false;
        const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
        progressLabel.textContent = "Lote inicial · " + number(done) + "/" + number(total);
        progressFill.style.width = pct + "%";
      }
    } else {
      if (progressBar) progressBar.hidden = true;
      const xpTotal = Math.max(0, Math.floor(Number(profile.total_xp) || 0));
      const lvl = window.mhPapiragramUi?.computeLevel?.(xpTotal) || {
        level: 1 + Math.floor(xpTotal / 150),
        phase: "Fase de Entrada"
      };
      items.push(makeHudPill(
        "ig-daily-count is-xp",
        ICONS.zap(),
        "Nv. " + number(lvl.level) + " · " + number(profile.total_xp) + " XP",
        "Nível " + number(lvl.level) + " (" + lvl.phase + ") · " + number(profile.total_xp) + " XP acumulados · Abrir nível e conquistas",
        openOfficialSheet
      ));
    }

    const streakCount = Math.max(Number(profile.streak_count) || 0, achEngine ? achEngine.computeStreak() : 0);
    const streakVal = number(streakCount);
    items.push(makeHudPill(
      "ig-icon-btn ig-streak-pill" + (streakCount > 0 ? " is-lit" : ""),
      ICONS.flame(),
      streakVal,
      streakVal + " dias de ofensiva · Abrir ofensiva e conquistas",
      openOfficialSheet
    ));

    rouletteBtn.hidden = !planLoaded || onboarding || feedSource !== "for_you" || !profile.is_pro || studyCycle;
    rouletteBtn.disabled = false;
    if (!rouletteBtn.hidden) items.push(rouletteBtn);
    if (planLoaded && hubBackdrop) {
      syncHubLinks();
      items.push(hubBtn);
    }
    items.push(themeBtn);
    hud.replaceChildren(...items);

    tabs.forEach(tab => {
      tab.disabled = !planLoaded || studyCycle;
      const active = tab.dataset.feed === feedSource;
      tab.setAttribute("aria-pressed", String(active));
      if (tab.dataset.feed === "explore") {
        const locked = !profile.is_pro;
        tab.replaceChildren(document.createTextNode("Feed Personalizado"));
        if (locked) tab.append(ICONS.lock());
      }
    });

    if (linksBar && window.PAPIRAGRAM_LOCAL_ONBOARDING) {
      linksBar.hidden = !planLoaded;
      linksBar.querySelectorAll("a.pg-nav-pill").forEach(link => {
        const rawHref = link.getAttribute("href") || "";
        if (rawHref.startsWith("reels.html?acervo=1")) {
          link.hidden = true;
        } else if (/^(progresso|loja|ligas)\.html$/.test(rawHref)) {
          link.setAttribute("href", rawHref + "?teste-onboarding=1");
        }
      });
    }
    renderStories();
  }

  function renderEmptyState({ icon = ICONS.sparkles(), title, copy, metrics = null, actions = [], bodyBuilder = null }) {
    current = null;
    const wrap = element("div", null, "ig-empty-wrap");
    const card = element("div", null, "ig-empty-card");
    const ring = element("div", null, "ig-empty-ring");
    const inner = element("div", null, "ig-empty-ring-in");
    inner.append(icon);
    ring.append(inner);
    card.append(ring, element("h1", title, "pg-empty-title"));
    if (copy) card.append(element("p", copy, "pg-empty-copy"));
    if (metrics?.length) {
      const grid = element("div", null, "pg-summary-metrics");
      for (const [val, label] of metrics) {
        const box = element("div", null, "pg-summary-stat");
        box.append(element("strong", String(val)), element("span", label));
        grid.append(box);
      }
      card.append(grid);
    }
    if (bodyBuilder) bodyBuilder(card);
    if (actions.length) {
      const row = element("div", null, "pg-empty-actions");
      row.append(...actions);
      card.append(row);
    }
    wrap.append(card);
    deck.replaceChildren(wrap);
    updateHUD();
    return card;
  }

  function panel(title, message, action, extraActions = []) {
    app.classList.remove("is-setting-up", "is-auth");
    const actions = [];
    if (action) actions.push(action);
    actions.push(...extraActions);
    return renderEmptyState({ title, copy: message, actions });
  }

  function block(code, result = {}) {
    app.classList.remove("is-setting-up", "is-auth");
    const message = result.error || locks[code];
    const extra = [];
    const copyMap = {
      PRO_REQUIRED: "No Feed Personalizado você filtra por disciplina, tópico do edital, Caderno de Erros e Salvos para atacar direto o que caiu hoje no cursinho.",
      TRIAL_LIMIT_REACHED: "Em menos de 4 minutos você resolveu 10 questões de prova. Agora o algoritmo já sabe exatamente onde você perde pontos e o que revisar amanhã."
    };
    const ctaLabel = code === "TRIAL_LIMIT_REACHED" ? "Ver meu plano de aprovação" : "Desbloquear Feed Personalizado";
    if (feedSource === "explore") {
      const backBtn = button("Continuar no Para Você", () => switchFeed("for_you"));
      backBtn.className = "pg-empty-link";
      extra.push(backBtn);
    }

    const attempts = sequenceSteps.filter(step => step.is_trap && reinforcedSteps.has(step.step_order) &&
      outcomes.get(step.step_order) === false);
    const calibration = code === "TRIAL_LIMIT_REACHED" && outcomes.size === profile.trial_questions_limit ? {
      total: outcomes.size,
      correct: [...outcomes.values()].filter(Boolean).length,
      reinforced: attempts.length,
      recovered: attempts.filter(step => outcomes.get(step.step_order + 1) === true).length
    } : null;

    const notify = () => document.dispatchEvent(new CustomEvent("papiragram:access-blocked", {
      detail: { code, feedSource, result, calibration }
    }));

    const metrics = code === "TRIAL_LIMIT_REACHED" && outcomes.size ? [
      [number([...outcomes.values()].filter(Boolean).length) + "/" + number(outcomes.size), "Acertos"],
      [number(profile.total_xp), "XP"]
    ] : null;

    const cta = button(ctaLabel, notify, true);
    renderEmptyState({
      icon: code === "TRIAL_LIMIT_REACHED" ? ICONS.trophy() : ICONS.lock(),
      title: locks[code],
      copy: (message && message !== locks[code] && !/exclusivo do Papiragram Pro/i.test(message)) ? message : (copyMap[code] || message),
      metrics,
      actions: [cta, ...extra]
    });
    notify();
  }

  function selectField(label, values, selected) {
    const wrapper = element("div", null, "pg-official-field");
    const labelEl = element("span", label);
    const select = element("select", null, "pg-setup-sr");
    select.setAttribute("aria-label", label);
    const dropdown = element("div", null, "pg-dropdown");
    const btn = element("button", null, "pg-dropdown__btn");
    btn.type = "button";
    btn.setAttribute("aria-haspopup", "listbox");
    btn.setAttribute("aria-expanded", "false");
    const btnLabel = element("span", "");
    btn.append(btnLabel, ICONS.chevronDown());

    const menu = element("div", null, "pg-dropdown__menu");
    menu.setAttribute("role", "listbox");
    menu.hidden = true;

    function closeMenu() {
      menu.hidden = true;
      btn.setAttribute("aria-expanded", "false");
    }

    function syncMenu() {
      const opts = [...select.options];
      const active = opts.find(opt => opt.value === select.value) || opts[0];
      btnLabel.textContent = active ? active.textContent : "";
      menu.replaceChildren(...opts.map(opt => {
        const item = element("button", null, "pg-dropdown__opt");
        item.type = "button";
        item.setAttribute("role", "option");
        const isSel = opt.value === select.value;
        item.setAttribute("aria-selected", String(isSel));
        item.append(element("span", opt.textContent));
        if (isSel) item.append(ICONS.check());
        item.addEventListener("click", () => {
          const changed = select.value !== opt.value;
          select.value = opt.value;
          syncMenu();
          closeMenu();
          if (changed) select.dispatchEvent(new Event("change"));
        });
        return item;
      }));
    }

    for (const [value, name] of values) {
      const option = element("option", name);
      option.value = value;
      select.append(option);
    }
    select.value = selected;
    syncMenu();

    btn.addEventListener("click", event => {
      event.stopPropagation();
      const willOpen = menu.hidden;
      controls.querySelectorAll(".pg-dropdown__menu").forEach(m => {
        m.hidden = true;
        m.previousElementSibling?.setAttribute("aria-expanded", "false");
      });
      menu.hidden = !willOpen;
      btn.setAttribute("aria-expanded", String(willOpen));
    });

    document.addEventListener("click", event => {
      if (!dropdown.contains(event.target)) closeMenu();
    });

    dropdown.append(btn, menu);
    wrapper.append(labelEl, select, dropdown);
    return { wrapper, select, sync: syncMenu };
  }

  function setupChoice(name, value, title, detail, iconName, selected, tone, badgeText) {
    const card = element("label", null, "pg-setup-choice");
    if (tone) card.dataset.tone = tone;
    const input = element("input");
    input.type = "radio";
    input.name = name;
    input.value = value;
    input.checked = selected;

    const badge = element("span", null, "pg-setup-choice-badge");
    badge.append(setupIcon(iconName));

    const copy = element("span", null, "pg-setup-choice-copy");
    const titleRow = element("span", null, "pg-setup-choice-title");
    titleRow.append(element("strong", title));
    if (badgeText) titleRow.append(element("span", badgeText, "pg-setup-rec-pill"));
    copy.append(titleRow);
    if (detail) copy.append(element("span", detail, "pg-setup-choice-detail"));

    const marker = element("span", null, "pg-setup-marker");
    marker.append(setupIcon("Check"));
    card.append(input, badge, copy, marker);
    return card;
  }

  async function setup() {
    tabs.forEach(tab => { tab.disabled = true; });
    const templateList = await all(api.listExamTemplates);
    current = null;
    app.classList.remove("is-auth");
    app.classList.add("is-setting-up");
    updateHUD();

    const slide = element("div", null, "ig-slide");
    const article = element("article", null, "ig-card pg-setup");
    const form = element("form", null, "pg-setup-form");

    const head = element("header", null, "pg-setup-head");
    const progress = element("ol", null, "pg-setup-steps");
    progress.setAttribute("aria-label", "Progresso da configuração");
    const stepMeta = [["Carreira", "Compass"], ["Edital", "FileText"], ["Meta", "Target"], ["Teste", "Zap"]];
    const stepItems = stepMeta.map(([label, icon]) => {
      const item = element("li", null, "ig-story");
      const ring = element("span", null, "ig-story__ring");
      const inner = element("span", null, "ig-story__inner");
      inner.append(setupIcon(icon));
      ring.append(inner);
      item.append(ring, element("span", label, "ig-story__lbl"));
      progress.append(item);
      return { item, inner, icon };
    });
    head.append(progress);

    const titles = [
      "Qual carreira você quer seguir?",
      "Qual edital você está mirando?",
      "Quanto tempo de rolagem vira preparação?",
      "Antes de tudo, um teste rápido de nível."
    ];
    const captions = [
      "Escolha sua área para filtrarmos os editais certos pro seu estudo.",
      "Seu edital define os assuntos e a sequência inicial de revisão.",
      "10 minutos no celular sem rumo não mudam sua nota. Esse mesmo tempo aqui vira dezenas de questões resolvidas por semana.",
      "Você vai resolver 10 questões básicas destas matérias para experimentar o Papiragram e aferirmos seu nível atual:"
    ];

    const stepLabel = element("p", null, "ig-prompt-tag");
    const title = element("h1");
    title.tabIndex = -1;
    const caption = element("p", null, "pg-setup-caption");
    const hero = element("div", null, "pg-setup-hero");
    hero.append(stepLabel, title, caption);

    const options = element("fieldset", null, "pg-setup-options");
    const description = element("legend", null, "pg-setup-sr");
    options.append(description);

    const showAll = element("input");
    showAll.type = "checkbox";
    const allLabel = element("label", null, "pg-setup-filter");
    allLabel.append(showAll, element("span", "Ver todos os editais"));

    const empty = element("p", "Nenhum edital nesta carreira. Marque \"Ver todos os editais\" para continuar.", "pg-setup-empty");
    const errorStatus = element("p", null, "pg-setup-error");
    errorStatus.setAttribute("role", "status");

    const scrollBody = element("div", null, "pg-setup-scroll");
    scrollBody.append(hero, options, allLabel, empty, errorStatus);

    const footer = element("footer", null, "ig-post-foot pg-setup-actions");
    const back = element("button", null, "pg-setup-back");
    back.type = "button";
    back.append(setupIcon("ArrowLeft"), element("span", "Voltar"));
    back.addEventListener("click", () => {
      if (!busy && step > 0) { step--; showStep(true); }
    });

    const submit = element("button", null, "ig-demo-btn pg-setup-next");
    submit.type = "submit";
    footer.append(back, submit);

    form.append(head, scrollBody, footer);
    article.append(form);
    slide.append(article);
    deck.replaceChildren(slide);

    let step = 0;
    const chosen = {
      career: profile.career_group || "",
      exam: profile.active_exam_template_id || "",
      goal: String(profile.daily_goal || 15)
    };
    const careers = [
      ["policial", "Policial", "PF, PRF, PC, PM e Delta", "ShieldCheck", null, null],
      ["tribunais", "Tribunais", "TJ, TRT, TRE, TRF e MP", "Landmark", null, null],
      ["fiscal", "Fiscal", "Receita, SEFAZ e ISS", "Calculator", null, null],
      ["geral", "Geral", "INSS, Bancos e Administrativos", "BookOpen", null, null]
    ];
    const goals = [
      ["5", "5 min/dia = 5 questões", "150 questões no mês para manter o ritmo", "Leaf", null, null],
      ["15", "12 min/dia = 15 questões", "450 questões no mês na fila ou no ônibus", "Target", null, "Recomendado"],
      ["30", "25 min/dia = 30 questões", "900 questões no mês para acelerar a posse", "Zap", null, null]
    ];

    const subjectsPreview = [
      ["Português", "Uso da crase, vírgula e concordância básica", "BookOpen"],
      ["Direito Constitucional", "Direitos fundamentais e garantias na Constituição", "Scale"],
      ["Direito Administrativo", "Poderes e atos da Administração Pública", "Landmark"]
    ];

    function renderOptions() {
      empty.hidden = true;
      allLabel.hidden = step !== 1 || chosen.career === "geral";
      options.dataset.step = String(step);
      if (step === 3) {
        const list = element("div", null, "pg-setup-preview-list");
        for (const [name, detail, icon] of subjectsPreview) {
          const row = element("div", null, "pg-setup-preview-item");
          const badge = element("span", null, "pg-setup-choice-badge");
          badge.append(setupIcon(icon));
          const copy = element("div", null, "pg-setup-choice-copy");
          copy.append(
            element("span", name, "pg-setup-choice-title"),
            element("span", detail, "pg-setup-choice-detail")
          );
          row.append(badge, copy);
          list.append(row);
        }
        const note = element("p", "São 10 questões rápidas. Se errar alguma, a gente explica na hora para você fixar.", "pg-setup-preview-note");
        options.replaceChildren(description, list, note);
        submit.disabled = false;
        return;
      }
      const key = ["career", "exam", "goal"][step];
      let choices = step === 0 ? careers : goals;
      if (step === 1) {
        choices = templateList
          .filter(item => showAll.checked || chosen.career === "geral" || item.career_group === chosen.career)
          .map(item => [
            item.id,
            item.title,
            careers.find(career => career[0] === item.career_group)?.[1] || "Edital",
            "FileText",
            "blue",
            null
          ]);
        if (!choices.some(choice => choice[0] === chosen.exam)) chosen.exam = choices[0]?.[0] || "";
        empty.hidden = choices.length > 0;
      }
      options.replaceChildren(
        description,
        ...choices.map(([value, label, detail, icon, tone, badge]) =>
          setupChoice(key, value, label, detail, icon, chosen[key] === value, tone, badge))
      );
      submit.disabled = !chosen[key];
    }

    function showStep(focus = false) {
      stepLabel.textContent = "Etapa " + (step + 1) + " de " + stepItems.length;
      stepItems.forEach(({ item, inner, icon }, index) => {
        const state = index < step ? "done" : index === step ? "active" : "pending";
        item.dataset.state = state;
        if (index === step) item.setAttribute("aria-current", "step");
        else item.removeAttribute("aria-current");
        inner.replaceChildren(setupIcon(state === "done" ? "Check" : icon));
      });
      title.textContent = titles[step];
      caption.textContent = captions[step];
      description.textContent = stepMeta[step][0];
      submit.replaceChildren(
        document.createTextNode(step === 3 ? "Começar teste rápido" : "Continuar"),
        setupIcon("ArrowRight")
      );
      back.hidden = step === 0;
      errorStatus.textContent = "";
      renderOptions();
      scrollBody.scrollTop = 0;
      if (focus) title.focus({ preventScroll: true });
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        for (const node of [hero, options]) {
          node.getAnimations().forEach(animation => animation.cancel());
          node.animate(
            [{ opacity: 0.7, transform: "translateY(8px)" }, { opacity: 1, transform: "translateY(0)" }],
            { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
          );
        }
      }
    }

    let autoAdvanceTimer;
    options.addEventListener("change", event => {
      const input = event.target;
      if (input.type !== "radio" || !input.checked) return;
      chosen[input.name] = input.value;
      submit.disabled = false;
      const choiceCard = input.closest(".pg-setup-choice");
      if (choiceCard && window.mhMotion?.pop) window.mhMotion.pop(choiceCard, "pop");
      if (step === 0 && input.name === "career") {
        clearTimeout(autoAdvanceTimer);
        autoAdvanceTimer = setTimeout(() => {
          if (step === 0 && !busy) {
            step = 1;
            showStep(true);
          }
        }, 170);
      }
    });
    showAll.addEventListener("change", renderOptions);
    showStep();

    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (busy || submit.disabled) return;
      if (step < 3) {
        step++;
        showStep(true);
        return;
      }
      busy = true;
      const fields = [...form.elements];
      fields.forEach(field => { field.disabled = true; });
      submit.textContent = "Montando seu plano…";
      errorStatus.textContent = "";
      try {
        await api.setCareerGroup(chosen.career);
        const result = await api.updateOnboardingPreferences({
          examTemplateId: chosen.exam,
          dailyGoal: Number(chosen.goal)
        });
        if (!result.success) throw failure(result);
        Object.assign(profile, result, { career_group: chosen.career });
        await openFeed();
      } catch (error) {
        fields.forEach(field => { field.disabled = false; });
        showStep();
        errorStatus.textContent = error.status ? network : error.message;
      } finally { busy = false; }
    });
  }

  function entry(card, extra = {}) { return { card, ...extra }; }

  function undefeatedThroughFive() {
    return [1, 2, 3, 4, 5].every(step => outcomes.get(step) === true);
  }

  async function sequenceHistory(references) {
    const ids = [...new Set(references.flatMap(step => [step.card_id, step.reinforcement_card_id, step.bonus_card_id]).filter(Boolean))];
    const latest = new Map();
    if (!ids.length) return latest;
    const history = await api.listCardInteractions({ cardIds: ids, feedSource: "for_you", limit: 100 });
    for (const row of history) if (!latest.has(row.card_id)) latest.set(row.card_id, row);
    return latest;
  }

  function readSequenceOutcomes(references, latest) {
    outcomes = new Map();
    sequenceSteps = references;
    reinforcedSteps = new Set();
    for (const step of references) {
      const answer = latest.get(step.card_id);
      if (typeof answer?.is_correct === "boolean") outcomes.set(step.step_order, answer.is_correct);
      if (latest.has(step.reinforcement_card_id)) reinforcedSteps.add(step.step_order);
    }
  }

  async function restoreSequence(steps) {
    const references = steps.map(step => ({
      step_order: step.step_order,
      is_trap: step.is_trap,
      card_id: step.card.id,
      reinforcement_card_id: step.reinforcement_card?.id,
      bonus_card_id: step.bonus_card?.id
    }));
    const latest = steps.some(step => step.already_answered) ? await sequenceHistory(references) : new Map();
    readSequenceOutcomes(references, latest);
    const first = steps.find(step => !outcomes.has(step.step_order));
    let validationStep;
    if (outcomes.size) {
      const previous = steps.find(step => step.step_order === first?.step_order - 1);
      if (previous && outcomes.has(previous.step_order)) {
        const nextCard = outcomes.get(previous.step_order) === false ? previous.reinforcement_card
          : previous.step_order === 5 && undefeatedThroughFive() ? previous.bonus_card : null;
        if (nextCard && outcomes.get(previous.step_order) === false) validationStep = first.step_order;
        if (nextCard && !latest.has(nextCard.id)) pending.push(entry(nextCard, {
          sandwich: true, reinforcesStep: outcomes.get(previous.step_order) === false ? previous.step_order : null
        }));
      }
    }
    pending.push(...steps.filter(step => !outcomes.has(step.step_order)).map(step => entry(step.card, {
      step, sandwich: step.step_order === validationStep
    })));
    if (batch.cards === 0 && summaries.length === 0) {
      batch.cards = outcomes.size % 10;
      batch.questions = batch.cards;
      batch.correct = [...outcomes.values()].filter(Boolean).length;
    }
  }

  function showToast(message, tone = "info", duration = 3600) {
    if (!message) return;
    if (typeof window.mhEstudosShowToast === "function") {
      window.mhEstudosShowToast(message, tone, duration);
    } else {
      showStatus(message);
    }
  }

  function renderProTip() {
    const existing = app.querySelector(".pg-pro-tip");
    existing?.remove();
    let pendingTip = false;
    try { pendingTip = localStorage.getItem("mh-estudos-pro-tip-pending") === "1"; } catch (e) {}
    if (!profile?.is_pro || !pendingTip || feedSource !== "for_you") return;
    try { localStorage.removeItem("mh-estudos-pro-tip-pending"); } catch (e) {}
    showToast("Modo Pro ativo: treino livre e Feed Personalizado liberados.", "ok", 3800);
  }

  function storyInitials(name) {
    const words = String(name || "").replace(/^Direito\s+/i, "").split(/\s+/).filter(Boolean);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    return (words[0] || "PI").slice(0, 2).toUpperCase();
  }

  function storyShortLabel(name) {
    return String(name || "").replace(/^Direito\s+/i, "").split(/\s+/)[0];
  }

  function renderStories() {
    if (!storiesBar || !profile) return;
    const immersive = app.classList.contains("is-auth") || app.classList.contains("is-setting-up");
    if (!profile.is_pro || immersive || feedSource === "explore") {
      storiesBar.hidden = true;
      return;
    }
    storiesBar.hidden = false;

    const discIds = [...new Set(study.topics().map(topic => topic.discipline_id))];
    const disciplines = discIds.length
      ? discIds.map(id => ({ id, name: study.node(id)?.name || "Matéria" }))
      : [
          { id: null, name: "Português" },
          { id: null, name: "Direito Constitucional" },
          { id: null, name: "Direito Administrativo" }
        ];

    const isSavedActive = feedSource === "explore" && page.mode === "saved";
    const activeDisc = feedSource === "explore" && !isSavedActive && (!page.nodeIds?.length && (page.disciplineIds?.length === 1 || page.disciplineId))
      ? (page.disciplineIds?.[0] || page.disciplineId)
      : null;
    const isMixActive = !isSavedActive && !activeDisc && !(feedSource === "explore" && (page.nodeIds?.length || (page.disciplineIds?.length || 0) > 1));

    const items = [
      { key: "mix", inner: "ALL", label: "Mistura", title: "Todas as matérias misturadas", active: isMixActive },
      { key: "saved", inner: ICONS.bookmark(), label: "Salvos", title: "Posts salvos", active: isSavedActive },
      ...disciplines.map(d => ({
        key: "disc",
        id: d.id,
        inner: storyInitials(d.name),
        label: storyShortLabel(d.name),
        title: d.name,
        active: Boolean(d.id && activeDisc === d.id)
      }))
    ];

    storiesBar.replaceChildren(...items.map(it => {
      const btn = element("button", null, "ig-story");
      btn.type = "button";
      btn.title = it.title;
      btn.setAttribute("aria-pressed", String(it.active));

      const ring = element("span", null, "ig-story__ring");
      const inner = element("span", null, "ig-story__inner");
      if (it.key === "disc") applyAvatarStyle(inner, it.title);
      if (typeof it.inner === "string") inner.textContent = it.inner;
      else inner.append(it.inner);
      ring.append(inner);
      btn.append(ring, element("span", it.label, "ig-story__lbl"));

      btn.addEventListener("click", () => {
        if (busy) return;
        const studyCycle = !!current?.sandwich || pending.some(entryItem => entryItem.sandwich);
        if (studyCycle) return;
        if (it.key === "mix") {
          page = { ...page, mode: "browse", disciplineId: null, nodeId: null, disciplineIds: [], nodeIds: [], offset: 0 };
          if (feedSource !== "for_you") switchFeed("for_you");
          else renderStories();
          return;
        }
        if (!profile.is_pro) {
          block("PRO_REQUIRED");
          return;
        }
        if (it.key === "saved") {
          page = { ...page, mode: "saved", disciplineId: null, nodeId: null, disciplineIds: [], nodeIds: [], offset: 0 };
          switchFeed("explore");
          return;
        }
        if (it.id) {
          page = { ...page, mode: "browse", disciplineId: it.id, nodeId: null, disciplineIds: [it.id], nodeIds: [], offset: 0 };
          switchFeed("explore");
        }
      });
      return btn;
    }));
  }

  async function openFeed() {
    if (!profile.active_exam_template_id || !profile.career_group) return setup();
    app.classList.remove("is-auth", "is-setting-up");
    showStatus("");
    tabs.forEach(tab => { tab.disabled = false; });
    if (!planLoaded) {
      await study.load(profile.active_exam_template_id);
      planLoaded = true;
    }
    await study.activate();
    const target = new URLSearchParams(window.location.search);
    if (target.get("feed") === "explore") {
      const nodeId = target.get("topic");
      if (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(nodeId ?? "")) {
        const topic = study.topics().find(node => node.node_id === nodeId);
        page = { ...page, mode: "browse", nodeId, disciplineId: topic?.discipline_id || null };
        return loadFeed("explore");
      }
    }
    await loadFeed("for_you");
    renderProTip();
  }

  async function loadFeed(source) {
    feedSource = source;
    current = null;
    pending = [];
    exhausted = false;
    onboarding = false;
    updateHUD();
    if (source === "explore") {
      renderExploreControls();
      page.offset = 0;
      return advance();
    }
    controls.replaceChildren();
    if (profile.lifetime_questions_count < profile.trial_questions_limit) {
      const sequence = await api.getOnboardingSequence({ examTemplateId: profile.active_exam_template_id });
      if (!sequence.success) throw failure(sequence);
      profile.lifetime_questions_count = sequence.lifetime_questions_count;
      profile.trial_questions_limit = sequence.trial_questions_limit;
      onboarding = sequence.is_onboarding_active;
      if (onboarding && !sequence.steps.length) {
        return panel(
          "Seu primeiro lote está chegando",
          "A trilha deste edital ainda está sendo preparada.",
          button("Buscar trilha", () => switchFeed("for_you"), true)
        );
      }
      if (onboarding) await restoreSequence(sequence.steps);
    }
    if (!profile.is_pro && !onboarding) {
      if (outcomes.size !== profile.trial_questions_limit) {
        try {
          const references = await api.listOnboardingReferences(profile.active_exam_template_id);
          readSequenceOutcomes(references, await sequenceHistory(references));
        } catch (error) { /* O acesso continua bloqueado pelo limite oficial. */ }
      }
      return block("TRIAL_LIMIT_REACHED");
    }
    return advance();
  }

  async function switchFeed(source) {
    if (busy || !profile?.active_exam_template_id || (source !== feedSource &&
      (current?.sandwich || pending.some(item => item.sandwich)))) return;
    const enteringExplore = source === "explore" && feedSource !== "explore";
    busy = true;
    showStatus("Carregando cards…", true);
    try {
      await loadFeed(source);
      showStatus("");
      if (enteringExplore && profile?.is_pro && !hasCustomFilters() && !explorePromptShown) {
        explorePromptShown = true;
        openFilterModal();
      }
    } catch (error) {
      panel("O feed não abriu", network, button("Tentar de novo", () => switchFeed(source), true));
      showStatus("");
    } finally { busy = false; }
  }

  function closeFilterModal() {
    if (!filterBackdrop) return;
    filterBackdrop.hidden = true;
    if (!filterBtn.hidden) filterBtn.focus();
  }

  function openFilterModal() {
    if (!filterBackdrop || !filterBody || !filterFooter || !planLoaded) return;
    if (!profile?.is_pro) return block("PRO_REQUIRED");

    const allCatalog = (typeof study.allTopics === "function" ? study.allTopics() : study.topics()) || [];
    const topicMeta = new Map(allCatalog.map(t => [t.node_id, t]));

    let draftMode = page.mode || "browse";
    let draftTier = page.difficultyTier || "";
    let searchQuery = "";
    const selectedNodes = new Set(page.nodeIds || (page.nodeId ? [page.nodeId] : []));
    const initialDiscs = new Set(page.disciplineIds || (page.disciplineId ? [page.disciplineId] : []));
    for (const dId of initialDiscs) {
      allCatalog.filter(t => t.discipline_id === dId).forEach(t => selectedNodes.add(t.node_id));
    }
    const expandedDiscs = new Set();
    for (const nid of selectedNodes) {
      const dId = topicMeta.get(nid)?.discipline_id;
      if (dId) expandedDiscs.add(dId);
    }

    const tiers = [
      ["", "Todos os estilos"],
      ["letra_lei", "Aquecimento"],
      ["lei_seca_modificada", "Caça-Pegadinha"],
      ["cebraspe", "Padrão CEBRASPE"],
      ["fgv", "Padrão FGV"],
      ["fcc_outras", "Padrão FCC"]
    ];

    function normalizeSearch(value) {
      return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    }

    const discIds = [...new Set(allCatalog.map(topic => topic.discipline_id))];
    const modeBtns = new Map();
    const tierBtns = new Map();

    filterBody.replaceChildren();

    const modeSec = element("section", null, "pg-filter-sec");
    const modeHead = element("div", null, "pg-filter-sec-head");
    modeHead.append(element("h3", "Tipo de conteúdo", "pg-filter-sec-title"));
    const modePills = element("div", null, "pg-filter-pills");
    for (const [val, label] of Object.entries(modes)) {
      const pill = element("button", label, "pg-filter-pill");
      pill.type = "button";
      pill.addEventListener("click", () => { draftMode = val; syncOptionPills(); });
      modeBtns.set(val, pill);
      modePills.append(pill);
    }
    modeSec.append(modeHead, modePills);

    const tierSec = element("section", null, "pg-filter-sec");
    const tierHead = element("div", null, "pg-filter-sec-head");
    tierHead.append(element("h3", "Estilo de cobrança", "pg-filter-sec-title"));
    const tierPills = element("div", null, "pg-filter-pills");
    for (const [val, label] of tiers) {
      const pill = element("button", label, "pg-filter-pill");
      pill.type = "button";
      pill.addEventListener("click", () => { draftTier = val; syncOptionPills(); });
      tierBtns.set(val, pill);
      tierPills.append(pill);
    }
    tierSec.append(tierHead, tierPills);

    const discSec = element("section", null, "pg-filter-sec");
    const discHead = element("div", null, "pg-filter-sec-head");
    discHead.append(element("h3", "Matérias e Tópicos", "pg-filter-sec-title"));
    const toggleAll = element("button", "", "pg-filter-clear-link");
    toggleAll.type = "button";
    discHead.append(toggleAll);

    const searchWrap = element("div", null, "pg-filter-search");
    const searchIco = element("span", null, "pg-filter-search-ico");
    searchIco.append(ICONS.search());
    const searchInput = element("input", null, "pg-filter-search-input");
    searchInput.type = "search";
    searchInput.placeholder = "Buscar matéria ou tópico...";
    searchInput.setAttribute("aria-label", "Buscar matéria ou tópico");
    const searchClear = element("button", "×", "pg-filter-search-clear");
    searchClear.type = "button";
    searchClear.setAttribute("aria-label", "Limpar busca");
    searchClear.hidden = true;
    searchWrap.append(searchIco, searchInput, searchClear);

    const discList = element("div", null, "pg-filter-disc-list");
    discSec.append(discHead, searchWrap, discList);
    filterBody.append(modeSec, tierSec, discSec);

    const clearBtn = element("button", "Limpar", "mh-btn mh-btn--quiet");
    clearBtn.type = "button";
    const applyBtn = element("button", "", "ig-demo-btn");
    applyBtn.type = "button";
    filterFooter.replaceChildren(clearBtn, applyBtn);

    function syncOptionPills() {
      modeBtns.forEach((pill, val) => pill.setAttribute("aria-pressed", String(draftMode === val)));
      tierBtns.forEach((pill, val) => pill.setAttribute("aria-pressed", String(draftTier === val)));
    }

    function syncActions() {
      toggleAll.textContent = selectedNodes.size ? "Limpar seleção (" + number(selectedNodes.size) + ")" : "Selecionar tudo";
      applyBtn.textContent = selectedNodes.size
        ? "Montar feed (" + number(selectedNodes.size) + (selectedNodes.size === 1 ? " tópico)" : " tópicos)")
        : "Aplicar ao feed";
    }

    function renderDiscList() {
      discList.replaceChildren();
      const q = normalizeSearch(searchQuery);
      searchClear.hidden = !q;
      let renderedGroups = 0;

      for (const dId of discIds) {
        const dName = study.node(dId)?.name || "Disciplina";
        const dTopics = allCatalog.filter(t => t.discipline_id === dId);
        const discMatches = q ? normalizeSearch(dName).includes(q) : false;
        const matchingTopics = q
          ? dTopics.filter(row => normalizeSearch(study.node(row.node_id)?.name).includes(q))
          : dTopics;
        const visibleTopics = q ? (matchingTopics.length ? matchingTopics : (discMatches ? dTopics : [])) : dTopics;
        if (q && !visibleTopics.length) continue;

        renderedGroups += 1;
        const pickedCount = dTopics.filter(t => selectedNodes.has(t.node_id)).length;
        const allPicked = dTopics.length > 0 && pickedCount === dTopics.length;
        const isOpen = Boolean(q) || expandedDiscs.has(dId);

        const card = element("div", null, "pg-filter-disc" + (pickedCount ? " has-selected" : "") + (isOpen ? " is-open" : ""));
        const head = element("div", null, "pg-filter-disc-head");

        const toggleBtn = element("button", null, "pg-filter-disc-toggle");
        toggleBtn.type = "button";
        toggleBtn.setAttribute("aria-expanded", String(isOpen));
        const av = element("span", storyInitials(dName), "pg-filter-disc-av");
        applyAvatarStyle(av, dName);
        const titleWrap = element("span", null, "pg-filter-disc-meta");
        titleWrap.append(element("span", dName, "pg-filter-disc-title"));
        const subText = pickedCount
          ? number(pickedCount) + " de " + number(dTopics.length) + " selecionados"
          : number(dTopics.length) + (dTopics.length === 1 ? " tópico" : " tópicos");
        titleWrap.append(element("span", subText, "pg-filter-disc-count"));
        const chev = element("span", null, "pg-filter-disc-chev");
        chev.append(ICONS.chevronDown());
        toggleBtn.append(av, titleWrap, chev);
        toggleBtn.addEventListener("click", () => {
          if (q) return;
          if (expandedDiscs.has(dId)) expandedDiscs.delete(dId);
          else expandedDiscs.add(dId);
          renderDiscList();
        });

        const allBtn = element("button", allPicked ? "Tudo (" + number(dTopics.length) + ")" : (pickedCount ? number(pickedCount) + "/" + number(dTopics.length) : "Toda a matéria"), "pg-filter-disc-all");
        allBtn.type = "button";
        allBtn.setAttribute("aria-pressed", String(allPicked));
        allBtn.addEventListener("click", () => {
          if (allPicked) dTopics.forEach(t => selectedNodes.delete(t.node_id));
          else {
            dTopics.forEach(t => selectedNodes.add(t.node_id));
            expandedDiscs.add(dId);
          }
          renderDiscList();
          syncActions();
        });
        head.append(toggleBtn, allBtn);
        card.append(head);

        if (isOpen) {
          const topicGrid = element("div", null, "pg-filter-topic-grid");
          for (const row of visibleTopics) {
            const tName = study.node(row.node_id)?.name || "Tópico";
            const memory = study.memory(row.node_id);
            const statusLbl = memory?.needs_sandwich_reinforcement ? "Ponto Crítico"
              : memory?.focus_state === "mastered" ? "Consolidado"
              : memory?.reps ? "Em Fixação" : "";
            const chip = element("button", null, "pg-topic-chip");
            chip.type = "button";
            chip.setAttribute("aria-pressed", String(selectedNodes.has(row.node_id)));
            chip.append(element("span", tName));
            if (statusLbl) chip.append(element("span", statusLbl, "pg-topic-chip-tag"));
            chip.addEventListener("click", () => {
              if (selectedNodes.has(row.node_id)) selectedNodes.delete(row.node_id);
              else selectedNodes.add(row.node_id);
              renderDiscList();
              syncActions();
            });
            topicGrid.append(chip);
          }
          card.append(topicGrid);
        }

        discList.append(card);
      }

      if (!renderedGroups) {
        const empty = element("div", null, "pg-filter-empty");
        empty.append(element("p", q ? "Nenhuma matéria ou tópico encontrado para \"" + searchQuery.trim() + "\"." : "Nenhuma matéria disponível."));
        if (q) {
          const resetBtn = element("button", "Limpar busca", "pg-filter-clear-link");
          resetBtn.type = "button";
          resetBtn.addEventListener("click", () => {
            searchQuery = "";
            searchInput.value = "";
            renderDiscList();
            searchInput.focus();
          });
          empty.append(resetBtn);
        }
        discList.append(empty);
      }
    }

    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value;
      renderDiscList();
    });
    searchClear.addEventListener("click", () => {
      searchQuery = "";
      searchInput.value = "";
      renderDiscList();
      searchInput.focus();
    });

    toggleAll.addEventListener("click", () => {
      if (selectedNodes.size) selectedNodes.clear();
      else allCatalog.forEach(t => selectedNodes.add(t.node_id));
      renderDiscList();
      syncActions();
    });

    clearBtn.addEventListener("click", () => {
      draftMode = "browse";
      draftTier = "";
      searchQuery = "";
      searchInput.value = "";
      selectedNodes.clear();
      expandedDiscs.clear();
      syncOptionPills();
      renderDiscList();
      syncActions();
    });

    applyBtn.addEventListener("click", () => {
      const nodeIds = [...selectedNodes];
      const discIdsSel = [...new Set(nodeIds.map(nid => topicMeta.get(nid)?.discipline_id).filter(Boolean))];
      page = {
        mode: draftMode,
        disciplineId: discIdsSel.length === 1 && nodeIds.length === allCatalog.filter(t => t.discipline_id === discIdsSel[0]).length ? discIdsSel[0] : null,
        nodeId: nodeIds.length === 1 ? nodeIds[0] : null,
        disciplineIds: discIdsSel,
        nodeIds,
        difficultyTier: draftTier || null,
        limit: 20,
        offset: 0
      };
      closeFilterModal();
      switchFeed("explore");
    });

    syncOptionPills();
    renderDiscList();
    syncActions();
    filterBackdrop.hidden = false;
    filterCloseBtn?.focus();
  }

  filterBtn.addEventListener("click", openFilterModal);
  filterCloseBtn?.addEventListener("click", closeFilterModal);
  filterBackdrop?.addEventListener("click", event => { if (event.target === filterBackdrop) closeFilterModal(); });
  filterBackdrop?.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); closeFilterModal(); }
  });

  function describeExploreFilter() {
    const parts = [];
    if (page.mode === "saved") parts.push("Salvos");
    else if (page.mode === "errors") parts.push("Caderno de Erros");
    else if (page.mode === "light_review") parts.push("Revisão Leve");
    const discIds = page.disciplineIds?.length ? page.disciplineIds : (page.disciplineId ? [page.disciplineId] : []);
    const nodeIds = page.nodeIds?.length ? page.nodeIds : (page.nodeId ? [page.nodeId] : []);
    if (nodeIds.length === 1) {
      const n = study.node(nodeIds[0]);
      if (n?.name) parts.push(n.name);
    } else if (discIds.length) {
      const names = discIds.map(id => study.node(id)?.name).filter(Boolean);
      if (names.length === 1) parts.push(names[0]);
      else if (names.length > 1) parts.push(names[0] + " +" + (names.length - 1));
      if (nodeIds.length > 1) parts.push(number(nodeIds.length) + " tópicos");
    }
    if (!parts.length) return "Mistura geral · Toque para escolher matérias";
    return parts.join(" · ") + " · Treino livre";
  }

  function renderExploreControls() {
    app.querySelector(".pg-pro-tip")?.remove();
    try { localStorage.removeItem("mh-estudos-pro-tip-pending"); } catch (e) {}
    const strip = element("div", null, "pg-explore-strip");
    const copy = element("button", null, "pg-explore-strip-copy");
    copy.type = "button";
    copy.addEventListener("click", openFilterModal);
    const ico = element("span", null, "pg-explore-strip-ico");
    ico.append(ICONS.sliders());
    const text = element("span", describeExploreFilter(), "pg-explore-strip-text");
    copy.append(ico, text);
    const cta = element("button", hasCustomFilters() ? "Editar" : "Montar feed", "pg-explore-strip-btn");
    cta.type = "button";
    cta.addEventListener("click", openFilterModal);
    strip.append(copy, cta);
    controls.replaceChildren(strip);
  }

  function animateTransition(nextSlide) {
    const prevSlide = deck.querySelector(".ig-slide");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!prevSlide || reduced) {
      deck.replaceChildren(nextSlide);
      return;
    }
    const h = stage.clientHeight || 600;
    animating = true;
    nextSlide.style.transform = "translate3d(0, " + h + "px, 0)";
    deck.append(nextSlide);
    void nextSlide.offsetHeight;
    prevSlide.style.transition = "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)";
    nextSlide.style.transition = "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)";
    prevSlide.style.transform = "translate3d(0, " + (-h) + "px, 0)";
    nextSlide.style.transform = "translate3d(0, 0, 0)";
    setTimeout(() => {
      prevSlide.remove();
      nextSlide.style.transition = "";
      animating = false;
    }, 280);
  }

  async function advance({ reshuffle = false, animate = true } = {}) {
    if (!pending.length && feedSource === "explore" && !exhausted) {
      let result;
      if (!window.PAPIRAGRAM_LOCAL_ONBOARDING && (page.nodeIds?.length > 1 || page.disciplineIds?.length > 1)) {
        const targets = page.nodeIds?.length ? page.nodeIds : page.disciplineIds;
        const perTarget = Math.max(4, Math.ceil(page.limit / targets.length));
        const batches = await Promise.all(targets.map(targetId => api.getExploreFeed({
          mode: page.mode,
          disciplineId: page.nodeIds?.length ? null : targetId,
          nodeId: page.nodeIds?.length ? targetId : null,
          difficultyTier: page.difficultyTier,
          limit: perTarget,
          offset: Math.floor(page.offset / targets.length)
        })));
        const blocked = batches.find(b => !b.success && locks[b.code]);
        if (blocked) return block(blocked.code, blocked);
        const lists = batches.map(b => b.items || []);
        const mixed = [];
        const seen = new Set();
        for (let i = 0; ; i++) {
          let moved = false;
          for (const list of lists) {
            if (i < list.length) {
              moved = true;
              if (!seen.has(list[i].id)) { seen.add(list[i].id); mixed.push(list[i]); }
            }
          }
          if (!moved) break;
        }
        result = { success: true, count: mixed.length, items: mixed, notice: mixed.length ? null : "Nenhum card com esses filtros." };
      } else {
        result = await api.getExploreFeed(page);
      }
      if (!result.success) {
        if (locks[result.code]) return block(result.code, result);
        throw failure(result);
      }
      page.offset += result.items.length;
      exhausted = result.items.length < page.limit;
      pending = result.items.map(card => entry(card));
      if (!pending.length && result.notice) return panel("Escolha o que revisar", result.notice, button("Montar feed", openFilterModal, true));
    }
    if (!pending.length && feedSource === "for_you" && !onboarding) {
      const excludeIds = new Set(skippedIds);
      if (current?.card?.id) excludeIds.add(current.card.id);
      let card = await study.nextQuestion({ reshuffle, excludeIds });
      if (!card && skippedIds.size) {
        skippedIds.clear();
        const onlyCurrent = current?.card?.id ? new Set([current.card.id]) : null;
        card = await study.nextQuestion({ reshuffle, excludeIds: onlyCurrent });
      }
      if (card) pending.push(entry(card));
    }
    if (!pending.length) {
      return panel(
        onboarding ? "Lote inicial concluído" : "Tudo revisado por aqui",
        feedSource === "explore" ? "Mude os filtros para puxar outros cards." : "Seu cérebro agradece. Volte quando tiver mais revisões.",
        button("Atualizar feed", () => switchFeed(feedSource), true)
      );
    }
    current = {
      ...pending.shift(),
      openedAt: performance.now(),
      resolved: false,
      saved: undefined,
      liked: false,
      commentOpen: false
    };
    showCurrentCard({ animate });
  }

  function updateResult(result) {
    for (const key of ["total_xp", "coins", "streak_count", "lifetime_questions_count", "trial_questions_limit"]) {
      if (result[key] !== undefined) profile[key] = result[key];
    }
    profile.current_combo = result.combo ?? profile.current_combo;
    updateHUD();
  }

  function recordBatch(result, correct, question) {
    if (feedSource !== "for_you") return;
    if (!onboarding || question) batch.cards++;
    batch.xp += result.xp_awarded ?? 0;
    batch.maxCombo = Math.max(batch.maxCombo, result.combo ?? 0);
    batch.questions += Number(question);
    batch.correct += Number(question && correct);
    if (batch.cards === 10) {
      summaries.push(batch);
      batch = newBatch();
    }
  }

  async function afterQuestion(item, correct, elapsedMs) {
    const { card, step } = item;
    if (feedSource === "for_you" && !item.memorySaved) {
      await study.recordQuestion(card, correct, elapsedMs);
      item.memorySaved = true;
    }
    if (step) {
      outcomes.set(step.step_order, correct);
      const inserted = !correct ? step.reinforcement_card
        : step.step_order === 5 && undefeatedThroughFive() ? step.bonus_card : null;
      if (inserted) {
        if (!correct && pending[0]) pending[0].sandwich = true;
        pending.unshift(entry(inserted, {
          sandwich: true,
          reinforcesStep: !correct ? step.step_order : null,
          bonus: correct && step.step_order === 5
        }));
      }
    } else if (!correct && (feedSource === "for_you" || exploreSandwich)) {
      pending.unshift(...(await study.sandwich(card, feedSource)).map(cardItem => entry(cardItem, { sandwich: true })));
    }
  }

  const COMBO_LABELS = {
    3: "Tá papirando bonito!",
    5: "Nem a banca maldosa segura!",
    10: "Aposenta a caneta, gabaritou!"
  };

  let audioCtx = null;

  function haptic(pattern) {
    try {
      if (navigator && typeof navigator.vibrate === "function") {
        navigator.vibrate(pattern);
      }
    } catch (e) {}
  }

  function playFeedbackSound(isCorrect) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      const playTone = (freq, startOffset, duration, type, peak) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(peak, now + startOffset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
      };
      if (isCorrect) {
        playTone(523.25, 0, 0.11, "sine", 0.08);
        playTone(659.25, 0.075, 0.16, "triangle", 0.09);
      } else {
        playTone(220, 0, 0.11, "triangle", 0.07);
        playTone(164.81, 0.08, 0.15, "sine", 0.06);
      }
    } catch (e) {}
  }

  function spawnXpPop(anchorEl, xpAmount) {
    if (!stage || !xpAmount || xpAmount <= 0) return;
    const pop = element("span", "+" + number(xpAmount) + " XP", "pg-xp-pop");
    pop.setAttribute("aria-hidden", "true");
    const stageRect = stage.getBoundingClientRect();
    let left = stageRect.width / 2;
    let top = stageRect.height * 0.45;
    if (anchorEl && typeof anchorEl.getBoundingClientRect === "function") {
      const btnRect = anchorEl.getBoundingClientRect();
      left = btnRect.left - stageRect.left + btnRect.width / 2;
      top = btnRect.top - stageRect.top - 6;
    }
    pop.style.left = Math.round(left) + "px";
    pop.style.top = Math.round(top) + "px";
    stage.append(pop);
    setTimeout(() => pop.remove(), 820);
  }

  async function complete(optionId = null, sourceButton = null) {
    const item = current;
    if (!item || item.resolved || busy) return;
    const card = item.card;
    const question = card.card_type === "question";
    const correct = optionId === null ? null : optionId === card.content_payload.gabarito;
    const elapsedMs = optionId === null ? null : Math.min(2_147_483_647, Math.round(performance.now() - item.openedAt));
    busy = true;
    showStatus("Registrando…", true);
    try {
      let result = await api.submitCardAnswer({ cardId: card.id, feedSource, optionId, isCorrect: correct, elapsedMs });
      if (!result.success) {
        if (locks[result.code]) return block(result.code, result);
        if (result.code !== "DUPLICATE_SUBMISSION") throw failure(result);
        const [existing] = await api.listCardInteractions({ cardId: card.id, feedSource, limit: 1 });
        if (!existing?.selected_option) throw failure(result);
        item.chosen = existing.selected_option;
        item.correct = existing.is_correct;
        const updated = await api.getProfile();
        if (updated) Object.assign(profile, updated);
        item.trialCompleted = question && !profile.is_pro && profile.lifetime_questions_count >= profile.trial_questions_limit;
        result = { already_consumed: true };
      } else {
        item.chosen = optionId;
        item.correct = correct;
        item.trialCompleted = question && result.trial_completed;
        if (item.reinforcesStep != null) reinforcedSteps.add(item.reinforcesStep);
        updateResult(result);
        recordBatch(result, correct, question);
        if (question) {
          document.dispatchEvent(new CustomEvent("papiragram:question-recorded", { detail: { feedSource } }));
          achEngine?.recordAction("questions", 1, { bestCombo: result.combo || 0 });
          haptic(correct ? [14, 30, 18] : [45, 25, 45]);
          playFeedbackSound(Boolean(correct));
          if (correct && (result.xp_awarded ?? 0) > 0) {
            spawnXpPop(sourceButton, result.xp_awarded);
          }
          if (sourceButton && window.mhMotion?.pop) {
            window.mhMotion.pop(sourceButton, correct ? "success" : "shake");
          }
          if (feedSource === "for_you") {
            if (result.broken_combo) showCombo("Caiu na pegadinha clássica. Respira e segue o jogo.");
            else if (COMBO_LABELS[result.combo]) showCombo(COMBO_LABELS[result.combo]);
          }
        } else {
          const statKey = card.card_type === "carousel" ? "carousels"
            : card.card_type === "poll" ? "polls"
            : "swipes";
          achEngine?.recordAction(statKey, 1);
        }
      }
      item.resolved = true;
      item.commentOpen = true;
      item.result = result;
      if (question) {
        item.elapsedMs = elapsedMs;
        try {
          await afterQuestion(item, item.correct, elapsedMs);
        } catch (error) {
          item.reviewFailed = true;
        }
      }
      if (item.syncUI) item.syncUI();
      else showCurrentCard({ animate: false });
      showStatus(item.reviewFailed ? "Resposta salva. Tenta preparar a próxima revisão de novo." : "");
    } catch (error) {
      showStatus(network);
    } finally { busy = false; }
  }

  function batchSummary() {
    const result = summaries.shift();
    batchesToday++;
    renderEmptyState({
      icon: ICONS.trophy(),
      title: "Lote concluído!",
      copy: Math.min(3, batchesToday) + " de 3 lotes na conta hoje. Ritmo constante é o que aprova.",
      metrics: [
        [number(result.correct) + "/" + number(result.questions), "Acertos"],
        ["+" + number(result.xp), "XP ganho"],
        [number(result.maxCombo), "Combo máx."]
      ],
      actions: [button("Continuar para o próximo card", next, true)]
    });
    document.dispatchEvent(new CustomEvent("papiragram:batch-completed", {
      detail: { feedSource, ...result }
    }));
  }

  async function next() {
    if (busy || animating) return;
    if (current && !current.resolved && current.card?.id && feedSource === "for_you") {
      skippedIds.add(current.card.id);
    }
    if (current?.reviewFailed) {
      busy = true;
      try {
        await afterQuestion(current, current.correct, current.elapsedMs);
        current.reviewFailed = false;
        showStatus("");
        if (current.syncUI) current.syncUI();
      } catch (error) { showStatus(network); }
      finally { busy = false; }
      return;
    }
    if (current?.trialCompleted) return block("TRIAL_LIMIT_REACHED", { ...current.result, batch: summaries.shift() });
    if (summaries.length && feedSource === "for_you" && !pending.some(item => item.sandwich)) return batchSummary();
    busy = true;
    try {
      if (onboarding && !pending.length && profile.is_pro) await loadFeed("for_you");
      else await advance({ animate: true });
    } catch (error) {
      showStatus(network);
    } finally { busy = false; }
  }

  function cardMeta(item) {
    const { card, step, sandwich, bonus } = item;
    const payload = card.content_payload;
    const disciplineName = card.discipline_id ? study.node(card.discipline_id)?.name : null;
    const nodeName = card.primary_node_id ? study.node(card.primary_node_id)?.name : null;

    let initials = "PI";
    let handle = payload.handle || "@papiro.oficial";
    if (disciplineName) {
      initials = disciplineName.split(/\s+/).filter(w => w.length > 2).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "PI";
      if (!payload.handle) handle = "@papiro." + disciplineName.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 14);
    } else if (card.card_type === "carousel") {
      initials = "RF";
    } else if (payload.banca) {
      initials = "CE";
    }

    let caption = [disciplineName, nodeName].filter(Boolean).join(" · ");
    let pill = feedSource === "explore" ? "Treino livre · +2 XP" : "Para Você · +10 XP";

    if (step) {
      caption = caption || (step.is_trap ? "Onboarding · Pegadinha de banca" : "Onboarding · Trilha inicial");
      pill = number(step.step_order) + "/" + number(profile.trial_questions_limit || 10);
    } else if (bonus) {
      caption = "Sequência invicta · Bônus visual";
      pill = "Bônus";
    } else if (sandwich) {
      caption = card.card_type === "question" ? "Validação do assunto" : "Resumo rápido";
      pill = card.card_type === "question" ? "Validação" : "Reforço";
    } else if (card.card_type === "carousel") {
      caption = caption || "Resumo visual";
      pill = "Carrossel";
    } else if (card.card_type === "poll") {
      caption = caption || "Enquete rápida";
      pill = "Enquete";
    } else if (card.card_type === "short_post") {
      caption = caption || "Bizu direto";
      pill = "Post";
    }

    return { initials, handle, caption, pill, toneKey: disciplineName || handle };
  }

  function makeCardHeader(item) {
    const meta = cardMeta(item);
    const head = element("header", null, "ig-post-head");
    const ring = element("span", null, "ig-avatar-ring");
    ring.setAttribute("aria-hidden", "true");
    const avatarInner = element("span", meta.initials, "ig-avatar-inner");
    applyAvatarStyle(avatarInner, meta.toneKey);
    ring.append(avatarInner);

    const author = element("div", null, "ig-author-meta");
    const handleRow = element("div", null, "ig-handle-row");
    handleRow.append(element("span", meta.handle, "ig-handle"), ICONS.verified());
    author.append(handleRow, element("span", meta.caption, "ig-sub-caption"));

    head.append(ring, author, element("span", meta.pill, "ig-free-pill"));
    return head;
  }

  function attachDoubleTap(targetEl, item, likeBtn, heartBurst) {
    let lastTapAt = 0;
    targetEl.addEventListener("pointerup", event => {
      if (event.target.closest("button, a, input, select")) return;
      const now = Date.now();
      if (now - lastTapAt < 290) {
        lastTapAt = 0;
        const wasLiked = item.liked;
        item.liked = true;
        if (item.syncLike) item.syncLike();
        else if (likeBtn) likeBtn.classList.add("is-liked");
        if (!wasLiked) achEngine?.recordAction("likes", 1);
        heartBurst.classList.remove("is-pop");
        void heartBurst.offsetWidth;
        heartBurst.classList.add("is-pop");
      } else {
        lastTapAt = now;
      }
    });
  }

  function makeScrollTip(item) {
    const label = item.reviewFailed ? "Role para preparar revisão"
      : item.trialCompleted ? "Deslize para ver o resultado"
      : (item.step && item.correct === false && item.step.reinforcement_card) ? "Deslize para o reforço"
      : item.sandwich && item.card.card_type !== "question" ? "Deslize para a validação"
      : "Deslize para o próximo";
    const tip = element("span", null, "pg-scroll-tip");
    tip.append(ICONS.chevronsUp(), element("span", label));
    return tip;
  }

  function makePostFooter(item, extraBtn, commentScrollTarget) {
    const foot = element("footer", null, "ig-post-foot");
    const leftActs = element("div", null, "ig-actions-left");
    const baseCounts = engagementFor(item.card);

    const likeBtn = element("button", null, "ig-act-btn" + (item.liked ? " is-liked" : ""));
    likeBtn.type = "button";
    likeBtn.setAttribute("aria-label", "Curtir post");
    const likeCountEl = element("span", number(baseCounts.likes + (item.liked ? 1 : 0)), "ig-act-count");
    likeBtn.append(ICONS.heart(), likeCountEl);
    item.syncLike = () => {
      likeBtn.classList.toggle("is-liked", !!item.liked);
      likeCountEl.textContent = number(baseCounts.likes + (item.liked ? 1 : 0));
    };
    likeBtn.addEventListener("click", () => {
      item.liked = !item.liked;
      item.syncLike();
      if (item.liked) {
        achEngine?.recordAction("likes", 1);
        if (window.mhMotion?.pop) window.mhMotion.pop(likeBtn, "success");
      }
    });
    leftActs.append(likeBtn);

    if (extraBtn) leftActs.append(extraBtn);

    const saveBtn = element("button", null, "ig-act-btn");
    saveBtn.type = "button";
    const saveCountEl = element("span", number(baseCounts.saves + (item.saved ? 1 : 0)), "ig-act-count");
    saveBtn.append(ICONS.bookmark(), saveCountEl);
    function syncSave(saved) {
      item.saved = saved;
      saveBtn.disabled = false;
      saveBtn.classList.toggle("is-saved", saved);
      saveBtn.setAttribute("aria-pressed", String(saved));
      saveBtn.setAttribute("aria-label", saved ? "Remover dos Salvos" : "Salvar no Papiragram");
      saveCountEl.textContent = number(baseCounts.saves + (saved ? 1 : 0));
    }
    if (item.saved !== undefined) syncSave(item.saved);
    else if (item.card.is_saved != null) syncSave(item.card.is_saved);
    else {
      saveBtn.disabled = true;
      api.listSavedCards({ cardId: item.card.id, limit: 1 })
        .then(rows => { if (current === item) syncSave(rows.length > 0); })
        .catch(() => { if (current === item) saveBtn.disabled = false; });
    }
    saveBtn.addEventListener("click", async () => {
      if (busy || item.saved === undefined) return;
      busy = true;
      try {
        const nextSaved = !item.saved;
        await api.setCardSaved(item.card.id, nextSaved);
        syncSave(nextSaved);
        if (nextSaved) {
          achEngine?.recordAction("saves", 1);
          if (window.mhMotion?.pop) window.mhMotion.pop(saveBtn, "success");
        }
        if (item.onSavedChange) item.onSavedChange(nextSaved);
      } catch (error) {
        showStatus(network);
      } finally { busy = false; }
    });
    leftActs.append(saveBtn);

    const sendBtn = element("button", null, "ig-act-btn");
    sendBtn.type = "button";
    sendBtn.setAttribute("aria-label", "Enviar card");
    const sendCountEl = element("span", number(baseCounts.sends + (item.sent ? 1 : 0)), "ig-act-count");
    sendBtn.append(ICONS.send(), sendCountEl);
    sendBtn.addEventListener("click", async () => {
      if (!item.sent) {
        item.sent = true;
        sendCountEl.textContent = number(baseCounts.sends + 1);
      }
      if (window.mhMotion?.pop) window.mhMotion.pop(sendBtn, "success");
      const shareText = item.card.content_payload?.enunciado || item.card.content_payload?.titulo || item.card.content_payload?.texto || "Papiragram · Papiro IA";
      try {
        if (navigator.share) await navigator.share({ title: "Papiragram · Papiro IA", text: shareText });
        else if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(shareText);
      } catch (e) {}
      showStatus("Card pronto para compartilhar!");
    });
    leftActs.append(sendBtn);

    const rightSlot = element("div");
    function syncFooter() {
      if (item.resolved) {
        rightSlot.replaceChildren(makeScrollTip(item));
      } else {
        const hint = item.card.card_type === "carousel" ? "Deslize os slides"
          : item.card.card_type === "question" ? "Toque na resposta"
          : item.card.card_type === "poll" ? "Vote na enquete"
          : "Leia e conclua";
        rightSlot.replaceChildren(element("span", hint, "pg-foot-hint"));
      }
      if (commentScrollTarget && item.resolved) {
        requestAnimationFrame(() => {
          commentScrollTarget.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      }
    }
    syncFooter();

    foot.append(leftActs, rightSlot);
    return { foot, likeBtn, syncFooter };
  }

  function renderQuestion(cardEl, body, item) {
    const payload = item.card.content_payload;
    const binary = payload.formato === "certo_errado";
    const wrap = element("div", null, "pg-question-wrap");

    const promptRow = element("div", null, "ig-prompt-row");
    const isRealExam = Boolean(payload.ano && payload.orgao);
    const rawBanca = String(payload.banca || "").trim();
    const cleanBanca = rawBanca.replace(/^(?:Estilo|Padrão)\s+/i, "").trim();
    const patternBanca = !cleanBanca ? (binary ? "Padrão CEBRASPE" : "Padrão Papiragram")
      : /cebraspe|cespe/i.test(cleanBanca) ? "Padrão CEBRASPE"
      : /fgv/i.test(cleanBanca) ? "Padrão FGV"
      : /fcc/i.test(cleanBanca) ? "Padrão FCC"
      : "Padrão " + cleanBanca;
    const promptTag = isRealExam
      ? [cleanBanca || rawBanca, payload.ano, payload.orgao].filter(Boolean).join(" · ")
      : patternBanca;
    const topicTag = item.step?.is_trap ? "Pegadinha clássica"
      : item.sandwich ? "Validação imediata"
      : item.step ? "Questão " + number(item.step.step_order) + " de " + number(profile.trial_questions_limit || 10)
      : (binary ? "Certo/Errado" : "Múltipla escolha");
    const badges = element("div", null, "ig-prompt-badges");
    badges.append(element("span", promptTag, "ig-prompt-tag"));
    if (isRealExam) badges.append(element("span", "Questão real", "ig-real-badge"));
    promptRow.append(badges, element("span", topicTag, "ig-topic-pill"));
    wrap.append(promptRow);

    wrap.append(element("p", payload.enunciado, "ig-question-text"));

    const optsEl = element("div", null, binary ? "ig-options ig-options--bin" : "ig-options");
    const buttons = payload.alternativas.map((option, idx) => {
      const btn = element("button", null, binary ? "ig-opt ig-opt--bin" : "ig-opt");
      btn.type = "button";
      if (binary) {
        btn.textContent = option.texto;
      } else {
        btn.append(element("span", LETTERS[idx] || String(idx + 1), "ig-opt__let"), element("span", option.texto));
      }
      btn.addEventListener("click", () => complete(option.id, btn));
      optsEl.append(btn);
      return { btn, option };
    });
    wrap.append(optsEl);

    const commentEl = element("div", null, "ig-comment");
    commentEl.hidden = !item.resolved;
    wrap.append(commentEl);
    body.append(wrap);

    const commentBtn = element("button", null, "ig-act-btn");
    commentBtn.type = "button";
    commentBtn.setAttribute("aria-label", "Ver explicação");
    commentBtn.append(ICONS.comment());
    commentBtn.addEventListener("click", () => {
      item.commentOpen = !item.commentOpen;
      syncQuestionState();
      if (!commentEl.hidden) commentEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    function syncQuestionState() {
      for (const { btn, option } of buttons) {
        btn.classList.remove("ig-opt--right", "ig-opt--wrong", "ig-opt--dim");
        if (item.resolved) {
          btn.disabled = true;
          if (option.id === payload.gabarito) btn.classList.add("ig-opt--right");
          else if (option.id === item.chosen) btn.classList.add("ig-opt--wrong");
          else btn.classList.add("ig-opt--dim");
        }
      }

      commentEl.replaceChildren();
      const showComment = item.resolved || item.commentOpen;
      commentEl.hidden = !showComment;
      if (!showComment) return;

      const verdict = element("div", null, "ig-comment__verdict");
      let verdictCls = "ig-comment__verdict--info";
      let verdictTxt = "Comentário do gabarito";
      if (item.resolved) {
        const rightOpt = payload.alternativas.find(opt => opt.id === payload.gabarito);
        const answerLabel = binary ? (rightOpt?.texto || payload.gabarito) : payload.gabarito;
        const seed = (item.step?.step_order || 0) + (item.card.id?.charCodeAt(item.card.id.length - 1) || 0);
        if (item.correct) {
          const okPhrases = [
            "Acertou · Gabarito " + answerLabel,
            "Boa! Resposta " + answerLabel,
            "Isso mesmo · " + answerLabel,
            "Mandou bem · " + answerLabel,
            "Ponto garantido · " + answerLabel
          ];
          verdictCls = "ig-comment__verdict--ok";
          verdictTxt = okPhrases[seed % okPhrases.length];
        } else {
          const errPhrases = [
            "Quase · O gabarito é " + answerLabel,
            "Atenção · O certo aqui é " + answerLabel,
            "Não foi dessa vez · Resposta " + answerLabel,
            "Vale anotar · Gabarito " + answerLabel
          ];
          verdictCls = "ig-comment__verdict--err";
          verdictTxt = errPhrases[seed % errPhrases.length];
        }
      }
      verdict.classList.add(verdictCls);
      verdict.append(element("span", verdictTxt));
      if (item.result?.xp_awarded) verdict.append(element("span", "+" + number(item.result.xp_awarded) + " XP", "pg-xp-pill"));
      commentEl.append(verdict);

      if (item.resolved && item.correct && item.step?.is_trap && item.step.trap_accuracy_label) {
        commentEl.append(element("span", item.step.trap_accuracy_label, "pg-trap-badge"));
      }

      if (item.resolved && item.result?.coins_awarded) {
        commentEl.append(element("p", "+" + number(item.result.coins_awarded) + " moedas na conta", "pg-comment-combo"));
      }

      const stepsBox = element("div", null, "ig-car-text");
      richInto(stepsBox, payload.comentario, { listClass: "ig-comment__steps", paraClass: "ig-rich-p" });
      commentEl.append(stepsBox);

      if (payload.ponto_chave) {
        const cleanTip = payload.ponto_chave.trim();
        const tipText = /^macete\s*:/i.test(cleanTip) ? cleanTip : "Macete: " + cleanTip;
        commentEl.append(element("p", tipText, "ig-comment__tip"));
      }
    }

    const footer = makePostFooter(item, commentBtn, commentEl);
    cardEl.append(footer.foot);
    item.syncUI = () => {
      syncQuestionState();
      footer.syncFooter();
    };
    syncQuestionState();
    return footer.likeBtn;
  }

  function renderPoll(cardEl, body, item) {
    const payload = item.card.content_payload;
    const wrap = element("div", null, "ig-poll-wrap");
    const box = element("div", null, "ig-poll-box");
    box.append(
      element("span", "Qual você marca?", "ig-poll-kicker"),
      element("h2", payload.pergunta, "ig-poll-q")
    );

    const optsEl = element("div", null, "ig-poll-opts");
    const buttons = payload.opcoes.map(option => {
      const btn = element("button", null, "ig-poll-opt");
      btn.type = "button";
      const bar = element("span", null, "ig-poll-bar");
      bar.setAttribute("aria-hidden", "true");
      const lbl = element("span", option.texto, "ig-poll-lbl");
      const pct = element("span", "", "ig-poll-pct");
      btn.append(bar, lbl, pct);
      btn.addEventListener("click", () => complete(option.id, btn));
      optsEl.append(btn);
      return { btn, bar, pct, option };
    });

    const whyEl = element("p", payload.explicacao, "ig-poll-why");
    whyEl.hidden = !item.resolved;
    box.append(optsEl, whyEl);
    wrap.append(box);
    body.append(wrap);

    function syncPoll() {
      for (const { btn, bar, pct, option } of buttons) {
        btn.classList.remove("is-right", "is-wrong");
        if (item.resolved) {
          btn.disabled = true;
          const isRight = option.id === payload.gabarito;
          const value = isRight ? 74 : 26;
          bar.style.width = value + "%";
          pct.textContent = value + "%";
          if (isRight) btn.classList.add("is-right");
          else if (option.id === item.chosen) btn.classList.add("is-wrong");
        }
      }
      whyEl.hidden = !item.resolved;
    }

    const footer = makePostFooter(item, null, null);
    cardEl.append(footer.foot);
    item.syncUI = () => {
      syncPoll();
      footer.syncFooter();
    };
    syncPoll();
    return footer.likeBtn;
  }

  const ARCHETYPE_LABELS = {
    versus: "DUELO DE BANCA",
    exceptions: "BLINDAGEM DE EXCEÇÕES",
    trap_autopsy: "AUTÓPSIA DE PEGADINHA",
    process_flow: "FLUXO E FASES",
    numbers_map: "PRAZOS E QUÓRUNS",
    case_law: "JURISPRUDÊNCIA DECODIFICADA",
    mnemonic_deep: "MNEMÔNICO SEM FUROS"
  };

  function appendInlineBold(target, value) {
    const src = String(value ?? "");
    const re = /\*\*([^*]+)\*\*/g;
    let lastIndex = 0;
    let match;
    while ((match = re.exec(src)) !== null) {
      if (match.index > lastIndex) target.append(document.createTextNode(src.slice(lastIndex, match.index)));
      target.append(element("strong", match[1]));
      lastIndex = re.lastIndex;
    }
    if (lastIndex < src.length) target.append(document.createTextNode(src.slice(lastIndex)));
  }

  function appendRichLines(target, text) {
    const blocks = String(text ?? "").split(/\n+/).map(line => line.trim()).filter(Boolean);
    blocks.forEach(line => {
      const p = element("p");
      appendInlineBold(p, line);
      target.append(p);
    });
  }

  function renderCarousel(cardEl, body, item) {
    body.classList.add("ig-post-body--media");
    const payload = item.card.content_payload;
    const rawSlides = Array.isArray(payload.slides) ? payload.slides : [];
    const hasExplicitCover = rawSlides.length > 0 && rawSlides[0].layout === "cover";
    const archetypeLabel = payload.archetype ? (ARCHETYPE_LABELS[payload.archetype] || payload.archetype.toUpperCase()) : "";

    const slides = hasExplicitCover
      ? rawSlides
      : [
          {
            layout: "cover",
            badge: archetypeLabel || (item.bonus ? "SEQUÊNCIA INVICTA" : "REFORÇO VISUAL · 10S"),
            heading: payload.title || payload.titulo || "Resumo visual",
            highlight: item.bonus
              ? "Você gabaritou as 5 primeiras sem tropeçar. Toma esse resumo expresso antes da segunda metade."
              : (payload.subtitle || "Errou a pegadinha? Deslize este resumo antes da questão de validação."),
            footer_hint: number(rawSlides.length + 1) + " telas · Deslize ou toque à direita →"
          },
          ...rawSlides
        ];

    const total = slides.length;
    const last = total - 1;
    item.slide = item.slide ?? 0;

    const wrap = element("div", null, "ig-car-wrap");
    const stories = element("div", null, "ig-car-stories");
    stories.setAttribute("aria-hidden", "true");
    const segEls = slides.map((_, idx) => {
      const seg = element("span", null, "ig-car-seg" + (idx < item.slide ? " is-done" : idx === item.slide ? " is-active" : ""));
      stories.append(seg);
      return seg;
    });

    const counter = element("span", "1/" + number(total), "ig-car-counter");
    const track = element("div", null, "ig-car-track");

    slides.forEach((sl, idx) => {
      const layout = sl.layout || "standard";
      const panel = element("div", null, layout === "cover" ? "ig-car-item ig-car-item--cover" : "ig-car-item ig-car-item--" + layout);

      if (layout === "cover") {
        const bar = element("div", null, "ig-car-cover-bar");
        bar.setAttribute("aria-hidden", "true");
        const badgeText = sl.badge || archetypeLabel || "CARROSSEL DE ALTA DENSIDADE";
        panel.append(element("span", badgeText, "ig-car-cover-tag"), bar);
        const h2 = element("h2", null, "ig-car-cover-title");
        appendInlineBold(h2, sl.heading || sl.titulo || payload.title || payload.titulo || "");
        panel.append(h2);
        if (sl.highlight || payload.subtitle) {
          const p = element("p", null, "ig-car-cover-sub");
          appendInlineBold(p, sl.highlight || payload.subtitle);
          panel.append(p);
        }
        if (payload.legal_basis) {
          panel.append(element("span", payload.legal_basis, "ig-car-legal"));
        }
        panel.append(element("span", sl.footer_hint || (number(total) + " telas · Deslize ou toque à direita →"), "ig-car-cover-hint"));
      } else {
        const tagLabel = sl.badge || (layout === "summary" ? "Síntese de bolso" : layout === "example" ? "Aplicação de prova" : "Tela " + number(idx + 1) + " de " + number(total));
        panel.append(element("span", tagLabel, "ig-car-tag"));
        if (sl.heading || sl.titulo) {
          const h3 = element("h3", null, "ig-car-title");
          appendInlineBold(h3, sl.heading || sl.titulo);
          panel.append(h3);
        }
        if (sl.body || sl.corpo) {
          const textBox = element("div", null, "ig-car-text");
          appendRichLines(textBox, sl.body || sl.corpo);
          panel.append(textBox);
        }
        if (Array.isArray(sl.bullets) && sl.bullets.length) {
          const ul = element("ul", null, "ig-car-bullets");
          sl.bullets.forEach(b => {
            const li = element("li");
            appendInlineBold(li, b);
            ul.append(li);
          });
          panel.append(ul);
        }
        if (layout === "comparison" && (sl.left || sl.right)) {
          const vs = element("div", null, "ig-car-vs");
          [sl.left, sl.right].filter(Boolean).forEach((side, sIdx) => {
            const col = element("div", null, "ig-car-vs-col " + (sIdx === 0 ? "is-left" : "is-right"));
            if (side.title) col.append(element("strong", side.title, "ig-car-vs-title"));
            const listEl = element("ul", null, "ig-car-vs-list");
            (side.items || []).forEach(it => {
              const li = element("li");
              appendInlineBold(li, it);
              listEl.append(li);
            });
            col.append(listEl);
            vs.append(col);
          });
          panel.append(vs);
        }
        if (layout === "example" && (sl.statement || sl.verdict || sl.reason)) {
          const exBox = element("div", null, "ig-car-example");
          if (sl.statement) {
            const stEl = element("p", null, "ig-car-statement");
            appendInlineBold(stEl, sl.statement);
            exBox.append(stEl);
          }
          if (sl.verdict) {
            const isOk = /^(certo|correto|verdadeiro)$/i.test(sl.verdict.trim());
            exBox.append(element("span", sl.verdict.toUpperCase(), "ig-car-verdict " + (isOk ? "is-ok" : "is-err")));
          }
          if (sl.reason) {
            const rEl = element("p", null, "ig-car-reason");
            appendInlineBold(rEl, sl.reason);
            exBox.append(rEl);
          }
          panel.append(exBox);
        }
        if (sl.callout?.text) {
          const isTrap = sl.callout.type === "trap";
          const callEl = element("div", null, "ig-car-callout " + (isTrap ? "is-trap" : "is-law"));
          appendInlineBold(callEl, sl.callout.text);
          panel.append(callEl);
        }
        if (layout === "summary" && sl.cta_label) {
          const ctaBtn = element("button", sl.cta_label, "ig-demo-btn ig-car-summary-cta");
          ctaBtn.type = "button";
          ctaBtn.addEventListener("click", event => {
            event.stopPropagation();
            if (!item.resolved && current === item) complete();
            else if (pending.length) advance();
          });
          panel.append(ctaBtn);
        }
      }
      track.append(panel);
    });

    const prevBtn = element("button", null, "pg-car-nav-btn pg-car-nav-btn--prev");
    prevBtn.type = "button";
    prevBtn.setAttribute("aria-label", "Slide anterior");
    prevBtn.append(ICONS.chevronLeft());

    const nextBtn = element("button", null, "pg-car-nav-btn pg-car-nav-btn--next");
    nextBtn.type = "button";
    nextBtn.setAttribute("aria-label", "Próximo slide");
    nextBtn.append(ICONS.chevronRight());

    const dotsRow = element("div", null, "ig-car-dots");
    const dotEls = slides.map((_, idx) => {
      const dot = element("span", null, "ig-car-dot" + (idx === item.slide ? " is-active" : ""));
      dotsRow.append(dot);
      return dot;
    });

    function moveSlide(delta) {
      const target = Math.max(0, Math.min(last, (item.slide ?? 0) + delta));
      track.scrollTo({ left: target * track.clientWidth, behavior: "smooth" });
      updateSlide(target);
    }

    function updateSlide(at) {
      const prev = item.slide ?? 0;
      item.slide = at;
      counter.textContent = number(at + 1) + "/" + number(total);
      segEls.forEach((seg, idx) => {
        seg.classList.toggle("is-done", idx < at);
        seg.classList.toggle("is-active", idx === at);
      });
      dotEls.forEach((dot, idx) => dot.classList.toggle("is-active", idx === at));
      prevBtn.disabled = at === 0;
      nextBtn.disabled = at === last;
      if (at === last && at !== prev && !item.resolved && current === item) complete();
    }

    let tapStart = null;
    track.addEventListener("pointerdown", event => {
      if (event.button && event.button !== 0) return;
      tapStart = { x: event.clientX, y: event.clientY, time: performance.now() };
    });
    track.addEventListener("click", event => {
      if (event.target.closest("button, a, input, select, textarea")) return;
      if (tapStart && (Math.abs(event.clientX - tapStart.x) > 10 || Math.abs(event.clientY - tapStart.y) > 10 || performance.now() - tapStart.time > 360)) {
        tapStart = null;
        return;
      }
      tapStart = null;
      const rect = track.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = (event.clientX - rect.left) / rect.width;
      if (ratio <= 0.25) moveSlide(-1);
      else moveSlide(1);
    });

    prevBtn.addEventListener("click", () => moveSlide(-1));
    nextBtn.addEventListener("click", () => moveSlide(1));
    track.addEventListener("scroll", () => {
      if (!track.clientWidth) return;
      const pos = Math.min(last, Math.max(0, Math.round(track.scrollLeft / track.clientWidth)));
      if (pos !== item.slide) updateSlide(pos);
    }, { passive: true });

    wrap.append(stories, counter, prevBtn, nextBtn, track, dotsRow);
    body.append(wrap);

    const footer = makePostFooter(item, null, null);
    cardEl.append(footer.foot);
    item.syncUI = () => footer.syncFooter();
    updateSlide(item.slide);
    if (item.slide > 0) requestAnimationFrame(() => {
      if (track.isConnected) track.scrollLeft = item.slide * track.clientWidth;
    });
    return footer.likeBtn;
  }

  function renderShortPost(cardEl, body, item) {
    const payload = item.card.content_payload;
    const wrap = element("div", null, "ig-tweet-wrap");
    const box = element("div", null, "ig-tweet-card");

    const top = element("div", null, "ig-tweet-top");
    const avText = payload.autor.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "PI";
    const idBox = element("div", null, "ig-tweet-id");
    const nameRow = element("span", null, "ig-tweet-name");
    nameRow.append(element("span", payload.autor), ICONS.verified());
    idBox.append(nameRow, element("span", payload.handle, "ig-tweet-user"));
    top.append(element("span", avText, "ig-tweet-av"), idBox, ICONS.xBrand());

    const textEl = element("div", null, "ig-tweet-text");
    richInto(textEl, payload.texto);

    const meta = element("div", payload.tag || "Bizu de prova", "ig-tweet-meta");
    const stats = element("div", null, "ig-tweet-stats");
    const st1 = element("span", null, "ig-tweet-stat");
    st1.append(ICONS.repost(), element("span", "Bizu salvo"));
    stats.append(st1);

    const actionsRow = element("div", null, "pg-empty-actions");
    const readBtn = element("button", item.resolved ? "Leitura concluída" : "Marcar como lido", "ig-demo-btn");
    readBtn.type = "button";
    readBtn.disabled = item.resolved;
    readBtn.addEventListener("click", () => complete());
    actionsRow.append(readBtn);

    box.append(top, textEl, meta, stats, actionsRow);
    wrap.append(box);
    body.append(wrap);

    const footer = makePostFooter(item, null, null);
    cardEl.append(footer.foot);
    item.onSavedChange = saved => {
      if (saved && !item.resolved) complete();
    };
    item.syncUI = () => {
      readBtn.disabled = item.resolved;
      readBtn.textContent = item.resolved ? "Leitura concluída" : "Marcar como lido";
      footer.syncFooter();
    };
    return footer.likeBtn;
  }

  function renderPhoto(cardEl, body, item) {
    body.classList.add("ig-post-body--media");
    const payload = item.card.content_payload;

    const photoBox = element("div", null, "ig-photo-box pg-photo-box-official");
    const img = element("img", null, "ig-photo-img");
    img.src = payload.image_url;
    img.alt = payload.titulo;
    img.referrerPolicy = "no-referrer";
    photoBox.addEventListener("click", () => photoBox.classList.toggle("is-zoomed"));

    const badge = element("span", payload.tag || payload.titulo, "ig-photo-badge");
    photoBox.append(img, badge);

    const caption = element("div", null, "ig-photo-caption");
    caption.append(element("strong", payload.handle), document.createTextNode(payload.legenda));

    const finishBtn = element("button", item.resolved ? "Lido" : "Concluir leitura", "ig-demo-btn");
    finishBtn.type = "button";
    finishBtn.style.marginTop = "10px";
    finishBtn.disabled = item.resolved;
    finishBtn.addEventListener("click", () => complete());
    caption.append(finishBtn);

    body.append(photoBox, caption);
    const footer = makePostFooter(item, null, null);
    cardEl.append(footer.foot);
    item.syncUI = () => {
      finishBtn.disabled = item.resolved;
      finishBtn.textContent = item.resolved ? "Lido" : "Concluir leitura";
      footer.syncFooter();
    };
    return footer.likeBtn;
  }

  function showCurrentCard({ animate = true } = {}) {
    app.classList.remove("is-setting-up", "is-auth");
    const item = current;
    if (!item) return;

    const slide = element("div", null, "ig-slide");
    const cardEl = element("article", null, "ig-card");
    cardEl.append(makeCardHeader(item));

    const body = element("div", null, "ig-post-body");
    const heartBurst = element("div", null, "ig-heart-burst");
    heartBurst.setAttribute("aria-hidden", "true");
    heartBurst.append(ICONS.heartBig());
    body.append(heartBurst);
    cardEl.append(body);

    let likeBtn;
    switch (item.card.card_type) {
      case "question": likeBtn = renderQuestion(cardEl, body, item); break;
      case "poll": likeBtn = renderPoll(cardEl, body, item); break;
      case "carousel": likeBtn = renderCarousel(cardEl, body, item); break;
      case "short_post": likeBtn = renderShortPost(cardEl, body, item); break;
      case "photo_post": likeBtn = renderPhoto(cardEl, body, item); break;
    }

    attachDoubleTap(body, item, likeBtn, heartBurst);
    slide.append(cardEl);

    if (animate) animateTransition(slide);
    else deck.replaceChildren(slide);
    updateHUD();
  }

  tabs.forEach(tab => tab.addEventListener("click", () => {
    if (tab.dataset.feed !== feedSource) switchFeed(tab.dataset.feed);
  }));

  function ensurePullZone() {
    if (!stage) return null;
    let zone = stage.querySelector(".ig-pull-zone");
    if (!zone) {
      zone = element("div", null, "ig-pull-zone");
      zone.setAttribute("aria-hidden", "true");
      const wheel = element("div", null, "ig-roulette-wheel");
      const core = element("div", null, "ig-roulette-core");
      core.append(ICONS.dice());
      wheel.append(core);
      const label = element("span", "Puxe para girar a roleta", "ig-pull-label");
      zone.append(wheel, label);
      stage.insertBefore(zone, deck);
    }
    return {
      zone,
      wheel: zone.querySelector(".ig-roulette-wheel"),
      label: zone.querySelector(".ig-pull-label")
    };
  }

  async function triggerRouletteShuffle(toastMsg = "Roleta girada! Feed atualizado") {
    if (busy || rouletteBtn.hidden || summaries.length) return;
    busy = true;
    achEngine?.recordAction("roulettes", 1);
    rouletteBtn.classList.add("is-spinning");
    const pull = ensurePullZone();
    if (pull) {
      pull.zone.classList.add("is-visible", "is-armed");
      pull.wheel?.classList.add("is-rolling");
      if (pull.label) pull.label.textContent = "Girando roleta...";
    }
    if (current?.card?.id) skippedIds.add(current.card.id);
    const spinMin = new Promise(resolve => setTimeout(resolve, 320));
    try {
      await Promise.all([advance({ reshuffle: true, animate: true }), spinMin]);
      showToast(toastMsg, "ok", 2200);
    } catch (error) {
      showStatus(network);
    } finally {
      busy = false;
      rouletteBtn.classList.remove("is-spinning");
      if (pull) {
        pull.zone.classList.remove("is-visible", "is-armed");
        pull.wheel?.classList.remove("is-rolling");
        if (pull.wheel) pull.wheel.style.transform = "";
        if (pull.label) pull.label.textContent = "Puxe para girar a roleta";
      }
      deck.style.transition = "";
      deck.style.transform = "";
    }
  }

  rouletteBtn.addEventListener("click", () => {
    triggerRouletteShuffle("Roleta girada! Nova questão na tela");
  });

  let drag = null;
  let wheelLock = false;

  function canScrollBody(scroller, dy) {
    if (!scroller || scroller.scrollHeight <= scroller.clientHeight + 4) return false;
    const atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
    return dy > 0 && !atBottom;
  }

  function canScrollUp(scroller) {
    return Boolean(scroller && scroller.scrollTop > 4);
  }

  function beginDrag(clientX, clientY, target) {
    if (animating || busy || !current || app.classList.contains("is-setting-up") || app.classList.contains("is-auth")) return;
    drag = {
      startX: clientX,
      startY: clientY,
      lastY: clientY,
      startAt: Date.now(),
      scroller: target?.closest?.(".ig-post-body, .ig-car-item") || null,
      inCarousel: Boolean(target?.closest?.(".ig-car-track")),
      slide: deck.querySelector(".ig-slide"),
      dir: null,
      pullDist: 0,
      active: false
    };
  }

  function moveDrag(clientX, clientY) {
    if (!drag) return false;
    const dx = clientX - drag.startX;
    const dy = clientY - drag.startY;
    drag.lastY = clientY;
    if (!drag.active) {
      if (drag.inCarousel && Math.abs(dx) > 8 && Math.abs(dx) >= Math.abs(dy)) { drag = null; return false; }
      if (Math.abs(dy) < 12 || Math.abs(dx) > Math.abs(dy) * 1.15) return false;
      if (dy > 0) {
        const canPull = !onboarding && feedSource === "for_you" && profile?.is_pro && !studyCycle && !summaries.length && !canScrollUp(drag.scroller);
        if (!canPull) { drag = null; return false; }
        drag.dir = "down";
        drag.active = true;
      } else {
        if (canScrollBody(drag.scroller, -dy)) { drag = null; return false; }
        drag.dir = "up";
        drag.active = true;
      }
    }
    if (drag.dir === "down") {
      const pullDist = Math.min(110, Math.max(0, dy * 0.55));
      drag.pullDist = pullDist;
      deck.style.transition = "";
      deck.style.transform = "translate3d(0, " + Math.round(pullDist) + "px, 0)";
      const pull = ensurePullZone();
      if (pull) {
        pull.zone.classList.add("is-visible");
        if (pull.wheel) pull.wheel.style.transform = "rotate(" + Math.round(pullDist * 3.2) + "deg)";
        if (pullDist >= 60) {
          pull.zone.classList.add("is-armed");
          if (pull.label) pull.label.textContent = "Solte para girar a roleta!";
        } else {
          pull.zone.classList.remove("is-armed");
          if (pull.label) pull.label.textContent = "Puxe para embaralhar";
        }
      }
    } else if (dy < 0 && drag.slide) {
      const shift = Math.max(-180, dy);
      drag.slide.style.transition = "";
      drag.slide.style.transform = "translate3d(0, " + Math.round(shift) + "px, 0)";
    }
    return drag.active;
  }

  function endDrag() {
    if (!drag) return;
    const state = drag;
    drag = null;
    if (!state.active) return;
    if (state.dir === "down") {
      deck.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";
      deck.style.transform = "translate3d(0, 0, 0)";
      setTimeout(() => { if (!busy) deck.style.transition = ""; }, 230);
      if ((state.pullDist || 0) >= 60) {
        triggerRouletteShuffle("Roleta girada! Feed atualizado");
      } else {
        const pull = stage?.querySelector(".ig-pull-zone");
        if (pull) {
          pull.classList.remove("is-visible", "is-armed");
          const wheel = pull.querySelector(".ig-roulette-wheel");
          if (wheel) wheel.style.transform = "";
        }
      }
      return;
    }
    const dy = state.lastY - state.startY;
    const velocity = Math.abs(dy) / Math.max(1, Date.now() - state.startAt);
    const committed = Boolean(current) && (dy <= -60 || (dy <= -24 && velocity > 0.35));
    if (committed) {
      next();
      return;
    }
    if (state.slide && state.slide.isConnected) {
      state.slide.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";
      state.slide.style.transform = "translate3d(0, 0, 0)";
      setTimeout(() => { if (state.slide.isConnected) state.slide.style.transition = ""; }, 230);
    }
  }

  stage.addEventListener("touchstart", event => {
    if (event.touches.length === 1) beginDrag(event.touches[0].clientX, event.touches[0].clientY, event.target);
  }, { passive: true });
  stage.addEventListener("touchmove", event => {
    if (event.touches.length === 1 && moveDrag(event.touches[0].clientX, event.touches[0].clientY)) {
      event.preventDefault();
    }
  }, { passive: false });
  stage.addEventListener("touchend", endDrag);
  stage.addEventListener("touchcancel", endDrag);

  stage.addEventListener("pointerdown", event => {
    if (event.pointerType === "touch" || event.button !== 0 || event.target.closest("button, a, input, select, summary")) return;
    beginDrag(event.clientX, event.clientY, event.target);
  });
  window.addEventListener("pointermove", event => {
    if (drag && event.pointerType !== "touch") moveDrag(event.clientX, event.clientY);
  });
  window.addEventListener("pointerup", event => {
    if (drag && event.pointerType !== "touch") endDrag();
  });

  stage.addEventListener("wheel", event => {
    if (wheelLock || animating || busy || !current) return;
    if (app.classList.contains("is-setting-up") || app.classList.contains("is-auth")) return;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.deltaY < 28) return;
    const scroller = event.target.closest?.(".ig-post-body, .ig-car-item");
    if (canScrollBody(scroller, event.deltaY)) return;
    event.preventDefault();
    wheelLock = true;
    next();
    setTimeout(() => { wheelLock = false; }, 380);
  }, { passive: false });

  window.addEventListener("keydown", event => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) return;
    if (document.querySelector("dialog[open]")) return;
    if (event.key === "ArrowDown" || event.key === "j") {
      event.preventDefault();
      if (current) next();
    }
  });

  async function start() {
    if (busy) return;
    busy = true;
    try {
      profile = await api.ensureProfile();
      if (!profile) {
        return panel(
          "Seu perfil ainda não apareceu",
          "Entre de novo ou atualize para buscar seu perfil.",
          button("Buscar perfil", start, true)
        );
      }
      updateHUD();
      document.dispatchEvent(new CustomEvent("papiragram:profile-ready", { detail: profile }));
      await openFeed();
    } catch (error) {
      if (error.code === "AUTH_REQUIRED" || error.code === "SUPABASE_UNCONFIGURED") {
        app.classList.add("is-auth");
        app.classList.remove("is-setting-up");
        const test = window.mhPapiragramOnboardingTest;
        if (test) {
          renderEmptyState({
            icon: ICONS.sparkles(),
            title: "Teste de onboarding",
            copy: "Cada entrada começa do zero com as 3 etapas e as 10 questões da trilha inicial.",
            bodyBuilder: card => test.renderLogin(card)
          });
        } else {
          const backLink = element("a", "Voltar para o Acervo", "pg-empty-link");
          backLink.href = "index.html";
          renderEmptyState({
            icon: ICONS.flame(),
            title: "Entre para papirar",
            copy: "Sua conta guarda o edital, a ofensiva e suas revisões espaçadas.",
            actions: [button("Entrar com a minha conta", window.mhSync.openPanel, true), backLink]
          });
        }
      } else {
        panel("O Papiragram não abriu", network, button("Tentar de novo", start, true));
      }
    } finally { busy = false; }
  }

  document.addEventListener("mh-auth-changed", start);
  document.addEventListener("papiragram:economy-updated", event => {
    if (profile?.user_id === event.detail.user_id) {
      Object.assign(profile, event.detail);
      updateHUD();
    }
  });
  document.addEventListener("papiragram:pro-activated", start);
  window.addEventListener("storage", event => {
    if (event.key !== "mh-sync-session") return;
    const before = JSON.parse(event.oldValue || "null");
    const after = JSON.parse(event.newValue || "null");
    if (before?.user_id !== after?.user_id) window.location.reload();
  });

  if (window.mhPapiragramOnboardingTest && linksBar) linksBar.hidden = true;
  start();
})();
