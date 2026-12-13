(function (root) {
  "use strict";

  const THEME_KEY = "mh-estudos-theme";
  const SOUND_KEY = "mh-estudos-papiragram-sound-v1";
  const EXAM_STORAGE_PREFIX = "mh-estudos-papiragram-mock-exam-v1";
  const VALID_TABS = Object.freeze(["treinar", "simulado", "feed", "progresso", "perfil"]);
  const DOCK_ROUTES = VALID_TABS;

  function normalizeTab(tab) {
    return tab === "explorar" ? "treinar" : tab;
  }

  function resolveTabFromUrl(search = "", pathname = "") {
    if (/progresso\.html$/i.test(String(pathname || ""))) return "progresso";
    try {
      const params = new URLSearchParams(String(search || ""));
      const tab = normalizeTab(params.get("tab"));
      if (tab && VALID_TABS.includes(tab)) return tab;
      const modo = params.get("modo");
      if (modo === "simulado" || params.get("retomar") === "1") return "simulado";
      if (modo === "invicta") return "treinar";
    } catch (_) {}
    return "feed";
  }

  function buildTabUrl(tab, currentHref = "https://papiroia.vercel.app/reels.html") {
    const cleanTab = VALID_TABS.includes(normalizeTab(tab)) ? normalizeTab(tab) : "feed";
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
    if (cleanTab === "treinar" || cleanTab === "simulado" || cleanTab === "perfil") {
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

  const shellExports = {
    VALID_TABS,
    DOCK_ROUTES,
    EXAM_STORAGE_PREFIX,
    resolveTabFromUrl,
    buildTabUrl,
    shouldHideShell,
    shouldHideDock,
    readActiveMockExamSummary,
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
  const { element, ICONS, number, nativeHeader, bottomSheet, chipBar, actionButton } = uiKit;

  if (!element || !ICONS) return;

  const isProgressoPage = /progresso\.html$/i.test(root.location?.pathname || "");
  const officialApp = doc.getElementById("papiragram-official");
  const officialFrame = officialApp?.querySelector(".pg-official-frame");
  const simuladoView = doc.getElementById("pg-sim-view");
  const simuladoHub = doc.getElementById("pg-sim-hub");
  const subpageFrame = doc.querySelector(".pg-subpage-frame");
  const hostFrame = officialFrame || subpageFrame;
  if (!hostFrame) return;

  let activeTab = resolveTabFromUrl(root.location?.search, root.location?.pathname);
  let dockEl = null;
  let viewsHost = null;
  let exploreView = null;
  let trainHub = null;
  let profileView = null;
  const savedCountByUser = new Map();
  const expandedTrainDiscs = new Set();
  const focusCountsByUser = new Map();
  const TRAIN_SEARCH_TIPS = ["Lei 14.133", "CF/88", "8.112"];
  const CARD_TYPE_LABELS = {
    question: "Questão",
    carousel: "Carrossel",
    short_post: "Resumo",
    poll: "Enquete",
    photo_post: "Foto"
  };
  const trainSearchState = {
    userId: "",
    query: "",
    cards: [],
    loading: false,
    requestSeq: 0,
    abortCtrl: null,
    debounceTimer: null
  };
  let trainLayout = null;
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
    return nativeHeader({ title, rightNode });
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

  function formatInvictaBadge(best) {
    const val = Math.max(0, Number(best || 0));
    return "Recorde: " + number(val) + (val === 1 ? " seguida" : " seguidas");
  }

  function updateInvictaBadge() {
    const badge = trainHub?.querySelector(".pg-train-invicta-badge");
    if (!badge) return;
    const best = bridge()?.getUnbeatenBest?.() ?? 0;
    badge.textContent = formatInvictaBadge(best);
  }

  function trainCardSnippet(card) {
    const p = card?.content_payload || {};
    const raw = p.front || p.frente || p.enunciado || p.titulo || p.title || p.texto || p.pergunta || p.legenda || p.ponto_chave || "";
    const clean = String(raw)
      .replace(/\*\*([\s\S]+?)\*\*/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/(?<![\p{L}\p{N}_])_(?!\s)([^_\n]+?)(?<!\s)_(?![\p{L}\p{N}_])/gu, "$1")
      .replace(/[`_]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    return clean.length > 118 ? clean.slice(0, 115) + "…" : clean;
  }

  async function ensureTrainFocusCounts(profile, api, br) {
    const uid = profile?.user_id || "";
    const isPro = Boolean(profile?.is_pro);
    const cached = focusCountsByUser.get(uid);
    if (cached && cached.settled && cached.valid && cached.isPro === isPro && Date.now() - cached.ts < 60_000) {
      return cached;
    }
    if (cached?.promise && cached.isPro === isPro) return cached.promise;
    const promise = (async () => {
      let res = null;
      if (typeof br?.getFocusCatalogState === "function") {
        res = await br.getFocusCatalogState().catch(() => null);
      } else if (typeof api?.getFocusCatalogCounts === "function") {
        const raw = await api.getFocusCatalogCounts().catch(() => null);
        if (raw?.success === true && Array.isArray(raw.counts)) {
          const byNode = new Map();
          for (const row of raw.counts) {
            if (row?.node_id) {
              byNode.set(row.node_id, {
                card_count: Number(row.card_count || 0),
                question_count: Number(row.question_count ?? row.card_count ?? 0)
              });
            }
          }
          res = { valid: true, byNode };
        } else {
          res = { valid: false, byNode: new Map() };
        }
      }
      const entry = {
        settled: true,
        isPro,
        ts: Date.now(),
        valid: Boolean(res?.valid),
        byNode: res?.valid ? (res.byNode instanceof Map ? res.byNode : new Map()) : new Map()
      };
      focusCountsByUser.set(uid, entry);
      return entry;
    })();
    focusCountsByUser.set(uid, { settled: false, isPro, ts: 0, valid: false, byNode: new Map(), promise });
    return promise;
  }

  function buildTrainCadernoCard({ icon, title, valueText, desc, badgeText = "", className = "", onClick }) {
    const card = element("button", null, ["pg-train-caderno-card", className].filter(Boolean).join(" "));
    card.type = "button";
    const head = element("div", null, "pg-train-caderno-head");
    const ico = element("span", null, "pg-train-caderno-ico");
    ico.setAttribute("aria-hidden", "true");
    if (icon?.setAttribute) {
      icon.setAttribute("width", "20");
      icon.setAttribute("height", "20");
    }
    ico.append(icon);
    head.append(ico);
    if (badgeText) head.append(element("span", badgeText, "pg-profile-pro-tag"));
    const body = element("div", null, "pg-train-caderno-copy");
    body.append(
      element("strong", title, "pg-train-caderno-title"),
      element("span", valueText, "pg-train-caderno-val")
    );
    if (desc) body.append(element("small", desc, "pg-train-caderno-desc"));
    card.append(head, body);
    if (onClick) card.addEventListener("click", onClick);
    return card;
  }

  function renderTrainMaterias(materiasWrap) {
    if (!materiasWrap) return;
    const br = bridge();
    const profile = br?.getProfile?.();
    const uid = profile?.user_id || "";
    const isFreeGate = Boolean(profile?.access?.freemium && !profile?.is_pro);
    const countsEntry = focusCountsByUser.get(uid);
    const hasValidCounts = Boolean(countsEntry?.settled && countsEntry?.valid);
    const countsMap = hasValidCounts ? countsEntry.byNode : new Map();

    const secHead = element("div", null, "pg-section-head");
    secHead.append(element("h2", "Matérias"));

    if (!catalogCache) {
      materiasWrap.replaceChildren(secHead, element("p", "Carregando matérias…", "pg-subpage-status"));
      return;
    }

    const disciplines = catalogCache.disciplines || [];
    const visibleEntries = [];
    for (const disc of disciplines) {
      const allTopics = catalogCache.topicsByDiscipline?.get(disc.id) || [];
      const visibleTopics = hasValidCounts
        ? allTopics.filter(t => {
            const c = countsMap.get(t.id);
            return Number(c?.question_count ?? c?.card_count ?? 0) > 0;
          })
        : allTopics;
      const discRpcRow = hasValidCounts ? countsMap.get(disc.id) : null;
      const discRpcCount = discRpcRow ? Number(discRpcRow.question_count ?? discRpcRow.card_count ?? 0) : null;
      if (hasValidCounts && !visibleTopics.length && !(discRpcCount > 0)) continue;
      visibleEntries.push({ disc, visibleTopics });
    }

    if (visibleEntries.length) {
      const dLen = visibleEntries.length;
      secHead.append(element("span", dLen === 1 ? "1 disciplina" : number(dLen) + " disciplinas", "pg-section-sub"));
    }

    if (!visibleEntries.length) {
      materiasWrap.replaceChildren(secHead, element("p", "Nenhuma matéria disponível no momento.", "pg-subpage-status"));
      return;
    }

    const list = element("div", null, "pg-train-materias-list");
    for (const { disc, visibleTopics } of visibleEntries) {

      const dName = disc.title || disc.name || "Matéria";
      const isOpen = expandedTrainDiscs.has(disc.id);
      const item = element("div", null, "pg-train-materia-item" + (isOpen ? " is-open" : ""));
      const toggle = element("button", null, "pg-train-materia-toggle");
      toggle.type = "button";
      toggle.setAttribute("aria-expanded", String(isOpen));

      const copy = element("span", null, "pg-train-materia-copy");
      copy.append(
        element("strong", dName, "pg-train-materia-title"),
        element("span", number(visibleTopics.length) + (visibleTopics.length === 1 ? " assunto" : " assuntos"), "pg-train-materia-sub")
      );

      const right = element("span", null, "pg-train-materia-right");
      const chev = element("span", null, "pg-native-disclosure-chevron");
      chev.setAttribute("aria-hidden", "true");
      chev.append(ICONS.chevronRight());
      right.append(chev);
      toggle.append(copy, right);
      toggle.addEventListener("click", () => {
        if (expandedTrainDiscs.has(disc.id)) expandedTrainDiscs.delete(disc.id);
        else expandedTrainDiscs.add(disc.id);
        renderTrainMaterias(materiasWrap);
      });
      item.append(toggle);

      if (isOpen) {
        const panel = element("div", null, "pg-train-materia-panel");
        const focusAllBtn = element("button", null, "pg-search-topic-row pg-train-materia-all");
        focusAllBtn.type = "button";
        const allMain = element("span", null, "pg-search-topic-main");
        allMain.append(element("span", "Focar em " + dName, "pg-search-topic-name"));
        const allMeta = element("span", null, "pg-search-topic-meta");
        if (isFreeGate) allMeta.append(element("span", "Pro", "pg-profile-pro-tag"));
        focusAllBtn.append(allMain, allMeta);
        focusAllBtn.addEventListener("click", () => {
          if (isFreeGate) return br?.openPaywall?.("filter");
          navigate("feed");
          br?.openFocusNode?.(disc.id, dName);
        });
        panel.append(focusAllBtn);

        for (const topic of visibleTopics) {
          const tName = topic.displayTitle || topic.name || "Assunto";
          const row = element("button", null, "pg-search-topic-row");
          row.type = "button";
          const main = element("span", null, "pg-search-topic-main");
          main.append(element("span", tName, "pg-search-topic-name"));
          const meta = element("span", null, "pg-search-topic-meta");
          if (hasValidCounts) {
            const c = countsMap.get(topic.id);
            const qCount = Number(c?.question_count ?? c?.card_count ?? 0);
            meta.append(element("span", number(qCount) + (qCount === 1 ? " questão" : " questões"), "pg-search-topic-count"));
          }
          if (isFreeGate) meta.append(element("span", "Pro", "pg-profile-pro-tag"));
          row.append(main, meta);
          row.addEventListener("click", () => {
            if (isFreeGate) return br?.openPaywall?.("filter");
            navigate("feed");
            br?.openFocusNode?.(topic.id, tName);
          });
          panel.append(row);
        }
        item.append(panel);
      }
      list.append(item);
    }

    if (!list.children.length) {
      materiasWrap.replaceChildren(secHead, element("p", "Nenhum assunto com questões neste recorte.", "pg-subpage-status"));
      return;
    }
    materiasWrap.replaceChildren(secHead, list);
  }

  function renderTrainModes(modesWrap) {
    if (!modesWrap) return;
    const br = bridge();
    const profile = br?.getProfile?.();
    const snap = pg.analytics?.getSnapshot?.() || null;
    const userId = profile?.user_id || "";

    const invictaCard = element("section", null, "pg-train-invicta-card");
    invictaCard.setAttribute("aria-label", "Até Errar");
    const invictaHead = element("div", null, "pg-train-invicta-head");
    const invictaTitle = element("h2", "Até Errar", "pg-train-invicta-title");
    const invictaBadge = element("span", formatInvictaBadge(br?.getUnbeatenBest?.() ?? 0), "pg-train-invicta-badge");
    invictaHead.append(invictaTitle, invictaBadge);
    const invictaSub = element("p", "Acertou, segue. Errou uma, encerra.", "pg-train-invicta-sub");
    const invictaActions = element("div", null, "pg-train-invicta-actions");
    invictaActions.append(
      actionButton({
        label: "Jogar agora",
        variant: "primary",
        brand: true,
        fullWidth: false,
        onClick: event => br?.openUnbeaten?.({
          disciplineId: null,
          banca: null,
          autoStart: true,
          opener: event?.currentTarget || null
        })
      }),
      actionButton({
        label: "Filtrar",
        variant: "secondary",
        onClick: event => br?.openUnbeatenFilters?.({ opener: event?.currentTarget || null })
      })
    );
    invictaCard.append(invictaHead, invictaSub, invictaActions);

    const hasErrorSnapshot = Boolean(snap?.retention?.error_notebook && snap.retention.error_notebook.pending_count != null);
    const errorPending = hasErrorSnapshot ? Math.max(0, Number(snap.retention.error_notebook.pending_count) || 0) : null;
    const errorVal = errorPending == null
      ? "—"
      : errorPending > 0
        ? (errorPending === 1 ? "1 pendente" : number(errorPending) + " pendentes")
        : "Zerado";

    if (userId && profile?.access?.saved_count != null) {
      savedCountByUser.set(userId, Math.max(0, Number(profile.access.saved_count) || 0));
    }
    const resolvedSaved = profile?.access?.saved_count != null
      ? Math.max(0, Number(profile.access.saved_count) || 0)
      : (userId && savedCountByUser.has(userId) ? savedCountByUser.get(userId) : null);
    const savedVal = resolvedSaved == null
      ? "—"
      : (resolvedSaved === 1 ? "1 salvo" : number(resolvedSaved) + " salvos");

    const cadernosGrid = element("div", null, "pg-train-cadernos-grid");
    const errorsCard = buildTrainCadernoCard({
      icon: ICONS.clipboard(),
      title: "Caderno de Erros",
      valueText: errorVal,
      desc: "Revise o que já errou",
      className: "is-errors",
      onClick: () => {
        if (!profile?.is_pro) {
          br?.openPaywall?.("virada_de_chave");
          return;
        }
        navigate("feed", { skipFeedLoad: true });
        br?.openErrors?.({ returnTab: "treinar" });
      }
    });
    const savedCard = buildTrainCadernoCard({
      icon: ICONS.bookmark(),
      title: "Salvos",
      valueText: savedVal,
      desc: "Seus cards favoritados",
      onClick: () => {
        if (br?.openSavedLibrary) return br.openSavedLibrary();
        navigate("feed");
        br?.openSaved?.();
      }
    });
    cadernosGrid.append(errorsCard, savedCard);

    const div1 = element("div", null, "pg-section-divider");
    div1.setAttribute("aria-hidden", "true");
    const materiasWrap = element("section", null, "pg-train-materias-sec");
    renderTrainMaterias(materiasWrap);

    modesWrap.replaceChildren(invictaCard, cadernosGrid, div1, materiasWrap);
    if (trainLayout) trainLayout.materiasWrap = materiasWrap;

    if (!br?.isUnbeatenRecordsLoaded?.() && userId && br?.loadUnbeatenRecords) {
      br.loadUnbeatenRecords().then(res => {
        if (invictaBadge.isConnected && res) {
          invictaBadge.textContent = formatInvictaBadge(res.generalBest);
        }
      }).catch(() => {});
    }
  }

  function renderTrainSearchResults(layout) {
    if (!layout) return;
    const { clearBtn, suggestionsWrap, resultsSlot, modesWrap } = layout;
    const br = bridge();
    const profile = br?.getProfile?.();
    const uid = profile?.user_id || "";
    const clean = trainSearchState.query.trim();
    clearBtn.hidden = !clean;
    if (suggestionsWrap) suggestionsWrap.hidden = Boolean(clean);
    resultsSlot.replaceChildren();
    modesWrap.hidden = Boolean(clean);
    if (!clean) return;

    if (profile?.access?.freemium && !profile.is_pro) {
      resultsSlot.append(buildNativeRow({
        icon: ICONS.search(),
        title: "Buscar por assunto no Pro",
        badgeText: "Pro",
        onClick: () => br?.openPaywall?.("filter")
      }));
      return;
    }

    const ctaBtn = element("button", null, "pg-search-focus-cta");
    ctaBtn.type = "button";
    const ctaTitle = trainSearchState.loading
      ? "Focar em \"" + clean + "\" (buscando cards…)"
      : "Focar em \"" + clean + "\"";
    ctaBtn.append(ICONS.search(), element("span", ctaTitle));
    ctaBtn.addEventListener("click", () => {
      navigate("feed");
      br?.openFocusQuery?.(clean, { prefetchedCards: trainSearchState.cards });
    });
    resultsSlot.append(ctaBtn);

    const q = normSearch(clean);
    const topics = (catalogCache?.leafTopics || []).filter(t => {
      const dName = catalogCache.nodeMap?.get(t.discipline_id)?.name || "";
      return normSearch(t.displayTitle || t.name).includes(q) || normSearch(dName).includes(q);
    }).slice(0, 12);

    const countsEntry = focusCountsByUser.get(uid);
    const hasValidCounts = Boolean(countsEntry?.settled && countsEntry?.valid);
    const countsMap = hasValidCounts ? countsEntry.byNode : new Map();

    if (topics.length) {
      const secHeadRes = element("div", null, "pg-section-head");
      secHeadRes.append(element("h2", "Assuntos"), element("span", number(topics.length), "pg-section-sub"));
      const list = element("div", null, "pg-native-results-list");
      for (const t of topics) {
        const dName = catalogCache.nodeMap?.get(t.discipline_id)?.name || "";
        let countText = "";
        if (hasValidCounts) {
          const c = countsMap.get(t.id);
          const qCount = Number(c?.question_count ?? c?.card_count ?? 0);
          countText = number(qCount) + (qCount === 1 ? " questão" : " questões");
        }
        list.append(buildNativeRow({
          icon: ICONS.search(),
          title: t.displayTitle || t.name || "Assunto",
          desc: dName || pg.brand.BRAND_NAME,
          countText,
          onClick: () => {
            navigate("feed");
            br?.openFocusNode?.(t.id, t.displayTitle || t.name);
          }
        }));
      }
      resultsSlot.append(secHeadRes, list);
    }

    if (clean.length >= 2) {
      if (trainSearchState.loading) {
        resultsSlot.append(element("p", "Buscando cards e leis…", "pg-subpage-status"));
      } else {
        const visibleCards = (trainSearchState.cards || []).slice(0, 10);
        if (visibleCards.length) {
          const cHead = element("div", null, "pg-section-head");
          cHead.append(element("h2", "Leis e enunciados"), element("span", number(visibleCards.length), "pg-section-sub"));
          const cList = element("div", null, "pg-search-card-list");
          for (const card of visibleCards) {
            const itemBtn = element("button", null, "pg-search-card-row");
            itemBtn.type = "button";
            const top = element("div", null, "pg-search-card-top");
            const tName = catalogCache?.nodeMap?.get(card.primary_node_id)?.name || "";
            const dName = catalogCache?.nodeMap?.get(card.discipline_id)?.name || "";
            top.append(
              element("span", CARD_TYPE_LABELS[card.card_type] || "Card", "pg-search-card-type"),
              element("span", [dName, tName].filter(Boolean).join(" · ") || pg.brand.BRAND_NAME, "pg-search-card-path")
            );
            const snippet = element("p", trainCardSnippet(card) || "Card encontrado", "pg-search-card-snippet");
            itemBtn.append(top, snippet);
            if (Array.isArray(card.legal_refs) && card.legal_refs.length) {
              const refsWrap = element("div", null, "pg-search-card-refs");
              for (const ref of card.legal_refs.slice(0, 3)) {
                refsWrap.append(element("span", ref, "pg-search-ref-chip"));
              }
              itemBtn.append(refsWrap);
            }
            itemBtn.addEventListener("click", () => {
              navigate("feed");
              br?.openFocusQuery?.(clean, { priorityCardId: card.id, prefetchedCards: trainSearchState.cards });
            });
            cList.append(itemBtn);
          }
          resultsSlot.append(cHead, cList);
        } else if (!topics.length) {
          resultsSlot.append(element("p", "Nada encontrado para \"" + clean + "\".", "pg-subpage-status"));
        }
      }
    } else if (!topics.length) {
      resultsSlot.append(element("p", "Nenhum assunto encontrado para \"" + clean + "\".", "pg-subpage-status"));
    }
  }

  async function executeTrainSearch(raw) {
    const clean = String(raw || "").trim();
    trainSearchState.query = String(raw || "");
    const br = bridge();
    const api = br?.getApi?.() || root.mhPapiragramApi;
    const profile = br?.getProfile?.();
    const seq = ++trainSearchState.requestSeq;
    if (trainSearchState.abortCtrl) {
      trainSearchState.abortCtrl.abort();
      trainSearchState.abortCtrl = null;
    }

    if (!clean || (profile?.access?.freemium && !profile.is_pro)) {
      trainSearchState.cards = [];
      trainSearchState.loading = false;
      renderTrainSearchResults(trainLayout);
      return;
    }

    if (!catalogCache && br?.ensureCatalog) {
      catalogCache = await br.ensureCatalog().catch(() => null);
      if (seq !== trainSearchState.requestSeq) return;
    }

    ensureTrainFocusCounts(profile, api, br).then(() => {
      if (seq === trainSearchState.requestSeq && trainLayout && trainSearchState.query.trim() === clean) {
        renderTrainSearchResults(trainLayout);
      }
    }).catch(() => {});

    if (clean.length < 2 || typeof api?.searchFocusCards !== "function") {
      trainSearchState.cards = [];
      trainSearchState.loading = false;
      renderTrainSearchResults(trainLayout);
      return;
    }

    trainSearchState.loading = true;
    renderTrainSearchResults(trainLayout);
    const ctrl = typeof root.AbortController === "function" ? new root.AbortController() : null;
    trainSearchState.abortCtrl = ctrl;
    try {
      const res = await api.searchFocusCards({ query: clean, limit: 15, signal: ctrl?.signal });
      if (seq !== trainSearchState.requestSeq || trainSearchState.query.trim() !== clean) return;
      trainSearchState.cards = res?.success && Array.isArray(res.cards) ? res.cards : [];
    } catch (err) {
      if (err?.name === "AbortError") return;
      if (seq !== trainSearchState.requestSeq) return;
      trainSearchState.cards = [];
    } finally {
      if (seq === trainSearchState.requestSeq) {
        trainSearchState.loading = false;
        renderTrainSearchResults(trainLayout);
      }
    }
  }

  async function renderExplore() {
    if (!exploreView || !trainHub) return;
    const br = bridge();
    const api = br?.getApi?.() || root.mhPapiragramApi;
    const profile = br?.getProfile?.();
    const uid = profile?.user_id || "";

    if (trainSearchState.userId && trainSearchState.userId !== uid) {
      clearTimeout(trainSearchState.debounceTimer);
      trainSearchState.abortCtrl?.abort();
      trainSearchState.abortCtrl = null;
      trainSearchState.requestSeq++;
      trainSearchState.query = "";
      trainSearchState.cards = [];
      trainSearchState.loading = false;
      expandedTrainDiscs.clear();
    }
    trainSearchState.userId = uid;

    if (!trainLayout || !trainHub.contains(trainLayout.header)) {
      const header = makeNativeHeader("Treinar");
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

      const suggestionsWrap = element("div", null, "pg-train-suggestions");
      suggestionsWrap.setAttribute("aria-label", "Sugestões de busca");
      for (const term of TRAIN_SEARCH_TIPS) {
        const chip = element("button", term, "pg-search-suggestion-chip");
        chip.type = "button";
        chip.addEventListener("click", () => {
          clearTimeout(trainSearchState.debounceTimer);
          input.value = term;
          executeTrainSearch(term);
        });
        suggestionsWrap.append(chip);
      }

      const resultsSlot = element("div", null, "pg-native-results-list");
      const modesWrap = element("div");

      input.addEventListener("input", () => {
        trainSearchState.query = input.value;
        clearBtn.hidden = !input.value.trim();
        suggestionsWrap.hidden = Boolean(input.value.trim());
        clearTimeout(trainSearchState.debounceTimer);
        if (!input.value.trim()) {
          executeTrainSearch("");
          return;
        }
        trainSearchState.debounceTimer = setTimeout(() => executeTrainSearch(input.value), 250);
      });
      clearBtn.addEventListener("click", () => {
        clearTimeout(trainSearchState.debounceTimer);
        input.value = "";
        executeTrainSearch("");
        input.focus?.();
      });

      trainLayout = { header, searchBox, input, clearBtn, suggestionsWrap, resultsSlot, modesWrap, materiasWrap: null };
      trainHub.replaceChildren(header, searchBox, suggestionsWrap, resultsSlot, modesWrap);
    }

    if (trainLayout.input.value !== trainSearchState.query) {
      trainLayout.input.value = trainSearchState.query;
    }

    renderTrainModes(trainLayout.modesWrap);
    renderTrainSearchResults(trainLayout);

    if (!catalogCache && br?.ensureCatalog) {
      br.ensureCatalog().then(cat => {
        if (!cat || !Array.isArray(cat.disciplines) || !cat.disciplines.length) return;
        catalogCache = cat;
        if (trainLayout?.materiasWrap) renderTrainMaterias(trainLayout.materiasWrap);
        if (trainSearchState.query.trim() && trainLayout) renderTrainSearchResults(trainLayout);
      }).catch(() => {});
    }

    ensureTrainFocusCounts(profile, api, br).then(() => {
      if (trainLayout?.materiasWrap) renderTrainMaterias(trainLayout.materiasWrap);
      if (trainSearchState.query.trim() && trainLayout) renderTrainSearchResults(trainLayout);
    }).catch(() => {});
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
    exploreView = element("section", null, "pg-shell-view pg-explore-view pg-train-view pg-native-page");
    exploreView.id = "pg-train-view";
    exploreView.setAttribute("aria-label", "Treinar");
    exploreView.hidden = true;
    trainHub = element("div", null, "pg-train-hub");
    trainHub.id = "pg-train-hub";
    exploreView.append(trainHub);
    const unbeatenHost = doc.getElementById("pg-unbeaten");
    if (unbeatenHost) exploreView.append(unbeatenHost);
    const savedHost = doc.getElementById("pg-saved-view");
    if (savedHost) exploreView.append(savedHost);

    profileView = element("section", null, "pg-shell-view pg-profile-view pg-native-page");
    profileView.setAttribute("aria-label", "Perfil e configurações");
    profileView.hidden = true;

    viewsHost.append(exploreView, profileView);
    officialFrame.insertBefore(viewsHost, stage.nextSibling);
  }

  function setTrainUnbeatenScreen(screen, unbeatenHostEl) {
    if (isProgressoPage) return;
    ensureShellViews();
    if (unbeatenHostEl && unbeatenHostEl.parentNode !== exploreView) {
      exploreView.append(unbeatenHostEl);
    }
    const active = screen === "run" || screen === "end";
    const savedHostEl = doc.getElementById("pg-saved-view");
    if (active && savedHostEl) savedHostEl.hidden = true;
    const savedOpen = Boolean(savedHostEl && !savedHostEl.hidden);
    if (trainHub) trainHub.hidden = active || savedOpen;
    if (unbeatenHostEl) unbeatenHostEl.hidden = !active;
    if (!active && !savedOpen && activeTab === "treinar") updateInvictaBadge();
  }

  function setTrainSavedScreen(active, savedHostEl) {
    if (isProgressoPage) return;
    ensureShellViews();
    const hostEl = savedHostEl || doc.getElementById("pg-saved-view");
    if (hostEl && hostEl.parentNode !== exploreView) {
      exploreView.append(hostEl);
    }
    const show = Boolean(active);
    if (hostEl) hostEl.hidden = !show;
    if (trainHub) trainHub.hidden = show;
    if (!show && activeTab === "treinar") renderExplore();
  }

  function refreshTrainView() {
    if (isProgressoPage || !trainHub) return;
    if (activeTab === "treinar" && !trainHub.hidden) renderExplore();
    else if (trainHub.querySelector(".pg-train-invicta-badge")) updateInvictaBadge();
  }

  function ensureDock() {
    if (dockEl) return dockEl;
    dockEl = element("nav", null, "pg-dock");
    dockEl.setAttribute("aria-label", "Navegação principal");
    const inner = element("div", null, "pg-dock-inner");
    dockEl.append(inner);

    const routes = [
      { id: "treinar", label: "Treinar", icon: filled => (ICONS.target ? ICONS.target(filled) : ICONS.search()) },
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
        if (r.id === "treinar" && !isProgressoPage) {
          if (doc.body.dataset.notebookActive === "1") {
            bridge()?.exitNotebook?.();
            return;
          }
          const savedHostEl = doc.getElementById("pg-saved-view");
          if (activeTab === "treinar" && savedHostEl && !savedHostEl.hidden) {
            bridge()?.closeSavedLibrary?.();
            return;
          }
        }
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
      inner.append(btn);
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
    return Boolean(
      doc.body.classList.contains("is-exam-executing") ||
      doc.body.classList.contains("is-unbeaten-executing") ||
      doc.body.classList.contains("is-recovery-executing")
    );
  }

  let refreshSimuladoHub;

  function renderSimuladoHub() {
    if (!simuladoHub || simuladoHub.hidden) return;
    if (refreshSimuladoHub) {
      refreshSimuladoHub();
      return;
    }
    const setupPanel = element("div", null, "pg-sim-tab-panel");
    setupPanel.id = "pg-sim-setup-panel";
    const header = nativeHeader({
      title: "Simulado",
      rightAction: {
        ariaLabel: "Simulado por link",
        icon: ICONS.link?.(),
        onClick: () => bridge()?.openExamLinks?.()
      }
    });
    simuladoHub.append(header, setupPanel);
    refreshSimuladoHub = () => {
      if (bridge()?.getProfile?.()?.user_id) bridge()?.openExam?.({ inShell: true, fromHub: true });
    };
    refreshSimuladoHub();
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

    const effectiveTab = doc.body.dataset.notebookActive === "1" ? "treinar" : activeTab;

    dockEl.querySelectorAll(".pg-dock-item").forEach(btn => {
      const id = btn.dataset.dockTab;
      const isActive = id === effectiveTab;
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
        btn.setAttribute("aria-label", saved ? "Simulado, prova em andamento" : "Simulado");
      } else if (id === "progresso") ico.replaceChildren(ICONS.chart(isActive));
      else if (id === "treinar") ico.replaceChildren(ICONS.target ? ICONS.target(isActive) : ICONS.search());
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

    const showExplore = !hidden && activeTab === "treinar";
    const showProfile = !hidden && activeTab === "perfil";
    const showSimulado = !hidden && activeTab === "simulado";
    const showOverlay = showExplore || showProfile || showSimulado;

    doc.body.dataset.shellTab = hidden ? "feed" : activeTab;
    officialApp?.classList.toggle("is-shell-overlay", showOverlay);

    if (viewsHost) viewsHost.hidden = !(showExplore || showProfile);
    if (exploreView) exploreView.hidden = !showExplore;
    if (profileView) profileView.hidden = !showProfile;
    if (simuladoView) simuladoView.hidden = !showSimulado;
    bridge()?.setExamRouteVisible?.(showSimulado);

    if (stage) stage.hidden = showOverlay;
    if (controls) controls.hidden = showOverlay;
    if (stories && showOverlay) stories.hidden = true;
    else if (stories && !showOverlay && activeTab === "feed") {
      // renderStories controla hidden quando no feed
    }
    if (onbProg && showOverlay) onbProg.hidden = true;

    if (showExplore && !trainHub?.hidden) renderExplore();
    if (showProfile) renderProfile();
    if (showSimulado) renderSimuladoHub();
    syncDock();
  }

  function navigate(tab, { keepUrl = false, skipFeedLoad = false } = {}) {
    const normalized = normalizeTab(tab);
    const nextTab = VALID_TABS.includes(normalized) ? normalized : "feed";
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
    const previousTab = activeTab;
    if (previousTab === "treinar" && nextTab !== "treinar") {
      bridge()?.closeUnbeaten?.();
      bridge()?.closeSavedLibrary?.();
    }
    activeTab = nextTab;
    try {
      const nextUrl = buildTabUrl(nextTab, root.location?.href);
      if (!keepUrl) root.history.replaceState(null, "", nextUrl);
    } catch (_) {}
    syncViews();
    if (nextTab === "simulado" && previousTab !== nextTab && !simuladoView?.hidden) {
      simuladoView?.focus({ preventScroll: true });
    }
    if (nextTab === "feed" && !skipFeedLoad) {
      bridge()?.ensureFeedLoaded?.();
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
      attributeFilter: ["open", "hidden", "class", "data-exam-active", "data-unbeaten-active", "data-notebook-active"]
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
      if (activeTab === "simulado") {
        sync();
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
    if (activeTab === "treinar" && !trainHub?.hidden) renderExplore();
    if (activeTab === "perfil") renderProfile();
    if (activeTab === "simulado" && !simuladoView?.hidden) renderSimuladoHub();
  });
  root.addEventListener("papiragram:saved-count-updated", event => {
    const uid = event?.detail?.userId;
    const count = event?.detail?.savedCount;
    if (uid && count != null) savedCountByUser.set(uid, Math.max(0, Number(count) || 0));
    if (activeTab === "treinar" && !trainHub?.hidden && trainLayout?.modesWrap) {
      renderTrainModes(trainLayout.modesWrap);
    }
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
    setTrainUnbeatenScreen,
    setTrainSavedScreen,
    refreshTrainView,
    sync,
    syncDock,
    getActiveTab: () => activeTab
  });

  if (typeof module === "object" && module.exports) {
    module.exports = pg.shell;
  }
})(typeof window !== "undefined" ? window : globalThis);
