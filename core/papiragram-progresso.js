(function (root) {
  "use strict";

  const { orderTaxonomyTree } = typeof module === "object" && module.exports
    ? require("./papiragram-core.js")
    : root.Papiragram;
  const stages = ["perito", "dominado", "consolidacao", "descoberta", "novo"];
  const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

  function parseTarget(search) {
    const params = new URLSearchParams(search);
    const readId = key => {
      const value = params.get(key);
      return uuid.test(value || "") ? value.toLowerCase() : null;
    };
    return { disciplineId: readId("discipline"), nodeId: readId("node") };
  }

  function groupByDiscipline(nodes, disciplines, cycleIds) {
    const ordered = orderTaxonomyTree(nodes.filter(node => node.is_active !== false));
    const progress = new Map(disciplines.flatMap(discipline =>
      discipline.topics.map(topic => [topic.node_id, topic])
    ));
    const selected = cycleIds == null ? null : new Set(cycleIds);
    const groups = [];
    const groupByNode = new Map();
    for (const node of ordered) {
      if (node.level === 1) {
        if (selected && !selected.has(node.id)) continue;
        const group = { ...node, topics: [] };
        groups.push(group);
        groupByNode.set(node.id, group);
        continue;
      }
      const group = groupByNode.get(node.parent_id);
      if (!group) continue;
      group.topics.push({
        proficiency_level: "novo",
        ...progress.get(node.id),
        node_id: node.id,
        title: node.name
      });
      groupByNode.set(node.id, group);
    }
    return groups.filter(group => group.topics.length);
  }

  function summarize(topics) {
    const counts = Object.fromEntries(stages.map(level => [level, 0]));
    let review = 0;
    let totalAttempts = 0;
    let weightedHits = 0;
    for (const topic of topics) {
      const level = stages.includes(topic.proficiency_level) ? topic.proficiency_level : "novo";
      counts[level]++;
      if (topic.needs_review) review++;
      const attempts = Number(topic.total_attempts) || 0;
      const acc = Number(topic.accuracy_pct);
      if (attempts > 0 && Number.isFinite(acc)) {
        totalAttempts += attempts;
        weightedHits += attempts * (acc / 100);
      }
    }
    const precisionPct = totalAttempts > 0 ? Math.round((weightedHits / totalAttempts) * 100) : null;
    return {
      total: topics.length,
      mastered: counts.dominado + counts.perito,
      inProgress: counts.descoberta + counts.consolidacao,
      review,
      totalAttempts,
      precisionPct,
      counts,
      segments: stages.map(level => ({
        level, count: counts[level], percent: topics.length ? counts[level] / topics.length * 100 : 0
      }))
    };
  }

  function filterTopics(topics, filter) {
    if (filter === "review") return topics.filter(topic => topic.needs_review);
    if (filter === "started") return topics.filter(topic => ["descoberta", "consolidacao"].includes(topic.proficiency_level));
    return topics;
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { parseTarget, groupByDiscipline, summarize, filterTopics };
    return;
  }

  const doc = root.document;
  const list = doc.getElementById("pg-topic-list");
  if (!list) return;
  const pg = root.Papiragram;
  const { analytics, charts } = pg;
  const { element: el, actionButton, number, ICONS, applyDisciplineAvatar, disciplineInitials, openCycleModal } = pg.uiKit;
  const api = root.mhPapiragramApi;
  const summaryHost = doc.getElementById("pg-topic-summary");
  const metricMastered = doc.getElementById("pg-topic-metric-mastered");
  const metricStarted = doc.getElementById("pg-topic-metric-started");
  const metricPrecision = doc.getElementById("pg-topic-metric-precision");
  const summaryBar = doc.getElementById("pg-topic-summary-bar");
  const legend = doc.getElementById("pg-topic-legend");
  const filters = [...doc.querySelectorAll("[data-progress-filter]")];
  const [allFilter, reviewFilter, startedFilter] = filters;
  const labels = new Map(analytics.levels.map(level => [level.id, level.label]));
  const target = parseTarget(root.location.search);
  const guide = doc.getElementById("pg-topic-guide");
  const guideIntro = doc.getElementById("pg-topic-guide-intro");
  const guideLevels = doc.getElementById("pg-topic-guide-levels");
  const guideReview = doc.getElementById("pg-topic-guide-review");
  const editCycleBtn = doc.getElementById("pg-topic-edit-cycle");
  const loading = [...list.children].map(node => node.cloneNode(true));
  const openIds = new Set();
  let currentUserId = null;
  const achievementEngine = root.mhPapiragramAchievements?.create({ expanded: true });
  root.addEventListener("papiragram:achievements-confirmed", ({ detail }) => {
    if (detail.userId === currentUserId) achievementEngine?.announce(detail.added, currentUserId);
  });
  root.addEventListener("papiragram:offline-settled", ({ detail }) => {
    if (!detail.handled && detail.entry.userId === currentUserId) {
      pg.achievementClient?.confirmed(currentUserId, detail.result);
    }
  });
  let filter = "all";
  let groups = [];
  let taxonomy = null;
  let pendingTarget = Boolean(target.nodeId || target.disciplineId);
  let revision = 0;
  let controller;

  function renderLevelBadge(level) {
    return charts.renderProficiencyBadge(level, { showLabel: true, size: 15 });
  }

  function renderProficiencyGuide() {
    const guideData = analytics.getProficiencyGuide?.() || {
      intro: "",
      stages: analytics.levels.map(l => ({ key: l.id, label: l.label, summary: "", criteria: "" })),
      review: { title: "", description: "" }
    };
    if (guideIntro) guideIntro.textContent = guideData.intro;
    if (guideLevels) {
      guideLevels.replaceChildren(...guideData.stages.map(stage => {
        const card = el("li", null, "pg-topic-guide-card");
        card.dataset.level = stage.key;
        const head = el("div", null, "pg-topic-guide-card-head");
        const badge = charts.renderProficiencyBadge(stage.key, { showLabel: true, size: 16 });
        head.append(badge);
        if (stage.criteria) {
          head.append(el("span", stage.criteria, "pg-topic-guide-criteria"));
        }
        card.append(head);
        if (stage.summary) {
          card.append(el("p", stage.summary, "pg-topic-guide-summary"));
        }
        return card;
      }));
    }
    if (guideReview && guideData.review) {
      const box = el("div", null, "pg-topic-guide-review-box");
      const head = el("div", null, "pg-topic-guide-review-head");
      head.append(el("span", "Revisar", "pg-topic-review"), el("strong", guideData.review.title));
      box.append(
        head,
        el("p", guideData.review.description, "pg-topic-guide-review-copy"),
        el("p", "Cada nova tentativa atualiza sua janela recente: acertos consistentes fazem o assunto avançar, enquanto quedas de acerto ou revisões vencidas pedem reforço.", "pg-topic-guide-review-note")
      );
      guideReview.replaceChildren(box);
    }
  }

  doc.getElementById("pg-topic-help").addEventListener("click", () => {
    renderProficiencyGuide();
    guide.showModal();
  });
  renderProficiencyGuide();

  const studyInstance = root.mhPapiragramStudy?.create ? root.mhPapiragramStudy.create(api) : null;
  const cycleStudy = {
    ...(studyInstance || {}),
    topics: () => {
      const loaded = studyInstance?.topics?.() || [];
      if (loaded.length) return loaded;
      return groups.flatMap(group => (group.topics || []).map(topic => ({
        ...topic,
        discipline_id: topic.discipline_id || group.id
      })));
    }
  };

  editCycleBtn?.addEventListener("click", () => {
    openCycleModal?.({
      api,
      study: cycleStudy,
      analytics,
      profile: currentUserId ? { user_id: currentUserId } : null,
      onSave: () => load()
    });
  });

  function bar(summary) {
    const track = el("div", null, "pg-topic-segments");
    track.setAttribute("role", "img");
    track.setAttribute("aria-label", summary.segments.map(segment =>
      labels.get(segment.level) + " " + number(segment.count)).join(", "));
    for (const segment of summary.segments) {
      if (!segment.count) continue;
      const part = el("span");
      part.dataset.level = segment.level;
      part.style.inlineSize = segment.percent + "%";
      track.append(part);
    }
    return track;
  }

  function renderSummary() {
    const summary = summarize(groups.flatMap(group => group.topics));
    metricMastered.textContent = number(summary.mastered) + " de " + number(summary.total);
    metricStarted.textContent = number(summary.inProgress);
    metricPrecision.textContent = summary.precisionPct !== null ? charts.percent(summary.precisionPct) : "—";
    summaryBar.replaceChildren(bar(summary));
    legend.replaceChildren(...summary.segments.map(segment => {
      const item = el("li", null, "pg-topic-legend-item");
      item.append(renderLevelBadge(segment.level), el("strong", number(segment.count)));
      return item;
    }));
    reviewFilter.hidden = !summary.review;
    reviewFilter.textContent = "Revisar (" + number(summary.review) + ")";
    if (startedFilter) startedFilter.textContent = "Em andamento (" + number(summary.inProgress) + ")";
    summaryHost.hidden = false;
  }

  function renderNotice(title, copy, action) {
    const card = el("div", null, "ig-empty-card pg-topic-notice");
    card.append(el("h2", title), el("p", copy));
    if (action) card.append(action);
    return card;
  }

  function renderTopic(topic) {
    const row = el("div", null, "pg-topic-row");
    row.dataset.nodeId = topic.node_id;

    const main = el("div", null, "pg-topic-row-main");
    main.append(el("strong", topic.title || "Assunto", "pg-topic-row-title"));

    const bottom = el("div", null, "pg-topic-row-bottom");
    const attempts = Number(topic.total_attempts) || 0;
    const metrics = attempts
      ? number(attempts) + (attempts === 1 ? " tentativa · " : " tentativas · ") + charts.percent(topic.accuracy_pct) + " de acerto"
      : "Nenhuma questão ainda";
    bottom.append(el("small", metrics, "pg-topic-row-meta"));
    if (topic.needs_review) bottom.append(el("span", "Revisar", "pg-topic-review"));
    main.append(bottom);

    const right = el("div", null, "pg-topic-row-right");
    right.append(renderLevelBadge(topic.proficiency_level));
    row.append(main, right);
    return row;
  }

  function disciplineSubtitle(summary) {
    if (summary.mastered > 0) {
      const base = number(summary.mastered) + "/" + number(summary.total) + " dominados";
      return summary.precisionPct !== null ? base + " · " + charts.percent(summary.precisionPct) + " acerto" : base;
    }
    if (summary.inProgress > 0 || summary.totalAttempts > 0) {
      return number(summary.inProgress) + " em andamento · " + number(summary.mastered) + "/" + number(summary.total) + " dominados";
    }
    return "0/" + number(summary.total) + " dominados · Não iniciado";
  }

  function renderDiscipline(group, topics) {
    const summary = summarize(group.topics);
    const hasActivity = summary.totalAttempts > 0 || summary.inProgress > 0 || summary.mastered > 0;
    const section = el("details", null, "pg-topic-discipline");
    section.dataset.disciplineId = group.id;
    section.open = openIds.has(group.id);

    const header = el("summary", null, "pg-topic-discipline-head");
    const ring = el("span", null, "pg-topic-avatar-ring" + (hasActivity ? "" : " is-idle"));
    ring.setAttribute("aria-hidden", "true");
    const avatar = el("span", disciplineInitials(group.name), "ig-avatar-inner pg-topic-avatar");
    applyDisciplineAvatar(avatar, group.slug || group.name, group.name, group.avatar_url);
    ring.append(avatar);

    const copy = el("div", null, "pg-topic-discipline-copy");
    const titleRow = el("div", null, "pg-topic-discipline-title");
    titleRow.append(el("strong", group.name));
    if (summary.review) {
      titleRow.append(el("span", number(summary.review) + " p/ revisar", "pg-topic-review-badge"));
    }
    copy.append(titleRow, el("small", disciplineSubtitle(summary)));

    const chev = el("span", null, "pg-native-disclosure-chevron");
    chev.setAttribute("aria-hidden", "true");
    chev.append(ICONS.chevronDown());

    header.append(ring, copy, chev, bar(summary));
    const rows = el("div", null, "pg-topic-rows");
    rows.append(...topics.map(renderTopic));
    section.append(header, rows);
    header.addEventListener("click", event => {
      if (event.defaultPrevented || section.open) return;
      setTimeout(() => {
        if (section.isConnected && section.open) {
          pg.achievementClient?.progressExpanded(root.mhSync?.getSessionUserId?.(), group.id);
        }
      }, 0);
    });
    return section;
  }

  function renderList() {
    for (const section of list.querySelectorAll("details[data-discipline-id]")) {
      if (section.open) openIds.add(section.dataset.disciplineId);
      else openIds.delete(section.dataset.disciplineId);
    }
    for (const btn of filters) {
      const active = btn.dataset.progressFilter === filter;
      btn.setAttribute("aria-pressed", String(active));
      btn.classList.toggle("is-active", active);
    }
    if (!groups.length) {
      list.replaceChildren(renderNotice("Ainda sem assuntos no ciclo", "Escolha suas matérias em Editar ciclo."));
      return;
    }
    const targetGroup = pendingTarget && (groups.find(group => group.topics.some(topic => topic.node_id === target.nodeId))
      || groups.find(group => group.id === target.disciplineId));
    if (targetGroup) openIds.add(targetGroup.id);
    const sections = groups.flatMap(group => {
      const topics = filterTopics(group.topics, filter);
      return topics.length ? [renderDiscipline(group, topics)] : [];
    });
    list.replaceChildren(...(sections.length ? sections : [
      renderNotice("Nenhum assunto neste filtro", "Veja todos os assuntos do ciclo.",
        actionButton({ label: "Voltar para Todos", variant: "primary", onClick: () => { selectFilter("all"); allFilter.focus(); } }))
    ]));
    if (pendingTarget) {
      pendingTarget = false;
      const row = target.nodeId && list.querySelector('[data-node-id="' + target.nodeId + '"]');
      const destination = row || (targetGroup && list.querySelector('[data-discipline-id="' + targetGroup.id + '"]'));
      if (row) row.classList.add("is-highlighted");
      if (destination) root.requestAnimationFrame(() => destination.scrollIntoView({
        block: "nearest", behavior: root.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
      }));
    }
  }

  function selectFilter(next) {
    filter = next;
    renderList();
  }
  for (const btn of filters) btn.addEventListener("click", () => selectFilter(btn.dataset.progressFilter));

  function renderSnapshot(snapshot) {
    if (!taxonomy || !snapshot || !currentUserId) return;
    groups = groupByDiscipline(taxonomy, snapshot.disciplines, pg.cycle.getIds(currentUserId));
    renderSummary();
    renderList();
  }

  async function load() {
    const current = ++revision;
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    groups = [];
    taxonomy = null;
    const requestedFilter = new URLSearchParams(root.location.search).get("filter");
    filter = ["all", "review", "started"].includes(requestedFilter) ? requestedFilter : "all";
    openIds.clear();
    summaryHost.hidden = true;
    list.setAttribute("aria-busy", "true");
    list.replaceChildren(...loading.map(node => node.cloneNode(true)));
    try {
      const session = await root.mhSync.getAccessSession();
      if (current !== revision) return;
      currentUserId = session?.userId || null;
      if (!currentUserId) {
        showLogin();
        return;
      }
      pg.achievementClient?.load(currentUserId).catch(() => {});
      const [nodes, snapshot] = await Promise.all([
        root.mhPapiragramStudy.all(page => api.listTaxonomyNodes({ ...page, includeUnpublished: true, signal })),
        analytics.load({ force: true })
      ]);
      if (current !== revision) return;
      taxonomy = nodes;
      renderSnapshot(snapshot);
    } catch (error) {
      if (current !== revision) return;
      if (error.code === "AUTH_REQUIRED" || error.status === 401) showLogin();
      else list.replaceChildren(renderNotice("Não deu para carregar o progresso", "Tenta de novo quando a conexão firmar.",
        actionButton({ label: "Tentar novamente", variant: "primary", onClick: load })));
    } finally {
      if (current === revision) list.setAttribute("aria-busy", "false");
    }
  }

  function showLogin() {
    list.replaceChildren(renderNotice("Veja como você está em cada assunto", "Entre para acompanhar seu progresso salvo.",
      actionButton({ label: "Entrar", variant: "primary", onClick: () => pg.auth.openAuthModal() })));
  }

  doc.addEventListener("mh-auth-changed", load);
  root.addEventListener("papiragram:analytics-updated", event => renderSnapshot(event.detail));
  root.addEventListener("pageshow", event => { if (event.persisted) load(); });
  load();
})(typeof window !== "undefined" ? window : globalThis);
