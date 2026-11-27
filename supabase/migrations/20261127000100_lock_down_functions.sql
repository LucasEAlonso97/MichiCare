-- Las funciones SECURITY DEFINER no deben poder llamarse por la API pública.
-- is_shelter() queda para authenticated porque la usan las políticas RLS (solo revela tu propio rol).
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_shelter() from public, anon;
grant execute on function public.is_shelter() to authenticated;
