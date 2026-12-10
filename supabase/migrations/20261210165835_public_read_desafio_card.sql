DROP POLICY IF EXISTS "Public read approved feed cards" ON public.feed_cards;
CREATE POLICY "Public read approved feed cards"
  ON public.feed_cards
  FOR SELECT
  TO anon
  USING (status = 'aprovado'::public.card_status_enum);

DROP POLICY IF EXISTS "Public read active taxonomy nodes" ON public.taxonomy_nodes;
CREATE POLICY "Public read active taxonomy nodes"
  ON public.taxonomy_nodes
  FOR SELECT
  TO anon
  USING (is_active = true);
