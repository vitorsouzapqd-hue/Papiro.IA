"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { root, run, write } = require("./lib/workspace.cjs");
const { sanitize, renderVisual, hasVisual } = require("./lib/pdf-sanitizer.cjs");

async function resolveSource(argument) {
  if (!argument || !/\.pdf$/i.test(argument)) throw new Error("Informe --pdf com um arquivo em fontes/.");
  const requested = path.resolve(root, argument);
  const sourceRoot = await fs.realpath(path.join(root, "fontes")).catch(() => fs.realpath(path.join(root, "Fontes")));
  const file = await fs.realpath(requested).catch(error => {
    if (error.code === "ENOENT" && !path.isAbsolute(argument) && !/[\\/]/.test(argument)) {
      return fs.realpath(path.join(sourceRoot, argument));
    }
    throw error;
  });
  const relative = path.relative(sourceRoot, file);
  if (!relative || relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative)) {
    throw new Error("O PDF deve estar dentro de fontes/.");
  }
  return file;
}

run({ pdf: { type: "string" }, pages: { type: "string" } }, async (args, dir) => {
  const match = /^([1-9]\d*)(?:-([1-9]\d*))?$/.exec(args.pages || "");
  if (!match) throw new Error("Informe --pages com um intervalo, como 4-7.");
  const first = Number(match[1]);
  const last = Number(match[2] || first);
  const file = await resolveSource(args.pdf);
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdfAssets = path.dirname(require.resolve("pdfjs-dist/package.json"));
  const assetFolder = name => path.join(pdfAssets, name).split(path.sep).join("/") + "/";
  const task = pdfjs.getDocument({
    data: new Uint8Array(await fs.readFile(file)),
    isEvalSupported: false,
    standardFontDataUrl: assetFolder("standard_fonts"),
    cMapUrl: assetFolder("cmaps"),
    cMapPacked: true
  });
  try {
    const pdf = await task.promise;
    if (last < first || last > pdf.numPages || (first === 1 && last === pdf.numPages && pdf.numPages > 1)) {
      throw new Error("Selecione um intervalo parcial válido (PDF com " + pdf.numPages + " páginas).");
    }
    const output = path.join(dir, "01-sanitized");
    const generated = new Set();
    const blocks = [];
    let count = 0;
    for (let number = first; number <= last; number++) {
      const page = await pdf.getPage(number);
      const clean = sanitize((await page.getTextContent()).items);
      if (!clean) continue;
      const lines = ["## Página " + number, "", clean.text];
      if (await hasVisual(pdfjs, page, clean.hasColumns)) {
        const image = "visual-pages/page-" + String(number).padStart(2, "0") + ".png";
        await write(path.join(output, image), await renderVisual(page, clean.removed));
        generated.add(image);
        lines.push("", "[VISUAL_PAGE: " + image + "]");
      }
      const index = Math.floor(count / 25);
      (blocks[index] ??= []).push(lines.join("\n"));
      count++;
      page.cleanup();
    }
    for (const [index, block] of blocks.entries()) {
      const name = "block-" + String(index + 1).padStart(2, "0") + ".md";
      await write(path.join(output, name), block.join("\n\n") + "\n");
      generated.add(name);
    }
    for (const folder of ["", "visual-pages"]) {
      const entries = await fs.readdir(path.join(output, folder)).catch(error => {
        if (error.code === "ENOENT") return [];
        throw error;
      });
      for (const name of entries) {
        const relative = folder ? folder + "/" + name : name;
        if (/^(?:block-\d+\.md|visual-pages\/page-\d+\.png)$/.test(relative) && !generated.has(relative)) {
          await fs.unlink(path.join(output, relative));
        }
      }
    }
    console.log(count + " páginas úteis em " + blocks.length + " blocos locais.");
  } finally {
    await task.destroy();
  }
});
