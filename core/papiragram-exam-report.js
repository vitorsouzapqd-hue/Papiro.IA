(function (root) {
  "use strict";

  const REVIEW_FILTERS = [
    { id: "all", label: "Todas" },
    { id: "wrong", label: "Erradas" },
    { id: "blank", label: "Em branco" },
    { id: "doubt", label: "Dúvidas" }
  ];

  function buildReportModule({ ui, uiKit, charts, engine, richText, api, getProfile, getAnalytics, onBackToSetup, onOpenErrors, onShareExamLink, onPaywall }) {
    const { element: el } = ui;
    const ICONS = uiKit?.ICONS || {};
    const number = uiKit?.number || (v => String(v ?? 0));

    function makeHeader(titleText, ariaLabel, onBack) {
      return uiKit.nativeHeader({
        title: titleText,
        leftAction: { ariaLabel, icon: ICONS.chevronLeft?.(), onClick: onBack }
      });
    }

    function makeMetric(value, label, toneCls = "") {
      const cell = el("div", null, "pg-profile-stat" + (toneCls ? " " + toneCls : ""));
      cell.append(
        el("strong", String(value)),
        el("span", label)
      );
      return cell;
    }

    function renderLockedSharedPreview({ host, preview, isLoggedIn = false, onUnlock, onLogin, onBack, expired, onRetry }) {
      const page = el("div", null, "pg-native-page pg-exam-report-page");
      page.append(makeHeader(onRetry ? "Entrega pendente" : "Resultado pronto", "Voltar", () => (onBack || onBackToSetup)()));

      const hero = el("section", null, "pg-exam-report-hero");
      hero.append(
        el("strong", preview.title || "Simulado compartilhado", "pg-exam-report-score"),
        el("p", "Enviado por " + (preview.creator_name || "Concurseiro") + " · " +
          number(preview.answered) + " de " + number(preview.question_count) + " respondidas · " +
          engine.formatTime(preview.elapsed_ms), "pg-exam-hero-sub")
      );
      page.append(hero);

      if (expired) page.append(el("p", "Tempo esgotado.", "pg-exam-inline-note"));
      const lockSec = el("div", null, "pg-exam-section-copy");
      if (onRetry) lockSec.append(el("p", "Suas respostas estão salvas neste aparelho.", "pg-notebook-copy"));
      else lockSec.append(
        el("strong", "Nota, comparação e gabarito bloqueados"),
        el("p", "Desbloqueie o Papiragram Pro para ver sua nota real, comparar seu desempenho com quem enviou e revisar questão por questão.", "pg-notebook-copy")
      );
      page.append(lockSec);

      const previewRows = el("div", null, "pg-native-results-list");
      const items = [
        ["Sua nota e aproveitamento", "Pro"],
        ...(preview.has_creator_benchmark ? [["Comparação com " + (preview.creator_name || "quem enviou"), "Pro"]] : []),
        ["Gabarito comentado completo", "Pro"]
      ];
      for (const [label, badge] of items) {
        const row = el("div", null, "pg-native-row");
        const copy = el("span", null, "pg-native-row-copy");
        copy.append(el("strong", label));
        row.append(copy, el("span", badge, "pg-native-row-badge"));
        previewRows.append(row);
      }
      if (!onRetry) page.append(previewRows);

      const actions = el("div", null, "pg-exam-start-box");
      const status = el("p", null, "pg-exam-status");
      status.setAttribute("role", "status");
      const unlockBtn = uiKit.actionButton({
        label: onRetry ? "Tentar enviar novamente" : "Desbloquear minha nota e gabarito",
        variant: "primary",
        onClick: async () => {
          if (!onRetry) {
            onUnlock?.();
            return;
          }
          unlockBtn.disabled = true;
          status.textContent = "Entregando simulado…";
          if (!await onRetry()) status.textContent = "Não deu para enviar. Confira a conexão e tente de novo.";
          unlockBtn.disabled = false;
        }
      });
      actions.append(unlockBtn, status);
      if (!isLoggedIn && typeof onLogin === "function") {
        const loginBtn = uiKit.actionButton({
          label: "Já sou Pro? Entrar na minha conta",
          variant: "secondary",
          fullWidth: true,
          onClick: () => onLogin()
        });
        actions.append(loginBtn);
      }
      page.append(actions);

      host.replaceChildren(page);
      host.scrollTop = 0;
    }

    function render({ host, report, section = "summary", activeFilter = "all", expandedCardId = null }) {
      const questions = Array.isArray(report.questions) ? report.questions : [];
      const page = el("div", null, "pg-native-page pg-exam-report-page");
      page.append(makeHeader("Resultado", "Voltar para montagem", onBackToSetup));

      const tabs = el("div", null, "pg-gam-tabs");
      tabs.setAttribute("role", "tablist");
      tabs.setAttribute("aria-label", "Resultado do simulado");
      const panel = el("section", null, "pg-exam-report-panel");
      panel.id = "pg-exam-report-panel";
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", "pg-exam-tab-" + section);
      for (const [id, label] of [["summary", "Resumo"], ["answerKey", "Gabarito"]]) {
        const tab = el("button", label, "pg-gam-tab" + (id === section ? " is-active" : ""));
        tab.type = "button";
        tab.id = "pg-exam-tab-" + id;
        tab.tabIndex = id === section ? 0 : -1;
        tab.setAttribute("role", "tab");
        tab.setAttribute("aria-selected", String(id === section));
        tab.setAttribute("aria-controls", panel.id);
        const select = next => {
          render({ host, report, section: next });
          host.querySelector("#pg-exam-tab-" + next)?.focus();
        };
        tab.addEventListener("click", () => select(id));
        tab.addEventListener("keydown", event => {
          const other = id === "summary" ? "answerKey" : "summary";
          const next = { ArrowLeft: other, ArrowRight: other, Home: "summary", End: "answerKey" }[event.key];
          if (!next) return;
          event.preventDefault();
          select(next);
        });
        tabs.append(tab);
      }
      page.append(tabs, panel);
      if (section === "answerKey") renderAnswerKey({ host, report, page: panel, questions, activeFilter, expandedCardId });
      else renderSummary({ host, report, page: panel, questions });
      host.replaceChildren(page);
      host.scrollTop = 0;
      if (expandedCardId) {
        const target = [...host.querySelectorAll("[data-review-card-id]")].find(item => item.dataset.reviewCardId === expandedCardId);
        const summary = target?.querySelector("summary");
        summary?.focus({ preventScroll: true });
        target?.scrollIntoView?.({ block: "start" });
      }
    }

    function renderSummary({ host, report, page, questions }) {
      const criterion = report.scoring_rule || report.criterion || "standard";
      const hero = el("section", null, "pg-exam-report-hero");
      if (report.time_expired) hero.append(el("p", "Tempo esgotado.", "pg-notebook-copy"));
      if (report.utilization_pct != null && charts?.renderDonutGauge) {
        const gaugeWrap = el("div", null, "pg-exam-report-gauge");
        gaugeWrap.append(charts.renderDonutGauge(report.utilization_pct, { label: "Aproveitamento" }));
        hero.append(gaugeWrap);
      }

      const score = criterion === "cebraspe" ? report.score_net : report.score_raw ?? report.correct;
      if (score != null && report.total != null) {
        const label = criterion === "cebraspe" ? "Nota líquida" : "Nota final";
        hero.append(el("strong", label + " · " + number(score) + "/" + number(report.total), "pg-exam-report-score"));
      }
      if (criterion === "cebraspe" && report.score_raw != null && report.total != null) {
        hero.append(el("p", "Nota bruta " + number(report.score_raw) + "/" + number(report.total) + " · 1 errada anula 1 certa", "pg-exam-hero-sub"));
      }

      const metrics = el("div", null, "pg-profile-stats pg-exam-metrics");
      for (const [value, label, tone] of [
        [report.correct, "Certas", "is-ok"], [report.incorrect, "Erradas", "is-err"], [report.blank, "Em branco", "is-muted"]
      ]) {
        if (value != null) metrics.append(makeMetric(number(value), label, tone));
      }
      if (metrics.childElementCount) hero.append(metrics);

      const average = report.avg_ms ?? (report.elapsed_ms != null && report.total > 0 ? report.elapsed_ms / report.total : null);
      const times = [];
      if (report.elapsed_ms != null) times.push("Tempo " + engine.formatTime(report.elapsed_ms));
      if (average != null) times.push("Média " + engine.formatTime(average) + "/questão");
      if (times.length) hero.append(el("p", times.join(" · "), "pg-exam-time-strip"));

      const heroActions = el("div", null, "pg-exam-hero-actions");
      const shareFeedback = el("p", "", "pg-exam-status");
      shareFeedback.setAttribute("role", "status");
      const shareBtn = uiKit.actionButton({
        label: "Compartilhar resultado",
        variant: "secondary",
        onClick: () => {
          const stories = root.Papiragram?.storyTemplates;
          const summary = getAnalytics?.()?.getSnapshot?.()?.summary || getProfile?.() || {};
          if (stories?.openExamPreview) {
            stories.openExamPreview(report, summary, shareBtn, msg => { shareFeedback.textContent = msg; });
          } else if (stories?.share) {
            stories.share(stories.extractExam(report, summary), msg => { shareFeedback.textContent = msg; });
          }
        }
      });
      if (score != null && report.total > 0) heroActions.append(shareBtn);

      if ([5, 10].includes(Number(report.total)) && report.mode !== "shared" && report.id && typeof onShareExamLink === "function") {
        const url = el("a", null, "pg-btn pg-btn--text");
        url.hidden = true;
        const linkBtn = uiKit.actionButton({
          label: "Compartilhar simulado por link (Pro)",
          variant: "secondary",
          fullWidth: true,
          onClick: async () => {
            const result = await onShareExamLink(report.id, linkBtn, msg => { shareFeedback.textContent = msg; });
            if (result?.shareUrl) {
              url.href = result.shareUrl;
              url.textContent = result.shareUrl;
              url.hidden = false;
            }
          }
        });
        heroActions.append(linkBtn, url);
      }
      heroActions.append(shareFeedback);
      hero.append(heroActions);
      page.append(hero);

      function metricRow(label, value) {
        const row = el("div", null, "pg-insight-row");
        row.append(el("span", label, "pg-insight-label"), el("strong", value, "pg-insight-val"));
        return row;
      }
      const cmp = report.comparison;
      if (cmp && (cmp.creator_score_net != null || cmp.creator_elapsed_ms != null)) {
        const cmpHead = el("div", null, "pg-section-head pg-exam-sec-head");
        cmpHead.append(el("h2", "Comparação com " + (cmp.creator_name || "quem enviou")));
        page.append(cmpHead);
        const yourStats = [];
        const creatorStats = [];
        if (report.score_net != null && cmp.creator_score_net != null && report.total != null) {
          yourStats.push(number(report.score_net) + "/" + number(report.total));
          creatorStats.push(number(cmp.creator_score_net) + "/" + number(report.total));
        }
        if (report.elapsed_ms != null && cmp.creator_elapsed_ms != null) {
          yourStats.push(engine.formatTime(report.elapsed_ms));
          creatorStats.push(engine.formatTime(cmp.creator_elapsed_ms));
        }
        if (yourStats.length) page.append(metricRow("Você", yourStats.join(" · ")), metricRow(cmp.creator_name || "Quem enviou", creatorStats.join(" · ")));
      }

      const disciplines = engine.reportDisciplineScores(questions);
      if (disciplines.length) {
        const head = el("div", null, "pg-section-head pg-exam-sec-head");
        head.append(el("h2", "Acertos por matéria"));
        page.append(head);
        for (const entry of disciplines) page.append(metricRow(entry.name, number(entry.correct) + " de " + number(entry.total)));
      }

      const errorsCount = report.errors_logged ?? questions.filter(q => q.logged_error).length;
      const archivedCount = questions.filter(q => q.archived_during_exam).length;

      if (errorsCount > 0 && typeof onOpenErrors === "function") {
        const errRow = el("button", null, "pg-native-row pg-exam-virada-row");
        errRow.type = "button";
        const errCopy = el("span", null, "pg-native-row-copy");
        errCopy.append(
          el("strong", "Caderno de Erros"),
          el("small", number(errorsCount) + (errorsCount === 1
            ? " questão errada foi enviada ao Caderno de Erros."
            : " questões erradas foram enviadas ao Caderno de Erros."))
        );
        const errRight = el("span", null, "pg-native-row-right");
        errRight.append(el("span", "Revisar", "pg-exam-row-action"));
        if (ICONS.chevronRight) {
          const chev = el("span", null, "pg-native-row-chev");
          chev.append(ICONS.chevronRight());
          errRight.append(chev);
        }
        errRow.append(errCopy, errRight);
        errRow.addEventListener("click", () => onOpenErrors());
        page.append(errRow);
      }
      if (archivedCount > 0) {
        page.append(el("p", number(archivedCount) + (archivedCount === 1
          ? " questão foi arquivada durante a prova e ficou fora do Caderno de Erros."
          : " questões foram arquivadas durante a prova e ficaram fora do Caderno de Erros."), "pg-exam-inline-note"));
      }

      const radar = engine.computeLostTimeRadar(report, 3).filter(item => item.card_id && questions.some(q => q.card_id === item.card_id));
      if (radar.length) {
        const rHead = el("div", null, "pg-section-head pg-exam-sec-head");
        rHead.append(el("h2", "Radar de tempo perdido"), el("span", "Toque para abrir", "pg-section-sub"));
        page.append(rHead);

        const rList = el("div", null, "pg-native-results-list");
        for (const item of radar) {
          const row = el("button", null, "pg-native-row");
          row.type = "button";
          const outcome = item.is_correct === true ? "Acertou" : item.is_correct === false ? "Errou" : "Em branco";
          const copy = el("span", null, "pg-native-row-copy");
          copy.append(
            el("strong", "Questão " + number(item.question_number) + " · " + (item.topic || item.discipline || "Questão")),
            el("small", [item.discipline, outcome].filter(Boolean).join(" · "))
          );
          const right = el("span", null, "pg-native-row-right");
          right.append(el("span", engine.formatTime(item.tempo_ms), "pg-native-row-val"));
          if (ICONS.chevronRight) {
            const chev = el("span", null, "pg-native-row-chev");
            chev.append(ICONS.chevronRight());
            right.append(chev);
          }
          row.append(copy, right);
          row.addEventListener("click", () => render({ host, report, section: "answerKey", expandedCardId: item.card_id }));
          rList.append(row);
        }
        page.append(rList);
      }

      const footerActions = el("div", null, "pg-exam-start-box");
      const newBtn = uiKit.actionButton({
        label: "Montar novo simulado",
        variant: "primary",
        onClick: () => onBackToSetup()
      });
      footerActions.append(newBtn);
      page.append(footerActions);

    }

    function appendSaveControl(details, body, question) {
      const bind = root.Papiragram?.cards?.bindCardSave;
      const userId = getProfile?.()?.user_id || root.mhSync?.getSessionUserId?.();
      if (!bind || !userId || !question.card_id || question.archived_during_exam || !api?.setCardSaved) return;
      const control = uiKit.actionButton({ label: "Salvar questão", variant: "secondary" });
      const status = el("p", null, "pg-exam-status");
      status.setAttribute("role", "status");
      body.append(control, status);
      const init = () => {
        if (!details.open) return;
        details.removeEventListener("toggle", init);
        bind({
          button: control, api, userId, cardId: question.card_id,
          render: saved => { control.textContent = saved ? "Remover dos salvos" : "Salvar questão"; },
          onSaved: saved => { status.textContent = saved ? "Questão salva." : "Questão removida dos salvos."; },
          onSavedLimit: () => onPaywall?.("caderno_cirurgico"),
          onError: () => { status.textContent = "Não deu para atualizar os salvos. Tente de novo."; }
        });
      };
      if (details.open) init();
      else details.addEventListener("toggle", init);
    }

    function renderAnswerKey({ host, report, page, questions, activeFilter, expandedCardId }) {
      const counts = Object.fromEntries(REVIEW_FILTERS.map(({ id }) => [id, engine.filterReportQuestions(questions, id).length]));
      const hasDoubts = questions.some(question => Object.hasOwn(question, "doubt"));
      const completeOutcomes = questions.every(question => engine.reportQuestionOutcome(question));
      const chipsWrap = el("div", null, "pg-exam-review-chips-wrap");
      const chips = uiKit.chipBar({
        items: REVIEW_FILTERS.map(f => ({ id: f.id, label: (f.id === "doubt" && !hasDoubts) || (["wrong", "blank"].includes(f.id) && !completeOutcomes)
          ? f.label : f.label + " (" + number(counts[f.id]) + ")" })),
        value: activeFilter,
        ariaLabel: "Filtrar questões do gabarito",
        flush: true,
        onSelect: id => {
          render({ host, report, section: "answerKey", activeFilter: id });
          host.querySelector('.pg-exam-review-chips-wrap [aria-pressed="true"]')?.focus();
        }
      });
      chipsWrap.append(chips);
      page.append(chipsWrap);

      const filtered = engine.filterReportQuestions(questions, activeFilter);
      const listWrap = el("div", null, "pg-exam-review-list");
      if (!filtered.length) {
        listWrap.append(el("p", "Nenhuma questão neste filtro.", "pg-exam-inline-note"));
      } else {
        for (const q of filtered) {
          const qNum = q.question_number || (questions.indexOf(q) + 1);
          const item = el("details", null, "pg-exam-review-item");
          item.dataset.reviewCardId = q.card_id;
          if ((expandedCardId && expandedCardId === q.card_id) || (!expandedCardId && filtered.length <= 3)) item.open = true;

          const summary = el("summary", null, "pg-exam-review-summary");
          const sLeft = el("div", null, "pg-exam-review-head");
          const sTitle = el("strong", "#" + number(qNum) + " · " + (q.topic || q.discipline || "Questão"), "pg-exam-review-title");
          const sPills = el("div", null, "pg-exam-review-pills");
          const outcome = engine.reportQuestionOutcome(q);
          const statusLabel = { correct: "Acertou", wrong: "Errou", blank: "Em branco" }[outcome] || "Resposta sem registro";
          const statusLevel = outcome === "correct" ? "dominado" : outcome === "wrong" ? "novo" : "";
          const statusPill = el("span", statusLabel, "pg-soft-pill");
          if (statusLevel) statusPill.setAttribute("data-level", statusLevel);
          sPills.append(statusPill);
          if (q.doubt) {
            const doubtPill = el("span", "Dúvida", "pg-soft-pill");
            doubtPill.setAttribute("data-level", "consolidacao");
            sPills.append(doubtPill);
          }
          sLeft.append(sTitle, sPills);

          const sRight = el("span", null, "pg-exam-review-right");
          const duration = q.tempo_ms ?? q.elapsed_ms;
          if (duration != null) sRight.append(el("span", engine.formatTime(duration), "pg-native-row-val"));
          if (ICONS.chevronDown) {
            const chev = el("span", null, "pg-native-disclosure-chevron");
            chev.append(ICONS.chevronDown());
            sRight.append(chev);
          }
          summary.append(sLeft, sRight);
          item.append(summary);

          const body = el("div", null, "pg-exam-review-body");
          if (q.archived_during_exam) {
            body.append(el("p", "Card arquivado durante a prova. Pontuação mantida apenas neste simulado.", "pg-exam-rule-note"));
          }
          const metaLine = [q.discipline, q.banca].filter(Boolean).join(" · ");
          if (metaLine) body.append(el("span", metaLine, "pg-exam-review-meta"));

          const stem = el("div", null, "ig-question-text pg-exam-stem");
          richText(stem, q.enunciado || "");
          body.append(stem);

          const opts = el("div", null, "pg-exam-review-opts");
          for (const opt of (q.alternativas || [])) {
            const isGab = q.gabarito === opt.id;
            const isSel = q.selected_option === opt.id;
            const optRow = el("div", null, "pg-exam-review-opt" + (isGab ? " is-right" : isSel && !isGab ? " is-wrong" : ""));
            const optTop = el("div", null, "pg-exam-review-opt-top");
            optTop.append(el("span", opt.id, "ig-opt__let"));
            const optBody = el("div", null, "pg-exam-review-opt-body");
            const optText = el("div", null, "pg-exam-text");
            richText(optText, opt.texto || "");
            optBody.append(optText);
            if (isGab || isSel) {
              const tags = [];
              if (isGab) tags.push("Gabarito");
              if (isSel) tags.push("Sua resposta");
              optBody.append(el("small", tags.join(" · "), "pg-exam-review-opt-tag"));
            }
            optTop.append(optBody);
            optRow.append(optTop);
            opts.append(optRow);
          }
          body.append(opts);

          const comment = el("div", null, "ig-comment pg-exam-review-comment");
          comment.append(el("strong", "Comentário"));
          const commBody = el("div", null, "pg-exam-text");
          richText(commBody, q.comentario || "Comentário indisponível.");
          comment.append(commBody);
          if (q.normative_basis && typeof root.Papiragram?.normativeBasisBlock === "function") {
            const basis = root.Papiragram.normativeBasisBlock(q.normative_basis);
            if (basis) comment.append(basis);
          } else if (q.normative_basis?.excerpt) {
            const basis = el("div", null, "pg-exam-review-basis");
            if (q.normative_basis.ref) basis.append(el("strong", q.normative_basis.ref));
            const ex = el("div", null, "pg-exam-text");
            richText(ex, q.normative_basis.excerpt);
            basis.append(ex);
            comment.append(basis);
          }
          if (q.ponto_chave) {
            const cleanTip = String(q.ponto_chave).trim();
            if (cleanTip) {
              const tipText = /^macete\s*:/i.test(cleanTip) ? cleanTip : "Macete: " + cleanTip;
              const tip = el("p", null, "ig-comment__tip");
              if (typeof uiKit?.appendHighlightedText === "function") uiKit.appendHighlightedText(tip, tipText);
              else richText(tip, tipText);
              comment.append(tip);
            }
          }
          if (q.comentario || q.normative_basis?.excerpt || q.ponto_chave) body.append(comment);
          appendSaveControl(item, body, q);
          item.append(body);
          listWrap.append(item);
        }
      }
      page.append(listWrap);
    }

    return { render, renderLockedSharedPreview };
  }

  root.Papiragram = Object.assign(root.Papiragram || {}, {
    examReport: Object.freeze({ buildReportModule, REVIEW_FILTERS })
  });
})(typeof window !== "undefined" ? window : globalThis);
