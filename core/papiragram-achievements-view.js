(function (root) {
  "use strict";

  const pg = root.Papiragram;
  const catalog = pg.achievementCatalog;
  const number = new Intl.NumberFormat("pt-BR");
  const sentences = Intl.Segmenter ? new Intl.Segmenter("pt-BR", { granularity: "sentence" }) : null;
  const goalUnits = {
    cards: ["card", "cards"], goal_streak: ["dia", "dias"], goal_days: ["dia", "dias"],
    correct: ["acerto", "acertos"], combo: ["acerto seguido", "acertos seguidos"],
    n3: ["acerto", "acertos"], cebraspe: ["acerto", "acertos"], fgv: ["acerto", "acertos"],
    fcc: ["acerto", "acertos"], recover: ["questão", "questões"], theory: ["revisão", "revisões"],
    mastered: ["assunto", "assuntos"], expert: ["assunto", "assuntos"],
    saved: ["card salvo", "cards salvos"], shared: ["envio", "envios"]
  };
  const icons = {
    award: "M12 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM8 13l-2 9 6-3 6 3-2-9",
    flame: "M13 2c1 5 6 6 6 12a7 7 0 1 1-14 0c0-3 2-4 3-6 0 3 1 3 2 3 1-2 2-5 3-9Z",
    zap: "M13 2 3 14h9l-1 8 10-12h-9l1-8Z",
    calendar: "M3 6h18v15H3zM7 3v6m10-6v6M3 11h18m-13 5 2 2 5-5",
    shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z",
    book: "M12 6v15M3 4c4 0 7 0 9 2 2-2 5-2 9-2v15c-4 0-7 0-9 2-2-2-5-2-9-2Z",
    star: "m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z",
    crown: "m2 5 3 12h14l3-12-6 6-4-7-4 7-6-6Zm3 15h14",
    bookmark: "M6 3h12v18l-6-4-6 4Z",
    share: "M3 3l18 8-8 3-3 8-7-19Zm10 11 8-11",
    lock: "M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5z"
  };

  function el(tag, copy, className) {
    const node = root.document.createElement(tag);
    if (copy != null) node.textContent = copy;
    if (className) node.className = className;
    return node;
  }

  function icon(key) {
    const svg = root.document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const path = root.document.createElementNS(svg.namespaceURI, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", icons[key] || icons.award);
    svg.append(path);
    return svg;
  }

  function renderAchievementBadge(entry, { size = 54, locked = false, showTier = false } = {}) {
    const wrap = el("span", null, "pg-ach-medal");
    wrap.dataset.size = String(size);
    const circle = el("span", null, "pg-ach-medal-face");
    circle.dataset.tier = locked ? "locked" : String(entry?.tier || 1);
    circle.setAttribute("aria-hidden", "true");
    if (entry?.badge_image && !locked) {
      const image = el("img");
      image.alt = "";
      image.src = entry.badge_image;
      const fallback = icon(entry.icon_key);
      image.addEventListener("error", () => image.replaceWith(fallback), { once: true });
      circle.append(image);
    } else {
      circle.append(icon(locked ? "lock" : entry?.icon_key));
    }
    if (locked) circle.append(el("span", "?", "pg-ach-medal-question"));
    if (showTier) wrap.append(el("span", "Nv. " + entry.tier + "/7", "pg-ach-medal-tag"));
    wrap.prepend(circle);
    return wrap;
  }

  function progress(value, max, label) {
    const bar = el("progress", null, "pg-ach-progress");
    bar.value = Math.max(0, Math.min(value, max));
    bar.max = max;
    bar.setAttribute("aria-label", label);
    return bar;
  }

  function reward(row) {
    const value = Number(row.xp) || 0;
    return (value > 0 ? "+" : "") + number.format(value) + " XP";
  }

  function appendPhrase(node, phrase) {
    const parts = sentences ? [...sentences.segment(phrase)].map(part => part.segment) : [phrase];
    for (let index = 0; index < parts.length; index += 2) {
      node.append(el("p", parts.slice(index, index + 2).join("").trim()));
    }
  }

  function revealed(entry, unlock) {
    const row = el("article", null, "pg-native-row pg-ach-revealed");
    const copy = el("div", null, "pg-ach-copy");
    copy.append(el("strong", entry.name), el("small", entry.condition));
    appendPhrase(copy, entry.phrase);
    row.append(renderAchievementBadge(entry), copy,
      el("span", reward(unlock), "pg-ach-pill" + (unlock.historical ? " is-historical" : "")));
    if (unlock.historical) copy.append(el("small", "Histórico"));
    return row;
  }

  function trailRow(trail, metrics, unlocks) {
    const done = trail.levels.filter(level => unlocks.has(level.id));
    const achieved = done.at(-1);
    const next = trail.levels.find(level => !unlocks.has(level.id));
    const target = next || achieved;
    const current = achieved && !next ? target.goal : Math.min(Number(metrics[trail.id]) || 0, target.goal);
    const section = el(done.length ? "details" : "article", null, "pg-ach-trail");
    section.dataset.tier = String(achieved?.tier ?? 0);
    const head = el(done.length ? "summary" : "div", null, "pg-native-row pg-ach-trail-head");
    const copy = el("span", null, "pg-ach-copy");
    const top = el("span", null, "pg-ach-title-line");
    top.append(el("strong", trail.title));
    const marks = el("span", null, "pg-ach-levels");
    marks.setAttribute("aria-hidden", "true");
    for (const level of trail.levels) {
      const mark = el("span");
      if (unlocks.has(level.id)) mark.dataset.complete = "true";
      marks.append(mark);
    }
    const track = el("span", null, "pg-ach-track");
    const units = goalUnits[trail.id];
    const goal = units ? number.format(target.goal) + " " + units[Number(target.goal !== 1)] : number.format(target.goal);
    track.append(progress(current, target.goal, trail.title + " · " + trail.condition), el("small", number.format(current) + " / " + number.format(target.goal)));
    const caption = el("small", null, "pg-ach-trail-caption");
    caption.append(el("span", next ? next.name : "Trilha concluída"),
      el("span", next ? "Próximo: " + goal : null, "pg-ach-next"));
    copy.append(top, caption, marks, track);
    if (done.length) copy.append(el("small", "Ver níveis alcançados", "pg-ach-trail-action"));
    head.append(renderAchievementBadge(achieved || { tier: "0", icon_key: target.icon_key }, { showTier: true }), copy);
    section.append(head);
    if (!done.length) return section;
    const list = el("ul", null, "pg-ach-steps");
    for (const level of done) {
      const unlock = unlocks.get(level.id);
      const step = el("li");
      step.append(el("strong", "Nv. " + level.tier + " ✓ · " + level.name));
      appendPhrase(step, level.phrase);
      step.append(el("small", reward(unlock) + (unlock.historical ? " · Histórico" : "")));
      list.append(step);
    }
    section.append(list);
    return section;
  }

  function mount(section, { legacy, legacyCalculated, initial, userId, streak }) {
    section.classList?.add("pg-ach-panel");
    const overall = el("div", null, "pg-ach-overall");
    const count = el("h3", null, "pg-gam-sec-title");
    const track = el("div");
    overall.append(count, track);
    const filters = el("div", null, "pg-native-chips pg-ach-filters");
    filters.setAttribute("role", "group");
    filters.setAttribute("aria-label", "Filtrar conquistas");
    const list = el("div", null, "pg-gam-flat-list");
    const buttons = [];
    let data = initial;
    let active = 0;
    let failed = false;

    function render() {
      const metrics = data?.metrics || {};
      const unlocks = new Map((data?.unlocks || []).filter(row => catalog.byId[row.achievement_id])
        .map(row => [row.achievement_id, row]));
      count.textContent = number.format(unlocks.size) + " de " + number.format(catalog.entries.length) + " conquistas";
      track.replaceChildren(progress(unlocks.size, catalog.entries.length, "Progresso geral das conquistas"));
      buttons.forEach((button, index) => button.setAttribute("aria-pressed", String(active === index)));
      const open = [...list.querySelectorAll("details[open]")].map(item => item.dataset.trail);
      const rows = [];
      list.dataset.layout = active === 0 ? "trails" : "grid";
      if (failed && !data) rows.push(el("p", "Entre no feed com conexão para carregar seu progresso.", "pg-ach-empty"));
      else if (data && !data.active) rows.push(el("p", "O progresso das trilhas aparecerá quando o catálogo estiver ativo na sua conta.", "pg-ach-empty"));
      if (active === 0) {
        for (const trail of catalog.trails) {
          const row = trailRow(trail, metrics, unlocks);
          row.dataset.trail = trail.id;
          row.open = open.includes(trail.id);
          rows.push(row);
        }
      } else if (active === 1) {
        for (const entry of catalog.secrets.filter(entry => unlocks.has(entry.id))) rows.push(revealed(entry, unlocks.get(entry.id)));
        for (const entry of catalog.secrets.filter(entry => !unlocks.has(entry.id))) {
          const row = el("div", null, "pg-native-row pg-ach-revealed");
          row.append(renderAchievementBadge(null, { locked: true }),
            el("span", "Bloqueada", "pg-ach-copy"));
          rows.push(row);
        }
      } else {
        for (const entry of catalog.entries.filter(entry => unlocks.has(entry.id))) rows.push(revealed(entry, unlocks.get(entry.id)));
        if (!unlocks.size) rows.push(el("p", "As conquistas concluídas vão aparecer aqui.", "pg-ach-empty"));
        if (legacy.length || legacyCalculated.length) {
          rows.push(el("h3", "Legado", "pg-ach-legacy-title"));
          for (const [heading, items] of [["Títulos registrados", legacy], ["Marcos calculados", legacyCalculated]]) {
            if (!items.length) continue;
            rows.push(el("h4", heading, "pg-ach-legacy-title"));
            for (const item of items) {
              const row = el("div", null, "pg-native-row pg-ach-revealed");
              const copy = el("span", null, "pg-ach-copy");
              copy.append(el("strong", item.title), el("small", item.desc));
              row.append(renderAchievementBadge({ icon_key: item.icon }), copy);
              rows.push(row);
            }
          }
        }
      }
      list.replaceChildren(...rows);
    }

    for (const [index, label] of ["Trilhas (15)", "Secretas (30)", "Concluídas"].entries()) {
      const button = el("button", label, "pg-native-chip");
      button.type = "button";
      button.addEventListener("click", () => { active = index; render(); });
      filters.append(button);
      buttons.push(button);
    }
    section.append(overall);
    if (streak) section.append(streak);
    section.append(filters, list);
    render();
    pg.achievementClient.load(userId).then(next => {
      if (next && section.isConnected) { data = next; render(); }
    }).catch(() => { if (section.isConnected) { failed = true; render(); } });
    section.addEventListener("focusout", event => {
      if (event.relatedTarget && section.contains(event.relatedTarget)) return;
      const cached = pg.achievementClient.cached(userId);
      if (cached && cached !== data) { data = cached; render(); }
    });
    return section;
  }

  function renderToast(container, entry, unlock, open, dismiss) {
    const main = el("button", null, "pg-ach-toast-action");
    main.type = "button";
    const words = el("span", null, "pg-ach-copy");
    const level = Number(entry.tier);
    words.append(el("small", "Conquista desbloqueada" + (level ? " · Nv. " + level : "")),
      el("strong", entry.name), el("span", entry.phrase, "pg-ach-toast-phrase"));
    main.append(renderAchievementBadge(entry, { size: 44 }), words, el("span", reward(unlock), "pg-ach-pill"));
    const close = el("button", "×", "pg-ach-toast-close");
    close.type = "button";
    close.setAttribute("aria-label", "Dispensar conquista");
    main.addEventListener("click", () => { open(main); dismiss(); });
    close.addEventListener("click", dismiss);
    container.replaceChildren(main, close);
  }

  pg.achievementView = Object.freeze({ mount, renderAchievementBadge, renderToast });
})(window);

