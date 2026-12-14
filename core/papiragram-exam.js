(function (root) {
  "use strict";

  function create({ host, api, analytics, charts, ui, dialog, richText, getDisciplines, getProfile, getCatalog, onClose, onOpenErrors, onPaywall, onOpenAuth, onReturnHub, isShellView = () => false, onScreenChange }) {
    const { element: el, button } = ui;
    const uiKit = root.Papiragram?.uiKit;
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
    let finalizing = false;
    let starting = false;
    let lastPersistedAt = 0;

    function notifyExamState() {
      const hasSaved = Boolean(engine.loadExamState(root.localStorage, account));
      const executing = Boolean(visible && viewActive && run);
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
      if (!viewActive) return;
      if (!run || !visible || root.document?.hidden || run.delivery) {
        run?.pause();
      } else {
        run.resume();
      }
      if (!run) return;

      const rem = run.remainingMs();
      if (timerText) {
        if (rem !== null) {
          timerText.textContent = engine.formatTime(Math.ceil(rem / 1000) * 1000);
          timerText.classList.toggle("is-urgent", rem <= 60000);
        } else {
          timerText.textContent = engine.formatTime(run.elapsed());
          timerText.classList.remove("is-urgent");
        }
      }
      if (rem !== null && rem <= 0 && !run.delivery && visible) {
        finish({ automatic: true });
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
      notifyExamState();
    }

    async function ensureCatalog() {
      if (typeof getCatalog === "function") {
        const external = await getCatalog().catch(() => null);
        if (external?.disciplines?.length) {
          catalog = external;
          return catalog;
        }
      }
      catalog = setupFactory.buildCatalogFallback(getDisciplines, root.Papiragram?.study);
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
      getProfile,
      onStart: (control, stock) => startExam(control, stock),
      onResumeSaved: saved => resumeSavedExam(saved),
      onDiscardSaved: () => {
        engine.clearExamState(root.localStorage, account);
        notifyExamState();
        renderSetup();
      },
      onOpenReport: openReport,
      onBackToFeed: () => onClose?.(),
      onOpenSharedToken: token => openShared(token),
      onDiscardShared: token => {
        sharedCtrl.clearSharedRun(root.localStorage, token);
        renderSetup();
      },
      onShareConfigLink: async ({ quantity, btn, setStatus }) => {
        if (btn?.disabled) return;
        const filters = setupCtrl.buildFilterPayload(config);
        const scoringRule = engine.computeAutoScoringRule(filters.bancas);
        const timerSeconds = config.timerMode === "manual"
          ? engine.computeExamTimerSeconds(null, "manual", config.manualMinutes)
          : 0;
        if (btn) btn.disabled = true;
        const published = await sharedCtrl.publishAndCopyLink(api, {
          ...filters,
          quantity,
          timerMode: config.timerMode,
          timerSeconds,
          scoringRule
        }, { onPaywall, setStatus });
        if (btn && btn.isConnected) btn.disabled = false;
        return published;
      }
    });

    const config = setupCtrl.createDefaultConfig();

    const reportCtrl = reportFactory.buildReportModule({
      ui,
      uiKit,
      charts,
      engine,
      richText,
      api,
      onPaywall,
      getProfile,
      getAnalytics: () => analytics,
      onBackToSetup: () => {
        renderSetup();
      },
      onOpenErrors: () => onOpenErrors?.(),
      onShareExamLink: async (examId, btn, setStatus) => {
        if (!sharedCtrl) return;
        if (btn) btn.disabled = true;
        const published = await sharedCtrl.publishAndCopyLink(api, { sourceExamId: examId }, { onPaywall, setStatus });
        if (btn && btn.isConnected) btn.disabled = false;
        return published;
      }
    });

    function renderSetup() {
      const returningFromLink = Boolean(sharedToken);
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
        catalog: catalog || setupFactory.buildCatalogFallback(getDisciplines, null),
        savedState,
        sharedDrafts: sharedCtrl.listSharedDrafts(root.localStorage),
        history,
        starting,
        embedded: isShellView()
      });
      if (returningFromLink && isShellView()) onReturnHub?.();
      if (history === null) loadHistory();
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
      const filters = setupCtrl.buildFilterPayload(config);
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
          ...filters,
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

    const questionView = root.Papiragram.examRunView.create({
      host, ui, uiKit, dialog, engine, richText, go, persistRun,
      onPause: () => {
        run.pause();
        persistRun(true);
        run = null;
        if (sharedToken && !isShellView()) onClose?.();
        else renderSetup();
      },
      onFinish: finish
    });

    function renderQuestion() {
      onScreenChange?.("run");
      timerText = questionView.render(run, { shared: Boolean(sharedToken), finalizing });
      if (!timer) timer = root.setInterval(syncClock, 250);
      notifyExamState();
      syncClock();
    }

    async function finish({ automatic = false } = {}) {
      if (!run || finalizing) return;
      const currentRun = run;
      const submission = run.beginDelivery({ automatic });
      if (!submission) return;
      finalizing = true;
      persistRun(true);
      questionView.closeSheets();
      renderQuestion();
      try {
        if (sharedToken) {
          const sharedSubmission = { ...submission, attemptId: run.exam.attemptId };
          const result = await api.submitSharedMockExam(sharedToken, sharedSubmission);
          if (currentRun !== run) return;
          if (!result?.success) {
            if (result?.code === "PRO_REQUIRED" && result.locked_preview) {
              if (sharedCtrl.savePendingSubmission(root.localStorage, sharedToken, sharedSubmission, result.locked_preview, currentRun.delivery.expired)) {
                sharedCtrl.clearSharedRun(root.localStorage, sharedToken);
              }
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
          history = null;
          report = { ...result.report, time_expired: currentRun.delivery.expired };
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
        report = { ...result.report, time_expired: currentRun.delivery.expired, template_title: result.report.template_title || templateTitle };
        run = null;
        history = null;
        analytics?.refresh?.();
        notifyExamState();
        if (visible) renderReport();
      } catch (_) {
        if (currentRun !== run) return;
        run.failDelivery();
        persistRun(true);
        finalizing = false;
        if (visible) renderQuestion();
      } finally {
        if (currentRun === run || !run) finalizing = false;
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
        expired: sharedCtrl.loadPendingSubmission(root.localStorage, sharedToken)?.expired,
        onUnlock: () => onPaywall?.("shared_mock_exam_result"),
        onRetry: getProfile?.()?.is_pro ? tryUnlockPendingShared : null,
        onLogin: () => onOpenAuth?.(),
        onBack: () => {
          if (isShellView()) renderSetup();
          else onClose?.();
        }
      });
    }

    async function tryUnlockPendingShared() {
      if (!sharedToken || !lockedPreview || finalizing) return;
      const token = sharedToken;
      const generation = requestGeneration;
      const pending = sharedCtrl.loadPendingSubmission(root.localStorage, token);
      if (!pending) return;
      finalizing = true;
      try {
        const result = await api.submitSharedMockExam(token, pending.submission);
        if (generation !== requestGeneration || token !== sharedToken) return;
        if (result?.success && result.report) {
          sharedCtrl.clearPendingSubmission(root.localStorage, token);
          lockedPreview = null;
          history = null;
          report = { ...result.report, time_expired: pending.expired };
          if (visible) renderReport();
          return true;
        }
      } catch (_) {} finally {
        if (generation === requestGeneration) finalizing = false;
      }
    }

    async function openShared(token) {
      const clean = sharedCtrl.parseSharedToken(token);
      if (!clean) return;
      const generation = ++requestGeneration;
      const stillOpen = () => visible && sharedToken === clean && generation === requestGeneration;
      if (run) { run.pause(); persistRun(true); }
      account = getProfile?.()?.user_id || account;
      starting = finalizing = false;
      onScreenChange?.("shared");
      sharedToken = clean;
      lockedPreview = null;
      report = null;
      run = null;
      visible = true;
      host.hidden = false;
      host.replaceChildren(el("p", "Abrindo simulado por link…", "pg-notebook-copy pg-exam-hist-empty"));
      const { pending, unlocked, saved } = await sharedCtrl.loadSharedAttempt(api, root.localStorage, clean);
      if (!stillOpen()) return;
      if (unlocked?.success && unlocked.report) {
        sharedCtrl.clearPendingSubmission(root.localStorage, clean);
        history = null;
        report = { ...unlocked.report, time_expired: pending.expired };
        renderReport();
        return;
      }
      lockedPreview = unlocked?.locked_preview || pending?.preview;
      if (lockedPreview) {
        renderLockedPreview();
        return;
      }
      if (saved) {
        run = engine.createRun(saved.exam, { initialState: saved });
        persistRun(true);
        renderQuestion();
        return;
      }

      try {
        const exam = await api.getSharedMockExam(clean);
        if (!stillOpen()) return;
        if (!exam?.success || !Array.isArray(exam.questions) || !exam.questions.length) {
          host.replaceChildren(
            el("p", "Esse link de simulado não foi encontrado ou não está mais disponível.", "pg-notebook-copy pg-exam-hist-empty"),
            button("Voltar", () => isShellView() ? renderSetup() : onClose?.(), true)
          );
          return;
        }
        run = engine.createRun({ ...exam, attemptId: sharedCtrl.newAttemptId() });
        persistRun(true);
        renderQuestion();
      } catch (_) {
        if (!stillOpen()) return;
        host.replaceChildren(
          el("p", "Não deu para abrir o simulado. Confira sua conexão.", "pg-notebook-copy pg-exam-hist-empty"),
          uiKit.actionButton({ label: "Tentar de novo", onClick: () => openShared(clean) }),
          uiKit.actionButton({ label: "Voltar", variant: "text", onClick: () => isShellView() ? renderSetup() : onClose?.() })
        );
      }
    }

    function renderReport(section = "summary") {
      if (!report) return;
      onScreenChange?.("report");
      notifyExamState();
      reportCtrl.render({ host, report, section });
      host.scrollTop = 0;
      host.querySelector("#pg-exam-tab-" + section)?.focus({ preventScroll: true });
    }

    async function openReport(id, section) {
      if (starting || finalizing || run) return;
      const user = account;
      const generation = ++requestGeneration;
      try {
        const result = await api.getMockExamHistory(id);
        if (user !== account || generation !== requestGeneration || !visible) return;
        if (!result.success) throw new Error("Relatório indisponível.");
        report = result.report;
        renderReport(section);
      } catch (_) {
        const status = host.querySelector(".pg-exam-start-status");
        if (user === account && generation === requestGeneration && visible && status) status.textContent = "Não deu para carregar esse resultado.";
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
      }
      if (!timer) timer = root.setInterval(syncClock, 250);
      syncClock();
      notifyExamState();
    }

    function close() {
      requestGeneration++;
      starting = false;
      if (run) {
        run.pause();
        persistRun(true);
      }
      visible = false;
      host.hidden = true;
      questionView.closeSheets();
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

    return { open, openShared, close, setViewActive, openLinks: setupCtrl.openLinks };
  }

  root.Papiragram = Object.assign(root.Papiragram || {}, { exam: Object.freeze({ create }) });
})(typeof window !== "undefined" ? window : globalThis);
