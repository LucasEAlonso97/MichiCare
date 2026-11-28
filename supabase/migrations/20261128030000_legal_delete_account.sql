-- Términos y privacidad: se guarda cuándo aceptó cada persona.
alter table public.profiles add column terms_accepted_at timestamptz;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, role, display_name, city, terms_accepted_at)
  values (
    new.id,
    coalesce((m ->> 'role')::public.user_role, 'user'),
    coalesce(m ->> 'display_name', ''),
    nullif(m ->> 'city', ''),
    case when (m ->> 'terms_accepted') = 'true' then now() end
  );
  insert into public.profile_contacts (id, phone, instagram)
  values (new.id, coalesce(m ->> 'phone', ''), coalesce(m ->> 'instagram', ''));
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Borrar mi cuenta: elimina el usuario y, en cascada, su perfil, contactos, solicitudes,
-- favoritos, notificaciones, seguimientos y (si es refugio) sus michis.
-- Las fotos del Storage las borra la app antes de llamar a esta función.
create function public.delete_my_account()
returns void
language plpgsql
security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'No hay sesión';
  end if;
  delete from auth.users where id = uid;
end;
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Cada uno puede borrar sus propias fotos (carpeta = su id), también las de seguimiento.
-- (La política de borrado en su carpeta ya existe: "fotos: refugio borra en su carpeta".)
-- Para listar su carpeta antes de borrar, necesita poder leer sus objetos:
create policy "fotos: cada uno lista su carpeta"
  on storage.objects for select to authenticated
  using (bucket_id = 'cat-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Si se borra la cuenta del adoptante, el michi queda adoptado pero sin adoptante (ON DELETE SET NULL).
-- La protección del trigger no debe volver a poner un adoptante que ya no existe.
create or replace function public.set_cat_adopter()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.status = 'adoptado' and (old.status is distinct from 'adoptado') then
    new.adopted_at := now();
    if new.adopter_id is null or not exists (
      select 1 from public.adoption_requests r
      where r.cat_id = new.id and r.user_id = new.adopter_id
        and r.status = 'aceptada' and r.type = 'adopcion'
    ) then
      new.adopter_id := (
        select r.user_id from public.adoption_requests r
        where r.cat_id = new.id and r.status = 'aceptada' and r.type = 'adopcion'
        order by r.created_at desc limit 1
      );
    end if;
  elsif new.status <> 'adoptado' then
    new.adopted_at := null;
    new.adopter_id := null;
  else
    new.adopted_at := old.adopted_at;
    if new.adopter_id is null and old.adopter_id is not null
       and not exists (select 1 from public.profiles p where p.id = old.adopter_id) then
      new.adopter_id := null; -- el adoptante borró su cuenta
    else
      new.adopter_id := old.adopter_id;
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.set_cat_adopter() from public, anon, authenticated;
