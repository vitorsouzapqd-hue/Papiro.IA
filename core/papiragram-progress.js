(function () {
  "use strict";

  const root = document.getElementById("pg-progress");
  if (!root) return;
  const { element, button } = window.mhPapiragramUi;
  const analytics = window.mhPapiragramAnalytics;
  const status = root.querySelector("#pg-progress-status");
  const content = root.querySelector("#pg-progress-content");
  const share = root.querySelector("#pg-share-progress");
  const periods = [7, 30, 90, 365];
  const number = value => Number(value ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  const date = value => /^\d{4}-\d{2}-\d{2}/.test(value ?? "") ? value.slice(8, 10) + "/" + value.slice(5, 7) : "—";
  const bound = value => Math.min(100, Math.max(0, Number(value) || 0));
  let selected = 30;
  let dashboard;
  let requestId = 0;
  let stale = false;

  function block(title, description) {
    const section = element("section", null, "pg-progress-section");
    section.append(element("h2", title));
    if (description) section.append(element("p", description, "pg-official-meta"));
    return section;
  }

  function metric(value, label) {
    const item = element("div", null, "pg-progress-metric");
    item.append(element("strong", value), element("span", label));
    return item;
  }

  function locked(section, kind, label) {
    const tile = element("div", null, "pg-progress-lock");
    const art = element("div", null, "pg-progress-preview pg-preview-" + kind);
    art.setAttribute("aria-hidden", "true");
    for (let i = 0; i < (kind === "heat" ? 30 : 8); i++) art.append(element("span"));
    const caption = element("div", null, "pg-progress-lock-copy");
    const glyph = svg("svg", { viewBox: "0 0 24 24", width: 22, height: 22, "aria-hidden": "true" });
    glyph.append(svg("rect", { x: 5, y: 10, width: 14, height: 11, rx: 2 }),
      svg("path", { d: "M8 10V7a4 4 0 0 1 8 0v3" }));
    const action = button("Desbloquear " + label, () => {
      document.dispatchEvent(new CustomEvent("papiragram:access-blocked", {
        detail: { code: "ANALYTICS_PRO_REQUIRED" }
      }));
    });
    caption.append(glyph, element("small", "Prévia ilustrativa"), action);
    tile.append(art, caption);
    section.append(tile);
  }

  function calibration(summary) {
    const remaining = Math.max(0, 10 - (Number(summary.lifetime_questions) || 0));
    const pane = element("section", null, "pg-progress-calibration");
    const indicator = element("progress");
    indicator.max = 10;
    indicator.value = 10 - remaining;
    indicator.setAttribute("aria-label", "Questões respondidas na calibração");
    pane.append(element("h2", "Calibração do seu Raio-X"),
      element("p", "Faltam " + number(remaining) + (remaining === 1 ? " questão" : " questões") + " para fechar o primeiro lote."),
      indicator);
    return pane;
  }

  function consistency(data) {
    const summary = data.summary;
    const section = block("Ofensiva e consistência", "Sua frequência nos últimos 60 dias.");
    const metrics = element("div", null, "pg-progress-metrics");
    metrics.append(metric(number(summary.streak_count), "Dias de ofensiva"),
      metric(number(summary.freeze_fragments), "Fragmentos de congelamento"),
      metric(number(summary.streak_freeze_count), "Congelamentos"));
    section.append(metrics);
    if (summary.is_calibrating) section.append(calibration(summary));
    if (data.is_pro !== true) {
      locked(section, "heat", "o heatmap");
    } else if (Array.isArray(data.heatmap) && data.heatmap.length) {
      const heatmap = element("ul", null, "pg-progress-heatmap");
      heatmap.setAttribute("aria-label", "Questões respondidas por dia nos últimos 60 dias");
      for (const day of data.heatmap) {
        const caption = date(day.date) + " · " + number(day.questions) + " questões";
        const tile = element("li", null, "pg-progress-day");
        tile.dataset.level = String(Math.max(0, Math.min(4, Math.trunc(day.level) || 0)));
        tile.title = caption;
        tile.setAttribute("aria-label", caption);
        heatmap.append(tile);
      }
      const dates = element("div", null, "pg-progress-date-range");
      dates.append(element("span", date(data.heatmap[0].date)), element("span", date(data.heatmap.at(-1).date)));
      section.append(heatmap, dates);
    } else section.append(element("p", "Ainda não há dias para mostrar."));
    return section;
  }

  function periodsControl() {
    const group = element("div", null, "pg-progress-periods");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", "Período da evolução");
    for (const days of periods) {
      const item = button(days + "D", () => {
        if (days !== selected) { selected = days; load({ focusPeriod: true }); }
      });
      item.dataset.days = days;
      item.setAttribute("aria-pressed", String(days === selected));
      group.append(item);
    }
    return group;
  }

  function grouped(rows) {
    const stride = rows.length > 31 ? 7 : 1;
    const groups = [];
    for (let offset = 0; offset < rows.length; offset += stride) {
      const bucket = rows.slice(offset, offset + stride);
      const main = bucket.reduce((sum, row) => sum + Number(row.main_answered || 0), 0);
      const correct = bucket.reduce((sum, row) => sum + Number(row.main_correct || 0), 0);
      const explore = bucket.reduce((sum, row) => sum + Number(row.explore_answered || 0), 0);
      const first = date(bucket[0].date);
      const last = date(bucket.at(-1).date);
      groups.push({ main, correct, explore, accuracy: main ? bound(100 * correct / main) : null,
        label: first === last ? first : first + " a " + last });
    }
    return groups;
  }

  function svg(name, attributes) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  function seriesChart(groups) {
    const chart = svg("svg", { viewBox: "0 0 720 210", role: "img", "aria-label":
      "Volume de questões do Para Você e do Explorar em barras. Precisão do Para Você em linha, de 0 a 100 por cento." });
    const left = 48, right = 662, top = 18, baseline = 188, height = baseline - top;
    const maximum = Math.max(1, ...groups.map(group => group.main + group.explore));
    const step = (right - left) / groups.length;
    const points = [];
    for (const fraction of [0, 0.5, 1]) {
      const y = baseline - fraction * height;
      chart.append(svg("line", { x1: left, y1: y, x2: right, y2: y, class: "pg-chart-grid" }));
      const volume = svg("text", { x: left - 6, y: y + 4, "text-anchor": "end", class: "pg-chart-label" });
      volume.textContent = number(maximum * fraction);
      const accuracy = svg("text", { x: right + 6, y: y + 4, class: "pg-chart-label" });
      accuracy.textContent = number(100 * fraction) + "%";
      chart.append(volume, accuracy);
    }
    for (const [i, point] of groups.entries()) {
      const x = left + i * step + step / 2;
      const main = height * point.main / maximum;
      const explore = height * point.explore / maximum;
      const width = Math.min(18, step * 0.65);
      const group = svg("g", {});
      const label = svg("title", {});
      label.textContent = point.label + " · Para Você: " + number(point.main) + " · Explorar: " + number(point.explore) +
        " · Precisão: " + (point.accuracy === null ? "sem respostas" : number(point.accuracy) + "%");
      group.append(label,
        svg("rect", { x: x - width / 2, y: baseline - main, width, height: main, class: "pg-chart-main" }),
        svg("rect", { x: x - width / 2, y: baseline - main - explore, width, height: explore, class: "pg-chart-explore" }));
      chart.append(group);
      if (point.accuracy === null) continue;
      points.push([x, baseline - height * point.accuracy / 100]);
    }
    if (points.length) {
      chart.append(svg("polyline", { points: points.map(point => point.join(",")).join(" "), class: "pg-chart-accuracy" }));
      if (groups.length <= 31 || points.length === 1) {
        for (const [cx, cy] of points) chart.append(svg("circle", { cx, cy, r: 3, class: "pg-chart-dot" }));
      }
    }
    return chart;
  }

  function seriesTable(groups) {
    const details = element("details");
    details.append(element("summary", "Ver dados do gráfico"));
    const table = element("table", null, "pg-progress-table");
    const head = element("thead"), body = element("tbody"), header = element("tr");
    for (const name of ["Data", "Para Você", "Explorar", "Precisão"]) {
      const heading = element("th", name);
      heading.scope = "col";
      header.append(heading);
    }
    head.append(header);
    for (const point of groups) {
      const line = element("tr");
      for (const caption of [point.label, number(point.main), number(point.explore), point.accuracy === null ? "—" : number(point.accuracy) + "%"]) {
        line.append(element("td", caption));
      }
      body.append(line);
    }
    table.append(head, body);
    details.append(table);
    return details;
  }

  function evolution(data) {
    const section = block("Evolução temporal");
    const controls = periodsControl();
    section.append(controls);
    if (data.is_pro !== true) {
      locked(section, "series", "a evolução temporal");
      return section;
    }
    const rows = Array.isArray(data.timeline_series) ? data.timeline_series : [];
    const groups = grouped(rows);
    if (!groups.some(point => point.main || point.explore)) {
      section.append(element("p", "Sem respostas neste período. Papire algumas questões para preencher o gráfico."));
      return section;
    }
    const legend = element("ul", null, "pg-progress-legend");
    for (const [key, label] of [["main", "Para Você · volume"], ["explore", "Explorar · volume"], ["accuracy", "Para Você · precisão"]]) {
      const item = element("li", label);
      item.dataset.series = key;
      legend.append(item);
    }
    section.append(legend, seriesChart(groups), seriesTable(groups));
    return section;
  }

  function thermometer(data) {
    const section = block("Termômetro do edital");
    if (data.is_pro !== true) {
      locked(section, "bars", "o Termômetro e o Índice Sanduíche");
      return section;
    }
    const measure = data.edital_thermometer;
    if (measure?.total_nodes > 0) {
      const bars = element("div", null, "pg-progress-thermometer");
      for (const [key, label] of [["consolidated", "Consolidados"], ["focus_window", "Janela de Foco"], ["critical", "Ponto Crítico"], ["unseen", "Não Vistos"]]) {
        const row = metric(number(measure[key]), label);
        row.dataset.kind = key;
        const bar = element("meter");
        bar.max = Number(measure.total_nodes);
        bar.value = Number(measure[key] || 0);
        bar.setAttribute("aria-label", label + " de " + number(measure.total_nodes) + " tópicos");
        row.append(bar);
        bars.append(row);
      }
      section.append(element("p", number(measure.total_nodes) + " tópicos no edital", "pg-official-meta"), bars);
    } else section.append(element("p", "Escolha um edital para acompanhar seus tópicos."));
    const stats = data.sandwich_index;
    const sandwich = element("div", null, "pg-progress-sandwich");
    sandwich.append(element("h3", "Índice Sanduíche · 90 dias"));
    if (stats?.total_evaluated > 0) {
      sandwich.append(metric(number(bound(stats.recovery_rate_pct)) + "%", "Recuperação"),
        element("p", number(stats.recoveries) + " acertos após " + number(stats.total_evaluated) + " erros avaliados no mesmo tópico."));
    } else sandwich.append(element("p", "Ainda faltam respostas de validação para medir a recuperação."));
    section.append(sandwich);
    return section;
  }

  function badgeNames(value) {
    const display = badge => typeof badge === "string" ? badge : badge?.label || badge?.name || badge?.title || badge?.code;
    if (Array.isArray(value)) return value.map(display).filter(name => typeof name === "string" && name.trim());
    if (value && typeof value === "object") {
      return Object.entries(value).filter(([, badge]) => badge)
        .map(([name, badge]) => display(badge) || name).filter(name => typeof name === "string" && name.trim());
    }
    return [];
  }

  function disciplines(data) {
    const section = block("Radar por disciplina");
    if (data.is_pro !== true) {
      locked(section, "bars", "o Radar por disciplina");
    } else if (data.discipline_radar?.length) {
      const list = element("ul", null, "pg-progress-radar");
      for (const row of data.discipline_radar) {
        const item = element("li");
        const label = element("div", null, "pg-progress-radar-label");
        label.append(element("strong", row.name), element("span", row.answered ? number(bound(row.accuracy_pct)) + "%" : "Sem respostas"));
        const bar = element("meter");
        bar.min = 0;
        bar.max = 100;
        bar.value = bound(row.accuracy_pct);
        bar.setAttribute("aria-label", "Precisão no Para Você em " + row.name);
        item.append(label, bar, element("small", number(row.consolidated_nodes) + " de " + number(row.total_nodes) + " tópicos consolidados"));
        list.append(item);
      }
      section.append(list);
    } else section.append(element("p", "O radar aparece quando houver disciplinas no seu edital."));
    const point = data.is_pro === true ? data.bottleneck : null;
    if (point?.node_id) {
      const focus = element("aside", null, "pg-progress-focus");
      const link = element("a", "Revisar esse ponto", "mh-btn mh-btn--primary");
      const params = new URLSearchParams({ feed: "explore", topic: point.node_id });
      link.href = "reels.html?" + params;
      focus.append(element("h3", "Ponto para revisar"), element("p", point.node_name + " · " + point.discipline_name),
        element("small", number(point.lapses) + " lapsos registrados"), link);
      section.append(focus);
    }
    const badges = [...new Set(badgeNames(data.summary.unlocked_badges))];
    section.append(element("h3", "Conquistas"));
    if (!badges.length) section.append(element("p", "Seus selos vão aparecer aqui conforme você avança."));
    else {
      const grid = element("ul", null, "pg-progress-badges");
      for (const badge of badges) {
        const item = element("li", badge.replaceAll("_", " "));
        if (badge === data.summary.equipped_badge) item.append(element("small", "Equipado"));
        grid.append(item);
      }
      section.append(grid);
    }
    return section;
  }

  function render(data) {
    content.replaceChildren(consistency(data), evolution(data), thermometer(data), disciplines(data));
    share.hidden = false;
  }

  async function load({ focusPeriod = false, reset = false } = {}) {
    const id = ++requestId;
    const days = selected;
    stale = false;
    if (reset) { dashboard = null; content.replaceChildren(); share.hidden = true; }
    status.textContent = "Buscando suas estatísticas…";
    content.setAttribute("aria-busy", "true");
    try {
      const data = await analytics.load(days);
      if (id !== requestId) return;
      dashboard = data;
      render(data);
      status.textContent = "";
      if (focusPeriod) content.querySelector('[data-days="' + days + '"]')?.focus({ preventScroll: true });
    } catch (error) {
      if (id !== requestId) return;
      const auth = error.code === "AUTH_REQUIRED";
      if (auth) { dashboard = null; content.replaceChildren(); share.hidden = true; }
      status.textContent = auth ? "Entre na conta para acompanhar seu progresso." :
        "A conexão deu aquela travada igual site de inscrição no último dia. Tenta de novo.";
      status.append(" ", button(auth ? "Entrar na conta" : "Tentar de novo", auth ? window.mhSync.openPanel : () => load()));
    } finally { if (id === requestId) content.removeAttribute("aria-busy"); }
  }

  function shareImage(data) {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");
    const theme = getComputedStyle(document.documentElement);
    const token = key => theme.getPropertyValue(key).trim();
    const summary = data.summary;
    const series = Array.isArray(data.timeline_series) ? data.timeline_series.slice(-7) : [];
    const weekly = series.length === 7 ? grouped(series).reduce((sum, row) => sum + row.main + row.explore, 0) : summary.weekly_questions;
    const items = [
      [number(summary.streak_count) + " dias", "Ofensiva atual"],
      weekly == null ? [number(summary.lifetime_questions), "Questões no Para Você até hoje"] : [number(weekly), "Questões nos últimos 7 dias"],
      [number(bound(summary.overall_accuracy_pct)) + "%", "Precisão no Para Você"]
    ];
    const font = getComputedStyle(root).fontFamily;
    function text(value, size, weight, x, y, color = "--text-primary", width = 880) {
      ctx.fillStyle = token(color);
      ctx.font = weight + " " + size + "px " + font;
      ctx.fillText(value, x, y, width);
    }
    ctx.fillStyle = token("--surface-page");
    ctx.fillRect(0, 0, 1080, 1920);
    ctx.fillStyle = token("--action");
    ctx.fillRect(96, 125, 112, 12);
    text("PAPIRAGRAM", 42, 800, 96, 240, "--text-action");
    text("Minha evolução", 96, 800, 96, 385);
    for (const [i, [value, label]] of items.entries()) {
      const y = 635 + i * 345;
      text(value, 130, 800, 96, y);
      text(label, 44, 500, 96, y + 82, "--text-secondary");
      ctx.fillStyle = token("--border-subtle");
      ctx.fillRect(96, y + 145, 888, 3);
    }
    if (summary.equipped_badge) text(String(summary.equipped_badge).replaceAll("_", " "), 54, 700, 96, 1610, "--text-action");
    text("Papiro IA", 48, 700, 96, 1780, "--text-secondary");
    // A imagem precisa estar pronta antes de chamar o compartilhamento no mesmo gesto.
    const encoded = canvas.toDataURL("image/png").split(",")[1];
    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    return new File([bytes], "minha-evolucao-papiragram.png", { type: "image/png" });
  }

  share.addEventListener("click", async () => {
    if (!dashboard || share.disabled) return;
    share.disabled = true;
    try {
      const file = shareImage(dashboard);
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: "Minha evolução no Papiragram" }); return; }
        catch (error) { if (error.name === "AbortError") return; }
      }
      const url = URL.createObjectURL(file);
      const download = element("a");
      download.href = url;
      download.download = file.name;
      download.click();
      setTimeout(() => URL.revokeObjectURL(url), 15000);
      status.textContent = "Imagem de evolução pronta para compartilhar.";
    } catch (error) { status.textContent = "A imagem não ficou pronta. Tenta compartilhar de novo."; }
    finally { share.disabled = false; }
  });

  document.addEventListener("mh-auth-changed", () => load({ reset: true }));
  document.addEventListener("papiragram:analytics-invalidated", () => {
    if (document.hidden) stale = true;
    else load();
  });
  document.addEventListener("visibilitychange", () => { if (stale && !document.hidden) load(); });
  window.addEventListener("storage", event => {
    if (event.key !== "mh-sync-session") return;
    try {
      if (JSON.parse(event.oldValue)?.user_id !== JSON.parse(event.newValue)?.user_id) load({ reset: true });
    } catch (error) { load({ reset: true }); }
  });
  load();
})();
