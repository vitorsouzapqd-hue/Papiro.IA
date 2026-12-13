"use strict";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://nihjxbanrzihdkffnluu.supabase.co";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_yPoWtRSbNX570lNXwO9MMw_e0ojJRxg";
const SHORT8_RE = /^[0-9a-f]{8}$/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapLines(text, maxChars = 48, maxLines = 4) {
  const words = String(text || "").replace(/\*\*/g, "").replace(/`/g, "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (!words.length) return ["Resolva esta questão agora e veja o gabarito comentado."];
  const lines = [];
  let current = "";
  for (const w of words) {
    const candidate = current ? current + " " + w : w;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/[.,;:!?]?$/, "") + "...";
  }
  return lines;
}

async function fetchJson(path) {
  const url = new URL(path, SUPABASE_URL);
  const res = await fetch(url.toString(), {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Accept: "application/json"
    }
  });
  if (!res.ok) return null;
  return res.json().catch(() => null);
}

module.exports = async function handler(req, res) {
  const query = req.query || {};
  const rawId = String(query.id || query.card || "").trim();
  const hit = query.hit === "a" || query.hit === "1" ? "a" : (query.hit === "e" || query.hit === "0" ? "e" : "n");

  let disciplineName = "Concursos Públicos";
  let excerpt = "Você consegue acertar esta questão de prova? Responda e confira o comentário na lei.";

  try {
    const rpcRes = await fetch(new URL("/rest/v1/rpc/get_published_challenge_card", SUPABASE_URL).toString(), {
      method: "POST",
      headers: { apikey: SUPABASE_ANON_KEY, Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        p_card_id: UUID_RE.test(rawId) ? rawId : null,
        p_short_id: SHORT8_RE.test(rawId) ? rawId.toLowerCase() : null,
        p_ticket: UUID_RE.test(String(query.ticket || "")) ? String(query.ticket) : null
      })
    }).catch(() => null);
    let card = null;
    if (rpcRes && rpcRes.ok) {
      card = await rpcRes.json().catch(() => null);
    } else if (!rpcRes || rpcRes.status === 404) {
      let cards = null;
      if (UUID_RE.test(rawId)) {
        cards = await fetchJson(`/rest/v1/feed_cards?id=eq.${encodeURIComponent(rawId)}&status=eq.aprovado&select=id,discipline_id,content_payload&limit=1`);
      } else if (SHORT8_RE.test(rawId)) {
        const pfx = rawId.toLowerCase();
        cards = await fetchJson(`/rest/v1/feed_cards?id=gte.${pfx}-0000-0000-0000-000000000000&id=lte.${pfx}-ffff-ffff-ffff-ffffffffffff&status=eq.aprovado&select=id,discipline_id,content_payload&limit=1`);
      }
      card = Array.isArray(cards) ? cards[0] : null;
    }
    if (card) {
      const p = card.content_payload || {};
      const text = String(p.enunciado || p.titulo || p.title || p.texto || p.pergunta || "").trim();
      if (text) excerpt = text;
      if (card.discipline_name) {
        disciplineName = card.discipline_name;
      } else if (card.discipline_id) {
        const nodes = await fetchJson(`/rest/v1/taxonomy_nodes?id=eq.${encodeURIComponent(card.discipline_id)}&select=name&limit=1`);
        if (Array.isArray(nodes) && nodes[0]?.name) disciplineName = nodes[0].name;
      }
    }
  } catch (_) {}

  const hex = v => String.fromCharCode(35) + v;
  const lines = wrapLines(excerpt, 50, 4);
  const hitBadgeText = hit === "a"
    ? "Seu amigo acertou · Duvida superar?"
    : hit === "e"
      ? "Pegadinha de prova · Você escapa?"
      : "Desafio aberto · Teste sua memória";
  const hitBg = hit === "a" ? hex("123524") : hit === "e" ? hex("3B1921") : hex("16263F");
  const hitFg = hit === "a" ? hex("4ADE80") : hit === "e" ? hex("FB7185") : hex("60A5FA");

  const linesSvg = lines.map((line, i) =>
    `<text x="116" y="${290 + i * 44}" fill="${hex("E5E7EB")}" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="30" font-weight="500">${escapeXml(line)}</text>`
  ).join("");

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${hex("070B14")}"/>
      <stop offset="100%" stop-color="${hex("11192B")}"/>
    </linearGradient>
    <radialGradient id="glow" cx="80%" cy="18%" r="55%">
      <stop offset="0%" stop-color="${hex("3182F6")}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="${hex("3182F6")}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect x="64" y="54" width="1072" height="522" rx="28" fill="${hex("131B2E")}" stroke="${hex("24314D")}" stroke-width="2"/>
  <rect x="116" y="102" width="${Math.min(540, Math.max(210, disciplineName.length * 14 + 44))}" height="42" rx="21" fill="${hex("1E293B")}" stroke="${hex("334155")}" stroke-width="1.5"/>
  <text x="138" y="129" fill="${hex("93C5FD")}" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="18" font-weight="800">${escapeXml(disciplineName.toUpperCase())}</text>
  <rect x="708" y="102" width="376" height="42" rx="21" fill="${hitBg}"/>
  <text x="896" y="129" text-anchor="middle" fill="${hitFg}" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="17" font-weight="800">${escapeXml(hitBadgeText)}</text>
  <text x="116" y="216" fill="${hex("FFFFFF")}" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="40" font-weight="800">${escapeXml("Desafio de " + disciplineName)}</text>
  ${linesSvg}
  <line x1="116" y1="490" x2="1084" y2="490" stroke="${hex("24314D")}" stroke-width="1.5"/>
  <text x="116" y="534" fill="${hex("FFFFFF")}" font-family="Georgia, serif" font-style="italic" font-size="34" font-weight="700">Papiragram</text>
  <text x="1084" y="531" text-anchor="end" fill="${hex("94A3B8")}" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="20" font-weight="700">Responda agora e veja o comentário na lei</text>
</svg>`;

  res.statusCode = 200;
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400");
  res.end(svg);
};
