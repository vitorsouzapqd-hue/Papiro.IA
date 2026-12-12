"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { createCanvas, Image, loadImage } = require("@napi-rs/canvas");
const catalog = require("../core/papiragram-achievements-catalog.js");

const root = path.resolve(__dirname, "..");
const baseURI = "https://papiragram.example/reels.html";
const tokens = new Map([...readFileSync(path.join(root, "design-system/tokens.css"), "utf8")
  .matchAll(/^\s*(--[\w-]+):\s*(.+);$/gm)].map(([, name, value]) => [name, value]));
const token = name => (tokens.get(name) || "").replace(/var\((--[\w-]+)\)/g, (_, ref) => token(ref));

function makeEnvironment(navigator = {}) {
  const downloads = [];
  const loaded = [];
  const drawnText = [];
  const document = {
    baseURI, documentElement: {}, body: { append() {} },
    createElement(tag) {
      if (tag === "canvas") {
        const canvas = createCanvas(1, 1);
        const ctx = canvas.getContext("2d");
        const fillText = ctx.fillText.bind(ctx);
        ctx.fillText = (text, ...args) => {
          drawnText.push({ text, font: ctx.font });
          fillText(text, ...args);
        };
        return canvas;
      }
      assert.equal(tag, "a");
      return { click() { downloads.push(this.download); }, remove() {} };
    }
  };
  class LocalImage extends Image {
    set src(url) {
      const file = new URL(url);
      assert.equal(file.origin, new URL(baseURI).origin);
      assert.equal(this.crossOrigin, "anonymous");
      loaded.push(file.pathname.slice(1));
      super.src = readFileSync(path.join(root, file.pathname.slice(1)));
    }
  }
  const window = { Papiragram: {}, document, navigator, File, getComputedStyle: () => ({ getPropertyValue: token }) };
  const context = vm.createContext({
    window, URL, Image: LocalImage, File,
    setTimeout: (fn, delay) => setTimeout(fn, delay).unref(), clearTimeout
  });
  for (const file of ["papiragram-share.js", "papiragram-share-card.js"]) {
    vm.runInContext(readFileSync(path.join(root, "core", file), "utf8"), context);
  }
  return { share: window.Papiragram.shareCard, downloads, loaded, drawnText };
}

async function pngBytes(blob) {
  assert.equal(blob.type, "image/png");
  const bytes = Buffer.from(await blob.arrayBuffer());
  assert.equal(bytes.toString("ascii", 1, 4), "PNG");
  assert.equal(bytes.readUInt32BE(16), 1080);
  assert.equal(bytes.readUInt32BE(20), 1920);
  return bytes;
}

test("PNG usa o nível dinâmico e carrega WebPs locais para as sete molduras e as oito secretas do seed", async () => {
  const { share, loaded, drawnText } = makeEnvironment();
  const assertWordmark = () => {
    const labels = drawnText.splice(0);
    assert.equal(labels.at(-1).text, "Papiragram");
    assert.match(labels.at(-1).font, /Grand Hotel/);
    assert.ok(labels.every(({ text }) => text !== "Demonstração"));
  };
  const levelData = { level: 12, phaseName: "Fase de Entrada", totalXp: 4295, progressPercent: 46,
    message: "Cada questão ajuda a manter o ritmo.", author: "Demonstração" };
  const level = await pngBytes(await share.generateLevelUpShareCard(levelData));
  assertWordmark();
  const next = await pngBytes(await share.generateLevelUpShareCard({ ...levelData, level: 13 }));
  assertWordmark();
  assert.notDeepEqual(level, next);

  const examples = ["shared_1", "saved_2", "fcc_3", "fgv_4", "combo_5", "correct_6", "cards_7",
    "secret_early", "secret_early_goal", "secret_weekend", "secret_double_goal", "secret_chaos",
    "secret_cebraspe_run", "secret_filter_run", "secret_saved_review"];
  const rings = ["bronze", "silver", "gold", "sapphire", "emerald", "ruby", "obsidian"];
  for (const id of examples) {
    const entry = catalog.byId[id];
    const isSecret = entry.tier === "secret";
    const bytes = await pngBytes(await share.generateAchievementShareCard({
      title: entry.name, criteria: entry.condition, description: entry.phrase,
      xp: id === "secret_cebraspe_run" ? 0 : entry.xp, imageSrc: entry.badge_image,
      isSecret, trailLevel: isSecret ? 0 : entry.tier, author: levelData.author
    }));
    assertWordmark();
    assert.equal(loaded.at(-1), entry.badge_image);
    if (!isSecret) {
      const sample = createCanvas(1, 1).getContext("2d");
      sample.drawImage(await loadImage(bytes), 540, 553, 1, 1, 0, 0, 1, 1);
      const actual = Buffer.from(sample.getImageData(0, 0, 1, 1).data.slice(0, 3)).toString("hex");
      assert.equal("#" + actual.toUpperCase(), token("--pg-trail-" + rings[entry.tier - 1] + "-ring"));
    }
  }
});

test("disparo usa File nativo, respeita cancelamento e descarrega PNG com cópia de texto no fallback", async () => {
  const input = { blob: new Blob(["png"], { type: "image/png" }), filename: "card.png", title: "Papiragram", text: "Meu nível" };
  const native = makeEnvironment({
    canShare: ({ files }) => files[0] instanceof File && files[0].type === "image/png",
    share: async ({ files, title, text }) => {
      assert.equal(files[0].name, input.filename);
      assert.equal(title, input.title);
      assert.equal(text, input.text);
    }
  });
  assert.equal(await native.share.shareGeneratedCard(input), "shared");
  assert.deepEqual(native.downloads, []);
  const aborted = makeEnvironment({
    canShare: () => true, share: async () => { throw new DOMException("", "AbortError"); }
  });
  assert.equal(await aborted.share.shareGeneratedCard(input), "aborted");
  assert.deepEqual(aborted.downloads, []);

  const expired = makeEnvironment({
    canShare: () => true, userActivation: { isActive: false },
    share: async () => assert.fail("A folha exige um novo toque.")
  });
  assert.equal(await expired.share.shareGeneratedCard(input), "ready");
  assert.deepEqual(expired.downloads, []);

  const fallback = makeEnvironment({
    canShare: () => false, share: async () => assert.fail("Não aceita PNGs."),
    clipboard: { writeText: async text => {
      assert.equal(text, input.text);
      throw new DOMException("", "NotAllowedError");
    } }
  });
  assert.equal(await fallback.share.shareGeneratedCard(input), "downloaded");
  assert.deepEqual(fallback.downloads, [input.filename]);
});
