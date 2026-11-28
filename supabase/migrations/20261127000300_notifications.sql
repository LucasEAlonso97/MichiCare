-- Notificaciones dentro de la app (las crea la base con triggers).

create type public.notification_kind as enum ('request_new', 'request_accepted', 'request_rejected');

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        public.notification_kind not null,
  title       text not null,
  body        text not null default '',
  request_id  uuid references public.adoption_requests (id) on delete cascade,
  cat_id      uuid references public.cats (id) on delete cascade,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

create policy "cada uno ve sus notificaciones"
  on public.notifications for select to authenticated using (user_id = (select auth.uid()));

-- Solo se puede marcar como leída.
create policy "cada uno marca las suyas"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke update on public.notifications from authenticated, anon;
grant update (read_at) on public.notifications to authenticated;

-- Nueva solicitud → aviso al refugio
create function public.notify_request_new()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_cat record;
  v_name text;
begin
  select c.id, c.name, c.shelter_id into v_cat from public.cats c where c.id = new.cat_id;
  select coalesce(nullif(p.display_name, ''), 'Alguien') into v_name from public.profiles p where p.id = new.user_id;
  insert into public.notifications (user_id, kind, title, body, request_id, cat_id)
  values (
    v_cat.shelter_id, 'request_new',
    'Nueva solicitud para ' || v_cat.name,
    v_name || ' quiere ' || case new.type when 'adopcion' then 'adoptar' else 'darle tránsito a' end || ' a ' || v_cat.name || '.',
    new.id, v_cat.id
  );
  return new;
end;
$$;
revoke execute on function public.notify_request_new() from public, anon, authenticated;

create trigger request_created_notify
  after insert on public.adoption_requests
  for each row execute function public.notify_request_new();

-- Solicitud respondida → aviso al adoptante
create function public.notify_request_answered()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_cat record;
  v_shelter text;
begin
  if new.status = old.status or new.status = 'pendiente' then
    return new;
  end if;
  select c.id, c.name, c.shelter_id into v_cat from public.cats c where c.id = new.cat_id;
  select coalesce(nullif(p.display_name, ''), 'El refugio') into v_shelter from public.profiles p where p.id = v_cat.shelter_id;
  insert into public.notifications (user_id, kind, title, body, request_id, cat_id)
  values (
    new.user_id,
    case new.status when 'aceptada' then 'request_accepted'::public.notification_kind
                    else 'request_rejected'::public.notification_kind end,
    case new.status when 'aceptada' then '¡Aceptaron tu solicitud para ' || v_cat.name || '! 🎉'
                    else 'Tu solicitud para ' || v_cat.name || ' no fue aceptada' end,
    case new.status when 'aceptada' then v_shelter || ' aceptó tu solicitud. Ya podés ver su contacto para coordinar.'
                    else v_shelter || ' eligió otra opción esta vez. ¡Hay muchos michis esperando!' end,
    new.id, v_cat.id
  );
  return new;
end;
$$;
revoke execute on function public.notify_request_answered() from public, anon, authenticated;

create trigger request_answered_notify
  after update of status on public.adoption_requests
  for each row execute function public.notify_request_answered();

-- Perfil: el refugio puede editar también su Instagram (ya estaba en profile_contacts) y
-- todos pueden editar teléfono. No hace falta nada nuevo: las políticas ya lo permiten.
