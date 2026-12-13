BEGIN;

-- 1. Chaves de política de catálogo em papiragram_private.access_policy
ALTER TABLE papiragram_private.access_policy
  ADD COLUMN IF NOT EXISTS objective_questions_only boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS factory_v2_catalog_only boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION papiragram_private.objective_questions_only()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT COALESCE((SELECT objective_questions_only FROM papiragram_private.access_policy WHERE singleton), true);
$$;

CREATE OR REPLACE FUNCTION papiragram_private.factory_v2_catalog_only()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT COALESCE((SELECT factory_v2_catalog_only FROM papiragram_private.access_policy WHERE singleton), false);
$$;

REVOKE EXECUTE ON FUNCTION papiragram_private.objective_questions_only(), papiragram_private.factory_v2_catalog_only()
  FROM PUBLIC, anon, authenticated, service_role;

-- 2. Predicado canônico de questão objetiva e helper unificado de política
CREATE OR REPLACE FUNCTION public.papiragram_is_objective_question(p_card_type text, p_payload jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT p_card_type = 'question'
    AND COALESCE(p_payload->>'formato', '') IN ('certo_errado', 'multipla_escolha');
$$;

CREATE OR REPLACE FUNCTION public.papiragram_card_matches_catalog_policy(
  p_card_type text,
  p_payload jsonb,
  p_dossier_id uuid,
  p_objective_only boolean,
  p_v2_only boolean
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT (NOT COALESCE(p_objective_only, true) OR public.papiragram_is_objective_question(p_card_type, p_payload))
    AND (NOT COALESCE(p_v2_only, false) OR p_dossier_id IS NOT NULL);
$$;

REVOKE EXECUTE ON FUNCTION public.papiragram_is_objective_question(text, jsonb),
  public.papiragram_card_matches_catalog_policy(text, jsonb, uuid, boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.papiragram_is_objective_question(text, jsonb),
  public.papiragram_card_matches_catalog_policy(text, jsonb, uuid, boolean, boolean) TO anon, authenticated, service_role;

-- 3. RPCs de leitura e escrita da política de catálogo
CREATE OR REPLACE FUNCTION public.get_papiragram_catalog_policy()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'objective_questions_only', COALESCE(objective_questions_only, true),
    'factory_v2_catalog_only', COALESCE(factory_v2_catalog_only, false)
  )
  FROM papiragram_private.access_policy
  WHERE singleton;
$$;

REVOKE EXECUTE ON FUNCTION public.get_papiragram_catalog_policy() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_papiragram_catalog_policy() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_papiragram_catalog_policy(
  p_objective_questions_only boolean DEFAULT NULL,
  p_factory_v2_catalog_only boolean DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row papiragram_private.access_policy;
BEGIN
  IF current_user <> 'service_role' AND NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso administrativo obrigatório.' USING ERRCODE = '42501';
  END IF;

  UPDATE papiragram_private.access_policy
  SET
    objective_questions_only = COALESCE(p_objective_questions_only, objective_questions_only),
    factory_v2_catalog_only = COALESCE(p_factory_v2_catalog_only, factory_v2_catalog_only)
  WHERE singleton
  RETURNING * INTO STRICT v_row;

  RETURN jsonb_build_object(
    'objective_questions_only', v_row.objective_questions_only,
    'factory_v2_catalog_only', v_row.factory_v2_catalog_only
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_papiragram_catalog_policy(boolean, boolean) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_papiragram_catalog_policy(boolean, boolean) TO authenticated, service_role;

-- Expor flags no bootstrap get_papiragram_access sem alterar access_policy
CREATE OR REPLACE FUNCTION public.get_papiragram_access()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_day date := papiragram_private.sao_paulo_day(statement_timestamp());
  v_policy papiragram_private.access_policy;
  v_pro boolean;
  v_setup papiragram_private.onboarding_completion;
BEGIN
  IF v_user IS NULL THEN RAISE insufficient_privilege; END IF;
  SELECT * INTO STRICT v_policy FROM papiragram_private.access_policy WHERE singleton;
  SELECT * INTO v_setup FROM papiragram_private.onboarding_completion WHERE user_id = v_user;
  v_pro := papiragram_private.is_pro(v_user);
  RETURN jsonb_build_object(
    'plan', CASE WHEN v_pro THEN 'pro' ELSE 'free' END,
    'freemium', v_policy.enforce_freemium,
    'objective_questions_only', v_policy.objective_questions_only,
    'factory_v2_catalog_only', v_policy.factory_v2_catalog_only,
    'usage_day', v_day,
    'quota_types', COALESCE(v_policy.quota_types, '{}'::text[]),
    'remaining', CASE WHEN NOT v_pro AND v_policy.enforce_freemium THEN 15 - (
      SELECT count(*) FROM papiragram_private.daily_card_usage WHERE user_id = v_user AND usage_day = v_day
    ) END,
    'counted_ids', CASE WHEN NOT v_pro AND v_policy.enforce_freemium THEN COALESCE((
      SELECT jsonb_agg(card_id) FROM papiragram_private.daily_card_usage WHERE user_id = v_user AND usage_day = v_day
    ), '[]'::jsonb) END,
    'saved_count', (SELECT count(*) FROM public.user_saved_cards WHERE user_id = v_user),
    'onboarding_required', v_setup.user_id IS NULL AND EXISTS (
      SELECT 1 FROM auth.users WHERE id = v_user AND created_at >= v_policy.onboarding_since
    ),
    'onboarding_completed', v_setup.user_id IS NOT NULL,
    'active_exam_template_id', (SELECT active_exam_template_id FROM public.papiragram_profiles WHERE user_id = v_user),
    'confirmed_cards', COALESCE(v_setup.confirmed_cards, 0),
    'boards', COALESCE(v_setup.boards, '{}'::text[])
  );
END;
$$;

-- 4. Baseline idempotente de onboarding_sequence_cards e get_onboarding_sequence
CREATE TABLE IF NOT EXISTS public.onboarding_sequence_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_template_id uuid REFERENCES public.exam_templates(id) ON DELETE CASCADE,
  step_order smallint NOT NULL,
  card_id uuid NOT NULL REFERENCES public.feed_cards(id) ON DELETE CASCADE,
  reinforcement_card_id uuid REFERENCES public.feed_cards(id) ON DELETE SET NULL,
  bonus_card_id uuid REFERENCES public.feed_cards(id) ON DELETE SET NULL,
  is_trap boolean NOT NULL DEFAULT false,
  trap_accuracy_label text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.onboarding_sequence_cards ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'onboarding_sequence_cards'
      AND policyname = 'Leitura publica da trilha de onboarding ativa'
  ) THEN
    CREATE POLICY "Leitura publica da trilha de onboarding ativa"
      ON public.onboarding_sequence_cards
      FOR SELECT
      TO authenticated
      USING (is_active = true);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_onboarding_sequence(p_exam_template_id uuid DEFAULT NULL::uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_lifetime_count integer := 0;
  v_trial_limit integer := 10;
  v_use_template_id uuid := NULL;
  v_steps jsonb := '[]'::jsonb;
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  SELECT
    COALESCE(lifetime_questions_count, 0),
    COALESCE(trial_questions_limit, 10)
  INTO v_lifetime_count, v_trial_limit
  FROM public.papiragram_profiles
  WHERE user_id = v_user_id;

  IF v_lifetime_count >= v_trial_limit THEN
    RETURN jsonb_build_object(
      'success', true,
      'is_onboarding_active', false,
      'lifetime_questions_count', v_lifetime_count,
      'trial_questions_limit', v_trial_limit,
      'steps', '[]'::jsonb
    );
  END IF;

  IF p_exam_template_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.onboarding_sequence_cards osc
    JOIN public.feed_cards fc ON fc.id = osc.card_id AND fc.status = 'aprovado'
    WHERE osc.exam_template_id = p_exam_template_id
      AND osc.is_active = true
      AND public.papiragram_card_matches_catalog_policy(
        fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
      )
  ) THEN
    v_use_template_id := p_exam_template_id;
  END IF;

  WITH answered_cards AS (
    SELECT DISTINCT card_id
    FROM public.user_card_interactions
    WHERE user_id = v_user_id
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'step_order', osc.step_order,
        'is_trap', osc.is_trap,
        'trap_accuracy_label', osc.trap_accuracy_label,
        'already_answered', (ac.card_id IS NOT NULL),
        'card', jsonb_build_object(
          'id', fc.id,
          'card_type', fc.card_type,
          'discipline_id', fc.discipline_id,
          'primary_node_id', fc.primary_node_id,
          'difficulty_tier', fc.difficulty_tier,
          'content_payload', fc.content_payload
        ),
        'reinforcement_card', CASE
          WHEN rc.id IS NOT NULL THEN jsonb_build_object(
            'id', rc.id,
            'card_type', rc.card_type,
            'discipline_id', rc.discipline_id,
            'primary_node_id', rc.primary_node_id,
            'content_payload', rc.content_payload
          )
          ELSE NULL
        END,
        'bonus_card', CASE
          WHEN bc.id IS NOT NULL THEN jsonb_build_object(
            'id', bc.id,
            'card_type', bc.card_type,
            'discipline_id', bc.discipline_id,
            'primary_node_id', bc.primary_node_id,
            'content_payload', bc.content_payload
          )
          ELSE NULL
        END
      )
      ORDER BY osc.step_order ASC
    ),
    '[]'::jsonb
  )
  INTO v_steps
  FROM public.onboarding_sequence_cards osc
  JOIN public.feed_cards fc
    ON fc.id = osc.card_id
   AND fc.status = 'aprovado'
   AND public.papiragram_card_matches_catalog_policy(
     fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
   )
  LEFT JOIN public.feed_cards rc
    ON rc.id = osc.reinforcement_card_id
   AND rc.status = 'aprovado'
   AND public.papiragram_card_matches_catalog_policy(
     rc.card_type::text, rc.content_payload, rc.dossier_id, v_obj_only, v_v2_only
   )
  LEFT JOIN public.feed_cards bc
    ON bc.id = osc.bonus_card_id
   AND bc.status = 'aprovado'
   AND public.papiragram_card_matches_catalog_policy(
     bc.card_type::text, bc.content_payload, bc.dossier_id, v_obj_only, v_v2_only
   )
  LEFT JOIN answered_cards ac
    ON ac.card_id = osc.card_id
  WHERE osc.is_active = true
    AND (
      (v_use_template_id IS NOT NULL AND osc.exam_template_id = v_use_template_id)
      OR (v_use_template_id IS NULL AND osc.exam_template_id IS NULL)
    );

  RETURN jsonb_build_object(
    'success', true,
    'is_onboarding_active', jsonb_array_length(v_steps) > 0,
    'lifetime_questions_count', v_lifetime_count,
    'trial_questions_limit', v_trial_limit,
    'steps', v_steps
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_onboarding_sequence(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_onboarding_sequence(uuid) TO authenticated, service_role;

-- 5. get_papiragram_first_card sem fallback para legado ou não-objetivas
CREATE OR REPLACE FUNCTION public.get_papiragram_first_card()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT to_jsonb(f)
  FROM public.papiragram_profiles p
  JOIN papiragram_private.onboarding_completion setup ON setup.user_id = p.user_id
  JOIN public.exam_template_nodes n ON n.template_id = p.active_exam_template_id
  JOIN public.feed_cards f
    ON f.primary_node_id = n.node_id
   AND f.status = 'aprovado'
   AND public.papiragram_card_matches_catalog_policy(
     f.card_type::text,
     f.content_payload,
     f.dossier_id,
     papiragram_private.objective_questions_only(),
     papiragram_private.factory_v2_catalog_only()
   )
  WHERE p.user_id = auth.uid() AND NOT setup.skipped
  ORDER BY COALESCE(upper(trim(f.content_payload->>'banca')) = ANY(setup.boards), false) DESC,
    n.priority_order, f.created_at DESC, f.id
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public.get_papiragram_first_card() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_papiragram_first_card() TO authenticated;

-- 6. Desafios publicados explícitos (sem liberar leitura pública genérica de arquivados)
CREATE TABLE IF NOT EXISTS public.published_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.feed_cards(id) ON DELETE CASCADE,
  ticket uuid,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_published_challenges_card_ticket
  ON public.published_challenges (card_id, COALESCE(ticket, '00000000-0000-0000-0000-000000000000'::uuid));

ALTER TABLE public.published_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.published_challenges FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.register_published_challenge(
  p_card_id uuid,
  p_ticket uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_id uuid;
BEGIN
  IF v_user_id IS NULL AND current_user <> 'service_role' THEN
    RAISE insufficient_privilege;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.feed_cards fc
    WHERE fc.id = p_card_id
      AND fc.status = 'aprovado'
      AND public.papiragram_is_objective_question(fc.card_type::text, fc.content_payload)
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Questão indisponível para desafio.');
  END IF;

  INSERT INTO public.published_challenges (card_id, ticket, created_by)
  VALUES (p_card_id, p_ticket, v_user_id)
  ON CONFLICT (card_id, COALESCE(ticket, '00000000-0000-0000-0000-000000000000'::uuid))
  DO UPDATE SET card_id = EXCLUDED.card_id
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('success', true, 'id', v_id, 'card_id', p_card_id, 'ticket', p_ticket);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.register_published_challenge(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.register_published_challenge(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_published_challenge_card(
  p_card_id uuid DEFAULT NULL,
  p_short_id text DEFAULT NULL,
  p_ticket uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_short text := lower(btrim(COALESCE(p_short_id, '')));
  v_row jsonb;
  v_count integer := 0;
BEGIN
  IF p_card_id IS NULL AND v_short !~ '^[0-9a-f]{8}$' THEN
    RETURN NULL;
  END IF;

  WITH matches AS (
    SELECT
      fc.id,
      fc.card_type,
      fc.status,
      fc.discipline_id,
      fc.primary_node_id,
      fc.difficulty_tier,
      fc.content_payload,
      fc.legal_refs,
      fc.concept_key,
      fc.created_at,
      dn.name AS discipline_name,
      dn.slug AS discipline_slug,
      tn.name AS topic_name,
      (fc.status = 'arquivado') AS challenge_archived
    FROM public.feed_cards fc
    LEFT JOIN public.taxonomy_nodes dn ON dn.id = fc.discipline_id AND dn.is_active
    LEFT JOIN public.taxonomy_nodes tn ON tn.id = fc.primary_node_id AND tn.is_active
    WHERE (
      (p_card_id IS NOT NULL AND fc.id = p_card_id)
      OR (
        p_card_id IS NULL
        AND fc.id >= (v_short || '-0000-0000-0000-000000000000')::uuid
        AND fc.id <= (v_short || '-ffff-ffff-ffff-ffffffffffff')::uuid
      )
    )
    AND (
      fc.status = 'aprovado'
      OR (
        fc.status = 'arquivado'
        AND EXISTS (
          SELECT 1
          FROM public.published_challenges pc
          WHERE pc.card_id = fc.id
            AND (p_ticket IS NULL OR pc.ticket IS NULL OR pc.ticket = p_ticket)
        )
      )
    )
    LIMIT 2
  )
  SELECT count(*), (array_agg(to_jsonb(m)))[1]
  INTO v_count, v_row
  FROM matches m;

  IF v_count <> 1 THEN
    RETURN NULL;
  END IF;

  RETURN v_row;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_published_challenge_card(uuid, text, uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_published_challenge_card(uuid, text, uuid) TO anon, authenticated, service_role;

-- 7. get_for_you_queue: política nos 4 baldes e elegibilidade de nós
CREATE OR REPLACE FUNCTION public.get_for_you_queue(
  p_limit integer DEFAULT 10,
  p_exclude_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_template_id uuid;
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 10), 1), 30);
  v_rev_cap integer;
  v_cards jsonb := '[]'::jsonb;
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  SELECT active_exam_template_id INTO v_template_id
  FROM public.papiragram_profiles
  WHERE user_id = v_user_id;

  IF v_template_id IS NULL THEN
    SELECT id INTO v_template_id
    FROM public.exam_templates
    WHERE is_active = true
    ORDER BY id ASC
    LIMIT 1;
  END IF;

  v_rev_cap := GREATEST(1, FLOOR(v_limit * 0.40)::integer);

  WITH node_counts AS (
    SELECT
      etn.node_id,
      etn.priority_order,
      COUNT(fc.id) FILTER (
        WHERE fc.status = 'aprovado'
          AND public.papiragram_card_matches_catalog_policy(
            fc.card_type::text, fc.content_payload, fc.dossier_id, true, v_v2_only
          )
      ) AS q_cnt,
      COUNT(fc.id) FILTER (
        WHERE fc.status = 'aprovado'
          AND fc.card_type = 'carousel'
          AND (NOT v_v2_only OR fc.dossier_id IS NOT NULL)
      ) AS c_cnt,
      COUNT(fc.id) FILTER (
        WHERE fc.status = 'aprovado'
          AND fc.card_type = 'short_post'
          AND (NOT v_v2_only OR fc.dossier_id IS NOT NULL)
      ) AS s_cnt
    FROM public.exam_template_nodes etn
    LEFT JOIN public.feed_cards fc ON fc.primary_node_id = etn.node_id
    WHERE etn.template_id = v_template_id
    GROUP BY etn.node_id, etn.priority_order
  ),
  p3_check AS (
    SELECT
      COUNT(*) FILTER (WHERE q_cnt >= 6 AND c_cnt >= 2 AND s_cnt >= 1) AS p3_ready_cnt,
      COUNT(*) FILTER (WHERE q_cnt >= 6) AS obj6_cnt,
      COUNT(*) FILTER (WHERE q_cnt >= 3) AS obj3_cnt
    FROM node_counts
  ),
  eligible_nodes AS (
    SELECT
      nc.node_id,
      nc.priority_order,
      CASE
        WHEN v_obj_only THEN (nc.q_cnt >= 6)
        ELSE (nc.q_cnt >= 6 AND nc.c_cnt >= 2 AND nc.s_cnt >= 1)
      END AS is_p3
    FROM node_counts nc, p3_check pc
    WHERE (
      v_obj_only AND (
        (pc.obj6_cnt >= 4 AND nc.q_cnt >= 6)
        OR (pc.obj6_cnt < 4 AND pc.obj3_cnt >= 1 AND nc.q_cnt >= 3)
        OR (pc.obj6_cnt < 4 AND pc.obj3_cnt = 0 AND nc.q_cnt >= 1)
      )
    ) OR (
      NOT v_obj_only AND (
        (pc.p3_ready_cnt >= 4 AND nc.q_cnt >= 6 AND nc.c_cnt >= 2 AND nc.s_cnt >= 1)
        OR (pc.p3_ready_cnt < 4 AND nc.q_cnt >= 3 AND (nc.c_cnt + nc.s_cnt) >= 1)
      )
    )
  ),
  last_seen AS (
    SELECT DISTINCT ON (uci.card_id)
      uci.card_id,
      uci.is_correct,
      uci.answered_at
    FROM public.user_card_interactions uci
    WHERE uci.user_id = v_user_id
    ORDER BY uci.card_id, uci.answered_at DESC
  ),
  due_revisions AS (
    SELECT fc.id, 1 AS tier_rank, f.due_date AS sort_ts, COALESCE(f.stability, 0) AS stab
    FROM public.user_node_fsrs f
    JOIN public.feed_cards fc ON fc.primary_node_id = f.node_id
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE f.user_id = v_user_id
      AND f.due_date IS NOT NULL
      AND f.due_date <= now()
      AND fc.status = 'aprovado'
      AND fc.card_type = 'question'
      AND public.papiragram_card_matches_catalog_policy(
        fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
      )
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
      AND (
        ls.card_id IS NULL
        OR (ls.is_correct IS TRUE AND ls.answered_at <= now() - interval '72 hours')
        OR (ls.is_correct IS FALSE AND ls.answered_at <= now() - interval '12 hours')
      )
    ORDER BY row_number() OVER (
      PARTITION BY fc.discipline_id
      ORDER BY f.due_date ASC,
      CASE
        WHEN COALESCE(f.stability, 0) < 2 THEN CASE fc.difficulty_tier::text WHEN 'letra_lei' THEN 1 WHEN 'lei_seca_modificada' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
        WHEN COALESCE(f.stability, 0) < 5 THEN CASE fc.difficulty_tier::text WHEN 'lei_seca_modificada' THEN 1 WHEN 'cebraspe' THEN 2 WHEN 'fgv' THEN 3 ELSE 4 END
        ELSE CASE fc.difficulty_tier::text WHEN 'fgv' THEN 1 WHEN 'fcc_outras' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
      END ASC, fc.id
    ), f.due_date ASC,
      CASE
        WHEN COALESCE(f.stability, 0) < 2 THEN CASE fc.difficulty_tier::text WHEN 'letra_lei' THEN 1 WHEN 'lei_seca_modificada' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
        WHEN COALESCE(f.stability, 0) < 5 THEN CASE fc.difficulty_tier::text WHEN 'lei_seca_modificada' THEN 1 WHEN 'cebraspe' THEN 2 WHEN 'fgv' THEN 3 ELSE 4 END
        ELSE CASE fc.difficulty_tier::text WHEN 'fgv' THEN 1 WHEN 'fcc_outras' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
      END ASC, fc.id
    LIMIT v_rev_cap
  ),
  focus_cards AS (
    SELECT fc.id, 2 AS tier_rank, uan.created_at AS sort_ts, COALESCE(f.stability, 0) AS stab
    FROM public.user_active_nodes uan
    JOIN eligible_nodes en ON en.node_id = uan.node_id
    JOIN public.feed_cards fc ON fc.primary_node_id = uan.node_id
    LEFT JOIN public.user_node_fsrs f ON f.user_id = v_user_id AND f.node_id = uan.node_id
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE uan.user_id = v_user_id
      AND uan.template_id = v_template_id
      AND fc.status = 'aprovado'
      AND public.papiragram_card_matches_catalog_policy(
        fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
      )
      AND fc.id NOT IN (SELECT id FROM due_revisions)
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
      AND (
        ls.card_id IS NULL
        OR (fc.card_type = 'question' AND ls.is_correct IS TRUE AND ls.answered_at <= now() - interval '72 hours')
        OR (fc.card_type = 'question' AND ls.is_correct IS FALSE AND ls.answered_at <= now() - interval '12 hours')
        OR (fc.card_type <> 'question' AND ls.answered_at <= now() - interval '14 days')
      )
    ORDER BY row_number() OVER (
      PARTITION BY fc.discipline_id
      ORDER BY CASE
        WHEN COALESCE(f.stability, 0) < 2 THEN CASE fc.difficulty_tier::text WHEN 'letra_lei' THEN 1 WHEN 'lei_seca_modificada' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
        WHEN COALESCE(f.stability, 0) < 5 THEN CASE fc.difficulty_tier::text WHEN 'lei_seca_modificada' THEN 1 WHEN 'cebraspe' THEN 2 WHEN 'fgv' THEN 3 ELSE 4 END
        ELSE CASE fc.difficulty_tier::text WHEN 'fgv' THEN 1 WHEN 'fcc_outras' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
      END ASC,
      fc.created_at DESC, fc.id
    ), CASE
        WHEN COALESCE(f.stability, 0) < 2 THEN CASE fc.difficulty_tier::text WHEN 'letra_lei' THEN 1 WHEN 'lei_seca_modificada' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
        WHEN COALESCE(f.stability, 0) < 5 THEN CASE fc.difficulty_tier::text WHEN 'lei_seca_modificada' THEN 1 WHEN 'cebraspe' THEN 2 WHEN 'fgv' THEN 3 ELSE 4 END
        ELSE CASE fc.difficulty_tier::text WHEN 'fgv' THEN 1 WHEN 'fcc_outras' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
      END ASC,
      fc.created_at DESC, fc.id
    LIMIT v_limit
  ),
  escape_cards AS (
    SELECT fc.id, 3 AS tier_rank, fc.created_at AS sort_ts, 0::numeric AS stab
    FROM eligible_nodes en
    JOIN public.feed_cards fc ON fc.primary_node_id = en.node_id
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE en.node_id NOT IN (
      SELECT node_id FROM public.user_active_nodes
      WHERE user_id = v_user_id AND template_id = v_template_id
    )
      AND fc.status = 'aprovado'
      AND (v_obj_only OR fc.card_type = 'question')
      AND public.papiragram_card_matches_catalog_policy(
        fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
      )
      AND fc.id NOT IN (SELECT id FROM due_revisions UNION ALL SELECT id FROM focus_cards)
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
      AND (
        ls.card_id IS NULL
        OR (ls.is_correct IS TRUE AND ls.answered_at <= now() - interval '72 hours')
        OR (ls.is_correct IS FALSE AND ls.answered_at <= now() - interval '12 hours')
      )
    ORDER BY row_number() OVER (
      PARTITION BY fc.discipline_id
      ORDER BY en.priority_order ASC, fc.created_at DESC, fc.id
    ), en.priority_order ASC, fc.created_at DESC, fc.id
    LIMIT v_limit
  ),
  reinforce_cards AS (
    SELECT fc.id, 4 AS tier_rank, COALESCE(ls.answered_at, fc.created_at) AS sort_ts, 0::numeric AS stab
    FROM public.feed_cards fc
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE fc.status = 'aprovado'
      AND (v_obj_only OR fc.card_type = 'question')
      AND public.papiragram_card_matches_catalog_policy(
        fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
      )
      AND fc.id NOT IN (
        SELECT id FROM due_revisions
        UNION ALL SELECT id FROM focus_cards
        UNION ALL SELECT id FROM escape_cards
      )
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
    ORDER BY row_number() OVER (
      PARTITION BY fc.discipline_id
      ORDER BY CASE WHEN ls.is_correct IS FALSE THEN 0 ELSE 1 END ASC,
      COALESCE(ls.answered_at, '1970-01-01'::timestamptz) ASC, fc.id
    ), CASE WHEN ls.is_correct IS FALSE THEN 0 ELSE 1 END ASC,
      COALESCE(ls.answered_at, '1970-01-01'::timestamptz) ASC, fc.id
    LIMIT v_limit
  ),
  candidates AS (
    SELECT id, tier_rank, sort_ts FROM due_revisions
    UNION ALL SELECT id, tier_rank, sort_ts FROM focus_cards
    UNION ALL SELECT id, tier_rank, sort_ts FROM escape_cards
    UNION ALL SELECT id, tier_rank, sort_ts FROM reinforce_cards
  ),
  combined AS (
    SELECT c.*, row_number() OVER (
      PARTITION BY fc.discipline_id ORDER BY c.tier_rank, c.sort_ts, c.id
    ) AS discipline_slot
    FROM candidates c
    JOIN public.feed_cards fc ON fc.id = c.id
    ORDER BY discipline_slot, c.tier_rank, c.sort_ts, c.id
    LIMIT v_limit
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', fc.id,
      'card_type', fc.card_type,
      'status', fc.status,
      'discipline_id', fc.discipline_id,
      'primary_node_id', fc.primary_node_id,
      'difficulty_tier', fc.difficulty_tier,
      'concept_key', fc.concept_key,
      'legal_refs', fc.legal_refs,
      'content_payload', fc.content_payload
    )
    ORDER BY c.discipline_slot, c.tier_rank, c.sort_ts, c.id
  ), '[]'::jsonb)
  INTO v_cards
  FROM combined c
  JOIN public.feed_cards fc ON fc.id = c.id;

  RETURN jsonb_build_object(
    'success', true,
    'template_id', v_template_id,
    'cards', v_cards
  );
END;
$$;

-- 8. get_sandwich_pair: desliga reforço não-objetivo quando objective_questions_only = true
CREATE OR REPLACE FUNCTION public.get_sandwich_pair(
  p_card_id uuid,
  p_exclude_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_origin record;
  v_reinforcement jsonb := NULL;
  v_validation jsonb := NULL;
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  SELECT id, discipline_id, primary_node_id, concept_key
  INTO v_origin
  FROM public.feed_cards
  WHERE id = p_card_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Card de origem não encontrado.');
  END IF;

  IF NOT v_obj_only THEN
    SELECT jsonb_build_object(
      'id', fc.id,
      'card_type', fc.card_type,
      'status', fc.status,
      'discipline_id', fc.discipline_id,
      'primary_node_id', fc.primary_node_id,
      'difficulty_tier', fc.difficulty_tier,
      'concept_key', fc.concept_key,
      'legal_refs', fc.legal_refs,
      'content_payload', fc.content_payload
    )
    INTO v_reinforcement
    FROM public.feed_cards fc
    WHERE fc.status = 'aprovado'
      AND fc.id <> p_card_id
      AND fc.card_type IN ('carousel', 'short_post', 'poll')
      AND (NOT v_v2_only OR fc.dossier_id IS NOT NULL)
      AND (
        (v_origin.concept_key IS NOT NULL AND fc.concept_key = v_origin.concept_key)
        OR fc.primary_node_id = v_origin.primary_node_id
      )
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
    ORDER BY
      CASE WHEN v_origin.concept_key IS NOT NULL AND fc.concept_key = v_origin.concept_key THEN 0 ELSE 1 END ASC,
      CASE fc.card_type WHEN 'carousel' THEN 0 WHEN 'short_post' THEN 1 ELSE 2 END ASC,
      fc.created_at DESC
    LIMIT 1;
  END IF;

  SELECT jsonb_build_object(
    'id', fc.id,
    'card_type', fc.card_type,
    'status', fc.status,
    'discipline_id', fc.discipline_id,
    'primary_node_id', fc.primary_node_id,
    'difficulty_tier', fc.difficulty_tier,
    'concept_key', fc.concept_key,
    'legal_refs', fc.legal_refs,
    'content_payload', fc.content_payload
  )
  INTO v_validation
  FROM public.feed_cards fc
  LEFT JOIN LATERAL (
    SELECT max(uci.answered_at) AS last_answered_at
    FROM public.user_card_interactions uci
    WHERE uci.user_id = v_user_id AND uci.card_id = fc.id
  ) ls ON true
  WHERE fc.status = 'aprovado'
    AND fc.id <> p_card_id
    AND public.papiragram_card_matches_catalog_policy(
      fc.card_type::text, fc.content_payload, fc.dossier_id, true, v_v2_only
    )
    AND (
      (v_origin.concept_key IS NOT NULL AND fc.concept_key = v_origin.concept_key)
      OR fc.primary_node_id = v_origin.primary_node_id
    )
    AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
  ORDER BY
    CASE WHEN v_origin.concept_key IS NOT NULL AND fc.concept_key = v_origin.concept_key THEN 0 ELSE 1 END ASC,
    COALESCE(ls.last_answered_at, '1970-01-01'::timestamptz) ASC,
    fc.created_at DESC
  LIMIT 1;

  RETURN jsonb_build_object(
    'success', true,
    'reinforcement', v_reinforcement,
    'validation', v_validation
  );
END;
$$;

-- 9. get_explore_feed: preserva freemium, separa descoberta vs salvos/erros, aplica N1 em light_review
CREATE OR REPLACE FUNCTION public.get_explore_feed(
  p_mode text DEFAULT 'browse'::text,
  p_discipline_id uuid DEFAULT NULL::uuid,
  p_node_id uuid DEFAULT NULL::uuid,
  p_difficulty_tier text DEFAULT NULL::text,
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_is_pro boolean := false;
  v_has_active_nodes boolean := false;
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50);
  v_offset integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_mode text := COALESCE(p_mode, 'browse');
  v_items jsonb;
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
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
      'trigger', CASE v_mode WHEN 'saved' THEN 'caderno_cirurgico'
        WHEN 'errors' THEN 'virada_de_chave' ELSE 'filter' END
    );
  END IF;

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
      AND (p_discipline_id IS NULL OR fc.discipline_id = p_discipline_id)
      AND (
        p_node_id IS NULL
        OR fc.primary_node_id = p_node_id
        OR fc.secondary_node_ids @> ARRAY[p_node_id]
      )
      AND (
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

-- 10. get_focus_catalog_counts e search_focus_cards
CREATE OR REPLACE FUNCTION public.get_focus_catalog_counts()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_counts jsonb;
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;
  IF papiragram_private.freemium_enabled() AND NOT papiragram_private.is_pro(v_user_id) THEN
    RETURN jsonb_build_object('success', false, 'code', 'PRO_REQUIRED', 'trigger', 'filter');
  END IF;

  WITH eligible_cards AS (
    SELECT id, primary_node_id, secondary_node_ids, card_type, content_payload
    FROM public.feed_cards
    WHERE status = 'aprovado'
      AND public.papiragram_card_matches_catalog_policy(
        card_type::text, content_payload, dossier_id, v_obj_only, v_v2_only
      )
  ),
  node_cards AS (
    SELECT primary_node_id AS node_id, id AS card_id, card_type, content_payload
    FROM eligible_cards
    WHERE primary_node_id IS NOT NULL
    UNION
    SELECT sec.node_id, ec.id AS card_id, ec.card_type, ec.content_payload
    FROM eligible_cards ec
    CROSS JOIN LATERAL unnest(ec.secondary_node_ids) AS sec(node_id)
  ),
  agg AS (
    SELECT
      node_id,
      COUNT(DISTINCT card_id)::integer AS card_count,
      COUNT(DISTINCT card_id) FILTER (
        WHERE public.papiragram_is_objective_question(card_type::text, content_payload)
      )::integer AS question_count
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
$$;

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
$$;

-- 11. get_error_notebook: exclui flashcards legados quando objective_questions_only = true e exclui arquivados da fila e contagem
CREATE OR REPLACE FUNCTION public.get_error_notebook(
  p_discipline_id uuid DEFAULT NULL::uuid,
  p_priority text DEFAULT NULL::text,
  p_node_id uuid DEFAULT NULL::uuid,
  p_resolved boolean DEFAULT false,
  p_limit integer DEFAULT 20,
  p_before_at timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_before_id uuid DEFAULT NULL::uuid,
  p_include_cards boolean DEFAULT false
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
  WHERE p.user_id = (SELECT auth.uid()) AND papiragram_private.is_pro(p.user_id)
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
  WHEN NOT EXISTS (SELECT 1 FROM account) THEN jsonb_build_object('success', false, 'code', 'PRO_REQUIRED')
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

-- 12. start_papiragram_mock_exam aplica política de catálogo
CREATE OR REPLACE FUNCTION public.start_papiragram_mock_exam(
  p_mode text,
  p_quantity integer,
  p_criterion text,
  p_discipline_ids uuid[] DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  template uuid;
  exam_id uuid := gen_random_uuid();
  analytics jsonb;
  bank jsonb;
  public_bank jsonb;
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
BEGIN
  IF uid IS NULL THEN RETURN jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED'); END IF;
  IF p_mode IS NULL OR p_mode NOT IN ('edital', 'blind_spots', 'disciplines') OR
    p_criterion IS NULL OR p_criterion NOT IN ('standard', 'cebraspe') OR
    p_quantity IS NULL OR p_quantity NOT IN (10, 20, 30) OR
    (p_mode = 'disciplines' AND COALESCE(cardinality(p_discipline_ids), 0) = 0) THEN
    RETURN jsonb_build_object('success', false, 'code', 'INVALID_CONFIG');
  END IF;

  SELECT p.active_exam_template_id INTO template
  FROM public.papiragram_profiles p
  JOIN public.exam_templates e ON e.id = p.active_exam_template_id AND e.is_active
  WHERE p.user_id = uid;
  IF template IS NULL THEN RETURN jsonb_build_object('success', false, 'code', 'NO_EXAM_TEMPLATE'); END IF;

  IF p_mode = 'blind_spots' THEN
    analytics := public.get_user_analytics_snapshot(template, 1);
  END IF;

  WITH risk AS (
    SELECT (topic->>'node_id')::uuid AS node_id
    FROM jsonb_array_elements(analytics->'disciplines') d
    CROSS JOIN LATERAL jsonb_array_elements(d->'topics') topic
    WHERE topic->>'is_at_risk' = 'true'
  ), blind AS (
    SELECT (topic->>'node_id')::uuid AS node_id, ordinal
    FROM jsonb_array_elements(analytics->'blind_spots') WITH ORDINALITY AS b(topic, ordinal)
  ), eligible AS (
    SELECT n.node_id, n.editorial_tier, n.priority_order,
      CASE n.editorial_tier WHEN 'P1' THEN 3 WHEN 'P2' THEN 2 ELSE 1 END AS tier_weight,
      CASE WHEN b.node_id IS NOT NULL THEN 0 WHEN r.node_id IS NOT NULL THEN 1 ELSE 2 END AS urgency,
      COALESCE(b.ordinal, 100) AS blind_order,
      t.name AS topic_name, f.*, row_number() OVER (PARTITION BY n.node_id ORDER BY f.shuffle) AS topic_position
    FROM public.exam_template_nodes n
    JOIN public.taxonomy_nodes t ON t.id = n.node_id AND t.is_active
    LEFT JOIN risk r ON r.node_id = n.node_id
    LEFT JOIN blind b ON b.node_id = n.node_id
    CROSS JOIN LATERAL (
      SELECT f.id, f.discipline_id, f.concept_key, f.content_payload, md5(exam_id::text || f.id::text) AS shuffle
      FROM public.feed_cards f
      WHERE f.primary_node_id = n.node_id
        AND f.status = 'aprovado'
        AND f.card_type = 'question'
        AND public.papiragram_card_matches_catalog_policy(
          f.card_type::text, f.content_payload, f.dossier_id, v_obj_only, v_v2_only
        )
        AND (p_mode <> 'disciplines' OR f.discipline_id = ANY(p_discipline_ids))
        AND f.content_payload->>'enunciado' <> ''
        AND f.content_payload->>'gabarito' <> ''
        AND jsonb_typeof(f.content_payload->'alternativas') = 'array'
        AND EXISTS (
          SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(f.content_payload->'alternativas') = 'array'
            THEN f.content_payload->'alternativas' ELSE '[]'::jsonb END) opt
          WHERE opt->>'id' = f.content_payload->>'gabarito'
        )
      ORDER BY shuffle
      LIMIT p_quantity
    ) f
    WHERE n.template_id = template
  ), distributed AS (
    SELECT e.*, row_number() OVER (PARTITION BY discipline_id ORDER BY topic_position, priority_order, shuffle) AS discipline_position
    FROM eligible e
  ), selected AS (
    SELECT d.*, row_number() OVER (ORDER BY
      CASE WHEN p_mode = 'blind_spots' THEN urgency ELSE 0 END,
      CASE WHEN p_mode = 'disciplines' THEN discipline_position::numeric ELSE topic_position::numeric / tier_weight END,
      CASE WHEN p_mode = 'blind_spots' THEN blind_order ELSE 0 END,
      CASE WHEN p_mode = 'disciplines' THEN 0 ELSE -tier_weight END,
      shuffle
    ) AS position
    FROM distributed d
    ORDER BY position LIMIT p_quantity
  )
  SELECT jsonb_agg(jsonb_build_object(
    'card_id', s.id, 'node_id', s.node_id, 'discipline_id', s.discipline_id,
    'discipline', COALESCE(d.name, 'Disciplina'), 'topic', s.topic_name, 'concept_key', s.concept_key,
    'enunciado', s.content_payload->>'enunciado', 'banca', s.content_payload->>'banca',
    'alternativas', (SELECT jsonb_agg(jsonb_build_object('id', opt->>'id', 'texto', opt->>'texto') ORDER BY ord)
      FROM jsonb_array_elements(s.content_payload->'alternativas') WITH ORDINALITY a(opt, ord)),
    'gabarito', s.content_payload->>'gabarito',
    'comentario', s.content_payload->>'comentario', 'ponto_chave', s.content_payload->>'ponto_chave'
  ) ORDER BY s.position)
  INTO bank FROM selected s LEFT JOIN public.taxonomy_nodes d ON d.id = s.discipline_id;

  IF bank IS NULL THEN RETURN jsonb_build_object('success', false, 'code', 'NO_QUESTIONS'); END IF;
  INSERT INTO public.papiragram_mock_exams (id, user_id, template_id, mode, criterion, questions)
    VALUES (exam_id, uid, template, p_mode, p_criterion, bank);

  SELECT jsonb_agg(q - ARRAY['gabarito', 'comentario', 'ponto_chave'] ORDER BY ord)
    INTO public_bank FROM jsonb_array_elements(bank) WITH ORDINALITY data(q, ord);
  RETURN jsonb_build_object('success', true, 'id', exam_id, 'mode', p_mode, 'criterion', p_criterion, 'questions', public_bank);
END;
$$;

-- 13. Superfície de descoberta (Stories) filtrada pela política sem alterar papiragram_student_topics
CREATE OR REPLACE FUNCTION public.get_papiragram_story_disciplines()
RETURNS TABLE(id uuid, name text, slug text, avatar_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH policy AS (
    SELECT
      papiragram_private.objective_questions_only() AS obj_only,
      papiragram_private.factory_v2_catalog_only() AS v2_only
  ),
  active_leaves AS (
    SELECT n.id AS leaf_id, n.parent_id
    FROM public.taxonomy_nodes n
    WHERE n.is_active
      AND n.level > 1
      AND NOT EXISTS (
        SELECT 1 FROM public.taxonomy_nodes c WHERE c.parent_id = n.id AND c.is_active
      )
  ),
  eligible_disciplines AS (
    SELECT DISTINCT f.discipline_id
    FROM public.feed_cards f
    CROSS JOIN policy pol
    JOIN active_leaves al ON al.leaf_id = f.primary_node_id
    WHERE f.status = 'aprovado'
      AND f.discipline_id IS NOT NULL
      AND public.papiragram_card_matches_catalog_policy(
        f.card_type::text, f.content_payload, f.dossier_id, pol.obj_only, pol.v2_only
      )
  )
  SELECT d.id, d.name, d.slug, d.avatar_url
  FROM public.taxonomy_nodes d
  JOIN eligible_disciplines ed ON ed.discipline_id = d.id
  WHERE d.is_active AND d.level = 1
  ORDER BY d.sort_order ASC NULLS LAST, d.name ASC, d.id ASC;
$$;

REVOKE EXECUTE ON FUNCTION public.get_papiragram_story_disciplines() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_papiragram_story_disciplines() TO anon, authenticated;

-- 14. RPCs server-side dedicadas para seleção controlada (eliminando vazamento via cliente)
CREATE OR REPLACE FUNCTION public.get_catalog_supplement_cards(
  p_node_id uuid DEFAULT NULL,
  p_discipline_id uuid DEFAULT NULL,
  p_exclude_ids uuid[] DEFAULT '{}'::uuid[],
  p_limit integer DEFAULT 20
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 100);
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
  v_items jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', fc.id,
        'card_type', fc.card_type,
        'status', fc.status,
        'discipline_id', fc.discipline_id,
        'primary_node_id', fc.primary_node_id,
        'secondary_node_ids', COALESCE(fc.secondary_node_ids, '{}'::uuid[]),
        'difficulty_tier', fc.difficulty_tier,
        'content_payload', fc.content_payload,
        'created_at', fc.created_at,
        'concept_key', fc.concept_key,
        'legal_refs', COALESCE(fc.legal_refs, '{}'::text[])
      )
      ORDER BY fc.created_at DESC, fc.id DESC
    ),
    '[]'::jsonb
  )
  INTO v_items
  FROM (
    SELECT fc.*
    FROM public.feed_cards fc
    WHERE fc.status = 'aprovado'
      AND (p_node_id IS NULL OR fc.primary_node_id = p_node_id)
      AND (p_discipline_id IS NULL OR fc.discipline_id = p_discipline_id)
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
      AND public.papiragram_card_matches_catalog_policy(
        fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
      )
    ORDER BY fc.created_at DESC, fc.id DESC
    LIMIT v_limit
  ) fc;

  RETURN jsonb_build_object('success', true, 'items', v_items);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_study_next_question(
  p_node_id uuid,
  p_exclude_ids uuid[] DEFAULT '{}'::uuid[],
  p_reshuffle boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
  v_card jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  SELECT jsonb_build_object(
    'id', fc.id,
    'card_type', fc.card_type,
    'status', fc.status,
    'discipline_id', fc.discipline_id,
    'primary_node_id', fc.primary_node_id,
    'secondary_node_ids', COALESCE(fc.secondary_node_ids, '{}'::uuid[]),
    'difficulty_tier', fc.difficulty_tier,
    'content_payload', fc.content_payload,
    'created_at', fc.created_at,
    'concept_key', fc.concept_key,
    'legal_refs', COALESCE(fc.legal_refs, '{}'::text[])
  )
  INTO v_card
  FROM public.feed_cards fc
  WHERE fc.status = 'aprovado'
    AND fc.primary_node_id = p_node_id
    AND fc.card_type = 'question'
    AND public.papiragram_card_matches_catalog_policy(
      fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
    )
    AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
  ORDER BY
    CASE WHEN p_reshuffle THEN random() ELSE 0 END,
    fc.created_at DESC,
    fc.id DESC
  LIMIT 1;

  RETURN jsonb_build_object('success', true, 'card', v_card);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_guest_mini_series_questions(
  p_discipline_id uuid DEFAULT NULL,
  p_node_id uuid DEFAULT NULL,
  p_exclude_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 3
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 3), 1), 10);
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
  v_items jsonb;
BEGIN
  WITH candidates AS (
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
      dn.name AS _discipline_name,
      dn.slug AS _discipline_slug,
      tn.name AS _topic_name,
      CASE
        WHEN p_node_id IS NOT NULL AND fc.primary_node_id = p_node_id THEN 0
        WHEN p_discipline_id IS NOT NULL AND fc.discipline_id = p_discipline_id THEN 1
        ELSE 2
      END AS scope_rank,
      CASE
        WHEN fc.content_payload->>'cognitive_tier' = 'memorizacao'
          OR fc.difficulty_tier::text = 'letra_lei' THEN 0
        ELSE 1
      END AS fast_rank
    FROM public.feed_cards fc
    LEFT JOIN public.taxonomy_nodes dn ON dn.id = fc.discipline_id AND dn.is_active
    LEFT JOIN public.taxonomy_nodes tn ON tn.id = fc.primary_node_id AND tn.is_active
    WHERE fc.status = 'aprovado'
      AND fc.card_type = 'question'
      AND public.papiragram_card_matches_catalog_policy(
        fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
      )
      AND (p_exclude_id IS NULL OR fc.id <> p_exclude_id)
      AND (
        (p_node_id IS NOT NULL AND fc.primary_node_id = p_node_id)
        OR (p_discipline_id IS NOT NULL AND fc.discipline_id = p_discipline_id)
        OR (p_node_id IS NULL AND p_discipline_id IS NULL)
      )
    ORDER BY scope_rank ASC, fast_rank ASC, fc.created_at DESC, fc.id DESC
    LIMIT v_limit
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
        'legal_refs', COALESCE(legal_refs, '{}'::text[]),
        '_disciplineName', _discipline_name,
        '_disciplineSlug', _discipline_slug,
        '_topicName', _topic_name
      )
      ORDER BY scope_rank ASC, fast_rank ASC, created_at DESC, id DESC
    ),
    '[]'::jsonb
  )
  INTO v_items
  FROM candidates;

  RETURN jsonb_build_object('success', true, 'items', v_items);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_next_challenge_question(
  p_discipline_id uuid DEFAULT NULL,
  p_node_id uuid DEFAULT NULL,
  p_exclude_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_obj_only boolean := papiragram_private.objective_questions_only();
  v_v2_only boolean := papiragram_private.factory_v2_catalog_only();
  v_card jsonb;
BEGIN
  SELECT jsonb_build_object(
    'id', fc.id,
    'card_type', fc.card_type,
    'status', fc.status,
    'discipline_id', fc.discipline_id,
    'primary_node_id', fc.primary_node_id,
    'secondary_node_ids', COALESCE(fc.secondary_node_ids, '{}'::uuid[]),
    'difficulty_tier', fc.difficulty_tier,
    'content_payload', fc.content_payload,
    'created_at', fc.created_at,
    'concept_key', fc.concept_key,
    'legal_refs', COALESCE(fc.legal_refs, '{}'::text[])
  )
  INTO v_card
  FROM public.feed_cards fc
  WHERE fc.status = 'aprovado'
    AND fc.card_type = 'question'
    AND public.papiragram_card_matches_catalog_policy(
      fc.card_type::text, fc.content_payload, fc.dossier_id, v_obj_only, v_v2_only
    )
    AND (p_exclude_id IS NULL OR fc.id <> p_exclude_id)
    AND (
      (p_node_id IS NOT NULL AND fc.primary_node_id = p_node_id)
      OR (p_discipline_id IS NOT NULL AND fc.discipline_id = p_discipline_id)
      OR (p_node_id IS NULL AND p_discipline_id IS NULL)
    )
  ORDER BY
    CASE WHEN p_node_id IS NOT NULL AND fc.primary_node_id = p_node_id THEN 0 ELSE 1 END ASC,
    random()
  LIMIT 1;

  RETURN jsonb_build_object('success', true, 'card', v_card);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_catalog_supplement_cards(uuid, uuid, uuid[], integer),
  public.get_study_next_question(uuid, uuid[], boolean) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_catalog_supplement_cards(uuid, uuid, uuid[], integer),
  public.get_study_next_question(uuid, uuid[], boolean) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_guest_mini_series_questions(uuid, uuid, uuid, integer),
  public.get_next_challenge_question(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_guest_mini_series_questions(uuid, uuid, uuid, integer),
  public.get_next_challenge_question(uuid, uuid, uuid) TO anon, authenticated, service_role;

-- 15. Regra de meta zero em factory_legacy_archive_preview e archive_legacy_node_cards
CREATE OR REPLACE FUNCTION public.factory_legacy_archive_preview(p_node_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  production jsonb;
  v_targets jsonb;
  v_coverage_hash text;
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;

  production := public.get_mrp_production_order(p_node_id);
  IF NOT COALESCE((production->>'can_archive')::boolean, false) THEN
    RAISE EXCEPTION 'Confira a cobertura de novos aprovados e o legado ativo do assunto.' USING ERRCODE = '22023';
  END IF;

  v_targets := COALESCE(production->'targets', '{}'::jsonb);
  v_coverage_hash := md5(jsonb_build_object(
    'targets', v_targets,
    'replacement', COALESCE(production->'replacement', '{}'::jsonb)
  )::text);

  RETURN (
    WITH active_keys AS (
      SELECT key
      FROM jsonb_each_text(v_targets)
      WHERE COALESCE(value::integer, 0) > 0
    ),
    legacy AS MATERIALIZED (
      SELECT
        fc.id,
        CASE
          WHEN fc.card_type = 'question' AND COALESCE(fc.content_payload->>'formato', '') = 'flashcard' THEN 'flashcard'
          ELSE fc.card_type::text
        END AS format,
        CASE
          WHEN fc.card_type = 'question' AND COALESCE(fc.content_payload->>'formato', '') = 'flashcard' THEN 'flashcards'
          WHEN fc.card_type = 'question' THEN 'questions'
          WHEN fc.card_type = 'carousel' THEN 'carousels'
          WHEN fc.card_type = 'flashcard' THEN 'flashcards'
          WHEN fc.card_type = 'short_post' THEN 'pills'
          WHEN fc.card_type = 'poll' THEN 'polls'
          ELSE NULL
        END AS mrp_key
      FROM public.feed_cards fc
      WHERE fc.primary_node_id = p_node_id
        AND fc.status = 'aprovado'
        AND fc.dossier_id IS NULL
    ),
    scoped AS (
      SELECT l.id, l.format
      FROM legacy l
      JOIN active_keys ak ON ak.key = l.mrp_key
    ),
    breakdown AS (
      SELECT format, count(*) AS quantity FROM scoped GROUP BY format
    ),
    agg AS (
      SELECT
        count(*) AS total,
        COALESCE(jsonb_agg(id ORDER BY id), '[]'::jsonb) AS ids,
        md5(COALESCE(jsonb_agg(jsonb_build_array(id, format) ORDER BY id), '[]'::jsonb)::text) AS ids_hash
      FROM scoped
    )
    SELECT jsonb_build_object(
      'total', agg.total,
      'ids', agg.ids,
      'formats', COALESCE((SELECT jsonb_object_agg(format, quantity) FROM breakdown), '{}'::jsonb),
      'ids_hash', agg.ids_hash,
      'coverage_hash', v_coverage_hash,
      'token', md5(v_coverage_hash || ':' || agg.ids_hash)
    )
    FROM agg
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.archive_legacy_node_cards(p_node_id uuid, p_expected_token text)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  preview jsonb;
  changed integer;
  ids_hash text;
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('papiragram.mrp:' || p_node_id::text, 0));
  PERFORM id FROM public.feed_cards WHERE primary_node_id = p_node_id AND status = 'aprovado' ORDER BY id FOR UPDATE;

  BEGIN
    preview := public.factory_legacy_archive_preview(p_node_id);
  EXCEPTION WHEN SQLSTATE '22023' THEN
    RAISE EXCEPTION 'A cobertura mudou. Confira o MRP e abra uma nova prévia.' USING ERRCODE = '40001';
  END;

  IF p_expected_token IS NULL OR preview->>'token' IS DISTINCT FROM p_expected_token THEN
    RAISE EXCEPTION 'O escopo mudou. Confira uma nova prévia antes de arquivar.' USING ERRCODE = '40001';
  END IF;

  IF COALESCE((preview->>'total')::integer, 0) = 0 THEN
    RETURN 0;
  END IF;

  WITH archived AS (
    UPDATE public.feed_cards f
    SET status = 'arquivado', updated_at = now()
    WHERE f.id IN (SELECT value::uuid FROM jsonb_array_elements_text(preview->'ids'))
      AND f.primary_node_id = p_node_id
      AND f.status = 'aprovado'
      AND f.dossier_id IS NULL
    RETURNING f.id,
      CASE
        WHEN f.card_type = 'question' AND COALESCE(f.content_payload->>'formato', '') = 'flashcard' THEN 'flashcard'
        ELSE f.card_type::text
      END AS format
  )
  SELECT count(*), md5(COALESCE(jsonb_agg(jsonb_build_array(id, format) ORDER BY id), '[]'::jsonb)::text)
  INTO changed, ids_hash
  FROM archived;

  IF ids_hash IS DISTINCT FROM (preview->>'ids_hash') THEN
    RAISE EXCEPTION 'O escopo mudou. Confira uma nova prévia antes de arquivar.' USING ERRCODE = '40001';
  END IF;

  RETURN changed;
END;
$$;

COMMIT;
