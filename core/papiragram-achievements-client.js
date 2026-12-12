(function (root) {
  "use strict";

  const pg = root.Papiragram;
  const api = root.mhPapiragramApi;
  const accounts = new Map();
  const cachePrefix = "mh-estudos-papiragram-achievements-v1:";
  const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
  let progressSession = null;
  let progressEvents = new Map();

  function account(userId) {
    if (!accounts.has(userId)) {
      let data = null;
      try {
        const previous = JSON.parse(root.localStorage.getItem(cachePrefix + userId));
        if (previous && Array.isArray(previous.unlocks)) data = previous;
      } catch (_) { /* Storage may be disabled. */ }
      accounts.set(userId, { data, sequence: 0, loadedAt: 0 });
    }
    return accounts.get(userId);
  }

  function latestUnlocks(existing, incoming) {
    return [...new Map([...existing, ...incoming].map(row => [row.achievement_id, row])).values()];
  }

  function cached(userId) {
    return userId ? account(userId).data : null;
  }

  function store(userId, state) {
    try { root.localStorage.setItem(cachePrefix + userId, JSON.stringify(state.data)); }
    catch (_) { /* The in-memory cache remains available. */ }
  }

  function publish(userId, added, totalXp) {
    root.dispatchEvent(new CustomEvent("papiragram:achievements-confirmed", {
      detail: { userId, added, totalXp }
    }));
  }

  function load(userId, { force = false } = {}) {
    if (!userId || !api?.getAchievements) return Promise.resolve(null);
    const state = account(userId);
    if (state.pending) return state.pending;
    if (!force && Date.now() - state.loadedAt < 30000) return Promise.resolve(state.data);
    const sequence = state.sequence;
    state.pending = api.getAchievements(userId).then(snapshot => {
      const previous = state.data;
      const known = new Set(previous?.unlocks.map(row => row.achievement_id));
      const missed = (snapshot.unlocks || []).filter(row => !row.historical && (
        row.achievement_id === "secret_report" || (previous && !known.has(row.achievement_id))
      ));
      const unannounced = latestUnlocks(previous?.unannounced || [], missed);
      state.data = state.sequence === sequence || !previous ? { ...snapshot, unannounced } : {
        ...snapshot, ...previous, unannounced,
        unlocks: latestUnlocks(snapshot.unlocks || [], previous.unlocks)
      };
      state.loadedAt = Date.now();
      store(userId, state);
      if (unannounced.length) publish(userId, unannounced, state.data.total_xp);
      return state.data;
    }).finally(() => { state.pending = null; });
    return state.pending;
  }

  function confirmed(userId, result) {
    if (!userId || result?.success === false) return result;
    if (result?.idempotent_replay) {
      load(userId, { force: true }).catch(() => {});
      return result;
    }
    if (!result?.achievement_metrics) return result;
    const state = account(userId);
    const added = result.new_achievements || [];
    state.sequence++;
    state.data = {
      active: true,
      metrics: result.achievement_metrics,
      total_xp: result.total_xp,
      unlocks: latestUnlocks(state.data?.unlocks || [], added),
      unannounced: latestUnlocks(state.data?.unannounced || [], added.filter(row => !row.historical))
    };
    store(userId, state);
    publish(userId, added, result.total_xp);
    load(userId).catch(() => {});
    return result;
  }

  function acknowledge(userId, id) {
    const state = account(userId);
    const unannounced = state.data?.unannounced;
    if (!unannounced?.some(row => row.achievement_id === id)) return;
    state.data.unannounced = unannounced.filter(row => row.achievement_id !== id);
    store(userId, state);
  }

  function events(userId, facts) {
    if (!userId || !facts.length) return;
    const queue = pg.offlineQueue;
    if (queue) {
      try { queue.submit(userId, "achievements", facts); return; }
      catch (_) { /* Try a direct request if local storage is unavailable. */ }
    }
    api.recordAchievementEvents(facts, { expectedUserId: userId }).catch(() => {});
  }

  function fact(type, session, subject, extra = {}) {
    return { id: pg.generateClientEventId(), at: new Date().toISOString(), type, session, subject, ...extra };
  }

  function progressExpanded(userId, discipline) {
    if (!userId || !discipline) return;
    if (progressSession?.userId !== userId) {
      progressSession = { userId, id: pg.generateClientEventId() };
      progressEvents = new Map();
    }
    if (progressEvents.size >= 3 || progressEvents.has(discipline)) return;
    progressEvents.set(discipline, fact("progress", progressSession.id, discipline));
    if (progressEvents.size === 3) events(userId, [...progressEvents.values()]);
  }

  pg.achievementClient = Object.freeze({ cached, load, confirmed, acknowledge, events, fact, progressExpanded, localZone });
})(window);

