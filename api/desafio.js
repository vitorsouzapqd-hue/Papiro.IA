"use strict";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://nihjxbanrzihdkffnluu.supabase.co";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_yPoWtRSbNX570lNXwO9MMw_e0ojJRxg";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_RE = /^(?:.+?-)?([0-9a-f]{8})(?:-(a|e))?$/i;
const CRAWLER_RE = /whatsapp|instagram|facebookexternalhit|facebot|telegrambot|twitterbot|linkedinbot|slackbot|discordbot|bingbot|googlebot/i;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function fetchJson(path) {
  const url = new URL(path, SUPABASE_URL);
  const res = await fetch(url.toString(), {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + SUPABASE_ANON_KEY,
      Accept: "application/json"
    }
  });
  if (!res.ok) return null;
  return res.json().catch(() => null);
}

function parseSlugOrQuery(req) {
  const query = req.query || {};
  const urlStr = String(req.url || "");
  const desafioMatch = urlStr.match(/\/desafio\/([^/?#]+)/i);
  const legacyMatch = urlStr.match(/\/d\/([^/?#]+)/i);
  const rawSlug = String(query.slug || (desafioMatch ? decodeURIComponent(desafioMatch[1]) : "")).trim();
  const rawCard = String(query.card || (legacyMatch ? decodeURIComponent(legacyMatch[1]) : "")).trim();

  let fullUuid = UUID_RE.test(rawCard) ? rawCard.toLowerCase() : "";
  let shortId8 = fullUuid ? fullUuid.slice(0, 8) : "";
  let senderHit = query.sender_hit === "1" ? "1" : (query.sender_hit === "0" ? "0" : null);

  if (rawSlug) {
    const m = rawSlug.match(SLUG_RE);
    if (m) {
      shortId8 = m[1].toLowerCase();
      if (m[2]) senderHit = m[2].toLowerCase() === "a" ? "1" : "0";
    } else if (UUID_RE.test(rawSlug)) {
      fullUuid = rawSlug.toLowerCase();
      shortId8 = fullUuid.slice(0, 8);
    }
  }
  return { rawSlug, fullUuid, shortId8, senderHit };
}

async function resolveCard({ fullUuid, shortId8 }) {
  if (fullUuid) {
    const cards = await fetchJson(`/rest/v1/feed_cards?id=eq.${encodeURIComponent(fullUuid)}&status=eq.aprovado&select=id,card_type,discipline_id,primary_node_id,content_payload&limit=1`);
    return Array.isArray(cards) ? (cards[0] || null) : null;
  }
  if (shortId8) {
    const pfx = shortId8.toLowerCase();
    const cards = await fetchJson(`/rest/v1/feed_cards?id=gte.${pfx}-0000-0000-0000-000000000000&id=lte.${pfx}-ffff-ffff-ffff-ffffffffffff&status=eq.aprovado&select=id,card_type,discipline_id,primary_node_id,content_payload&limit=1`);
    return Array.isArray(cards) ? (cards[0] || null) : null;
  }
  return null;
}

function buildDescription(card) {
  const p = card?.content_payload || {};
  const raw = String(p.enunciado || p.titulo || p.title || p.texto || p.pergunta || "")
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const excerpt = raw.length > 130 ? raw.slice(0, 127).trimEnd() + "..." : raw;
  const cta = "Responda agora e veja o comentário fundamentado na lei.";
  return excerpt ? excerpt + " " + cta : cta;
}

module.exports = async function handler(req, res) {
  const { rawSlug, fullUuid, shortId8, senderHit } = parseSlugOrQuery(req);
  const ua = String(req.headers?.["user-agent"] || "");
  const isCrawler = CRAWLER_RE.test(ua);

  let card = null;
  try {
    card = await resolveCard({ fullUuid, shortId8 });
  } catch (_) {}

  const resolvedUuid = card?.id || fullUuid || "";
  const resolvedShort8 = resolvedUuid ? resolvedUuid.slice(0, 8) : shortId8;

  const targetParams = new URLSearchParams();
  if (resolvedUuid) targetParams.set("card", resolvedUuid);
  targetParams.set("desafio", "1");
  if (senderHit !== null) targetParams.set("sender_hit", senderHit);
  const redirectLocation = "/reels.html?" + targetParams.toString();

  if (!isCrawler) {
    res.statusCode = 302;
    res.setHeader("Location", redirectLocation);
    res.setHeader("Cache-Control", "no-store");
    res.end();
    return;
  }

  let discName = "";
  if (card?.discipline_id) {
    try {
      const nodes = await fetchJson(`/rest/v1/taxonomy_nodes?id=eq.${encodeURIComponent(card.discipline_id)}&select=name&limit=1`);
      if (Array.isArray(nodes) && nodes[0]?.name) discName = nodes[0].name;
    } catch (_) {}
  }

  const title = discName
    ? `${discName} · Você acerta essa questão? | Papiragram`
    : "Desafio · Você acerta essa questão? | Papiragram";
  const description = buildDescription(card);
  const proto = String(req.headers?.["x-forwarded-proto"] || "https").split(",")[0].trim();
  const host = String(req.headers?.["x-forwarded-host"] || req.headers?.host || "papiroia.vercel.app").split(",")[0].trim();
  const baseOrigin = `${proto}://${host}`;
  const hitCode = senderHit === "1" ? "a" : (senderHit === "0" ? "e" : "n");
  const ogImage = `${baseOrigin}/api/og-desafio?id=${encodeURIComponent(resolvedShort8 || "")}&hit=${hitCode}`;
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
  <meta property="og:site_name" content="Papiragram · Papiro IA">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="${escapeHtml(ogImage)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:url" content="${escapeHtml(ogUrl)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(ogImage)}">
  <meta http-equiv="refresh" content="0; url=${escapeHtml(redirectLocation)}">
</head>
<body>
  <p><a href="${escapeHtml(redirectLocation)}">Abrir desafio no Papiragram</a></p>
</body>
</html>`;

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=120");
  res.end(html);
};
