(function (root) {
  "use strict";

  const REVIEW_FILTERS = [
    { id: "all", label: "Todas" },
    { id: "wrong", label: "Erradas" },
    { id: "blank", label: "Em branco" },
    { id: "doubt", label: "Dúvidas" }
  ];

  function buildReportModule({ ui, uiKit, charts, engine, richText, getProfile, getAnalytics, onBackToSetup, onOpenErrors, onShareExamLink }) {
    const { element: el, button } = ui;
    const ICONS = uiKit?.ICONS || {};
    const number = uiKit?.number || (v => String(v ?? 0));

    function renderLockedSharedPreview({ host, preview, isLoggedIn = false, onUnlock, onLogin, onBack }) {
      const page = el("div", null, "pg-native-page pg-exam-report-page");

      const backBtn = el("button", null, "pg-circle-btn");
      backBtn.type = "button";
      backBtn.setAttribute("aria-label", "Voltar");
      if (ICONS.chevronLeft) backBtn.append(ICONS.chevronLeft());
      else backBtn.textContent = "<";
      backBtn.addEventListener("click", () => (onBack || onBackToSetup)());

      const header = el("header", null, "pg-native-header");
      const leftSlot = el("div", null, "pg-native-header-slot");
      leftSlot.append(backBtn);
      const rightSlot = el("div", null, "pg-native-header-slot");
      rightSlot.setAttribute("aria-hidden", "true");
      header.append(leftSlot, el("h1", "Resultado pronto", "pg-native-header-title"), rightSlot);
      page.append(header);

      const hero = el("section", null, "pg-exam-report-hero");
      hero.append(
        el("strong", preview.title || "Simulado compartilhado", "pg-exam-report-score"),
        el("p", "Enviado por " + (preview.creator_name || "Concurseiro") + " · " +
          number(preview.answered) + " de " + number(preview.question_count) + " respondidas · " +
          engine.formatTime(preview.elapsed_ms), "pg-notebook-copy")
      );

      const divLock = el("div", null, "pg-section-divider");
      divLock.setAttribute("aria-hidden", "true");
      const lockSec = el("div", null, "pg-exam-section-copy");
      lockSec.append(
        el("strong", "Nota, comparação e gabarito bloqueados"),
        el("p", "Desbloqueie o Papiragram Pro para ver sua nota real, comparar seu desempenho com quem enviou e revisar questão por questão.", "pg-notebook-copy")
      );
      page.append(hero, divLock, lockSec);

      const previewRows = el("div", null, "pg-native-results-list");
      const items = [
        ["Sua nota e aproveitamento", "Pro"],
        [preview.has_creator_benchmark ? "Comparação direta com " + (preview.creator_name || "quem enviou") : "Comparação de tempo", "Pro"],
        ["Gabarito comentado completo", "Pro"]
      ];
      for (const [label, badge] of items) {
        const row = el("div", null, "pg-native-row");
        const copy = el("span", null, "pg-native-row-copy");
        copy.append(el("strong", label));
        row.append(copy, el("span", badge, "pg-native-row-badge"));
        previewRows.append(row);
      }
      page.append(previewRows);

      const actions = el("div", null, "pg-exam-start-box");
      const unlockBtn = button("Desbloquear minha nota e gabarito", () => onUnlock?.(), true);
      unlockBtn.classList.add("pg-nf-apply");
      actions.append(unlockBtn);
      if (!isLoggedIn && typeof onLogin === "function") {
        const loginBtn = button("Já sou Pro? Entrar na minha conta", () => onLogin());
        loginBtn.className = "pg-pill-btn";
        actions.append(loginBtn);
      }
      page.append(actions);

      host.replaceChildren(page);
      host.scrollTop = 0;
    }

    function render({ host, report, activeFilter = "all", expandedCardId = null }) {
      const criterion = report.scoring_rule || report.criterion || "standard";
      const questions = Array.isArray(report.questions) ? report.questions : [];
      const page = el("div", null, "pg-native-page pg-exam-report-page");

      const backBtn = el("button", null, "pg-circle-btn");
      backBtn.type = "button";
      backBtn.setAttribute("aria-label", "Voltar para montagem");
      if (ICONS.chevronLeft) backBtn.append(ICONS.chevronLeft());
      else backBtn.textContent = "<";
      backBtn.addEventListener("click", () => onBackToSetup());

      const header = el("header", null, "pg-native-header");
      const leftSlot = el("div", null, "pg-native-header-slot");
      leftSlot.append(backBtn);
      const rightSlot = el("div", null, "pg-native-header-slot");
      rightSlot.setAttribute("aria-hidden", "true");
      header.append(leftSlot, el("h1", "Resultado", "pg-native-header-title"), rightSlot);
      page.append(header);

      const hero = el("section", null, "pg-exam-report-hero");
      if (charts?.renderDonutGauge) {
        hero.append(charts.renderDonutGauge(report.utilization_pct, { label: "Aproveitamento" }));
      }
      const primaryScore = criterion === "cebraspe"
        ? "Nota líquida · " + number(report.score_net) + "/" + number(report.total)
        : "Nota final · " + number(report.score_raw) + "/" + number(report.total);
      hero.append(el("strong", primaryScore, "pg-exam-report-score"));
      if (criterion === "cebraspe") {
        hero.append(el("p", "Nota bruta: " + number(report.score_raw) + "/" + number(report.total) + " (1 errada anula 1 certa)", "pg-notebook-copy"));
      }
      hero.append(
        el("p", number(report.correct) + " certas · " + number(report.incorrect) + " erradas · " + number(report.blank) + " em branco", "pg-notebook-copy"),
        el("p", "Tempo total: " + engine.formatTime(report.elapsed_ms) + " · Média por questão: " + engine.formatTime(report.avg_ms), "pg-notebook-copy")
      );

      const shareFeedback = el("p", "", "pg-notebook-copy");
      shareFeedback.setAttribute("role", "status");
      const shareBtn = button("Compartilhar resultado", () => {
        const stories = root.Papiragram?.storyTemplates;
        const summary = getAnalytics?.()?.getSnapshot?.()?.summary || getProfile?.() || {};
        if (stories?.openExamPreview) {
          stories.openExamPreview(report, summary, shareBtn, msg => { shareFeedback.textContent = msg; });
        } else if (stories?.share) {
          stories.share(stories.extractExam(report, summary), msg => { shareFeedback.textContent = msg; });
        }
      }, true);
      shareBtn.classList.add("pg-nf-apply");
      hero.append(shareBtn, shareFeedback);
      if ([5, 10].includes(Number(report.total)) && report.mode !== "shared" && report.id && typeof onShareExamLink === "function") {
        const linkBtn = button("Compartilhar simulado por link (Pro)", () => onShareExamLink(report.id, linkBtn, msg => {
          shareFeedback.textContent = msg;
        }));
        linkBtn.className = "pg-pill-btn";
        hero.append(linkBtn);
      }
      page.append(hero);

      if (report.comparison) {
        const cmp = report.comparison;
        const divCmp = el("div", null, "pg-section-divider");
        divCmp.setAttribute("aria-hidden", "true");
        const cmpSec = el("div", null, "pg-exam-section-copy");
        cmpSec.append(el("strong", "Comparação direta · " + (cmp.creator_name || "Quem enviou")));
        if (cmp.has_creator_benchmark) {
          const diff = Number(cmp.score_diff || 0);
          const diffTxt = diff > 0
            ? "Você fez " + number(diff) + (diff === 1 ? " ponto" : " pontos") + " a mais."
            : diff < 0
              ? "Ficou " + number(Math.abs(diff)) + (Math.abs(diff) === 1 ? " ponto" : " pontos") + " atrás."
              : "Empate exato na pontuação!";
          cmpSec.append(
            el("p", "Sua nota: " + number(report.score_net) + "/" + number(report.total) +
              " (" + charts.percent(report.utilization_pct) + ") · " +
              (cmp.creator_name || "Criador") + ": " + number(cmp.creator_score_net) + "/" + number(report.total) +
              " (" + charts.percent(cmp.creator_utilization_pct) + ")", "pg-notebook-copy"),
            el("p", "Seu tempo: " + engine.formatTime(report.elapsed_ms) + " · Tempo de quem enviou: " +
              engine.formatTime(cmp.creator_elapsed_ms) + " · " + diffTxt, "pg-notebook-copy")
          );
        } else {
          cmpSec.append(el("p", "Você concluiu este simulado antes de " + (cmp.creator_name || "quem enviou") + ". Seu resultado ficou salvo para comparação.", "pg-notebook-copy"));
        }
        page.append(divCmp, cmpSec);
      }

      const errorsCount = questions.filter(q => q.logged_error).length;
      const archivedCount = questions.filter(q => q.archived_during_exam).length;

      const divVir = el("div", null, "pg-section-divider");
      divVir.setAttribute("aria-hidden", "true");
      const viradaSec = el("div", null, "pg-exam-section-copy");
      if (errorsCount > 0) {
        viradaSec.append(
          el("strong", "Virada de Chave ativada"),
          el("p", number(errorsCount) + (errorsCount === 1
            ? " questão errada foi enviada ao Caderno de Erros para voltar no seu feed."
            : " questões erradas foram enviadas ao Caderno de Erros para voltar no seu feed."), "pg-notebook-copy")
        );
        if (typeof onOpenErrors === "function") {
          const errBtn = button("Revisar meus erros", () => onOpenErrors());
          errBtn.className = "pg-nf-clear";
          viradaSec.append(errBtn);
        }
      } else {
        viradaSec.append(
          el("strong", "Virada de Chave"),
          el("p", "Nenhuma questão errada pendente foi adicionada ao Caderno de Erros neste simulado.", "pg-notebook-copy")
        );
      }
      if (archivedCount > 0) {
        viradaSec.append(el("p", number(archivedCount) + (archivedCount === 1
          ? " questão foi arquivada durante a prova, entrou no seu placar mas ficou fora do Caderno de Erros."
          : " questões foram arquivadas durante a prova, entraram no seu placar mas ficaram fora do Caderno de Erros."), "pg-notebook-copy"));
      }
      page.append(divVir, viradaSec);

      const radar = engine.computeLostTimeRadar(report, 3);
      if (radar.length) {
        const divR = el("div", null, "pg-section-divider");
        divR.setAttribute("aria-hidden", "true");
        page.append(divR);

        const rHead = el("div", null, "pg-section-head");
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
          row.addEventListener("click", () => {
            render({ host, report, activeFilter: "all", expandedCardId: item.card_id });
            const target = host.querySelector('[data-review-card-id="' + item.card_id + '"]');
            target?.scrollIntoView?.({ behavior: "smooth", block: "start" });
          });
          rList.append(row);
        }
        page.append(rList);
      }

      const divG = el("div", null, "pg-section-divider");
      divG.setAttribute("aria-hidden", "true");
      page.append(divG);

      const gHead = el("div", null, "pg-section-head");
      gHead.append(el("h2", "Gabarito comentado"));
      page.append(gHead);

      const counts = {
        all: questions.length,
        wrong: questions.filter(q => q.is_correct === false).length,
        blank: questions.filter(q => q.selected_option === null || q.selected_option === undefined).length,
        doubt: questions.filter(q => Boolean(q.doubt)).length
      };
      const chips = el("div", null, "pg-nf-chips pg-exam-chips pg-exam-review-chips");
      for (const f of REVIEW_FILTERS) {
        const chip = el("button", f.label + " (" + number(counts[f.id]) + ")", "pg-nf-chip");
        chip.type = "button";
        const active = activeFilter === f.id;
        chip.setAttribute("aria-pressed", String(active));
        if (active) chip.classList.add("is-active");
        chip.addEventListener("click", () => render({ host, report, activeFilter: f.id, expandedCardId: null }));
        chips.append(chip);
      }
      page.append(chips);

      const filtered = engine.filterReportQuestions(questions, activeFilter);
      const listWrap = el("div", null, "pg-exam-review-list");
      if (!filtered.length) {
        listWrap.append(el("p", "Nenhuma questão neste filtro.", "pg-notebook-copy"));
      } else {
        for (const q of filtered) {
          const qNum = q.question_number || (questions.indexOf(q) + 1);
          const item = el("details", null, "pg-exam-review-item");
          item.dataset.reviewCardId = q.card_id;
          if (expandedCardId === q.card_id || filtered.length <= 3) item.open = true;

          const summary = el("summary", null, "pg-exam-review-summary");
          const sLeft = el("span", null, "pg-exam-review-head");
          const statusLabel = q.is_correct === true ? "Acertou" : q.is_correct === false ? "Errou" : "Em branco";
          const statusCls = q.is_correct === true ? "is-ok" : q.is_correct === false ? "is-err" : "is-blank";
          sLeft.append(
            el("strong", "#" + number(qNum) + " · " + (q.topic || q.discipline || "Questão")),
            el("span", statusLabel, "pg-exam-status-pill " + statusCls)
          );
          if (q.doubt) sLeft.append(el("span", "Dúvida", "pg-exam-status-pill is-doubt"));
          const sTime = el("span", engine.formatTime(q.tempo_ms ?? q.elapsed_ms ?? 0), "pg-native-row-val");
          summary.append(sLeft, sTime);
          item.append(summary);

          const body = el("div", null, "pg-exam-review-body");
          if (q.archived_during_exam) {
            body.append(el("p", "Card arquivado durante a prova. Pontuação mantida apenas neste simulado.", "pg-exam-rule-note"));
          }
          body.append(el("small", [q.discipline, q.banca].filter(Boolean).join(" · "), "pg-notebook-copy"));

          const stem = el("div", null, "pg-exam-text");
          richText(stem, q.enunciado || "");
          body.append(stem);

          const opts = el("div", null, "pg-exam-review-opts");
          for (const opt of (q.alternativas || [])) {
            const isGab = q.gabarito === opt.id;
            const isSel = q.selected_option === opt.id;
            const optRow = el("div", null, "pg-exam-review-opt" + (isGab ? " is-right" : isSel && !isGab ? " is-wrong" : ""));
            const badges = [opt.id];
            if (isGab) badges.push("Gabarito");
            if (isSel) badges.push("Sua resposta");
            const optText = el("div", null, "pg-exam-text");
            richText(optText, opt.texto || "");
            optRow.append(el("strong", badges.join(" · ")), optText);
            opts.append(optRow);
          }
          body.append(opts);

          const comment = el("div", null, "ig-comment pg-exam-review-comment");
          comment.append(el("strong", "Comentário"));
          const commBody = el("div", null, "pg-exam-text");
          richText(commBody, q.comentario || "Comentário indisponível.");
          comment.append(commBody);
          if (q.normative_basis?.excerpt) {
            const basis = el("div", null, "pg-exam-review-basis");
            if (q.normative_basis.ref) basis.append(el("strong", q.normative_basis.ref));
            const ex = el("div", null, "pg-exam-text");
            richText(ex, q.normative_basis.excerpt);
            basis.append(ex);
            comment.append(basis);
          }
          if (q.ponto_chave) {
            const tip = el("div", null, "ig-comment__tip");
            richText(tip, q.ponto_chave);
            comment.append(tip);
          }
          body.append(comment);
          item.append(body);
          listWrap.append(item);
        }
      }
      page.append(listWrap);

      const footerActions = el("div", null, "pg-exam-start-box");
      const newBtn = button("Montar novo simulado", () => onBackToSetup(), true);
      newBtn.classList.add("pg-nf-apply");
      footerActions.append(newBtn);
      page.append(footerActions);

      host.replaceChildren(page);
    }

    return { render, renderLockedSharedPreview };
  }

  root.Papiragram = Object.assign(root.Papiragram || {}, {
    examReport: Object.freeze({ buildReportModule, REVIEW_FILTERS })
  });
})(typeof window !== "undefined" ? window : globalThis);
