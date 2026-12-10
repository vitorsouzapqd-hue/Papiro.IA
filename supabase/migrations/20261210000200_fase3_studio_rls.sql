DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'feed_cards' AND policyname = 'Admins manage all feed cards'
  ) THEN
    CREATE POLICY "Admins manage all feed cards"
      ON public.feed_cards
      FOR ALL
      USING (public.is_papiragram_admin())
      WITH CHECK (public.is_papiragram_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'exam_template_nodes' AND policyname = 'Admins manage exam template nodes'
  ) THEN
    CREATE POLICY "Admins manage exam template nodes"
      ON public.exam_template_nodes
      FOR ALL
      USING (public.is_papiragram_admin())
      WITH CHECK (public.is_papiragram_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'taxonomy_nodes' AND policyname = 'Admins manage taxonomy nodes'
  ) THEN
    CREATE POLICY "Admins manage taxonomy nodes"
      ON public.taxonomy_nodes
      FOR ALL
      USING (public.is_papiragram_admin())
      WITH CHECK (public.is_papiragram_admin());
  END IF;
END $$;
