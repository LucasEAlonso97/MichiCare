-- Catsitters (2/2): perfil, consultas, contacto al aceptar, reseñas, verificación y avisos.
-- MichiCare no cobra ni intermedia pagos: el catsitter pone su precio y lo arreglan entre ellos.

-- ───────────── Perfil del catsitter ─────────────
create table public.catsitter_profiles (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  active      boolean not null default true,              -- "tomo clientes" (se puede pausar)
  bio         text not null default '' check (length(bio) <= 1000),
  experience  text not null default '' check (length(experience) <= 600),
  photo_url   text check (photo_url is null or (photo_url like 'https://%' and length(photo_url) < 500)),
  zones       text[] not null default '{}' check (cardinality(zones) <= 20),
  services    text[] not null default '{}'
              check (services <@ array['visitas', 'alojamiento', 'medicacion', 'traslados']::text[]),
  price_visit int check (price_visit between 0 and 10000000),   -- por visita
  price_night int check (price_night between 0 and 10000000),   -- por noche (alojamiento)
  price_notes text not null default '' check (length(price_notes) <= 200),
  max_cats    int not null default 3 check (max_cats between 1 and 20),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.catsitter_profiles enable row level security;

create trigger catsitter_profiles_updated_at before update on public.catsitter_profiles
  for each row execute function public.set_updated_at();

create function public.is_catsitter_account(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_user and p.role = 'catsitter');
$$;
revoke execute on function public.is_catsitter_account(uuid) from public, anon;
grant execute on function public.is_catsitter_account(uuid) to authenticated;

-- La tabla solo la toca su dueño; el público la ve con search_catsitters() (solo verificados y activos).
create policy "catsitter: ve su perfil" on public.catsitter_profiles
  for select to authenticated using (user_id = (select auth.uid()));
create policy "catsitter: crea su perfil" on public.catsitter_profiles
  for insert to authenticated with check (user_id = (select auth.uid()) and public.is_catsitter_account(user_id));
create policy "catsitter: edita su perfil" on public.catsitter_profiles
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "catsitter: borra su perfil" on public.catsitter_profiles
  for delete to authenticated using (user_id = (select auth.uid()));

-- ───────────── Consultas (cliente → catsitter) ─────────────
create table public.sitter_requests (
  id           uuid primary key default gen_random_uuid(),
  sitter_id    uuid not null references public.profiles (id) on delete cascade,
  client_id    uuid not null references public.profiles (id) on delete cascade,
  service      text not null check (service in ('visitas', 'alojamiento', 'medicacion', 'traslados')),
  start_date   date not null,
  end_date     date not null,
  cats_count   int not null default 1 check (cats_count between 1 and 20),
  zone         text not null default '' check (length(zone) <= 80),
  message      text not null default '' check (length(message) <= 1000),
  status       text not null default 'pendiente' check (status in ('pendiente', 'aceptada', 'rechazada', 'cancelada')),
  created_at   timestamptz not null default now(),
  responded_at timestamptz,
  check (end_date >= start_date and end_date - start_date <= 120),
  check (sitter_id <> client_id)
);
create index sitter_requests_sitter_idx on public.sitter_requests (sitter_id, created_at desc);
create index sitter_requests_client_idx on public.sitter_requests (client_id, created_at desc);
alter table public.sitter_requests enable row level security;

-- ¿El catsitter está verificado, activo y ofrece ese servicio?
create function public.sitter_available(p_sitter uuid, p_service text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.catsitter_profiles s join public.profiles p on p.id = s.user_id
    where s.user_id = p_sitter and p.role = 'catsitter' and p.verified and s.active and p_service = any (s.services)
  );
$$;
revoke execute on function public.sitter_available(uuid, text) from public, anon;
grant execute on function public.sitter_available(uuid, text) to authenticated;

create policy "consultas: las ven cliente y catsitter" on public.sitter_requests
  for select to authenticated using (client_id = (select auth.uid()) or sitter_id = (select auth.uid()));
create policy "consultas: el cliente las crea" on public.sitter_requests
  for insert to authenticated with check (
    client_id = (select auth.uid())
    and status = 'pendiente'
    and start_date >= current_date - 1
    and public.sitter_available(sitter_id, service)
  );
create policy "consultas: cliente y catsitter cambian el estado" on public.sitter_requests
  for update to authenticated using (client_id = (select auth.uid()) or sitter_id = (select auth.uid()));
-- Solo se puede cambiar el estado (las reglas de quién puede qué están en el trigger)
revoke update on public.sitter_requests from authenticated, anon;
grant update (status) on public.sitter_requests to authenticated;

-- Límite anti-spam: hasta 10 consultas pendientes por cliente
create function public.sitter_request_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.sitter_requests r where r.client_id = new.client_id and r.status = 'pendiente') >= 10 then
    raise exception 'Tenés muchas consultas sin responder. Esperá alguna respuesta antes de mandar más.';
  end if;
  return new;
end;
$$;
revoke execute on function public.sitter_request_limit() from public, anon, authenticated;
create trigger sitter_requests_limit before insert on public.sitter_requests
  for each row execute function public.sitter_request_limit();

-- Quién puede pasar a qué estado:
--   catsitter: pendiente → aceptada / rechazada; pendiente o aceptada → cancelada
--   cliente:   pendiente o aceptada → cancelada
create function public.sitter_request_transition()
returns trigger language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if new.status = old.status then return new; end if;
  if uid = old.sitter_id then
    if not ((old.status = 'pendiente' and new.status in ('aceptada', 'rechazada'))
            or (old.status in ('pendiente', 'aceptada') and new.status = 'cancelada')) then
      raise exception 'No se puede pasar de % a %', old.status, new.status;
    end if;
  elsif uid = old.client_id then
    if not (old.status in ('pendiente', 'aceptada') and new.status = 'cancelada') then
      raise exception 'Solo podés cancelar la consulta';
    end if;
  elsif uid is not null then
    raise exception 'No autorizado';
  end if;
  new.responded_at := coalesce(old.responded_at, now());
  return new;
end;
$$;
revoke execute on function public.sitter_request_transition() from public, anon, authenticated;
create trigger sitter_requests_transition before update on public.sitter_requests
  for each row execute function public.sitter_request_transition();

-- Avisos de consultas
create function public.notify_sitter_request()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  client_name text;
  sitter_name text;
  servicio text;
begin
  select display_name into client_name from public.profiles where id = new.client_id;
  select display_name into sitter_name from public.profiles where id = new.sitter_id;
  servicio := case new.service when 'visitas' then 'visitas a domicilio' when 'alojamiento' then 'alojamiento'
                               when 'medicacion' then 'medicación y cuidados' else 'traslados' end;
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, kind, title, body)
    values (new.sitter_id, 'sitter_request', '🐱 Nueva consulta de ' || coalesce(nullif(client_name, ''), 'alguien'),
            initcap(servicio) || ' del ' || to_char(new.start_date, 'DD/MM') || ' al ' || to_char(new.end_date, 'DD/MM')
            || ' · ' || new.cats_count || case when new.cats_count = 1 then ' michi' else ' michis' end);
  elsif new.status <> old.status then
    if new.status in ('aceptada', 'rechazada') then
      insert into public.notifications (user_id, kind, title, body)
      values (new.client_id, 'sitter_response',
              case when new.status = 'aceptada' then '🎉 ' || sitter_name || ' aceptó tu consulta'
                   else sitter_name || ' no puede esta vez' end,
              case when new.status = 'aceptada' then 'Ya podés ver su WhatsApp para coordinar.'
                   else 'Probá con otro catsitter de tu zona.' end);
    elsif new.status = 'cancelada' then
      insert into public.notifications (user_id, kind, title, body)
      values (case when (select auth.uid()) = new.client_id then new.sitter_id else new.client_id end,
              'sitter_response', 'Se canceló una consulta',
              'La consulta de ' || servicio || ' del ' || to_char(new.start_date, 'DD/MM') || ' quedó cancelada.');
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.notify_sitter_request() from public, anon, authenticated;
create trigger sitter_requests_notify after insert or update of status on public.sitter_requests
  for each row execute function public.notify_sitter_request();

-- Contacto: catsitter y cliente se ven el WhatsApp recién cuando la consulta está aceptada
create policy "contacto: catsitter y cliente con consulta aceptada" on public.profile_contacts
  for select to authenticated using (
    exists (
      select 1 from public.sitter_requests r
      where r.status = 'aceptada'
        and ((r.client_id = (select auth.uid()) and r.sitter_id = profile_contacts.id)
             or (r.sitter_id = (select auth.uid()) and r.client_id = profile_contacts.id))
    )
  );

-- ───────────── Reseñas ─────────────
create table public.sitter_reviews (
  id         uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.sitter_requests (id) on delete cascade,
  sitter_id  uuid not null references public.profiles (id) on delete cascade,
  client_id  uuid not null references public.profiles (id) on delete cascade,
  rating     int not null check (rating between 1 and 5),
  comment    text not null default '' check (length(comment) <= 600),
  created_at timestamptz not null default now()
);
create index sitter_reviews_sitter_idx on public.sitter_reviews (sitter_id, created_at desc);
alter table public.sitter_reviews enable row level security;

create policy "reseñas: son públicas" on public.sitter_reviews for select to anon, authenticated using (true);
-- Solo quien tuvo una consulta aceptada con ese catsitter, y una vez que el cuidado empezó
create policy "reseñas: las deja el cliente" on public.sitter_reviews
  for insert to authenticated with check (
    client_id = (select auth.uid())
    and exists (
      select 1 from public.sitter_requests r
      where r.id = request_id and r.client_id = (select auth.uid()) and r.sitter_id = sitter_reviews.sitter_id
        and r.status = 'aceptada' and r.start_date <= current_date
    )
  );
create policy "reseñas: cada uno borra la suya" on public.sitter_reviews
  for delete to authenticated using (client_id = (select auth.uid()));
revoke update on public.sitter_reviews from authenticated, anon;

create function public.notify_sitter_review()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, kind, title, body)
  values (new.sitter_id, 'sitter_review', '⭐ Te dejaron una reseña de ' || new.rating || ' estrellas',
          coalesce(nullif(left(new.comment, 120), ''), 'Mirala en tu panel.'));
  return new;
end;
$$;
revoke execute on function public.notify_sitter_review() from public, anon, authenticated;
create trigger sitter_reviews_notify after insert on public.sitter_reviews
  for each row execute function public.notify_sitter_review();

-- ───────────── Búsqueda pública (solo verificados, activos y con perfil completo) ─────────────
create function public.search_catsitters(p_id uuid default null)
returns table (user_id uuid, display_name text, city text, bio text, experience text, photo_url text,
               zones text[], services text[], price_visit int, price_night int, price_notes text,
               max_cats int, rating numeric, reviews bigint, since timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.user_id, p.display_name, p.city, s.bio, s.experience, s.photo_url, s.zones, s.services,
         s.price_visit, s.price_night, s.price_notes, s.max_cats,
         (select round(avg(v.rating)::numeric, 1) from public.sitter_reviews v where v.sitter_id = s.user_id),
         (select count(*) from public.sitter_reviews v where v.sitter_id = s.user_id),
         p.created_at
  from public.catsitter_profiles s join public.profiles p on p.id = s.user_id
  where p.role = 'catsitter' and p.verified and s.active
    and cardinality(s.zones) > 0 and cardinality(s.services) > 0
    and (p_id is null or s.user_id = p_id)
  order by 14 desc nulls last, 13 desc nulls last, p.created_at;
$$;
revoke execute on function public.search_catsitters(uuid) from public;
grant execute on function public.search_catsitters(uuid) to anon, authenticated;

-- ───────────── Verificación (admin) ─────────────
create or replace function public.notify_admins_new_shelter()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'shelter' and not new.verified then
    insert into public.notifications (user_id, kind, title, body)
    select a.id, 'admin_new_shelter', '🏠 Nuevo refugio para revisar',
           coalesce(nullif(new.display_name, ''), 'Un refugio') || coalesce(' (' || new.city || ')', '') || ' se registró y espera aprobación.'
    from public.profiles a where a.is_admin;
  elsif new.role = 'catsitter' and not new.verified then
    insert into public.notifications (user_id, kind, title, body)
    select a.id, 'admin_new_catsitter', '🐱 Nuevo catsitter para revisar',
           coalesce(nullif(new.display_name, ''), 'Alguien') || coalesce(' (' || new.city || ')', '') || ' se registró como catsitter y espera aprobación.'
    from public.profiles a where a.is_admin;
  end if;
  return new;
end;
$$;
revoke execute on function public.notify_admins_new_shelter() from public, anon, authenticated;

create or replace function public.admin_set_verified(p_shelter uuid, p_verified boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_role public.user_role;
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  update public.profiles
     set verified = p_verified, verified_at = case when p_verified then now() end
   where id = p_shelter and role in ('shelter', 'catsitter')
  returning role into v_role;
  if p_verified and v_role is not null then
    insert into public.notifications (user_id, kind, title, body, dedupe_key)
    values (p_shelter,
            (case when v_role = 'catsitter' then 'sitter_verified' else 'shelter_verified' end)::public.notification_kind,
            case when v_role = 'catsitter' then '✅ ¡Tu perfil de catsitter fue verificado!' else '✅ ¡Tu refugio fue verificado!' end,
            case when v_role = 'catsitter' then 'Ya aparecés en la búsqueda de catsitters y podés recibir consultas.'
                 else 'Tus michis ya se ven en MichiCare y podés recibir solicitudes.' end,
            'verified:' || p_shelter)
    on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  end if;
end;
$$;
revoke execute on function public.admin_set_verified(uuid, boolean) from public, anon;
grant execute on function public.admin_set_verified(uuid, boolean) to authenticated;

create function public.admin_catsitters()
returns table (id uuid, display_name text, city text, bio text, verified boolean, phone text, instagram text,
               email text, created_at timestamptz, zones text[], services text[], requests bigint, rating numeric,
               open_reports bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Solo administradores'; end if;
  return query
    select p.id, p.display_name, p.city, coalesce(s.bio, ''), p.verified, c.phone, c.instagram, u.email::text,
           p.created_at, coalesce(s.zones, '{}'), coalesce(s.services, '{}'),
           (select count(*) from public.sitter_requests r where r.sitter_id = p.id),
           (select round(avg(v.rating)::numeric, 1) from public.sitter_reviews v where v.sitter_id = p.id),
           (select count(*) from public.reports r where r.status = 'abierta' and r.shelter_id = p.id)
    from public.profiles p
    left join public.catsitter_profiles s on s.user_id = p.id
    left join public.profile_contacts c on c.id = p.id
    left join auth.users u on u.id = p.id
    where p.role = 'catsitter'
    order by p.verified, p.created_at desc;
end;
$$;
revoke execute on function public.admin_catsitters() from public, anon;
grant execute on function public.admin_catsitters() to authenticated;

-- Denuncias a un catsitter: usan la columna shelter_id (es "el perfil denunciado")
create or replace function public.notify_admins_new_report()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_target text;
begin
  select coalesce((select 'el michi ' || c.name from public.cats c where c.id = new.cat_id),
                  (select case when p.role = 'catsitter' then 'el catsitter ' else 'el refugio ' end || p.display_name
                     from public.profiles p where p.id = new.shelter_id),
                  'una publicación')
    into v_target;
  insert into public.notifications (user_id, kind, title, body, cat_id)
  select a.id, 'admin_new_report', '🚩 Nueva denuncia', 'Denunciaron a ' || v_target || ' (' || new.reason || ').', new.cat_id
  from public.profiles a where a.is_admin;
  return new;
end;
$$;
revoke execute on function public.notify_admins_new_report() from public, anon, authenticated;

-- ───────────── Limpieza de fotos: la foto del catsitter también está "en uso" ─────────────
create or replace function public.orphan_photos()
returns table (name text, total bigint)
language sql stable security definer set search_path = '' as $$
  with used as (
    select split_part(p, '/object/public/cat-photos/', 2) as name from public.cats c, unnest(c.photos) p
    union
    select split_part(f.photo_url, '/object/public/cat-photos/', 2) from public.followups f
    union
    select split_part(s.photo_url, '/object/public/cat-photos/', 2) from public.catsitter_profiles s where s.photo_url is not null
  ),
  objs as (
    select o.name, o.created_at from storage.objects o where o.bucket_id = 'cat-photos'
  )
  select o.name, (select count(*) from objs) as total
  from objs o
  where o.created_at < now() - interval '2 days'
    and o.name not in (select u.name from used u where u.name <> '')
  order by o.created_at
  limit 1000;
$$;
revoke execute on function public.orphan_photos() from public, anon, authenticated;
grant execute on function public.orphan_photos() to service_role;
