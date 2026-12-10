(function () {
  "use strict";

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
  window.addEventListener("load", function () {
    renderInstall();
    navigator.serviceWorker.register(new URL("sw.js", base), { scope: base.pathname, updateViaCache: "none" })
      .then(function (registration) {
        // A nova versão assume quando todas as janelas antigas forem fechadas.
        // Uma atualização não pode recarregar uma prova ou uma resposta em andamento.
        var notified = false;
        function notifyUpdate() {
          if (notified || !registration.waiting || !navigator.serviceWorker.controller) return;
          notified = true;
          if (window.mhEstudosShowToast) {
            window.mhEstudosShowToast("Atualização pronta. Feche todas as janelas do Papiro IA e abra de novo para usar a nova versão.", null, 9000);
          }
        }
        notifyUpdate();
        registration.addEventListener("updatefound", function () {
          var worker = registration.installing;
          if (worker) worker.addEventListener("statechange", notifyUpdate);
        });
        document.addEventListener("visibilitychange", function () {
          if (document.visibilityState === "visible") registration.update().catch(function () {});
        });
      }).catch(function (error) { console.warn("Papiro IA: o cache offline não ficou disponível.", error); });
  });
})();
