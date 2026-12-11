(function (root) {
  "use strict";

  function create({
    api, study, state, app, controls, storiesBar, element, button, number, ICONS, network,
    showStatus, showCurrentCard, renderEmptyState, setGuestChallengeBodyClass, renderStories,
    renderAuthGate, enterGuestMode, updateHUD, resolveIncomingChallenge, unavailableChallenge
  }) {
    const pg = root.Papiragram;
    const GUEST_SESSION_KEY = "pg-guest-challenge-v1";
    let guestSession = null;

    function readGuestSession() {
      if (guestSession) return guestSession;
      try {
        const raw = sessionStorage.getItem(GUEST_SESSION_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed?.initialCard?.card_type === "question" && Array.isArray(parsed.answers) ? parsed : null;
      } catch (_) {
        return null;
      }
    }

    function saveGuestSession(data) {
      if (!data) {
        guestSession = null;
        try { sessionStorage.removeItem(GUEST_SESSION_KEY); } catch (_) {}
        return;
      }
      const cardIds = [data.initialCard?.id, ...(data.questions || []).map(q => q?.id)].filter(Boolean);
      const normalized = {
        ...data,
        etapa: data.stage || data.etapa || "challenge",
        stage: data.stage || data.etapa || "challenge",
        cardIds,
        indiceAtual: Number(data.index ?? data.indiceAtual ?? 0),
        index: Number(data.index ?? data.indiceAtual ?? 0),
        acertos: Array.isArray(data.answers) ? data.answers.filter(a => a?.isCorrect).length : 0,
        materia: data.subjectLabel || data.materia || "Concursos",
        subjectLabel: data.subjectLabel || data.materia || "Concursos"
      };
      guestSession = normalized;
      try {
        sessionStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(normalized));
      } catch (_) {}
    }

    function guestSubjectName(card) {
      return (card?.primary_node_id ? study.node(card.primary_node_id)?.name : null)
        || card?._topicName
        || (card?.discipline_id ? study.node(card.discipline_id)?.name : null)
        || card?._disciplineName
        || "Concursos";
    }

    function renderGuestProgressStrip() {
      if (!guestSession || guestSession.stage !== "mini_series") {
        controls.replaceChildren();
        return;
      }
      const idx = Math.min(guestSession.index + 1, guestSession.questions.length);
      const total = Math.max(1, guestSession.questions.length);
      const discipline = state.current?.card?._disciplineName || guestSession.initialCard?._disciplineName || guestSession.subjectLabel;
      const pct = Math.min(100, Math.round((idx / total) * 100));
      const strip = element("div", null, "pg-guest-progress-bar");
      const track = element("div", null, "pg-guest-progress-track");
      const fill = element("span", null, "pg-guest-progress-fill");
      fill.style.width = pct + "%";
      track.append(fill);
      strip.append(
        element("span", "Degustação · Questão " + number(idx) + " de " + number(total) + " · " + discipline, "pg-guest-progress-txt"),
        track
      );
      controls.replaceChildren(strip);
    }

    function showGuestQuestion(card, extra = {}) {
      const answer = guestSession.answers.find(entry => entry.cardId === card.id);
      state.current = {
        ...extra, card, visitorChallenge: true,
        resolved: Boolean(answer), correct: answer?.isCorrect,
        chosen: answer?.optionId ?? (answer?.isCorrect ? card.content_payload.gabarito : null)
      };
      renderGuestProgressStrip();
      showCurrentCard({ animate: Boolean(extra.animate), direction: "up" });
    }

    function recordGuestAnswer(item, isCorrect) {
      if (!guestSession || !item?.card?.id) return;
      const exists = guestSession.answers.some(a => a.cardId === item.card.id);
      if (!exists) {
        guestSession.answers.push({ cardId: item.card.id, optionId: item.chosen, isCorrect: Boolean(isCorrect) });
        saveGuestSession(guestSession);
      }
    }

    async function startGuestMiniSeries(item, triggerBtn) {
      if (state.current !== item || !item.resolved || item.guestLoading) return;
      item.guestLoading = true;
      if (triggerBtn) { triggerBtn.disabled = true; triggerBtn.textContent = "Carregando 3 questões…"; }
      try {
        const questions = await api.listGuestMiniSeriesQuestions?.({
          disciplineId: item.card.discipline_id,
          nodeId: item.card.primary_node_id,
          excludeId: item.card.id,
          limit: 3
        }) || [];
        if (state.current !== item) return;
        if (!questions.length) {
          renderGuestConversionScreen();
          return;
        }
        saveGuestSession({
          ...guestSession,
          stage: "mini_series",
          questions,
          index: 0
        });
        showGuestSeriesQuestion(true);
      } catch (_) {
        showStatus(network);
        if (triggerBtn) { triggerBtn.disabled = false; triggerBtn.textContent = "Tentar novamente"; }
      } finally { item.guestLoading = false; }
    }

    function renderGuestConversionScreen() {
      if (guestSession) {
        guestSession.stage = "finish";
        saveGuestSession(guestSession);
      }
      setGuestChallengeBodyClass(true);
      app.classList.remove("is-auth", "is-setting-up");
      controls.replaceChildren();
      const answers = guestSession?.answers || [];
      const total = Math.max(1, answers.length);
      const hits = answers.filter(a => a.isCorrect).length;
      const pct = Math.round((hits * 100) / total);
      const subjectLabel = guestSession?.subjectLabel || "Concursos";
      const disciplineLabel = guestSession?.initialCard?._disciplineName
        || (guestSession?.initialCard?.discipline_id ? study.node(guestSession.initialCard.discipline_id)?.name : null)
        || subjectLabel;
      const headline = pct >= 75
        ? "Excelente ritmo em " + subjectLabel
        : "Mapeamos seus pontos de ajuste em " + subjectLabel;

      const benefits = [
        "Salve seu histórico e evolua por assunto",
        "Acesso completo às 21 matérias do edital",
        "Caderno de Erros automático com revisões",
        "Sprint 60s e flashcards de memorização rápida"
      ];
      const primaryBtn = button("Assinar o Papiragram e salvar progresso", () => {
        const ev = new CustomEvent("papiragram:access-blocked", {
          cancelable: true,
          detail: {
            code: "TRIAL_LIMIT_REACHED",
            feedSource: "guest_challenge",
            calibration: { total, correct: hits, reinforced: 0, recovered: 0 }
          }
        });
        document.dispatchEvent(ev);
        if (!document.querySelector("dialog.pg-paywall[open]")) {
          window.mhSync?.openPanel?.();
        }
      }, true);
      primaryBtn.classList.add("pg-guest-primary-cta");

      const loginBtn = button("Já tenho conta · Entrar", () => {
        if (window.PAPIRAGRAM_LOCAL_ONBOARDING) renderAuthGate();
        else if (pg.auth?.openAuthModal) pg.auth.openAuthModal({ initialTab: "login", closable: true });
        else window.mhSync?.openPanel?.();
      });
      loginBtn.className = "pg-guest-link-btn";

      renderEmptyState({
        icon: ICONS.trophy(),
        title: headline,
        metrics: [
          [number(hits) + "/" + number(total), "Acertos"],
          [number(pct) + "%", "Precisão"]
        ],
        bodyBuilder: card => {
          card.classList.add("pg-guest-finish-card");
          const badge = element("span", "Amostra concluída · " + disciplineLabel, "pg-guest-finish-badge");
          const titleEl = card.querySelector(".pg-empty-title");
          if (titleEl) card.insertBefore(badge, titleEl);
          const box = element("div", null, "pg-guest-benefits-box");
          const ul = element("ul", null, "pg-guest-benefits");
          for (const text of benefits) ul.append(element("li", text));
          box.append(ul);
          card.append(box);
        },
        actions: [primaryBtn, loginBtn]
      });
    }

    function advanceGuestFlow(item) {
      if (!guestSession || item.guestStage !== "mini_series" || !item.resolved) return;
      const nextIdx = (guestSession.index || 0) + 1;
      if (nextIdx >= (guestSession.questions?.length || 0)) {
        renderGuestConversionScreen();
        return;
      }
      guestSession.index = nextIdx;
      saveGuestSession(guestSession);
      showGuestSeriesQuestion(true);
    }

    function showGuestSeriesQuestion(animate = false) {
      showGuestQuestion(guestSession.questions[guestSession.index], {
        guestStage: "mini_series",
        guestIndex: guestSession.index,
        guestTotal: guestSession.questions.length,
        guestSubjectLabel: guestSession.subjectLabel,
        animate
      });
    }

    async function openGuestChallenge(restoredGuest, { isPreview = false } = {}) {
      enterGuestMode();
      controls.replaceChildren();
      storiesBar.hidden = true;
      setGuestChallengeBodyClass(true);
      app.classList.remove("is-auth", "is-setting-up");
      updateHUD();

      if (restoredGuest) {
        saveGuestSession({ ...restoredGuest, isPreview: Boolean(isPreview || restoredGuest.isPreview) });
      } else {
        const entry = await resolveIncomingChallenge();
        if (!entry) return unavailableChallenge();
        saveGuestSession({
          stage: "challenge",
          initialCard: entry.card,
          senderHit: entry.challenge.senderHit,
          subjectLabel: guestSubjectName(entry.card),
          questions: [],
          index: 0,
          answers: [],
          isPreview: Boolean(isPreview)
        });
      }
      updateHUD();
      const sessionCard = guestSession.initialCard;
      const fallback = sessionCard.discipline_id && sessionCard._disciplineName ? [{
        id: sessionCard.discipline_id, name: sessionCard._disciplineName, slug: sessionCard._disciplineSlug
      }] : [];
      renderStories?.(fallback);
      api.listGuestStoryDisciplines?.().then(disciplines => {
        if (guestSession?.initialCard === sessionCard && disciplines.length) renderStories?.(disciplines);
      }).catch(() => {});
      if (guestSession.stage === "finish") return renderGuestConversionScreen();
      if (guestSession.stage === "mini_series" && guestSession.questions?.[guestSession.index]) {
        return showGuestSeriesQuestion();
      }
      showGuestQuestion(guestSession.initialCard, {
        challenge: { senderHit: guestSession.senderHit },
        guestSubjectLabel: guestSession.subjectLabel
      });
    }

    return Object.freeze({
      readGuestSession, saveGuestSession, recordGuestAnswer, startGuestMiniSeries, advanceGuestFlow,
      openGuestChallenge, get isPreview() { return Boolean(guestSession?.isPreview); }
    });
  }

  root.Papiragram.guest = Object.freeze({ create });
})(window);
