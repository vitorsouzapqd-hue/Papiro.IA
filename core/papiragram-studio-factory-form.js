(function (root) {
  "use strict";

  const TEXT_FIELDS = {
    question: { enunciado: "Enunciado", ponto_chave: "Ponto-chave", scratchpad_math: "Resolução" },
    carousel: { title: "Título", subtitle: "Subtítulo" },
    flashcard: { front: "Frente", back: "Verso", explanation: "Explicação" },
    short_post: { texto: "Texto", tag: "Etiqueta" },
    poll: { pergunta: "Pergunta", explicacao: "Explicação" },
    photo_post: { titulo: "Título", legenda: "Legenda", tag: "Etiqueta" }
  };
  const SLIDE_FIELDS = {
    heading: "Título", body: "Texto", badge: "Etiqueta", highlight: "Destaque", footer_hint: "Rodapé",
    statement: "Assertiva", verdict: "Veredito", reason: "Justificativa", bullets: "Tópicos (um por linha)"
  };
  function createEditForm(card, { el, field, select, number }) {
    const payload = card.content_payload;
    const kind = payload.formato === "flashcard" ? "flashcard" : card.card_type;
    const fields = [];
    const readers = [];
    function add(path, label, values) {
      const original = path.reduce((value, key) => value?.[key], payload);
      const input = values ? select(values, original) : el("textarea", null, "pg-studio-textarea");
      const initial = Array.isArray(original) ? original.join("\n") : original ?? "";
      if (!values) {
        input.rows = 2;
        input.value = initial;
      }
      fields.push(field(label, input));
      readers.push(patch => {
        if (input.value === initial) return;
        const group = path.slice(0, -1).reduce((parent, key) => parent[key] ??= {}, patch);
        group[path.at(-1)] = Array.isArray(original) ? input.value.split("\n").map(text => text.trim()).filter(Boolean) : input.value;
      });
    }
    for (const [key, label] of Object.entries(TEXT_FIELDS[kind] || {})) add([key], label);
    if (kind === "question") {
      add(["cognitive_tier"], "Nível cognitivo", root.mhPapiragramContracts.COGNITIVE_TIERS);
      if (payload.commentary) {
        add(["commentary", "verdict"], "Veredito");
        add(["commentary", "legal_anchor"], "Fundamento / Regra da matéria");
        add(["commentary", "trap_alert"], "Pegadinha");
        if (payload.formato === "multipla_escolha") add(["commentary", "distractors_note"], "Distratores");
      } else add(["comentario"], "Comentário");
    }
    const choices = kind === "question" ? "alternativas" : kind === "poll" ? "opcoes" : null;
    for (const choice of payload[choices] || []) {
      const input = el("textarea", null, "pg-studio-textarea");
      input.rows = 2;
      input.value = choice.texto;
      fields.push(field("Alternativa " + choice.id, input));
      readers.push(patch => {
        if (input.value !== choice.texto) (patch[choices] ??= {})[choice.id] = input.value;
      });
    }
    if (payload[choices]?.length) add(["gabarito"], "Gabarito", payload[choices].map(choice => choice.id));
    for (const [i, slide] of (payload.slides || []).entries()) {
      fields.push(el("h3", "Tela " + number(i + 1), "pg-studio-review-form-wide"));
      for (const [key, label] of Object.entries(SLIDE_FIELDS)) if (key in slide) add(["slides", i, key], label);
      if (slide.callout) add(["slides", i, "callout", "text"], "Chamada");
      for (const [side, label] of [["left", "Esquerda"], ["right", "Direita"]]) {
        if (slide[side]) {
          add(["slides", i, side, "title"], "Título da coluna " + label.toLowerCase());
          add(["slides", i, side, "items"], label + " (um item por linha)");
        }
      }
      if (slide.micro_check) {
        add(["slides", i, "micro_check", "question"], "Pergunta final");
        add(["slides", i, "micro_check", "correct_option"], "Gabarito final", ["C", "E"]);
        add(["slides", i, "micro_check", "feedback_short"], "Resposta da pergunta final");
      }
    }
    const gold = el("input");
    gold.type = "checkbox";
    gold.checked = card.is_gold_example;
    fields.push(field("Marcar como padrão ouro", gold));
    const note = el("textarea", null, "pg-studio-textarea pg-studio-factory-reason");
    note.maxLength = 2000;
    note.placeholder = "Opcional: explique o ajuste no comentário, estilo ou gabarito para calibrar os próximos lotes.";
    const noteField = field("Observação opcional", note);
    noteField.classList?.add("pg-studio-review-form-wide");
    fields.push(noteField);
    return { fields, read() {
      const patch = {};
      readers.forEach(read => read(patch));
      return { patch, gold: gold.checked, note: note.value.trim() };
    } };
  }

  function applyPreviewPatch(card, patch) {
    if (!patch || !Object.keys(patch).length) return card;
    const nextPayload = { ...card.content_payload };
    const simpleKeys = [
      "enunciado", "ponto_chave", "scratchpad_math", "cognitive_tier", "gabarito", "comentario",
      "front", "back", "explanation", "title", "subtitle", "texto", "tag", "pergunta", "explicacao", "titulo", "legenda"
    ];
    for (const key of simpleKeys) {
      if (key in patch) nextPayload[key] = patch[key];
    }
    if (patch.commentary) {
      const commentary = { ...(nextPayload.commentary || {}), ...patch.commentary };
      nextPayload.commentary = commentary;
      nextPayload.comentario = [
        commentary.verdict, commentary.legal_anchor, commentary.trap_alert, commentary.distractors_note
      ].filter(value => typeof value === "string" && value.trim()).join("\n\n");
    }
    for (const listKey of ["alternativas", "opcoes"]) {
      if (patch[listKey] && Array.isArray(nextPayload[listKey])) {
        nextPayload[listKey] = nextPayload[listKey].map(choice =>
          choice.id in patch[listKey] ? { ...choice, texto: patch[listKey][choice.id] } : choice);
      }
    }
    if (patch.slides && Array.isArray(nextPayload.slides)) {
      nextPayload.slides = nextPayload.slides.map((slide, idx) => {
        const slidePatch = patch.slides[idx];
        if (!slidePatch) return slide;
        const merged = { ...slide, ...slidePatch };
        if (slidePatch.callout) merged.callout = { ...(slide.callout || {}), ...slidePatch.callout };
        if (slidePatch.left) merged.left = { ...(slide.left || {}), ...slidePatch.left };
        if (slidePatch.right) merged.right = { ...(slide.right || {}), ...slidePatch.right };
        if (slidePatch.micro_check) merged.micro_check = { ...(slide.micro_check || {}), ...slidePatch.micro_check };
        return merged;
      });
    }
    return {
      ...card,
      cognitive_tier: nextPayload.cognitive_tier ?? card.cognitive_tier,
      content_payload: nextPayload
    };
  }

  function cardTitle(card) {
    const payload = card.content_payload || {};
    return payload.enunciado || payload.title || payload.pergunta || payload.front || payload.texto ||
      payload.titulo || card.concept_key || "Card sem título";
  }

  function shortBatchRef(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(raw) ? "Lote " + raw.slice(0, 8) : raw;
  }

  function renderPreviewFallback(card, { el, pill, pg }) {
    const payload = card.content_payload || {};
    const box = el("div", null, "pg-studio-review-fallback");
    const content = el("div", null, "pg-studio-review-content");
    const stem = el("div", null, "pg-studio-review-stem");
    pg.appendRichText(stem, cardTitle(card));
    content.append(stem);
    const choices = payload.alternativas || payload.opcoes || [];
    if (choices.length) {
      const list = el("ul", null, "pg-studio-review-options");
      for (const choice of choices) {
        const isCorrect = choice.id === payload.gabarito;
        const item = el("li", null, isCorrect ? "pg-studio-review-opt is-correct" : "pg-studio-review-opt");
        item.append(el("span", choice.id || "•", "pg-studio-review-opt-id"));
        const body = el("span", null, "pg-studio-review-opt-text");
        (pg.appendInlineBold || pg.appendRichText)(body, choice.texto);
        item.append(body);
        if (isCorrect) item.append(pill("Gabarito", "is-success"));
        list.append(item);
      }
      content.append(list);
    }
    const commentText = [payload.comentario || payload.back || payload.explicacao, payload.explanation || payload.legenda]
      .filter(Boolean).join("\n\n");
    if (commentText) {
      const commentBox = el("div", null, "pg-studio-review-comment");
      commentBox.append(el("span", "Comentário", "pg-studio-review-section-label"));
      const commentBody = el("div");
      pg.appendRichText(commentBody, commentText);
      commentBox.append(commentBody);
      content.append(commentBox);
    }
    if (card.card_type === "question") {
      const basis = pg.normativeBasisBlock(payload.normative_basis, { expanded: true });
      if (basis) content.append(basis);
      if (payload.ponto_chave) {
        const tip = el("p", null, "ig-comment__tip");
        const wording = /^macete\s*:/i.test(payload.ponto_chave.trim()) ? payload.ponto_chave : "Macete: " + payload.ponto_chave;
        pg.appendInlineBold(tip, wording);
        content.append(tip);
      }
    }
    box.append(content);
    return box;
  }

  function buildInlineRejectForm(card, { el, button, field, reasonsMap, onCancel, onSubmit }) {
    const form = el("form", null, "pg-studio-review-inline-form");
    form.append(
      el("h3", "Reprovar e devolver", "pg-studio-review-inline-title"),
      el("p", "Escolha um motivo para orientar a correção do card.", "pg-subpage-sub")
    );
    const reasons = el("div", null, "pg-studio-reason-chips pg-studio-review-form-wide");
    reasons.setAttribute("role", "group");
    reasons.setAttribute("aria-label", "Motivo da devolução");
    let category;
    const errorEl = el("p", "", "pg-studio-validation is-error");
    errorEl.setAttribute("role", "alert");
    const chips = Object.entries(reasonsMap).map(([key, label]) => {
      const chip = button(label, () => {
        category = key;
        chips.forEach(choice => choice.setAttribute("aria-pressed", String(choice === chip)));
        errorEl.textContent = "";
      }, "pg-chip");
      chip.setAttribute("aria-pressed", "false");
      return chip;
    });
    reasons.append(...chips);
    const note = el("textarea", null, "pg-studio-textarea pg-studio-factory-reason");
    note.maxLength = 2000;
    const submitBtn = el("button", "Reprovar e devolver", "pg-btn pg-btn--secondary pg-studio-danger");
    submitBtn.type = "submit";
    const cancelBtn = button("Voltar", onCancel);
    const foot = el("div", null, "pg-studio-actions");
    foot.append(cancelBtn, submitBtn);
    form.append(reasons, field("Observação opcional", note), errorEl, foot);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (submitBtn.disabled) return;
      if (!category) {
        errorEl.textContent = "Escolha um motivo para reprovar.";
        chips[0].focus();
        return;
      }
      submitBtn.disabled = cancelBtn.disabled = true;
      errorEl.textContent = "";
      try {
        await onSubmit(card, category, note.value.trim());
      } catch (error) {
        errorEl.textContent = error.message;
      } finally {
        submitBtn.disabled = cancelBtn.disabled = false;
      }
    });
    return { form, focusFirst: () => chips[0]?.focus() };
  }

  function buildInlineEditForm(card, { el, button, field, select, number, onLivePatch, onCancel, onSubmit }) {
    const editForm = createEditForm(card, { el, field, select, number });
    const form = el("form", null, "pg-studio-review-inline-form");
    form.append(
      el("h3", "Editar e aprovar", "pg-studio-review-inline-title"),
      el("p", "Veja a prévia ao vivo ao lado. Ctrl+Enter salva e aprova.", "pg-subpage-sub")
    );
    const grid = el("div", null, "pg-studio-review-inline-fields");
    grid.append(...editForm.fields);
    const errorEl = el("p", "", "pg-studio-validation is-error");
    errorEl.setAttribute("role", "alert");
    const submitBtn = el("button", "Salvar e aprovar", "pg-btn pg-btn--primary pg-btn--brand");
    submitBtn.type = "submit";
    const cancelBtn = button("Voltar", onCancel);
    const foot = el("div", null, "pg-studio-actions");
    foot.append(cancelBtn, submitBtn);
    form.append(grid, errorEl, foot);
    let timer;
    const scheduleLive = () => {
      root.clearTimeout?.(timer);
      timer = root.setTimeout?.(() => onLivePatch(applyPreviewPatch(card, editForm.read().patch)), 150);
    };
    form.addEventListener("input", scheduleLive);
    form.addEventListener("change", scheduleLive);
    form.addEventListener("keydown", event => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        if (typeof form.requestSubmit === "function") form.requestSubmit();
        else submitBtn.click();
      }
    });
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (submitBtn.disabled) return;
      root.clearTimeout?.(timer);
      const { patch, gold, note } = editForm.read();
      submitBtn.disabled = cancelBtn.disabled = true;
      errorEl.textContent = "";
      try {
        await onSubmit(card, patch, gold, note);
      } catch (error) {
        errorEl.textContent = error.message;
      } finally {
        submitBtn.disabled = cancelBtn.disabled = false;
      }
    });
    return {
      form,
      cancelLive: () => root.clearTimeout?.(timer),
      focusFirst: () => editForm.fields[0]?.querySelector?.("textarea, input, select")?.focus?.()
    };
  }

  root.Papiragram.studioFactoryForm = {
    createEditForm, applyPreviewPatch, cardTitle, shortBatchRef,
    renderPreviewFallback, buildInlineRejectForm, buildInlineEditForm
  };
})(window);
