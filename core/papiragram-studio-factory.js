(function (root) {
  "use strict";

  const pg = root.Papiragram;
  const FORMATS = {
    questions: "Questões", carousels: "Carrosséis", flashcards: "Flashcards", pills: "Pílulas", polls: "Enquetes"
  };
  const STYLES = { papiragram: "Papiragram", cebraspe: "Cebraspe", fgv: "FGV", fcc: "FCC" };
  const PAGE = 20;
  let views;

  function init({ control, el, button, table, notice, toast, pill, confirm, number, client, types, copy,
    editReview, refreshCatalog, studioLink, saveScope }) {
    const mrp = control("mrp-host");
    const query = control("mrp-search");
    const sort = control("mrp-sort");
    const review = control("review-host");
    const batch = control("review-batch");
    const dialog = control("factory-dialog");
    const dialogError = control("factory-error");
    const submit = control("factory-submit");
    const cancel = control("factory-cancel");
    let mrpOffset = 0;
    let reviewOffset = 0;
    let remainingOffset = 0;
    let remainingOpen = false;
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
      if (order.density_tier === "G") return "Planeje a substituição nos subassuntos.";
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
        ["Lacunas por dificuldade (60/30/10)", order.difficulty_mix, order.difficulty_gaps, {}]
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
        if (order.density_tier !== "G") gap.append(mrpDetails(order));
        row.append(subject, density, gap);
        for (const [key, label] of Object.entries(FORMATS)) {
          const cell = el("td");
          if (order.density_tier === "G") {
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
        if (order.density_tier !== "G") {
          stack.append(button("Copiar comando local", async () => {
            try {
              await copy("npm run factory:mrp -- --node " + order.primary_node_id);
              toast("Comando copiado.");
            } catch (_) { toast("Não deu pra copiar o comando."); }
          }));
        }
        const archive = button("Arquivar legado do assunto", () => previewArchive(order, archive));
        archive.disabled = !order.can_archive;
        stack.append(archive);
        actions.append(stack);
        if (!order.can_archive) actions.append(el("small", archiveBlock(order)));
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

    function refreshReviewState() {
      return Promise.all([loadReview(), loadMrp(), refreshCatalog()]);
    }

    function returnDraft(card) {
      const reason = el("textarea", null, "pg-studio-textarea pg-studio-factory-reason");
      reason.required = true;
      reason.maxLength = 2000;
      openDialog("Devolver card", "O card sai da fila até o reenvio. Descreva o que precisa ser corrigido.",
        [field("Motivo da devolução", reason)], "Devolver card", async () => {
          const message = reason.value.trim();
          if (!message) {
            dialogError.textContent = "Informe o motivo da devolução.";
            reason.focus();
            return;
          }
          try {
            await client.returnFactoryCard(card, message);
            dialog.close();
            toast("Card devolvido. O motivo está disponível no MRP e no comando local.");
          } catch (error) {
            if (error.code !== "40001") throw error;
            dialog.close();
            toast(error.message);
          }
          await refreshReviewState();
        });
    }

    function renderDraft(card) {
      const payload = card.content_payload;
      const title = payload.enunciado || payload.title || payload.pergunta || payload.front || payload.texto;
      const detail = el("details", null, "pg-studio-review-card");
      const summary = el("summary");
      summary.append(el("strong", types[card.card_type] || card.card_type), " · " + title);
      if (card.qa_flags.length) {
        const flags = el("span", null, "pg-studio-review-flags");
        flags.append(...card.qa_flags.map(flag => pill(flag, "is-warning")));
        summary.append(flags);
      }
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
        payload.explanation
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
          ...[slide.left, slide.right].filter(Boolean).flatMap(side => [side.title, ...side.items]),
          slide.statement, slide.verdict, slide.reason, slide.micro_check?.question,
          slide.micro_check ? (slide.micro_check.correct_option === "C" ? "Certo. " : "Errado. ") +
            slide.micro_check.feedback_short : null
        ].filter(Boolean).join("\n"));
        content.append(block);
      }
      const actions = el("div", null, "pg-studio-actions");
      actions.append(button("Copiar UUID", async () => {
        try {
          await copy(card.id);
          toast("UUID copiado.");
        } catch (_) { toast("Não deu pra copiar o UUID."); }
      }), button("Editar", () => editReview(card, refreshReviewState)),
      button("Devolver card", () => returnDraft(card)));
      if (card.qa_flags.length) {
        actions.append(button("Aprovar card", () => confirm("Aprovar card",
          "Confirme a revisão dos alertas e do gabarito antes de publicar.",
          () => client.approveFactory({
            p_dossier_id: card.dossier_id, p_flagged_id: card.id, p_clean_token: card.review_token
          }), refreshReviewState)));
      }
      if (studioLink) actions.append(studioLink("curate", "Ver card no Radar", { card: card.id }),
        studioLink("curate", "Ver lote no Radar", { lot: card.dossier_id }));
      content.append(actions);
      detail.append(content);
      return detail;
    }

    function renderQueue(data, scope, offset, cleanOffset) {
      review.replaceChildren();
      const flagged = el("section", null, "pg-studio-review-section");
      flagged.append(el("h2", "Revisão obrigatória (" + number(data.flagged_count) + ")"));
      if (data.flagged.length) {
        flagged.append(...data.flagged.map(renderDraft), pagination(offset, number(offset + 1) + " a " +
          number(offset + data.flagged.length), offset + data.flagged.length < data.flagged_count,
          loadReview, "Páginas dos cards com alerta"));
      } else flagged.append(el("p", "Nenhum card com alerta neste recorte."));
      review.append(flagged);
      if (!scope) {
        review.append(el("p", data.batches.length ? "Selecione um lote para conferir a amostra dos cards sem alerta." :
          "A fila está vazia."));
        return;
      }
      const clean = el("section", null, "pg-studio-review-section");
      clean.append(el("h2", "Lote limpo (" + number(data.clean_count) + ")"));
      if (!data.clean_count) {
        clean.append(el("p", "Nenhum card sem alerta neste lote."));
      } else {
        const sampleMessage = data.sample.length === 1 ? "Confira o card da amostra antes de publicar o lote." :
          "Confira os " + number(data.sample.length) + " cards da amostra antes de publicar o lote.";
        clean.append(el("h3", "Amostra obrigatória (15%)"), el("p", sampleMessage),
          ...data.sample.map(renderDraft));
        const remainingCount = data.clean_count - data.sample.length;
        if (remainingCount) {
          const remaining = el("details", null, "pg-studio-review-card");
          remaining.open = remainingOpen;
          remaining.addEventListener("toggle", () => { remainingOpen = remaining.open; });
          remaining.append(el("summary", "Demais cards sem alerta (" + number(remainingCount) + ")"),
            ...data.remaining.map(renderDraft));
          if (remainingCount > PAGE) remaining.append(pagination(cleanOffset,
            number(cleanOffset + 1) + " a " + number(cleanOffset + data.remaining.length),
            cleanOffset + data.remaining.length < remainingCount, page => loadReview(offset, page),
            "Páginas dos demais cards sem alerta"));
          clean.append(remaining);
        }
        const approval = button("Aprovar lote limpo", async () => {
          approval.disabled = input.disabled = true;
          try {
            const changed = await client.approveFactory({ p_dossier_id: scope, p_flagged_id: null, p_clean_token: data.clean_token });
            toast(number(changed) + " cards aprovados.");
          } catch (error) {
            toast(error.message);
          } finally {
            await refreshReviewState();
          }
        }, "pg-pill-btn pg-studio-primary");
        approval.disabled = true;
        const label = el("label", null, "pg-studio-review-ack");
        const input = el("input");
        input.type = "checkbox";
        input.addEventListener("change", () => { approval.disabled = !input.checked; });
        label.append(input, "Conferi os cards da amostra");
        clean.append(label, approval);
      }
      review.append(clean);
    }

    async function loadReview(offset = reviewOffset, cleanOffset = remainingOffset) {
      reviewRequest?.abort();
      const request = reviewRequest = new AbortController();
      const scope = batch.value || null;
      notice(review, "Carregando fila de revisão…");
      try {
        const data = await client.reviewFactory({
          p_dossier_id: scope, p_limit: PAGE, p_offset: offset, p_clean_offset: cleanOffset
        }, request.signal);
        if (request.signal.aborted) return;
        batch.replaceChildren(new Option("Todos os lotes", ""), ...data.batches.map(item =>
          new Option(item.topic_name + " · " + item.block_slug + " (" + number(item.pending) + ")", item.id)));
        if (scope && !data.batches.some(item => item.id === scope)) {
          remainingOpen = false;
          return loadReview(0, 0);
        }
        batch.value = scope || "";
        if (!data.flagged.length && offset > 0) return loadReview(offset - PAGE, cleanOffset);
        if (!data.remaining.length && cleanOffset > 0) return loadReview(offset, cleanOffset - PAGE);
        reviewOffset = offset;
        remainingOffset = cleanOffset;
        renderQueue(data, scope, offset, cleanOffset);
      } catch (error) {
        if (!request.signal.aborted) notice(review, "Não deu pra carregar a fila. " + error.message,
          () => loadReview(offset, cleanOffset));
      }
    }

    control("mrp-form").addEventListener("submit", event => { event.preventDefault(); loadMrp(0); });
    sort.addEventListener("change", () => loadMrp(0));
    control("review-refresh").addEventListener("click", () => loadReview());
    batch.addEventListener("change", () => { remainingOpen = false; loadReview(0, 0); });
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
