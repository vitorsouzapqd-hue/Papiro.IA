(function (root) {
  "use strict";

  const pg = root.Papiragram;
  const contracts = root.mhPapiragramContracts;

  function buildPreviewCard(card, nodeName) {
    const isFlashcard = Boolean(contracts?.isFlashcard?.(card) || card?.content_payload?.formato === "flashcard");
    const previewCard = {
      ...card,
      card_type: isFlashcard ? "flashcard" : card.card_type,
      _topicName: card._topicName || card.topic_name || (card.primary_node_id && nodeName?.(card.primary_node_id)) || "",
      _disciplineName: card._disciplineName || card.discipline_name || ""
    };
    if (previewCard.cognitive_tier && previewCard.card_type === "question") {
      previewCard.content_payload = { ...previewCard.content_payload, cognitive_tier: previewCard.cognitive_tier };
    }
    return previewCard;
  }

  function buildPreviewItem(card, postAnswer) {
    if (!postAnswer) {
      return { card, resolved: false, chosen: null, correct: null, result: null, slide: 0 };
    }
    if (card.card_type === "flashcard") {
      return { card, resolved: true, flashcardRevealed: true, chosen: "lembrei", correct: true, result: null, slide: 0 };
    }
    if (card.card_type === "question") {
      return {
        card,
        resolved: true,
        chosen: card.content_payload?.gabarito ?? null,
        correct: true,
        commentOpen: true,
        result: null,
        slide: 0
      };
    }
    if (card.card_type === "poll") {
      const choice = card.content_payload?.gabarito ?? card.content_payload?.opcoes?.[0]?.id ?? null;
      return { card, resolved: true, chosen: choice, correct: true, result: null, slide: 0 };
    }
    return { card, resolved: true, chosen: null, correct: null, result: null, slide: 0 };
  }

  function renderMobilePreview(container, card, { el, nodeName, postAnswer = false, frameClass = "" } = {}) {
    const createEl = el || pg.uiKit.element;
    const previewCard = buildPreviewCard(card, nodeName);
    const app = createEl("div", null, "ig-app pg-studio-preview-app");
    const frame = createEl("div", null, ("ig-frame pg-studio-preview-frame " + frameClass).trim());
    const stage = createEl("div", null, "ig-stage pg-official-stage pg-studio-preview-stage");
    const item = buildPreviewItem(previewCard, postAnswer);
    const renderer = pg.cards.createCardRenderer({
      api: null,
      study: {
        node: id => ({
          id,
          name: (id && nodeName?.(id)) || (id === previewCard.primary_node_id ? previewCard._topicName : previewCard._disciplineName) || ""
        })
      },
      achEngine: null,
      network: "",
      getProfile: () => ({ is_pro: true, trial_questions_limit: 10 }),
      getFeedSource: () => "for_you",
      getCurrent: () => item,
      hasPending: () => false,
      isBusy: () => false,
      setBusy: () => {},
      showStatus: () => {},
      onComplete: optionId => {
        if (item.resolved) return;
        const isQuestion = previewCard.card_type === "question";
        item.resolved = true;
        item.chosen = optionId;
        item.correct = isQuestion ? optionId === previewCard.content_payload?.gabarito : null;
        item.result = { xp_awarded: 0 };
        item.syncUI?.();
      },
      onAdvance: () => {}
    });
    stage.append(renderer.renderCard(item));
    frame.append(stage);
    app.append(frame);
    container.replaceChildren(app);
    return app;
  }

  function init(ui) {
    const { control, el, button, client, toast, number, types, refreshCatalog, nodeName, notice } = ui;
    const input = control("json-input");
    const file = control("json-file");
    const batch = control("batch-id");
    const status = control("import-status");
    const report = control("import-report");
    const preview = control("mobile-preview");
    const validate = control("validate-btn");
    const save = control("save-batch-btn");
    status.value = "gerado_ia";
    status.addEventListener("change", () => {
      save.textContent = status.value === "aprovado" ? "Publicar lote aprovado" : "Salvar como rascunho";
    });
    let validated = [];
    let pending = false;
    let revision = 0;

    function renderPreview(card) {
      const head = el("div", null, "pg-studio-preview-head");
      head.append(el("h3", "Prévia mobile"), button("Reiniciar prévia", () => renderPreview(card)));
      const meta = el("p", [types[card.card_type], card.concept_key, card.legal_refs?.join(", ")].filter(Boolean).join(" · "), "pg-subpage-sub");
      const app = renderMobilePreview(el("div"), card, { el, nodeName, postAnswer: false });
      preview.replaceChildren(head, meta, app);
    }

    function invalidate() {
      revision++;
      validated = [];
      save.disabled = true;
      report.replaceChildren();
      notice(preview, "Valide o JSON e escolha um card para ver como ele aparece no feed.");
    }

    function validateBatch() {
      invalidate();
      let rows;
      try {
        rows = JSON.parse(input.value.replace(/^\uFEFF/, ""));
        if (!Array.isArray(rows) || !rows.length) throw new Error("Use um array JSON com pelo menos um card.");
      } catch (err) {
        notice(report, "JSON inválido. " + err.message);
        return;
      }

      const ids = new Set();
      const items = [];
      const errors = [];
      for (const [index, raw] of rows.entries()) {
        try {
          if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Use um objeto para o card.");
          const shaped = {
            ...raw, status: "aprovado", id: raw.id ?? root.crypto.randomUUID(),
            content_payload: raw.card_type === "flashcard"
              ? { ...raw.content_payload, formato: "flashcard" } : raw.content_payload
          };
          const card = contracts.normalizeApprovedCard(shaped);
          if (card.card_type === "question" && (card.content_payload.comentario || "").trim().length < 80) {
            throw new Error("Comentário da questão deve ter pelo menos 80 caracteres.");
          }
          if (ids.has(card.id.toLowerCase())) throw new Error("ID repetido no lote.");
          ids.add(card.id.toLowerCase());
          if (card.cognitive_tier && card.card_type === "question") card.content_payload.cognitive_tier = card.cognitive_tier;
          items.push({ card, batchId: raw.ai_batch_id });
        } catch (err) {
          errors.push(el("li", "Item " + number(index + 1) + " · " + err.message));
        }
      }
      if (errors.length) {
        const list = el("ul");
        list.append(...errors);
        report.replaceChildren(el("p", number(errors.length) + " erros no lote."), list);
        return;
      }

      validated = items;
      const list = el("div", null, "pg-studio-import-list");
      const rowsEls = [];
      const cardSnippet = card => {
        const payload = card.content_payload || {};
        return payload.enunciado || payload.title || payload.pergunta || payload.front || payload.texto ||
          payload.titulo || card.concept_key || "";
      };
      for (const [index, { card }] of items.entries()) {
        const rowEl = el("div", null, "pg-studio-import-row");
        const pick = button(number(index + 1) + " · " + (types[card.card_type] || card.card_type), () => {
          rowsEls.forEach(item => {
            const active = item === rowEl;
            item.classList?.[active ? "add" : "remove"]("is-active");
            item.setAttribute("aria-current", active ? "true" : "false");
          });
          try { renderPreview(card); }
          catch (err) { notice(preview, "Não deu pra montar a prévia. " + err.message); }
        }, "pg-studio-link pg-studio-import-pick");
        rowEl.append(pick, el("span", cardSnippet(card), "pg-studio-import-snippet"));
        rowsEls.push(rowEl);
        list.append(rowEl);
      }
      report.replaceChildren(el("p", number(items.length) + " cards válidos. Selecione um item abaixo:", "pg-subpage-sub"), list);
      save.disabled = false;
    }

    async function saveBatch() {
      if (!validated.length || pending) return;
      if (status.value === "aprovado" && !root.confirm(
        "Publicar " + number(validated.length) + " cards aprovados, fora da Fábrica v2? Eles ficam disponíveis no acervo sem passar pela Fila de revisão."
      )) return;
      const batchId = batch.value.trim() || "studio-" + Date.now();
      const rows = validated.map(({ card, batchId: individualBatch }) => ({
        id: card.id, card_type: card.card_type === "flashcard" ? "question" : card.card_type,
        status: status.value, difficulty_tier: card.difficulty_tier,
        discipline_id: card.discipline_id, primary_node_id: card.primary_node_id,
        secondary_node_ids: card.secondary_node_ids, concept_key: card.concept_key ?? null,
        legal_refs: card.legal_refs ?? [], ai_batch_id: individualBatch || batchId, content_payload: card.content_payload
      }));
      pending = true;
      const controls = [input, file, batch, status, validate, save];
      controls.forEach(node => { node.disabled = true; });
      try {
        await client.importCards(rows);
        validated = [];
        report.replaceChildren(el("p", "Lote salvo com " + number(rows.length) + " cards."));
        toast("Lote salvo.");
        refreshCatalog();
        pg.studioCurate.load();
      } catch (err) {
        toast("Não deu pra salvar o lote. " + err.message);
      } finally {
        pending = false;
        controls.forEach(node => { node.disabled = false; });
        save.disabled = !validated.length;
      }
    }

    file.addEventListener("change", async () => {
      const chosen = file.files[0];
      if (!chosen) return;
      invalidate();
      const current = revision;
      validate.disabled = true;
      try {
        const text = await chosen.text();
        if (current === revision) {
          input.value = text;
          validateBatch();
        }
      } catch (_) {
        if (current === revision) notice(report, "Não deu pra ler esse arquivo. Selecione o JSON de novo.");
      } finally {
        validate.disabled = false;
        file.value = "";
      }
    });
    input.addEventListener("input", invalidate);
    validate.addEventListener("click", validateBatch);
    save.addEventListener("click", saveBatch);
  }

  pg.studioImport = { init, renderMobilePreview };
})(window);
