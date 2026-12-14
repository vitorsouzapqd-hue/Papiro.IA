-- Desbloqueia edicao de legal_anchor na fila de revisao e alinha montagem de comentario sem ** duplo.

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
      PERFORM papiragram_private.factory_check_text_patch(slide_patch, ARRAY['verdict', 'legal_anchor', 'trap_alert', 'distractors_note']);
      nested := (payload->'commentary') || slide_patch;
      IF coalesce(btrim(nested->>'verdict'), '') = '' OR coalesce(btrim(nested->>'legal_anchor'), '') = ''
        OR coalesce(btrim(nested->>'trap_alert'), '') = ''
        OR (required_id = 'ABCDE' AND coalesce(btrim(nested->>'distractors_note'), '') = '') THEN
        RAISE EXCEPTION 'Preencha os blocos do comentário.' USING ERRCODE = '22023';
      END IF;
      payload := payload || jsonb_build_object('commentary', nested, 'comentario', concat_ws(chr(10) || chr(10),
        nullif(btrim(nested->>'verdict'), ''), nullif(btrim(nested->>'legal_anchor'), ''),
        nullif(btrim(nested->>'trap_alert'), ''),
        CASE WHEN required_id = 'ABCDE' THEN nullif(btrim(nested->>'distractors_note'), '') END));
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
