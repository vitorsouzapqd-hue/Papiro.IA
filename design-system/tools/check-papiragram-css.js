#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(process.argv[2] || ".");

const HTML_FILES = [
  "reels.html",
  "progresso.html",
  "loja.html",
  "ligas.html",
  "studio.html"
];

const CSS_FILES = [
  "styles/papiragram.css",
  "styles/papiragram-shell.css",
  "styles/papiragram-analytics.css",
  "styles/papiragram-studio.css",
  "design-system/papiragram-onboarding.css",
  "design-system/papiragram-community.css"
];

const GUARDED_CSS_FILES = [...CSS_FILES, "styles/pwa-viewport.css"];

const CLASS_TOKEN_RE = /\b(?:pg|ig)-[a-z0-9_-]+\b/g;

function readIfExists(relPath) {
  const full = path.join(ROOT, relPath);
  return fs.existsSync(full) ? fs.readFileSync(full, "utf8") : "";
}

function collectDefinedCssClasses() {
  const defined = new Set();
  for (const rel of CSS_FILES) {
    const css = readIfExists(rel);
    // Remove comentarios CSS antes de extrair seletores
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of clean.matchAll(/\.((?:pg|ig)-[a-z0-9_-]+)/g)) {
      defined.add(m[1]);
    }
  }
  return defined;
}

function addTokensFromChunk(usageMap, chunk, sourceFile) {
  if (!chunk) return;
  for (const m of chunk.matchAll(CLASS_TOKEN_RE)) {
    const cls = m[0];
    if (!usageMap.has(cls)) usageMap.set(cls, new Set());
    usageMap.get(cls).add(sourceFile);
  }
}

function collectHtmlClasses(usageMap) {
  for (const rel of HTML_FILES) {
    const html = readIfExists(rel);
    if (!html) continue;
    for (const m of html.matchAll(/\bclass\s*=\s*"([^"]+)"/g)) {
      addTokensFromChunk(usageMap, m[1], rel);
    }
    for (const m of html.matchAll(/\bclass\s*=\s*'([^']+)'/g)) {
      addTokensFromChunk(usageMap, m[1], rel);
    }
  }
}

function collectJsClasses(usageMap) {
  const coreDir = path.join(ROOT, "core");
  if (!fs.existsSync(coreDir)) return;
  const jsFiles = fs.readdirSync(coreDir)
    .filter(f => f.startsWith("papiragram-") && f.endsWith(".js"))
    .sort();

  for (const file of jsFiles) {
    const rel = path.join("core", file).replace(/\\/g, "/");
    const src = readIfExists(rel);
    const patterns = [
      /className\s*[+]?=\s*([^\n;]+)/g,
      /classList\.(?:add|toggle|replace)\s*\(([^)]+)\)/g,
      /(?:^|[^\w])(?:element|el)\s*\(\s*["'][^"']+["']\s*,\s*[^,]+,\s*([^)\n]+)/gm,
      /\bdialog\s*\(\s*["']([^"']+)["']/g,
      /\bclass\s*:\s*["']([^"']+)["']/g,
      /setAttribute\(\s*["']class["']\s*,\s*([^)]+)\)/g,
      /\bclass\s*=\s*["']([^"']+)["']/g
    ];
    for (const re of patterns) {
      for (const m of src.matchAll(re)) {
        const expr = m[1];
        // Extrai apenas strings literais dentro da expressao (ignora variaveis/IDs)
        for (const lit of expr.matchAll(/["'`]([^"'`]+)["'`]/g)) {
          addTokensFromChunk(usageMap, lit[1], rel);
        }
        // Quando o proprio grupo ja e o conteudo interno das aspas (dialog, class:, class=)
        if (!/["'`]/.test(expr)) {
          addTokensFromChunk(usageMap, expr, rel);
        }
      }
    }
  }
}

function extractCssRuleBlocks(cleanCss) {
  const blocks = [];
  let i = 0;
  function walk(endLimit) {
    while (i < endLimit) {
      const openIdx = cleanCss.indexOf("{", i);
      if (openIdx === -1 || openIdx >= endLimit) break;
      const header = cleanCss.slice(i, openIdx).trim();
      let depth = 1;
      let cursor = openIdx + 1;
      while (cursor < cleanCss.length && depth > 0) {
        const ch = cleanCss[cursor];
        if (ch === "{") depth++;
        else if (ch === "}") depth--;
        cursor++;
      }
      const closeIdx = cursor - 1;
      const body = cleanCss.slice(openIdx + 1, closeIdx);
      if (header.startsWith("@media") || header.startsWith("@supports") || header.startsWith("@layer")) {
        const prev = i;
        i = openIdx + 1;
        walk(closeIdx);
        i = Math.max(prev, closeIdx + 1);
      } else {
        if (header && !header.startsWith("@")) {
          blocks.push({ selector: header, body });
        }
        i = closeIdx + 1;
      }
    }
  }
  walk(cleanCss.length);
  return blocks;
}

function selectorTargetsChip(selectorPart) {
  const withoutNot = selectorPart.replace(/:not\([^)]*\)/g, "");
  if (/::?(?:before|after)\b/.test(withoutNot)) return false;
  return /\.(?:pg-chip|pg-nf-chip|pg-native-chip|pg-exam-chips-scroll)(?![a-z0-9_-])/.test(withoutNot);
}

function checkChipGuards() {
  const errors = [];
  const legacyBannedRe = /\.(?:pg-nf-chip|pg-native-chip|pg-exam-chips-scroll)(?![a-z0-9_-])/;
  const chipHeightPropRe = /(?:^|;)\s*(height|min-height|max-height|block-size|min-block-size)\s*:\s*([^;{}]+)/gi;
  const viewportBannedPropsRe = /(?:^|;)\s*(height|min-height|max-height|block-size|min-block-size|padding(?:-block|-inline|-top|-bottom)?|font-size)\s*:/i;

  for (const rel of GUARDED_CSS_FILES) {
    const raw = readIfExists(rel);
    if (!raw) continue;
    const clean = raw.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const block of extractCssRuleBlocks(clean)) {
      const parts = block.selector.split(",").map(s => s.trim()).filter(Boolean);
      for (const sel of parts) {
        const withoutNot = sel.replace(/:not\([^)]*\)/g, "");
        if (legacyBannedRe.test(withoutNot)) {
          errors.push(`${rel}: seletor concorrente legado detectado ("${sel}")`);
          continue;
        }
        if (!selectorTargetsChip(sel)) continue;

        for (const m of block.body.matchAll(chipHeightPropRe)) {
          const prop = m[1].toLowerCase();
          const val = m[2].trim();
          const px = val.match(/(-?\d+(?:\.\d+)?)px\b/i);
          if (px && Number(px[1]) > 32) {
            errors.push(`${rel}: "${sel}" define ${prop}: ${val} (> 32px)`);
          } else if (/var\(--control-(?:md|lg)\)/.test(val)) {
            errors.push(`${rel}: "${sel}" usa altura de controle grande em ${prop}: ${val}`);
          }
        }

        if (rel === "styles/pwa-viewport.css" && viewportBannedPropsRe.test(block.body)) {
          errors.push(`${rel}: override concorrente em chip para "${sel}" (use ::after apenas para hitbox)`);
        }
      }
    }
  }
  return errors;
}

function main() {
  const defined = collectDefinedCssClasses();
  const used = new Map();
  collectHtmlClasses(used);
  collectJsClasses(used);

  // Prefixos/fragmentos dinamicos usados apenas por concatenacao (ex.: "pg-car-card is-")
  const missing = [];
  for (const [cls, files] of [...used.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (cls.endsWith("-") || cls.endsWith("--")) continue;
    if (!defined.has(cls)) {
      missing.push({ cls, files: [...files].sort() });
    }
  }

  console.log(
    `[check-papiragram-css] ${used.size} classes .pg-*/.ig-* usadas | ${defined.size} definidas em ${CSS_FILES.length} folhas CSS.`
  );

  if (missing.length) {
    console.error(`[check-papiragram-css] ERRO: ${missing.length} classe(s) orfa(s) sem regra CSS:`);
    for (const item of missing) {
      console.error(`  - .${item.cls}  (${item.files.join(", ")})`);
    }
    process.exit(1);
  }

  const chipErrors = checkChipGuards();
  if (chipErrors.length) {
    console.error(`[check-papiragram-css] ERRO: ${chipErrors.length} violacao(oes) na blindagem de chips:`);
    for (const msg of chipErrors) console.error(`  - ${msg}`);
    process.exit(1);
  }

  console.log("[check-papiragram-css] OK: 0 classes orfas encontradas | blindagem de chips OK (<= 32px, sem overrides concorrentes).");
  process.exit(0);
}

main();
