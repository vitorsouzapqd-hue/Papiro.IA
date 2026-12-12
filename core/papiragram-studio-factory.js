(function (root) {
  "use strict";

  const pg = root.Papiragram;
  const FORMATS = {
    questions: "Questões", carousels: "Carrosséis", flashcards: "Flashcards", pills: "Pílulas", polls: "Enquetes"
  };
  const PAGE = 20;
  let views;

  function init({ control, el, button, table, notice, toast, pill, confirm, number, client, types, copy }) {
    const mrp = control("mrp-host");
    const query = control("mrp-search");
    const review = control("review-host");
    const batch = control("review-batch");
    let mrpOffset = 0;
    let reviewOffset = 0;
    let mrpRequest;
    let reviewRequest;

    function pagination(offset, total, forward, move) {
      const row = el("div", null, "pg-studio-pagination");
      const previous = button("Anterior", () => move(offset - PAGE));
      const next = button("Próxima", () => move(offset + PAGE));
      previous.disabled = offset === 0;
      next.disabled = !forward;
      row.append(el("span", total), previous, next);
      return row;
    }

    function mrpTable(orders) {
      const body = el("tbody");
      for (const order of orders) {
        const row = body.insertRow();
        const subject = el("th");
        subject.scope = "row";
        subject.append(el("strong", order.topic_name), el("small", order.discipline_name));
        const density = el("td", order.density_tier === "G" ? "G" : order.density_tier + " · " + order.priority);
        row.append(subject, density);
        for (const [key, label] of Object.entries(FORMATS)) {
          const cell = el("td");
          if (order.density_tier === "G") {
            cell.textContent = number(order.published[key]) + " no feed";
          } else {
            const target = order.targets[key];
            const published = order.replacement[key];
            const bar = el("progress");
            bar.max = target || 1;
            bar.value = target ? Math.min(published, target) : 1;
            bar.setAttribute("aria-label", label + " novos de " + order.topic_name);
            cell.append(el("strong", number(published) + " / " + number(target)), bar,
              el("small", number(order.pending[key]) + " em revisão · " + number(order.published[key]) + " no feed"));
          }
          row.append(cell);
        }
        const actions = el("td");
        if (order.density_tier === "G") {
          actions.append(el("p", "Planeje nos subassuntos."));
        } else {
          const stack = el("div", null, "pg-studio-actions");
          stack.append(button("Copiar comando local", async () => {
            try {
              await copy("npm run factory:mrp -- --node " + order.primary_node_id);
              toast("Comando copiado.");
            } catch (_) { toast("Não deu pra copiar o comando."); }
          }));
          const archive = button("Arquivar legado do assunto", () => confirm(
            "Arquivar legado do assunto",
            "Os cards antigos de " + order.topic_name + " saem do feed. As respostas, o Caderno de Erros e a proficiência são preservados.",
            async () => {
              const count = await client.archiveLegacy(order.primary_node_id);
              await loadMrp();
              return count;
            }));
          archive.disabled = !order.can_archive;
          stack.append(archive);
          actions.append(stack);
        }
        row.append(actions);
      }
      return table(["Assunto", "Densidade", ...Object.values(FORMATS), "Ações"], body, "Cards novos aprovados por meta");
    }

    async function loadMrp(offset = mrpOffset) {
      mrpRequest?.abort();
      const request = mrpRequest = new AbortController();
      notice(mrp, "Buscando estoque editorial…");
      try {
        const orders = await client.listMrp({ p_query: query.value.trim(), p_limit: PAGE + 1, p_offset: offset }, request.signal);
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
      const text = el("div");
      pg.appendRichText(text, [
        title,
        ...(payload.alternativas || payload.opcoes || []).map(choice =>
          "• " + choice.texto + (choice.id === payload.gabarito ? " **(gabarito)**" : "")),
        payload.comentario || payload.back || payload.explicacao,
        payload.explanation,
        ...((card.legal_refs || []).length ? ["Base legal: " + card.legal_refs.join(", ")] : [])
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
      if (card.qa_flags.length) {
        content.append(button("Aprovar card", () => confirm("Aprovar card",
          "Confirme a revisão dos alertas e do gabarito antes de publicar.",
          async () => {
            const changed = await client.approveFactory({
              p_dossier_id: card.dossier_id, p_flagged_id: card.id, p_clean_token: card.review_token
            });
            await loadReview();
            return changed;
          })));
      }
      detail.append(content);
      return detail;
    }

    function renderQueue(data, scope, offset) {
      review.replaceChildren();
      const flagged = el("section", null, "pg-studio-review-section");
      flagged.append(el("h2", "Revisão obrigatória (" + number(data.flagged_count) + ")"));
      if (data.flagged.length) {
        flagged.append(...data.flagged.map(renderDraft), pagination(offset, number(offset + 1) + " a " +
          number(offset + data.flagged.length), offset + data.flagged.length < data.flagged_count, loadReview));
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
        clean.append(el("p", sampleMessage),
          ...data.sample.map(renderDraft));
        const approval = button("Aprovar lote limpo", async () => {
          approval.disabled = input.disabled = true;
          try {
            const changed = await client.approveFactory({ p_dossier_id: scope, p_flagged_id: null, p_clean_token: data.clean_token });
            toast(number(changed) + " cards aprovados.");
          } catch (error) {
            toast(error.message);
          } finally {
            await loadReview();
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

    async function loadReview(offset = reviewOffset) {
      reviewRequest?.abort();
      const request = reviewRequest = new AbortController();
      const scope = batch.value || null;
      notice(review, "Carregando fila de revisão…");
      try {
        const data = await client.reviewFactory({ p_dossier_id: scope, p_limit: PAGE, p_offset: offset }, request.signal);
        if (request.signal.aborted) return;
        batch.replaceChildren(new Option("Todos os lotes", ""), ...data.batches.map(item =>
          new Option(item.topic_name + " · " + item.block_slug + " (" + number(item.pending) + ")", item.id)));
        if (scope && !data.batches.some(item => item.id === scope)) return loadReview(0);
        batch.value = scope || "";
        if (!data.flagged.length && offset > 0) return loadReview(offset - PAGE);
        reviewOffset = offset;
        renderQueue(data, scope, offset);
      } catch (error) {
        if (!request.signal.aborted) notice(review, "Não deu pra carregar a fila. " + error.message, () => loadReview(offset));
      }
    }

    control("mrp-form").addEventListener("submit", event => { event.preventDefault(); loadMrp(0); });
    control("review-refresh").addEventListener("click", () => loadReview());
    batch.addEventListener("change", () => loadReview(0));
    views = { loadMrp, loadReview };
  }

  pg.studioFactory = { init, loadMrp: () => views.loadMrp(), loadReview: () => views.loadReview() };
})(window);
