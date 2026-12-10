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

  function groupByDiscipline(nodes, disciplines, cycleIds) {
    const active = new Map(nodes.filter(node => node.is_active !== false && node.level === 1).map(node => [node.id, node]));
    const selected = cycleIds == null ? null : new Set(cycleIds);
    return disciplines.flatMap(discipline => {
      const node = active.get(discipline.id);
      if (!node || (selected && !selected.has(node.id))) return [];
      return discipline.topics.length ? [{ ...node, topics: discipline.topics }] : [];
    });
  }

  function summarize(topics) {
    const counts = Object.fromEntries(stages.map(level => [level, 0]));
    let review = 0;
    for (const topic of topics) {
      const level = stages.includes(topic.proficiency_level) ? topic.proficiency_level : "novo";
      counts[level]++;
      if (topic.needs_review) review++;
    }
    return {
      total: topics.length, mastered: counts.dominado + counts.perito, review,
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
  const { element: el, button, number, ICONS, applyDisciplineAvatar, disciplineInitials } = pg.uiKit;
  const ui = root.mhPapiragramUi;
  const api = root.mhPapiragramApi;
  const summaryHost = doc.getElementById("pg-topic-summary");
  const summaryCount = doc.getElementById("pg-topic-summary-count");
  const summaryBar = doc.getElementById("pg-topic-summary-bar");
  const legend = doc.getElementById("pg-topic-legend");
  const filters = [...doc.querySelectorAll("[data-progress-filter]")];
  const [allFilter, reviewFilter] = filters;
  const labels = new Map(analytics.levels.map(level => [level.id, level.label]));
  const target = parseTarget(root.location.search);
  const guide = doc.getElementById("pg-topic-guide");
  const guideLevels = doc.getElementById("pg-topic-guide-levels");
  const loading = [...list.children].map(node => node.cloneNode(true));
  const openIds = new Set();
  let filter = "all";
  let groups = [];
  let pendingTarget = Boolean(target.nodeId || target.disciplineId);
  let revision = 0;
  let controller;

  function guideText(level) {
    if (!level.attempts) return "Nenhuma questão respondida.";
    if (!level.days) return "A partir da primeira questão respondida.";
    const criteria = [number(level.attempts) + " tentativas em " + number(level.days) + " dias distintos"];
    if (level.span) criteria.push(number(level.span) + " dias entre a primeira e a última prática");
    if (level.coverage) criteria.push(number(level.coverage) + "% de cobertura");
    if (level.accuracy) criteria.push(number(level.accuracy) + "% de acerto nas últimas 10");
    return "Mínimo de " + new Intl.ListFormat("pt-BR").format(criteria) + ".";
  }

  ui.bindSubpageChrome();
  doc.getElementById("pg-topic-help").addEventListener("click", () => guide.showModal());
  for (const level of analytics.levels) {
    const row = el("li");
    row.append(charts.renderProficiencyBadge(level.id, { showLabel: true, size: 16 }), el("span", guideText(level)));
    guideLevels.append(row);
  }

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

  function masteryCount(summary) {
    return number(summary.mastered) + " de " + number(summary.total);
  }

  function renderSummary() {
    const summary = summarize(groups.flatMap(group => group.topics));
    summaryCount.textContent = masteryCount(summary) + " assuntos dominados";
    summaryBar.replaceChildren(bar(summary));
    legend.replaceChildren(...summary.segments.map(segment => {
      const item = el("li", labels.get(segment.level));
      item.dataset.level = segment.level;
      return item;
    }));
    reviewFilter.hidden = !summary.review;
    reviewFilter.textContent = "Revisar (" + number(summary.review) + ")";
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
    const text = el("div", null, "pg-topic-row-copy");
    const attempts = Number(topic.total_attempts) || 0;
    const metrics = attempts
      ? number(attempts) + (attempts === 1 ? " questão · " : " questões · ") + charts.percent(topic.accuracy_pct) + " de acerto"
      : "Nenhuma questão ainda";
    text.append(el("strong", topic.title || "Assunto"), el("small", metrics));
    const tags = el("div", null, "pg-topic-row-tags");
    tags.append(charts.renderProficiencyBadge(topic.proficiency_level, { showLabel: true, size: 14 }));
    if (topic.needs_review) tags.append(el("span", "Revisar", "pg-topic-review"));
    link.append(text, tags, ICONS.chevronRight());
    return link;
  }

  function renderDiscipline(group, topics) {
    const summary = summarize(group.topics);
    const section = el("details", null, "pg-progress-node pg-topic-discipline");
    section.dataset.disciplineId = group.id;
    section.open = openIds.has(group.id);
    const header = el("summary", null, "pg-topic-discipline-head");
    const avatar = el("span", disciplineInitials(group.name), "ig-avatar-inner pg-topic-avatar");
    avatar.setAttribute("aria-hidden", "true");
    applyDisciplineAvatar(avatar, group.slug || group.name, group.name, group.avatar_url);
    const copy = el("div", null, "pg-topic-discipline-copy");
    copy.append(el("strong", group.name), el("small", masteryCount(summary) + " dominados"));
    header.append(avatar, copy);
    if (summary.review) {
      const review = el("span", null, "pg-topic-review-dot");
      review.setAttribute("role", "img");
      review.setAttribute("aria-label", "Revisão pendente");
      header.append(review);
    }
    header.append(ICONS.chevronDown(), bar(summary));
    const rows = el("div", null, "pg-topic-rows");
    rows.append(...topics.map(renderTopic));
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
      list.replaceChildren(renderNotice("Ainda sem assuntos no ciclo", "Escolha suas matérias em Meu Ciclo no Feed."));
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
      if (!session?.userId) {
        showLogin();
        return;
      }
      const [nodes, snapshot] = await Promise.all([
        root.mhPapiragramStudy.all(page => api.listTaxonomyNodes({ ...page, signal })),
        analytics.loadTopicProgress({ signal })
      ]);
      if (current !== revision) return;
      groups = groupByDiscipline(nodes, snapshot, pg.cycle.getIds(session.userId));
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
