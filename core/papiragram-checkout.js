(function () {
  "use strict";

  const origins = new Set(["https://asaas.com", "https://sandbox.asaas.com"]);
  const messages = {
    AUTH_REQUIRED: "Sua sessão venceu. Entre de novo para assinar.",
    CHECKOUT_ALREADY_OPEN: "Já existe um pagamento em andamento. Conclua ou expire o checkout antes de abrir outro.",
    CHECKOUT_UNCONFIGURED: "O pagamento ainda não está disponível."
  };

  async function start({ cycle, method, trigger, view }) {
    /* dev-only:start */
    const local = new CustomEvent("papiragram:checkout-requested", { cancelable: true });
    if (!document.dispatchEvent(local)) return;
    /* dev-only:end */
    const session = await window.mhSync?.getAccessSession?.();
    if (!session?.accessToken) throw new Error(messages.AUTH_REQUIRED);
    const response = await fetch("/api/create-checkout", {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(12000),
      headers: { Authorization: "Bearer " + session.accessToken, "Content-Type": "application/json" },
      body: JSON.stringify({ cycle, method, trigger, view })
    }).catch(() => null);
    const result = await response?.json().catch(() => null);
    if (!response?.ok) throw new Error(messages[result?.code] || "O checkout não abriu. Confira a conexão e tente de novo.");
    let url;
    try { url = new URL(result?.url); } catch (_) {}
    if (!url || !origins.has(url.origin) || url.username || url.password ||
      url.pathname !== "/checkoutSession/show" || !url.searchParams.get("id")) {
      throw new Error("O checkout não abriu. Tente de novo.");
    }
    window.location.assign(url.href);
  }

  window.mhPapiragramCheckout = Object.freeze({ start });
})();
