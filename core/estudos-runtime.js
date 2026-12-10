(function () {
  var PAPIRAGRAM_BACKUP_KEYS = {
    "mh-papiragram-saved": "mh-estudos-papiragram-saved",
    "mh-papiragram-meta": "mh-estudos-papiragram-meta"
  };

  var LEGACY_KEY_MAP = {
    "Portugues/Crase/bateria-01-rapida-20.html": "materias/Portugues/Crase/bateria-01-treino-rapido-20.html",
    "Portugues/Crase/bateria-02-insana-50.html": "materias/Portugues/Crase/bateria-02-treino-rapido-50.html",
    "Portugues/Crase/bateria-03-cronometrada-30.html": "materias/Portugues/Crase/bateria-03-treino-rapido-30.html",
    "Portugues/Crase/bateria-04-cronometrada-50.html": "materias/Portugues/Crase/bateria-04-treino-rapido-50.html",
    "Portugues/Crase/bateria-05-mortal-100.html": "materias/Portugues/Crase/bateria-05-treino-rapido-100.html",
    "Portugues/Crase/bateria-06-nota9-20.html": "materias/Portugues/Crase/bateria-06-nivel-banca-20.html",
    "Portugues/Crase/bateria-07-revisao-definitiva-60.html": "materias/Portugues/Crase/bateria-07-revisao-completa-60.html",
    "Direito-Administrativo/Atos-Administrativos/bateria-01-rapida-20.html": "materias/Direito-Administrativo/Atos-Administrativos/bateria-01-treino-rapido-20.html",
    "Direito-Administrativo/Atos-Administrativos/bateria-02-nota9-20.html": "materias/Direito-Administrativo/Atos-Administrativos/bateria-02-nivel-banca-20.html",
    "Direito-Processual-Penal/Inquerito-Policial/bateria-01-papum-50.html": "materias/Direito-Processual-Penal/Inquerito-Policial/bateria-01-treino-rapido-50.html",
    "Direito-Processual-Penal/Inquerito-Policial/bateria-02-papum-50.html": "materias/Direito-Processual-Penal/Inquerito-Policial/bateria-02-treino-rapido-50.html",
    "Direito-Processual-Penal/Inquerito-Policial/bateria-03-nota9-20.html": "materias/Direito-Processual-Penal/Inquerito-Policial/bateria-03-nivel-banca-20.html"
  };

  function mapLegacyKey(key) {
    if (!key) return key;
    if (LEGACY_KEY_MAP[key]) return LEGACY_KEY_MAP[key];
    if (key.indexOf("Portugues/") === 0 || key.indexOf("Direito-") === 0) {
      return "materias/" + key;
    }
    return key;
  }

  (function migrateLocalStorage() {
    Object.keys(PAPIRAGRAM_BACKUP_KEYS).forEach(function (legacy) {
      try {
        var raw = localStorage.getItem(legacy);
        var key = PAPIRAGRAM_BACKUP_KEYS[legacy];
        if (raw === null) return;
        if (localStorage.getItem(key) === null) localStorage.setItem(key, raw);
        localStorage.removeItem(legacy);
      } catch (e) {}
    });
    try {
      var hRaw = localStorage.getItem("mh-estudos-history");
      if (hRaw) {
        var hMap = JSON.parse(hRaw);
        var hChanged = false;
        Object.keys(hMap).forEach(function (k) {
          var nk = mapLegacyKey(k);
          if (nk !== k) {
            if (!hMap[nk]) hMap[nk] = hMap[k];
            delete hMap[k];
            hChanged = true;
          }
        });
        if (hChanged) localStorage.setItem("mh-estudos-history", JSON.stringify(hMap));
      }
      var mRaw = localStorage.getItem("mh-estudos-mistakes");
      if (mRaw) {
        var mList = JSON.parse(mRaw);
        if (Array.isArray(mList)) {
          var mChanged = false;
          mList.forEach(function (it) {
            if (it && it.sourceKey) {
              var nk = mapLegacyKey(it.sourceKey);
              if (nk !== it.sourceKey) {
                it.sourceKey = nk;
                mChanged = true;
              }
            }
          });
          if (mChanged) localStorage.setItem("mh-estudos-mistakes", JSON.stringify(mList));
        }
      }
    } catch (e) {}
  })();

  function getBatteryKey() {
    if (window.ESTUDOS_CURRENT_KEY) return String(window.ESTUDOS_CURRENT_KEY);
    var path = decodeURIComponent(window.location.pathname || "").replace(/\\/g, "/");
    var idx = path.lastIndexOf("/Estudos/");
    if (idx !== -1) {
      return path.slice(idx + "/Estudos/".length);
    }
    return path.replace(/^\/+/, "");
  }

  function inferSubjectFromKey(key) {
    if (window.ESTUDOS_CURRENT_SUBJECT) return String(window.ESTUDOS_CURRENT_SUBJECT);
    if (window.mhLibraryGetItem) {
      var libItem = window.mhLibraryGetItem(key);
      if (libItem && libItem.subject) return libItem.subject;
    }
    var clean = String(key || "").replace(/^materias\//, "");
    var parts = clean.split("/");
    if (parts.length < 2) return "Geral";
    var raw = parts[0];
    if (raw === "Portugues") return "Português";
    if (raw === "Direito-Administrativo") return "Direito Administrativo";
    if (raw === "Direito-Constitucional") return "Direito Constitucional";
    if (raw === "Direito-Processual-Penal") return "Direito Processual Penal";
    return raw.replace(/-/g, " ");
  }

  function formatToday() {
    var now = new Date();
    var dd = String(now.getDate()).padStart(2, "0");
    var mm = String(now.getMonth() + 1).padStart(2, "0");
    return dd + "/" + mm;
  }

  window.mhEstudosSaveResult = function (score, total, pct, timeStr, realPct, avgSec) {
    try {
      var key = getBatteryKey();
      if (!key) return null;
      var map = JSON.parse(localStorage.getItem("mh-estudos-history") || "{}");
      var dateStr = formatToday();
      var prev = map[key] || null;
      var prevStats = prev
        ? {
            prevPct: typeof prev.lastPct === "number" ? prev.lastPct : null,
            prevRealPct: typeof prev.lastRealPct === "number" ? prev.lastRealPct : prev.lastPct,
            prevAvgSec: typeof prev.lastAvgSec === "number" ? prev.lastAvgSec : null,
            prevDate: prev.lastDate || null
          }
        : null;

      var cleanReal = typeof realPct === "number" ? realPct : pct;
      var cleanAvg = typeof avgSec === "number" ? Number(avgSec.toFixed(1)) : null;
      var hist = prev && Array.isArray(prev.history) ? prev.history.slice(-9) : [];
      hist.push({ pct: pct, realPct: cleanReal, date: dateStr });

      map[key] = {
        lastPct: pct,
        lastRealPct: cleanReal,
        lastScore: score + "/" + total,
        lastTime: timeStr,
        lastAvgSec: cleanAvg,
        lastDate: dateStr,
        lastTimestamp: Date.now(),
        bestPct: Math.max((prev && prev.bestPct) || 0, pct),
        history: hist
      };
      localStorage.setItem("mh-estudos-history", JSON.stringify(map));
      return prevStats;
    } catch (e) {
      return null;
    }
  };

  window.mhEstudosSaveReport = function (reportText) {
    try {
      var key = getBatteryKey();
      if (!key || !reportText) return;
      var map = JSON.parse(localStorage.getItem("mh-estudos-history") || "{}");
      if (!map[key]) map[key] = {};
      map[key].lastReport = String(reportText);
      localStorage.setItem("mh-estudos-history", JSON.stringify(map));
    } catch (e) {
      // ignore storage errors
    }
  };

  window.mhEstudosSaveSummary = function (summaryObj) {
    try {
      var key = getBatteryKey();
      if (!key || !summaryObj) return;
      var map = JSON.parse(localStorage.getItem("mh-estudos-history") || "{}");
      if (!map[key]) map[key] = {};
      map[key].lastSummary = summaryObj;
      if (summaryObj.reportText) map[key].lastReport = String(summaryObj.reportText);
      localStorage.setItem("mh-estudos-history", JSON.stringify(map));
    } catch (e) {
      // ignore storage errors
    }
  };

  window.mhEstudosGetHistory = function () {
    try {
      return JSON.parse(localStorage.getItem("mh-estudos-history") || "{}");
    } catch (e) {
      return {};
    }
  };

  window.mhEstudosRecordIssue = function (item, kind, sourceTitle, opts) {
    try {
      opts = opts || {};
      var key = opts.sourceKey || item.sourceKey || getBatteryKey() || "geral";
      var subject = opts.subject || item.subject || inferSubjectFromKey(key);
      var list = JSON.parse(localStorage.getItem("mh-estudos-mistakes") || "[]");
      if (!Array.isArray(list)) list = [];
      var qText = String(item.q || "");
      var existingIdx = -1;
      for (var i = 0; i < list.length; i++) {
        if (list[i].q === qText) {
          existingIdx = i;
          break;
        }
      }
      if (existingIdx !== -1 && opts.keepExisting) return "existing";
      var options = Array.isArray(item.options) ? item.options : ["Certo", "Errado"];
      var correct = typeof item.correct === "number" ? item.correct : (item.answer ? 0 : 1);
      var whySteps = Array.isArray(item.whySteps)
        ? item.whySteps
        : [item.why || ""].filter(Boolean);

      var entry = {
        id: key + "::" + qText.slice(0, 80),
        sourceKey: key,
        subject: subject,
        sourceTitle: sourceTitle || document.title || key,
        cat: item.cat || "Geral",
        kind: kind === "chute" || kind === "revisao" ? kind : "erro",
        prompt: item.prompt || (options.length === 2 ? "Julgue (Certo ou Errado):" : "Assinale a alternativa correta:"),
        q: qText,
        options: options,
        correct: correct,
        whySteps: whySteps,
        tip: item.tip || "",
        masteryStreak: 0,
        date: formatToday()
      };

      if (existingIdx !== -1) {
        list[existingIdx] = entry;
      } else {
        list.unshift(entry);
      }
      localStorage.setItem("mh-estudos-mistakes", JSON.stringify(list.slice(0, 200)));
      return "saved";
    } catch (e) {
      return null;
    }
  };

  window.mhEstudosGetIssues = function () {
    try {
      var list = JSON.parse(localStorage.getItem("mh-estudos-mistakes") || "[]");
      if (!Array.isArray(list)) return [];
      return list.map(function (it) {
        if (!it.subject) {
          it.subject = inferSubjectFromKey(it.sourceKey || "");
        }
        return it;
      });
    } catch (e) {
      return [];
    }
  };

  window.mhEstudosRecordMasteryHit = function (qText) {
    try {
      if (!qText) return { tracked: false, resolved: false, streak: 0 };
      var list = JSON.parse(localStorage.getItem("mh-estudos-mistakes") || "[]");
      if (!Array.isArray(list)) return { tracked: false, resolved: false, streak: 0 };
      var idx = -1;
      for (var i = 0; i < list.length; i++) {
        if (list[i].q === qText) {
          idx = i;
          break;
        }
      }
      if (idx === -1) return { tracked: false, resolved: false, streak: 0 };
      var nextStreak = Number(list[idx].masteryStreak || 0) + 1;
      if (nextStreak >= 2) {
        list.splice(idx, 1);
        localStorage.setItem("mh-estudos-mistakes", JSON.stringify(list));
        var resCount = Number(localStorage.getItem("mh-estudos-resolved-count") || "0") + 1;
        localStorage.setItem("mh-estudos-resolved-count", String(resCount));
        return { tracked: true, resolved: true, streak: nextStreak };
      }
      list[idx].masteryStreak = nextStreak;
      localStorage.setItem("mh-estudos-mistakes", JSON.stringify(list));
      return { tracked: true, resolved: false, streak: nextStreak };
    } catch (e) {
      return { tracked: false, resolved: false, streak: 0 };
    }
  };

  window.mhEstudosRemoveIssue = function (qText) {
    try {
      var list = window.mhEstudosGetIssues().filter(function (it) {
        return it.q !== qText;
      });
      localStorage.setItem("mh-estudos-mistakes", JSON.stringify(list));
      return list;
    } catch (e) {
      return [];
    }
  };

  window.mhEstudosClearIssues = function () {
    try {
      localStorage.removeItem("mh-estudos-mistakes");
    } catch (e) {
      // ignore
    }
  };

  window.mhEstudosRestoreIssues = function (list) {
    try {
      if (!Array.isArray(list)) return;
      localStorage.setItem("mh-estudos-mistakes", JSON.stringify(list));
    } catch (e) {}
  };

  window.mhEstudosRestoreIssue = function (entry, index) {
    try {
      if (!entry) return;
      var list = window.mhEstudosGetIssues().filter(function (it) { return it.q !== entry.q; });
      var pos = typeof index === "number" && index >= 0 && index <= list.length ? index : 0;
      list.splice(pos, 0, entry);
      localStorage.setItem("mh-estudos-mistakes", JSON.stringify(list));
    } catch (e) {}
  };

  window.mhEstudosSaveProgress = function (data) {
    try {
      var key = getBatteryKey();
      if (!key || !data) return;
      var map = JSON.parse(localStorage.getItem("mh-estudos-progress") || "{}");
      map[key] = data;
      localStorage.setItem("mh-estudos-progress", JSON.stringify(map));
    } catch (e) {}
  };

  window.mhEstudosLoadProgress = function () {
    try {
      var key = getBatteryKey();
      if (!key) return null;
      var map = JSON.parse(localStorage.getItem("mh-estudos-progress") || "{}");
      return map[key] || null;
    } catch (e) {
      return null;
    }
  };

  window.mhEstudosClearProgress = function () {
    try {
      var key = getBatteryKey();
      if (!key) return;
      var map = JSON.parse(localStorage.getItem("mh-estudos-progress") || "{}");
      if (map[key]) {
        delete map[key];
        localStorage.setItem("mh-estudos-progress", JSON.stringify(map));
      }
    } catch (e) {}
  };

  window.mhEstudosGetAllProgress = function () {
    try {
      return JSON.parse(localStorage.getItem("mh-estudos-progress") || "{}");
    } catch (e) {
      return {};
    }
  };

  window.mhEstudosGetNotes = function () {
    try {
      return JSON.parse(localStorage.getItem("mh-estudos-notes") || "{}");
    } catch (e) {
      return {};
    }
  };

  window.mhEstudosSaveNote = function (topicKey, text) {
    try {
      if (!topicKey) return;
      var map = JSON.parse(localStorage.getItem("mh-estudos-notes") || "{}");
      var clean = String(text || "").trim();
      if (clean) {
        map[topicKey] = String(text);
      } else {
        delete map[topicKey];
      }
      localStorage.setItem("mh-estudos-notes", JSON.stringify(map));
    } catch (e) {}
  };

  window.mhEstudosGetQuestionNotes = function () {
    try {
      return JSON.parse(localStorage.getItem("mh-estudos-qnotes") || "{}");
    } catch (e) {
      return {};
    }
  };

  window.mhEstudosGetQuestionNote = function (qText) {
    try {
      if (!qText) return "";
      var map = window.mhEstudosGetQuestionNotes();
      return typeof map[qText] === "string" ? map[qText] : "";
    } catch (e) {
      return "";
    }
  };

  window.mhEstudosSaveQuestionNote = function (qText, text) {
    try {
      if (!qText) return;
      var map = window.mhEstudosGetQuestionNotes();
      var clean = String(text || "").trim();
      if (clean) {
        map[qText] = String(text);
      } else {
        delete map[qText];
      }
      localStorage.setItem("mh-estudos-qnotes", JSON.stringify(map));
    } catch (e) {}
  };

  window.mhEstudosRecordQuestionStatus = function (qText, status) {
    try {
      var key = getBatteryKey();
      if (!key || !qText) return;
      var map = JSON.parse(localStorage.getItem("mh-estudos-qstatus") || "{}");
      if (!map[key] || typeof map[key] !== "object") map[key] = {};
      map[key][qText] = status;
      localStorage.setItem("mh-estudos-qstatus", JSON.stringify(map));
    } catch (e) {}
  };

  window.mhEstudosGetBatteryQuestionStatus = function (optKey) {
    try {
      var key = optKey || getBatteryKey();
      if (!key) return {};
      var map = JSON.parse(localStorage.getItem("mh-estudos-qstatus") || "{}");
      return map[key] && typeof map[key] === "object" ? map[key] : {};
    } catch (e) {
      return {};
    }
  };

  window.mhEstudosExportBackup = function () {
    var payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {}
    };
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && (k.indexOf("mh-estudos-") === 0 || /_(done|quiz)$/.test(k))) {
          payload.data[k] = localStorage.getItem(k);
        }
      }
      Object.keys(PAPIRAGRAM_BACKUP_KEYS).forEach(function (legacy) {
        var key = PAPIRAGRAM_BACKUP_KEYS[legacy];
        var raw = localStorage.getItem(legacy);
        if (!Object.hasOwn(payload.data, key) && raw !== null) payload.data[key] = raw;
      });
    } catch (e) {}
    return JSON.stringify(payload, null, 2);
  };

  window.mhEstudosImportBackup = function (jsonText) {
    try {
      var parsed = JSON.parse(jsonText);
      var map = parsed && parsed.data && typeof parsed.data === "object" ? parsed.data : parsed;
      if (!map || typeof map !== "object") return { ok: false, count: 0 };
      var count = 0;
      Object.keys(map).forEach(function (k) {
        var key = Object.hasOwn(PAPIRAGRAM_BACKUP_KEYS, k) ? PAPIRAGRAM_BACKUP_KEYS[k] : k;
        if (key !== k && Object.hasOwn(map, key)) return;
        if (key.indexOf("mh-estudos-") === 0 || /_(done|quiz)$/.test(key)) {
          localStorage.setItem(key, String(map[k]));
          count += 1;
        }
      });
      return { ok: count > 0, count: count };
    } catch (e) {
      return { ok: false, count: 0 };
    }
  };

  var toastTimer = null;
  window.mhEstudosShowToast = function (message, onUndo, durationMs) {
    try {
      var ms = typeof durationMs === "number" && durationMs > 0 ? durationMs : 4000;
      var el = document.getElementById("mh-estudos-toast");
      if (!el) {
        el = document.createElement("div");
        el.id = "mh-estudos-toast";
        el.setAttribute("role", "status");
        el.setAttribute("aria-live", "polite");
        el.style.cssText =
          "position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:80;" +
          "display:flex;align-items:center;gap:14px;padding:10px 14px;border-radius:var(--radius-md);" +
          "background:var(--surface-strong);color:var(--text-on-strong);" +
          "box-shadow:var(--shadow-toast);font-size:13px;font-weight:500;" +
          "max-width:calc(100% - 32px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));overflow:hidden;";
        document.body.appendChild(el);
      }
      clearTimeout(toastTimer);
      el.innerHTML = "";

      var msgSpan = document.createElement("span");
      msgSpan.textContent = message;
      el.appendChild(msgSpan);

      if (typeof onUndo === "function") {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = "Desfazer";
        btn.style.cssText =
          "border:0;background:transparent;padding:4px 8px;border-radius:6px;cursor:pointer;" +
          "font:inherit;font-size:13px;font-weight:700;color:var(--text-on-strong-accent);white-space:nowrap;";
        btn.addEventListener("click", function () {
          clearTimeout(toastTimer);
          el.hidden = true;
          onUndo();
        });
        el.appendChild(btn);
      }

      var bar = document.createElement("span");
      bar.setAttribute("aria-hidden", "true");
      bar.style.cssText =
        "position:absolute;left:0;bottom:0;height:2px;width:100%;" +
        "background:var(--text-on-strong-accent);transform-origin:left center;" +
        "transition:transform " + ms + "ms linear;transform:scaleX(1);";
      el.appendChild(bar);

      el.hidden = false;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          bar.style.transform = "scaleX(0)";
        });
      });

      toastTimer = setTimeout(function () {
        el.hidden = true;
      }, ms);
    } catch (e) {}
  };

  function localIsoDate(d) {
    var dt = d || new Date();
    var y = dt.getFullYear();
    var m = String(dt.getMonth() + 1).padStart(2, "0");
    var day = String(dt.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  window.mhEstudosRecordDailyHit = function (n) {
    try {
      var inc = typeof n === "number" && n > 0 ? n : 1;
      var raw = JSON.parse(localStorage.getItem("mh-estudos-daily") || "{}") || {};
      if (!raw.days || typeof raw.days !== "object") raw.days = {};
      if (!raw.goal) raw.goal = 20;
      var today = localIsoDate();
      raw.days[today] = (Number(raw.days[today]) || 0) + inc;
      localStorage.setItem("mh-estudos-daily", JSON.stringify(raw));
      return raw.days[today];
    } catch (e) {
      return 0;
    }
  };

  window.mhEstudosGetDailyStats = function () {
    try {
      var raw = JSON.parse(localStorage.getItem("mh-estudos-daily") || "{}") || {};
      var days = raw.days && typeof raw.days === "object" ? raw.days : {};
      var goal = Number(raw.goal) > 0 ? Number(raw.goal) : 20;
      var today = localIsoDate();
      var todayCount = Number(days[today]) || 0;

      var streak = 0;
      var cursor = new Date();
      if (todayCount === 0) {
        cursor.setDate(cursor.getDate() - 1);
      }
      for (var i = 0; i < 365; i++) {
        var k = localIsoDate(cursor);
        if ((Number(days[k]) || 0) > 0) {
          streak += 1;
          cursor.setDate(cursor.getDate() - 1);
        } else {
          break;
        }
      }
      return { todayCount: todayCount, goal: goal, streak: streak, pct: Math.min(100, Math.round((todayCount / goal) * 100)) };
    } catch (e) {
      return { todayCount: 0, goal: 20, streak: 0, pct: 0 };
    }
  };
})();
