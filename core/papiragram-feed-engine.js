(function (root) {
  "use strict";

  const contracts = (typeof require === "function" ? require("./papiragram-contracts.js") : root.mhPapiragramContracts) || {};
  const proficiency = typeof require === "function" ? require("./papiragram-proficiency.js") : root.Papiragram.proficiency;
  const cooldown = 12 * 60 * 60 * 1000;
  const pause = 3 * 60 * 1000;
  const reinforcementTypes = ["carousel", "short_post"];
  const lightTypes = [...reinforcementTypes, "poll", "flashcard"];
  const priorities = { P1: 3, P2: 2, P3: 1 };
  const progression = { novo: 3, descoberta: 13, consolidacao: 16, dominado: 0, perito: -17 };
  const FEED_CADENCE = contracts.FEED_CADENCE || {
    windowSize: 5,
    minLightPerWindow: 3,
    maxConsecutiveLevel3: 1,
    consolidationTargets: { 1: 0.4, 2: 0.4, 3: 0.2 }
  };
  const CONSOLIDATION_TARGETS = FEED_CADENCE.consolidationTargets;
  const MAX_HEAVY_IN_WINDOW = Math.max(0, FEED_CADENCE.windowSize - FEED_CADENCE.minLightPerWindow);
  const CADENCE_HISTORY_LIMIT = Math.max(1, FEED_CADENCE.windowSize - 1);

  function getQuestionComplexity(card) {
    if (typeof contracts.classifyQuestionComplexity === "function") {
      return contracts.classifyQuestionComplexity(card);
    }
    if (!card || card.card_type !== "question") return 0;
    const diff = String(card.difficulty_tier || card.difficulty || "").trim().toLowerCase();
    const len = String(card.content_payload?.enunciado ?? card.content_payload?.stem ?? card.content_payload?.prompt ?? "").trim().length;
    if (["fgv", "dificil", "hard", "caso_concreto"].includes(diff) || len > 400) return 3;
    if (["letra_lei", "facil", "easy", "memorizacao"].includes(diff) || (len > 0 && len <= 200)) return 1;
    return 2;
  }

  function isLightCard(card) {
    return Boolean(card && (lightTypes.includes(card.card_type) || getQuestionComplexity(card) === 1));
  }

  function flashcardCadence(entries, cardOf, { lastWasFlashcard, objectiveRun }) {
    if (lastWasFlashcard) {
      const others = entries.filter(entry => !contracts.isFlashcard(cardOf(entry)));
      if (others.length) return others;
    }
    if (objectiveRun >= 2) {
      const flashcards = entries.filter(entry => contracts.isFlashcard(cardOf(entry)));
      if (flashcards.length) return flashcards;
    }
    return entries;
  }

  function isDense(card) {
    return card.card_type === "question" && (getQuestionComplexity(card) === 3 || card.content_payload?.is_trap === true ||
      ["dificil", "cebraspe", "fgv", "fcc_outras"].includes(card.difficulty_tier));
  }

  function complexityBonus(card, proficiencyLevel, consolidationCounts) {
    const level = getQuestionComplexity(card);
    if (!level) return 0;
    const prof = proficiencyLevel || "novo";
    if (prof === "novo" || prof === "descoberta") {
      if (level === 1) return 34;
      if (level === 2) return 4;
      return -65;
    }
    if (prof === "consolidacao") {
      let base = level === 1 ? 18 : level === 2 ? 12 : -4;
      if (consolidationCounts && consolidationCounts.total >= 1) {
        const ratio = (consolidationCounts.counts[level] || 0) / consolidationCounts.total;
        base += Math.round((CONSOLIDATION_TARGETS[level] - ratio) * 40);
      }
      return base;
    }
    if (prof === "dominado" || prof === "perito") {
      if (level === 1) return 4;
      const tier = String(card?.difficulty_tier || "").trim().toLowerCase();
      if (level === 3 || tier === "fgv") return 18;
      if (tier === "fcc_outras") return 16;
      if (tier === "cebraspe") return 15;
      return 14;
    }
    return 0;
  }

  function resolveConsolidationCounts(nodeId, consolidationStats, snapshot) {
    const sessionStat = consolidationStats?.get(nodeId);
    const recent = snapshot?.client_context?.topics?.[nodeId]?.recent;
    if (!Array.isArray(recent) || !recent.length) return sessionStat || null;
    const counts = {
      1: Number(sessionStat?.counts?.[1] || 0),
      2: Number(sessionStat?.counts?.[2] || 0),
      3: Number(sessionStat?.counts?.[3] || 0)
    };
    let total = Number(sessionStat?.total || 0);
    for (const row of recent) {
      const lvl = Number(row?.difficulty);
      if (lvl === 1 || lvl === 2 || lvl === 3) {
        counts[lvl]++;
        total++;
      }
    }
    return total >= 1 ? { total, counts } : null;
  }

  function normalizeBoardName(value) {
    if (typeof contracts.normalizeBoard === "function") return contracts.normalizeBoard(value);
    const clean = String(value ?? "").trim().toUpperCase().replace(/^(?:ESTILO|PADR[ÃA]O)\s+/i, "").trim();
    if (!clean) return "";
    if (["CESPE", "CESPE/UNB", "CESPE CEBRASPE", "CEBRASPE/CESPE"].includes(clean)) return "CEBRASPE";
    return clean;
  }

  function scoreCard(card, { topic, blindRank, nextLevelProgress = 0, unseen = false, recent = false,
    sameDiscipline = false, validation = false, deferred = false, consolidationCounts = null,
    preferredBoards = null, recentErrorConcept = false } = {}) {
    const tier = priorities[topic?.priority_tier] || 1;
    let score = tier - 1;
    let reason = null;
    if (topic?.is_at_risk) {
      score += 42 + 12 * tier;
      reason = topic.priority_tier === "P1" ? "risk-p1" : "risk";
    }
    if (topic?.needs_review) {
      score += 38 + 10 * tier;
      if (recentErrorConcept) score += 12;
      reason ||= "review";
    }
    if (Number.isInteger(blindRank)) {
      score += Math.max(0, 14 - 2 * blindRank);
      reason ||= topic?.priority_tier === "P1" ? "risk-p1" : "risk";
    }
    if (!topic?.needs_review || topic?.proficiency_level !== "perito") {
      score += progression[topic?.proficiency_level] || 0;
    }
    score += complexityBonus(card, topic?.proficiency_level, consolidationCounts);
    if (["descoberta", "consolidacao"].includes(topic?.proficiency_level)) {
      score += Math.min(100, Math.max(0, nextLevelProgress)) * 0.16;
      if (nextLevelProgress >= 75) reason ||= "progress";
    }
    if (unseen && card.card_type === "question") score += 6 + 3 * tier;
    if (preferredBoards && preferredBoards.size) {
      const board = normalizeBoardName(card?.content_payload?.banca);
      if (board && preferredBoards.has(board)) score += 20;
    }
    if (sameDiscipline) score -= 16;
    if (validation) { score += 180; reason = "validation"; }
    if (recent) score -= 400;
    if (deferred) score -= 300;
    return { score, reason };
  }

  function normalizeSearchText(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[ºª°]/g, "")
      .toLowerCase()
      .trim();
  }

  function compactSearchToken(value) {
    return normalizeSearchText(value).replace(/[.\s/_-]+/g, "");
  }

  function extractCardSearchText(card, { topicName = "", disciplineName = "" } = {}) {
    if (!card) return "";
    const payload = card.content_payload || {};
    const parts = [
      payload.front,
      payload.enunciado,
      payload.stem,
      payload.prompt,
      payload.titulo,
      payload.title,
      payload.subtitle,
      payload.texto,
      payload.pergunta,
      payload.legenda,
      payload.ponto_chave,
      payload.legal_basis,
      card.concept_key,
      topicName,
      disciplineName,
      ...(Array.isArray(card.legal_refs) ? card.legal_refs : [])
    ];
    return parts.filter(Boolean).join(" ");
  }

  function cardMatchesNode(card, nodeId) {
    if (!nodeId || !card) return true;
    if (card.discipline_id === nodeId) return true;
    if (card.primary_node_id === nodeId) return true;
    return Array.isArray(card.secondary_node_ids) && card.secondary_node_ids.includes(nodeId);
  }

  function matchesSearchTerm(card, query, { topicMap = null } = {}) {
    const q = normalizeSearchText(query);
    if (!q) return true;
    if (!card) return false;
    const compactQ = compactSearchToken(query);
    if (Array.isArray(card.legal_refs)) {
      for (const ref of card.legal_refs) {
        if (normalizeSearchText(ref).includes(q)) return true;
        if (compactQ && compactSearchToken(ref).includes(compactQ)) return true;
      }
    }
    const resolveName = id => {
      if (!id || !topicMap) return "";
      const node = typeof topicMap.get === "function" ? topicMap.get(id) : topicMap[id];
      return node ? (node.title || node.name || "") : "";
    };
    const topicName = [card.primary_node_id, ...(Array.isArray(card.secondary_node_ids) ? card.secondary_node_ids : [])]
      .map(resolveName)
      .filter(Boolean)
      .join(" ");
    const disciplineName = resolveName(card.discipline_id);
    const hay = normalizeSearchText(extractCardSearchText(card, { topicName, disciplineName }));
    if (hay.includes(q)) return true;
    if (compactQ && compactQ.length >= 3 && compactSearchToken(hay).includes(compactQ)) return true;
    return false;
  }

  function filterCardsByFocus(cards, { nodeId = null, query = "", topicMap = null, reportedIds = null } = {}) {
    const reportedSet = reportedIds
      ? (reportedIds instanceof Set ? reportedIds : new Set(reportedIds))
      : null;
    const isReported = id => Boolean((reportedSet && reportedSet.has(id)) || root.Papiragram?.reports?.isCardReported?.(id));
    return (Array.isArray(cards) ? cards : []).filter(card => {
      if (!card?.id || isReported(card.id)) return false;
      if (nodeId && !cardMatchesNode(card, nodeId)) return false;
      if (query && !matchesSearchTerm(card, query, { topicMap })) return false;
      return true;
    });
  }

  function topicCapped(snapshot, topic, now = Date.now()) {
    const ctx = snapshot?.client_context;
    if (!ctx || !topic || Number(topic.daily_valid_count) < proficiency.config.dailyCap) return false;
    return (topic.study_date || ctx.today) === proficiency.studyDate(now, ctx.timezone);
  }

  function rankCards(entries, { snapshot, nextLevelProgress = () => 0, seen = new Set(),
    recentViews = new Map(), now = 0, lastDisciplines = [], validationFor = () => null,
    consolidationStats = null, activeDisciplineIds = null, reportedIds = null,
    excludeIds = null, preferredBoards = null, recentErrorConcepts = null,
    focusActive = false, focusNodeId = null, focusQuery = "", topicMap = null } = {}) {
    const inFocus = Boolean(focusActive || focusNodeId || String(focusQuery || "").trim());
    const activeSet = activeDisciplineIds
      ? (activeDisciplineIds instanceof Set ? activeDisciplineIds : new Set(activeDisciplineIds))
      : null;
    const filterByCycle = Boolean(!inFocus && activeSet && activeSet.size > 0);
    const reportedSet = reportedIds
      ? (reportedIds instanceof Set ? reportedIds : new Set(reportedIds))
      : null;
    const excludeSet = excludeIds
      ? (excludeIds instanceof Set ? excludeIds : new Set(excludeIds))
      : null;
    const boardSet = preferredBoards
      ? new Set([...(preferredBoards instanceof Set ? preferredBoards : preferredBoards)]
        .map(normalizeBoardName).filter(Boolean))
      : null;
    const isReported = id => Boolean((reportedSet && reportedSet.has(id)) || root.Papiragram?.reports?.isCardReported?.(id));
    const topics = new Map((snapshot?.disciplines || []).flatMap(discipline => discipline.topics)
      .map(topic => [topic.node_id, topic]));
    const eligibleTopics = (snapshot?.disciplines || []).filter(d => !filterByCycle || activeSet.has(d.id))
      .flatMap(d => d.topics).filter(t => !focusNodeId || t.node_id === focusNodeId);
    const freePractice = eligibleTopics.length > 0 && eligibleTopics.every(t => topicCapped(snapshot, t, now));
    const blind = new Map((snapshot?.blind_spots || []).map((topic, index) => [topic.node_id, index]));
    const repeat = lastDisciplines.length >= 2 && lastDisciplines.at(-1) === lastDisciplines.at(-2)
      ? lastDisciplines.at(-1) : null;
    const queued = new Set();
    return entries.flatMap((entry, index) => {
      const { card } = entry;
      if (!card?.id || seen.has(card.id) || (excludeSet && excludeSet.has(card.id)) || queued.has(card.id) || isReported(card.id)) return [];
      const validation = validationFor(card);
      if (filterByCycle && !entry.reinforces && !validation?.ready &&
        card.discipline_id && !activeSet.has(card.discipline_id)) {
        return [];
      }
      if (inFocus && !entry.reinforces && !validation?.ready) {
        if (focusNodeId && !cardMatchesNode(card, focusNodeId)) return [];
        if (focusQuery && !matchesSearchTerm(card, focusQuery, { topicMap })) return [];
      }
      queued.add(card.id);
      const nodeId = card.primary_node_id;
      const topic = topics.get(nodeId);
      const history = snapshot?.client_context?.topics?.[nodeId]?.seen_ids;
      const last = Math.max(recentViews.get(card.id) || 0, Date.parse(card.last_answered_at) || 0);
      const recentConceptSet = recentErrorConcepts?.get?.(nodeId)
        || (Array.isArray(snapshot?.client_context?.recent_error_concepts?.[nodeId])
          ? new Set(snapshot.client_context.recent_error_concepts[nodeId]) : null);
      const result = scoreCard(card, {
        topic, blindRank: blind.get(nodeId), nextLevelProgress: topic ? nextLevelProgress(topic) : 0,
        unseen: !last && Boolean(history && !history.includes(card.id)),
        recent: last > 0 && last <= now && now - last < cooldown,
        sameDiscipline: Boolean(repeat && card.discipline_id === repeat),
        validation: validation?.ready, deferred: Boolean(validation && !validation.ready),
        consolidationCounts: resolveConsolidationCounts(nodeId, consolidationStats, snapshot),
        preferredBoards: boardSet,
        recentErrorConcept: Boolean(card.concept_key && recentConceptSet?.has?.(card.concept_key))
      });
      const quotaCapped = !freePractice && !validation?.ready && topicCapped(snapshot, topic, now);
      return [{ entry, index, ...result, quotaCapped,
        score: result.score - (quotaCapped ? proficiency.config.rotationPenalty : 0) }];
    }).sort((a, b) => b.score - a.score || a.index - b.index);
  }

  function needsLightForBlock(recentLights) {
    return Array.isArray(recentLights) &&
      recentLights.slice(-CADENCE_HISTORY_LIMIT).filter(light => !light).length >= MAX_HEAVY_IN_WINDOW;
  }

  function editorialCadence(ranked, previous, objectiveCount) {
    const prior = previous?.content_payload;
    const alternatives = ranked.filter(({ entry }) => {
      const next = entry.card.content_payload;
      return !(prior?.cluster_id && prior.cluster_id === next?.cluster_id) &&
        !(prior?.sub_angle && prior.sub_angle === next?.sub_angle);
    });
    const eligible = alternatives.length ? alternatives : ranked;
    const carousel = eligible.filter(row => row.entry.card.card_type === "carousel" && !row.quotaCapped);
    const other = eligible.filter(row => row.entry.card.card_type !== "carousel");
    if (objectiveCount >= 5 && carousel.length) return carousel;
    if (objectiveCount < 5 && other.some(row => !row.quotaCapped)) return other;
    return eligible;
  }

  function selectNextWithCadence(ranked, { lastComplexity = 0, recentLights = [], forceLight = false, recentDisciplines = [] } = {}) {
    if (!ranked.length) return null;
    const mustBeLight = forceLight || needsLightForBlock(recentLights);
    const preferAnotherDiscipline = rows => {
      const open = rows.filter(row => !row.quotaCapped);
      const preferred = open.length ? open : rows;
      return preferred.find(({ entry }) =>
        recentDisciplines.length && entry.card.discipline_id && !recentDisciplines.includes(entry.card.discipline_id)) || preferred[0];
    };
    if (mustBeLight) {
      const light = preferAnotherDiscipline(ranked.filter(({ entry }) => isLightCard(entry.card)));
      if (light) return { selected: light, adaptiveReason: forceLight ? "breather" : light.reason };
    }
    if (lastComplexity === 3) {
      const nonHeavy = preferAnotherDiscipline(ranked.filter(({ entry }) => getQuestionComplexity(entry.card) !== 3));
      if (nonHeavy) return { selected: nonHeavy, adaptiveReason: nonHeavy.reason };
    }
    const selected = preferAnotherDiscipline(ranked);
    return { selected, adaptiveReason: selected.reason };
  }

  function findReinforcement(origin, cards, seen) {
    const available = cards.filter(card => card && reinforcementTypes.includes(card.card_type) &&
      card.id !== origin.id && !seen.has(card.id));
    const exact = origin.concept_key && available.find(card => card.concept_key === origin.concept_key);
    return exact || available.find(card => origin.primary_node_id && card.primary_node_id === origin.primary_node_id);
  }

  function injectReinforcement(pending, origin, candidate, seen) {
    if (!candidate || !findReinforcement(origin, [candidate], seen)) return false;
    const first = pending.findIndex(entry => entry.card.id === candidate.id);
    if (first !== -1 && pending[first].reinforces) return false;
    for (let index = pending.length - 1; index >= 0; index--) {
      if (pending[index].card.id === candidate.id) pending.splice(index, 1);
    }
    const exact = Boolean(origin.concept_key && origin.concept_key === candidate.concept_key);
    const position = pending[0]?.reinforces ? 1 : 0;
    pending.splice(position, 0, { card: candidate, sandwich: true, reinforces: origin,
      adaptiveReason: exact ? "reinforcement" : "reinforcement-topic" });
    return true;
  }

  function createAdaptiveQueue(api, analytics) {
    let context = null;
    let storageKey = null;
    const seen = new Set();
    const checked = new Set();
    const recentViews = new Map();
    const catalog = new Map();
    const validations = new Map();
    const breatherTopics = new Set();
    const lastDisciplines = [];
    const recentLights = [];
    const consolidationStats = new Map();
    let activeDisciplineIds = null;
    let preferredBoards = new Set();
    let focusFilter = null;
    let objectiveOnly = true;
    let position = 0;
    let errors = 0;
    let dense = 0;
    let lastComplexity = 0;
    let previousCard = null;
    let objectiveCount = 0;
    let lastShownAt = 0;

    function resetCadence() {
      errors = 0;
      dense = 0;
      lastComplexity = 0;
      previousCard = null;
      objectiveCount = 0;
      recentLights.length = 0;
      lastDisciplines.length = 0;
    }

    function setContext(profile) {
      const key = profile?.user_id ? profile.user_id + "|" + (profile.active_exam_template_id || "") : null;
      if (key === context) return;
      if (profile?.user_id && storageKey !== "mh-estudos-papiragram-feed-views-v1-" + profile.user_id) seen.clear();
      if (!profile?.user_id) seen.clear();
      context = key;
      storageKey = profile?.user_id ? "mh-estudos-papiragram-feed-views-v1-" + profile.user_id : null;
      checked.clear();
      recentViews.clear();
      catalog.clear();
      validations.clear();
      breatherTopics.clear();
      consolidationStats.clear();
      resetCadence();
      position = 0;
      lastShownAt = 0;
      if (storageKey) {
        try {
          const now = Date.now();
          const stored = JSON.parse(root.localStorage?.getItem(storageKey) || "[]");
          for (const [id, at] of stored) if (at <= now && now - at < cooldown) recentViews.set(id, at);
        } catch (_) {}
      }
    }

    function remember(cards) {
      for (const card of cards) if (card?.id) catalog.set(card.id, card);
    }

    async function prepare(entries) {
      const cards = entries.map(entry => entry.card);
      remember(cards);
      const ids = [...new Set(cards.map(card => card.id))].filter(id => !checked.has(id));
      if (!ids.length || !api.listLatestCardInteractions) return;
      const key = context;
      try {
        const rows = [];
        for (let offset = 0; offset < ids.length; offset += 200) {
          rows.push(...await api.listLatestCardInteractions(ids.slice(offset, offset + 200)));
        }
        if (key !== context) return;
        ids.forEach(id => checked.add(id));
        for (const row of rows) {
          const at = Date.parse(row.answered_at);
          if (at > (recentViews.get(row.card_id) || 0)) recentViews.set(row.card_id, at);
        }
      } catch (_) {}
    }

    function shown(card, adaptive) {
      const now = Date.now();
      seen.add(card.id);
      if (storageKey) {
        recentViews.set(card.id, now);
        try {
          const recent = JSON.parse(root.localStorage?.getItem(storageKey) || "[]");
          const active = new Map(recent.filter(([, at]) => now - at < cooldown && at <= now));
          active.delete(card.id);
          active.set(card.id, now);
          root.localStorage?.setItem(storageKey, JSON.stringify([...active].slice(-300)));
        } catch (_) {}
      }
      if (!adaptive) return;
      if (now - lastShownAt >= pause) resetCadence();
      lastShownAt = now;
      previousCard = card;
      if (card.card_type === "carousel") objectiveCount = 0;
      if (card.card_type === "question" && !contracts.isFlashcard(card)) objectiveCount++;
      position++;
      if (lightTypes.includes(card.card_type)) {
        errors = 0;
        dense = 0;
      } else {
        dense = isDense(card) ? dense + 1 : 0;
      }
      lastComplexity = getQuestionComplexity(card);
      recentLights.push(isLightCard(card));
      if (recentLights.length > CADENCE_HISTORY_LIMIT) recentLights.shift();
      if (card.card_type === "question" && card.primary_node_id && lastComplexity) {
        const stat = consolidationStats.get(card.primary_node_id) || { total: 0, counts: { 1: 0, 2: 0, 3: 0 } };
        stat.total++;
        stat.counts[lastComplexity] = (stat.counts[lastComplexity] || 0) + 1;
        consolidationStats.set(card.primary_node_id, stat);
      }
      lastDisciplines.push(card.discipline_id);
      if (lastDisciplines.length > 2) lastDisciplines.shift();
      for (const [key, rule] of validations) {
        if (position > rule.at + 8 || (position > rule.at && validationMatches(card, rule))) validations.delete(key);
      }
      return position;
    }

    function answer(correct) {
      errors = correct ? 0 : errors + 1;
    }

    function validationMatches(card, rule) {
      return card.card_type === "question" && !contracts.isFlashcard(card) && card.id !== rule.origin.id &&
        (rule.origin.concept_key ? card.concept_key === rule.origin.concept_key
          : Boolean(rule.origin.primary_node_id && card.primary_node_id === rule.origin.primary_node_id));
    }

    function validationFor(card) {
      for (const rule of validations.values()) {
        if (validationMatches(card, rule)) return { ready: position >= rule.at };
      }
      return null;
    }

    function pick(pending, flashcardRhythm, shuffleDiscipline = null, extraOptions = {}) {
      if (Date.now() - lastShownAt >= pause) resetCadence();
      const excludeIds = extraOptions?.excludeIds
        ? (extraOptions.excludeIds instanceof Set ? extraOptions.excludeIds : new Set(extraOptions.excludeIds))
        : null;
      const queued = new Set(pending.map(entry => entry.card.id));
      for (const card of catalog.values()) {
        if (validationFor(card)?.ready && !seen.has(card.id) && !(excludeIds && excludeIds.has(card.id)) && !queued.has(card.id)) {
          pending.push({ card });
          queued.add(card.id);
        }
      }
      const pinned = pending.find(entry => entry.reinforces && !seen.has(entry.card.id) && !(excludeIds && excludeIds.has(entry.card.id)));
      if (pinned) return pinned;
      const ranked = rankCards(pending, { snapshot: analytics?.getSnapshot(),
        nextLevelProgress: analytics?.getNextLevelProgress, seen, recentViews,
        excludeIds, preferredBoards,
        lastDisciplines, now: Date.now(), validationFor, consolidationStats,
        activeDisciplineIds: focusFilter ? null : activeDisciplineIds,
        focusActive: Boolean(focusFilter),
        focusNodeId: focusFilter?.nodeId || null,
        focusQuery: focusFilter?.query || "",
        topicMap: focusFilter?.topicMap || null });
      const hasValidation = ranked.some(row => row.reason === "validation");
      const candidates = objectiveOnly || !flashcardRhythm || hasValidation
        ? ranked : flashcardCadence(ranked, row => row.entry.card, flashcardRhythm);
      const recentDisciplines = focusFilter || hasValidation
        ? [] : shuffleDiscipline ? [shuffleDiscipline]
        : (Array.isArray(extraOptions?.recentDisciplines) && extraOptions.recentDisciplines.length
          ? extraOptions.recentDisciplines : lastDisciplines);
      const paced = objectiveOnly || hasValidation || needsBreak()
        ? candidates : editorialCadence(candidates, previousCard, objectiveCount);
      const chosen = hasValidation
        ? { selected: ranked.find(row => row.reason === "validation") || ranked[0], adaptiveReason: "validation" }
        : selectNextWithCadence(paced, {
            lastComplexity, recentLights, forceLight: objectiveOnly ? false : needsBreak(), recentDisciplines
          });
      if (!chosen?.selected) return null;
      chosen.selected.entry.adaptiveReason = chosen.adaptiveReason;
      return chosen.selected.entry;
    }

    function needsBreak() { return errors >= 2 || dense >= 5; }

    async function addBreather(pending, current) {
      if (objectiveOnly) return false;
      const needsCadenceLight = needsBreak() || getQuestionComplexity(current) === 3 || needsLightForBlock(recentLights);
      if (!needsCadenceLight || !current.primary_node_id ||
        pending.some(entry => !seen.has(entry.card.id) && isLightCard(entry.card))) return false;
      const isAvailable = card => lightTypes.includes(card.card_type) && !seen.has(card.id);
      const key = context;
      let entry = [...catalog.values()].find(card => card.primary_node_id === current.primary_node_id && isAvailable(card));
      if (!entry && !breatherTopics.has(current.primary_node_id)) {
        const cards = await api.listApprovedCards({ nodeId: current.primary_node_id, cardTypes: lightTypes }).catch(() => null);
        if (key !== context) return false;
        if (cards) {
          breatherTopics.add(current.primary_node_id);
          remember(cards);
          entry = cards.find(isAvailable);
        }
      }
      if (!entry) return false;
      if (!pending.some(item => item.card.id === entry.id)) pending.push({ card: entry });
      return true;
    }

    function reinforceFromMemory(pending, origin) {
      if (objectiveOnly) return false;
      const unavailable = new Set([...seen, ...pending.filter(entry => entry.reinforces).map(entry => entry.card.id)]);
      return injectReinforcement(pending, origin, findReinforcement(origin,
        [...pending.map(entry => entry.card), ...catalog.values()], unavailable), seen);
    }

    function scheduleDirectValidation(origin) {
      if (!objectiveOnly || !origin?.id) return false;
      const key = origin.concept_key || origin.primary_node_id;
      if (!key) return false;
      validations.set(key, { origin, at: position + 2 });
      return true;
    }

    async function fetchReinforcement(origin) {
      const key = context;
      const pair = await api.getSandwichPair?.({ cardId: origin.id, excludeIds: [...seen] }).catch(() => null);
      if (key !== context) return null;
      if (pair?.success) remember([pair.reinforcement, pair.validation]);
      if (objectiveOnly) {
        const rule = { origin };
        const hasCandidate = [...catalog.values()].some(card => !seen.has(card.id) && validationMatches(card, rule));
        if (!hasCandidate && origin.primary_node_id && typeof api.listApprovedCards === "function") {
          const exact = origin.concept_key
            ? await api.listApprovedCards({ nodeId: origin.primary_node_id, cardType: "question", conceptKey: origin.concept_key }).catch(() => [])
            : [];
          if (key !== context) return null;
          remember(exact);
          const hasExact = [...catalog.values()].some(card => !seen.has(card.id) && validationMatches(card, rule));
          if (!hasExact) {
            const topicCards = await api.listApprovedCards({ nodeId: origin.primary_node_id, cardType: "question" }).catch(() => []);
            if (key !== context) return null;
            remember(topicCards);
          }
        }
        return null;
      }
      const match = findReinforcement(origin, [pair?.reinforcement], seen);
      if (match) return match;
      if (!origin.primary_node_id) return null;
      const options = { nodeId: origin.primary_node_id, cardTypes: reinforcementTypes };
      const exact = origin.concept_key
        ? await api.listApprovedCards({ ...options, conceptKey: origin.concept_key }).catch(() => []) : [];
      const candidates = findReinforcement(origin, exact, seen)
        ? exact : await api.listApprovedCards(options).catch(() => []);
      if (key !== context) return null;
      remember(candidates);
      return findReinforcement(origin, candidates, seen);
    }

    function readReinforcement(entry) {
      if (!entry.reinforces || entry.validationScheduled) return;
      entry.validationScheduled = true;
      const origin = entry.reinforces;
      const key = origin.concept_key || origin.primary_node_id;
      if (!key) return;
      const rule = { origin, at: position + 2 };
      validations.set(key, rule);
      if ([...catalog.values()].some(card => !seen.has(card.id) && validationMatches(card, rule))) return;
      api.listApprovedCards({ nodeId: origin.primary_node_id, cardType: "question", conceptKey: origin.concept_key })
        .then(cards => { if (validations.get(key) === rule) remember(cards); }).catch(() => {});
    }

    function setActiveDisciplines(ids) {
      activeDisciplineIds = Array.isArray(ids) ? new Set(ids) : (ids instanceof Set ? ids : null);
    }

    function setPreferredBoards(boards) {
      preferredBoards = new Set(
        (Array.isArray(boards) || boards instanceof Set ? [...boards] : [])
          .map(normalizeBoardName)
          .filter(Boolean)
      );
    }

    function setFocusFilter(nextFocus) {
      focusFilter = nextFocus ? { ...nextFocus } : null;
      validations.clear();
      breatherTopics.clear();
      resetCadence();
    }

    function setObjectiveOnly(value) {
      objectiveOnly = value !== false;
    }

    return { setContext, setActiveDisciplines, setPreferredBoards, getPreferredBoards: () => [...preferredBoards], setFocusFilter, setObjectiveOnly, isObjectiveOnly: () => objectiveOnly, getFocusFilter: () => focusFilter, seen, shown, answer, resetCadence, prepare, pick, addBreather,
      withinReinforcementWindow: shownAt => position - shownAt <= 1,
      reinforceFromMemory, fetchReinforcement, readReinforcement, scheduleDirectValidation,
      inject: (pending, origin, candidate) => injectReinforcement(pending, origin, candidate, seen) };
  }

  function interleaveByDiscipline(items, getDiscipline) {
    const groups = new Map();
    for (const item of items) {
      const key = getDiscipline(item);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    const ordered = [];
    for (let i = 0; ordered.length < items.length; i++) {
      for (const group of groups.values()) if (i < group.length) ordered.push(group[i]);
    }
    return ordered;
  }

  function createExplorePager(page, getPage, disciplinesByNode = new Map()) {
    const nodeIds = [...new Set(page.nodeIds || [])];
    const disciplineIds = [...new Set(page.disciplineIds || [])];
    const byNode = !page.nodeId && !page.disciplineId && nodeIds.length > 1;
    const byDiscipline = !page.nodeId && !page.disciplineId && !nodeIds.length && disciplineIds.length > 1;
    const multiple = byNode || byDiscipline;
    let sources = byNode ? nodeIds.map(nodeId => ({ nodeId })) : byDiscipline
      ? disciplineIds.map(disciplineId => ({ disciplineId }))
      : [{ nodeId: page.nodeId || (!page.disciplineId ? nodeIds[0] : null), disciplineId: page.disciplineId || disciplineIds[0] }];
    sources = interleaveByDiscipline(sources, source => source.disciplineId || disciplinesByNode.get(source.nodeId))
      .map(source => ({ ...source, offset: 0, useOffset: false }));
    const emitted = new Set();
    const limit = multiple ? Math.min(5, page.limit) : page.limit;

    return async function nextPage() {
      const cards = [];
      while (sources.length && !cards.length) {
        const batch = sources.slice(0, 4);
        const results = await Promise.all(batch.map(({ nodeId, disciplineId, offset, useOffset }) =>
          getPage({ ...page, nodeId, disciplineId, offset: useOffset ? offset : 0, limit, excludeIds: [...emitted] })));
        const failure = results.find(result => !result.success);
        if (failure) return failure;
        sources = sources.slice(batch.length);
        results.forEach((result, index) => {
          const source = batch[index];
          let added = 0;
          for (const card of result.cards) {
            if (emitted.has(card.id)) continue;
            emitted.add(card.id);
            cards.push(card);
            added++;
          }
          if (result.pagination.has_more) {
            if (added > 0) {
              sources.push({ ...source, offset: source.offset + limit });
            } else if (!source.useOffset && result.cards.length > 0) {
              sources.push({ ...source, offset: source.offset + limit, useOffset: true });
            }
          }
        });
      }
      return { success: true, cards: interleaveByDiscipline(cards, card => card.discipline_id),
        pagination: { has_more: sources.length > 0 } };
    };
  }

  function createSessionHistory(maxSize = 20) {
    const items = [];
    let index = -1;
    const cap = Math.max(2, Number(maxSize) || 20);

    function push(item) {
      if (!item) return index;
      if (index >= 0 && items[index]?.card?.id === item.card?.id) {
        items[index] = item;
        return index;
      }
      if (index < items.length - 1) items.splice(index + 1);
      items.push(item);
      if (items.length > cap) items.shift();
      index = items.length - 1;
      return index;
    }

    function canGoBack() { return index > 0; }
    function canGoForward() { return index >= 0 && index < items.length - 1; }
    function isAtStart() { return index <= 0; }

    function back() {
      if (!canGoBack()) return null;
      index--;
      return items[index];
    }

    function forward() {
      if (!canGoForward()) return null;
      index++;
      return items[index];
    }

    function clear() {
      items.length = 0;
      index = -1;
    }

    return {
      push,
      back,
      forward,
      canGoBack,
      canGoForward,
      isAtStart,
      clear,
      current: () => (index >= 0 ? items[index] : null),
      size: () => items.length,
      index: () => index
    };
  }

  function canActivatePullToRefresh({
    onboarding = false,
    feedSource = "for_you",
    canGoBack = false,
    bodyScrollTop = 0,
    hasOverlay = false,
    isHorizontalLock = false
  } = {}) {
    return Boolean(
      !onboarding &&
      (feedSource === "for_you" || feedSource === "explore") &&
      !canGoBack &&
      Number(bodyScrollTop) <= 2 &&
      !hasOverlay &&
      !isHorizontalLock
    );
  }

  const DOUBLE_TAP_IGNORE_SELECTOR = "button, a, input, select, textarea, label, .ig-opt, .ig-options, .ig-car-nav, .ig-car-dots, .pg-report-link, .pg-card-more-wrap, .ig-topbar, .pg-card-status, .pg-comment-foot";

  function shouldIgnoreDoubleTap({ closestBlocked = false, movedPx = 0, isHorizontalLock = false } = {}) {
    return Boolean(closestBlocked || Number(movedPx) > 12 || isHorizontalLock);
  }

  function shouldUseContinuousFeed({
    isGuestChallenge = false,
    onboarding = false,
    isAuth = false,
    isSettingUp = false,
    isChallengeCard = false,
    isEmpty = false
  } = {}) {
    return !Boolean(isGuestChallenge || onboarding || isAuth || isSettingUp || isChallengeCard || isEmpty);
  }

  function createContinuousBatchTracker({ initialSize = 6, pageSize = 6 } = {}) {
    const mountedIds = new Set();
    return {
      initialSize: Math.max(6, Math.min(8, Number(initialSize) || 6)),
      pageSize: Math.max(1, Number(pageSize) || 6),
      filterNewItems(items = []) {
        const accepted = [];
        for (const item of items) {
          const id = item?.card?.id || item?.id || null;
          if (!id || mountedIds.has(id)) continue;
          mountedIds.add(id);
          accepted.push(item);
        }
        return accepted;
      },
      has(id) { return Boolean(id && mountedIds.has(id)); },
      add(id) { if (id) mountedIds.add(id); },
      reset() { mountedIds.clear(); },
      size() { return mountedIds.size; }
    };
  }

  function createVisibilityTimerController({
    durationSeconds = 10,
    remainingMs = durationSeconds * 1000,
    now = () => root.performance.now(),
    requestFrame = callback => root.requestAnimationFrame(callback),
    cancelFrame = id => root.cancelAnimationFrame(id),
    onTick,
    onExpire
  } = {}) {
    let remaining = remainingMs;
    let startedAt = null;
    let frame = null;
    let finished = false;

    function read(at) {
      return startedAt === null ? remaining : Math.max(0, remaining - Math.max(0, at - startedAt));
    }

    function finish() {
      remaining = read(now());
      startedAt = null;
      finished = true;
      if (frame !== null) cancelFrame(frame);
      frame = null;
      return remaining;
    }

    function paint() {
      const left = read(now());
      if (left === 0) {
        finish();
        onTick?.(0);
        onExpire?.();
      } else {
        onTick?.(left);
      }
    }

    function tick() {
      frame = null;
      paint();
      if (startedAt !== null) frame = requestFrame(tick);
    }

    function setActive(active) {
      if (finished || active === (startedAt !== null)) return;
      if (active) {
        startedAt = now();
        tick();
      } else {
        remaining = read(now());
        startedAt = null;
        if (frame !== null) cancelFrame(frame);
        frame = null;
        paint();
      }
    }

    return { setActive, finish, getRemainingMs: () => read(now()) };
  }

  function createExposureObserver({
    rootEl = null,
    threshold = 0.5,
    minDurationMs = 350,
    IntersectionObserverImpl = root.IntersectionObserver,
    setTimer = (fn, ms) => root.setTimeout(fn, ms),
    clearTimer = id => root.clearTimeout(id),
    onExpose
  } = {}) {
    const entriesByEl = new Map();
    const elByItem = new WeakMap();
    const firedItems = new WeakSet();
    let observer = null;

    function cancelTimer(rec) {
      if (rec?.timer != null) {
        clearTimer(rec.timer);
        rec.timer = null;
      }
    }

    function cleanupTarget(el) {
      const rec = entriesByEl.get(el);
      if (!rec) return;
      cancelTimer(rec);
      entriesByEl.delete(el);
      observer?.unobserve?.(el);
    }

    function fire(item, el = null) {
      if (!item || item._shownRecorded || firedItems.has(item)) return false;
      firedItems.add(item);
      const target = el || elByItem.get(item) || null;
      if (target) cleanupTarget(target);
      onExpose?.(item, target);
      return true;
    }

    function handleEntries(entries) {
      for (const entry of entries || []) {
        const rec = entriesByEl.get(entry.target);
        if (!rec) continue;
        if (rec.item._shownRecorded || firedItems.has(rec.item)) {
          cleanupTarget(entry.target);
          continue;
        }
        const visible = Boolean(entry.isIntersecting && entry.intersectionRatio >= threshold);
        if (visible) {
          if (minDurationMs <= 0) {
            fire(rec.item, entry.target);
          } else if (rec.timer == null) {
            rec.timer = setTimer(() => {
              rec.timer = null;
              fire(rec.item, entry.target);
            }, minDurationMs);
          }
        } else {
          cancelTimer(rec);
        }
      }
    }

    function observe(el, item) {
      if (!el || !item || item._shownRecorded || firedItems.has(item)) return () => {};
      elByItem.set(item, el);
      if (typeof IntersectionObserverImpl !== "function") return () => {};
      if (!observer) {
        observer = new IntersectionObserverImpl(handleEntries, { root: rootEl || null, threshold });
      }
      if (entriesByEl.has(el)) cleanupTarget(el);
      entriesByEl.set(el, { target: el, item, timer: null });
      observer.observe(el);
      return () => cleanupTarget(el);
    }

    function triggerNow(item) {
      return fire(item);
    }

    function disconnect() {
      for (const rec of entriesByEl.values()) cancelTimer(rec);
      entriesByEl.clear();
      observer?.disconnect?.();
      observer = null;
    }

    return { observe, triggerNow, unobserve: cleanupTarget, disconnect };
  }

  function quotaBlocks(access, item) {
    return Boolean(item?.card && !item.resolved && !item.challenge && !item.visitorChallenge &&
      access?.remaining === 0 && access.quota_types?.includes(item.card.card_type) &&
      !access.counted_ids?.includes(item.card.id));
  }

  const engine = Object.freeze({
    quotaBlocks, normalizeBoardName, createExposureObserver,
    getQuestionComplexity, isLightCard, complexityBonus, selectNextWithCadence,
    normalizeSearchText, compactSearchToken, extractCardSearchText, cardMatchesNode, matchesSearchTerm, filterCardsByFocus,
    createSessionHistory, canActivatePullToRefresh, shouldIgnoreDoubleTap, DOUBLE_TAP_IGNORE_SELECTOR,
    shouldUseContinuousFeed, createContinuousBatchTracker, createVisibilityTimerController, flashcardCadence,
    scoreCard, rankCards, topicCapped, findReinforcement, injectReinforcement, createAdaptiveQueue, createExplorePager
  });
  if (typeof module === "object" && module.exports) module.exports = engine;
  else root.Papiragram = Object.assign(root.Papiragram || {}, { feedEngine: engine });
})(typeof window !== "undefined" ? window : globalThis);
