(function (root) {
  "use strict";

  const SOURCE_OPTIONS = [
    { id: "misto", label: "Misto" },
    { id: "ineditas", label: "Só inéditas" },
    { id: "pontos_fracos", label: "Meus pontos fracos" }
  ];

  const TIMER_OPTIONS = [
    { id: "free", label: "Livre" },
    { id: "exam", label: "Tempo de prova" },
    { id: "manual", label: "Manual" }
  ];

  const TIER_OPTIONS = [
    { id: "N1", label: "N1 · Fixação" },
    { id: "N2", label: "N2 · Atenção" },
    { id: "N3", label: "N3 · Caso Concreto" }
  ];

  function buildSetupModule({ ui, uiKit, api, charts, engine, onStart, onResumeSaved, onDiscardSaved, onOpenReport, onBackToFeed, onShareConfigLink, onOpenUnbeaten, onOpenSharedToken }) {
    const { element: el, button, dialog } = ui;
    const ICONS = uiKit?.ICONS || {};
    const number = uiKit?.number || (v => String(v ?? 0));

    let activeSubTab = "custom";
    let stockTimer = null;
    let stockGeneration = 0;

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

    function makeInitials(name) {
      if (uiKit?.initials) return uiKit.initials(name);
      const parts = String(name || "M").trim().split(/\s+/).filter(Boolean);
      return ((parts[0]?.[0] || "M") + (parts[1]?.[0] || parts[0]?.[1] || "")).toUpperCase();
    }

    function openTopicPicker(config, catalog, onApply) {
      const modal = dialog("pg-sheet pg-filter-sheet pg-exam-picker-sheet", "Matérias e assuntos");
      const sheet = modal.root;
      const handle = el("div", null, "pg-sheet-handle");
      handle.setAttribute("aria-hidden", "true");

      const header = el("header", null, "pg-native-header pg-nf-head");
      const spacer = el("div", null, "pg-native-header-slot");
      spacer.setAttribute("aria-hidden", "true");
      modal.close.className = "pg-circle-btn pg-nf-close";
      modal.close.setAttribute("aria-label", "Fechar seleção");
      if (ICONS.close) modal.close.replaceChildren(ICONS.close());
      else modal.close.textContent = "×";
      header.append(spacer, el("h2", "Matérias e assuntos", "pg-native-header-title"), modal.close);

      const sub = el("p", "Sem seleção marcada, todas as matérias entram na prova.", "pg-nf-sub");
      const searchWrap = el("div", null, "pg-native-search pg-nf-search");
      const searchIco = el("span", null, "pg-native-search-ico");
      if (ICONS.search) searchIco.append(ICONS.search());
      const searchInput = el("input", null, "pg-native-search-input");
      searchInput.type = "search";
      searchInput.placeholder = "Filtrar matéria ou assunto...";
      searchInput.setAttribute("aria-label", "Filtrar matéria ou assunto");
      const searchClear = el("button", null, "pg-native-search-clear");
      searchClear.type = "button";
      searchClear.hidden = true;
      searchClear.setAttribute("aria-label", "Limpar busca");
      if (ICONS.close) searchClear.append(ICONS.close());
      else searchClear.textContent = "×";
      searchClear.addEventListener("click", () => {
        searchInput.value = "";
        searchClear.hidden = true;
        renderList();
      });
      searchWrap.append(searchIco, searchInput, searchClear);

      const body = el("div", null, "pg-sheet-body pg-filter-body");
      const listHost = el("div", null, "pg-nf-disc-list");
      body.append(listHost);
      const footer = el("div", null, "pg-filter-footer");

      const draftDiscs = new Set(config.disciplineIds);
      const draftNodes = new Set(config.nodeIds);
      const expandedDiscs = new Set();

      const norm = v => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

      function makeCheckMark(state, sizeCls) {
        const box = el("span", null, "pg-nf-check " + sizeCls);
        box.dataset.state = state;
        const mark = el("span", null, "pg-nf-check-mark");
        box.append(mark);
        return box;
      }

      function renderList() {
        const q = norm(searchInput.value);
        searchClear.hidden = !q;
        listHost.replaceChildren();
        const disciplines = catalog?.disciplines || [];
        if (!disciplines.length) {
          listHost.append(el("p", "Nenhuma matéria encontrada no catálogo.", "pg-nf-empty"));
          return;
        }
        let matches = 0;
        for (const disc of disciplines) {
          const topics = disc.topics || [];
          const discMatch = !q || norm(disc.name).includes(q);
          const filteredTopics = q && !discMatch
            ? topics.filter(t => norm(t.name).includes(q))
            : topics;
          if (q && !discMatch && !filteredTopics.length) continue;
          matches++;

          const group = el("div", null, "pg-nf-disc");
          const allSelected = draftDiscs.has(disc.id) || (topics.length > 0 && topics.every(t => draftNodes.has(t.id)));
          const someTopicSelected = topics.some(t => draftNodes.has(t.id));
          const checkState = allSelected ? "all" : someTopicSelected ? "some" : "none";
          const isOpen = expandedDiscs.has(disc.id) || Boolean(q);

          const row = el("div", null, "pg-nf-disc-row");
          const mainBtn = el("button", null, "pg-nf-disc-main");
          mainBtn.type = "button";
          mainBtn.disabled = !topics.length;
          mainBtn.setAttribute("aria-expanded", String(isOpen));

          const av = el("span", makeInitials(disc.name), "ig-avatar-inner pg-nf-disc-av");
          const meta = el("span", null, "pg-nf-disc-meta");
          meta.append(el("span", disc.name, "pg-nf-disc-title"));
          const selCount = allSelected ? topics.length : topics.filter(t => draftNodes.has(t.id)).length;
          if (topics.length) {
            meta.append(el("span", selCount ? number(selCount) + " de " + number(topics.length) + " assuntos" : number(topics.length) + " assuntos", "pg-nf-disc-count"));
          }
          const checkSpacer = el("span");
          checkSpacer.setAttribute("aria-hidden", "true");
          const chev = el("span", null, "pg-nf-chev" + (isOpen ? " is-open" : ""));
          if (topics.length && ICONS.chevronDown) chev.append(ICONS.chevronDown());
          mainBtn.append(av, meta, checkSpacer, chev);
          mainBtn.addEventListener("click", () => {
            if (!topics.length) return;
            if (expandedDiscs.has(disc.id)) expandedDiscs.delete(disc.id);
            else expandedDiscs.add(disc.id);
            renderList();
          });

          const checkBtn = el("button", null, "pg-nf-disc-check");
          checkBtn.type = "button";
          checkBtn.setAttribute("aria-pressed", String(allSelected));
          checkBtn.setAttribute("aria-label", "Selecionar " + disc.name);
          checkBtn.append(makeCheckMark(checkState, "is-lg"));
          checkBtn.addEventListener("click", e => {
            e.stopPropagation();
            if (allSelected) {
              draftDiscs.delete(disc.id);
              for (const t of topics) draftNodes.delete(t.id);
            } else {
              draftDiscs.add(disc.id);
              for (const t of topics) draftNodes.delete(t.id);
            }
            renderList();
            updateFooter();
          });

          row.append(mainBtn, checkBtn);
          group.append(row);

          if (isOpen && filteredTopics.length) {
            const subList = el("div", null, "pg-nf-topic-list");
            for (const topic of filteredTopics) {
              const tChecked = draftDiscs.has(disc.id) || draftNodes.has(topic.id);
              const tBtn = el("button", null, "pg-nf-topic");
              tBtn.type = "button";
              tBtn.setAttribute("aria-pressed", String(tChecked));
              tBtn.append(
                makeCheckMark(tChecked ? "all" : "none", "is-sm"),
                el("span", topic.name, "pg-nf-topic-name")
              );
              tBtn.addEventListener("click", () => {
                if (draftDiscs.has(disc.id)) {
                  draftDiscs.delete(disc.id);
                  for (const item of topics) {
                    if (item.id !== topic.id) draftNodes.add(item.id);
                  }
                } else if (draftNodes.has(topic.id)) {
                  draftNodes.delete(topic.id);
                } else {
                  draftNodes.add(topic.id);
                  if (topics.every(item => draftNodes.has(item.id))) {
                    draftDiscs.add(disc.id);
                    for (const item of topics) draftNodes.delete(item.id);
                  }
                }
                renderList();
                updateFooter();
              });
              subList.append(tBtn);
            }
            group.append(subList);
          }
          listHost.append(group);
        }
        if (!matches) listHost.append(el("p", "Nenhum resultado para essa busca.", "pg-nf-empty"));
      }

      const clearBtn = button("Limpar", () => {
        draftDiscs.clear();
        draftNodes.clear();
        renderList();
        updateFooter();
      });
      clearBtn.className = "pg-nf-clear";

      const applyBtn = button("Aplicar seleção", () => {
        config.disciplineIds = draftDiscs;
        config.nodeIds = draftNodes;
        sheet.close();
        onApply();
      }, true);
      applyBtn.className = "pg-nf-apply";

      function updateFooter() {
        const count = draftDiscs.size + draftNodes.size;
        clearBtn.disabled = count === 0;
        applyBtn.textContent = count === 0 ? "Usar todas as matérias" : "Aplicar filtros (" + number(count) + ")";
      }

      footer.append(clearBtn, applyBtn);
      searchInput.addEventListener("input", renderList);
      sheet.append(handle, header, sub, searchWrap, body, footer);
      renderList();
      updateFooter();
      sheet.showModal();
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

    function buildChipsRow(options, isSelected, onToggle) {
      const row = el("div", null, "pg-nf-chips pg-exam-chips");
      for (const opt of options) {
        const chip = el("button", opt.label, "pg-nf-chip");
        chip.type = "button";
        const active = isSelected(opt.id);
        chip.setAttribute("aria-pressed", String(active));
        if (active) chip.classList.add("is-active");
        chip.addEventListener("click", () => onToggle(opt.id));
        row.append(chip);
      }
      return row;
    }

    function buildFilterPayload(config, catalog) {
      const allSelectedDiscs = [...config.disciplineIds];
      const allSelectedNodes = [...config.nodeIds];
      const disciplineIds = [];
      const nodeIds = [];

      if (allSelectedDiscs.length && allSelectedNodes.length) {
        const topicMap = catalog?.topicMap || new Map();
        for (const dId of allSelectedDiscs) {
          const disc = (catalog?.disciplines || []).find(d => d.id === dId);
          if (disc?.topics?.length) {
            for (const t of disc.topics) nodeIds.push(t.id);
          } else {
            disciplineIds.push(dId);
          }
        }
        for (const nId of allSelectedNodes) {
          if (!nodeIds.includes(nId)) nodeIds.push(nId);
        }
        if (disciplineIds.length) {
          for (const nId of allSelectedNodes) {
            const discId = topicMap.get(nId)?.discipline_id;
            if (discId && !disciplineIds.includes(discId)) disciplineIds.push(discId);
          }
        }
      } else {
        disciplineIds.push(...allSelectedDiscs);
        nodeIds.push(...allSelectedNodes);
      }

      return {
        disciplineIds,
        nodeIds,
        bancas: [...config.bancas],
        cognitiveTiers: [...config.cognitiveTiers],
        sourceMode: config.sourceMode
      };
    }

    function render({ host, config, catalog, savedState, history, starting, onConfigChanged }) {
      const page = el("div", null, "pg-native-page pg-exam-setup-page");

      const backBtn = el("button", null, "pg-circle-btn");
      backBtn.type = "button";
      backBtn.setAttribute("aria-label", "Voltar ao feed");
      if (ICONS.chevronLeft) backBtn.append(ICONS.chevronLeft());
      else backBtn.textContent = "<";
      backBtn.addEventListener("click", () => onBackToFeed?.());

      const header = el("header", null, "pg-native-header");
      const leftSlot = el("div", null, "pg-native-header-slot");
      leftSlot.append(backBtn);
      const rightSlot = el("div", null, "pg-native-header-slot");
      rightSlot.setAttribute("aria-hidden", "true");
      header.append(leftSlot, el("h1", "Simulado", "pg-native-header-title"), rightSlot);
      page.append(header);

      const tabs = el("div", null, "pg-gam-tabs");
      tabs.setAttribute("role", "tablist");
      const tabCustom = el("button", "Montar prova", "pg-gam-tab" + (activeSubTab === "custom" ? " is-active" : ""));
      tabCustom.type = "button";
      tabCustom.setAttribute("role", "tab");
      tabCustom.setAttribute("aria-selected", String(activeSubTab === "custom"));

      const tabWave3b = el("button", "Desafios e Invicta", "pg-gam-tab" + (activeSubTab === "onda3b" ? " is-active" : ""));
      tabWave3b.type = "button";
      tabWave3b.setAttribute("role", "tab");
      tabWave3b.setAttribute("aria-selected", String(activeSubTab === "onda3b"));

      tabCustom.addEventListener("click", () => {
        if (activeSubTab === "custom") return;
        activeSubTab = "custom";
        render({ host, config, catalog, savedState, history, starting, onConfigChanged });
      });
      tabWave3b.addEventListener("click", () => {
        if (activeSubTab === "onda3b") return;
        activeSubTab = "onda3b";
        render({ host, config, catalog, savedState, history, starting, onConfigChanged });
      });
      tabs.append(tabCustom, tabWave3b);
      page.append(tabs);

      if (activeSubTab === "onda3b") {
        const secHead = el("div", null, "pg-section-head");
        secHead.append(el("h2", "Desafios e Sequência Invicta"));
        const list = el("div", null, "pg-native-results-list");

        const shareStatus = el("p", "", "pg-notebook-copy pg-exam-hist-empty");
        shareStatus.setAttribute("role", "status");
        let shareQty = 5;

        const shareBlock = el("div", null, "pg-exam-filter-block");
        shareBlock.append(
          el("h2", "Simulado compartilhado por link", "pg-exam-block-title"),
          el("p", "Exclusivo Pro. Gere um link curto de 5 ou 10 questões usando seus filtros atuais para comparar nota e tempo.", "pg-notebook-copy"),
          buildChipsRow(
            [{ id: 5, label: "5 questões" }, { id: 10, label: "10 questões" }],
            id => shareQty === id,
            id => {
              shareQty = id;
              shareBlock.querySelectorAll(".pg-nf-chip").forEach((c, idx) => {
                const active = (idx === 0 && shareQty === 5) || (idx === 1 && shareQty === 10);
                c.classList.toggle("is-active", active);
                c.setAttribute("aria-pressed", String(active));
              });
            }
          )
        );
        const genLinkBtn = button("Gerar link compartilhável", () => onShareConfigLink?.({
          quantity: shareQty,
          btn: genLinkBtn,
          setStatus: msg => { shareStatus.textContent = msg; }
        }), true);
        genLinkBtn.classList.add("pg-nf-apply");
        shareBlock.append(genLinkBtn, shareStatus);

        const div3b = el("div", null, "pg-section-divider");
        div3b.setAttribute("aria-hidden", "true");

        const rowStreak = el("button", null, "pg-native-row");
        rowStreak.type = "button";
        const copyStreak = el("span", null, "pg-native-row-copy");
        copyStreak.append(
          el("strong", "Sequência Invicta"),
          el("small", "Fluxo contínuo de questões objetivas até o primeiro erro, com recorde geral e por disciplina.")
        );
        const rightStreak = el("span", null, "pg-native-row-right");
        if (ICONS.chevronRight) {
          const chev = el("span", null, "pg-native-row-chev");
          chev.append(ICONS.chevronRight());
          rightStreak.append(chev);
        }
        rowStreak.append(copyStreak, rightStreak);
        rowStreak.addEventListener("click", () => onOpenUnbeaten?.());
        list.append(rowStreak);

        const divCode = el("div", null, "pg-section-divider");
        divCode.setAttribute("aria-hidden", "true");
        const codeBlock = el("div", null, "pg-exam-filter-block");
        codeBlock.append(el("h2", "Abrir simulado por código", "pg-exam-block-title"));
        const codeRow = el("div", null, "pg-exam-qty-row");
        const codeInput = el("input", null, "pg-notebook-select");
        codeInput.type = "text";
        codeInput.placeholder = "Cole o código ou link...";
        codeInput.setAttribute("aria-label", "Código do simulado compartilhado");
        const openCodeBtn = button("Abrir", () => {
          const raw = String(codeInput.value || "").trim();
          const match = raw.match(/(?:simulado=)?([a-z0-9]{6,16})$/i);
          if (match) onOpenSharedToken?.(match[1].toLowerCase());
          else shareStatus.textContent = "Informe um código válido (8 caracteres).";
        });
        openCodeBtn.className = "pg-pill-btn";
        codeRow.append(codeInput, openCodeBtn);
        codeBlock.append(codeRow);

        page.append(secHead, shareBlock, div3b, list, divCode, codeBlock);
        host.replaceChildren(page);
        return;
      }

      if (savedState?.exam?.id) {
        const totalQ = savedState.exam.questions.length;
        const answeredQ = (savedState.answers || []).filter(([, ans]) => ans && ans.option_id !== null).length;
        const resumeRow = el("button", null, "pg-native-row pg-sim-resume-row");
        resumeRow.type = "button";
        if (ICONS.timer) {
          const ico = el("span", null, "pg-native-row-ico");
          ico.append(ICONS.timer(true));
          resumeRow.append(ico);
        }
        const resumeCopy = el("span", null, "pg-native-row-copy");
        resumeCopy.append(
          el("strong", "Retomar simulado em andamento"),
          el("small", number(answeredQ) + " de " + number(totalQ) + " respondidas · salvo neste aparelho")
        );
        const resumeRight = el("span", null, "pg-native-row-right");
        if (ICONS.chevronRight) {
          const chev = el("span", null, "pg-native-row-chev");
          chev.append(ICONS.chevronRight());
          resumeRight.append(chev);
        }
        resumeRow.append(resumeCopy, resumeRight);
        resumeRow.addEventListener("click", () => onResumeSaved(savedState));
        page.append(resumeRow);

        const discardBar = el("div", null, "pg-exam-discard-row");
        const discardBtn = button("Descartar simulado salvo", () => onDiscardSaved());
        discardBtn.className = "pg-nf-clear";
        discardBar.append(discardBtn);
        page.append(discardBar);

        const divSaved = el("div", null, "pg-section-divider");
        divSaved.setAttribute("aria-hidden", "true");
        page.append(divSaved);
      }

      const subjectRow = el("button", null, "pg-native-row");
      subjectRow.type = "button";
      if (ICONS.sliders) {
        const ico = el("span", null, "pg-native-row-ico");
        ico.append(ICONS.sliders());
        subjectRow.append(ico);
      }
      const subjectCopy = el("span", null, "pg-native-row-copy");
      subjectCopy.append(el("strong", "Matérias e assuntos"), el("small", summarizeSelection(config, catalog)));
      const subjectRight = el("span", null, "pg-native-row-right");
      if (ICONS.chevronRight) {
        const chev = el("span", null, "pg-native-row-chev");
        chev.append(ICONS.chevronRight());
        subjectRight.append(chev);
      }
      subjectRow.append(subjectCopy, subjectRight);
      subjectRow.addEventListener("click", () => openTopicPicker(config, catalog, () => {
        onConfigChanged();
        render({ host, config, catalog, savedState, history, starting, onConfigChanged });
      }));
      page.append(subjectRow);

      const div1 = el("div", null, "pg-section-divider");
      div1.setAttribute("aria-hidden", "true");
      page.append(div1);

      const bancaWrap = el("div", null, "pg-exam-filter-block");
      bancaWrap.append(el("h2", "Banca", "pg-exam-block-title"));
      const bancaOpts = [{ id: "TODAS", label: "Todas" }, ...engine.EXAM_BANCAS.map(b => ({ id: b, label: b === "PAPIRAGRAM" ? "Papiragram" : b }))];
      bancaWrap.append(buildChipsRow(
        bancaOpts,
        id => id === "TODAS" ? config.bancas.size === 0 : config.bancas.has(id),
        id => {
          if (id === "TODAS") config.bancas.clear();
          else if (config.bancas.has(id)) config.bancas.delete(id);
          else config.bancas.add(id);
          onConfigChanged();
          render({ host, config, catalog, savedState, history, starting, onConfigChanged });
        }
      ));
      const autoRule = engine.computeAutoScoringRule([...config.bancas]);
      if (autoRule === "cebraspe") {
        bancaWrap.append(el("p", "Regra CEBRASPE ativada: 1 errada anula 1 certa, com opção de deixar em branco.", "pg-exam-rule-note"));
      }
      page.append(bancaWrap);

      const tierWrap = el("div", null, "pg-exam-filter-block");
      tierWrap.append(el("h2", "Dificuldade", "pg-exam-block-title"));
      tierWrap.append(buildChipsRow(
        [{ id: "ALL", label: "Todas" }, ...TIER_OPTIONS],
        id => id === "ALL" ? config.cognitiveTiers.size === 0 : config.cognitiveTiers.has(id),
        id => {
          if (id === "ALL") config.cognitiveTiers.clear();
          else if (config.cognitiveTiers.has(id)) config.cognitiveTiers.delete(id);
          else config.cognitiveTiers.add(id);
          onConfigChanged();
          render({ host, config, catalog, savedState, history, starting, onConfigChanged });
        }
      ));
      page.append(tierWrap);

      const sourceWrap = el("div", null, "pg-exam-filter-block");
      sourceWrap.append(el("h2", "Origem das questões", "pg-exam-block-title"));
      sourceWrap.append(buildChipsRow(
        SOURCE_OPTIONS,
        id => config.sourceMode === id,
        id => {
          config.sourceMode = id;
          onConfigChanged();
          render({ host, config, catalog, savedState, history, starting, onConfigChanged });
        }
      ));
      page.append(sourceWrap);

      const qtyWrap = el("div", null, "pg-exam-filter-block");
      qtyWrap.append(el("h2", "Quantidade (até 50)", "pg-exam-block-title"));
      const qtyControls = el("div", null, "pg-exam-qty-row");
      const minusBtn = el("button", "-", "pg-circle-btn");
      minusBtn.type = "button";
      minusBtn.setAttribute("aria-label", "Diminuir quantidade");
      const qtyInput = el("input", null, "pg-notebook-select pg-exam-qty-input");
      qtyInput.type = "number";
      qtyInput.min = "1";
      qtyInput.max = "50";
      qtyInput.value = String(config.quantity);
      qtyInput.setAttribute("aria-label", "Quantidade de questões");
      const plusBtn = el("button", "+", "pg-circle-btn");
      plusBtn.type = "button";
      plusBtn.setAttribute("aria-label", "Aumentar quantidade");

      const applyQty = next => {
        const clamped = Math.max(1, Math.min(50, Math.round(Number(next) || 1)));
        config.quantity = clamped;
        qtyInput.value = String(clamped);
        updatePrimaryCta();
      };
      minusBtn.addEventListener("click", () => applyQty(config.quantity - 5));
      plusBtn.addEventListener("click", () => applyQty(config.quantity + 5));
      qtyInput.addEventListener("change", () => applyQty(qtyInput.value));
      qtyControls.append(minusBtn, qtyInput, plusBtn);
      qtyWrap.append(qtyControls);
      page.append(qtyWrap);

      const timerWrap = el("div", null, "pg-exam-filter-block");
      timerWrap.append(el("h2", "Cronômetro", "pg-exam-block-title"));
      timerWrap.append(buildChipsRow(
        TIMER_OPTIONS,
        id => config.timerMode === id,
        id => {
          config.timerMode = id;
          render({ host, config, catalog, savedState, history, starting, onConfigChanged });
        }
      ));

      const timerNote = el("p", "", "pg-notebook-copy");
      if (config.timerMode === "free") {
        timerNote.textContent = "Sem limite de tempo. O relógio registra seu ritmo sem pressão.";
      } else if (config.timerMode === "exam") {
        timerNote.textContent = "1 min por questão Certo/Errado e 2 min por Múltipla Escolha.";
      } else {
        const manualRow = el("label", "Minutos (1 a 240)", "pg-exam-manual-row");
        const minInput = el("input", null, "pg-notebook-select pg-exam-qty-input");
        minInput.type = "number";
        minInput.min = "1";
        minInput.max = "240";
        minInput.value = String(config.manualMinutes);
        minInput.addEventListener("change", () => {
          config.manualMinutes = Math.max(1, Math.min(240, Math.round(Number(minInput.value) || 30)));
          minInput.value = String(config.manualMinutes);
        });
        manualRow.append(minInput);
        timerWrap.append(manualRow);
      }
      if (timerNote.textContent) timerWrap.append(timerNote);
      page.append(timerWrap);

      const startBox = el("div", null, "pg-exam-start-box");
      const stockStatus = el("p", "", "pg-notebook-copy");
      stockStatus.setAttribute("role", "status");
      const startBtn = button("Calculando estoque…", () => onStart(startBtn, lastStock), true);
      startBtn.classList.add("pg-nf-apply");
      startBtn.disabled = true;
      const shareConfigBtn = button("Compartilhar simulado por link (Pro)", () => onShareConfigLink?.({
        quantity: config.quantity,
        btn: shareConfigBtn,
        setStatus: msg => { stockStatus.textContent = msg; }
      }));
      shareConfigBtn.className = "pg-pill-btn";
      shareConfigBtn.hidden = ![5, 10].includes(config.quantity);
      startBox.append(startBtn, shareConfigBtn, stockStatus);
      page.append(startBox);

      let lastStock = null;

      function updatePrimaryCta() {
        if (!lastStock) {
          startBtn.disabled = true;
          startBtn.textContent = "Calculando estoque…";
          return;
        }
        const available = Math.max(0, Number(lastStock.total || 0));
        shareConfigBtn.hidden = ![5, 10].includes(config.quantity) || available < config.quantity;
        if (available === 0) {
          startBtn.disabled = true;
          startBtn.textContent = "0 questões disponíveis";
          stockStatus.textContent = "Nenhuma questão encontrada para esses filtros. Ajuste banca, nível ou origem.";
          return;
        }
        const effective = Math.min(config.quantity, available);
        startBtn.disabled = Boolean(starting);
        startBtn.textContent = "Iniciar simulado (" + number(effective) + (effective === 1 ? " questão)" : " questões)");
        if (config.timerMode === "exam") {
          const estSec = engine.computeExamTimerSeconds({ ...lastStock, quantity: effective }, "exam");
          stockStatus.textContent = "Tempo estimado de prova: " + engine.formatTime(estSec * 1000) +
            (available < config.quantity ? " · Estoque atual: " + number(available) : "");
        } else if (available < config.quantity) {
          stockStatus.textContent = "Estoque atual para esta seleção: " + number(available) + " questões.";
        } else {
          stockStatus.textContent = number(available) + " questões disponíveis neste recorte.";
        }
      }

      async function refreshStock() {
        const gen = ++stockGeneration;
        const payload = buildFilterPayload(config, catalog);
        try {
          if (typeof api.countMockExamCandidates !== "function") {
            lastStock = { total: config.quantity, certo_errado_count: 0, multipla_escolha_count: config.quantity };
            updatePrimaryCta();
            return;
          }
          const res = await api.countMockExamCandidates(payload);
          if (gen !== stockGeneration || !startBtn.isConnected) return;
          if (!res?.success) {
            lastStock = { total: 0 };
            stockStatus.textContent = "Não foi possível consultar o estoque agora.";
            startBtn.disabled = true;
            startBtn.textContent = "Indisponível no momento";
            return;
          }
          lastStock = res;
          updatePrimaryCta();
        } catch (_) {
          if (gen !== stockGeneration || !startBtn.isConnected) return;
          lastStock = { total: 0 };
          startBtn.disabled = true;
          startBtn.textContent = "Erro ao consultar estoque";
        }
      }

      clearTimeout(stockTimer);
      stockTimer = setTimeout(refreshStock, 60);

      const div2 = el("div", null, "pg-section-divider");
      div2.setAttribute("aria-hidden", "true");
      page.append(div2);

      const histHead = el("div", null, "pg-section-head");
      histHead.append(el("h2", "Simulados anteriores"));
      page.append(histHead);

      if (!history) {
        page.append(el("p", "Carregando histórico…", "pg-notebook-copy pg-exam-hist-empty"));
      } else if (!history.length) {
        page.append(el("p", "Seu primeiro simulado concluído aparece aqui.", "pg-notebook-copy pg-exam-hist-empty"));
      } else {
        if (history.length > 1 && charts?.renderTrendSparkline) {
          page.append(charts.renderTrendSparkline([...history].reverse().map(item => ({
            questions_answered: item.total,
            accuracy_pct: item.utilization_pct
          })), { days: history.length }));
        }
        const histList = el("div", null, "pg-native-results-list");
        for (const item of history) {
          const date = new Date(item.finished_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
          const rule = (item.scoring_rule || item.criterion) === "cebraspe" ? "CEBRASPE" : "Padrão";
          const row = el("button", null, "pg-native-row");
          row.type = "button";
          const copy = el("span", null, "pg-native-row-copy");
          copy.append(
            el("strong", (item.template_title || "Simulado personalizado") + " · " + date),
            el("small", rule + " · " + number(item.total) + " questões")
          );
          const right = el("span", null, "pg-native-row-right");
          right.append(el("span", charts.percent(item.utilization_pct), "pg-native-row-val"));
          if (ICONS.chevronRight) {
            const chev = el("span", null, "pg-native-row-chev");
            chev.append(ICONS.chevronRight());
            right.append(chev);
          }
          row.append(copy, right);
          row.addEventListener("click", () => onOpenReport(item.id));
          histList.append(row);
        }
        page.append(histList);
      }

      host.replaceChildren(page);
    }

    return { createDefaultConfig, buildFilterPayload, render };
  }

  root.Papiragram = Object.assign(root.Papiragram || {}, {
    examSetup: Object.freeze({ buildSetupModule, SOURCE_OPTIONS, TIMER_OPTIONS, TIER_OPTIONS })
  });
})(typeof window !== "undefined" ? window : globalThis);
