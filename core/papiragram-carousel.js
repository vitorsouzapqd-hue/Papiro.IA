(function (root) {
  "use strict";

  const core = (typeof require === "function" ? require("./papiragram-core.js") : root.Papiragram) || {};
  const uiKit = (typeof require === "function" ? require("./papiragram-ui-kit.js") : root.Papiragram?.uiKit) || {};

  const el = core.el || uiKit.element || ((tag, text, cls) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = String(text);
    if (cls) node.className = cls;
    return node;
  });
  const appendInlineBold = core.appendInlineBold || ((target, text) => {
    target.append(document.createTextNode(String(text ?? "")));
    return target;
  });

  const ARCHETYPE_LABELS = Object.freeze({
    versus: "COMPARATIVO DIRETO",
    exceptions: "EXCEÇÕES DE PROVA",
    trap_autopsy: "ANATOMIA DA PEGADINHA",
    process_flow: "FLUXO E PROCEDIMENTO",
    numbers_map: "MAPA DE PRAZOS",
    case_law: "JURISPRUDÊNCIA",
    mnemonic_deep: "MNEMÔNICO APLICADO"
  });

  function appendRichLines(target, text) {
    if (core.appendRichText) {
      return core.appendRichText(target, text, { listClass: "ig-car-bullets", paraClass: "ig-car-p" });
    }
    for (const raw of String(text || "").split(/\n+/)) {
      const line = raw.trim();
      if (!line) continue;
      const p = el("p", null, "ig-car-p");
      appendInlineBold(p, line);
      target.append(p);
    }
  }

  function renderMicroCheck(check, item, getCurrent, complete) {
    const block = el("div", null, "ig-car-micro");
    const prompt = el("p", null, "ig-car-p");
    appendInlineBold(prompt, check.question);
    const answers = el("div", null, "ig-car-micro-answers");
    const feedback = el("p", null, "ig-car-p");
    feedback.setAttribute("role", "status");
    const buttons = [["C", "Certo"], ["E", "Errado"]].map(([value, label]) => {
      const button = el("button", label, "pg-pill-btn");
      button.type = "button";
      button.addEventListener("click", () => {
        if (item.carouselMicroAnswer || getCurrent() !== item) return;
        item.carouselMicroAnswer = value;
        sync();
        if (!item.resolved) complete();
      });
      answers.append(button);
      return button;
    });
    function sync() {
      const answer = item.carouselMicroAnswer;
      if (!answer) return;
      buttons.forEach(button => { button.disabled = true; });
      feedback.replaceChildren();
      appendInlineBold(feedback, (answer === check.correct_option ? "**Acertou.** " : "**Quase.** ") + check.feedback_short);
    }
    sync();
    block.append(prompt, answers, feedback);
    return block;
  }

  function renderCarousel(cardEl, body, item, ctx) {
    const { ICONS, number, makePostFooter, onComplete, onAdvance, onReinforcementRead, getCurrent, hasPending } = ctx;
    body.classList.add("ig-post-body--media");
    const payload = item.card.content_payload || {};
    const rawSlides = Array.isArray(payload.slides) ? payload.slides : [];
    const hasExplicitCover = rawSlides.length > 0 && rawSlides[0].layout === "cover";
    const archetypeLabel = payload.archetype ? (ARCHETYPE_LABELS[payload.archetype] || payload.archetype.toUpperCase()) : "";

    const slides = hasExplicitCover
      ? rawSlides
      : [
          {
            layout: "cover",
            badge: archetypeLabel || (item.bonus ? "SEQUÊNCIA INVICTA" : "REFORÇO VISUAL · 10S"),
            heading: payload.title || payload.titulo || "Resumo visual",
            highlight: item.bonus
              ? "Você gabaritou as 5 primeiras sem tropeçar. Toma esse resumo expresso antes da segunda metade."
              : (payload.subtitle || "Errou a pegadinha? Deslize este resumo antes da questão de validação."),
            footer_hint: number(rawSlides.length + 1) + " telas · Deslize ou toque à direita →"
          },
          ...rawSlides
        ];

    const total = slides.length;
    const last = total - 1;
    const hasMicroCheck = Boolean(slides[last]?.micro_check);
    item.slide = item.slide ?? 0;

    const wrap = el("div", null, "ig-car-wrap");
    const stories = el("div", null, "ig-car-stories");
    stories.setAttribute("aria-hidden", "true");
    const segEls = slides.map((_, idx) => {
      const seg = el("span", null, "ig-car-seg" + (idx < item.slide ? " is-done" : idx === item.slide ? " is-active" : ""));
      stories.append(seg);
      return seg;
    });

    const counter = el("span", "1/" + number(total), "ig-car-counter");
    const track = el("div", null, "ig-car-track");

    slides.forEach((sl, idx) => {
      const layout = sl.layout || "standard";
      const panel = el("div", null, layout === "cover" ? "ig-car-item ig-car-item--cover" : "ig-car-item ig-car-item--" + layout);

      if (layout === "cover") {
        const bar = el("div", null, "ig-car-cover-bar");
        bar.setAttribute("aria-hidden", "true");
        const badgeText = sl.badge || archetypeLabel || "CARROSSEL DE ALTA DENSIDADE";
        panel.append(el("span", badgeText, "ig-car-cover-tag"), bar);
        const h2 = el("h2", null, "ig-car-cover-title");
        appendInlineBold(h2, sl.heading || sl.titulo || payload.title || payload.titulo || "");
        panel.append(h2);
        if (sl.highlight || payload.subtitle) {
          const p = el("p", null, "ig-car-cover-sub");
          appendInlineBold(p, sl.highlight || payload.subtitle);
          panel.append(p);
        }
        if (payload.legal_basis) panel.append(el("span", payload.legal_basis, "ig-car-legal"));
        panel.append(el("span", sl.footer_hint || (number(total) + " telas · Deslize ou toque à direita →"), "ig-car-cover-hint"));
      } else {
        const tagLabel = sl.badge || (layout === "summary" ? "Síntese de bolso" : layout === "example" ? "Aplicação de prova" : "Tela " + number(idx + 1) + " de " + number(total));
        panel.append(el("span", tagLabel, "ig-car-tag"));
        if (sl.heading || sl.titulo) {
          const h3 = el("h3", null, "ig-car-title");
          appendInlineBold(h3, sl.heading || sl.titulo);
          panel.append(h3);
        }
        if (sl.body || sl.corpo) {
          const textBox = el("div", null, "ig-car-text");
          appendRichLines(textBox, sl.body || sl.corpo);
          panel.append(textBox);
        }
        if (Array.isArray(sl.bullets) && sl.bullets.length) {
          const ul = el("ul", null, "ig-car-bullets");
          sl.bullets.forEach(b => {
            const li = el("li");
            appendInlineBold(li, b);
            ul.append(li);
          });
          panel.append(ul);
        }
        if (layout === "comparison" && (sl.left || sl.right)) {
          const vs = el("div", null, "ig-car-vs");
          [sl.left, sl.right].filter(Boolean).forEach((side, sIdx) => {
            const col = el("div", null, "ig-car-vs-col " + (sIdx === 0 ? "is-left" : "is-right"));
            if (side.title) col.append(el("strong", side.title, "ig-car-vs-title"));
            const listEl = el("ul", null, "ig-car-vs-list");
            (side.items || []).forEach(it => {
              const li = el("li");
              appendInlineBold(li, it);
              listEl.append(li);
            });
            col.append(listEl);
            vs.append(col);
          });
          panel.append(vs);
        }
        if (layout === "example" && (sl.statement || sl.verdict || sl.reason)) {
          const exBox = el("div", null, "ig-car-example");
          if (sl.statement) {
            const stEl = el("p", null, "ig-car-statement");
            appendInlineBold(stEl, sl.statement);
            exBox.append(stEl);
          }
          if (sl.verdict) {
            const isOk = /^(certo|correto|verdadeiro)$/i.test(sl.verdict.trim());
            exBox.append(el("span", sl.verdict.toUpperCase(), "ig-car-verdict " + (isOk ? "is-ok" : "is-err")));
          }
          if (sl.reason) {
            const rEl = el("p", null, "ig-car-reason");
            appendInlineBold(rEl, sl.reason);
            exBox.append(rEl);
          }
          panel.append(exBox);
        }
        if (sl.callout?.text) {
          const isTrap = sl.callout.type === "trap";
          const callEl = el("div", null, "ig-car-callout " + (isTrap ? "is-trap" : "is-law"));
          appendInlineBold(callEl, sl.callout.text);
          panel.append(callEl);
        }
        if (sl.micro_check) panel.append(renderMicroCheck(sl.micro_check, item, getCurrent, onComplete));
        if (layout === "summary" && sl.cta_label && !hasMicroCheck) {
          const ctaBtn = el("button", sl.cta_label, "ig-demo-btn ig-car-summary-cta");
          ctaBtn.type = "button";
          ctaBtn.addEventListener("click", event => {
            event.stopPropagation();
            if (!item.resolved && getCurrent() === item) onComplete();
            else if (hasPending()) onAdvance();
          });
          panel.append(ctaBtn);
        }
      }
      track.append(panel);
    });

    const prevBtn = el("button", null, "pg-car-nav-btn pg-car-nav-btn--prev");
    prevBtn.type = "button";
    prevBtn.setAttribute("aria-label", "Slide anterior");
    prevBtn.append(ICONS.chevronLeft());

    const nextBtn = el("button", null, "pg-car-nav-btn pg-car-nav-btn--next");
    nextBtn.type = "button";
    nextBtn.setAttribute("aria-label", "Próximo slide");
    nextBtn.append(ICONS.chevronRight());

    const dotsRow = el("div", null, "ig-car-dots");
    const dotEls = slides.map((_, idx) => {
      const dot = el("span", null, "ig-car-dot" + (idx === item.slide ? " is-active" : ""));
      dotsRow.append(dot);
      return dot;
    });

    let trackWidth = 0;
    function moveSlide(delta) {
      const target = Math.max(0, Math.min(last, (item.slide ?? 0) + delta));
      track.scrollTo({ left: target * (trackWidth || track.clientWidth), behavior: "smooth" });
      updateSlide(target);
    }

    function updateSlide(at) {
      const prev = item.slide ?? 0;
      item.slide = at;
      counter.textContent = number(at + 1) + "/" + number(total);
      segEls.forEach((seg, idx) => {
        seg.classList.toggle("is-done", idx < at);
        seg.classList.toggle("is-active", idx === at);
      });
      dotEls.forEach((dot, idx) => dot.classList.toggle("is-active", idx === at));
      prevBtn.disabled = at === 0;
      nextBtn.disabled = at === last;
      if (at >= 2 && at !== prev && getCurrent() === item && !item.analyticsCarouselSeen) {
        item.analyticsCarouselSeen = true;
        root.Papiragram?.analytics?.recordCarousel(item.card.concept_key);
      }
      if (at === last && at !== prev && getCurrent() === item) {
        ctx.onLastSlide?.();
        if (!hasMicroCheck && !item.resolved) onComplete();
      }
    }

    let tapStart = null;
    track.addEventListener("pointerdown", event => {
      if (event.button && event.button !== 0) return;
      tapStart = { x: event.clientX, y: event.clientY, time: performance.now() };
    });
    track.addEventListener("pointermove", event => {
      if (!tapStart) return;
      const dx = Math.abs(event.clientX - tapStart.x);
      const dy = Math.abs(event.clientY - tapStart.y);
      if (dx > 8 && dx > dy) {
        root.Papiragram = Object.assign(root.Papiragram || {}, { __carouselAxisLockUntil: Date.now() + 420 });
      }
    }, { passive: true });
    track.addEventListener("click", event => {
      if (event.target.closest("button, a, input, select, textarea")) return;
      if (tapStart && (Math.abs(event.clientX - tapStart.x) > 10 || Math.abs(event.clientY - tapStart.y) > 10 || performance.now() - tapStart.time > 360)) {
        tapStart = null;
        return;
      }
      tapStart = null;
      const rect = track.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = (event.clientX - rect.left) / rect.width;
      if (ratio <= 0.25) moveSlide(-1);
      else moveSlide(1);
    });

    prevBtn.addEventListener("click", () => moveSlide(-1));
    nextBtn.addEventListener("click", () => moveSlide(1));
    let scrollFrame = null;
    track.addEventListener("scroll", () => {
      if (scrollFrame !== null) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = null;
        const width = trackWidth || track.clientWidth;
        if (!width) return;
        const pos = Math.min(last, Math.max(0, Math.round(track.scrollLeft / width)));
        if (pos !== item.slide) updateSlide(pos);
        if (pos >= 2 && item.reinforces && !item.validationScheduled && getCurrent() === item) onReinforcementRead?.();
      });
    }, { passive: true });

    wrap.append(stories, counter, prevBtn, nextBtn, track, dotsRow);
    body.append(wrap);

    item.moveSlide = moveSlide;

    const footer = makePostFooter(item, null, null);
    cardEl.append(footer.foot);
    item.syncUI = () => footer.syncFooter();
    updateSlide(item.slide);
    requestAnimationFrame(() => {
      if (!track.isConnected) return;
      trackWidth = track.clientWidth;
      if (item.slide > 0) track.scrollLeft = item.slide * trackWidth;
      track.addEventListener("pointerdown", () => { trackWidth = track.clientWidth; }, { passive: true });
    });
    return footer.likeBtn;
  }

  const carouselApi = Object.freeze({ ARCHETYPE_LABELS, renderCarousel });

  if (typeof module === "object" && module.exports) {
    module.exports = carouselApi;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, { carousel: carouselApi });
  }
})(typeof window !== "undefined" ? window : globalThis);
