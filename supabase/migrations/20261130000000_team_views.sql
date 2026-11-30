-- Equipo del refugio (voluntarios), invitaciones y visitas por michi.

-- ───────────── Equipo ─────────────
create table public.shelter_members (
  shelter_id  uuid not null references public.profiles (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (shelter_id, user_id),
  check (shelter_id <> user_id)
);
create index shelter_members_user_idx on public.shelter_members (user_id);

alter table public.shelter_members enable row level security;

-- ¿Quien llama puede gestionar este refugio? (la cuenta del refugio o alguien de su equipo)
create function public.can_manage_shelter(p_shelter uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_shelter = (select auth.uid())
      or exists (select 1 from public.shelter_members m where m.shelter_id = p_shelter and m.user_id = (select auth.uid()));
$$;
revoke execute on function public.can_manage_shelter(uuid) from public, anon;
grant execute on function public.can_manage_shelter(uuid) to authenticated;

-- Quiénes reciben los avisos de un refugio: la cuenta del refugio y su equipo
create function public.shelter_recipients(p_shelter uuid)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select p_shelter
  union
  select m.user_id from public.shelter_members m where m.shelter_id = p_shelter;
$$;
revoke execute on function public.shelter_recipients(uuid) from public, anon, authenticated;

create policy "equipo: lo ve el mismo equipo" on public.shelter_members
  for select to authenticated using (public.can_manage_shelter(shelter_id));
create policy "equipo: el refugio saca gente y cada uno puede irse" on public.shelter_members
  for delete to authenticated using (shelter_id = (select auth.uid()) or user_id = (select auth.uid()));
-- Para sumarse se usa join_shelter() con un código de invitación (no hay insert directo).

-- ───────────── Invitaciones ─────────────
create table public.shelter_invites (
  code        text primary key default replace(gen_random_uuid()::text, '-', ''),
  shelter_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '7 days'
);
create index shelter_invites_shelter_idx on public.shelter_invites (shelter_id);
alter table public.shelter_invites enable row level security;
create policy "invitaciones: las ve la cuenta del refugio" on public.shelter_invites
  for select to authenticated using (shelter_id = (select auth.uid()));
create policy "invitaciones: las borra la cuenta del refugio" on public.shelter_invites
  for delete to authenticated using (shelter_id = (select auth.uid()));

-- Crea (o devuelve la vigente) invitación del refugio. Solo la cuenta del refugio.
create function public.create_shelter_invite()
returns text language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if not exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'shelter') then
    raise exception 'Solo la cuenta del refugio puede invitar';
  end if;
  select code into v_code from public.shelter_invites
   where shelter_id = (select auth.uid()) and expires_at > now() order by created_at desc limit 1;
  if v_code is null then
    insert into public.shelter_invites (shelter_id) values ((select auth.uid())) returning code into v_code;
  end if;
  return v_code;
end;
$$;
revoke execute on function public.create_shelter_invite() from public, anon;
grant execute on function public.create_shelter_invite() to authenticated;

-- Datos públicos de una invitación (para mostrar "Te invitan a sumarte a X")
create function public.invite_info(p_code text)
returns table (shelter_id uuid, shelter_name text, valid boolean)
language sql stable security definer set search_path = '' as $$
  select i.shelter_id, p.display_name, i.expires_at > now()
  from public.shelter_invites i join public.profiles p on p.id = i.shelter_id
  where i.code = p_code;
$$;
revoke execute on function public.invite_info(text) from public;
grant execute on function public.invite_info(text) to anon, authenticated;

alter type public.notification_kind add value if not exists 'team_joined';

create function public.join_shelter(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_shelter uuid; v_name text; v_me text;
begin
  if (select auth.uid()) is null then raise exception 'Iniciá sesión para sumarte'; end if;
  select i.shelter_id into v_shelter from public.shelter_invites i where i.code = p_code and i.expires_at > now();
  if v_shelter is null then raise exception 'La invitación no es válida o venció'; end if;
  if exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'shelter') then
    raise exception 'Esta cuenta ya es de un refugio. Para ser voluntarix, creá una cuenta personal.';
  end if;
  insert into public.shelter_members (shelter_id, user_id) values (v_shelter, (select auth.uid()))
    on conflict do nothing;
  select coalesce(nullif(display_name, ''), 'Alguien') into v_me from public.profiles where id = (select auth.uid());
  select display_name into v_name from public.profiles where id = v_shelter;
  insert into public.notifications (user_id, kind, title, body)
  values (v_shelter, 'team_joined', '🤝 ' || v_me || ' se sumó al equipo', 'Ya puede cargar michis y responder solicitudes de ' || v_name || '.');
  return v_shelter;
end;
$$;
revoke execute on function public.join_shelter(text) from public, anon;
grant execute on function public.join_shelter(text) to authenticated;

-- Miembros del equipo con su email (solo para quien gestiona el refugio)
create function public.shelter_team(p_shelter uuid)
returns table (user_id uuid, display_name text, email text, joined_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_shelter(p_shelter) then raise exception 'Sin permiso'; end if;
  return query
    select m.user_id, p.display_name, u.email::text, m.created_at
    from public.shelter_members m
    join public.profiles p on p.id = m.user_id
    left join auth.users u on u.id = m.user_id
    where m.shelter_id = p_shelter
    order by m.created_at;
end;
$$;
revoke execute on function public.shelter_team(uuid) from public, anon;
grant execute on function public.shelter_team(uuid) to authenticated;


-- ───────────── Reglas: "el refugio" ahora es la cuenta del refugio o su equipo ─────────────
drop policy "gatitos visibles de refugios verificados" on public.cats;
create policy "gatitos visibles de refugios verificados" on public.cats
  for select using (
    exists (select 1 from public.profiles s where s.id = shelter_id and s.verified)
    or public.can_manage_shelter(shelter_id)
    or adopter_id = (select auth.uid())
    or public.is_admin()
  );

drop policy "refugio crea sus gatitos" on public.cats;
create policy "refugio crea sus gatitos" on public.cats
  for insert to authenticated with check (
    public.can_manage_shelter(shelter_id)
    and exists (select 1 from public.profiles s where s.id = shelter_id and s.role = 'shelter')
  );

drop policy "refugio edita sus gatitos" on public.cats;
create policy "refugio edita sus gatitos" on public.cats
  for update to authenticated using (public.can_manage_shelter(shelter_id)) with check (public.can_manage_shelter(shelter_id));

drop policy "refugio borra sus gatitos" on public.cats;
create policy "refugio borra sus gatitos" on public.cats
  for delete to authenticated using (public.can_manage_shelter(shelter_id));

drop policy "usuario ve sus solicitudes, refugio ve las de sus gatitos" on public.adoption_requests;
create policy "usuario ve sus solicitudes, refugio ve las de sus gatitos" on public.adoption_requests
  for select to authenticated using (
    user_id = (select auth.uid())
    or exists (select 1 from public.cats c where c.id = cat_id and public.can_manage_shelter(c.shelter_id))
  );

drop policy "refugio responde solicitudes de sus gatitos" on public.adoption_requests;
create policy "refugio responde solicitudes de sus gatitos" on public.adoption_requests
  for update to authenticated using (
    exists (select 1 from public.cats c where c.id = cat_id and public.can_manage_shelter(c.shelter_id))
  );

drop policy "contacto: propio, solicitante para el refugio, refugio si acept" on public.profile_contacts;
create policy "contacto: propio, solicitante para el refugio, refugio si aceptó" on public.profile_contacts
  for select to authenticated using (
    id = (select auth.uid())
    or exists (
      select 1 from public.adoption_requests r join public.cats c on c.id = r.cat_id
      where r.user_id = profile_contacts.id and public.can_manage_shelter(c.shelter_id)
    )
    or exists (
      select 1 from public.adoption_requests r join public.cats c on c.id = r.cat_id
      where r.user_id = (select auth.uid()) and c.shelter_id = profile_contacts.id and r.status = 'aceptada'
    )
  );

create or replace function public.is_caretaker(p_cat uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.cats c
    where c.id = p_cat
      and (public.can_manage_shelter(c.shelter_id)
           or (c.status = 'adoptado' and c.adopter_id = (select auth.uid())))
  );
$$;

-- ───────────── Avisos: también al equipo ─────────────
create or replace function public.notify_request_new()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_cat record; v_name text;
begin
  select c.id, c.name, c.shelter_id into v_cat from public.cats c where c.id = new.cat_id;
  select coalesce(nullif(p.display_name, ''), 'Alguien') into v_name from public.profiles p where p.id = new.user_id;
  insert into public.notifications (user_id, kind, title, body, request_id, cat_id)
  select r, 'request_new', 'Nueva solicitud para ' || v_cat.name,
         v_name || ' quiere ' || case new.type when 'adopcion' then 'adoptar' else 'darle tránsito a' end || ' a ' || v_cat.name || '.',
         new.id, v_cat.id
  from public.shelter_recipients(v_cat.shelter_id) as r;
  return new;
end;
$$;

create or replace function public.notify_followup_new()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_cat record;
begin
  select c.id, c.name, c.shelter_id into v_cat from public.cats c where c.id = new.cat_id;
  insert into public.notifications (user_id, kind, title, body, cat_id)
  select r, 'followup_new', '📸 Novedades de ' || v_cat.name, 'Su familia subió una foto de cómo está. ¡Mirala!', v_cat.id
  from public.shelter_recipients(v_cat.shelter_id) as r;
  return new;
end;
$$;

create or replace function public.run_daily_reminders()
returns void language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  insert into public.notifications (user_id, kind, title, body, cat_id, dedupe_key)
  select
    rcpt,
    'health_reminder',
    '🩺 ' || c.name || ': ' ||
      case h.kind when 'vacuna' then 'vacuna' when 'desparasitacion' then 'desparasitación'
                  when 'castracion' then 'castración' when 'control' then 'control' else 'cuidado' end ||
      case when h.next_due - today = 1 then ' mañana' else ' en 2 semanas' end,
    coalesce(nullif(h.title, ''), 'Recordatorio') || ' · el ' || to_char(h.next_due, 'DD/MM'),
    c.id,
    'health:' || h.id || ':' || h.next_due || ':' || (h.next_due - today)
  from public.health_records h
  join public.cats c on c.id = h.cat_id
  cross join lateral (
    select c.adopter_id as rcpt where c.status = 'adoptado' and c.adopter_id is not null
    union all
    select r from public.shelter_recipients(c.shelter_id) as r
     where not (c.status = 'adoptado' and c.adopter_id is not null)
  ) as recipients
  where h.next_due - today in (1, 14)
    and not exists (select 1 from public.health_records h2
                    where h2.cat_id = h.cat_id and h2.kind = h.kind and h2.done_on > h.done_on)
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;

  insert into public.notifications (user_id, kind, title, body, cat_id, dedupe_key)
  select
    c.adopter_id,
    'followup_request',
    '📸 ¿Cómo está ' || c.name || '?',
    'Ya ' || case d.n when 7 then 'pasó una semana' when 30 then 'pasó un mes' else 'pasaron 3 meses' end ||
      ' desde que llegó a casa. Subí una foto para que el refugio vea cómo está.',
    c.id,
    'followup:' || c.id || ':' || d.n
  from public.cats c
  cross join (values (7), (30), (90)) as d(n)
  where c.status = 'adoptado' and c.adopter_id is not null
    and (c.adopted_at at time zone 'America/Argentina/Buenos_Aires')::date + d.n = today
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
end;
$$;

-- ───────────── Visitas por michi ─────────────
create table public.cat_views (
  cat_id  uuid not null references public.cats (id) on delete cascade,
  day     date not null default current_date,
  views   integer not null default 0,
  primary key (cat_id, day)
);
alter table public.cat_views enable row level security;
-- Sin políticas: solo se escribe/lee por las funciones de abajo.

-- Suma una visita (no cuenta las del propio refugio/equipo). Puede llamarla cualquiera, con o sin cuenta.
create function public.register_cat_view(p_cat uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_shelter uuid;
begin
  select c.shelter_id into v_shelter from public.cats c where c.id = p_cat;
  if v_shelter is null then return; end if;
  if (select auth.uid()) is not null and public.can_manage_shelter(v_shelter) then return; end if;
  insert into public.cat_views (cat_id, day, views)
  values (p_cat, (now() at time zone 'America/Argentina/Buenos_Aires')::date, 1)
  on conflict (cat_id, day) do update set views = public.cat_views.views + 1;
end;
$$;
revoke execute on function public.register_cat_view(uuid) from public;
grant execute on function public.register_cat_view(uuid) to anon, authenticated;

-- Visitas (7 días y total) y favoritos de cada michi del refugio. Solo para quien lo gestiona.
create function public.shelter_cat_stats(p_shelter uuid)
returns table (cat_id uuid, views_7d bigint, views_total bigint, favorites bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_shelter(p_shelter) then raise exception 'Sin permiso'; end if;
  return query
    select c.id,
      coalesce((select sum(v.views) from public.cat_views v
                where v.cat_id = c.id and v.day > (now() at time zone 'America/Argentina/Buenos_Aires')::date - 7), 0)::bigint,
      coalesce((select sum(v.views) from public.cat_views v where v.cat_id = c.id), 0)::bigint,
      (select count(*) from public.favorites f where f.cat_id = c.id)
    from public.cats c where c.shelter_id = p_shelter;
end;
$$;
revoke execute on function public.shelter_cat_stats(uuid) from public, anon;
grant execute on function public.shelter_cat_stats(uuid) to authenticated;
