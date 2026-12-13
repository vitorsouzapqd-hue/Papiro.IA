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

  function create({ host, api, analytics, charts, ui, dialog, richText, getDisciplines, getProfile, getCatalog, onClose, onOpenErrors, onPaywall, onOpenUnbeaten, onOpenAuth }) {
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
    let mapOpen = false;
    let finishDialog = null;
    let lastPersistedAt = 0;

    function notifyExamState() {
      const hasSaved = Boolean(engine.loadExamState(root.localStorage, account));
      const executing = Boolean(visible && run);
      if (root.document?.body) {
        root.document.body.classList.toggle("is-exam-executing", executing);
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
        if (visible && !run && !report) renderSetup();
      } catch (_) {
        if (user !== account || !visible || run || report) return;
        history = [];
        renderSetup();
      }
    }

    const setupCtrl = setupFactory.buildSetupModule({
      ui,
      uiKit,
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
      timerText = null;
      mapOpen = false;
      notifyExamState();
      const savedState = engine.loadExamState(root.localStorage, account);
      setupCtrl.render({
        host,
        config,
        catalog: catalog || buildCatalogFallback(getDisciplines, null),
        savedState,
        history,
        starting,
        onConfigChanged: () => {}
      });
    }

    function resumeSavedExam(savedState) {
      if (!savedState?.exam?.id) return;
      run = engine.createRun(savedState.exam, { initialState: savedState });
      report = null;
      mapOpen = false;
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
            onPaywall?.(exam.trigger || "simulado");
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
          const msgEl = host.querySelector(".pg-exam-start-box [role='status']");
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
    }

    function textBlock(text) {
      const copy = el("div", null, "pg-exam-text");
      richText(copy, text || "");
      return copy;
    }

    function renderQuestion() {
      const { exam, index, answers } = run;
      const q = exam.questions[index];
      const count = exam.questions.length;
      const criterion = exam.scoring_rule || exam.criterion || "standard";
      const isMultiple = engine.isMultipleChoiceQuestion(q);

      const page = el("div", null, "pg-native-page pg-exam-run-page");

      const topBar = el("header", null, "pg-exam-run-topbar");
      const exitBtn = button("Sair", () => {
        run.pause();
        persistRun(true);
        run = null;
        renderSetup();
      });
      exitBtn.className = "pg-pill-btn";
      exitBtn.disabled = finalizing;

      const rem = run.remainingMs();
      timerText = el("time", engine.formatTime(rem !== null ? rem : run.elapsed()), "pg-exam-timer");
      timerText.setAttribute("aria-label", rem !== null ? "Tempo restante" : "Tempo decorrido");
      if (rem !== null && rem <= 60000) timerText.classList.add("is-urgent");

      const mapToggle = button("Mapa (" + number(index + 1) + "/" + number(count) + ")", () => {
        mapOpen = !mapOpen;
        mapGrid.hidden = !mapOpen;
        mapToggle.setAttribute("aria-expanded", String(mapOpen));
      });
      mapToggle.className = "pg-pill-btn";
      mapToggle.setAttribute("aria-expanded", String(mapOpen));

      topBar.append(exitBtn, timerText, mapToggle);
      page.append(topBar);

      const progress = el("progress", null, "pg-exam-progress");
      progress.max = count;
      progress.value = run.answered;
      progress.setAttribute("aria-label", "Questões respondidas de " + count);
      page.append(progress);

      const mapGrid = el("div", null, "pg-exam-jumps");
      mapGrid.hidden = !mapOpen;
      const jumpButtons = exam.questions.map((question, slot) => {
        const st = run.questionState(slot);
        const jump = button(String(slot + 1), () => {
          mapOpen = false;
          go(slot);
        });
        jump.className = "pg-pill-btn";
        jump.dataset.state = st;
        if (slot === index) jump.setAttribute("aria-current", "step");
        jump.setAttribute("aria-label", "Questão " + (slot + 1) + " · " +
          (st === "doubt" ? "dúvida" : st === "answered" ? "respondida" : "não respondida"));
        mapGrid.append(jump);
        return jump;
      });
      page.append(mapGrid);

      const qMetaRow = el("div", null, "pg-exam-q-meta");
      qMetaRow.append(el("small", [q.discipline, q.topic, q.banca].filter(Boolean).join(" · "), "pg-notebook-copy"));
      const doubtBtn = el("button", run.isDoubt(q.card_id) ? "Dúvida marcada" : "Marcar dúvida",
        "pg-pill-btn pg-exam-doubt-btn" + (run.isDoubt(q.card_id) ? " is-doubt" : ""));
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
      qMetaRow.append(doubtBtn);
      page.append(qMetaRow);

      const stemWrap = el("div", null, "pg-exam-stem-box");
      stemWrap.append(textBlock(q.enunciado));
      page.append(stemWrap);

      const options = el("div", null, "pg-exam-options");
      const optionRows = new Map();

      function syncMapStates() {
        const selected = answers.get(q.card_id);
        progress.value = run.answered;
        for (const [id, rowCtrl] of optionRows) {
          const pressed = selected ? selected.option_id === id : false;
          rowCtrl.btn.setAttribute("aria-pressed", String(pressed));
          if (rowCtrl.strikeBtn) {
            const struck = run.isStruck(q.card_id, id);
            rowCtrl.btn.classList.toggle("is-crossed-out", struck);
            rowCtrl.strikeBtn.setAttribute("aria-pressed", String(struck));
            rowCtrl.strikeBtn.textContent = struck ? "Desfazer" : "Riscar";
          }
        }
        exam.questions.forEach((_, slot) => {
          const st = run.questionState(slot);
          jumpButtons[slot].dataset.state = st;
          jumpButtons[slot].setAttribute("aria-label", "Questão " + (slot + 1) + " · " +
            (st === "doubt" ? "dúvida" : st === "answered" ? "respondida" : "não respondida"));
        });
      }

      function choose(optionId) {
        if (finalizing) return;
        run.choose(optionId, false);
        syncMapStates();
        persistRun(true);
      }

      for (const option of q.alternativas) {
        const line = el("div", null, "pg-exam-choice-line");
        const btn = button("", () => choose(option.id));
        btn.className = "ig-opt pg-exam-choice";
        btn.append(el("strong", option.id), textBlock(option.texto));

        let strikeBtn = null;
        if (isMultiple) {
          strikeBtn = el("button", "Riscar", "pg-exam-strike-btn");
          strikeBtn.type = "button";
          strikeBtn.setAttribute("aria-label", "Riscar alternativa " + option.id);
          strikeBtn.addEventListener("click", e => {
            e.stopPropagation();
            if (finalizing) return;
            run.toggleStrike(option.id);
            syncMapStates();
            persistRun(true);
          });
          line.append(btn, strikeBtn);
        } else {
          line.append(btn);
        }
        options.append(line);
        optionRows.set(option.id, { btn, strikeBtn });
      }

      if (criterion === "cebraspe") {
        const blankBtn = button("Deixar em branco", () => choose(null));
        blankBtn.className = "ig-opt pg-exam-blank-btn";
        options.append(blankBtn);
        optionRows.set(null, { btn: blankBtn, strikeBtn: null });
      }
      page.append(options);
      syncMapStates();

      const nav = el("div", null, "pg-exam-nav");
      const previous = button("Anterior", () => go(index - 1));
      previous.className = "pg-pill-btn";
      previous.disabled = index === 0 || finalizing;

      const next = button("Próxima", () => go(index + 1));
      next.className = "pg-pill-btn";
      next.disabled = index === count - 1 || finalizing;

      nav.append(previous, next);
      page.append(nav);

      const finishBtn = button(finalizing ? "Corrigindo…" : "Entregar simulado", confirmFinish, true);
      finishBtn.classList.add("pg-nf-apply");
      finishBtn.disabled = finalizing;
      page.append(finishBtn);

      statusMessage = el("p", null, "pg-notebook-copy");
      statusMessage.setAttribute("role", "status");
      page.append(statusMessage);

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
      const modal = dialog("pg-paywall pg-paywall-sheet pg-exam-dialog", "Entregar simulado");
      finishDialog = modal.root;
      const header = el("header", null, "pg-paywall-heading");
      modal.close.className = "pg-paywall-close";
      modal.close.textContent = "×";
      modal.close.setAttribute("aria-label", "Voltar à prova");
      header.append(el("h2", "Entregar simulado"), modal.close);

      const summaryLines = [
        number(run.answered) + " de " + number(total) + " respondidas",
        blanks ? number(blanks) + " em branco" : "Nenhuma em branco",
        doubtsCount ? number(doubtsCount) + " com dúvida marcada" : null
      ].filter(Boolean).join(" · ");

      const actions = el("div", null, "pg-exam-dialog-actions");
      actions.append(
        el("p", summaryLines),
        button("Continuar prova", () => modal.root.close()),
        button("Entregar simulado", () => { modal.root.close(); finish(); }, true)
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
      await ensureCatalog();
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
      if (visible && !run && !report) {
        await ensureCatalog();
        renderSetup();
      }
    });

    root.document?.addEventListener("papiragram:pro-activated", tryUnlockPendingShared);
    root.document?.addEventListener("mh-auth-changed", tryUnlockPendingShared);

    return { open, openShared, close };
  }

  root.Papiragram = Object.assign(root.Papiragram || {}, { exam: Object.freeze({ create }) });
})(typeof window !== "undefined" ? window : globalThis);
