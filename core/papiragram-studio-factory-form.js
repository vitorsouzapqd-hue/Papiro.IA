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

  root.Papiragram.studioFactoryForm = { createEditForm };
})(window);
