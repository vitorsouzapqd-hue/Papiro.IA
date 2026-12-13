"use strict";

const { run, writeJson } = require("./lib/workspace.cjs");
const { inspect } = require("./lib/batch.cjs");

module.exports = run({}, async ({ node, batch }, dir) => {
  const { report } = await inspect(dir, node, batch);
  await writeJson(dir, "06-validation-report.json", report);
  for (const error of report.blocking_errors) console.error(error);
  if (report.distribution) console.table(report.distribution.actual);
  console.log("Lote " + batch + ": " + report.card_count + " cards conferidos, " + report.warnings.length + " com alertas.");
  if (report.blocking_errors.length) throw new Error("Corrija os erros antes de enviar o lote.");
});
