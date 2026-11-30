-- Pruebas de seguridad: equipo de voluntarixs, libreta sanitaria, seguimiento y visitas.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
 ('20000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t2-refu@test.local','{"role":"shelter","display_name":"Refu Equipo"}'),
 ('20000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t2-vale@test.local','{"role":"user","display_name":"Vale"}'),
 ('20000000-0000-0000-0000-0000000000c3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t2-ana@test.local','{"role":"user","display_name":"Ana","phone":"222"}'),
 ('20000000-0000-0000-0000-0000000000d4','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t2-otro@test.local','{"role":"user","display_name":"Otro"}');
update public.profiles set verified = true where id = '20000000-0000-0000-0000-0000000000a1';

create temp table r (k text primary key, v text) on commit drop;
grant all on r to authenticated, anon;
create function pg_temp.como(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- ── Invitaciones
select pg_temp.como('20000000-0000-0000-0000-0000000000a1');
insert into r select 'codigo', public.create_shelter_invite();
select pg_temp.como('20000000-0000-0000-0000-0000000000d4');
do $$ begin perform public.create_shelter_invite(); insert into r values ('usuario_invita', 'si');
exception when others then insert into r values ('usuario_invita', 'no'); end $$;
do $$ begin
  insert into public.cats (shelter_id, name, age_months, sex) values ('20000000-0000-0000-0000-0000000000a1', 'X', 1, 'macho');
  insert into r values ('ajeno_carga', 'si');
exception when others then insert into r values ('ajeno_carga', 'no'); end $$;

-- ── Vale se suma y carga un michi para el refugio
select pg_temp.como('20000000-0000-0000-0000-0000000000b2');
select public.join_shelter((select v from r where k = 'codigo'));
insert into public.cats (id, shelter_id, name, age_months, sex)
values ('20000000-0000-0000-0000-00000000ca71', '20000000-0000-0000-0000-0000000000a1', 'Luna', 8, 'hembra');
insert into public.health_records (cat_id, kind, title) values ('20000000-0000-0000-0000-00000000ca71', 'vacuna', 'Triple');
select public.register_cat_view('20000000-0000-0000-0000-00000000ca71'); -- no cuenta: es del equipo

-- ── Ana visita, guarda en favoritos y pide
select pg_temp.como('20000000-0000-0000-0000-0000000000c3');
select public.register_cat_view('20000000-0000-0000-0000-00000000ca71');
select public.register_cat_view('20000000-0000-0000-0000-00000000ca71');
insert into public.favorites (user_id, cat_id) values ('20000000-0000-0000-0000-0000000000c3', '20000000-0000-0000-0000-00000000ca71');
insert into r select 'ana_ve_libreta_antes', count(*)::text from public.health_records;
insert into public.adoption_requests (id, cat_id, user_id, type, message)
values ('20000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-00000000ca71', '20000000-0000-0000-0000-0000000000c3', 'adopcion', 'hola');
do $$ begin perform public.shelter_cat_stats('20000000-0000-0000-0000-0000000000a1'); insert into r values ('ana_ve_stats', 'si');
exception when others then insert into r values ('ana_ve_stats', 'no'); end $$;

-- ── Vale responde y marca adoptada
select pg_temp.como('20000000-0000-0000-0000-0000000000b2');
insert into r select 'vale_ve_contacto_ana', string_agg(phone, ',') from public.profile_contacts where id = '20000000-0000-0000-0000-0000000000c3';
update public.adoption_requests set status = 'aceptada' where id = '20000000-0000-0000-0000-0000000000f1';
update public.cats set status = 'adoptado', adopter_id = '20000000-0000-0000-0000-0000000000c3' where id = '20000000-0000-0000-0000-00000000ca71';
insert into r select 'stats', views_7d || '/' || favorites from public.shelter_cat_stats('20000000-0000-0000-0000-0000000000a1');

-- ── Ana, ya adoptante
select pg_temp.como('20000000-0000-0000-0000-0000000000c3');
insert into r select 'ana_ve_libreta_despues', count(*)::text from public.health_records;
insert into public.followups (cat_id, photo_url, message) values ('20000000-0000-0000-0000-00000000ca71', 'https://x/y.jpg', 'feliz');

-- ── Otro no ve la libreta ni sube seguimiento
select pg_temp.como('20000000-0000-0000-0000-0000000000d4');
insert into r select 'otro_ve_libreta', count(*)::text from public.health_records where cat_id = '20000000-0000-0000-0000-00000000ca71';
do $$ begin insert into public.followups (cat_id, photo_url) values ('20000000-0000-0000-0000-00000000ca71', 'x'); insert into r values ('otro_sube_foto', 'si');
exception when others then insert into r values ('otro_sube_foto', 'no'); end $$;

-- ── Vale se va del equipo
select pg_temp.como('20000000-0000-0000-0000-0000000000b2');
delete from public.shelter_members where user_id = auth.uid();
insert into r select 'vale_ve_solicitudes_al_irse', count(*)::text from public.adoption_requests where id = '20000000-0000-0000-0000-0000000000f1';

reset role;

select is((select v from r where k = 'usuario_invita'), 'no', 'Solo la cuenta del refugio puede invitar');
select is((select v from r where k = 'ajeno_carga'), 'no', 'Alguien ajeno no puede cargar michis en un refugio');
select is((select count(*)::int from public.cats where id = '20000000-0000-0000-0000-00000000ca71'), 1, 'Una voluntaria puede cargar michis para su refugio');
select is((select v from r where k = 'vale_ve_contacto_ana'), '222', 'La voluntaria ve el contacto de quien se postuló');
select is((select adopter_id::text from public.cats where id = '20000000-0000-0000-0000-00000000ca71'), '20000000-0000-0000-0000-0000000000c3', 'La voluntaria puede marcar la adopción y queda registrada la adoptante');
select is((select v from r where k = 'stats'), '2/1', 'Visitas de la semana (sin contar al equipo) y favoritos');
select is((select v from r where k = 'ana_ve_stats'), 'no', 'Solo el refugio ve sus estadísticas');
select is((select v from r where k = 'ana_ve_libreta_antes'), '0', 'La libreta es privada antes de la adopción');
select is((select v from r where k = 'ana_ve_libreta_despues'), '1', 'Al adoptar, la familia ve la libreta');
select is((select count(*)::int from public.followups where cat_id = '20000000-0000-0000-0000-00000000ca71'), 1, 'La familia puede subir fotos de seguimiento');
select is((select v from r where k = 'otro_ve_libreta'), '0', 'Nadie más ve la libreta');
select is((select v from r where k = 'otro_sube_foto'), 'no', 'Nadie más puede subir fotos de seguimiento');
select ok(
  exists (select 1 from public.notifications where user_id = '20000000-0000-0000-0000-0000000000b2' and kind = 'request_new')
  and exists (select 1 from public.notifications where user_id = '20000000-0000-0000-0000-0000000000a1' and kind = 'team_joined'),
  'Los avisos le llegan también al equipo, y al refugio cuando alguien se suma'
);
select is((select v from r where k = 'vale_ve_solicitudes_al_irse'), '0', 'Al irse del equipo deja de ver las solicitudes');

select * from finish();
rollback;
