-- Intercala disciplinas antes de limitar os candidatos e preserva a prioridade dentro de cada matéria.
CREATE OR REPLACE FUNCTION public.get_for_you_queue(p_limit integer DEFAULT 10, p_exclude_ids uuid[] DEFAULT '{}'::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_template_id UUID;
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 10), 1), 30);
  v_rev_cap INT;
  v_cards JSONB := '[]'::JSONB;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Usuário não autenticado.');
  END IF;

  SELECT active_exam_template_id INTO v_template_id
  FROM public.papiragram_profiles
  WHERE user_id = v_user_id;

  IF v_template_id IS NULL THEN
    SELECT id INTO v_template_id
    FROM public.exam_templates
    WHERE is_active = TRUE
    ORDER BY id ASC
    LIMIT 1;
  END IF;

  v_rev_cap := GREATEST(1, FLOOR(v_limit * 0.40)::INT);

  WITH node_counts AS (
    SELECT
      etn.node_id,
      etn.priority_order,
      COUNT(fc.id) FILTER (WHERE fc.status = 'aprovado' AND fc.card_type = 'question') AS q_cnt,
      COUNT(fc.id) FILTER (WHERE fc.status = 'aprovado' AND fc.card_type = 'carousel') AS c_cnt,
      COUNT(fc.id) FILTER (WHERE fc.status = 'aprovado' AND fc.card_type = 'short_post') AS s_cnt
    FROM public.exam_template_nodes etn
    LEFT JOIN public.feed_cards fc ON fc.primary_node_id = etn.node_id
    WHERE etn.template_id = v_template_id
    GROUP BY etn.node_id, etn.priority_order
  ),
  p3_check AS (
    SELECT COUNT(*) FILTER (WHERE q_cnt >= 6 AND c_cnt >= 2 AND s_cnt >= 1) AS p3_ready_cnt
    FROM node_counts
  ),
  eligible_nodes AS (
    SELECT
      nc.node_id,
      nc.priority_order,
      (nc.q_cnt >= 6 AND nc.c_cnt >= 2 AND nc.s_cnt >= 1) AS is_p3
    FROM node_counts nc, p3_check pc
    WHERE (pc.p3_ready_cnt >= 4 AND nc.q_cnt >= 6 AND nc.c_cnt >= 2 AND nc.s_cnt >= 1)
       OR (pc.p3_ready_cnt < 4 AND nc.q_cnt >= 3 AND (nc.c_cnt + nc.s_cnt) >= 1)
  ),
  last_seen AS (
    SELECT DISTINCT ON (uci.card_id)
      uci.card_id,
      uci.is_correct,
      uci.answered_at
    FROM public.user_card_interactions uci
    WHERE uci.user_id = v_user_id
    ORDER BY uci.card_id, uci.answered_at DESC
  ),
  due_revisions AS (
    SELECT fc.id, 1 AS tier_rank, f.due_date AS sort_ts, COALESCE(f.stability, 0) AS stab
    FROM public.user_node_fsrs f
    JOIN public.feed_cards fc ON fc.primary_node_id = f.node_id
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE f.user_id = v_user_id
      AND f.due_date IS NOT NULL
      AND f.due_date <= now()
      AND fc.status = 'aprovado'
      AND fc.card_type = 'question'
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::UUID[])))
      AND (
        ls.card_id IS NULL
        OR (ls.is_correct IS TRUE AND ls.answered_at <= now() - INTERVAL '72 hours')
        OR (ls.is_correct IS FALSE AND ls.answered_at <= now() - INTERVAL '12 hours')
      )
    ORDER BY row_number() OVER (
      PARTITION BY fc.discipline_id
      ORDER BY f.due_date ASC,
      CASE
        WHEN COALESCE(f.stability, 0) < 2 THEN CASE fc.difficulty_tier::TEXT WHEN 'letra_lei' THEN 1 WHEN 'lei_seca_modificada' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
        WHEN COALESCE(f.stability, 0) < 5 THEN CASE fc.difficulty_tier::TEXT WHEN 'lei_seca_modificada' THEN 1 WHEN 'cebraspe' THEN 2 WHEN 'fgv' THEN 3 ELSE 4 END
        ELSE CASE fc.difficulty_tier::TEXT WHEN 'fgv' THEN 1 WHEN 'fcc_outras' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
      END ASC, fc.id
    ), f.due_date ASC,
      CASE
        WHEN COALESCE(f.stability, 0) < 2 THEN CASE fc.difficulty_tier::TEXT WHEN 'letra_lei' THEN 1 WHEN 'lei_seca_modificada' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
        WHEN COALESCE(f.stability, 0) < 5 THEN CASE fc.difficulty_tier::TEXT WHEN 'lei_seca_modificada' THEN 1 WHEN 'cebraspe' THEN 2 WHEN 'fgv' THEN 3 ELSE 4 END
        ELSE CASE fc.difficulty_tier::TEXT WHEN 'fgv' THEN 1 WHEN 'fcc_outras' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
      END ASC, fc.id
    LIMIT v_rev_cap
  ),
  focus_cards AS (
    SELECT fc.id, 2 AS tier_rank, uan.created_at AS sort_ts, COALESCE(f.stability, 0) AS stab
    FROM public.user_active_nodes uan
    JOIN eligible_nodes en ON en.node_id = uan.node_id
    JOIN public.feed_cards fc ON fc.primary_node_id = uan.node_id
    LEFT JOIN public.user_node_fsrs f ON f.user_id = v_user_id AND f.node_id = uan.node_id
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE uan.user_id = v_user_id
      AND uan.template_id = v_template_id
      AND fc.status = 'aprovado'
      AND fc.id NOT IN (SELECT id FROM due_revisions)
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::UUID[])))
      AND (
        ls.card_id IS NULL
        OR (fc.card_type = 'question' AND ls.is_correct IS TRUE AND ls.answered_at <= now() - INTERVAL '72 hours')
        OR (fc.card_type = 'question' AND ls.is_correct IS FALSE AND ls.answered_at <= now() - INTERVAL '12 hours')
        OR (fc.card_type <> 'question' AND ls.answered_at <= now() - INTERVAL '14 days')
      )
    ORDER BY row_number() OVER (
      PARTITION BY fc.discipline_id
      ORDER BY CASE
        WHEN COALESCE(f.stability, 0) < 2 THEN CASE fc.difficulty_tier::TEXT WHEN 'letra_lei' THEN 1 WHEN 'lei_seca_modificada' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
        WHEN COALESCE(f.stability, 0) < 5 THEN CASE fc.difficulty_tier::TEXT WHEN 'lei_seca_modificada' THEN 1 WHEN 'cebraspe' THEN 2 WHEN 'fgv' THEN 3 ELSE 4 END
        ELSE CASE fc.difficulty_tier::TEXT WHEN 'fgv' THEN 1 WHEN 'fcc_outras' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
      END ASC,
      fc.created_at DESC, fc.id
    ), CASE
        WHEN COALESCE(f.stability, 0) < 2 THEN CASE fc.difficulty_tier::TEXT WHEN 'letra_lei' THEN 1 WHEN 'lei_seca_modificada' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
        WHEN COALESCE(f.stability, 0) < 5 THEN CASE fc.difficulty_tier::TEXT WHEN 'lei_seca_modificada' THEN 1 WHEN 'cebraspe' THEN 2 WHEN 'fgv' THEN 3 ELSE 4 END
        ELSE CASE fc.difficulty_tier::TEXT WHEN 'fgv' THEN 1 WHEN 'fcc_outras' THEN 2 WHEN 'cebraspe' THEN 3 ELSE 4 END
      END ASC,
      fc.created_at DESC, fc.id
    LIMIT v_limit
  ),
  escape_cards AS (
    SELECT fc.id, 3 AS tier_rank, fc.created_at AS sort_ts, 0::NUMERIC AS stab
    FROM eligible_nodes en
    JOIN public.feed_cards fc ON fc.primary_node_id = en.node_id
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE en.node_id NOT IN (
      SELECT node_id FROM public.user_active_nodes
      WHERE user_id = v_user_id AND template_id = v_template_id
    )
      AND fc.status = 'aprovado'
      AND fc.card_type = 'question'
      AND fc.id NOT IN (SELECT id FROM due_revisions UNION ALL SELECT id FROM focus_cards)
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::UUID[])))
      AND (
        ls.card_id IS NULL
        OR (ls.is_correct IS TRUE AND ls.answered_at <= now() - INTERVAL '72 hours')
        OR (ls.is_correct IS FALSE AND ls.answered_at <= now() - INTERVAL '12 hours')
      )
    ORDER BY row_number() OVER (
      PARTITION BY fc.discipline_id
      ORDER BY en.priority_order ASC, fc.created_at DESC, fc.id
    ), en.priority_order ASC, fc.created_at DESC, fc.id
    LIMIT v_limit
  ),
  reinforce_cards AS (
    SELECT fc.id, 4 AS tier_rank, COALESCE(ls.answered_at, fc.created_at) AS sort_ts, 0::NUMERIC AS stab
    FROM public.feed_cards fc
    LEFT JOIN last_seen ls ON ls.card_id = fc.id
    WHERE fc.status = 'aprovado'
      AND fc.card_type = 'question'
      AND fc.id NOT IN (
        SELECT id FROM due_revisions
        UNION ALL SELECT id FROM focus_cards
        UNION ALL SELECT id FROM escape_cards
      )
      AND NOT (fc.id = ANY(COALESCE(p_exclude_ids, '{}'::UUID[])))
    ORDER BY row_number() OVER (
      PARTITION BY fc.discipline_id
      ORDER BY CASE WHEN ls.is_correct IS FALSE THEN 0 ELSE 1 END ASC,
      COALESCE(ls.answered_at, '1970-01-01'::TIMESTAMPTZ) ASC, fc.id
    ), CASE WHEN ls.is_correct IS FALSE THEN 0 ELSE 1 END ASC,
      COALESCE(ls.answered_at, '1970-01-01'::TIMESTAMPTZ) ASC, fc.id
    LIMIT v_limit
  ),
  candidates AS (
    SELECT id, tier_rank, sort_ts FROM due_revisions
    UNION ALL SELECT id, tier_rank, sort_ts FROM focus_cards
    UNION ALL SELECT id, tier_rank, sort_ts FROM escape_cards
    UNION ALL SELECT id, tier_rank, sort_ts FROM reinforce_cards
  ),
  combined AS (
    SELECT c.*, row_number() OVER (
      PARTITION BY fc.discipline_id ORDER BY c.tier_rank, c.sort_ts, c.id
    ) AS discipline_slot
    FROM candidates c
    JOIN public.feed_cards fc ON fc.id = c.id
    ORDER BY discipline_slot, c.tier_rank, c.sort_ts, c.id
    LIMIT v_limit
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', fc.id,
      'card_type', fc.card_type,
      'status', fc.status,
      'discipline_id', fc.discipline_id,
      'primary_node_id', fc.primary_node_id,
      'difficulty_tier', fc.difficulty_tier,
      'concept_key', fc.concept_key,
      'legal_refs', fc.legal_refs,
      'content_payload', fc.content_payload
    )
    ORDER BY c.discipline_slot, c.tier_rank, c.sort_ts, c.id
  ), '[]'::JSONB)
  INTO v_cards
  FROM combined c
  JOIN public.feed_cards fc ON fc.id = c.id;

  RETURN jsonb_build_object(
    'success', true,
    'template_id', v_template_id,
    'cards', v_cards
  );
END;
$function$;
