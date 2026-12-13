"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { isDeepStrictEqual } = require("node:util");
const { digest, stableId, uuidPattern } = require("./workspace.cjs");
const { check, sections, validateDossier, validateAnglePlan, validateCard } = require("./domain-rules.cjs");
const { createPlan, emptyDistribution, styles, levels, levelByTier, retentionGaps } = require("./editorial-matrix.cjs");

const checkpointNames = ["00-order.json", "02-dossier.json", "03-angles.json", "04-questions.json", "05-retention.json"];

async function inspect(dir, node, batch) {
  const report = { batch_id: batch, blocking_errors: [], warnings: [], fingerprints: {}, card_fingerprints: {} };
  const cards = [];
  let dossier;
  try {
    const [order, input, plan, questions, retention] = await Promise.all(checkpointNames.map(async name => {
      const raw = await fs.readFile(path.join(dir, name), "utf8");
      report.fingerprints[name] = digest(raw);
      try { return JSON.parse(raw.replace(/^\uFEFF/, "")); }
      catch (_) { throw new Error(name + " contém JSON inválido."); }
    }));
    const dossierId = stableId("dossier-batch", node, batch);
    check(order?.primary_node_id === node && order.batch_id === batch && order.dossier_id === dossierId &&
      uuidPattern.test(order.discipline_id || "") && typeof order.discipline_name === "string" &&
      Array.isArray(order.blocked_sub_angles), "Gere 00-order.json para o assunto e lote informados.");
    const recipe = order.batch_plan;
    check(recipe && !order.production_blocked &&
      isDeepStrictEqual(recipe, createPlan(order, recipe.requested_quantity, recipe.tolerance === 1)),
    "A receita de 00-order.json é inválida para a lacuna deste assunto.");
    validateDossier(input, node);
    const facts = new Map(input.atomic_facts.map(fact => [fact.id, fact]));
    const ownAngles = new Set(order.dossier_sub_angles?.[dossierId]);
    const blocked = new Set(order.blocked_sub_angles.filter(angle => !ownAngles.has(angle)));
    const angles = validateAnglePlan(plan, facts, blocked);
    check(Array.isArray(questions) && questions.length === recipe.quantity &&
      [...angles.values()].filter(angle => angle.card_type === "question").length === recipe.quantity,
    "A ordem exige exatamente " + recipe.quantity + " questões e ângulos de questão.");
    check(Array.isArray(retention) && questions.length + retention.length > 0 && angles.size === questions.length + retention.length,
      "O lote precisa conter cards e um ângulo para cada card.");
    for (const [type, gap] of Object.entries(retentionGaps)) {
      const count = retention.filter(card => card?.card_type === type).length;
      check(count <= (order.gaps[gap] ?? 0), "05-retention.json excede a lacuna manual de " + gap + ".");
    }
    dossier = {
      id: dossierId, batch_id: batch,
      primary_node_id: node, block_slug: input.block_slug, source_title: input.source_title,
      page_range: input.page_range, status: input.status,
      ...Object.fromEntries(sections.map(key => [key, input[key]]))
    };
    const seen = new Set();
    for (const [items, checkpoint] of [[questions, "04-questions"], [retention, "05-retention"]]) {
      for (const [index, card] of items.entries()) {
        try {
          check(card && (card.card_type === "question") === (checkpoint === "04-questions"), "Tipo de card no checkpoint incorreto.");
          check(!seen.has(card.sub_angle), "Ângulo duplicado no lote.");
          seen.add(card.sub_angle);
          const row = validateCard(card, angles.get(card.sub_angle), facts, input, order);
          cards.push({ id: stableId("card", node, input.block_slug, card.sub_angle), dossier_id: dossier.id, ...row });
        } catch (error) {
          report.blocking_errors.push(checkpoint + " #" + (index + 1) + " (" + (card?.sub_angle || "?") + "): " + error.message);
        }
      }
    }
    const actual = emptyDistribution();
    const validQuestions = cards.filter(card => card.card_type === "question");
    for (const card of validQuestions) actual[card.style][levelByTier[card.content_payload.cognitive_tier]]++;
    report.distribution = { expected: recipe.distribution, actual, tolerance: recipe.tolerance };
    if (validQuestions.length === recipe.quantity) {
      const moved = styles.reduce((total, style) => total + levels.reduce((sum, level) =>
        sum + Math.max(0, actual[style][level] - recipe.distribution[style][level]), 0), 0);
      if (moved > recipe.tolerance) report.blocking_errors.push("A distribuição por estilo e nível diverge da receita de 00-order.json.");
    }
    const binary = validQuestions.filter(card => card.content_payload.formato === "certo_errado");
    const ratio = binary.filter(card => card.content_payload.gabarito === "C").length / binary.length;
    if (ratio < 0.4 || ratio > 0.6) {
      binary.forEach(card => card.qa_flags.push("Gabaritos C/E do lote fora da faixa de 40% a 60%."));
    }
    const multiple = validQuestions.filter(card => card.content_payload.formato === "multipla_escolha");
    if (multiple.length >= 10) {
      for (const letter of "ABCDE") {
        const count = multiple.filter(card => card.content_payload.gabarito === letter).length;
        if (count * 5 > multiple.length * 2) report.blocking_errors.push("Gabarito " + letter + " concentra mais de 40% das questões de múltipla escolha.");
      }
    }
    for (const card of cards) report.card_fingerprints[card.id] = digest(JSON.stringify(card.content_payload));
    report.warnings = cards.filter(card => card.qa_flags.length).map(card => ({
      sub_angle: card.content_payload.sub_angle, qa_flags: card.qa_flags
    }));
  } catch (error) {
    report.blocking_errors.push(error.code === "ENOENT" ? "Checkpoint ausente: " + path.basename(error.path) : error.message);
  }
  report.card_count = cards.length;
  return { report, dossier, cards };
}

module.exports = { inspect };
