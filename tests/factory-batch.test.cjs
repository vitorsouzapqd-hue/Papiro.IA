const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { tmpdir } = require("node:os");
const test = require("node:test");
const { root, stableId, writeJson } = require("../factory/scripts/lib/workspace.cjs");
const { createPlan, levels, tierByLevel, levelByTier } = require("../factory/scripts/lib/editorial-matrix.cjs");
const { inspect } = require("../factory/scripts/lib/batch.cjs");

function stock(overrides = {}) {
  return { factory_matrix_version: 2, production_blocked: false, targets: { questions: 50 }, gaps: { questions: 50 },
    published: { questions: 0 }, blocked_sub_angles: [], question_stock: {}, discipline_id: randomUUID(),
    discipline_name: "Direito", topic_name: "Atos", density_tier: "M", priority: "P1", ...overrides };
}

test("receitas da Fábrica e lacuna parcial por estoque relativo", () => {
  const current = stock();
  const expected = [
    [10, [[3, 0, 0], [1, 1, 1], [0, 1, 1], [0, 2, 0]]],
    [20, [[6, 0, 0], [1, 3, 1], [0, 3, 2], [1, 2, 1]]],
    [25, [[8, 0, 0], [1, 3, 2], [0, 4, 2], [1, 3, 1]]]
  ];
  for (const [quantity, recipe] of expected) {
    const plan = createPlan(current, quantity, true);
    assert.deepEqual(Object.values(plan.distribution).map(Object.values), recipe);
    assert.equal(plan.quantity, quantity);
    assert.equal(plan.tolerance, 0);
  }
  const short = stock({ gaps: { questions: 3 }, question_stock: {
    papiragram: { N1: 10, N2: 10, N3: 6 }, cebraspe: { N1: 4, N2: 4, N3: 3 },
    fgv: { N1: 1, N2: 1, N3: 1 }, fcc: { N1: 4, N2: 2 }
  } });
  const plan = createPlan(short, 10, true);
  assert.equal(plan.quantity, 3);
  assert.equal(plan.tolerance, 1);
  assert.deepEqual(plan.distribution.fgv, { N1: 1, N2: 1, N3: 0 });
  assert.deepEqual(plan.distribution.fcc, { N1: 0, N2: 0, N3: 1 });
  assert.deepEqual(createPlan(short, 10, true), plan);
  assert.equal(createPlan({ ...short, production_blocked: true }, 10).quantity, 0);
  for (const level of levels) assert.equal(levelByTier[tierByLevel[level]], level);
});

function checkpoints(node, batch, distribution) {
  const angles = [];
  const questions = [];
  let binary = 0;
  let multiple = 0;
  for (const [style, counts] of Object.entries(distribution)) {
    for (const [level, count] of Object.entries(counts)) {
      for (let i = 0; i < count; i++) {
        const angle = { card_type: "question", style, difficulty: levels.indexOf(level) + 1,
          cluster_id: "ato", sub_angle: batch + "-angulo-" + angles.length, fact_ids: ["fato"] };
        angles.push(angle);
        const ce = style === "papiragram" || style === "cebraspe";
        questions.push({ ...angle, primary_node_id: node, concept_key: angle.sub_angle, legal_refs: ["Art. 4º"],
          trap_type: "conceito_direto", content_payload: {
            enunciado: "O ato observa o art. 4º.", formato: ce ? "certo_errado" : "multipla_escolha",
            cognitive_tier: tierByLevel[level], alternativas: Array.from(ce ? "CE" : "ABCDE", id => ({ id, texto: "Opção " + id })),
            gabarito: ce ? "CE"[binary++ % 2] : "ABCDE"[multiple++ % 5],
            ponto_chave: "O prazo conta da publicação oficial do ato administrativo.",
            commentary: {
              verdict: "A tese central confirma que o ato exige **publicação** para produzir efeitos.",
              legal_anchor: "Pela regra da matéria, o art. 4º determina que a contagem do prazo inicia com a divulgação oficial, garantindo publicidade e segurança jurídica aos interessados.",
              trap_alert: "A banca costuma trocar publicação oficial por assinatura interna do agente.",
              distractors_note: "• **A:** erra ao citar assinatura.\n• **B:** erra ao citar protocolo.\n• **C:** erra ao citar ciência.\n• **D:** erra ao citar arquivo.\n• **E:** erra ao citar remessa."
            }
          } });
      }
    }
  }
  return { angles, questions, dossier: {
    primary_node_id: node, block_slug: "mesma-fonte", source_title: "Fonte local", page_range: "1", status: "aprovado",
    atomic_facts: [{ id: "fato", topic: "Atos", rule: "Observe o prazo.", exceptions: [], deadlines: [],
      legal_ref: "Art. 4º", is_divergent: false }], normative_conflicts: [], divergences: [], mnemonics: [],
    jurisprudence: [], exam_insights: [], missing_gaps: []
  } };
}

async function writeCheckpoints(dir, { angles, questions, dossier }) {
  await Promise.all([
    writeJson(dir, "02-dossier.json", dossier), writeJson(dir, "03-angles.json", angles),
    writeJson(dir, "04-questions.json", questions), writeJson(dir, "05-retention.json", [])
  ]);
}

test("CLI cria dois lotes independentes, ingere Markdown e reenvia correção com o mesmo UUID", async t => {
  const node = randomUUID();
  const dirs = path.join(root, "local-factory", "workspaces", node);
  const tmp = await fs.mkdtemp(path.join(tmpdir(), "papiro-factory-"));
  t.after(() => Promise.all([fs.rm(dirs, { recursive: true, force: true }), fs.rm(tmp, { recursive: true, force: true })]));
  const captures = [];
  const remoteOrder = stock({ primary_node_id: node });
  t.mock.method(global, "fetch", async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    assert.equal(url.host, "factory-test.invalid");
    if (url.pathname.endsWith("/get_mrp_production_order")) return Response.json(remoteOrder);
    if (url.pathname.endsWith("/get_mrp_editorial_memory")) {
      return Response.json({ top_rejection_patterns: [], recent_corrections: [], gold_examples: [] });
    }
    assert.ok(url.pathname.endsWith("/factory_stage_batch"));
    captures.push(await request.json());
    return Response.json({ inserted: 0, revised: 1, existing: 9 });
  });
  t.mock.method(process, "loadEnvFile", () => {});
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_URL = "https://factory-test.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "chave-local-ficticia";
  t.after(() => {
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  });
  const run = async (command, args = []) => {
    const script = require.resolve(path.join(root, "factory/scripts", command + ".cjs"));
    const { argv, exitCode } = process;
    const log = t.mock.method(console, "log", () => {});
    const error = t.mock.method(console, "error", () => {});
    const table = t.mock.method(console, "table", () => {});
    try {
      process.argv = [process.execPath, script, "--node", node, ...args];
      process.exitCode = 0;
      delete require.cache[script];
      await require(script);
      return { status: process.exitCode, stdout: log.mock.calls.map(call => call.arguments.join(" ")).join("\n"),
        stderr: error.mock.calls.map(call => call.arguments.join(" ")).join("\n") };
    } finally {
      log.mock.restore();
      error.mock.restore();
      table.mock.restore();
      process.argv = argv;
      process.exitCode = exitCode;
    }
  };
  const ok = async (command, ...args) => {
    const result = await run(command, args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };

  for (const command of ["ingest", "validate", "push"]) assert.match((await run(command)).stderr, /--batch/);
  const orderAuto = await ok("mrp");
  const autoBatch = /--batch ([a-f0-9-]{36})/.exec(orderAuto)?.[1];
  assert.ok(autoBatch);
  const autoDir = path.join(dirs, autoBatch);
  const automatic = JSON.parse(await fs.readFile(path.join(autoDir, "00-order.json"), "utf8"));
  assert.equal(automatic.batch_plan.quantity, 20);
  const plainText = path.join(tmp, "fonte.txt");
  await fs.writeFile(plainText, "Prazos\n======\n\nArt. 7º, inciso II.\n\nE-mail: comprador@example.org\n");
  await ok("ingest", "--batch", autoBatch, "--text", plainText);
  const plainBlock = await fs.readFile(path.join(autoDir, "01-sanitized/block-01.md"), "utf8");
  assert.match(plainBlock, /## Prazos[\s\S]*Art\. 7º, inciso II/);
  assert.doesNotMatch(plainBlock, /example.org/);
  delete process.env.SUPABASE_URL;
  assert.match((await run("push", ["--batch", autoBatch])).stderr, /Configure SUPABASE_URL/);
  process.env.SUPABASE_URL = "https://factory-test.invalid";
  const markdown = path.join(tmp, "fonte.md");
  await fs.writeFile(markdown, "# Requisitos do ato\n\nArt. 4º da Lei nº 12.345.\n\nCPF: 123.456.789-10\nComprador: teste\n");
  for (const batch of ["lote-01", "lote-02"]) {
    const dir = path.join(dirs, batch);
    const scope = ["--batch", batch];
    assert.match(await ok("mrp", ...scope, "--quantity", "10"), new RegExp("factory:ingest.*--batch " + batch));
    await ok("ingest", ...scope, "--md", markdown);
    const block = await fs.readFile(path.join(dir, "01-sanitized/block-01.md"), "utf8");
    assert.match(block, /## Trecho 1[\s\S]*# Requisitos do ato[\s\S]*Art\. 4º da Lei nº 12\.345/);
    assert.doesNotMatch(block, /CPF|Comprador|123\.456/);
    const order = JSON.parse(await fs.readFile(path.join(dir, "00-order.json"), "utf8"));
    await writeCheckpoints(dir, checkpoints(node, batch, order.batch_plan.distribution));
    await ok("validate", ...scope);
    assert.match(await ok("push", ...scope), /Destino Supabase: https:\/\/factory-test.invalid/);
  }
  const [first, second] = captures;
  assert.equal(first.p_dossier.block_slug, second.p_dossier.block_slug);
  assert.notEqual(first.p_dossier.id, second.p_dossier.id);
  assert.deepEqual([first.p_dossier.batch_id, second.p_dossier.batch_id], ["lote-01", "lote-02"]);
  assert.equal(first.p_cards[0].content_payload.banca, "PAPIRAGRAM");

  const dir = path.join(dirs, "lote-01");
  const reportFile = path.join(dir, "06-validation-report.json");
  const before = JSON.parse(await fs.readFile(reportFile, "utf8"));
  const orderFile = path.join(dir, "00-order.json");
  const original = await fs.readFile(orderFile, "utf8");
  await ok("mrp", "--batch", "lote-01");
  assert.equal(await fs.readFile(orderFile, "utf8"), original);
  const questions = JSON.parse(await fs.readFile(path.join(dir, "04-questions.json"), "utf8"));
  questions[0].content_payload.enunciado = "A redação corrigida observa o art. 4º.";
  await writeJson(dir, "04-questions.json", questions);
  assert.match((await run("push", ["--batch", "lote-01"])).stderr, /checkpoints mudaram/);
  await ok("validate", "--batch", "lote-01");
  remoteOrder.factory_matrix_version = 1;
  assert.match((await run("push", ["--batch", "lote-01"])).stderr, /destino ainda usa a ordem anterior/);
  remoteOrder.factory_matrix_version = 2;
  await ok("push", "--batch", "lote-01");
  const after = JSON.parse(await fs.readFile(reportFile, "utf8"));
  assert.equal(captures.length, 3);
  const revised = captures[2];
  const id = first.p_cards[0].id;
  assert.equal(revised.p_dossier.id, first.p_dossier.id);
  assert.equal(revised.p_cards[0].id, id);
  assert.notEqual(after.card_fingerprints[id], before.card_fingerprints[id]);
  assert.deepEqual((await inspect(path.join(dirs, "lote-02"), node, "lote-02")).cards, second.p_cards);
});

test("validador bloqueia contagem, contrato canônico, banca, A–E e distribuição", async t => {
  const dir = await fs.mkdtemp(path.join(tmpdir(), "papiro-factory-validation-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const node = randomUUID();
  const batch = "lote-validacao";
  const order = stock({ primary_node_id: node, batch_id: batch, dossier_id: stableId("dossier-batch", node, batch) });
  order.batch_plan = createPlan(order, 25);
  const valid = checkpoints(node, batch, order.batch_plan.distribution);
  await writeJson(dir, "00-order.json", order);
  const inspectData = async data => {
    await writeCheckpoints(dir, data);
    return (await inspect(dir, node, batch)).report.blocking_errors;
  };
  assert.deepEqual(await inspectData(valid), []);
  for (const [change, message] of [
    [data => data.questions.pop(), /exatamente 25/],
    [data => { data.questions[0].content_payload.banca = "FCC"; }, /banca deve corresponder/],
    [data => { data.questions[0].content_payload.cognitive_tier = "N1"; }, /cognitive_tier deve ser memorizacao para N1/],
    [data => { delete data.questions[0].content_payload.cognitive_tier; }, /cognitive_tier deve ser memorizacao para N1/],
    ...["fgv", "fcc"].map(style => [data => {
      const payload = data.questions.find(card => card.style === style).content_payload;
      payload.alternativas.pop();
      payload.gabarito = "A";
    }, /exatamente 5 alternativas/]),
    [data => { data.questions.filter(card => card.content_payload.formato === "multipla_escolha").forEach(card => { card.content_payload.gabarito = "A"; }); },
      /Gabarito A concentra mais de 40%/],
    [data => {
      data.angles[0].difficulty = data.questions[0].difficulty = 2;
      data.questions[0].content_payload.cognitive_tier = "atencao";
    }, /distribuição por estilo e nível/]
  ]) {
    const data = structuredClone(valid);
    change(data);
    assert.match((await inspectData(data)).join("\n"), message);
  }

  order.gaps.questions = 3;
  order.batch_plan = createPlan(order, 10, true);
  await writeJson(dir, "00-order.json", order);
  const adjusted = checkpoints(node, batch, order.batch_plan.distribution);
  for (const index of [0, 1]) {
    adjusted.angles[index].difficulty = adjusted.questions[index].difficulty = 3;
    adjusted.questions[index].content_payload.cognitive_tier = "caso_concreto";
    const errors = await inspectData(adjusted);
    if (index === 0) assert.deepEqual(errors, []);
    else assert.match(errors.join("\n"), /distribuição por estilo e nível/);
  }
});
