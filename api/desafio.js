"use strict";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://nihjxbanrzihdkffnluu.supabase.co";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_yPoWtRSbNX570lNXwO9MMw_e0ojJRxg";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CRAWLER_RE = /whatsapp|telegrambot|twitterbot|facebookexternalhit|linkedinbot|slackbot|discordbot|bingbot|googlebot/i;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeCardId(raw) {
  const clean = String(raw || "").trim();
  return UUID_RE.test(clean) ? clean : "";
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

function buildDescription(card, senderHit) {
  const p = card?.content_payload || {};
  const raw = String(p.enunciado || p.titulo || p.texto || p.pergunta || "").replace(/\*\*/g, "").replace(/`/g, "").trim();
  const excerpt = raw.length > 140 ? raw.slice(0, 137).trimEnd() + "..." : raw;
  const hook = senderHit === "1"
    ? "Quem enviou acertou esta. E você?"
    : senderHit === "0"
      ? "Quem enviou caiu nessa pegadinha. Você escapa?"
      : "Resolva esta questão agora no Papiragram!";
  return excerpt ? excerpt + " — " + hook : hook;
}

module.exports = async function handler(req, res) {
  const query = req.query || {};
  const pathMatch = String(req.url || "").match(/\/d\/([^/?#]+)/i);
  const cardId = sanitizeCardId(query.card || (pathMatch ? decodeURIComponent(pathMatch[1]) : ""));
  const senderHit = query.sender_hit === "1" ? "1" : query.sender_hit === "0" ? "0" : null;
  const ua = String(req.headers?.["user-agent"] || "");
  const isCrawler = CRAWLER_RE.test(ua);

  const targetParams = new URLSearchParams();
  if (cardId) targetParams.set("card", cardId);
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

  let title = "Desafio do Dia · Papiragram";
  let description = buildDescription(null, senderHit);
  const proto = String(req.headers?.["x-forwarded-proto"] || "https").split(",")[0].trim();
  const host = String(req.headers?.["x-forwarded-host"] || req.headers?.host || "papiroia.vercel.app").split(",")[0].trim();
  const baseOrigin = `${proto}://${host}`;
  const ogImage = `${baseOrigin}/assets/brand/papiro-icon-512.png`;
  const ogUrl = `${baseOrigin}${cardId ? "/d/" + encodeURIComponent(cardId) : "/reels.html"}${senderHit !== null ? "?sender_hit=" + senderHit : ""}`;

  if (cardId) {
    try {
      const cards = await fetchJson(`/rest/v1/feed_cards?id=eq.${encodeURIComponent(cardId)}&status=eq.aprovado&select=id,card_type,discipline_id,primary_node_id,content_payload&limit=1`);
      const card = Array.isArray(cards) ? cards[0] : null;
      if (card) {
        if (card.discipline_id) {
          const nodes = await fetchJson(`/rest/v1/taxonomy_nodes?id=eq.${encodeURIComponent(card.discipline_id)}&select=name&limit=1`);
          const discName = Array.isArray(nodes) && nodes[0]?.name ? nodes[0].name : null;
          if (discName) title = `Desafio de ${discName} · Papiragram`;
        }
        description = buildDescription(card, senderHit);
      }
    } catch (_) {}
  }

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
