CREATE OR REPLACE FUNCTION public.pg_norm_search(p_text TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT regexp_replace(
    translate(
      lower(coalesce(p_text, '')),
      'áàâãäéèêëíìîïóòôõöúùûüçñ',
      'aaaaaeeeeiiiiooooouuuucn'
    ),
    '[ºª°]',
    '',
    'g'
  );
$$;

CREATE OR REPLACE FUNCTION public.get_focus_catalog_counts()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_counts JSONB;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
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
SET search_path TO 'public'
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

GRANT EXECUTE ON FUNCTION public.pg_norm_search(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_focus_catalog_counts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_focus_cards(TEXT, UUID, INTEGER, INTEGER) TO authenticated;
