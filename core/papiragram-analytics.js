(function (root) {
  "use strict";

  const pg = root.Papiragram || {};
  const doc = root.document;
  const maxAge = 60_000;
  const dayMs = 86_400_000;
  const carouselKey = "papiragram_seen_carousels_v1";
  const PROFICIENCY_CONFIG = Object.freeze({
    recentWindow: 10,
    reviewDays: Object.freeze({ P1: 14, P2: 21, P3: 30 }),
    intro: "Cada assunto evolui combinando constância em dias diferentes, variedade de questões e acerto recente.",
    review: Object.freeze({
      title: "Quando aparece \"Revisar\"?",
      description: "Mesmo depois de dominar um assunto, a memória enfraquece com o tempo. Responder algumas questões quando esse selo aparecer mantém seu domínio ativo."
    }),
    stages: Object.freeze([
      {
        key: "novo", id: "novo", label: "Novo",
        summary: "Você ainda não praticou este assunto."
      },
      {
        key: "descoberta", id: "descoberta", label: "Descoberta", attempts: 1,
        summary: "Primeiro contato com o tema no feed."
      },
      {
        key: "consolidacao", id: "consolidacao", label: "Consolidação", attempts: 8, days: 2,
        summary: "Você voltou ao assunto em outro dia e está fixando a base."
      },
      {
        key: "dominado", id: "dominado", label: "Dominado", attempts: 15, days: 3, coverage: 75, accuracy: 80,
        summary: "Domínio sólido para prova, com boa variedade de questões e precisão recente alta."
      },
      {
        key: "perito", id: "perito", label: "Perito", attempts: 25, days: 5, span: 14, coverage: 80, accuracy: 85,
        summary: "Retenção comprovada no longo prazo, mantendo precisão alta semanas depois."
      }
    ].map(Object.freeze))
  });
  const levels = PROFICIENCY_CONFIG.stages;

  function formatStageCriteria(stage, recentWindow = PROFICIENCY_CONFIG.recentWindow) {
    if (!stage?.attempts) return "0 questões respondidas";
    if (stage.attempts === 1 && !stage.days) return "A partir de 1 questão";
    const parts = [format(stage.attempts) + "+ questões"];
    if (stage.days) parts.push(format(stage.days) + "+ dias diferentes");
    if (stage.span) parts.push(format(stage.span) + "+ dias de intervalo");
    if (stage.coverage) parts.push(format(stage.coverage) + "% do tópico visto");
    if (stage.accuracy) parts.push(format(stage.accuracy) + "% nas últimas " + format(recentWindow));
    return parts.join(" · ");
  }

  function getProficiencyGuide(config = PROFICIENCY_CONFIG) {
    const recentWindow = Number(config?.recentWindow) || 10;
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
  const asDay = time => new Date(time).toISOString().slice(0, 10);
  const span = (first, last) => Math.max(0, Math.round((Date.parse(last) - Date.parse(first)) / dayMs));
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
    return {
      next,
      attempts: Math.max(0, next.attempts - count(topic?.total_attempts)),
      days: Math.max(0, (next.days || 0) - count(topic?.distinct_days)),
      span: Math.max(0, (next.span || 0) - count(topic?.span_days)),
      coverage: count(topic?.unique_coverage_pct),
      accuracy: count(topic?.recent_accuracy_pct)
    };
  }

  function classify(topic) {
    return levels.slice(1).reverse().find(level =>
      count(topic.total_attempts) >= level.attempts &&
      count(topic.distinct_days) >= (level.days || 0) &&
      count(topic.span_days) >= (level.span || 0) &&
      count(topic.unique_coverage_pct) >= (level.coverage || 0) &&
      count(topic.recent_accuracy_pct) >= (level.accuracy || 0)
    )?.id || "novo";
  }

  function getNextLevelHint(topic) {
    const r = requirements(topic);
    if (!r) return "Você chegou a Perito.";
    const steps = [];
    if (r.attempts) steps.push(format(r.attempts) + (r.attempts === 1 ? " tentativa" : " tentativas"));
    if (r.days) steps.push(format(r.days) + (r.days === 1 ? " novo dia de prática" : " novos dias de prática"));
    if (r.span) steps.push(format(r.span) + (r.span === 1 ? " dia de intervalo" : " dias de intervalo"));
    if (r.coverage < (r.next.coverage || 0)) steps.push("cobertura de " + r.next.coverage + "%");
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
    if (n.coverage) fractions.push(r.coverage / n.coverage);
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
    if (request) return stale || request;

    const requestedRevision = revision;
    const current = (async () => {
      const snapshot = root.mhPapiragramApi.getUserAnalyticsSnapshot
        ? await root.mhPapiragramApi.getUserAnalyticsSnapshot({ templateId })
        : await root.mhPapiragramApi.getUserAnalyticsDashboard({ days: 84, templateId });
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
      if (stale) {
        current.catch(() => {}).finally(() => { if (request === current) request = null; });
        return stale;
      }
      return await current;
    } finally {
      if (!stale && request === current) request = null;
    }
  }

  function refresh() {
    received = 0;
    if (account) load({ force: true }).catch(() => {});
  }

  async function loadTopicProgress({ templateId, signal } = {}) {
    const snapshot = await root.mhPapiragramApi.getUserAnalyticsSnapshot({ templateId, includeCatalog: true, signal });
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
    const entry = { attempt: { ...attempt, now: Date.now() }, committed: false };
    pending.set(entry, entry);
    revision++;
    request = null;
    publish();
    return (success, afterCarousel) => {
      if (!pending.has(entry)) return;
      if (success) {
        entry.committed = true;
        entry.attempt.after_carousel = Boolean(afterCarousel ?? entry.attempt.after_carousel);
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
    const today = snapshot.daily_series.at(-1);
    const hit = Number(attempt.is_correct);
    s.total_answered++;
    s.total_correct += hit;
    s.accuracy_pct = rate(s.total_correct, s.total_answered);
    s.cards_today++;
    today.total_cards++;
    today.questions_answered++;
    today.questions_correct += hit;
    today.accuracy_pct = rate(today.questions_correct, today.questions_answered);
    today.intensity = Math.min(4, Math.floor(today.total_cards / 10) + 1);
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
      ctx.today_time_sum += ms;
      ctx.today_time_count++;
      s.avg_response_ms = Math.round(ctx.time_sum / ctx.time_count);
      today.avg_time_ms = Math.round(ctx.today_time_sum / ctx.today_time_count);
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

    const topic = getTopicStats(attempt.node_id, snapshot);
    if (topic) updateTopic(snapshot, topic, ctx.topics[topic.node_id], attempt, hit);
  }

  function updateTopic(snapshot, topic, detail, attempt, hit) {
    const last = topic.last_seen_at && asDay(topic.last_seen_at);
    const today = asDay(attempt.now);
    topic.total_attempts++;
    if (today !== last) topic.distinct_days++;
    if (last && today > last) topic.span_days += span(last, today);
    topic.last_seen_at = new Date(attempt.now).toISOString();
    if (attempt.card_id && !detail.seen_ids.includes(attempt.card_id)) detail.seen_ids.push(attempt.card_id);
    topic.seen_cards = Math.min(topic.catalog_total, detail.seen_ids.length);
    topic.unique_coverage_pct = rate(topic.seen_cards, topic.catalog_total);
    detail.correct += hit;
    detail.recent.unshift({ correct: attempt.is_correct });
    detail.recent.length = Math.min(10, detail.recent.length);
    topic.accuracy_pct = rate(detail.correct, topic.total_attempts);
    topic.recent_accuracy_pct = rate(detail.recent.filter(r => r.correct).length, detail.recent.length);
    topic.proficiency_level = classify(topic);
    topic.is_at_risk = topic.total_attempts >= 5 && topic.recent_accuracy_pct < 65;
    topic.needs_review = false;

    const all = [];
    function summarize(target, topics, accuracyKey) {
      target.started_topics = topics.filter(t => t.total_attempts > 0).length;
      target.coverage_pct = rate(target.started_topics, topics.length);
      target[accuracyKey] = rate(
        topics.reduce((sum, t) => sum + snapshot.client_context.topics[t.node_id].correct, 0),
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
    try { saved = JSON.parse(root.localStorage?.getItem(carouselKey) || "{}"); } catch (_) {}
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

  const XP_PHASES = Object.freeze([
    { maxLevel: 5, step: 150, name: "Fase de Entrada", desc: "A cada 150 XP (Níveis 1 a 5)" },
    { maxLevel: 15, step: 400, name: "Fase de Ritmo", desc: "A cada 400 XP (Níveis 6 a 15)" },
    { maxLevel: 30, step: 800, name: "Fase de Consistência", desc: "A cada 800 XP (Níveis 16 a 30)" },
    { maxLevel: Infinity, step: 1500, name: "Fase de Domínio", desc: "A cada 1.500 XP (Nível 31+)" }
  ]);

  function levelFromXp(totalXp) {
    if (typeof pg.levelFromXp === "function") return pg.levelFromXp(totalXp);
    const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
    let level = 1;
    let floor = 0;
    let phase = XP_PHASES[0];
    for (const p of XP_PHASES) {
      const levelsInPhase = p.maxLevel === Infinity ? Infinity : (p.maxLevel - level + 1);
      const spanVal = levelsInPhase === Infinity ? Infinity : levelsInPhase * p.step;
      if (xp < floor + spanVal) {
        const offset = Math.floor((xp - floor) / p.step);
        level += offset;
        floor += offset * p.step;
        phase = p;
        break;
      }
      level += levelsInPhase;
      floor += spanVal;
    }
    const currentXp = xp - floor;
    const nextLevelXp = phase.step;
    const nextXp = floor + nextLevelXp;
    const pct = Math.min(100, Math.max(0, Math.round((currentXp / nextLevelXp) * 100)));
    return {
      level,
      currentXp,
      nextLevelXp,
      pct,
      xp,
      phase: phase.name,
      phaseDesc: phase.desc,
      floorXp: floor,
      nextXp,
      remaining: Math.max(0, nextXp - xp),
      stepXp: nextLevelXp,
      phases: XP_PHASES
    };
  }

  function heatmapIntensity(countVal) {
    const n = Math.max(0, Number(countVal) || 0);
    if (n === 0) return 0;
    if (n <= 3) return 1;
    if (n <= 8) return 2;
    if (n <= 15) return 3;
    return 4;
  }

  function buildDailyActivityHeatmap({ daysMap = {}, dailySeries = [], weeks = 12, now = new Date() } = {}) {
    const safeWeeks = Math.max(1, Math.min(24, Number(weeks) || 12));
    const dayKey = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const monthNames = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
    const todayKey = dayKey(now);

    const countsByDay = new Map();
    if (Array.isArray(dailySeries)) {
      for (const item of dailySeries) {
        const k = String(item?.date || item?.day || "").slice(0, 10);
        if (!k) continue;
        const val = Math.max(0, Number(item?.answered ?? item?.total ?? item?.count ?? 0) || 0);
        countsByDay.set(k, Math.max(countsByDay.get(k) || 0, val));
      }
    }
    if (daysMap && typeof daysMap === "object") {
      for (const [k, v] of Object.entries(daysMap)) {
        const cleanKey = String(k || "").slice(0, 10);
        if (!cleanKey) continue;
        const val = Math.max(0, Number(v) || 0);
        countsByDay.set(cleanKey, Math.max(countsByDay.get(cleanKey) || 0, val));
      }
    }

    const dow = (now.getDay() + 6) % 7; // 0 = Seg ... 6 = Dom
    const startDate = new Date(now);
    startDate.setHours(0, 0, 0, 0);
    startDate.setDate(startDate.getDate() - dow - (safeWeeks - 1) * 7);

    const columns = [];
    const monthLabels = [];
    let lastMonth = -1;
    let totalAnswered = 0;

    for (let w = 0; w < safeWeeks; w++) {
      const cells = [];
      const colStart = new Date(startDate);
      colStart.setDate(startDate.getDate() + w * 7);
      const colMonth = colStart.getMonth();
      if (colMonth !== lastMonth) {
        monthLabels.push({ weekIndex: w, label: monthNames[colMonth] });
        lastMonth = colMonth;
      }
      for (let r = 0; r < 7; r++) {
        const d = new Date(colStart);
        d.setDate(colStart.getDate() + r);
        const k = dayKey(d);
        const isFuture = k > todayKey;
        const val = isFuture ? 0 : (countsByDay.get(k) || 0);
        if (!isFuture) totalAnswered += val;
        const labelDate = String(d.getDate()).padStart(2, "0") + " de " + monthNames[d.getMonth()];
        cells.push({
          key: k,
          count: val,
          level: isFuture ? 0 : heatmapIntensity(val),
          labelDate,
          isToday: k === todayKey,
          isFuture
        });
      }
      columns.push(cells);
    }

    return {
      weeks: safeWeeks,
      totalDays: safeWeeks * 7,
      totalAnswered,
      todayKey,
      rowLabels: ["S", "", "Q", "", "S", "", "D"],
      monthLabels,
      columns
    };
  }

  function buildGamificationData({
    profile = null,
    snapshot = null,
    meta = null,
    sprintBest = 0,
    curatorCount = 0,
    savedCount = 0,
    dailyGoal = 10,
    streak = 0,
    now = new Date()
  } = {}) {
    const totalXp = Math.max(0, Number(profile?.total_xp ?? snapshot?.summary?.total_xp ?? 0) || 0);
    const levelInfo = levelFromXp(totalXp);
    const safeGoal = Math.max(1, Number(dailyGoal) || 10);
    const dayKey = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const todayKey = dayKey(now);
    const daysMap = meta?.days && typeof meta.days === "object" ? meta.days : {};
    const shieldedMap = meta?.shieldedDays && typeof meta.shieldedDays === "object" ? meta.shieldedDays : {};
    const todayCount = Math.max(0, Number(daysMap[todayKey] ?? snapshot?.summary?.cards_today ?? 0) || 0);
    const remainingToday = Math.max(0, safeGoal - todayCount);
    const todayGuaranteed = remainingToday === 0;
    const currentStreak = Math.max(0, Number(streak) || 0, Number(profile?.streak_count) || 0);
    const bestStreak = Math.max(
      currentStreak,
      Number(profile?.best_streak) || 0,
      Number(meta?.bestStreak) || 0,
      Number(snapshot?.summary?.best_streak) || 0
    );

    const dow = (now.getDay() + 6) % 7;
    const shortLabels = ["S", "T", "Q", "Q", "S", "S", "D"];
    const fullLabels = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
    const weekDays = shortLabels.map((shortLabel, idx) => {
      const d = new Date(now);
      d.setDate(now.getDate() - dow + idx);
      const k = dayKey(d);
      const done = (Number(daysMap[k]) || 0) >= safeGoal;
      const shielded = !done && Boolean(shieldedMap[k]);
      const isToday = k === todayKey;
      const isFuture = idx > dow;
      return {
        key: k,
        shortLabel,
        fullLabel: fullLabels[idx],
        done,
        shielded,
        isToday,
        isFuture
      };
    });

    const stats = meta?.stats || {};
    const totalAnswered = Math.max(
      Number(profile?.lifetime_questions_count || 0),
      Number(snapshot?.summary?.total_answered || 0),
      Number(stats.questions || 0),
      Number(stats.swipes || 0)
    );
    const profCounts = snapshot?.edital_overview?.proficiency_counts || {};
    const dominadoCount = Math.max(
      0,
      (Number(profCounts.dominado) || 0) + (Number(profCounts.perito) || 0)
    );
    const peritoCount = Math.max(0, Number(profCounts.perito) || 0);
    const bestSprint = Math.max(
      0,
      Number(sprintBest) || 0,
      Number(stats.sprintBest) || 0,
      Number(snapshot?.summary?.sprint_best) || 0
    );
    const totalCurator = Math.max(
      0,
      Number(curatorCount) || 0,
      Number(snapshot?.summary?.curator_fixed_count) || 0
    );
    const totalSaved = Math.max(
      0,
      Number(savedCount) || 0,
      Number(stats.saves) || 0,
      Number(snapshot?.summary?.saved_count) || 0
    );

    const rawAchievements = [
      { id: "first_step", title: "Primeiro Passo", desc: "Responder 1 card", icon: "sprout", current: totalAnswered, target: 1 },
      { id: "steady_pace", title: "Ritmo Constante", desc: "7 dias de ofensiva", icon: "flame", current: bestStreak, target: 7 },
      { id: "unstoppable", title: "Imparável", desc: "30 dias de ofensiva", icon: "crown", current: bestStreak, target: 30 },
      { id: "sprinter", title: "Velocista", desc: "15 acertos no Sprint 60s", icon: "zap", current: bestSprint, target: 15 },
      { id: "first_mastery", title: "Primeiro Domínio", desc: "1 assunto em Dominado", icon: "award", current: dominadoCount, target: 1 },
      { id: "specialist", title: "Especialista", desc: "1 assunto em Perito", icon: "star", current: peritoCount, target: 1 },
      { id: "curator", title: "Curador", desc: "1 contestação validada", icon: "shield", current: totalCurator, target: 1 },
      { id: "golden_book", title: "Caderno de Ouro", desc: "Salvar 10 cards", icon: "bookmark", current: totalSaved, target: 10 }
    ];
    const achievements = rawAchievements.map(item => ({
      ...item,
      clamped: Math.min(item.current, item.target),
      pct: Math.min(100, Math.round((Math.min(item.current, item.target) * 100) / item.target)),
      unlocked: item.current >= item.target
    }));

    const heatmap = buildDailyActivityHeatmap({
      daysMap,
      dailySeries: snapshot?.daily_series || [],
      weeks: 12,
      now
    });

    return {
      xp: totalXp,
      levelInfo,
      nextLevelRemaining: levelInfo.remaining,
      nextLevelTarget: levelInfo.level + 1,
      streak: currentStreak,
      bestStreak,
      todayCount,
      dailyGoal: safeGoal,
      remainingToday,
      todayGuaranteed,
      weekDays,
      heatmap,
      achievements
    };
  }

  const api = Object.freeze({
    PROFICIENCY_CONFIG, getProficiencyGuide, formatStageCriteria,
    heatmapIntensity, buildDailyActivityHeatmap,
    levels, classify, getNextLevelHint, getNextLevelProgress, getFilteredSeries, getTopicStats, getPromotions,
    load, loadTopicProgress, setContext, flashcardCorrectness, recordLocalAttempt, refresh, applyErrorNotebook, observeQuestion, finishResponse, recordCarousel,
    afterCarousel, markCardDisputed, levelFromXp, buildGamificationData, getSnapshot: () => view
  });
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Papiragram = Object.assign(pg, { analytics: api });
})(typeof window !== "undefined" ? window : globalThis);
