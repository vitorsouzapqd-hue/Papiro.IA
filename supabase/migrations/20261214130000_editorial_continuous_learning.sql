-- Motor de Aprendizado Contínuo Editorial (Opção 2):
-- 1. Amplia reason_category em editorial_review_decisions para falhas de comentário e estilo.
-- 2. Atualiza get_mrp_editorial_memory para expor statement_summary curto e comentario/ponto_chave completos.
-- 3. Atualiza studio_edit_and_approve_factory_card com p_reason_note opcional (até 2.000 chars) sem overload.

BEGIN;

ALTER TABLE public.editorial_review_decisions
  DROP CONSTRAINT IF EXISTS editorial_review_decisions_reason_category_check;

ALTER TABLE public.editorial_review_decisions
  ADD CONSTRAINT editorial_review_decisions_reason_category_check CHECK (
    reason_category = ANY (ARRAY[
      'enunciado_longo',
      'pegadinha_rasa',
      'distrator_obvio',
      'tom_didatico_ia',
      'ambiguidade_gabarito',
      'desatualizado_lei',
      'fora_padrao_banca',
      'duplicidade_angulo',
      'comentario_circular',
      'explicacao_rasa_distrator',
      'macete_fraco',
      'comentario_longo',
      'outro'
    ])
  );

CREATE OR REPLACE FUNCTION papiragram_private.factory_memory_payload(p_payload jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE STRICT SET search_path = '' AS $$
  SELECT jsonb_strip_nulls(jsonb_build_object(
    'statement_summary', nullif(left(btrim(coalesce(
      p_payload->>'enunciado', p_payload->>'front', p_payload->>'pergunta',
      p_payload->>'texto', p_payload->>'title', p_payload->>'titulo'
    )), 180), ''),
    'gabarito', nullif(btrim(p_payload->>'gabarito'), ''),
    'ponto_chave', nullif(btrim(coalesce(p_payload->>'ponto_chave', p_payload->>'back')), ''),
    'comentario', nullif(btrim(coalesce(
      nullif(btrim(p_payload->>'comentario'), ''),
      CASE WHEN jsonb_typeof(p_payload->'commentary') = 'object' THEN concat_ws(chr(10) || chr(10),
        nullif(btrim(p_payload->'commentary'->>'verdict'), ''),
        nullif(btrim(p_payload->'commentary'->>'legal_anchor'), ''),
        nullif(btrim(p_payload->'commentary'->>'trap_alert'), ''),
        nullif(btrim(p_payload->'commentary'->>'distractors_note'), '')
      ) END,
      p_payload->>'explicacao', p_payload->>'explanation', p_payload->>'legenda', p_payload->>'subtitle'
    )), '')
  ));
$$;

CREATE OR REPLACE FUNCTION public.get_mrp_editorial_memory(p_node_id uuid, p_styles text[])
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH RECURSIVE ancestors AS (
    SELECT n.id, n.parent_id, n.level FROM public.taxonomy_nodes n WHERE n.id = p_node_id
    UNION ALL
    SELECT n.id, n.parent_id, n.level FROM public.taxonomy_nodes n JOIN ancestors a ON n.id = a.parent_id
  ), discipline AS (
    SELECT id FROM ancestors WHERE level = 1
  ), rejections AS (
    SELECT d.reason_category, count(*) AS count,
      CASE WHEN d.node_id = p_node_id THEN 1 WHEN d.discipline_id = (SELECT id FROM discipline) THEN 2 ELSE 3 END AS priority
    FROM public.editorial_review_decisions d
    WHERE d.decision = 'rejected' AND d.created_at >= statement_timestamp() - interval '90 days'
    GROUP BY d.reason_category, 3
  ), top_patterns AS (
    SELECT DISTINCT ON (reason_category) reason_category, count, priority
    FROM rejections ORDER BY reason_category, priority
  ), scoped AS NOT MATERIALIZED (
    SELECT d AS review, d.*, CASE
      WHEN d.node_id = p_node_id AND d.style = ANY(p_styles) THEN 1 WHEN d.node_id = p_node_id THEN 2
      WHEN d.style = ANY(p_styles) THEN 3 ELSE 4 END AS priority
    FROM public.editorial_review_decisions d
    WHERE d.node_id = p_node_id OR d.discipline_id = (SELECT id FROM discipline)
  ), corrections AS (
    SELECT d.id, d.priority, d.created_at, jsonb_build_object(
      'decision', d.decision,
      'style', d.style,
      'reason_category', d.reason_category,
      'reason_note', d.reason_note,
      'statement_summary', coalesce(
        papiragram_private.factory_memory_payload(d.payload_after)->>'statement_summary',
        papiragram_private.factory_memory_payload(d.payload_before)->>'statement_summary'
      ),
      'before', papiragram_private.factory_memory_payload(d.payload_before),
      'after', papiragram_private.factory_memory_payload(d.payload_after)
    ) AS example
    FROM scoped d WHERE d.decision IN ('edited_approved', 'rejected')
    ORDER BY d.priority, d.created_at DESC, d.id DESC LIMIT 8
  ), gold AS (
    SELECT d.id, d.priority, d.created_at, (
      jsonb_build_object(
        'style', d.style,
        'level', CASE d.cognitive_tier WHEN 'memorizacao' THEN 'N1' WHEN 'atencao' THEN 'N2'
          WHEN 'caso_concreto' THEN 'N3' END
      ) || coalesce(papiragram_private.factory_memory_payload(f.content_payload), '{}'::jsonb)
    ) AS example
    FROM scoped d JOIN public.feed_cards f ON f.id = d.card_id
    WHERE d.is_gold_example AND d.decision IN ('approved','edited_approved')
      AND f.status = 'aprovado' AND f.published_version_token = d.card_version_token
      AND f.published_review_revision = d.card_review_revision
      AND d.id = (papiragram_private.factory_latest_decision(f.id)).id
      AND papiragram_private.factory_matches_version(f, d.review)
    ORDER BY d.priority, d.created_at DESC, d.id DESC LIMIT 6
  )
  SELECT jsonb_build_object(
    'top_rejection_patterns', coalesce((SELECT jsonb_agg(to_jsonb(x) - 'priority' ORDER BY priority, count DESC, reason_category)
      FROM (SELECT * FROM top_patterns ORDER BY priority, count DESC, reason_category LIMIT 6) x), '[]'::jsonb),
    'recent_corrections', coalesce((SELECT jsonb_agg(example ORDER BY priority, created_at DESC, id DESC) FROM corrections), '[]'::jsonb),
    'gold_examples', coalesce((SELECT jsonb_agg(example ORDER BY priority, created_at DESC, id DESC) FROM gold), '[]'::jsonb)
  );
$$;

DROP FUNCTION IF EXISTS public.studio_edit_and_approve_factory_card(uuid, text, jsonb, boolean);

CREATE OR REPLACE FUNCTION public.studio_edit_and_approve_factory_card(
  p_card_id uuid,
  p_expected_version_token text,
  p_patch jsonb,
  p_is_gold_example boolean DEFAULT false,
  p_reason_note text DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  card public.feed_cards := papiragram_private.factory_lock_draft(p_card_id, p_expected_version_token);
  original jsonb := card.content_payload;
  amended jsonb := papiragram_private.factory_patch_card(card, p_patch);
  note text := nullif(left(btrim(p_reason_note), 2000), '');
BEGIN
  IF original = amended THEN
    PERFORM public.studio_approve_factory_card(p_card_id, p_expected_version_token, p_is_gold_example);
    RETURN;
  END IF;
  UPDATE public.feed_cards SET content_payload = amended, updated_at = now()
  WHERE id = card.id RETURNING * INTO card;
  PERFORM papiragram_private.factory_record_decision(card, 'edited_approved', p_is_gold_example,
    NULL, note, original, amended);
END;
$$;

REVOKE EXECUTE ON FUNCTION papiragram_private.factory_memory_payload(jsonb)
  FROM PUBLIC, anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_mrp_editorial_memory(uuid, text[])
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_mrp_editorial_memory(uuid, text[])
  TO service_role;

REVOKE EXECUTE ON FUNCTION public.studio_edit_and_approve_factory_card(uuid, text, jsonb, boolean, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.studio_edit_and_approve_factory_card(uuid, text, jsonb, boolean, text)
  TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
