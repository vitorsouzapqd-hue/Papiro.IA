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
  var PAPIRAGRAM_REVIEW_KEY = "mh-estudos-papiragram-review";
  var PAPIRAGRAM_SAVED_KEY = "mh-estudos-papiragram-saved";
  var PAPIRAGRAM_META_KEY = "mh-estudos-papiragram-meta";
  var PAPIRAGRAM_EXAM_TITLES_KEY = "mh-estudos-papiragram-mock-exam-titles-v1";
  var PAPIRAGRAM_KEYS = [PAPIRAGRAM_REVIEW_KEY, PAPIRAGRAM_SAVED_KEY, PAPIRAGRAM_META_KEY, PAPIRAGRAM_EXAM_TITLES_KEY];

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
  ].concat(PAPIRAGRAM_KEYS);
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

  var pendingTokenRefresh;

  async function token() {
    var s = getSession();
    if (!s || !s.user_id) return null;
    var now = Math.floor(Date.now() / 1000);
    if (s.expires_at - now > 60) return s;
    if (!s.refresh_token) { signOut(); return null; }
    if (pendingTokenRefresh && pendingTokenRefresh.userId === s.user_id &&
        pendingTokenRefresh.refreshToken === s.refresh_token) return pendingTokenRefresh.promise;

    var refresh = {
      userId: s.user_id,
      refreshToken: s.refresh_token,
      promise: refreshAccessToken(s, now)
    };
    pendingTokenRefresh = refresh;
    try { return await refresh.promise; }
    finally { if (pendingTokenRefresh === refresh) pendingTokenRefresh = null; }
  }

  async function refreshAccessToken(s, now) {
    var r;
    var d;
    try {
      r = await fetch(BASE + "/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        headers: { apikey: cfg.anonKey, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: s.refresh_token })
      });
      if (r.ok) d = await r.json();
    } catch (e) { return null; }
    var current = getSession();
    if (!current || current.user_id !== s.user_id) return null;
    if (current.access_token !== s.access_token || current.refresh_token !== s.refresh_token) return current;
    if (!r.ok) { signOut(); return null; }
    s.access_token = d.access_token;
    s.refresh_token = d.refresh_token || s.refresh_token;
    s.expires_at = d.expires_at || now + (d.expires_in || 3600);
    jset(SESSION_KEY, s);
    return s;
  }

  function signOut() {
    var account = getSession();
    if (account && account.user_id) {
      var outboxKey = "mh-sync-papiragram-outbox:" + account.user_id;
      var outbox = jget(outboxKey, {});
      PAPIRAGRAM_KEYS.forEach(function (key) {
        var local = jget(key, null);
        if (local !== null) outbox[key] = mergeValues(key, outbox[key], local);
      });
      try {
        if (Object.keys(outbox).length) rawSet.call(localStorage, outboxKey, JSON.stringify(outbox));
      } catch (e) {
        setState("error", "Não foi possível guardar o Papiragram antes de sair. Exporte um backup e libere espaço no navegador.");
        return false;
      }
    }
    clearTimeout(pushTimer);
    ldel(SESSION_KEY);
    ldel(META_KEY);
    ldel(DIRTY_KEY);
    ldel(LAST_KEY);
    ldel(AUTHERR_KEY);
    SYNC_KEYS.forEach(function (k) { ldel(k); });
    [
      "mh-estudos-papiragram-daily-goal-v1",
      "mh-estudos-papiragram-preferred-boards-v1",
      "mh-estudos-papiragram-reported-cards-v1",
      "mh-estudos-papiragram-disputed-cards-v1",
      "mh-estudos-papiragram-report-outbox-v1",
      "mh-estudos-papiragram-curator-summary-v1",
      "mh-estudos-papiragram-mock-exam-v1",
      "mh-estudos-papiragram-sprint-best-v1",
      "mh-estudos-papiragram-hit-streak-bags-v1"
    ].forEach(function (k) { ldel(k); });
    try {
      var globalPrefixes = [
        "mh-estudos-papiragram-shared-exam-v1:",
        "mh-estudos-papiragram-shared-pending-v1:",
        "mh-estudos-papiragram-feed-cache-v1:",
        "mh-estudos-papiragram-access-cache-v1:"
      ];
      var keysToRemove = [];
      for (var i = 0; i < localStorage.length; i++) {
        var storageKey = localStorage.key(i);
        if (!storageKey) continue;
        for (var p = 0; p < globalPrefixes.length; p++) {
          if (storageKey.indexOf(globalPrefixes[p]) === 0) {
            keysToRemove.push(storageKey);
            break;
          }
        }
      }
      keysToRemove.forEach(function (k) { ldel(k); });
    } catch (e) {}
    setState(enabled ? "signedout" : "off");
    return true;
  }

  function signOutAndReload() {
    if (!signOut()) return false;
    window.location.reload();
    return true;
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
    document.dispatchEvent(new CustomEvent("mh-auth-changed"));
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
      else if (/rate limit/i.test(msg)) msg = "Muitas tentativas. Aguarde alguns minutos e tente entrar de novo.";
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

  function mergePapiragramReview() {
    var merged = Object.create(null);
    Array.prototype.forEach.call(arguments, function (history) {
      if (!history || typeof history !== "object" || Array.isArray(history)) return;
      Object.keys(history).forEach(function (id) {
        var entry = history[id];
        if (!Array.isArray(entry) || !Number.isFinite(entry[0]) || entry[0] < 0) return;
        var previous = merged[id];
        merged[id] = [
          Math.max(entry[0], previous ? previous[0] : 0),
          Boolean(entry[1] || (previous && previous[1]))
        ];
      });
    });
    return merged;
  }

  function papiragramSavedId(item) {
    return item.uid || [item.kind || "q", item.subject || "", item.topic || "",
      item.q || item.text || item.question || item.title || item.image || ""].join("|").slice(0, 140);
  }

  function mergePapiragramSaved(left, right) {
    var out = { version: 2, entries: Object.create(null) };
    [left, right].forEach(function (source) {
      function add(id, record) {
        if (!record || !Number.isFinite(record.at)) return;
        var previous = out.entries[id];
        if (!previous || record.at > previous.at ||
            (record.at === previous.at && !record.item && previous.item)) {
          out.entries[id] = { at: record.at, item: record.item || null };
        }
      }
      if (Array.isArray(source)) {
        source.forEach(function (item) {
          if (isPlainObject(item)) add(papiragramSavedId(item), { at: Number(item.savedAt) || 0, item: item });
        });
      } else if (source && source.version === 2 && isPlainObject(source.entries)) {
        Object.keys(source.entries).forEach(function (id) { add(id, source.entries[id]); });
      }
    });
    return out;
  }

  function readPapiragramSaved() {
    var fallback = jget("mh-papiragram-saved", []);
    var entries = mergePapiragramSaved(jget(PAPIRAGRAM_SAVED_KEY, fallback), null).entries;
    return Object.values(entries).filter(function (record) { return record.item; })
      .sort(function (a, b) { return b.at - a.at; })
      .map(function (record) { return record.item; });
  }

  function togglePapiragramSaved(item) {
    var fallback = jget("mh-papiragram-saved", []);
    var data = mergePapiragramSaved(jget(PAPIRAGRAM_SAVED_KEY, fallback), null);
    var id = papiragramSavedId(item);
    var previous = data.entries[id];
    var saved = !(previous && previous.item);
    var timestamp = Math.max(Date.now(), previous ? previous.at + 1 : 0);
    data.entries[id] = {
      at: timestamp,
      item: saved ? Object.assign({}, item, { uid: id, savedAt: timestamp }) : null
    };
    localStorage.setItem(PAPIRAGRAM_SAVED_KEY, JSON.stringify(data));
    return saved;
  }

  var PAPIRAGRAM_COUNTERS = ["swipes", "questions", "polls", "carousels", "roulettes", "likes", "saves"];

  function maxMap(a, b) {
    var result = Object.create(null);
    [a, b].forEach(function (map) {
      if (!isPlainObject(map)) return;
      Object.keys(map).forEach(function (key) {
        var value = Number(map[key]);
        if (Number.isFinite(value) && value > (result[key] || 0)) result[key] = value;
      });
    });
    return result;
  }

  function mergePapiragramMeta(left, right) {
    var result = { version: 2, base: {}, devices: Object.create(null), milestones: Object.create(null), spends: Object.create(null) };
    [left, right].forEach(function (source) {
      if (!isPlainObject(source)) return;
      var base = source.version === 2 ? (source.base || {}) : source;
      var prior = result.base;
      var weeks = Number(base.rewardedWeeks) || 0;
      var priorWeeks = Number(prior.rewardedWeeks) || 0;
      var balance = Math.min(2, Math.max(0, Number(base.shields) || 0));
      // O progresso anterior à sincronização pode existir nos dois aparelhos.
      // Preserve o maior total conhecido sem contar duas vezes uma cópia do mesmo backup.
      var shields = !Object.hasOwn(base, "shields") ? prior.shields :
        (prior.shields === undefined || weeks > priorWeeks ? balance :
          (weeks < priorWeeks ? prior.shields : Math.min(prior.shields, balance)));
      result.base = {
        days: maxMap(prior.days, base.days),
        questionsByDay: maxMap(prior.questionsByDay, base.questionsByDay),
        stats: maxMap(prior.stats, base.stats),
        unlocked: maxMap(prior.unlocked, base.unlocked),
        shieldedDays: maxMap(prior.shieldedDays, base.shieldedDays),
        shields: shields,
        rewardedWeeks: Math.max(priorWeeks, weeks)
      };
      if (source.version !== 2) return;
      Object.keys(source.devices || {}).forEach(function (id) {
        var device = source.devices[id] || {};
        var old = result.devices[id] || {};
        result.devices[id] = {
          days: maxMap(old.days, device.days),
          questionsByDay: maxMap(old.questionsByDay, device.questionsByDay),
          stats: maxMap(old.stats, device.stats)
        };
      });
      [["milestones", source.milestones], ["spends", source.spends]].forEach(function (entry) {
        if (!isPlainObject(entry[1])) return;
        var target = result[entry[0]];
        Object.keys(entry[1]).forEach(function (key) {
          var time = Number(entry[1][key]);
          if (Number.isFinite(time) && time > 0 && (!target[key] || time < target[key])) target[key] = time;
        });
      });
    });
    return result;
  }

  function papiragramMetaView(state) {
    var base = state.base;
    var days = maxMap(base.days);
    var questionsByDay = maxMap(base.questionsByDay);
    var stats = maxMap(base.stats);
    var shieldedDays = maxMap(base.shieldedDays);
    var shields = base.shields || 0;
    var rewardedWeeks = base.rewardedWeeks || 0;
    Object.values(state.devices).forEach(function (device) {
      Object.keys(device.days).forEach(function (day) { days[day] = (days[day] || 0) + device.days[day]; });
      Object.keys(device.questionsByDay).forEach(function (day) {
        questionsByDay[day] = (questionsByDay[day] || 0) + device.questionsByDay[day];
      });
      Object.keys(device.stats).forEach(function (key) {
        var count = device.stats[key];
        stats[key] = PAPIRAGRAM_COUNTERS.includes(key) ? (stats[key] || 0) + count : Math.max(stats[key] || 0, count);
      });
    });
    var shieldsLog = Object.keys(state.milestones).filter(function (week) { return Number(week) > rewardedWeeks; })
      .map(function (week) { return { week: Number(week), at: state.milestones[week] }; })
      .concat(Object.keys(state.spends).map(function (day) { return { day: day, at: state.spends[day] }; }));
    shieldsLog.sort(function (a, b) { return a.at - b.at || (a.week || 0) - (b.week || 0) ||
      (a.day || "").localeCompare(b.day || ""); });
    shieldsLog.forEach(function (event) {
      if (event.week) {
        rewardedWeeks = Math.max(rewardedWeeks, event.week);
        shields = Math.min(2, shields + 1);
      } else if (shields > 0 && !shieldedDays[event.day] && (days[event.day] || 0) < 10) {
        shieldedDays[event.day] = 1;
        shields -= 1;
      }
    });
    return { days: days, questionsByDay: questionsByDay, stats: stats, unlocked: maxMap(base.unlocked), shieldedDays: shieldedDays,
      shields: shields, rewardedWeeks: rewardedWeeks };
  }

  function readPapiragramMeta() {
    return papiragramMetaView(mergePapiragramMeta(jget(PAPIRAGRAM_META_KEY, jget("mh-papiragram-meta", null)), null));
  }

  function writePapiragramMeta(before, after) {
    var state = mergePapiragramMeta(jget(PAPIRAGRAM_META_KEY, jget("mh-papiragram-meta", null)), null);
    var id = lget("mh-sync-papiragram-device");
    if (!id) {
      id = Array.from(window.crypto.getRandomValues(new Uint32Array(4)), function (part) { return part.toString(36); }).join("-");
      lset("mh-sync-papiragram-device", id);
    }
    var device = state.devices[id] || { days: Object.create(null), questionsByDay: Object.create(null), stats: Object.create(null) };
    Object.keys(after.days).forEach(function (day) {
      var delta = after.days[day] - (before.days[day] || 0);
      if (delta > 0) device.days[day] = (device.days[day] || 0) + delta;
    });
    Object.keys(after.questionsByDay).forEach(function (day) {
      var delta = after.questionsByDay[day] - (before.questionsByDay[day] || 0);
      if (delta > 0) device.questionsByDay[day] = (device.questionsByDay[day] || 0) + delta;
    });
    Object.keys(after.stats).forEach(function (key) {
      var delta = after.stats[key] - (before.stats[key] || 0);
      if (delta <= 0) return;
      device.stats[key] = PAPIRAGRAM_COUNTERS.includes(key) ? (device.stats[key] || 0) + delta :
        Math.max(device.stats[key] || 0, after.stats[key]);
    });
    state.devices[id] = device;
    state.base.unlocked = maxMap(state.base.unlocked, after.unlocked);
    var time = Date.now();
    if (after.rewardedWeeks > before.rewardedWeeks && !state.milestones[after.rewardedWeeks]) {
      state.milestones[after.rewardedWeeks] = time;
    }
    Object.keys(after.shieldedDays).forEach(function (day) {
      if (!before.shieldedDays[day] && !state.spends[day]) state.spends[day] = time;
    });
    localStorage.setItem(PAPIRAGRAM_META_KEY, JSON.stringify(state));
    return papiragramMetaView(state);
  }

  function mergeValues(key, local, remote) {
    if (key === PAPIRAGRAM_REVIEW_KEY) return mergePapiragramReview(local, remote);
    if (key === PAPIRAGRAM_SAVED_KEY) return mergePapiragramSaved(local, remote);
    if (key === PAPIRAGRAM_META_KEY) return mergePapiragramMeta(local, remote);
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

  function applyPapiragramFromCloud(key, value) {
    if (value === null || value === undefined) return false;
    var local = jget(key, null);
    var merged = mergeValues(key, local, value);
    if (JSON.stringify(merged) === JSON.stringify(local)) return false;
    jset(key, merged);
    return true;
  }

  function notifyPull() {
    document.dispatchEvent(new CustomEvent("mh-sync-pulled"));
  }

  async function pushPapiragram(key, session, keepalive) {
    var api = BASE + "/rest/v1/user_state";
    var filter = "?key=eq." + key + "&user_id=eq." + encodeURIComponent(session.user_id);
    var headers = { apikey: cfg.anonKey, Authorization: "Bearer " + session.access_token };
    // Compare a versão no servidor para conciliar alterações simultâneas sem sobrescrever o outro aparelho.
    for (var attempt = 0; attempt < 4; attempt++) {
      var current = await fetch(api + filter + "&select=value,updated_at", { headers: headers, cache: "no-store" });
      if (!current.ok) throw new Error("HTTP " + current.status);
      var row = (await current.json())[0];
      var account = getSession();
      if (!account || account.user_id !== session.user_id) return;
      var raw = lget(key);
      var local = jget(key, {});
      var remote = mergeValues(key, row && row.value, null);
      var merged = mergeValues(key, remote, local);
      if (JSON.stringify(merged) !== JSON.stringify(remote)) {
        var timestamp = new Date(Math.max(Date.now(), row ? Date.parse(row.updated_at) + 1 : 0)).toISOString();
        var body = JSON.stringify(row ? { value: merged, updated_at: timestamp } : {
          user_id: session.user_id, key: key, value: merged, updated_at: timestamp
        });
        var url = row ? api + filter + "&updated_at=eq." + encodeURIComponent(row.updated_at) :
          api + "?on_conflict=user_id,key";
        var result = await fetch(url, {
          method: row ? "PATCH" : "POST",
          keepalive: Boolean(keepalive && body.length < 15000),
          headers: Object.assign({}, headers, {
            "Content-Type": "application/json",
            Prefer: row ? "return=representation" : "resolution=ignore-duplicates,return=representation"
          }),
          body: body
        });
        if (!result.ok) throw new Error("HTTP " + result.status);
        if (!(await result.json()).length) continue;
      }
      account = getSession();
      if (!account || account.user_id !== session.user_id) return;
      var changedDuringSend = raw !== lget(key);
      if (applyPapiragramFromCloud(key, merged)) notifyPull();
      if (changedDuringSend) schedulePush();
      else jset(DIRTY_KEY, jget(DIRTY_KEY, []).filter(function (dirtyKey) { return dirtyKey !== key; }));
      return;
    }
    throw new Error("O Papiragram mudou em outro aparelho. Tente sincronizar de novo.");
  }

  async function push(keepalive) {
    if (!enabled || pushing) return;
    var dirty = jget(DIRTY_KEY, []);
    if (!dirty.length) return;
    pushing = true;
    try {
      var s = await token();
      if (!s) return;
      var reviewError;
      for (var key of dirty.filter(function (key) { return PAPIRAGRAM_KEYS.includes(key); })) {
        try { await pushPapiragram(key, s, keepalive); } catch (e) { reviewError = e; }
      }
      if (!getSession() || getSession().user_id !== s.user_id) return;
      dirty = dirty.filter(function (key) { return !PAPIRAGRAM_KEYS.includes(key); });
      if (!dirty.length) {
        if (reviewError) throw reviewError;
        markSynced();
        return;
      }
      var meta = jget(META_KEY, {});
      var sent = {};
      var rows = dirty.map(function (k) {
        var raw = lget(k);
        var val = null;
        if (raw !== null) { try { val = JSON.parse(raw); } catch (e) { val = raw; } }
        sent[k] = meta[k];
        return { user_id: s.user_id, key: k, value: val, updated_at: meta[k] || new Date().toISOString() };
      });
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
      jset(DIRTY_KEY, jget(DIRTY_KEY, []).filter(function (k) { return !Object.hasOwn(sent, k) || curMeta[k] !== sent[k]; }));
      if (reviewError) throw reviewError;
      markSynced();
    } catch (e) {
      setState("error", String((e && e.message) || e));
    } finally {
      pushing = false;
    }
  }

  async function pull() {
    var s = await token();
    if (!s) return false;
    var r = await fetch(BASE + "/rest/v1/user_state?select=key,value,updated_at", {
      cache: "no-store",
      headers: { apikey: cfg.anonKey, Authorization: "Bearer " + s.access_token }
    });
    if (!r.ok) throw new Error("HTTP " + r.status);
    var rows = await r.json();
    if (!getSession() || getSession().user_id !== s.user_id) return false;
    var remote = {};
    rows.forEach(function (x) { remote[x.key] = x; });

    var meta = jget(META_KEY, {});
    var dirty = jget(DIRTY_KEY, []);
    var changed = false;
    var reviewChanged = false;
    function addDirty(k) { if (dirty.indexOf(k) === -1) dirty.push(k); }

    SYNC_KEYS.forEach(function (k) {
      var rem = remote[k];
      var raw = lget(k);
      var lm = meta[k];

      if (PAPIRAGRAM_KEYS.includes(k)) {
        var local = jget(k, null);
        if (rem && rem.value !== null) {
          var remoteValue = mergeValues(k, rem.value, null);
          reviewChanged = applyPapiragramFromCloud(k, remoteValue) || reviewChanged;
          if (JSON.stringify(mergeValues(k, remoteValue, local)) !== JSON.stringify(remoteValue)) addDirty(k);
        } else if (local !== null) addDirty(k);
        return;
      }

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
    if (reviewChanged && !changed) notifyPull();
    return changed;
  }

  function afterPull() {
    notifyPull();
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
    var account = getSession();
    if (!enabled || !account) return;
    setState("syncing");
    try {
      var outboxKey = "mh-sync-papiragram-outbox:" + account.user_id;
      var pending = jget(outboxKey, null);
      if (pending) {
        PAPIRAGRAM_KEYS.forEach(function (key) {
          if (Object.hasOwn(pending, key)) {
            localStorage.setItem(key, JSON.stringify(mergeValues(key, jget(key, null), pending[key])));
          }
        });
        ldel(outboxKey);
        notifyPull();
      }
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
      h += '<div style="display:flex;flex-direction:column;gap:8px">' +
          '<div style="display:flex;flex-direction:column;gap:4px">' +
            '<label for="mh-sync-email" style="font-size:12px;font-weight:600;color:var(--text-primary)">E-mail</label>' +
            '<input id="mh-sync-email" class="mh-input" type="email" placeholder="voce@exemplo.com" autocomplete="email" inputmode="email" autocapitalize="none" enterkeyhint="next" style="width:100%;box-sizing:border-box;padding:9px 12px;border-radius:var(--radius-md);border:1px solid var(--border-default);background:var(--surface-page);color:var(--text-primary);font-size:14px" />' +
          '</div>' +
          '<div style="display:flex;flex-direction:column;gap:4px">' +
            '<label for="mh-sync-pass" style="font-size:12px;font-weight:600;color:var(--text-primary)">Senha (mín. 6 caracteres)</label>' +
            '<input id="mh-sync-pass" class="mh-input" type="password" placeholder="••••••••" autocomplete="current-password" enterkeyhint="go" style="width:100%;box-sizing:border-box;padding:9px 12px;border-radius:var(--radius-md);border:1px solid var(--border-default);background:var(--surface-page);color:var(--text-primary);font-size:14px" />' +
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
    bd.setAttribute("role", "dialog");
    bd.setAttribute("aria-modal", "true");
    bd.setAttribute("aria-label", "Sincronização na nuvem");
    var card = document.createElement("div");
    card.id = "mh-sync-card";
    card.className = "mh-card mh-stack";
    card.style.cssText = "width:100%;max-width:420px;padding:20px 22px;border-radius:var(--radius-lg);border:1px solid var(--border-subtle);background:var(--surface-card);box-shadow:var(--shadow-lg);display:flex;flex-direction:column;gap:16px;";
    bd.appendChild(card);
    document.body.appendChild(bd);
    renderPanel(card);
    bd.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      closePanel();
    });

    bd.addEventListener("click", async function (e) {
      if (e.target === bd) { closePanel(); return; }
      var actBtn = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
      var act = actBtn ? actBtn.getAttribute("data-act") : "";
      if (!act) return;
      if (act === "close") closePanel();
      else if (act === "sync") syncNow();
      else if (act === "out") {
        if (!signOutAndReload()) renderPanel(card);
      }
      else if (act === "login" || act === "signup") {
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
              closePanel();
            } else {
              panelMsg = "Conta criada! Para entrar sem confirmar e-mail, desligue 'Confirm email' no Supabase (Authentication > Providers > Email) e clique em Entrar.";
              renderPanel(card);
            }
          } else {
            await signInWithPassword(email, pass);
            panelMsg = "";
            setState("ok");
            await syncNow();
            closePanel();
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


  /* ---------- inicialização ---------- */

  function init() {
    if (window.PAPIRAGRAM_LOCAL_ONBOARDING) return;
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
    getSessionUserId: function () { return getSession()?.user_id || null; },
    getAccessSession: async function () {
      if (window.PAPIRAGRAM_LOCAL_ONBOARDING) return null;
      var session = await token();
      return session ? { userId: session.user_id, accessToken: session.access_token, email: session.email } : null;
    },
    signOut: signOut,
    signOutAndReload: signOutAndReload,
    signInWithPassword: signInWithPassword,
    signUpWithPassword: signUpWithPassword,
    mergePapiragramReview: mergePapiragramReview,
    papiragramSavedId: papiragramSavedId,
    readPapiragramSaved: readPapiragramSaved,
    togglePapiragramSaved: togglePapiragramSaved,
    readPapiragramMeta: readPapiragramMeta,
    writePapiragramMeta: writePapiragramMeta,
    _mergeValues: mergeValues
  };
})();
