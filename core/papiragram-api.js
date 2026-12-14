(function () {
  "use strict";

  const contracts = window.mhPapiragramContracts;
  const EXPLORE_MODES = ["browse", "saved", "errors", "light_review"];
  const ANALYTICS_PERIODS = [7, 30, 90, 365];
  const CARD_COLUMNS = "id,card_type,status,discipline_id,primary_node_id,secondary_node_ids,difficulty_tier,content_payload,created_at,concept_key,legal_refs";
  const TAXONOMY_ORDER = "sort_order.asc.nullslast,name.asc,id.asc";
  const LEADERBOARD_COLUMNS = "league_id,user_id,display_name,avatar_url,weekly_xp,tier_level,is_private,equipped_frame,equipped_title,equipped_badge";
  const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  let catalogPolicyCache = null;

  function normalizeCatalogPolicy(policy) {
    return {
      objective_questions_only: policy?.objective_questions_only !== false,
      factory_v2_catalog_only: Boolean(policy?.factory_v2_catalog_only)
    };
  }

  async function getCatalogPolicy({ force = false, signal } = {}) {
    if (!force && catalogPolicyCache) return catalogPolicyCache;
    try {
      const result = await publicRequest("rpc/get_papiragram_catalog_policy", { body: {}, signal });
      catalogPolicyCache = normalizeCatalogPolicy(result);
      return catalogPolicyCache;
    } catch (error) {
      if (error?.code === "PGRST202") {
        catalogPolicyCache = { objective_questions_only: true, factory_v2_catalog_only: false };
        return catalogPolicyCache;
      }
      throw error;
    }
  }

  function apiError(message, code, status) {
    const error = new Error(message);
    error.code = code;
    error.status = status;
    return error;
  }

  async function request(path, { query, body, signal, userScoped = false, ownInsert = false, method, prefer, expectedUserId } = {}) {
    const config = window.ESTUDOS_SYNC_CONFIG || {};
    if (!config.url || !config.anonKey) throw apiError("Supabase não configurado.", "SUPABASE_UNCONFIGURED");
    const session = await window.mhSync.getAccessSession();
    if (!session?.userId || !session.accessToken) throw apiError("Entre na sua conta para continuar.", "AUTH_REQUIRED", 401);
    if (expectedUserId && session.userId !== expectedUserId) throw apiError("Sua conta mudou.", "AUTH_REQUIRED", 401);
    if (signal?.aborted) throw new DOMException("Requisição interrompida.", "AbortError");

    const url = new URL("/rest/v1/" + path, config.url);
    const params = new URLSearchParams(query);
    if (userScoped) params.set("user_id", "eq." + session.userId);
    url.search = params.toString();

    const headers = { apikey: config.anonKey, Authorization: "Bearer " + session.accessToken, Accept: "application/json" };
    if (prefer) headers.Prefer = prefer;
    const options = { headers, signal, cache: "no-store", method };
    if (body !== undefined) {
      options.method = method || "POST";
      options.body = JSON.stringify(ownInsert ? body.map(row => ({ ...row, user_id: session.userId })) : body);
      headers["Content-Type"] = "application/json";
    }

    let response;
    try { response = await fetch(url, options); }
    catch (error) {
      if (error?.name === "AbortError") throw error;
      throw apiError("A conexão falhou. Tente de novo quando o sinal voltar.", "PAPIRAGRAM_NETWORK");
    }
    if (response.ok) {
      if (response.status === 204 || prefer?.includes("return=minimal")) return null;
      return response.json().catch(error => {
        if (error?.name === "AbortError") throw error;
        throw apiError("A resposta da rede chegou incompleta.", "PAPIRAGRAM_NETWORK");
      });
    }
    const error = await response.json().catch(function () { return null; });
    throw apiError(error?.message || "O Supabase respondeu com HTTP " + response.status + ".", error?.code, response.status);
  }

  function rows(table, query, signal) {
    return request(table, { query, signal });
  }

  function ownRows(table, query, signal) {
    return request(table, { query, signal, userScoped: true });
  }

  function rpc(name, body, signal, expectedUserId) {
    return request("rpc/" + name, { body, signal, expectedUserId });
  }

  function isAdmin(userId) {
    return rpc("is_papiragram_admin", {}, undefined, userId);
  }

  function createStudioClient(userId) {
    const reviewCard = (name, card, fields = {}) => rpc(name, {
      p_card_id: requiredId(card.id, "cardId"), p_expected_version_token: card.card_version_token, ...fields
    }, undefined, userId);
    return {
      catalog: () => rpc("get_studio_catalog_summary", {}, undefined, userId),
      examCoverage: templateId => rpc("get_studio_exam_coverage", { p_template_id: requiredId(templateId, "templateId") }, undefined, userId),
      curate: (body, signal) => rpc("get_studio_curate_page", body, signal, userId),
      cardReports: (id, offset, signal) => request("card_reports", {
        query: { select: "id,reason,details,status", card_id: "eq." + requiredId(id, "cardId"),
          status: "in.(aberto,em_revisao)", order: "created_at.asc,id.asc", ...page(20, offset) },
        expectedUserId: userId, signal
      }),
      resolveReport: (id, status) => rpc("resolve_papiragram_card_report", {
        p_report_id: requiredId(id, "reportId"), p_status: status
      }, undefined, userId),
      listMrp: (body, signal) => rpc("factory_list_mrp", body, signal, userId),
      setMrpTarget: (body) => rpc("factory_set_mrp_target", body, undefined, userId),
      reviewFactory: (body, signal) => rpc("factory_review_queue", body, signal, userId),
      approveFactoryCard: card => reviewCard("studio_approve_factory_card", card, { p_is_gold_example: card.is_gold_example }),
      editAndApproveFactoryCard: (card, patch, gold, note = null) => reviewCard("studio_edit_and_approve_factory_card", card,
        { p_patch: patch, p_is_gold_example: gold, p_reason_note: note || null }),
      rejectFactoryCard: (card, category, note) => reviewCard("studio_reject_factory_card", card,
        { p_reason_category: category, p_reason_note: note || null }),
      setFactoryGoldExample: (card, gold) => reviewCard("studio_set_factory_gold_example", card, { p_is_gold_example: gold }),
      publishFactoryBatch: id => rpc("studio_publish_factory_batch", {
        p_dossier_id: requiredId(id, "dossierId")
      }, undefined, userId),
      previewLegacy: (id) => rpc("factory_legacy_archive_preview", {
        p_node_id: requiredId(id, "nodeId")
      }, undefined, userId),
      archiveLegacy: (id, token) => rpc("archive_legacy_node_cards", {
        p_node_id: requiredId(id, "nodeId"), p_expected_token: token
      }, undefined, userId),
      setStatus: (ids, status) => rpc("studio_batch_update_card_status", {
        p_card_ids: ids, p_new_status: status
      }, undefined, userId),
      approveDrafts: ({ nodeId = null, query = "", reports = false, count, radar }) =>
        rpc("studio_approve_filtered_drafts", {
          p_node_id: nodeId, p_query: query, p_reports: reports, p_expected_count: count, ...radar
        }, undefined, userId),
      importCards: body => request("feed_cards", {
        body, prefer: "return=minimal", expectedUserId: userId
      }),
      editCard: async (id, body) => {
        const updated = await request("feed_cards", {
          query: { id: "eq." + requiredId(id, "cardId"), select: "id" },
          body, method: "PATCH", prefer: "return=representation", expectedUserId: userId
        });
        if (updated.length !== 1) throw new Error("O card não está disponível para edição.");
      }
    };
  }

  function optionalId(value, field) {
    if (value == null) return null;
    if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(field + " deve ser um UUID.");
    return value;
  }

  function requiredId(value, field) {
    const id = optionalId(value, field);
    if (id === null) throw new TypeError(field + " é obrigatório.");
    return id;
  }

  function date(value, field) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new TypeError(field + " deve usar o formato AAAA-MM-DD.");
    }
    return value;
  }

  function page(limit, offset, max = 100) {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > max) {
      throw new RangeError("Limite deve estar entre 1 e " + max + ".");
    }
    if (!Number.isSafeInteger(offset) || offset < 0) throw new RangeError("Deslocamento inválido.");
    return { limit, offset };
  }

  async function getProfile({ signal, skipAccess = false } = {}) {
    const profiles = await ownRows("papiragram_profiles", { limit: 1 }, signal);
    const profile = profiles[0];
    if (!profile) return null;
    if (skipAccess) return profile;
    const access = await getAccess({ signal, userId: profile.user_id }).catch(error => {
      if (error.code !== "PGRST202") throw error;
      return null;
    });
    return access ? { ...profile, is_pro: access.plan === "pro", access } : profile;
  }

  function getAccess({ signal, userId } = {}) {
    return rpc("get_papiragram_access", {}, signal, userId).then(access => {
      if (access && ("objective_questions_only" in access || "factory_v2_catalog_only" in access)) {
        catalogPolicyCache = normalizeCatalogPolicy(access);
      }
      return access;
    });
  }

  async function getProfilePhoto(userId) {
    const result = await request("papiragram_profile_photos", {
      query: { select: "photo", limit: 1 }, userScoped: true, expectedUserId: userId
    });
    return result[0] ?? null;
  }

  function saveProfilePhoto(userId, photo, { importLocal = false } = {}) {
    return request("papiragram_profile_photos", {
      query: { on_conflict: "user_id" }, body: [{ photo }], ownInsert: true, expectedUserId: userId,
      prefer: "resolution=" + (importLocal ? "ignore-duplicates" : "merge-duplicates") + ",return=minimal"
    });
  }

  async function ensureProfile({ signal, skipAccess = false } = {}) {
    const existing = await getProfile({ signal, skipAccess });
    if (existing) return existing;
    const session = await window.mhSync?.getAccessSession?.().catch(() => null);
    const emailName = String(session?.email || "").split("@")[0].trim();
    const displayName = emailName || "Concurseiro";
    await upsertOwnRows("papiragram_profiles", "user_id", [{ display_name: displayName }], "ignore-duplicates");
    return getProfile({ signal, skipAccess });
  }

  async function listOnboardingReferences(examTemplateId) {
    const id = requiredId(examTemplateId, "examTemplateId");
    const steps = await rows("onboarding_sequence_cards", {
      select: "exam_template_id,step_order,card_id,reinforcement_card_id,bonus_card_id,is_trap",
      is_active: "eq.true",
      or: "(exam_template_id.is.null,exam_template_id.eq." + id + ")",
      order: "step_order.asc",
      limit: 100
    });
    const specific = steps.filter(step => step.exam_template_id === id);
    return specific.length ? specific : steps.filter(step => step.exam_template_id === null);
  }

  function listExamTemplates({ careerGroup, limit = 50, offset = 0, signal } = {}) {
    const query = { is_active: "eq.true", order: "title.asc,id.asc", ...page(limit, offset) };
    if (careerGroup != null) query.career_group = "eq." + careerGroup;
    return rows("exam_templates", query, signal);
  }

  function listExamTemplateNodes({ templateId, limit = 100, offset = 0, signal } = {}) {
    return rows("exam_template_nodes", {
      template_id: "eq." + requiredId(templateId, "templateId"),
      order: "node_id.asc",
      ...page(limit, offset)
    }, signal);
  }

  function listTaxonomyNodes({ parentId, includeUnpublished = false, limit = 100, offset = 0, signal } = {}) {
    const query = {
      select: "id,parent_id,level,name,slug,handle,avatar_url,sort_order,is_active",
      is_active: "eq.true", order: TAXONOMY_ORDER, ...page(limit, offset)
    };
    if (parentId === null) query.parent_id = "is.null";
    else if (parentId !== undefined) query.parent_id = "eq." + requiredId(parentId, "parentId");
    return rows(includeUnpublished ? "taxonomy_nodes" : "papiragram_student_taxonomy", query, signal);
  }

  function listActiveNodes({ limit = 100, offset = 0, signal } = {}) {
    return ownRows("user_active_nodes", { order: "created_at.asc,node_id.asc", ...page(limit, offset) }, signal);
  }

  function listNodeFsrs({ disciplineId, limit = 100, offset = 0, signal } = {}) {
    const query = { order: "due_date.asc.nullslast,node_id.asc", ...page(limit, offset) };
    const discipline = optionalId(disciplineId, "disciplineId");
    if (discipline) query.discipline_id = "eq." + discipline;
    return ownRows("user_node_fsrs", query, signal);
  }

  // Para seleção pedagógica por nó. Os modos do Explorar usam getExploreFeed.
  async function listApprovedCards({ disciplineId, nodeId, cardType, cardTypes, conceptKey, difficultyTier, limit = 20, offset = 0, signal } = {}) {
    const policy = await getCatalogPolicy({ signal });
    const query = { select: CARD_COLUMNS, status: "eq.aprovado", order: "created_at.desc,id.desc", ...page(limit, offset) };
    const discipline = optionalId(disciplineId, "disciplineId");
    const node = optionalId(nodeId, "nodeId");
    if (discipline) query.discipline_id = "eq." + discipline;
    if (node) query.primary_node_id = "eq." + node;
    if (policy.factory_v2_catalog_only) query.dossier_id = "not.is.null";
    const types = cardType != null ? [cardType] : cardTypes;
    if (policy.objective_questions_only) {
      if (types?.length && !types.includes("question")) return [];
      query.card_type = "eq.question";
      query["content_payload->>formato"] = "in.(certo_errado,multipla_escolha)";
    } else if (types?.length) {
      if (!types.every(contracts.isCardType)) throw new TypeError("Tipo de card inválido.");
      const storedTypes = [...new Set(types.includes("flashcard") ? [...types, "question"] : types)];
      query.card_type = storedTypes.length === 1 ? "eq." + storedTypes[0] : "in.(" + storedTypes.join(",") + ")";
      if (types.includes("flashcard") && !types.includes("question")) {
        query.or = "(card_type.neq.question,content_payload->>formato.eq.flashcard)";
      } else if (types.includes("question") && !types.includes("flashcard")) {
        query.or = "(content_payload->>formato.is.null,content_payload->>formato.neq.flashcard)";
      }
    }
    if (conceptKey) query.concept_key = "eq." + conceptKey;
    if (difficultyTier != null) {
      if (!contracts.isDifficultyTier(difficultyTier)) throw new TypeError("Nível de dificuldade inválido.");
      query.difficulty_tier = "eq." + difficultyTier;
    }
    return (await rows("feed_cards", query, signal)).map(contracts.normalizeApprovedCard);
  }

  async function getCatalogSupplementCards({ nodeId = null, disciplineId = null, excludeIds = [], limit = 20, signal } = {}) {
    try {
      const result = await rpc("get_catalog_supplement_cards", {
        p_node_id: optionalId(nodeId, "nodeId"),
        p_discipline_id: optionalId(disciplineId, "disciplineId"),
        p_exclude_ids: Array.isArray(excludeIds) ? excludeIds : [],
        p_limit: limit
      }, signal);
      if (!result?.success) return [];
      return (Array.isArray(result.items) ? result.items : []).map(contracts.normalizeApprovedCard);
    } catch (error) {
      if (error?.code !== "PGRST202") throw error;
      return listApprovedCards({ nodeId, disciplineId, limit, signal });
    }
  }

  async function getStudyNextQuestion({ nodeId, excludeIds = [], reshuffle = false, signal } = {}) {
    try {
      const result = await rpc("get_study_next_question", {
        p_node_id: requiredId(nodeId, "nodeId"),
        p_exclude_ids: Array.isArray(excludeIds) ? excludeIds : [],
        p_reshuffle: Boolean(reshuffle)
      }, signal);
      if (!result?.success || !result.card) return null;
      return contracts.normalizeApprovedCard({ ...result.card, status: "aprovado" });
    } catch (error) {
      if (error?.code !== "PGRST202") throw error;
      const excluded = new Set(Array.isArray(excludeIds) ? excludeIds : []);
      for (let offset = 0; ; offset += 20) {
        const cards = await listApprovedCards({ nodeId, cardType: "question", offset, signal });
        const available = cards.filter(candidate => !excluded.has(candidate.id));
        const card = available[reshuffle ? Math.floor(Math.random() * available.length) : 0];
        if (card) return card;
        if (cards.length < 20) break;
      }
      return null;
    }
  }

  function listCardInteractions({ cardId, cardIds, nodeId, feedSource, answeredSince, limit = 50, offset = 0, signal } = {}) {
    const query = {
      select: "id,user_id,card_id,node_id,is_correct,xp_earned,is_liked,answered_at,synced_at,feed_source,response_time_ms,selected_option,client_event_id,after_carousel",
      order: "answered_at.desc,id.desc", ...page(limit, offset)
    };
    const card = optionalId(cardId, "cardId");
    const node = optionalId(nodeId, "nodeId");
    if (card) query.card_id = "eq." + card;
    if (cardIds?.length) query.card_id = "in.(" + cardIds.map(id => requiredId(id, "cardIds")).join(",") + ")";
    if (node) query.node_id = "eq." + node;
    if (answeredSince) query.answered_at = "gte." + new Date(answeredSince).toISOString();
    if (feedSource != null) {
      if (!contracts.isFeedSource(feedSource)) throw new TypeError("Origem do feed inválida.");
      query.feed_source = "eq." + feedSource;
    }
    return ownRows("user_card_interactions", query, signal);
  }

  function listLatestCardInteractions(cardIds, { signal } = {}) {
    if (!cardIds.length) return Promise.resolve([]);
    return rpc("get_latest_card_interactions", { p_card_ids: cardIds.map(id => requiredId(id, "cardIds")) }, signal);
  }

  function listDailyStats({ from, to, limit = 100, offset = 0, signal } = {}) {
    const query = new URLSearchParams({ order: "stat_date.desc", ...page(limit, offset) });
    if (from != null) query.append("stat_date", "gte." + date(from, "from"));
    if (to != null) query.append("stat_date", "lte." + date(to, "to"));
    return ownRows("user_daily_stats", query, signal);
  }

  function listForYouQuestionsSince(since, { limit = 100, offset = 0, signal } = {}) {
    return ownRows("user_card_interactions", {
      select: "answered_at,feed_cards!inner(card_type)",
      "feed_cards.card_type": "eq.question",
      feed_source: "eq.for_you",
      answered_at: "gte." + new Date(since).toISOString(),
      order: "answered_at.desc,id.desc",
      ...page(limit, offset)
    }, signal);
  }

  function listSavedCards({ cardId, limit = 50, offset = 0, signal } = {}) {
    const query = { order: "saved_at.desc,card_id.desc", ...page(limit, offset) };
    if (cardId != null) query.card_id = "eq." + requiredId(cardId, "cardId");
    return ownRows("user_saved_cards", query, signal);
  }

  function listDailyQuests({ day, limit = 20, offset = 0, signal } = {}) {
    return ownRows("user_daily_quests", {
      quest_date: "eq." + date(day, "day"),
      order: "quest_code.asc,id.asc",
      ...page(limit, offset)
    }, signal);
  }

  function listStoreItems({ limit = 20, offset = 0, signal } = {}) {
    return rows("store_items", { is_active: "eq.true", order: "price_coins.asc,code.asc", ...page(limit, offset) }, signal);
  }

  function listInventory({ limit = 50, offset = 0, signal } = {}) {
    return ownRows("user_inventory", { order: "created_at.desc,id.desc", ...page(limit, offset) }, signal);
  }

  function listLeagues({ limit = 50, offset = 0, signal } = {}) {
    return rows("leagues", { select: "id,name,is_private,tier_level,created_at", order: "tier_level.asc,id.asc", ...page(limit, offset) }, signal);
  }

  function listLeagueMemberships({ limit = 50, offset = 0, signal } = {}) {
    return ownRows("league_members", { order: "joined_at.desc,league_id.asc", ...page(limit, offset) }, signal);
  }

  function listLeagueLeaderboard({ leagueId, limit = 50, offset = 0, signal } = {}) {
    return rows("league_leaderboard", {
      select: LEADERBOARD_COLUMNS,
      league_id: "eq." + requiredId(leagueId, "leagueId"),
      order: "weekly_xp.desc,user_id.asc",
      ...page(limit, offset)
    }, signal);
  }

  async function getOnboardingSequence({ examTemplateId, signal } = {}) {
    const result = await rpc("get_onboarding_sequence", { p_exam_template_id: optionalId(examTemplateId, "examTemplateId") }, signal);
    const normalized = contracts.normalizeOnboarding(result);
    if (normalized.success) {
      await completeConceptKeys(normalized.steps.flatMap(step => [step.card, step.reinforcement_card, step.bonus_card]), signal);
    }
    return normalized;
  }

  async function completeConceptKeys(cards, signal) {
    const missing = cards.filter(card => card && !card.concept_key && ["question", "carousel", "flashcard"].includes(card.card_type));
    if (!missing.length) return;
    const ids = [...new Set(missing.map(card => requiredId(card.id, "card.id")))];
    const records = await rows("feed_cards", { select: "id,concept_key", status: "eq.aprovado", id: "in.(" + ids.join(",") + ")" }, signal).catch(() => []);
    const concepts = new Map(records.map(card => [card.id, card.concept_key]));
    for (const card of missing) if (concepts.has(card.id)) card.concept_key = concepts.get(card.id);
  }

  async function getExploreFeed({ mode = "browse", disciplineId, nodeId, difficultyTier = null, bancas = null, excludeIds = null, limit = 20, offset = 0, signal } = {}) {
    if (!EXPLORE_MODES.includes(mode)) throw new TypeError("Modo do Explorar inválido.");
    if (difficultyTier !== null && !contracts.isDifficultyTier(difficultyTier)) throw new TypeError("Nível de dificuldade inválido.");
    const allowedBoards = contracts.EXPLORE_BOARDS || ["PAPIRAGRAM", "CEBRASPE", "FGV", "FCC"];
    let cleanBancas = null;
    if (bancas != null) {
      if (!Array.isArray(bancas)) throw new TypeError("Filtro de bancas inválido.");
      const normalized = [...new Set(bancas.map(b => contracts.normalizeBoard ? contracts.normalizeBoard(b) : String(b || "").trim().toUpperCase()).filter(Boolean))];
      for (const b of normalized) {
        if (!allowedBoards.includes(b)) throw new TypeError("Banca inválida no filtro.");
      }
      if (normalized.length) cleanBancas = normalized;
    }
    const cleanExcludeIds = Array.isArray(excludeIds)
      ? [...new Set(excludeIds.map(id => String(id || "").trim()).filter(id => UUID.test(id)))]
      : [];
    page(limit, offset, 50);
    const baseBody = {
      p_mode: mode,
      p_discipline_id: optionalId(disciplineId, "disciplineId"),
      p_node_id: optionalId(nodeId, "nodeId"),
      p_difficulty_tier: difficultyTier,
      p_limit: limit,
      p_offset: cleanExcludeIds.length ? 0 : offset
    };
    const fullBody = {
      ...baseBody,
      ...(cleanBancas ? { p_bancas: cleanBancas } : {}),
      ...(cleanExcludeIds.length ? { p_exclude_ids: cleanExcludeIds } : {})
    };
    let result;
    try {
      result = await rpc("get_explore_feed", fullBody, signal);
    } catch (error) {
      if (error?.code === "PGRST202" && !cleanBancas && cleanExcludeIds.length) {
        result = await rpc("get_explore_feed", { ...baseBody, p_offset: offset }, signal);
      } else {
        throw error;
      }
    }
    const normalized = contracts.normalizeExplore(result);
    if (!normalized.success) return normalized;
    await completeConceptKeys(normalized.items, signal);
    return { ...normalized, cards: normalized.items,
      pagination: result.pagination || { has_more: normalized.items.length === limit } };
  }

  function getUserAnalyticsDashboard({ days = 30, signal } = {}) {
    if (!ANALYTICS_PERIODS.includes(days)) throw new RangeError("Período de estatísticas inválido.");
    return rpc("get_user_analytics_dashboard", {
      p_days: days,
      p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone
    }, signal);
  }

  function getUserAnalyticsSnapshot({ templateId, includeCatalog = false, days = 84, signal } = {}) {
    const params = { p_exam_template_id: optionalId(templateId, "templateId"), p_days: days, p_include_catalog: includeCatalog };
    return rpc("get_user_analytics_snapshot", params, signal);
  }

  async function getErrorNotebook({ disciplineId, priority, nodeId, resolved = false, limit = 20, before, includeCards = false, onlyEvolving = false } = {}) {
    const result = await rpc("get_error_notebook", {
      p_discipline_id: optionalId(disciplineId, "disciplineId"), p_priority: priority || null,
      p_node_id: optionalId(nodeId, "nodeId"), p_resolved: resolved, p_limit: limit,
      p_before_at: before?.at || null, p_before_id: optionalId(before?.id, "cursor"), p_include_cards: includeCards,
      p_only_evolving: Boolean(onlyEvolving)
    });
    if (!result.success || !includeCards) return result;
    return { ...result, items: result.items.map(item => ({ ...item, card: contracts.normalizeApprovedCard(item.card) })) };
  }

  function countMockExamCandidates(filters = {}, { signal } = {}) {
    const clean = filters && typeof filters === "object" ? filters : {};
    const discRaw = clean.disciplineIds || clean.discipline_ids;
    const nodeRaw = clean.nodeIds || clean.node_ids;
    const tierRaw = clean.cognitiveTiers || clean.cognitive_tiers;
    return rpc("count_mock_exam_candidates", {
      p_filters: {
        discipline_ids: Array.isArray(discRaw) ? discRaw.map(id => requiredId(id, "disciplina")) : [],
        node_ids: Array.isArray(nodeRaw) ? nodeRaw.map(id => requiredId(id, "assunto")) : [],
        bancas: Array.isArray(clean.bancas) ? clean.bancas.map(String).filter(Boolean) : [],
        cognitive_tiers: Array.isArray(tierRaw) ? tierRaw.map(String).filter(Boolean) : [],
        source_mode: String(clean.sourceMode || clean.source_mode || "misto")
      }
    }, signal);
  }

  function startMockExam({
    mode = "custom",
    quantity = 20,
    criterion = null,
    scoringRule = null,
    scoring_rule = null,
    disciplines = null,
    disciplineIds = null,
    discipline_ids = null,
    nodes = null,
    nodeIds = null,
    node_ids = null,
    bancas = null,
    cognitiveTiers = null,
    cognitive_tiers = null,
    sourceMode = "misto",
    source_mode = null,
    timerMode = "free",
    timer_mode = null,
    timerSeconds = 0,
    timer_seconds = null
  } = {}) {
    const discList = disciplines || disciplineIds || discipline_ids;
    const nodeList = nodes || nodeIds || node_ids;
    const tierList = cognitiveTiers || cognitive_tiers;
    return rpc("start_papiragram_mock_exam", {
      p_mode: mode,
      p_quantity: quantity,
      p_criterion: criterion || null,
      p_discipline_ids: Array.isArray(discList) && discList.length ? discList.map(id => requiredId(id, "disciplina")) : null,
      p_node_ids: Array.isArray(nodeList) && nodeList.length ? nodeList.map(id => requiredId(id, "assunto")) : null,
      p_bancas: Array.isArray(bancas) && bancas.length ? bancas.map(String) : null,
      p_cognitive_tiers: Array.isArray(tierList) && tierList.length ? tierList.map(String) : null,
      p_source_mode: source_mode || sourceMode || "misto",
      p_timer_mode: timer_mode || timerMode || "free",
      p_timer_seconds: Number(timer_seconds ?? timerSeconds ?? 0) || 0,
      p_scoring_rule: scoring_rule || scoringRule || null
    });
  }

  function finishMockExam(id, { elapsedMs, responses }) {
    return rpc("finish_papiragram_mock_exam", {
      p_exam_id: requiredId(id, "simulado"), p_elapsed_ms: elapsedMs, p_responses: responses
    });
  }

  function getMockExamHistory(id) {
    return rpc("get_papiragram_mock_exams", { p_exam_id: optionalId(id, "simulado") });
  }

  function createSharedMockExam({
    sourceExamId = null,
    title = null,
    disciplines = null,
    disciplineIds = null,
    nodes = null,
    nodeIds = null,
    bancas = null,
    cognitiveTiers = null,
    sourceMode = "misto",
    quantity = 5,
    timerMode = "free",
    timerSeconds = 0,
    scoringRule = null
  } = {}) {
    const discList = disciplines || disciplineIds;
    const nodeList = nodes || nodeIds;
    return rpc("create_shared_mock_exam", {
      p_source_exam_id: optionalId(sourceExamId, "simulado"),
      p_title: title || null,
      p_discipline_ids: Array.isArray(discList) && discList.length ? discList.map(id => requiredId(id, "disciplina")) : null,
      p_node_ids: Array.isArray(nodeList) && nodeList.length ? nodeList.map(id => requiredId(id, "assunto")) : null,
      p_bancas: Array.isArray(bancas) && bancas.length ? bancas.map(String) : null,
      p_cognitive_tiers: Array.isArray(cognitiveTiers) && cognitiveTiers.length ? cognitiveTiers.map(String) : null,
      p_source_mode: sourceMode || "misto",
      p_quantity: quantity,
      p_timer_mode: timerMode || "free",
      p_timer_seconds: Number(timerSeconds || 0),
      p_scoring_rule: scoringRule || null
    });
  }

  function getSharedMockExam(token) {
    return publicRequest("rpc/get_shared_mock_exam", {
      body: { p_token: String(token || "").trim().toLowerCase() }
    });
  }

  function submitSharedMockExam(token, { elapsedMs, responses, attemptId }) {
    return publicRequest("rpc/submit_shared_mock_exam", {
      body: {
        p_token: String(token || "").trim().toLowerCase(),
        p_elapsed_ms: Number(elapsedMs || 0),
        p_responses: attemptId ? { ...responses, attempt_id: attemptId } : responses || {}
      }
    });
  }

  function getUnbeatenRecords() {
    return rpc("get_unbeaten_records", {});
  }

  function startUnbeatenRun({ disciplineId = null, banca = null } = {}) {
    return rpc("start_unbeaten_run", {
      p_discipline_id: optionalId(disciplineId, "disciplina"),
      p_banca: banca ? String(banca) : null
    });
  }

  function submitUnbeatenAnswer({ sessionId, cardId, selectedOption, clientEventId = null }) {
    const payload = {
      p_session_id: requiredId(sessionId, "sessão"),
      p_card_id: requiredId(cardId, "card"),
      p_selected_option: String(selectedOption || "")
    };
    if (clientEventId) payload.p_client_event_id = String(clientEventId);
    return rpc("submit_unbeaten_answer", payload);
  }

  function abortUnbeatenRun(sessionId) {
    return rpc("abort_unbeaten_run", { p_session_id: requiredId(sessionId, "sessão") });
  }

  function purchaseStoreItem(itemCode, { signal } = {}) {
    if (typeof itemCode !== "string" || !itemCode.trim()) throw new TypeError("Código do item inválido.");
    return rpc("purchase_store_item", { p_item_code: itemCode }, signal);
  }

  function openPapiroVault({ signal } = {}) {
    return rpc("open_papiro_vault", { p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone }, signal);
  }

  const COSMETIC_COLUMNS = { moldura: "equipped_frame", titulo: "equipped_title" };

  async function equipCosmetic(item) {
    const column = Object.hasOwn(COSMETIC_COLUMNS, item.slot) && COSMETIC_COLUMNS[item.slot];
    if (!column) throw new TypeError("Slot cosmético inválido.");
    const itemId = requiredId(item.id, "item.id");
    const [inventory, profile] = await Promise.all([listInventory(), getProfile()]);
    const owned = inventory.find(row => row.item_id === itemId && row.slot === item.slot && row.quantity > 0);
    if (!owned || !profile) throw new Error("Esse item ainda não está no seu inventário.");

    const target = { id: "eq." + owned.id, slot: "eq." + item.slot };
    const patch = (table, query, body) => request(table, {
      method: "PATCH", userScoped: true, query, body, prefer: "return=representation"
    });
    const cleared = await patch("user_inventory", {
      slot: target.slot, id: "neq." + owned.id, is_equipped: "eq.true"
    }, { is_equipped: false });
    let equippedHere = false;
    try {
      const equipped = await patch("user_inventory", target, { is_equipped: true });
      if (equipped.length !== 1) throw new Error("O item não pôde ser equipado.");
      equippedHere = !owned.is_equipped;
      const updated = await patch("papiragram_profiles", {}, { [column]: item.code });
      if (updated[0]?.[column] !== item.code) throw new Error("O perfil ainda não confirmou o cosmético.");
      return updated[0];
    } catch (error) {
      if (equippedHere) await patch("user_inventory", target, { is_equipped: false }).catch(() => {});
      if (cleared[0]) await patch("user_inventory", {
        id: "eq." + cleared[0].id, slot: target.slot
      }, { is_equipped: true }).catch(() => {});
      throw error;
    }
  }

  function completeOnboarding({ template, boards, skipped }) {
    return rpc("complete_papiragram_onboarding", { p_template: template || null, p_boards: boards,
      p_skipped: skipped, p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
  }

  async function getFirstCard() {
    const card = await rpc("get_papiragram_first_card", {});
    return card ? contracts.normalizeApprovedCard(card) : null;
  }

  function getCheckoutStatus(order) {
    return rpc("get_papiragram_checkout_status", { p_order: requiredId(order, "order") });
  }

  function updateOnboardingPreferences({ examTemplateId, dailyGoal, signal }) {
    if (![5, 15, 30].includes(dailyGoal)) throw new RangeError("Meta diária inválida.");
    return rpc("update_onboarding_preferences", {
      p_exam_template_id: requiredId(examTemplateId, "examTemplateId"),
      p_daily_goal: dailyGoal,
      p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone
    }, signal);
  }

  function submitCardAnswer({ cardId, cardType, feedSource, optionId = null, isCorrect = null, elapsedMs = null,
    clientEventId = null, afterCarousel, answeredAt, timezone, achievementContext, signal, expectedUserId }) {
    if (!contracts.isFeedSource(feedSource)) throw new TypeError("Origem do feed inválida.");
    const timedOut = feedSource === "weekend_challenge" && isCorrect === false && optionId === null &&
      Number.isInteger(elapsedMs) && elapsedMs >= 90000 && elapsedMs <= 2147483647;
    if (!timedOut && (isCorrect !== null || optionId !== null)) {
      if (cardType !== "poll" && typeof isCorrect !== "boolean") throw new TypeError("Resultado da alternativa inválido.");
      optionId = contracts.normalizeCardAnswer({ cardId, feedSource, optionId, elapsedMs: elapsedMs ?? 0 }).optionId;
    }
    const eventId = clientEventId || window.Papiragram?.generateClientEventId?.() || null;
    const selfAssessment = cardType === "flashcard" ||
      (cardType == null && ["lembrei", "esqueci"].includes(optionId));
    const userId = expectedUserId || window.mhSync?.getSessionUserId?.();
    const body = {
      p_card_id: requiredId(cardId, "cardId"),
      p_feed_source: feedSource,
      p_is_correct: selfAssessment ? isCorrect : null,
      p_response_time_ms: elapsedMs,
      p_selected_option: optionId,
      p_tz: timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      p_client_event_id: eventId,
      p_after_carousel: Boolean(afterCarousel),
      p_answered_at: answeredAt == null ? null : new Date(answeredAt).toISOString()
    };
    const submitted = achievementContext
      ? rpc("submit_card_answer", { ...body, p_achievement_context: achievementContext }, signal, userId)
        .catch(error => {
          if (error.code !== "PGRST202") throw error;
          return rpc("submit_card_answer", body, signal, userId);
        })
      : rpc("submit_card_answer", body, signal, userId);
    return submitted.then(result => window.Papiragram?.achievementClient?.confirmed(userId, result) || result);
  }

  async function getFocusCatalogCounts({ signal } = {}) {
    const result = await rpc("get_focus_catalog_counts", {}, signal);
    if (!result?.success) return { success: false, counts: [] };
    return { success: true, counts: Array.isArray(result.counts) ? result.counts : [] };
  }

  async function searchFocusCards({ query = "", nodeId = null, limit = 40, offset = 0, signal } = {}) {
    const cleanQuery = String(query || "").trim();
    const cleanNodeId = optionalId(nodeId, "nodeId");
    const safeLimit = Math.min(Math.max(1, Number(limit) || 40), 60);
    const safeOffset = Math.max(0, Number(offset) || 0);
    const result = await rpc("search_focus_cards", {
      p_query: cleanQuery,
      p_node_id: cleanNodeId,
      p_limit: safeLimit,
      p_offset: safeOffset
    }, signal);
    if (!result?.success) {
      return { success: false, items: [], cards: [], has_more: false, error: result?.error || null };
    }
    const items = (Array.isArray(result.items) ? result.items : []).map(card =>
      contracts.normalizeApprovedCard({ ...card, status: "aprovado" })
    );
    return {
      success: true,
      items,
      cards: items,
      has_more: Boolean(result.has_more)
    };
  }

  async function getForYouQueue({ limit = 10, excludeIds = [], signal } = {}) {
    const result = await rpc("get_for_you_queue", {
      p_limit: limit,
      p_exclude_ids: Array.isArray(excludeIds) ? excludeIds : []
    }, signal);
    if (result.success && Array.isArray(result.cards)) {
      result.cards = result.cards.map(card => contracts.isFlashcard(card) ? contracts.normalizeApprovedCard(card) : card);
    }
    return result;
  }

  async function getSandwichPair({ cardId, excludeIds = [], signal } = {}) {
    const result = await rpc("get_sandwich_pair", {
      p_card_id: requiredId(cardId, "cardId"),
      p_exclude_ids: Array.isArray(excludeIds) ? excludeIds : []
    }, signal);
    if (result.success) await completeConceptKeys([result.reinforcement, result.validation], signal);
    return result;
  }

  function setCareerGroup(careerGroup) {
    if (!["policial", "tribunais", "fiscal", "geral"].includes(careerGroup)) throw new TypeError("Carreira inválida.");
    return request("papiragram_profiles", {
      method: "PATCH", userScoped: true, body: { career_group: careerGroup }, prefer: "return=minimal"
    });
  }

  function upsertOwnRows(table, keys, body, resolution, { signal, expectedUserId } = {}) {
    return request(table, {
      query: { on_conflict: keys }, ownInsert: true, body, signal, expectedUserId,
      prefer: "resolution=" + resolution + ",return=minimal"
    });
  }

  function addActiveNodes(nodes) {
    return upsertOwnRows("user_active_nodes", "user_id,node_id", nodes.map(node => ({
      node_id: requiredId(node.node_id, "node_id"),
      discipline_id: requiredId(node.discipline_id, "discipline_id")
    })), "ignore-duplicates");
  }

  function upsertNodeFsrs(state, { initialize = false } = {}) {
    return rpc("set_papiragram_topic_focus", {
      p_node_id: requiredId(state.node_id, "nodeId"),
      p_focus_state: state.focus_state,
      p_initialize: initialize
    });
  }

  function setCardSaved(cardId, saved, options = {}) {
    const id = requiredId(cardId, "cardId");
    const { signal, answerEvent, expectedUserId } = options;
    const userId = expectedUserId || window.mhSync?.getSessionUserId?.();
    return rpc("set_papiragram_card_saved", {
      p_card_id: id, p_saved: Boolean(saved), p_answer_event: answerEvent || null
    }, signal, userId).then(result => window.Papiragram?.achievementClient?.confirmed(userId, result) || result);
  }

  async function publicRequest(path, { query, body, method, prefer, extraHeaders = {} } = {}) {
    const config = window.ESTUDOS_SYNC_CONFIG || {};
    if (!config.url || !config.anonKey) throw apiError("Supabase não configurado.", "SUPABASE_UNCONFIGURED");
    const session = await window.mhSync?.getAccessSession?.().catch(() => null);
    const url = new URL("/rest/v1/" + path, config.url);
    if (query) url.search = new URLSearchParams(query).toString();
    const headers = { apikey: config.anonKey, Accept: "application/json", ...extraHeaders };
    if (session?.accessToken) headers.Authorization = "Bearer " + session.accessToken;
    if (prefer) headers.Prefer = prefer;
    const options = { headers, cache: "no-store", method };
    if (body !== undefined) {
      options.method = method || "POST";
      options.body = JSON.stringify(body);
      headers["Content-Type"] = "application/json";
    }
    const response = await fetch(url, options);
    if (response.ok) {
      if (response.status === 204 || prefer?.includes("return=minimal")) return null;
      return response.json().catch(() => null);
    }
    const error = await response.json().catch(() => null);
    throw apiError(error?.message || "O Supabase respondeu com HTTP " + response.status + ".", error?.code, response.status);
  }

  function submitCardReport(record) {
    return publicRequest("card_reports", {
      method: "POST",
      body: [record],
      prefer: "return=minimal",
      extraHeaders: record?.reporter_key ? { "x-reporter-key": String(record.reporter_key) } : {}
    });
  }

  function listResolvedCardReports({ reporterKey } = {}) {
    if (!reporterKey) return Promise.resolve([]);
    return publicRequest("card_reports", {
      query: {
        select: "id,card_id,reason,status,resolution_note,resolved_at",
        reporter_key: "eq." + reporterKey,
        status: "in.(corrigido,anulado)",
        order: "resolved_at.desc",
        limit: "50"
      },
      extraHeaders: { "x-reporter-key": String(reporterKey) }
    }).then(data => Array.isArray(data) ? data : []);
  }

  async function fetchPublicTaxonomyMap(ids = []) {
    const unique = [...new Set((ids || []).filter(id => UUID.test(String(id || ""))))];
    if (!unique.length) return new Map();
    const rowsData = await publicRequest("taxonomy_nodes", {
      query: {
        select: "id,name,slug,sort_order", id: "in.(" + unique.join(",") + ")",
        is_active: "eq.true", order: TAXONOMY_ORDER
      }
    }).catch(() => []);
    return new Map((Array.isArray(rowsData) ? rowsData : []).map(r => [r.id, r]));
  }

  async function listGuestStoryDisciplines() {
    const data = await publicRequest("rpc/get_papiragram_story_disciplines");
    return Array.isArray(data) ? data : [];
  }

  async function getApprovedCardById(cardId) {
    if (!UUID.test(String(cardId || ""))) return null;
    const data = await publicRequest("feed_cards", {
      query: {
        select: CARD_COLUMNS,
        id: "eq." + cardId,
        status: "eq.aprovado",
        limit: "1"
      }
    });
    const raw = Array.isArray(data) ? data[0] : null;
    if (!raw) return null;
    const normalized = contracts.normalizeApprovedCard({ ...raw, status: "aprovado" });
    const taxMap = await fetchPublicTaxonomyMap([normalized.discipline_id, normalized.primary_node_id]);
    const disc = taxMap.get(normalized.discipline_id);
    const topic = taxMap.get(normalized.primary_node_id);
    if (disc?.name) normalized._disciplineName = disc.name;
    if (disc?.slug) normalized._disciplineSlug = disc.slug;
    if (topic?.name) normalized._topicName = topic.name;
    return normalized;
  }

  async function registerPublishedChallenge({ cardId, ticket = null } = {}) {
    return rpc("register_published_challenge", {
      p_card_id: requiredId(cardId, "cardId"),
      p_ticket: optionalId(ticket, "ticket")
    });
  }

  async function getPublishedChallengeCard({ cardId = null, shortId = null, ticket = null } = {}) {
    const cleanCard = optionalId(cardId, "cardId");
    const cleanTicket = optionalId(ticket, "ticket");
    try {
      const raw = await publicRequest("rpc/get_published_challenge_card", {
        body: { p_card_id: cleanCard, p_short_id: shortId || null, p_ticket: cleanTicket }
      });
      if (!raw) return null;
      const isArchived = raw.status === "arquivado" || Boolean(raw.challenge_archived);
      const normalized = contracts.normalizeApprovedCard({ ...raw, status: "aprovado" });
      normalized.status = isArchived ? "arquivado" : "aprovado";
      normalized.challenge_archived = isArchived;
      if (raw.discipline_name) normalized._disciplineName = raw.discipline_name;
      if (raw.discipline_slug) normalized._disciplineSlug = raw.discipline_slug;
      if (raw.topic_name) normalized._topicName = raw.topic_name;
      return normalized;
    } catch (error) {
      if (error?.code !== "PGRST202") throw error;
      return cleanCard ? getApprovedCardById(cleanCard) : null;
    }
  }

  async function listGuestMiniSeriesQuestions({ disciplineId = null, nodeId = null, excludeId = null, limit = 3 } = {}) {
    const safeLimit = Math.min(Math.max(1, Number(limit) || 3), 10);
    try {
      const res = await publicRequest("rpc/get_guest_mini_series_questions", {
        body: {
          p_discipline_id: optionalId(disciplineId, "disciplineId"),
          p_node_id: optionalId(nodeId, "nodeId"),
          p_exclude_id: optionalId(excludeId, "excludeId"),
          p_limit: safeLimit
        }
      });
      if (!res?.success) return [];
      return (Array.isArray(res.items) ? res.items : []).map(r => {
        const card = contracts.normalizeApprovedCard({ ...r, status: "aprovado" });
        if (r._disciplineName) card._disciplineName = r._disciplineName;
        if (r._disciplineSlug) card._disciplineSlug = r._disciplineSlug;
        if (r._topicName) card._topicName = r._topicName;
        return card;
      });
    } catch (error) {
      if (error?.code !== "PGRST202") throw error;
    }
    const picked = [];
    const seen = new Set(excludeId ? [String(excludeId)] : []);
    const prioritizeFast = cards => {
      const classify = window.Papiragram?.feedEngine?.getQuestionComplexity;
      return [...cards].sort((a, b) => {
        const ca = typeof classify === "function" ? classify(a) : (a.difficulty_tier === "letra_lei" ? 1 : 2);
        const cb = typeof classify === "function" ? classify(b) : (b.difficulty_tier === "letra_lei" ? 1 : 2);
        return (ca === 1 ? 0 : 1) - (cb === 1 ? 0 : 1);
      });
    };
    const collect = async query => {
      query["content_payload->>formato"] = "in.(certo_errado,multipla_escolha)";
      if (excludeId && UUID.test(String(excludeId))) query.id = "neq." + excludeId;
      const rowsData = await publicRequest("feed_cards", { query });
      if (!Array.isArray(rowsData) || !rowsData.length) return;
      const normalized = rowsData.map(r => contracts.normalizeApprovedCard({ ...r, status: "aprovado" }));
      for (const card of prioritizeFast(normalized)) {
        if (picked.length >= safeLimit) break;
        if (seen.has(card.id)) continue;
        seen.add(card.id);
        picked.push(card);
      }
    };
    if (nodeId && UUID.test(String(nodeId))) {
      await collect({
        select: CARD_COLUMNS,
        card_type: "eq.question",
        status: "eq.aprovado",
        primary_node_id: "eq." + nodeId,
        limit: "20"
      });
    }
    if (picked.length < safeLimit && disciplineId && UUID.test(String(disciplineId))) {
      await collect({
        select: CARD_COLUMNS,
        card_type: "eq.question",
        status: "eq.aprovado",
        discipline_id: "eq." + disciplineId,
        limit: "20"
      });
    }
    const taxMap = await fetchPublicTaxonomyMap([
      ...picked.map(c => c.discipline_id),
      ...picked.map(c => c.primary_node_id)
    ]);
    for (const card of picked) {
      const disc = taxMap.get(card.discipline_id);
      const topic = taxMap.get(card.primary_node_id);
      if (disc?.name) card._disciplineName = disc.name;
      if (disc?.slug) card._disciplineSlug = disc.slug;
      if (topic?.name) card._topicName = topic.name;
    }
    return picked;
  }

  async function listNextChallengeQuestion({ disciplineId = null, nodeId = null, excludeId = null } = {}) {
    try {
      const res = await publicRequest("rpc/get_next_challenge_question", {
        body: {
          p_discipline_id: optionalId(disciplineId, "disciplineId"),
          p_node_id: optionalId(nodeId, "nodeId"),
          p_exclude_id: optionalId(excludeId, "excludeId")
        }
      });
      if (!res?.success || !res.card) return null;
      return contracts.normalizeApprovedCard({ ...res.card, status: "aprovado" });
    } catch (error) {
      if (error?.code !== "PGRST202") return null;
    }
    const query = {
      select: CARD_COLUMNS,
      card_type: "eq.question",
      "content_payload->>formato": "in.(certo_errado,multipla_escolha)",
      status: "eq.aprovado",
      limit: "10"
    };
    if (nodeId && UUID.test(String(nodeId))) query.primary_node_id = "eq." + nodeId;
    else if (disciplineId && UUID.test(String(disciplineId))) query.discipline_id = "eq." + disciplineId;
    if (excludeId && UUID.test(String(excludeId))) query.id = "neq." + excludeId;
    let data = await publicRequest("feed_cards", { query }).catch(() => []);
    if ((!Array.isArray(data) || !data.length) && query.primary_node_id && disciplineId && UUID.test(String(disciplineId))) {
      delete query.primary_node_id;
      query.discipline_id = "eq." + disciplineId;
      data = await publicRequest("feed_cards", { query }).catch(() => []);
    }
    if (!Array.isArray(data) || !data.length) return null;
    const chosen = data[Math.floor(Math.random() * data.length)];
    return chosen ? contracts.normalizeApprovedCard({ ...chosen, status: "aprovado" }) : null;
  }

  window.mhPapiragramApi = Object.freeze({
    isAdmin,
    createStudioClient,
    getProfile,
    getAccess,
    getCatalogPolicy,
    getCatalogSupplementCards,
    getStudyNextQuestion,
    registerPublishedChallenge,
    getPublishedChallengeCard,
    recordFunnel: (name, key, properties, userId) =>
      rpc("record_papiragram_funnel", { p_name: name, p_key: key, p_properties: properties }, undefined, userId),
    getProfilePhoto,
    saveProfilePhoto,
    ensureProfile,
    listOnboardingReferences,
    listExamTemplates,
    listExamTemplateNodes,
    listTaxonomyNodes,
    listActiveNodes,
    listNodeFsrs,
    listApprovedCards,
    listCardInteractions,
    listLatestCardInteractions,
    listDailyStats,
    listForYouQuestionsSince,
    listSavedCards,
    getSavedCard: async (id, userId) => {
      const cards = await request("feed_cards", { query: { select: CARD_COLUMNS,
        id: "eq." + requiredId(id, "cardId"), limit: 1 }, expectedUserId: userId });
      return cards[0] || null;
    },
    listDailyQuests,
    listStoreItems,
    listInventory,
    listLeagues,
    listLeagueMemberships,
    listLeagueLeaderboard,
    getOnboardingSequence,
    getExploreFeed,
    getForYouQueue,
    getFocusCatalogCounts,
    searchFocusCards,
    getSandwichPair,
    getUserAnalyticsDashboard,
    getUserAnalyticsSnapshot,
    getDailyDisciplines: day => rpc("get_papiragram_daily_disciplines", { p_day: day }),
    getErrorNotebook,
    countMockExamCandidates,
    startMockExam,
    finishMockExam,
    getMockExamHistory,
    createSharedMockExam,
    getSharedMockExam,
    submitSharedMockExam,
    getUnbeatenRecords,
    startUnbeatenRun,
    submitUnbeatenAnswer,
    abortUnbeatenRun,
    purchaseStoreItem,
    openPapiroVault,
    equipCosmetic,
    updateOnboardingPreferences,
    completeOnboarding,
    getFirstCard,
    getCheckoutStatus,
    submitCardAnswer,
    setCareerGroup,
    addActiveNodes,
    upsertNodeFsrs,
    setCardSaved,
    getAchievements: userId => rpc("get_papiragram_achievements", {}, undefined, userId),
    recordAchievementEvents: (facts, { signal, expectedUserId } = {}) =>
      rpc("record_papiragram_achievement_events", { p_events: facts }, signal, expectedUserId)
        .then(result => window.Papiragram?.achievementClient?.confirmed(expectedUserId, result) || result),
    submitCardReport,
    listResolvedCardReports,
    getApprovedCardById,
    listGuestMiniSeriesQuestions,
    listGuestStoryDisciplines,
    listNextChallengeQuestion
  });
})();
