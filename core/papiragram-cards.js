(function (root) {
  "use strict";

  const uiKit = (typeof require === "function" ? require("./papiragram-ui-kit.js") : root.Papiragram?.uiKit) || {};
  const carouselMod = (typeof require === "function" ? require("./papiragram-carousel.js") : root.Papiragram?.carousel) || {};

  const { element, ICONS, richInto, number, applyAvatarStyle, engagementFor } = uiKit;
  const LETTERS = ["A", "B", "C", "D", "E"];

  function createCardRenderer(ctx) {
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
      const disciplineName = card.discipline_id ? study.node(card.discipline_id)?.name : null;
      const nodeName = card.primary_node_id ? study.node(card.primary_node_id)?.name : null;

      let initials = "PI";
      let handle = payload.handle || "@papiragram";
      if (disciplineName) {
        initials = disciplineName.split(/\s+/).filter(w => w.length > 2).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "PI";
        if (!payload.handle || /^@papiro\./i.test(payload.handle)) handle = disciplineHandle(disciplineName);
      } else if (card.card_type === "carousel") {
        initials = "RF";
      } else if (payload.banca) {
        initials = "CE";
      }

      let caption = [disciplineName, nodeName].filter(Boolean).join(" · ");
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

      return { initials, handle, caption, pill, toneKey: disciplineName || handle };
    }

    function makeCardHeader(item) {
      const meta = cardMeta(item);
      const head = element("header", null, "ig-post-head");
      const ring = element("span", null, "ig-avatar-ring");
      ring.setAttribute("aria-hidden", "true");
      const avatarInner = element("span", meta.initials, "ig-avatar-inner");
      applyAvatarStyle(avatarInner, meta.toneKey);
      ring.append(avatarInner);

      const author = element("div", null, "ig-author-meta");
      const handleRow = element("div", null, "ig-handle-row");
      handleRow.append(element("span", meta.handle, "ig-handle"), ICONS.verified());
      author.append(handleRow, element("span", meta.caption, "ig-sub-caption"));

      head.append(ring, author, element("span", meta.pill, "ig-free-pill"));
      return head;
    }

    function attachDoubleTap(targetEl, item, likeBtn, heartBurst) {
      let lastTapAt = 0;
      targetEl.addEventListener("pointerup", event => {
        if (event.target.closest("button, a, input, select")) return;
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
      function syncSave(saved) {
        item.saved = saved;
        saveBtn.disabled = false;
        saveBtn.classList.toggle("is-saved", saved);
        saveBtn.setAttribute("aria-pressed", String(saved));
        saveBtn.setAttribute("aria-label", saved ? "Remover dos Salvos" : "Salvar no Papiragram");
        saveCountEl.textContent = number(baseCounts.saves + (saved ? 1 : 0));
      }
      if (item.saved !== undefined) syncSave(item.saved);
      else if (item.card.is_saved != null) syncSave(item.card.is_saved);
      else {
        saveBtn.disabled = true;
        ctx.api.listSavedCards({ cardId: item.card.id, limit: 1 })
          .then(rows => { if (ctx.getCurrent() === item) syncSave(rows.length > 0); })
          .catch(() => { if (ctx.getCurrent() === item) saveBtn.disabled = false; });
      }
      saveBtn.addEventListener("click", async () => {
        if (ctx.isBusy() || item.saved === undefined) return;
        ctx.setBusy(true);
        try {
          const nextSaved = !item.saved;
          await ctx.api.setCardSaved(item.card.id, nextSaved);
          syncSave(nextSaved);
          if (nextSaved) {
            ctx.achEngine?.recordAction("saves", 1);
            if (root.mhMotion?.pop) root.mhMotion.pop(saveBtn, "success");
          }
          if (item.onSavedChange) item.onSavedChange(nextSaved);
        } catch (_) {
          ctx.showStatus(ctx.network);
        } finally { ctx.setBusy(false); }
      });
      leftActs.append(saveBtn);

      const sendBtn = element("button", null, "ig-act-btn");
      sendBtn.type = "button";
      sendBtn.setAttribute("aria-label", "Enviar card");
      const sendCountEl = element("span", number(baseCounts.sends + (item.sent ? 1 : 0)), "ig-act-count");
      sendBtn.append(ICONS.send(), sendCountEl);
      sendBtn.addEventListener("click", async () => {
        if (!item.sent) {
          item.sent = true;
          sendCountEl.textContent = number(baseCounts.sends + 1);
        }
        if (root.mhMotion?.pop) root.mhMotion.pop(sendBtn, "success");
        try {
          if (root.Papiragram?.share?.shareCardAsPng) {
            await root.Papiragram.share.shareCardAsPng(item, cardMeta(item), {
              showStatus: ctx.showStatus,
              profile: ctx.getProfile?.() || null
            });
            return;
          }
          const shareText = item.card.content_payload?.enunciado || item.card.content_payload?.titulo || item.card.content_payload?.texto || "Papiragram · Papiro IA";
          if (root.navigator?.share) await root.navigator.share({ title: "Papiragram · Papiro IA", text: shareText });
          else if (root.navigator?.clipboard?.writeText) await root.navigator.clipboard.writeText(shareText);
          ctx.showStatus("Card pronto para compartilhar!");
        } catch (_) {
          ctx.showStatus("Não deu pra gerar a imagem agora. Tenta de novo.");
        }
      });
      leftActs.append(sendBtn);

      const rightSlot = element("div");
      function syncFooter() {
        if (item.resolved) {
          rightSlot.replaceChildren(makeScrollTip(item));
        } else {
          const hint = item.card.card_type === "carousel" ? "Deslize os slides"
            : item.card.card_type === "question" ? "Toque na resposta"
            : item.card.card_type === "poll" ? "Vote na enquete"
            : "Leia e conclua";
          rightSlot.replaceChildren(element("span", hint, "pg-foot-hint"));
        }
        if (commentScrollTarget && item.resolved) {
          requestAnimationFrame(() => {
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

      const qEl = element("p", null, "ig-question-text");
      uiKit.appendHighlightedText(qEl, payload.enunciado);
      wrap.append(qEl);

      const optsEl = element("div", null, binary ? "ig-options ig-options--bin" : "ig-options");
      const buttons = payload.alternativas.map((option, idx) => {
        const btn = element("button", null, binary ? "ig-opt ig-opt--bin" : "ig-opt");
        btn.type = "button";
        if (binary) {
          btn.textContent = option.texto;
        } else {
          const optTxt = element("span", null);
          uiKit.appendHighlightedText(optTxt, option.texto);
          btn.append(element("span", LETTERS[idx] || String(idx + 1), "ig-opt__let"), optTxt);
        }
        btn.addEventListener("click", () => ctx.onComplete(option.id, btn));
        optsEl.append(btn);
        return { btn, option };
      });
      wrap.append(optsEl);

      const commentEl = element("div", null, "ig-comment");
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
            const errPhrases = [
              "Quase · O gabarito é " + answerLabel,
              "Atenção · O certo aqui é " + answerLabel,
              "Não foi dessa vez · Resposta " + answerLabel,
              "Vale anotar · Gabarito " + answerLabel
            ];
            verdictCls = "ig-comment__verdict--err";
            verdictTxt = errPhrases[seed % errPhrases.length];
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

        if (payload.ponto_chave) {
          const cleanTip = payload.ponto_chave.trim();
          const tipText = /^macete\s*:/i.test(cleanTip) ? cleanTip : "Macete: " + cleanTip;
          const tipEl = element("p", null, "ig-comment__tip");
          uiKit.appendHighlightedText(tipEl, tipText);
          commentEl.append(tipEl);
        }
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
        btn.addEventListener("click", () => ctx.onComplete(option.id, btn));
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
      readBtn.addEventListener("click", () => ctx.onComplete());
      actionsRow.append(readBtn);

      box.append(top, textEl, meta, stats, actionsRow);
      wrap.append(box);
      body.append(wrap);

      const footer = makePostFooter(item, null, null);
      cardEl.append(footer.foot);
      item.onSavedChange = saved => { if (saved && !item.resolved) ctx.onComplete(); };
      item.syncUI = () => {
        readBtn.disabled = item.resolved;
        readBtn.textContent = item.resolved ? "Leitura concluída" : "Marcar como lido";
        footer.syncFooter();
      };
      return footer.likeBtn;
    }

    function renderPhoto(cardEl, body, item) {
      body.classList.add("ig-post-body--media");
      const payload = item.card.content_payload;
      const photoBox = element("div", null, "ig-photo-box pg-photo-box-official");
      const img = element("img", null, "ig-photo-img");
      img.src = payload.image_url;
      img.alt = payload.titulo;
      img.referrerPolicy = "no-referrer";
      photoBox.addEventListener("click", () => photoBox.classList.toggle("is-zoomed"));
      photoBox.append(img, element("span", payload.tag || payload.titulo, "ig-photo-badge"));

      const caption = element("div", null, "ig-photo-caption");
      caption.append(element("strong", payload.handle), document.createTextNode(payload.legenda));
      const finishBtn = element("button", item.resolved ? "Lido" : "Concluir leitura", "ig-demo-btn");
      finishBtn.type = "button";
      finishBtn.style.marginTop = "10px";
      finishBtn.disabled = item.resolved;
      finishBtn.addEventListener("click", () => ctx.onComplete());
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

    function renderCard(item) {
      const slide = element("div", null, "ig-slide");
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
            onComplete: () => ctx.onComplete(),
            onAdvance: () => ctx.onAdvance(),
            getCurrent: ctx.getCurrent,
            hasPending: ctx.hasPending
          });
          break;
        case "short_post": likeBtn = renderShortPost(cardEl, body, item); break;
        case "photo_post": likeBtn = renderPhoto(cardEl, body, item); break;
      }

      attachDoubleTap(body, item, likeBtn, heartBurst);
      slide.append(cardEl);
      return slide;
    }

    return { renderCard };
  }

  const cardsApi = Object.freeze({ createCardRenderer });

  if (typeof module === "object" && module.exports) {
    module.exports = cardsApi;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, { cards: cardsApi });
  }
})(typeof window !== "undefined" ? window : globalThis);
