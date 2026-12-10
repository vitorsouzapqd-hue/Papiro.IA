(function (root) {
  "use strict";

  const host = typeof document !== "undefined" ? document.getElementById("pg-progress") : null;
  if (!host && typeof module === "object" && module.exports) {
    module.exports = { version: 3 };
    return;
  }
  if (!host) return;

  const pg = root.Papiragram || {};
  const api = root.mhPapiragramApi;
  const ui = root.mhPapiragramUi;
  const analytics = root.mhPapiragramAnalytics;
  const content = document.getElementById("pg-progress-content");
  const statusEl = document.getElementById("pg-progress-status");
  const shareBtn = document.getElementById("pg-share-progress");

  const PERIODS = [7, 30, 90, 365];
  const STATUS_LABELS = {
    consolidated: "Consolidado",
    in_focus: "Em Foco",
    critical: "Ponto Crítico",
    unseen: "Não Visto"
  };

  let days = 30;
  let metric = "main";
  let lastData = null;

  const number = v => Number(v ?? 0).toLocaleString("pt-BR");
  const pctText = v => number(Math.round(Number(v) || 0)) + "%";
  const levelInfo = xp => pg.levelFromXp ? pg.levelFromXp(xp) : { level: 1, currentXp: Number(xp) || 0, nextLevelXp: 150, pct: 0 };
  const fluencyText = ms => pg.fluencyLabel ? pg.fluencyLabel(ms) : "Seguro";

  const el = pg.el || ((tag, text, cls) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = String(text);
    if (cls) node.className = cls;
    return node;
  });

  function svgEl(tag, attrs = {}, children = []) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    children.forEach(c => node.append(c));
    return node;
  }

  function block(title, subtitle) {
    const sec = el("section", null, "pg-progress-card");
    const head = el("div", null, "pg-progress-head");
    head.append(el("h2", title));
    if (subtitle) head.append(el("p", subtitle));
    sec.append(head);
    return sec;
  }

  function renderSharePng(data) {
    const id = data.identity || {};
    const summary = data.summary || {};
    const thermo = data.edital_thermometer || {};
    const cog = data.cognitive_quality || {};
    const lvl = levelInfo(id.total_xp ?? summary.total_xp ?? 0);

    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cs = getComputedStyle(document.documentElement);
    const tok = (name, fb) => (cs.getPropertyValue(name) || "").trim() || fb;
    const cBg = tok("--ig-bg", tok("--bg", ""));
    const cCard = tok("--ig-card", tok("--card", cBg));
    const cFg = tok("--ig-text", tok("--fg", ""));
    const cMuted = tok("--ig-text-muted", tok("--muted", cFg));
    const cAccent = tok("--ig-verified", tok("--accent", cFg));

    const bg = ctx.createLinearGradient(0, 0, 960, 540);
    bg.addColorStop(0, cBg);
    bg.addColorStop(1, cCard);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 960, 540);

    ctx.fillStyle = cFg;
    ctx.font = "700 34px sans-serif";
    ctx.fillText("Papiragram · Papiro IA", 56, 76);

    ctx.fillStyle = cMuted;
    ctx.font = "500 22px sans-serif";
    ctx.fillText(id.active_exam_name || "Raio-X de Estudos", 56, 114);

    const cards = [
      ["Nível Geral", "Nv. " + lvl.level, number(id.total_xp ?? summary.total_xp ?? 0) + " XP"],
      ["Ofensiva", number(id.streak_count ?? summary.streak_count ?? 0) + " dias", "Meta " + number(id.daily_goal || 15) + "/dia"],
      ["Consolidados", number(thermo.consolidated || 0) + "/" + number(thermo.total_nodes || 0), "Termômetro do edital"],
      ["Sanduíche", pctText(cog.sandwich_rate_pct ?? data.sandwich_index?.recovery_rate_pct ?? 0), fluencyText(cog.avg_correct_response_ms)]
    ];

    cards.forEach(([label, val, sub], idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 56 + col * 432;
      const y = 160 + row * 165;
      ctx.fillStyle = cCard;
      ctx.fillRect(x, y, 408, 138);
      ctx.fillStyle = cMuted;
      ctx.font = "600 18px sans-serif";
      ctx.fillText(label, x + 24, y + 38);
      ctx.fillStyle = cFg;
      ctx.font = "800 38px sans-serif";
      ctx.fillText(val, x + 24, y + 86);
      ctx.fillStyle = cAccent;
      ctx.font = "600 17px sans-serif";
      ctx.fillText(sub, x + 24, y + 118);
    });

    canvas.toBlob(async blob => {
      if (!blob) return;
      const file = new File([blob], "papiragram-progresso.png", { type: "image/png" });
      try {
        if (navigator.share && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ title: "Meu Progresso · Papiragram", files: [file] });
          return;
        }
      } catch (_) {}
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "papiragram-progresso.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  }

  function renderIdentityHero(data) {
    const id = data.identity || {};
    const s = data.summary || {};
    const totalXp = Number(id.total_xp ?? s.total_xp ?? 0);
    const lvl = levelInfo(totalXp);
    const streak = Number(id.streak_count ?? s.streak_count ?? 0);
    const shields = Number(id.active_shields ?? s.streak_freeze_count ?? 0);
    const frags = Number(id.freeze_fragments ?? s.freeze_fragments ?? 0);
    const todayQ = Number(id.today_for_you_questions ?? 0);
    const vaultPct = Math.min(100, Math.round((todayQ / 30) * 100));

    const sec = el("section", null, "pg-progress-card pg-streak-hero");
    const row = el("div", null, "pg-streak-hero-top");
    const emblem = el("div", null, "pg-streak-emblem" + (streak > 0 ? " is-lit" : ""));
    emblem.append(svgEl("svg", { viewBox: "0 0 24 24", width: "26", height: "26", fill: "currentColor", "aria-hidden": "true" }, [
      svgEl("path", { d: "M14.2 2.1c.3 3.1 1.9 5 3.7 7.2 1.5 1.9 2.6 3.7 2.6 6.1a8.5 8.5 0 0 1-17 0c0-2.6 1.1-5 3.3-7.1-.2 2 .5 3.2 1.4 3.9.3-3.6 2.4-7 6-10.1Z" })
    ]));
    const copy = el("div", null, "pg-streak-hero-copy");
    copy.append(
      el("strong", "Nível " + number(lvl.level) + " · " + number(streak) + (streak === 1 ? " dia seguido" : " dias seguidos"), "pg-streak-num"),
      el("span", number(totalXp) + " XP total · " + number(lvl.currentXp) + "/" + number(lvl.nextLevelXp) + " XP para Nv. " + number(lvl.level + 1))
    );
    row.append(emblem, copy);

    const xpBar = el("div", null, "pg-bar");
    const xpFill = el("span");
    xpFill.style.width = lvl.pct + "%";
    xpBar.append(xpFill);

    const pills = el("div", null, "pg-streak-pills");
    const p1 = el("div", null, "pg-streak-pill");
    p1.append(el("span", "Escudos ativos"), el("strong", number(shields)));
    const p2 = el("div", null, "pg-streak-pill");
    p2.append(el("span", "Fragmentos de gelo"), el("strong", number(frags % 3) + "/3"));
    const p3 = el("div", null, "pg-streak-pill is-full");
    const p3Head = el("div", null, "pg-progress-node-head");
    p3Head.append(el("span", "Cofre de hoje"), el("strong", number(Math.min(todayQ, 30)) + "/30 (" + vaultPct + "%)"));
    const vaultBar = el("div", null, "pg-bar");
    const vaultFill = el("span");
    vaultFill.style.width = vaultPct + "%";
    vaultBar.append(vaultFill);
    p3.append(p3Head, vaultBar);
    pills.append(p1, p2, p3);

    sec.append(row, xpBar, pills);
    return sec;
  }

  function renderFocusWindow(data) {
    const sec = block("Janela de Foco", "Seus tópicos ativos no edital agora (máx. 4 slots).");
    const items = Array.isArray(data.focus_window) ? data.focus_window : [];
    if (!items.length) {
      sec.append(el("p", "Nenhum tópico em foco ainda. Comece no Para Você para ativar seus primeiros slots.", "pg-subpage-sub"));
      return sec;
    }
    const list = el("div", null, "pg-progress-list");
    for (const item of items) {
      const row = el("div", null, "pg-progress-node");
      const top = el("div", null, "pg-progress-node-head");
      const meta = el("div");
      meta.append(el("strong", item.name || "Tópico em foco"), el("small", (item.discipline_name || "Edital") + " · " + number(item.attempts_count || 0) + " questões"));
      const right = el("div");
      if (item.needs_maintenance) right.append(el("span", "Manutenção", "pg-pill-badge"));
      right.append(el("strong", pctText(item.maturity_pct || 0)));
      top.append(meta, right);

      const bar = el("div", null, "pg-bar");
      const fill = el("span");
      fill.style.width = Math.min(100, Math.max(0, Number(item.maturity_pct) || 0)) + "%";
      bar.append(fill);

      const cta = el("a", "Treinar Foco →", "ig-demo-btn pg-btn-3d");
      cta.href = "reels.html";
      row.append(top, bar, cta);
      list.append(row);
    }
    sec.append(list);
    return sec;
  }

  function renderThermometerAndCritical(data) {
    const t = data.edital_thermometer || {};
    const total = Number(t.total_nodes || 0);
    const sec = block("Termômetro do Edital", total ? number(total) + " tópicos mapeados no edital" : "Distribuição por nível de fixação.");

    if (total > 0) {
      const bar = el("div", null, "pg-thermo-bar");
      const parts = [
        ["Consolidado", Number(t.consolidated || 0), "is-good"],
        ["Em Foco", Number(t.in_focus ?? t.focus_window ?? 0), "is-mid"],
        ["Ponto Crítico", Number(t.critical || 0), "is-bad"],
        ["Não Visto", Number(t.unseen || 0), "is-new"]
      ];
      for (const [, val, cls] of parts) {
        if (!val) continue;
        const seg = el("span", null, cls);
        seg.style.width = ((val / total) * 100) + "%";
        bar.append(seg);
      }
      const legend = el("div", null, "pg-thermo-legend");
      for (const [label, val, cls] of parts) {
        const item = el("div", null, "pg-thermo-item " + cls);
        item.append(el("span", null, "pg-dot"), el("span", label), el("strong", number(val)));
        legend.append(item);
      }
      sec.append(bar, legend);
    }

    const critical = Array.isArray(data.critical_topics) ? data.critical_topics : [];
    if (critical.length) {
      const subTitle = el("h3", "Top 3 Pontos Críticos", "pg-filter-sec-title");
      subTitle.style.marginTop = "12px";
      sec.append(subTitle);
      const list = el("div", null, "pg-progress-list");
      for (const topic of critical) {
        const row = el("div", null, "pg-progress-node");
        const top = el("div", null, "pg-progress-node-head");
        const info = el("div");
        info.append(el("strong", topic.name || "Tópico"), el("small", (topic.discipline_name || "Edital") + " · " + pctText(topic.accuracy_pct) + " em " + number(topic.attempts_count) + " tentativas"));
        const btn = el("a", "Revisar Tópico", "pg-pill-btn");
        btn.href = "reels.html";
        top.append(info, btn);
        row.append(top);
        list.append(row);
      }
      sec.append(list);
    }
    return sec;
  }

  function renderCognitiveQuality(data) {
    const cog = data.cognitive_quality || {};
    const sIdx = data.sandwich_index || {};
    const rate = Number(cog.sandwich_rate_pct ?? sIdx.recovery_rate_pct ?? 0);
    const rec = Number(cog.sandwich_recovered ?? sIdx.recoveries ?? 0);
    const tot = Number(cog.sandwich_total ?? sIdx.total_evaluated ?? 0);
    const flu = fluencyText(cog.avg_correct_response_ms);

    const sec = block("Qualidade Cognitiva", "Como você reage após errar e velocidade de decisão.");
    const grid = el("div", null, "pg-progress-metrics");
    const box1 = el("div");
    box1.append(el("span", "Recuperação Sanduíche"), el("strong", pctText(rate)), el("small", tot ? number(rec) + " de " + number(tot) + " erros recuperados" : "Sem erros avaliados ainda"));
    const box2 = el("div");
    box2.append(el("span", "Fluidez de Decisão"), el("strong", flu), el("small", "Baseado nas questões corretas"));
    grid.append(box1, box2);
    sec.append(grid);
    return sec;
  }

  function renderConsistencyAndEvolution(data) {
    const sec = block("Consistência & Evolução", "Heatmap dos últimos 60 dias e curva de desempenho.");
    const tip = el("p", "Toque em qualquer quadrado para ver os detalhes do dia.", "pg-heatmap-tip");
    const weekHead = el("div", null, "pg-heatmap-weekdays");
    ["S", "T", "Q", "Q", "S", "S", "D"].forEach(l => weekHead.append(el("span", l)));
    const grid = el("div", null, "pg-heatmap");
    const heatmap = Array.isArray(data.heatmap_60d) && data.heatmap_60d.length ? data.heatmap_60d : (data.heatmap || []);
    if (heatmap.length && heatmap[0].date) {
      const firstDow = (new Date(heatmap[0].date + "T12:00:00").getDay() + 6) % 7;
      for (let pad = 0; pad < firstDow; pad++) {
        const emptyCell = el("span", null, "pg-heatmap-cell is-pad");
        emptyCell.setAttribute("aria-hidden", "true");
        grid.append(emptyCell);
      }
    }
    for (const day of heatmap) {
      const q = Number(day.questions || 0);
      const lvl = day.level ?? (q === 0 ? 0 : q < 10 ? 1 : q < 20 ? 2 : q < 30 ? 3 : 4);
      const cell = el("button", null, "pg-heatmap-cell");
      cell.type = "button";
      cell.dataset.level = String(lvl);
      const dt = new Date(day.date + "T12:00:00").toLocaleDateString("pt-BR");
      const lbl = dt + ": " + number(q) + (q === 1 ? " questão" : " questões");
      cell.title = lbl;
      cell.setAttribute("aria-label", lbl);
      cell.addEventListener("click", () => { tip.textContent = lbl; });
      grid.append(cell);
    }

    const controls = el("div", null, "pg-chart-controls");
    const periodGroup = el("div", null, "pg-pill-group");
    for (const p of PERIODS) {
      const btn = el("button", p + "D", "pg-pill-btn");
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(days === p));
      btn.addEventListener("click", () => { days = p; load(); });
      periodGroup.append(btn);
    }
    const metricGroup = el("div", null, "pg-pill-group");
    for (const [k, l] of [["main", "Volume"], ["accuracy", "Precisão"]]) {
      const btn = el("button", l, "pg-pill-btn");
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(metric === k));
      btn.addEventListener("click", () => { metric = k; if (lastData) render(lastData); });
      metricGroup.append(btn);
    }
    controls.append(periodGroup, metricGroup);

    const series = Array.isArray(data.timeline_series) ? data.timeline_series : [];
    const values = series.map(item => metric === "accuracy" ? Number(item.accuracy_pct || 0) : Number(item.main_answered || 0));
    const hasActivity = values.some(v => v > 0);
    const chartWrap = el("div", null, "pg-chart-wrap");
    const svg = svgEl("svg", { viewBox: "0 0 320 130", class: "pg-chart-svg", role: "img", "aria-label": "Evolução temporal" });
    [25, 58, 91].forEach(y => svg.append(svgEl("line", { x1: 8, y1: y, x2: 312, y2: y, class: "pg-chart-grid" })));

    if (!hasActivity || values.length < 2) {
      svg.append(svgEl("path", { d: "M 12 96 C 85 88, 165 56, 308 30", class: "pg-chart-ghost" }));
      chartWrap.append(svg, el("span", "Complete seu 1º lote para traçar sua curva", "pg-chart-empty-pill"));
    } else {
      const maxVal = metric === "accuracy" ? 100 : Math.max(10, ...values);
      const pts = values.map((v, i) => [12 + (i / (values.length - 1)) * 296, 108 - (v / maxVal) * 86]);
      const lineD = pts.map((p, i) => (i === 0 ? "M " : "L ") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
      svg.append(
        svgEl("path", { d: lineD + " L 308 110 L 12 110 Z", class: "pg-chart-area" }),
        svgEl("path", { d: lineD, class: "pg-chart-line" })
      );
      chartWrap.append(svg);
    }

    sec.append(weekHead, grid, tip, controls, chartWrap);
    return sec;
  }

  function renderDisciplinesBreakdown(data) {
    const sec = block("Domínio por Disciplina", "Toque na matéria para expandir os tópicos.");
    const list = Array.isArray(data.disciplines_breakdown) && data.disciplines_breakdown.length
      ? data.disciplines_breakdown
      : (data.discipline_radar || []);
    if (!list.length) {
      sec.append(el("p", "As disciplinas aparecem assim que houver tópicos vinculados ao seu edital.", "pg-subpage-sub"));
      return sec;
    }

    const wrap = el("div", null, "pg-progress-list");
    for (const d of list) {
      const det = el("details", null, "pg-progress-node");
      const sum = el("summary", null, "pg-progress-node-head");
      const left = el("div");
      left.append(el("strong", d.name || "Disciplina"), el("small", number(d.consolidated_nodes || 0) + " de " + number(d.total_nodes || 0) + " tópicos consolidados"));
      sum.append(left, el("strong", pctText(d.accuracy_pct || 0)));
      det.append(sum);

      if (Array.isArray(d.nodes) && d.nodes.length) {
        const sub = el("div", null, "pg-progress-list");
        sub.style.marginTop = "8px";
        for (const n of d.nodes) {
          const item = el("div", null, "pg-progress-node-head");
          item.append(
            el("span", (n.name || "Tópico") + " · " + (STATUS_LABELS[n.status] || "Não Visto")),
            el("small", pctText(n.maturity_pct || 0))
          );
          sub.append(item);
        }
        det.append(sub);
      }
      wrap.append(det);
    }
    sec.append(wrap);
    return sec;
  }

  function render(data) {
    lastData = data;
    if (shareBtn) shareBtn.hidden = false;
    content.replaceChildren(
      renderIdentityHero(data),
      renderFocusWindow(data),
      renderThermometerAndCritical(data),
      renderCognitiveQuality(data),
      renderConsistencyAndEvolution(data),
      renderDisciplinesBreakdown(data)
    );
  }

  async function load() {
    statusEl.textContent = "Buscando suas estatísticas…";
    try {
      const data = await (pg.state?.swr
        ? pg.state.swr("progress:" + days, () => api.getUserAnalyticsDashboard({ days }))
        : api.getUserAnalyticsDashboard({ days }));
      if (!data?.success) throw new Error(data?.error || "Não consegui carregar o progresso.");
      statusEl.textContent = "";
      render(data);
    } catch (error) {
      if (error.code === "AUTH_REQUIRED" || error.code === "SUPABASE_UNCONFIGURED") {
        statusEl.textContent = "";
        content.replaceChildren(el("p", "Entre na sua conta para acompanhar o Raio-X de estudos.", "pg-subpage-sub"));
        return;
      }
      statusEl.textContent = error.message || "Falha ao carregar estatísticas.";
    }
  }

  if (shareBtn) shareBtn.addEventListener("click", () => { if (lastData) renderSharePng(lastData); });
  if (ui?.bindSubpageChrome) ui.bindSubpageChrome();
  document.addEventListener("mh-auth-changed", load);
  load();
})(typeof window !== "undefined" ? window : globalThis);
