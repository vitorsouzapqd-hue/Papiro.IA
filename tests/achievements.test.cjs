
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const catalog = require("../core/papiragram-achievements-catalog.js");

test("catálogo e dados SQL têm os mesmos 135 IDs, eventos, metas e XP", () => {
  assert.equal(catalog.trails.length, 15);
  assert.equal(catalog.secrets.length, 30);
  assert.equal(catalog.entries.length, 135);
  assert.equal(new Set(catalog.entries.map(entry => entry.id)).size, 135);
  assert.equal(new Set(catalog.trails.map(trail => trail.levels[0].badge_image)).size, 15);
  for (const trail of catalog.trails) {
    assert.equal(trail.levels.length, 7);
    assert.deepEqual(trail.levels.map(level => level.xp), [15,25,40,70,110,175,300]);
    assert.equal(new Set(trail.levels.map(level => level.badge_image)).size, 1);
    const badgeImage = trail.levels[0].badge_image;
    assert.match(badgeImage, /^assets\/achievements\/t\d{2}-[a-z-]+\.webp$/);
    const image = readFileSync(path.join(__dirname, "..", badgeImage));
    assert.equal(image.toString("ascii", 8, 12), "WEBP");
  }
  for (const entry of catalog.entries) {
    assert.ok(entry.name && entry.condition && entry.phrase && entry.icon_key);
    assert.doesNotMatch(entry.phrase, /—/u);
  }
  const sql = readFileSync(path.join(__dirname, "../supabase/migrations/20261212003500_papiragram_achievements.sql"), "utf8");
  const fccMigration = readFileSync(path.join(__dirname, "../supabase/migrations/20261212200504_papiragram_achievement_fcc_targets.sql"), "utf8");
  const revisedTargets = new Map([...fccMigration.matchAll(/\('(fcc_\d+)', (\d+)\)/g)]
    .map(([, id, goal]) => [id, Number(goal)]));
  const ruleInsert = sql.match(/insert into papiragram_private\.achievement_rules values\s+([^;]+);/)[1];
  const actual = [...ruleInsert.matchAll(/\('([^']+)', '([^']+)', '([^']+)', (\d+), (\d+)\)/g)]
    .map(([, id, event, metric, goal, xp]) => [id, event, metric, revisedTargets.get(id) ?? Number(goal), Number(xp)]);
  assert.deepEqual(actual, catalog.entries.map(({id,event,metric,goal,xp}) => [id,event,metric,goal,xp]));
});

class Element {
  constructor(tag) {
    this.tagName = tag;
    this.dataset = {};
    this.attributes = {};
    this.children = [];
    this.events = {};
    this.style = {};
    this.classList = { add() {} };
    this.ownText = "";
    this.isConnected = true;
  }
  set textContent(text) { this.ownText = text; this.children = []; }
  get textContent() { return this.ownText + this.children.map(child => child.textContent).join(" "); }
  append(...nodes) { this.children.push(...nodes); }
  prepend(...nodes) { this.children.unshift(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(name,value) { this.attributes[name] = value; }
  addEventListener(name, fn) { this.events[name] = fn; }
  click() { this.events.click?.(); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  querySelectorAll(selector) {
    const matches = node => selector === "details[open]" && node.tagName === "details" && node.open;
    return this.children.flatMap(child => [...(matches(child) ? [child] : []), ...child.querySelectorAll(selector)]);
  }
}

function makeDom(snapshot, analytics, shareCard, progressStories) {
  let openDialog;
  const window = {
    Papiragram: { achievementCatalog: catalog, achievementClient: { load: async () => snapshot }, analytics, shareCard, progressStories },
    DOMParser: class {
      parseFromString() { return { documentElement: new Element("svg") }; }
    },
    document: {
      createElement: tag => new Element(tag),
      createElementNS: (namespaceURI, tag) => Object.assign(new Element(tag), { namespaceURI }),
      getElementById: () => null,
      querySelector: () => null
    },
    mhSync: { getSessionUserId: () => "share-user", readPapiragramMeta: () => ({ days: {}, shieldedDays: {}, unlocked: {}, stats: {} }) }
  };
  window.mhPapiragramUi = {
    element(tag, text, className) {
      const node = new Element(tag);
      node.textContent = text ?? "";
      node.className = className;
      return node;
    },
    dialog() {
      const panel = new Element("dialog");
      panel.showModal = () => { openDialog = panel; };
      const close = new Element("button");
      close.textContent = "Fechar";
      return { root: panel, close };
    }
  };
  const timers = new Map();
  const context = vm.createContext({
    window, document: window.document, localStorage: { getItem: () => null, setItem() {} },
    setTimeout: (fn, ms) => { const id = timers.size + 1; timers.set(id, {fn,ms}); return id; },
    clearTimeout: id => timers.delete(id)
  });
  for (const file of ["papiragram-achievements-view.js", "papiragram-achievements.js",
    "papiragram-ui-kit.js", "papiragram-celebrations.js"]) {
    vm.runInContext(readFileSync(path.join(__dirname,"../core",file),"utf8"),context);
  }
  return {
    view: window.Papiragram.achievementView, engine: window.mhPapiragramAchievements,
    celebrations: window.Papiragram.celebrations, timers, getDialog: () => openDialog
  };
}

test("XP exibe nível, saldo e atividade mesmo quando só há histórico local", () => {
  const body = new Element("div");
  body.id = "pg-sheet-body";
  const backdrop = new Element("div");
  const { engine } = makeDom(null, {
    buildDailyActivityHeatmap: ({ daysMap }) => ({ totalAnswered: Object.keys(daysMap).length, totalDays: 84 })
  });
  engine.create({ sheetBackdropEl: backdrop, sheetBodyEl: body, expanded: true }).openSheet({ tab: "xp", totalXp: 42 });
  assert.match(body.textContent, /Nível 1/);
  assert.match(body.textContent, /42 XP total/);
  assert.match(body.textContent, /Atividade diária/);
  assert.match(body.textContent, /Como ganhar XP/);
  assert.match(body.textContent, /15 a 300 XP/);
  assert.match(body.textContent, /50 a 120 XP/);
  assert.match(body.textContent, /quando o bônus estiver ativo na sua conta/);
  assert.equal(body.attributes["aria-labelledby"], "pg-gam-tab-xp");
});

test("heatmap usa cinco intensidades e reserva o verde máximo para 60 questões", () => {
  const { heatmapIntensity } = require("../core/papiragram-gamification.js");
  assert.deepEqual([0, 1, 4, 5, 14, 15, 29, 30, 59, 60].map(heatmapIntensity),
    [0, 1, 1, 2, 2, 3, 3, 4, 4, 5]);
});

test("heatmap lê as questões de hoje e ontem no snapshot sem duplicar o histórico local", () => {
  const { buildGamificationData } = require("../core/papiragram-gamification.js");
  const { heatmap } = buildGamificationData({
    now: new Date(2026, 11, 12, 12),
    snapshot: { daily_series: [
      { date: "2026-12-10", questions_answered: 0, total_cards: 12 },
      { date: "2026-12-11", questions_answered: 4, total_cards: 8 },
      { date: "2026-12-12", questions_answered: 7, total_cards: 10 }
    ] },
    meta: { days: { "2026-12-12": 15 }, questionsByDay: { "2026-12-12": 3 } }
  });
  const cells = heatmap.columns.flat();
  assert.equal(cells.find(cell => cell.key === "2026-12-10").count, 0);
  assert.equal(cells.find(cell => cell.key === "2026-12-11").count, 4);
  assert.equal(cells.find(cell => cell.isToday).count, 7);
  assert.equal(heatmap.totalAnswered, 11);
});

test("heatmap inclui 84 datas, inclusive ao começar uma semana, e compartilha o dia selecionado", () => {
  const { buildDailyActivityHeatmap } = require("../core/papiragram-gamification.js");
  const snapshot = { daily_series: [{ date: "2026-12-10", questions_answered: 12, questions_correct: 8 }] };
  const heatmap = buildDailyActivityHeatmap({
    now: new Date(2026, 11, 14, 12),
    daysMap: { "2026-09-21": 30, "2026-09-22": 3, "2026-12-15": 20 },
    dailySeries: snapshot.daily_series
  });
  const days = heatmap.columns.flat().filter(day => !day.outsideRange);
  assert.equal(heatmap.columns.length, 13);
  assert.equal(days.length, 84);
  assert.equal(days[0].key, "2026-09-22");
  assert.equal(days.at(-1).key, "2026-12-14");
  assert.equal(days.at(-1).isToday, true);
  assert.equal(heatmap.totalAnswered, 15);
  const calls = [];
  const profile = { user_id: "share-user" };
  const { engine } = makeDom(null, { buildDailyActivityHeatmap: () => heatmap }, null, {
    openDay(model, button) { calls.push([model, button]); },
    openProfile(model, button) { calls.push([model, button]); }
  });
  const body = new Element("div");
  engine.create({ sheetBackdropEl: new Element("div"), sheetBodyEl: body }).openSheet({ tab: "xp", snapshot, profile });
  const section = body.children.find(node => node.className === "pg-gam-hm-sec");
  const svg = section.children.find(node => node.tagName === "svg");
  const squares = svg.children.filter(node => node.tagName === "rect");
  const [, , width, height] = svg.attributes.viewBox.split(" ").map(Number);
  assert.equal(squares.length, 84);
  assert.equal(new Set(squares.map(({ attributes: a }) => a.x + "," + a.y)).size, 84);
  assert.ok(squares.every(({ attributes: a }) => +a.width === +a.height &&
    +a.x + +a.width < width && +a.y + +a.height < height));
  assert.equal(+squares[6].attributes.x - +squares[0].attributes.x - +squares[0].attributes.width, 5);
  assert.equal(squares.filter(node => node.attributes.tabindex === "0").length, 1);
  const actions = section.children.find(node => node.className === "pg-progress-share-actions");
  const [share, shareProfile] = actions.children;
  assert.equal(share.disabled, true);
  squares[days.findIndex(day => day.key === "2026-12-10")].click();
  assert.equal(share.disabled, false);
  share.click();
  assert.equal(calls[0][0].key, "2026-12-10");
  assert.equal(calls[0][0].snapshot, snapshot);
  assert.equal(calls[0][0].heatmap, heatmap);
  assert.equal(calls[0][1], share);
  assert.equal(share.textContent.trim(), "Compartilhar dia");
  assert.equal(shareProfile.textContent.trim(), "Compartilhar perfil");
  assert.equal(share.children[0].tagName, "svg");
  assert.equal(shareProfile.children[0].tagName, "svg");
  squares[11 * 7 + 4].click();
  assert.equal(share.disabled, true);
  shareProfile.click();
  assert.equal(calls[1][0].profile, profile);
  assert.equal(calls[1][1], shareProfile);
});

test("segredos só aparecem depois da confirmação, XP histórico é zero e filtros são acessíveis", () => {
  const first = catalog.secrets[0];
  const hidden = catalog.secrets[1];
  const snapshot = {
    active: true, metrics: { cards: 42 }, unlocks: [
      { achievement_id: "cards_1", xp: 0, historical: true },
      { achievement_id: "cards_2", xp: 25 },
      { achievement_id: "cards_3", xp: 40 },
      { achievement_id: first.id, xp: first.xp, historical: false }
    ]
  };
  const { view, getDialog } = makeDom(snapshot);
  const section = view.mount(new Element("section"), {
    legacy: [{ title: "Título antigo", desc: "Persistido" }],
    legacyCalculated: [], initial: snapshot, userId: "a"
  });
  assert.match(section.textContent, /4 de 135/);
  assert.match(section.textContent, /Faltam 18 cards/);

  const [started, unstarted] = section.children.find(node => node.dataset.layout === "trails").children;
  const [summary, reachedLevels] = started.children;
  assert.equal(started.tagName, "details");
  assert.equal(summary.tagName, "summary");
  assert.equal(summary.attributes["aria-expanded"], "false");
  assert.equal(summary.children.at(-1).children[0].children[0].attributes.d, "m6 9 6 6 6-6");
  started.open = true;
  started.events.toggle();
  assert.equal(summary.attributes["aria-expanded"], "true");
  started.open = false;
  started.events.toggle();
  assert.equal(summary.attributes["aria-expanded"], "false");
  assert.equal(reachedLevels.tagName, "ul");
  assert.equal(reachedLevels.children.length, 3);
  assert.doesNotMatch(started.textContent, /Ver níveis alcançados|Ocultar níveis|✓/u);
  const firstLevel = reachedLevels.children[0].children[0];
  assert.equal(firstLevel.attributes["aria-haspopup"], "dialog");
  assert.match(firstLevel.textContent, /Nv\. 1 .*Histórico.*0 XP/u);
  assert.equal(unstarted.tagName, "article");
  assert.equal(unstarted.children[0].attributes["aria-expanded"], undefined);
  assert.equal(unstarted.children.length, 1);
  const getBadge = row => row.children[0].children[0];
  const startedFrame = getBadge(started).children[0];
  assert.equal(startedFrame.dataset.tier, "3");
  assert.equal(startedFrame.children[0].children[0].children[0].src, catalog.byId.cards_3.badge_image);
  const unstartedFace = getBadge(unstarted).children[0];
  assert.equal(unstartedFace.dataset.tier, "0");
  assert.equal(unstartedFace.children[0].src, catalog.byId.goal_streak_1.badge_image);
  const [trails, secrets, completed] = section.children.find(node => node.className?.split(" ").includes("pg-ach-filters")).children;
  assert.equal(trails.attributes["aria-pressed"], "true");
  secrets.click();
  assert.equal(secrets.attributes["aria-pressed"], "true");
  assert.match(section.textContent, new RegExp(first.name));
  assert.ok(!section.textContent.includes(first.condition));
  const grid = section.children.find(node => node.dataset.layout === "grid");
  const unlockedSecret = grid.children.find(node => node.tagName === "button");
  assert.equal(unlockedSecret.dataset.locked, undefined);
  unlockedSecret.click();
  assert.ok(getDialog().textContent.includes(first.condition));
  assert.ok(!section.textContent.includes(hidden.name));
  assert.ok(!section.textContent.includes(hidden.condition));
  const lockedSecrets = grid.children.filter(node => node.textContent.trim() === "Secreta");
  assert.equal(lockedSecrets.length, 29);
  assert.ok(lockedSecrets.every(node => node.dataset.locked === "true"));
  completed.click();
  assert.match(section.textContent, /Minhas Conquistas/);
  assert.doesNotMatch(section.textContent, /Marcos calculados|vão aparecer aqui/);
  assert.match(section.textContent, /0 XP/);
  assert.match(section.textContent, /Histórico/);
  assert.match(section.textContent, /Título antigo/);
  assert.match(section.textContent, /4 de 135/);
});

test("medalhão mantém o tamanho entre SVG, imagem e cadeado", () => {
  const { view } = makeDom(null);
  const entry = catalog.trails[0].levels[6];
  const fallback = view.renderAchievementBadge({ ...entry, badge_image: null }, { showTier: true });
  const image = view.renderAchievementBadge(entry, { showTier: true });
  const locked = view.renderAchievementBadge(null, { size: 44, locked: true });
  const unstarted = view.renderAchievementBadge({ tier: 0, icon_key: "zap" }, { showTier: true });
  const [frame, chip] = image.children;
  const center = badge => badge.children[0].children[0].children[0];
  assert.equal(fallback.dataset.size, "sm");
  assert.equal(image.dataset.size, "sm");
  assert.equal(frame.dataset.tier, "7");
  assert.equal(center(fallback).children[0].tagName, "svg");
  const art = center(image).children[0];
  assert.equal(art.src, entry.badge_image);
  assert.equal(art.alt, entry.name);
  art.replaceWith = replacement => center(image).replaceChildren(replacement);
  art.events.error();
  assert.equal(center(image).children[0].tagName, "svg");
  assert.equal(chip.textContent, "Nv. 7/7");
  assert.equal(unstarted.children[0].className, "pg-ach-medal-face");
  assert.equal(unstarted.children[0].dataset.tier, "0");
  assert.match(unstarted.textContent, /Nv\. 0\/7/);
  assert.equal(locked.dataset.size, "44");
  assert.equal(locked.children[0].dataset.tier, "locked");
  assert.match(locked.textContent, /\?/);
});

test("trilhas e secretas desbloqueadas chamam o gerador pelo mesmo modal", async () => {
  const [first, second] = catalog.trails.find(trail => trail.id === "combo").levels;
  const secret = catalog.byId.secret_early;
  const snapshot = {
    metrics: { combo: second.goal },
    unlocks: [first, second, secret].map(entry => ({ achievement_id: entry.id, xp: entry.xp }))
  };
  const generated = [];
  const { view, getDialog } = makeDom(snapshot, null, {
    generateAchievementShareCard: data => generated.push(data),
    createShareButton(generate, { label }) {
      const button = new Element("button");
      button.textContent = label;
      button.addEventListener("click", generate);
      return button;
    }
  });
  const section = view.mount(new Element("section"), { initial: snapshot, legacy: [], legacyCalculated: [] });
  const list = section.children.at(-1);
  const trailRow = list.children.find(row => row.dataset.trail === "combo");
  const actions = () => getDialog().children[0].children;
  for (const [index, step] of trailRow.children[1].children.entries()) {
    const level = [first, second][index];
    const [button] = step.children;
    const meta = button.children.at(-1);
    assert.equal(meta.children[0].textContent, "+" + level.xp + " XP");
    assert.equal(meta.children[1].children[0].children[0].attributes.d, "m9 18 6-6-6-6");
    button.click();
    assert.equal(actions().find(node => node.tagName === "h2").textContent, level.name);
    assert.equal(actions()[0].textContent, "×");
    assert.equal(actions()[0].attributes["aria-label"], "Fechar");
    assert.equal(actions().at(-1).textContent, "Continuar estudando");
    assert.equal(actions().at(-2).textContent, "Compartilhar conquista");
    actions().at(-2).click();
  }
  section.children[1].children[1].click();
  list.children.find(tile => tile.tagName === "button").click();
  actions().at(-2).click();
  assert.deepEqual(generated.map(data => [data.title, data.criteria, data.description, data.xp,
    data.imageSrc, data.isSecret, data.trailLevel]), [
    [first.name, first.condition, first.phrase, first.xp, first.badge_image, false, 1],
    [second.name, second.condition, second.phrase, second.xp, second.badge_image, false, 2],
    [secret.name, secret.condition, secret.phrase, secret.xp, secret.badge_image, true, 0]
  ]);
  view.openCelebration(catalog.byId.secret_night, null);
  assert.equal(getDialog().textContent, "Fechar");
  view.openCelebration({ ...second, tier: 0 }, null);
  assert.equal(getDialog().textContent, "Fechar");
});

test("modal de nível mantém o CTA e compartilha os dados da subida atual", () => {
  let data;
  const { celebrations, getDialog } = makeDom(null, null, {
    generateLevelUpShareCard: input => { data = input; },
    createShareButton(generate) {
      const button = new Element("button");
      button.textContent = "Compartilhar";
      button.addEventListener("click", generate);
      return button;
    }
  });
  const header = new Element("header");
  header.parentElement = new Element("div");
  celebrations.showXpLevelUp({
    previous: { level: 4, phase: "Entrada" }, current: { level: 5, phase: "Aquecimento", xp: 1250, pct: 12 },
    header, effects: false, message: "Bora manter o ritmo."
  });
  const [continueButton, shareButton] = getDialog().children[0].children.slice(-2);
  assert.equal(continueButton.textContent, "Continuar papirando");
  assert.equal(shareButton.textContent, "Compartilhar");
  shareButton.click();
  assert.equal(data.level, 5);
  assert.equal(data.phaseName, "Aquecimento");
  assert.equal(data.totalXp, 1250);
  assert.equal(data.progressPercent, 12);
  assert.equal(data.message, "Bora manter o ritmo.");
});

test("modal celebra desbloqueios em fila sem depender do banner do Feed", () => {
  const { engine, getDialog } = makeDom(null);
  const app = engine.create({ expanded: true });
  const rows = [
    { achievement_id: "cards_1", xp: 15 },
    { achievement_id: "cards_2", xp: 25 },
    { achievement_id: "cards_3", xp: 0, historical: true }
  ];
  app.announce(rows, "a");
  const first = getDialog();
  assert.match(first.textContent, /Primeiro sinal de vida/);
  assert.match(first.textContent, /\+15 XP/);
  const getFrame = dialog => dialog.children[0].children[2].children[0].children[0];
  assert.equal(getFrame(first).dataset.size, "lg");
  assert.equal(getFrame(first).dataset.tier, "1");
  assert.equal(getFrame(first).children[0].children[0].children[0].src, catalog.byId.cards_1.badge_image);
  app.announce(rows, "a");
  assert.equal(getDialog(), first);
  first.events.close();
  const second = getDialog();
  assert.match(second.textContent, /Cura do brainrot/);
  assert.equal(getFrame(second).dataset.tier, "2");
  second.events.close();
  app.announce(rows, "a");
  assert.equal(getDialog(), second);
});

test("gamification preserva sprinter apenas como histórica para quem já concluiu e adiciona conquista do Até Errar", () => {
  const { buildGamificationData } = require("../core/papiragram-gamification.js");

  const novo = buildGamificationData({
    sprintBest: 0,
    unbeatenBest: 9,
    savedCount: 3
  });
  assert.equal(novo.achievements.some(item => item.id === "sprinter"), false);
  const unbeatenLocked = novo.achievements.find(item => item.id === "unbeaten_10");
  assert.ok(unbeatenLocked);
  assert.equal(unbeatenLocked.title, "Até Errar");
  assert.equal(unbeatenLocked.desc, "10 acertos seguidos no Até Errar");
  assert.equal(unbeatenLocked.target, 10);
  assert.equal(unbeatenLocked.current, 9);
  assert.equal(unbeatenLocked.unlocked, false);

  const veterano = buildGamificationData({
    sprintBest: 15,
    unbeatenBest: 10,
    savedCount: 10
  });
  const sprinter = veterano.achievements.find(item => item.id === "sprinter");
  assert.ok(sprinter);
  assert.equal(sprinter.title, "Velocista");
  assert.equal(sprinter.unlocked, true);
  assert.equal(sprinter.historical, true);
  assert.equal(sprinter.target, 15);
  assert.equal(veterano.achievements.find(item => item.id === "unbeaten_10")?.unlocked, true);
  assert.equal(veterano.achievements.find(item => item.id === "golden_book")?.title, "Salvos");
});
