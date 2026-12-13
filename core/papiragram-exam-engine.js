(function (root) {
  "use strict";

  const EXAM_STORAGE_PREFIX = "mh-estudos-papiragram-mock-exam-v1";
  const EXAM_BANCAS = Object.freeze(["PAPIRAGRAM", "CEBRASPE", "FGV", "FCC"]);
  const EXAM_TIERS = Object.freeze(["N1", "N2", "N3"]);
  const EXAM_SOURCES = Object.freeze(["misto", "ineditas", "pontos_fracos"]);

  function examStorageKey(userId) {
    return userId ? EXAM_STORAGE_PREFIX + ":" + userId : EXAM_STORAGE_PREFIX;
  }

  function normalizeSelectedBancas(bancas) {
    if (!Array.isArray(bancas)) return [];
    const out = [];
    for (const raw of bancas) {
      const clean = String(raw || "").trim().toUpperCase();
      if (!clean || clean === "TODAS" || clean === "ALL") continue;
      if (!out.includes(clean)) out.push(clean);
    }
    return out;
  }

  function computeAutoScoringRule(bancas) {
    const clean = normalizeSelectedBancas(bancas);
    return clean.length === 1 && clean[0] === "CEBRASPE" ? "cebraspe" : "standard";
  }

  function computeExamTimerSeconds(source, timerMode = "free", manualMinutes = 30) {
    if (timerMode === "free") return 0;
    if (timerMode === "manual") {
      const mins = Math.max(1, Math.min(240, Math.round(Number(manualMinutes) || 0)));
      return mins * 60;
    }
    if (Array.isArray(source)) {
      return source.reduce((sum, q) => sum + (q?.formato === "certo_errado" ? 60 : 120), 0);
    }
    if (source && typeof source === "object") {
      const ce = Math.max(0, Number(source.certo_errado_count || 0));
      const me = Math.max(0, Number(source.multipla_escolha_count || 0));
      const total = ce + me;
      const qty = Math.max(0, Math.min(50, Number(source.quantity ?? total)));
      if (!total || !qty) return 0;
      const avgSec = (ce * 60 + me * 120) / total;
      return Math.max(60, Math.round(qty * avgSec));
    }
    return 0;
  }

  function isMultipleChoiceQuestion(question) {
    if (!question) return false;
    if (question.formato === "multipla_escolha") return true;
    if (question.formato === "certo_errado") return false;
    const alts = Array.isArray(question.alternativas) ? question.alternativas : [];
    return alts.length > 2;
  }

  function score(questions, criterion) {
    let correct = 0;
    let incorrect = 0;
    let blank = 0;
    for (const question of questions) {
      if (question.is_correct === true) correct++;
      else if (question.is_correct === false) incorrect++;
      else blank++;
    }
    const net = Math.max(0, correct - (criterion === "cebraspe" ? incorrect : 0));
    return {
      correct,
      incorrect,
      blank,
      raw: correct,
      net,
      pct: questions.length ? 100 * net / questions.length : 0
    };
  }

  function createRun(exam, nowOrOpts = () => performance.now(), maybeOpts = null) {
    const opts = typeof nowOrOpts === "function" ? (maybeOpts || {}) : (nowOrOpts || {});
    const now = typeof nowOrOpts === "function" ? nowOrOpts : (opts.now || (() => performance.now()));
    const initial = opts.initialState || null;

    const questions = Array.isArray(exam?.questions) ? exam.questions : [];
    const criterion = exam?.scoring_rule || exam?.criterion || "standard";
    const answers = new Map();
    const crossedOut = new Map();
    const doubts = new Set();
    const durations = new Array(questions.length).fill(0);
    let index = 0;
    let since = null;
    let delivery = initial?.delivery?.submission ? { ...initial.delivery, failed: true } : null;

    if (initial && typeof initial === "object") {
      if (Number.isInteger(initial.index) && initial.index >= 0 && initial.index < questions.length) {
        index = initial.index;
      }
      if (Array.isArray(initial.durations)) {
        for (let i = 0; i < durations.length; i++) {
          const val = Number(initial.durations[i]);
          if (Number.isFinite(val) && val >= 0) durations[i] = val;
        }
      }
      if (Array.isArray(initial.answers)) {
        for (const entry of initial.answers) {
          if (!Array.isArray(entry) || !entry[0]) continue;
          const [cardId, ans] = entry;
          if (ans && typeof ans === "object") {
            answers.set(cardId, { option_id: ans.option_id ?? null, after_carousel: Boolean(ans.after_carousel) });
          }
        }
      }
      if (Array.isArray(initial.crossedOut)) {
        for (const entry of initial.crossedOut) {
          if (!Array.isArray(entry) || !entry[0] || !Array.isArray(entry[1])) continue;
          crossedOut.set(entry[0], new Set(entry[1].map(String)));
        }
      }
      if (Array.isArray(initial.doubts)) {
        for (const cardId of initial.doubts) {
          if (cardId) doubts.add(String(cardId));
        }
      }
    }

    function pause() {
      if (since === null) return;
      durations[index] += Math.max(0, now() - since);
      since = null;
    }

    function resume() {
      if (since === null) since = now();
    }

    function go(next) {
      if (!Number.isInteger(next) || next < 0 || next >= durations.length || next === index) return;
      const running = since !== null;
      pause();
      index = next;
      if (running) resume();
    }

    function choose(optionId, afterCarousel = false) {
      const question = questions[index];
      if (!question) return false;
      if (optionId === null) {
        answers.set(question.card_id, { option_id: null, after_carousel: false });
        return true;
      }
      if (!question.alternativas?.some(option => option.id === optionId)) return false;
      const strikes = crossedOut.get(question.card_id);
      if (strikes) {
        strikes.delete(optionId);
        if (!strikes.size) crossedOut.delete(question.card_id);
      }
      answers.set(question.card_id, { option_id: optionId, after_carousel: Boolean(afterCarousel) });
      return true;
    }

    function toggleStrike(optionId) {
      const question = questions[index];
      if (!question || !isMultipleChoiceQuestion(question)) return false;
      if (!question.alternativas?.some(option => option.id === optionId)) return false;
      let set = crossedOut.get(question.card_id);
      if (!set) {
        set = new Set();
        crossedOut.set(question.card_id, set);
      }
      if (set.has(optionId)) {
        set.delete(optionId);
        if (!set.size) crossedOut.delete(question.card_id);
        return false;
      }
      set.add(optionId);
      const currentAns = answers.get(question.card_id);
      if (currentAns && currentAns.option_id === optionId) {
        answers.delete(question.card_id);
      }
      return true;
    }

    function isStruck(cardId, optionId) {
      return Boolean(crossedOut.get(cardId)?.has(optionId));
    }

    function toggleDoubt(cardId = questions[index]?.card_id) {
      if (!cardId) return false;
      if (doubts.has(cardId)) {
        doubts.delete(cardId);
        return false;
      }
      doubts.add(cardId);
      return true;
    }

    function isDoubt(cardId) {
      return doubts.has(cardId);
    }

    function questionState(slot) {
      const q = questions[slot];
      if (!q) return "unanswered";
      if (doubts.has(q.card_id)) return "doubt";
      const ans = answers.get(q.card_id);
      if (ans && ans.option_id !== null && ans.option_id !== undefined) return "answered";
      return "unanswered";
    }

    function getQuestionElapsed(slot = index) {
      if (!Number.isInteger(slot) || slot < 0 || slot >= durations.length) return 0;
      const activeDelta = slot === index && since !== null ? Math.max(0, now() - since) : 0;
      return Math.round(durations[slot] + activeDelta);
    }

    function elapsed() {
      return Math.round(durations.reduce((total, duration) => total + duration, 0) +
        (since === null ? 0 : Math.max(0, now() - since)));
    }

    function remainingMs() {
      const mode = exam?.timer_mode || "free";
      const totalSeconds = Number(exam?.timer_seconds || 0);
      if (mode === "free" || totalSeconds <= 0) return null;
      return Math.max(0, totalSeconds * 1000 - elapsed());
    }

    function isTimeExpired() {
      const rem = remainingMs();
      return rem !== null && rem <= 0;
    }

    function submission() {
      pause();
      return {
        elapsedMs: elapsed(),
        responses: Object.fromEntries(questions.map((question, slot) => {
          const ans = answers.get(question.card_id);
          const tempoMs = Math.round(durations[slot]);
          return [
            question.card_id,
            {
              option_id: ans ? ans.option_id : null,
              after_carousel: Boolean(ans?.after_carousel),
              tempo_ms: tempoMs,
              elapsed_ms: tempoMs,
              doubt: doubts.has(question.card_id)
            }
          ];
        }))
      };
    }

    function beginDelivery({ automatic = false } = {}) {
      if (delivery && (automatic || !delivery.failed)) return null;
      if (!delivery) delivery = { expired: isTimeExpired(), submission: submission() };
      delivery.failed = false;
      return delivery.submission;
    }

    function failDelivery() {
      if (delivery) delivery.failed = true;
    }

    function exportState() {
      const snapshotDurations = durations.map((d, slot) =>
        Math.round(d + (slot === index && since !== null ? Math.max(0, now() - since) : 0))
      );
      return {
        version: 1,
        exam,
        index,
        answers: [...answers.entries()],
        durations: snapshotDurations,
        crossedOut: [...crossedOut.entries()].map(([cardId, set]) => [cardId, [...set]]),
        doubts: [...doubts],
        delivery,
        savedAt: Date.now()
      };
    }

    return {
      exam,
      answers,
      crossedOut,
      doubts,
      pause,
      resume,
      go,
      choose,
      toggleStrike,
      isStruck,
      toggleDoubt,
      isDoubt,
      questionState,
      getQuestionElapsed,
      elapsed,
      remainingMs,
      isTimeExpired,
      submission,
      beginDelivery,
      failDelivery,
      exportState,
      get delivery() { return delivery; },
      get index() { return index; },
      get answered() { return [...answers.values()].filter(answer => answer.option_id !== null).length; },
      get touched() { return answers.size; }
    };
  }

  function saveExamState(storage, userId, runOrState) {
    if (!storage?.setItem) return false;
    const payload = typeof runOrState?.exportState === "function" ? runOrState.exportState() : runOrState;
    if (!payload?.exam?.id || !Array.isArray(payload?.exam?.questions) || !payload.exam.questions.length) return false;
    try {
      storage.setItem(examStorageKey(userId), JSON.stringify(payload));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadExamState(storage, userId) {
    if (!storage?.getItem) return null;
    try {
      const raw = storage.getItem(examStorageKey(userId)) ?? (userId ? storage.getItem(EXAM_STORAGE_PREFIX) : null);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed?.exam?.id || !Array.isArray(parsed.exam.questions) || !parsed.exam.questions.length) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function clearExamState(storage, userId) {
    if (!storage?.removeItem) return;
    try {
      storage.removeItem(examStorageKey(userId));
      if (userId) storage.removeItem(EXAM_STORAGE_PREFIX);
    } catch (_) {}
  }

  function computeLostTimeRadar(report, limit = 3) {
    if (Array.isArray(report?.lost_time_radar) && report.lost_time_radar.length) {
      return report.lost_time_radar.slice(0, limit).map(item => ({
        ...item,
        card_id: item.card_id ?? report.questions?.[Number(item.question_number) - 1]?.card_id
      }));
    }
    const questions = Array.isArray(report?.questions) ? report.questions : [];
    return questions
      .map((q, idx) => ({
        card_id: q.card_id,
        question_number: Number(q.question_number || idx + 1),
        discipline: q.discipline,
        topic: q.topic,
        banca: q.banca,
        tempo_ms: Math.max(0, Number(q.tempo_ms ?? q.elapsed_ms ?? 0)),
        is_correct: q.is_correct ?? null,
        selected_option: q.selected_option ?? null,
        doubt: Boolean(q.doubt)
      }))
      .filter(item => item.tempo_ms > 0)
      .sort((a, b) => (b.tempo_ms - a.tempo_ms) || (a.question_number - b.question_number))
      .slice(0, limit);
  }

  function filterReportQuestions(questions, filter = "all") {
    const list = Array.isArray(questions) ? questions : [];
    if (filter === "wrong") return list.filter(q => q.is_correct === false);
    if (filter === "blank") return list.filter(q => reportQuestionOutcome(q) === "blank");
    if (filter === "doubt") return list.filter(q => Boolean(q.doubt));
    return list;
  }

  function reportQuestionOutcome(question) {
    if (question.is_correct === true) return "correct";
    if (question.is_correct === false) return "wrong";
    if (question.selected_option === null || question.is_correct === null) return "blank";
    return null;
  }

  function reportDisciplineScores(questions) {
    const groups = new Map();
    for (const question of questions) {
      if (!question.discipline) continue;
      const key = question.discipline_id || question.discipline;
      if (!groups.has(key)) groups.set(key, { name: question.discipline, correct: 0, total: 0, complete: true });
      const group = groups.get(key);
      if (!reportQuestionOutcome(question)) group.complete = false;
      group.total++;
      if (question.is_correct === true) group.correct++;
    }
    return [...groups.values()].filter(group => group.complete).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }

  function formatTime(ms) {
    const seconds = Math.floor(Math.max(0, Number(ms) || 0) / 1000);
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    return (hours ? hours + ":" : "") + String(minutes).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
  }

  const engine = Object.freeze({
    EXAM_STORAGE_PREFIX,
    EXAM_BANCAS,
    EXAM_TIERS,
    EXAM_SOURCES,
    examStorageKey,
    normalizeSelectedBancas,
    computeAutoScoringRule,
    computeExamTimerSeconds,
    isMultipleChoiceQuestion,
    score,
    createRun,
    saveExamState,
    loadExamState,
    clearExamState,
    computeLostTimeRadar,
    filterReportQuestions,
    reportQuestionOutcome,
    reportDisciplineScores,
    formatTime
  });
  if (typeof module === "object" && module.exports) module.exports = engine;
  else root.Papiragram = Object.assign(root.Papiragram || {}, { examEngine: engine });
})(typeof window !== "undefined" ? window : globalThis);
