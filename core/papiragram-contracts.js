(function () {
  "use strict";

  const CARD_STATUSES = Object.freeze(["gerado_ia", "aprovado", "desatualizado"]);
  const CARD_TYPES = Object.freeze(["question", "carousel", "short_post", "poll", "photo_post"]);
  const DIFFICULTY_TIERS = Object.freeze(["letra_lei", "lei_seca_modificada", "cebraspe", "fgv", "fcc_outras"]);
  const FEED_SOURCES = Object.freeze(["for_you", "explore", "weekend_challenge"]);
  const QUESTION_FORMATS = ["certo_errado", "multipla_escolha"];
  const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

  function isCardStatus(value) { return CARD_STATUSES.includes(value); }
  function isCardType(value) { return CARD_TYPES.includes(value); }
  function isDifficultyTier(value) { return DIFFICULTY_TIERS.includes(value); }
  function isFeedSource(value) { return FEED_SOURCES.includes(value); }

  function invalid(field) {
    return new TypeError("Contrato do Papiragram inválido em " + field + ".");
  }

  function object(value, field) {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw invalid(field);
    return value;
  }

  function text(value, field) {
    if (typeof value !== "string") throw invalid(field);
    return value;
  }

  function list(value, field) {
    if (!Array.isArray(value)) throw invalid(field);
    return value;
  }

  function integer(value, field, min) {
    if (!Number.isSafeInteger(value) || value < min) throw invalid(field);
    return value;
  }

  function uuid(value, field) {
    if (typeof value !== "string" || !UUID.test(value)) throw invalid(field);
    return value;
  }

  function boolean(value, field) {
    if (typeof value !== "boolean") throw invalid(field);
    return value;
  }

  function choiceId(value, field) {
    if (Number.isSafeInteger(value)) return String(value);
    if (typeof value === "string" && value.trim()) return value;
    throw invalid(field);
  }

  function normalizeChoices(value, answer, field) {
    const choices = list(value, field).map(function (choice) {
      object(choice, field);
      return {
        id: choiceId(choice.id, field + ".id"),
        texto: text(choice.texto, field + ".texto")
      };
    });
    const ids = new Set(choices.map(function (choice) { return choice.id; }));
    const gabarito = choiceId(answer, "gabarito");
    if (choices.length < 2 || ids.size !== choices.length || !ids.has(gabarito)) throw invalid(field);
    return { choices, gabarito };
  }

  function normalizeQuestion(payload) {
    const formato = payload.formato;
    if (!QUESTION_FORMATS.includes(formato)) throw invalid("formato");
    const { choices, gabarito } = normalizeChoices(payload.alternativas, payload.gabarito, "alternativas");
    if (formato === "certo_errado" && choices.length !== 2) throw invalid("alternativas");
    return {
      banca: text(payload.banca ?? "", "banca"),
      ano: payload.ano == null ? null : integer(payload.ano, "ano", 1),
      orgao: text(payload.orgao ?? "", "orgao"),
      formato,
      enunciado: text(payload.enunciado, "enunciado"),
      alternativas: choices,
      gabarito,
      comentario: text(payload.comentario, "comentario"),
      ponto_chave: text(payload.ponto_chave ?? "", "ponto_chave")
    };
  }

  function normalizeCarousel(payload) {
    const slides = list(payload.slides, "slides").map(function (slide) {
      object(slide, "slides");
      return {
        ordem: integer(slide.ordem, "slides.ordem", 0),
        titulo: text(slide.titulo, "slides.titulo"),
        corpo: text(slide.corpo, "slides.corpo")
      };
    }).sort(function (left, right) { return left.ordem - right.ordem; });
    if (!slides.length || new Set(slides.map(function (slide) { return slide.ordem; })).size !== slides.length) {
      throw invalid("slides.ordem");
    }
    return { titulo: text(payload.titulo, "titulo"), handle: text(payload.handle, "handle"), slides };
  }

  function normalizeShortPost(payload) {
    return {
      handle: text(payload.handle, "handle"),
      autor: text(payload.autor, "autor"),
      texto: text(payload.texto, "texto"),
      tag: text(payload.tag ?? "", "tag")
    };
  }

  function normalizePoll(payload) {
    const { choices, gabarito } = normalizeChoices(payload.opcoes, payload.gabarito, "opcoes");
    return {
      handle: text(payload.handle, "handle"),
      pergunta: text(payload.pergunta, "pergunta"),
      opcoes: choices,
      gabarito,
      explicacao: text(payload.explicacao, "explicacao")
    };
  }

  function normalizePhotoPost(payload) {
    let image;
    try { image = new URL(text(payload.image_url, "image_url")); }
    catch (error) { throw invalid("image_url"); }
    if (image.protocol !== "https:" || image.username || image.password) throw invalid("image_url");
    return {
      handle: text(payload.handle, "handle"),
      titulo: text(payload.titulo, "titulo"),
      image_url: image.href,
      legenda: text(payload.legenda, "legenda"),
      tag: text(payload.tag ?? "", "tag")
    };
  }

  const NORMALIZE_PAYLOAD = {
    question: normalizeQuestion,
    carousel: normalizeCarousel,
    short_post: normalizeShortPost,
    poll: normalizePoll,
    photo_post: normalizePhotoPost
  };

  // Os textos permanecem texto puro. Renderize com textContent ou nós de texto.
  function normalizePayload(cardType, payload) {
    if (!isCardType(cardType)) throw invalid("card_type");
    return NORMALIZE_PAYLOAD[cardType](object(payload, "content_payload"));
  }

  function normalizeCard(value, fromApprovedRpc) {
    const card = object(value, "card");
    // As RPCs de Explorar e Onboarding filtram status no servidor e omitem a coluna no JSON.
    const status = fromApprovedRpc && !Object.hasOwn(card, "status") ? "aprovado" : card.status;
    if (status !== "aprovado") throw invalid("status");
    if (card.difficulty_tier != null && !isDifficultyTier(card.difficulty_tier)) throw invalid("difficulty_tier");
    return {
      id: uuid(card.id, "id"),
      card_type: card.card_type,
      status,
      discipline_id: card.discipline_id == null ? null : uuid(card.discipline_id, "discipline_id"),
      primary_node_id: card.primary_node_id == null ? null : uuid(card.primary_node_id, "primary_node_id"),
      secondary_node_ids: list(card.secondary_node_ids ?? [], "secondary_node_ids").map(function (id) {
        return uuid(id, "secondary_node_ids");
      }),
      difficulty_tier: card.difficulty_tier ?? null,
      content_payload: normalizePayload(card.card_type, card.content_payload),
      created_at: card.created_at ?? null,
      last_is_correct: card.last_is_correct ?? null,
      last_answered_at: card.last_answered_at ?? null,
      is_saved: card.is_saved ?? null
    };
  }

  function normalizeApprovedCard(value) {
    return normalizeCard(value, false);
  }

  function normalizeOnboarding(value) {
    const result = object(value, "get_onboarding_sequence");
    if (!boolean(result.success, "success")) return result;
    return {
      success: true,
      is_onboarding_active: boolean(result.is_onboarding_active, "is_onboarding_active"),
      lifetime_questions_count: integer(result.lifetime_questions_count, "lifetime_questions_count", 0),
      trial_questions_limit: integer(result.trial_questions_limit, "trial_questions_limit", 0),
      steps: list(result.steps, "steps").map(function (step) {
        object(step, "steps");
        return {
          step_order: integer(step.step_order, "step_order", 1),
          is_trap: boolean(step.is_trap, "is_trap"),
          trap_accuracy_label: step.trap_accuracy_label == null ? null : text(step.trap_accuracy_label, "trap_accuracy_label"),
          already_answered: boolean(step.already_answered, "already_answered"),
          card: normalizeCard(step.card, true),
          reinforcement_card: step.reinforcement_card == null ? null : normalizeCard(step.reinforcement_card, true),
          bonus_card: step.bonus_card == null ? null : normalizeCard(step.bonus_card, true)
        };
      })
    };
  }

  function normalizeExplore(value) {
    const result = object(value, "get_explore_feed");
    if (!boolean(result.success, "success")) return result;
    return Object.assign({}, result, {
      items: list(result.items, "items").map(function (card) { return normalizeCard(card, true); })
    });
  }

  /**
   * @typedef {Object} CardAnswer
   * @property {string} cardId
   * @property {string} optionId
   * @property {"for_you"|"explore"|"weekend_challenge"} feedSource
   * @property {number} elapsedMs
   */

  /**
   * Contrato de entrada do app. O mapeamento para submit_card_answer fica para a assinatura publicada.
   * @returns {CardAnswer}
   */
  function normalizeCardAnswer(value) {
    const answer = object(value, "resposta");
    if (!isFeedSource(answer.feedSource)) throw invalid("feed_source");
    return {
      cardId: uuid(answer.cardId, "cardId"),
      optionId: choiceId(answer.optionId, "optionId"),
      feedSource: answer.feedSource,
      elapsedMs: integer(answer.elapsedMs, "elapsedMs", 0)
    };
  }

  window.mhPapiragramContracts = Object.freeze({
    isCardStatus,
    isCardType,
    isDifficultyTier,
    isFeedSource,
    normalizePayload,
    normalizeApprovedCard,
    normalizeOnboarding,
    normalizeExplore,
    normalizeCardAnswer
  });
})();
