"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = readFileSync(path.join(__dirname, "../core/papiragram-achievements-client.js"), "utf8");

function openClient(storage, getAchievements) {
  const notifications = [];
  const window = {
    Papiragram: {},
    localStorage: { getItem: key => storage.get(key), setItem: (key, data) => storage.set(key, data) },
    mhPapiragramApi: { getAchievements },
    dispatchEvent: event => notifications.push(Array.from(event.added, row => row.achievement_id))
  };
  vm.runInNewContext(source, { window, CustomEvent: function (_name, { detail }) { return detail; } });
  return { client: window.Papiragram.achievementClient, notifications };
}

test("só confirma a exibição no modal e recupera desbloqueios após trocar de página", async () => {
  const storage = new Map();
  const first = { achievement_id: "cards_1", xp: 15 };
  const queued = { achievement_id: "secret_progress", xp: 50 };
  const missed = { achievement_id: "secret_personalize", xp: 50 };
  const historical = { achievement_id: "n3_1", xp: 0, historical: true };
  const firstPage = openClient(storage, async () => ({ unlocks: [] }));
  await firstPage.client.load("user");
  firstPage.client.confirmed("user", { new_achievements: [first, queued], achievement_metrics: {} });
  assert.deepEqual(firstPage.notifications, [["cards_1", "secret_progress"]]);
  firstPage.client.acknowledge("user", first.achievement_id);

  const nextPage = openClient(storage, async () => ({ unlocks: [first, queued, missed, historical] }));
  await nextPage.client.load("user");
  assert.deepEqual(nextPage.notifications, [["secret_progress", "secret_personalize"]]);
  nextPage.client.acknowledge("user", queued.achievement_id);
  nextPage.client.acknowledge("user", missed.achievement_id);
  await nextPage.client.load("user", { force: true });
  assert.equal(nextPage.notifications.length, 1);
});

test("reenvio confirmado recarrega a coleção para recuperar uma resposta perdida", async () => {
  const storage = new Map();
  const unlocks = [];
  const { client, notifications } = openClient(storage, async () => ({ unlocks: [...unlocks] }));
  await client.load("user");
  unlocks.push({ achievement_id: "cards_1", xp: 15 });
  client.confirmed("user", { success: true, idempotent_replay: true });
  await client.load("user");
  assert.deepEqual(notifications, [["cards_1"]]);
});
