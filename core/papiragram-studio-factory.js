(function (root) {
  "use strict";

  const pg = root.Papiragram;
  const FORMATS = {
    questions: "Questões", carousels: "Carrosséis", flashcards: "Flashcards", pills: "Pílulas", polls: "Enquetes"
  };
  const STYLES = { papiragram: "Papiragram", cebraspe: "Cebraspe", fgv: "FGV", fcc: "FCC" };
  const REVIEWS = {
    pending: ["Pendente"], approved: ["Aprovado", "is-success"], edited_approved: ["Editado e aprovado", "is-success"],
    stale: ["Desatualizado (requer novo aceite)", "is-warning"], rejected: ["Reprovado", "is-warning"]
  };
  const REASONS = {
    enunciado_longo: "Enunciado longo", pegadinha_rasa: "Pegadinha rasa", distrator_obvio: "Distrator óbvio",
    tom_didatico_ia: "Tom didático de IA", ambiguidade_gabarito: "Gabarito ambíguo",
    desatualizado_lei: "Lei desatualizada", fora_padrao_banca: "Fora do padrão da banca",
    duplicidade_angulo: "Ângulo repetido", comentario_circular: "Comentário circular",
    explicacao_rasa_distrator: "Explicação rasa de distrator", macete_fraco: "Macete fraco",
    comentario_longo: "Comentário longo", outro: "Outro"
  };
  const PAGE = 20;
  let views;

  function init({ control, el, button, table, notice, toast, pill, number, client, types, copy,
    refreshCatalog, studioLink, saveScope, renderMobilePreview, nodeName }) {
    const mrp = control("mrp-host");
    const query = control("mrp-search");
    const sort = control("mrp-sort");
    const mrpQty = control("mrp-qty");
    const review = control("review-host");
    const batch = control("review-batch");
    const pendingOnlyBtn = control("review-pending-only");
    const autoAdvanceCheck = control("review-auto-advance");
    const publish = control("review-publish");
    const publishNote = control("review-publish-note");
    const feedLink = control("review-feed-link");
    const dialog = control("factory-dialog");
    const dialogError = control("factory-error");
    const submit = control("factory-submit");
    const cancel = control("factory-cancel");
    let mrpOffset = 0;
    let reviewOffset = 0;
    let reviewTotal = 0;
    let readyCount = 0;
    let activeIndex = 0;
    let pendingOnly = false;
    let lastReviewData = null;
    let lastScope = null;
    let reviewCards = [];
    let listItems = [];
    let reviewBusy = false;
    let inlineMode = null;
    let cancelInlineLive;
    let previewHost;
    let decisionHost;
    let mrpRequest;
    let reviewRequest;
    let dialogAction;
    const forms = () => pg.studioFactoryForm;
    const shouldAutoAdvance = () => Boolean(autoAdvanceCheck && "checked" in autoAdvanceCheck && autoAdvanceCheck.checked);

    function pagination(offset, total, forward, move, label = "Paginação") {
      const row = el("div", null, "pg-studio-pagination");
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", label);
      const previous = button("Anterior", () => move(offset - PAGE));
      const next = button("Próxima", () => move(offset + PAGE));
      previous.disabled = offset === 0;
      next.disabled = !forward;
      row.append(el("span", total), previous, next);
      return row;
    }

    function openDialog(title, message, fields, label, action) {
      if (dialog.open) return;
      control("factory-title").textContent = title;
      control("factory-copy").textContent = message;
      control("factory-fields").replaceChildren(...fields);
      dialogError.textContent = "";
      submit.textContent = label;
      dialogAction = action;
      dialog.showModal();
    }

    function field(label, input) {
      const wrapper = el("label", label, "pg-studio-field");
      wrapper.append(input);
      return wrapper;
    }

    function select(values, current) {
      const input = el("select", null, "pg-studio-select");
      input.append(...values.map(value => new Option(value, value)));
      input.value = current;
      return input;
    }

    function configureTarget(order) {
      const density = select(["P", "M", "G"], order.density_tier);
      const priority = select(["P1", "P2", "P3"], order.priority);
      const fields = [field("Densidade", density), field("Prioridade", priority)];
      const targets = Object.entries(FORMATS).map(([key, label]) => {
        const input = el("input", null, "pg-studio-input");
        input.type = "number";
        input.min = 0;
        input.max = 2147483647;
        input.step = 1;
        input.placeholder = "Padrão da densidade";
        input.value = order.target_overrides[key] ?? "";
        fields.push(field(label, input));
        return [key, input];
      });
      openDialog("Configurar meta", order.topic_name + ". Deixe as metas em branco para usar o padrão da densidade.", fields,
        "Salvar meta", async () => {
          await client.setMrpTarget({
            p_node_id: order.primary_node_id, p_density: density.value, p_priority: priority.value,
            p_targets: Object.fromEntries(targets.map(([key, input]) => [key, input.value === "" ? null : input.valueAsNumber]))
          });
          dialog.close();
          toast("Meta salva.");
          await loadMrp();
        });
    }

    function archiveBlock(order) {
      if (order.production_blocked) return "Planeje a substituição nos subassuntos.";
      if (!order.legacy_count) return "Não há legado ativo neste assunto.";
      if (order.approval_gap) {
        return order.approval_gap === 1 ? "Falta 1 card novo aprovado para cobrir a meta." :
          "Faltam " + number(order.approval_gap) + " cards novos aprovados para cobrir a meta.";
      }
      return "É preciso ter pelo menos um card novo aprovado para substituir o legado.";
    }

    async function previewArchive(order, trigger) {
      trigger.disabled = true;
      try {
        const preview = await client.previewLegacy(order.primary_node_id);
        const items = Object.entries(preview.formats).map(([format, count]) => (types[format] || format) + " · " + number(count));
        const scope = el("p", items.join("\n"), "pg-studio-archive-scope");
        const history = el("p", "O histórico de estudo, o Caderno de Erros e a proficiência dos alunos serão preservados.");
        const total = number(preview.total) + (preview.total === 1 ? " card legado" : " cards legados");
        openDialog("Arquivar legado do assunto", total + " de " + order.topic_name +
          (preview.total === 1 ? " sairá do feed." : " sairão do feed."),
          [scope, history], "Arquivar legado", async () => {
            try {
              const count = await client.archiveLegacy(order.primary_node_id, preview.token);
              dialog.close();
              toast(number(count) + (count === 1 ? " card arquivado." : " cards arquivados."));
              await Promise.all([loadMrp(), refreshCatalog()]);
            } catch (error) {
              if (error.code !== "40001") throw error;
              dialog.close();
              toast(error.message);
              await loadMrp();
            }
          });
      } catch (error) {
        toast(error.message);
        await loadMrp();
      } finally {
        trigger.disabled = false;
      }
    }

    function mrpDetails(order) {
      const detail = el("details", null, "pg-studio-mrp-details");
      detail.append(el("summary", "Detalhar questões", "pg-studio-link"));
      const grid = el("div", null, "pg-studio-mrp-details-grid");
      for (const [title, mix, gaps, labels] of [
        ["Lacunas por estilo", order.style_mix, order.style_gaps, STYLES],
        ["Lacunas por dificuldade", order.difficulty_mix, order.difficulty_gaps, {}]
      ]) {
        const col = el("div", null, "pg-studio-mrp-details-col");
        const list = el("ul");
        for (const key of Object.keys(mix).sort((a, b) => mix[b] - mix[a])) {
          list.append(el("li", (labels[key] || key) + " (" + number(mix[key]) + "%) · " + number(gaps[key])));
        }
        col.append(el("p", title), list);
        grid.append(col);
      }
      detail.append(grid);
      return detail;
    }

    function mrpList(orders) {
      const list = el("div", null, "pg-studio-mrp-list");
      for (const order of orders) {
        const row = el("div", null, "pg-studio-mrp-row");

        const main = el("div", null, "pg-studio-mrp-main");
        const titleRow = el("div", null, "pg-studio-mrp-title-row");
        titleRow.append(el("strong", order.topic_name), pill(order.density_tier + " · " + order.priority));
        if (order.production_blocked) titleRow.append(pill("Agrupador", "is-warning"));
        const subMeta = el("div", null, "pg-studio-mrp-subline");
        subMeta.append(el("span", order.discipline_name, "pg-studio-mrp-sub"));
        if (studioLink) {
          subMeta.append(
            studioLink("catalog", "Catálogo", { node: order.primary_node_id }),
            studioLink("curate", "Radar", { node: order.primary_node_id })
          );
        }
        main.append(titleRow, subMeta);

        const progressCol = el("div", null, "pg-studio-mrp-progress");
        if (order.production_blocked) {
          const topLine = el("div", null, "pg-studio-mrp-meter-top");
          topLine.append(
            el("strong", "0 faltam"),
            el("span", number(order.published.questions || 0) + " aprovados no acervo", "pg-studio-mrp-sub")
          );
          progressCol.append(topLine);
        } else {
          const target = order.targets.questions || 0;
          const published = order.replacement.questions || 0;
          const gapCount = order.gaps.questions ?? 0;
          const topLine = el("div", null, "pg-studio-mrp-meter-top");
          topLine.append(
            el("strong", number(gapCount) + (gapCount === 1 ? " falta" : " faltam")),
            el("span", number(published) + " / " + number(target) + " novas", "pg-studio-mrp-target")
          );
          const bar = el("progress");
          bar.max = target || 1;
          bar.value = target ? Math.min(published, target) : 1;
          bar.setAttribute("aria-label", "Questões novas de " + order.topic_name);
          const metaLine = el("div", null, "pg-studio-mrp-meter-foot");
          metaLine.append(el("span",
            "Rev: " + number(order.pending.questions || 0) + " · Acervo: " + number(order.published.questions || 0),
            "pg-studio-mrp-sub"));
          progressCol.append(topLine, bar, metaLine, mrpDetails(order));

          const extras = Object.entries(FORMATS).filter(([key]) =>
            key !== "questions" && ((order.targets[key] || 0) > 0 || (order.gaps[key] || 0) > 0 || (order.pending[key] || 0) > 0));
          if (extras.length) {
            const extraRow = el("div", null, "pg-studio-review-flags");
            for (const [key, label] of extras) {
              extraRow.append(pill(label + ": " + number(order.replacement[key] || 0) + "/" + number(order.targets[key] || 0)));
            }
            progressCol.append(extraRow);
          }
        }

        const side = el("div", null, "pg-studio-mrp-side");
        const stack = el("div", null, "pg-studio-actions pg-studio-mrp-actions");
        if (!order.production_blocked) {
          stack.append(button("Copiar comando local", async () => {
            try {
              const qty = mrpQty?.value;
              const cmd = "npm run factory:mrp -- --node " + order.primary_node_id + (qty ? " --quantity " + qty : "");
              await copy(cmd);
              toast("Comando copiado (" + (qty || "20") + " questões).");
            } catch (_) { toast("Não deu pra copiar o comando."); }
          }));
        }
        stack.append(button("Configurar meta", () => configureTarget(order)));
        const archive = button("Arquivar legado do assunto", () => previewArchive(order, archive));
        archive.disabled = order.production_blocked || !order.can_archive;
        stack.append(archive);
        side.append(stack);
        if (archive.disabled) side.append(el("small", archiveBlock(order), "pg-studio-mrp-sub"));
        if (order.returned_cards.length) {
          const returns = el("details", null, "pg-studio-health");
          returns.append(el("summary", "Devolvidos (" + number(order.returned_cards.length) + ")", "pg-studio-badge is-warning"));
          for (const item of order.returned_cards) {
            const entry = el("div", null, "pg-studio-mrp-return");
            const label = [item.block_slug, item.sub_angle].filter(Boolean).join(" · ") || "Card devolvido";
            entry.append(el("p", label), el("p", item.reason));
            const copyCard = button("Copiar ID", async () => {
              try {
                await copy(item.id);
                toast("ID copiado.");
              } catch (_) { toast("Não deu pra copiar o ID."); }
            }, "pg-studio-link");
            copyCard.title = "ID: " + item.id;
            entry.append(copyCard);
            returns.append(entry);
          }
          side.append(returns);
        }

        row.append(main, progressCol, side);
        list.append(row);
      }
      return list;
    }

    async function loadMrp(offset = mrpOffset) {
      saveScope?.("mrp", { node: query.value.trim() });
      mrpRequest?.abort();
      const request = mrpRequest = new AbortController();
      notice(mrp, "Buscando estoque editorial…");
      try {
        const orders = await client.listMrp({
          p_query: query.value.trim(), p_limit: PAGE + 1, p_offset: offset, p_sort: sort.value
        }, request.signal);
        if (request.signal.aborted) return;
        if (!orders.length && offset > 0) return loadMrp(Math.max(0, offset - PAGE));
        mrpOffset = offset;
        if (!orders.length) return notice(mrp, "Nenhum assunto encontrado.");
        const visible = orders.slice(0, PAGE);
        mrp.replaceChildren(mrpList(visible),
          pagination(offset, number(offset + 1) + " a " + number(offset + visible.length), orders.length > PAGE, loadMrp));
      } catch (error) {
        if (!request.signal.aborted) notice(mrp, "Não deu pra carregar o MRP. " + error.message, () => loadMrp(offset));
      }
    }

    function nextIndexAfterDecision(cards, current) {
      if (pendingOnly) return Math.min(current, Math.max(0, cards.length - 2));
      const ahead = cards.findIndex((card, i) => i > current && card.review_status === "pending");
      if (ahead >= 0) return ahead;
      const before = cards.findIndex((card, i) => i < current && card.review_status === "pending");
      if (before >= 0) return before;
      return Math.min(current + 1, Math.max(0, cards.length - 1));
    }

    async function reviewAction(action, message, fromDialog = false, changesStock = false, throwInline = false, autoAdvance = false) {
      if (reviewBusy) return;
      reviewBusy = true;
      publish.disabled = true;
      let shouldReload = true;
      let nextIndex = activeIndex;
      try {
        const result = await action();
        if (fromDialog) dialog.close();
        inlineMode = null;
        if (autoAdvance && shouldAutoAdvance()) nextIndex = nextIndexAfterDecision(reviewCards, activeIndex);
        toast(typeof message === "function" ? message(result) : message);
      } catch (error) {
        if ((fromDialog || throwInline) && error.code !== "40001") {
          shouldReload = false;
          throw error;
        }
        if (fromDialog) dialog.close();
        toast(error.message);
      } finally {
        reviewBusy = false;
        publish.disabled = !batch.value || !readyCount;
      }
      if (shouldReload) {
        await Promise.all([loadReview(reviewOffset, nextIndex, true, true), ...(changesStock ? [loadMrp(), refreshCatalog()] : [])]);
      }
    }

    function formatBatchOption(item) {
      const ref = forms().shortBatchRef(item.batch_id || item.block_slug);
      return [item.topic_name, ref].filter(Boolean).join(" · ") + " (" + number(item.pending) + ")";
    }

    function renderPreviewPane(card) {
      if (!previewHost) return;
      if (!card) return previewHost.replaceChildren();
      if (typeof renderMobilePreview === "function" && pg.cards?.createCardRenderer) {
        try {
          renderMobilePreview(previewHost, card, { el, nodeName, postAnswer: true });
          return;
        } catch (_) {}
      }
      previewHost.replaceChildren(forms().renderPreviewFallback(card, { el, pill, pg }));
    }

    function closeInlineForm(card) {
      cancelInlineLive?.();
      cancelInlineLive = null;
      inlineMode = null;
      renderPreviewPane(card);
      renderDecisionPane(card, activeIndex);
    }

    function openInlineReject(card) {
      cancelInlineLive?.();
      cancelInlineLive = null;
      inlineMode = "reject";
      const { form, focusFirst } = forms().buildInlineRejectForm(card, {
        el, button, field, reasonsMap: REASONS,
        onCancel: () => closeInlineForm(card),
        onSubmit: (target, category, noteText) => reviewAction(
          () => client.rejectFactoryCard(target, category, noteText),
          "Card reprovado e devolvido à Fábrica.", false, true, true, true
        )
      });
      decisionHost.replaceChildren(form);
      focusFirst();
    }

    function openInlineEdit(card) {
      cancelInlineLive?.();
      inlineMode = "edit";
      const { form, cancelLive, focusFirst } = forms().buildInlineEditForm(card, {
        el, button, field, select, number,
        onLivePatch: previewCard => renderPreviewPane(previewCard),
        onCancel: () => closeInlineForm(card),
        onSubmit: (target, patch, gold, noteText) => reviewAction(
          () => client.editAndApproveFactoryCard(target, patch, gold, noteText),
          "Versão aprovada.", false, false, true, true
        )
      });
      cancelInlineLive = cancelLive;
      decisionHost.replaceChildren(form);
      focusFirst?.();
    }

    function stepCard(direction) {
      const index = activeIndex + direction;
      if (reviewCards[index]) activateCard(index, true);
      else if (reviewOffset + index >= 0 && reviewOffset + index < reviewTotal) {
        loadReview(reviewOffset + direction * PAGE, direction < 0 ? PAGE - 1 : 0, true);
      }
    }

    function cardShortcuts(card) {
      const map = {
        "5": () => stepCard(1),
        "6": () => stepCard(-1),
        "7": () => togglePendingOnly(),
        "8": () => batch.focus?.(),
        "9": () => { if (!publish.disabled) publish.click?.(); }
      };
      if (!card || card.status !== "gerado_ia") return map;
      const accepted = ["approved", "edited_approved"].includes(card.review_status);
      const approveFn = () => reviewAction(() => client.approveFactoryCard(card), "Versão aprovada.", false, false, false, true);
      const editFn = () => openInlineEdit(card);
      const rejectFn = () => openInlineReject(card);
      map.a = map["1"] = approveFn;
      map.e = map["2"] = editFn;
      map.r = map["3"] = rejectFn;
      if (accepted) {
        const goldFn = () => reviewAction(() => client.setFactoryGoldExample(card, !card.is_gold_example),
          card.is_gold_example ? "Marcação removida." : "Versão marcada como padrão ouro.");
        map.g = map["4"] = goldFn;
      }
      return map;
    }

    function renderDecisionPane(card, index) {
      if (!decisionHost) return;
      if (!card) {
        decisionHost.replaceChildren();
        return;
      }
      const box = el("div", null, "pg-studio-review-decision");
      const pos = "#" + String(reviewOffset + index + 1).padStart(2, "0") + " de " + number(reviewTotal || reviewCards.length);
      const kindParts = [types[card.card_type] || card.card_type];
      if (card.style && STYLES[card.style]) kindParts.push(STYLES[card.style]);
      if (card.difficulty) kindParts.push("Nível " + card.difficulty);
      const head = el("div", null, "pg-studio-review-decision-head");
      const headMeta = el("div", null, "pg-studio-review-decision-title");
      headMeta.append(el("strong", pos), el("span", kindParts.join(" · "), "pg-studio-review-kicker"));
      head.append(headMeta);
      const hasNext = index + 1 < reviewCards.length || reviewOffset + reviewCards.length < reviewTotal;
      if (hasNext) {
        head.append(button("Próximo →", () => stepCard(1), "pg-btn pg-btn--text pg-studio-link"));
      }
      box.append(head);

      const shortcuts = cardShortcuts(card);
      const actions = el("div", null, "pg-studio-actions pg-studio-review-actions");
      if (card.status === "gerado_ia") {
        const accepted = ["approved", "edited_approved"].includes(card.review_status);
        const gold = button("Padrão ouro", shortcuts.g || (() => {}),
          card.is_gold_example ? "pg-btn pg-btn--primary pg-btn--brand" : "pg-btn pg-btn--secondary");
        gold.disabled = !accepted;
        gold.setAttribute("aria-pressed", String(card.is_gold_example));
        actions.append(
          button("Aprovar", shortcuts.a, "pg-btn pg-btn--primary pg-btn--brand"),
          button("Editar", shortcuts.e),
          button("Reprovar", shortcuts.r, "pg-btn pg-btn--secondary pg-studio-danger"),
          gold
        );
      } else {
        box.append(el("p", [REASONS[card.reason_category], card.reason_note].filter(Boolean).join(" · "), "pg-subpage-sub"));
      }
      box.append(actions);

      const metaList = el("dl", null, "pg-studio-review-meta-clean");
      const topicLabel = card.topic_name || (card.primary_node_id && nodeName?.(card.primary_node_id));
      const metaEntries = [
        topicLabel ? ["Assunto", topicLabel] : null,
        ["Conceito", card.concept_key || "Sem chave"],
        card.legal_refs?.length ? ["Referência legal", card.legal_refs.join(", ")] : null,
        ["Lote", forms().shortBatchRef(card.batch_id || card.block_slug) || card.block_slug]
      ].filter(Boolean);
      for (const [label, value] of metaEntries) {
        const row = el("div");
        row.append(el("dt", label), el("dd", value));
        metaList.append(row);
      }
      box.append(metaList);

      const techDetails = el("details", null, "pg-studio-review-meta-details");
      techDetails.append(el("summary", "Detalhes técnicos e Radar"));
      const metadata = el("div", null, "pg-studio-factory-meta");
      metadata.append(el("p", "Card " + card.id), el("p", "Dossiê " + card.dossier_id));
      const techActions = el("div", null, "pg-studio-actions");
      techActions.append(button("Copiar UUID", async () => {
        try {
          await copy(card.id);
          toast("UUID copiado.");
        } catch (_) { toast("Não deu pra copiar o UUID."); }
      }));
      if (studioLink) {
        techActions.append(
          studioLink("curate", "Ver card no Radar", { card: card.id }),
          studioLink("curate", "Ver lote no Radar", { lot: card.dossier_id })
        );
      }
      techDetails.append(metadata, techActions);
      box.append(techDetails);
      decisionHost.replaceChildren(box);
    }

    function renderListItem(card, index) {
      const item = el("button", null, "pg-studio-review-item");
      item.type = "button";
      const kindParts = [types[card.card_type] || card.card_type];
      if (card.style && STYLES[card.style]) kindParts.push(STYLES[card.style]);
      if (card.difficulty) kindParts.push("N" + card.difficulty);
      const itemHead = el("span", null, "pg-studio-review-item-head");
      const kicker = el("span", "#" + String(reviewOffset + index + 1).padStart(2, "0") + " · " + kindParts.join(" · "),
        "pg-studio-review-kicker");
      const flags = el("span", null, "pg-studio-review-flags");
      flags.append(pill(...REVIEWS[card.review_status]));
      if (card.is_gold_example) flags.append(pill("Padrão ouro"));
      flags.append(...card.qa_flags.map(flag => pill(flag, "is-warning")));
      itemHead.append(kicker, flags);
      const preview = el("span", forms().cardTitle(card), "pg-studio-review-item-title");
      item.append(itemHead, preview);
      item.addEventListener("click", () => activateCard(index, true));
      return item;
    }

    function activateCard(index, focus) {
      if (!reviewCards[index]) return;
      cancelInlineLive?.();
      cancelInlineLive = null;
      inlineMode = null;
      activeIndex = index;
      listItems.forEach((item, i) => {
        const active = i === index;
        item.setAttribute("aria-current", active ? "true" : "false");
        item.dataset.active = active ? "true" : "false";
        item.classList?.[active ? "add" : "remove"]("is-active");
      });
      const card = reviewCards[index];
      renderPreviewPane(card);
      renderDecisionPane(card, index);
      if (focus && !control("panel-review").hidden) {
        listItems[index]?.focus();
        listItems[index]?.scrollIntoView?.({ block: "nearest" });
      }
    }

    function updateReviewStats(data, scope) {
      const approved = scope ? data.ready_count
        : data.cards.filter(card => ["approved", "edited_approved"].includes(card.review_status)).length;
      const pending = scope ? data.pending_count
        : data.cards.filter(card => card.review_status === "pending").length;
      const rejected = data.cards.filter(card => card.review_status === "rejected").length;
      const gold = data.cards.filter(card => card.is_gold_example).length;
      const counts = { approved, pending, rejected, gold };
      const statsEl = control("review-stats");
      for (const node of statsEl?.querySelectorAll?.("[data-review-stat]") || []) {
        node.textContent = number(counts[node.dataset.reviewStat] ?? 0);
      }
    }

    function togglePendingOnly() {
      pendingOnly = !pendingOnly;
      if (pendingOnlyBtn) pendingOnlyBtn.setAttribute("aria-pressed", String(pendingOnly));
      if (lastReviewData) renderQueue(lastReviewData, lastScope, 0, true);
    }

    function renderQueue(data, scope, index, focus) {
      cancelInlineLive?.();
      cancelInlineLive = null;
      inlineMode = null;
      lastReviewData = data;
      lastScope = scope;
      reviewCards = pendingOnly ? data.cards.filter(card => card.review_status === "pending") : data.cards;
      reviewTotal = data.total;
      readyCount = scope ? data.ready_count : 0;
      const totalScope = readyCount + data.pending_count;
      const ready = number(readyCount) + (readyCount === 1 ? " aprovado" : " aprovados");
      const pending = number(data.pending_count) + (data.pending_count === 1 ? " pendente segue" : " pendentes seguem");
      const detail = ready + " (" + pending + " em rascunho)";
      publish.textContent = scope
        ? "Publicar aprovados (" + number(readyCount) + "/" + number(totalScope) + ")"
        : "Selecione um lote para publicar";
      publish.title = scope ? detail : "";
      if (publishNote) {
        publishNote.hidden = !scope;
        publishNote.textContent = scope ? detail : "";
      }
      publish.disabled = reviewBusy || !readyCount;
      updateReviewStats(data, scope);
      if (!reviewCards.length) {
        listItems = [];
        previewHost = decisionHost = null;
        if (pendingOnly && data.cards.length) {
          return notice(review, "Nenhum card pendente nesta página.", () => togglePendingOnly());
        }
        return notice(review, "A fila está vazia.");
      }

      const layout = el("div", null, "pg-studio-review-layout");
      const listCol = el("aside", null, "pg-studio-review-list-col");
      listCol.setAttribute("aria-label", "Cards do lote");
      const listEl = el("div", null, "pg-studio-review-list");
      listItems = reviewCards.map(renderListItem);
      listEl.append(...listItems);
      listCol.append(listEl);
      if (reviewTotal > PAGE) {
        listCol.append(pagination(reviewOffset,
          number(reviewOffset + 1) + " a " + number(reviewOffset + reviewCards.length) + " de " + number(reviewTotal),
          reviewOffset + reviewCards.length < reviewTotal, offset => loadReview(offset, 0, true)));
      }

      const previewCol = el("section", null, "pg-studio-review-preview-col");
      previewCol.setAttribute("aria-label", "Prévia do card no feed");
      previewHost = el("div", null, "pg-studio-review-preview-host");
      previewCol.append(previewHost);

      const decisionCol = el("section", null, "pg-studio-review-decision-col");
      decisionCol.setAttribute("aria-label", "Decisão editorial");
      decisionHost = el("div", null, "pg-studio-review-decision-host");
      decisionCol.append(decisionHost);

      layout.append(listCol, previewCol, decisionCol);
      review.replaceChildren(layout);
      activateCard(Math.min(index, reviewCards.length - 1), focus);
    }

    async function loadReview(offset = reviewOffset, index = activeIndex, focus = false, silent = false) {
      reviewRequest?.abort();
      const request = reviewRequest = new AbortController();
      const scope = batch.value || null;
      readyCount = 0;
      publish.disabled = true;
      if (!silent) {
        reviewCards = [];
        listItems = [];
        notice(review, "Carregando fila de revisão…");
      }
      try {
        const data = await client.reviewFactory({
          p_dossier_id: scope, p_limit: PAGE, p_offset: offset
        }, request.signal);
        if (request.signal.aborted) return;
        batch.replaceChildren(new Option("Todos os lotes", ""), ...data.batches.map(item =>
          new Option(formatBatchOption(item), item.id)));
        if (scope && !data.batches.some(item => item.id === scope)) {
          batch.value = "";
          return loadReview(0, 0, focus);
        }
        batch.value = scope || "";
        if (!data.cards.length && offset > 0) return loadReview(Math.max(0, offset - PAGE), 0, focus, silent);
        reviewOffset = offset;
        renderQueue(data, scope, index, focus);
      } catch (error) {
        if (!request.signal.aborted) notice(review, "Não deu pra carregar a fila. " + error.message,
          () => loadReview(offset, index, focus));
      }
    }

    function scrollPreview(delta) {
      const target = previewHost?.querySelector?.(".ig-post-body") ||
        previewHost?.querySelector?.(".pg-studio-review-fallback") || previewHost;
      if (!target) return false;
      if (typeof target.scrollBy === "function") target.scrollBy({ top: delta, behavior: "smooth" });
      else target.scrollTop = (target.scrollTop || 0) + delta;
      return true;
    }

    function reviewKey(event) {
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || dialog.open ||
          control("panel-review").hidden || reviewBusy) return;
      if (event.key === "Escape" && inlineMode && reviewCards[activeIndex]) {
        event.preventDefault();
        closeInlineForm(reviewCards[activeIndex]);
        listItems[activeIndex]?.focus();
        return;
      }
      if (inlineMode || event.target?.closest?.("input, textarea, select, [contenteditable]")) return;
      if ((event.key === "ArrowUp" || event.key === "ArrowDown") && reviewCards.length) {
        if (scrollPreview(event.key === "ArrowDown" ? 120 : -120)) {
          event.preventDefault();
        }
        return;
      }
      const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (direction && reviewCards.length) {
        event.preventDefault();
        return stepCard(direction);
      }
      const action = cardShortcuts(reviewCards[activeIndex])[event.key.toLowerCase()];
      if (action) {
        event.preventDefault();
        return action();
      }
    }

    control("mrp-form").addEventListener("submit", event => { event.preventDefault(); loadMrp(0); });
    sort.addEventListener("change", () => loadMrp(0));
    control("review-refresh").addEventListener("click", () => loadReview());
    pendingOnlyBtn?.addEventListener("click", togglePendingOnly);
    batch.addEventListener("change", () => {
      if (feedLink) feedLink.hidden = true;
      loadReview(0, 0);
    });
    publish.addEventListener("click", async () => {
      if (publish.disabled) return;
      const nodeForFeed = reviewCards[0]?.primary_node_id || lastReviewData?.cards?.[0]?.primary_node_id;
      let publishedCount = 0;
      await reviewAction(async () => {
        const res = await client.publishFactoryBatch(batch.value);
        publishedCount = res.published;
        return res;
      }, result =>
        number(result.published) + (result.published === 1 ? " card publicado. " : " cards publicados. ") +
        number(result.pending) + (result.pending === 1 ? " pendente em rascunho." : " pendentes em rascunho."), false, true);
      if (publishedCount > 0 && nodeForFeed && feedLink) {
        feedLink.href = "/reels.html?node=" + encodeURIComponent(nodeForFeed) + "&foco=1";
        feedLink.hidden = false;
      }
    });
    root.document?.addEventListener("keydown", reviewKey);
    cancel.addEventListener("click", () => dialog.close());
    dialog.addEventListener("cancel", event => { if (submit.disabled) event.preventDefault(); });
    control("factory-form").addEventListener("submit", async event => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = cancel.disabled = true;
      dialogError.textContent = "";
      try {
        await dialogAction();
      } catch (error) {
        dialogError.textContent = error.message;
      } finally {
        submit.disabled = cancel.disabled = false;
      }
    });
    views = { loadMrp, loadReview, filterMrp: node => { query.value = node; mrpOffset = 0; } };
  }

  pg.studioFactory = { init, filterMrp: node => views.filterMrp(node), loadMrp: () => views.loadMrp(), loadReview: () => views.loadReview() };
})(window);
