BEGIN;

-- Quarantine and editorial replacement preserve study history.
create or replace function public.recompute_topic_analytics_for_card(p_card_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  affected record;
  v_user uuid;
begin
  if not exists (select 1 from public.feed_cards where id = p_card_id and status = 'desatualizado')
    and not exists (select 1 from public.card_reports where card_id = p_card_id and status = 'anulado') then
    return;
  end if;
  for v_user in select distinct user_id from public.user_card_interactions
    where card_id = p_card_id and invalidated_at is null order by user_id
  loop
    perform pg_advisory_xact_lock(hashtextextended(v_user::text, 48172));
    for affected in
      with invalidated as (
        update public.user_card_interactions set invalidated_at = now(),
          is_proficiency_counted = false, analytics_topic = null, analytics_card_has_error = null
        where user_id = v_user and card_id = p_card_id and invalidated_at is null
        returning node_id, proficiency_kind
      )
      select distinct node_id from invalidated where node_id is not null and proficiency_kind is not null
    loop
      perform papiragram_private.replay_topic(v_user, affected.node_id);
    end loop;
    update public.user_error_notebook set invalidated_at = now()
    where user_id = v_user and card_id = p_card_id and invalidated_at is null;
    perform papiragram_private.refresh_notebook_totals(v_user);
  end loop;
end;
$$;

create or replace function papiragram_private.on_card_invalidated()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_card uuid;
begin
  if tg_table_name = 'feed_cards' then
    if new.status = 'desatualizado' then
      perform public.recompute_topic_analytics_for_card(new.id);
    end if;
  else
    v_card := new.card_id;
    update public.feed_cards set status = 'desatualizado' where id = v_card and status in ('aprovado', 'revisao');
    if not found then perform public.recompute_topic_analytics_for_card(v_card); end if;
  end if;
  return null;
end;
$$;

CREATE OR REPLACE TRIGGER trg_topic_card_invalidated
AFTER UPDATE OF status ON public.feed_cards
FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'desatualizado')
EXECUTE FUNCTION papiragram_private.on_card_invalidated();

CREATE OR REPLACE FUNCTION public.get_studio_catalog_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
             f.dossier_id,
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
             count(*) FILTER (WHERE status = 'gerado_ia' AND dossier_id IS NULL) AS standalone_draft_count,
             count(*) FILTER (WHERE status = 'gerado_ia' AND dossier_id IS NOT NULL) AS factory_draft_count,
             count(*) FILTER (WHERE answer = 'C') AS ce_certo_count,
             count(*) FILTER (WHERE answer = 'E') AS ce_errado_count
      FROM classified
      GROUP BY node_id, status, kind, tier, level
    ), counts AS (
      SELECT node_id, sum(count) AS total_cards,
             coalesce(sum(count) FILTER (WHERE status = 'aprovado'), 0) AS approved_count,
             coalesce(sum(count) FILTER (WHERE status = 'gerado_ia'), 0) AS draft_count,
             sum(standalone_draft_count) AS standalone_draft_count,
             sum(factory_draft_count) AS factory_draft_count,
             coalesce(sum(count) FILTER (WHERE status = 'arquivado'), 0) AS archived_count,
             coalesce(sum(count) FILTER (WHERE status = 'aprovado' AND level = 1), 0) AS level_1_count,
             coalesce(sum(count) FILTER (WHERE status = 'aprovado' AND level = 2), 0) AS level_2_count,
             coalesce(sum(count) FILTER (WHERE status = 'aprovado' AND level = 3), 0) AS level_3_count,
             coalesce(sum(ce_certo_count) FILTER (WHERE status = 'aprovado'), 0) AS ce_certo_count,
             coalesce(sum(ce_errado_count) FILTER (WHERE status = 'aprovado'), 0) AS ce_errado_count,
             jsonb_agg(to_jsonb(b) - ARRAY['node_id', 'standalone_draft_count', 'factory_draft_count'] ORDER BY status, kind, tier, level) AS mix
      FROM buckets b
      GROUP BY node_id
    ), topics AS (
      SELECT d.id AS discipline_id, d.name AS discipline_name, d.slug AS discipline_slug,
             d.sort_order AS discipline_order, d.avatar_url AS discipline_avatar,
             n.id AS node_id,
             CASE WHEN n.id = d.id THEN 'Sem assunto específico'
                  ELSE substr(t.path, char_length(d.name) + 4) END AS topic_name,
             t.topic_order, n.sort_order, o.canonical_path, n.is_active,
             d.is_active AS discipline_is_active, n.id <> d.id AS is_topic,
             n.id <> d.id AND NOT EXISTS (SELECT 1 FROM public.taxonomy_nodes child WHERE child.parent_id = n.id AND child.is_active) AS is_leaf,
             coalesce(c.total_cards, 0) AS total_cards, coalesce(c.approved_count, 0) AS approved_count,
             coalesce(c.draft_count, 0) AS draft_count,
             coalesce(c.standalone_draft_count, 0) AS standalone_draft_count,
             coalesce(c.factory_draft_count, 0) AS factory_draft_count,
             coalesce(c.archived_count, 0) AS archived_count,
             coalesce(c.level_1_count, 0) AS level_1_count, coalesce(c.level_2_count, 0) AS level_2_count,
             coalesce(c.level_3_count, 0) AS level_3_count, coalesce(c.ce_certo_count, 0) AS ce_certo_count,
             coalesce(c.ce_errado_count, 0) AS ce_errado_count, coalesce(c.mix, '[]'::jsonb) AS mix
      FROM taxonomy t
      JOIN public.taxonomy_nodes n ON n.id = t.id
      JOIN public.taxonomy_nodes d ON d.id = t.discipline_id
      JOIN public.papiragram_taxonomy_order o ON o.id = n.id
      LEFT JOIN counts c ON c.node_id = n.id
      WHERE n.is_active OR c.node_id IS NOT NULL
    )
    SELECT jsonb_build_object(
      'topics', coalesce((SELECT jsonb_agg(to_jsonb(t) - 'canonical_path' ORDER BY canonical_path)
                         FROM topics t), '[]'::jsonb),
      'metrics', jsonb_build_object(
        'total', (SELECT coalesce(sum(total_cards), 0) FROM counts),
        'approved', (SELECT coalesce(sum(approved_count), 0) FROM counts),
        'drafts', (SELECT coalesce(sum(draft_count), 0) FROM counts),
        'disciplines', (SELECT count(*) FROM public.taxonomy_nodes WHERE level = 1),
        'covered', (SELECT count(*) FROM topics WHERE is_active AND discipline_is_active AND is_leaf AND approved_count > 0),
        'empty', (SELECT count(*) FROM topics WHERE is_active AND discipline_is_active AND is_leaf AND approved_count = 0),
        'pending_reports', (SELECT coalesce(sum(report_count), 0) FROM public.v_card_reports_queue)
      )
    )
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_studio_curate_page(
  p_status text, p_query text, p_reports boolean, p_limit integer, p_offset integer
)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  RETURN (
    WITH matches AS MATERIALIZED (
      SELECT f.id, f.status, f.dossier_id, f.created_at, q.report_count, q.reasons_summary, q.last_reported_at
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
        'dossier_id', f.dossier_id, 'reviewed_by', f.reviewed_by,
        'report_count', p.report_count, 'reasons_summary', p.reasons_summary
      ) ORDER BY CASE WHEN p_reports THEN p.last_reported_at END DESC NULLS LAST, p.created_at DESC, p.id DESC)
       FROM page p JOIN public.feed_cards f USING (id)), '[]'::jsonb),
      'total', (SELECT count(*) FROM matches),
      'draft_count', (SELECT count(*) FROM matches WHERE status = 'gerado_ia'),
      'standalone_draft_count', (SELECT count(*) FROM matches WHERE status = 'gerado_ia' AND dossier_id IS NULL),
      'factory_draft_count', (SELECT count(*) FROM matches WHERE status = 'gerado_ia' AND dossier_id IS NOT NULL)
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.studio_approve_filtered_drafts(
  p_node_id uuid, p_query text, p_reports boolean, p_expected_count integer
)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  card_ids uuid[];
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT array_agg(id) INTO card_ids FROM (
    SELECT f.id FROM public.feed_cards f
    WHERE f.status = 'gerado_ia' AND f.dossier_id IS NULL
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

-- The paginated MRP delegates each entry to this function in canonical order.
CREATE OR REPLACE FUNCTION public.get_mrp_production_order(p_node_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
  topic public.taxonomy_nodes%ROWTYPE;
  discipline public.taxonomy_nodes%ROWTYPE;
  config public.editorial_mrp_targets%ROWTYPE;
  density text;
  result jsonb;
BEGIN
  IF current_user <> 'service_role' AND NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO STRICT topic FROM public.taxonomy_nodes WHERE id = p_node_id;
  WITH RECURSIVE ancestors AS (
    SELECT * FROM public.taxonomy_nodes WHERE id = topic.id
    UNION ALL
    SELECT n.* FROM public.taxonomy_nodes n JOIN ancestors a ON n.id = a.parent_id
  )
  SELECT * INTO STRICT discipline FROM ancestors WHERE level = 1;
  SELECT * INTO config FROM public.editorial_mrp_targets WHERE primary_node_id = topic.id;
  density := coalesce(config.density_tier, CASE WHEN topic.is_active AND EXISTS (
    SELECT 1 FROM public.taxonomy_nodes child WHERE child.parent_id = topic.id AND child.is_active
  ) THEN 'G' ELSE 'M' END);

  WITH stock AS MATERIALIZED (
    SELECT f.style, f.dossier_id, f.status, f.content_payload,
      CASE WHEN f.card_type = 'question' AND f.content_payload->>'formato' = 'flashcard'
           THEN 'flashcard' ELSE f.card_type::text END AS kind
    FROM public.feed_cards f
    WHERE f.primary_node_id = topic.id AND f.status IN ('gerado_ia','aprovado')
  ), types(key, kind, target) AS (
    VALUES ('questions','question',coalesce(config.target_questions, CASE density WHEN 'G' THEN 0 WHEN 'P' THEN 15 ELSE 35 END)),
           ('carousels','carousel',coalesce(config.target_carousels, CASE density WHEN 'G' THEN 0 WHEN 'P' THEN 2 ELSE 5 END)),
           ('flashcards','flashcard',coalesce(config.target_flashcards, CASE density WHEN 'G' THEN 0 WHEN 'P' THEN 6 ELSE 10 END)),
           ('pills','short_post',coalesce(config.target_pills, CASE density WHEN 'G' THEN 0 WHEN 'P' THEN 3 ELSE 5 END)),
           ('polls','poll',coalesce(config.target_polls, CASE density WHEN 'G' THEN 0 WHEN 'P' THEN 2 ELSE 3 END))
  ), balance AS (
    SELECT t.key, t.target,
      count(s.kind) FILTER (WHERE s.status = 'aprovado') AS published,
      count(s.kind) FILTER (WHERE s.status = 'aprovado' AND s.dossier_id IS NOT NULL) AS replacement,
      count(s.kind) FILTER (WHERE s.status = 'gerado_ia' AND s.dossier_id IS NOT NULL) AS pending
    FROM types t LEFT JOIN stock s ON s.kind = t.kind
    GROUP BY t.key, t.target
  ), distributions(dimension, bucket, share, previous) AS (
    VALUES ('style','papiragram',40,0), ('style','cebraspe',25,40), ('style','fgv',20,65), ('style','fcc',15,85),
           ('difficulty','N1',60,0), ('difficulty','N2',30,60), ('difficulty','N3',10,90)
  ), detail AS (
    SELECT dimension, bucket, share, greatest(
      round(t.target * (d.share + d.previous) / 100.0) - round(t.target * d.previous / 100.0) -
      (SELECT count(*) FROM stock s WHERE s.kind = 'question' AND s.dossier_id IS NOT NULL AND
       CASE d.dimension WHEN 'style' THEN s.style ELSE
         CASE s.content_payload->>'cognitive_tier' WHEN 'memorizacao' THEN 'N1'
           WHEN 'atencao' THEN 'N2' WHEN 'caso_concreto' THEN 'N3' END END = d.bucket), 0
    ) AS gap
    FROM distributions d CROSS JOIN types t WHERE t.key = 'questions'
  )
  SELECT jsonb_build_object(
    'primary_node_id', topic.id, 'topic_name', topic.name, 'discipline_id', discipline.id, 'discipline_name', discipline.name,
    'sort_order', topic.sort_order,
    'density_tier', density, 'priority', coalesce(config.priority, 'P1'),
    'targets', jsonb_object_agg(b.key, b.target), 'published', jsonb_object_agg(b.key, b.published),
    'replacement', jsonb_object_agg(b.key, b.replacement), 'pending', jsonb_object_agg(b.key, b.pending),
    'gaps', jsonb_object_agg(b.key, CASE density WHEN 'G' THEN 0 ELSE greatest(b.target - b.replacement - b.pending, 0) END),
    'can_archive', density <> 'G' AND bool_and(b.replacement >= b.target) AND
      sum(b.replacement) > 0 AND EXISTS (SELECT 1 FROM stock WHERE status = 'aprovado' AND dossier_id IS NULL),
    'style_mix', (SELECT jsonb_object_agg(bucket, share) FROM detail WHERE dimension = 'style'),
    'difficulty_mix', (SELECT jsonb_object_agg(bucket, share) FROM detail WHERE dimension = 'difficulty'),
    'style_gaps', (SELECT jsonb_object_agg(bucket, CASE density WHEN 'G' THEN 0 ELSE gap END) FROM detail WHERE dimension = 'style'),
    'difficulty_gaps', (SELECT jsonb_object_agg(bucket, CASE density WHEN 'G' THEN 0 ELSE gap END) FROM detail WHERE dimension = 'difficulty'),
    'blocked_sub_angles', coalesce(
      (SELECT jsonb_agg(DISTINCT content_payload->>'sub_angle') FROM stock WHERE content_payload ? 'sub_angle'), '[]'::jsonb)
  ) INTO result FROM balance b;
  RETURN result;
END;
$function$;

NOTIFY pgrst, 'reload schema';
COMMIT;
