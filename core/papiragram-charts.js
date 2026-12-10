(function (root) {
  "use strict";

  const doc = root.document;
  const el = (tag, text, className) => root.mhPapiragramUi.element(tag, text, className);
  const n = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const restrict = (value, min, max) => Math.min(max, Math.max(min, n(value)));
  const pct = value => restrict(value, 0, 100);
  const format = (value, decimals = 0) => n(value).toLocaleString("pt-BR", { maximumFractionDigits: decimals });
  const percent = value => format(pct(value), 1) + "%";
  const points = value => (n(value) > 0 ? "+" : "") + format(value, 1) + " pp";
  const isoDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const dayLabel = value => isoDate(value) ? value.slice(8, 10) + "/" + value.slice(5, 7) : "";
  const levelKeys = ["novo", "descoberta", "consolidacao", "dominado", "perito"];
  const levelLabels = ["Novo", "Descoberta", "Consolidação", "Dominado", "Perito"];
  const ns = "http://www.w3.org/2000/svg";
  let gradientId = 0;

  function svg(tag, attrs, ...children) {
    const node = doc.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
    if (children.length) node.append(...children);
    return node;
  }

  function chart(viewBox, label, attrs = {}, ...children) {
    return svg("svg", { viewBox, role: "img", "aria-label": label, ...attrs }, ...children);
  }

  function renderProficiencyBadge(level, { showLabel = false, size = 20 } = {}) {
    const index = Math.max(0, levelKeys.indexOf(level));
    const label = levelLabels[index];
    const dimension = restrict(size, 12, 56);
    const icon = chart("0 0 24 24", label, { width: dimension, height: dimension, class: "pg-proficiency-icon" },
      svg("circle", { cx: 12, cy: 12, r: 7, fill: index >= 3 ? "currentColor" : "none", stroke: "currentColor", "stroke-width": 1.5 }));
    if (index === 1 || index === 2) {
      icon.append(svg("path", { fill: "currentColor", d: index === 1
        ? "M12 12V5A7 7 0 0 1 19 12Z" : "M12 5A7 7 0 0 1 12 19Z" }));
    }
    if (index >= 3) icon.append(svg("path", {
      d: "m8.8 12 2.1 2.1 4.3-4.3", class: "pg-proficiency-check", fill: "none",
      "stroke-width": 1.5, "stroke-linecap": "round", "stroke-linejoin": "round"
    }));
    if (index === 4) icon.append(
      svg("circle", { cx: 12, cy: 12, r: 9.5, fill: "none", stroke: "currentColor", "stroke-width": 0.85 }),
      svg("circle", { cx: 12, cy: 12, r: 11.1, fill: "none", stroke: "currentColor", "stroke-width": 0.85 })
    );
    const badge = el("span", null, "pg-proficiency-badge");
    badge.dataset.level = levelKeys[index];
    badge.append(icon);
    if (showLabel) {
      icon.setAttribute("aria-hidden", "true");
      badge.append(el("span", label));
    }
    return badge;
  }

  function renderDonutGauge(value, { size = 140, strokeWidth = 9, label = "Precisão", sublabel = "", deltaPp, tone } = {}) {
    const valuePct = pct(value);
    const width = restrict(strokeWidth, 2, 18);
    const ring = el("div", null, "pg-analytics-gauge-ring");
    const circle = { cx: 60, cy: 60, r: 58 - width / 2, fill: "none", "stroke-width": width };
    const fill = svg("circle", {
      ...circle, pathLength: 100, "stroke-dasharray": "100 100", "stroke-dashoffset": 100 - valuePct,
      transform: "rotate(-90 60 60)", class: "pg-analytics-gauge-fill"
    });
    const image = chart("0 0 120 120", label + ", " + percent(valuePct), {
      width: restrict(size, 64, 220), height: restrict(size, 64, 220)
    }, svg("circle", { ...circle, class: "pg-analytics-track" }), fill);
    const result = el("div", null, "pg-analytics-gauge");
    if (["good", "mid", "bad"].includes(tone)) result.dataset.tone = tone;
    const valueEl = el("strong", percent(valuePct), "pg-analytics-gauge-value");
    valueEl.setAttribute("aria-hidden", "true");
    ring.append(image, valueEl);
    result.append(ring, el("strong", label));
    if (sublabel) result.append(el("small", sublabel));
    if (deltaPp != null) {
      const delta = el("span", points(deltaPp), "pg-analytics-delta");
      delta.dataset.tone = n(deltaPp) < 0 ? "bad" : n(deltaPp) > 0 ? "good" : "neutral";
      delta.setAttribute("aria-label", "Variação semanal de " + points(deltaPp));
      result.append(delta);
    }
    return result;
  }

  function renderActivityHeatmap(dailySeries, { weeks = 12, highlightDays = weeks * 7 } = {}) {
    const cols = Math.floor(restrict(weeks, 1, 12));
    const days = (Array.isArray(dailySeries) ? dailySeries : []).filter(day => isoDate(day?.date));
    const dates = new Map(days.map(day => [day.date, day]));
    const last = days.at(-1)?.date;
    const lastDate = last ? new Date(last + "T00:00:00Z") : null;
    const result = el("div", null, "pg-analytics-heatmap");
    if (!lastDate || !Number.isFinite(lastDate.getTime())) {
      result.append(el("p", "Seu ritmo aparece aqui assim que você estudar."));
      return result;
    }
    const dayMs = 86_400_000;
    const sunday = lastDate.getTime() + ((7 - lastDate.getUTCDay()) % 7) * dayMs;
    const monday = sunday - (cols * 7 - 1) * dayMs;
    const label = el("p", "", "pg-analytics-heatmap-caption");
    label.setAttribute("aria-live", "polite");
    const grid = el("div", null, "pg-analytics-heatmap-grid");
    grid.style.gridTemplateColumns = "auto repeat(" + cols + ", minmax(var(--control-md), 1fr))";
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", "Mapa de atividade de " + cols + " semanas");
    let selected = null;
    function select(cell) {
      selected?.setAttribute("aria-pressed", "false");
      selected = cell;
      cell.setAttribute("aria-pressed", "true");
      label.textContent = cell.getAttribute("aria-label");
    }
    ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].forEach((weekDay, row) => {
      grid.append(el("span", weekDay, "pg-analytics-heatmap-weekday"));
      for (let col = 0; col < cols; col++) {
        const time = monday + (col * 7 + row) * dayMs;
        const date = new Date(time).toISOString().slice(0, 10);
        const day = dates.get(date);
        if (!day) {
          grid.append(el("span", null, "pg-analytics-heatmap-blank"));
          continue;
        }
        const cell = el("button", null, "pg-analytics-heatmap-cell");
        cell.type = "button";
        cell.dataset.intensity = String(Math.floor(restrict(day.intensity, 0, 4)));
        cell.classList.toggle("is-outside", time <= lastDate.getTime() - highlightDays * dayMs);
        const total = Math.max(0, n(day.questions_answered));
        const caption = dayLabel(date) + " · " + format(total) + (total === 1 ? " questão" : " questões") + " · " + percent(day.accuracy_pct) + " de acerto";
        cell.title = caption;
        cell.setAttribute("aria-label", caption);
        cell.setAttribute("aria-pressed", "false");
        cell.addEventListener("click", () => select(cell));
        grid.append(cell);
        if (date === last) select(cell);
      }
    });
    const scroll = el("div", null, "pg-analytics-heatmap-scroll");
    scroll.setAttribute("aria-label", "Role para ver outras semanas");
    scroll.tabIndex = 0;
    scroll.append(grid);
    result.append(scroll, label);
    root.requestAnimationFrame?.(() => { if (scroll.isConnected) scroll.scrollLeft = scroll.scrollWidth; });
    return result;
  }

  function renderTrendSparkline(dailySeries, { days = 14, targetPct = 80 } = {}) {
    const series = (Array.isArray(dailySeries) ? dailySeries : []).slice(-Math.max(1, Math.floor(n(days)))).filter(day => day);
    const data = series.map((day, index) => ({ day, index })).filter(({ day }) => n(day.questions_answered) > 0);
    if (data.length < 2) return el("p", "Responda questões em dois dias para traçar sua curva.", "pg-analytics-empty");
    const x = index => 8 + 304 * index / (series.length - 1);
    const y = value => 86 - 0.78 * pct(value);
    const pairs = data.map(({ day, index }) => [x(index), y(day.accuracy_pct)]);
    const first = pairs[0];
    const last = pairs.at(-1);
    let line = "M " + first.join(" ");
    for (let i = 1; i < pairs.length; i++) {
      const [a, b] = pairs[i - 1];
      const [c, d] = pairs[i];
      const mid = (a + c) / 2;
      line += " C " + [mid, b, mid, d, c, d].join(" ");
    }
    const target = y(targetPct);
    const id = "pg-trend-gradient-" + ++gradientId;
    const label = "Curva de acertos. Último dia: " + percent(data.at(-1).day.accuracy_pct) + ". Meta: " + percent(targetPct);
    return chart("0 0 320 96", label, { class: "pg-analytics-sparkline" },
      svg("defs", {}, svg("linearGradient", { id, x1: 0, x2: 0, y1: 0, y2: 1 },
        svg("stop", { offset: 0, class: "pg-analytics-gradient-start" }),
        svg("stop", { offset: 1, class: "pg-analytics-gradient-end" }))),
      svg("path", { d: line + " L " + last[0] + " 88 L " + first[0] + " 88 Z", fill: "url(#" + id + ")" }),
      svg("line", { x1: 8, x2: 312, y1: target, y2: target, class: "pg-analytics-target" }),
      svg("path", { d: line, fill: "none", class: "pg-analytics-trend-line" }),
      svg("circle", { cx: last[0], cy: last[1], r: 4, class: "pg-analytics-trend-dot" })
    );
  }

  function renderDualProgressBar({ coveragePct, accuracyPct, targetPct = 80 } = {}) {
    const accuracy = pct(accuracyPct);
    const state = accuracy >= 80 ? "Na meta" : accuracy >= 65 ? "Atenção" : "Em risco";
    const box = el("div", null, "pg-analytics-dual");
    box.dataset.tone = accuracy >= 80 ? "good" : accuracy >= 65 ? "mid" : "bad";
    box.append(
      chart("0 0 100 12", "Cobertura " + percent(coveragePct) + ", acerto " + percent(accuracy) + ", meta " + percent(targetPct),
        { preserveAspectRatio: "none", class: "pg-analytics-dual-svg" },
        svg("rect", { y: 1, width: 100, height: 4, class: "pg-analytics-bar-track" }),
        svg("rect", { y: 1, width: pct(coveragePct), height: 4, class: "pg-analytics-bar-coverage" }),
        svg("rect", { y: 7, width: 100, height: 4, class: "pg-analytics-bar-track" }),
        svg("rect", { y: 7, width: accuracy, height: 4, class: "pg-analytics-bar-accuracy" }),
        svg("line", { x1: pct(targetPct), x2: pct(targetPct), y1: 6, y2: 12, class: "pg-analytics-cutoff" })
      ),
      el("small", "Cobertura " + percent(coveragePct) + (accuracyPct == null ? " · Sem respostas" : " · Acerto " + percent(accuracy) + " · " + state))
    );
    return box;
  }

  function renderSpeedAccuracyBars(speedProfile = {}) {
    const bands = [
      { key: "fast", label: "Rápido · < 6 s" },
      { key: "ideal", label: "Ideal · 6 a 50 s" },
      { key: "slow", label: "Lento · > 50 s" }
    ].map(band => ({ ...band, count: Math.max(0, n(speedProfile?.[band.key]?.count)), accuracy: pct(speedProfile?.[band.key]?.accuracy_pct) }));
    const box = el("div", null, "pg-analytics-speed");
    const total = bands.reduce((sum, band) => sum + band.count, 0);
    if (total < 5) {
      box.append(el("p", "Coletando amostra (" + format(total) + "/5)", "pg-analytics-empty"));
      return box;
    }
    const peak = Math.max(1, ...bands.map(band => band.count));
    for (const band of bands) {
      const row = el("div", null, "pg-analytics-speed-row");
      row.append(el("span", band.label), el("strong", format(band.count) + " · " + (band.count ? percent(band.accuracy) : "Sem amostra")),
        chart("0 0 100 7", "Volume de respostas, " + format(band.count), { preserveAspectRatio: "none", class: "pg-analytics-speed-svg" },
          svg("rect", { width: 100, height: 7, class: "pg-analytics-bar-track" }),
          svg("rect", { width: 100 * band.count / peak, height: 7, class: "pg-analytics-bar-coverage" })
        ));
      box.append(row);
    }
    const [fast, ideal, slow] = bands;
    let note = "Seu tempo e seu acerto ainda estão formando um padrão.";
    if (ideal.count && fast.count && fast.accuracy < ideal.accuracy) note = "Sua precisão cai quando você responde rápido.";
    else if (ideal.count && slow.count && slow.accuracy < ideal.accuracy) note = "Nas respostas mais lentas, seu acerto cai.";
    else if (ideal.count && ideal.accuracy >= Math.max(fast.accuracy, slow.accuracy)) note = "Entre 6 e 50 segundos, você acerta mais.";
    box.append(el("small", note));
    return box;
  }

  function renderTopicMasteryPill(topicStats) {
    const analytics = root.Papiragram?.analytics;
    const bar = el("span", null, "pg-topic-mastery-bar");
    const fill = el("span");
    const value = pct(analytics?.getNextLevelProgress(topicStats));
    fill.style.inlineSize = value + "%";
    bar.append(fill);
    const pill = el("span", null, "pg-topic-mastery-pill");
    const hint = analytics?.getNextLevelHint(topicStats);
    if (hint) pill.title = hint;
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", "Avanço rumo ao próximo nível " + percent(value));
    pill.append(renderProficiencyBadge(topicStats?.proficiency_level, { showLabel: true, size: 15 }), bar);
    return pill;
  }

  const charts = Object.freeze({
    renderProficiencyBadge, renderDonutGauge, renderActivityHeatmap, renderTrendSparkline, renderDualProgressBar,
    renderSpeedAccuracyBars, renderTopicMasteryPill, format, percent, points
  });
  if (typeof module === "object" && module.exports) module.exports = charts;
  else root.Papiragram = Object.assign(root.Papiragram || {}, { charts });
})(typeof window !== "undefined" ? window : globalThis);
