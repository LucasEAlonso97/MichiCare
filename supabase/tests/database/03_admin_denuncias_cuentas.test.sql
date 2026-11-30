-- Pruebas de seguridad: verificación, denuncias, administración, borrar cuenta y recordatorios.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
 ('30000000-0000-0000-0000-0000000000ad','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t3-admin@test.local','{"role":"user","display_name":"Admin Test"}'),
 ('30000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t3-refu@test.local','{"role":"shelter","display_name":"Refu Nuevo","city":"Rosario","terms_accepted":"true"}'),
 ('30000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t3-ana@test.local','{"role":"user","display_name":"Ana","terms_accepted":"true"}');
update public.profiles set is_admin = true where id = '30000000-0000-0000-0000-0000000000ad';
-- (el refugio se creó antes de que hubiera admin de prueba; simulamos el aviso del alta)
insert into public.notifications (user_id, kind, title) values ('30000000-0000-0000-0000-0000000000ad', 'admin_new_shelter', 'x');

create temp table r (k text primary key, v text) on commit drop;
grant all on r to authenticated, anon;
create function pg_temp.como(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- ── El refugio nuevo intenta autoverificarse
select pg_temp.como('30000000-0000-0000-0000-0000000000a1');
insert into public.cats (id, shelter_id, name, age_months, sex)
values ('30000000-0000-0000-0000-00000000ca71', '30000000-0000-0000-0000-0000000000a1', 'Nube', 5, 'hembra');
do $$ begin perform public.admin_set_verified(auth.uid(), true); insert into r values ('autoverifica_fn', 'si');
exception when others then insert into r values ('autoverifica_fn', 'no'); end $$;
do $$ begin update public.profiles set verified = true where id = auth.uid(); insert into r values ('autoverifica_update', 'si');
exception when others then insert into r values ('autoverifica_update', 'no'); end $$;

-- ── Ana denuncia y prueba cosas de admin
select pg_temp.como('30000000-0000-0000-0000-0000000000b2');
insert into public.reports (shelter_id, reason, details) values ('30000000-0000-0000-0000-0000000000a1', 'venta', 'cobran');
update public.reports set status = 'resuelta';
insert into r select 'denuncia_estado', status::text from public.reports where details = 'cobran';
do $$ begin perform public.admin_shelters(); insert into r values ('ana_admin', 'si');
exception when others then insert into r values ('ana_admin', 'no'); end $$;
do $$ begin perform is_admin from public.profiles limit 1; insert into r values ('ve_is_admin', 'si');
exception when others then insert into r values ('ve_is_admin', 'no'); end $$;
insert into r select 'ana_ve_michi_sin_verificar', count(*)::text from public.cats where id = '30000000-0000-0000-0000-00000000ca71';

-- ── El admin revisa y aprueba
select pg_temp.como('30000000-0000-0000-0000-0000000000ad');
insert into r select 'admin_ve_pendiente', count(*)::text from public.admin_shelters() where id = '30000000-0000-0000-0000-0000000000a1' and not verified;
select public.admin_set_verified('30000000-0000-0000-0000-0000000000a1', true);

-- ── Ana ahora ve el michi
select pg_temp.como('30000000-0000-0000-0000-0000000000b2');
insert into r select 'ana_ve_michi_verificado', count(*)::text from public.cats where id = '30000000-0000-0000-0000-00000000ca71';

-- ── Borrar cuentas
select pg_temp.como('30000000-0000-0000-0000-0000000000a1');
select public.delete_my_account();

reset role;

select is((select v from r where k = 'autoverifica_fn'), 'no', 'Un refugio no puede aprobarse con la función de admin');
select is((select v from r where k = 'autoverifica_update'), 'no', 'Un refugio no puede marcarse verificado a mano');
select is((select v from r where k = 'ana_ve_michi_sin_verificar'), '0', 'Los michis de un refugio sin aprobar no se ven');
select is((select v from r where k = 'denuncia_estado'), 'abierta', 'Un usuario común no puede resolver denuncias');
select is((select v from r where k = 'ana_admin'), 'no', 'Un usuario común no accede a las funciones de admin');
select is((select v from r where k = 've_is_admin'), 'no', 'Quién es admin no se ve por la API');
select is((select v from r where k = 'admin_ve_pendiente'), '1', 'El admin ve los refugios pendientes');
select is((select v from r where k = 'ana_ve_michi_verificado'), '1', 'Al aprobarlo, sus michis se ven');
select ok(
  exists (select 1 from public.notifications where user_id = '30000000-0000-0000-0000-0000000000ad' and kind = 'admin_new_report'),
  'El admin recibe aviso de cada denuncia'
);
select is((select count(*)::int from public.profiles where id = '30000000-0000-0000-0000-0000000000a1'), 0, 'Borrar la cuenta elimina el perfil');
select is((select count(*)::int from public.cats where id = '30000000-0000-0000-0000-00000000ca71'), 0, 'Borrar la cuenta de un refugio elimina sus michis');
select isnt((select terms_accepted_at from public.profiles where id = '30000000-0000-0000-0000-0000000000b2'), null::timestamptz, 'Se guarda la aceptación de términos') ;

-- ── Recordatorios: no se duplican aunque la tarea corra dos veces
insert into public.cats (id, shelter_id, name, age_months, sex)
values ('30000000-0000-0000-0000-00000000ca72', '30000000-0000-0000-0000-0000000000ad', 'Tom', 12, 'macho');
insert into public.health_records (cat_id, kind, title, done_on, next_due, created_by)
values ('30000000-0000-0000-0000-00000000ca72', 'vacuna', 'Triple', current_date - 300,
        (now() at time zone 'America/Argentina/Buenos_Aires')::date + 14, '30000000-0000-0000-0000-0000000000ad');
select public.run_daily_reminders();
select public.run_daily_reminders();
select is((select count(*)::int from public.notifications where cat_id = '30000000-0000-0000-0000-00000000ca72' and kind = 'health_reminder'), 1,
          'El recordatorio de vacuna llega una sola vez');

select * from finish();
rollback;
