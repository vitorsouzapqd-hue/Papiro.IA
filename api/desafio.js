"use strict";

const { BRAND_NAME, BRAND_SIGNATURE } = require("../core/brand.js");

const SUPABASE_URL = process.env.SUPABASE_URL || "https://nihjxbanrzihdkffnluu.supabase.co";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_yPoWtRSbNX570lNXwO9MMw_e0ojJRxg";
const CARD_COLUMNS = "id,card_type,discipline_id,node_id:primary_node_id,content_payload";
const PREVIEW_IMAGE = "/assets/brand/papiragram-social.png";
const PRODUCTION_HOST = "papiragram.vercel.app";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FULL_SLUG_RE = /(?:^|-)([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:-(a|e))?$/i;
const SHORT_SLUG_RE = /(?:^|-)([0-9a-f]{8})(?:-(a|e))?$/i;
const CRAWLER_RE = /whatsapp|^instagram|facebookexternalhit|facebot|meta-external(agent|fetcher)|telegrambot|twitterbot|linkedinbot|slackbot|discordbot|bingbot|googlebot/i;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function fetchJson(table, query) {
  const url = new URL("/rest/v1/" + table, SUPABASE_URL);
  url.search = new URLSearchParams(query);
  const res = await fetch(url.toString(), {
    signal: AbortSignal.timeout(2500),
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Accept: "application/json"
    }
  });
  if (!res.ok) return null;
  return res.json().catch(() => null);
}

function parseSlugOrQuery(req) {
  const url = new URL(req.url || "/", "https://" + PRODUCTION_HOST);
  const query = name => req.query?.[name] ?? url.searchParams.get(name);
  const rawSlug = String(query("slug") || url.pathname.match(/^\/desafio\/([^/]+)\/?$/i)?.[1] || "").trim();
  const rawCard = String(query("card") || url.pathname.match(/^\/d\/([^/]+)\/?$/i)?.[1] || "").trim();

  let fullUuid = UUID_RE.test(rawCard) ? rawCard.toLowerCase() : "";
  const fullMatch = rawSlug.match(FULL_SLUG_RE);
  const match = fullMatch || rawSlug.match(SHORT_SLUG_RE);
  if (fullMatch) fullUuid = fullMatch[1].toLowerCase();
  const shortId8 = (fullUuid || match?.[1] || "").slice(0, 8).toLowerCase();
  const disciplineSlug = match ? rawSlug.slice(0, match.index) : "";
  const hitParam = query("sender_hit");
  let senderHit = hitParam === "1" || hitParam === "0" ? hitParam : null;
  if (match?.[2]) {
    senderHit = match[2].toLowerCase() === "a" ? "1" : "0";
  }
  const ticket = String(query("ticket") || "");
  return { rawSlug, fullUuid, shortId8, disciplineSlug, senderHit, ticket: UUID_RE.test(ticket) ? ticket : null };
}

async function fetchRpc(name, body) {
  const url = new URL("/rest/v1/rpc/" + name, SUPABASE_URL);
  const res = await fetch(url.toString(), {
    method: "POST",
    signal: AbortSignal.timeout(2500),
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Accept: "application/json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
  if (res.status === 404) return { missing: true, data: null };
  if (!res.ok) return { missing: false, data: null };
  return { missing: false, data: await res.json().catch(() => null) };
}

async function resolveCard({ fullUuid, shortId8, ticket }) {
  if (!shortId8) return null;
  const rpcRes = await fetchRpc("get_published_challenge_card", {
    p_card_id: fullUuid || null,
    p_short_id: fullUuid ? null : shortId8,
    p_ticket: ticket || null
  }).catch(() => ({ missing: false, data: null }));
  if (!rpcRes.missing) return rpcRes.data || null;

  const query = new URLSearchParams({ select: CARD_COLUMNS, status: "eq.aprovado" });
  if (fullUuid) {
    query.set("id", "eq." + fullUuid);
    query.set("limit", "1");
  } else {
    query.append("id", "gte." + shortId8 + "-0000-0000-0000-000000000000");
    query.append("id", "lte." + shortId8 + "-ffff-ffff-ffff-ffffffffffff");
    query.set("limit", "2");
  }
  const cards = await fetchJson("feed_cards", query);
  return Array.isArray(cards) && cards.length === 1 ? cards[0] : null;
}

async function resolveDisciplineName(card, disciplineSlug) {
  if (card?.discipline_name) return card.discipline_name;
  if (card?.discipline_id) {
    try {
      const nodes = await fetchJson("taxonomy_nodes", {
        id: "eq." + card.discipline_id, is_active: "eq.true", select: "name", limit: "1"
      });
      if (nodes?.[0]?.name) return nodes[0].name;
    } catch (_) {}
  }
  const words = disciplineSlug.toLowerCase().match(/[a-z0-9]+/g) || [];
  const prepositions = ["a", "da", "das", "de", "do", "dos", "e", "em"];
  return words.map((word, index) => index > 0 && prepositions.includes(word)
    ? word : word[0].toUpperCase() + word.slice(1)).join(" ") || "Desafio";
}

function buildDescription(card) {
  const p = card?.content_payload || {};
  const raw = ([p.enunciado, p.pergunta, p.frente, p.front, p.question, p.prompt, p.titulo, p.title, p.texto]
    .find(value => typeof value === "string" && value.trim()) || "")
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const characters = Array.from(raw);
  let excerpt = raw;
  if (characters.length > 125) {
    const prefix = characters.slice(0, 122).join("");
    const lastSpace = prefix.lastIndexOf(" ");
    const end = characters[122] !== " " && lastSpace > 0 ? prefix.slice(0, lastSpace) : prefix;
    excerpt = end.trimEnd() + "...";
  }
  const cta = "Responda agora e veja o comentário na lei.";
  return excerpt ? `"${excerpt}" · ${cta}` : cta;
}

module.exports = async function handler(req, res) {
  const { rawSlug, fullUuid, shortId8, disciplineSlug, senderHit, ticket } = parseSlugOrQuery(req);
  const ua = String(req.headers?.["user-agent"] || "");
  const isCrawler = CRAWLER_RE.test(ua);
  res.setHeader("Vary", "User-Agent");

  let card = null;
  try {
    if (isCrawler || !fullUuid) card = await resolveCard({ fullUuid, shortId8, ticket });
  } catch (_) {}

  const resolvedUuid = card?.id || fullUuid || "";

  const targetParams = new URLSearchParams();
  if (resolvedUuid) targetParams.set("card", resolvedUuid);
  targetParams.set("desafio", "1");
  if (senderHit !== null) targetParams.set("sender_hit", senderHit);
  if (ticket) targetParams.set("ticket", ticket);
  const redirectLocation = "/reels.html?" + targetParams.toString();

  if (!isCrawler) {
    res.statusCode = 302;
    res.setHeader("Location", redirectLocation);
    res.setHeader("Cache-Control", "no-store");
    res.end();
    return;
  }

  const disciplineName = await resolveDisciplineName(card, disciplineSlug);
  const title = card?.challenge_archived
    ? `${disciplineName} · Desafio encerrado | Papiragram`
    : `${disciplineName} · Você acerta essa questão? | Papiragram`;
  const description = card?.challenge_archived
    ? "Este desafio foi arquivado pela curadoria. Acesse o Papiragram para resolver novas questões da matéria."
    : buildDescription(card);
  const proto = String(req.headers?.["x-forwarded-proto"] || "https").split(",")[0].trim();
  const host = String(req.headers?.["x-forwarded-host"] || req.headers?.host || PRODUCTION_HOST).split(",")[0].trim();
  const baseOrigin = `${proto}://${host}`;
  const ogImage = baseOrigin + PREVIEW_IMAGE;
  const ogUrl = rawSlug
    ? `${baseOrigin}/desafio/${encodeURIComponent(rawSlug)}`
    : `${baseOrigin}${resolvedUuid ? "/d/" + encodeURIComponent(resolvedUuid) : "/reels.html"}${senderHit !== null ? "?sender_hit=" + senderHit : ""}`;

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${escapeHtml(BRAND_NAME)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="${escapeHtml(ogImage)}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escapeHtml(BRAND_SIGNATURE)}">
  <meta property="og:url" content="${escapeHtml(ogUrl)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(ogImage)}">
</head>
<body>
  <p><a href="${escapeHtml(redirectLocation)}">Abrir desafio no Papiragram</a></p>
</body>
</html>`;

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", card ? "public, max-age=120" : "no-store");
  res.end(html);
};
