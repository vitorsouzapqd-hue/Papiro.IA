(function (root) {
  "use strict";

  const SOURCE_OPTIONS = [
    { id: "misto", label: "Misto" },
    { id: "ineditas", label: "Só inéditas" },
    { id: "pontos_fracos", label: "Meus pontos fracos" }
  ];

  const TIMER_OPTIONS = [
    { id: "free", label: "Livre" },
    { id: "exam", label: "Estimado" },
    { id: "manual", label: "Manual" }
  ];

  const TIER_OPTIONS = [
    { id: "N1", label: "N1 · Fixação" },
    { id: "N2", label: "N2 · Atenção" },
    { id: "N3", label: "N3 · Caso Concreto" }
  ];

  function buildCatalogFallback(getDisciplines, study) {
    const rawDiscs = typeof getDisciplines === "function" ? getDisciplines() : [];
    const topics = study?.allTopics?.() || study?.topics?.() || [];
    const byDisc = new Map();
    const topicMap = new Map();

    for (const d of rawDiscs) {
      byDisc.set(d.id, {
        id: d.id,
        name: d.name || "Disciplina",
        topics: Array.isArray(d.topics)
          ? d.topics.map(t => {
              const item = { id: t.node_id || t.id, name: t.title || t.name || "Assunto", discipline_id: d.id };
              topicMap.set(item.id, item);
              return item;
            })
          : []
      });
    }

    for (const t of topics) {
      const id = t.node_id || t.id;
      const dId = t.discipline_id;
      if (!id || !dId) continue;
      if (!byDisc.has(dId)) {
        byDisc.set(dId, { id: dId, name: study?.node?.(dId)?.name || "Disciplina", topics: [] });
      }
      if (!topicMap.has(id)) {
        const item = { id, name: t.name || t.title || "Assunto", discipline_id: dId };
        topicMap.set(id, item);
        byDisc.get(dId).topics.push(item);
      }
    }

    return { disciplines: [...byDisc.values()], topicMap };
  }

  function buildSetupModule({ ui, uiKit, dialog, api, charts, engine, getProfile, onStart, onResumeSaved, onDiscardSaved, onOpenReport, onBackToFeed, onShareConfigLink, onOpenSharedToken, onDiscardShared }) {
    const { element: el } = ui;
    const openDialog = dialog || ui?.dialog || root.mhPapiragramUi?.dialog;
    const ICONS = uiKit?.ICONS || {};
    const number = uiKit?.number || (v => String(v ?? 0));

    let stockTimer = null;
    let stockGeneration = 0;
    let historyPanel;
    let openLinkOptions;

    function createDefaultConfig() {
      return {
        disciplineIds: new Set(),
        nodeIds: new Set(),
        bancas: new Set(),
        cognitiveTiers: new Set(),
        sourceMode: "misto",
        quantity: 20,
        timerMode: "free",
        manualMinutes: 30
      };
    }

    function summarizeSelection(config, catalog) {
      const discs = config.disciplineIds.size;
      const nodes = config.nodeIds.size;
      if (!discs && !nodes) return "Todas as matérias e assuntos";
      const discNames = (catalog?.disciplines || [])
        .filter(d => config.disciplineIds.has(d.id))
        .map(d => d.name);
      const parts = [];
      if (discNames.length) {
        parts.push(discNames.length === 1 ? discNames[0] : number(discNames.length) + " matérias");
      }
      if (nodes) {
        parts.push(number(nodes) + (nodes === 1 ? " assunto" : " assuntos"));
      }
      return parts.join(" + ");
    }

    function buildChipsRow(options, isSelected, onToggle, ariaLabel) {
      return uiKit.chipBar({
        items: options,
        isSelected,
        onSelect: onToggle,
        ariaLabel,
        flush: true
      });
    }

    function buildFilterPayload(config) {
      return {
        disciplineIds: [...config.disciplineIds],
        nodeIds: [...config.nodeIds],
        bancas: [...config.bancas],
        cognitiveTiers: [...config.cognitiveTiers],
        sourceMode: config.sourceMode
      };
    }

    const EXAM_TITLES_KEY = "mh-estudos-papiragram-mock-exam-titles-v1";

    function readExamTitles() {
      try {
        const raw = root.localStorage?.getItem(EXAM_TITLES_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
      } catch (_) {
        return {};
      }
    }

    function getExamTitle(examId, fallback) {
      if (!examId) return fallback;
      const custom = readExamTitles()[examId];
      return typeof custom === "string" && custom.trim() ? custom.trim() : fallback;
    }

    function setExamTitle(examId, nextTitle) {
      if (!examId) return;
      const titles = readExamTitles();
      const cleaned = String(nextTitle || "").trim();
      if (cleaned) titles[examId] = cleaned;
      else delete titles[examId];
      try {
        root.localStorage?.setItem(EXAM_TITLES_KEY, JSON.stringify(titles));
      } catch (_) {}
    }

    function openRenameModal(item, defaultTitle, titleEl) {
      const modal = uiKit.bottomSheet({
        title: "Renomear simulado",
        subtitle: "Deixe em branco para usar o nome padrão."
      });
      const searchBox = el("div", null, "pg-native-search");
      const input = el("input", null, "pg-native-search-input");
      input.type = "text";
      input.maxLength = 60;
      input.placeholder = defaultTitle;
      input.value = getExamTitle(item.id, "") || "";
      input.setAttribute("aria-label", "Nome do simulado");
      searchBox.append(input);
      modal.body.append(searchBox);

      const submit = () => {
        setExamTitle(item.id, input.value);
        titleEl.textContent = getExamTitle(item.id, defaultTitle);
        modal.close();
      };
      input.addEventListener("keydown", event => {
        if (event.key === "Enter") {
          event.preventDefault();
          submit();
        }
      });

      const cancelBtn = uiKit.actionButton({ label: "Cancelar", variant: "text", onClick: () => modal.close() });
      const saveBtn = uiKit.actionButton({ label: "Salvar", variant: "primary", className: "pg-nf-apply", onClick: submit });
      modal.footer.append(cancelBtn, saveBtn);
      modal.open();
      setTimeout(() => { input.focus?.(); input.select?.(); }, 40);
    }

    function updateHistory(history) {
      if (!historyPanel) return;
      if (!Array.isArray(history) || !history.length) {
        const status = history === null ? "Carregando histórico…"
          : history === false ? "Não deu para carregar o histórico agora."
            : "Seu primeiro simulado concluído aparece aqui.";
        historyPanel.replaceChildren(el("p", status, "pg-notebook-copy pg-exam-hist-empty"));
        return;
      }
      historyPanel.replaceChildren(...history.map(item => {
        const row = el("article", null, "pg-native-row pg-exam-history-row");
        const copy = el("div", null, "pg-native-row-copy");
        const total = Number(item.total);
        const defaultTitle = Number.isInteger(total) && total > 0
          ? "Simulado de " + number(total) + (total === 1 ? " questão" : " questões")
          : "Simulado concluído";
        const titleEl = el("strong", getExamTitle(item.id, defaultTitle));
        copy.append(titleEl);
        const facts = [];
        const finished = new Date(item.finished_at);
        if (item.finished_at && Number.isFinite(finished.getTime())) {
          facts.push(finished.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }));
        }
        if (item.elapsed_ms != null) facts.push("Tempo " + engine.formatTime(item.elapsed_ms));
        if (facts.length) copy.append(el("small", facts.join(" · ")));

        const right = el("div", null, "pg-exam-history-right");
        if (item.utilization_pct != null) {
          right.append(el("strong", charts.percent(item.utilization_pct), "pg-native-row-val pg-exam-history-score"));
        }
        const actions = el("div", null, "pg-exam-row-actions");
        if (item.id) {
          actions.append(uiKit.actionButton({
            label: "Renomear",
            variant: "text",
            onClick: () => openRenameModal(item, defaultTitle, titleEl)
          }));
        }
        for (const [label, section] of [["Resultado", "summary"], ["Gabarito", "answerKey"]]) {
          actions.append(uiKit.actionButton({
            label, variant: "text", onClick: () => onOpenReport(item.id, section)
          }));
        }
        right.append(actions);
        row.append(copy, right);
        return row;
      }));
    }

    function render({ host, config, catalog, savedState, sharedDrafts = [], history, starting, embedded = false }) {
      const page = el("div", null, "pg-native-page pg-exam-setup-page pg-exam-builder");
      const account = typeof getProfile === "function" ? getProfile() : null;
      const isFreeGate = Boolean(account?.access?.freemium && !account?.is_pro);
      if (!embedded) {
        const linkBtn = el("button", null, "pg-circle-btn pg-sim-link-btn" + (isFreeGate ? " has-pro-tag" : ""));
        linkBtn.type = "button";
        linkBtn.setAttribute("aria-label", isFreeGate ? "Simulado por link (Pro)" : "Simulado por link");
        linkBtn.title = isFreeGate ? "Simulado por link (Pro)" : "Simulado por link";
        if (ICONS.link) linkBtn.append(ICONS.link());
        if (isFreeGate) linkBtn.append(el("span", "Pro", "pg-profile-pro-tag"));
        linkBtn.addEventListener("click", () => openLinkOptions?.());
        page.append(uiKit.nativeHeader({
          title: "Simulado",
          className: "pg-sim-header",
          rightNode: linkBtn,
          leftAction: {
            ariaLabel: "Voltar ao feed",
            icon: ICONS.chevronLeft?.(),
            onClick: () => onBackToFeed?.()
          }
        }));
      }
      const filters = el("div", null, "pg-exam-builder-scroll");
      const scrollTop = host.querySelector(".pg-exam-builder-scroll")?.scrollTop || 0;

      const drafts = [...sharedDrafts];
      if (savedState?.exam?.id) drafts.unshift({
        title: "Simulado em andamento",
        answered: (savedState.answers || []).filter(([, answer]) => answer?.option_id != null).length,
        total: savedState.exam.questions.length
      });
      for (const draft of drafts) {
        const row = el("div", null, "pg-native-row pg-exam-draft-row");
        const copy = el("span", null, "pg-native-row-copy");
        const progress = draft.total == null ? "" : number(draft.answered) + " de " + number(draft.total) + " respondidas";
        copy.append(el("strong", draft.title || "Simulado por link"));
        copy.append(el("small", [draft.pending ? "Entrega aguardando assinatura" : "", progress].filter(Boolean).join(" · ")));
        const actions = el("div", null, "pg-exam-row-actions");
        actions.append(uiKit.actionButton({
          label: draft.pending ? "Ver entrega" : "Retomar",
          ariaLabel: (draft.pending ? "Ver entrega de " : "Retomar ") + (draft.title || "simulado por link"),
          variant: "text",
          onClick: () => draft.token ? onOpenSharedToken(draft.token) : onResumeSaved(savedState)
        }));
        if (!draft.pending) actions.append(uiKit.actionButton({
          label: "Descartar", variant: "text",
          onClick: () => draft.token ? onDiscardShared(draft.token) : onDiscardSaved()
        }));
        row.append(copy, actions);
        filters.append(row);
      }

      const subjectRow = el("button", null, "pg-native-row pg-exam-subject-row");
      subjectRow.type = "button";
      if (ICONS.sliders) {
        const ico = el("span", null, "pg-native-row-ico");
        ico.append(ICONS.sliders());
        subjectRow.append(ico);
      }
      const subjectCopy = el("span", null, "pg-native-row-copy");
      const subjectSummary = el("small", summarizeSelection(config, catalog));
      subjectCopy.append(el("strong", "Matérias e assuntos"), subjectSummary);
      const subjectRight = el("span", null, "pg-native-row-right");
      subjectRight.append(el("span", "Selecionar", "pg-exam-row-action"));
      if (ICONS.chevronRight) {
        const chev = el("span", null, "pg-native-row-chev");
        chev.append(ICONS.chevronRight());
        subjectRight.append(chev);
      }
      subjectRow.append(subjectCopy, subjectRight);
      subjectRow.addEventListener("click", () => root.Papiragram.examPicker.openTopicPicker({
        ui, uiKit, openDialog, config, catalog,
        onApply: () => {
          subjectSummary.textContent = summarizeSelection(config, catalog);
          queueStock();
          subjectRow.focus?.();
        }
      }));
      const subjectWrap = el("div", null, "pg-exam-filter-block pg-exam-subject-block");
      subjectWrap.append(subjectRow);
      filters.append(subjectWrap);

      const makeSectionHead = (title, subText = "") => {
        const head = el("div", null, "pg-section-head");
        head.append(el("h2", title));
        if (subText) head.append(el("span", subText, "pg-section-sub"));
        return head;
      };
      const makeDivider = () => {
        const d = el("div", null, "pg-section-divider");
        d.setAttribute("aria-hidden", "true");
        return d;
      };

      const bancaWrap = el("div", null, "pg-exam-filter-block");
      bancaWrap.append(makeSectionHead("Banca"));
      const bancaOpts = [{ id: "TODAS", label: "Todas" }, ...engine.EXAM_BANCAS.map(b => ({ id: b, label: b === "PAPIRAGRAM" ? "Papiragram" : b }))];
      const bancaSelected = id => id === "TODAS" ? config.bancas.size === 0 : config.bancas.has(id);
      const bancaChips = buildChipsRow(bancaOpts, bancaSelected, id => {
        if (id === "TODAS") config.bancas.clear();
        else if (config.bancas.has(id)) config.bancas.delete(id);
        else config.bancas.add(id);
        bancaChips.sync(bancaSelected);
        syncScoringRule();
        queueStock();
      }, "Banca");
      const ruleNote = el("p", "Regra CEBRASPE. Uma errada anula uma certa. Você pode deixar em branco.", "pg-exam-rule-note");
      function syncScoringRule() {
        ruleNote.hidden = engine.computeAutoScoringRule([...config.bancas]) !== "cebraspe";
      }
      syncScoringRule();
      bancaWrap.append(bancaChips, ruleNote);
      filters.append(makeDivider(), bancaWrap);

      const tierWrap = el("div", null, "pg-exam-filter-block");
      tierWrap.append(makeSectionHead("Dificuldade"));
      const tierSelected = id => id === "ALL" ? config.cognitiveTiers.size === 0 : config.cognitiveTiers.has(id);
      const tierChips = buildChipsRow([{ id: "ALL", label: "Todas" }, ...TIER_OPTIONS], tierSelected, id => {
        if (id === "ALL") config.cognitiveTiers.clear();
        else if (config.cognitiveTiers.has(id)) config.cognitiveTiers.delete(id);
        else config.cognitiveTiers.add(id);
        tierChips.sync(tierSelected);
        queueStock();
      }, "Dificuldade");
      tierWrap.append(tierChips);
      filters.append(makeDivider(), tierWrap);

      const sourceWrap = el("div", null, "pg-exam-filter-block");
      sourceWrap.append(makeSectionHead("Origem das questões"));
      const sourceChips = buildChipsRow(SOURCE_OPTIONS, id => config.sourceMode === id, id => {
        config.sourceMode = id;
        sourceChips.sync(id);
        queueStock();
      }, "Origem das questões");
      sourceWrap.append(sourceChips);
      filters.append(makeDivider(), sourceWrap);

      const qtySection = el("div", null, "pg-exam-filter-block");
      const qtyWrap = el("div", null, "pg-exam-inline-block");
      const qtyMeta = el("div", null, "pg-section-head");
      qtyMeta.append(el("h2", "Quantidade"), el("span", "até 50 questões", "pg-section-sub"));
      const qtyControls = el("div", null, "pg-exam-qty-row");
      const minusBtn = el("button", "−", "pg-exam-step-btn");
      minusBtn.type = "button";
      minusBtn.setAttribute("aria-label", "Diminuir quantidade");
      const qtyInput = el("input", null, "pg-exam-qty-input");
      qtyInput.type = "number";
      qtyInput.min = "1";
      qtyInput.max = "50";
      qtyInput.value = String(config.quantity);
      qtyInput.setAttribute("aria-label", "Quantidade de questões");
      const plusBtn = el("button", "+", "pg-exam-step-btn");
      plusBtn.type = "button";
      plusBtn.setAttribute("aria-label", "Aumentar quantidade");

      const applyQty = next => {
        const clamped = Math.max(1, Math.min(50, Math.round(Number(next) || 1)));
        config.quantity = clamped;
        qtyInput.value = String(clamped);
        qtyChips.sync(clamped);
        updatePrimaryCta();
      };
      minusBtn.addEventListener("click", () => applyQty(config.quantity - 1));
      plusBtn.addEventListener("click", () => applyQty(config.quantity + 1));
      qtyInput.addEventListener("change", () => applyQty(qtyInput.value));
      qtyControls.append(minusBtn, qtyInput, plusBtn);
      qtyWrap.append(qtyMeta, qtyControls);
      const qtyChips = buildChipsRow([5, 10, 20, 30, 50].map(id => ({ id, label: String(id) })),
        id => config.quantity === id, applyQty, "Atalhos de quantidade");
      qtySection.append(qtyWrap, qtyChips);
      filters.append(makeDivider(), qtySection);

      const timerWrap = el("div", null, "pg-exam-filter-block");
      timerWrap.append(makeSectionHead("Cronômetro"));
      const timerChips = buildChipsRow(TIMER_OPTIONS, id => config.timerMode === id, id => {
        config.timerMode = id;
        timerChips.sync(id);
        syncTimerFields();
        updatePrimaryCta();
      }, "Cronômetro");
      const timerNote = el("p", "", "pg-notebook-copy");
      const manualRow = el("label", "Minutos (1 a 240)", "pg-exam-manual-row");
      const minInput = el("input", null, "pg-exam-qty-input");
      minInput.type = "number";
      minInput.min = "1";
      minInput.max = "240";
      minInput.value = String(config.manualMinutes);
      minInput.addEventListener("change", () => {
        config.manualMinutes = Math.max(1, Math.min(240, Math.round(Number(minInput.value) || 30)));
        minInput.value = String(config.manualMinutes);
      });
      manualRow.append(minInput);
      function syncTimerFields() {
        manualRow.hidden = config.timerMode !== "manual";
        timerNote.hidden = !manualRow.hidden;
        timerNote.textContent = config.timerMode === "free" ? "Sem limite de tempo. O relógio registra seu ritmo."
          : "1 min por questão Certo/Errado e 2 min por Múltipla Escolha.";
      }
      syncTimerFields();
      timerWrap.append(timerChips, timerNote, manualRow);
      filters.append(makeDivider(), timerWrap, makeDivider());

      const histHead = el("div", null, "pg-section-head pg-exam-hist-head");
      histHead.append(el("h2", "Simulados anteriores"));
      historyPanel = el("div", null, "pg-exam-history-list");
      updateHistory(history);
      filters.append(histHead, historyPanel);

      const startBox = el("footer", null, "pg-exam-start-box");
      const stockStatus = el("p", "", "pg-notebook-copy pg-exam-stock-note");
      stockStatus.setAttribute("role", "status");
      let startPending = false;
      const startBtn = uiKit.actionButton({
        label: "Iniciar simulado",
        variant: "primary",
        className: "pg-nf-apply",
        disabled: true,
        onClick: async () => {
          const stock = lastStock;
          startPending = true;
          startStatus.textContent = "";
          updatePrimaryCta();
          try {
            await onStart(startBtn, stock);
          } finally {
            startPending = false;
            updatePrimaryCta();
          }
        }
      });
      const startStatus = el("p", "", "pg-notebook-copy pg-exam-start-status");
      startStatus.setAttribute("role", "status");
      const timerEstimate = el("p", "", "pg-notebook-copy pg-exam-stock-note");
      startBox.append(stockStatus, timerEstimate, startStatus, startBtn);
      page.append(filters, startBox);

      let lastStock = null;
      openLinkOptions = () => root.Papiragram.examShared.openLinkSheet({
        uiKit, quantity: config.quantity, available: lastStock?.success ? lastStock.total : null,
        onOpen: onOpenSharedToken, onGenerate: onShareConfigLink
      });

      function updatePrimaryCta() {
        const available = Math.max(0, Number(lastStock?.total || 0));
        const effective = Math.min(config.quantity, available);
        const freeGate = Boolean((typeof getProfile === "function" ? getProfile() : null)?.access?.freemium &&
          !(typeof getProfile === "function" ? getProfile() : null)?.is_pro);
        startBtn.disabled = Boolean(starting) || startPending || !effective;
        const label = effective
          ? "Iniciar simulado (" + number(effective) + (effective === 1 ? " questão)" : " questões)")
          : "Iniciar simulado";
        if (freeGate) startBtn.replaceChildren(el("span", label), el("span", "Pro", "pg-profile-pro-tag"));
        else startBtn.textContent = label;
        stockStatus.textContent = !lastStock ? "Consultando questões disponíveis…"
          : lastStock.success === false ? "Não deu para consultar as questões agora."
            : number(available) + (available === 1 ? " questão disponível" : " questões disponíveis");
        timerEstimate.hidden = !effective || config.timerMode !== "exam";
        if (!timerEstimate.hidden) {
          const estSec = engine.computeExamTimerSeconds({ ...lastStock, quantity: effective }, "exam");
          timerEstimate.textContent = "Tempo estimado: " + engine.formatTime(estSec * 1000);
        }
      }

      function queueStock() {
        const gen = ++stockGeneration;
        lastStock = null;
        startStatus.textContent = "";
        updatePrimaryCta();
        clearTimeout(stockTimer);
        stockTimer = setTimeout(async () => {
          let result;
          try {
            result = typeof api.countMockExamCandidates === "function"
              ? await api.countMockExamCandidates(buildFilterPayload(config))
              : { success: true, total: config.quantity, certo_errado_count: 0, multipla_escolha_count: config.quantity };
          } catch (_) {
            result = null;
          }
          if (gen !== stockGeneration || !startBtn.isConnected) return;
          lastStock = result?.success ? result : { success: false };
          updatePrimaryCta();
        }, 60);
      }

      host.replaceChildren(page);
      filters.scrollTop = scrollTop;
      queueStock();
    }

    return { createDefaultConfig, buildFilterPayload, render, updateHistory, openLinks: () => openLinkOptions?.() };
  }

  root.Papiragram = Object.assign(root.Papiragram || {}, {
    examSetup: Object.freeze({ buildSetupModule, buildCatalogFallback, SOURCE_OPTIONS, TIMER_OPTIONS, TIER_OPTIONS })
  });
})(typeof window !== "undefined" ? window : globalThis);
