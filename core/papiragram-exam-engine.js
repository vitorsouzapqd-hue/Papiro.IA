(function (root) {
  "use strict";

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
    return { correct, incorrect, blank, raw: correct, net,
      pct: questions.length ? 100 * net / questions.length : 0 };
  }

  function createRun(exam, now = () => performance.now()) {
    const answers = new Map();
    const durations = new Array(exam.questions.length).fill(0);
    let index = 0;
    let since = null;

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
      const question = exam.questions[index];
      if (optionId === null ? exam.criterion !== "cebraspe"
        : !question.alternativas.some(option => option.id === optionId)) return false;
      answers.set(question.card_id, { option_id: optionId, after_carousel: optionId !== null && afterCarousel });
      return true;
    }

    function elapsed() {
      return Math.round(durations.reduce((total, duration) => total + duration, 0) +
        (since === null ? 0 : Math.max(0, now() - since)));
    }

    function submission() {
      pause();
      return {
        elapsedMs: elapsed(),
        responses: Object.fromEntries(exam.questions.map((question, slot) => [
          question.card_id,
          { option_id: null, ...answers.get(question.card_id), elapsed_ms: Math.round(durations[slot]) }
        ]))
      };
    }

    return { exam, answers, pause, resume, go, choose, elapsed, submission,
      get index() { return index; },
      get answered() { return [...answers.values()].filter(answer => answer.option_id !== null).length; }
    };
  }

  function formatTime(ms) {
    const seconds = Math.floor(Math.max(0, Number(ms) || 0) / 1000);
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    return (hours ? hours + ":" : "") + String(minutes).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
  }

  const engine = Object.freeze({ score, createRun, formatTime });
  if (typeof module === "object" && module.exports) module.exports = engine;
  else root.Papiragram = Object.assign(root.Papiragram || {}, { examEngine: engine });
})(typeof window !== "undefined" ? window : globalThis);
