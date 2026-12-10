-- Garante valor padrão em display_name para novos perfis criados via REST
ALTER TABLE public.papiragram_profiles
  ALTER COLUMN display_name SET DEFAULT 'Concurseiro';
