ALTER TYPE public.card_status_enum ADD VALUE IF NOT EXISTS 'arquivado';

ALTER TABLE public.user_daily_stats
  ADD COLUMN IF NOT EXISTS correct_time_sum_ms BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sandwich_total INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sandwich_recovered INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_user_daily_stats_user_date
  ON public.user_daily_stats (user_id, stat_date DESC);

ALTER TABLE public.user_node_fsrs
  ADD COLUMN IF NOT EXISTS attempts_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS correct_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_sandwich_failed BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_user_node_fsrs_user_node
  ON public.user_node_fsrs (user_id, node_id);

CREATE INDEX IF NOT EXISTS idx_user_node_fsrs_user_due
  ON public.user_node_fsrs (user_id, due_date);

ALTER TABLE public.exam_template_nodes
  ADD COLUMN IF NOT EXISTS priority_order INTEGER NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS weight NUMERIC(3,2) NOT NULL DEFAULT 1.00,
  ADD COLUMN IF NOT EXISTS editorial_tier TEXT NOT NULL DEFAULT 'P2';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.exam_template_nodes'::regclass
      AND conname = 'exam_template_nodes_editorial_tier_check'
  ) THEN
    ALTER TABLE public.exam_template_nodes
      ADD CONSTRAINT exam_template_nodes_editorial_tier_check
      CHECK (editorial_tier IN ('P1', 'P2', 'P3'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_exam_template_nodes_priority
  ON public.exam_template_nodes (template_id, priority_order);

ALTER TABLE public.feed_cards
  ADD COLUMN IF NOT EXISTS legal_refs TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS concept_key TEXT;

CREATE INDEX IF NOT EXISTS idx_feed_cards_legal_refs
  ON public.feed_cards USING GIN (legal_refs);

CREATE INDEX IF NOT EXISTS idx_feed_cards_node_concept
  ON public.feed_cards (primary_node_id, concept_key)
  WHERE status = 'aprovado' AND concept_key IS NOT NULL;

ALTER TABLE public.papiragram_profiles
  ADD COLUMN IF NOT EXISTS timezone_updated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_vault_opened_at TIMESTAMPTZ;

ALTER TABLE public.user_card_interactions
  ADD COLUMN IF NOT EXISTS client_event_id UUID;

CREATE UNIQUE INDEX IF NOT EXISTS idx_interactions_client_event
  ON public.user_card_interactions (user_id, client_event_id)
  WHERE client_event_id IS NOT NULL;

ALTER TABLE public.user_active_nodes
  ADD COLUMN IF NOT EXISTS template_id UUID REFERENCES public.exam_templates(id) ON DELETE CASCADE;

DO $$
DECLARE
  v_fallback_template_id UUID;
  v_pk_name TEXT;
BEGIN
  SELECT id INTO v_fallback_template_id
  FROM public.exam_templates
  WHERE is_active = TRUE
  ORDER BY id ASC
  LIMIT 1;

  UPDATE public.user_active_nodes uan
  SET template_id = COALESCE(
    (SELECT p.active_exam_template_id FROM public.papiragram_profiles p WHERE p.user_id = uan.user_id),
    v_fallback_template_id
  )
  WHERE uan.template_id IS NULL;

  DELETE FROM public.user_active_nodes a
  USING public.user_active_nodes b
  WHERE a.ctid > b.ctid
    AND a.user_id = b.user_id
    AND a.template_id = b.template_id
    AND a.node_id = b.node_id;

  IF NOT EXISTS (
    SELECT 1 FROM public.user_active_nodes WHERE template_id IS NULL
  ) THEN
    ALTER TABLE public.user_active_nodes ALTER COLUMN template_id SET NOT NULL;
  END IF;

  SELECT c.conname INTO v_pk_name
  FROM pg_constraint c
  WHERE c.conrelid = 'public.user_active_nodes'::regclass
    AND c.contype = 'p'
  LIMIT 1;

  IF v_pk_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.user_active_nodes DROP CONSTRAINT %I', v_pk_name);
  END IF;

  ALTER TABLE public.user_active_nodes
    ADD CONSTRAINT user_active_nodes_pkey PRIMARY KEY (user_id, template_id, node_id);
END $$;

DO $$
BEGIN
  WITH agg_fsrs AS (
    SELECT
      uci.user_id,
      uci.node_id,
      COUNT(*)::INTEGER AS attempts_cnt,
      COUNT(*) FILTER (WHERE uci.is_correct IS TRUE)::INTEGER AS correct_cnt
    FROM public.user_card_interactions uci
    WHERE uci.node_id IS NOT NULL
      AND uci.is_correct IS NOT NULL
    GROUP BY uci.user_id, uci.node_id
  )
  UPDATE public.user_node_fsrs f
  SET
    attempts_count = GREATEST(COALESCE(f.attempts_count, 0), a.attempts_cnt),
    correct_count = GREATEST(COALESCE(f.correct_count, 0), a.correct_cnt)
  FROM agg_fsrs a
  WHERE f.user_id = a.user_id
    AND f.node_id = a.node_id;

  WITH agg_daily AS (
    SELECT
      uci.user_id,
      (uci.answered_at AT TIME ZONE COALESCE(NULLIF(p.timezone, ''), 'America/Sao_Paulo'))::DATE AS stat_date,
      COALESCE(SUM(
        CASE
          WHEN uci.is_correct IS TRUE THEN LEAST(GREATEST(COALESCE(uci.response_time_ms, 0), 1000), 120000)
          ELSE 0
        END
      ), 0)::BIGINT AS time_sum_ms
    FROM public.user_card_interactions uci
    LEFT JOIN public.papiragram_profiles p ON p.user_id = uci.user_id
    WHERE uci.is_correct IS TRUE
    GROUP BY 1, 2
  )
  UPDATE public.user_daily_stats s
  SET correct_time_sum_ms = GREATEST(COALESCE(s.correct_time_sum_ms, 0), a.time_sum_ms)
  FROM agg_daily a
  WHERE s.user_id = a.user_id
    AND s.stat_date = a.stat_date;
END $$;

CREATE OR REPLACE FUNCTION public.recalculate_user_stats(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_service BOOLEAN := (current_setting('role', true) = 'service_role');
  v_tz TEXT := 'America/Sao_Paulo';
BEGIN
  IF NOT v_is_service AND NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso negado para recalcular estatísticas.';
  END IF;

  SELECT COALESCE(NULLIF(timezone, ''), 'America/Sao_Paulo')
  INTO v_tz
  FROM public.papiragram_profiles
  WHERE user_id = p_user_id;

  UPDATE public.user_node_fsrs
  SET attempts_count = 0, correct_count = 0
  WHERE user_id = p_user_id;

  WITH agg_fsrs AS (
    SELECT
      node_id,
      COUNT(*)::INTEGER AS attempts_cnt,
      COUNT(*) FILTER (WHERE is_correct IS TRUE)::INTEGER AS correct_cnt
    FROM public.user_card_interactions
    WHERE user_id = p_user_id
      AND node_id IS NOT NULL
      AND is_correct IS NOT NULL
    GROUP BY node_id
  )
  UPDATE public.user_node_fsrs f
  SET
    attempts_count = a.attempts_cnt,
    correct_count = a.correct_cnt
  FROM agg_fsrs a
  WHERE f.user_id = p_user_id
    AND f.node_id = a.node_id;

  UPDATE public.user_daily_stats
  SET correct_time_sum_ms = 0
  WHERE user_id = p_user_id;

  WITH agg_daily AS (
    SELECT
      (answered_at AT TIME ZONE v_tz)::DATE AS stat_date,
      COALESCE(SUM(
        CASE
          WHEN is_correct IS TRUE THEN LEAST(GREATEST(COALESCE(response_time_ms, 0), 1000), 120000)
          ELSE 0
        END
      ), 0)::BIGINT AS time_sum_ms
    FROM public.user_card_interactions
    WHERE user_id = p_user_id
      AND is_correct IS TRUE
    GROUP BY 1
  )
  UPDATE public.user_daily_stats s
  SET correct_time_sum_ms = a.time_sum_ms
  FROM agg_daily a
  WHERE s.user_id = p_user_id
    AND s.stat_date = a.stat_date;

  RETURN jsonb_build_object('success', true, 'user_id', p_user_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.activate_custom_nodes(p_node_ids uuid[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_template_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;

  SELECT active_exam_template_id INTO v_template_id
  FROM public.papiragram_profiles
  WHERE user_id = v_user_id;

  IF v_template_id IS NULL THEN
    SELECT id INTO v_template_id
    FROM public.exam_templates
    WHERE is_active = TRUE
    ORDER BY id ASC
    LIMIT 1;
  END IF;

  WITH RECURSIVE tree AS (
    SELECT id AS leaf_id, id AS current_id, parent_id, level, sort_order
    FROM public.taxonomy_nodes
    WHERE id = ANY(p_node_ids) AND is_active = true
    UNION ALL
    SELECT t.leaf_id, p.id, p.parent_id, p.level, t.sort_order
    FROM tree t
    JOIN public.taxonomy_nodes p ON p.id = t.parent_id
  ),
  resolved_nodes AS (
    SELECT leaf_id AS node_id, current_id AS discipline_id, sort_order
    FROM tree
    WHERE level = 1
  ),
  limited_nodes AS (
    SELECT node_id, discipline_id, sort_order
    FROM resolved_nodes
    ORDER BY sort_order ASC
    LIMIT 4
  ),
  inserted_active AS (
    INSERT INTO public.user_active_nodes (user_id, template_id, node_id, discipline_id)
    SELECT v_user_id, v_template_id, node_id, discipline_id
    FROM limited_nodes
    ON CONFLICT (user_id, template_id, node_id) DO NOTHING
    RETURNING node_id, discipline_id
  )
  INSERT INTO public.user_node_fsrs (user_id, node_id, discipline_id, focus_state)
  SELECT v_user_id, node_id, discipline_id, 'active'
  FROM limited_nodes
  ON CONFLICT (user_id, node_id) DO NOTHING;
END;
$function$;

CREATE OR REPLACE FUNCTION public.activate_exam_template(p_template_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_node_ids UUID[];
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;

  UPDATE public.papiragram_profiles
  SET active_exam_template_id = p_template_id
  WHERE user_id = v_user_id;

  SELECT ARRAY_AGG(node_id ORDER BY priority_order ASC) INTO v_node_ids
  FROM public.exam_template_nodes
  WHERE template_id = p_template_id;

  IF v_node_ids IS NOT NULL AND array_length(v_node_ids, 1) > 0 THEN
    PERFORM public.activate_custom_nodes(v_node_ids);
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_user_syllabus(p_node_ids uuid[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_template_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;

  SELECT active_exam_template_id INTO v_template_id
  FROM public.papiragram_profiles
  WHERE user_id = v_user_id;

  DELETE FROM public.user_active_nodes
  WHERE user_id = v_user_id
    AND (v_template_id IS NULL OR template_id = v_template_id)
    AND NOT (node_id = ANY(COALESCE(p_node_ids, '{}')));

  IF p_node_ids IS NOT NULL AND array_length(p_node_ids, 1) > 0 THEN
    PERFORM public.activate_custom_nodes(p_node_ids);
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_user_daily_state(
  p_display_name text DEFAULT 'Estudante'::text,
  p_avatar_url text DEFAULT NULL::text,
  p_timezone text DEFAULT 'America/Sao_Paulo'::text
)
RETURNS public.papiragram_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_profile public.papiragram_profiles;
  v_local_today DATE;
  v_local_yesterday DATE;
  v_hours_elapsed NUMERIC;
  v_lives_to_add INTEGER;
  v_bronze_league_id UUID;
  v_valid_tz BOOLEAN := FALSE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;

  IF NULLIF(p_timezone, '') IS NOT NULL THEN
    SELECT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = p_timezone) INTO v_valid_tz;
  END IF;

  INSERT INTO public.papiragram_profiles (user_id, display_name, avatar_url, timezone, timezone_updated_at)
  VALUES (
    v_user_id,
    COALESCE(NULLIF(p_display_name, ''), 'Estudante'),
    p_avatar_url,
    CASE WHEN v_valid_tz THEN p_timezone ELSE 'America/Sao_Paulo' END,
    CASE WHEN v_valid_tz THEN now() ELSE NULL END
  )
  ON CONFLICT (user_id) DO UPDATE
  SET
    timezone = CASE
      WHEN v_valid_tz
        AND p_timezone IS DISTINCT FROM public.papiragram_profiles.timezone
        AND (
          public.papiragram_profiles.timezone_updated_at IS NULL
          OR public.papiragram_profiles.timezone_updated_at <= now() - INTERVAL '24 hours'
        )
      THEN p_timezone
      ELSE public.papiragram_profiles.timezone
    END,
    timezone_updated_at = CASE
      WHEN v_valid_tz
        AND p_timezone IS DISTINCT FROM public.papiragram_profiles.timezone
        AND (
          public.papiragram_profiles.timezone_updated_at IS NULL
          OR public.papiragram_profiles.timezone_updated_at <= now() - INTERVAL '24 hours'
        )
      THEN now()
      ELSE public.papiragram_profiles.timezone_updated_at
    END
  RETURNING * INTO v_profile;

  IF NOT EXISTS (
    SELECT 1 FROM public.league_members lm
    JOIN public.leagues l ON l.id = lm.league_id
    WHERE lm.user_id = v_user_id AND l.is_private = false
  ) THEN
    SELECT id INTO v_bronze_league_id FROM public.leagues WHERE is_private = false AND tier_level = 1 LIMIT 1;
    IF v_bronze_league_id IS NOT NULL THEN
      INSERT INTO public.league_members (league_id, user_id) VALUES (v_bronze_league_id, v_user_id) ON CONFLICT DO NOTHING;
    END IF;
  END IF;

  v_local_today := (now() AT TIME ZONE COALESCE(NULLIF(v_profile.timezone, ''), 'America/Sao_Paulo'))::DATE;
  v_local_yesterday := v_local_today - INTERVAL '1 day';

  IF v_profile.lives < 5 AND v_profile.last_life_lost_at IS NOT NULL THEN
    v_hours_elapsed := EXTRACT(EPOCH FROM (now() - v_profile.last_life_lost_at)) / 3600.0;
    v_lives_to_add := FLOOR(v_hours_elapsed / 4.0)::INTEGER;
    IF v_lives_to_add > 0 THEN
      v_profile.lives := LEAST(5, v_profile.lives + v_lives_to_add);
      IF v_profile.lives = 5 THEN
        v_profile.last_life_lost_at := NULL;
      ELSE
        v_profile.last_life_lost_at := v_profile.last_life_lost_at + (v_lives_to_add * INTERVAL '4 hours');
      END IF;
    END IF;
  END IF;

  IF v_profile.last_goal_completed_date IS NOT NULL AND v_profile.last_goal_completed_date < v_local_yesterday THEN
    IF v_profile.streak_freeze_count > 0 AND v_profile.last_goal_completed_date = (v_local_today - INTERVAL '2 days')::DATE THEN
      v_profile.streak_freeze_count := v_profile.streak_freeze_count - 1;
      v_profile.last_goal_completed_date := v_local_yesterday;
    ELSE
      v_profile.streak_count := 0;
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.user_daily_quests
    WHERE user_id = v_user_id AND quest_date = v_local_today
  ) THEN
    v_profile.daily_questions_count := 0;
    v_profile.current_combo_count := 0;

    INSERT INTO public.user_daily_quests (user_id, quest_date, quest_code, target_value, reward_coins)
    VALUES
      (v_user_id, v_local_today, 'DAILY_GOAL_20', 20, 20),
      (v_user_id, v_local_today, 'COMBO_5', 5, 15),
      (v_user_id, v_local_today, 'COMPLETE_2_CAROUSELS', 2, 15)
    ON CONFLICT (user_id, quest_date, quest_code) DO NOTHING;
  END IF;

  UPDATE public.papiragram_profiles
  SET
    lives = v_profile.lives,
    last_life_lost_at = v_profile.last_life_lost_at,
    streak_count = v_profile.streak_count,
    streak_freeze_count = v_profile.streak_freeze_count,
    last_goal_completed_date = v_profile.last_goal_completed_date,
    daily_questions_count = v_profile.daily_questions_count,
    current_combo_count = v_profile.current_combo_count
  WHERE user_id = v_user_id
  RETURNING * INTO v_profile;

  RETURN v_profile;
END;
$function$;

DROP FUNCTION IF EXISTS public.submit_card_answer(uuid, text, boolean, integer, text, text);

CREATE OR REPLACE FUNCTION public.submit_card_answer(
  p_card_id uuid,
  p_feed_source text DEFAULT 'for_you'::text,
  p_is_correct boolean DEFAULT NULL::boolean,
  p_response_time_ms integer DEFAULT NULL::integer,
  p_selected_option text DEFAULT NULL::text,
  p_tz text DEFAULT NULL::text,
  p_client_event_id uuid DEFAULT NULL::uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_profile RECORD;
  v_card RECORD;
  v_fsrs RECORD;
  v_source TEXT := COALESCE(p_feed_source, 'for_you');
  v_tz TEXT := 'America/Sao_Paulo';
  v_today DATE;

  v_already_consumed BOOLEAN := false;
  v_recent_duplicate BOOLEAN := false;
  v_xp_mult INT := 1;
  v_xp_awarded INT := 0;
  v_coins_awarded INT := 0;
  v_new_combo INT := 0;
  v_broken_combo INT := 0;
  v_new_lives SMALLINT := 5;
  v_new_streak INT := 0;
  v_new_freezes INT := 0;
  v_freeze_used BOOLEAN := false;
  v_new_lifetime INT := 0;
  v_trial_limit INT := 10;
  v_interaction_id UUID;
  v_clamped_ms INT := 0;
  v_is_sandwich_validation BOOLEAN := false;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  IF v_source NOT IN ('for_you', 'explore', 'weekend_challenge') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Origem do feed inválida.');
  END IF;

  SELECT
    is_pro,
    timezone,
    coins,
    total_xp,
    weekly_xp,
    streak_count,
    streak_freeze_count,
    last_activity_date,
    current_combo,
    lives_count,
    lifetime_questions_count,
    trial_questions_limit,
    double_xp_until
  INTO v_profile
  FROM public.papiragram_profiles
  WHERE user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Perfil não encontrado.');
  END IF;

  IF p_client_event_id IS NOT NULL THEN
    SELECT id INTO v_interaction_id
    FROM public.user_card_interactions
    WHERE user_id = v_user_id
      AND client_event_id = p_client_event_id
    LIMIT 1;

    IF v_interaction_id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'success', true,
        'idempotent_replay', true,
        'interaction_id', v_interaction_id,
        'feed_source', v_source,
        'xp_awarded', 0,
        'coins_awarded', 0,
        'combo', COALESCE(v_profile.current_combo, 0),
        'streak_count', COALESCE(v_profile.streak_count, 0),
        'lives_count', COALESCE(v_profile.lives_count, 5),
        'total_xp', COALESCE(v_profile.total_xp, 0),
        'weekly_xp', COALESCE(v_profile.weekly_xp, 0),
        'coins', COALESCE(v_profile.coins, 0),
        'lifetime_questions_count', COALESCE(v_profile.lifetime_questions_count, 0),
        'trial_questions_limit', COALESCE(v_profile.trial_questions_limit, 10)
      );
    END IF;
  END IF;

  SELECT id, card_type, discipline_id, primary_node_id
  INTO v_card
  FROM public.feed_cards
  WHERE id = p_card_id AND status = 'aprovado';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Card não encontrado ou não aprovado.');
  END IF;

  IF v_source = 'explore' AND NOT COALESCE(v_profile.is_pro, false) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PRO_REQUIRED',
      'error', 'A aba Explorar é exclusiva do plano Pro.'
    );
  END IF;

  v_new_lifetime := COALESCE(v_profile.lifetime_questions_count, 0);
  v_trial_limit := COALESCE(v_profile.trial_questions_limit, 10);
  v_new_lives := COALESCE(v_profile.lives_count, 5);
  v_new_combo := COALESCE(v_profile.current_combo, 0);
  v_new_streak := COALESCE(v_profile.streak_count, 0);
  v_new_freezes := COALESCE(v_profile.streak_freeze_count, 0);

  IF v_card.card_type = 'question' AND NOT COALESCE(v_profile.is_pro, false) THEN
    IF v_new_lifetime >= v_trial_limit THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'TRIAL_LIMIT_REACHED',
        'error', 'Limite de degustação atingido. Libere o plano Pro para continuar.'
      );
    END IF;

    IF v_new_lives <= 0 THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'OUT_OF_LIVES',
        'error', 'Suas 5 vidas do teste acabaram. Libere o Pro para vidas infinitas.'
      );
    END IF;
  END IF;

  IF v_card.card_type = 'question' THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.user_card_interactions
      WHERE user_id = v_user_id
        AND card_id = p_card_id
        AND answered_at >= now() - INTERVAL '2 seconds'
    ) INTO v_recent_duplicate;

    IF v_recent_duplicate THEN
      RETURN jsonb_build_object(
        'success', false,
        'code', 'DUPLICATE_SUBMISSION',
        'error', 'Resposta duplicada ignorada.'
      );
    END IF;
  ELSE
    SELECT EXISTS (
      SELECT 1
      FROM public.user_card_interactions
      WHERE user_id = v_user_id
        AND card_id = p_card_id
    ) INTO v_already_consumed;
  END IF;

  IF p_tz IS NOT NULL AND EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = p_tz) THEN
    v_tz := p_tz;
  ELSIF v_profile.timezone IS NOT NULL AND EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = v_profile.timezone) THEN
    v_tz := v_profile.timezone;
  END IF;
  v_today := (now() AT TIME ZONE v_tz)::DATE;

  IF v_profile.double_xp_until IS NOT NULL AND v_profile.double_xp_until > now() THEN
    v_xp_mult := 2;
  END IF;

  IF v_card.card_type = 'question' THEN
    IF v_source = 'for_you' THEN
      v_new_lifetime := v_new_lifetime + 1;

      IF p_is_correct IS TRUE THEN
        v_new_combo := v_new_combo + 1;
        v_xp_awarded := 10 * v_xp_mult;
        v_coins_awarded := 2;

        IF v_new_combo = 3 THEN
          v_coins_awarded := v_coins_awarded + 3;
        ELSIF v_new_combo = 5 THEN
          v_coins_awarded := v_coins_awarded + 5;
        ELSIF v_new_combo >= 10 AND (v_new_combo % 10 = 0) THEN
          v_coins_awarded := v_coins_awarded + 10;
        END IF;
      ELSE
        IF v_new_combo >= 5 THEN
          v_broken_combo := v_new_combo;
        END IF;
        v_new_combo := 0;

        IF NOT COALESCE(v_profile.is_pro, false) THEN
          v_new_lives := GREATEST(v_new_lives - 1, 0);
        END IF;
      END IF;

    ELSIF v_source = 'explore' THEN
      IF p_is_correct IS TRUE THEN
        v_xp_awarded := 2 * v_xp_mult;
      END IF;

    ELSIF v_source = 'weekend_challenge' THEN
      IF p_is_correct IS TRUE THEN
        v_xp_awarded := 10 * v_xp_mult;
        v_coins_awarded := 2;
      END IF;
    END IF;

  ELSIF v_card.card_type IN ('carousel', 'short_post', 'photo_post') THEN
    IF NOT v_already_consumed THEN
      v_xp_awarded := 3 * v_xp_mult;
    END IF;

  ELSIF v_card.card_type = 'poll' THEN
    IF NOT v_already_consumed THEN
      v_xp_awarded := 2 * v_xp_mult;
    END IF;
  END IF;

  IF v_profile.last_activity_date IS NULL THEN
    v_new_streak := 1;
  ELSIF v_today <= v_profile.last_activity_date THEN
    v_new_streak := GREATEST(v_new_streak, 1);
  ELSIF v_profile.last_activity_date = (v_today - 1) THEN
    v_new_streak := v_new_streak + 1;
  ELSIF v_profile.last_activity_date = (v_today - 2) AND v_new_freezes > 0 THEN
    v_new_freezes := v_new_freezes - 1;
    v_new_streak := v_new_streak + 1;
    v_freeze_used := true;
  ELSE
    v_new_streak := 1;
  END IF;

  IF v_card.card_type = 'question' AND p_is_correct IS NOT NULL AND v_card.primary_node_id IS NOT NULL THEN
    SELECT needs_sandwich_reinforcement, last_error_at
    INTO v_fsrs
    FROM public.user_node_fsrs
    WHERE user_id = v_user_id AND node_id = v_card.primary_node_id;

    IF FOUND AND (
      COALESCE(v_fsrs.needs_sandwich_reinforcement, false) = TRUE
      OR (v_fsrs.last_error_at IS NOT NULL AND v_fsrs.last_error_at >= now() - INTERVAL '24 hours')
    ) THEN
      v_is_sandwich_validation := TRUE;
    END IF;
  END IF;

  INSERT INTO public.user_card_interactions (
    user_id,
    card_id,
    node_id,
    feed_source,
    is_correct,
    response_time_ms,
    selected_option,
    answered_at,
    client_event_id
  )
  VALUES (
    v_user_id,
    p_card_id,
    v_card.primary_node_id,
    v_source,
    p_is_correct,
    p_response_time_ms,
    p_selected_option,
    now(),
    p_client_event_id
  )
  RETURNING id INTO v_interaction_id;

  IF v_card.card_type = 'question' AND p_is_correct IS NOT NULL THEN
    IF p_is_correct IS TRUE THEN
      v_clamped_ms := LEAST(GREATEST(COALESCE(p_response_time_ms, 0), 1000), 120000);
    END IF;

    INSERT INTO public.user_daily_stats (
      user_id, stat_date, correct_time_sum_ms, sandwich_total, sandwich_recovered
    )
    VALUES (
      v_user_id,
      v_today,
      v_clamped_ms,
      CASE WHEN v_is_sandwich_validation THEN 1 ELSE 0 END,
      CASE WHEN v_is_sandwich_validation AND p_is_correct IS TRUE THEN 1 ELSE 0 END
    )
    ON CONFLICT (user_id, stat_date) DO UPDATE
    SET
      correct_time_sum_ms = COALESCE(public.user_daily_stats.correct_time_sum_ms, 0) + v_clamped_ms,
      sandwich_total = COALESCE(public.user_daily_stats.sandwich_total, 0) + CASE WHEN v_is_sandwich_validation THEN 1 ELSE 0 END,
      sandwich_recovered = COALESCE(public.user_daily_stats.sandwich_recovered, 0) + CASE WHEN v_is_sandwich_validation AND p_is_correct IS TRUE THEN 1 ELSE 0 END,
      updated_at = now();

    IF v_card.primary_node_id IS NOT NULL THEN
      INSERT INTO public.user_node_fsrs (
        user_id, node_id, discipline_id, attempts_count, correct_count, last_sandwich_failed
      )
      VALUES (
        v_user_id,
        v_card.primary_node_id,
        v_card.discipline_id,
        1,
        CASE WHEN p_is_correct IS TRUE THEN 1 ELSE 0 END,
        CASE WHEN v_is_sandwich_validation AND p_is_correct IS FALSE THEN TRUE ELSE FALSE END
      )
      ON CONFLICT (user_id, node_id) DO UPDATE
      SET
        attempts_count = COALESCE(public.user_node_fsrs.attempts_count, 0) + 1,
        correct_count = COALESCE(public.user_node_fsrs.correct_count, 0) + CASE WHEN p_is_correct IS TRUE THEN 1 ELSE 0 END,
        last_sandwich_failed = CASE
          WHEN v_is_sandwich_validation THEN NOT p_is_correct
          ELSE public.user_node_fsrs.last_sandwich_failed
        END;
    END IF;
  END IF;

  PERFORM set_config('app.bypass_profile_guard', 'true', true);

  UPDATE public.papiragram_profiles
  SET
    coins = COALESCE(coins, 0) + v_coins_awarded,
    total_xp = COALESCE(total_xp, 0) + v_xp_awarded,
    weekly_xp = COALESCE(weekly_xp, 0) + v_xp_awarded,
    current_combo = v_new_combo,
    lives_count = v_new_lives,
    streak_count = v_new_streak,
    streak_freeze_count = v_new_freezes,
    last_activity_date = GREATEST(COALESCE(last_activity_date, v_today), v_today),
    lifetime_questions_count = v_new_lifetime
  WHERE user_id = v_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'interaction_id', v_interaction_id,
    'feed_source', v_source,
    'xp_awarded', v_xp_awarded,
    'coins_awarded', v_coins_awarded,
    'already_consumed', v_already_consumed,
    'combo', v_new_combo,
    'broken_combo', v_broken_combo,
    'streak_count', v_new_streak,
    'freeze_used', v_freeze_used,
    'lives_count', v_new_lives,
    'total_xp', COALESCE(v_profile.total_xp, 0) + v_xp_awarded,
    'weekly_xp', COALESCE(v_profile.weekly_xp, 0) + v_xp_awarded,
    'coins', COALESCE(v_profile.coins, 0) + v_coins_awarded,
    'lifetime_questions_count', v_new_lifetime,
    'trial_questions_limit', v_trial_limit,
    'trial_completed', (NOT COALESCE(v_profile.is_pro, false) AND v_new_lifetime >= v_trial_limit)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.open_papiro_vault(p_tz text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_profile RECORD;
  v_tz TEXT := 'America/Sao_Paulo';
  v_today DATE;
  v_today_for_you INT := 0;
  v_required_questions CONSTANT INT := 30;
  v_coins_reward INT := 25;
  v_fragments_reward INT := 1;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  SELECT
    timezone,
    coins,
    freeze_fragments,
    last_vault_opened_date,
    last_vault_opened_at
  INTO v_profile
  FROM public.papiragram_profiles
  WHERE user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Perfil não encontrado.');
  END IF;

  IF p_tz IS NOT NULL AND EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = p_tz) THEN
    v_tz := p_tz;
  ELSIF v_profile.timezone IS NOT NULL AND EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = v_profile.timezone) THEN
    v_tz := v_profile.timezone;
  END IF;

  v_today := (now() AT TIME ZONE v_tz)::DATE;

  IF (v_profile.last_vault_opened_date IS NOT NULL AND v_profile.last_vault_opened_date >= v_today)
     OR (v_profile.last_vault_opened_at IS NOT NULL AND v_profile.last_vault_opened_at > now() - INTERVAL '18 hours') THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'VAULT_ALREADY_OPENED',
      'error', 'Você já abriu o Cofre do Papiro hoje. Volte amanhã.'
    );
  END IF;

  SELECT COALESCE(questions_answered, 0)
  INTO v_today_for_you
  FROM public.user_daily_stats
  WHERE user_id = v_user_id
    AND stat_date = v_today;

  IF v_today_for_you < v_required_questions THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'VAULT_LOCKED',
      'error', 'Complete 3 lotes (30 questões) no Para Você hoje para abrir o Cofre.',
      'current_questions', v_today_for_you,
      'required_questions', v_required_questions
    );
  END IF;

  PERFORM set_config('app.bypass_profile_guard', 'true', true);

  UPDATE public.papiragram_profiles
  SET
    coins = COALESCE(coins, 0) + v_coins_reward,
    freeze_fragments = COALESCE(freeze_fragments, 0) + v_fragments_reward,
    last_vault_opened_date = v_today,
    last_vault_opened_at = now()
  WHERE user_id = v_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'coins_awarded', v_coins_reward,
    'freeze_fragments_awarded', v_fragments_reward,
    'coins', COALESCE(v_profile.coins, 0) + v_coins_reward,
    'freeze_fragments', COALESCE(v_profile.freeze_fragments, 0) + v_fragments_reward,
    'opened_date', v_today
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.open_papiro_vault()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN public.open_papiro_vault(NULL::text);
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_user_analytics_dashboard(p_days integer DEFAULT 30, p_tz text DEFAULT NULL::text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_profile RECORD;
  v_tz TEXT := 'America/Sao_Paulo';
  v_days INT := 30;
  v_today DATE;
  v_exam_name TEXT;

  v_summary JSONB;
  v_identity JSONB;
  v_heatmap JSONB;
  v_heatmap_60d JSONB;
  v_timeline JSONB;
  v_thermometer JSONB;
  v_focus_window JSONB;
  v_critical_topics JSONB;
  v_cognitive_quality JSONB;
  v_sandwich JSONB;
  v_radar JSONB;
  v_disciplines_breakdown JSONB;
  v_bottleneck JSONB;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  IF p_days IN (7, 30, 90, 365) THEN
    v_days := p_days;
  END IF;

  SELECT
    is_pro,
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

  IF p_tz IS NOT NULL AND EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = p_tz) THEN
    v_tz := p_tz;
  ELSIF v_profile.timezone IS NOT NULL AND EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = v_profile.timezone) THEN
    v_tz := v_profile.timezone;
  END IF;

  v_today := (now() AT TIME ZONE v_tz)::DATE;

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
      ROUND((SUM(questions_correct)::NUMERIC / NULLIF(SUM(questions_answered), 0)) * 100, 1),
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

  IF COALESCE(v_profile.is_pro, false) = false THEN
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
    FROM generate_series(v_today - INTERVAL '59 days', v_today, INTERVAL '1 day') AS gs(d)
    LEFT JOIN public.user_daily_stats s
      ON s.user_id = v_user_id AND s.stat_date = gs.d::DATE
  ) t;

  SELECT COALESCE(jsonb_agg(row_data ORDER BY d), '[]'::jsonb)
  INTO v_heatmap_60d
  FROM (
    SELECT
      gs.d,
      jsonb_build_object(
        'date', gs.d::DATE,
        'questions', COALESCE(s.questions_answered, 0) + COALESCE(s.explore_answered, 0),
        'correct', COALESCE(s.questions_correct, 0) + COALESCE(s.explore_correct, 0),
        'accuracy_pct', COALESCE(
          ROUND(((COALESCE(s.questions_correct, 0) + COALESCE(s.explore_correct, 0))::NUMERIC
            / NULLIF(COALESCE(s.questions_answered, 0) + COALESCE(s.explore_answered, 0), 0)) * 100, 1),
          0
        )
      ) AS row_data
    FROM generate_series(v_today - INTERVAL '59 days', v_today, INTERVAL '1 day') AS gs(d)
    LEFT JOIN public.user_daily_stats s
      ON s.user_id = v_user_id AND s.stat_date = gs.d::DATE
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
          ROUND((s.questions_correct::NUMERIC / NULLIF(s.questions_answered, 0)) * 100, 1),
          0
        ),
        'explore_answered', COALESCE(s.explore_answered, 0),
        'xp_earned', COALESCE(s.xp_earned, 0)
      ) AS row_data
    FROM generate_series(v_today - (v_days - 1), v_today, INTERVAL '1 day') AS gs(d)
    LEFT JOIN public.user_daily_stats s
      ON s.user_id = v_user_id AND s.stat_date = gs.d::DATE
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
          (COALESCE(f.attempts_count, 0) >= 3 AND (COALESCE(f.correct_count, 0)::NUMERIC / GREATEST(f.attempts_count, 1)) < 0.60)
          OR COALESCE(f.last_sandwich_failed, false) = TRUE
          OR (COALESCE(f.reps, 0) > 0 AND COALESCE(f.stability, 0) < 7 AND COALESCE(f.lapses, 0) > 0
              AND (COALESCE(f.correct_count, 0)::NUMERIC / GREATEST(COALESCE(f.attempts_count, 0), 1)) < 0.60)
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
      'stability', ROUND(COALESCE(f.stability, 0)::NUMERIC, 2),
      'maturity_pct', LEAST(100, ROUND((COALESCE(f.stability, 0) / 7.0) * 100)),
      'due_date', f.due_date,
      'needs_maintenance', (f.due_date IS NOT NULL AND f.due_date <= now()),
      'accuracy_pct', COALESCE(ROUND((COALESCE(f.correct_count, 0)::NUMERIC / NULLIF(f.attempts_count, 0)) * 100, 1), 0),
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
      'accuracy_pct', ROUND((COALESCE(f.correct_count, 0)::NUMERIC / GREATEST(f.attempts_count, 1)) * 100, 1),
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
    ORDER BY (COALESCE(f.correct_count, 0)::NUMERIC / GREATEST(f.attempts_count, 1)) ASC, f.attempts_count DESC
    LIMIT 3
  ) t;

  SELECT jsonb_build_object(
    'sandwich_recovered', COALESCE(SUM(sandwich_recovered), 0),
    'sandwich_total', COALESCE(SUM(sandwich_total), 0),
    'sandwich_rate_pct', COALESCE(ROUND((SUM(sandwich_recovered)::NUMERIC / NULLIF(SUM(sandwich_total), 0)) * 100, 1), 0),
    'avg_correct_response_ms', COALESCE(ROUND(SUM(correct_time_sum_ms)::NUMERIC / NULLIF(SUM(questions_correct), 0)), 0)
  )
  INTO v_cognitive_quality
  FROM public.user_daily_stats
  WHERE user_id = v_user_id
    AND stat_date >= v_today - (v_days - 1);

  v_sandwich := jsonb_build_object(
    'recoveries', (v_cognitive_quality->>'sandwich_recovered')::INT,
    'total_evaluated', (v_cognitive_quality->>'sandwich_total')::INT,
    'recovery_rate_pct', (v_cognitive_quality->>'sandwich_rate_pct')::NUMERIC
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
      CASE
        WHEN COALESCE(f.stability, 0) >= 7 AND COALESCE(f.last_sandwich_failed, false) = FALSE THEN 'consolidated'
        WHEN uan.node_id IS NOT NULL THEN 'in_focus'
        WHEN (
          (COALESCE(f.attempts_count, 0) >= 3 AND (COALESCE(f.correct_count, 0)::NUMERIC / GREATEST(f.attempts_count, 1)) < 0.60)
          OR COALESCE(f.last_sandwich_failed, false) = TRUE
          OR (COALESCE(f.reps, 0) > 0 AND COALESCE(f.stability, 0) < 7 AND COALESCE(f.lapses, 0) > 0
              AND (COALESCE(f.correct_count, 0)::NUMERIC / GREATEST(COALESCE(f.attempts_count, 0), 1)) < 0.60)
        ) THEN 'critical'
        ELSE 'unseen'
      END AS status,
      LEAST(100, ROUND((COALESCE(f.stability, 0) / 7.0) * 100)) AS maturity_pct,
      (f.due_date IS NOT NULL AND f.due_date <= now()) AS needs_maintenance,
      COALESCE(ROUND((COALESCE(f.correct_count, 0)::NUMERIC / NULLIF(f.attempts_count, 0)) * 100, 1), 0) AS accuracy_pct,
      COALESCE(f.attempts_count, 0) AS attempts_count,
      COALESCE(f.correct_count, 0) AS correct_count
    FROM node_disc nd
    JOIN public.taxonomy_nodes tn_disc ON tn_disc.id = nd.discipline_id
    JOIN public.taxonomy_nodes tn_node ON tn_node.id = nd.node_id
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
      COALESCE(ROUND((SUM(correct_count)::NUMERIC / NULLIF(SUM(attempts_count), 0)) * 100, 1), 0) AS accuracy_pct,
      jsonb_agg(
        jsonb_build_object(
          'node_id', node_id,
          'name', node_name,
          'status', status,
          'maturity_pct', maturity_pct,
          'needs_maintenance', needs_maintenance,
          'accuracy_pct', accuracy_pct,
          'attempts_count', attempts_count
        )
        ORDER BY node_name ASC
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
    'stability', ROUND(COALESCE(f.stability, 0)::NUMERIC, 1)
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
    'is_pro', true,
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
