(function (root) {
  "use strict";

  const TIER_TARGETS = Object.freeze({
    P1: { q: 12, c: 4, t: 2 }, P2: { q: 9, c: 3, t: 2 }, P3: { q: 6, c: 2, t: 1 }
  });
  const TYPES = Object.freeze({
    certo_errado: "Certo/Errado", multipla_escolha: "Múltipla escolha", question: "Outras questões",
    flashcard: "Flashcard", carousel: "Carrossel", short_post: "Post curto", poll: "Enquete", photo_post: "Foto"
  });
  const TAB_SCOPES = { catalog: ["node"], mrp: ["node"], curate: ["card", "node", "lot"] };

  function tabUrl(href, tab, scope) {
    const url = new URL(href);
    url.searchParams.set("tab", tab);
    for (const key of TAB_SCOPES.curate) url.searchParams.delete(key);
    for (const key of TAB_SCOPES[tab] || []) {
      if (scope[key]) url.searchParams.set(key, scope[key]);
    }
    return url;
  }

  function matrixFallback(links, topics) {
    const indexed = new Map(topics.map((topic, i) => [topic.node_id, { topic, i }]));
    return [...links].sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100) ||
      (indexed.get(a.node_id)?.i ?? Infinity) - (indexed.get(b.node_id)?.i ?? Infinity) ||
      a.node_id.localeCompare(b.node_id)).map(row => {
      const entry = indexed.get(row.node_id);
      const types = summarize((entry?.topic.mix || []).filter(bucket => bucket.status === "aprovado")).types;
      return { ...row, ...entry?.topic, questions: entry ? (types.certo_errado || 0) +
        (types.multipla_escolha || 0) + (types.question || 0) : null, carousels: types.carousel, posts: types.short_post };
    });
  }
  const TIERS = {
    letra_lei: "Letra de lei", lei_seca_modificada: "Lei seca modificada",
    cebraspe: "Cebraspe", fgv: "FGV", fcc_outras: "FCC e outras"
  };
  const STATUSES = {
    aprovado: "Aprovados", gerado_ia: "Rascunhos", arquivado: "Arquivados",
    revisao: "Em revisão", desatualizado: "Desatualizados"
  };
  const CURATE_PAGE_SIZE = 50;
  const data = typeof module === "object" && module.exports
    ? require("./papiragram-studio-catalog.js") : root.Papiragram.studioCatalog;
  const { deficit, healthAlerts, summarize, catalogGroups, hasCatalogGoal, number } = data;
  const labels = { TYPES, TIERS, STATUSES };
  const makeCsv = (groups, filters) => data.makeCsv(groups, filters, labels);
  const makeMarkdown = (groups, filters, date) => data.makeMarkdown(groups, filters, labels, date);

  function draftApprovalCopy(count, factoryCount, scope) {
    const drafts = count === 1 ? "1 rascunho avulso" : number(count) + " rascunhos avulsos";
    const skipped = factoryCount === 1 ? "1 rascunho da Fábrica v2 fica" :
      number(factoryCount) + " rascunhos da Fábrica v2 ficam";
    return "Você vai aprovar " + drafts + " " + scope + "." +
      (factoryCount ? " " + skipped + " na Fila de revisão." : "");
  }
  function evaluateCoverage(tier, counts) {
    const target = TIER_TARGETS[tier] || TIER_TARGETS.P2;
    const { question: q = 0, carousel: c = 0, short_post: t = 0 } = counts;
    if (q >= target.q && c >= target.c && t >= target.t) return "Meta batida";
    if (q >= 6 && c >= 2 && t >= 1) return "Piso P3";
    return "Incompleto";
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { deficit, healthAlerts, summarize, catalogGroups, makeCsv, makeMarkdown, evaluateCoverage,
      hasCatalogGoal, draftApprovalCopy, tabUrl, matrixFallback };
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
  let searchTimer;
  const scopes = new Map();
  let busy = false;

  function button(label, action, cls = "pg-btn pg-btn--secondary") {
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
    const sections = doc.createDocumentFragment();
    for (const section of Array.isArray(body) ? body : [body]) sections.append(section);
    t.append(sections);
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
    number, catalogGroups, hasCatalogGoal, draftApprovalCopy, openGroups, TYPES, TIERS, studioLink,
    approveTopic: (nodeId, count) => client.approveDrafts({ nodeId, count })
  });

  function renderCatalog(focus, expandMatches = false) {
    if (!snapshot) return;
    const current = filters();
    const groups = catalogGroups(snapshot.topics, current);
    if (expandMatches && current.search.trim()) for (const group of groups) openGroups.add(group.topic.discipline_id);
    renderCatalogView(snapshot, current, focus, groups);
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
        control("sync-status").textContent = number(snapshot.metrics.total) + " cards";
        exportButton.disabled = copyButton.disabled = false;
        renderCatalog(undefined, true);
      } catch (err) {
        snapshot = null;
        exportButton.disabled = copyButton.disabled = true;
        const message = "Não deu pra carregar o catálogo. " + err.message;
        control("sync-status").textContent = "Catálogo indisponível";
        notice(catalog, message, refreshCatalog);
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
  let matrixRowsCache = [];
  let matrixFilterState = "";
  let matrixFallbackCopy = null;

  function renderMatrixList() {
    const filterHost = control("matrix-filter");
    const counts = { ok: 0, p3: 0, incomplete: 0 };
    const enriched = matrixRowsCache.map(row => {
      const { questions: q, carousels: c, posts: p } = row;
      const tier = TIER_TARGETS[row.editorial_tier] ? row.editorial_tier : "P2";
      const target = TIER_TARGETS[tier];
      const state = q == null ? "Indisponível" : evaluateCoverage(tier, { question: q, carousel: c, short_post: p });
      const key = state === "Meta batida" ? "ok" : state === "Piso P3" ? "p3" : state === "Incompleto" ? "incomplete" : "";
      if (key) counts[key]++;
      return { row, tier, target, state, key, q, c, p };
    });
    if (filterHost) {
      filterHost.hidden = !enriched.length;
      for (const node of filterHost.querySelectorAll("[data-matrix-stat]")) {
        node.textContent = number(counts[node.dataset.matrixStat] ?? 0);
      }
      for (const btn of filterHost.querySelectorAll("[data-matrix-filter]")) {
        btn.setAttribute("aria-pressed", String(btn.dataset.matrixFilter === matrixFilterState));
      }
    }
    const visible = matrixFilterState ? enriched.filter(item => item.key === matrixFilterState) : enriched;
    if (!visible.length) {
      return notice(matrix, "Nenhum assunto nesse filtro.");
    }
    const list = el("div", null, "pg-studio-matrix-list");
    for (const { row, tier, target, state, q, c, p } of visible) {
      const item = el("div", null, "pg-studio-matrix-row");
      const main = el("div", null, "pg-studio-matrix-main");
      const titleRow = el("div", null, "pg-studio-matrix-title-row");
      titleRow.append(
        pill("#" + number(row.priority_order ?? 100) + " · " + tier),
        el("strong", row.topic_name || row.node_id)
      );
      main.append(titleRow, el("span", row.discipline_name || "Sem disciplina", "pg-studio-mrp-sub"));

      const progress = el("div", null, "pg-studio-matrix-progress");
      for (const [label, value, goal] of [["Questões", q, target.q], ["Carrosséis", c, target.c], ["Posts", p, target.t]]) {
        const meter = el("div", null, "pg-studio-matrix-meter");
        const top = el("div", null, "pg-studio-matrix-meter-top");
        top.append(el("span", label), el("strong", (q == null ? "?" : number(value)) + "/" + goal));
        const bar = el("progress");
        bar.max = goal || 1;
        bar.value = q == null ? 0 : Math.min(value, goal);
        meter.append(top, bar);
        progress.append(meter);
      }

      const side = el("div", null, "pg-studio-matrix-side");
      side.append(pill(state, state === "Meta batida" ? "is-success" : "is-warning"));
      if (row.node_id) {
        const links = el("div", null, "pg-studio-actions pg-studio-row-links");
        links.append(
          studioLink("catalog", "Catálogo", { node: row.node_id }),
          studioLink("mrp", "MRP", { node: row.node_id })
        );
        side.append(links);
      }
      item.append(main, progress, side);
      list.append(item);
    }
    matrix.replaceChildren(...(matrixFallbackCopy ? [el("p", matrixFallbackCopy, "pg-studio-notice")] : []), list);
  }

  async function loadMatrix(refreshLegacy = false) {
    const revision = ++matrixRevision;
    const filterHost = control("matrix-filter");
    if (filterHost) filterHost.hidden = true;
    notice(matrix, "Carregando matriz editorial…");
    try {
      if (!exams) {
        const loaded = await allPages(opts => api.listExamTemplates(opts));
        if (revision !== matrixRevision) return;
        exams = loaded;
        matrixSelect.replaceChildren(...exams.map(x => new Option(x.title, x.id)));
      }
      if (!matrixSelect.value) return notice(matrix, "Nenhum edital ativo para comparar.");
      const templateId = matrixSelect.value;
      let rows;
      let fallback = null;
      try {
        rows = await client.examCoverage(templateId);
      } catch (err) {
        if (err.code !== "PGRST202") throw err;
        const [links] = await Promise.all([
          allPages(opts => api.listExamTemplateNodes({ ...opts, templateId })),
          snapshot && !refreshLegacy ? null : refreshCatalog()
        ]);
        rows = matrixFallback(links, snapshot?.topics || []);
        if (!snapshot) fallback = "O catálogo está indisponível. A lista do edital está disponível, mas a cobertura e o desempate pela árvore não puderam ser consultados.";
      }
      if (revision !== matrixRevision) return;
      if (!rows.length) return notice(matrix, "Esse edital ainda não tem assuntos cadastrados.");
      matrixRowsCache = rows;
      matrixFallbackCopy = fallback;
      renderMatrixList();
    } catch (err) {
      if (revision === matrixRevision) notice(matrix, "Não deu pra carregar a matriz. " + err.message, () => loadMatrix(true));
    }
  }

  function saveScope(tab, scope) {
    scopes.set(tab, scope);
    if (tabs.some(node => node.dataset.tab === tab && node.getAttribute("aria-selected") === "true")) {
      root.history.replaceState(root.history.state, "", tabUrl(root.location.href, tab, scope));
    }
  }

  function studioLink(tab, label, scope) {
    const link = el("a", label, "pg-studio-link");
    link.href = tabUrl(root.location.href, tab, scope).href;
    link.addEventListener("click", event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      selectTab(tabs.findIndex(node => node.dataset.tab === tab), true, scope);
    });
    return link;
  }

  function selectTab(index, moveFocus, scope) {
    for (const [i, tab] of tabs.entries()) {
      const selected = i === index;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      byId(tab.getAttribute("aria-controls")).hidden = !selected;
    }
    const active = tabs[index];
    const tab = active.dataset.tab;
    if (scope && tab === "catalog") {
      control("search").value = scope.node || "";
      control("status-filter").value = "";
      control("kind").value = control("level").value = "";
      control("incomplete").checked = false;
      renderCatalog(undefined, true);
    }
    if (scope && tab === "mrp") pg.studioFactory.filterMrp(scope.node || "");
    if (scope && tab === "curate") pg.studioCurate.filterRadar(scope);
    saveScope(tab, scope || scopes.get(tab) || {});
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
  tierGroup.label = "Banca/estilo";
  for (const [key, label] of Object.entries(TYPES)) typeGroup.append(new Option(label, key));
  for (const [key, label] of Object.entries(TIERS)) tierGroup.append(new Option(label, key));
  control("kind").append(typeGroup, tierGroup);
  control("catalog-filters").addEventListener("input", event => {
    root.clearTimeout(searchTimer);
    if (event.target === control("search")) {
      saveScope("catalog", { node: filters().search.trim() });
      searchTimer = root.setTimeout(() => renderCatalog(undefined, true), 150);
    } else renderCatalog();
  });
  control("expand").addEventListener("click", () => {
    if (snapshot) for (const group of catalogGroups(snapshot.topics, filters())) openGroups.add(group.topic.discipline_id);
    renderCatalog();
  });
  control("collapse").addEventListener("click", () => { openGroups.clear(); renderCatalog(); });
  matrixSelect.addEventListener("change", () => { matrixFilterState = ""; loadMatrix(); });
  control("refresh-matrix").addEventListener("click", () => loadMatrix(true));
  control("matrix-filter")?.addEventListener("click", event => {
    const btn = event.target?.closest?.("[data-matrix-filter]");
    if (!btn) return;
    matrixFilterState = btn.dataset.matrixFilter || "";
    renderMatrixList();
  });
  exportButton.addEventListener("click", () => {
    if (!snapshot) return;
    const current = filters();
    const blob = new Blob([makeCsv(catalogGroups(snapshot.topics, current), current)], { type: "text/csv;charset=utf-8" });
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
      const shared = { el, control, button, table, notice, toast, pill, confirm, number, client, draftApprovalCopy, studioLink, saveScope,
        copy, refreshCatalog: refreshAfterMutation, renderMobilePreview: pg.studioImport?.renderMobilePreview,
        types: TYPES, statuses: STATUSES, tiers: TIERS, addOptions, curatePageSize: CURATE_PAGE_SIZE,
        nodeName: id => snapshot?.topics.find(topic => topic.node_id === id)?.topic_name };
      pg.studioCurate.init(shared);
      pg.studioImport.init(shared);
      pg.studioFactory.init(shared);
      access.hidden = true;
      host.hidden = false;
      doc.addEventListener("mh-auth-changed", () => {
        if (root.mhSync.getSessionUserId() !== userId) root.location.replace("/reels.html");
      });
      const params = new URL(root.location.href).searchParams;
      const index = Math.max(0, tabs.findIndex(tab => tab.dataset.tab === params.get("tab")));
      const scope = Object.fromEntries((TAB_SCOPES[tabs[index].dataset.tab] || [])
        .filter(key => params.has(key)).map(key => [key, params.get(key)]));
      selectTab(index, false, Object.keys(scope).length ? scope : undefined);
      refreshCatalog();
    } catch (err) {
      if (err.status === 401 || err.status === 403) root.location.replace("/reels.html");
      else notice(access, "Não deu pra verificar seu acesso. " + err.message, start);
    }
  }

  start();
})(typeof window !== "undefined" ? window : globalThis);
