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
    refreshCatalog, studioLink, saveScope }) {
    const mrp = control("mrp-host");
    const query = control("mrp-search");
    const sort = control("mrp-sort");
    const review = control("review-host");
    const batch = control("review-batch");
    const publish = control("review-publish");
    const dialog = control("factory-dialog");
    const dialogError = control("factory-error");
    const submit = control("factory-submit");
    const cancel = control("factory-cancel");
    let mrpOffset = 0;
    let reviewOffset = 0;
    let reviewTotal = 0;
    let readyCount = 0;
    let activeIndex = 0;
    let reviewRows = [];
    let reviewBusy = false;
    let mrpRequest;
    let reviewRequest;
    let dialogAction;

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
      const detail = el("details");
      detail.append(el("summary", "Detalhar questões"));
      for (const [title, mix, gaps, labels] of [
        ["Lacunas por estilo", order.style_mix, order.style_gaps, STYLES],
        ["Lacunas por dificuldade", order.difficulty_mix, order.difficulty_gaps, {}]
      ]) {
        const list = el("ul");
        for (const key of Object.keys(mix).sort((a, b) => mix[b] - mix[a])) {
          list.append(el("li", (labels[key] || key) + " (" + number(mix[key]) + "%) · " + number(gaps[key])));
        }
        detail.append(el("p", title), list);
      }
      return detail;
    }

    function mrpTable(orders) {
      const body = el("tbody");
      for (const order of orders) {
        const row = body.insertRow();
        const subject = el("th");
        subject.scope = "row";
        subject.append(el("strong", order.topic_name), el("small", order.discipline_name));
        if (studioLink) {
          const links = el("div", null, "pg-studio-actions pg-studio-row-links");
          links.append(studioLink("catalog", "Catálogo", { node: order.primary_node_id }),
            studioLink("curate", "Radar", { node: order.primary_node_id }));
          subject.append(links);
        }
        const density = el("td", order.density_tier + " · " + order.priority);
        const gap = el("td");
        gap.append(el("strong", number(order.gap_total)));
        if (!order.production_blocked) gap.append(mrpDetails(order));
        row.append(subject, density, gap);
        for (const [key, label] of Object.entries(FORMATS)) {
          const cell = el("td");
          if (order.production_blocked) {
            cell.append(el("strong", "0 faltam"), el("small", number(order.published[key]) + " aprovados no acervo"));
          } else {
            const target = order.targets[key];
            const published = order.replacement[key];
            const bar = el("progress");
            bar.max = target || 1;
            bar.value = target ? Math.min(published, target) : 1;
            bar.setAttribute("aria-label", label + " novos de " + order.topic_name);
            cell.append(el("strong", number(order.gaps[key]) + (order.gaps[key] === 1 ? " falta" : " faltam")),
              el("small", number(published) + " / " + number(target) + " novos aprovados"), bar,
              el("small", number(order.pending[key]) + " em revisão · " + number(order.published[key]) + " aprovados no acervo"));
          }
          row.append(cell);
        }
        const actions = el("td");
        const stack = el("div", null, "pg-studio-actions");
        stack.append(button("Configurar meta", () => configureTarget(order)));
        if (!order.production_blocked) {
          stack.append(button("Copiar comando local", async () => {
            try {
              await copy("npm run factory:mrp -- --node " + order.primary_node_id);
              toast("Comando copiado.");
            } catch (_) { toast("Não deu pra copiar o comando."); }
          }));
        }
        const archive = button("Arquivar legado do assunto", () => previewArchive(order, archive));
        archive.disabled = order.production_blocked || !order.can_archive;
        stack.append(archive);
        actions.append(stack);
        if (archive.disabled) actions.append(el("small", archiveBlock(order)));
        if (order.returned_cards.length) {
          const returns = el("details");
          returns.append(el("summary", "Cards devolvidos (" + number(order.returned_cards.length) + ")"));
          for (const item of order.returned_cards) {
            returns.append(el("p", item.block_slug + " · " + (item.sub_angle || item.id)),
              el("small", item.id, "pg-studio-factory-meta"), el("p", item.reason));
          }
          actions.append(returns);
        }
        row.append(actions);
      }
      return table(["Assunto", "Densidade e prioridade", "Lacuna líquida", ...Object.values(FORMATS), "Ações"], body,
        "Cards que faltam após descontar novos aprovados e pendentes");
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
        mrp.replaceChildren(mrpTable(visible),
          pagination(offset, number(offset + 1) + " a " + number(offset + visible.length), orders.length > PAGE, loadMrp));
      } catch (error) {
        if (!request.signal.aborted) notice(mrp, "Não deu pra carregar o MRP. " + error.message, () => loadMrp(offset));
      }
    }

    async function reviewAction(action, message, fromDialog = false, changesStock = false) {
      if (reviewBusy) return;
      reviewBusy = true;
      publish.disabled = true;
      try {
        const result = await action();
        if (fromDialog) dialog.close();
        toast(typeof message === "function" ? message(result) : message);
      } catch (error) {
        if (fromDialog && error.code !== "40001") throw error;
        if (fromDialog) dialog.close();
        toast(error.message);
      } finally {
        reviewBusy = false;
        publish.disabled = !batch.value || !readyCount;
      }
      await Promise.all([loadReview(reviewOffset, activeIndex, true), ...(changesStock ? [loadMrp(), refreshCatalog()] : [])]);
    }

    function rejectDraft(card) {
      const reasons = el("div", null, "mh-chips pg-studio-review-form-wide");
      reasons.setAttribute("role", "group");
      reasons.setAttribute("aria-label", "Motivo da devolução");
      let category;
      const chips = Object.entries(REASONS).map(([key, label]) => {
        const chip = button(label, () => {
          category = key;
          chips.forEach(choice => choice.setAttribute("aria-pressed", String(choice === chip)));
          dialogError.textContent = "";
        }, "mh-chip");
        chip.setAttribute("aria-pressed", "false");
        return chip;
      });
      reasons.append(...chips);
      const note = el("textarea", null, "pg-studio-textarea pg-studio-factory-reason");
      note.maxLength = 2000;
      openDialog("Reprovar e devolver", "Escolha um motivo para orientar a correção do card.",
        [reasons, field("Observação opcional", note)], "Reprovar e devolver", async () => {
          if (!category) {
            dialogError.textContent = "Escolha um motivo para reprovar.";
            chips[0].focus();
            return;
          }
          await reviewAction(() => client.rejectFactoryCard(card, category, note.value.trim()),
            "Card reprovado e devolvido à Fábrica.", true, true);
        });
    }

    function editDraft(card) {
      const form = pg.studioFactoryForm.createEditForm(card, { el, field, select, number });
      openDialog("Editar e aprovar", "As mudanças serão aceitas como uma nova versão do card.", form.fields,
        "Salvar e aprovar", () => {
          const { patch, gold, note } = form.read();
          return reviewAction(() => client.editAndApproveFactoryCard(card, patch, gold, note), "Versão aprovada.", true);
        });
    }

    function renderDraft(card) {
      const payload = card.content_payload;
      const title = payload.enunciado || payload.title || payload.pergunta || payload.front || payload.texto ||
        payload.titulo || card.concept_key || "Card sem título";
      const detail = el("details", null, "pg-studio-review-card");
      const summary = el("summary");
      summary.append(el("strong", types[card.card_type] || card.card_type), " · " + title);
      const flags = el("span", null, "pg-studio-review-flags");
      flags.append(pill(...REVIEWS[card.review_status]));
      if (card.is_gold_example) flags.append(pill("Padrão ouro"));
      flags.append(...card.qa_flags.map(flag => pill(flag, "is-warning")));
      summary.append(flags);
      detail.append(summary);
      const content = el("div", null, "pg-studio-review-content");
      const metadata = el("div", null, "pg-studio-factory-meta");
      metadata.append(el("p", "Card " + card.id), el("p", "Lote " + card.block_slug + " · " + card.dossier_id),
        el("p", "Conceito · " + (card.concept_key || "Sem chave")),
        el("p", "Referência legal · " + (card.legal_refs?.join(", ") || "Sem referência")));
      content.append(metadata);
      const text = el("div");
      pg.appendRichText(text, [
        title,
        ...(payload.alternativas || payload.opcoes || []).map(choice =>
          "• " + choice.texto + (choice.id === payload.gabarito ? " **(gabarito)**" : "")),
        payload.comentario || payload.back || payload.explicacao,
        payload.explanation || payload.legenda
      ].filter(Boolean).join("\n\n"));
      content.append(text);
      if (card.card_type === "question") {
        const basis = pg.normativeBasisBlock(payload.normative_basis, { expanded: true });
        if (basis) content.append(basis);
        if (payload.ponto_chave) {
          const tip = el("p", null, "ig-comment__tip");
          const wording = /^macete\s*:/i.test(payload.ponto_chave.trim()) ? payload.ponto_chave : "Macete: " + payload.ponto_chave;
          pg.appendInlineBold(tip, wording);
          content.append(tip);
        }
      }
      for (const [index, slide] of (payload.slides || []).entries()) {
        const block = el("section", null, "pg-studio-review-slide");
        block.append(el("h4", number(index + 1) + ". " + slide.heading));
        pg.appendRichText(block, [
          slide.body, slide.highlight, ...(slide.bullets || []), slide.callout?.text,
          ...[slide.left, slide.right].filter(Boolean).flatMap(side => [side.title, ...(side.items || [])]),
          slide.statement, slide.verdict, slide.reason, slide.micro_check?.question,
          slide.micro_check ? (slide.micro_check.correct_option === "C" ? "Certo. " : "Errado. ") +
            slide.micro_check.feedback_short : null
        ].filter(Boolean).join("\n"));
        content.append(block);
      }
      const actions = el("div", null, "pg-studio-actions");
      const shortcuts = {};
      if (card.status === "gerado_ia") {
        const accepted = ["approved", "edited_approved"].includes(card.review_status);
        shortcuts.a = () => reviewAction(() => client.approveFactoryCard(card), "Versão aprovada.");
        shortcuts.e = () => editDraft(card);
        shortcuts.r = () => rejectDraft(card);
        if (accepted) shortcuts.g = () => reviewAction(() => client.setFactoryGoldExample(card, !card.is_gold_example),
          card.is_gold_example ? "Marcação removida." : "Versão marcada como padrão ouro.");
        const gold = button("Padrão ouro", shortcuts.g || (() => {}),
          card.is_gold_example ? "pg-pill-btn pg-studio-primary" : "pg-pill-btn");
        gold.disabled = !accepted;
        gold.setAttribute("aria-pressed", String(card.is_gold_example));
        actions.append(button("Aprovar", shortcuts.a), button("Editar", shortcuts.e), button("Reprovar", shortcuts.r), gold);
      } else {
        content.append(el("p", [REASONS[card.reason_category], card.reason_note].filter(Boolean).join(" · ")));
      }
      actions.append(button("Copiar UUID", async () => {
        try {
          await copy(card.id);
          toast("UUID copiado.");
        } catch (_) { toast("Não deu pra copiar o UUID."); }
      }));
      if (studioLink) actions.append(studioLink("curate", "Ver card no Radar", { card: card.id }),
        studioLink("curate", "Ver lote no Radar", { lot: card.dossier_id }));
      content.append(actions);
      detail.append(content);
      return { detail, summary, shortcuts };
    }

    function activateCard(index, focus) {
      activeIndex = index;
      reviewRows.forEach((row, i) => { row.detail.open = i === index; });
      if (focus && !control("panel-review").hidden) reviewRows[index]?.summary.focus();
    }

    function renderQueue(data, scope, index, focus) {
      reviewRows = data.cards.map(renderDraft);
      reviewTotal = data.total;
      readyCount = scope ? data.ready_count : 0;
      const ready = number(readyCount) + (readyCount === 1 ? " aprovado" : " aprovados");
      const pending = number(data.pending_count) + (data.pending_count === 1 ? " pendente segue" : " pendentes seguem");
      publish.textContent = scope ? "Publicar " + ready + " (" + pending + " em rascunho)" : "Selecione um lote para publicar";
      publish.disabled = reviewBusy || !readyCount;
      if (!reviewRows.length) return notice(review, "A fila está vazia.");
      reviewRows.forEach((row, i) => row.summary.addEventListener("click", event => {
        event.preventDefault();
        activateCard(i, true);
      }));
      review.replaceChildren(...reviewRows.map(row => row.detail));
      if (reviewTotal > PAGE) review.append(pagination(reviewOffset,
        number(reviewOffset + 1) + " a " + number(reviewOffset + reviewRows.length) + " de " + number(reviewTotal),
        reviewOffset + reviewRows.length < reviewTotal, offset => loadReview(offset, 0, true)));
      activateCard(Math.min(index, reviewRows.length - 1), focus);
    }

    async function loadReview(offset = reviewOffset, index = activeIndex, focus = false) {
      reviewRequest?.abort();
      const request = reviewRequest = new AbortController();
      const scope = batch.value || null;
      readyCount = 0;
      publish.disabled = true;
      reviewRows = [];
      notice(review, "Carregando fila de revisão…");
      try {
        const data = await client.reviewFactory({
          p_dossier_id: scope, p_limit: PAGE, p_offset: offset
        }, request.signal);
        if (request.signal.aborted) return;
        batch.replaceChildren(new Option("Todos os lotes", ""), ...data.batches.map(item =>
          new Option(item.topic_name + " · " + (item.batch_id || item.block_slug) + " (" + number(item.pending) + ")", item.id)));
        if (scope && !data.batches.some(item => item.id === scope)) {
          batch.value = "";
          return loadReview(0, 0, focus);
        }
        batch.value = scope || "";
        if (!data.cards.length && offset > 0) return loadReview(Math.max(0, offset - PAGE), 0, focus);
        reviewOffset = offset;
        renderQueue(data, scope, index, focus);
      } catch (error) {
        if (!request.signal.aborted) notice(review, "Não deu pra carregar a fila. " + error.message,
          () => loadReview(offset, index, focus));
      }
    }

    function reviewKey(event) {
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || dialog.open ||
          control("panel-review").hidden || reviewBusy || !reviewRows.length ||
          event.target?.closest?.("input, textarea, select, [contenteditable]")) return;
      const direction = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
      if (direction) {
        event.preventDefault();
        const index = activeIndex + direction;
        if (reviewRows[index]) activateCard(index, true);
        else if (reviewOffset + index >= 0 && reviewOffset + index < reviewTotal) {
          loadReview(reviewOffset + direction * PAGE, direction < 0 ? PAGE - 1 : 0, true);
        }
        return;
      }
      const action = reviewRows[activeIndex]?.shortcuts[event.key.toLowerCase()];
      if (action) {
        event.preventDefault();
        return action();
      }
    }

    control("mrp-form").addEventListener("submit", event => { event.preventDefault(); loadMrp(0); });
    sort.addEventListener("change", () => loadMrp(0));
    control("review-refresh").addEventListener("click", () => loadReview());
    batch.addEventListener("change", () => loadReview(0, 0));
    publish.addEventListener("click", () => {
      if (publish.disabled) return;
      return reviewAction(() => client.publishFactoryBatch(batch.value), result =>
        number(result.published) + (result.published === 1 ? " card publicado. " : " cards publicados. ") +
        number(result.pending) + (result.pending === 1 ? " pendente em rascunho." : " pendentes em rascunho."), false, true);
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
