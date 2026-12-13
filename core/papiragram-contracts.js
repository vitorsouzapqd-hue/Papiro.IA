(function () {
  "use strict";

  const CARD_STATUSES = Object.freeze(["gerado_ia", "aprovado", "desatualizado"]);
  const CARD_TYPES = Object.freeze(["question", "carousel", "short_post", "poll", "photo_post", "flashcard"]);
  const FLASHCARD_LIMITS = Object.freeze({ front: 80, back: 140, explanation: 160 });
  const DIFFICULTY_TIERS = Object.freeze(["letra_lei", "lei_seca_modificada", "cebraspe", "fgv", "fcc_outras"]);
  const COGNITIVE_TIERS = Object.freeze(["memorizacao", "atencao", "caso_concreto"]);
  const COGNITIVE_STEM_BOUNDS = Object.freeze({ level1RecommendedMin: 70, level1Max: 200, level2Max: 400 });
  const COGNITIVE_LEVELS = Object.freeze({
    1: Object.freeze({ id: "memorizacao", label: "Fixação Rápida", stemMin: 70, stemMax: 200 }),
    2: Object.freeze({ id: "atencao", label: "Atenção e Pegadinha", stemMin: 201, stemMax: 400 }),
    3: Object.freeze({ id: "caso_concreto", label: "Caso Concreto e Alta Complexidade", stemMin: 401, stemMax: null })
  });
  const DIFFICULTY_TO_COGNITIVE_LEVEL = Object.freeze({
    letra_lei: 1, facil: 1, easy: 1, memorizacao: 1,
    cebraspe: 2, lei_seca_modificada: 2, media: 2, fcc_outras: 2, atencao: 2,
    fgv: 3, dificil: 3, hard: 3, caso_concreto: 3
  });
  const PROFICIENCY_LEVELS = Object.freeze(["novo", "descoberta", "consolidacao", "dominado", "perito"]);
  const XP_REWARDS = Object.freeze([
    Object.freeze({ id: "level1", label: "Fixação Rápida (Nível 1)", xp: 10 }),
    Object.freeze({ id: "level2", label: "Atenção e Pegadinha (Nível 2)", xp: 20 }),
    Object.freeze({ id: "level3", label: "Caso Concreto (Nível 3)", xp: 35 }),
    Object.freeze({ id: "bonus", label: "Bônus (Treino do Dia, Sprint 60s ou Curadoria)", xp: 50 })
  ]);
  const CATALOG_FLOOR = Object.freeze({
    total: 9,
    questions: 6,
    carousels: 2,
    short_posts: 1,
    questionMix: Object.freeze({ level1: 4, level2: 1, level3: 1 })
  });
  const FEED_CADENCE = Object.freeze({
    windowSize: 5,
    minLightPerWindow: 3,
    maxConsecutiveLevel3: 1,
    consolidationTargets: Object.freeze({ 1: 0.4, 2: 0.4, 3: 0.2 })
  });
  const EDITORIAL_TIERS = Object.freeze(["P1", "P2", "P3"]);
  const FEED_SOURCES = Object.freeze(["for_you", "explore", "weekend_challenge"]);
  const EXPLORE_BOARDS = Object.freeze(["PAPIRAGRAM", "CEBRASPE", "FGV", "FCC"]);

  function normalizeBoard(value) {
    const clean = String(value ?? "")
      .trim()
      .toUpperCase()
      .replace(/^(?:ESTILO|PADR[ÃA]O)\s+/i, "")
      .trim();
    if (!clean) return "";
    if (["PAPIRAGRAM", "PAPIRO", "PAPIRO.IA", "PAPIRAGRAM OFICIAL"].includes(clean)) return "PAPIRAGRAM";
    if (["CEBRASPE", "CESPE", "CESPE/UNB", "CESPE CEBRASPE", "CEBRASPE/CESPE"].includes(clean)) return "CEBRASPE";
    if (["FGV", "FUNDACAO GETULIO VARGAS", "FUNDAÇÃO GETÚLIO VARGAS"].includes(clean)) return "FGV";
    if (["FCC", "FUNDACAO CARLOS CHAGAS", "FUNDAÇÃO CARLOS CHAGAS"].includes(clean)) return "FCC";
    return clean;
  }

  function computeAnswerXp({
    cardType,
    feedSource = "for_you",
    isCorrect = null,
    alreadyConsumed = false,
    doubleXpUntil = null,
    doubleXpActive = false,
    now = Date.now()
  } = {}) {
    if (alreadyConsumed) return 0;
    const mult = doubleXpActive || (doubleXpUntil && Date.parse(doubleXpUntil) > now) ? 2 : 1;
    if (cardType === "question" || cardType === "flashcard") {
      if (isCorrect !== true) return 0;
      const base = feedSource === "explore" ? 2 : 10;
      return base * mult;
    }
    if (cardType === "poll") return 2 * mult;
    if (["carousel", "short_post", "photo_post"].includes(cardType)) return 3 * mult;
    return 0;
  }
  const CAROUSEL_ARCHETYPES = Object.freeze([
    "versus", "exceptions", "trap_autopsy", "process_flow", "numbers_map", "case_law", "mnemonic_deep"
  ]);
  const CAROUSEL_LAYOUTS = Object.freeze(["cover", "standard", "comparison", "example", "summary"]);
  const QUESTION_FORMATS = ["certo_errado", "multipla_escolha"];
  const NORMATIVE_BASIS_KINDS = ["constituicao", "lei", "sumula", "jurisprudencia", "normativo"];
  const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

  function isCardStatus(value) { return CARD_STATUSES.includes(value); }
  function isCardType(value) { return CARD_TYPES.includes(value); }
  function isFlashcard(card) {
    return card?.card_type === "flashcard" ||
      (card?.card_type === "question" && card.content_payload?.formato === "flashcard");
  }
  function isDifficultyTier(value) { return DIFFICULTY_TIERS.includes(value); }
  function isCognitiveTier(value) { return COGNITIVE_TIERS.includes(value); }
  function classifyQuestionComplexity(card) {
    if (!card || card.card_type !== "question") return 0;
    const explicit = String(card.cognitive_tier || card.content_payload?.cognitive_tier || "").trim().toLowerCase();
    if (DIFFICULTY_TO_COGNITIVE_LEVEL[explicit]) return DIFFICULTY_TO_COGNITIVE_LEVEL[explicit];
    const diff = String(card.difficulty_tier || card.difficulty || "").trim().toLowerCase();
    const mapped = DIFFICULTY_TO_COGNITIVE_LEVEL[diff] || 2;
    const stem = String(
      card.content_payload?.enunciado ??
      card.content_payload?.stem ??
      card.content_payload?.prompt ??
      ""
    ).trim();
    const len = stem.length;
    if (mapped === 3 || len > COGNITIVE_STEM_BOUNDS.level2Max) return 3;
    if (mapped === 1 || (len > 0 && len <= COGNITIVE_STEM_BOUNDS.level1Max)) return 1;
    return 2;
  }
  function isEditorialTier(value) { return EDITORIAL_TIERS.includes(value); }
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

  function normalizeNormativeBasis(value) {
    const { kind, ref: rawRef, excerpt: rawExcerpt } = object(value, "normative_basis");
    if (!NORMATIVE_BASIS_KINDS.includes(kind)) throw invalid("normative_basis.kind");

    function field(raw, key, min, max) {
      const name = "normative_basis." + key;
      const clean = text(raw, name).trim();
      const length = Array.from(raw).length;
      const content = clean.replaceAll("**", "").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
      if (length > max || Array.from(clean).length < min || !content ||
          /^(?:n\s*\/?\s*a|n[aã]o\s+se\s+aplica)$/iu.test(content)) {
        throw invalid(name);
      }
      return clean;
    }

    const ref = field(rawRef, "ref", 1, 90);
    const excerpt = field(rawExcerpt, "excerpt", 20, 500);
    const parts = excerpt.split("**");
    if (/\*{3,}/.test(excerpt) || parts.length % 2 === 0) throw invalid("normative_basis.excerpt (negrito desbalanceado)");
    let pivotWords = 0;
    for (let i = 1; i < parts.length; i += 2) {
      const pivot = parts[i];
      if (!pivot || pivot !== pivot.trim() || /[\p{L}\p{N}\p{M}]$/u.test(parts[i - 1]) ||
          /^[\p{L}\p{N}\p{M}]/u.test(parts[i + 1])) {
        throw invalid("normative_basis.excerpt (espaçamento do negrito)");
      }
      pivotWords += pivot.split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word)).length;
    }
    if (pivotWords < 2 || pivotWords > 6) throw invalid("normative_basis.excerpt (destaque de 2 a 6 palavras)");
    return { kind, ref, excerpt };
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
      ...(isCognitiveTier(payload.cognitive_tier) ? { cognitive_tier: payload.cognitive_tier } : {}),
      enunciado: text(payload.enunciado, "enunciado"),
      alternativas: choices,
      gabarito,
      comentario: text(payload.comentario, "comentario"),
      ponto_chave: text(payload.ponto_chave ?? "", "ponto_chave"),
      ...(payload.normative_basis === undefined ? {} : {
        normative_basis: payload.normative_basis === null ? null : normalizeNormativeBasis(payload.normative_basis)
      })
    };
  }

  function normalizeFlashcard(payload) {
    function field(value, name, required = true) {
      const clean = text(value, name).trim();
      if ((required && !clean) || Array.from(clean).length > FLASHCARD_LIMITS[name]) throw invalid(name);
      return clean;
    }
    const front = field(payload.front ?? payload.enunciado ?? payload.q ?? payload.question ?? payload.headline ?? payload.text, "front");
    const back = payload.back ?? payload.ponto_chave ?? payload.comentario ?? payload.why ?? payload.answer;
    if (front.split(/\r?\n/).length > 2) throw invalid("front");
    const timerSeconds = payload.timer_seconds === undefined ? 10 : payload.timer_seconds;
    if (timerSeconds !== 10) throw invalid("timer_seconds");
    if ([payload.alternativas, payload.options, payload.opcoes].some(value =>
      value != null && (!Array.isArray(value) || value.length))) throw invalid("alternativas");
    return {
      formato: "flashcard",
      front,
      back: field(back ?? payload.explanation, "back"),
      explanation: field(payload.explicacao ?? (back == null ? "" : payload.explanation ?? ""), "explanation", false),
      timer_seconds: timerSeconds
    };
  }

  function textList(value, field) {
    return list(value, field).map(function (item) { return text(item, field + "[]"); });
  }

  function normalizeCarouselSide(side, field) {
    const obj = object(side, field);
    return {
      title: text(obj.title ?? "", field + ".title"),
      items: textList(obj.items ?? [], field + ".items")
    };
  }

  function normalizeCarousel(payload) {
    const archetype = payload.archetype == null ? null : text(payload.archetype, "archetype");
    if (archetype !== null && !CAROUSEL_ARCHETYPES.includes(archetype)) throw invalid("archetype");

    const rawSlides = list(payload.slides, "slides");
    const slides = rawSlides.map(function (slide, idx) {
      object(slide, "slides");
      const ordem = slide.ordem == null ? idx : integer(slide.ordem, "slides.ordem", 0);
      const layout = slide.layout == null ? "standard" : text(slide.layout, "slides.layout");
      if (!CAROUSEL_LAYOUTS.includes(layout)) throw invalid("slides.layout");

      const heading = text(slide.heading ?? slide.titulo ?? "", "slides.heading");
      const body = text(slide.body ?? slide.corpo ?? "", "slides.body");
      const out = {
        ordem,
        layout,
        heading,
        body,
        titulo: heading,
        corpo: body
      };

      if (slide.badge != null) out.badge = text(slide.badge, "slides.badge");
      if (slide.highlight != null) out.highlight = text(slide.highlight, "slides.highlight");
      if (slide.footer_hint != null) out.footer_hint = text(slide.footer_hint, "slides.footer_hint");
      if (slide.bullets != null) out.bullets = textList(slide.bullets, "slides.bullets");
      if (slide.callout != null) {
        const callout = object(slide.callout, "slides.callout");
        out.callout = {
          type: text(callout.type ?? "law", "slides.callout.type"),
          text: text(callout.text, "slides.callout.text")
        };
      }
      if (layout === "comparison" || slide.left != null || slide.right != null) {
        out.left = normalizeCarouselSide(slide.left ?? { title: "", items: [] }, "slides.left");
        out.right = normalizeCarouselSide(slide.right ?? { title: "", items: [] }, "slides.right");
      }
      if (slide.statement != null) out.statement = text(slide.statement, "slides.statement");
      if (slide.verdict != null) out.verdict = text(slide.verdict, "slides.verdict");
      if (slide.reason != null) out.reason = text(slide.reason, "slides.reason");
      if (slide.cta_label != null) out.cta_label = text(slide.cta_label, "slides.cta_label");
      if (slide.micro_check != null) {
        const check = object(slide.micro_check, "slides.micro_check");
        const question = text(check.question, "micro_check.question").trim();
        const feedback = text(check.feedback_short, "micro_check.feedback_short").trim();
        if (!question || !feedback || !["C", "E"].includes(check.correct_option)) throw invalid("micro_check");
        out.micro_check = { question, correct_option: check.correct_option, feedback_short: feedback };
      }
      return out;
    }).sort(function (left, right) { return left.ordem - right.ordem; });

    if (!slides.length || new Set(slides.map(function (slide) { return slide.ordem; })).size !== slides.length) {
      throw invalid("slides.ordem");
    }
    const checks = slides.filter(slide => slide.micro_check);
    if (checks.length && (checks.length !== 1 || checks[0] !== slides.at(-1) ||
        slides[0].layout !== "cover" || slides.length < 8 || slides.length > 10)) {
      throw invalid("slides.micro_check");
    }
    const titulo = text(payload.titulo ?? payload.title ?? "", "titulo");
    return {
      archetype,
      title: text(payload.title ?? payload.titulo ?? "", "title"),
      titulo,
      subtitle: text(payload.subtitle ?? "", "subtitle"),
      legal_basis: text(payload.legal_basis ?? "", "legal_basis"),
      handle: text(payload.handle ?? "@papiro.oficial", "handle"),
      slides
    };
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
    const raw = text(payload.image_url, "image_url").trim();
    let imageHref;
    if (/^assets\/reels\/[a-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(raw)) {
      imageHref = raw;
    } else {
      let image;
      try { image = new URL(raw); }
      catch (error) { throw invalid("image_url"); }
      if (image.protocol !== "https:" || image.username || image.password) throw invalid("image_url");
      imageHref = image.href;
    }
    return {
      handle: text(payload.handle, "handle"),
      titulo: text(payload.titulo, "titulo"),
      image_url: imageHref,
      legenda: text(payload.legenda, "legenda"),
      tag: text(payload.tag ?? "", "tag")
    };
  }

  const NORMALIZE_PAYLOAD = {
    question: normalizeQuestion,
    carousel: normalizeCarousel,
    short_post: normalizeShortPost,
    poll: normalizePoll,
    photo_post: normalizePhotoPost,
    flashcard: normalizeFlashcard
  };

  // Os textos permanecem texto puro. Renderize com textContent ou nós de texto.
  function normalizePayload(cardType, payload) {
    if (!isCardType(cardType)) throw invalid("card_type");
    const type = isFlashcard({ card_type: cardType, content_payload: payload }) ? "flashcard" : cardType;
    const normalized = NORMALIZE_PAYLOAD[type](object(payload, "content_payload"));
    for (const key of ["sub_angle", "cluster_id"]) {
      if (typeof payload[key] === "string" && payload[key].trim()) normalized[key] = payload[key].trim();
    }
    return normalized;
  }

  function normalizeCard(value, fromApprovedRpc) {
    const card = object(value, "card");
    // As RPCs de Explorar e Onboarding filtram status no servidor e omitem a coluna no JSON.
    const status = fromApprovedRpc && !Object.hasOwn(card, "status") ? "aprovado" : card.status;
    if (status !== "aprovado") throw invalid("status");
    if (card.difficulty_tier != null && !isDifficultyTier(card.difficulty_tier)) throw invalid("difficulty_tier");
    return {
      id: uuid(card.id, "id"),
      card_type: isFlashcard(card) ? "flashcard" : card.card_type,
      status,
      discipline_id: card.discipline_id == null ? null : uuid(card.discipline_id, "discipline_id"),
      primary_node_id: card.primary_node_id == null ? null : uuid(card.primary_node_id, "primary_node_id"),
      secondary_node_ids: list(card.secondary_node_ids ?? [], "secondary_node_ids").map(function (id) {
        return uuid(id, "secondary_node_ids");
      }),
      difficulty_tier: card.difficulty_tier ?? null,
      ...(isCognitiveTier(card.cognitive_tier ?? card.content_payload?.cognitive_tier)
        ? { cognitive_tier: card.cognitive_tier ?? card.content_payload.cognitive_tier } : {}),
      content_payload: normalizePayload(card.card_type, card.content_payload),
      created_at: card.created_at ?? null,
      last_is_correct: card.last_is_correct ?? null,
      last_answered_at: card.last_answered_at ?? null,
      is_saved: card.is_saved ?? null
    };
  }

  function normalizeApprovedCard(value) {
    const normalized = normalizeCard(value, false);
    if (value && typeof value === "object") {
      if (value.concept_key != null && String(value.concept_key).trim()) {
        normalized.concept_key = String(value.concept_key).trim();
      }
      if (Array.isArray(value.legal_refs)) {
        normalized.legal_refs = value.legal_refs.map(ref => String(ref).trim()).filter(Boolean);
      }
      if (value.editorial_tier != null && isEditorialTier(value.editorial_tier)) {
        normalized.editorial_tier = value.editorial_tier;
      }
      if (value.cognitive_tier != null && isCognitiveTier(value.cognitive_tier)) {
        normalized.cognitive_tier = value.cognitive_tier;
      }
    }
    return normalized;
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

  const exportedContracts = Object.freeze({
    CAROUSEL_ARCHETYPES,
    CAROUSEL_LAYOUTS,
    DIFFICULTY_TIERS,
    COGNITIVE_TIERS,
    COGNITIVE_STEM_BOUNDS,
    COGNITIVE_LEVELS,
    DIFFICULTY_TO_COGNITIVE_LEVEL,
    PROFICIENCY_LEVELS,
    XP_REWARDS,
    CATALOG_FLOOR,
    FEED_CADENCE,
    EDITORIAL_TIERS,
    EXPLORE_BOARDS,
    isCardStatus,
    isCardType,
    isFlashcard,
    isDifficultyTier,
    isCognitiveTier,
    isEditorialTier,
    isFeedSource,
    normalizeBoard,
    computeAnswerXp,
    classifyQuestionComplexity,
    normalizePayload,
    normalizeApprovedCard,
    normalizeOnboarding,
    normalizeExplore,
    normalizeCardAnswer
  });
  if (typeof window !== "undefined") window.mhPapiragramContracts = exportedContracts;
  if (typeof module === "object" && module.exports) module.exports = exportedContracts;
})();
