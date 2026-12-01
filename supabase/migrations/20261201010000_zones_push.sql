-- Zonas por región en los avisos y notificaciones push.

-- ───────────── Avisos: una zona elegida puede ser una región entera ─────────────
-- Las zonas se guardan como "Palermo, CABA"; un aviso por "CABA" coincide con cualquier barrio de CABA.
create or replace function public.notify_cat_alerts()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  s record;
  city text;
  became_urgent boolean := tg_op = 'UPDATE' and new.urgency = 'alta' and old.urgency <> 'alta';
begin
  if new.status <> 'disponible' then return new; end if;
  if tg_op = 'UPDATE' and not became_urgent then return new; end if;

  select p.city, p.verified, p.display_name into s from public.profiles p where p.id = new.shelter_id;
  if not coalesce(s.verified, false) then return new; end if;
  city := lower(trim(coalesce(s.city, '')));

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
         or exists (select 1 from unnest(a.zones) z
                    where city = lower(trim(z)) or city like '%, ' || lower(trim(z))))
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

-- ───────────── Notificaciones push ─────────────
create extension if not exists pg_net with schema extensions;

-- Un registro por celu/navegador. Si en el mismo celu entra otra cuenta, el celu pasa a esa cuenta.
create table public.push_subscriptions (
  endpoint     text primary key check (endpoint like 'https://%' and length(endpoint) < 1000),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  p256dh       text not null check (length(p256dh) < 200),
  auth         text not null check (length(auth) < 100),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy "push: cada uno ve los suyos" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "push: cada uno borra los suyos" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));
-- Para guardar se usa save_push_subscription()

create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'No hay sesión'; end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, (select auth.uid()), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  -- Máximo 10 celus/navegadores por cuenta: se borran los más viejos
  delete from public.push_subscriptions ps
  where ps.user_id = (select auth.uid())
    and ps.endpoint not in (select x.endpoint from public.push_subscriptions x
                            where x.user_id = (select auth.uid()) order by x.created_at desc limit 10);
end;
$$;
revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- Configuración privada (dirección de la función que envía y su clave). No la ve nadie desde la app.
-- Se carga a mano en el proyecto real; en la base de pruebas queda vacía y no se envía nada.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.push_config (
  id          int primary key default 1 check (id = 1),
  hook_url    text not null,
  hook_secret text not null
);

-- Cada aviso nuevo se manda también como push a los celus de esa persona.
create function public.push_on_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
declare cfg record;
begin
  if not exists (select 1 from public.push_subscriptions s where s.user_id = new.user_id) then
    return new;
  end if;
  select c.hook_url, c.hook_secret into cfg from private.push_config c where c.id = 1;
  if cfg.hook_url is null then return new; end if;
  perform net.http_post(
    url := cfg.hook_url,
    body := jsonb_build_object('notification_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', cfg.hook_secret),
    timeout_milliseconds := 5000
  );
  return new;
exception when others then
  return new; -- si el envío falla, el aviso en la campanita igual queda
end;
$$;
revoke execute on function public.push_on_notification() from public, anon, authenticated;

create trigger notifications_push after insert on public.notifications
  for each row execute function public.push_on_notification();
