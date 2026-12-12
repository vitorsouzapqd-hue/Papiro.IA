"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { digest, stableId, uuidPattern } = require("./workspace.cjs");
const { check, sections, validateDossier, validateAnglePlan, validateCard } = require("./domain-rules.cjs");

const checkpointNames = ["00-order.json", "02-dossier.json", "03-angles.json", "04-questions.json", "05-retention.json"];

async function inspect(dir, node) {
  const report = { blocking_errors: [], warnings: [], fingerprints: {} };
  const cards = [];
  let dossier;
  try {
    const [order, input, plan, questions, retention] = await Promise.all(checkpointNames.map(async name => {
      const raw = await fs.readFile(path.join(dir, name), "utf8");
      report.fingerprints[name] = digest(raw);
      try { return JSON.parse(raw.replace(/^\uFEFF/, "")); }
      catch (_) { throw new Error(name + " contém JSON inválido."); }
    }));
    check(order?.primary_node_id === node && uuidPattern.test(order.discipline_id || "") &&
      typeof order.discipline_name === "string" && Array.isArray(order.blocked_sub_angles), "Gere 00-order.json para o assunto.");
    check(order.density_tier !== "G", "Divida o assunto G e execute a produção em cada subassunto.");
    validateDossier(input, node);
    const facts = new Map(input.atomic_facts.map(fact => [fact.id, fact]));
    const dossierId = stableId("dossier", node, input.block_slug);
    const ownAngles = new Set(order.dossier_sub_angles?.[dossierId]);
    const blocked = new Set(order.blocked_sub_angles.filter(angle => !ownAngles.has(angle)));
    const angles = validateAnglePlan(plan, facts, blocked);
    check(Array.isArray(questions) && Array.isArray(retention) && questions.length + retention.length > 0,
      "Os checkpoints de cards precisam ser listas e o lote não pode estar vazio.");
    dossier = {
      id: dossierId,
      primary_node_id: node, block_slug: input.block_slug, source_title: input.source_title,
      page_range: input.page_range, status: input.status,
      ...Object.fromEntries(sections.map(key => [key, input[key]]))
    };
    const seen = new Set();
    for (const [items, isQuestion] of [[questions, true], [retention, false]]) {
      for (const [index, card] of items.entries()) {
        try {
          check(card && (card.card_type === "question") === isQuestion, "Tipo de card no checkpoint incorreto.");
          check(!seen.has(card.sub_angle), "Ângulo duplicado no lote.");
          seen.add(card.sub_angle);
          const row = validateCard(card, angles.get(card.sub_angle), facts, input, order);
          cards.push({ id: stableId("card", node, input.block_slug, card.sub_angle), dossier_id: dossier.id, ...row });
        } catch (error) {
          report.blocking_errors.push((isQuestion ? "04-questions" : "05-retention") + " #" + (index + 1) + " (" +
            (card?.sub_angle || "?") + "): " + error.message);
        }
      }
    }
    const binary = cards.filter(card => card.content_payload.formato === "certo_errado");
    const ratio = binary.filter(card => card.content_payload.gabarito === "C").length / binary.length;
    if (ratio < 0.4 || ratio > 0.6) {
      binary.forEach(card => card.qa_flags.push("Gabaritos C/E do lote fora da faixa de 40% a 60%."));
    }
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
