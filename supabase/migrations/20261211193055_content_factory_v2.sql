ALTER TABLE public.feed_cards
  ADD COLUMN IF NOT EXISTS style text CHECK (style IN ('papiragram','cebraspe','fgv','fcc','carousel','flashcard','pill','poll')),
  ADD COLUMN IF NOT EXISTS trap_type text CHECK (trap_type IN ('conceito_direto','inversao_prazo','troca_pode_deve','excecao_como_regra','generalizacao_indevida','troca_institutos','literalidade_vs_jurisprudencia','calculo_logico')),
  ADD COLUMN IF NOT EXISTS cluster_id text,
  ADD COLUMN IF NOT EXISTS software_env text,
  ADD COLUMN IF NOT EXISTS dossier_id uuid,
  ADD COLUMN IF NOT EXISTS supersedes_card_id uuid REFERENCES public.feed_cards(id),
  ADD COLUMN IF NOT EXISTS qa_flags jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(qa_flags) = 'array'),
  ADD COLUMN IF NOT EXISTS report_count integer NOT NULL DEFAULT 0 CHECK (report_count >= 0),
  ADD COLUMN IF NOT EXISTS quarantine_reason text;

CREATE TABLE IF NOT EXISTS public.editorial_dossiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  primary_node_id uuid NOT NULL REFERENCES public.taxonomy_nodes(id),
  block_slug text NOT NULL,
  source_title text NOT NULL,
  page_range text NOT NULL,
  atomic_facts jsonb NOT NULL DEFAULT '[]',
  normative_conflicts jsonb NOT NULL DEFAULT '[]',
  divergences jsonb NOT NULL DEFAULT '[]',
  mnemonics jsonb NOT NULL DEFAULT '[]',
  jurisprudence jsonb NOT NULL DEFAULT '[]',
  exam_insights jsonb NOT NULL DEFAULT '[]',
  missing_gaps jsonb NOT NULL DEFAULT '[]',
  status text NOT NULL DEFAULT 'gerado_ia' CHECK (status IN ('gerado_ia','aprovado','desatualizado')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (primary_node_id, block_slug)
);

ALTER TABLE public.feed_cards ADD CONSTRAINT feed_cards_dossier_id_fkey
  FOREIGN KEY (dossier_id) REFERENCES public.editorial_dossiers(id);

CREATE INDEX IF NOT EXISTS feed_cards_factory_dossier_queue
  ON public.feed_cards (dossier_id, status, created_at, id) WHERE dossier_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS feed_cards_factory_node_stock
  ON public.feed_cards (primary_node_id, status, card_type) WHERE primary_node_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS feed_cards_factory_supersedes ON public.feed_cards (supersedes_card_id)
  WHERE supersedes_card_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.editorial_mrp_targets (
  primary_node_id uuid PRIMARY KEY REFERENCES public.taxonomy_nodes(id),
  density_tier text NOT NULL DEFAULT 'M' CHECK (density_tier IN ('P','M','G')),
  priority text NOT NULL DEFAULT 'P1' CHECK (priority IN ('P1','P2','P3')),
  target_questions integer CHECK (target_questions >= 0),
  target_carousels integer CHECK (target_carousels >= 0),
  target_flashcards integer CHECK (target_flashcards >= 0),
  target_pills integer CHECK (target_pills >= 0),
  target_polls integer CHECK (target_polls >= 0)
);

ALTER TABLE public.editorial_dossiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_mrp_targets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.editorial_dossiers, public.editorial_mrp_targets FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.editorial_dossiers TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.editorial_mrp_targets TO authenticated;
GRANT SELECT, INSERT ON public.editorial_dossiers TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.editorial_mrp_targets TO service_role;
CREATE POLICY editorial_dossiers_admin ON public.editorial_dossiers FOR SELECT TO authenticated
  USING ((SELECT public.is_papiragram_admin()));
CREATE POLICY editorial_mrp_targets_admin_read ON public.editorial_mrp_targets FOR SELECT TO authenticated
  USING ((SELECT public.is_papiragram_admin()));
CREATE POLICY editorial_mrp_targets_admin_insert ON public.editorial_mrp_targets FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_papiragram_admin()));
CREATE POLICY editorial_mrp_targets_admin_update ON public.editorial_mrp_targets FOR UPDATE TO authenticated
  USING ((SELECT public.is_papiragram_admin())) WITH CHECK ((SELECT public.is_papiragram_admin()));

CREATE FUNCTION public.get_mrp_production_order(p_node_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $$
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
$$;

CREATE FUNCTION public.factory_list_mrp(p_query text, p_limit integer, p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(public.get_mrp_production_order(n.id) ORDER BY n.name, n.id)
    FROM (
      SELECT t.id, t.name FROM public.taxonomy_nodes t
      WHERE t.is_active AND t.level > 1 AND (coalesce(trim(p_query), '') = '' OR
        strpos(lower(t.name), lower(trim(p_query))) > 0 OR t.id::text = trim(p_query))
      ORDER BY t.name, t.id
      LIMIT least(greatest(coalesce(p_limit, 20), 1), 51) OFFSET greatest(coalesce(p_offset, 0), 0)
    ) n
  ), '[]'::jsonb);
END;
$$;

CREATE FUNCTION public.factory_stage_batch(p_dossier jsonb, p_cards jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  dossier public.editorial_dossiers%ROWTYPE := jsonb_populate_record(NULL::public.editorial_dossiers, p_dossier);
  inserted integer;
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

  INSERT INTO public.editorial_dossiers (id, primary_node_id, block_slug, source_title, page_range, atomic_facts,
    normative_conflicts, divergences, mnemonics, jurisprudence, exam_insights, missing_gaps, status)
  VALUES (dossier.id, dossier.primary_node_id, dossier.block_slug, dossier.source_title, dossier.page_range,
    dossier.atomic_facts, dossier.normative_conflicts, dossier.divergences, dossier.mnemonics,
    dossier.jurisprudence, dossier.exam_insights, dossier.missing_gaps, dossier.status)
  ON CONFLICT (id) DO NOTHING;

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
  IF EXISTS (
    SELECT 1 FROM jsonb_populate_recordset(NULL::public.feed_cards, p_cards) c
    JOIN public.feed_cards f ON f.id = c.id
    WHERE (f.content_payload, f.dossier_id, f.concept_key, f.legal_refs, f.qa_flags, f.style, f.trap_type,
      f.software_env, f.cluster_id, f.card_type, f.difficulty_tier, f.primary_node_id, f.discipline_id)
      IS DISTINCT FROM (c.content_payload, c.dossier_id, c.concept_key, c.legal_refs, c.qa_flags, c.style, c.trap_type,
      c.software_env, c.cluster_id, c.card_type, c.difficulty_tier, c.primary_node_id, c.discipline_id)
  ) THEN RAISE EXCEPTION 'Um card já foi enviado com outros dados. A versão publicada foi preservada.' USING ERRCODE = '23505'; END IF;
  RETURN jsonb_build_object('inserted', inserted, 'existing', jsonb_array_length(p_cards) - inserted);
END;
$$;

CREATE FUNCTION public.factory_review_queue(p_dossier_id uuid, p_limit integer, p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  RETURN (
    WITH drafts AS MATERIALIZED (
      SELECT f.id, f.dossier_id, f.card_type, f.style, f.concept_key, f.content_payload, f.legal_refs,
        f.qa_flags, f.created_at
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
      'clean_token', (SELECT md5(string_agg(id::text, ',' ORDER BY id)) FROM clean)
    )
  );
END;
$$;

CREATE FUNCTION public.factory_approve_batch(p_dossier_id uuid, p_clean_token text, p_flagged_id uuid)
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
    SELECT ARRAY[id] INTO ids FROM public.feed_cards
    WHERE id = p_flagged_id AND dossier_id = p_dossier_id AND status = 'gerado_ia' AND qa_flags <> '[]' FOR UPDATE;
  ELSE
    SELECT array_agg(id), md5(string_agg(id::text, ',' ORDER BY id)) INTO ids, token FROM (
      SELECT id FROM public.feed_cards WHERE dossier_id = p_dossier_id AND status = 'gerado_ia' AND qa_flags = '[]'
      ORDER BY id FOR UPDATE
    ) locked;
    IF token IS DISTINCT FROM p_clean_token THEN
      RAISE EXCEPTION 'O lote mudou. Confira a amostra atualizada.' USING ERRCODE = '40001';
    END IF;
  END IF;
  PERFORM set_config('papiragram.factory_approval', 'on', true);
  UPDATE public.feed_cards SET status = 'aprovado', reviewed_by = auth.uid(), updated_at = now()
    WHERE id = ANY(ids);
  GET DIAGNOSTICS changed = ROW_COUNT;
  PERFORM set_config('papiragram.factory_approval', 'off', true);
  RETURN changed;
END;
$$;

CREATE FUNCTION public.factory_guard_card_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.dossier_id IS NOT NULL AND OLD.status <> 'aprovado' AND OLD.reviewed_by IS NULL AND NEW.status = 'aprovado'
      AND current_setting('papiragram.factory_approval', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Aprove cards da fábrica pela fila de revisão.' USING ERRCODE = '42501';
  END IF;
  IF OLD.dossier_id IS NOT NULL AND (OLD.status = 'aprovado' OR OLD.reviewed_by IS NOT NULL)
      AND (NEW.content_payload IS DISTINCT FROM OLD.content_payload OR NEW.card_type IS DISTINCT FROM OLD.card_type
        OR NEW.primary_node_id IS DISTINCT FROM OLD.primary_node_id OR NEW.dossier_id IS DISTINCT FROM OLD.dossier_id) THEN
    RAISE EXCEPTION 'O conteúdo de um card já publicado é imutável.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER factory_guard_card_update BEFORE UPDATE ON public.feed_cards
FOR EACH ROW WHEN (OLD.dossier_id IS NOT NULL) EXECUTE FUNCTION public.factory_guard_card_update();

CREATE FUNCTION public.archive_legacy_node_cards(p_node_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  changed integer;
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
  PERFORM id FROM public.feed_cards WHERE primary_node_id = p_node_id AND status = 'aprovado' ORDER BY id FOR UPDATE;
  IF NOT coalesce((public.get_mrp_production_order(p_node_id)->>'can_archive')::boolean, false) THEN
    RAISE EXCEPTION 'Publique a meta de novos cards em cada formato antes de arquivar o legado.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.feed_cards SET status = 'arquivado', updated_at = now()
    WHERE primary_node_id = p_node_id AND status = 'aprovado' AND dossier_id IS NULL;
  GET DIAGNOSTICS changed = ROW_COUNT;
  RETURN changed;
END;
$$;

REVOKE ALL ON FUNCTION public.get_mrp_production_order(uuid), public.factory_list_mrp(text, integer, integer),
  public.factory_stage_batch(jsonb, jsonb), public.factory_review_queue(uuid, integer, integer),
  public.factory_approve_batch(uuid, text, uuid), public.factory_guard_card_update(),
  public.archive_legacy_node_cards(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_mrp_production_order(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.factory_list_mrp(text, integer, integer), public.factory_review_queue(uuid, integer, integer),
  public.factory_approve_batch(uuid, text, uuid), public.archive_legacy_node_cards(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.factory_stage_batch(jsonb, jsonb) TO service_role;

-- As aprovações antigas continuam disponíveis para rascunhos avulsos.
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
  WHERE f.id = ANY(p_card_ids) AND f.status <> target
    AND (target <> 'aprovado' OR f.dossier_id IS NULL OR f.reviewed_by IS NOT NULL);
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
  matched integer;
BEGIN
  IF NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT array_agg(id) FILTER (WHERE dossier_id IS NULL), count(*) INTO card_ids, matched FROM (
    SELECT f.id, f.dossier_id FROM public.feed_cards f
    WHERE f.status = 'gerado_ia'
      AND (p_node_id IS NULL OR coalesce(f.primary_node_id, f.discipline_id) = p_node_id)
      AND (NOT coalesce(p_reports, false) OR EXISTS (
        SELECT 1 FROM public.card_reports r WHERE r.card_id = f.id AND r.status IN ('aberto', 'em_revisao')
      ))
      AND public.studio_matches_search(f.concept_key, f.legal_refs, p_query)
    ORDER BY f.id FOR UPDATE OF f
  ) locked;
  IF p_expected_count IS DISTINCT FROM matched THEN
    RAISE EXCEPTION 'studio_draft_count_changed' USING ERRCODE = '40001';
  END IF;
  RETURN public.studio_batch_update_card_status(card_ids, 'approved');
END;
$$;
