"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { createCanvas, Image, loadImage } = require("@napi-rs/canvas");
const { BRAND_SHARE_SIGNATURE } = require("../core/brand.js");
const catalog = require("../core/papiragram-achievements-catalog.js");
const { buildGamificationData } = require("../core/papiragram-gamification.js");

const root = path.resolve(__dirname, "..");
const baseURI = "https://papiragram.example/reels.html";
const css = readFileSync(path.join(root, "design-system/tokens.css"), "utf8");
const readTokens = css => new Map([...css.matchAll(/^\s*(--[\w-]+):\s*(.+);$/gm)].map(([, name, value]) => [name, value]));
const tokens = readTokens(css);
const lightTokens = readTokens(css.slice(0, css.indexOf('[data-theme="dark"] {')));
const token = (name, theme) => ((theme === "light" && lightTokens.get(name)) || tokens.get(name) || "")
  .replace(/var\((--[\w-]+)\)/g, (_, ref) => token(ref, theme));

function makeEnvironment(navigator = {}) {
  const downloads = [];
  const loaded = [];
  const drawnText = [];
  const drawnImages = [];
  const document = {
    baseURI, documentElement: {}, body: { append() {} },
    createElement(tag) {
      if (tag === "canvas") {
        const canvas = createCanvas(1, 1);
        const ctx = canvas.getContext("2d");
        const fillText = ctx.fillText.bind(ctx);
        ctx.fillText = (text, ...args) => {
          drawnText.push({ text, font: ctx.font, align: ctx.textAlign, color: ctx.fillStyle, x: args[0], y: args[1],
            width: canvas.width, height: canvas.height, scale: ctx.getTransform().a });
          fillText(text, ...args);
        };
        const drawImage = ctx.drawImage.bind(ctx);
        ctx.drawImage = (image, ...args) => {
          drawnImages.push({ source: [image.width, image.height], target: [canvas.width, canvas.height],
            bounds: args, smoothing: [ctx.imageSmoothingEnabled, ctx.imageSmoothingQuality] });
          drawImage(image, ...args);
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
  const window = { Papiragram: { achievementCatalog: catalog }, document, navigator, File,
    getComputedStyle: scope => ({ getPropertyValue: name => token(name, scope?.dataset?.theme) }) };
  const context = vm.createContext({
    window, URL, Image: LocalImage, File,
    setTimeout: (fn, delay) => setTimeout(fn, delay).unref(), clearTimeout
  });
  for (const file of ["brand.js", "papiragram-share.js", "papiragram-share-card.js", "papiragram-progress-share.js"]) {
    vm.runInContext(readFileSync(path.join(root, "core", file), "utf8"), context);
  }
  return { share: window.Papiragram.shareCard, stories: window.Papiragram.progressStories, png: window.Papiragram.share.canvasToBlob,
    downloads, loaded, drawnText, drawnImages, document };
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
  const { share, loaded, drawnText, drawnImages, document } = makeEnvironment();
  const assertRender = (badgeSize) => {
    const labels = drawnText.splice(0);
    assert.equal(labels.at(-1).text, badgeSize ? "Dopamina que aprova." : "PAPIRAGRAM • Dopamina que aprova.");
    assert.equal(labels.at(-2).text, "Papiragram");
    assert.match(labels.at(-2).font, /Grand Hotel/);
    assert.ok(labels.every(({ text }) => text !== "Demonstração"));
    assert.ok(labels.every(({ width, height, scale, x, y }) =>
      width === 2160 && height === 3840 && scale === 2 && Number.isInteger(x) && Number.isInteger(y)));
    const images = drawnImages.splice(0);
    assert.deepEqual(images.pop(), { source: [2160, 3840], target: [1080, 1920],
      bounds: [0, 0, 1080, 1920], smoothing: [true, "high"] });
    if (badgeSize) {
      assert.deepEqual(images[0].source, [216, 216]);
      assert.deepEqual(images[0].bounds.slice(2), [badgeSize, badgeSize]);
      assert.deepEqual(images[0].smoothing, [true, "high"]);
    }
  };
  const levelData = { level: 12, phaseName: "Fase de Entrada", totalXp: 4295, progressPercent: 46,
    message: "Cada questão ajuda a manter o ritmo.", author: "Demonstração" };
  const fontReady = Promise.withResolvers();
  const fontChecked = Promise.withResolvers();
  document.fonts = { load: async () => [], get ready() { fontChecked.resolve(); return fontReady.promise; } };
  const pending = share.generateLevelUpShareCard(levelData);
  await Promise.race([fontChecked.promise, pending]);
  assert.equal(drawnText.length, 0);
  fontReady.resolve();
  const level = await pngBytes(await pending);
  assertRender();
  const next = await pngBytes(await share.generateLevelUpShareCard({ ...levelData, level: 13 }));
  assertRender();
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
    assertRender(isSecret ? 320 : 200);
    assert.equal(loaded.at(-1), entry.badge_image);
    if (!isSecret) {
      const sample = createCanvas(1, 1).getContext("2d");
      sample.drawImage(await loadImage(bytes), 540, 553, 1, 1, 0, 0, 1, 1);
      const actual = Buffer.from(sample.getImageData(0, 0, 1, 1).data.slice(0, 3)).toString("hex");
      assert.equal("#" + actual.toUpperCase(), token("--pg-trail-" + rings[entry.tier - 1] + "-ring"));
    }
  }
});

test("quatro Stories de progresso exportam os dados do dia selecionado e do perfil no mesmo recorte do heatmap", async () => {
  const { stories, png, drawnText } = makeEnvironment();
  const profile = { total_xp: 3420, streak_count: 4, best_streak: 21, lifetime_questions_count: 3820 };
  const snapshot = {
    summary: { total_answered: 3820, total_correct: 2903 },
    daily_series: Array.from({ length: 9 }, (_, i) => ({
      date: "2026-12-" + String(i + 1).padStart(2, "0"),
      questions_answered: i === 7 ? 58 : 10, questions_correct: i === 7 ? 47 : 7
    })),
    edital_overview: { started_topics: 42, total_topics: 80, proficiency_counts: { dominado: 9, perito: 3 } }
  };
  const data = buildGamificationData({ profile, snapshot, now: new Date(2026, 11, 12, 12) });
  const day = stories.dayModel("2026-12-08", snapshot, data.heatmap);
  assert.equal(day.total, 58);
  assert.equal(day.accuracy, 81);
  assert.equal(day.baseline, 70);
  assert.equal(day.recent.at(-1).date.toISOString().slice(0, 10), "2026-12-08");
  const collection = { unlocks: [{ achievement_id: "shared_1" }, { achievement_id: "shared_1" }, { achievement_id: "unknown" }] };
  const account = stories.profileModel(profile, snapshot, data, collection);
  const image = await loadImage(path.join(root, "assets/avatars/lingua-portuguesa.webp"));
  day.identity = account.identity = { name: "Marina Costa", initials: "MC", image };
  assert.equal(account.recentTotal, 138);
  assert.equal(account.active, 9);
  assert.equal(account.achievements, 1);
  assert.equal(account.achievementTotal, catalog.entries.length);
  assert.equal(account.mastered, 12);
  assert.equal(account.accuracy, 76);
  const light = { dataset: { theme: "light" } };
  const dark = { dataset: { theme: "dark" } };
  for (const [render, model, label] of [
    [stories.dayVolume, day, "58"],
    [stories.dayAccuracy, day, "81%"],
    [stories.profileCalendar, account, "138"],
    [stories.profilePanel, account, "Nível 12"]
  ]) {
    for (const scope of [light, dark]) {
      const canvas = render(model, scope);
      await pngBytes(await png(canvas));
      const labels = drawnText.splice(0);
      assert.ok(labels.some(entry => entry.text === label));
      assert.ok(labels.some(entry => entry.text === "Marina Costa" && entry.x === 234));
      assert.ok(!labels.some(entry => entry.text === "MC"));
      const cardContext = canvas.getContext("2d");
      assert.notDeepEqual(cardContext.getImageData(176, 187, 1, 1).data, cardContext.getImageData(152, 163, 1, 1).data);
      const brand = labels.find(entry => entry.text === "Papiragram");
      const slogan = labels.find(entry => entry.text === "Dopamina que aprova.");
      assert.ok(slogan && slogan.x === 540 && slogan.align === "center");
      assert.equal(slogan.color.toLowerCase(), scope === light ? token("--ig-text", "light").toLowerCase() : token("--pg-share-text", "dark").toLowerCase());
      assert.equal(brand.align, "center");
      assert.equal(brand.x, 540);
      const background = canvas.getContext("2d").getImageData(0, 1919, 1, 1).data;
      assert.equal(background[0] >= 200, scope === light);
      assert.equal(brand.color.toLowerCase(), scope === light ? token("--ig-text", "light").toLowerCase() : "#ffffff");
    }
  }
  const offline = buildGamificationData({ profile, snapshot, now: new Date(2026, 11, 12, 12),
    meta: { questionsByDay: { "2026-12-08": 60 } } });
  const unsynced = stories.dayModel("2026-12-08", snapshot, offline.heatmap);
  assert.equal(unsynced.total, 60);
  assert.equal(unsynced.hits, null);
  assert.equal(unsynced.accuracy, null);
  assert.equal(stories.profileModel(profile, snapshot, offline, null).recentAccuracy, null);
  assert.equal(stories.dayModel("2026-12-10", snapshot, data.heatmap), null);
});

test("Story de matérias mostra os totais e usa o avatar oficial quando disponível", async () => {
  const { stories, png, drawnText } = makeEnvironment();
  const image = await loadImage(path.join(root, "assets/avatars/lingua-portuguesa.webp"));
  const rows = [
    { name: "Língua Portuguesa", handle: "@linguaportuguesa", total: 12, initials: "LP", image },
    { name: "Direito Penal", handle: "@direitopenal", total: 6, initials: "DP" }
  ];
  const identity = { name: "Marina Costa", initials: "MC" };
  const dark = stories.dayDisciplines({ date: new Date("2026-12-12"), total: 20, identity }, rows);
  await pngBytes(await png(dark));
  for (const value of ["18", "questões identificadas em 2 matérias", "Língua Portuguesa", "@linguaportuguesa", "12", "Direito Penal", "DP", "Papiragram", "Marina Costa", "MC"]) {
    assert.ok(drawnText.some(entry => entry.text === value), value);
  }
  drawnText.length = 0;
  const light = stories.dayDisciplines({ date: new Date("2026-12-12"), total: 18, identity: { ...identity, image } }, rows, { dataset: { theme: "light" } });
  await pngBytes(await png(light));
  assert.ok(drawnText.some(entry => entry.text === "questões em 2 matérias"));
  assert.ok(drawnText.some(entry => entry.text === "Marina Costa"));
  assert.ok(!drawnText.some(entry => entry.text === "MC"));
  assert.ok(light.getContext("2d").getImageData(0, 1919, 1, 1).data[0] >= 200);
});

test("disparo usa File nativo, respeita cancelamento e descarrega PNG com cópia de texto no fallback", async () => {
  const input = { blob: new Blob(["png"], { type: "image/png" }), filename: "card.png", title: "Papiragram", text: "Meu nível" };
  const caption = `${input.text}\n\n${BRAND_SHARE_SIGNATURE}`;
  const native = makeEnvironment({
    canShare: ({ files }) => files[0] instanceof File && files[0].type === "image/png",
    share: async ({ files, title, text }) => {
      assert.equal(files[0].name, input.filename);
      assert.equal(title, input.title);
      assert.equal(text, caption);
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

  let copied;
  const fallback = makeEnvironment({
    canShare: () => false, share: async () => assert.fail("Não aceita PNGs."),
    clipboard: { writeText: async text => {
      copied = text;
      throw new DOMException("", "NotAllowedError");
    } }
  });
  assert.equal(await fallback.share.shareGeneratedCard(input), "downloaded");
  assert.equal(copied, caption);
  assert.deepEqual(fallback.downloads, [input.filename]);
});
