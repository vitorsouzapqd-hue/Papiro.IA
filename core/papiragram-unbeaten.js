(function (root) {
  "use strict";

  function create({ host, api, ui, richText, getProfile, getDisciplines, onScreenChange, onRecordsChange, onPaywall, onQuotaUpdate, onCombo }) {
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

    function appendFeedbackExtras(target, payload) {
      if (!payload) return;
      if (payload.normative_basis && typeof root.Papiragram?.normativeBasisBlock === "function") {
        const basis = root.Papiragram.normativeBasisBlock(payload.normative_basis);
        if (basis) target.append(basis);
      } else if (payload.normative_basis?.excerpt) {
        const basis = el("div", null, "pg-exam-review-basis");
        if (payload.normative_basis.ref) basis.append(el("strong", payload.normative_basis.ref));
        const ex = el("div", null, "pg-exam-text");
        richText(ex, payload.normative_basis.excerpt);
        basis.append(ex);
        target.append(basis);
      }
      if (payload.ponto_chave) {
        const cleanTip = String(payload.ponto_chave).trim();
        if (cleanTip) {
          const tipText = /^macete\s*:/i.test(cleanTip) ? cleanTip : "Macete: " + cleanTip;
          const tip = el("p", null, "ig-comment__tip");
          if (typeof uiKit?.appendHighlightedText === "function") uiKit.appendHighlightedText(tip, tipText);
          else richText(tip, tipText);
          target.append(tip);
        }
      }
    }
    const scopeRecord = (discId = selectedDisciplineId) => records.find(r => r.scope_key === scopeKey(discId));
    const scopeLabel = (discId = selectedDisciplineId) => {
      if (!discId) return "Todas as matérias";
      const disc = (getDisciplines?.() || []).find(d => d.id === discId);
      return disc?.name || "Matéria selecionada";
    };
    const streakText = count => number(count) + (count === 1 ? " acerto seguido" : " acertos seguidos");
    const recordCountText = count => number(count) + (count === 1 ? " seguida" : " seguidas");
    function endCopy(streak, reason, newRecord) {
      if (reason === "daily_limit") {
        return { badge: "Limite diário atingido", level: "descoberta", subtitle: "Você atingiu o limite diário do plano Grátis por hoje." };
      }
      if (reason === "exhausted") {
        return { badge: "Acervo concluído", level: "descoberta", subtitle: "Você respondeu todas as questões disponíveis neste filtro." };
      }
      const s = Math.max(0, Number(streak) || 0);
      const subtitle = s === 0
        ? "Caiu na primeira. Teste de humildade concluído."
        : s <= 4
          ? "Esquentou, mas a banca não perdoou."
          : s <= 9
            ? "Ritmo forte. Quase entrou no seleto grupo."
            : "Atropelou o edital sem olhar para trás.";
      return {
        badge: newRecord ? "Novo recorde!" : "Fim de linha",
        level: newRecord ? "dominado" : "novo",
        subtitle
      };
    }
    function formatOptionText(card, optionId) {
      const opts = Array.isArray(card?.alternativas) ? card.alternativas : [];
      const opt = opts.find(item => item.id === optionId);
      if (!opt) return optionId || "Não registrada";
      const isBin = card?.formato === "certo_errado" || (opts.length === 2 && /^(certo|errado)$/i.test(String(opt.texto || "").trim()));
      if (isBin) return opt.texto || opt.id;
      return opt.texto ? opt.id + " · " + opt.texto : opt.id;
    }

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
        leftAction: {
          ariaLabel: running ? "Sair" : "Voltar",
          disabled: busy,
          onClick: running ? requestExit : returnToTrain
        },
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
        await api.abortUnbeatenRun(active.id).catch(() => null);
      } finally {
        busy = false;
        if (session === active && visible) returnToTrain();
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

    function shareStory(label, data, statusEl, opts = {}) {
      const variant = opts.variant || "text";
      const trigger = uiKit.actionButton({
        label,
        variant,
        fullWidth: opts.fullWidth ?? (variant === "primary"),
        icon: opts.icon || null,
        className: opts.className || "",
        onClick: () => root.Papiragram?.storyTemplates?.openUnbeatenPreview?.(
          data, getProfile?.() || {}, trigger, message => { if (statusEl) statusEl.textContent = message; }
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
        title: "Até Errar",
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
      const discHead = el("div", null, "pg-section-head");
      discHead.append(el("h3", "Matéria"));
      discWrap.append(discHead);
      const discItems = [{ id: "", label: "Todas" }, ...(getDisciplines?.() || []).map(d => ({ id: d.id, label: d.name }))];
      const discChips = uiKit.chipBar({
        items: discItems,
        value: selectedDisciplineId || "",
        ariaLabel: "Selecionar matéria",
        flush: true,
        onSelect: id => {
          if (busy) return;
          selectedDisciplineId = id || null;
          statusMsg = "";
          discChips.sync(selectedDisciplineId || "");
          refreshSheet();
        }
      });
      discWrap.append(discChips);

      const div1 = el("div", null, "pg-section-divider");
      div1.setAttribute("aria-hidden", "true");

      const bancaWrap = el("div", null, "pg-exam-filter-block");
      const bancaHead = el("div", null, "pg-section-head");
      bancaHead.append(el("h3", "Banca (opcional)"));
      bancaWrap.append(bancaHead);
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

      const div2 = el("div", null, "pg-section-divider");
      div2.setAttribute("aria-hidden", "true");

      const statusEl = el("p", statusMsg, "pg-exam-status");
      statusEl.setAttribute("role", "status");

      const startBtn = uiKit.actionButton({
        label: "Iniciar Até Errar",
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
            newRecord: false,
            scopeLabel: scopeLabel(selectedDisciplineId),
            banca: selectedBanca === "TODAS" ? null : selectedBanca,
            shareRun: false
          }, shareStatus), shareStatus);
        }
        metricsWrap.replaceChildren(...nodes);
        for (const btn of (discChips.buttons || [])) btn.disabled = busy;
        for (const btn of (chips.buttons || [])) btn.disabled = busy;
        statusEl.textContent = statusMsg;
        startBtn.disabled = busy;
        startBtn.textContent = busy ? "Preparando…" : "Iniciar Até Errar";
      }

      sheet.body.append(discWrap, div1, bancaWrap, div2, metricsWrap, statusEl);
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
      page.append(makeHeader("Até Errar", streakBadge, true));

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
        appendFeedbackExtras(fbBox, feedback);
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

    function syncProfileAccess(res) {
      const access = getProfile?.()?.access;
      if (!access || !res) return;
      if (res.usage_day) {
        if (access.usage_day && res.usage_day < access.usage_day) return;
        if (res.usage_day !== access.usage_day) access.counted_ids = [];
        access.usage_day = res.usage_day;
      }
      if (res.daily_remaining !== undefined && res.daily_remaining !== null) {
        access.remaining = Number(res.daily_remaining);
      }
      if (res.counted_card) {
        if (!Array.isArray(access.counted_ids)) access.counted_ids = [];
        if (!access.counted_ids.includes(res.counted_card)) access.counted_ids.push(res.counted_card);
      }
      onQuotaUpdate?.(res);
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
          selectedOption: optionId,
          clientEventId: "unbeaten:" + session.id + ":" + currentCard.id
        });
        if (session !== active || !visible) return;
        if (!res?.success) {
          if (res?.ended_reason === "daily_limit") {
            syncProfileAccess(res);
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
        syncProfileAccess(res);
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

        const celebs = root.Papiragram?.celebrations;
        const notifyCombo = msg => {
          if (!msg) return;
          if (typeof onCombo === "function") onCombo(msg);
          else celebs?.showComboToast?.(msg);
        };
        if (!session._streakTracker && celebs?.createHitStreakTracker) {
          session._streakTracker = celebs.createHitStreakTracker({ onMilestone: (_s, msg) => notifyCombo(msg) });
        }
        session._streakTracker?.syncExternal(session.currentStreak, { itemKey: currentCard.id });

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
      const copy = endCopy(result.streak, result.reason, result.newRecord);
      const page = el("div", null, "pg-native-page pg-unbeaten-end-page");
      page.append(makeHeader("Até Errar"));

      const body = el("div", null, "pg-unbeaten-end-body");

      // Bloco 1: Placar em superfície plana contínua
      const hero = el("section", null, "pg-unbeaten-end-hero");
      const badge = el("span", copy.badge, "pg-soft-pill");
      badge.setAttribute("data-level", copy.level);
      hero.append(
        badge,
        el("strong", number(result.streak), "pg-unbeaten-end-number"),
        el("span", result.streak === 1 ? "acerto seguido" : "acertos seguidos", "pg-unbeaten-end-unit"),
        el("p", copy.subtitle, "pg-unbeaten-end-sub")
      );
      const recordsGrid = el("div", null, "pg-profile-stats pg-unbeaten-record-stats" + (selectedDisciplineId ? "" : " pg-unbeaten-record-stats--single"));
      if (selectedDisciplineId) {
        const scopeBox = el("div", null, "pg-profile-stat");
        scopeBox.append(
          el("strong", recordCountText(result.bestStreak)),
          el("span", "Recorde em " + scopeLabel())
        );
        recordsGrid.append(scopeBox);
      }
      const generalBox = el("div", null, "pg-profile-stat");
      generalBox.append(
        el("strong", recordCountText(result.generalBest)),
        el("span", "Recorde geral")
      );
      recordsGrid.append(generalBox);
      body.append(hero, recordsGrid);

      // Bloco 2: Questão que encerrou em superfície plana
      if (result.reason === "wrong_answer" && result.lastCard && result.lastFeedback) {
        const divReview = el("div", null, "pg-section-divider");
        divReview.setAttribute("aria-hidden", "true");
        body.append(divReview);

        const card = result.lastCard;
        const fb = result.lastFeedback;
        const review = el("section", null, "pg-unbeaten-review-flat");
        const reviewHead = el("div", null, "pg-section-head");
        reviewHead.append(el("h2", "Questão que encerrou"));
        const metaTxt = [card.discipline, card.banca].filter(Boolean).join(" · ");
        if (metaTxt) reviewHead.append(el("span", metaTxt, "pg-section-sub"));
        review.append(reviewHead);

        const stem = el("div", null, "ig-question-text pg-exam-stem");
        richText(stem, card.enunciado || "");
        review.append(stem);

        const compare = el("div", null, "pg-unbeaten-answer-compare");
        const makeRow = (level, label, valueText) => {
          const row = el("div", null, "pg-unbeaten-answer-row");
          const pill = el("span", label, "pg-soft-pill");
          pill.setAttribute("data-level", level);
          row.append(pill, el("span", valueText, "pg-unbeaten-answer-val"));
          return row;
        };
        compare.append(
          makeRow("novo", "Sua resposta", formatOptionText(card, result.selectedOption)),
          makeRow("dominado", "Gabarito", formatOptionText(card, fb.gabarito))
        );
        review.append(compare);

        const hasDetails = Boolean(fb.comentario || fb.normative_basis?.excerpt || fb.ponto_chave);
        if (hasDetails) {
          const divider = el("div", null, "pg-unbeaten-review-divider");
          divider.setAttribute("aria-hidden", "true");
          review.append(divider);
          if (fb.comentario) {
            const cBlock = el("div", null, "pg-unbeaten-review-block");
            cBlock.append(el("strong", "Comentário", "pg-unbeaten-review-label"));
            const cText = el("div", null, "pg-exam-text");
            richText(cText, fb.comentario);
            cBlock.append(cText);
            review.append(cBlock);
          }
          appendFeedbackExtras(review, fb);
        }
        body.append(review);
      }

      const divActions = el("div", null, "pg-section-divider");
      divActions.setAttribute("aria-hidden", "true");
      body.append(divActions);

      // Bloco 3: Botões padronizados (44px primário + 40px secundários)
      const actions = el("div", null, "pg-unbeaten-end-actions");
      const status = el("p", statusMsg, "pg-exam-status");
      status.setAttribute("role", "status");
      const isDailyLimit = result.reason === "daily_limit";
      actions.append(uiKit.actionButton({
        label: isDailyLimit ? "Liberar Papiragram Pro" : "Jogar de novo",
        variant: "primary",
        brand: isDailyLimit,
        onClick: () => {
          if (isDailyLimit) {
            onPaywall?.("daily_limit");
            return;
          }
          session = currentCard = feedback = endedSummary = null;
          startRun();
        }
      }));
      const secondaryRow = el("div", null, "pg-unbeaten-end-secondary");
      secondaryRow.append(
        shareStory("Compartilhar", {
          streak: result.streak,
          bestStreak: result.bestStreak,
          generalBest: result.generalBest,
          newRecord: Boolean(result.newRecord),
          scopeLabel: scopeLabel(),
          banca: selectedBanca === "TODAS" ? null : selectedBanca,
          shareRun: true
        }, status, {
          variant: "secondary",
          fullWidth: false,
          icon: uiKit.ICONS?.share ? uiKit.ICONS.share() : null
        }),
        uiKit.actionButton({ label: "Trocar filtros", variant: "secondary", fullWidth: false, onClick: changeFilters })
      );
      actions.append(secondaryRow, status);
      body.append(actions);

      page.append(body);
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
