-- MichiCare — esquema inicial
-- Roles: 'user' (adoptante/tránsito) y 'shelter' (refugio)

-- ───────────── Tipos ─────────────
create type public.user_role     as enum ('user', 'shelter');
create type public.cat_urgency   as enum ('alta', 'media', 'baja');
create type public.cat_status    as enum ('disponible', 'en_proceso', 'en_transito', 'adoptado');
create type public.looking_for   as enum ('adopcion', 'transito', 'ambos');
create type public.cat_sex       as enum ('macho', 'hembra');
create type public.request_type  as enum ('adopcion', 'transito');
create type public.request_status as enum ('pendiente', 'aceptada', 'rechazada');

-- ───────────── Perfiles ─────────────
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  role         public.user_role not null default 'user',
  display_name text not null default '',
  phone        text,
  city         text,
  -- solo refugios
  shelter_description text,
  created_at   timestamptz not null default now()
);

-- Crea el perfil al registrarse. El rol y nombre vienen en raw_user_meta_data.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, role, display_name)
  values (
    new.id,
    coalesce((new.raw_user_meta_data ->> 'role')::public.user_role, 'user'),
    coalesce(new.raw_user_meta_data ->> 'display_name', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────── Gatitos ─────────────
create table public.cats (
  id            uuid primary key default gen_random_uuid(),
  shelter_id    uuid not null references public.profiles (id) on delete cascade,
  name          text not null check (length(trim(name)) > 0),
  photos        text[] not null default '{}',  -- paths dentro del bucket cat-photos
  age_months    int  not null check (age_months >= 0),
  sex           public.cat_sex not null,
  urgency       public.cat_urgency not null default 'media',
  status        public.cat_status not null default 'disponible',
  looking_for   public.looking_for not null default 'adopcion',
  neutered      boolean not null default false,
  vaccinated    boolean not null default false,
  dewormed      boolean not null default false,
  health_notes  text not null default '',
  good_with_cats boolean not null default false,
  good_with_dogs boolean not null default false,
  good_with_kids boolean not null default false,
  description   text not null default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index cats_shelter_idx  on public.cats (shelter_id);
create index cats_priority_idx on public.cats (urgency, created_at) where status <> 'adoptado';

create function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger cats_updated_at before update on public.cats
  for each row execute function public.set_updated_at();

-- ───────────── Solicitudes ─────────────
create table public.adoption_requests (
  id          uuid primary key default gen_random_uuid(),
  cat_id      uuid not null references public.cats (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  type        public.request_type not null,
  status      public.request_status not null default 'pendiente',
  message     text not null default '',
  created_at  timestamptz not null default now(),
  unique (cat_id, user_id, type)
);

create index requests_cat_idx  on public.adoption_requests (cat_id);
create index requests_user_idx on public.adoption_requests (user_id);

-- ───────────── Seguridad (RLS) ─────────────
alter table public.profiles          enable row level security;
alter table public.cats              enable row level security;
alter table public.adoption_requests enable row level security;

create function public.is_shelter()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'shelter');
$$;

-- profiles
create policy "perfiles visibles para usuarios logueados"
  on public.profiles for select to authenticated using (true);
create policy "cada uno edita su perfil"
  on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- cats
create policy "gatitos visibles para todos"
  on public.cats for select using (true);
create policy "refugio crea sus gatitos"
  on public.cats for insert to authenticated
  with check (shelter_id = (select auth.uid()) and public.is_shelter());
create policy "refugio edita sus gatitos"
  on public.cats for update to authenticated
  using (shelter_id = (select auth.uid())) with check (shelter_id = (select auth.uid()));
create policy "refugio borra sus gatitos"
  on public.cats for delete to authenticated using (shelter_id = (select auth.uid()));

-- adoption_requests
create policy "usuario ve sus solicitudes, refugio ve las de sus gatitos"
  on public.adoption_requests for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (select 1 from public.cats c where c.id = cat_id and c.shelter_id = (select auth.uid()))
  );
create policy "usuario crea solicitudes"
  on public.adoption_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pendiente');
create policy "refugio responde solicitudes de sus gatitos"
  on public.adoption_requests for update to authenticated
  using (exists (select 1 from public.cats c where c.id = cat_id and c.shelter_id = (select auth.uid())));

-- ───────────── Fotos (Storage) ─────────────
-- Bucket público de lectura. Cada refugio sube en la carpeta {su user id}/...
insert into storage.buckets (id, name, public) values ('cat-photos', 'cat-photos', true)
  on conflict (id) do nothing;

create policy "fotos: refugio sube en su carpeta"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'cat-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos: refugio borra en su carpeta"
  on storage.objects for delete to authenticated
  using (bucket_id = 'cat-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
