-- Cuidado y salud: libreta sanitaria, adopción registrada, seguimiento post-adopción
-- y recordatorios diarios (pg_cron).

-- ───────────── Adopción registrada en el gatito ─────────────
alter table public.cats
  add column adopter_id uuid references public.profiles (id) on delete set null,
  add column adopted_at timestamptz;
create index cats_adopter_idx on public.cats (adopter_id);

-- Al pasar a "adoptado", se registra quién lo adoptó (la última solicitud de adopción aceptada).
-- Si vuelve a otro estado, se limpia. El refugio no puede elegir el adoptante a mano.
create function public.set_cat_adopter()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.status = 'adoptado' and (old.status is distinct from 'adoptado') then
    new.adopted_at := now();
    new.adopter_id := (
      select r.user_id from public.adoption_requests r
      where r.cat_id = new.id and r.status = 'aceptada' and r.type = 'adopcion'
      order by r.created_at desc limit 1
    );
  elsif new.status <> 'adoptado' then
    new.adopted_at := null;
    new.adopter_id := null;
  else
    new.adopted_at := old.adopted_at;
    new.adopter_id := old.adopter_id;
  end if;
  return new;
end;
$$;
revoke execute on function public.set_cat_adopter() from public, anon, authenticated;

create trigger cats_set_adopter
  before update of status, adopter_id, adopted_at on public.cats
  for each row execute function public.set_cat_adopter();

-- ¿Quien llama cuida a este michi? (su refugio, o su adoptante si ya fue adoptado)
create function public.is_caretaker(p_cat uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.cats c
    where c.id = p_cat
      and (c.shelter_id = (select auth.uid())
           or (c.status = 'adoptado' and c.adopter_id = (select auth.uid())))
  );
$$;
revoke execute on function public.is_caretaker(uuid) from public, anon;
grant execute on function public.is_caretaker(uuid) to authenticated;

-- ───────────── Libreta sanitaria ─────────────
create type public.health_kind as enum ('vacuna', 'desparasitacion', 'castracion', 'control', 'otro');

create table public.health_records (
  id          uuid primary key default gen_random_uuid(),
  cat_id      uuid not null references public.cats (id) on delete cascade,
  kind        public.health_kind not null,
  title       text not null default '',
  done_on     date not null default current_date,
  next_due    date,
  notes       text not null default '',
  created_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  check (next_due is null or next_due >= done_on)
);
create index health_cat_idx on public.health_records (cat_id, done_on desc);
create index health_due_idx on public.health_records (next_due) where next_due is not null;
create index health_created_by_idx on public.health_records (created_by);

alter table public.health_records enable row level security;

create policy "libreta: la ve quien cuida" on public.health_records
  for select to authenticated using (public.is_caretaker(cat_id));
create policy "libreta: carga quien cuida" on public.health_records
  for insert to authenticated with check (public.is_caretaker(cat_id));
create policy "libreta: edita quien cuida" on public.health_records
  for update to authenticated using (public.is_caretaker(cat_id)) with check (public.is_caretaker(cat_id));
create policy "libreta: borra quien cuida" on public.health_records
  for delete to authenticated using (public.is_caretaker(cat_id));

-- Mantiene al día los datos de salud de la ficha (vacunado, desparasitado, castrado).
create function public.health_updates_cat()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  update public.cats set
    vaccinated = vaccinated or new.kind = 'vacuna',
    dewormed   = dewormed   or new.kind = 'desparasitacion',
    neutered   = neutered   or new.kind = 'castracion'
  where id = new.cat_id;
  return new;
end;
$$;
revoke execute on function public.health_updates_cat() from public, anon, authenticated;

create trigger health_record_updates_cat
  after insert on public.health_records
  for each row execute function public.health_updates_cat();

-- ───────────── Seguimiento post-adopción ─────────────
create table public.followups (
  id          uuid primary key default gen_random_uuid(),
  cat_id      uuid not null references public.cats (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  photo_url   text not null,
  message     text not null default '',
  created_at  timestamptz not null default now()
);
create index followups_cat_idx on public.followups (cat_id, created_at desc);
create index followups_user_idx on public.followups (user_id);

alter table public.followups enable row level security;

create policy "seguimiento: lo ven el adoptante y el refugio" on public.followups
  for select to authenticated using (public.is_caretaker(cat_id));
create policy "seguimiento: lo sube el adoptante" on public.followups
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.cats c
                where c.id = cat_id and c.status = 'adoptado' and c.adopter_id = (select auth.uid()))
  );
create policy "seguimiento: el adoptante borra los suyos" on public.followups
  for delete to authenticated using (user_id = (select auth.uid()));

-- ───────────── Notificaciones nuevas ─────────────
alter type public.notification_kind add value if not exists 'health_reminder';
alter type public.notification_kind add value if not exists 'followup_request';
alter type public.notification_kind add value if not exists 'followup_new';

-- Para no repetir el mismo recordatorio
alter table public.notifications add column dedupe_key text;
create unique index notifications_dedupe_idx on public.notifications (user_id, dedupe_key)
  where dedupe_key is not null;

-- Nueva foto de seguimiento → aviso al refugio
create function public.notify_followup_new()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare v_cat record;
begin
  select c.id, c.name, c.shelter_id into v_cat from public.cats c where c.id = new.cat_id;
  insert into public.notifications (user_id, kind, title, body, cat_id)
  values (v_cat.shelter_id, 'followup_new', '📸 Novedades de ' || v_cat.name,
          'Su familia subió una foto de cómo está. ¡Mirala!', v_cat.id);
  return new;
end;
$$;
revoke execute on function public.notify_followup_new() from public, anon, authenticated;

create trigger followup_created_notify
  after insert on public.followups
  for each row execute function public.notify_followup_new();

-- ───────────── Recordatorios diarios ─────────────
create function public.run_daily_reminders()
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  -- Salud: 14 días antes y 1 día antes del vencimiento
  insert into public.notifications (user_id, kind, title, body, cat_id, dedupe_key)
  select
    case when c.status = 'adoptado' and c.adopter_id is not null then c.adopter_id else c.shelter_id end,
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
  where h.next_due - today in (1, 14)
    -- solo el registro más reciente de cada tipo cuenta (si ya cargaron la nueva dosis, no avisar)
    and not exists (select 1 from public.health_records h2
                    where h2.cat_id = h.cat_id and h2.kind = h.kind and h2.done_on > h.done_on)
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;

  -- Seguimiento: a los 7, 30 y 90 días de la adopción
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
revoke execute on function public.run_daily_reminders() from public, anon, authenticated;

create extension if not exists pg_cron;
-- Todos los días 9:00 de Argentina (12:00 UTC)
select cron.schedule('michicare-daily-reminders', '0 12 * * *', 'select public.run_daily_reminders()');
