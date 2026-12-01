-- Limpieza semanal de fotos que ya no usa nadie (se cambiaron, se borró el michi, subidas a medias).
-- La base arma la lista; la función clean-photos las borra con la API de Storage.

-- Fotos del bucket que no están en ningún michi ni seguimiento, con más de 2 días (para no tocar subidas en curso).
create function public.orphan_photos()
returns table (name text, total bigint)
language sql stable security definer set search_path = '' as $$
  with used as (
    select split_part(p, '/object/public/cat-photos/', 2) as name from public.cats c, unnest(c.photos) p
    union
    select split_part(f.photo_url, '/object/public/cat-photos/', 2) from public.followups f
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

-- La llama pg_cron una vez por semana: le pide a la función que limpie.
create function public.run_photo_cleanup()
returns void language plpgsql security definer set search_path = '' as $$
declare cfg record;
begin
  select c.hook_url, c.hook_secret into cfg from private.push_config c where c.id = 1;
  if cfg.hook_url is null then return; end if;
  perform net.http_post(
    url := replace(cfg.hook_url, '/send-push', '/clean-photos'),
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', cfg.hook_secret),
    timeout_milliseconds := 30000
  );
end;
$$;
revoke execute on function public.run_photo_cleanup() from public, anon, authenticated;

-- Domingos 7:00 UTC (4 de la mañana en Argentina)
select cron.schedule('michicare-limpiar-fotos', '0 7 * * 0', 'select public.run_photo_cleanup()');
