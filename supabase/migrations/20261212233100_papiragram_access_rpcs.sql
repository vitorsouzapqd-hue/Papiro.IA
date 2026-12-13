begin;

CREATE OR REPLACE FUNCTION public.submit_card_answer(p_card_id uuid, p_feed_source text, p_is_correct boolean, p_response_time_ms integer, p_selected_option text, p_tz text, p_client_event_id uuid, p_after_carousel boolean, p_answered_at timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_profile RECORD;
  v_card public.feed_cards%rowtype;
  v_prior_error timestamptz;
  v_achievement_result jsonb := '{}';
  v_context jsonb := coalesce(nullif(current_setting('app.papiragram_achievement_context', true), '')::jsonb, '{}');
  v_fsrs RECORD;
  v_source TEXT := COALESCE(p_feed_source, 'for_you');
  v_tz TEXT := 'America/Sao_Paulo';
  v_today DATE;
  v_answered_at timestamptz := now();
  v_correct boolean;
  v_quota jsonb := '{}';
  v_result jsonb;
  v_freemium boolean := papiragram_private.freemium_enabled();
  v_exempt boolean := false;
  v_local_time timestamp;
  v_kind text;
  v_event public.user_card_interactions%rowtype;
  v_notebook public.user_error_notebook%rowtype;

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
    papiragram_private.is_pro(v_user_id) as is_pro,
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
    double_xp_until,
    created_at,
    daily_goal
  INTO v_profile
  FROM public.papiragram_profiles
  WHERE user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Perfil não encontrado.');
  END IF;

  IF p_client_event_id IS NOT NULL THEN
    SELECT result INTO v_result FROM papiragram_private.answer_receipts
    WHERE user_id = v_user_id AND client_event_id = p_client_event_id;
    IF FOUND THEN
      RETURN v_result || '{"idempotent_replay":true}'::jsonb;
    END IF;
    SELECT id, is_correct, is_proficiency_counted INTO v_interaction_id, v_correct, v_event.is_proficiency_counted
    FROM public.user_card_interactions
    WHERE user_id = v_user_id
      AND client_event_id = p_client_event_id
    LIMIT 1;

    IF v_interaction_id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'success', true,
        'idempotent_replay', true,
        'new_achievements', '[]'::jsonb,
        'achievement_xp', 0,
        'interaction_id', v_interaction_id,
        'is_correct', v_correct,
        'is_proficiency_counted', v_event.is_proficiency_counted,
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

  SELECT *
  INTO v_card
  FROM public.feed_cards
  WHERE id = p_card_id AND status = 'aprovado'
  FOR SHARE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Card não encontrado ou não aprovado.');
  END IF;

  if p_answered_at is not null then
    if p_answered_at > now() + interval '5 minutes' or p_answered_at <
      greatest((select created_at from auth.users where id = v_user_id), now() - interval '7 days') then
      return jsonb_build_object('success', false, 'code', 'INVALID_ANSWERED_AT',
        'error', 'Respostas offline podem ser sincronizadas por até 7 dias.');
    end if;
    v_answered_at := p_answered_at;
  end if;

  v_kind := public.papiragram_proficiency_kind(v_card.card_type::text, v_card.content_payload);
  if v_kind = 'objective' then
    if p_selected_option is null and v_source = 'weekend_challenge' and p_response_time_ms >= 90000 then
      v_correct := false;
    elsif p_selected_option is null or not exists (
      select 1 from jsonb_array_elements(v_card.content_payload->'alternativas') a where a->>'id' = p_selected_option
    ) then
      return jsonb_build_object('success', false, 'code', 'INVALID_OPTION', 'error', 'Alternativa inválida.');
    else
      v_correct := p_selected_option = (v_card.content_payload->>'gabarito');
    end if;
  elsif v_kind = 'flashcard' then
    if p_selected_option is null or p_selected_option not in ('lembrei', 'esqueci')
      or p_is_correct is distinct from (p_selected_option = 'lembrei') then
      return jsonb_build_object('success', false, 'code', 'INVALID_OPTION', 'error', 'Autoavaliação inválida.');
    end if;
    v_correct := p_is_correct;
  end if;

  IF v_freemium AND v_kind IS NULL AND v_card.card_type = 'poll' AND
    (p_selected_option IS NULL OR NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(coalesce(v_card.content_payload->'opcoes',
        v_card.content_payload->'options', '[]'::jsonb)) option_item
      WHERE option_item->>'id' = p_selected_option
    )) THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_OPTION', 'error', 'Opção inválida.');
  END IF;

  IF NOT v_freemium AND v_source = 'explore' AND NOT COALESCE(v_profile.is_pro, false) THEN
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

  IF NOT v_freemium AND v_kind = 'objective' AND NOT COALESCE(v_profile.is_pro, false) THEN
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

  IF v_kind IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.user_card_interactions
      WHERE user_id = v_user_id
        AND card_id = p_card_id
        AND invalidated_at IS NULL
        AND answered_at > v_answered_at - interval '2 seconds'
        AND answered_at < v_answered_at + interval '2 seconds'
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

  IF v_freemium AND v_source = 'weekend_challenge' THEN
    v_local_time := clock_timestamp() AT TIME ZONE public.resolve_safe_tz(null, v_profile.timezone);
    v_exempt := (extract(isodow from v_local_time) = 6
      OR (extract(isodow from v_local_time) = 5 AND v_local_time::time >= time '18:00')
      OR (extract(isodow from v_local_time) = 7 AND v_local_time::time < time '22:00'))
      AND v_kind = 'objective'
      AND EXISTS (
        SELECT 1 FROM (
          SELECT c.id FROM public.feed_cards c WHERE c.status = 'aprovado' AND c.card_type = 'question'
            AND c.difficulty_tier = v_card.difficulty_tier
            AND (c.difficulty_tier::text, c.content_payload->>'formato') IN
              (('cebraspe','certo_errado'), ('fgv','multipla_escolha'))
          ORDER BY c.created_at DESC, c.id DESC LIMIT 10
        ) weekend WHERE weekend.id = p_card_id
      );
    IF NOT v_exempt THEN RETURN '{"success":false,"code":"INVALID_CHALLENGE"}'; END IF;
  ELSIF v_freemium AND v_source = 'for_you' AND v_kind = 'objective' THEN
    IF v_context->>'challenge' ~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$' THEN
      v_exempt := EXISTS (SELECT 1 FROM public.user_card_interactions
        WHERE id = (v_context->>'challenge')::uuid AND card_id = p_card_id AND user_id <> v_user_id
          AND invalidated_at IS NULL);
    ELSIF v_context->>'challenge' = 'legacy' THEN
      v_exempt := EXISTS (SELECT 1 FROM papiragram_private.achievement_unique
        WHERE metric = 'shared' AND subject_id = p_card_id AND user_id <> v_user_id);
    END IF;
  END IF;
  IF NOT v_exempt THEN
    v_quota := papiragram_private.consume_card(v_user_id, p_card_id, v_card.card_type::text,
      v_source, papiragram_private.sao_paulo_day(clock_timestamp()));
  END IF;
  IF v_quota->>'code' = 'DAILY_LIMIT_REACHED' THEN RETURN v_quota; END IF;

  v_tz := public.resolve_safe_tz(null, v_profile.timezone);
  v_today := (v_answered_at AT TIME ZONE v_tz)::DATE;

  IF v_profile.double_xp_until IS NOT NULL AND v_profile.double_xp_until > now() THEN
    v_xp_mult := 2;
  END IF;

  IF v_kind = 'objective' THEN
    IF v_source = 'for_you' THEN
      v_new_lifetime := v_new_lifetime + 1;

      IF v_correct IS TRUE THEN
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

        IF NOT v_freemium AND NOT COALESCE(v_profile.is_pro, false) THEN
          v_new_lives := GREATEST(v_new_lives - 1, 0);
        END IF;
      END IF;

    ELSIF v_source = 'explore' THEN
      IF v_correct IS TRUE THEN
        v_xp_awarded := 2 * v_xp_mult;
      END IF;

    ELSIF v_source = 'weekend_challenge' THEN
      IF v_correct IS TRUE THEN
        v_xp_awarded := 10 * v_xp_mult;
        v_coins_awarded := 2;
      END IF;
    END IF;

  ELSIF v_kind = 'flashcard' THEN
    IF v_correct THEN
      v_xp_awarded := (case when v_source = 'explore' then 2 else 10 end) * v_xp_mult;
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

  IF v_kind = 'objective' AND v_correct IS NOT NULL AND v_card.primary_node_id IS NOT NULL THEN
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

  if v_kind = 'objective' and v_correct is true then
    select last_error_at into v_prior_error from public.user_error_notebook
    where user_id = v_user_id and card_id = p_card_id and invalidated_at is null;
    if v_prior_error >= v_answered_at then
      select answered_at into v_prior_error from public.user_card_interactions
      where user_id = v_user_id and card_id = p_card_id and invalidated_at is null
        and is_correct = false and answered_at < v_answered_at
      order by answered_at desc limit 1;
    end if;
  end if;

  INSERT INTO public.user_card_interactions (
    user_id,
    card_id,
    node_id,
    feed_source,
    is_correct,
    response_time_ms,
    selected_option,
    answered_at,
    client_event_id,
    after_carousel
  )
  VALUES (
    v_user_id,
    p_card_id,
    v_card.primary_node_id,
    v_source,
    v_correct,
    p_response_time_ms,
    p_selected_option,
    v_answered_at,
    p_client_event_id,
    coalesce(p_after_carousel, false)
  )
  RETURNING id INTO v_interaction_id;
  select * into v_event from public.user_card_interactions where id = v_interaction_id;
  select * into v_notebook from public.user_error_notebook
    where user_id = v_user_id and card_id = p_card_id and invalidated_at is null and v_kind = 'objective';

  IF v_kind = 'objective' AND v_correct IS NOT NULL THEN
    IF v_correct IS TRUE THEN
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
      CASE WHEN v_is_sandwich_validation AND v_correct IS TRUE THEN 1 ELSE 0 END
    )
    ON CONFLICT (user_id, stat_date) DO UPDATE
    SET
      correct_time_sum_ms = COALESCE(public.user_daily_stats.correct_time_sum_ms, 0) + v_clamped_ms,
      sandwich_total = COALESCE(public.user_daily_stats.sandwich_total, 0) + CASE WHEN v_is_sandwich_validation THEN 1 ELSE 0 END,
      sandwich_recovered = COALESCE(public.user_daily_stats.sandwich_recovered, 0) + CASE WHEN v_is_sandwich_validation AND v_correct IS TRUE THEN 1 ELSE 0 END,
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
        CASE WHEN v_correct IS TRUE THEN 1 ELSE 0 END,
        CASE WHEN v_is_sandwich_validation AND v_correct IS FALSE THEN TRUE ELSE FALSE END
      )
      ON CONFLICT (user_id, node_id) DO UPDATE
      SET
        attempts_count = COALESCE(public.user_node_fsrs.attempts_count, 0) + 1,
        correct_count = COALESCE(public.user_node_fsrs.correct_count, 0) + CASE WHEN v_correct IS TRUE THEN 1 ELSE 0 END,
        last_sandwich_failed = CASE
          WHEN v_is_sandwich_validation THEN NOT v_correct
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

  v_achievement_result := papiragram_private.achievement_answer(v_event, v_card, v_prior_error,
    v_profile.daily_goal, p_tz, v_context, v_already_consumed,
    v_today > v_profile.last_activity_date + 1 and v_profile.streak_count > 0 and not v_freeze_used);
  v_result := jsonb_build_object(
    'success', true,
    'interaction_id', v_interaction_id,
    'is_correct', v_correct,
    'is_proficiency_counted', v_event.is_proficiency_counted,
    'answered_at', v_event.answered_at,
    'error_entry', case when v_notebook.card_id is not null then jsonb_build_object(
      'card_id', v_notebook.card_id, 'mistakes', v_notebook.mistakes,
      'consecutive_correct', v_notebook.consecutive_correct, 'resolved_at', v_notebook.resolved_at) end,
    'error_recovered', coalesce(v_notebook.resolution_id = v_interaction_id, false),
    'error_notebook', jsonb_build_object(
      'total_logged', coalesce((v_event.analytics_totals->>'logged')::bigint, 0),
      'resolved_count', coalesce((v_event.analytics_totals->>'resolved')::bigint, 0),
      'pending_count', coalesce((v_event.analytics_totals->>'logged')::bigint, 0) -
        coalesce((v_event.analytics_totals->>'resolved')::bigint, 0),
      'recovery_rate_pct', coalesce(round(100.0 * (v_event.analytics_totals->>'resolved')::numeric /
        nullif((v_event.analytics_totals->>'logged')::numeric, 0), 1), 0)),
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
    'trial_completed', (NOT v_freemium AND NOT v_profile.is_pro AND v_new_lifetime >= v_trial_limit)
  ) || v_achievement_result || v_quota;
  IF v_source <> 'weekend_challenge' THEN
    UPDATE papiragram_private.onboarding_completion SET confirmed_cards = confirmed_cards + 1
    WHERE user_id = v_user_id AND confirmed_cards < 3
    RETURNING v_result || jsonb_build_object('confirmed_cards', confirmed_cards) INTO v_achievement_result;
    IF FOUND THEN v_result := v_achievement_result; END IF;
  END IF;
  IF p_client_event_id IS NOT NULL THEN
    INSERT INTO papiragram_private.answer_receipts (user_id, client_event_id, result)
    VALUES (v_user_id, p_client_event_id, v_result);
  END IF;
  RETURN v_result;
END;
$function$;

create or replace function public.set_papiragram_card_saved(p_card_id uuid, p_saved boolean, p_answer_event uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_state papiragram_private.achievement_state;
  v_changed boolean;
  v_extra jsonb := '{}';
begin
  if v_user is null or p_saved is null then raise insufficient_privilege; end if;
  perform 1 from public.papiragram_profiles where user_id = v_user for update;
  if not found then raise insufficient_privilege; end if;
  if not p_saved then
    delete from public.user_saved_cards where user_id = v_user and card_id = p_card_id;
    return '{"success":true,"saved":false}';
  end if;
  if exists (select 1 from public.user_saved_cards where user_id = v_user and card_id = p_card_id) then
    return '{"success":true,"saved":true}';
  end if;
  if papiragram_private.freemium_enabled() and not papiragram_private.is_pro(v_user) and
    (select count(*) from public.user_saved_cards where user_id = v_user) >= 10 then
    return '{"success":false,"code":"SAVED_LIMIT_REACHED"}';
  end if;
  if not exists (select 1 from public.feed_cards where id = p_card_id and status = 'aprovado') then raise insufficient_privilege; end if;
  insert into public.user_saved_cards (user_id, card_id) values (v_user, p_card_id) on conflict do nothing;
  v_changed := found;
  if not v_changed or not papiragram_private.achievement_ready(v_user) then return '{"success":true,"saved":true}'; end if;
  select * into v_state from papiragram_private.achievement_state where user_id = v_user;
  if v_state.saved < 100 then
    update papiragram_private.achievement_state set saved = saved +
      papiragram_private.achievement_once(v_user, 'saved', p_card_id)
    where user_id = v_user returning * into v_state;
  end if;
  if p_answer_event::text = v_state.session_context->>'objective_event' and
    p_card_id::text = v_state.session_context->>'objective_card' and
    v_state.session_at = (v_state.session_context->>'objective_at')::timestamptz and
    (v_state.session_context->>'hit')::boolean = false then
    v_extra := '{"save_error":1}';
  end if;
  return '{"success":true,"saved":true}'::jsonb ||
    papiragram_private.achievement_credit(v_user, 'save', papiragram_private.achievement_metrics(v_state) || v_extra)
    || jsonb_build_object('achievement_metrics', papiragram_private.achievement_metrics(v_state));
end;
$$;

CREATE OR REPLACE FUNCTION public.get_explore_feed(p_mode text DEFAULT 'browse'::text, p_discipline_id uuid DEFAULT NULL::uuid, p_node_id uuid DEFAULT NULL::uuid, p_difficulty_tier text DEFAULT NULL::text, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_is_pro BOOLEAN := false;
  v_has_active_nodes BOOLEAN := false;
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50);
  v_offset INT := GREATEST(COALESCE(p_offset, 0), 0);
  v_mode TEXT := COALESCE(p_mode, 'browse');
  v_items JSONB;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  v_is_pro := papiragram_private.is_pro(v_user_id);
  IF v_mode NOT IN ('browse', 'saved', 'errors', 'light_review') THEN
    v_mode := 'browse';
  END IF;
  IF NOT v_is_pro AND (NOT papiragram_private.freemium_enabled()
    OR v_mode IN ('saved', 'errors') OR p_discipline_id IS NOT NULL
    OR p_node_id IS NOT NULL OR p_difficulty_tier IS NOT NULL) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PRO_REQUIRED',
      'trigger', case v_mode when 'saved' then 'caderno_cirurgico'
        when 'errors' then 'virada_de_chave' else 'filter' end
    );
  END IF;

  -- Proteção contra ordenação global de 100k+ cards quando nenhum filtro é informado
  IF v_mode IN ('browse', 'light_review')
     AND p_discipline_id IS NULL
     AND p_node_id IS NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.user_active_nodes WHERE user_id = v_user_id
    ) INTO v_has_active_nodes;

    IF NOT v_has_active_nodes AND NOT papiragram_private.freemium_enabled() THEN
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
    SELECT DISTINCT ON (card_id)
      card_id,
      is_correct,
      answered_at
    FROM public.user_card_interactions
    WHERE user_id = v_user_id
    ORDER BY card_id, answered_at DESC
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
        WHEN li.card_id IS NULL THEN 0       -- 1º: Inéditos
        WHEN li.is_correct IS FALSE THEN 1   -- 2º: Errados anteriormente
        ELSE 2                               -- 3º: Já acertados
      END AS priority_rank
    FROM public.feed_cards fc
    LEFT JOIN latest_interactions li ON li.card_id = fc.id
    LEFT JOIN public.user_saved_cards usc
      ON usc.user_id = v_user_id AND usc.card_id = fc.id
    WHERE fc.status = 'aprovado'
      AND (p_discipline_id IS NULL OR fc.discipline_id = p_discipline_id)
      AND (
        p_node_id IS NULL
        OR fc.primary_node_id = p_node_id
        OR fc.secondary_node_ids @> ARRAY[p_node_id] -- Usa índice GIN
      )
      AND (
        -- Em browse/light_review sem filtro manual, restringe aos tópicos do edital ativo
        p_discipline_id IS NOT NULL
        OR p_node_id IS NOT NULL
        OR v_mode IN ('saved', 'errors')
        OR (papiragram_private.freemium_enabled() AND NOT v_has_active_nodes)
        OR fc.primary_node_id IN (
          SELECT uan.node_id
          FROM public.user_active_nodes uan
          WHERE uan.user_id = v_user_id
        )
      )
      AND (p_difficulty_tier IS NULL OR fc.difficulty_tier::TEXT = p_difficulty_tier)
      AND (
        v_mode = 'browse'
        OR (v_mode = 'saved' AND usc.card_id IS NOT NULL)
        OR (v_mode = 'errors' AND fc.card_type = 'question' AND li.is_correct IS FALSE)
        OR (v_mode = 'light_review' AND fc.card_type IN ('carousel', 'short_post', 'photo_post'))
      )
    ORDER BY
      priority_rank ASC,
      li.answered_at ASC NULLS FIRST,
      fc.created_at DESC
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
      ORDER BY priority_rank ASC, last_answered_at ASC NULLS FIRST, created_at DESC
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
$function$;

CREATE OR REPLACE FUNCTION public.get_error_notebook(p_discipline_id uuid DEFAULT NULL::uuid, p_priority text DEFAULT NULL::text, p_node_id uuid DEFAULT NULL::uuid, p_resolved boolean DEFAULT false, p_limit integer DEFAULT 20, p_before_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_before_id uuid DEFAULT NULL::uuid, p_include_cards boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
with account as (
  select p.user_id, p.active_exam_template_id as template_id
  from public.papiragram_profiles p where p.user_id = (select auth.uid()) and papiragram_private.is_pro(p.user_id)
), candidates as (
  select n.card_id, n.mistakes, n.consecutive_correct, n.last_error_at, n.resolved_at,
    case when p_resolved then n.resolved_at else n.last_error_at end as cursor_at,
    f.discipline_id, coalesce(d.name, 'Disciplina') as discipline_name, f.primary_node_id as node_id,
    coalesce(t.name, 'Tópico') as topic_title, coalesce(e.editorial_tier, 'P3') as priority_tier
  from account a join public.user_error_notebook n on n.user_id = a.user_id
  join public.feed_cards f on f.id = n.card_id and f.status = 'aprovado' and f.card_type = 'question'
  left join public.taxonomy_nodes d on d.id = f.discipline_id
  left join public.taxonomy_nodes t on t.id = f.primary_node_id
  left join public.exam_template_nodes e on e.template_id = a.template_id and e.node_id = f.primary_node_id
  where n.invalidated_at is null and (n.resolved_at is not null) = p_resolved
    and (p_node_id is null or f.primary_node_id = p_node_id or p_node_id = any(f.secondary_node_ids))
), filtered as (
  select * from candidates c where (p_discipline_id is null or c.discipline_id = p_discipline_id)
    and (p_priority is null or c.priority_tier = p_priority)
), page_size as (
  select least(50, greatest(1, coalesce(p_limit, 20))) as n
), page as (
  select * from filtered where p_before_at is null or (cursor_at, card_id) < (p_before_at, p_before_id)
  order by cursor_at desc, card_id desc limit (select n + 1 from page_size)
), visible as (
  select * from page order by cursor_at desc, card_id desc limit (select n from page_size)
), rows as (
  select v.*, left(f.content_payload->>'enunciado', 240) as prompt,
    case when p_include_cards then jsonb_build_object('id', f.id, 'status', f.status,
      'card_type', f.card_type, 'discipline_id', f.discipline_id, 'primary_node_id', f.primary_node_id,
      'secondary_node_ids', f.secondary_node_ids, 'difficulty_tier', f.difficulty_tier,
      'concept_key', f.concept_key, 'content_payload', f.content_payload, 'created_at', f.created_at) end as card
  from visible v join public.feed_cards f on f.id = v.card_id
)
select case when not exists (select 1 from account) then jsonb_build_object('success', false, 'code', 'PRO_REQUIRED')
else jsonb_build_object(
  'success', true, 'total', (select count(*) from filtered),
  'items', coalesce((select jsonb_agg(to_jsonb(rows) order by cursor_at desc, card_id desc) from rows), '[]'::jsonb),
  'has_more', (select count(*) from page) > (select n from page_size),
  'disciplines', coalesce((select jsonb_agg(to_jsonb(d) order by d.name) from (
    select distinct discipline_id as id, discipline_name as name from candidates where discipline_id is not null
  ) d), '[]'::jsonb)
) end;
$function$;

CREATE OR REPLACE FUNCTION public.get_focus_catalog_counts()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_counts JSONB;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;
  IF papiragram_private.freemium_enabled() AND NOT papiragram_private.is_pro(v_user_id) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PRO_REQUIRED', 'trigger', 'filter');
  END IF;

  WITH node_cards AS (
    SELECT primary_node_id AS node_id, id AS card_id, card_type
    FROM public.feed_cards
    WHERE status = 'aprovado' AND primary_node_id IS NOT NULL
    UNION
    SELECT sec.node_id, fc.id AS card_id, fc.card_type
    FROM public.feed_cards fc
    CROSS JOIN LATERAL unnest(fc.secondary_node_ids) AS sec(node_id)
    WHERE fc.status = 'aprovado'
  ),
  agg AS (
    SELECT
      node_id,
      COUNT(DISTINCT card_id)::INT AS card_count,
      COUNT(DISTINCT card_id) FILTER (WHERE card_type = 'question')::INT AS question_count
    FROM node_cards
    GROUP BY node_id
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'node_id', node_id,
        'card_count', card_count,
        'question_count', question_count
      )
    ),
    '[]'::jsonb
  )
  INTO v_counts
  FROM agg;

  RETURN jsonb_build_object('success', true, 'counts', v_counts);
END;
$function$;

CREATE OR REPLACE FUNCTION public.search_focus_cards(
  p_query TEXT DEFAULT '',
  p_node_id UUID DEFAULT NULL,
  p_limit INTEGER DEFAULT 40,
  p_offset INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_q TEXT := btrim(public.pg_norm_search(p_query));
  v_q_compact TEXT := regexp_replace(btrim(public.pg_norm_search(p_query)), '[.\s/_-]+', '', 'g');
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 40), 1), 60);
  v_offset INT := GREATEST(COALESCE(p_offset, 0), 0);
  v_items JSONB;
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
      AND (
        p_node_id IS NULL
        OR fc.primary_node_id = p_node_id
        OR fc.secondary_node_ids @> ARRAY[p_node_id]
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
$function$;

-- Keep the active dashboard projection and its public result shape.
do $$
declare
  v_source text := pg_get_functiondef('public.get_user_analytics_dashboard(integer,text)'::regprocedure);
  v_updated text;
begin
  v_updated := replace(v_source, E'\n    is_pro,', E'\n    papiragram_private.is_pro(v_user_id) as is_pro,');
  if v_updated = v_source then
    raise exception 'A projeção de plano do painel mudou desde a revisão da migration';
  end if;
  execute v_updated;
end;
$$;
alter function public.get_user_analytics_dashboard(integer,text) set search_path = '';
revoke execute on function public.get_user_analytics_dashboard(integer,text) from public, anon, authenticated, service_role;
grant execute on function public.get_user_analytics_dashboard(integer,text) to authenticated;

-- General feed stays available, using the account's own preferences and FSRS queue.
alter function public.get_for_you_queue(integer,uuid[]) set search_path = '';

revoke execute on function public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid),
  public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid,boolean),
  public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid,boolean,timestamptz),
  public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid,boolean,timestamptz,jsonb),
  public.set_papiragram_card_saved(uuid,boolean,uuid),
  public.get_for_you_queue(integer,uuid[]), public.get_explore_feed(text,uuid,uuid,text,integer,integer),
  public.get_focus_catalog_counts(), public.search_focus_cards(text,uuid,integer,integer),
  public.get_error_notebook(uuid,text,uuid,boolean,integer,timestamptz,uuid,boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid),
  public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid,boolean),
  public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid,boolean,timestamptz),
  public.submit_card_answer(uuid,text,boolean,integer,text,text,uuid,boolean,timestamptz,jsonb),
  public.set_papiragram_card_saved(uuid,boolean,uuid),
  public.get_for_you_queue(integer,uuid[]), public.get_explore_feed(text,uuid,uuid,text,integer,integer),
  public.get_focus_catalog_counts(), public.search_focus_cards(text,uuid,integer,integer),
  public.get_error_notebook(uuid,text,uuid,boolean,integer,timestamptz,uuid,boolean)
  to authenticated;

commit;
