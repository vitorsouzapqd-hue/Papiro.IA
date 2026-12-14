(function (root) {
  "use strict";

  const contracts = (typeof require === "function" ? require("./papiragram-contracts.js") : root.mhPapiragramContracts) || {};
  const PROFICIENCY_LEVELS = contracts.PROFICIENCY_LEVELS || ["novo", "descoberta", "consolidacao", "dominado", "perito"];
  const SOUND_KEY = "mh-estudos-papiragram-sound-v1";
  const GOAL_KEY = "mh-estudos-papiragram-daily-goal-v1";
  const HIT_STREAK_BAGS_KEY = "mh-estudos-papiragram-hit-streak-bags-v1";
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

  function playNote(ctx, freq, startAt, duration, peak = 0.08, type = "triangle", destination = ctx.destination) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.02);
  }

  function playAchievementFanfare() {
    const ctx = ensureAudio();
    if (!ctx || ctx.state === "suspended") return;
    const master = ctx.createGain();
    master.gain.value = 0.18;
    master.connect(ctx.destination);
    const now = ctx.currentTime;
    for (const [freq, offset, duration] of [[587.33, 0, .22], [739.99, .09, .22], [880, .18, .24], [1174.66, .28, .95]]) {
      playNote(ctx, freq, now + offset, duration, .5, "triangle", master);
      playNote(ctx, freq * 2, now + offset, duration, .08, "sine", master);
    }
    playNote(ctx, 1760, now + .28, 1.07, .04, "sine", master);
    root.setTimeout(() => master.disconnect(), 1600);
  }

  function triggerSubtleHaptic() {
    try {
      if (typeof root.navigator?.vibrate === "function") root.navigator.vibrate([18, 45, 28]);
    } catch (_) {}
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

  const fmtXp = value => Number(value).toLocaleString("pt-BR");

  const LEVEL_MEDALLION_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" class="pg-levelup-coin" aria-hidden="true">
    <defs>
      <linearGradient id="pgSilverRim" x1="15%" y1="10%" x2="85%" y2="90%">
        <stop offset="0%" stop-color="var(--pg-ach-white)" />
        <stop offset="28%" stop-color="var(--pg-levelup-rim-light)" />
        <stop offset="55%" stop-color="var(--pg-levelup-rim-mid)" />
        <stop offset="82%" stop-color="var(--pg-levelup-rim-reflection)" />
        <stop offset="100%" stop-color="var(--pg-levelup-rim-dark)" />
      </linearGradient>
      <linearGradient id="pgInnerBevel" x1="85%" y1="90%" x2="15%" y2="10%">
        <stop offset="0%" stop-color="var(--pg-levelup-bevel-light)" />
        <stop offset="50%" stop-color="var(--pg-levelup-bevel-mid)" />
        <stop offset="100%" stop-color="var(--pg-levelup-bevel-dark)" />
      </linearGradient>
      <radialGradient id="pgEnamelCore" cx="35%" cy="25%" r="75%">
        <stop offset="0%" stop-color="var(--pg-levelup-enamel-light)" />
        <stop offset="55%" stop-color="var(--pg-levelup-enamel-mid)" />
        <stop offset="100%" stop-color="var(--pg-levelup-enamel-dark)" />
      </radialGradient>
      <linearGradient id="pgLaurelMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="var(--pg-ach-white)" />
        <stop offset="45%" stop-color="var(--pg-levelup-laurel-mid)" />
        <stop offset="100%" stop-color="var(--pg-levelup-laurel-dark)" />
      </linearGradient>
    </defs>
    <circle cx="60" cy="60" r="56" fill="url(#pgSilverRim)" />
    <circle cx="60" cy="60" r="50.5" fill="url(#pgInnerBevel)" />
    <circle cx="60" cy="60" r="47.5" fill="url(#pgEnamelCore)" />
    <circle cx="60" cy="60" r="45.5" fill="none" stroke="var(--pg-ach-white)" stroke-opacity="0.16" stroke-width="0.75" />
    <path d="M 24 38 A 42 42 0 0 1 96 38 A 48 28 0 0 0 24 38 Z" fill="var(--pg-ach-white)" fill-opacity="0.10" />
    <g id="pgLaurelBranch" transform="translate(6 35) scale(.56)" fill="url(#pgLaurelMetal)" opacity=".60">
      <path d="M 48 96 C 34 89, 25 75, 25 58 C 25 46, 30 35, 38 27" fill="none" stroke="url(#pgLaurelMetal)" stroke-width="1.6" stroke-linecap="round" />
      <path d="M 45 94 C 37 95, 32 91, 34 86 C 39 87, 43 90, 45 94 Z" />
      <path d="M 36 86 C 28 85, 24 80, 27 75 C 32 77, 35 81, 36 86 Z" />
      <path d="M 30 75 C 22 72, 20 66, 24 62 C 28 65, 30 70, 30 75 Z" />
      <path d="M 27 62 C 20 58, 20 51, 25 48 C 28 52, 28 57, 27 62 Z" />
      <path d="M 28 49 C 23 44, 25 37, 30 35 C 32 40, 31 45, 28 49 Z" />
      <path d="M 33 37 C 30 31, 33 25, 38 25 C 39 30, 37 34, 33 37 Z" />
      <path d="M 44 92 C 41 85, 43 80, 48 81 C 48 86, 46 90, 44 92 Z" />
      <path d="M 36 83 C 34 76, 37 71, 42 73 C 41 78, 39 81, 36 83 Z" />
      <path d="M 31 72 C 30 65, 34 61, 38 63 C 37 68, 34 70, 31 72 Z" />
      <path d="M 29 59 C 30 52, 34 49, 38 52 C 36 56, 32 58, 29 59 Z" />
      <path d="M 31 46 C 33 40, 38 38, 41 42 C 38 45, 34 46, 31 46 Z" />
    </g>
    <use href="#pgLaurelBranch" transform="translate(120, 0) scale(-1, 1)" />
  </svg>`;
  const LEVEL_RAYS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" class="pg-levelup-rays" aria-hidden="true">
      <path id="pgLevelRay" d="M 58 47 L 60 0 L 62 47 Z" />
      ${Array.from({ length: 11 }, (_, i) =>
        `<use href="#pgLevelRay" transform="rotate(${(i + 1) * 30} 60 60)" />`).join("")}
  </svg>`;
  let medallionId = 0;

  function createLevelMedallion(level, element) {
    const medallion = element("div", null, "pg-levelup-medallion");
    const face = element("div", null, "pg-levelup-medallion-face");
    const text = element("div", null, "pg-levelup-medallion-text");
    const levelText = fmtXp(level);
    const numeral = element("span", levelText, "pg-levelup-number");
    if (String(level).length >= 3) numeral.classList.add("pg-levelup-number--compact");
    if (String(level).length >= 4) {
      numeral.classList.add("pg-levelup-number--wide");
      numeral.style.setProperty("--pg-levelup-digits", String(levelText.length));
    }

    const id = ++medallionId;
    const parser = new root.DOMParser();
    const parseSvg = source => parser.parseFromString(
      source.replace(/pg(?:SilverRim|InnerBevel|EnamelCore|LaurelMetal|LaurelBranch|LevelRay)/g, name => name + id),
      "image/svg+xml"
    ).documentElement;
    text.append(element("span", "Nível", "pg-levelup-medallion-label"), numeral);
    face.append(parseSvg(LEVEL_MEDALLION_SVG), text);
    medallion.append(parseSvg(LEVEL_RAYS_SVG), element("span", null, "pg-levelup-wave"), face);
    return medallion;
  }

  function openLevelUpDialog({ level, phaseName, phaseTagline, totalXp, progressPercent, isMaxLevel, message, onClose, icon }, ui) {
    const title = "Subiu de nível!";
    root.document.querySelector("dialog.pg-levelup-dialog[open]")?.close();
    const { root: dialog, close } = ui.dialog("pg-levelup-dialog", title);
    const { element } = ui;
    const panel = element("div", null, "pg-levelup-panel");
    const medallion = createLevelMedallion(level, element);
    const status = element("p", null, "pg-levelup-status");
    if (icon) {
      icon.setAttribute("aria-hidden", "true");
      status.append(icon);
    }
    status.append(element("span", phaseName + " • " + fmtXp(totalXp) + " XP acumulados"));

    const maxReached = Boolean(isMaxLevel || Number(level) >= 100);
    const nextLevel = fmtXp(Number(level) + 1);
    const progress = element("div", null, "pg-levelup-transition");
    const labels = element("div", null, "pg-levelup-transition-labels");
    if (maxReached) {
      labels.append(element("span", "Nv. " + fmtXp(level)), element("span", "Nv. 100 · Máximo"));
    } else {
      labels.append(element("span", "Nv. " + fmtXp(level)), element("span", "Nv. " + nextLevel));
    }
    const track = element("div", null, "pg-levelup-track");
    const pct = maxReached ? 100 : Math.min(100, Math.max(0, Number(progressPercent) || 0));
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", maxReached ? "Nível máximo atingido" : "Progresso rumo ao nível " + nextLevel);
    track.setAttribute("aria-valuenow", String(pct));
    const fill = element("div", null, "pg-levelup-fill");
    fill.style.width = pct + "%";
    track.append(fill);
    progress.append(labels, track);

    close.textContent = "Continuar papirando";
    close.className = "pg-levelup-close";
    const taglineNode = phaseTagline ? element("p", phaseTagline, "pg-levelup-tagline") : null;
    panel.append(medallion, element("h2", title, "pg-levelup-heading"), status);
    if (taglineNode) panel.append(taglineNode);
    panel.append(progress, element("p", message, "pg-levelup-message"), close);
    const share = root.Papiragram?.shareCard;
    if (share) {
      panel.append(share.createShareButton(
        () => share.generateLevelUpShareCard({ level, phaseName, phaseTagline, totalXp, progressPercent: pct, isMaxLevel: maxReached, message }),
        { filename: "papiragram-nivel-" + level + ".png", title, text: "Cheguei ao nível " + fmtXp(level) + "." }
      ));
    }
    dialog.append(panel);
    let pointerStartedOutside = false;
    dialog.addEventListener("pointerdown", event => {
      pointerStartedOutside = event.target === dialog;
    });
    dialog.addEventListener("click", event => {
      if (pointerStartedOutside && event.target === dialog) dialog.close();
      pointerStartedOutside = false;
    });
    dialog.addEventListener("close", onClose, { once: true });
    dialog.showModal();
    return medallion;
  }

  function showLevelUpBanner({ current, header, icon }, ui) {
    const { element } = ui;
    const mark = element("span", null, "pg-levelup-mark");
    if (icon) mark.append(icon);
    mark.setAttribute("aria-hidden", "true");

    const maxReached = Boolean(current.isMaxLevel || Number(current.level) >= 100);
    const heading = element("strong", "Nível " + fmtXp(current.level) + " alcançado", "pg-levelup-title");
    const top = element("div", null, "pg-levelup-line");
    const stats = element("div", null, "pg-levelup-stats");
    stats.append(
      element("span", fmtXp(current.xp) + " XP no total"),
      element("span", maxReached ? "Nível máximo atingido" : "Faltam " + fmtXp(current.remaining) + " XP para o nível " + fmtXp(current.level + 1))
    );
    const bar = element("progress", null, "pg-levelup-progress");
    bar.max = 100;
    bar.value = maxReached ? 100 : current.pct;
    bar.setAttribute("aria-label", maxReached ? "Nível máximo atingido" : "Progresso rumo ao nível " + fmtXp(current.level + 1));
    const copy = element("div", null, "pg-levelup-body");
    copy.append(heading, stats, bar);
    top.append(mark, copy);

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
    return mark;
  }

  function playLevelMedallionChime() {
    const ctx = ensureAudio();
    if (!ctx || ctx.state !== "running") return;
    const now = ctx.currentTime + 0.01;
    playNote(ctx, 440, now, 0.22, 0.055, "sine");
    playNote(ctx, 659.25, now + 0.08, 0.23, 0.06, "triangle");
    playNote(ctx, 880, now + 0.17, 0.36, 0.055, "sine");
    playNote(ctx, 1108.73, now + 0.24, 0.31, 0.027, "sine");
  }

  function showXpLevelUp({ previous, current, header, anchor, icon, effects = true,
    message = "Você subiu de nível. Veja quanto XP falta para o próximo." }) {
    const ui = root.mhPapiragramUi;
    if (!ui || !header?.isConnected || current.level <= previous.level) return;
    const major = current.phase !== previous.phase;
    header.parentElement.querySelector(".pg-levelup-banner")?.remove();
    const mark = major ? openLevelUpDialog({
      level: current.level,
      phaseName: current.phase,
      phaseTagline: current.phaseTagline,
      totalXp: current.xp,
      progressPercent: current.pct,
      isMaxLevel: Boolean(current.isMaxLevel || Number(current.level) >= 100),
      message,
      icon,
      onClose: () => {
        if (root.document.querySelector("dialog.pg-levelup-dialog[open]")) return;
        const chip = header.querySelector(".pg-xp-mini");
        (chip || anchor)?.focus({ preventScroll: true });
      }
    }, ui) : showLevelUpBanner({ current, header, icon }, ui);

    if (anchor && !prefersReducedMotion()) {
      const numeral = anchor.querySelector(".pg-xp-mini-top span");
      numeral?.animate?.([{ opacity: .25, transform: "translateY(4px)" }, { opacity: 1, transform: "translateY(0)" }],
        { duration: 250, easing: "ease-out" });
    }
    if (!effects) return;
    if (major) {
      playLevelMedallionChime();
      if (!prefersReducedMotion()) vibrate(12);
      return;
    }
    const rect = (anchor || mark).getBoundingClientRect();
    playLevelUpFanfare({ short: true });
    vibrate([18, 24, 26]);
    launchConfetti({ count: 22, durationMs: 950,
      origin: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } });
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

  let comboBannerTimer = null;
  let hitStreakBags = null;

  const HIT_STREAK_POOLS = Object.freeze({
    "3": Object.freeze([
      "3 seguidas! Olha quem resolveu ler o enunciado hoje.",
      "3 acertos. O café finalmente bateu no cérebro.",
      "3 seguidas! Calma, respira, ainda não é a nomeação.",
      "3 seguidas. A banca piscou e você passou reto.",
      "3 de 3. Até que o estudo de ontem não evaporou.",
      "3 seguidas! Isso foi estudo ou chute com estilo?",
      "3 acertos. Começou a aquecer o motor do edital.",
      "3 seguidas! Hoje a pegadinha ficou falando sozinha.",
      "3 no bolso. Já dá pra fechar a aba das redes sociais e focar.",
      "3 seguidas. Seu eu do futuro acabou de sorrir.",
      "3 acertos! Olha o perigo: começou a gostar de estudar.",
      "3 seguidas. Não deixa o ego subir, a próxima pode ser da FGV.",
      "3 no placar! A preguiça perdeu feio nessa.",
      "3 seguidas. Tá vendo como ler com calma funciona?",
      "3 acertos! A banca achou que ia ser fácil te derrubar.",
      "3 seguidas! Milagre ou finalmente leu até o ponto final?",
      "3 acertos. Cuidado, desse jeito vai acabar aprendendo a matéria.",
      "3 seguidas! A procrastinação acabou de perder o argumento.",
      "3 no placar. Quem diria que prestar atenção ajudava, né?",
      "3 seguidas! Já tá se achando aprovado por causa de três?",
      "3 acertos. Se continuar assim, até o PDF atrasado chora de emoção.",
      "3 seguidas! O chute hoje veio com certificado de qualidade.",
      "3 de 3. Hoje o celular não ganhou de você ainda.",
      "3 seguidas! Tá fácil demais ou você realmente estudou isso?",
      "3 acertos. Calma que a banca ainda nem usou o \"exceto\"."
    ]),
    "5": Object.freeze([
      "5 seguidas! A banca já tá revisando o gabarito de raiva.",
      "5 acertos. Já pode colocar \"quase servidor\" na bio?",
      "5 seguidas! Nem a pegadinha mais safada te pegou.",
      "5 no bolso. O examinador começou a suar frio.",
      "5 seguidas! Quem é você e o que fez com o seu cansaço?",
      "5 acertos. Esse nível de foco dá até medo.",
      "5 seguidas! Se continuar assim, o churrasco da posse sai.",
      "5 de 5. O algoritmo tá sem saber o que jogar pra te travar.",
      "5 seguidas! Leu a lei seca escondido, confessa.",
      "5 acertos. Tá passando por cima da matéria sem dó.",
      "5 seguidas! O RH do tribunal já começou a digitar seu nome.",
      "5 no placar. A distração tentou te chamar e levou vácuo.",
      "5 seguidas! Hoje nem enunciado de 20 linhas te assusta.",
      "5 acertos. O sono olhou esse ritmo e foi embora.",
      "5 seguidas! Cuidado pra não assustar a concorrência.",
      "5 seguidas! Já dá pra fingir que domina o edital no almoço de família.",
      "5 acertos. A banca tá jurando que isso aí é sorte de principiante.",
      "5 seguidas! Olha o milagre: leu o \"incorreta\" no enunciado.",
      "5 no bolso. O examinador já tá editando a próxima pra te quebrar.",
      "5 seguidas! Sem cair no \"sempre\" e no \"nunca\"? Evolução bonita."
    ]),
    "8": Object.freeze([
      "8 seguidas! Alguém avisa a banca que o jogo virou.",
      "8 acertos. Já pode ir escolhendo a caneca da repartição.",
      "8 seguidas! Tá colando do Vade Mecum ou virou gênio mesmo?",
      "8 de 8. O examinador acabou de pedir café duplo.",
      "8 seguidas! A FGV tá procurando uma pegadinha nova pra você.",
      "8 acertos. Se cair na prova hoje, o fiscal pede autógrafo.",
      "8 seguidas! Esse cérebro hoje tá rodando liso demais.",
      "8 no bolso. Já dá pra sentir o cheiro do contracheque.",
      "8 seguidas! A concorrência que lute pra acompanhar isso.",
      "8 acertos. Nem o distrator mais maldoso teve chance.",
      "8 seguidas! O Diário Oficial deu uma piscadinha ali.",
      "8 de 8. Para de humilhar as alternativas erradas.",
      "8 seguidas! Ritmo de quem quer sair da lista de espera.",
      "8 acertos. A banca tá jurando que você já viu essa prova.",
      "8 seguidas! Hoje a única coisa errada são as opções da banca."
    ]),
    "10": Object.freeze([
      "10 seguidas! Dois dígitos. A banca pediu tempo técnico.",
      "10 acertos! Já pode ir separando a roupa da posse.",
      "10 seguidas! O examinador fechou o Word e foi chorar no banho.",
      "10 de 10! Isso aí já é humilhação com a concorrência.",
      "10 seguidas! O Diário Oficial acabou de reservar seu espaço.",
      "10 seguidas! Já pode dar palestra não solicitada no grupo de estudos.",
      "10 acertos! A banca colocou pegadinha e você passou rindo.",
      "10 seguidas! Confessa: você abriu a lei seca na outra aba.",
      "10 no placar! Nesse ritmo a concorrência vai pedir recurso no STJ.",
      "10 seguidas! Tá acertando tanto que o gabarito ficou com vergonha."
    ]),
    "15": Object.freeze([
      "15 seguidas! Suspeito... foi você que escreveu essa lei?",
      "15 acertos! A banca vai anular a prova só por despeito.",
      "15 seguidas! Desse jeito vão te chamar pra corrigir o edital.",
      "15 de 15! Pode parar de fingir, você decorou o código todo.",
      "15 seguidas! O gabarito oficial tá te pedindo revisão.",
      "15 seguidas! Alguém avisa a banca que o gabarito vazou na sua cabeça.",
      "15 acertos! Tá estudando sério ou só humilhando o algoritmo mesmo?",
      "15 seguidas! Se cair desse jeito na prova, você entrega a folha em 20 minutos."
    ]),
    "20": Object.freeze([
      "20 seguidas! Já pode assinar o termo de posse e pegar o crachá.",
      "20 acertos! A banca desistiu e foi fazer outro concurso.",
      "20 seguidas! Isso não é estudo, é aula particular pro examinador.",
      "20 de 20! Se você errar agora, o erro é do gabarito.",
      "20 seguidas! Já reservaram sua mesa perto do ar-condicionado.",
      "20 seguidas! A banca tá pensando em cancelar o concurso só pra não te dar posse.",
      "20 acertos! Já pode parar de estudar hoje e ir escolher o modelo do crachá."
    ]),
    "25+": Object.freeze([
      "{n} seguidas! Desliga essa pessoa antes que acabe o banco de questões.",
      "{n} acertos seguidos! A banca já tá te oferecendo vaga na equipe.",
      "{n} seguidas! Tá estudando pro concurso ou quer comprar o órgão?",
      "{n} no placar! Nesse ritmo você toma posse antes do edital sair.",
      "{n} seguidas! Vai beber uma água, você já zerou a matéria hoje.",
      "{n} acertos! Alguém confere se você não hackeou o gabarito.",
      "{n} seguidas! O servidor do app tá suando pra acompanhar esse ritmo.",
      "{n} no bolso! A concorrência acabou de trancar o cursinho.",
      "{n} seguidas! Calma, deixa um pouco de vaga pros outros candidatos.",
      "{n} acertos! Nem o autor da lei sabe tanto quanto você hoje.",
      "{n} seguidas! Você tá respondendo ou psicografando o gabarito?",
      "{n} no placar! O auxílio-alimentação já tá quase caindo na conta.",
      "{n} seguidas! A banca vai ter que inventar jurisprudência nova pra te parar.",
      "{n} acertos! Pisca um pouco, só pra gente saber que você não é um robô.",
      "{n} seguidas! Nesse nível, o estágio probatório já veio aprovado.",
      "{n} no bolso! O examinador pediu transferência de setor depois dessa.",
      "{n} seguidas! Tá na hora de cobrar consultoria da própria banca.",
      "{n} acertos! Seu cérebro hoje tá rodando liso sem travar um segundo.",
      "{n} seguidas! Já pode escolher o ramal e a senha do ponto eletrônico.",
      "{n} no placar! A pegadinha tentou entrar na tela e deu meia-volta.",
      "{n} seguidas! Desse jeito vão colocar seu nome no edital como bibliografia.",
      "{n} acertos! A banca olhou seu histórico e marcou reunião de emergência.",
      "{n} seguidas! Isso aí já virou passeio no parque do funcionalismo.",
      "{n} no bolso! Até as alternativas corretas tão com medo de você.",
      "{n} seguidas! Alguém chama o cartório pra registrar esse fenômeno.",
      "{n} acertos! Com essa sequência, o concurso é que presta prova pra você.",
      "{n} seguidas! Você almoçou o Vade Mecum ou baixou uma atualização nova?",
      "{n} no placar! A lista de aprovados vai abrir com o seu nome em negrito.",
      "{n} seguidas! O algoritmo desistiu de te testar e agora só tá aplaudindo.",
      "{n} acertos! Pode ir escolhendo a cor do carimbo da sua mesa."
    ])
  });

  const HIT_STREAK_MESSAGES = Object.freeze({
    3: HIT_STREAK_POOLS["3"][0],
    5: HIT_STREAK_POOLS["5"][0],
    8: HIT_STREAK_POOLS["8"][0],
    10: HIT_STREAK_POOLS["10"][0],
    15: HIT_STREAK_POOLS["15"][0],
    20: HIT_STREAK_POOLS["20"][0]
  });

  function shuffleIndices(length) {
    const arr = Array.from({ length }, (_, i) => i);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function hydrateHitStreakBags() {
    if (hitStreakBags) return hitStreakBags;
    const bags = {};
    let parsed = null;
    try {
      const raw = root.localStorage?.getItem(HIT_STREAK_BAGS_KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch (_) {
      parsed = null;
    }
    for (const key of Object.keys(HIT_STREAK_POOLS)) {
      const poolLen = HIT_STREAK_POOLS[key].length;
      const saved = parsed && typeof parsed === "object" ? parsed[key] : null;
      const seen = new Set();
      const queue = Array.isArray(saved?.queue)
        ? saved.queue.filter(idx => {
            if (!Number.isInteger(idx) || idx < 0 || idx >= poolLen || seen.has(idx)) return false;
            seen.add(idx);
            return true;
          })
        : [];
      const last = Number.isInteger(saved?.last) && saved.last >= 0 && saved.last < poolLen
        ? saved.last
        : null;
      bags[key] = { queue, last };
    }
    hitStreakBags = bags;
    return hitStreakBags;
  }

  function persistHitStreakBags() {
    if (!hitStreakBags) return;
    try {
      root.localStorage?.setItem(HIT_STREAK_BAGS_KEY, JSON.stringify(hitStreakBags));
    } catch (_) {}
  }

  function drawFromStreakPool(key) {
    const pool = HIT_STREAK_POOLS[key];
    if (!pool || !pool.length) return null;
    const bags = hydrateHitStreakBags();
    const bag = bags[key] || (bags[key] = { queue: [], last: null });
    if (bag.queue.length === 0) {
      bag.queue = shuffleIndices(pool.length);
      if (pool.length > 1 && bag.queue[bag.queue.length - 1] === bag.last) {
        const swapIdx = 0;
        const lastPos = bag.queue.length - 1;
        const tmp = bag.queue[lastPos];
        bag.queue[lastPos] = bag.queue[swapIdx];
        bag.queue[swapIdx] = tmp;
      }
    }
    const idx = bag.queue.pop();
    bag.last = idx;
    persistHitStreakBags();
    return pool[idx];
  }

  function getHitStreakMessage(streak) {
    const count = Number(streak) || 0;
    if (count >= 25 && count % 5 === 0) {
      const template = drawFromStreakPool("25+");
      return template ? template.replace(/\{n\}/g, String(count)) : null;
    }
    const key = String(count);
    if (Object.hasOwn(HIT_STREAK_POOLS, key) && key !== "25+") {
      return drawFromStreakPool(key);
    }
    return null;
  }

  function ensureComboBanner(bannerId = "pg-official-combo") {
    const d = root.document;
    if (!d) return null;
    let banner = typeof d.getElementById === "function" ? d.getElementById(bannerId) : null;
    if (!banner && typeof d.createElement === "function") {
      banner = d.createElement("div");
      banner.id = bannerId;
      banner.className = "ig-combo-banner";
      banner.setAttribute("aria-live", "polite");
      const host = d.body || d.documentElement;
      host?.append?.(banner);
    } else if (banner && d.body && banner.parentNode && banner.parentNode !== d.body) {
      d.body.append?.(banner);
    }
    return banner;
  }

  function showComboToast(text, { banner = null, bannerId = "pg-official-combo", duration = 3800 } = {}) {
    if (!text) return false;
    const target = banner || ensureComboBanner(bannerId);
    if (!target) return false;
    const d = root.document;
    if (target.parentNode && d?.body && target.parentNode !== d.body) {
      d.body.append?.(target);
    }
    root.clearTimeout?.(comboBannerTimer);
    target.textContent = text;
    target.classList?.remove("is-show");
    void target.offsetWidth;
    target.classList?.add("is-show");
    comboBannerTimer = (root.setTimeout || setTimeout)(() => {
      target.classList?.remove("is-show");
      target.textContent = "";
    }, duration);
    return true;
  }

  function createHitStreakTracker({ onMilestone = null } = {}) {
    let streak = 0;
    let accountKey;
    const seen = new Set();

    function maybeNotify() {
      const msg = getHitStreakMessage(streak);
      if (msg) onMilestone?.(streak, msg);
      return msg;
    }

    return {
      record(isCorrect, { itemKey = null, account } = {}) {
        if (account !== undefined && account !== accountKey) {
          accountKey = account;
          streak = 0;
          seen.clear();
        }
        if (itemKey != null) {
          if (seen.has(itemKey)) return { streak, milestone: null, duplicate: true };
          seen.add(itemKey);
        }
        streak = isCorrect === true ? streak + 1 : 0;
        return { streak, milestone: isCorrect === true ? maybeNotify() : null, duplicate: false };
      },
      syncExternal(nextStreak, { itemKey = null } = {}) {
        if (itemKey != null) {
          if (seen.has(itemKey)) return { streak, milestone: null, duplicate: true };
          seen.add(itemKey);
        }
        streak = Math.max(0, Number(nextStreak) || 0);
        return { streak, milestone: streak > 0 ? maybeNotify() : null, duplicate: false };
      },
      setStreak(val) { streak = Math.max(0, Number(val) || 0); },
      getStreak() { return streak; },
      reset() { streak = 0; seen.clear(); }
    };
  }

  const celebrations = Object.freeze({
    ALLOWED_TARGETS,
    isSoundEnabled,
    setSoundEnabled,
    toggleSound,
    prefersReducedMotion,
    playLevelUpFanfare,
    playAchievementFanfare,
    triggerSubtleHaptic,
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
    recordDailyGoalProgress,
    HIT_STREAK_POOLS,
    HIT_STREAK_MESSAGES,
    getHitStreakMessage,
    ensureComboBanner,
    showComboToast,
    createHitStreakTracker
  });

  if (typeof module === "object" && module.exports) {
    module.exports = celebrations;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, { celebrations });
  }
})(typeof window !== "undefined" ? window : globalThis);
