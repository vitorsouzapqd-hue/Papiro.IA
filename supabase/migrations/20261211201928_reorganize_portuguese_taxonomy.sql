SET LOCAL lock_timeout = '5s';

LOCK TABLE public.taxonomy_nodes, public.feed_cards, public.user_card_interactions,
  public.papiragram_topic_progress, public.papiragram_topic_day, public.user_node_fsrs,
  public.exam_template_nodes, public.user_active_nodes, public.editorial_mrp_targets,
  public.editorial_dossiers IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE lp_canonical ON COMMIT DROP AS
SELECT n.id, spec.name, spec.ord
FROM (VALUES
  ('lp-top-ortografia', 'Ortografia', 1),
  ('lp-top-acentuacao', 'Acentuação', 2),
  ('lp-top-formacao-de-palavras', 'Formação de palavras', 3),
  ('lp-top-substantivo-artigo-numeral-adjetivo-adverbio-preposicao-interjeicao-e-co', 'Classes de palavras', 4),
  ('lp-top-pronome-e-colocacao-pronominal', 'Pronome e colocação pronominal', 5),
  ('lp-top-verbo', 'Verbo', 6),
  ('lp-top-sintaxe', 'Sintaxe do período simples', 7),
  ('lp-top-periodo-composto-coordenacao-e-subordinacao', 'Sintaxe do período composto', 8),
  ('lp-top-pontuacao', 'Pontuação', 9),
  ('lp-top-funcoes-do-que-e-de-outros-pronomes', 'Funções do QUE e de outros pronomes', 10),
  ('lp-top-vozes-verbais-e-funcoes-do-se', 'Vozes verbais e funções do SE', 11),
  ('lp-top-concordancia', 'Concordância', 12),
  ('lp-top-regencia', 'Regência', 13),
  ('lp-top-crase', 'Crase', 14),
  ('lp-top-interpretacao-e-compreensao-textual', 'Interpretação e compreensão textual', 15),
  ('lp-top-semantica-e-significacao-das-palavras', 'Semântica e significação das palavras', 16),
  ('lp-top-coesao-e-coerencia', 'Coesão e coerência', 17),
  ('lp-top-tipos-e-generos-textuais', 'Tipos e gêneros textuais', 18),
  ('lp-top-analise-e-reescrita-de-frases', 'Análise e reescrita de frases', 19),
  ('lp-top-discurso-direto-e-indireto', 'Discurso direto e indireto', 20),
  ('lp-top-figuras-de-linguagem', 'Figuras de linguagem', 21),
  ('lp-top-elementos-da-comunicacao-e-funcoes-da-linguagem', 'Elementos da comunicação e funções da linguagem', 22),
  ('lp-top-redacao-oficial', 'Redação Oficial', 23)
) AS spec(slug, name, ord)
JOIN public.taxonomy_nodes n ON n.slug = spec.slug
JOIN public.taxonomy_nodes p ON p.id = n.parent_id AND p.slug = 'lingua-portuguesa';

CREATE TEMP TABLE lp_merge ON COMMIT DROP AS
SELECT old.id AS src, target.id AS dst
FROM (VALUES
  ('lp-top-porques', 'lp-top-ortografia'),
  ('lp-top-hifen', 'lp-top-ortografia'),
  ('lp-pontuacao-crase', 'lp-top-pontuacao'),
  ('lp-crase-proibida', 'lp-top-crase'),
  ('lp-crase-facultativa', 'lp-top-crase'),
  ('lp-virgula-adjunto', 'lp-top-pontuacao'),
  ('lp-adjetivas', 'lp-top-periodo-composto-coordenacao-e-subordinacao'),
  ('lp-concordancia-haver', 'lp-top-concordancia'),
  ('lp-particula-se', 'lp-top-vozes-verbais-e-funcoes-do-se')
) AS spec(old_slug, target_slug)
JOIN public.taxonomy_nodes old ON old.slug = spec.old_slug
JOIN public.taxonomy_nodes target ON target.slug = spec.target_slug;

CREATE TEMP TABLE lp_affected ON COMMIT DROP AS
SELECT src AS id FROM lp_merge
UNION SELECT dst FROM lp_merge
UNION SELECT id FROM public.taxonomy_nodes WHERE slug = 'lp-morfologia-sintaxe';

DO $$
BEGIN
  IF (SELECT count(*) FROM lp_canonical) <> 23 OR (SELECT count(*) FROM lp_merge) <> 9
    OR (SELECT count(*) FROM lp_affected) <> 16 THEN
    RAISE EXCEPTION 'O inventário de Português mudou';
  END IF;
  IF EXISTS (SELECT 1 FROM public.feed_cards f JOIN lp_merge m ON m.src = f.primary_node_id WHERE f.dossier_id IS NOT NULL)
     OR EXISTS (SELECT 1 FROM public.editorial_mrp_targets e JOIN lp_merge m ON m.src = e.primary_node_id)
     OR EXISTS (SELECT 1 FROM public.editorial_dossiers e JOIN lp_merge m ON m.src = e.primary_node_id)
     OR EXISTS (SELECT 1 FROM public.user_card_interactions i JOIN public.feed_cards f ON f.id = i.card_id
       LEFT JOIN lp_merge primary_map ON primary_map.src = f.primary_node_id
       LEFT JOIN lp_merge interaction_map ON interaction_map.src = i.node_id
       WHERE (primary_map.src IS NOT NULL OR interaction_map.src IS NOT NULL)
         AND i.node_id IS DISTINCT FROM f.primary_node_id) THEN
    RAISE EXCEPTION 'Há vínculos adicionais para inspecionar antes da fusão';
  END IF;
END $$;

CREATE TABLE papiragram_private.portuguese_taxonomy_history (
  source_table text NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  row_data jsonb NOT NULL
);
ALTER TABLE papiragram_private.portuguese_taxonomy_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON papiragram_private.portuguese_taxonomy_history FROM PUBLIC, anon, authenticated, service_role;
CREATE INDEX portuguese_taxonomy_history_user_idx
  ON papiragram_private.portuguese_taxonomy_history (user_id) WHERE user_id IS NOT NULL;

INSERT INTO papiragram_private.portuguese_taxonomy_history (source_table, user_id, row_data)
SELECT 'taxonomy_nodes', NULL::uuid, to_jsonb(n) FROM public.taxonomy_nodes n
  WHERE n.id IN (SELECT id FROM lp_affected UNION SELECT id FROM lp_canonical)
UNION ALL
SELECT 'feed_cards', NULL, jsonb_build_object('id', f.id, 'primary_node_id', f.primary_node_id,
  'secondary_node_ids', f.secondary_node_ids, 'updated_at', f.updated_at)
FROM public.feed_cards f WHERE EXISTS (SELECT 1 FROM lp_merge m WHERE m.src = f.primary_node_id OR m.src = ANY(f.secondary_node_ids))
UNION ALL
SELECT 'user_card_interactions', i.user_id, jsonb_build_object('id', i.id, 'node_id', i.node_id,
  'analytics_topic', i.analytics_topic, 'is_proficiency_counted', i.is_proficiency_counted)
FROM public.user_card_interactions i WHERE i.node_id IN (SELECT id FROM lp_affected)
UNION ALL
SELECT 'papiragram_topic_progress', t.user_id, to_jsonb(t) FROM public.papiragram_topic_progress t JOIN lp_affected a ON t.node_id = a.id
UNION ALL
SELECT 'papiragram_topic_day', t.user_id, to_jsonb(t) FROM public.papiragram_topic_day t JOIN lp_affected a ON t.node_id = a.id
UNION ALL
SELECT 'user_node_fsrs', t.user_id, to_jsonb(t) FROM public.user_node_fsrs t JOIN lp_affected a ON t.node_id = a.id
UNION ALL
SELECT 'exam_template_nodes', NULL, to_jsonb(t) FROM public.exam_template_nodes t JOIN lp_affected a ON t.node_id = a.id
UNION ALL
SELECT 'user_active_nodes', t.user_id, to_jsonb(t) FROM public.user_active_nodes t JOIN lp_affected a ON t.node_id = a.id;

UPDATE public.taxonomy_nodes n SET name = c.name, sort_order = c.ord
FROM lp_canonical c WHERE n.id = c.id;

UPDATE public.feed_cards f SET primary_node_id = m.dst FROM lp_merge m WHERE f.primary_node_id = m.src;
UPDATE public.feed_cards f SET secondary_node_ids = ARRAY(
  SELECT coalesce(m.dst, a.id) FROM unnest(f.secondary_node_ids) WITH ORDINALITY AS a(id, ord)
  LEFT JOIN lp_merge m ON m.src = a.id GROUP BY coalesce(m.dst, a.id) ORDER BY min(a.ord))
WHERE EXISTS (SELECT 1 FROM lp_merge m WHERE m.src = ANY(f.secondary_node_ids));

CREATE TEMP TABLE lp_replay ON COMMIT DROP AS
SELECT DISTINCT i.user_id, m.dst FROM public.user_card_interactions i JOIN lp_merge m ON m.src = i.node_id;

UPDATE public.user_card_interactions i SET node_id = m.dst FROM lp_merge m WHERE i.node_id = m.src;

INSERT INTO public.exam_template_nodes (template_id, node_id, priority_order, weight, editorial_tier)
SELECT t.template_id, m.dst, min(t.priority_order), max(t.weight), min(t.editorial_tier)
FROM public.exam_template_nodes t JOIN lp_merge m ON t.node_id = m.src GROUP BY t.template_id, m.dst
ON CONFLICT (template_id, node_id) DO UPDATE SET
  priority_order = least(exam_template_nodes.priority_order, excluded.priority_order),
  weight = greatest(exam_template_nodes.weight, excluded.weight),
  editorial_tier = least(exam_template_nodes.editorial_tier, excluded.editorial_tier);
DELETE FROM public.exam_template_nodes t USING lp_merge m WHERE t.node_id = m.src;

INSERT INTO public.user_active_nodes (user_id, node_id, discipline_id, created_at, template_id)
SELECT DISTINCT ON (t.user_id, t.template_id, m.dst) t.user_id, m.dst, t.discipline_id, t.created_at, t.template_id
FROM public.user_active_nodes t JOIN lp_merge m ON t.node_id = m.src
ORDER BY t.user_id, t.template_id, m.dst, t.created_at, t.node_id
ON CONFLICT (user_id, template_id, node_id) DO UPDATE SET created_at = least(user_active_nodes.created_at, excluded.created_at);
DELETE FROM public.user_active_nodes t USING lp_merge m WHERE t.node_id = m.src;

-- Seed the destination with the most recently reviewed schedule when it has no schedule.
WITH source AS (
  SELECT DISTINCT ON (f.user_id, m.dst) f.*, m.dst
  FROM public.user_node_fsrs f JOIN lp_merge m ON f.node_id = m.src
  ORDER BY f.user_id, m.dst, f.last_review_at DESC NULLS LAST, f.due_date, f.node_id
)
INSERT INTO public.user_node_fsrs
SELECT user_id, dst, discipline_id, focus_state, stability, difficulty, elapsed_days,
  scheduled_days, reps, lapses, fsrs_state, due_date, last_review_at, last_error_at,
  needs_sandwich_reinforcement, attempts_count, correct_count, last_sandwich_failed FROM source
ON CONFLICT (user_id, node_id) DO NOTHING;

-- Reuse the production proficiency engine for users who actually studied a merged topic.
DO $$
DECLARE pair record;
BEGIN
  FOR pair IN SELECT user_id, dst FROM lp_replay ORDER BY user_id, dst LOOP
    PERFORM papiragram_private.replay_topic(pair.user_id, pair.dst);
  END LOOP;
END $$;

UPDATE public.taxonomy_nodes n SET is_active = false
WHERE (n.id IN (SELECT src FROM lp_merge) OR n.slug = 'lp-morfologia-sintaxe') AND n.is_active;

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
    SELECT jsonb_agg(public.get_mrp_production_order(n.id) ORDER BY n.group_name, n.topic_order, n.name, n.id)
    FROM (
      SELECT t.id, t.name, coalesce(portuguese.name, t.name) AS group_name,
        CASE WHEN portuguese.id IS NOT NULL THEN t.sort_order ELSE 0 END AS topic_order
      FROM public.taxonomy_nodes t
      LEFT JOIN public.taxonomy_nodes portuguese ON portuguese.id = t.parent_id
        AND portuguese.slug = 'lingua-portuguesa'
      WHERE t.is_active AND t.level > 1 AND (coalesce(trim(p_query), '') = '' OR
        strpos(lower(t.name), lower(trim(p_query))) > 0 OR t.id::text = trim(p_query)
        OR strpos(lower(portuguese.name), lower(trim(p_query))) > 0
        OR portuguese.id::text = trim(p_query))
      ORDER BY group_name, topic_order, t.name, t.id
      LIMIT least(greatest(coalesce(p_limit, 20), 1), 51) OFFSET greatest(coalesce(p_offset, 0), 0)
    ) n
  ), '[]'::jsonb);
END;
$function$
;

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
    'topics', jsonb_agg(t.payload order by
      case when d.slug = 'lingua-portuguesa' then n.sort_order end,
      t.priority_order, t.title, t.node_id)
  ) as payload
  from topic_json t join public.taxonomy_nodes d on d.id = t.discipline_id
  join public.taxonomy_nodes n on n.id = t.node_id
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
  'disciplines', coalesce((select jsonb_agg(payload order by sort_order, name) from disciplines), '[]'::jsonb),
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
$function$
;

DO $$
DECLARE
  discipline uuid := (SELECT id FROM public.taxonomy_nodes WHERE slug = 'lingua-portuguesa');
BEGIN
  IF (SELECT count(*) FROM public.taxonomy_nodes WHERE parent_id = discipline AND is_active) <> 23
    OR EXISTS (SELECT 1 FROM lp_canonical c JOIN public.taxonomy_nodes n ON c.id = n.id
       WHERE NOT n.is_active OR n.level <> 2 OR n.sort_order <> c.ord OR n.name <> c.name)
    OR EXISTS (SELECT 1 FROM public.feed_cards f LEFT JOIN public.taxonomy_nodes n ON n.id = f.primary_node_id
       WHERE (f.primary_node_id IS NOT NULL AND n.id IS NULL)
          OR (f.discipline_id = discipline AND (n.id IS NULL OR NOT n.is_active)))
    OR EXISTS (SELECT 1 FROM public.user_card_interactions i JOIN lp_merge m ON m.src = i.node_id)
    OR EXISTS (SELECT 1 FROM public.feed_cards f JOIN lp_merge m ON m.src = f.primary_node_id OR m.src = ANY(f.secondary_node_ids))
    THEN RAISE EXCEPTION 'Falha na integridade da taxonomia de Português';
  END IF;
END $$;
