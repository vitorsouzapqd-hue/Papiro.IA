const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const core = require("../core/papiragram-core.js");

function loadGamificationFallback() {
  const code = fs.readFileSync(path.join(__dirname, "../core/papiragram-gamification.js"), "utf8");
  const context = { window: { Papiragram: {} }, globalThis: {} };
  context.globalThis = context.window;
  vm.runInNewContext(code, context);
  return context.window.Papiragram.gamification;
}

const EXPECTED_PHASES = [
  { index: 1, name: "Turista de Edital", minLevel: 1, maxLevel: 5, xpPerLevel: 150, entryXp: 0 },
  { index: 2, name: "Chutador Técnico", minLevel: 6, maxLevel: 10, xpPerLevel: 350, entryXp: 750 },
  { index: 3, name: "Grifador de PDF", minLevel: 11, maxLevel: 18, xpPerLevel: 550, entryXp: 2500 },
  { index: 4, name: "Sobrevivente da Lei", minLevel: 19, maxLevel: 26, xpPerLevel: 850, entryXp: 6900 },
  { index: 5, name: "Anti-Pegadinha", minLevel: 27, maxLevel: 35, xpPerLevel: 1200, entryXp: 13700 },
  { index: 6, name: "Inimigo do Sono", minLevel: 36, maxLevel: 44, xpPerLevel: 1600, entryXp: 24500 },
  { index: 7, name: "Viciado em Gabarito", minLevel: 45, maxLevel: 53, xpPerLevel: 2050, entryXp: 38900 },
  { index: 8, name: "Pesadelo da Banca", minLevel: 54, maxLevel: 62, xpPerLevel: 2550, entryXp: 57350 },
  { index: 9, name: "Quase Servidor", minLevel: 63, maxLevel: 71, xpPerLevel: 3100, entryXp: 80300 },
  { index: 10, name: "Cheiro de Posse", minLevel: 72, maxLevel: 80, xpPerLevel: 3700, entryXp: 108200 },
  { index: 11, name: "Diário Oficial", minLevel: 81, maxLevel: 90, xpPerLevel: 4350, entryXp: 141500 },
  { index: 12, name: "Lenda do Papiro", minLevel: 91, maxLevel: 100, xpPerLevel: 5000, entryXp: 185000 }
];

test("XP_PHASES e MAX_LEVEL são exportados e sem travessões", () => {
  assert.equal(core.MAX_LEVEL, 100);
  assert.equal(core.MAX_LEVEL_XP, 230000);
  assert.equal(core.XP_PHASES.length, 12);
  for (const p of core.XP_PHASES) {
    assert.ok(!p.name.includes("—"), `Nome com travessão: ${p.name}`);
    assert.ok(!p.tagline.includes("—"), `Tagline com travessão: ${p.tagline}`);
    assert.ok(!p.desc.includes("—"), `Desc com travessão: ${p.desc}`);
    assert.ok(p.tagline.length > 10);
  }
});

test("todos os 12 pontos de entrada, nível 99, nível 100 e acima do teto", () => {
  for (const expected of EXPECTED_PHASES) {
    const info = core.levelFromXp(expected.entryXp);
    assert.equal(info.level, expected.minLevel, `XP ${expected.entryXp}`);
    assert.equal(info.phase, expected.name);
    assert.equal(info.phaseIndex, expected.index);
    assert.equal(info.nextLevelXp, expected.xpPerLevel);
    assert.equal(info.isMaxLevel, false);
    assert.equal(info.maxLevel, 100);
    assert.equal(info.pct, 0);
  }

  const lvl99 = core.levelFromXp(225000);
  assert.equal(lvl99.level, 99);
  assert.equal(lvl99.phase, "Lenda do Papiro");
  assert.equal(lvl99.isMaxLevel, false);
  assert.equal(lvl99.remaining, 5000);

  for (const capXp of [230000, 250000, 1000000]) {
    const maxed = core.levelFromXp(capXp);
    assert.equal(maxed.level, 100);
    assert.equal(maxed.isMaxLevel, true);
    assert.equal(maxed.maxLevel, 100);
    assert.equal(maxed.pct, 100);
    assert.equal(maxed.remaining, 0);
    assert.equal(maxed.phase, "Lenda do Papiro");
    assert.equal(maxed.phaseIndex, 12);
    assert.equal(maxed.xp, capXp);
  }
});

test("fallback de papiragram-gamification.js é 100% idêntico ao core", () => {
  const gam = loadGamificationFallback();
  const samples = [0, 149, 150, 750, 2500, 6900, 13700, 24500, 38900, 57350, 80300, 108200, 141500, 185000, 225000, 230000, 500000];
  for (const xp of samples) {
    assert.deepEqual(
      JSON.parse(JSON.stringify(gam.levelFromXp(xp))),
      JSON.parse(JSON.stringify(core.levelFromXp(xp))),
      `Divergência em ${xp} XP`
    );
  }
});

test("telas, celebrações e share cards respeitam isMaxLevel sem exibir nível 101", () => {
  const shellSrc = fs.readFileSync(path.join(__dirname, "../core/papiragram-shell.js"), "utf8");
  const achSrc = fs.readFileSync(path.join(__dirname, "../core/papiragram-achievements.js"), "utf8");
  const celSrc = fs.readFileSync(path.join(__dirname, "../core/papiragram-celebrations.js"), "utf8");
  const shareCardSrc = fs.readFileSync(path.join(__dirname, "../core/papiragram-share-card.js"), "utf8");
  const progShareSrc = fs.readFileSync(path.join(__dirname, "../core/papiragram-progress-share.js"), "utf8");
  const docsNiveis = fs.readFileSync(path.join(__dirname, "../docs/NIVEIS.md"), "utf8");

  assert.match(shellSrc, /Nível máximo/);
  assert.match(achSrc, /Nível máximo atingido/);
  assert.match(achSrc, /Trilha das 12 faixas/);
  assert.match(celSrc, /Nv\. 100 · Máximo/);
  assert.match(celSrc, /phaseTagline/);
  assert.match(shareCardSrc, /Nv\. 100 · Máximo/);
  assert.match(shareCardSrc, /phaseTagline/);
  assert.match(progShareSrc, /Nv\. 100 · Máximo/);
  assert.ok(!docsNiveis.includes("—"), "docs/NIVEIS.md não pode conter travessões");
});
