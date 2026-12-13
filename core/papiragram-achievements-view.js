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
    share_sheet: "M12 15V3m-4 4 4-4 4 4M7 10H5v11h14V10h-2",
    trophy: "M8 3h8v6a4 4 0 0 1-8 0V3Zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v6m-4 2h8",
    sparkles: "m10 3 2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Zm9 11v6m-3-3h6",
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

  function appendBadgeArt(container, imageSrc, alt, iconKey, lazy) {
    const fallback = icon(iconKey);
    if (imageSrc) {
      const image = el("img");
      image.alt = alt;
      image.width = 216;
      image.height = 216;
      image.decoding = "async";
      image.loading = lazy ? "lazy" : "eager";
      image.addEventListener("error", () => image.replaceWith(fallback), { once: true });
      image.src = imageSrc;
      container.append(image);
    } else {
      container.append(fallback);
    }
  }

  function renderTrailBadgeFrame({ level, imageSrc, alt, size = "sm", iconKey, lazy }) {
    const frame = el("span", null, "pg-ach-trail-frame");
    frame.dataset.tier = String(Math.min(7, Math.max(1, Math.trunc(Number(level)) || 1)));
    frame.dataset.size = size;
    const ring = el("span", null, "pg-ach-trail-ring");
    const center = el("span", null, "pg-ach-trail-center");
    appendBadgeArt(center, imageSrc, alt, iconKey, lazy);
    ring.append(center);
    frame.append(ring);
    return frame;
  }

  function renderAchievementBadge(entry, { size, locked = false, showTier = false, lazy = false } = {}) {
    const wrap = el("span", null, "pg-ach-medal");
    let circle;
    if (!locked && Number(entry?.tier) > 0) {
      circle = renderTrailBadgeFrame({
        level: entry.tier, imageSrc: entry.badge_image, alt: entry.name, size, iconKey: entry.icon_key, lazy
      });
      wrap.dataset.size = circle.dataset.size;
    } else {
      wrap.dataset.size = String(size ?? 54);
      circle = el("span", null, "pg-ach-medal-face");
      circle.dataset.tier = locked && !entry ? "locked" : String(entry?.tier ?? 1);
      appendBadgeArt(circle, entry?.badge_image, "", entry?.icon_key || (locked ? "lock" : undefined), lazy);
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

  function appendPhrase(node, phrase, tag = "p") {
    const parts = sentences ? [...sentences.segment(phrase)].map(part => part.segment) : [phrase];
    for (let index = 0; index < parts.length; index += 2) {
      node.append(el(tag, parts.slice(index, index + 2).join("").trim()));
    }
  }

  function revealed(entry, unlock, lazy) {
    const row = el("button", null, "pg-native-row pg-ach-revealed");
    row.type = "button";
    row.addEventListener("click", () => openCelebration(entry, unlock, row));
    const copy = el("div", null, "pg-ach-copy");
    copy.append(el("strong", entry.name), el("small", entry.condition));
    appendPhrase(copy, entry.phrase);
    row.append(renderAchievementBadge(entry, { lazy }), copy,
      el("span", reward(unlock), "pg-ach-pill" + (unlock.historical ? " is-historical" : "")));
    if (unlock.historical) copy.append(el("small", "Histórico"));
    return row;
  }

  function secretTile(entry, unlock, lazy) {
    const tile = el(unlock ? "button" : "div", null, "pg-native-row pg-ach-revealed pg-ach-secret");
    tile.append(renderAchievementBadge(entry, { locked: !unlock, lazy }),
      el("strong", unlock ? entry.name : "Secreta", "pg-ach-copy"));
    if (!unlock) {
      tile.dataset.locked = "true";
      return tile;
    }

    tile.type = "button";
    tile.addEventListener("click", () => openCelebration(entry, unlock, tile));
    return tile;
  }

  function trailRow(trail, metrics, unlocks, isOpen, lazy) {
    const done = trail.levels.filter(level => unlocks.has(level.id));
    const achieved = done.at(-1);
    const next = trail.levels.find(level => !unlocks.has(level.id));
    const target = next || achieved;
    const current = achieved && !next ? target.goal : Math.min(Number(metrics[trail.id]) || 0, target.goal);
    const section = el(done.length ? "details" : "article", null, "pg-ach-trail");
    section.dataset.trail = trail.id;
    section.dataset.tier = String(achieved?.tier ?? 0);
    const head = el(done.length ? "summary" : "div", null, "pg-native-row pg-ach-trail-head");
    const copy = el("span", null, "pg-ach-copy");
    copy.append(el("strong", trail.title),
      el("small", next ? "Próximo nível · " + next.name : "Trilha concluída", "pg-ach-trail-caption"));
    const remaining = Math.max(0, target.goal - current);
    const units = goalUnits[trail.id];
    const goal = number.format(remaining) + (units ? " " + units[Number(remaining !== 1)] : "");
    if (next) {
      const prefix = current === 0 ? "Meta: " : remaining === 1 ? "Falta " : "Faltam ";
      copy.append(el("small", remaining > 0 ? prefix + goal : "Meta alcançada", "pg-ach-next"));
    }
    head.append(renderAchievementBadge(achieved || { ...target, tier: 0 }, { showTier: true, lazy }), copy);
    section.append(head);
    if (!done.length) return section;

    const { ICONS } = pg.uiKit;
    const chevron = el("span", null, "pg-native-disclosure-chevron");
    chevron.append(ICONS.chevronDown());
    head.append(chevron);
    const syncExpanded = () => head.setAttribute("aria-expanded", String(section.open));
    section.open = isOpen;
    syncExpanded();
    section.addEventListener("toggle", syncExpanded);

    const list = el("ul", null, "pg-ach-steps");
    list.setAttribute("role", "list");
    for (const level of done) {
      const unlock = unlocks.get(level.id);
      const step = el("li");
      const action = el("button", null, "pg-native-row pg-ach-step-action");
      action.type = "button";
      action.setAttribute("aria-haspopup", "dialog");
      action.addEventListener("click", () => openCelebration(level, unlock, action));

      const stepCopy = el("span", null, "pg-ach-copy");
      const title = el("span", null, "pg-ach-step-title");
      title.append(el("span", "Nv. " + level.tier, "pg-ach-step-level"), el("strong", level.name));
      const description = el("span", null, "pg-ach-step-description");
      appendPhrase(description, level.phrase, "span");
      if (unlock.historical) description.append(el("span", "Histórico"));
      stepCopy.append(title, description);

      const meta = el("span", null, "pg-native-row-right pg-ach-step-meta");
      const arrow = el("span", null, "pg-native-row-chev");
      arrow.append(ICONS.chevronRight());
      meta.append(el("span", reward(unlock)), arrow);
      action.append(stepCopy, meta);
      step.append(action);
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
        for (const [index, trail] of catalog.trails.entries()) {
          rows.push(trailRow(trail, metrics, unlocks, open.includes(trail.id), index >= 4));
        }
      } else if (active === 1) {
        const ordered = [...catalog.secrets.filter(entry => unlocks.has(entry.id)),
          ...catalog.secrets.filter(entry => !unlocks.has(entry.id))];
        for (const [index, entry] of ordered.entries()) {
          rows.push(secretTile(entry, unlocks.get(entry.id), index >= 6));
        }
      } else {
        rows.push(el("h3", "Minhas Conquistas", "pg-ach-legacy-title"));
        for (const entry of catalog.entries.filter(entry => unlocks.has(entry.id))) {
          const unlock = unlocks.get(entry.id);
          const lazy = rows.length > 4;
          rows.push(entry.tier === "secret" ? secretTile(entry, unlock, lazy) : revealed(entry, unlock, lazy));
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

  function openCelebration(entry, unlock, trigger, onDismiss) {
    const isSecret = entry.tier === "secret";
    const isUnlocked = Boolean(unlock) && (isSecret || Number(entry.tier) >= 1);
    const title = isSecret && !isUnlocked ? "Conquista secreta" : entry.name;
    const dialog = root.mhPapiragramUi.dialog("pg-ach-secret-dialog", title);
    const panel = dialog.root;
    panel.addEventListener("close", () => {
      if (trigger?.isConnected) trigger.focus();
      onDismiss?.();
    }, { once: true });
    if (!isUnlocked) {
      panel.append(dialog.close);
      panel.showModal();
      return () => { if (panel.open) panel.close(); };
    }
    const level = "Nível " + entry.tier + " de 7";
    const eyebrow = el("div", null, "pg-ach-eyebrow");
    eyebrow.append(icon(isSecret ? "sparkles" : "trophy"), el("span", isSecret
      ? "Conquista secreta desbloqueada" : "Conquista de trilha • " + level));
    const stage = el("div", null, "pg-ach-stage");
    stage.dataset.tier = String(entry.tier);
    stage.append(renderAchievementBadge(entry, { size: isSecret ? undefined : "lg" }));
    const continuation = el("button", "Continuar estudando", "pg-ach-continue");
    continuation.type = "button";
    continuation.addEventListener("click", () => panel.close());
    dialog.close.className = "pg-ach-close";
    dialog.close.textContent = "×";
    dialog.close.setAttribute("aria-label", "Fechar");
    const card = el("div", null, "pg-ach-celebration-card");
    const prize = el("div", null, "pg-ach-prize");
    prize.append(icon(isSecret ? "zap" : "award"), el("span", (isSecret ? "Conquista secreta" : level) + " • " +
      (unlock.xp > 0 ? reward(unlock) : "Selo Exclusivo")));
    card.append(dialog.close, eyebrow, stage, el("h2", title, "pg-ach-celebration-title"),
      el("p", entry.condition, "pg-ach-criterion"), prize, el("p", "“" + entry.phrase + "”", "pg-ach-quote"));
    if (pg.shareCard) {
      const share = pg.shareCard;
      const data = {
        title, criteria: entry.condition, description: entry.phrase, xp: Number(unlock.xp) || 0,
        imageSrc: entry.badge_image, isSecret, trailLevel: isSecret ? 0 : entry.tier
      };
      card.append(share.createShareButton(() => share.generateAchievementShareCard(data), {
        filename: "papiragram-conquista.png", label: "Compartilhar conquista", icon: icon("share_sheet"),
        title, text: "Desbloqueei “" + title + "”."
      }));
    }
    card.append(continuation);
    panel.append(card);
    panel.showModal();
    if (onDismiss) {
      pg.celebrations?.playAchievementFanfare();
      pg.celebrations?.triggerSubtleHaptic();
    }
    return () => { if (panel.open) panel.close(); };
  }

  pg.achievementView = Object.freeze({ mount, renderAchievementBadge, openCelebration });
})(window);
