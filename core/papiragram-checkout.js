(function () {
  "use strict";

  const { httpsUrl } = window.mhPapiragramUi;

  function checkoutUrl(plan, session, config = window.PAPIRAGRAM_CHECKOUT_CONFIG) {
    if (!["annual", "monthly"].includes(plan)) throw new TypeError("Plano inválido.");
    const offer = config?.[plan];
    const url = httpsUrl(offer?.url);
    if (!url || !offer.userIdParam || !offer.emailParam || !offer.returnUrlParam) {
      throw new Error("O checkout desse plano ainda está sendo configurado.");
    }
    if (!session?.userId || !session.email) throw new Error("Entre na sua conta para liberar o acesso.");
    const returnUrl = new URL("reels.html?checkout=return", window.location.href);
    url.searchParams.set(offer.userIdParam, session.userId);
    url.searchParams.set(offer.emailParam, session.email);
    url.searchParams.set(offer.returnUrlParam, returnUrl.href);
    return url;
  }

  async function start(plan) {
    if (window.PAPIRAGRAM_LOCAL_ONBOARDING) throw new Error("O checkout está desativado no teste de onboarding.");
    const session = await window.mhSync.getAccessSession();
    window.location.assign(checkoutUrl(plan, session).href);
  }

  function watchActivation(onActive, { checkMs = 5000 } = {}) {
    let stopped = false;
    let checking = false;
    let accountId;
    let socket;
    let heartbeat;
    let retry;
    let nextRef = 0;
    let joined = false;
    let token;
    const topic = "realtime:papiragram-checkout";

    function stop() {
      stopped = true;
      clearInterval(poll);
      clearInterval(heartbeat);
      clearTimeout(retry);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pagehide", stop);
      socket?.close();
    }

    async function check() {
      if (stopped || checking) return;
      checking = true;
      try {
        const session = await window.mhSync.getAccessSession();
        if (stopped) return;
        if (!session || (accountId && session.userId !== accountId)) return stop();
        accountId = session.userId;
        if (!socket && !retry) connect(session);
        else if (joined && socket?.readyState === WebSocket.OPEN && token !== session.accessToken) {
          token = session.accessToken;
          send(socket, topic, "access_token", { access_token: token });
        }
        const profile = await window.mhPapiragramApi.getProfile();
        if (!stopped && profile?.user_id === accountId && profile.is_pro === true) {
          stop();
          onActive(profile);
        }
      } catch (error) { /* A próxima leitura recupera desconexões transitórias. */ }
      finally { checking = false; }
    }

    function send(ws, channel, event, payload) {
      ws.send(JSON.stringify({ topic: channel, event, payload, ref: String(++nextRef) }));
    }

    function connect(session) {
      const config = window.ESTUDOS_SYNC_CONFIG;
      const url = httpsUrl(config?.url);
      if (!url || !config.anonKey || typeof WebSocket !== "function") return;
      url.protocol = "wss:";
      url.pathname = "/realtime/v1/websocket";
      url.search = new URLSearchParams({ apikey: config.anonKey, vsn: "1.0.0" });
      const ws = socket = new WebSocket(url);
      token = session.accessToken;
      ws.addEventListener("open", () => {
        if (stopped || ws !== socket) return ws.close();
        send(ws, topic, "phx_join", {
          access_token: token,
          config: { broadcast: { self: false }, presence: { enabled: false },
            postgres_changes: [{ event: "UPDATE", schema: "public", table: "papiragram_profiles", filter: "user_id=eq." + accountId }] }
        });
        heartbeat = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) send(ws, "phoenix", "heartbeat", {});
        }, 25000);
      });
      ws.addEventListener("message", event => {
        if (stopped || ws !== socket) return;
        let message;
        try { message = JSON.parse(event.data); }
        catch (error) { return; }
        if (message.topic !== topic) return;
        if (message.event === "phx_reply" && !joined) {
          joined = message.payload?.status === "ok";
          if (!joined) ws.close();
        }
        if (message.event === "postgres_changes") check();
        if (message.event === "phx_error" || message.event === "phx_close") ws.close();
      });
      ws.addEventListener("close", () => {
        if (ws !== socket) return;
        socket = null;
        joined = false;
        clearInterval(heartbeat);
        if (!stopped) retry = setTimeout(() => { retry = null; check(); }, 15000);
      });
    }

    const poll = setInterval(check, checkMs);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pagehide", stop, { once: true });
    check();
    return stop;
  }

  window.mhPapiragramCheckout = Object.freeze({ checkoutUrl, start, watchActivation });
})();
