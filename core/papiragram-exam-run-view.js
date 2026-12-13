(function (root) {
  "use strict";

  function create({ host, ui, uiKit, dialog, engine, richText, go, persistRun, onPause, onFinish }) {
    const { element: el, button } = ui;
    const { ICONS, number } = uiKit;
    let mapSheet = null;
    let finishDialog = null;

    function openQuestionMap(run, trigger) {
      if (mapSheet) return;
      const labels = { unanswered: "Em branco", answered: "Respondida", doubt: "Com dúvida" };
      const grid = el("div", null, "pg-exam-jumps");
      const legend = el("ul", null, "pg-exam-map-legend");
      for (const [state, label] of [["current", "Atual"], ...Object.entries(labels)]) {
        const item = el("li", label);
        item.dataset.state = state;
        legend.append(item);
      }
      const sheet = uiKit.bottomSheet({
        mode: "dialog",
        title: "Mapa de questões",
        closeLabel: "Voltar à prova",
        className: "pg-filter-sheet pg-exam-map-sheet",
        onClose: () => {
          mapSheet = null;
          trigger.setAttribute("aria-expanded", "false");
        }
      });
      let currentButton;
      run.exam.questions.forEach((_, index) => {
        const state = run.questionState(index);
        const jump = button(number(index + 1), () => {
          sheet.close();
          go(index);
        });
        jump.className = "pg-exam-jump-btn";
        jump.dataset.state = state;
        jump.setAttribute("aria-label", "Questão " + number(index + 1) + ", " + labels[state].toLowerCase());
        if (index === run.index) {
          jump.setAttribute("aria-current", "step");
          currentButton = jump;
        }
        grid.append(jump);
      });
      const summary = el("p", number(run.answered) + " respondidas · " +
        number(run.exam.questions.length - run.answered) + " em branco · " + number(run.doubts.size) + " dúvidas",
      "pg-exam-inline-note");
      sheet.body.append(summary, grid, legend);
      mapSheet = sheet;
      trigger.setAttribute("aria-expanded", "true");
      sheet.open();
      currentButton?.focus();
    }

    function textBlock(text) {
      const copy = el("div", null, "pg-exam-text");
      richText(copy, text || "");
      return copy;
    }

    function render(run, { shared, finalizing }) {
      const { exam, index, answers } = run;
      const q = exam.questions[index];
      const count = exam.questions.length;
      const frozen = Boolean(run.delivery);
      const isMultiple = engine.isMultipleChoiceQuestion(q);

      const page = el("div", null, "pg-native-page pg-exam-run-page");

      const rem = run.remainingMs();
      const timerText = el("time", engine.formatTime(rem !== null ? Math.ceil(rem / 1000) * 1000 : run.elapsed()), "pg-exam-timer");
      timerText.setAttribute("aria-label", rem !== null ? "Tempo restante" : "Tempo decorrido");
      if (rem !== null && rem <= 60000) timerText.classList.add("is-urgent");

      const mapToggle = button(number(index + 1) + "/" + number(count), () => openQuestionMap(run, mapToggle));
      mapToggle.className = "pg-exam-map-btn";
      mapToggle.setAttribute("aria-label", "Abrir mapa de questões (" + number(index + 1) + " de " + number(count) + ")");
      mapToggle.setAttribute("aria-haspopup", "dialog");
      mapToggle.setAttribute("aria-expanded", "false");
      mapToggle.disabled = finalizing;

      const headerTools = el("div", null, "pg-exam-header-actions");
      headerTools.append(mapToggle, uiKit.actionButton({
        label: "Entregar",
        variant: "secondary",
        className: "pg-exam-header-submit",
        disabled: frozen,
        onClick: () => confirmFinish(run)
      }));

      const topBar = uiKit.nativeHeader({
        titleEl: timerText,
        leftNode: uiKit.actionButton({
          label: shared ? "Sair" : "Pausar",
          variant: "text",
          icon: !shared ? uiKit.ICONS?.chevronLeft?.() : null,
          disabled: finalizing,
          onClick: onPause
        }),
        rightNode: headerTools,
        className: "pg-exam-run-topbar"
      });
      topBar.lastChild?.classList?.add("pg-exam-map-slot");
      page.append(topBar);

      const progressTrack = el("div", null, "pg-exam-progress-track");
      progressTrack.setAttribute("role", "progressbar");
      progressTrack.setAttribute("aria-valuemin", "0");
      progressTrack.setAttribute("aria-valuemax", String(count));
      progressTrack.setAttribute("aria-valuenow", String(run.answered));
      progressTrack.setAttribute("aria-label", "Questões respondidas de " + count);
      const progressFill = el("div", null, "pg-exam-progress-fill");
      progressFill.style.width = (count ? Math.round((run.answered / count) * 100) : 0) + "%";
      progressTrack.append(progressFill);
      page.append(progressTrack);

      const stage = el("div", null, "pg-exam-stage");

      const qHead = el("div", null, "ig-prompt-row pg-exam-q-head");
      const qBadge = el("span", "Questão " + number(index + 1) + " de " + number(count), "ig-prompt-tag");
      const doubtBtn = el("button", run.isDoubt(q.card_id) ? "Dúvida marcada" : "Marcar dúvida",
        "pg-exam-doubt-btn" + (run.isDoubt(q.card_id) ? " is-doubt" : ""));
      doubtBtn.type = "button";
      doubtBtn.disabled = frozen;
      doubtBtn.setAttribute("aria-pressed", String(run.isDoubt(q.card_id)));
      doubtBtn.addEventListener("click", () => {
        if (frozen) return;
        const active = run.toggleDoubt(q.card_id);
        doubtBtn.textContent = active ? "Dúvida marcada" : "Marcar dúvida";
        doubtBtn.classList.toggle("is-doubt", active);
        doubtBtn.setAttribute("aria-pressed", String(active));
        syncMapStates();
        persistRun(true);
      });
      qHead.append(qBadge, doubtBtn);
      stage.append(qHead);

      const stemWrap = el("div", null, "ig-question-text pg-exam-stem");
      stemWrap.tabIndex = -1;
      richText(stemWrap, q.enunciado || "");
      stage.append(stemWrap);

      const options = el("div", null, isMultiple ? "ig-options pg-exam-options" : "ig-options ig-options--bin pg-exam-options");
      const optionRows = new Map();

      function syncMapStates() {
        const selected = answers.get(q.card_id);
        blankBtn.disabled = frozen || selected?.option_id == null;
        progressTrack.setAttribute("aria-valuenow", String(run.answered));
        progressFill.style.width = (count ? Math.round((run.answered / count) * 100) : 0) + "%";
        for (const [id, rowCtrl] of optionRows) {
          const pressed = selected ? selected.option_id === id : false;
          rowCtrl.btn.setAttribute("aria-pressed", String(pressed));
          rowCtrl.btn.classList.toggle("is-selected", pressed);
          if (rowCtrl.strikeBtn) {
            const struck = run.isStruck(q.card_id, id);
            rowCtrl.btn.classList.toggle("is-crossed-out", struck);
            rowCtrl.strikeBtn.setAttribute("aria-pressed", String(struck));
          }
        }
      }

      function choose(optionId) {
        if (frozen) return;
        run.choose(optionId, false);
        syncMapStates();
        persistRun(true);
      }

      for (const option of q.alternativas) {
        if (isMultiple) {
          const line = el("div", null, "pg-exam-choice-line");
          const btn = button("", () => choose(option.id));
          btn.className = "ig-opt pg-exam-choice";
          btn.disabled = frozen;
          const letter = el("span", option.id, "ig-opt__let");
          letter.id = "pg-exam-letter-" + optionRows.size;
          btn.append(letter, textBlock(option.texto));

          const strikeBtn = el("button", null, "pg-circle-btn pg-exam-strike-btn");
          strikeBtn.type = "button";
          strikeBtn.disabled = frozen;
          strikeBtn.title = "Riscar alternativa";
          strikeBtn.setAttribute("aria-label", "Riscar alternativa");
          strikeBtn.setAttribute("aria-describedby", letter.id);
          strikeBtn.append(ICONS.scissors());
          strikeBtn.addEventListener("click", e => {
            e.stopPropagation();
            if (frozen) return;
            run.toggleStrike(option.id);
            syncMapStates();
            persistRun(true);
          });
          line.append(btn, strikeBtn);
          options.append(line);
          optionRows.set(option.id, { btn, strikeBtn });
        } else {
          const btn = button("", () => choose(option.id));
          btn.className = "ig-opt ig-opt--bin pg-exam-choice";
          btn.disabled = frozen;
          btn.append(el("span", option.texto || option.id));
          options.append(btn);
          optionRows.set(option.id, { btn, strikeBtn: null });
        }
      }

      stage.append(options);

      const blankBtn = uiKit.actionButton({
        label: "Limpar resposta",
        variant: "text",
        disabled: frozen,
        onClick: () => choose(null)
      });
      stage.append(blankBtn);
      let notice = "";
      if (run.delivery?.expired) notice = "Tempo esgotado.";
      if (finalizing) notice = [notice, "Entregando simulado…"].filter(Boolean).join(" ");
      if (run.delivery?.failed) notice = [notice, "Não deu para entregar. Suas respostas estão salvas."].filter(Boolean).join(" ");
      const statusMessage = el("p", notice, "pg-exam-status");
      statusMessage.setAttribute("role", "status");
      stage.append(statusMessage);
      page.append(stage);
      syncMapStates();

      const footer = el("footer", null, "pg-exam-run-footer");
      const nav = el("div", null, "pg-exam-nav");
      const previous = uiKit.actionButton({
        label: "Anterior",
        variant: "secondary",
        disabled: index === 0 || finalizing,
        onClick: () => go(index - 1)
      });
      const last = index === count - 1;
      const next = uiKit.actionButton({
        label: run.delivery?.failed ? "Tentar enviar novamente" : finalizing ? "Corrigindo…" : last ? "Finalizar e entregar" : "Próxima",
        variant: "primary",
        fullWidth: false,
        disabled: finalizing,
        onClick: run.delivery?.failed ? () => onFinish() : last ? () => confirmFinish(run) : () => go(index + 1)
      });
      nav.append(previous, next);
      footer.append(nav);
      page.append(footer);

      host.replaceChildren(page);
      host.scrollTop = 0;
      return timerText;
    }

    function confirmFinish(run) {
      if (run.delivery || finishDialog) return;
      const total = run.exam.questions.length;
      const blanks = total - run.answered;
      const doubtsCount = run.doubts.size;
      const modal = dialog("pg-sheet pg-filter-sheet", "Entregar simulado");
      const sheet = uiKit.bottomSheet({
        mode: "dialog",
        dialogEl: modal.root,
        closeButton: modal.close,
        className: "pg-filter-sheet",
        bodyClassName: "pg-filter-body pg-exam-confirm-body",
        title: "Entregar simulado",
        closeLabel: "Voltar à prova",
        onClose: () => { finishDialog = null; }
      });
      finishDialog = sheet;

      const rows = [
        ["Respondidas", number(run.answered) + " de " + number(total)],
        ["Em branco", blanks ? number(blanks) : "Nenhuma"],
        ["Dúvidas marcadas", doubtsCount ? number(doubtsCount) : "Nenhuma"]
      ];
      for (const [label, val] of rows) {
        const row = el("div", null, "pg-insight-row");
        row.append(el("span", label, "pg-insight-label"), el("strong", val, "pg-insight-val"));
        sheet.body.append(row);
      }

      const firstBlank = run.exam.questions.findIndex(q => run.answers.get(q.card_id)?.option_id == null);
      const firstDoubt = run.exam.questions.findIndex(q => run.isDoubt(q.card_id));
      const pending = firstBlank >= 0 ? firstBlank : firstDoubt;
      const backBtn = uiKit.actionButton({
        label: firstBlank >= 0 ? "Ir à primeira em branco" : firstDoubt >= 0 ? "Ir à primeira dúvida" : "Continuar prova",
        variant: "text",
        onClick: () => {
          sheet.close();
          if (pending >= 0) go(pending);
        }
      });
      const submitBtn = uiKit.actionButton({ label: "Entregar simulado", variant: "primary", onClick: () => { sheet.close(); onFinish(); } });
      sheet.footer.append(backBtn, submitBtn);
      sheet.open();
    }

    return {
      render,
      closeSheets() {
        mapSheet?.close();
        finishDialog?.close();
      }
    };
  }

  root.Papiragram = Object.assign(root.Papiragram || {}, { examRunView: Object.freeze({ create }) });
})(typeof window !== "undefined" ? window : globalThis);
