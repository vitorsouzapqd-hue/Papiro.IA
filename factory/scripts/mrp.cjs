"use strict";

const { run, readOrder, writeJson, stableId } = require("./lib/workspace.cjs");
const { client, result } = require("./lib/supabase-admin.cjs");
const { createPlan, retentionGaps } = require("./lib/editorial-matrix.cjs");

module.exports = run({ quantity: { type: "string" }, "partial-tolerance": { type: "boolean" } }, async (args, dir) => {
  const { node, batch, quantity, "partial-tolerance": partialTolerance } = args;
  if (quantity !== undefined && !/^(10|20|25)$/.test(quantity)) throw new Error("Use --quantity 10, 20 ou 25.");
  let order = await readOrder(dir).catch(error => {
    if (error.code !== "ENOENT") throw error;
  });
  const dossierId = stableId("dossier-batch", node, batch);
  if (order) {
    if (order.primary_node_id !== node || order.batch_id !== batch || order.dossier_id !== dossierId || !order.batch_plan) {
      throw new Error("A ordem salva não corresponde a este assunto e lote.");
    }
    if ((quantity !== undefined && Number(quantity) !== order.batch_plan.requested_quantity) ||
      (partialTolerance && order.batch_plan.quantity > 0 && order.batch_plan.quantity < order.batch_plan.requested_quantity &&
        order.batch_plan.tolerance !== 1)) {
      throw new Error("A receita deste lote já foi gravada. Use outro --batch para planejar uma receita diferente.");
    }
  } else {
    const supabase = client();
    const stock = await result(supabase.rpc("get_mrp_production_order", { p_node_id: node }));
    const plan = createPlan(stock, Number(quantity ?? 20), partialTolerance);
    if (stock.production_blocked) throw new Error("Produção disponível somente em folhas ativas do assunto.");
    if (!plan.quantity && !Object.values(retentionGaps).some(key => stock.gaps[key] > 0)) {
      throw new Error("O assunto está sem lacuna de produção.");
    }
    const styles = Object.keys(plan.distribution).filter(style => Object.values(plan.distribution[style]).some(Boolean));
    const editorialMemory = await result(supabase.rpc("get_mrp_editorial_memory", { p_node_id: node, p_styles: styles }));
    order = { ...stock, batch_id: batch, dossier_id: dossierId, batch_plan: plan, editorial_memory: editorialMemory };
    await writeJson(dir, "00-order.json", order, { createOnly: true });
  }
  console.log(order.topic_name + " (" + order.density_tier + ", " + order.priority + ")");
  console.table(Object.fromEntries(Object.keys(order.targets).map(type => [type, {
    publicados: order.published[type], meta: order.targets[type], lacuna: order.gaps[type]
  }])));
  console.log("Lacunas de questões por estilo e nível:");
  console.table({ estilo: order.style_gaps, nivel: order.difficulty_gaps });
  console.log(order.blocked_sub_angles.length + " ângulos em uso na ordem.");
  console.log("Lote " + batch + " com " + order.batch_plan.quantity + " questões planejadas.");
  console.table(order.batch_plan.distribution);
  if (order.returned_cards?.length) {
    console.log("Devoluções registradas na ordem. Confira as devoluções atuais no MRP do Studio.");
    for (const card of order.returned_cards) {
      console.log([card.batch_id, card.block_slug, card.sub_angle, card.id].filter(Boolean).join(" · ") + "\n" + card.reason);
    }
  }
  const scope = " --node " + node + " --batch " + batch;
  console.log("Substitua o arquivo e o intervalo do exemplo pela sua fonte.");
  console.log('npm run factory:ingest --' + scope + ' --pdf "fonte.pdf" --pages 4-7');
  console.log('npm run factory:ingest --' + scope + ' --md "fonte.md"');
  console.log('npm run factory:ingest --' + scope + ' --text "fonte.txt"');
  console.log("npm run factory:validate --" + scope);
  console.log("npm run factory:push --" + scope);
}, { generateBatch: true });
