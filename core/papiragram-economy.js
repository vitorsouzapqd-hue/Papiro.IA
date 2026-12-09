(function () {
  "use strict";

  const api = window.mhPapiragramApi;
  const { element, button, localDate } = window.mhPapiragramUi;
  const store = document.getElementById("pg-store");
  const vault = document.getElementById("pg-vault");
  const boost = document.getElementById("pg-xp-boost");
  const rewardStatus = document.getElementById("pg-vault-status");
  const storeCodes = ["streak_freeze", "double_xp_15m", "frame_gold", "title_concurseiro_raiz", "title_terror_banca"];
  const format = value => Number(value ?? 0).toLocaleString("pt-BR");
  let profile;
  let busy = false;
  let checkingVault = false;
  let vaultDirty = false;
  let timer;

  function profileEvent(value) {
    document.dispatchEvent(new CustomEvent("papiragram:economy-updated", { detail: value }));
  }

  function updateBoost() {
    if (!boost) return;
    const seconds = Math.max(0, Math.ceil((Date.parse(profile?.double_xp_until) - Date.now()) / 1000)) || 0;
    boost.hidden = !seconds;
    boost.textContent = seconds ? "XP em dobro · " + Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0") : "";
    if (!seconds) { clearInterval(timer); timer = null; }
  }

  function readyProfile(value) {
    profile = value;
    updateBoost();
    if (!boost?.hidden && boost && !timer) timer = setInterval(updateBoost, 1000);
  }

  async function checkVault() {
    if (!vault || !profile) return;
    vaultDirty = true;
    if (checkingVault) return;
    checkingVault = true;
    try {
      while (vaultDirty) {
        vaultDirty = false;
        const today = localDate();
        if (profile.last_vault_opened_date === today) { vault.hidden = true; continue; }
        const since = new Date(Date.now() - 27 * 3600000);
        let count = 0;
        for (let offset = 0; count < 30; offset += 100) {
          const rows = await api.listForYouQuestionsSince(since, { offset });
          count += rows.filter(row => localDate(undefined, new Date(row.answered_at)) === today).length;
          if (rows.length < 100) break;
        }
        vault.hidden = count < 30;
        if (count >= 30 && !rewardStatus.textContent) rewardStatus.textContent = "Três lotes na conta. Abre o cofre antes que o fiscal passe.";
      }
    } catch (error) { /* A próxima resposta ou retorno à tela tenta de novo. */ }
    finally { checkingVault = false; }
  }

  vault?.addEventListener("click", async () => {
    if (busy || vault.hidden) return;
    busy = true;
    vault.disabled = true;
    try {
      const result = await api.openPapiroVault();
      if (result.success !== true) {
        rewardStatus.textContent = result.error || "O Cofre ainda não abriu. Tenta de novo.";
        if (["VAULT_ALREADY_OPENED", "VAULT_LOCKED"].includes(result.code)) vault.hidden = true;
        return;
      }
      vault.hidden = true;
      const latest = await api.getProfile();
      if (latest) { readyProfile(latest); profileEvent(latest); }
      const confirmed = latest?.coins === result.coins && latest?.freeze_fragments === result.freeze_fragments;
      rewardStatus.textContent = confirmed ? "+" + format(result.coins_awarded) + " moedas · +" +
        format(result.freeze_fragments_awarded) + " fragmento de congelamento" :
        "O Cofre abriu. O perfil ainda não confirmou as recompensas.";
    } catch (error) {
      rewardStatus.textContent = "Não consegui conferir o Cofre. Atualize o saldo antes de tentar de novo.";
      await checkVault();
    } finally { busy = false; vault.disabled = false; }
  });

  document.addEventListener("papiragram:profile-ready", event => {
    readyProfile(event.detail);
    checkVault();
  });
  document.addEventListener("papiragram:question-recorded", event => {
    if (event.detail.feedSource === "for_you") checkVault();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") { updateBoost(); checkVault(); }
  });

  if (!store) return;
  const list = store.querySelector("#pg-store-list");
  const status = store.querySelector("#pg-store-status");
  const balance = store.querySelector("#pg-store-balance");
  let items = [];
  let inventory = [];

  async function refresh() {
    const [latest, records, catalog] = await Promise.all([api.getProfile(), api.listInventory(), api.listStoreItems()]);
    if (!latest) throw new Error("Seu perfil ainda não apareceu.");
    readyProfile(latest);
    inventory = records;
    items = catalog.filter(item => storeCodes.includes(item.code));
    render();
  }

  function render() {
    balance.textContent = format(profile.coins) + " moedas";
    list.replaceChildren();
    if (!items.length) list.append(element("p", "A loja está sem itens disponíveis."));
    for (const item of items) {
      const owned = inventory.filter(row => row.item_id === item.id);
      const quantity = owned.reduce((sum, row) => sum + row.quantity, 0);
      const equipped = owned.some(row => row.is_equipped);
      const tile = element("article", null, "pg-community-card");
      tile.append(element("h2", item.name), element("p", item.description),
        element("p", format(quantity) + " no inventário" + (item.max_quantity == null ? "" : " · Limite " + format(item.max_quantity))));
      if (quantity > 0 && ["moldura", "titulo"].includes(item.slot)) {
        const equip = button(equipped ? "Equipado" : "Equipar", () => act(item, "equip"));
        equip.disabled = equipped || busy;
        tile.append(equip);
      }
      const buy = button("Comprar por " + format(item.price_coins) + " moedas", () => act(item, "buy"), true);
      buy.disabled = busy || (item.max_quantity != null && quantity >= item.max_quantity);
      if (buy.disabled && !busy) buy.textContent = "Limite do inventário atingido";
      tile.append(buy);
      list.append(tile);
    }
  }

  async function act(item, action) {
    if (busy) return;
    busy = true;
    render();
    status.textContent = action === "buy" ? "Confirmando compra…" : "Equipando item…";
    try {
      if (action === "equip") {
        await api.equipCosmetic(item);
        await refresh();
        status.textContent = item.name + " equipado.";
      } else {
        const result = await api.purchaseStoreItem(item.code);
        if (!result.success) throw new Error(result.error || "A compra não foi confirmada.");
        await refresh();
        status.textContent = profile.coins === result.remaining_coins ? item.name + " está no seu inventário." :
          "O item foi registrado. O perfil ainda não confirmou o novo saldo.";
      }
    } catch (error) {
      status.textContent = error.message || "A ação não foi confirmada. Confira seu inventário.";
      if (error.status !== undefined || error instanceof TypeError) await refresh().catch(() => {});
    } finally { busy = false; render(); }
  }

  async function start() {
    status.textContent = "Buscando a loja…";
    try { await refresh(); status.textContent = ""; }
    catch (error) {
      status.textContent = error.code === "AUTH_REQUIRED" ? "Entre na conta para abrir a loja." : (error.message || "A loja não abriu.");
      list.replaceChildren(button(error.code === "AUTH_REQUIRED" ? "Entrar na conta" : "Tentar de novo",
        error.code === "AUTH_REQUIRED" ? window.mhSync.openPanel : start, true));
    }
  }

  document.addEventListener("mh-auth-changed", start);
  start();
})();
