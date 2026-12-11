-- Cada posição do caminho é a ordem entre irmãos na taxonomia.
-- Caminhos mantêm os descendentes juntos nas listas planas e na paginação.
CREATE VIEW public.papiragram_taxonomy_order WITH (security_invoker = true) AS
WITH RECURSIVE siblings AS (
  SELECT id, parent_id, level, name, sort_order, is_active,
    row_number() OVER (PARTITION BY parent_id ORDER BY sort_order ASC NULLS LAST, name ASC, id) AS position
  FROM public.taxonomy_nodes
), tree AS (
  SELECT id, level, name, sort_order, is_active, id AS discipline_id, ARRAY[position] AS canonical_path
  FROM siblings WHERE level = 1
  UNION ALL
  SELECT n.id, n.level, n.name, n.sort_order, n.is_active, t.discipline_id, t.canonical_path || n.position
  FROM siblings n JOIN tree t ON n.parent_id = t.id AND n.level > t.level
)
SELECT id, discipline_id, name, sort_order, is_active, canonical_path
FROM tree
ORDER BY canonical_path;

REVOKE ALL ON public.papiragram_taxonomy_order FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.papiragram_taxonomy_order TO authenticated, service_role;

CREATE OR REPLACE VIEW public.papiragram_student_topics WITH (security_invoker = true) AS
SELECT n.id AS node_id,
  (array_agg(DISTINCT f.discipline_id ORDER BY f.discipline_id) FILTER (WHERE f.discipline_id IS NOT NULL))[1] AS discipline_id,
  count(*)::integer AS approved_questions_count,
  count(*) FILTER (WHERE public.papiragram_question_level(f.difficulty_tier::text, f.content_payload) >= 2)::integer AS n2_n3_catalog,
  n.sort_order, n.name
FROM public.taxonomy_nodes n JOIN public.feed_cards f ON f.primary_node_id = n.id
WHERE n.is_active AND n.level > 1 AND f.status = 'aprovado' AND f.card_type = 'question'
  AND public.papiragram_proficiency_kind(f.card_type::text, f.content_payload) = 'objective'
  AND NOT EXISTS (SELECT 1 FROM public.taxonomy_nodes c WHERE c.parent_id = n.id AND c.is_active)
GROUP BY n.id
ORDER BY n.sort_order ASC NULLS LAST, n.name ASC, n.id;

CREATE OR REPLACE VIEW public.papiragram_student_taxonomy WITH (security_invoker = true) AS
WITH RECURSIVE branches AS (
  SELECT n.id, n.parent_id, n.level, n.name, n.slug, n.handle, n.avatar_url, n.sort_order, n.is_active
  FROM public.taxonomy_nodes n JOIN public.papiragram_student_topics s ON s.node_id = n.id
  UNION
  SELECT p.id, p.parent_id, p.level, p.name, p.slug, p.handle, p.avatar_url, p.sort_order, p.is_active
  FROM public.taxonomy_nodes p JOIN branches c ON c.parent_id = p.id AND p.level < c.level
  WHERE p.is_active
)
SELECT * FROM branches
ORDER BY sort_order ASC NULLS LAST, name ASC, id;

CREATE OR REPLACE FUNCTION public.get_studio_catalog_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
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
             t.topic_order, n.sort_order, o.canonical_path, n.is_active, n.id <> d.id AS is_topic,
             n.id <> d.id AND NOT EXISTS (SELECT 1 FROM public.taxonomy_nodes child WHERE child.parent_id = n.id) AS is_leaf,
             coalesce(c.total_cards, 0) AS total_cards, coalesce(c.approved_count, 0) AS approved_count,
             coalesce(c.draft_count, 0) AS draft_count, coalesce(c.archived_count, 0) AS archived_count,
             coalesce(c.level_1_count, 0) AS level_1_count, coalesce(c.level_2_count, 0) AS level_2_count,
             coalesce(c.level_3_count, 0) AS level_3_count, coalesce(c.ce_certo_count, 0) AS ce_certo_count,
             coalesce(c.ce_errado_count, 0) AS ce_errado_count, coalesce(c.mix, '[]'::jsonb) AS mix
      FROM taxonomy t
      JOIN public.taxonomy_nodes n ON n.id = t.id
      JOIN public.taxonomy_nodes d ON d.id = t.discipline_id
      JOIN public.papiragram_taxonomy_order o ON o.id = n.id
      LEFT JOIN counts c ON c.node_id = n.id
    )
    SELECT jsonb_build_object(
      'topics', coalesce((SELECT jsonb_agg(to_jsonb(t) - 'canonical_path' ORDER BY canonical_path)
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
$function$;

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
  density := coalesce(config.density_tier, 'M');

  WITH stock AS MATERIALIZED (
    SELECT f.style, f.dossier_id, f.status, f.content_payload,
      CASE WHEN f.card_type = 'question' AND f.content_payload->>'formato' = 'flashcard'
           THEN 'flashcard' ELSE f.card_type::text END AS kind
    FROM public.feed_cards f
    WHERE f.primary_node_id = topic.id AND f.status IN ('gerado_ia','aprovado')
  ), types(key, kind, target) AS (
    VALUES ('questions','question',coalesce(config.target_questions, CASE density WHEN 'P' THEN 15 ELSE 35 END)),
           ('carousels','carousel',coalesce(config.target_carousels, CASE density WHEN 'P' THEN 2 ELSE 5 END)),
           ('flashcards','flashcard',coalesce(config.target_flashcards, CASE density WHEN 'P' THEN 6 ELSE 10 END)),
           ('pills','short_post',coalesce(config.target_pills, CASE density WHEN 'P' THEN 3 ELSE 5 END)),
           ('polls','poll',coalesce(config.target_polls, CASE density WHEN 'P' THEN 2 ELSE 3 END))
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

CREATE OR REPLACE FUNCTION public.factory_list_mrp(p_query text, p_limit integer, p_offset integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(public.get_mrp_production_order(n.id) ORDER BY n.canonical_path)
    FROM (
      SELECT t.id, t.canonical_path
      FROM public.papiragram_taxonomy_order t
      JOIN public.taxonomy_nodes discipline ON discipline.id = t.discipline_id
      WHERE t.is_active AND discipline.is_active AND t.id <> t.discipline_id
        AND (coalesce(trim(p_query), '') = '' OR
          strpos(lower(t.name), lower(trim(p_query))) > 0 OR t.id::text = trim(p_query)
          OR strpos(lower(discipline.name), lower(trim(p_query))) > 0
          OR discipline.id::text = trim(p_query))
      ORDER BY t.canonical_path
      LIMIT least(greatest(coalesce(p_limit, 20), 1), 51) OFFSET greatest(coalesce(p_offset, 0), 0)
    ) n
  ), '[]'::jsonb);
END;
$function$;

CREATE OR REPLACE FUNCTION public.factory_review_queue(p_dossier_id uuid, p_limit integer, p_offset integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  RETURN (
    WITH drafts AS MATERIALIZED (
      SELECT f.id, f.dossier_id, f.card_type, f.style, f.concept_key, f.content_payload, f.legal_refs,
        f.qa_flags, f.created_at,
        md5(jsonb_build_array(f.id, f.content_payload, f.qa_flags, f.legal_refs)::text) AS review_token
      FROM public.feed_cards f WHERE f.dossier_id IS NOT NULL AND f.status = 'gerado_ia'
    ), batches AS (
      SELECT d.id, d.block_slug, n.name AS topic_name, n.sort_order, o.canonical_path, count(*) AS pending
      FROM drafts f JOIN public.editorial_dossiers d ON d.id = f.dossier_id
      JOIN public.taxonomy_nodes n ON n.id = d.primary_node_id
      LEFT JOIN public.papiragram_taxonomy_order o ON o.id = n.id
      GROUP BY d.id, n.name, n.sort_order, o.canonical_path
    ), scope AS MATERIALIZED (
      SELECT * FROM drafts WHERE p_dossier_id IS NULL OR dossier_id = p_dossier_id
    ), flagged AS (
      SELECT * FROM scope WHERE qa_flags <> '[]'
      ORDER BY created_at, id
      LIMIT least(greatest(coalesce(p_limit, 20), 1), 51) OFFSET greatest(coalesce(p_offset, 0), 0)
    ), clean AS (
      SELECT * FROM scope WHERE p_dossier_id IS NOT NULL AND qa_flags = '[]'
    ), sample AS (
      SELECT * FROM clean ORDER BY md5(id::text), id LIMIT (SELECT ceil(count(*) * 0.15) FROM clean)
    )
    SELECT jsonb_build_object(
      'batches', coalesce((SELECT jsonb_agg(to_jsonb(b) - 'canonical_path' ORDER BY canonical_path ASC NULLS LAST,
        sort_order ASC NULLS LAST, topic_name ASC, block_slug, id) FROM batches b), '[]'::jsonb),
      'flagged', coalesce((SELECT jsonb_agg(to_jsonb(f) ORDER BY created_at, id) FROM flagged f), '[]'::jsonb),
      'flagged_count', (SELECT count(*) FROM scope WHERE qa_flags <> '[]'),
      'sample', coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY md5(id::text), id) FROM sample c), '[]'::jsonb),
      'clean_count', (SELECT count(*) FROM clean),
      'clean_token', (SELECT md5(string_agg(review_token, ',' ORDER BY id)) FROM clean)
    )
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_user_analytics_snapshot(p_exam_template_id uuid, p_days integer, p_include_catalog boolean)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
with recursive account as (
  select auth.uid() as user_id, now() as as_of,
    public.resolve_safe_tz(null, p.timezone) as timezone,
    (now() at time zone public.resolve_safe_tz(null, p.timezone))::date as today,
    coalesce(p_exam_template_id, p.active_exam_template_id) as template_id,
    coalesce(p.streak_count, 0) as streak,
    p.last_activity_date,
    coalesce(p.daily_goal, 15) as goal,
    coalesce(p.total_xp, 0) as xp
  from (select auth.uid() as id) u left join public.papiragram_profiles p on p.user_id = u.id
  where u.id is not null
), totals as (
  select a.*, coalesce(s.analytics_totals, '{}'::jsonb) as totals
  from account a left join lateral (
    select i.analytics_totals from public.user_card_interactions i
    where i.user_id = a.user_id and i.analytics_order is not null
    order by i.analytics_order desc limit 1
  ) s on true
), dates as (
  select a.today - g.n as date, g.n as age,
    coalesce((s.analytics_daily->>'cards')::int, 0) as total_cards,
    coalesce((s.analytics_daily->>'answers')::int, 0) as questions_answered,
    coalesce((s.analytics_daily->>'correct')::int, 0) as questions_correct,
    coalesce((s.analytics_daily->>'time_sum')::bigint, 0) as time_sum,
    coalesce((s.analytics_daily->>'time_count')::int, 0) as time_count
  from account a cross join generate_series(0, greatest(14, least(365, greatest(1, coalesce(p_days, 84)))) - 1) g(n)
  left join lateral (
    select i.analytics_daily from public.user_card_interactions i
    where i.user_id = a.user_id and i.analytics_day = a.today - g.n and i.analytics_order is not null
    order by i.analytics_order desc limit 1
  ) s on true
), weeks as (
  select max(total_cards) filter(where age = 0) as cards_today,
    coalesce(100.0 * sum(questions_correct) filter(where age < 7) /
      nullif(sum(questions_answered) filter(where age < 7), 0), 0) as last_pct,
    coalesce(100.0 * sum(questions_correct) filter(where age between 7 and 13) /
      nullif(sum(questions_answered) filter(where age between 7 and 13), 0), 0) as prev_pct
  from dates
), template as (
  select e.id, e.title from public.exam_templates e join account a on e.id = a.template_id where e.is_active
), tree as (
  select n.id as node_id, n.id as ancestor_id, n.parent_id, n.level, n.name, n.slug,
    etn.editorial_tier, etn.priority_order
  from public.taxonomy_nodes n
  left join public.exam_template_nodes etn
    on etn.node_id = n.id and etn.template_id = (select id from template)
  where n.is_active and (p_include_catalog or etn.node_id is not null or (select id from template) is null)
    and (exists (select 1 from public.papiragram_student_topics catalog where catalog.node_id = n.id)
      or (p_include_catalog and n.level = 2 and n.parent_id = (select id from public.taxonomy_nodes where slug = 'lingua-portuguesa')))
  union all
  select t.node_id, p.id, p.parent_id, p.level, t.name, t.slug, t.editorial_tier, t.priority_order
  from tree t join public.taxonomy_nodes p on p.id = t.parent_id and p.level < t.level and p.is_active
), topic_stats as (
  select t.node_id, t.slug, t.name as title, t.ancestor_id as discipline_id, t.priority_order,
    coalesce(t.editorial_tier, 'P3') as priority_tier, c.catalog_total, c.seen_cards, c.seen_ids, c.n2_n3_catalog,
    coalesce((s.analytics_topic->>'attempts')::bigint, 0) as total_attempts,
    coalesce((s.analytics_topic->>'correct')::bigint, 0) as correct_count,
    coalesce((s.analytics_topic->>'days')::int, 0) as distinct_days,
    coalesce((s.analytics_topic->>'span_days')::int, 0) as span_days,
    coalesce(100.0 * c.seen_cards / nullif(c.catalog_total, 0), 0) as unique_coverage_pct,
    coalesce(100.0 * (s.analytics_topic->>'correct')::bigint / nullif((s.analytics_topic->>'attempts')::bigint, 0), 0) as accuracy_pct,
    (s.analytics_topic->>'last')::timestamptz as last_seen_at,
    s.analytics_topic as state, coalesce(day.valid_count, 0) as daily_valid_count,
    f.node_id is not null as fsrs_exists, f.due_date as fsrs_due_at, a.as_of
  from tree t cross join account a
  left join public.papiragram_topic_progress s on s.user_id = a.user_id and s.node_id = t.node_id
  left join public.papiragram_topic_day day on day.user_id = a.user_id and day.node_id = t.node_id and day.study_date = a.today
  left join public.user_node_fsrs f on f.user_id = a.user_id and f.node_id = t.node_id
  cross join lateral (
    select count(*)::int as catalog_total, count(*) filter(where fc.seen)::int as seen_cards,
      count(*) filter(where fc.difficulty >= 2)::int as n2_n3_catalog,
      coalesce(jsonb_agg(fc.id) filter(where fc.seen), '[]'::jsonb) as seen_ids
    from (
      select card.id, public.papiragram_question_level(card.difficulty_tier::text, card.content_payload) as difficulty,
        exists (select 1 from public.user_card_interactions i where i.user_id = a.user_id
          and i.node_id = t.node_id and i.card_id = card.id and i.is_proficiency_counted and i.invalidated_at is null) as seen
      from public.feed_cards card where card.primary_node_id = t.node_id and card.card_type = 'question'
        and card.status = 'aprovado' and public.papiragram_proficiency_kind(card.card_type::text, card.content_payload) = 'objective'
    ) fc
  ) c
  where t.parent_id is null and (c.catalog_total > 0
    or (p_include_catalog and t.ancestor_id = (select id from public.taxonomy_nodes where slug = 'lingua-portuguesa')))
), topics as (
  select t.*, r.value->>'stage' as proficiency_level,
    (r.value->>'recent_accuracy_pct')::numeric as recent_accuracy_pct,
    (r.value->>'is_at_risk')::boolean as is_at_risk,
    (r.value->>'needs_review')::boolean as needs_review
  from topic_stats t cross join lateral (
    select public.compute_topic_proficiency(t.state, t.catalog_total, t.seen_cards, t.n2_n3_catalog,
      t.priority_tier, t.fsrs_exists, t.fsrs_due_at, t.as_of, null, t.daily_valid_count) as value
  ) r
), topic_json as (
  select t.*, to_jsonb(t) - array['discipline_id', 'priority_order', 'correct_count', 'seen_ids', 'state',
    'as_of', 'fsrs_due_at', 'fsrs_exists'] as payload
  from topics t
), disciplines as (
  select d.sort_order, d.name, jsonb_build_object(
    'id', d.id, 'name', d.name, 'slug', d.slug, 'accent_color', null,
    'total_topics', count(*), 'started_topics', count(*) filter(where t.total_attempts > 0),
    'coverage_pct', 100.0 * count(*) filter(where t.total_attempts > 0) / count(*),
    'accuracy_pct', coalesce(100.0 * sum(t.correct_count) / nullif(sum(t.total_attempts), 0), 0),
    'topics', jsonb_agg(t.payload || jsonb_build_object('sort_order', o.sort_order)
      order by o.canonical_path)
  ) as payload
  from topic_json t join public.taxonomy_nodes d on d.id = t.discipline_id
  join public.papiragram_taxonomy_order o on o.id = t.node_id
  group by d.id, d.sort_order, d.name, d.slug
), blind_spots as (
  select t.*, case
    when priority_tier = 'P1' and (is_at_risk or needs_review) then 1
    when priority_tier = 'P1' and proficiency_level in ('novo', 'descoberta') then 2
    when priority_tier = 'P2' and (is_at_risk or needs_review) then 3 end as severity
  from topic_json t where t.catalog_total > 0
), metrics as (
  select t.*, coalesce((totals->>'answers')::bigint, 0) as answers,
    coalesce((totals->>'correct')::bigint, 0) as correct,
    coalesce((totals->>'after_count')::bigint, 0) as after_count,
    coalesce((totals->>'after_correct')::bigint, 0) as after_correct,
    coalesce((totals->>'logged')::bigint, 0) as logged,
    coalesce((totals->>'resolved')::bigint, 0) as resolved
  from totals t
), rates as (
  select m.*, coalesce(100.0 * after_correct / nullif(after_count, 0), 0) as after_pct,
    coalesce(100.0 * (correct - after_correct) / nullif(answers - after_count, 0), 0) as without_pct
  from metrics m
)
select jsonb_build_object(
  'summary', jsonb_build_object(
    'current_streak', case when last_activity_date >= today - 1 then streak else 0 end,
    'best_streak', greatest(streak, coalesce((totals->>'best_streak')::int, 0)),
    'total_answered', answers, 'total_correct', correct,
    'accuracy_pct', coalesce(round(100.0 * correct / nullif(answers, 0), 1), 0),
    'accuracy_last_7d', round(w.last_pct, 1), 'accuracy_prev_7d', round(w.prev_pct, 1),
    'accuracy_delta_pp', round(w.last_pct - w.prev_pct, 1),
    'avg_response_ms', coalesce(round((totals->>'time_sum')::numeric / nullif((totals->>'time_count')::bigint, 0)), 0),
    'cards_today', w.cards_today, 'daily_goal', goal, 'total_xp', xp,
    'level', case when xp < 750 then 1 + xp / 150 when xp < 4750 then 6 + (xp - 750) / 400
      when xp < 16750 then 16 + (xp - 4750) / 800 else 31 + (xp - 16750) / 1500 end
  ),
  'daily_series', (select jsonb_agg(jsonb_build_object(
    'date', date, 'total_cards', total_cards, 'questions_answered', questions_answered,
    'questions_correct', questions_correct,
    'accuracy_pct', coalesce(round(100.0 * questions_correct / nullif(questions_answered, 0), 1), 0),
    'avg_time_ms', coalesce(round(time_sum::numeric / nullif(time_count, 0)), 0),
    'intensity', case when total_cards = 0 then 0 when total_cards < 10 then 1
      when total_cards < 20 then 2 when total_cards < 30 then 3 else 4 end
  ) order by date) from dates where age < greatest(1, coalesce(p_days, 84))),
  'edital_overview', (select jsonb_build_object(
    'template_id', (select id from template), 'template_title', (select title from template),
    'total_topics', count(*), 'started_topics', count(*) filter(where total_attempts > 0),
    'coverage_pct', coalesce(100.0 * count(*) filter(where total_attempts > 0) / nullif(count(*), 0), 0),
    'overall_accuracy_pct', coalesce(100.0 * sum(correct_count) / nullif(sum(total_attempts), 0), 0),
    'proficiency_counts', jsonb_build_object('novo', count(*) filter(where proficiency_level = 'novo'),
      'descoberta', count(*) filter(where proficiency_level = 'descoberta'),
      'consolidacao', count(*) filter(where proficiency_level = 'consolidacao'),
      'dominado', count(*) filter(where proficiency_level = 'dominado'),
      'perito', count(*) filter(where proficiency_level = 'perito'))
  ) from topics),
  'disciplines', coalesce((select jsonb_agg(payload order by sort_order ASC NULLS LAST, name ASC) from disciplines), '[]'::jsonb),
  'blind_spots', coalesce((select jsonb_agg(payload order by severity, priority_order, recent_accuracy_pct, node_id)
    from (select * from blind_spots where severity is not null
      order by severity, priority_order, recent_accuracy_pct, node_id limit 5) b), '[]'::jsonb),
  'retention', jsonb_build_object(
    'error_notebook', jsonb_build_object('total_logged', logged, 'resolved_count', resolved,
      'pending_count', logged - resolved, 'recovery_rate_pct', coalesce(round(100.0 * resolved / nullif(logged, 0), 1), 0)),
    'sandwich_protocol', jsonb_build_object('after_carousel_count', after_count, 'after_carousel_accuracy_pct', round(after_pct, 1),
      'without_carousel_count', answers - after_count, 'without_carousel_accuracy_pct', round(without_pct, 1),
      'lift_pp', round(after_pct - without_pct, 1)),
    'speed_profile', (select jsonb_object_agg(b.band, jsonb_build_object('count', b.n, 'correct', b.c,
      'accuracy_pct', coalesce(round(100.0 * b.c / nullif(b.n, 0), 1), 0)))
      from (select band, coalesce((totals->>(band || '_count'))::bigint, 0) as n,
        coalesce((totals->>(band || '_correct'))::bigint, 0) as c
        from unnest(array['fast', 'ideal', 'slow']) as band) b)
  ),
  'client_context', jsonb_build_object(
    'today', today, 'timezone', timezone, 'time_sum', coalesce((totals->>'time_sum')::bigint, 0),
    'time_count', coalesce((totals->>'time_count')::bigint, 0),
    'today_time_sum', (select time_sum from dates where age = 0),
    'today_time_count', (select time_count from dates where age = 0),
    'after_correct', after_correct,
    'topics', coalesce((select jsonb_object_agg(node_id, coalesce(state, '{}'::jsonb) || jsonb_build_object(
      'seen_ids', seen_ids, 'recent', coalesce(state->'recent', '[]'::jsonb), 'correct', correct_count,
      'fsrs_exists', fsrs_exists, 'fsrs_due_at', fsrs_due_at, 'daily_valid_count', daily_valid_count))
      from topics), '{}'::jsonb)
  )
)
from rates cross join weeks w;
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
      tn_node.sort_order,
      o.canonical_path,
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
      COALESCE(ROUND((SUM(correct_count)::NUMERIC / NULLIF(SUM(attempts_count), 0)) * 100, 1), 0) AS accuracy_pct,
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
