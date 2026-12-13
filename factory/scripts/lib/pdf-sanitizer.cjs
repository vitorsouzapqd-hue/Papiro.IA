"use strict";

const protectedLine = /caderno\s+do\s+aprovado\s*[:.]?\s*material\s+protegido|compartilhamento\s+sujeitar[aá]|uso\s+exclusivo\s+de|direitos\s+reservados|licenciado\s+para|adquirido\s+por|\b(?:cpf|e-?mail|comprador)\s*:|[\w.+-]+@[\w.-]+\.[\p{L}]{2,}|\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/iu;
const pagination = /^\s*\d+\s*\/\s*\d+\s*$/;

function groupLines(items) {
  const rows = [];
  for (const item of items) {
    if (typeof item.str !== "string" || !item.str.trim()) continue;
    const y = item.transform[5];
    const row = rows.find(entry => Math.abs(entry.y - y) <= 2);
    if (row) row.items.push(item);
    else rows.push({ y, items: [item] });
  }
  return rows.sort((a, b) => b.y - a.y).map(row => {
    row.items.sort((a, b) => a.transform[4] - b.transform[4]);
    return { ...row, text: row.items.map(item => item.str.trim()).join(" ") };
  });
}

function sanitize(items) {
  const lines = groupLines(items);
  if (lines.some(line => /espa[çc]o\s+para\s+anota[çc][õo]es/i.test(line.text))) return null;
  const removed = lines.filter(line => protectedLine.test(line.text) || pagination.test(line.text));
  const useful = lines.filter(line => !removed.includes(line));
  const text = useful.map(line => line.text).join("\n").trim();
  if (text.length < 150) return null;
  const hasColumns = useful.filter(row => row.items.some((item, index) => {
    const previous = row.items[index - 1];
    return previous && item.transform[4] - previous.transform[4] - previous.width >= 28;
  })).length >= 3;
  return { text, removed, hasColumns };
}

function sanitizeText(source) {
  const clean = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const lines = clean.split("\n").filter(line => !protectedLine.test(line) && !pagination.test(line) &&
    !/^\s*\[VISUAL_PAGE:/i.test(line));
  const text = lines.join("\n").trim();
  if (!text) return [];

  const sections = text.replace(/^([^\n#][^\n]*)\n(?:={3,}|-{3,})[ \t]*$/gm, "## $1")
    .split(/\n(?=[ \t]{0,3}#{1,6}[ \t])/).map(section => section.trim());
  const blocks = [];
  let parts = [];
  let size = 0;
  for (const section of sections) {
    for (const paragraph of section.split(/\n\s*\n/)) {
      if (size && size + paragraph.length > 12000) {
        blocks.push(parts);
        parts = [];
        size = 0;
      }
      parts.push(paragraph);
      size += paragraph.length;
    }
  }
  if (parts.length) blocks.push(parts);
  return blocks.map((block, i) => ["## Trecho " + (i + 1), ...block]);
}

async function renderVisual(page, removed) {
  const viewport = page.getViewport({ scale: 1.5 });
  const { createCanvas } = require("@napi-rs/canvas");
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const context = canvas.getContext("2d");
  await page.render({ canvas, canvasContext: context, viewport }).promise;
  context.fillStyle = "white";
  for (const { items } of removed) {
    for (const item of items) {
      const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
      const height = (item.height || Math.abs(item.transform[3])) * viewport.scale;
      context.fillRect(x - 3, y - height * 1.4, item.width * viewport.scale + 6, height * 1.8 + 5);
    }
  }
  return canvas.toBuffer("image/png");
}

async function hasVisual(pdfjs, page, hasColumns) {
  if (hasColumns) return true;
  const imageOps = new Set(Object.entries(pdfjs.OPS).filter(([key]) => /^paint.*Image/.test(key)).map(([, code]) => code));
  const { fnArray } = await page.getOperatorList();
  return fnArray.some(code => imageOps.has(code));
}

module.exports = { sanitize, sanitizeText, renderVisual, hasVisual };
