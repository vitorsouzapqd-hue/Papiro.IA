(function () {
  "use strict";

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text, action, primary = false) {
    const node = element("button", text, "mh-btn " + (primary ? "mh-btn--primary" : "mh-btn--secondary"));
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  function httpsUrl(value) {
    if (typeof value !== "string" || !value) return null;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password ? url : null;
    } catch (error) { return null; }
  }

  function localDate(timeZone, now = new Date()) {
    const parts = new Intl.DateTimeFormat("pt-BR", {
      timeZone: timeZone || undefined, year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(now);
    const value = type => parts.find(part => part.type === type).value;
    return [value("year"), value("month"), value("day")].join("-");
  }

  function dialog(className, title) {
    const root = element("dialog", null, className);
    root.setAttribute("aria-label", title);
    const close = button("Fechar", () => root.close());
    root.addEventListener("close", () => root.remove(), { once: true });
    document.body.append(root);
    return { root, close };
  }

  function bindSubpageChrome() {
    const themeBtn = document.getElementById("pg-subpage-theme");
    if (!themeBtn || themeBtn.dataset.pgBound) return;
    themeBtn.dataset.pgBound = "1";
    const ns = "http://www.w3.org/2000/svg";
    function icon(paths) {
      const svg = document.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("width", "16");
      svg.setAttribute("height", "16");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "1.9");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      svg.setAttribute("aria-hidden", "true");
      for (const [tag, attrs] of paths) {
        const node = document.createElementNS(ns, tag);
        for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
        svg.append(node);
      }
      return svg;
    }
    function sync() {
      const dark = document.documentElement.dataset.theme === "dark";
      themeBtn.setAttribute("aria-pressed", String(dark));
      themeBtn.setAttribute("aria-label", dark ? "Ativar tema claro" : "Ativar tema escuro");
      themeBtn.title = dark ? "Ativar tema claro" : "Ativar tema escuro";
      themeBtn.replaceChildren(dark
        ? icon([["circle", { cx: "12", cy: "12", r: "4" }], ["path", { d: "M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" }]])
        : icon([["path", { d: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" }]]));
    }
    themeBtn.addEventListener("click", () => {
      if (window.mhMotion?.toggleTheme) window.mhMotion.toggleTheme(themeBtn, sync);
      else {
        const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem("mh-estudos-theme", next); } catch (e) {}
        sync();
      }
    });
    sync();
  }

  function computeLevel(totalXp) {
    const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
    const phases = [
      { maxLevel: 5, step: 150, name: "Fase de Entrada", desc: "A cada 150 XP (Níveis 1 a 5)" },
      { maxLevel: 15, step: 400, name: "Fase de Ritmo", desc: "A cada 400 XP (Níveis 6 a 15)" },
      { maxLevel: 30, step: 800, name: "Fase de Consistência", desc: "A cada 800 XP (Níveis 16 a 30)" },
      { maxLevel: Infinity, step: 1500, name: "Fase de Domínio", desc: "A cada 1.500 XP (Nível 31+)" }
    ];
    let level = 1;
    let floor = 0;
    let currentPhase = phases[0];
    for (const phase of phases) {
      const levelsInPhase = phase.maxLevel === Infinity ? Infinity : (phase.maxLevel - level + 1);
      const span = levelsInPhase === Infinity ? Infinity : levelsInPhase * phase.step;
      if (xp < floor + span) {
        const offset = Math.floor((xp - floor) / phase.step);
        level += offset;
        floor += offset * phase.step;
        currentPhase = phase;
        break;
      }
      level += levelsInPhase;
      floor += span;
    }
    const nextXp = floor + currentPhase.step;
    const pct = Math.min(100, Math.max(0, Math.round(((xp - floor) * 100) / currentPhase.step)));
    return {
      level,
      xp,
      phase: currentPhase.name,
      phaseDesc: currentPhase.desc,
      floorXp: floor,
      nextXp,
      remaining: Math.max(0, nextXp - xp),
      stepXp: currentPhase.step,
      pct,
      phases
    };
  }

  window.mhPapiragramUi = Object.freeze({ element, button, httpsUrl, localDate, dialog, bindSubpageChrome, computeLevel });
})();
