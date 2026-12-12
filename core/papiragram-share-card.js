(function (root) {
  "use strict";

  const pg = root.Papiragram;
  const width = 1080;
  const height = 1920;
  const center = width / 2;
  const format = new Intl.NumberFormat("pt-BR");
  const trailRims = ["bronze", "silver", "gold", "gem", "gem", "platinum", "obsidian"];
  const trailRings = ["bronze", "silver", "gold", "sapphire", "emerald", "ruby", "obsidian"];

  function createCard() {
    const canvas = root.document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas indisponível.");
    const styles = root.getComputedStyle(root.document.documentElement);
    const token = name => styles.getPropertyValue("--" + name).trim();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.imageSmoothingQuality = "high";
    return { canvas, ctx, token };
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

  function backdrop({ ctx, token }, accent, achievement = false) {
    ctx.fillStyle = token("pg-trail-obsidian");
    ctx.fillRect(0, 0, width, height);
    glow(ctx, center, 476, 675, accent, achievement ? .16 : .23);
    const margin = achievement ? 120 : 96;
    box(ctx, margin, 280, width - margin * 2, 1296, 54, token("pg-levelup-enamel-mid"),
      token(achievement ? "pg-share-achievement-border" : "pg-share-card-border"));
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
    lines.forEach((line, index) => ctx.fillText(line, center, y + index * spacing, maxWidth));
    return y + lines.length * spacing;
  }

  function pill(card, text, y, { fill, border, color, size = 31 }) {
    const { ctx, token } = card;
    textStyle(card, size, 650, color);
    const w = Math.min(744, ctx.measureText(text).width + 70);
    box(ctx, center - w / 2, y - 32, w, 64, 32, token(fill), token(border));
    ctx.fillStyle = token(color);
    ctx.fillText(text, center, y, w - 50);
  }

  function footer(card, author) {
    const { ctx } = card;
    textStyle(card, 58, 400, "pg-ach-white", "font-ig-brand");
    ctx.fillText("Papiragram", center, 1660);
    if (!author) return;
    textStyle(card, 28, 500, "pg-levelup-silver-muted");
    ctx.fillText(author, center, 1718, 740);
  }

  function metal(ctx, y, radius, stops) {
    const edge = radius / Math.SQRT2;
    const gradient = ctx.createLinearGradient(center - edge, y - edge, center + edge, y + edge);
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    return gradient;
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

  async function generateLevelUpShareCard({ level, phaseName, totalXp, progressPercent, message, author }) {
    await pg.share.ensureBrandFontLoaded();
    const card = createCard();
    const { canvas, ctx, token } = card;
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
    circle(ctx, center, y, 163, token("pg-levelup-bevel-dark"));
    circle(ctx, center, y, 155, token("pg-trail-obsidian"));
    glow(ctx, center - 38, y - 52, 190, token("pg-levelup-enamel-light"), .68);
    laurel(ctx, y, token("pg-levelup-laurel-dark"));
    textStyle(card, 25, 750, "pg-levelup-silver-muted");
    ctx.fillText("NÍVEL", center, y - 58);
    textStyle(card, 118, 850, "pg-ach-white");
    ctx.fillText(format.format(level), center, y + 25, 185);

    textStyle(card, 76, 800, "pg-ach-white");
    ctx.fillText("SUBIU DE NÍVEL!", center, 916, 744);
    pill(card, "⚡ " + phaseName + " • " + format.format(totalXp) + " XP acumulados", 1032, {
      fill: "pg-levelup-enamel-dark", border: "pg-share-card-border", color: "pg-ach-white"
    });
    textStyle(card, 34, 700, "pg-levelup-silver-muted");
    ctx.textAlign = "left";
    ctx.fillText("Nv. " + format.format(level), 184, 1170);
    ctx.textAlign = "right";
    ctx.fillText("Nv. " + format.format(Number(level) + 1), 896, 1170);
    ctx.textAlign = "center";
    box(ctx, 184, 1212, 712, 18, 9, token("pg-share-card-border"));
    const filled = 712 * Math.max(0, Math.min(100, Number(progressPercent) || 0)) / 100;
    if (filled) box(ctx, 184, 1212, filled, 18, Math.min(filled / 2, 9), accent);
    textBlock(card, message, 1332, { size: 36, weight: 500, color: "pg-levelup-silver-muted", maxLines: 4 });
    footer(card, author);
    return pg.share.canvasToBlob(canvas);
  }

  function drawAchievementArt(card, image, y, maxSize, accent) {
    const { ctx } = card;
    if (image) {
      const ratio = maxSize / Math.max(image.naturalWidth, image.naturalHeight);
      const w = ratio * image.naturalWidth;
      const h = ratio * image.naturalHeight;
      ctx.drawImage(image, center - w / 2, y - h / 2, w, h);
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

  async function generateAchievementShareCard({ title, criteria, description, xp, imageSrc, isSecret, trailLevel, author }) {
    const { loadImageSafe, ensureBrandFontLoaded, canvasToBlob } = pg.share;
    const url = imageSrc ? new URL(imageSrc, root.document.baseURI).href : "";
    const [image] = await Promise.all([loadImageSafe(url), ensureBrandFontLoaded()]);
    const card = createCard();
    const { canvas, ctx, token } = card;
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
      circle(ctx, center, y, 123, accent);
      circle(ctx, center, y, 115, token("pg-trail-obsidian"));
    }
    drawAchievementArt(card, image, y, isSecret ? 280 : 185, accent);

    textStyle(card, 28, 750, "pg-levelup-silver-muted");
    ctx.fillText("PAPIRAGRAM • " + (isSecret ? "CONQUISTA SECRETA" : "CONQUISTA DE TRILHA"), center, 407, 714);
    const afterTitle = textBlock(card, title, 894, { size: 67, weight: 800, color: "pg-ach-white", maxLines: 2 });
    const afterCriteria = textBlock(card, criteria, afterTitle + 9, {
      size: 34, weight: 550, color: "pg-levelup-silver-muted", maxWidth: 670, maxLines: 3
    });
    const badgeY = afterCriteria + 47;
    const badge = (isSecret ? "Conquista secreta" : "Nível " + (index + 1) + " de 7") +
      " • " + (xp > 0 ? "+" + format.format(xp) + " XP" : "Selo Exclusivo");
    pill(card, badge, badgeY, {
      fill: "pg-levelup-enamel-dark", border: "pg-share-achievement-border", color: "pg-ach-white"
    });
    textBlock(card, "“" + description + "”", badgeY + 95, {
      size: 34, weight: 500, color: "pg-levelup-silver-muted", maxWidth: 670, maxLines: 5
    });
    textStyle(card, 32, 750, "pg-ach-white");
    ctx.fillText("PAPIRAGRAM • Estudo Ativo", center, 1650, 740);
    if (author) {
      textStyle(card, 28, 500, "pg-levelup-silver-muted");
      ctx.fillText(author, center, 1714, 740);
    }
    return canvasToBlob(canvas);
  }

  async function shareGeneratedCard({ blob, filename, title, text }) {
    const { navigator } = root;
    const file = typeof root.File === "function" ? new root.File([blob], filename, { type: "image/png" }) : null;
    if (file && navigator?.share && navigator.canShare?.({ files: [file] })) {
      if (navigator.userActivation?.isActive === false) return "ready";
      try {
        await navigator.share({ files: [file], title, text });
        return "shared";
      } catch (error) {
        if (error?.name === "AbortError") return "aborted";
      }
    }
    pg.share.downloadBlob(blob, filename);
    try { await navigator?.clipboard?.writeText(text); } catch (_) {}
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

  pg.shareCard = Object.freeze({ generateLevelUpShareCard, generateAchievementShareCard, shareGeneratedCard, createShareButton });
})(window);
