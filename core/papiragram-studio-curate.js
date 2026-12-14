(function (root) {
  "use strict";

  const pg = root.Papiragram;
  const REASONS = {
    gabarito_errado: "Gabarito errado", desatualizada: "Desatualizada", enunciado_ambiguo: "Enunciado ambíguo",
    erro_texto: "Erro no texto", assunto_trocado: "Assunto trocado", repetida: "Repetida"
  };
  let load;
  let filterRadar;
  const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

  function init(ui) {
    const { control, el, button, table, notice, toast, confirm, number, client, draftApprovalCopy, refreshCatalog,
      types, statuses, tiers, addOptions, curatePageSize, saveScope, pill, copy } = ui;
    const host = control("curate-host");
    const batch = control("curate-batch");
    const search = control("curate-ref");
    const status = control("curate-status");
    const cardFilter = control("curate-card");
    const subject = control("curate-subject");
    const lot = control("curate-lot");
    const reports = control("curate-reports");
    const bulk = control("curate-all-drafts");
    const editDialog = control("edit-dialog");
    const editDifficulty = control("edit-tier");
    const editStatus = control("edit-status");
    const editPayload = control("edit-payload");
    const editBasis = control("edit-basis");
    const editValidation = control("edit-validation");
    const editSave = control("edit-save");
    const selected = new Map();
    const canApprove = card => card.status !== "aprovado" &&
      (card.dossier_id === null || Boolean(card.reviewed_by));
    const canEdit = card => card.dossier_id === null ||
      (Boolean(card.dossier_id) && card.status !== "aprovado" && !card.reviewed_by);
    const canArchive = card => card.status !== "arquivado";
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
      if (editDialog.open) return;
      editing = card;
      control("edit-meta").textContent = card.id + " · " + (types[card.card_type] || card.card_type);
      control("edit-concept").value = card.concept_key || "";
      control("edit-refs").value = (card.legal_refs || []).join(", ");
      editDifficulty.value = card.difficulty_tier || "";
      editStatus.value = card.status;
      editStatus.querySelector('[value="aprovado"]').disabled = card.status !== "aprovado" && !canApprove(card);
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
        const statusChange = editStatus.value !== editing.status ? editStatus.value : null;
        editValidation.textContent = statusChange === "desatualizado"
          ? "O card sai do feed. As respostas deixam de contar na proficiência e no Caderno de Erros."
          : statusChange === "arquivado" ? "O card sai do feed e o histórico de estudo é preservado." : "Conteúdo válido.";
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
        value === "approved" ? "Os cards aprovados ficam disponíveis no feed."
          : "Os cards arquivados saem do feed. As respostas, o Caderno de Erros e a proficiência são preservados.",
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
      const approvable = [...selected.values()].filter(canApprove).length;
      const archivable = [...selected.values()].filter(canArchive).length;
      approve.textContent = "Aprovar selecionados (" + number(approvable) + ")";
      archive.textContent = "Arquivar selecionados (" + number(archivable) + ")";
      approve.disabled = !result || !approvable;
      archive.disabled = !result || !archivable;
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
        detail.append(el("summary", number(card.report_count) + " pendentes", "pg-studio-badge is-warning"));
        const reasons = el("ul");
        for (const [reason, count] of Object.entries(card.reasons_summary || {})) {
          reasons.append(el("li", (REASONS[reason] || reason) + " · " + number(count)));
        }
        detail.append(reasons);
        const pending = el("div");
        pending.setAttribute("aria-live", "polite");
        detail.append(pending);
        let started = false;
        async function loadReports(at) {
          pending.replaceChildren(el("p", "Buscando denúncias…"));
          try {
            const entries = await client.cardReports(card.id, at, request?.signal);
            if (!detail.isConnected) return;
            pending.replaceChildren();
            if (entries.length) pending.append(el("p", "Denúncias " + number(at + 1) + " a " +
              number(at + entries.length) + " de " + number(card.report_count) + " pendentes."));
            else pending.append(el("p", at ? "Não há mais denúncias nesta página." : "Nenhuma denúncia pendente."));
            for (const entry of entries) {
              const row = el("div", null, "pg-native-row");
              const copy = el("div", null, "pg-native-row-copy");
              copy.append(el("strong", REASONS[entry.reason] || entry.reason));
              if (entry.details) copy.append(el("small", entry.details));
              const actions = el("div", null, "pg-studio-actions");
              for (const [status, label] of [["corrigido", "Marcar como corrigida"], ["anulado", "Anular questão"],
                ["improcedente", "Marcar como improcedente"]]) {
                actions.append(button(label, () => confirm(label,
                  status === "anulado"
                    ? "A questão sai do feed. As respostas deixam de contar na proficiência e no Caderno de Erros."
                    : "A decisão encerra esta denúncia. Confira o conteúdo do card antes de confirmar.",
                  async () => {
                    const resolution = await client.resolveReport(entry.id, status);
                    return Number(Boolean(resolution?.changed));
                  })));
              }
              copy.append(actions);
              row.append(copy);
              pending.append(row);
            }
            if (at) pending.append(button("Denúncias anteriores", () => loadReports(at - 20)));
            if (entries.length === 20 && at + entries.length < card.report_count) {
              pending.append(button("Mais denúncias", () => loadReports(at + 20)));
            }
          } catch (_) {
            if (detail.isConnected) notice(pending, "Não deu pra carregar as denúncias deste card.", () => loadReports(at));
          }
        }
        detail.addEventListener("toggle", () => {
          if (!detail.open || started) return;
          started = true;
          return loadReports(0);
        });
        td.append(detail);
      } else td.textContent = "—";
      return td;
    }

    function render() {
      const cards = result.cards;
      bulk.disabled = !(result.standalone_draft_count > 0);
      bulk.textContent = "Aprovar rascunhos avulsos";
      bulk.title = result.factory_draft_count > 0 ? "Os rascunhos da Fábrica v2 ficam na Fila de revisão." : "";
      if (!cards.length) {
        notice(host, "Nenhum card neste recorte. Troque os filtros para continuar.");
        updateSelection();
        return;
      }
      const selectPage = check("Selecionar todos os cards da página");
      selectPage.dataset.selectPage = "";
      const identityHeader = el("span", null, "pg-studio-row-links");
      identityHeader.append(selectPage, " Card");
      selectPage.addEventListener("change", () => {
        for (const card of cards) {
          if (selectPage.checked) selected.set(card.id, card);
          else selected.delete(card.id);
        }
        for (const item of host.querySelectorAll("[data-card-check]")) item.checked = selectPage.checked;
        updateSelection();
      });
      const body = el("tbody");
      for (const card of cards) {
        const tr = body.insertRow();
        const identity = el("th");
        identity.scope = "row";
        const checkbox = check("Selecionar " + (card.concept_key || card.id));
        checkbox.dataset.cardCheck = "";
        checkbox.checked = selected.has(card.id);
        checkbox.addEventListener("change", () => {
          if (checkbox.checked) selected.set(card.id, card);
          else selected.delete(card.id);
          updateSelection();
        });
        const payload = card.content_payload || {};
        const snippet = payload.enunciado || payload.title || payload.pergunta || payload.front || payload.texto || payload.titulo || "";
        const idWrap = el("div", null, "pg-studio-curate-id");
        const idBody = el("div", null, "pg-studio-curate-id-body");
        const idHead = el("div", null, "pg-studio-curate-id-head");
        idHead.append(el("strong", card.concept_key || "Sem chave"));
        if (copy) {
          const copyBtn = button("Copiar ID", async () => {
            try { await copy(card.id); toast("ID do card copiado."); }
            catch (_) { toast("Não deu pra copiar o ID."); }
          }, "pg-studio-link");
          copyBtn.title = "ID: " + card.id;
          idHead.append(copyBtn);
        }
        idBody.append(idHead);
        if (snippet) idBody.append(el("small", snippet, "pg-studio-curate-snippet"));
        idWrap.append(checkbox, idBody);
        identity.append(idWrap);
        const actions = el("td");
        const row = el("div", null, "pg-studio-actions pg-studio-curate-actions");
        if (canEdit(card)) row.append(button("Editar", () => openEdit(card)));
        if (canApprove(card)) row.append(button("Aprovar", () => setStatus([card.id], "approved")));
        if (canArchive(card)) row.append(button("Arquivar", () => setStatus([card.id], "archived")));
        actions.append(row);
        const kind = contracts.isFlashcard(card) ? "flashcard" : card.content_payload?.formato;
        const statusLabel = statuses[card.status] || card.status;
        const statusTone = card.status === "aprovado" ? "is-success"
          : (card.status === "gerado_ia" || card.status === "revisao" || card.status === "desatualizado") ? "is-warning" : "";
        const statusCell = el("td");
        statusCell.append(pill ? pill(statusLabel, statusTone) : el("span", statusLabel));
        tr.append(identity, el("td", types[kind] || types[card.card_type] || card.card_type),
          statusCell, el("td", (card.legal_refs || []).join(", ") || "—"),
          reportCell(card), actions);
      }

      const pagination = el("div", null, "pg-studio-pagination");
      const counts = el("span", number(offset + 1) + " a " + number(offset + cards.length) + " de " + number(result.total));
      const previous = button("Anterior", () => fetchPage(offset - curatePageSize));
      previous.disabled = offset === 0;
      const next = button("Próxima", () => fetchPage(offset + curatePageSize));
      next.disabled = offset + cards.length >= result.total;
      pagination.append(counts, previous, next);
      host.replaceChildren(table([identityHeader, "Tipo", "Status", "Referência legal", "Denúncias", "Ações"],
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
        for (const card of data.cards) if (selected.has(card.id)) selected.set(card.id, card);
        render();
      } catch (err) {
        if (!current.signal.aborted) {
          const message = err.code === "PGRST202" ? "Os filtros por card, assunto e lote dependem da atualização do banco."
            : "Não deu pra buscar os cards. " + err.message;
          notice(host, message, () => fetchPage(at));
        }
      }
    }

    function applyFilters() {
      const card = cardFilter.value.trim();
      const node = subject.value.trim();
      const batch = lot.value.trim();
      saveScope?.("curate", { card, node, lot: batch });
      const next = { p_status: status.value, p_query: search.value.trim(), p_reports: reports.getAttribute("aria-pressed") === "true" };
      if (card || node || batch) Object.assign(next, { p_card_id: card || null, p_subject: node, p_batch: batch });
      if (JSON.stringify(filters) !== JSON.stringify(next)) selected.clear();
      filters = next;
      if (card && !UUID.test(card)) {
        request?.abort();
        result = null;
        bulk.disabled = true;
        notice(host, "Digite o UUID completo do card ou limpe esse filtro.");
        updateSelection();
        filters = undefined;
        return;
      }
      return fetchPage(0);
    }

    filterRadar = scope => {
      cardFilter.value = scope.card || "";
      subject.value = scope.node || "";
      lot.value = scope.lot || "";
      const adv = control("curate-advanced");
      if (adv && (scope.card || scope.lot)) adv.open = true;
      status.value = search.value = "";
      reports.setAttribute("aria-pressed", "false");
      filters = undefined;
      selected.clear();
    };
    load = () => filters ? fetchPage(offset) : applyFilters();
    control("curate-form").addEventListener("submit", event => { event.preventDefault(); applyFilters(); });
    status.addEventListener("change", applyFilters);
    reports.addEventListener("click", () => {
      reports.setAttribute("aria-pressed", String(reports.getAttribute("aria-pressed") !== "true"));
      applyFilters();
    });
    control("curate-approve-selected").addEventListener("click", () => {
      const ids = [...selected.values()].filter(canApprove).map(card => card.id);
      if (result && ids.length) setStatus(ids, "approved");
    });
    control("curate-archive-selected").addEventListener("click", () => {
      const ids = [...selected.values()].filter(canArchive).map(card => card.id);
      if (result && ids.length) setStatus(ids, "archived");
    });
    control("curate-clear").addEventListener("click", () => {
      selected.clear();
      for (const item of host.querySelectorAll("[data-card-check]")) item.checked = false;
      updateSelection();
    });
    bulk.addEventListener("click", () => {
      const count = result?.standalone_draft_count;
      if (!(count > 0)) return;
      const { p_query: query, p_reports: onlyReports, p_card_id, p_subject, p_batch } = filters;
      const radar = Object.hasOwn(filters, "p_card_id") ? { p_card_id, p_subject, p_batch } : null;
      confirm("Aprovar rascunhos avulsos",
        draftApprovalCopy(count, result.factory_draft_count, "deste recorte, incluindo outras páginas"),
        async () => {
          const changed = await client.approveDrafts({ query, reports: onlyReports, count, ...(radar ? { radar } : {}) });
          selected.clear();
          return changed;
        });
    });

    editPayload.addEventListener("input", validateEdit);
    editStatus.addEventListener("change", validateEdit);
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
        const patch = {
          concept_key: control("edit-concept").value.trim() || null,
          legal_refs: control("edit-refs").value.split(",").map(value => value.trim()).filter(Boolean),
          difficulty_tier: editDifficulty.value || null, content_payload: payload
        };
        await client.editCard(editing.id, { ...patch, status: editStatus.value });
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

  pg.studioCurate = { init, filterRadar: scope => filterRadar(scope), load: () => load?.() };
})(window);
