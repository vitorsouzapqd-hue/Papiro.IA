(function (root) {
  "use strict";

  const pg = root.Papiragram;
  const REASONS = {
    gabarito_errado: "Gabarito errado", desatualizada: "Desatualizada", enunciado_ambiguo: "Enunciado ambíguo",
    erro_texto: "Erro no texto", assunto_trocado: "Assunto trocado", repetida: "Repetida"
  };
  let load;

  function init(ui) {
    const { control, el, button, table, notice, toast, pill, confirm, number, client, refreshCatalog,
      types, statuses, tiers, addOptions, curatePageSize } = ui;
    const host = control("curate-host");
    const batch = control("curate-batch");
    const search = control("curate-ref");
    const status = control("curate-status");
    const reports = control("curate-reports");
    const bulk = control("curate-all-drafts");
    const editDialog = control("edit-dialog");
    const editDifficulty = control("edit-tier");
    const editStatus = control("edit-status");
    const editPayload = control("edit-payload");
    const editBasis = control("edit-basis");
    const editValidation = control("edit-validation");
    const editSave = control("edit-save");
    const selected = new Set();
    const contracts = root.mhPapiragramContracts;
    let offset = 0;
    let filters;
    let request;
    let result;
    let editing;
    let saving = false;

    addOptions(status, statuses);
    addOptions(editDifficulty, tiers);
    addOptions(editStatus, {
      gerado_ia: "Rascunho", aprovado: "Aprovado", arquivado: "Arquivado",
      revisao: "Em revisão", desatualizado: "Desatualizado"
    });

    function openEdit(card) {
      editing = card;
      control("edit-meta").textContent = card.id + " · " + (types[card.card_type] || card.card_type);
      control("edit-concept").value = card.concept_key || "";
      control("edit-refs").value = (card.legal_refs || []).join(", ");
      editDifficulty.value = card.difficulty_tier || "";
      editStatus.value = card.status;
      editStatus.querySelector('[value="aprovado"]').disabled = card.status !== "aprovado" &&
        Boolean(card.content_payload?.sub_angle);
      editPayload.value = JSON.stringify(card.content_payload, null, 2);
      validateEdit();
      editDialog.showModal();
    }

    function validateEdit() {
      if (!editing || saving) return null;
      editBasis.replaceChildren();
      editBasis.hidden = true;
      try {
        const raw = JSON.parse(editPayload.value);
        const normalized = contracts.normalizePayload(editing.card_type, raw);
        const basis = pg.normativeBasisBlock(normalized.normative_basis, { expanded: true });
        if (basis) {
          editBasis.append(basis);
          editBasis.hidden = false;
        }
        editValidation.textContent = "Conteúdo válido.";
        editValidation.classList.remove("is-error");
        editSave.disabled = false;
        return raw;
      } catch (err) {
        editValidation.textContent = "Confira o JSON. " + err.message;
        editValidation.classList.add("is-error");
        editSave.disabled = true;
        return null;
      }
    }

    function setStatus(ids, value) {
      const label = value === "approved" ? "Aprovar" : "Arquivar";
      confirm(label + (ids.length === 1 ? " 1 card" : " " + number(ids.length) + " cards"),
        value === "approved" ? "Os cards aprovados ficam disponíveis no feed." : "Os cards arquivados saem do feed.",
        async () => {
          const changed = await client.setStatus(ids, value);
          ids.forEach(id => selected.delete(id));
          return changed;
        });
    }

    function updateSelection() {
      const count = selected.size;
      const approve = control("curate-approve-selected");
      const archive = control("curate-archive-selected");
      const selectPage = host.querySelector("[data-select-page]");
      batch.hidden = count === 0;
      control("curate-selection").textContent = number(count) + (count === 1 ? " selecionado" : " selecionados");
      approve.textContent = "Aprovar selecionados (" + number(count) + ")";
      archive.textContent = "Arquivar selecionados (" + number(count) + ")";
      approve.disabled = archive.disabled = !result;
      if (selectPage && result) {
        const onPage = result.cards.filter(card => selected.has(card.id)).length;
        selectPage.checked = onPage === result.cards.length;
        selectPage.indeterminate = onPage > 0 && !selectPage.checked;
      }
    }

    function check(label) {
      const input = el("input", null, "pg-studio-check");
      input.type = "checkbox";
      input.setAttribute("aria-label", label);
      return input;
    }

    function reportCell(card) {
      const td = el("td");
      if (card.report_count) {
        const detail = el("details", null, "pg-studio-health");
        detail.append(el("summary", number(card.report_count), "pg-studio-badge is-warning"));
        const reasons = el("ul");
        for (const [reason, count] of Object.entries(card.reasons_summary || {})) {
          reasons.append(el("li", (REASONS[reason] || reason) + " · " + number(count)));
        }
        detail.append(reasons);
        const pending = el("div");
        pending.setAttribute("aria-live", "polite");
        detail.append(pending);
        detail.addEventListener("toggle", async () => {
          if (!detail.open || pending.childElementCount) return;
          pending.append(el("p", "Buscando denúncias…"));
          try {
            const entries = await client.cardReports(card.id, request?.signal);
            if (!detail.isConnected) return;
            pending.replaceChildren();
            if (!entries.length) pending.append(el("p", "Nenhuma denúncia pendente."));
            for (const entry of entries) {
              const row = el("div", null, "pg-native-row");
              const copy = el("div", null, "pg-native-row-copy");
              copy.append(el("strong", REASONS[entry.reason] || entry.reason));
              if (entry.details) copy.append(el("small", entry.details));
              const actions = el("div", null, "pg-studio-actions");
              for (const [status, label] of [["corrigido", "Marcar como corrigida"], ["anulado", "Anular questão"],
                ["improcedente", "Marcar como improcedente"]]) {
                actions.append(button(label, () => confirm(label,
                  "A decisão encerra esta denúncia. Confira o conteúdo do card antes de confirmar.",
                  async () => {
                    const resolution = await client.resolveReport(entry.id, status);
                    return Number(Boolean(resolution?.changed));
                  })));
              }
              copy.append(actions);
              row.append(copy);
              pending.append(row);
            }
          } catch (_) {
            pending.replaceChildren();
            toast("Não deu pra carregar as denúncias deste card.");
          }
        });
        td.append(detail);
      } else td.textContent = "—";
      return td;
    }

    function render() {
      const cards = result.cards;
      bulk.disabled = !result.draft_count;
      bulk.textContent = "Aprovar rascunhos avulsos";
      if (!cards.length) {
        notice(host, "Nenhum card neste recorte. Troque os filtros para continuar.");
        updateSelection();
        return;
      }
      const selectPage = check("Selecionar todos os cards da página");
      selectPage.dataset.selectPage = "";
      selectPage.addEventListener("change", () => {
        for (const card of cards) {
          if (selectPage.checked) selected.add(card.id);
          else selected.delete(card.id);
        }
        for (const item of host.querySelectorAll("[data-card-check]")) item.checked = selectPage.checked;
        updateSelection();
      });
      const body = el("tbody");
      for (const card of cards) {
        const tr = body.insertRow();
        const checkCell = el("td");
        const checkbox = check("Selecionar " + (card.concept_key || card.id));
        checkbox.dataset.cardCheck = "";
        checkbox.checked = selected.has(card.id);
        checkbox.addEventListener("change", () => {
          if (checkbox.checked) selected.add(card.id);
          else selected.delete(card.id);
          updateSelection();
        });
        checkCell.append(checkbox);
        const actions = el("td");
        const row = el("div", null, "pg-studio-actions");
        row.append(button("Editar", () => openEdit(card)));
        if (card.status !== "aprovado" && !card.content_payload?.sub_angle) {
          row.append(button("Aprovar", () => setStatus([card.id], "approved")));
        }
        if (card.status !== "arquivado") row.append(button("Arquivar", () => setStatus([card.id], "archived")));
        actions.append(row);
        const kind = contracts.isFlashcard(card) ? "flashcard" : card.content_payload?.formato;
        tr.append(checkCell, el("th", card.concept_key || "Sem chave"), el("td", types[kind] || types[card.card_type] || card.card_type),
          el("td", statuses[card.status] || card.status), el("td", (card.legal_refs || []).join(", ") || "—"),
          reportCell(card), actions);
        tr.children[1].scope = "row";
      }

      const pagination = el("div", null, "pg-studio-pagination");
      const counts = el("span", number(offset + 1) + " a " + number(offset + cards.length) + " de " + number(result.total));
      const previous = button("Anterior", () => fetchPage(offset - curatePageSize));
      previous.disabled = offset === 0;
      const next = button("Próxima", () => fetchPage(offset + curatePageSize));
      next.disabled = offset + cards.length >= result.total;
      pagination.append(counts, previous, next);
      host.replaceChildren(table([selectPage, "Chave do conceito", "Tipo", "Status", "Referência legal", "Denúncias", "Ações"],
        body, "Cards para curadoria"), pagination);
      updateSelection();
    }

    async function fetchPage(at) {
      request?.abort();
      const current = new AbortController();
      request = current;
      result = null;
      bulk.disabled = true;
      updateSelection();
      notice(host, "Buscando cards…");
      try {
        const data = await client.curate({ ...filters, p_limit: curatePageSize, p_offset: at }, current.signal);
        if (current.signal.aborted) return;
        if (at > 0 && !data.cards.length) return fetchPage(Math.max(0, Math.floor((data.total - 1) / curatePageSize) * curatePageSize));
        offset = at;
        result = data;
        render();
      } catch (err) {
        if (!current.signal.aborted) notice(host, "Não deu pra buscar os cards. " + err.message, () => fetchPage(at));
      }
    }

    function applyFilters() {
      const next = { p_status: status.value, p_query: search.value.trim(), p_reports: reports.getAttribute("aria-pressed") === "true" };
      if (JSON.stringify(filters) !== JSON.stringify(next)) selected.clear();
      filters = next;
      return fetchPage(0);
    }

    load = () => filters ? fetchPage(offset) : applyFilters();
    control("curate-form").addEventListener("submit", event => { event.preventDefault(); applyFilters(); });
    status.addEventListener("change", applyFilters);
    reports.addEventListener("click", () => {
      reports.setAttribute("aria-pressed", String(reports.getAttribute("aria-pressed") !== "true"));
      applyFilters();
    });
    control("curate-approve-selected").addEventListener("click", () => setStatus([...selected], "approved"));
    control("curate-archive-selected").addEventListener("click", () => setStatus([...selected], "archived"));
    control("curate-clear").addEventListener("click", () => {
      selected.clear();
      for (const item of host.querySelectorAll("[data-card-check]")) item.checked = false;
      updateSelection();
    });
    bulk.addEventListener("click", () => {
      if (!result?.draft_count) return;
      const count = result.draft_count;
      const { p_query: query, p_reports: onlyReports } = filters;
      confirm("Aprovar rascunhos avulsos",
        "Os rascunhos avulsos deste recorte vão entrar no feed, incluindo os de outras páginas.",
        async () => {
          const changed = await client.approveDrafts({ query, reports: onlyReports, count });
          selected.clear();
          return changed;
        });
    });

    editPayload.addEventListener("input", validateEdit);
    control("edit-close").addEventListener("click", () => editDialog.close());
    control("edit-cancel").addEventListener("click", () => editDialog.close());
    editDialog.addEventListener("cancel", event => { if (saving) event.preventDefault(); });
    control("edit-form").addEventListener("submit", async event => {
      event.preventDefault();
      const payload = validateEdit();
      if (!payload) return;
      saving = true;
      const controls = [editSave, control("edit-close"), control("edit-cancel")];
      controls.forEach(node => { node.disabled = true; });
      try {
        await client.editCard(editing.id, {
          concept_key: control("edit-concept").value.trim() || null,
          legal_refs: control("edit-refs").value.split(",").map(value => value.trim()).filter(Boolean),
          difficulty_tier: editDifficulty.value || null, status: editStatus.value, content_payload: payload
        });
        editDialog.close();
        toast("Card salvo.");
        refreshCatalog();
        load();
      } catch (err) {
        editValidation.textContent = "Não deu pra salvar. " + err.message;
        editValidation.classList.add("is-error");
      } finally {
        saving = false;
        controls.forEach(node => { node.disabled = false; });
      }
    });
  }

  pg.studioCurate = { init, load: () => load?.() };
})(window);
