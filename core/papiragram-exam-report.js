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

    function makeHeader(titleText, ariaLabel, onBack) {
      const backBtn = el("button", null, "pg-circle-btn");
      backBtn.type = "button";
      backBtn.setAttribute("aria-label", ariaLabel);
      if (ICONS.chevronLeft) backBtn.append(ICONS.chevronLeft());
      else backBtn.textContent = "<";
      backBtn.addEventListener("click", onBack);

      const header = el("header", null, "pg-native-header");
      const leftSlot = el("div", null, "pg-native-header-slot");
      leftSlot.append(backBtn);
      const rightSlot = el("div", null, "pg-native-header-slot");
      rightSlot.setAttribute("aria-hidden", "true");
      header.append(leftSlot, el("h1", titleText, "pg-native-header-title"), rightSlot);
      return header;
    }

    function makeMetric(value, label, toneCls = "") {
      const cell = el("div", null, "pg-exam-metric" + (toneCls ? " " + toneCls : ""));
      cell.append(
        el("strong", String(value), "pg-exam-metric-val"),
        el("span", label, "pg-exam-metric-lbl")
      );
      return cell;
    }

    function renderLockedSharedPreview({ host, preview, isLoggedIn = false, onUnlock, onLogin, onBack }) {
      const page = el("div", null, "pg-native-page pg-exam-report-page");
      page.append(makeHeader("Resultado pronto", "Voltar", () => (onBack || onBackToSetup)()));

      const hero = el("section", null, "pg-exam-report-hero");
      hero.append(
        el("strong", preview.title || "Simulado compartilhado", "pg-exam-report-score"),
        el("p", "Enviado por " + (preview.creator_name || "Concurseiro") + " · " +
          number(preview.answered) + " de " + number(preview.question_count) + " respondidas · " +
          engine.formatTime(preview.elapsed_ms), "pg-exam-hero-sub")
      );
      page.append(hero);

      const lockSec = el("div", null, "pg-exam-section-copy");
      lockSec.append(
        el("strong", "Nota, comparação e gabarito bloqueados"),
        el("p", "Desbloqueie o Papiragram Pro para ver sua nota real, comparar seu desempenho com quem enviou e revisar questão por questão.", "pg-notebook-copy")
      );
      page.append(lockSec);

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
      unlockBtn.className = "pg-nf-apply";
      actions.append(unlockBtn);
      if (!isLoggedIn && typeof onLogin === "function") {
        const loginBtn = button("Já sou Pro? Entrar na minha conta", () => onLogin());
        loginBtn.className = "pg-exam-sec-btn";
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

      page.append(makeHeader("Resultado", "Voltar para montagem", () => onBackToSetup()));

      const hero = el("section", null, "pg-exam-report-hero");
      if (charts?.renderDonutGauge) {
        const gaugeWrap = el("div", null, "pg-exam-report-gauge");
        gaugeWrap.append(charts.renderDonutGauge(report.utilization_pct, { label: "Aproveitamento" }));
        hero.append(gaugeWrap);
      }

      const scoreText = criterion === "cebraspe"
        ? "Nota líquida · " + number(report.score_net) + "/" + number(report.total)
        : "Nota final · " + number(report.score_raw) + "/" + number(report.total);
      hero.append(el("strong", scoreText, "pg-exam-report-score"));

      if (criterion === "cebraspe") {
        hero.append(el("p", "Nota bruta " + number(report.score_raw) + "/" + number(report.total) + " · 1 errada anula 1 certa", "pg-exam-hero-sub"));
      }

      const metrics = el("div", null, "pg-exam-metrics");
      metrics.append(
        makeMetric(number(report.correct), "Certas", "is-ok"),
        makeMetric(number(report.incorrect), "Erradas", "is-err"),
        makeMetric(number(report.blank), "Em branco", "is-muted")
      );
      hero.append(metrics);

      const timeStrip = el("div", null, "pg-exam-time-strip");
      timeStrip.append(
        el("span", "Tempo " + engine.formatTime(report.elapsed_ms)),
        el("span", "·", "pg-exam-time-sep"),
        el("span", "Média " + engine.formatTime(report.avg_ms) + "/questão")
      );
      hero.append(timeStrip);

      const heroActions = el("div", null, "pg-exam-hero-actions");
      const shareFeedback = el("p", "", "pg-exam-status");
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
      shareBtn.className = "pg-nf-apply";
      heroActions.append(shareBtn);

      if ([5, 10].includes(Number(report.total)) && report.mode !== "shared" && report.id && typeof onShareExamLink === "function") {
        const linkBtn = button("Compartilhar simulado por link (Pro)", () => onShareExamLink(report.id, linkBtn, msg => {
          shareFeedback.textContent = msg;
        }));
        linkBtn.className = "pg-exam-sec-btn";
        heroActions.append(linkBtn);
      }
      heroActions.append(shareFeedback);
      hero.append(heroActions);
      page.append(hero);

      if (report.comparison) {
        const cmp = report.comparison;
        const cmpHead = el("div", null, "pg-section-head pg-exam-sec-head");
        cmpHead.append(el("h2", "Comparação direta · " + (cmp.creator_name || "Quem enviou")));
        page.append(cmpHead);

        if (cmp.has_creator_benchmark) {
          const diff = Number(cmp.score_diff || 0);
          const diffTxt = diff > 0
            ? "Você fez " + number(diff) + (diff === 1 ? " ponto" : " pontos") + " a mais."
            : diff < 0
              ? "Ficou " + number(Math.abs(diff)) + (Math.abs(diff) === 1 ? " ponto" : " pontos") + " atrás."
              : "Empate exato na pontuação!";

          const rowYou = el("div", null, "pg-insight-row");
          rowYou.append(
            el("span", "Você", "pg-insight-label"),
            el("strong", number(report.score_net) + "/" + number(report.total) + " (" + charts.percent(report.utilization_pct) + ") · " + engine.formatTime(report.elapsed_ms), "pg-insight-val")
          );
          const rowCreator = el("div", null, "pg-insight-row");
          rowCreator.append(
            el("span", cmp.creator_name || "Criador", "pg-insight-label"),
            el("strong", number(cmp.creator_score_net) + "/" + number(report.total) + " (" + charts.percent(cmp.creator_utilization_pct) + ") · " + engine.formatTime(cmp.creator_elapsed_ms), "pg-insight-val")
          );
          const cmpNote = el("p", diffTxt, "pg-exam-inline-note");
          page.append(rowYou, rowCreator, cmpNote);
        } else {
          page.append(el("p", "Você concluiu este simulado antes de " + (cmp.creator_name || "quem enviou") + ". Seu resultado ficou salvo para comparação.", "pg-exam-inline-note"));
        }
      }

      const errorsCount = questions.filter(q => q.logged_error).length;
      const archivedCount = questions.filter(q => q.archived_during_exam).length;

      if (errorsCount > 0 && typeof onOpenErrors === "function") {
        const errRow = el("button", null, "pg-native-row pg-exam-virada-row");
        errRow.type = "button";
        const errCopy = el("span", null, "pg-native-row-copy");
        errCopy.append(
          el("strong", "Virada de Chave ativada"),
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
      } else {
        const virRow = el("div", null, "pg-native-row pg-exam-virada-row");
        const virCopy = el("span", null, "pg-native-row-copy");
        virCopy.append(
          el("strong", errorsCount > 0 ? "Virada de Chave ativada" : "Virada de Chave"),
          el("small", errorsCount > 0
            ? number(errorsCount) + (errorsCount === 1
              ? " questão errada foi enviada ao Caderno de Erros."
              : " questões erradas foram enviadas ao Caderno de Erros.")
            : "Nenhuma questão errada pendente adicionada ao Caderno de Erros.")
        );
        virRow.append(virCopy);
        page.append(virRow);
      }
      if (archivedCount > 0) {
        page.append(el("p", number(archivedCount) + (archivedCount === 1
          ? " questão foi arquivada durante a prova e ficou fora do Caderno de Erros."
          : " questões foram arquivadas durante a prova e ficaram fora do Caderno de Erros."), "pg-exam-inline-note"));
      }

      const radar = engine.computeLostTimeRadar(report, 3);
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
          row.addEventListener("click", () => {
            render({ host, report, activeFilter: "all", expandedCardId: item.card_id });
            const target = host.querySelector('[data-review-card-id="' + item.card_id + '"]');
            target?.scrollIntoView?.({ behavior: "smooth", block: "start" });
          });
          rList.append(row);
        }
        page.append(rList);
      }

      const gHead = el("div", null, "pg-section-head pg-exam-sec-head");
      gHead.append(el("h2", "Gabarito comentado"));
      page.append(gHead);

      const counts = {
        all: questions.length,
        wrong: questions.filter(q => q.is_correct === false).length,
        blank: questions.filter(q => q.selected_option === null || q.selected_option === undefined).length,
        doubt: questions.filter(q => Boolean(q.doubt)).length
      };
      const chipsWrap = el("div", null, "pg-exam-review-chips-wrap");
      const chips = el("div", null, "pg-exam-chips-scroll");
      for (const f of REVIEW_FILTERS) {
        const chip = el("button", f.label + " (" + number(counts[f.id]) + ")", "pg-nf-chip");
        chip.type = "button";
        const active = activeFilter === f.id;
        chip.setAttribute("aria-pressed", String(active));
        if (active) chip.classList.add("is-active");
        chip.addEventListener("click", () => render({ host, report, activeFilter: f.id, expandedCardId: null }));
        chips.append(chip);
      }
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
          if (expandedCardId === q.card_id || filtered.length <= 3) item.open = true;

          const summary = el("summary", null, "pg-exam-review-summary");
          const sLeft = el("div", null, "pg-exam-review-head");
          const sTitle = el("strong", "#" + number(qNum) + " · " + (q.topic || q.discipline || "Questão"), "pg-exam-review-title");
          const sPills = el("div", null, "pg-exam-review-pills");
          const statusLabel = q.is_correct === true ? "Acertou" : q.is_correct === false ? "Errou" : "Em branco";
          const statusCls = q.is_correct === true ? "is-ok" : q.is_correct === false ? "is-err" : "is-blank";
          sPills.append(el("span", statusLabel, "pg-exam-status-pill " + statusCls));
          if (q.doubt) sPills.append(el("span", "Dúvida", "pg-exam-status-pill is-doubt"));
          sLeft.append(sTitle, sPills);

          const sRight = el("span", null, "pg-exam-review-right");
          sRight.append(el("span", engine.formatTime(q.tempo_ms ?? q.elapsed_ms ?? 0), "pg-native-row-val"));
          if (ICONS.chevronDown) {
            const chev = el("span", null, "pg-exam-review-chev");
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
      newBtn.className = "pg-nf-apply";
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
