"use strict";

const { COGNITIVE_TIERS } = require("../../../core/papiragram-contracts.js");

const levels = ["N1", "N2", "N3"];
const tierByLevel = Object.fromEntries(levels.map((level, i) => [level, COGNITIVE_TIERS[i]]));
const levelByTier = Object.fromEntries(levels.map(level => [tierByLevel[level], level]));
const styleMix = { papiragram: 30, cebraspe: 25, fgv: 25, fcc: 20 };
const levelMix = { N1: 40, N2: 40, N3: 20 };
const styles = Object.keys(styleMix);
const retentionGaps = { carousel: "carousels", flashcard: "flashcards", short_post: "pills", poll: "polls" };
const recipes = {
  10: [[3, 0, 0], [1, 1, 1], [0, 1, 1], [0, 2, 0]],
  20: [[6, 0, 0], [1, 3, 1], [0, 3, 2], [1, 2, 1]],
  25: [[8, 0, 0], [1, 3, 2], [0, 4, 2], [1, 3, 1]]
};

function validQuantity(quantity) {
  return Number.isInteger(quantity) && Object.hasOwn(recipes, quantity);
}

function emptyDistribution() {
  return Object.fromEntries(styles.map(style => [style, { N1: 0, N2: 0, N3: 0 }]));
}

function createPlan(order, requested, allowPartialTolerance = false) {
  if (!validQuantity(requested)) throw new Error("Use --quantity 10, 20 ou 25.");
  if (order?.factory_matrix_version !== 2 || typeof order.production_blocked !== "boolean" ||
    !Number.isSafeInteger(order.gaps?.questions) || order.gaps.questions < 0 ||
    !Number.isSafeInteger(order.targets?.questions) || order.targets.questions < order.gaps.questions ||
    !order.question_stock) throw new Error("A ordem do MRP precisa usar a matriz da Entrega 1A.");

  const quantity = order.production_blocked ? 0 : Math.min(requested, order.gaps.questions);
  const distribution = emptyDistribution();
  if (quantity === requested) {
    styles.forEach((style, i) => levels.forEach((level, j) => {
      distribution[style][level] = recipes[requested][i][j];
    }));
  } else if (quantity > 0) {
    const cells = styles.flatMap(style => levels.map(level => ({
      style, level, weight: styleMix[style] * levelMix[level], stock: order.question_stock[style]?.[level] ?? 0
    })));
    for (let i = 0; i < quantity; i++) {
      // Comparar estoque/meta relativa. O alvo comum cancela na comparação entre células.
      const filled = cell => (cell.stock + distribution[cell.style][cell.level]) / cell.weight;
      const next = cells.reduce((best, cell) => filled(cell) < filled(best) ||
        (filled(cell) === filled(best) && cell.weight > best.weight) ? cell : best);
      distribution[next.style][next.level]++;
    }
  }
  return { requested_quantity: requested, quantity, distribution,
    tolerance: allowPartialTolerance && quantity > 0 && quantity < requested ? 1 : 0 };
}

module.exports = { levels, styles, tierByLevel, levelByTier, retentionGaps, emptyDistribution, createPlan };
