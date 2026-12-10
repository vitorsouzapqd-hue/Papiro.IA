(function (root) {
  "use strict";

  const BACKUP_SCHEMA = "papiragram-backup-v1";
  const UNIFIED_QUEUE_KEY = "mh-estudos-papiragram-sync-queue-v1";
  const ANON_PROGRESS_KEY = "mh-estudos-papiragram-anon-progress-v1";
  const CYCLE_KEY = "mh-estudos-papiragram-cycle-v1";
  const DAILY_GOAL_KEY = "mh-estudos-papiragram-daily-goal-v1";
  const SOUND_KEY = "mh-estudos-papiragram-sound-v1";
  const REPORTED_CARDS_KEY = "mh-estudos-papiragram-reported-cards-v1";
  const DISPUTED_CARDS_KEY = "mh-estudos-papiragram-disputed-cards-v1";
  const CURATOR_SUMMARY_KEY = "mh-estudos-papiragram-curator-summary-v1";
  const SPRINT_PREFIX = "mh-estudos-papiragram-sprint-best-v1";
  const EPHEMERAL_PREFIXES = [
    "mh-estudos-papiragram-feed-views-v1-",
    "mh-estudos-papiragram-carousels-v1",
    "mh-estudos-papiragram-report-notified-v1",
    "mh-sync-papiragram-mutation-ack"
  ];

  function isQuotaError(err) {
    if (!err) return false;
    return err.name === "QuotaExceededError" ||
      err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      err.code === 22 ||
      err.code === 1014 ||
      /quota/i.test(String(err.message || ""));
  }

  function compactStorage(storage) {
    if (!storage) return 0;
    let freed = 0;
    try {
      const keys = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k) keys.push(k);
      }
      for (const k of keys) {
        if (EPHEMERAL_PREFIXES.some(p => k.startsWith(p))) {
          storage.removeItem(k);
          freed++;
        }
      }
      // Remove apenas itens ja sincronizados da fila unificada se existir
      const rawQ = storage.getItem(UNIFIED_QUEUE_KEY);
      if (rawQ) {
        try {
          const parsedQ = JSON.parse(rawQ);
          if (Array.isArray(parsedQ)) {
            const pendingOnly = parsedQ.filter(item => item && !item.synced).slice(-80);
            storage.setItem(UNIFIED_QUEUE_KEY, JSON.stringify(pendingOnly));
          }
        } catch (_) {}
      }
    } catch (_) {}
    return freed;
  }

  function safeSetItem(key, value, storage = root.localStorage) {
    if (!storage) return false;
    const str = typeof value === "string" ? value : JSON.stringify(value);
    try {
      storage.setItem(key, str);
      return true;
    } catch (err) {
      if (!isQuotaError(err)) return false;
      compactStorage(storage);
      try {
        storage.setItem(key, str);
        return true;
      } catch (_) {
        return false;
      }
    }
  }

  function readJson(key, fallback, storage = root.localStorage) {
    try {
      const raw = storage?.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed != null ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function createUnifiedSync({
    storage = root.localStorage,
    getApi = () => root.Papiragram?.api || root.mhPapiragramApi,
    getUserId = () => root.Papiragram?.state?.getProfile?.()?.user_id || null,
    isOnline = () => root.navigator?.onLine !== false,
    setTimer = setTimeout,
    clearTimer = clearTimeout,
    now = Date.now
  } = {}) {
    let flushTimer = null;
    let flushing = false;
    let backoffMs = 1500;
    const mergedUsers = new Set();

    function readQueue() {
      const list = readJson(UNIFIED_QUEUE_KEY, [], storage);
      return Array.isArray(list) ? list : [];
    }

    function writeQueue(list) {
      safeSetItem(UNIFIED_QUEUE_KEY, JSON.stringify(list), storage);
    }

    function enqueue(type, payload) {
      if (!["answer", "saved", "report"].includes(type)) throw new Error("Tipo inválido na fila offline.");
      const list = readQueue();
      const id = String(payload?.clientEventId || payload?.idempotency_key || (now() + "-" + Math.random().toString(36).slice(2, 8)));
      const exists = list.some(item => item.id === id && item.type === type);
      if (!exists) {
        list.push({ id, type, payload, attempts: 0, createdAt: now(), synced: false });
        writeQueue(list);
      }
      scheduleFlush(150);
      return id;
    }

    function scheduleFlush(delay = 150) {
      if (flushTimer || !isOnline()) return;
      flushTimer = setTimer(() => {
        flushTimer = null;
        flush();
      }, delay);
    }

    async function flush() {
      if (flushing || !isOnline()) return { processed: 0, remaining: readQueue().length };
      const api = getApi();
      if (!api) return { processed: 0, remaining: readQueue().length };

      flushing = true;
      let processed = 0;
      const list = readQueue();
      const remaining = [];
      let hadTransientError = false;

      try {
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          if (!item || item.synced) continue;
          if (!isOnline() || hadTransientError) {
            remaining.push(item);
            continue;
          }
          try {
            if (item.type === "answer" && api.submitCardAnswer) {
              await api.submitCardAnswer(item.payload);
            } else if (item.type === "saved" && api.setCardSaved) {
              await api.setCardSaved(item.payload.cardId, item.payload.saved);
            } else if (item.type === "report" && api.submitCardReport) {
              await api.submitCardReport(item.payload);
            }
            processed++;
          } catch (err) {
            if (err?.status === 409) {
              processed++;
            } else if (err?.code === "AUTH_REQUIRED" || err?.code === "SUPABASE_UNCONFIGURED") {
              remaining.push(item);
            } else {
              item.attempts = (item.attempts || 0) + 1;
              remaining.push(item);
              hadTransientError = true;
            }
          }
        }
        writeQueue(remaining);
        if (!hadTransientError) {
          backoffMs = 1500;
        } else if (remaining.length && isOnline()) {
          const nextDelay = backoffMs;
          backoffMs = Math.min(30000, backoffMs * 2);
          scheduleFlush(nextDelay);
        }
        root.Papiragram?.offlineQueue?.flush?.();
        root.Papiragram?.reports?.flushOutbox?.(api);
      } finally {
        flushing = false;
      }
      return { processed, remaining: remaining.length };
    }

    function readAnonProgress() {
      const def = { attempts: [], savedIds: [], sprintBest: 0, cycleIds: null, updatedAt: 0 };
      const data = readJson(ANON_PROGRESS_KEY, def, storage);
      return {
        attempts: Array.isArray(data?.attempts) ? data.attempts : [],
        savedIds: Array.isArray(data?.savedIds) ? data.savedIds : [],
        sprintBest: Number(data?.sprintBest) || 0,
        cycleIds: Array.isArray(data?.cycleIds) ? data.cycleIds : null,
        updatedAt: Number(data?.updatedAt) || 0
      };
    }

    function writeAnonProgress(data) {
      safeSetItem(ANON_PROGRESS_KEY, JSON.stringify({ ...data, updatedAt: now() }), storage);
    }

    function recordAnonymousAttempt(attempt) {
      if (!attempt?.card_id) return;
      const anon = readAnonProgress();
      anon.attempts.push({
        card_id: attempt.card_id,
        node_id: attempt.node_id || null,
        concept_key: attempt.concept_key || null,
        is_correct: Boolean(attempt.is_correct),
        response_time_ms: Number(attempt.response_time_ms) || 0,
        after_carousel: Boolean(attempt.after_carousel),
        option_id: attempt.option_id || null,
        client_event_id: attempt.clientEventId || ("anon-" + attempt.card_id + "-" + now())
      });
      if (anon.attempts.length > 150) anon.attempts = anon.attempts.slice(-150);
      writeAnonProgress(anon);
    }

    function recordAnonymousSaved(cardId, saved = true) {
      if (!cardId) return;
      const anon = readAnonProgress();
      const set = new Set(anon.savedIds.map(String));
      if (saved) set.add(String(cardId));
      else set.delete(String(cardId));
      anon.savedIds = [...set];
      writeAnonProgress(anon);
    }

    function recordAnonymousSprintBest(score) {
      const val = Number(score) || 0;
      const anon = readAnonProgress();
      if (val > anon.sprintBest) {
        anon.sprintBest = val;
        writeAnonProgress(anon);
      }
      return anon.sprintBest;
    }

    async function mergeAnonymousIntoUser(userId, { analytics = root.Papiragram?.analytics, cycleApi = root.Papiragram?.cycle } = {}) {
      if (!userId || mergedUsers.has(userId)) return { mergedAttempts: 0, mergedSaved: 0, mergedCycle: false };
      mergedUsers.add(userId);
      const anon = readAnonProgress();
      let mergedAttempts = 0;
      let mergedSaved = 0;
      let mergedCycle = false;

      if (anon.attempts.length) {
        for (const att of anon.attempts) {
          analytics?.recordLocalAttempt?.(att);
          enqueue("answer", {
            cardId: att.card_id,
            optionId: att.option_id,
            isCorrect: att.is_correct,
            elapsedMs: att.response_time_ms,
            feedSource: "for_you",
            clientEventId: att.client_event_id,
            afterCarousel: att.after_carousel
          });
          mergedAttempts++;
        }
        anon.attempts = [];
      }

      if (anon.savedIds.length) {
        for (const cardId of anon.savedIds) {
          enqueue("saved", { cardId, saved: true, clientEventId: "anon-save-" + cardId });
          mergedSaved++;
        }
        anon.savedIds = [];
      }

      if (cycleApi) {
        const userCycle = cycleApi.getIds(userId);
        const defaultCycle = anon.cycleIds || cycleApi.getIds("default");
        if (userCycle === null && Array.isArray(defaultCycle) && defaultCycle.length) {
          cycleApi.setIds(defaultCycle, userId);
          mergedCycle = true;
        }
        anon.cycleIds = null;
      }

      if (anon.sprintBest > 0) {
        const sprintKey = SPRINT_PREFIX + "-" + userId;
        const currBest = Number(storage?.getItem(sprintKey) || 0) || 0;
        if (anon.sprintBest > currBest) safeSetItem(sprintKey, String(anon.sprintBest), storage);
        anon.sprintBest = 0;
      }

      writeAnonProgress(anon);
      if (mergedAttempts || mergedSaved) scheduleFlush(100);
      return { mergedAttempts, mergedSaved, mergedCycle };
    }

    function exportBackup() {
      const sprintRecords = {};
      try {
        for (let i = 0; i < (storage?.length || 0); i++) {
          const k = storage.key(i);
          if (k && k.startsWith(SPRINT_PREFIX)) sprintRecords[k] = storage.getItem(k);
        }
      } catch (_) {}

      return {
        schema: BACKUP_SCHEMA,
        exportedAt: new Date(now()).toISOString(),
        app: "Papiragram",
        data: {
          cycle: readJson(CYCLE_KEY, null, storage),
          dailyGoal: readJson(DAILY_GOAL_KEY, null, storage),
          sound: storage?.getItem(SOUND_KEY) ?? "1",
          reportedCards: readJson(REPORTED_CARDS_KEY, {}, storage),
          disputedCards: readJson(DISPUTED_CARDS_KEY, [], storage),
          curatorSummary: readJson(CURATOR_SUMMARY_KEY, { fixedCount: 0, cardIds: [] }, storage),
          anonProgress: readAnonProgress(),
          unifiedQueue: readQueue(),
          sprintRecords
        }
      };
    }

    function importBackup(rawInput) {
      let parsed = rawInput;
      if (typeof rawInput === "string") {
        try {
          parsed = JSON.parse(rawInput);
        } catch (_) {
          throw new Error("Arquivo JSON inválido ou corrompido.");
        }
      }
      if (!parsed || typeof parsed !== "object" || parsed.schema !== BACKUP_SCHEMA || !parsed.data || typeof parsed.data !== "object") {
        throw new Error("Formato de backup incompatível com o Papiragram.");
      }

      const d = parsed.data;
      if (d.cycle && typeof d.cycle === "object") {
        const currentCycle = readJson(CYCLE_KEY, {}, storage);
        const mergedCycle = { ...(currentCycle || {}), ...d.cycle };
        safeSetItem(CYCLE_KEY, JSON.stringify(mergedCycle), storage);
      }

      if (d.dailyGoal && typeof d.dailyGoal === "object") {
        const currGoal = readJson(DAILY_GOAL_KEY, null, storage);
        if (!currGoal || currGoal.date !== d.dailyGoal.date || Number(d.dailyGoal.count || 0) >= Number(currGoal.count || 0)) {
          safeSetItem(DAILY_GOAL_KEY, JSON.stringify(d.dailyGoal), storage);
        }
      }

      if (d.sound === "0" || d.sound === "1") {
        safeSetItem(SOUND_KEY, d.sound, storage);
      }

      if (d.reportedCards && typeof d.reportedCards === "object" && !Array.isArray(d.reportedCards)) {
        const currRep = readJson(REPORTED_CARDS_KEY, {}, storage);
        safeSetItem(REPORTED_CARDS_KEY, JSON.stringify({ ...currRep, ...d.reportedCards }), storage);
      }

      if (Array.isArray(d.disputedCards)) {
        const currDisp = readJson(DISPUTED_CARDS_KEY, [], storage);
        const mergedDisp = [...new Set([...(Array.isArray(currDisp) ? currDisp : []), ...d.disputedCards].map(String))];
        safeSetItem(DISPUTED_CARDS_KEY, JSON.stringify(mergedDisp), storage);
      }

      if (d.curatorSummary && typeof d.curatorSummary === "object") {
        const currSum = readJson(CURATOR_SUMMARY_KEY, { fixedCount: 0, cardIds: [] }, storage);
        const mergedIds = [...new Set([...(currSum?.cardIds || []), ...(d.curatorSummary.cardIds || [])])];
        safeSetItem(CURATOR_SUMMARY_KEY, JSON.stringify({ fixedCount: mergedIds.length, cardIds: mergedIds }), storage);
      }

      if (d.anonProgress && typeof d.anonProgress === "object") {
        const currAnon = readAnonProgress();
        const savedIds = [...new Set([...currAnon.savedIds, ...(d.anonProgress.savedIds || [])])];
        const existingEvt = new Set(currAnon.attempts.map(a => a.client_event_id));
        const extraAtt = (d.anonProgress.attempts || []).filter(a => a?.client_event_id && !existingEvt.has(a.client_event_id));
        writeAnonProgress({
          attempts: [...currAnon.attempts, ...extraAtt].slice(-150),
          savedIds,
          sprintBest: Math.max(currAnon.sprintBest, Number(d.anonProgress.sprintBest) || 0),
          cycleIds: currAnon.cycleIds || d.anonProgress.cycleIds || null
        });
      }

      if (Array.isArray(d.unifiedQueue)) {
        const currQ = readQueue();
        const seenQ = new Set(currQ.map(q => q.type + "|" + q.id));
        const mergedQ = [...currQ, ...d.unifiedQueue.filter(q => q && q.id && !seenQ.has(q.type + "|" + q.id))];
        writeQueue(mergedQ.slice(-150));
      }

      if (d.sprintRecords && typeof d.sprintRecords === "object") {
        for (const [k, v] of Object.entries(d.sprintRecords)) {
          if (!k.startsWith(SPRINT_PREFIX)) continue;
          const prev = Number(storage?.getItem(k) || 0) || 0;
          const next = Number(v) || 0;
          if (next > prev) safeSetItem(k, String(next), storage);
        }
      }

      root.Papiragram?.state?.emit?.("backup:imported", { exportedAt: parsed.exportedAt });
      return { ok: true, exportedAt: parsed.exportedAt };
    }

    function cancelPendingTimer() {
      if (flushTimer) {
        clearTimer(flushTimer);
        flushTimer = null;
      }
    }

    return Object.freeze({
      BACKUP_SCHEMA,
      UNIFIED_QUEUE_KEY,
      ANON_PROGRESS_KEY,
      isQuotaError,
      compactStorage,
      safeSetItem,
      enqueue,
      flush,
      scheduleFlush,
      readQueue,
      readAnonProgress,
      recordAnonymousAttempt,
      recordAnonymousSaved,
      recordAnonymousSprintBest,
      mergeAnonymousIntoUser,
      exportBackup,
      importBackup,
      cancelPendingTimer
    });
  }

  const syncInstance = createUnifiedSync();

  if (typeof module === "object" && module.exports) {
    module.exports = Object.assign({ createUnifiedSync }, syncInstance);
    return;
  }

  root.Papiragram = Object.assign(root.Papiragram || {}, { sync: syncInstance });

  if (root.addEventListener) {
    root.addEventListener("online", () => syncInstance.scheduleFlush(100));
  }
  if (root.document?.addEventListener) {
    root.document.addEventListener("visibilitychange", () => {
      if (root.document.visibilityState === "visible") syncInstance.scheduleFlush(150);
    });
    root.document.addEventListener("papiragram:profile-ready", event => {
      const uid = event.detail?.user_id;
      if (uid) syncInstance.mergeAnonymousIntoUser(uid);
    });
  }
})(typeof window !== "undefined" ? window : globalThis);
