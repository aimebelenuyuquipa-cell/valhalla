-- 0003_eventos.sql
-- Agrega los eventos con moderación, las inscripciones ("Me sumo"), los comentarios y el
-- bucket de portadas. Los eventos nuevos quedan pendientes hasta que un moderador los
-- aprueba; los aprobados se ven en el muro hasta la medianoche del día del evento y
-- después pasan al historial.

-- Estado de moderación (lo usan también las capturas en la Fase 3) ---------------------

create type public.estado_moderacion as enum ('pendiente', 'aprobado', 'rechazado');

-- Eventos -------------------------------------------------------------------------------

create table public.eventos (
    id uuid primary key default gen_random_uuid(),
    autor_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
    titulo text not null
        constraint eventos_titulo_largo check (char_length(btrim(titulo)) between 1 and 80),
    descripcion text not null
        constraint eventos_descripcion_largo check (char_length(btrim(descripcion)) between 1 and 600),
    fecha_hora timestamptz not null,
    lugar text not null
        constraint eventos_lugar_largo check (char_length(btrim(lugar)) between 1 and 120),
    -- Ruta dentro del bucket portadas: USUARIO_ID/EVENTO_ID.webp (o .jpg en navegadores
    -- que no generan WEBP).
    portada_path text
        constraint eventos_portada_formato check (portada_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$'),
    estado public.estado_moderacion not null default 'pendiente',
    motivo_rechazo text
        constraint eventos_motivo_largo check (char_length(motivo_rechazo) <= 300),
    revisado_por uuid references public.perfiles (id) on delete set null,
    revisado_en timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

comment on table public.eventos is 'Eventos de la comunidad. Solo los aprobados son públicos.';

create index eventos_estado_fecha_idx on public.eventos (estado, fecha_hora);
create index eventos_autor_idx on public.eventos (autor_id);
create index eventos_revisado_por_idx on public.eventos (revisado_por);

-- Devuelve true hasta la medianoche del día del evento, en hora de Buenos Aires. Está en
-- public y recibe una fila de eventos para que el sitio la pueda pedir como si fuera una
-- columna más (select=*,evento_activo) y filtrar el muro con ella.
create function public.evento_activo(evento public.eventos)
returns boolean
language sql
stable
set search_path = ''
as $$
    select (evento.fecha_hora at time zone 'America/Argentina/Buenos_Aires')::date
        >= (now() at time zone 'America/Argentina/Buenos_Aires')::date;
$$;

-- Trigger: nadie aprueba su propio contenido. Si quien crea o edita no es moderador, la
-- publicación queda pendiente y se borran los datos de revisión; así, un evento editado
-- vuelve a revisión. Cuando un moderador cambia el estado, se registra quién y cuándo.
-- Lo usan también las capturas en la Fase 3.
create function public.proteger_estado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    -- Los cambios desde el panel de Supabase no pasan por estas reglas.
    if current_user not in ('anon', 'authenticated') then
        return new;
    end if;

    if not private.es_moderador() then
        new.estado := 'pendiente';
        new.motivo_rechazo := null;
        new.revisado_por := null;
        new.revisado_en := null;
    elsif tg_op = 'INSERT' or new.estado is distinct from old.estado then
        if new.estado = 'pendiente' then
            new.revisado_por := null;
            new.revisado_en := null;
        else
            new.revisado_por := auth.uid();
            new.revisado_en := now();
        end if;
        if new.estado <> 'rechazado' then
            new.motivo_rechazo := null;
        end if;
    end if;

    if tg_op = 'UPDATE' then
        new.updated_at := now();
    end if;
    return new;
end;
$$;

create trigger al_guardar_evento
    before insert or update on public.eventos
    for each row execute function public.proteger_estado();

-- Inscripciones -------------------------------------------------------------------------

create table public.inscripciones (
    evento_id uuid not null references public.eventos (id) on delete cascade,
    usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (evento_id, usuario_id)
);

create index inscripciones_usuario_idx on public.inscripciones (usuario_id);

-- Comentarios ---------------------------------------------------------------------------

create table public.comentarios (
    id uuid primary key default gen_random_uuid(),
    evento_id uuid not null references public.eventos (id) on delete cascade,
    autor_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
    texto text not null
        constraint comentarios_texto_largo check (char_length(btrim(texto)) between 1 and 500),
    created_at timestamptz not null default now()
);

create index comentarios_evento_idx on public.comentarios (evento_id, created_at);
create index comentarios_autor_idx on public.comentarios (autor_id);

-- Permisos ------------------------------------------------------------------------------

-- Desde el sitio se puede leer todo (las políticas filtran qué filas), y solo se pueden
-- escribir las columnas que llena una persona. El autor, las fechas y los datos de
-- revisión los completan los valores por defecto y el trigger.
revoke all on table public.eventos, public.inscripciones, public.comentarios from anon, authenticated;
grant select on table public.eventos, public.inscripciones, public.comentarios to anon, authenticated;

grant insert (id, titulo, descripcion, fecha_hora, lugar, portada_path) on table public.eventos to authenticated;
grant update (titulo, descripcion, fecha_hora, lugar, portada_path, estado, motivo_rechazo) on table public.eventos to authenticated;
grant delete on table public.eventos to authenticated;

grant insert (evento_id) on table public.inscripciones to authenticated;
grant delete on table public.inscripciones to authenticated;

grant insert (evento_id, texto) on table public.comentarios to authenticated;
grant delete on table public.comentarios to authenticated;

-- Reglas de acceso (RLS) ----------------------------------------------------------------

alter table public.eventos enable row level security;
alter table public.inscripciones enable row level security;
alter table public.comentarios enable row level security;

create policy "Eventos aprobados para todos; pendientes para su autor y moderadores"
    on public.eventos
    for select
    to anon, authenticated
    using (
        estado = 'aprobado'
        or autor_id = (select auth.uid())
        or (select private.es_moderador())
    );

create policy "Crear eventos propios con fecha futura"
    on public.eventos
    for insert
    to authenticated
    with check (
        autor_id = (select auth.uid())
        and fecha_hora > now()
        and (portada_path is null or split_part(portada_path, '/', 1) = (select auth.uid())::text)
    );

create policy "Editar eventos propios, o cualquiera como moderador"
    on public.eventos
    for update
    to authenticated
    using (autor_id = (select auth.uid()) or (select private.es_moderador()))
    with check (
        (select private.es_moderador())
        or (
            autor_id = (select auth.uid())
            and fecha_hora > now()
            and (portada_path is null or split_part(portada_path, '/', 1) = (select auth.uid())::text)
        )
    );

create policy "Borrar eventos propios, o cualquiera como moderador"
    on public.eventos
    for delete
    to authenticated
    using (autor_id = (select auth.uid()) or (select private.es_moderador()));

create policy "Todos ven las inscripciones"
    on public.inscripciones
    for select
    to anon, authenticated
    using (true);

create policy "Sumarse a eventos aprobados y activos"
    on public.inscripciones
    for insert
    to authenticated
    with check (
        usuario_id = (select auth.uid())
        and exists (
            select 1
            from public.eventos as e
            where e.id = evento_id
              and e.estado = 'aprobado'
              and public.evento_activo(e)
        )
    );

create policy "Cada cuenta se baja de sus inscripciones"
    on public.inscripciones
    for delete
    to authenticated
    using (usuario_id = (select auth.uid()));

create policy "Comentarios visibles en eventos aprobados"
    on public.comentarios
    for select
    to anon, authenticated
    using (
        exists (
            select 1
            from public.eventos as e
            where e.id = evento_id
              and e.estado = 'aprobado'
        )
    );

create policy "Comentar en eventos aprobados y activos"
    on public.comentarios
    for insert
    to authenticated
    with check (
        autor_id = (select auth.uid())
        and exists (
            select 1
            from public.eventos as e
            where e.id = evento_id
              and e.estado = 'aprobado'
              and public.evento_activo(e)
        )
    );

create policy "Los moderadores borran comentarios"
    on public.comentarios
    for delete
    to authenticated
    using ((select private.es_moderador()));

-- Portadas en Storage -------------------------------------------------------------------

-- Bucket público: las imágenes se leen con su URL pública. El servidor rechaza archivos
-- de más de 1 MB o que no sean WEBP o JPEG, aunque alguien saltee el formulario.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portadas', 'portadas', true, 1048576, array['image/webp', 'image/jpeg']);

-- Cada cuenta escribe solo dentro de la carpeta con su id. Borrar un archivo también
-- exige poder verlo, por eso hay una política de lectura para el dueño y los moderadores.
create policy "Portadas: ver las propias o como moderador"
    on storage.objects
    for select
    to authenticated
    using (
        bucket_id = 'portadas'
        and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.es_moderador()))
    );

create policy "Portadas: subir a la carpeta propia"
    on storage.objects
    for insert
    to authenticated
    with check (
        bucket_id = 'portadas'
        and (storage.foldername(name))[1] = (select auth.uid())::text
    );

create policy "Portadas: reemplazar las propias"
    on storage.objects
    for update
    to authenticated
    using (
        bucket_id = 'portadas'
        and (storage.foldername(name))[1] = (select auth.uid())::text
    )
    with check (
        bucket_id = 'portadas'
        and (storage.foldername(name))[1] = (select auth.uid())::text
    );

create policy "Portadas: borrar las propias o como moderador"
    on storage.objects
    for delete
    to authenticated
    using (
        bucket_id = 'portadas'
        and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.es_moderador()))
    );
