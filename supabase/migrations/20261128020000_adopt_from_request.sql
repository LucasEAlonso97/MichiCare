-- "Marcar como adoptado" desde una solicitud aceptada: el refugio puede indicar quién adoptó,
-- siempre que esa persona tenga una solicitud de adopción ACEPTADA para ese michi.
-- Si no indica a nadie (o no es válido), se usa la última solicitud de adopción aceptada.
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
    new.adopter_id := old.adopter_id;
  end if;
  return new;
end;
$$;
revoke execute on function public.set_cat_adopter() from public, anon, authenticated;
