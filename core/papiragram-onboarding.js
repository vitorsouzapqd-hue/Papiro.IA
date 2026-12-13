(function (root) {
  "use strict";

  const uiKit = (typeof require === "function" ? require("./papiragram-ui-kit.js") : root.Papiragram?.uiKit) || {};
  const element = uiKit.element;
  const setupIcon = uiKit.setupIcon;

  function setupChoice(name, value, title, detail, iconName, selected, tone, badgeText) {
    const label = element("label", null, "pg-setup-choice");
    if (tone) label.dataset.tone = tone;
    const input = element("input");
    input.type = "radio";
    input.name = name;
    input.value = value;
    input.checked = Boolean(selected);
    const badge = element("span", null, "pg-setup-choice-badge");
    badge.append(setupIcon(iconName));
    const copy = element("span", null, "pg-setup-choice-copy");
    const headRow = element("span", null, "pg-setup-choice-head");
    headRow.append(element("span", title, "pg-setup-choice-title"));
    if (badgeText) headRow.append(element("span", badgeText, "pg-setup-choice-pill"));
    copy.append(headRow, element("span", detail, "pg-setup-choice-detail"));
    const mark = element("span", null, "pg-setup-choice-mark");
    mark.append(setupIcon("Check"));
    label.append(input, badge, copy, mark);
    return label;
  }

  function createOnboarding(ctx) {
    async function setupFirstCard() {
      const { api, all, app, deck, getProfile, setBusy, updateHUD, openFeed } = ctx;
      const profile = getProfile();
      const slide = element("div", null, "ig-slide");
      const article = element("article", null, "ig-card pg-setup");
      const form = element("form", null, "pg-setup-form");
      const body = element("div", null, "pg-setup-scroll");
      const title = element("h1", "O que você quer estudar?");
      title.tabIndex = -1;
      const fields = element("div", null, "pg-setup-options");
      const status = element("p", null, "pg-setup-error");
      status.setAttribute("role", "status");
      const actions = element("footer", null, "ig-post-foot pg-setup-actions");
      const skip = element("button", "Pular", "pg-setup-back");
      skip.type = "button";
      const next = element("button", "Continuar", "ig-demo-btn pg-setup-next");
      next.type = "submit";
      next.disabled = true;
      const exam = element("select", null, "pg-notebook-select");
      exam.append(element("option", "Escolha um edital"));
      exam.options[0].value = "";
      const label = element("label", "Edital");
      label.append(exam);
      fields.append(label);
      body.append(title, fields, status);
      actions.append(skip, next);
      form.append(body, actions);
      article.append(form);
      slide.append(article);
      ctx.setCurrent(null);
      app.classList.remove("is-auth");
      app.classList.add("is-setting-up");
      deck.replaceChildren(slide);
      updateHUD();
      title.focus({ preventScroll: true });
      let step = 0;
      let template;
      let sending = false;
      async function finish(skipped) {
        if (sending) return;
        sending = true;
        skip.disabled = next.disabled = true;
        setBusy(true);
        status.textContent = "";
        try {
          const pickedBoards = skipped ? [] : new FormData(form).getAll("pg-first-board");
          const access = await api.completeOnboarding({ template, skipped, boards: pickedBoards });
          try {
            if (pickedBoards.length) root.localStorage?.setItem("mh-estudos-papiragram-preferred-boards-v1", JSON.stringify(pickedBoards));
            else root.localStorage?.removeItem("mh-estudos-papiragram-preferred-boards-v1");
          } catch (_) {}
          if (getProfile() !== profile) return;
          profile.access = access;
          profile.is_pro = access.plan === "pro";
          profile.active_exam_template_id = access.active_exam_template_id;
          const first = await api.getFirstCard().catch(() => null);
          await openFeed(first);
        } catch (_) {
          status.textContent = "A configuração não sincronizou. Confira a conexão e tente de novo.";
        } finally {
          sending = false;
          skip.disabled = false;
          next.disabled = step === 0 && !exam.value;
          setBusy(false);
        }
      }
      exam.addEventListener("change", () => { next.disabled = !exam.value; });
      skip.addEventListener("click", () => finish(step === 0));
      form.addEventListener("submit", event => {
        event.preventDefault();
        if (step === 1) { finish(false); return; }
        if (!exam.value) return;
        template = exam.value;
        step = 1;
        title.textContent = "Quais bancas você quer praticar?";
        fields.replaceChildren(element("p", "Escolha se já tiver banca em mente."));
        for (const board of ["CEBRASPE", "FGV", "FCC"]) {
          const option = element("label", null, "pg-setup-filter");
          const input = element("input");
          Object.assign(input, { type: "checkbox", name: "pg-first-board", value: board });
          option.append(input, element("span", board));
          fields.append(option);
        }
        skip.textContent = "Sem preferência";
        next.textContent = "Começar a estudar";
        title.focus({ preventScroll: true });
      });
      all(api.listExamTemplates).then(templates => {
        for (const item of templates) {
          const option = element("option", item.title);
          option.value = item.id;
          exam.append(option);
        }
      }, () => { if (!sending) status.textContent = "Os editais não carregaram. Você pode começar pelo feed geral."; });
    }

    async function setup() {
      const { api, all, app, deck, tabs, getProfile, setBusy, isBusy, updateHUD, openFeed, failure, network } = ctx;
      const profile = getProfile();
      tabs.forEach(tab => { tab.disabled = true; });
      const templateList = await all(api.listExamTemplates);
      ctx.setCurrent(null);
      app.classList.remove("is-auth");
      app.classList.add("is-setting-up");
      updateHUD();

      const slide = element("div", null, "ig-slide");
      const article = element("article", null, "ig-card pg-setup");
      const form = element("form", null, "pg-setup-form");

      const head = element("header", null, "pg-setup-head");
      const progress = element("ol", null, "pg-setup-steps");
      progress.setAttribute("aria-label", "Progresso da configuração");
      const stepMeta = [["Carreira", "Compass"], ["Edital", "FileText"], ["Meta", "Target"], ["Teste", "Zap"]];
      const stepItems = stepMeta.map(([label, icon]) => {
        const item = element("li", null, "ig-story");
        const ring = element("span", null, "ig-story__ring");
        const inner = element("span", null, "ig-story__inner");
        inner.append(setupIcon(icon));
        ring.append(inner);
        item.append(ring, element("span", label, "ig-story__lbl"));
        progress.append(item);
        return { item, inner, icon };
      });
      head.append(progress);

      const titles = [
        "Qual carreira você quer seguir?",
        "Qual edital você está mirando?",
        "Qual é sua meta de estudo?",
        "Vamos ao teste inicial?"
      ];
      const captions = [
        "Escolha uma área para ver os editais.",
        "Seu edital define os assuntos e a sequência inicial de revisão.",
        "Da próxima vez que abrir o Reels na fila ou no almoço, experimente fazer umas questões aqui.",
        "Responda a 10 questões para descobrir quais assuntos você precisa revisar."
      ];

      const stepLabel = element("p", null, "ig-prompt-tag");
      const title = element("h1");
      title.tabIndex = -1;
      const caption = element("p", null, "pg-setup-caption");
      const hero = element("div", null, "pg-setup-hero");
      const { BRAND_NAME, BRAND_SLOGAN } = root.Papiragram.brand;
      const brand = element("div", null, "pg-brand-lockup pg-setup-brand");
      brand.append(element("span", BRAND_NAME, "ig-wordmark-font pg-auth-wordmark"),
        element("p", BRAND_SLOGAN, "pg-brand-slogan"));
      hero.append(brand, stepLabel, title, caption);

      const options = element("fieldset", null, "pg-setup-options");
      const description = element("legend", null, "pg-setup-sr");
      options.append(description);

      const showAll = element("input");
      showAll.type = "checkbox";
      const allLabel = element("label", null, "pg-setup-filter");
      allLabel.append(showAll, element("span", "Ver todos os editais"));

      const empty = element("p", "Nenhum edital nesta carreira. Marque \"Ver todos os editais\" para continuar.", "pg-setup-empty");
      const errorStatus = element("p", null, "pg-setup-error");
      errorStatus.setAttribute("role", "status");

      const scrollBody = element("div", null, "pg-setup-scroll");
      scrollBody.append(hero, options, allLabel, empty, errorStatus);

      const footer = element("footer", null, "ig-post-foot pg-setup-actions");
      const back = element("button", null, "pg-setup-back");
      back.type = "button";
      back.append(setupIcon("ArrowLeft"), element("span", "Voltar"));
      back.addEventListener("click", () => {
        if (!isBusy() && step > 0) { step--; showStep(true); }
      });

      const submit = element("button", null, "ig-demo-btn pg-setup-next");
      submit.type = "submit";
      footer.append(back, submit);

      form.append(head, scrollBody, footer);
      article.append(form);
      slide.append(article);
      deck.replaceChildren(slide);

      let step = 0;
      const chosen = {
        career: profile.career_group || "",
        exam: profile.active_exam_template_id || "",
        goal: String(profile.daily_goal || 15)
      };
      const careers = [
        ["policial", "Policial", "PF, PRF, PC, PM e Delta", "ShieldCheck", null, null],
        ["tribunais", "Tribunais", "TJ, TRT, TRE, TRF e MP", "Landmark", null, null],
        ["fiscal", "Fiscal", "Receita, SEFAZ e ISS", "Calculator", null, null],
        ["geral", "Geral", "INSS, Bancos e Administrativos", "BookOpen", null, null]
      ];
      const goals = [
        ["5", "5 min/dia = 5 questões", "150 questões no mês para manter o ritmo", "Leaf", null, null],
        ["15", "12 min/dia = 15 questões", "450 questões no mês na fila ou no ônibus", "Target", null, "Recomendado"],
        ["30", "25 min/dia = 30 questões", "Meta de 900 questões em 30 dias", "Zap", null, null]
      ];
      const subjectsPreview = [
        ["Português", "Uso da crase, vírgula e concordância básica", "BookOpen"],
        ["Direito Constitucional", "Direitos fundamentais e garantias na Constituição", "Scale"],
        ["Direito Administrativo", "Poderes e atos da Administração Pública", "Landmark"]
      ];

      function renderOptions() {
        empty.hidden = true;
        allLabel.hidden = step !== 1 || chosen.career === "geral";
        options.dataset.step = String(step);
        if (step === 3) {
          const list = element("div", null, "pg-setup-preview-list");
          for (const [name, detail, icon] of subjectsPreview) {
            const row = element("div", null, "pg-setup-preview-item");
            const badge = element("span", null, "pg-setup-choice-badge");
            badge.append(setupIcon(icon));
            const copy = element("div", null, "pg-setup-choice-copy");
            copy.append(
              element("span", name, "pg-setup-choice-title"),
              element("span", detail, "pg-setup-choice-detail")
            );
            row.append(badge, copy);
            list.append(row);
          }
          const note = element("p", "São 10 questões rápidas. Se errar alguma, a gente explica na hora para você fixar.", "pg-setup-preview-note");
          options.replaceChildren(description, list, note);
          submit.disabled = false;
          return;
        }
        const key = ["career", "exam", "goal"][step];
        let choices = step === 0 ? careers : goals;
        if (step === 1) {
          choices = templateList
            .filter(item => showAll.checked || chosen.career === "geral" || item.career_group === chosen.career)
            .map(item => [
              item.id,
              item.title,
              careers.find(career => career[0] === item.career_group)?.[1] || "Edital",
              "FileText",
              "blue",
              null
            ]);
          if (!choices.some(choice => choice[0] === chosen.exam)) chosen.exam = choices[0]?.[0] || "";
          empty.hidden = choices.length > 0;
        }
        options.replaceChildren(
          description,
          ...choices.map(([value, label, detail, icon, tone, badge]) =>
            setupChoice(key, value, label, detail, icon, chosen[key] === value, tone, badge))
        );
        submit.disabled = !chosen[key];
      }

      function showStep(focus = false) {
        brand.hidden = step !== 0;
        stepLabel.textContent = "Etapa " + (step + 1) + " de " + stepItems.length;
        stepItems.forEach(({ item, inner, icon }, index) => {
          const state = index < step ? "done" : index === step ? "active" : "pending";
          item.dataset.state = state;
          if (index === step) item.setAttribute("aria-current", "step");
          else item.removeAttribute("aria-current");
          inner.replaceChildren(setupIcon(state === "done" ? "Check" : icon));
        });
        title.textContent = titles[step];
        caption.textContent = captions[step];
        description.textContent = stepMeta[step][0];
        submit.replaceChildren(
          document.createTextNode(step === 3 ? "Começar teste rápido" : "Continuar"),
          setupIcon("ArrowRight")
        );
        back.hidden = step === 0;
        errorStatus.textContent = "";
        renderOptions();
        scrollBody.scrollTop = 0;
        if (focus) title.focus({ preventScroll: true });
        if (!root.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
          for (const node of [hero, options]) {
            node.getAnimations().forEach(animation => animation.cancel());
            node.animate(
              [{ opacity: 0.7, transform: "translateY(8px)" }, { opacity: 1, transform: "translateY(0)" }],
              { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
            );
          }
        }
      }

      let autoAdvanceTimer;
      options.addEventListener("change", event => {
        const input = event.target;
        if (input.type !== "radio" || !input.checked) return;
        chosen[input.name] = input.value;
        submit.disabled = false;
        const choiceCard = input.closest(".pg-setup-choice");
        if (choiceCard && root.mhMotion?.pop) root.mhMotion.pop(choiceCard, "pop");
        if (step === 0 && input.name === "career") {
          clearTimeout(autoAdvanceTimer);
          autoAdvanceTimer = setTimeout(() => {
            if (step === 0 && !isBusy()) {
              step = 1;
              showStep(true);
            }
          }, 170);
        }
      });
      showAll.addEventListener("change", renderOptions);
      showStep();

      form.addEventListener("submit", async event => {
        event.preventDefault();
        if (isBusy() || submit.disabled) return;
        if (step < 3) {
          step++;
          showStep(true);
          return;
        }
        setBusy(true);
        const fields = [...form.elements];
        fields.forEach(field => { field.disabled = true; });
        submit.textContent = "Montando seu plano…";
        errorStatus.textContent = "";
        try {
          await api.setCareerGroup(chosen.career);
          const result = await api.updateOnboardingPreferences({
            examTemplateId: chosen.exam,
            dailyGoal: Number(chosen.goal)
          });
          if (!result.success) throw failure(result);
          Object.assign(profile, result, { career_group: chosen.career });
          await openFeed();
        } catch (error) {
          fields.forEach(field => { field.disabled = false; });
          showStep();
          errorStatus.textContent = error.status ? network : error.message;
        } finally { setBusy(false); }
      });
    }

    async function sequenceHistory(references) {
      const ids = [...new Set(references.flatMap(step => [step.card_id, step.reinforcement_card_id, step.bonus_card_id]).filter(Boolean))];
      const latest = new Map();
      if (!ids.length) return latest;
      const history = await ctx.api.listCardInteractions({ cardIds: ids, feedSource: "for_you", limit: 100 });
      for (const row of history) if (!latest.has(row.card_id)) latest.set(row.card_id, row);
      return latest;
    }

    async function restoreSequence(steps, state) {
      const references = steps.map(step => ({
        step_order: step.step_order,
        is_trap: step.is_trap,
        card_id: step.card.id,
        reinforcement_card_id: step.reinforcement_card?.id,
        bonus_card_id: step.bonus_card?.id
      }));
      const latest = steps.some(step => step.already_answered) ? await sequenceHistory(references) : new Map();
      state.outcomes = new Map();
      state.sequenceSteps = references;
      state.reinforcedSteps = new Set();
      for (const step of references) {
        const answer = latest.get(step.card_id);
        if (typeof answer?.is_correct === "boolean") state.outcomes.set(step.step_order, answer.is_correct);
        if (latest.has(step.reinforcement_card_id)) state.reinforcedSteps.add(step.step_order);
      }
      const undefeated = [1, 2, 3, 4, 5].every(s => state.outcomes.get(s) === true);
      const first = steps.find(step => !state.outcomes.has(step.step_order));
      let validationStep;
      if (state.outcomes.size) {
        const previous = steps.find(step => step.step_order === first?.step_order - 1);
        if (previous && state.outcomes.has(previous.step_order)) {
          const nextCard = state.outcomes.get(previous.step_order) === false ? previous.reinforcement_card
            : previous.step_order === 5 && undefeated ? previous.bonus_card : null;
          if (nextCard && state.outcomes.get(previous.step_order) === false) validationStep = first.step_order;
          if (nextCard && !latest.has(nextCard.id)) state.pending.push({
            card: nextCard,
            sandwich: true,
            reinforcesStep: state.outcomes.get(previous.step_order) === false ? previous.step_order : null
          });
        }
      }
      state.pending.push(...steps.filter(step => !state.outcomes.has(step.step_order)).map(step => ({
        card: step.card,
        step,
        sandwich: step.step_order === validationStep
      })));
      if (state.batch.cards === 0 && state.summaries.length === 0) {
        state.batch.cards = state.outcomes.size % 10;
        state.batch.questions = state.batch.cards;
        state.batch.correct = [...state.outcomes.values()].filter(Boolean).length;
      }
    }

    return { setup, setupFirstCard, restoreSequence };
  }

  const onboardingApi = Object.freeze({ createOnboarding, setupChoice });

  if (typeof module === "object" && module.exports) {
    module.exports = onboardingApi;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, { onboarding: onboardingApi });
  }
})(typeof window !== "undefined" ? window : globalThis);
