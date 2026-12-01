-- Pruebas: limpieza de fotos sin uso y funciones internas que la app no puede llamar.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
 ('60000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t6-refu@test.local','{"role":"shelter","display_name":"Refu Fotos"}'),
 ('60000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t6-ana@test.local','{"role":"user","display_name":"Ana"}');

-- Fotos en el bucket: una en uso por un michi, una en uso por un seguimiento, una vieja sin uso y una recién subida
insert into storage.objects (bucket_id, name, created_at) values
 ('cat-photos', 'test6/usada.jpg', now() - interval '10 days'),
 ('cat-photos', 'test6/seguimiento.jpg', now() - interval '10 days'),
 ('cat-photos', 'test6/vieja.jpg', now() - interval '10 days'),
 ('cat-photos', 'test6/recien.jpg', now() - interval '1 hour');
insert into public.cats (id, shelter_id, name, age_months, sex, photos) values
 ('60000000-0000-0000-0000-00000000ca71', '60000000-0000-0000-0000-0000000000a1', 'Luna', 8, 'hembra',
  array['https://x.supabase.co/storage/v1/object/public/cat-photos/test6/usada.jpg']);
insert into public.followups (cat_id, user_id, photo_url, message) values
 ('60000000-0000-0000-0000-00000000ca71', '60000000-0000-0000-0000-0000000000b1',
  'https://x.supabase.co/storage/v1/object/public/cat-photos/test6/seguimiento.jpg', 'hola');

create temp table r (k text primary key, v text) on commit drop;
grant all on r to authenticated, anon;
insert into r select 'sobran', string_agg(name, ',' order by name) from public.orphan_photos() where name like 'test6/%';

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', '60000000-0000-0000-0000-0000000000a1', 'role', 'authenticated')::text, true);
do $$ begin perform public.orphan_photos(); insert into r values ('app_lista', 'si');
exception when others then insert into r values ('app_lista', 'no'); end $$;
do $$ begin perform public.run_photo_cleanup(); insert into r values ('app_limpia', 'si');
exception when others then insert into r values ('app_limpia', 'no'); end $$;
do $$ begin perform public.push_init_vapid('a', 'b'); insert into r values ('app_claves', 'si');
exception when others then insert into r values ('app_claves', 'no'); end $$;
reset role;
set local role anon;
do $$ begin perform public.orphan_photos(); insert into r values ('anon_lista', 'si');
exception when others then insert into r values ('anon_lista', 'no'); end $$;
reset role;

select is((select v from r where k = 'sobran'), 'test6/vieja.jpg',
  'Solo sobra la foto vieja sin uso (no las de michis, seguimientos ni las recién subidas)');
select is((select v from r where k = 'app_lista'), 'no', 'La app no puede ver la lista de fotos');
select is((select v from r where k = 'app_limpia'), 'no', 'La app no puede disparar la limpieza');
select is((select v from r where k = 'app_claves'), 'no', 'La app no puede cambiar las claves de las push');
select is((select v from r where k = 'anon_lista'), 'no', 'Sin cuenta tampoco');
select ok(exists (select 1 from cron.job where jobname = 'michicare-limpiar-fotos'), 'La limpieza está programada');

select * from finish();
rollback;
