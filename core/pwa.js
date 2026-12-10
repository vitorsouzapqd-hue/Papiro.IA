(function () {
  "use strict";

  const APP_VERSION = "local";
  const RELOAD_KEY = "pg_sw_last_reload_ts";
  const RELOAD_INTERVAL_MS = 10000;
  const CHECK_INTERVAL_MS = 30000;

  function claimReloadSlot(storage, now = Date.now()) {
    try {
      const last = Number(storage.getItem(RELOAD_KEY));
      const remaining = last > 0 && last <= now ? RELOAD_INTERVAL_MS - (now - last) : 0;
      if (remaining > 0) return remaining;
      storage.setItem(RELOAD_KEY, String(now));
      return 0;
    } catch (_) { return Infinity; }
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { claimReloadSlot };
    return;
  }

  const pwa = window.PapiroPwa = { version: APP_VERSION, checkUpdate: async () => "unsupported" };
  if (navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches) {
    if (document.readyState === "complete") window.scrollTo(0, 0);
    else window.addEventListener("load", () => window.scrollTo(0, 0), { once: true });

    const stopZoom = event => {
      if (event.cancelable) event.preventDefault();
    };
    // Não cancela a rolagem de um dedo nem a restauração do histórico.
    document.addEventListener("gesturestart", stopZoom, { passive: false });
    document.addEventListener("touchmove", event => {
      if (event.touches.length > 1) stopZoom(event);
    }, { passive: false });
  }
  if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
  if (["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) {
    navigator.serviceWorker.getRegistrations().then(function (regs) {
      regs.forEach(function (reg) { reg.unregister(); });
    }).catch(function () {});
    return;
  }
  var scriptUrl = new URL(document.currentScript.src);
  var base = new URL("../", scriptUrl);
  var installEvent;
  var installButton;
  var installed = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isHome = location.pathname === base.pathname || location.pathname === new URL("index.html", base).pathname;
  const workers = navigator.serviceWorker;
  const hadController = Boolean(workers.controller);
  let registration;
  let registrationReady;
  let inFlight;
  let lastCheck = -Infinity;
  let reloadTimer;
  let reloading = false;
  let updatePending = false;
  const observed = new WeakSet();

  function queueReload() {
    updatePending = true;
    if (reloading || document.visibilityState === "hidden") return;
    clearTimeout(reloadTimer);
    let wait;
    try { wait = claimReloadSlot(window.sessionStorage); } catch (_) { return; }
    if (!Number.isFinite(wait)) return;
    if (wait > 0) {
      reloadTimer = setTimeout(queueReload, wait);
      return;
    }
    reloading = true;
    window.location.reload();
  }

  function activateWaiting(reg) {
    if (!reg.waiting) return false;
    reg.waiting.postMessage({ type: "SKIP_WAITING" });
    return true;
  }

  function observeInstall(reg) {
    const worker = reg.installing;
    if (!worker || observed.has(worker)) return;
    observed.add(worker);
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed" && workers.controller) worker.postMessage({ type: "SKIP_WAITING" });
    });
  }

  function controllerVersion() {
    if (!workers.controller || typeof MessageChannel !== "function") return Promise.resolve(null);
    return new Promise(resolve => {
      const channel = new MessageChannel();
      const finish = value => {
        clearTimeout(timer);
        channel.port1.close();
        resolve(value);
      };
      const timer = setTimeout(() => finish(null), 1000);
      channel.port1.onmessage = event => finish(event.data);
      try { workers.controller.postMessage({ type: "GET_VERSION" }, [channel.port2]); }
      catch (_) { finish(null); }
    });
  }

  async function checkUpdate({ force = false } = {}) {
    if (inFlight) return inFlight;
    if (!force && Date.now() - lastCheck < CHECK_INTERVAL_MS) return "throttled";
    lastCheck = Date.now();
    inFlight = (async () => {
      const reg = registration || await registrationReady;
      if (!reg) return "unavailable";
      try {
        if (activateWaiting(reg)) return "updating";
        const version = await controllerVersion();
        if (version && APP_VERSION !== "local" && version !== APP_VERSION) {
          queueReload();
          return "updating";
        }
        await reg.update();
        if (activateWaiting(reg) || reg.installing || updatePending) return "updating";
        return workers.controller ? "current" : "updating";
      } catch (_) { return "unavailable"; }
    })();
    try { return await inFlight; } finally { inFlight = null; }
  }

  pwa.checkUpdate = checkUpdate;
  workers.addEventListener("controllerchange", async () => {
    const version = await controllerVersion();
    if (version ? APP_VERSION !== version : hadController) queueReload();
  });

  function renderInstall() {
    if (!isHome || installed || (!installEvent && !isIOS) || installButton) return;
    var actions = document.querySelector(".mh-topbar__in > div");
    if (!actions) return;
    installButton = document.createElement("button");
    installButton.type = "button";
    installButton.className = "mh-btn mh-btn--quiet mh-btn--sm mh-btn--icon";
    installButton.setAttribute("aria-label", "Instalar Papiro IA");
    installButton.title = "Instalar Papiro IA";
    installButton.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/></svg>';
    installButton.addEventListener("click", async function () {
      if (installEvent) {
        var prompt = installEvent;
        installEvent = null;
        installButton.hidden = true;
        await prompt.prompt();
        await prompt.userChoice;
      } else if (isIOS && window.mhEstudosShowToast) {
        window.mhEstudosShowToast("Para instalar, abra no Safari, toque em Compartilhar e em Adicionar à Tela de Início.", null, 10000);
      }
    });
    actions.prepend(installButton);
  }

  window.addEventListener("beforeinstallprompt", function (event) {
    if (!isHome || installed) return;
    event.preventDefault();
    installEvent = event;
    if (installButton) installButton.hidden = false;
    renderInstall();
  });
  window.addEventListener("appinstalled", function () {
    installed = true;
    installEvent = null;
    if (installButton) installButton.remove();
  });
  function boot() {
    renderInstall();
    registrationReady = workers.register(new URL("sw.js", base), { scope: base.pathname, updateViaCache: "none" })
      .then(reg => {
        registration = reg;
        activateWaiting(reg);
        observeInstall(reg);
        reg.addEventListener("updatefound", () => observeInstall(reg));
        return reg;
      }).catch(() => null);
    void checkUpdate();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (updatePending) queueReload();
    void checkUpdate();
  });
  window.addEventListener("pageshow", event => { if (event.persisted) void checkUpdate(); });
  window.addEventListener("online", () => { void checkUpdate(); });
  setInterval(() => { if (document.visibilityState === "visible") void checkUpdate(); }, 15 * 60 * 1000);
})();
