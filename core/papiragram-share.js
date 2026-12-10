(function (root) {
  "use strict";

  let sharingInFlight = false;

  function hashKey(str) {
    let h = 2166136261;
    const s = String(str || "papiragram");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function stripRichMarkers(text) {
    return String(text || "")
      .replace(/\*\*([\s\S]+?)\*\*/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\s+\n/g, "\n")
      .trim();
  }

  function getPalette(mode, toneKey) {
    const doc = root.document;
    const targetTheme = mode === "light" ? "light" : "dark";
    let probe = null;
    let sourceEl = doc?.documentElement;
    if (doc?.body && sourceEl?.dataset?.theme !== targetTheme) {
      probe = doc.createElement("span");
      probe.setAttribute("data-theme", targetTheme);
      probe.style.position = "absolute";
      probe.style.visibility = "hidden";
      probe.style.pointerEvents = "none";
      doc.body.append(probe);
      sourceEl = probe;
    }
    const rootCss = doc?.documentElement && root.getComputedStyle ? root.getComputedStyle(doc.documentElement) : null;
    const css = sourceEl && root.getComputedStyle ? root.getComputedStyle(sourceEl) : rootCss;
    const read = (name, fallback = "") => {
      const v = css ? css.getPropertyValue(name).trim() : "";
      if (v) return v;
      const rv = rootCss ? rootCss.getPropertyValue(name).trim() : "";
      return rv || fallback;
    };
    const tokens = {
      isLight: targetTheme === "light",
      bg: read("--bg", "Canvas"),
      bg2: read("--ig-bg", read("--bg", "Canvas")),
      cardBg: read("--ig-card", read("--surface", "Canvas")),
      surface: read("--ig-surface", read("--surface-2", "Canvas")),
      surfaceHover: read("--ig-surface-hover", read("--surface-2", "Canvas")),
      border: read("--ig-border", read("--border", "CanvasText")),
      text: read("--ig-text", read("--text", "CanvasText")),
      muted: read("--ig-text-muted", read("--muted", "GrayText")),
      verified: read("--ig-verified", read("--accent", "Highlight")),
      like: read("--ig-like", read("--bad", "Highlight")),
      ok: read("--ok", read("--ig-verified", "Highlight")),
      bad: read("--bad", read("--ig-like", "Highlight")),
      accent: read("--accent", read("--ig-verified", "Highlight")),
      storyA: read("--ig-story-a", read("--accent", "Highlight")),
      storyB: read("--ig-story-b", read("--ig-like", "Highlight")),
      storyC: read("--ig-story-c", read("--ig-verified", "Highlight")),
      overlay: read("--overlay", "CanvasText"),
      brandFont: read("--font-ig-brand", '"Grand Hotel", "Brush Script MT", cursive')
    };
    if (probe) probe.remove();

    const accentPairs = [
      [tokens.verified, tokens.accent],
      [tokens.storyB, tokens.storyA],
      [tokens.ok, tokens.verified],
      [tokens.storyA, tokens.storyC]
    ];
    const pair = accentPairs[hashKey(toneKey) % accentPairs.length];
    tokens.accentA = pair[0] || tokens.verified;
    tokens.accentB = pair[1] || tokens.accent;
    return tokens;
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

  function tokenizeRichRuns(text) {
    const raw = String(text || "").replace(/\s+\n/g, "\n").trim();
    const runs = [];
    const regex = /(\*\*[\s\S]+?\*\*|`[^`]+`|'[^'\n]{2,140}'|"[^"\n]{2,140}")/g;
    let last = 0;
    for (const m of raw.matchAll(regex)) {
      if (m.index > last) {
        runs.push({ text: raw.slice(last, m.index), kind: "plain" });
      }
      const token = m[0];
      if (token.startsWith("**")) {
        runs.push({ text: token.slice(2, -2), kind: "bold" });
      } else if (token.startsWith("`")) {
        runs.push({ text: token.slice(1, -1), kind: "quote" });
      } else {
        runs.push({ text: token, kind: "quote" });
      }
      last = m.index + token.length;
    }
    if (last < raw.length) runs.push({ text: raw.slice(last), kind: "plain" });
    return runs;
  }

  function layoutRichLines(ctx, text, maxWidth, baseFont, quoteFont, boldFont, maxLines) {
    const paragraphs = String(text || "").split(/\r?\n/);
    const lines = [];

    for (const para of paragraphs) {
      const trimmed = para.trim();
      if (!trimmed) {
        if (lines.length && lines[lines.length - 1].length) lines.push([]);
        continue;
      }
      const runs = tokenizeRichRuns(trimmed);
      const words = [];
      for (const r of runs) {
        const parts = r.text.split(/(\s+)/);
        for (const p of parts) {
          if (!p) continue;
          words.push({ text: p, kind: r.kind });
        }
      }

      let currentLine = [];
      let currentWidth = 0;

      for (const w of words) {
        ctx.font = w.kind === "quote" ? quoteFont : (w.kind === "bold" ? boldFont : baseFont);
        const wWidth = ctx.measureText(w.text).width;
        if (!currentLine.length && /^\s+$/.test(w.text)) continue;

        if (currentWidth + wWidth <= maxWidth || !currentLine.length) {
          currentLine.push({ text: w.text, kind: w.kind, width: wWidth });
          currentWidth += wWidth;
        } else {
          lines.push(currentLine);
          if (lines.length >= maxLines) break;
          if (/^\s+$/.test(w.text)) {
            currentLine = [];
            currentWidth = 0;
          } else {
            currentLine = [{ text: w.text, kind: w.kind, width: wWidth }];
            currentWidth = wWidth;
          }
        }
      }
      if (currentLine.length && lines.length < maxLines) lines.push(currentLine);
      if (lines.length >= maxLines) break;
    }

    return lines.slice(0, maxLines);
  }

  function layoutPlainLines(ctx, text, maxWidth, font, maxLines) {
    ctx.font = font;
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
        if (ctx.measureText(test).width <= maxWidth) current = test;
        else {
          if (current) lines.push(current);
          current = word;
          if (lines.length >= maxLines) break;
        }
      }
      if (current && lines.length < maxLines) lines.push(current);
      if (lines.length >= maxLines) break;
    }
    return lines.slice(0, maxLines);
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
    ctx.moveTo(cx - r * 0.36, cy + r * 0.04);
    ctx.lineTo(cx - r * 0.08, cy + r * 0.34);
    ctx.lineTo(cx + r * 0.42, cy - r * 0.28);
    ctx.stroke();
    ctx.restore();
  }

  function renderCardCanvas(item, meta, { mode = "dark", profile = null } = {}) {
    const doc = root.document;
    const canvas = doc.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");
    const pal = getPalette(mode, meta?.toneKey || meta?.handle);
    const card = item?.card || {};
    const payload = card.content_payload || {};

    // 1. Fundo 1080x1920 com gradiente editorial e glow radial suave da disciplina
    try {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      bgGrad.addColorStop(0, pal.bg);
      bgGrad.addColorStop(1, pal.bg2 || pal.cardBg);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.globalAlpha = pal.isLight ? 0.12 : 0.18;
      const glow = ctx.createRadialGradient(540, 820, 40, 540, 820, 720);
      glow.addColorStop(0, pal.accentA);
      glow.addColorStop(0.55, pal.accentB);
      glow.addColorStop(1, "transparent");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    } catch (_) {
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // 2. Medição prévia para altura 100% dinâmica (com respiro editorial)
    const padX = 56;
    const cardW = canvas.width - padX * 2;
    const innerPadX = 60;
    const bodyW = cardW - innerPadX * 2;

    const slides = Array.isArray(payload.slides) ? payload.slides : [];
    const slideIdx = Math.min(Math.max(0, Number(item?.currentSlideIndex || 0)), Math.max(0, slides.length - 1));
    const rawBanca = String(payload.banca || "").trim().replace(/^(?:Estilo|Padrão)\s+/i, "").trim();
    const badgeLabel = card.card_type === "question"
      ? (payload.ano && payload.orgao ? [rawBanca, payload.ano, payload.orgao].filter(Boolean).join(" · ") : (rawBanca ? "Padrão " + rawBanca : "Questão de prova"))
      : card.card_type === "carousel" ? ("Carrossel · Tela " + (slideIdx + 1) + "/" + (slides.length || 5))
      : card.card_type === "poll" ? "Enquete rápida"
      : "Bizu direto";

    const baseFont = "500 32px Inter, system-ui, sans-serif";
    const quoteFont = "italic 600 32px Inter, system-ui, sans-serif";
    const boldFont = "700 32px Inter, system-ui, sans-serif";
    const lineH = 46;

    let measuredBodyH = 0;
    let qLines = [];
    let optLayouts = [];
    let textLines = [];
    let titleLines = [];

    const isBinary = payload.formato === "certo_errado";
    const alts = Array.isArray(payload.alternativas) ? payload.alternativas : [];

    if (card.card_type === "question") {
      qLines = layoutRichLines(ctx, payload.enunciado || "", bodyW, baseFont, quoteFont, boldFont, 11);
      measuredBodyH += qLines.reduce((acc, l) => acc + (l.length ? lineH : 22), 0);
      measuredBodyH += 44;

      if (isBinary) {
        measuredBodyH += 100;
      } else {
        const letters = ["A", "B", "C", "D", "E"];
        for (let i = 0; i < Math.min(alts.length, 4); i++) {
          const oLines = layoutPlainLines(ctx, alts[i]?.texto || "", bodyW - 110, "500 25px Inter, system-ui, sans-serif", 3);
          const boxH = Math.max(84, oLines.length * 34 + 38);
          optLayouts.push({ letter: letters[i] || String(i + 1), lines: oLines, boxH });
          measuredBodyH += boxH + 20;
        }
        if (optLayouts.length) measuredBodyH -= 20;
      }
    } else if (card.card_type === "carousel") {
      const currentSlide = slides[slideIdx] || slides[0] || {};
      titleLines = layoutPlainLines(ctx, currentSlide.titulo || payload.titulo || "", bodyW, "800 38px Inter, system-ui, sans-serif", 3);
      textLines = layoutRichLines(ctx, currentSlide.texto || currentSlide.destaque || "", bodyW, baseFont, quoteFont, boldFont, 10);
      measuredBodyH += titleLines.length * 50 + 22 + textLines.reduce((acc, l) => acc + (l.length ? lineH : 22), 0);
    } else {
      const mainText = payload.texto || payload.pergunta || payload.titulo || payload.legenda || "";
      textLines = layoutRichLines(ctx, mainText, bodyW, "500 36px Inter, system-ui, sans-serif", "italic 600 36px Inter, system-ui, sans-serif", "700 36px Inter, system-ui, sans-serif", 12);
      measuredBodyH += textLines.reduce((acc, l) => acc + (l.length ? 52 : 24), 0);
    }

    const headerH = 162;
    const badgeSectionH = 86;
    const footerH = 142;
    const bottomPad = 44;
    const cardH = Math.min(1440, headerH + badgeSectionH + measuredBodyH + footerH + bottomPad);
    const cardY = Math.max(220, Math.round((canvas.height - cardH) / 2) - 20);

    // 3. Pílula discreta de prova social acima do card
    const streak = Number(profile?.streak_count || 0);
    const totalXp = Number(profile?.total_xp || 0);
    const lvl = root.Papiragram?.levelFromXp ? root.Papiragram.levelFromXp(totalXp).level : 1;
    if (streak > 0 || lvl > 1) {
      const parts = [];
      if (streak > 0) parts.push("Ofensiva " + streak + (streak === 1 ? " dia" : " dias"));
      if (lvl > 1) parts.push("Nível " + lvl);
      const socialTxt = parts.join(" · ");
      ctx.font = "700 22px Inter, system-ui, sans-serif";
      const pillW = ctx.measureText(socialTxt).width + 52;
      const pillX = (canvas.width - pillW) / 2;
      const pillY = cardY - 68;
      drawRoundedRect(ctx, pillX, pillY, pillW, 44, 22);
      ctx.fillStyle = pal.surface;
      ctx.fill();
      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(socialTxt, canvas.width / 2, pillY + 23);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    }

    // 4. Card elevado centralizado
    ctx.save();
    ctx.shadowColor = pal.overlay || pal.bg;
    ctx.shadowBlur = 48;
    ctx.shadowOffsetY = 20;
    drawRoundedRect(ctx, padX, cardY, cardW, cardH, 28);
    ctx.fillStyle = pal.cardBg;
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, padX, cardY, cardW, cardH, 28);
    ctx.lineWidth = 2;
    ctx.strokeStyle = pal.border;
    ctx.stroke();
    ctx.restore();

    // 5. Header do Card
    const headX = padX + innerPadX;
    const headY = cardY + 42;
    const avR = 38;

    ctx.save();
    const avGrad = ctx.createLinearGradient(headX, headY, headX + avR * 2, headY + avR * 2);
    avGrad.addColorStop(0, pal.accentA);
    avGrad.addColorStop(1, pal.accentB);
    ctx.beginPath();
    ctx.arc(headX + avR, headY + avR, avR, 0, Math.PI * 2);
    ctx.fillStyle = avGrad;
    ctx.fill();
    ctx.fillStyle = pal.cardBg;
    ctx.font = "800 27px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(meta?.initials || "PI", headX + avR, headY + avR + 1);
    ctx.restore();

    const handleText = meta?.handle || "@papiragram";
    const textX = headX + avR * 2 + 22;
    ctx.font = "700 31px Inter, system-ui, sans-serif";
    ctx.fillStyle = pal.text;
    ctx.fillText(handleText, textX, headY + 34);
    const handleW = ctx.measureText(handleText).width;
    drawVerifiedBadge(ctx, textX + handleW + 22, headY + 23, 13, pal.verified, pal.cardBg);

    ctx.font = "500 23px Inter, system-ui, sans-serif";
    ctx.fillStyle = pal.muted;
    const capLines = layoutPlainLines(ctx, meta?.caption || "Treino no Papiragram", bodyW - 120, "500 23px Inter, system-ui, sans-serif", 1);
    ctx.fillText(capLines[0] || "", textX, headY + 66);

    const divY = cardY + headerH - 6;
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX + innerPadX, divY);
    ctx.lineTo(padX + cardW - innerPadX, divY);
    ctx.stroke();

    // 6. Badge de banca/tipo
    let cursorY = divY + 42;
    ctx.font = "700 21px Inter, system-ui, sans-serif";
    const badgeW = Math.min(bodyW, ctx.measureText(badgeLabel.toUpperCase()).width + 38);
    drawRoundedRect(ctx, headX, cursorY, badgeW, 40, 20);
    ctx.fillStyle = pal.surface;
    ctx.fill();
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = pal.accentA;
    ctx.fillText(badgeLabel.toUpperCase(), headX + 19, cursorY + 27);
    cursorY += badgeSectionH;

    // 7. Corpo com tipografia escaneável
    const drawRichBlock = (linesBlock, stepH, bFont, qFont, bdFont) => {
      for (const lineRuns of linesBlock) {
        if (!lineRuns.length) {
          cursorY += Math.round(stepH * 0.5);
          continue;
        }
        let lx = headX;
        for (const seg of lineRuns) {
          ctx.font = seg.kind === "quote" ? qFont : (seg.kind === "bold" ? bdFont : bFont);
          ctx.fillStyle = seg.kind === "quote" ? pal.accentA : pal.text;
          ctx.fillText(seg.text, lx, cursorY);
          lx += seg.width;
        }
        cursorY += stepH;
      }
    };

    if (card.card_type === "question") {
      drawRichBlock(qLines, lineH, baseFont, quoteFont, boldFont);
      cursorY += 32;

      if (isBinary) {
        const halfW = (bodyW - 18) / 2;
        [
          { label: "Certo", mark: "✓", color: pal.ok },
          { label: "Errado", mark: "✕", color: pal.bad }
        ].forEach((opt, idx) => {
          const bx = headX + idx * (halfW + 18);
          drawRoundedRect(ctx, bx, cursorY, halfW, 92, 22);
          ctx.fillStyle = pal.surface;
          ctx.fill();
          ctx.strokeStyle = pal.border;
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(bx + 44, cursorY + 46, 20, 0, Math.PI * 2);
          ctx.fillStyle = pal.surfaceHover || pal.cardBg;
          ctx.fill();
          ctx.font = "800 22px Inter, system-ui, sans-serif";
          ctx.fillStyle = opt.color;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(opt.mark, bx + 44, cursorY + 47);

          ctx.font = "700 29px Inter, system-ui, sans-serif";
          ctx.fillStyle = pal.text;
          ctx.textAlign = "left";
          ctx.fillText(opt.label, bx + 80, cursorY + 47);
          ctx.textBaseline = "alphabetic";
        });
      } else {
        for (const opt of optLayouts) {
          drawRoundedRect(ctx, headX, cursorY, bodyW, opt.boxH, 20);
          ctx.fillStyle = pal.surface;
          ctx.fill();
          ctx.strokeStyle = pal.border;
          ctx.lineWidth = 1.5;
          ctx.stroke();

          const cx = headX + 42;
          const cy = cursorY + opt.boxH / 2;
          ctx.beginPath();
          ctx.arc(cx, cy, 21, 0, Math.PI * 2);
          ctx.fillStyle = pal.surfaceHover || pal.cardBg;
          ctx.fill();
          ctx.font = "800 22px Inter, system-ui, sans-serif";
          ctx.fillStyle = pal.accentA;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(opt.letter, cx, cy + 1);

          ctx.textAlign = "left";
          ctx.textBaseline = "alphabetic";
          ctx.font = "500 25px Inter, system-ui, sans-serif";
          ctx.fillStyle = pal.text;
          const textStartY = cursorY + (opt.boxH - (opt.lines.length - 1) * 34) / 2 + 8;
          opt.lines.forEach((l, li) => ctx.fillText(l, headX + 82, textStartY + li * 34));
          cursorY += opt.boxH + 20;
        }
      }
    } else if (card.card_type === "carousel") {
      ctx.font = "800 38px Inter, system-ui, sans-serif";
      ctx.fillStyle = pal.text;
      for (const l of titleLines) {
        if (l) ctx.fillText(l, headX, cursorY);
        cursorY += 50;
      }
      cursorY += 16;
      drawRichBlock(textLines, lineH, baseFont, quoteFont, boldFont);
    } else {
      drawRichBlock(
        textLines,
        52,
        "500 36px Inter, system-ui, sans-serif",
        "italic 600 36px Inter, system-ui, sans-serif",
        "700 36px Inter, system-ui, sans-serif"
      );
    }

    // 8. Rodapé do Card: Logo estilizada "Papiragram" + Microcopy de Aquisição + CTA
    const footY = cardY + cardH - footerH;
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX + innerPadX, footY);
    ctx.lineTo(padX + cardW - innerPadX, footY);
    ctx.stroke();

    ctx.font = "400 48px " + pal.brandFont;
    ctx.fillStyle = pal.text;
    ctx.fillText("Papiragram", headX, footY + 56);

    ctx.font = "500 21px Inter, system-ui, sans-serif";
    ctx.fillStyle = pal.muted;
    ctx.fillText("Troque seu tempo de tela pela sua aprovação.", headX, footY + 92);

    const ctaText = card.card_type === "question" ? "Qual é o gabarito?" : "Salve para revisar";
    ctx.font = "700 21px Inter, system-ui, sans-serif";
    const ctaW = ctx.measureText(ctaText).width + 36;
    const ctaX = padX + cardW - innerPadX - ctaW;
    const ctaY = footY + 26;
    drawRoundedRect(ctx, ctaX, ctaY, ctaW, 42, 21);
    ctx.fillStyle = pal.surface;
    ctx.fill();
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = pal.accentA;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ctaText, ctaX + ctaW / 2, ctaY + 22);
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
        await root.document.fonts.load('48px "Grand Hotel"');
      }
    } catch (_) {}
  }

  async function shareCardAsPng(item, meta, { showStatus, mode = "dark", profile = null } = {}) {
    if (sharingInFlight) return { shared: false, mode: "busy" };
    sharingInFlight = true;
    try {
      await ensureBrandFontLoaded();
      const canvas = renderCardCanvas(item, meta, { mode, profile });
      const blob = await canvasToBlob(canvas);
      const file = typeof File === "function"
        ? new File([blob], "papiragram-stories.png", { type: "image/png" })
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

      downloadBlob(blob, "papiragram-stories.png");
      if (showStatus) showStatus("PNG 1080×1920 salvo para postar nos Stories!");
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
