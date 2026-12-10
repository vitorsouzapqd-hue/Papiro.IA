(function (root) {
  "use strict";

  let sharingInFlight = false;

  function stripRichMarkers(text) {
    return String(text || "")
      .replace(/\*\*([\s\S]+?)\*\*/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\s+\n/g, "\n")
      .trim();
  }

  function themePalette() {
    const docEl = root.document?.documentElement;
    const isDark = docEl?.dataset?.theme === "dark";
    const css = docEl && root.getComputedStyle ? root.getComputedStyle(docEl) : null;
    const read = (name, fallback) => (css ? css.getPropertyValue(name).trim() : "") || fallback;
    return {
      isDark,
      bg: read("--ig-bg", read("--bg", "")),
      card: read("--ig-card", read("--surface", "")),
      surface: read("--ig-surface", read("--surface-2", "")),
      border: read("--ig-border", read("--border", "")),
      text: read("--ig-text", read("--text", "")),
      muted: read("--ig-text-muted", read("--muted", "")),
      verified: read("--ig-verified", read("--accent", "")),
      accent: read("--accent", read("--ig-verified", "")),
      brandFont: read("--font-ig-brand", '"Grand Hotel", "Brush Script MT", cursive')
    };
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    const paragraphs = stripRichMarkers(text).split(/\r?\n/);
    const lines = [];
    for (const para of paragraphs) {
      const trimmed = para.trim();
      if (!trimmed) {
        if (lines.length && lines[lines.length - 1] !== "") lines.push("");
        continue;
      }
      const words = trimmed.split(/\s+/);
      let current = "";
      for (const word of words) {
        const test = current ? current + " " + word : word;
        if (ctx.measureText(test).width <= maxWidth) {
          current = test;
        } else {
          if (current) lines.push(current);
          current = word;
          if (lines.length >= maxLines) break;
        }
      }
      if (current && lines.length < maxLines) lines.push(current);
      if (lines.length >= maxLines) break;
    }
    if (lines.length > maxLines) lines.length = maxLines;
    if (lines.length === maxLines && lines[maxLines - 1].length > 3) {
      const last = lines[maxLines - 1];
      if (ctx.measureText(last + "...").width > maxWidth) {
        lines[maxLines - 1] = last.slice(0, -3).trimEnd() + "...";
      }
    }
    return lines;
  }

  function drawVerifiedBadge(ctx, cx, cy, r, fillColor, checkColor) {
    ctx.save();
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = checkColor;
    ctx.lineWidth = Math.max(2.5, r * 0.24);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.38, cy + r * 0.04);
    ctx.lineTo(cx - r * 0.08, cy + r * 0.34);
    ctx.lineTo(cx + r * 0.42, cy - r * 0.28);
    ctx.stroke();
    ctx.restore();
  }

  function renderCardCanvas(item, meta) {
    const doc = root.document;
    const canvas = doc.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    const pal = themePalette();
    const card = item?.card || {};
    const payload = card.content_payload || {};

    // Fundo externo usando tokens do tema
    ctx.fillStyle = pal.bg || pal.surface;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Moldura do post
    const padX = 64;
    const padY = 84;
    const cardW = canvas.width - padX * 2;
    const cardH = canvas.height - padY * 2;

    ctx.save();
    drawRoundedRect(ctx, padX, padY, cardW, cardH, 40);
    ctx.fillStyle = pal.card || pal.bg;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = pal.border || pal.muted;
    ctx.stroke();
    ctx.restore();

    // Header do card
    const headX = padX + 56;
    const headY = padY + 58;
    const avR = 40;

    ctx.save();
    const avGrad = ctx.createLinearGradient(headX, headY, headX + avR * 2, headY + avR * 2);
    avGrad.addColorStop(0, pal.verified || pal.accent);
    avGrad.addColorStop(1, pal.accent || pal.verified);
    ctx.beginPath();
    ctx.arc(headX + avR, headY + avR, avR, 0, Math.PI * 2);
    ctx.fillStyle = avGrad;
    ctx.fill();
    ctx.fillStyle = pal.card || pal.bg;
    ctx.font = "800 28px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(meta?.initials || "PI", headX + avR, headY + avR + 2);
    ctx.restore();

    const handleText = meta?.handle || "@papiragram";
    const textX = headX + avR * 2 + 24;
    ctx.font = "700 32px Inter, system-ui, sans-serif";
    ctx.fillStyle = pal.text;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(handleText, textX, headY + 35);
    const handleWidth = ctx.measureText(handleText).width;
    drawVerifiedBadge(ctx, textX + handleWidth + 24, headY + 24, 14, pal.verified || pal.accent, pal.card || pal.bg);

    ctx.font = "500 24px Inter, system-ui, sans-serif";
    ctx.fillStyle = pal.muted || pal.text;
    const captionText = String(meta?.caption || "Treino rápido");
    const captionLines = wrapLines(ctx, captionText, cardW - 280, 1);
    ctx.fillText(captionLines[0] || "", textX, headY + 69);

    // Linha divisoria
    const divY = headY + 110;
    ctx.strokeStyle = pal.border || pal.surface;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX + 44, divY);
    ctx.lineTo(padX + cardW - 44, divY);
    ctx.stroke();

    // Corpo do card
    let cursorY = divY + 54;
    const bodyW = cardW - 112;
    const bodyX = padX + 56;
    const slides = Array.isArray(payload.slides) ? payload.slides : [];
    const slideIdx = Math.min(Math.max(0, Number(item?.currentSlideIndex || 0)), Math.max(0, slides.length - 1));

    const rawBanca = String(payload.banca || "").trim().replace(/^(?:Estilo|Padrão)\s+/i, "").trim();
    const badgeLabel = card.card_type === "question"
      ? (payload.ano && payload.orgao ? [rawBanca, payload.ano, payload.orgao].filter(Boolean).join(" · ") : (rawBanca ? "Padrão " + rawBanca : "Questão de prova"))
      : card.card_type === "carousel" ? ("Carrossel · Tela " + (slideIdx + 1) + "/" + (slides.length || 5))
      : card.card_type === "poll" ? "Enquete rápida"
      : "Bizu direto";

    ctx.font = "700 22px Inter, system-ui, sans-serif";
    const badgeW = Math.min(bodyW, ctx.measureText(badgeLabel.toUpperCase()).width + 44);
    drawRoundedRect(ctx, bodyX, cursorY, badgeW, 44, 22);
    ctx.fillStyle = pal.surface || pal.bg;
    ctx.fill();
    ctx.fillStyle = pal.verified || pal.accent;
    ctx.fillText(badgeLabel.toUpperCase(), bodyX + 22, cursorY + 30);
    cursorY += 86;

    if (card.card_type === "question") {
      ctx.font = "600 34px Inter, system-ui, sans-serif";
      ctx.fillStyle = pal.text;
      const qLines = wrapLines(ctx, payload.enunciado || "", bodyW, 9);
      for (const line of qLines) {
        if (line) ctx.fillText(line, bodyX, cursorY);
        cursorY += line ? 46 : 22;
      }
      cursorY += 24;

      const alts = Array.isArray(payload.alternativas) ? payload.alternativas : [];
      const isBinary = payload.formato === "certo_errado";
      if (isBinary) {
        const halfW = (bodyW - 20) / 2;
        ["Certo", "Errado"].forEach((lbl, idx) => {
          const bx = bodyX + idx * (halfW + 20);
          drawRoundedRect(ctx, bx, cursorY, halfW, 78, 20);
          ctx.fillStyle = pal.surface || pal.bg;
          ctx.fill();
          ctx.strokeStyle = pal.border || pal.muted;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.font = "700 28px Inter, system-ui, sans-serif";
          ctx.fillStyle = pal.text;
          ctx.textAlign = "center";
          ctx.fillText(lbl, bx + halfW / 2, cursorY + 49);
          ctx.textAlign = "left";
        });
      } else {
        const letters = ["A", "B", "C", "D", "E"];
        for (let i = 0; i < Math.min(alts.length, 4); i++) {
          if (cursorY > padY + cardH - 190) break;
          const optText = (letters[i] || "") + ") " + stripRichMarkers(alts[i]?.texto || "");
          ctx.font = "500 25px Inter, system-ui, sans-serif";
          const oLines = wrapLines(ctx, optText, bodyW - 44, 2);
          const boxH = Math.max(66, oLines.length * 34 + 28);
          drawRoundedRect(ctx, bodyX, cursorY, bodyW, boxH, 18);
          ctx.fillStyle = pal.surface || pal.bg;
          ctx.fill();
          ctx.strokeStyle = pal.border || pal.muted;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = pal.text;
          oLines.forEach((l, li) => ctx.fillText(l, bodyX + 22, cursorY + 38 + li * 34));
          cursorY += boxH + 16;
        }
      }
    } else if (card.card_type === "carousel") {
      const currentSlide = slides[slideIdx] || slides[0] || {};
      ctx.font = "800 42px Inter, system-ui, sans-serif";
      ctx.fillStyle = pal.text;
      const tLines = wrapLines(ctx, currentSlide.titulo || payload.titulo || "", bodyW, 3);
      for (const line of tLines) {
        if (line) ctx.fillText(line, bodyX, cursorY);
        cursorY += 54;
      }
      cursorY += 20;
      ctx.font = "500 32px Inter, system-ui, sans-serif";
      ctx.fillStyle = pal.muted || pal.text;
      const sLines = wrapLines(ctx, currentSlide.texto || currentSlide.destaque || "", bodyW, 8);
      for (const line of sLines) {
        if (line) ctx.fillText(line, bodyX, cursorY);
        cursorY += line ? 44 : 20;
      }
    } else {
      const mainText = payload.texto || payload.pergunta || payload.titulo || payload.legenda || "";
      ctx.font = "600 38px Inter, system-ui, sans-serif";
      ctx.fillStyle = pal.text;
      const pLines = wrapLines(ctx, mainText, bodyW, 10);
      for (const line of pLines) {
        if (line) ctx.fillText(line, bodyX, cursorY);
        cursorY += line ? 52 : 24;
      }
    }

    // Rodape editorial com logo estilizada "Papiragram"
    const footY = padY + cardH - 104;
    ctx.strokeStyle = pal.border || pal.surface;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX + 44, footY);
    ctx.lineTo(padX + cardW - 44, footY);
    ctx.stroke();

    ctx.font = "400 46px " + pal.brandFont;
    ctx.fillStyle = pal.text;
    ctx.textBaseline = "middle";
    ctx.fillText("Papiragram", bodyX, footY + 54);

    // Pilula CTA no canto inferior direito
    const ctaText = card.card_type === "question" ? "Qual é o gabarito?" : "Salve para revisar";
    ctx.font = "700 22px Inter, system-ui, sans-serif";
    const ctaW = ctx.measureText(ctaText).width + 40;
    const ctaX = padX + cardW - 56 - ctaW;
    const ctaY = footY + 32;
    drawRoundedRect(ctx, ctaX, ctaY, ctaW, 44, 22);
    ctx.fillStyle = pal.surface || pal.bg;
    ctx.fill();
    ctx.fillStyle = pal.verified || pal.accent;
    ctx.textAlign = "center";
    ctx.fillText(ctaText, ctaX + ctaW / 2, ctaY + 23);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    return canvas;
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error("Falha ao gerar imagem."));
      }, "image/png");
    });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = root.document.createElement("a");
    link.href = url;
    link.download = filename;
    root.document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function ensureBrandFontLoaded() {
    try {
      if (root.document?.fonts?.load) {
        await root.document.fonts.load('46px "Grand Hotel"');
      }
    } catch (_) {}
  }

  async function shareCardAsPng(item, meta, { showStatus } = {}) {
    if (sharingInFlight) return { shared: false, mode: "busy" };
    sharingInFlight = true;
    try {
      await ensureBrandFontLoaded();
      const canvas = renderCardCanvas(item, meta);
      const blob = await canvasToBlob(canvas);
      const file = typeof File === "function"
        ? new File([blob], "papiragram-card.png", { type: "image/png" })
        : null;

      if (file && root.navigator?.canShare && root.navigator.canShare({ files: [file] })) {
        try {
          await root.navigator.share({
            files: [file],
            title: "Papiragram",
            text: "Desafio no Papiragram!"
          });
          if (showStatus) showStatus("Imagem compartilhada!");
          return { shared: true, mode: "native" };
        } catch (err) {
          if (err?.name === "AbortError") return { shared: false, mode: "aborted" };
        }
      }

      downloadBlob(blob, "papiragram-card.png");
      if (showStatus) showStatus("PNG gerado e salvo para postar nos Stories ou enviar aos amigos!");
      return { shared: true, mode: "download" };
    } finally {
      sharingInFlight = false;
    }
  }

  const shareModule = Object.freeze({
    renderCardCanvas,
    shareCardAsPng
  });

  if (typeof module === "object" && module.exports) {
    module.exports = shareModule;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, { share: shareModule });
  }
})(typeof window !== "undefined" ? window : globalThis);
