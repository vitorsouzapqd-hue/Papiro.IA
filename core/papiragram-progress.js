(function (root) {
  "use strict";

  const host = document.getElementById("pg-progress");
  if (!host) return;

  const { analytics, charts } = root.Papiragram;
  const ui = root.mhPapiragramUi;
  const el = ui.element;
  const { format, percent, points } = charts;
  const content = document.getElementById("pg-progress-content");
  const status = document.getElementById("pg-progress-status");
  const periodGroup = document.getElementById("pg-analytics-periods");
  const examTitle = document.getElementById("pg-analytics-exam");
  const share = document.getElementById("pg-share-progress");
  const openCycleBtn = document.getElementById("pg-open-cycle");
  const openGamificationBtn = document.getElementById("pg-open-gamification");
  const soundBtn = document.getElementById("pg-sound-toggle");
  const dailyGoalPanel = document.getElementById("pg-daily-goal-panel");
  const celebs = root.Papiragram.celebrations;

  if (soundBtn && celebs) {
    function syncSoundBtn() {
      const on = celebs.isSoundEnabled();
      soundBtn.setAttribute("aria-pressed", String(on));
      soundBtn.title = on ? "Som ativo (clique para silenciar)" : "Som silenciado (clique para ativar)";
      soundBtn.textContent = on ? "🔊" : "🔇";
    }
    syncSoundBtn();
    soundBtn.addEventListener("click", () => {
      const on = celebs.toggleSound();
      syncSoundBtn();
      if (on) celebs.playQuickHitTone();
    });
  }

  if (dailyGoalPanel && celebs) {
    function renderDailyGoalPanel(goalState) {
      const g = goalState || celebs.getDailyGoalState();
      dailyGoalPanel.hidden = false;
      const head = el("div", null, "pg-daily-goal-panel-head");
      const title = el("strong", g.reached
        ? "Meta Express Diária batida (" + format(g.count) + "/" + format(g.target) + ")"
        : "Meta Express · " + format(g.count) + "/" + format(g.target) + " cards hoje (~" + format(g.estMinutes) + " min)");
      const group = el("div", null, "pg-pill-group");
      for (const t of celebs.ALLOWED_TARGETS) {
        const b = ui.button(format(t), () => {
          celebs.setDailyGoalTarget(t);
          renderDailyGoalPanel();
        }, g.target === t);
        b.className = "pg-pill-btn" + (g.target === t ? " is-active" : "");
        group.append(b);
      }
      head.append(title, group);
      const track = el("div", null, "pg-daily-goal-track");
      const fill = el("span", null, "pg-daily-goal-fill");
      fill.style.width = g.pct + "%";
      track.append(fill);
      dailyGoalPanel.replaceChildren(head, track);
    }
    renderDailyGoalPanel();
    root.Papiragram.state?.on?.("daily-goal:changed", renderDailyGoalPanel);
  }

  if (openCycleBtn) {
    openCycleBtn.addEventListener("click", () => {
      ui.openCycleModal?.({
        api: root.Papiragram.api,
        analytics,
        profile: root.Papiragram.state?.getProfile?.(),
        onSave: () => render()
      });
    });
  }
  const periods = [[7, "7D", "7 dias"], [30, "30D", "30 dias"], [84, "12S", "12 semanas"]];
  const criteria = [
    "0 tentativas no tópico.",
    "Pelo menos 1 tentativa.",
    "Pelo menos 8 tentativas em 2 dias distintos.",
    "Pelo menos 15 tentativas em 3 dias distintos, 75% das questões únicas vistas e 80% de acerto recente.",
    "Pelo menos 25 tentativas em 5 dias distintos, com 14 dias entre a primeira e a última, 80% das questões únicas vistas e 85% de acerto recente."
  ];
  const expanded = new Set();
  let days = 84;
  let snapshot = null;
  let performanceBlocks;

  function block(title, subtitle) {
    const section = el("section", null, "pg-progress-card pg-analytics-section");
    const header = el("div", null, "pg-analytics-section-head");
    header.append(el("h2", title));
    if (subtitle) header.append(el("p", subtitle));
    section.append(header);
    return section;
  }

  function feedLink(label, { nodeId, errors = false, primary = false } = {}) {
    const link = el("a", label, primary ? "ig-demo-btn" : "pg-pill-btn");
    const params = new URLSearchParams();
    if (nodeId) params.set("topico", nodeId);
    if (errors) params.set("modo", "erros");
    link.href = "reels.html" + (params.size ? "?" + params : "");
    return link;
  }

  function metric(label, value, note) {
    const box = el("div");
    box.append(el("span", label), el("strong", value));
    if (note) box.append(el("small", note));
    return box;
  }

  function precision(series) {
    const attempts = series.reduce((total, day) => total + day.questions_answered, 0);
    const correct = series.reduce((total, day) => total + day.questions_correct, 0);
    return attempts ? 100 * correct / attempts : 0;
  }

  function renderPerformance(data) {
    const summary = data.summary;
    const recent = analytics.getFilteredSeries(days, data);
    const hero = el("section", null, "pg-progress-card pg-analytics-hero");
    const periodName = periods.find(([value]) => value === days)[2];
    const accuracy = precision(recent);
    hero.append(charts.renderDonutGauge(accuracy, {
      label: "Precisão líquida",
      sublabel: "Últimos " + periodName,
      deltaPp: summary.accuracy_delta_pp,
      tone: accuracy >= 80 ? "good" : accuracy >= 65 ? "mid" : "bad"
    }));
    const metrics = el("div", null, "pg-analytics-metrics");
    metrics.append(
      metric("Ofensiva", format(summary.current_streak) + (summary.current_streak === 1 ? " dia" : " dias"), "Recorde de " + format(summary.best_streak)),
      metric("Meta de hoje", format(summary.cards_today) + "/" + format(summary.daily_goal)),
      metric("Total respondido", format(summary.total_answered))
    );
    hero.append(metrics);

    const rhythm = block("Ritmo e evolução", "Atividade nas últimas 12 semanas");
    rhythm.append(charts.renderActivityHeatmap(data.daily_series, { weeks: 12, highlightDays: days }));
    const trend = el("div", null, "pg-analytics-subsection");
    trend.append(el("h3", "Evolução de acertos"), charts.renderTrendSparkline(recent, { days, targetPct: 80 }),
      el("small", "Meta de acerto · 80%"));
    rhythm.append(trend);
    const speed = el("div", null, "pg-analytics-subsection");
    speed.append(el("h3", "Tempo e acerto"), charts.renderSpeedAccuracyBars(data.retention.speed_profile));
    rhythm.append(speed);
    return [hero, rhythm];
  }

  function explainLevels() {
    const { root: dialog, close } = ui.dialog("pg-paywall pg-paywall-sheet pg-analytics-dialog", "Como funcionam os níveis");
    const header = el("header", null, "pg-paywall-heading");
    close.className = "pg-paywall-close";
    close.textContent = "×";
    close.setAttribute("aria-label", "Fechar critérios dos níveis");
    header.append(el("h2", "Como funcionam os níveis"), close);
    const list = el("ul", null, "pg-analytics-criteria");
    analytics.levels.forEach(({ id }, index) => {
      const row = el("li");
      row.append(charts.renderProficiencyBadge(id, { showLabel: true }), el("p", criteria[index]));
      list.append(row);
    });
    dialog.append(header, list, el("p", "O acerto recente considera até as últimas 10 tentativas do tópico.", "pg-analytics-criteria-note"));
    dialog.showModal();
    close.focus();
  }

  function topicRow(topic, actionLabel = "Treinar", disciplineName = null) {
    const row = el("div", null, "pg-progress-node pg-analytics-topic");
    row.append(el("strong", topic.title || "Tópico"));
    const tags = el("div", null, "pg-analytics-topic-tags");
    tags.append(charts.renderProficiencyBadge(topic.proficiency_level, { showLabel: true, size: 18 }),
      el("span", topic.priority_tier, "pg-pill-badge"));
    if (topic.is_at_risk) {
      const tag = el("span", "Em risco", "pg-analytics-tag");
      tag.dataset.tone = "bad";
      tags.append(tag);
    }
    if (topic.needs_review) {
      const tag = el("span", "Revisar", "pg-analytics-tag");
      tag.dataset.tone = "mid";
      tags.append(tag);
    }
    const attempts = topic.total_attempts;
    row.append(tags,
      el("small", format(attempts) + (attempts === 1 ? " tentativa" : " tentativas") + (attempts ? " · " + percent(topic.recent_accuracy_pct) + " recente" : "")),
      el("small", analytics.getNextLevelHint(topic))
    );
    const link = feedLink(actionLabel, { nodeId: topic.node_id });
    link.setAttribute("aria-label", actionLabel + " " + topic.title);
    row.append(link);
    if (disciplineName && ["dominado", "perito"].includes(topic.proficiency_level)) {
      const control = el("button", "Compartilhar conquista", "pg-pill-btn");
      control.type = "button";
      control.addEventListener("click", () => {
        const stories = root.Papiragram.storyTemplates;
        stories.share(stories.extractTopic(topic, disciplineName, snapshot.summary), text => { status.textContent = text; });
      });
      row.append(control);
    }
    return row;
  }

  function renderExam(data) {
    const overview = data.edital_overview;
    const section = block("Raio-X do edital",
      format(overview.started_topics) + " de " + format(overview.total_topics) + " tópicos iniciados");
    const info = el("button", "i", "ig-icon-btn pg-analytics-info");
    info.type = "button";
    info.setAttribute("aria-label", "Ver critérios dos níveis de proficiência");
    info.setAttribute("aria-haspopup", "dialog");
    info.addEventListener("click", explainLevels);
    section.firstChild.append(info);
    const distribution = el("ul", null, "pg-analytics-distribution");
    for (const level of analytics.levels) {
      const row = el("li");
      row.append(charts.renderProficiencyBadge(level.id, { showLabel: true, size: 17 }),
        el("strong", format(overview.proficiency_counts[level.id])));
      distribution.append(row);
    }
    section.append(distribution);

    if (!data.disciplines.length) {
      section.append(el("p", "Os tópicos aparecem aqui quando seu edital estiver configurado.", "pg-analytics-empty"));
    }
    for (const discipline of data.disciplines) {
      const accordion = el("details", null, "pg-progress-node pg-analytics-discipline");
      accordion.open = expanded.has(discipline.id);
      const topics = el("div", null, "pg-analytics-topics");
      const mountTopics = () => {
        if (!topics.childElementCount) topics.append(...discipline.topics.map(topic => topicRow(topic, "Treinar", discipline.name)));
      };
      if (accordion.open) mountTopics();
      accordion.addEventListener("toggle", () => {
        if (accordion.open) { expanded.add(discipline.id); mountTopics(); }
        else expanded.delete(discipline.id);
      });
      const head = el("summary");
      const uiKit = root.Papiragram.uiKit;
      const label = el("div", null, "pg-analytics-discipline-label");
      const ring = el("span", null, "ig-avatar-ring");
      ring.setAttribute("aria-hidden", "true");
      const avatar = el("span", uiKit.disciplineInitials(discipline.name), "ig-avatar-inner");
      uiKit.applyDisciplineAvatar(avatar, discipline.name);
      ring.append(avatar);
      label.append(ring, el("strong", discipline.name));
      head.append(label,
        charts.renderDualProgressBar({
          coveragePct: discipline.coverage_pct,
          accuracyPct: discipline.started_topics ? discipline.accuracy_pct : null
        }));
      accordion.append(head, topics);
      section.append(accordion);
    }
    return section;
  }

  function renderRetention(data) {
    const radar = block("Pontos cegos");
    const blind = data.blind_spots.slice(0, 3);
    if (blind.length) radar.append(...blind.map(topic => topicRow(topic, "Treinar agora")));
    else radar.append(el("p", "Nenhum tópico prioritário pedindo reforço agora.", "pg-analytics-empty"));

    const { error_notebook: notebook, sandwich_protocol: sandwich } = data.retention;
    const errors = block("Caderno de Erros");
    const stats = el("div", null, "pg-analytics-retention-metrics");
    stats.append(metric("Questões superadas", format(notebook.resolved_count) + "/" + format(notebook.total_logged)),
      metric("Taxa de recuperação", percent(notebook.recovery_rate_pct)));
    errors.append(stats, feedLink("Abrir aba Erros", { errors: true }));

    const impact = block("Impacto dos carrosséis");
    const remaining = Math.max(0, 5 - sandwich.after_carousel_count);
    if (remaining) {
      const questions = remaining === 1 ? "1 questão" : format(remaining) + " questões";
      impact.append(el("p", "Responda mais " + questions + " após carrosséis para liberar o comparativo.", "pg-analytics-empty"));
    } else if (!sandwich.without_carousel_count) {
      impact.append(el("p", "Responda uma questão sem carrossel para ter uma base de comparação.", "pg-analytics-empty"));
    } else {
      const compare = el("div", null, "pg-analytics-retention-metrics");
      compare.append(metric("Após carrossel", percent(sandwich.after_carousel_accuracy_pct), format(sandwich.after_carousel_count) + " questões"),
        metric("Sem carrossel", percent(sandwich.without_carousel_accuracy_pct), format(sandwich.without_carousel_count) + " questões"));
      impact.append(compare, el("strong", points(sandwich.lift_pp) + " após carrossel", "pg-analytics-delta"));
    }
    return [radar, errors, impact];
  }

  function render(data) {
    snapshot = data;
    status.textContent = "";
    share.hidden = false;
    periodGroup.hidden = !data.summary.total_answered;
    examTitle.textContent = data.edital_overview?.template_title || "Seu ciclo ativo";
    performanceBlocks = el("div", null, "pg-analytics-stack");
    if (data.summary.total_answered > 0) {
      performanceBlocks.append(...renderPerformance(data));
      content.replaceChildren(performanceBlocks, renderExam(data), ...renderRetention(data));
      return;
    }
    const calibration = block("Calibre seu Painel");
    calibration.append(el("p", "Responda suas primeiras 5 questões para gerar seu Raio-X completo."), feedLink("Começar a treinar", { primary: true }));
    content.replaceChildren(calibration, renderExam(data));
  }

  function prependCuratorNotice() {
    const summary = root.Papiragram?.reports?.getCuratorSummary?.();
    if (!summary?.fixedCount) return;
    const old = content.querySelector(".pg-curator-notice");
    if (old) old.remove();
    const box = el("div", null, "pg-curator-notice");
    const badge = el("span", "Curador", "pg-curator-badge");
    const n = summary.fixedCount;
    const text = el("span", "Curadoria: " + format(n) + (n === 1 ? " questão sinalizada por você foi corrigida" : " questões sinalizadas por você foram corrigidas"));
    box.append(badge, text);
    content.prepend(box);
  }

  function shareSnapshot() {
    if (!snapshot) return;
    const stories = root.Papiragram.storyTemplates;
    stories.share(stories.extractWeekly(snapshot), text => { status.textContent = text; });
  }

  async function load() {
    if (!snapshot) status.textContent = "Buscando suas estatísticas…";
    try {
      const apiClient = root.PAPIRAGRAM_LOCAL_ONBOARDING ? (root.mhPapiragramApi || root.Papiragram.api) : (root.Papiragram.api || root.mhPapiragramApi);
      const prof = root.Papiragram.state?.getProfile?.() || await apiClient?.getProfile?.();
      if (prof?.user_id) {
        root.Papiragram.state?.setProfile?.(prof);
        analytics.setContext?.(prof.user_id, prof.active_exam_template_id || null);
      }
      const data = await analytics.load();
      if (data && data !== snapshot) render(data);
      prependCuratorNotice();
    } catch (error) {
      if (error.code === "AUTH_REQUIRED" || error.code === "SUPABASE_UNCONFIGURED") {
        status.textContent = "Entre na sua conta para acompanhar o Painel.";
        return;
      }
      status.textContent = "O Painel não carregou. Confira sua conexão e tente de novo.";
      status.append(" ", ui.button("Tentar de novo", load));
    }
  }

  for (const [value, label, accessibleLabel] of periods) {
    const control = el("button", label, "pg-pill-btn");
    control.type = "button";
    control.setAttribute("aria-label", accessibleLabel);
    control.setAttribute("aria-pressed", String(value === days));
    control.addEventListener("click", () => {
      days = value;
      for (const button of periodGroup.children) button.setAttribute("aria-pressed", String(button === control));
      if (snapshot?.summary.total_answered > 0) performanceBlocks.replaceChildren(...renderPerformance(snapshot));
    });
    periodGroup.append(control);
  }

  const achEngine = root.mhPapiragramAchievements ? root.mhPapiragramAchievements.create({
    sheetBackdropEl: document.getElementById("pg-sheet-backdrop"),
    sheetBodyEl: document.getElementById("pg-sheet-body"),
    sheetCloseEl: document.getElementById("btn-pg-sheet-close"),
    skipMeta: () => true
  }) : null;

  if (openGamificationBtn && achEngine) {
    openGamificationBtn.addEventListener("click", () => {
      const prof = root.Papiragram.state?.getProfile?.() || null;
      achEngine.openSheet({
        triggerEl: openGamificationBtn,
        tab: "xp",
        profile: prof,
        snapshot,
        totalXp: Number(prof?.total_xp ?? snapshot?.summary?.total_xp ?? 0),
        remoteStreak: Number(prof?.streak_count ?? snapshot?.summary?.streak_count ?? 0)
      });
    });
  }

  share.addEventListener("click", shareSnapshot);
  root.addEventListener("papiragram:analytics-updated", event => {
    if (event.detail) render(event.detail);
    else {
      snapshot = null;
      expanded.clear();
      share.hidden = true;
      periodGroup.hidden = true;
      content.replaceChildren();
    }
  });
  root.addEventListener("pageshow", event => { if (event.persisted) analytics.refresh(); });
  root.addEventListener("papiragram:offline-settled", event => {
    if (event.detail.entry.type === "answer" && event.detail.result?.success) analytics.refresh();
  });
  document.addEventListener("mh-auth-changed", load);
  ui.bindSubpageChrome();

  const exportBtn = document.getElementById("pg-backup-export");
  const importBtn = document.getElementById("pg-backup-import-btn");
  const importInput = document.getElementById("pg-backup-import-input");
  const backupStatus = document.getElementById("pg-backup-status");
  const syncMod = root.Papiragram.sync;

  if (exportBtn && syncMod) {
    exportBtn.addEventListener("click", () => {
      try {
        const snapshotData = syncMod.exportBackup();
        const blob = new Blob([JSON.stringify(snapshotData, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "papiragram-backup-" + new Date().toISOString().slice(0, 10) + ".json";
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (backupStatus) backupStatus.textContent = "Backup exportado com sucesso!";
      } catch (_) {
        if (backupStatus) backupStatus.textContent = "Não foi possível exportar o backup agora.";
      }
    });
  }

  if (importBtn && importInput && syncMod) {
    importBtn.addEventListener("click", () => importInput.click());
    importInput.addEventListener("change", async () => {
      const file = importInput.files?.[0];
      importInput.value = "";
      if (!file) return;
      try {
        const text = await file.text();
        syncMod.importBackup(text);
        if (backupStatus) backupStatus.textContent = "Backup restaurado! Seus dados locais foram mesclados.";
        load();
      } catch (err) {
        if (backupStatus) backupStatus.textContent = err?.message || "Arquivo de backup inválido.";
      }
    });
  }

  load();
})(window);
