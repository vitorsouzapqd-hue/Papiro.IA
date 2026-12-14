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
  const unbeatenHost = app.querySelector("#pg-unbeaten");
  const savedHost = app.querySelector("#pg-saved-view");
  const simuladoView = app.querySelector("#pg-sim-view");
  const simuladoHub = app.querySelector("#pg-sim-hub");
  const examInShell = () => simuladoView.contains(examHost);
  const comboBanner = app.querySelector("#pg-official-combo");
  const controls = app.querySelector("#pg-official-controls");
  const hud = app.querySelector("#pg-official-hud");
  const status = app.querySelector("#pg-official-status");
  const promotionNotice = app.querySelector("#pg-proficiency-promotion");
  const header = app.querySelector(".pg-official-header");
  const storiesBar = app.querySelector("#pg-official-stories");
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

  const network = "A conexão deu aquela travada igual site de inscrição no último dia. Tenta de novo.";
  const locks = {
    PRO_REQUIRED: "Escolha exatamente o que estudar hoje",
    TRIAL_LIMIT_REACHED: "Seu diagnóstico inicial está pronto.",
    OUT_OF_LIVES: "Você atingiu o limite diário"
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
  let requestedInvicta = feedParams.get("modo") === "invicta";
  const requestedInvictaDisc = feedParams.get("disc") || null;
  const requestedInvictaBanca = feedParams.get("banca") || null;
  const requestedInvictaAuto = feedParams.get("auto") === "1";
  let requestedSharedExam = pg.examShared.parseSharedToken(feedParams.get("simulado"));
  let requestedExamResume = feedParams.get("retomar") === "1";
  let requestedExamSetup = feedParams.get("modo") === "simulado";
  const requestedCard = feedParams.get("card")?.toLowerCase();
  const hasRequestedCard = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(requestedCard || "");
  let requestedChallenge = hasRequestedCard || feedParams.get("desafio") === "1";
  let requestedGuestPreview = feedParams.get("guest_preview") === "1";
  const requestedTicket = feedParams.get("ticket");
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
      url.searchParams.delete("ticket");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    } catch (_) {}
  }

  const FEED_CACHE_PREFIX = "mh-estudos-papiragram-feed-cache-v1:";
  const ACCESS_CACHE_PREFIX = "mh-estudos-papiragram-access-cache-v1:";
  const FEED_CACHE_MAX_CARDS = 10;

  function sanitizeCachedCard(card) {
    if (!card || typeof card !== "object" || !card.id) return null;
    const clean = { ...card };
    delete clean.answered;
    delete clean.selectedOptionId;
    delete clean.selected_option_id;
    delete clean.outcome;
    delete clean.user_answer;
    delete clean.answered_at;
    delete clean.is_correct;
    delete clean.submitted;
    delete clean.confirmed;
    delete clean.user_choice;
    return clean;
  }

  function readFeedCache(userId) {
    if (!userId) return null;
    try {
      const raw = localStorage.getItem(FEED_CACHE_PREFIX + userId);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.cards) || !parsed.cards.length) return null;
      const cards = parsed.cards.map(sanitizeCachedCard).filter(Boolean).slice(0, FEED_CACHE_MAX_CARDS);
      return cards.length ? { source: parsed.source || "for_you", cards } : null;
    } catch (_) {
      return null;
    }
  }

  function writeFeedCache(userId, source, cards) {
    if (!userId || !Array.isArray(cards) || !cards.length) return;
    try {
      const sanitized = cards.map(sanitizeCachedCard).filter(Boolean).slice(0, FEED_CACHE_MAX_CARDS);
      if (!sanitized.length) return;
      localStorage.setItem(FEED_CACHE_PREFIX + userId, JSON.stringify({
        v: 1,
        savedAt: Date.now(),
        source: source === "explore" ? "explore" : "for_you",
        cards: sanitized
      }));
    } catch (_) {}
  }

  function readAccessCache(userId) {
    if (!userId) return null;
    try {
      const raw = localStorage.getItem(ACCESS_CACHE_PREFIX + userId);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.user_id !== userId || !parsed.access) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function writeAccessCache(account) {
    if (!account?.user_id || !account?.access) return;
    try {
      localStorage.setItem(ACCESS_CACHE_PREFIX + account.user_id, JSON.stringify({
        v: 1,
        savedAt: Date.now(),
        user_id: account.user_id,
        is_pro: Boolean(account.is_pro),
        access: account.access,
        active_exam_template_id: account.active_exam_template_id || null,
        lifetime_questions_count: Number(account.lifetime_questions_count || 0),
        trial_questions_limit: Number(account.trial_questions_limit || 10),
        display_name: account.display_name || "",
        total_xp: Number(account.total_xp || 0),
        current_streak: Number(account.current_streak || 0)
      }));
    } catch (_) {}
  }

  function isSlideAnswered(slide) {
    if (!slide) return false;
    return slide.classList.contains("is-answered") ||
      slide.dataset.answered === "1" ||
      Boolean(slide.querySelector(".ig-opt[disabled], .ig-opt.is-correct, .ig-opt.is-wrong, .ig-opt.is-selected"));
  }

  const state = {
    feedSource: "for_you",
    planLoaded: false,
    onboarding: false,
    swrHydrated: false,
    pending: [],
    current: null,
    focus: null,
    page: { mode: "browse", disciplineId: null, nodeId: null, disciplineIds: [], nodeIds: [], difficultyTier: null, bancas: [], limit: 20, offset: 0 },
    exhausted: false,
    explorePromptShown: false,
    skippedIds: new Set(),
    outcomes: new Map(),
    sequenceSteps: [],
    reinforcedSteps: new Set(),
    summaries: [],
    batch: { cards: 0, correct: 0, questions: 0, xp: 0, maxCombo: 0 }
  };
  if (requestedSharedExam) state.feedSource = "for_you";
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
    if (pg.celebrations?.showComboToast) {
      return pg.celebrations.showComboToast(text, { banner: comboBanner });
    }
    if (!comboBanner || !text) return false;
    clearTimeout(comboTimer);
    comboBanner.textContent = text;
    comboBanner.classList.add("is-show");
    comboTimer = setTimeout(() => {
      comboBanner.classList.remove("is-show");
      comboBanner.textContent = "";
    }, 3800);
    return true;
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

    const wordEl = element("span", pg.brand.BRAND_NAME, "ig-brand__word ig-wordmark-font");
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
        if (source === "explore" && profile?.access?.freemium && !profile?.is_pro) {
          block("PRO_REQUIRED", { trigger: "filter" });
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

  function makeXpChip(lvlInfo) {
    const lvl = Number(lvlInfo?.level || 1);
    const totalXp = Number(lvlInfo?.xp || 0);
    const remaining = Number(lvlInfo?.remaining || 0);
    const pct = Math.max(0, Math.min(100, Number(lvlInfo?.pct || 0)));
    const title = lvlInfo?.isMaxLevel
      ? "Nível " + number(lvl) + " · " + number(totalXp) + " XP · Nível máximo · Abrir XP e Níveis"
      : "Nível " + number(lvl) + " · " + number(totalXp) + " XP · Faltam " + number(remaining) + " XP para o Nível " + number(lvl + 1) + " · Abrir XP e Níveis";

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
  let lastLevelSnapshot = null;
  let lastRenderedXp = null;
  let lastRenderedStreak = null;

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
    expanded: true,
    openAchievement: () => openOfficialSheet(app.querySelector(".ig-streak-pill") || stage, "streak"),
    sheetBackdropEl: document.getElementById("pg-sheet-backdrop"),
    sheetBodyEl: document.getElementById("pg-sheet-body"),
    sheetCloseEl: document.getElementById("btn-pg-sheet-close"),
    skipMeta: () => false,
    onMetaChange: () => { if (profile) updateHUD(); }
  }) : null;
  window.addEventListener("papiragram:achievements-confirmed", ({ detail }) => {
    if (profile?.user_id !== detail.userId) return;
    if (detail.totalXp != null) profile.total_xp = Math.max(Number(profile.total_xp || 0), Number(detail.totalXp));
    achEngine?.announce(detail.added, detail.userId);
    updateHUD();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) pg.achievementClient?.load(profile?.user_id).catch(() => {});
  });

  function updateHUD() {
    if (profile && pg.state?.setProfile) pg.state.setProfile(profile);
    const target = Number(profile?.daily_goal);
    const currentGoal = pg.celebrations?.getDailyGoalState?.();
    if ([5, 15, 30].includes(target) && currentGoal && currentGoal.target !== target) {
      pg.celebrations.setDailyGoalTarget(target);
    }
    const guestChallenge = document.body.classList.contains("is-guest-challenge") || app.classList.contains("is-guest-challenge");
    if (guestChallenge && !profile) {
      syncBrandMenu(false);
      const guestBadge = element("span", "Modo Convidado", "pg-guest-badge");
      const hudNodes = [guestBadge];
      if (guest.isPreview || requestedGuestPreview) {
        const exitBtn = element("button", "Sair do modo convidado", "pg-guest-exit-btn");
        exitBtn.type = "button";
        exitBtn.addEventListener("click", () => {
          guest.saveGuestSession(null);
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
    let levelUp;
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
      const lvlInfo = pg.levelFromXp ? pg.levelFromXp(totalXp) : { level: 1, phase: "Turista de Edital", xp: totalXp, pct: 0, remaining: 150, isMaxLevel: false, maxLevel: 100 };
      const xpChip = makeXpChip(lvlInfo);
      if (lastRenderedXp !== null && totalXp > lastRenderedXp) {
        xpChip.classList.add("is-pulsing");
      }
      lastRenderedXp = totalXp;
      items.push(xpChip);
      const before = lastLevelSnapshot?.userId === profile.user_id ? lastLevelSnapshot.info : null;
      if (before && lvlInfo.level > before.level) levelUp = { previous: before, current: lvlInfo, anchor: xpChip };
      if (!before || lvlInfo.level >= before.level) lastLevelSnapshot = { userId: profile.user_id, info: lvlInfo };
    }

    if (!profile.is_pro && profile.access?.freemium) {
      const remaining = profile.access.remaining;
      if (Number.isInteger(remaining) && remaining >= 1 && remaining <= 3) {
        const label = remaining === 1 ? "1 card hoje" : remaining + " cards hoje";
        const quota = element("span", label, "pg-hud-stat pg-access-quota");
        quota.setAttribute("role", "status");
        items.push(quota);
      }
    } else if (!profile.is_pro) {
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
    if (levelUp) pg.celebrations?.showXpLevelUp({ ...levelUp, header, icon: ICONS.zap() });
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

  function openPaywall(trigger) {
    document.dispatchEvent(new CustomEvent("papiragram:access-blocked", {
      detail: { trigger }
    }));
  }

  const pwaDismissal = "mh-estudos-papiragram-install-dismissed";
  let pendingPwaPrompt = false;

  function pauseInstallInvite() {
    try { localStorage.setItem(pwaDismissal, String(Date.now() + 7 * 86400000)); } catch (_) {}
  }

  function installPapiragram({ manual = true } = {}) {
    const mode = window.PapiroPwa?.installMode?.();
    if (!mode || hasOpenOverlay() || document.hidden) return;
    if (!manual) {
      try { if (Number(localStorage.getItem(pwaDismissal)) > Date.now()) return; } catch (_) {}
    }
    pendingPwaPrompt = false;
    const { root: dlgRoot, close } = window.mhPapiragramUi.dialog("pg-sheet pg-paywall pg-paywall-sheet", "Instalar Papiragram");
    const kit = pg.uiKit || {};
    const ios = mode === "ios";
    const installDesc = ios
      ? "No Safari, toque em Compartilhar e em Adicionar à Tela de Início."
      : "Abra direto pelo ícone quando tiver alguns minutos para estudar.";
    if (typeof kit.bottomSheet === "function") {
      const modal = kit.bottomSheet({
        mode: "dialog",
        dialogEl: dlgRoot,
        closeButton: close,
        className: "pg-paywall pg-paywall-sheet",
        bodyClassName: "pg-paywall-body",
        footerClassName: "pg-paywall-footer",
        title: "Instalar Papiragram",
        closeLabel: "Agora não",
        onClose: pauseInstallInvite
      });
      modal.body.append(element("h2", "Leve o Papiragram para a tela inicial"), element("p", installDesc));
      if (!ios) {
        modal.footer.append(kit.actionButton({
          label: "Instalar Papiragram",
          variant: "primary",
          onClick: async () => {
            const accepted = await window.PapiroPwa.requestInstall();
            if (!accepted) pauseInstallInvite();
            modal.close();
          }
        }));
      }
      modal.footer.append(kit.actionButton({ label: "Agora não", variant: "secondary", fullWidth: true, onClick: () => modal.close() }));
      modal.open();
    } else {
      const body = element("div", null, "pg-paywall-body");
      body.append(element("h2", "Leve o Papiragram para a tela inicial"), element("p", installDesc));
      if (!ios) body.append(button("Instalar Papiragram", async () => {
        const accepted = await window.PapiroPwa.requestInstall();
        if (!accepted) pauseInstallInvite();
        dlgRoot.close();
      }, true));
      close.textContent = "Agora não";
      body.append(close);
      dlgRoot.append(body);
      dlgRoot.addEventListener("close", () => pauseInstallInvite(), { once: true });
      dlgRoot.showModal();
    }
    pg.funnel?.record("pwa_install_prompt_shown", { method: mode });
  }

  function maybeOfferInstall() {
    if (!pendingPwaPrompt || document.hidden || busy || hasOpenOverlay() || stage.hidden ||
      !profile?.access?.onboarding_completed) return;
    installPapiragram({ manual: false });
  }

  window.addEventListener("papiragram:pwa-available", maybeOfferInstall);
  document.addEventListener("close", () => setTimeout(maybeOfferInstall, 400), true);

  function applyQuota(result) {
    const access = profile?.access;
    if (!access?.freemium || !result?.usage_day || result.idempotent_replay ||
      result.usage_day < access.usage_day) return;
    if (result.usage_day !== access.usage_day) access.counted_ids = [];
    access.usage_day = result.usage_day;
    access.remaining = result.daily_remaining;
    if (result.counted_card && !access.counted_ids.includes(result.counted_card)) {
      access.counted_ids.push(result.counted_card);
    }
    updateHUD();
  }

  const saoPauloDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit" });

  async function refreshAccess(force = false) {
    const account = profile;
    if (!account?.access || (!force && account.access.usage_day === saoPauloDate.format(new Date()))) return;
    const access = await api.getAccess({ userId: account.user_id }).catch(() => null);
    if (!access || account !== profile) return;
    profile.access = access;
    profile.is_pro = access.plan === "pro";
    updateHUD();
  }

  function block(code, result = {}) {
    if (code === "DAILY_LIMIT_REACHED" || code === "OUT_OF_LIVES") return openPaywall("daily_limit");
    if (code === "PRO_REQUIRED") return openPaywall(result.trigger || "filter");
    app.classList.remove("is-setting-up", "is-auth");
    setContinuousMode(false);
    const message = result.error || locks[code];
    const extra = [];
    const copyMap = {
      PRO_REQUIRED: "Com o Pro, você pode filtrar por matéria e assunto, revisar seus erros ou abrir os cards salvos.",
      TRIAL_LIMIT_REACHED: "Confira seus acertos no teste inicial.",
      OUT_OF_LIVES: "Libere o Papiragram Pro para continuar resolvendo questões hoje."
    };
    const ctaLabel = code === "TRIAL_LIMIT_REACHED" ? "Ver planos" : "Ver filtros do Pro";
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

  function canShuffleFeed() {
    return (state.feedSource === "for_you" || state.feedSource === "explore") &&
      !state.onboarding && !state.current?.challenge && !state.current?.visitorChallenge;
  }

  async function triggerRouletteShuffle(toastMsg = "Roleta girada! Feed atualizado") {
    if (busy || animating || !canShuffleFeed()) return;
    busy = true;
    try {
      await loadingContinuousBatch?.catch(() => {});
      await feedCtrl.refresh();
      showToast(toastMsg, "info", 2400);
    } catch (_) {
      showStatus(network);
    } finally { busy = false; }
  }

  const continuousTracker = pg.feedEngine?.createContinuousBatchTracker
    ? pg.feedEngine.createContinuousBatchTracker({ initialSize: 6, pageSize: 6 })
    : { filterNewItems: items => items, has: () => false, add: () => {}, reset: () => {}, size: () => 0 };
  let continuousModeActive = false;
  let continuousExhausted = false;
  let loadingContinuousBatch = null;
  let continuousSentinelObserver = null;
  let flashcardVisibilityObserver = null;
  let cardExposureObserver = null;
  const flashcardTimers = new Map();

  function ensureExposureObserver() {
    if (cardExposureObserver || !pg.feedEngine?.createExposureObserver) return cardExposureObserver;
    cardExposureObserver = pg.feedEngine.createExposureObserver({
      rootEl: stage,
      threshold: 0.5,
      minDurationMs: 350,
      onExpose: item => feedCtrl.markItemShown?.(item)
    });
    return cardExposureObserver;
  }

  function cleanupExposureObserver() {
    cardExposureObserver?.disconnect?.();
    cardExposureObserver = null;
  }

  function cleanupFlashcardObservers() {
    flashcardVisibilityObserver?.disconnect();
    flashcardVisibilityObserver = null;
    for (const { setVisible } of flashcardTimers.values()) setVisible(false);
    flashcardTimers.clear();
  }

  function cleanupContinuousObservers() {
    continuousSentinelObserver?.disconnect();
    continuousSentinelObserver = null;
    cleanupExposureObserver();
    cleanupFlashcardObservers();
    continuousTracker.reset();
  }

  function setContinuousMode(enabled) {
    continuousModeActive = Boolean(enabled);
    app.classList.toggle("is-continuous-feed", continuousModeActive);
    if (!continuousModeActive) {
      cleanupContinuousObservers();
      continuousExhausted = false;
      loadingContinuousBatch = null;
    }
  }

  function observeFlashcardTimer(cardEl, setVisible) {
    if (typeof IntersectionObserver !== "function") return;
    const threshold = 0.65;
    if (!flashcardVisibilityObserver) {
      flashcardVisibilityObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          const timer = flashcardTimers.get(entry.target);
          if (!timer) continue;
          timer.inView = entry.isIntersecting && entry.intersectionRatio >= threshold;
          timer.setVisible(timer.inView && !document.hidden);
        }
      }, { root: stage, threshold });
    }
    flashcardTimers.set(cardEl, { setVisible, inView: false });
    flashcardVisibilityObserver.observe(cardEl);
    return () => {
      flashcardTimers.delete(cardEl);
      flashcardVisibilityObserver?.unobserve(cardEl);
    };
  }

  document.addEventListener("visibilitychange", () => {
    for (const timer of flashcardTimers.values()) timer.setVisible(timer.inView && !document.hidden);
  });

  async function appendMoreContinuous() {
    if (loadingContinuousBatch || continuousExhausted || !continuousModeActive) return;
    const request = feedCtrl.loadMoreContinuous(6);
    loadingContinuousBatch = request;
    try {
      const res = await request;
      if (res && !res.stale && continuousModeActive && loadingContinuousBatch === request) {
        continuousExhausted = Boolean(res.exhausted);
        renderContinuousBatch(res.items || [], { reset: false, exhausted: continuousExhausted });
      }
    } catch (_) {
      // Silencioso para não interromper a inércia de rolagem; nova interseção pode tentar novamente
    } finally {
      if (loadingContinuousBatch === request) loadingContinuousBatch = null;
    }
  }

  function renderContinuousBatch(items = [], { reset = false, exhausted = false, fromSwr = false } = {}) {
    app.classList.remove("is-setting-up", "is-auth");
    setContinuousMode(true);
    let filteredItems = items;
    if (reset && state.swrHydrated && !fromSwr) {
      state.swrHydrated = false;
      const slides = [...deck.querySelectorAll(".ig-slide")];
      const answeredIds = new Set();
      let removedAny = false;
      for (const slide of slides) {
        const cardId = slide.dataset.cardId;
        if (isSlideAnswered(slide)) {
          if (cardId) answeredIds.add(cardId);
        } else {
          slide.remove();
          removedAny = true;
        }
      }
      continuousTracker.reset();
      answeredIds.forEach(id => continuousTracker.add(id));
      if (answeredIds.size) {
        filteredItems = items.filter(entry => !answeredIds.has(entry?.card?.id));
      } else if (removedAny || !slides.length) {
        cleanupContinuousObservers();
        deck.replaceChildren();
        if (stage.scrollTop < 40) stage.scrollTop = 0;
      }
      continuousExhausted = Boolean(exhausted);
    } else if (reset) {
      cleanupContinuousObservers();
      deck.replaceChildren();
      stage.scrollTop = 0;
      continuousExhausted = Boolean(exhausted);
    } else {
      continuousExhausted = Boolean(exhausted);
    }
    deck.querySelectorAll(".pg-feed-sentinel, .pg-feed-end-note").forEach(node => node.remove());

    const freshItems = continuousTracker.filterNewItems(filteredItems);
    const hasCards = Boolean(deck.querySelector(".ig-slide"));
    const exposure = ensureExposureObserver();
    for (const [index, item] of freshItems.entries()) {
      const slide = cardsMod.renderCard(item, { lazyImage: hasCards || index > 0 });
      deck.append(slide);
      exposure?.observe(slide, item);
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
    api, all, app, deck, tabs: [],
    getProfile: () => profile,
    setCurrent: c => { state.current = c; },
    setBusy: v => { busy = v; },
    isBusy: () => busy,
    updateHUD,
    openFeed: first => openFeed(null, first),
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
    onSavedLimit: () => openPaywall("caderno_cirurgico"),
    onAdvance: () => (continuousModeActive ? scrollContinuousCard(1) : feedCtrl.next()),
    onReinforcementRead: item => feedCtrl.reinforcementRead(item),
    onAchievementEvent: (type, item, extra) => feedCtrl.recordAchievementEvent(type, item, extra),
    observeFlashcardTimer,
    onVisitorSetup: () => openVisitorSetup(),
    onStartGuestMiniSeries: (item, btn) => guest.startGuestMiniSeries(item, btn)
  });

  const feedCtrl = pg.feed.createOfficialFeed({
    api, study, state, onbMod, network, failure,
    dom: {
      app, stage, deck, controls, storiesBar,
      filterBackdrop, filterBody, filterFooter, filterCloseBtn,
      searchBackdrop, searchInput, searchClear, searchSuggestions, searchBody, searchCloseBtn
    },
    getProfile: () => profile,
    isBusy: () => busy,
    setBusy: v => { busy = v; },
    isAnimating: () => animating,
    showStatus,
    showCombo,
    showToast,
    updateHUD,
    panel,
    block,
    applyQuota,
    refreshAccess,
    onConfirmedCard(result) {
      if (result.confirmed_cards !== 3 || !profile?.access) return;
      profile.access.confirmed_cards = 3;
      pendingPwaPrompt = result.daily_remaining !== 0;
    },
    triggerRouletteShuffle,
    openNotebook,
    closeNotebook,
    openExam,
    closeExam: () => {
      if (!examInShell()) closeExam();
    },
    onVisitorSetup: () => openVisitorSetup(),
    onGuestAnswer: (item, isCorrect) => guest.recordGuestAnswer(item, isCorrect),
    saveFeedCache: (source, cards) => writeFeedCache(profile?.user_id, source, cards),
    onGuestAdvance: item => guest.advanceGuestFlow(item),
    onChallengeContinue: () => {
      cleanChallengeUrl();
      return openFeed();
    },
    renderRecovery: session => {
      document.body.classList.add("is-recovery-executing");
      pg.shell?.syncDock?.();
      const text = element("strong", "Recuperação · " + number(session.shown) + "/" + number(session.total));
      const back = button("Voltar ao Caderno", () => feedCtrl.switchFeed("errors"));
      back.className = "pg-pill-btn";
      const strip = element("div", null, "pg-notebook-session");
      strip.append(text, back);
      controls.replaceChildren(strip);
    },
    showCurrentCard: ({ animate = true, direction = "up", fromSwr = false } = {}) => {
      app.classList.remove("is-setting-up", "is-auth");
      setContinuousMode(false);
      cleanupExposureObserver();
      if (!state.current) return;
      if (state.swrHydrated && !fromSwr) {
        state.swrHydrated = false;
        const activeSlide = deck.querySelector(".ig-slide");
        if (activeSlide && isSlideAnswered(activeSlide)) {
          state.pending.unshift(state.current);
          return;
        }
      }
      setTimeout(maybeOfferInstall, 600);
      const slide = cardsMod.renderCard(state.current);
      if (animate) animateTransition(slide, direction);
      else deck.replaceChildren(slide);
      const exposure = ensureExposureObserver();
      if (exposure && typeof IntersectionObserver === "function") {
        exposure.observe(slide, state.current);
      } else {
        feedCtrl.markItemShown?.(state.current);
      }
      updateHUD();
    },
    triggerCardShown: item => {
      if (cardExposureObserver) return cardExposureObserver.triggerNow(item);
      return false;
    },
    onFeedReset: () => cleanupExposureObserver(),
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
      ensureExposureObserver()?.observe(slide, reinforcementItem);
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
      .filter(Boolean).map(id => ({ id, name: study.node(id)?.name || "Disciplina" })),
    getCatalog: async () => {
      const cat = await feedCtrl.ensureTaxonomyCatalog?.().catch(() => null);
      if (cat?.leafTopics?.length) {
        const byDisc = new Map();
        const topicMap = new Map();
        for (const t of cat.leafTopics) {
          const dId = t.discipline_id;
          if (!dId) continue;
          if (!byDisc.has(dId)) {
            const dNode = cat.nodeMap?.get(dId);
            byDisc.set(dId, {
              id: dId,
              name: dNode?.name || "Disciplina",
              slug: dNode?.slug || null,
              avatar_url: dNode?.avatar_url || null,
              topics: []
            });
          }
          const item = { id: t.id, name: t.displayTitle || t.name || "Assunto", discipline_id: dId };
          topicMap.set(item.id, item);
          byDisc.get(dId).topics.push(item);
        }
        return { disciplines: [...byDisc.values()], topicMap };
      }
      return null;
    },
    isShellView: examInShell,
    onScreenChange: screen => {
      if (!examInShell()) return;
      const setupPanel = document.getElementById("pg-sim-setup-panel");
      const parent = screen === "setup" ? setupPanel : simuladoView;
      if (examHost.parentNode !== parent) parent.append(examHost);
      simuladoHub.hidden = screen !== "setup";
    },
    onReturnHub: () => {
      if (!requestedSharedExam) return;
      requestedSharedExam = "";
      pg.shell?.navigate?.("simulado");
    },
    onClose: () => {
      if (examInShell()) {
        closeExam();
        updateHUD();
        simuladoView.focus({ preventScroll: true });
        return;
      }
      try {
        const url = new URL(location.href);
        if (url.searchParams.has("modo") || url.searchParams.has("retomar") || url.searchParams.has("simulado")) {
          url.searchParams.delete("modo");
          url.searchParams.delete("retomar");
          url.searchParams.delete("simulado");
          window.history.replaceState(null, "", url.pathname + url.search + url.hash);
        }
      } catch (_) {}
      requestedSharedExam = "";
      if (profile?.user_id) {
        feedCtrl.switchFeed("for_you");
      } else {
        closeExam();
        renderAuthGate();
      }
    },
    onOpenErrors: () => {
      if (profile?.access?.freemium && !profile?.is_pro) return openPaywall("virada_de_chave");
      if (examInShell()) pg.shell?.navigate?.("feed");
      return feedCtrl.switchFeed("errors");
    },
    onOpenAuth: () => pg.auth?.openAuthModal?.({ initialTab: "login", closable: true }),
    onPaywall: trigger => openPaywall(trigger),
    onQuotaUpdate: () => updateHUD()
  });

  function cleanInvictaUrl() {
    try {
      const url = new URL(location.href);
      if (url.searchParams.get("modo") !== "invicta" && !url.searchParams.has("disc") && !url.searchParams.has("banca") && !url.searchParams.has("auto")) return;
      url.searchParams.delete("modo");
      url.searchParams.delete("disc");
      url.searchParams.delete("banca");
      url.searchParams.delete("auto");
      if (pg.shell?.getActiveTab?.() === "treinar") url.searchParams.set("tab", "treinar");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    } catch (_) {}
  }

  const unbeaten = pg.unbeaten?.create ? pg.unbeaten.create({
    host: unbeatenHost,
    api,
    ui: pg.uiKit,
    richText: pg.appendRichText,
    getProfile: () => profile,
    getDisciplines: () => pg.analytics.getSnapshot()?.disciplines || [...new Set(study.topics().map(topic => topic.discipline_id))]
      .filter(Boolean).map(id => ({ id, name: study.node(id)?.name || "Disciplina" })),
    onScreenChange: screen => {
      const active = screen === "run" || screen === "end";
      document.body.classList.toggle("is-unbeaten-executing", screen === "run");
      pg.shell?.setTrainUnbeatenScreen?.(screen, unbeatenHost);
      if (!active) cleanInvictaUrl();
      pg.shell?.syncDock?.();
    },
    onRecordsChange: () => {
      pg.shell?.refreshTrainView?.();
    },
    onPaywall: trigger => openPaywall(trigger),
    onQuotaUpdate: () => updateHUD(),
    onCombo: showCombo
  }) : null;

  function openExam(options = {}) {
    if (options.inShell && !profile?.user_id) return;
    const setupPanel = options.fromHub ? document.getElementById("pg-sim-setup-panel") : null;
    if (setupPanel && examHost.parentNode === setupPanel && !examHost.hidden) return;
    const resumeFromUrl = requestedExamResume;
    const resume = Boolean(options?.resume || requestedExamResume);
    requestedExamResume = false;
    if (resumeFromUrl) {
      try {
        const url = new URL(location.href);
        if (url.searchParams.has("retomar")) {
          url.searchParams.delete("retomar");
          window.history.replaceState(null, "", url.pathname + url.search + url.hash);
        }
      } catch (_) {}
    }
    if (setupPanel) {
      if (document.body.dataset.examActive === "1") closeExam();
      if (examHost.parentNode !== setupPanel) setupPanel.append(examHost);
    } else {
      closeUnbeaten();
      mountTrainingHost(examHost, options.inShell, "examActive");
    }
    exam.setViewActive(true);
    const opening = exam.open(profile.user_id, { resume });
    if (!options.fromHub) {
      updateHUD();
      examHost.focus({ preventScroll: true });
    }
    return opening;
  }

  function closeExam() {
    exam.close();
    if (examInShell()) {
      simuladoHub.hidden = false;
      return;
    }
    delete document.body.dataset.examActive;
    if (document.body.dataset.unbeatenActive !== "1") {
      stage.classList.remove("is-notebook", "is-exam");
      deck.hidden = false;
    }
  }

  function openSharedExam(token) {
    closeUnbeaten();
    const inShell = Boolean(profile?.user_id && pg.shell);
    app.classList.remove("is-auth", "is-setting-up");
    mountTrainingHost(examHost, inShell, "examActive");
    if (inShell) {
      pg.shell.navigate("simulado", { keepUrl: true });
    }
    exam.setViewActive(true);
    const result = exam.openShared(token);
    updateHUD();
    examHost.focus({ preventScroll: true });
    return result;
  }

  function openUnbeaten(options = {}) {
    if (!unbeaten || !unbeatenHost || !profile?.user_id) return;
    app.classList.remove("is-auth", "is-setting-up");
    if (pg.shell?.getActiveTab?.() !== "treinar") {
      pg.shell?.navigate?.("treinar", { keepUrl: Boolean(options?.keepUrl) });
    }
    unbeaten.open({
      disciplineId: options?.disciplineId ?? null,
      banca: options?.banca ?? null,
      autoStart: Boolean(options?.autoStart),
      opener: options?.opener || null
    });
    updateHUD();
    if (options?.autoStart) unbeatenHost.focus({ preventScroll: true });
  }

  function openUnbeatenFilters(options = {}) {
    return openUnbeaten({ ...options, autoStart: false });
  }

  function mountTrainingHost(host, inShell, activeKey) {
    const parent = inShell ? simuladoView : stage;
    if (host.parentNode !== parent) parent.append(host);
    if (inShell) {
      simuladoHub.hidden = true;
      if (document.body.dataset[activeKey] === "1") {
        stage.classList.remove("is-notebook", "is-exam");
        deck.hidden = false;
      }
      delete document.body.dataset[activeKey];
      return;
    }
    closeNotebook();
    app.classList.remove("is-auth", "is-setting-up");
    stage.classList.add("is-notebook", "is-exam");
    document.body.dataset[activeKey] = "1";
    deck.hidden = true;
  }

  function closeUnbeaten() {
    unbeaten?.close?.();
    document.body.classList.remove("is-unbeaten-executing");
    pg.shell?.setTrainUnbeatenScreen?.("idle", unbeatenHost);
    delete document.body.dataset.unbeatenActive;
  }

  let notebookReturnTab = null;

  function exitNotebook() {
    const targetTab = notebookReturnTab;
    notebookReturnTab = null;
    closeNotebook();
    state.feedSource = "for_you";
    if (!targetTab || targetTab === "treinar") {
      pg.shell?.navigate?.("treinar");
    } else {
      feedCtrl.switchFeed("for_you");
    }
  }

  function openNotebook() {
    app.classList.remove("is-auth", "is-setting-up");
    document.body.classList.remove("is-recovery-executing");
    document.body.dataset.notebookActive = "1";
    stage.classList.add("is-notebook");
    deck.hidden = true;
    notebook.open(profile.user_id, null, {
      backLabel: "Treinar",
      onBack: exitNotebook
    });
    updateHUD();
    pg.shell?.syncDock?.();
    notebookHost.focus({ preventScroll: true });
  }

  function closeNotebook() {
    notebook.close();
    delete document.body.dataset.notebookActive;
    stage.classList.remove("is-notebook");
    deck.hidden = false;
    pg.shell?.syncDock?.();
  }

  filterCloseBtn?.addEventListener("click", feedCtrl.closeFilterModal);
  filterBackdrop?.addEventListener("click", e => { if (e.target === filterBackdrop) feedCtrl.closeFilterModal(); });
  filterBackdrop?.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); feedCtrl.closeFilterModal(); } });
  searchCloseBtn?.addEventListener("click", feedCtrl.closeSearchDrawer);
  searchBackdrop?.addEventListener("click", e => { if (e.target === searchBackdrop) feedCtrl.closeSearchDrawer(); });
  searchBackdrop?.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); feedCtrl.closeSearchDrawer(); } });

  async function openFeed(pendingChallenge = null, first = null) {
    if (!window.PAPIRAGRAM_LOCAL_ONBOARDING) {
      pg.analytics?.setContext(profile.user_id, profile.active_exam_template_id);
      pg.analytics?.load().catch(() => {});
    }
    if (pendingChallenge) return feedCtrl.loadFeed("for_you", { pendingChallenge });
    if (profile.access?.onboarding_required && !state.initialTest) return onbMod.setupFirstCard();
    const params = new URLSearchParams(location.search);
    const node = params.get("node");
    const focusNodeId = params.get("foco") === "1" && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(node || "")
      ? node.toLowerCase() : null;
    if (!profile.active_exam_template_id && !focusNodeId &&
      (!profile.access?.onboarding_completed || state.initialTest)) {
      state.planLoaded = false;
      return onbMod.setup();
    }
    const doneOnboarding = !state.initialTest && (profile.access?.onboarding_completed ||
      Number(profile.lifetime_questions_count || 0) >= Number(profile.trial_questions_limit || 10));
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
    if (requestedInvicta) {
      requestedInvicta = false;
      return openUnbeaten({
        disciplineId: requestedInvictaDisc || null,
        banca: requestedInvictaBanca || null,
        autoStart: requestedInvictaAuto,
        keepUrl: true
      });
    }
    if (first) {
      state.firstFocusCardId = first.id;
      state.preloadedQueue = [first, ...(state.preloadedQueue || []).filter(card => card.id !== first.id)];
    }
    await feedCtrl.loadFeed(focusNodeId ? "for_you" : state.feedSource, { focusNodeId });
    if (requestedExamSetup && pg.shell?.getActiveTab?.() === "simulado") {
      requestedExamSetup = false;
      pg.shell.navigate("simulado");
    }
  }

  const savedScreen = pg.saved?.create && savedHost ? pg.saved.create({
    host: savedHost,
    api,
    ui: pg.uiKit,
    getProfile: () => profile,
    resolveNodeName: id => {
      const fromStudy = study.node?.(id)?.name;
      if (fromStudy) return fromStudy;
      const snap = pg.analytics?.getSnapshot?.();
      for (const disc of snap?.disciplines || []) {
        if (disc.id === id) return disc.name;
        const topic = (disc.topics || []).find(t => t.node_id === id);
        if (topic) return topic.title;
      }
      return "";
    },
    onBack: () => closeSavedLibrary(),
    onReview: () => {
      const account = profile;
      if (!account) return;
      if (!(account.access?.freemium && !account.is_pro)) {
        closeSavedLibrary();
        pg.shell?.navigate?.("feed");
      }
      feedCtrl.openSavedMode();
    },
    onRefreshAccess: () => refreshAccess(true)
  }) : null;

  function openSavedLibrary() {
    const account = profile;
    if (!account || !savedScreen || !savedHost) return;
    closeUnbeaten();
    if (pg.shell?.getActiveTab?.() !== "treinar") {
      pg.shell?.navigate?.("treinar");
    }
    pg.shell?.setTrainSavedScreen?.(true, savedHost);
    savedScreen.open(account);
    pg.shell?.syncDock?.();
    savedHost.focus({ preventScroll: true });
  }

  function closeSavedLibrary() {
    savedScreen?.close?.();
    pg.shell?.setTrainSavedScreen?.(false, savedHost);
    pg.shell?.syncDock?.();
  }

  pg.__shellBridge = {
    getProfile: () => profile,
    getState: () => state,
    getStudy: () => study,
    getApi: () => api,
    getSnapshot: () => pg.analytics?.getSnapshot?.() || null,
    getStreakCount: () => Math.max(Number(profile?.streak_count) || 0, achEngine ? achEngine.computeStreak() : 0),
    switchFeed: src => feedCtrl.switchFeed(src),
    refreshFromTop,
    openSaved: () => feedCtrl.openSavedMode(),
    openSavedLibrary,
    closeSavedLibrary,
    openQuickReview: () => feedCtrl.openQuickReview(),
    installPapiragram,
    openInitialTest: () => {
      state.initialTest = true;
      state.feedSource = "for_you";
      return openFeed();
    },
    openErrors: ({ returnTab = null } = {}) => {
      if (profile?.access?.freemium && !profile?.is_pro) return block("PRO_REQUIRED", { trigger: "virada_de_chave" });
      notebookReturnTab = returnTab || null;
      return feedCtrl.switchFeed("errors");
    },
    closeNotebook: () => {
      notebookReturnTab = null;
      closeNotebook();
    },
    exitNotebook,
    openExam,
    setExamRouteVisible: active => {
      if (examInShell()) exam.setViewActive(active);
    },
    openSharedExam: token => openSharedExam(token),
    openExamLinks: () => exam.openLinks(),
    openUnbeaten: (options = {}) => openUnbeaten(options),
    openUnbeatenFilters: (options = {}) => openUnbeatenFilters(options),
    closeUnbeaten: () => closeUnbeaten(),
    getUnbeatenBest: () => unbeaten?.getGeneralBest?.() ?? 0,
    isUnbeatenRecordsLoaded: () => Boolean(unbeaten?.getRecordsSummary?.().loaded),
    loadUnbeatenRecords: () => unbeaten?.loadRecords?.(),
    ensureFeedLoaded: () => {
      if (!state.current && !state.onboarding && !busy && !["simulado", "errors"].includes(state.feedSource)) {
        return feedCtrl.loadFeed(state.feedSource);
      }
    },
    openFocusNode: (nodeId, label, extra = {}) => feedCtrl.enterFocusMode({ nodeId, label, ...extra }),
    openFocusQuery: (query, extra = {}) => feedCtrl.enterFocusMode({ query, label: query, ...extra }),
    openCycle: () => feedCtrl.openCycle(),
    openGamification: (tab = "xp", triggerEl = null) => openOfficialSheet(triggerEl || document.body, tab),
    ensureCatalog: () => feedCtrl.ensureTaxonomyCatalog(),
    getFocusCatalogState: () => feedCtrl.getFocusCatalogState?.(),
    openPaywall: (trigger = "settings") => openPaywall(trigger),
    showStatus,
    onProfileChange: () => updateHUD()
  };

  const guestSwipeHint = element("div", null, "pg-guest-swipe-hint");
  const guestSwipeIcon = element("span", null, "pg-guest-swipe-ico");
  guestSwipeIcon.setAttribute("aria-hidden", "true");
  guestSwipeIcon.append(ICONS.chevronsUp());
  guestSwipeHint.append(guestSwipeIcon, element("span", "Deslize para cima", "pg-guest-swipe-txt"));
  stage.append(guestSwipeHint);

  // Gaveta de embaralhamento do feed
  const SLOT_THRESHOLD = 62;
  const SLOT_MAX_PULL = 110;
  const slotDrawer = element("div", null, "pg-slot-drawer");
  slotDrawer.setAttribute("aria-hidden", "true");
  slotDrawer.style.setProperty("--pg-slot-max-pull", SLOT_MAX_PULL + "px");
  const slotReelsWrap = element("div", null, "pg-slot-reels");
  const slotLabel = element("span", "Puxe para embaralhar", "pg-slot-label");
  const slotStrips = [
    ["direito-constitucional", "lingua-portuguesa", "direito-administrativo", "direito-penal", "processo-penal", "raciocinio-logico"],
    ["contabilidade-geral", "direito-tributario", "administracao", "processo-civil", "direito-civil", "direito-do-trabalho"],
    ["informatica", "direitos-humanos", "direitos-pcd", "orcamento-publico", "direito-ambiental", "redacao"]
  ].map(disciplines => {
    const reel = element("div", null, "pg-slot-reel");
    const strip = element("div", null, "pg-slot-strip");
    [...disciplines, disciplines[0]].forEach(slug => {
      const avatar = element("span", null, "pg-slot-item");
      pg.uiKit.applyDisciplineAvatar(avatar, slug);
      strip.append(avatar);
    });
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
    slotDrawer.style.setProperty("--pg-slot-pull", clamped + "px");
    slotDrawer.style.opacity = String(Math.min(1, clamped / 44));
    const progress = Math.min(1, clamped / SLOT_THRESHOLD);
    slotStrips.forEach(({ strip, reel }, idx) => {
      reel.classList.remove("is-spinning", "is-locked");
      const offset = Math.round(progress * (96 + idx * 32));
      strip.style.transform = "translate3d(0, -" + offset + "px, 0)";
    });
    if (!slotSpinning) slotLabel.textContent = ready ? "Solte para girar!" : "Puxe para embaralhar";
  }

  function resetSlotDrawer() {
    slotSpinning = false;
    slotDrawer.classList.remove("is-open", "is-ready", "is-spinning");
    slotDrawer.style.removeProperty("--pg-slot-pull");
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
    slotDrawer.style.setProperty("--pg-slot-pull", SLOT_THRESHOLD + "px");
    slotDrawer.style.opacity = "1";
    slotLabel.textContent = "embaralhando feed...";
    const slide = continuousModeActive ? deck : deck.querySelector(".ig-slide");
    if (slide) {
      slide.style.transition = "transform 0.18s ease";
      slide.style.transform = "translate3d(0, " + SLOT_THRESHOLD + "px, 0)";
    }

    const lockReel = idx => {
      const { reel, strip } = slotStrips[idx];
      const index = Math.floor(Math.random() * (strip.children.length - 1));
      const offset = strip.children[index].offsetTop;
      reel.classList.remove("is-spinning");
      reel.classList.add("is-locked");
      strip.style.transform = "translate3d(0, -" + offset + "px, 0)";
    };
    if (!reduced) {
      slotStrips.forEach(({ reel }) => reel.classList.add("is-spinning"));
      const tickTimer = setInterval(() => celebs?.playSlotTick?.(), 75);
      const lockAt = (idx, ms) => new Promise(resolve => setTimeout(() => {
        lockReel(idx);
        celebs?.playSlotLock?.(idx);
        resolve();
      }, ms));
      await Promise.all([lockAt(0, 250), lockAt(1, 420), lockAt(2, 600)]);
      clearInterval(tickTimer);
    } else {
      slotStrips.forEach((_, idx) => lockReel(idx));
      celebs?.playSlotLock?.(2);
    }

    await new Promise(resolve => setTimeout(resolve, reduced ? 80 : 60));
    try {
      await triggerRouletteShuffle("Feed embaralhado!");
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
      document.querySelector("dialog[open], .pg-sheet-backdrop:not([hidden]), .pg-card-more-menu:not([hidden])") ||
      stage.classList.contains("is-notebook") ||
      stage.classList.contains("is-exam")
    );
  }

  function canPullFrom(bodyScrollTop, canGoBack = false) {
    return pg.feedEngine.canActivatePullToRefresh({
      onboarding: state.onboarding,
      feedSource: state.feedSource,
      canGoBack,
      bodyScrollTop,
      hasOverlay: hasOpenOverlay(),
      isHorizontalLock: Date.now() < (pg.__carouselAxisLockUntil || 0)
    });
  }

  let drag = null;
  let touchPull = null;

  let returningToTop = false;
  async function refreshFromTop() {
    if (returningToTop || stage.hidden || hasOpenOverlay()) return;
    returningToTop = true;
    try {
      const scrollers = [...new Set([stage, continuousModeActive ? null : getScrollableContainer()])]
        .filter(node => node && node.scrollTop > 0);
      const offsets = scrollers.map(node => node.scrollTop);
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (scrollers.length && !reduced) {
        const start = performance.now();
        await new Promise(resolve => {
          function frame(now) {
            if (stage.hidden || hasOpenOverlay()) { resolve(); return; }
            const t = Math.min(1, (now - start) / 220);
            scrollers.forEach((node, index) => node.scrollTo({ top: offsets[index] * (1 - t) ** 3, behavior: "instant" }));
            if (t < 1) requestAnimationFrame(frame);
            else resolve();
          }
          requestAnimationFrame(frame);
        });
      } else {
        scrollers.forEach(node => node.scrollTo({ top: 0, behavior: "instant" }));
      }
      if (stage.hidden || hasOpenOverlay() || !state.current || !canShuffleFeed() || slotSpinning || busy || animating) return;
      drag = null;
      touchPull = null;
      await runSlotRefresh();
    } finally {
      returningToTop = false;
    }
  }

  stage.addEventListener("pointerdown", e => {
    if (e.pointerType === "touch" && (continuousModeActive || state.current?.visitorChallenge)) return;
    if (e.button && e.button !== 0) return;
    if (hasOpenOverlay()) return;
    if ((state.current?.visitorChallenge || state.current?.challenge) && !isGuestMiniSwipeUnlocked()) return;
    if (e.target.closest("button, a, input, select, textarea, .ig-car-track, .ig-card--flashcard") || !state.current || animating || busy || slotSpinning) return;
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
        if (dy <= 0 || !canPullFrom(stage.scrollTop)) { drag = null; return; }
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
        const canGoBack = Boolean(feedCtrl.canGoBack?.());
        if (dy < 0) drag.mode = "next";
        else if (canGoBack) drag.mode = "prev";
        else if (canPullFrom(bodyScrollTop)) drag.mode = "pull";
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
  stage.addEventListener("pointercancel", event => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    resetSlotDrawer();
  });

  let guestSwipe = null;
  stage.addEventListener("touchstart", event => {
    const touch = event.touches[0];
    guestSwipe = event.touches.length === 1 && isGuestMiniSwipeUnlocked() && isBodyAtBottom()
      && !busy && !animating && !hasOpenOverlay()
      ? { item: state.current, id: touch.identifier, x: touch.clientX, y: touch.clientY }
      : null;
  }, { passive: true });
  stage.addEventListener("touchend", event => {
    const start = guestSwipe;
    guestSwipe = null;
    if (!start || start.item !== state.current || hasOpenOverlay()) return;
    const touch = Array.from(event.changedTouches).find(t => t.identifier === start.id);
    if (!touch) return;
    const up = start.y - touch.clientY;
    if (up >= 55 && up > Math.abs(touch.clientX - start.x)) feedCtrl.next();
  }, { passive: true });
  stage.addEventListener("touchcancel", () => { guestSwipe = null; }, { passive: true });

  stage.addEventListener("touchstart", e => {
    if (!continuousModeActive || animating || busy || slotSpinning || !state.current) return;
    if (e.touches.length !== 1 || !canPullFrom(stage.scrollTop)) return;
    const t = e.touches[0];
    if (e.target.closest("input, select, textarea, [contenteditable], .ig-car-track")) return;
    touchPull = { id: t.identifier, x: t.clientX, y: t.clientY, dy: 0, active: false, crossed: false };
  }, { passive: true });

  stage.addEventListener("touchmove", e => {
    if (!touchPull || !continuousModeActive) return;
    if (hasOpenOverlay() || e.touches.length !== 1 || (!touchPull.active && stage.scrollTop > 2)) {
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
      if (!canPullFrom(stage.scrollTop)) { touchPull = null; return; }
      touchPull.active = true;
    }
    if (e.cancelable) e.preventDefault();
    touchPull.dy = Math.max(0, dy);
    const visualDy = Math.min(SLOT_MAX_PULL, Math.round(touchPull.dy * 0.45));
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
  stage.addEventListener("touchcancel", () => {
    if (touchPull?.active) resetSlotDrawer();
    touchPull = null;
  }, { passive: true });

  let wheelLockUntil = 0;
  stage.addEventListener("wheel", e => {
    if (continuousModeActive) return;
    if (!state.current || busy || animating || slotSpinning) return;
    const now = Date.now();
    if (now < wheelLockUntil) return;
    if (e.deltaY > 42 && isGuestMiniSwipeUnlocked() && isBodyAtBottom() && !hasOpenOverlay()) {
      e.preventDefault();
      wheelLockUntil = now + 350;
      feedCtrl.next();
      return;
    }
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
    if (stage.hidden || hasOpenOverlay()) return;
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

  function renderAuthGate(initialTab = "signup") {
    closeNotebook();
    closeSavedLibrary();
    closeExam();
    closeUnbeaten();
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
      pg.auth.renderAuthCard(slot, { initialTab: initialTab === "login" ? "login" : "signup", closable: false });
      wrap.append(slot);
      deck.replaceChildren(wrap);
      updateHUD();
    } else {
      renderEmptyState({
        icon: ICONS.flame(),
        title: "Entre para papirar",
        copy: "Sua conta guarda o edital, a ofensiva e suas revisões inteligentes.",
        actions: [button("Entrar com a minha conta", window.mhSync.openPanel, true)]
      });
    }
  }

  const guest = pg.guest.create({
    api, study, state, app, controls, storiesBar, element, button, number, ICONS, network,
    showStatus, showCurrentCard: options => feedCtrl.showCurrentCard?.(options), renderStories: feedCtrl.renderStories,
    renderEmptyState, setGuestChallengeBodyClass, renderAuthGate, updateHUD,
    resolveIncomingChallenge, unavailableChallenge,
    enterGuestMode() {
      profile = null;
      closeNotebook();
      closeExam();
      closeUnbeaten();
    }
  });

  function openVisitorSetup() {
    if (profile) {
      pg.uiKit?.openCycleModal?.({ api, study, analytics: pg.analytics, profile, onSave: () => openFeed() });
      return;
    }
    renderAuthGate("signup");
  }

  async function resolveIncomingChallenge() {
    if (hasRequestedCard) {
      const card = typeof api.getPublishedChallengeCard === "function"
        ? await api.getPublishedChallengeCard({ cardId: requestedCard, ticket: requestedTicket })
        : await api.getApprovedCardById(requestedCard);
      if (card?.challenge_archived || card?.status === "arquivado") {
        return null;
      }
      return card?.card_type === "question" ? { card, challenge: { senderHit: requestedSenderHit, ticket: requestedTicket } } : null;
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

  async function start() {
    if (busy) return;
    busy = true;
    const savedGuest = guest.readGuestSession();
    const hasDifferentCard = requestedChallenge && hasRequestedCard && savedGuest?.initialCard.id !== requestedCard;
    const restoredGuest = hasDifferentCard ? null : savedGuest;
    const challengeMode = requestedChallenge || Boolean(restoredGuest);
    try {
      if (requestedSharedExam) {
        setGuestChallengeBodyClass(false);
        const session = await window.mhSync?.getAccessSession?.().catch(() => null);
        if (session) {
          profile = await api.ensureProfile().catch(() => null);
          if (profile) {
            pg.achievementClient?.load(profile?.user_id).catch(() => {});
            document.dispatchEvent(new CustomEvent("papiragram:profile-ready", { detail: profile }));
          }
        } else {
          profile = null;
        }
        updateHUD();
        await openSharedExam(requestedSharedExam);
        return;
      }
      const session = await window.mhSync?.getAccessSession?.().catch(() => null);
      const useGuestFlow = (challengeMode && (!session || requestedGuestPreview)) ||
        (!requestedChallenge && restoredGuest && (!session || restoredGuest.isPreview));
      if (useGuestFlow) {
        await guest.openGuestChallenge(restoredGuest, { isPreview: Boolean(session && (requestedGuestPreview || restoredGuest?.isPreview)) });
        return;
      }
      const userId = session?.user_id || null;
      const cachedAccess = userId ? readAccessCache(userId) : null;
      const answeredAsGuest = restoredGuest?.answers.some(answer => answer.cardId === restoredGuest.initialCard.id);
      const canUseSwrBoot = Boolean(
        cachedAccess &&
        !requestedChallenge &&
        !requestedErrors &&
        !requestedExam &&
        !requestedExamSetup &&
        !requestedInvicta &&
        !hasRequestedFocusNode
      );

      const profilePromise = api.ensureProfile({ skipAccess: true });
      const accessPromise = userId
        ? api.getAccess({ userId }).catch(error => {
            if (error?.code === "PGRST202") return null;
            throw error;
          })
        : Promise.resolve(null);

      let feedPromise = null;
      if (canUseSwrBoot) {
        profile = cachedAccess;
        setGuestChallengeBodyClass(false);
        guest.saveGuestSession(null);
        updateHUD();
        const cachedFeed = readFeedCache(userId);
        const doneOnboarding = cachedAccess.access?.onboarding_completed ||
          Number(cachedAccess.lifetime_questions_count || 0) >= Number(cachedAccess.trial_questions_limit || 10);
        if (cachedFeed?.cards?.length && doneOnboarding && !cachedAccess.access?.onboarding_required) {
          state.swrHydrated = true;
          const swrItems = cachedFeed.cards.map(card => ({ card, fromSwrCache: true }));
          if (!(cachedAccess.access?.freemium && !cachedAccess.is_pro)) {
            renderContinuousBatch(swrItems.slice(0, 6), { reset: true, fromSwr: true });
          } else {
            state.current = swrItems[0];
            feedCtrl.showCurrentCard?.({ animate: false, fromSwr: true });
          }
        }
        feedPromise = openFeed(null);
      }

      const [rawProfile, access] = await Promise.all([profilePromise, accessPromise]);
      profile = rawProfile && access
        ? { ...rawProfile, is_pro: access.plan === "pro", access }
        : rawProfile;
      pg.achievementClient?.load(profile?.user_id).catch(() => {});
      if (!profile) {
        state.swrHydrated = false;
        return panel("Seu perfil ainda não apareceu", "Entre de novo ou atualize para buscar seu perfil.", button("Buscar perfil", start, true));
      }
      writeAccessCache(profile);
      const challengeEntry = requestedChallenge && !answeredAsGuest ? await resolveIncomingChallenge() : null;
      setGuestChallengeBodyClass(false);
      guest.saveGuestSession(null);
      updateHUD();
      document.dispatchEvent(new CustomEvent("papiragram:profile-ready", { detail: profile }));
      pg.reports?.flushOutbox?.(api);
      pg.reports?.syncAndPurgeResolved?.({ api, userId: profile.user_id });
      if (requestedChallenge && !challengeEntry && !answeredAsGuest) return unavailableChallenge();
      if (answeredAsGuest) cleanChallengeUrl();
      if (feedPromise) {
        await feedPromise;
      } else {
        await openFeed(challengeEntry);
      }
    } catch (error) {
      if (!challengeMode && (error.code === "AUTH_REQUIRED" || error.code === "SUPABASE_UNCONFIGURED" || error.status === 401)) {
        if (error.status === 401) {
          await window.mhSync?.getAccessSession?.().catch(() => null);
        }
        profile = null;
        setGuestChallengeBodyClass(false);
        renderAuthGate();
      } else {
        panel("O Papiragram não abriu", network, button("Tentar de novo", start, true));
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

  window.addEventListener("online", () => { if (!profile) start(); else refreshAccess(true); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshAccess(true); });
  window.addEventListener("papiragram:offline-settled", event => {
    const { entry, result, error, handled } = event.detail;
    if (entry.userId !== profile?.user_id) return;
    if (!handled) pg.achievementClient?.confirmed(entry.userId, result);
    if (handled) return;
    if (error || result?.success === false) {
      if (result?.code === "DAILY_LIMIT_REACHED") {
        applyQuota(result);
        openPaywall("daily_limit");
        return;
      }
      if (result?.code === "SAVED_LIMIT_REACHED") return openPaywall("caderno_cirurgico");
      showStatus("Uma ação pendente não pôde ser sincronizada.");
      return;
    }
    if (entry.type === "answer" && result?.success && !result.idempotent_replay) {
      applyQuota(result);
      if (result.confirmed_cards === 3 && profile.access) {
        profile.access.confirmed_cards = 3;
        pendingPwaPrompt = result.daily_remaining !== 0;
      }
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
