BEGIN;

ALTER TABLE public.feed_cards
  ADD COLUMN IF NOT EXISTS published_by uuid,
  ADD COLUMN IF NOT EXISTS published_at timestamptz,
  ADD COLUMN IF NOT EXISTS published_version_token text,
  ADD COLUMN IF NOT EXISTS published_review_revision bigint,
  ADD COLUMN IF NOT EXISTS editorial_review_revision bigint NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.editorial_review_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.feed_cards(id) ON DELETE CASCADE,
  dossier_id uuid,
  node_id uuid NOT NULL,
  discipline_id uuid,
  style text,
  cognitive_tier text,
  card_version_token text NOT NULL,
  card_review_revision bigint NOT NULL DEFAULT 0,
  decision text NOT NULL CHECK (decision IN ('approved', 'edited_approved', 'rejected')),
  reason_category text CHECK (reason_category IN ('enunciado_longo', 'pegadinha_rasa', 'distrator_obvio',
    'tom_didatico_ia', 'ambiguidade_gabarito', 'desatualizado_lei', 'fora_padrao_banca', 'duplicidade_angulo', 'outro')),
  reason_note text,
  payload_before jsonb,
  payload_after jsonb,
  is_gold_example boolean NOT NULL DEFAULT false,
  reviewer_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (decision <> 'rejected' OR
    (reason_category IS NOT NULL AND payload_before IS NOT NULL AND NOT is_gold_example)),
  CHECK ((decision = 'edited_approved') = (payload_after IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS editorial_review_decisions_card
  ON public.editorial_review_decisions (card_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS editorial_review_decisions_node
  ON public.editorial_review_decisions (node_id, style, created_at DESC);
CREATE INDEX IF NOT EXISTS editorial_review_decisions_discipline
  ON public.editorial_review_decisions (discipline_id, style, created_at DESC);
CREATE INDEX IF NOT EXISTS editorial_review_decisions_gold
  ON public.editorial_review_decisions (created_at DESC, id DESC) WHERE is_gold_example;
CREATE INDEX IF NOT EXISTS editorial_review_decisions_rejections
  ON public.editorial_review_decisions (created_at DESC) WHERE decision = 'rejected';

ALTER TABLE public.editorial_review_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.editorial_review_decisions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.editorial_review_decisions TO authenticated, service_role;
DROP POLICY IF EXISTS editorial_decisions_read ON public.editorial_review_decisions;
CREATE POLICY editorial_decisions_read ON public.editorial_review_decisions FOR SELECT TO authenticated, service_role
  USING (current_user = 'service_role' OR (SELECT public.is_papiragram_admin()));

CREATE OR REPLACE FUNCTION public.card_version_token(p_card public.feed_cards)
RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path = '' AS $$
  SELECT encode(sha256(convert_to(jsonb_build_array(
    p_card.card_type, p_card.content_payload, p_card.difficulty_tier,
    p_card.primary_node_id, p_card.discipline_id, p_card.secondary_node_ids, p_card.concept_key,
    p_card.legal_refs, p_card.style, p_card.trap_type, p_card.cluster_id, p_card.software_env,
    p_card.dossier_id, p_card.supersedes_card_id, p_card.qa_flags
  )::text, 'UTF8')), 'hex');
$$;

DROP TRIGGER IF EXISTS factory_guard_card_update ON public.feed_cards;

-- A publicação anterior é comprovada pelo status ou pelo revisor gravado na aprovação legada.
-- Os metadados de autor e horário que o fluxo anterior não registrava ficam nulos.
UPDATE public.feed_cards f SET published_version_token = public.card_version_token(f),
  published_review_revision = f.editorial_review_revision
WHERE f.dossier_id IS NOT NULL AND f.published_version_token IS NULL AND f.editorial_review_revision = 0
  AND (f.status = 'aprovado' OR (f.status IN ('arquivado', 'revisao') AND f.reviewed_by IS NOT NULL));
UPDATE public.feed_cards SET reviewed_by = NULL WHERE dossier_id IS NOT NULL AND status = 'gerado_ia' AND reviewed_by IS NOT NULL;

CREATE OR REPLACE FUNCTION papiragram_private.factory_require_reviewer()
RETURNS void LANGUAGE plpgsql STABLE SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_papiragram_admin() THEN
    RAISE EXCEPTION 'Acesso editorial obrigatório.' USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION papiragram_private.factory_latest_decision(p_card_id uuid)
RETURNS public.editorial_review_decisions LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT d FROM public.editorial_review_decisions d WHERE d.card_id = p_card_id
  ORDER BY d.created_at DESC, d.id DESC LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION papiragram_private.factory_matches_version(
  p_card public.feed_cards, p_decision public.editorial_review_decisions)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT coalesce(p_decision.card_version_token = public.card_version_token(p_card)
    AND p_decision.card_review_revision = p_card.editorial_review_revision, false);
$$;

CREATE OR REPLACE FUNCTION papiragram_private.factory_current_reviewer(p_card public.feed_cards)
RETURNS uuid LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT d.reviewer_id
  FROM papiragram_private.factory_latest_decision(p_card.id) d
  WHERE d.decision IN ('approved', 'edited_approved') AND papiragram_private.factory_matches_version(p_card, d);
$$;

CREATE OR REPLACE FUNCTION papiragram_private.factory_can_restore(p_card public.feed_cards)
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT coalesce(p_card.status IN ('revisao', 'arquivado')
    AND p_card.published_version_token = public.card_version_token(p_card)
    AND p_card.published_review_revision = p_card.editorial_review_revision
    AND NOT EXISTS (
      SELECT 1 FROM papiragram_private.factory_latest_decision(p_card.id) d
      WHERE d.decision = 'rejected' AND papiragram_private.factory_matches_version(p_card, d)
    ), false);
$$;

CREATE OR REPLACE FUNCTION public.factory_guard_card_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  token text;
  reviewer uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.published_by := NULL;
    NEW.published_at := NULL;
    NEW.published_version_token := NULL;
    NEW.published_review_revision := NULL;
    NEW.editorial_review_revision := 0;
    IF NEW.dossier_id IS NOT NULL THEN
      IF NEW.status = 'aprovado' THEN
        RAISE EXCEPTION 'Cards da Fábrica precisam de aceite individual antes de publicar.' USING ERRCODE = '42501';
      END IF;
      NEW.reviewed_by := NULL;
    END IF;
    RETURN NEW;
  END IF;

  NEW.published_by := OLD.published_by;
  NEW.published_at := OLD.published_at;
  NEW.published_version_token := OLD.published_version_token;
  NEW.published_review_revision := OLD.published_review_revision;
  NEW.editorial_review_revision := OLD.editorial_review_revision;
  IF OLD.dossier_id IS NULL AND NEW.dossier_id IS NULL THEN RETURN NEW; END IF;
  IF NEW.dossier_id IS DISTINCT FROM OLD.dossier_id OR NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'O vínculo original do card com a Fábrica é fixo.' USING ERRCODE = '22023';
  END IF;

  NEW.reviewed_by := CASE WHEN NEW.status = 'gerado_ia' THEN NULL ELSE OLD.reviewed_by END;
  token := public.card_version_token(NEW);
  IF token IS DISTINCT FROM public.card_version_token(OLD) THEN
    IF OLD.status = 'aprovado' AND NEW.status = 'aprovado' THEN
      RAISE EXCEPTION 'Retire o card de publicação antes de editar.' USING ERRCODE = '22023';
    END IF;
    -- Impede que desfazer uma edição faça um aceite antigo voltar a valer.
    NEW.editorial_review_revision := OLD.editorial_review_revision + 1;
  END IF;

  IF NEW.status = 'aprovado' AND OLD.status <> 'aprovado' THEN
    IF papiragram_private.factory_can_restore(OLD) AND token = OLD.published_version_token THEN RETURN NEW; END IF;
    reviewer := papiragram_private.factory_current_reviewer(NEW);
    IF reviewer IS NULL THEN
      RAISE EXCEPTION 'Cards da Fábrica precisam de aceite individual para a versão atual.' USING ERRCODE = '42501';
    END IF;
    PERFORM papiragram_private.factory_require_reviewer();
    NEW.reviewed_by := reviewer;
    NEW.published_by := auth.uid();
    NEW.published_at := clock_timestamp();
    NEW.published_version_token := token;
    NEW.published_review_revision := NEW.editorial_review_revision;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER factory_guard_card_update BEFORE INSERT OR UPDATE ON public.feed_cards
  FOR EACH ROW EXECUTE FUNCTION public.factory_guard_card_update();

CREATE OR REPLACE FUNCTION papiragram_private.factory_lock_draft(p_card_id uuid, p_token text)
RETURNS public.feed_cards LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  card public.feed_cards;
BEGIN
  PERFORM papiragram_private.factory_require_reviewer();
  SELECT f.* INTO card FROM public.feed_cards f
  WHERE f.id = p_card_id AND f.dossier_id IS NOT NULL AND f.status = 'gerado_ia' FOR UPDATE;
  IF NOT FOUND OR public.card_version_token(card) IS DISTINCT FROM p_token THEN
    RAISE EXCEPTION 'A fila mudou. Confira o card atualizado.' USING ERRCODE = '40001';
  END IF;
  RETURN card;
END;
$$;

CREATE OR REPLACE FUNCTION papiragram_private.factory_record_decision(
  p_card public.feed_cards, p_decision text, p_gold boolean, p_category text DEFAULT NULL,
  p_note text DEFAULT NULL, p_before jsonb DEFAULT NULL, p_after jsonb DEFAULT NULL)
RETURNS void LANGUAGE sql SET search_path = '' AS $$
  INSERT INTO public.editorial_review_decisions (card_id, dossier_id, node_id, discipline_id, style,
    cognitive_tier, card_version_token, card_review_revision, decision, reason_category, reason_note, payload_before, payload_after,
    is_gold_example, reviewer_id, created_at)
  VALUES (p_card.id, p_card.dossier_id, coalesce(p_card.primary_node_id, p_card.discipline_id), p_card.discipline_id,
    p_card.style, p_card.content_payload->>'cognitive_tier', public.card_version_token(p_card),
    p_card.editorial_review_revision, p_decision, p_category, p_note, p_before, p_after, coalesce(p_gold, false), auth.uid(),
    greatest(clock_timestamp(), (papiragram_private.factory_latest_decision(p_card.id)).created_at + interval '1 microsecond'));
$$;

CREATE OR REPLACE FUNCTION public.studio_approve_factory_card(
  p_card_id uuid, p_expected_version_token text, p_is_gold_example boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  card public.feed_cards := papiragram_private.factory_lock_draft(p_card_id, p_expected_version_token);
  latest public.editorial_review_decisions := papiragram_private.factory_latest_decision(card.id);
BEGIN
  IF latest.reviewer_id = auth.uid() AND latest.decision IN ('approved', 'edited_approved')
      AND papiragram_private.factory_matches_version(card, latest) THEN
    UPDATE public.editorial_review_decisions SET is_gold_example = coalesce(p_is_gold_example, false)
    WHERE id = latest.id AND is_gold_example IS DISTINCT FROM coalesce(p_is_gold_example, false);
  ELSE
    PERFORM papiragram_private.factory_record_decision(card, 'approved', p_is_gold_example);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.studio_reject_factory_card(
  p_card_id uuid, p_expected_version_token text, p_reason_category text, p_reason_note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  card public.feed_cards := papiragram_private.factory_lock_draft(p_card_id, p_expected_version_token);
  note text := nullif(btrim(p_reason_note), '');
BEGIN
  IF p_reason_category IS NULL OR char_length(note) > 2000 THEN
    RAISE EXCEPTION 'Escolha um motivo e use até 2.000 caracteres na observação.' USING ERRCODE = '22023';
  END IF;
  PERFORM papiragram_private.factory_record_decision(card, 'rejected', false,
    p_reason_category, note, card.content_payload);
  INSERT INTO public.editorial_factory_returns (card_id, reviewer_id, reason)
  VALUES (card.id, auth.uid(), coalesce(note, p_reason_category));
  UPDATE public.feed_cards SET status = 'arquivado' WHERE id = card.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.studio_set_factory_gold_example(
  p_card_id uuid, p_expected_version_token text, p_is_gold_example boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  card public.feed_cards;
  latest public.editorial_review_decisions;
BEGIN
  PERFORM papiragram_private.factory_require_reviewer();
  SELECT f.* INTO card FROM public.feed_cards f WHERE f.id = p_card_id AND f.dossier_id IS NOT NULL
    AND f.status IN ('gerado_ia', 'aprovado') FOR UPDATE;
  latest := papiragram_private.factory_latest_decision(card.id);
  IF NOT FOUND OR latest.decision IS NULL OR latest.decision = 'rejected'
    OR public.card_version_token(card) IS DISTINCT FROM p_expected_version_token
    OR NOT papiragram_private.factory_matches_version(card, latest) THEN
    RAISE EXCEPTION 'O padrão ouro exige um aceite da versão atual.' USING ERRCODE = '40001';
  END IF;
  UPDATE public.editorial_review_decisions SET is_gold_example = coalesce(p_is_gold_example, false) WHERE id = latest.id;
END;
$$;

CREATE OR REPLACE FUNCTION papiragram_private.factory_check_text_patch(
  p_patch jsonb, p_strings text[], p_objects text[] DEFAULT '{}', p_lists text[] DEFAULT '{}')
RETURNS void LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE
  field record;
BEGIN
  IF jsonb_typeof(p_patch) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Envie apenas os campos editáveis do card.' USING ERRCODE = '22023';
  END IF;
  FOR field IN SELECT * FROM jsonb_each(p_patch) LOOP
    IF field.key = ANY(p_strings) AND jsonb_typeof(field.value) = 'string' THEN CONTINUE; END IF;
    IF field.key = ANY(p_objects) AND jsonb_typeof(field.value) = 'object' THEN CONTINUE; END IF;
    IF field.key = ANY(p_lists) AND jsonb_typeof(field.value) = 'array' THEN
      IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(field.value) v WHERE jsonb_typeof(v) <> 'string') THEN
        CONTINUE;
      END IF;
    END IF;
    RAISE EXCEPTION 'Campo editorial inválido: %.', field.key USING ERRCODE = '22023';
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION papiragram_private.factory_patch_card(p_card public.feed_cards, p_patch jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE
  payload jsonb := p_card.content_payload;
  kind text := CASE WHEN p_card.card_type = 'question' AND payload->>'formato' = 'flashcard'
    THEN 'flashcard' ELSE p_card.card_type::text END;
  strings text[];
  objects text[] := '{}';
  choices text;
  ids text[];
  required_id text;
  required_text text;
  field text;
  slide record;
  slide_patch jsonb;
  bit text;
  nested jsonb;
BEGIN
  CASE kind
    WHEN 'question' THEN
      strings := ARRAY['enunciado', 'cognitive_tier', 'gabarito', 'ponto_chave', 'scratchpad_math'];
      IF jsonb_typeof(payload->'commentary') = 'object' THEN
        objects := ARRAY['alternativas', 'commentary'];
      ELSE
        strings := strings || ARRAY['comentario'];
        objects := ARRAY['alternativas'];
      END IF;
      choices := 'alternativas';
      required_text := 'enunciado';
    WHEN 'carousel' THEN
      strings := ARRAY['title', 'subtitle'];
      objects := ARRAY['slides'];
      required_text := 'title';
    WHEN 'flashcard' THEN strings := ARRAY['front', 'back', 'explanation']; required_text := 'front';
    WHEN 'short_post' THEN strings := ARRAY['texto', 'tag']; required_text := 'texto';
    WHEN 'poll' THEN
      strings := ARRAY['pergunta', 'gabarito', 'explicacao'];
      objects := ARRAY['opcoes'];
      choices := 'opcoes';
      required_text := 'pergunta';
    WHEN 'photo_post' THEN strings := ARRAY['titulo', 'legenda', 'tag']; required_text := 'titulo';
    ELSE RAISE EXCEPTION 'Tipo de card inválido.' USING ERRCODE = '22023';
  END CASE;
  PERFORM papiragram_private.factory_check_text_patch(p_patch, strings, objects);
  payload := payload || (p_patch - objects);
  IF coalesce(btrim(payload->>required_text), '') = '' THEN
    RAISE EXCEPTION 'Preencha o texto principal do card.' USING ERRCODE = '22023';
  END IF;

  IF choices IS NOT NULL THEN
    IF jsonb_typeof(payload->choices) IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'O card precisa de alternativas.' USING ERRCODE = '22023';
    END IF;
    SELECT array_agg(c.value->>'id' ORDER BY c.value->>'id') INTO ids
    FROM jsonb_array_elements(payload->choices) c;
    IF p_patch ? choices THEN
      PERFORM papiragram_private.factory_check_text_patch(p_patch->choices, ids);
      payload := jsonb_set(payload, ARRAY[choices], (SELECT jsonb_agg(
        CASE WHEN (p_patch->choices) ? (c.value->>'id')
          THEN jsonb_set(c.value, '{texto}', p_patch->choices->(c.value->>'id')) ELSE c.value END ORDER BY c.n)
        FROM jsonb_array_elements(payload->choices) WITH ORDINALITY c(value, n)));
    END IF;
    IF NOT coalesce(payload->>'gabarito' = ANY(ids), false) OR cardinality(ids) <> (
        SELECT count(DISTINCT id) FROM unnest(ids) id
      ) OR EXISTS (
      SELECT 1 FROM jsonb_array_elements(payload->choices) c
      WHERE jsonb_typeof(c->'texto') IS DISTINCT FROM 'string' OR btrim(c->>'texto') = ''
    ) THEN
      RAISE EXCEPTION 'Preencha as alternativas e escolha um gabarito válido.' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF kind = 'question' THEN
    required_id := CASE p_card.style WHEN 'papiragram' THEN 'CE' WHEN 'cebraspe' THEN 'CE'
      WHEN 'fgv' THEN 'ABCDE' WHEN 'fcc' THEN 'ABCDE' END;
    IF required_id IS NULL OR payload->>'banca' IS DISTINCT FROM upper(p_card.style) OR
      NOT coalesce(payload->>'cognitive_tier' IN ('memorizacao', 'atencao', 'caso_concreto'), false) OR
      payload->>'formato' IS DISTINCT FROM (CASE required_id WHEN 'CE' THEN 'certo_errado' ELSE 'multipla_escolha' END) OR
      ids IS DISTINCT FROM string_to_array(required_id, NULL) THEN
      RAISE EXCEPTION 'Confira banca, nível cognitivo, formato e alternativas da questão.' USING ERRCODE = '22023';
    END IF;
    IF p_patch ? 'commentary' THEN
      slide_patch := p_patch->'commentary';
      PERFORM papiragram_private.factory_check_text_patch(slide_patch, ARRAY['verdict', 'trap_alert', 'distractors_note']);
      nested := (payload->'commentary') || slide_patch;
      IF coalesce(btrim(nested->>'verdict'), '') = '' OR coalesce(btrim(nested->>'trap_alert'), '') = ''
        OR (required_id = 'ABCDE' AND coalesce(btrim(nested->>'distractors_note'), '') = '') THEN
        RAISE EXCEPTION 'Preencha os blocos do comentário.' USING ERRCODE = '22023';
      END IF;
      payload := payload || jsonb_build_object('commentary', nested, 'comentario', concat_ws(chr(10),
        '**' || (nested->>'verdict') || '**', nested->>'legal_anchor', nested->>'trap_alert',
        CASE WHEN required_id = 'ABCDE' THEN nested->>'distractors_note' END));
    END IF;
    IF coalesce(btrim(payload->>'comentario'), '') = '' THEN
      RAISE EXCEPTION 'Preencha o comentário da questão.' USING ERRCODE = '22023';
    END IF;
  ELSIF kind = 'flashcard' AND (
    coalesce(char_length(btrim(payload->>'back')), 0) NOT BETWEEN 1 AND 140
    OR char_length(payload->>'front') > 80 OR char_length(payload->>'explanation') > 160
    OR array_length(string_to_array(payload->>'front', chr(10)), 1) > 2
  ) THEN
    RAISE EXCEPTION 'Confira a frente e a resposta do flashcard.' USING ERRCODE = '22023';
  ELSIF kind = 'poll' AND (cardinality(ids) NOT BETWEEN 2 AND 3 OR
    coalesce(char_length(btrim(payload->>'explicacao')), 0) NOT BETWEEN 1 AND 200) THEN
    RAISE EXCEPTION 'A enquete exige 2 ou 3 opções e uma explicação de até 200 caracteres.' USING ERRCODE = '22023';
  ELSIF kind = 'carousel' THEN
    IF p_patch ? 'title' AND payload ? 'titulo' THEN
      payload := jsonb_set(payload, '{titulo}', payload->'title');
    END IF;
    IF char_length(payload->>'title') > 60 THEN
      RAISE EXCEPTION 'Use até 60 caracteres no título do carrossel.' USING ERRCODE = '22023';
    END IF;
    FOR slide IN SELECT * FROM jsonb_each(coalesce(p_patch->'slides', '{}'::jsonb)) LOOP
      IF slide.key !~ '^(0|[1-9][0-9]{0,2})$' OR jsonb_typeof(payload->'slides'->slide.key::integer) IS DISTINCT FROM 'object' THEN
        RAISE EXCEPTION 'Edite somente telas existentes.' USING ERRCODE = '22023';
      END IF;
      nested := payload->'slides'->slide.key::integer;
      slide_patch := slide.value;
      PERFORM papiragram_private.factory_check_text_patch(slide_patch,
        ARRAY['heading', 'body', 'badge', 'highlight', 'footer_hint', 'statement', 'verdict', 'reason'],
        ARRAY['callout', 'left', 'right', 'micro_check'], ARRAY['bullets']);
      FOREACH field IN ARRAY ARRAY['callout', 'left', 'right', 'micro_check'] LOOP
        IF NOT slide_patch ? field THEN CONTINUE; END IF;
        IF jsonb_typeof(nested->field) IS DISTINCT FROM 'object' THEN
          RAISE EXCEPTION 'Preserve a estrutura das telas.' USING ERRCODE = '22023';
        END IF;
        bit := CASE field WHEN 'callout' THEN 'text' ELSE 'title' END;
        IF field = 'micro_check' THEN
          PERFORM papiragram_private.factory_check_text_patch(slide_patch->field,
            ARRAY['question', 'correct_option', 'feedback_short']);
        ELSE
          PERFORM papiragram_private.factory_check_text_patch(slide_patch->field, ARRAY[bit], '{}',
            CASE WHEN field IN ('left','right') THEN ARRAY['items'] ELSE '{}'::text[] END);
        END IF;
        slide_patch := jsonb_set(slide_patch, ARRAY[field], (nested->field) || (slide_patch->field));
      END LOOP;
      IF slide_patch ? 'heading' AND nested ? 'titulo' THEN
        slide_patch := slide_patch || jsonb_build_object('titulo', slide_patch->'heading');
      END IF;
      IF slide_patch ? 'body' AND nested ? 'corpo' THEN
        slide_patch := slide_patch || jsonb_build_object('corpo', slide_patch->'body');
      END IF;
      nested := nested || slide_patch;
      IF nested ? 'micro_check' AND (coalesce(btrim(nested->'micro_check'->>'question'), '') = ''
        OR coalesce(btrim(nested->'micro_check'->>'feedback_short'), '') = ''
        OR NOT coalesce(nested->'micro_check'->>'correct_option' IN ('C', 'E'), false)) THEN
        RAISE EXCEPTION 'Confira a pergunta, o gabarito e a resposta da última tela.' USING ERRCODE = '22023';
      END IF;
      payload := jsonb_set(payload, ARRAY['slides', slide.key], nested);
    END LOOP;
  END IF;
  RETURN payload;
END;
$$;

CREATE OR REPLACE FUNCTION public.studio_edit_and_approve_factory_card(
  p_card_id uuid, p_expected_version_token text, p_patch jsonb, p_is_gold_example boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  card public.feed_cards := papiragram_private.factory_lock_draft(p_card_id, p_expected_version_token);
  original jsonb := card.content_payload;
  amended jsonb := papiragram_private.factory_patch_card(card, p_patch);
BEGIN
  IF original = amended THEN
    PERFORM public.studio_approve_factory_card(p_card_id, p_expected_version_token, p_is_gold_example);
    RETURN;
  END IF;
  UPDATE public.feed_cards SET content_payload = amended, updated_at = now()
  WHERE id = card.id RETURNING * INTO card;
  PERFORM papiragram_private.factory_record_decision(card, 'edited_approved', p_is_gold_example,
    NULL, NULL, original, amended);
END;
$$;

CREATE OR REPLACE FUNCTION public.factory_edit_review_card(p_card_id uuid, p_review_token text, p_patch jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  card public.feed_cards := papiragram_private.factory_lock_draft(p_card_id, p_review_token);
  amended jsonb := papiragram_private.factory_patch_card(card, p_patch);
BEGIN
  UPDATE public.feed_cards SET content_payload = amended, updated_at = now()
  WHERE id = card.id AND content_payload IS DISTINCT FROM amended;
END;
$$;

CREATE OR REPLACE FUNCTION public.factory_return_card(p_card_id uuid, p_review_token text, p_reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM papiragram_private.factory_require_reviewer();
  IF coalesce(btrim(p_reason, E' \n\r\t'), '') = '' THEN
    RAISE EXCEPTION 'Informe o motivo de devolução.' USING ERRCODE = '22023';
  END IF;
  PERFORM public.studio_reject_factory_card(p_card_id, p_review_token, 'outro', btrim(p_reason, E' \n\r\t'));
END;
$$;

CREATE OR REPLACE FUNCTION public.factory_review_queue(
  p_dossier_id uuid, p_limit integer, p_offset integer, p_clean_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM papiragram_private.factory_require_reviewer();
  RETURN (
    WITH cards AS MATERIALIZED (
      SELECT f.id, f.dossier_id, f.card_type, f.style, f.concept_key, f.content_payload, f.legal_refs,
        f.qa_flags, f.created_at, f.difficulty_tier, f.status, d.block_slug, v.token AS review_token,
        v.token AS card_version_token, coalesce(x.is_gold_example AND v.matches AND x.decision <> 'rejected', false) AS is_gold_example,
        CASE WHEN x.decision IS NULL THEN 'pending' WHEN NOT v.matches THEN 'stale' ELSE x.decision END AS review_status,
        CASE WHEN v.matches THEN x.reason_category END AS reason_category,
        CASE WHEN v.matches THEN x.reason_note END AS reason_note
      FROM public.feed_cards f JOIN public.editorial_dossiers d ON d.id = f.dossier_id
      LEFT JOIN LATERAL papiragram_private.factory_latest_decision(f.id) x ON true
      CROSS JOIN LATERAL (SELECT public.card_version_token(f) AS token,
        papiragram_private.factory_matches_version(f, x) AS matches) v
      WHERE f.status = 'gerado_ia' OR (f.status = 'arquivado' AND x.decision = 'rejected' AND v.matches)
    ), batches AS (
      SELECT d.id, d.block_slug, d.batch_id, n.name AS topic_name, n.sort_order, o.canonical_path,
        count(*) FILTER (WHERE c.status = 'gerado_ia') AS pending
      FROM cards c JOIN public.editorial_dossiers d ON d.id = c.dossier_id
      JOIN public.taxonomy_nodes n ON n.id = d.primary_node_id
      LEFT JOIN public.papiragram_taxonomy_order o ON o.id = n.id
      GROUP BY d.id, n.name, n.sort_order, o.canonical_path
    ), scoped AS MATERIALIZED (
      SELECT *, CASE WHEN status = 'arquivado' THEN 2 WHEN qa_flags <> '[]' THEN 0 ELSE 1 END AS position
      FROM cards WHERE p_dossier_id IS NULL OR dossier_id = p_dossier_id
    ), page AS (
      SELECT * FROM scoped ORDER BY position, created_at, id
      LIMIT least(greatest(coalesce(p_limit, 20), 1), 51) OFFSET greatest(coalesce(p_offset, 0), 0)
    ), stats AS (
      SELECT count(*) AS total,
        count(*) FILTER (WHERE status = 'gerado_ia' AND review_status IN ('approved','edited_approved')) AS ready_count,
        count(*) FILTER (WHERE status = 'gerado_ia' AND review_status NOT IN ('approved','edited_approved')) AS pending_count
      FROM scoped
    ), legacy_clean AS (
      SELECT * FROM scoped WHERE p_dossier_id IS NOT NULL AND status = 'gerado_ia' AND qa_flags = '[]'
    ), legacy_flagged AS (
      SELECT * FROM scoped WHERE p_clean_offset IS NOT NULL AND status = 'gerado_ia' AND qa_flags <> '[]'
      ORDER BY created_at, id
      LIMIT least(greatest(coalesce(p_limit, 20), 1), 51) OFFSET greatest(coalesce(p_offset, 0), 0)
    ), sample AS (
      SELECT * FROM legacy_clean WHERE p_clean_offset IS NOT NULL
      ORDER BY md5(id::text), id LIMIT (SELECT ceil(count(*) * 0.15) FROM legacy_clean)
    ), remaining AS (
      SELECT c.* FROM legacy_clean c WHERE p_clean_offset IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM sample s WHERE s.id = c.id)
      ORDER BY md5(c.id::text), c.id
      LIMIT least(greatest(coalesce(p_limit, 20), 1), 51) OFFSET greatest(coalesce(p_clean_offset, 0), 0)
    )
    SELECT to_jsonb(stats) || jsonb_build_object(
      'batches', coalesce((SELECT jsonb_agg(to_jsonb(b) - 'canonical_path' ORDER BY canonical_path NULLS LAST,
        sort_order NULLS LAST, topic_name, block_slug, id) FROM batches b), '[]'::jsonb),
      'cards', coalesce((SELECT jsonb_agg(to_jsonb(p) - 'position' ORDER BY position, created_at, id) FROM page p), '[]'::jsonb),
      'clean_token', (SELECT md5(string_agg(review_token, ',' ORDER BY id)) FROM legacy_clean)
    ) || CASE WHEN p_clean_offset IS NULL THEN '{}'::jsonb ELSE jsonb_build_object(
      'flagged', coalesce((SELECT jsonb_agg(to_jsonb(f) - 'position' ORDER BY created_at, id) FROM legacy_flagged f), '[]'::jsonb),
      'flagged_count', (SELECT count(*) FROM scoped WHERE status = 'gerado_ia' AND qa_flags <> '[]'),
      'sample', coalesce((SELECT jsonb_agg(to_jsonb(c) - 'position' ORDER BY md5(id::text), id) FROM sample c), '[]'::jsonb),
      'remaining', coalesce((SELECT jsonb_agg(to_jsonb(c) - 'position' ORDER BY md5(id::text), id) FROM remaining c), '[]'::jsonb),
      'clean_count', (SELECT count(*) FROM legacy_clean)
    ) END FROM stats
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.factory_review_queue(p_dossier_id uuid, p_limit integer, p_offset integer)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT public.factory_review_queue(p_dossier_id, p_limit, p_offset, NULL::integer);
$$;

CREATE OR REPLACE FUNCTION papiragram_private.factory_publish_locked(
  p_dossier_id uuid, p_flagged_id uuid, p_legacy_token text, p_legacy boolean)
RETURNS jsonb LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  ids uuid[];
  token text;
  published integer;
BEGIN
  PERFORM papiragram_private.factory_require_reviewer();
  IF p_dossier_id IS NULL THEN RAISE EXCEPTION 'Selecione um lote.' USING ERRCODE = '22023'; END IF;
  SELECT array_agg(locked.id), CASE WHEN p_flagged_id IS NULL THEN md5(string_agg(locked.token, ',' ORDER BY locked.id))
    ELSE max(locked.token) END INTO ids, token
  FROM (
    SELECT f.id, CASE WHEN p_legacy THEN public.card_version_token(f) END AS token
    FROM public.feed_cards f WHERE f.dossier_id = p_dossier_id AND f.status = 'gerado_ia'
      AND (NOT p_legacy OR CASE WHEN p_flagged_id IS NULL THEN f.qa_flags = '[]'
        ELSE f.id = p_flagged_id AND f.qa_flags <> '[]' END)
    ORDER BY f.id FOR UPDATE OF f
  ) locked;
  IF p_legacy AND (token IS NULL OR token IS DISTINCT FROM p_legacy_token) THEN
    RAISE EXCEPTION 'A fila mudou. Confira os cards atualizados.' USING ERRCODE = '40001';
  END IF;

  UPDATE public.feed_cards f SET status = 'aprovado', updated_at = now()
  WHERE f.id = ANY(ids) AND papiragram_private.factory_current_reviewer(f) IS NOT NULL;
  GET DIAGNOSTICS published = ROW_COUNT;
  RETURN jsonb_build_object('published', published, 'pending', coalesce(cardinality(ids), 0) - published);
END;
$$;

CREATE OR REPLACE FUNCTION public.studio_publish_factory_batch(p_dossier_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT papiragram_private.factory_publish_locked(p_dossier_id, NULL, NULL, false);
$$;

CREATE OR REPLACE FUNCTION public.factory_approve_batch(p_dossier_id uuid, p_clean_token text, p_flagged_id uuid)
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT (papiragram_private.factory_publish_locked(p_dossier_id, p_flagged_id, p_clean_token, true)->>'published')::integer;
$$;

CREATE OR REPLACE FUNCTION public.studio_batch_update_card_status(p_card_ids uuid[], p_new_status text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  target public.card_status_enum;
  affected integer;
BEGIN
  PERFORM papiragram_private.factory_require_reviewer();
  target := CASE p_new_status
    WHEN 'approved' THEN 'aprovado'::public.card_status_enum
    WHEN 'draft' THEN 'gerado_ia'::public.card_status_enum
    WHEN 'archived' THEN 'arquivado'::public.card_status_enum
  END;
  IF target IS NULL THEN RAISE EXCEPTION 'Status inválido.' USING ERRCODE = '22023'; END IF;
  PERFORM f.id FROM public.feed_cards f WHERE f.id = ANY(p_card_ids) ORDER BY f.id FOR UPDATE;
  UPDATE public.feed_cards f SET status = target, updated_at = now(),
    reviewed_by = CASE WHEN target = 'aprovado' AND f.dossier_id IS NULL THEN auth.uid() ELSE f.reviewed_by END
  WHERE f.id = ANY(p_card_ids) AND f.status <> target AND (
    target <> 'aprovado' OR f.dossier_id IS NULL OR papiragram_private.factory_can_restore(f)
    OR papiragram_private.factory_current_reviewer(f) IS NOT NULL
  );
  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected;
END;
$$;

CREATE OR REPLACE FUNCTION papiragram_private.factory_memory_excerpt(p_payload jsonb)
RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path = '' AS $$
  SELECT nullif(concat_ws(' · ',
    coalesce(p_payload->>'enunciado', p_payload->>'front', p_payload->>'pergunta',
      p_payload->>'texto', p_payload->>'title', p_payload->>'titulo'),
    p_payload->>'gabarito', coalesce(p_payload->>'back', p_payload->>'ponto_chave', p_payload->>'explicacao'),
    coalesce(p_payload->>'comentario', p_payload->>'legenda', p_payload->>'subtitle')
  ), '');
$$;

CREATE OR REPLACE FUNCTION public.get_mrp_editorial_memory(p_node_id uuid, p_styles text[])
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $$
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
      'decision', d.decision, 'style', d.style, 'reason_category', d.reason_category, 'reason_note', d.reason_note,
      'before', left(papiragram_private.factory_memory_excerpt(d.payload_before), 350),
      'after', left(papiragram_private.factory_memory_excerpt(d.payload_after), 350)
    ) AS example
    FROM scoped d WHERE d.decision IN ('edited_approved', 'rejected')
    ORDER BY d.priority, d.created_at DESC, d.id DESC LIMIT 8
  ), gold AS (
    SELECT d.id, d.priority, d.created_at, jsonb_build_object(
      'style', d.style, 'level', CASE d.cognitive_tier WHEN 'memorizacao' THEN 'N1' WHEN 'atencao' THEN 'N2'
        WHEN 'caso_concreto' THEN 'N3' END,
      'example', left(concat_ws(' · ', nullif(left(f.content_payload->>'gabarito', 12), ''),
        nullif(left(f.content_payload->>'ponto_chave', 150), ''), papiragram_private.factory_memory_excerpt(
          f.content_payload - ARRAY['gabarito', 'ponto_chave'])), 550)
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

REVOKE EXECUTE ON FUNCTION public.factory_guard_card_update(), public.card_version_token(public.feed_cards),
  papiragram_private.factory_require_reviewer(), papiragram_private.factory_latest_decision(uuid),
  papiragram_private.factory_matches_version(public.feed_cards, public.editorial_review_decisions),
  papiragram_private.factory_current_reviewer(public.feed_cards), papiragram_private.factory_can_restore(public.feed_cards),
  papiragram_private.factory_lock_draft(uuid, text),
  papiragram_private.factory_record_decision(public.feed_cards, text, boolean, text, text, jsonb, jsonb),
  papiragram_private.factory_check_text_patch(jsonb, text[], text[], text[]),
  papiragram_private.factory_patch_card(public.feed_cards, jsonb),
  papiragram_private.factory_publish_locked(uuid, uuid, text, boolean), papiragram_private.factory_memory_excerpt(jsonb)
  FROM PUBLIC, anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.studio_approve_factory_card(uuid, text, boolean),
  public.studio_edit_and_approve_factory_card(uuid, text, jsonb, boolean),
  public.studio_reject_factory_card(uuid, text, text, text),
  public.studio_set_factory_gold_example(uuid, text, boolean), public.studio_publish_factory_batch(uuid),
  public.factory_review_queue(uuid, integer, integer), public.factory_review_queue(uuid, integer, integer, integer),
  public.factory_approve_batch(uuid, text, uuid), public.factory_edit_review_card(uuid, text, jsonb),
  public.factory_return_card(uuid, text, text), public.studio_batch_update_card_status(uuid[], text),
  public.studio_approve_filtered_drafts(uuid, text, boolean, integer),
  public.studio_approve_filtered_drafts(uuid, text, boolean, integer, uuid, text, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.studio_approve_factory_card(uuid, text, boolean),
  public.studio_edit_and_approve_factory_card(uuid, text, jsonb, boolean),
  public.studio_reject_factory_card(uuid, text, text, text),
  public.studio_set_factory_gold_example(uuid, text, boolean), public.studio_publish_factory_batch(uuid),
  public.factory_review_queue(uuid, integer, integer), public.factory_review_queue(uuid, integer, integer, integer),
  public.factory_approve_batch(uuid, text, uuid), public.factory_edit_review_card(uuid, text, jsonb),
  public.factory_return_card(uuid, text, text), public.studio_batch_update_card_status(uuid[], text),
  public.studio_approve_filtered_drafts(uuid, text, boolean, integer),
  public.studio_approve_filtered_drafts(uuid, text, boolean, integer, uuid, text, text) TO authenticated;

ALTER FUNCTION public.get_mrp_editorial_memory(uuid, text[]) SECURITY DEFINER;
REVOKE EXECUTE ON FUNCTION public.get_mrp_editorial_memory(uuid, text[]), public.factory_stage_batch(jsonb, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_mrp_editorial_memory(uuid, text[]), public.factory_stage_batch(jsonb, jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
