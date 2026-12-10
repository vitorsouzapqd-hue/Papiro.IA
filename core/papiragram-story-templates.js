(function (root) {
  "use strict";

  const numeric = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;
  const number = value => numeric(value).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  const percent = value => number(Math.min(100, numeric(value))) + "%";
  const days = value => number(value) + (numeric(value) === 1 ? " dia" : " dias");
  const stat = (label, value) => ({ label, value });

  function time(ms) {
    const seconds = Math.floor(numeric(ms) / 1000);
    return Math.floor(seconds / 60) + " min " + (seconds % 60) + " s";
  }

  function model({ badgeLabel, title, hero, heroLabel, metrics, note = "", level = null }) {
    return { type: "achievement", badgeLabel, title, hero, heroLabel, metrics, level,
      body: note, options: [], bullets: [], callout: "", kicker: "", imageUrl: "", ctaText: "Foco na aprovação" };
  }

  function extractExam(report, summary = {}) {
    return model({
      badgeLabel: "Resultado de simulado",
      title: report?.template_title || summary.template_title || "Meu edital",
      hero: percent(report?.utilization_pct),
      heroLabel: (report?.criterion === "cebraspe" ? "Nota líquida" : "Nota final") + " · " +
        number(report?.score_net) + "/" + number(report?.total),
      metrics: [
        stat("Acertos", number(report?.correct)), stat("Erros", number(report?.incorrect)),
        stat("Em branco", number(report?.blank)), stat("Média por questão", time(report?.avg_ms)),
        stat("Ofensiva atual", days(summary.current_streak ?? summary.streak_count))
      ]
    });
  }

  function extractTopic(topic, discipline, summary = {}) {
    const level = topic?.proficiency_level;
    if (level !== "dominado" && level !== "perito") return null;
    return { ...model({
      badgeLabel: "Conquista de proficiência",
      title: topic?.title || "Meu tópico",
      note: discipline || "",
      level,
      hero: level === "perito" ? "Perito" : "Dominado",
      heroLabel: percent(topic?.recent_accuracy_pct) + " de precisão recente",
      metrics: [
        stat("Ofensiva atual", days(summary.current_streak ?? summary.streak_count)),
        stat("Nível geral", number(summary.level || 1))
      ]
    }), discipline };
  }

  function extractWeekly(snapshot) {
    const series = (Array.isArray(snapshot?.daily_series) ? snapshot.daily_series : []).slice(-7);
    const resolved = series.reduce((sum, row) => sum + numeric(row.questions_answered), 0);
    const correct = series.reduce((sum, row) => sum + numeric(row.questions_correct), 0);
    const counts = snapshot?.edital_overview?.proficiency_counts;
    return model({
      badgeLabel: "Resumo semanal",
      title: snapshot?.edital_overview?.template_title || "Minha evolução",
      hero: percent(resolved ? 100 * correct / resolved : 0),
      heroLabel: "Precisão líquida nos últimos 7 dias",
      metrics: [
        stat("Questões resolvidas", number(resolved)),
        stat("Ofensiva atual", days(snapshot?.summary?.current_streak)),
        stat("Tópicos dominados", number(counts?.dominado)),
        stat("Tópicos em nível Perito", number(counts?.perito))
      ]
    });
  }

  function iconUrl(level) {
    if (!level) return "";
    const icon = root.Papiragram.charts.renderProficiencyBadge(level, { size: 56 }).firstElementChild;
    const colors = root.getComputedStyle(root.document.documentElement);
    const accent = level === "perito" ? "--ig-gold" : "--text-success";
    icon.setAttribute("color", colors.getPropertyValue(accent).trim());
    icon.querySelector(".pg-proficiency-check")?.setAttribute("stroke", colors.getPropertyValue("--ig-card").trim());
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(icon));
  }

  async function share(model, showStatus) {
    if (!model) return;
    try {
      const toneKey = model.discipline || model.badgeLabel;
      const initials = model.discipline ? root.Papiragram.uiKit?.disciplineInitials(model.discipline) : undefined;
      return await root.Papiragram.share.shareCardAsPng(null,
        { caption: model.badgeLabel, toneKey, initials }, { showStatus, content: model, iconUrl: iconUrl(model.level) });
    } catch (_) {
      showStatus?.("Não deu para gerar o Story. Tente de novo.");
    }
  }

  const api = Object.freeze({ extractExam, extractTopic, extractWeekly, share });
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Papiragram = Object.assign(root.Papiragram || {}, { storyTemplates: api });
})(typeof window !== "undefined" ? window : globalThis);
