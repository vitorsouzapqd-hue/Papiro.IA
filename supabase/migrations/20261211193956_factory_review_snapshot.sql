-- Rascunhos podem ser corrigidos antes da publicação. A revisão vale para a versão exibida no Studio.
GRANT UPDATE ON public.editorial_dossiers TO service_role;

CREATE OR REPLACE FUNCTION public.factory_stage_batch(p_dossier jsonb, p_cards jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  dossier public.editorial_dossiers%ROWTYPE := jsonb_populate_record(NULL::public.editorial_dossiers, p_dossier);
  inserted integer;
  revised integer;
BEGIN
  IF current_user <> 'service_role' THEN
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
  UPDATE public.feed_cards f SET content_payload = c.content_payload, concept_key = c.concept_key,
    legal_refs = c.legal_refs, qa_flags = c.qa_flags, style = c.style, trap_type = c.trap_type,
    software_env = c.software_env, cluster_id = c.cluster_id, card_type = c.card_type, difficulty_tier = c.difficulty_tier,
    updated_at = now()
  FROM jsonb_populate_recordset(NULL::public.feed_cards, p_cards) c
  WHERE c.id = f.id AND f.dossier_id = dossier.id AND f.status = 'gerado_ia' AND f.reviewed_by IS NULL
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
$$;

CREATE OR REPLACE FUNCTION public.factory_review_queue(p_dossier_id uuid, p_limit integer, p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $$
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
      SELECT d.id, d.block_slug, n.name AS topic_name, count(*) AS pending
      FROM drafts f JOIN public.editorial_dossiers d ON d.id = f.dossier_id
      JOIN public.taxonomy_nodes n ON n.id = d.primary_node_id
      GROUP BY d.id, n.name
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
      'batches', coalesce((SELECT jsonb_agg(to_jsonb(b) ORDER BY topic_name, block_slug, id) FROM batches b), '[]'::jsonb),
      'flagged', coalesce((SELECT jsonb_agg(to_jsonb(f) ORDER BY created_at, id) FROM flagged f), '[]'::jsonb),
      'flagged_count', (SELECT count(*) FROM scope WHERE qa_flags <> '[]'),
      'sample', coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY md5(id::text), id) FROM sample c), '[]'::jsonb),
      'clean_count', (SELECT count(*) FROM clean),
      'clean_token', (SELECT md5(string_agg(review_token, ',' ORDER BY id)) FROM clean)
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.factory_approve_batch(p_dossier_id uuid, p_clean_token text, p_flagged_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  ids uuid[];
  token text;
  changed integer;
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  IF p_flagged_id IS NOT NULL THEN
    SELECT ARRAY[id], md5(jsonb_build_array(id, content_payload, qa_flags, legal_refs)::text) INTO ids, token FROM public.feed_cards
    WHERE id = p_flagged_id AND dossier_id = p_dossier_id AND status = 'gerado_ia' AND qa_flags <> '[]' FOR UPDATE;
  ELSE
    SELECT array_agg(id), md5(string_agg(review_token, ',' ORDER BY id)) INTO ids, token FROM (
      SELECT id, md5(jsonb_build_array(id, content_payload, qa_flags, legal_refs)::text) AS review_token FROM public.feed_cards WHERE dossier_id = p_dossier_id AND status = 'gerado_ia' AND qa_flags = '[]'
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
$$;
