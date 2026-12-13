(function (root) {
  "use strict";

  function stripRawMarkdown(raw) {
    return String(raw ?? "")
      .replace(/\*\*([\s\S]+?)\*\*/g, "$1")
      .replace(/(?<![\p{L}\p{N}_])_(?!\s)([^_\n]+?)(?<!\s)_(?![\p{L}\p{N}_])/gu, "$1")
      .replace(/\*(?!\s)([^*\n]+?)(?<!\s)\*/g, "$1")
      .replace(/`([^`]+)`/g, "$1");
  }

  function appendFormattedInline(target, rawText) {
    const clean = String(rawText ?? "").replace(/\s+/g, " ").trim();
    if (!clean) return;
    if (typeof root.Papiragram?.appendInlineBold === "function") {
      root.Papiragram.appendInlineBold(target, clean);
      return;
    }
    target.textContent = stripRawMarkdown(clean);
  }

  function appendFormattedRich(target, rawText) {
    const clean = String(rawText ?? "").trim();
    if (!clean) return;
    if (typeof root.Papiragram?.appendRichText === "function") {
      root.Papiragram.appendRichText(target, clean);
      return;
    }
    const p = root.document.createElement("p");
    p.textContent = stripRawMarkdown(clean);
    target.append(p);
  }

  function normSearch(value) {
    return root.Papiragram?.feedEngine?.normalizeSearchText
      ? root.Papiragram.feedEngine.normalizeSearchText(value)
      : String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  function isSavedQuestionCard(card) {
    if (!card) return false;
    if (card.status && card.status !== "aprovado") return false;
    const payload = card.content_payload || {};
    const hasOptions = Array.isArray(payload.alternativas) && payload.alternativas.length > 0;
    return Boolean(hasOptions || (card.card_type === "question" && payload.formato !== "flashcard"));
  }

  function resolveCorrectOptionId(card, payload) {
    const direct = payload?.gabarito ?? payload?.resposta_correta ?? payload?.correct_option_id ?? card?.correct_option_id;
    if (direct != null && String(direct).trim()) return String(direct).trim();
    const opts = payload?.alternativas || payload?.opcoes || [];
    const found = opts.find(opt => opt?.correta === true || opt?.is_correct === true);
    return found?.id != null ? String(found.id) : null;
  }

  function formatSavedCount(count, number) {
    const n = Math.max(0, Number(count) || 0);
    return n === 1 ? "1 questão salva" : number(n) + " questões salvas";
  }

  function create({ host, api, ui, getProfile, resolveNodeName, onBack, onReview, onRefreshAccess }) {
    const { element: el, actionButton, chipBar, nativeHeader, ICONS } = ui;
    const number = value => (Number(value) || 0).toLocaleString("pt-BR");
    const pageSize = 20;

    let account = null;
    let opened = false;
    let generation = 0;
    let offset = 0;
    let hasMore = false;
    let loading = false;
    let entries = [];
    let selectedDiscipline = "";
    let searchQuery = "";
    let totalSavedCount = 0;

    const backBtn = el("button", null, "pg-native-back-btn");
    backBtn.type = "button";
    if (ICONS?.chevronLeft) backBtn.append(ICONS.chevronLeft());
    else backBtn.append(el("span", "<"));
    backBtn.append(el("span", "Treinar"));
    backBtn.setAttribute("aria-label", "Voltar para Treinar");
    backBtn.addEventListener("click", () => onBack?.());

    const titleWrap = el("div", null, "pg-saved-header-copy");
    const titleEl = el("h1", "Salvos", "pg-native-header-title");
    const countEl = el("span", "0 questões salvas", "pg-saved-header-count");
    countEl.setAttribute("role", "status");
    titleWrap.append(titleEl, countEl);

    const header = typeof nativeHeader === "function"
      ? nativeHeader({ titleEl: titleWrap, leftNode: backBtn, className: "pg-saved-header" })
      : (() => {
          const h = el("header", null, "pg-native-header pg-saved-header");
          const left = el("div", null, "pg-native-header-slot");
          left.append(backBtn);
          const right = el("div", null, "pg-native-header-slot");
          right.setAttribute("aria-hidden", "true");
          h.append(left, titleWrap, right);
          return h;
        })();

    const scrollBody = el("div", null, "pg-saved-scroll");

    // Faixa superior de ação
    const hero = el("section", null, "pg-saved-hero");
    const reviewBtn = typeof actionButton === "function"
      ? actionButton({
          label: "Revisar nos Salvos (0)",
          variant: "primary",
          brand: true,
          fullWidth: true,
          disabled: true,
          onClick: () => onReview?.()
        })
      : ui.button("Revisar nos Salvos (0)", () => onReview?.(), true);
    hero.append(reviewBtn);

    const divTop = el("div", null, "pg-section-divider");
    divTop.setAttribute("aria-hidden", "true");

    // Controles: busca + chips de disciplina
    const controls = el("section", null, "pg-saved-controls");
    controls.setAttribute("aria-label", "Filtrar questões salvas");

    const searchBox = el("div", null, "pg-native-search pg-saved-search");
    const searchIco = el("span", null, "pg-native-search-ico");
    searchIco.setAttribute("aria-hidden", "true");
    if (ICONS?.search) searchIco.append(ICONS.search());
    const searchInput = el("input", null, "pg-native-search-input");
    searchInput.type = "search";
    searchInput.placeholder = "Buscar nos salvos…";
    searchInput.setAttribute("aria-label", "Buscar nos salvos");
    const searchClear = el("button", "×", "pg-native-search-clear");
    searchClear.type = "button";
    searchClear.setAttribute("aria-label", "Limpar busca");
    searchClear.hidden = true;
    searchBox.append(searchIco, searchInput, searchClear);

    const discBarSlot = el("div", null, "pg-saved-disc-bar");
    controls.append(searchBox, discBarSlot);

    const statusLine = el("p", "", "pg-saved-status");
    statusLine.setAttribute("role", "status");
    statusLine.hidden = true;

    const listEl = el("div", null, "pg-saved-list");
    const moreBtn = typeof actionButton === "function"
      ? actionButton({ label: "Carregar mais", variant: "secondary", fullWidth: true, onClick: () => loadPage() })
      : ui.button("Carregar mais", () => loadPage());
    moreBtn.hidden = true;
    const moreWrap = el("div", null, "pg-saved-more");
    moreWrap.append(moreBtn);

    scrollBody.append(hero, divTop, controls, statusLine, listEl, moreWrap);
    host.append(header, scrollBody);

    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value || "";
      searchClear.hidden = !searchQuery.trim();
      renderList();
    });
    searchClear.addEventListener("click", () => {
      searchInput.value = "";
      searchQuery = "";
      searchClear.hidden = true;
      renderList();
      searchInput.focus?.();
    });

    function extractMeta(entry) {
      const card = entry.card || {};
      const payload = card.content_payload || {};
      const disciplineId = card.discipline_id || "";
      const disciplineName = card.discipline_name ||
        (disciplineId ? resolveNodeName?.(disciplineId) : "") ||
        payload.disciplina || "";
      const topicId = card.primary_node_id || "";
      const topicName = card.topic_title ||
        (topicId ? resolveNodeName?.(topicId) : "") ||
        payload.assunto || payload.topico || "";
      const banca = card.banca || payload.banca || "";
      const prompt = payload.enunciado || payload.frente || payload.front || payload.texto ||
        payload.pergunta || payload.titulo || payload.title || "Card arquivado";
      return { disciplineId, disciplineName, topicName, banca, prompt };
    }

    function syncCounters() {
      const knownCount = Math.max(totalSavedCount, entries.length);
      countEl.textContent = formatSavedCount(knownCount, number);

      const isFreeGate = Boolean(account?.access?.freemium && !account?.is_pro);
      const questionCount = entries.filter(item => isSavedQuestionCard(item.card)).length;
      const ineligibleCount = entries.length - questionCount;
      const reviewTotal = hasMore
        ? Math.max(questionCount, knownCount - ineligibleCount)
        : questionCount;

      reviewBtn.replaceChildren(el("span", "Revisar nos Salvos (" + number(reviewTotal) + ")"));
      if (isFreeGate) reviewBtn.append(el("span", "Pro", "pg-profile-pro-tag"));
      reviewBtn.disabled = reviewTotal === 0 || questionCount === 0;
    }

    function renderDisciplineChips() {
      const discMap = new Map();
      for (const entry of entries) {
        const meta = extractMeta(entry);
        const key = meta.disciplineId || meta.disciplineName;
        if (key && meta.disciplineName && !discMap.has(key)) {
          discMap.set(key, meta.disciplineName);
        }
      }
      if (selectedDiscipline && !discMap.has(selectedDiscipline)) {
        selectedDiscipline = "";
      }
      if (!discMap.size) {
        discBarSlot.hidden = true;
        discBarSlot.replaceChildren();
        return;
      }
      discBarSlot.hidden = false;
      const items = [{ id: "", label: "Todas" }];
      for (const [id, label] of discMap.entries()) {
        items.push({ id, label });
      }
      const bar = chipBar({
        items,
        value: selectedDiscipline,
        ariaLabel: "Filtrar salvos por disciplina",
        onSelect: val => {
          selectedDiscipline = val || "";
          renderDisciplineChips();
          renderList();
        }
      });
      discBarSlot.replaceChildren(bar);
    }

    function renderEmpty(title, copy) {
      const card = el("div", null, "ig-empty-card pg-topic-notice pg-saved-empty");
      card.append(el("h2", title), el("p", copy));
      return card;
    }

    function buildSavedCard(entry) {
      const card = entry.card || {};
      const payload = card.content_payload || {};
      const isArchived = card.status === "arquivado";
      const meta = extractMeta(entry);

      const article = el("article", null, "pg-saved-card");
      article.dataset.cardId = entry.card_id;

      const head = el("div", null, "pg-saved-card-head");
      const badges = el("div", null, "pg-saved-card-meta");
      if (meta.disciplineName) badges.append(el("span", meta.disciplineName, "pg-notebook-badge is-discipline"));
      if (meta.topicName) badges.append(el("span", meta.topicName, "pg-saved-badge is-topic"));
      if (meta.banca) badges.append(el("span", String(meta.banca), "pg-saved-badge is-banca"));
      if (isArchived) badges.append(el("span", "Arquivado", "pg-saved-badge is-archived"));

      const removeBtn = el("button", null, "pg-saved-remove-btn");
      removeBtn.type = "button";
      removeBtn.setAttribute("aria-label", "Remover dos salvos");
      removeBtn.title = "Remover dos salvos";
      if (ICONS?.bookmark) removeBtn.append(ICONS.bookmark());
      else removeBtn.textContent = "×";
      removeBtn.addEventListener("click", async event => {
        event.stopPropagation();
        const activeProfile = getProfile?.();
        if (!account || activeProfile !== account) return;
        removeBtn.disabled = true;
        try {
          const result = await api.setCardSaved(entry.card_id, false, { expectedUserId: account.user_id });
          if (result?.success) {
            entries = entries.filter(item => item.card_id !== entry.card_id);
            offset = Math.max(0, offset - 1);
            totalSavedCount = Math.max(0, totalSavedCount - 1);
            if (account.access && account.access.saved_count != null) {
              account.access.saved_count = Math.max(0, Number(account.access.saved_count || 0) - 1);
              totalSavedCount = account.access.saved_count;
            }
            root.dispatchEvent?.(new CustomEvent("papiragram:saved-count-updated", {
              detail: { userId: account.user_id, savedCount: totalSavedCount }
            }));
            syncCounters();
            renderDisciplineChips();
            renderList();
            onRefreshAccess?.();
          } else {
            removeBtn.disabled = false;
          }
        } catch (_) {
          statusLine.hidden = false;
          statusLine.textContent = "Não deu para remover agora. Tente de novo.";
          removeBtn.disabled = false;
        }
      });

      head.append(badges, removeBtn);

      const toggleBtn = el("button", null, "pg-saved-card-toggle");
      toggleBtn.type = "button";
      toggleBtn.setAttribute("aria-expanded", "false");

      const promptEl = el("div", null, "pg-saved-card-prompt");
      appendFormattedInline(promptEl, meta.prompt);

      const expandRow = el("div", null, "pg-saved-expand-row");
      const expandLabel = el("span", "Ver gabarito e comentário", "pg-saved-expand-label");
      const chev = el("span", null, "pg-native-disclosure-chevron");
      chev.setAttribute("aria-hidden", "true");
      if (ICONS?.chevronDown) chev.append(ICONS.chevronDown());
      expandRow.append(expandLabel, chev);

      toggleBtn.append(promptEl, expandRow);

      const detailsPanel = el("div", null, "pg-saved-card-details");
      detailsPanel.hidden = true;

      if (isArchived) {
        detailsPanel.append(el("p", "Este card foi arquivado pela curadoria e segue disponível apenas para consulta.", "pg-saved-archived-note"));
      }

      const options = payload.alternativas || payload.opcoes || [];
      const correctId = resolveCorrectOptionId(card, payload);
      if (Array.isArray(options) && options.length) {
        const optsWrap = el("div", null, "pg-saved-options");
        options.forEach((opt, idx) => {
          const optId = opt?.id != null ? String(opt.id) : String.fromCharCode(65 + idx);
          const isRight = opt?.correta === true || opt?.is_correct === true ||
            (correctId != null && optId.toUpperCase() === correctId.toUpperCase());
          const optRow = el("div", null, "pg-saved-option" + (isRight ? " is-right" : ""));
          const letter = el("span", opt?.letra || optId, "pg-saved-option-let");
          const body = el("div", null, "pg-saved-option-body");
          const textNode = el("div", null, "pg-saved-option-text");
          appendFormattedInline(textNode, opt?.texto || opt?.label || "");
          body.append(textNode);
          if (isRight) body.append(el("span", "Gabarito", "pg-saved-option-tag"));
          optRow.append(letter, body);
          optsWrap.append(optRow);
        });
        detailsPanel.append(optsWrap);
      }

      const commentText = payload.comentario || payload.verso || payload.back || payload.legenda || "";
      if (typeof commentText === "string" && commentText.trim()) {
        const commentBox = el("div", null, "pg-saved-comment");
        commentBox.append(el("strong", "Comentário", "pg-saved-comment-title"));
        appendFormattedRich(commentBox, commentText);
        detailsPanel.append(commentBox);
      }

      const normativeBasis = payload.normative_basis || payload.base_normativa;
      if (normativeBasis && typeof root.Papiragram?.normativeBasisBlock === "function") {
        const basis = root.Papiragram.normativeBasisBlock(normativeBasis);
        if (basis) detailsPanel.append(basis);
      }

      if (Array.isArray(payload.slides) && payload.slides.length) {
        const slidesWrap = el("div", null, "pg-saved-slides");
        for (const slide of payload.slides) {
          const texts = [
            slide.heading || slide.titulo,
            slide.body || slide.corpo,
            slide.statement,
            slide.reason,
            slide.callout?.text,
            ...(slide.bullets || [])
          ];
          for (const val of texts) {
            if (typeof val === "string" && val.trim()) appendFormattedRich(slidesWrap, val);
          }
        }
        if (slidesWrap.childNodes.length) detailsPanel.append(slidesWrap);
      }

      toggleBtn.addEventListener("click", () => {
        const nextOpen = detailsPanel.hidden;
        detailsPanel.hidden = !nextOpen;
        article.classList.toggle("is-expanded", nextOpen);
        toggleBtn.setAttribute("aria-expanded", String(nextOpen));
        expandLabel.textContent = nextOpen ? "Ocultar detalhes" : "Ver gabarito e comentário";
      });

      article.append(head, toggleBtn, detailsPanel);
      return article;
    }

    function renderList() {
      const q = normSearch(searchQuery);
      const filtered = entries.filter(entry => {
        const meta = extractMeta(entry);
        if (selectedDiscipline) {
          const key = meta.disciplineId || meta.disciplineName;
          if (key !== selectedDiscipline) return false;
        }
        if (q) {
          const payload = entry.card?.content_payload || {};
          const hay = normSearch([
            meta.disciplineName,
            meta.topicName,
            meta.banca,
            meta.prompt,
            payload.comentario
          ].filter(Boolean).join(" "));
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (!entries.length) {
        if (!loading) {
          listEl.replaceChildren(renderEmpty("Você ainda não salvou questões", "Toque no ícone de salvar em qualquer questão do feed para revisar depois."));
        }
        return;
      }

      if (!filtered.length) {
        listEl.replaceChildren(renderEmpty("Nada encontrado nos salvos", "Tente ajustar o filtro de disciplina ou limpar a busca."));
        return;
      }

      listEl.replaceChildren(...filtered.map(buildSavedCard));
    }

    async function loadPage() {
      if (loading || !opened || !account) return;
      const req = ++generation;
      loading = true;
      moreBtn.disabled = true;
      if (!offset) {
        statusLine.hidden = false;
        statusLine.textContent = "Buscando seus salvos…";
        listEl.replaceChildren();
      }
      try {
        const list = await api.listSavedCards({ limit: pageSize, offset });
        const cards = await Promise.all(list.map(row => api.getSavedCard(row.card_id, account.user_id)));
        if (req !== generation || !opened || getProfile?.() !== account) return;
        statusLine.hidden = true;
        statusLine.textContent = "";
        list.forEach((entry, index) => {
          entries.push({ card_id: entry.card_id, saved_at: entry.saved_at || null, card: cards[index] || null });
        });
        offset += list.length;
        hasMore = list.length >= pageSize;
        if (totalSavedCount < entries.length) totalSavedCount = entries.length;
        moreBtn.hidden = !hasMore;
        syncCounters();
        renderDisciplineChips();
        renderList();
      } catch (_) {
        if (req !== generation || !opened) return;
        statusLine.hidden = false;
        statusLine.textContent = "Os salvos não carregaram. Confira a conexão e tente de novo.";
      } finally {
        if (req === generation) {
          loading = false;
          moreBtn.disabled = false;
        }
      }
    }

    function open(nextAccount) {
      account = nextAccount || getProfile?.() || null;
      if (!account) return;
      generation++;
      offset = 0;
      hasMore = false;
      loading = false;
      entries = [];
      selectedDiscipline = "";
      searchQuery = "";
      searchInput.value = "";
      searchClear.hidden = true;
      totalSavedCount = Math.max(0, Number(account.access?.saved_count || 0));
      opened = true;
      host.hidden = false;
      moreBtn.hidden = true;
      syncCounters();
      renderDisciplineChips();
      loadPage();
    }

    function close() {
      generation++;
      opened = false;
      loading = false;
      host.hidden = true;
    }

    return { open, close, isOpen: () => opened };
  }

  const saved = Object.freeze({ create, formatSavedCount, isSavedQuestionCard, stripRawMarkdown });
  if (typeof module === "object" && module.exports) module.exports = saved;
  else root.Papiragram = Object.assign(root.Papiragram || {}, { saved });
})(typeof window !== "undefined" ? window : globalThis);
