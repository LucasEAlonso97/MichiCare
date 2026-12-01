-- Pruebas de seguridad: formulario propio, seguimiento interno de solicitudes y ficha completa.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
 ('70000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7-refu@test.local','{"role":"shelter","display_name":"Refu Form"}'),
 ('70000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7-otro@test.local','{"role":"shelter","display_name":"Otro Refu"}'),
 ('70000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7-vale@test.local','{"role":"user","display_name":"Vale"}'),
 ('70000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t7-ana@test.local','{"role":"user","display_name":"Ana"}');
update public.profiles set verified = true where id in ('70000000-0000-0000-0000-0000000000a1', '70000000-0000-0000-0000-0000000000a2');
-- Vale es voluntaria del refugio
insert into public.shelter_members (shelter_id, user_id) values ('70000000-0000-0000-0000-0000000000a1', '70000000-0000-0000-0000-0000000000b1');
insert into public.cats (id, shelter_id, name, age_months, sex) values
 ('70000000-0000-0000-0000-00000000ca71', '70000000-0000-0000-0000-0000000000a1', 'Luna', 8, 'hembra');

create temp table r (k text primary key, v text) on commit drop;
grant all on r to authenticated, anon;
create function pg_temp.como(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;

-- ── El refugio arma su formulario; nadie más se lo puede cambiar
select pg_temp.como('70000000-0000-0000-0000-0000000000a1');
update public.profiles set adoption_questions = '[{"id":"q1","text":"¿Alquilás?","kind":"texto","required":true,"for":"ambos"}]'
where id = '70000000-0000-0000-0000-0000000000a1';
select pg_temp.como('70000000-0000-0000-0000-0000000000c1');
update public.profiles set adoption_questions = '[]' where id = '70000000-0000-0000-0000-0000000000a1';
insert into r select 'preguntas', jsonb_array_length(adoption_questions)::text from public.profiles where id = '70000000-0000-0000-0000-0000000000a1';

-- ── Ana se postula respondiendo
insert into public.adoption_requests (id, cat_id, user_id, type, message, answers) values
 ('70000000-0000-0000-0000-0000000000f1', '70000000-0000-0000-0000-00000000ca71', '70000000-0000-0000-0000-0000000000c1',
  'adopcion', 'hola', '[{"question":"¿Alquilás?","answer":"No, es mía"}]');
do $$ begin
  insert into public.adoption_requests (cat_id, user_id, type, answers)
  values ('70000000-0000-0000-0000-00000000ca71', '70000000-0000-0000-0000-0000000000c1', 'transito',
          (select jsonb_agg(jsonb_build_object('question', 'p' || g, 'answer', 'r')) from generate_series(1, 16) g));
  insert into r values ('demasiadas_respuestas', 'si');
exception when others then insert into r values ('demasiadas_respuestas', 'no'); end $$;

-- ── Vale (voluntaria) la mueve de etapa y deja una nota
select pg_temp.como('70000000-0000-0000-0000-0000000000b1');
insert into r select 'vale_ve_respuestas', answers -> 0 ->> 'answer' from public.adoption_requests where id = '70000000-0000-0000-0000-0000000000f1';
insert into public.request_progress (request_id, stage, updated_by) values ('70000000-0000-0000-0000-0000000000f1', 'entrevista', '70000000-0000-0000-0000-0000000000b1');
insert into public.request_notes (request_id, author_id, body) values ('70000000-0000-0000-0000-0000000000f1', '70000000-0000-0000-0000-0000000000b1', 'Muy buena onda por teléfono');

-- ── El refugio ve todo, pero no puede borrar la nota de Vale
select pg_temp.como('70000000-0000-0000-0000-0000000000a1');
insert into r select 'refu_ve', (select stage from public.request_progress) || '/' || (select count(*) from public.request_notes);
delete from public.request_notes;
insert into r select 'nota_sigue', count(*)::text from public.request_notes;
do $$ begin
  insert into public.request_notes (request_id, author_id, body) values ('70000000-0000-0000-0000-0000000000f1', '70000000-0000-0000-0000-0000000000b1', 'trucha');
  insert into r values ('nota_a_nombre_de_otro', 'si');
exception when others then insert into r values ('nota_a_nombre_de_otro', 'no'); end $$;

-- ── Ana (postulante) no ve ni la etapa ni las notas, ni puede escribir
select pg_temp.como('70000000-0000-0000-0000-0000000000c1');
insert into r select 'ana_ve', (select count(*) from public.request_progress) || '/' || (select count(*) from public.request_notes);
do $$ begin
  insert into public.request_notes (request_id, author_id, body) values ('70000000-0000-0000-0000-0000000000f1', '70000000-0000-0000-0000-0000000000c1', 'hola');
  insert into r values ('ana_escribe', 'si');
exception when others then insert into r values ('ana_escribe', 'no'); end $$;
do $$ begin
  insert into public.request_progress (request_id, stage, updated_by) values ('70000000-0000-0000-0000-0000000000f1', 'visita', '70000000-0000-0000-0000-0000000000c1');
  insert into r values ('ana_etapa', 'si');
exception when others then insert into r values ('ana_etapa', 'no'); end $$;

-- ── Otro refugio tampoco
select pg_temp.como('70000000-0000-0000-0000-0000000000a2');
insert into r select 'otro_ve', (select count(*) from public.request_progress) || '/' || (select count(*) from public.request_notes);

-- ── Ficha: valores fuera de la lista no se aceptan
select pg_temp.como('70000000-0000-0000-0000-0000000000a1');
do $$ begin
  update public.cats set fiv_felv = 'quien sabe' where id = '70000000-0000-0000-0000-00000000ca71';
  insert into r values ('fiv_raro', 'si');
exception when others then insert into r values ('fiv_raro', 'no'); end $$;
update public.cats set fiv_felv = 'negativo', personality = '{mimoso,jugueton}', color = 'Atigrada' where id = '70000000-0000-0000-0000-00000000ca71';
insert into r select 'ficha', fiv_felv || '/' || cardinality(personality) || '/' || color from public.cats where id = '70000000-0000-0000-0000-00000000ca71';
reset role;

select is((select v from r where k = 'preguntas'), '1', 'Solo el refugio cambia su formulario');
select is((select v from r where k = 'demasiadas_respuestas'), 'no', 'No se aceptan más de 15 respuestas');
select is((select v from r where k = 'vale_ve_respuestas'), 'No, es mía', 'El equipo ve las respuestas');
select is((select v from r where k = 'refu_ve'), 'entrevista/1', 'El refugio ve la etapa y las notas de su equipo');
select is((select v from r where k = 'nota_sigue'), '1', 'Nadie borra notas de otra persona');
select is((select v from r where k = 'nota_a_nombre_de_otro'), 'no', 'Nadie escribe notas a nombre de otra persona');
select is((select v from r where k = 'ana_ve'), '0/0', 'Quien se postuló no ve la etapa ni las notas');
select is((select v from r where k = 'ana_escribe'), 'no', 'Quien se postuló no puede escribir notas');
select is((select v from r where k = 'ana_etapa'), 'no', 'Quien se postuló no puede cambiar la etapa');
select is((select v from r where k = 'otro_ve'), '0/0', 'Otro refugio no ve el seguimiento');
select is((select v from r where k = 'fiv_raro'), 'no', 'FIV/FeLV solo acepta los valores de la lista');
select is((select v from r where k = 'ficha'), 'negativo/2/Atigrada', 'La ficha guarda FIV/FeLV, carácter y color');
select ok(not has_table_privilege('authenticated', 'public.request_notes', 'UPDATE'), 'Las notas no se editan (solo se agregan o borran)');

select * from finish();
rollback;
