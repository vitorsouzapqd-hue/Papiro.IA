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

  function load(userId) {
    if (!userId || !api?.getAchievements) return Promise.resolve(null);
    const state = account(userId);
    if (state.pending) return state.pending;
    if (Date.now() - state.loadedAt < 30000) return Promise.resolve(state.data);
    const sequence = state.sequence;
    state.pending = api.getAchievements(userId).then(snapshot => {
      if (state.sequence === sequence || !state.data) state.data = snapshot;
      else state.data = {
        ...snapshot, ...state.data,
        unlocks: latestUnlocks(snapshot.unlocks || [], state.data.unlocks)
      };
      state.loadedAt = Date.now();
      store(userId, state);
      const report = snapshot.unlocks?.find(unlock => unlock.achievement_id === "secret_report" && !unlock.historical);
      if (report) root.dispatchEvent(new CustomEvent("papiragram:achievements-confirmed", {
        detail: { userId, added: [report], totalXp: snapshot.total_xp }
      }));
      return state.data;
    }).finally(() => { state.pending = null; });
    return state.pending;
  }

  function confirmed(userId, result) {
    if (!userId || result?.success === false || !result?.achievement_metrics) return result;
    const state = account(userId);
    const added = result.new_achievements || [];
    state.sequence++;
    state.data = {
      active: true,
      metrics: result.achievement_metrics,
      total_xp: result.total_xp,
      unlocks: latestUnlocks(state.data?.unlocks || [], added)
    };
    store(userId, state);
    root.dispatchEvent(new CustomEvent("papiragram:achievements-confirmed", {
      detail: { userId, added, totalXp: result.total_xp }
    }));
    return result;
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

  pg.achievementClient = Object.freeze({ cached, load, confirmed, events, fact, progressExpanded, localZone });
})(window);

