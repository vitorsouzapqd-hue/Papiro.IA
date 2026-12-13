BEGIN;

ALTER TABLE public.editorial_dossiers
  ADD COLUMN IF NOT EXISTS batch_id text CHECK (batch_id ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  DROP CONSTRAINT IF EXISTS editorial_dossiers_primary_node_id_block_slug_key;

CREATE UNIQUE INDEX IF NOT EXISTS editorial_dossiers_legacy_node_block
  ON public.editorial_dossiers (primary_node_id, block_slug) WHERE batch_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS editorial_dossiers_node_batch
  ON public.editorial_dossiers (primary_node_id, batch_id) WHERE batch_id IS NOT NULL;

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
  production_blocked boolean;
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
  production_blocked := NOT topic.is_active OR EXISTS (
    SELECT 1 FROM public.taxonomy_nodes child WHERE child.parent_id = topic.id AND child.is_active
  );
  density := coalesce(config.density_tier, CASE WHEN topic.is_active AND production_blocked THEN 'G' ELSE 'M' END);

  WITH stock AS MATERIALIZED (
    SELECT f.style, f.dossier_id, f.status, f.content_payload,
      CASE WHEN f.card_type = 'question' AND f.content_payload->>'formato' = 'flashcard'
           THEN 'flashcard' ELSE f.card_type::text END AS kind
    FROM public.feed_cards f
    WHERE f.primary_node_id = topic.id AND f.status IN ('gerado_ia','aprovado')
  ), returned AS (
    SELECT f.id, d.block_slug, d.batch_id, f.dossier_id, f.content_payload->>'sub_angle' AS sub_angle,
      decision.reason, decision.reviewer_id, decision.returned_at
    FROM public.feed_cards f JOIN public.editorial_dossiers d ON d.id = f.dossier_id
    JOIN LATERAL (
      SELECT x.reason, x.reviewer_id, x.returned_at
      FROM public.editorial_factory_returns x WHERE x.card_id = f.id ORDER BY x.id DESC LIMIT 1
    ) decision ON true
    WHERE f.primary_node_id = topic.id AND f.status = 'arquivado' AND f.reviewed_by IS NULL
  ), occupied_angles AS (
    SELECT dossier_id, content_payload->>'sub_angle' AS sub_angle FROM stock WHERE content_payload ? 'sub_angle'
    UNION ALL
    SELECT dossier_id, sub_angle FROM returned WHERE sub_angle IS NOT NULL
  ), types(key, kind, target) AS (
    VALUES ('questions','question',coalesce(config.target_questions,
             CASE WHEN production_blocked THEN 0 ELSE CASE density WHEN 'P' THEN 25 WHEN 'G' THEN 100 ELSE 50 END END)),
           ('carousels','carousel',coalesce(config.target_carousels, 0)),
           ('flashcards','flashcard',coalesce(config.target_flashcards, 0)),
           ('pills','short_post',coalesce(config.target_pills, 0)),
           ('polls','poll',coalesce(config.target_polls, 0))
  ), balance AS (
    SELECT t.key, t.target,
      count(s.kind) FILTER (WHERE s.status = 'aprovado') AS published,
      count(s.kind) FILTER (WHERE s.status = 'aprovado' AND s.dossier_id IS NOT NULL) AS replacement,
      count(s.kind) FILTER (WHERE s.status = 'gerado_ia' AND s.dossier_id IS NOT NULL) AS pending
    FROM types t LEFT JOIN stock s ON s.kind = t.kind
    GROUP BY t.key, t.target
  ), distributions(dimension, bucket, share, previous) AS (
    VALUES ('style','papiragram',30,0), ('style','cebraspe',25,30), ('style','fgv',25,55), ('style','fcc',20,80),
           ('difficulty','N1',40,0), ('difficulty','N2',40,40), ('difficulty','N3',20,80)
  ), question_stock AS (
    SELECT s.style, CASE s.content_payload->>'cognitive_tier' WHEN 'memorizacao' THEN 'N1'
      WHEN 'atencao' THEN 'N2' WHEN 'caso_concreto' THEN 'N3' END AS level, count(*) AS quantity
    FROM stock s WHERE s.kind = 'question' AND s.dossier_id IS NOT NULL GROUP BY 1, 2
  ), detail AS (
    SELECT dimension, bucket, share, greatest(
      round(t.target::numeric * (d.share + d.previous) / 100.0) - round(t.target::numeric * d.previous / 100.0) -
      coalesce((SELECT sum(s.quantity) FROM question_stock s WHERE
        CASE d.dimension WHEN 'style' THEN s.style ELSE s.level END = d.bucket), 0), 0
    ) AS gap
    FROM distributions d CROSS JOIN types t WHERE t.key = 'questions'
  )
  SELECT jsonb_build_object(
    'primary_node_id', topic.id, 'topic_name', topic.name, 'discipline_id', discipline.id, 'discipline_name', discipline.name,
    'sort_order', topic.sort_order, 'factory_matrix_version', 2, 'production_blocked', production_blocked,
    'question_stock', coalesce((
      SELECT jsonb_object_agg(style, levels) FROM (
        SELECT style, jsonb_object_agg(level, quantity) AS levels FROM question_stock
        WHERE level IS NOT NULL AND style IN ('papiragram','cebraspe','fgv','fcc') GROUP BY style
      ) grouped
    ), '{}'::jsonb),
    'density_tier', density, 'priority', coalesce(config.priority, 'P1'),
    'target_overrides', jsonb_build_object('questions', config.target_questions, 'carousels', config.target_carousels,
      'flashcards', config.target_flashcards, 'pills', config.target_pills, 'polls', config.target_polls),
    'returned_cards', coalesce((
      SELECT jsonb_agg(to_jsonb(r) ORDER BY r.returned_at DESC, r.id) FROM returned r
    ), '[]'::jsonb),
    'legacy_count', (SELECT count(*) FROM stock WHERE status = 'aprovado' AND dossier_id IS NULL),
    'replacement_total', sum(b.replacement),
    'approval_gap', sum(CASE WHEN production_blocked THEN 0 ELSE greatest(b.target - b.replacement, 0) END),
    'gap_total', sum(CASE WHEN production_blocked THEN 0 ELSE greatest(b.target - b.replacement - b.pending, 0) END),
    'targets', jsonb_object_agg(b.key, b.target), 'published', jsonb_object_agg(b.key, b.published),
    'replacement', jsonb_object_agg(b.key, b.replacement), 'pending', jsonb_object_agg(b.key, b.pending),
    'gaps', jsonb_object_agg(b.key, CASE WHEN production_blocked THEN 0 ELSE greatest(b.target - b.replacement - b.pending, 0) END),
    'can_archive', NOT production_blocked AND bool_and(b.replacement >= b.target) AND
      sum(b.replacement) > 0 AND EXISTS (SELECT 1 FROM stock WHERE status = 'aprovado' AND dossier_id IS NULL),
    'style_mix', (SELECT jsonb_object_agg(bucket, share) FROM detail WHERE dimension = 'style'),
    'difficulty_mix', (SELECT jsonb_object_agg(bucket, share) FROM detail WHERE dimension = 'difficulty'),
    'style_gaps', (SELECT jsonb_object_agg(bucket, CASE WHEN production_blocked THEN 0 ELSE gap END) FROM detail WHERE dimension = 'style'),
    'difficulty_gaps', (SELECT jsonb_object_agg(bucket, CASE WHEN production_blocked THEN 0 ELSE gap END) FROM detail WHERE dimension = 'difficulty'),
    'dossier_sub_angles', coalesce((
      SELECT jsonb_object_agg(dossier_id, angles) FROM (
        SELECT dossier_id, jsonb_agg(DISTINCT sub_angle) AS angles
        FROM occupied_angles WHERE dossier_id IS NOT NULL GROUP BY dossier_id
      ) grouped
    ), '{}'::jsonb),
    'blocked_sub_angles', coalesce(
      (SELECT jsonb_agg(DISTINCT sub_angle) FROM occupied_angles), '[]'::jsonb)
  ) INTO result FROM balance b;
  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.factory_stage_batch(p_dossier jsonb, p_cards jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  dossier public.editorial_dossiers%ROWTYPE := jsonb_populate_record(NULL::public.editorial_dossiers, p_dossier);
  inserted integer;
  revised integer;
  new_questions integer;
  question_gap integer;
BEGIN
  IF current_user <> 'service_role' AND NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso da fábrica obrigatório.' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(p_cards) IS DISTINCT FROM 'array' OR dossier.status IS DISTINCT FROM 'aprovado' THEN
    RAISE EXCEPTION 'Lote editorial inválido.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_cards) = 0 THEN RAISE EXCEPTION 'Lote vazio.' USING ERRCODE = '22023'; END IF;
  PERFORM 1 FROM public.taxonomy_nodes WHERE id = dossier.primary_node_id AND is_active FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Assunto inativo ou inexistente.' USING ERRCODE = '22023'; END IF;
  IF EXISTS (SELECT 1 FROM public.taxonomy_nodes child WHERE child.parent_id = dossier.primary_node_id AND child.is_active) THEN
    RAISE EXCEPTION 'Produção disponível somente em folhas ativas do assunto.' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_populate_recordset(NULL::public.feed_cards, p_cards) c
    WHERE c.primary_node_id IS DISTINCT FROM dossier.primary_node_id OR c.dossier_id IS DISTINCT FROM dossier.id
      OR c.status IS DISTINCT FROM 'gerado_ia' OR c.content_payload->>'sub_angle' IS NULL
  ) OR EXISTS (
    SELECT c.content_payload->>'sub_angle'
    FROM jsonb_populate_recordset(NULL::public.feed_cards, p_cards) c
    GROUP BY 1 HAVING count(*) > 1
  ) THEN RAISE EXCEPTION 'Cards inválidos ou ângulos duplicados.' USING ERRCODE = '22023'; END IF;

  IF dossier.batch_id IS NOT NULL THEN
    SELECT count(*) INTO new_questions
    FROM jsonb_populate_recordset(NULL::public.feed_cards, p_cards) c
    WHERE c.card_type = 'question' AND NOT EXISTS (SELECT 1 FROM public.feed_cards f WHERE f.id = c.id);
    IF new_questions > 0 THEN
      question_gap := (public.get_mrp_production_order(dossier.primary_node_id)->'gaps'->>'questions')::integer;
      IF new_questions > question_gap THEN
        RAISE EXCEPTION 'A lacuna de questões mudou. Gere uma nova ordem de produção.' USING ERRCODE = '22023';
      END IF;
    END IF;
  END IF;

  PERFORM f.id FROM public.feed_cards f
  WHERE f.dossier_id = dossier.id ORDER BY f.id FOR UPDATE;

  INSERT INTO public.editorial_dossiers (id, primary_node_id, batch_id, block_slug, source_title, page_range, atomic_facts,
    normative_conflicts, divergences, mnemonics, jurisprudence, exam_insights, missing_gaps, status)
  VALUES (dossier.id, dossier.primary_node_id, dossier.batch_id, dossier.block_slug, dossier.source_title, dossier.page_range,
    dossier.atomic_facts, dossier.normative_conflicts, dossier.divergences, dossier.mnemonics,
    dossier.jurisprudence, dossier.exam_insights, dossier.missing_gaps, dossier.status)
  ON CONFLICT (id) DO UPDATE SET source_title = excluded.source_title, page_range = excluded.page_range,
    atomic_facts = excluded.atomic_facts, normative_conflicts = excluded.normative_conflicts,
    divergences = excluded.divergences, mnemonics = excluded.mnemonics, jurisprudence = excluded.jurisprudence,
    exam_insights = excluded.exam_insights, missing_gaps = excluded.missing_gaps, status = excluded.status
  WHERE NOT EXISTS (
    SELECT 1 FROM public.feed_cards f WHERE f.dossier_id = dossier.id
      AND (f.status = 'aprovado' OR f.reviewed_by IS NOT NULL)
  );

  IF NOT EXISTS (
    SELECT 1 FROM public.editorial_dossiers d WHERE d.id = dossier.id
      AND to_jsonb(d) - 'created_at' = to_jsonb(dossier) - 'created_at'
  ) THEN RAISE EXCEPTION 'Este dossiê já foi enviado com outra versão.' USING ERRCODE = '23505'; END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_populate_recordset(NULL::public.feed_cards, p_cards) c
    JOIN public.feed_cards f ON f.primary_node_id = c.primary_node_id
      AND f.content_payload->>'sub_angle' = c.content_payload->>'sub_angle' AND f.id <> c.id
    WHERE f.status IN ('aprovado','gerado_ia') OR (f.status = 'arquivado' AND f.reviewed_by IS NULL AND EXISTS (
      SELECT 1 FROM public.editorial_factory_returns r WHERE r.card_id = f.id
    ))
  ) THEN RAISE EXCEPTION 'Há ângulos já usados por outro lote.' USING ERRCODE = '23505'; END IF;

  INSERT INTO public.feed_cards (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload,
    concept_key, legal_refs, style, trap_type, cluster_id, software_env, dossier_id, qa_flags)
  SELECT c.id, c.card_type, 'gerado_ia', c.discipline_id, c.primary_node_id, c.difficulty_tier, c.content_payload,
    c.concept_key, c.legal_refs, c.style, c.trap_type, c.cluster_id, c.software_env, c.dossier_id, c.qa_flags
  FROM jsonb_populate_recordset(NULL::public.feed_cards, p_cards) c
  ON CONFLICT (id) DO NOTHING;
  GET DIAGNOSTICS inserted = ROW_COUNT;
  UPDATE public.feed_cards f SET status = 'gerado_ia', content_payload = c.content_payload, concept_key = c.concept_key,
    legal_refs = c.legal_refs, qa_flags = c.qa_flags, style = c.style, trap_type = c.trap_type,
    software_env = c.software_env, cluster_id = c.cluster_id, card_type = c.card_type, difficulty_tier = c.difficulty_tier,
    updated_at = now()
  FROM jsonb_populate_recordset(NULL::public.feed_cards, p_cards) c
  WHERE c.id = f.id AND f.dossier_id = dossier.id AND f.reviewed_by IS NULL
    AND (f.status = 'gerado_ia' OR (f.status = 'arquivado' AND EXISTS (
      SELECT 1 FROM public.editorial_factory_returns r WHERE r.card_id = f.id
    )))
    AND (f.content_payload, f.concept_key, f.legal_refs, f.qa_flags, f.style, f.trap_type, f.software_env,
      f.cluster_id, f.card_type, f.difficulty_tier)
      IS DISTINCT FROM (c.content_payload, c.concept_key, c.legal_refs, c.qa_flags, c.style, c.trap_type, c.software_env,
      c.cluster_id, c.card_type, c.difficulty_tier);
  GET DIAGNOSTICS revised = ROW_COUNT;
  IF EXISTS (
    SELECT 1 FROM jsonb_populate_recordset(NULL::public.feed_cards, p_cards) c
    JOIN public.feed_cards f ON f.id = c.id
    WHERE (f.content_payload, f.dossier_id, f.concept_key, f.legal_refs, f.qa_flags, f.style, f.trap_type,
      f.software_env, f.cluster_id, f.card_type, f.difficulty_tier, f.primary_node_id, f.discipline_id)
      IS DISTINCT FROM (c.content_payload, c.dossier_id, c.concept_key, c.legal_refs, c.qa_flags, c.style, c.trap_type,
      c.software_env, c.cluster_id, c.card_type, c.difficulty_tier, c.primary_node_id, c.discipline_id)
  ) THEN RAISE EXCEPTION 'Um card já foi enviado com outros dados. A versão publicada foi preservada.' USING ERRCODE = '23505'; END IF;
  RETURN jsonb_build_object('inserted', inserted, 'revised', revised, 'existing', jsonb_array_length(p_cards) - inserted - revised);
END;
$function$;

NOTIFY pgrst, 'reload schema';
COMMIT;
