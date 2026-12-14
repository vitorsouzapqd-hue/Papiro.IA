(function (root) {
  "use strict";

  const pg = root.Papiragram || {};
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
    if (n < 5) return 1;
    if (n < 15) return 2;
    if (n < 30) return 3;
    if (n < 60) return 4;
    return 5;
  }

  function buildDailyActivityHeatmap({ daysMap = {}, dailySeries = [], weeks = 12, now = new Date() } = {}) {
    const safeWeeks = Math.max(1, Math.min(24, Math.trunc(Number(weeks)) || 12));
    const totalDays = safeWeeks * 7;
    const dayKey = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const monthNames = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
    const todayKey = dayKey(now);

    const countsByDay = new Map();
    if (Array.isArray(dailySeries)) {
      for (const item of dailySeries) {
        const k = String(item?.date || item?.day || "").slice(0, 10);
        if (!k) continue;
        const val = Math.max(0, Number(item?.questions_answered ?? item?.answered ?? item?.total ?? item?.count ?? 0) || 0);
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

    const firstDay = new Date(now);
    firstDay.setDate(firstDay.getDate() - totalDays + 1);
    const firstKey = dayKey(firstDay);
    const leadingDays = (firstDay.getDay() + 6) % 7;
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - leadingDays);
    const columnCount = Math.ceil((totalDays + leadingDays) / 7);

    const columns = [];
    const monthLabels = [];
    let lastMonth = -1;
    let totalAnswered = 0;

    for (let w = 0; w < columnCount; w++) {
      const cells = [];
      let columnMonth = lastMonth;
      const colStart = new Date(startDate);
      colStart.setDate(startDate.getDate() + w * 7);
      for (let r = 0; r < 7; r++) {
        const d = new Date(colStart);
        d.setDate(colStart.getDate() + r);
        const k = dayKey(d);
        const outsideRange = k < firstKey || k > todayKey;
        const month = d.getMonth();
        if (!outsideRange) columnMonth = month;
        const val = outsideRange ? 0 : (countsByDay.get(k) || 0);
        totalAnswered += val;
        const labelDate = String(d.getDate()).padStart(2, "0") + " de " + monthNames[month];
        cells.push({
          key: k,
          count: val,
          level: heatmapIntensity(val),
          labelDate,
          isToday: k === todayKey,
          outsideRange
        });
      }
      if (columnMonth !== lastMonth) {
        monthLabels.push({ weekIndex: w, label: monthNames[columnMonth] });
        lastMonth = columnMonth;
      }
      columns.push(cells);
    }

    return {
      weeks: safeWeeks,
      totalDays,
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
    unbeatenBest = 0,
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
    const bestUnbeaten = Math.max(
      0,
      Number(unbeatenBest) || 0,
      Number(stats.unbeatenBest) || 0,
      Number(snapshot?.summary?.unbeaten_best) || 0,
      Number(snapshot?.summary?.general_best_streak) || 0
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
      { id: "unbeaten_10", title: "Até Errar", desc: "10 acertos seguidos no Até Errar", icon: "zap", current: bestUnbeaten, target: 10 },
      ...(bestSprint >= 15
        ? [{ id: "sprinter", title: "Velocista", desc: "15 acertos no Sprint 60s · Conquista histórica", icon: "zap", current: bestSprint, target: 15, historical: true }]
        : []),
      { id: "first_mastery", title: "Primeiro Domínio", desc: "1 assunto em Dominado", icon: "award", current: dominadoCount, target: 1 },
      { id: "specialist", title: "Especialista", desc: "1 assunto em Perito", icon: "star", current: peritoCount, target: 1 },
      { id: "curator", title: "Curador", desc: "1 contestação validada", icon: "shield", current: totalCurator, target: 1 },
      { id: "golden_book", title: "Salvos", desc: "Salvar 10 cards", icon: "bookmark", current: totalSaved, target: 10 }
    ];
    const achievements = rawAchievements.map(item => ({
      ...item,
      clamped: Math.min(item.current, item.target),
      pct: Math.min(100, Math.round((Math.min(item.current, item.target) * 100) / item.target)),
      unlocked: item.current >= item.target
    }));

    const heatmap = buildDailyActivityHeatmap({
      daysMap: meta?.questionsByDay,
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

  const api = Object.freeze({ heatmapIntensity, buildDailyActivityHeatmap, levelFromXp, buildGamificationData });
  if (typeof module === "object" && module.exports) module.exports = api;
  else pg.gamification = api;
})(typeof window !== "undefined" ? window : globalThis);
