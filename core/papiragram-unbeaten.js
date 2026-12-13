(function (root) {
  "use strict";

  function create({ host, api, ui, richText, getProfile, getDisciplines, onClose, onPaywall }) {
    const { element: el, button } = ui;
    const uiKit = root.Papiragram?.uiKit;
    const ICONS = uiKit?.ICONS || {};
    const number = uiKit?.number || (v => String(v ?? 0));
    const BANCAS = ["TODAS", "PAPIRAGRAM", "CEBRASPE", "FGV", "FCC"];

    let visible = false;
    let selectedDisciplineId = null;
    let selectedBanca = "TODAS";
    let records = [];
    let generalBest = 0;
    let session = null;
    let currentCard = null;
    let feedback = null;
    let endedSummary = null;
    let selectedOption = null;
    let busy = false;
    let statusMsg = "";

    function scopeKey() {
      return selectedDisciplineId || "ALL";
    }

    function currentScopeRecord() {
      const key = scopeKey();
      return records.find(r => r.scope_key === key)?.best_streak || 0;
    }

    function currentScopeLabel() {
      if (!selectedDisciplineId) return "Todas as matérias";
      const disc = (getDisciplines?.() || []).find(d => d.id === selectedDisciplineId);
      return disc?.name || "Matéria selecionada";
    }

    async function loadRecords() {
      if (typeof api.getUnbeatenRecords !== "function") return;
      try {
        const res = await api.getUnbeatenRecords();
        if (res?.success) {
          records = Array.isArray(res.records) ? res.records : [];
          generalBest = Number(res.general_best_streak || 0);
        }
      } catch (_) {}
      if (visible && !session && !endedSummary) renderLobby();
    }

    function makeHeader(titleText, rightNode = null) {
      const backBtn = el("button", null, "pg-circle-btn");
      backBtn.type = "button";
      backBtn.setAttribute("aria-label", "Voltar");
      if (ICONS.chevronLeft) backBtn.append(ICONS.chevronLeft());
      else backBtn.textContent = "<";
      backBtn.addEventListener("click", () => {
        if (session && !endedSummary) {
          session = null;
          currentCard = null;
          feedback = null;
          renderLobby();
        } else {
          onClose?.();
        }
      });

      const header = el("header", null, "pg-native-header");
      const leftSlot = el("div", null, "pg-native-header-slot");
      leftSlot.append(backBtn);
      const rightSlot = el("div", null, "pg-native-header-slot");
      if (rightNode) rightSlot.append(rightNode);
      else rightSlot.setAttribute("aria-hidden", "true");
      header.append(leftSlot, el("h1", titleText, "pg-native-header-title"), rightSlot);
      return header;
    }

    function renderLobby() {
      const page = el("div", null, "pg-native-page pg-exam-setup-page");
      page.append(makeHeader("Sequência Invicta"));

      const hero = el("div", null, "pg-exam-filter-block");
      hero.append(
        el("h2", "Acertou, segue. Errou, acabou.", "pg-exam-block-title"),
        el("p", "Responda questões objetivas em sequência. O primeiro erro encerra a corrida e registra seu recorde.", "pg-notebook-copy")
      );
      page.append(hero);

      const recBlock = el("div", null, "pg-exam-virada-notice");
      const scopeBest = Math.max(currentScopeRecord(), selectedDisciplineId ? 0 : generalBest);
      recBlock.append(
        el("strong", "Recorde neste escopo: " + number(scopeBest) + (scopeBest === 1 ? " acerto" : " acertos")),
        el("p", "Recorde geral: " + number(generalBest) + (generalBest === 1 ? " questão seguida" : " questões seguidas"), "pg-notebook-copy")
      );
      if (scopeBest > 0 || generalBest > 0) {
        const shareRecBtn = button("Compartilhar recorde", () => {
          root.Papiragram?.storyTemplates?.openUnbeatenPreview?.({
            streak: scopeBest,
            bestStreak: scopeBest,
            generalBest,
            scopeLabel: currentScopeLabel(),
            banca: selectedBanca === "TODAS" ? "Todas as bancas" : selectedBanca
          }, getProfile?.() || {}, shareRecBtn);
        });
        shareRecBtn.className = "pg-pill-btn";
        recBlock.append(shareRecBtn);
      }
      page.append(recBlock);

      const discWrap = el("div", null, "pg-exam-filter-block");
      discWrap.append(el("h2", "Escopo", "pg-exam-block-title"));
      const select = el("select", null, "pg-notebook-select");
      select.setAttribute("aria-label", "Selecionar matéria");
      const allOpt = el("option", "Todas as matérias");
      allOpt.value = "";
      select.append(allOpt);
      for (const d of (getDisciplines?.() || [])) {
        const opt = el("option", d.name);
        opt.value = d.id;
        select.append(opt);
      }
      select.value = selectedDisciplineId || "";
      select.addEventListener("change", () => {
        selectedDisciplineId = select.value || null;
        renderLobby();
      });
      discWrap.append(select);
      page.append(discWrap);

      const bancaWrap = el("div", null, "pg-exam-filter-block");
      bancaWrap.append(el("h2", "Banca (opcional)", "pg-exam-block-title"));
      const chips = el("div", null, "pg-native-chips pg-exam-chips");
      for (const b of BANCAS) {
        const label = b === "TODAS" ? "Todas" : b === "PAPIRAGRAM" ? "Papiragram" : b;
        const chip = el("button", label, "pg-nf-chip" + (selectedBanca === b ? " is-active" : ""));
        chip.type = "button";
        chip.setAttribute("aria-pressed", String(selectedBanca === b));
        chip.addEventListener("click", () => {
          selectedBanca = b;
          renderLobby();
        });
        chips.append(chip);
      }
      bancaWrap.append(chips);
      page.append(bancaWrap);

      const startBox = el("div", null, "pg-exam-start-box");
      const statusEl = el("p", statusMsg, "pg-notebook-copy");
      statusEl.setAttribute("role", "status");
      const startBtn = button(busy ? "Preparando…" : "Iniciar Sequência Invicta", startRun, true);
      startBtn.classList.add("pg-nf-apply");
      startBtn.disabled = busy;
      startBox.append(startBtn, statusEl);
      page.append(startBox);

      host.replaceChildren(page);
    }

    async function startRun() {
      if (busy) return;
      busy = true;
      statusMsg = "";
      renderLobby();
      try {
        const res = await api.startUnbeatenRun({
          disciplineId: selectedDisciplineId,
          banca: selectedBanca === "TODAS" ? null : selectedBanca
        });
        if (!res?.success) {
          if (res?.code === "DAILY_LIMIT_REACHED") {
            statusMsg = "Você atingiu o limite diário de 15 cards no plano Grátis.";
            onPaywall?.("daily_limit");
          } else {
            statusMsg = res?.code === "NO_QUESTIONS"
              ? "Não encontramos questões objetivas para esse recorte."
              : "Não foi possível iniciar agora. Tente de novo.";
          }
          busy = false;
          renderLobby();
          return;
        }
        session = {
          id: res.session_id,
          currentStreak: Number(res.current_streak || 0),
          bestStreak: Number(res.best_streak || 0),
          generalBest: Number(res.general_best_streak || 0),
          dailyRemaining: res.daily_remaining
        };
        currentCard = res.card;
        feedback = null;
        endedSummary = null;
        selectedOption = null;
        busy = false;
        renderQuestion();
      } catch (_) {
        busy = false;
        statusMsg = "Erro de conexão ao iniciar a Sequência Invicta.";
        renderLobby();
      } finally {
        busy = false;
      }
    }

    function renderQuestion() {
      if (endedSummary) {
        renderEndScreen();
        return;
      }
      const q = currentCard;
      const page = el("div", null, "pg-native-page pg-exam-run-page");
      const streakBadge = el("span", number(session.currentStreak) + " seguidas", "pg-sprint-score");
      page.append(makeHeader("Sequência Invicta", streakBadge));

      const meta = el("div", null, "pg-exam-q-meta");
      meta.append(
        el("small", [q.discipline, q.topic, q.banca].filter(Boolean).join(" · "), "pg-notebook-copy"),
        el("small", "Recorde: " + number(session.bestStreak) +
          (session.dailyRemaining != null ? " · Restam " + number(session.dailyRemaining) + " hoje" : ""), "pg-notebook-copy")
      );
      page.append(meta);

      const stem = el("div", null, "pg-exam-stem-box");
      const stemText = el("div", null, "pg-exam-text");
      richText(stemText, q.enunciado || "");
      stem.append(stemText);
      page.append(stem);

      const options = el("div", null, "pg-exam-options");
      for (const opt of (q.alternativas || [])) {
        const isChosen = selectedOption === opt.id;
        const isRight = feedback && feedback.gabarito === opt.id;
        const isWrongChosen = feedback && isChosen && !feedback.is_correct;
        const cls = "ig-opt pg-exam-choice" + (isRight ? " ig-opt--right" : isWrongChosen ? " ig-opt--wrong" : "");
        const btn = button("", () => submitAnswer(opt.id));
        btn.className = cls;
        btn.disabled = busy || Boolean(feedback);
        btn.setAttribute("aria-pressed", String(isChosen));
        const optTxt = el("div", null, "pg-exam-text");
        richText(optTxt, opt.texto || "");
        btn.append(el("strong", opt.id), optTxt);
        options.append(btn);
      }
      page.append(options);

      if (feedback) {
        const fbBox = el("div", null, "pg-exam-review-comment pg-unbeaten-feedback");
        const verdict = el("strong",
          (feedback.is_correct ? "Acertou! Gabarito " : "Errou! Gabarito ") + feedback.gabarito +
          (feedback.new_record ? " · Novo recorde!" : "")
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
          const tip = el("div", null, "pg-exam-text");
          richText(tip, feedback.ponto_chave);
          fbBox.append(tip);
        }
        page.append(fbBox);

        const nextWrap = el("div", null, "pg-exam-start-box");
        const nextBtn = button("Próxima questão", () => {
          currentCard = feedback.next_card;
          feedback = null;
          selectedOption = null;
          renderQuestion();
        }, true);
        nextBtn.classList.add("pg-nf-apply");
        nextWrap.append(nextBtn);
        page.append(nextWrap);
      }

      if (statusMsg) {
        const st = el("p", statusMsg, "pg-notebook-copy");
        st.setAttribute("role", "status");
        page.append(st);
      }

      host.replaceChildren(page);
      host.scrollTop = 0;
    }

    async function submitAnswer(optionId) {
      if (busy || !session || !currentCard || feedback) return;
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
        if (!res?.success) {
          if (res?.code === "DAILY_LIMIT_REACHED") {
            endedSummary = {
              reason: "daily_limit",
              streak: Number(res.current_streak ?? session.currentStreak),
              bestStreak: Number(res.best_streak ?? session.bestStreak),
              generalBest: Number(res.general_best_streak ?? session.generalBest),
              lastCard: null,
              lastFeedback: null
            };
            busy = false;
            onPaywall?.("daily_limit");
            renderEndScreen();
            return;
          }
          busy = false;
          statusMsg = "Não foi possível registrar essa resposta.";
          selectedOption = null;
          renderQuestion();
          return;
        }

        session.currentStreak = Number(res.current_streak ?? session.currentStreak);
        session.bestStreak = Number(res.best_streak ?? session.bestStreak);
        session.generalBest = Number(res.general_best_streak ?? session.generalBest);
        session.dailyRemaining = res.daily_remaining;
        generalBest = session.generalBest;

        if (res.ended) {
          endedSummary = {
            reason: res.ended_reason || (res.is_correct ? "exhausted" : "wrong_answer"),
            streak: session.currentStreak,
            bestStreak: session.bestStreak,
            generalBest: session.generalBest,
            newRecord: Boolean(res.new_record),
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
        busy = false;
        statusMsg = "Conexão instável. Tente enviar novamente.";
        selectedOption = null;
        renderQuestion();
      } finally {
        busy = false;
      }
    }

    function renderEndScreen() {
      const page = el("div", null, "pg-native-page pg-exam-report-page");
      page.append(makeHeader("Sequência Invicta"));

      const hero = el("section", null, "pg-exam-report-hero");
      const titleText = endedSummary.reason === "daily_limit"
        ? "Limite diário atingido"
        : endedSummary.reason === "exhausted"
          ? "Recorte zerado sem erros!"
          : "Sequência encerrada";
      hero.append(
        el("h2", titleText, "pg-exam-report-score"),
        el("strong", number(endedSummary.streak) + (endedSummary.streak === 1 ? " acerto seguido" : " acertos seguidos")),
        el("p", "Recorde neste escopo: " + number(endedSummary.bestStreak) + " · Recorde geral: " + number(endedSummary.generalBest), "pg-notebook-copy")
      );

      const shareBtn = button("Compartilhar recorde", () => {
        root.Papiragram?.storyTemplates?.openUnbeatenPreview?.({
          streak: endedSummary.streak,
          bestStreak: endedSummary.bestStreak,
          generalBest: endedSummary.generalBest,
          scopeLabel: currentScopeLabel(),
          banca: selectedBanca === "TODAS" ? "Todas as bancas" : selectedBanca
        }, getProfile?.() || {}, shareBtn);
      }, true);
      shareBtn.classList.add("pg-nf-apply");
      hero.append(shareBtn);
      page.append(hero);

      if (endedSummary.lastCard && endedSummary.lastFeedback) {
        const fb = endedSummary.lastFeedback;
        const box = el("div", null, "pg-exam-review-comment pg-unbeaten-feedback");
        box.append(
          el("strong", (endedSummary.reason === "exhausted" ? "Última questão · Gabarito " : "Questão que encerrou · Gabarito ") + fb.gabarito)
        );
        const stem = el("div", null, "pg-exam-text");
        richText(stem, endedSummary.lastCard.enunciado || "");
        const comm = el("div", null, "pg-exam-text");
        richText(comm, fb.comentario || "");
        box.append(stem, comm);
        if (fb.normative_basis?.excerpt) {
          const basis = el("div", null, "pg-exam-review-basis");
          if (fb.normative_basis.ref) basis.append(el("strong", fb.normative_basis.ref));
          const ex = el("div", null, "pg-exam-text");
          richText(ex, fb.normative_basis.excerpt);
          basis.append(ex);
          box.append(basis);
        }
        page.append(box);
      }

      const actions = el("div", null, "pg-exam-start-box");
      const againBtn = button("Jogar de novo", () => {
        session = null;
        endedSummary = null;
        feedback = null;
        startRun();
      }, true);
      againBtn.classList.add("pg-nf-apply");
      const backBtn = button("Alterar escopo", () => {
        session = null;
        endedSummary = null;
        feedback = null;
        renderLobby();
      });
      backBtn.className = "pg-pill-btn";
      actions.append(againBtn, backBtn);
      page.append(actions);

      host.replaceChildren(page);
    }

    function open({ disciplineId = null, banca = null, autoStart = false } = {}) {
      visible = true;
      host.hidden = false;
      if (disciplineId !== undefined && disciplineId !== null) selectedDisciplineId = disciplineId || null;
      if (banca) selectedBanca = String(banca).toUpperCase();
      session = null;
      currentCard = null;
      feedback = null;
      endedSummary = null;
      statusMsg = "";
      renderLobby();
      loadRecords();
      if (autoStart) startRun();
    }

    function close() {
      visible = false;
      host.hidden = true;
    }

    return { open, close };
  }

  root.Papiragram = Object.assign(root.Papiragram || {}, { unbeaten: Object.freeze({ create }) });
})(typeof window !== "undefined" ? window : globalThis);
