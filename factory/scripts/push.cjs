"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { isDeepStrictEqual } = require("node:util");
const { run } = require("./lib/workspace.cjs");
const { inspect } = require("./lib/batch.cjs");
const { client, result } = require("./lib/supabase-admin.cjs");

module.exports = run({}, async ({ node, batch }, dir) => {
  const supabase = client({ showDestination: true });
  const approved = JSON.parse(await fs.readFile(path.join(dir, "06-validation-report.json"), "utf8"));
  if (!Array.isArray(approved.blocking_errors) || approved.blocking_errors.length) {
    throw new Error("O relatório precisa estar sem erros bloqueantes.");
  }
  const { report, dossier, cards } = await inspect(dir, node, batch);
  if (report.blocking_errors.length || !isDeepStrictEqual(approved, report)) {
    throw new Error("Os checkpoints mudaram. Rode factory:validate novamente.");
  }
  const destinationOrder = await result(supabase.rpc("get_mrp_production_order", { p_node_id: node }));
  if (destinationOrder?.factory_matrix_version !== 2) throw new Error("O Supabase de destino ainda usa a ordem anterior à Entrega 1A.");
  const outcome = await result(supabase.rpc("factory_stage_batch", { p_dossier: dossier, p_cards: cards }));
  console.log(outcome.inserted + " novos, " + outcome.revised + " revisados e " + outcome.existing + " já registrados.");
});
