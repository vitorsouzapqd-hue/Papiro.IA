(function (root) {
  "use strict";

  const pg = root.Papiragram;
  const { element: el, ICONS, applyDisciplineAvatar, disciplineInitials } = pg.uiKit;

  function createRenderer({ catalog, control, button, copy, toast, pill, confirm, approveTopic,
    table, notice, rerender, number, catalogGroups, hasCatalogGoal, draftApprovalCopy, openGroups, TYPES, SHORT_TYPES, TIERS }) {
    function countCells(tr, counts, drafts, missing, hasGoal) {
      tr.append(el("td", number(counts.total)));
      for (const kind of Object.keys(TYPES)) tr.append(el("td", number(counts.types[kind])));
      const bands = el("td");
      if (Object.keys(counts.tiers).length) {
        const detail = el("details", null, "pg-studio-health");
        detail.append(el("summary", "Ver faixas", "pg-studio-link"));
        const items = el("ul");
        for (const [key, name] of Object.entries(TIERS)) {
          if (counts.tiers[key]) items.append(el("li", name + " · " + number(counts.tiers[key])));
        }
        detail.append(items);
        bands.append(detail);
      } else bands.textContent = "—";
      tr.append(bands);
      tr.append(el("td", counts.levels.map(number).join(" / ")), el("td", number(drafts)));
      const cell = el("td");
      if (!hasGoal) cell.textContent = "—";
      else cell.append(missing ? el("span", "−" + number(missing), "pg-studio-deficit") : pill("Meta batida", "is-success"));
      tr.append(cell);
    }

    function sortButton(label, field, selected) {
      const btn = button(label, () => {
        control("sort").value = field;
        rerender("[data-sort=" + field + "]");
      }, "pg-studio-link");
      btn.dataset.sort = field;
      btn.setAttribute("aria-pressed", String(selected === field));
      return btn;
    }

    function renderCatalog(snapshot, current, focus) {
      const groups = catalogGroups(snapshot.topics, current);
      const bodies = [];
      for (const group of groups) {
        const d = group.topic;
        const section = el("tbody");
        const tr = el("tr", null, "pg-studio-discipline");
        const cell = el("th");
        cell.scope = "rowgroup";
        const open = openGroups.has(d.discipline_id);
        const label = group.rows.length ? button(null, () => {
          if (open) openGroups.delete(d.discipline_id);
          else openGroups.add(d.discipline_id);
          rerender('[data-discipline="' + d.discipline_id + '"]');
        }, "pg-studio-group") : el("span", null, "pg-studio-group");
        const avatar = el("span", disciplineInitials(d.discipline_name), "pg-studio-avatar");
        const avatarUrl = root.mhPapiragramUi.httpsUrl(d.discipline_avatar) ||
          (/^\/?assets\/avatars\/[\w-]+\.(webp|png)$/.test(d.discipline_avatar || "") ? d.discipline_avatar : null);
        applyDisciplineAvatar(avatar, d.discipline_name, d.discipline_slug, avatarUrl);
        if (group.rows.length) {
          label.dataset.discipline = d.discipline_id;
          label.setAttribute("aria-expanded", String(open));
        }
        label.append(avatar, el("span", d.discipline_name), ...(group.rows.length ? [ICONS.chevronDown()] : []));
        if (d.discipline_is_active === false) label.append(pill("Inativa", "is-warning"));
        cell.append(label);
        tr.append(cell);
        countCells(tr, group.counts, group.drafts, group.missing, group.rows.some(row => hasCatalogGoal(row.topic)));
        tr.append(el("td", number(group.rows.length) + " assuntos"), el("td"));
        section.append(tr);
        if (open) for (const row of group.rows) {
          const t = row.topic;
          const line = el("tr");
          const title = el("th", t.topic_name, "pg-studio-topic");
          title.scope = "row";
          if (t.is_active === false) title.append(pill("Inativo", "is-warning"));
          const cid = button(null, async () => {
            try { await copy(t.node_id); toast("ID do assunto copiado."); }
            catch (_) { toast("Não deu pra copiar. Você pode selecionar o ID do assunto."); }
          }, "pg-studio-id");
          cid.append(el("code", t.node_id), ICONS.clipboard());
          cid.title = "Copiar node_id";
          cid.setAttribute("aria-label", "Copiar node_id " + t.node_id);
          title.append(cid);
          line.append(title);
          countCells(line, row.counts, t.draft_count, row.missing, hasCatalogGoal(t));
          const health = el("td");
          if (row.alerts.length) {
            const warning = el("details", null, "pg-studio-health");
            warning.append(el("summary", "Revisar mix", "pg-studio-badge is-warning"));
            const items = el("ul");
            for (const alert of row.alerts) items.append(el("li", alert));
            warning.title = row.alerts.join(" / ");
            warning.append(items);
            health.append(warning);
          } else health.textContent = "OK";
          const action = el("td");
          const eligible = t.standalone_draft_count;
          if (eligible > 0) action.append(button("Aprovar rascunhos avulsos", () => {
            confirm("Aprovar rascunhos avulsos", draftApprovalCopy(eligible, t.factory_draft_count,
              "de " + t.topic_name + ", em todos os formatos"), () => approveTopic(t.node_id, eligible));
          }));
          else if (t.factory_draft_count > 0) action.textContent = "Rascunhos da Fábrica v2 na Fila de revisão.";
          line.append(health, action);
          section.append(line);
        }
        bodies.push(section);
      }
      if (!bodies.length) return notice(catalog, "Nenhum assunto nesses filtros. Ajuste a busca ou a meta.");
      catalog.replaceChildren(table([
        sortButton("Disciplina / Assunto", "catalog", current.sort), sortButton("Total", "total", current.sort),
        ...SHORT_TYPES.map((label, i) => {
          const abbr = el("abbr", label);
          abbr.title = Object.values(TYPES)[i];
          return abbr;
        }),
        "Faixas", "N1 / N2 / N3", sortButton("Rascunhos", "drafts", current.sort),
        sortButton("Déficit", "deficit", current.sort), "Saúde do mix", "Ações"
      ], bodies, "Catálogo por disciplina e assunto"));
      if (focus) catalog.querySelector(focus)?.focus({ preventScroll: true });
    }

    return renderCatalog;
  }

  pg.studioCatalog = { createRenderer };
})(window);
