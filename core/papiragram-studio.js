(function (root) {
  "use strict";

  const TIER_TARGETS = Object.freeze({
    P1: { q: 12, c: 4, t: 2 }, P2: { q: 9, c: 3, t: 2 }, P3: { q: 6, c: 2, t: 1 }
  });
  const TYPES = Object.freeze({
    certo_errado: "Certo/Errado", multipla_escolha: "Múltipla escolha", question: "Outras questões",
    flashcard: "Flashcard", carousel: "Carrossel", short_post: "Post curto", poll: "Enquete", photo_post: "Foto"
  });
  const SHORT_TYPES = ["C/E", "ME", "Outras Q", "Flash", "Carr", "Post", "Enq", "Foto"];
  const TIERS = {
    letra_lei: "Letra de lei", lei_seca_modificada: "Lei seca modificada",
    cebraspe: "Cebraspe", fgv: "FGV", fcc_outras: "FCC e outras"
  };
  const STATUSES = {
    aprovado: "Aprovados", gerado_ia: "Rascunhos", arquivado: "Arquivados",
    revisao: "Em revisão", desatualizado: "Desatualizados"
  };
  const CURATE_PAGE_SIZE = 50;
  const format = new Intl.NumberFormat("pt-BR");
  const number = value => format.format(value ?? 0);
  const fold = value => String(value ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const hasCatalogGoal = topic => topic.is_leaf && topic.is_active !== false && topic.discipline_is_active !== false;

  function draftApprovalCopy(count, factoryCount, scope) {
    const drafts = count === 1 ? "1 rascunho avulso" : number(count) + " rascunhos avulsos";
    const skipped = factoryCount === 1 ? "1 rascunho da Fábrica v2 fica" :
      number(factoryCount) + " rascunhos da Fábrica v2 ficam";
    return "Você vai aprovar " + drafts + " " + scope + "." +
      (factoryCount ? " " + skipped + " na Fila de revisão." : "");
  }
  const csvCell = value => {
    const text = String(value ?? "");
    const safe = typeof value === "string" && /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
    return /[",\r\n]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
  };

  function deficit(total, goal) {
    return Math.max(0, goal - total);
  }

  function evaluateCoverage(tier, counts) {
    const target = TIER_TARGETS[tier] || TIER_TARGETS.P2;
    const { question: q = 0, carousel: c = 0, short_post: t = 0 } = counts;
    if (q >= target.q && c >= target.c && t >= target.t) return "Meta batida";
    if (q >= 6 && c >= 2 && t >= 1) return "Piso P3";
    return "Incompleto";
  }

  function summarize(mix) {
    const result = { total: 0, types: {}, tiers: {}, levels: [0, 0, 0], ceRight: 0, ceWrong: 0 };
    for (const row of mix) {
      const size = Number(row.count);
      result.total += size;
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
      alerts.push("Gabaritos C/E fora da faixa de 40% a 60% (" +
        number(approved.ceRight) + " certos, " + number(approved.ceWrong) + " errados)");
    }
    if (approved.total >= 15 && !approved.levels[2]) alerts.push("Nenhuma questão Nível 3 entre os aprovados");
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

  function makeCsv(groups, goal) {
    const typeKeys = Object.keys(TYPES);
    const tierKeys = Object.keys(TIERS);
    const lines = [[
      "disciplina", "assunto", "node_id", "total", "aprovados", "rascunhos", "arquivados", "total_filtrado",
      ...typeKeys, ...tierKeys, "nivel_1", "nivel_2", "nivel_3", "meta_alvo", "deficit", "saude_mix"
    ]];
    for (const group of groups) {
      for (const { topic, counts, missing, alerts } of group.rows) {
        lines.push([
          topic.discipline_name, topic.topic_name, topic.node_id, topic.total_cards, topic.approved_count,
          topic.draft_count, topic.archived_count, counts.total,
          ...typeKeys.map(key => counts.types[key] || 0), ...tierKeys.map(key => counts.tiers[key] || 0),
          ...counts.levels, goal, missing, alerts.join(" / ") || "OK"
        ]);
      }
    }
    return "\uFEFF" + lines.map(line => line.map(csvCell).join(",")).join("\r\n") + "\r\n";
  }

  function markdownText(value) {
    return String(value ?? "").replace(/\s+/g, " ").replace(/[\\`*_[\]#<>|~&]/g, "\\$&").trim();
  }

  function makeMarkdown(groups, filters, date = new Date()) {
    const lines = [
      "# Lacunas do catálogo", "",
      "- Snapshot em " + date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }),
      "- Meta por assunto de " + number(filters.goal),
      "- Status " + (STATUSES[filters.status] || "Todos"),
      "- Tipo ou faixa " + (TYPES[filters.kind] || TIERS[filters.kind] || "Todos"),
      "- Dificuldade " + (filters.level ? "Nível " + filters.level : "Todas"),
      "- Só incompletos " + (filters.incomplete ? "Sim" : "Não"),
      "- Busca " + (markdownText(filters.search) || "Sem busca"),
      "- Ordenação " + ({ deficit: "Maior déficit", total: "Menor total", drafts: "Mais rascunhos" }[filters.sort] || "Ordem do catálogo"), ""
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

  if (typeof module === "object" && module.exports) {
    module.exports = { deficit, healthAlerts, summarize, catalogGroups, makeCsv, makeMarkdown, evaluateCoverage,
      hasCatalogGoal, draftApprovalCopy };
    return;
  }

  const doc = root.document;
  const pg = root.Papiragram;
  const { element: el } = pg.uiKit;
  const api = root.mhPapiragramApi;
  const byId = id => doc.getElementById(id);
  const control = suffix => byId("studio-" + suffix);
  const host = byId("pg-studio");
  const access = control("access");
  const catalog = control("catalog-host");
  const matrix = control("matrix-host");
  const matrixSelect = control("exam-select");
  const exportButton = control("export");
  const copyButton = control("copy");
  const confirmDialog = control("confirm-dialog");
  const openGroups = new Set();
  const tabs = Array.from(host.querySelectorAll("[data-tab]"));
  let client;
  let snapshot;
  let pendingLoad;
  let toastTimer;
  let copyTimer;
  let matrixRevision = 0;
  let busy = false;

  function button(label, action, cls = "pg-pill-btn") {
    const btn = el("button", label, cls);
    btn.type = "button";
    btn.addEventListener("click", action);
    return btn;
  }

  function table(heads, body, caption) {
    const t = el("table", null, "pg-studio-table");
    t.createCaption().textContent = caption;
    const tr = t.createTHead().insertRow();
    for (const head of heads) {
      const th = el("th", typeof head === "string" ? head : null);
      if (typeof head !== "string") th.append(head);
      th.scope = "col";
      tr.append(th);
    }
    const holder = el("div", null, "pg-studio-scroll");
    holder.tabIndex = 0;
    holder.setAttribute("role", "region");
    holder.setAttribute("aria-label", caption);
    t.append(...(Array.isArray(body) ? body : [body]));
    holder.append(t);
    return holder;
  }

  function notice(panel, text, retry) {
    const line = el("div", null, "pg-studio-notice");
    line.append(el("p", text));
    if (retry) line.append(button("Tentar novamente", retry));
    panel.replaceChildren(line);
  }

  function toast(message) {
    const node = control("toast");
    node.hidden = false;
    node.textContent = message;
    root.clearTimeout(toastTimer);
    toastTimer = root.setTimeout(() => { node.hidden = true; }, 3800);
  }

  async function copy(text) {
    await root.navigator.clipboard.writeText(text);
  }

  function mutationError(err) {
    return err.message === "studio_draft_count_changed"
      ? "A quantidade de rascunhos mudou. Confira o recorte atualizado e confirme de novo."
      : err.code === "40001" ? err.message
      : "Não deu pra salvar. Confira a conexão e tente de novo. " + err.message;
  }

  function confirm(title, text, action, afterMutation = refreshAfterMutation) {
    if (busy || confirmDialog.open) return;
    control("confirm-title").textContent = title;
    control("confirm-copy").textContent = text;
    control("confirm-accept").textContent = title;
    confirmDialog.showModal();
    confirmDialog.addEventListener("close", async () => {
      if (confirmDialog.returnValue !== "accept") return;
      busy = true;
      try {
        const changed = await action();
        toast(number(changed) + (changed === 1 ? " card atualizado." : " cards atualizados."));
      } catch (err) {
        toast(mutationError(err));
      } finally {
        busy = false;
        afterMutation();
        if (!control("panel-curate").hidden) pg.studioCurate.load();
      }
    }, { once: true });
    confirmDialog.returnValue = "";
  }

  function filters() {
    const goal = control("goal").valueAsNumber;
    return {
      search: control("search").value, status: control("status-filter").value, kind: control("kind").value,
      level: Number(control("level").value), incomplete: control("incomplete").checked,
      goal: Number.isFinite(goal) ? Math.max(0, Math.trunc(goal)) : 50, sort: control("sort").value
    };
  }

  function pill(text, tone) {
    return el("span", text, "pg-studio-badge" + (tone ? " " + tone : ""));
  }

  const renderCatalogView = pg.studioCatalog.createRenderer({
    catalog, control, button, copy, toast, pill, confirm, table, notice, rerender: renderCatalog,
    number, catalogGroups, hasCatalogGoal, draftApprovalCopy, openGroups, TYPES, SHORT_TYPES, TIERS,
    approveTopic: (nodeId, count) => client.approveDrafts({ nodeId, count })
  });

  function renderCatalog(focus) {
    if (snapshot) renderCatalogView(snapshot, filters(), focus);
  }

  async function allPages(get) {
    const pages = [];
    for (let offset = 0; ; offset += 100) {
      const rows = await get({ limit: 100, offset });
      pages.push(...rows);
      if (rows.length < 100) return pages;
    }
  }

  async function refreshCatalog() {
    if (pendingLoad) return pendingLoad;
    if (!snapshot) notice(catalog, "Carregando catálogo…");
    pendingLoad = (async () => {
      try {
        snapshot = await client.catalog();
        for (const node of host.querySelectorAll("[data-metric]")) {
          node.textContent = number(snapshot.metrics[node.dataset.metric]);
        }
        const n = snapshot.metrics.pending_reports;
        control("reports-count").textContent = number(n);
        control("reports-count").hidden = n === 0;
        control("curate-reports").textContent = "Denúncias (" + number(n) + ")";
        control("sync-status").textContent = number(snapshot.metrics.total) + " cards no acervo";
        exportButton.disabled = copyButton.disabled = false;
        renderCatalog();
        if (!control("panel-matrix").hidden) loadMatrix();
      } catch (err) {
        snapshot = null;
        exportButton.disabled = copyButton.disabled = true;
        const message = "Não deu pra carregar o catálogo. " + err.message;
        control("sync-status").textContent = "Catálogo indisponível";
        notice(catalog, message, refreshCatalog);
        if (!control("panel-matrix").hidden) notice(matrix, message, refreshCatalog);
      } finally {
        pendingLoad = null;
      }
    })();
    return pendingLoad;
  }

  async function refreshAfterMutation() {
    if (pendingLoad) await pendingLoad;
    return refreshCatalog();
  }

  let exams;
  async function loadMatrix() {
    const revision = ++matrixRevision;
    notice(matrix, "Carregando matriz editorial…");
    try {
      await refreshIfMissing();
      if (revision !== matrixRevision || !snapshot) return;
      if (!exams) {
        const loaded = await allPages(opts => api.listExamTemplates(opts));
        if (revision !== matrixRevision) return;
        exams = loaded;
        matrixSelect.replaceChildren(...exams.map(x => new Option(x.title, x.id)));
      }
      if (!matrixSelect.value) return notice(matrix, "Nenhum edital ativo para comparar.");
      const links = await allPages(opts => api.listExamTemplateNodes({ ...opts, templateId: matrixSelect.value }));
      if (revision !== matrixRevision) return;
      if (!links.length) return notice(matrix, "Esse edital ainda não tem assuntos cadastrados.");
      const topics = new Map(snapshot.topics.map(row => [row.node_id, row]));
      const byNode = new Map(links.map(row => [row.node_id, row]));
      const ordered = [
        ...snapshot.topics.map(topic => byNode.get(topic.node_id)).filter(Boolean),
        ...links.filter(row => !topics.has(row.node_id))
      ];
      const body = el("tbody");
      for (const row of ordered) {
        const topic = topics.get(row.node_id);
        const types = summarize((topic?.mix || []).filter(bucket => bucket.status === "aprovado")).types;
        const q = (types.certo_errado || 0) + (types.multipla_escolha || 0) + (types.question || 0) + (types.flashcard || 0);
        const tier = TIER_TARGETS[row.editorial_tier] ? row.editorial_tier : "P2";
        const target = TIER_TARGETS[tier];
        const state = evaluateCoverage(tier, { ...types, question: q });
        const tr = body.insertRow();
        const status = el("td");
        status.append(pill(state, state === "Meta batida" ? "is-success" : "is-warning"));
        tr.append(el("td", number(row.priority_order ?? 100)), el("td", topic?.discipline_name || "—"),
          el("td", topic?.topic_name || row.node_id), el("td", tier),
          el("td", number(q) + " / " + target.q), el("td", number(types.carousel) + " / " + target.c),
          el("td", number(types.short_post) + " / " + target.t), status);
      }
      matrix.replaceChildren(table(["Prioridade", "Disciplina", "Assunto", "Régua", "Questões", "Carrosséis", "Posts curtos", "Cobertura"], body, "Cobertura por edital"));
    } catch (err) {
      if (revision === matrixRevision) notice(matrix, "Não deu pra carregar a matriz. " + err.message, loadMatrix);
    }
  }

  async function refreshIfMissing() {
    if (!snapshot) await refreshCatalog();
  }

  function selectTab(index, moveFocus) {
    for (const [i, tab] of tabs.entries()) {
      const selected = i === index;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      byId(tab.getAttribute("aria-controls")).hidden = !selected;
    }
    const active = tabs[index];
    if (moveFocus) active.focus();
    if (active.dataset.tab === "matrix") loadMatrix();
    if (active.dataset.tab === "curate") pg.studioCurate.load();
    if (active.dataset.tab === "mrp") pg.studioFactory.loadMrp();
    if (active.dataset.tab === "review") pg.studioFactory.loadReview();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectTab(index, false));
    tab.addEventListener("keydown", event => {
      const target = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length,
        Home: 0, End: tabs.length - 1 }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      selectTab(target, true);
    });
  });
  function addOptions(select, labels) {
    for (const [key, label] of Object.entries(labels)) select.add(new Option(label, key));
  }
  addOptions(control("status-filter"), STATUSES);
  control("status-filter").value = "aprovado";
  const typeGroup = el("optgroup");
  typeGroup.label = "Formato";
  const tierGroup = el("optgroup");
  tierGroup.label = "Faixa de dificuldade";
  for (const [key, label] of Object.entries(TYPES)) typeGroup.append(new Option(label, key));
  for (const [key, label] of Object.entries(TIERS)) tierGroup.append(new Option(label, key));
  control("kind").append(typeGroup, tierGroup);
  control("catalog-filters").addEventListener("input", event => {
    if (event.target === control("search") && snapshot && filters().search.trim()) {
      for (const group of catalogGroups(snapshot.topics, filters())) openGroups.add(group.topic.discipline_id);
    }
    renderCatalog();
  });
  control("expand").addEventListener("click", () => {
    if (snapshot) for (const group of catalogGroups(snapshot.topics, filters())) openGroups.add(group.topic.discipline_id);
    renderCatalog();
  });
  control("collapse").addEventListener("click", () => { openGroups.clear(); renderCatalog(); });
  matrixSelect.addEventListener("change", loadMatrix);
  control("refresh-matrix").addEventListener("click", refreshCatalog);
  exportButton.addEventListener("click", () => {
    if (!snapshot) return;
    const current = filters();
    const blob = new Blob([makeCsv(catalogGroups(snapshot.topics, current), current.goal)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = el("a");
    link.href = url;
    link.download = "papiragram-catalogo-" + root.mhPapiragramUi.localDate() + ".csv";
    doc.body.append(link);
    link.click();
    link.remove();
    root.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("CSV exportado.");
  });
  copyButton.addEventListener("click", async () => {
    if (!snapshot) return;
    const current = filters();
    try {
      await copy(makeMarkdown(catalogGroups(snapshot.topics, current), current));
      control("copy-label").textContent = "Copiado ✓";
      root.clearTimeout(copyTimer);
      copyTimer = root.setTimeout(() => { control("copy-label").textContent = "Copiar lacunas (MD)"; }, 2000);
      toast("Lacunas copiadas.");
    } catch (_) { toast("O navegador bloqueou a cópia. Libere a área de transferência e tente de novo."); }
  });
  const theme = control("theme");
  const syncTheme = () => {
    const dark = doc.documentElement.dataset.theme === "dark";
    theme.textContent = dark ? "Tema claro" : "Tema escuro";
  };
  theme.addEventListener("click", () => root.mhMotion.toggleTheme(theme, syncTheme));
  syncTheme();

  async function start() {
    const userId = root.mhSync.getSessionUserId();
    try {
      if (!userId || await api.isAdmin(userId) !== true || root.mhSync.getSessionUserId() !== userId) {
        root.location.replace("/reels.html");
        return;
      }
      client = api.createStudioClient(userId);
      const shared = { el, control, button, table, notice, toast, pill, confirm, number, client, draftApprovalCopy,
        refreshCatalog: refreshAfterMutation,
        types: TYPES, statuses: STATUSES, tiers: TIERS, addOptions, curatePageSize: CURATE_PAGE_SIZE,
        nodeName: id => snapshot?.topics.find(topic => topic.node_id === id)?.topic_name };
      pg.studioCurate.init(shared);
      pg.studioImport.init(shared);
      pg.studioFactory.init({ ...shared, copy, editReview: pg.studioCurate.editReview });
      access.hidden = true;
      host.hidden = false;
      doc.addEventListener("mh-auth-changed", () => {
        if (root.mhSync.getSessionUserId() !== userId) root.location.replace("/reels.html");
      });
      refreshCatalog();
    } catch (err) {
      if (err.status === 401 || err.status === 403) root.location.replace("/reels.html");
      else notice(access, "Não deu pra verificar seu acesso. " + err.message, start);
    }
  }

  start();
})(typeof window !== "undefined" ? window : globalThis);
