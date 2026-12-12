(function (root) {
  "use strict";

  const contracts = (typeof require === "function" ? require("./papiragram-contracts.js") : root.mhPapiragramContracts) || {};
  const PROFICIENCY_LEVELS = contracts.PROFICIENCY_LEVELS || ["novo", "descoberta", "consolidacao", "dominado", "perito"];
  const SOUND_KEY = "mh-estudos-papiragram-sound-v1";
  const GOAL_KEY = "mh-estudos-papiragram-daily-goal-v1";
  const ALLOWED_TARGETS = [5, 10, 15, 25, 30];

  let audioCtx = null;
  let audioBound = false;

  function prefersReducedMotion() {
    try {
      return Boolean(root.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
    } catch (_) {
      return false;
    }
  }

  function isSoundEnabled() {
    try {
      return root.localStorage?.getItem(SOUND_KEY) !== "0";
    } catch (_) {
      return true;
    }
  }

  function setSoundEnabled(enabled) {
    try {
      root.localStorage?.setItem(SOUND_KEY, enabled ? "1" : "0");
    } catch (_) {}
    return isSoundEnabled();
  }

  function toggleSound() {
    return setSoundEnabled(!isSoundEnabled());
  }

  function ensureAudio() {
    if (!isSoundEnabled()) return null;
    try {
      const Ctx = root.AudioContext || root.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function bindFirstGesture() {
    if (audioBound || !root.document?.addEventListener) return;
    audioBound = true;
    const unlock = () => { ensureAudio(); };
    root.document.addEventListener("pointerdown", unlock, { once: true, passive: true });
    root.document.addEventListener("keydown", unlock, { once: true, passive: true });
  }
  bindFirstGesture();

  function playNote(ctx, freq, startAt, duration, peak = 0.08, type = "triangle") {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.02);
  }

  // Fanfarra curta (~900ms) em 4 notas ascendentes (C5 - E5 - G5 - C6)
  function playLevelUpFanfare({ short = false } = {}) {
    const ctx = ensureAudio();
    if (!ctx) return false;
    const now = ctx.currentTime + 0.01;
    const notes = short ? [523.25, 659.25, 783.99] : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const start = now + i * 0.14;
      const dur = i === notes.length - 1 ? 0.42 : 0.22;
      playNote(ctx, freq, start, dur, i === notes.length - 1 ? 0.1 : 0.075, "triangle");
    });
    return true;
  }

  // Acorde duplo harmonico (~500ms) ao bater a Meta Express Diaria
  function playDailyGoalChord() {
    const ctx = ensureAudio();
    if (!ctx) return false;
    const now = ctx.currentTime + 0.01;
    playNote(ctx, 783.99, now, 0.2, 0.07, "sine");
    playNote(ctx, 987.77, now + 0.14, 0.34, 0.075, "triangle");
    playNote(ctx, 1174.66, now + 0.14, 0.34, 0.06, "sine");
    return true;
  }

  // Toque curto positivo no acerto rapido (~140ms)
  function playQuickHitTone() {
    const ctx = ensureAudio();
    if (!ctx) return false;
    const now = ctx.currentTime + 0.005;
    playNote(ctx, 880, now, 0.07, 0.045, "sine");
    playNote(ctx, 1108.73, now + 0.055, 0.09, 0.045, "sine");
    return true;
  }

  function vibrate(pattern) {
    if (!isSoundEnabled()) return false;
    try {
      if (typeof root.navigator?.vibrate === "function") {
        root.navigator.vibrate(pattern);
        return true;
      }
    } catch (_) {}
    return false;
  }

  function vibrateQuickHit() { return vibrate(15); }
  function vibrateError() { return vibrate([25, 40, 25]); }
  function vibrateLevelUp() { return vibrate([30, 50, 30, 50, 60]); }
  function vibrateSlotThreshold() { return vibrate(15); }
  function vibrateSlotConfirm() { return vibrate([20, 30, 35]); }

  function playSlotTick() {
    const ctx = ensureAudio();
    if (!ctx) return false;
    const now = ctx.currentTime + 0.002;
    playNote(ctx, 860, now, 0.024, 0.032, "square");
    return true;
  }

  function playSlotLock(reelIndex = 0) {
    const ctx = ensureAudio();
    if (reelIndex === 2) {
      vibrateSlotConfirm();
      if (!ctx) return false;
      const now = ctx.currentTime + 0.005;
      playNote(ctx, 659.25, now, 0.09, 0.06, "triangle");
      playNote(ctx, 987.77, now + 0.07, 0.22, 0.075, "triangle");
      return true;
    }
    if (!ctx) return false;
    const now = ctx.currentTime + 0.003;
    const freqs = [440, 554.37];
    playNote(ctx, freqs[reelIndex] || 440, now, 0.06, 0.055, "triangle");
    return true;
  }

  function readPaletteColors() {
    const doc = root.document;
    const fallback = ["currentColor"];
    if (!doc?.documentElement || typeof root.getComputedStyle !== "function") return fallback;
    const styles = root.getComputedStyle(doc.documentElement);
    const tokens = ["--ig-accent-pink", "--ig-accent-orange", "--ig-verified", "--text-success", "--text-info"];
    const resolved = tokens.map(t => styles.getPropertyValue(t).trim()).filter(Boolean);
    return resolved.length ? resolved : fallback;
  }

  function launchConfetti({ count = 52, durationMs = 2200, origin, host } = {}) {
    if (prefersReducedMotion()) return false;
    const doc = root.document;
    if (!doc?.body || doc.hidden || doc.querySelector(".pg-confetti-canvas")) return false;
    const clampedCount = Math.min(60, Math.max(12, count));
    const canvas = doc.createElement("canvas");
    canvas.className = "pg-confetti-canvas";
    canvas.setAttribute("aria-hidden", "true");
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    const width = root.innerWidth || 390;
    const height = root.innerHeight || 844;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    (host || doc.body).append(canvas);

    const ctx = canvas.getContext("2d");
    if (!ctx) { canvas.remove(); return false; }
    ctx.scale(dpr, dpr);

    const colors = readPaletteColors();
    const particles = Array.from({ length: clampedCount }, (_, i) => ({
      x: origin ? origin.x + (Math.random() - 0.5) * 26 : width * (0.15 + Math.random() * 0.7),
      y: origin ? origin.y : height * (0.18 + Math.random() * 0.14),
      vx: (Math.random() - 0.5) * 8.5,
      vy: -4 - Math.random() * 6.5,
      w: 6 + Math.random() * 5,
      h: 4 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.24,
      color: colors[i % colors.length]
    }));

    const start = performance.now();
    function frame(now) {
      const elapsed = now - start;
      if (elapsed >= durationMs) {
        canvas.remove();
        return;
      }
      const alpha = Math.max(0, 1 - Math.max(0, elapsed - durationMs * 0.65) / (durationMs * 0.35));
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = alpha;
      for (const p of particles) {
        p.vy += 0.26;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      root.requestAnimationFrame(frame);
    }
    root.requestAnimationFrame(frame);
    return true;
  }

  function showXpLevelUp({ previous, current, header, anchor, icon, effects = true }) {
    const ui = root.mhPapiragramUi;
    if (!ui || !header?.isConnected || current.level <= previous.level) return;
    const major = current.phase !== previous.phase;
    const fmt = value => Number(value).toLocaleString("pt-BR");
    const title = major ? current.phase : "Nível " + fmt(current.level) + " alcançado";
    const { element } = ui;
    const mark = element("span", null, "pg-levelup-mark");
    if (icon) mark.append(icon);
    mark.setAttribute("aria-hidden", "true");

    const heading = element("strong", title, "pg-levelup-title");
    const top = element("div", null, "pg-levelup-line");
    const stats = element("div", null, "pg-levelup-stats");
    stats.append(element("span", fmt(current.xp) + " XP no total"),
      element("span", "Faltam " + fmt(current.remaining) + " XP para o nível " + fmt(current.level + 1)));
    const bar = element("progress", null, "pg-levelup-progress");
    bar.max = 100;
    bar.value = current.pct;
    bar.setAttribute("aria-label", "Progresso rumo ao nível " + fmt(current.level + 1));
    const copy = element("div", null, "pg-levelup-body");
    copy.append(heading, stats, bar);
    top.append(mark, copy);

    header.parentElement.querySelector(".pg-levelup-banner")?.remove();
    let host;
    if (major) {
      root.document.querySelector("dialog.pg-levelup-dialog")?.close();
      const dialog = ui.dialog("pg-levelup-dialog", title);
      host = dialog.root;
      const close = dialog.close;
      close.textContent = "Continuar estudando";
      close.className = "pg-pill-btn pg-levelup-close";
      heading.setAttribute("role", "heading");
      heading.setAttribute("aria-level", "2");
      stats.prepend(element("span", "Nível " + fmt(current.level), "pg-levelup-phase"));
      host.append(top, close);
      host.addEventListener("close", () => {
        const chip = header.querySelector(".pg-xp-mini");
        (chip || anchor)?.focus({ preventScroll: true });
      }, { once: true });
      host.showModal();
    } else {
      const banner = element("div", null, "pg-levelup-banner");
      const status = element("div");
      status.setAttribute("role", "status");
      const close = ui.button("×", () => { clearTimeout(timer); banner.remove(); });
      close.className = "pg-levelup-dismiss";
      close.setAttribute("aria-label", "Dispensar aviso de nível");
      banner.append(status, close);
      header.after(banner);
      status.append(top);
      const timer = setTimeout(() => banner.remove(), 4500);
    }

    if (anchor && !prefersReducedMotion()) {
      const numeral = anchor.querySelector(".pg-xp-mini-top span");
      numeral?.animate?.([{ opacity: .25, transform: "translateY(4px)" }, { opacity: 1, transform: "translateY(0)" }],
        { duration: 250, easing: "ease-out" });
    }
    if (effects) {
      const rect = (major ? mark : anchor || mark).getBoundingClientRect();
      playLevelUpFanfare({ short: !major });
      if (major) vibrateLevelUp();
      else vibrate([18, 24, 26]);
      launchConfetti({ count: major ? 52 : 22, durationMs: major ? 1600 : 950,
        origin: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, host });
    }
  }

  function detectLevelChange(prevLevel, nextLevel) {
    const prevIdx = PROFICIENCY_LEVELS.indexOf(prevLevel);
    const nextIdx = PROFICIENCY_LEVELS.indexOf(nextLevel);
    const promoted = prevIdx !== -1 && nextIdx !== -1 && nextIdx > prevIdx;
    return {
      changed: Boolean(prevLevel && nextLevel && prevLevel !== nextLevel),
      promoted,
      prevLevel: prevLevel || null,
      nextLevel: nextLevel || null,
      major: promoted && ["consolidacao", "dominado", "perito"].includes(nextLevel)
    };
  }

  function celebrateLevelUp({ prevLevel, nextLevel } = {}) {
    const transition = detectLevelChange(prevLevel, nextLevel);
    if (!transition.major) return transition;
    playLevelUpFanfare();
    vibrateLevelUp();
    launchConfetti({ count: 54, durationMs: 2200 });
    return transition;
  }

  function todayKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function readDailyGoalRaw() {
    const today = todayKey();
    const defaults = { target: 15, date: today, count: 0, celebratedDate: null };
    try {
      const raw = JSON.parse(root.localStorage?.getItem(GOAL_KEY) || "null");
      if (!raw || typeof raw !== "object") return defaults;
      const target = ALLOWED_TARGETS.includes(Number(raw.target)) ? Number(raw.target) : 15;
      if (raw.date !== today) return { target, date: today, count: 0, celebratedDate: raw.celebratedDate || null };
      return {
        target,
        date: today,
        count: Math.max(0, Number(raw.count) || 0),
        celebratedDate: raw.celebratedDate || null
      };
    } catch (_) {
      return defaults;
    }
  }

  function writeDailyGoalRaw(data) {
    try {
      root.localStorage?.setItem(GOAL_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function toDailyGoalState(raw) {
    const remaining = Math.max(0, raw.target - raw.count);
    const pct = Math.min(100, Math.round((raw.count / raw.target) * 100));
    const estMinutes = remaining > 0 ? Math.max(1, Math.round(remaining * 0.4)) : 0;
    return {
      target: raw.target,
      count: raw.count,
      date: raw.date,
      remaining,
      pct,
      estMinutes,
      reached: raw.count >= raw.target
    };
  }

  function getDailyGoalState() {
    return toDailyGoalState(readDailyGoalRaw());
  }

  function setDailyGoalTarget(target) {
    const nextTarget = ALLOWED_TARGETS.includes(Number(target)) ? Number(target) : 15;
    const raw = readDailyGoalRaw();
    raw.target = nextTarget;
    writeDailyGoalRaw(raw);
    const state = toDailyGoalState(raw);
    root.Papiragram?.state?.emit?.("daily-goal:changed", state);
    return state;
  }

  function recordDailyGoalProgress(delta = 1) {
    const raw = readDailyGoalRaw();
    const wasReached = raw.count >= raw.target;
    raw.count = Math.max(0, raw.count + Math.max(0, Number(delta) || 0));
    const justReached = !wasReached && raw.count >= raw.target && raw.celebratedDate !== raw.date;
    if (justReached) {
      raw.celebratedDate = raw.date;
      playDailyGoalChord();
      launchConfetti({ count: 46, durationMs: 2100 });
    }
    writeDailyGoalRaw(raw);
    const state = toDailyGoalState(raw);
    root.Papiragram?.state?.emit?.("daily-goal:changed", state);
    return { justReached, state };
  }

  const celebrations = Object.freeze({
    ALLOWED_TARGETS,
    isSoundEnabled,
    setSoundEnabled,
    toggleSound,
    prefersReducedMotion,
    playLevelUpFanfare,
    showXpLevelUp,
    playDailyGoalChord,
    playQuickHitTone,
    vibrateQuickHit,
    vibrateError,
    vibrateLevelUp,
    vibrateSlotThreshold,
    vibrateSlotConfirm,
    playSlotTick,
    playSlotLock,
    launchConfetti,
    detectLevelChange,
    celebrateLevelUp,
    getDailyGoalState,
    setDailyGoalTarget,
    recordDailyGoalProgress
  });

  if (typeof module === "object" && module.exports) {
    module.exports = celebrations;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, { celebrations });
  }
})(typeof window !== "undefined" ? window : globalThis);
