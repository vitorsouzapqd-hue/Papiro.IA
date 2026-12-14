(function () {
  "use strict";

  const PG_DAILY_GOAL = 10;
  const TIER_NAMES = { bronze: "Bronze", silver: "Prata", gold: "Ouro", diamond: "Diamante" };
  const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

  function computeLevel(xp) {
    if (window.Papiragram?.levelFromXp) return window.Papiragram.levelFromXp(xp);
    if (window.mhPapiragramUi?.computeLevel) return window.mhPapiragramUi.computeLevel(xp);
    const val = Math.max(0, Math.floor(Number(xp) || 0));
    return { level: 1, xp: val, currentXp: val, nextLevelXp: 150, floorXp: 0, nextXp: 150, remaining: Math.max(0, 150 - val), stepXp: 150, pct: 0, phase: "Turista de Edital", phaseIndex: 1, phaseTagline: "Abriu o edital por curiosidade e resolveu ficar.", phaseDesc: "", isMaxLevel: false, maxLevel: 100, phases: [] };
  }

  function svgFromPaths(paths, { width = 18, height = 18, fill = "none" } = {}) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    if (fill === "currentColor") {
      svg.setAttribute("fill", "currentColor");
    } else {
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
    }
    for (const [tag, attrs] of paths) {
      const child = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) child.setAttribute(k, String(v));
      svg.append(child);
    }
    return svg;
  }

  const GAM_ICON_DEFS = {
    flame: { fill: "currentColor", paths: [["path", { "fill-rule": "evenodd", d: "M14.2 2.1c.3 3.1 1.9 5 3.7 7.2 1.5 1.9 2.6 3.7 2.6 6.1a8.5 8.5 0 0 1-17 0c0-2.6 1.1-5 3.3-7.1-.2 2 .5 3.2 1.4 3.9.3-3.6 2.4-7 6-10.1Zm-2 10.4c-2.4 2-3.7 3.5-3.7 5.3a3.5 3.5 0 0 0 7 0c0-1.3-.6-2.5-1.5-3.5-.2 1.1-.7 1.9-1.4 2.3.2-1.7 0-2.8-.4-4.1Z" }]] },
    shield: { paths: [["path", { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" }]] },
    sprout: { paths: [["path", { d: "M7 20h10" }], ["path", { d: "M10 20c5.5-2.5.8-6.4 3-10" }], ["path", { d: "M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" }], ["path", { d: "M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" }]] },
    crown: { paths: [["path", { d: "m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7z" }], ["path", { d: "M5 20h14" }]] },
    zap: { paths: [["path", { d: "M13 2 3 14h9l-1 8 10-12h-9l1-8z" }]] },
    award: { paths: [["circle", { cx: 12, cy: 8, r: 6 }], ["path", { d: "M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" }]] },
    star: { paths: [["path", { d: "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" }]] },
    bookmark: { paths: [["path", { d: "m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" }]] }
  };

  function gamIconNode(name, size = 18) {
    const def = GAM_ICON_DEFS[name] || GAM_ICON_DEFS.award;
    return svgFromPaths(def.paths, { width: size, height: size, fill: def.fill || "none" });
  }

  function domEl(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = String(text);
    if (className) node.className = className;
    return node;
  }

  function readSprintBest(userId) {
    try {
      const candidates = [
        userId ? localStorage.getItem("mh-estudos-papiragram-sprint-best-v1-" + userId) : null,
        localStorage.getItem("mh-estudos-papiragram-sprint-best-v1")
      ];
      return Math.max(0, ...candidates.map(v => Number(v) || 0));
    } catch (_) {
      return 0;
    }
  }

  function achSvg(paths) {
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
  }

  const ICO_FLAME = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M14.2 2.1c.3 3.1 1.9 5 3.7 7.2 1.5 1.9 2.6 3.7 2.6 6.1a8.5 8.5 0 0 1-17 0c0-2.6 1.1-5 3.3-7.1-.2 2 .5 3.2 1.4 3.9.3-3.6 2.4-7 6-10.1Zm-2 10.4c-2.4 2-3.7 3.5-3.7 5.3a3.5 3.5 0 0 0 7 0c0-1.3-.6-2.5-1.5-3.5-.2 1.1-.7 1.9-1.4 2.3.2-1.7 0-2.8-.4-4.1Z"/></svg>';
  const ICO_SHIELD = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/></svg>';
  const ICO_TROPHY = achSvg('<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>');

  const ACH_ICONS = {
    flame: ICO_FLAME,
    trophy: ICO_TROPHY,
    sprout: achSvg('<path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/>'),
    calendar: achSvg('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/>'),
    zap: achSvg('<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>'),
    award: achSvg('<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>'),
    crown: achSvg('<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7z"/><path d="M5 20h14"/>'),
    gem: achSvg('<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M11 3 8 9l4 12 4-12-3-6"/><path d="M2 9h20"/>'),
    rocket: achSvg('<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>'),
    mountain: achSvg('<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>'),
    star: achSvg('<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>'),
    trend: achSvg('<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>'),
    pencil: achSvg('<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>'),
    book: achSvg('<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>'),
    bulb: achSvg('<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>'),
    list: achSvg('<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>'),
    pie: achSvg('<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>'),
    refresh: achSvg('<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M3 21v-5h5"/>'),
    sparkles: achSvg('<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z"/>'),
    folder: achSvg('<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>'),
    archive: achSvg('<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>'),
    lock: achSvg('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
    thumb: achSvg('<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>'),
    eye: achSvg('<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>'),
    target: achSvg('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>'),
    swipe: achSvg('<path d="m17 11-5-5-5 5"/><path d="m17 18-5-5-5 5"/>'),
    check: achSvg('<circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/>'),
    poll: achSvg('<path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/>'),
    crosshair: achSvg('<circle cx="12" cy="12" r="9"/><path d="M22 12h-4"/><path d="M6 12H2"/><path d="M12 6V2"/><path d="M12 22v-4"/>'),
    dice: achSvg('<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1" fill="currentColor"/>'),
    bookmark: achSvg('<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>'),
    heart: achSvg('<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>'),
    layers: achSvg('<path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>'),
    moon: achSvg('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'),
    sun: achSvg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>'),
    utensils: achSvg('<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>')
  };

  function achIcon(name) {
    return ACH_ICONS[name] || ICO_TROPHY;
  }

  const PG_FAMILIES = [
    { id: "streak", name: "Tá Pago", desc: "Dias seguidos sem deixar a chama apagar (10 ações/dia)", stat: "streak", unit: "dias", icon: "flame",
      tiers: [
        { target: 1, label: "1 dia", tier: "bronze" },
        { target: 3, label: "3 dias", tier: "bronze" },
        { target: 7, label: "7 dias", tier: "silver" },
        { target: 14, label: "14 dias", tier: "silver" },
        { target: 21, label: "21 dias", tier: "gold" },
        { target: 30, label: "30 dias", tier: "gold" },
        { target: 60, label: "60 dias", tier: "diamond" }
      ]
    },
    { id: "swipes", name: "Polegar de Aço", desc: "Cards deslizados enquanto o concorrente via dancinha", stat: "swipes", unit: "cards", icon: "swipe",
      tiers: [
        { target: 10, label: "10", tier: "bronze" },
        { target: 25, label: "25", tier: "bronze" },
        { target: 50, label: "50", tier: "silver" },
        { target: 100, label: "100", tier: "silver" },
        { target: 250, label: "250", tier: "gold" },
        { target: 500, label: "500", tier: "gold" },
        { target: 1000, label: "1.000", tier: "diamond" }
      ]
    },
    { id: "questions", name: "Mão na Massa", desc: "Questões matadas na fila sem nem parecer estudo", stat: "questions", unit: "Q", icon: "check",
      tiers: [
        { target: 5, label: "5Q", tier: "bronze" },
        { target: 15, label: "15Q", tier: "bronze" },
        { target: 30, label: "30Q", tier: "silver" },
        { target: 60, label: "60Q", tier: "silver" },
        { target: 120, label: "120Q", tier: "gold" },
        { target: 250, label: "250Q", tier: "gold" },
        { target: 500, label: "500Q", tier: "diamond" }
      ]
    },
    { id: "polls", name: "Pitaco Certeiro", desc: "Enquetes respondidas no Papiragram", stat: "polls", unit: "enquetes", icon: "poll",
      tiers: [
        { target: 1, label: "1", tier: "bronze" },
        { target: 5, label: "5", tier: "bronze" },
        { target: 12, label: "12", tier: "silver" },
        { target: 25, label: "25", tier: "gold" },
        { target: 50, label: "50", tier: "diamond" }
      ]
    },
    { id: "combo", name: "Sem Piedade", desc: "Sequência de acertos no seco, sem errar nenhuma", stat: "bestCombo", unit: "seguidas", icon: "crosshair",
      tiers: [
        { target: 3, label: "3x", tier: "bronze" },
        { target: 5, label: "5x", tier: "silver" },
        { target: 8, label: "8x", tier: "silver" },
        { target: 12, label: "12x", tier: "gold" },
        { target: 20, label: "20x", tier: "diamond" }
      ]
    },
    { id: "roulettes", name: "Viciado na Roleta", desc: "Giros de roleta caçando assunto novo", stat: "roulettes", unit: "giros", icon: "dice",
      tiers: [
        { target: 1, label: "1", tier: "bronze" },
        { target: 5, label: "5", tier: "bronze" },
        { target: 15, label: "15", tier: "silver" },
        { target: 35, label: "35", tier: "gold" },
        { target: 75, label: "75", tier: "diamond" }
      ]
    },
    { id: "saves", name: "Pasta Secreta", desc: "Posts guardados nos Salvos pra não dar mole depois", stat: "saves", unit: "salvos", icon: "bookmark",
      tiers: [
        { target: 1, label: "1", tier: "bronze" },
        { target: 5, label: "5", tier: "bronze" },
        { target: 12, label: "12", tier: "silver" },
        { target: 25, label: "25", tier: "gold" },
        { target: 50, label: "50", tier: "diamond" }
      ]
    },
    { id: "likes", name: "Só no Coraçãozão", desc: "Curtidas e duplos toques distribuídos no feed", stat: "likes", unit: "curtidas", icon: "heart",
      tiers: [
        { target: 5, label: "5", tier: "bronze" },
        { target: 15, label: "15", tier: "silver" },
        { target: 40, label: "40", tier: "silver" },
        { target: 100, label: "100", tier: "gold" },
        { target: 250, label: "250", tier: "diamond" }
      ]
    },
    { id: "carousels", name: "Lê Até o Fim", desc: "Carrosséis passados até o último card sem preguiça", stat: "carousels", unit: "carrosséis", icon: "layers",
      tiers: [
        { target: 1, label: "1", tier: "bronze" },
        { target: 5, label: "5", tier: "silver" },
        { target: 15, label: "15", tier: "gold" },
        { target: 35, label: "35", tier: "diamond" }
      ]
    },
    { id: "hours", name: "Fora de Hora", desc: "Concorrente roncando e você aqui papirando no feed", stat: "hours", unit: "turnos", icon: "moon",
      tiers: [
        { target: 1, statKey: "dawn", customTitle: "Coruja da Madrugada (00h–05h)", label: "Madrugada", tier: "gold", icon: "moon", fam: "dawn" },
        { target: 1, statKey: "morning", customTitle: "Antes do Café (05h–07h30)", label: "Alvorada", tier: "silver", icon: "sun", fam: "morning" },
        { target: 1, statKey: "lunch", customTitle: "Papiro do Almoço (11h30–14h)", label: "Almoço", tier: "bronze", icon: "utensils", fam: "lunch" }
      ]
    }
  ];

  const PG_TIER_ICONS = {
    streak: ["sprout", "flame", "calendar", "zap", "award", "crown", "gem"],
    swipes: ["swipe", "rocket", "trend", "mountain", "star", "award", "gem"],
    questions: ["check", "pencil", "book", "bulb", "target", "trophy", "crown"],
    polls: ["poll", "list", "pie", "trend", "trophy"],
    combo: ["crosshair", "zap", "flame", "crown", "gem"],
    roulettes: ["dice", "refresh", "sparkles", "star", "trophy"],
    saves: ["bookmark", "folder", "archive", "lock", "gem"],
    likes: ["heart", "thumb", "sparkles", "flame", "crown"],
    carousels: ["layers", "eye", "book", "trophy"]
  };

  PG_FAMILIES.forEach((fam, fi) => {
    fam.tiers.forEach((t, ti) => {
      if (!t.icon) {
        const list = PG_TIER_ICONS[fam.id] || [];
        t.icon = list[ti] || fam.icon;
      }
      t.fam = "c" + (((fi * 7 + ti * 5) % 12) + 1);
    });
  });

  function isoDay(d) {
    const dt = d || new Date();
    return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
  }

  function haptic(pattern) {
    try {
      if (navigator && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
    } catch (e) {}
  }

  function create(options = {}) {
    const getBannerEl = typeof options.bannerEl === "function" ? options.bannerEl : () => options.bannerEl;
    const sheetBackdropEl = options.sheetBackdropEl || document.getElementById("pg-sheet-backdrop");
    const sheetBodyEl = options.sheetBodyEl || document.getElementById("pg-sheet-body");
    let unbeatenLoadPromise = null;
    const sheetCloseEl = options.sheetCloseEl || document.getElementById("btn-pg-sheet-close");
    const skipMeta = typeof options.skipMeta === "function" ? options.skipMeta : () => Boolean(options.skipMeta);

    let pgMeta;
    let pgMetaSnapshot;
    const achQueue = [];
    let achBusy = false;
    let bannerAccount = null;
    let dismissBanner = null;
    const announced = new Set();
    const bannerStorage = "mh-estudos-papiragram-achievement-banners-v1:";
    let triggerEl = null;

    function loadMeta() {
      pgMetaSnapshot = window.mhSync.readPapiragramMeta();
      pgMeta = JSON.parse(JSON.stringify(pgMetaSnapshot));
      return pgMeta;
    }

    function saveMeta() {
      try {
        pgMetaSnapshot = window.mhSync.writePapiragramMeta(pgMetaSnapshot, pgMeta);
        pgMeta = JSON.parse(JSON.stringify(pgMetaSnapshot));
      } catch (e) {
        if (window.mhEstudosShowToast) window.mhEstudosShowToast("Não consegui salvar o progresso do Papiragram.");
      }
    }

    loadMeta();

    function isDayComplete(k) {
      return (Number(pgMeta.days[k]) || 0) >= PG_DAILY_GOAL || Boolean(pgMeta.shieldedDays[k]);
    }

    function protectPreviousDay() {
      const yestDate = new Date();
      yestDate.setDate(yestDate.getDate() - 1);
      const yestKey = isoDay(yestDate);

      if (!isDayComplete(yestKey) && pgMeta.shields > 0) {
        const twoBack = new Date(yestDate);
        twoBack.setDate(twoBack.getDate() - 1);
        if (isDayComplete(isoDay(twoBack))) {
          pgMeta.shieldedDays[yestKey] = true;
          pgMeta.shields = Math.max(0, pgMeta.shields - 1);
        }
      }
    }

    function computeStreak() {
      const today = isoDay();
      let streak = 0;
      const cursor = new Date();
      if (!isDayComplete(today)) cursor.setDate(cursor.getDate() - 1);
      for (let i = 0; i < 365; i++) {
        const k = isoDay(cursor);
        if (isDayComplete(k)) {
          streak += 1;
          cursor.setDate(cursor.getDate() - 1);
        } else {
          break;
        }
      }
      return streak;
    }

    function showNextBanner() {
      const elAchBanner = getBannerEl();
      const next = achQueue[0];
      const view = next?.unlock && window.Papiragram?.achievementView;
      if (achBusy || !next || (!view && !elAchBanner)) return;
      achBusy = true;
      const genericToast = document.getElementById("mh-estudos-toast");
      if (genericToast) genericToast.hidden = true;
      const item = achQueue.shift();
      if (view) {
        dismissBanner = view.openCelebration(item.entry, item.unlock, null, () => {
          dismissBanner = null;
          achBusy = false;
          showNextBanner();
        });
        announced.add(item.entry.id);
        try { localStorage.setItem(bannerStorage + bannerAccount, JSON.stringify([...announced])); }
        catch (_) { /* Memory still deduplicates during this visit. */ }
        window.Papiragram.achievementClient?.acknowledge?.(bannerAccount, item.entry.id);
        return;
      }
      elAchBanner.setAttribute("data-tier", item.tier);
      elAchBanner.setAttribute("data-fam", item.fam || "c1");
      elAchBanner.innerHTML =
        '<span class="ig-ach-badge" aria-hidden="true">' + achIcon(item.icon) + "</span>" +
        '<span class="ig-ach-meta">' +
          '<span class="ig-ach-title">' + item.title + "</span>" +
          '<span class="ig-ach-sub">' + item.sub + "</span>" +
        "</span>" +
        '<span class="ig-ach-pill">' + (TIER_NAMES[item.tier] || "Medalha") + "</span>";
      elAchBanner.hidden = false;
      void elAchBanner.offsetWidth;
      elAchBanner.classList.add("is-show");
      haptic([16, 26, 20]);

      setTimeout(() => {
        elAchBanner.classList.remove("is-show");
        setTimeout(() => {
          elAchBanner.hidden = true;
          achBusy = false;
          showNextBanner();
        }, 260);
      }, 3200);
    }

    function enqueueAch(item) {
      achQueue.push(item);
      showNextBanner();
    }

    function announce(rows, userId) {
      if (bannerAccount !== userId) {
        achQueue.length = 0;
        announced.clear();
        dismissBanner?.();
        bannerAccount = userId;
      }
      try {
        for (const id of JSON.parse(localStorage.getItem(bannerStorage + userId) || "[]")) announced.add(id);
      } catch (_) { /* Memory still deduplicates during this visit. */ }
      for (const unlock of rows || []) {
        const entry = window.Papiragram?.achievementCatalog?.byId[unlock.achievement_id];
        if (!entry || unlock.historical) continue;
        if (announced.has(entry.id)) {
          window.Papiragram.achievementClient?.acknowledge?.(userId, entry.id);
          continue;
        }
        if (achQueue.some(item => item.entry?.id === entry.id)) continue;
        enqueueAch({ entry, unlock });
      }
    }

    function evaluate(silent) {
      const streak = computeStreak();
      const newlyUnlocked = [];
      let changed = false;
      PG_FAMILIES.forEach(fam => {
        fam.tiers.forEach((t, ti) => {
          const achId = fam.id + "_" + (t.statKey || t.target);
          if (pgMeta.unlocked[achId]) return;
          const val = t.statKey
            ? (Number(pgMeta.stats[t.statKey]) || 0)
            : (fam.stat === "streak" ? streak : (Number(pgMeta.stats[fam.stat]) || 0));
          if (val >= t.target) {
            pgMeta.unlocked[achId] = Date.now();
            changed = true;
            if (!silent) {
              newlyUnlocked.push({
                id: achId,
                tier: t.tier,
                icon: t.icon || fam.icon,
                fam: t.fam || fam.id,
                title: t.customTitle || (fam.name + " " + (ROMAN[ti] || (ti + 1))),
                sub: fam.desc + " (" + t.label + ")"
              });
            }
          }
        });
      });
      if (changed) saveMeta();
      if (!options.expanded) newlyUnlocked.forEach(enqueueAch);
    }

    function checkTimeOfDayTag() {
      const now = new Date();
      const mins = now.getHours() * 60 + now.getMinutes();
      if (mins < 300) pgMeta.stats.dawn = 1;
      if (mins >= 300 && mins <= 450) pgMeta.stats.morning = 1;
      if (mins >= 690 && mins <= 840) pgMeta.stats.lunch = 1;
    }

    function rewardStreak() {
      const weeks = Math.floor(computeStreak() / 7);
      if (weeks <= pgMeta.rewardedWeeks) return false;
      pgMeta.rewardedWeeks = weeks;
      pgMeta.shields = Math.min(2, pgMeta.shields + 1);
      return true;
    }

    function recordAction(statKey, amount, extra = {}) {
      if (skipMeta()) return;
      loadMeta();
      checkTimeOfDayTag();
      protectPreviousDay();
      const inc = typeof amount === "number" ? amount : 1;
      const today = isoDay();
      const prevToday = Number(pgMeta.days[today]) || 0;
      const nextToday = prevToday + inc;
      pgMeta.days[today] = nextToday;
      if (statKey === "questions") {
        pgMeta.questionsByDay[today] = (pgMeta.questionsByDay[today] || 0) + inc;
      }
      if (statKey) pgMeta.stats[statKey] = (Number(pgMeta.stats[statKey]) || 0) + inc;
      if (typeof extra.bestCombo === "number" && extra.bestCombo > (pgMeta.stats.bestCombo || 0)) {
        pgMeta.stats.bestCombo = extra.bestCombo;
      }

      if (prevToday < PG_DAILY_GOAL && nextToday >= PG_DAILY_GOAL) {
        const newStreak = computeStreak();
        rewardStreak();
        enqueueAch({
          tier: "gold",
          icon: "flame",
          fam: "c1",
          title: "Ofensiva salva! (" + newStreak + (newStreak === 1 ? " dia)" : " dias)"),
          sub: "10 hoje. Dava pra estar no Instagram, mas você papirou."
        });
      }

      saveMeta();
      evaluate(false);
      if (typeof options.onMetaChange === "function") options.onMetaChange();
    }

    function renderSheet(view = {}) {
      if (!sheetBodyEl) return;
      loadMeta();
      const activeTab = view.tab === "xp" ? "xp" : "streak";
      const analytics = window.Papiragram?.analytics;
      const charts = window.Papiragram?.charts;
      const snapshot = view.snapshot || analytics?.getSnapshot?.() || null;
      const profile = view.profile || window.Papiragram?.state?.getProfile?.() || null;
      const totalXp = view.totalXp != null ? Number(view.totalXp) : Number(profile?.total_xp ?? snapshot?.summary?.total_xp ?? 0);
      const streak = Math.max(computeStreak(), Number(view.remoteStreak ?? profile?.streak_count) || 0);
      const sprintBest = readSprintBest(profile?.user_id);
      const bridge = window.Papiragram?.__shellBridge;
      const unbeatenBest = Math.max(
        0,
        Number(bridge?.getUnbeatenBest?.() || 0),
        Number(snapshot?.summary?.unbeaten_best || 0),
        Number(snapshot?.summary?.general_best_streak || 0)
      );
      if (profile?.user_id && !bridge?.isUnbeatenRecordsLoaded?.() && typeof bridge?.loadUnbeatenRecords === "function") {
        if (!unbeatenLoadPromise) {
          unbeatenLoadPromise = Promise.resolve(bridge.loadUnbeatenRecords())
            .then(() => { if (sheetBodyEl?.isConnected) renderSheet(view); })
            .catch(() => {})
            .finally(() => { unbeatenLoadPromise = null; });
        }
      }
      const savedCount = Number(profile?.access?.saved_count || 0);
      const curatorCount = Number(window.Papiragram?.reports?.getCuratorSummary?.()?.fixedCount || 0);
      const dailyGoal = Number(window.Papiragram?.celebrations?.getDailyGoalState?.()?.target || PG_DAILY_GOAL) || PG_DAILY_GOAL;

      const data = typeof analytics?.buildGamificationData === "function"
        ? analytics.buildGamificationData({
            profile: { ...(profile || {}), total_xp: totalXp, streak_count: streak },
            snapshot,
            meta: pgMeta,
            sprintBest,
            unbeatenBest,
            curatorCount,
            savedCount,
            dailyGoal,
            streak
          })
        : {
            xp: totalXp,
            levelInfo: computeLevel(totalXp),
            nextLevelRemaining: computeLevel(totalXp).remaining,
            nextLevelTarget: computeLevel(totalXp).level + 1,
            streak,
            bestStreak: streak,
            todayCount: Number(pgMeta.days[isoDay()]) || 0,
            dailyGoal,
            remainingToday: Math.max(0, dailyGoal - (Number(pgMeta.days[isoDay()]) || 0)),
            todayGuaranteed: (Number(pgMeta.days[isoDay()]) || 0) >= dailyGoal,
            weekDays: [],
            achievements: []
          };

      const sheetEl = sheetBackdropEl?.querySelector(".pg-sheet");
      const headEl = sheetEl?.querySelector(".pg-sheet-head");
      const titleEl = document.getElementById("pg-sheet-title");
      if (sheetEl) {
        sheetEl.classList.add("pg-gam-sheet");
        if (!sheetEl.querySelector(".pg-sheet-handle")) {
          const handle = domEl("div", null, "pg-sheet-handle");
          handle.setAttribute("aria-hidden", "true");
          sheetEl.prepend(handle);
        }
      }
      if (headEl) headEl.classList.add("pg-native-header", "pg-gam-native-head");
      if (titleEl) {
        titleEl.classList.add("pg-native-header-title");
        titleEl.textContent = "Seu progresso";
      }
      if (sheetCloseEl) {
        sheetCloseEl.className = "pg-circle-btn pg-gam-close";
      }

      if (sheetEl && headEl) {
        let tablist = sheetEl.querySelector(".pg-gam-tabs");
        if (!tablist) {
          tablist = domEl("div", null, "pg-gam-tabs");
          tablist.setAttribute("role", "tablist");
          tablist.setAttribute("aria-label", "Seções de progresso");
          tablist.addEventListener("keydown", event => {
            const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
            if (!keys.includes(event.key)) return;
            event.preventDefault();
            const tabs = [...tablist.querySelectorAll("button")];
            const index = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
              : (tabs.indexOf(event.target) + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
            tabs[index].click();
            tabs[index].focus();
          });
          const tabXp = domEl("button", "XP e Níveis", "pg-gam-tab");
          tabXp.type = "button";
          tabXp.setAttribute("role", "tab");
          tabXp.dataset.gamTab = "xp";
          tabXp.id = "pg-gam-tab-xp";
          const tabStreak = domEl("button", "Ofensivas e Conquistas", "pg-gam-tab");
          tabStreak.type = "button";
          tabStreak.dataset.gamTab = "streak";
          tabStreak.id = "pg-gam-tab-streak";
          tablist.append(tabXp, tabStreak);
          headEl.insertAdjacentElement("afterend", tablist);
        }
        const buttons = [...tablist.querySelectorAll("[data-gam-tab]")];
        buttons.forEach(btn => {
          const isSel = btn.dataset.gamTab === activeTab;
          btn.setAttribute("aria-selected", String(isSel));
          btn.setAttribute("aria-controls", sheetBodyEl.id);
          btn.tabIndex = isSel ? 0 : -1;
          btn.classList.toggle("is-active", isSel);
          btn.onclick = () => {
            if (btn.dataset.gamTab === activeTab) return;
            renderSheet({ ...view, tab: btn.dataset.gamTab });
            sheetBodyEl.scrollTop = 0;
          };
        });
      }

      sheetBodyEl.setAttribute("role", "tabpanel");
      sheetBodyEl.setAttribute("aria-labelledby", "pg-gam-tab-" + activeTab);

      const fmt = n => Number(n || 0).toLocaleString("pt-BR");
      const blocks = [];

      if (activeTab === "xp") {
        const lvl = data.levelInfo;
        const isMaxLevel = Boolean(lvl.isMaxLevel || Number(lvl.level) >= 100);
        const hero = domEl("section", null, "pg-gam-flat-hero pg-gam-level");
        hero.setAttribute("aria-label", "Patamar atual de XP");
        const top = domEl("div", null, "pg-gam-hero-top");
        const left = domEl("div", null, "pg-gam-hero-left");
        const level = domEl("div", null, "pg-native-row-copy");
        level.append(domEl("h3", "Nível " + fmt(lvl.level), "pg-gam-lvl-title"),
          domEl("span", lvl.phase || "Turista de Edital", "pg-gam-phase-lbl"));
        const icon = window.Papiragram?.shell?.renderAccountAvatar(profile, "pg-gam-level-icon") ||
          domEl("span", (profile?.display_name?.trim().slice(0, 2) || "PG").toUpperCase(), "pg-gam-level-icon");
        icon.setAttribute("aria-hidden", "true");
        left.append(icon, level);
        const total = domEl("div", null, "pg-gam-level-total");
        total.append(domEl("strong", fmt(data.xp), "pg-gam-xp-total"), domEl("small", "XP total"));
        top.append(left, total);

        const track = domEl("div", null, "pg-profile-xp-track-thin");
        track.setAttribute("role", "progressbar");
        track.setAttribute("aria-label", isMaxLevel ? "Nível máximo atingido" : "Progresso no nível atual");
        track.setAttribute("aria-valuemin", "0");
        track.setAttribute("aria-valuemax", "100");
        track.setAttribute("aria-valuenow", String(isMaxLevel ? 100 : lvl.pct));
        const fill = domEl("span", null, "pg-profile-xp-fill-thin");
        fill.style.width = (isMaxLevel ? 100 : lvl.pct) + "%";
        track.append(fill);

        const legendRow = domEl("div", null, "pg-profile-xp-legend");
        if (isMaxLevel) {
          legendRow.append(
            domEl("span", "Nível máximo atingido"),
            domEl("span", lvl.phase || "Lenda do Papiro")
          );
        } else {
          legendRow.append(
            domEl("span", "Próximo nível · " + fmt(data.nextLevelTarget)),
            domEl("span", "Faltam " + fmt(data.nextLevelRemaining) + " XP")
          );
        }
        hero.append(top, legendRow, track);
        blocks.push(hero);

        const phases = window.Papiragram?.XP_PHASES || lvl.phases || [];
        if (phases.length) {
          const divPhases = domEl("div", null, "pg-section-divider");
          divPhases.setAttribute("aria-hidden", "true");
          blocks.push(divPhases);

          const phasesSec = domEl("section", null, "pg-gam-flat-sec");
          const phasesHead = domEl("div", null, "pg-section-head");
          phasesHead.append(
            domEl("h3", "Trilha das 12 faixas", "pg-gam-sec-title"),
            domEl("span", "Faixa " + fmt(lvl.phaseIndex || 1) + " de " + fmt(phases.length), "pg-gam-hm-meta")
          );
          const phasesList = domEl("div", null, "pg-gam-flat-list");
          phases.forEach((phase, idx) => {
            const pNum = phase.index || (idx + 1);
            const pDone = lvl.level > phase.maxLevel;
            const pCurrent = lvl.level >= phase.minLevel && lvl.level <= phase.maxLevel;
            const stateClass = pCurrent ? "is-current" : pDone ? "is-done" : "is-locked";
            const row = domEl("div", null, "pg-native-row pg-gam-phase-row " + stateClass);
            const copy = domEl("span", null, "pg-native-row-copy");
            copy.append(
              domEl("strong", pNum + ". " + phase.name),
              domEl("small", "Nv. " + fmt(phase.minLevel) + " a " + fmt(phase.maxLevel) + " · " + fmt(phase.entryXp) + " XP")
            );
            if (pCurrent && phase.tagline) {
              copy.append(domEl("small", phase.tagline, "pg-gam-phase-tagline"));
            }
            const stateLabel = pCurrent ? "Atual" : pDone ? "Concluída" : "Bloqueada";
            row.append(copy, domEl("span", stateLabel, "pg-gam-phase-state"));
            phasesList.append(row);
          });
          phasesSec.append(phasesHead, phasesList);
          blocks.push(phasesSec);
        }

        const div1 = domEl("div", null, "pg-section-divider");
        div1.setAttribute("aria-hidden", "true");
        blocks.push(div1);

        // Bloco Central: Heatmap de Atividade Diária
        const hm = data.heatmap || analytics?.buildDailyActivityHeatmap?.({ daysMap: pgMeta.questionsByDay || {}, dailySeries: view.snapshot?.daily_series || [] });
        const hmSec = domEl("section", null, "pg-gam-hm-sec");
        const hmHead = domEl("div", null, "pg-gam-hm-head");
        const hmTotal = Number(hm?.totalAnswered || 0);
        hmHead.append(
          domEl("h3", "Atividade diária", "pg-gam-sec-title"),
          domEl("span", "Últimos " + fmt(hm?.totalDays || 84) + " dias · " + fmt(hmTotal) + (hmTotal === 1 ? " questão" : " questões"), "pg-gam-hm-meta")
        );

        const inspector = domEl("div", "", "pg-gam-hm-inspector");
        inspector.setAttribute("aria-live", "polite");
        const stories = window.Papiragram?.progressStories;
        const shareDay = stories ? domEl("button", null, "pg-nf-apply pg-progress-share-action") : null;
        const shareProfile = stories && profile?.user_id && window.mhSync.getSessionUserId?.() === profile.user_id
          ? domEl("button", null, "mh-btn mh-btn--secondary pg-progress-share-action") : null;
        if (shareDay) {
          shareDay.type = "button";
          shareDay.disabled = true;
          const icon = window.Papiragram.uiKit?.ICONS?.stories?.();
          if (icon) shareDay.append(icon);
          shareDay.append(domEl("span", "Compartilhar dia"));
          shareDay.addEventListener("click", () => {
            if (selection?.day.count > 0) stories.openDay({ key: selection.day.key, snapshot, heatmap: hm, profile }, shareDay);
          });
        }
        if (shareProfile) {
          shareProfile.type = "button";
          const icon = window.Papiragram.uiKit?.ICONS?.user?.();
          if (icon) shareProfile.append(icon);
          shareProfile.append(domEl("span", "Compartilhar perfil"));
          shareProfile.addEventListener("click", () => stories.openProfile({ profile, meta: pgMeta, streak, snapshot }, shareProfile));
        }
        const ns = "http://www.w3.org/2000/svg";
        const svgNode = (tag, attrs) => {
          const node = document.createElementNS(ns, tag);
          for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
          return node;
        };
        const columns = hm?.columns || [];
        const pitch = 22;
        const firstX = 18;
        const firstY = 18;
        const chart = svgNode("svg", {
          class: "pg-gam-hm-chart", viewBox: "0 0 " + (firstX + pitch * (columns.length || 12)) + " 172",
          role: "group", "aria-label": "Calendário de atividade diária"
        });
        const label = (text, x, y, anchor = "start") => {
          if (!text) return;
          const node = svgNode("text", { x, y, "text-anchor": anchor, "aria-hidden": "true" });
          node.textContent = text;
          chart.append(node);
        };
        for (const month of hm?.monthLabels || []) label(month.label, firstX + month.weekIndex * pitch + 8.5, 11, "middle");
        (hm?.rowLabels || []).forEach((day, row) => label(day, 1, firstY + row * pitch + 12));

        const cells = [];
        let selection = null;
        const selectDay = (item, focus = false) => {
          if (selection) {
            selection.node.setAttribute("tabindex", "-1");
            selection.node.setAttribute("aria-pressed", "false");
          }
          selection = item;
          item.node.setAttribute("tabindex", "0");
          item.node.setAttribute("aria-pressed", "true");
          inspector.textContent = item.label;
          if (shareDay) shareDay.disabled = !item.day.count;
          if (focus) item.node.focus();
        };

        columns.forEach((week, column) => week.forEach((day, row) => {
          if (day.outsideRange) return;
          const node = svgNode("rect", {
            x: firstX + column * pitch, y: firstY + row * pitch, width: 17, height: 17, rx: 3,
            class: "pg-gam-hm-cell", "data-level": day.level
          });
          chart.append(node);
          const count = Number(day.count) || 0;
          const description = count === 0 ? "Nenhuma questão" : count === 1 ? "1 questão resolvida" : fmt(count) + " questões resolvidas";
          const item = { node, day, index: column * 7 + row, label: day.labelDate + " · " + description };
          cells.push(item);
          node.setAttribute("role", "button");
          node.setAttribute("tabindex", "-1");
          node.setAttribute("aria-pressed", "false");
          node.setAttribute("aria-label", item.label);
          node.addEventListener("click", () => selectDay(item));
          node.addEventListener("keydown", event => {
            const offsets = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
            if (event.key === " " || event.key === "Enter") {
              event.preventDefault();
              selectDay(item);
            } else if (Object.hasOwn(offsets, event.key)) {
              event.preventDefault();
              const next = cells.find(candidate => candidate.index === item.index + offsets[event.key]);
              if (next) selectDay(next, true);
            }
          });
          if (day.isToday) selectDay(item);
        }));
        if (!selection && cells.length) selectDay(cells.at(-1));

        const hmFoot = domEl("div", null, "pg-gam-hm-foot");
        const legendScale = domEl("div", null, "pg-gam-hm-scale");
        legendScale.append(domEl("span", "Menos", "pg-gam-hm-scale-lbl"));
        for (let lv = 0; lv <= 5; lv++) {
          const sq = domEl("span", null, "pg-gam-hm-mini");
          sq.dataset.level = String(lv);
          legendScale.append(sq);
        }
        legendScale.append(domEl("span", "60+", "pg-gam-hm-scale-lbl"));
        hmFoot.append(inspector, legendScale);

        hmSec.append(hmHead, chart, hmFoot);
        if (shareDay) {
          const actions = domEl("div", null, "pg-progress-share-actions");
          actions.append(shareDay);
          if (shareProfile) actions.append(shareProfile);
          hmSec.append(actions);
        }
        blocks.push(hmSec);

        const div2 = domEl("div", null, "pg-section-divider");
        div2.setAttribute("aria-hidden", "true");
        blocks.push(div2);

        const xpSec = domEl("section", null, "pg-gam-flat-sec");
        const xpHead = domEl("div", null, "pg-section-head");
        xpHead.append(domEl("h3", "Como ganhar XP", "pg-gam-sec-title"));
        const xpList = domEl("div", null, "pg-gam-flat-list");

        const addReward = (label, detail, amount) => {
          const row = domEl("div", null, "pg-native-row pg-gam-xp-flat-row");
          const copy = domEl("span", null, "pg-native-row-copy");
          copy.append(domEl("strong", label), domEl("small", detail));
          row.append(copy, domEl("span", amount, "pg-gam-xp-val"));
          xpList.append(row);
        };

        addReward("Acertos no Para Você", "Por questão certa ou flashcard marcado como lembrado.", "10 XP");
        addReward("Acertos no Explorar", "Por questão certa ou flashcard marcado como lembrado.", "2 XP");
        addReward("Desafio de fim de semana", "Por questão certa.", "10 XP");
        addReward("Carrosséis e posts", "Ao concluir cada card pela primeira vez.", "3 XP");
        addReward("Enquetes", "Ao votar pela primeira vez em cada enquete.", "2 XP");
        addReward("XP em dobro", "Enquanto o bônus estiver ativo, os valores acima dobram.", "2×");

        const catalog = window.Papiragram?.achievementCatalog;
        if (options.expanded && catalog) {
          const bonusHead = domEl("div", null, "pg-section-head");
          bonusHead.append(domEl("h4", "Bônus de conquistas", "pg-gam-sec-title"));
          xpList.append(bonusHead);
          const active = window.Papiragram.achievementClient?.cached?.(profile?.user_id)?.active;
          const bonusNote = active
            ? "O XP entra uma vez por desbloqueio e mantém o mesmo valor com XP em dobro."
            : "Esses valores valem quando o bônus estiver ativo na sua conta. O crédito é único por desbloqueio.";
          const range = entries => {
            const values = entries.map(entry => entry.xp);
            return fmt(Math.min(...values)) + " a " + fmt(Math.max(...values)) + " XP";
          };
          xpList.append(domEl("p", bonusNote, "pg-gam-xp-note"));
          addReward("Trilhas", "Por nível desbloqueado, do nível 1 ao 7.", range(catalog.trails[0].levels));
          addReward("Secretas", "Por conquista revelada.", range(catalog.secrets));
        }
        xpSec.append(xpHead, xpList);
        blocks.push(xpSec);
      } else {
        const streakHero = domEl("section", null, "pg-gam-flat-hero");
        const top = domEl("div", null, "pg-gam-streak-top");
        const left = domEl("div", null, "pg-gam-streak-left");
        const flameBox = domEl("span", null, "pg-gam-flame" + (data.streak > 0 ? " is-lit" : ""));
        flameBox.append(gamIconNode("flame", 22));
        const countLabel = fmt(data.streak) + (data.streak === 1 ? " dia seguido" : " dias seguidos");
        left.append(flameBox, domEl("strong", countLabel, "pg-gam-streak-count"));
        const record = domEl("span", "Recorde · " + fmt(data.bestStreak) + (data.bestStreak === 1 ? " dia" : " dias"), "pg-gam-record-txt");
        top.append(left, record);

        const statusRow = domEl("div", null, "pg-gam-status-line");
        const dot = domEl("span", null, "pg-gam-status-dot " + (data.todayGuaranteed ? "is-ok" : "is-pending"));
        dot.setAttribute("aria-hidden", "true");
        const statusText = data.todayGuaranteed
          ? "Meta de hoje concluída"
          : (data.remainingToday === 1
              ? "Falta 1 card para bater a meta de hoje"
              : "Faltam " + fmt(data.remainingToday) + " cards para bater a meta de hoje");
        statusRow.append(dot, domEl("span", statusText));

        const weekWrap = domEl("div", null, "pg-gam-week-flat");
        const weekGrid = domEl("div", null, "pg-gam-week-grid");
        weekGrid.setAttribute("role", "group");
        weekGrid.setAttribute("aria-label", "Metas da semana");
        for (const day of data.weekDays) {
          const col = domEl("div", null, "pg-gam-week-col");
          if (day.isToday) col.setAttribute("aria-current", "date");
          const dotCls = "pg-gam-week-dot" +
            (day.done ? " is-done" : (day.shielded ? " is-shield" : "")) +
            (day.isToday ? " is-today" : "") +
            (day.isFuture ? " is-future" : "");
          const dayDot = domEl("span", null, dotCls);
          dayDot.setAttribute("role", "img");
          dayDot.setAttribute("aria-label", day.fullLabel + ": " + (day.done ? "concluído" : (day.shielded ? "protegido" : (day.isToday ? "pendente hoje" : "inativo"))));
          if (day.done) dayDot.append(gamIconNode("flame", 15));
          else if (day.shielded) dayDot.append(gamIconNode("shield", 14));
          col.append(domEl("span", day.shortLabel, "pg-gam-week-lbl"), dayDot);
          weekGrid.append(col);
        }
        weekWrap.append(weekGrid);

        streakHero.append(top, statusRow, weekWrap);

        const achSec = domEl("section", null, "pg-gam-flat-sec");
        const expanded = options.expanded && profile?.user_id && !window.PAPIRAGRAM_LOCAL_ONBOARDING &&
          window.Papiragram?.achievementView;
        if (expanded) {
          const streak = domEl("section", null, "pg-ach-streak");
          const summary = domEl("div", null, "pg-ach-streak-meta");
          const heading = domEl("h3", "Ofensiva", "pg-gam-sec-title");
          summary.append(statusRow);
          streak.append(heading, top, summary, weekWrap);
          const legacy = PG_FAMILIES.flatMap(fam => fam.tiers.flatMap((tier, index) => {
            const id = fam.id + "_" + (tier.statKey || tier.target);
            return pgMeta.unlocked[id] ? [{
              title: tier.customTitle || fam.name + " " + ROMAN[index],
              desc: fam.desc + " (" + tier.label + ")",
              icon: tier.icon || fam.icon
            }] : [];
          }));
          blocks.push(expanded.mount(achSec, {
            legacy, legacyCalculated: data.achievements.filter(item => item.unlocked && item.id !== "first_step" && item.id !== "unbeaten_10"),
            initial: window.Papiragram.achievementClient.cached(profile.user_id), userId: profile.user_id, streak
          }));
        } else {
        const divStreak = domEl("div", null, "pg-section-divider");
        divStreak.setAttribute("aria-hidden", "true");
        blocks.push(streakHero, divStreak);
        const unlockedN = data.achievements.filter(a => a.unlocked).length;
        const achHead = domEl("div", null, "pg-section-head");
        achHead.append(
          domEl("h2", "Conquistas"),
          domEl("span", fmt(unlockedN) + " de " + fmt(data.achievements.length), "pg-section-sub")
        );
        const list = domEl("div", null, "pg-gam-flat-list");
        for (const ach of data.achievements) {
          const row = domEl("div", null, "pg-native-row pg-gam-ach-flat-row" + (ach.unlocked ? " is-unlocked" : ""));
          const ico = domEl("span", null, "pg-gam-ach-circle" + (ach.unlocked ? " is-unlocked" : ""));
          ico.append(gamIconNode(ach.icon, 18));

          const copy = domEl("div", null, "pg-native-row-copy");
          copy.append(domEl("strong", ach.title), domEl("small", ach.desc));
          if (!ach.unlocked && ach.current > 0) {
            const bar = domEl("div", null, "pg-gam-ach-thin-bar");
            const barFill = domEl("span");
            barFill.style.width = ach.pct + "%";
            bar.append(barFill);
            copy.append(bar);
          }

          const right = domEl("div", null, "pg-native-row-right");
          if (ach.unlocked) {
            const pill = domEl("span", ach.historical ? "Histórica" : "Concluída", "pg-soft-pill");
            pill.dataset.level = "dominado";
            right.append(pill);
          } else {
            right.append(domEl("span", fmt(ach.clamped) + "/" + fmt(ach.target), "pg-native-row-val"));
          }

          row.append(ico, copy, right);
          list.append(row);
        }
        achSec.append(achHead, list);
        blocks.push(achSec);
        }
      }

      sheetBodyEl.classList.add("pg-gam-body");
      sheetBodyEl.replaceChildren(...blocks);
    }

    function openSheet(view = {}) {
      if (!sheetBackdropEl || !sheetBodyEl) return;
      triggerEl = view.triggerEl || document.activeElement;
      renderSheet(view);
      sheetBackdropEl.hidden = false;
      sheetBodyEl.scrollTop = 0;
      if (sheetCloseEl) sheetCloseEl.focus();
    }

    function closeSheet() {
      if (!sheetBackdropEl) return;
      sheetBackdropEl.hidden = true;
      if (triggerEl && typeof triggerEl.focus === "function" && !triggerEl.hidden) {
        triggerEl.focus();
      }
    }

    if (sheetBackdropEl && !sheetBackdropEl.dataset.pgBound) {
      sheetBackdropEl.dataset.pgBound = "1";
      sheetBackdropEl.addEventListener("keydown", event => {
        if (event.key === "Escape") {
          event.preventDefault();
          closeSheet();
        }
        if (event.key === "Tab" && sheetBodyEl && sheetCloseEl) {
          const dialog = sheetBackdropEl.querySelector(".pg-sheet");
          const focusable = [...(dialog?.querySelectorAll("summary, a[href], button:not([disabled]), .pg-gam-hm-cell[tabindex='0']") || [])]
            .filter(node => node.tabIndex >= 0 && node.getClientRects().length);
          const first = focusable[0] || sheetCloseEl;
          const last = focusable.at(-1) || first;
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      });
      sheetBackdropEl.addEventListener("click", event => {
        if (event.target === sheetBackdropEl) closeSheet();
      });
    }
    if (sheetCloseEl && !sheetCloseEl.dataset.pgBound) {
      sheetCloseEl.dataset.pgBound = "1";
      sheetCloseEl.addEventListener("click", closeSheet);
    }

    return Object.freeze({
      PG_DAILY_GOAL,
      getMeta: () => loadMeta(),
      computeStreak,
      recordAction,
      announce,
      evaluate,
      openSheet,
      closeSheet
    });
  }

  window.mhPapiragramAchievements = Object.freeze({
    PG_DAILY_GOAL,
    PG_FAMILIES,
    create
  });
})();
