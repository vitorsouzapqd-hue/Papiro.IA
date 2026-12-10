(function () {
  "use strict";

  const app = document.getElementById("papiragram-official");
  if (!app || app.hidden) return;

  const pg = window.Papiragram || {};
  const { element, ICONS, button, number } = pg.uiKit || {};
  const api = window.mhPapiragramApi;
  const { create, all } = window.mhPapiragramStudy;
  const study = create(api);

  const stage = app.querySelector("#pg-official-stage");
  const deck = app.querySelector("#pg-official-deck");
  const notebookHost = app.querySelector("#pg-error-notebook");
  const examHost = app.querySelector("#pg-mock-exam");
  const comboBanner = app.querySelector("#pg-official-combo");
  const controls = app.querySelector("#pg-official-controls");
  const hud = app.querySelector("#pg-official-hud");
  const status = app.querySelector("#pg-official-status");
  const promotionNotice = app.querySelector("#pg-proficiency-promotion");
  const header = app.querySelector(".pg-official-header");
  const subbar = app.querySelector(".pg-official-subbar");
  const storiesBar = app.querySelector("#pg-official-stories");
  const hubBackdrop = document.getElementById("pg-hub-backdrop");
  const hubCloseBtn = document.getElementById("btn-pg-hub-close");
  const filterBackdrop = document.getElementById("pg-filter-backdrop");
  const filterBody = document.getElementById("pg-filter-body");
  const filterFooter = document.getElementById("pg-filter-footer");
  const filterCloseBtn = document.getElementById("btn-pg-filter-close");
  const searchBackdrop = document.getElementById("pg-search-backdrop");
  const searchInput = document.getElementById("pg-search-input");
  const searchClear = document.getElementById("pg-search-clear");
  const searchSuggestions = document.getElementById("pg-search-suggestions");
  const searchBody = document.getElementById("pg-search-body");
  const searchCloseBtn = document.getElementById("btn-pg-search-close");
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

  let profile;
  let busy = false;
  let animating = false;
  let comboTimer = null;
  let statusTimer = null;
  const feedParams = new URLSearchParams(location.search);
  const requestedNode = feedParams.get("topico");
  const hasRequestedNode = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(requestedNode || "");
  let requestedFocusNode = feedParams.get("node");
  const hasRequestedFocusNode = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(requestedFocusNode || "");
  const requestedErrors = feedParams.get("modo") === "erros";
  const requestedCard = feedParams.get("card")?.toLowerCase();
  const hasRequestedCard = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(requestedCard || "");
  let requestedChallenge = hasRequestedCard || feedParams.get("desafio") === "1";
  let requestedGuestPreview = feedParams.get("guest_preview") === "1";
  const requestedSenderHit = feedParams.get("sender_hit") === "1" ? "1" : feedParams.get("sender_hit") === "0" ? "0" : null;

  function setGuestChallengeBodyClass(active) {
    document.body.classList.toggle("is-guest-challenge", Boolean(active));
    app.classList.toggle("is-guest-challenge", Boolean(active));
  }

  function cleanChallengeUrl() {
    requestedChallenge = false;
    requestedGuestPreview = false;
    try {
      const url = new URL(location.href);
      if (!url.searchParams.has("card") && !url.searchParams.has("desafio") && !url.searchParams.has("sender_hit") && !url.searchParams.has("guest_preview")) return;
      url.searchParams.delete("card");
      url.searchParams.delete("desafio");
      url.searchParams.delete("sender_hit");
      url.searchParams.delete("guest_preview");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    } catch (_) {}
  }

  const state = {
    feedSource: "for_you",
    planLoaded: false,
    onboarding: false,
    pending: [],
    current: null,
    focus: null,
    page: { mode: "browse", disciplineId: null, nodeId: null, disciplineIds: [], nodeIds: [], difficultyTier: null, limit: 20, offset: 0 },
    exhausted: false,
    explorePromptShown: false,
    skippedIds: new Set(),
    outcomes: new Map(),
    sequenceSteps: [],
    reinforcedSteps: new Set(),
    summaries: [],
    batch: { cards: 0, correct: 0, questions: 0, xp: 0, maxCombo: 0 }
  };
  if (feedParams.get("modo") === "simulado") state.feedSource = "simulado";
  else if (requestedErrors) state.feedSource = "errors";
  else if (hasRequestedNode) {
    state.feedSource = "explore";
    state.page.nodeId = requestedNode;
    state.page.nodeIds = [requestedNode];
  }

  const failure = result => new Error(result.error || "O Papiragram não conseguiu salvar essa ação.");

  function showStatus(message, persist = false) {
    clearTimeout(statusTimer);
    status.textContent = message || "";
    if (message && !persist) statusTimer = setTimeout(() => { status.textContent = ""; }, 2600);
  }

  function showCombo(text) {
    clearTimeout(comboTimer);
    comboBanner.textContent = text;
    comboBanner.hidden = false;
    comboTimer = setTimeout(() => { comboBanner.hidden = true; }, 2200);
  }

  function showToast(message, tone = "info", duration = 3600) {
    if (window.mhEstudos?.showToast) return window.mhEstudos.showToast(message, tone, duration);
    showStatus(message);
  }

  function buildTopbar() {
    const brandWrap = element("div", null, "ig-brand pg-brand-wrap");
    const brandBtn = element("button", null, "pg-brand-trigger");
    brandBtn.type = "button";
    brandBtn.setAttribute("aria-haspopup", "menu");
    brandBtn.setAttribute("aria-expanded", "false");
    brandBtn.setAttribute("aria-label", "Alternar modo do feed");

    const wordEl = element("span", "Papiragram", "ig-brand__word ig-wordmark-font");
    const chevEl = element("span", null, "pg-brand-chev");
    chevEl.setAttribute("aria-hidden", "true");
    chevEl.append(ICONS.chevronDown());
    brandBtn.append(wordEl, chevEl);

    const dropdown = element("div", null, "pg-feed-dropdown");
    dropdown.setAttribute("role", "menu");
    dropdown.hidden = true;

    const makeOption = (source, title, desc) => {
      const item = element("button", null, "pg-feed-opt");
      item.type = "button";
      item.setAttribute("role", "menuitemradio");
      item.dataset.feedOption = source;
      const copy = element("span", null, "pg-feed-opt-copy");
      copy.append(element("strong", title), element("small", desc));
      const checkSlot = element("span", null, "pg-feed-opt-check");
      checkSlot.setAttribute("aria-hidden", "true");
      item.append(copy, checkSlot);
      item.addEventListener("click", () => {
        dropdown.hidden = true;
        brandBtn.setAttribute("aria-expanded", "false");
        pg.shell?.navigate?.("feed");
        if (source === "explore" && !profile?.is_pro) {
          block("PRO_REQUIRED", {});
          return;
        }
        if (state.feedSource !== source || state.focus) {
          if (state.focus && source === "for_you") feedCtrl.clearFocusMode?.();
          else feedCtrl.switchFeed(source);
        }
      });
      return item;
    };

    const optForYou = makeOption("for_you", "Para você", "Algoritmo adaptativo");
    const optExplore = makeOption("explore", "Feed Personalizado", "Foco estrito no seu ciclo");
    dropdown.append(optForYou, optExplore);

    const closeDropdown = () => {
      if (dropdown.hidden) return;
      dropdown.hidden = true;
      brandBtn.setAttribute("aria-expanded", "false");
    };

    brandBtn.addEventListener("click", e => {
      e.stopPropagation();
      if (brandBtn.disabled) return;
      const nextOpen = dropdown.hidden;
      dropdown.hidden = !nextOpen;
      brandBtn.setAttribute("aria-expanded", String(nextOpen));
    });
    document.addEventListener("click", e => {
      if (!brandWrap.contains(e.target)) closeDropdown();
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") closeDropdown();
    });

    brandWrap.append(brandBtn, dropdown);

    const themeBtn = element("button", null, "ig-icon-btn");
    themeBtn.type = "button";
    const updateTheme = () => {
      const dark = document.documentElement.dataset.theme === "dark";
      themeBtn.setAttribute("aria-label", dark ? "Ativar tema claro" : "Ativar tema escuro");
      themeBtn.title = dark ? "Ativar tema claro" : "Ativar tema escuro";
      themeBtn.replaceChildren(dark ? ICONS.sun() : ICONS.moon());
    };
    themeBtn.addEventListener("click", () => {
      if (window.mhMotion?.toggleTheme) window.mhMotion.toggleTheme(themeBtn, updateTheme);
      else {
        const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = nextTheme;
        localStorage.setItem("mh-estudos-theme", nextTheme);
        updateTheme();
      }
      pg.shell?.sync?.();
    });
    updateTheme();
    header.replaceChildren(brandWrap, hud);

    const syncBrandMenu = canSwitch => {
      brandBtn.disabled = !canSwitch;
      chevEl.hidden = !canSwitch;
      if (!canSwitch) closeDropdown();
      for (const opt of [optForYou, optExplore]) {
        const active = opt.dataset.feedOption === state.feedSource;
        opt.classList.toggle("is-active", active);
        opt.setAttribute("aria-checked", String(active));
        const slot = opt.querySelector(".pg-feed-opt-check");
        if (slot) slot.replaceChildren(...(active ? [ICONS.check()] : []));
      }
    };

    return { themeBtn, syncBrandMenu };
  }

  const { themeBtn, syncBrandMenu } = buildTopbar();

  const rouletteBtn = element("button", null, "ig-icon-btn ig-dice-btn");
  rouletteBtn.type = "button";
  rouletteBtn.id = "pg-official-roulette";
  rouletteBtn.setAttribute("aria-label", "Embaralhar questões na roleta");
  rouletteBtn.title = "Girar roleta";
  rouletteBtn.append(ICONS.dice());

  const hubBtn = element("button", "Menu", "ig-icon-btn pg-hub-btn");
  hubBtn.type = "button";
  hubBtn.id = "pg-official-hub-btn";
  hubBtn.setAttribute("aria-label", "Abrir menu do Papiragram");
  hubBtn.setAttribute("aria-haspopup", "dialog");
  hubBtn.setAttribute("aria-controls", "pg-hub-backdrop");
  hubBtn.title = "Menu do Papiragram";

  function openWipModal(featureName) {
    const existing = document.getElementById("pg-wip-backdrop");
    if (existing) existing.remove();
    const bd = element("div", null, "pg-sheet-backdrop pg-wip-backdrop");
    bd.id = "pg-wip-backdrop";
    bd.setAttribute("role", "dialog");
    bd.setAttribute("aria-modal", "true");
    bd.setAttribute("aria-label", featureName + " em desenvolvimento");
    const sheet = element("div", null, "pg-sheet pg-wip-sheet");
    const head = element("div", null, "pg-sheet-head");
    head.append(element("h2", featureName, "pg-sheet-title"));
    const closeBtn = element("button", null, "ig-icon-btn");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Fechar");
    closeBtn.append(ICONS.close ? ICONS.close() : document.createTextNode("×"));
    head.append(closeBtn);
    const body = element("div", null, "pg-sheet-body pg-wip-body");
    body.append(
      element("p", "Esta funcionalidade está em desenvolvimento e será liberada nas próximas atualizações.", "pg-wip-copy")
    );
    const okBtn = button("Entendi", () => bd.remove(), true);
    okBtn.classList.add("pg-wip-ok");
    body.append(okBtn);
    sheet.append(head, body);
    bd.append(sheet);
    const close = () => bd.remove();
    closeBtn.addEventListener("click", close);
    bd.addEventListener("click", e => { if (e.target === bd) close(); });
    bd.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); close(); } });
    document.body.append(bd);
    okBtn.focus();
  }

  function syncHubLinks() {
    if (!hubBackdrop) return;
    hubBtn.classList.remove("has-alert");
    hubBackdrop.querySelectorAll("a.pg-hub-card").forEach(link => {
      const rawHref = link.getAttribute("href") || "";
      if (rawHref.startsWith("reels.html?acervo=1")) {
        link.hidden = true;
        return;
      }
      if (!link.dataset.wipBound && /^(progresso|loja|ligas)\.html/.test(rawHref)) {
        link.dataset.wipBound = "1";
        link.addEventListener("click", e => {
          e.preventDefault();
          const title = link.querySelector("strong")?.textContent?.trim() || "Funcionalidade";
          closeHubSheet();
          openWipModal(title);
        });
      }
    });
  }
  const openHubSheet = () => { if (hubBackdrop) { syncHubLinks(); hubBackdrop.hidden = false; hubCloseBtn?.focus(); } };
  const closeHubSheet = () => { if (hubBackdrop) { hubBackdrop.hidden = true; if (!hubBtn.hidden) hubBtn.focus(); } };
  hubBtn.addEventListener("click", openHubSheet);
  hubCloseBtn?.addEventListener("click", closeHubSheet);
  const hubAccountBtn = document.getElementById("btn-pg-hub-account");
  if (hubAccountBtn && !window.PAPIRAGRAM_LOCAL_ONBOARDING && window.mhSync?.openPanel) {
    hubAccountBtn.hidden = false;
    hubAccountBtn.addEventListener("click", () => {
      closeHubSheet();
      window.mhSync.openPanel();
    });
  }
  hubBackdrop?.addEventListener("click", e => { if (e.target === hubBackdrop) closeHubSheet(); });
  hubBackdrop?.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); closeHubSheet(); } });

  function makeXpChip(lvlInfo) {
    const lvl = Number(lvlInfo?.level || 1);
    const totalXp = Number(lvlInfo?.xp || 0);
    const remaining = Number(lvlInfo?.remaining || 0);
    const pct = Math.max(0, Math.min(100, Number(lvlInfo?.pct || 0)));
    const title = "Nível " + number(lvl) + " · " + number(totalXp) + " XP · Faltam " + number(remaining) + " XP para o Nível " + number(lvl + 1) + " · Abrir XP e Níveis";

    const pill = element("button", null, "ig-daily-count is-xp pg-hud-stat pg-xp-mini");
    pill.type = "button";
    pill.setAttribute("aria-haspopup", "dialog");
    pill.setAttribute("aria-controls", "pg-sheet-backdrop");
    pill.title = title;
    pill.setAttribute("aria-label", title);
    pill.addEventListener("click", () => openOfficialSheet(pill, "xp"));

    const top = element("span", null, "pg-xp-mini-top");
    top.append(ICONS.zap(), element("span", "Nv. " + number(lvl)));

    const track = element("span", null, "pg-xp-mini-track");
    track.setAttribute("aria-hidden", "true");
    const fill = element("span", null, "pg-xp-mini-fill");
    fill.style.width = (pct === 0 ? 0 : Math.max(8, pct)) + "%";
    track.append(fill);

    pill.append(top, track);
    return pill;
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
  let lastKnownLevel = null;
  let lastRenderedXp = null;
  let lastRenderedStreak = null;
  let levelUpBackdrop = null;

  function showLevelUpModal(lvlInfo) {
    if (!lvlInfo) return;
    if (!levelUpBackdrop) {
      levelUpBackdrop = element("div", null, "pg-levelup-backdrop");
      levelUpBackdrop.setAttribute("role", "dialog");
      levelUpBackdrop.setAttribute("aria-modal", "true");
      levelUpBackdrop.setAttribute("aria-labelledby", "pg-levelup-title");
      levelUpBackdrop.hidden = true;
      levelUpBackdrop.addEventListener("click", e => {
        if (e.target === levelUpBackdrop) levelUpBackdrop.hidden = true;
      });
      document.body.append(levelUpBackdrop);
    }

    const card = element("div", null, "pg-levelup-card");
    const glow = element("div", null, "pg-levelup-ring");
    const badge = element("div", null, "pg-levelup-badge");
    badge.append(ICONS.zap(), element("span", "Nv. " + number(lvlInfo.level), "pg-levelup-num"));
    glow.append(badge);

    const title = element("h2", "Subiu de nível!", "pg-levelup-title");
    title.id = "pg-levelup-title";
    const phase = element("p", lvlInfo.phase + " · " + number(lvlInfo.xp) + " XP acumulados", "pg-levelup-phase");
    const copy = element("p", "Cada questão resolvida aqui fica travada na memória de longo prazo. Bora manter o ritmo.", "pg-levelup-copy");
    const closeBtn = button("Continuar papirando", () => {
      levelUpBackdrop.hidden = true;
    }, true);
    closeBtn.className = "pg-levelup-btn";

    card.append(glow, title, phase, copy, closeBtn);
    levelUpBackdrop.replaceChildren(card);
    levelUpBackdrop.hidden = false;
    pg.uiKit?.haptic?.([22, 40, 28]);
    pg.uiKit?.playFeedbackSound?.(true);
    closeBtn.focus();
  }
  function openOfficialSheet(triggerEl, tab = "streak") {
    if (!achEngine) return;
    achEngine.openSheet({
      triggerEl,
      tab,
      profile,
      snapshot: pg.analytics?.getSnapshot?.() || null,
      totalXp: Number(profile?.total_xp || 0),
      sessionHits: state.batch.correct,
      sessionAnswered: state.batch.questions,
      remoteStreak: profile?.streak_count || 0,
      progressHref: window.PAPIRAGRAM_LOCAL_ONBOARDING ? "progresso.html?teste-onboarding=1" : "progresso.html"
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
  if (achBanner) achBanner.addEventListener("click", () => openOfficialSheet(achBanner, "streak"));

  function updateHUD() {
    if (profile && pg.state?.setProfile) pg.state.setProfile(profile);
    const guestChallenge = document.body.classList.contains("is-guest-challenge") || app.classList.contains("is-guest-challenge");
    if (guestChallenge && !profile) {
      syncBrandMenu(false);
      const guestBadge = element("span", "Modo Convidado", "pg-guest-badge");
      const hudNodes = [guestBadge];
      if (guestSession?.isPreview || requestedGuestPreview) {
        const exitBtn = element("button", "Sair do modo convidado", "pg-guest-exit-btn");
        exitBtn.type = "button";
        exitBtn.addEventListener("click", () => {
          saveGuestSession(null);
          cleanChallengeUrl();
          setGuestChallengeBodyClass(false);
          start();
        });
        hudNodes.push(exitBtn);
      }
      hudNodes.push(themeBtn);
      hud.replaceChildren(...hudNodes);
      if (progressBar) progressBar.hidden = true;
      pg.shell?.sync?.();
      return;
    }
    const immersive = app.classList.contains("is-auth") || app.classList.contains("is-setting-up");
    if (!profile || immersive) {
      syncBrandMenu(false);
      hud.replaceChildren(themeBtn);
      if (progressBar) progressBar.hidden = true;
      pg.shell?.sync?.();
      return;
    }

    const studyCycle = !!state.current?.sandwich || state.pending.some(item => item.sandwich);
    syncBrandMenu(Boolean(state.planLoaded && !state.onboarding && !studyCycle));
    const items = [];
    if (state.onboarding && state.sequenceSteps.length) {
      const done = state.outcomes.size;
      const limit = Number(profile.trial_questions_limit || 10);
      const count = number(Math.min(done + (state.current?.step && !state.current?.resolved ? 1 : 0), limit)) + "/" + number(limit);
      items.push(makeHudPill("ig-daily-count", ICONS.clipboard(), count, "Trilha inicial " + count, openOfficialSheet));
      if (progressBar && progressLabel && progressFill) {
        progressBar.hidden = false;
        const stepIdx = state.current?.step ? state.current.step.step_order : Math.min(done + 1, limit);
        progressLabel.textContent = "Questão " + number(stepIdx) + " de " + number(limit);
        progressFill.style.width = Math.min(100, Math.round((done / limit) * 100)) + "%";
      }
    } else {
      if (progressBar) progressBar.hidden = true;
      const totalXp = Number(profile.total_xp || 0);
      const lvlInfo = pg.levelFromXp ? pg.levelFromXp(totalXp) : { level: 1, phase: "Fase de Entrada", xp: totalXp, pct: 0, remaining: 150 };
      const lvl = lvlInfo.level;
      const xpChip = makeXpChip(lvlInfo);
      if (lastRenderedXp !== null && totalXp > lastRenderedXp) {
        xpChip.classList.add("is-pulsing");
      }
      lastRenderedXp = totalXp;
      items.push(xpChip);
      if (lastKnownLevel === null) {
        lastKnownLevel = lvl;
      } else if (lvl > lastKnownLevel) {
        lastKnownLevel = lvl;
        showLevelUpModal(lvlInfo);
      }
    }

    if (!profile.is_pro) {
      const rawLives = Number(profile.lives_count ?? 5);
      const lives = number(rawLives);
      items.push(makeHudPill("ig-icon-btn ig-streak-pill pg-hud-stat is-lives" + (rawLives <= 0 ? " is-empty" : ""), ICONS.heartSolid(), lives, lives + " vidas restantes", openOfficialSheet));
    }

    const streakCount = Math.max(Number(profile.streak_count) || 0, achEngine ? achEngine.computeStreak() : 0);
    const streakPill = makeHudPill("ig-icon-btn ig-streak-pill pg-hud-stat" + (streakCount > 0 ? " is-lit" : ""), ICONS.flame(), number(streakCount), number(streakCount) + " dias de ofensiva", pill => openOfficialSheet(pill, "streak"));
    if (lastRenderedStreak !== null && streakCount > lastRenderedStreak) {
      streakPill.classList.add("is-pulsing");
    }
    lastRenderedStreak = streakCount;
    items.push(streakPill);

    hud.replaceChildren(...items);
    pg.shell?.sync?.();
  }

  function renderEmptyState({ icon = ICONS.sparkles(), title, copy, metrics = null, actions = [], bodyBuilder = null }) {
    state.current = null;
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
    setContinuousMode(false);
    return renderEmptyState({ title, copy: message, actions: [action, ...extraActions].filter(Boolean) });
  }

  function block(code, result = {}) {
    app.classList.remove("is-setting-up", "is-auth");
    setContinuousMode(false);
    const message = result.error || locks[code];
    const extra = [];
    const copyMap = {
      PRO_REQUIRED: "No Feed Personalizado você filtra por disciplina, tópico do edital, Caderno de Erros e Salvos para atacar direto o que caiu hoje no cursinho.",
      TRIAL_LIMIT_REACHED: "Em menos de 4 minutos você resolveu 10 questões de prova. Agora o algoritmo já sabe exatamente onde você perde pontos e o que revisar amanhã."
    };
    const ctaLabel = code === "TRIAL_LIMIT_REACHED" ? "Ver meu plano de aprovação" : "Desbloquear Feed Personalizado";
    if (["explore", "errors"].includes(state.feedSource)) {
      const backBtn = button("Continuar no Para Você", () => feedCtrl.switchFeed("for_you"));
      backBtn.className = "pg-empty-link";
      extra.push(backBtn);
    }
    const attempts = state.sequenceSteps.filter(step => step.is_trap && state.reinforcedSteps.has(step.step_order) && state.outcomes.get(step.step_order) === false);
    const calibration = code === "TRIAL_LIMIT_REACHED" && state.outcomes.size === profile.trial_questions_limit ? {
      total: state.outcomes.size,
      correct: [...state.outcomes.values()].filter(Boolean).length,
      reinforced: attempts.length,
      recovered: attempts.filter(step => state.outcomes.get(step.step_order + 1) === true).length
    } : null;
    const notify = () => document.dispatchEvent(new CustomEvent("papiragram:access-blocked", {
      detail: { code, feedSource: state.feedSource, result, calibration }
    }));
    const metrics = code === "TRIAL_LIMIT_REACHED" && state.outcomes.size ? [
      [number([...state.outcomes.values()].filter(Boolean).length) + "/" + number(state.outcomes.size), "Acertos"],
      [number(profile.total_xp), "XP"]
    ] : null;
    renderEmptyState({
      icon: code === "TRIAL_LIMIT_REACHED" ? ICONS.trophy() : ICONS.lock(),
      title: locks[code],
      copy: (message && message !== locks[code] && !/exclusivo do Papiragram Pro/i.test(message)) ? message : (copyMap[code] || message),
      metrics,
      actions: [button(ctaLabel, notify, true), ...extra]
    });
    notify();
  }

  function animateTransition(nextSlide, direction = "up") {
    const prevSlide = deck.querySelector(".ig-slide");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!prevSlide?.animate || reduced) { deck.replaceChildren(nextSlide); return; }
    animating = true;
    deck.append(nextSlide);
    const down = direction === "down";
    const timing = { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" };
    const leaving = prevSlide.animate(
      [{ transform: prevSlide.style.transform || "translateY(0)" }, { transform: down ? "translateY(100%)" : "translateY(-100%)" }],
      timing
    );
    const entering = nextSlide.animate(
      [{ transform: down ? "translateY(-100%)" : "translateY(100%)" }, { transform: "translateY(0)" }],
      timing
    );
    const clean = () => {
      leaving.cancel();
      entering.cancel();
      prevSlide.remove();
      animating = false;
    };
    entering.finished.then(clean, clean);
  }

  async function triggerRouletteShuffle(toastMsg = "Roleta girada! Feed atualizado") {
    if (busy || animating) return;
    if (state.onboarding || state.current?.challenge || state.current?.visitorChallenge) return;
    busy = true;
    try {
      state.pending = [];
      await feedCtrl.advance({ reshuffle: true, animate: false });
      showToast(toastMsg, "info", 2400);
    } catch (_) {
      showStatus(network);
    } finally { busy = false; }
  }
  rouletteBtn.addEventListener("click", () => triggerRouletteShuffle());

  const continuousTracker = pg.feedEngine?.createContinuousBatchTracker
    ? pg.feedEngine.createContinuousBatchTracker({ initialSize: 6, pageSize: 6 })
    : { filterNewItems: items => items, has: () => false, add: () => {}, reset: () => {}, size: () => 0 };
  let continuousModeActive = false;
  let continuousExhausted = false;
  let loadingContinuousBatch = false;
  let continuousSentinelObserver = null;
  let flashcardVisibilityObserver = null;
  const flashcardTimers = new WeakMap();

  function cleanupContinuousObservers() {
    continuousSentinelObserver?.disconnect();
    continuousSentinelObserver = null;
    flashcardVisibilityObserver?.disconnect();
    flashcardVisibilityObserver = null;
    continuousTracker.reset();
  }

  function setContinuousMode(enabled) {
    continuousModeActive = Boolean(enabled);
    app.classList.toggle("is-continuous-feed", continuousModeActive);
    if (!continuousModeActive) {
      cleanupContinuousObservers();
      continuousExhausted = false;
      loadingContinuousBatch = false;
    }
  }

  function observeFlashcardTimer(cardEl, timerCtrl) {
    if (!cardEl || !timerCtrl) return;
    flashcardTimers.set(cardEl, timerCtrl);
    if (!flashcardVisibilityObserver && typeof IntersectionObserver === "function") {
      flashcardVisibilityObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          const ctrl = flashcardTimers.get(entry.target);
          if (ctrl) ctrl.setVisibilityRatio(entry.intersectionRatio);
        }
      }, { root: stage, threshold: [0.2, 0.6] });
    }
    flashcardVisibilityObserver?.observe(cardEl);
  }

  async function appendMoreContinuous() {
    if (loadingContinuousBatch || continuousExhausted || !continuousModeActive) return;
    loadingContinuousBatch = true;
    try {
      const res = await feedCtrl.loadMoreContinuous?.(6);
      if (res && !res.stale && continuousModeActive) {
        continuousExhausted = Boolean(res.exhausted);
        renderContinuousBatch(res.items || [], { reset: false, exhausted: continuousExhausted });
      }
    } catch (_) {
      // Silencioso para não interromper a inércia de rolagem; nova interseção pode tentar novamente
    } finally {
      loadingContinuousBatch = false;
    }
  }

  function renderContinuousBatch(items = [], { reset = false, exhausted = false } = {}) {
    app.classList.remove("is-setting-up", "is-auth");
    setContinuousMode(true);
    if (reset) {
      continuousTracker.reset();
      deck.replaceChildren();
      stage.scrollTop = 0;
      continuousExhausted = Boolean(exhausted);
    } else {
      continuousExhausted = Boolean(exhausted);
    }
    deck.querySelectorAll(".pg-feed-sentinel, .pg-feed-end-note").forEach(node => node.remove());

    const freshItems = continuousTracker.filterNewItems(items);
    for (const item of freshItems) {
      const slide = cardsMod.renderCard(item);
      deck.append(slide);
    }

    if (continuousExhausted) {
      if (deck.querySelector(".ig-slide")) {
        deck.append(element("div", "Você chegou ao fim deste recorte por agora.", "pg-feed-end-note"));
      }
    } else {
      const sentinel = element("div", null, "pg-feed-sentinel");
      sentinel.setAttribute("aria-hidden", "true");
      deck.append(sentinel);
      if (typeof IntersectionObserver === "function") {
        continuousSentinelObserver?.disconnect();
        continuousSentinelObserver = new IntersectionObserver(entries => {
          if (entries.some(entry => entry.isIntersecting)) {
            appendMoreContinuous();
          }
        }, { root: stage, rootMargin: "400px 0px" });
        continuousSentinelObserver.observe(sentinel);
      }
    }
    updateHUD();
  }

  function scrollContinuousCard(delta) {
    const slides = [...deck.querySelectorAll(".ig-slide")];
    if (!slides.length) return;
    const stageTop = stage.getBoundingClientRect().top;
    let activeIdx = 0;
    let minDist = Infinity;
    slides.forEach((s, idx) => {
      const d = Math.abs(s.getBoundingClientRect().top - stageTop - 12);
      if (d < minDist) { minDist = d; activeIdx = idx; }
    });
    const nextIdx = Math.max(0, Math.min(slides.length - 1, activeIdx + delta));
    slides[nextIdx]?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const onbMod = pg.onboarding.createOnboarding({
    api, all, app, deck, tabs,
    getProfile: () => profile,
    setCurrent: c => { state.current = c; },
    setBusy: v => { busy = v; },
    isBusy: () => busy,
    updateHUD,
    openFeed: () => openFeed(),
    failure,
    network
  });

  const cardsMod = pg.cards.createCardRenderer({
    api, study, achEngine, network,
    getProfile: () => profile,
    getFeedSource: () => state.feedSource,
    getCurrent: () => state.current,
    hasPending: () => state.pending.length > 0,
    isBusy: () => busy,
    setBusy: v => { busy = v; },
    showStatus,
    onComplete: (optId, btn, targetItem) => feedCtrl.complete(optId, btn, targetItem),
    onAdvance: () => (continuousModeActive ? scrollContinuousCard(1) : feedCtrl.next()),
    onReinforcementRead: item => feedCtrl.reinforcementRead(item),
    observeFlashcardTimer,
    onVisitorSetup: () => openVisitorSetup(),
    onStartGuestMiniSeries: (item, btn) => startGuestMiniSeries(item, btn)
  });

  const feedCtrl = pg.feed.createOfficialFeed({
    api, study, state, onbMod, network, failure,
    dom: {
      app, stage, deck, controls, storiesBar, subbar,
      filterBackdrop, filterBody, filterFooter, filterCloseBtn,
      searchBackdrop, searchInput, searchClear, searchSuggestions, searchBody, searchCloseBtn
    },
    getProfile: () => profile,
    isBusy: () => busy,
    setBusy: v => { busy = v; },
    isAnimating: () => animating,
    showStatus,
    showCombo,
    updateHUD,
    panel,
    block,
    triggerRouletteShuffle,
    openNotebook,
    closeNotebook,
    openExam,
    closeExam,
    onVisitorSetup: () => openVisitorSetup(),
    onGuestAnswer: (item, isCorrect) => recordGuestAnswer(item, isCorrect),
    onGuestAdvance: item => advanceGuestFlow(item),
    onChallengeContinue: () => {
      cleanChallengeUrl();
      return openFeed();
    },
    renderRecovery: session => {
      const text = element("strong", "Recuperação · " + number(session.shown) + "/" + number(session.total));
      const back = button("Voltar ao Caderno", () => feedCtrl.switchFeed("errors"));
      back.className = "pg-pill-btn";
      const strip = element("div", null, "pg-notebook-session");
      strip.append(text, back);
      controls.replaceChildren(strip);
    },
    showCurrentCard: ({ animate = true, direction = "up" } = {}) => {
      app.classList.remove("is-setting-up", "is-auth");
      setContinuousMode(false);
      if (!state.current) return;
      const slide = cardsMod.renderCard(state.current);
      if (animate) animateTransition(slide, direction);
      else deck.replaceChildren(slide);
      updateHUD();
    },
    isContinuousMode: () => continuousModeActive,
    renderContinuousBatch,
    onReinforcementInjected: (parentItem, reinforcementItem) => {
      if (!continuousModeActive || !reinforcementItem?.card?.id) return;
      if (continuousTracker.has(reinforcementItem.card.id)) return;
      continuousTracker.add(reinforcementItem.card.id);
      const slide = cardsMod.renderCard(reinforcementItem);
      const anchor = parentItem?.card?.id
        ? [...deck.querySelectorAll(".ig-slide")].find(s => s.dataset.cardId === parentItem.card.id)
        : null;
      if (anchor) anchor.after(slide);
      else deck.append(slide);
    }
  });
  const notebook = pg.notebook.create({
    host: notebookHost, api, analytics: pg.analytics, charts: pg.charts, ui: pg.uiKit,
    initialNodeId: requestedErrors && hasRequestedNode ? requestedNode : null,
    startSession: feedCtrl.startRecovery
  });
  const exam = pg.exam.create({
    host: examHost, api, analytics: pg.analytics, charts: pg.charts, ui: pg.uiKit,
    getProfile: () => profile,
    dialog: window.mhPapiragramUi.dialog, richText: pg.appendRichText,
    getDisciplines: () => pg.analytics.getSnapshot()?.disciplines || [...new Set(study.topics().map(topic => topic.discipline_id))]
      .filter(Boolean).map(id => ({ id, name: study.node(id)?.name || "Disciplina" }))
  });

  function openExam() {
    app.classList.remove("is-auth", "is-setting-up");
    stage.classList.add("is-notebook");
    deck.hidden = true;
    exam.open(profile.user_id);
    updateHUD();
    examHost.focus({ preventScroll: true });
  }

  function closeExam() {
    exam.close();
    stage.classList.remove("is-notebook");
    deck.hidden = false;
  }

  function openNotebook() {
    app.classList.remove("is-auth", "is-setting-up");
    stage.classList.add("is-notebook");
    deck.hidden = true;
    notebook.open(profile.user_id);
    updateHUD();
    notebookHost.focus({ preventScroll: true });
  }

  function closeNotebook() {
    notebook.close();
    stage.classList.remove("is-notebook");
    deck.hidden = false;
  }

  filterCloseBtn?.addEventListener("click", feedCtrl.closeFilterModal);
  filterBackdrop?.addEventListener("click", e => { if (e.target === filterBackdrop) feedCtrl.closeFilterModal(); });
  filterBackdrop?.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); feedCtrl.closeFilterModal(); } });
  searchCloseBtn?.addEventListener("click", feedCtrl.closeSearchDrawer);
  searchBackdrop?.addEventListener("click", e => { if (e.target === searchBackdrop) feedCtrl.closeSearchDrawer(); });
  searchBackdrop?.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); feedCtrl.closeSearchDrawer(); } });
  tabs.forEach(tab => tab.addEventListener("click", () => {
    if (tab.dataset.feed === "errors") return openWipModal("Caderno de Erros");
    if (tab.dataset.feed === "simulado") return openWipModal("Simulado");
    if (tab.dataset.feed !== state.feedSource) {
      feedCtrl.switchFeed(tab.dataset.feed);
    }
  }));

  async function openFeed(pendingChallenge = null) {
    if (!window.PAPIRAGRAM_LOCAL_ONBOARDING) {
      pg.analytics?.setContext(profile.user_id, profile.active_exam_template_id);
      pg.analytics?.load().catch(() => {});
    }
    if (pendingChallenge) return feedCtrl.loadFeed("for_you", { pendingChallenge });
    if (!profile.active_exam_template_id) {
      state.planLoaded = false;
      return onbMod.setup();
    }
    const doneOnboarding = Number(profile.lifetime_questions_count || 0) >= Number(profile.trial_questions_limit || 10);
    const shouldPreloadQueue = !state.planLoaded && state.feedSource === "for_you" && doneOnboarding && typeof api.getForYouQueue === "function";

    if (!state.planLoaded && profile.active_exam_template_id) {
      if (shouldPreloadQueue) {
        const [, qRes] = await Promise.all([
          study.load(profile.active_exam_template_id),
          api.getForYouQueue({ limit: 20 }).catch(() => null)
        ]);
        if (qRes?.success && Array.isArray(qRes.cards) && qRes.cards.length) {
          state.preloadedQueue = qRes.cards;
        }
      } else {
        await study.load(profile.active_exam_template_id);
      }
      state.planLoaded = true;
    }
    if (profile.is_pro && doneOnboarding) {
      study.activate().catch(() => {});
    }
    if (hasRequestedFocusNode && requestedFocusNode) {
      const targetNodeId = requestedFocusNode;
      requestedFocusNode = null;
      const label = study.node(targetNodeId)?.name || "Assunto";
      return feedCtrl.enterFocusMode({ nodeId: targetNodeId, label });
    }
    await feedCtrl.loadFeed(state.feedSource);
  }

  pg.__shellBridge = {
    getProfile: () => profile,
    getState: () => state,
    getStudy: () => study,
    getApi: () => api,
    getSnapshot: () => pg.analytics?.getSnapshot?.() || null,
    getStreakCount: () => Math.max(Number(profile?.streak_count) || 0, achEngine ? achEngine.computeStreak() : 0),
    switchFeed: src => feedCtrl.switchFeed(src),
    openSaved: () => feedCtrl.openSavedMode(),
    openErrors: () => {
      if (!profile?.is_pro) return block("PRO_REQUIRED", {});
      return feedCtrl.switchFeed("errors");
    },
    openFocusNode: (nodeId, label, extra = {}) => feedCtrl.enterFocusMode({ nodeId, label, ...extra }),
    openFocusQuery: (query, extra = {}) => feedCtrl.enterFocusMode({ query, label: query, ...extra }),
    openCycle: () => feedCtrl.openCycle(),
    openGamification: (tab = "xp", triggerEl = null) => openOfficialSheet(triggerEl || document.body, tab),
    ensureCatalog: () => feedCtrl.ensureTaxonomyCatalog(),
    openPaywall: () => document.dispatchEvent(new CustomEvent("papiragram:access-blocked", {
      detail: { code: "PRO_REQUIRED", feedSource: state.feedSource }
    })),
    openWipModal,
    showStatus,
    onProfileChange: () => updateHUD()
  };

  // Gaveta Pull-to-Refresh estilo Caca-Niquel
  const SLOT_THRESHOLD = 72;
  const SLOT_MAX_PULL = 110;
  const slotDrawer = element("div", null, "pg-slot-drawer");
  slotDrawer.setAttribute("aria-hidden", "true");
  const slotReelsWrap = element("div", null, "pg-slot-reels");
  const slotLabel = element("span", "Puxe para embaralhar", "pg-slot-label");
  const slotStrips = [
    ["DC", "LP", "DA", "DP", "PP", "RL", "DC", "LP"],
    ["CG", "DT", "AD", "PC", "DC", "LP", "CG", "DT"],
    ["⚡", "🎠", "🎯", "⚡", "🎠", "🎯", "⚡", "🎠"]
  ].map(symbols => {
    const reel = element("div", null, "pg-slot-reel");
    const strip = element("div", null, "pg-slot-strip");
    symbols.forEach(sym => strip.append(element("span", sym, "pg-slot-item")));
    reel.append(strip);
    slotReelsWrap.append(reel);
    return { reel, strip };
  });
  slotDrawer.append(slotReelsWrap, slotLabel);
  stage.insertBefore(slotDrawer, deck);

  let slotSpinning = false;
  function setSlotPull(visualDy) {
    const clamped = Math.max(0, Math.min(SLOT_MAX_PULL, visualDy));
    const ready = clamped >= SLOT_THRESHOLD;
    slotDrawer.classList.toggle("is-open", clamped > 0);
    slotDrawer.classList.toggle("is-ready", ready);
    slotDrawer.style.height = clamped + "px";
    slotDrawer.style.opacity = String(Math.min(1, clamped / 44));
    const progress = Math.min(1, clamped / SLOT_THRESHOLD);
    slotStrips.forEach(({ strip, reel }, idx) => {
      reel.classList.remove("is-spinning", "is-locked");
      const offset = Math.round(progress * (90 + idx * 36));
      strip.style.transform = "translate3d(0, -" + offset + "px, 0)";
    });
    if (!slotSpinning) slotLabel.textContent = ready ? "Solte para girar!" : "Puxe para embaralhar";
  }

  function resetSlotDrawer() {
    slotSpinning = false;
    slotDrawer.classList.remove("is-open", "is-ready", "is-spinning");
    slotDrawer.style.height = "0px";
    slotDrawer.style.opacity = "0";
    slotStrips.forEach(({ reel, strip }) => {
      reel.classList.remove("is-spinning", "is-locked");
      strip.style.transform = "";
    });
    const slide = continuousModeActive ? deck : deck.querySelector(".ig-slide");
    if (slide) {
      slide.style.transition = "transform 0.22s ease";
      slide.style.transform = "";
    }
  }

  async function runSlotRefresh() {
    if (slotSpinning || busy || animating) { resetSlotDrawer(); return; }
    slotSpinning = true;
    const celebs = pg.celebrations;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    slotDrawer.classList.add("is-open", "is-spinning");
    slotDrawer.classList.remove("is-ready");
    slotDrawer.style.height = SLOT_THRESHOLD + "px";
    slotDrawer.style.opacity = "1";
    slotLabel.textContent = "Embaralhando ciclo…";
    const slide = continuousModeActive ? deck : deck.querySelector(".ig-slide");
    if (slide) {
      slide.style.transition = "transform 0.18s ease";
      slide.style.transform = "translate3d(0, " + SLOT_THRESHOLD + "px, 0)";
    }

    let tickTimer = null;
    if (!reduced) {
      slotStrips.forEach(({ reel }) => reel.classList.add("is-spinning"));
      tickTimer = setInterval(() => celebs?.playSlotTick?.(), 75);
      const lockAt = (idx, ms) => new Promise(resolve => setTimeout(() => {
        const { reel, strip } = slotStrips[idx];
        reel.classList.remove("is-spinning");
        reel.classList.add("is-locked");
        strip.style.transform = "translate3d(0, -" + ((idx * 2 + 1) * 32) + "px, 0)";
        celebs?.playSlotLock?.(idx);
        resolve();
      }, ms));
      await Promise.all([lockAt(0, 250), lockAt(1, 420), lockAt(2, 600)]);
      if (tickTimer) clearInterval(tickTimer);
    } else {
      celebs?.playSlotLock?.(2);
    }

    await new Promise(resolve => setTimeout(resolve, reduced ? 80 : 60));
    try {
      await triggerRouletteShuffle("Novo giro no ciclo!");
    } finally {
      resetSlotDrawer();
    }
  }

  function getScrollableContainer() {
    const slide = continuousModeActive ? deck : deck.querySelector(".ig-slide");
    if (slide && slide.scrollHeight > slide.clientHeight + 2) return slide;
    const body = slide?.querySelector(".ig-post-body");
    if (body && body.scrollHeight > body.clientHeight + 2) return body;
    return slide || body || null;
  }

  function isBodyAtTop() {
    const el = getScrollableContainer();
    return !el || el.scrollTop <= 0;
  }

  function isBodyAtBottom() {
    const el = getScrollableContainer();
    return !el || (el.scrollTop + el.clientHeight >= el.scrollHeight - 4);
  }

  function isGuestMiniSwipeUnlocked() {
    return Boolean(
      state.current?.visitorChallenge &&
      state.current?.guestStage === "mini_series" &&
      state.current?.resolved
    );
  }

  function hasOpenOverlay() {
    return Boolean(
      document.querySelector("dialog[open], .pg-sheet-backdrop:not([hidden]), .pg-card-more-menu:not([hidden]), .pg-levelup-backdrop:not([hidden])") ||
      stage.classList.contains("is-notebook") ||
      stage.classList.contains("is-exam")
    );
  }

  let drag = null;
  stage.addEventListener("pointerdown", e => {
    if (continuousModeActive && e.pointerType === "touch") return;
    if (e.button && e.button !== 0) return;
    if (hasOpenOverlay()) return;
    if ((state.current?.visitorChallenge || state.current?.challenge) && !isGuestMiniSwipeUnlocked()) return;
    if (e.target.closest("button, a, input, select, textarea, .ig-car-track") || !state.current || animating || busy || slotSpinning) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dy: 0, locked: false, mode: null, crossed: false };
  });
  stage.addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (hasOpenOverlay()) { drag = null; resetSlotDrawer(); return; }
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.locked) {
      if (Math.hypot(dx, dy) < 10) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        pg.__carouselAxisLockUntil = Date.now() + 420;
        drag = null;
        return;
      }
      if (continuousModeActive) {
        if (dy <= 0 || stage.scrollTop > 2) { drag = null; return; }
        const canPull = pg.feedEngine?.canActivatePullToRefresh
          ? pg.feedEngine.canActivatePullToRefresh({
              onboarding: state.onboarding,
              feedSource: state.feedSource,
              canGoBack: false,
              bodyScrollTop: stage.scrollTop,
              hasOverlay: hasOpenOverlay(),
              isHorizontalLock: Date.now() < (pg.__carouselAxisLockUntil || 0)
            })
          : (!state.onboarding && state.feedSource === "for_you" && stage.scrollTop <= 0);
        if (!canPull) { drag = null; return; }
        drag.locked = true;
        drag.mode = "pull";
      } else if (isGuestMiniSwipeUnlocked()) {
        if (dy >= 0 || !isBodyAtBottom()) { drag = null; return; }
        drag.locked = true;
        drag.mode = "next";
      } else {
        if (dy > 0 && !isBodyAtTop()) { drag = null; return; }
        drag.locked = true;
        const bodyScrollTop = getScrollableContainer()?.scrollTop || 0;
        const canPull = pg.feedEngine?.canActivatePullToRefresh
          ? pg.feedEngine.canActivatePullToRefresh({
              onboarding: state.onboarding,
              feedSource: state.feedSource,
              canGoBack: Boolean(feedCtrl.canGoBack?.()),
              bodyScrollTop,
              hasOverlay: hasOpenOverlay(),
              isHorizontalLock: Date.now() < (pg.__carouselAxisLockUntil || 0)
            })
          : (!state.onboarding && state.feedSource === "for_you" && !feedCtrl.canGoBack?.() && bodyScrollTop <= 0);
        if (dy < 0) drag.mode = "next";
        else if (feedCtrl.canGoBack?.()) drag.mode = "prev";
        else if (canPull) drag.mode = "pull";
        else { drag = null; return; }
      }
    }
    drag.dy = dy;
    const slide = continuousModeActive ? deck : deck.querySelector(".ig-slide");
    if (drag.mode === "next" && dy < 0 && slide) {
      slide.style.transition = "none";
      slide.style.transform = "translate3d(0, " + Math.round(dy * 0.45) + "px, 0)";
    } else if (drag.mode === "prev" && dy > 0 && slide) {
      slide.style.transition = "none";
      slide.style.transform = "translate3d(0, " + Math.round(dy * 0.45) + "px, 0)";
    } else if (drag.mode === "pull" && dy > 0) {
      const visualDy = Math.min(SLOT_MAX_PULL, Math.round(dy * 0.45));
      if (visualDy >= SLOT_THRESHOLD && !drag.crossed) {
        drag.crossed = true;
        pg.celebrations?.vibrateSlotThreshold?.();
      } else if (visualDy < SLOT_THRESHOLD) {
        drag.crossed = false;
      }
      setSlotPull(visualDy);
      if (slide) {
        slide.style.transition = "none";
        slide.style.transform = "translate3d(0, " + visualDy + "px, 0)";
      }
    }
  });
  const endDrag = () => {
    if (!drag) return;
    const { dy, locked, mode } = drag;
    drag = null;
    if (!locked) return;
    const slide = continuousModeActive ? deck : deck.querySelector(".ig-slide");
    if (mode === "next" && dy <= -65) { feedCtrl.next(); return; }
    if (mode === "prev" && dy >= 65) { feedCtrl.prev(); return; }
    if (mode === "pull") {
      const visualDy = Math.min(SLOT_MAX_PULL, Math.round(dy * 0.45));
      if (visualDy >= SLOT_THRESHOLD) { runSlotRefresh(); return; }
      resetSlotDrawer();
      return;
    }
    if (slide) { slide.style.transition = "transform 0.18s ease"; slide.style.transform = ""; }
  };
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  let touchPull = null;
  stage.addEventListener("touchstart", e => {
    if (!continuousModeActive || hasOpenOverlay() || animating || busy || slotSpinning) return;
    if (stage.scrollTop > 2 || e.touches.length !== 1) return;
    const t = e.touches[0];
    if (e.target.closest("button, a, input, select, textarea, .ig-car-track")) return;
    touchPull = { id: t.identifier, x: t.clientX, y: t.clientY, dy: 0, active: false, crossed: false };
  }, { passive: true });

  stage.addEventListener("touchmove", e => {
    if (!touchPull || !continuousModeActive) return;
    if (hasOpenOverlay() || stage.scrollTop > 2) {
      if (touchPull.active) resetSlotDrawer();
      touchPull = null;
      return;
    }
    const t = [...e.touches].find(item => item.identifier === touchPull.id);
    if (!t) return;
    const dx = t.clientX - touchPull.x;
    const dy = t.clientY - touchPull.y;
    if (!touchPull.active) {
      if (Math.hypot(dx, dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) || dy <= 0) {
        if (Math.abs(dx) > Math.abs(dy)) pg.__carouselAxisLockUntil = Date.now() + 420;
        touchPull = null;
        return;
      }
      const canPull = pg.feedEngine?.canActivatePullToRefresh
        ? pg.feedEngine.canActivatePullToRefresh({
            onboarding: state.onboarding,
            feedSource: state.feedSource,
            canGoBack: false,
            bodyScrollTop: stage.scrollTop,
            hasOverlay: hasOpenOverlay(),
            isHorizontalLock: Date.now() < (pg.__carouselAxisLockUntil || 0)
          })
        : (!state.onboarding && state.feedSource === "for_you" && stage.scrollTop <= 0);
      if (!canPull) { touchPull = null; return; }
      touchPull.active = true;
    }
    if (dy <= 0) return;
    if (e.cancelable) e.preventDefault();
    touchPull.dy = dy;
    const visualDy = Math.min(SLOT_MAX_PULL, Math.round(dy * 0.45));
    if (visualDy >= SLOT_THRESHOLD && !touchPull.crossed) {
      touchPull.crossed = true;
      pg.celebrations?.vibrateSlotThreshold?.();
    } else if (visualDy < SLOT_THRESHOLD) {
      touchPull.crossed = false;
    }
    setSlotPull(visualDy);
    deck.style.transition = "none";
    deck.style.transform = "translate3d(0, " + visualDy + "px, 0)";
  }, { passive: false });

  const endTouchPull = () => {
    if (!touchPull) return;
    const { active, dy } = touchPull;
    touchPull = null;
    if (!active) return;
    const visualDy = Math.min(SLOT_MAX_PULL, Math.round(dy * 0.45));
    if (visualDy >= SLOT_THRESHOLD) { runSlotRefresh(); return; }
    resetSlotDrawer();
  };
  stage.addEventListener("touchend", endTouchPull, { passive: true });
  stage.addEventListener("touchcancel", endTouchPull, { passive: true });

  let wheelLockUntil = 0;
  stage.addEventListener("wheel", e => {
    if (continuousModeActive) return;
    if (!state.current || busy || animating || slotSpinning) return;
    const now = Date.now();
    if (now < wheelLockUntil) return;
    if (e.deltaY < -42 && isBodyAtTop()) {
      if (feedCtrl.canGoBack?.()) {
        e.preventDefault();
        wheelLockUntil = now + 350;
        feedCtrl.prev();
      }
    }
  }, { passive: false });

  window.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName) || event.target.isContentEditable) return;
    if (hasOpenOverlay()) return;
    if (!state.current) return;
    const key = String(event.key || "");
    const lower = key.toLowerCase();
    if (key === "ArrowDown" || lower === "j") {
      event.preventDefault();
      if (continuousModeActive) scrollContinuousCard(1);
      else feedCtrl.next();
    } else if (key === "ArrowUp" || lower === "k") {
      event.preventDefault();
      if (continuousModeActive) scrollContinuousCard(-1);
      else feedCtrl.prev();
    } else if (key === "ArrowLeft") {
      if (typeof state.current.moveSlide === "function") {
        event.preventDefault();
        state.current.moveSlide(-1);
      }
    } else if (key === "ArrowRight") {
      if (typeof state.current.moveSlide === "function") {
        event.preventDefault();
        state.current.moveSlide(1);
      }
    } else if (["1", "2", "3", "4"].includes(key)) {
      if (state.current.chooseIndex?.(Number(key) - 1)) event.preventDefault();
    } else if (["a", "b", "c", "d", "e"].includes(lower)) {
      if (lower === "c" && state.current.chooseBinary?.(true)) {
        event.preventDefault();
        return;
      }
      if (lower === "e" && state.current.chooseBinary?.(false)) {
        event.preventDefault();
        return;
      }
      const idx = ["a", "b", "c", "d"].indexOf(lower);
      if (idx !== -1 && state.current.chooseIndex?.(idx)) event.preventDefault();
    } else if (lower === "f") {
      if (typeof state.current.toggleSave === "function") {
        event.preventDefault();
        state.current.toggleSave();
      }
    }
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistration?.().then(reg => {
      if (reg?.waiting) reg.waiting.postMessage({ type: "SKIP_WAITING" });
    }).catch(() => {});
  }

  function renderAuthGate() {
    closeNotebook();
    closeExam();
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
    } else if (pg.auth?.renderAuthCard) {
      state.current = null;
      const wrap = element("div", null, "ig-empty-wrap pg-auth-stage-wrap");
      const slot = element("div", null, "pg-auth-stage-slot");
      pg.auth.renderAuthCard(slot, { initialTab: "login", closable: false });
      wrap.append(slot);
      deck.replaceChildren(wrap);
      updateHUD();
    } else {
      renderEmptyState({
        icon: ICONS.flame(),
        title: "Entre para papirar",
        copy: "Sua conta guarda o edital, a ofensiva e suas revisões espaçadas.",
        actions: [button("Entrar com a minha conta", window.mhSync.openPanel, true)]
      });
    }
  }

  const GUEST_SESSION_KEY = "pg-guest-challenge-v1";
  let guestSession = null;

  function readGuestSession() {
    if (guestSession) return guestSession;
    try {
      const raw = sessionStorage.getItem(GUEST_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.initialCard?.card_type === "question" && Array.isArray(parsed.answers) ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function saveGuestSession(data) {
    if (!data) {
      guestSession = null;
      try { sessionStorage.removeItem(GUEST_SESSION_KEY); } catch (_) {}
      return;
    }
    const cardIds = [data.initialCard?.id, ...(data.questions || []).map(q => q?.id)].filter(Boolean);
    const normalized = {
      ...data,
      etapa: data.stage || data.etapa || "challenge",
      stage: data.stage || data.etapa || "challenge",
      cardIds,
      indiceAtual: Number(data.index ?? data.indiceAtual ?? 0),
      index: Number(data.index ?? data.indiceAtual ?? 0),
      acertos: Array.isArray(data.answers) ? data.answers.filter(a => a?.isCorrect).length : 0,
      materia: data.subjectLabel || data.materia || "Concursos",
      subjectLabel: data.subjectLabel || data.materia || "Concursos"
    };
    guestSession = normalized;
    try {
      sessionStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(normalized));
    } catch (_) {}
  }

  function guestSubjectName(card) {
    return (card?.primary_node_id ? study.node(card.primary_node_id)?.name : null)
      || card?._topicName
      || (card?.discipline_id ? study.node(card.discipline_id)?.name : null)
      || card?._disciplineName
      || "Concursos";
  }

  function renderGuestProgressStrip() {
    if (!guestSession || guestSession.stage !== "mini_series") {
      controls.replaceChildren();
      return;
    }
    const idx = Math.min(guestSession.index + 1, guestSession.questions.length);
    const total = Math.max(1, guestSession.questions.length);
    const discipline = state.current?.card?._disciplineName || guestSession.initialCard?._disciplineName || guestSession.subjectLabel;
    const pct = Math.min(100, Math.round((idx / total) * 100));
    const strip = element("div", null, "pg-guest-progress-bar");
    const track = element("div", null, "pg-guest-progress-track");
    const fill = element("span", null, "pg-guest-progress-fill");
    fill.style.width = pct + "%";
    track.append(fill);
    strip.append(
      element("span", "Degustação · Questão " + number(idx) + " de " + number(total) + " · " + discipline, "pg-guest-progress-txt"),
      track
    );
    controls.replaceChildren(strip);
  }

  function showGuestQuestion(card, extra = {}) {
    const answer = guestSession.answers.find(entry => entry.cardId === card.id);
    state.current = {
      ...extra, card, visitorChallenge: true,
      resolved: Boolean(answer), correct: answer?.isCorrect,
      chosen: answer?.optionId ?? (answer?.isCorrect ? card.content_payload.gabarito : null)
    };
    renderGuestProgressStrip();
    feedCtrl.showCurrentCard?.({ animate: Boolean(extra.animate), direction: "up" });
  }

  function recordGuestAnswer(item, isCorrect) {
    if (!guestSession || !item?.card?.id) return;
    const exists = guestSession.answers.some(a => a.cardId === item.card.id);
    if (!exists) {
      guestSession.answers.push({ cardId: item.card.id, optionId: item.chosen, isCorrect: Boolean(isCorrect) });
      saveGuestSession(guestSession);
    }
  }

  async function startGuestMiniSeries(item, triggerBtn) {
    if (state.current !== item || !item.resolved || item.guestLoading) return;
    item.guestLoading = true;
    if (triggerBtn) { triggerBtn.disabled = true; triggerBtn.textContent = "Carregando 3 questões…"; }
    try {
      const questions = await api.listGuestMiniSeriesQuestions?.({
        disciplineId: item.card.discipline_id,
        nodeId: item.card.primary_node_id,
        excludeId: item.card.id,
        limit: 3
      }) || [];
      if (state.current !== item) return;
      if (!questions.length) {
        renderGuestConversionScreen();
        return;
      }
      saveGuestSession({
        ...guestSession,
        stage: "mini_series",
        questions,
        index: 0
      });
      showGuestSeriesQuestion(true);
    } catch (_) {
      showStatus(network);
      if (triggerBtn) { triggerBtn.disabled = false; triggerBtn.textContent = "Tentar novamente"; }
    } finally { item.guestLoading = false; }
  }

  function renderGuestConversionScreen() {
    if (guestSession) {
      guestSession.stage = "finish";
      saveGuestSession(guestSession);
    }
    setGuestChallengeBodyClass(true);
    app.classList.remove("is-auth", "is-setting-up");
    controls.replaceChildren();
    storiesBar.hidden = true;

    const answers = guestSession?.answers || [];
    const total = Math.max(1, answers.length);
    const hits = answers.filter(a => a.isCorrect).length;
    const pct = Math.round((hits * 100) / total);
    const subjectLabel = guestSession?.subjectLabel || "Concursos";
    const disciplineLabel = guestSession?.initialCard?._disciplineName
      || (guestSession?.initialCard?.discipline_id ? study.node(guestSession.initialCard.discipline_id)?.name : null)
      || subjectLabel;
    const headline = pct >= 75
      ? "Excelente ritmo em " + subjectLabel
      : "Mapeamos seus pontos de ajuste em " + subjectLabel;

    const benefits = [
      "Salve seu histórico e evolua por assunto",
      "Acesso completo às 21 matérias do edital",
      "Caderno de Erros automático com revisões",
      "Sprint 60s e flashcards de memorização rápida"
    ];
    const primaryBtn = button("Assinar o Papiragram e salvar progresso", () => {
      const ev = new CustomEvent("papiragram:access-blocked", {
        cancelable: true,
        detail: {
          code: "TRIAL_LIMIT_REACHED",
          feedSource: "guest_challenge",
          calibration: { total, correct: hits, reinforced: 0, recovered: 0 }
        }
      });
      document.dispatchEvent(ev);
      if (!document.querySelector("dialog.pg-paywall[open]")) {
        window.mhSync?.openPanel?.();
      }
    }, true);
    primaryBtn.classList.add("pg-guest-primary-cta");

    const loginBtn = button("Já tenho conta · Entrar", () => {
      if (window.PAPIRAGRAM_LOCAL_ONBOARDING) renderAuthGate();
      else if (pg.auth?.openAuthModal) pg.auth.openAuthModal({ initialTab: "login", closable: true });
      else window.mhSync?.openPanel?.();
    });
    loginBtn.className = "pg-guest-link-btn";

    renderEmptyState({
      icon: ICONS.trophy(),
      title: headline,
      metrics: [
        [number(hits) + "/" + number(total), "Acertos"],
        [number(pct) + "%", "Precisão"]
      ],
      bodyBuilder: card => {
        card.classList.add("pg-guest-finish-card");
        const badge = element("span", "Amostra concluída · " + disciplineLabel, "pg-guest-finish-badge");
        const titleEl = card.querySelector(".pg-empty-title");
        if (titleEl) card.insertBefore(badge, titleEl);
        const box = element("div", null, "pg-guest-benefits-box");
        const ul = element("ul", null, "pg-guest-benefits");
        for (const text of benefits) ul.append(element("li", text));
        box.append(ul);
        card.append(box);
      },
      actions: [primaryBtn, loginBtn]
    });
  }

  function advanceGuestFlow(item) {
    if (!guestSession || item.guestStage !== "mini_series" || !item.resolved) return;
    const nextIdx = (guestSession.index || 0) + 1;
    if (nextIdx >= (guestSession.questions?.length || 0)) {
      renderGuestConversionScreen();
      return;
    }
    guestSession.index = nextIdx;
    saveGuestSession(guestSession);
    showGuestSeriesQuestion(true);
  }

  function showGuestSeriesQuestion(animate = false) {
    showGuestQuestion(guestSession.questions[guestSession.index], {
      guestStage: "mini_series",
      guestIndex: guestSession.index,
      guestTotal: guestSession.questions.length,
      guestSubjectLabel: guestSession.subjectLabel,
      animate
    });
  }

  function openVisitorSetup() {
    if (profile) {
      pg.uiKit?.openCycleModal?.({ api, study, analytics: pg.analytics, profile, onSave: () => openFeed() });
      return;
    }
    renderAuthGate();
  }

  async function resolveIncomingChallenge() {
    if (hasRequestedCard) {
      const card = await api.getApprovedCardById(requestedCard);
      return card?.card_type === "question" ? { card, challenge: { senderHit: requestedSenderHit } } : null;
    }
    if (requestedChallenge) {
      const fallback = await api.listGuestMiniSeriesQuestions?.({ limit: 1 }).catch(() => []);
      const card = Array.isArray(fallback) ? fallback[0] : null;
      return card?.card_type === "question" ? { card, challenge: { senderHit: requestedSenderHit } } : null;
    }
    return null;
  }

  function unavailableChallenge() {
    panel("Este desafio não está disponível", "Confere se o link está completo e pede outro a quem te desafiou.",
      button("Tentar de novo", start, true));
  }

  async function openGuestChallenge(restoredGuest, { isPreview = false } = {}) {
    profile = null;
    closeNotebook();
    closeExam();
    controls.replaceChildren();
    storiesBar.hidden = true;
    setGuestChallengeBodyClass(true);
    app.classList.remove("is-auth", "is-setting-up");
    updateHUD();

    if (restoredGuest) {
      saveGuestSession({ ...restoredGuest, isPreview: Boolean(isPreview || restoredGuest.isPreview) });
    } else {
      const entry = await resolveIncomingChallenge();
      if (!entry) return unavailableChallenge();
      saveGuestSession({
        stage: "challenge",
        initialCard: entry.card,
        senderHit: entry.challenge.senderHit,
        subjectLabel: guestSubjectName(entry.card),
        questions: [],
        index: 0,
        answers: [],
        isPreview: Boolean(isPreview)
      });
    }
    updateHUD();
    if (guestSession.stage === "finish") return renderGuestConversionScreen();
    if (guestSession.stage === "mini_series" && guestSession.questions?.[guestSession.index]) {
      return showGuestSeriesQuestion();
    }
    showGuestQuestion(guestSession.initialCard, {
      challenge: { senderHit: guestSession.senderHit },
      guestSubjectLabel: guestSession.subjectLabel
    });
  }

  async function start() {
    if (busy) return;
    busy = true;
    const savedGuest = readGuestSession();
    const hasDifferentCard = requestedChallenge && hasRequestedCard && savedGuest?.initialCard.id !== requestedCard;
    const restoredGuest = hasDifferentCard ? null : savedGuest;
    const challengeMode = requestedChallenge || Boolean(restoredGuest);
    try {
      const session = await window.mhSync?.getAccessSession?.().catch(() => null);
      const useGuestFlow = (challengeMode && (!session || requestedGuestPreview)) ||
        (!requestedChallenge && restoredGuest && (!session || restoredGuest.isPreview));
      if (useGuestFlow) {
        await openGuestChallenge(restoredGuest, { isPreview: Boolean(session && (requestedGuestPreview || restoredGuest?.isPreview)) });
        return;
      }
      profile = await api.ensureProfile();
      if (!profile) {
        return panel("Seu perfil ainda não apareceu", "Entre de novo ou atualize para buscar seu perfil.", button("Buscar perfil", start, true));
      }
      const answeredAsGuest = restoredGuest?.answers.some(answer => answer.cardId === restoredGuest.initialCard.id);
      const challengeEntry = requestedChallenge && !answeredAsGuest ? await resolveIncomingChallenge() : null;
      setGuestChallengeBodyClass(false);
      saveGuestSession(null);
      updateHUD();
      document.dispatchEvent(new CustomEvent("papiragram:profile-ready", { detail: profile }));
      pg.reports?.flushOutbox?.(api);
      pg.reports?.syncAndPurgeResolved?.({ api, userId: profile.user_id });
      if (requestedChallenge && !challengeEntry && !answeredAsGuest) return unavailableChallenge();
      if (answeredAsGuest) cleanChallengeUrl();
      await openFeed(challengeEntry);
    } catch (error) {
      console.error("[Papiragram] Erro ao iniciar:", error);
      if (!challengeMode && (error.code === "AUTH_REQUIRED" || error.code === "SUPABASE_UNCONFIGURED" || error.status === 401)) {
        if (error.status === 401) {
          try { localStorage.removeItem("mh-sync-session"); } catch (_) {}
        }
        profile = null;
        setGuestChallengeBodyClass(false);
        renderAuthGate();
      } else {
        const detail = error?.message && error.message !== network ? " (" + error.message + ")" : "";
        panel("O Papiragram não abriu", network + detail, button("Tentar de novo", start, true));
      }
    } finally { busy = false; }
  }

  document.addEventListener("mh-auth-changed", start);
  document.addEventListener("mh-auth-changed", () => { promotionNotice.hidden = true; });
  window.addEventListener("papiragram:proficiency-promoted", event => {
    const { topic, prevLevel, nextLevel, discipline, summary } = event.detail;
    const celebs = pg.celebrations;
    celebs?.celebrateLevelUp({ prevLevel, nextLevel });
    const stories = pg.storyTemplates;
    const card = stories.extractTopic(topic, discipline, summary);
    const badge = pg.charts?.renderProficiencyBadge?.(nextLevel || topic.proficiency_level, { showLabel: false, size: 22 });
    if (badge) badge.classList.add("is-promoted");
    const share = button("Compartilhar conquista", () => stories.share(card, showStatus));
    share.className = "pg-pill-btn";
    const close = button("×", () => { promotionNotice.hidden = true; });
    close.className = "ig-icon-btn";
    close.setAttribute("aria-label", "Fechar aviso de conquista");
    const children = [];
    if (badge) children.push(badge);
    children.push(element("strong", card.hero + " em " + topic.title), share, close);
    promotionNotice.replaceChildren(...children);
    promotionNotice.hidden = false;
  });

  window.addEventListener("online", () => { if (!profile) start(); });
  window.addEventListener("papiragram:offline-settled", event => {
    const { entry, result, error, handled } = event.detail;
    if (handled || entry.userId !== profile?.user_id) return;
    if (error || result?.success === false) {
      showStatus("Uma ação pendente não pôde ser sincronizada.");
      return;
    }
    if (entry.type === "answer" && result?.success) {
      for (const key of ["coins", "total_xp", "weekly_xp", "streak_count", "lives_count", "lifetime_questions_count", "trial_questions_limit"]) {
        if (result[key] !== undefined) profile[key] = result[key];
      }
      if (result.combo !== undefined) profile.current_combo = result.combo;
      pg.analytics?.applyErrorNotebook(result.error_notebook);
      pg.analytics?.refresh();
      updateHUD();
    }
  });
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

  start();
})();
