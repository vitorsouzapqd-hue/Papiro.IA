(function (root) {
  "use strict";

  const { BRAND_NAME, BRAND_SLOGAN, BRAND_SIGNATURE } =
    typeof module === "object" && module.exports ? require("./brand.js") : root.Papiragram.brand;

  let sharingInFlight = false;
  const BRAND_SIZE = 64;

  const ARCHETYPE_NAMES = {
    versus: "Comparativo",
    exceptions: "Exceções",
    trap_autopsy: "Autópsia de Pegadinha",
    process_flow: "Fluxo",
    numbers_map: "Prazos e Números",
    case_law: "Jurisprudência",
    mnemonic_deep: "Mnemônico"
  };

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

  function firstText(...candidates) {
    for (const val of candidates) {
      if (typeof val === "string" && val.trim()) return val.trim();
    }
    return "";
  }

  function resolveActiveTheme(mode) {
    if (mode === "dark" || mode === "light") return mode;
    const theme = root.document?.documentElement?.dataset?.theme;
    return theme === "dark" ? "dark" : "light";
  }

  function getPalette(mode, toneKey) {
    const doc = root.document;
    const targetTheme = resolveActiveTheme(mode);
    const isLight = targetTheme === "light";
    const rootCss = doc?.documentElement && root.getComputedStyle ? root.getComputedStyle(doc.documentElement) : null;
    const read = (name, fallback = "") => (rootCss ? rootCss.getPropertyValue(name).trim() : "") || fallback;

    const verified = read("--ig-verified", "#0095F6");
    const ok = read("--ok", "#10B981");
    const bad = read("--bad", "#EF4444");
    const accent = read("--accent", "#3B82F6");
    const storyA = read("--ig-story-a", accent);
    const storyB = read("--ig-story-b", "#F97316");
    const storyC = read("--ig-story-c", verified);
    const brandFont = read("--font-ig-brand", '"Grand Hotel", "Brush Script MT", cursive');

    const accentPairs = [
      [verified, accent],
      [storyB, storyA],
      [ok, verified],
      [storyA, storyC]
    ];
    const pair = accentPairs[hashKey(toneKey) % accentPairs.length];

    const alphaColor = (r, g, b, a) => ["rgb", "a(", r, ",", g, ",", b, ",", a, ")"].join("");
    const hex = code => "#" + code;

    if (isLight) {
      return {
        isLight: true,
        outerBg: hex("E6ECF5"),
        glowAlpha: 0.14,
        cardBg: hex("FFFFFF"),
        border: hex("D8E1EE"),
        shadow: alphaColor(15, 23, 42, 0.12),
        surface: hex("F4F7FB"),
        surfaceHover: hex("E8EFF8"),
        text: hex("0F172A"),
        muted: hex("475569"),
        verified,
        ok,
        bad,
        accentA: pair[0] || verified,
        accentB: pair[1] || accent,
        brandFont
      };
    }

    return {
      isLight: false,
      outerBg: hex("070A11"),
      glowAlpha: 0.16,
      cardBg: hex("121722"),
      border: alphaColor(255, 255, 255, 0.11),
      shadow: alphaColor(0, 0, 0, 0.55),
      surface: alphaColor(255, 255, 255, 0.055),
      surfaceHover: alphaColor(255, 255, 255, 0.10),
      text: hex("F8FAFC"),
      muted: hex("94A3B8"),
      verified,
      ok,
      bad,
      accentA: pair[0] || verified,
      accentB: pair[1] || accent,
      brandFont
    };
  }

  function extractShareContent(item) {
    const card = item?.card || {};
    const type = card.card_type || "question";
    let payload = card.content_payload || {};

    if ((!payload || typeof payload !== "object") && root.mhPapiragramContracts?.normalizePayload) {
      try { payload = root.mhPapiragramContracts.normalizePayload(type, payload); } catch (_) { payload = {}; }
    }

    if (type === "flashcard") {
      return {
        type,
        badgeLabel: "Flashcard",
        body: firstText(payload.front),
        bullets: [],
        options: [],
        ctaText: "O que você lembra?"
      };
    }

    if (type === "question") {
      const rawBanca = firstText(payload.banca).replace(/^(?:Estilo|Padrão)\s+/i, "").trim();
      const badgeLabel = (payload.ano && payload.orgao)
        ? [rawBanca, payload.ano, payload.orgao].filter(Boolean).join(" · ")
        : (rawBanca ? "Padrão " + rawBanca : "Questão de prova");
      const alts = Array.isArray(payload.alternativas) ? payload.alternativas : [];
      return {
        type,
        badgeLabel,
        kicker: "",
        title: "",
        body: firstText(payload.enunciado, payload.texto, payload.titulo, "Questão Papiragram"),
        bullets: [],
        callout: "",
        isBinary: payload.formato === "certo_errado",
        options: alts.map((o, i) => ({
          id: o?.id || String(i + 1),
          texto: firstText(o?.texto, o?.label, String(o || ""))
        })),
        imageUrl: "",
        ctaText: "Qual é o gabarito?"
      };
    }

    if (type === "carousel") {
      const slides = Array.isArray(payload.slides) ? payload.slides : [];
      const rawIdx = item?.slide ?? item?.currentSlideIndex ?? 0;
      const activeIndex = slides.length ? Math.min(Math.max(0, Number(rawIdx) || 0), slides.length - 1) : 0;
      const sl = slides[activeIndex] || {};

      const archetypeLabel = ARCHETYPE_NAMES[payload.archetype] || "";
      const kicker = firstText(sl.badge, sl.kicker, sl.chip, archetypeLabel);
      const badgeLabel = "CARROSSEL · TELA " + (activeIndex + 1) + "/" + (slides.length || 1);
      const title = firstText(sl.heading, sl.headline, sl.titulo, sl.title, payload.title, payload.titulo);
      let body = firstText(sl.body, sl.corpo, sl.subtitle, sl.text, sl.statement, payload.subtitle);

      const bullets = [];
      if (Array.isArray(sl.bullets)) {
        for (const b of sl.bullets) {
          const t = firstText(typeof b === "string" ? b : b?.text);
          if (t) bullets.push("• " + t);
        }
      }
      if (sl.left?.items?.length || sl.right?.items?.length) {
        const lTitle = firstText(sl.left?.title, "Lado A");
        const rTitle = firstText(sl.right?.title, "Lado B");
        if (sl.left?.items?.length) bullets.push(lTitle + ": " + sl.left.items.slice(0, 2).join("; "));
        if (sl.right?.items?.length) bullets.push(rTitle + ": " + sl.right.items.slice(0, 2).join("; "));
      }
      if (sl.verdict || sl.reason) {
        const extra = [sl.verdict, sl.reason].filter(Boolean).join(" — ");
        if (extra) bullets.push(extra);
      }

      const callout = firstText(sl.callout?.text, sl.highlight);
      if (!title && !body && !bullets.length && callout) body = callout;
      if (!title && !body && !bullets.length) body = firstText(payload.titulo, payload.title, "Resumo visual Papiragram");

      return {
        type,
        badgeLabel,
        kicker,
        title,
        body,
        bullets: bullets.slice(0, 5),
        callout: callout && callout !== body ? callout : "",
        isBinary: false,
        options: [],
        imageUrl: "",
        ctaText: firstText(sl.cta_label, sl.cta, sl.footer_hint, "Salve para revisar")
      };
    }

    if (type === "short_post") {
      const kicker = [firstText(payload.autor), firstText(payload.tag)].filter(Boolean).join(" · ");
      return {
        type,
        badgeLabel: firstText(payload.tag, "Bizu direto"),
        kicker,
        title: firstText(payload.headline, payload.titulo),
        body: firstText(payload.texto, payload.text, payload.body, payload.headline, payload.titulo, "Bizu Papiragram"),
        bullets: [],
        callout: "",
        isBinary: false,
        options: [],
        imageUrl: "",
        ctaText: "Salve para revisar"
      };
    }

    if (type === "poll") {
      const opts = Array.isArray(payload.opcoes) ? payload.opcoes : (Array.isArray(payload.options) ? payload.options : []);
      return {
        type,
        badgeLabel: "Enquete rápida",
        kicker: "",
        title: firstText(payload.pergunta, payload.question, payload.titulo, "Enquete Papiragram"),
        body: "",
        bullets: [],
        callout: "",
        isBinary: false,
        options: opts.map((o, i) => ({
          id: o?.id || String(i + 1),
          texto: firstText(o?.texto, o?.label, String(o || ""))
        })),
        imageUrl: "",
        ctaText: "Qual você marcaria?"
      };
    }

    // photo_post ou fallback
    return {
      type,
      badgeLabel: firstText(payload.tag, BRAND_NAME),
      kicker: "",
      title: firstText(payload.titulo, payload.title),
      body: firstText(payload.legenda, payload.caption, payload.text, payload.body, payload.titulo, "Questões no feed"),
      bullets: [],
      callout: "",
      isBinary: false,
      options: [],
      imageUrl: firstText(payload.image_url, payload.imageUrl),
      ctaText: "Salve para revisar"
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

  function layoutRichLines(ctx, text, maxWidth, baseFont, quoteFont, boldFont, maxLines = Infinity) {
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

  function layoutPlainLines(ctx, text, maxWidth, font, maxLines = Infinity) {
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

  function loadImageSafe(url) {
    return new Promise(resolve => {
      if (!url || typeof Image !== "function") return resolve(null);
      const img = new Image();
      if (/^https?:/i.test(url)) img.crossOrigin = "anonymous";
      const timer = setTimeout(() => resolve(null), 2500);
      img.onload = () => { clearTimeout(timer); resolve(img); };
      img.onerror = () => { clearTimeout(timer); resolve(null); };
      img.src = url;
    });
  }

  async function loadDisciplineAvatar(meta) {
    const lookup = root.Papiragram?.uiKit?.disciplineAvatar;
    const path = (lookup?.(meta?.toneKey) || lookup?.(meta?.handle))?.path;
    if (!path) return null;
    try {
      const url = new URL(path, root.document.baseURI);
      const image = await loadImageSafe(url.href);
      if (!image?.naturalWidth || !image.naturalHeight) return null;
      if (url.protocol === "file:") {
        // Local file URLs may be opaque origins. Probe before touching the export canvas.
        const probe = root.document.createElement("canvas");
        const ctx = probe.getContext("2d");
        ctx.drawImage(image, 0, 0, 1, 1);
        ctx.getImageData(0, 0, 1, 1);
      }
      return image;
    } catch (_) {
      return null;
    }
  }

  function renderCardCanvas(item, meta, { mode = null, profile = null, loadedImage = null, content = null, loadedIcon = null, loadedAvatar = null } = {}) {
    const doc = root.document;
    const canvas = doc.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");
    const pal = getPalette(mode, meta?.toneKey || meta?.handle);
    const data = content || extractShareContent(item);

    // 1. Fundo externo 1080x1920 conforme tema ativo + glow radial sutil da disciplina
    ctx.fillStyle = pal.outerBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    try {
      ctx.save();
      ctx.globalAlpha = pal.glowAlpha;
      const glow = ctx.createRadialGradient(540, 820, 40, 540, 820, 740);
      glow.addColorStop(0, pal.accentA);
      glow.addColorStop(0.55, pal.accentB);
      glow.addColorStop(1, "transparent");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    } catch (_) {}

    // 2. Medição prévia para altura 100% dinâmica (com respiro editorial)
    const padX = 56;
    const cardW = canvas.width - padX * 2;
    const innerPadX = 60;
    const bodyW = cardW - innerPadX * 2;

    const baseFont = "500 31px Inter, system-ui, sans-serif";
    const quoteFont = "italic 600 31px Inter, system-ui, sans-serif";
    const boldFont = "700 31px Inter, system-ui, sans-serif";
    const lineH = 44;

    let measuredBodyH = 0;
    if (data.hero) measuredBodyH += 226 + Math.ceil(data.metrics.length / 2) * 134;
    let titleLines = [];
    let bodyLines = [];
    let bulletLayouts = [];
    let calloutLines = [];
    let optLayouts = [];
    const photoBoxH = (data.type === "photo_post" && loadedImage) ? 400 : 0;

    if (photoBoxH) measuredBodyH += photoBoxH + 26;

    if (data.title) {
      titleLines = layoutPlainLines(ctx, data.title, bodyW, "800 36px Inter, system-ui, sans-serif");
      measuredBodyH += titleLines.length * 48 + (data.body || data.options.length || data.bullets.length ? 14 : 0);
    }

    if (data.body) {
      const bFont = data.type === "short_post" ? "500 35px Inter, system-ui, sans-serif" : baseFont;
      const qFont = data.type === "short_post" ? "italic 600 35px Inter, system-ui, sans-serif" : quoteFont;
      const bdFont = data.type === "short_post" ? "700 35px Inter, system-ui, sans-serif" : boldFont;
      const bStep = data.type === "short_post" ? 50 : lineH;
      bodyLines = layoutRichLines(ctx, data.body, bodyW, bFont, qFont, bdFont);
      measuredBodyH += bodyLines.reduce((acc, l) => acc + (l.length ? bStep : Math.round(bStep * 0.5)), 0);
    }

    if (data.bullets.length) {
      if (data.body || data.title) measuredBodyH += 12;
      for (const b of data.bullets) {
        const bl = layoutRichLines(ctx, b, bodyW - 12, "500 26px Inter, system-ui, sans-serif", "italic 600 26px Inter, system-ui, sans-serif", "700 26px Inter, system-ui, sans-serif");
        bulletLayouts.push(bl);
        measuredBodyH += bl.reduce((acc, l) => acc + (l.length ? 36 : 18), 0) + 8;
      }
    }

    if (data.callout) {
      calloutLines = layoutPlainLines(ctx, data.callout, bodyW - 44, "600 25px Inter, system-ui, sans-serif");
      measuredBodyH += calloutLines.length * 34 + 60;
    }

    if (data.options.length) {
      measuredBodyH += 26;
      if (data.isBinary) {
        measuredBodyH += 92;
      } else {
        for (const [i, option] of data.options.entries()) {
          const oLines = layoutPlainLines(ctx, option.texto, bodyW - 110, "500 25px Inter, system-ui, sans-serif");
          const boxH = Math.max(82, oLines.length * 34 + 36);
          optLayouts.push({ letter: "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[i] || String(i + 1), lines: oLines, boxH });
          measuredBodyH += boxH + 18;
        }
        if (optLayouts.length) measuredBodyH -= 18;
      }
    }

    const headerH = 162;
    const badgeSectionH = 84;
    const bodyOffset = headerH - 6 + 42 + badgeSectionH;
    const footerH = 154;
    const bottomPad = 72;
    const bodyBudget = 1560 - bodyOffset - footerH - bottomPad;
    const bodyScale = measuredBodyH > bodyBudget ? bodyBudget / measuredBodyH : 1;
    const contentH = bodyOffset + measuredBodyH * bodyScale + footerH;
    const keepsLongQuestionLayout = data.type === "question" && !data.isBinary
      && optLayouts.length > 0 && contentH + bottomPad >= 1350;
    const cardH = contentH + (keepsLongQuestionLayout ? bottomPad : 32);

    // 3. Pílula discreta de prova social acima do card
    const streak = Number(profile?.streak_count || 0);
    const totalXp = Number(profile?.total_xp || 0);
    const lvl = root.Papiragram?.levelFromXp ? root.Papiragram.levelFromXp(totalXp).level : 1;
    const hasStatus = streak > 0 || lvl > 1;
    const pillH = 44;
    const pillOffset = pillH + 24;
    const cardY = keepsLongQuestionLayout
      ? Math.max(220, Math.round((canvas.height - cardH) / 2) - 20)
      : Math.round((canvas.height - cardH + (hasStatus ? pillOffset : 0)) / 2);
    if (hasStatus) {
      const parts = [];
      if (streak > 0) parts.push("Ofensiva " + streak + (streak === 1 ? " dia" : " dias"));
      if (lvl > 1) parts.push("Nível " + lvl);
      const socialTxt = parts.join(" · ");
      ctx.font = "700 22px Inter, system-ui, sans-serif";
      const pillW = ctx.measureText(socialTxt).width + 52;
      const pillX = (canvas.width - pillW) / 2;
      const pillY = cardY - pillOffset;
      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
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
    ctx.shadowColor = pal.shadow;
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
    if (loadedAvatar) {
      ctx.clip();
      const side = Math.min(loadedAvatar.naturalWidth, loadedAvatar.naturalHeight);
      ctx.drawImage(loadedAvatar, (loadedAvatar.naturalWidth - side) / 2, (loadedAvatar.naturalHeight - side) / 2,
        side, side, headX, headY, avR * 2, avR * 2);
    } else {
      ctx.fillStyle = avGrad;
      ctx.fill();
      ctx.fillStyle = pal.cardBg;
      ctx.font = "800 27px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(meta?.initials || "PI", headX + avR, headY + avR + 1);
    }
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

    // 6. Badge + kicker opcional
    let cursorY = divY + 42;
    ctx.font = "700 21px Inter, system-ui, sans-serif";
    const badgeW = Math.min(bodyW, ctx.measureText(data.badgeLabel.toUpperCase()).width + 38);
    drawRoundedRect(ctx, headX, cursorY, badgeW, 40, 20);
    ctx.fillStyle = pal.surface;
    ctx.fill();
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = pal.accentA;
    ctx.fillText(data.badgeLabel.toUpperCase(), headX + 19, cursorY + 27);

    if (data.kicker) {
      ctx.font = "600 21px Inter, system-ui, sans-serif";
      ctx.fillStyle = pal.muted;
      ctx.fillText(data.kicker, headX + badgeW + 18, cursorY + 27);
    }
    cursorY += badgeSectionH;

    // 7. Render do corpo por tipo
    ctx.save();
    if (bodyScale < 1) {
      ctx.translate(headX + bodyW * (1 - bodyScale) / 2, cursorY);
      ctx.scale(bodyScale, bodyScale);
      ctx.translate(-headX, -cursorY);
    }
    const drawRichBlock = (linesBlock, stepH, bFont, qFont, bdFont) => {
      for (const lineRuns of linesBlock) {
        if (!lineRuns.length) {
          cursorY += Math.round(stepH * 0.5);
          continue;
        }
        let lx = headX;
        const width = lineRuns.reduce((sum, seg) => sum + seg.width, 0);
        const fit = width > bodyW ? bodyW / width : 1;
        for (const seg of lineRuns) {
          ctx.font = seg.kind === "quote" ? qFont : (seg.kind === "bold" ? bdFont : bFont);
          ctx.fillStyle = seg.kind === "quote" ? pal.accentA : pal.text;
          ctx.fillText(seg.text, lx, cursorY, Math.max(1, seg.width * fit));
          lx += seg.width * fit;
        }
        cursorY += stepH;
      }
    };

    if (photoBoxH && loadedImage) {
      ctx.save();
      drawRoundedRect(ctx, headX, cursorY, bodyW, photoBoxH, 20);
      ctx.clip();
      const ratio = Math.max(bodyW / loadedImage.width, photoBoxH / loadedImage.height);
      const dw = loadedImage.width * ratio;
      const dh = loadedImage.height * ratio;
      ctx.drawImage(loadedImage, headX + (bodyW - dw) / 2, cursorY + (photoBoxH - dh) / 2, dw, dh);
      ctx.restore();
      cursorY += photoBoxH + 26;
    }

    if (titleLines.length) {
      ctx.font = "800 36px Inter, system-ui, sans-serif";
      ctx.fillStyle = pal.text;
      for (const l of titleLines) {
        if (l) ctx.fillText(l, headX, cursorY, bodyW);
        cursorY += 48;
      }
      if (bodyLines.length || bulletLayouts.length || data.options.length) cursorY += 14;
    }

    if (bodyLines.length) {
      const bFont = data.type === "short_post" ? "500 35px Inter, system-ui, sans-serif" : baseFont;
      const qFont = data.type === "short_post" ? "italic 600 35px Inter, system-ui, sans-serif" : quoteFont;
      const bdFont = data.type === "short_post" ? "700 35px Inter, system-ui, sans-serif" : boldFont;
      const bStep = data.type === "short_post" ? 50 : lineH;
      drawRichBlock(bodyLines, bStep, bFont, qFont, bdFont);
    }

    if (data.hero) {
      const heroY = cursorY + 14;
      drawRoundedRect(ctx, headX, heroY, bodyW, 192, 24);
      ctx.fillStyle = pal.surface;
      ctx.fill();
      ctx.strokeStyle = pal.border;
      ctx.stroke();
      const textWidth = bodyW - (loadedIcon ? 218 : 64);
      ctx.font = "800 94px Inter, system-ui, sans-serif";
      ctx.fillStyle = pal.text;
      ctx.fillText(data.hero, headX + 32, heroY + 104, textWidth);
      ctx.font = "600 28px Inter, system-ui, sans-serif";
      ctx.fillStyle = pal.muted;
      ctx.fillText(data.heroLabel, headX + 32, heroY + 154, textWidth);
      if (loadedIcon) ctx.drawImage(loadedIcon, headX + bodyW - 184, heroY + 17, 158, 158);
      const tileWidth = (bodyW - 18) / 2;
      data.metrics.forEach(({ label, value }, index) => {
        const x = headX + (index % 2) * (tileWidth + 18);
        const y = heroY + 210 + Math.floor(index / 2) * 134;
        drawRoundedRect(ctx, x, y, tileWidth, 116, 20);
        ctx.fillStyle = pal.surface;
        ctx.fill();
        ctx.font = "600 24px Inter, system-ui, sans-serif";
        ctx.fillStyle = pal.muted;
        ctx.fillText(label, x + 24, y + 36, tileWidth - 48);
        ctx.font = "750 43px Inter, system-ui, sans-serif";
        ctx.fillStyle = pal.text;
        ctx.fillText(value, x + 24, y + 88, tileWidth - 48);
      });
      cursorY += 226 + Math.ceil(data.metrics.length / 2) * 134;
    }

    if (bulletLayouts.length) {
      if (bodyLines.length || titleLines.length) cursorY += 12;
      for (const bl of bulletLayouts) {
        drawRichBlock(bl, 36, "500 26px Inter, system-ui, sans-serif", "italic 600 26px Inter, system-ui, sans-serif", "700 26px Inter, system-ui, sans-serif");
        cursorY += 8;
      }
    }

    if (calloutLines.length) {
      cursorY += 10;
      const callH = calloutLines.length * 34 + 34;
      drawRoundedRect(ctx, headX, cursorY, bodyW, callH, 18);
      ctx.fillStyle = pal.surface;
      ctx.fill();
      ctx.strokeStyle = pal.accentA;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = "600 25px Inter, system-ui, sans-serif";
      ctx.fillStyle = pal.text;
      calloutLines.forEach((l, idx) => ctx.fillText(l, headX + 22, cursorY + 38 + idx * 34, bodyW - 44));
      cursorY += callH + 16;
    }

    if (data.options.length) {
      cursorY += 26;
      if (data.isBinary) {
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
          opt.lines.forEach((l, li) => ctx.fillText(l, headX + 82, textStartY + li * 34, bodyW - 110));
          cursorY += opt.boxH + 18;
        }
      }
    }
    ctx.restore();

    // 8. Rodapé do card: logotipo, slogan e CTA.
    const footY = cardY + cardH - footerH;
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX + innerPadX, footY);
    ctx.lineTo(padX + cardW - innerPadX, footY);
    ctx.stroke();

    ctx.font = "700 21px Inter, system-ui, sans-serif";
    const ctaW = Math.min(bodyW * 0.42, ctx.measureText(data.ctaText).width + 36);
    const ctaH = 42;
    const ctaX = headX + bodyW - ctaW;
    const footerTextY = footY + 122;
    const footerTextW = ctaX - headX - 20;

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = "400 " + BRAND_SIZE + "px " + pal.brandFont;
    ctx.fillStyle = pal.text;
    ctx.fillText(BRAND_NAME, headX, footY + 75, footerTextW);

    ctx.font = "500 21px Inter, system-ui, sans-serif";
    ctx.fillStyle = pal.muted;
    ctx.fillText(BRAND_SLOGAN, headX, footerTextY, footerTextW);
    ctx.font = "700 21px Inter, system-ui, sans-serif";
    const ctaY = footY + (footerH - ctaH) / 2;
    drawRoundedRect(ctx, ctaX, ctaY, ctaW, ctaH, ctaH / 2);
    ctx.fillStyle = pal.surface;
    ctx.fill();
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = pal.accentA;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(data.ctaText, ctaX + ctaW / 2, ctaY + ctaH / 2 + 1, ctaW - 24);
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
        await Promise.all([root.document.fonts.load(BRAND_SIZE + 'px "Grand Hotel"'), root.document.fonts.load("700 32px Inter")]);
      }
    } catch (_) {}
  }

  async function shareCardAsPng(item, meta, { showStatus, mode = null, profile = null, content = null, iconUrl = "", prepareOnly = false } = {}) {
    if (sharingInFlight) return { shared: false, mode: "busy" };
    sharingInFlight = true;
    try {
      const data = content || extractShareContent(item);
      const [, loadedImage, loadedIcon, loadedAvatar] = await Promise.all([
        ensureBrandFontLoaded(),
        loadImageSafe(data.imageUrl), loadImageSafe(iconUrl), loadDisciplineAvatar(meta)
      ]);
      const canvas = renderCardCanvas(item, meta, { mode, profile, loadedImage, content: data, loadedIcon, loadedAvatar });
      const blob = await canvasToBlob(canvas);
      root.Papiragram?.funnel?.record("share_card_generated");
      if (prepareOnly) return { blob };
      const file = typeof File === "function"
        ? new File([blob], "papiragram-stories.png", { type: "image/png" })
        : null;

      if (file && root.navigator?.canShare && root.navigator.canShare({ files: [file] })) {
        try {
          await root.navigator.share({
            files: [file],
            title: BRAND_NAME,
            text: content ? `${content.badgeLabel} no ${BRAND_NAME}\n\n${BRAND_SIGNATURE}` : BRAND_SIGNATURE
          });
          root.Papiragram?.funnel?.record("share_card_shared");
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

  function normalizeSenderHit(value) {
    if (value === true || value === "1" || value === 1) return "1";
    if (value === false || value === "0" || value === 0) return "0";
    return null;
  }

  function slugifyDiscipline(value) {
    return String(value || "desafio")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "desafio";
  }

  function shortCardId(cardId) {
    return String(cardId || "").trim().slice(0, 8).toLowerCase();
  }

  function buildChallengeUrl({ cardId, disciplineName = "", disciplineSlug = "", senderHit = null, ticket, loc = root.location } = {}) {
    const cleanUuid = String(cardId || "").trim();
    const hit = normalizeSenderHit(senderHit);
    const protocol = String(loc?.protocol || "");
    const hostname = String(loc?.hostname || "");
    const origin = String(loc?.origin || "");
    const isLocal = !origin || origin === "null" || protocol === "file:" ||
      ["localhost", "127.0.0.1", "[::1]"].includes(hostname);

    if (!isLocal) {
      const shareOrigin = hostname === "papiroia.vercel.app" ? "https://papiragram.vercel.app" : origin;
      const slug = slugifyDiscipline(disciplineSlug || disciplineName || "desafio");
      const hitSuffix = hit === "1" ? "-a" : (hit === "0" ? "-e" : "");
      const query = ticket ? "?ticket=" + encodeURIComponent(ticket) : "";
      return `${shareOrigin}/desafio/${slug}-${encodeURIComponent(cleanUuid)}${hitSuffix}${query}`;
    }
    const params = new URLSearchParams({ card: cleanUuid, desafio: "1" });
    if (hit !== null) params.set("sender_hit", hit);
    if (ticket) params.set("ticket", ticket);
    const prefix = /^https?:$/i.test(protocol) && origin && origin !== "null" ? origin + "/" : "";
    return `${prefix}reels.html?${params.toString()}`;
  }

  const CHALLENGE_TEASERS = [
    "Será que seus amigos vão acertar essa?",
    "Manda pro grupo e vê quem cai na pegadinha",
    "Bora testar se a galera tá estudando mesmo",
    "Quero ver alguém cravar essa de primeira",
    "Joga essa na roda e cobra o gabarito",
    "Essa derruba metade da sala. Será que acertam?"
  ];
  let lastTeaserIdx = -1;

  function nextChallengeTeaser() {
    let idx = Math.floor(Math.random() * CHALLENGE_TEASERS.length);
    if (idx === lastTeaserIdx) idx = (idx + 1) % CHALLENGE_TEASERS.length;
    lastTeaserIdx = idx;
    return CHALLENGE_TEASERS[idx];
  }

  function buildChallengeShareText({ disciplineName = "", senderHit = null, scoreboardText = "" } = {}) {
    const hit = normalizeSenderHit(senderHit);
    const subject = disciplineName ? " de " + disciplineName : "";
    if (scoreboardText) return `${scoreboardText} Te devolvi um desafio${subject} no Papiragram:`;
    if (hit === "0") return `Caí nessa pegadinha${subject} no Papiragram. Será que você escapa?`;
    const openers = [
      `Será que você acerta essa${subject} no Papiragram?`,
      `Quero ver você cravar essa${subject} de primeira:`,
      `Bora testar se você tá afiado mesmo${subject}:`,
      `Essa aqui${subject} derruba metade da sala. Vai encarar?`
    ];
    return openers[Math.floor(Math.random() * openers.length)];
  }

  async function shareChallengeLink({ card, disciplineName = "", disciplineSlug = "", senderHit = null, ticket, scoreboardText = "", showStatus } = {}) {
    if (root.document?.body?.classList?.contains("is-guest-challenge")) return { shared: false, mode: "blocked" };
    if (!card?.id) return { shared: false, mode: "invalid" };
    root.mhPapiragramApi?.registerPublishedChallenge?.({ cardId: card.id, ticket: ticket || null }).catch(() => {});
    const url = buildChallengeUrl({
      cardId: card.id,
      disciplineName,
      disciplineSlug,
      senderHit,
      ticket
    });
    const text = buildChallengeShareText({ disciplineName, senderHit, scoreboardText }) + "\n\n" + BRAND_SIGNATURE;
    if (root.navigator?.share) {
      try {
        await root.navigator.share({ title: "Desafio · " + BRAND_NAME, text, url });
        if (showStatus) showStatus("Desafio enviado!");
        return { shared: true, mode: "native", url };
      } catch (err) {
        if (err?.name === "AbortError") return { shared: false, mode: "aborted", url };
      }
    }
    try {
      if (root.navigator?.clipboard?.writeText) {
        await root.navigator.clipboard.writeText(url);
        if (showStatus) showStatus("Link do desafio copiado! Cole no WhatsApp para enviar");
        return { shared: true, mode: "clipboard", url };
      }
    } catch (_) {}
    if (showStatus) showStatus("Copie este link de desafio: " + url);
    return { shared: false, mode: "fallback", url };
  }

  function openShareSheet({
    card,
    item = null,
    disciplineName = "",
    disciplineSlug = "",
    topicName = "",
    onSharePng,
    onShared,
    showStatus
  } = {}) {
    const doc = root.document;
    const uiKit = root.Papiragram?.uiKit;
    if (!doc || !card?.id || doc.body?.classList?.contains("is-guest-challenge")) return;

    const existing = doc.getElementById("pg-share-choice-backdrop");
    existing?.querySelector(".pg-share-close")?.click();

    const el = (tag, text, cls) => {
      const node = doc.createElement(tag);
      if (text != null) node.textContent = String(text);
      if (cls) node.className = cls;
      return node;
    };

    const backdrop = el("div", null, "pg-sheet-backdrop pg-share-choice-backdrop");
    backdrop.id = "pg-share-choice-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "Desafiar e compartilhar");

    const sheet = el("div", null, "pg-sheet pg-share-sheet");
    const handle = el("div", null, "pg-sheet-handle");
    handle.setAttribute("aria-hidden", "true");

    const head = el("div", null, "pg-sheet-head pg-share-head");
    const title = el("h2", "Desafiar e compartilhar", "pg-sheet-title");
    const closeBtn = el("button", null, "ig-icon-btn pg-share-close");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Fechar compartilhamento");
    if (uiKit?.ICONS?.close) closeBtn.append(uiKit.ICONS.close());
    else closeBtn.textContent = "✕";
    head.append(title, closeBtn);

    const body = el("div", null, "pg-sheet-body pg-share-sheet-body");

    // 1. Cartao de Previa Compacto (sem falso botao azul)
    const preview = el("div", null, "pg-share-preview");
    const prevTop = el("div", null, "pg-share-preview-top");
    const av = el("span", uiKit?.disciplineInitials?.(disciplineName || "Papiro") || "PI", "pg-share-preview-av");
    if (uiKit?.applyDisciplineAvatar && (disciplineName || disciplineSlug)) {
      uiKit.applyDisciplineAvatar(av, disciplineName || disciplineSlug, disciplineSlug);
    }
    const meta = el("div", null, "pg-share-preview-meta");
    meta.append(
      el("strong", disciplineName || BRAND_NAME, "pg-share-preview-disc"),
      el("span", topicName || "Questão de prova", "pg-share-preview-topic")
    );
    prevTop.append(av, meta);

    const rawStem = String(
      card.content_payload?.enunciado ||
      card.content_payload?.titulo ||
      card.content_payload?.texto ||
      card.content_payload?.pergunta ||
      ""
    ).replace(/\*\*/g, "").replace(/`/g, "").replace(/\s+/g, " ").trim();
    const stem = el("p", rawStem || "Questão selecionada no Papiragram.", "pg-share-preview-stem");
    preview.append(prevTop, stem);

    // Switch opcional (somente quando o usuario ja respondeu o card)
    let showResult = Boolean(item?.resolved);
    const currentSenderHit = () => (showResult && item?.resolved ? Boolean(item.correct) : null);
    const computeUrl = () => buildChallengeUrl({
      cardId: card.id,
      disciplineName,
      disciplineSlug,
      senderHit: currentSenderHit(),
      ticket: item?.result?.interaction_id
    });

    if (item?.resolved) {
      const switchRow = el("label", null, "pg-share-switch-row");
      const switchMeta = el("span", null, "pg-share-switch-meta");
      switchMeta.append(el("span", "Mostrar meu resultado no desafio", "pg-share-switch-lbl"));
      const badgeCls = item.correct ? "is-hit" : "is-miss";
      const badgeText = item.correct ? "Você acertou" : "Você errou";
      const resultBadge = el("span", badgeText, "pg-share-result-badge " + badgeCls);
      switchMeta.append(resultBadge);

      const switchInput = el("input", null, "pg-share-switch-input");
      switchInput.type = "checkbox";
      switchInput.checked = showResult;
      const switchTrack = el("span", null, "pg-share-switch-track");
      switchInput.addEventListener("change", () => {
        showResult = switchInput.checked;
        resultBadge.classList.toggle("is-muted", !showResult);
      });
      switchRow.append(switchMeta, switchInput, switchTrack);
      preview.append(switchRow);
    }
    const signature = el("footer", null, "pg-brand-lockup");
    signature.append(
      el("span", BRAND_NAME, "ig-wordmark-font pg-auth-wordmark"),
      el("p", BRAND_SLOGAN, "pg-brand-slogan")
    );
    preview.append(signature);
    body.append(preview);

    // 2. Botao Principal Vibrante "Desafiar um amigo"
    const challengeBtn = el("button", null, "pg-share-primary-btn");
    challengeBtn.type = "button";
    const sendIco = el("span", null, "pg-share-primary-ico");
    sendIco.setAttribute("aria-hidden", "true");
    if (uiKit?.ICONS?.send) sendIco.append(uiKit.ICONS.send());
    const challengeCopy = el("span", null, "pg-share-primary-copy");
    challengeCopy.append(
      el("strong", "Desafiar um amigo", "pg-share-btn-title"),
      el("span", nextChallengeTeaser(), "pg-share-btn-sub")
    );
    challengeBtn.append(sendIco, challengeCopy);
    challengeBtn.addEventListener("click", async () => {
      const res = await shareChallengeLink({
        card,
        disciplineName,
        disciplineSlug,
        senderHit: currentSenderHit(),
        ticket: item?.result?.interaction_id,
        showStatus
      });
      if (res?.shared) { onShared?.(res.mode); close(); }
    });

    // 3. Botao Secundario "Compartilhar nos Stories"
    const storiesBtn = el("button", null, "pg-share-stories-btn");
    storiesBtn.type = "button";
    const storiesIco = el("span", null, "pg-share-stories-ico");
    storiesIco.setAttribute("aria-hidden", "true");
    if (uiKit?.ICONS?.stories) storiesIco.append(uiKit.ICONS.stories());
    else if (uiKit?.ICONS?.camera) storiesIco.append(uiKit.ICONS.camera());
    const storiesCopy = el("span", null, "pg-share-primary-copy");
    const storiesTitle = el("strong", "Compartilhar nos Stories", "pg-share-stories-title");
    const storiesStatus = el("span", "Imagem pronta para publicar no Instagram", "pg-share-stories-sub");
    storiesStatus.setAttribute("aria-live", "polite");
    storiesCopy.append(storiesTitle, storiesStatus);
    storiesBtn.append(storiesIco, storiesCopy);
    let pngUrl = null;
    let storyFile = null;

    async function tryNativeStoriesShare() {
      try {
        await root.navigator.share({ files: [storyFile], title: BRAND_NAME, text: BRAND_SIGNATURE });
        root.Papiragram?.funnel?.record("share_card_shared");
        showStatus?.("Imagem compartilhada!");
        onShared?.("native");
        close();
      } catch (err) {
        if (err?.name === "AbortError") return;
        storiesBtn.remove();
        body.querySelector("[download]")?.focus();
      }
    }

    storiesBtn.addEventListener("click", async () => {
      if (!onSharePng) return;
      if (storyFile) {
        storiesBtn.disabled = true;
        try { await tryNativeStoriesShare(); }
        finally { storiesBtn.disabled = false; }
        return;
      }
      storiesBtn.disabled = true;
      storiesStatus.textContent = "Preparando imagem…";
      try {
        const result = await onSharePng({ prepareOnly: true });
        if (!storiesBtn.isConnected) return;
        if (!result?.blob) throw Error("PNG indisponível");
        const filename = "papiragram-stories.png";
        pngUrl = URL.createObjectURL(result.blob);
        const download = el("a", null, "pg-share-stories-btn");
        download.href = pngUrl;
        download.download = filename;
        const downloadCopy = el("span", null, "pg-share-primary-copy");
        downloadCopy.append(
          el("strong", "Baixar imagem", "pg-share-stories-title"),
          el("span", "PNG pronto para usar no Story", "pg-share-stories-sub")
        );
        download.append(storiesIco.cloneNode(true), downloadCopy);

        const instagram = el("a", "Abrir Instagram", "pg-share-stories-btn");
        instagram.href = "https://www.instagram.com/";
        instagram.target = "_blank";
        instagram.rel = "noopener noreferrer";
        body.append(download, instagram);

        try {
          if (typeof root.File === "function" && typeof root.navigator?.share === "function") {
            const file = new root.File([result.blob], filename, { type: "image/png" });
            if (root.navigator.canShare?.({ files: [file] })) storyFile = file;
          }
        } catch (_) {}

        if (storyFile) {
          storiesTitle.textContent = "Compartilhar imagem";
          storiesStatus.textContent = "Escolha o Instagram no menu";
          if (root.navigator.userActivation?.isActive !== false) await tryNativeStoriesShare();
          if (storiesBtn.isConnected) storiesBtn.focus();
        } else {
          storiesBtn.remove();
          download.focus();
        }
      } catch (_) {
        storiesStatus.textContent = "Não deu para gerar a imagem. Tente de novo.";
      } finally {
        storiesBtn.disabled = false;
      }
    });

    body.append(challengeBtn, storiesBtn);
    sheet.append(handle, head, body);
    backdrop.append(sheet);
    doc.body.append(backdrop);

    function close() {
      backdrop.remove();
      if (pngUrl) setTimeout(URL.revokeObjectURL, 4000, pngUrl);
    }
    closeBtn.addEventListener("click", close);
    backdrop.addEventListener("click", e => { if (e.target === backdrop) close(); });
    backdrop.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); close(); } });
    closeBtn.focus();
  }

  const shareModule = Object.freeze({
    canvasToBlob,
    downloadBlob,
    drawRoundedRect,
    ensureBrandFontLoaded,
    loadImageSafe,
    extractShareContent,
    renderCardCanvas,
    shareCardAsPng,
    slugifyDiscipline,
    shortCardId,
    buildChallengeUrl,
    buildChallengeShareText,
    shareChallengeLink,
    openShareSheet
  });

  if (typeof module === "object" && module.exports) {
    module.exports = shareModule;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, { share: shareModule });
  }
})(typeof window !== "undefined" ? window : globalThis);
