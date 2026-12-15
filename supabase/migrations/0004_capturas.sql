-- 0004_capturas.sql
-- Agrega la galería: capturas con moderación, de una a cinco imágenes cada una, "me gusta"
-- y el bucket de imágenes. Una captura puede vincularse con un evento aprobado que ya
-- terminó; así aparece en el historial de ese evento.

create type public.categoria_captura as enum (
    'divertido', 'casual', 'triste', 'polemico', 'conmovedor', 'romantico'
);

-- Capturas ------------------------------------------------------------------------------

create table public.capturas (
    id uuid primary key default gen_random_uuid(),
    autor_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
    titulo text not null
        constraint capturas_titulo_largo check (char_length(btrim(titulo)) between 1 and 80),
    categoria public.categoria_captura not null,
    descripcion text
        constraint capturas_descripcion_largo check (char_length(descripcion) <= 500),
    ubicacion text
        constraint capturas_ubicacion_largo check (char_length(ubicacion) <= 120),
    -- Si se borra el evento, la captura sigue publicada sin vínculo: pertenece a otra persona.
    evento_id uuid references public.eventos (id) on delete set null,
    estado public.estado_moderacion not null default 'pendiente',
    motivo_rechazo text
        constraint capturas_motivo_largo check (char_length(motivo_rechazo) <= 300),
    revisado_por uuid references public.perfiles (id) on delete set null,
    revisado_en timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

comment on table public.capturas is 'Capturas del juego. Solo las aprobadas son públicas.';

create index capturas_estado_fecha_idx on public.capturas (estado, created_at desc);
create index capturas_estado_categoria_fecha_idx on public.capturas (estado, categoria, created_at desc);
create index capturas_autor_idx on public.capturas (autor_id);
create index capturas_evento_idx on public.capturas (evento_id);
create index capturas_revisado_por_idx on public.capturas (revisado_por);

-- Mismo trigger que los eventos: nadie aprueba su propio contenido y lo editado vuelve a
-- revisión.
create trigger al_guardar_captura
    before insert or update on public.capturas
    for each row execute function public.proteger_estado();

-- Imágenes de cada captura --------------------------------------------------------------

-- La clave primaria (captura_id, orden) y el límite de orden entre 1 y 5 impiden que una
-- captura tenga más de cinco imágenes, sin necesidad de un trigger.
create table public.captura_imagenes (
    captura_id uuid not null references public.capturas (id) on delete cascade,
    orden smallint not null
        constraint captura_imagenes_orden_rango check (orden between 1 and 5),
    -- Ruta dentro del bucket capturas: USUARIO_ID/CAPTURA_ID/ORDEN.webp (o .jpg).
    path text not null
        constraint captura_imagenes_path_formato check (path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[1-5]\.(webp|jpg)$'),
    primary key (captura_id, orden)
);

-- Me gusta ------------------------------------------------------------------------------

create table public.me_gusta (
    captura_id uuid not null references public.capturas (id) on delete cascade,
    usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (captura_id, usuario_id)
);

create index me_gusta_usuario_idx on public.me_gusta (usuario_id);

-- Permisos ------------------------------------------------------------------------------

revoke all on table public.capturas, public.captura_imagenes, public.me_gusta from anon, authenticated;
grant select on table public.capturas, public.captura_imagenes, public.me_gusta to anon, authenticated;

grant insert (id, titulo, categoria, descripcion, ubicacion, evento_id) on table public.capturas to authenticated;
grant update (titulo, categoria, descripcion, ubicacion, evento_id, estado, motivo_rechazo) on table public.capturas to authenticated;
grant delete on table public.capturas to authenticated;

grant insert (captura_id, orden, path) on table public.captura_imagenes to authenticated;
grant delete on table public.captura_imagenes to authenticated;

grant insert (captura_id) on table public.me_gusta to authenticated;
grant delete on table public.me_gusta to authenticated;

-- Reglas de acceso (RLS) ----------------------------------------------------------------

alter table public.capturas enable row level security;
alter table public.captura_imagenes enable row level security;
alter table public.me_gusta enable row level security;

create policy "Capturas aprobadas para todos; pendientes para su autor y moderadores"
    on public.capturas
    for select
    to anon, authenticated
    using (
        estado = 'aprobado'
        or autor_id = (select auth.uid())
        or (select private.es_moderador())
    );

-- El evento vinculado, si hay uno, tiene que estar aprobado y terminado.
create policy "Crear capturas propias"
    on public.capturas
    for insert
    to authenticated
    with check (
        autor_id = (select auth.uid())
        and (
            evento_id is null
            or exists (
                select 1
                from public.eventos as e
                where e.id = evento_id
                  and e.estado = 'aprobado'
                  and not public.evento_activo(e)
            )
        )
    );

-- Los moderadores no pasan por la condición del evento, para que una captura nunca quede
-- sin poder moderarse si su evento cambia de estado.
create policy "Editar capturas propias, o cualquiera como moderador"
    on public.capturas
    for update
    to authenticated
    using (autor_id = (select auth.uid()) or (select private.es_moderador()))
    with check (
        (select private.es_moderador())
        or (
            autor_id = (select auth.uid())
            and (
                evento_id is null
                or exists (
                    select 1
                    from public.eventos as e
                    where e.id = evento_id
                      and e.estado = 'aprobado'
                      and not public.evento_activo(e)
                )
            )
        )
    );

create policy "Borrar capturas propias, o cualquiera como moderador"
    on public.capturas
    for delete
    to authenticated
    using (autor_id = (select auth.uid()) or (select private.es_moderador()));

-- Una imagen se ve si se ve su captura: la consulta a capturas ya aplica sus políticas.
create policy "Imágenes visibles con su captura"
    on public.captura_imagenes
    for select
    to anon, authenticated
    using (exists (select 1 from public.capturas as c where c.id = captura_id));

-- Las imágenes se agregan solo mientras la captura está pendiente, para que nadie cambie
-- las imágenes de una captura ya aprobada sin que pase por moderación.
create policy "Agregar imágenes a capturas propias pendientes"
    on public.captura_imagenes
    for insert
    to authenticated
    with check (
        split_part(path, '/', 1) = (select auth.uid())::text
        and split_part(path, '/', 2) = captura_id::text
        and exists (
            select 1
            from public.capturas as c
            where c.id = captura_id
              and c.autor_id = (select auth.uid())
              and c.estado = 'pendiente'
        )
    );

create policy "Borrar imágenes de capturas propias, o cualquiera como moderador"
    on public.captura_imagenes
    for delete
    to authenticated
    using (
        (select private.es_moderador())
        or exists (
            select 1
            from public.capturas as c
            where c.id = captura_id
              and c.autor_id = (select auth.uid())
        )
    );

create policy "Todos ven los me gusta"
    on public.me_gusta
    for select
    to anon, authenticated
    using (true);

create policy "Dar me gusta a capturas aprobadas"
    on public.me_gusta
    for insert
    to authenticated
    with check (
        usuario_id = (select auth.uid())
        and exists (
            select 1
            from public.capturas as c
            where c.id = captura_id
              and c.estado = 'aprobado'
        )
    );

create policy "Cada cuenta quita sus me gusta"
    on public.me_gusta
    for delete
    to authenticated
    using (usuario_id = (select auth.uid()));

-- Imágenes en Storage -------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('capturas', 'capturas', true, 1048576, array['image/webp', 'image/jpeg']);

create policy "Capturas: ver las propias o como moderador"
    on storage.objects
    for select
    to authenticated
    using (
        bucket_id = 'capturas'
        and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.es_moderador()))
    );

create policy "Capturas: subir a la carpeta propia"
    on storage.objects
    for insert
    to authenticated
    with check (
        bucket_id = 'capturas'
        and (storage.foldername(name))[1] = (select auth.uid())::text
    );

create policy "Capturas: borrar las propias o como moderador"
    on storage.objects
    for delete
    to authenticated
    using (
        bucket_id = 'capturas'
        and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.es_moderador()))
    );
