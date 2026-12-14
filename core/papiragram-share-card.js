(function (root) {
  "use strict";

  const pg = root.Papiragram;
  const { BRAND_NAME, BRAND_SLOGAN, BRAND_SHARE_SIGNATURE } = pg.brand;
  const WIDTH = 1080;
  const HEIGHT = 1920;
  const SCALE = 2;
  const center = WIDTH / 2;
  const format = new Intl.NumberFormat("pt-BR");
  const trailRims = ["bronze", "silver", "gold", "gem", "gem", "platinum", "obsidian"];
  const trailRings = ["bronze", "silver", "gold", "sapphire", "emerald", "ruby", "obsidian"];

  function createCard(scope = root.document.documentElement, scale = 1) {
    const canvas = root.document.createElement("canvas");
    canvas.width = WIDTH * scale;
    canvas.height = HEIGHT * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas indisponível.");
    const styles = root.getComputedStyle(scope);
    const token = name => styles.getPropertyValue("--" + name).trim();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.scale(scale, scale);
    return { canvas, ctx, token };
  }

  function exportCelebration({ canvas }) {
    const final = createCard();
    final.ctx.drawImage(canvas, 0, 0, WIDTH, HEIGHT);
    return pg.share.canvasToBlob(final.canvas);
  }

  function circle(ctx, x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function box(ctx, x, y, w, h, radius, fill, border) {
    pg.share.drawRoundedRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function glow(ctx, x, y, radius, tint, opacity) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, tint);
    gradient.addColorStop(1, "transparent");
    ctx.save();
    ctx.globalAlpha = opacity;
    circle(ctx, x, y, radius, gradient);
    ctx.restore();
  }

  function enamel({ ctx, token }, y, radius, offsetX, offsetY) {
    const gradient = ctx.createRadialGradient(center - offsetX, y - offsetY, 0, center, y, radius);
    gradient.addColorStop(0, token("pg-levelup-enamel-light"));
    gradient.addColorStop(1, token("pg-trail-obsidian"));
    circle(ctx, center, y, radius, gradient);
  }

  function backdrop({ ctx, token }, accent, achievement = false) {
    ctx.fillStyle = token("pg-trail-obsidian");
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    glow(ctx, center, 476, 675, accent, achievement ? .16 : .23);
    const margin = achievement ? 120 : 96;
    box(ctx, margin, 280, WIDTH - margin * 2, 1296, 54, token("pg-levelup-enamel-mid"),
      token(achievement ? "pg-share-achievement-border" : "pg-share-card-border"));
    const grain = root.document.createElement("canvas");
    grain.width = grain.height = 256;
    const pixels = grain.getContext("2d");
    const noise = pixels.createImageData(grain.width, grain.height);
    let seed = 32749;
    for (let i = 0; i < noise.data.length; i += 4) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = seed & 1 ? 255 : 0;
      noise.data[i + 3] = 255;
    }
    pixels.putImageData(noise, 0, 0);
    ctx.save();
    ctx.globalAlpha = .025;
    ctx.fillStyle = ctx.createPattern(grain, "repeat");
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }

  function textStyle({ ctx, token }, size, weight, color, family = "font-sans") {
    ctx.font = weight + " " + size + "px " + token(family);
    ctx.fillStyle = token(color);
  }

  function wrap(ctx, text, maxWidth) {
    const lines = [];
    let line = "";
    for (const word of String(text || "").trim().split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function textBlock(card, text, y, { size, weight, color, maxWidth = 728, maxLines }) {
    const { ctx } = card;
    textStyle(card, size, weight, color);
    let lines = wrap(ctx, text, maxWidth);
    while (lines.length > maxLines && size > 20) {
      size -= 2;
      textStyle(card, size, weight, color);
      lines = wrap(ctx, text, maxWidth);
    }
    const spacing = size * 1.28;
    lines.forEach((line, index) => ctx.fillText(line, center, Math.round(y + index * spacing), maxWidth));
    return Math.round(y + lines.length * spacing);
  }

  function pill(card, text, y, { fill, border, color, size = 31 }) {
    const { ctx, token } = card;
    textStyle(card, size, 650, color);
    const w = Math.min(744, Math.ceil((ctx.measureText(text).width + 70) / 2) * 2);
    box(ctx, center - w / 2, y - 32, w, 64, 32, token(fill), token(border));
    ctx.fillStyle = token(color);
    ctx.fillText(text, center, y, w - 50);
  }

  function drawWordmark(card) {
    card.ctx.save();
    card.ctx.textAlign = "center";
    textStyle(card, 88, 400, "pg-ach-white", "font-ig-brand");
    card.ctx.fillText(BRAND_NAME, center, 1670);
    card.ctx.restore();
  }

  function drawStorySignature(card, size = 30, signature = BRAND_SHARE_SIGNATURE) {
    drawWordmark(card);
    card.ctx.save();
    card.ctx.textAlign = "center";
    textStyle(card, size, 700, "pg-share-text");
    card.ctx.letterSpacing = "0.6px";
    card.ctx.fillText(signature, center, 1742, 840);
    card.ctx.restore();
  }

  function metal(ctx, y, radius, stops) {
    const edge = radius / Math.SQRT2;
    const gradient = ctx.createLinearGradient(center - edge, y - edge, center + edge, y + edge);
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    return gradient;
  }

  function rimHighlight({ ctx, token }, y, radius, width = 2) {
    ctx.beginPath();
    ctx.arc(center, y, radius, 0, 2 * Math.PI);
    ctx.lineWidth = width;
    ctx.strokeStyle = metal(ctx, y, radius, [
      [0, token("pg-ach-white")], [.42, token("pg-trail-frame-edge")],
      [.65, token("pg-trail-frame-etch")], [1, token("pg-trail-frame-edge")]
    ]);
    ctx.stroke();
  }

  function laurel(ctx, y, color) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(center, y);
      ctx.scale(side, 1);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(68, 103);
      ctx.quadraticCurveTo(136, 66, 127, -14);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const bend = i / 5;
        const x = 73 + 55 * (1 - (1 - bend) ** 2);
        const leafY = 99 - 20 * i;
        ctx.beginPath();
        ctx.ellipse(x + 8, leafY - 4, 16, 6, -.64 - bend * .82, 0, 2 * Math.PI);
        ctx.ellipse(x - 7, leafY - 8, 12, 5, .55 + bend * .62, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  async function generateLevelUpShareCard({ level, phaseName, phaseTagline, totalXp, progressPercent, isMaxLevel, message }) {
    await pg.share.ensureBrandFontLoaded();
    await root.document.fonts?.ready;
    const card = createCard(undefined, SCALE);
    const { ctx, token } = card;
    const accent = token("pg-levelup-accent");
    const y = 625;
    backdrop(card, accent);
    glow(ctx, center, y, 310, accent, .34);
    const rim = metal(ctx, y, 180, [
      [0, token("pg-ach-white")], [.28, token("pg-levelup-rim-light")],
      [.55, token("pg-levelup-rim-mid")], [.82, token("pg-levelup-rim-reflection")],
      [1, token("pg-levelup-rim-dark")]
    ]);
    circle(ctx, center, y, 180, rim);
    rimHighlight(card, y, 178);
    circle(ctx, center, y, 163, token("pg-levelup-bevel-dark"));
    enamel(card, y, 155, 38, 52);
    rimHighlight(card, y, 155, 1.5);
    laurel(ctx, y, token("pg-levelup-laurel-dark"));
    textStyle(card, 24, 750, "pg-share-text-muted");
    ctx.letterSpacing = "1px";
    ctx.fillText("NÍVEL", center, y - 58);
    ctx.letterSpacing = "0px";
    textStyle(card, 118, 800, "pg-share-text");
    ctx.fillText(format.format(level), center, y + 25, 185);

    textStyle(card, 60, 800, "pg-share-text");
    ctx.fillText("SUBIU DE NÍVEL!", center, 916, 744);
    pill(card, "⚡ " + phaseName + " • " + format.format(totalXp) + " XP acumulados", 1024, {
      fill: "pg-levelup-enamel-dark", border: "pg-share-card-border", color: "pg-share-text"
    });
    if (phaseTagline) {
      textBlock(card, phaseTagline, 1102, { size: 30, weight: 600, color: "pg-share-text", maxLines: 2 });
    }
    const maxReached = Boolean(isMaxLevel || Number(level) >= 100);
    const barLabelY = phaseTagline ? 1202 : 1170;
    const barY = phaseTagline ? 1244 : 1212;
    const msgY = phaseTagline ? 1360 : 1332;
    textStyle(card, 30, 700, "pg-share-text-muted");
    ctx.textAlign = "left";
    ctx.fillText("Nv. " + format.format(level), 184, barLabelY);
    ctx.textAlign = "right";
    ctx.fillText(maxReached ? "Nv. 100 · Máximo" : "Nv. " + format.format(Number(level) + 1), 896, barLabelY);
    ctx.textAlign = "center";
    box(ctx, 184, barY, 712, 18, 9, token("pg-share-card-border"));
    const pct = maxReached ? 100 : Math.max(0, Math.min(100, Number(progressPercent) || 0));
    const filled = Math.round(712 * pct / 100);
    if (filled) box(ctx, 184, barY, filled, 18, Math.min(filled / 2, 9), accent);
    textBlock(card, message, msgY, { size: 34, weight: 500, color: "pg-share-text-muted", maxLines: 4 });
    drawStorySignature(card, 24);
    return exportCelebration(card);
  }

  function drawAchievementArt(card, image, y, maxSize, accent) {
    const { ctx, token } = card;
    if (image?.naturalWidth && image.naturalHeight) {
      const ratio = maxSize / Math.max(image.naturalWidth, image.naturalHeight);
      const w = ratio * image.naturalWidth;
      const h = ratio * image.naturalHeight;
      ctx.save();
      ctx.shadowColor = token("pg-levelup-shadow-opacity");
      ctx.shadowBlur = 10 * SCALE;
      ctx.shadowOffsetY = 4 * SCALE;
      ctx.drawImage(image, Math.round(center - w / 2), Math.round(y - h / 2), w, h);
      ctx.restore();
      return;
    }
    ctx.fillStyle = accent;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI / 5 - Math.PI / 2;
      const radius = i % 2 ? 32 : 72;
      const x = center + Math.cos(angle) * radius;
      const pointY = y + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, pointY);
      else ctx.lineTo(x, pointY);
    }
    ctx.closePath();
    ctx.fill();
  }

  async function generateAchievementShareCard({ title, criteria, description, xp, imageSrc, isSecret, trailLevel }) {
    const { loadImageSafe, ensureBrandFontLoaded } = pg.share;
    const url = imageSrc ? new URL(imageSrc, root.document.baseURI).href : "";
    const [image] = await Promise.all([loadImageSafe(url), ensureBrandFontLoaded()]);
    await root.document.fonts?.ready;
    const card = createCard(undefined, SCALE);
    const { ctx, token } = card;
    const index = Math.max(0, Math.min(6, (Math.trunc(trailLevel) || 1) - 1));
    const accentToken = isSecret ? "pg-ach-gold" : "pg-trail-" + trailRings[index] + "-ring";
    const accent = token(accentToken);
    const y = 673;
    backdrop(card, token("pg-levelup-accent"), true);
    glow(ctx, center, y, 323, accent, isSecret ? .36 : .30);
    if (!isSecret) {
      const rimToken = token("pg-trail-" + trailRims[index] + "-rim");
      const stops = [...rimToken.matchAll(/(#[\da-f]+)\s+(\d+)%/gi)]
        .map(([, color, offset]) => [Number(offset) / 100, color]);
      circle(ctx, center, y, 140, metal(ctx, y, 140, stops));
      rimHighlight(card, y, 138);
      circle(ctx, center, y, 123, accent);
      enamel(card, y, 115, 28, 42);
      rimHighlight(card, y, 115, 1.5);
    }
    drawAchievementArt(card, image, y, isSecret ? 320 : 200, accent);

    textStyle(card, 24, 750, "pg-share-text-muted");
    ctx.letterSpacing = "1px";
    ctx.fillText(isSecret ? "CONQUISTA SECRETA" : "CONQUISTA DE TRILHA", center, 407, 714);
    ctx.letterSpacing = "0px";
    const afterTitle = textBlock(card, title, 894, { size: 60, weight: 800, color: "pg-share-text", maxLines: 2 });
    const afterCriteria = textBlock(card, criteria, afterTitle + 9, {
      size: 32, weight: 550, color: "pg-share-text-muted", maxWidth: 670, maxLines: 3
    });
    const badgeY = afterCriteria + 47;
    const badge = (isSecret ? "Conquista secreta" : "Nível " + (index + 1) + " de 7") +
      " • " + (xp > 0 ? "+" + format.format(xp) + " XP" : "Selo Exclusivo");
    pill(card, badge, badgeY, {
      fill: "pg-levelup-enamel-dark", border: "pg-share-achievement-border", color: "pg-share-text"
    });
    textBlock(card, "“" + description + "”", badgeY + 95, {
      size: 34, weight: 500, color: "pg-share-text-muted", maxWidth: 670, maxLines: 5
    });
    drawStorySignature(card, 24, BRAND_SLOGAN);
    return exportCelebration(card);
  }

  const trackedPngs = new WeakSet();
  async function shareGeneratedCard({ blob, filename, title, text }) {
    if (blob && !trackedPngs.has(blob)) {
      trackedPngs.add(blob);
      pg.funnel?.record("share_card_generated");
    }
    const { navigator } = root;
    const caption = text ? `${text}\n\n${BRAND_SHARE_SIGNATURE}` : BRAND_SHARE_SIGNATURE;
    const file = typeof root.File === "function" ? new root.File([blob], filename, { type: "image/png" }) : null;
    if (file && navigator?.share && navigator.canShare?.({ files: [file] })) {
      if (navigator.userActivation?.isActive === false) return "ready";
      try {
        await navigator.share({ files: [file], title, text: caption });
        pg.funnel?.record("share_card_shared");
        return "shared";
      } catch (error) {
        if (error?.name === "AbortError") return "aborted";
      }
    }
    pg.share.downloadBlob(blob, filename);
    try { await navigator?.clipboard?.writeText(caption); } catch (_) {}
    return "downloaded";
  }

  function createShareButton(generate, { filename, title, text, label = "Compartilhar", icon }) {
    const ui = root.mhPapiragramUi;
    const caption = ui.element("span", label);
    const status = ui.element("span", null, "pg-share-card-status");
    status.setAttribute("role", "status");
    let blob;
    let timer;
    const button = ui.button(label, async () => {
      clearTimeout(timer);
      status.textContent = "";
      button.disabled = true;
      caption.textContent = blob ? label : "Gerando card...";
      try {
        blob ||= await generate();
        const dialog = button.closest("dialog");
        if (!dialog?.open) return;
        const result = await shareGeneratedCard({ blob, filename, title, text });
        caption.textContent = result === "ready" ? "Toque para compartilhar" : label;
        if (result === "downloaded") {
          if (!status.isConnected) dialog.append(status);
          status.textContent = "Card salvo na galeria!";
          timer = setTimeout(() => { status.textContent = ""; }, 2600);
        }
      } catch (_) {
        caption.textContent = "Tentar compartilhar de novo";
      } finally {
        button.disabled = false;
      }
    });
    button.className = "pg-share-card-button";
    button.setAttribute("aria-live", "polite");
    button.replaceChildren(...(icon ? [icon, caption] : [caption]));
    return button;
  }

  function openStoryPreview(title, trigger, getModels) {
    const { element: el, button, dialog } = root.mhPapiragramUi;
    const { bottomSheet, chipBar, actionButton, ICONS } = pg.uiKit;
    const dialogObj = dialog("pg-sheet pg-gam-sheet pg-progress-share-sheet", title);
    const modal = bottomSheet({
      mode: "dialog",
      dialogEl: dialogObj.root,
      closeButton: dialogObj.close,
      className: "pg-gam-sheet pg-progress-share-sheet",
      footerClassName: "pg-progress-share-footer",
      title,
      closeLabel: "Fechar",
      onClose: () => {
        if (trigger?.isConnected && !trigger.disabled) trigger.focus();
      }
    });
    const { root: sheet, header, body, footer } = modal;
    const status = el("p", "Preparando prévia…", "pg-progress-share-message");
    status.setAttribute("role", "status");
    body.append(status);
    footer.hidden = true;
    modal.open();

    Promise.all([Promise.resolve().then(getModels), pg.share.ensureBrandFontLoaded()]).then(([models]) => {
      if (!sheet.open) return;
      if (!models.length) {
        status.textContent = "Nenhuma questão registrada nesta data.";
        return;
      }
      const tabs = el("div", null, "pg-gam-tabs");
      tabs.setAttribute("role", "tablist");
      tabs.setAttribute("aria-label", "Modelos de compartilhamento");
      const stage = el("div", null, "pg-progress-share-stage");
      stage.id = "pg-progress-share-stage";
      stage.setAttribute("role", "tabpanel");
      const notes = models.find(item => !item.render)?.reason || "";
      status.textContent = notes;
      status.hidden = !notes;
      const previews = new Map();
      let selected = -1;
      let theme = root.document.documentElement.dataset.theme === "dark" ? "dark" : "light";
      let revision = 0;
      let touch;

      const themePicker = el("div", null, "pg-progress-share-themes");
      const scopes = {};
      for (const value of ["light", "dark"]) {
        const scope = el("span");
        scope.dataset.theme = value;
        scope.hidden = true;
        scopes[value] = scope;
        sheet.append(scope);
      }
      const themeButtons = chipBar({
        items: [
          { id: "light", label: "Claro", dataset: { storyTheme: "light" } },
          { id: "dark", label: "Escuro", dataset: { storyTheme: "dark" } }
        ],
        value: theme,
        ariaLabel: "Tema do card",
        className: "pg-progress-share-theme-options",
        onSelect: value => {
          if (value === theme) return;
          theme = value;
          themeButtons.sync(theme);
          select(selected, false, true);
        }
      });
      themePicker.append(el("span", "Tema do card"), themeButtons);

      const buttons = models.map((model, i) => {
        const tab = button(model.label, () => select(i));
        tab.className = "pg-gam-tab";
        tab.id = "pg-progress-share-tab-" + i;
        tab.disabled = !model.render;
        tab.setAttribute("role", "tab");
        tab.setAttribute("aria-controls", stage.id);
        tabs.append(tab);
        return tab;
      });

      async function select(index, focus = false, refresh = false) {
        const model = models[index];
        if (!model?.render || (!refresh && selected === index)) return;
        selected = index;
        const request = ++revision;
        const scope = scopes[theme];
        const previewKey = theme + ":" + index;
        buttons.forEach((tab, i) => {
          tab.classList.toggle("is-active", i === index);
          tab.setAttribute("aria-selected", String(i === index));
          tab.tabIndex = i === index ? 0 : -1;
        });
        stage.setAttribute("aria-labelledby", buttons[index].id);
        const loading = el("p", "Preparando prévia…", "pg-progress-share-message");
        loading.setAttribute("role", "status");
        stage.replaceChildren(loading);
        if (focus) buttons[index].focus();
        sheet.querySelector(".pg-share-card-status")?.remove();
        footer.replaceChildren();
        footer.hidden = true;
        let preview = previews.get(previewKey);
        try {
          if (!preview) {
            const canvas = await model.render(scope);
            if (!sheet.open || request !== revision) return;
            if (!canvas) {
              loading.textContent = "Ainda não há dados por matéria para este dia.";
              return;
            }
            canvas.setAttribute("role", "img");
            canvas.setAttribute("aria-label", model.alt);
            preview = { canvas, png: pg.share.canvasToBlob(canvas).catch(() => null) };
            previews.set(previewKey, preview);
          }
        } catch (_) {
          if (!sheet.open || request !== revision) return;
          loading.textContent = "Não deu para carregar esta prévia.";
          footer.replaceChildren(actionButton({ label: "Tentar de novo", variant: "primary", onClick: () => select(index, true, true) }));
          footer.hidden = false;
          return;
        }
        stage.replaceChildren(preview.canvas);
        const share = createShareButton(async () => (await preview.png) || pg.share.canvasToBlob(preview.canvas), {
          filename: model.filename, title, text: model.text, label: "Compartilhar este card",
          icon: ICONS?.stories?.()
        });
        share.classList.add("pg-btn", "pg-btn--primary", "pg-btn--block");
        footer.replaceChildren(share);
        footer.hidden = false;
      }

      const available = () => buttons.map((tab, index) => tab.disabled ? -1 : index).filter(index => index >= 0);
      tabs.addEventListener("keydown", event => {
        const indices = available();
        const active = indices.indexOf(selected);
        const target = { ArrowLeft: indices[active - 1], Home: indices[0],
          ArrowRight: indices[active + 1], End: indices.at(-1) }[event.key];
        if (target == null) return;
        event.preventDefault();
        select(target, true);
      });
      stage.addEventListener("touchstart", event => {
        const point = event.touches[0];
        touch = event.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null;
      }, { passive: true });
      stage.addEventListener("touchcancel", () => { touch = null; }, { passive: true });
      stage.addEventListener("touchend", event => {
        if (!touch) return;
        const point = event.changedTouches[0];
        const dx = point.clientX - touch.x;
        const dy = point.clientY - touch.y;
        touch = null;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          const indices = available();
          select(indices[indices.indexOf(selected) + (dx < 0 ? 1 : -1)]);
        }
      }, { passive: true });
      header.after(tabs);
      body.replaceChildren(...(notes ? [status] : []), themePicker, stage);
      select(0);
    }).catch(() => {
      if (!sheet.open) return;
      status.hidden = false;
      status.textContent = "Não deu para preparar a prévia. Feche e tente de novo.";
    });
  }

  const drawing = Object.freeze({ createCard, box, glow, textStyle, wrap, textBlock, pill, drawWordmark, drawStorySignature });
  pg.shareCard = Object.freeze({ generateLevelUpShareCard, generateAchievementShareCard, shareGeneratedCard, createShareButton, openStoryPreview, drawing });
})(window);
