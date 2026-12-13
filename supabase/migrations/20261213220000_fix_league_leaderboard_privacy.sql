BEGIN;

-- Corrige a privacidade de public.league_leaderboard preservando o ranking entre
-- participantes autorizados sem abrir SELECT direto em papiragram_profiles.
CREATE OR REPLACE FUNCTION public.papiragram_league_leaderboard_rows()
RETURNS TABLE (
  league_id uuid,
  user_id uuid,
  display_name text,
  avatar_url text,
  weekly_xp integer,
  tier_level smallint,
  is_private boolean,
  equipped_frame text,
  equipped_title text,
  equipped_badge text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    lm.league_id,
    p.user_id,
    p.display_name,
    p.avatar_url,
    p.weekly_xp,
    l.tier_level,
    l.is_private,
    p.equipped_frame,
    p.equipped_title,
    p.equipped_badge
  FROM public.league_members lm
  JOIN public.leagues l
    ON l.id = lm.league_id
  JOIN public.papiragram_profiles p
    ON p.user_id = lm.user_id
  WHERE (
    (
      COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), '') = 'service_role'
      OR current_user IN ('postgres', 'service_role', 'supabase_admin')
    )
    AND (l.is_private = true OR p.is_league_private = false)
  ) OR (
    auth.uid() IS NOT NULL
    AND (
      (l.is_private = false AND (p.is_league_private = false OR p.user_id = auth.uid()))
      OR (
        l.is_private = true
        AND (
          l.owner_id = auth.uid()
          OR EXISTS (
            SELECT 1
            FROM public.league_members my_lm
            WHERE my_lm.league_id = l.id
              AND my_lm.user_id = auth.uid()
          )
        )
      )
    )
  );
$$;

REVOKE ALL ON FUNCTION public.papiragram_league_leaderboard_rows() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.papiragram_league_leaderboard_rows() TO authenticated, service_role;

CREATE OR REPLACE VIEW public.league_leaderboard
WITH (security_invoker = true) AS
SELECT
  r.league_id,
  r.user_id,
  r.display_name,
  r.avatar_url,
  r.weekly_xp,
  r.tier_level,
  r.is_private,
  r.equipped_frame,
  r.equipped_title,
  r.equipped_badge
FROM public.papiragram_league_leaderboard_rows() r
WHERE EXISTS (
  SELECT 1
  FROM public.leagues l
  WHERE l.id = r.league_id
);

REVOKE ALL ON public.league_leaderboard FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.league_leaderboard TO authenticated, service_role;

COMMIT;
