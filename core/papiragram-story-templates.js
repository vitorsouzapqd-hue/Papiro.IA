(function (root) {
  "use strict";

  const numeric = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;
  const number = value => numeric(value).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  const percent = value => number(Math.min(100, numeric(value))) + "%";
  const days = value => number(value) + (numeric(value) === 1 ? " dia" : " dias");
  const stat = (label, value) => ({ label, value });

  function time(ms) {
    const seconds = Math.floor(numeric(ms) / 1000);
    return Math.floor(seconds / 60) + " min " + (seconds % 60) + " s";
  }

  function model({ badgeLabel, title, hero, heroLabel, metrics, note = "", level = null }) {
    return {
      type: "achievement",
      badgeLabel,
      title,
      hero,
      heroLabel,
      metrics,
      level,
      body: note,
      options: [],
      bullets: [],
      callout: "",
      kicker: "",
      imageUrl: "",
      ctaText: "Abrir o feed"
    };
  }

  function extractExam(report, summary = {}) {
    const criterion = report?.scoring_rule || report?.criterion;
    const score = report?.score_net ?? report?.score_raw ?? report?.correct;
    const pct = report?.utilization_pct ?? (score != null && report?.total > 0 ? 100 * score / report.total : null);
    const average = report?.avg_ms ?? (report?.elapsed_ms != null && report?.total > 0 ? report.elapsed_ms / report.total : null);
    return model({
      badgeLabel: "Resultado de simulado",
      title: report?.template_title || summary.template_title || "Simulado Personalizado",
      hero: pct == null ? "" : percent(pct),
      heroLabel: score == null || report?.total == null ? ""
        : (criterion === "cebraspe" ? "Nota líquida" : "Nota final") + " · " + number(score) + "/" + number(report.total),
      metrics: [
        ["Acertos", report?.correct, number],
        ["Erros", report?.incorrect, number],
        ["Em branco", report?.blank, number],
        ["Média por questão", average, time],
        ["Ofensiva atual", summary.current_streak ?? summary.streak_count, days]
      ].filter(([, value]) => value != null).map(([label, value, format]) => stat(label, format(value)))
    });
  }

  function extractTopic(topic, discipline, summary = {}) {
    const level = topic?.proficiency_level;
    if (level !== "dominado" && level !== "perito") return null;
    return {
      ...model({
        badgeLabel: "Conquista de proficiência",
        title: topic?.title || "Meu tópico",
        note: discipline || "",
        level,
        hero: level === "perito" ? "Perito" : "Dominado",
        heroLabel: percent(topic?.recent_accuracy_pct) + " de precisão recente",
        metrics: [
          stat("Ofensiva atual", days(summary.current_streak ?? summary.streak_count)),
          stat("Nível geral", number(summary.level || 1))
        ]
      }),
      discipline
    };
  }

  function extractWeekly(snapshot) {
    const series = (Array.isArray(snapshot?.daily_series) ? snapshot.daily_series : []).slice(-7);
    const resolved = series.reduce((sum, row) => sum + numeric(row.questions_answered), 0);
    const correct = series.reduce((sum, row) => sum + numeric(row.questions_correct), 0);
    const counts = snapshot?.edital_overview?.proficiency_counts;
    return model({
      badgeLabel: "Resumo semanal",
      title: snapshot?.edital_overview?.template_title || "Minha evolução",
      hero: percent(resolved ? 100 * correct / resolved : 0),
      heroLabel: "Precisão líquida nos últimos 7 dias",
      metrics: [
        stat("Questões resolvidas", number(resolved)),
        stat("Ofensiva atual", days(snapshot?.summary?.current_streak)),
        stat("Tópicos dominados", number(counts?.dominado)),
        stat("Tópicos em nível Perito", number(counts?.perito))
      ]
    });
  }

  function iconUrl(level) {
    if (!level) return "";
    const badge = root.Papiragram.charts.renderProficiencyBadge(level, { size: 56 });
    const icon = badge.firstElementChild;
    const colors = root.getComputedStyle(root.document.documentElement);
    const accent = "--pg-stage-" + badge.dataset.level + "-fg";
    icon.setAttribute("color", colors.getPropertyValue(accent).trim());
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(icon));
  }

  function renderExamStoryCard(report, summary = {}, scope = root.document.documentElement, identity = null) {
    const pg = root.Papiragram;
    const drawing = pg?.shareCard?.drawing;
    if (!drawing) return null;
    const { createCard, box, glow, textStyle, drawStorySignature } = drawing;
    const card = createCard(scope);
    const light = scope?.dataset?.theme === "light";
    if (light) {
      const palette = {
        "pg-ach-white": "ig-text",
        "pg-levelup-silver-muted": "ig-text-muted",
        "pg-share-card-border": "ig-border",
        "pg-levelup-enamel-light": "ig-surface",
        "pg-trail-emerald-ring": "pg-hm-4",
        "pg-trail-obsidian": "pg-native-divider",
        "pg-levelup-enamel-mid": "pg-native-bg"
      };
      const orig = card.token;
      card.token = name => orig(palette[name] || name);
    }

    const white = "pg-ach-white";
    const muted = "pg-levelup-silver-muted";
    const blue = "pg-levelup-accent";
    const green = "pg-trail-emerald-ring";
    const lineColor = "pg-share-card-border";
    const trackColor = "pg-levelup-enamel-light";
    const left = 140;
    const right = 940;
    const criterion = report?.scoring_rule || report?.criterion || "standard";
    const score = report?.score_net ?? report?.score_raw ?? report?.correct;
    const average = report?.avg_ms ?? (report?.elapsed_ms != null && report?.total > 0 ? report.elapsed_ms / report.total : null);
    const pctVal = Math.min(100, numeric(report?.utilization_pct ?? (report?.total > 0 ? 100 * score / report.total : null)));
    const accent = pctVal >= 70 ? green : blue;

    card.ctx.fillStyle = card.token("pg-trail-obsidian");
    card.ctx.fillRect(0, 0, 1080, 1920);
    glow(card.ctx, 540, 482, 740, card.token(accent), light ? 0.08 : 0.17);

    const top = identity ? 120 : 186;
    box(card.ctx, 84, top, 912, 1600 - top, 52, card.token("pg-levelup-enamel-mid"), card.token(lineColor));

    if (identity) {
      const { ctx, token } = card;
      box(ctx, left, 151, 72, 72, 36, token(trackColor));
      const side = identity.image && Math.min(identity.image.naturalWidth, identity.image.naturalHeight);
      if (side) {
        ctx.save();
        pg.share.drawRoundedRect(ctx, left, 151, 72, 72, 36);
        ctx.clip();
        ctx.drawImage(identity.image, (identity.image.naturalWidth - side) / 2, (identity.image.naturalHeight - side) / 2, side, side, left, 151, 72, 72);
        ctx.restore();
      } else {
        textStyle(card, 27, 750, muted);
        ctx.fillText(identity.initials || "PG", left + 36, 187, 62);
      }
      textStyle(card, 38, 730, white);
      ctx.textAlign = "left";
      ctx.fillText(identity.name || "Concurseiro", left + 94, 187, right - left - 94);
    }

    const title = "Resultado do simulado";
    const subtitle = report?.template_title || summary?.template_title || "Simulado personalizado";
    card.ctx.textAlign = "left";
    textStyle(card, 50, 800, white);
    card.ctx.fillText(title, left, 275, right - left);
    textStyle(card, 30, 500, muted);
    card.ctx.fillText(report?.title || subtitle, left, 336, right - left);

    textStyle(card, 168, 850, white);
    card.ctx.fillText(percent(pctVal), left, 525, right - left);
    textStyle(card, 42, 650, muted);
    card.ctx.fillText(
      (criterion === "cebraspe" ? "Nota líquida: " : "Nota final: ") +
      number(score) + " de " + number(report?.total),
      left, 646, right - left
    );

    box(card.ctx, left, 720, 800, 22, 11, card.token(trackColor));
    if (pctVal > 0) {
      box(card.ctx, left, 720, Math.max(22, Math.round(800 * pctVal / 100)), 22, 11, card.token(accent));
    }

    box(card.ctx, left, 804, right - left, 2, 0, card.token(lineColor));

    const cols = [
      ["Acertos", report?.correct],
      ["Erros", report?.incorrect],
      ["Em branco", report?.blank]
    ].filter(([, value]) => value != null);
    const colW = (right - left) / Math.max(1, cols.length);
    cols.forEach(([lbl, val], i) => {
      const x = left + i * colW;
      textStyle(card, 50, 800, white);
      card.ctx.fillText(number(val), x, 886, colW - 20);
      textStyle(card, 28, 550, muted);
      card.ctx.fillText(lbl, x, 938, colW - 20);
    });

    box(card.ctx, left, 1008, right - left, 2, 0, card.token(lineColor));

    const rows = [
      ...(report?.elapsed_ms != null ? [["Tempo total", time(report.elapsed_ms)]] : []),
      ...(average != null ? [["Média por questão", time(average)]] : []),
      report?.comparison?.creator_score_net != null
        ? ["Comparação", (report.comparison.creator_name || "Criador") + ": " + number(report.comparison.creator_score_net) + "/" + number(report?.total)]
        : ["Critério", criterion === "cebraspe" ? "CEBRASPE (1 errada anula 1 certa)" : "Padrão (1 ponto por acerto)"]
    ];
    rows.forEach(([lbl, val], i) => {
      const y = 1094 + i * 112;
      card.ctx.textAlign = "left";
      textStyle(card, 30, 620, muted);
      card.ctx.fillText(lbl, left, y, 310);
      card.ctx.textAlign = "right";
      textStyle(card, 34, 740, white);
      card.ctx.fillText(val, right, y, 470);
      if (i < rows.length - 1) box(card.ctx, left, y + 54, right - left, 2, 0, card.token(lineColor));
    });

    card.ctx.textAlign = "center";
    drawStorySignature(card);
    return card.canvas;
  }

  async function openExamPreview(report, summary = {}, trigger = null, showStatus = null) {
    const pg = root.Papiragram;
    if (pg?.shareCard?.openStoryPreview) {
      const dateTag = new Date(report?.finished_at || Date.now()).toISOString().slice(0, 10);
      pg.shareCard.openStoryPreview("Compartilhar resultado", trigger, async () => {
        let identity = null;
        try {
          if (pg.shell?.getShareIdentity && summary?.user_id) {
            const rawId = await pg.shell.getShareIdentity(summary);
            if (rawId) {
              const image = await pg.share.loadImageSafe(rawId.photo);
              identity = { name: rawId.name, initials: rawId.initials, image };
            }
          }
        } catch (_) {}
        const criterion = report?.scoring_rule || report?.criterion;
        const scoreTxt = (criterion === "cebraspe" ? "Nota líquida " : "Nota ") +
          number(report?.score_net ?? report?.score_raw) + "/" + number(report?.total);
        return [{
          label: "Resultado",
          render: scope => renderExamStoryCard(report, summary, scope, identity),
          filename: "papiragram-simulado-" + dateTag + ".png",
          text: "Resultado do meu simulado no Papiragram: " + percent(report?.utilization_pct) + " (" + scoreTxt + ").",
          alt: "Resultado do simulado no Papiragram. " + percent(report?.utilization_pct) + ", " + scoreTxt + "."
        }];
      });
      return;
    }
    return share(extractExam(report, summary), showStatus);
  }

  function unbeatenStoryPhrase(streak) {
    const s = numeric(streak);
    if (s === 0) return "Caiu na primeira. Teste de humildade concluído.";
    if (s <= 4) return "Esquentou, mas a banca não perdoou.";
    if (s <= 9) return "Ritmo forte. Quase entrou no seleto grupo.";
    return "Atropelou o edital sem olhar para trás.";
  }

  function renderUnbeatenStoryCard(data = {}, summary = {}, scope = root.document.documentElement, identity = null) {
    const pg = root.Papiragram;
    const drawing = pg?.shareCard?.drawing;
    if (!drawing) return null;
    const { createCard, box, glow, textStyle, textBlock, pill, drawStorySignature } = drawing;
    const card = createCard(scope);
    const light = scope?.dataset?.theme === "light";
    if (light) {
      const palette = {
        "pg-ach-white": "ig-text",
        "pg-share-text": "ig-text",
        "pg-share-text-muted": "ig-text-muted",
        "pg-levelup-silver-muted": "ig-text-muted",
        "pg-share-card-border": "ig-border",
        "pg-levelup-enamel-light": "ig-surface",
        "pg-trail-emerald-ring": "pg-hm-4",
        "pg-trail-obsidian": "pg-native-divider",
        "pg-levelup-enamel-mid": "pg-native-bg"
      };
      const orig = card.token;
      card.token = name => orig(palette[name] || name);
    }

    const white = "pg-ach-white";
    const muted = "pg-levelup-silver-muted";
    const blue = "pg-levelup-accent";
    const green = "pg-trail-emerald-ring";
    const lineColor = "pg-share-card-border";
    const left = 140;
    const right = 940;
    const streak = data.shareRun ? numeric(data.streak) : Math.max(numeric(data.streak), numeric(data.bestStreak));
    const personalBest = Math.max(streak, numeric(data.generalBest), numeric(data.bestStreak));
    const isNewRecord = Boolean(data.newRecord);
    const scopeText = [data.scopeLabel || "Todas as matérias", data.banca].filter(Boolean).join(" · ");
    const accent = isNewRecord || streak >= 10 ? green : blue;

    card.ctx.fillStyle = card.token("pg-trail-obsidian");
    card.ctx.fillRect(0, 0, 1080, 1920);
    glow(card.ctx, 540, 560, 760, card.token(accent), light ? 0.08 : 0.18);

    box(card.ctx, 84, 132, 912, 1468, 52, card.token("pg-levelup-enamel-mid"), card.token(lineColor));

    card.ctx.textAlign = "center";
    textStyle(card, 64, 400, white, "font-ig-brand");
    card.ctx.fillText("Papiragram", 540, 226, 760);

    pill(card, "ATÉ ERRAR", 316, {
      fill: "surface-info",
      border: "pg-levelup-accent",
      color: "text-info",
      size: 28
    });
    textBlock(card, scopeText, 402, {
      size: 32,
      weight: 600,
      color: muted,
      maxWidth: 740,
      maxLines: 2
    });

    card.ctx.textAlign = "center";
    textStyle(card, 232, 850, white);
    card.ctx.fillText(number(streak), 540, 675, 760);
    textStyle(card, 44, 700, muted);
    card.ctx.fillText(streak === 1 ? "acerto seguido" : "acertos seguidos", 540, 842, 760);

    if (isNewRecord) {
      pill(card, "NOVO RECORDE", 936, {
        fill: "pg-gold-soft",
        border: "ig-gold",
        color: "ig-gold",
        size: 28
      });
    }

    const phraseY = isNewRecord ? 1044 : 968;
    textBlock(card, "“" + unbeatenStoryPhrase(streak) + "”", phraseY, {
      size: 38,
      weight: 600,
      color: white,
      maxWidth: 720,
      maxLines: 3
    });

    box(card.ctx, left, 1358, right - left, 2, 0, card.token(lineColor));

    card.ctx.textAlign = "center";
    if (identity?.name) {
      textStyle(card, 28, 600, muted);
      card.ctx.fillText(identity.name, 540, 1412, 740);
    }
    textStyle(card, 34, 700, muted);
    card.ctx.fillText(
      "Recorde pessoal: " + number(personalBest) + (personalBest === 1 ? " seguida" : " seguidas"),
      540,
      identity?.name ? 1474 : 1456,
      760
    );

    drawStorySignature(card);
    return card.canvas;
  }

  async function openUnbeatenPreview(data = {}, summary = {}, trigger = null, showStatus = null) {
    const pg = root.Papiragram;
    if (pg?.shareCard?.openStoryPreview) {
      pg.shareCard.openStoryPreview(data.shareRun ? "Compartilhar Até Errar" : "Compartilhar recorde", trigger, async () => {
        let identity = null;
        try {
          if (pg.shell?.getShareIdentity && summary?.user_id) {
            const rawId = await pg.shell.getShareIdentity(summary);
            if (rawId) {
              const image = await pg.share.loadImageSafe(rawId.photo);
              identity = { name: rawId.name, initials: rawId.initials, image };
            }
          }
        } catch (_) {}
        const streak = data.shareRun ? numeric(data.streak) : Math.max(numeric(data.streak), numeric(data.bestStreak));
        return [{
          label: data.shareRun ? "Resultado" : "Recorde",
          render: scope => renderUnbeatenStoryCard(data, summary, scope, identity),
          filename: "papiragram-ate-errar.png",
          text: "Meu placar no Até Errar do Papiragram: " + number(streak) + (streak === 1 ? " acerto seguido." : " acertos seguidos."),
          alt: "Card Até Errar do Papiragram: " + number(streak) + (streak === 1 ? " acerto seguido." : " acertos seguidos.")
        }];
      });
      return;
    }
    showStatus?.("Compartilhamento indisponível neste dispositivo.");
  }

  async function share(model, showStatus) {
    if (!model) return;
    try {
      const toneKey = model.discipline || model.badgeLabel;
      const initials = model.discipline ? root.Papiragram.uiKit?.disciplineInitials(model.discipline) : undefined;
      return await root.Papiragram.share.shareCardAsPng(null,
        { caption: model.badgeLabel, toneKey, initials }, { showStatus, content: model, iconUrl: iconUrl(model.level) });
    } catch (_) {
      showStatus?.("Não deu para gerar o Story. Tente de novo.");
    }
  }

  const api = Object.freeze({ extractExam, extractTopic, extractWeekly, renderExamStoryCard, openExamPreview, renderUnbeatenStoryCard, openUnbeatenPreview, share });
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Papiragram = Object.assign(root.Papiragram || {}, { storyTemplates: api });
})(typeof window !== "undefined" ? window : globalThis);
