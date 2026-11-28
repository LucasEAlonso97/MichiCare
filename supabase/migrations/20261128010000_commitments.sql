-- Compromiso de adopción / tránsito
-- El refugio puede sumar puntos propios (uno por línea) a los compromisos por defecto de la app.
alter table public.profiles add column adoption_commitments text;

grant update (display_name, city, shelter_description, shelter_needs, donation_alias, adoption_commitments)
  on public.profiles to authenticated;

-- Copia de lo que la persona aceptó al postularse (queda fija aunque después cambie la lista).
alter table public.adoption_requests add column commitments text[] not null default '{}';
