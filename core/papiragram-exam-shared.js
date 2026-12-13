(function (root) {
  "use strict";

  const SHARED_RUN_PREFIX = "mh-estudos-papiragram-shared-exam-v1:";
  const SHARED_PENDING_PREFIX = "mh-estudos-papiragram-shared-pending-v1:";

  function saveSharedRun(storage, token, run) {
    if (!storage?.setItem || !token || typeof run?.exportState !== "function") return;
    try {
      storage.setItem(SHARED_RUN_PREFIX + token, JSON.stringify(run.exportState()));
    } catch (_) {}
  }

  function loadSharedRun(storage, token) {
    if (!storage?.getItem || !token) return null;
    try {
      const raw = storage.getItem(SHARED_RUN_PREFIX + token);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.exam?.token === token && Array.isArray(parsed.exam.questions) ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function clearSharedRun(storage, token) {
    if (!storage?.removeItem || !token) return;
    try { storage.removeItem(SHARED_RUN_PREFIX + token); } catch (_) {}
  }

  function savePendingSubmission(storage, token, submission, preview) {
    if (!storage?.setItem || !token || !submission) return;
    try {
      storage.setItem(SHARED_PENDING_PREFIX + token, JSON.stringify({ token, submission, preview, savedAt: Date.now() }));
    } catch (_) {}
  }

  function loadPendingSubmission(storage, token) {
    if (!storage?.getItem || !token) return null;
    try {
      const raw = storage.getItem(SHARED_PENDING_PREFIX + token);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.token === token && parsed.submission ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function clearPendingSubmission(storage, token) {
    if (!storage?.removeItem || !token) return;
    try { storage.removeItem(SHARED_PENDING_PREFIX + token); } catch (_) {}
  }

  async function publishAndCopyLink(api, params, { onPaywall, setStatus } = {}) {
    try {
      setStatus?.("Gerando link compartilhável…");
      const res = await api.createSharedMockExam(params);
      if (!res?.success) {
        if (res?.code === "PRO_REQUIRED") {
          setStatus?.("");
          onPaywall?.("shared_mock_exam");
          return null;
        }
        setStatus?.(res?.error || "Não foi possível gerar o link agora.");
        return null;
      }
      const origin = root.location?.origin && /^https?:/i.test(root.location.origin)
        ? root.location.origin
        : "https://papiragram.vercel.app";
      const shareUrl = origin + (res.share_path || ("/reels.html?simulado=" + res.token));
      let copied = false;
      if (root.navigator?.share) {
        try {
          await root.navigator.share({
            title: "Desafio de Simulado no Papiragram",
            text: "Resolva este simulado de " + res.question_count + " questões comigo no Papiragram.",
            url: shareUrl
          });
          copied = true;
        } catch (err) {
          if (err?.name === "AbortError") {
            setStatus?.("Link pronto: " + shareUrl);
            return { ...res, shareUrl };
          }
        }
      }
      if (!copied && root.navigator?.clipboard?.writeText) {
        try {
          await root.navigator.clipboard.writeText(shareUrl);
          copied = true;
        } catch (_) {}
      }
      setStatus?.(copied ? "Link copiado: " + shareUrl : "Link pronto: " + shareUrl);
      return { ...res, shareUrl };
    } catch (_) {
      setStatus?.("Não foi possível gerar o link agora.");
      return null;
    }
  }

  const sharedApi = Object.freeze({
    SHARED_RUN_PREFIX,
    SHARED_PENDING_PREFIX,
    saveSharedRun,
    loadSharedRun,
    clearSharedRun,
    savePendingSubmission,
    loadPendingSubmission,
    clearPendingSubmission,
    publishAndCopyLink
  });
  if (typeof module === "object" && module.exports) module.exports = sharedApi;
  else root.Papiragram = Object.assign(root.Papiragram || {}, { examShared: sharedApi });
})(typeof window !== "undefined" ? window : globalThis);
