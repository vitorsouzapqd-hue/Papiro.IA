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
  const date = value => /^\d{4}-\d{2}-\d{2}/.test(value ?? "") ? value.slice(8, 10) + "/" + value.slice(5, 7) : "-";
  const bound = value => Math.min(100, Math.max(0, Number(value) || 0));
  const BADGE_LABELS = {
    questions: "Questões resolvidas",
    carousels: "Carrosséis estudados",
    streak: "Dias de ofensiva",
    accuracy: "Precisão de mestre",
    sandwich: "Recuperação sanduíche",
    leagues: "Disputa de ligas",
    ligas: "Disputa de ligas",
    xp: "Experiência acumulada",
    volume: "Ritmo de papiro"
  };
  let selected = 30;
  let dashboard;
  let requestId = 0;
  let stale = false;

  function iconSvg(kind) {
    const map = {
      flame: [["path", { d: "M14.2 2.1c.3 3.1 1.9 5 3.7 7.2 1.5 1.9 2.6 3.7 2.6 6.1a8.5 8.5 0 0 1-17 0c0-2.6 1.1-5 3.3-7.1-.2 2 .5 3.2 1.4 3.9.3-3.6 2.4-7 6-10.1Z" }]],
      spark: [["path", { d: "M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.2 2.2m8.4 8.4 2.2 2.2M5.6 18.4l2.2-2.2m8.4-8.4 2.2-2.2" }], ["circle", { cx: 12, cy: 12, r: 3 }]],
      shield: [["path", { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" }]],
      award: [["circle", { cx: 12, cy: 8, r: 6 }], ["path", { d: "M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" }]],
      chart: [["path", { d: "M3 3v18h18" }], ["path", { d: "M18 17V9" }], ["path", { d: "M13 17V5" }], ["path", { d: "M8 17v-3" }]],
      target: [["circle", { cx: 12, cy: 12, r: 9 }], ["circle", { cx: 12, cy: 12, r: 5 }], ["circle", { cx: 12, cy: 12, r: 1.5 }]],
      radar: [["path", { d: "M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4" }]],
      chevron: [["path", { d: "m6 9 6 6 6-6" }]]
    };
    const size = kind === "award" ? 14 : 16;
    const node = svg("svg", { viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" });
    for (const [tag, attrs] of (map[kind] || map.chart)) node.append(svg(tag, attrs));
    return node;
  }

  function meterBar(value, max = 100, tone = "", ariaLabel = "") {
    const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((Number(value || 0) * 100) / Number(max)))) : 0;
    const track = element("div", null, "pg-meter-track");
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", String(max));
    track.setAttribute("aria-valuenow", String(Number(value || 0)));
    if (ariaLabel) track.setAttribute("aria-label", ariaLabel);
    const fill = element("div", null, "pg-meter-fill" + (tone ? " " + tone : ""));
    fill.style.width = pct + "%";
    track.append(fill);
    return track;
  }

  function block(title, description, rightControl = null) {
    const section = element("section", null, "pg-progress-section");
    const head = element("div", null, "pg-progress-sec-head");
    const copy = element("div", null, "pg-progress-sec-title");
    copy.append(element("h2", title));
    if (description) copy.append(element("p", description));
    head.append(copy);
    if (rightControl) head.append(rightControl);
    section.append(head);
    return section;
  }

  function kpi(value, label, iconKind, iconTone) {
    const item = element("div", null, "pg-kpi-item");
    if (iconKind) {
      const ico = element("span", null, "pg-kpi-icon" + (iconTone ? " " + iconTone : ""));
      ico.append(iconSvg(iconKind));
      item.append(ico);
    }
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
    pane.append(element("h2", "Calibração do seu Raio-X"),
      element("p", "Faltam " + number(remaining) + (remaining === 1 ? " questão" : " questões") + " para fechar o primeiro lote."),
      meterBar(10 - remaining, 10, "", "Questões respondidas na calibração"));
    return pane;
  }

  function statusPill(value, label, iconKind, iconClass) {
    const item = element("div", null, "pg-status-pill");
    const ico = element("span", null, "pg-kpi-icon" + (iconClass ? " " + iconClass : ""));
    ico.append(iconSvg(iconKind));
    const copy = element("div", null, "pg-status-pill-copy");
    copy.append(element("strong", value), element("span", label));
    item.append(ico, copy);
    return item;
  }

  function consistency(data) {
    const summary = data.summary;
    const section = block("Ofensiva e consistência", "Sua frequência nos últimos 60 dias.");
    section.classList.add("is-flame-hero");

    const streakCount = Number(summary.streak_count || 0);
    const hero = element("div", null, "pg-streak-hero");
    const emblem = element("span", null, "pg-streak-emblem");
    const flameSvg = svg("svg", { viewBox: "0 0 24 24", width: 28, height: 28, fill: "currentColor", "aria-hidden": "true" });
    flameSvg.append(svg("path", { d: "M14.2 2.1c.3 3.1 1.9 5 3.7 7.2 1.5 1.9 2.6 3.7 2.6 6.1a8.5 8.5 0 0 1-17 0c0-2.6 1.1-5 3.3-7.1-.2 2 .5 3.2 1.4 3.9.3-3.6 2.4-7 6-10.1Z" }));
    emblem.append(flameSvg);
    const heroCopy = element("div", null, "pg-streak-hero-copy");
    heroCopy.append(
      element("strong", number(streakCount) + (streakCount === 1 ? " dia seguido" : " dias seguidos")),
      element("span", "Constância diária de estudo ativo")
    );
    hero.append(emblem, heroCopy);

    const pills = element("div", null, "pg-streak-pills");
    pills.append(
      statusPill(number(summary.freeze_fragments), "Fragmentos de gelo", "spark", "is-spark"),
      statusPill(number(summary.streak_freeze_count), "Escudos ativos", "shield", "is-shield")
    );
    section.append(hero, pills);

    if (summary.is_calibrating) section.append(calibration(summary));
    if (data.is_pro !== true) {
      locked(section, "heat", "o heatmap");
    } else if (Array.isArray(data.heatmap) && data.heatmap.length) {
      const wk = element("div", null, "pg-heat-weekdays");
      wk.setAttribute("aria-hidden", "true");
      for (const letter of ["S", "T", "Q", "Q", "S", "S", "D"]) wk.append(element("span", letter));

      const inspect = element("div", "Toque ou passe o mouse em um dia para ver detalhes", "pg-heat-inspect");
      const heatmap = element("ul", null, "pg-progress-heatmap");
      heatmap.setAttribute("aria-label", "Questões respondidas por dia nos últimos 60 dias");
      for (const day of data.heatmap) {
        const qCount = number(day.questions);
        const caption = date(day.date) + " · " + qCount + (Number(day.questions) === 1 ? " questão" : " questões");
        const tile = element("li", null, "pg-progress-day");
        tile.dataset.level = String(Math.max(0, Math.min(4, Math.trunc(day.level) || 0)));
        tile.title = caption;
        tile.tabIndex = 0;
        tile.setAttribute("aria-label", caption);
        const showDay = () => { inspect.textContent = caption; };
        tile.addEventListener("mouseenter", showDay);
        tile.addEventListener("focus", showDay);
        tile.addEventListener("click", showDay);
        heatmap.append(tile);
      }
      const dates = element("div", null, "pg-progress-date-range");
      const leg = element("div", null, "pg-progress-heat-legend");
      leg.append(document.createTextNode("Menos "));
      for (let lvl = 0; lvl <= 4; lvl++) {
        const dot = element("span");
        dot.dataset.level = String(lvl);
        leg.append(dot);
      }
      leg.append(document.createTextNode(" Mais"));
      dates.append(element("span", date(data.heatmap[0].date) + " a " + date(data.heatmap.at(-1).date)), leg);
      section.append(wk, heatmap, inspect, dates);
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

  function smoothPath(coords) {
    if (!coords.length) return "";
    if (coords.length === 1) return "M " + coords[0][0] + " " + coords[0][1];
    let d = "M " + coords[0][0].toFixed(1) + " " + coords[0][1].toFixed(1);
    for (let i = 0; i < coords.length - 1; i++) {
      const [x0, y0] = coords[i];
      const [x1, y1] = coords[i + 1];
      const cx = ((x0 + x1) / 2).toFixed(1);
      d += " C " + cx + " " + y0.toFixed(1) + ", " + cx + " " + y1.toFixed(1) + ", " + x1.toFixed(1) + " " + y1.toFixed(1);
    }
    return d;
  }

  function seriesChart(groups, emptyGhost = false) {
    const chart = svg("svg", { viewBox: "0 0 720 226", role: "img", "aria-label":
      emptyGhost
        ? "Prévia da curva de evolução temporal"
        : "Curva suavizada de volume e precisão no período." });
    const defs = svg("defs", {});
    const grad = svg("linearGradient", { id: "pg-evo-grad", x1: "0", y1: "0", x2: "0", y2: "1" });
    grad.append(
      svg("stop", { offset: "0%", "stop-color": "var(--ig-verified)", "stop-opacity": "0.38" }),
      svg("stop", { offset: "100%", "stop-color": "var(--ig-verified)", "stop-opacity": "0.02" })
    );
    defs.append(grad);
    chart.append(defs);

    const left = 48, right = 662, top = 16, baseline = 188, height = baseline - top;
    const maximum = Math.max(1, ...groups.map(group => group.main + group.explore));
    for (const fraction of [0, 0.5, 1]) {
      const y = baseline - fraction * height;
      chart.append(svg("line", { x1: left, y1: y, x2: right, y2: y, class: "pg-chart-grid" }));
      if (!emptyGhost) {
        const volume = svg("text", { x: left - 6, y: y + 4, "text-anchor": "end", class: "pg-chart-label" });
        volume.textContent = number(maximum * fraction);
        const accuracy = svg("text", { x: right + 6, y: y + 4, class: "pg-chart-label" });
        accuracy.textContent = number(100 * fraction) + "%";
        chart.append(volume, accuracy);
      }
    }

    if (emptyGhost) {
      const ghostPts = [[left, baseline - 22], [left + 140, baseline - 55], [left + 290, baseline - 38], [left + 440, baseline - 92], [right, baseline - 120]];
      chart.append(svg("path", { d: smoothPath(ghostPts), class: "pg-chart-ghost" }));
      return chart;
    }

    const step = (right - left) / groups.length;
    const volumeCoords = [];
    const accPoints = [];
    for (const [i, point] of groups.entries()) {
      const x = left + i * step + step / 2;
      const total = point.main + point.explore;
      const y = baseline - (height * total) / maximum;
      volumeCoords.push([x, y]);
      if (point.accuracy !== null) accPoints.push([x, baseline - (height * point.accuracy) / 100]);
    }
    if (volumeCoords.length) {
      const curve = smoothPath(volumeCoords);
      const areaD = curve + " L " + volumeCoords.at(-1)[0].toFixed(1) + " " + baseline + " L " + volumeCoords[0][0].toFixed(1) + " " + baseline + " Z";
      chart.append(svg("path", { d: areaD, class: "pg-chart-area" }), svg("path", { d: curve, class: "pg-chart-curve" }));
    }
    if (accPoints.length) {
      chart.append(svg("path", { d: smoothPath(accPoints), class: "pg-chart-accuracy" }));
      if (groups.length <= 31 || accPoints.length === 1) {
        for (const [cx, cy] of accPoints) chart.append(svg("circle", { cx, cy, r: 4, class: "pg-chart-dot" }));
      }
    }
    if (groups.length) {
      const startLbl = svg("text", { x: left, y: baseline + 24, "text-anchor": "start", class: "pg-chart-label" });
      startLbl.textContent = groups[0].label;
      const endLbl = svg("text", { x: right, y: baseline + 24, "text-anchor": "end", class: "pg-chart-label" });
      endLbl.textContent = groups.at(-1).label;
      chart.append(startLbl, endLbl);
    }
    return chart;
  }

  function seriesTable(groups) {
    const active = groups.filter(point => point.main > 0 || point.explore > 0);
    const details = element("details", null, "pg-progress-details");
    const summary = element("summary", "Ver dados detalhados (" + number(active.length) + ")");
    summary.append(iconSvg("chevron"));
    details.append(summary);
    const table = element("table", null, "pg-progress-table");
    const head = element("thead"), body = element("tbody"), header = element("tr");
    for (const name of ["Data", "Para Você", "Feed Personalizado", "Precisão"]) {
      const heading = element("th", name);
      heading.scope = "col";
      header.append(heading);
    }
    head.append(header);
    for (const point of active) {
      const line = element("tr");
      for (const caption of [point.label, number(point.main), number(point.explore), point.accuracy === null ? "-" : number(point.accuracy) + "%"]) {
        line.append(element("td", caption));
      }
      body.append(line);
    }
    table.append(head, body);
    details.append(table);
    return details;
  }

  function evolution(data) {
    const controls = periodsControl();
    const section = block("Evolução temporal", "Questões e precisão no período.", controls);
    if (data.is_pro !== true) {
      locked(section, "series", "a evolução temporal");
      return section;
    }
    const rows = Array.isArray(data.timeline_series) ? data.timeline_series : [];
    const groups = grouped(rows);
    const activeGroups = groups.filter(point => point.main > 0 || point.explore > 0);
    if (!activeGroups.length) {
      const emptyWrap = element("div", null, "pg-chart-empty-wrap");
      emptyWrap.append(
        seriesChart([{ label: "", main: 0, explore: 0, accuracy: null }], true),
        element("span", "Complete seu 1º lote para traçar sua curva", "pg-chart-empty-pill")
      );
      section.append(emptyWrap);
      return section;
    }
    const totalMain = activeGroups.reduce((s, p) => s + p.main, 0);
    const totalCorrect = activeGroups.reduce((s, p) => s + p.correct, 0);
    const totalExplore = activeGroups.reduce((s, p) => s + p.explore, 0);
    const summaryStrip = element("div", null, "pg-evo-summary");
    const st1 = element("div", null, "pg-evo-stat");
    st1.append(element("strong", number(totalMain + totalExplore)), element("span", "Questões no período"));
    const st2 = element("div", null, "pg-evo-stat");
    st2.append(element("strong", totalMain > 0 ? number(bound((100 * totalCorrect) / totalMain)) + "%" : "-"), element("span", "Precisão no Para Você"));
    summaryStrip.append(st1, st2);
    const firstActiveIdx = groups.findIndex(p => p.main > 0 || p.explore > 0);
    const chartGroups = groups.length > 7 && firstActiveIdx >= groups.length - 5 ? groups.slice(-7) : groups;
    const legend = element("ul", null, "pg-progress-legend");
    for (const [key, label] of [["main", "Para Você · volume"], ["explore", "Feed Personalizado · volume"], ["accuracy", "Para Você · precisão"]]) {
      const item = element("li", label);
      item.dataset.series = key;
      legend.append(item);
    }
    section.append(summaryStrip, legend, seriesChart(chartGroups));
    if (chartGroups.length !== groups.length) {
      section.append(element("span", "Janela recente dos últimos 7 dias com atividade.", "pg-chart-caption"));
    }
    section.append(seriesTable(groups));
    return section;
  }

  function thermometer(data) {
    const measure = data.edital_thermometer;
    const section = block("Termômetro do edital",
      measure?.total_nodes > 0 ? number(measure.total_nodes) + " tópicos mapeados no edital" : "Distribuição por nível de fixação.");
    if (data.is_pro !== true) {
      locked(section, "bars", "o Termômetro e a Recuperação");
      return section;
    }
    if (measure?.total_nodes > 0) {
      const bar = element("div", null, "pg-thermo-bar");
      const legend = element("div", null, "pg-thermo-legend");
      for (const [key, label] of [
        ["consolidated", "Consolidados"],
        ["focus_window", "Janela de Foco"],
        ["critical", "Ponto Crítico"],
        ["unseen", "Não Vistos"]
      ]) {
        const count = Number(measure[key] || 0);
        const pct = (count * 100) / measure.total_nodes;
        if (pct > 0) {
          const seg = element("div", null, "pg-thermo-seg");
          seg.dataset.kind = key;
          seg.style.width = pct.toFixed(1) + "%";
          seg.title = label + ": " + number(count);
          bar.append(seg);
        }
        const item = element("div", null, "pg-thermo-item");
        const left = element("span", null, "pg-thermo-name");
        const dot = element("span", null, "pg-thermo-dot");
        dot.dataset.kind = key;
        left.append(dot, document.createTextNode(label));
        item.append(left, element("strong", number(count)));
        legend.append(item);
      }
      section.append(bar, legend);
      const studyLink = element("a", "Estudar tópico em foco agora →", "ig-demo-btn");
      studyLink.href = window.PAPIRAGRAM_LOCAL_ONBOARDING ? "reels.html?teste-onboarding=1&retomar=1" : "reels.html";
      section.append(studyLink);
    } else section.append(element("p", "Escolha um edital para acompanhar seus tópicos."));
    const stats = data.sandwich_index;
    const sandwich = element("div", null, "pg-sandwich-row");
    const swLeft = element("div", null, "pg-sandwich-left");
    const swIco = element("span", null, "pg-sandwich-ico");
    swIco.append(iconSvg("target"));
    const swCopy = element("div", null, "pg-sandwich-copy");
    swCopy.append(
      element("span", "Recuperação pós-erro (Sanduíche)"),
      element("small", stats?.total_evaluated > 0
        ? number(stats.recoveries) + " acertos na validação após " + number(stats.total_evaluated) + " erros."
        : "Ainda faltam validações para medir a recuperação.")
    );
    swLeft.append(swIco, swCopy);
    sandwich.append(swLeft, element("strong", stats?.total_evaluated > 0 ? number(bound(stats.recovery_rate_pct)) + "%" : "-"));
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
    const section = block("Radar por disciplina", "Desempenho e tópicos consolidados por matéria.");
    if (data.is_pro !== true) {
      locked(section, "bars", "o Radar por disciplina");
    } else if (data.discipline_radar?.length) {
      const list = element("ul", null, "pg-progress-radar");
      for (const row of data.discipline_radar) {
        const item = element("li");
        const label = element("div", null, "pg-progress-radar-label");
        label.append(element("strong", row.name), element("span", row.answered ? number(bound(row.accuracy_pct)) + "%" : "Sem respostas"));
        const tone = row.answered && row.accuracy_pct < 60 ? "is-err" : row.accuracy_pct >= 75 ? "is-ok" : "";
        item.append(label, meterBar(bound(row.accuracy_pct), 100, tone, "Precisão no Para Você em " + row.name),
          element("small", number(row.consolidated_nodes) + " de " + number(row.total_nodes) + " tópicos consolidados"));
        list.append(item);
      }
      section.append(list);
    } else section.append(element("p", "O radar aparece quando houver disciplinas no seu edital."));
    const point = data.is_pro === true ? data.bottleneck : null;
    if (point?.node_id) {
      const focus = element("aside", null, "pg-progress-focus");
      const copy = element("div", null, "pg-progress-focus-copy");
      copy.append(element("span", "Gargalo prioritário"), element("strong", point.node_name + " · " + point.discipline_name),
        element("small", point.lapses === 1 ? "1 erro acumulado neste tópico" : number(point.lapses) + " erros acumulados neste tópico"));
      const link = element("a", "Revisar agora", "ig-demo-btn");
      const params = new URLSearchParams({ feed: "explore", topic: point.node_id });
      if (window.PAPIRAGRAM_LOCAL_ONBOARDING) {
        params.set("teste-onboarding", "1");
        params.set("retomar", "1");
      }
      link.href = "reels.html?" + params;
      focus.append(copy, link);
      section.append(focus);
    }
    const badges = [...new Set(badgeNames(data.summary.unlocked_badges))];
    const achHead = element("div", null, "pg-progress-sec-head");
    achHead.append(element("h3", "Conquistas"));
    if (data.summary.total_xp != null && window.mhPapiragramUi?.computeLevel) {
      const lvl = window.mhPapiragramUi.computeLevel(data.summary.total_xp);
      achHead.append(element("span", "Nível " + number(lvl.level) + " · " + lvl.phase, "pg-badge-lvl"));
    }
    section.append(achHead);
    if (!badges.length) section.append(element("p", "Seus selos vão aparecer aqui conforme você avança."));
    else {
      const grid = element("ul", null, "pg-progress-badges");
      for (const raw of badges) {
        const match = String(raw).trim().match(/^([a-zA-Z0-9_]+?)[\s_-]+(\d+)$/);
        const family = (match ? match[1] : String(raw).trim()).toLowerCase();
        const level = match ? match[2] : "";
        const label = BADGE_LABELS[family] || family.replaceAll("_", " ");
        const item = element("li");
        item.append(iconSvg("award"), element("span", label));
        if (level) item.append(element("span", "Nv. " + level, "pg-badge-lvl"));
        if (raw === data.summary.equipped_badge) item.append(element("small", "Equipado"));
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
      if (auth) { dashboard = null; share.hidden = true; }
      status.textContent = "";
      const empty = element("section", null, "pg-empty-panel");
      const ring = element("div", null, "pg-empty-panel-ring");
      const inner = element("div", null, "pg-empty-panel-in");
      inner.append(iconSvg(auth ? "target" : "chart"));
      ring.append(inner);
      const cta = element("button", auth ? "Entrar na conta" : "Tentar de novo", "ig-demo-btn");
      cta.type = "button";
      cta.addEventListener("click", auth ? window.mhSync.openPanel : () => load());
      empty.append(ring, element("h2", auth ? "Entre para ver seu Raio-X" : "A conexão deu uma travada"),
        element("p", auth ? "Sua conta guarda o edital, a ofensiva e toda a evolução dos seus estudos." : "Tente recarregar suas estatísticas agora."), cta);
      content.replaceChildren(empty);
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
  window.mhPapiragramUi.bindSubpageChrome?.();
  load();
})();
