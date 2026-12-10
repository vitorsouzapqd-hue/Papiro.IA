ALTER TYPE public.card_status_enum ADD VALUE IF NOT EXISTS 'revisao';

CREATE TABLE IF NOT EXISTS public.card_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.feed_cards(id) ON DELETE CASCADE,
  reporter_key text NOT NULL,
  user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  reason text NOT NULL CHECK (reason IN (
    'gabarito_errado',
    'desatualizada',
    'enunciado_ambiguo',
    'erro_texto',
    'assunto_trocado',
    'repetida'
  )),
  details text NULL CHECK (char_length(details) <= 280),
  card_snapshot jsonb NOT NULL,
  reporter_context jsonb NOT NULL DEFAULT '{}'::jsonb,
  credibility_weight numeric(4,2) NOT NULL DEFAULT 1.00,
  status text NOT NULL DEFAULT 'aberto' CHECK (status IN (
    'aberto',
    'em_revisao',
    'corrigido',
    'anulado',
    'improcedente'
  )),
  resolution_note text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz NULL,
  CONSTRAINT card_reports_card_reporter_unique UNIQUE (card_id, reporter_key)
);

CREATE INDEX IF NOT EXISTS idx_card_reports_card_status
  ON public.card_reports (card_id, status);

CREATE INDEX IF NOT EXISTS idx_card_reports_reporter_status
  ON public.card_reports (reporter_key, status);

CREATE OR REPLACE FUNCTION public.fn_evaluate_card_report_quarantine()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_weight numeric(8,2);
  v_distinct_reporters integer;
BEGIN
  SELECT
    COALESCE(SUM(credibility_weight), 0),
    COUNT(DISTINCT reporter_key)
  INTO v_total_weight, v_distinct_reporters
  FROM public.card_reports
  WHERE card_id = NEW.card_id
    AND status = 'aberto'
    AND reason IN ('gabarito_errado', 'desatualizada', 'enunciado_ambiguo', 'assunto_trocado');

  IF v_total_weight >= 4.00 AND v_distinct_reporters >= 2 THEN
    UPDATE public.feed_cards
    SET status = 'revisao'
    WHERE id = NEW.card_id
      AND status = 'aprovado';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_evaluate_card_report_quarantine ON public.card_reports;
CREATE TRIGGER trg_evaluate_card_report_quarantine
  AFTER INSERT ON public.card_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_evaluate_card_report_quarantine();

CREATE OR REPLACE VIEW public.v_card_reports_queue AS
SELECT
  cr.card_id,
  SUM(cr.credibility_weight)::numeric(8,2) AS total_weight,
  COUNT(*)::integer AS report_count,
  jsonb_object_agg(r.reason, r.cnt) AS reasons_summary,
  MAX(cr.created_at) AS last_reported_at
FROM public.card_reports cr
JOIN (
  SELECT card_id, reason, COUNT(*)::integer AS cnt
  FROM public.card_reports
  WHERE status = 'aberto'
  GROUP BY card_id, reason
) r ON r.card_id = cr.card_id
WHERE cr.status = 'aberto'
GROUP BY cr.card_id
ORDER BY total_weight DESC, report_count DESC;

ALTER TABLE public.card_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public insert card reports" ON public.card_reports;
CREATE POLICY "Public insert card reports"
  ON public.card_reports
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    card_id IS NOT NULL
    AND char_length(trim(reporter_key)) > 0
    AND (user_id IS NULL OR user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Reporter read own card reports" ON public.card_reports;
CREATE POLICY "Reporter read own card reports"
  ON public.card_reports
  FOR SELECT
  TO anon, authenticated
  USING (
    (user_id IS NOT NULL AND user_id = auth.uid())
    OR (reporter_key = COALESCE(current_setting('request.headers', true)::jsonb->>'x-reporter-key', ''))
    OR (auth.role() = 'authenticated' AND public.is_papiragram_admin())
  );

DROP POLICY IF EXISTS "Admins manage card reports" ON public.card_reports;
CREATE POLICY "Admins manage card reports"
  ON public.card_reports
  FOR ALL
  TO authenticated
  USING (public.is_papiragram_admin())
  WITH CHECK (public.is_papiragram_admin());
