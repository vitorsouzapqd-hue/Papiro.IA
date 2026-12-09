(function () {
  "use strict";
  if (window.PAPIRAGRAM_LOCAL_ONBOARDING) return;

  const maxAge = 5 * 60 * 1000;
  const entries = new Map();
  let channel;
  try {
    if (typeof BroadcastChannel === "function") channel = new BroadcastChannel("papiragram-analytics");
  } catch (error) { /* O cache desta página continua funcionando. */ }

  function invalidate() {
    entries.clear();
    document.dispatchEvent(new CustomEvent("papiragram:analytics-invalidated"));
  }

  function studyChanged() {
    invalidate();
    channel?.postMessage("study-changed");
  }

  async function load(days) {
    const session = await window.mhSync.getAccessSession();
    if (!session?.userId) {
      const error = new Error("Entre na conta para acompanhar seu progresso.");
      error.code = "AUTH_REQUIRED";
      throw error;
    }
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const key = [session.userId, timeZone, days].join("|");
    const cached = entries.get(key);
    if (cached && (cached.pending || Date.now() - cached.received < maxAge)) return cached.promise;

    const entry = { pending: true, received: 0 };
    entry.promise = (async () => {
      try {
        const response = await window.mhPapiragramApi.getUserAnalyticsDashboard({ days });
        const active = await window.mhSync.getAccessSession();
        if (active?.userId !== session.userId) throw new Error("A conta mudou. Abra o Progresso novamente.");
        if (response.success === false || !response.summary) throw new Error(response.error || "Resumo indisponível.");
        entry.pending = false;
        entry.received = Date.now();
        return response;
      } catch (error) {
        if (entries.get(key) === entry) entries.delete(key);
        throw error;
      }
    })();
    entries.set(key, entry);
    return entry.promise;
  }

  channel?.addEventListener("message", event => {
    if (event.data === "study-changed") invalidate();
  });
  document.addEventListener("papiragram:question-recorded", studyChanged);
  document.addEventListener("papiragram:batch-completed", studyChanged);
  document.addEventListener("papiragram:weekend-completed", studyChanged);
  window.mhPapiragramAnalytics = Object.freeze({ load });
})();
