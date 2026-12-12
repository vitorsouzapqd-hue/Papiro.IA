(function (root) {
  "use strict";

  const prefix = "mh-sync-papiragram-mutations:";
  const isRetryable = error => error?.name === "AbortError" || error?.code === "PAPIRAGRAM_NETWORK" ||
    error?.status === 401 || error?.status === 408 || error?.status === 429 || error?.status >= 500;

  function create({ storage, transport, online, getUser, lock, notify, broadcast, createId,
    setTimer = setTimeout, clearTimer = clearTimeout, now = Date.now }) {
    let working = null;
    let retry = null;
    let delay = 1500;
    let blockedUser = null;
    let previousTime = 0;
    const listeners = new Map();

    function key(user, id) { return prefix + user + ":" + id; }

    function read(user) {
      if (!user) return [];
      const ownPrefix = key(user, "");
      const entries = [];
      try {
        for (let i = 0; i < storage.length; i++) {
          const name = storage.key(i);
          if (!name?.startsWith(ownPrefix)) continue;
          try {
            const entry = JSON.parse(storage.getItem(name));
            if (entry?.userId === user && name === key(user, entry.idempotency_key)) entries.push(entry);
          } catch (_) {}
        }
      } catch (_) {}
      return entries.sort((a, b) => a.created_at - b.created_at || a.idempotency_key.localeCompare(b.idempotency_key));
    }

    function publish() {
      const user = getUser();
      notify?.("pending", { count: user && (!online() || blockedUser === user) ? read(user).length : 0 });
    }

    function settle({ entry, result, error }) {
      if (getUser() !== entry.userId) return;
      const listener = listeners.get(entry.idempotency_key);
      listeners.delete(entry.idempotency_key);
      listener?.resolve({ queued: false });
      try { listener?.onResult?.(result, error); } finally {
        notify?.("settled", { entry, result, error, handled: Boolean(listener) });
      }
    }

    function releaseWaiting(user) {
      for (const listener of listeners.values()) {
        if (listener.user === user) listener.resolve({ queued: true });
      }
    }

    function retryLater() {
      if (retry || !online()) return;
      retry = setTimer(() => { retry = null; flush(); }, delay);
      delay = Math.min(30000, delay * 2);
    }

    async function drain(user) {
      while (online() && getUser() === user) {
        const entry = read(user)[0];
        if (!entry) break;
        const controller = new AbortController();
        let timeout;
        const deadline = new Promise((_, reject) => {
          timeout = setTimer(() => {
            controller.abort();
            reject(controller.signal.reason);
          }, 5000);
        });
        let result;
        let error;
        try {
          result = await Promise.race([transport(entry, controller.signal), deadline]);
        } catch (failure) {
          if (isRetryable(failure) || !online() || getUser() !== user) {
            blockedUser = user;
            releaseWaiting(user);
            retryLater();
            return;
          }
          error = { code: failure.code, message: failure.message, status: failure.status };
        } finally {
          clearTimer(timeout);
        }

        // Remove only the entry that was sent; a newer toggle has its own key.
        storage.removeItem(key(user, entry.idempotency_key));
        const outcome = { entry, result, error };
        try { settle(outcome); } catch (_) {}
        broadcast?.(outcome);
        blockedUser = null;
        delay = 1500;
      }
      releaseWaiting(user);
    }

    function flush() {
      const user = getUser();
      if (!user || working || !online() || !read(user).length) {
        publish();
        return working;
      }
      working = Promise.resolve().then(() => lock ? lock(user, () => drain(user)) : drain(user))
        .catch(() => {
          blockedUser = user;
          releaseWaiting(user);
          retryLater();
        }).finally(() => {
          working = null;
          publish();
          if (!retry && online() && read(getUser()).length) flush();
        });
      return working;
    }

    function submit(user, type, payload, onResult) {
      if (!user || getUser() !== user) throw new Error("Entre na mesma conta para enviar esta ação.");
      const id = type === "answer" ? payload.clientEventId : type === "achievements" ? payload[0]?.id : createId();
      if (!id || !["answer", "saved", "achievements"].includes(type)) throw new Error("Não deu para guardar esta ação.");
      if (storage.getItem(key(user, id))) {
        flush();
        return Promise.resolve({ queued: true });
      }
      const createdAt = Math.max(previousTime + 1, now());
      previousTime = createdAt;
      const captured = type === "answer" ? { ...payload, answeredAt: payload.answeredAt ?? createdAt } : payload;
      const entry = { userId: user, type, payload: captured, idempotency_key: id, created_at: createdAt };
      storage.setItem(key(user, id), JSON.stringify(entry));
      const result = new Promise(resolve => {
        listeners.set(id, { user, resolve, onResult });
        if (!online() || working || blockedUser === user) resolve({ queued: true });
      });
      flush();
      return result;
    }

    function savedValue(user, cardId) {
      return read(user).filter(entry => entry.type === "saved" && entry.payload.cardId === cardId).at(-1)?.payload.saved;
    }

    return { submit, flush, publish, settle, savedValue };
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { create, isRetryable, prefix };
    return;
  }
  if (root.PAPIRAGRAM_LOCAL_ONBOARDING) return;
  const pg = root.Papiragram;
  let storage;
  try { storage = root.localStorage; } catch (_) { return; }
  const api = root.mhPapiragramApi;
  let channel;
  try { channel = new root.BroadcastChannel("papiragram-mutations"); } catch (_) {}
  const ackKey = "mh-sync-papiragram-mutation-ack";
  const queue = create({
    storage,
    getUser: () => root.mhSync.getSessionUserId?.(),
    online: () => root.navigator.onLine !== false,
    createId: pg.generateClientEventId,
    lock: root.navigator.locks ? (user, drain) => root.navigator.locks.request(prefix + user, drain) : null,
    broadcast: outcome => {
      if (channel) channel.postMessage(outcome);
      else {
        try { storage.setItem(ackKey, JSON.stringify(outcome)); storage.removeItem(ackKey); } catch (_) {}
      }
    },
    notify: (kind, detail) => {
      if (kind === "pending") {
        for (const notice of root.document.querySelectorAll("[data-pg-offline-status]")) {
          notice.hidden = !detail.count;
          const message = detail.count === 1 ? "1 ação aguardando conexão" : detail.count + " ações aguardando conexão";
          if (detail.count && notice.textContent !== message) notice.textContent = message;
        }
      }
      root.dispatchEvent(new CustomEvent("papiragram:offline-" + kind, { detail }));
    },
    transport: (entry, signal) => {
      const options = { signal, expectedUserId: entry.userId };
      if (entry.type === "answer") return api.submitCardAnswer({
        ...entry.payload, answeredAt: entry.payload.answeredAt ?? entry.created_at,
        achievementContext: entry.payload.achievementContext || { ignore_clock: true }, ...options
      });
      if (entry.type === "achievements") return api.recordAchievementEvents(entry.payload, options);
      return api.setCardSaved(entry.payload.cardId, entry.payload.saved, { ...options, answerEvent: entry.payload.answerEvent });
    }
  });
  channel?.addEventListener("message", event => queue.settle(event.data));
  root.addEventListener("online", queue.flush);
  root.addEventListener("offline", queue.publish);
  root.addEventListener("pageshow", queue.flush);
  root.document.addEventListener("mh-auth-changed", queue.flush);
  root.addEventListener("storage", event => {
    if (event.key === ackKey && event.newValue) {
      try { queue.settle(JSON.parse(event.newValue)); } catch (_) {}
    }
    if (event.key?.startsWith(prefix) || event.key === "mh-sync-session") queue.flush();
  });
  pg.offlineQueue = queue;
  queueMicrotask(queue.flush);
})(typeof window !== "undefined" ? window : globalThis);
