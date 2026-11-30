-- Avisos por zona (alertas de michis nuevos) y hogares de tránsito disponibles.

alter type public.notification_kind add value if not exists 'cat_alert';
alter type public.notification_kind add value if not exists 'foster_invite';

-- ───────────── Avisos por zona ─────────────
-- Cada persona tiene (como mucho) una alerta: zonas, qué busca y con quién convive el michi.
create table public.cat_alerts (
  user_id      uuid primary key references public.profiles (id) on delete cascade,
  active       boolean not null default true,
  zones        text[]  not null default '{}',         -- vacío = cualquier zona
  looking_for  public.looking_for not null default 'ambos',
  needs_cats   boolean not null default false,          -- el michi tiene que llevarse bien con gatos
  needs_dogs   boolean not null default false,
  needs_kids   boolean not null default false,
  only_urgent  boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (cardinality(zones) <= 20)
);

alter table public.cat_alerts enable row level security;
create policy "alertas: cada uno ve la suya" on public.cat_alerts
  for select to authenticated using (user_id = (select auth.uid()));
create policy "alertas: cada uno crea la suya" on public.cat_alerts
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "alertas: cada uno edita la suya" on public.cat_alerts
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "alertas: cada uno borra la suya" on public.cat_alerts
  for delete to authenticated using (user_id = (select auth.uid()));

create trigger cat_alerts_updated_at before update on public.cat_alerts
  for each row execute function public.set_updated_at();

-- Avisa a quienes tienen una alerta que coincide con el michi.
-- Se dispara al publicar un michi y cuando un michi pasa a urgencia alta.
-- Solo para refugios verificados, y nunca al propio equipo del refugio.
create function public.notify_cat_alerts()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  s record;
  became_urgent boolean := tg_op = 'UPDATE' and new.urgency = 'alta' and old.urgency <> 'alta';
begin
  if new.status <> 'disponible' then return new; end if;
  if tg_op = 'UPDATE' and not became_urgent then return new; end if;

  select p.city, p.verified, p.display_name into s from public.profiles p where p.id = new.shelter_id;
  if not coalesce(s.verified, false) then return new; end if;

  insert into public.notifications (user_id, kind, title, body, cat_id)
  select a.user_id, 'cat_alert',
         case when became_urgent then '¡' || new.name || ' necesita casa urgente!'
              when new.urgency = 'alta' then 'Nuevo michi urgente: ' || new.name
              else 'Nuevo michi: ' || new.name end,
         case new.looking_for when 'adopcion' then 'Busca adopción' when 'transito' then 'Busca tránsito'
              else 'Busca adopción o tránsito' end
           || coalesce(' en ' || nullif(trim(s.city), ''), '') || ' · ' || s.display_name,
         new.id
  from public.cat_alerts a
  where a.active
    and (cardinality(a.zones) = 0
         or lower(trim(coalesce(s.city, ''))) in (select lower(trim(z)) from unnest(a.zones) z))
    and (a.looking_for = 'ambos' or new.looking_for = 'ambos' or a.looking_for = new.looking_for)
    and (not a.needs_cats or new.good_with_cats)
    and (not a.needs_dogs or new.good_with_dogs)
    and (not a.needs_kids or new.good_with_kids)
    and (not a.only_urgent or new.urgency = 'alta')
    and a.user_id not in (select public.shelter_recipients(new.shelter_id));
  return new;
end;
$$;
revoke execute on function public.notify_cat_alerts() from public, anon, authenticated;

create trigger cats_notify_alerts_insert after insert on public.cats
  for each row execute function public.notify_cat_alerts();
create trigger cats_notify_alerts_urgent after update of urgency on public.cats
  for each row execute function public.notify_cat_alerts();

-- ───────────── Hogares de tránsito ─────────────
-- Personas que se ofrecen a transitar. No se publica su contacto: los refugios verificados ven
-- la oferta y le mandan un pedido para un michi; la persona decide si se postula.
create table public.foster_homes (
  user_id      uuid primary key references public.profiles (id) on delete cascade,
  active       boolean not null default true,
  capacity     int not null default 1 check (capacity between 1 and 10),
  duration     text not null default 'semanas' check (duration in ('semanas', 'meses', 'lo_que_haga_falta')),
  has_cats     boolean not null default false,
  has_dogs     boolean not null default false,
  has_kids     boolean not null default false,
  kittens      boolean not null default false,   -- puede con bebés (mamadera, cuidados cada pocas horas)
  special_care boolean not null default false,   -- puede dar medicación o cuidados especiales
  notes        text not null default '' check (length(notes) <= 500),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

alter table public.foster_homes enable row level security;
create policy "tránsitos: cada uno ve el suyo" on public.foster_homes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "tránsitos: cada uno crea el suyo" on public.foster_homes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "tránsitos: cada uno edita el suyo" on public.foster_homes
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "tránsitos: cada uno borra el suyo" on public.foster_homes
  for delete to authenticated using (user_id = (select auth.uid()));

create trigger foster_homes_updated_at before update on public.foster_homes
  for each row execute function public.set_updated_at();

-- Refugio verificado que maneja quien llama (la cuenta o alguien del equipo), si hay alguno.
create function public.my_verified_shelter()
returns uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p
  where p.role = 'shelter' and p.verified
    and (p.id = (select auth.uid())
         or exists (select 1 from public.shelter_members m where m.shelter_id = p.id and m.user_id = (select auth.uid())))
  order by (p.id = (select auth.uid())) desc
  limit 1;
$$;
revoke execute on function public.my_verified_shelter() from public, anon, authenticated;

-- Lista de tránsitos para un refugio verificado: nombre, zona y condiciones (sin contacto).
create function public.foster_homes_list()
returns table (user_id uuid, display_name text, city text, capacity int, duration text,
               has_cats boolean, has_dogs boolean, has_kids boolean, kittens boolean, special_care boolean,
               notes text, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if public.my_verified_shelter() is null then
    raise exception 'Solo para refugios verificados';
  end if;
  return query
    select f.user_id, p.display_name, p.city, f.capacity, f.duration,
           f.has_cats, f.has_dogs, f.has_kids, f.kittens, f.special_care, f.notes, f.updated_at
    from public.foster_homes f join public.profiles p on p.id = f.user_id
    where f.active and f.user_id <> (select auth.uid())
    order by f.updated_at desc;
end;
$$;
revoke execute on function public.foster_homes_list() from public, anon;
grant execute on function public.foster_homes_list() to authenticated;

-- Pedidos de tránsito que mandó el refugio (uno por michi y persona).
create table public.foster_invites (
  cat_id     uuid not null references public.cats (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  sent_by    uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (cat_id, user_id)
);
create index foster_invites_user_idx on public.foster_invites (user_id);
alter table public.foster_invites enable row level security;
create policy "pedidos de tránsito: los ve el refugio" on public.foster_invites
  for select to authenticated using (
    exists (select 1 from public.cats c where c.id = cat_id and public.can_manage_shelter(c.shelter_id))
  );
-- Se crean solo con invite_foster().

-- El refugio le pide a una persona que transite un michi. Le llega un aviso con link al michi.
create function public.invite_foster(p_user uuid, p_cat uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c record;
  sname text;
begin
  select k.id, k.name, k.shelter_id, k.status, k.looking_for into c from public.cats k where k.id = p_cat;
  if c.id is null or not public.can_manage_shelter(c.shelter_id) then
    raise exception 'Michi no encontrado';
  end if;
  if not exists (select 1 from public.profiles p where p.id = c.shelter_id and p.verified) then
    raise exception 'Solo para refugios verificados';
  end if;
  if c.status <> 'disponible' or c.looking_for = 'adopcion' then
    raise exception 'Ese michi no está buscando tránsito';
  end if;
  if not exists (select 1 from public.foster_homes f where f.user_id = p_user and f.active) then
    raise exception 'Esa persona ya no está disponible para transitar';
  end if;
  if (select count(*) from public.foster_invites i join public.cats k on k.id = i.cat_id
      where k.shelter_id = c.shelter_id and i.created_at > now() - interval '1 day') >= 30 then
    raise exception 'Llegaste al máximo de pedidos por hoy';
  end if;

  insert into public.foster_invites (cat_id, user_id, sent_by) values (p_cat, p_user, (select auth.uid()))
  on conflict do nothing;
  if not found then
    raise exception 'Ya le pediste tránsito para este michi';
  end if;

  select p.display_name into sname from public.profiles p where p.id = c.shelter_id;
  insert into public.notifications (user_id, kind, title, body, cat_id)
  values (p_user, 'foster_invite', sname || ' te pide tránsito para ' || c.name,
          'Vieron que te ofreciste como hogar de tránsito. Mirá su ficha y, si podés, postulate.', p_cat);
end;
$$;
revoke execute on function public.invite_foster(uuid, uuid) from public, anon;
grant execute on function public.invite_foster(uuid, uuid) to authenticated;

-- Para la lista del refugio: a quiénes ya les pidió tránsito para cada michi
create function public.my_foster_invites()
returns table (cat_id uuid, user_id uuid)
language sql stable security definer set search_path = '' as $$
  select i.cat_id, i.user_id from public.foster_invites i join public.cats c on c.id = i.cat_id
  where public.can_manage_shelter(c.shelter_id);
$$;
revoke execute on function public.my_foster_invites() from public, anon;
grant execute on function public.my_foster_invites() to authenticated;
