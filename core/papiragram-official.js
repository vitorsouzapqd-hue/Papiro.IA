(function () {
  "use strict";

  const app = document.getElementById("papiragram-official");
  if (!app || app.hidden) return;
  const api = window.mhPapiragramApi;
  const { create, all } = window.mhPapiragramStudy;
  const study = create(api);
  const main = app.querySelector("main");
  const controls = app.querySelector("#pg-official-controls");
  const hud = app.querySelector("#pg-official-hud");
  const status = app.querySelector("#pg-official-status");
  const roulette = app.querySelector("#pg-official-roulette");
  const tabs = [...app.querySelectorAll("[data-feed]")];
  const network = "A conexão deu aquela travada igual site de inscrição no último dia. Tenta de novo.";
  const locks = {
    PRO_REQUIRED: "O Explorar é exclusivo do Papiragram Pro.",
    TRIAL_LIMIT_REACHED: "Você fechou seu lote de degustação.",
    OUT_OF_LIVES: "Suas 5 vidas do teste acabaram."
  };
  const modes = { browse: "Todos", saved: "Seus Salvos", errors: "Caderno de Erros", light_review: "Revisão Leve" };
  let profile;
  let feedSource = "for_you";
  let planLoaded = false;
  let onboarding = false;
  let busy = false;
  let pending = [];
  let current;
  let page = { mode: "browse", limit: 20, offset: 0 };
  let exhausted = false;
  let exploreSandwich = false;
  let outcomes = new Map();
  let sequenceSteps = [];
  let reinforcedSteps = new Set();
  let summaries = [];
  let batch = newBatch();
  let batchesToday = 0;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text, action, primary = false) {
    const node = element("button", text, "mh-btn " + (primary ? "mh-btn--primary" : "mh-btn--secondary"));
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  function rich(parent, value) {
    let list;
    for (const line of value.split(/\r?\n/)) {
      if (!line.trim()) { list = null; continue; }
      const item = line.match(/^\s*(?:([•-])|(\d+)\.)\s+(.+)/);
      if (!item) {
        parent.append(element("p", line));
        list = null;
        continue;
      }
      const tag = item[2] ? "OL" : "UL";
      if (list?.tagName !== tag) {
        list = element(tag.toLowerCase());
        if (item[2]) list.start = Number(item[2]);
        parent.append(list);
      }
      const li = element("li");
      const colon = item[3].indexOf(":");
      if (colon > 0) li.append(element("strong", item[3].slice(0, colon + 1)), document.createTextNode(item[3].slice(colon + 1)));
      else li.textContent = item[3];
      list.append(li);
    }
  }

  function newBatch() { return { cards: 0, correct: 0, questions: 0, xp: 0, maxCombo: 0 }; }
  function number(value) { return Number(value ?? 0).toLocaleString("pt-BR"); }
  function failure(result) { return new Error(result.error || "O Papiragram não conseguiu salvar essa ação."); }

  function updateHUD() {
    if (!profile) return;
    hud.textContent = [
      number(profile.total_xp) + " XP",
      number(profile.coins) + " moedas",
      profile.is_pro ? "∞ vidas" : number(profile.lives_count) + " vidas",
      "Ofensiva " + number(profile.streak_count)
    ].join(" · ");
    const studyCycle = !!current?.sandwich || pending.some(entry => entry.sandwich);
    roulette.hidden = !planLoaded || onboarding || feedSource !== "for_you" || !profile.is_pro || studyCycle;
    roulette.disabled = !!current && !current.resolved;
    tabs.forEach(tab => {
      tab.disabled = !planLoaded || studyCycle;
      tab.setAttribute("aria-pressed", String(tab.dataset.feed === feedSource));
    });
  }

  function panel(title, message, action) {
    app.classList.remove("is-setting-up");
    current = null;
    const article = element("article", null, "pg-official-card");
    article.append(element("h1", title));
    if (message) article.append(element("p", message));
    if (action) article.append(action);
    main.replaceChildren(article);
    main.scrollTop = 0;
    updateHUD();
    return article;
  }

  function block(code, result = {}) {
    const message = result.error || locks[code];
    const article = panel(locks[code], message === locks[code] ? null : message);
    if (code === "TRIAL_LIMIT_REACHED" && outcomes.size) {
      article.append(element("p", number([...outcomes.values()].filter(Boolean).length) +
        " acertos no lote inicial."));
    }
    if (feedSource === "explore") article.append(button("Voltar para Você", () => switchFeed("for_you")));
    const attempts = sequenceSteps.filter(step => step.is_trap && reinforcedSteps.has(step.step_order) &&
      outcomes.get(step.step_order) === false);
    const calibration = code === "TRIAL_LIMIT_REACHED" && outcomes.size === profile.trial_questions_limit ? {
      total: outcomes.size,
      correct: [...outcomes.values()].filter(Boolean).length,
      reinforced: attempts.length,
      recovered: attempts.filter(step => outcomes.get(step.step_order + 1) === true).length
    } : null;
    const notify = () => document.dispatchEvent(new CustomEvent("papiragram:access-blocked", {
      detail: { code, feedSource, result, calibration }
    }));
    article.append(button("Ver planos do Papiragram Pro", notify, true));
    notify();
  }

  function selectField(label, values, selected) {
    const wrapper = element("label", label, "pg-official-field");
    const select = element("select", null, "mh-input");
    for (const [value, name] of values) {
      const option = element("option", name);
      option.value = value;
      select.append(option);
    }
    select.value = selected;
    wrapper.append(select);
    return { wrapper, select };
  }

  function setupIcon(name, className) {
    const glyph = window.lucide?.icons?.[name];
    if (!glyph) return element("span", "", className);
    const icon = window.lucide.createElement(glyph);
    icon.setAttribute("aria-hidden", "true");
    if (className) icon.setAttribute("class", className);
    return icon;
  }

  function brandHeader() {
    const bar = element("header", null, "ig-topbar");
    const test = window.mhPapiragramOnboardingTest;
    const back = element("a", null, "ig-icon-btn");
    const label = test ? "Sair do teste" : "Voltar ao Acervo";
    back.setAttribute("aria-label", label);
    back.title = label;
    back.href = test ? "reels.html?teste-onboarding=1" : "index.html";
    back.append(setupIcon("ArrowLeft"));
    if (test) back.addEventListener("click", test.exit);
    const brand = element("div", null, "ig-brand");
    brand.append(element("span", "Papiragram", "ig-brand__word ig-wordmark-font"));
    const theme = element("button", null, "ig-icon-btn");
    theme.type = "button";
    function updateTheme() {
      const dark = document.documentElement.dataset.theme === "dark";
      theme.setAttribute("aria-label", dark ? "Ativar tema claro" : "Ativar tema escuro");
      theme.replaceChildren(setupIcon(dark ? "Sun" : "Moon"));
    }
    theme.addEventListener("click", () => window.mhMotion.toggleTheme(theme, updateTheme));
    updateTheme();
    bar.append(back, brand, theme);
    return bar;
  }

  function setupChoice(name, value, title, detail, iconName, selected, tone) {
    const card = element("label", null, "pg-setup-choice ig-opt");
    if (tone) card.dataset.tone = tone;
    const input = element("input");
    input.type = "radio";
    input.name = name;
    input.value = value;
    input.checked = selected;
    const copy = element("span", null, "pg-setup-choice-copy");
    copy.append(element("strong", title));
    if (detail) copy.append(element("span", detail));
    const marker = element("span", null, "pg-setup-marker");
    marker.append(setupIcon("Check"));
    card.append(input, setupIcon(iconName, "pg-setup-choice-icon"), copy, marker);
    return card;
  }

  function feedCard() {
    return element("article", null, "ig-card pg-official-deck-card");
  }

  async function setup() {
    tabs.forEach(tab => { tab.disabled = true; });
    roulette.hidden = true;
    const templateList = await all(api.listExamTemplates);
    current = null;
    app.classList.add("is-setting-up");
    const article = feedCard();
    article.classList.add("pg-setup");

    const form = element("form", null, "pg-setup-form");
    const intro = element("header", null, "pg-setup-intro");
    const stepLabel = element("p", null, "ig-prompt-tag");
    const progress = element("ol", null, "pg-setup-steps ig-stories");
    progress.setAttribute("aria-label", "Progresso da configuração");
    const steps = [["Carreira", "Compass"], ["Edital", "FileText"], ["Meta", "Target"]].map(([label, icon]) => {
      const item = element("li", null, "ig-story");
      const ring = element("span", null, "ig-story__ring");
      const inner = element("span", null, "ig-story__inner");
      inner.append(setupIcon(icon));
      ring.append(inner);
      item.append(ring, element("span", label, "ig-story__lbl"));
      progress.append(item);
      return item;
    });
    const titles = ["Qual carreira você quer seguir?", "Qual edital você está mirando?", "Troque tempo de tela por questões feitas."];
    const captions = [
      "Escolha sua área para encontrar os editais que fazem sentido pro seu estudo.",
      "Seu edital define os assuntos que entram na rotina de revisão.",
      "Deu vontade de rolar o feed? Use esses minutos para resolver questões do seu edital. Escolha quantas por dia."
    ];
    const hero = element("div", null, "pg-setup-hero");
    const title = element("h1");
    title.tabIndex = -1;
    const caption = element("p", null, "pg-setup-caption");
    hero.append(stepLabel, title, caption);
    intro.append(progress, hero);

    const options = element("fieldset", null, "pg-setup-options");
    const description = element("legend", null, "pg-setup-sr");
    options.append(description);
    const showAll = element("input");
    showAll.type = "checkbox";
    const allLabel = element("label", null, "pg-setup-filter");
    allLabel.append(showAll, element("span", "Ver todos os editais"));
    const empty = element("p", "Nenhum edital nesta carreira. Abra a lista completa para continuar.", "pg-setup-empty");
    const errorStatus = element("p", null, "pg-setup-error");
    errorStatus.setAttribute("role", "status");

    const footer = element("footer", null, "pg-setup-actions ig-post-foot");
    const back = button("Voltar", () => {
      if (!busy && step > 0) { step--; showStep(true); }
    });
    back.className = "ig-opt pg-setup-back";
    back.prepend(setupIcon("ArrowLeft"));
    const submit = element("button", null, "ig-demo-btn pg-setup-next");
    submit.type = "submit";
    footer.append(back, submit);
    const stepBody = element("div", null, "pg-setup-step-body");
    stepBody.append(options, allLabel, empty);
    const cardBody = element("div", null, "ig-post-body pg-setup-scroll");
    cardBody.append(intro, stepBody, errorStatus);
    form.append(cardBody, footer);
    article.append(form);
    main.replaceChildren(article);

    let step = 0;
    const chosen = { career: profile.career_group || "geral", exam: profile.active_exam_template_id || "", goal: String(profile.daily_goal || 15) };
    const careers = [
      ["policial", "Policial", "Segurança pública", "ShieldCheck", "blue"],
      ["tribunais", "Tribunais", "Justiça e carreiras jurídicas", "Landmark", "purple"],
      ["fiscal", "Fiscal", "Tributos e fiscalização", "Calculator", "orange"],
      ["geral", "Geral", "Tronco comum e outros concursos", "BookOpen", "neutral"]
    ];
    const goals = [
      ["5", "Leve", "5 questões por dia", "Leaf", "green"],
      ["15", "Constante", "15 questões por dia · Recomendado", "Target", "blue"],
      ["30", "Intensivo", "30 questões por dia", "Zap", "orange"]
    ];

    function renderOptions() {
      empty.hidden = true;
      allLabel.hidden = step !== 1 || chosen.career === "geral";
      options.dataset.step = String(step);
      const key = ["career", "exam", "goal"][step];
      let choices = step === 0 ? careers : goals;
      if (step === 1) {
        choices = templateList.filter(item => showAll.checked || chosen.career === "geral" || item.career_group === chosen.career)
          .map(item => [item.id, item.title, careers.find(career => career[0] === item.career_group)?.[1], "FileText", "blue"]);
        if (!choices.some(choice => choice[0] === chosen.exam)) chosen.exam = choices[0]?.[0] || "";
        empty.hidden = choices.length > 0;
      }
      options.replaceChildren(description, ...choices.map(([value, label, detail, icon, tone]) =>
        setupChoice(key, value, label, detail, icon, chosen[key] === value, tone)));
      submit.disabled = !chosen[key];
    }

    function showStep(focus = false) {
      stepLabel.textContent = "Etapa " + (step + 1) + " de " + steps.length;
      steps.forEach((item, index) => {
        item.dataset.state = index < step ? "done" : index === step ? "active" : "pending";
        if (index === step) item.setAttribute("aria-current", "step");
        else item.removeAttribute("aria-current");
      });
      title.textContent = titles[step];
      caption.textContent = captions[step];
      description.textContent = steps[step].textContent;
      submit.replaceChildren(document.createTextNode(step === 2 ? "Começar a papirar" : "Continuar"), setupIcon("ArrowRight"));
      back.hidden = step === 0;
      errorStatus.textContent = "";
      renderOptions();
      cardBody.scrollTop = 0;
      if (focus) title.focus({ preventScroll: true });
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        for (const node of [hero, stepBody]) {
          node.getAnimations().forEach(animation => animation.cancel());
          node.animate([{ transform: "translateY(6px)" }, { transform: "translateY(0)" }], {
            duration: 180, easing: "ease-out"
          });
        }
      }
    }

    options.addEventListener("change", event => {
      const input = event.target;
      if (input.type !== "radio" || !input.checked) return;
      chosen[input.name] = input.value;
      submit.disabled = false;
    });
    showAll.addEventListener("change", renderOptions);
    showStep();

    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (busy || submit.disabled) return;
      if (step < 2) {
        step++;
        showStep(true);
        return;
      }
      busy = true;
      const fields = [...form.elements];
      fields.forEach(field => { field.disabled = true; });
      submit.textContent = "Montando seu plano…";
      errorStatus.textContent = "";
      try {
        await api.setCareerGroup(chosen.career);
        const result = await api.updateOnboardingPreferences({
          examTemplateId: chosen.exam, dailyGoal: Number(chosen.goal)
        });
        if (!result.success) throw failure(result);
        Object.assign(profile, result, { career_group: chosen.career });
        await openFeed();
      } catch (error) {
        fields.forEach(field => { field.disabled = false; });
        showStep();
        errorStatus.textContent = error.status ? network : error.message;
      } finally { busy = false; }
    });
  }

  function entry(card, extra = {}) { return { card, ...extra }; }

  function undefeatedThroughFive() {
    return [1, 2, 3, 4, 5].every(step => outcomes.get(step) === true);
  }

  async function sequenceHistory(references) {
    const ids = [...new Set(references.flatMap(step => [step.card_id, step.reinforcement_card_id, step.bonus_card_id]).filter(Boolean))];
    const latest = new Map();
    if (!ids.length) return latest;
    const history = await api.listCardInteractions({ cardIds: ids, feedSource: "for_you", limit: 100 });
    for (const row of history) if (!latest.has(row.card_id)) latest.set(row.card_id, row);
    return latest;
  }

  function readSequenceOutcomes(references, latest) {
    outcomes = new Map();
    sequenceSteps = references;
    reinforcedSteps = new Set();
    for (const step of references) {
      const answer = latest.get(step.card_id);
      if (typeof answer?.is_correct === "boolean") outcomes.set(step.step_order, answer.is_correct);
      if (latest.has(step.reinforcement_card_id)) reinforcedSteps.add(step.step_order);
    }
  }

  async function restoreSequence(steps) {
    const references = steps.map(step => ({
      step_order: step.step_order,
      is_trap: step.is_trap,
      card_id: step.card.id,
      reinforcement_card_id: step.reinforcement_card?.id,
      bonus_card_id: step.bonus_card?.id
    }));
    const latest = steps.some(step => step.already_answered) ? await sequenceHistory(references) : new Map();
    readSequenceOutcomes(references, latest);
    const first = steps.find(step => !outcomes.has(step.step_order));
    let validationStep;
    if (outcomes.size) {
      const previous = steps.find(step => step.step_order === first?.step_order - 1);
      if (previous && outcomes.has(previous.step_order)) {
        const nextCard = outcomes.get(previous.step_order) === false ? previous.reinforcement_card
          : previous.step_order === 5 && undefeatedThroughFive() ? previous.bonus_card : null;
        if (nextCard && outcomes.get(previous.step_order) === false) validationStep = first.step_order;
        if (nextCard && !latest.has(nextCard.id)) pending.push(entry(nextCard, {
          sandwich: true, reinforcesStep: outcomes.get(previous.step_order) === false ? previous.step_order : null
        }));
      }
    }
    pending.push(...steps.filter(step => !outcomes.has(step.step_order)).map(step => entry(step.card, {
      step, sandwich: step.step_order === validationStep
    })));
    if (batch.cards === 0 && summaries.length === 0) {
      batch.cards = outcomes.size % 10;
      batch.questions = batch.cards;
      batch.correct = [...outcomes.values()].filter(Boolean).length;
    }
  }

  async function openFeed() {
    if (!profile.active_exam_template_id || !profile.career_group) return setup();
    status.textContent = "";
    tabs.forEach(tab => { tab.disabled = false; });
    if (!planLoaded) {
      await study.load(profile.active_exam_template_id);
      planLoaded = true;
    }
    await study.activate();
    const target = new URLSearchParams(window.location.search);
    if (target.get("feed") === "explore") {
      const nodeId = target.get("topic");
      if (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(nodeId ?? "")) {
        const topic = study.topics().find(node => node.node_id === nodeId);
        page = { ...page, mode: "browse", nodeId, disciplineId: topic?.discipline_id || null };
        return loadFeed("explore");
      }
    }
    await loadFeed("for_you");
  }

  async function loadFeed(source) {
    feedSource = source;
    current = null;
    pending = [];
    exhausted = false;
    onboarding = false;
    updateHUD();
    if (source === "explore") {
      renderExploreControls();
      page.offset = 0;
      return advance();
    }
    controls.replaceChildren();
    if (profile.lifetime_questions_count < profile.trial_questions_limit) {
      const sequence = await api.getOnboardingSequence({ examTemplateId: profile.active_exam_template_id });
      if (!sequence.success) throw failure(sequence);
      profile.lifetime_questions_count = sequence.lifetime_questions_count;
      profile.trial_questions_limit = sequence.trial_questions_limit;
      onboarding = sequence.is_onboarding_active;
      if (onboarding && !sequence.steps.length) return panel("Seu primeiro lote está chegando",
        "A trilha deste edital ainda está sendo preparada.", button("Buscar trilha", () => switchFeed("for_you"), true));
      if (onboarding) await restoreSequence(sequence.steps);
    }
    if (!profile.is_pro && !onboarding) {
      if (outcomes.size !== profile.trial_questions_limit) {
        try {
          const references = await api.listOnboardingReferences(profile.active_exam_template_id);
          readSequenceOutcomes(references, await sequenceHistory(references));
        } catch (error) { /* O acesso continua bloqueado pelo limite oficial. */ }
      }
      return block("TRIAL_LIMIT_REACHED");
    }
    return advance();
  }

  async function switchFeed(source) {
    if (busy || !profile?.active_exam_template_id || (source !== feedSource &&
      (current?.sandwich || pending.some(entry => entry.sandwich)))) return;
    busy = true;
    status.textContent = "Carregando cards…";
    try {
      await loadFeed(source);
      status.textContent = "";
    } catch (error) {
      panel("O feed não abriu", network, button("Tentar de novo", () => switchFeed(source), true));
      status.textContent = "";
    } finally { busy = false; }
  }

  function renderExploreControls() {
    const disciplines = [...new Set(study.topics().map(topic => topic.discipline_id))];
    const mode = selectField("Atalho", Object.entries(modes), page.mode);
    const discipline = selectField("Disciplina", [["", "Todas"], ...disciplines.map(id => [id, study.node(id)?.name || "Disciplina"])], page.disciplineId || "");
    const topic = selectField("Tópico", [["", "Todos"]], page.nodeId || "");
    const tier = selectField("Cobrança", [["", "Todos os estilos"], ["letra_lei", "Aquecimento"], ["lei_seca_modificada", "Caça-Pegadinha"],
      ["cebraspe", "Simulado Seco · Cebraspe"], ["fgv", "Simulado Seco · FGV"], ["fcc_outras", "FCC e outras"]], page.difficultyTier || "");
    const fields = [mode, discipline, topic, tier];
    const selectTopics = () => {
      const previous = topic.select.value || page.nodeId;
      topic.select.replaceChildren();
      for (const [id, name] of [["", "Todos"], ...study.topics().filter(row => !discipline.select.value ||
        row.discipline_id === discipline.select.value).map(row => {
          const memory = study.memory(row.node_id);
          const label = memory?.needs_sandwich_reinforcement ? "Ponto Crítico" :
            memory?.focus_state === "mastered" ? "Consolidado" : memory?.reps ? "Em Fixação" : "Novo";
          return [row.node_id, (study.node(row.node_id)?.name || "Tópico") + " · " + label];
        })]) {
        const option = element("option", name);
        option.value = id;
        topic.select.append(option);
      }
      topic.select.value = [...topic.select.options].some(option => option.value === previous) ? previous : "";
    };
    selectTopics();
    const sandwich = element("input");
    sandwich.type = "checkbox";
    sandwich.checked = exploreSandwich;
    sandwich.addEventListener("change", () => { exploreSandwich = sandwich.checked; });
    const toggle = element("label");
    toggle.append(sandwich, document.createTextNode(" Reforço após erro"));
    const form = element("form", null, "pg-official-filters");
    const apply = element("button", "Aplicar filtros", "mh-btn mh-btn--secondary");
    apply.type = "submit";
    discipline.select.addEventListener("change", selectTopics);
    form.append(...fields.map(field => field.wrapper), toggle, apply);
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (busy) return;
      page = { mode: mode.select.value, disciplineId: discipline.select.value || null, nodeId: topic.select.value || null,
        difficultyTier: tier.select.value || null, limit: 20, offset: 0 };
      switchFeed("explore");
    });
    const details = element("details");
    details.append(element("summary", "Atalhos e filtros · " + modes[page.mode]), form);
    controls.replaceChildren(details);
  }

  async function advance({ reshuffle = false } = {}) {
    if (!pending.length && feedSource === "explore" && !exhausted) {
      const result = await api.getExploreFeed(page);
      if (!result.success) {
        if (locks[result.code]) return block(result.code, result);
        throw failure(result);
      }
      page.offset += result.count;
      exhausted = result.count < page.limit;
      pending = result.items.map(card => entry(card));
      if (!pending.length && result.notice) return panel("Escolha o que revisar", result.notice);
    }
    if (!pending.length && feedSource === "for_you" && !onboarding) {
      const card = await study.nextQuestion({ reshuffle });
      if (card) pending.push(entry(card));
    }
    if (!pending.length) return panel(
      onboarding ? "Lote inicial concluído" : "Tudo revisado por aqui",
      feedSource === "explore" ? "Mude os filtros para puxar outros cards." : "Seu cérebro agradece. Volte quando tiver mais revisões.",
      button("Atualizar feed", () => switchFeed(feedSource))
    );
    current = { ...pending.shift(), openedAt: performance.now(), resolved: false, saved: undefined };
    renderCard();
  }

  function updateResult(result) {
    for (const key of ["total_xp", "coins", "lives_count", "streak_count", "lifetime_questions_count", "trial_questions_limit"]) {
      if (result[key] !== undefined) profile[key] = result[key];
    }
    profile.current_combo = result.combo ?? profile.current_combo;
    updateHUD();
  }

  function recordBatch(result, correct, question) {
    if (feedSource !== "for_you") return;
    if (!onboarding || question) batch.cards++;
    batch.xp += result.xp_awarded ?? 0;
    batch.maxCombo = Math.max(batch.maxCombo, result.combo ?? 0);
    batch.questions += Number(question);
    batch.correct += Number(question && correct);
    if (batch.cards === 10) {
      summaries.push(batch);
      batch = newBatch();
    }
  }

  async function afterQuestion(item, correct, elapsedMs) {
    const { card, step } = item;
    if (feedSource === "for_you" && !item.memorySaved) {
      await study.recordQuestion(card, correct, elapsedMs);
      item.memorySaved = true;
    }
    if (step) {
      outcomes.set(step.step_order, correct);
      const inserted = !correct ? step.reinforcement_card
        : step.step_order === 5 && undefeatedThroughFive() ? step.bonus_card : null;
      if (inserted) {
        if (!correct && pending[0]) pending[0].sandwich = true;
        pending.unshift(entry(inserted, { sandwich: true, reinforcesStep: !correct ? step.step_order : null }));
      }
    } else if (!correct && (feedSource === "for_you" || exploreSandwich)) {
      pending.unshift(...(await study.sandwich(card, feedSource)).map(card => entry(card, { sandwich: true })));
    }
  }

  async function complete(optionId = null) {
    const item = current;
    if (!item || item.resolved || busy) return;
    const card = item.card;
    const question = card.card_type === "question";
    const correct = optionId === null ? null : optionId === card.content_payload.gabarito;
    const elapsedMs = optionId === null ? null : Math.min(2_147_483_647, Math.round(performance.now() - item.openedAt));
    busy = true;
    status.textContent = "Registrando…";
    try {
      let result = await api.submitCardAnswer({ cardId: card.id, feedSource, optionId, isCorrect: correct, elapsedMs });
      if (!result.success) {
        if (locks[result.code]) return block(result.code, result);
        if (result.code !== "DUPLICATE_SUBMISSION") throw failure(result);
        const [existing] = await api.listCardInteractions({ cardId: card.id, feedSource, limit: 1 });
        if (!existing?.selected_option) throw failure(result);
        item.chosen = existing.selected_option;
        item.correct = existing.is_correct;
        const updated = await api.getProfile();
        if (updated) Object.assign(profile, updated);
        item.trialCompleted = question && !profile.is_pro && profile.lifetime_questions_count >= profile.trial_questions_limit;
        result = { already_consumed: true };
      } else {
        item.chosen = optionId;
        item.correct = correct;
        item.trialCompleted = question && result.trial_completed;
        if (item.reinforcesStep != null) reinforcedSteps.add(item.reinforcesStep);
        updateResult(result);
        recordBatch(result, correct, question);
        if (question) document.dispatchEvent(new CustomEvent("papiragram:question-recorded", { detail: { feedSource } }));
      }
      item.resolved = true;
      item.result = result;
      if (question) {
        item.elapsedMs = elapsedMs;
        try {
          await afterQuestion(item, item.correct, elapsedMs);
        } catch (error) {
          item.reviewFailed = true;
        }
      }
      renderCard();
      status.textContent = item.reviewFailed ? "Resposta salva. Tente preparar a próxima revisão de novo." : "";
    } catch (error) {
      status.textContent = network;
    } finally { busy = false; }
  }

  function batchSummary() {
    const result = summaries.shift();
    batchesToday++;
    const article = panel("Lote concluído", number(result.correct) + "/" + number(result.questions) + " acertos · " +
      number(result.xp) + " XP · combo máximo " + number(result.maxCombo), button("Continuar para o próximo card", next, true));
    article.append(element("p", Math.min(3, batchesToday) + " de 3 lotes nesta sessão"));
    document.dispatchEvent(new CustomEvent("papiragram:batch-completed", {
      detail: { feedSource, ...result }
    }));
  }

  async function next() {
    if (busy || (current && !current.resolved)) return;
    if (current?.reviewFailed) {
      busy = true;
      try {
        await afterQuestion(current, current.correct, current.elapsedMs);
        current.reviewFailed = false;
        status.textContent = "";
        renderCard();
      } catch (error) { status.textContent = network; }
      finally { busy = false; }
      return;
    }
    if (current?.trialCompleted) return block("TRIAL_LIMIT_REACHED", { ...current.result, batch: summaries.shift() });
    if (summaries.length && feedSource === "for_you" && !pending.some(entry => entry.sandwich)) return batchSummary();
    busy = true;
    try {
      if (onboarding && !pending.length && profile.is_pro) await loadFeed("for_you");
      else await advance();
    } catch (error) {
      status.textContent = network;
    } finally { busy = false; }
  }

  function cardFeedback(article, item) {
    const result = item.result;
    const combo = { 3: "Tá papirando bonito", 5: "Nem a banca maldosa segura", 10: "Aposenta a caneta, gabaritou!" };
    if (result?.xp_awarded) article.append(element("p", "+" + number(result.xp_awarded) + " XP", "pg-official-success"));
    if (result?.coins_awarded) article.append(element("p", "+" + number(result.coins_awarded) + " moedas"));
    if (result?.broken_combo) article.append(element("p", "Caiu na pegadinha clássica. Respira e segue o jogo."));
    else if (combo[result?.combo] && item.card.card_type === "question" && feedSource === "for_you") article.append(element("p", combo[result.combo]));
  }

  function renderQuestion(article, item) {
    const { card, chosen, resolved } = item;
    const payload = card.content_payload;
    const poll = card.card_type === "poll";
    if (!poll) {
      const metadata = [payload.banca, payload.ano, payload.orgao].filter(Boolean).join(" · ");
      if (metadata) article.append(element("p", metadata, "ig-prompt-tag"));
    }
    article.append(element("h1", poll ? payload.pergunta : payload.enunciado, "ig-question-text"));
    const alternatives = poll ? payload.opcoes : payload.alternativas;
    const binary = !poll && payload.formato === "certo_errado";
    const options = element("div", null, "ig-options" + (binary ? " ig-options--bin" : ""));
    for (const option of alternatives) {
      const answer = option.id === payload.gabarito;
      const label = resolved && answer ? "Correta · " : resolved && option.id === chosen ? "Sua resposta · " : "";
      const action = button(label + option.texto, () => complete(option.id));
      action.className = "ig-opt" + (binary ? " ig-opt--bin" : "");
      action.disabled = resolved;
      if (resolved && answer) action.classList.add("ig-opt--right");
      else if (resolved && option.id === chosen) action.classList.add("ig-opt--wrong");
      options.append(action);
    }
    article.append(options);
    if (resolved) {
      const review = element("section", null, "pg-official-review");
      review.append(element("h2", item.correct ? "Acertou" : "Veja o comentário"));
      if (item.correct && item.step?.is_trap && item.step.trap_accuracy_label) review.append(element("p", item.step.trap_accuracy_label, "pg-official-success"));
      rich(review, poll ? payload.explicacao : payload.comentario);
      if (!poll && payload.ponto_chave) rich(review, payload.ponto_chave);
      article.append(review);
    }
  }

  function renderCarousel(article, item) {
    const payload = item.card.content_payload;
    article.append(element("h1", payload.titulo));
    const position = element("p", "", "pg-official-meta");
    position.setAttribute("role", "status");
    const track = element("div", null, "pg-official-carousel");
    const index = item.slide ?? 0;
    for (const slide of payload.slides) {
      const panel = element("section");
      panel.append(element("h2", slide.titulo));
      rich(panel, slide.corpo);
      track.append(panel);
    }
    const last = payload.slides.length - 1;
    const finish = button("Concluir carrossel", () => complete(), true);
    const previous = button("Anterior", () => moveSlide(-1));
    const forward = button("Próximo slide", () => moveSlide(1));
    function moveSlide(direction) {
      const target = Math.max(0, Math.min(last, (item.slide ?? 0) + direction));
      track.scrollLeft = target * track.clientWidth;
      updateSlide(target);
    }
    function updateSlide(at) {
      const previousSlide = item.slide ?? 0;
      item.slide = at;
      position.textContent = number(at + 1) + " de " + number(last + 1);
      previous.disabled = at === 0;
      forward.disabled = at === last;
      finish.hidden = item.resolved || at !== last;
      if (at === last && at !== previousSlide && !item.resolved && current === item) complete();
    }
    track.addEventListener("scroll", () => {
      if (track.clientWidth) updateSlide(Math.min(last, Math.round(track.scrollLeft / track.clientWidth)));
    }, { passive: true });
    article.append(position, track, previous, forward, finish);
    updateSlide(index);
    if (index) requestAnimationFrame(() => { if (track.isConnected) track.scrollLeft = index * track.clientWidth; });
  }

  function renderShortPost(article, item) {
    const payload = item.card.content_payload;
    article.append(element("h1", payload.autor));
    rich(article, payload.texto);
    const finish = button("Concluir leitura", () => complete());
    const bookmark = button("Anotei", async () => {
      if (busy || item.saved === undefined) return;
      busy = true;
      try {
        await api.setCardSaved(item.card.id, !item.saved);
        update(!item.saved);
      } catch (error) { status.textContent = network; return; }
      finally { busy = false; }
      if (item.saved && !item.resolved) await complete();
    }, true);
    const update = saved => {
      item.saved = saved;
      bookmark.disabled = false;
      bookmark.textContent = saved ? "Salvo" : "Anotei";
      bookmark.setAttribute("aria-pressed", String(saved));
      finish.hidden = !saved || item.resolved;
    };
    finish.hidden = true;
    if (item.saved !== undefined) update(item.saved);
    else if (item.card.is_saved != null) update(item.card.is_saved);
    else {
      bookmark.disabled = true;
      api.listSavedCards({ cardId: item.card.id, limit: 1 })
        .then(rows => update(rows.length > 0))
        .catch(() => {
          if (current !== item) return;
          status.textContent = network;
          article.append(button("Recarregar status dos Salvos", renderCard));
        });
    }
    article.append(bookmark, finish);
  }

  function renderPhoto(article, item) {
    const payload = item.card.content_payload;
    article.append(element("h1", payload.titulo));
    const figure = element("figure", null, "pg-official-photo");
    const image = element("img");
    image.src = payload.image_url;
    image.alt = payload.titulo;
    image.referrerPolicy = "no-referrer";
    figure.append(image);
    article.append(figure, button("Ampliar foto", event => {
      const zoom = figure.classList.toggle("is-zoomed");
      event.currentTarget.setAttribute("aria-pressed", String(zoom));
      event.currentTarget.textContent = zoom ? "Reduzir foto" : "Ampliar foto";
    }));
    rich(article, payload.legenda);
    if (!item.resolved) article.append(button("Concluir leitura", () => complete(), true));
  }

  function renderCard() {
    app.classList.remove("is-setting-up");
    const item = current;
    if (!item) return;
    const card = item.card;
    const article = feedCard();
    const body = element("div", null, "ig-post-body");
    article.append(body);
    if (item.step) body.append(element("p", "Questão " + number(item.step.step_order) + " de " + number(profile.trial_questions_limit), "pg-official-meta"));
    else if (item.sandwich) body.append(element("p", card.card_type === "question" ? "Validação imediata" : "Reforço", "pg-official-meta"));
    const payload = card.content_payload;
    if (payload.handle || payload.tag) body.append(element("p", [payload.handle, payload.tag].filter(Boolean).join(" · "), "pg-official-meta"));
    switch (card.card_type) {
      case "question":
      case "poll": renderQuestion(body, item); break;
      case "carousel": renderCarousel(body, item); break;
      case "short_post": renderShortPost(body, item); break;
      case "photo_post": renderPhoto(body, item); break;
    }
    if (item.resolved) {
      cardFeedback(body, item);
      const advanceButton = button(item.reviewFailed ? "Preparar revisão de novo" :
        item.trialCompleted ? "Ver resultado do lote" : "Próximo card", next, true);
      advanceButton.className = "ig-demo-btn";
      const footer = element("footer", null, "ig-post-foot");
      footer.append(advanceButton);
      article.append(footer);
    }
    main.replaceChildren(article);
    if (!item.resolved) main.scrollTop = 0;
    updateHUD();
  }

  tabs.forEach(tab => tab.addEventListener("click", () => {
    if (tab.dataset.feed !== feedSource) switchFeed(tab.dataset.feed);
  }));
  roulette.addEventListener("click", async () => {
    if (busy || roulette.hidden || roulette.disabled || summaries.length) return;
    busy = true;
    try { await advance({ reshuffle: true }); }
    catch (error) { status.textContent = network; }
    finally { busy = false; }
  });
  let gesture;
  main.addEventListener("touchstart", event => {
    const touch = event.touches[0];
    gesture = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });
  main.addEventListener("touchend", event => {
    if (!gesture) return;
    const touch = event.changedTouches[0];
    const distance = gesture.y - touch.clientY;
    const scroller = main.querySelector(".ig-post-body") || main;
    const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
    if (current?.resolved && atEnd && distance > 65 && distance > Math.abs(touch.clientX - gesture.x)) next();
    gesture = null;
  }, { passive: true });

  async function start() {
    if (busy) return;
    busy = true;
    try {
      profile = await api.ensureProfile();
      if (!profile) return panel("Seu perfil ainda não apareceu",
        "Entre de novo ou atualize para buscar seu perfil.", button("Buscar perfil", start, true));
      updateHUD();
      document.dispatchEvent(new CustomEvent("papiragram:profile-ready", { detail: profile }));
      await openFeed();
    } catch (error) {
      if (error.code === "AUTH_REQUIRED" || error.code === "SUPABASE_UNCONFIGURED") {
        const test = window.mhPapiragramOnboardingTest;
        if (test) {
          const login = panel("Teste de onboarding", "Cada entrada começa com um perfil novo.");
          login.classList.add("pg-official-deck-card");
          test.renderLogin(login);
        }
        else panel("Entre para papirar", "Sua conta guarda o edital e suas revisões.", button("Entrar com a minha conta", window.mhSync.openPanel, true));
      } else {
        panel("O Papiragram não abriu", network, button("Tentar de novo", start, true));
      }
    } finally { busy = false; }
  }

  document.addEventListener("mh-auth-changed", start);
  document.addEventListener("papiragram:economy-updated", event => {
    if (profile?.user_id === event.detail.user_id) {
      Object.assign(profile, event.detail);
      updateHUD();
    }
  });
  document.addEventListener("papiragram:pro-activated", start);
  window.addEventListener("storage", event => {
    if (event.key !== "mh-sync-session") return;
    const before = JSON.parse(event.oldValue || "null");
    const after = JSON.parse(event.newValue || "null");
    if (before?.user_id !== after?.user_id) window.location.reload();
  });
  const header = app.querySelector(".pg-official-header");
  const originalBar = header.querySelector(".pg-official-bar");
  const libraryLink = originalBar.querySelector('a[href="reels.html?acervo=1"]');
  if (!window.mhPapiragramOnboardingTest && libraryLink) header.querySelector(".pg-official-links").append(libraryLink);
  originalBar.replaceWith(brandHeader());
  start();
})();
