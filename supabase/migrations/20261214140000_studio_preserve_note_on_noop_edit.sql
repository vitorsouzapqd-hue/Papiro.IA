-- Preserva p_reason_note em studio_edit_and_approve_factory_card quando original = amended (sem duplicar decisão).

BEGIN;

CREATE OR REPLACE FUNCTION public.studio_edit_and_approve_factory_card(
  p_card_id uuid,
  p_expected_version_token text,
  p_patch jsonb,
  p_is_gold_example boolean DEFAULT false,
  p_reason_note text DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  card public.feed_cards := papiragram_private.factory_lock_draft(p_card_id, p_expected_version_token);
  original jsonb := card.content_payload;
  amended jsonb := papiragram_private.factory_patch_card(card, p_patch);
  note text := nullif(left(btrim(p_reason_note), 2000), '');
BEGIN
  IF original = amended THEN
    PERFORM public.studio_approve_factory_card(p_card_id, p_expected_version_token, p_is_gold_example);
    IF note IS NOT NULL THEN
      UPDATE public.editorial_review_decisions
      SET reason_note = note
      WHERE id = (papiragram_private.factory_latest_decision(card.id)).id
        AND reason_note IS DISTINCT FROM note;
    END IF;
    RETURN;
  END IF;
  UPDATE public.feed_cards SET content_payload = amended, updated_at = now()
  WHERE id = card.id RETURNING * INTO card;
  PERFORM papiragram_private.factory_record_decision(card, 'edited_approved', p_is_gold_example,
    NULL, note, original, amended);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.studio_edit_and_approve_factory_card(uuid, text, jsonb, boolean, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.studio_edit_and_approve_factory_card(uuid, text, jsonb, boolean, text)
  TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
