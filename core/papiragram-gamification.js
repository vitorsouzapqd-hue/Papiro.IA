(function (root) {
  "use strict";

  const pg = root.Papiragram || {};
  const MAX_LEVEL = 100;
  const MAX_LEVEL_XP = 230000;
  const XP_PHASES = Object.freeze([
    Object.freeze({ index: 1, name: "Turista de Edital", minLevel: 1, maxLevel: 5, xpPerLevel: 150, step: 150, entryXp: 0, tagline: "Abriu o edital por curiosidade e resolveu ficar.", desc: "A cada 150 XP (Níveis 1 a 5)" }),
    Object.freeze({ index: 2, name: "Chutador Técnico", minLevel: 6, maxLevel: 10, xpPerLevel: 350, step: 350, entryXp: 750, tagline: "Ainda elimina no instinto, mas já acerta com estilo.", desc: "A cada 350 XP (Níveis 6 a 10)" }),
    Object.freeze({ index: 3, name: "Grifador de PDF", minLevel: 11, maxLevel: 18, xpPerLevel: 550, step: 550, entryXp: 2500, tagline: "Descobriu que só pintar a página de amarelo não aprova.", desc: "A cada 550 XP (Níveis 11 a 18)" }),
    Object.freeze({ index: 4, name: "Sobrevivente da Lei", minLevel: 19, maxLevel: 26, xpPerLevel: 850, step: 850, entryXp: 6900, tagline: "Lê artigo seco sem chorar e já entende as exceções.", desc: "A cada 850 XP (Níveis 19 a 26)" }),
    Object.freeze({ index: 5, name: "Anti-Pegadinha", minLevel: 27, maxLevel: 35, xpPerLevel: 1200, step: 1200, entryXp: 13700, tagline: "O \"exceto\" e o \"incorreta\" não passam mais batido.", desc: "A cada 1.200 XP (Níveis 27 a 35)" }),
    Object.freeze({ index: 6, name: "Inimigo do Sono", minLevel: 36, maxLevel: 44, xpPerLevel: 1600, step: 1600, entryXp: 24500, tagline: "O café acabou e o ritmo continua intacto.", desc: "A cada 1.600 XP (Níveis 36 a 44)" }),
    Object.freeze({ index: 7, name: "Viciado em Gabarito", minLevel: 45, maxLevel: 53, xpPerLevel: 2050, step: 2050, entryXp: 38900, tagline: "Vê questão nova e já caça o erro da alternativa.", desc: "A cada 2.050 XP (Níveis 45 a 53)" }),
    Object.freeze({ index: 8, name: "Pesadelo da Banca", minLevel: 54, maxLevel: 62, xpPerLevel: 2550, step: 2550, entryXp: 57350, tagline: "O examinador precisa trabalhar dobrado pra te derrubar.", desc: "A cada 2.550 XP (Níveis 54 a 62)" }),
    Object.freeze({ index: 9, name: "Quase Servidor", minLevel: 63, maxLevel: 71, xpPerLevel: 3100, step: 3100, entryXp: 80300, tagline: "Já pode ir escolhendo a caneca da repartição.", desc: "A cada 3.100 XP (Níveis 63 a 71)" }),
    Object.freeze({ index: 10, name: "Cheiro de Posse", minLevel: 72, maxLevel: 80, xpPerLevel: 3700, step: 3700, entryXp: 108200, tagline: "A concorrência olhou seu histórico e pediu recurso.", desc: "A cada 3.700 XP (Níveis 72 a 80)" }),
    Object.freeze({ index: 11, name: "Diário Oficial", minLevel: 81, maxLevel: 90, xpPerLevel: 4350, step: 4350, entryXp: 141500, tagline: "Seu nome já tá esquentando vaga na primeira página.", desc: "A cada 4.350 XP (Níveis 81 a 90)" }),
    Object.freeze({ index: 12, name: "Lenda do Papiro", minLevel: 91, maxLevel: 100, xpPerLevel: 5000, step: 5000, entryXp: 185000, tagline: "Se errar agora, é porque o gabarito oficial veio errado.", desc: "A cada 5.000 XP (Níveis 91 a 100)" })
  ]);

  function levelFromXp(totalXp) {
    if (typeof pg.levelFromXp === "function") return pg.levelFromXp(totalXp);
    const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
    if (xp >= MAX_LEVEL_XP) {
      const topPhase = XP_PHASES[XP_PHASES.length - 1];
      return {
        level: MAX_LEVEL,
        currentXp: topPhase.xpPerLevel,
        nextLevelXp: topPhase.xpPerLevel,
        pct: 100,
        xp,
        phase: topPhase.name,
        phaseIndex: topPhase.index,
        phaseTagline: topPhase.tagline,
        phaseDesc: topPhase.desc,
        floorXp: MAX_LEVEL_XP,
        nextXp: MAX_LEVEL_XP,
        remaining: 0,
        stepXp: topPhase.xpPerLevel,
        isMaxLevel: true,
        maxLevel: MAX_LEVEL,
        phases: XP_PHASES
      };
    }

    let phase = XP_PHASES[0];
    for (let i = XP_PHASES.length - 1; i >= 0; i--) {
      if (xp >= XP_PHASES[i].entryXp) {
        phase = XP_PHASES[i];
        break;
      }
    }

    const offset = Math.floor((xp - phase.entryXp) / phase.xpPerLevel);
    const level = Math.min(MAX_LEVEL - 1, phase.minLevel + offset);
    const floor = phase.entryXp + offset * phase.xpPerLevel;
    const currentXp = xp - floor;
    const nextLevelXp = phase.xpPerLevel;
    const nextXp = floor + nextLevelXp;
    const pct = Math.min(100, Math.max(0, Math.round((currentXp / nextLevelXp) * 100)));
    return {
      level,
      currentXp,
      nextLevelXp,
      pct,
      xp,
      phase: phase.name,
      phaseIndex: phase.index,
      phaseTagline: phase.tagline,
      phaseDesc: phase.desc,
      floorXp: floor,
      nextXp,
      remaining: Math.max(0, nextXp - xp),
      stepXp: nextLevelXp,
      isMaxLevel: false,
      maxLevel: MAX_LEVEL,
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
