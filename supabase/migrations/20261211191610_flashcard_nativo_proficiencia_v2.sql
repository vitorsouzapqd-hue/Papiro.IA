alter type public.card_type_enum add value if not exists 'flashcard';
notify pgrst, 'reload schema';
