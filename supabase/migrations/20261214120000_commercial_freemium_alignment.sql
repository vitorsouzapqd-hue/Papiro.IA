-- Alinhamento comercial:
-- 1. Aceitar triggers 'simulado', 'shared_mock_exam' e 'shared_mock_exam_result' em checkout_orders e record_papiragram_funnel.
-- 2. Ativar enforce_freemium = true em papiragram_private.access_policy (15 cards/dia no Grátis).

BEGIN;

ALTER TABLE papiragram_private.checkout_orders
  DROP CONSTRAINT IF EXISTS checkout_orders_trigger_check,
  ADD CONSTRAINT checkout_orders_trigger_check
    CHECK (trigger IN (
      'daily_limit',
      'filter',
      'virada_de_chave',
      'caderno_cirurgico',
      'settings',
      'simulado',
      'shared_mock_exam',
      'shared_mock_exam_result'
    ));

UPDATE papiragram_private.access_policy
SET enforce_freemium = true
WHERE singleton;

CREATE OR REPLACE FUNCTION public.record_papiragram_funnel(p_name text, p_key uuid, p_properties jsonb)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_trigger text := p_properties->>'trigger';
  v_cycle text := p_properties->>'cycle';
  v_method text := p_properties->>'method';
  v_view text := p_properties->>'view';
  v_properties jsonb;
BEGIN
  IF v_user IS NULL THEN RAISE insufficient_privilege; END IF;
  IF p_key IS NULL OR jsonb_typeof(p_properties) <> 'object'
    OR octet_length(p_properties::text) > 300 THEN RETURN false; END IF;

  CASE p_name
    WHEN 'paywall_viewed', 'paywall_plan_selected' THEN
      IF v_trigger IS NULL OR v_trigger NOT IN (
        'daily_limit', 'filter', 'virada_de_chave', 'caderno_cirurgico', 'settings',
        'simulado', 'shared_mock_exam', 'shared_mock_exam_result'
      )
        OR v_view IS NULL OR v_view !~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' THEN RETURN false; END IF;
      v_properties := jsonb_build_object('trigger', v_trigger, 'view', v_view);
      IF p_name = 'paywall_viewed' THEN
        IF p_key::text <> v_view THEN RETURN false; END IF;
      ELSE
        IF v_cycle IS NULL OR v_cycle NOT IN ('monthly', 'annual') THEN RETURN false; END IF;
        v_properties := v_properties || jsonb_build_object('cycle', v_cycle);
      END IF;
    WHEN 'pwa_install_prompt_shown' THEN
      IF v_method IS NULL OR v_method NOT IN ('native', 'ios') THEN RETURN false; END IF;
      v_properties := jsonb_build_object('method', v_method);
    WHEN 'pwa_installed', 'share_card_generated', 'share_card_shared' THEN
      v_properties := '{}';
    ELSE RETURN false;
  END CASE;

  IF (SELECT count(*) FROM (
    SELECT 1 FROM papiragram_private.analytics_events
    WHERE user_id = v_user AND event_name = p_name AND occurred_at > now() - interval '1 minute' LIMIT 30
  ) hits) >= 30 THEN RETURN false; END IF;
  PERFORM papiragram_private.record_funnel(v_user, p_name, p_key::text, v_properties);
  RETURN true;
END;
$$;

COMMIT;
