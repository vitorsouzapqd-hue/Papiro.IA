const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const {
  REASON_LABELS,
  parseDigestArgs,
  resolveOutputPath,
  buildDigest,
  renderDigestMarkdown
} = require("../factory/scripts/editorial-digest.cjs");

test("editorial-digest valida filtros e restringe --out a local-factory/", () => {
  const parsed = parseDigestArgs(["--days", "90", "--limit", "10", "--style", "FGV", "--out", "digest.md"]);
  assert.equal(parsed.days, 90);
  assert.equal(parsed.limit, 10);
  assert.equal(parsed.style, "fgv");
  assert.ok(parsed.out.endsWith(path.join("local-factory", "digest.md")));

  const relLocal = resolveOutputPath("local-factory/sub/relatorio.md");
  assert.ok(relLocal.endsWith(path.join("local-factory", "sub", "relatorio.md")));

  assert.throws(() => resolveOutputPath("../fora.md"), /local-factory/);
  assert.throws(() => parseDigestArgs(["--days", "0"]), /--days/);
  assert.throws(() => parseDigestArgs(["--node", "invalido"]), /--node/);
});

test("editorial-digest agrega taxas por lote, motivos, correções completas e padrão ouro sem travessões", () => {
  const dossierId = "11111111-1111-4111-8111-111111111111";
  const nodeId = "22222222-2222-4222-8222-222222222222";
  const goldCardId = "33333333-3333-4333-8333-333333333333";
  const unpublishedGoldId = "44444444-4444-4444-8444-444444444444";

  const longBefore = "Item errado, pois a regra geral não se aplica neste caso. " + "a".repeat(420);
  const longAfter = "A competência é indelegável, pois a lei reserva o ato exclusivo ao titular. " + "b".repeat(460);
  const longGold = "Comentário ouro completo sem qualquer corte de caracteres. " + "c".repeat(480);

  const decisions = [
    {
      id: "d1", card_id: goldCardId, dossier_id: dossierId, node_id: nodeId, style: "fgv",
      cognitive_tier: "caso_concreto", decision: "approved", reason_category: null, reason_note: null,
      payload_before: null, payload_after: null, is_gold_example: true, created_at: "2026-12-14T12:00:00Z"
    },
    {
      id: "d2", card_id: "c2", dossier_id: dossierId, node_id: nodeId, style: "fgv",
      cognitive_tier: "atencao", decision: "edited_approved", reason_category: null,
      reason_note: "Removida abertura circular e ajustado o macete.",
      payload_before: {
        enunciado: "Caso concreto sobre delegação de competência.",
        gabarito: "C",
        comentario: longBefore,
        ponto_chave: "Macete genérico anterior."
      },
      payload_after: {
        enunciado: "Caso concreto sobre delegação de competência.",
        gabarito: "C",
        comentario: longAfter,
        ponto_chave: "Edição de ato normativo e decisão de recurso não admitem delegação."
      },
      is_gold_example: false, created_at: "2026-12-14T11:00:00Z"
    },
    {
      id: "d3", card_id: unpublishedGoldId, dossier_id: dossierId, node_id: nodeId, style: "cebraspe",
      cognitive_tier: "memorizacao", decision: "approved", reason_category: null, reason_note: null,
      payload_before: null, payload_after: null, is_gold_example: true, created_at: "2026-12-14T10:30:00Z"
    },
    {
      id: "d4", card_id: "c4", dossier_id: dossierId, node_id: nodeId, style: "cebraspe",
      cognitive_tier: "memorizacao", decision: "rejected", reason_category: "comentario_circular",
      reason_note: "Abriu repetindo a assertiva.",
      payload_before: {
        enunciado: "Assertiva sobre avocação.",
        gabarito: "E",
        comentario: "Item errado porque a avocação não é permanente.",
        ponto_chave: "Avocação é temporária."
      },
      payload_after: null, is_gold_example: false, created_at: "2026-12-14T10:00:00Z"
    }
  ];

  const dossiers = new Map([[dossierId, { id: dossierId, batch_id: "lote-atos-01", block_slug: "atos", primary_node_id: nodeId }]]);
  const nodes = new Map([[nodeId, { id: nodeId, name: "Atos Administrativos" }]]);
  const cards = new Map([
    [goldCardId, {
      id: goldCardId, status: "aprovado", style: "fgv",
      content_payload: {
        enunciado: "Enunciado ouro de exemplo.",
        gabarito: "B",
        comentario: longGold,
        ponto_chave: "Ato vinculado não admite revogação por conveniência."
      }
    }],
    [unpublishedGoldId, { id: unpublishedGoldId, status: "gerado_ia", style: "cebraspe", content_payload: { enunciado: "Rascunho" } }]
  ]);

  const digest = buildDigest({ decisions, dossiers, nodes, cards, limit: 20 });
  assert.deepEqual(digest.totals, { total: 4, approved: 2, edited_approved: 1, rejected: 1 });
  assert.equal(digest.lots.length, 1);
  assert.equal(digest.lots[0].lot, "lote-atos-01");
  assert.deepEqual(digest.topReasons, [{ reason: "comentario_circular", label: REASON_LABELS.comentario_circular, count: 1 }]);
  assert.equal(digest.corrections.length, 2);
  assert.equal(digest.corrections[0].before.comentario, longBefore);
  assert.equal(digest.corrections[0].after.comentario, longAfter);
  assert.equal(digest.goldExamples.length, 1);
  assert.equal(digest.goldExamples[0].comentario, longGold);

  const md = renderDigestMarkdown(digest, { days: 30, limit: 20 }, new Date("2026-12-14T15:00:00Z"));
  assert.match(md, /\| Atos Administrativos \| `lote-atos-01` \| 4 \| 2 \| 1 \| 1 \| 50,0% \|/);
  assert.match(md, /Comentário circular/);
  assert.match(md, /Removida abertura circular e ajustado o macete\./);
  assert.ok(md.includes(longBefore));
  assert.ok(md.includes(longAfter));
  assert.ok(md.includes(longGold));
  assert.equal(md.includes("—"), false);
});
