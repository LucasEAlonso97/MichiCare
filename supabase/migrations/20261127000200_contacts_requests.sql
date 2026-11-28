-- Contactos privados, datos de la solicitud y cambio de estado automático al aceptar.

-- ───────────── Perfiles: públicos (nombre, ciudad, rol) ─────────────
alter table public.profiles drop column phone;

drop policy "perfiles visibles para usuarios logueados" on public.profiles;
create policy "perfiles públicos"
  on public.profiles for select using (true);

-- Nadie puede cambiarse el rol desde la app: solo columnas editables.
revoke update on public.profiles from authenticated, anon;
grant update (display_name, city, shelter_description) on public.profiles to authenticated;

-- ───────────── Contactos: privados ─────────────
create table public.profile_contacts (
  id        uuid primary key references public.profiles (id) on delete cascade,
  phone     text not null default '',
  instagram text not null default ''
);

alter table public.profile_contacts enable row level security;

create policy "contacto: propio, solicitante para el refugio, refugio si aceptó"
  on public.profile_contacts for select to authenticated
  using (
    id = (select auth.uid())
    -- el refugio ve el contacto de quien le pidió un gatito
    or exists (
      select 1 from public.adoption_requests r join public.cats c on c.id = r.cat_id
      where r.user_id = profile_contacts.id and c.shelter_id = (select auth.uid())
    )
    -- el adoptante ve el contacto del refugio que le aceptó una solicitud
    or exists (
      select 1 from public.adoption_requests r join public.cats c on c.id = r.cat_id
      where r.user_id = (select auth.uid()) and c.shelter_id = profile_contacts.id
        and r.status = 'aceptada'
    )
  );

create policy "contacto: cada uno edita el suyo"
  on public.profile_contacts for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Alta de perfil + contacto al registrarse (datos en raw_user_meta_data)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, role, display_name, city)
  values (
    new.id,
    coalesce((m ->> 'role')::public.user_role, 'user'),
    coalesce(m ->> 'display_name', ''),
    nullif(m ->> 'city', '')
  );
  insert into public.profile_contacts (id, phone, instagram)
  values (new.id, coalesce(m ->> 'phone', ''), coalesce(m ->> 'instagram', ''));
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ───────────── Solicitudes: formulario corto ─────────────
alter table public.adoption_requests
  add column housing text not null default 'departamento' check (housing in ('casa', 'departamento')),
  add column has_other_pets boolean not null default false;

-- El refugio solo puede cambiar el estado de la solicitud, nada más.
revoke update on public.adoption_requests from authenticated, anon;
grant update (status) on public.adoption_requests to authenticated;

-- Al aceptar → el gatito pasa a "En proceso" (si no está adoptado).
create function public.on_request_accepted()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.status = 'aceptada' and old.status is distinct from 'aceptada' then
    update public.cats set status = 'en_proceso'
    where id = new.cat_id and status <> 'adoptado';
  end if;
  return new;
end;
$$;
revoke execute on function public.on_request_accepted() from public, anon, authenticated;

create trigger request_accepted
  after update of status on public.adoption_requests
  for each row execute function public.on_request_accepted();
