(function (root) {
  "use strict";

  const THEME_KEY = "mh-estudos-theme";
  const SOUND_KEY = "mh-estudos-papiragram-sound-v1";
  const SPRINT_PREFIX = "mh-estudos-papiragram-sprint-best-v1";
  const VALID_TABS = Object.freeze(["feed", "progresso", "explorar", "perfil"]);

  function resolveTabFromUrl(search = "", pathname = "") {
    if (/progresso\.html$/i.test(String(pathname || ""))) return "progresso";
    try {
      const tab = new URLSearchParams(String(search || "")).get("tab");
      if (tab && VALID_TABS.includes(tab)) return tab;
    } catch (_) {}
    return "feed";
  }

  function buildTabUrl(tab, currentHref = "https://papiroia.vercel.app/reels.html") {
    const cleanTab = VALID_TABS.includes(tab) ? tab : "feed";
    let url;
    try {
      url = new URL(currentHref);
    } catch (_) {
      url = new URL("reels.html", "https://papiroia.vercel.app/");
    }
    const testOnb = url.searchParams.get("teste-onboarding") === "1";
    const baseDir = url.pathname.replace(/[^/]*$/, "");
    if (cleanTab === "progresso") {
      const target = new URL(baseDir + "progresso.html", url.origin);
      if (testOnb) target.searchParams.set("teste-onboarding", "1");
      return target.pathname + target.search;
    }
    const target = new URL(baseDir + "reels.html", url.origin);
    if (testOnb) target.searchParams.set("teste-onboarding", "1");
    if (cleanTab === "explorar" || cleanTab === "perfil") {
      target.searchParams.set("tab", cleanTab);
    }
    return target.pathname + target.search;
  }

  function shouldHideShell({ isGuestChallenge = false, isAuth = false, isSettingUp = false } = {}) {
    return Boolean(isGuestChallenge || isAuth || isSettingUp);
  }

  function readThemePreference(storage = root.localStorage) {
    try {
      const v = storage?.getItem?.(THEME_KEY);
      return v === "light" ? "light" : "dark";
    } catch (_) {
      return "dark";
    }
  }

  function writeThemePreference(theme, storage = root.localStorage) {
    const next = theme === "light" ? "light" : "dark";
    try { storage?.setItem?.(THEME_KEY, next); } catch (_) {}
    if (root.document?.documentElement) root.document.documentElement.dataset.theme = next;
    return next;
  }

  function readSoundPreference(storage = root.localStorage) {
    try {
      return storage?.getItem?.(SOUND_KEY) !== "0";
    } catch (_) {
      return true;
    }
  }

  function writeSoundPreference(enabled, storage = root.localStorage) {
    const on = Boolean(enabled);
    try { storage?.setItem?.(SOUND_KEY, on ? "1" : "0"); } catch (_) {}
    root.Papiragram?.celebrations?.setSoundEnabled?.(on);
    return on;
  }

  function userInitials(name, email) {
    const cleanName = String(name || "").trim();
    if (cleanName && !cleanName.includes("@")) {
      const parts = cleanName.split(/\s+/).filter(Boolean);
      if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
      return cleanName.slice(0, 2).toUpperCase();
    }
    const prefix = String(email || "").split("@")[0].replace(/[^a-z0-9]/gi, "");
    return (prefix.slice(0, 2) || "PG").toUpperCase();
  }

  const shellExports = {
    VALID_TABS,
    resolveTabFromUrl,
    buildTabUrl,
    shouldHideShell,
    readThemePreference,
    writeThemePreference,
    readSoundPreference,
    writeSoundPreference,
    userInitials
  };

  if (typeof module === "object" && module.exports && !root.document) {
    module.exports = shellExports;
    return;
  }

  const doc = root.document;
  if (!doc) {
    if (typeof module === "object" && module.exports) module.exports = shellExports;
    return;
  }

  const pg = root.Papiragram || (root.Papiragram = {});
  const uiKit = pg.uiKit || {};
  const { element, ICONS, number } = uiKit;

  if (!element || !ICONS) return;

  const isProgressoPage = /progresso\.html$/i.test(root.location?.pathname || "");
  const officialApp = doc.getElementById("papiragram-official");
  const officialFrame = officialApp?.querySelector(".pg-official-frame");
  const subpageFrame = doc.querySelector(".pg-subpage-frame");
  const hostFrame = officialFrame || subpageFrame;
  if (!hostFrame) return;

  let activeTab = resolveTabFromUrl(root.location?.search, root.location?.pathname);
  let dockEl = null;
  let viewsHost = null;
  let exploreView = null;
  let profileView = null;
  let savedCountCache = null;
  let searchTimer = null;
  let catalogCache = null;
  let confirmSignOut = false;

  const bridge = () => pg.__shellBridge || null;

  function isShellHidden() {
    return shouldHideShell({
      isGuestChallenge: doc.body.classList.contains("is-guest-challenge") || officialApp?.classList.contains("is-guest-challenge"),
      isAuth: officialApp?.classList.contains("is-auth"),
      isSettingUp: officialApp?.classList.contains("is-setting-up")
    });
  }

  function normSearch(v) {
    return pg.feedEngine?.normalizeSearchText
      ? pg.feedEngine.normalizeSearchText(v)
      : String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  function buildExploreShortcut({ tone, icon, title, desc, countText, onClick }) {
    const card = element("button", null, "pg-explore-card is-" + tone);
    card.type = "button";
    const top = element("div", null, "pg-explore-card-top");
    const ico = element("span", null, "pg-explore-card-ico");
    ico.append(icon);
    top.append(ico);
    if (countText != null) top.append(element("span", countText, "pg-explore-card-badge"));
    card.append(top, element("strong", title, "pg-explore-card-title"), element("span", desc, "pg-explore-card-desc"));
    card.addEventListener("click", onClick);
    return card;
  }

  async function runSprint60s() {
    const br = bridge();
    const api = br?.getApi?.() || root.mhPapiragramApi;
    const study = br?.getStudy?.();
    const profile = br?.getProfile?.();
    if (!api?.listApprovedCards && !root.PAPIRAGRAM_LOCAL_ONBOARDING) {
      br?.showStatus?.("Sprint 60s indisponível offline.");
      return;
    }

    const backdrop = element("div", null, "pg-sheet-backdrop pg-sprint-backdrop");
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "Sprint 60 segundos");

    const sheet = element("div", null, "pg-sheet pg-sprint-sheet");
    const head = element("div", null, "pg-sheet-head");
    const timerPill = element("span", "60s", "pg-sprint-timer");
    const scorePill = element("span", "0 acertos", "pg-sprint-score");
    const closeBtn = element("button", null, "ig-icon-btn");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Encerrar Sprint 60s");
    closeBtn.append(ICONS.close ? ICONS.close() : doc.createTextNode("×"));
    head.append(element("h2", "Sprint 60s", "pg-sheet-title"), timerPill, scorePill, closeBtn);

    const body = element("div", null, "pg-sheet-body pg-sprint-body");
    body.append(element("p", "Carregando questões rápidas…", "pg-subpage-status"));
    sheet.append(head, body);
    backdrop.append(sheet);
    doc.body.append(backdrop);

    let tick = null;
    const finishAndClose = () => {
      clearInterval(tick);
      backdrop.remove();
    };
    closeBtn.addEventListener("click", finishAndClose);
    backdrop.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); finishAndClose(); } });

    let cards = [];
    try {
      if (root.PAPIRAGRAM_LOCAL_ONBOARDING && root.mhPapiragramTestBank?.questions) {
        cards = root.mhPapiragramTestBank.questions();
      } else {
        const res = await api.listApprovedCards({ limit: 30 });
        cards = (Array.isArray(res) ? res : []).filter(c => c.card_type === "question");
      }
    } catch (_) {
      cards = [];
    }

    if (!cards.length) {
      body.replaceChildren(element("p", "Não foi possível carregar questões agora.", "pg-subpage-status"));
      return;
    }

    const pool = [...cards].sort((a, b) => {
      const ca = pg.feedEngine?.getQuestionComplexity?.(a) || 2;
      const cb = pg.feedEngine?.getQuestionComplexity?.(b) || 2;
      return ca - cb;
    });

    let left = 60;
    let hits = 0;
    let total = 0;
    let idx = 0;
    let ended = false;

    const endSprint = () => {
      if (ended) return;
      ended = true;
      clearInterval(tick);
      const userId = profile?.user_id || "";
      const key = userId ? SPRINT_PREFIX + "-" + userId : SPRINT_PREFIX;
      let prevBest = 0;
      try { prevBest = Number(root.localStorage?.getItem(key) || 0) || 0; } catch (_) {}
      const isRecord = hits > prevBest;
      if (isRecord) {
        try { root.localStorage?.setItem(key, String(hits)); } catch (_) {}
      }
      pg.celebrations?.playDailyGoalChord?.();
      const summary = element("div", null, "pg-sprint-summary");
      summary.append(
        element("strong", number(hits) + " acertos em 60s", "pg-sprint-big"),
        element("p", number(total) + " respondidas · " + (isRecord ? "Novo recorde pessoal!" : "Recorde: " + number(prevBest) + " acertos"), "pg-sprint-meta")
      );
      const againBtn = element("button", "Jogar outro Sprint", "pg-share-primary-btn");
      againBtn.type = "button";
      againBtn.style.justifyContent = "center";
      againBtn.addEventListener("click", () => { finishAndClose(); runSprint60s(); });
      const doneBtn = element("button", "Voltar para Explorar", "pg-guest-link-btn");
      doneBtn.type = "button";
      doneBtn.addEventListener("click", () => { finishAndClose(); renderExplore(); });
      summary.append(againBtn, doneBtn);
      body.replaceChildren(summary);
    };

    const showNext = () => {
      if (ended) return;
      const card = pool[idx % pool.length];
      idx++;
      const p = card.content_payload || {};
      const discName = (card.discipline_id && study?.node?.(card.discipline_id)?.name) || "Questão rápida";
      const wrap = element("div", null, "pg-sprint-q");
      wrap.append(element("span", discName, "pg-sprint-disc"));
      const stem = element("p", null, "pg-sprint-stem");
      uiKit.appendHighlightedText(stem, p.enunciado || "");
      const opts = element("div", null, p.formato === "certo_errado" ? "ig-options ig-options--bin" : "ig-options");
      for (const opt of (p.alternativas || [])) {
        const btn = element("button", opt.texto, p.formato === "certo_errado" ? "ig-opt ig-opt--bin" : "ig-opt");
        btn.type = "button";
        btn.addEventListener("click", () => {
          if (ended) return;
          total++;
          const ok = opt.id === p.gabarito;
          if (ok) {
            hits++;
            btn.classList.add("ig-opt--right");
            uiKit.playFeedbackSound?.(true);
            uiKit.haptic?.([14]);
          } else {
            btn.classList.add("ig-opt--wrong");
            uiKit.playFeedbackSound?.(false);
            uiKit.haptic?.([28]);
          }
          scorePill.textContent = number(hits) + (hits === 1 ? " acerto" : " acertos");
          setTimeout(showNext, 260);
        });
        opts.append(btn);
      }
      wrap.append(stem, opts);
      body.replaceChildren(wrap);
    };

    tick = setInterval(() => {
      left--;
      timerPill.textContent = number(Math.max(0, left)) + "s";
      if (left <= 10) timerPill.classList.add("is-urgent");
      if (left <= 0) endSprint();
    }, 1000);

    showNext();
  }

  async function renderExplore() {
    if (!exploreView) return;
    const br = bridge();
    const api = br?.getApi?.() || root.mhPapiragramApi;
    const profile = br?.getProfile?.();
    const snap = br?.getSnapshot?.() || pg.analytics?.getSnapshot?.() || null;

    const head = element("div", null, "pg-shell-view-head");
    head.append(
      element("h1", "Explorar", "pg-shell-view-title"),
      element("p", "Busque por assunto, lei ou escolha um modo de treino.", "pg-shell-view-sub")
    );

    const searchBox = element("div", null, "pg-explore-search");
    const searchIco = element("span", null, "pg-explore-search-ico");
    searchIco.append(ICONS.search());
    const input = element("input", null, "pg-explore-search-input");
    input.type = "search";
    input.placeholder = "Buscar assunto, lei ou palavra-chave...";
    input.setAttribute("aria-label", "Buscar assunto, lei ou palavra-chave");
    const clearBtn = element("button", "×", "pg-explore-search-clear");
    clearBtn.type = "button";
    clearBtn.setAttribute("aria-label", "Limpar busca");
    clearBtn.hidden = true;
    searchBox.append(searchIco, input, clearBtn);

    const resultsSlot = element("div", null, "pg-explore-results");
    const gridSlot = element("div", null, "pg-explore-grid");

    const errorPending = Number(snap?.error_notebook?.pending_count ?? snap?.error_notebook?.pending ?? 0);
    const reviewCount = (snap?.disciplines || []).reduce(
      (sum, d) => sum + (d.topics || []).filter(t => t.needs_review).length,
      0
    );
    const userId = profile?.user_id || "";
    let sprintBest = Number(snap?.summary?.sprint_best || 0);
    try {
      const localBest = Number(root.localStorage?.getItem(userId ? SPRINT_PREFIX + "-" + userId : SPRINT_PREFIX) || 0);
      if (localBest > sprintBest) sprintBest = localBest;
    } catch (_) {}

    const savedLabel = savedCountCache != null ? number(savedCountCache) + " salvos" : "Seus favoritos";
    const savedCard = buildExploreShortcut({
      tone: "gold",
      icon: ICONS.bookmark(),
      title: "Caderno de Ouro",
      desc: "Cards favoritados no feed",
      countText: savedLabel,
      onClick: () => {
        navigate("feed");
        br?.openSaved?.();
      }
    });

    const errorsCard = buildExploreShortcut({
      tone: "red",
      icon: ICONS.clipboard(),
      title: "Caderno de Erros",
      desc: "Revisão focada nos seus erros",
      countText: errorPending ? number(errorPending) + " pendentes" : "Em dia",
      onClick: () => {
        if (!profile?.is_pro) {
          br?.openPaywall?.();
          return;
        }
        navigate("feed");
        br?.openErrors?.();
      }
    });

    const sprintCard = buildExploreShortcut({
      tone: "blue",
      icon: ICONS.zap(),
      title: "Sprint 60s",
      desc: "Treino relâmpago cronometrado",
      countText: sprintBest > 0 ? "Recorde: " + number(sprintBest) : "Desafio 60s",
      onClick: () => runSprint60s()
    });

    const reviewCard = buildExploreShortcut({
      tone: "green",
      icon: ICONS.sparkles(),
      title: "Revisão Espaçada",
      desc: "Assuntos prontos para revisar",
      countText: reviewCount > 0 ? number(reviewCount) + " tópicos" : "Tudo em dia",
      onClick: () => {
        const url = buildTabUrl("progresso", root.location?.href) + (reviewCount > 0 ? "&filter=review" : "");
        root.location.assign(url.replace("progresso.html&", "progresso.html?"));
      }
    });

    gridSlot.append(savedCard, errorsCard, sprintCard, reviewCard);

    if (savedCountCache == null && api?.listSavedCards && profile?.user_id) {
      api.listSavedCards({ limit: 50 }).then(rows => {
        if (!Array.isArray(rows)) return;
        savedCountCache = rows.length;
        const badge = savedCard.querySelector(".pg-explore-card-badge");
        if (badge) badge.textContent = number(savedCountCache) + (savedCountCache === 1 ? " salvo" : " salvos");
      }).catch(() => {});
    }

    const renderResults = async raw => {
      const clean = raw.trim();
      clearBtn.hidden = !clean;
      resultsSlot.replaceChildren();
      gridSlot.hidden = Boolean(clean);
      if (!clean) return;

      if (!catalogCache && br?.ensureCatalog) {
        catalogCache = await br.ensureCatalog().catch(() => null);
      }
      const q = normSearch(clean);
      const topics = (catalogCache?.leafTopics || []).filter(t => {
        const dName = catalogCache.nodeMap?.get(t.discipline_id)?.name || "";
        return normSearch(t.displayTitle || t.name).includes(q) || normSearch(dName).includes(q);
      }).slice(0, 12);

      if (topics.length) {
        const secTitle = element("h2", "Assuntos (" + number(topics.length) + ")", "pg-explore-sec-title");
        const list = element("div", null, "pg-explore-result-list");
        for (const t of topics) {
          const btn = element("button", null, "pg-explore-result-row");
          btn.type = "button";
          const dName = catalogCache.nodeMap?.get(t.discipline_id)?.name || "";
          const copy = element("span", null, "pg-explore-result-copy");
          copy.append(
            element("strong", t.displayTitle || t.name || "Assunto"),
            element("small", dName || "Papiragram")
          );
          btn.append(copy, ICONS.chevronRight ? ICONS.chevronRight() : doc.createTextNode("›"));
          btn.addEventListener("click", () => {
            navigate("feed");
            br?.openFocusNode?.(t.id, t.displayTitle || t.name);
          });
          list.append(btn);
        }
        resultsSlot.append(secTitle, list);
      }

      if (clean.length >= 2 && api?.searchFocusCards) {
        const loadingEl = element("p", "Buscando cards e leis…", "pg-subpage-status");
        resultsSlot.append(loadingEl);
        try {
          const res = await api.searchFocusCards({ query: clean, limit: 15 });
          loadingEl.remove();
          const cards = res?.success && Array.isArray(res.cards) ? res.cards : [];
          if (cards.length) {
            const cTitle = element("h2", "Leis e enunciados (" + number(cards.length) + ")", "pg-explore-sec-title");
            const cList = element("div", null, "pg-explore-result-list");
            for (const card of cards.slice(0, 10)) {
              const row = element("button", null, "pg-explore-result-row");
              row.type = "button";
              const p = card.content_payload || {};
              const txt = String(p.enunciado || p.titulo || p.texto || p.pergunta || "").replace(/\*\*/g, "").trim();
              const dName = catalogCache?.nodeMap?.get(card.discipline_id)?.name || "Papiragram";
              const copy = element("span", null, "pg-explore-result-copy");
              copy.append(
                element("strong", txt.slice(0, 96) + (txt.length > 96 ? "…" : "")),
                element("small", dName)
              );
              row.append(copy, ICONS.chevronRight ? ICONS.chevronRight() : doc.createTextNode("›"));
              row.addEventListener("click", () => {
                navigate("feed");
                br?.openFocusQuery?.(clean, { priorityCardId: card.id, prefetchedCards: cards });
              });
              cList.append(row);
            }
            resultsSlot.append(cTitle, cList);
          } else if (!topics.length) {
            resultsSlot.append(element("p", "Nada encontrado para \"" + clean + "\".", "pg-subpage-status"));
          }
        } catch (_) {
          loadingEl.remove();
        }
      } else if (!topics.length) {
        resultsSlot.append(element("p", "Nenhum assunto encontrado para \"" + clean + "\".", "pg-subpage-status"));
      }
    };

    input.addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => renderResults(input.value), 250);
    });
    clearBtn.addEventListener("click", () => {
      input.value = "";
      renderResults("");
      input.focus();
    });

    exploreView.replaceChildren(head, searchBox, resultsSlot, gridSlot);
  }

  function buildToggleRow({ title, desc, checked, onChange }) {
    const row = element("label", null, "pg-setting-row");
    const copy = element("span", null, "pg-setting-copy");
    copy.append(element("strong", title), element("small", desc));
    const input = element("input", null, "pg-share-switch-input");
    input.type = "checkbox";
    input.checked = Boolean(checked);
    const track = element("span", null, "pg-share-switch-track");
    input.addEventListener("change", () => onChange(input.checked));
    row.append(copy, input, track);
    return row;
  }

  function buildActionRow({ title, desc, badgeText = "", danger = false, onClick }) {
    const btn = element("button", null, "pg-setting-row is-btn" + (danger ? " is-danger" : ""));
    btn.type = "button";
    const copy = element("span", null, "pg-setting-copy");
    copy.append(element("strong", title));
    if (desc) copy.append(element("small", desc));
    const right = element("span", null, "pg-setting-right");
    if (badgeText) right.append(element("span", badgeText, "pg-setting-badge"));
    if (ICONS.chevronRight) right.append(ICONS.chevronRight());
    btn.append(copy, right);
    btn.addEventListener("click", () => onClick(btn));
    return btn;
  }

  function renderProfile() {
    if (!profileView) return;
    const br = bridge();
    const profile = br?.getProfile?.();
    const totalXp = Number(profile?.total_xp || 0);
    const lvlInfo = pg.levelFromXp ? pg.levelFromXp(totalXp) : { level: 1, xp: totalXp, pct: 0, remaining: 150, phase: "Fase de Entrada" };
    const streak = br?.getStreakCount?.() || Number(profile?.streak_count || 0);

    let sessionEmail = "";
    try {
      const rawSess = root.localStorage?.getItem("mh-sync-session");
      sessionEmail = rawSess ? (JSON.parse(rawSess)?.email || "") : "";
    } catch (_) {}

    const displayName = profile?.display_name || (sessionEmail ? sessionEmail.split("@")[0] : "Concurseiro");
    const initials = userInitials(displayName, sessionEmail);

    const hero = element("section", null, "pg-profile-hero");
    const heroTop = element("div", null, "pg-profile-hero-top");
    const av = element("span", initials, "pg-profile-avatar");
    const idMeta = element("div", null, "pg-profile-id");
    idMeta.append(
      element("strong", displayName, "pg-profile-name"),
      element("span", sessionEmail || (root.PAPIRAGRAM_LOCAL_ONBOARDING ? "Modo de teste local" : "Visitante"), "pg-profile-email")
    );
    const planTag = element("span", profile?.is_pro ? "PRO" : "Gratuito", "pg-profile-plan" + (profile?.is_pro ? " is-pro" : ""));
    heroTop.append(av, idMeta, planTag);

    const xpMeta = element("div", null, "pg-profile-xp-meta");
    xpMeta.append(
      element("strong", "Nível " + number(lvlInfo.level) + " · " + number(totalXp) + " XP"),
      element("span", "🔥 " + number(streak) + (streak === 1 ? " dia" : " dias"))
    );
    const xpTrack = element("div", null, "pg-profile-xp-track");
    const xpFill = element("span", null, "pg-profile-xp-fill");
    xpFill.style.width = (lvlInfo.pct === 0 ? 0 : Math.max(6, lvlInfo.pct)) + "%";
    xpTrack.append(xpFill);
    const xpSub = element("span", "Faltam " + number(lvlInfo.remaining) + " XP para o Nível " + number(lvlInfo.level + 1), "pg-profile-xp-sub");

    const quickRow = element("div", null, "pg-profile-quick-row");
    const gamBtn = element("button", "XP, Ofensivas e Conquistas", "pg-profile-quick-btn");
    gamBtn.type = "button";
    gamBtn.addEventListener("click", () => br?.openGamification?.("xp", gamBtn));
    const progBtn = element("button", "Progresso por Assunto", "pg-profile-quick-btn");
    progBtn.type = "button";
    progBtn.addEventListener("click", () => navigate("progresso"));
    quickRow.append(gamBtn, progBtn);

    hero.append(heroTop, xpMeta, xpTrack, xpSub, quickRow);

    const secTitle = element("h2", "Configurações", "pg-shell-sec-title");
    const list = element("div", null, "pg-settings-list");

    const activeCycle = pg.cycle?.getIds?.(profile?.user_id);
    const cycleBadge = Array.isArray(activeCycle) ? number(activeCycle.length) + " matérias" : "Automático";
    list.append(buildActionRow({
      title: "Meu Ciclo / Edital",
      desc: "Escolha as matérias que aparecem no seu feed",
      badgeText: cycleBadge,
      onClick: () => br?.openCycle?.()
    }));

    list.append(buildToggleRow({
      title: "Aparência escura",
      desc: "Alternar entre tema claro e escuro",
      checked: readThemePreference() === "dark",
      onChange: isDark => {
        writeThemePreference(isDark ? "dark" : "light");
        br?.onProfileChange?.();
      }
    }));

    list.append(buildToggleRow({
      title: "Sons e Vibração",
      desc: "Efeitos sonoros e resposta tátil ao responder",
      checked: readSoundPreference(),
      onChange: enabled => writeSoundPreference(enabled)
    }));

    if (profile && !profile.is_pro) {
      list.append(buildActionRow({
        title: "Assinar Papiragram Pro",
        desc: "Desbloqueie filtros, Caderno de Erros e revisões ilimitadas",
        badgeText: "Liberar",
        onClick: () => br?.openPaywall?.()
      }));
    }

    if (sessionEmail) {
      list.append(buildActionRow({
        title: "Redefinir senha",
        desc: "Enviar link de redefinição para " + sessionEmail,
        onClick: () => pg.auth?.openAuthModal?.({ initialTab: "recover", closable: true })
      }));

      confirmSignOut = false;
      list.append(buildActionRow({
        title: "Sair da conta",
        desc: "Encerrar sessão neste aparelho",
        danger: true,
        onClick: btn => {
          const titleEl = btn.querySelector("strong");
          if (!confirmSignOut) {
            confirmSignOut = true;
            if (titleEl) titleEl.textContent = "Toque novamente para sair";
            return;
          }
          root.mhSync?.signOut?.();
          root.location.reload();
        }
      }));
    } else if (!root.PAPIRAGRAM_LOCAL_ONBOARDING) {
      list.append(buildActionRow({
        title: "Entrar ou criar conta",
        desc: "Salve seu progresso e sincronize em qualquer celular",
        badgeText: "Entrar",
        onClick: () => pg.auth?.openAuthModal?.({ initialTab: "login", closable: true })
      }));
    }

    profileView.replaceChildren(hero, secTitle, list);
  }

  function ensureShellViews() {
    if (isProgressoPage || viewsHost) return;
    const stage = doc.getElementById("pg-official-stage");
    if (!stage || !officialFrame) return;

    viewsHost = element("div", null, "pg-shell-views");
    viewsHost.hidden = true;
    exploreView = element("section", null, "pg-shell-view pg-explore-view");
    exploreView.setAttribute("aria-label", "Explorar assuntos e modos de treino");
    exploreView.hidden = true;
    profileView = element("section", null, "pg-shell-view pg-profile-view");
    profileView.setAttribute("aria-label", "Perfil e configurações");
    profileView.hidden = true;

    viewsHost.append(exploreView, profileView);
    officialFrame.insertBefore(viewsHost, stage.nextSibling);
  }

  function ensureDock() {
    if (dockEl) return dockEl;
    dockEl = element("nav", null, "pg-dock");
    dockEl.setAttribute("aria-label", "Navegação principal");

    const routes = [
      { id: "feed", label: "Feed", icon: filled => ICONS.home(filled) },
      { id: "progresso", label: "Progresso", icon: filled => ICONS.chart(filled) },
      { id: "explorar", label: "Explorar", icon: () => ICONS.search() },
      { id: "perfil", label: "Perfil", icon: filled => ICONS.user(filled) }
    ];

    for (const r of routes) {
      const btn = element("button", null, "pg-dock-item");
      btn.type = "button";
      btn.dataset.dockTab = r.id;
      btn.setAttribute("aria-label", r.label);
      const pill = element("span", null, "pg-dock-pill");
      const ico = element("span", null, "pg-dock-ico");
      ico.append(r.icon(false));
      pill.append(ico);
      btn.append(pill, element("span", r.label, "pg-dock-lbl"));
      btn.addEventListener("click", () => navigate(r.id));
      dockEl.append(btn);
    }

    doc.body.append(dockEl);
    return dockEl;
  }

  function syncDockActive() {
    if (!dockEl) return;
    const br = bridge();
    const profile = br?.getProfile?.();
    let email = "";
    try {
      const raw = root.localStorage?.getItem("mh-sync-session");
      email = raw ? (JSON.parse(raw)?.email || "") : "";
    } catch (_) {}

    dockEl.querySelectorAll(".pg-dock-item").forEach(btn => {
      const id = btn.dataset.dockTab;
      const isActive = id === activeTab;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-current", isActive ? "page" : "false");
      const ico = btn.querySelector(".pg-dock-ico");
      if (!ico) return;
      if (id === "feed") ico.replaceChildren(ICONS.home(isActive));
      else if (id === "progresso") ico.replaceChildren(ICONS.chart(isActive));
      else if (id === "explorar") ico.replaceChildren(ICONS.search());
      else if (id === "perfil") {
        if (profile || email) {
          const av = element("span", userInitials(profile?.display_name, email), "pg-dock-av" + (isActive ? " is-active" : ""));
          ico.replaceChildren(av);
        } else {
          ico.replaceChildren(ICONS.user(isActive));
        }
      }
    });
  }

  function syncViews() {
    const hidden = isShellHidden();
    if (dockEl) dockEl.hidden = hidden;
    if (isProgressoPage) {
      syncDockActive();
      return;
    }

    ensureShellViews();
    const stage = doc.getElementById("pg-official-stage");
    const stories = doc.getElementById("pg-official-stories");
    const controls = doc.getElementById("pg-official-controls");
    const onbProg = doc.getElementById("pg-onboarding-progress");

    const showExplore = !hidden && activeTab === "explorar";
    const showProfile = !hidden && activeTab === "perfil";
    const showOverlay = showExplore || showProfile;

    if (viewsHost) viewsHost.hidden = !showOverlay;
    if (exploreView) exploreView.hidden = !showExplore;
    if (profileView) profileView.hidden = !showProfile;

    if (stage) stage.hidden = showOverlay;
    if (controls) controls.hidden = showOverlay;
    if (stories && showOverlay) stories.hidden = true;
    else if (stories && !showOverlay && activeTab === "feed") {
      // renderStories controla hidden quando no feed
    }
    if (onbProg && showOverlay) onbProg.hidden = true;

    if (showExplore) renderExplore();
    if (showProfile) renderProfile();
    syncDockActive();
  }

  function navigate(tab) {
    const nextTab = VALID_TABS.includes(tab) ? tab : "feed";
    if (nextTab === "progresso") {
      if (!isProgressoPage) {
        root.location.assign(buildTabUrl("progresso", root.location?.href));
      }
      return;
    }
    if (isProgressoPage) {
      root.location.assign(buildTabUrl(nextTab, root.location?.href));
      return;
    }
    activeTab = nextTab;
    try {
      const nextUrl = buildTabUrl(nextTab, root.location?.href);
      root.history.replaceState(null, "", nextUrl);
    } catch (_) {}
    syncViews();
    if (nextTab === "feed") {
      const st = bridge()?.getState?.();
      const stories = doc.getElementById("pg-official-stories");
      if (stories && st && !st.onboarding && !st.focus && st.feedSource === "for_you" && bridge()?.getProfile?.()) {
        stories.hidden = false;
      }
    }
  }

  function sync() {
    ensureDock();
    if (!isProgressoPage) ensureShellViews();
    syncViews();
  }

  ensureDock();
  if (!isProgressoPage) ensureShellViews();
  sync();

  doc.addEventListener("papiragram:profile-ready", sync);
  doc.addEventListener("mh-auth-changed", sync);
  root.addEventListener("papiragram:analytics-updated", () => {
    if (activeTab === "explorar") renderExplore();
    if (activeTab === "perfil") renderProfile();
  });

  pg.shell = Object.freeze({
    ...shellExports,
    navigate,
    sync,
    runSprint60s,
    getActiveTab: () => activeTab
  });

  if (typeof module === "object" && module.exports) {
    module.exports = pg.shell;
  }
})(typeof window !== "undefined" ? window : globalThis);
