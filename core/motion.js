/*
  Camada de movimento e micro-interações expressivas do Papiro IA.
  Usa a biblioteca Motion v12 (design-system/motion/motion.min.js) localmente (offline-first).
  Respeita `prefers-reduced-motion` e mantém atalhos de teclado sem atraso.
*/
(function () {
  "use strict";

  var M = window.Motion || null;
  var REDUCED = false;
  try {
    REDUCED = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  } catch (e) {}

  function canAnimate() {
    return Boolean(M && typeof M.animate === "function" && !REDUCED);
  }

  function toArray(target) {
    if (!target) return [];
    if (typeof target === "string") return Array.prototype.slice.call(document.querySelectorAll(target));
    if (target instanceof Element) return [target];
    if (typeof target.length === "number") return Array.prototype.slice.call(target);
    return [];
  }

  function stagger(target, opts) {
    var els = toArray(target).slice(0, 28);
    if (!els.length || !canAnimate()) return;
    opts = opts || {};
    var y = typeof opts.y === "number" ? opts.y : 22;
    var scaleFrom = typeof opts.scale === "number" ? opts.scale : 0.94;
    var step = typeof opts.step === "number" ? opts.step : Math.min(0.045, 0.42 / els.length);
    try {
      M.animate(
        els,
        { opacity: [0, 1], y: [y, 0], scale: [scaleFrom, 1] },
        {
          type: M.spring,
          stiffness: typeof opts.stiffness === "number" ? opts.stiffness : 330,
          damping: typeof opts.damping === "number" ? opts.damping : 20,
          mass: 0.9,
          delay: M.stagger ? M.stagger(step) : 0
        }
      );
    } catch (e) {}
  }

  function enterQuestion(el) {
    if (!el || !canAnimate()) return;
    try {
      M.animate(
        el,
        { opacity: [0, 1], x: [28, 0], scale: [0.96, 1] },
        { type: M.spring, stiffness: 420, damping: 24, mass: 0.85 }
      );
    } catch (e) {}
  }

  function enterModal(backdrop, card) {
    if (!canAnimate()) return;
    try {
      if (backdrop) {
        M.animate(backdrop, { opacity: [0, 1] }, { duration: 0.18, ease: "easeOut" });
      }
      if (card) {
        M.animate(
          card,
          { opacity: [0, 1], scale: [0.82, 1], y: [30, 0] },
          { type: M.spring, stiffness: 380, damping: 19, mass: 0.9 }
        );
      }
    } catch (e) {}
  }

  function enterBanner(el) {
    if (!el || !canAnimate()) return;
    try {
      M.animate(
        el,
        { opacity: [0, 1], y: [18, 0], scale: [0.95, 1] },
        { type: M.spring, stiffness: 400, damping: 22, mass: 0.85 }
      );
    } catch (e) {}
  }

  function pop(el, kind) {
    if (!el || !canAnimate()) return;
    try {
      if (kind === "shake") {
        M.animate(el, { x: [0, -12, 12, -9, 9, -4, 4, 0] }, { duration: 0.4, ease: "easeInOut" });
      } else if (kind === "streak") {
        M.animate(
          el,
          { scale: [1, 1.24, 1], rotate: [0, -7, 7, 0] },
          { type: M.spring, stiffness: 520, damping: 13 }
        );
      } else if (kind === "option") {
        M.animate(
          el,
          { scale: [0.91, 1.05, 1] },
          { type: M.spring, stiffness: 520, damping: 15 }
        );
      } else if (kind === "success") {
        M.animate(
          el,
          { scale: [0.95, 1.08, 1] },
          { type: M.spring, stiffness: 480, damping: 14 }
        );
      } else {
        M.animate(
          el,
          { scale: [0.96, 1.04, 1] },
          { type: M.spring, stiffness: 460, damping: 16 }
        );
      }
    } catch (e) {}
  }

  function countUp(el, target, opts) {
    if (!el) return;
    opts = opts || {};
    var num = Number(target);
    if (!isFinite(num)) return;
    var suffix = opts.suffix || "";
    var prefix = opts.prefix || "";
    var decimals = typeof opts.decimals === "number" ? opts.decimals : 0;
    var fmt = function (v) {
      var s = decimals > 0 ? v.toFixed(decimals).replace(".", ",") : String(Math.round(v));
      return prefix + s + suffix;
    };
    if (!canAnimate() || num === 0) {
      el.textContent = fmt(num);
      return;
    }
    try {
      M.animate(0, num, {
        duration: typeof opts.duration === "number" ? opts.duration : 0.72,
        ease: [0.16, 1, 0.3, 1],
        onUpdate: function (latest) {
          el.textContent = fmt(latest);
        }
      });
    } catch (e) {
      el.textContent = fmt(num);
    }
  }

  function fillBars(target) {
    var els = toArray(target);
    if (!els.length || !canAnimate()) return;
    try {
      els.forEach(function (el) { el.style.transformOrigin = "left center"; });
      M.animate(
        els,
        { scaleX: [0, 1.02, 1] },
        {
          duration: 0.65,
          delay: M.stagger ? M.stagger(0.05) : 0,
          ease: [0.22, 1, 0.36, 1]
        }
      );
    } catch (e) {}
  }

  function celebrate(anchorEl, big) {
    if (!canAnimate()) return;
    try {
      var rect = anchorEl && anchorEl.getBoundingClientRect
        ? anchorEl.getBoundingClientRect()
        : { left: window.innerWidth / 2 - 40, top: 140, width: 80, height: 24 };
      var cx = rect.left + rect.width / 2;
      var cy = Math.max(70, rect.top + rect.height / 2);

      var layer = document.createElement("div");
      layer.setAttribute("aria-hidden", "true");
      layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:95;overflow:hidden;";
      document.body.appendChild(layer);

      var tones = ["var(--action)", "var(--text-success)", "var(--study-warn)", "var(--study-trick)", "var(--text-info)"];
      var count = big ? 38 : 24;
      for (var i = 0; i < count; i++) {
        var dot = document.createElement("span");
        var shape = i % 3;
        var w = shape === 0 ? 12 : shape === 1 ? 8 : 9;
        var h = shape === 0 ? 6 : shape === 1 ? 8 : 9;
        var br = shape === 0 ? "3px" : shape === 1 ? "999px" : "2px";
        dot.style.cssText =
          "position:fixed;left:" + cx + "px;top:" + cy + "px;" +
          "width:" + w + "px;height:" + h + "px;border-radius:" + br + ";" +
          "background:" + tones[i % tones.length] + ";";
        layer.appendChild(dot);

        var angle = (-Math.PI / 2) + ((i / count) - 0.5) * Math.PI * (big ? 1.8 : 1.5) + (Math.random() - 0.5) * 0.3;
        var dist = (big ? 90 : 70) + Math.random() * (big ? 140 : 95);
        var dx = Math.cos(angle) * dist;
        var dy = Math.sin(angle) * dist + 42;
        var rot = (Math.random() - 0.5) * 460;
        M.animate(
          dot,
          { x: [0, dx], y: [0, dy], rotate: [0, rot], scale: [0.3, 1.35, 0.5], opacity: [1, 1, 0] },
          { duration: (big ? 0.85 : 0.72) + Math.random() * 0.35, ease: [0.16, 1, 0.3, 1] }
        );
      }
      setTimeout(function () { if (layer.parentNode) layer.remove(); }, 1350);
    } catch (e) {}
  }

  function bindGlobalInteractions() {
    if (!canAnimate()) return;

    var pressSelector = ".mh-btn, .mh-chip, .mh-card--link, .estudos-icon-act, .node-btn, #options-container button, #drill-options button";
    var pressedEl = null;

    document.addEventListener("pointerdown", function (e) {
      if (e.button && e.button !== 0) return;
      var target = e.target && e.target.closest ? e.target.closest(pressSelector) : null;
      if (!target || target.disabled || target.getAttribute("aria-disabled") === "true") return;
      pressedEl = target;
      try {
        M.animate(target, { scale: 0.92 }, { type: M.spring, stiffness: 620, damping: 24 });
      } catch (err) {}
    }, { passive: true });

    var releasePress = function () {
      if (!pressedEl) return;
      var target = pressedEl;
      pressedEl = null;
      try {
        M.animate(target, { scale: 1 }, { type: M.spring, stiffness: 520, damping: 15 });
      } catch (err) {}
    };
    document.addEventListener("pointerup", releasePress, { passive: true });
    document.addEventListener("pointercancel", releasePress, { passive: true });

    var hoverSelector = ".mh-card--link, .estudos-icon-act, .pn-kpi, .ce-card, .gu-pillar";
    var activeHover = null;
    document.addEventListener("pointerover", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      var brand = e.target && e.target.closest ? e.target.closest(".mh-brand") : null;
      if (brand && (!e.relatedTarget || !brand.contains(e.relatedTarget))) {
        var mk = brand.querySelector(".mh-brand__mark");
        if (mk) M.animate(mk, { rotate: -8, scale: 1.1 }, { type: M.spring, stiffness: 450, damping: 16 });
      }
      var target = e.target && e.target.closest ? e.target.closest(hoverSelector) : null;
      if (!target || target === activeHover || (e.relatedTarget && target.contains(e.relatedTarget))) return;
      activeHover = target;
      try {
        M.animate(target, { y: -3, scale: 1.012 }, { type: M.spring, stiffness: 440, damping: 22 });
      } catch (err) {}
    });

    document.addEventListener("pointerout", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      var brand = e.target && e.target.closest ? e.target.closest(".mh-brand") : null;
      if (brand && (!e.relatedTarget || !brand.contains(e.relatedTarget))) {
        var mk = brand.querySelector(".mh-brand__mark");
        if (mk) M.animate(mk, { rotate: 0, scale: 1 }, { type: M.spring, stiffness: 420, damping: 20 });
      }
      var target = e.target && e.target.closest ? e.target.closest(hoverSelector) : null;
      if (!target || (e.relatedTarget && target.contains(e.relatedTarget))) return;
      if (activeHover === target) activeHover = null;
      try {
        M.animate(target, { y: 0, scale: 1 }, { type: M.spring, stiffness: 420, damping: 24 });
      } catch (err) {}
    });

    document.addEventListener("toggle", function (e) {
      var det = e.target;
      if (!(det instanceof Element) || det.tagName !== "DETAILS" || !det.open) return;
      if (det.classList.contains("pg-topic-discipline") || det.closest(".pg-native-page")) return;
      var body = det.querySelector(".estudos-topic-body, .ce-explain__body, .estudos-menu__panel");
      if (body && body.children.length) {
        stagger(body.children, { y: 12, scale: 0.96, step: 0.03 });
      } else {
        enterBanner(det);
      }
    }, true);

    var mo = new MutationObserver(function (mutations) {
      mutations.forEach(function (m) {
        if (m.type === "childList") {
          m.addedNodes.forEach(function (node) {
            if (!(node instanceof Element)) return;
            if (node.id === "mh-sync-panel") {
              enterModal(node, node.querySelector("#mh-sync-card"));
            } else if (node.id === "mh-estudos-toast") {
              M.animate(node, { opacity: [0, 1], y: [22, 0], scale: [0.88, 1] }, { type: M.spring, stiffness: 440, damping: 20 });
            }
          });
        } else if (m.type === "attributes" && m.target instanceof Element) {
          var el = m.target;
          if (el.classList.contains("estudos-modal-backdrop") && !el.hidden) {
            enterModal(el, el.querySelector(".estudos-modal"));
          } else if (el.id === "mh-estudos-toast" && !el.hidden) {
            M.animate(el, { opacity: [0, 1], y: [22, 0], scale: [0.88, 1] }, { type: M.spring, stiffness: 440, damping: 20 });
          }
        }
      });
    });

    var startObserve = function () {
      if (!document.body) return;
      mo.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["hidden"]
      });
    };

    if (document.body) startObserve();
    else document.addEventListener("DOMContentLoaded", startObserve);
  }

  function ensureThemeVeilStyle() {
    if (document.getElementById("mh-theme-veil-style")) return;
    var st = document.createElement("style");
    st.id = "mh-theme-veil-style";
    st.textContent =
      "::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal;}" +
      "html.mh-vt-reverse::view-transition-old(root){z-index:2;}" +
      "html.mh-vt-reverse::view-transition-new(root){z-index:1;}" +
      "html:not(.mh-vt-reverse)::view-transition-old(root){z-index:1;}" +
      "html:not(.mh-vt-reverse)::view-transition-new(root){z-index:2;}";
    (document.head || document.documentElement).appendChild(st);
  }

  function toggleTheme(triggerEl, onUpdated) {
    var isDark = document.documentElement.getAttribute("data-theme") === "dark";
    var next = isDark ? "light" : "dark";
    var goingDark = next === "dark";
    var apply = function () {
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("mh-estudos-theme", next); } catch (e) {}
      if (typeof onUpdated === "function") onUpdated(next);
    };

    if (REDUCED) {
      apply();
      return;
    }

    var rect = triggerEl && triggerEl.getBoundingClientRect ? triggerEl.getBoundingClientRect() : null;
    var x = rect ? Math.round(rect.left + rect.width / 2) : Math.max(24, window.innerWidth - 36);
    var y = rect ? Math.round(rect.top + rect.height / 2) : 28;
    var endR = Math.ceil(Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)));

    if (triggerEl && canAnimate()) {
      try {
        M.animate(triggerEl, { rotate: goingDark ? [0, -28, 0] : [0, 28, 0], scale: [0.84, 1.16, 1] }, { type: M.spring, stiffness: 440, damping: 16 });
      } catch (e) {}
    }

    if (typeof document.startViewTransition === "function") {
      ensureThemeVeilStyle();
      if (!goingDark) document.documentElement.classList.add("mh-vt-reverse");
      else document.documentElement.classList.remove("mh-vt-reverse");
      try {
        var vt = document.startViewTransition(apply);
        vt.ready.then(function () {
          var c0 = "circle(0px at " + x + "px " + y + "px)";
          var c1 = "circle(" + endR + "px at " + x + "px " + y + "px)";
          document.documentElement.animate(
            { clipPath: goingDark ? [c0, c1] : [c1, c0] },
            {
              duration: 640,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              pseudoElement: goingDark ? "::view-transition-new(root)" : "::view-transition-old(root)"
            }
          );
        }).catch(function () {});
        vt.finished.finally(function () {
          document.documentElement.classList.remove("mh-vt-reverse");
        });
        return;
      } catch (e) {
        document.documentElement.classList.remove("mh-vt-reverse");
      }
    }

    // Fallback sem View Transitions API: veu com Motion cobrindo e descobrindo a tela
    if (canAnimate()) {
      var veil = document.createElement("div");
      veil.setAttribute("aria-hidden", "true");
      veil.setAttribute("data-theme", "dark");
      veil.style.cssText =
        "position:fixed;inset:0;z-index:999;pointer-events:none;" +
        "background:var(--surface-page);clip-path:circle(" + (goingDark ? "0px" : endR + "px") + " at " + x + "px " + y + "px);";
      document.body.appendChild(veil);
      var fromClip = "circle(" + (goingDark ? "0px" : endR + "px") + " at " + x + "px " + y + "px)";
      var toClip = "circle(" + (goingDark ? endR + "px" : "0px") + " at " + x + "px " + y + "px)";
      if (!goingDark) apply();
      M.animate(veil, { clipPath: [fromClip, toClip] }, { duration: 0.52, ease: [0.22, 1, 0.36, 1] });
      setTimeout(function () {
        if (goingDark) apply();
        if (veil.parentNode) veil.remove();
      }, 530);
      return;
    }

    apply();
  }

  window.mhMotion = {
    available: canAnimate,
    stagger: stagger,
    enterQuestion: enterQuestion,
    enterModal: enterModal,
    enterBanner: enterBanner,
    pop: pop,
    countUp: countUp,
    fillBars: fillBars,
    celebrate: celebrate,
    toggleTheme: toggleTheme
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindGlobalInteractions);
  } else {
    bindGlobalInteractions();
  }
})();
