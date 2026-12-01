-- Preguntas propias del refugio, seguimiento interno de solicitudes y ficha más completa.

-- ───────────── 1. Preguntas propias del refugio ─────────────
-- Cada pregunta: { "id": "q1", "text": "...", "kind": "texto" | "si_no", "required": true, "for": "ambos" | "adopcion" | "transito" }
alter table public.profiles
  add column adoption_questions jsonb not null default '[]'::jsonb
  check (jsonb_typeof(adoption_questions) = 'array'
         and jsonb_array_length(adoption_questions) <= 15
         and length(adoption_questions::text) < 8000);
grant update (adoption_questions) on public.profiles to authenticated;
-- Los perfiles se leen columna por columna (para ocultar is_admin): el formulario es público.
grant select (adoption_questions) on public.profiles to anon, authenticated;

-- Respuestas en la solicitud: se guarda también el texto de la pregunta (por si el refugio la cambia después).
-- [{ "question": "...", "answer": "..." }]
alter table public.adoption_requests
  add column answers jsonb not null default '[]'::jsonb
  check (jsonb_typeof(answers) = 'array'
         and jsonb_array_length(answers) <= 15
         and length(answers::text) < 20000);

-- ───────────── 2. Seguimiento interno (solo lo ve el equipo del refugio) ─────────────
create table public.request_progress (
  request_id uuid primary key references public.adoption_requests (id) on delete cascade,
  stage      text not null default 'nueva' check (stage in ('nueva', 'contactada', 'entrevista', 'visita')),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.request_progress enable row level security;

-- ¿Quien llama es del equipo del refugio de esta solicitud?
create function public.manages_request(p_request uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.adoption_requests r join public.cats c on c.id = r.cat_id
    where r.id = p_request and public.can_manage_shelter(c.shelter_id)
  );
$$;
revoke execute on function public.manages_request(uuid) from public, anon;
grant execute on function public.manages_request(uuid) to authenticated;

create policy "seguimiento: lo ve el equipo" on public.request_progress
  for select to authenticated using (public.manages_request(request_id));
create policy "seguimiento: lo crea el equipo" on public.request_progress
  for insert to authenticated with check (public.manages_request(request_id) and updated_by = (select auth.uid()));
create policy "seguimiento: lo cambia el equipo" on public.request_progress
  for update to authenticated using (public.manages_request(request_id))
  with check (public.manages_request(request_id) and updated_by = (select auth.uid()));

create table public.request_notes (
  id         uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.adoption_requests (id) on delete cascade,
  author_id  uuid references public.profiles (id) on delete set null,
  body       text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index request_notes_request_idx on public.request_notes (request_id, created_at);
alter table public.request_notes enable row level security;
create policy "notas: las ve el equipo" on public.request_notes
  for select to authenticated using (public.manages_request(request_id));
create policy "notas: las escribe el equipo" on public.request_notes
  for insert to authenticated with check (public.manages_request(request_id) and author_id = (select auth.uid()));
create policy "notas: cada uno borra las suyas" on public.request_notes
  for delete to authenticated using (author_id = (select auth.uid()) and public.manages_request(request_id));
revoke update on public.request_notes from authenticated, anon;

-- ───────────── 5. Ficha más completa ─────────────
alter table public.cats
  add column fiv_felv text not null default 'sin_testear'
    check (fiv_felv in ('sin_testear', 'negativo', 'fiv_positivo', 'felv_positivo', 'ambos_positivo')),
  add column personality text[] not null default '{}' check (cardinality(personality) <= 6),
  add column color text not null default '' check (length(color) <= 40),
  add column special_needs text not null default '' check (length(special_needs) <= 500);
