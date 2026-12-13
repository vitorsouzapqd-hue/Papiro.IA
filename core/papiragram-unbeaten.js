(function (root) {
  "use strict";

  function create({ host, api, ui, richText, getProfile, getDisciplines, onScreenChange, onRecordsChange, onPaywall }) {
    const { element: el, button } = ui;
    const uiKit = root.Papiragram?.uiKit;
    const number = uiKit?.number || (v => String(v ?? 0));
    const BANCAS = ["TODAS", "PAPIRAGRAM", "CEBRASPE", "FGV", "FCC"];

    let visible = false;
    let selectedDisciplineId = null;
    let selectedBanca = "TODAS";
    let records = [];
    let generalBest = 0;
    let recordsLoaded = false;
    let session = null;
    let currentCard = null;
    let feedback = null;
    let endedSummary = null;
    let selectedOption = null;
    let busy = false;
    let statusMsg = "";
    let generation = 0;
    let opener = null;
    let filterSheet = null;
    let filterSheetRefresh = null;

    const scopeKey = (discId = selectedDisciplineId) => discId || "ALL";
    const scopeRecord = (discId = selectedDisciplineId) => records.find(r => r.scope_key === scopeKey(discId));
    const scopeLabel = (discId = selectedDisciplineId) => {
      if (!discId) return "Todas as matérias";
      const disc = (getDisciplines?.() || []).find(d => d.id === discId);
      return disc?.name || "Matéria selecionada";
    };
    const streakText = count => number(count) + (count === 1 ? " acerto seguido" : " acertos seguidos");

    async function loadRecords() {
      if (typeof api.getUnbeatenRecords !== "function") return { generalBest, records };
      const opening = generation;
      try {
        const res = await api.getUnbeatenRecords();
        if (opening !== generation) return { generalBest, records };
        if (res?.success) {
          records = Array.isArray(res.records) ? res.records : [];
          generalBest = Number(res.general_best_streak || 0);
          recordsLoaded = true;
          onRecordsChange?.({ generalBest, records });
          filterSheetRefresh?.();
        }
      } catch (_) {}
      return { generalBest, records };
    }

    function makeHeader(title, rightNode = null, running = false) {
      return uiKit.nativeHeader({
        title,
        leftNode: uiKit.actionButton({
          label: running ? "Sair" : "Voltar",
          variant: "text",
          icon: uiKit.ICONS?.chevronLeft?.(),
          disabled: busy,
          onClick: running ? requestExit : returnToTrain
        }),
        rightNode,
        className: running ? "pg-unbeaten-run-topbar" : ""
      });
    }

    function returnToTrain() {
      const prevOpener = opener;
      visible = false;
      session = currentCard = feedback = endedSummary = selectedOption = null;
      statusMsg = "";
      host.hidden = true;
      host.replaceChildren();
      onScreenChange?.("idle");
      loadRecords();
      if (prevOpener?.isConnected) prevOpener.focus?.({ preventScroll: true });
    }

    function changeFilters() {
      const disc = selectedDisciplineId;
      const banca = selectedBanca;
      const prevOpener = opener;
      returnToTrain();
      openFilters({ disciplineId: disc, banca, opener: prevOpener });
    }

    async function exitRun() {
      if (!session || busy) return;
      busy = true;
      const active = session;
      try {
        const result = await api.abortUnbeatenRun(active.id);
        if (!result?.success) throw new Error();
        if (session === active && visible) returnToTrain();
      } catch (_) {
        if (session === active) {
          statusMsg = "Não deu para encerrar a corrida. Tente sair de novo.";
          if (visible) renderQuestion();
        }
      } finally {
        if (session === active || !session) busy = false;
        if (session === active && visible) renderQuestion();
      }
    }

    function requestExit() {
      if (!session || busy) return;
      if (session.currentStreak < 2) {
        exitRun();
        return;
      }
      const sheet = uiKit.bottomSheet({
        mode: "dialog",
        title: "Sair da corrida?",
        subtitle: "A corrida termina aqui. Seu recorde fica salvo.",
        closeLabel: "Continuar corrida"
      });
      sheet.footer.append(
        uiKit.actionButton({ label: "Continuar corrida", variant: "text", onClick: () => sheet.close() }),
        uiKit.actionButton({ label: "Sair da corrida", variant: "primary", onClick: () => { sheet.close(); exitRun(); } })
      );
      sheet.open();
    }

    function shareStory(label, data, statusEl) {
      const trigger = uiKit.actionButton({
        label,
        variant: "text",
        onClick: () => root.Papiragram?.storyTemplates?.openUnbeatenPreview?.(
          data, getProfile?.() || {}, trigger, message => { statusEl.textContent = message; }
        )
      });
      return trigger;
    }

    function recordRow(label, value) {
      const row = el("div", null, "pg-insight-row");
      row.append(el("span", label, "pg-insight-label"), el("strong", value, "pg-insight-val"));
      return row;
    }

    function closeFilterSheet() {
      if (!filterSheet) return;
      const activeSheet = filterSheet;
      filterSheet = null;
      filterSheetRefresh = null;
      activeSheet.close();
    }

    function openFilters({ disciplineId = null, banca = "TODAS", opener: triggerEl = null, initialStatus = "" } = {}) {
      closeFilterSheet();
      selectedDisciplineId = disciplineId || null;
      const board = String(banca || "").toUpperCase();
      selectedBanca = BANCAS.includes(board) ? board : "TODAS";
      if (triggerEl) opener = triggerEl;
      statusMsg = initialStatus || "";

      const sheet = uiKit.bottomSheet({
        mode: "dialog",
        className: "pg-unbeaten-filter-sheet",
        title: "Sequência Invicta",
        subtitle: "Acertou, segue. Errou uma, encerra.",
        padded: true,
        onClose: () => {
          if (filterSheet === sheet) {
            filterSheet = null;
            filterSheetRefresh = null;
          }
        }
      });

      const metricsWrap = el("section", null, "pg-unbeaten-metrics");
      const discWrap = el("div", null, "pg-exam-filter-block");
      discWrap.append(el("h3", "Matéria", "pg-exam-block-title"));
      const select = el("select", null, "pg-sim-select");
      select.setAttribute("aria-label", "Selecionar matéria");
      const allOpt = el("option", "Todas");
      allOpt.value = "";
      select.append(allOpt);
      for (const d of (getDisciplines?.() || [])) {
        const opt = el("option", d.name);
        opt.value = d.id;
        select.append(opt);
      }
      select.value = selectedDisciplineId || "";
      select.addEventListener("change", () => {
        if (busy) return;
        selectedDisciplineId = select.value || null;
        statusMsg = "";
        refreshSheet();
      });
      discWrap.append(select);

      const bancaWrap = el("div", null, "pg-exam-filter-block");
      bancaWrap.append(el("h3", "Banca (opcional)", "pg-exam-block-title"));
      const chips = uiKit.chipBar({
        items: BANCAS.map(b => ({ id: b, label: b === "TODAS" ? "Todas" : b === "PAPIRAGRAM" ? "Papiragram" : b })),
        value: selectedBanca,
        ariaLabel: "Filtrar por banca",
        flush: true,
        onSelect: b => {
          if (busy) return;
          selectedBanca = b;
          statusMsg = "";
          chips.sync(selectedBanca);
          refreshSheet();
        }
      });
      bancaWrap.append(chips);

      const statusEl = el("p", statusMsg, "pg-exam-status");
      statusEl.setAttribute("role", "status");

      const startBtn = uiKit.actionButton({
        label: "Iniciar Sequência Invicta",
        variant: "primary",
        onClick: () => startRun({ fromSheet: sheet })
      });

      function refreshSheet() {
        const scope = scopeRecord(selectedDisciplineId);
        const scopeBest = selectedDisciplineId ? (scope?.best_streak ?? 0) : generalBest;
        const nodes = [
          ...(selectedDisciplineId ? [recordRow("Recorde na matéria", streakText(scopeBest))] : []),
          recordRow("Recorde geral", streakText(generalBest)),
          recordRow("Última corrida", scope ? streakText(scope.last_streak) : "—"),
          recordRow("Total de corridas", number(scope?.total_runs ?? 0))
        ];
        if (scopeBest > 0) {
          const shareStatus = el("p", null, "pg-exam-status");
          shareStatus.setAttribute("role", "status");
          nodes.push(shareStory("Compartilhar recorde", {
            streak: scopeBest,
            bestStreak: scopeBest,
            generalBest,
            scopeLabel: scopeLabel(selectedDisciplineId)
          }, shareStatus), shareStatus);
        }
        metricsWrap.replaceChildren(...nodes);
        select.disabled = busy;
        statusEl.textContent = statusMsg;
        startBtn.disabled = busy;
        startBtn.textContent = busy ? "Preparando…" : "Iniciar Sequência Invicta";
      }

      sheet.body.append(discWrap, bancaWrap, metricsWrap, statusEl);
      sheet.footer.append(startBtn);
      filterSheet = sheet;
      filterSheetRefresh = refreshSheet;
      refreshSheet();
      sheet.open();
      loadRecords();
    }

    async function startRun({ event = null, fromSheet = null } = {}) {
      if (busy) return;
      opener = event?.currentTarget || opener;
      const opening = generation;
      busy = true;
      visible = true;
      statusMsg = "";
      if (fromSheet) filterSheetRefresh?.();
      try {
        const res = await api.startUnbeatenRun({
          disciplineId: selectedDisciplineId,
          banca: selectedBanca === "TODAS" ? null : selectedBanca
        });
        if (opening !== generation) {
          if (res?.success) api.abortUnbeatenRun?.(res.session_id)?.catch?.(() => {});
          return;
        }
        if (!res?.success) {
          busy = false;
          if (res?.code === "DAILY_LIMIT_REACHED") {
            statusMsg = "Você atingiu o limite diário de 15 cards no plano Grátis.";
            if (fromSheet) closeFilterSheet();
            visible = false;
            host.hidden = true;
            onScreenChange?.("idle");
            onPaywall?.("daily_limit");
            return;
          }
          statusMsg = res?.code === "NO_QUESTIONS"
            ? "Não encontramos questões objetivas para esse recorte."
            : "Não foi possível iniciar agora. Tente de novo.";
          if (fromSheet && filterSheet === fromSheet) {
            visible = false;
            filterSheetRefresh?.();
          } else {
            visible = false;
            host.hidden = true;
            onScreenChange?.("idle");
            openFilters({ disciplineId: selectedDisciplineId, banca: selectedBanca, initialStatus: statusMsg });
          }
          return;
        }
        closeFilterSheet();
        host.hidden = false;
        session = {
          id: res.session_id,
          currentStreak: Number(res.current_streak || 0),
          bestStreak: Number(res.best_streak || 0),
          generalBest: Number(res.general_best_streak || 0),
          dailyRemaining: res.daily_remaining,
          newRecord: false
        };
        currentCard = res.card;
        feedback = null;
        endedSummary = null;
        selectedOption = null;
        busy = false;
        renderQuestion();
      } catch (_) {
        if (opening !== generation) return;
        busy = false;
        statusMsg = "Não deu para iniciar a corrida. Confira sua conexão e tente de novo.";
        if (fromSheet && filterSheet === fromSheet) {
          visible = false;
          filterSheetRefresh?.();
        } else {
          visible = false;
          host.hidden = true;
          onScreenChange?.("idle");
          openFilters({ disciplineId: selectedDisciplineId, banca: selectedBanca, initialStatus: statusMsg });
        }
      } finally {
        if (opening === generation) busy = false;
      }
    }

    function renderQuestion() {
      if (endedSummary) {
        renderEndScreen();
        return;
      }
      onScreenChange?.("run");
      const q = currentCard;
      const isBinary = q.formato === "certo_errado" || (Array.isArray(q.alternativas) && q.alternativas.length === 2);
      const page = el("div", null, "pg-native-page pg-exam-run-page");
      const streakBadge = el("span", number(session.currentStreak) + " seguidas", "pg-unbeaten-score");
      page.append(makeHeader("Sequência Invicta", streakBadge, true));

      const stage = el("div", null, "pg-exam-stage");
      const qHead = el("div", null, "ig-prompt-row pg-exam-q-head");
      const recPill = el("span", "Recorde: " + number(session.bestStreak), "ig-prompt-tag");
      qHead.append(recPill);
      if (session.dailyRemaining != null) {
        qHead.append(el("span", "Restam " + number(session.dailyRemaining) + " hoje", "ig-topic-pill"));
      }
      stage.append(qHead);

      const stem = el("div", null, "ig-question-text pg-exam-stem");
      richText(stem, q.enunciado || "");
      stage.append(stem);

      const options = el("div", null, isBinary ? "ig-options ig-options--bin pg-exam-options" : "ig-options pg-exam-options");
      for (const opt of (q.alternativas || [])) {
        const isChosen = selectedOption === opt.id;
        const isRight = feedback && feedback.gabarito === opt.id;
        const isWrongChosen = feedback && isChosen && !feedback.is_correct;
        const baseCls = isBinary ? "ig-opt ig-opt--bin pg-exam-choice" : "ig-opt pg-exam-choice";
        const cls = baseCls + (isRight ? " ig-opt--right" : isWrongChosen ? " ig-opt--wrong" : "");
        const btn = button("", () => submitAnswer(opt.id));
        btn.className = cls;
        btn.disabled = busy || Boolean(feedback);
        btn.setAttribute("aria-pressed", String(isChosen));
        if (isBinary) {
          btn.append(el("span", opt.texto || opt.id));
        } else {
          const optTxt = el("div", null, "pg-exam-text");
          richText(optTxt, opt.texto || "");
          btn.append(el("span", opt.id, "ig-opt__let"), optTxt);
        }
        options.append(btn);
      }
      stage.append(options);

      if (feedback) {
        const fbBox = el("div", null, "ig-comment pg-unbeaten-feedback");
        const verdict = el("div",
          (feedback.is_correct ? "Acertou · Gabarito " : "Errou · Gabarito ") + feedback.gabarito +
          (feedback.new_record ? " · Novo recorde!" : ""),
          "ig-comment__verdict " + (feedback.is_correct ? "ig-comment__verdict--ok" : "ig-comment__verdict--err")
        );
        fbBox.append(verdict);
        const comm = el("div", null, "pg-exam-text");
        richText(comm, feedback.comentario || "Sem comentário.");
        fbBox.append(comm);
        if (feedback.normative_basis?.excerpt) {
          const basis = el("div", null, "pg-exam-review-basis");
          if (feedback.normative_basis.ref) basis.append(el("strong", feedback.normative_basis.ref));
          const ex = el("div", null, "pg-exam-text");
          richText(ex, feedback.normative_basis.excerpt);
          basis.append(ex);
          fbBox.append(basis);
        }
        if (feedback.ponto_chave) {
          const tip = el("div", null, "ig-comment__tip");
          richText(tip, feedback.ponto_chave);
          fbBox.append(tip);
        }
        stage.append(fbBox);
      }

      if (statusMsg) {
        const st = el("p", statusMsg, "pg-exam-status");
        st.setAttribute("role", "status");
        stage.append(st);
      }
      page.append(stage);

      if (feedback) {
        const footer = el("footer", null, "pg-exam-run-footer");
        const nextBtn = uiKit.actionButton({
          label: "Próxima questão",
          variant: "primary",
          onClick: () => {
            currentCard = feedback.next_card;
            feedback = null;
            selectedOption = null;
            renderQuestion();
          }
        });
        footer.append(nextBtn);
        page.append(footer);
      }

      host.replaceChildren(page);
      host.scrollTop = 0;
    }

    async function submitAnswer(optionId) {
      if (busy || !session || !currentCard || feedback) return;
      const active = session;
      busy = true;
      selectedOption = optionId;
      statusMsg = "";
      renderQuestion();
      try {
        const res = await api.submitUnbeatenAnswer({
          sessionId: session.id,
          cardId: currentCard.id,
          selectedOption: optionId
        });
        if (session !== active || !visible) return;
        if (!res?.success) {
          if (res?.ended_reason === "daily_limit") {
            endedSummary = {
              reason: res.ended_reason,
              newRecord: session.newRecord,
              streak: Number(res.current_streak ?? session.currentStreak),
              bestStreak: Number(res.best_streak ?? session.bestStreak),
              generalBest: Number(res.general_best_streak ?? session.generalBest),
              lastCard: null,
              lastFeedback: null
            };
            busy = false;
            loadRecords();
            renderEndScreen();
            return;
          }
          busy = false;
          statusMsg = "Não foi possível registrar essa resposta.";
          selectedOption = null;
          renderQuestion();
          return;
        }

        session.newRecord ||= Boolean(res.new_record) || Number(res.general_best_streak) > session.generalBest;
        session.currentStreak = Number(res.current_streak ?? session.currentStreak);
        session.bestStreak = Number(res.best_streak ?? session.bestStreak);
        session.generalBest = Number(res.general_best_streak ?? session.generalBest);
        session.dailyRemaining = res.daily_remaining;
        generalBest = session.generalBest;

        if (res.ended) {
          endedSummary = {
            reason: res.ended_reason,
            streak: session.currentStreak,
            bestStreak: session.bestStreak,
            generalBest: session.generalBest,
            newRecord: session.newRecord,
            lastCard: currentCard,
            lastFeedback: res.feedback || null,
            selectedOption: optionId
          };
          busy = false;
          loadRecords();
          renderEndScreen();
          return;
        }

        feedback = {
          is_correct: true,
          new_record: Boolean(res.new_record),
          next_card: res.next_card,
          ...(res.feedback || {})
        };
        busy = false;
        renderQuestion();
      } catch (_) {
        if (session !== active || !visible) return;
        busy = false;
        statusMsg = "Conexão instável. Tente enviar novamente.";
        selectedOption = null;
        renderQuestion();
      } finally {
        if (session === active) busy = false;
      }
    }

    function renderEndScreen() {
      onScreenChange?.("end");
      const result = endedSummary;
      const page = el("div", null, "pg-native-page pg-exam-report-page");
      page.append(makeHeader("Sequência Invicta"));

      const messages = {
        daily_limit: "Limite diário atingido",
        exhausted: "Você respondeu todas as questões deste filtro",
        wrong_answer: "A corrida terminou com um erro"
      };
      const hero = el("section", null, "pg-exam-report-hero");
      hero.append(
        el("h2", streakText(result.streak), "pg-exam-report-score"),
        el("p", messages[result.reason] || "Corrida encerrada", "pg-notebook-copy")
      );
      if (result.newRecord) hero.append(el("strong", "Novo recorde!"));
      hero.append(recordRow(selectedDisciplineId ? "Recorde na matéria" : "Recorde geral", streakText(result.bestStreak)));
      page.append(hero);

      if (result.reason === "wrong_answer" && result.lastCard && result.lastFeedback) {
        const card = result.lastCard;
        const fb = result.lastFeedback;
        const review = el("section", null, "pg-exam-section-copy pg-unbeaten-feedback");
        review.append(el("h2", "Questão que encerrou a corrida", "pg-exam-block-title"));
        function appendText(label, value, className = "pg-exam-text") {
          if (!value) return;
          if (label) review.append(el("strong", label));
          const text = el("div", null, className);
          richText(text, value);
          review.append(text);
        }
        appendText("", card.enunciado, "ig-question-text pg-exam-stem");
        appendText("Você marcou", card.alternativas?.find(option => option.id === result.selectedOption)?.texto);
        appendText("Resposta correta", card.alternativas?.find(option => option.id === fb.gabarito)?.texto);
        appendText("Comentário", fb.comentario);
        appendText(fb.normative_basis?.ref || "Base normativa", fb.normative_basis?.excerpt);
        appendText("Ponto-chave", fb.ponto_chave);
        page.append(review);
      }

      const actions = el("div", null, "pg-exam-start-box");
      const status = el("p", statusMsg, "pg-exam-status");
      status.setAttribute("role", "status");
      actions.append(uiKit.actionButton({
        label: "Jogar de novo",
        variant: "primary",
        onClick: () => {
          session = currentCard = feedback = endedSummary = null;
          startRun();
        }
      }));
      if (result.streak > 0) actions.append(shareStory("Compartilhar", {
        streak: result.streak, bestStreak: result.bestStreak, generalBest: result.generalBest,
        scopeLabel: scopeLabel(), banca: selectedBanca === "TODAS" ? null : selectedBanca,
        shareRun: true
      }, status));
      actions.append(
        uiKit.actionButton({ label: "Trocar filtros", variant: "text", onClick: changeFilters }),
        status
      );
      page.append(actions);
      host.replaceChildren(page);
      host.scrollTop = 0;
    }

    function open({ disciplineId = null, banca = null, autoStart = false, opener: triggerEl = null } = {}) {
      generation++;
      closeFilterSheet();
      busy = false;
      opener = triggerEl || opener;
      selectedDisciplineId = disciplineId || null;
      const board = String(banca || "").toUpperCase();
      selectedBanca = BANCAS.includes(board) ? board : "TODAS";
      session = currentCard = feedback = endedSummary = selectedOption = null;
      statusMsg = "";
      if (autoStart) {
        visible = true;
        loadRecords();
        return startRun();
      }
      visible = false;
      host.hidden = true;
      onScreenChange?.("idle");
      openFilters({ disciplineId: selectedDisciplineId, banca: selectedBanca, opener });
    }

    function close() {
      generation++;
      visible = false;
      closeFilterSheet();
      if (session && !endedSummary) api.abortUnbeatenRun?.(session.id)?.catch?.(() => {});
      session = currentCard = feedback = endedSummary = selectedOption = null;
      host.hidden = true;
      host.replaceChildren();
      onScreenChange?.("idle");
    }

    return {
      open,
      openFilters,
      close,
      loadRecords,
      getGeneralBest: () => generalBest,
      getRecordsSummary: () => ({ generalBest, records, loaded: recordsLoaded })
    };
  }

  root.Papiragram = Object.assign(root.Papiragram || {}, { unbeaten: Object.freeze({ create }) });
})(typeof window !== "undefined" ? window : globalThis);
