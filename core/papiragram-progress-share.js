(function (root) {
  "use strict";

  const pg = root.Papiragram;
  const { createCard, box, glow, textStyle, drawStorySignature } = pg.shareCard.drawing;
  const number = new Intl.NumberFormat("pt-BR");
  const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
  const fullDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "full", timeZone: "UTC" });
  const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
  const month = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
  const dayMs = 86400000;
  const left = 140;
  const right = 940;
  const white = "pg-ach-white";
  const muted = "pg-levelup-silver-muted";
  const blue = "pg-levelup-accent";
  const green = "pg-trail-emerald-ring";
  const lineColor = "pg-share-card-border";
  const trackColor = "pg-levelup-enamel-light";
  const lightPalette = Object.freeze({
    [white]: "ig-text",
    [muted]: "ig-text-muted",
    [lineColor]: "ig-border",
    [trackColor]: "ig-surface",
    [green]: "pg-hm-4",
    "pg-trail-obsidian": "pg-native-divider",
    "pg-levelup-enamel-mid": "pg-native-bg"
  });
  const fill = (value, formatter = number) => value == null ? "Indisponível" : formatter.format(value);
  const pct = value => value == null ? "Indisponível" : fill(value, decimal) + "%";
  const ratio = (hits, total) => hits != null && total > 0 ? Math.round(1000 * hits / total) / 10 : null;
  const days = value => fill(value) + (value === 1 ? " dia" : " dias");
  const pair = (value, total) => total ? fill(value) + " de " + fill(total) : "Indisponível";
  const hitsLabel = hits => hits == null ? "Acertos indisponíveis" : fill(hits) + " acertos";
  const dateOf = key => new Date(key + "T00:00:00Z");
  const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null;

  function dailyData(snapshot, heatmap) {
    const data = new Map();
    for (const row of snapshot?.daily_series || []) {
      const total = count(row.questions_answered);
      const hits = count(row.questions_correct);
      if (total != null) data.set(row.date, { total, hits: hits <= total ? hits : null });
    }
    for (const cell of heatmap?.columns?.flat() || []) {
      if (cell.isFuture || !cell.count) continue;
      if (cell.count > (data.get(cell.key)?.total ?? -1)) data.set(cell.key, { total: cell.count, hits: null });
    }
    return data;
  }

  function dayModel(key, snapshot, heatmap) {
    const data = dailyData(snapshot, heatmap);
    const selected = data.get(key);
    if (!selected?.total) return null;
    const date = dateOf(key);
    const recent = Array.from({ length: 8 }, (_, i) => {
      const date = new Date(dateOf(key).getTime() - (7 - i) * dayMs);
      const day = data.get(date.toISOString().slice(0, 10));
      return { date, total: day?.total ?? null, hits: day?.hits ?? null };
    });
    const previous = recent.slice(0, -1);
    const baseline = previous.every(day => day.hits != null)
      ? ratio(previous.reduce((sum, day) => sum + day.hits, 0), previous.reduce((sum, day) => sum + day.total, 0))
      : null;
    const accuracy = ratio(selected.hits, selected.total);
    return { key, date, recent: recent.slice(1), baseline, accuracy, ...selected };
  }

  function profileModel(profile, snapshot, gamification, collection) {
    const { heatmap, levelInfo, bestStreak, streak, xp } = gamification;
    const daily = dailyData(snapshot, heatmap);
    const cells = heatmap.columns.flat().filter(cell => !cell.isFuture);
    const active = cells.filter(cell => cell.count > 0);
    const covered = active.every(cell => daily.get(cell.key)?.hits != null);
    const recentHits = covered ? active.reduce((sum, cell) => sum + daily.get(cell.key).hits, 0) : null;
    const summary = snapshot?.summary;
    const total = Math.max(profile?.lifetime_questions_count || 0, summary?.total_answered || 0);
    const hits = total === summary?.total_answered ? count(summary.total_correct) : null;
    const plan = snapshot?.edital_overview;
    const mastered = plan?.proficiency_counts;
    const catalog = pg.achievementCatalog;
    const achievements = Array.isArray(collection?.unlocks) && catalog
      ? new Set(collection.unlocks.filter(row => Object.hasOwn(catalog.byId, row.achievement_id)).map(row => row.achievement_id)).size
      : null;
    return {
      heatmap, levelInfo, bestStreak, streak, xp, total: total || (summary || profile?.lifetime_questions_count === 0 ? 0 : null),
      hits, accuracy: ratio(hits, total), date: dateOf(heatmap.todayKey),
      from: dateOf(cells[0].key), active: active.length, recentTotal: heatmap.totalAnswered,
      recentAccuracy: ratio(recentHits, heatmap.totalAnswered),
      achievements, achievementTotal: catalog?.entries.length,
      started: plan?.started_topics, topics: plan?.total_topics,
      mastered: mastered ? (mastered.dominado || 0) + (mastered.perito || 0) : null
    };
  }

  function text(card, value, x, y, size, weight = 650, color = white, max = right - left, align = "left") {
    textStyle(card, size, weight, color);
    card.ctx.textAlign = align;
    card.ctx.fillText(value, x, y, max);
  }

  function rect(card, x, y, w, h, radius, color) {
    if (w > 0 && h > 0) box(card.ctx, x, y, w, h, Math.min(radius, w / 2, h / 2), card.token(color));
  }

  function divider(card, y) {
    rect(card, left, y, right - left, 2, 0, lineColor);
  }

  function drawAvatar(card, identity, x, y, size) {
    const { ctx, token } = card;
    const { image, initials } = identity;
    box(ctx, x, y, size, size, size / 2, token(trackColor));
    const side = image && Math.min(image.naturalWidth, image.naturalHeight);
    if (side) {
      ctx.save();
      pg.share.drawRoundedRect(ctx, x, y, size, size, size / 2);
      ctx.clip();
      ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, x, y, size, size);
      ctx.restore();
    } else {
      text(card, initials || "", x + size / 2, y + size / 2, size * .38, 750, muted, size - 9, "center");
    }
  }

  function start(title, caption, accent, scope, identity) {
    const card = createCard(scope);
    const light = scope?.dataset.theme === "light";
    if (light) {
      const token = card.token;
      card.token = name => token(lightPalette[name] || name);
    }
    card.ctx.fillStyle = card.token("pg-trail-obsidian");
    card.ctx.fillRect(0, 0, 1080, 1920);
    glow(card.ctx, 540, 482, 740, card.token(accent), light ? .08 : .17);
    const top = identity ? 120 : 186;
    box(card.ctx, 84, top, 912, 1600 - top, 52, card.token("pg-levelup-enamel-mid"), card.token(lineColor));
    if (identity) {
      drawAvatar(card, identity, left, 151, 72);
      text(card, identity.name, left + 94, 187, 38, 730, white, right - left - 94);
    }
    text(card, title, left, 275, 52, 800);
    text(card, caption, left, 339, 31, 500, muted);
    drawStorySignature(card);
    return card;
  }

  function metrics(card, items, y) {
    const col = (right - left) / items.length;
    items.forEach(([label, value], i) => {
      const x = left + i * col;
      text(card, value, x, y, 47, 780, white, col - 18);
      text(card, label, x, y + 49, 29, 550, muted, col - 18);
    });
  }

  function dayVolume(model, scope) {
    const card = start("Meu dia de estudos", fullDate.format(model.date), blue, scope, model.identity);
    text(card, fill(model.total), left, 524, 202, 850);
    text(card, "questões respondidas", left, 678, 50, 660);
    divider(card, 755);
    metrics(card, [["Acertos", fill(model.hits)], ["Erros", fill(model.hits == null ? null : model.total - model.hits)], ["Taxa de acerto", pct(model.accuracy)]], 831);
    divider(card, 925);
    text(card, "Questões por dia", left, 1012, 37, 750);
    const peak = Math.max(...model.recent.map(day => day.total || 0), 1);
    model.recent.forEach((day, i) => {
      const x = left + 56 + i * 114;
      const bottom = 1401;
      const h = day.total ? Math.max(6, 256 * day.total / peak) : 0;
      rect(card, x - 35, bottom - 256, 70, 256, 13, trackColor);
      rect(card, x - 35, bottom - h, 70, h, 13, i === 6 ? blue : "pg-levelup-laurel-dark");
      text(card, day.total == null ? "·" : fill(day.total), x, bottom - h - 26, 32, i === 6 ? 800 : 600, white, 92, "center");
      text(card, shortDate.format(day.date), x, 1449, 27, 550, muted, 105, "center");
    });
    if (model.recent.some(day => day.total == null)) text(card, "· Sem registro", left, 1527, 27, 500, muted);
    return card.canvas;
  }

  function accuracyTrend(card, recent) {
    const { ctx, token } = card;
    const results = recent.map(day => ratio(day.hits, day.total));
    const min = Math.min(60, Math.floor(Math.min(...results.filter(value => value != null)) / 20) * 20);
    const top = 1155;
    const bottom = 1395;
    const xAt = i => 268 + i * 101;
    const yAt = value => bottom - (bottom - top) * (value - min) / (100 - min);
    const ink = token("pg-hm-4");
    const tint = ctx.createLinearGradient(0, top, 0, bottom);
    tint.addColorStop(0, ink);
    tint.addColorStop(1, "transparent");

    [100, (100 + min) / 2, min].forEach(value => {
      rect(card, 235, yAt(value), 702, 2, 0, lineColor);
      text(card, pct(value), left, yAt(value), 25, 550, muted, 79);
    });

    function drawRun(points) {
      if (points.length < 2) return;
      const first = points[0];
      const last = points.at(-1);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < points.length; i++) {
        const previous = points[i - 1];
        const next = points[i];
        const third = (next.x - previous.x) / 3;
        ctx.bezierCurveTo(previous.x + third, previous.y, next.x - third, next.y, next.x, next.y);
      }
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.lineTo(last.x, bottom);
      ctx.lineTo(first.x, bottom);
      ctx.closePath();
      ctx.globalAlpha = .34;
      ctx.fillStyle = tint;
      ctx.fill();
      ctx.restore();
    }

    const points = results.map((value, i) => value == null ? null : { x: xAt(i), y: yAt(value) });
    let run = [];
    for (const point of points) {
      if (point) run.push(point);
      else {
        drawRun(run);
        run = [];
      }
    }
    drawRun(run);
    points.forEach((point, i) => {
      const x = xAt(i);
      const selected = i === points.length - 1;
      if (point) {
        const radius = selected ? 9 : 5;
        rect(card, x - radius, point.y - radius, radius * 2, radius * 2, radius, "pg-hm-4");
        if (selected) text(card, pct(results[i]), x, point.y - 38, 34, 800, white, 110, "center");
      } else {
        text(card, "·", x, bottom - 19, 28, 600, muted, 60, "center");
      }
      text(card, shortDate.format(recent[i].date), x, 1445, 25, selected ? 750 : 550, selected ? white : muted, 95, "center");
    });
    if (results.includes(null)) text(card, "· Sem taxa", right, 1510, 27, 550, muted, 220, "right");
  }

  function dayAccuracy(model, scope) {
    const card = start("Meu desempenho no dia", fullDate.format(model.date), green, scope, model.identity);
    text(card, pct(model.accuracy), left, 534, 169, 850, white, 486);
    text(card, "de acerto no dia", left, 653, 45, 650);
    if (model.baseline != null) {
      const diff = Math.round((model.accuracy - model.baseline) * 10) / 10;
      rect(card, 643, 486, 2, 150, 0, lineColor);
      text(card, (diff > 0 ? "+" : "") + fill(diff, decimal) + " p.p.", 666, 532, 60, 760, white, 268);
      text(card, "vs. 7 dias anteriores", 666, 605, 27, 550, muted, 268);
    }
    divider(card, 728);
    text(card, fill(model.total) + " questões respondidas", left, 797, 38, 750);
    rect(card, left, 857, 800, 22, 11, trackColor);
    rect(card, left, 857, 800 * model.hits / model.total, 22, 11, green);
    text(card, fill(model.hits) + " acertos", left, 920, 33, 650);
    text(card, fill(model.total - model.hits) + " erros", right, 920, 33, 650, muted, 300, "right");
    divider(card, 986);
    text(card, "Taxa de acerto por dia", left, 1063, 37, 750);
    accuracyTrend(card, model.recent);
    if (model.baseline != null) text(card, pct(model.baseline) + " nos 7 dias anteriores", left, 1510, 28, 550, muted);
    return card.canvas;
  }

  function collectionLabel(model) {
    return model.achievements == null ? "Indisponível" : pair(model.achievements, model.achievementTotal);
  }

  function periodLabel(model) {
    return shortDate.format(model.from) + " a " + shortDate.format(model.date);
  }

  function profileCalendar(model, scope) {
    const card = start("Meu perfil de estudos", "Últimas 12 semanas · " + periodLabel(model) + "/" + model.date.getUTCFullYear(), green, scope, model.identity);
    metrics(card, [["Dias de estudo", fill(model.active)], ["Questões", fill(model.recentTotal)], ["Taxa de acerto", pct(model.recentAccuracy)]], 453);
    const { ctx } = card;
    const pitch = 60;
    const yStart = 597;
    const xStart = 217;
    const swatch = (x, y, size, level) => {
      rect(card, x, y, size, size, 7, trackColor);
      if (level > 0) {
        ctx.save();
        ctx.globalAlpha = [0, .22, .39, .56, .77, 1][level] ?? 1;
        rect(card, x, y, size, size, 7, green);
        ctx.restore();
      }
    };
    model.heatmap.monthLabels.forEach(({ label, weekIndex }) =>
      text(card, label, xStart + weekIndex * pitch, 563, 26, 650, muted, pitch));
    const lastMonth = month.format(model.date).replace(".", "");
    if (model.heatmap.monthLabels.at(-1)?.label !== lastMonth) {
      text(card, lastMonth, xStart + (model.heatmap.columns.length - 1) * pitch, 563, 26, 650, muted, pitch);
    }
    ["Seg", "", "Qua", "", "Sex", "", "Dom"].forEach((label, i) => {
      if (label) text(card, label, left, yStart + 20 + i * 42, 24, 550, muted, 71);
    });
    model.heatmap.columns.forEach((week, i) => week.forEach((day, j) => {
      if (!day.isFuture) swatch(xStart + i * pitch, yStart + j * 42, 36, day.level);
    }));
    text(card, "0", left, 930, 25, 550, muted, 52);
    for (let i = 0; i <= 5; i++) swatch(left + 30 + i * 28, 918, 22, i);
    text(card, "60+ questões por dia", left + 207, 930, 25, 550, muted);
    divider(card, 980);
    text(card, "Acumulado da conta", left, 1026, 35, 740);
    const rows = [
      ["Prática", model.total == null ? "Questões indisponíveis" : fill(model.total) + " questões · " + hitsLabel(model.hits),
        model.accuracy == null ? "" : pct(model.accuracy) + " de acerto"],
      ["Ofensiva", days(model.streak) + " agora · " + days(model.bestStreak) + " de recorde"],
      ["Progressão", "Nível " + fill(model.levelInfo.level) + " · " + fill(model.xp) + " XP", fill(model.levelInfo.remaining) + " XP para subir"],
      ["Conquistas", collectionLabel(model)],
      ["Edital", pair(model.started, model.topics) + (model.topics ? " tópicos estudados" : ""), model.mastered == null ? "" : fill(model.mastered) + " em Dominado ou Perito"]
    ];
    rows.forEach(([label, value, sub], i) => {
      const y = 1099 + i * 97;
      text(card, label, left, y, 30, 640, muted, 236);
      text(card, value, right, y, 30, 700, white, 556, "right");
      if (sub) text(card, sub, right, y + 35, 25, 500, muted, 556, "right");
      if (i < rows.length - 1) divider(card, y + 59);
    });
    return card.canvas;
  }

  function profilePanel(model, scope) {
    const card = start("Meu perfil de estudos", "Atualizado em " + shortDate.format(model.date) + "/" + model.date.getUTCFullYear(), blue, scope, model.identity);
    text(card, "Nível " + fill(model.levelInfo.level), left, 502, 136, 830);
    text(card, fill(model.xp) + " XP acumulados", left, 622, 45, 650);
    rect(card, left, 690, 800, 17, 9, trackColor);
    rect(card, left, 690, 800 * (model.levelInfo.pct || 0) / 100, 17, 9, blue);
    text(card, fill(model.levelInfo.remaining) + " XP para o nível " + fill(model.levelInfo.level + 1), left, 755, 32, 550, muted);
    divider(card, 811);
    const items = [
      ["Prática acumulada", model.total == null ? "Indisponível" : fill(model.total) + " questões", hitsLabel(model.hits) + (model.accuracy == null ? "" : " · " + pct(model.accuracy))],
      ["Ofensiva atual", days(model.streak), "Recorde de " + days(model.bestStreak)],
      ["Conquistas", collectionLabel(model), ""],
      ["Tópicos estudados", pair(model.started, model.topics), model.mastered == null ? "" : fill(model.mastered) + " em Dominado ou Perito"]
    ];
    items.forEach(([label, value, detail], i) => {
      const y = 870 + i * 103;
      text(card, label, left, y, 32, 620, muted, 340);
      text(card, value, right, y, 37, 760, white, 426, "right");
      if (detail) text(card, detail, right, y + 43, 29, 530, muted, 426, "right");
    });
    divider(card, 1296);
    text(card, "Últimas 12 semanas · " + periodLabel(model), left, 1356, 33, 750);
    metrics(card, [["Dias de estudo", fill(model.active)], ["Questões", fill(model.recentTotal)], ["Taxa de acerto", pct(model.recentAccuracy)]], 1446);
    return card.canvas;
  }

  function dayDisciplines(model, rows, scope) {
    const card = start("Minhas matérias do dia", fullDate.format(model.date), blue, scope, model.identity);
    const total = rows.reduce((sum, row) => sum + row.total, 0);
    text(card, fill(total), left, 505, 155, 850);
    const subjects = fill(rows.length) + (rows.length === 1 ? " matéria" : " matérias");
    const questions = total === 1 ? "questão" : "questões";
    const coverage = total === model.total ? "" : (total === 1 ? " identificada" : " identificadas");
    text(card, questions + coverage + " em " + subjects, left, 619, 45, 660);
    divider(card, 696);
    const columns = rows.length <= 7 ? 1 : 2;
    const step = Math.min(155, 810 / Math.ceil(rows.length / columns));
    const width = columns === 1 ? 800 : 383;
    rows.forEach((row, i) => {
      const x = left + (i % columns) * (width + 34);
      const y = 760 + Math.floor(i / columns) * step;
      const size = Math.min(70, step * .64);
      const face = x + size + 19;
      const detailWidth = width - size - 19;
      const type = Math.min(36, step * .38);
      drawAvatar(card, row, x, y - size * .34, size);
      text(card, row.name, face, y, type, 750, white, detailWidth - 65);
      text(card, fill(row.total), x + width, y, type, 800, white, 62, "right");
      if (row.handle) text(card, row.handle, face, y + type * .89, type * .74, 550, muted, detailWidth);
      const barY = y + Math.min(step * .62, 65);
      rect(card, face, barY, detailWidth, 8, 4, trackColor);
      rect(card, face, barY, detailWidth * row.total / rows[0].total, 8, 4, blue);
    });
    return card.canvas;
  }

  async function loadDayDisciplines(model) {
    const api = root.mhPapiragramApi;
    const rows = (await api.getDailyDisciplines(model.key))
      .filter(row => count(row.total) > 0).sort((a, b) => b.total - a.total);
    const ui = pg.uiKit;
    return Promise.all(rows.map(async row => {
      const local = ui?.disciplineAvatar?.(row.slug || row.name);
      const source = root.mhPapiragramUi.httpsUrl(row.avatar_url) ||
        (local ? new URL(local.path, root.document.baseURI).href : null);
      const image = await pg.share.loadImageSafe(source);
      const initials = ui?.disciplineInitials?.(row.name) || row.name.slice(0, 2).toUpperCase();
      return { ...row, initials, image };
    }));
  }

  async function loadStoryIdentity(profile) {
    const identity = await pg.shell?.getShareIdentity?.(profile);
    if (!identity) return null;
    const image = await pg.share.loadImageSafe(identity.photo);
    if (profile.user_id !== root.mhSync?.getSessionUserId?.()) throw new Error("Sessão alterada");
    return { name: identity.name, initials: identity.initials, image };
  }

  function openDay({ key, snapshot, heatmap, profile }, trigger) {
    const model = dayModel(key, snapshot, heatmap);
    const date = model && fullDate.format(model.date);
    const text = "Meu dia de estudos no Papiragram.";
    let disciplines;
    pg.shareCard.openStoryPreview("Compartilhar este dia", trigger, async () => {
      if (!model) return [];
      model.identity = await loadStoryIdentity(profile);
      const author = model.identity ? model.identity.name + ". " : "";
      return [
        { label: "Questões", render: scope => dayVolume(model, scope), filename: "papiragram-questoes-" + key + ".png", text,
          alt: author + date + ". " + fill(model.total) + " questões respondidas. " + hitsLabel(model.hits) + ". Papiragram." },
        { label: "Acertos", render: model.accuracy == null ? null : scope => dayAccuracy(model, scope),
          reason: "Os dados de acerto deste dia ainda não estão disponíveis.",
          filename: "papiragram-acertos-" + key + ".png", text,
          alt: author + date + ". " + pct(model.accuracy) + " de acerto em " + fill(model.total) + " questões. Papiragram." },
        { label: "Matérias", render: async scope => {
          disciplines ||= loadDayDisciplines(model).catch(error => { disciplines = null; throw error; });
          const rows = await disciplines;
          return rows.length ? dayDisciplines(model, rows, scope) : null;
        }, filename: "papiragram-materias-" + key + ".png", text,
          alt: author + date + ". Questões respondidas por matéria. Papiragram." }
      ];
    });
  }

  function openProfile({ profile, meta, streak, snapshot: viewSnapshot }, trigger) {
    pg.shareCard.openStoryPreview("Compartilhar perfil", trigger, async () => {
      const userId = profile?.user_id;
      const client = pg.achievementClient;
      const [snapshot, collection, identity] = await Promise.all([
        viewSnapshot || pg.analytics.getSnapshot() || pg.analytics.load().catch(() => null),
        client?.cached(userId) || client?.load(userId).catch(() => null),
        loadStoryIdentity(profile)
      ]);
      if (userId !== root.mhSync?.getSessionUserId?.()) throw new Error("Sessão alterada");
      const gamification = pg.analytics.buildGamificationData({ profile, snapshot, meta, streak });
      const model = profileModel(profile, snapshot, gamification, collection);
      model.identity = identity;
      const text = "Meu perfil de estudos no Papiragram.";
      const alt = (identity ? identity.name + ". " : "") + "Nível " + fill(model.levelInfo.level) + ", " + fill(model.xp) + " XP, " +
        fill(model.active) + " dias de estudo nas últimas 12 semanas. Papiragram.";
      return [
        { label: "Calendário", render: scope => profileCalendar(model, scope), filename: "papiragram-perfil-calendario.png", text, alt: "Heatmap de 12 semanas. " + alt },
        { label: "Painel", render: scope => profilePanel(model, scope), filename: "papiragram-perfil-painel.png", text, alt }
      ];
    });
  }

  pg.progressStories = Object.freeze({ dayModel, profileModel, dayVolume, dayAccuracy, dayDisciplines, profileCalendar, profilePanel, openDay, openProfile });
})(window);
