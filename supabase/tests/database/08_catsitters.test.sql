-- Pruebas de seguridad: catsitters (perfil, verificación, consultas, contacto, reseñas).
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
 ('80000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8-sol@test.local','{"role":"catsitter","display_name":"Sol","city":"Palermo, CABA","phone":"1155550000"}'),
 ('80000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8-ana@test.local','{"role":"user","display_name":"Ana","phone":"1144440000"}'),
 ('80000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8-beto@test.local','{"role":"user","display_name":"Beto"}'),
 ('80000000-0000-0000-0000-0000000000ad','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8-admin@test.local','{"role":"user","display_name":"Admin"}'),
 ('80000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t8-refu@test.local','{"role":"shelter","display_name":"Refu"}');
update public.profiles set is_admin = true where id = '80000000-0000-0000-0000-0000000000ad';
-- Foto del catsitter en el bucket (para la limpieza)
insert into storage.objects (bucket_id, name, created_at) values ('cat-photos', 'test8/sol.jpg', now() - interval '10 days');

create temp table r (k text primary key, v text) on commit drop;
grant all on r to authenticated, anon;
create function pg_temp.como(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;

-- ── Sol arma su perfil; Ana (no es catsitter) no puede
select pg_temp.como('80000000-0000-0000-0000-0000000000a1');
insert into public.catsitter_profiles (user_id, bio, zones, services, price_visit, photo_url)
values ('80000000-0000-0000-0000-0000000000a1', 'Cuido michis hace 5 años', '{CABA}', '{visitas,medicacion}', 8000,
        'https://x.supabase.co/storage/v1/object/public/cat-photos/test8/sol.jpg');
select pg_temp.como('80000000-0000-0000-0000-0000000000b1');
do $$ begin
  insert into public.catsitter_profiles (user_id, zones, services) values ('80000000-0000-0000-0000-0000000000b1', '{CABA}', '{visitas}');
  insert into r values ('ana_perfil', 'si');
exception when others then insert into r values ('ana_perfil', 'no'); end $$;
insert into r select 'busqueda_sin_verificar', count(*)::text from public.search_catsitters() where user_id = '80000000-0000-0000-0000-0000000000a1';
do $$ begin
  insert into public.sitter_requests (sitter_id, client_id, service, start_date, end_date)
  values ('80000000-0000-0000-0000-0000000000a1', '80000000-0000-0000-0000-0000000000b1', 'visitas', current_date, current_date + 3);
  insert into r values ('consulta_sin_verificar', 'si');
exception when others then insert into r values ('consulta_sin_verificar', 'no'); end $$;
do $$ begin perform public.admin_catsitters(); insert into r values ('ana_admin', 'si');
exception when others then insert into r values ('ana_admin', 'no'); end $$;

-- ── El admin verifica a Sol
select pg_temp.como('80000000-0000-0000-0000-0000000000ad');
select public.admin_set_verified('80000000-0000-0000-0000-0000000000a1', true);
-- (y verificar refugios sigue andando)
select public.admin_set_verified('80000000-0000-0000-0000-0000000000c1', true);
reset role;
set local role anon;
insert into r select 'busqueda_anon', count(*)::text from public.search_catsitters() where user_id = '80000000-0000-0000-0000-0000000000a1';
reset role;
set local role authenticated;

-- ── Ana consulta; no puede pedir un servicio que Sol no ofrece
select pg_temp.como('80000000-0000-0000-0000-0000000000b1');
insert into public.sitter_requests (id, sitter_id, client_id, service, start_date, end_date, cats_count, message)
values ('80000000-0000-0000-0000-0000000000f1', '80000000-0000-0000-0000-0000000000a1', '80000000-0000-0000-0000-0000000000b1',
        'visitas', current_date, current_date + 3, 2, 'Me voy de viaje');
do $$ begin
  insert into public.sitter_requests (sitter_id, client_id, service, start_date, end_date)
  values ('80000000-0000-0000-0000-0000000000a1', '80000000-0000-0000-0000-0000000000b1', 'alojamiento', current_date, current_date + 3);
  insert into r values ('servicio_no_ofrecido', 'si');
exception when others then insert into r values ('servicio_no_ofrecido', 'no'); end $$;
insert into r select 'contacto_antes', count(*)::text from public.profile_contacts where id = '80000000-0000-0000-0000-0000000000a1';
do $$ begin
  update public.sitter_requests set status = 'aceptada' where id = '80000000-0000-0000-0000-0000000000f1';
  insert into r values ('ana_acepta', 'si');
exception when others then insert into r values ('ana_acepta', 'no'); end $$;
do $$ begin
  update public.sitter_requests set start_date = current_date + 1 where id = '80000000-0000-0000-0000-0000000000f1';
  insert into r values ('ana_cambia_fecha', 'si');
exception when others then insert into r values ('ana_cambia_fecha', 'no'); end $$;

-- ── Beto no ve la consulta de Ana
select pg_temp.como('80000000-0000-0000-0000-0000000000b2');
insert into r select 'beto_ve', count(*)::text from public.sitter_requests;

-- ── Sol ve la consulta (y el aviso) y la acepta
select pg_temp.como('80000000-0000-0000-0000-0000000000a1');
insert into r select 'sol_aviso', count(*)::text from public.notifications where kind = 'sitter_request';
insert into r select 'sol_contacto_antes', count(*)::text from public.profile_contacts where id = '80000000-0000-0000-0000-0000000000b1';
update public.sitter_requests set status = 'aceptada' where id = '80000000-0000-0000-0000-0000000000f1';
insert into r select 'sol_contacto_despues', phone from public.profile_contacts where id = '80000000-0000-0000-0000-0000000000b1';

-- ── Ana ve el WhatsApp de Sol y le deja una reseña
select pg_temp.como('80000000-0000-0000-0000-0000000000b1');
insert into r select 'ana_contacto_despues', phone from public.profile_contacts where id = '80000000-0000-0000-0000-0000000000a1';
insert into r select 'ana_aviso', count(*)::text from public.notifications where kind = 'sitter_response';
insert into public.sitter_reviews (request_id, sitter_id, client_id, rating, comment)
values ('80000000-0000-0000-0000-0000000000f1', '80000000-0000-0000-0000-0000000000a1', '80000000-0000-0000-0000-0000000000b1', 5, 'Un amor');
do $$ begin
  insert into public.sitter_reviews (request_id, sitter_id, client_id, rating)
  values ('80000000-0000-0000-0000-0000000000f1', '80000000-0000-0000-0000-0000000000a1', '80000000-0000-0000-0000-0000000000b1', 1);
  insert into r values ('ana_dos_resenas', 'si');
exception when others then insert into r values ('ana_dos_resenas', 'no'); end $$;
do $$ begin
  update public.sitter_reviews set rating = 1;
  insert into r values ('ana_edita_resena', 'si');
exception when others then insert into r values ('ana_edita_resena', 'no'); end $$;

-- ── Beto no puede reseñar sin haber contratado, ni ver el WhatsApp de Sol
select pg_temp.como('80000000-0000-0000-0000-0000000000b2');
do $$ begin
  insert into public.sitter_reviews (request_id, sitter_id, client_id, rating)
  values ('80000000-0000-0000-0000-0000000000f1', '80000000-0000-0000-0000-0000000000a1', '80000000-0000-0000-0000-0000000000b2', 1);
  insert into r values ('beto_resena', 'si');
exception when others then insert into r values ('beto_resena', 'no'); end $$;
insert into r select 'beto_contacto', count(*)::text from public.profile_contacts where id = '80000000-0000-0000-0000-0000000000a1';
insert into r select 'rating', rating || '/' || reviews from public.search_catsitters('80000000-0000-0000-0000-0000000000a1');

-- ── Sol pausa: deja de aparecer
select pg_temp.como('80000000-0000-0000-0000-0000000000a1');
update public.catsitter_profiles set active = false where user_id = '80000000-0000-0000-0000-0000000000a1';
insert into r select 'pausado', count(*)::text from public.search_catsitters() where user_id = '80000000-0000-0000-0000-0000000000a1';
reset role;
insert into r select 'refu_verificado', p.verified || '/' || (select count(*) from public.notifications n
  where n.user_id = p.id and n.kind = 'shelter_verified') from public.profiles p where p.id = '80000000-0000-0000-0000-0000000000c1';
insert into r select 'foto_en_uso', count(*)::text from public.orphan_photos() where name = 'test8/sol.jpg';

select is((select v from r where k = 'ana_perfil'), 'no', 'Solo una cuenta de catsitter tiene perfil de catsitter');
select is((select v from r where k = 'busqueda_sin_verificar'), '0', 'Sin verificar no aparece en la búsqueda');
select is((select v from r where k = 'consulta_sin_verificar'), 'no', 'No se puede consultar a un catsitter sin verificar');
select is((select v from r where k = 'ana_admin'), 'no', 'Solo el admin ve la lista de catsitters');
select is((select v from r where k = 'busqueda_anon'), '1', 'Verificado aparece en la búsqueda, también sin cuenta');
select is((select v from r where k = 'servicio_no_ofrecido'), 'no', 'No se consulta por un servicio que no ofrece');
select is((select v from r where k = 'contacto_antes'), '0', 'El cliente no ve el WhatsApp antes de que acepte');
select is((select v from r where k = 'ana_acepta'), 'no', 'El cliente no puede aceptar su propia consulta');
select is((select v from r where k = 'ana_cambia_fecha'), 'no', 'Las fechas no se cambian después de mandar la consulta');
select is((select v from r where k = 'beto_ve'), '0', 'Nadie ve consultas ajenas');
select is((select v from r where k = 'sol_aviso'), '1', 'Al catsitter le llega el aviso de la consulta');
select is((select v from r where k = 'sol_contacto_antes'), '0', 'El catsitter no ve el WhatsApp del cliente antes de aceptar');
select is((select v from r where k = 'sol_contacto_despues'), '1144440000', 'Al aceptar, el catsitter ve el WhatsApp del cliente');
select is((select v from r where k = 'ana_contacto_despues'), '1155550000', 'Al aceptar, el cliente ve el WhatsApp del catsitter');
select is((select v from r where k = 'ana_aviso'), '1', 'Al cliente le llega el aviso de la respuesta');
select is((select v from r where k = 'ana_dos_resenas') || '/' || (select v from r where k = 'ana_edita_resena'), 'no/no',
  'Una sola reseña por consulta, y no se edita');
select is((select v from r where k = 'beto_resena') || '/' || (select v from r where k = 'beto_contacto'), 'no/0',
  'Sin haber contratado no se reseña ni se ve el WhatsApp');
select is((select v from r where k = 'rating'), '5.0/1', 'La búsqueda muestra el promedio y la cantidad de reseñas');
select is((select v from r where k = 'pausado'), '0', 'En pausa no aparece en la búsqueda');
select is((select v from r where k = 'refu_verificado'), 'true/1', 'El admin sigue pudiendo verificar refugios');
select is((select v from r where k = 'foto_en_uso'), '0', 'La limpieza no borra la foto del catsitter');

select * from finish();
rollback;
