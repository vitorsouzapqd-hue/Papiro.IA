(function (root) {
  "use strict";

  const TIER_TARGETS = Object.freeze({
    P1: { q: 12, c: 4, t: 2 },
    P2: { q: 9, c: 3, t: 2 },
    P3: { q: 6, c: 2, t: 1 }
  });

  const CURATE_PAGE_SIZE = 50;

  function evaluateCoverage(tier, counts) {
    const target = TIER_TARGETS[tier] || TIER_TARGETS.P2;
    const q = counts.question || 0;
    const c = counts.carousel || 0;
    const t = counts.short_post || 0;
    if (q >= target.q && c >= target.c && t >= target.t) return "Meta Batida";
    if (q >= 6 && c >= 2 && t >= 1) return "Elegível Piso P3";
    return "Incompleto";
  }

  const host = typeof document !== "undefined" ? document.getElementById("pg-studio") : null;
  if (!host && typeof module === "object" && module.exports) {
    module.exports = { TIER_TARGETS, CURATE_PAGE_SIZE, evaluateCoverage };
    return;
  }
  if (!host) return;

  const pg = root.Papiragram || {};
  const contracts = root.mhPapiragramContracts;
  const el = pg.el || ((tag, text, cls) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = String(text);
    if (cls) n.className = cls;
    return n;
  });

  const statusEl = document.getElementById("pg-studio-status");
  const examSelect = document.getElementById("studio-exam-select");
  const matrixHost = document.getElementById("studio-matrix-host");
  const jsonInput = document.getElementById("studio-json-input");
  const batchInput = document.getElementById("studio-batch-id");
  const importStatusSelect = document.getElementById("studio-import-status");
  const validateBtn = document.getElementById("studio-validate-btn");
  const saveBatchBtn = document.getElementById("studio-save-batch-btn");
  const importReport = document.getElementById("studio-import-report");
  const previewBox = document.getElementById("studio-mobile-preview");
  const curateStatus = document.getElementById("studio-curate-status");
  const curateRef = document.getElementById("studio-curate-ref");
  const curateLoadBtn = document.getElementById("studio-curate-load");
  const curateHost = document.getElementById("studio-curate-host");

  const editDialog = document.getElementById("studio-edit-dialog");
  const editForm = document.getElementById("studio-edit-form");
  const editMeta = document.getElementById("studio-edit-meta");
  const editConcept = document.getElementById("studio-edit-concept");
  const editRefs = document.getElementById("studio-edit-refs");
  const editTier = document.getElementById("studio-edit-tier");
  const editStatus = document.getElementById("studio-edit-status");
  const editPayload = document.getElementById("studio-edit-payload");
  const editValidation = document.getElementById("studio-edit-validation");
  const editSaveBtn = document.getElementById("studio-edit-save");
  const editCloseBtn = document.getElementById("studio-edit-close");
  const editCancelBtn = document.getElementById("studio-edit-cancel");

  let validatedItems = [];
  let nodeNamesCache = new Map();
  let curateOffset = 0;
  let curateRows = [];
  let curateHasMore = false;
  let editingCard = null;
  let validatedEditPayload = null;

  async function supaFetch(path, { method = "GET", body, headers = {} } = {}) {
    const cfg = root.ESTUDOS_SYNC_CONFIG || {};
    const session = root.mhSync?.getSession?.() || JSON.parse(localStorage.getItem("mh-sync-session") || "null");
    const token = session?.access_token;
    if (!cfg.url || !cfg.anonKey || !token) throw new Error("AUTH_REQUIRED");
    const res = await fetch(cfg.url.replace(/\/$/, "") + "/rest/v1/" + path, {
      method,
      headers: {
        apikey: cfg.anonKey,
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        ...headers
      },
      body: body ? JSON.stringify(body) : undefined
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || "Erro HTTP " + res.status);
    }
    return res.status === 204 ? null : res.json();
  }

  async function checkAdmin() {
    const isAdmin = await supaFetch("rpc/is_papiragram_admin", { method: "POST", body: {} });
    if (isAdmin !== true) {
      root.location.replace("reels.html");
      return false;
    }
    host.hidden = false;
    statusEl.textContent = "Acesso administrativo verificado.";
    return true;
  }

  async function loadMatrix() {
    matrixHost.replaceChildren(el("p", "Carregando matriz editorial…"));
    const exams = await supaFetch("exam_templates?is_active=eq.true&order=title.asc");
    if (!examSelect.options.length) {
      exams.forEach(ex => {
        const opt = document.createElement("option");
        opt.value = ex.id;
        opt.textContent = ex.title;
        examSelect.append(opt);
      });
    }
    const templateId = examSelect.value || exams[0]?.id;
    if (!templateId) {
      matrixHost.replaceChildren(el("p", "Nenhum edital ativo encontrado."));
      return;
    }
    const [links, nodes, cards] = await Promise.all([
      supaFetch("exam_template_nodes?template_id=eq." + templateId + "&order=priority_order.asc"),
      supaFetch("taxonomy_nodes?is_active=eq.true&select=id,name"),
      supaFetch("feed_cards?status=eq.aprovado&select=id,primary_node_id,card_type")
    ]);
    nodeNamesCache = new Map(nodes.map(n => [n.id, n.name]));
    const countMap = new Map();
    for (const c of cards) {
      if (!countMap.has(c.primary_node_id)) countMap.set(c.primary_node_id, {});
      const bucket = countMap.get(c.primary_node_id);
      bucket[c.card_type] = (bucket[c.card_type] || 0) + 1;
    }

    const table = el("table", null, "pg-studio-table");
    const thead = el("thead");
    const trH = el("tr");
    ["Ordem", "Tópico", "Régua", "Questões", "Carrosséis", "Tweets", "Status no Motor"].forEach(h => trH.append(el("th", h)));
    thead.append(trH);
    const tbody = el("tbody");

    for (const row of links) {
      const tier = row.editorial_tier || "P2";
      const target = TIER_TARGETS[tier] || TIER_TARGETS.P2;
      const cnt = countMap.get(row.node_id) || {};
      const st = evaluateCoverage(tier, cnt);
      const tr = el("tr");
      tr.append(
        el("td", String(row.priority_order ?? 100)),
        el("td", nodeNamesCache.get(row.node_id) || row.node_id),
        el("td", tier),
        el("td", (cnt.question || 0) + "/" + target.q),
        el("td", (cnt.carousel || 0) + "/" + target.c),
        el("td", (cnt.short_post || 0) + "/" + target.t),
        el("td", st)
      );
      tbody.append(tr);
    }
    table.append(thead, tbody);
    matrixHost.replaceChildren(table);
  }

  function renderPreview(rawCard) {
    const card = contracts?.normalizeApprovedCard
      ? contracts.normalizeApprovedCard({ id: rawCard.id || "studio-preview", status: "aprovado", ...rawCard })
      : rawCard;
    const head = el("div", null, "pg-studio-preview-head");
    head.append(
      el("h3", "Prévia Mobile 1:1 (480px)"),
      (() => {
        const reset = el("button", "Resetar prévia", "pg-pill-btn");
        reset.type = "button";
        reset.addEventListener("click", () => renderPreview(rawCard));
        return reset;
      })()
    );
    const meta = el(
      "p",
      [
        (card.card_type || "").toUpperCase(),
        card.concept_key || "sem concept_key",
        Array.isArray(card.legal_refs) && card.legal_refs.length ? card.legal_refs.join(", ") : null
      ].filter(Boolean).join(" · "),
      "pg-subpage-sub"
    );

    const stage = el("div", null, "pg-studio-preview-stage ig-stage pg-official-stage");
    if (pg.cards?.createCardRenderer) {
      const previewItem = { card, resolved: false, chosen: null, correct: null, result: null, slide: 0 };
      const renderer = pg.cards.createCardRenderer({
        api: null,
        study: { node: id => (nodeNamesCache.has(id) ? { id, name: nodeNamesCache.get(id) } : null) },
        achEngine: null,
        network: "",
        getProfile: () => ({ is_pro: true, trial_questions_limit: 10 }),
        getFeedSource: () => "for_you",
        getCurrent: () => previewItem,
        hasPending: () => false,
        isBusy: () => false,
        setBusy: () => {},
        showStatus: () => {},
        onComplete: optionId => {
          if (previewItem.resolved) return;
          const isQ = card.card_type === "question";
          previewItem.resolved = true;
          previewItem.chosen = optionId;
          previewItem.correct = isQ ? optionId === card.content_payload?.gabarito : null;
          previewItem.result = { xp_awarded: isQ ? (previewItem.correct ? 10 : 0) : (card.card_type === "poll" ? 2 : 3) };
          previewItem.syncUI?.();
        },
        onAdvance: () => {}
      });
      stage.append(renderer.renderCard(previewItem));
    } else {
      stage.append(el("p", "Renderizador de cards não carregado.", "pg-subpage-sub"));
    }

    previewBox.replaceChildren(head, meta, stage);
  }

  function validateJsonBatch() {
    validatedItems = [];
    saveBatchBtn.disabled = true;
    importReport.replaceChildren();
    let parsed;
    try {
      parsed = JSON.parse(jsonInput.value || "[]");
      if (!Array.isArray(parsed)) throw new Error("O JSON deve ser um array.");
    } catch (e) {
      importReport.append(el("p", "JSON inválido: " + e.message));
      return;
    }

    const errors = [];
    parsed.forEach((raw, idx) => {
      try {
        if (!contracts.isCardType(raw.card_type)) throw new Error("card_type inválido");
        if (!contracts.isDifficultyTier(raw.difficulty_tier)) throw new Error("difficulty_tier inválido");
        contracts.normalizePayload(raw.card_type, raw.content_payload);
        validatedItems.push(raw);
      } catch (err) {
        errors.push("Item #" + (idx + 1) + ": " + err.message);
      }
    });

    if (errors.length) {
      const ul = el("ul");
      errors.forEach(msg => ul.append(el("li", msg)));
      importReport.append(el("strong", errors.length + " erro(s) encontrado(s):"), ul);
      return;
    }

    importReport.append(el("strong", validatedItems.length + " card(s) válido(s). Clique para prévia:"));
    const list = el("div", null, "pg-studio-tabs");
    validatedItems.forEach((item, idx) => {
      const btn = el("button", "#" + (idx + 1) + " · " + item.card_type, "pg-pill-btn");
      btn.type = "button";
      btn.addEventListener("click", () => renderPreview(item));
      list.append(btn);
    });
    importReport.append(list);
    saveBatchBtn.disabled = validatedItems.length === 0;
  }

  async function saveBatch() {
    if (!validatedItems.length) return;
    const batchId = (batchInput.value || "").trim() || ("studio-" + Date.now());
    const status = importStatusSelect.value || "rascunho";
    const rows = validatedItems.map(item => ({
      ...item,
      status,
      ai_batch_id: item.ai_batch_id || batchId,
      legal_refs: Array.isArray(item.legal_refs) ? item.legal_refs : []
    }));
    saveBatchBtn.disabled = true;
    try {
      await supaFetch("feed_cards", { method: "POST", body: rows, headers: { Prefer: "return=minimal" } });
      importReport.replaceChildren(el("p", "Lote salvo com sucesso (" + rows.length + " cards)."));
      validatedItems = [];
    } catch (e) {
      importReport.append(el("p", "Falha ao salvar: " + e.message));
      saveBatchBtn.disabled = false;
    }
  }

  function validateEditForm() {
    if (!editingCard) return false;
    try {
      const parsed = JSON.parse(editPayload.value || "{}");
      contracts.normalizePayload(editingCard.card_type, parsed);
      validatedEditPayload = parsed;
      editValidation.textContent = "Payload válido para " + editingCard.card_type + ".";
      editValidation.classList.remove("is-error");
      editSaveBtn.disabled = false;
      return true;
    } catch (err) {
      validatedEditPayload = null;
      editValidation.textContent = "Erro no payload: " + err.message;
      editValidation.classList.add("is-error");
      editSaveBtn.disabled = true;
      return false;
    }
  }

  function openEditDialog(card) {
    if (!editDialog) return;
    editingCard = card;
    editMeta.textContent = "ID " + card.id + " · Tipo: " + card.card_type;
    editConcept.value = card.concept_key || "";
    editRefs.value = Array.isArray(card.legal_refs) ? card.legal_refs.join(", ") : "";
    editTier.value = card.difficulty_tier || "cebraspe";
    editStatus.value = card.status || "rascunho";
    editPayload.value = JSON.stringify(card.content_payload || {}, null, 2);
    validateEditForm();
    if (typeof editDialog.showModal === "function") editDialog.showModal();
    else editDialog.setAttribute("open", "open");
  }

  function closeEditDialog() {
    editingCard = null;
    validatedEditPayload = null;
    if (!editDialog) return;
    if (typeof editDialog.close === "function" && editDialog.open) editDialog.close();
    else editDialog.removeAttribute("open");
  }

  function renderCurateTable() {
    if (!curateRows.length) {
      curateHost.replaceChildren(el("p", "Nenhum card encontrado para esses filtros.", "pg-subpage-sub"));
      return;
    }

    const table = el("table", null, "pg-studio-table");
    const thead = el("thead");
    const trH = el("tr");
    ["Tipo", "Status", "concept_key", "legal_refs", "Ações"].forEach(h => trH.append(el("th", h)));
    thead.append(trH);
    const tbody = el("tbody");

    for (const card of curateRows) {
      const tr = el("tr");
      const actions = el("td");
      const btnRow = el("div", null, "pg-studio-actions");

      const editBtn = el("button", "Editar", "pg-pill-btn");
      editBtn.type = "button";
      editBtn.addEventListener("click", () => openEditDialog(card));
      btnRow.append(editBtn);

      if (card.status !== "aprovado") {
        const approve = el("button", "Aprovar", "pg-pill-btn");
        approve.type = "button";
        approve.addEventListener("click", async () => {
          await supaFetch("feed_cards?id=eq." + card.id, { method: "PATCH", body: { status: "aprovado" } });
          loadCurate({ reset: true });
        });
        btnRow.append(approve);
      }
      if (card.status !== "arquivado") {
        const arch = el("button", "Arquivar", "pg-pill-btn");
        arch.type = "button";
        arch.addEventListener("click", async () => {
          await supaFetch("feed_cards?id=eq." + card.id, { method: "PATCH", body: { status: "arquivado" } });
          loadCurate({ reset: true });
        });
        btnRow.append(arch);
      }

      actions.append(btnRow);
      tr.append(
        el("td", card.card_type),
        el("td", card.status),
        el("td", card.concept_key || "-"),
        el("td", (card.legal_refs || []).join(", ") || "-"),
        actions
      );
      tbody.append(tr);
    }
    table.append(thead, tbody);

    const pag = el("div", null, "pg-studio-pagination");
    pag.append(el("span", "Exibindo " + curateRows.length + (curateRows.length === 1 ? " card" : " cards"), "pg-subpage-sub"));
    if (curateHasMore) {
      const moreBtn = el("button", "Carregar mais cards", "pg-pill-btn");
      moreBtn.type = "button";
      moreBtn.addEventListener("click", () => {
        moreBtn.disabled = true;
        moreBtn.textContent = "Carregando…";
        loadCurate({ reset: false });
      });
      pag.append(moreBtn);
    }

    curateHost.replaceChildren(table, pag);
  }

  async function loadCurate({ reset = true } = {}) {
    if (reset) {
      curateOffset = 0;
      curateRows = [];
      curateHost.replaceChildren(el("p", "Buscando cards…"));
    }
    const st = curateStatus.value;
    const rawQ = (curateRef.value || "").trim();
    const safeQ = rawQ.replace(/[,()*{}]/g, "").trim();

    let query = "feed_cards?select=id,card_type,status,difficulty_tier,concept_key,legal_refs,content_payload,created_at" +
      "&order=created_at.desc&limit=" + CURATE_PAGE_SIZE + "&offset=" + curateOffset;
    if (st) query += "&status=eq." + encodeURIComponent(st);
    if (safeQ) {
      const enc = encodeURIComponent(safeQ);
      query += "&or=(concept_key.ilike.*" + enc + "*,legal_refs.cs.{" + enc + "})";
    }

    const rows = await supaFetch(query);
    curateOffset += rows.length;
    curateHasMore = rows.length === CURATE_PAGE_SIZE;
    curateRows = curateRows.concat(rows);
    renderCurateTable();
  }

  editPayload?.addEventListener("input", validateEditForm);
  editCloseBtn?.addEventListener("click", closeEditDialog);
  editCancelBtn?.addEventListener("click", closeEditDialog);
  editDialog?.addEventListener("click", e => { if (e.target === editDialog) closeEditDialog(); });
  editForm?.addEventListener("submit", async e => {
    e.preventDefault();
    if (!editingCard || !validateEditForm()) return;
    editSaveBtn.disabled = true;
    const refs = (editRefs.value || "")
      .split(",")
      .map(s => s.trim())
      .filter(Boolean);
    const patch = {
      concept_key: (editConcept.value || "").trim() || null,
      legal_refs: refs,
      difficulty_tier: editTier.value,
      status: editStatus.value,
      content_payload: validatedEditPayload
    };
    try {
      await supaFetch("feed_cards?id=eq." + editingCard.id, { method: "PATCH", body: patch });
      Object.assign(editingCard, patch);
      closeEditDialog();
      renderCurateTable();
    } catch (err) {
      editValidation.textContent = "Falha ao salvar: " + err.message;
      editValidation.classList.add("is-error");
      editSaveBtn.disabled = false;
    }
  });

  document.querySelectorAll("[data-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      document.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-selected", String(b === btn)));
      ["matrix", "import", "curate"].forEach(name => {
        document.getElementById("studio-panel-" + name).hidden = name !== target;
      });
      if (target === "curate" && !curateHost.children.length) loadCurate({ reset: true });
    });
  });

  document.getElementById("studio-refresh-matrix")?.addEventListener("click", loadMatrix);
  examSelect?.addEventListener("change", loadMatrix);
  validateBtn?.addEventListener("click", validateJsonBatch);
  saveBatchBtn?.addEventListener("click", saveBatch);
  curateLoadBtn?.addEventListener("click", () => loadCurate({ reset: true }));
  curateStatus?.addEventListener("change", () => loadCurate({ reset: true }));

  (async () => {
    try {
      const ok = await checkAdmin();
      if (ok) await loadMatrix();
    } catch (_) {
      root.location.replace("reels.html");
    }
  })();
})(typeof window !== "undefined" ? window : globalThis);
