-- Estabilização pré-pausa (Pacote 1):
-- 1. search_focus_cards: aceita foco por disciplina inteira (discipline_id = p_node_id)
-- 2. Coerência de enforce_freemium = false em get_explore_feed, get_error_notebook,
--    get_papiragram_mock_exams e get_user_analytics_dashboard (mantendo Simulados
--    Compartilhados exclusivos Pro em create_shared_mock_exam / submit_shared_mock_exam)
-- 3. submit_unbeaten_answer: idempotência por (session_id, card_id) / p_client_event_id
--    e lock em papiragram_profiles antes de consume_card
-- 4. get_error_notebook: parâmetro opcional p_only_evolving (consecutive_correct = 1) no SQL

BEGIN;

-- 1. search_focus_cards: suportar foco por disciplina inteira
CREATE OR REPLACE FUNCTION public.search_focus_cards(
  p_query text DEFAULT '',
  p_node_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 40,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_q text := btrim(public.pg_norm_search(p_query));
  v_q_compact text := regexp_replace(btrim(public.pg_norm_search(p_query)), '[.\s/_-]+', '', 'g');
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 40), 1), 60);
  v_offset integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_items jsonb;
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;
  IF papiragram_private.freemium_enabled() AND NOT papiragram_private.is_pro(v_user_id) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PRO_REQUIRED', 'trigger', 'filter');
  END IF;

  WITH matches AS (
    SELECT
      fc.id,
      fc.card_type,
      fc.status,
      fc.discipline_id,
      fc.primary_node_id,
      fc.secondary_node_ids,
      fc.difficulty_tier,
      fc.content_payload,
      fc.created_at,
      fc.concept_key,
      fc.legal_refs,
      CASE
        WHEN v_q = '' THEN 1
        WHEN EXISTS (
          SELECT 1 FROM unnest(fc.legal_refs) ref
          WHERE public.pg_norm_search(ref) LIKE '%' || v_q || '%'
             OR (v_q_compact <> '' AND regexp_replace(public.pg_norm_search(ref), '[.\s/_-]+', '', 'g') LIKE '%' || v_q_compact || '%')
        ) THEN 0
        WHEN public.pg_norm_search(tn.name) LIKE '%' || v_q || '%'
          OR public.pg_norm_search(td.name) LIKE '%' || v_q || '%' THEN 1
        ELSE 2
      END AS match_rank
    FROM public.feed_cards fc
    LEFT JOIN public.taxonomy_nodes tn ON tn.id = fc.primary_node_id
    LEFT JOIN public.taxonomy_nodes td ON td.id = fc.discipline_id
    WHERE fc.status = 'aprovado'
      AND public.papiragram_card_matches_catalog_policy(
        fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
      )
      AND (
        p_node_id IS NULL
        OR fc.discipline_id = p_node_id
        OR fc.primary_node_id = p_node_id
        OR p_node_id = ANY(fc.secondary_node_ids)
      )
      AND (
        v_q = ''
        OR public.pg_norm_search(tn.name) LIKE '%' || v_q || '%'
        OR public.pg_norm_search(td.name) LIKE '%' || v_q || '%'
        OR public.pg_norm_search(fc.concept_key) LIKE '%' || v_q || '%'
        OR EXISTS (
          SELECT 1 FROM unnest(fc.legal_refs) ref
          WHERE public.pg_norm_search(ref) LIKE '%' || v_q || '%'
             OR (v_q_compact <> '' AND regexp_replace(public.pg_norm_search(ref), '[.\s/_-]+', '', 'g') LIKE '%' || v_q_compact || '%')
        )
        OR public.pg_norm_search(concat_ws(
          ' ',
          fc.content_payload->>'enunciado',
          fc.content_payload->>'titulo',
          fc.content_payload->>'title',
          fc.content_payload->>'texto',
          fc.content_payload->>'pergunta',
          fc.content_payload->>'legenda',
          fc.content_payload->>'ponto_chave'
        )) LIKE '%' || v_q || '%'
      )
    ORDER BY
      match_rank ASC,
      (fc.card_type = 'question') DESC,
      fc.created_at DESC,
      fc.id DESC
    LIMIT v_limit
    OFFSET v_offset
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'card_type', card_type,
        'status', status,
        'discipline_id', discipline_id,
        'primary_node_id', primary_node_id,
        'secondary_node_ids', COALESCE(secondary_node_ids, '{}'::uuid[]),
        'difficulty_tier', difficulty_tier,
        'content_payload', content_payload,
        'created_at', created_at,
        'concept_key', concept_key,
        'legal_refs', COALESCE(legal_refs, '{}'::text[])
      )
      ORDER BY match_rank ASC, (card_type = 'question') DESC, created_at DESC, id DESC
    ),
    '[]'::jsonb
  )
  INTO v_items
  FROM matches;

  RETURN jsonb_build_object(
    'success', true,
    'items', v_items,
    'has_more', jsonb_array_length(v_items) = v_limit
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.search_focus_cards(text, uuid, integer, integer) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.search_focus_cards(text, uuid, integer, integer) TO authenticated;

-- 2a. get_explore_feed: corrigir guarda invertida de freemium_enabled()
CREATE OR REPLACE FUNCTION public.get_explore_feed(
  p_mode text DEFAULT 'browse'::text,
  p_discipline_id uuid DEFAULT NULL::uuid,
  p_node_id uuid DEFAULT NULL::uuid,
  p_difficulty_tier text DEFAULT NULL::text,
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0,
  p_bancas text[] DEFAULT NULL::text[],
  p_exclude_ids uuid[] DEFAULT NULL::uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_is_pro boolean := false;
  v_freemium boolean := papiragram_private.freemium_enabled();
  v_has_active_nodes boolean := false;
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50);
  v_offset integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_mode text := COALESCE(p_mode, 'browse');
  v_items jsonb;
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
  v_bancas text[] := '{}'::text[];
  v_has_banca_filter boolean := false;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  SELECT COALESCE(
    ARRAY(
      SELECT DISTINCT public.papiragram_normalize_banca(b)
      FROM unnest(COALESCE(p_bancas, '{}'::text[])) AS b
      WHERE public.papiragram_normalize_banca(b) IS NOT NULL
    ),
    '{}'::text[]
  ) INTO v_bancas;

  v_bancas := COALESCE(v_bancas, '{}'::text[]);
  v_has_banca_filter := COALESCE(cardinality(v_bancas), 0) > 0;

  v_is_pro := papiragram_private.is_pro(v_user_id);
  IF v_mode NOT IN ('browse', 'saved', 'errors', 'light_review') THEN
    v_mode := 'browse';
  END IF;

  IF v_freemium AND NOT v_is_pro AND (
    v_mode IN ('saved', 'errors')
    OR p_discipline_id IS NOT NULL
    OR p_node_id IS NOT NULL
    OR p_difficulty_tier IS NOT NULL
    OR v_has_banca_filter
  ) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PRO_REQUIRED',
      'trigger', CASE v_mode WHEN 'saved' THEN 'caderno_cirurgico'
        WHEN 'errors' THEN 'virada_de_chave' ELSE 'filter' END
    );
  END IF;

  IF v_mode IN ('browse', 'light_review')
     AND p_discipline_id IS NULL
     AND p_node_id IS NULL
     AND p_difficulty_tier IS NULL
     AND NOT v_has_banca_filter THEN
    SELECT EXISTS (
      SELECT 1 FROM public.user_active_nodes WHERE user_id = v_user_id
    ) INTO v_has_active_nodes;

    IF NOT v_has_active_nodes AND NOT v_freemium THEN
      RETURN jsonb_build_object(
        'success', true,
        'mode', v_mode,
        'count', 0,
        'items', '[]'::jsonb,
        'notice', 'Selecione uma disciplina, tópico ou configure seu edital ativo.'
      );
    END IF;
  END IF;

  WITH latest_interactions AS (
    SELECT DISTINCT ON (uci.card_id)
      uci.card_id,
      uci.is_correct,
      uci.answered_at
    FROM public.user_card_interactions uci
    WHERE uci.user_id = v_user_id
      AND uci.invalidated_at IS NULL
    ORDER BY uci.card_id, uci.answered_at DESC, uci.id DESC
  ),
  ranked_cards AS (
    SELECT
      fc.id,
      fc.card_type,
      fc.discipline_id,
      fc.primary_node_id,
      fc.difficulty_tier,
      fc.content_payload,
      fc.created_at,
      li.is_correct AS last_is_correct,
      li.answered_at AS last_answered_at,
      (usc.card_id IS NOT NULL) AS is_saved,
      CASE
        WHEN li.card_id IS NULL THEN 0
        WHEN li.is_correct IS FALSE THEN 1
        ELSE 2
      END AS priority_rank,
      CASE
        WHEN v_mode = 'light_review' AND v_obj_only THEN
          CASE
            WHEN fc.content_payload->>'cognitive_tier' = 'memorizacao'
              OR fc.difficulty_tier::text = 'letra_lei'
              OR upper(COALESCE(fc.content_payload->>'banca', '')) = 'PAPIRAGRAM'
            THEN 0
            ELSE 1
          END
        ELSE 0
      END AS light_rank
    FROM public.feed_cards fc
    LEFT JOIN latest_interactions li ON li.card_id = fc.id
    LEFT JOIN public.user_saved_cards usc
      ON usc.user_id = v_user_id AND usc.card_id = fc.id
    WHERE fc.status = 'aprovado'
      AND (p_exclude_ids IS NULL OR NOT (fc.id = ANY(p_exclude_ids)))
      AND (p_discipline_id IS NULL OR fc.discipline_id = p_discipline_id)
      AND (
        p_node_id IS NULL
        OR fc.primary_node_id = p_node_id
        OR fc.secondary_node_ids @> ARRAY[p_node_id]
      )
      AND (
        p_discipline_id IS NOT NULL
        OR p_node_id IS NOT NULL
        OR p_difficulty_tier IS NOT NULL
        OR v_has_banca_filter
        OR v_mode IN ('saved', 'errors')
        OR (v_freemium AND NOT v_has_active_nodes)
        OR fc.primary_node_id IN (
          SELECT uan.node_id
          FROM public.user_active_nodes uan
          WHERE uan.user_id = v_user_id
        )
      )
      AND (NOT v_has_banca_filter OR public.papiragram_normalize_banca(fc.content_payload->>'banca') = ANY(v_bancas))
      AND (p_difficulty_tier IS NULL OR fc.difficulty_tier::text = p_difficulty_tier)
      AND (
        (v_mode = 'browse' AND public.papiragram_card_matches_catalog_policy(
          fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
        ))
        OR (v_mode = 'saved' AND usc.card_id IS NOT NULL)
        OR (v_mode = 'errors' AND li.is_correct IS FALSE AND (
          CASE WHEN v_obj_only
            THEN public.papiragram_is_objective_question(fc.card_type::text, fc.content_payload)
            ELSE fc.card_type = 'question'
          END
        ))
        OR (v_mode = 'light_review' AND (
          CASE WHEN v_obj_only THEN
            public.papiragram_card_matches_catalog_policy(
              fc.card_type::text, fc.content_payload, fc.dossier_id, true, v_v2_only
            )
          ELSE
            fc.card_type IN ('carousel', 'short_post', 'photo_post')
            AND (NOT v_v2_only OR fc.dossier_id IS NOT NULL)
          END
        ))
      )
    ORDER BY
      light_rank ASC,
      priority_rank ASC,
      li.answered_at ASC NULLS FIRST,
      fc.created_at DESC,
      fc.id DESC
    LIMIT v_limit
    OFFSET v_offset
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'card_type', card_type,
        'discipline_id', discipline_id,
        'primary_node_id', primary_node_id,
        'difficulty_tier', difficulty_tier,
        'content_payload', content_payload,
        'created_at', created_at,
        'last_is_correct', last_is_correct,
        'last_answered_at', last_answered_at,
        'is_saved', is_saved
      )
      ORDER BY light_rank ASC, priority_rank ASC, last_answered_at ASC NULLS FIRST, created_at DESC, id DESC
    ),
    '[]'::jsonb
  )
  INTO v_items
  FROM ranked_cards;

  RETURN jsonb_build_object(
    'success', true,
    'mode', v_mode,
    'count', jsonb_array_length(v_items),
    'items', v_items
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_explore_feed(text, uuid, uuid, text, integer, integer, text[], uuid[]) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_explore_feed(text, uuid, uuid, text, integer, integer, text[], uuid[]) TO authenticated;

-- 2b + 4. get_error_notebook: só exigir is_pro quando freemium_enabled() = true + filtro p_only_evolving no SQL
DROP FUNCTION IF EXISTS public.get_error_notebook(uuid, text, uuid, boolean, integer, timestamptz, uuid, boolean);

CREATE OR REPLACE FUNCTION public.get_error_notebook(
  p_discipline_id uuid DEFAULT NULL::uuid,
  p_priority text DEFAULT NULL::text,
  p_node_id uuid DEFAULT NULL::uuid,
  p_resolved boolean DEFAULT false,
  p_limit integer DEFAULT 20,
  p_before_at timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_before_id uuid DEFAULT NULL::uuid,
  p_include_cards boolean DEFAULT false,
  p_only_evolving boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
WITH account AS (
  SELECT p.user_id, p.active_exam_template_id AS template_id
  FROM public.papiragram_profiles p
  WHERE p.user_id = (SELECT auth.uid())
    AND (NOT papiragram_private.freemium_enabled() OR papiragram_private.is_pro(p.user_id))
),
policy AS (
  SELECT papiragram_private.objective_questions_only() AS obj_only
),
candidates AS (
  SELECT n.card_id, n.mistakes, n.consecutive_correct, n.last_error_at, n.resolved_at,
    CASE WHEN p_resolved THEN n.resolved_at ELSE n.last_error_at END AS cursor_at,
    f.discipline_id, COALESCE(d.name, 'Disciplina') AS discipline_name, f.primary_node_id AS node_id,
    COALESCE(t.name, 'Tópico') AS topic_title, COALESCE(e.editorial_tier, 'P3') AS priority_tier
  FROM account a
  CROSS JOIN policy pol
  JOIN public.user_error_notebook n ON n.user_id = a.user_id
  JOIN public.feed_cards f
    ON f.id = n.card_id
   AND f.status = 'aprovado'
   AND (
     (NOT pol.obj_only AND f.card_type = 'question')
     OR public.papiragram_is_objective_question(f.card_type::text, f.content_payload)
   )
  LEFT JOIN public.taxonomy_nodes d ON d.id = f.discipline_id
  LEFT JOIN public.taxonomy_nodes t ON t.id = f.primary_node_id
  LEFT JOIN public.exam_template_nodes e ON e.template_id = a.template_id AND e.node_id = f.primary_node_id
  WHERE n.invalidated_at IS NULL
    AND (n.resolved_at IS NOT NULL) = p_resolved
    AND (p_node_id IS NULL OR f.primary_node_id = p_node_id OR p_node_id = ANY(f.secondary_node_ids))
),
filtered AS (
  SELECT * FROM candidates c
  WHERE (p_discipline_id IS NULL OR c.discipline_id = p_discipline_id)
    AND (p_priority IS NULL OR c.priority_tier = p_priority)
    AND (NOT COALESCE(p_only_evolving, false) OR c.consecutive_correct = 1)
),
page_size AS (
  SELECT LEAST(50, GREATEST(1, COALESCE(p_limit, 20))) AS n
),
page AS (
  SELECT * FROM filtered
  WHERE p_before_at IS NULL OR (cursor_at, card_id) < (p_before_at, p_before_id)
  ORDER BY cursor_at DESC, card_id DESC
  LIMIT (SELECT n + 1 FROM page_size)
),
visible AS (
  SELECT * FROM page ORDER BY cursor_at DESC, card_id DESC LIMIT (SELECT n FROM page_size)
),
rows AS (
  SELECT v.*, left(f.content_payload->>'enunciado', 240) AS prompt,
    CASE WHEN p_include_cards THEN jsonb_build_object(
      'id', f.id, 'status', f.status, 'card_type', f.card_type, 'discipline_id', f.discipline_id,
      'primary_node_id', f.primary_node_id, 'secondary_node_ids', f.secondary_node_ids,
      'difficulty_tier', f.difficulty_tier, 'concept_key', f.concept_key,
      'content_payload', f.content_payload, 'created_at', f.created_at
    ) END AS card
  FROM visible v JOIN public.feed_cards f ON f.id = v.card_id
)
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM account) THEN jsonb_build_object('success', false, 'code', 'PRO_REQUIRED', 'trigger', 'virada_de_chave')
  ELSE jsonb_build_object(
    'success', true,
    'total', (SELECT count(*) FROM filtered),
    'items', COALESCE((SELECT jsonb_agg(to_jsonb(rows) ORDER BY cursor_at DESC, card_id DESC) FROM rows), '[]'::jsonb),
    'has_more', (SELECT count(*) FROM page) > (SELECT n FROM page_size),
    'disciplines', COALESCE((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.name) FROM (
      SELECT DISTINCT discipline_id AS id, discipline_name AS name FROM candidates WHERE discipline_id IS NOT NULL
    ) d), '[]'::jsonb)
  )
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_error_notebook(uuid, text, uuid, boolean, integer, timestamptz, uuid, boolean, boolean) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_error_notebook(uuid, text, uuid, boolean, integer, timestamptz, uuid, boolean, boolean) TO authenticated;

-- 2c. get_papiragram_mock_exams: só exigir is_pro quando freemium_enabled() = true
CREATE OR REPLACE FUNCTION public.get_papiragram_mock_exams(p_exam_id uuid DEFAULT NULL::uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  WITH caller AS (
    SELECT auth.uid() AS uid
  ), owned AS (
    SELECT e.id, e.finished_at,
      COALESCE(e.report, '{}'::jsonb) || jsonb_build_object('id', e.id, 'finished_at', e.finished_at) || CASE
      WHEN t.title IS NOT NULL THEN jsonb_build_object('template_title', t.title)
      ELSE '{}'::jsonb
    END AS report
    FROM caller c
    JOIN public.papiragram_mock_exams e ON e.user_id = c.uid
    LEFT JOIN public.exam_templates t ON t.id = e.template_id
    WHERE e.finished_at IS NOT NULL AND (p_exam_id IS NULL OR e.id = p_exam_id)
    UNION ALL
    SELECT a.id, a.created_at, a.report || jsonb_build_object('id', a.id, 'finished_at', a.created_at)
    FROM caller c
    JOIN public.shared_mock_exam_attempts a ON a.user_id = c.uid
    WHERE (NOT papiragram_private.freemium_enabled() OR papiragram_private.is_pro(c.uid))
      AND (p_exam_id IS NULL OR a.id = p_exam_id)
  )
  SELECT CASE
    WHEN (SELECT uid FROM caller) IS NULL THEN jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED')
    WHEN p_exam_id IS NOT NULL THEN COALESCE((
      SELECT jsonb_build_object('success', true, 'report', report)
      FROM owned LIMIT 1
    ), jsonb_build_object('success', false, 'code', 'EXAM_NOT_FOUND'))
    ELSE jsonb_build_object(
      'success', true,
      'items', COALESCE((
        SELECT jsonb_agg(report - 'questions' ORDER BY finished_at DESC, id DESC)
        FROM (SELECT * FROM owned ORDER BY finished_at DESC, id DESC LIMIT 12) history
      ), '[]'::jsonb)
    )
  END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_papiragram_mock_exams(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_papiragram_mock_exams(uuid) TO authenticated;

-- 2d. get_user_analytics_dashboard: só exigir is_pro quando freemium_enabled() = true
CREATE OR REPLACE FUNCTION public.get_user_analytics_dashboard(p_days integer DEFAULT 30, p_tz text DEFAULT NULL::text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_profile record;
  v_freemium boolean := papiragram_private.freemium_enabled();
  v_tz text := 'America/Sao_Paulo';
  v_days int := 30;
  v_today date;
  v_exam_name text;

  v_summary jsonb;
  v_identity jsonb;
  v_heatmap jsonb;
  v_heatmap_60d jsonb;
  v_timeline jsonb;
  v_thermometer jsonb;
  v_focus_window jsonb;
  v_critical_topics jsonb;
  v_cognitive_quality jsonb;
  v_sandwich jsonb;
  v_radar jsonb;
  v_disciplines_breakdown jsonb;
  v_bottleneck jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  IF p_days IN (7, 30, 90, 365) THEN
    v_days := p_days;
  END IF;

  SELECT
    papiragram_private.is_pro(v_user_id) AS is_pro,
    timezone,
    daily_goal,
    streak_count,
    streak_freeze_count,
    freeze_fragments,
    active_exam_template_id,
    lifetime_questions_count,
    trial_questions_limit,
    total_xp,
    weekly_xp,
    unlocked_badges,
    equipped_badge,
    equipped_title,
    equipped_frame
  INTO v_profile
  FROM public.papiragram_profiles
  WHERE user_id = v_user_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Perfil não encontrado.');
  END IF;

  IF p_tz IS NOT NULL AND EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = p_tz) THEN
    v_tz := p_tz;
  ELSIF v_profile.timezone IS NOT NULL AND EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = v_profile.timezone) THEN
    v_tz := v_profile.timezone;
  END IF;

  v_today := (now() AT TIME ZONE v_tz)::date;

  SELECT title INTO v_exam_name
  FROM public.exam_templates
  WHERE id = v_profile.active_exam_template_id;

  SELECT jsonb_build_object(
    'streak_count', COALESCE(v_profile.streak_count, 0),
    'streak_freeze_count', COALESCE(v_profile.streak_freeze_count, 0),
    'freeze_fragments', COALESCE(v_profile.freeze_fragments, 0),
    'lifetime_questions', COALESCE(v_profile.lifetime_questions_count, 0),
    'trial_limit', COALESCE(v_profile.trial_questions_limit, 10),
    'is_calibrating', COALESCE(v_profile.lifetime_questions_count, 0) < 10,
    'total_xp', COALESCE(v_profile.total_xp, 0),
    'weekly_xp', COALESCE(v_profile.weekly_xp, 0),
    'main_answered', COALESCE(SUM(questions_answered), 0),
    'main_correct', COALESCE(SUM(questions_correct), 0),
    'overall_accuracy_pct', COALESCE(
      ROUND((SUM(questions_correct)::numeric / NULLIF(SUM(questions_answered), 0)) * 100, 1),
      0
    ),
    'explore_answered', COALESCE(SUM(explore_answered), 0),
    'unlocked_badges', COALESCE(v_profile.unlocked_badges, '[]'::jsonb),
    'equipped_badge', v_profile.equipped_badge,
    'equipped_title', v_profile.equipped_title,
    'equipped_frame', v_profile.equipped_frame
  )
  INTO v_summary
  FROM public.user_daily_stats
  WHERE user_id = v_user_id;

  SELECT jsonb_build_object(
    'total_xp', COALESCE(v_profile.total_xp, 0),
    'daily_goal', COALESCE(v_profile.daily_goal, 15),
    'today_for_you_questions', COALESCE((
      SELECT questions_answered FROM public.user_daily_stats
      WHERE user_id = v_user_id AND stat_date = v_today
    ), 0),
    'streak_count', COALESCE(v_profile.streak_count, 0),
    'longest_streak', COALESCE(v_profile.streak_count, 0),
    'freeze_fragments', COALESCE(v_profile.freeze_fragments, 0),
    'active_shields', COALESCE(v_profile.streak_freeze_count, 0),
    'active_exam_id', v_profile.active_exam_template_id,
    'active_exam_name', v_exam_name
  )
  INTO v_identity;

  IF v_freemium AND COALESCE(v_profile.is_pro, false) = false THEN
    RETURN jsonb_build_object(
      'success', true,
      'is_pro', false,
      'timezone', v_tz,
      'summary', v_summary,
      'identity', v_identity,
      'heatmap', NULL,
      'heatmap_60d', NULL,
      'timeline_series', NULL,
      'edital_thermometer', NULL,
      'focus_window', NULL,
      'critical_topics', NULL,
      'cognitive_quality', NULL,
      'sandwich_index', NULL,
      'discipline_radar', NULL,
      'disciplines_breakdown', NULL,
      'bottleneck', NULL
    );
  END IF;

  SELECT COALESCE(jsonb_agg(row_data ORDER BY d), '[]'::jsonb)
  INTO v_heatmap
  FROM (
    SELECT
      gs.d,
      jsonb_build_object(
        'date', gs.d,
        'questions', COALESCE(s.questions_answered, 0) + COALESCE(s.explore_answered, 0),
        'xp', COALESCE(s.xp_earned, 0),
        'level', CASE
          WHEN (COALESCE(s.questions_answered, 0) + COALESCE(s.explore_answered, 0)) = 0 THEN 0
          WHEN (COALESCE(s.questions_answered, 0) + COALESCE(s.explore_answered, 0)) < 10 THEN 1
          WHEN (COALESCE(s.questions_answered, 0) + COALESCE(s.explore_answered, 0)) < 20 THEN 2
          WHEN (COALESCE(s.questions_answered, 0) + COALESCE(s.explore_answered, 0)) < 30 THEN 3
          ELSE 4
        END
      ) AS row_data
    FROM pg_catalog.generate_series(v_today - INTERVAL '59 days', v_today, INTERVAL '1 day') AS gs(d)
    LEFT JOIN public.user_daily_stats s
      ON s.user_id = v_user_id AND s.stat_date = gs.d::date
  ) t;

  SELECT COALESCE(jsonb_agg(row_data ORDER BY d), '[]'::jsonb)
  INTO v_heatmap_60d
  FROM (
    SELECT
      gs.d,
      jsonb_build_object(
        'date', gs.d::date,
        'questions', COALESCE(s.questions_answered, 0) + COALESCE(s.explore_answered, 0),
        'correct', COALESCE(s.questions_correct, 0) + COALESCE(s.explore_correct, 0),
        'accuracy_pct', COALESCE(
          ROUND(((COALESCE(s.questions_correct, 0) + COALESCE(s.explore_correct, 0))::numeric
            / NULLIF(COALESCE(s.questions_answered, 0) + COALESCE(s.explore_answered, 0), 0)) * 100, 1),
          0
        )
      ) AS row_data
    FROM pg_catalog.generate_series(v_today - INTERVAL '59 days', v_today, INTERVAL '1 day') AS gs(d)
    LEFT JOIN public.user_daily_stats s
      ON s.user_id = v_user_id AND s.stat_date = gs.d::date
  ) t;

  SELECT COALESCE(jsonb_agg(row_data ORDER BY d), '[]'::jsonb)
  INTO v_timeline
  FROM (
    SELECT
      gs.d,
      jsonb_build_object(
        'date', gs.d,
        'main_answered', COALESCE(s.questions_answered, 0),
        'main_correct', COALESCE(s.questions_correct, 0),
        'accuracy_pct', COALESCE(
          ROUND((s.questions_correct::numeric / NULLIF(s.questions_answered, 0)) * 100, 1),
          0
        ),
        'explore_answered', COALESCE(s.explore_answered, 0),
        'xp_earned', COALESCE(s.xp_earned, 0)
      ) AS row_data
    FROM pg_catalog.generate_series(v_today - (v_days - 1), v_today, INTERVAL '1 day') AS gs(d)
    LEFT JOIN public.user_daily_stats s
      ON s.user_id = v_user_id AND s.stat_date = gs.d::date
  ) t;

  WITH template_nodes AS (
    SELECT etn.node_id
    FROM public.exam_template_nodes etn
    WHERE etn.template_id = v_profile.active_exam_template_id
  ),
  classified AS (
    SELECT
      tn.node_id,
      CASE
        WHEN COALESCE(f.stability, 0) >= 7 AND COALESCE(f.last_sandwich_failed, false) = FALSE THEN 'consolidated'
        WHEN uan.node_id IS NOT NULL THEN 'in_focus'
        WHEN (
          (COALESCE(f.attempts_count, 0) >= 3 AND (COALESCE(f.correct_count, 0)::numeric / GREATEST(f.attempts_count, 1)) < 0.60)
          OR COALESCE(f.last_sandwich_failed, false) = TRUE
          OR (COALESCE(f.reps, 0) > 0 AND COALESCE(f.stability, 0) < 7 AND COALESCE(f.lapses, 0) > 0
              AND (COALESCE(f.correct_count, 0)::numeric / GREATEST(COALESCE(f.attempts_count, 0), 1)) < 0.60)
        ) THEN 'critical'
        ELSE 'unseen'
      END AS status
    FROM template_nodes tn
    LEFT JOIN public.user_node_fsrs f
      ON f.user_id = v_user_id AND f.node_id = tn.node_id
    LEFT JOIN public.user_active_nodes uan
      ON uan.user_id = v_user_id
     AND uan.template_id = v_profile.active_exam_template_id
     AND uan.node_id = tn.node_id
  )
  SELECT jsonb_build_object(
    'total_nodes', COUNT(*),
    'consolidated', COUNT(*) FILTER (WHERE status = 'consolidated'),
    'in_focus', COUNT(*) FILTER (WHERE status = 'in_focus'),
    'focus_window', COUNT(*) FILTER (WHERE status = 'in_focus'),
    'critical', COUNT(*) FILTER (WHERE status = 'critical'),
    'unseen', COUNT(*) FILTER (WHERE status = 'unseen')
  )
  INTO v_thermometer
  FROM classified;

  SELECT COALESCE(jsonb_agg(row_data), '[]'::jsonb)
  INTO v_focus_window
  FROM (
    SELECT jsonb_build_object(
      'node_id', uan.node_id,
      'name', tn_node.name,
      'discipline_id', uan.discipline_id,
      'discipline_name', tn_disc.name,
      'stability', ROUND(COALESCE(f.stability, 0)::numeric, 2),
      'maturity_pct', LEAST(100, ROUND((COALESCE(f.stability, 0) / 7.0) * 100)),
      'due_date', f.due_date,
      'needs_maintenance', (f.due_date IS NOT NULL AND f.due_date <= now()),
      'accuracy_pct', COALESCE(ROUND((COALESCE(f.correct_count, 0)::numeric / NULLIF(f.attempts_count, 0)) * 100, 1), 0),
      'attempts_count', COALESCE(f.attempts_count, 0)
    ) AS row_data
    FROM public.user_active_nodes uan
    JOIN public.taxonomy_nodes tn_node ON tn_node.id = uan.node_id
    JOIN public.taxonomy_nodes tn_disc ON tn_disc.id = uan.discipline_id
    LEFT JOIN public.user_node_fsrs f ON f.user_id = uan.user_id AND f.node_id = uan.node_id
    WHERE uan.user_id = v_user_id
      AND uan.template_id = v_profile.active_exam_template_id
    ORDER BY uan.created_at ASC
    LIMIT 4
  ) t;

  SELECT COALESCE(jsonb_agg(row_data), '[]'::jsonb)
  INTO v_critical_topics
  FROM (
    SELECT jsonb_build_object(
      'node_id', f.node_id,
      'name', tn_node.name,
      'discipline_name', tn_disc.name,
      'accuracy_pct', ROUND((COALESCE(f.correct_count, 0)::numeric / GREATEST(f.attempts_count, 1)) * 100, 1),
      'attempts_count', f.attempts_count,
      'in_focus', (uan.node_id IS NOT NULL)
    ) AS row_data
    FROM public.user_node_fsrs f
    JOIN public.taxonomy_nodes tn_node ON tn_node.id = f.node_id
    JOIN public.taxonomy_nodes tn_disc ON tn_disc.id = f.discipline_id
    LEFT JOIN public.user_active_nodes uan
      ON uan.user_id = f.user_id
     AND uan.template_id = v_profile.active_exam_template_id
     AND uan.node_id = f.node_id
    WHERE f.user_id = v_user_id
      AND COALESCE(f.attempts_count, 0) >= 1
    ORDER BY (COALESCE(f.correct_count, 0)::numeric / GREATEST(f.attempts_count, 1)) ASC, f.attempts_count DESC
    LIMIT 3
  ) t;

  SELECT jsonb_build_object(
    'sandwich_recovered', COALESCE(SUM(sandwich_recovered), 0),
    'sandwich_total', COALESCE(SUM(sandwich_total), 0),
    'sandwich_rate_pct', COALESCE(ROUND((SUM(sandwich_recovered)::numeric / NULLIF(SUM(sandwich_total), 0)) * 100, 1), 0),
    'avg_correct_response_ms', COALESCE(ROUND(SUM(correct_time_sum_ms)::numeric / NULLIF(SUM(questions_correct), 0)), 0)
  )
  INTO v_cognitive_quality
  FROM public.user_daily_stats
  WHERE user_id = v_user_id
    AND stat_date >= v_today - (v_days - 1);

  v_sandwich := jsonb_build_object(
    'recoveries', (v_cognitive_quality->>'sandwich_recovered')::int,
    'total_evaluated', (v_cognitive_quality->>'sandwich_total')::int,
    'recovery_rate_pct', (v_cognitive_quality->>'sandwich_rate_pct')::numeric
  );

  WITH RECURSIVE tree AS (
    SELECT etn.node_id AS leaf_id, tn.id AS current_id, tn.parent_id, tn.level
    FROM public.exam_template_nodes etn
    JOIN public.taxonomy_nodes tn ON tn.id = etn.node_id
    WHERE etn.template_id = v_profile.active_exam_template_id
    UNION ALL
    SELECT t.leaf_id, p.id, p.parent_id, p.level
    FROM tree t
    JOIN public.taxonomy_nodes p ON p.id = t.parent_id
  ),
  node_disc AS (
    SELECT leaf_id AS node_id, current_id AS discipline_id
    FROM tree
    WHERE level = 1
  ),
  node_rows AS (
    SELECT
      nd.discipline_id,
      tn_disc.name AS discipline_name,
      tn_disc.slug AS discipline_slug,
      nd.node_id,
      tn_node.name AS node_name,
      tn_node.sort_order,
      o.canonical_path,
      CASE
        WHEN COALESCE(f.stability, 0) >= 7 AND COALESCE(f.last_sandwich_failed, false) = FALSE THEN 'consolidated'
        WHEN uan.node_id IS NOT NULL THEN 'in_focus'
        WHEN (
          (COALESCE(f.attempts_count, 0) >= 3 AND (COALESCE(f.correct_count, 0)::numeric / GREATEST(f.attempts_count, 1)) < 0.60)
          OR COALESCE(f.last_sandwich_failed, false) = TRUE
          OR (COALESCE(f.reps, 0) > 0 AND COALESCE(f.stability, 0) < 7 AND COALESCE(f.lapses, 0) > 0
              AND (COALESCE(f.correct_count, 0)::numeric / GREATEST(COALESCE(f.attempts_count, 0), 1)) < 0.60)
        ) THEN 'critical'
        ELSE 'unseen'
      END AS status,
      LEAST(100, ROUND((COALESCE(f.stability, 0) / 7.0) * 100)) AS maturity_pct,
      (f.due_date IS NOT NULL AND f.due_date <= now()) AS needs_maintenance,
      COALESCE(ROUND((COALESCE(f.correct_count, 0)::numeric / NULLIF(f.attempts_count, 0)) * 100, 1), 0) AS accuracy_pct,
      COALESCE(f.attempts_count, 0) AS attempts_count,
      COALESCE(f.correct_count, 0) AS correct_count
    FROM node_disc nd
    JOIN public.taxonomy_nodes tn_disc ON tn_disc.id = nd.discipline_id
    JOIN public.taxonomy_nodes tn_node ON tn_node.id = nd.node_id
    LEFT JOIN public.papiragram_taxonomy_order o ON o.id = nd.node_id
    LEFT JOIN public.user_node_fsrs f ON f.user_id = v_user_id AND f.node_id = nd.node_id
    LEFT JOIN public.user_active_nodes uan
      ON uan.user_id = v_user_id
     AND uan.template_id = v_profile.active_exam_template_id
     AND uan.node_id = nd.node_id
  )
  SELECT
    COALESCE(jsonb_agg(
      jsonb_build_object(
        'discipline_id', d.discipline_id,
        'name', d.discipline_name,
        'slug', d.discipline_slug,
        'total_nodes', d.total_nodes,
        'consolidated_nodes', d.consolidated_nodes,
        'answered', d.attempts_count,
        'correct', d.correct_count,
        'accuracy_pct', d.accuracy_pct
      )
      ORDER BY d.accuracy_pct ASC, d.total_nodes DESC
    ), '[]'::jsonb),
    COALESCE(jsonb_agg(
      jsonb_build_object(
        'discipline_id', d.discipline_id,
        'name', d.discipline_name,
        'total_nodes', d.total_nodes,
        'consolidated_nodes', d.consolidated_nodes,
        'accuracy_pct', d.accuracy_pct,
        'attempts_count', d.attempts_count,
        'nodes', d.nodes_json
      )
      ORDER BY d.accuracy_pct ASC, d.total_nodes DESC
    ), '[]'::jsonb)
  INTO v_radar, v_disciplines_breakdown
  FROM (
    SELECT
      discipline_id,
      discipline_name,
      discipline_slug,
      COUNT(*) AS total_nodes,
      COUNT(*) FILTER (WHERE status = 'consolidated') AS consolidated_nodes,
      COALESCE(SUM(attempts_count), 0) AS attempts_count,
      COALESCE(SUM(correct_count), 0) AS correct_count,
      COALESCE(ROUND((SUM(correct_count)::numeric / NULLIF(SUM(attempts_count), 0)) * 100, 1), 0) AS accuracy_pct,
      jsonb_agg(
        jsonb_build_object(
          'node_id', node_id,
          'name', node_name,
          'sort_order', sort_order,
          'status', status,
          'maturity_pct', maturity_pct,
          'needs_maintenance', needs_maintenance,
          'accuracy_pct', accuracy_pct,
          'attempts_count', attempts_count
        )
        ORDER BY canonical_path ASC NULLS LAST, sort_order ASC NULLS LAST, node_name ASC, node_id
      ) AS nodes_json
    FROM node_rows
    GROUP BY discipline_id, discipline_name, discipline_slug
  ) d;

  SELECT jsonb_build_object(
    'node_id', f.node_id,
    'discipline_id', f.discipline_id,
    'node_name', tn_node.name,
    'discipline_name', tn_disc.name,
    'lapses', COALESCE(f.lapses, 0),
    'stability', ROUND(COALESCE(f.stability, 0)::numeric, 1)
  )
  INTO v_bottleneck
  FROM public.user_node_fsrs f
  JOIN public.user_active_nodes uan
    ON uan.user_id = f.user_id
   AND uan.template_id = v_profile.active_exam_template_id
   AND uan.node_id = f.node_id
  JOIN public.taxonomy_nodes tn_node ON tn_node.id = f.node_id
  JOIN public.taxonomy_nodes tn_disc ON tn_disc.id = f.discipline_id
  WHERE f.user_id = v_user_id
    AND COALESCE(f.lapses, 0) > 0
  ORDER BY f.lapses DESC, f.stability ASC
  LIMIT 1;

  RETURN jsonb_build_object(
    'success', true,
    'is_pro', (NOT v_freemium OR COALESCE(v_profile.is_pro, false)),
    'timezone', v_tz,
    'days', v_days,
    'summary', v_summary,
    'identity', v_identity,
    'heatmap', v_heatmap,
    'heatmap_60d', v_heatmap_60d,
    'timeline_series', v_timeline,
    'edital_thermometer', v_thermometer,
    'focus_window', v_focus_window,
    'critical_topics', v_critical_topics,
    'cognitive_quality', v_cognitive_quality,
    'sandwich_index', v_sandwich,
    'discipline_radar', v_radar,
    'disciplines_breakdown', v_disciplines_breakdown,
    'bottleneck', v_bottleneck
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_user_analytics_dashboard(integer, text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_analytics_dashboard(integer, text) TO authenticated;

-- 3. submit_unbeaten_answer: tabela de idempotência + lock em papiragram_profiles antes de consume_card
CREATE TABLE IF NOT EXISTS public.user_unbeaten_answers (
  session_id uuid NOT NULL REFERENCES public.user_unbeaten_sessions(id) ON DELETE CASCADE,
  card_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_event_id text,
  response_payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, card_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS user_unbeaten_answers_user_event_idx
  ON public.user_unbeaten_answers (user_id, client_event_id)
  WHERE client_event_id IS NOT NULL;

ALTER TABLE public.user_unbeaten_answers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_unbeaten_answers FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.submit_unbeaten_answer(uuid, uuid, text);

CREATE OR REPLACE FUNCTION public.submit_unbeaten_answer(
  p_session_id uuid,
  p_card_id uuid,
  p_selected_option text,
  p_client_event_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  v_client_event_id text := NULLIF(btrim(COALESCE(p_client_event_id, '')), '');
  v_session public.user_unbeaten_sessions%rowtype;
  v_card public.feed_cards%rowtype;
  v_quota jsonb := '{}'::jsonb;
  v_cached jsonb := NULL;
  v_result jsonb;
  v_is_correct boolean;
  v_new_streak integer;
  v_scope_best integer := 0;
  v_gen_best integer := 0;
  v_new_record boolean := false;
  v_next_card jsonb := NULL;
  v_feedback jsonb;
  v_daily_remaining integer := NULL;
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED');
  END IF;

  -- Lock de conta antes de consumir cota diária (evita corrida com o Feed)
  PERFORM 1 FROM public.papiragram_profiles WHERE user_id = uid FOR UPDATE;

  SELECT * INTO v_session
  FROM public.user_unbeaten_sessions
  WHERE id = p_session_id AND user_id = uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_SESSION');
  END IF;

  -- Idempotência: reenvio do mesmo (session_id, card_id) ou client_event_id devolve resultado salvo
  SELECT a.response_payload INTO v_cached
  FROM public.user_unbeaten_answers a
  WHERE a.user_id = uid
    AND (
      (a.session_id = p_session_id AND a.card_id = p_card_id)
      OR (v_client_event_id IS NOT NULL AND a.client_event_id = v_client_event_id)
    )
  ORDER BY a.created_at DESC
  LIMIT 1;

  IF v_cached IS NOT NULL THEN
    RETURN v_cached;
  END IF;

  IF NOT v_session.is_active OR v_session.current_card_id IS DISTINCT FROM p_card_id THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_SESSION');
  END IF;

  SELECT * INTO v_card
  FROM public.feed_cards
  WHERE id = p_card_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'code', 'CARD_NOT_FOUND');
  END IF;

  IF p_selected_option IS NULL OR NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_card.content_payload->'alternativas') a
    WHERE a->>'id' = p_selected_option
  ) THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_OPTION');
  END IF;

  -- Consome cota diária (15/dia no Grátis quando enforce_freemium=true; ilimitado no Pro)
  v_quota := papiragram_private.consume_card(
    uid, p_card_id, 'question', 'for_you', papiragram_private.sao_paulo_day(clock_timestamp())
  );

  IF v_quota->>'code' = 'DAILY_LIMIT_REACHED' THEN
    UPDATE public.user_unbeaten_sessions
    SET is_active = false, ended_reason = 'daily_limit', finished_at = now(), current_card_id = NULL
    WHERE id = v_session.id;

    INSERT INTO public.user_unbeaten_records (user_id, scope_key, discipline_id, best_streak, last_streak, total_runs, updated_at)
    VALUES (uid, v_session.scope_key, v_session.discipline_id, v_session.current_streak, v_session.current_streak, 1, now())
    ON CONFLICT (user_id, scope_key) DO UPDATE
    SET best_streak = GREATEST(public.user_unbeaten_records.best_streak, v_session.current_streak),
        last_streak = v_session.current_streak,
        total_runs = public.user_unbeaten_records.total_runs + 1,
        updated_at = now();

    IF v_session.scope_key <> 'ALL' THEN
      INSERT INTO public.user_unbeaten_records (user_id, scope_key, discipline_id, best_streak, last_streak, total_runs, updated_at)
      VALUES (uid, 'ALL', NULL, v_session.current_streak, v_session.current_streak, 1, now())
      ON CONFLICT (user_id, scope_key) DO UPDATE
      SET best_streak = GREATEST(public.user_unbeaten_records.best_streak, v_session.current_streak),
          last_streak = v_session.current_streak,
          total_runs = public.user_unbeaten_records.total_runs + 1,
          updated_at = now();
    END IF;

    SELECT COALESCE(best_streak, 0) INTO v_scope_best FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = v_session.scope_key;
    SELECT COALESCE(best_streak, 0) INTO v_gen_best FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = 'ALL';

    v_result := jsonb_build_object(
      'success', false,
      'code', 'DAILY_LIMIT_REACHED',
      'daily_remaining', 0,
      'usage_day', v_quota->>'usage_day',
      'ended', true,
      'ended_reason', 'daily_limit',
      'current_streak', v_session.current_streak,
      'best_streak', COALESCE(v_scope_best, 0),
      'general_best_streak', COALESCE(v_gen_best, 0)
    );

    INSERT INTO public.user_unbeaten_answers (session_id, card_id, user_id, client_event_id, response_payload)
    VALUES (v_session.id, p_card_id, uid, v_client_event_id, v_result)
    ON CONFLICT DO NOTHING;

    RETURN v_result;
  END IF;

  IF v_quota ? 'daily_remaining' THEN
    v_daily_remaining := (v_quota->>'daily_remaining')::int;
  END IF;

  v_is_correct := (p_selected_option = (v_card.content_payload->>'gabarito'));
  v_feedback := jsonb_build_object(
    'gabarito', v_card.content_payload->>'gabarito',
    'comentario', v_card.content_payload->>'comentario',
    'ponto_chave', v_card.content_payload->>'ponto_chave',
    'normative_basis', v_card.content_payload->'normative_basis'
  );

  IF NOT v_is_correct THEN
    UPDATE public.user_unbeaten_sessions
    SET is_active = false, ended_reason = 'wrong_answer', finished_at = now(), current_card_id = NULL
    WHERE id = v_session.id;

    INSERT INTO public.user_unbeaten_records (user_id, scope_key, discipline_id, best_streak, last_streak, total_runs, updated_at)
    VALUES (uid, v_session.scope_key, v_session.discipline_id, v_session.current_streak, v_session.current_streak, 1, now())
    ON CONFLICT (user_id, scope_key) DO UPDATE
    SET best_streak = GREATEST(public.user_unbeaten_records.best_streak, v_session.current_streak),
        last_streak = v_session.current_streak,
        total_runs = public.user_unbeaten_records.total_runs + 1,
        updated_at = now();

    IF v_session.scope_key <> 'ALL' THEN
      INSERT INTO public.user_unbeaten_records (user_id, scope_key, discipline_id, best_streak, last_streak, total_runs, updated_at)
      VALUES (uid, 'ALL', NULL, v_session.current_streak, v_session.current_streak, 1, now())
      ON CONFLICT (user_id, scope_key) DO UPDATE
      SET best_streak = GREATEST(public.user_unbeaten_records.best_streak, v_session.current_streak),
          last_streak = v_session.current_streak,
          total_runs = public.user_unbeaten_records.total_runs + 1,
          updated_at = now();
    END IF;

    SELECT COALESCE(best_streak, 0) INTO v_scope_best FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = v_session.scope_key;
    SELECT COALESCE(best_streak, 0) INTO v_gen_best FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = 'ALL';

    v_result := jsonb_build_object(
      'success', true,
      'is_correct', false,
      'ended', true,
      'ended_reason', 'wrong_answer',
      'current_streak', v_session.current_streak,
      'best_streak', COALESCE(v_scope_best, 0),
      'general_best_streak', COALESCE(v_gen_best, 0),
      'new_record', false,
      'daily_remaining', v_daily_remaining,
      'usage_day', v_quota->>'usage_day',
      'counted_card', v_quota->>'counted_card',
      'feedback', v_feedback,
      'next_card', NULL
    );

    INSERT INTO public.user_unbeaten_answers (session_id, card_id, user_id, client_event_id, response_payload)
    VALUES (v_session.id, p_card_id, uid, v_client_event_id, v_result)
    ON CONFLICT DO NOTHING;

    RETURN v_result;
  END IF;

  -- Acertou: incrementa sequência e atualiza recorde
  v_new_streak := v_session.current_streak + 1;

  SELECT COALESCE(best_streak, 0) INTO v_scope_best
  FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = v_session.scope_key;
  v_new_record := (v_new_streak > COALESCE(v_scope_best, 0));

  INSERT INTO public.user_unbeaten_records (user_id, scope_key, discipline_id, best_streak, last_streak, total_runs, updated_at)
  VALUES (uid, v_session.scope_key, v_session.discipline_id, v_new_streak, v_new_streak, 0, now())
  ON CONFLICT (user_id, scope_key) DO UPDATE
  SET best_streak = GREATEST(public.user_unbeaten_records.best_streak, v_new_streak),
      last_streak = v_new_streak,
      updated_at = now();

  IF v_session.scope_key <> 'ALL' THEN
    INSERT INTO public.user_unbeaten_records (user_id, scope_key, discipline_id, best_streak, last_streak, total_runs, updated_at)
    VALUES (uid, 'ALL', NULL, v_new_streak, v_new_streak, 0, now())
    ON CONFLICT (user_id, scope_key) DO UPDATE
    SET best_streak = GREATEST(public.user_unbeaten_records.best_streak, v_new_streak),
        last_streak = v_new_streak,
        updated_at = now();
  END IF;

  v_next_card := papiragram_private.pick_unbeaten_question(
    v_session.discipline_id, v_session.banca, v_session.seen_card_ids
  );

  IF v_next_card IS NULL THEN
    UPDATE public.user_unbeaten_sessions
    SET current_streak = v_new_streak, is_active = false, ended_reason = 'exhausted', finished_at = now(), current_card_id = NULL
    WHERE id = v_session.id;

    UPDATE public.user_unbeaten_records
    SET total_runs = total_runs + 1, updated_at = now()
    WHERE user_id = uid AND scope_key IN (v_session.scope_key, 'ALL');
  ELSE
    UPDATE public.user_unbeaten_sessions
    SET current_streak = v_new_streak,
        current_card_id = (v_next_card->>'id')::uuid,
        seen_card_ids = seen_card_ids || (v_next_card->>'id')::uuid
    WHERE id = v_session.id;
  END IF;

  SELECT COALESCE(best_streak, 0) INTO v_scope_best FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = v_session.scope_key;
  SELECT COALESCE(best_streak, 0) INTO v_gen_best FROM public.user_unbeaten_records WHERE user_id = uid AND scope_key = 'ALL';

  v_result := jsonb_build_object(
    'success', true,
    'is_correct', true,
    'ended', (v_next_card IS NULL),
    'ended_reason', CASE WHEN v_next_card IS NULL THEN 'exhausted' ELSE NULL END,
    'current_streak', v_new_streak,
    'best_streak', COALESCE(v_scope_best, 0),
    'general_best_streak', COALESCE(v_gen_best, 0),
    'new_record', v_new_record,
    'daily_remaining', v_daily_remaining,
    'usage_day', v_quota->>'usage_day',
    'counted_card', v_quota->>'counted_card',
    'feedback', v_feedback,
    'next_card', v_next_card
  );

  INSERT INTO public.user_unbeaten_answers (session_id, card_id, user_id, client_event_id, response_payload)
  VALUES (v_session.id, p_card_id, uid, v_client_event_id, v_result)
  ON CONFLICT DO NOTHING;

  RETURN v_result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_unbeaten_answer(uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_unbeaten_answer(uuid, uuid, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
