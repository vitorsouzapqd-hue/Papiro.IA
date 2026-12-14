(function (root) {
  "use strict";

  function createOfficialFeed(ctx) {
    const contracts = (typeof require === "function" ? require("./papiragram-contracts.js") : root.mhPapiragramContracts) || {};
    const uiKit = root.Papiragram?.uiKit || {};
    const { element, ICONS, number, applyAvatarStyle, applyDisciplineAvatar, disciplineInitials, haptic, playFeedbackSound, spawnXpPop } = uiKit;
    const { api, study, state, onbMod } = ctx;
    const analytics = root.Papiragram?.analytics;
    const outbox = root.Papiragram?.offlineQueue;
    const engine = root.Papiragram?.feedEngine;
    const adaptive = engine.createAdaptiveQueue(api, analytics);
    const sessionHistory = engine.createSessionHistory ? engine.createSessionHistory(20) : {
      push: () => {}, back: () => null, forward: () => null, canGoBack: () => false,
      canGoForward: () => false, isAtStart: () => true, clear: () => {}
    };
    const modes = { browse: "Todos", saved: "Salvos", light_review: "Revisão Leve" };
    let inFlightSubmit = false;
    let nextExplorePage = null;
    let feedRevision = 0;
    let achievementSession = null;
    let lastAchievementActivity = 0;
    let achievementFilter = root.Papiragram?.generateClientEventId?.();
    let mixCursor = 0;
    const mixOffsets = new Map();
    const streakAccountInit = null;
    const stagedIds = new Set();
    const batchDisciplines = [];
    const MAX_FETCH_ATTEMPTS = 3;
    let streakAccount = streakAccountInit;
    let answerStreak = 0;
    const notifyCombo = msg => {
      if (!msg) return;
      if (typeof ctx.showCombo === "function") ctx.showCombo(msg);
      else root.Papiragram?.celebrations?.showComboToast?.(msg);
    };
    const hitTracker = root.Papiragram?.celebrations?.createHitStreakTracker
      ? root.Papiragram.celebrations.createHitStreakTracker({ onMilestone: (_s, msg) => notifyCombo(msg) })
      : {
          record(correct, { account } = {}) {
            if (account !== undefined && account !== streakAccount) {
              streakAccount = account;
              answerStreak = 0;
            }
            answerStreak = correct === true ? answerStreak + 1 : 0;
            const fallbackMap = root.Papiragram?.celebrations?.HIT_STREAK_MESSAGES;
            const raw = fallbackMap && Object.hasOwn(fallbackMap, answerStreak) ? fallbackMap[answerStreak] : null;
            const msg = typeof raw === "string" ? raw : null;
            if (msg) notifyCombo(msg);
            return { streak: answerStreak, milestone: msg };
          },
          setStreak(val) { answerStreak = Math.max(0, Number(val) || 0); },
          getStreak() { return answerStreak; }
        };
    const flashcardRhythm = { lastWasFlashcard: false, objectiveRun: 0 };
    let focusCountsCache = null;
    const quotaProbes = new Set();
    const expandedFocusDiscs = new Set();
    let searchWired = false;
    let searchDebounce = null;
    let searchAbort = null;
    let searchOpenQuery = "";
    let activeSearchRunner = null;
    let savedCustomPage = null;
    let disposeFilterModal = null;

    function isLocallyReported(cardId) {
      return Boolean(cardId && root.Papiragram?.reports?.isCardReported?.(cardId));
    }

    function markItemShown(item) {
      if (!item?.card?.id || item._shownRecorded) return false;
      if (item._feedRevision != null && item._feedRevision !== feedRevision) return false;
      item._shownRecorded = true;
      const adaptiveMode = state.feedSource === "for_you" && !state.onboarding && !item.visitorChallenge && !item.challenge;
      item.adaptivePosition = adaptive.shown(item.card, adaptiveMode);
      return true;
    }

    function triggerItemShown(item) {
      if (!item?.card?.id || item._shownRecorded) return false;
      if (typeof ctx.triggerCardShown === "function" && ctx.triggerCardShown(item)) return true;
      return markItemShown(item);
    }

    function resolvePreferredBoards(profile) {
      const normalize = engine.normalizeBoardName || (v => String(v || "").trim().toUpperCase());
      if (Array.isArray(profile?.access?.boards)) {
        return profile.access.boards.map(normalize).filter(Boolean);
      }
      try {
        const raw = JSON.parse(root.localStorage?.getItem("mh-estudos-papiragram-preferred-boards-v1") || "[]");
        return Array.isArray(raw) ? raw.map(normalize).filter(Boolean) : [];
      } catch (_) {
        return [];
      }
    }

    function hasCustomFilters() {
      return Boolean(
        state.feedSource === "explore" && (
          state.page.mode !== "browse" ||
          state.page.difficultyTier ||
          (state.page.bancas && state.page.bancas.length) ||
          state.page.disciplineId ||
          state.page.nodeId ||
          (state.page.disciplineIds && state.page.disciplineIds.length) ||
          (state.page.nodeIds && state.page.nodeIds.length)
        )
      );
    }

    const DISCIPLINE_SHORT_BY_SLUG = Object.freeze({
      "lingua-portuguesa": "Portug",
      "direito-constitucional": "D. Const",
      "direito-administrativo": "D. Admin",
      "direito-penal": "D. Penal",
      "processo-penal": "Proc. Penal",
      "raciocinio-logico": "Rac. Lóg",
      "informatica": "Inform",
      "direitos-humanos": "D. Hum",
      "direitos-pcd": "D. PcD",
      "direito-do-trabalho": "D. Trab",
      "processo-do-trabalho": "Proc. Trab",
      "administracao": "Admin",
      "orcamento-publico": "Orçam",
      "direito-civil": "D. Civil",
      "processo-civil": "Proc. Civil",
      "direito-tributario": "D. Trib",
      "direito-previdenciario": "D. Prev",
      "direito-ambiental": "D. Amb",
      "legislacao-interna-trt": "Leg. TRT",
      "legislacao-trt8": "Leg. TRT8",
      "legislacao-trt4": "Leg. TRT4",
      "legislacao-de-transito": "Trânsito",
      "redacao": "Redação",
      "contabilidade-geral": "Contab"
    });
    const DISCIPLINE_SHORT_BY_NAME = Object.freeze({
      "linguaportuguesa": "Portug",
      "direitoconstitucional": "D. Const",
      "direitoadministrativo": "D. Admin",
      "direitopenal": "D. Penal",
      "processopenal": "Proc. Penal",
      "raciociniologico": "Rac. Lóg",
      "informatica": "Inform",
      "direitoshumanos": "D. Hum",
      "direitosdaspessoascomdeficiencia": "D. PcD",
      "direitodotrabalho": "D. Trab",
      "direitoprocessualdotrabalho": "Proc. Trab",
      "administracao": "Admin",
      "orcamentopublico": "Orçam",
      "direitocivil": "D. Civil",
      "processocivil": "Proc. Civil",
      "direitotributario": "D. Trib",
      "direitoprevidenciario": "D. Prev",
      "redacaoimbativel": "Redação",
      "contabilidadegeral": "Contab"
    });

    function storyShortLabel(name, slug) {
      if (slug && DISCIPLINE_SHORT_BY_SLUG[slug]) return DISCIPLINE_SHORT_BY_SLUG[slug];
      const key = String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
      if (DISCIPLINE_SHORT_BY_NAME[key]) return DISCIPLINE_SHORT_BY_NAME[key];
      const words = String(name || "").split(/\s+/).filter(Boolean);
      if (!words.length) return "Matéria";
      const first = words[0];
      if (/^direito$/i.test(first) && words[1]) return "D. " + words[1].slice(0, 5);
      return first.slice(0, 8);
    }

    function activeCycleIds() {
      const cycleApi = root.Papiragram?.cycle;
      const allNodes = study.allNodes ? study.allNodes() : [];
      const disciplines = allNodes.filter(n => n.level === 1 && n.is_active !== false);
      const snap = analytics?.getSnapshot?.() || null;
      const publishedIds = snap?.disciplines?.map(d => d.id) || [...new Set(study.topics().map(t => t.discipline_id))];

      const fallbackList = disciplines.filter(d => !snap || publishedIds.includes(d.id));
      if (!cycleApi) return fallbackList.map(d => d?.id || d).filter(Boolean);
      return cycleApi.resolveActiveIds(fallbackList, publishedIds, ctx.getProfile()?.user_id);
    }

    function renderStories(guestDisciplines = null) {
      const { storiesBar, subbar } = ctx.dom;
      if (!storiesBar) return;
      const guestMode = guestDisciplines !== null;
      const profile = ctx.getProfile();
      const personalized = state.feedSource === "explore";
      if (!guestMode && (!profile || state.onboarding || state.focus || (!personalized && state.feedSource !== "for_you") || ctx.dom.app.classList.contains("is-setting-up") || ctx.dom.app.classList.contains("is-auth"))) {
        storiesBar.hidden = true;
        if (subbar) subbar.classList.remove("has-stories");
        return;
      }
      const cycleIds = guestMode ? [] : activeCycleIds();
      const cycleSet = new Set(cycleIds);
      const allNodeIds = study.allNodes ? study.allNodes().filter(n => n.level === 1 && n.is_active !== false).map(n => n.id) : [];
      const published = analytics?.getSnapshot()?.disciplines;
      const baseIds = published ? published.map(d => d.id) : allNodeIds;
      const selected = new Set([...(state.page.disciplineIds || []), state.page.disciplineId].filter(Boolean));
      const discIds = guestMode ? guestDisciplines.map(d => d.id)
        : personalized ? baseIds : baseIds.filter(id => cycleSet.has(id));
      const guestById = new Map((guestDisciplines || []).map(d => [d.id, d]));
      const guestNotice = () => ctx.showToast("Convidados não podem selecionar um feed personalizado. Cadastre-se Grátis");
      const existing = new Map([...storiesBar.children].map(button => [button.dataset.storyKey, button]));
      const items = [];
      const addChip = (label, abbr, active, onClick, isCycleChip = false, avatarKey = null, iconEl = null, avatarUrl = null, key = label) => {
        const previous = existing.get(key);
        if (previous) {
          previous.classList.toggle("is-active", active);
          previous.setAttribute("aria-pressed", String(active));
          previous.onclick = onClick;
          existing.delete(key);
          items.push(previous);
          return;
        }
        const btn = element("button", null, "pg-story-chip" + (active ? " is-active" : "") + (isCycleChip ? " is-cycle-chip" : ""));
        btn.dataset.storyKey = key;
        btn.type = "button";
        btn.setAttribute("aria-pressed", String(active));
        const ring = element("span", null, "pg-story-ring");
        const av = element("span", null, "pg-story-av" + (isCycleChip ? " is-saved-av" : ""));
        if (iconEl) av.append(iconEl);
        else {
          av.textContent = abbr;
          if (avatarKey) applyDisciplineAvatar(av, avatarKey, null, avatarUrl);
        }
        ring.append(av);
        btn.append(ring, element("span", label, "pg-story-lbl"));
        btn.onclick = onClick;
        items.push(btn);
      };

      addChip("Personalizado", "", false, guestMode ? guestNotice : openCycle, true, null, (ICONS.sparkles || ICONS.stories)());

      addChip("Mistura", "ALL", !guestMode && state.feedSource === "for_you", guestMode ? guestNotice : () => {
        if (state.feedSource !== "for_you") switchFeed("for_you");
        else ctx.triggerRouletteShuffle("Mistura atualizada!");
      }, false, "Mistura");

      for (const dId of discIds) {
        const dNode = guestById.get(dId) || study.node(dId);
        const dName = dNode?.name || "Matéria";
        const active = !guestMode && personalized && selected.has(dId);
        addChip(storyShortLabel(dName, dNode?.slug), disciplineInitials(dName), active, guestMode ? guestNotice : () => {
          if (ctx.isBusy()) return;
          const topics = study.allTopics?.() || study.topics();
          if (profile?.access?.freemium && !profile?.is_pro) return ctx.block("PRO_REQUIRED");
          const inTempMode = state.page.mode === "saved" || state.page.mode === "light_review";
          const keepPersonalized = personalized && !inTempMode;
          const nodeIds = new Set(keepPersonalized ? state.page.nodeIds || [] : []);
          const disciplines = keepPersonalized ? new Set(selected) : new Set();
          for (const topic of topics) {
            if (active && topic.discipline_id === dId) nodeIds.delete(topic.node_id);
            else if (!active && topic.discipline_id === dId && nodeIds.size) nodeIds.add(topic.node_id);
          }
          if (active) disciplines.delete(dId);
          else disciplines.add(dId);
          savedCustomPage = null;
          state.page = { ...state.page, mode: keepPersonalized ? state.page.mode : "browse",
            disciplineId: disciplines.size === 1 && !nodeIds.size ? [...disciplines][0] : null,
            nodeId: nodeIds.size === 1 && disciplines.size === 1 ? [...nodeIds][0] : null,
            disciplineIds: [...disciplines], nodeIds: [...nodeIds], offset: 0 };
          switchFeed("explore");
        }, false, dNode?.slug || dName, null, dNode?.avatar_url, dId);
      }

      for (const obsolete of existing.values()) obsolete.remove();
      items.forEach((item, index) => {
        const atIndex = storiesBar.children[index];
        if (atIndex !== item) storiesBar.insertBefore(item, atIndex || null);
      });
      storiesBar.hidden = false;
      if (subbar) subbar.classList.add("has-stories");
    }

    function describeExploreFilter() {
      const parts = [];
      if (state.page.mode === "saved") parts.push("Salvos");
      else if (state.page.mode === "errors") parts.push("Caderno de Erros");
      else if (state.page.mode === "light_review") parts.push("Revisão Leve");
      if (state.page.bancas?.length) parts.push(state.page.bancas.join(", "));
      const discIds = state.page.disciplineIds?.length ? state.page.disciplineIds : (state.page.disciplineId ? [state.page.disciplineId] : []);
      const nodeIds = state.page.nodeIds?.length ? state.page.nodeIds : (state.page.nodeId ? [state.page.nodeId] : []);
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
      return parts.join(" · ");
    }

    function renderExploreControls() {
      const current = ctx.dom.controls.querySelector(".pg-explore-strip");
      if (current) {
        current.querySelector(".pg-explore-strip-text").textContent = describeExploreFilter();
        current.querySelector(".pg-explore-strip-btn").textContent = hasCustomFilters() ? "Editar" : "Montar feed";
        renderQuotaNotice();
        return;
      }
      const strip = element("div", null, "pg-explore-strip");
      const copy = element("button", null, "pg-explore-strip-copy");
      copy.type = "button";
      copy.addEventListener("click", openFilterModal);
      const ico = element("span", null, "pg-explore-strip-ico");
      ico.append(ICONS.sliders());
      copy.append(ico, element("span", describeExploreFilter(), "pg-explore-strip-text"));
      const cta = element("button", hasCustomFilters() ? "Editar" : "Montar feed", "pg-explore-strip-btn");
      cta.type = "button";
      cta.addEventListener("click", openFilterModal);
      strip.append(copy, cta);
      ctx.dom.controls.replaceChildren(strip);
      renderQuotaNotice();
    }

    function closeFilterModal() {
      const { filterBackdrop } = ctx.dom;
      if (!filterBackdrop || filterBackdrop.hidden) return;
      filterBackdrop.hidden = true;
      disposeFilterModal?.();
      disposeFilterModal = null;
    }

    function normSearch(value) {
      return engine.normalizeSearchText
        ? engine.normalizeSearchText(value)
        : String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    }

    function renderProficiencyPill(nodeId) {
      const stat = analytics?.getTopicStats?.(nodeId);
      return stat ? root.Papiragram.charts.renderProficiencyBadge(stat.proficiency_level, { showLabel: true, size: 14 })
        : root.document.createDocumentFragment();
    }

    function seedCountsFromSnapshot() {
      const counts = new Map();
      const snap = analytics?.getSnapshot?.();
      for (const disc of (snap?.disciplines || [])) {
        for (const t of (disc.topics || [])) {
          if (t.node_id && Number.isFinite(Number(t.catalog_total))) {
            counts.set(t.node_id, { card_count: Number(t.catalog_total), question_count: Number(t.catalog_total) });
          }
        }
      }
      return counts;
    }

    async function loadFocusCountsDetailed() {
      const uid = ctx.getProfile?.()?.user_id || "";
      if (focusCountsCache && focusCountsCache.userId === uid && Date.now() - focusCountsCache.ts < 60_000) {
        return focusCountsCache;
      }
      if (typeof api.getFocusCatalogCounts === "function") {
        const res = await api.getFocusCatalogCounts().catch(() => null);
        if (res?.success === true && Array.isArray(res.counts)) {
          const byNode = new Map();
          for (const row of res.counts) {
            if (row?.node_id) {
              byNode.set(row.node_id, {
                card_count: Number(row.card_count || 0),
                question_count: Number(row.question_count ?? row.card_count ?? 0)
              });
            }
          }
          focusCountsCache = { userId: uid, ts: Date.now(), byNode, valid: true };
          return focusCountsCache;
        }
      }
      return { userId: uid, ts: Date.now(), byNode: seedCountsFromSnapshot(), valid: false };
    }

    async function loadFocusCounts() {
      const detailed = await loadFocusCountsDetailed();
      return detailed.byNode;
    }

    async function ensureTaxonomyCatalog() {
      let nodes = (typeof study.allNodes === "function" ? study.allNodes() : []).filter(n => n && n.is_active !== false);
      if (!nodes.length && typeof api.listTaxonomyNodes === "function") {
        const collected = [];
        let failed = false;
        for (let offset = 0; ; offset += 100) {
          const page = await api.listTaxonomyNodes({ limit: 100, offset }).catch(() => { failed = true; return null; });
          if (!page) break;
          collected.push(...page);
          if (page.length < 100) break;
        }
        if (failed && !collected.length) return null;
        nodes = collected.filter(n => n && n.is_active !== false);
      }
      nodes = root.Papiragram.orderTaxonomyTree(nodes);
      const nodeMap = new Map(nodes.map(n => [n.id, n]));
      const parents = new Set(nodes.map(n => n.parent_id).filter(Boolean));
      const rootDisciplineId = node => {
        let cur = node;
        while (cur?.parent_id && nodeMap.has(cur.parent_id)) cur = nodeMap.get(cur.parent_id);
        return cur?.id || null;
      };
      const disciplines = nodes.filter(n => n.level === 1 || !n.parent_id);
      const topicsByDiscipline = new Map(disciplines.map(d => [d.id, []]));
      const leafTopics = [];
      for (const n of nodes) {
        if (parents.has(n.id)) continue;
        const dId = rootDisciplineId(n);
        if (!dId || dId === n.id) continue;
        const enriched = { ...n, discipline_id: dId, displayTitle: n.title || n.name || "Assunto" };
        if (!topicsByDiscipline.has(dId)) topicsByDiscipline.set(dId, []);
        topicsByDiscipline.get(dId).push(enriched);
        leafTopics.push(enriched);
      }
      return { nodeMap, disciplines, topicsByDiscipline, leafTopics };
    }

    function renderQuotaNotice() {
      const controls = ctx.dom.controls;
      const snapshot = analytics?.getSnapshot();
      const focusId = state.focus?.nodeId;
      const isStory = state.feedSource === "explore" && state.page.mode === "browse";
      const nodeIds = new Set([state.page.nodeId, ...(state.page.nodeIds || [])].filter(Boolean));
      const disciplineIds = new Set([state.page.disciplineId, ...(state.page.disciplineIds || [])].filter(Boolean));
      const focusNodes = focusId ? [focusId] : [...new Set((state.focus?.prefetchedCards || [])
        .map(card => card.primary_node_id).filter(Boolean))];
      const focused = focusNodes.map(id => analytics?.getTopicStats(id));
      if (isStory) {
        for (const d of snapshot?.disciplines || []) {
          focused.push(...d.topics.filter(t => nodeIds.size ? nodeIds.has(t.node_id) : disciplineIds.has(d.id)));
        }
      }
      const show = focused.length > 0 && focused.every(topic => engine.topicCapped(snapshot, topic));
      let notice = controls.querySelector(".pg-focus-quota");
      if (show && !notice) {
        notice = element("p", null, "pg-focus-quota");
        notice.setAttribute("role", "status");
        controls.append(notice);
      }
      const message = show ? "Meta diária de fixação concluída · Modo treino livre" : "";
      if (notice && notice.textContent !== message) notice.textContent = message;
      if (notice) notice.hidden = !show;
    }

    function renderFocusControls() {
      if (!state.focus || state.feedSource !== "for_you") return;
      const bar = element("div", null, "pg-focus-bar");
      bar.setAttribute("role", "region");
      bar.setAttribute("aria-label", "Modo Foco ativo");
      const pill = element("button", null, "pg-focus-pill");
      pill.type = "button";
      pill.setAttribute("aria-label", "Sair do Modo Foco: " + state.focus.label);
      pill.append(
        element("span", "Foco: " + state.focus.label, "pg-focus-pill__label"),
        element("span", " · × Limpar", "pg-focus-pill__clear")
      );
      pill.addEventListener("click", clearFocusMode);
      const editBtn = element("button", null, "pg-focus-change-btn");
      editBtn.type = "button";
      editBtn.title = "Buscar outro assunto ou lei";
      editBtn.setAttribute("aria-label", "Buscar outro assunto ou lei");
      editBtn.append(ICONS.search());
      editBtn.addEventListener("click", openSearchDrawer);
      bar.append(pill, editBtn);
      ctx.dom.controls.replaceChildren(bar);
      renderQuotaNotice();
    }

    function closeSearchDrawer() {
      const { searchBackdrop } = ctx.dom;
      if (searchAbort) { searchAbort.abort(); searchAbort = null; }
      clearTimeout(searchDebounce);
      if (searchBackdrop) searchBackdrop.hidden = true;
    }

    async function configureFocus({ nodeId = null, query = "", label = "", priorityCardId = null, prefetchedCards = [] } = {}) {
      const cleanNodeId = nodeId || null;
      const cleanQuery = String(query || "").trim();
      if (!cleanNodeId && !cleanQuery) return;
      const { nodeMap } = await ensureTaxonomyCatalog();
      const node = cleanNodeId ? nodeMap.get(cleanNodeId) : null;
      const finalLabel = String(label || node?.title || node?.name || cleanQuery || "Assunto").trim();
      state.focus = {
        type: cleanNodeId ? "node" : "query",
        nodeId: cleanNodeId,
        query: cleanQuery,
        label: finalLabel,
        priorityCardId: priorityCardId || null,
        prefetchedCards: Array.isArray(prefetchedCards) ? [...prefetchedCards] : [],
        offset: 0,
        exhausted: false
      };
      adaptive.setFocusFilter?.({
        nodeId: cleanNodeId,
        query: cleanQuery,
        label: finalLabel,
        topicMap: nodeMap
      });
    }

    async function enterFocusMode(options) {
      if (ctx.getProfile()?.access?.freemium && !ctx.getProfile().is_pro) return ctx.block("PRO_REQUIRED");
      await configureFocus(options);
      closeSearchDrawer();
      await switchFeed("for_you");
    }

    async function clearFocusMode() {
      if (!state.focus) return;
      const url = new URL(root.location.href);
      if (url.searchParams.get("foco") === "1") {
        url.searchParams.delete("node");
        url.searchParams.delete("foco");
        root.history.replaceState(root.history.state, "", url.pathname + url.search + url.hash);
      }
      state.focus = null;
      adaptive.setFocusFilter?.(null);
      await switchFeed("for_you");
    }

    function cardSnippet(card) {
      const p = card?.content_payload || {};
      const raw = p.front || p.enunciado || p.titulo || p.title || p.texto || p.pergunta || p.legenda || p.ponto_chave || "";
      const clean = String(raw).replace(/\s+/g, " ").trim();
      return clean.length > 118 ? clean.slice(0, 115) + "…" : clean;
    }

    async function openSearchDrawer() {
      const { searchBackdrop, searchInput, searchClear, searchSuggestions, searchBody, searchCloseBtn } = ctx.dom;
      if (!searchBackdrop || !searchInput || !searchBody || !state.planLoaded) return;
      if (ctx.getProfile()?.access?.freemium && !ctx.getProfile().is_pro) return ctx.block("PRO_REQUIRED");

      const cardTypeLabel = { question: "Questão", carousel: "Carrossel", short_post: "Resumo", poll: "Enquete", photo_post: "Foto" };
      let catalog = { nodeMap: new Map(), disciplines: [], topicsByDiscipline: new Map(), leafTopics: [] };
      let countsMap = seedCountsFromSnapshot();
      let remoteResults = [];
      let remoteLoading = false;

      const renderTopicRow = (topic, showDiscipline = false) => {
        const count = countsMap.get(topic.id)?.card_count || 0;
        const row = element("button", null, "pg-search-topic-row");
        row.type = "button";
        const left = element("span", null, "pg-search-topic-main");
        left.append(element("span", topic.displayTitle, "pg-search-topic-name"));
        if (showDiscipline) {
          const dName = catalog.nodeMap.get(topic.discipline_id)?.name || "";
          if (dName) left.append(element("span", dName, "pg-search-topic-sub"));
        }
        const right = element("span", null, "pg-search-topic-meta");
        const countEl = element("span", number(count) + (count === 1 ? " card" : " cards"), "pg-search-topic-count" + (count === 0 ? " is-zero" : ""));
        right.append(countEl, renderProficiencyPill(topic.id));
        row.append(left, right);
        row.addEventListener("click", () => enterFocusMode({ nodeId: topic.id, label: topic.displayTitle }));
        return row;
      };

      const renderDrawerBody = () => {
        const rawQuery = searchOpenQuery.trim();
        const q = normSearch(rawQuery);
        if (searchClear) searchClear.hidden = !rawQuery;
        if (searchSuggestions) searchSuggestions.hidden = Boolean(rawQuery);
        searchBody.replaceChildren();

        if (q) {
          const actionSec = element("section", null, "pg-search-sec");
          const actionBtn = element("button", null, "pg-search-focus-cta");
          actionBtn.type = "button";
          const ctaTitle = remoteLoading
            ? "Focar em \"" + rawQuery + "\" (buscando cards…)"
            : "Focar em \"" + rawQuery + "\" · " + number(remoteResults.length) + (remoteResults.length === 1 ? " card" : " cards");
          actionBtn.append(ICONS.search(), element("span", ctaTitle));
          actionBtn.addEventListener("click", () => enterFocusMode({
            query: rawQuery,
            label: rawQuery,
            prefetchedCards: remoteResults
          }));
          actionSec.append(actionBtn);
          searchBody.append(actionSec);

          const matchingTopics = catalog.leafTopics.filter(t => {
            const dName = catalog.nodeMap.get(t.discipline_id)?.name || "";
            return normSearch(t.displayTitle).includes(q) || normSearch(dName).includes(q);
          }).slice(0, 12);

          if (matchingTopics.length) {
            const sec = element("section", null, "pg-search-sec");
            sec.append(element("h3", "Assuntos encontrados (" + number(matchingTopics.length) + ")", "pg-filter-sec-title"));
            const list = element("div", null, "pg-search-topic-list");
            for (const topic of matchingTopics) list.append(renderTopicRow(topic, true));
            sec.append(list);
            searchBody.append(sec);
          }

          const cardsSec = element("section", null, "pg-search-sec");
          cardsSec.append(element("h3", "Leis, artigos e enunciados", "pg-filter-sec-title"));
          if (remoteLoading) {
            cardsSec.append(element("p", "Buscando por assunto, lei e palavra-chave…", "pg-search-status"));
          } else if (remoteResults.length) {
            const list = element("div", null, "pg-search-card-list");
            for (const card of remoteResults.slice(0, 25)) {
              const itemBtn = element("button", null, "pg-search-card-row");
              itemBtn.type = "button";
              const top = element("div", null, "pg-search-card-top");
              const tName = catalog.nodeMap.get(card.primary_node_id)?.name || "";
              const dName = catalog.nodeMap.get(card.discipline_id)?.name || "";
              top.append(
                element("span", cardTypeLabel[card.card_type] || "Card", "pg-search-card-type"),
                element("span", [dName, tName].filter(Boolean).join(" · ") || root.Papiragram.brand.BRAND_NAME, "pg-search-card-path")
              );
              const snippet = element("p", cardSnippet(card), "pg-search-card-snippet");
              itemBtn.append(top, snippet);
              if (Array.isArray(card.legal_refs) && card.legal_refs.length) {
                const refsWrap = element("div", null, "pg-search-card-refs");
                for (const ref of card.legal_refs.slice(0, 3)) {
                  refsWrap.append(element("span", ref, "pg-search-ref-chip"));
                }
                itemBtn.append(refsWrap);
              }
              itemBtn.addEventListener("click", () => enterFocusMode({
                query: rawQuery,
                label: rawQuery,
                priorityCardId: card.id,
                prefetchedCards: remoteResults
              }));
              list.append(itemBtn);
            }
            cardsSec.append(list);
          } else if (!matchingTopics.length) {
            const empty = element("div", null, "pg-filter-empty");
            empty.append(element("p", "Nenhum assunto, lei ou card encontrado para \"" + rawQuery + "\"."));
            cardsSec.append(empty);
          } else {
            cardsSec.append(element("p", "Nenhum card extra encontrado fora dos assuntos acima.", "pg-search-status"));
          }
          searchBody.append(cardsSec);
          return;
        }

        const headerRow = element("div", null, "pg-filter-sec-head");
        headerRow.append(
          element("h3", "Todas as disciplinas (" + number(catalog.disciplines.length) + ")", "pg-filter-sec-title"),
          element("span", number(catalog.leafTopics.length) + " assuntos", "pg-search-total-meta")
        );
        const accList = element("div", null, "pg-filter-disc-list");
        for (const disc of catalog.disciplines) {
          const dTopics = catalog.topicsByDiscipline.get(disc.id) || [];
          const dCards = dTopics.reduce((sum, t) => sum + (countsMap.get(t.id)?.card_count || 0), 0);
          const isOpen = expandedFocusDiscs.has(disc.id);
          const dName = disc.title || disc.name || "Disciplina";

          const card = element("div", null, "pg-filter-disc" + (isOpen ? " is-open" : ""));
          const toggleBtn = element("button", null, "pg-filter-disc-toggle pg-search-disc-toggle");
          toggleBtn.type = "button";
          toggleBtn.setAttribute("aria-expanded", String(isOpen));
          const av = element("span", disciplineInitials(dName), "pg-filter-disc-av");
          applyDisciplineAvatar(av, dName, disc.slug, disc.avatar_url);
          const meta = element("span", null, "pg-filter-disc-meta");
          meta.append(
            element("span", dName, "pg-filter-disc-title"),
            element("span", number(dTopics.length) + " assuntos · " + number(dCards) + " cards", "pg-filter-disc-count")
          );
          const chev = element("span", null, "pg-filter-disc-chev");
          chev.append(ICONS.chevronDown());
          toggleBtn.append(av, meta, chev);
          toggleBtn.addEventListener("click", () => {
            if (expandedFocusDiscs.has(disc.id)) expandedFocusDiscs.delete(disc.id);
            else expandedFocusDiscs.add(disc.id);
            renderDrawerBody();
          });
          card.append(toggleBtn);
          if (isOpen) {
            const tList = element("div", null, "pg-search-topic-list");
            for (const topic of dTopics) tList.append(renderTopicRow(topic, false));
            card.append(tList);
          }
          accList.append(card);
        }
        searchBody.append(headerRow, accList);
      };

      const runSearch = async raw => {
        searchOpenQuery = raw;
        const clean = raw.trim();
        if (searchAbort) { searchAbort.abort(); searchAbort = null; }
        if (!clean) {
          remoteResults = [];
          remoteLoading = false;
          renderDrawerBody();
          return;
        }
        remoteLoading = true;
        renderDrawerBody();
        const ctrl = typeof AbortController === "function" ? new AbortController() : null;
        searchAbort = ctrl;
        try {
          let cards = [];
          if (typeof api.searchFocusCards === "function") {
            const res = await api.searchFocusCards({ query: clean, limit: 30, signal: ctrl?.signal });
            if (res?.success && Array.isArray(res.cards)) cards = res.cards;
          } else if (typeof api.listApprovedCards === "function") {
            const rawCards = await api.listApprovedCards({ limit: 50, signal: ctrl?.signal });
            cards = engine.filterCardsByFocus
              ? engine.filterCardsByFocus(rawCards, { query: clean, topicMap: catalog.nodeMap })
              : rawCards;
          }
          if (searchAbort === ctrl) {
            remoteResults = cards;
            remoteLoading = false;
            renderDrawerBody();
          }
        } catch (err) {
          if (err?.name === "AbortError") return;
          if (searchAbort === ctrl) {
            remoteResults = [];
            remoteLoading = false;
            renderDrawerBody();
          }
        }
      };

      if (!searchWired) {
        searchWired = true;
        if (searchSuggestions) {
          const tips = ["art. 5º", "8.112", "14.133", "súmula"];
          searchSuggestions.replaceChildren(...tips.map(term => {
            const chip = element("button", term, "pg-search-suggestion-chip");
            chip.type = "button";
            chip.addEventListener("click", () => {
              searchInput.value = term;
              clearTimeout(searchDebounce);
              activeSearchRunner?.(term);
            });
            return chip;
          }));
        }
        searchInput.addEventListener("input", () => {
          const val = searchInput.value;
          searchOpenQuery = val;
          clearTimeout(searchDebounce);
          if (!val.trim()) {
            activeSearchRunner?.("");
            return;
          }
          searchDebounce = setTimeout(() => activeSearchRunner?.(val), 250);
        });
        searchClear?.addEventListener("click", () => {
          searchInput.value = "";
          clearTimeout(searchDebounce);
          activeSearchRunner?.("");
          searchInput.focus({ preventScroll: true });
        });
      }
      activeSearchRunner = runSearch;

      searchOpenQuery = searchInput.value || "";
      searchBody.replaceChildren(element("p", "Carregando disciplinas e assuntos…", "pg-search-status"));
      searchBackdrop.hidden = false;
      searchInput.focus({ preventScroll: true });

      const [taxonomy] = await Promise.all([ensureTaxonomyCatalog(), analytics?.load()?.catch(() => null)]);
      catalog = taxonomy;
      renderDrawerBody();
      if (searchOpenQuery.trim()) runSearch(searchOpenQuery);
      loadFocusCounts().then(updated => {
        countsMap = updated;
        if (!searchBackdrop.hidden && !searchOpenQuery.trim()) renderDrawerBody();
      }).catch(() => {});
      searchCloseBtn?.setAttribute("aria-controls", "pg-search-backdrop");
    }

    function openFilterModal() {
      const { filterBackdrop, filterBody, filterFooter, filterCloseBtn } = ctx.dom;
      const profile = ctx.getProfile();
      if (!filterBackdrop?.hidden || !filterBody || !filterFooter || !state.planLoaded) return;
      if (profile?.access?.freemium && !profile?.is_pro) return ctx.block("PRO_REQUIRED");
      const opener = root.document.activeElement;
      const controller = new AbortController();

      const allCatalog = (typeof study.allTopics === "function" ? study.allTopics() : study.topics()) || [];
      const topicMeta = new Map(allCatalog.map(t => [t.node_id, t]));
      const pageSeed = (savedCustomPage && (state.page.mode === "saved" || state.page.mode === "light_review"))
        ? savedCustomPage
        : state.page;
      let draftMode = pageSeed.mode || "browse";
      let draftTier = pageSeed.difficultyTier || "";
      const draftBancas = new Set(
        (pageSeed.bancas || [])
          .map(b => (engine.normalizeBoardName ? engine.normalizeBoardName(b) : String(b || "").trim().toUpperCase()))
          .filter(Boolean)
      );
      let searchQuery = "";
      const selectedNodes = new Set(pageSeed.nodeIds);
      if (pageSeed.nodeId) selectedNodes.add(pageSeed.nodeId);
      if (!selectedNodes.size) {
        const initialDiscs = new Set(pageSeed.disciplineIds);
        if (pageSeed.disciplineId) initialDiscs.add(pageSeed.disciplineId);
        for (const topic of allCatalog) {
          if (initialDiscs.has(topic.discipline_id)) selectedNodes.add(topic.node_id);
        }
      }
      const expandedDiscs = new Set();
      for (const nid of selectedNodes) {
        const dId = topicMeta.get(nid)?.discipline_id;
        if (dId) expandedDiscs.add(dId);
      }

      const bancaEntries = [
        ["", "Todas"],
        ["PAPIRAGRAM", "Papiragram"],
        ["CEBRASPE", "CEBRASPE"],
        ["FGV", "FGV"],
        ["FCC", "FCC"]
      ];
      const bancaHelp = {
        "": "Combina questões de todas as bancas disponíveis no acervo.",
        PAPIRAGRAM: "Questões inéditas no estilo direto de Certo ou Errado.",
        CEBRASPE: "Assertivas de Certo ou Errado no padrão CESPE/CEBRASPE.",
        FGV: "Múltipla escolha com casos práticos e interpretação.",
        FCC: "Múltipla escolha objetiva com foco em literalidade e prazos."
      };
      const tiers = [
        ["", "Todos os estilos"], ["letra_lei", "Aquecimento"], ["lei_seca_modificada", "Caça-Pegadinha"],
        ["cebraspe", "Padrão CEBRASPE"], ["fgv", "Padrão FGV"], ["fcc_outras", "Padrão FCC"]
      ];
      const modeHelp = {
        browse: "Mistura questões inéditas, resumos visuais e bizus das matérias escolhidas.",
        saved: "Mostra apenas os cards que você salvou para revisar depois.",
        light_review: "Prioriza resumos rápidos e fixação leve para dias mais corridos."
      };
      const tierHelp = {
        "": "Combina questões de letra de lei, pegadinhas e todos os estilos de banca.",
        letra_lei: "Questões sobre o que está escrito na lei.",
        lei_seca_modificada: "Texto de lei com troca sutil de palavra ou exceção clássica de prova.",
        cebraspe: "Assertivas de Certo ou Errado com foco em interpretação e jurisprudência.",
        fgv: "Casos concretos mais densos e alternativas próximas, estilo prova pesada.",
        fcc_outras: "Cobrança objetiva de prazos, competências e literalidade."
      };
      const norm = v => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      const discIds = [...new Set(allCatalog.map(t => t.discipline_id))];
      const topicsByDiscipline = new Map(discIds.map(id => [id, []]));
      for (const topic of allCatalog) topicsByDiscipline.get(topic.discipline_id).push(topic);
      const proficiencyByNode = new Map();
      const addProficiency = disciplines => {
        for (const disc of Array.isArray(disciplines) ? disciplines : []) {
          for (const topic of Array.isArray(disc?.topics) ? disc.topics : []) {
            if (topic?.node_id && topic.proficiency_level) {
              proficiencyByNode.set(topic.node_id, topic.proficiency_level);
            }
          }
        }
      };
      addProficiency(analytics?.getSnapshot?.()?.disciplines);
      const renderTopicBadge = (slot, nodeId) => {
        if (!slot) return;
        const level = proficiencyByNode.get(nodeId) || analytics?.getTopicStats?.(nodeId)?.proficiency_level;
        const badge = level && level !== "novo"
          ? root.Papiragram?.charts?.renderProficiencyBadge?.(level, { showLabel: true, size: 14 })
          : null;
        slot.replaceChildren(...(badge ? [badge] : []));
      };
      const rendered = new Map();
      let searchFrame = null;
      const cancelPendingSearch = () => {
        if (searchFrame === null) return;
        root.cancelAnimationFrame(searchFrame);
        searchFrame = null;
      };
      disposeFilterModal = () => {
        controller.abort();
        cancelPendingSearch();
        if (opener?.isConnected) opener.focus({ preventScroll: true });
      };
      const { selectionCheck, setSelectionCheck, chipBar, actionButton } = uiKit;

      const buildPills = (titleText, items, isSelectedFn, onPick, helpMap, helpId) => {
        const sec = element("section", null, "pg-nf-sec");
        const head = element("div", null, "pg-nf-sec-head");
        head.append(element("h3", titleText, "pg-nf-sec-title"));
        let helpBox = null;
        if (helpMap) {
          const helpBtn = element("button", null, "pg-nf-help");
          const helpIcon = element("span", "?", "pg-nf-help-icon");
          helpIcon.setAttribute("aria-hidden", "true");
          helpBtn.append(helpIcon);
          helpBtn.type = "button";
          helpBtn.setAttribute("aria-expanded", "false");
          helpBtn.setAttribute("aria-controls", helpId);
          helpBtn.setAttribute("aria-label", "Entender as opções de " + titleText);
          helpBtn.title = "O que significa cada opção?";

          helpBox = element("div", null, "pg-nf-help-box");
          helpBox.id = helpId;
          helpBox.hidden = true;
          for (const [val, label] of items) {
            const desc = helpMap[val];
            if (!desc) continue;
            const item = element("p", null, "pg-nf-help-item");
            item.append(element("strong", label + ": "), document.createTextNode(desc));
            helpBox.append(item);
          }

          helpBtn.addEventListener("click", () => {
            const open = helpBox.hidden;
            helpBox.hidden = !open;
            helpBtn.setAttribute("aria-expanded", String(open));
          });
          head.append(helpBtn);
        }
        const row = chipBar({
          items: items.map(([id, label]) => ({ id, label })),
          isSelected: isSelectedFn,
          ariaLabel: titleText,
          onSelect: onPick
        });
        sec.append(head, row);
        if (helpBox) sec.append(helpBox);
        return { sec, bar: row };
      };

      const modeSec = buildPills("Tipo de conteúdo", Object.entries(modes), val => draftMode === val, val => { draftMode = val; syncOptionPills(); }, modeHelp, "pg-nf-mode-help");
      const bancaSec = buildPills("Bancas", bancaEntries, val => val ? draftBancas.has(val) : draftBancas.size === 0, val => {
        if (!val) draftBancas.clear();
        else if (draftBancas.has(val)) draftBancas.delete(val);
        else draftBancas.add(val);
        syncOptionPills();
      }, bancaHelp, "pg-nf-banca-help");
      const tierSec = buildPills("Estilo de cobrança", tiers, val => draftTier === val, val => { draftTier = val; syncOptionPills(); }, tierHelp, "pg-nf-tier-help");

      const discSec = element("section", null, "pg-nf-sec pg-nf-sec-disc");
      const discHead = element("div", null, "pg-nf-sec-head");
      discHead.append(element("h3", "Matérias e tópicos", "pg-nf-sec-title"));

      const searchWrap = element("div", null, "pg-native-search pg-nf-search");
      const searchIco = element("span", null, "pg-native-search-ico");
      searchIco.setAttribute("aria-hidden", "true");
      searchIco.append(ICONS.search());
      const searchInput = element("input", null, "pg-native-search-input");
      searchInput.type = "search";
      searchInput.placeholder = "Buscar matéria ou tópico";
      searchInput.autocomplete = "off";
      searchInput.setAttribute("aria-label", "Buscar matéria ou tópico");
      const searchClear = element("button", "×", "pg-native-search-clear");
      searchClear.type = "button";
      searchClear.setAttribute("aria-label", "Limpar busca");
      searchClear.hidden = true;
      searchWrap.append(searchIco, searchInput, searchClear);

      const discList = element("div", null, "pg-nf-disc-list");
      discSec.append(discHead, searchWrap, discList);
      const mkDivider = () => {
        const d = element("div", null, "pg-section-divider");
        d.setAttribute("aria-hidden", "true");
        return d;
      };
      filterBody.replaceChildren(modeSec.sec, mkDivider(), bancaSec.sec, mkDivider(), tierSec.sec, mkDivider(), discSec);

      const clearBtn = actionButton({ label: "Limpar", variant: "text" });
      const applyBtn = actionButton({ label: "", variant: "primary", className: "pg-nf-apply" });
      filterFooter.replaceChildren(clearBtn, applyBtn);

      const syncOptionPills = () => {
        modeSec.bar.sync(draftMode);
        bancaSec.bar.sync(val => val ? draftBancas.has(val) : draftBancas.size === 0);
        tierSec.bar.sync(draftTier);
      };
      const syncActions = () => {
        const count = selectedNodes.size;
        applyBtn.disabled = count === 0;
        applyBtn.textContent = count
          ? "Montar feed (" + number(count) + (count === 1 ? " tópico)" : " tópicos)")
          : "Selecione ao menos 1 tópico";
      };

      const renderDiscList = (onlyDiscipline = null, focusSelector = null) => {
        if (!onlyDiscipline) { discList.replaceChildren(); rendered.clear(); }
        const q = norm(searchQuery);
        searchClear.hidden = !searchQuery;
        let renderedGroups = 0;

        for (const dId of onlyDiscipline ? [onlyDiscipline] : discIds) {
          const dNode = study.node(dId);
          const dName = dNode?.name || "Disciplina";
          const dTopics = topicsByDiscipline.get(dId);
          const discMatches = q ? norm(dName).includes(q) : false;
          const matching = q ? dTopics.filter(r => norm(study.node(r.node_id)?.name).includes(q)) : dTopics;
          const visible = q ? (matching.length ? matching : (discMatches ? dTopics : [])) : dTopics;
          if (q && !visible.length) continue;

          renderedGroups += 1;
          const isOpen = Boolean(q) || expandedDiscs.has(dId);
          const topicListId = "pg-nf-topics-" + dId;

          const group = element("div", null, "pg-nf-disc" + (isOpen ? " is-open" : ""));
          const row = element("div", null, "pg-nf-disc-row");
          const toggleBtn = element("button", null, "pg-nf-disc-main");
          toggleBtn.type = "button";
          toggleBtn.disabled = Boolean(q);
          toggleBtn.setAttribute("aria-expanded", String(isOpen));
          toggleBtn.setAttribute("aria-controls", topicListId);
          const av = element("span", disciplineInitials(dName), "ig-avatar-inner pg-nf-disc-av");
          av.setAttribute("aria-hidden", "true");
          applyDisciplineAvatar(av, dNode?.slug || dName, dName, dNode?.avatar_url);
          const meta = element("span", null, "pg-nf-disc-meta");
          const countLabel = element("span", null, "pg-nf-disc-count");
          meta.append(element("span", dName, "pg-nf-disc-title"), countLabel);
          const chevron = element("span", null, "pg-nf-chev");
          chevron.setAttribute("aria-hidden", "true");
          chevron.append(ICONS.chevronDown());
          toggleBtn.append(av, meta, chevron);
          toggleBtn.addEventListener("click", () => {
            if (expandedDiscs.has(dId)) expandedDiscs.delete(dId);
            else expandedDiscs.add(dId);
            renderDiscList(dId, ".pg-nf-disc-main");
          });

          const discCheck = element("button", null, "pg-nf-disc-check");
          discCheck.type = "button";
          discCheck.setAttribute("role", "checkbox");
          discCheck.setAttribute("aria-label", "Selecionar toda a matéria " + dName);
          const discCircle = selectionCheck("lg");
          discCheck.append(discCircle);
          const syncDiscipline = () => {
            const picked = dTopics.filter(topic => selectedNodes.has(topic.node_id)).length;
            const total = number(dTopics.length);
            countLabel.textContent = picked
              ? number(picked) + " de " + total + " selecionados"
              : total + (dTopics.length === 1 ? " tópico" : " tópicos");
            setSelectionCheck(discCheck, discCircle, picked === dTopics.length ? "all" : (picked ? "some" : "none"));
          };
          syncDiscipline();
          discCheck.addEventListener("click", () => {
            if (discCheck.getAttribute("aria-checked") === "true") {
              dTopics.forEach(topic => selectedNodes.delete(topic.node_id));
            } else {
              dTopics.forEach(topic => selectedNodes.add(topic.node_id));
              expandedDiscs.add(dId);
            }
            renderDiscList(dId, ".pg-nf-disc-check");
            syncActions();
          });

          row.append(toggleBtn, discCheck);
          group.append(row);

          const topicList = element("div", null, "pg-nf-topic-list");
          topicList.id = topicListId;
          topicList.hidden = !isOpen;
          if (isOpen) {
            for (const topicRow of visible) {
              const nodeId = topicRow.node_id;
              const tName = study.node(nodeId)?.name || "Tópico";
              const trow = element("button", null, "pg-nf-topic");
              trow.type = "button";
              trow.setAttribute("role", "checkbox");
              trow.setAttribute("aria-label", tName);
              const circle = selectionCheck("sm");
              setSelectionCheck(trow, circle, selectedNodes.has(nodeId) ? "all" : "none");
              trow.addEventListener("click", () => {
                const wasSelected = selectedNodes.has(nodeId);
                if (wasSelected) selectedNodes.delete(nodeId);
                else selectedNodes.add(nodeId);
                setSelectionCheck(trow, circle, wasSelected ? "none" : "all");
                syncDiscipline();
                syncActions();
              });
              const badgeSlot = element("span");
              badgeSlot.id = "pg-nf-proficiency-" + nodeId;
              badgeSlot.dataset.proficiencyNode = nodeId;
              trow.setAttribute("aria-describedby", badgeSlot.id);
              renderTopicBadge(badgeSlot, nodeId);
              trow.append(circle, element("span", tName, "pg-nf-topic-name"), badgeSlot);
              topicList.append(trow);
            }
          }
          group.append(topicList);
          const previous = rendered.get(dId);
          if (previous) previous.replaceWith(group);
          else discList.append(group);
          rendered.set(dId, group);
          if (focusSelector) group.querySelector(focusSelector)?.focus({ preventScroll: true });
        }

        if (!renderedGroups) {
          const empty = element("div", null, "pg-nf-empty");
          empty.append(element("p", q ? "Nenhuma matéria ou tópico encontrado para \"" + searchQuery.trim() + "\"." : "Nenhuma matéria disponível."));
          discList.append(empty);
        }
      };

      searchInput.addEventListener("input", () => {
        searchQuery = searchInput.value;
        cancelPendingSearch();
        searchFrame = root.requestAnimationFrame(() => { searchFrame = null; renderDiscList(); });
      });
      const clearSearch = () => {
        cancelPendingSearch();
        searchInput.value = searchQuery = "";
      };
      searchClear.addEventListener("click", () => { clearSearch(); renderDiscList(); searchInput.focus(); });
      clearBtn.addEventListener("click", () => {
        draftMode = "browse"; draftTier = ""; draftBancas.clear(); clearSearch();
        selectedNodes.clear(); expandedDiscs.clear();
        syncOptionPills(); renderDiscList(); syncActions();
      });
      applyBtn.addEventListener("click", () => {
        if (!selectedNodes.size) return;
        const prior = [...new Set([...(state.page.disciplineIds || []), state.page.disciplineId].filter(Boolean))].sort().join(",");
        const nodeIds = [...selectedNodes];
        const discIdsSel = [...new Set(nodeIds.map(nid => topicMeta.get(nid)?.discipline_id).filter(Boolean))];
        const disciplinesChanged = prior !== [...discIdsSel].sort().join(",");
        savedCustomPage = null;
        state.page = {
          mode: draftMode,
          disciplineId: discIdsSel.length === 1 && nodeIds.length === topicsByDiscipline.get(discIdsSel[0]).length ? discIdsSel[0] : null,
          nodeId: nodeIds.length === 1 ? nodeIds[0] : null,
          disciplineIds: discIdsSel,
          nodeIds,
          difficultyTier: draftTier || null,
          bancas: [...draftBancas],
          limit: 20,
          offset: 0
        };
        closeFilterModal();
        if (disciplinesChanged) recordAchievementEvent("personalize");
        switchFeed("explore");
      });

      syncOptionPills();
      renderDiscList();
      syncActions();
      filterBackdrop.hidden = false;
      filterBody.scrollTop = 0;
      filterCloseBtn?.focus({ preventScroll: true });

      filterBackdrop.addEventListener("keydown", event => {
        if (event.key !== "Tab") return;
        const lastButton = applyBtn.disabled ? clearBtn : applyBtn;
        if ((event.shiftKey && event.target === filterCloseBtn) || (!event.shiftKey && event.target === lastButton)) {
          event.preventDefault();
          (event.shiftKey ? lastButton : filterCloseBtn)?.focus();
        }
      }, { signal: controller.signal });

      if (typeof analytics?.loadTopicProgress === "function" && allCatalog.some(topic => !proficiencyByNode.has(topic.node_id))) {
        analytics.loadTopicProgress({
          templateId: profile.active_exam_template_id,
          signal: controller.signal
        }).then(disciplines => {
          if (controller.signal.aborted) return;
          addProficiency(disciplines);
          for (const slot of discList.querySelectorAll("[data-proficiency-node]")) {
            renderTopicBadge(slot, slot.dataset.proficiencyNode);
          }
        }).catch(() => {});
      }
    }

    async function loadFeed(source, { pendingChallenge = null, focusNodeId = null, resume = false } = {}) {
      feedRevision++;
      achievementFilter = root.Papiragram?.generateClientEventId?.();
      if (focusNodeId) await configureFocus({ nodeId: focusNodeId });
      stagedIds.clear();
      batchDisciplines.length = 0;
      ctx.onFeedReset?.();
      adaptive.setContext(ctx.getProfile());
      adaptive.setPreferredBoards?.(resolvePreferredBoards(ctx.getProfile()));
      adaptive.setActiveDisciplines?.(activeCycleIds());
      adaptive.resetCadence();
      sessionHistory.clear();
      ctx.closeNotebook?.();
      ctx.closeExam?.();
      root.document?.body?.classList?.remove("is-recovery-executing");
      root.Papiragram?.shell?.syncDock?.();
      if (source !== "explore" && savedCustomPage) {
        state.page = savedCustomPage;
        savedCustomPage = null;
      }
      if (source !== "for_you" && state.focus) {
        state.focus = null;
        adaptive.setFocusFilter?.(null);
      }
      state.feedSource = source;
      state.pending = [];
      quotaProbes.clear();
      state.recovery = null;
      state.exhausted = false;
      if (source !== "explore" || !ctx.dom.controls.querySelector(".pg-explore-strip")) {
        ctx.dom.controls.replaceChildren();
      }
      renderStories();

      if (pendingChallenge) {
        state.onboarding = false;
        state.current = pendingChallenge;
        ctx.showCurrentCard({ animate: false });
        return;
      }
      if (source === "simulado") {
        state.onboarding = false;
        state.current = null;
        ctx.openExam({ resume });
        return;
      }
      if (source === "errors") {
        state.onboarding = false;
        state.current = null;
        if (ctx.getProfile()?.access?.freemium && !ctx.getProfile()?.is_pro) return ctx.block("PRO_REQUIRED", { trigger: "virada_de_chave" });
        ctx.openNotebook();
        return;
      }
      if (source === "for_you" || source === "explore") {
        const policy = typeof api.getCatalogPolicy === "function"
          ? await api.getCatalogPolicy().catch(() => null)
          : { objective_questions_only: true, factory_v2_catalog_only: false };
        if (!policy) {
          throw new Error("Não foi possível verificar a política de catálogo.");
        }
        adaptive.setObjectiveOnly?.(policy.objective_questions_only);
      }
      if (source === "for_you") {
        const profile = ctx.getProfile();
        if (state.focus) {
          state.onboarding = false;
          renderFocusControls();
          if (Array.isArray(state.focus.prefetchedCards) && state.focus.prefetchedCards.length) {
            state.pending.push(...state.focus.prefetchedCards.map(card => ({ card })));
            state.focus.offset = state.focus.prefetchedCards.length;
          }
        } else {
          const doneOnboarding = profile && !state.initialTest && (profile.access?.onboarding_completed ||
            Number(profile.lifetime_questions_count || 0) >= Number(profile.trial_questions_limit || 10));
          if (doneOnboarding) {
            state.onboarding = false;
            if (Array.isArray(state.preloadedQueue) && state.preloadedQueue.length) {
              const [first, ...rest] = state.preloadedQueue.splice(0);
              state.pending.push({ card: first, firstCard: first.id === state.firstFocusCardId },
                ...rest.map(card => ({ card })));
              state.firstFocusCardId = null;
            }
          } else {
            const result = await api.getOnboardingSequence();
            if (!result.success) throw ctx.failure(result);
            state.onboarding = result.is_onboarding_active;
            if (!state.onboarding) state.initialTest = false;
            if (state.onboarding) {
              await onbMod.restoreSequence(result.steps, state);
            }
          }
        }
      } else {
        state.onboarding = false;
        const profile = ctx.getProfile();
        if (profile?.access?.freemium && !profile?.is_pro && (
          !["browse", "light_review"].includes(state.page.mode) || state.page.difficultyTier ||
          state.page.bancas?.length || state.page.disciplineId || state.page.nodeId ||
          state.page.disciplineIds?.length || state.page.nodeIds?.length)) {
          return ctx.block("PRO_REQUIRED", { trigger: state.page.mode === "saved" ? "caderno_cirurgico" : "filter" });
        }
        renderExploreControls();
        if (!hasCustomFilters() && !profile?.access?.freemium) {
          const backBtn = uiKit.button("Voltar para o Para Você", () => switchFeed("for_you"));
          backBtn.className = "pg-empty-link";
          ctx.panel(
            "Monte seu Feed Personalizado",
            "Você ainda não escolheu as matérias e tópicos deste feed. Selecione exatamente o que quer treinar agora para liberar suas questões sob medida.",
            uiKit.button("Montar meu feed agora", openFilterModal, true),
            [backBtn]
          );
          return;
        }
        resetExplorePager();
        const result = await nextExplorePage();
        if (!result.success) {
          if (result.code === "PRO_REQUIRED") return ctx.block("PRO_REQUIRED", result);
          throw ctx.failure(result);
        }
        const isUnfilteredBrowse = state.page.mode === "browse" && !state.page.disciplineId &&
          !state.page.nodeId && !state.page.bancas?.length && !state.page.difficultyTier &&
          !state.page.disciplineIds?.length && !state.page.nodeIds?.length;
        if (isUnfilteredBrowse && Array.isArray(result.cards) && result.cards.length) {
          ctx.saveFeedCache?.("explore", result.cards);
        }
        state.pending = result.cards.map(card => ({ card }));
        state.exhausted = !result.pagination.has_more;
      }
      await advance({ reshuffle: false, animate: false });
      // O primeiro card encerra o estado visual de login ou configuração.
      renderStories();
    }

    async function startRecovery(filters, size) {
      if (ctx.isBusy() || state.feedSource !== "errors") return;
      ctx.setBusy(true);
      try {
        state.recovery = root.Papiragram.notebook.createSession(api, filters, size);
        state.pending = [];
        state.exhausted = false;
        ctx.closeNotebook();
        root.document?.body?.classList?.add("is-recovery-executing");
        root.Papiragram?.shell?.syncDock?.();
        await advance({ animate: false });
      } catch (error) {
        state.recovery = null;
        root.document?.body?.classList?.remove("is-recovery-executing");
        root.Papiragram?.shell?.syncDock?.();
        if (error.code === "PRO_REQUIRED") ctx.block(error.code, {});
        else ctx.panel("A sessão não abriu", ctx.network, uiKit.button("Voltar ao Caderno", () => switchFeed("errors"), true));
      } finally { ctx.setBusy(false); }
    }

    async function switchFeed(source, options = {}) {
      if (ctx.isBusy()) return;
      ctx.setBusy(true);
      ctx.showStatus("");
      try {
        await loadFeed(source, options);
      } catch (_) {
        if (source === "explore") {
          const backBtn = uiKit.button("Voltar para o Para Você", () => switchFeed("for_you"));
          backBtn.className = "pg-empty-link";
          if (!hasCustomFilters()) {
            ctx.panel(
              "Monte seu Feed Personalizado",
              "Você ainda não escolheu as matérias e tópicos deste feed. Selecione o que quer treinar agora para começar.",
              uiKit.button("Montar meu feed agora", openFilterModal, true),
              [backBtn]
            );
          } else {
            ctx.panel(
              "Não deu pra abrir seu Feed Personalizado",
              "A conexão falhou ao buscar os filtros selecionados. Tente novamente ou ajuste suas matérias.",
              uiKit.button("Tentar de novo", () => switchFeed("explore"), true),
              [uiKit.button("Ajustar filtros", openFilterModal), backBtn]
            );
          }
        } else {
          ctx.panel("O feed não abriu", ctx.network, uiKit.button("Tentar de novo", () => switchFeed(source), true));
        }
      } finally { ctx.setBusy(false); }
    }

    async function fillMixedQueue(cards, excludeIds) {
      const cycle = activeCycleIds();
      const allowed = new Set(cycle);
      const eligible = cards.filter(card => !excludeIds.has(card.id) && (!cycle.length || allowed.has(card.discipline_id)));
      const represented = new Set(eligible.map(card => card.discipline_id));
      const missing = Math.min(4, cycle.length) - represented.size;
      if (missing <= 0) return eligible;
      const offset = mixCursor++ % cycle.length;
      const others = [...cycle.slice(offset), ...cycle.slice(0, offset)]
        .filter(id => !represented.has(id)).slice(0, missing + 1);
      const extra = await Promise.all(others.map(async disciplineId => {
        const offset = mixOffsets.get(disciplineId) || 0;
        const fetcher = typeof api.getCatalogSupplementCards === "function"
          ? api.getCatalogSupplementCards({ disciplineId, excludeIds: [...excludeIds], limit: 24 })
          : api.listApprovedCards({ disciplineId, limit: 24, offset });
        const page = await fetcher.catch(() => null);
        if (!page) return [];
        const available = page.filter(card => !excludeIds.has(card.id)).slice(0, 3);
        if (!available.length) mixOffsets.set(disciplineId, page.length < 24 ? 0 : offset + 24);
        return available;
      }));
      const supplement = extra.flat();
      if (!supplement.length) return eligible;
      const counts = new Map();
      return [...eligible, ...supplement].filter(card => {
        const count = counts.get(card.discipline_id) || 0;
        counts.set(card.discipline_id, count + 1);
        return count < 4;
      });
    }

    async function pullSingleItem({ reshuffle = false } = {}) {
      const adaptiveMode = state.feedSource === "for_you" && !state.onboarding;
      let fallbackPick = null;

      for (let attempt = 0; attempt < MAX_FETCH_ATTEMPTS; attempt++) {
        if (state.recovery && !state.pending.length && !state.exhausted) {
          state.pending = (await state.recovery.nextPage()).filter(
            entry => entry?.card?.id && !isLocallyReported(entry.card.id) && !stagedIds.has(entry.card.id)
          );
          state.exhausted = !state.pending.length;
        }

        state.pending = state.pending.filter(entry =>
          entry?.card?.id &&
          !isLocallyReported(entry.card.id) &&
          (!stagedIds.has(entry.card.id) || entry.firstCard) &&
          (!adaptiveMode || entry.firstCard || !adaptive.seen.has(entry.card.id))
        );

        let selection = state.pending.find(entry => entry.firstCard && !isLocallyReported(entry.card.id)) || null;

        if (!state.pending.length && adaptiveMode && state.focus) {
          if (reshuffle && state.focus.exhausted) {
            state.focus.offset = 0;
            state.focus.exhausted = false;
          }
          if (!state.focus.exhausted) {
            const excludeIds = new Set([...adaptive.seen, ...state.skippedIds, ...stagedIds]);
            let fetched = [];
            let hasMore = false;
            if (typeof api.searchFocusCards === "function") {
              const res = await api.searchFocusCards({
                nodeId: state.focus.nodeId,
                query: state.focus.query,
                limit: 40,
                offset: state.focus.offset || 0
              }).catch(() => null);
              if (res?.success && Array.isArray(res.cards)) {
                fetched = res.cards;
                hasMore = Boolean(res.has_more);
              }
            } else if (typeof api.listApprovedCards === "function") {
              const raw = await api.listApprovedCards({
                nodeId: state.focus.nodeId,
                limit: 40,
                offset: state.focus.offset || 0
              }).catch(() => []);
              const { nodeMap } = await ensureTaxonomyCatalog();
              fetched = engine.filterCardsByFocus
                ? engine.filterCardsByFocus(raw, { nodeId: state.focus.nodeId, query: state.focus.query, topicMap: nodeMap })
                : raw;
              hasMore = raw.length === 40;
            }
            state.focus.offset = (state.focus.offset || 0) + fetched.length;
            state.focus.exhausted = !hasMore && fetched.length < 40;
            state.pending.push(
              ...fetched
                .filter(card => card?.id && !excludeIds.has(card.id) && !isLocallyReported(card.id))
                .map(card => ({ card }))
            );
          }
        }

        if (!state.pending.length && adaptiveMode && !state.focus) {
          let queued = false;
          const excludeIds = new Set([...adaptive.seen, ...state.skippedIds, ...stagedIds]);
          if (typeof api.getForYouQueue === "function") {
            try {
              const qRes = await api.getForYouQueue({ limit: 20, excludeIds: [...excludeIds] });
              if (qRes?.success && Array.isArray(qRes.cards) && qRes.cards.length) {
                const cards = (await fillMixedQueue(qRes.cards, excludeIds))
                  .filter(card => card?.id && !isLocallyReported(card.id));
                if (reshuffle) {
                  for (let i = cards.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [cards[i], cards[j]] = [cards[j], cards[i]];
                  }
                }
                state.pending.push(...cards.map(card => ({ card })));
                queued = state.pending.length > 0;
              }
            } catch (_) {}
          }
          if (!queued) {
            await state.current?.studyPromise;
            const card = await study.nextQuestion({ reshuffle, excludeIds });
            if (card && !isLocallyReported(card.id)) state.pending.push({ card });
          }
        }

        if (!state.pending.length && state.feedSource === "explore" && !state.exhausted) {
          const result = await nextExplorePage();
          if (result.success) {
            const freshCards = (result.cards || []).filter(
              card => card?.id && !isLocallyReported(card.id) && !stagedIds.has(card.id)
            );
            state.pending.push(...freshCards.map(card => ({ card })));
            state.exhausted = !result.pagination.has_more;
          } else if (result.code === "PRO_REQUIRED") {
            return { blocked: "PRO_REQUIRED", result };
          }
        }

        if (adaptiveMode && !selection) {
          if (!state.focus && state.pending.length) await addOpenQuotaCandidates();
          await adaptive.prepare(state.pending);
          if (!selection && state.focus?.priorityCardId) {
            const pinned = state.pending.find(
              entry => entry.card.id === state.focus.priorityCardId && !isLocallyReported(entry.card.id)
            );
            state.focus.priorityCardId = null;
            if (pinned) selection = pinned;
          }
          if (!selection) {
            const lastDisc = batchDisciplines.length
              ? batchDisciplines[batchDisciplines.length - 1]
              : state.current?.card?.discipline_id || null;
            const avoidDiscipline = !state.focus && (reshuffle || lastDisc) ? lastDisc : null;
            selection = adaptive.pick(state.pending, flashcardRhythm, avoidDiscipline);
            if (selection && !selection.reinforces && await adaptive.addBreather(state.pending, selection.card)) {
              selection = adaptive.pick(state.pending, flashcardRhythm, avoidDiscipline);
            }

            if (selection && avoidDiscipline && !state.focus &&
              selection.card?.discipline_id === avoidDiscipline &&
              activeCycleIds().length > 1 &&
              attempt + 1 < MAX_FETCH_ATTEMPTS) {
              fallbackPick = fallbackPick || selection;
              state.pending = state.pending.filter(entry => !isLocallyReported(entry.card.id));
              if (state.pending.every(entry => entry.card?.discipline_id === avoidDiscipline)) {
                state.pending = [];
                continue;
              }
            }
          }
        }

        const rawCandidates = engine.flashcardCadence(state.pending, entry => entry.card, flashcardRhythm);
        const candidates = rawCandidates.filter(entry =>
          entry?.card?.id &&
          !isLocallyReported(entry.card.id) &&
          (!stagedIds.has(entry.card.id) || entry.firstCard)
        );
        const snapshot = analytics?.getSnapshot();
        const storyPick = state.feedSource === "explore" && state.page.mode === "browse" && candidates.find(({ card }) =>
          !engine.topicCapped(snapshot, analytics?.getTopicStats(card.primary_node_id)));

        let picked = null;
        if (adaptiveMode) {
          picked = selection && !isLocallyReported(selection.card?.id) ? selection : fallbackPick;
        } else {
          picked = selection || storyPick || candidates[0] || null;
        }

        if (!picked) {
          // Descarta itens reprovados (ex.: denúncia local ou filtro ativo) sem furar para candidates[0]
          for (const entry of state.pending) {
            if (entry?.card?.id) state.skippedIds.add(entry.card.id);
          }
          state.pending = [];
          if (state.feedSource === "explore" && state.exhausted) break;
          if (state.feedSource === "for_you" && state.focus?.exhausted) break;
          continue;
        }

        const idx = state.pending.indexOf(picked);
        if (idx >= 0) state.pending.splice(idx, 1);
        picked._feedRevision = feedRevision;
        stagedIds.add(picked.card.id);
        if (picked.card.discipline_id) {
          batchDisciplines.push(picked.card.discipline_id);
          if (batchDisciplines.length > 6) batchDisciplines.shift();
        }
        flashcardRhythm.lastWasFlashcard = picked.card.card_type === "flashcard";
        flashcardRhythm.objectiveRun = picked.card.card_type === "question" ? flashcardRhythm.objectiveRun + 1 : 0;
        return { item: picked };
      }

      if (fallbackPick && !isLocallyReported(fallbackPick.card?.id) && !stagedIds.has(fallbackPick.card.id)) {
        const idx = state.pending.indexOf(fallbackPick);
        if (idx >= 0) state.pending.splice(idx, 1);
        fallbackPick._feedRevision = feedRevision;
        stagedIds.add(fallbackPick.card.id);
        flashcardRhythm.lastWasFlashcard = fallbackPick.card.card_type === "flashcard";
        flashcardRhythm.objectiveRun = fallbackPick.card.card_type === "question" ? flashcardRhythm.objectiveRun + 1 : 0;
        return { item: fallbackPick };
      }

      return { empty: true };
    }

    async function addOpenQuotaCandidates() {
      const snapshot = analytics?.getSnapshot();
      const capped = ({ card }) => engine.topicCapped(snapshot, analytics?.getTopicStats(card.primary_node_id));
      if (!snapshot || !state.pending.every(capped)) return;
      const cycle = new Set(activeCycleIds());
      const topics = snapshot.disciplines.filter(d => !cycle.size || cycle.has(d.id)).flatMap(d => d.topics)
        .filter(topic => !quotaProbes.has(topic.node_id) && !engine.topicCapped(snapshot, topic)).slice(0, 3);
      if (!topics.length) return;
      const revision = feedRevision;
      const pages = await Promise.all(topics.map(async ({ node_id }) => {
        quotaProbes.add(node_id);
        const fetcher = typeof api.getCatalogSupplementCards === "function"
          ? api.getCatalogSupplementCards({ nodeId: node_id, excludeIds: [...adaptive.seen, ...state.skippedIds, ...stagedIds], limit: 12 })
          : api.listApprovedCards({ nodeId: node_id, limit: 12 });
        return fetcher.catch(() => []);
      }));
      if (revision !== feedRevision) return;
      const excluded = new Set([...adaptive.seen, ...state.skippedIds, ...stagedIds, ...state.pending.map(({ card }) => card.id)]);
      for (const page of pages) {
        const card = page.find(candidate => candidate?.id && !excluded.has(candidate.id) && !isLocallyReported(candidate.id) && !capped({ card: candidate }));
        if (!card) continue;
        excluded.add(card.id);
        state.pending.push({ card });
      }
    }

    async function loadMoreContinuous(count = 6) {
      const revision = feedRevision;
      const items = [];
      let empty = false;
      for (let i = 0; i < count; i++) {
        if (revision !== feedRevision) return { items: [], exhausted: true, stale: true };
        const res = await pullSingleItem({ reshuffle: false });
        if (res?.blocked) {
          if (!items.length) ctx.block(res.blocked, res.result);
          empty = true;
          break;
        }
        if (res?.empty || !res?.item) {
          empty = true;
          break;
        }
        items.push(res.item);
        if (!state.pending.length && state.exhausted) {
          empty = true;
          break;
        }
      }
      return { items, exhausted: empty || state.exhausted };
    }

    function resetExplorePager() {
      const topics = study.allTopics?.() || study.topics();
      nextExplorePage = engine.createExplorePager(state.page, api.getExploreFeed,
        new Map(topics.map(topic => [topic.node_id, topic.discipline_id])));
      state.exhausted = false;
    }

    function refresh() {
      feedRevision++;
      achievementFilter = root.Papiragram?.generateClientEventId?.();
      sessionHistory.clear();
      stagedIds.clear();
      batchDisciplines.length = 0;
      ctx.onFeedReset?.();
      state.pending = [];
      if (state.feedSource === "explore" && state.exhausted) resetExplorePager();
      return advance({ reshuffle: true, animate: false });
    }

    function finishRecoverySession() {
      if (!state.recovery) return;
      const { answered, recovered } = state.recovery;
      state.recovery = null;
      root.document?.body?.classList?.remove("is-recovery-executing");
      root.Papiragram?.shell?.syncDock?.();
      ctx.dom.controls.replaceChildren();
      ctx.panel(
        answered ? "Sessão concluída" : "Nenhuma resposta nesta sessão",
        answered ? number(answered) + " respondidas · " + number(recovered) + " superadas" : "Confira os erros pendentes para começar outra rodada.",
        uiKit.button("Voltar ao Caderno", () => switchFeed("errors"), true)
      );
    }

    async function advance({ reshuffle = false, animate = true } = {}) {
      const useContinuous = Boolean(
        !state.onboarding &&
        !state.current?.visitorChallenge &&
        !state.current?.challenge &&
        !(ctx.getProfile()?.access?.freemium && !ctx.getProfile().is_pro) &&
        typeof ctx.renderContinuousBatch === "function"
      );

      if (useContinuous && !animate) {
        flashcardRhythm.lastWasFlashcard = false;
        flashcardRhythm.objectiveRun = 0;
        const revision = feedRevision;
        const batch = [];
        const targetCount = 6;
        let blocked = null;
        for (let i = 0; i < targetCount; i++) {
          if (revision !== feedRevision) return;
          const res = await pullSingleItem({ reshuffle: i === 0 ? reshuffle : false });
          if (res?.blocked) { blocked = res; break; }
          if (res?.empty || !res?.item) break;
          batch.push(res.item);
        }
        if (blocked && !batch.length) return ctx.block(blocked.blocked, blocked.result);
        if (batch.length) {
          if (state.feedSource === "for_you" && !state.focus && !state.recovery && !state.onboarding) {
            ctx.saveFeedCache?.("for_you", batch.map(entry => entry.card).filter(Boolean));
          }
          state.current = batch[0];
          if (state.recovery) {
            state.recovery.continuous = true;
            const total = state.recovery.total || batch.length;
            state.recovery.shown = Math.min(total, Math.max(1, state.recovery.answered + 1));
            ctx.renderRecovery(state.recovery);
          }
          batch.forEach(entry => sessionHistory.push(entry));
          ctx.renderContinuousBatch(batch, { reset: true, exhausted: batch.length < targetCount && state.exhausted });
          return;
        }
      }

      const res = await pullSingleItem({ reshuffle });
      if (res?.blocked) return ctx.block(res.blocked, res.result);
      if (engine.quotaBlocks(ctx.getProfile()?.access, res?.item)) {
        state.pending.unshift(res.item);
        return ctx.block("DAILY_LIMIT_REACHED");
      }

      if (res?.empty || !res?.item) {
        state.current = null;
        if (state.focus) {
          const label = state.focus.label;
          const replayBtn = uiKit.button("Rever este foco", () => {
            adaptive.seen.clear();
            state.skippedIds.clear();
            stagedIds.clear();
            batchDisciplines.length = 0;
            state.focus.offset = 0;
            state.focus.exhausted = false;
            state.focus.prefetchedCards = [];
            switchFeed("for_you");
          });
          const searchBtn = uiKit.button("Buscar outro assunto", openSearchDrawer);
          ctx.panel(
            "Fim do Modo Foco em \"" + label + "\"",
            "Todos os cards disponíveis desse recorte já passaram por aqui nesta sessão.",
            uiKit.button("Voltar ao Para Você", clearFocusMode, true),
            [replayBtn, searchBtn]
          );
          return;
        }
        if (state.recovery) {
          finishRecoverySession();
          return;
        }
        if (state.feedSource === "explore" && state.page.mode !== "browse") {
          ctx.panel("Nada por aqui", "Nenhuma questão elegível encontrada neste recorte agora.", uiKit.button("Ver todos os cards", () => {
            state.page = { ...state.page, mode: "browse", offset: 0 };
            switchFeed("explore");
          }, true));
          return;
        }
        if (state.feedSource === "for_you" && !state.onboarding) {
          if (state.batch.cards === 0 && adaptive.seen.size === 0) {
            ctx.panel(
              "Nenhuma questão disponível neste recorte",
              "Ainda não há questões elegíveis para o seu edital ou filtro atual. Você pode explorar outras matérias no Feed Personalizado.",
              uiKit.button("Abrir Feed Personalizado", () => switchFeed("explore"), true)
            );
            return;
          }
          const profile = ctx.getProfile();
          const celebrations = root.Papiragram?.celebrations;
          const goalState = typeof celebrations?.getDailyGoalState === "function" ? celebrations.getDailyGoalState() : null;
          const snapSummary = analytics?.getSnapshot?.()?.summary || null;
          const target = Math.max(1, Number(goalState?.target || profile?.daily_goal || 15));
          const doneToday = Math.max(
            Number(goalState?.count || 0),
            Number(snapSummary?.cards_today || 0),
            Number(state.batch.cards || 0)
          );
          const goalReached = Boolean(goalState?.reached || doneToday >= target);
          if (!goalReached) {
            const remaining = Math.max(1, target - doneToday);
            ctx.panel(
              "Você chegou ao fim deste recorte por agora",
              "Ainda faltam " + number(remaining) + " cards para fechar sua meta de hoje (" + number(target) + "). Você pode revisar outras matérias no Feed Personalizado.",
              uiKit.button("Abrir Feed Personalizado", () => switchFeed("explore"), true)
            );
            return;
          }
          ctx.panel("Você fechou a meta de hoje!", "Todos os tópicos de hoje foram estudados. Aproveite o Feed Personalizado ou gire a roleta para revisar.", uiKit.button("Revisar no Feed Personalizado", () => switchFeed("explore"), true));
          return;
        }
        ctx.panel("Tudo em dia", "Você já passou por tudo o que havia aqui.", uiKit.button("Voltar para o Para Você", () => switchFeed("for_you"), true));
        return;
      }

      state.current = res.item;
      if (state.recovery) {
        state.recovery.shown++;
        ctx.renderRecovery(state.recovery);
      }
      if (!state.onboarding && state.current) sessionHistory.push(state.current);
      ctx.showCurrentCard({ animate, direction: "up" });
    }

    async function afterQuestion(item, correct, elapsedMs) {
      if (!state.onboarding && item.card.card_type !== "flashcard") {
        item.studyPromise = study.recordQuestion(item.card, correct, elapsedMs).then(() => true, () => false);
      }
      if (state.feedSource !== "for_you") return;

      if (item.step) {
        state.outcomes.set(item.step.step_order, correct);
        if (!correct && item.step.reinforcement_card && !state.reinforcedSteps.has(item.step.step_order)) {
          state.reinforcedSteps.add(item.step.step_order);
          state.pending.unshift({ card: item.step.reinforcement_card, sandwich: true, reinforcesStep: item.step.step_order });
        } else if (item.step.step_order === 5 && [1, 2, 3, 4, 5].every(s => state.outcomes.get(s) === true) && item.step.bonus_card) {
          state.pending.unshift({ card: item.step.bonus_card, bonus: true });
        }
        return;
      }

      if (state.onboarding) return;
      adaptive.answer(correct);
      if (!correct) {
        if (adaptive.isObjectiveOnly?.()) {
          adaptive.scheduleDirectValidation?.(item.card);
          await adaptive.fetchReinforcement(item.card);
        } else if (!adaptive.reinforceFromMemory(state.pending, item.card)) {
          const revision = feedRevision;
          const candidate = await adaptive.fetchReinforcement(item.card);
          if (revision === feedRevision && adaptive.withinReinforcementWindow(item.adaptivePosition)) {
            adaptive.inject(state.pending, item.card, candidate);
          }
        }
      }
      if (ctx.isContinuousMode?.()) {
        const idx = state.pending.findIndex(entry => entry.reinforces?.id === item.card.id);
        if (idx >= 0) {
          const [reinforcementItem] = state.pending.splice(idx, 1);
          reinforcementItem._feedRevision = feedRevision;
          stagedIds.add(reinforcementItem.card.id);
          ctx.onReinforcementInjected?.(item, reinforcementItem);
        }
      }
    }

    function activeAchievementSession() {
      const now = Date.now();
      if (!achievementSession || now - lastAchievementActivity > 30 * 60 * 1000) {
        achievementSession = root.Papiragram?.generateClientEventId?.();
      }
      lastAchievementActivity = now;
      return achievementSession;
    }

    function recordAchievementEvent(type, item, extra) {
      const client = root.Papiragram?.achievementClient;
      const userId = ctx.getProfile()?.user_id;
      if (!client || !userId || item?.visitorChallenge) return;
      const session = activeAchievementSession();
      client.events(userId, [client.fact(type, session, item?.card?.id, extra)]);
    }

    function reinforcementRead(item) {
      if ((state.current === item || ctx.isContinuousMode?.()) && state.feedSource === "for_you" && !state.onboarding) {
        triggerItemShown(item);
        adaptive.readReinforcement(item);
      }
    }

    function complete(optionId = null, btn = null, targetItem = null) {
      const item = targetItem || state.current;
      if (!item || item.resolved || item.submitting || inFlightSubmit || ctx.isBusy()) return;
      const card = item.card;
      const flashcard = card.card_type === "flashcard";
      const question = card.card_type === "question" || flashcard;
      const isCorrect = flashcard ? analytics.flashcardCorrectness(optionId)
        : question ? optionId === card.content_payload.gabarito : null;
      if (flashcard && (!item.flashcardRevealed || isCorrect === null)) return;
      state.current = item;
      item.submitting = true;
      triggerItemShown(item);

      const elapsedMs = flashcard ? item.flashcardElapsedMs : question ? analytics?.finishResponse(item) ?? null : null;
      const afterCarousel = question && analytics?.afterCarousel(card.concept_key);
      const clientEventId = root.Papiragram?.generateClientEventId?.() || null;
      const answeredAt = Date.now();
      const profile = ctx.getProfile();
      const recoverySession = state.recovery;
      const manual = state.feedSource === "explore" || Boolean(recoverySession);
      const mult = (profile?.double_xp_until && Date.parse(profile.double_xp_until) > Date.now()) ? 2 : 1;
      const isWeekendChallenge = Boolean(item.challenge && item.challengeType === "weekend");
      const optimisticXp = item.visitorChallenge || flashcard ? 0
        : typeof contracts.computeAnswerXp === "function"
          ? contracts.computeAnswerXp({
              cardType: card.card_type,
              isCorrect,
              feedSource: manual ? "explore" : (isWeekendChallenge ? "weekend_challenge" : "for_you"),
              doubleXpUntil: profile?.double_xp_until,
              doubleXpActive: mult === 2,
              now: answeredAt
            })
          : (question ? (isCorrect ? (manual ? 2 : 10) * mult : 0) : (card.card_type === "poll" ? 2 : 3) * mult);

      // 1. Optimistic UI (< 50ms): trava o card e pinta feedback no mesmo frame
      item.resolved = true;
      item.chosen = optionId;
      item.correct = isCorrect;
      item.result = { xp_awarded: item.visitorChallenge ? 0 : optimisticXp };
      item.syncUI?.();
      const streakAccountKey = profile?.user_id || "guest";
      let prevHitStreak = null;
      if (question && !flashcard && !item._streakRecorded) {
        item._streakRecorded = true;
        prevHitStreak = hitTracker.getStreak();
        hitTracker.record(Boolean(isCorrect), { account: streakAccountKey });
      }
      if (item.visitorChallenge || !profile) {
        if (question) {
          ctx.onGuestAnswer?.(item, isCorrect);
          root.Papiragram?.sync?.recordAnonymousAttempt?.({
            card_id: card.id,
            node_id: card.primary_node_id,
            concept_key: card.concept_key,
            is_correct: isCorrect,
            response_time_ms: elapsedMs,
            after_carousel: afterCarousel,
            option_id: optionId,
            clientEventId
          });
          haptic(isCorrect ? [18] : [28, 38, 28]);
          playFeedbackSound(isCorrect);
        }
        item.submitting = false;
        return;
      }
      const reconcile = question && analytics?.recordLocalAttempt({
        card_id: card.id, node_id: card.primary_node_id, concept_key: card.concept_key,
        card_type: card.card_type, difficulty: flashcard ? 0 : engine.getQuestionComplexity(card), now: answeredAt,
        is_correct: isCorrect, response_time_ms: elapsedMs, after_carousel: afterCarousel
      });

      if (question) {
        haptic(isCorrect ? [18] : [28, 38, 28]);
        playFeedbackSound(isCorrect);
      }

      root.requestAnimationFrame?.(() => ctx.updateHUD());

      // 2. Protocolo Sanduíche, feedback sensorial e FSRS em paralelo (não bloqueia a leitura da explicação)
      if (question && !flashcard) {
        const celebs = root.Papiragram?.celebrations;
        if (celebs) {
          if (isCorrect && engine.getQuestionComplexity?.(card) === 1) {
            celebs.playQuickHitTone();
            celebs.vibrateQuickHit();
          } else if (!isCorrect) {
            celebs.vibrateError();
          }
        }
        item.sandwichPromise = afterQuestion(item, isCorrect, elapsedMs).catch(() => {});
      } else if (card.card_type === "short_post") {
        reinforcementRead(item);
      }

      // 3. Reconciliação silenciosa em segundo plano com o servidor (Zero Trust)
      item.achievementAnswer = clientEventId;
      const session = activeAchievementSession();
      const answer = {
        cardId: card.id,
        timezone: root.Papiragram?.achievementClient?.localZone(),
        achievementContext: {
          session,
          filter: achievementFilter,
          mode: recoverySession ? "errors" : state.feedSource === "explore" ? state.page.mode
            : state.feedSource === "for_you" && !state.focus && !state.onboarding && !item.challenge ? "mix" : "other",
          quick: item.achievementQuickReview === true || state.feedSource === "explore" && state.page.mode === "light_review",
          ...(item.challenge ? { challenge: item.challenge.ticket || "legacy" } : {})
        },
        cardType: card.card_type,
        feedSource: recoverySession ? "explore" : state.feedSource,
        optionId,
        isCorrect,
        elapsedMs,
        clientEventId,
        answeredAt,
        afterCarousel: question && !root.PAPIRAGRAM_LOCAL_ONBOARDING ? Boolean(afterCarousel) : undefined
      };
      const submittedRevision = feedRevision;
      const settled = (result, error) => {
        item.submitting = false;
        if (typeof reconcile === "function") reconcile(Boolean(result?.success), afterCarousel, result);
        if (result?.success && typeof result.is_correct === "boolean" && result.is_correct !== item.correct) {
          item.correct = result.is_correct;
          if (question && !flashcard && prevHitStreak !== null && !result.idempotent_replay) {
            hitTracker.setStreak(prevHitStreak);
            hitTracker.record(result.is_correct, { account: streakAccountKey });
          }
          item.syncUI?.();
        }
        if (error || (!result?.success && result?.code !== "DUPLICATE_SUBMISSION")) {
          item.resolved = false;
          item.chosen = item.correct = item.result = null;
          if (question && !flashcard && prevHitStreak !== null) {
            item._streakRecorded = false;
            hitTracker.setStreak(prevHitStreak);
          }
          item.syncUI?.();
        }
        if (error) {
          ctx.showStatus(error.status ? ctx.network : error.message);
          return;
        }
        if (!question && result.success) analytics?.refresh();
        ctx.applyQuota?.(result);
        if (result?.success && !result.idempotent_replay) ctx.onConfirmedCard?.(result, item);
        if (!result.success) {
          if (["DAILY_LIMIT_REACHED", "TRIAL_LIMIT_REACHED", "OUT_OF_LIVES", "PRO_REQUIRED"].includes(result.code)) {
            if (state.current === item && !item.challenge) ctx.block(result.code, result);
            else ctx.showStatus(result.error || "Uma resposta ficou fora do limite do seu plano.");
            return;
          }
          if (result.code !== "DUPLICATE_SUBMISSION") {
            ctx.showStatus(result.error || ctx.network);
          }
          return;
        }

        if (profile && !result.idempotent_replay) {
          for (const key of ["coins", "total_xp", "weekly_xp", "streak_count", "lives_count", "lifetime_questions_count", "trial_questions_limit"]) {
            if (result[key] !== undefined) profile[key] = result[key];
          }
          if (result.combo !== undefined) profile.current_combo = result.combo;
        }
        if (question && item.studyPromise) item.studyPromise.then(saved => {
          if (!saved && profile?.user_id === ctx.getProfile()?.user_id) study.recordQuestion(card, isCorrect, elapsedMs).catch(() => {});
        });
        if (flashcard && !result.idempotent_replay && profile?.user_id === ctx.getProfile()?.user_id) {
          study.recordQuestion(card, isCorrect, elapsedMs).catch(() => {});
          if (submittedRevision === feedRevision) {
            item.sandwichPromise = afterQuestion(item, isCorrect, elapsedMs).catch(() => {});
          }
        }
        if (!result.idempotent_replay && result.xp_awarded > 0 && submittedRevision === feedRevision) {
          spawnXpPop(ctx.dom.stage, result.xp_awarded);
        }
        root.Papiragram?.state?.invalidate?.();

        if (result.error_notebook) analytics?.applyErrorNotebook(result.error_notebook);
        if (result.error_entry) {
          item.errorEntry = result.error_entry;
          item.syncNotebook?.();
        }
        if (recoverySession && !result.idempotent_replay) {
          recoverySession.answered++;
          if (result.error_recovered) recoverySession.recovered++;
        }
        if (result.error_recovered) ctx.showStatus("Erro superado. Foi para o seu histórico!");

        item.result = result.idempotent_replay ? { ...result, xp_awarded: 0 } : result;
        item.trialCompleted = Boolean(result.trial_completed);
        if (!result.idempotent_replay && profile.user_id === ctx.getProfile()?.user_id) {
          const goal = root.Papiragram?.celebrations?.recordDailyGoalProgress(1);
          if (goal?.justReached) ctx.showToast("Meta do dia batida! " + number(goal.state.count) + " cards concluídos.", "success");
        }

        state.batch.cards += 1;
        state.batch.xp += item.result.xp_awarded || 0;
        if (question) state.batch.questions += 1;
        if (isCorrect) state.batch.correct += 1;
        state.batch.maxCombo = Math.max(state.batch.maxCombo, result.combo || 0);

        if (state.current === item || flashcard) item.syncUI?.();
        ctx.updateHUD();

        if (recoverySession && !result.idempotent_replay && state.recovery === recoverySession && recoverySession.continuous) {
          if (recoverySession.total && recoverySession.answered >= recoverySession.total) {
            finishRecoverySession();
          } else {
            const total = recoverySession.total || recoverySession.answered + 1;
            recoverySession.shown = Math.min(total, recoverySession.answered + 1);
            ctx.renderRecovery(recoverySession);
          }
        }
      };

      if (outbox && profile?.user_id && clientEventId) {
        try {
          item.persisted = outbox.submit(profile.user_id, "answer", answer, settled);
          return;
        } catch (_) {
          if (root.navigator?.onLine === false) {
            item.resolved = false;
            item.chosen = item.correct = item.result = null;
            item.syncUI?.();
            settled(null, new Error("Não deu para guardar a resposta neste aparelho. Tente de novo com sinal."));
            return;
          }
        }
      }

      inFlightSubmit = true;
      item.persisted = api.submitCardAnswer(answer).then(settled, error => settled(null, error))
        .finally(() => { inFlightSubmit = false; });
    }

    async function next() {
      const item = state.current;
      if (!item || ctx.isBusy() || ctx.isAnimating()) return;
      await ctx.refreshAccess?.();
      if (item.visitorChallenge) {
        if (item.resolved) ctx.onGuestAdvance?.(item);
        return;
      }
      if (item.challenge) {
        if (!item.resolved) return;
        ctx.setBusy(true);
        try {
          await item.persisted;
          await ctx.onChallengeContinue?.();
        } catch (_) {
          ctx.showStatus(ctx.network);
        } finally { ctx.setBusy(false); }
        return;
      }
      if (!state.onboarding && sessionHistory.canGoForward()) {
        const nextItem = sessionHistory.forward();
        if (nextItem) {
          if (engine.quotaBlocks(ctx.getProfile()?.access, nextItem)) {
            sessionHistory.back();
            return ctx.block("DAILY_LIMIT_REACHED");
          }
          state.current = nextItem;
          ctx.showCurrentCard({ animate: true, direction: "up" });
          return;
        }
      }
      ctx.setBusy(true);
      try {
        if (state.recovery || ctx.getProfile()?.access?.freemium) await item.persisted;
        await ctx.refreshAccess?.();
        if (state.onboarding && item.sandwichPromise) await item.sandwichPromise;
        if (!item.resolved && item.card?.id) state.skippedIds.add(item.card.id);
        if (item.trialCompleted && !state.pending.some(entry => entry.sandwich)) {
          return ctx.block("TRIAL_LIMIT_REACHED", {});
        }
        await advance({ reshuffle: false, animate: true });
      } catch (error) {
        if (!state.recovery) throw error;
        if (error.code === "PRO_REQUIRED") ctx.block(error.code, {});
        else ctx.showStatus(ctx.network);
      } finally { ctx.setBusy(false); }
    }

    function prev() {
      const item = state.current;
      if (!item || ctx.isBusy() || ctx.isAnimating() || state.onboarding) return false;
      if (item.visitorChallenge || item.challenge) return false;
      if (!sessionHistory.canGoBack()) return false;
      const prevItem = sessionHistory.back();
      if (!prevItem) return false;
      state.current = prevItem;
      ctx.showCurrentCard({ animate: true, direction: "down" });
      return true;
    }

    function openCycle() {
      const prior = [...activeCycleIds()].sort().join(",");
      uiKit.openCycleModal?.({
        api,
        study,
        analytics,
        profile: ctx.getProfile(),
        onSave: ids => {
          if (prior !== [...ids].sort().join(",")) recordAchievementEvent("personalize");
          adaptive.setActiveDisciplines?.(activeCycleIds());
          renderStories();
          if (state.feedSource === "for_you" && !state.onboarding) {
            switchFeed("for_you");
          }
        }
      });
    }

    function snapshotCustomPage() {
      if (savedCustomPage) return;
      if (state.page.mode === "saved" || state.page.mode === "light_review") return;
      savedCustomPage = {
        ...state.page,
        disciplineIds: [...(state.page.disciplineIds || [])],
        nodeIds: [...(state.page.nodeIds || [])],
        bancas: [...(state.page.bancas || [])],
        offset: 0
      };
    }

    function openQuickReview() {
      snapshotCustomPage();
      state.page = { ...state.page, mode: "light_review", difficultyTier: null, bancas: [],
        disciplineId: null, nodeId: null, disciplineIds: [], nodeIds: [], offset: 0 };
      return switchFeed("explore");
    }

    function openSavedMode() {
      const profile = ctx.getProfile();
      if (profile?.access?.freemium && !profile?.is_pro) return ctx.block("PRO_REQUIRED", { trigger: "caderno_cirurgico" });
      snapshotCustomPage();
      state.page = { ...state.page, mode: "saved", difficultyTier: null, bancas: [],
        disciplineId: null, nodeId: null, disciplineIds: [], nodeIds: [], offset: 0 };
      return switchFeed("explore");
    }

    root.addEventListener?.("papiragram:analytics-updated", () => {
      if (state.feedSource === "for_you" && !state.focus) adaptive.setActiveDisciplines?.(activeCycleIds());
      renderQuotaNotice();
    });

    return {
      renderStories,
      describeExploreFilter,
      renderExploreControls,
      openFilterModal,
      closeFilterModal,
      openSearchDrawer,
      closeSearchDrawer,
      enterFocusMode,
      clearFocusMode,
      ensureTaxonomyCatalog,
      getFocusCatalogState: loadFocusCountsDetailed,
      openCycle,
      openSavedMode,
      openQuickReview,
      recordAchievementEvent,
      loadFeed,
      loadMoreContinuous,
      showCurrentCard: ctx.showCurrentCard,
      startRecovery,
      switchFeed,
      advance,
      refresh,
      complete,
      reinforcementRead,
      markItemShown,
      next,
      prev,
      canGoBack: () => !state.onboarding && sessionHistory.canGoBack(),
      sessionHistory
    };
  }

  const feedModule = Object.freeze({ createOfficialFeed });
  if (typeof module === "object" && module.exports) {
    module.exports = feedModule;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, { feed: feedModule });
  }
})(typeof window !== "undefined" ? window : globalThis);
