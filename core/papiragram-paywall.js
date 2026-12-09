(function () {
  "use strict";

  const { element, button, dialog } = window.mhPapiragramUi;
  const checkout = window.mhPapiragramCheckout;
  const slides = [
    ["Para Você", "Estude o que você está prestes a esquecer.",
      "Abra o app na fila ou no intervalo. O algoritmo entrega a questão certa para revisar hoje."],
    ["Protocolo Sanduíche", "Errou a pegadinha? Ela não te derruba duas vezes.",
      "Veja um reforço visual e teste o que fixou com uma nova questão do mesmo assunto."],
    ["Explorar", "Controle total para a matéria que você viu hoje.",
      "Filtre por disciplina, tópico ou estilo de cobrança. Acesse seus Salvos, Caderno de Erros e Revisão Leve."],
    ["Hub de Estatísticas", "Pare de achar que está evoluindo. Veja os dados.",
      "Acompanhe a constância, o Termômetro do Edital e o ponto que mais tira pontos da sua nota."],
    ["Ligas Mensais com Ranking", "Constância vira jogo com as Ligas Mensais.",
      "Suba no ranking com seu ritmo diário e mostre as molduras e os títulos do seu perfil."],
    ["Vidas infinitas + Cofre", "Vidas infinitas para errar no treino e acertar na prova.",
      "Estude sem interrupções, abra o Cofre no terceiro lote do dia e use as moedas para proteger a ofensiva."]
  ];
  const context = {
    PRO_REQUIRED: ["Escolha exatamente o que revisar hoje.",
      "O filtro por disciplina, Caderno de Erros, Salvos e Modo Revisão Leve faz parte do Papiragram Pro.", "Desbloquear Modo Explorar"],
    ANALYTICS_PRO_REQUIRED: ["Descubra onde você está perdendo pontos.",
      "Libere o Termômetro do Edital, o Heatmap de constância e o Radar por Disciplina para direcionar seu estudo com dados reais.", "Ver minhas estatísticas completas"],
    OUT_OF_LIVES: ["Suas 5 vidas do teste acabaram.",
      "No plano Pro você tem vidas infinitas para errar, ativar o Protocolo Sanduíche e corrigir suas lacunas sem interrupção.", "Continuar com vidas infinitas"]
  };
  let active;
  let waitingForPayment = false;

  function calibration(data) {
    if (!data) return ["Seu lote inicial está fechado.", "Libere o Para Você completo e continue a revisar seu edital."];
    if (data.reinforced > 0) {
      const percent = Math.round(100 * data.recovered / data.reinforced).toLocaleString("pt-BR");
      return ["Seu perfil de memória foi calibrado.",
        "Você acertou " + data.correct + "/" + data.total + " e recuperou " + percent + "% dos erros após o reforço visual."];
    }
    return ["Base forte. Agora é hora de subir o nível.",
      "Você fechou o lote inicial com " + data.correct + "/" + data.total + ". Libere o algoritmo completo para focar nos pontos cegos do edital."];
  }

  function openDialog(className, title) {
    if (active?.open) active.close();
    const modal = dialog(className, title);
    active = modal.root;
    return modal;
  }

  function plans() {
    const footer = element("footer", null, "pg-paywall-footer");
    const status = element("p");
    status.setAttribute("role", "status");
    const fieldset = element("fieldset", null, "pg-paywall-plans");
    fieldset.append(element("legend", "Escolha seu plano"));
    const offers = [
      ["annual", "Anual · 12x de R$ 19,90", "Ou R$ 197,00 à vista. Economize 43% no parcelado.", "Liberar acesso anual por R$ 19,90/mês"],
      ["monthly", "Mensal · R$ 34,90/mês", "Renovação mensal. Cancele quando quiser.", "Liberar acesso mensal por R$ 34,90"]
    ];
    let selected = offers[0];
    const submit = button(selected[3], async () => {
      submit.disabled = true;
      try { await checkout.start(selected[0]); }
      catch (error) { status.textContent = error.message; submit.disabled = false; }
    }, true);
    for (const offer of offers) {
      const label = element("label", null, "pg-paywall-plan");
      const input = element("input");
      input.type = "radio";
      input.name = "papiragram-plan";
      input.value = offer[0];
      input.checked = offer === selected;
      input.addEventListener("change", () => { selected = offer; submit.textContent = offer[3]; });
      const copy = element("span");
      copy.append(element("strong", offer[1]), element("small", offer[2]));
      label.append(input, copy);
      fieldset.append(label);
    }
    footer.append(fieldset, submit, element("small", "Pix ou Cartão · Acesso imediato · 7 dias de garantia incondicional"), status);
    return footer;
  }

  function full(data) {
    const [headline, description] = calibration(data);
    const { root, close } = openDialog("pg-paywall", "Papiragram Pro");
    const header = element("header", null, "pg-paywall-heading");
    header.append(element("strong", "Papiragram Pro"), close);
    const body = element("div", null, "pg-paywall-body");
    body.append(element("h1", headline), element("p", description));
    const track = element("div", null, "pg-paywall-track");
    track.setAttribute("aria-label", "Benefícios do Papiragram Pro");
    track.tabIndex = 0;
    for (const [feature, title, copy] of slides) {
      const article = element("article", null, "pg-paywall-slide");
      article.append(element("p", feature, "pg-official-meta"), element("h2", title), element("p", copy));
      track.append(article);
    }
    const nav = element("div", null, "pg-paywall-slide-nav");
    const counter = element("span", "1 de 6");
    let slideIndex = 0;
    let pauseUntil = 0;
    const pause = () => { pauseUntil = Date.now() + 10000; };
    function move(delta) {
      slideIndex = (slideIndex + delta + slides.length) % slides.length;
      track.scrollTo({ left: slideIndex * track.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      counter.textContent = (slideIndex + 1) + " de " + slides.length;
    }
    track.addEventListener("scroll", () => {
      if (!track.clientWidth) return;
      slideIndex = Math.round(track.scrollLeft / track.clientWidth);
      counter.textContent = (slideIndex + 1) + " de " + slides.length;
    }, { passive: true });
    for (const event of ["pointerdown", "touchstart", "focusin"]) track.addEventListener(event, pause, { passive: true });
    const auto = setInterval(() => {
      if (!document.hidden && Date.now() >= pauseUntil &&
        !track.matches(":focus-within") && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) move(1);
    }, 4000);
    root.addEventListener("close", () => clearInterval(auto), { once: true });
    nav.append(button("Anterior", () => { pause(); move(-1); }), counter, button("Próximo", () => { pause(); move(1); }));
    body.append(track, nav);
    root.append(header, body, plans());
    root.showModal();
  }

  function secondary(code, data) {
    const [title, copy, cta] = context[code];
    const { root, close } = openDialog("pg-paywall pg-paywall-sheet", title);
    const header = element("header", null, "pg-paywall-heading");
    header.append(element("strong", "Papiragram Pro"), close);
    const body = element("div", null, "pg-paywall-body");
    body.append(element("h1", title), element("p", copy), button(cta, () => full(data), true));
    root.append(header, body);
    root.showModal();
  }

  document.addEventListener("papiragram:access-blocked", event => {
    if (waitingForPayment) return;
    const { code, calibration: data } = event.detail;
    if (code === "TRIAL_LIMIT_REACHED") full(data);
    else if (Object.hasOwn(context, code)) secondary(code, data);
  });

  if (new URLSearchParams(window.location.search).get("checkout") === "return") {
    waitingForPayment = true;
    const { root, close } = openDialog("pg-paywall pg-paywall-sheet", "Ativação do Papiragram Pro");
    const body = element("div", null, "pg-paywall-body");
    body.append(element("h1", "Confirmando seu acesso"), element("p", "Assim que o pagamento for confirmado, o Pro aparece aqui."), close);
    root.append(body);
    root.showModal();
    const stop = checkout.watchActivation(profile => {
      root.close();
      const clean = new URL(window.location.href);
      clean.searchParams.delete("checkout");
      window.history.replaceState(null, "", clean.href);
      document.dispatchEvent(new CustomEvent("papiragram:pro-activated", { detail: profile }));
    });
    root.addEventListener("close", () => { waitingForPayment = false; stop(); }, { once: true });
  }
})();
