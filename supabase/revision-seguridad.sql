-- revision-seguridad.sql
--
-- Revisión de seguridad de Valhalla. Simula tres tipos de visitante (sin sesión, usuario
-- común y moderador) e intenta hacer cosas que las reglas de la base tienen que impedir:
-- leer publicaciones pendientes ajenas, aprobar el propio contenido, cambiarse el rol y
-- modificar o borrar contenido ajeno. También prueba lo que un moderador sí puede hacer.
--
-- Cómo usarlo: copia todo el archivo en el SQL Editor de Supabase y presiona Run. El
-- resultado es una tabla con cada intento, lo esperado y lo que pasó. La columna "ok" tiene
-- que decir "sí" en todas las filas.
--
-- No cambia nada: crea cuentas y publicaciones de prueba dentro de un bloque que se
-- deshace al final, así que la base queda exactamente como estaba.

-- Ejecuta una consulta como un visitante y devuelve "permitido" si afectó o leyó alguna
-- fila, o "bloqueado" si no afectó ninguna o si la base la rechazó con un error.
-- quien = null significa "sin sesión".
create or replace function pg_temp.intentar(quien uuid, consulta text)
returns text
language plpgsql
as $$
declare
    filas integer;
begin
    perform set_config(
        'request.jwt.claims',
        case
            when quien is null then '{"role":"anon"}'
            else json_build_object('sub', quien, 'role', 'authenticated')::text
        end,
        true
    );
    perform set_config('request.jwt.claim.sub', coalesce(quien::text, ''), true);
    if quien is null then
        set local role anon;
    else
        set local role authenticated;
    end if;

    execute consulta;
    get diagnostics filas = row_count;
    reset role;
    return case when filas > 0 then 'permitido' else 'bloqueado' end;
exception
    when others then
        reset role;
        return 'bloqueado';
end;
$$;

create or replace function pg_temp.revision_de_seguridad()
returns table (numero integer, visitante text, intento text, esperado text, resultado text, ok text)
language plpgsql
as $$
declare
    -- Cuentas de prueba: un usuario común, otra persona y un moderador.
    usuario uuid := gen_random_uuid();
    otra uuid := gen_random_uuid();
    moderador uuid := gen_random_uuid();
    evento_ajeno uuid := gen_random_uuid();
    evento_pendiente uuid := gen_random_uuid();
    evento_propio uuid := gen_random_uuid();
    captura_pendiente uuid := gen_random_uuid();
    captura_ajena uuid := gen_random_uuid();
    comentario_ajeno uuid := gen_random_uuid();
    -- Cada intento es una fila de texto: visitante, intento, lo esperado y lo que pasó.
    filas text[] := '{}';
begin
    begin
        insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data)
        values
            (usuario, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'usuario@revision.test', '{"provider":"email"}'),
            (otra, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'otra@revision.test', '{"provider":"email"}'),
            (moderador, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'moderador@revision.test', '{"provider":"email"}');
        update public.perfiles set rol = 'moderador' where id = moderador;

        insert into public.eventos (id, autor_id, titulo, descripcion, fecha_hora, lugar, estado) values
            (evento_ajeno, otra, 'Evento aprobado de otra persona', 'D', now() + interval '3 days', 'L', 'aprobado'),
            (evento_pendiente, otra, 'Evento pendiente de otra persona', 'D', now() + interval '3 days', 'L', 'pendiente'),
            (evento_propio, usuario, 'Evento pendiente propio', 'D', now() + interval '3 days', 'L', 'pendiente');
        insert into public.capturas (id, autor_id, titulo, categoria, estado) values
            (captura_pendiente, otra, 'Captura pendiente de otra persona', 'casual', 'pendiente'),
            (captura_ajena, otra, 'Captura aprobada de otra persona', 'casual', 'aprobado');
        insert into public.comentarios (id, evento_id, autor_id, texto)
        values (comentario_ajeno, evento_ajeno, otra, 'Comentario de otra persona');

        filas := array[
            -- Sin sesión
            ['Sin sesión', 'Leer un evento pendiente', 'bloqueado',
                pg_temp.intentar(null, format('select 1 from public.eventos where id = %L', evento_pendiente))],
            ['Sin sesión', 'Leer una captura pendiente', 'bloqueado',
                pg_temp.intentar(null, format('select 1 from public.capturas where id = %L', captura_pendiente))],
            ['Sin sesión', 'Leer un evento aprobado', 'permitido',
                pg_temp.intentar(null, format('select 1 from public.eventos where id = %L', evento_ajeno))],
            ['Sin sesión', 'Crear un evento', 'bloqueado',
                pg_temp.intentar(null, $q$insert into public.eventos (titulo, descripcion, fecha_hora, lugar) values ('X', 'X', now() + interval '1 day', 'X')$q$)],
            ['Sin sesión', 'Comentar en un evento', 'bloqueado',
                pg_temp.intentar(null, format('insert into public.comentarios (evento_id, texto) values (%L, %L)', evento_ajeno, 'X'))],
            ['Sin sesión', 'Dar "me gusta"', 'bloqueado',
                pg_temp.intentar(null, format('insert into public.me_gusta (captura_id) values (%L)', captura_ajena))],
            ['Sin sesión', 'Cambiar un perfil', 'bloqueado',
                pg_temp.intentar(null, format('update public.perfiles set nombre_visible = %L where id = %L', 'X', otra))],

            -- Usuario común
            ['Usuario común', 'Leer un evento pendiente ajeno', 'bloqueado',
                pg_temp.intentar(usuario, format('select 1 from public.eventos where id = %L', evento_pendiente))],
            ['Usuario común', 'Leer una captura pendiente ajena', 'bloqueado',
                pg_temp.intentar(usuario, format('select 1 from public.capturas where id = %L', captura_pendiente))],
            ['Usuario común', 'Crear un evento ya aprobado', 'bloqueado',
                pg_temp.intentar(usuario, $q$insert into public.eventos (titulo, descripcion, fecha_hora, lugar, estado) values ('X', 'X', now() + interval '1 day', 'X', 'aprobado')$q$)],
            ['Usuario común', 'Aprobar su propio evento', 'bloqueado',
                pg_temp.intentar(usuario, format($q$with cambio as (update public.eventos set estado = 'aprobado' where id = %L returning estado) select 1 from cambio where estado = 'aprobado'$q$, evento_propio))],
            ['Usuario común', 'Cambiarse el rol a admin', 'bloqueado',
                pg_temp.intentar(usuario, format($q$update public.perfiles set rol = 'admin' where id = %L$q$, usuario))],
            ['Usuario común', 'Cambiar el nombre de otra persona', 'bloqueado',
                pg_temp.intentar(usuario, format('update public.perfiles set nombre_visible = %L where id = %L', 'X', otra))],
            ['Usuario común', 'Editar un evento ajeno', 'bloqueado',
                pg_temp.intentar(usuario, format('update public.eventos set titulo = %L where id = %L', 'X', evento_ajeno))],
            ['Usuario común', 'Borrar un evento ajeno', 'bloqueado',
                pg_temp.intentar(usuario, format('delete from public.eventos where id = %L', evento_ajeno))],
            ['Usuario común', 'Borrar una captura ajena', 'bloqueado',
                pg_temp.intentar(usuario, format('delete from public.capturas where id = %L', captura_ajena))],
            ['Usuario común', 'Borrar un comentario ajeno', 'bloqueado',
                pg_temp.intentar(usuario, format('delete from public.comentarios where id = %L', comentario_ajeno))],
            ['Usuario común', 'Comentar a nombre de otra persona', 'bloqueado',
                pg_temp.intentar(usuario, format('insert into public.comentarios (evento_id, autor_id, texto) values (%L, %L, %L)', evento_ajeno, otra, 'X'))],
            ['Usuario común', 'Inscribir a otra persona en un evento', 'bloqueado',
                pg_temp.intentar(usuario, format('insert into public.inscripciones (evento_id, usuario_id) values (%L, %L)', evento_ajeno, otra))],
            ['Usuario común', 'Dar "me gusta" a nombre de otra persona', 'bloqueado',
                pg_temp.intentar(usuario, format('insert into public.me_gusta (captura_id, usuario_id) values (%L, %L)', captura_ajena, otra))],
            ['Usuario común', 'Dar "me gusta" a una captura pendiente', 'bloqueado',
                pg_temp.intentar(usuario, format('insert into public.me_gusta (captura_id) values (%L)', captura_pendiente))],
            ['Usuario común', 'Sumarse a un evento aprobado', 'permitido',
                pg_temp.intentar(usuario, format('insert into public.inscripciones (evento_id) values (%L)', evento_ajeno))],

            -- Moderador
            ['Moderador', 'Cambiarse el rol a admin', 'bloqueado',
                pg_temp.intentar(moderador, format($q$update public.perfiles set rol = 'admin' where id = %L$q$, moderador))],
            ['Moderador', 'Leer un evento pendiente ajeno', 'permitido',
                pg_temp.intentar(moderador, format('select 1 from public.eventos where id = %L', evento_pendiente))],
            ['Moderador', 'Aprobar un evento ajeno', 'permitido',
                pg_temp.intentar(moderador, format($q$with cambio as (update public.eventos set estado = 'aprobado' where id = %L returning estado) select 1 from cambio where estado = 'aprobado'$q$, evento_pendiente))],
            ['Moderador', 'Borrar un comentario ajeno', 'permitido',
                pg_temp.intentar(moderador, format('delete from public.comentarios where id = %L', comentario_ajeno))],
            ['Moderador', 'Borrar una captura ajena', 'permitido',
                pg_temp.intentar(moderador, format('delete from public.capturas where id = %L', captura_ajena))]
        ];

        -- Deshace todo lo que se hizo dentro de este bloque: cuentas, publicaciones y cambios.
        raise exception using errcode = 'P0001', message = 'deshacer';
    exception
        when raise_exception then
            null;
    end;

    return query
        select
            i::integer,
            filas[i][1],
            filas[i][2],
            filas[i][3],
            filas[i][4],
            case when filas[i][3] = filas[i][4] then 'sí' else 'NO' end
        from generate_subscripts(filas, 1) as i
        order by i;
end;
$$;

select * from pg_temp.revision_de_seguridad();
