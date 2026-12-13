(function () {
  "use strict";

  const { element, dialog } = window.mhPapiragramUi;
  const { BRAND_NAME } = window.Papiragram.brand;
  const proName = BRAND_NAME + " Pro";
  const checkout = window.mhPapiragramCheckout;

  const SLIDE_ICONS = {
    memory: [["path", { d: "m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z" }]],
    shield: [["path", { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" }], ["path", { d: "m9 12 2 2 4-4" }]],
    sliders: [["line", { x1: 4, y1: 21, x2: 4, y2: 14 }], ["line", { x1: 4, y1: 10, x2: 4, y2: 3 }], ["line", { x1: 12, y1: 21, x2: 12, y2: 12 }], ["line", { x1: 12, y1: 8, x2: 12, y2: 3 }], ["line", { x1: 20, y1: 21, x2: 20, y2: 16 }], ["line", { x1: 20, y1: 12, x2: 20, y2: 3 }], ["line", { x1: 2, y1: 14, x2: 6, y2: 14 }], ["line", { x1: 10, y1: 8, x2: 14, y2: 8 }], ["line", { x1: 18, y1: 16, x2: 22, y2: 16 }]],
    chart: [["path", { d: "M3 3v18h18" }], ["path", { d: "M18 17V9" }], ["path", { d: "M13 17V5" }], ["path", { d: "M8 17v-3" }]],
    trophy: [["path", { d: "M6 9H4.5a2.5 2.5 0 0 1 0-5H6" }], ["path", { d: "M18 9h1.5a2.5 2.5 0 0 0 0-5H18" }], ["path", { d: "M4 22h16" }], ["path", { d: "M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" }], ["path", { d: "M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" }], ["path", { d: "M18 2H6v7a6 6 0 0 0 12 0V2Z" }]],
    flame: [["path", { d: "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" }]]
  };

  const slides = [
    ["memory", "Revisões rápidas", "Revise aquele assunto que deu branco.",
      "Use a fila ou a pausa do almoço para rever um ponto da matéria."],
    ["shield", "Revisão de erros", "Errou uma questão? Volte nela depois.",
      "Veja o comentário e pratique de novo no Caderno de Erros."],
    ["sliders", "Filtros do feed", "Revise a matéria que acabou de ver na aula.",
      "Filtre por banca, matéria ou assunto."],
    ["chart", "Estatísticas", "Veja os assuntos em que você mais erra.",
      "Abra o Progresso pra escolher o que revisar."],
    ["trophy", "Cards salvos", "Guarde a questão que você quer rever.",
      "Salve quantos cards quiser e abra sua lista quando for revisar."],
    ["flame", "Feed sem limite diário", "Questões e revisões liberadas todos os dias.",
      "Faça quantas questões quiser na fila, no almoço ou antes de dormir."]
  ];

  const context = {
    PRO_REQUIRED: ["Chega de queimar tempo morto no Instagram.",
      "Com o Pro, você pode filtrar por banca, matéria ou assunto e revisar seus erros e salvos.", "Ver planos"],
    ANALYTICS_PRO_REQUIRED: ["Descubra onde você está perdendo pontos.",
      "Veja seus acertos por assunto e os dias em que você estudou.", "Ver minhas estatísticas completas"]
  };
  let active;
  let waitingForPayment = false;

  function svgIcon(paths, size = 16) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    for (const [tag, attrs] of paths) {
      const node = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
      svg.append(node);
    }
    return svg;
  }

  function closeButton(closeBtn) {
    closeBtn.className = "pg-paywall-close";
    closeBtn.setAttribute("aria-label", "Fechar");
    closeBtn.replaceChildren(svgIcon([["path", { d: "M18 6 6 18" }], ["path", { d: "m6 6 12 12" }]]));
    return closeBtn;
  }

  function calibration(data) {
    if (!data) {
      return {
        kicker: "Teste inicial concluído",
        headline: "Vai abrir o Reels na próxima pausa?",
        description: "No intervalo, abra o feed pra fazer umas questões rápidas.",
        metrics: null
      };
    }
    if (data.reinforced > 0) {
      const percent = Math.round(100 * data.recovered / data.reinforced).toLocaleString("pt-BR");
      return {
        kicker: "Teste inicial concluído",
        headline: "Veja como você foi no teste.",
        description: "Acertou " + data.correct + " de " + data.total + " e recuperou " + percent + "% dos erros após o reforço visual.",
        metrics: [
          [data.correct + "/" + data.total, "Acertos no lote"],
          [percent + "%", "Recuperação imediata"]
        ]
      };
    }
    return {
      kicker: "Teste inicial concluído",
      headline: "Veja seus acertos no teste.",
      description: "Você pode continuar praticando os assuntos do seu edital no feed.",
      metrics: [[data.correct + "/" + data.total, "Acertos no teste"]]
    };
  }

  function openDialog(className, title) {
    if (active?.open) active.close();
    const modal = dialog(className, title);
    closeButton(modal.close);
    active = modal.root;
    return modal;
  }

  function plans() {
    const footer = element("footer", null, "pg-paywall-footer");
    const status = element("p", null, "pg-paywall-status");
    status.setAttribute("role", "status");
    const fieldset = element("fieldset", null, "pg-paywall-plans");
    const legend = element("legend", "Escolha seu plano");
    legend.className = "pg-setup-sr";
    fieldset.append(legend);
    const offers = [
      {
        id: "annual",
        name: "Anual",
        badge: "2 meses grátis",
        price: "R$ 199,90",
        unit: "/ano",
        detail: "Equivale a R$ 16,66/mês"
      },
      {
        id: "monthly",
        name: "Mensal",
        badge: null,
        price: "R$ 19,90",
        unit: "/mês",
        detail: "Cancele quando quiser."
      }
    ];
    let selected = offers[0];
    const submit = element("button", "Assinar " + proName, "pg-paywall-cta");
    submit.type = "button";
    submit.addEventListener("click", async () => {
      submit.disabled = true;
      status.textContent = "";
      try {
        if (!window.PAPIRAGRAM_LOCAL_ONBOARDING) {
          const session = await window.mhSync?.getAccessSession?.().catch(() => null);
          if (!session?.userId) {
            status.textContent = "Entre na sua conta para continuar.";
            submit.disabled = false;
            window.mhSync?.openPanel?.();
            return;
          }
        }
        const res = await checkout.start(selected.id);
        if (res?.simulated) simulateLocalActivation();
      } catch (error) {
        status.textContent = error.message;
        submit.disabled = false;
      }
    });
    for (const offer of offers) {
      const label = element("label", null, "pg-paywall-plan");
      const input = element("input");
      input.type = "radio";
      input.name = "papiragram-plan";
      input.value = offer.id;
      input.checked = offer === selected;
      input.addEventListener("change", () => { selected = offer; });
      label.append(input);
      if (offer.badge) label.append(element("span", offer.badge, "pg-paywall-plan__badge"));

      const head = element("div", null, "pg-paywall-plan__head");
      const check = element("span", null, "pg-paywall-plan__check");
      check.append(svgIcon([["path", { d: "M20 6 9 17l-5-5" }]], 11));
      head.append(element("span", offer.name, "pg-paywall-plan__name"), check);

      const priceRow = element("div", null, "pg-paywall-plan__price");
      priceRow.append(element("strong", offer.price), element("span", offer.unit));

      label.append(head, priceRow, element("small", offer.detail));
      fieldset.append(label);
    }
    footer.append(
      fieldset,
      submit,
      element("small", "Pix ou Cartão · Liberação imediata · 7 dias de garantia incondicional", "pg-paywall-guarantee"),
      status
    );
    return footer;
  }

  function full(data) {
    const info = calibration(data);
    const { root, close } = openDialog("pg-paywall", proName);
    const header = element("header", null, "pg-paywall-heading");
    const brand = element("div", null, "pg-paywall-brand");
    brand.append(element("span", BRAND_NAME, "ig-brand__word ig-wordmark-font"), element("span", "PRO", "pg-paywall-pro-tag"));
    header.append(brand, close);

    const body = element("div", null, "pg-paywall-body");
    const hero = element("section", null, "pg-paywall-hero");
    const heroTop = element("div", null, "pg-paywall-hero-top");
    const heroIcon = element("div", null, "pg-paywall-hero-icon");
    const heroIconIn = element("div", null, "pg-paywall-hero-icon-in");
    heroIconIn.append(svgIcon(SLIDE_ICONS.trophy, 18));
    heroIcon.append(heroIconIn);
    heroTop.append(heroIcon, element("span", info.kicker, "pg-paywall-kicker"));

    hero.append(heroTop, element("h1", info.headline), element("p", info.description));
    if (info.metrics) {
      const metrics = element("div", null, "pg-paywall-metrics");
      for (const [value, label] of info.metrics) {
        const box = element("div", null, "pg-paywall-metric");
        box.append(element("strong", value), element("span", label));
        metrics.append(box);
      }
      hero.append(metrics);
    }
    body.append(hero);

    const carousel = element("section", null, "pg-paywall-carousel");
    const track = element("div", null, "pg-paywall-track");
    track.setAttribute("aria-label", "Benefícios do " + proName);
    track.tabIndex = 0;
    for (const [iconKey, feature, title, copy] of slides) {
      const article = element("article", null, "pg-paywall-slide");
      const badge = element("div", null, "pg-paywall-slide-badge");
      badge.append(svgIcon(SLIDE_ICONS[iconKey], 22));
      const textWrap = element("div", null, "pg-paywall-slide-copy");
      textWrap.append(element("span", feature, "pg-paywall-kicker"), element("h2", title), element("p", copy));
      article.append(badge, textWrap);
      track.append(article);
    }

    const nav = element("div", null, "pg-paywall-slide-nav");
    const prevBtn = element("button", null, "pg-paywall-arrow");
    prevBtn.type = "button";
    prevBtn.setAttribute("aria-label", "Benefício anterior");
    prevBtn.append(svgIcon([["path", { d: "m15 18-6-6 6-6" }]]));

    const nextBtn = element("button", null, "pg-paywall-arrow");
    nextBtn.type = "button";
    nextBtn.setAttribute("aria-label", "Próximo benefício");
    nextBtn.append(svgIcon([["path", { d: "m9 18 6-6-6-6" }]]));

    const dotsBox = element("div", null, "pg-paywall-dots");
    const dots = slides.map((_, idx) => {
      const dot = element("span", null, "pg-paywall-dot" + (idx === 0 ? " is-active" : ""));
      dotsBox.append(dot);
      return dot;
    });

    let slideIndex = 0;
    let pauseUntil = 0;
    const pause = () => { pauseUntil = Date.now() + 10000; };
    function syncDots() {
      dots.forEach((dot, idx) => dot.classList.toggle("is-active", idx === slideIndex));
    }
    function move(delta) {
      slideIndex = (slideIndex + delta + slides.length) % slides.length;
      track.scrollTo({ left: slideIndex * track.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      syncDots();
    }
    track.addEventListener("scroll", () => {
      if (!track.clientWidth) return;
      slideIndex = Math.round(track.scrollLeft / track.clientWidth);
      syncDots();
    }, { passive: true });
    for (const event of ["pointerdown", "touchstart", "focusin"]) track.addEventListener(event, pause, { passive: true });
    const auto = setInterval(() => {
      if (!document.hidden && Date.now() >= pauseUntil &&
        !track.matches(":focus-within") && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) move(1);
    }, 4000);
    root.addEventListener("close", () => clearInterval(auto), { once: true });

    prevBtn.addEventListener("click", () => { pause(); move(-1); });
    nextBtn.addEventListener("click", () => { pause(); move(1); });
    nav.append(prevBtn, dotsBox, nextBtn);
    carousel.append(track, nav);
    body.append(carousel);

    root.append(header, body, plans());
    root.showModal();
  }

  function secondary(code, data) {
    const [title, copy, cta] = context[code];
    const { root, close } = openDialog("pg-paywall pg-paywall-sheet", title);
    const header = element("header", null, "pg-paywall-heading");
    const brand = element("div", null, "pg-paywall-brand");
    brand.append(element("span", BRAND_NAME, "ig-brand__word ig-wordmark-font"), element("span", "PRO", "pg-paywall-pro-tag"));
    header.append(brand, close);

    const body = element("div", null, "pg-paywall-body");
    const card = element("div", null, "pg-paywall-sheet-card");
    const ring = element("div", null, "pg-paywall-sheet-ring");
    const inner = element("div", null, "pg-paywall-sheet-ring-in");
    inner.append(svgIcon([["rect", { x: 3, y: 11, width: 18, height: 11, rx: 2 }], ["path", { d: "M7 11V7a5 5 0 0 1 10 0v4" }]], 22));
    ring.append(inner);

    const ctaBtn = element("button", cta, "pg-paywall-cta");
    ctaBtn.type = "button";
    ctaBtn.addEventListener("click", () => full(data));

    card.append(ring, element("h1", title), element("p", copy), ctaBtn);
    body.append(card);
    root.append(header, body);
    root.showModal();
  }

  function showWelcomePro(profile, onContinue) {
    const { root, close } = openDialog("pg-paywall pg-paywall-sheet", proName + " ativo");
    const header = element("header", null, "pg-paywall-heading");
    const brand = element("div", null, "pg-paywall-brand");
    brand.append(element("span", BRAND_NAME, "ig-brand__word ig-wordmark-font"), element("span", "PRO", "pg-paywall-pro-tag"));
    header.append(brand, close);

    const body = element("div", null, "pg-paywall-body");
    const card = element("div", null, "pg-paywall-sheet-card");

    const ring = element("div", null, "pg-paywall-sheet-ring");
    const inner = element("div", null, "pg-paywall-sheet-ring-in");
    inner.append(svgIcon(SLIDE_ICONS.trophy, 24));
    ring.append(inner);

    const perks = element("div", null, "pg-welcome-perks");
    const pUnlimited = element("div", null, "pg-welcome-perk pg-welcome-perk--lives");
    pUnlimited.append(
      svgIcon([["path", { d: "M13 2 3 14h9l-1 8 10-12h-9l1-8z" }]], 16),
      element("span", "Questões ∞")
    );
    const pExplore = element("div", null, "pg-welcome-perk");
    pExplore.append(
      svgIcon([["rect", { x: 3, y: 11, width: 18, height: 11, rx: 2 }], ["path", { d: "M7 11V7a5 5 0 0 1 9.9-1" }]], 16),
      element("span", "Feed Personalizado livre")
    );
    perks.append(pUnlimited, pExplore);

    const finish = () => {
      try { localStorage.setItem("mh-estudos-pro-tip-pending", "1"); } catch (e) {}
      root.close();
      if (onContinue) onContinue();
      document.dispatchEvent(new CustomEvent("papiragram:pro-activated", { detail: profile }));
    };

    const ctaBtn = element("button", "Ir para o meu treino", "pg-paywall-cta");
    ctaBtn.type = "button";
    ctaBtn.addEventListener("click", finish);

    card.append(
      ring,
      element("span", proName + " ativo", "pg-paywall-kicker"),
      element("h1", "Acesso liberado. Bom papiro."),
      element("p", "Suas revisões diárias e todos os filtros do edital já estão destravados."),
      perks,
      ctaBtn
    );
    body.append(card);
    root.append(header, body);
    root.showModal();
  }

  function openWaitingModal() {
    waitingForPayment = true;
    const { root, close } = openDialog("pg-paywall pg-paywall-sheet", "Ativação do " + proName);
    const header = element("header", null, "pg-paywall-heading");
    const brand = element("div", null, "pg-paywall-brand");
    brand.append(element("span", BRAND_NAME, "ig-brand__word ig-wordmark-font"), element("span", "PRO", "pg-paywall-pro-tag"));
    header.append(brand, close);

    const body = element("div", null, "pg-paywall-body");
    const card = element("div", null, "pg-paywall-sheet-card");
    const spinner = element("div", null, "pg-welcome-spinner");
    spinner.setAttribute("aria-hidden", "true");
    const msg = element("p", "Assim que o pagamento for confirmado, o Pro aparece aqui.");
    const manualBtn = element("button", "Já paguei, atualizar acesso", "ig-demo-btn");
    manualBtn.type = "button";

    let pollTimer = null;
    let attempts = 0;
    async function verifyNow() {
      if (!root.open) return;
      try {
        const latest = await api.getProfile();
        if (latest?.is_pro) {
          clearInterval(pollTimer);
          waitingForPayment = false;
          window.Papiragram?.state?.setProfile?.(latest);
          showWelcomePro(latest);
          return true;
        }
      } catch (_) {}
      return false;
    }

    manualBtn.addEventListener("click", async () => {
      manualBtn.disabled = true;
      manualBtn.textContent = "Verificando…";
      const ok = await verifyNow();
      if (!ok && root.open) {
        manualBtn.disabled = false;
        manualBtn.textContent = "Já paguei, atualizar acesso";
        msg.textContent = "Pagamento ainda processando. Tentando novamente em instantes…";
      }
    });

    if (!window.PAPIRAGRAM_LOCAL_ONBOARDING) {
      pollTimer = setInterval(async () => {
        attempts += 1;
        if (attempts > 15 || !root.open) {
          clearInterval(pollTimer);
          return;
        }
        await verifyNow();
      }, 2000);
    }

    root.addEventListener("close", () => {
      waitingForPayment = false;
      clearInterval(pollTimer);
    }, { once: true });

    card.append(spinner, element("h1", "Confirmando seu acesso"), msg, manualBtn);
    body.append(card);
    root.append(header, body);
    root.showModal();
    return root;
  }

  function simulateLocalActivation() {
    const root = openWaitingModal();
    const timer = setTimeout(() => {
      if (!root.open) return;
      waitingForPayment = false;
      const profile = window.mhPapiragramOnboardingTest?.activatePro?.();
      showWelcomePro(profile);
    }, 1200);
    root.addEventListener("close", () => {
      waitingForPayment = false;
      clearTimeout(timer);
    }, { once: true });
  }

  document.addEventListener("papiragram:access-blocked", event => {
    if (waitingForPayment) return;
    const { code, calibration: data } = event.detail;
    if (code === "TRIAL_LIMIT_REACHED") full(data);
    else if (Object.hasOwn(context, code)) secondary(code, data);
  });

  if (new URLSearchParams(window.location.search).get("checkout") === "return") {
    const root = openWaitingModal();
    const stop = checkout.watchActivation(profile => {
      waitingForPayment = false;
      const clean = new URL(window.location.href);
      clean.searchParams.delete("checkout");
      window.history.replaceState(null, "", clean.href);
      showWelcomePro(profile);
    });
    root.addEventListener("close", () => { waitingForPayment = false; stop(); }, { once: true });
  }
})();
