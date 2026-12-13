(function (root) {
  "use strict";

  function openTopicPicker({ ui, uiKit, openDialog, config, catalog, onApply }) {
    const { element: el } = ui;
    const { ICONS, number } = uiKit;

    if (typeof openDialog !== "function") return;
    const modal = openDialog("pg-sheet pg-filter-sheet pg-exam-picker-sheet", "Matérias e assuntos");
    const picker = uiKit.bottomSheet({
      mode: "dialog",
      dialogEl: modal.root,
      closeButton: modal.close,
      className: "pg-filter-sheet pg-exam-picker-sheet",
      bodyClassName: "pg-filter-body",
      title: "Matérias e assuntos",
      subtitle: "Sem seleção marcada, todas as matérias entram na prova.",
      closeLabel: "Fechar seleção"
    });
    const { body, footer } = picker;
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
      searchInput.focus();
    });
    searchWrap.append(searchIco, searchInput, searchClear);

    const listHost = el("div", null, "pg-nf-disc-list");
    body.append(searchWrap, listHost);

    const draftDiscs = new Set(config.disciplineIds);
    const draftNodes = new Set(config.nodeIds);
    const expandedDiscs = new Set();

    const norm = root.Papiragram?.feedEngine?.normalizeSearchText ||
      (value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim());

    function renderList() {
      const activeKey = root.document?.activeElement?.dataset?.examPickerFocus;
      let nextFocus;
      function preserveFocus(control, key) {
        control.dataset.examPickerFocus = key;
        if (activeKey === key) nextFocus = control;
      }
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
        const allTopicsSelected = topics.length > 0 && topics.every(t => draftNodes.has(t.id));
        const allSelected = draftDiscs.has(disc.id) || allTopicsSelected;
        const someTopicSelected = topics.some(t => draftNodes.has(t.id));
        const checkState = allSelected ? "all" : someTopicSelected ? "some" : "none";
        const isOpen = expandedDiscs.has(disc.id) || Boolean(q);

        const row = el("div", null, "pg-nf-disc-row");
        const mainBtn = el("button", null, "pg-nf-disc-main");
        mainBtn.type = "button";
        preserveFocus(mainBtn, "expand-" + disc.id);
        mainBtn.setAttribute("aria-expanded", String(isOpen));

        const av = el("span", uiKit.disciplineInitials(disc.name), "ig-avatar-inner pg-nf-disc-av");
        av.setAttribute("aria-hidden", "true");
        uiKit?.applyDisciplineAvatar?.(av, disc.slug || disc.name, disc.name, disc.avatar_url);
        const meta = el("span", null, "pg-nf-disc-meta");
        meta.append(el("span", disc.name, "pg-nf-disc-title"));
        const selCount = allSelected ? topics.length : topics.filter(t => draftNodes.has(t.id)).length;
        if (topics.length) {
          meta.append(el("span", selCount ? number(selCount) + " de " + number(topics.length) + " assuntos" : number(topics.length) + " assuntos", "pg-nf-disc-count"));
        } else {
          meta.append(el("span", allSelected ? "Selecionada" : "Toque para selecionar", "pg-nf-disc-count"));
        }
        const checkSpacer = el("span");
        checkSpacer.setAttribute("aria-hidden", "true");
        const chev = el("span", null, "pg-nf-chev" + (isOpen ? " is-open" : ""));
        if (topics.length && ICONS.chevronDown) chev.append(ICONS.chevronDown());
        mainBtn.append(av, meta, checkSpacer, chev);
        mainBtn.addEventListener("click", () => {
          if (!topics.length) {
            if (allSelected) draftDiscs.delete(disc.id);
            else draftDiscs.add(disc.id);
            renderList();
            updateFooter();
            return;
          }
          if (expandedDiscs.has(disc.id)) expandedDiscs.delete(disc.id);
          else expandedDiscs.add(disc.id);
          renderList();
        });

        const checkBtn = el("button", null, "pg-nf-disc-check");
        checkBtn.type = "button";
        preserveFocus(checkBtn, disc.id);
        checkBtn.setAttribute("role", "checkbox");
        checkBtn.setAttribute("aria-label", "Selecionar " + disc.name);
        const discCheck = uiKit.selectionCheck("lg");
        uiKit.setSelectionCheck(checkBtn, discCheck, checkState);
        checkBtn.append(discCheck);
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
            preserveFocus(tBtn, topic.id);
            tBtn.setAttribute("role", "checkbox");
            const topicCheck = uiKit.selectionCheck("sm");
            uiKit.setSelectionCheck(tBtn, topicCheck, tChecked ? "all" : "none");
            tBtn.append(
              topicCheck,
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
      nextFocus?.focus();
    }

    const clearBtn = uiKit.actionButton({
      label: "Limpar",
      variant: "text",
      onClick: () => {
        draftDiscs.clear();
        draftNodes.clear();
        renderList();
        updateFooter();
      }
    });

    const applyBtn = uiKit.actionButton({
      label: "Aplicar seleção",
      variant: "primary",
      className: "pg-nf-apply",
      onClick: () => {
        config.disciplineIds = draftDiscs;
        config.nodeIds = draftNodes;
        picker.close();
        onApply();
      }
    });

    function updateFooter() {
      const count = draftDiscs.size + draftNodes.size;
      clearBtn.disabled = count === 0;
      applyBtn.textContent = count === 0 ? "Usar todas as matérias" : "Aplicar filtros (" + number(count) + ")";
    }

    footer.append(clearBtn, applyBtn);
    searchInput.addEventListener("input", renderList);
    renderList();
    updateFooter();
    picker.open();
  }

  root.Papiragram = Object.assign(root.Papiragram || {}, { examPicker: Object.freeze({ openTopicPicker }) });
})(typeof window !== "undefined" ? window : globalThis);
