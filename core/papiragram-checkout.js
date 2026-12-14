(function () {
  "use strict";

  const origins = new Set(["https://asaas.com", "https://sandbox.asaas.com"]);
  const messages = {
    AUTH_REQUIRED: "Crie sua conta grátis ou entre para liberar a assinatura.",
    CHECKOUT_ALREADY_OPEN: "Já existe um pagamento em andamento. Conclua ou expire o checkout antes de abrir outro.",
    CHECKOUT_UNCONFIGURED: "O checkout Pro está em liberação e será ativado em breve. Seu interesse já foi registrado."
  };

  function checkoutError(message, code, status = null) {
    const error = new Error(message);
    if (code) error.code = code;
    if (status != null) error.status = status;
    return error;
  }

  async function start({ cycle, method, trigger, view }) {
    /* dev-only:start */
    const local = new CustomEvent("papiragram:checkout-requested", { cancelable: true });
    if (!document.dispatchEvent(local)) return;
    /* dev-only:end */
    const session = await window.mhSync?.getAccessSession?.();
    if (!session?.accessToken) throw checkoutError(messages.AUTH_REQUIRED, "AUTH_REQUIRED", 401);
    const response = await fetch("/api/create-checkout", {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(12000),
      headers: { Authorization: "Bearer " + session.accessToken, "Content-Type": "application/json" },
      body: JSON.stringify({ cycle, method, trigger, view })
    }).catch(() => null);
    const result = await response?.json().catch(() => null);
    if (!response?.ok) {
      const code = result?.code || (response?.status === 401 ? "AUTH_REQUIRED" : response?.status === 503 ? "CHECKOUT_UNCONFIGURED" : null);
      throw checkoutError(messages[code] || "O checkout não abriu. Confira a conexão e tente de novo.", code, response?.status || null);
    }
    let url;
    try { url = new URL(result?.url); } catch (_) {}
    if (!url || !origins.has(url.origin) || url.username || url.password ||
      url.pathname !== "/checkoutSession/show" || !url.searchParams.get("id")) {
      throw checkoutError("O checkout não abriu. Tente de novo.", "INVALID_CHECKOUT");
    }
    window.location.assign(url.href);
  }

  window.mhPapiragramCheckout = Object.freeze({ start });
})();
