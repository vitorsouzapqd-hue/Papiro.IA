#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const OUT_FILE = path.join(ROOT, "docs", "MAPA_DE_FUNCOES.md");

const PAPIRAGRAM_HTML = new Set([
  "reels.html",
  "progresso.html",
  "loja.html",
  "ligas.html",
  "studio.html"
]);

function readLines(filePath) {
  return fs.readFileSync(filePath, "utf8").split(/\r?\n/);
}

function listFiles(dir, ext) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(name => name.endsWith(ext))
    .sort()
    .map(name => path.join(dir, name));
}

function collectHtmlPages() {
  const htmlFiles = fs.readdirSync(ROOT)
    .filter(name => name.endsWith(".html"))
    .sort();
  const papiragram = [];
  const acervo = [];
  for (const name of htmlFiles) {
    const lines = readLines(path.join(ROOT, name));
    const titleMatch = lines.join(" ").match(/<title>([^<]+)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim() : name;
    const entry = { name, lines: lines.length, title };
    if (PAPIRAGRAM_HTML.has(name)) papiragram.push(entry);
    else acervo.push(entry);
  }
  return { papiragram, acervo };
}

function extractNamespaces(src) {
  const found = new Set();
  for (const m of src.matchAll(/\b(?:window|root)\.(Papiragram(?:\.[A-Za-z0-9_$]+)?|mh[A-Za-z0-9_$]+)\s*=/g)) {
    found.add("window." + m[1]);
  }
  for (const m of src.matchAll(/Object\.assign\(\s*(?:window|root)\.Papiragram\s*\|\|\s*\{\}\s*,\s*\{\s*([A-Za-z0-9_$]+)/g)) {
    found.add("window.Papiragram." + m[1]);
  }
  return [...found];
}

function extractFunctions(lines) {
  const fns = [];
  const seen = new Set();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;
    let match = line.match(/^\s*(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/);
    if (!match) {
      match = line.match(/^\s*(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:async\s+)?function\b/);
    }
    if (!match) {
      match = line.match(/^\s*(?:module\.exports\.)?([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>)/);
    }
    if (!match) {
      match = line.match(/^\s*(?:exports\.)([A-Za-z_$][A-Za-z0-9_$]*)\s*=/);
    }
    if (!match) continue;
    const name = match[1];
    const key = `${name}:${lineNo}`;
    if (!seen.has(key)) {
      seen.add(key);
      fns.push(`${name}() (L${lineNo})`);
    }
  }
  return fns;
}

function collectJsModules() {
  const dirs = ["core", "api", "server"];
  const groups = [];
  for (const relDir of dirs) {
    const absDir = path.join(ROOT, relDir);
    const files = listFiles(absDir, ".js");
    const items = files.map(filePath => {
      const lines = readLines(filePath);
      const src = lines.join("\n");
      return {
        rel: path.relative(ROOT, filePath).replace(/\\/g, "/"),
        lines: lines.length,
        namespaces: extractNamespaces(src),
        functions: extractFunctions(lines)
      };
    });
    groups.push({ dir: relDir, items });
  }
  return groups;
}

function collectSqlRpcs() {
  const migDir = path.join(ROOT, "supabase", "migrations");
  const files = listFiles(migDir, ".sql");
  const rpcMap = new Map();
  const fnRe = /create\s+(?:or\s+replace\s+)?function\s+(?:([a-z0-9_]+)\.)?([a-z0-9_]+)\s*\(/i;

  for (const filePath of files) {
    const fileName = path.basename(filePath);
    const lines = readLines(filePath);
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(fnRe);
      if (!m) continue;
      const schema = (m[1] || "public").toLowerCase();
      const name = m[2].toLowerCase();
      const fullName = `${schema}.${name}`;
      rpcMap.set(fullName, {
        fullName,
        schema,
        name,
        file: fileName,
        line: i + 1
      });
    }
  }

  return [...rpcMap.values()].sort((a, b) => a.fullName.localeCompare(b.fullName));
}

function renderMarkdown() {
  const { papiragram, acervo } = collectHtmlPages();
  const jsGroups = collectJsModules();
  const rpcs = collectSqlRpcs();
  const out = [];

  out.push("# Mapa de Funções, Módulos e RPCs");
  out.push("");
  out.push("Gerado automaticamente por `node tools/gen-code-map.cjs`. Consulte este índice antes de abrir arquivos grandes ou varrer `supabase/migrations/`.");
  out.push("");
  out.push("## 1. Páginas HTML");
  out.push("");
  out.push("### Ecossistema Papiragram");
  out.push("");
  out.push("| Arquivo | Linhas | Título |");
  out.push("| --- | ---: | --- |");
  for (const p of papiragram) out.push(`| \`${p.name}\` | ${p.lines} | ${p.title} |`);
  out.push("");
  out.push("### Acervo Offline (Papiro IA)");
  out.push("");
  out.push("| Arquivo | Linhas | Título |");
  out.push("| --- | ---: | --- |");
  for (const p of acervo) out.push(`| \`${p.name}\` | ${p.lines} | ${p.title} |`);
  out.push("");

  out.push("## 2. Índice de Módulos JS (`core/`, `api/`, `server/`)");
  out.push("");
  for (const group of jsGroups) {
    out.push(`### \`${group.dir}/\``);
    out.push("");
    for (const item of group.items) {
      const ns = item.namespaces.length ? ` · Namespace: ${item.namespaces.map(n => `\`${n}\``).join(", ")}` : "";
      const fnText = item.functions.length ? item.functions.join(", ") : "*(sem funções nomeadas no escopo superior)*";
      out.push(`- **\`${item.rel}\`** (${item.lines} linhas)${ns}`);
      out.push(`  - Funções: ${fnText}`);
    }
    out.push("");
  }

  out.push("## 3. Índice de RPCs e Funções SQL (`RPC → última migration vigente`)");
  out.push("");
  out.push("| Função / RPC | Última migration vigente | Linha |");
  out.push("| --- | --- | ---: |");
  for (const r of rpcs) {
    out.push(`| \`${r.fullName}\` | \`supabase/migrations/${r.file}\` | L${r.line} |`);
  }
  out.push("");
  return out.join("\n");
}

const content = renderMarkdown();
fs.writeFileSync(OUT_FILE, content, "utf8");
const bytes = Buffer.byteLength(content, "utf8");
const lines = content.split("\n").length;
console.log(`MAPA_DE_FUNCOES.md gerado: ${lines} linhas (${(bytes / 1024).toFixed(1)} KB).`);
