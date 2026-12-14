const assert = require("node:assert/strict");
const fs = require("node:fs");
const { test } = require("node:test");
const vm = require("node:vm");

test("desafio preserva a resposta, avança a degustação e restaura a sessão", async () => {
  const storage = new Map();
  const sessionStorage = {
    getItem: key => storage.get(key),
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key)
  };
  const window = { Papiragram: {} };
  vm.runInNewContext(fs.readFileSync("core/papiragram-guest.js", "utf8"), { window, sessionStorage });
  const challengeCard = { id: "first", card_type: "question", content_payload: { gabarito: "A" } };
  const seriesCard = { id: "second", card_type: "question", content_payload: { gabarito: "B" } };
  const state = {};
  const authModals = [];
  window.Papiragram.auth = { openAuthModal(opts) { authModals.push(opts); } };
  let finish;
  function element(tag, text, className) { return { tag, textContent: text || "", className: className || "", style: {}, append() {} }; }
  const options = {
    api: { async listGuestMiniSeriesQuestions() { return [seriesCard]; } },
    study: {}, state, element,
    app: { classList: { remove() {} } },
    controls: { replaceChildren() {} },
    storiesBar: {},
    number: String,
    ICONS: { trophy() {} },
    button(text, onClick) { return { textContent: text, onClick, className: "", classList: { add() {} } }; },
    enterGuestMode() {},
    setGuestChallengeBodyClass() {},
    async resolveIncomingChallenge() { return { card: challengeCard, challenge: { senderHit: "1" } }; },
    updateHUD() {},
    showCurrentCard() {},
    renderEmptyState(data) { finish = data; }
  };
  const guest = window.Papiragram.guest.create(options);
  await guest.openGuestChallenge(null);
  assert.equal(state.current.card.id, challengeCard.id);
  state.current.resolved = true;
  state.current.chosen = "A";
  guest.recordGuestAnswer(state.current, true);
  guest.recordGuestAnswer(state.current, true);
  await guest.startGuestMiniSeries(state.current);
  assert.equal(state.current.card.id, seriesCard.id);
  state.current.resolved = true;
  state.current.chosen = "C";
  guest.recordGuestAnswer(state.current, false);
  guest.advanceGuestFlow(state.current);
  assert.equal(finish.metrics[0][0], "1/2");
  assert.equal(finish.actions[0].textContent, "Criar conta grátis");
  assert.equal(finish.actions[1].textContent, "Já tenho conta · Entrar");
  finish.actions[0].onClick();
  finish.actions[1].onClick();
  assert.equal(JSON.stringify(authModals), JSON.stringify([
    { initialTab: "signup", closable: true },
    { initialTab: "login", closable: true }
  ]));
  const restored = window.Papiragram.guest.create(options).readGuestSession();
  assert.equal(restored.stage, "finish");
  assert.equal(restored.answers.length, 2);
});
