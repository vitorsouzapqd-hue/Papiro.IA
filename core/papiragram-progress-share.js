(function (root) {
  "use strict";

  const pg = root.Papiragram;
  const { createCard, box, glow, textStyle, drawWordmark } = pg.shareCard.drawing;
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

  function start(title, caption, accent) {
    const card = createCard();
    card.ctx.fillStyle = card.token("pg-trail-obsidian");
    card.ctx.fillRect(0, 0, 1080, 1920);
    glow(card.ctx, 540, 482, 740, card.token(accent), .17);
    box(card.ctx, 84, 186, 912, 1414, 52, card.token("pg-levelup-enamel-mid"), card.token(lineColor));
    text(card, title, left, 275, 52, 800);
    text(card, caption, left, 339, 31, 500, muted);
    drawWordmark(card);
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

  function dayVolume(model) {
    const card = start("Meu dia de estudos", fullDate.format(model.date), blue);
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

  function dayAccuracy(model) {
    const card = start("Meu desempenho no dia", fullDate.format(model.date), green);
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

  function profileCalendar(model) {
    const card = start("Meu perfil de estudos", "Últimas 12 semanas · " + periodLabel(model) + "/" + model.date.getUTCFullYear(), green);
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

  function profilePanel(model) {
    const card = start("Meu perfil de estudos", "Atualizado em " + shortDate.format(model.date) + "/" + model.date.getUTCFullYear(), blue);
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

  function openPreview(title, trigger, getModels) {
    const { element: el, button, dialog } = root.mhPapiragramUi;
    const { root: sheet, close } = dialog("pg-sheet pg-gam-sheet pg-progress-share-sheet", title);
    const header = el("header", null, "pg-native-header pg-gam-native-head");
    const handle = el("div", null, "pg-sheet-handle");
    handle.setAttribute("aria-hidden", "true");
    close.className = "pg-circle-btn pg-gam-close";
    close.setAttribute("aria-label", "Fechar");
    const closeIcon = pg.uiKit?.ICONS?.close?.();
    if (closeIcon) close.replaceChildren(closeIcon);
    else close.textContent = "×";
    header.append(el("span"), el("h2", title, "pg-native-header-title"), close);
    const status = el("p", "Preparando prévia…", "pg-progress-share-message");
    status.setAttribute("role", "status");
    sheet.append(handle, header, status);
    sheet.addEventListener("close", () => {
      if (trigger?.isConnected && !trigger.disabled) trigger.focus();
    }, { once: true });
    sheet.showModal();
    close.focus();

    Promise.all([Promise.resolve().then(getModels), pg.share.ensureBrandFontLoaded()]).then(([models]) => {
      if (!sheet.open) return;
      if (!models.length) {
        status.textContent = "Nenhuma questão registrada nesta data.";
        return;
      }
      const tabs = el("div", null, "pg-gam-tabs");
      tabs.setAttribute("role", "tablist");
      tabs.setAttribute("aria-label", "Modelos de compartilhamento");
      const stage = el("div", null, "pg-progress-share-stage");
      stage.id = "pg-progress-share-stage";
      stage.setAttribute("role", "tabpanel");
      const footer = el("div", null, "pg-progress-share-footer");
      const notes = models.find(item => !item.render)?.reason || "";
      status.textContent = notes;
      status.hidden = !notes;
      const previews = new Map();
      let selected = -1;
      let touch;

      const buttons = models.map((model, i) => {
        const tab = button(model.label, () => select(i));
        tab.className = "pg-gam-tab";
        tab.id = "pg-progress-share-tab-" + i;
        tab.disabled = !model.render;
        tab.setAttribute("role", "tab");
        tab.setAttribute("aria-controls", stage.id);
        tabs.append(tab);
        return tab;
      });

      function select(index, focus = false) {
        const model = models[index];
        if (!model?.render || selected === index) return;
        let preview = previews.get(index);
        if (!preview) {
          const canvas = model.render();
          canvas.setAttribute("role", "img");
          canvas.setAttribute("aria-label", model.alt);
          preview = { canvas, png: pg.share.canvasToBlob(canvas).catch(() => null) };
          previews.set(index, preview);
        }
        selected = index;
        buttons.forEach((tab, i) => {
          tab.classList.toggle("is-active", i === index);
          tab.setAttribute("aria-selected", String(i === index));
          tab.tabIndex = i === index ? 0 : -1;
        });
        stage.setAttribute("aria-labelledby", buttons[index].id);
        stage.replaceChildren(preview.canvas);
        sheet.querySelector(".pg-share-card-status")?.remove();
        const share = pg.shareCard.createShareButton(async () => (await preview.png) || pg.share.canvasToBlob(preview.canvas), {
          filename: model.filename, title, text: model.text, label: "Compartilhar este card",
          icon: pg.uiKit?.ICONS?.stories?.()
        });
        share.classList.add("pg-nf-apply");
        footer.replaceChildren(share);
        if (focus) buttons[index].focus();
      }

      tabs.addEventListener("keydown", event => {
        const target = { ArrowLeft: 0, Home: 0, ArrowRight: 1, End: 1 }[event.key];
        if (target == null) return;
        event.preventDefault();
        select(target, true);
      });
      stage.addEventListener("touchstart", event => {
        const point = event.touches[0];
        touch = event.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null;
      }, { passive: true });
      stage.addEventListener("touchcancel", () => { touch = null; }, { passive: true });
      stage.addEventListener("touchend", event => {
        if (!touch) return;
        const point = event.changedTouches[0];
        const dx = point.clientX - touch.x;
        const dy = point.clientY - touch.y;
        touch = null;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) select(selected + (dx < 0 ? 1 : -1));
      }, { passive: true });
      header.after(tabs);
      sheet.append(stage, footer);
      select(0);
    }).catch(() => {
      if (!sheet.open) return;
      status.hidden = false;
      status.textContent = "Não deu para preparar a prévia. Feche e tente de novo.";
    });
  }

  function openDay({ key, snapshot, heatmap }, trigger) {
    const model = dayModel(key, snapshot, heatmap);
    const date = model && fullDate.format(model.date);
    const text = "Meu dia de estudos no Papiragram.";
    openPreview("Compartilhar este dia", trigger, () => model ? [
      { label: "Questões", render: () => dayVolume(model), filename: "papiragram-questoes-" + key + ".png", text,
        alt: date + ". " + fill(model.total) + " questões respondidas. " + hitsLabel(model.hits) + ". Papiragram." },
      { label: "Acertos", render: model.accuracy == null ? null : () => dayAccuracy(model),
        reason: "Os dados de acerto deste dia ainda não estão disponíveis.",
        filename: "papiragram-acertos-" + key + ".png", text,
        alt: date + ". " + pct(model.accuracy) + " de acerto em " + fill(model.total) + " questões. Papiragram." }
    ] : []);
  }

  function openProfile({ profile, meta, streak }, trigger) {
    openPreview("Compartilhar perfil", trigger, async () => {
      const userId = profile?.user_id;
      const snapshot = pg.analytics.getSnapshot() || await pg.analytics.load().catch(() => null);
      const client = pg.achievementClient;
      const collection = client?.cached(userId) || await client?.load(userId).catch(() => null);
      if (userId !== root.mhSync?.getSessionUserId?.()) throw new Error("Sessão alterada");
      const gamification = pg.analytics.buildGamificationData({ profile, snapshot, meta, streak });
      const model = profileModel(profile, snapshot, gamification, collection);
      const text = "Meu perfil de estudos no Papiragram.";
      const alt = "Nível " + fill(model.levelInfo.level) + ", " + fill(model.xp) + " XP, " +
        fill(model.active) + " dias de estudo nas últimas 12 semanas. Papiragram.";
      return [
        { label: "Calendário", render: () => profileCalendar(model), filename: "papiragram-perfil-calendario.png", text, alt: "Heatmap de 12 semanas. " + alt },
        { label: "Painel", render: () => profilePanel(model), filename: "papiragram-perfil-painel.png", text, alt }
      ];
    });
  }

  pg.progressStories = Object.freeze({ dayModel, profileModel, dayVolume, dayAccuracy, profileCalendar, profilePanel, openDay, openProfile });
})(window);
