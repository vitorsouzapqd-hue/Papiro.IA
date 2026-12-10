(function (root) {
  "use strict";

  function createOfficialFeed(ctx) {
    const uiKit = root.Papiragram?.uiKit || {};
    const { element, ICONS, number, applyAvatarStyle, haptic, playFeedbackSound, spawnXpPop } = uiKit;
    const { api, study, state, onbMod } = ctx;
    const modes = { browse: "Todos", saved: "Seus Salvos", errors: "Caderno de Erros", light_review: "Revisão Leve" };
    let inFlightSubmit = false;

    function hasCustomFilters() {
      return Boolean(
        state.feedSource === "explore" && (
          state.page.mode !== "browse" ||
          state.page.difficultyTier ||
          state.page.disciplineId ||
          state.page.nodeId ||
          (state.page.disciplineIds && state.page.disciplineIds.length) ||
          (state.page.nodeIds && state.page.nodeIds.length)
        )
      );
    }

    function storyInitials(name) {
      const words = String(name || "").split(/\s+/).filter(w => w.length > 2);
      if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
      return String(name || "PI").slice(0, 2).toUpperCase();
    }

    function storyShortLabel(name) {
      const words = String(name || "").split(/\s+/).filter(Boolean);
      if (!words.length) return "Matéria";
      const first = words[0];
      if (/^direito$/i.test(first) && words[1]) return words[1].slice(0, 10);
      return first.slice(0, 10);
    }

    function renderStories() {
      const { storiesBar, subbar } = ctx.dom;
      if (!storiesBar) return;
      const profile = ctx.getProfile();
      if (!profile || state.onboarding || state.feedSource !== "for_you" || ctx.dom.app.classList.contains("is-setting-up") || ctx.dom.app.classList.contains("is-auth")) {
        storiesBar.hidden = true;
        if (subbar) subbar.classList.remove("has-stories");
        return;
      }
      const discIds = [...new Set(study.topics().map(t => t.discipline_id))];
      const items = [];
      const addChip = (label, abbr, active, onClick, isSavedChip = false, avatarKey = null) => {
        const btn = element("button", null, "pg-story-chip" + (active ? " is-active" : ""));
        btn.type = "button";
        btn.setAttribute("aria-pressed", String(active));
        const ring = element("span", null, "pg-story-ring");
        const av = element("span", null, "pg-story-av" + (isSavedChip ? " is-saved-av" : ""));
        if (isSavedChip) av.append(ICONS.bookmark());
        else {
          av.textContent = abbr;
          if (avatarKey) applyAvatarStyle(av, avatarKey);
        }
        ring.append(av);
        btn.append(ring, element("span", label, "pg-story-lbl"));
        btn.addEventListener("click", onClick);
        items.push(btn);
      };

      addChip("Mistura", "ALL", state.feedSource === "for_you", () => {
        if (state.feedSource !== "for_you") switchFeed("for_you");
        else ctx.triggerRouletteShuffle("Mistura atualizada!");
      }, false, "Mistura");

      addChip("Salvos", "", state.feedSource === "explore" && state.page.mode === "saved", () => {
        if (!profile?.is_pro) return ctx.block("PRO_REQUIRED");
        state.page = { ...state.page, mode: "saved", disciplineId: null, nodeId: null, disciplineIds: [], nodeIds: [], offset: 0 };
        switchFeed("explore");
      }, true);

      for (const dId of discIds) {
        const dName = study.node(dId)?.name || "Matéria";
        const active = state.feedSource === "explore" && state.page.mode === "browse" &&
          (state.page.disciplineId === dId || (state.page.disciplineIds?.length === 1 && state.page.disciplineIds[0] === dId));
        addChip(storyShortLabel(dName), storyInitials(dName), active, () => {
          if (!profile?.is_pro) return ctx.block("PRO_REQUIRED");
          state.page = { mode: "browse", disciplineId: dId, nodeId: null, disciplineIds: [dId], nodeIds: [], difficultyTier: null, limit: 20, offset: 0 };
          switchFeed("explore");
        }, false, dName);
      }

      storiesBar.replaceChildren(...items);
      storiesBar.hidden = false;
      if (subbar) subbar.classList.add("has-stories");
    }

    function describeExploreFilter() {
      const parts = [];
      if (state.page.mode === "saved") parts.push("Salvos");
      else if (state.page.mode === "errors") parts.push("Caderno de Erros");
      else if (state.page.mode === "light_review") parts.push("Revisão Leve");
      const discIds = state.page.disciplineIds?.length ? state.page.disciplineIds : (state.page.disciplineId ? [state.page.disciplineId] : []);
      const nodeIds = state.page.nodeIds?.length ? state.page.nodeIds : (state.page.nodeId ? [state.page.nodeId] : []);
      if (nodeIds.length === 1) {
        const n = study.node(nodeIds[0]);
        if (n?.name) parts.push(n.name);
      } else if (discIds.length) {
        const names = discIds.map(id => study.node(id)?.name).filter(Boolean);
        if (names.length === 1) parts.push(names[0]);
        else if (names.length > 1) parts.push(names[0] + " +" + (names.length - 1));
        if (nodeIds.length > 1) parts.push(number(nodeIds.length) + " tópicos");
      }
      if (!parts.length) return "Mistura geral · Toque para escolher matérias";
      return parts.join(" · ") + " · Treino livre";
    }

    function renderExploreControls() {
      const strip = element("div", null, "pg-explore-strip");
      const copy = element("button", null, "pg-explore-strip-copy");
      copy.type = "button";
      copy.addEventListener("click", openFilterModal);
      const ico = element("span", null, "pg-explore-strip-ico");
      ico.append(ICONS.sliders());
      copy.append(ico, element("span", describeExploreFilter(), "pg-explore-strip-text"));
      const cta = element("button", hasCustomFilters() ? "Editar" : "Montar feed", "pg-explore-strip-btn");
      cta.type = "button";
      cta.addEventListener("click", openFilterModal);
      strip.append(copy, cta);
      ctx.dom.controls.replaceChildren(strip);
    }

    function closeFilterModal() {
      const { filterBackdrop } = ctx.dom;
      if (!filterBackdrop) return;
      filterBackdrop.hidden = true;
    }

    function openFilterModal() {
      const { filterBackdrop, filterBody, filterFooter, filterCloseBtn } = ctx.dom;
      const profile = ctx.getProfile();
      if (!filterBackdrop || !filterBody || !filterFooter || !state.planLoaded) return;
      if (!profile?.is_pro) return ctx.block("PRO_REQUIRED");

      const allCatalog = (typeof study.allTopics === "function" ? study.allTopics() : study.topics()) || [];
      const topicMeta = new Map(allCatalog.map(t => [t.node_id, t]));
      let draftMode = state.page.mode || "browse";
      let draftTier = state.page.difficultyTier || "";
      let searchQuery = "";
      const selectedNodes = new Set(state.page.nodeIds || (state.page.nodeId ? [state.page.nodeId] : []));
      const initialDiscs = new Set(state.page.disciplineIds || (state.page.disciplineId ? [state.page.disciplineId] : []));
      for (const dId of initialDiscs) {
        allCatalog.filter(t => t.discipline_id === dId).forEach(t => selectedNodes.add(t.node_id));
      }
      const expandedDiscs = new Set();
      for (const nid of selectedNodes) {
        const dId = topicMeta.get(nid)?.discipline_id;
        if (dId) expandedDiscs.add(dId);
      }

      const tiers = [
        ["", "Todos os estilos"], ["letra_lei", "Aquecimento"], ["lei_seca_modificada", "Caça-Pegadinha"],
        ["cebraspe", "Padrão CEBRASPE"], ["fgv", "Padrão FGV"], ["fcc_outras", "Padrão FCC"]
      ];
      const modeHelp = {
        browse: "Mistura questões inéditas, resumos visuais e bizus das matérias escolhidas.",
        saved: "Mostra apenas os cards que você salvou para revisar depois.",
        errors: "Ataca só as questões que você já errou antes para zerar pontos fracos.",
        light_review: "Prioriza resumos rápidos e fixação leve para dias mais corridos."
      };
      const tierHelp = {
        "": "Combina questões de letra de lei, pegadinhas e todos os estilos de banca.",
        letra_lei: "Questões diretas de texto de lei para destravar e ganhar ritmo.",
        lei_seca_modificada: "Texto de lei com troca sutil de palavra ou exceção clássica de prova.",
        cebraspe: "Assertivas de Certo ou Errado com foco em interpretação e jurisprudência.",
        fgv: "Casos concretos mais densos e alternativas próximas, estilo prova pesada.",
        fcc_outras: "Cobrança objetiva de prazos, competências e literalidade."
      };
      const norm = v => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      const discIds = [...new Set(allCatalog.map(t => t.discipline_id))];
      const modeBtns = new Map();
      const tierBtns = new Map();
      filterBody.replaceChildren();

      const buildPills = (titleText, entries, onPick, mapRef, helpMap) => {
        const sec = element("section", null, "pg-filter-sec");
        const head = element("div", null, "pg-filter-sec-head");
        head.append(element("h3", titleText, "pg-filter-sec-title"));
        let helpBox = null;
        if (helpMap) {
          const helpBtn = element("button", "?", "pg-filter-help-btn");
          helpBtn.type = "button";
          helpBtn.setAttribute("aria-expanded", "false");
          helpBtn.setAttribute("aria-label", "Entender as opções de " + titleText);
          helpBtn.title = "O que significa cada opção?";

          helpBox = element("div", null, "pg-filter-help-box");
          helpBox.hidden = true;
          for (const [val, label] of entries) {
            const desc = helpMap[val];
            if (!desc) continue;
            const item = element("p", null, "pg-filter-help-item");
            item.append(element("strong", label + ": "), document.createTextNode(desc));
            helpBox.append(item);
          }

          helpBtn.addEventListener("click", () => {
            const open = helpBox.hidden;
            helpBox.hidden = !open;
            helpBtn.setAttribute("aria-expanded", String(open));
          });
          head.append(helpBtn);
        }
        const row = element("div", null, "pg-filter-pills");
        for (const [val, label] of entries) {
          const pill = element("button", label, "pg-filter-pill");
          pill.type = "button";
          pill.addEventListener("click", () => onPick(val));
          mapRef.set(val, pill);
          row.append(pill);
        }
        sec.append(head, row);
        if (helpBox) sec.append(helpBox);
        return sec;
      };

      const modeSec = buildPills("Tipo de conteúdo", Object.entries(modes), val => { draftMode = val; syncOptionPills(); }, modeBtns, modeHelp);
      const tierSec = buildPills("Estilo de cobrança", tiers, val => { draftTier = val; syncOptionPills(); }, tierBtns, tierHelp);

      const discSec = element("section", null, "pg-filter-sec");
      const discHead = element("div", null, "pg-filter-sec-head");
      discHead.append(element("h3", "Matérias e Tópicos", "pg-filter-sec-title"));
      const toggleAll = element("button", "", "pg-filter-clear-link");
      toggleAll.type = "button";
      discHead.append(toggleAll);

      const searchWrap = element("div", null, "pg-filter-search");
      const searchIco = element("span", null, "pg-filter-search-ico");
      searchIco.append(ICONS.search());
      const searchInput = element("input", null, "pg-filter-search-input");
      searchInput.type = "search";
      searchInput.placeholder = "Buscar matéria ou tópico...";
      const searchClear = element("button", "×", "pg-filter-search-clear");
      searchClear.type = "button";
      searchClear.hidden = true;
      searchWrap.append(searchIco, searchInput, searchClear);

      const discList = element("div", null, "pg-filter-disc-list");
      discSec.append(discHead, searchWrap, discList);
      filterBody.append(modeSec, tierSec, discSec);

      const clearBtn = element("button", "Limpar", "mh-btn mh-btn--quiet");
      clearBtn.type = "button";
      const applyBtn = element("button", "", "ig-demo-btn");
      applyBtn.type = "button";
      filterFooter.replaceChildren(clearBtn, applyBtn);

      const syncOptionPills = () => {
        modeBtns.forEach((pill, val) => pill.setAttribute("aria-pressed", String(draftMode === val)));
        tierBtns.forEach((pill, val) => pill.setAttribute("aria-pressed", String(draftTier === val)));
      };
      const syncActions = () => {
        toggleAll.textContent = selectedNodes.size ? "Limpar seleção (" + number(selectedNodes.size) + ")" : "Selecionar tudo";
        applyBtn.textContent = selectedNodes.size
          ? "Montar feed (" + number(selectedNodes.size) + (selectedNodes.size === 1 ? " tópico)" : " tópicos)")
          : "Aplicar ao feed";
      };

      const renderDiscList = () => {
        discList.replaceChildren();
        const q = norm(searchQuery);
        searchClear.hidden = !q;
        let renderedGroups = 0;

        for (const dId of discIds) {
          const dName = study.node(dId)?.name || "Disciplina";
          const dTopics = allCatalog.filter(t => t.discipline_id === dId);
          const discMatches = q ? norm(dName).includes(q) : false;
          const matching = q ? dTopics.filter(r => norm(study.node(r.node_id)?.name).includes(q)) : dTopics;
          const visible = q ? (matching.length ? matching : (discMatches ? dTopics : [])) : dTopics;
          if (q && !visible.length) continue;

          renderedGroups += 1;
          const pickedCount = dTopics.filter(t => selectedNodes.has(t.node_id)).length;
          const allPicked = dTopics.length > 0 && pickedCount === dTopics.length;
          const isOpen = Boolean(q) || expandedDiscs.has(dId);

          const card = element("div", null, "pg-filter-disc" + (pickedCount ? " has-selected" : "") + (isOpen ? " is-open" : ""));
          const head = element("div", null, "pg-filter-disc-head");
          const toggleBtn = element("button", null, "pg-filter-disc-toggle");
          toggleBtn.type = "button";
          toggleBtn.setAttribute("aria-expanded", String(isOpen));
          const av = element("span", storyInitials(dName), "pg-filter-disc-av");
          applyAvatarStyle(av, dName);
          const meta = element("span", null, "pg-filter-disc-meta");
          meta.append(
            element("span", dName, "pg-filter-disc-title"),
            element("span", pickedCount ? number(pickedCount) + " de " + number(dTopics.length) + " selecionados" : number(dTopics.length) + (dTopics.length === 1 ? " tópico" : " tópicos"), "pg-filter-disc-count")
          );
          const chev = element("span", null, "pg-filter-disc-chev");
          chev.append(ICONS.chevronDown());
          toggleBtn.append(av, meta, chev);
          toggleBtn.addEventListener("click", () => {
            if (q) return;
            if (expandedDiscs.has(dId)) expandedDiscs.delete(dId);
            else expandedDiscs.add(dId);
            renderDiscList();
          });

          const allBtn = element("button", allPicked ? "Tudo (" + number(dTopics.length) + ")" : (pickedCount ? number(pickedCount) + "/" + number(dTopics.length) : "Toda a matéria"), "pg-filter-disc-all");
          allBtn.type = "button";
          allBtn.setAttribute("aria-pressed", String(allPicked));
          allBtn.addEventListener("click", () => {
            if (allPicked) dTopics.forEach(t => selectedNodes.delete(t.node_id));
            else { dTopics.forEach(t => selectedNodes.add(t.node_id)); expandedDiscs.add(dId); }
            renderDiscList();
            syncActions();
          });
          head.append(toggleBtn, allBtn);
          card.append(head);

          if (isOpen) {
            const topicGrid = element("div", null, "pg-filter-topic-grid");
            for (const row of visible) {
              const tName = study.node(row.node_id)?.name || "Tópico";
              const memory = study.memory(row.node_id);
              const statusLbl = memory?.needs_sandwich_reinforcement ? "Ponto Crítico"
                : memory?.focus_state === "mastered" ? "Consolidado" : memory?.reps ? "Em Fixação" : "";
              const chip = element("button", null, "pg-topic-chip");
              chip.type = "button";
              chip.setAttribute("aria-pressed", String(selectedNodes.has(row.node_id)));
              chip.append(element("span", tName));
              if (statusLbl) chip.append(element("span", statusLbl, "pg-topic-chip-tag"));
              chip.addEventListener("click", () => {
                if (selectedNodes.has(row.node_id)) selectedNodes.delete(row.node_id);
                else selectedNodes.add(row.node_id);
                renderDiscList();
                syncActions();
              });
              topicGrid.append(chip);
            }
            card.append(topicGrid);
          }
          discList.append(card);
        }

        if (!renderedGroups) {
          const empty = element("div", null, "pg-filter-empty");
          empty.append(element("p", q ? "Nenhuma matéria ou tópico encontrado para \"" + searchQuery.trim() + "\"." : "Nenhuma matéria disponível."));
          discList.append(empty);
        }
      };

      searchInput.addEventListener("input", () => { searchQuery = searchInput.value; renderDiscList(); });
      searchClear.addEventListener("click", () => { searchQuery = ""; searchInput.value = ""; renderDiscList(); searchInput.focus(); });
      toggleAll.addEventListener("click", () => {
        if (selectedNodes.size) selectedNodes.clear();
        else allCatalog.forEach(t => selectedNodes.add(t.node_id));
        renderDiscList();
        syncActions();
      });
      clearBtn.addEventListener("click", () => {
        draftMode = "browse"; draftTier = ""; searchQuery = ""; searchInput.value = "";
        selectedNodes.clear(); expandedDiscs.clear();
        syncOptionPills(); renderDiscList(); syncActions();
      });
      applyBtn.addEventListener("click", () => {
        const nodeIds = [...selectedNodes];
        const discIdsSel = [...new Set(nodeIds.map(nid => topicMeta.get(nid)?.discipline_id).filter(Boolean))];
        state.page = {
          mode: draftMode,
          disciplineId: discIdsSel.length === 1 && nodeIds.length === allCatalog.filter(t => t.discipline_id === discIdsSel[0]).length ? discIdsSel[0] : null,
          nodeId: nodeIds.length === 1 ? nodeIds[0] : null,
          disciplineIds: discIdsSel,
          nodeIds,
          difficultyTier: draftTier || null,
          limit: 20,
          offset: 0
        };
        closeFilterModal();
        switchFeed("explore");
      });

      syncOptionPills();
      renderDiscList();
      syncActions();
      filterBackdrop.hidden = false;
      filterCloseBtn?.focus();
    }

    async function loadFeed(source) {
      state.feedSource = source;
      state.pending = [];
      state.exhausted = false;
      state.exploreSandwich = false;
      ctx.dom.controls.replaceChildren();
      renderStories();

      if (source === "for_you") {
        const profile = ctx.getProfile();
        const doneOnboarding = profile && Number(profile.lifetime_questions_count || 0) >= Number(profile.trial_questions_limit || 10);
        if (doneOnboarding) {
          state.onboarding = false;
          if (Array.isArray(state.preloadedQueue) && state.preloadedQueue.length) {
            state.pending.push(...state.preloadedQueue.splice(0).map(card => ({ card })));
          }
        } else {
          const result = await api.getOnboardingSequence();
          if (!result.success) throw ctx.failure(result);
          state.onboarding = result.is_onboarding_active;
          if (state.onboarding) {
            await onbMod.restoreSequence(result.steps, state);
          }
        }
      } else {
        state.onboarding = false;
        const profile = ctx.getProfile();
        if (!profile?.is_pro) return ctx.block("PRO_REQUIRED", {});
        renderExploreControls();
        if (!hasCustomFilters()) {
          const backBtn = uiKit.button("Voltar para o Para Você", () => switchFeed("for_you"));
          backBtn.className = "pg-empty-link";
          ctx.panel(
            "Monte seu Feed Personalizado",
            "Você ainda não escolheu as matérias e tópicos deste feed. Selecione exatamente o que quer treinar agora para liberar suas questões sob medida.",
            uiKit.button("Montar meu feed agora", openFilterModal, true),
            [backBtn]
          );
          return;
        }
        const result = await api.getExploreFeed(state.page);
        if (!result.success) {
          if (result.code === "PRO_REQUIRED") return ctx.block("PRO_REQUIRED", result);
          throw ctx.failure(result);
        }
        state.pending = result.cards.map(card => ({ card }));
        state.exhausted = !result.pagination.has_more;
      }
      await advance({ reshuffle: false, animate: false });
    }

    async function switchFeed(source) {
      if (ctx.isBusy()) return;
      ctx.setBusy(true);
      ctx.showStatus("");
      try {
        await loadFeed(source);
      } catch (_) {
        if (source === "explore") {
          const backBtn = uiKit.button("Voltar para o Para Você", () => switchFeed("for_you"));
          backBtn.className = "pg-empty-link";
          if (!hasCustomFilters()) {
            ctx.panel(
              "Monte seu Feed Personalizado",
              "Você ainda não escolheu as matérias e tópicos deste feed. Selecione o que quer treinar agora para começar.",
              uiKit.button("Montar meu feed agora", openFilterModal, true),
              [backBtn]
            );
          } else {
            ctx.panel(
              "Não deu pra abrir seu Feed Personalizado",
              "A conexão falhou ao buscar os filtros selecionados. Tente novamente ou ajuste suas matérias.",
              uiKit.button("Tentar de novo", () => switchFeed("explore"), true),
              [uiKit.button("Ajustar filtros", openFilterModal), backBtn]
            );
          }
        } else {
          ctx.panel("O feed não abriu", ctx.network, uiKit.button("Tentar de novo", () => switchFeed(source), true));
        }
      } finally { ctx.setBusy(false); }
    }

    async function advance({ reshuffle = false, animate = true } = {}) {
      if (!state.pending.length && state.feedSource === "for_you" && !state.onboarding) {
        let queued = false;
        if (typeof api.getForYouQueue === "function" && !reshuffle) {
          try {
            const excludeIds = [...state.skippedIds];
            if (state.current?.card?.id) excludeIds.push(state.current.card.id);
            const qRes = await api.getForYouQueue({ limit: 10, excludeIds });
            if (qRes?.success && Array.isArray(qRes.cards) && qRes.cards.length) {
              state.pending.push(...qRes.cards.map(card => ({ card })));
              queued = true;
            }
          } catch (_) {}
        }
        if (!queued) {
          const card = await study.nextQuestion({
            reshuffle,
            excludeIds: state.skippedIds.size ? state.skippedIds : null
          });
          if (card) state.pending.push({ card });
        }
      }

      if (!state.pending.length && state.feedSource === "explore" && !state.exhausted) {
        state.page.offset += state.page.limit;
        const result = await api.getExploreFeed(state.page);
        if (result.success) {
          state.pending.push(...result.cards.map(card => ({ card })));
          state.exhausted = !result.pagination.has_more;
        } else if (result.code === "PRO_REQUIRED") return ctx.block("PRO_REQUIRED", result);
      }

      if (!state.pending.length) {
        state.current = null;
        if (state.feedSource === "explore" && state.page.mode !== "browse") {
          ctx.panel("Nada por aqui", "Nenhum card disponível nesse filtro agora.", uiKit.button("Ver todos os cards", () => {
            state.page = { ...state.page, mode: "browse", offset: 0 };
            switchFeed("explore");
          }, true));
          return;
        }
        if (state.feedSource === "for_you" && !state.onboarding) {
          ctx.panel("Você fechou a meta de hoje!", "Todos os tópicos de hoje foram estudados. Aproveite o Feed Personalizado ou gire a roleta para revisar.", uiKit.button("Revisar no Feed Personalizado", () => switchFeed("explore"), true));
          return;
        }
        ctx.panel("Tudo em dia", "Você já passou por tudo o que havia aqui.", uiKit.button("Voltar para o Para Você", () => switchFeed("for_you"), true));
        return;
      }

      state.current = state.pending.shift();
      state.current.shownAt = Date.now();
      ctx.showCurrentCard({ animate });
    }

    async function afterQuestion(item, correct, elapsedMs) {
      if (!state.onboarding) await study.recordQuestion(item.card, correct, elapsedMs);
      if (state.feedSource !== "for_you" && !state.exploreSandwich) return;

      if (item.step) {
        state.outcomes.set(item.step.step_order, correct);
        if (!correct && item.step.reinforcement_card && !state.reinforcedSteps.has(item.step.step_order)) {
          state.reinforcedSteps.add(item.step.step_order);
          state.pending.unshift({ card: item.step.reinforcement_card, sandwich: true, reinforcesStep: item.step.step_order });
        } else if (item.step.step_order === 5 && [1, 2, 3, 4, 5].every(s => state.outcomes.get(s) === true) && item.step.bonus_card) {
          state.pending.unshift({ card: item.step.bonus_card, bonus: true });
        }
        return;
      }

      if (!correct && !item.sandwich) {
        let pairCards = [];
        if (typeof api.getSandwichPair === "function") {
          try {
            const pair = await api.getSandwichPair({ cardId: item.card.id, excludeIds: [...state.skippedIds] });
            if (pair?.success) pairCards = [pair.reinforcement, pair.validation].filter(Boolean);
          } catch (_) {}
        }
        if (!pairCards.length) pairCards = await study.sandwich(item.card, state.feedSource);
        state.pending.unshift(...pairCards.map(c => ({ card: c, sandwich: true })));
      }
    }

    function complete(optionId = null, sourceButton = null) {
      const item = state.current;
      if (!item || item.resolved || item.submitting || inFlightSubmit) return;
      item.submitting = true;

      const card = item.card;
      const question = card.card_type === "question";
      const elapsedMs = question ? Math.max(0, Math.round(Date.now() - item.shownAt)) : null;
      const isCorrect = question ? optionId === card.content_payload.gabarito : null;
      const clientEventId = root.Papiragram?.generateClientEventId?.() || null;
      const profile = ctx.getProfile();
      const mult = (profile?.double_xp_until && Date.parse(profile.double_xp_until) > Date.now()) ? 2 : 1;
      const optimisticXp = question
        ? (isCorrect ? (state.feedSource === "explore" ? 2 : 10) * mult : 0)
        : (card.card_type === "poll" ? 2 : 3) * mult;

      // 1. Optimistic UI (< 50ms): trava o card e pinta feedback no mesmo frame
      item.resolved = true;
      item.chosen = optionId;
      item.correct = isCorrect;
      item.result = { xp_awarded: optimisticXp };

      if (question) {
        haptic(isCorrect ? [18] : [28, 38, 28]);
        playFeedbackSound(isCorrect);
      }
      if (optimisticXp > 0) spawnXpPop(ctx.dom.stage, sourceButton, optimisticXp);

      if (profile && question && state.feedSource === "for_you") {
        const nextCombo = isCorrect ? (Number(profile.current_combo || 0) + 1) : 0;
        if (!isCorrect && Number(profile.current_combo || 0) >= 5) {
          ctx.showCombo("Quebrou combo de " + number(profile.current_combo) + "x");
        } else if (nextCombo >= 3) {
          ctx.showCombo("Combo " + number(nextCombo) + "x");
        }
        profile.current_combo = nextCombo;
        if (optimisticXp > 0) profile.total_xp = Number(profile.total_xp || 0) + optimisticXp;
      }

      item.syncUI?.();
      ctx.updateHUD();

      // 2. Protocolo Sanduíche e FSRS em paralelo (não bloqueia a leitura da explicação)
      if (question) {
        item.sandwichPromise = afterQuestion(item, isCorrect, elapsedMs).catch(() => {});
      }

      // 3. Reconciliação silenciosa em segundo plano com o servidor (Zero Trust)
      inFlightSubmit = true;
      api.submitCardAnswer({
        cardId: card.id,
        feedSource: state.feedSource,
        optionId,
        isCorrect,
        elapsedMs,
        clientEventId
      }).then(result => {
        if (!result.success) {
          if (["TRIAL_LIMIT_REACHED", "OUT_OF_LIVES", "PRO_REQUIRED"].includes(result.code)) {
            ctx.block(result.code, result);
            return;
          }
          if (result.code !== "DUPLICATE_SUBMISSION") {
            ctx.showStatus(result.error || ctx.network);
          }
          return;
        }

        if (profile) {
          for (const key of ["coins", "total_xp", "weekly_xp", "streak_count", "lives_count", "lifetime_questions_count", "trial_questions_limit"]) {
            if (result[key] !== undefined) profile[key] = result[key];
          }
          if (result.combo !== undefined) profile.current_combo = result.combo;
        }
        root.Papiragram?.state?.invalidate?.();

        item.result = result;
        item.trialCompleted = Boolean(result.trial_completed);
        if (result.combo >= 3) {
          ctx.showCombo("Combo " + number(result.combo) + "x");
        }

        state.batch.cards += 1;
        state.batch.xp += result.xp_awarded || 0;
        if (question) state.batch.questions += 1;
        if (isCorrect) state.batch.correct += 1;
        state.batch.maxCombo = Math.max(state.batch.maxCombo, result.combo || 0);

        if (state.current === item) item.syncUI?.();
        ctx.updateHUD();
      }).catch(error => {
        ctx.showStatus(error.status ? ctx.network : error.message);
      }).finally(() => {
        inFlightSubmit = false;
        item.submitting = false;
      });
    }

    async function next() {
      const item = state.current;
      if (!item || ctx.isBusy() || ctx.isAnimating()) return;
      ctx.setBusy(true);
      try {
        if (item.sandwichPromise) await item.sandwichPromise;
        if (!item.resolved && item.card?.id) state.skippedIds.add(item.card.id);
        if (item.trialCompleted && !state.pending.some(entry => entry.sandwich)) {
          return ctx.block("TRIAL_LIMIT_REACHED", {});
        }
        await advance({ reshuffle: false, animate: true });
      } finally { ctx.setBusy(false); }
    }

    return {
      renderStories,
      describeExploreFilter,
      renderExploreControls,
      openFilterModal,
      closeFilterModal,
      loadFeed,
      switchFeed,
      advance,
      complete,
      next
    };
  }

  const feedModule = Object.freeze({ createOfficialFeed });
  if (typeof module === "object" && module.exports) {
    module.exports = feedModule;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, { feed: feedModule });
  }
})(typeof window !== "undefined" ? window : globalThis);
