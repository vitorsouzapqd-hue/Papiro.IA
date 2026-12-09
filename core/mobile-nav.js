/*
  Barra inferior fixa para navegação com o polegar no celular (Papiro IA).
  Visível apenas em telas <= 760px; desktop mantém o fluxo original limpo.
*/
(function () {
  "use strict";

  function getActiveKey() {
    var p = (window.location.pathname || "").toLowerCase();
    if (p.indexOf("caderno-erros") !== -1) return "erros";
    if (p.indexOf("reels") !== -1 || /\/(ligas|loja|progresso)(\.html)?\/?$/.test(p)) return "reels";
    if (p.indexOf("simulado") !== -1) return "simulado";
    if (p.indexOf("painel") !== -1) return "painel";
    if (p.indexOf("guia") !== -1) return "guia";
    return "acervo";
  }

  function svg(d) {
    return '<svg class="mh-ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";
  }

  function renderNav() {
    if (!document.body || document.getElementById("mh-mobile-bottomnav")) return;
    var active = getActiveKey();
    var issuesCount = 0;
    try {
      if (window.mhEstudosGetIssues) issuesCount = window.mhEstudosGetIssues().length;
    } catch (e) {}

    var nav = document.createElement("nav");
    nav.id = "mh-mobile-bottomnav";
    nav.className = "mh-bottomnav mh-mobile-only-nav";
    nav.setAttribute("aria-label", "Navegação principal");

    var items = [
      {
        id: "acervo",
        href: "index.html",
        label: "Acervo",
        icon: svg('<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M8 7h8M8 11h6"/>')
      },
      {
        id: "erros",
        href: "caderno-erros.html",
        label: "Erros",
        badge: issuesCount,
        icon: svg('<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="m10 10 4 4"/><path d="m14 10-4 4"/>')
      },
      {
        id: "reels",
        href: "reels.html",
        label: "Reels",
        isIg: true,
        icon: svg('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M3 8h18"/><path d="m10 3-2 5"/><path d="m15 3-2 5"/><path d="m10.5 11.5 5 3-5 3z"/>')
      },
      {
        id: "simulado",
        href: "simulado.html",
        label: "Simulado",
        icon: svg('<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>')
      },
      {
        id: "painel",
        href: "painel.html",
        label: "Painel",
        icon: svg('<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>')
      }
    ];

    nav.innerHTML = items.map(function (it) {
      var cur = active === it.id ? ' aria-current="page"' : "";
      var extraCls = it.isIg ? " mh-bottomnav__item--ig" : "";
      var badgeHtml = it.badge > 0
        ? '<span class="mh-bottomnav__badge">' + (it.badge > 99 ? "99+" : it.badge) + "</span>"
        : "";
      return (
        '<a href="' + it.href + '" class="mh-bottomnav__item' + extraCls + '"' + cur + ">" +
          '<span class="mh-bottomnav__pill">' + it.icon + badgeHtml + "</span>" +
          "<span>" + it.label + "</span>" +
        "</a>"
      );
    }).join("");

    document.body.appendChild(nav);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderNav);
  } else {
    renderNav();
  }
})();
