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

  function appendBadgeArt(container, imageSrc, alt, iconKey) {
    const fallback = icon(iconKey);
    if (imageSrc) {
      const image = el("img");
      image.alt = alt;
      image.addEventListener("error", () => image.replaceWith(fallback), { once: true });
      image.src = imageSrc;
      container.append(image);
    } else {
      container.append(fallback);
    }
  }

  function renderTrailBadgeFrame({ level, imageSrc, alt, size = "sm", iconKey }) {
    const frame = el("span", null, "pg-ach-trail-frame");
    frame.dataset.tier = String(Math.min(7, Math.max(1, Math.trunc(Number(level)) || 1)));
    frame.dataset.size = size;
    const ring = el("span", null, "pg-ach-trail-ring");
    const center = el("span", null, "pg-ach-trail-center");
    appendBadgeArt(center, imageSrc, alt, iconKey);
    ring.append(center);
    frame.append(ring);
    return frame;
  }

  function renderAchievementBadge(entry, { size, locked = false, showTier = false } = {}) {
    const wrap = el("span", null, "pg-ach-medal");
    let circle;
    if (!locked && Number(entry?.tier) > 0) {
      circle = renderTrailBadgeFrame({
        level: entry.tier, imageSrc: entry.badge_image, alt: entry.name, size, iconKey: entry.icon_key
      });
      wrap.dataset.size = circle.dataset.size;
    } else {
      wrap.dataset.size = String(size ?? 54);
      circle = el("span", null, "pg-ach-medal-face");
      circle.dataset.tier = locked && !entry ? "locked" : String(entry?.tier ?? 1);
      appendBadgeArt(circle, entry?.badge_image, "", entry?.icon_key || (locked ? "lock" : undefined));
      if (locked && !entry) circle.append(el("span", "?", "pg-ach-medal-question"));
    }
    circle.setAttribute("aria-hidden", "true");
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
    const row = el("button", null, "pg-native-row pg-ach-revealed");
    row.type = "button";
    row.addEventListener("click", () => openCelebration(entry, unlock, row));
    const copy = el("div", null, "pg-ach-copy");
    copy.append(el("strong", entry.name), el("small", entry.condition));
    appendPhrase(copy, entry.phrase);
    row.append(renderAchievementBadge(entry), copy,
      el("span", reward(unlock), "pg-ach-pill" + (unlock.historical ? " is-historical" : "")));
    if (unlock.historical) copy.append(el("small", "Histórico"));
    return row;
  }

  function secretTile(entry, unlock) {
    const tile = el(unlock ? "button" : "div", null, "pg-native-row pg-ach-revealed pg-ach-secret");
    tile.append(renderAchievementBadge(entry, { locked: !unlock }),
      el("strong", unlock ? entry.name : "Secreta", "pg-ach-copy"));
    if (!unlock) return tile;

    tile.type = "button";
    tile.addEventListener("click", () => openCelebration(entry, unlock, tile));
    return tile;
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
    const remaining = Math.max(0, target.goal - current);
    const units = goalUnits[trail.id];
    const goal = number.format(remaining) + (units ? " " + units[Number(remaining !== 1)] : "");
    const caption = el("small", null, "pg-ach-trail-caption");
    caption.append(el("span", next ? "Próximo nível · " + next.name : "Trilha concluída"));
    if (next) {
      const prefix = current === 0 ? "Meta: " : remaining === 1 ? "Falta " : "Faltam ";
      caption.append(el("span", remaining > 0 ? prefix + goal : "Meta alcançada", "pg-ach-next"));
    }
    copy.append(top, caption);
    if (done.length) copy.append(el("small", "Ver níveis alcançados", "pg-ach-trail-action"));
    head.append(renderAchievementBadge(achieved || { ...target, tier: 0 }, { showTier: true }), copy);
    section.append(head);
    if (!done.length) return section;
    const list = el("ul", null, "pg-ach-steps");
    for (const level of done) {
      const unlock = unlocks.get(level.id);
      const step = el("li");
      const action = el("button", "Nv. " + level.tier + " ✓ · " + level.name, "pg-ach-step-action");
      action.type = "button";
      action.addEventListener("click", () => openCelebration(level, unlock, action));
      step.append(action);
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
      if (active === 0) {
        for (const trail of catalog.trails) {
          const row = trailRow(trail, metrics, unlocks);
          row.dataset.trail = trail.id;
          row.open = open.includes(trail.id);
          rows.push(row);
        }
      } else if (active === 1) {
        const ordered = [...catalog.secrets.filter(entry => unlocks.has(entry.id)),
          ...catalog.secrets.filter(entry => !unlocks.has(entry.id))];
        for (const entry of ordered) rows.push(secretTile(entry, unlocks.get(entry.id)));
      } else {
        rows.push(el("h3", "Minhas Conquistas", "pg-ach-legacy-title"));
        for (const entry of catalog.entries.filter(entry => unlocks.has(entry.id))) {
          rows.push(entry.tier === "secret" ? secretTile(entry, unlocks.get(entry.id)) : revealed(entry, unlocks.get(entry.id)));
        }
        for (const item of [...legacy, ...legacyCalculated]) {
          const row = el("div", null, "pg-native-row pg-ach-revealed");
          const copy = el("span", null, "pg-ach-copy");
          copy.append(el("strong", item.title), el("small", item.desc));
          row.append(renderAchievementBadge({ icon_key: item.icon }), copy);
          rows.push(row);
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
    }).catch(() => {});
    section.addEventListener("focusout", event => {
      if (event.relatedTarget && section.contains(event.relatedTarget)) return;
      const cached = pg.achievementClient.cached(userId);
      if (cached && cached !== data) { data = cached; render(); }
    });
    return section;
  }

  function ornament(path, box = "0 0 24 24") {
    const svg = icon("star");
    svg.setAttribute("viewBox", box);
    svg.children[0].setAttribute("d", path);
    return svg;
  }

  function openCelebration(entry, unlock, trigger, onDismiss) {
    const isSecret = entry.tier === "secret";
    const isUnlocked = Boolean(unlock) && (isSecret || Number(entry.tier) >= 1);
    const title = isSecret && !isUnlocked ? "Conquista secreta" : entry.name;
    const dialog = root.mhPapiragramUi.dialog("pg-ach-secret-dialog", title);
    const panel = dialog.root;
    if (!isUnlocked) {
      panel.append(dialog.close);
      panel.showModal();
      return () => { if (panel.open) panel.close(); };
    }
    const ribbon = el("div", null, "pg-ach-ribbon");
    const fold = "M0 0h20v18H0l5-9z M14 18l6 5v-5z";
    ribbon.append(ornament(fold), icon("award"),
      el("span", entry.tier === "secret" ? "Conquista secreta desbloqueada" : "Conquista desbloqueada"), ornament(fold));
    ribbon.children[1].children[0].setAttribute("d", "M6 2h12v3h4v3c0 3-3 5-6 5a6 6 0 0 1-3 2v4h4v3H7v-3h4v-4a6 6 0 0 1-3-2c-3 0-6-2-6-5V5h4zm0 5H4v1c0 1 1 2 3 3zm12 0-1 4c2-1 3-2 3-3V7z");
    const stage = el("div", null, "pg-ach-stage");
    const rays = ornament(Array.from({length: 16}, (_, i) => {
      const angle = i * Math.PI / 8;
      const point = (r, a) => [50 + r * Math.cos(a), 50 + r * Math.sin(a)].join(" ");
      return "M50 50L" + point(48, angle) + "L" + point(48, angle + .065) + "Z";
    }).join(" "), "0 0 100 100");
    stage.append(rays, el("i", null, "pg-ach-orbit"), el("i", null, "pg-ach-sparks"),
      renderAchievementBadge(entry, { size: entry.tier === "secret" ? undefined : "lg" }));
    const leaves = "M18 32C11 27 7 19 8 8c1 4 3 7 6 9-2-3-2-7 0-11 1 4 3 7 6 8-3-1-5 1-6 4 2-2 5-2 7 0-3 0-5 2-5 5 2-2 4-2 6 0-3 1-4 3-4 6 2-1 4-1 5 1-3 0-5 1-5 2z";
    const criterion = el("div", null, "pg-ach-criterion");
    criterion.append(ornament(leaves, "0 0 24 36"), el("span", entry.condition), ornament(leaves, "0 0 24 36"));
    const card = el("div", null, "pg-ach-celebration-card");
    card.append(stage, el("h3", entry.name, "t-pro-title"), criterion, el("p", "“" + entry.phrase + "”", "t-pro-body"));
    if (unlock.xp > 0) {
      const prize = el("strong", null, "pg-ach-prize t-pro-label");
      prize.append(ornament("M6 3h12l5 7-11 12L1 10zm2 2 4 12 4-12z"), el("span", reward(unlock)));
      card.append(prize);
    }
    card.append(dialog.close);
    if (pg.shareCard) {
      const share = pg.shareCard;
      const data = {
        title, criteria: entry.condition, description: entry.phrase, xp: Number(unlock.xp) || 0,
        imageSrc: entry.badge_image, isSecret, trailLevel: isSecret ? 0 : entry.tier,
        author: pg.state?.getProfile()?.display_name
      };
      card.append(share.createShareButton(() => share.generateAchievementShareCard(data), {
        filename: "papiragram-" + entry.id.replaceAll("_", "-") + ".png",
        title, text: "Desbloqueei “" + title + "” no Papiragram!"
      }));
    }
    panel.append(ribbon, card);
    panel.addEventListener("close", () => {
      if (trigger?.isConnected) trigger.focus();
      onDismiss?.();
    }, { once: true });
    panel.showModal();
    if (onDismiss) {
      pg.celebrations?.playAchievementFanfare();
      pg.celebrations?.triggerSubtleHaptic();
    }
    return () => { if (panel.open) panel.close(); };
  }

  pg.achievementView = Object.freeze({ mount, renderAchievementBadge, openCelebration });
})(window);
