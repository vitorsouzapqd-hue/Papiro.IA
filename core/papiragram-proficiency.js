(function (root) {
  "use strict";

  const config = Object.freeze({
    recentWindow: 20, dailyCap: 12, rotationPenalty: 350, objectiveShare: 70,
    hardCatalogMin: 5, hardAttempts: 3, hardAccuracy: 75,
    reviewDays: Object.freeze({ P1: 14, P2: 21, P3: 30 }),
    reviewAttempts: 3, reviewHits: 2, reviewSmallCatalog: 4,
    intro: "Seu nível depende da prática em dias diferentes, da variedade e dos acertos recentes. Até 12 tentativas por assunto por dia valem para a proficiência. Depois, o Treino Livre segue valendo XP e Caderno de Erros.",
    review: Object.freeze({
      title: 'Quando aparece "Revisar"?',
      description: "O aviso aparece quando a revisão do assunto vence. Acerte 2 de 3 tentativas para atualizar sua revisão, ou acerte 1 questão em um assunto com menos de 4 disponíveis."
    }),
    stages: Object.freeze([
      { id: "novo", label: "Novo", summary: "Comece pelo primeiro card de prática." },
      { id: "descoberta", label: "Descoberta", attempts: 1, days: 1, summary: "Questões e flashcards já contam para o primeiro contato." },
      { id: "consolidacao", label: "Consolidação", attempts: 15, days: 3, span: 5, coverage: 50, cap: 8, accuracy: 65,
        summary: "No catálogo completo, 70% das tentativas recentes precisam ser questões. Com poucas questões, a exigência diminui." },
      { id: "dominado", label: "Dominado", attempts: 30, days: 7, span: 14, coverage: 75, cap: 18, accuracy: 80, retention: 70,
        summary: "Depois de chegar aqui, mantenha 70% de acerto recente e as demais metas." },
      { id: "perito", label: "Perito", attempts: 50, days: 12, span: 30, coverage: 80, cap: 25, accuracy: 85, retention: 75,
        summary: "Mantenha 75% de acerto recente. Com 5 questões de nível 2 ou 3 no catálogo, também precisa acertar 75% em pelo menos 3 tentativas desses níveis na janela recente." }
    ].map(stage => Object.freeze({ key: stage.id, ...stage })))
  });
  const dayMs = 86_400_000;
  const count = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;
  const rate = (hits, attempts) => attempts > 0 ? 100 * hits / attempts : 0;
  const ceiling = (total, percent) => Math.ceil(total * percent / 100);
  const coverageNeeded = (stage, catalog) => stage.coverage ? Math.min(ceiling(catalog, stage.coverage), stage.cap) : 0;
  const objectiveNeeded = (catalog, window) => Math.max(1, Math.min(catalog, ceiling(window, config.objectiveShare)));
  const mastered = stage => stage === "dominado" || stage === "perito";

  const dayFormatters = new Map();
  function studyDate(time, timezone = "America/Sao_Paulo") {
    if (!dayFormatters.has(timezone)) {
      dayFormatters.set(timezone, new Intl.DateTimeFormat("en", {
        timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit"
      }));
    }
    const parts = dayFormatters.get(timezone).formatToParts(time);
    const fields = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return [fields.year, fields.month, fields.day].join("-");
  }

  function windowStats(recent) {
    const hard = recent.filter(row => row.difficulty >= 2);
    return {
      size: recent.length, hits: recent.filter(row => row.correct).length,
      objective: recent.filter(row => row.objective).length, hard: hard.length,
      hardHits: hard.filter(row => row.correct).length
    };
  }

  function classifyWithCoverage(topic) {
    const previous = topic.previous_stage;
    const catalog = count(topic.catalog_total);
    const seen = count(topic.seen_cards);
    const recent = topic.recent || [];
    const w = windowStats(recent);
    const rank = config.stages.findIndex(stage => stage.id === previous);
    for (let i = config.stages.length - 1; i > 1; i--) {
      const stage = config.stages[i];
      const retained = rank === i || (previous === "perito" && stage.id === "dominado");
      const required = coverageNeeded(stage, catalog);
      const coverage = retained && topic.stage_coverage_required != null
        ? Math.min(required, topic.stage_coverage_required) : required;
      if (count(topic.total_attempts) >= stage.attempts && count(topic.distinct_days) >= stage.days &&
        count(topic.span_days) >= stage.span && seen >= coverage && w.objective >= objectiveNeeded(catalog, w.size) &&
        w.hits * 100 >= w.size * (retained ? stage.retention ?? stage.accuracy : stage.accuracy) &&
        (stage.id !== "perito" || count(topic.n2_n3_catalog) < config.hardCatalogMin ||
          w.hard >= config.hardAttempts && w.hardHits * 100 >= w.hard * config.hardAccuracy)) {
        return { stage: stage.id, coverage };
      }
    }
    return { stage: count(topic.total_attempts) >= 1 && count(topic.distinct_days) >= 1 ? "descoberta" : "novo", coverage: 0 };
  }

  function classify(topic) {
    return classifyWithCoverage(topic).stage;
  }

  function reviewSince(topic, detail, at) {
    if (detail.review_since) return Date.parse(detail.review_since);
    if (!mastered(detail.stage || topic.proficiency_level)) return null;
    if (detail.fsrs_exists) {
      const due = Date.parse(detail.fsrs_due_at);
      return due <= at ? due : null;
    }
    const threshold = Date.parse(topic.last_seen_at) + (config.reviewDays[topic.priority_tier] || config.reviewDays.P3) * dayMs;
    return at > threshold ? threshold : null;
  }

  function updateTopic(topic, detail, attempt, ctx) {
    const date = studyDate(attempt.now, ctx.timezone);
    const pendingDays = detail.pending_days ||= {};
    const current = pendingDays[date] ?? (date === (topic.study_date || ctx.today) ? count(topic.daily_valid_count) : 0);
    if (attempt.is_proficiency_counted === false || (attempt.is_proficiency_counted == null && current >= config.dailyCap)) return false;

    pendingDays[date] = current + 1;
    if (!topic.study_date || date >= topic.study_date) {
      topic.study_date = date;
      topic.daily_valid_count = current + 1;
    }
    const seenAt = Date.parse(topic.last_seen_at) || 0;
    const reviewAt = reviewSince(topic, detail, attempt.now);
    const objective = attempt.card_type !== "flashcard";
    const pendingOrder = detail.pending_order = Math.max(
      detail.pending_order || 0, ...detail.recent.map(row => Number(row.n) || 0)
    ) + 1;
    const at = new Date(attempt.now).toISOString();
    detail.recent.push({ at, n: pendingOrder, correct: attempt.is_correct, objective, difficulty: attempt.difficulty || 0 });
    detail.recent.sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.n - a.n);
    detail.recent.length = Math.min(config.recentWindow, detail.recent.length);
    detail.correct = count(detail.correct) + Number(attempt.is_correct);
    const first = detail.first_day && detail.first_day < date ? detail.first_day : date;
    const last = detail.last_day && detail.last_day > date ? detail.last_day : date;
    Object.assign(detail, { first_day: first, last_day: last });
    topic.total_attempts++;
    if (!current) topic.distinct_days++;
    topic.span_days = Math.round((Date.parse(last) - Date.parse(first)) / dayMs);
    topic.last_seen_at = new Date(Math.max(seenAt, attempt.now)).toISOString();
    if (objective && attempt.card_id && !detail.seen_ids.includes(attempt.card_id)) detail.seen_ids.push(attempt.card_id);
    topic.seen_cards = Math.min(topic.catalog_total, detail.seen_ids.length);
    topic.unique_coverage_pct = rate(topic.seen_cards, topic.catalog_total);
    topic.accuracy_pct = rate(detail.correct, topic.total_attempts);
    const w = windowStats(detail.recent);
    topic.recent_accuracy_pct = rate(w.hits, w.size);
    const previous = detail.stage || topic.proficiency_level;
    const next = classifyWithCoverage({ ...topic, recent: detail.recent, previous_stage: previous,
      stage_coverage_required: detail.stage_coverage_required });
    Object.assign(detail, { stage: next.stage, previous_stage: previous, stage_coverage_required: next.coverage });
    topic.proficiency_level = next.stage;
    topic.is_at_risk = topic.total_attempts >= 5 && topic.recent_accuracy_pct < config.stages[2].accuracy;
    if (reviewAt !== null && attempt.now >= reviewAt) {
      const sequence = [...(detail.review_recent || []), attempt.is_correct].slice(-config.reviewAttempts);
      const hits = sequence.filter(Boolean).length;
      const completed = topic.catalog_total < config.reviewSmallCatalog
        ? objective && attempt.is_correct
        : sequence.length === config.reviewAttempts && hits >= config.reviewHits;
      Object.assign(detail, { review_recent: completed ? [] : sequence, review_streak_attempts: completed ? 0 : sequence.length,
        review_streak_hits: completed ? 0 : hits, review_since: completed ? null : new Date(reviewAt).toISOString() });
      if (completed) detail.fsrs_due_at = null;
      topic.needs_review = !completed;
    } else {
      topic.needs_review = reviewAt !== null;
    }
    return true;
  }

  const api = Object.freeze({ config, classify, coverageNeeded, objectiveNeeded, studyDate, updateTopic, windowStats });
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Papiragram.proficiency = api;
})(typeof window !== "undefined" ? window : globalThis);
