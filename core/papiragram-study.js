(function () {
  "use strict";

  const DAY = 86_400_000;
  const FOCUS_SIZE = 4;
  const MASTERY = 7;
  const CATALOG_VERSION = 3;

  async function all(fetchPage) {
    const rows = [];
    for (let offset = 0; ; offset += 100) {
      const page = await fetchPage({ limit: 100, offset });
      rows.push(...page);
      if (page.length < 100) return rows;
    }
  }

  function cardRating(correct, elapsedMs, reps) {
    if (!correct) return 1;
    if (elapsedMs > 75_000) return 2;
    return Number.isFinite(elapsedMs) && elapsedMs < 15_000 && reps > 0 ? 4 : 3;
  }

  function updateMemory(previous, correct, elapsedMs, now = Date.now()) {
    const reps = previous.reps ?? 0;
    const rating = cardRating(correct, elapsedMs, reps);
    const elapsed = previous.last_review_at ? Math.max(0, (now - Date.parse(previous.last_review_at)) / DAY) : 0;
    const stability = Math.max(0.1, reps ? previous.stability ?? 1 : 1);
    const difficulty = previous.difficulty ?? 5;
    // Curva de esquecimento de FSRS 4.5, com progressão ajustada para revisões por tópico.
    const recall = (1 + (19 / 81) * elapsed / stability) ** -0.5;
    const growth = [0, 0, 0.18, 0.32, 0.65][rating];
    const nextStability = correct
      ? Math.min(365, stability + growth * (1 + stability / 3) * (1 + (1 - recall)) * (1.2 - difficulty / 15))
      : Math.max(0.1, stability * 0.55);
    const scheduled = correct ? Math.max(1, Math.round(nextStability)) : 0;
    return {
      ...previous,
      focus_state: nextStability >= MASTERY ? "mastered" : previous.focus_state,
      stability: nextStability,
      difficulty: Math.min(10, Math.max(1, difficulty + [0, 0.8, 0.2, -0.15, -0.45][rating])),
      elapsed_days: Math.floor(elapsed),
      scheduled_days: scheduled,
      reps: reps + 1,
      lapses: (previous.lapses ?? 0) + Number(!correct),
      fsrs_state: correct ? 2 : (reps ? 3 : 1),
      due_date: new Date(now + scheduled * DAY).toISOString(),
      last_review_at: new Date(now).toISOString(),
      last_error_at: correct ? previous.last_error_at ?? null : new Date(now).toISOString(),
      needs_sandwich_reinforcement: !correct
    };
  }

  function create(api) {
    const state = new Map();
    let topics = [];
    let catalogTopics = [];
    let taxonomy = new Map();
    let enabled = false;
    const seenQuestions = new Set();
    const seenReinforcement = new Set();
    const exploreValidation = new Set();

    function disciplineFor(node) {
      while (node.parent_id && taxonomy.has(node.parent_id)) node = taxonomy.get(node.parent_id);
      return node.id;
    }

    function readStudyCache(examId) {
      try {
        const raw = sessionStorage.getItem("mh-sync-study-" + examId);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || Date.now() - parsed.ts > 300_000 || parsed.catalogVersion !== CATALOG_VERSION) return null;
        return parsed;
      } catch (_) { return null; }
    }

    function writeStudyCache(examId, nodes, links) {
      try {
        sessionStorage.setItem("mh-sync-study-" + examId, JSON.stringify({ ts: Date.now(), catalogVersion: CATALOG_VERSION, nodes, links }));
      } catch (_) {}
    }

    async function load(examId) {
      const cached = readStudyCache(examId);
      const [nodes, links, fsrs] = cached
        ? [cached.nodes, cached.links, await all(api.listNodeFsrs)]
        : await Promise.all([
            all(api.listTaxonomyNodes),
            all(page => api.listExamTemplateNodes({ ...page, templateId: examId })),
            all(api.listNodeFsrs)
          ]);
      if (!cached) writeStudyCache(examId, nodes, links);
      const ordered = window.Papiragram.orderTaxonomyTree(nodes);
      taxonomy = new Map(ordered.map(node => [node.id, node]));
      const parents = new Set(ordered.map(node => node.parent_id));
      const linked = new Set(links.map(link => link.node_id));
      catalogTopics = ordered.filter(node => node.level > 1 && !parents.has(node.id)).map(node => ({
        node_id: node.id,
        discipline_id: disciplineFor(node),
        in_exam: linked.has(node.id)
      }));
      topics = catalogTopics.filter(item => item.in_exam).map(({ node_id, discipline_id }) => ({ node_id, discipline_id }));
      state.clear();
      fsrs.forEach(row => state.set(row.node_id, row));
      return topics;
    }

    async function fillFocus() {
      const focus = topics.filter(topic => state.get(topic.node_id)?.focus_state === "active");
      for (const topic of focus.slice(FOCUS_SIZE)) {
        const row = { ...state.get(topic.node_id), focus_state: "queued" };
        await api.upsertNodeFsrs(row);
        state.set(row.node_id, row);
      }
      let slots = FOCUS_SIZE - Math.min(focus.length, FOCUS_SIZE);
      for (const topic of topics) {
        if (!slots) break;
        const prior = state.get(topic.node_id);
        if (prior && prior.focus_state !== "queued") continue;
        const row = { ...topic, ...prior, focus_state: "active" };
        await api.upsertNodeFsrs(row, { initialize: !prior });
        state.set(row.node_id, row);
        slots--;
      }
    }

    async function activate() {
      if (enabled || !topics.length) return;
      const active = new Set((await all(api.listActiveNodes)).map(row => row.node_id));
      const missing = topics.filter(topic => !active.has(topic.node_id));
      for (let i = 0; i < missing.length; i += 100) await api.addActiveNodes(missing.slice(i, i + 100));
      await fillFocus();
      enabled = true;
    }

    async function nextQuestion({ reshuffle = false, excludeIds = null } = {}) {
      await activate();
      if (!window.PAPIRAGRAM_LOCAL_ONBOARDING) {
        const latest = await all(api.listNodeFsrs);
        state.clear();
        latest.forEach(row => state.set(row.node_id, row));
      }
      await fillFocus();
      const now = Date.now();
      const eligible = topics.map(topic => state.get(topic.node_id)).filter(row =>
        row && (row.focus_state === "active" || (row.focus_state === "mastered" && Date.parse(row.due_date) <= now)))
        .sort((a, b) => Number(!a.needs_sandwich_reinforcement) - Number(!b.needs_sandwich_reinforcement) ||
          (Date.parse(a.due_date) || now) - (Date.parse(b.due_date) || now));
      const order = reshuffle ? [...eligible].sort(() => Math.random() - 0.5) : eligible;
      const excluded = [...seenQuestions, ...(excludeIds || [])];
      for (const node of order) {
        if (typeof api.getStudyNextQuestion === "function") {
          const card = await api.getStudyNextQuestion({ nodeId: node.node_id, excludeIds: excluded, reshuffle });
          if (card) return card;
          continue;
        }
        for (let offset = 0; ; offset += 20) {
          const cards = await api.listApprovedCards({ nodeId: node.node_id, cardType: "question", offset });
          const available = cards.filter(candidate => !seenQuestions.has(candidate.id) && !excludeIds?.has(candidate.id));
          const card = available[reshuffle ? Math.floor(Math.random() * available.length) : 0];
          if (card) return card;
          if (cards.length < 20) break;
        }
      }
      return null;
    }

    async function recordQuestion(card, correct, elapsedMs) {
      seenQuestions.add(card.id);
      if (!window.PAPIRAGRAM_LOCAL_ONBOARDING) return;
      const topic = topics.find(node => node.node_id === card.primary_node_id)
        || catalogTopics.find(node => node.node_id === card.primary_node_id);
      if (!topic) return;
      const previous = state.get(topic.node_id) || { ...topic, focus_state: "queued" };
      const next = updateMemory(previous, correct, elapsedMs);
      if (!correct && previous.focus_state === "mastered") next.focus_state = "queued";
      await api.upsertNodeFsrs(next);
      state.set(topic.node_id, next);
    }

    async function sandwich(card, feedSource) {
      const nodeId = card.primary_node_id;
      if (!nodeId) return [];
      const policy = typeof api.getCatalogPolicy === "function"
        ? await api.getCatalogPolicy().catch(() => null)
        : { objective_questions_only: true };
      if (!policy) return [];
      const objectiveOnly = policy.objective_questions_only !== false;
      const types = objectiveOnly ? [] : ["carousel", "short_post", "poll"];
      const parentId = taxonomy.get(nodeId)?.parent_id;
      const [candidateSets, validations] = await Promise.all([
        Promise.all(types.map(cardType => api.listApprovedCards({ nodeId, cardType, limit: 5 }))),
        api.listApprovedCards({ nodeId, cardType: "question", limit: 50 })
      ]);
      const candidates = candidateSets.flat();
      const consumed = candidates.length ? await api.listCardInteractions({ cardIds: candidates.map(item => item.id) }) : [];
      const used = new Set(consumed.map(row => row.card_id));
      let reinforcement = candidates.find(item => !used.has(item.id) && !seenReinforcement.has(item.id)) || candidates[0];
      if (!reinforcement && parentId) {
        const fallback = await Promise.all(types.map(cardType => api.listApprovedCards({ nodeId: parentId, cardType, limit: 1 })));
        reinforcement = fallback.flat()[0];
      }
      if (reinforcement) seenReinforcement.add(reinforcement.id);
      const usedQuestions = feedSource === "explore" ? exploreValidation : seenQuestions;
      const validation = validations.find(item => item.id !== card.id && !usedQuestions.has(item.id));
      if (feedSource === "explore") {
        exploreValidation.add(card.id);
        if (validation) exploreValidation.add(validation.id);
      }
      return [reinforcement, validation].filter(Boolean);
    }

    return {
      load, activate, nextQuestion, recordQuestion, sandwich,
      topics: () => topics,
      allTopics: () => catalogTopics,
      allNodes: () => [...taxonomy.values()],
      node: id => taxonomy.get(id),
      memory: id => state.get(id)
    };
  }

  window.mhPapiragramStudy = Object.freeze({ create, all, cardRating, updateMemory });
})();
