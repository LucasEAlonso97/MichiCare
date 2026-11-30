-- Claves de las push guardadas en la parte privada de la base (no en secretos de la función).
-- La función send-push las genera la primera vez que corre; ninguna clave privada pasa por fuera de Supabase.
alter table private.push_config
  add column vapid_public  text,
  add column vapid_private text;

-- Solo para la función (rol de servicio)
create function public.push_settings()
returns table (hook_secret text, vapid_public text, vapid_private text)
language sql stable security definer set search_path = '' as $$
  select c.hook_secret, c.vapid_public, c.vapid_private from private.push_config c where c.id = 1;
$$;
revoke execute on function public.push_settings() from public, anon, authenticated;
grant execute on function public.push_settings() to service_role;

-- La función guarda sus claves una sola vez (si ya hay, no las pisa)
create function public.push_init_vapid(p_public text, p_private text)
returns void language sql security definer set search_path = '' as $$
  update private.push_config set vapid_public = p_public, vapid_private = p_private
  where id = 1 and vapid_public is null;
$$;
revoke execute on function public.push_init_vapid(text, text) from public, anon, authenticated;
grant execute on function public.push_init_vapid(text, text) to service_role;

-- La clave pública sí la necesita la app para suscribir el celu
create function public.push_public_key()
returns text language sql stable security definer set search_path = '' as $$
  select c.vapid_public from private.push_config c where c.id = 1;
$$;
revoke execute on function public.push_public_key() from public;
grant execute on function public.push_public_key() to anon, authenticated;
