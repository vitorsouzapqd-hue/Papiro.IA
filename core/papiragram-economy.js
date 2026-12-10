(function () {
  "use strict";

  const api = window.mhPapiragramApi;
  const { element, button, localDate, httpsUrl, computeLevel } = window.mhPapiragramUi;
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
    if (value && window.Papiragram?.state?.setProfile) {
      window.Papiragram.state.setProfile(value);
      window.Papiragram.state.invalidate?.();
    }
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

  window.Papiragram?.state?.on?.("profile:changed", next => {
    if (next && (!profile || next.user_id === profile.user_id)) readyProfile(next);
  });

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
  const vaultLbl = store.querySelector("#pg-vault-meter-lbl");
  const vaultPct = store.querySelector("#pg-vault-meter-pct");
  const vaultFill = store.querySelector("#pg-vault-meter-fill");
  const vaultTrack = store.querySelector(".pg-meter-track");
  const TITLE_NAMES = {
    title_concurseiro_raiz: "Concurseiro Raiz",
    title_terror_banca: "Terror da Banca"
  };
  let items = [];
  let inventory = [];
  let previewCode = null;
  let vaultCount = 0;

  function itemIcon(category, code, size = 20) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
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

  function shortTileDesc(item) {
    if (item.code === "streak_freeze") return "Protege sua ofensiva se um dia apertar.";
    if (item.code === "double_xp_15m") return "Multiplica seu XP por 2x durante 15 min.";
    return item.description || "Vantagem especial no treino.";
  }

  function titleLabel(code) {
    if (!code) return "";
    return Object.hasOwn(TITLE_NAMES, code) ? TITLE_NAMES[code] : code;
  }

  function renderVaultMeter() {
    if (!vaultLbl || !vaultPct || !vaultFill || !profile) return;
    const today = localDate();
    const opened = profile.last_vault_opened_date === today;
    const count = opened ? 30 : Math.min(30, vaultCount);
    const pct = Math.round((count / 30) * 100);
    if (opened) {
      vaultLbl.textContent = "Cofre do Papiro aberto hoje (30/30)";
      vaultPct.textContent = "100%";
      vaultFill.className = "pg-meter-fill is-ok";
    } else if (count >= 30) {
      vaultLbl.textContent = "Cofre liberado · abra no topo do feed!";
      vaultPct.textContent = "100%";
      vaultFill.className = "pg-meter-fill is-ok";
    } else {
      const missing = 30 - count;
      vaultLbl.textContent = "Faltam " + format(missing) + (missing === 1 ? " questão" : " questões") + " no Para Você para abrir o Cofre diário";
      vaultPct.textContent = format(count) + "/30";
      vaultFill.className = "pg-meter-fill is-warn";
    }
    vaultFill.style.width = pct + "%";
    vaultTrack?.setAttribute("aria-valuenow", String(count));
  }

  async function updateVaultMeter() {
    if (!profile || !vaultLbl) return;
    const today = localDate();
    if (profile.last_vault_opened_date === today) {
      vaultCount = 30;
      renderVaultMeter();
      return;
    }
    try {
      const since = new Date(Date.now() - 27 * 3600000);
      let count = 0;
      for (let offset = 0; count < 30; offset += 100) {
        const rows = await api.listForYouQuestionsSince(since, { offset });
        count += rows.filter(row => localDate(undefined, new Date(row.answered_at)) === today).length;
        if (rows.length < 100) break;
      }
      vaultCount = Math.min(30, count);
      renderVaultMeter();
    } catch { renderVaultMeter(); }
  }

  function buildPreviewCard(cosmetics) {
    const card = element("section", null, "pg-preview-card");
    card.setAttribute("aria-label", "Prévia no Ranking");
    const previewItem = cosmetics.find(item => item.code === previewCode) || null;
    const previewFrame = previewItem?.slot === "moldura" || previewItem?.slot === "frame" || previewItem?.code === "frame_gold"
      ? previewItem.code
      : profile.equipped_frame;
    const previewTitle = previewItem && (previewItem.slot === "titulo" || previewItem.slot === "title" || previewItem.code.startsWith("title_"))
      ? previewItem.code
      : profile.equipped_title;

    const kicker = element("div", null, "pg-preview-kicker");
    kicker.append(
      element("span", "Prévia no Ranking"),
      element("span", previewItem ? "Testando: " + previewItem.name : "Toque num item abaixo")
    );

    const row = element("div", null, "pg-preview-row");
    const pos = element("span", "1º", "pg-league-pos");
    const portrait = element("span", null, "pg-league-avatar is-toned" + (previewFrame ? " is-framed" : ""));
    const avatarUrl = httpsUrl?.(profile.avatar_url);
    if (avatarUrl) {
      const img = document.createElement("img");
      img.src = avatarUrl;
      img.alt = "";
      portrait.append(img);
    } else {
      const name = (profile.display_name || "Você").trim();
      const parts = name.split(/\s+/);
      const initials = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2);
      portrait.textContent = initials.toUpperCase();
    }

    const user = element("div", null, "pg-league-user");
    const nameLine = element("div", null, "pg-league-name-line");
    nameLine.append(element("strong", (profile.display_name || "Concurseiro") + " (você)"));
    if (computeLevel) {
      const lvl = computeLevel(profile.total_xp ?? profile.weekly_xp ?? 0).level;
      nameLine.append(element("span", "Nv. " + format(lvl), "pg-league-lvl"));
    }
    user.append(nameLine);
    const titleStr = [titleLabel(previewTitle), profile.equipped_badge].filter(Boolean).join(" · ");
    user.append(element("small", titleStr || "Sem título equipado"));

    const xp = element("strong", format(profile.weekly_xp ?? profile.total_xp ?? 0) + " XP", "pg-league-xp");
    row.append(pos, portrait, user, xp);
    card.append(kicker, row);
    return card;
  }

  async function refresh() {
    const [latest, records, catalog] = await Promise.all([api.getProfile(), api.listInventory(), api.listStoreItems()]);
    if (!latest) throw new Error("Seu perfil ainda não apareceu.");
    readyProfile(latest);
    inventory = records;
    items = catalog.filter(item => storeCodes.includes(item.code));
    render();
    updateVaultMeter();
  }

  function render() {
    balance.textContent = format(profile.coins) + " moedas";
    const hint = store.querySelector(".pg-balance-hint");
    if (hint) {
      const shields = format(profile.streak_freeze_count || 0);
      hint.textContent = shields + (Number(profile.streak_freeze_count) === 1 ? " escudo ativo" : " escudos ativos") + " · +25 moedas ao abrir o Cofre diário.";
    }
    renderVaultMeter();
    list.replaceChildren();
    if (!items.length) {
      list.append(element("p", "A loja está sem itens disponíveis."));
      return;
    }

    const protections = items.filter(it => it.category !== "cosmetico");
    const cosmetics = items.filter(it => it.category === "cosmetico");

    if (protections.length) {
      list.append(element("h2", "Proteções e Boosts", "pg-store-section-lbl"));
      const grid = element("div", null, "pg-store-grid-2");
      for (const item of protections) {
        const owned = inventory.filter(row => row.item_id === item.id);
        const quantity = owned.reduce((sum, row) => sum + row.quantity, 0);
        const maxQty = item.max_quantity != null ? item.max_quantity : 0;
        const badgeText = maxQty > 0 ? (format(quantity) + "/" + format(maxQty)) : (format(quantity) + " un.");
        const noCoins = Number(profile.coins || 0) < Number(item.price_coins || 0);
        const maxed = item.max_quantity != null && quantity >= item.max_quantity;

        const tile = element("article", null, "pg-store-tile");
        tile.append(element("span", badgeText, "pg-store-tile-badge"));

        const icoBox = element("div", null, "pg-store-tile-ico");
        if (item.category) icoBox.dataset.cat = item.category;
        icoBox.append(itemIcon(item.category, item.code, 26));

        const copy = element("div", null, "pg-store-tile-copy");
        const descLine = shortTileDesc(item) + (noCoins && !maxed ? " (" + format(item.price_coins) + " moedas)" : "");
        copy.append(element("h2", item.name), element("p", descLine));

        const buyLabel = maxed ? "Máximo" : noCoins ? "Saldo insuficiente" : "Comprar · " + format(item.price_coins);
        const buy = element("button", buyLabel, "ig-demo-btn");
        buy.type = "button";
        buy.disabled = busy || maxed || noCoins;
        buy.addEventListener("click", () => act(item, "buy"));

        tile.append(icoBox, copy, buy);
        grid.append(tile);
      }
      list.append(grid);
    }

    if (cosmetics.length) {
      list.append(element("h2", "Visual nas Ligas", "pg-store-section-lbl"));
      list.append(buildPreviewCard(cosmetics));
      const card = element("div", null, "pg-store-list-card");
      for (const item of cosmetics) {
        const owned = inventory.filter(row => row.item_id === item.id);
        const quantity = owned.reduce((sum, row) => sum + row.quantity, 0);
        const equipped = owned.some(row => row.is_equipped);
        const noCoins = Number(profile.coins || 0) < Number(item.price_coins || 0);
        const isPreview = previewCode === item.code;

        const row = element("article", null, "pg-store-row" + (isPreview ? " is-previewing" : ""));
        row.addEventListener("click", () => {
          previewCode = previewCode === item.code ? null : item.code;
          render();
        });

        const head = element("div", null, "pg-store-head");
        const icoBox = element("span", null, "pg-store-ico");
        icoBox.dataset.cat = "cosmetico";
        icoBox.append(itemIcon(item.category, item.code, 22));

        const titleWrap = element("div", null, "pg-store-title-wrap");
        const titleRow = element("div", null, "pg-store-title-row");
        titleRow.append(element("h2", item.name));
        if (equipped) titleRow.append(element("span", "Equipado", "pg-challenge-pill is-open"));
        else if (quantity > 0) titleRow.append(element("span", "Na mochila", "pg-challenge-pill"));
        titleWrap.append(titleRow, element("p", item.description, "pg-store-desc"));
        head.append(icoBox, titleWrap);

        const foot = element("div", null, "pg-store-foot");
        const leftText = quantity > 0
          ? (equipped ? "Ativo no seu perfil das ligas" : "Toque para testar ou equipar")
          : format(item.price_coins) + " moedas";
        foot.append(element("span", leftText, "pg-store-stock"));

        const actions = element("div", null, "pg-store-actions");
        if (quantity > 0 && ["moldura", "titulo", "frame", "title"].includes(item.slot)) {
          const equip = element("button", equipped ? "Equipado" : "Equipar", "pg-pill-btn" + (equipped ? " is-equipped" : ""));
          equip.type = "button";
          equip.disabled = equipped || busy;
          equip.addEventListener("click", event => {
            event.stopPropagation();
            previewCode = item.code;
            act(item, "equip");
          });
          actions.append(equip);
        } else {
          const buyLabel = noCoins ? "Saldo insuficiente" : "Comprar · " + format(item.price_coins);
          const buy = element("button", buyLabel, noCoins ? "pg-pill-btn" : "ig-demo-btn");
          buy.type = "button";
          buy.disabled = busy || noCoins;
          buy.addEventListener("click", event => {
            event.stopPropagation();
            previewCode = item.code;
            act(item, "buy");
          });
          actions.append(buy);
        }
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
