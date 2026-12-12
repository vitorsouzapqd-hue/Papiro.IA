"use strict";

const { run, writeJson } = require("./lib/workspace.cjs");
const { client, result } = require("./lib/supabase-admin.cjs");

run({}, async ({ node }, dir) => {
  const order = await result(client().rpc("get_mrp_production_order", { p_node_id: node }));
  await writeJson(dir, "00-order.json", order);
  console.log(order.topic_name + " (" + order.density_tier + ", " + order.priority + ")");
  console.table(Object.fromEntries(Object.keys(order.targets).map(type => [type, {
    publicados: order.published[type], meta: order.targets[type], lacuna: order.gaps[type]
  }])));
  console.log("Lacunas de questões por estilo e nível:");
  console.table({ estilo: order.style_gaps, nivel: order.difficulty_gaps });
  console.log(order.blocked_sub_angles.length + " ângulos em uso.");
  if (order.returned_cards?.length) {
    console.log("Cards devolvidos. Corrija os checkpoints do lote e rode factory:validate e factory:push novamente.");
    for (const card of order.returned_cards) {
      console.log(card.block_slug + " · " + (card.sub_angle || card.id) + " · " + card.id + "\n" + card.reason);
    }
  }
  if (order.density_tier === "G") console.log("Planeje a produção nos subassuntos.");
});
