(function (root) {
  "use strict";

  function progressLabel(entry) {
    if (entry?.resolved_at) return "Superado · 2 acertos ou 1 após 24h";
    const hits = Number(entry?.consecutive_correct) === 1 ? 1 : 0;
    return hits + "/2 acertos seguidos ou 1 após 24h";
  }

  function dueReviews(snapshot) {
    const priority = { P1: 1, P2: 2, P3: 3 };
    return (snapshot?.disciplines || []).flatMap(discipline => discipline.topics
      .filter(topic => topic.needs_review && ["dominado", "perito"].includes(topic.proficiency_level))
      .map(topic => ({ ...topic, discipline: discipline.name })))
      .sort((a, b) => (priority[a.priority_tier] || 3) - (priority[b.priority_tier] || 3) ||
        String(a.last_seen_at).localeCompare(String(b.last_seen_at)));
  }

  function createSession(api, filters, size) {
    let before = null;
    let exhausted = false;
    const seen = new Set();
    return {
      shown: 0, answered: 0, recovered: 0, total: null,
      async nextPage() {
        if (exhausted) return [];
        const page = await api.getErrorNotebook({ ...filters, before, limit: size || 20, includeCards: true });
        if (!page.success) throw Object.assign(new Error("Não deu para abrir a sessão."), { code: page.code });
        if (this.total === null) this.total = size ? Math.min(size, page.total) : page.total;
        const last = page.items.at(-1);
        exhausted = Boolean(size) || !page.has_more || !last;
        before = last ? { at: last.cursor_at, id: last.card_id } : null;
        const entries = [];
        for (const item of page.items) {
          if (!item.card || seen.has(item.card_id)) continue;
          if (root.Papiragram?.reports?.isCardDisputed?.(item.card_id)) continue;
          seen.add(item.card_id);
          entries.push({ card: item.card, errorEntry: item });
        }
        return entries;
      }
    };
  }

  function create({ host, api, analytics, charts, ui, startSession, initialNodeId }) {
    const { element: el, button } = ui;
    const number = value => (Number(value) || 0).toLocaleString("pt-BR");
    const pageSize = 20;
    let filters = { disciplineId: null, priority: null, nodeId: initialNodeId || null };
    let account = null;
    let generation = 0;
    let historyGeneration = 0;
    let pendingCursor = null;
    let historyCursor = null;
    let historyLoaded = false;
    let opened = false;
    let lastTotals = null;

    function section(title) {
      const block = el("section", null, "pg-progress-card pg-notebook-section");
      block.append(el("h2", title));
      return block;
    }

    function selectField(label, defaultItem, options) {
      const field = el("label", label);
      const select = el("select", null, "pg-notebook-select");
      fillSelect(select, defaultItem, options);
      field.append(select);
      return { field, select };
    }

    function fillSelect(select, defaultItem, options, value = "") {
      select.replaceChildren(...[[defaultItem, ""], ...options].map(([name, id]) => {
        const option = el("option", name);
        option.value = id;
        return option;
      }));
      select.value = value || "";
    }

    const backBtn = el("button", null, "pg-btn pg-btn--text");
    backBtn.type = "button";
    backBtn.hidden = true;
    let onBackHandler = null;
    backBtn.addEventListener("click", () => onBackHandler?.());
    const title = el("h1", "Caderno de Erros");
    const rate = el("p", null, "pg-notebook-copy");
    rate.setAttribute("role", "status");
    const intro = el("header", null, "pg-notebook-intro");
    intro.append(backBtn, title, rate);

    const pending = section("Pendentes de correção");
    const info = el("p", "Acerte duas vezes seguidas ou acerte depois de 24 horas do último erro.", "pg-notebook-copy");
    const fields = el("div", null, "pg-notebook-filters");
    const discipline = selectField("Disciplina", "Todas", []);
    const priority = selectField("Prioridade", "Todas", [["P1", "P1"], ["P2", "P2"], ["P3", "P3"]]);
    fields.append(discipline.field, priority.field);
    const scope = button("Limpar filtro de tópico", () => {
      filters.nodeId = null;
      scope.hidden = true;
      loadPending();
    });
    scope.className = "pg-pill-btn";
    const total = el("p", null, "pg-notebook-copy");
    total.setAttribute("role", "status");

    function begin(size) {
      startSession({ ...filters }, size);
    }

    const recovery = button("Sessão de Recuperação (5 questões)", () => begin(5), true);
    const full = button("Sessão Completa", () => begin(null));
    full.className = "pg-pill-btn";
    const actions = el("div", null, "pg-notebook-actions");
    actions.append(recovery, full);
    const list = el("div", null, "pg-notebook-items");
    const more = button("Ver mais pendentes", () => loadPending(true));
    more.className = "pg-pill-btn";
    pending.append(info, fields, scope, total, actions, list, more);

    const reviews = section("Revisões programadas");
    const reviewList = el("div", null, "pg-notebook-items");
    reviews.append(reviewList);

    const history = el("details", null, "pg-progress-card pg-notebook-section pg-notebook-history");
    history.append(el("summary", "Erros superados"));
    const historyStatus = el("p", null, "pg-notebook-copy");
    historyStatus.setAttribute("role", "status");
    const historyList = el("div", null, "pg-notebook-items");
    const historyMore = button("Ver mais superados", () => loadHistory(true));
    historyMore.className = "pg-pill-btn";
    historyMore.hidden = true;
    history.append(historyStatus, historyList, historyMore);

    function cardRow(item) {
      const row = el("article", null, "pg-progress-node pg-notebook-row");
      const title = el("h3", item.topic_title);
      const tags = el("div", null, "pg-analytics-topic-tags");
      const stats = analytics.getTopicStats(item.node_id);
      if (stats) tags.append(charts.renderProficiencyBadge(stats.proficiency_level, { showLabel: true, size: 18 }));
      tags.append(el("span", item.priority_tier, "pg-pill-badge"),
        el("span", number(item.mistakes) + (item.mistakes === 1 ? " erro" : " erros"), "pg-analytics-tag"));
      row.append(title, el("small", item.discipline_name), tags,
        el("p", item.prompt || "Questão do tópico"), el("strong", progressLabel(item), "pg-notebook-progress"));
      return row;
    }

    function renderAnalytics(snapshot) {
      const stats = snapshot?.retention?.error_notebook;
      const totals = stats ? [stats.total_logged, stats.resolved_count].join("/") : null;
      if (lastTotals !== null && totals !== lastTotals) {
        historyLoaded = false;
        loadPending();
        if (history.open) loadHistory();
      }
      lastTotals = totals;
      rate.textContent = stats ? charts.percent(stats.recovery_rate_pct) + " de recuperação · " +
        number(stats.resolved_count) + " de " + number(stats.total_logged) + " erros superados" : "";
      const queue = dueReviews(snapshot);
      reviewList.replaceChildren();
      if (!queue.length) {
        reviewList.append(el("p", "Nenhum tópico com revisão vencida agora.", "pg-notebook-copy"));
        return;
      }
      for (const topic of queue) {
        const row = el("article", null, "pg-progress-node pg-notebook-row");
        const link = el("a", "Revisar tópico", "pg-pill-btn");
        link.href = "reels.html?" + new URLSearchParams({ topico: topic.node_id });
        link.setAttribute("aria-label", "Revisar tópico " + topic.title);
        const badges = el("div", null, "pg-analytics-topic-tags");
        badges.append(charts.renderProficiencyBadge(topic.proficiency_level, { showLabel: true, size: 18 }),
          el("span", topic.priority_tier, "pg-pill-badge"));
        row.append(el("h3", topic.title), el("small", topic.discipline), badges, link);
        reviewList.append(row);
      }
    }

    function cursor(data) {
      const last = data.has_more && data.items.at(-1);
      return last ? { at: last.cursor_at, id: last.card_id } : null;
    }

    async function loadPending(append = false) {
      const request = ++generation;
      if (!append) {
        pendingCursor = null;
        list.replaceChildren();
        total.textContent = "Buscando seus erros…";
        recovery.disabled = full.disabled = true;
      }
      more.hidden = true;
      try {
        const result = await api.getErrorNotebook({ ...filters, limit: pageSize, before: pendingCursor });
        if (generation !== request || !opened) return;
        if (!result.success) throw new Error("Caderno indisponível.");
        const options = result.disciplines.map(d => [d.name, d.id]);
        if (filters.disciplineId && !result.disciplines.some(d => d.id === filters.disciplineId)) {
          options.push(["Disciplina selecionada", filters.disciplineId]);
        }
        fillSelect(discipline.select, "Todas", options, filters.disciplineId);
        total.textContent = result.total === 1 ? "1 questão pendente" : number(result.total) + " questões pendentes";
        if (!result.total) list.replaceChildren(el("p", "Nenhum erro pendente nestes filtros.", "pg-notebook-copy"));
        else list.append(...result.items.map(cardRow));
        [recovery, full].forEach(control => { control.disabled = !result.total; });
        pendingCursor = cursor(result);
        more.hidden = !pendingCursor;
      } catch (_) {
        if (generation !== request || !opened) return;
        total.replaceChildren("Não deu para carregar seus erros. Confira a conexão e tente de novo. ",
          button("Tentar de novo", () => loadPending(append)));
      }
    }

    async function loadHistory(append = false) {
      const request = ++historyGeneration;
      historyMore.hidden = true;
      historyStatus.textContent = "Buscando erros superados…";
      try {
        const result = await api.getErrorNotebook({ resolved: true, limit: pageSize, before: append ? historyCursor : null });
        if (request !== historyGeneration || !opened) return;
        if (!result.success) throw new Error("Histórico indisponível.");
        if (!append) historyList.replaceChildren();
        historyList.append(...result.items.map(cardRow));
        historyStatus.textContent = result.total ? number(result.total) + " no histórico" : "Seus primeiros erros superados aparecem aqui.";
        historyCursor = cursor(result);
        historyMore.hidden = !historyCursor;
        historyLoaded = true;
      } catch (_) {
        if (request !== historyGeneration || !opened) return;
        historyStatus.textContent = "O histórico não carregou.";
        historyList.replaceChildren(button("Tentar de novo", () => loadHistory()));
      }
    }

    discipline.select.addEventListener("change", () => { filters.disciplineId = discipline.select.value || null; loadPending(); });
    priority.select.addEventListener("change", () => { filters.priority = priority.select.value || null; loadPending(); });
    history.addEventListener("toggle", () => { if (history.open && opened && !historyLoaded) loadHistory(); });
    root.addEventListener("papiragram:analytics-updated", event => { if (opened) renderAnalytics(event.detail); });
    host.append(intro, pending, reviews, history);

    function open(userId, nextFilters, { backLabel = "Voltar", onBack = null } = {}) {
      if (account !== userId) {
        account = userId;
        filters = { disciplineId: null, priority: null, nodeId: initialNodeId || null };
        history.open = false;
      }
      onBackHandler = typeof onBack === "function" ? onBack : null;
      backBtn.hidden = !onBackHandler;
      if (onBackHandler) {
        backBtn.textContent = "< " + backLabel;
        backBtn.setAttribute("aria-label", "Voltar para " + backLabel);
      }
      if (nextFilters) filters = { ...filters, ...nextFilters };
      priority.select.value = filters.priority || "";
      scope.hidden = !filters.nodeId;
      opened = true;
      lastTotals = null;
      host.hidden = false;
      historyLoaded = false;
      historyList.replaceChildren();
      renderAnalytics(analytics.getSnapshot());
      loadPending();
      if (history.open) loadHistory();
    }

    function close() {
      generation++;
      historyGeneration++;
      opened = false;
      host.hidden = true;
    }

    return { open, close };
  }

  const notebook = Object.freeze({ create, createSession, dueReviews, progressLabel });
  if (typeof module === "object" && module.exports) module.exports = notebook;
  else root.Papiragram = Object.assign(root.Papiragram || {}, { notebook });
})(typeof window !== "undefined" ? window : globalThis);
