-- Pruebas de seguridad: avisos por región y notificaciones push.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
 ('50000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t5-refu@test.local','{"role":"shelter","display_name":"Refu Palermo","city":"Palermo, CABA"}'),
 ('50000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t5-ana@test.local','{"role":"user","display_name":"Ana"}'),
 ('50000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t5-beto@test.local','{"role":"user","display_name":"Beto"}'),
 ('50000000-0000-0000-0000-0000000000b3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t5-cata@test.local','{"role":"user","display_name":"Cata"}');
update public.profiles set verified = true where id = '50000000-0000-0000-0000-0000000000a1';

create temp table r (k text primary key, v text) on commit drop;
grant all on r to authenticated, anon;
create function pg_temp.como(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- ── Avisos por región
select pg_temp.como('50000000-0000-0000-0000-0000000000b1');
insert into public.cat_alerts (user_id, zones) values ('50000000-0000-0000-0000-0000000000b1', '{CABA}');
select pg_temp.como('50000000-0000-0000-0000-0000000000b2');
insert into public.cat_alerts (user_id, zones) values ('50000000-0000-0000-0000-0000000000b2', '{"GBA Sur"}');
select pg_temp.como('50000000-0000-0000-0000-0000000000b3');
insert into public.cat_alerts (user_id, zones) values ('50000000-0000-0000-0000-0000000000b3', '{"Palermo, CABA"}');

-- ── Push: Ana activa avisos en su celu
select pg_temp.como('50000000-0000-0000-0000-0000000000b1');
select public.save_push_subscription('https://push.example.com/celu-ana', 'clave', 'auth');
insert into r select 'ana_ve_suyos', count(*)::text from public.push_subscriptions;
do $$ begin perform public.push_settings(); insert into r values ('ana_lee_claves', 'si');
exception when others then insert into r values ('ana_lee_claves', 'no'); end $$;
do $$ begin perform count(*) from private.push_config; insert into r values ('ana_lee_config', 'si');
exception when others then insert into r values ('ana_lee_config', 'no'); end $$;
do $$ begin perform public.push_public_key(); insert into r values ('ana_clave_publica', 'si');
exception when others then insert into r values ('ana_clave_publica', 'no'); end $$;

select pg_temp.como('50000000-0000-0000-0000-0000000000b2');
insert into r select 'beto_ve_ajenos', count(*)::text from public.push_subscriptions;
do $$ begin
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values ('https://push.example.com/trucho', '50000000-0000-0000-0000-0000000000b1', 'x', 'y');
  insert into r values ('beto_inserta', 'si');
exception when others then insert into r values ('beto_inserta', 'no'); end $$;
delete from public.push_subscriptions where endpoint = 'https://push.example.com/celu-ana';

-- ── El refugio publica en Palermo (dispara avisos y, si hay config, push; acá todo se deshace)
select pg_temp.como('50000000-0000-0000-0000-0000000000a1');
insert into public.cats (shelter_id, name, age_months, sex) values ('50000000-0000-0000-0000-0000000000a1', 'Pimienta', 8, 'hembra');

select pg_temp.como('50000000-0000-0000-0000-0000000000b1');
insert into r select 'ana_avisos', count(*)::text from public.notifications where kind = 'cat_alert';
insert into r select 'ana_sigue', count(*)::text from public.push_subscriptions;
select pg_temp.como('50000000-0000-0000-0000-0000000000b2');
insert into r select 'beto_avisos', count(*)::text from public.notifications where kind = 'cat_alert';
select pg_temp.como('50000000-0000-0000-0000-0000000000b3');
insert into r select 'cata_avisos', count(*)::text from public.notifications where kind = 'cat_alert';

-- ── El mismo celu pasa a otra cuenta
select pg_temp.como('50000000-0000-0000-0000-0000000000b2');
select public.save_push_subscription('https://push.example.com/celu-ana', 'clave2', 'auth2');
select pg_temp.como('50000000-0000-0000-0000-0000000000b1');
insert into r select 'ana_despues', count(*)::text from public.push_subscriptions;

reset role;
set local role anon;
do $$ begin perform public.save_push_subscription('https://push.example.com/anon', 'x', 'y'); insert into r values ('anon_guarda', 'si');
exception when others then insert into r values ('anon_guarda', 'no'); end $$;
reset role;

select is((select v from r where k = 'ana_avisos'), '1', 'Un aviso por "CABA" recibe michis de cualquier barrio de CABA');
select is((select v from r where k = 'beto_avisos'), '0', 'Un aviso por "GBA Sur" no recibe michis de CABA');
select is((select v from r where k = 'cata_avisos'), '1', 'Un aviso por barrio recibe michis de ese barrio');
select is((select v from r where k = 'ana_ve_suyos'), '1', 'Cada persona ve los celus donde activó avisos');
select is((select v from r where k = 'beto_ve_ajenos'), '0', 'Nadie ve los celus de otra persona');
select is((select v from r where k = 'beto_inserta'), 'no', 'Nadie registra un celu a nombre de otra persona');
select is((select v from r where k = 'ana_sigue'), '1', 'Nadie borra el celu de otra persona');
select is((select v from r where k = 'ana_lee_claves'), 'no', 'Las claves de las push no se pueden leer desde la app');
select is((select v from r where k = 'ana_lee_config'), 'no', 'La configuración privada no se puede leer desde la app');
select is((select v from r where k = 'ana_clave_publica'), 'si', 'La clave pública sí está disponible para la app');
select is((select v from r where k = 'ana_despues'), '0', 'Si otra cuenta entra en el mismo celu, los avisos pasan a esa cuenta');
select is((select v from r where k = 'anon_guarda'), 'no', 'Sin cuenta no se registran celus');

select * from finish();
rollback;
