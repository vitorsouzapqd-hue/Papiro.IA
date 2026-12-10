(function (root) {
  "use strict";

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

  function buildOrderPath(nodeId, nodeMap) {
    const path = [];
    let cur = nodeMap.get(nodeId);
    const seen = new Set();
    while (cur && cur.level > 1 && !seen.has(cur.id)) {
      seen.add(cur.id);
      const order = Number(cur.sort_order);
      path.unshift(Number.isFinite(order) ? order : 999999);
      cur = cur.parent_id ? nodeMap.get(cur.parent_id) : null;
    }
    return path;
  }

  function compareOrderPaths(aPath, bPath, aTitle, bTitle) {
    const len = Math.max(aPath.length, bPath.length);
    for (let i = 0; i < len; i++) {
      const av = aPath[i] ?? -1;
      const bv = bPath[i] ?? -1;
      if (av !== bv) return av - bv;
    }
    return String(aTitle || "").localeCompare(String(bTitle || ""), "pt-BR");
  }

  function groupByDiscipline(nodes, disciplines, cycleIds) {
    const nodeMap = new Map(nodes.map(node => [node.id, node]));
    const active = new Map(nodes.filter(node => node.is_active !== false && node.level === 1).map(node => [node.id, node]));
    const selected = cycleIds == null ? null : new Set(cycleIds);
    const result = disciplines.flatMap(discipline => {
      const node = active.get(discipline.id);
      if (!node || (selected && !selected.has(node.id))) return [];
      if (!discipline.topics.length) return [];
      const sortedTopics = [...discipline.topics].sort((a, b) =>
        compareOrderPaths(
          buildOrderPath(a.node_id, nodeMap),
          buildOrderPath(b.node_id, nodeMap),
          a.title,
          b.title
        )
      );
      return [{ ...node, topics: sortedTopics }];
    });
    return result.sort((a, b) => {
      const sa = Number.isFinite(Number(a.sort_order)) ? Number(a.sort_order) : 999999;
      const sb = Number.isFinite(Number(b.sort_order)) ? Number(b.sort_order) : 999999;
      if (sa !== sb) return sa - sb;
      return String(a.name || "").localeCompare(String(b.name || ""), "pt-BR");
    });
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

  function sortTopicsForFilter(topics, filter) {
    if (filter === "all") return topics;
    const rank = { consolidacao: 0, descoberta: 1, dominado: 2, perito: 3, novo: 4 };
    return [...topics].sort((a, b) => {
      if (Boolean(b.needs_review) !== Boolean(a.needs_review)) return b.needs_review ? 1 : -1;
      const ra = rank[a.proficiency_level] ?? 4;
      const rb = rank[b.proficiency_level] ?? 4;
      if (ra !== rb) return ra - rb;
      return (Number(b.total_attempts) || 0) - (Number(a.total_attempts) || 0);
    });
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { parseTarget, groupByDiscipline, summarize, filterTopics, sortTopicsForFilter };
    return;
  }

  const doc = root.document;
  const list = doc.getElementById("pg-topic-list");
  if (!list) return;
  const pg = root.Papiragram;
  const { analytics, charts } = pg;
  const { element: el, button, number, ICONS, applyDisciplineAvatar, disciplineInitials, openCycleModal } = pg.uiKit;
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
  let filter = "all";
  let groups = [];
  let pendingTarget = Boolean(target.nodeId || target.disciplineId);
  let revision = 0;
  let controller;

  function renderSoftPill(level) {
    const key = stages.includes(level) ? level : "novo";
    const pill = el("span", null, "pg-soft-pill");
    pill.dataset.level = key;
    const dot = el("span", null, "pg-soft-pill-dot");
    dot.setAttribute("aria-hidden", "true");
    pill.append(dot, el("span", labels.get(key) || "Novo"));
    return pill;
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
        const row = el("li", null, "pg-topic-guide-item");
        row.append(
          renderSoftPill(stage.key),
          el("p", stage.summary, "pg-topic-guide-summary"),
          el("span", stage.criteria, "pg-topic-guide-criteria")
        );
        return row;
      }));
    }
    if (guideReview && guideData.review) {
      const head = el("div", null, "pg-topic-guide-review-head");
      head.append(el("span", "Revisar", "pg-topic-review"), el("strong", guideData.review.title));
      guideReview.replaceChildren(head, el("p", guideData.review.description, "pg-topic-guide-review-copy"));
    }
  }

  doc.getElementById("pg-topic-help").addEventListener("click", () => {
    renderProficiencyGuide();
    guide.showModal();
  });
  guide?.addEventListener("click", event => {
    if (event.target === guide) guide.close();
  });
  renderProficiencyGuide();

  editCycleBtn?.addEventListener("click", () => {
    openCycleModal?.({
      api,
      study: root.mhPapiragramStudy,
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
      const dot = el("span", null, "pg-topic-legend-dot");
      dot.dataset.level = segment.level;
      dot.setAttribute("aria-hidden", "true");
      item.append(dot, el("span", labels.get(segment.level)), el("strong", number(segment.count)));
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
    const link = el("a", null, "pg-topic-row");
    link.href = "reels.html?" + new URLSearchParams({ node: topic.node_id, foco: "1" });
    link.dataset.nodeId = topic.node_id;

    const main = el("div", null, "pg-topic-row-main");
    main.append(el("strong", topic.title || "Assunto", "pg-topic-row-title"));

    const bottom = el("div", null, "pg-topic-row-bottom");
    const attempts = Number(topic.total_attempts) || 0;
    const metrics = attempts
      ? number(attempts) + (attempts === 1 ? " questão · " : " questões · ") + charts.percent(topic.accuracy_pct) + " de acerto"
      : "Nenhuma questão ainda";
    bottom.append(el("small", metrics, "pg-topic-row-meta"));
    if (topic.needs_review) bottom.append(el("span", "Revisar", "pg-topic-review"));
    main.append(bottom);

    const right = el("div", null, "pg-topic-row-right");
    right.append(renderSoftPill(topic.proficiency_level));
    const chev = el("span", null, "pg-topic-row-chev");
    chev.setAttribute("aria-hidden", "true");
    chev.append(ICONS.chevronRight());
    right.append(chev);

    link.append(main, right);
    return link;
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

    const chev = el("span", null, "pg-topic-chev");
    chev.setAttribute("aria-hidden", "true");
    chev.append(ICONS.chevronDown());

    header.append(ring, copy, chev, bar(summary));
    const rows = el("div", null, "pg-topic-rows");
    rows.append(...sortTopicsForFilter(topics, filter).map(renderTopic));
    section.append(header, rows);
    return section;
  }

  function renderList() {
    for (const section of list.querySelectorAll("details[data-discipline-id]")) {
      if (section.open) openIds.add(section.dataset.disciplineId);
      else openIds.delete(section.dataset.disciplineId);
    }
    for (const btn of filters) btn.setAttribute("aria-pressed", String(btn.dataset.progressFilter === filter));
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
        button("Voltar para Todos", () => { selectFilter("all"); allFilter.focus(); }, true))
    ]));
    if (pendingTarget) {
      pendingTarget = false;
      const link = target.nodeId && list.querySelector('[data-node-id="' + target.nodeId + '"]');
      const destination = link || (targetGroup && list.querySelector('[data-discipline-id="' + targetGroup.id + '"]'));
      if (link) link.classList.add("is-highlighted");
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

  async function load() {
    const current = ++revision;
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    groups = [];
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
      const [nodes, snapshot] = await Promise.all([
        root.mhPapiragramStudy.all(page => api.listTaxonomyNodes({ ...page, signal })),
        analytics.loadTopicProgress({ signal })
      ]);
      if (current !== revision) return;
      groups = groupByDiscipline(nodes, snapshot, pg.cycle.getIds(currentUserId));
      renderSummary();
      renderList();
    } catch (error) {
      if (current !== revision) return;
      if (error.code === "AUTH_REQUIRED" || error.status === 401) showLogin();
      else list.replaceChildren(renderNotice("Não deu para carregar o progresso", "Tenta de novo quando a conexão firmar.",
        button("Tentar novamente", load, true)));
    } finally {
      if (current === revision) list.setAttribute("aria-busy", "false");
    }
  }

  function showLogin() {
    list.replaceChildren(renderNotice("Veja como você está em cada assunto", "Entre para acompanhar seu progresso salvo.",
      button("Entrar", () => pg.auth.openAuthModal(), true)));
  }

  doc.addEventListener("mh-auth-changed", load);
  root.addEventListener("pageshow", event => { if (event.persisted) load(); });
  load();
})(typeof window !== "undefined" ? window : globalThis);
