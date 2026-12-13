(function () {
  "use strict";

  const { element, button, dialog } = window.mhPapiragramUi;
  const { BRAND_NAME, BRAND_SLOGAN } = window.Papiragram.brand;
  const pg = window.Papiragram;
  const benefits = [
    ["infinity", "Feed sem trava no card 15", "Resolva quantas questões quiser ao longo do dia."],
    ["sliders-horizontal", "Filtro livre por banca e matéria", "Escolha a banca, a matéria, o assunto e o nível."],
    ["rotate-ccw", "Caderno de Erros", "Pratique numa fila só com as questões que você errou."],
    ["bookmark", "Salvos ilimitados", "Salve quantos cards quiser e revise os favoritos."]
  ];
  const context = {
    daily_limit: ["15 cards feitos. Vai voltar pro Reels agora?",
      "Você já sabe o que acontece se fechar aqui e abrir o Instagram. Libere o Pro e transforme o resto dos seus tempos mortos em questão resolvida."],
    filter: ["Chega de queimar tempo morto no Instagram.",
      "Destrave o Papiragram Pro e use cada 5 minutos livres do seu dia para revisar exatamente o que cai na sua prova."],
    virada_de_chave: ["Chega de queimar tempo morto no Instagram.",
      "Use 5 minutos livres para refazer as questões que já fizeram você perder ponto."],
    caderno_cirurgico: ["Chega de queimar tempo morto no Instagram.",
      "Salve as questões e os resumos que quer rever. Com o Pro, você pode abrir uma fila só com seus salvos."],
    simulado: ["Monte sua prova com o Papiragram Pro.",
      "Escolha as matérias, a banca e o tempo de prova. Depois, confira sua nota e revise o gabarito."],
    shared_mock_exam_result: ["Sua nota e comparação estão prontas.",
      "Assine o Papiragram Pro para desbloquear sua nota, comparar seu desempenho com quem enviou e ver o gabarito comentado."],
    shared_mock_exam: ["Compartilhe simulados por link.",
      "Com o Papiragram Pro, você cria links de 5 ou 10 questões para desafiar amigos e comparar notas."],
    settings: ["Assine o Papiragram Pro", "Estude sem limite diário e escolha exatamente o que quer revisar."]
  };
  let active;

  function uiKit() {
    return window.Papiragram?.uiKit || {};
  }

  function ctaButton(label, onClick, className = "") {
    const kit = uiKit();
    if (typeof kit.actionButton === "function") {
      return kit.actionButton({ label, variant: "primary", brand: true, className, onClick });
    }
    const btn = button(label, onClick, true);
    btn.className = ["pg-btn pg-btn--primary pg-btn--block pg-btn--brand", className].filter(Boolean).join(" ");
    return btn;
  }

  function sheet(title) {
    const { root, close } = dialog("pg-sheet pg-paywall pg-paywall-sheet", title);
    const kit = uiKit();
    if (typeof kit.bottomSheet === "function") {
      const modal = kit.bottomSheet({
        mode: "dialog",
        dialogEl: root,
        closeButton: close,
        className: "pg-paywall pg-paywall-sheet",
        bodyClassName: "pg-paywall-body",
        title: BRAND_NAME,
        subtitle: BRAND_SLOGAN,
        closeLabel: "Fechar"
      });
      modal.titleEl?.classList?.add("ig-wordmark-font");
      active = modal.root;
      return modal;
    }
    const opener = document.activeElement;
    close.className = "pg-circle-btn";
    close.textContent = "×";
    close.setAttribute("aria-label", "Fechar");
    const identity = element("div");
    identity.append(element("strong", BRAND_NAME, "ig-wordmark-font"), element("small", BRAND_SLOGAN));
    const head = element("header", null, "pg-paywall-heading");
    head.append(identity, close);
    const body = element("div", null, "pg-sheet-body pg-paywall-body");
    const footer = element("footer", null, "pg-sheet-footer");
    root.append(head, body, footer);
    root.addEventListener("click", event => { if (event.target === root) root.close(); });
    root.addEventListener("close", () => opener?.focus?.({ preventScroll: true }), { once: true });
    active = root;
    return { root, body, footer, open: () => root.showModal(), close: () => root.close() };
  }

  function radioGroup(title, className, name, values, onChange) {
    const group = element("fieldset", null, className);
    group.append(element("legend", title, "pg-setup-sr"));
    values.forEach(([value, label, price, detail], index) => {
      const choice = element("label", null, "pg-paywall-plan");
      const radio = element("input");
      Object.assign(radio, { type: "radio", name, value, checked: index === 0 });
      radio.addEventListener("change", () => onChange(value));
      choice.append(radio, element("strong", label, "pg-paywall-plan__name"));
      if (price) choice.append(element("strong", price, "pg-paywall-plan__price"));
      if (detail) choice.append(element("small", detail));
      group.append(choice);
    });
    return group;
  }

  function open(trigger = "settings") {
    if (active?.open) return;
    const [title, copy] = context[trigger] || context.settings;
    const modal = sheet(title);
    const view = pg.generateClientEventId?.();
    const record = (event, props) => pg.funnel?.record(event, props);
    const recordedView = record("paywall_viewed", { trigger, view });
    const { body, footer } = modal;
    const intro = element("div", null, "pg-paywall-intro");
    intro.append(element("h2", title), element("p", copy));
    const list = element("ul", null, "pg-paywall-benefits");
    for (const [icon, label, detail] of benefits) {
      const row = element("li", null, "pg-native-row");
      const mark = element("i");
      mark.dataset.lucide = icon;
      mark.setAttribute("aria-hidden", "true");
      const text = element("span");
      text.append(element("strong", label), element("small", detail));
      row.append(mark, text);
      list.append(row);
    }
    const status = element("p", null, "pg-paywall-status");
    status.setAttribute("role", "status");
    let cycle = "annual";
    let method = "pix";
    const methodGroup = radioGroup("Pagamento anual", "pg-paywall-plans", "pg-annual-method", [
      ["pix", "Pix à vista"], ["card", "Cartão parcelado"]
    ], value => { method = value; });
    const planGroup = radioGroup("Escolha seu plano", "pg-paywall-plans", "pg-pro-cycle", [
      ["annual", "Anual", "R$ 199,90/ano", "R$ 16,66/mês. Economize R$ 38,90."],
      ["monthly", "Mensal", "R$ 19,90/mês", "Cartão. Cancele quando quiser."]
    ], value => {
      cycle = value;
      methodGroup.hidden = cycle !== "annual";
      record("paywall_plan_selected", { trigger, view, cycle });
    });
    const submit = ctaButton("Assinar " + BRAND_NAME + " Pro", async () => {
      submit.disabled = true;
      status.textContent = "";
      try {
        await Promise.race([recordedView, new Promise(resolve => setTimeout(resolve, 800))]);
        await window.mhPapiragramCheckout.start({ cycle, method: cycle === "monthly" ? "card" : method, trigger, view });
      }
      catch (error) { status.textContent = error.message; }
      finally { submit.disabled = false; }
    }, "pg-paywall-cta");
    body.append(intro, list, planGroup, methodGroup);
    footer.append(submit,
      element("small", "Sem fidelidade no mensal. Seu XP e conquistas são seus para sempre.", "pg-paywall-guarantee"), status);
    modal.open();
    window.lucide?.createIcons?.();
  }

  function showWelcomePro(profile) {
    if (active?.open) active.close();
    const modal = sheet("Seu Pro está ativo");
    modal.body.append(element("h2", "Seu Pro está ativo"));
    modal.footer.append(ctaButton("Voltar ao feed", () => modal.close()));
    modal.open();
    document.dispatchEvent(new CustomEvent("papiragram:pro-activated", { detail: profile }));
  }

  document.addEventListener("papiragram:access-blocked", event => {
    const { code, trigger } = event.detail;
    open(trigger || (code === "DAILY_LIMIT_REACHED" ? "daily_limit" : code === "PRO_REQUIRED" ? "filter" : "settings"));
  });
  /* dev-only:start */
  document.addEventListener("papiragram:checkout-demo-paid", event => showWelcomePro(event.detail));
  /* dev-only:end */

  function handleCheckoutReturn() {
    const current = new URL(window.location.href);
    const order = current.searchParams.get("order");
    if (current.searchParams.get("checkout") !== "return") return;
    const modal = sheet("Situação do pagamento");
    const { root, body, footer } = modal;
    const status = element("p", "Buscando seu pedido…");
    status.setAttribute("role", "status");
    let timer;
    let checking = false;
    async function check() {
      if (checking || !root.open) return;
      checking = true;
      clearTimeout(timer);
      try {
        const result = await window.mhPapiragramApi.getCheckoutStatus(order);
        if (!root.open) return;
        if (result?.state === "paid") {
          modal.close();
          showWelcomePro();
          return;
        }
        const messages = { expired: "O checkout expirou.", canceled: "O checkout foi cancelado.",
          reversed: "O pagamento foi revertido. Confira os detalhes no Asaas." };
        status.textContent = messages[result?.state] ||
          (result ? "Aguardando a confirmação do Asaas. Você pode voltar a estudar." : "Este pedido não está disponível nesta conta.");
        if (["reserved", "pending", "processing"].includes(result?.state)) timer = setTimeout(check, 5000);
      } catch (error) {
        status.textContent = error.status === 401 ? "Entre na conta usada no pagamento e confira de novo."
          : "Não deu para consultar o pedido. Tente de novo quando a conexão voltar.";
      } finally { checking = false; }
    }
    body.append(element("h2", "Situação do pagamento"), status);
    footer.append(ctaButton("Conferir pedido", check));
    root.addEventListener("close", () => {
      clearTimeout(timer);
      current.searchParams.delete("checkout");
      current.searchParams.delete("order");
      window.history.replaceState(null, "", current.href);
    }, { once: true });
    modal.open();
    check();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", handleCheckoutReturn, { once: true });
  } else {
    handleCheckoutReturn();
  }
})();
