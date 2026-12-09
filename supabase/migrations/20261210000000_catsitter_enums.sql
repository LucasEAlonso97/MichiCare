-- Catsitters (1/2): valores nuevos. Van en una migración aparte porque Postgres no deja usar
-- un valor de enum en la misma transacción en la que se crea.
alter type public.user_role add value if not exists 'catsitter';

alter type public.notification_kind add value if not exists 'sitter_request';      -- al catsitter: consulta nueva
alter type public.notification_kind add value if not exists 'sitter_response';     -- al cliente (o al catsitter): respuesta/cancelación
alter type public.notification_kind add value if not exists 'sitter_review';       -- al catsitter: reseña nueva
alter type public.notification_kind add value if not exists 'sitter_verified';     -- al catsitter: lo verificaron
alter type public.notification_kind add value if not exists 'admin_new_catsitter'; -- a los admins: catsitter para revisar
