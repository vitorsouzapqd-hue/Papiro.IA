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

  function initMobileSurface() {
    const html = document.documentElement;
    const theme = document.querySelector('meta[name="theme-color"]');
    const syncTheme = () => {
      const color = getComputedStyle(html).getPropertyValue("--pg-native-bg").trim();
      if (theme && color) theme.content = color;
    };
    syncTheme();
    new MutationObserver(syncTheme).observe(html, { attributes: true, attributeFilter: ["data-theme"] });

    const status = document.createElement("div");
    status.className = "mh-pwa-offline";
    status.setAttribute("role", "status");
    document.body.append(status);
    const syncConnection = () => { status.textContent = navigator.onLine === false ? "Sem conexão" : ""; };
    window.addEventListener("offline", syncConnection);
    window.addEventListener("online", syncConnection);
    window.addEventListener("pageshow", syncConnection);
    syncConnection();

    watchOverlays(html);
    watchKeyboard(html);
  }

  function watchOverlays(html) {
    const selector = "dialog, [aria-modal]";
    const focusable = 'button, input, select, textarea, a[href], summary, [tabindex]';
    const overlays = [];
    let active = null;
    let pageScroll;
    let touch;
    let backdropPress;
    let returnFocus;
    let lastFocus = document.activeElement;

    function tabStops(node) {
      return [...node.querySelectorAll(focusable)].filter(control =>
        control.tabIndex >= 0 && !control.matches(":disabled") && control.getClientRects().length);
    }

    function focusOverlay() {
      if (active instanceof HTMLDialogElement) return;
      tabStops(active)[0]?.focus({ preventScroll: true });
      if (!active.contains(document.activeElement)) {
        active.setAttribute("tabindex", "-1");
        active.focus({ preventScroll: true });
      }
    }

    function syncOverlays() {
      const open = [...document.querySelectorAll(selector)].filter(node =>
        node.matches(":modal") || node.matches('[aria-modal="true"]:not([hidden])') &&
          !node.closest("[hidden]") && node.getClientRects().length);
      for (let i = overlays.length - 1; i >= 0; i--) {
        if (!open.includes(overlays[i])) overlays.splice(i, 1);
      }
      overlays.push(...open.filter(node => !overlays.includes(node)));
      const next = overlays.findLast(node => node.matches(":modal")) || overlays.at(-1) || null;
      if (next === active) return;
      if (next && !pageScroll) {
        pageScroll = { x: window.scrollX, y: window.scrollY };
        returnFocus = lastFocus;
        html.style.setProperty("--pwa-lock-top", -pageScroll.y + "px");
        html.style.setProperty("--pwa-lock-gutter", window.innerWidth - html.clientWidth + "px");
        html.setAttribute("data-pwa-modal-open", "");
        document.addEventListener("touchmove", onTouchMove, { passive: false });
        document.addEventListener("wheel", onWheel, { passive: false });
      }
      active = next;
      if (active) {
        if (!active.contains(document.activeElement)) focusOverlay();
      } else if (pageScroll) {
        const { x, y } = pageScroll;
        pageScroll = null;
        html.removeAttribute("data-pwa-modal-open");
        html.style.removeProperty("--pwa-lock-top");
        html.style.removeProperty("--pwa-lock-gutter");
        document.removeEventListener("touchmove", onTouchMove);
        document.removeEventListener("wheel", onWheel);
        window.scrollTo({ left: x, top: y, behavior: "instant" });
        if (document.activeElement === document.body && returnFocus?.isConnected) {
          returnFocus.focus({ preventScroll: true });
        }
        returnFocus = null;
      }
    }

    function canScroll(target, dx, dy) {
      if (!(target instanceof Element) || !active?.contains(target)) return false;
      const horizontal = Math.abs(dx) > Math.abs(dy);
      const delta = horizontal ? dx : dy;
      for (let node = target; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        const overflow = horizontal ? style.overflowX : style.overflowY;
        if (overflow === "auto" || overflow === "scroll") {
          const offset = horizontal ? node.scrollLeft : node.scrollTop;
          const max = horizontal ? node.scrollWidth - node.clientWidth : node.scrollHeight - node.clientHeight;
          if (delta < 0 ? offset > 0 : offset < max - 1) return true;
          if (max > 1 && (horizontal ? style.overscrollBehaviorX : style.overscrollBehaviorY) === "contain") return false;
        }
        if (node === active) break;
      }
      return false;
    }

    function onTouchMove(event) {
      const point = event.touches[0];
      if (event.touches.length !== 1 || !touch || touch.id !== point.identifier) return;
      const dx = touch.x - point.clientX;
      const dy = touch.y - point.clientY;
      touch.x = point.clientX;
      touch.y = point.clientY;
      if ((dx || dy) && event.cancelable && !canScroll(event.target, dx, dy)) event.preventDefault();
    }

    function onWheel(event) {
      if (!event.ctrlKey && event.cancelable && !canScroll(event.target, event.deltaX, event.deltaY)) event.preventDefault();
    }

    document.addEventListener("touchstart", event => {
      if (!active) return;
      const point = event.touches[0];
      touch = event.touches.length === 1 ? { id: point.identifier, x: point.clientX, y: point.clientY } : null;
    }, { passive: true });
    document.addEventListener("focusin", event => {
      const destination = event.target.closest(selector);
      if (active?.isConnected && active.matches('[aria-modal="true"]:not([hidden])') && !active.contains(event.target) && !destination) {
        focusOverlay();
      }
      if (!destination) lastFocus = event.target;
    });
    document.addEventListener("keydown", event => {
      if (event.key !== "Tab" || event.defaultPrevented || !active?.contains(event.target) ||
          active instanceof HTMLDialogElement) return;
      const controls = tabStops(active);
      const first = controls[0];
      const last = controls.at(-1);
      const limit = event.shiftKey ? first : last;
      if (!controls.includes(event.target) || event.target === limit) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    });

    function outsideDialog(event) {
      if (!(active instanceof HTMLDialogElement) || event.target !== active) return false;
      const bounds = active.getBoundingClientRect();
      return event.clientX < bounds.left || event.clientX >= bounds.right ||
        event.clientY < bounds.top || event.clientY >= bounds.bottom;
    }

    document.addEventListener("pointerdown", event => {
      backdropPress = event.button === 0 && outsideDialog(event) ? active : null;
    }, true);
    document.addEventListener("click", event => {
      if (backdropPress === active && outsideDialog(event)) {
        if (typeof active.requestClose === "function") active.requestClose();
        else if (active.dispatchEvent(new Event("cancel", { cancelable: true }))) active.close();
      }
      backdropPress = null;
    });

    const concernsOverlay = node => node.nodeType === 1 && (node.matches(selector) || node.querySelector(selector));
    new MutationObserver(records => {
      if (records.some(record => record.type === "attributes"
        ? record.attributeName === "aria-modal" || concernsOverlay(record.target)
        : [...record.addedNodes, ...record.removedNodes].some(concernsOverlay))) syncOverlays();
    }).observe(document.body, {
      subtree: true, childList: true, attributes: true, attributeFilter: ["open", "hidden", "aria-modal"]
    });
    syncOverlays();
  }

  function watchKeyboard(html) {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let frame;
    const sync = () => {
      frame = null;
      const editing = document.activeElement?.matches(
        'textarea, input:not([type]), input:is([type="text"], [type="email"], [type="password"], [type="search"], [type="tel"], [type="url"], [type="number"])'
      );
      const bottom = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      const keyboard = editing && viewport.scale <= 1.01 && window.innerHeight - viewport.height > 100;
      html.toggleAttribute("data-pwa-keyboard", keyboard);
      if (keyboard) {
        html.style.setProperty("--pwa-visible-height", viewport.height + "px");
        html.style.setProperty("--pwa-visible-top", Math.max(0, viewport.offsetTop) + "px");
        html.style.setProperty("--pwa-keyboard-bottom", bottom + "px");
      }
    };
    const schedule = () => {
      if (frame == null) frame = requestAnimationFrame(sync);
    };
    viewport.addEventListener("resize", schedule);
    viewport.addEventListener("scroll", schedule);
    document.addEventListener("focusin", schedule);
    document.addEventListener("focusout", schedule);
    schedule();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initMobileSurface, { once: true });
  else initMobileSurface();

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
  const isPapiragram = document.querySelector('link[rel="manifest"][href*="papiragram.webmanifest"]') !== null;
  const installMode = () => installed ? null : installEvent ? "native" : isIOS ? "ios" : null;
  pwa.installMode = installMode;
  pwa.requestInstall = async () => {
    const request = installEvent;
    if (installed || !request) return false;
    installEvent = null;
    try { await request.prompt(); return (await request.userChoice)?.outcome === "accepted"; }
    catch (_) { return false; }
  };
  const notifyInstall = type => window.dispatchEvent(new CustomEvent("papiragram:pwa-" + type));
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
    if ((!isHome && !isPapiragram) || installed) return;
    event.preventDefault();
    installEvent = event;
    if (installButton) installButton.hidden = false;
    renderInstall();
    if (isPapiragram) notifyInstall("available");
  });
  window.addEventListener("appinstalled", function () {
    installed = true;
    installEvent = null;
    if (installButton) installButton.remove();
    if (isPapiragram) notifyInstall("installed");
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
