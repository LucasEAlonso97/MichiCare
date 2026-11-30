-- Pruebas de seguridad: michis, solicitudes, contactos privados y notificaciones.
-- Cada prueba corre en una transacción que se deshace al final (no deja datos).
-- Las acciones se hacen "como" cada usuario (role authenticated + su id) y los resultados
-- se anotan en la tabla temporal `r`; después se comprueban con pgTAP.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- Usuarios de prueba
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
 ('10000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t-refu@test.local','{"role":"shelter","display_name":"Refu Test","phone":"111","instagram":"@refu"}'),
 ('10000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t-ana@test.local','{"role":"user","display_name":"Ana Test","phone":"222"}'),
 ('10000000-0000-0000-0000-0000000000c3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t-beto@test.local','{"role":"user","display_name":"Beto Test","phone":"333"}'),
 ('10000000-0000-0000-0000-0000000000e5','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t-nuevo@test.local','{"role":"shelter","display_name":"Refu Nuevo"}');
update public.profiles set verified = true where id = '10000000-0000-0000-0000-0000000000a1';

create temp table r (k text primary key, v text) on commit drop;
grant all on r to authenticated, anon;
create function pg_temp.como(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- ── El refugio verificado carga un michi
set local role authenticated;
select pg_temp.como('10000000-0000-0000-0000-0000000000a1');
insert into public.cats (id, shelter_id, name, age_months, sex)
values ('10000000-0000-0000-0000-00000000ca71', '10000000-0000-0000-0000-0000000000a1', 'Michi Test', 4, 'hembra');

-- ── Un refugio sin verificar carga otro
select pg_temp.como('10000000-0000-0000-0000-0000000000e5');
insert into public.cats (id, shelter_id, name, age_months, sex)
values ('10000000-0000-0000-0000-00000000ca72', '10000000-0000-0000-0000-0000000000e5', 'Oculto', 4, 'macho');
insert into r select 'nuevo_ve_su_michi', count(*)::text from public.cats where id = '10000000-0000-0000-0000-00000000ca72';

-- ── Ana (adoptante)
select pg_temp.como('10000000-0000-0000-0000-0000000000b2');
insert into r select 'ana_ve_verificado', count(*)::text from public.cats where id = '10000000-0000-0000-0000-00000000ca71';
insert into r select 'ana_ve_sin_verificar', count(*)::text from public.cats where id = '10000000-0000-0000-0000-00000000ca72';
do $$ begin
  insert into public.cats (shelter_id, name, age_months, sex) values ('10000000-0000-0000-0000-0000000000b2', 'X', 1, 'macho');
  insert into r values ('ana_carga_michi', 'si');
exception when others then insert into r values ('ana_carga_michi', 'no'); end $$;
update public.cats set name = 'hackeado' where id = '10000000-0000-0000-0000-00000000ca71';
do $$ begin
  update public.profiles set role = 'shelter' where id = auth.uid();
  insert into r values ('ana_cambia_rol', 'si');
exception when others then insert into r values ('ana_cambia_rol', 'no'); end $$;
insert into r select 'ana_ve_contacto_refu_antes', count(*)::text from public.profile_contacts where id = '10000000-0000-0000-0000-0000000000a1';
insert into public.adoption_requests (id, cat_id, user_id, type, message)
values ('10000000-0000-0000-0000-0000000000f1', '10000000-0000-0000-0000-00000000ca71', '10000000-0000-0000-0000-0000000000b2', 'adopcion', 'quiero adoptar');
update public.adoption_requests set status = 'aceptada' where id = '10000000-0000-0000-0000-0000000000f1';

-- ── Beto (otro adoptante) no ve nada ajeno
select pg_temp.como('10000000-0000-0000-0000-0000000000c3');
insert into r select 'beto_ve_solicitudes', count(*)::text from public.adoption_requests;
insert into r select 'beto_ve_contactos_ajenos', count(*)::text from public.profile_contacts where id <> auth.uid();

-- ── El refugio responde
select pg_temp.como('10000000-0000-0000-0000-0000000000a1');
insert into r select 'refu_ve_contacto_ana', string_agg(phone, ',') from public.profile_contacts where id = '10000000-0000-0000-0000-0000000000b2';
insert into r select 'refu_ve_contacto_beto', count(*)::text from public.profile_contacts where id = '10000000-0000-0000-0000-0000000000c3';
do $$ begin
  update public.adoption_requests set message = 'editado' where id = '10000000-0000-0000-0000-0000000000f1';
  insert into r values ('refu_edita_mensaje', 'si');
exception when others then insert into r values ('refu_edita_mensaje', 'no'); end $$;
update public.adoption_requests set status = 'aceptada' where id = '10000000-0000-0000-0000-0000000000f1';

-- ── Ana después de que la aceptan
select pg_temp.como('10000000-0000-0000-0000-0000000000b2');
insert into r select 'ana_ve_contacto_refu_despues', string_agg(phone || ' ' || instagram, ',') from public.profile_contacts where id = '10000000-0000-0000-0000-0000000000a1';

reset role;

select is((select v from r where k = 'nuevo_ve_su_michi'), '1', 'Un refugio sin verificar ve sus propios michis');
select is((select v from r where k = 'ana_ve_verificado'), '1', 'Los michis de refugios verificados son públicos');
select is((select v from r where k = 'ana_ve_sin_verificar'), '0', 'Los michis de refugios sin verificar NO se ven');
select is((select v from r where k = 'ana_carga_michi'), 'no', 'Un adoptante no puede cargar michis');
select is((select name from public.cats where id = '10000000-0000-0000-0000-00000000ca71'), 'Michi Test', 'Un adoptante no puede editar michis ajenos');
select is((select v from r where k = 'ana_cambia_rol'), 'no', 'Nadie puede cambiarse el rol');
select is((select v from r where k = 'ana_ve_contacto_refu_antes'), '0', 'El contacto del refugio es privado antes de aceptar');
select is((select status::text from public.adoption_requests where id = '10000000-0000-0000-0000-0000000000f1'), 'aceptada', 'Solo el refugio puede aceptar (la adoptante no pudo, el refugio sí)');
select is((select v from r where k = 'beto_ve_solicitudes'), '0', 'Nadie ve solicitudes ajenas');
select is((select v from r where k = 'beto_ve_contactos_ajenos'), '0', 'Nadie ve contactos ajenos');
select is((select v from r where k = 'refu_ve_contacto_ana'), '222', 'El refugio ve el contacto de quien le pidió un michi');
select is((select v from r where k = 'refu_ve_contacto_beto'), '0', 'El refugio no ve contactos de quien no le escribió');
select is((select v from r where k = 'refu_edita_mensaje'), 'no', 'El refugio solo puede cambiar el estado de una solicitud');
select is((select v from r where k = 'ana_ve_contacto_refu_despues'), '111 @refu', 'Al aceptar, la adoptante ve el contacto del refugio');
select is((select status::text from public.cats where id = '10000000-0000-0000-0000-00000000ca71'), 'en_proceso', 'Al aceptar, el michi pasa a En proceso');
select ok(
  exists (select 1 from public.notifications where user_id = '10000000-0000-0000-0000-0000000000a1' and kind = 'request_new')
  and exists (select 1 from public.notifications where user_id = '10000000-0000-0000-0000-0000000000b2' and kind = 'request_accepted'),
  'Se avisa al refugio de la solicitud nueva y a la adoptante cuando la aceptan'
);

select * from finish();
rollback;
