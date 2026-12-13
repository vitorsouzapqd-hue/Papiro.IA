(function (root) {
  "use strict";

  function buildCatalogFallback(getDisciplines, study) {
    const rawDiscs = typeof getDisciplines === "function" ? getDisciplines() : [];
    const topics = study?.allTopics?.() || study?.topics?.() || [];
    const byDisc = new Map();
    const topicMap = new Map();

    for (const d of rawDiscs) {
      byDisc.set(d.id, {
        id: d.id,
        name: d.name || "Disciplina",
        topics: Array.isArray(d.topics)
          ? d.topics.map(t => {
              const item = { id: t.node_id || t.id, name: t.title || t.name || "Assunto", discipline_id: d.id };
              topicMap.set(item.id, item);
              return item;
            })
          : []
      });
    }

    for (const t of topics) {
      const id = t.node_id || t.id;
      const dId = t.discipline_id;
      if (!id || !dId) continue;
      if (!byDisc.has(dId)) {
        byDisc.set(dId, { id: dId, name: study?.node?.(dId)?.name || "Disciplina", topics: [] });
      }
      if (!topicMap.has(id)) {
        const item = { id, name: t.name || t.title || "Assunto", discipline_id: dId };
        topicMap.set(id, item);
        byDisc.get(dId).topics.push(item);
      }
    }

    return { disciplines: [...byDisc.values()], topicMap };
  }

  function create({ host, api, analytics, charts, ui, dialog, richText, getDisciplines, getProfile, getCatalog, onClose, onOpenErrors, onPaywall, onOpenUnbeaten, onOpenAuth, isShellView = () => false, onScreenChange }) {
    const { element: el, button } = ui;
    const uiKit = root.Papiragram?.uiKit;
    const ICONS = uiKit?.ICONS || {};
    const number = uiKit?.number || (v => String(v ?? 0));
    const engine = root.Papiragram.examEngine;
    const sharedCtrl = root.Papiragram.examShared;
    const setupFactory = root.Papiragram.examSetup;
    const reportFactory = root.Papiragram.examReport;

    let account = null;
    let visible = false;
    let viewActive = true;
    let requestGeneration = 0;
    let run = null;
    let report = null;
    let history = null;
    let catalog = null;
    let sharedToken = null;
    let lockedPreview = null;
    let timerText = null;
    let timer = null;
    let statusMessage = null;
    let finalizing = false;
    let starting = false;
    let mapSheet = null;
    let finishDialog = null;
    let lastPersistedAt = 0;

    function notifyExamState() {
      const hasSaved = Boolean(engine.loadExamState(root.localStorage, account));
      const executing = Boolean(visible && run);
      if (root.document?.body) {
        root.document.body.classList.toggle("is-exam-executing", executing && !isShellView());
      }
      root.dispatchEvent?.(new root.CustomEvent("papiragram:exam-state", {
        detail: { active: Boolean(visible), executing, hasSaved }
      }));
    }

    function persistRun(force = false) {
      if (!run) return;
      const now = Date.now();
      if (!force && now - lastPersistedAt < 3500) return;
      lastPersistedAt = now;
      if (sharedToken && sharedCtrl) {
        sharedCtrl.saveSharedRun(root.localStorage, sharedToken, run);
      } else {
        engine.saveExamState(root.localStorage, account, run);
      }
      notifyExamState();
    }

    function syncClock() {
      if (!viewActive) return;
      if (!run || !visible || root.document?.hidden || finalizing) {
        run?.pause();
      } else {
        run.resume();
      }
      if (!run) return;

      const rem = run.remainingMs();
      if (timerText) {
        if (rem !== null) {
          timerText.textContent = engine.formatTime(rem);
          timerText.classList.toggle("is-urgent", rem <= 60000);
        } else {
          timerText.textContent = engine.formatTime(run.elapsed());
          timerText.classList.remove("is-urgent");
        }
      }
      if (rem !== null && rem <= 0 && !finalizing && visible) {
        if (statusMessage) statusMessage.textContent = "Tempo esgotado! Entregando simulado…";
        finish();
        return;
      }
      if (visible && !finalizing) persistRun(false);
    }

    function setViewActive(active) {
      if (viewActive === active) return;
      viewActive = active;
      if (active) {
        syncClock();
      } else if (run && visible) {
        run.pause();
        persistRun(true);
      }
    }

    async function ensureCatalog() {
      if (typeof getCatalog === "function") {
        const external = await getCatalog().catch(() => null);
        if (external?.disciplines?.length) {
          catalog = external;
          return catalog;
        }
      }
      catalog = buildCatalogFallback(getDisciplines, root.Papiragram?.study);
      return catalog;
    }

    async function loadHistory() {
      const user = account;
      try {
        const result = await api.getMockExamHistory();
        if (user !== account) return;
        if (!result.success) throw new Error("Histórico indisponível.");
        history = result.items;
        if (visible && !run && !report && !sharedToken) setupCtrl.updateHistory(history);
      } catch (_) {
        if (user !== account || !visible || run || report) return;
        history = false;
        if (!sharedToken) setupCtrl.updateHistory(history);
      }
    }

    const setupCtrl = setupFactory.buildSetupModule({
      ui,
      uiKit,
      dialog,
      api,
      charts,
      engine,
      onStart: (control, stock) => startExam(control, stock),
      onResumeSaved: saved => resumeSavedExam(saved),
      onDiscardSaved: () => {
        engine.clearExamState(root.localStorage, account);
        notifyExamState();
        renderSetup();
      },
      onOpenReport: id => openReport(id),
      onBackToFeed: () => onClose?.(),
      onOpenUnbeaten: () => onOpenUnbeaten?.(),
      onOpenSharedToken: token => openShared(token),
      onShareConfigLink: async ({ quantity, btn, setStatus }) => {
        if (!sharedCtrl) return;
        await ensureCatalog();
        const filters = setupCtrl.buildFilterPayload(config, catalog);
        const scoringRule = engine.computeAutoScoringRule(filters.bancas);
        const timerSeconds = config.timerMode === "manual"
          ? engine.computeExamTimerSeconds(null, "manual", config.manualMinutes)
          : 0;
        if (btn) btn.disabled = true;
        await sharedCtrl.publishAndCopyLink(api, {
          disciplineIds: filters.disciplineIds,
          nodeIds: filters.nodeIds,
          bancas: filters.bancas,
          cognitiveTiers: filters.cognitiveTiers,
          sourceMode: filters.sourceMode,
          quantity,
          timerMode: config.timerMode,
          timerSeconds,
          scoringRule
        }, { onPaywall, setStatus });
        if (btn && btn.isConnected) btn.disabled = false;
      }
    });

    const config = setupCtrl.createDefaultConfig();

    const reportCtrl = reportFactory.buildReportModule({
      ui,
      uiKit,
      charts,
      engine,
      richText,
      getProfile,
      getAnalytics: () => analytics,
      onBackToSetup: () => {
        sharedToken = null;
        lockedPreview = null;
        report = null;
        renderSetup();
        loadHistory();
      },
      onOpenErrors: () => onOpenErrors?.(),
      onShareExamLink: async (examId, btn, setStatus) => {
        if (!sharedCtrl) return;
        if (btn) btn.disabled = true;
        await sharedCtrl.publishAndCopyLink(api, { sourceExamId: examId }, { onPaywall, setStatus });
        if (btn && btn.isConnected) btn.disabled = false;
      }
    });

    function renderSetup() {
      run = null;
      report = null;
      sharedToken = null;
      lockedPreview = null;
      timerText = null;
      onScreenChange?.("setup");
      notifyExamState();
      const savedState = engine.loadExamState(root.localStorage, account);
      setupCtrl.render({
        host,
        config,
        catalog: catalog || buildCatalogFallback(getDisciplines, null),
        savedState,
        history,
        starting,
        embedded: isShellView()
      });
    }

    function resumeSavedExam(savedState) {
      if (!savedState?.exam?.id) return;
      run = engine.createRun(savedState.exam, { initialState: savedState });
      report = null;
      renderQuestion();
      notifyExamState();
    }

    async function startExam(control, stock) {
      if (starting) return;
      const available = Math.max(0, Number(stock?.total || 0));
      if (available === 0) return;

      const user = account;
      const generation = ++requestGeneration;
      const filters = setupCtrl.buildFilterPayload(config, catalog);
      const effectiveQuantity = Math.max(1, Math.min(50, config.quantity, available));
      const scoringRule = engine.computeAutoScoringRule(filters.bancas);
      const timerSeconds = config.timerMode === "manual"
        ? engine.computeExamTimerSeconds(null, "manual", config.manualMinutes)
        : 0;

      starting = true;
      if (control) control.disabled = true;

      try {
        const exam = await api.startMockExam({
          mode: "custom",
          quantity: effectiveQuantity,
          criterion: scoringRule,
          scoringRule,
          disciplineIds: filters.disciplineIds,
          nodeIds: filters.nodeIds,
          bancas: filters.bancas,
          cognitiveTiers: filters.cognitiveTiers,
          sourceMode: filters.sourceMode,
          timerMode: config.timerMode,
          timerSeconds
        });
        if (user !== account || generation !== requestGeneration) return;
        if (!exam?.success) {
          if (exam?.code === "PRO_REQUIRED") {
            if (viewActive) onPaywall?.(exam.trigger || "simulado");
            return;
          }
          const reason = {
            NO_QUESTIONS: "Ainda não há questões aprovadas para essa seleção.",
            INVALID_CONFIG: "Confira os filtros escolhidos e tente de novo."
          };
          throw new Error(reason[exam?.code] || "Não foi possível iniciar o simulado agora.");
        }
        run = engine.createRun(exam);
        persistRun(true);
        if (visible) renderQuestion();
      } catch (error) {
        if (user === account && generation === requestGeneration && visible) {
          const msgEl = host.querySelector(".pg-exam-start-status");
          if (msgEl) msgEl.textContent = error.message || "Não deu para montar a prova.";
        }
      } finally {
        if (user === account && generation === requestGeneration) {
          starting = false;
          if (control && control.isConnected) control.disabled = false;
        }
      }
    }

    function go(next) {
      if (!run || finalizing) return;
      run.go(next);
      persistRun(true);
      renderQuestion();
      host.querySelector(".pg-exam-stem")?.focus({ preventScroll: true });
    }

    function openQuestionMap(trigger) {
      if (!run || mapSheet || finalizing) return;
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
      sheet.body.append(grid, legend);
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

    function renderQuestion() {
      onScreenChange?.("run");
      const { exam, index, answers } = run;
      const q = exam.questions[index];
      const count = exam.questions.length;
      const criterion = exam.scoring_rule || exam.criterion || "standard";
      const isMultiple = engine.isMultipleChoiceQuestion(q);

      const page = el("div", null, "pg-native-page pg-exam-run-page");

      const rem = run.remainingMs();
      timerText = el("time", engine.formatTime(rem !== null ? rem : run.elapsed()), "pg-exam-timer");
      timerText.setAttribute("aria-label", rem !== null ? "Tempo restante" : "Tempo decorrido");
      if (rem !== null && rem <= 60000) timerText.classList.add("is-urgent");

      const mapToggle = button(number(index + 1) + "/" + number(count), () => openQuestionMap(mapToggle));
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
        disabled: finalizing,
        onClick: confirmFinish
      }));

      const topBar = uiKit.nativeHeader({
        titleEl: timerText,
        leftAction: {
          ariaLabel: "Sair do simulado",
          icon: ICONS.chevronLeft?.(),
          disabled: finalizing,
          onClick: () => {
            run.pause();
            persistRun(true);
            run = null;
            renderSetup();
          }
        },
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
      doubtBtn.setAttribute("aria-pressed", String(run.isDoubt(q.card_id)));
      doubtBtn.addEventListener("click", () => {
        if (finalizing) return;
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
        if (finalizing) return;
        run.choose(optionId, false);
        syncMapStates();
        persistRun(true);
      }

      for (const option of q.alternativas) {
        if (isMultiple) {
          const line = el("div", null, "pg-exam-choice-line");
          const btn = button("", () => choose(option.id));
          btn.className = "ig-opt pg-exam-choice";
          const letter = el("span", option.id, "ig-opt__let");
          letter.id = "pg-exam-letter-" + optionRows.size;
          btn.append(letter, textBlock(option.texto));

          const strikeBtn = el("button", null, "pg-circle-btn pg-exam-strike-btn");
          strikeBtn.type = "button";
          strikeBtn.title = "Riscar alternativa";
          strikeBtn.setAttribute("aria-label", "Riscar alternativa");
          strikeBtn.setAttribute("aria-describedby", letter.id);
          strikeBtn.append(ICONS.scissors());
          strikeBtn.addEventListener("click", e => {
            e.stopPropagation();
            if (finalizing) return;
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
          btn.append(el("span", option.texto || option.id));
          options.append(btn);
          optionRows.set(option.id, { btn, strikeBtn: null });
        }
      }

      stage.append(options);

      if (criterion === "cebraspe") {
        const blankBtn = button("Deixar em branco", () => choose(null));
        blankBtn.className = "ig-opt pg-exam-blank-btn";
        stage.append(blankBtn);
        optionRows.set(null, { btn: blankBtn, strikeBtn: null });
      }

      statusMessage = el("p", null, "pg-exam-status");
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
        label: finalizing ? "Corrigindo…" : last ? "Finalizar e entregar" : "Próxima",
        variant: "primary",
        fullWidth: false,
        disabled: finalizing,
        onClick: last ? confirmFinish : () => go(index + 1)
      });
      nav.append(previous, next);
      footer.append(nav);
      page.append(footer);

      host.replaceChildren(page);
      host.scrollTop = 0;
      notifyExamState();
      syncClock();
    }

    function confirmFinish() {
      if (finalizing || !run || finishDialog) return;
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

      const backBtn = uiKit.actionButton({ label: "Continuar prova", variant: "text", onClick: () => sheet.close() });
      const submitBtn = uiKit.actionButton({ label: "Entregar simulado", variant: "primary", onClick: () => { sheet.close(); finish(); } });
      sheet.footer.append(backBtn, submitBtn);
      sheet.open();
    }

    async function finish() {
      if (!run || finalizing) return;
      const currentRun = run;
      const submission = run.submission();
      finalizing = true;
      mapSheet?.close();
      finishDialog?.close();
      renderQuestion();
      if (statusMessage) statusMessage.textContent = "Salvando e corrigindo seu simulado…";
      try {
        if (sharedToken) {
          const result = await api.submitSharedMockExam(sharedToken, submission);
          if (currentRun !== run) return;
          if (!result?.success) {
            if (result?.code === "PRO_REQUIRED" && result.locked_preview) {
              sharedCtrl?.clearSharedRun(root.localStorage, sharedToken);
              sharedCtrl?.savePendingSubmission(root.localStorage, sharedToken, submission, result.locked_preview);
              lockedPreview = result.locked_preview;
              run = null;
              notifyExamState();
              if (visible) {
                renderLockedPreview();
                onPaywall?.(result.trigger || "shared_mock_exam_result");
              }
              return;
            }
            throw new Error("Não deu para corrigir o simulado compartilhado. Tente de novo.");
          }
          sharedCtrl?.clearSharedRun(root.localStorage, sharedToken);
          sharedCtrl?.clearPendingSubmission(root.localStorage, sharedToken);
          lockedPreview = null;
          report = result.report;
          run = null;
          notifyExamState();
          if (visible) renderReport();
          return;
        }
        const result = await api.finishMockExam(run.exam.id, submission);
        if (currentRun !== run) return;
        if (!result?.success) throw new Error("Não deu para entregar o simulado. Confira a conexão e tente de novo.");
        engine.clearExamState(root.localStorage, account);
        const templateTitle = analytics?.getSnapshot()?.edital_overview?.template_title;
        report = { ...result.report, template_title: result.report.template_title || templateTitle };
        run = null;
        history = null;
        analytics?.refresh?.();
        notifyExamState();
        if (visible) renderReport();
      } catch (error) {
        if (currentRun !== run) return;
        finalizing = false;
        if (visible) {
          renderQuestion();
          if (statusMessage) statusMessage.textContent = error.message || "Confira sua conexão e tente enviar de novo.";
        }
      } finally {
        if (currentRun === run || !run) {
          finalizing = false;
          syncClock();
        }
      }
    }

    function renderLockedPreview() {
      if (!lockedPreview) return;
      onScreenChange?.("report");
      notifyExamState();
      reportCtrl.renderLockedSharedPreview({
        host,
        preview: lockedPreview,
        isLoggedIn: Boolean(getProfile?.()?.user_id || root.mhSync?.getSessionUserId?.()),
        onUnlock: () => onPaywall?.("shared_mock_exam_result"),
        onLogin: () => onOpenAuth?.(),
        onBack: () => {
          sharedToken = null;
          lockedPreview = null;
          onClose?.();
        }
      });
    }

    async function tryUnlockPendingShared() {
      if (!sharedToken || !sharedCtrl) return;
      const pending = sharedCtrl.loadPendingSubmission(root.localStorage, sharedToken);
      if (!pending) return;
      try {
        const result = await api.submitSharedMockExam(sharedToken, pending.submission);
        if (result?.success && result.report) {
          sharedCtrl.clearPendingSubmission(root.localStorage, sharedToken);
          lockedPreview = null;
          report = result.report;
          if (visible) renderReport();
        }
      } catch (_) {}
    }

    async function openShared(token) {
      const clean = String(token || "").trim().toLowerCase();
      if (!clean) return;
      onScreenChange?.("shared");
      sharedToken = clean;
      lockedPreview = null;
      report = null;
      run = null;
      visible = true;
      host.hidden = false;
      const pending = sharedCtrl?.loadPendingSubmission(root.localStorage, clean);
      if (pending) {
        try {
          const unlocked = await api.submitSharedMockExam(clean, pending.submission);
          if (unlocked?.success && unlocked.report) {
            sharedCtrl.clearPendingSubmission(root.localStorage, clean);
            report = unlocked.report;
            renderReport();
            return;
          }
          if (unlocked?.code === "PRO_REQUIRED" && unlocked.locked_preview) {
            lockedPreview = unlocked.locked_preview;
            renderLockedPreview();
            return;
          }
        } catch (_) {}
      }

      const savedShared = sharedCtrl?.loadSharedRun(root.localStorage, clean);
      if (savedShared) {
        run = engine.createRun(savedShared.exam, { initialState: savedShared });
        renderQuestion();
        if (!timer) timer = root.setInterval(syncClock, 250);
        syncClock();
        notifyExamState();
        return;
      }

      host.replaceChildren(el("p", "Carregando simulado compartilhado…", "pg-notebook-copy pg-exam-hist-empty"));
      try {
        const exam = await api.getSharedMockExam(clean);
        if (!exam?.success || !Array.isArray(exam.questions) || !exam.questions.length) {
          host.replaceChildren(
            el("p", "Esse link de simulado não foi encontrado ou não está mais disponível.", "pg-notebook-copy pg-exam-hist-empty"),
            button("Voltar", () => { sharedToken = null; onClose?.(); }, true)
          );
          return;
        }
        run = engine.createRun(exam);
        persistRun(true);
        renderQuestion();
        if (!timer) timer = root.setInterval(syncClock, 250);
        syncClock();
        notifyExamState();
      } catch (_) {
        host.replaceChildren(el("p", "Não foi possível abrir o simulado compartilhado agora.", "pg-notebook-copy pg-exam-hist-empty"));
      }
    }

    function renderReport() {
      if (!report) return;
      onScreenChange?.("report");
      notifyExamState();
      reportCtrl.render({ host, report, activeFilter: "all", expandedCardId: null });
      host.scrollTop = 0;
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
        if (user === account && generation === requestGeneration && visible && statusMessage) {
          statusMessage.textContent = "Não deu para carregar esse resultado.";
        }
      }
    }

    async function open(user, { resume = false } = {}) {
      if (user !== account) {
        account = user;
        requestGeneration++;
        run = report = history = null;
        starting = finalizing = false;
      }
      visible = true;
      host.hidden = false;
      if (!host.firstChild) host.append(el("p", "Carregando simulado…", "pg-exam-hist-empty"));
      await ensureCatalog();
      if (!visible) return;
      const saved = !run && !report ? engine.loadExamState(root.localStorage, account) : null;
      if (resume && saved) {
        resumeSavedExam(saved);
      } else if (run) {
        renderQuestion();
      } else if (report) {
        renderReport();
      } else {
        renderSetup();
        loadHistory();
      }
      if (!timer) timer = root.setInterval(syncClock, 250);
      syncClock();
      notifyExamState();
    }

    function close() {
      if (run) {
        run.pause();
        persistRun(true);
      }
      visible = false;
      host.hidden = true;
      mapSheet?.close();
      finishDialog?.close();
      root.clearInterval(timer);
      timer = null;
      notifyExamState();
    }

    root.document?.addEventListener("visibilitychange", () => {
      syncClock();
      if (root.document.hidden && run) persistRun(true);
    });
    root.addEventListener?.("pagehide", () => {
      if (run) {
        run.pause();
        persistRun(true);
      }
    });
    root.addEventListener?.("papiragram:analytics-updated", async () => {
      if (visible && !run && !report && !sharedToken && !catalog?.disciplines?.length) {
        await ensureCatalog();
        if (visible && !run && !report && !sharedToken) renderSetup();
      }
    });

    root.document?.addEventListener("papiragram:pro-activated", tryUnlockPendingShared);
    root.document?.addEventListener("mh-auth-changed", tryUnlockPendingShared);

    return { open, openShared, close, setViewActive };
  }

  root.Papiragram = Object.assign(root.Papiragram || {}, { exam: Object.freeze({ create }) });
})(typeof window !== "undefined" ? window : globalThis);
