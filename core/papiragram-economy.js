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
  window.mhPapiragramUi.bindSubpageChrome?.();
  const list = store.querySelector("#pg-store-list");
  const status = store.querySelector("#pg-store-status");
  const balance = store.querySelector("#pg-store-balance");
  let items = [];
  let inventory = [];

  function itemIcon(category, code) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "20");
    svg.setAttribute("height", "20");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const paths = code === "streak_freeze" || category === "protecao"
      ? [["path", { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" }]]
      : code === "double_xp_15m" || category === "boost"
      ? [["path", { d: "M13 2 3 14h9l-1 8 10-12h-9l1-8z" }]]
      : code === "frame_gold"
      ? [["circle", { cx: "12", cy: "12", r: "9" }], ["circle", { cx: "12", cy: "10", r: "3" }], ["path", { d: "M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662" }]]
      : [["circle", { cx: "12", cy: "8", r: "6" }], ["path", { d: "M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" }]];
    for (const [tag, attrs] of paths) {
      const node = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      svg.append(node);
    }
    return svg;
  }

  function categoryLabel(category) {
    if (category === "protecao") return "Proteção";
    if (category === "boost") return "Bônus";
    if (category === "cosmetico") return "Cosmético";
    return category || "Item";
  }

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
    const hint = store.querySelector(".pg-balance-hint");
    if (hint) {
      const shields = format(profile.streak_freeze_count || 0);
      hint.textContent = shields + (Number(profile.streak_freeze_count) === 1 ? " escudo ativo" : " escudos ativos") + " · Ganhe moedas abrindo o Cofre após seus lotes.";
    }
    list.replaceChildren();
    if (!items.length) {
      list.append(element("p", "A loja está sem itens disponíveis."));
      return;
    }

    const groups = [
      { title: "Proteções e Boosts", rows: items.filter(it => it.category !== "cosmetico") },
      { title: "Visual nas Ligas", rows: items.filter(it => it.category === "cosmetico") }
    ].filter(g => g.rows.length);

    for (const grp of groups) {
      list.append(element("h2", grp.title, "pg-store-section-lbl"));
      const card = element("div", null, "pg-store-list-card");
      for (const item of grp.rows) {
        const owned = inventory.filter(row => row.item_id === item.id);
        const quantity = owned.reduce((sum, row) => sum + row.quantity, 0);
        const equipped = owned.some(row => row.is_equipped);
        const row = element("article", null, "pg-store-row");

        const head = element("div", null, "pg-store-head");
        const icoBox = element("span", null, "pg-store-ico");
        if (item.category) icoBox.dataset.cat = item.category;
        icoBox.append(itemIcon(item.category, item.code));

        const titleWrap = element("div", null, "pg-store-title-wrap");
        const titleRow = element("div", null, "pg-store-title-row");
        titleRow.append(element("h2", item.name));
        if (equipped) titleRow.append(element("span", "Em uso", "pg-challenge-pill is-open"));
        titleWrap.append(titleRow, element("p", item.description, "pg-store-desc"));
        head.append(icoBox, titleWrap);

        const foot = element("div", null, "pg-store-foot");
        const maxQty = item.max_quantity != null ? item.max_quantity : 0;
        const stockText = maxQty > 0 ? ("Mochila: " + format(quantity) + "/" + format(maxQty)) : (format(quantity) + " na mochila");
        foot.append(element("span", stockText, "pg-store-stock"));

        const actions = element("div", null, "pg-store-actions");
        if (quantity > 0 && ["moldura", "titulo", "frame", "title"].includes(item.slot)) {
          const equip = element("button", equipped ? "Equipado" : "Equipar", "pg-pill-btn");
          equip.type = "button";
          equip.disabled = equipped || busy;
          equip.addEventListener("click", () => act(item, "equip"));
          actions.append(equip);
        }
        const noCoins = Number(profile.coins || 0) < Number(item.price_coins || 0);
        const maxed = item.max_quantity != null && quantity >= item.max_quantity;
        const buyLabel = maxed ? "Máximo" : noCoins ? format(item.price_coins) + " moedas" : format(item.price_coins) + " moedas";
        const buy = element("button", buyLabel, "ig-demo-btn");
        buy.type = "button";
        buy.disabled = busy || maxed || noCoins;
        buy.addEventListener("click", () => act(item, "buy"));
        actions.append(buy);
        foot.append(actions);

        row.append(head, foot);
        card.append(row);
      }
      list.append(card);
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
      status.textContent = "";
      const auth = error.code === "AUTH_REQUIRED";
      const empty = element("section", null, "pg-empty-panel");
      const ring = element("div", null, "pg-empty-panel-ring");
      const inner = element("div", null, "pg-empty-panel-in");
      inner.append(itemIcon("boost", "double_xp_15m"));
      ring.append(inner);
      const cta = element("button", auth ? "Entrar na conta" : "Tentar de novo", "ig-demo-btn");
      cta.type = "button";
      cta.addEventListener("click", auth ? window.mhSync.openPanel : start);
      empty.append(ring, element("h2", auth ? "Entre para abrir a Loja" : "A loja não carregou"),
        element("p", auth ? "Suas moedas, escudos e itens equipados ficam salvos na sua conta." : (error.message || "Tente novamente em alguns segundos.")), cta);
      list.replaceChildren(empty);
    }
  }

  document.addEventListener("mh-auth-changed", start);
  start();
})();
