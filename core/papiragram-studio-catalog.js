(function (root) {
  "use strict";

  const hasCatalogGoal = topic => topic.is_leaf && topic.is_active !== false && topic.discipline_is_active !== false;
  const fold = value => String(value ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const format = new Intl.NumberFormat("pt-BR");
  const number = value => format.format(value ?? 0);
  const csvCell = value => {
    const text = String(value ?? "");
    const safe = typeof value === "string" && /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
    return /[",\r\n]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
  };

  function deficit(total, goal) {
    return Math.max(0, goal - total);
  }

  function summarize(mix) {
    const result = { total: 0, types: {}, tiers: {}, levels: [0, 0, 0], ceRight: 0, ceWrong: 0, factory: 0, legacy: 0, originKnown: true };
    for (const row of mix) {
      const size = Number(row.count);
      result.total += size;
      result.factory += Number(row.factory_count ?? 0);
      result.legacy += Number(row.legacy_count ?? 0);
      if (row.factory_count == null || row.legacy_count == null) result.originKnown = false;
      result.types[row.kind] = (result.types[row.kind] || 0) + size;
      if (row.tier) result.tiers[row.tier] = (result.tiers[row.tier] || 0) + size;
      if (row.level > 0) result.levels[row.level - 1] += size;
      result.ceRight += Number(row.ce_certo_count || 0);
      result.ceWrong += Number(row.ce_errado_count || 0);
    }
    return result;
  }

  function healthAlerts(approved) {
    const alerts = [];
    const ce = approved.ceRight + approved.ceWrong;
    if (ce >= 10 && (approved.ceRight * 10 < ce * 4 || approved.ceRight * 10 > ce * 6)) {
      alerts.push("Gabaritos de Certo/Errado fora da faixa de 40% a 60% (" +
        number(approved.ceRight) + " certos, " + number(approved.ceWrong) + " errados)");
    }
    if (approved.total >= 15 && !approved.levels[2]) alerts.push("Nenhuma questão de nível 3 entre os aprovados");
    return alerts;
  }

  function catalogGroups(topics, filters) {
    const groups = new Map();
    const terms = fold(filters.search).trim().split(/\s+/);
    const matches = row => (!filters.status || row.status === filters.status) &&
      (!filters.kind || row.kind === filters.kind || row.tier === filters.kind) &&
      (!filters.level || Number(row.level) === filters.level);
    for (const topic of topics) {
      if (!topic.is_topic && !topic.total_cards) {
        if (filters.incomplete || filters.kind || filters.level || (filters.status && filters.status !== "aprovado") ||
            !terms.every(term => fold(topic.discipline_name).includes(term))) continue;
        if (!groups.has(topic.discipline_id)) groups.set(topic.discipline_id, { topic, rows: [] });
        continue;
      }
      const haystack = fold([topic.discipline_name, topic.topic_name, topic.node_id].join(" "));
      if (!terms.every(term => haystack.includes(term))) continue;
      const mix = topic.mix.filter(matches);
      const counts = summarize(mix);
      const missing = hasCatalogGoal(topic) ? deficit(counts.total, filters.goal) : 0;
      if (filters.incomplete && !missing) continue;
      if ((filters.kind || filters.level || (filters.status && filters.status !== "aprovado")) &&
          !counts.total && !filters.incomplete) continue;
      const alerts = healthAlerts(summarize(topic.mix.filter(bucket => bucket.status === "aprovado")));
      if (!groups.has(topic.discipline_id)) groups.set(topic.discipline_id, { topic, rows: [] });
      groups.get(topic.discipline_id).rows.push({ topic, mix, counts, missing, alerts, drafts: topic.draft_count });
    }
    const compare = {
      deficit: (a, b) => b.missing - a.missing,
      total: (a, b) => a.counts.total - b.counts.total,
      drafts: (a, b) => b.drafts - a.drafts
    }[filters.sort];
    const sorted = Array.from(groups.values(), group => {
      const rows = group.rows;
      if (compare) rows.sort(compare);
      return {
        ...group,
        counts: summarize(rows.flatMap(row => row.mix)),
        missing: rows.reduce((sum, row) => sum + row.missing, 0),
        drafts: rows.reduce((sum, row) => sum + row.topic.draft_count, 0)
      };
    });
    return compare ? sorted.sort(compare) : sorted;
  }

  function makeCsv(groups, filters, labels) {
    const { TYPES, TIERS } = labels;
    const typeKeys = Object.keys(TYPES);
    const tierKeys = Object.keys(TIERS);
    const lines = [["Recorte do Catálogo", ...scopeLabels(filters, labels)], [
      "disciplina", "assunto", "node_id", "total", "aprovados", "rascunhos", "arquivados", "total_filtrado", "fabrica_v2_filtrado", "legado_filtrado", "inativo",
      ...typeKeys, ...tierKeys, "nivel_1", "nivel_2", "nivel_3", "meta_alvo", "deficit", "saude_mix"
    ]];
    for (const group of groups) {
      for (const { topic, counts, missing, alerts } of group.rows) {
        lines.push([
          topic.discipline_name, topic.topic_name, topic.node_id, topic.total_cards, topic.approved_count,
          topic.draft_count, topic.archived_count, counts.total,
          counts.originKnown ? counts.factory : "", counts.originKnown ? counts.legacy : "",
          topic.is_active === false || topic.discipline_is_active === false ? "Sim" : "Não",
          ...typeKeys.map(key => counts.types[key] || 0), ...tierKeys.map(key => counts.tiers[key] || 0),
          ...counts.levels, filters.goal, missing, alerts.join(" / ") || "OK"
        ]);
      }
    }
    return "\uFEFF" + lines.map(line => line.map(csvCell).join(",")).join("\r\n") + "\r\n";
  }

  function markdownText(value) {
    return String(value ?? "").replace(/\s+/g, " ").replace(/[\\`*_[\]#<>|~&]/g, "\\$&").trim();
  }

  function scopeLabels(filters, { TYPES, TIERS, STATUSES }) {
    return [
      "Meta por assunto de " + number(filters.goal),
      "Status " + (STATUSES[filters.status] || "Todos"),
      "Formato ou banca/estilo " + (TYPES[filters.kind] || TIERS[filters.kind] || "Todos"),
      "Nível cognitivo " + (filters.level || "Todos"),
      "Só incompletos " + (filters.incomplete ? "Sim" : "Não"),
      "Busca " + (filters.search?.trim() || "Sem busca"),
      "Ordenação " + ({ deficit: "Maior déficit", total: "Menor total", drafts: "Mais rascunhos" }[filters.sort] || "Ordem do catálogo")
    ];
  }

  function makeMarkdown(groups, filters, labels, date = new Date()) {
    const { TYPES, TIERS } = labels;
    const lines = [
      "# Lacunas do catálogo", "",
      "- Snapshot em " + date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }),
      ...scopeLabels(filters, labels).map(label => "- " + markdownText(label)), ""
    ];
    for (const group of groups) {
      const gaps = group.rows.filter(row => row.missing > 0);
      if (!gaps.length) continue;
      lines.push("## " + markdownText(group.topic.discipline_name), "",
        "| Assunto | node_id | Atual | Déficit | Tipos | N1 / N2 / N3 | Saúde do mix |",
        "| --- | --- | ---: | ---: | --- | --- | --- |");
      for (const { topic, counts, missing, alerts } of gaps) {
        const types = Object.entries(counts.types).map(([key, value]) => (TYPES[key] || key) + " " + number(value));
        const bands = Object.entries(counts.tiers).map(([key, value]) => (TIERS[key] || key) + " " + number(value));
        const breakdown = [types.join(", "), bands.join(", ")].filter(Boolean).join(" · ");
        lines.push("| " + [markdownText(topic.topic_name), "`" + topic.node_id + "`", number(counts.total), number(missing),
          markdownText(breakdown) || "0", counts.levels.map(number).join(" / "), markdownText(alerts.join(" / ")) || "OK"
        ].join(" | ") + " |");
      }
      lines.push("");
    }
    if (!lines.some(line => line.startsWith("## "))) lines.push("Sem lacunas nos filtros atuais.");
    return lines.join("\n");
  }

  const data = { deficit, healthAlerts, summarize, catalogGroups, hasCatalogGoal, makeCsv, makeMarkdown, number };
  if (typeof module === "object" && module.exports) {
    module.exports = data;
    return;
  }

  const pg = root.Papiragram;
  const { element: el, ICONS, applyDisciplineAvatar, disciplineInitials } = pg.uiKit;

  function createRenderer({ catalog, control, button, copy, toast, pill, confirm, approveTopic,
    table, notice, rerender, number, catalogGroups, hasCatalogGoal, draftApprovalCopy, openGroups, TYPES, TIERS, studioLink }) {
    function countCells(tr, counts, drafts, missing, hasGoal) {
      tr.append(el("td", number(counts.total)));
      tr.append(el("td", counts.originKnown ? number(counts.factory) + " / " + number(counts.legacy) : "Indisponível"));
      const qCe = number(counts.types.certo_errado || 0);
      const qMe = number(counts.types.multipla_escolha || 0);
      const qOther = counts.types.question || 0;
      tr.append(el("td", qCe + " · " + qMe + (qOther ? " (+" + number(qOther) + ")" : "")));
      const extraKeys = ["flashcard", "carousel", "short_post", "poll", "photo_post"];
      const extraTotal = extraKeys.reduce((sum, key) => sum + (counts.types[key] || 0), 0);
      const extraCell = el("td");
      if (extraTotal) {
        const detail = el("details", null, "pg-studio-health");
        detail.append(el("summary", number(extraTotal) + " peças", "pg-studio-link"));
        const items = el("ul");
        for (const key of extraKeys) {
          if (counts.types[key]) items.append(el("li", (TYPES[key] || key) + " · " + number(counts.types[key])));
        }
        detail.append(items);
        extraCell.append(detail);
      } else extraCell.textContent = "0";
      tr.append(extraCell);
      const bands = el("td");
      if (Object.keys(counts.tiers).length) {
        const detail = el("details", null, "pg-studio-health");
        detail.append(el("summary", "Ver", "pg-studio-link"));
        const items = el("ul");
        for (const [key, name] of Object.entries(TIERS)) {
          if (counts.tiers[key]) items.append(el("li", name + " · " + number(counts.tiers[key])));
        }
        detail.append(items);
        bands.append(detail);
      } else bands.textContent = "—";
      tr.append(bands);
      tr.append(el("td", counts.levels.map(number).join("/")), el("td", number(drafts)));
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

    function renderCatalog(snapshot, current, focus, groups = catalogGroups(snapshot.topics, current)) {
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
          if (t.is_active === false || t.discipline_is_active === false) title.append(pill("Inativo", "is-warning"));
          const links = el("div", null, "pg-studio-actions pg-studio-row-links");
          const copyId = button("Copiar ID", async () => {
            try { await copy(t.node_id); toast("ID do assunto copiado."); }
            catch (_) { toast("Não deu pra copiar o ID do assunto."); }
          }, "pg-studio-link");
          copyId.title = "ID: " + t.node_id;
          copyId.setAttribute("aria-label", "Copiar ID de " + t.topic_name);
          links.append(copyId);
          if (studioLink) {
            if (t.is_topic && t.is_active !== false && t.discipline_is_active !== false) {
              links.append(studioLink("mrp", "MRP Editorial", { node: t.node_id }));
            }
            links.append(studioLink("curate", "Radar", { node: t.node_id }));
          }
          title.append(links);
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
        sortButton("Disciplina / Assunto", "catalog", current.sort),
        sortButton("Total", "total", current.sort),
        "Fáb. / Leg.",
        "C/E · ME",
        "Outros",
        "Banca",
        "N1/N2/N3",
        sortButton("Rascunhos", "drafts", current.sort),
        sortButton("Déficit", "deficit", current.sort),
        "Mix",
        "Ações"
      ], bodies, "Catálogo por disciplina e assunto"));
      if (focus) catalog.querySelector(focus)?.focus({ preventScroll: true });
    }

    return renderCatalog;
  }

  pg.studioCatalog = { createRenderer, ...data };
})(typeof window !== "undefined" ? window : globalThis);
