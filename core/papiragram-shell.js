(function (root) {
  "use strict";

  const THEME_KEY = "mh-estudos-theme";
  const SOUND_KEY = "mh-estudos-papiragram-sound-v1";
  const SPRINT_PREFIX = "mh-estudos-papiragram-sprint-best-v1";
  const EXAM_STORAGE_PREFIX = "mh-estudos-papiragram-mock-exam-v1";
  const VALID_TABS = Object.freeze(["explorar", "simulado", "feed", "progresso", "perfil"]);
  const DOCK_ROUTES = VALID_TABS;

  function resolveTabFromUrl(search = "", pathname = "") {
    if (/progresso\.html$/i.test(String(pathname || ""))) return "progresso";
    try {
      const params = new URLSearchParams(String(search || ""));
      const tab = params.get("tab");
      if (tab && VALID_TABS.includes(tab)) return tab;
      if (params.get("modo") === "simulado") return "simulado";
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
    if (cleanTab === "explorar" || cleanTab === "simulado" || cleanTab === "perfil") {
      target.searchParams.set("tab", cleanTab);
    }
    return target.pathname + target.search;
  }

  function shouldHideShell({ isGuestChallenge = false, isAuth = false, isSettingUp = false } = {}) {
    return Boolean(isGuestChallenge || isAuth || isSettingUp);
  }

  function readActiveMockExamSummary(storage = root.localStorage, userId = "") {
    if (!storage?.getItem) return null;
    try {
      const key = userId ? EXAM_STORAGE_PREFIX + ":" + userId : EXAM_STORAGE_PREFIX;
      const raw = storage.getItem(key) ?? (userId ? storage.getItem(EXAM_STORAGE_PREFIX) : null);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const questions = parsed?.exam?.questions;
      if (!parsed?.exam?.id || !Array.isArray(questions) || !questions.length) return null;
      const answered = Array.isArray(parsed.answers)
        ? parsed.answers.filter(entry => Array.isArray(entry) && entry[1] && entry[1].option_id !== null).length
        : 0;
      return {
        id: parsed.exam.id,
        total: questions.length,
        answered,
        savedAt: parsed.savedAt || null
      };
    } catch (_) {
      return null;
    }
  }

  function shouldHideDock({ isHidden = false, isExamActive = false, hasAnswerModal = false } = {}) {
    return Boolean(isHidden || isExamActive || hasAnswerModal);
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

  const SIMULADO_TABS = Object.freeze(["simulado", "invicta"]);
  const SIMULADO_BANCAS = Object.freeze(["", "Papiragram", "CEBRASPE", "FGV", "FCC"]);

  function normalizeSimuladoTab(tab) {
    return tab === "invicta" ? "invicta" : "simulado";
  }

  function buildSimuladoSheetData({
    savedExam = null,
    records = null,
    disciplines = [],
    selectedDisciplineId = "",
    selectedBanca = ""
  } = {}) {
    const cleanDiscs = (Array.isArray(disciplines) ? disciplines : [])
      .map(d => ({
        id: String(d?.id || d?.discipline_id || "").trim(),
        name: String(d?.name || d?.discipline_name || "Matéria").trim()
      }))
      .filter(d => d.id);
    const discId = cleanDiscs.some(d => d.id === selectedDisciplineId) ? String(selectedDisciplineId) : "";
    const recMap = records && typeof records === "object" ? records : {};
    const generalBest = Math.max(0, Number(recMap.general_best || 0));
    const byDisc = recMap.by_discipline && typeof recMap.by_discipline === "object" ? recMap.by_discipline : {};
    const disciplineBest = discId ? Math.max(0, Number(byDisc[discId]?.best_streak || 0)) : 0;
    const selectedDiscObj = discId ? cleanDiscs.find(d => d.id === discId) : null;
    return {
      hasSavedExam: Boolean(savedExam),
      savedLabel: savedExam ? `${Number(savedExam.answered || 0)} de ${Number(savedExam.total || 0)} respondidas` : "",
      generalBest,
      disciplineBest,
      activeBest: discId ? disciplineBest : generalBest,
      scopeLabel: selectedDiscObj ? selectedDiscObj.name : "Todas as matérias",
      disciplines: cleanDiscs,
      selectedDisciplineId: discId,
      selectedBanca: SIMULADO_BANCAS.includes(selectedBanca) ? selectedBanca : ""
    };
  }

  const shellExports = {
    VALID_TABS,
    DOCK_ROUTES,
    SIMULADO_TABS,
    EXAM_STORAGE_PREFIX,
    resolveTabFromUrl,
    buildTabUrl,
    shouldHideShell,
    shouldHideDock,
    readActiveMockExamSummary,
    normalizeSimuladoTab,
    buildSimuladoSheetData,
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
  let studioAccess;

  const bridge = () => pg.__shellBridge || null;
  let accountPhoto;

  function photoAccount() {
    const userId = !root.PAPIRAGRAM_LOCAL_ONBOARDING && root.mhSync?.getSessionUserId?.();
    if (!userId) return (accountPhoto = null);
    if (accountPhoto?.userId !== userId) {
      accountPhoto = { userId, key: "mh-estudos-papiragram-foto:" + userId, loaded: false, saving: false, revision: 0 };
    }
    return accountPhoto;
  }

  function readLocalPhoto(key) {
    try {
      const value = key && root.localStorage.getItem(key);
      return /^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(value || "") && value.length <= 150000 ? value : "";
    } catch (_) { return ""; }
  }

  function readPhoto(account) {
    return account?.loaded ? account.photo : readLocalPhoto(account?.key);
  }

  function applyAccountPhoto(account, photo) {
    if (photoAccount() !== account) return;
    account.photo = photo || "";
    account.loaded = true;
    try { root.localStorage.removeItem(account.key); } catch (_) {}
    syncDockActive();
    if (activeTab === "perfil") renderProfile();
  }

  function refreshAccountPhoto(force = false) {
    const account = photoAccount();
    const api = pg.api;
    if (!account || !api?.getProfilePhoto || account.loading || account.saving || (account.loaded && !force)) return;
    const { revision } = account;
    account.loading = (async () => {
      let row = await api.getProfilePhoto(account.userId);
      const local = readLocalPhoto(account.key);
      if (!row && local && photoAccount() === account && account.revision === revision) {
        await api.saveProfilePhoto(account.userId, local, { importLocal: true });
        row = await api.getProfilePhoto(account.userId);
      }
      if (account.revision === revision) applyAccountPhoto(account, row?.photo);
    })().catch(() => {}).finally(() => { account.loading = null; });
  }

  async function saveAccountPhoto(account, photo) {
    if (photoAccount() !== account || account.saving) return;
    account.saving = true;
    account.revision++;
    try {
      await pg.api.saveProfilePhoto(account.userId, photo);
      applyAccountPhoto(account, photo);
    } finally { account.saving = false; }
  }

  function profileAvatar(tag, initials, className, photo) {
    const avatar = element(tag, initials, className);
    if (photo) {
      const image = doc.createElement("img");
      image.alt = "";
      image.addEventListener("error", () => { avatar.textContent = initials; }, { once: true });
      image.src = photo;
      avatar.replaceChildren(image);
    }
    return avatar;
  }

  async function cropPhoto(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 12 * 1024 * 1024) {
      throw Error("Escolha uma foto JPG, PNG ou WebP de até 12 MB.");
    }
    const url = root.URL.createObjectURL(file);
    try {
      const image = new root.Image();
      const loaded = new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(Error("Não deu para abrir essa foto."));
      });
      image.src = url;
      await loaded;
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      if (!side) throw Error("A foto está vazia.");
      const canvas = doc.createElement("canvas");
      canvas.width = canvas.height = Math.min(256, side);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/jpeg", 0.86);
    } finally { root.URL.revokeObjectURL(url); }
  }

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

  function makeNativeHeader(title, rightNode = null) {
    const header = element("header", null, "pg-native-header");
    const leftSlot = element("div", null, "pg-native-header-slot");
    leftSlot.setAttribute("aria-hidden", "true");
    const h1 = element("h1", title, "pg-native-header-title");
    const rightSlot = element("div", null, "pg-native-header-slot");
    if (rightNode) rightSlot.append(rightNode);
    header.append(leftSlot, h1, rightSlot);
    return header;
  }

  function buildNativeRow({ icon = null, title, desc = "", countText = "", badgeText = "", danger = false, rightControl = null, onClick = null, href = "" }) {
    const row = element(href ? "a" : onClick ? "button" : "div", null, "pg-native-row" + (danger ? " is-danger" : ""));
    if (href) row.href = href;
    if (onClick) row.type = "button";
    if (icon) {
      const icoWrap = element("span", null, "pg-native-row-ico");
      icoWrap.setAttribute("aria-hidden", "true");
      icoWrap.append(icon);
      row.append(icoWrap);
    }
    const copy = element("span", null, "pg-native-row-copy");
    copy.append(element("strong", title));
    if (desc) copy.append(element("small", desc));
    row.append(copy);

    const right = element("span", null, "pg-native-row-right");
    if (countText) right.append(element("span", countText, "pg-native-row-val"));
    if (badgeText) right.append(element("span", badgeText, "pg-native-row-badge"));
    if (rightControl) right.append(rightControl);
    else if ((onClick || href) && ICONS.chevronRight) {
      const chev = element("span", null, "pg-native-row-chev");
      chev.setAttribute("aria-hidden", "true");
      chev.append(ICONS.chevronRight());
      right.append(chev);
    }
    if (right.childNodes.length) row.append(right);
    if (onClick) row.addEventListener("click", () => onClick(row));
    return row;
  }

  function buildNativeToggleRow({ icon = null, title, desc = "", checked, onChange }) {
    const row = element("label", null, "pg-native-row");
    if (icon) {
      const icoWrap = element("span", null, "pg-native-row-ico");
      icoWrap.setAttribute("aria-hidden", "true");
      icoWrap.append(icon);
      row.append(icoWrap);
    }
    const copy = element("span", null, "pg-native-row-copy");
    copy.append(element("strong", title));
    if (desc) copy.append(element("small", desc));
    const sw = element("span", null, "pg-native-switch");
    const input = element("input", null, "pg-native-switch-input");
    input.type = "checkbox";
    input.checked = Boolean(checked);
    const track = element("span", null, "pg-native-switch-track");
    input.addEventListener("change", () => onChange(input.checked));
    sw.append(input, track);
    row.append(copy, sw);
    return row;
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
    const snap = pg.analytics?.getSnapshot?.() || null;

    const header = makeNativeHeader("Explorar");

    const searchBox = element("div", null, "pg-native-search");
    const searchIco = element("span", null, "pg-native-search-ico");
    searchIco.append(ICONS.search());
    const input = element("input", null, "pg-native-search-input");
    input.type = "search";
    input.placeholder = "Buscar assunto, lei ou palavra-chave...";
    input.setAttribute("aria-label", "Buscar assunto, lei ou palavra-chave");
    const clearBtn = element("button", "×", "pg-native-search-clear");
    clearBtn.type = "button";
    clearBtn.setAttribute("aria-label", "Limpar busca");
    clearBtn.hidden = true;
    searchBox.append(searchIco, input, clearBtn);

    const resultsSlot = element("div", null, "pg-native-results-list");
    const modesWrap = element("div");
    const divider = element("div", null, "pg-section-divider");
    divider.setAttribute("aria-hidden", "true");
    const secHead = element("div", null, "pg-section-head");
    secHead.append(element("h2", "Modos de treino"));
    const gridSlot = element("div", null, "pg-native-results-list");

    const errorPending = Number(snap?.retention?.error_notebook?.pending_count ?? 0);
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

    const savedCount = profile?.access?.saved_count ?? savedCountCache;
    const savedLabel = savedCount != null ? number(savedCount) + (savedCount === 1 ? " salvo" : " salvos") : "Seus favoritos";
    const savedRow = buildNativeRow({
      icon: ICONS.bookmark(),
      title: "Caderno de Ouro (Salvos)",
      desc: "Cards favoritados no feed",
      countText: savedLabel,
      onClick: () => {
        if (br?.openSavedLibrary) return br.openSavedLibrary();
        navigate("feed");
        br?.openSaved?.();
      }
    });

    const errorsRow = buildNativeRow({
      icon: ICONS.clipboard(),
      title: "Caderno de Erros",
      desc: "Revisão focada nos seus erros",
      countText: errorPending ? number(errorPending) + " pendentes" : "Em dia",
      onClick: () => {
        if (!profile?.is_pro) {
          br?.openPaywall?.("virada_de_chave");
          return;
        }
        navigate("feed");
        br?.openErrors?.();
      }
    });

    const sprintRow = buildNativeRow({
      icon: ICONS.zap(),
      title: "Sprint 60s",
      desc: "Treino relâmpago cronometrado",
      countText: sprintBest > 0 ? "Recorde: " + number(sprintBest) : "60s",
      onClick: () => runSprint60s()
    });

    const reviewRow = buildNativeRow({
      icon: ICONS.sparkles(),
      title: "Revisão Espaçada",
      desc: "Assuntos prontos para revisar",
      countText: reviewCount > 0 ? number(reviewCount) + " tópicos" : "Em dia",
      onClick: () => {
        const url = buildTabUrl("progresso", root.location?.href) + (reviewCount > 0 ? "&filter=review" : "");
        root.location.assign(url.replace("progresso.html&", "progresso.html?"));
      }
    });

    gridSlot.append(savedRow, errorsRow, sprintRow, reviewRow);
    if (profile?.is_pro || profile?.access?.freemium) gridSlot.append(buildNativeRow({
      icon: ICONS.sparkles(),
      title: "Revisões Rápidas",
      desc: "Resumos e carrosséis para revisar em poucos minutos",
      onClick: () => { navigate("feed"); br?.openQuickReview?.(); }
    }));
    modesWrap.append(divider, secHead, gridSlot);

    if (savedCount == null && api?.listSavedCards && profile?.user_id) {
      api.listSavedCards({ limit: 50 }).then(rows => {
        if (!Array.isArray(rows)) return;
        savedCountCache = rows.length;
        const val = savedRow.querySelector(".pg-native-row-val");
        if (val) val.textContent = number(savedCountCache) + (savedCountCache === 1 ? " salvo" : " salvos");
      }).catch(() => {});
    }

    const renderResults = async raw => {
      const clean = raw.trim();
      clearBtn.hidden = !clean;
      resultsSlot.replaceChildren();
      modesWrap.hidden = Boolean(clean);
      if (!clean) return;
      if (profile?.access?.freemium && !profile.is_pro) {
        resultsSlot.append(buildNativeRow({
          icon: ICONS.search(),
          title: "Buscar por assunto no Pro",
          onClick: () => br?.openPaywall?.("filter")
        }));
        return;
      }

      if (!catalogCache && br?.ensureCatalog) {
        catalogCache = await br.ensureCatalog().catch(() => null);
      }
      const q = normSearch(clean);
      const topics = (catalogCache?.leafTopics || []).filter(t => {
        const dName = catalogCache.nodeMap?.get(t.discipline_id)?.name || "";
        return normSearch(t.displayTitle || t.name).includes(q) || normSearch(dName).includes(q);
      }).slice(0, 12);

      if (topics.length) {
        const secHeadRes = element("div", null, "pg-section-head");
        secHeadRes.append(element("h2", "Assuntos"), element("span", number(topics.length), "pg-section-sub"));
        const list = element("div", null, "pg-native-results-list");
        for (const t of topics) {
          const dName = catalogCache.nodeMap?.get(t.discipline_id)?.name || "";
          list.append(buildNativeRow({
            icon: ICONS.search(),
            title: t.displayTitle || t.name || "Assunto",
            desc: dName || pg.brand.BRAND_NAME,
            onClick: () => {
              navigate("feed");
              br?.openFocusNode?.(t.id, t.displayTitle || t.name);
            }
          }));
        }
        resultsSlot.append(secHeadRes, list);
      }

      if (clean.length >= 2 && api?.searchFocusCards) {
        const loadingEl = element("p", "Buscando cards e leis…", "pg-subpage-status");
        resultsSlot.append(loadingEl);
        try {
          const res = await api.searchFocusCards({ query: clean, limit: 15 });
          loadingEl.remove();
          const cards = res?.success && Array.isArray(res.cards) ? res.cards : [];
          if (cards.length) {
            const cHead = element("div", null, "pg-section-head");
            cHead.append(element("h2", "Leis e enunciados"), element("span", number(cards.length), "pg-section-sub"));
            const cList = element("div", null, "pg-native-results-list");
            for (const card of cards.slice(0, 10)) {
              const p = card.content_payload || {};
              const txt = String(p.enunciado || p.titulo || p.texto || p.pergunta || "").replace(/\*\*/g, "").trim();
              const dName = catalogCache?.nodeMap?.get(card.discipline_id)?.name || pg.brand.BRAND_NAME;
              cList.append(buildNativeRow({
                icon: ICONS.clipboard(),
                title: txt.slice(0, 96) + (txt.length > 96 ? "…" : ""),
                desc: dName,
                onClick: () => {
                  navigate("feed");
                  br?.openFocusQuery?.(clean, { priorityCardId: card.id, prefetchedCards: cards });
                }
              }));
            }
            resultsSlot.append(cHead, cList);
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

    exploreView.replaceChildren(header, searchBox, resultsSlot, modesWrap);
  }

  function renderProfile() {
    if (!profileView) return;
    const br = bridge();
    const profile = br?.getProfile?.();
    const totalXp = Number(profile?.total_xp || 0);
    const lvlInfo = pg.levelFromXp ? pg.levelFromXp(totalXp) : { level: 1, xp: totalXp, pct: 0, remaining: 150, phase: "Fase de Entrada" };
    const streak = br?.getStreakCount?.() || Number(profile?.streak_count || 0);

    const hasSession = !root.PAPIRAGRAM_LOCAL_ONBOARDING && Boolean(root.mhSync?.getSessionUserId?.());
    let sessionEmail = "";
    try {
      const rawSess = root.localStorage?.getItem("mh-sync-session");
      sessionEmail = rawSess ? (JSON.parse(rawSess)?.email || "") : "";
    } catch (_) {}

    const displayName = profile?.display_name || (sessionEmail ? sessionEmail.split("@")[0] : "Concurseiro");
    const initials = userInitials(displayName, sessionEmail);

    const header = makeNativeHeader("Perfil");

    const identity = element("section", null, "pg-profile-flat-head");
    const idRow = element("div", null, "pg-profile-id-row");
    const photoState = photoAccount();
    const photo = readPhoto(photoState);
    const av = profileAvatar(photoState ? "button" : "span", initials, "pg-profile-avatar-lg", photo);
    const idMeta = element("div", null, "pg-profile-id-meta");
    const nameRow = element("div", null, "pg-profile-name-row");
    nameRow.append(element("strong", displayName, "pg-profile-name-txt"));
    if (profile?.is_pro) {
      nameRow.append(element("span", "PRO", "pg-profile-pro-tag"));
    }
    idMeta.append(
      nameRow,
      element("span", sessionEmail || (hasSession ? "Conta conectada" : root.PAPIRAGRAM_LOCAL_ONBOARDING ? "Modo de teste local" : "Visitante"), "pg-profile-email-txt")
    );
    idRow.append(av, idMeta);
    if (photoState) {
      av.type = "button";
      av.title = "Alterar foto de perfil";
      av.setAttribute("aria-label", av.title);
      const fileInput = doc.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "image/jpeg,image/png,image/webp";
      fileInput.hidden = true;
      const photoStatus = element("p", "", "pg-profile-email-txt");
      photoStatus.setAttribute("role", "status");
      photoStatus.hidden = true;
      const report = text => { photoStatus.hidden = false; photoStatus.textContent = text; };
      const open = () => fileInput.click();
      av.addEventListener("click", open);
      const edit = element("button", "Alterar foto", "mh-btn mh-btn--quiet mh-btn--sm");
      edit.type = "button";
      edit.addEventListener("click", open);
      const actions = element("div");
      actions.append(edit);
      fileInput.addEventListener("change", async () => {
        const file = fileInput.files[0];
        fileInput.value = "";
        if (!file) return;
        report("Preparando sua foto…");
        try {
          const jpeg = await cropPhoto(file);
          report("Salvando na sua conta…");
          await saveAccountPhoto(photoState, jpeg);
        } catch (error) { report(error.message || "Não deu para salvar a foto."); }
      });
      if (photo) {
        const remove = element("button", "Remover foto", "mh-btn mh-btn--quiet mh-btn--sm");
        remove.type = "button";
        remove.addEventListener("click", async () => {
          report("Removendo foto…");
          try { await saveAccountPhoto(photoState, null); }
          catch (_) { report("Não deu para remover a foto da conta. Tente de novo."); }
        });
        actions.append(remove);
      }
      idRow.append(actions, fileInput, photoStatus);
    }

    const statsGrid = element("div", null, "pg-profile-stats");
    const stat1 = element("div", null, "pg-profile-stat");
    stat1.append(element("strong", "Nv. " + number(lvlInfo.level)), element("span", "Nível"));
    const stat2 = element("div", null, "pg-profile-stat");
    stat2.append(element("strong", number(totalXp)), element("span", "XP total"));
    const stat3 = element("div", null, "pg-profile-stat");
    stat3.append(
      element("strong", number(streak) + (streak === 1 ? " dia" : " dias")),
      element("span", "Ofensiva")
    );
    statsGrid.append(stat1, stat2, stat3);

    const xpWrap = element("div", null, "pg-profile-xp-wrap");
    const xpLegend = element("div", null, "pg-profile-xp-legend");
    xpLegend.append(
      element("span", "Nível " + number(lvlInfo.level) + " → Nível " + number(lvlInfo.level + 1)),
      element("span", "Faltam " + number(lvlInfo.remaining) + " XP")
    );
    const xpTrack = element("div", null, "pg-profile-xp-track-thin");
    const xpFill = element("span", null, "pg-profile-xp-fill-thin");
    xpFill.style.width = (lvlInfo.pct === 0 ? 0 : Math.max(4, lvlInfo.pct)) + "%";
    xpTrack.append(xpFill);
    xpWrap.append(xpLegend, xpTrack);

    const divTop = element("div", null, "pg-section-divider");
    divTop.setAttribute("aria-hidden", "true");

    const gamRow = buildNativeRow({
      icon: ICONS.trophy ? ICONS.trophy() : ICONS.zap(),
      title: "XP, Ofensivas e Conquistas",
      onClick: row => br?.openGamification?.("xp", row)
    });
    const progRow = buildNativeRow({
      icon: ICONS.chart(false),
      title: "Progresso por Assunto",
      onClick: () => navigate("progresso")
    });
    const shareRows = hasSession && profile?.user_id && pg.progressStories ? [buildNativeRow({
      icon: pg.uiKit?.ICONS?.stories?.() || ICONS.chart(false),
      title: "Compartilhar perfil",
      onClick: row => pg.progressStories.openProfile({
        profile, streak, meta: root.mhSync.readPapiragramMeta?.()
      }, row)
    })] : [];

    identity.append(idRow, statsGrid, xpWrap);

    const div1 = element("div", null, "pg-section-divider");
    div1.setAttribute("aria-hidden", "true");
    const prefHead = element("div", null, "pg-section-head");
    prefHead.append(element("h2", "Preferências"));
    const prefList = element("div", null, "pg-native-results-list");

    const activeCycle = pg.cycle?.getIds?.(profile?.user_id);
    const cycleBadge = Array.isArray(activeCycle) ? number(activeCycle.length) + " matérias" : "Automático";
    const cycleRow = buildNativeRow({
      icon: ICONS.sliders(),
      title: "Meu ciclo de matérias",
      desc: "Matérias ativas no feed",
      countText: cycleBadge,
      onClick: () => br?.openCycle?.()
    });
    cycleRow.querySelector(".pg-native-row-val").dataset.cycleCount = "";
    prefList.append(cycleRow);

    prefList.append(buildNativeToggleRow({
      icon: ICONS.moon(),
      title: "Tema escuro",
      desc: "Alternar entre claro e escuro",
      checked: readThemePreference() === "dark",
      onChange: isDark => {
        writeThemePreference(isDark ? "dark" : "light");
        br?.onProfileChange?.();
      }
    }));

    prefList.append(buildNativeToggleRow({
      icon: ICONS.zap(),
      title: "Sons e vibração",
      desc: "Efeitos sonoros e retorno tátil",
      checked: readSoundPreference(),
      onChange: enabled => writeSoundPreference(enabled)
    }));

    const div2 = element("div", null, "pg-section-divider");
    div2.setAttribute("aria-hidden", "true");
    const accHead = element("div", null, "pg-section-head");
    accHead.append(element("h2", "Sua conta"));
    const accList = element("div", null, "pg-native-results-list");

    if (hasSession) {
      const userId = root.mhSync.getSessionUserId();
      const api = root.mhPapiragramApi;
      if (api?.isAdmin) {
        if (studioAccess?.userId !== userId) {
          const request = api.isAdmin(userId).catch(() => false);
          studioAccess = { userId, request };
          request.finally(() => { if (studioAccess?.request === request) studioAccess = null; });
        }
        studioAccess.request.then(allowed => {
          if (allowed !== true || !accList.isConnected || root.mhSync.getSessionUserId() !== userId) return;
          accList.prepend(buildNativeRow({ icon: ICONS.clipboard(), title: "Studio Editorial", href: "/studio" }));
        });
      }
      accList.append(buildNativeRow({
        icon: ICONS.user ? ICONS.user() : ICONS.verified(),
        title: "E-mail e senha",
        desc: sessionEmail || "Gerenciar dados de acesso",
        onClick: () => pg.auth?.openAuthModal?.({ initialTab: "recover", closable: true })
      }));
    } else if (!root.PAPIRAGRAM_LOCAL_ONBOARDING) {
      accList.append(buildNativeRow({
        icon: ICONS.user ? ICONS.user() : ICONS.verified(),
        title: "E-mail e senha",
        desc: "Entrar ou criar conta para sincronizar",
        badgeText: "Entrar",
        onClick: () => pg.auth?.openAuthModal?.({ initialTab: "login", closable: true })
      }));
    }

    accList.append(buildNativeRow({
      icon: ICONS.sparkles(),
      title: "Assinatura",
      countText: profile?.is_pro ? "PRO" : "Gratuito",
      badgeText: profile?.is_pro ? "" : "Liberar",
      onClick: () => { if (!profile?.is_pro) br?.openPaywall?.(); }
    }));

    if (hasSession) {
      confirmSignOut = false;
      const signOutStatus = element("p");
      signOutStatus.setAttribute("role", "status");
      signOutStatus.hidden = true;
      accList.append(buildNativeRow({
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
          if (root.mhSync?.signOutAndReload?.()) return;
          confirmSignOut = false;
          if (titleEl) titleEl.textContent = "Sair da conta";
          signOutStatus.hidden = false;
          signOutStatus.textContent = "A sessão continua aberta. Libere espaço no navegador para guardar o progresso pendente e tente de novo.";
        }
      }), signOutStatus);
    }

    if (profile?.access?.onboarding_completed) accList.append(buildNativeRow({
      title: "Teste inicial",
      onClick: () => { navigate("feed"); br?.openInitialTest?.(); }
    }));
    if (root.PapiroPwa?.installMode?.()) accList.append(buildNativeRow({
      title: "Instalar Papiragram",
      onClick: () => br?.installPapiragram?.()
    }));

    const pwaStatus = element("p", null, "pg-native-row-feedback");
    pwaStatus.setAttribute("role", "status");
    pwaStatus.hidden = true;
    const appVersion = root.PapiroPwa?.version;
    accList.append(buildNativeRow({
      title: "Verificar atualizações",
      desc: appVersion && appVersion !== "local" ? "Versão " + appVersion.slice(0, 8) : "Versão local",
      onClick: async row => {
        row.disabled = true;
        pwaStatus.hidden = false;
        pwaStatus.textContent = "Buscando atualizações…";
        const status = await root.PapiroPwa?.checkUpdate({ force: true });
        pwaStatus.textContent = status === "current" ? "Você já está na versão mais recente." :
          status === "updating" ? "Atualização em andamento." :
          "Não deu para verificar a versão agora.";
        row.disabled = false;
      }
    }), pwaStatus);
    const { BRAND_NAME, BRAND_SLOGAN } = pg.brand;
    const brandFooter = element("footer", null, "pg-brand-lockup pg-settings-brand");
    brandFooter.append(element("span", BRAND_NAME, "ig-wordmark-font pg-auth-wordmark"),
      element("p", BRAND_SLOGAN, "pg-brand-slogan"));
    profileView.replaceChildren(header, identity, divTop, gamRow, progRow, ...shareRows, div1, prefHead, prefList, div2, accHead, accList, brandFooter);
  }

  function ensureShellViews() {
    if (isProgressoPage || viewsHost) return;
    const stage = doc.getElementById("pg-official-stage");
    if (!stage || !officialFrame) return;

    viewsHost = element("div", null, "pg-shell-views");
    viewsHost.hidden = true;
    exploreView = element("section", null, "pg-shell-view pg-explore-view pg-native-page");
    exploreView.setAttribute("aria-label", "Explorar assuntos e modos de treino");
    exploreView.hidden = true;
    profileView = element("section", null, "pg-shell-view pg-profile-view pg-native-page");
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
      { id: "explorar", label: "Explorar", icon: () => ICONS.search() },
      { id: "simulado", label: "Simulado", icon: filled => (ICONS.timer ? ICONS.timer(filled) : ICONS.clipboard()) },
      { id: "feed", label: "Feed", isCenter: true, icon: filled => ICONS.home(filled) },
      { id: "progresso", label: "Progresso", icon: filled => ICONS.chart(filled) },
      { id: "perfil", label: "Perfil", icon: filled => ICONS.user(filled) }
    ];

    for (const r of routes) {
      const btn = element("button", null, "pg-dock-item" + (r.isCenter ? " pg-dock-item--center" : ""));
      btn.type = "button";
      btn.dataset.dockTab = r.id;
      btn.setAttribute("aria-label", r.label);
      const pill = element("span", null, "pg-dock-pill");
      const ico = element("span", null, "pg-dock-ico");
      ico.append(r.icon(false));
      pill.append(ico);
      btn.append(pill, element("span", r.label, "pg-dock-lbl"));
      btn.addEventListener("click", () => {
        if (r.id === "simulado") {
          openSimuladoSheet("simulado");
          return;
        }
        closeSimuladoSheet();
        if (r.id === "feed" && !isProgressoPage) {
          const feedSource = bridge()?.getState?.()?.feedSource;
          if (feedSource === "simulado" || feedSource === "errors") {
            navigate("feed");
            bridge()?.switchFeed?.("for_you");
            return;
          }
          if (activeTab === "feed") {
            bridge()?.refreshFromTop?.();
            return;
          }
        }
        navigate(r.id);
      });
      dockEl.append(btn);
    }

    doc.body.append(dockEl);
    return dockEl;
  }

  function hasOpenAnswerModal() {
    return Boolean(
      doc.body.classList.contains("is-answer-modal-open") ||
      doc.querySelector(".pg-answer-modal:not([hidden])")
    );
  }

  function isExamViewActive() {
    const stage = doc.getElementById("pg-official-stage");
    return Boolean(
      doc.body.dataset.examActive === "1" ||
      doc.body.dataset.unbeatenActive === "1" ||
      doc.body.classList.contains("is-exam-executing") ||
      stage?.classList.contains("is-exam") ||
      stage?.classList.contains("is-notebook")
    );
  }

  let simuladoSheetBackdrop = null;

  function closeSimuladoSheet() {
    if (simuladoSheetBackdrop) {
      simuladoSheetBackdrop.remove();
      simuladoSheetBackdrop = null;
    }
    if (!isProgressoPage && activeTab === "simulado") {
      activeTab = "feed";
      try {
        root.history.replaceState(null, "", buildTabUrl("feed", root.location?.href));
      } catch (_) {}
    }
    syncDock();
  }

  function resolveAvailableDisciplines() {
    const fromAnalytics = root.Papiragram?.analytics?.getSnapshot?.()?.disciplines;
    if (Array.isArray(fromAnalytics) && fromAnalytics.length) {
      return fromAnalytics.map(d => ({
        id: d.id || d.discipline_id,
        name: d.name || d.discipline_name || "Disciplina"
      })).filter(d => d.id);
    }
    const br = bridge();
    const st = br?.getStudy?.();
    if (st && typeof st.topics === "function") {
      const seen = new Map();
      for (const topic of st.topics()) {
        if (topic?.discipline_id && !seen.has(topic.discipline_id)) {
          seen.set(topic.discipline_id, {
            id: topic.discipline_id,
            name: st.node?.(topic.discipline_id)?.name || "Disciplina"
          });
        }
      }
      return [...seen.values()];
    }
    return [];
  }

  function openExamFlow(resume = false) {
    closeSimuladoSheet();
    if (isProgressoPage) {
      const target = new URL(buildTabUrl("feed", root.location?.href), root.location?.origin || "https://papiroia.vercel.app/");
      target.searchParams.set("modo", "simulado");
      if (resume) target.searchParams.set("retomar", "1");
      root.location.assign(target.pathname + target.search);
      return;
    }
    navigate("feed");
    bridge()?.openExam?.({ resume });
  }

  function openInvictaFlow({ disciplineId = "", banca = "" } = {}) {
    closeSimuladoSheet();
    if (isProgressoPage) {
      const target = new URL(buildTabUrl("feed", root.location?.href), root.location?.origin || "https://papiroia.vercel.app/");
      target.searchParams.set("modo", "invicta");
      target.searchParams.set("auto", "1");
      if (disciplineId) target.searchParams.set("disc", disciplineId);
      if (banca) target.searchParams.set("banca", banca);
      root.location.assign(target.pathname + target.search);
      return;
    }
    navigate("feed");
    bridge()?.openUnbeaten?.({
      disciplineId: disciplineId || null,
      banca: banca || null,
      autoStart: true
    });
  }

  function openSimuladoSheet(initialTab = "simulado") {
    if (simuladoSheetBackdrop) {
      closeSimuladoSheet();
      return;
    }
    let currentTab = normalizeSimuladoTab(initialTab);
    let selectedDisciplineId = "";
    let selectedBanca = "";
    let records = null;

    const backdrop = element("div", null, "pg-sheet-backdrop pg-selection-backdrop");
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "Treino e Simulados");
    simuladoSheetBackdrop = backdrop;

    const sheet = element("div", null, "pg-sheet pg-filter-sheet pg-sim-sheet");
    const handle = element("div", null, "pg-sheet-handle");
    handle.setAttribute("aria-hidden", "true");
    const head = element("header", null, "pg-native-header pg-nf-head");
    const spacer = element("div", null, "pg-native-header-slot");
    spacer.setAttribute("aria-hidden", "true");
    const closeBtn = element("button", null, "pg-circle-btn pg-nf-close");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Fechar painel de simulado");
    closeBtn.append(ICONS.close ? ICONS.close() : doc.createTextNode("×"));
    head.append(spacer, element("h2", "Treino e Simulados", "pg-native-header-title"), closeBtn);

    const tabsEl = element("div", null, "pg-gam-tabs");
    tabsEl.setAttribute("role", "tablist");
    const simTabBtn = element("button", "Simulado", "pg-gam-tab");
    simTabBtn.type = "button";
    simTabBtn.setAttribute("role", "tab");
    const invTabBtn = element("button", "Sequência Invicta", "pg-gam-tab");
    invTabBtn.type = "button";
    invTabBtn.setAttribute("role", "tab");
    tabsEl.append(simTabBtn, invTabBtn);

    const body = element("div", null, "pg-sheet-body pg-filter-body pg-sim-panel");
    const footer = element("div", null, "pg-filter-footer");

    function renderSheetBody() {
      const userId = bridge()?.getProfile?.()?.user_id || root.mhSync?.getSessionUserId?.() || "";
      const saved = readActiveMockExamSummary(root.localStorage, userId);
      const data = buildSimuladoSheetData({
        savedExam: saved,
        records,
        disciplines: resolveAvailableDisciplines(),
        selectedDisciplineId,
        selectedBanca
      });

      simTabBtn.setAttribute("aria-selected", String(currentTab === "simulado"));
      simTabBtn.classList.toggle("is-active", currentTab === "simulado");
      invTabBtn.setAttribute("aria-selected", String(currentTab === "invicta"));
      invTabBtn.classList.toggle("is-active", currentTab === "invicta");

      const children = [];
      const footerChildren = [];

      if (currentTab === "simulado") {
        if (data.hasSavedExam) {
          const resumeBtn = element("button", null, "pg-native-row pg-sim-resume-row");
          resumeBtn.type = "button";
          if (ICONS.timer) {
            const ico = element("span", null, "pg-native-row-ico");
            ico.append(ICONS.timer(true));
            resumeBtn.append(ico);
          }
          const copy = element("span", null, "pg-native-row-copy");
          copy.append(
            element("strong", "Retomar simulado em andamento"),
            element("small", data.savedLabel)
          );
          const right = element("span", null, "pg-native-row-right");
          if (ICONS.chevronRight) {
            const chev = element("span", null, "pg-native-row-chev");
            chev.append(ICONS.chevronRight());
            right.append(chev);
          }
          resumeBtn.append(copy, right);
          resumeBtn.addEventListener("click", () => openExamFlow(true));
          children.push(resumeBtn);

          const discardBtn = element("button", "Descartar andamento", "pg-nf-clear");
          discardBtn.type = "button";
          discardBtn.addEventListener("click", () => {
            root.Papiragram?.examEngine?.clearExamState?.(root.localStorage, userId);
            syncDock();
            renderSheetBody();
          });
          footerChildren.push(discardBtn);

          const div = element("div", null, "pg-section-divider");
          div.setAttribute("aria-hidden", "true");
          children.push(div);
        }

        const note = element("p", "Monte sua prova com filtros de matéria, banca, dificuldade e cronômetro.", "pg-sim-note");
        children.push(note);

        const startBtn = element("button", "Montar simulado", "pg-nf-apply");
        startBtn.type = "button";
        startBtn.addEventListener("click", () => openExamFlow(false));
        footerChildren.push(startBtn);
      } else {
        const recGeneral = element("div", null, "pg-insight-row");
        recGeneral.append(
          element("span", "Recorde geral", "pg-insight-label"),
          element("strong", number(data.generalBest) + " seguidas", "pg-insight-val")
        );
        children.push(recGeneral);

        if (data.selectedDisciplineId) {
          const recScope = element("div", null, "pg-insight-row");
          recScope.append(
            element("span", data.scopeLabel, "pg-insight-label"),
            element("strong", number(data.disciplineBest) + " seguidas", "pg-insight-val")
          );
          children.push(recScope);
        } else {
          children.push(element("p", "Acertou, segue. Errou uma, encerra na hora.", "pg-sim-note"));
        }

        const div = element("div", null, "pg-section-divider");
        div.setAttribute("aria-hidden", "true");
        children.push(div);

        const discField = element("label", null, "pg-sim-invicta-field");
        discField.append(element("span", "Matéria", "pg-sim-label"));
        const discSelect = doc.createElement("select");
        discSelect.className = "pg-sim-select";
        const allOpt = doc.createElement("option");
        allOpt.value = "";
        allOpt.textContent = "Todas as matérias";
        discSelect.append(allOpt);
        for (const d of data.disciplines) {
          const opt = doc.createElement("option");
          opt.value = d.id;
          opt.textContent = d.name;
          discSelect.append(opt);
        }
        discSelect.value = data.selectedDisciplineId;
        discSelect.addEventListener("change", () => {
          selectedDisciplineId = discSelect.value;
          renderSheetBody();
        });
        discField.append(discSelect);
        children.push(discField);

        const bancaField = element("div", null, "pg-sim-invicta-field");
        bancaField.append(element("span", "Banca (opcional)", "pg-sim-label"));
        const chips = element("div", null, "pg-nf-chips pg-sim-chips");
        for (const bancaVal of SIMULADO_BANCAS) {
          const label = bancaVal === "PAPIRAGRAM" ? "Papiragram" : (bancaVal || "Todas");
          const chip = element("button", label, "pg-nf-chip");
          chip.type = "button";
          const active = bancaVal === data.selectedBanca;
          chip.classList.toggle("is-active", active);
          chip.setAttribute("aria-pressed", String(active));
          chip.addEventListener("click", () => {
            selectedBanca = bancaVal;
            renderSheetBody();
          });
          chips.append(chip);
        }
        bancaField.append(chips);
        children.push(bancaField);

        const shareCapable = typeof root.Papiragram?.storyTemplates?.openUnbeatenPreview === "function";
        if (shareCapable && data.activeBest > 0) {
          const shareBtn = element("button", "Compartilhar recorde", "pg-nf-clear");
          shareBtn.type = "button";
          shareBtn.addEventListener("click", () => {
            const prof = bridge()?.getProfile?.() || null;
            root.Papiragram.storyTemplates.openUnbeatenPreview({
              scopeLabel: data.scopeLabel,
              bestStreak: data.activeBest,
              banca: data.selectedBanca || null,
              userName: prof?.display_name || "",
              isRecord: true
            }, msg => bridge()?.showStatus?.(msg));
          });
          footerChildren.push(shareBtn);
        }

        const goBtn = element("button", "Iniciar Sequência Invicta", "pg-nf-apply");
        goBtn.type = "button";
        goBtn.addEventListener("click", () => openInvictaFlow({
          disciplineId: data.selectedDisciplineId,
          banca: data.selectedBanca
        }));
        footerChildren.push(goBtn);
      }

      body.replaceChildren(...children);
      footer.replaceChildren(...footerChildren);
    }

    simTabBtn.addEventListener("click", () => {
      currentTab = "simulado";
      renderSheetBody();
    });
    invTabBtn.addEventListener("click", () => {
      currentTab = "invicta";
      renderSheetBody();
    });
    closeBtn.addEventListener("click", closeSimuladoSheet);
    backdrop.addEventListener("click", e => {
      if (e.target === backdrop) closeSimuladoSheet();
    });
    backdrop.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeSimuladoSheet();
      }
    });

    sheet.append(handle, head, tabsEl, body, footer);
    backdrop.append(sheet);
    doc.body.append(backdrop);
    syncDock();
    renderSheetBody();

    const apiRef = bridge()?.getApi?.() || root.mhPapiragramApi;
    if (typeof apiRef?.getUnbeatenRecords === "function") {
      apiRef.getUnbeatenRecords().then(res => {
        if (simuladoSheetBackdrop !== backdrop || !res?.success) return;
        records = res;
        renderSheetBody();
      }).catch(() => {});
    }
  }

  function syncDockActive() {
    if (!dockEl) return;
    const br = bridge();
    const profile = br?.getProfile?.();
    const userId = profile?.user_id || root.mhSync?.getSessionUserId?.() || "";
    const saved = readActiveMockExamSummary(root.localStorage, userId);
    let email = "";
    try {
      const raw = root.localStorage?.getItem("mh-sync-session");
      email = raw ? (JSON.parse(raw)?.email || "") : "";
    } catch (_) {}

    dockEl.querySelectorAll(".pg-dock-item").forEach(btn => {
      const id = btn.dataset.dockTab;
      const isSimOpen = id === "simulado" && Boolean(simuladoSheetBackdrop);
      const isActive = isSimOpen || (!simuladoSheetBackdrop && id === activeTab);
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-current", isActive ? "page" : "false");
      const pill = btn.querySelector(".pg-dock-pill");
      const ico = btn.querySelector(".pg-dock-ico");
      if (!ico) return;
      if (id === "feed") ico.replaceChildren(ICONS.home(isActive));
      else if (id === "simulado") {
        const simIcon = ICONS.timer ? ICONS.timer(isActive) : ICONS.clipboard();
        ico.replaceChildren(simIcon);
        if (pill) {
          const existingDot = pill.querySelector(".pg-dock-dot");
          if (saved && !existingDot) {
            const dot = element("span", null, "pg-dock-dot");
            dot.setAttribute("aria-hidden", "true");
            pill.append(dot);
          } else if (!saved && existingDot) {
            existingDot.remove();
          }
        }
        btn.classList.toggle("has-active-exam", Boolean(saved));
        btn.setAttribute("aria-expanded", String(Boolean(simuladoSheetBackdrop)));
        btn.setAttribute("aria-haspopup", "dialog");
        btn.setAttribute("aria-label", saved ? "Retomar simulado em andamento" : "Simulado");
      } else if (id === "progresso") ico.replaceChildren(ICONS.chart(isActive));
      else if (id === "explorar") ico.replaceChildren(ICONS.search());
      else if (id === "perfil") {
        const photo = readPhoto(photoAccount());
        if (profile || email || photo) {
          const av = profileAvatar("span", userInitials(profile?.display_name, email), "pg-dock-av" + (isActive ? " is-active" : ""), photo);
          ico.replaceChildren(av);
        } else {
          ico.replaceChildren(ICONS.user(isActive));
        }
      }
    });
  }

  function syncDock() {
    ensureDock();
    const hidden = shouldHideDock({
      isHidden: isShellHidden(),
      isExamActive: isExamViewActive(),
      hasAnswerModal: hasOpenAnswerModal()
    });
    dockEl.hidden = hidden;
    dockEl.setAttribute("aria-hidden", String(hidden));
    syncDockActive();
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

    doc.body.dataset.shellTab = hidden ? "feed" : activeTab;
    officialApp?.classList.toggle("is-shell-overlay", showOverlay);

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
    syncDock();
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
    syncDock();
    refreshAccountPhoto();
  }

  ensureDock();
  if (!isProgressoPage) ensureShellViews();
  sync();

  let dockRaf = null;
  const scheduleDockSync = () => {
    if (dockRaf) return;
    dockRaf = root.requestAnimationFrame?.(() => {
      dockRaf = null;
      syncDock();
    }) || setTimeout(() => { dockRaf = null; syncDock(); }, 16);
  };
  if (typeof MutationObserver === "function") {
    const observer = new MutationObserver(scheduleDockSync);
    observer.observe(doc.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ["open", "hidden", "class", "data-exam-active", "data-unbeaten-active"]
    });
  }
  root.addEventListener("papiragram:exam-state", scheduleDockSync);
  root.addEventListener("papiragram:overlay-change", scheduleDockSync);
  doc.addEventListener("close", scheduleDockSync, true);
  root.addEventListener("storage", e => {
    if (String(e?.key || "").startsWith(EXAM_STORAGE_PREFIX)) scheduleDockSync();
  });

  doc.addEventListener("papiragram:profile-ready", sync);
  pg.state?.on("cycle:changed", ids => {
    const count = profileView?.querySelector("[data-cycle-count]");
    if (count) count.textContent = number(ids.length) + (ids.length === 1 ? " matéria" : " matérias");
  });
  doc.addEventListener("mh-auth-changed", event => {
    if (event.detail?.signedIn) {
      if (isProgressoPage) {
        root.location.replace(buildTabUrl("feed", root.location.href));
        return;
      }
      activeTab = "feed";
      const url = new URL(root.location.href);
      if (url.searchParams.has("tab")) {
        url.searchParams.delete("tab");
        root.history.replaceState(root.history.state, "", url.pathname + url.search + url.hash);
      }
    }
    sync();
  });
  doc.addEventListener("visibilitychange", () => {
    if (doc.visibilityState === "visible") refreshAccountPhoto(true);
  });
  root.addEventListener("online", () => refreshAccountPhoto(true));
  root.addEventListener("pageshow", event => { if (event.persisted) refreshAccountPhoto(true); });
  root.addEventListener("papiragram:analytics-updated", () => {
    if (activeTab === "explorar") renderExplore();
    if (activeTab === "perfil") renderProfile();
  });

  pg.shell = Object.freeze({
    ...shellExports,
    async getShareIdentity(profile) {
      const account = photoAccount();
      if (!account || account.userId !== profile?.user_id) return null;
      refreshAccountPhoto();
      await account.loading;
      if (photoAccount() !== account) throw new Error("Sessão alterada");
      const name = profile.display_name?.trim() || "Concurseiro";
      return { name, initials: userInitials(name), photo: readPhoto(account) };
    },
    renderAccountAvatar(profile, className) {
      const account = photoAccount();
      const photo = account?.userId === profile?.user_id ? readPhoto(account) : "";
      return profileAvatar("span", userInitials(profile?.display_name), className, photo);
    },
    navigate,
    sync,
    syncDock,
    openSimuladoSheet,
    runSprint60s,
    getActiveTab: () => activeTab
  });

  if (typeof module === "object" && module.exports) {
    module.exports = pg.shell;
  }
})(typeof window !== "undefined" ? window : globalThis);
