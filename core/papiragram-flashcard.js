(function (root) {
  "use strict";

  function render(cardEl, body, item, ctx) {
    const { element, richInto } = root.Papiragram.uiKit;
    const { createVisibilityTimerController } = root.Papiragram.feedEngine;
    const payload = root.mhPapiragramContracts.normalizePayload("flashcard", item.card.content_payload);
    const durationMs = payload.timer_seconds * 1000;
    const pressDuration = 180;
    const scrollTolerance = 10;
    let press = null;
    let visible = false;
    let unobserve = null;
    let lastSecond;

    cardEl.classList.add("ig-card--flashcard");
    body.classList.add("ig-flashcard__body");
    const clock = element("div", null, "ig-flashcard__clock");
    clock.setAttribute("aria-hidden", "true");
    const track = element("div", null, "ig-flashcard__track");
    const fill = element("div", null, "ig-flashcard__fill");
    const seconds = element("span", null, "ig-flashcard__seconds");
    track.append(fill);
    clock.append(track, seconds);
    body.before(clock);

    const content = element("div", null, "ig-flashcard__content");
    const front = element("div", null, "ig-question-text ig-flashcard__front");
    richInto(front, payload.front);
    const answer = element("div", null, "ig-flashcard__answer");
    answer.setAttribute("aria-live", "polite");
    const back = element("div", null, "ig-flashcard__back");
    richInto(back, payload.back);
    if (payload.explanation) {
      const explanation = element("div", null, "ig-flashcard__explanation");
      richInto(explanation, payload.explanation);
      back.append(explanation);
    }
    content.append(front, answer);
    body.append(content);

    const actions = element("div", null, "ig-flashcard__actions");
    const revealButton = element("button", "Toque para revelar · Segure para pausar", "ig-flashcard__reveal");
    revealButton.type = "button";
    const ratings = element("div", null, "ig-options ig-options--bin");
    const choices = [["esqueci", "Esqueci", "ig-opt--wrong"], ["lembrei", "Lembrei", "ig-opt--right"]].map(([id, label, tone]) => {
      const button = element("button", label, "ig-opt ig-opt--bin");
      button.type = "button";
      button.addEventListener("click", () => ctx.onComplete(id, button, item));
      ratings.append(button);
      return { id, button, tone };
    });
    actions.append(revealButton, ratings);
    cardEl.append(actions);

    function paint(remaining) {
      item.flashcardRemainingMs = remaining;
      fill.style.setProperty("--ig-flashcard-remaining", remaining / durationMs);
      const second = Math.ceil(remaining / 1000);
      if (lastSecond === second) return;
      lastSecond = second;
      seconds.textContent = second + "s";
    }

    function sync() {
      const revealed = Boolean(item.flashcardRevealed || item.resolved);
      cardEl.classList.toggle("is-flashcard-revealed", revealed);
      revealButton.hidden = revealed;
      ratings.hidden = !revealed;
      if (revealed && !answer.contains(back)) answer.append(back);
      for (const { id, button, tone } of choices) {
        const chosen = item.resolved && item.chosen === id;
        button.classList.toggle(tone, Boolean(chosen));
        button.setAttribute("aria-pressed", String(Boolean(chosen)));
        button.disabled = Boolean(item.resolved);
      }
    }

    const timer = createVisibilityTimerController({
      durationSeconds: payload.timer_seconds,
      remainingMs: item.flashcardRemainingMs,
      onTick: paint,
      onExpire: reveal
    });

    function reveal() {
      if (item.flashcardRevealed || item.resolved) return;
      const restoreFocus = revealButton === root.document.activeElement;
      item.flashcardRevealed = true;
      const remaining = timer.finish();
      paint(remaining);
      item.flashcardElapsedMs = Math.round(durationMs - remaining);
      unobserve?.();
      press = null;
      clock.classList.remove("is-paused");
      sync();
      if (restoreFocus) choices[0].button.focus({ preventScroll: true });
    }

    function syncTimer() {
      clock.classList.toggle("is-paused", Boolean(press));
      timer.setActive(visible && !press);
    }

    function moved(event) {
      return Math.abs(event.clientY - press.y) > scrollTolerance ||
        Math.abs(event.clientX - press.x) > scrollTolerance;
    }

    const canPress = target => target === revealButton ||
      !target.closest("button, a, input, textarea, select, [role=button]");
    cardEl.addEventListener("pointerdown", event => {
      if (item.flashcardRevealed || item.resolved || press || !event.isPrimary || event.button !== 0 || !canPress(event.target)) return;
      press = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp };
      syncTimer();
    }, { passive: true });
    function cancelPress(event) {
      if (press?.id !== event.pointerId) return;
      press = null;
      syncTimer();
    }
    cardEl.addEventListener("pointermove", event => {
      if (press?.id === event.pointerId && moved(event)) cancelPress(event);
    }, { passive: true });
    cardEl.addEventListener("pointerup", event => {
      if (press?.id !== event.pointerId) return;
      if (!moved(event) && event.timeStamp - press.at < pressDuration && canPress(event.target)) reveal();
      else cancelPress(event);
    }, { passive: true });
    cardEl.addEventListener("pointercancel", cancelPress, { passive: true });
    cardEl.addEventListener("pointerleave", cancelPress, { passive: true });
    cardEl.addEventListener("contextmenu", event => {
      if (press) event.preventDefault();
    });
    revealButton.addEventListener("click", event => {
      if (event.detail === 0) reveal();
    });

    paint(timer.getRemainingMs());
    sync();
    if (!item.flashcardRevealed && !item.resolved) {
      unobserve = ctx.observeFlashcardTimer(cardEl, active => {
        visible = active;
        if (!visible) press = null;
        syncTimer();
      });
    }
    return sync;
  }

  root.Papiragram = Object.assign(root.Papiragram || {}, { flashcard: { render } });
})(window);
