(function (root) {
  "use strict";

  const pg = root.Papiragram || {};
  const doc = root.document;
  const maxAge = 60_000;
  const dayMs = 86_400_000;
  const carouselKey = "mh-estudos-papiragram-seen-carousels";
  const proficiency = typeof module === "object" && module.exports ? require("./papiragram-proficiency.js") : pg.proficiency;
  const gamification = typeof module === "object" && module.exports ? require("./papiragram-gamification.js") : pg.gamification;
  const { config: PROFICIENCY_CONFIG, classify, coverageNeeded, objectiveNeeded, studyDate, windowStats } = proficiency;
  const levels = PROFICIENCY_CONFIG.stages;

  function formatStageCriteria(stage, recentWindow = PROFICIENCY_CONFIG.recentWindow) {
    if (!stage?.attempts) return "0 tentativas";
    if (stage.attempts === 1) return "A partir de 1 tentativa";
    const parts = [format(stage.attempts) + "+ tentativas"];
    if (stage.days) parts.push(format(stage.days) + "+ dias diferentes");
    if (stage.span) parts.push(format(stage.span) + "+ dias de intervalo");
    if (stage.coverage) parts.push("Veja " + format(stage.coverage) + "% das questões, até " + format(stage.cap));
    if (stage.accuracy) parts.push(format(stage.accuracy) + "% de acerto recente (até " + format(recentWindow) + " tentativas)");
    return parts.join(" · ");
  }

  function getProficiencyGuide(config = PROFICIENCY_CONFIG) {
    const recentWindow = Number(config?.recentWindow) || PROFICIENCY_CONFIG.recentWindow;
    const stages = (config?.stages || []).map(stage => ({
      key: stage.key || stage.id,
      label: stage.label,
      summary: stage.summary || "",
      criteria: formatStageCriteria(stage, recentWindow)
    }));
    return {
      intro: config?.intro || "",
      recentWindow,
      review: config?.review || { title: "", description: "" },
      stages
    };
  }
  const count = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;
  const rate = (hits, attempts) => attempts > 0 ? 100 * hits / attempts : 0;
  const format = value => count(value).toLocaleString("pt-BR");
  const isValidTime = ms => Number.isFinite(ms) && ms >= 500 && ms <= 180000;
  let account = null;
  let template = null;
  let baseline = null;
  let view = null;
  let received = 0;
  let request = null;
  let revision = 0;
  let clock = null;
  let observer = null;
  let channel = null;
  const pending = new Map();
  const seenInMemory = new Map();

  function requirements(topic) {
    const current = levels.findIndex(level => level.id === topic?.proficiency_level);
    const next = levels[Math.max(0, current) + 1];
    if (!next) return null;
    const window = windowStats(view?.client_context?.topics?.[topic?.node_id]?.recent || []);
    const objective = next.coverage ? objectiveNeeded(count(topic?.catalog_total), window.size) : 0;
    const hard = next.id === "perito" && count(topic?.n2_n3_catalog) >= PROFICIENCY_CONFIG.hardCatalogMin;
    return {
      next, window, objective, hard,
      attempts: Math.max(0, next.attempts - count(topic?.total_attempts)),
      days: Math.max(0, (next.days || 0) - count(topic?.distinct_days)),
      span: Math.max(0, (next.span || 0) - count(topic?.span_days)),
      coverage: count(topic?.seen_cards),
      coverageRequired: coverageNeeded(next, count(topic?.catalog_total)),
      accuracy: count(topic?.recent_accuracy_pct)
    };
  }

  function getNextLevelHint(topic) {
    const r = requirements(topic);
    if (!r) return "Você chegou a Perito.";
    const steps = [];
    if (r.attempts) steps.push(format(r.attempts) + (r.attempts === 1 ? " tentativa" : " tentativas"));
    if (r.days) steps.push(format(r.days) + (r.days === 1 ? " novo dia de prática" : " novos dias de prática"));
    if (r.span) steps.push(format(r.span) + (r.span === 1 ? " dia de intervalo" : " dias de intervalo"));
    if (r.coverage < r.coverageRequired) steps.push(format(r.coverageRequired - r.coverage) + " questões diferentes");
    if (r.window.objective < r.objective) steps.push("mais questões objetivas na prática recente");
    if (r.hard && (r.window.hard < PROFICIENCY_CONFIG.hardAttempts || rate(r.window.hardHits, r.window.hard) < PROFICIENCY_CONFIG.hardAccuracy)) {
      steps.push("a meta de acertos em questões de nível 2 ou 3");
    }
    if (r.accuracy < (r.next.accuracy || 0)) steps.push(r.next.accuracy + "% de acerto recente");
    return steps.length ? "Para chegar a " + r.next.label + ", complete " + new Intl.ListFormat("pt-BR").format(steps) + "." : "Avance para " + r.next.label + ".";
  }

  function getNextLevelProgress(topic) {
    const r = requirements(topic);
    if (!r) return 100;
    const n = r.next;
    const fractions = [(n.attempts - r.attempts) / n.attempts];
    if (n.days) fractions.push((n.days - r.days) / n.days);
    if (n.span) fractions.push((n.span - r.span) / n.span);
    if (r.coverageRequired) fractions.push(r.coverage / r.coverageRequired);
    if (r.objective) fractions.push(r.window.objective / r.objective);
    if (r.hard) fractions.push(r.window.hard / PROFICIENCY_CONFIG.hardAttempts,
      rate(r.window.hardHits, r.window.hard) / PROFICIENCY_CONFIG.hardAccuracy);
    if (n.accuracy) fractions.push(r.accuracy / n.accuracy);
    return 100 * Math.min(1, ...fractions);
  }

  function filterSeries(series, days) {
    return (Array.isArray(series) ? series : []).slice(-Math.max(1, Math.floor(count(days) || 84)));
  }

  function getFilteredSeries(days, snapshot = view) {
    return filterSeries(snapshot?.daily_series, days);
  }

  function getTopicStats(nodeId, snapshot = view) {
    for (const discipline of snapshot?.disciplines || []) {
      const topic = discipline.topics.find(row => row.node_id === nodeId);
      if (topic) return topic;
    }
    return null;
  }

  function getPromotions(before, after) {
    if (!before || before.edital_overview?.template_id !== after?.edital_overview?.template_id) return [];
    const previous = new Map((before.disciplines || []).flatMap(d => d.topics.map(t => [t.node_id, t.proficiency_level])));
    const rank = level => levels.findIndex(item => item.id === level);
    return (after.disciplines || []).flatMap(d => d.topics.filter(t => {
      const prior = previous.get(t.node_id);
      return prior && rank(prior) >= 0 && rank(prior) < rank(t.proficiency_level);
    }).map(topic => ({
      topic,
      prevLevel: previous.get(topic.node_id),
      nextLevel: topic.proficiency_level,
      discipline: d.name,
      summary: after.summary
    })));
  }

  function publish() {
    view = baseline;
    if (baseline && pending.size) {
      view = structuredClone(baseline);
      for (const entry of pending.values()) applyAttempt(view, entry.attempt);
    }
    if (root.dispatchEvent) root.dispatchEvent(new CustomEvent("papiragram:analytics-updated", { detail: view }));
  }

  function setContext(userId, templateId = null) {
    if (userId === account && templateId === template) return;
    if (userId !== account) {
      seenInMemory.clear();
      observer?.disconnect();
      clock = null;
    }
    account = userId;
    template = templateId;
    baseline = null;
    request = null;
    received = 0;
    pending.clear();
    revision++;
    publish();
  }

  async function load({ templateId = template, force = false } = {}) {
    const initialAccount = account;
    const initialTemplate = template;
    const session = root.PAPIRAGRAM_LOCAL_ONBOARDING
      ? (account ? { userId: account } : await root.mhPapiragramApi?.getProfile?.().then(p => (p?.user_id ? { userId: p.user_id } : null)).catch(() => null))
      : await root.mhSync.getAccessSession();
    if (initialAccount !== account || initialTemplate !== template) return view;
    if (!session?.userId) {
      setContext(null);
      const error = new Error("Entre na sua conta para abrir o Painel.");
      error.code = "AUTH_REQUIRED";
      throw error;
    }
    setContext(session.userId, templateId);
    const stale = view;
    if (stale && !force && Date.now() - received < maxAge) return stale;
    if ([...pending.values()].some(entry => !entry.committed)) return stale;
    if (request) return force ? request : stale || request;

    const requestedRevision = revision;
    const current = (async () => {
      const snapshot = await root.mhPapiragramApi.getUserAnalyticsSnapshot({ templateId, includeCatalog: true });
      if (requestedRevision !== revision) return view;
      if (!snapshot?.summary) throw new Error("Seu Painel ainda não carregou.");
      const promotions = getPromotions(baseline, snapshot);
      baseline = snapshot;
      received = Date.now();
      pending.clear();
      publish();
      for (const promotion of promotions) root.dispatchEvent?.(new CustomEvent("papiragram:proficiency-promoted", { detail: promotion }));
      return view;
    })();
    request = current;
    try {
      if (stale && !force) {
        current.catch(() => {}).finally(() => { if (request === current) request = null; });
        return stale;
      }
      return await current;
    } finally {
      if ((!stale || force) && request === current) request = null;
    }
  }

  function refresh() {
    received = 0;
    if (account) load({ force: true }).catch(() => {});
  }

  async function loadTopicProgress({ templateId: selectedTemplate = template, signal } = {}) {
    const snapshot = selectedTemplate === template ? view || await load() :
      await root.mhPapiragramApi.getUserAnalyticsSnapshot({ templateId: selectedTemplate, includeCatalog: true, signal });
    if (!Array.isArray(snapshot?.disciplines)) throw new Error("Progresso por assunto indisponível.");
    return snapshot.disciplines;
  }

  function applyErrorNotebook(summary) {
    if (!summary || !baseline) return;
    baseline = { ...baseline, retention: { ...baseline.retention, error_notebook: summary } };
    publish();
  }

  function flashcardCorrectness(optionId) {
    if (optionId === "lembrei") return true;
    if (optionId === "esqueci") return false;
    return null;
  }

  function recordLocalAttempt(attempt) {
    if (typeof attempt?.is_correct !== "boolean") return () => {};
    if (!account) {
      root.Papiragram?.sync?.recordAnonymousAttempt?.(attempt);
      return () => {};
    }
    const entry = { attempt: { ...attempt, now: attempt.now ?? Date.now() }, committed: false };
    pending.set(entry, entry);
    revision++;
    request = null;
    publish();
    return (success, afterCarousel, result) => {
      if (!pending.has(entry)) return;
      if (success) {
        entry.committed = true;
        entry.attempt.after_carousel = Boolean(afterCarousel ?? entry.attempt.after_carousel);
        if (typeof result?.is_correct === "boolean") entry.attempt.is_correct = result.is_correct;
        entry.attempt.is_proficiency_counted = result?.is_proficiency_counted;
        publish();
      } else {
        pending.delete(entry);
        publish();
      }
      revision++;
      request = null;
      refresh();
      if (success) channel?.postMessage(account);
    };
  }

  function applyAttempt(snapshot, attempt) {
    if (!snapshot || !attempt) return;
    if (attempt.disputed || root.Papiragram?.reports?.isCardDisputed?.(attempt.card_id)) return;
    const s = snapshot.summary;
    const ctx = snapshot.client_context;
    const date = studyDate(attempt.now, ctx.timezone);
    const today = snapshot.daily_series.find(row => row.date === date);
    if (date === ctx.today) s.cards_today++;
    if (today) {
      today.total_cards++;
      today.intensity = Math.min(4, Math.floor(today.total_cards / 10) + 1);
    }
    if (attempt.card_type !== "flashcard" && today) applyObjectiveMetrics(snapshot, attempt, today);
    const topic = getTopicStats(attempt.node_id, snapshot);
    if (topic && ctx.topics[topic.node_id] && proficiency.updateTopic(topic, ctx.topics[topic.node_id], attempt, ctx)) {
      summarizeTopics(snapshot);
    }
  }

  function applyObjectiveMetrics(snapshot, attempt, today) {
    const s = snapshot.summary;
    const ctx = snapshot.client_context;
    const hit = Number(attempt.is_correct);
    s.total_answered++;
    s.total_correct += hit;
    s.accuracy_pct = rate(s.total_correct, s.total_answered);
    today.questions_answered++;
    today.questions_correct += hit;
    today.accuracy_pct = rate(today.questions_correct, today.questions_answered);
    const week = filterSeries(snapshot.daily_series, 7);
    s.accuracy_last_7d = rate(week.reduce((sum, d) => sum + d.questions_correct, 0), week.reduce((sum, d) => sum + d.questions_answered, 0));
    s.accuracy_delta_pp = s.accuracy_last_7d - s.accuracy_prev_7d;

    const { speed_profile: speed, sandwich_protocol: sandwich } = snapshot.retention;
    const ms = attempt.response_time_ms;
    if (isValidTime(ms)) {
      const bucket = speed[ms < 6000 ? "fast" : ms <= 50000 ? "ideal" : "slow"];
      bucket.count++;
      bucket.correct += hit;
      bucket.accuracy_pct = rate(bucket.correct, bucket.count);
      ctx.time_sum += ms;
      ctx.time_count++;
      if (today.date === ctx.today) {
        ctx.today_time_sum += ms;
        ctx.today_time_count++;
        today.avg_time_ms = Math.round(ctx.today_time_sum / ctx.today_time_count);
      }
      s.avg_response_ms = Math.round(ctx.time_sum / ctx.time_count);
    }
    if (attempt.after_carousel) {
      sandwich.after_carousel_count++;
      ctx.after_correct += hit;
    } else {
      sandwich.without_carousel_count++;
    }
    sandwich.after_carousel_accuracy_pct = rate(ctx.after_correct, sandwich.after_carousel_count);
    sandwich.without_carousel_accuracy_pct = rate(s.total_correct - ctx.after_correct, sandwich.without_carousel_count);
    sandwich.lift_pp = sandwich.after_carousel_accuracy_pct - sandwich.without_carousel_accuracy_pct;

  }

  function summarizeTopics(snapshot) {
    const all = [];
    function summarize(target, topics, accuracyKey) {
      target.started_topics = topics.filter(t => t.total_attempts > 0).length;
      target.coverage_pct = rate(target.started_topics, topics.length);
      target[accuracyKey] = rate(
        topics.reduce((sum, t) => sum + (snapshot.client_context?.topics?.[t.node_id]?.correct ?? 0), 0),
        topics.reduce((sum, t) => sum + t.total_attempts, 0)
      );
    }
    for (const discipline of snapshot.disciplines) {
      all.push(...discipline.topics);
      summarize(discipline, discipline.topics, "accuracy_pct");
    }
    summarize(snapshot.edital_overview, all, "overall_accuracy_pct");
    const counts = snapshot.edital_overview.proficiency_counts;
    for (const level of levels) counts[level.id] = all.filter(t => t.proficiency_level === level.id).length;
    const severity = t => {
      if (t.priority_tier === "P1" && (t.is_at_risk || t.needs_review)) return 1;
      if (t.priority_tier === "P1" && ["novo", "descoberta"].includes(t.proficiency_level)) return 2;
      return t.priority_tier === "P2" && (t.is_at_risk || t.needs_review) ? 3 : 4;
    };
    snapshot.blind_spots = all.filter(t => severity(t) < 4)
      .sort((a, b) => severity(a) - severity(b) || a.recent_accuracy_pct - b.recent_accuracy_pct).slice(0, 5);
  }

  function tick(now) {
    if (!clock) return;
    if (clock.since != null) clock.elapsed += Math.max(0, now - clock.since);
    clock.since = clock.visible && !doc.hidden ? now : null;
  }

  function observeQuestion(target, item) {
    if (!doc || !root.IntersectionObserver || item.resolved) return;
    observer?.disconnect();
    clock = { target, item, visible: false, since: null, elapsed: 0, observed: false };
    observer = new root.IntersectionObserver(entries => {
      const entry = entries.findLast(row => row.target === clock?.target);
      if (!entry) return;
      clock.visible = entry.isIntersecting && entry.intersectionRatio >= 0.6;
      clock.observed ||= clock.visible && !doc.hidden;
      tick(root.performance.now());
    }, { threshold: 0.6 });
    observer.observe(target);
  }

  function finishResponse(item) {
    if (clock?.item !== item) return null;
    tick(root.performance.now());
    const elapsed = clock.observed ? Math.min(180000, Math.max(300, Math.round(clock.elapsed))) : null;
    observer?.disconnect();
    clock = null;
    return elapsed;
  }

  function readCarousels(now) {
    let saved;
    try {
      const storage = root.localStorage;
      saved = JSON.parse(storage?.getItem(carouselKey) || storage?.getItem("papiragram_seen_carousels_v1") || "{}");
    } catch (_) {}
    const records = new Map(Object.entries(saved && typeof saved === "object" ? saved : {}));
    for (const [key, time] of seenInMemory) {
      if (time > (records.get(key) || 0)) records.set(key, time);
    }
    for (const [key, time] of records) {
      if (!Number.isFinite(time) || time + dayMs <= now || time > now) records.delete(key);
    }
    return records;
  }

  function recordCarousel(conceptKey, now = Date.now()) {
    if (!account || !conceptKey) return;
    const current = Date.now();
    const records = readCarousels(current);
    const key = account + "|" + conceptKey;
    records.set(key, Math.max(now, records.get(key) || 0));
    seenInMemory.clear();
    for (const [id, time] of records) seenInMemory.set(id, time);
    if (root.Papiragram?.sync?.safeSetItem) {
      root.Papiragram.sync.safeSetItem(carouselKey, JSON.stringify(Object.fromEntries(records)));
    } else {
      try { root.localStorage?.setItem(carouselKey, JSON.stringify(Object.fromEntries(records))); } catch (_) {}
    }
  }

  function afterCarousel(conceptKey, now = Date.now()) {
    return Boolean(account && conceptKey && readCarousels(now).has(account + "|" + conceptKey));
  }

  if (doc) {
    doc.addEventListener("visibilitychange", () => {
      if (clock) clock.observed ||= clock.visible && !doc.hidden;
      tick(root.performance.now());
      if (!doc.hidden && Date.now() - received >= maxAge) refresh();
    });
  }
  if (doc && !root.PAPIRAGRAM_LOCAL_ONBOARDING) {
    doc.addEventListener("mh-auth-changed", () => setContext(null));
    try {
      channel = new root.BroadcastChannel("papiragram-analytics");
      channel.addEventListener("message", event => { if (event.data === account) refresh(); });
    } catch (_) {}
  }

  function markCardDisputed(cardId, disputed = true) {
    if (!cardId) return;
    const id = String(cardId);
    for (const entry of pending.values()) {
      if (String(entry.attempt?.card_id) === id) {
        entry.attempt.disputed = Boolean(disputed);
      }
    }
    publish();
  }

  const api = Object.freeze({
    PROFICIENCY_CONFIG, getProficiencyGuide, formatStageCriteria,
    ...gamification,
    levels, classify, getNextLevelHint, getNextLevelProgress, getFilteredSeries, getTopicStats, getPromotions,
    load, loadTopicProgress, setContext, flashcardCorrectness, recordLocalAttempt, refresh, applyErrorNotebook, observeQuestion, finishResponse, recordCarousel,
    afterCarousel, markCardDisputed, getSnapshot: () => view
  });
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Papiragram = Object.assign(pg, { analytics: api });
})(typeof window !== "undefined" ? window : globalThis);
