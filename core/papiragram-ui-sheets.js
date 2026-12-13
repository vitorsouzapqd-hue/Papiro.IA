(function (root) {
  "use strict";

  const getUiKit = () => root.Papiragram?.uiKit || (typeof require === "function" ? require("./papiragram-ui-kit.js") : {});

  function createSelectionChecks() {
    const { element } = getUiKit();
    return {
      selectionCheck(size) {
        const circle = element("span", null, "pg-nf-check is-" + size);
        circle.setAttribute("aria-hidden", "true");
        circle.append(element("span", null, "pg-nf-check-mark"));
        return circle;
      },
      setSelectionCheck(btn, circle, state) {
        circle.dataset.state = state;
        btn.setAttribute("aria-checked", state === "all" ? "true" : state === "some" ? "mixed" : "false");
      }
    };
  }

  async function openCycleModal({ api, study, analytics, profile, onSave } = {}) {
    const doc = root.document;
    const cycleApi = root.Papiragram?.cycle;
    const uiKit = getUiKit();
    const { element, svgEl, ICONS, number, applyDisciplineAvatar, disciplineInitials,
      bottomSheet, chipBar, actionButton, selectionCheck, setSelectionCheck } = uiKit;
    if (!doc || !cycleApi || !api) return;

    const existing = doc.getElementById("pg-cycle-backdrop");
    if (existing) {
      existing.querySelector("button")?.focus();
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    const allPages = root.mhPapiragramStudy.all;
    const selected = new Set();
    const rows = new Map();
    let selectionRevision = 0;

    const modal = bottomSheet({
      mode: "overlay",
      id: "pg-cycle-backdrop",
      className: "pg-filter-sheet",
      backdropClassName: "pg-selection-backdrop",
      bodyClassName: "pg-filter-body",
      title: "Feed Personalizado",
      subtitle: "Escolha uma prova pra marcar as matérias dela ou monte seu ciclo do seu jeito.",
      titleId: "pg-cycle-title",
      subtitleId: "pg-cycle-description",
      closeLabel: "Fechar Feed Personalizado",
      onClose: () => controller.abort()
    });

    const presets = element("div", null, "pg-cycle-presets");
    const careerSlot = element("div");
    let careerGroup = "";
    const examField = element("details", null, "pg-cycle-exam-field");
    const exam = element("summary", null, "pg-cycle-select");
    exam.setAttribute("aria-disabled", "true");
    const examLabel = element("span", "Carregando provas…");
    const examOptions = element("div", null, "pg-cycle-exam-options");
    const examIcon = ICONS.clipboard();
    const examChevron = ICONS.chevronDown();
    examIcon.setAttribute("aria-hidden", "true");
    examChevron.setAttribute("aria-hidden", "true");
    exam.append(examIcon, examLabel, examChevron);
    examField.append(exam, examOptions);
    exam.addEventListener("click", event => {
      if (!examOptions.childElementCount) event.preventDefault();
    });
    presets.append(careerSlot, examField);

    const tools = element("div", null, "pg-cycle-tools");
    const countLabel = element("span", "Carregando matérias…", "pg-cycle-count");
    countLabel.setAttribute("role", "status");
    const toggleAll = actionButton({ label: "Selecionar todas", variant: "text", disabled: true, onClick: () => select(rows.keys()) });
    tools.append(countLabel, toggleAll);

    const list = element("div", null, "pg-nf-disc-list");
    const clear = actionButton({ label: "Limpar", variant: "text", disabled: true, onClick: () => select([]) });
    const save = actionButton({
      label: "Salvar ciclo",
      variant: "primary",
      className: "pg-nf-apply",
      disabled: true,
      onClick: () => {
        if (!selected.size) return;
        const ids = [...rows.keys()].filter(id => selected.has(id));
        cycleApi.setIds(ids, profile?.user_id);
        modal.close();
        onSave?.(ids);
      }
    });
    modal.footer.append(clear, save);
    modal.body.append(presets, tools, list);
    modal.root.addEventListener("keydown", event => {
      if (event.key === "Escape" && examField.open && examField.contains(doc.activeElement)) {
        event.preventDefault();
        event.stopPropagation();
        examField.open = false;
        exam.focus();
      } else if (event.key === "Tab") {
        const controls = [...modal.sheet.querySelectorAll("button:not(:disabled), summary")].filter(c => c.getClientRects().length);
        const first = controls[0];
        const last = controls.at(-1);
        if ((event.shiftKey && doc.activeElement === first) || (!event.shiftKey && doc.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }
    });
    modal.open();

    function syncSelection() {
      const count = selected.size;
      const total = rows.size;
      for (const [id, { row, circle }] of rows) {
        setSelectionCheck(row, circle, selected.has(id) ? "all" : "none");
      }
      countLabel.textContent = total ? number(count) + " de " + number(total) +
        (total === 1 ? " matéria selecionada" : " matérias selecionadas") : "Nenhuma matéria disponível.";
      toggleAll.disabled = count === total;
      clear.disabled = save.disabled = !count;
    }

    function select(ids) {
      selectionRevision++;
      selected.clear();
      for (const id of ids) if (rows.has(id)) selected.add(id);
      syncSelection();
    }

    try {
      const cachedNodes = study?.allNodes?.();
      const allNodes = cachedNodes?.length ? cachedNodes : await allPages(page => api.listTaxonomyNodes({ ...page, signal }));
      if (signal.aborted) return;
      const activeNodes = allNodes.filter(node => node.is_active !== false);
      const nodeMap = new Map(activeNodes.map(node => [node.id, node]));
      const parents = new Set(activeNodes.map(node => node.parent_id).filter(Boolean));
      const disciplines = activeNodes.filter(node => node.level === 1).sort(root.Papiragram.compareTaxonomyNodes);

      function disciplineId(nodeId) {
        let node = nodeMap.get(nodeId);
        while (node?.parent_id) node = nodeMap.get(node.parent_id);
        return node?.level === 1 ? node.id : null;
      }

      const topicCounts = new Map();
      for (const node of activeNodes) {
        if (node.level === 1 || parents.has(node.id)) continue;
        const id = disciplineId(node.id);
        if (id) topicCounts.set(id, (topicCounts.get(id) || 0) + 1);
      }

      const publishedIds = (analytics?.getSnapshot?.()?.disciplines || [])
        .filter(d => (d.id ?? d.discipline_id) && (Number(d.total_cards || d.approved_cards || 0) > 0 || d.topics?.length))
        .map(d => d.id ?? d.discipline_id);
      if (!publishedIds.length) {
        publishedIds.push(...new Set((study?.topics?.() || []).map(topic => topic.discipline_id).filter(Boolean)));
      }

      for (const disc of disciplines) {
        const row = element("button", null, "pg-nf-disc pg-cycle-row");
        row.type = "button";
        row.setAttribute("role", "checkbox");
        row.addEventListener("click", () => {
          selectionRevision++;
          if (selected.has(disc.id)) selected.delete(disc.id);
          else selected.add(disc.id);
          syncSelection();
        });
        const avatar = element("span", disciplineInitials(disc.name), "ig-avatar-inner pg-nf-disc-av");
        avatar.setAttribute("aria-hidden", "true");
        applyDisciplineAvatar(avatar, disc.name, disc.slug, disc.avatar_url);
        const info = element("span", null, "pg-nf-disc-meta");
        const topics = topicCounts.get(disc.id) || 0;
        info.append(element("span", disc.name, "pg-nf-disc-title"),
          element("span", number(topics) + (topics === 1 ? " assunto" : " assuntos"), "pg-nf-disc-count"));
        const circle = selectionCheck("lg");
        row.append(avatar, info, circle);
        rows.set(disc.id, { row, circle });
        list.append(row);
      }

      select(cycleApi.resolveActiveIds(disciplines, publishedIds, profile?.user_id));
      if (!rows.size) return;

      const templates = (await allPages(page => api.listExamTemplates({ ...page, signal })).catch(() => []))
        .filter(template => template.id && String(template.title || template.name || "").trim());
      if (signal.aborted) return;
      const labels = { policial: "Policial", tribunais: "Tribunais", fiscal: "Fiscal", geral: "Geral" };
      const icons = {
        fiscal: () => svgEl("0 0 24 24", [["rect", { x: 5, y: 3, width: 14, height: 18, rx: 2 }], ["path", { d: "M8 8h8m-8 4h2m4 0h2m-8 4h2m4 0h2" }]]),
        policial: () => svgEl("0 0 24 24", [["path", { d: "M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Z" }]]),
        tribunais: () => svgEl("0 0 24 24", [["path", { d: "m3 9 9-5 9 5H3Zm1 11h16M7 10v6m5-6v6m5-6v6M3 17h18" }]]),
        geral: ICONS.clipboard
      };
      const groups = [...new Set(templates.map(template => template.career_group).filter(Boolean))];
      groups.sort((a, b) => (labels[a] || a).localeCompare(labels[b] || b, "pt-BR"));
      const careersBar = chipBar({
        items: ["", ...groups].map(group => {
          const icon = (Object.hasOwn(icons, group) ? icons[group] : ICONS.grid)();
          icon.setAttribute("aria-hidden", "true");
          return { id: group, label: group ? labels[group] || group : "Todas", icon, dataset: { career: group } };
        }),
        value: careerGroup,
        ariaLabel: "Tipo de carreira",
        className: "pg-cycle-careers",
        onSelect: group => {
          if (careerGroup === group) return;
          careerGroup = group;
          selectionRevision++;
          careersBar.sync(careerGroup);
          syncSelection();
          filterExams();
        }
      });
      careerSlot.replaceWith(careersBar);

      function filterExams() {
        const matches = templates.filter(template => !careerGroup || template.career_group === careerGroup);
        examField.open = false;
        examLabel.textContent = matches.length ? "Escolher prova" : "Nenhuma prova disponível";
        exam.setAttribute("aria-disabled", String(!matches.length));
        examOptions.replaceChildren(...matches.map(template => {
          const title = template.title || template.name;
          const option = element("button", title, "pg-native-row");
          option.type = "button";
          option.addEventListener("click", () => chooseExam(template.id, title));
          return option;
        }));
      }

      async function chooseExam(templateId, title) {
        examField.open = false;
        examLabel.textContent = title;
        exam.focus();
        const revision = ++selectionRevision;
        syncSelection();
        countLabel.textContent = "Carregando matérias da prova…";
        try {
          const links = await allPages(page => api.listExamTemplateNodes({ ...page, templateId, signal }));
          if (signal.aborted || revision !== selectionRevision) return;
          const ids = new Set(links.map(link => disciplineId(link.node_id)).filter(id => rows.has(id)));
          if (ids.size) select(ids);
          else {
            examLabel.textContent = "Escolher prova";
            countLabel.textContent = "Esta prova ainda não tem matérias no ciclo.";
          }
        } catch (_) {
          if (!signal.aborted && revision === selectionRevision) {
            examLabel.textContent = "Escolher prova";
            countLabel.textContent = "Não deu pra carregar esta prova. Tenta de novo.";
          }
        }
      }
      filterExams();
    } catch (_) {
      if (!signal.aborted) countLabel.textContent = "Não deu pra carregar as matérias. Tenta abrir o ciclo de novo.";
    }
  }

  function openReportSheet({ card, item, disciplineSlug = null, proficiencyLevel = null, profile = null, api = null, onReported = null } = {}) {
    const doc = root.document;
    const reports = root.Papiragram?.reports;
    const { element, bottomSheet, actionButton } = getUiKit();
    if (!doc || !reports || !card?.id) return;

    doc.getElementById("pg-report-backdrop")?.remove();
    const modal = bottomSheet({
      mode: "overlay",
      id: "pg-report-backdrop",
      className: "pg-report-sheet",
      backdropClassName: "pg-report-backdrop",
      bodyClassName: "pg-report-body",
      padded: true,
      title: "Sinalizar problema",
      ariaLabel: "Sinalizar problema no card",
      closeLabel: "Fechar sinalização"
    });

    const shortId = String(card.id).slice(0, 8);
    const typeLabels = { question: "Questão", carousel: "Carrossel", short_post: "Post", poll: "Enquete", photo_post: "Foto" };
    const cardRef = element("p", (typeLabels[card.card_type] || "Card") + " · #" + shortId + (disciplineSlug ? " · " + disciplineSlug : ""), "pg-report-ref");

    let selectedReason = null;
    const reasonsGrid = element("div", null, "pg-report-reasons");
    const reasonBtns = [];

    const disputeLabel = element("label", null, "pg-report-check");
    const disputeCb = element("input");
    disputeCb.type = "checkbox";
    const isErrorAttempt = Boolean(item?.resolved && item?.correct === false);
    disputeCb.checked = isErrorAttempt;
    disputeLabel.append(disputeCb, element("span", "Desconsiderar esta tentativa nas minhas estatísticas até a revisão"));
    disputeLabel.hidden = true;

    const inputWrap = element("div", null, "pg-report-input-wrap");
    const input = element("textarea", null, "pg-report-input");
    input.rows = 2;
    input.maxLength = 280;
    input.placeholder = "Quer explicar o porquê em 1 frase? (opcional)";
    inputWrap.append(input);

    const statusMsg = element("p", "", "pg-report-status");
    statusMsg.setAttribute("role", "status");

    const sendBtn = actionButton({
      label: "Enviar sinalização",
      variant: "primary",
      disabled: true,
      onClick: async () => {
        if (!selectedReason) return;
        sendBtn.disabled = true;
        statusMsg.textContent = "Registrando sinalização…";
        try {
          const res = await reports.submitReport({
            card,
            reason: selectedReason,
            details: input.value,
            wasCorrect: item?.resolved ? Boolean(item.correct) : null,
            selectedOption: item?.chosen || null,
            proficiencyLevel,
            disciplineSlug,
            disputeAttempt: !disputeLabel.hidden && disputeCb.checked,
            userId: profile?.user_id || null,
            api
          });
          modal.close();
          if (typeof onReported === "function") onReported(res);
        } catch (err) {
          statusMsg.textContent = err?.message || "Não foi possível enviar agora.";
          sendBtn.disabled = false;
        }
      }
    });
    modal.footer.append(sendBtn);

    reports.REPORT_REASONS.forEach(r => {
      const pill = element("button", r.label, "pg-report-pill");
      pill.type = "button";
      pill.dataset.reason = r.id;
      pill.setAttribute("aria-pressed", "false");
      pill.addEventListener("click", () => {
        selectedReason = r.id;
        reasonBtns.forEach(b => {
          const active = b.dataset.reason === r.id;
          b.classList.toggle("is-selected", active);
          b.setAttribute("aria-pressed", String(active));
        });
        disputeLabel.hidden = !(isErrorAttempt && (r.id === "gabarito_errado" || r.id === "desatualizada"));
        sendBtn.disabled = false;
      });
      reasonBtns.push(pill);
      reasonsGrid.append(pill);
    });

    modal.body.append(cardRef, reasonsGrid, disputeLabel, inputWrap, statusMsg);
    modal.open();
  }

  function openShareChoiceMenu({ onSharePng, onShareChallenge } = {}) {
    const doc = root.document;
    const { bottomSheet, actionButton } = getUiKit();
    if (!doc) return;
    doc.getElementById("pg-share-choice-backdrop")?.remove();

    const modal = bottomSheet({
      mode: "overlay",
      id: "pg-share-choice-backdrop",
      className: "pg-share-choice-sheet",
      backdropClassName: "pg-share-choice-backdrop",
      bodyClassName: "pg-share-choice-body",
      padded: true,
      title: "Compartilhar card",
      ariaLabel: "Opções de compartilhamento",
      closeLabel: "Fechar opções"
    });

    const optChallenge = actionButton({
      label: "Desafiar amigo (Link com prévia)",
      variant: "primary",
      className: "pg-share-choice-btn",
      onClick: () => {
        modal.close();
        if (typeof onShareChallenge === "function") onShareChallenge();
      }
    });
    const optPng = actionButton({
      label: "Baixar imagem para Stories (1080×1920)",
      variant: "secondary",
      fullWidth: true,
      className: "pg-share-choice-btn",
      onClick: () => {
        modal.close();
        if (typeof onSharePng === "function") onSharePng();
      }
    });

    modal.body.append(optChallenge, optPng);
    modal.open();
  }

  const uiSheets = Object.freeze({
    ...createSelectionChecks(),
    openCycleModal,
    openReportSheet,
    openShareChoiceMenu
  });

  if (typeof module === "object" && module.exports) {
    module.exports = uiSheets;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, { uiSheets });
  }
})(typeof window !== "undefined" ? window : globalThis);
