-- Pruebas de seguridad: avisos por zona y hogares de tránsito.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
 ('40000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t4-refu@test.local','{"role":"shelter","display_name":"Refu Palermo","city":"Palermo, CABA"}'),
 ('40000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t4-nuevo@test.local','{"role":"shelter","display_name":"Refu Nuevo","city":"Palermo, CABA"}'),
 ('40000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t4-ana@test.local','{"role":"user","display_name":"Ana","city":"Palermo"}'),
 ('40000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t4-beto@test.local','{"role":"user","display_name":"Beto"}'),
 ('40000000-0000-0000-0000-0000000000b3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t4-cata@test.local','{"role":"user","display_name":"Cata"}'),
 ('40000000-0000-0000-0000-0000000000b4','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t4-dani@test.local','{"role":"user","display_name":"Dani"}');
update public.profiles set verified = true where id = '40000000-0000-0000-0000-0000000000a1';

create temp table r (k text primary key, v text) on commit drop;
grant all on r to authenticated, anon;
create function pg_temp.como(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- ── Cada uno arma su aviso
select pg_temp.como('40000000-0000-0000-0000-0000000000b2');
insert into public.cat_alerts (user_id, zones) values ('40000000-0000-0000-0000-0000000000b2', '{Quilmes}');
select pg_temp.como('40000000-0000-0000-0000-0000000000b3');
insert into public.cat_alerts (user_id, needs_dogs) values ('40000000-0000-0000-0000-0000000000b3', true);
select pg_temp.como('40000000-0000-0000-0000-0000000000b1');
insert into public.cat_alerts (user_id, zones, looking_for) values ('40000000-0000-0000-0000-0000000000b1', '{"  palermo, caba "}', 'adopcion');
insert into r select 'ana_ve_alertas', count(*)::text from public.cat_alerts;
do $$ begin
  insert into public.cat_alerts (user_id) values ('40000000-0000-0000-0000-0000000000b4');
  insert into r values ('ana_crea_ajena', 'si');
exception when others then insert into r values ('ana_crea_ajena', 'no'); end $$;
do $$ begin perform public.foster_homes_list(); insert into r values ('ana_lista_transitos', 'si');
exception when others then insert into r values ('ana_lista_transitos', 'no'); end $$;

-- ── Dani se ofrece como tránsito
select pg_temp.como('40000000-0000-0000-0000-0000000000b4');
insert into public.foster_homes (user_id, capacity, notes) values ('40000000-0000-0000-0000-0000000000b4', 2, 'Tengo un cuarto libre');

select pg_temp.como('40000000-0000-0000-0000-0000000000b1');
insert into r select 'ana_ve_transitos', count(*)::text from public.foster_homes;

-- ── El refugio verificado publica
select pg_temp.como('40000000-0000-0000-0000-0000000000a1');
insert into public.cats (id, shelter_id, name, age_months, sex, looking_for)
values ('40000000-0000-0000-0000-00000000ca71', '40000000-0000-0000-0000-0000000000a1', 'Pimienta', 8, 'hembra', 'adopcion'),
       ('40000000-0000-0000-0000-00000000ca72', '40000000-0000-0000-0000-0000000000a1', 'Tom', 30, 'macho', 'transito');
update public.cats set urgency = 'alta' where id = '40000000-0000-0000-0000-00000000ca71';
update public.cats set description = 'Muy mimosa' where id = '40000000-0000-0000-0000-00000000ca71';
insert into r select 'refu_lista', count(*)::text from public.foster_homes_list();
select public.invite_foster('40000000-0000-0000-0000-0000000000b4', '40000000-0000-0000-0000-00000000ca72');
do $$ begin perform public.invite_foster('40000000-0000-0000-0000-0000000000b4', '40000000-0000-0000-0000-00000000ca72');
  insert into r values ('pedido_repetido', 'si');
exception when others then insert into r values ('pedido_repetido', 'no'); end $$;
do $$ begin perform public.invite_foster('40000000-0000-0000-0000-0000000000b4', '40000000-0000-0000-0000-00000000ca71');
  insert into r values ('pedido_para_adopcion', 'si');
exception when others then insert into r values ('pedido_para_adopcion', 'no'); end $$;
insert into r select 'refu_ve_pedidos', count(*)::text from public.my_foster_invites();

-- ── Un refugio sin verificar publica en la misma zona y quiere ver tránsitos
select pg_temp.como('40000000-0000-0000-0000-0000000000a2');
insert into public.cats (shelter_id, name, age_months, sex) values ('40000000-0000-0000-0000-0000000000a2', 'Fantasma', 5, 'macho');
do $$ begin perform public.foster_homes_list(); insert into r values ('nuevo_lista_transitos', 'si');
exception when others then insert into r values ('nuevo_lista_transitos', 'no'); end $$;
insert into r select 'nuevo_ve_pedidos', count(*)::text from public.my_foster_invites();

-- ── Avisos recibidos
select pg_temp.como('40000000-0000-0000-0000-0000000000b1');
insert into r select 'ana_avisos', string_agg(title, ' | ' order by title like '¡%') from public.notifications where kind = 'cat_alert';
do $$ begin perform public.invite_foster('40000000-0000-0000-0000-0000000000b4', '40000000-0000-0000-0000-00000000ca72');
  insert into r values ('ana_pide_transito', 'si');
exception when others then insert into r values ('ana_pide_transito', 'no'); end $$;
select pg_temp.como('40000000-0000-0000-0000-0000000000b2');
insert into r select 'beto_avisos', count(*)::text from public.notifications;
select pg_temp.como('40000000-0000-0000-0000-0000000000b3');
insert into r select 'cata_avisos', count(*)::text from public.notifications;
select pg_temp.como('40000000-0000-0000-0000-0000000000b4');
insert into r select 'dani_pedidos', count(*)::text from public.notifications where kind = 'foster_invite';
-- Dani deja de estar disponible: ya no le pueden pedir
update public.foster_homes set active = false where user_id = '40000000-0000-0000-0000-0000000000b4';
select pg_temp.como('40000000-0000-0000-0000-0000000000a1');
insert into public.cats (id, shelter_id, name, age_months, sex, looking_for)
values ('40000000-0000-0000-0000-00000000ca73', '40000000-0000-0000-0000-0000000000a1', 'Mora', 3, 'hembra', 'ambos');
do $$ begin perform public.invite_foster('40000000-0000-0000-0000-0000000000b4', '40000000-0000-0000-0000-00000000ca73');
  insert into r values ('pedido_a_inactivo', 'si');
exception when others then insert into r values ('pedido_a_inactivo', 'no'); end $$;
insert into r select 'refu_lista_despues', count(*)::text from public.foster_homes_list();

reset role;

select is((select v from r where k = 'ana_ve_alertas'), '1', 'Cada persona ve solo su aviso');
select is((select v from r where k = 'ana_crea_ajena'), 'no', 'Nadie arma un aviso a nombre de otra persona');
select is((select v from r where k = 'ana_lista_transitos'), 'no', 'Un adoptante no ve la lista de tránsitos');
select is((select v from r where k = 'ana_ve_transitos'), '0', 'Nadie ve el ofrecimiento de tránsito de otra persona');
select is((select v from r where k = 'ana_avisos'), 'Nuevo michi: Pimienta | ¡Pimienta necesita casa urgente!',
  'Ana recibe el michi nuevo de su zona y cuando pasa a urgente (no Tom, que busca tránsito, ni el refugio sin verificar)');
select is((select v from r where k = 'beto_avisos'), '0', 'Beto no recibe avisos de otra zona');
select is((select v from r where k = 'cata_avisos'), '0', 'Cata no recibe michis que no conviven con perros');
select is((select v from r where k = 'refu_lista'), '1', 'El refugio verificado ve los tránsitos disponibles');
select is((select v from r where k = 'nuevo_lista_transitos'), 'no', 'Un refugio sin verificar no ve los tránsitos');
select is((select v from r where k = 'dani_pedidos'), '1', 'A Dani le llega el pedido de tránsito');
select is((select v from r where k = 'pedido_repetido'), 'no', 'No se puede pedir dos veces lo mismo');
select is((select v from r where k = 'pedido_para_adopcion'), 'no', 'No se pide tránsito para un michi que busca adopción');
select is((select v from r where k = 'ana_pide_transito'), 'no', 'Un adoptante no puede mandar pedidos de tránsito');
select is((select v from r where k = 'refu_ve_pedidos') || '/' || (select v from r where k = 'nuevo_ve_pedidos'), '1/0',
  'Cada refugio ve solo sus pedidos');
select is((select v from r where k = 'pedido_a_inactivo'), 'no', 'No se le pide a quien ya no está disponible');
select is((select v from r where k = 'refu_lista_despues'), '0', 'Quien se da de baja sale de la lista');

select * from finish();
rollback;
