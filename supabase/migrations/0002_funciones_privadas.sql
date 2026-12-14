-- 0002_funciones_privadas.sql
-- Saca de la API pública las funciones que solo usa la base de datos. Las funciones del
-- esquema public se pueden llamar desde internet en /rest/v1/rpc/NOMBRE; las del esquema
-- private, no. El asesor de seguridad de Supabase avisa cuando una función security definer
-- queda expuesta.

create schema if not exists private;

-- Las políticas de acceso se evalúan con el rol de quien hace la consulta, así que anon y
-- authenticated necesitan poder usar el esquema y ejecutar es_moderador(). Lo que no
-- pueden es llamarla directamente desde la API, porque private no está publicado.
grant usage on schema private to anon, authenticated;

alter function public.es_moderador() set schema private;
grant execute on function private.es_moderador() to anon, authenticated;

-- crear_perfil() solo se usa como trigger: nadie necesita ejecutarla.
revoke execute on function public.crear_perfil() from public, anon, authenticated;
