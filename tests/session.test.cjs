const assert = require("node:assert/strict");
const fs = require("node:fs");
const { test } = require("node:test");
const vm = require("node:vm");

test("falha na gravação do progresso mantém sessão e evita recarregar", () => {
  let blocked = true;
  let reloads = 0;
  class Storage {
    constructor() { this.data = new Map(); }
    getItem(key) { return this.data.get(key) ?? null; }
    removeItem(key) { this.data.delete(key); }
    setItem(key, value) {
      if (blocked && key.startsWith("mh-sync-papiragram-outbox:")) throw Error("quota");
      this.data.set(key, value);
    }
  }
  const localStorage = new Storage();
  localStorage.setItem("mh-sync-session", JSON.stringify({ user_id: "student", access_token: "test" }));
  localStorage.setItem("mh-estudos-papiragram-saved", JSON.stringify(["card"]));
  const window = { location: { reload() { reloads++; } } };
  const document = { readyState: "loading", addEventListener() {}, getElementById() { return null; } };
  vm.runInNewContext(fs.readFileSync("core/sync.js", "utf8"), { window, document, Storage, localStorage, clearTimeout });
  assert.equal(window.mhSync.signOutAndReload(), false);
  assert.equal(window.mhSync.getSessionUserId(), "student");
  assert.deepEqual(JSON.parse(localStorage.getItem("mh-estudos-papiragram-saved")), ["card"]);
  assert.equal(reloads, 0);

  blocked = false;
  assert.equal(window.mhSync.signOutAndReload(), true);
  assert.equal(window.mhSync.getSessionUserId(), null);
  assert.ok(localStorage.getItem("mh-sync-papiragram-outbox:student"));
  assert.equal(reloads, 1);
});
