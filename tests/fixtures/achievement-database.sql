-- Schema local de teste com definições do projeto e um trigger mínimo de proficiência.
set check_function_bodies = false;

create role anon; create role authenticated; create role service_role;
create schema auth;
create schema papiragram_private; create function public.uuid_generate_v4() returns uuid language sql as $$ select gen_random_uuid() $$;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid
$$;
grant usage on schema auth to authenticated, anon;
create type public.card_status_enum as enum ('gerado_ia', 'aprovado', 'desatualizado', 'arquivado', 'revisao');
create type public.card_type_enum as enum ('question', 'carousel', 'short_post', 'poll', 'photo_post', 'flashcard');
create type public.difficulty_tier_enum as enum ('letra_lei', 'lei_seca_modificada', 'cebraspe', 'fgv', 'fcc_outras');
create type public.node_focus_state_enum as enum ('queued', 'active', 'mastered');
create type public.template_category_enum as enum ('carreira', 'prova');
create table public.card_reports (id uuid default gen_random_uuid() not null, card_id uuid not null, reporter_key text not null, user_id uuid, reason text not null, details text, card_snapshot jsonb not null, reporter_context jsonb default '{}'::jsonb not null, credibility_weight numeric(4,2) default 1.00 not null, status text default 'aberto'::text not null, resolution_note text, created_at timestamp with time zone default now() not null, resolved_at timestamp with time zone);
create table public.feed_cards (id uuid default uuid_generate_v4() not null, card_type card_type_enum not null, status card_status_enum default 'gerado_ia'::card_status_enum not null, discipline_id uuid, primary_node_id uuid, secondary_node_ids uuid[] default '{}'::uuid[], difficulty_tier difficulty_tier_enum, content_payload jsonb not null, ai_batch_id text, reviewed_by uuid, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null, legal_refs text[] default '{}'::text[] not null, concept_key text, style text, trap_type text, cluster_id text, software_env text, dossier_id uuid, supersedes_card_id uuid, qa_flags jsonb default '[]'::jsonb not null, report_count integer default 0 not null, quarantine_reason text);
create table public.papiragram_profiles (user_id uuid not null, display_name text default 'Concurseiro'::text not null, avatar_url text, timezone text default 'America/Sao_Paulo'::text not null, is_pro boolean default false not null, is_league_private boolean default false not null, lives smallint default 5 not null, last_life_lost_at timestamp with time zone, coins integer default 0 not null, streak_count integer default 0 not null, streak_freeze_count integer default 0 not null, last_goal_completed_date date, daily_questions_count smallint default 0 not null, current_combo_count smallint default 0 not null, xp_boost_expires_at timestamp with time zone, total_xp bigint default 0 not null, weekly_xp integer default 0 not null, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null, is_admin boolean default false not null, lifetime_questions_count integer default 0 not null, trial_questions_limit smallint default 10 not null, career_group text, unlocked_badges jsonb default '[]'::jsonb, equipped_badge text, equipped_title text, equipped_frame text, freeze_fragments integer default 0, daily_goal smallint default 15 not null, active_exam_template_id uuid, lives_count smallint default 5 not null, current_combo integer default 0 not null, last_activity_date date, double_xp_until timestamp with time zone, last_vault_opened_date date, timezone_updated_at timestamp with time zone, last_vault_opened_at timestamp with time zone);
create table public.papiragram_topic_progress (user_id uuid not null, node_id uuid not null, analytics_topic jsonb not null);
create table public.taxonomy_nodes (id uuid default uuid_generate_v4() not null, parent_id uuid, level smallint not null, name text not null, slug text not null, handle text, avatar_url text, sort_order integer default 0 not null, is_active boolean default true not null, created_at timestamp with time zone default now() not null);
create table public.user_card_interactions (id uuid default uuid_generate_v4() not null, user_id uuid not null, card_id uuid not null, node_id uuid, is_correct boolean, xp_earned integer default 0 not null, is_liked boolean default false not null, answered_at timestamp with time zone not null, synced_at timestamp with time zone default now() not null, feed_source text default 'for_you'::text not null, response_time_ms integer, selected_option text, client_event_id uuid, after_carousel boolean default false not null, analytics_order bigint, analytics_day date, analytics_daily jsonb, analytics_totals jsonb, analytics_topic jsonb, analytics_card_has_error boolean, study_date date, is_proficiency_counted boolean default false not null, invalidated_at timestamp with time zone, proficiency_kind text, proficiency_difficulty smallint);
create table public.user_daily_stats (user_id uuid not null, stat_date date not null, questions_answered integer default 0 not null, questions_correct integer default 0 not null, explore_answered integer default 0 not null, explore_correct integer default 0 not null, xp_earned integer default 0 not null, batches_completed integer default 0 not null, study_seconds integer default 0 not null, updated_at timestamp with time zone default now() not null, correct_time_sum_ms bigint default 0 not null, sandwich_total integer default 0 not null, sandwich_recovered integer default 0 not null);
create table public.user_error_notebook (user_id uuid not null, card_id uuid not null, mistakes integer not null, consecutive_correct smallint not null, last_error_at timestamp with time zone not null, resolved_at timestamp with time zone, resolution_id uuid, invalidated_at timestamp with time zone);
create table public.user_node_fsrs (user_id uuid not null, node_id uuid not null, discipline_id uuid not null, focus_state node_focus_state_enum default 'active'::node_focus_state_enum not null, stability double precision default 0 not null, difficulty double precision default 0 not null, elapsed_days integer default 0 not null, scheduled_days integer default 0 not null, reps integer default 0 not null, lapses integer default 0 not null, fsrs_state smallint default 0 not null, due_date timestamp with time zone default now() not null, last_review_at timestamp with time zone, last_error_at timestamp with time zone, needs_sandwich_reinforcement boolean default false not null, attempts_count integer default 0 not null, correct_count integer default 0 not null, last_sandwich_failed boolean default false not null);
create table public.user_saved_cards (user_id uuid not null, card_id uuid not null, saved_at timestamp with time zone default now() not null);
create table public.user_state (user_id uuid not null, key text not null, value jsonb, updated_at timestamp with time zone default now() not null);
alter table public.card_reports add primary key (id);
alter table public.feed_cards add primary key (id);
alter table public.papiragram_profiles add primary key (user_id);
alter table public.taxonomy_nodes add primary key (id);
alter table public.user_card_interactions add primary key (id);
alter table public.user_daily_stats add primary key (user_id, stat_date);
alter table public.user_error_notebook add primary key (user_id,card_id);
alter table public.user_saved_cards add primary key (user_id,card_id);
alter table public.user_node_fsrs add primary key (user_id,node_id);
alter table public.papiragram_topic_progress add primary key (user_id,node_id);
alter table public.card_reports enable row level security;
alter table public.papiragram_profiles enable row level security;
grant all on public.papiragram_profiles, public.card_reports to authenticated;
grant select on public.user_saved_cards to authenticated;
create policy profile_self on public.papiragram_profiles for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
CREATE OR REPLACE FUNCTION public.papiragram_proficiency_kind(p_type text, p_payload jsonb)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case
    when p_type = 'flashcard' or p_type = 'question' and p_payload->>'formato' = 'flashcard' then 'flashcard'
    when p_type = 'question' and p_payload->>'formato' in ('certo_errado', 'multipla_escolha') then 'objective'
  end;
$function$;
CREATE OR REPLACE FUNCTION public.papiragram_question_level(p_tier text, p_payload jsonb)
 RETURNS smallint
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case
    when lower(btrim(p_payload->>'cognitive_tier')) in ('letra_lei', 'facil', 'easy', 'memorizacao') then 1
    when lower(btrim(p_payload->>'cognitive_tier')) in ('cebraspe', 'lei_seca_modificada', 'media', 'fcc_outras', 'atencao') then 2
    when lower(btrim(p_payload->>'cognitive_tier')) in ('fgv', 'dificil', 'hard', 'caso_concreto') then 3
    when p_tier = 'fgv' or length(btrim(coalesce(p_payload->>'enunciado', p_payload->>'stem', p_payload->>'prompt', ''))) > 400 then 3
    when p_tier = 'letra_lei' or length(btrim(coalesce(p_payload->>'enunciado', p_payload->>'stem', p_payload->>'prompt', ''))) between 1 and 200 then 1
    else 2
  end::smallint;
$function$;
CREATE OR REPLACE FUNCTION public.resolve_safe_tz(p_tz text, p_fallback text DEFAULT 'America/Sao_Paulo'::text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
AS $function$
DECLARE
  v_candidate TEXT;
  v_probe TIMESTAMP;
BEGIN
  FOR v_candidate IN
    SELECT val FROM unnest(ARRAY[NULLIF(trim(COALESCE(p_tz, '')), ''), NULLIF(trim(COALESCE(p_fallback, '')), ''), 'America/Sao_Paulo']) AS val
    WHERE val IS NOT NULL
  LOOP
    IF v_candidate ~ '^[A-Za-z_]+(?:/[A-Za-z0-9_+-]+){0,2}$' THEN
      BEGIN
        v_probe := now() AT TIME ZONE v_candidate;
        RETURN v_candidate;
      EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
      END;
    END IF;
  END LOOP;
  RETURN 'America/Sao_Paulo';
END;
$function$;
CREATE OR REPLACE FUNCTION public.sync_papiragram_error_notebook()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  prior jsonb;
  delta record;
begin
  if new.analytics_card_has_error is null then return new; end if;
  select i.analytics_totals into prior from public.user_card_interactions i
  where i.user_id = new.user_id and i.analytics_order is not null and i.analytics_order < new.analytics_order
  order by i.analytics_order desc limit 1;

  if new.analytics_card_has_error and current_user not in ('anon', 'authenticated') then
    select * into delta from public.apply_papiragram_error_attempt(new);
  else
    select 0 as logged_delta, 0 as resolved_delta into delta;
  end if;

  update public.user_card_interactions i set analytics_totals = new.analytics_totals || jsonb_build_object(
    'logged', coalesce((prior->>'logged')::bigint, 0) + delta.logged_delta,
    'resolved', coalesce((prior->>'resolved')::bigint, 0) + delta.resolved_delta
  ) where i.id = new.id;
  return new;
end;
$function$;
CREATE OR REPLACE FUNCTION public.is_papiragram_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    SELECT COALESCE(
        (SELECT is_admin FROM papiragram_profiles WHERE user_id = auth.uid()),
        false
    );
$function$;
CREATE OR REPLACE FUNCTION public.submit_card_answer(p_card_id uuid, p_feed_source text DEFAULT 'for_you'::text, p_is_correct boolean DEFAULT NULL::boolean, p_response_time_ms integer DEFAULT NULL::integer, p_selected_option text DEFAULT NULL::text, p_tz text DEFAULT NULL::text, p_client_event_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select public.submit_card_answer(p_card_id, p_feed_source, p_is_correct, p_response_time_ms,
    p_selected_option, p_tz, p_client_event_id, false, null);
$function$;
CREATE OR REPLACE FUNCTION public.submit_card_answer(p_card_id uuid, p_feed_source text, p_is_correct boolean, p_response_time_ms integer, p_selected_option text, p_tz text, p_client_event_id uuid, p_after_carousel boolean)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select public.submit_card_answer(p_card_id, p_feed_source, p_is_correct, p_response_time_ms,
    p_selected_option, p_tz, p_client_event_id, p_after_carousel, null);
$function$;
CREATE OR REPLACE FUNCTION public.submit_card_answer(p_card_id uuid, p_feed_source text, p_is_correct boolean, p_response_time_ms integer, p_selected_option text, p_tz text, p_client_event_id uuid, p_after_carousel boolean, p_answered_at timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_profile RECORD;
  v_card RECORD;
  v_fsrs RECORD;
  v_source TEXT := COALESCE(p_feed_source, 'for_you');
  v_tz TEXT := 'America/Sao_Paulo';
  v_today DATE;
  v_answered_at timestamptz := now();
  v_correct boolean;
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
    double_xp_until,
    created_at
  INTO v_profile
  FROM public.papiragram_profiles
  WHERE user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Perfil não encontrado.');
  END IF;

  IF p_client_event_id IS NOT NULL THEN
    SELECT id, is_correct, is_proficiency_counted INTO v_interaction_id, v_correct, v_event.is_proficiency_counted
    FROM public.user_card_interactions
    WHERE user_id = v_user_id
      AND client_event_id = p_client_event_id
    LIMIT 1;

    IF v_interaction_id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'success', true,
        'idempotent_replay', true,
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

  SELECT id, card_type, discipline_id, primary_node_id, content_payload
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

  IF v_kind = 'objective' AND NOT COALESCE(v_profile.is_pro, false) THEN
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

        IF NOT COALESCE(v_profile.is_pro, false) THEN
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
    where user_id = v_user_id and card_id = p_card_id and invalidated_at is null and v_kind = 'objective', false);
  new.analytics_card_has_error := new.is_proficiency_counted;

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

  RETURN jsonb_build_object(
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
    'trial_completed', (NOT COALESCE(v_profile.is_pro, false) AND v_new_lifetime >= v_trial_limit)
  );
END;
$function$;
create function public.test_answer_day() returns trigger language plpgsql as $$
begin
  new.study_date := (new.answered_at at time zone (select timezone from public.papiragram_profiles where user_id=new.user_id))::date;
  new.is_proficiency_counted := coalesce(public.papiragram_proficiency_kind((select card_type::text from public.feed_cards where id=new.card_id),
    (select content_payload from public.feed_cards where id=new.card_id)) = 'objective', false);
  new.analytics_card_has_error := new.is_proficiency_counted;
  new.analytics_totals := '{}';
  return new;
end;$$;
create trigger test_answer_day before insert on public.user_card_interactions for each row execute function public.test_answer_day();
create trigger test_notebook after insert on public.user_card_interactions for each row execute function public.sync_papiragram_error_notebook();
CREATE OR REPLACE FUNCTION public.apply_papiragram_error_attempt(event user_card_interactions)
 RETURNS TABLE(logged_delta integer, resolved_delta integer)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  existing public.user_error_notebook%rowtype;
  hits smallint;
begin
  logged_delta := 0;
  resolved_delta := 0;
  select * into existing from public.user_error_notebook n
  where n.user_id = event.user_id and n.card_id = event.card_id for update;

  if existing.invalidated_at is not null then
    if event.is_correct is not false then return next; return; end if;
    update public.user_error_notebook set invalidated_at = null, mistakes = 1, consecutive_correct = 0,
      last_error_at = event.answered_at, resolved_at = null, resolution_id = null
    where user_id = event.user_id and card_id = event.card_id;
    logged_delta := 1;
    return next;
    return;
  end if;

  if event.is_correct is false then
    if existing.card_id is null then
      insert into public.user_error_notebook (user_id, card_id, mistakes, consecutive_correct, last_error_at)
      values (event.user_id, event.card_id, 1, 0, event.answered_at);
      logged_delta := 1;
    else
      update public.user_error_notebook n set mistakes = existing.mistakes + 1,
        consecutive_correct = 0, last_error_at = greatest(existing.last_error_at, event.answered_at),
        resolved_at = null, resolution_id = null
      where n.user_id = event.user_id and n.card_id = event.card_id;
      resolved_delta := -(existing.resolved_at is not null)::integer;
    end if;
  elsif event.is_correct is true and existing.card_id is not null and existing.resolved_at is null then
    hits := case when event.answered_at >= existing.last_error_at + interval '24 hours' then 2
      else existing.consecutive_correct + 1 end;
    update public.user_error_notebook n set consecutive_correct = hits,
      resolved_at = case when hits = 2 then event.answered_at end,
      resolution_id = case when hits = 2 then event.id end
    where n.user_id = event.user_id and n.card_id = event.card_id;
    resolved_delta := (hits = 2)::integer;
  end if;
  return next;
end;
$function$;
CREATE OR REPLACE FUNCTION public.sync_user_daily_stats()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_raw_tz TEXT;
  v_tz TEXT := 'America/Sao_Paulo';
  v_stat_date DATE;
  v_card_type card_type_enum;
  v_is_question BOOLEAN := false;
  v_is_explore BOOLEAN := (NEW.feed_source = 'explore');
  v_q_main INT := 0;
  v_c_main INT := 0;
  v_q_exp INT := 0;
  v_c_exp INT := 0;
BEGIN
  -- Busca e valida o fuso horário do usuário
  SELECT timezone INTO v_raw_tz
  FROM public.papiragram_profiles
  WHERE user_id = NEW.user_id;

  IF v_raw_tz IS NOT NULL AND EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = v_raw_tz) THEN
    v_tz := v_raw_tz;
  END IF;

  v_stat_date := (COALESCE(NEW.answered_at, now()) AT TIME ZONE v_tz)::DATE;

  -- Verifica se o card interagido é uma questão ativa
  SELECT card_type INTO v_card_type
  FROM public.feed_cards
  WHERE id = NEW.card_id;

  v_is_question := (v_card_type = 'question');

  IF v_is_question THEN
    IF v_is_explore THEN
      v_q_exp := 1;
      v_c_exp := CASE WHEN NEW.is_correct IS TRUE THEN 1 ELSE 0 END;
    ELSE
      v_q_main := 1;
      v_c_main := CASE WHEN NEW.is_correct IS TRUE THEN 1 ELSE 0 END;
    END IF;
  END IF;

  INSERT INTO public.user_daily_stats (
    user_id,
    stat_date,
    questions_answered,
    questions_correct,
    explore_answered,
    explore_correct,
    xp_earned,
    updated_at
  )
  VALUES (
    NEW.user_id,
    v_stat_date,
    v_q_main,
    v_c_main,
    v_q_exp,
    v_c_exp,
    COALESCE(NEW.xp_earned, 0),
    now()
  )
  ON CONFLICT (user_id, stat_date) DO UPDATE SET
    questions_answered = public.user_daily_stats.questions_answered + EXCLUDED.questions_answered,
    questions_correct  = public.user_daily_stats.questions_correct  + EXCLUDED.questions_correct,
    explore_answered   = public.user_daily_stats.explore_answered   + EXCLUDED.explore_answered,
    explore_correct    = public.user_daily_stats.explore_correct    + EXCLUDED.explore_correct,
    xp_earned          = public.user_daily_stats.xp_earned          + EXCLUDED.xp_earned,
    updated_at         = now();

  RETURN NEW;
END;
$function$;
create trigger test_daily after insert on public.user_card_interactions for each row execute function public.sync_user_daily_stats();