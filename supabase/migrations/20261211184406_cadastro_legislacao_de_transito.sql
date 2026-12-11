INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, handle, sort_order, is_active)
VALUES (NULL, 1, 'Legislação de Trânsito', 'legislacao-de-transito', '@legislacaodetransito', 22, true)
ON CONFLICT (slug) DO NOTHING;
