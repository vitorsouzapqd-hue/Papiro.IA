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
    "mh-estudos-resolved-count",
    "mh-estudos-daily"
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

  function decodeOAuthErr(raw) {
    var txt = String(raw || "").replace(/\+/g, " ");
    try { txt = decodeURIComponent(txt); } catch (e) {}
    return txt;
  }

  function captureHash() {
    var h = window.location.hash || "";
    var q = window.location.search || "";
    var src = (h.indexOf("access_token") !== -1 || h.indexOf("error") !== -1) ? h : q;
    if (src.indexOf("access_token") === -1 && src.indexOf("error") === -1) return;
    var p = new URLSearchParams(src.replace(/^[#?]/, ""));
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
    } else if (p.get("error_description") || p.get("error")) {
      lset(AUTHERR_KEY, decodeOAuthErr(p.get("error_description") || p.get("error")));
    }
    try {
      var cleanSearch = (src === q) ? "" : window.location.search;
      window.history.replaceState(null, "", window.location.pathname + cleanSearch);
    } catch (e) {}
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

  function saveAuthResponse(d) {
    if (!d || !d.access_token) return false;
    var jwt = decodeJwt(d.access_token);
    var now = Math.floor(Date.now() / 1000);
    jset(SESSION_KEY, {
      access_token: d.access_token,
      refresh_token: d.refresh_token || "",
      expires_at: Number(d.expires_at) || (now + Number(d.expires_in || 3600)),
      user_id: (d.user && d.user.id) || jwt.sub || "",
      email: (d.user && d.user.email) || jwt.email || ""
    });
    ldel(AUTHERR_KEY);
    return true;
  }

  async function authRequest(path, bodyObj) {
    var r = await fetch(BASE + path, {
      method: "POST",
      headers: { apikey: cfg.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify(bodyObj)
    });
    var d = {};
    try { d = await r.json(); } catch (e) {}
    if (!r.ok) {
      var msg = d.msg || d.error_description || d.message || ("HTTP " + r.status);
      if (/invalid login credentials/i.test(msg)) msg = "E-mail ou senha incorretos.";
      else if (/already registered|already exists/i.test(msg)) msg = "Este e-mail já tem conta. Clique em Entrar.";
      else if (/email not confirmed/i.test(msg)) msg = "Confirme seu e-mail ou desative 'Confirm email' no painel do Supabase.";
      else if (/rate limit/i.test(msg)) msg = "Limite de envio de e-mail atingido. Use 'Continuar com Google' ou desative 'Confirm email' no Supabase.";
      throw new Error(msg);
    }
    return d;
  }

  async function signInWithPassword(email, password) {
    var d = await authRequest("/auth/v1/token?grant_type=password", { email: email, password: password });
    saveAuthResponse(d);
    return d;
  }

  async function signUpWithPassword(email, password) {
    var back = window.location.origin + window.location.pathname;
    var d = await authRequest("/auth/v1/signup?redirect_to=" + encodeURIComponent(back), { email: email, password: password });
    saveAuthResponse(d);
    return d;
  }

  function signInWithGoogle() {
    var back = window.location.origin + window.location.pathname;
    window.location.href = BASE + "/auth/v1/authorize?provider=google&redirect_to=" + encodeURIComponent(back);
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
    if (key === "mh-estudos-daily" && isPlainObject(local) && isPlainObject(remote)) {
      var dOut = { days: {}, goal: Math.max(Number(local.goal) || 20, Number(remote.goal) || 20) };
      var lDays = isPlainObject(local.days) ? local.days : {};
      var rDays = isPlainObject(remote.days) ? remote.days : {};
      Object.keys(lDays).concat(Object.keys(rDays)).forEach(function (d) {
        dOut.days[d] = Math.max(Number(lDays[d]) || 0, Number(rDays[d]) || 0);
      });
      return dOut;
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
    var h = '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding-bottom:12px;border-bottom:1px solid var(--border-subtle)">' +
      '<div style="display:flex;flex-direction:column;gap:2px">' +
        '<span style="font-size:12px;font-weight:700;color:var(--text-action);letter-spacing:0.01em">Conta &amp; Nuvem</span>' +
        '<h2 style="margin:0;font-size:18px;font-weight:700;color:var(--text-primary);letter-spacing:-0.01em">Sincronização na nuvem</h2>' +
      '</div>' +
      '<button type="button" data-act="close" aria-label="Fechar" style="width:32px;height:32px;display:inline-flex;align-items:center;justify-content:center;border-radius:var(--radius-md);border:1px solid var(--border-subtle);background:var(--surface-page);color:var(--text-secondary);font-size:18px;line-height:1;cursor:pointer">&times;</button>' +
    '</div>';

    if (!enabled) {
      h += '<div class="mh-notice mh-notice--neutral" style="padding:12px 14px;border-radius:var(--radius-md);background:var(--surface-muted);color:var(--text-primary);font-size:13px;line-height:1.5">' +
        '<span>A sincronização ainda não foi configurada. Seus dados continuam salvos só neste navegador. ' +
        'Para ligar, siga o passo a passo em <strong>docs/supabase.md</strong> e preencha <strong>core/sync-config.js</strong>.</span>' +
        '</div>';
    } else if (!s) {
      var googleSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"/></svg>';
      h += '<button type="button" data-act="google" class="mh-btn mh-btn--secondary" style="width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 14px;border-radius:var(--radius-md);border:1px solid var(--border-default);background:var(--surface-page);color:var(--text-primary);font-size:14px;font-weight:600;cursor:pointer">' +
        googleSvg + '<span>Continuar com Google</span></button>' +
        '<div style="display:flex;align-items:center;gap:10px;color:var(--text-secondary);font-size:12px">' +
          '<span style="flex:1;height:1px;background:var(--border-subtle)"></span>' +
          '<span>ou e-mail e senha</span>' +
          '<span style="flex:1;height:1px;background:var(--border-subtle)"></span>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:8px">' +
          '<div style="display:flex;flex-direction:column;gap:4px">' +
            '<label for="mh-sync-email" style="font-size:12px;font-weight:600;color:var(--text-primary)">E-mail</label>' +
            '<input id="mh-sync-email" class="mh-input" type="email" placeholder="voce@exemplo.com" autocomplete="email" style="width:100%;box-sizing:border-box;padding:9px 12px;border-radius:var(--radius-md);border:1px solid var(--border-default);background:var(--surface-page);color:var(--text-primary);font-size:14px" />' +
          '</div>' +
          '<div style="display:flex;flex-direction:column;gap:4px">' +
            '<label for="mh-sync-pass" style="font-size:12px;font-weight:600;color:var(--text-primary)">Senha (mín. 6 caracteres)</label>' +
            '<input id="mh-sync-pass" class="mh-input" type="password" placeholder="••••••••" autocomplete="current-password" style="width:100%;box-sizing:border-box;padding:9px 12px;border-radius:var(--radius-md);border:1px solid var(--border-default);background:var(--surface-page);color:var(--text-primary);font-size:14px" />' +
          '</div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' +
          '<button type="button" data-act="login" class="mh-btn mh-btn--primary" style="padding:10px 12px;border-radius:var(--radius-md);border:0;background:var(--action);color:var(--text-on-action);font-size:13px;font-weight:600;cursor:pointer">Entrar</button>' +
          '<button type="button" data-act="signup" class="mh-btn mh-btn--secondary" style="padding:10px 12px;border-radius:var(--radius-md);border:1px solid var(--border-subtle);background:var(--surface-page);color:var(--text-primary);font-size:13px;font-weight:600;cursor:pointer">Criar conta</button>' +
        '</div>';
      if (authErr) {
        h += '<div style="padding:10px 12px;border-radius:var(--radius-md);background:var(--surface-danger);color:var(--text-danger);font-size:13px">' + esc(authErr) + '</div>';
      }
    } else {
      var initial = String(s.email || "P").trim().charAt(0).toUpperCase() || "P";
      var isErr = state === "error";
      var badgeBg = isErr ? "var(--surface-danger)" : "var(--surface-success)";
      var badgeFg = isErr ? "var(--text-danger)" : "var(--text-success)";
      h += '<div style="display:flex;align-items:center;gap:12px;padding:14px;border-radius:var(--radius-md);border:1px solid var(--border-subtle);background:var(--surface-page)">' +
        '<div style="width:40px;height:40px;flex-shrink:0;border-radius:var(--radius-md);background:' + badgeBg + ';color:' + badgeFg + ';display:grid;place-items:center;font-size:16px;font-weight:700">' + esc(initial) + '</div>' +
        '<div style="min-width:0;display:flex;flex-direction:column;gap:2px">' +
          '<span style="font-size:14px;font-weight:600;color:var(--text-primary);word-break:break-all">' + esc(s.email || "Sua conta") + '</span>' +
          '<span style="font-size:12px;color:' + (isErr ? "var(--text-danger)" : "var(--text-secondary)") + '">' + esc(tipText()) + '</span>' +
        '</div>' +
      '</div>';
      if (lastError) {
        h += '<div style="padding:10px 12px;border-radius:var(--radius-md);background:var(--surface-danger);color:var(--text-danger);font-size:12px;line-height:1.45">' + esc(lastError) + '</div>';
      }
      h += '<p style="margin:0;font-size:12px;line-height:1.5;color:var(--text-secondary)">Seu acervo, histórico e caderno de erros sincronizam automaticamente com esta conta. Ao sair, os dados locais deste navegador são limpos sem apagar sua nuvem.</p>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:4px">' +
          '<button type="button" data-act="sync" class="mh-btn mh-btn--primary mh-btn--sm" style="padding:9px 14px;border-radius:var(--radius-md);border:0;background:var(--action);color:var(--text-on-action);font-size:13px;font-weight:600;cursor:pointer">Sincronizar agora</button>' +
          '<button type="button" data-act="out" class="mh-btn mh-btn--quiet mh-btn--sm" style="padding:9px 14px;border-radius:var(--radius-md);border:1px solid var(--border-subtle);background:transparent;color:var(--text-danger);font-size:13px;font-weight:600;cursor:pointer">Sair da conta</button>' +
        '</div>';
    }
    if (panelMsg) {
      h += '<div style="padding:10px 12px;border-radius:var(--radius-md);background:var(--surface-info);color:var(--text-info);font-size:13px;line-height:1.45">' + esc(panelMsg) + '</div>';
    }
    card.innerHTML = h;
  }

  function openPanel() {
    closePanel();
    var bd = document.createElement("div");
    bd.id = "mh-sync-panel";
    bd.style.cssText = "position:fixed;top:0;right:0;bottom:0;left:0;z-index:70;background:var(--overlay);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;";
    var card = document.createElement("div");
    card.id = "mh-sync-card";
    card.className = "mh-card mh-stack";
    card.style.cssText = "width:100%;max-width:420px;padding:20px 22px;border-radius:var(--radius-lg);border:1px solid var(--border-subtle);background:var(--surface-card);box-shadow:var(--shadow-lg);display:flex;flex-direction:column;gap:16px;";
    bd.appendChild(card);
    document.body.appendChild(bd);
    renderPanel(card);

    bd.addEventListener("click", async function (e) {
      if (e.target === bd) { closePanel(); return; }
      var actBtn = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
      var act = actBtn ? actBtn.getAttribute("data-act") : "";
      if (!act) return;
      if (act === "close") closePanel();
      else if (act === "sync") syncNow();
      else if (act === "out") { signOut(); window.location.reload(); }
      else if (act === "google") {
        panelMsg = "Redirecionando para o Google...";
        renderPanel(card);
        signInWithGoogle();
      } else if (act === "login" || act === "signup") {
        var inEmail = document.getElementById("mh-sync-email");
        var inPass = document.getElementById("mh-sync-pass");
        var email = inEmail ? inEmail.value.trim() : "";
        var pass = inPass ? inPass.value : "";
        if (!email || !pass) { panelMsg = "Preencha e-mail e senha."; renderPanel(card); return; }
        if (act === "signup" && pass.length < 6) { panelMsg = "A senha precisa ter pelo menos 6 caracteres."; renderPanel(card); return; }
        panelMsg = act === "signup" ? "Criando conta..." : "Entrando...";
        renderPanel(card);
        try {
          if (act === "signup") {
            var res = await signUpWithPassword(email, pass);
            if (res && res.access_token) {
              panelMsg = "";
              setState("ok");
              await syncNow();
              renderPanel(card);
            } else {
              panelMsg = "Conta criada! Para entrar sem confirmar e-mail, desligue 'Confirm email' no Supabase (Authentication > Providers > Email) e clique em Entrar.";
              renderPanel(card);
            }
          } else {
            await signInWithPassword(email, pass);
            panelMsg = "";
            setState("ok");
            await syncNow();
            renderPanel(card);
          }
        } catch (err) {
          panelMsg = (err && err.message) || "Não foi possível autenticar.";
          renderPanel(card);
        }
      }
    });

    bd.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && (e.target.id === "mh-sync-email" || e.target.id === "mh-sync-pass")) {
        e.preventDefault();
        var btn = card.querySelector('[data-act="login"]');
        if (btn) btn.click();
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
    signInWithPassword: signInWithPassword,
    signUpWithPassword: signUpWithPassword,
    signInWithGoogle: signInWithGoogle,
    _mergeValues: mergeValues
  };
})();
