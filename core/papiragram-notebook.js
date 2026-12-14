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
    const onlyInProgress = filters?.status === "in_progress";
    const apiFilters = {
      disciplineId: filters?.disciplineId || null,
      priority: onlyInProgress ? null : (filters?.priority || null),
      nodeId: filters?.nodeId || null,
      onlyEvolving: onlyInProgress
    };
    return {
      shown: 0, answered: 0, recovered: 0, total: null,
      async nextPage() {
        if (exhausted) return [];
        const page = await api.getErrorNotebook({ ...apiFilters, before, limit: size || 20, includeCards: true });
        if (!page.success) throw Object.assign(new Error("Não deu para abrir a sessão."), { code: page.code });
        const rawItems = Array.isArray(page.items) ? page.items : [];
        const filtered = onlyInProgress
          ? rawItems.filter(item => Number(item?.consecutive_correct) === 1)
          : rawItems;
        if (this.total === null) {
          const serverFiltered = !onlyInProgress || rawItems.length === filtered.length;
          const baseTotal = serverFiltered && typeof page.total === "number" ? page.total : filtered.length;
          this.total = size ? Math.min(size, baseTotal) : baseTotal;
        }
        const last = rawItems.at(-1);
        exhausted = Boolean(size) || !page.has_more || !last;
        before = last ? { at: last.cursor_at, id: last.card_id } : null;
        const entries = [];
        for (const item of filtered) {
          if (!item.card || seen.has(item.card_id)) continue;
          if (root.Papiragram?.reports?.isCardDisputed?.(item.card_id)) continue;
          seen.add(item.card_id);
          entries.push({ card: item.card, errorEntry: item });
        }
        return entries;
      }
    };
  }

  function appendFormattedInline(target, rawText) {
    const clean = String(rawText || "").replace(/\s+/g, " ").trim();
    if (!clean) return;
    if (typeof root.Papiragram?.appendInlineBold === "function") {
      root.Papiragram.appendInlineBold(target, clean);
      return;
    }
    target.textContent = clean.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1");
  }

  function create({ host, api, analytics, charts, ui, startSession, initialNodeId }) {
    const { element: el, actionButton, chipBar, nativeHeader, ICONS } = ui;
    const number = value => (Number(value) || 0).toLocaleString("pt-BR");
    const pageSize = 20;
    let filters = { disciplineId: null, priority: null, status: null, nodeId: initialNodeId || null };
    let account = null;
    let generation = 0;
    let historyGeneration = 0;
    let pendingCursor = null;
    let historyCursor = null;
    let historyLoaded = false;
    let opened = false;
    let lastTotals = null;
    let availableDisciplines = [];
    let observedPriorities = new Set();
    let currentPendingCount = 0;
    let onBackHandler = null;

    const header = typeof nativeHeader === "function"
      ? nativeHeader({
          title: "Caderno de Erros",
          headingTag: "h1",
          leftAction: { ariaLabel: "Voltar", onClick: () => onBackHandler?.() }
        })
      : (() => {
          const h = el("header", null, "pg-native-header");
          const left = el("div", null, "pg-native-header-slot");
          const btn = el("button", "<", "pg-circle-btn");
          btn.type = "button";
          btn.addEventListener("click", () => onBackHandler?.());
          left.append(btn);
          const right = el("div", null, "pg-native-header-slot");
          right.setAttribute("aria-hidden", "true");
          h.append(left, el("h1", "Caderno de Erros", "pg-native-header-title"), right);
          h.leftBtn = btn;
          return h;
        })();
    const backBtn = header.leftBtn;
    if (backBtn) backBtn.hidden = true;

    const scrollBody = el("div", null, "pg-notebook-scroll");

    // Resumo plano de Recuperação (padrão Progresso)
    const hero = el("section", null, "pg-topic-summary-flat pg-notebook-summary-flat");
    hero.setAttribute("aria-label", "Resumo de recuperação");

    const heroHead = el("div", null, "pg-section-head");
    heroHead.append(el("h2", "Recuperação"));

    const rateRow = el("div", null, "pg-insight-row");
    const heroRate = el("strong", "0%", "pg-insight-val");
    heroRate.setAttribute("role", "status");
    rateRow.append(el("span", "Taxa de recuperação", "pg-insight-label"), heroRate);

    const pendingRow = el("div", null, "pg-insight-row");
    const kpiPendingVal = el("strong", "0", "pg-insight-val");
    pendingRow.append(el("span", "Pendentes", "pg-insight-label"), kpiPendingVal);

    const resolvedRow = el("div", null, "pg-insight-row");
    const kpiResolvedVal = el("strong", "0 de 0", "pg-insight-val");
    resolvedRow.append(el("span", "Superados", "pg-insight-label"), kpiResolvedVal);

    const heroBarWrap = el("div", null, "pg-topic-summary-bar-wrap");
    const ruleNote = el("p", "Acerte 2 vezes seguidas ou 1 vez após 24h para superar.", "pg-notebook-rule");

    function begin(size) {
      startSession({ ...filters }, size);
    }

    const recovery = typeof actionButton === "function"
      ? actionButton({ label: "Sessão de Recuperação (5 questões)", variant: "primary", brand: true, fullWidth: true, disabled: true, onClick: () => begin(5) })
      : ui.button("Sessão de Recuperação (5 questões)", () => begin(5), true);
    const full = typeof actionButton === "function"
      ? actionButton({ label: "Revisar todas (0)", variant: "secondary", fullWidth: true, disabled: true, onClick: () => begin(null) })
      : ui.button("Revisar todas (0)", () => begin(null));

    const actions = el("div", null, "pg-notebook-actions");
    actions.append(recovery, full);
    hero.append(heroHead, rateRow, pendingRow, resolvedRow, heroBarWrap, ruleNote, actions);

    const divAfterHero = el("div", null, "pg-section-divider");
    divAfterHero.setAttribute("aria-hidden", "true");

    // Filtros em Chips (sem <select>)
    const filtersSection = el("section", null, "pg-notebook-filters-sec");
    filtersSection.setAttribute("aria-label", "Filtros do Caderno de Erros");
    const filtersHead = el("div", null, "pg-section-head");
    filtersHead.append(el("h2", "Filtros"));
    const priorityBarSlot = el("div", null, "pg-notebook-filter-row");
    const disciplineBarSlot = el("div", null, "pg-notebook-filter-row");

    const scope = typeof actionButton === "function"
      ? actionButton({
          label: "Limpar filtro de tópico",
          variant: "text",
          fullWidth: false,
          onClick: () => {
            filters.nodeId = null;
            scope.hidden = true;
            loadPending();
          }
        })
      : ui.button("Limpar filtro de tópico", () => {
          filters.nodeId = null;
          scope.hidden = true;
          loadPending();
        });
    scope.hidden = true;
    filtersSection.append(filtersHead, priorityBarSlot, disciplineBarSlot, scope);

    const divAfterFilters = el("div", null, "pg-section-divider");
    divAfterFilters.setAttribute("aria-hidden", "true");

    // Seção de pendentes
    const pendingSec = el("section", null, "pg-notebook-list-sec");
    const pendingHead = el("div", null, "pg-section-head");
    const pendingCountEl = el("span", "", "pg-section-sub");
    pendingCountEl.setAttribute("role", "status");
    pendingHead.append(el("h2", "Questões pendentes"), pendingCountEl);

    const list = el("div", null, "pg-notebook-items");
    const more = typeof actionButton === "function"
      ? actionButton({ label: "Carregar mais pendentes", variant: "secondary", fullWidth: true, onClick: () => loadPending(true) })
      : ui.button("Carregar mais pendentes", () => loadPending(true));
    more.hidden = true;
    const moreWrap = el("div", null, "pg-notebook-more");
    moreWrap.append(more);
    pendingSec.append(pendingHead, list, moreWrap);

    const divReviews = el("div", null, "pg-section-divider");
    divReviews.setAttribute("aria-hidden", "true");

    // Revisões programadas
    const reviews = el("section", null, "pg-notebook-list-sec");
    const reviewsHead = el("div", null, "pg-section-head");
    reviewsHead.append(el("h2", "Revisões programadas"));
    const reviewList = el("div", null, "pg-notebook-items");
    reviews.append(reviewsHead, reviewList);

    const divHistory = el("div", null, "pg-section-divider");
    divHistory.setAttribute("aria-hidden", "true");

    // Histórico de erros superados
    const history = el("details", null, "pg-notebook-history");
    const historySummary = el("summary", null, "pg-notebook-history-head");
    historySummary.append(el("span", "Erros superados", "pg-notebook-history-title"));
    if (ICONS?.chevronDown) {
      const chev = el("span", null, "pg-native-disclosure-chevron");
      chev.setAttribute("aria-hidden", "true");
      chev.append(ICONS.chevronDown());
      historySummary.append(chev);
    }
    const historyBody = el("div", null, "pg-notebook-history-body");
    const historyStatus = el("p", null, "pg-notebook-copy");
    historyStatus.setAttribute("role", "status");
    const historyList = el("div", null, "pg-notebook-items");
    const historyMore = typeof actionButton === "function"
      ? actionButton({ label: "Ver mais superados", variant: "secondary", fullWidth: true, onClick: () => loadHistory(true) })
      : ui.button("Ver mais superados", () => loadHistory(true));
    historyMore.hidden = true;
    historyBody.append(historyStatus, historyList, historyMore);
    history.append(historySummary, historyBody);

    function renderRecoveryBar(pct) {
      const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
      const track = el("div", null, "pg-topic-segments");
      track.setAttribute("role", "img");
      track.setAttribute("aria-label", charts.percent(clamped) + " dos erros superados");
      if (clamped > 0) {
        const part = el("span");
        part.dataset.level = "dominado";
        part.style.inlineSize = clamped + "%";
        track.append(part);
      }
      return track;
    }

    function renderPriorityChips() {
      const activeValue = filters.status === "in_progress" ? "in_progress" : (filters.priority || "");
      const items = [
        { id: "", label: "Todas" },
        { id: "P3", label: "Alta prioridade (P3)" },
        { id: "in_progress", label: "Em evolução (1/2)" }
      ];
      if (observedPriorities.has("P2") || activeValue === "P2") {
        items.push({ id: "P2", label: "Prioridade P2" });
      }
      if (observedPriorities.has("P1") || activeValue === "P1") {
        items.push({ id: "P1", label: "Prioridade P1" });
      }
      const bar = chipBar({
        items,
        value: activeValue,
        ariaLabel: "Filtrar por prioridade ou progresso",
        onSelect: val => {
          if (val === "in_progress") {
            filters.status = "in_progress";
            filters.priority = null;
          } else {
            filters.status = null;
            filters.priority = val || null;
          }
          renderPriorityChips();
          loadPending();
        }
      });
      priorityBarSlot.replaceChildren(bar);
    }

    function renderDisciplineChips() {
      const items = [{ id: "", label: "Todas as matérias" }];
      for (const d of availableDisciplines) {
        items.push({ id: d.id, label: d.name });
      }
      if (filters.disciplineId && !availableDisciplines.some(d => d.id === filters.disciplineId)) {
        items.push({ id: filters.disciplineId, label: "Disciplina selecionada" });
      }
      if (items.length <= 1) {
        disciplineBarSlot.hidden = true;
        disciplineBarSlot.replaceChildren();
        return;
      }
      disciplineBarSlot.hidden = false;
      const bar = chipBar({
        items,
        value: filters.disciplineId || "",
        ariaLabel: "Filtrar por disciplina",
        onSelect: val => {
          filters.disciplineId = val || null;
          renderDisciplineChips();
          loadPending();
        }
      });
      disciplineBarSlot.replaceChildren(bar);
    }

    function softPill(label, level) {
      const pill = el("span", label, "pg-soft-pill");
      if (level) pill.setAttribute("data-level", level);
      return pill;
    }

    function priorityLevel(tier) {
      if (tier === "P3") return "novo";
      if (tier === "P2") return "consolidacao";
      if (tier === "P1") return "descoberta";
      return "";
    }

    function cardRow(item) {
      const row = el("article", null, "pg-notebook-row");
      const meta = el("div", null, "pg-notebook-row-meta");

      if (item.discipline_name) {
        meta.append(softPill(item.discipline_name, "descoberta"));
      }
      const stats = analytics.getTopicStats(item.node_id);
      if (stats) {
        meta.append(charts.renderProficiencyBadge(stats.proficiency_level, { showLabel: true, size: 14 }));
      }
      if (item.priority_tier) {
        meta.append(softPill(item.priority_tier, priorityLevel(item.priority_tier)));
      }
      const mistakesCount = Number(item.mistakes) || 1;
      meta.append(softPill(number(mistakesCount) + (mistakesCount === 1 ? " erro" : " erros")));

      const topicTitle = el("h3", item.topic_title || "Assunto", "pg-notebook-row-title");
      const promptEl = el("p", null, "pg-notebook-row-prompt");
      appendFormattedInline(promptEl, item.prompt || "Questão do tópico");

      const foot = el("div", null, "pg-notebook-row-foot");
      const resolved = Boolean(item.resolved_at);
      const hits = resolved ? 2 : (Number(item.consecutive_correct) === 1 ? 1 : 0);

      const steps = el("div", null, "pg-notebook-steps");
      steps.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 2; i++) {
        const step = el("span", null, "pg-notebook-step" + (i < hits ? " is-done" : ""));
        steps.append(step);
      }

      const footCopy = el("span", null, "pg-notebook-foot-copy");
      if (resolved) {
        footCopy.append(
          el("strong", "Superado", "pg-notebook-step-label is-done"),
          el("span", " · 2 acertos seguidos ou 1 após 24h", "pg-notebook-step-hint")
        );
      } else {
        footCopy.append(
          el("strong", hits + "/2 acertos seguidos", "pg-notebook-step-label" + (hits > 0 ? " is-active" : "")),
          el("span", " · ou 1 acerto após 24h", "pg-notebook-step-hint")
        );
      }
      foot.append(steps, footCopy);

      row.append(meta, topicTitle, promptEl, foot);
      return row;
    }

    function syncActionButtons(count) {
      currentPendingCount = Math.max(0, Number(count) || 0);
      const labelFull = "Revisar todas (" + number(currentPendingCount) + ")";
      full.textContent = labelFull;
      recovery.disabled = currentPendingCount === 0;
      full.disabled = currentPendingCount === 0;
    }

    function renderAnalytics(snapshot) {
      if (!snapshot) {
        heroRate.textContent = "—";
        heroBarWrap.replaceChildren(renderRecoveryBar(0));
        kpiPendingVal.textContent = "—";
        kpiResolvedVal.textContent = "—";
        reviewList.replaceChildren(el("p", "Carregando revisões…", "pg-notebook-empty-inline"));
        return;
      }
      const stats = snapshot?.retention?.error_notebook;
      const totals = stats ? [stats.total_logged, stats.resolved_count].join("/") : null;
      if (lastTotals !== null && totals !== lastTotals) {
        historyLoaded = false;
        loadPending();
        if (history.open) loadHistory();
      }
      lastTotals = totals;

      const totalLogged = Number(stats?.total_logged || 0);
      const resolvedCount = Number(stats?.resolved_count || 0);
      const pendingCount = stats?.pending_count != null
        ? Math.max(0, Number(stats.pending_count) || 0)
        : Math.max(0, totalLogged - resolvedCount);
      const recoveryPct = stats?.recovery_rate_pct != null
        ? Number(stats.recovery_rate_pct) || 0
        : (totalLogged > 0 ? (resolvedCount / totalLogged) * 100 : 0);

      heroRate.textContent = charts.percent(recoveryPct);
      heroBarWrap.replaceChildren(renderRecoveryBar(recoveryPct));
      kpiPendingVal.textContent = number(pendingCount);
      kpiResolvedVal.textContent = number(resolvedCount) + " de " + number(totalLogged);

      const queue = dueReviews(snapshot);
      reviewList.replaceChildren();
      if (!queue.length) {
        reviewList.append(el("p", "Nenhum tópico com revisão vencida agora.", "pg-notebook-empty-inline"));
        return;
      }
      for (const topic of queue) {
        const row = el("article", null, "pg-notebook-row pg-notebook-review-row");
        const meta = el("div", null, "pg-notebook-row-meta");
        if (topic.discipline) meta.append(softPill(topic.discipline, "descoberta"));
        meta.append(charts.renderProficiencyBadge(topic.proficiency_level, { showLabel: true, size: 14 }));
        if (topic.priority_tier) meta.append(softPill(topic.priority_tier, priorityLevel(topic.priority_tier)));
        const link = el("a", "Revisar tópico", "pg-btn pg-btn--secondary pg-notebook-review-link");
        link.href = "reels.html?" + new URLSearchParams({ topico: topic.node_id });
        link.setAttribute("aria-label", "Revisar tópico " + topic.title);
        row.append(meta, el("h3", topic.title, "pg-notebook-row-title"), link);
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
        pendingCountEl.textContent = "Carregando…";
        syncActionButtons(0);
      }
      more.hidden = true;
      try {
        const onlyInProgress = filters.status === "in_progress";
        const result = await api.getErrorNotebook({
          disciplineId: filters.disciplineId,
          priority: onlyInProgress ? null : filters.priority,
          nodeId: filters.nodeId,
          onlyEvolving: onlyInProgress,
          limit: pageSize,
          before: pendingCursor
        });
        if (generation !== request || !opened) return;
        if (!result.success) throw new Error("Caderno indisponível.");

        if (!append && Array.isArray(result.disciplines)) {
          availableDisciplines = result.disciplines;
          renderDisciplineChips();
        }
        for (const item of result.items || []) {
          if (item?.priority_tier) observedPriorities.add(item.priority_tier);
        }
        renderPriorityChips();

        const rawItems = result.items || [];
        const visibleItems = onlyInProgress
          ? rawItems.filter(item => Number(item?.consecutive_correct) === 1)
          : rawItems;
        const serverFiltered = !onlyInProgress || rawItems.length === visibleItems.length;
        const totalCount = serverFiltered && typeof result.total === "number"
          ? Number(result.total || 0)
          : visibleItems.length;

        pendingCountEl.textContent = totalCount === 1 ? "1 pendente" : number(totalCount) + " pendentes";
        if (!append && !visibleItems.length) {
          const empty = el("div", null, "ig-empty-card pg-topic-notice pg-notebook-empty");
          empty.append(
            el("h3", "Nenhum erro pendente neste filtro"),
            el("p", onlyInProgress
              ? "Nenhuma questão com 1 acerto seguido no momento."
              : "Tudo em dia por aqui. Ajuste os filtros ou volte para treinar.")
          );
          list.replaceChildren(empty);
        } else {
          list.append(...visibleItems.map(cardRow));
        }

        syncActionButtons(totalCount);
        pendingCursor = serverFiltered ? cursor(result) : null;
        more.hidden = !pendingCursor;
      } catch (_) {
        if (generation !== request || !opened) return;
        pendingCountEl.textContent = "Erro ao carregar";
        const errBox = el("div", null, "ig-empty-card pg-topic-notice pg-notebook-empty");
        errBox.append(
          el("h3", "Não deu para carregar seus erros"),
          el("p", "Confira a conexão e tente de novo."),
          typeof actionButton === "function"
            ? actionButton({ label: "Tentar de novo", variant: "primary", onClick: () => loadPending(append) })
            : ui.button("Tentar de novo", () => loadPending(append), true)
        );
        list.replaceChildren(errBox);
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
        historyStatus.textContent = result.total
          ? number(result.total) + (result.total === 1 ? " erro superado" : " erros superados")
          : "Seus primeiros erros superados aparecem aqui.";
        historyCursor = cursor(result);
        historyMore.hidden = !historyCursor;
        historyLoaded = true;
      } catch (_) {
        if (request !== historyGeneration || !opened) return;
        historyStatus.textContent = "O histórico não carregou.";
        historyList.replaceChildren(
          typeof actionButton === "function"
            ? actionButton({ label: "Tentar de novo", variant: "secondary", fullWidth: false, onClick: () => loadHistory() })
            : ui.button("Tentar de novo", () => loadHistory())
        );
      }
    }

    history.addEventListener("toggle", () => { if (history.open && opened && !historyLoaded) loadHistory(); });
    root.addEventListener("papiragram:analytics-updated", event => { if (opened) renderAnalytics(event.detail); });

    scrollBody.append(hero, divAfterHero, filtersSection, divAfterFilters, pendingSec, divReviews, reviews, divHistory, history);
    host.append(header, scrollBody);

    function open(userId, nextFilters, { backLabel = "Treinar", onBack = null } = {}) {
      if (account !== userId) {
        account = userId;
        filters = { disciplineId: null, priority: null, status: null, nodeId: initialNodeId || null };
        availableDisciplines = [];
        observedPriorities = new Set();
        history.open = false;
      }
      onBackHandler = typeof onBack === "function" ? onBack : null;
      if (backBtn) {
        backBtn.hidden = !onBackHandler;
        if (onBackHandler) {
          const label = backLabel || "Treinar";
          backBtn.setAttribute("aria-label", "Voltar para " + label);
        }
      }
      if (nextFilters) filters = { ...filters, ...nextFilters };
      scope.hidden = !filters.nodeId;
      renderPriorityChips();
      renderDisciplineChips();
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
