/*
  Camada de movimento e micro-interações do Papiro IA.
  Usa a biblioteca Motion (design-system/motion/motion.min.js) localmente (offline-first).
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
    var els = toArray(target).slice(0, 14);
    if (!els.length || !canAnimate()) return;
    opts = opts || {};
    var y = typeof opts.y === "number" ? opts.y : 12;
    var step = typeof opts.step === "number" ? opts.step : 0.035;
    var dur = typeof opts.duration === "number" ? opts.duration : 0.28;
    try {
      M.animate(
        els,
        { opacity: [0, 1], y: [y, 0], scale: [0.985, 1] },
        {
          duration: dur,
          delay: M.stagger ? M.stagger(step) : 0,
          ease: [0.22, 1, 0.36, 1]
        }
      );
    } catch (e) {}
  }

  function enterModal(backdrop, card) {
    if (!canAnimate()) return;
    try {
      if (backdrop) {
        M.animate(backdrop, { opacity: [0, 1] }, { duration: 0.16, ease: "easeOut" });
      }
      if (card) {
        M.animate(
          card,
          { opacity: [0, 1], scale: [0.94, 1], y: [14, 0] },
          { type: M.spring, stiffness: 430, damping: 30, mass: 0.85 }
        );
      }
    } catch (e) {}
  }

  function enterBanner(el) {
    if (!el || !canAnimate()) return;
    try {
      M.animate(
        el,
        { opacity: [0, 1], y: [8, 0] },
        { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
      );
    } catch (e) {}
  }

  function pop(el, kind) {
    if (!el || !canAnimate()) return;
    try {
      if (kind === "shake") {
        M.animate(el, { x: [0, -6, 6, -4, 4, 0] }, { duration: 0.32, ease: "easeInOut" });
      } else if (kind === "success") {
        M.animate(
          el,
          { scale: [1, 1.045, 1] },
          { type: M.spring, stiffness: 520, damping: 20 }
        );
      } else {
        M.animate(
          el,
          { scale: [1, 1.025, 1] },
          { type: M.spring, stiffness: 460, damping: 24 }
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
        duration: typeof opts.duration === "number" ? opts.duration : 0.55,
        ease: [0.22, 1, 0.36, 1],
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
        { scaleX: [0, 1] },
        {
          duration: 0.5,
          delay: M.stagger ? M.stagger(0.04) : 0,
          ease: [0.22, 1, 0.36, 1]
        }
      );
    } catch (e) {}
  }

  function celebrate(anchorEl) {
    if (!canAnimate()) return;
    try {
      var rect = anchorEl && anchorEl.getBoundingClientRect
        ? anchorEl.getBoundingClientRect()
        : { left: window.innerWidth / 2 - 40, top: 120, width: 80, height: 20 };
      var cx = rect.left + rect.width / 2;
      var cy = Math.max(60, rect.top + rect.height / 2);

      var layer = document.createElement("div");
      layer.setAttribute("aria-hidden", "true");
      layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:95;overflow:hidden;";
      document.body.appendChild(layer);

      var tones = ["var(--action)", "var(--text-success)", "var(--study-warn)", "var(--study-trick)", "var(--text-info)"];
      var count = 20;
      for (var i = 0; i < count; i++) {
        var dot = document.createElement("span");
        var isPill = i % 3 === 0;
        var w = isPill ? 10 : 7;
        var h = isPill ? 5 : 7;
        dot.style.cssText =
          "position:fixed;left:" + cx + "px;top:" + cy + "px;" +
          "width:" + w + "px;height:" + h + "px;border-radius:" + (isPill ? "3px" : "999px") + ";" +
          "background:" + tones[i % tones.length] + ";";
        layer.appendChild(dot);

        var angle = (-Math.PI / 2) + ((i / count) - 0.5) * Math.PI * 1.45 + (Math.random() - 0.5) * 0.25;
        var dist = 55 + Math.random() * 95;
        var dx = Math.cos(angle) * dist;
        var dy = Math.sin(angle) * dist + 28;
        var rot = (Math.random() - 0.5) * 320;
        M.animate(
          dot,
          { x: [0, dx], y: [0, dy], rotate: [0, rot], scale: [0.4, 1.15, 0.6], opacity: [1, 1, 0] },
          { duration: 0.72 + Math.random() * 0.28, ease: [0.16, 1, 0.3, 1] }
        );
      }
      setTimeout(function () { if (layer.parentNode) layer.remove(); }, 1150);
    } catch (e) {}
  }

  function bindGlobalInteractions() {
    if (!canAnimate()) return;

    var pressSelector = ".mh-btn, .mh-chip, .mh-card--link, .estudos-icon-act, .node-btn";
    var pressedEl = null;

    document.addEventListener("pointerdown", function (e) {
      if (e.button && e.button !== 0) return;
      var target = e.target && e.target.closest ? e.target.closest(pressSelector) : null;
      if (!target || target.disabled || target.getAttribute("aria-disabled") === "true") return;
      pressedEl = target;
      try {
        M.animate(target, { scale: 0.965 }, { type: M.spring, stiffness: 620, damping: 28 });
      } catch (err) {}
    }, { passive: true });

    var releasePress = function () {
      if (!pressedEl) return;
      var target = pressedEl;
      pressedEl = null;
      try {
        M.animate(target, { scale: 1 }, { type: M.spring, stiffness: 500, damping: 22 });
      } catch (err) {}
    };
    document.addEventListener("pointerup", releasePress, { passive: true });
    document.addEventListener("pointercancel", releasePress, { passive: true });

    try {
      if (typeof M.hover === "function") {
        M.hover(".estudos-icon-act, .estudos-topic-card", function (element) {
          M.animate(element, { y: -1.5 }, { duration: 0.16, ease: "easeOut" });
          return function () {
            M.animate(element, { y: 0 }, { duration: 0.18, ease: "easeOut" });
          };
        });
      }
    } catch (e) {}

    var mo = new MutationObserver(function (mutations) {
      mutations.forEach(function (m) {
        if (m.type === "childList") {
          m.addedNodes.forEach(function (node) {
            if (!(node instanceof Element)) return;
            if (node.id === "mh-sync-panel") {
              enterModal(node, node.querySelector("#mh-sync-card"));
            } else if (node.id === "mh-estudos-toast") {
              M.animate(node, { opacity: [0, 1], y: [14, 0], scale: [0.96, 1] }, { type: M.spring, stiffness: 460, damping: 28 });
            }
          });
        } else if (m.type === "attributes" && m.target instanceof Element) {
          var el = m.target;
          if (el.classList.contains("estudos-modal-backdrop") && !el.hidden) {
            enterModal(el, el.querySelector(".estudos-modal"));
          } else if (el.id === "mh-estudos-toast" && !el.hidden) {
            M.animate(el, { opacity: [0, 1], y: [14, 0], scale: [0.96, 1] }, { type: M.spring, stiffness: 460, damping: 28 });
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

  window.mhMotion = {
    available: canAnimate,
    stagger: stagger,
    enterModal: enterModal,
    enterBanner: enterBanner,
    pop: pop,
    countUp: countUp,
    fillBars: fillBars,
    celebrate: celebrate
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindGlobalInteractions);
  } else {
    bindGlobalInteractions();
  }
})();
