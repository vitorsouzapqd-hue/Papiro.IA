(function (root) {
  "use strict";

  const SHARED_RUN_PREFIX = "mh-estudos-papiragram-shared-exam-v1:";
  const SHARED_PENDING_PREFIX = "mh-estudos-papiragram-shared-pending-v1:";
  const TOKEN_PATTERN = /^[a-z0-9]{6,16}$/i;

  function parseSharedToken(input) {
    const value = String(input ?? "").trim();
    if (TOKEN_PATTERN.test(value)) return value.toLowerCase();
    if (!/^(?:https?:\/\/|\/|reels\.html\?|\?)/i.test(value)) return "";
    try {
      const url = new URL(value, root.location?.href || "https://papiroia.vercel.app/reels.html");
      const codes = url.searchParams.getAll("simulado");
      return /^https?:$/.test(url.protocol) && codes.length === 1 && TOKEN_PATTERN.test(codes[0])
        ? codes[0].toLowerCase() : "";
    } catch (_) {
      return "";
    }
  }

  function newAttemptId() {
    if (root.crypto.randomUUID) return root.crypto.randomUUID();
    const bytes = root.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
  }

  function saveSharedRun(storage, token, run) {
    if (!storage?.setItem || !token || !run) return;
    try {
      storage.setItem(SHARED_RUN_PREFIX + token, JSON.stringify(run.exportState?.() || run));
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

  function savePendingSubmission(storage, token, submission, preview, expired = false) {
    if (!storage?.setItem || !token || !submission) return false;
    try {
      storage.setItem(SHARED_PENDING_PREFIX + token, JSON.stringify({ token, submission, preview, expired, savedAt: Date.now() }));
      return true;
    } catch (_) { return false; }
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

  function listSharedDrafts(storage) {
    const drafts = new Map();
    try {
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i) || "";
        if (key.startsWith(SHARED_RUN_PREFIX)) {
          const token = key.slice(SHARED_RUN_PREFIX.length);
          const state = loadSharedRun(storage, token);
          if (state && !drafts.get(token)?.pending) drafts.set(token, {
            token, title: state.exam.title,
            answered: (state.answers || []).filter(([, answer]) => answer?.option_id != null).length,
            total: state.exam.questions.length, savedAt: state.savedAt
          });
        }
        if (key.startsWith(SHARED_PENDING_PREFIX)) {
          const token = key.slice(SHARED_PENDING_PREFIX.length);
          const pending = loadPendingSubmission(storage, token);
          if (pending) drafts.set(token, {
            token, title: pending.preview?.title, pending: true,
            answered: pending.preview?.answered, total: pending.preview?.question_count, savedAt: pending.savedAt
          });
        }
      }
    } catch (_) {}
    return [...drafts.values()].sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  }

  async function loadSharedAttempt(api, storage, token) {
    const pending = loadPendingSubmission(storage, token);
    let unlocked;
    if (pending) {
      try { unlocked = await api.submitSharedMockExam(token, pending.submission); }
      catch (_) {}
    }
    const saved = loadSharedRun(storage, token);
    if (saved && !saved.exam.attemptId) saved.exam.attemptId = newAttemptId();
    return { pending, unlocked, saved };
  }

  function openLinkSheet({ uiKit, quantity, available, onOpen, onGenerate }) {
    const { element: el, actionButton, chipBar, bottomSheet } = uiKit;
    const sheet = bottomSheet({
      mode: "dialog", title: "Simulado por link", padded: true, bodyClassName: "pg-exam-link-sheet-body"
    });
    const form = el("form", null, "pg-exam-code-row");
    const input = el("input", null, "pg-sim-select");
    input.type = "text";
    input.placeholder = "Cole um código ou link";
    input.autocapitalize = "off";
    input.setAttribute("aria-label", "Código ou link do simulado");
    const status = el("p", null, "pg-exam-status");
    status.setAttribute("role", "status");
    form.append(input, actionButton({ label: "Abrir", variant: "primary", type: "submit", fullWidth: false }));
    form.addEventListener("submit", event => {
      event.preventDefault();
      const token = parseSharedToken(input.value);
      if (token) {
        sheet.close();
        onOpen(token);
      } else {
        status.textContent = "Cole um link de simulado ou um código de 6 a 16 letras e números.";
        input.focus();
      }
    });
    sheet.body.append(form, status);

    const sizes = [5, 10].filter(size => available == null || available >= size);
    if (sizes.length) {
      let size = sizes.includes(quantity) ? quantity : sizes[0];
      const chips = chipBar({
        items: sizes.map(id => ({ id, label: id + " questões" })),
        value: size, ariaLabel: "Quantidade de questões no link",
        onSelect: next => { size = next; chips.sync(next); }
      });
      const published = el("a", null, "pg-btn pg-btn--text");
      published.hidden = true;
      const shareStatus = el("p", null, "pg-exam-status");
      shareStatus.setAttribute("role", "status");
      const generate = actionButton({
        label: "Gerar link (Pro)", variant: "secondary",
        onClick: async () => {
          const result = await onGenerate({ quantity: size, btn: generate, setStatus: message => {
            shareStatus.textContent = message;
          } });
          if (result?.shareUrl) {
            published.href = result.shareUrl;
            published.textContent = result.shareUrl;
            published.hidden = false;
          }
        }
      });
      const linkHead = el("div", null, "pg-section-head");
      linkHead.append(el("h2", "Gerar link com os filtros atuais"));
      sheet.body.append(
        el("div", null, "pg-section-divider"),
        linkHead,
        chips, generate, shareStatus, published
      );
    }
    sheet.open();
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
        setStatus?.(res?.error || (res?.code === "NO_QUESTIONS"
          ? "Há menos questões neste filtro do que o link precisa."
          : "Não foi possível gerar o link agora."));
        return null;
      }
      const origin = root.location?.origin && /^https?:/i.test(root.location.origin)
        ? root.location.origin
        : "https://papiragram.vercel.app";
      const shareUrl = origin + (res.share_path || ("/reels.html?simulado=" + res.token));
      if (root.navigator?.share) {
        try {
          await root.navigator.share({
            title: "Desafio de Simulado no Papiragram",
            text: "Resolva este simulado de " + res.question_count + " questões comigo.\n\n" + root.Papiragram.brand.BRAND_SIGNATURE,
            url: shareUrl
          });
          setStatus?.("Compartilhado.");
          return { ...res, shareUrl };
        } catch (err) {
          if (err?.name === "AbortError") {
            setStatus?.("Link pronto. O compartilhamento foi cancelado.");
            return { ...res, shareUrl };
          }
        }
      }
      if (root.navigator?.clipboard?.writeText) {
        try {
          await root.navigator.clipboard.writeText(shareUrl);
          setStatus?.("Link copiado.");
          return { ...res, shareUrl };
        } catch (_) {}
      }
      setStatus?.("Link pronto: " + shareUrl);
      return { ...res, shareUrl };
    } catch (_) {
      setStatus?.("Não foi possível gerar o link agora.");
      return null;
    }
  }

  const sharedApi = Object.freeze({
    SHARED_RUN_PREFIX,
    SHARED_PENDING_PREFIX,
    parseSharedToken,
    newAttemptId,
    saveSharedRun,
    loadSharedRun,
    clearSharedRun,
    savePendingSubmission,
    loadPendingSubmission,
    clearPendingSubmission,
    listSharedDrafts,
    loadSharedAttempt,
    openLinkSheet,
    publishAndCopyLink
  });
  if (typeof module === "object" && module.exports) module.exports = sharedApi;
  else root.Papiragram = Object.assign(root.Papiragram || {}, { examShared: sharedApi });
})(typeof window !== "undefined" ? window : globalThis);
