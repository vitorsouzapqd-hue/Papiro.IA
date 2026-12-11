-- A fila contém uma linha por card e cada denúncia entra uma única vez.
CREATE OR REPLACE VIEW public.v_card_reports_queue AS
WITH reasons AS (
  SELECT card_id, reason, count(*)::integer AS cnt,
         sum(credibility_weight) AS weight, max(created_at) AS last_reported_at
  FROM public.card_reports
  WHERE status IN ('aberto', 'em_revisao')
  GROUP BY card_id, reason
)
SELECT card_id, sum(weight)::numeric(8,2) AS total_weight,
       sum(cnt)::integer AS report_count, jsonb_object_agg(reason, cnt) AS reasons_summary,
       max(last_reported_at) AS last_reported_at
FROM reasons
GROUP BY card_id
ORDER BY total_weight DESC, report_count DESC;

REVOKE ALL ON public.v_card_reports_queue FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_studio_catalog_summary()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  RETURN (
    WITH RECURSIVE taxonomy AS (
      SELECT id, id AS discipline_id, name::text AS path, ARRAY[sort_order] AS topic_order
      FROM public.taxonomy_nodes
      WHERE level = 1
      UNION ALL
      SELECT n.id, t.discipline_id, t.path || ' / ' || n.name, t.topic_order || n.sort_order
      FROM public.taxonomy_nodes n
      JOIN taxonomy t ON t.id = n.parent_id
      WHERE n.level > 1
    ), classified AS (
      SELECT coalesce(f.primary_node_id, f.discipline_id) AS node_id, f.status::text AS status,
             CASE WHEN f.card_type = 'question' THEN
               CASE f.content_payload->>'formato'
                 WHEN 'flashcard' THEN 'flashcard'
                 WHEN 'certo_errado' THEN 'certo_errado'
                 WHEN 'multipla_escolha' THEN 'multipla_escolha'
                 ELSE 'question'
               END
               ELSE f.card_type::text
             END AS kind,
             f.difficulty_tier::text AS tier,
             CASE WHEN f.card_type = 'question' AND f.content_payload->>'formato' IS DISTINCT FROM 'flashcard' THEN
               CASE
                 WHEN lower(trim(f.content_payload->>'cognitive_tier')) IN ('memorizacao','letra_lei','facil','easy') THEN 1
                 WHEN lower(trim(f.content_payload->>'cognitive_tier')) IN ('atencao','cebraspe','lei_seca_modificada','media','fcc_outras') THEN 2
                 WHEN lower(trim(f.content_payload->>'cognitive_tier')) IN ('caso_concreto','fgv','dificil','hard') THEN 3
                 WHEN f.difficulty_tier = 'fgv' OR stem.size > 400 THEN 3
                 WHEN f.difficulty_tier = 'letra_lei' OR stem.size BETWEEN 1 AND 200 THEN 1
                 ELSE 2
               END
               ELSE 0
             END AS level,
             CASE WHEN f.card_type = 'question' AND f.content_payload->>'formato' = 'certo_errado'
               THEN upper(trim(f.content_payload->>'gabarito')) END AS answer
      FROM public.feed_cards f
      CROSS JOIN LATERAL (
        SELECT char_length(regexp_replace(coalesce(f.content_payload->>'enunciado', f.content_payload->>'stem',
          f.content_payload->>'prompt', ''), '^[[:space:]]+|[[:space:]]+$', '', 'g')) AS size
      ) stem
    ), buckets AS (
      SELECT node_id, status, kind, tier, level, count(*) AS count,
             count(*) FILTER (WHERE answer = 'C') AS ce_certo_count,
             count(*) FILTER (WHERE answer = 'E') AS ce_errado_count
      FROM classified
      GROUP BY node_id, status, kind, tier, level
    ), counts AS (
      SELECT node_id, sum(count) AS total_cards,
             coalesce(sum(count) FILTER (WHERE status = 'aprovado'), 0) AS approved_count,
             coalesce(sum(count) FILTER (WHERE status = 'gerado_ia'), 0) AS draft_count,
             coalesce(sum(count) FILTER (WHERE status = 'arquivado'), 0) AS archived_count,
             coalesce(sum(count) FILTER (WHERE status = 'aprovado' AND level = 1), 0) AS level_1_count,
             coalesce(sum(count) FILTER (WHERE status = 'aprovado' AND level = 2), 0) AS level_2_count,
             coalesce(sum(count) FILTER (WHERE status = 'aprovado' AND level = 3), 0) AS level_3_count,
             coalesce(sum(ce_certo_count) FILTER (WHERE status = 'aprovado'), 0) AS ce_certo_count,
             coalesce(sum(ce_errado_count) FILTER (WHERE status = 'aprovado'), 0) AS ce_errado_count,
             jsonb_agg(to_jsonb(b) - 'node_id' ORDER BY status, kind, tier, level) AS mix
      FROM buckets b
      GROUP BY node_id
    ), topics AS (
      SELECT d.id AS discipline_id, d.name AS discipline_name, d.slug AS discipline_slug,
             d.sort_order AS discipline_order, d.avatar_url AS discipline_avatar,
             n.id AS node_id,
             CASE WHEN n.id = d.id THEN 'Sem assunto específico'
                  ELSE substr(t.path, char_length(d.name) + 4) END AS topic_name,
             t.topic_order, n.is_active, n.id <> d.id AS is_topic,
             n.id <> d.id AND NOT EXISTS (SELECT 1 FROM public.taxonomy_nodes child WHERE child.parent_id = n.id) AS is_leaf,
             coalesce(c.total_cards, 0) AS total_cards, coalesce(c.approved_count, 0) AS approved_count,
             coalesce(c.draft_count, 0) AS draft_count, coalesce(c.archived_count, 0) AS archived_count,
             coalesce(c.level_1_count, 0) AS level_1_count, coalesce(c.level_2_count, 0) AS level_2_count,
             coalesce(c.level_3_count, 0) AS level_3_count, coalesce(c.ce_certo_count, 0) AS ce_certo_count,
             coalesce(c.ce_errado_count, 0) AS ce_errado_count, coalesce(c.mix, '[]'::jsonb) AS mix
      FROM taxonomy t
      JOIN public.taxonomy_nodes n ON n.id = t.id
      JOIN public.taxonomy_nodes d ON d.id = t.discipline_id
      LEFT JOIN counts c ON c.node_id = n.id
    )
    SELECT jsonb_build_object(
      'topics', coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY discipline_order, discipline_id, topic_order, node_id)
                         FROM topics t), '[]'::jsonb),
      'metrics', jsonb_build_object(
        'total', (SELECT coalesce(sum(total_cards), 0) FROM counts),
        'approved', (SELECT coalesce(sum(approved_count), 0) FROM counts),
        'drafts', (SELECT coalesce(sum(draft_count), 0) FROM counts),
        'disciplines', (SELECT count(*) FROM public.taxonomy_nodes WHERE level = 1),
        'covered', (SELECT count(*) FROM topics WHERE is_leaf AND approved_count > 0),
        'empty', (SELECT count(*) FROM topics WHERE is_leaf AND approved_count = 0),
        'pending_reports', (SELECT coalesce(sum(report_count), 0) FROM public.v_card_reports_queue)
      )
    )
  );
END;
$$;

-- Predicado comum à paginação e à aprovação de todos os rascunhos do recorte.
CREATE OR REPLACE FUNCTION public.studio_matches_search(p_concept text, p_refs text[], p_query text)
RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = public
AS $$
  SELECT coalesce(trim(p_query), '') = ''
      OR strpos(lower(coalesce(p_concept, '')), lower(trim(p_query))) > 0
      OR EXISTS (SELECT 1 FROM unnest(p_refs) ref WHERE strpos(lower(ref), lower(trim(p_query))) > 0);
$$;

CREATE OR REPLACE FUNCTION public.get_studio_curate_page(
  p_status text, p_query text, p_reports boolean, p_limit integer, p_offset integer
)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  RETURN (
    WITH matches AS MATERIALIZED (
      SELECT f.id, f.status, f.created_at, q.report_count, q.reasons_summary, q.last_reported_at
      FROM public.feed_cards f
      LEFT JOIN public.v_card_reports_queue q ON q.card_id = f.id
      WHERE (nullif(p_status, '') IS NULL OR f.status::text = p_status)
        AND (NOT coalesce(p_reports, false) OR q.card_id IS NOT NULL)
        AND public.studio_matches_search(f.concept_key, f.legal_refs, p_query)
    ), page AS (
      SELECT * FROM matches
      ORDER BY CASE WHEN p_reports THEN last_reported_at END DESC NULLS LAST, created_at DESC, id DESC
      LIMIT greatest(1, least(100, p_limit)) OFFSET greatest(0, p_offset)
    )
    SELECT jsonb_build_object(
      'cards', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'id', f.id, 'card_type', f.card_type, 'status', f.status, 'difficulty_tier', f.difficulty_tier,
        'concept_key', f.concept_key, 'legal_refs', f.legal_refs, 'content_payload', f.content_payload,
        'report_count', p.report_count, 'reasons_summary', p.reasons_summary
      ) ORDER BY CASE WHEN p_reports THEN p.last_reported_at END DESC NULLS LAST, p.created_at DESC, p.id DESC)
       FROM page p JOIN public.feed_cards f USING (id)), '[]'::jsonb),
      'total', (SELECT count(*) FROM matches),
      'draft_count', (SELECT count(*) FROM matches WHERE status = 'gerado_ia')
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.studio_batch_update_card_status(p_card_ids uuid[], p_new_status text)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  target public.card_status_enum;
  affected integer;
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  target := CASE p_new_status
    WHEN 'approved' THEN 'aprovado'::public.card_status_enum
    WHEN 'draft' THEN 'gerado_ia'::public.card_status_enum
    WHEN 'archived' THEN 'arquivado'::public.card_status_enum
  END;
  IF target IS NULL THEN
    RAISE EXCEPTION 'invalid card status' USING ERRCODE = '22023';
  END IF;

  -- Fix the lock order for overlapping requests.
  PERFORM id FROM public.feed_cards WHERE id = ANY(p_card_ids) ORDER BY id FOR UPDATE;
  UPDATE public.feed_cards f
  SET status = target, updated_at = now(),
      reviewed_by = CASE WHEN target = 'aprovado' THEN auth.uid() ELSE f.reviewed_by END
  WHERE f.id = ANY(p_card_ids) AND f.status <> target;
  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected;
END;
$$;

CREATE OR REPLACE FUNCTION public.studio_approve_filtered_drafts(
  p_node_id uuid, p_query text, p_reports boolean, p_expected_count integer
)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  card_ids uuid[];
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT array_agg(id) INTO card_ids FROM (
    SELECT f.id FROM public.feed_cards f
    WHERE f.status = 'gerado_ia'
      AND (p_node_id IS NULL OR coalesce(f.primary_node_id, f.discipline_id) = p_node_id)
      AND (NOT coalesce(p_reports, false) OR EXISTS (
        SELECT 1 FROM public.card_reports r WHERE r.card_id = f.id AND r.status IN ('aberto', 'em_revisao')
      ))
      AND public.studio_matches_search(f.concept_key, f.legal_refs, p_query)
    ORDER BY f.id FOR UPDATE OF f
  ) locked;
  IF p_expected_count IS DISTINCT FROM coalesce(cardinality(card_ids), 0) THEN
    RAISE EXCEPTION 'studio_draft_count_changed' USING ERRCODE = '40001';
  END IF;
  RETURN public.studio_batch_update_card_status(card_ids, 'approved');
END;
$$;

REVOKE ALL ON FUNCTION public.studio_matches_search(text, text[], text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_studio_catalog_summary() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_studio_curate_page(text, text, boolean, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.studio_batch_update_card_status(uuid[], text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.studio_approve_filtered_drafts(uuid, text, boolean, integer) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_studio_catalog_summary() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_studio_curate_page(text, text, boolean, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.studio_batch_update_card_status(uuid[], text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.studio_approve_filtered_drafts(uuid, text, boolean, integer) TO authenticated;
