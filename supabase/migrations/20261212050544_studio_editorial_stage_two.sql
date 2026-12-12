-- Studio Editorial: planejamento, substituição e decisões da Fábrica v2.
BEGIN;

CREATE TABLE public.editorial_factory_returns (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  card_id uuid NOT NULL REFERENCES public.feed_cards(id),
  reviewer_id uuid NOT NULL,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 2000),
  returned_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX editorial_factory_returns_card ON public.editorial_factory_returns (card_id, id DESC);
ALTER TABLE public.editorial_factory_returns ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.editorial_factory_returns FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.editorial_factory_returns TO authenticated;
GRANT SELECT ON public.editorial_factory_returns TO service_role;
CREATE POLICY editorial_factory_returns_admin_read ON public.editorial_factory_returns FOR SELECT TO authenticated
  USING ((SELECT public.is_papiragram_admin()));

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
      round(t.target::numeric * (d.share + d.previous) / 100.0) - round(t.target::numeric * d.previous / 100.0) -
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
    'target_overrides', jsonb_build_object('questions', config.target_questions, 'carousels', config.target_carousels,
      'flashcards', config.target_flashcards, 'pills', config.target_pills, 'polls', config.target_polls),
    'returned_cards', coalesce((
      SELECT jsonb_agg(to_jsonb(r) ORDER BY r.returned_at DESC, r.id)
      FROM (
        SELECT f.id, d.block_slug, f.dossier_id, f.content_payload->>'sub_angle' AS sub_angle,
          decision.reason, decision.reviewer_id, decision.returned_at
        FROM public.feed_cards f JOIN public.editorial_dossiers d ON d.id = f.dossier_id
        JOIN LATERAL (
          SELECT x.reason, x.reviewer_id, x.returned_at
          FROM public.editorial_factory_returns x WHERE x.card_id = f.id ORDER BY x.id DESC LIMIT 1
        ) decision ON true
        WHERE f.primary_node_id = topic.id AND f.status = 'arquivado' AND f.reviewed_by IS NULL
      ) r
    ), '[]'::jsonb),
    'legacy_count', (SELECT count(*) FROM stock WHERE status = 'aprovado' AND dossier_id IS NULL),
    'replacement_total', sum(b.replacement),
    'approval_gap', sum(CASE density WHEN 'G' THEN 0 ELSE greatest(b.target - b.replacement, 0) END),
    'gap_total', sum(CASE density WHEN 'G' THEN 0 ELSE greatest(b.target - b.replacement - b.pending, 0) END),
    'targets', jsonb_object_agg(b.key, b.target), 'published', jsonb_object_agg(b.key, b.published),
    'replacement', jsonb_object_agg(b.key, b.replacement), 'pending', jsonb_object_agg(b.key, b.pending),
    'gaps', jsonb_object_agg(b.key, CASE density WHEN 'G' THEN 0 ELSE greatest(b.target - b.replacement - b.pending, 0) END),
    'can_archive', density <> 'G' AND bool_and(b.replacement >= b.target) AND
      sum(b.replacement) > 0 AND EXISTS (SELECT 1 FROM stock WHERE status = 'aprovado' AND dossier_id IS NULL),
    'style_mix', (SELECT jsonb_object_agg(bucket, share) FROM detail WHERE dimension = 'style'),
    'difficulty_mix', (SELECT jsonb_object_agg(bucket, share) FROM detail WHERE dimension = 'difficulty'),
    'style_gaps', (SELECT jsonb_object_agg(bucket, CASE density WHEN 'G' THEN 0 ELSE gap END) FROM detail WHERE dimension = 'style'),
    'difficulty_gaps', (SELECT jsonb_object_agg(bucket, CASE density WHEN 'G' THEN 0 ELSE gap END) FROM detail WHERE dimension = 'difficulty'),
    'dossier_sub_angles', coalesce((
      SELECT jsonb_object_agg(dossier_id, angles) FROM (
        SELECT dossier_id, jsonb_agg(DISTINCT content_payload->>'sub_angle') AS angles
        FROM stock WHERE dossier_id IS NOT NULL AND content_payload ? 'sub_angle' GROUP BY dossier_id
      ) grouped
    ), '{}'::jsonb),
    'blocked_sub_angles', coalesce(
      (SELECT jsonb_agg(DISTINCT content_payload->>'sub_angle') FROM stock WHERE content_payload ? 'sub_angle'), '[]'::jsonb)
  ) INTO result FROM balance b;
  RETURN result;
END;
$function$;

CREATE FUNCTION public.factory_list_mrp(p_query text, p_limit integer, p_offset integer, p_sort text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  IF p_sort = 'canonical' THEN
    RETURN public.factory_list_mrp(lower(p_query), p_limit, p_offset);
  END IF;
  IF p_sort IS DISTINCT FROM 'need' THEN
    RAISE EXCEPTION 'Ordenação editorial inválida.' USING ERRCODE = '22023';
  END IF;

  RETURN coalesce((
    WITH orders AS MATERIALIZED (
      SELECT t.canonical_path, public.get_mrp_production_order(t.id) AS production
      FROM public.papiragram_taxonomy_order t
      JOIN public.taxonomy_nodes discipline ON discipline.id = t.discipline_id
      WHERE t.is_active AND discipline.is_active AND t.id <> t.discipline_id
        AND (coalesce(trim(p_query), '') = ''
          OR strpos(lower(t.name), lower(trim(p_query))) > 0 OR t.id::text = lower(trim(p_query))
          OR strpos(lower(discipline.name), lower(trim(p_query))) > 0 OR discipline.id::text = lower(trim(p_query)))
    ), page AS (
      SELECT canonical_path, production, (production->>'gap_total')::bigint AS gap, production->>'priority' AS priority
      FROM orders ORDER BY gap DESC, priority, canonical_path
      LIMIT least(greatest(coalesce(p_limit, 20), 1), 51) OFFSET greatest(coalesce(p_offset, 0), 0)
    )
    SELECT jsonb_agg(production ORDER BY gap DESC, priority, canonical_path) FROM page
  ), '[]'::jsonb);
END;
$$;

CREATE FUNCTION public.factory_set_mrp_target(p_node_id uuid, p_density text, p_priority text, p_targets jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.taxonomy_nodes WHERE id = p_node_id AND level > 1 AND is_active) THEN
    RAISE EXCEPTION 'Assunto inativo ou inexistente.' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('papiragram.mrp:' || p_node_id::text, 0));
  INSERT INTO public.editorial_mrp_targets (primary_node_id, density_tier, priority, target_questions,
    target_carousels, target_flashcards, target_pills, target_polls)
  VALUES (p_node_id, p_density, p_priority, (p_targets->>'questions')::integer,
    (p_targets->>'carousels')::integer, (p_targets->>'flashcards')::integer,
    (p_targets->>'pills')::integer, (p_targets->>'polls')::integer)
  ON CONFLICT (primary_node_id) DO UPDATE SET density_tier = excluded.density_tier, priority = excluded.priority,
    target_questions = excluded.target_questions, target_carousels = excluded.target_carousels,
    target_flashcards = excluded.target_flashcards, target_pills = excluded.target_pills, target_polls = excluded.target_polls;
END;
$$;

CREATE FUNCTION public.factory_legacy_archive_preview(p_node_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  production jsonb;
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  production := public.get_mrp_production_order(p_node_id);
  IF NOT (production->>'can_archive')::boolean THEN
    RAISE EXCEPTION 'Confira a cobertura de novos aprovados e o legado ativo do assunto.' USING ERRCODE = '22023';
  END IF;
  RETURN (
    WITH legacy AS MATERIALIZED (
      SELECT id, CASE WHEN card_type = 'question' AND content_payload->>'formato' = 'flashcard'
        THEN 'flashcard' ELSE card_type::text END AS format
      FROM public.feed_cards WHERE primary_node_id = p_node_id AND status = 'aprovado' AND dossier_id IS NULL
    ), breakdown AS (
      SELECT format, count(*) AS quantity FROM legacy GROUP BY format
    )
    SELECT jsonb_build_object(
      'total', count(*), 'ids', jsonb_agg(id ORDER BY id),
      'formats', (SELECT jsonb_object_agg(format, quantity) FROM breakdown),
      'token', md5(jsonb_agg(jsonb_build_array(id, format) ORDER BY id)::text)
    ) FROM legacy
  );
END;
$$;

CREATE FUNCTION public.archive_legacy_node_cards(p_node_id uuid, p_expected_token text)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  preview jsonb;
  changed integer;
  change_token text;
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
  WITH archived AS (
    UPDATE public.feed_cards f SET status = 'arquivado', updated_at = now()
      WHERE f.id IN (SELECT value::uuid FROM jsonb_array_elements_text(preview->'ids'))
        AND f.primary_node_id = p_node_id AND f.status = 'aprovado' AND f.dossier_id IS NULL
    RETURNING f.id, CASE WHEN f.card_type = 'question' AND f.content_payload->>'formato' = 'flashcard'
      THEN 'flashcard' ELSE f.card_type::text END AS format
  )
  SELECT count(*), md5(jsonb_agg(jsonb_build_array(id, format) ORDER BY id)::text)
    INTO changed, change_token FROM archived;
  IF change_token IS DISTINCT FROM p_expected_token THEN
    RAISE EXCEPTION 'O escopo mudou. Confira uma nova prévia antes de arquivar.' USING ERRCODE = '40001';
  END IF;
  RETURN changed;
END;
$$;

CREATE OR REPLACE FUNCTION public.archive_legacy_node_cards(p_node_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  RETURN public.archive_legacy_node_cards(p_node_id, public.factory_legacy_archive_preview(p_node_id)->>'token');
END;
$$;

CREATE OR REPLACE FUNCTION public.factory_review_queue(p_dossier_id uuid, p_limit integer, p_offset integer, p_clean_offset integer)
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
        f.qa_flags, f.created_at, f.difficulty_tier, f.status, d.block_slug,
        md5(jsonb_build_array(f.id, f.content_payload, f.qa_flags, f.legal_refs, f.style, f.difficulty_tier, f.concept_key, f.card_type, f.dossier_id, f.updated_at)::text) AS review_token
      FROM public.feed_cards f JOIN public.editorial_dossiers d ON d.id = f.dossier_id WHERE f.dossier_id IS NOT NULL AND f.status = 'gerado_ia'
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
    ), remaining AS (
      SELECT c.* FROM clean c WHERE NOT EXISTS (SELECT 1 FROM sample s WHERE s.id = c.id)
      ORDER BY md5(c.id::text), c.id
      LIMIT least(greatest(coalesce(p_limit, 20), 1), 51) OFFSET greatest(coalesce(p_clean_offset, 0), 0)
    )
    SELECT jsonb_build_object(
      'batches', coalesce((SELECT jsonb_agg(to_jsonb(b) - 'canonical_path' ORDER BY canonical_path ASC NULLS LAST,
        sort_order ASC NULLS LAST, topic_name ASC, block_slug, id) FROM batches b), '[]'::jsonb),
      'flagged', coalesce((SELECT jsonb_agg(to_jsonb(f) ORDER BY created_at, id) FROM flagged f), '[]'::jsonb),
      'flagged_count', (SELECT count(*) FROM scope WHERE qa_flags <> '[]'),
      'sample', coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY md5(id::text), id) FROM sample c), '[]'::jsonb),
      'remaining', coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY md5(id::text), id) FROM remaining c), '[]'::jsonb),
      'clean_count', (SELECT count(*) FROM clean),
      'clean_token', (SELECT md5(string_agg(review_token, ',' ORDER BY id)) FROM clean)
    )
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.factory_review_queue(p_dossier_id uuid, p_limit integer, p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  RETURN public.factory_review_queue(p_dossier_id, p_limit, p_offset, 0) - 'remaining';
END;
$$;

CREATE OR REPLACE FUNCTION public.factory_approve_batch(p_dossier_id uuid, p_clean_token text, p_flagged_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  ids uuid[];
  token text;
  changed integer;
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  IF p_flagged_id IS NOT NULL THEN
    SELECT ARRAY[id], md5(jsonb_build_array(id, content_payload, qa_flags, legal_refs, style, difficulty_tier, concept_key, card_type, dossier_id, updated_at)::text) INTO ids, token FROM public.feed_cards
    WHERE id = p_flagged_id AND dossier_id = p_dossier_id AND status = 'gerado_ia' AND qa_flags <> '[]' FOR UPDATE;
  ELSE
    SELECT array_agg(id), md5(string_agg(review_token, ',' ORDER BY id)) INTO ids, token FROM (
      SELECT id, md5(jsonb_build_array(id, content_payload, qa_flags, legal_refs, style, difficulty_tier, concept_key, card_type, dossier_id, updated_at)::text) AS review_token FROM public.feed_cards WHERE dossier_id = p_dossier_id AND status = 'gerado_ia' AND qa_flags = '[]'
      ORDER BY id FOR UPDATE
    ) locked;
  END IF;
  IF token IS NULL OR token IS DISTINCT FROM p_clean_token THEN
    RAISE EXCEPTION 'A fila mudou. Confira os cards atualizados.' USING ERRCODE = '40001';
  END IF;
  PERFORM set_config('papiragram.factory_approval', 'on', true);
  UPDATE public.feed_cards SET status = 'aprovado', reviewed_by = auth.uid(), updated_at = now()
    WHERE id = ANY(ids);
  GET DIAGNOSTICS changed = ROW_COUNT;
  PERFORM set_config('papiragram.factory_approval', 'off', true);
  RETURN changed;
END;
$function$
;

CREATE FUNCTION public.factory_edit_review_card(p_card_id uuid, p_review_token text, p_patch jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  card public.feed_cards%ROWTYPE;
  patch public.feed_cards%ROWTYPE := jsonb_populate_record(NULL::public.feed_cards, p_patch);
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO card FROM public.feed_cards
  WHERE id = p_card_id AND dossier_id IS NOT NULL AND status = 'gerado_ia' FOR UPDATE;
  IF NOT FOUND OR md5(jsonb_build_array(card.id, card.content_payload, card.qa_flags, card.legal_refs, card.style, card.difficulty_tier, card.concept_key, card.card_type, card.dossier_id, card.updated_at)::text) IS DISTINCT FROM p_review_token THEN
    RAISE EXCEPTION 'A fila mudou. Abra o card atualizado antes de editar.' USING ERRCODE = '40001';
  END IF;
  IF jsonb_typeof(patch.content_payload) IS DISTINCT FROM 'object'
    OR patch.content_payload->>'sub_angle' IS DISTINCT FROM card.content_payload->>'sub_angle' THEN
    RAISE EXCEPTION 'Preserve o sub_angle do card para manter o vínculo com o lote.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.feed_cards SET content_payload = patch.content_payload, legal_refs = patch.legal_refs,
    concept_key = patch.concept_key, difficulty_tier = patch.difficulty_tier, updated_at = now()
    WHERE id = card.id;
END;
$$;

CREATE FUNCTION public.factory_return_card(p_card_id uuid, p_review_token text, p_reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  card public.feed_cards%ROWTYPE;
  reason text := regexp_replace(coalesce(p_reason, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
BEGIN
  IF NOT public.is_papiragram_admin() OR auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  IF char_length(reason) NOT BETWEEN 1 AND 2000 THEN
    RAISE EXCEPTION 'Informe um motivo de devolução de até 2.000 caracteres.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO card FROM public.feed_cards
  WHERE id = p_card_id AND dossier_id IS NOT NULL AND status = 'gerado_ia' AND reviewed_by IS NULL FOR UPDATE;
  IF NOT FOUND OR md5(jsonb_build_array(card.id, card.content_payload, card.qa_flags, card.legal_refs, card.style, card.difficulty_tier, card.concept_key, card.card_type, card.dossier_id, card.updated_at)::text) IS DISTINCT FROM p_review_token THEN
    RAISE EXCEPTION 'A fila mudou. Confira os cards atualizados.' USING ERRCODE = '40001';
  END IF;
  INSERT INTO public.editorial_factory_returns (card_id, reviewer_id, reason) VALUES (card.id, auth.uid(), reason);
  UPDATE public.feed_cards SET status = 'arquivado', updated_at = now() WHERE id = card.id;
END;
$$;

-- O CLI mantém o papel de serviço e a assinatura de envio. Um rascunho devolvido
-- volta à fila somente após mudança no conteúdo ou nos metadados enviados.
CREATE OR REPLACE FUNCTION public.factory_stage_batch(p_dossier jsonb, p_cards jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  dossier public.editorial_dossiers%ROWTYPE := jsonb_populate_record(NULL::public.editorial_dossiers, p_dossier);
  inserted integer;
  revised integer;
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

  IF EXISTS (
    SELECT 1 FROM jsonb_populate_recordset(NULL::public.feed_cards, p_cards) c
    WHERE c.primary_node_id IS DISTINCT FROM dossier.primary_node_id OR c.dossier_id IS DISTINCT FROM dossier.id
      OR c.status IS DISTINCT FROM 'gerado_ia' OR c.content_payload->>'sub_angle' IS NULL
  ) OR EXISTS (
    SELECT c.content_payload->>'sub_angle'
    FROM jsonb_populate_recordset(NULL::public.feed_cards, p_cards) c
    GROUP BY 1 HAVING count(*) > 1
  ) THEN RAISE EXCEPTION 'Cards inválidos ou ângulos duplicados.' USING ERRCODE = '22023'; END IF;

  PERFORM f.id FROM public.feed_cards f
  WHERE f.dossier_id = dossier.id ORDER BY f.id FOR UPDATE;

  INSERT INTO public.editorial_dossiers (id, primary_node_id, block_slug, source_title, page_range, atomic_facts,
    normative_conflicts, divergences, mnemonics, jurisprudence, exam_insights, missing_gaps, status)
  VALUES (dossier.id, dossier.primary_node_id, dossier.block_slug, dossier.source_title, dossier.page_range,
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
    JOIN public.feed_cards f ON f.primary_node_id = c.primary_node_id AND f.status IN ('aprovado','gerado_ia')
      AND f.content_payload->>'sub_angle' = c.content_payload->>'sub_angle' AND f.id <> c.id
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
$function$
;

REVOKE ALL ON FUNCTION public.factory_list_mrp(text, integer, integer, text),
  public.factory_set_mrp_target(uuid, text, text, jsonb), public.factory_legacy_archive_preview(uuid),
  public.archive_legacy_node_cards(uuid, text), public.factory_review_queue(uuid, integer, integer, integer),
  public.factory_edit_review_card(uuid, text, jsonb), public.factory_return_card(uuid, text, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.factory_list_mrp(text, integer, integer, text),
  public.factory_set_mrp_target(uuid, text, text, jsonb), public.factory_legacy_archive_preview(uuid),
  public.archive_legacy_node_cards(uuid, text), public.factory_review_queue(uuid, integer, integer, integer),
  public.factory_edit_review_card(uuid, text, jsonb), public.factory_return_card(uuid, text, text)
  TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
