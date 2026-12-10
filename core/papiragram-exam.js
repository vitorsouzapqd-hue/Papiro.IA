(function (root) {
  "use strict";

  const labels = { edital: "Simulado do Edital", blind_spots: "Simulado de Pontos Cegos", disciplines: "Simulado por Disciplina" };
  const criteria = { standard: "Padrão (1 ponto por acerto)", cebraspe: "Cebraspe (1 errada anula 1 certa)" };
  const help = {
    edital: "P1 tem mais peso, seguida de P2 e P3.",
    blind_spots: "Prioriza tópicos em risco e pontos cegos. Se faltarem questões, completa com o edital.",
    disciplines: "Escolha quais disciplinas do edital entram na prova."
  };

  function create({ host, api, analytics, charts, ui, dialog, richText, getDisciplines, getProfile }) {
    const { element: el, button } = ui;
    const { createRun, score, formatTime } = root.Papiragram.examEngine;
    const configuration = { mode: "edital", quantity: 10, criterion: "standard", disciplines: new Set() };
    let account = null;
    let visible = false;
    let requestGeneration = 0;
    let run = null;
    let report = null;
    let history = null;
    let historySlot = null;
    let selectionSlot = null;
    let message = null;
    let timerText = null;
    let timer = null;
    let finalizing = false;
    let starting = false;
    let finishDialog = null;

    function card(title) {
      const section = el("section", null, "pg-progress-card pg-exam-card");
      if (title) section.append(el("h2", title));
      return section;
    }

    function action(label, handler, primary = false) {
      const control = button(label, handler, primary);
      if (!primary) control.className = "pg-pill-btn";
      return control;
    }

    function select(label, options, value, onChange) {
      const field = el("label", label);
      const input = el("select", null, "pg-notebook-select");
      for (const [id, text] of options) {
        const entry = el("option", text);
        entry.value = id;
        input.append(entry);
      }
      input.value = value;
      input.addEventListener("change", () => onChange(input.value));
      field.append(input);
      return field;
    }

    function replace(...content) {
      host.replaceChildren(...content);
      host.scrollTop = 0;
    }

    function status() {
      message = el("p", null, "pg-notebook-copy");
      message.setAttribute("role", "status");
      return message;
    }

    function syncClock() {
      if (!run || !visible || document.hidden || finalizing) run?.pause();
      else run.resume();
      if (timerText && run) timerText.textContent = formatTime(run.elapsed());
    }

    function renderDisciplines() {
      if (!selectionSlot) return;
      const disciplines = getDisciplines();
      if (!configuration.disciplines.size && disciplines.length) {
        const cycleApi = root.Papiragram?.cycle;
        const active = cycleApi
          ? cycleApi.resolveActiveIds(disciplines, disciplines.map(d => d.id), getProfile?.()?.user_id)
          : disciplines.map(d => d.id);
        active.forEach(id => configuration.disciplines.add(id));
      }
      const legend = el("legend", "Disciplinas");
      selectionSlot.replaceChildren(legend);
      for (const { id, name } of disciplines) {
        const label = el("label");
        const check = el("input");
        check.type = "checkbox";
        check.checked = configuration.disciplines.has(id);
        check.addEventListener("change", () => {
          if (check.checked) configuration.disciplines.add(id);
          else configuration.disciplines.delete(id);
        });
        label.append(check, el("span", name));
        selectionSlot.append(label);
      }
      if (!disciplines.length) selectionSlot.append(el("p", "O edital ainda não tem disciplinas disponíveis.", "pg-notebook-copy"));
    }

    function renderHistory() {
      if (!historySlot) return;
      historySlot.replaceChildren(el("h2", "Evolução nos simulados"));
      if (!history) {
        historySlot.append(el("p", "Buscando seu histórico…", "pg-notebook-copy"));
        return;
      }
      if (!history.length) {
        historySlot.append(el("p", "Seu primeiro simulado concluído aparece aqui.", "pg-notebook-copy"));
        return;
      }
      if (history.length > 1) {
        historySlot.append(charts.renderTrendSparkline([...history].reverse().map(item => ({
          questions_answered: item.total, accuracy_pct: item.utilization_pct
        })), { days: history.length }));
      }
      for (const item of history) {
        const date = new Date(item.finished_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
        const text = labels[item.mode] + " · " + date + " · " + charts.percent(item.utilization_pct);
        historySlot.append(action(text, () => openReport(item.id)));
      }
    }

    async function loadHistory() {
      const user = account;
      try {
        const result = await api.getMockExamHistory();
        if (user !== account) return;
        if (!result.success) throw new Error("Histórico indisponível.");
        history = result.items;
        if (visible && !run && !report) renderHistory();
      } catch (_) {
        if (user !== account || !visible || !historySlot || run || report) return;
        historySlot.replaceChildren(el("h2", "Evolução nos simulados"),
          action("Tentar carregar histórico", loadHistory));
      }
    }

    function renderSetup() {
      run = null;
      report = null;
      timerText = null;
      const settings = card("Monte sua prova");
      const fields = el("div", null, "pg-exam-fields");
      selectionSlot = el("fieldset", null, "pg-exam-disciplines");
      selectionSlot.hidden = configuration.mode !== "disciplines";
      const copy = el("p", help[configuration.mode], "pg-notebook-copy");
      fields.append(
        select("Montagem", Object.entries(labels), configuration.mode, value => {
          configuration.mode = value;
          copy.textContent = help[value];
          selectionSlot.hidden = value !== "disciplines";
        }),
        select("Quantidade de questões", [10, 20, 30].map(n => [n, String(n)]), configuration.quantity,
          value => { configuration.quantity = Number(value); }),
        select("Critério de correção", Object.entries(criteria), configuration.criterion,
          value => { configuration.criterion = value; })
      );
      const start = action("Iniciar simulado", () => startExam(start), true);
      start.disabled = starting;
      settings.append(fields, copy, selectionSlot, start, status());
      historySlot = card();
      replace(el("h1", "Simulado"), settings, historySlot);
      renderDisciplines();
      renderHistory();
    }

    async function startExam(control) {
      if (starting) return;
      const disciplines = getDisciplines().filter(d => configuration.disciplines.has(d.id)).map(d => d.id);
      if (configuration.mode === "disciplines" && !disciplines.length) {
        message.textContent = "Escolha pelo menos uma disciplina.";
        return;
      }
      const user = account;
      const requested = configuration.quantity;
      const generation = ++requestGeneration;
      starting = true;
      control.disabled = true;
      message.textContent = "Montando sua prova…";
      try {
        const exam = await api.startMockExam({ ...configuration, disciplines });
        if (user !== account || generation !== requestGeneration) return;
        if (!exam.success) {
          const reason = {
            NO_QUESTIONS: "Ainda não há questões aprovadas para essa seleção.",
            NO_EXAM_TEMPLATE: "Escolha um edital ativo para montar a prova.",
            INVALID_CONFIG: "Confira as escolhas e tente de novo."
          };
          throw new Error(reason[exam.code] || "O simulado não abriu. Tente de novo.");
        }
        run = createRun(exam);
        if (visible) {
          renderQuestion();
          if (exam.questions.length < requested) {
            message.textContent = "A prova foi montada com " + exam.questions.length + " questões disponíveis.";
          }
        }
      } catch (error) {
        if (user === account && generation === requestGeneration && visible) message.textContent = error.message || "Não deu para montar a prova.";
      } finally {
        if (user === account && generation === requestGeneration) {
          starting = false;
          control.disabled = false;
          if (!run && visible && control.isConnected === false) renderSetup();
        }
      }
    }

    function go(next) {
      if (!run || finalizing) return;
      run.go(next);
      renderQuestion();
    }

    function renderQuestion() {
      const { exam, index, answers } = run;
      const q = exam.questions[index];
      const count = exam.questions.length;
      const overview = card();
      overview.classList.add("pg-exam-overview");
      const masthead = el("div", null, "pg-exam-nav");
      timerText = el("time", formatTime(run.elapsed()), "pg-exam-timer");
      timerText.setAttribute("aria-label", "Tempo ativo de prova");
      masthead.append(el("strong", "Questão " + (index + 1) + " de " + count), timerText);
      const progress = el("progress", null, "pg-exam-progress");
      progress.max = count;
      progress.value = answers.size;
      progress.setAttribute("aria-label", "Questões marcadas de " + count);
      const jumps = el("div", null, "pg-exam-jumps");
      const jumpButtons = exam.questions.map((question, slot) => {
        const jump = action(String(slot + 1), () => go(slot));
        if (slot === index) jump.setAttribute("aria-current", "step");
        jumps.append(jump);
        return jump;
      });
      overview.append(masthead, progress, jumps);

      const problem = card(q.topic);
      const options = el("div", null, "pg-exam-options");
      const optionButtons = new Map();
      function choose(optionId) {
        if (finalizing) return;
        run.choose(optionId, Boolean(analytics?.afterCarousel(q.concept_key)));
        markChoices();
      }
      for (const option of q.alternativas) {
        const btn = action("", () => choose(option.id));
        btn.className = "ig-opt pg-exam-choice";
        btn.append(el("strong", option.id), textBlock(option.texto));
        options.append(btn);
        optionButtons.set(option.id, btn);
      }
      if (exam.criterion === "cebraspe") {
        const blank = action("Deixar em branco", () => choose(null));
        options.append(blank);
        optionButtons.set(null, blank);
      }
      function markChoices() {
        const selected = answers.get(q.card_id);
        progress.value = answers.size;
        for (const [id, control] of optionButtons) control.setAttribute("aria-pressed", String(selected?.option_id === id));
        exam.questions.forEach((question, slot) => {
          const answer = answers.get(question.card_id);
          const state = !answer ? "pendente" : answer.option_id === null ? "em branco" : "respondida";
          jumpButtons[slot].setAttribute("aria-label", "Questão " + (slot + 1) + " · " + state);
          jumpButtons[slot].dataset.answered = String(Boolean(answer));
        });
      }
      markChoices();
      problem.append(el("small", [q.discipline, q.banca].filter(Boolean).join(" · "), "pg-notebook-copy"), textBlock(q.enunciado), options);

      const previous = action("Anterior", () => go(index - 1));
      const next = action("Próxima", () => go(index + 1));
      previous.disabled = index === 0 || finalizing;
      next.disabled = index === count - 1 || finalizing;
      const end = action(finalizing ? "Corrigindo…" : "Encerrar prova", confirmFinish, true);
      end.disabled = finalizing;
      const nav = el("div", null, "pg-exam-nav");
      nav.append(previous, next);
      replace(overview, problem, nav, end, status());
      syncClock();
    }

    function textBlock(text) {
      const copy = el("div", null, "pg-exam-text");
      richText(copy, text || "");
      return copy;
    }

    function confirmFinish() {
      if (finalizing || !run || finishDialog) return;
      const blanks = run.exam.questions.length - run.answered;
      if (run.exam.criterion === "standard" && blanks) {
        message.textContent = "Responda às " + blanks + " questões restantes antes de encerrar.";
        return;
      }
      const modal = dialog("pg-paywall pg-paywall-sheet pg-exam-dialog", "Encerrar simulado");
      finishDialog = modal.root;
      const header = el("header", null, "pg-paywall-heading");
      modal.close.className = "pg-paywall-close";
      modal.close.textContent = "×";
      modal.close.setAttribute("aria-label", "Voltar à prova");
      header.append(el("h2", "Encerrar simulado"), modal.close);
      const actions = el("div", null, "pg-exam-dialog-actions");
      actions.append(
        el("p", blanks ? blanks + " em branco. As respostas serão enviadas para correção." : "Suas respostas serão enviadas para correção."),
        action("Continuar prova", () => modal.root.close()),
        action("Entregar prova", () => { modal.root.close(); finish(); }, true)
      );
      modal.root.append(header, actions);
      modal.root.addEventListener("close", () => { finishDialog = null; }, { once: true });
      modal.root.showModal();
    }

    async function finish() {
      if (!run || finalizing) return;
      const currentRun = run;
      const submission = run.submission();
      finalizing = true;
      renderQuestion();
      message.textContent = "Salvando suas respostas…";
      try {
        const result = await api.finishMockExam(run.exam.id, submission);
        if (currentRun !== run) return;
        if (!result.success) throw new Error("Não deu para entregar a prova. Confira as respostas e tente de novo.");
        const templateTitle = analytics?.getSnapshot()?.edital_overview?.template_title;
        report = { ...result.report, template_title: result.report.template_title || templateTitle };
        const completed = report;
        api.getMockExamHistory(completed.id).then(saved => {
          if (report === completed && saved.success && saved.report?.template_title) report.template_title = saved.report.template_title;
        }).catch(() => {});
        run = null;
        history = null;
        analytics?.refresh();
        if (visible) renderReport();
      } catch (error) {
        if (currentRun !== run) return;
        finalizing = false;
        if (visible) {
          renderQuestion();
          message.textContent = error.message || "Confira sua conexão e tente enviar de novo.";
        }
      } finally {
        if (currentRun === run || !run) {
          finalizing = false;
          syncClock();
        }
      }
    }

    function breakdown(questions, field, key, title) {
      const section = card(title);
      const groups = new Map();
      for (const question of questions) {
        const id = question[key] || question[field];
        if (!groups.has(id)) groups.set(id, []);
        groups.get(id).push(question);
      }
      for (const group of groups.values()) {
        const { correct, incorrect, blank } = score(group, report.criterion);
        const row = el("div", null, "pg-progress-node");
        row.append(el("strong", group[0][field]), el("small",
          correct + " certas · " + incorrect + " erradas · " + blank + " em branco", "pg-notebook-copy"));
        const logged = group.filter(question => question.logged_error).map(question => questions.indexOf(question) + 1);
        if (logged.length) row.append(el("small", "Caderno de Erros · " +
          (logged.length === 1 ? "questão " : "questões ") + logged.join(", "), "pg-notebook-copy"));
        section.append(row);
      }
      return section;
    }

    function renderReport() {
      const { total, score_raw: raw, score_net: net, criterion, questions } = report;
      const details = card("Nota e tempo");
      details.append(charts.renderDonutGauge(report.utilization_pct, { label: "Aproveitamento" }),
        el("strong", "Nota bruta · " + raw + "/" + total));
      if (criterion === "cebraspe") details.append(el("strong", "Nota líquida · " + net + "/" + total));
      details.append(el("p", report.correct + " certas · " + report.incorrect + " erradas · " + report.blank + " em branco", "pg-notebook-copy"),
        el("p", "Tempo ativo · " + formatTime(report.elapsed_ms) + " · Média por questão · " + formatTime(report.avg_ms), "pg-notebook-copy"));
      const review = card("Gabarito comentado");
      const errors = questions.filter(q => q.logged_error).length;
      review.append(el("p", errors + (errors === 1 ? " questão enviada ao Caderno de Erros." : " questões enviadas ao Caderno de Erros."), "pg-notebook-copy"),
        action("Revisar gabarito comentado", () => renderReview(0), true));
      const back = action("Voltar aos simulados", () => { renderSetup(); loadHistory(); });
      const stories = root.Papiragram.storyTemplates;
      const feedback = el("p", "", "pg-notebook-copy");
      feedback.setAttribute("role", "status");
      details.append(action("Compartilhar resultado", () => stories.share(
        stories.extractExam(report, analytics?.getSnapshot()?.summary || getProfile?.()), text => { feedback.textContent = text; }
      )), feedback);
      replace(el("h1", "Resultado do simulado"), details, review,
        breakdown(questions, "discipline", "discipline_id", "Por disciplina"),
        breakdown(questions, "topic", "node_id", "Por tópico"), back);
    }

    function renderReview(index) {
      const q = report.questions[index];
      const problem = card(q.topic);
      problem.append(el("small", q.discipline, "pg-notebook-copy"), textBlock(q.enunciado));
      for (const option of q.alternativas) {
        const isCorrect = q.gabarito === option.id;
        const wasSelected = q.selected_option === option.id;
        const result = isCorrect ? " · Gabarito" : "";
        const chosen = wasSelected ? " · Sua resposta" : "";
        const row = el("div", null, "pg-progress-node");
        row.append(el("strong", option.id + result + chosen), textBlock(option.texto));
        problem.append(row);
      }
      if (q.selected_option === null) problem.append(el("p", "Questão em branco", "pg-notebook-copy"));
      if (q.logged_error) problem.append(el("p", "Enviada ao Caderno de Erros", "pg-notebook-copy"));
      const commentary = card("Comentário");
      commentary.append(textBlock(q.comentario || "Comentário indisponível."));
      if (q.ponto_chave) commentary.append(textBlock(q.ponto_chave));
      const nav = el("div", null, "pg-exam-nav");
      const previous = action("Anterior", () => renderReview(index - 1));
      previous.disabled = index === 0;
      const next = action("Próxima", () => renderReview(index + 1));
      next.disabled = index === report.questions.length - 1;
      nav.append(previous, next);
      replace(el("h1", "Questão " + (index + 1) + " de " + report.questions.length), problem, commentary, nav,
        action("Voltar ao resultado", renderReport));
    }

    async function openReport(id) {
      if (starting || finalizing || run) return;
      const user = account;
      const generation = ++requestGeneration;
      try {
        const result = await api.getMockExamHistory(id);
        if (user !== account || generation !== requestGeneration || !visible) return;
        if (!result.success) throw new Error("Relatório indisponível.");
        report = result.report;
        renderReport();
      } catch (_) {
        if (user === account && generation === requestGeneration && visible) message.textContent = "Não deu para carregar esse resultado.";
      }
    }

    function open(user) {
      if (user !== account) {
        account = user;
        requestGeneration++;
        run = report = history = null;
        starting = finalizing = false;
        configuration.disciplines.clear();
      }
      visible = true;
      host.hidden = false;
      if (run) renderQuestion();
      else if (report) renderReport();
      else { renderSetup(); loadHistory(); }
      if (!timer) timer = root.setInterval(syncClock, 250);
      syncClock();
    }

    function close() {
      visible = false;
      host.hidden = true;
      finishDialog?.close();
      root.clearInterval(timer);
      timer = null;
      syncClock();
    }

    document.addEventListener("visibilitychange", syncClock);
    root.addEventListener("papiragram:analytics-updated", () => {
      if (visible && !run && !report) renderDisciplines();
    });

    return { open, close };
  }

  root.Papiragram = Object.assign(root.Papiragram || {}, { exam: Object.freeze({ create }) });
})(window);
