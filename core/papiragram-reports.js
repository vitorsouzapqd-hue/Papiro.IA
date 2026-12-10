(function (root) {
  "use strict";

  const REPORTER_KEY_STORAGE = "mh-estudos-papiragram-reporter-v1";
  const REPORTED_CARDS_STORAGE = "mh-estudos-papiragram-reported-cards-v1";
  const DISPUTED_STORAGE = "mh-estudos-papiragram-disputed-cards-v1";
  const OUTBOX_STORAGE = "mh-estudos-papiragram-report-outbox-v1";
  const NOTIFIED_STORAGE = "mh-estudos-papiragram-report-notified-v1";
  const CURATOR_SUMMARY_STORAGE = "mh-estudos-papiragram-curator-summary-v1";

  const REPORT_REASONS = Object.freeze([
    Object.freeze({ id: "gabarito_errado", label: "Gabarito errado", critical: true }),
    Object.freeze({ id: "desatualizada", label: "Lei ou súmula desatualizada", critical: true }),
    Object.freeze({ id: "enunciado_ambiguo", label: "Enunciado confuso ou ambíguo", critical: true }),
    Object.freeze({ id: "erro_texto", label: "Erro de digitação / português", critical: false }),
    Object.freeze({ id: "assunto_trocado", label: "Matéria ou assunto trocado", critical: true }),
    Object.freeze({ id: "repetida", label: "Card repetido", critical: false })
  ]);

  const CRITICAL_REASONS = new Set(REPORT_REASONS.filter(r => r.critical).map(r => r.id));

  function readJson(key, fallback) {
    try {
      const raw = root.localStorage?.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed != null ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      root.localStorage?.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function getReporterKey(userId) {
    if (userId) return String(userId);
    let anon = readJson(REPORTER_KEY_STORAGE, null);
    if (!anon || typeof anon !== "string") {
      const rand = root.crypto?.randomUUID?.() || (Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10));
      anon = "anon:" + rand;
      writeJson(REPORTER_KEY_STORAGE, anon);
    }
    return anon;
  }

  function computeReportWeight({ wasCorrect = false, proficiencyLevel = null } = {}) {
    if (wasCorrect === true) return 3.0;
    if (proficiencyLevel === "dominado" || proficiencyLevel === "perito") return 2.0;
    if (proficiencyLevel === "consolidacao") return 1.0;
    return 0.5;
  }

  function buildCardSnapshot(card) {
    const p = card?.content_payload || {};
    return {
      card_type: card?.card_type || "question",
      enunciado: p.enunciado || p.titulo || p.texto || p.pergunta || p.legenda || "",
      alternativas: Array.isArray(p.alternativas) ? p.alternativas : [],
      gabarito: p.gabarito ?? null,
      comentario: p.comentario || "",
      legal_refs: Array.isArray(card?.legal_refs) ? card.legal_refs : []
    };
  }

  function getReportedMap() {
    const map = readJson(REPORTED_CARDS_STORAGE, {});
    return map && typeof map === "object" && !Array.isArray(map) ? map : {};
  }

  function isCardReported(cardId) {
    if (!cardId) return false;
    return Boolean(getReportedMap()[String(cardId)]);
  }

  function getReportedCardIds() {
    return Object.keys(getReportedMap());
  }

  function getDisputedSet() {
    const arr = readJson(DISPUTED_STORAGE, []);
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  }

  function isCardDisputed(cardId) {
    if (!cardId) return false;
    return getDisputedSet().has(String(cardId));
  }

  function setCardDisputed(cardId, disputed = true) {
    if (!cardId) return;
    const set = getDisputedSet();
    if (disputed) set.add(String(cardId));
    else set.delete(String(cardId));
    writeJson(DISPUTED_STORAGE, [...set]);
    root.Papiragram?.analytics?.markCardDisputed?.(cardId, disputed);
  }

  function enqueueOutbox(record) {
    const list = readJson(OUTBOX_STORAGE, []);
    const arr = Array.isArray(list) ? list : [];
    const filtered = arr.filter(item => !(item.card_id === record.card_id && item.reporter_key === record.reporter_key));
    filtered.push(record);
    writeJson(OUTBOX_STORAGE, filtered.slice(-50));
  }

  async function flushOutbox(api) {
    const client = api || root.Papiragram?.api;
    if (!client?.submitCardReport || root.navigator?.onLine === false) return 0;
    const list = readJson(OUTBOX_STORAGE, []);
    if (!Array.isArray(list) || !list.length) return 0;
    const remaining = [];
    let sent = 0;
    for (const record of list) {
      try {
        await client.submitCardReport(record);
        sent++;
      } catch (err) {
        if (err?.status === 409) sent++;
        else remaining.push(record);
      }
    }
    writeJson(OUTBOX_STORAGE, remaining);
    return sent;
  }

  async function submitReport({
    card,
    reason,
    details = "",
    wasCorrect = null,
    selectedOption = null,
    proficiencyLevel = null,
    disciplineSlug = null,
    disputeAttempt = false,
    userId = null,
    api = null
  } = {}) {
    if (!card?.id) throw new Error("Card inválido para sinalização.");
    const validReason = REPORT_REASONS.some(r => r.id === reason);
    if (!validReason) throw new Error("Motivo de sinalização inválido.");

    const cleanDetails = String(details || "").trim().slice(0, 280);
    const reporterKey = getReporterKey(userId);
    const credibilityWeight = computeReportWeight({ wasCorrect, proficiencyLevel });
    const shouldDispute = Boolean(disputeAttempt && (reason === "gabarito_errado" || reason === "desatualizada"));

    const record = {
      card_id: card.id,
      reporter_key: reporterKey,
      user_id: userId || null,
      reason,
      details: cleanDetails || null,
      card_snapshot: buildCardSnapshot(card),
      reporter_context: {
        was_correct: wasCorrect,
        proficiency_level: proficiencyLevel || null,
        selected_option: selectedOption || null,
        discipline_slug: disciplineSlug || null
      },
      credibility_weight: credibilityWeight
    };

    const reported = getReportedMap();
    reported[String(card.id)] = { reason, disputed: shouldDispute, createdAt: Date.now() };
    writeJson(REPORTED_CARDS_STORAGE, reported);

    if (shouldDispute) setCardDisputed(card.id, true);

    const client = api || root.Papiragram?.api;
    let synced = false;
    if (client?.submitCardReport && root.navigator?.onLine !== false) {
      try {
        await client.submitCardReport(record);
        synced = true;
      } catch (err) {
        if (err?.status === 409) synced = true;
        else enqueueOutbox(record);
      }
    } else {
      enqueueOutbox(record);
    }

    root.Papiragram?.state?.emit?.("card:reported", { cardId: card.id, reason, disputed: shouldDispute, synced });
    return { ok: true, synced, weight: credibilityWeight, disputed: shouldDispute };
  }

  function getCuratorSummary() {
    const data = readJson(CURATOR_SUMMARY_STORAGE, { fixedCount: 0, cardIds: [] });
    return {
      fixedCount: Number(data?.fixedCount) || 0,
      cardIds: Array.isArray(data?.cardIds) ? data.cardIds : []
    };
  }

  async function syncAndPurgeResolved({ api, userId = null } = {}) {
    const client = api || root.Papiragram?.api;
    if (!client?.listResolvedCardReports || root.navigator?.onLine === false) return { purged: [], summary: getCuratorSummary() };
    const reporterKey = getReporterKey(userId);
    try {
      const rows = await client.listResolvedCardReports({ reporterKey });
      if (!Array.isArray(rows) || !rows.length) return { purged: [], summary: getCuratorSummary() };
      const notified = new Set(readJson(NOTIFIED_STORAGE, []));
      const summary = getCuratorSummary();
      const purged = [];

      for (const row of rows) {
        if (!row?.id || notified.has(row.id)) continue;
        notified.add(row.id);
        if (row.card_id) {
          purged.push(row.card_id);
          setCardDisputed(row.card_id, false);
          if (!summary.cardIds.includes(row.card_id)) summary.cardIds.push(row.card_id);
        }
      }

      if (purged.length) {
        summary.fixedCount = summary.cardIds.length;
        writeJson(NOTIFIED_STORAGE, [...notified]);
        writeJson(CURATOR_SUMMARY_STORAGE, summary);
        root.Papiragram?.state?.emit?.("reports:purged", { purged, summary });
      }
      return { purged, summary };
    } catch (_) {
      return { purged: [], summary: getCuratorSummary() };
    }
  }

  if (root.addEventListener) {
    root.addEventListener("online", () => { flushOutbox(); });
  }

  const reports = Object.freeze({
    REPORT_REASONS,
    CRITICAL_REASONS,
    getReporterKey,
    computeReportWeight,
    buildCardSnapshot,
    isCardReported,
    getReportedCardIds,
    isCardDisputed,
    setCardDisputed,
    submitReport,
    flushOutbox,
    syncAndPurgeResolved,
    getCuratorSummary
  });

  if (typeof module === "object" && module.exports) {
    module.exports = reports;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, { reports });
  }
})(typeof window !== "undefined" ? window : globalThis);
