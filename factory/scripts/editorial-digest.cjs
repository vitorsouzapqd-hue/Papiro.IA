"use strict";

const path = require("node:path");
const { parseArgs } = require("node:util");
const { root, uuidPattern, write } = require("./lib/workspace.cjs");
const { client, result } = require("./lib/supabase-admin.cjs");

const REASON_LABELS = Object.freeze({
  enunciado_longo: "Enunciado longo",
  pegadinha_rasa: "Pegadinha rasa",
  distrator_obvio: "Distrator óbvio",
  tom_didatico_ia: "Tom didático de IA",
  ambiguidade_gabarito: "Gabarito ambíguo",
  desatualizado_lei: "Lei desatualizada",
  fora_padrao_banca: "Fora do padrão da banca",
  duplicidade_angulo: "Ângulo repetido",
  comentario_circular: "Comentário circular",
  explicacao_rasa_distrator: "Explicação rasa de distrator",
  macete_fraco: "Macete fraco",
  comentario_longo: "Comentário longo",
  outro: "Outro"
});

const TIER_LEVELS = Object.freeze({
  memorizacao: "N1",
  atencao: "N2",
  caso_concreto: "N3"
});

const DECISION_LABELS = Object.freeze({
  approved: "Aprovado direto",
  edited_approved: "Editado e aprovado",
  rejected: "Reprovado"
});

function parsePositiveInt(raw, flag, fallback, max) {
  if (raw === undefined) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1 || (max && parsed > max)) {
    throw new Error(max ? `${flag} deve ser inteiro entre 1 e ${max}.` : `${flag} deve ser inteiro positivo.`);
  }
  return parsed;
}

function parseDigestArgs(argv = process.argv.slice(2)) {
  const { values } = parseArgs({
    args: argv,
    options: {
      days: { type: "string" },
      limit: { type: "string" },
      node: { type: "string" },
      style: { type: "string" },
      out: { type: "string" }
    }
  });
  const days = parsePositiveInt(values.days, "--days", 30, 3650);
  const limit = parsePositiveInt(values.limit, "--limit", 20, 200);
  let node = null;
  if (values.node !== undefined) {
    if (!uuidPattern.test(values.node)) throw new Error("--node deve ser um UUID válido.");
    node = values.node.toLowerCase();
  }
  const style = values.style ? values.style.trim().toLowerCase() : null;
  const out = values.out ? resolveOutputPath(values.out) : null;
  return { days, limit, node, style, out };
}

function resolveOutputPath(rawPath) {
  const clean = String(rawPath || "").trim();
  if (!clean) throw new Error("--out exige um caminho dentro de local-factory/.");
  const localRoot = path.resolve(root, "local-factory");
  const candidate = path.isAbsolute(clean)
    ? path.resolve(clean)
    : clean.replace(/\\/g, "/").startsWith("local-factory/")
      ? path.resolve(root, clean)
      : path.resolve(localRoot, clean);
  const rel = path.relative(localRoot, candidate);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error("--out deve apontar exclusivamente para dentro de local-factory/.");
  }
  return candidate;
}

function cleanText(value) {
  if (typeof value !== "string") return "";
  return value.trim();
}

function formatCommentaryObject(commentary) {
  if (!commentary || typeof commentary !== "object") return "";
  return [
    cleanText(commentary.verdict),
    cleanText(commentary.legal_anchor),
    cleanText(commentary.trap_alert),
    cleanText(commentary.distractors_note)
  ].filter(Boolean).join("\n\n");
}

function extractPayloadFields(payload) {
  if (!payload || typeof payload !== "object") return null;
  const rawStatement = cleanText(
    payload.enunciado || payload.front || payload.pergunta || payload.texto || payload.title || payload.titulo || ""
  );
  const statementSummary = rawStatement.length > 180 ? rawStatement.slice(0, 177).trimEnd() + "..." : rawStatement;
  const gabarito = cleanText(payload.gabarito);
  const pontoChave = cleanText(payload.ponto_chave || payload.back || "");
  const comentario = cleanText(
    cleanText(payload.comentario) ||
    formatCommentaryObject(payload.commentary) ||
    payload.explicacao ||
    payload.explanation ||
    payload.legenda ||
    payload.subtitle ||
    ""
  );
  return {
    statement_summary: statementSummary || null,
    gabarito: gabarito || null,
    ponto_chave: pontoChave || null,
    comentario: comentario || null
  };
}

function chunkList(items, size = 150) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function fetchByIds(supabase, table, select, ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map();
  const rows = [];
  for (const part of chunkList(unique)) {
    const batch = await result(supabase.from(table).select(select).in("id", part));
    if (Array.isArray(batch)) rows.push(...batch);
  }
  return new Map(rows.map(row => [row.id, row]));
}

async function fetchDecisions(supabase, { days, node, style }, now = new Date()) {
  const sinceIso = new Date(now.getTime() - days * 86400000).toISOString();
  const columns = [
    "id", "card_id", "dossier_id", "node_id", "discipline_id", "style", "cognitive_tier",
    "card_version_token", "card_review_revision", "decision", "reason_category", "reason_note",
    "payload_before", "payload_after", "is_gold_example", "created_at"
  ].join(",");
  const rows = [];
  const pageSize = 1000;
  for (let offset = 0; offset < 5000; offset += pageSize) {
    let query = supabase
      .from("editorial_review_decisions")
      .select(columns)
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (node) query = query.eq("node_id", node);
    if (style) query = query.eq("style", style);
    const page = await result(query);
    if (!Array.isArray(page) || !page.length) break;
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
}

function pct(part, total) {
  if (!total) return "0,0%";
  return ((part * 100) / total).toFixed(1).replace(".", ",") + "%";
}

function buildDigest({ decisions, dossiers = new Map(), nodes = new Map(), cards = new Map(), limit = 20 }) {
  const totals = { total: decisions.length, approved: 0, edited_approved: 0, rejected: 0 };
  const byLot = new Map();
  const rejectionCounts = new Map();
  const corrections = [];
  const goldExamples = [];
  const seenGoldCards = new Set();

  for (const row of decisions) {
    if (Object.hasOwn(totals, row.decision)) totals[row.decision] += 1;

    const dossier = row.dossier_id ? dossiers.get(row.dossier_id) : null;
    const lotKey = row.dossier_id || "sem-lote";
    const lotName = dossier?.batch_id || dossier?.block_slug || (row.dossier_id ? row.dossier_id.slice(0, 8) : "Sem lote");
    const nodeName = nodes.get(row.node_id)?.name || nodes.get(dossier?.primary_node_id)?.name || row.node_id || "Sem assunto";
    if (!byLot.has(lotKey)) {
      byLot.set(lotKey, {
        dossier_id: row.dossier_id,
        lot: lotName,
        topic: nodeName,
        approved: 0,
        edited_approved: 0,
        rejected: 0,
        total: 0,
        last_at: row.created_at
      });
    }
    const lotStats = byLot.get(lotKey);
    lotStats.total += 1;
    if (Object.hasOwn(lotStats, row.decision)) lotStats[row.decision] += 1;

    if (row.decision === "rejected" && row.reason_category) {
      rejectionCounts.set(row.reason_category, (rejectionCounts.get(row.reason_category) || 0) + 1);
    }

    if ((row.decision === "edited_approved" || row.decision === "rejected") && corrections.length < limit) {
      const before = extractPayloadFields(row.payload_before);
      const after = extractPayloadFields(row.payload_after);
      corrections.push({
        id: row.id,
        created_at: row.created_at,
        decision: row.decision,
        style: row.style || "indefinido",
        topic: nodeName,
        lot: lotName,
        reason_category: row.reason_category || null,
        reason_note: cleanText(row.reason_note) || null,
        statement_summary: after?.statement_summary || before?.statement_summary || null,
        before,
        after
      });
    }

    if (row.is_gold_example && row.decision !== "rejected" && !seenGoldCards.has(row.card_id) && goldExamples.length < limit) {
      const card = cards.get(row.card_id);
      if (card && card.status !== "aprovado") continue;
      seenGoldCards.add(row.card_id);
      const sourcePayload = card?.content_payload || row.payload_after || row.payload_before;
      const fields = extractPayloadFields(sourcePayload);
      if (fields) {
        goldExamples.push({
          card_id: row.card_id,
          style: row.style || card?.style || "indefinido",
          level: TIER_LEVELS[row.cognitive_tier] || "N/D",
          topic: nodeName,
          lot: lotName,
          ...fields
        });
      }
    }
  }

  const lots = [...byLot.values()].sort((a, b) => String(b.last_at || "").localeCompare(String(a.last_at || "")));
  const topReasons = [...rejectionCounts.entries()]
    .map(([reason, count]) => ({ reason, label: REASON_LABELS[reason] || reason, count }))
    .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason));

  return { totals, lots, topReasons, corrections, goldExamples };
}

function sanitizeBlock(value) {
  return String(value || "").replace(/\r\n/g, "\n").trim();
}

function formatDateBr(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function renderDigestMarkdown(digest, filters = {}, now = new Date()) {
  const lines = [];
  const scopeParts = [`Janela: últimos ${filters.days || 30} dias`];
  if (filters.node) scopeParts.push(`Assunto: \`${filters.node}\``);
  if (filters.style) scopeParts.push(`Estilo: \`${filters.style}\``);
  scopeParts.push(`Limite de exemplos: ${filters.limit || 20}`);

  lines.push("# Digest Editorial da Fábrica v2");
  lines.push("");
  lines.push(`Gerado em ${formatDateBr(now.toISOString())} (${scopeParts.join(" | ")}).`);
  lines.push("");

  const { totals, lots, topReasons, corrections, goldExamples } = digest;
  lines.push("## 1. Taxa de aprovação direta por lote");
  lines.push("");
  lines.push(
    `Total de decisões: **${totals.total}** ` +
    `(Aprovado direto: **${totals.approved}** [${pct(totals.approved, totals.total)}], ` +
    `Editado e aprovado: **${totals.edited_approved}** [${pct(totals.edited_approved, totals.total)}], ` +
    `Reprovado: **${totals.rejected}** [${pct(totals.rejected, totals.total)}]).`
  );
  lines.push("");

  if (!lots.length) {
    lines.push("Nenhuma decisão editorial encontrada no recorte.");
    lines.push("");
  } else {
    lines.push("| Assunto | Lote | Total | Aprovado direto | Editado | Reprovado | Taxa direta |");
    lines.push("| --- | --- | ---: | ---: | ---: | ---: | ---: |");
    for (const lot of lots) {
      lines.push(
        `| ${lot.topic} | \`${lot.lot}\` | ${lot.total} | ${lot.approved} | ${lot.edited_approved} | ${lot.rejected} | ${pct(lot.approved, lot.total)} |`
      );
    }
    lines.push("");
  }

  lines.push("### Motivos de reprovação mais frequentes");
  lines.push("");
  if (!topReasons.length) {
    lines.push("Nenhuma reprovação registrada no recorte.");
  } else {
    for (const item of topReasons) {
      lines.push(`• **${item.label}** (\`${item.reason}\`): ${item.count} (${pct(item.count, totals.rejected)})`);
    }
  }
  lines.push("");

  lines.push("## 2. Correções e reprovações recentes");
  lines.push("");
  if (!corrections.length) {
    lines.push("Nenhuma correção ou reprovação recente no recorte.");
    lines.push("");
  } else {
    corrections.forEach((item, idx) => {
      const reasonText = item.reason_category
        ? `${REASON_LABELS[item.reason_category] || item.reason_category} (\`${item.reason_category}\`)`
        : "Sem categoria";
      lines.push(`### ${idx + 1}. ${DECISION_LABELS[item.decision] || item.decision} (${item.style}, ${item.topic}, lote \`${item.lot}\`)`);
      lines.push("");
      lines.push(`• **Data:** ${formatDateBr(item.created_at)} | **Motivo:** ${reasonText}`);
      if (item.reason_note) lines.push(`• **Nota do revisor:** ${sanitizeBlock(item.reason_note)}`);
      if (item.statement_summary) lines.push(`• **Resumo do enunciado:** ${sanitizeBlock(item.statement_summary)}`);
      if (item.before) {
        lines.push("• **Antes:**");
        if (item.before.gabarito) lines.push(`  Gabarito: \`${item.before.gabarito}\``);
        if (item.before.comentario) lines.push(`  Comentário:\n\n${sanitizeBlock(item.before.comentario)}`);
        if (item.before.ponto_chave) lines.push(`  Ponto-chave: ${sanitizeBlock(item.before.ponto_chave)}`);
      }
      if (item.after) {
        lines.push("• **Depois:**");
        if (item.after.gabarito) lines.push(`  Gabarito: \`${item.after.gabarito}\``);
        if (item.after.comentario) lines.push(`  Comentário:\n\n${sanitizeBlock(item.after.comentario)}`);
        if (item.after.ponto_chave) lines.push(`  Ponto-chave: ${sanitizeBlock(item.after.ponto_chave)}`);
      }
      lines.push("");
    });
  }

  lines.push("## 3. Exemplos Padrão ouro");
  lines.push("");
  if (!goldExamples.length) {
    lines.push("Nenhum exemplo Padrão ouro publicado no recorte.");
    lines.push("");
  } else {
    goldExamples.forEach((item, idx) => {
      lines.push(`### ${idx + 1}. ${item.style} ${item.level} (${item.topic}, lote \`${item.lot}\`)`);
      lines.push("");
      if (item.gabarito) lines.push(`• **Gabarito:** \`${item.gabarito}\``);
      if (item.statement_summary) lines.push(`• **Resumo do enunciado:** ${sanitizeBlock(item.statement_summary)}`);
      if (item.comentario) lines.push(`• **Comentário completo:**\n\n${sanitizeBlock(item.comentario)}`);
      if (item.ponto_chave) lines.push(`• **Ponto-chave:** ${sanitizeBlock(item.ponto_chave)}`);
      lines.push("");
    });
  }

  return lines.join("\n");
}

async function runDigest(argv = process.argv.slice(2)) {
  const filters = parseDigestArgs(argv);
  const supabase = client();
  const decisions = await fetchDecisions(supabase, filters);
  const goldCardIds = decisions.filter(d => d.is_gold_example && d.decision !== "rejected").map(d => d.card_id);
  const [dossiers, nodes, cards] = await Promise.all([
    fetchByIds(supabase, "editorial_dossiers", "id,batch_id,block_slug,primary_node_id", decisions.map(d => d.dossier_id)),
    fetchByIds(supabase, "taxonomy_nodes", "id,name", decisions.flatMap(d => [d.node_id, d.discipline_id])),
    fetchByIds(supabase, "feed_cards", "id,status,style,content_payload", goldCardIds)
  ]);
  const digest = buildDigest({ decisions, dossiers, nodes, cards, limit: filters.limit });
  const markdown = renderDigestMarkdown(digest, filters);
  if (filters.out) {
    await write(filters.out, markdown + "\n");
    console.log("Digest gravado em " + path.relative(root, filters.out).replace(/\\/g, "/") + ".");
    return;
  }
  console.log(markdown);
}

if (require.main === module) {
  runDigest().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  REASON_LABELS,
  parseDigestArgs,
  resolveOutputPath,
  extractPayloadFields,
  buildDigest,
  renderDigestMarkdown,
  runDigest
};
