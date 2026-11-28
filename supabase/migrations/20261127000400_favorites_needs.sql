-- Favoritos de adoptantes + necesidades/donaciones del refugio.

create table public.favorites (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  cat_id     uuid not null references public.cats (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, cat_id)
);
create index favorites_cat_idx on public.favorites (cat_id);

alter table public.favorites enable row level security;

create policy "favoritos: cada uno ve los suyos"
  on public.favorites for select to authenticated using (user_id = (select auth.uid()));
create policy "favoritos: cada uno agrega los suyos"
  on public.favorites for insert to authenticated with check (user_id = (select auth.uid()));
create policy "favoritos: cada uno borra los suyos"
  on public.favorites for delete to authenticated using (user_id = (select auth.uid()));

-- Lo que necesita el refugio (público) y alias para donar (público, lo publica el refugio).
alter table public.profiles
  add column shelter_needs text,
  add column donation_alias text;

grant update (display_name, city, shelter_description, shelter_needs, donation_alias)
  on public.profiles to authenticated;
