(function (root) {
  "use strict";

  let audioCtx = null;

  function doc() {
    return root.document || (typeof document !== "undefined" ? document : null);
  }

  function element(tag, text, className) {
    const node = doc().createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function svgEl(viewBox, paths, attrs = {}) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = doc().createElementNS(ns, "svg");
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("aria-hidden", "true");
    if (attrs.fill === "currentColor") {
      svg.setAttribute("fill", "currentColor");
    } else {
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", attrs.strokeWidth || "2");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
    }
    if (attrs.width) svg.setAttribute("width", String(attrs.width));
    if (attrs.height) svg.setAttribute("height", String(attrs.height));
    if (attrs.className) svg.setAttribute("class", attrs.className);
    for (const [tag, map] of paths) {
      const child = doc().createElementNS(ns, tag);
      for (const [k, v] of Object.entries(map)) child.setAttribute(k, String(v));
      svg.append(child);
    }
    return svg;
  }

  const ICONS = {
    arrowLeft: () => svgEl("0 0 24 24", [["path", { d: "M19 12H5" }], ["path", { d: "m12 19-7-7 7-7" }]]),
    arrowRight: () => svgEl("0 0 24 24", [["path", { d: "M5 12h14" }], ["path", { d: "m12 5 7 7-7 7" }]]),
    chevronLeft: () => svgEl("0 0 24 24", [["path", { d: "m15 18-6-6 6-6" }]]),
    chevronRight: () => svgEl("0 0 24 24", [["path", { d: "m9 18 6-6-6-6" }]]),
    chevronDown: () => svgEl("0 0 24 24", [["path", { d: "m6 9 6 6 6-6" }]]),
    search: () => svgEl("0 0 24 24", [["circle", { cx: 11, cy: 11, r: 8 }], ["path", { d: "m21 21-4.3-4.3" }]]),
    chevronsUp: () => svgEl("0 0 24 24", [["path", { d: "m17 11-5-5-5 5" }], ["path", { d: "m17 18-5-5-5 5" }]]),
    sliders: () => svgEl("0 0 24 24", [
      ["line", { x1: 4, y1: 21, x2: 4, y2: 14 }], ["line", { x1: 4, y1: 10, x2: 4, y2: 3 }],
      ["line", { x1: 12, y1: 21, x2: 12, y2: 12 }], ["line", { x1: 12, y1: 8, x2: 12, y2: 3 }],
      ["line", { x1: 20, y1: 21, x2: 20, y2: 16 }], ["line", { x1: 20, y1: 12, x2: 20, y2: 3 }],
      ["line", { x1: 2, y1: 14, x2: 6, y2: 14 }], ["line", { x1: 10, y1: 8, x2: 14, y2: 8 }],
      ["line", { x1: 18, y1: 16, x2: 22, y2: 16 }]
    ]),
    sun: () => svgEl("0 0 24 24", [
      ["circle", { cx: 12, cy: 12, r: 4 }],
      ["path", { d: "M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" }]
    ]),
    moon: () => svgEl("0 0 24 24", [["path", { d: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" }]]),
    verified: () => svgEl("0 0 24 24", [
      ["path", { d: "M12 2.25l2.35 1.95 3.05-.3.85 2.95 2.65 1.55-.85 2.95 1.65 2.65-2.15 2.2.1 3.05-3 .8-1.65 2.65-2.95-.85-2.65 1.65-2.2-2.15-3.05.1-.8-3-2.65-1.65.85-2.95-1.65-2.65 2.15-2.2-.1-3.05 3-.8 1.65-2.65 2.95.85L12 2.25zm-1.15 13.4l5.2-5.2-1.4-1.4-3.8 3.8-1.85-1.85-1.4 1.4 3.25 3.25z" }]
    ], { fill: "currentColor", width: 15, height: 15, className: "ig-verified" }),
    heart: () => svgEl("0 0 24 24", [["path", { d: "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" }]], { width: 19, height: 19 }),
    heartSolid: () => svgEl("0 0 24 24", [["path", { d: "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" }]], { fill: "currentColor" }),
    heartBig: () => svgEl("0 0 24 24", [["path", { d: "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" }]], { fill: "currentColor", width: 86, height: 86 }),
    comment: () => svgEl("0 0 24 24", [["path", { d: "M7.9 20A9 9 0 1 0 4 16.1L2 22Z" }]], { width: 18, height: 18 }),
    bookmark: () => svgEl("0 0 24 24", [["path", { d: "m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" }]], { width: 18, height: 18 }),
    send: () => svgEl("0 0 24 24", [["path", { d: "m22 2-7 20-4-9-9-4Z" }], ["path", { d: "M22 2 11 13" }]], { width: 18, height: 18 }),
    share: () => svgEl("0 0 24 24", [["circle", { cx: 18, cy: 5, r: 3 }], ["circle", { cx: 6, cy: 12, r: 3 }], ["circle", { cx: 18, cy: 19, r: 3 }], ["path", { d: "m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98" }]], { width: 18, height: 18 }),
    grid: () => svgEl("0 0 24 24", [[3, 3], [14, 3], [14, 14], [3, 14]].map(([x, y]) => ["rect", { x, y, width: 7, height: 7, rx: 1.5 }])),
    scissors: () => svgEl("0 0 24 24", [
      ["circle", { cx: 6, cy: 6, r: 3 }],
      ["circle", { cx: 6, cy: 18, r: 3 }],
      ["path", { d: "m8.2 8.2 3.8 3.8m-3.8 3.8L20 4m-5.5 10.5L20 20" }]
    ], { width: 16, height: 16 }),
    flame: () => svgEl("0 0 24 24", [["path", { "fill-rule": "evenodd", d: "M14.2 2.1c.3 3.1 1.9 5 3.7 7.2 1.5 1.9 2.6 3.7 2.6 6.1a8.5 8.5 0 0 1-17 0c0-2.6 1.1-5 3.3-7.1-.2 2 .5 3.2 1.4 3.9.3-3.6 2.4-7 6-10.1Zm-2 10.4c-2.4 2-3.7 3.5-3.7 5.3a3.5 3.5 0 0 0 7 0c0-1.3-.6-2.5-1.5-3.5-.2 1.1-.7 1.9-1.4 2.3.2-1.7 0-2.8-.4-4.1Z" }]], { fill: "currentColor" }),
    clipboard: () => svgEl("0 0 24 24", [["rect", { x: 5, y: 4, width: 14, height: 17, rx: 2 }], ["path", { d: "M9 4V2h6v2M9 13l2 2 4-4" }]], { width: 20, height: 20 }),
    timer: (filled = false) => svgEl("0 0 24 24", [["path", { d: "M10 2h4" }], ["path", { d: "M12 14l3-3" }], ["circle", { cx: 12, cy: 14, r: 8, ...(filled ? { fill: "currentColor", "fill-opacity": "0.22" } : {}) }]], { width: 24, height: 24, strokeWidth: "1.9" }),
    target: (filled = false) => svgEl("0 0 24 24", [
      ["circle", { cx: 12, cy: 12, r: 9.5, ...(filled ? { fill: "currentColor", "fill-opacity": "0.14" } : {}) }],
      ["circle", { cx: 12, cy: 12, r: 5.5, ...(filled ? { fill: "currentColor", "fill-opacity": "0.28" } : {}) }],
      ["circle", { cx: 12, cy: 12, r: filled ? 2.4 : 1.8, ...(filled ? { fill: "currentColor" } : {}) }]
    ], { width: 24, height: 24, strokeWidth: "1.9" }),
    zap: () => svgEl("0 0 24 24", [["path", { d: "M13 2 3 14h9l-1 8 10-12h-9l1-8z" }]]),
    dice: () => svgEl("0 0 24 24", [
      ["rect", { x: 3, y: 3, width: 18, height: 18, rx: 4 }],
      ...[[8.5, 8.5], [15.5, 8.5], [12, 12], [8.5, 15.5], [15.5, 15.5]].map(([cx, cy]) => ["circle", { cx, cy, r: 1, fill: "currentColor" }])
    ]),
    lock: () => svgEl("0 0 24 24", [["rect", { x: 3, y: 11, width: 18, height: 11, rx: 2 }], ["path", { d: "M7 11V7a5 5 0 0 1 10 0v4" }]], { width: 24, height: 24 }),
    trophy: () => svgEl("0 0 24 24", [
      ["path", { d: "M6 9H4.5a2.5 2.5 0 0 1 0-5H6" }], ["path", { d: "M18 9h1.5a2.5 2.5 0 0 0 0-5H18" }],
      ["path", { d: "M4 22h16" }], ["path", { d: "M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" }],
      ["path", { d: "M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" }], ["path", { d: "M18 2H6v7a6 6 0 0 0 12 0V2Z" }]
    ], { width: 24, height: 24 }),
    sparkles: () => svgEl("0 0 24 24", [["path", { d: "m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z" }]], { width: 24, height: 24 }),
    xBrand: () => svgEl("0 0 24 24", [["path", { d: "M4 4l16 16" }], ["path", { d: "M20 4L4 20" }]], { width: 16, height: 16, className: "ig-tweet-x" }),
    repost: () => svgEl("0 0 24 24", [["path", { d: "m17 2 4 4-4 4" }], ["path", { d: "M3 11v-1a4 4 0 0 1 4-4h14" }], ["path", { d: "m7 22-4-4 4-4" }], ["path", { d: "M21 13v1a4 4 0 0 1-4 4H3" }]], { width: 14, height: 14 }),
    check: () => svgEl("0 0 24 24", [["path", { d: "M20 6 9 17l-5-5" }]]),
    close: () => svgEl("0 0 24 24", [["path", { d: "M18 6 6 18" }], ["path", { d: "m6 6 12 12" }]], { width: 18, height: 18 }),
    link: () => svgEl("0 0 24 24", [["path", { d: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" }], ["path", { d: "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" }]], { width: 20, height: 20 }),
    camera: () => svgEl("0 0 24 24", [["path", { d: "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" }], ["circle", { cx: 12, cy: 13, r: 3 }]], { width: 20, height: 20 }),
    stories: () => svgEl("0 0 24 24", [["path", { d: "M12 2.5a9.5 9.5 0 1 1-6.7 16.2" }], ["path", { d: "M2.7 13.8a9.5 9.5 0 0 1 0-3.6" }], ["path", { d: "M4.1 6.9a9.5 9.5 0 0 1 2.2-2.4" }], ["path", { d: "M9.3 2.9a9.5 9.5 0 0 1 2.7-.4" }], ["path", { d: "M12 8.5v7" }], ["path", { d: "M8.5 12h7" }]], { width: 20, height: 20 }),
    home: (filled = false) => svgEl("0 0 24 24", [["path", { d: "M3 10.5 12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-6v6H4.5A1.5 1.5 0 0 1 3 20v-9.5Z" }]], filled ? { fill: "currentColor", width: 24, height: 24 } : { width: 24, height: 24, strokeWidth: "1.9" }),
    chart: (filled = false) => svgEl("0 0 24 24", [
      ["rect", { x: 4, y: 13, width: 4, height: 8, rx: 1, ...(filled ? { fill: "currentColor" } : {}) }],
      ["rect", { x: 10, y: 5, width: 4, height: 16, rx: 1, ...(filled ? { fill: "currentColor" } : {}) }],
      ["rect", { x: 16, y: 9, width: 4, height: 12, rx: 1, ...(filled ? { fill: "currentColor" } : {}) }]
    ], { width: 24, height: 24, strokeWidth: "1.9" }),
    user: (filled = false) => svgEl("0 0 24 24", [["path", { d: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" }], ["circle", { cx: 12, cy: 7, r: 4 }]], filled ? { fill: "currentColor", width: 24, height: 24 } : { width: 24, height: 24, strokeWidth: "1.9" }),
    plus: () => svgEl("0 0 24 24", [["path", { d: "M12 5v14" }], ["path", { d: "M5 12h14" }]], { width: 12, height: 12, strokeWidth: "2.6" })
  };

  function setupIcon(name, className) {
    const glyph = root.lucide?.icons?.[name];
    if (glyph) {
      const icon = root.lucide.createElement(glyph);
      icon.setAttribute("aria-hidden", "true");
      if (className) icon.setAttribute("class", className);
      return icon;
    }
    const fallback = { ArrowLeft: "arrowLeft", ArrowRight: "arrowRight", Check: "check", Zap: "zap" }[name];
    return fallback ? ICONS[fallback]() : element("span", "", className);
  }

  function button(text, action, primary = false) {
    const node = element("button", text, primary ? "ig-demo-btn" : "mh-btn mh-btn--secondary");
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  function actionButton({ label = "", variant = "primary", onClick = null, fullWidth, brand = false, className = "", disabled = false, icon = null, ariaLabel = "", type = "button" } = {}) {
    const roleCls = variant === "text" ? "pg-btn--text" : variant === "secondary" ? "pg-btn--secondary" : "pg-btn--primary";
    const block = fullWidth ?? variant === "primary";
    const cls = ["pg-btn", roleCls, block ? "pg-btn--block" : "", brand && variant === "primary" ? "pg-btn--brand" : "", className].filter(Boolean).join(" ");
    const node = element("button", icon ? null : label, cls);
    node.type = type;
    if (icon) node.append(icon, element("span", label));
    node.disabled = Boolean(disabled);
    if (ariaLabel) node.setAttribute("aria-label", ariaLabel);
    if (typeof onClick === "function") node.addEventListener("click", onClick);
    return node;
  }

  function toggleClassSafe(node, name, active) {
    if (typeof node.classList?.toggle === "function") {
      node.classList.toggle(name, Boolean(active));
      return;
    }
    const parts = String(node.className || "").split(/\s+/).filter(Boolean).filter(c => c !== name);
    if (active) parts.push(name);
    node.className = parts.join(" ");
  }

  function chipBar({ items = [], value, isSelected, onSelect, ariaLabel = "", role = "group", className = "", flush = false } = {}) {
    const bar = element("div", null, ["pg-chip-bar", flush ? "pg-chip-bar--flush" : "", className].filter(Boolean).join(" "));
    if (ariaLabel) {
      bar.setAttribute("role", role);
      bar.setAttribute("aria-label", ariaLabel);
    }
    const entries = [];
    const setChipState = (btn, active) => {
      btn.setAttribute("aria-pressed", String(Boolean(active)));
      toggleClassSafe(btn, "is-active", active);
    };
    items.forEach((raw, index) => {
      const obj = raw && typeof raw === "object" ? raw : { id: raw, label: String(raw ?? "") };
      const val = obj.value !== undefined ? obj.value : obj.id;
      const label = obj.label != null ? String(obj.label) : String(val ?? "");
      const btn = element("button", label, ["pg-chip", obj.className || ""].filter(Boolean).join(" "));
      btn.type = "button";
      if (obj.icon) btn.prepend(obj.icon);
      if (obj.hidden) btn.hidden = true;
      if (obj.disabled) btn.disabled = true;
      if (obj.ariaLabel) btn.setAttribute("aria-label", obj.ariaLabel);
      if (obj.dataset) Object.assign(btn.dataset, obj.dataset);
      const active = typeof isSelected === "function" ? Boolean(isSelected(val, obj, index)) : val === value;
      setChipState(btn, active);
      btn.addEventListener("click", () => onSelect?.(val, obj, btn, index));
      entries.push({ btn, val, obj });
      bar.append(btn);
    });
    bar.sync = predicateOrValue => {
      entries.forEach((entry, idx) => {
        const active = typeof predicateOrValue === "function"
          ? Boolean(predicateOrValue(entry.val, entry.obj, idx))
          : entry.val === predicateOrValue;
        setChipState(entry.btn, active);
      });
    };
    bar.buttons = entries.map(e => e.btn);
    return bar;
  }

  function nativeHeader({ title = "", headingTag = "h1", titleEl = null, leftAction = null, leftNode = null, rightAction = null, rightNode = null, className = "" } = {}) {
    const header = element("header", null, ["pg-native-header", className].filter(Boolean).join(" "));
    const buildSlotBtn = (action, fallbackIcon, fallbackText, defaultLabel) => {
      const btnCls = ["pg-circle-btn", action.className || ""].filter(Boolean).join(" ");
      const btn = action.button || element("button", null, btnCls);
      btn.className = btnCls;
      btn.type = "button";
      btn.setAttribute("aria-label", action.ariaLabel || defaultLabel);
      if (action.disabled) btn.disabled = true;
      const iconEl = action.icon || fallbackIcon?.();
      if (iconEl) {
        if (typeof btn.replaceChildren === "function") btn.replaceChildren(iconEl);
        else { btn.textContent = ""; btn.append(iconEl); }
      } else {
        btn.textContent = fallbackText;
      }
      if (typeof action.onClick === "function") btn.addEventListener("click", action.onClick);
      return btn;
    };

    const leftSlot = element("div", null, "pg-native-header-slot");
    let leftBtn = null;
    if (leftNode) leftSlot.append(leftNode);
    else if (leftAction) { leftBtn = buildSlotBtn(leftAction, ICONS.chevronLeft, "<", "Voltar"); leftSlot.append(leftBtn); }
    else leftSlot.setAttribute("aria-hidden", "true");

    let headingNode = titleEl;
    if (headingNode) {
      if (!String(headingNode.className || "").split(/\s+/).includes("pg-native-header-title")) {
        headingNode.className = [headingNode.className, "pg-native-header-title"].filter(Boolean).join(" ");
      }
    } else {
      headingNode = element(headingTag, title, "pg-native-header-title");
    }

    const rightSlot = element("div", null, "pg-native-header-slot");
    let rightBtn = null;
    if (rightNode) rightSlot.append(rightNode);
    else if (rightAction) { rightBtn = buildSlotBtn(rightAction, ICONS.close, "×", "Fechar"); rightSlot.append(rightBtn); }
    else rightSlot.setAttribute("aria-hidden", "true");

    header.append(leftSlot, headingNode, rightSlot);
    header.titleEl = headingNode;
    header.leftBtn = leftBtn;
    header.rightBtn = rightBtn;
    return header;
  }

  function bottomSheet({ mode = "overlay", id = "", title = "", subtitle = "", titleId = "", subtitleId = "", ariaLabel = "", className = "", backdropClassName = "", bodyClassName = "", footerClassName = "", padded = false, closeLabel = "Fechar", closeButton = null, dialogEl = null, headerRight = null, onClose = null, removeOnClose = true } = {}) {
    const d = doc();
    let opener = d?.activeElement || null;
    let controller = typeof AbortController === "function" ? new AbortController() : null;
    let closed = false;

    const handle = element("div", null, "pg-sheet-handle");
    handle.setAttribute("aria-hidden", "true");
    const header = nativeHeader({
      title,
      headingTag: "h2",
      className: "pg-sheet-header",
      rightNode: headerRight,
      rightAction: headerRight ? null : { ariaLabel: closeLabel, icon: ICONS.close?.(), button: closeButton, onClick: () => close() }
    });
    if (titleId) header.titleEl.id = titleId;

    const subtitleEl = subtitle ? element("p", subtitle, "pg-sheet-sub") : null;
    if (subtitleEl && subtitleId) subtitleEl.id = subtitleId;
    const body = element("div", null, ["pg-sheet-body", padded ? "pg-sheet-body--padded" : "", bodyClassName].filter(Boolean).join(" "));
    const footer = element("footer", null, ["pg-sheet-footer", footerClassName].filter(Boolean).join(" "));

    function finalizeClose() {
      if (closed) return;
      closed = true;
      controller?.abort();
      if (removeOnClose) targetRoot.remove?.();
      else if (mode === "overlay") targetRoot.hidden = true;
      if (opener?.isConnected) opener.focus?.({ preventScroll: true });
      onClose?.();
    }

    const isDialog = mode === "dialog";
    const sheet = isDialog ? (dialogEl || element("dialog")) : element("div");
    sheet.className = ["pg-sheet", className].filter(Boolean).join(" ");
    const backdrop = isDialog ? null : element("div", null, ["pg-sheet-backdrop", backdropClassName].filter(Boolean).join(" "));
    const targetRoot = isDialog ? sheet : backdrop;
    if (id) targetRoot.id = id;
    if (!isDialog) {
      backdrop.setAttribute("role", "dialog");
      backdrop.setAttribute("aria-modal", "true");
    }
    if (titleId) targetRoot.setAttribute("aria-labelledby", titleId);
    else if (ariaLabel || title) targetRoot.setAttribute("aria-label", ariaLabel || title);
    if (subtitleId && subtitleEl) targetRoot.setAttribute("aria-describedby", subtitleId);

    sheet.append(handle, header, ...(subtitleEl ? [subtitleEl] : []), body, footer);
    if (!isDialog) backdrop.append(sheet);

    function close() {
      if (isDialog) {
        if (typeof sheet.close === "function") sheet.close();
        else sheet.open = false;
        finalizeClose();
      } else {
        finalizeClose();
      }
    }

    function open() {
      closed = false;
      opener = d?.activeElement || opener;
      if (d?.body && !targetRoot.isConnected) d.body.append(targetRoot);
      if (isDialog) {
        sheet.showModal?.();
      } else {
        backdrop.hidden = false;
      }
      header.rightBtn?.focus?.({ preventScroll: true });
    }

    const listenerOpts = controller ? { signal: controller.signal } : undefined;
    if (isDialog) {
      sheet.addEventListener("close", finalizeClose, listenerOpts);
    } else {
      backdrop.addEventListener("click", event => { if (event.target === backdrop) close(); }, listenerOpts);
      backdrop.addEventListener("keydown", event => {
        if (event.key === "Escape") { event.preventDefault(); close(); }
      }, listenerOpts);
    }

    return { root: targetRoot, sheet, backdrop, handle, header, body, footer, titleEl: header.titleEl, closeBtn: header.rightBtn, open, close };
  }

  function appendHighlightedText(parent, text) {
    if (root.Papiragram?.appendInlineBold) return root.Papiragram.appendInlineBold(parent, text);
    const pattern = /\b(?:[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,}-[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,}|[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{4,})\b/g;
    let lastIndex = 0;
    for (const match of String(text || "").matchAll(pattern)) {
      if (match.index > lastIndex) parent.append(doc().createTextNode(text.slice(lastIndex, match.index)));
      parent.append(element("strong", match[0]));
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < text.length) parent.append(doc().createTextNode(text.slice(lastIndex)));
  }

  function richInto(parent, value, opts = {}) {
    if (root.Papiragram?.appendRichText) return root.Papiragram.appendRichText(parent, value, opts);
    const { listClass = "ig-rich-list", paraClass = "ig-rich-p" } = opts;
    let list;
    for (const raw of String(value || "").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) { list = null; continue; }
      const item = line.match(/^(?:[•\-*]|\d+[.)])\s+(.+)$/);
      if (!item) {
        const p = element("p", null, paraClass);
        appendHighlightedText(p, line);
        parent.append(p);
        list = null;
        continue;
      }
      const ordered = /^\d+[.)]\s+/.test(line);
      const tag = ordered ? "OL" : "UL";
      if (list?.tagName !== tag) {
        list = element(tag.toLowerCase(), null, listClass);
        parent.append(list);
      }
      const li = element("li");
      appendHighlightedText(li, item[1]);
      list.append(li);
    }
  }

  function number(value) { return Number(value ?? 0).toLocaleString("pt-BR"); }

  function hashText(value) {
    let h = 2166136261;
    const str = String(value || "papiro");
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function applyAvatarStyle(node, key) {
    if (!node || !key) return;
    const h = hashText(key);
    node.dataset.avatarTone = String(h % 6);
    node.dataset.avatarPattern = String((h >>> 3) % 4);
  }

  const disciplineAvatars = new Map([
    ["mistura", "ALL", []], ["lingua-portuguesa", "LP", ["portugues"]],
    ["direito-constitucional", "DC", ["constitucional"]], ["direito-administrativo", "DA", ["administrativo"]],
    ["direito-penal", "DP", ["penal"]], ["processo-penal", "PP", ["direitoprocessualpenal", "direitoprocessopenal", "processualpenal"]],
    ["raciocinio-logico", "RL", ["raciociniologicomatematica", "raciociniologicomatematico", "matematica", "rlm"]],
    ["informatica", "IN", ["nocoesdeinformatica", "tecnologiadainformacao", "ti"]],
    ["direito-tributario", "DT", ["tributario"]], ["contabilidade-geral", "CG", ["contabilidade"]],
    ["direito-civil", "DC", ["civil"]], ["processo-civil", "PC", ["direitoprocessualcivil", "direitoprocessocivil", "processualcivil"]],
    ["direito-do-trabalho", "DT", ["direitotrabalho", "trabalho"]],
    ["processo-do-trabalho", "PT", ["processotrabalho", "processualtrabalhista", "direitoprocessualdotrabalho", "direitoprocessualtrabalho"]],
    ["direitos-humanos", "DH", ["direitohumano", "direitoshumanosecidadania", "nocoesdedireitoshumanos"]],
    ["direitos-pcd", "PCD", ["pcd", "direitosdaspessoascomdeficiencia", "direitosdapessoacomdeficiencia",
      "nocoessobredireitosdaspessoascomdeficiencia", "nocoesdosdireitosdaspessoascomdeficiencia", "estatutodapessoacomdeficiencia"]],
    ["administracao", "ADM", ["administracaogeral", "administracaopublica", "administracaogeralepublica", "administracaopublicaegeral"]],
    ["orcamento-publico", "OP", ["afo", "administracaofinanceiraeorcamentaria", "administracaofinanceiraeorcamentariapublica"]],
    ["direito-previdenciario", "DP", ["previdenciario", "previdencia"]],
    ["direito-ambiental", "DA", ["ambiental", "direitoambientalesustentabilidade", "sustentabilidade"]],
    ["legislacao-trt8", "T8", ["trt8", "legislacaointernatrt8", "legislacaointernadotrt8", "legislacaointernatrt"]],
    ["legislacao-trt4", "T4", ["trt4", "legislacaointernatrt4", "legislacaointernadotrt4"]],
    ["legislacao-de-transito", "LT", []], ["redacao", "RE", ["redacaoimbativel", "provadiscursiva"]]
  ].flatMap(([slug, initials, aliases]) => {
    const profile = { initials, path: "assets/avatars/" + slug + ".webp" };
    return [slug.replace(/-/g, ""), ...aliases].map(alias => [alias, profile]);
  }));

  function disciplineAvatar(key) {
    const alias = String(key || "").normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");
    return disciplineAvatars.get(alias);
  }

  function disciplineInitials(key) {
    const name = String(key || "").trim();
    const words = name.split(/\s+/).filter(word => word.length > 2);
    return disciplineAvatar(key)?.initials || (words.length >= 2 ? words[0][0] + words[1][0] : name.slice(0, 2) || "PI").toUpperCase();
  }

  function renderDisciplinePortrait({ name, slug, avatarUrl, hasActivity = false }) {
    const ring = element("span", null, "pg-topic-avatar-ring" + (hasActivity ? "" : " is-idle"));
    ring.setAttribute("aria-hidden", "true");
    const avatar = element("span", disciplineInitials(name), "ig-avatar-inner pg-topic-avatar");
    applyDisciplineAvatar(avatar, slug || name, name, avatarUrl);
    ring.append(avatar);
    return ring;
  }

  function applyDisciplineAvatar(node, key, secondaryKey, avatarUrl) {
    applyAvatarStyle(node, key);
    const profile = disciplineAvatar(key) || disciplineAvatar(secondaryKey);
    const src = avatarUrl || profile?.path;
    if (!src) return;
    const img = (node.ownerDocument || doc())?.createElement?.("img");
    if (!img) return;
    img.alt = "";
    img.decoding = "async";
    img.addEventListener("load", () => node.replaceChildren(img), { once: true });
    img.addEventListener("error", () => {
      if (avatarUrl && profile?.path && avatarUrl !== profile.path) img.src = profile.path;
    }, { once: true });
    img.src = src;
  }

  function engagementFor(card) {
    const h = hashText(card?.id || card?.content_payload?.enunciado || card?.content_payload?.titulo);
    return { likes: 64 + (h % 318), saves: 14 + ((h >>> 8) % 126), sends: 7 + ((h >>> 16) % 78) };
  }

  function isSoundEnabled() {
    try { return root.localStorage?.getItem("mh-estudos-papiragram-sound-v1") !== "0"; }
    catch (_) { return true; }
  }

  function haptic(pattern) {
    if (!isSoundEnabled()) return;
    try { if (root.navigator && typeof root.navigator.vibrate === "function") root.navigator.vibrate(pattern); }
    catch (_) {}
  }

  function playFeedbackSound(isCorrect) {
    if (!isSoundEnabled()) return;
    try {
      const Ctx = root.AudioContext || root.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      const playTone = (freq, startOffset, duration, type, peak) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(peak, now + startOffset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
      };
      if (isCorrect) {
        playTone(523.25, 0, 0.11, "sine", 0.08);
        playTone(659.25, 0.075, 0.16, "triangle", 0.09);
      } else {
        playTone(220, 0, 0.11, "triangle", 0.07);
        playTone(164.81, 0.08, 0.15, "sine", 0.06);
      }
    } catch (_) {}
  }

  function spawnXpPop(stage, xpAmount) {
    if (!stage || !xpAmount || xpAmount <= 0) return;
    const pop = element("span", "+" + number(xpAmount) + " XP", "pg-xp-pop");
    pop.setAttribute("aria-hidden", "true");
    pop.style.left = "50%";
    pop.style.top = "45%";
    stage.append(pop);
    setTimeout(() => pop.remove(), 820);
  }

  function selectionCheck(size) {
    const circle = element("span", null, "pg-nf-check is-" + size);
    circle.setAttribute("aria-hidden", "true");
    circle.append(element("span", null, "pg-nf-check-mark"));
    return circle;
  }

  function setSelectionCheck(btn, circle, state) {
    circle.dataset.state = state;
    btn.setAttribute("aria-checked", state === "all" ? "true" : state === "some" ? "mixed" : "false");
  }

  const sheets = () => root.Papiragram?.uiSheets || (typeof require === "function" ? require("./papiragram-ui-sheets.js") : {});

  const uiKit = Object.freeze({
    ICONS, element, svgEl, setupIcon, button, actionButton, chipBar, nativeHeader, bottomSheet,
    appendHighlightedText, richInto, number, hashText, applyAvatarStyle, applyDisciplineAvatar,
    disciplineAvatar, disciplineInitials, renderDisciplinePortrait, engagementFor, haptic, playFeedbackSound, spawnXpPop,
    selectionCheck, setSelectionCheck,
    openCycleModal: (...args) => sheets().openCycleModal?.(...args),
    openReportSheet: (...args) => sheets().openReportSheet?.(...args),
    openShareChoiceMenu: (...args) => sheets().openShareChoiceMenu?.(...args)
  });

  if (typeof module === "object" && module.exports) module.exports = uiKit;
  else root.Papiragram = Object.assign(root.Papiragram || {}, { uiKit });
})(typeof window !== "undefined" ? window : globalThis);
