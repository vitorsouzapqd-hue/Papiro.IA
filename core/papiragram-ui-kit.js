(function (root) {
  "use strict";

  let audioCtx = null;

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
    search: () => svgEl("0 0 24 24", [["circle", { cx: 11, cy: 11, r: 8 }], ["path", { d: "m21 21-4.3-4.3" }]]),
    chevronsUp: () => svgEl("0 0 24 24", [["path", { d: "m17 11-5-5-5 5" }], ["path", { d: "m17 18-5-5-5 5" }]]),
    sliders: () => svgEl("0 0 24 24", [
      ["line", { x1: 4, y1: 21, x2: 4, y2: 14 }], ["line", { x1: 4, y1: 10, x2: 4, y2: 3 }],
      ["line", { x1: 12, y1: 21, x2: 12, y2: 12 }], ["line", { x1: 12, y1: 8, x2: 12, y2: 3 }],
      ["line", { x1: 20, y1: 21, x2: 20, y2: 16 }], ["line", { x1: 20, y1: 12, x2: 20, y2: 3 }],
      ["line", { x1: 2, y1: 14, x2: 6, y2: 14 }], ["line", { x1: 10, y1: 8, x2: 14, y2: 8 }],
      ["line", { x1: 18, y1: 16, x2: 22, y2: 16 }]
    ]),
    sun: () => svgEl("0 0 24 24", [
      ["circle", { cx: 12, cy: 12, r: 4 }],
      ["path", { d: "M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" }]
    ]),
    moon: () => svgEl("0 0 24 24", [["path", { d: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" }]]),
    verified: () => svgEl("0 0 24 24", [
      ["path", { d: "M12 2.25l2.35 1.95 3.05-.3.85 2.95 2.65 1.55-.85 2.95 1.65 2.65-2.15 2.2.1 3.05-3 .8-1.65 2.65-2.95-.85-2.65 1.65-2.2-2.15-3.05.1-.8-3-2.65-1.65.85-2.95-1.65-2.65 2.15-2.2-.1-3.05 3-.8 1.65-2.65 2.95.85L12 2.25zm-1.15 13.4l5.2-5.2-1.4-1.4-3.8 3.8-1.85-1.85-1.4 1.4 3.25 3.25z" }]
    ], { fill: "currentColor", width: 15, height: 15, className: "ig-verified" }),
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
    timer: (filled = false) => svgEl("0 0 24 24", [
      ["path", { d: "M10 2h4" }],
      ["path", { d: "M12 14l3-3" }],
      ["circle", { cx: 12, cy: 14, r: 8 }]
    ], { width: 20, height: 20, strokeWidth: filled ? "2.4" : "2" }),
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
      ["path", { d: "m17 2 4 4-4 4" }], ["path", { d: "M3 11v-1a4 4 0 0 1 4-4h14" }],
      ["path", { d: "m7 22-4-4 4-4" }], ["path", { d: "M21 13v1a4 4 0 0 1-4 4H3" }]
    ], { width: 14, height: 14 }),
    check: () => svgEl("0 0 24 24", [["path", { d: "M20 6 9 17l-5-5" }]]),
    close: () => svgEl("0 0 24 24", [["path", { d: "M18 6 6 18" }], ["path", { d: "m6 6 12 12" }]], { width: 18, height: 18 }),
    link: () => svgEl("0 0 24 24", [
      ["path", { d: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" }],
      ["path", { d: "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" }]
    ], { width: 20, height: 20 }),
    camera: () => svgEl("0 0 24 24", [
      ["path", { d: "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" }],
      ["circle", { cx: 12, cy: 13, r: 3 }]
    ], { width: 20, height: 20 }),
    stories: () => svgEl("0 0 24 24", [
      ["path", { d: "M12 2.5a9.5 9.5 0 1 1-6.7 16.2" }],
      ["path", { d: "M2.7 13.8a9.5 9.5 0 0 1 0-3.6" }],
      ["path", { d: "M4.1 6.9a9.5 9.5 0 0 1 2.2-2.4" }],
      ["path", { d: "M9.3 2.9a9.5 9.5 0 0 1 2.7-.4" }],
      ["path", { d: "M12 8.5v7" }],
      ["path", { d: "M8.5 12h7" }]
    ], { width: 20, height: 20 }),
    home: (filled = false) => svgEl("0 0 24 24", [
      ["path", { d: "M3 10.5 12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-6v6H4.5A1.5 1.5 0 0 1 3 20v-9.5Z" }]
    ], filled ? { fill: "currentColor", width: 20, height: 20 } : { width: 20, height: 20 }),
    chart: (filled = false) => svgEl("0 0 24 24", [
      ["path", { d: "M3 3v18h18" }],
      ["path", { d: "M18 17V9" }],
      ["path", { d: "M13 17V5" }],
      ["path", { d: "M8 17v-3" }]
    ], { width: 20, height: 20, strokeWidth: filled ? "2.4" : "2" }),
    user: (filled = false) => svgEl("0 0 24 24", [
      ["path", { d: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" }],
      ["circle", { cx: 12, cy: 7, r: 4 }]
    ], filled ? { fill: "currentColor", width: 20, height: 20 } : { width: 20, height: 20 }),
    plus: () => svgEl("0 0 24 24", [
      ["path", { d: "M12 5v14" }],
      ["path", { d: "M5 12h14" }]
    ], { width: 12, height: 12, strokeWidth: "2.6" })
  };

  function setupIcon(name, className) {
    const glyph = root.lucide?.icons?.[name];
    if (glyph) {
      const icon = root.lucide.createElement(glyph);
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
    if (root.Papiragram?.appendInlineBold) {
      return root.Papiragram.appendInlineBold(parent, text);
    }
    const pattern = /\b(?:[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,}-[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,}|[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{4,})\b/g;
    let lastIndex = 0;
    for (const match of String(text || "").matchAll(pattern)) {
      if (match.index > lastIndex) parent.append(document.createTextNode(text.slice(lastIndex, match.index)));
      parent.append(element("strong", match[0]));
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < text.length) parent.append(document.createTextNode(text.slice(lastIndex)));
  }

  function richInto(parent, value, opts = {}) {
    if (root.Papiragram?.appendRichText) {
      return root.Papiragram.appendRichText(parent, value, opts);
    }
    const { listClass = "ig-rich-list", paraClass = "ig-rich-p" } = opts;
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
      appendHighlightedText(li, item[1]);
      list.append(li);
    }
  }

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

  function applyAvatarStyle(node, key) {
    if (!node || !key) return;
    const h = hashText(key);
    node.dataset.avatarTone = String(h % 6);
    node.dataset.avatarPattern = String((h >>> 3) % 4);
  }

  const disciplineAvatars = new Map([
    ["mistura", "ALL", []],
    ["lingua-portuguesa", "LP", ["portugues"]],
    ["direito-constitucional", "DC", ["constitucional"]],
    ["direito-administrativo", "DA", ["administrativo"]],
    ["direito-penal", "DP", ["penal"]],
    ["processo-penal", "PP", ["direitoprocessualpenal", "direitoprocessopenal", "processualpenal"]],
    ["raciocinio-logico", "RL", ["raciociniologicomatematica", "raciociniologicomatematico", "matematica", "rlm"]],
    ["informatica", "IN", ["nocoesdeinformatica", "tecnologiadainformacao", "ti"]],
    ["direito-tributario", "DT", ["tributario"]],
    ["contabilidade-geral", "CG", ["contabilidade"]],
    ["contabilidade-geral", "CG", ["contabilidade"]],
    ["direito-civil", "DC", ["civil"]],
    ["processo-civil", "PC", ["direitoprocessualcivil", "direitoprocessocivil", "processualcivil"]],
    ["direito-do-trabalho", "DT", ["direitotrabalho", "trabalho"]],
    ["processo-do-trabalho", "PT", ["processotrabalho", "processualtrabalhista", "direitoprocessualdotrabalho", "direitoprocessualtrabalho"]],
    ["direitos-humanos", "DH", ["direitohumano", "direitoshumanosecidadania", "nocoesdedireitoshumanos"]],
    ["direitos-pcd", "PCD", ["pcd", "direitosdaspessoascomdeficiencia", "direitosdapessoacomdeficiencia",
      "nocoessobredireitosdaspessoascomdeficiencia", "nocoesdosdireitosdaspessoascomdeficiencia", "estatutodapessoacomdeficiencia"]],
    ["administracao", "ADM", ["administracaogeral", "administracaopublica", "administracaogeralepublica", "administracaopublicaegeral"]],
    ["orcamento-publico", "OP", ["afo", "administracaofinanceiraeorcamentaria", "administracaofinanceiraeorcamentariapublica"]],
    ["direito-previdenciario", "DP", ["previdenciario", "previdencia"]],
    ["direito-ambiental", "DA", ["ambiental", "direitoambientalesustentabilidade", "sustentabilidade"]],
    ["legislacao-trt8", "T8", ["trt8", "legislacaointernatrt8", "legislacaointernadotrt8", "legislacaointernatrt"]],
    ["legislacao-trt4", "T4", ["trt4", "legislacaointernatrt4", "legislacaointernadotrt4"]],
    ["legislacao-de-transito", "LT", []],
    ["redacao", "RE", ["redacaoimbativel", "provadiscursiva"]]
  ].flatMap(([slug, initials, aliases]) => {
    const profile = { initials, path: "assets/avatars/" + slug + ".webp" };
    return [slug.replace(/-/g, ""), ...aliases].map(alias => [alias, profile]);
  }));

  function disciplineAvatar(key) {
    const alias = String(key || "").normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");
    return disciplineAvatars.get(alias);
  }

  function disciplineInitials(key) {
    const name = String(key || "").trim();
    const words = name.split(/\s+/).filter(word => word.length > 2);
    return disciplineAvatar(key)?.initials ||
      (words.length >= 2 ? words[0][0] + words[1][0] : name.slice(0, 2) || "PI").toUpperCase();
  }

  function applyDisciplineAvatar(node, key, secondaryKey, avatarUrl) {
    applyAvatarStyle(node, key);
    const profile = disciplineAvatar(key) || disciplineAvatar(secondaryKey);
    const src = avatarUrl || profile?.path;
    if (!src) return;
    const img = node.ownerDocument.createElement("img");
    img.alt = "";
    img.decoding = "async";
    img.addEventListener("load", () => node.replaceChildren(img), { once: true });
    img.addEventListener("error", () => {
      if (avatarUrl && profile?.path && avatarUrl !== profile.path) img.src = profile.path;
    }, { once: true });
    img.src = src;
  }

  function engagementFor(card) {
    const h = hashText(card?.id || card?.content_payload?.enunciado || card?.content_payload?.titulo);
    return {
      likes: 64 + (h % 318),
      saves: 14 + ((h >>> 8) % 126),
      sends: 7 + ((h >>> 16) % 78)
    };
  }

  function isSoundEnabled() {
    try {
      return root.localStorage?.getItem("mh-estudos-papiragram-sound-v1") !== "0";
    } catch (_) {
      return true;
    }
  }

  function haptic(pattern) {
    if (!isSoundEnabled()) return;
    try {
      if (root.navigator && typeof root.navigator.vibrate === "function") root.navigator.vibrate(pattern);
    } catch (_) {}
  }

  function playFeedbackSound(isCorrect) {
    if (!isSoundEnabled()) return;
    try {
      const Ctx = root.AudioContext || root.webkitAudioContext;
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
    } catch (_) {}
  }

  function spawnXpPop(stage, xpAmount) {
    if (!stage || !xpAmount || xpAmount <= 0) return;
    const pop = element("span", "+" + number(xpAmount) + " XP", "pg-xp-pop");
    pop.setAttribute("aria-hidden", "true");
    pop.style.left = "50%";
    pop.style.top = "45%";
    stage.append(pop);
    setTimeout(() => pop.remove(), 820);
  }

  function selectionCheck(size) {
    const circle = element("span", null, "pg-nf-check is-" + size);
    circle.setAttribute("aria-hidden", "true");
    circle.append(element("span", null, "pg-nf-check-mark"));
    return circle;
  }

  function setSelectionCheck(button, circle, state) {
    circle.dataset.state = state;
    button.setAttribute("aria-checked", state === "all" ? "true" : state === "some" ? "mixed" : "false");
  }

  async function openCycleModal({ api, study, analytics, profile, onSave } = {}) {
    const doc = root.document;
    const cycleApi = root.Papiragram?.cycle;
    if (!doc || !cycleApi || !api) return;

    const existing = doc.getElementById("pg-cycle-backdrop");
    if (existing) {
      existing.querySelector("button")?.focus();
      return;
    }

    const opener = doc.activeElement;
    const controller = new AbortController();
    const { signal } = controller;
    const allPages = root.mhPapiragramStudy.all;
    const selected = new Set();
    const rows = new Map();
    let selectionRevision = 0;

    const backdrop = element("div", null, "pg-sheet-backdrop pg-selection-backdrop");
    backdrop.id = "pg-cycle-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "pg-cycle-title");
    backdrop.setAttribute("aria-describedby", "pg-cycle-description");

    const sheet = element("div", null, "pg-sheet pg-filter-sheet");
    const handle = element("div", null, "pg-sheet-handle");
    handle.setAttribute("aria-hidden", "true");
    const head = element("header", null, "pg-native-header pg-nf-head");
    const title = element("h2", "Feed Personalizado", "pg-native-header-title");
    title.id = "pg-cycle-title";
    const closeBtn = button(null, close);
    closeBtn.className = "pg-circle-btn pg-nf-close";
    closeBtn.setAttribute("aria-label", "Fechar Feed Personalizado");
    closeBtn.append(ICONS.close());
    head.append(title, closeBtn);

    const subtitle = element("p", "Escolha uma prova pra marcar as matérias dela ou monte seu ciclo do seu jeito.", "pg-nf-sub");
    subtitle.id = "pg-cycle-description";
    const body = element("div", null, "pg-sheet-body pg-filter-body");
    const presets = element("div", null, "pg-cycle-presets");
    const careers = element("div", null, "pg-nf-chips pg-cycle-careers");
    let careerGroup = "";
    careers.setAttribute("role", "group");
    careers.setAttribute("aria-label", "Tipo de carreira");
    const examField = element("details", null, "pg-cycle-exam-field");
    const exam = element("summary", null, "pg-cycle-select");
    exam.setAttribute("aria-disabled", "true");
    const examLabel = element("span", "Carregando provas…");
    const examOptions = element("div", null, "pg-cycle-exam-options");
    const examIcon = ICONS.clipboard();
    const examChevron = ICONS.chevronDown();
    examIcon.setAttribute("aria-hidden", "true");
    examChevron.setAttribute("aria-hidden", "true");
    exam.append(examIcon, examLabel, examChevron);
    examField.append(exam, examOptions);
    exam.addEventListener("click", event => {
      if (!examOptions.childElementCount) event.preventDefault();
    });
    presets.append(careers, examField);

    const tools = element("div", null, "pg-cycle-tools");
    const countLabel = element("span", "Carregando matérias…", "pg-cycle-count");
    countLabel.setAttribute("role", "status");
    const toggleAll = button("Selecionar todas", () => select(rows.keys()));
    toggleAll.className = "pg-nf-clear";
    toggleAll.disabled = true;
    tools.append(countLabel, toggleAll);

    const list = element("div", null, "pg-nf-disc-list");
    const footer = element("footer", null, "pg-filter-footer");
    const clear = button("Limpar", () => select([]));
    clear.className = "pg-nf-clear";
    const save = button("Salvar ciclo", () => {
      if (!selected.size) return;
      const ids = [...rows.keys()].filter(id => selected.has(id));
      cycleApi.setIds(ids, profile?.user_id);
      close();
      onSave?.(ids);
    });
    save.className = "pg-nf-apply";
    clear.disabled = save.disabled = true;
    footer.append(clear, save);

    body.append(presets, tools, list);
    sheet.append(handle, head, subtitle, body, footer);
    backdrop.append(sheet);
    doc.body.append(backdrop);

    function close() {
      controller.abort();
      backdrop.remove();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    }

    function syncSelection() {
      const count = selected.size;
      const total = rows.size;
      for (const [id, { row, circle }] of rows) {
        setSelectionCheck(row, circle, selected.has(id) ? "all" : "none");
      }
      countLabel.textContent = total ? number(count) + " de " + number(total) +
        (total === 1 ? " matéria selecionada" : " matérias selecionadas") : "Nenhuma matéria disponível.";
      toggleAll.disabled = count === total;
      clear.disabled = save.disabled = !count;
    }

    function select(ids) {
      selectionRevision++;
      selected.clear();
      for (const id of ids) if (rows.has(id)) selected.add(id);
      syncSelection();
    }

    backdrop.addEventListener("click", event => { if (event.target === backdrop) close(); });
    backdrop.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (examField.open && examField.contains(doc.activeElement)) {
          examField.open = false;
          exam.focus();
          return;
        }
        close();
      } else if (event.key === "Tab") {
        const controls = [...sheet.querySelectorAll("button:not(:disabled), summary")].filter(control => control.getClientRects().length);
        const first = controls[0];
        const last = controls.at(-1);
        if ((event.shiftKey && doc.activeElement === first) || (!event.shiftKey && doc.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }
    });
    closeBtn.focus();

    try {
      const cachedNodes = study?.allNodes?.();
      const allNodes = cachedNodes?.length ? cachedNodes
        : await allPages(page => api.listTaxonomyNodes({ ...page, signal }));
      if (signal.aborted) return;
      const activeNodes = allNodes.filter(node => node.is_active !== false);
      const nodeMap = new Map(activeNodes.map(node => [node.id, node]));
      const parents = new Set(activeNodes.map(node => node.parent_id).filter(Boolean));
      const disciplines = activeNodes.filter(node => node.level === 1)
        .sort(root.Papiragram.compareTaxonomyNodes);

      function disciplineId(nodeId) {
        let node = nodeMap.get(nodeId);
        while (node?.parent_id) node = nodeMap.get(node.parent_id);
        return node?.level === 1 ? node.id : null;
      }

      const topicCounts = new Map();
      for (const node of activeNodes) {
        if (node.level === 1 || parents.has(node.id)) continue;
        const id = disciplineId(node.id);
        if (id) topicCounts.set(id, (topicCounts.get(id) || 0) + 1);
      }

      const publishedIds = (analytics?.getSnapshot?.()?.disciplines || [])
        .filter(d => d.discipline_id && (Number(d.total_cards || d.approved_cards || 0) > 0 || d.topics?.length))
        .map(d => d.discipline_id);
      if (!publishedIds.length) {
        publishedIds.push(...new Set((study?.topics?.() || []).map(topic => topic.discipline_id).filter(Boolean)));
      }

      for (const disc of disciplines) {
        const row = button(null, () => {
          selectionRevision++;
          if (selected.has(disc.id)) selected.delete(disc.id);
          else selected.add(disc.id);
          syncSelection();
        });
        row.className = "pg-nf-disc pg-cycle-row";
        row.setAttribute("role", "checkbox");
        const avatar = element("span", disciplineInitials(disc.name), "ig-avatar-inner pg-nf-disc-av");
        avatar.setAttribute("aria-hidden", "true");
        applyDisciplineAvatar(avatar, disc.name, disc.slug, disc.avatar_url);
        const info = element("span", null, "pg-nf-disc-meta");
        const topics = topicCounts.get(disc.id) || 0;
        info.append(element("span", disc.name, "pg-nf-disc-title"),
          element("span", number(topics) + (topics === 1 ? " assunto" : " assuntos"), "pg-nf-disc-count"));
        const circle = selectionCheck("lg");
        row.append(avatar, info, circle);
        rows.set(disc.id, { row, circle });
        list.append(row);
      }

      select(cycleApi.resolveActiveIds(disciplines, publishedIds, profile?.user_id));
      if (!rows.size) return;

      const templates = (await allPages(page => api.listExamTemplates({ ...page, signal })).catch(() => []))
        .filter(template => template.id && String(template.title || template.name || "").trim());
      if (signal.aborted) return;
      const labels = { policial: "Policial", tribunais: "Tribunais", fiscal: "Fiscal", geral: "Geral" };
      const icons = {
        fiscal: () => svgEl("0 0 24 24", [["rect", { x: 5, y: 3, width: 14, height: 18, rx: 2 }], ["path", { d: "M8 8h8m-8 4h2m4 0h2m-8 4h2m4 0h2" }]]),
        policial: () => svgEl("0 0 24 24", [["path", { d: "M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Z" }]]),
        tribunais: () => svgEl("0 0 24 24", [["path", { d: "m3 9 9-5 9 5H3Zm1 11h16M7 10v6m5-6v6m5-6v6M3 17h18" }]]),
        geral: ICONS.clipboard
      };
      const groups = [...new Set(templates.map(template => template.career_group).filter(Boolean))];
      groups.sort((a, b) => (labels[a] || a).localeCompare(labels[b] || b, "pt-BR"));
      for (const group of ["", ...groups]) {
        const chip = button(group ? labels[group] || group : "Todas", () => {
          if (careerGroup === group) return;
          careerGroup = group;
          selectionRevision++;
          for (const option of careers.children) {
            option.setAttribute("aria-pressed", String(option === chip));
          }
          syncSelection();
          filterExams();
        });
        chip.className = "pg-nf-chip";
        chip.dataset.career = group;
        const icon = (Object.hasOwn(icons, group) ? icons[group] : ICONS.grid)();
        icon.setAttribute("aria-hidden", "true");
        chip.prepend(icon);
        chip.setAttribute("aria-pressed", String(!group));
        careers.append(chip);
      }

      function filterExams() {
        const matches = templates.filter(template => !careerGroup || template.career_group === careerGroup);
        examField.open = false;
        examLabel.textContent = matches.length ? "Escolher prova" : "Nenhuma prova disponível";
        exam.setAttribute("aria-disabled", String(!matches.length));
        examOptions.replaceChildren(...matches.map(template => {
          const title = template.title || template.name;
          const option = button(title, () => chooseExam(template.id, title));
          option.className = "pg-native-row";
          return option;
        }));
      }

      async function chooseExam(templateId, title) {
        examField.open = false;
        examLabel.textContent = title;
        exam.focus();
        const revision = ++selectionRevision;
        syncSelection();
        countLabel.textContent = "Carregando matérias da prova…";
        try {
          const links = await allPages(page => api.listExamTemplateNodes({ ...page, templateId, signal }));
          if (signal.aborted || revision !== selectionRevision) return;
          const ids = new Set(links.map(link => disciplineId(link.node_id)).filter(id => rows.has(id)));
          if (ids.size) select(ids);
          else {
            examLabel.textContent = "Escolher prova";
            countLabel.textContent = "Esta prova ainda não tem matérias no ciclo.";
          }
        } catch (_) {
          if (!signal.aborted && revision === selectionRevision) {
            examLabel.textContent = "Escolher prova";
            countLabel.textContent = "Não deu pra carregar esta prova. Tenta de novo.";
          }
        }
      }
      filterExams();
    } catch (_) {
      if (!signal.aborted) countLabel.textContent = "Não deu pra carregar as matérias. Tenta abrir o ciclo de novo.";
    }
  }

  function openReportSheet({ card, item, disciplineSlug = null, proficiencyLevel = null, profile = null, api = null, onReported = null } = {}) {
    const doc = root.document;
    const reports = root.Papiragram?.reports;
    if (!doc || !reports || !card?.id) return;

    const existing = doc.getElementById("pg-report-backdrop");
    if (existing) existing.remove();

    const backdrop = element("div", null, "pg-sheet-backdrop pg-report-backdrop");
    backdrop.id = "pg-report-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "Sinalizar problema no card");

    const sheet = element("div", null, "pg-sheet pg-report-sheet");
    const head = element("div", null, "pg-sheet-head");
    const title = element("h2", "Sinalizar problema", "pg-sheet-title");
    const closeBtn = element("button", "✕", "ig-icon-btn");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Fechar sinalização");
    head.append(title, closeBtn);

    const body = element("div", null, "pg-sheet-body pg-report-body");
    const shortId = String(card.id).slice(0, 8);
    const typeLabels = { question: "Questão", carousel: "Carrossel", short_post: "Post", poll: "Enquete", photo_post: "Foto" };
    const cardRef = element("p", (typeLabels[card.card_type] || "Card") + " · #" + shortId + (disciplineSlug ? " · " + disciplineSlug : ""), "pg-report-ref");

    let selectedReason = null;
    const reasonsGrid = element("div", null, "pg-report-reasons");
    const reasonBtns = [];

    const disputeLabel = element("label", null, "pg-report-check");
    const disputeCb = element("input");
    disputeCb.type = "checkbox";
    const isErrorAttempt = Boolean(item?.resolved && item?.correct === false);
    disputeCb.checked = isErrorAttempt;
    disputeLabel.append(disputeCb, element("span", "Desconsiderar esta tentativa nas minhas estatísticas até a revisão"));
    disputeLabel.hidden = true;

    const inputWrap = element("div", null, "pg-report-input-wrap");
    const input = element("textarea", null, "pg-report-input");
    input.rows = 2;
    input.maxLength = 280;
    input.placeholder = "Quer explicar o porquê em 1 frase? (opcional)";
    inputWrap.append(input);

    const statusMsg = element("p", "", "pg-report-status");
    statusMsg.setAttribute("role", "status");

    const footer = element("div", null, "pg-cycle-foot");
    const sendBtn = button("Enviar sinalização", async () => {
      if (!selectedReason) return;
      sendBtn.disabled = true;
      statusMsg.textContent = "Registrando sinalização…";
      try {
        const res = await reports.submitReport({
          card,
          reason: selectedReason,
          details: input.value,
          wasCorrect: item?.resolved ? Boolean(item.correct) : null,
          selectedOption: item?.chosen || null,
          proficiencyLevel,
          disciplineSlug,
          disputeAttempt: !disputeLabel.hidden && disputeCb.checked,
          userId: profile?.user_id || null,
          api
        });
        close();
        if (typeof onReported === "function") onReported(res);
      } catch (err) {
        statusMsg.textContent = err?.message || "Não foi possível enviar agora.";
        sendBtn.disabled = false;
      }
    }, true);
    sendBtn.className = "pg-btn-3d pg-cycle-save";
    sendBtn.disabled = true;
    footer.append(sendBtn);

    reports.REPORT_REASONS.forEach(r => {
      const pill = button(r.label, () => {
        selectedReason = r.id;
        reasonBtns.forEach(b => {
          const active = b.dataset.reason === r.id;
          b.classList.toggle("is-selected", active);
          b.setAttribute("aria-pressed", String(active));
        });
        const allowDispute = isErrorAttempt && (r.id === "gabarito_errado" || r.id === "desatualizada");
        disputeLabel.hidden = !allowDispute;
        sendBtn.disabled = false;
      });
      pill.className = "pg-report-pill";
      pill.dataset.reason = r.id;
      pill.setAttribute("aria-pressed", "false");
      reasonBtns.push(pill);
      reasonsGrid.append(pill);
    });

    body.append(cardRef, reasonsGrid, disputeLabel, inputWrap, statusMsg);
    sheet.append(head, body, footer);
    backdrop.append(sheet);
    doc.body.append(backdrop);

    function close() { backdrop.remove(); }
    closeBtn.addEventListener("click", close);
    backdrop.addEventListener("click", e => { if (e.target === backdrop) close(); });
    backdrop.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); close(); } });
    closeBtn.focus();
  }

  function openShareChoiceMenu({ onSharePng, onShareChallenge } = {}) {
    const doc = root.document;
    if (!doc) return;
    const existing = doc.getElementById("pg-share-choice-backdrop");
    if (existing) existing.remove();

    const backdrop = element("div", null, "pg-sheet-backdrop pg-share-choice-backdrop");
    backdrop.id = "pg-share-choice-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "Opções de compartilhamento");

    const sheet = element("div", null, "pg-sheet pg-share-choice-sheet");
    const head = element("div", null, "pg-sheet-head");
    const title = element("h2", "Compartilhar card", "pg-sheet-title");
    const closeBtn = element("button", "✕", "ig-icon-btn");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Fechar opções");
    head.append(title, closeBtn);

    const body = element("div", null, "pg-sheet-body pg-share-choice-body");
    const optChallenge = button("Desafiar amigo (Link com prévia)", () => {
      close();
      if (typeof onShareChallenge === "function") onShareChallenge();
    }, true);
    optChallenge.className = "pg-btn-3d pg-share-choice-btn";

    const optPng = button("Baixar imagem para Stories (1080×1920)", () => {
      close();
      if (typeof onSharePng === "function") onSharePng();
    });
    optPng.className = "pg-pill-btn pg-share-choice-btn";

    body.append(optChallenge, optPng);
    sheet.append(head, body);
    backdrop.append(sheet);
    doc.body.append(backdrop);

    function close() { backdrop.remove(); }
    closeBtn.addEventListener("click", close);
    backdrop.addEventListener("click", e => { if (e.target === backdrop) close(); });
    backdrop.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); close(); } });
    closeBtn.focus();
  }

  const uiKit = Object.freeze({
    ICONS,
    element,
    svgEl,
    setupIcon,
    button,
    appendHighlightedText,
    richInto,
    number,
    hashText,
    applyAvatarStyle,
    applyDisciplineAvatar,
    disciplineAvatar,
    disciplineInitials,
    engagementFor,
    haptic,
    playFeedbackSound,
    spawnXpPop,
    openCycleModal, selectionCheck, setSelectionCheck,
    openReportSheet,
    openShareChoiceMenu
  });

  if (typeof module === "object" && module.exports) {
    module.exports = uiKit;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, { uiKit });
  }
})(typeof window !== "undefined" ? window : globalThis);
