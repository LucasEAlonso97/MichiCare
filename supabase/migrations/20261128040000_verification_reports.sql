-- Verificación de refugios, administración y denuncias.

-- ───────────── Roles de administración y verificación ─────────────
alter table public.profiles
  add column verified boolean not null default false,
  add column verified_at timestamptz,
  add column is_admin boolean not null default false;

-- Los refugios que ya existían quedan verificados (no desaparece nada publicado).
update public.profiles set verified = true, verified_at = now() where role = 'shelter';

-- Ninguna de estas columnas es editable desde la app (los grants de update ya son por columna).

create function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = (select auth.uid())), false);
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ───────────── Michis visibles solo de refugios verificados ─────────────
-- Se ven: los de refugios verificados; y siempre para su refugio, su familia adoptante y los admins.
drop policy "gatitos visibles para todos" on public.cats;
create policy "gatitos visibles de refugios verificados" on public.cats
  for select using (
    exists (select 1 from public.profiles s where s.id = shelter_id and s.verified)
    or shelter_id = (select auth.uid())
    or adopter_id = (select auth.uid())
    or public.is_admin()
  );

-- ───────────── Denuncias ─────────────
create type public.report_reason as enum ('venta', 'falso', 'maltrato', 'spam', 'otro');
create type public.report_status as enum ('abierta', 'resuelta', 'descartada');

create table public.reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid references public.profiles (id) on delete set null default auth.uid(),
  cat_id       uuid references public.cats (id) on delete cascade,
  shelter_id   uuid references public.profiles (id) on delete cascade,
  reason       public.report_reason not null,
  details      text not null default '',
  status       public.report_status not null default 'abierta',
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz,
  check (cat_id is not null or shelter_id is not null),
  check (length(details) <= 1000)
);
create index reports_status_idx on public.reports (status, created_at desc);
create index reports_cat_idx on public.reports (cat_id);
create index reports_shelter_idx on public.reports (shelter_id);
create index reports_reporter_idx on public.reports (reporter_id);

alter table public.reports enable row level security;

create policy "denuncias: cualquiera con cuenta denuncia" on public.reports
  for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'abierta');
create policy "denuncias: las ve quien denunció y los admins" on public.reports
  for select to authenticated using (reporter_id = (select auth.uid()) or public.is_admin());
create policy "denuncias: solo admins las resuelven" on public.reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ───────────── Notificaciones ─────────────
alter type public.notification_kind add value if not exists 'shelter_verified';
alter type public.notification_kind add value if not exists 'admin_new_shelter';
alter type public.notification_kind add value if not exists 'admin_new_report';

-- Refugio nuevo → aviso a los admins
create function public.notify_admins_new_shelter()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'shelter' and not new.verified then
    insert into public.notifications (user_id, kind, title, body)
    select a.id, 'admin_new_shelter', '🏠 Nuevo refugio para revisar',
           coalesce(nullif(new.display_name, ''), 'Un refugio') || coalesce(' (' || new.city || ')', '') || ' se registró y espera aprobación.'
    from public.profiles a where a.is_admin;
  end if;
  return new;
end;
$$;
revoke execute on function public.notify_admins_new_shelter() from public, anon, authenticated;
create trigger profile_new_shelter_notify after insert on public.profiles
  for each row execute function public.notify_admins_new_shelter();

-- Denuncia nueva → aviso a los admins
create function public.notify_admins_new_report()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_target text;
begin
  select coalesce((select 'el michi ' || c.name from public.cats c where c.id = new.cat_id),
                  (select 'el refugio ' || p.display_name from public.profiles p where p.id = new.shelter_id),
                  'una publicación')
    into v_target;
  insert into public.notifications (user_id, kind, title, body, cat_id)
  select a.id, 'admin_new_report', '🚩 Nueva denuncia', 'Denunciaron a ' || v_target || ' (' || new.reason || ').', new.cat_id
  from public.profiles a where a.is_admin;
  return new;
end;
$$;
revoke execute on function public.notify_admins_new_report() from public, anon, authenticated;
create trigger report_created_notify after insert on public.reports
  for each row execute function public.notify_admins_new_report();

-- ───────────── Funciones de administración ─────────────
create function public.admin_shelters()
returns table (id uuid, display_name text, city text, shelter_description text, verified boolean,
               phone text, instagram text, email text, created_at timestamptz, cats bigint, open_reports bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  return query
    select p.id, p.display_name, p.city, p.shelter_description, p.verified,
           c.phone, c.instagram, u.email::text, p.created_at,
           (select count(*) from public.cats x where x.shelter_id = p.id),
           (select count(*) from public.reports r where r.status = 'abierta'
              and (r.shelter_id = p.id or r.cat_id in (select x.id from public.cats x where x.shelter_id = p.id)))
    from public.profiles p
    left join public.profile_contacts c on c.id = p.id
    left join auth.users u on u.id = p.id
    where p.role = 'shelter'
    order by p.verified, p.created_at desc;
end;
$$;
revoke execute on function public.admin_shelters() from public, anon;
grant execute on function public.admin_shelters() to authenticated;

create function public.admin_set_verified(p_shelter uuid, p_verified boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  update public.profiles
     set verified = p_verified, verified_at = case when p_verified then now() end
   where id = p_shelter and role = 'shelter';
  if p_verified then
    insert into public.notifications (user_id, kind, title, body, dedupe_key)
    values (p_shelter, 'shelter_verified', '✅ ¡Tu refugio fue verificado!',
            'Tus michis ya se ven en MichiCare y podés recibir solicitudes.', 'verified:' || p_shelter)
    on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  end if;
end;
$$;
revoke execute on function public.admin_set_verified(uuid, boolean) from public, anon;
grant execute on function public.admin_set_verified(uuid, boolean) to authenticated;

-- Columnas privadas del perfil: quién es admin y cuándo aceptó los términos no se exponen por la API.
revoke select on public.profiles from anon, authenticated;
grant select (id, role, display_name, city, shelter_description, shelter_needs, donation_alias,
              adoption_commitments, verified, verified_at, created_at)
  on public.profiles to anon, authenticated;
