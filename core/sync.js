/*
  Sincronização na nuvem (Supabase) para o progresso de estudo.

  Como funciona:
  - O sistema continua usando o localStorage (rápido e offline).
  - Esta camada observa as chaves de progresso e envia as mudanças para a tabela
    `user_state` do Supabase em segundo plano, e baixa as mudanças dos outros aparelhos.
  - Sem configuração em core/sync-config.js, tudo continua funcionando só localmente.
  - Não usa SDK externo: fala direto com a API REST e de login do Supabase.
*/
(function () {
  "use strict";

  var cfg = window.ESTUDOS_SYNC_CONFIG || {};
  var enabled = Boolean(cfg.url && cfg.anonKey);
  var BASE = enabled ? String(cfg.url).replace(/\/+$/, "") : "";

  var SYNC_KEYS = [
    "mh-estudos-library",
    "mh-estudos-history",
    "mh-estudos-progress",
    "mh-estudos-mistakes",
    "mh-estudos-notes",
    "mh-estudos-qnotes",
    "mh-estudos-qstatus",
    "mh-estudos-resolved-count"
  ];
  var SESSION_KEY = "mh-sync-session";
  var META_KEY = "mh-sync-meta";
  var DIRTY_KEY = "mh-sync-dirty";
  var LAST_KEY = "mh-sync-last";
  var AUTHERR_KEY = "mh-sync-autherror";

  var proto = Storage.prototype;
  var rawGet = proto.getItem;
  var rawSet = proto.setItem;
  var rawRemove = proto.removeItem;

  function lget(k) { try { return rawGet.call(localStorage, k); } catch (e) { return null; } }
  function lset(k, v) { try { rawSet.call(localStorage, k, v); } catch (e) {} }
  function ldel(k) { try { rawRemove.call(localStorage, k); } catch (e) {} }
  function jget(k, fallback) {
    var raw = lget(k);
    if (raw === null) return fallback;
    try { return JSON.parse(raw); } catch (e) { return fallback; }
  }
  function jset(k, v) { lset(k, JSON.stringify(v)); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var state = enabled ? "signedout" : "off";
  var lastError = "";
  var lastSync = jget(LAST_KEY, null);
  var panelMsg = "";
  var pushing = false;
  var pushTimer = null;
  var lastSyncAt = 0;

  /* ---------- estado e botão ---------- */

  function hhmm(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }

  function tipText() {
    if (state === "off") return "Sincronização desligada";
    if (state === "signedout") return "Entrar para sincronizar";
    if (state === "syncing") return "Sincronizando...";
    if (state === "error") return "Falha ao sincronizar";
    return lastSync ? "Sincronizado às " + hhmm(lastSync) : "Sincronizado";
  }

  function updateButton() {
    var btn = document.getElementById("sync-btn");
    if (!btn) return;
    btn.setAttribute("data-state", state);
    btn.setAttribute("data-tip", tipText());
    btn.setAttribute("aria-label", "Sincronização na nuvem: " + tipText());
  }

  function setState(next, err) {
    state = next;
    lastError = err || "";
    updateButton();
    try { document.dispatchEvent(new CustomEvent("mh-sync-status", { detail: { state: state } })); } catch (e) {}
    var card = document.getElementById("mh-sync-card");
    if (card) renderPanel(card);
  }

  function markSynced() {
    lastSync = new Date().toISOString();
    jset(LAST_KEY, lastSync);
    setState("ok");
  }

  /* ---------- sessão (login por link no e-mail) ---------- */

  function getSession() { return jget(SESSION_KEY, null); }

  function decodeJwt(t) {
    try {
      var p = t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      while (p.length % 4) p += "=";
      return JSON.parse(decodeURIComponent(escape(atob(p))));
    } catch (e) { return {}; }
  }

  function captureHash() {
    var h = window.location.hash || "";
    if (h.indexOf("access_token") === -1 && h.indexOf("error_description") === -1) return;
    var p = new URLSearchParams(h.replace(/^#/, ""));
    if (p.get("access_token")) {
      var jwt = decodeJwt(p.get("access_token"));
      jset(SESSION_KEY, {
        access_token: p.get("access_token"),
        refresh_token: p.get("refresh_token") || "",
        expires_at: Number(p.get("expires_at")) || Math.floor(Date.now() / 1000) + Number(p.get("expires_in") || 3600),
        user_id: jwt.sub || "",
        email: jwt.email || ""
      });
      ldel(AUTHERR_KEY);
    } else if (p.get("error_description")) {
      lset(AUTHERR_KEY, p.get("error_description").replace(/\+/g, " "));
    }
    try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) {}
  }

  async function token() {
    var s = getSession();
    if (!s || !s.user_id) return null;
    var now = Math.floor(Date.now() / 1000);
    if (s.expires_at - now > 60) return s;
    if (!s.refresh_token) { signOut(); return null; }
    var r;
    try {
      r = await fetch(BASE + "/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        headers: { apikey: cfg.anonKey, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: s.refresh_token })
      });
    } catch (e) { return null; }
    if (!r.ok) { signOut(); return null; }
    var d = await r.json();
    s.access_token = d.access_token;
    s.refresh_token = d.refresh_token || s.refresh_token;
    s.expires_at = d.expires_at || now + (d.expires_in || 3600);
    jset(SESSION_KEY, s);
    return s;
  }

  function signOut() {
    clearTimeout(pushTimer);
    ldel(SESSION_KEY);
    ldel(META_KEY);
    ldel(DIRTY_KEY);
    ldel(LAST_KEY);
    ldel(AUTHERR_KEY);
    SYNC_KEYS.forEach(function (k) { ldel(k); });
    setState(enabled ? "signedout" : "off");
  }

  async function signIn(email) {
    var back = window.location.origin + window.location.pathname;
    var r = await fetch(BASE + "/auth/v1/otp?redirect_to=" + encodeURIComponent(back), {
      method: "POST",
      headers: { apikey: cfg.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: email, create_user: true })
    });
    if (!r.ok) {
      var msg = "";
      try { var d = await r.json(); msg = d.msg || d.error_description || d.message || ""; } catch (e) {}
      throw new Error(msg || "HTTP " + r.status);
    }
  }

  /* ---------- marcação de mudanças locais ---------- */

  function markDirty(k) {
    var meta = jget(META_KEY, {});
    meta[k] = new Date().toISOString();
    jset(META_KEY, meta);
    var dirty = jget(DIRTY_KEY, []);
    if (dirty.indexOf(k) === -1) { dirty.push(k); jset(DIRTY_KEY, dirty); }
    schedulePush();
  }

  if (enabled) {
    proto.setItem = function (k) {
      rawSet.apply(this, arguments);
      if (this === window.localStorage && SYNC_KEYS.indexOf(k) !== -1) markDirty(k);
    };
    proto.removeItem = function (k) {
      rawRemove.apply(this, arguments);
      if (this === window.localStorage && SYNC_KEYS.indexOf(k) !== -1) markDirty(k);
    };
  }

  function schedulePush() {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { push(false); }, 1500);
  }

  /* ---------- mesclagem na primeira sincronização de um aparelho ---------- */

  function isPlainObject(v) { return v && typeof v === "object" && !Array.isArray(v); }

  function mergeValues(key, local, remote) {
    if (key === "mh-estudos-resolved-count") {
      return Math.max(Number(local) || 0, Number(remote) || 0);
    }
    if (Array.isArray(local) && Array.isArray(remote)) {
      var seen = {};
      var out = [];
      remote.concat(local).forEach(function (item) {
        var id = item && typeof item === "object" && item.q ? item.q : JSON.stringify(item);
        if (!seen[id]) { seen[id] = true; out.push(item); }
      });
      return out.slice(0, 200);
    }
    if (isPlainObject(local) && isPlainObject(remote)) {
      var merged = {};
      Object.keys(local).concat(Object.keys(remote)).forEach(function (k) {
        var a = local[k];
        var b = remote[k];
        if (a === undefined) merged[k] = b;
        else if (b === undefined) merged[k] = a;
        else if (isPlainObject(a) && isPlainObject(b) && typeof a.updatedAt === "number" && typeof b.updatedAt === "number") {
          merged[k] = a.updatedAt >= b.updatedAt ? a : b;
        } else if (isPlainObject(a) && isPlainObject(b) && typeof a.lastTimestamp === "number" && typeof b.lastTimestamp === "number") {
          merged[k] = a.lastTimestamp > b.lastTimestamp ? a : b;
        } else if (isPlainObject(a) && isPlainObject(b)) {
          merged[k] = mergeValues(key, a, b);
        } else {
          merged[k] = b;
        }
      });
      return merged;
    }
    return remote;
  }

  /* ---------- envio e recebimento ---------- */

  async function push(keepalive) {
    if (!enabled || pushing) return;
    var dirty = jget(DIRTY_KEY, []);
    if (!dirty.length) return;
    var s = await token();
    if (!s) return;
    pushing = true;
    var meta = jget(META_KEY, {});
    var sent = {};
    var rows = dirty.map(function (k) {
      var raw = lget(k);
      var val = null;
      if (raw !== null) { try { val = JSON.parse(raw); } catch (e) { val = raw; } }
      sent[k] = meta[k];
      return { user_id: s.user_id, key: k, value: val, updated_at: meta[k] || new Date().toISOString() };
    });
    try {
      var r = await fetch(BASE + "/rest/v1/user_state?on_conflict=user_id,key", {
        method: "POST",
        keepalive: Boolean(keepalive),
        headers: {
          apikey: cfg.anonKey,
          Authorization: "Bearer " + s.access_token,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal"
        },
        body: JSON.stringify(rows)
      });
      if (!r.ok) throw new Error("HTTP " + r.status);
      var curMeta = jget(META_KEY, {});
      jset(DIRTY_KEY, jget(DIRTY_KEY, []).filter(function (k) { return curMeta[k] !== sent[k]; }));
      markSynced();
    } catch (e) {
      setState("error", String((e && e.message) || e));
    }
    pushing = false;
  }

  async function pull() {
    var s = await token();
    if (!s) return false;
    var r = await fetch(BASE + "/rest/v1/user_state?select=key,value,updated_at", {
      headers: { apikey: cfg.anonKey, Authorization: "Bearer " + s.access_token }
    });
    if (!r.ok) throw new Error("HTTP " + r.status);
    var rows = await r.json();
    var remote = {};
    rows.forEach(function (x) { remote[x.key] = x; });

    var meta = jget(META_KEY, {});
    var dirty = jget(DIRTY_KEY, []);
    var changed = false;
    function addDirty(k) { if (dirty.indexOf(k) === -1) dirty.push(k); }

    SYNC_KEYS.forEach(function (k) {
      var rem = remote[k];
      var raw = lget(k);
      var lm = meta[k];

      if (!rem) {
        if (raw !== null) {
          if (!lm) meta[k] = new Date().toISOString();
          addDirty(k);
        }
        return;
      }

      if (!lm) {
        if (rem.value === null) {
          if (raw !== null) { meta[k] = new Date().toISOString(); addDirty(k); }
          else meta[k] = rem.updated_at;
          return;
        }
        if (raw === null) {
          lset(k, JSON.stringify(rem.value));
          meta[k] = rem.updated_at;
          changed = true;
          return;
        }
        var local;
        try { local = JSON.parse(raw); } catch (e) { local = raw; }
        var mraw = JSON.stringify(mergeValues(k, local, rem.value));
        if (mraw !== raw) { lset(k, mraw); changed = true; }
        meta[k] = new Date().toISOString();
        addDirty(k);
        return;
      }

      var remTime = new Date(rem.updated_at).getTime();
      var locTime = new Date(lm).getTime();
      if (remTime > locTime) {
        if (rem.value === null) ldel(k);
        else lset(k, JSON.stringify(rem.value));
        meta[k] = rem.updated_at;
        changed = true;
      } else if (locTime > remTime) {
        addDirty(k);
      }
    });

    jset(META_KEY, meta);
    jset(DIRTY_KEY, dirty);
    return changed;
  }

  function afterPull() {
    try { document.dispatchEvent(new CustomEvent("mh-sync-pulled")); } catch (e) {}
    var el = document.documentElement;
    if (el && el.hasAttribute("data-sync-autoreload")) {
      var last = Number(sessionStorage.getItem("mh-sync-reloaded") || "0");
      if (Date.now() - last > 15000) {
        sessionStorage.setItem("mh-sync-reloaded", String(Date.now()));
        window.location.reload();
      }
    }
  }

  async function syncNow() {
    if (!enabled || !getSession()) return;
    setState("syncing");
    try {
      var changed = await pull();
      await push(false);
      lastSyncAt = Date.now();
      if (state !== "error") markSynced();
      if (changed) afterPull();
    } catch (e) {
      setState("error", String((e && e.message) || e));
    }
  }

  /* ---------- painel de login e status ---------- */

  function closePanel() {
    var bd = document.getElementById("mh-sync-panel");
    if (bd) bd.remove();
    panelMsg = "";
  }

  function renderPanel(card) {
    var s = getSession();
    var authErr = lget(AUTHERR_KEY);
    var h = '<div class="mh-row" style="justify-content:space-between;align-items:center">' +
      '<h2 class="mh-h2">Sincronização na nuvem</h2>' +
      '<button type="button" class="mh-btn mh-btn--quiet mh-btn--sm" data-act="close">Fechar</button></div>';

    if (!enabled) {
      h += '<div class="mh-notice mh-notice--neutral"><div class="mh-notice__body"><span>' +
        'A sincronização ainda não foi configurada. Seus dados continuam salvos só neste navegador. ' +
        'Para ligar, siga o passo a passo em <strong>docs/supabase.md</strong> e preencha <strong>core/sync-config.js</strong>.' +
        '</span></div></div>';
    } else if (!s) {
      h += '<p class="mh-hint" style="margin:0">Digite seu e-mail para receber um link de acesso. Abra o link neste mesmo aparelho e a sincronização liga sozinha.</p>' +
        '<div class="mh-field"><label class="mh-label" for="mh-sync-email">E-mail</label>' +
        '<input id="mh-sync-email" class="mh-input" type="email" placeholder="voce@exemplo.com" autocomplete="email" /></div>' +
        '<button type="button" class="mh-btn mh-btn--primary" data-act="send">Enviar link de acesso</button>';
      if (authErr) h += '<div class="mh-notice mh-notice--danger"><div class="mh-notice__body">' + esc(authErr) + '</div></div>';
    } else {
      h += '<p style="margin:0;font-size:14px">Conectado como <strong>' + esc(s.email || "sua conta") + '</strong>.</p>' +
        '<p class="mh-hint" style="margin:0">' + esc(tipText()) + (lastError ? " (" + esc(lastError) + ")" : "") + '</p>' +
        '<div class="mh-actions"><button type="button" class="mh-btn mh-btn--primary mh-btn--sm" data-act="sync">Sincronizar agora</button>' +
        '<button type="button" class="mh-btn mh-btn--secondary mh-btn--sm" data-act="out">Sair</button></div>';
    }
    if (panelMsg) h += '<div class="mh-notice"><div class="mh-notice__body">' + esc(panelMsg) + '</div></div>';
    card.innerHTML = h;
  }

  function openPanel() {
    closePanel();
    var bd = document.createElement("div");
    bd.id = "mh-sync-panel";
    bd.style.cssText = "position:fixed;top:0;right:0;bottom:0;left:0;z-index:70;background:var(--overlay);display:flex;align-items:center;justify-content:center;padding:16px;";
    var card = document.createElement("div");
    card.id = "mh-sync-card";
    card.className = "mh-card mh-stack";
    card.style.cssText = "width:100%;max-width:420px;";
    bd.appendChild(card);
    document.body.appendChild(bd);
    renderPanel(card);

    bd.addEventListener("click", async function (e) {
      if (e.target === bd) { closePanel(); return; }
      var act = e.target && e.target.getAttribute && e.target.getAttribute("data-act");
      if (act === "close") closePanel();
      else if (act === "sync") syncNow();
      else if (act === "out") { signOut(); window.location.reload(); }
      else if (act === "send") {
        var input = document.getElementById("mh-sync-email");
        var email = input ? input.value.trim() : "";
        if (!email) { panelMsg = "Digite um e-mail válido."; renderPanel(card); return; }
        panelMsg = "Enviando...";
        renderPanel(card);
        try {
          await signIn(email);
          panelMsg = "Link enviado para " + email + ". Abra o e-mail neste aparelho e toque no link.";
        } catch (err) {
          panelMsg = "Não foi possível enviar: " + ((err && err.message) || err);
        }
        renderPanel(card);
      }
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && document.getElementById("mh-sync-panel")) closePanel();
  });

  /* ---------- inicialização ---------- */

  function init() {
    captureHash();
    var btn = document.getElementById("sync-btn");
    if (btn) btn.addEventListener("click", openPanel);
    if (enabled && getSession()) { state = "ok"; }
    updateButton();
    if (enabled && getSession()) syncNow();
  }

  if (enabled) {
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") push(true);
      else if (Date.now() - lastSyncAt > 15000) syncNow();
    });
    window.addEventListener("pagehide", function () { push(true); });
    window.addEventListener("online", function () { syncNow(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.mhSync = {
    enabled: enabled,
    syncNow: syncNow,
    openPanel: openPanel,
    signOut: signOut,
    signIn: signIn,
    _mergeValues: mergeValues
  };
})();
