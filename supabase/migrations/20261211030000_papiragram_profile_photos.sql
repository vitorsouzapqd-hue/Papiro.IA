create table public.papiragram_profile_photos (
  user_id uuid primary key references auth.users(id) on delete cascade,
  photo text check (
    photo is null or (
      length(photo) <= 150000
      and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'
    )
  )
);

alter table public.papiragram_profile_photos enable row level security;
revoke all on public.papiragram_profile_photos from public, anon, authenticated;
grant select, insert, update on public.papiragram_profile_photos to authenticated;

create policy "Users manage their own profile photo"
on public.papiragram_profile_photos for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
