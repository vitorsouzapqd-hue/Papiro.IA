"use strict";

const contracts = require("../../../core/papiragram-contracts.js");
const katex = require("katex");
const { levels, tierByLevel } = require("./editorial-matrix.cjs");

const styles = { question: ["papiragram", "cebraspe", "fgv", "fcc"],
  carousel: ["carousel"], flashcard: ["flashcard"], short_post: ["pill"], poll: ["poll"] };
const bands = ["letra_lei", "lei_seca_modificada", "fgv"];
const traps = ["conceito_direto", "inversao_prazo", "troca_pode_deve", "excecao_como_regra",
  "generalizacao_indevida", "troca_institutos", "literalidade_vs_jurisprudencia", "calculo_logico"];
const sections = ["atomic_facts", "normative_conflicts", "divergences", "mnemonics", "jurisprudence", "exam_insights", "missing_gaps"];
const slideLayouts = { hook: "cover", rule: "standard", exception: "standard", comparison: "comparison",
  example_real: "example", example_light: "example", mnemonic: "standard", summary: "summary", micro_check: "standard" };
const conflictStatuses = ["superado_constitucionalmente", "tacitamente_revogado", "atualizado_por_decreto"];
const length = value => Array.from(value).length;
const slug = value => typeof value === "string" && /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(value);
const text = value => typeof value === "string" && value.trim().length > 0;
const strings = value => Array.isArray(value) && value.every(text);
const fold = value => String(value ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function validateDossier(dossier, node) {
  check(dossier?.primary_node_id === node && slug(dossier.block_slug) && text(dossier.source_title) &&
    /^[1-9]\d*(?:-[1-9]\d*)?$/.test(dossier.page_range) && dossier.status === "aprovado", "Dossiê inválido ou sem aprovação local.");
  check(sections.every(key => Array.isArray(dossier[key])), "Complete as seções do dossiê.");
  check(dossier.atomic_facts.length > 0 && dossier.atomic_facts.every(fact =>
    slug(fact?.id) && text(fact.topic) && text(fact.rule) && strings(fact.exceptions) && strings(fact.deadlines) &&
    (fact.legal_ref === null || text(fact.legal_ref)) && typeof fact.is_divergent === "boolean"), "Fatos atômicos inválidos.");
  check(new Set(dossier.atomic_facts.map(fact => fact.id)).size === dossier.atomic_facts.length, "IDs de fatos repetidos.");
  check(dossier.normative_conflicts.every(item => text(item?.legal_ref) && text(item.literal_text) &&
    text(item.current_exam_rule) && conflictStatuses.includes(item.status)), "Conflitos normativos inválidos.");
  check(dossier.divergences.every(item => text(item?.topic) && Array.isArray(item.positions) && item.positions.length >= 2 &&
    item.positions.every(position => text(position?.author_or_court) && text(position.thesis))), "Divergências inválidas.");
  check(dossier.mnemonics.every(item => text(item?.acronym) && text(item.meaning) && text(item.applies_to)), "Mnemônicos inválidos.");
  check(dossier.jurisprudence.every(item => text(item?.ref) && text(item.summary) && typeof item.binding === "boolean"), "Jurisprudência inválida.");
  check(dossier.exam_insights.every(item => text(item?.point_tested) && (item.banca_ref === undefined || text(item.banca_ref))) &&
    strings(dossier.missing_gaps), "Lacunas ou pontos de prova inválidos.");
  validateText([dossier.source_title, ...sections.map(key => dossier[key])]);
}

function validateMath(value) {
  const tokens = value.matchAll(/\\.|(\${1,2})/gs);
  let opening;
  for (const token of tokens) {
    if (!token[1]) continue;
    if (token[1] === "$" && /\b(?:R|US)$/.test(value.slice(0, token.index))) continue;
    if (!opening) { opening = token; continue; }
    check(token[1] === opening[1], "Delimitadores KaTeX incompatíveis.");
    const formula = value.slice(opening.index + opening[1].length, token.index);
    check(text(formula), "Fórmula KaTeX vazia.");
    katex.renderToString(formula, { output: "mathml", displayMode: token[1] === "$$", trust: false, maxExpand: 250, strict: "ignore" });
    opening = null;
  }
  check(!opening, "Delimitadores KaTeX desbalanceados.");
}

function validateAnglePlan(plan, facts, blocked) {
  check(Array.isArray(plan) && plan.length > 0, "O plano de ângulos precisa conter itens.");
  const angles = new Map();
  for (const row of plan) {
    check(slug(row?.sub_angle) && slug(row.cluster_id) && styles[row.card_type]?.includes(row.style) &&
      [1, 2, 3].includes(row.difficulty) && strings(row.fact_ids) && row.fact_ids.length > 0 &&
      row.fact_ids.every(id => facts.has(id)), "Ângulo inválido no plano.");
    check(!angles.has(row.sub_angle) && !blocked.has(row.sub_angle), "Ângulo duplicado ou em uso: " + row.sub_angle);
    angles.set(row.sub_angle, row);
  }
  return angles;
}

function validateText(value) {
  if (typeof value === "string") {
    check(!value.includes("—"), "Remova travessões do conteúdo.");
    check(!/[\w.+-]+@[\w.-]+\.[\p{L}]{2,}|\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/u.test(value), "Remova dados pessoais do conteúdo.");
  } else if (value && typeof value === "object") {
    Object.values(value).forEach(validateText);
  }
}

function formatDistractorsNote(note) {
  return String(note ?? "")
    .trim()
    .replace(/\r?\n+/g, "\n")
    .replace(/([^\n])\s+(?=[•\-*]\s)/g, "$1\n")
    .trim();
}

function hasDistractorRefutation(note, letter) {
  const pattern = new RegExp(
    `(?:\\*\\*${letter}(?:\\*\\*)?\\s*[:\\)\\-]|\\b${letter}\\s*(?:\\)|\\s+-)|\\b(?:alternativa|letra)\\s+${letter}\\b)`,
    "i"
  );
  return pattern.test(note);
}

function validateQuestion(card, cardPayload, facts, conflicts, order) {
  const { enunciado, alternativas, formato, gabarito, commentary, scratchpad_math, ponto_chave } = cardPayload;
  check(formato === "certo_errado" || formato === "multipla_escolha", "Formato de questão inválido.");
  check(Array.isArray(alternativas) && text(enunciado) && alternativas.every(item => text(item?.texto)) &&
    traps.includes(card.trap_type), "Enunciado, alternativas ou trap_type inválidos.");
  const banca = card.style.toUpperCase();
  check(cardPayload.banca === undefined || cardPayload.banca === banca, "content_payload.banca deve corresponder ao style (" + banca + ").");
  const level = levels[card.difficulty - 1];
  check(contracts.isCognitiveTier(cardPayload.cognitive_tier) && cardPayload.cognitive_tier === tierByLevel[level],
    "content_payload.cognitive_tier deve ser " + tierByLevel[level] + " para " + level + ".");
  if (formato === "certo_errado") {
    check(alternativas.map(item => item.id).sort().join("") === "CE", "Use as alternativas C e E.");
  } else {
    check(alternativas.map(item => item.id).sort().join("") === "ABCDE", "FGV e FCC exigem exatamente 5 alternativas com os IDs A, B, C, D e E.");
  }
  const binaryStyle = ["papiragram", "cebraspe"].includes(card.style);
  check(binaryStyle === (formato === "certo_errado"), binaryStyle ? banca + " exige Certo/Errado." : banca + " exige múltipla escolha.");
  check(text(commentary?.verdict) && text(commentary.legal_anchor) && text(commentary.trap_alert) &&
    (formato === "certo_errado" || text(commentary.distractors_note)), "Complete os blocos do comentário.");
  check(length(commentary.verdict.trim()) >= 40, "commentary.verdict deve ter pelo menos 40 caracteres.");
  check(length(commentary.legal_anchor.trim()) >= 110, "commentary.legal_anchor deve ter pelo menos 110 caracteres.");
  check(length(commentary.trap_alert.trim()) >= 40, "commentary.trap_alert deve ter pelo menos 40 caracteres.");
  check(text(ponto_chave) && length(ponto_chave.trim()) >= 30 && length(ponto_chave.trim()) <= 130,
    "content_payload.ponto_chave é obrigatório e deve ter entre 30 e 130 caracteres.");
  const hasPontoChaveMarkdown =
    /\*\*[^\s*](?:[^*\n]*?[^\s*])?\*\*/.test(ponto_chave) ||
    /(?<!\*)\*(?!\*|\s)[^*\n]+?(?<!\s)\*(?!\*)/.test(ponto_chave) ||
    /(?<![\p{L}\p{N}_])_[^\s_](?:[^_\n]*?[^\s_])?_(?![\p{L}\p{N}_])/u.test(ponto_chave) ||
    /`[^`\n]+`/.test(ponto_chave);
  check(!hasPontoChaveMarkdown,
    "content_payload.ponto_chave deve ser texto simples, sem marcação ** ou Markdown (*, _, `).");

  const distractorsNote = formato === "multipla_escolha" ? formatDistractorsNote(commentary.distractors_note) : "";
  if (formato === "multipla_escolha") {
    check(length(distractorsNote) >= 120, "commentary.distractors_note deve ter pelo menos 120 caracteres.");
    const missing = alternativas
      .map(item => item.id)
      .filter(id => id !== gabarito && !hasDistractorRefutation(distractorsNote, id));
    check(missing.length === 0,
      "commentary.distractors_note deve refutar explicitamente todas as alternativas incorretas (faltando: " + missing.join(", ") + ").");
  }

  const comentario = [
    commentary.verdict.trim(),
    commentary.legal_anchor.trim(),
    commentary.trap_alert.trim(),
    ...(formato === "multipla_escolha" ? [distractorsNote] : [])
  ].filter(Boolean).join("\n\n");
  const [minTotal, maxTotal] = formato === "certo_errado" ? [280, 560] : [430, 960];
  const totalLen = length(comentario);
  check(totalLen >= minTotal && totalLen <= maxTotal,
    "Comentário montado fora da faixa (" + totalLen + " caracteres; esperado " + minTotal + " a " + maxTotal + ").");
  const divergent = facts.some(fact => fact.is_divergent);
  check(!divergent || card.style !== "papiragram", "Papiragram não pode cobrar fato divergente.");
  if (divergent) check(/\b(?:segundo|conforme|para|de acordo com|nos termos d[ao])\s+\p{L}/iu.test(enunciado),
    "Declare a fonte da posição divergente no enunciado.");
  if (conflicts.some(conflict => conflict.status === "superado_constitucionalmente")) {
    check(/constitui[çc][ãa]o|emenda constitucional|\b(?:EC|CF)\b|superad[ao]|inconstitucional/i.test(enunciado),
      "Explicite o conflito constitucional no enunciado.");
  }
  const discipline = fold(order.discipline_name);
  if (/informatica|tecnologia da informacao/.test(discipline)) {
    check(text(card.software_env) && fold(enunciado).includes(fold(card.software_env)), "Cite o software e a versão no enunciado e em software_env.");
  }
  if (/raciocinio|matematica|estatistica|exatas|\brlm\b/.test(discipline)) {
    check(text(scratchpad_math) && /\$/.test(scratchpad_math), "Registre a resolução KaTeX em scratchpad_math.");
  }
  [enunciado, comentario, ...alternativas.map(item => item.texto), scratchpad_math ?? ""].forEach(validateMath);
  return { ...cardPayload, banca, gabarito, comentario, ponto_chave: ponto_chave.trim() };
}

function validateRetention(type, payload, flags) {
  if (type === "carousel") {
    check(text(payload.title) && length(payload.title) <= 60 && contracts.CAROUSEL_ARCHETYPES.includes(payload.archetype),
      "Informe título de até 60 caracteres e arquétipo oficial.");
    const { slides } = payload;
    check(Array.isArray(slides) && slides.length >= 8 && slides.length <= 10, "O carrossel precisa ter 8 a 10 telas.");
    const kinds = slides.map(slide => slide?.slide_type);
    check(kinds[0] === "hook" && kinds.at(-1) === "micro_check" && kinds.filter(kind => kind === "micro_check").length === 1 &&
      kinds.filter(kind => kind === "hook").length === 1, "Use uma capa inicial e um micro-check final.");
    check(kinds.filter(kind => kind === "example_light").length <= 2 && kinds.includes("rule") &&
      kinds.includes("exception") && kinds.includes("example_real") && ["summary", "mnemonic"].includes(kinds.at(-2)),
      "Inclua regra, exceção, exemplo prático e síntese. Use até dois exemplos leves.");
    slides.forEach((slide, index) => {
      check(slideLayouts[slide.slide_type] === slide.layout && (slide.ordem ?? index) === index,
        "Layout ou ordem incompatível com o papel do slide.");
      check(text(slide.heading) && (slide.slide_type === "micro_check" ? !!slide.micro_check :
        (text(slide.body) || text(slide.highlight) || slide.bullets?.length > 0 ||
          (slide.layout === "comparison" && slide.left?.items?.length && slide.right?.items?.length) ||
          (slide.layout === "example" && text(slide.statement) && text(slide.reason)))), "Complete o conteúdo do slide.");
      check(slide.slide_type === "micro_check" || !slide.micro_check, "O micro-check deve ficar na última tela.");
      check(slide.cta_label == null, "A conclusão acontece no micro-check final.");
      if (typeof slide.body === "string" && length(slide.body) > 240) flags.push("Tela " + (index + 1) + " com mais de 240 caracteres.");
    });
  }
  if (type === "flashcard") {
    check(payload.timer_seconds === 10, "Flashcard exige timer_seconds igual a 10.");
    if (payload.front?.trim().split(/\s+/).length > 14) flags.push("Frente do flashcard com mais de 14 palavras.");
  }
  if (type === "short_post") {
    check(text(payload.texto), "Pílula sem texto.");
    if (length(payload.texto) > 240) flags.push("Pílula com mais de 240 caracteres.");
  }
  if (type === "poll") {
    check(text(payload.pergunta) && payload.opcoes?.length >= 2 && payload.opcoes.length <= 3 &&
      payload.opcoes.every(option => text(option?.texto)) && text(payload.explicacao) && length(payload.explicacao) <= 200,
      "Enquete exige pergunta, 2 a 3 opções e explicação de até 200 caracteres.");
  }
  return payload;
}

function validateCard(card, angle, facts, dossier, order) {
  check(card.primary_node_id === dossier.primary_node_id && angle &&
    ["card_type", "style", "difficulty", "cluster_id"].every(key => card[key] === angle[key]), "Card fora do plano de ângulos.");
  check(text(card.concept_key) && strings(card.legal_refs) && (!card.software_env || text(card.software_env)), "Metadados editoriais inválidos.");
  const payload = card.content_payload;
  check(payload && typeof payload === "object" && !Array.isArray(payload), "Informe content_payload.");
  check(card.card_type !== "question" || payload.formato !== "flashcard", "Use o tipo oficial flashcard.");
  validateText([payload, card.concept_key, card.legal_refs, card.software_env]);
  const factList = angle.fact_ids.map(id => facts.get(id));
  const refs = new Set([...card.legal_refs, ...factList.map(fact => fact.legal_ref)].filter(Boolean).map(fold));
  const conflicts = dossier.normative_conflicts.filter(item => refs.has(fold(item.legal_ref)));
  const flags = conflicts.length ? ["Confira o conflito normativo deste tópico."] : [];
  const question = card.card_type === "question";
  const expanded = question ? validateQuestion(card, payload, factList, conflicts, order) :
    validateRetention(card.card_type, payload, flags);
  const normalized = contracts.normalizePayload(card.card_type, expanded);
  return {
    card_type: card.card_type, status: "gerado_ia", primary_node_id: card.primary_node_id,
    discipline_id: order.discipline_id, difficulty_tier: question ? bands[card.difficulty - 1] : null,
    concept_key: card.concept_key, legal_refs: card.legal_refs, style: card.style,
    trap_type: question ? card.trap_type : null, cluster_id: card.cluster_id, software_env: card.software_env ?? null,
    qa_flags: flags,
    content_payload: {
      ...normalized, sub_angle: card.sub_angle, cluster_id: card.cluster_id,
      ...(question ? { commentary: payload.commentary, cognitive_tier: expanded.cognitive_tier,
        scratchpad_math: payload.scratchpad_math ?? null } : {}),
      ...(["carousel", "short_post", "poll"].includes(card.card_type) ? { counts_for_proficiency: false } : {})
    }
  };
}

module.exports = { check, sections, validateDossier, validateAnglePlan, validateCard };
