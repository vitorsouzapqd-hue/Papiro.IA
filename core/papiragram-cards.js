(function (root) {
  "use strict";

  const brand = typeof require === "function" ? require("./brand.js") : root.Papiragram.brand;
  const uiKit = (typeof require === "function" ? require("./papiragram-ui-kit.js") : root.Papiragram?.uiKit) || {};
  const carouselMod = (typeof require === "function" ? require("./papiragram-carousel.js") : root.Papiragram?.carousel) || {};

  const { element, ICONS, richInto, number, applyDisciplineAvatar, disciplineAvatar, disciplineInitials, engagementFor } = uiKit;
  const LETTERS = ["A", "B", "C", "D", "E"];
  const adaptiveLabels = Object.freeze({
    "risk-p1": "Ponto de atenção P1",
    risk: "Ponto de atenção",
    review: "Revisão espaçada",
    progress: "Perto do próximo nível",
    reinforcement: "Reforço do conceito",
    "reinforcement-topic": "Reforço do tópico",
    validation: "Teste o que revisou",
    breather: "Pausa leve"
  });

  function bindCardSave({ button, api, userId, cardId, initialSaved, getAnswerEvent, isBusy,
    render, onSaved, onSavedLimit, onError }) {
    const outbox = root.Papiragram?.offlineQueue;
    const queuedSaved = outbox?.savedValue(userId, cardId);
    let revision = 0;
    let saved;

    function sync(value) {
      saved = Boolean(value);
      button.disabled = false;
      button.setAttribute("aria-pressed", String(saved));
      render(saved);
    }

    sync(queuedSaved ?? initialSaved);
    if (queuedSaved === undefined && initialSaved == null && userId) {
      api.listSavedCards({ cardId, limit: 1 })
        .then(rows => { if (revision === 0) sync(rows.length > 0); })
        .catch(() => {});
    }

    button.addEventListener("click", () => {
      if (isBusy?.()) return;
      const answerEvent = getAnswerEvent?.();
      const change = ++revision;
      const next = !saved;
      sync(next);
      const settled = (result, error) => {
        if (change !== revision) return;
        if (error || result?.success === false) {
          sync(!next);
          if (result?.code === "SAVED_LIMIT_REACHED") onSavedLimit?.();
          else onError?.();
          return;
        }
        onSaved?.(next);
      };
      if (outbox && userId) {
        try {
          outbox.submit(userId, "saved", { cardId, saved: next, answerEvent }, settled);
          return;
        } catch (error) {
          if (root.navigator?.onLine === false) {
            settled(null, error);
            return;
          }
        }
      }
      button.disabled = true;
      api.setCardSaved(cardId, next, { answerEvent }).then(settled, error => settled(null, error))
        .finally(() => { if (change === revision) button.disabled = false; });
    });
  }

  function createCardRenderer(ctx) {
    function updateMastery(slot) {
      const pg = root.Papiragram;
      const stats = pg.analytics?.getTopicStats(slot.dataset.nodeId);
      const pill = stats && pg.charts?.renderTopicMasteryPill(stats);
      slot.replaceChildren(...(pill ? [pill] : []));
      const level = pg.analytics.PROFICIENCY_CONFIG.stages.find(stage => stage.id === stats?.proficiency_level)?.label;
      slot.setAttribute("aria-label", ["Proficiência por assunto", slot.dataset.topicLabel, level].filter(Boolean).join(" · "));
    }

    root.addEventListener?.("papiragram:analytics-updated", () => {
      document.querySelectorAll(".pg-topic-mastery-slot").forEach(updateMastery);
    });

    function disciplineHandle(name) {
      const clean = String(name || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "");
      return clean ? "@" + clean : "@papiragram";
    }

    function cardMeta(item) {
      const { card, step, sandwich, bonus } = item;
      const payload = card.content_payload || {};
      const study = ctx.study;
      const profile = ctx.getProfile() || {};
      const feedSource = ctx.getFeedSource();
      const disciplineName = (card.discipline_id ? study.node(card.discipline_id)?.name : null) || card._disciplineName || null;
      const nodeName = (card.primary_node_id ? study.node(card.primary_node_id)?.name : null) || card._topicName || null;

      let initials = "PI";
      let handle = payload.handle || "@papiragram";
      if (disciplineName) {
        initials = disciplineInitials(disciplineName);
        if (!payload.handle || /^@papiro\./i.test(payload.handle)) handle = disciplineHandle(disciplineName);
      } else if (card.card_type === "carousel") {
        initials = "RF";
      } else if (payload.banca) {
        initials = "CE";
      }

      if (!disciplineName && disciplineAvatar(handle)) initials = disciplineInitials(handle);
      let caption = nodeName || disciplineName || "";
      let pill = feedSource === "explore" ? "Treino livre · +2 XP" : "Para Você · +10 XP";

      if (step) {
        caption = caption || (step.is_trap ? "Onboarding · Pegadinha de banca" : "Onboarding · Trilha inicial");
        pill = number(step.step_order) + "/" + number(profile.trial_questions_limit || 10);
      } else if (bonus) {
        caption = "Sequência invicta · Bônus visual";
        pill = "Bônus";
      } else if (sandwich) {
        caption = card.card_type === "question" ? "Validação do assunto" : "Resumo rápido";
        pill = card.card_type === "question" ? "Validação" : "Reforço";
      } else if (card.card_type === "carousel") {
        caption = caption || "Resumo visual";
        pill = "Carrossel";
      } else if (card.card_type === "poll") {
        caption = caption || "Enquete rápida";
        pill = "Enquete";
      } else if (card.card_type === "short_post") {
        caption = caption || "Bizu direto";
        pill = "Post";
      }

      return { initials, handle, caption, pill: adaptiveLabels[item.adaptiveReason] || pill, toneKey: disciplineName || handle };
    }

    function makeCardHeader(item) {
      const meta = cardMeta(item);
      const head = element("header", null, "ig-post-head");
      const ring = element("span", null, "ig-avatar-ring");
      ring.setAttribute("aria-hidden", "true");
      const avatarInner = element("span", meta.initials, "ig-avatar-inner");
      const avatarUrl = item.card.discipline_id ? ctx.study.node(item.card.discipline_id)?.avatar_url : null;
      applyDisciplineAvatar(avatarInner, meta.toneKey, meta.handle, avatarUrl);
      ring.append(avatarInner);

      const author = element("div", null, "ig-author-meta");
      const handleRow = element("div", null, "ig-handle-row");
      handleRow.append(element("span", meta.handle, "ig-handle"), ICONS.verified());
      author.append(handleRow, element("span", meta.caption, "ig-sub-caption"));

      const status = element("div", null, "pg-card-status");
      if (!item.visitorChallenge) {
        const hasMastery = Boolean(item.card.primary_node_id);
        if (hasMastery && !item.step) {
          const mastery = element("a", null, "pg-topic-mastery-slot");
          mastery.dataset.nodeId = item.card.primary_node_id;
          mastery.href = "progresso.html?" + new URLSearchParams({ discipline: item.card.discipline_id || "", node: item.card.primary_node_id });
          mastery.dataset.topicLabel = meta.caption || "";
          updateMastery(mastery);
          status.append(mastery);
        }
      }
      if (item.errorEntry) {
        const progress = element("span", null, "pg-notebook-progress");
        progress.setAttribute("role", "status");
        item.syncNotebook = () => { progress.textContent = root.Papiragram.notebook.progressLabel(item.errorEntry); };
        item.syncNotebook();
        status.append(progress);
      }
      function triggerReportFlow(onDone) {
        const pg = root.Papiragram || {};
        const dNode = item.card.discipline_id ? ctx.study.node(item.card.discipline_id) : null;
        const stats = item.card.primary_node_id ? pg.analytics?.getTopicStats?.(item.card.primary_node_id) : null;
        uiKit.openReportSheet?.({
          card: item.card,
          item,
          disciplineSlug: dNode?.slug || null,
          proficiencyLevel: stats?.proficiency_level || null,
          profile: ctx.getProfile?.(),
          api: ctx.api,
          onReported: () => {
            item.reported = true;
            if (typeof onDone === "function") onDone();
            item.syncUI?.();
          }
        });
      }

      item.openReport = triggerReportFlow;

      head.append(ring, author, status);
      return head;
    }

    function attachDoubleTap(targetEl, item, likeBtn, heartBurst) {
      const feedEngine = root.Papiragram?.feedEngine;
      const ignoreSelector = feedEngine?.DOUBLE_TAP_IGNORE_SELECTOR ||
        "button, a, input, select, textarea, label, .ig-opt, .ig-options, .ig-car-nav, .ig-car-dots, .pg-report-link, .pg-card-more-wrap, .ig-topbar, .pg-card-status, .pg-comment-foot";
      let lastTapAt = 0;
      let downPos = null;
      targetEl.addEventListener("pointerdown", event => {
        if (item.card.card_type === "flashcard" && !item.flashcardRevealed && !item.resolved) return;
        downPos = { x: event.clientX, y: event.clientY };
      }, { passive: true });
      targetEl.addEventListener("pointerup", event => {
        if (!downPos) return;
        const movedPx = Math.hypot(event.clientX - downPos.x, event.clientY - downPos.y);
        downPos = null;
        const horizontalLock = Date.now() < (root.Papiragram?.__carouselAxisLockUntil || 0);
        const blocked = Boolean(event.target.closest(ignoreSelector + ", .ig-normative-basis"));
        if (feedEngine?.shouldIgnoreDoubleTap
          ? feedEngine.shouldIgnoreDoubleTap({ closestBlocked: blocked, movedPx, isHorizontalLock: horizontalLock })
          : (blocked || movedPx > 12 || horizontalLock)) {
          lastTapAt = 0;
          return;
        }
        const now = Date.now();
        if (now - lastTapAt < 290) {
          lastTapAt = 0;
          const wasLiked = item.liked;
          item.liked = true;
          if (item.syncLike) item.syncLike();
          else if (likeBtn) likeBtn.classList.add("is-liked");
          if (!wasLiked) ctx.achEngine?.recordAction("likes", 1);
          heartBurst.classList.remove("is-pop");
          void heartBurst.offsetWidth;
          heartBurst.classList.add("is-pop");
        } else {
          lastTapAt = now;
        }
      });
    }

    function makeScrollTip(item) {
      const label = item.reviewFailed ? "Role para preparar revisão"
        : item.trialCompleted ? "Deslize para ver o resultado"
        : (item.step && item.correct === false && item.step.reinforcement_card) ? "Deslize para o reforço"
        : item.sandwich && item.card.card_type !== "question" ? "Deslize para a validação"
        : "Deslize para o próximo";
      const tip = element("span", null, "pg-scroll-tip");
      tip.append(ICONS.chevronsUp(), element("span", label));
      return tip;
    }

    function makePostFooter(item, extraBtn, commentScrollTarget) {
      const foot = element("footer", null, "ig-post-foot");
      const leftActs = element("div", null, "ig-actions-left");
      const baseCounts = engagementFor(item.card);

      const likeBtn = element("button", null, "ig-act-btn" + (item.liked ? " is-liked" : ""));
      likeBtn.type = "button";
      likeBtn.setAttribute("aria-label", "Curtir post");
      const likeCountEl = element("span", number(baseCounts.likes + (item.liked ? 1 : 0)), "ig-act-count");
      likeBtn.append(ICONS.heart(), likeCountEl);
      item.syncLike = () => {
        likeBtn.classList.toggle("is-liked", !!item.liked);
        likeCountEl.textContent = number(baseCounts.likes + (item.liked ? 1 : 0));
      };
      likeBtn.addEventListener("click", () => {
        item.liked = !item.liked;
        item.syncLike();
        if (item.liked) {
          ctx.achEngine?.recordAction("likes", 1);
          if (root.mhMotion?.pop) root.mhMotion.pop(likeBtn, "success");
        }
      });
      leftActs.append(likeBtn);

      if (extraBtn) leftActs.append(extraBtn);

      const saveBtn = element("button", null, "ig-act-btn");
      saveBtn.type = "button";
      const saveCountEl = element("span", number(baseCounts.saves + (item.saved ? 1 : 0)), "ig-act-count");
      saveBtn.append(ICONS.bookmark(), saveCountEl);
      item.toggleSave = () => saveBtn.click();
      bindCardSave({
        button: saveBtn, api: ctx.api,
        userId: item.visitorChallenge ? null : ctx.getProfile?.()?.user_id,
        cardId: item.card.id, initialSaved: item.saved ?? item.card.is_saved,
        getAnswerEvent: () => item.achievementAnswer,
        isBusy: () => ctx.isBusy(),
        render: saved => {
          item.saved = saved;
          saveBtn.classList.toggle("is-saved", saved);
          saveBtn.setAttribute("aria-label", saved ? "Remover dos Salvos" : "Salvar no " + brand.BRAND_NAME);
          saveCountEl.textContent = number(baseCounts.saves + (saved ? 1 : 0));
        },
        onSaved: saved => {
          if (saved) {
            ctx.achEngine?.recordAction("saves", 1);
            root.mhMotion?.pop?.(saveBtn, "success");
          }
          const acct = !item.visitorChallenge ? ctx.getProfile?.() : null;
          if (acct?.access && acct.access.saved_count != null) {
            acct.access.saved_count = Math.max(0, Number(acct.access.saved_count || 0) + (saved ? 1 : -1));
            root.dispatchEvent?.(new CustomEvent("papiragram:saved-count-updated", {
              detail: { userId: acct.user_id, savedCount: acct.access.saved_count }
            }));
          }
          item.onSavedChange?.(saved);
        },
        onSavedLimit: ctx.onSavedLimit,
        onError: () => ctx.showStatus(ctx.network)
      });
      leftActs.append(saveBtn);

      if (!item.visitorChallenge) {
        const sendBtn = element("button", null, "ig-act-btn");
        sendBtn.type = "button";
        sendBtn.setAttribute("aria-label", "Enviar card");
        const sendCountEl = element("span", number(baseCounts.sends + (item.sent ? 1 : 0)), "ig-act-count");
        sendBtn.append(ICONS.send(), sendCountEl);
        sendBtn.addEventListener("click", () => {
          const meta = cardMeta(item);
          const disciplineNode = item.card.discipline_id ? ctx.study.node(item.card.discipline_id) : null;
          const topicNode = item.card.primary_node_id ? ctx.study.node(item.card.primary_node_id) : null;
          const disciplineName = disciplineNode?.name || item.card._disciplineName || "";
          const disciplineSlug = disciplineNode?.slug || item.card._disciplineSlug || "";
          const topicName = topicNode?.name || item.card._topicName || "";
          const onShared = method => {
            if (!item.sent) {
              item.sent = true;
              sendCountEl.textContent = number(baseCounts.sends + 1);
            }
            root.mhMotion?.pop?.(sendBtn, "success");
            ctx.onAchievementEvent?.("share", item, { method, answer: item.achievementAnswer });
          };
          const sharePng = async ({ prepareOnly = false } = {}) => {
            try {
              if (root.Papiragram?.share?.shareCardAsPng) {
                const result = await root.Papiragram.share.shareCardAsPng(item, meta, {
                  showStatus: ctx.showStatus,
                  profile: ctx.getProfile?.() || null,
                  prepareOnly
                });
                if (!prepareOnly && result?.shared && result.mode === "native") onShared("native");
                return result;
              }
              const payload = item.card.content_payload;
              const excerpt = payload?.front || payload?.enunciado || payload?.titulo || payload?.texto;
              const shareText = excerpt ? excerpt + "\n\n" + brand.BRAND_SIGNATURE : brand.BRAND_SIGNATURE;
              if (root.navigator?.share) {
                await root.navigator.share({ title: brand.BRAND_NAME, text: shareText });
                onShared("native");
              } else if (root.navigator?.clipboard?.writeText) {
                await root.navigator.clipboard.writeText(shareText);
              }
              ctx.showStatus("Card pronto para compartilhar!");
            } catch (error) {
              if (prepareOnly || error?.name === "AbortError") return null;
              ctx.showStatus("Não deu pra gerar a imagem agora. Tenta de novo.");
            }
          };
          if (item.card.card_type !== "flashcard" && root.Papiragram?.share?.openShareSheet) {
            root.Papiragram.share.openShareSheet({
              card: item.card,
              item,
              disciplineName,
              disciplineSlug,
              topicName,
              onSharePng: sharePng,
              onShared,
              showStatus: ctx.showStatus
            });
          } else {
            sharePng();
          }
        });
        leftActs.append(sendBtn);
      }

      const rightSlot = element("div");
      let scrolledToComment = false;
      function syncFooter() {
        foot.hidden = Boolean(item.visitorChallenge && !item.resolved);
        if (item.resolved) {
          if (item.visitorChallenge || item.challenge) rightSlot.replaceChildren();
          else rightSlot.replaceChildren(makeScrollTip(item));
        } else if (item.card.card_type === "flashcard") {
          rightSlot.replaceChildren();
        } else {
          const hint = item.card.card_type === "carousel" ? "Deslize os slides"
            : item.card.card_type === "question" ? "Toque na resposta"
            : item.card.card_type === "poll" ? "Vote na enquete"
            : "Leia e conclua";
          rightSlot.replaceChildren(element("span", hint, "pg-foot-hint"));
        }
        if (commentScrollTarget && item.resolved && !scrolledToComment) {
          scrolledToComment = true;
          requestAnimationFrame(() => {
            if (!commentScrollTarget.isConnected) return;
            commentScrollTarget.scrollIntoView({ behavior: "smooth", block: "nearest" });
          });
        }
      }
      syncFooter();

      foot.append(leftActs, rightSlot);
      return { foot, likeBtn, syncFooter };
    }

    function renderQuestion(cardEl, body, item) {
      const payload = item.card.content_payload;
      const profile = ctx.getProfile() || {};
      const binary = payload.formato === "certo_errado";
      const wrap = element("div", null, "pg-question-wrap");

      if (item.visitorChallenge && item.challenge && item.guestStage !== "mini_series") {
        const tag = element("div", null, "pg-challenge-banner pg-challenge-banner--guest");
        const icon = ICONS.send();
        icon.setAttribute("aria-hidden", "true");
        tag.append(icon, element("span", "Desafio recebido"));
        wrap.append(tag);
      }

      const promptRow = element("div", null, "ig-prompt-row");
      const isRealExam = Boolean(payload.ano && payload.orgao);
      const rawBanca = String(payload.banca || "").trim();
      const cleanBanca = rawBanca.replace(/^(?:Estilo|Padrão)\s+/i, "").trim();
      const patternBanca = !cleanBanca ? (binary ? "Padrão CEBRASPE" : "Padrão Papiragram")
        : /cebraspe|cespe/i.test(cleanBanca) ? "Padrão CEBRASPE"
        : /fgv/i.test(cleanBanca) ? "Padrão FGV"
        : /fcc/i.test(cleanBanca) ? "Padrão FCC"
        : "Padrão " + cleanBanca;
      const promptTag = isRealExam
        ? [cleanBanca || rawBanca, payload.ano, payload.orgao].filter(Boolean).join(" · ")
        : patternBanca;
      const topicTag = item.step?.is_trap ? "Pegadinha clássica"
        : item.sandwich ? "Validação imediata"
        : item.step ? "Questão " + number(item.step.step_order) + " de " + number(profile.trial_questions_limit || 10)
        : "";
      const badges = element("div", null, "ig-prompt-badges");
      badges.append(element("span", promptTag, "ig-prompt-tag"));
      if (isRealExam) badges.append(element("span", "Questão real", "ig-real-badge"));
      promptRow.append(badges);
      if (topicTag) promptRow.append(element("span", topicTag, "ig-topic-pill"));
      wrap.append(promptRow);

      if (item.challenge && !item.visitorChallenge) {
        const sHit = item.challenge.senderHit;
        const bannerCopy = sHit === "1"
          ? "Desafio recebido · Quem enviou acertou esta. E você?"
          : sHit === "0"
            ? "Desafio recebido · Quem enviou caiu nessa pegadinha. Você escapa?"
            : "Desafio recebido · Resolva esta questão";
        wrap.append(element("div", bannerCopy, "pg-challenge-banner"));
      }

      const qEl = element("p", null, "ig-question-text");
      uiKit.appendHighlightedText(qEl, payload.enunciado);
      wrap.append(qEl);

      const optsEl = element("div", null, binary ? "ig-options ig-options--bin" : "ig-options");
      const buttons = payload.alternativas.map((option, idx) => {
        const btn = element("button", null, binary ? "ig-opt ig-opt--bin" : "ig-opt");
        btn.type = "button";
        if (binary) {
          btn.append(element("span", option.texto));
        } else {
          const optTxt = element("span", null);
          uiKit.appendHighlightedText(optTxt, option.texto);
          btn.append(element("span", LETTERS[idx] || String(idx + 1), "ig-opt__let"), optTxt);
        }
        btn.addEventListener("click", () => ctx.onComplete(option.id, btn, item));
        optsEl.append(btn);
        return { btn, option };
      });
      item.chooseIndex = idx => {
        if (item.resolved || idx < 0 || idx >= buttons.length) return false;
        const entry = buttons[idx];
        if (!entry || entry.btn.disabled) return false;
        ctx.onComplete(entry.option.id, entry.btn, item);
        return true;
      };
      item.chooseBinary = isCerto => {
        if (!binary || item.resolved) return false;
        const target = buttons.find(({ option }) => isCerto
          ? /^(certo|verdadeiro|c)$/i.test(String(option.texto || option.id).trim())
          : /^(errado|falso|e)$/i.test(String(option.texto || option.id).trim()));
        if (!target || target.btn.disabled) return false;
        ctx.onComplete(target.option.id, target.btn, item);
        return true;
      };
      wrap.append(optsEl);

      const commentEl = element("div", null, "ig-comment");
      let normativeBlock;
      commentEl.hidden = !item.resolved;
      wrap.append(commentEl);
      body.append(wrap);

      const commentBtn = element("button", null, "ig-act-btn");
      commentBtn.type = "button";
      commentBtn.setAttribute("aria-label", "Ver explicação");
      commentBtn.append(ICONS.comment());
      commentBtn.addEventListener("click", () => {
        item.commentOpen = !item.commentOpen;
        syncQuestionState();
        if (!commentEl.hidden) commentEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });

      function syncQuestionState() {
        for (const { btn, option } of buttons) {
          btn.classList.remove("ig-opt--right", "ig-opt--wrong", "ig-opt--dim");
          if (item.resolved) {
            btn.disabled = true;
            if (option.id === payload.gabarito) btn.classList.add("ig-opt--right");
            else if (option.id === item.chosen) btn.classList.add("ig-opt--wrong");
            else btn.classList.add("ig-opt--dim");
          }
        }

        commentEl.replaceChildren();
        const showComment = item.resolved || item.commentOpen;
        commentEl.hidden = !showComment;
        if (!showComment) return;

        let challengeBoard;
        if (item.challenge && item.resolved) {
          const sHit = item.challenge.senderHit;
          const board = element("div", null, "pg-challenge-scoreboard");
          const senderCol = element("div", null, "pg-challenge-side");
          senderCol.append(
            element("span", "Quem te desafiou", "pg-challenge-who"),
            element("strong", sHit === "1" ? "Acertou" : sHit === "0" ? "Errou" : "Resultado oculto",
              "pg-challenge-mark " + (sHit === "1" ? "is-hit" : sHit === "0" ? "is-miss" : ""))
          );
          const vsEl = element("span", "VS", "pg-challenge-vs");
          const youCol = element("div", null, "pg-challenge-side");
          youCol.append(
            element("span", "Você", "pg-challenge-who"),
            element("strong", item.correct ? "Acertou" : "Errou",
              "pg-challenge-mark " + (item.correct ? "is-hit" : "is-miss"))
          );
          const returnBtn = element("button", "Devolver o desafio", "pg-pill-btn pg-challenge-return-btn");
          returnBtn.type = "button";
          returnBtn.addEventListener("click", async () => {
            returnBtn.disabled = true;
            try {
              const nextQ = await ctx.api.listNextChallengeQuestion?.({
                disciplineId: item.card.discipline_id,
                nodeId: item.card.primary_node_id,
                excludeId: item.card.id
              });
              const dName = item.card.discipline_id ? ctx.study.node(item.card.discipline_id)?.name : "";
              const scoreText = "Placar: Eu " + (item.correct ? "acertei" : "errei") +
                (sHit === "1" ? " vs Você acertou" : sHit === "0" ? " vs Você errou" : "") + ".";
              await root.Papiragram?.share?.shareChallengeLink?.({
                card: nextQ || item.card,
                disciplineName: dName,
                senderHit: Boolean(item.correct),
                scoreboardText: scoreText,
                showStatus: ctx.showStatus
              });
            } finally {
              returnBtn.disabled = false;
            }
          });
          board.append(senderCol, vsEl, youCol);
          const boardWrap = element("div", null, "pg-challenge-board-wrap");
          boardWrap.append(board);
          if (!item.visitorChallenge) {
            boardWrap.append(returnBtn);
            const continueBtn = element("button", "Continuar no meu feed", "ig-demo-btn pg-challenge-continue-btn");
            continueBtn.type = "button";
            continueBtn.addEventListener("click", () => ctx.onAdvance?.(item));
            boardWrap.append(continueBtn);
          }
          challengeBoard = boardWrap;
        }

        const verdict = element("div", null, "ig-comment__verdict");
        let verdictCls = "ig-comment__verdict--info";
        let verdictTxt = "Comentário do gabarito";
        if (item.resolved) {
          const rightOpt = payload.alternativas.find(opt => opt.id === payload.gabarito);
          const answerLabel = binary ? (rightOpt?.texto || payload.gabarito) : payload.gabarito;
          const seed = (item.step?.step_order || 0) + (item.card.id?.charCodeAt(item.card.id.length - 1) || 0);
          if (item.correct) {
            const okPhrases = [
              "Acertou · Gabarito " + answerLabel,
              "Boa! Resposta " + answerLabel,
              "Isso mesmo · " + answerLabel,
              "Mandou bem · " + answerLabel,
              "Ponto garantido · " + answerLabel
            ];
            verdictCls = "ig-comment__verdict--ok";
            verdictTxt = okPhrases[seed % okPhrases.length];
          } else {
            verdictCls = "ig-comment__verdict--err";
            verdictTxt = "Atenção · Gabarito: " + answerLabel;
          }
        }
        verdict.classList.add(verdictCls);
        verdict.append(element("span", verdictTxt));
        if (item.result?.xp_awarded) verdict.append(element("span", "+" + number(item.result.xp_awarded) + " XP", "pg-xp-pill"));
        commentEl.append(verdict);

        if (item.resolved && item.correct && item.step?.is_trap && item.step.trap_accuracy_label) {
          commentEl.append(element("span", item.step.trap_accuracy_label, "pg-trap-badge"));
        }

        const stepsBox = element("div", null, "ig-car-text");
        richInto(stepsBox, payload.comentario, { listClass: "ig-comment__steps", paraClass: "ig-rich-p" });
        commentEl.append(stepsBox);

        if (item.resolved && payload.normative_basis) {
          normativeBlock ??= root.Papiragram.normativeBasisBlock(payload.normative_basis);
          if (normativeBlock) commentEl.append(normativeBlock);
        }

        if (payload.ponto_chave) {
          const cleanTip = payload.ponto_chave.trim();
          const tipText = /^macete\s*:/i.test(cleanTip) ? cleanTip : "Macete: " + cleanTip;
          const tipEl = element("p", null, "ig-comment__tip");
          uiKit.appendHighlightedText(tipEl, tipText);
          commentEl.append(tipEl);
        }

        if (challengeBoard) commentEl.append(challengeBoard);

        if (item.visitorChallenge && item.resolved && item.guestStage !== "mini_series") {
          const subjectLabel = item.guestSubjectLabel
            || (item.card.primary_node_id ? ctx.study.node(item.card.primary_node_id)?.name : null)
            || item.card._topicName
            || (item.card.discipline_id ? ctx.study.node(item.card.discipline_id)?.name : null)
            || item.card._disciplineName
            || "este assunto";
          const ctaBox = element("div", null, "pg-challenge-cta-box");
          const ctaBtn = element("button", "Resolver mais 3 questões de " + subjectLabel, "ig-demo-btn");
          ctaBtn.type = "button";
          ctaBtn.addEventListener("click", () => {
            if (typeof ctx.onStartGuestMiniSeries === "function") ctx.onStartGuestMiniSeries(item, ctaBtn);
            else ctx.onVisitorSetup?.();
          });
          ctaBox.append(ctaBtn);
          commentEl.append(ctaBox);
        }

        const cFoot = element("div", null, "pg-comment-foot");
        if (!item.challenge && !item.visitorChallenge) {
          const dName = item.card.discipline_id ? ctx.study.node(item.card.discipline_id)?.name : "";
          const challengeQuick = element("button", "Desafiar amigo", "pg-report-link");
          challengeQuick.type = "button";
          challengeQuick.addEventListener("click", () => {
            root.Papiragram?.share?.shareChallengeLink?.({
              card: item.card,
              disciplineName: dName,
              senderHit: Boolean(item.correct),
              showStatus: ctx.showStatus
            });
          });
          cFoot.append(challengeQuick);
        }
        const isAlreadyReported = Boolean(item.reported || root.Papiragram?.reports?.isCardReported?.(item.card.id));
        if (isAlreadyReported) {
          cFoot.append(element("span", "✓ Sinalizado para revisão", "pg-report-sent-pill"));
        } else {
          const contestBtn = element("button", "Sinalizar Erro", "pg-report-link");
          contestBtn.type = "button";
          contestBtn.addEventListener("click", () => item.openReport?.());
          cFoot.append(contestBtn);
        }
        commentEl.append(cFoot);
      }

      const footer = makePostFooter(item, commentBtn, commentEl);
      cardEl.append(footer.foot);
      item.syncUI = () => {
        syncQuestionState();
        footer.syncFooter();
      };
      syncQuestionState();
      return footer.likeBtn;
    }

    function renderPoll(cardEl, body, item) {
      const payload = item.card.content_payload;
      const wrap = element("div", null, "ig-poll-wrap");
      const box = element("div", null, "ig-poll-box");
      box.append(
        element("span", "Qual você marca?", "ig-poll-kicker"),
        element("h2", payload.pergunta, "ig-poll-q")
      );

      const optsEl = element("div", null, "ig-poll-opts");
      const buttons = payload.opcoes.map(option => {
        const btn = element("button", null, "ig-poll-opt");
        btn.type = "button";
        const bar = element("span", null, "ig-poll-bar");
        bar.setAttribute("aria-hidden", "true");
        btn.append(bar, element("span", option.texto, "ig-poll-lbl"), element("span", "", "ig-poll-pct"));
        btn.addEventListener("click", () => ctx.onComplete(option.id, btn, item));
        optsEl.append(btn);
        return { btn, bar, pct: btn.lastChild, option };
      });

      const whyEl = element("div", null, "ig-poll-why");
      richInto(whyEl, payload.explicacao, { paraClass: "ig-rich-p" });
      whyEl.hidden = !item.resolved;
      box.append(optsEl, whyEl);
      wrap.append(box);
      body.append(wrap);

      function syncPoll() {
        for (const { btn, bar, pct, option } of buttons) {
          btn.classList.remove("is-right", "is-wrong");
          if (item.resolved) {
            btn.disabled = true;
            const isRight = option.id === payload.gabarito;
            const value = isRight ? 74 : 26;
            bar.style.width = value + "%";
            pct.textContent = value + "%";
            if (isRight) btn.classList.add("is-right");
            else if (option.id === item.chosen) btn.classList.add("is-wrong");
          }
        }
        whyEl.hidden = !item.resolved;
      }

      const footer = makePostFooter(item, null, null);
      cardEl.append(footer.foot);
      item.syncUI = () => { syncPoll(); footer.syncFooter(); };
      syncPoll();
      return footer.likeBtn;
    }

    function renderShortPost(cardEl, body, item) {
      const payload = item.card.content_payload;
      const wrap = element("div", null, "ig-tweet-wrap");
      const box = element("div", null, "ig-tweet-card");
      const top = element("div", null, "ig-tweet-top");
      const avText = payload.autor.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "PI";
      const idBox = element("div", null, "ig-tweet-id");
      const nameRow = element("span", null, "ig-tweet-name");
      nameRow.append(element("span", payload.autor), ICONS.verified());
      idBox.append(nameRow, element("span", payload.handle, "ig-tweet-user"));
      top.append(element("span", avText, "ig-tweet-av"), idBox, ICONS.xBrand());

      const textEl = element("div", null, "ig-tweet-text");
      richInto(textEl, payload.texto);

      const meta = element("div", payload.tag || "Bizu de prova", "ig-tweet-meta");
      const stats = element("div", null, "ig-tweet-stats");
      const st1 = element("span", null, "ig-tweet-stat");
      st1.append(ICONS.repost(), element("span", "Bizu salvo"));
      stats.append(st1);

      const actionsRow = element("div", null, "pg-empty-actions");
      const readBtn = element("button", item.resolved ? "Leitura concluída" : "Marcar como lido", "ig-demo-btn");
      readBtn.type = "button";
      readBtn.disabled = item.resolved;
      readBtn.addEventListener("click", () => {
        if (ctx.isBusy() || item.resolved) return;
        item.achievementQuickReview = true;
        ctx.onComplete(null, null, item);
      });
      actionsRow.append(readBtn);

      box.append(top, textEl, meta, stats, actionsRow);
      wrap.append(box);
      body.append(wrap);

      const footer = makePostFooter(item, null, null);
      cardEl.append(footer.foot);
      item.onSavedChange = saved => { if (saved && !item.resolved) ctx.onComplete(null, null, item); };
      item.syncUI = () => {
        readBtn.disabled = item.resolved;
        readBtn.textContent = item.resolved ? "Leitura concluída" : "Marcar como lido";
        footer.syncFooter();
      };
      return footer.likeBtn;
    }

    function renderPhoto(cardEl, body, item, lazyImage) {
      body.classList.add("ig-post-body--media");
      const payload = item.card.content_payload;
      const photoBox = element("div", null, "ig-photo-box pg-photo-box-official");
      const img = element("img", null, "ig-photo-img");
      img.decoding = "async";
      img.loading = lazyImage ? "lazy" : "eager";
      img.alt = payload.titulo;
      img.referrerPolicy = "no-referrer";
      img.src = payload.image_url;
      photoBox.addEventListener("click", () => photoBox.classList.toggle("is-zoomed"));
      photoBox.append(img, element("span", payload.tag || payload.titulo, "ig-photo-badge"));

      const caption = element("div", null, "ig-photo-caption");
      caption.append(element("strong", payload.handle), document.createTextNode(payload.legenda));
      const finishBtn = element("button", item.resolved ? "Lido" : "Concluir leitura", "ig-demo-btn");
      finishBtn.type = "button";
      finishBtn.style.marginTop = "10px";
      finishBtn.disabled = item.resolved;
      finishBtn.addEventListener("click", () => {
        if (ctx.isBusy() || item.resolved) return;
        item.achievementQuickReview = true;
        ctx.onComplete(null, null, item);
      });
      caption.append(finishBtn);

      body.append(photoBox, caption);
      const footer = makePostFooter(item, null, null);
      cardEl.append(footer.foot);
      item.syncUI = () => {
        finishBtn.disabled = item.resolved;
        finishBtn.textContent = item.resolved ? "Lido" : "Concluir leitura";
        footer.syncFooter();
      };
      return footer.likeBtn;
    }

    function renderFlashcard(cardEl, body, item) {
      const syncFlashcard = root.Papiragram.flashcard.render(cardEl, body, item, ctx);
      const footer = makePostFooter(item, null, null);
      cardEl.append(footer.foot);
      item.syncUI = () => {
        syncFlashcard();
        footer.syncFooter();
      };

      return footer.likeBtn;
    }

    function renderCard(item, { lazyImage = false } = {}) {
      const slide = element("div", null, "ig-slide");
      slide.classList.toggle("is-guest-series", item.visitorChallenge && item.guestStage === "mini_series");
      if (item?.card?.id) slide.dataset.cardId = item.card.id;
      const cardEl = element("article", null, "ig-card");
      cardEl.append(makeCardHeader(item));

      const body = element("div", null, "ig-post-body");
      const heartBurst = element("div", null, "ig-heart-burst");
      heartBurst.setAttribute("aria-hidden", "true");
      heartBurst.append(ICONS.heartBig());
      body.append(heartBurst);
      cardEl.append(body);

      let likeBtn;
      switch (item.card.card_type) {
        case "question": likeBtn = renderQuestion(cardEl, body, item); break;
        case "poll": likeBtn = renderPoll(cardEl, body, item); break;
        case "carousel":
          likeBtn = carouselMod.renderCarousel(cardEl, body, item, {
            ICONS, number, makePostFooter,
            onComplete: () => ctx.onComplete(null, null, item),
            onAdvance: () => ctx.onAdvance(item),
            onReinforcementRead: () => ctx.onReinforcementRead?.(item),
            onLastSlide: () => ctx.onAchievementEvent?.("carousel", item),
            getCurrent: ctx.getCurrent,
            hasPending: ctx.hasPending
          });
          break;
        case "short_post": likeBtn = renderShortPost(cardEl, body, item); break;
        case "photo_post": likeBtn = renderPhoto(cardEl, body, item, lazyImage); break;
        case "flashcard": likeBtn = renderFlashcard(cardEl, body, item); break;
      }

      const baseSync = item.syncUI;
      item.syncUI = () => {
        cardEl.classList.toggle("is-resolved", Boolean(item.resolved));
        if (typeof baseSync === "function") baseSync();
      };
      cardEl.classList.toggle("is-resolved", Boolean(item.resolved));

      attachDoubleTap(body, item, likeBtn, heartBurst);
      slide.append(cardEl);
      if (item.card.card_type === "question") root.Papiragram?.analytics?.observeQuestion(cardEl, item);
      return slide;
    }

    return { renderCard };
  }

  const cardsApi = Object.freeze({ createCardRenderer, bindCardSave });

  if (typeof module === "object" && module.exports) {
    module.exports = cardsApi;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, { cards: cardsApi });
  }
})(typeof window !== "undefined" ? window : globalThis);
