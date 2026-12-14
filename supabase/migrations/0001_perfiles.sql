-- 0001_perfiles.sql
-- Crea el perfil público de cada cuenta (nombre de usuario, nombre visible, avatar y rol),
-- lo genera solo al registrarse y define quién puede leerlo y modificarlo.

-- Roles ---------------------------------------------------------------------------------

create type public.rol as enum ('usuario', 'moderador', 'admin');

-- Tabla de perfiles ---------------------------------------------------------------------

create table public.perfiles (
    id uuid primary key references auth.users (id) on delete cascade,
    nombre_usuario text not null unique
        constraint perfiles_nombre_usuario_formato check (nombre_usuario ~ '^[a-z0-9_]{3,20}$'),
    -- Las cuentas de email reciben un nombre provisorio; cuando la persona elige el suyo,
    -- este campo pasa a true y el nombre ya no se puede cambiar.
    nombre_usuario_elegido boolean not null default false,
    nombre_visible text not null
        constraint perfiles_nombre_visible_largo check (char_length(btrim(nombre_visible)) between 1 and 40),
    avatar_url text,
    rol public.rol not null default 'usuario',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

comment on table public.perfiles is 'Perfil público de cada cuenta de Valhalla.';

-- Funciones auxiliares ------------------------------------------------------------------

-- Devuelve true si quien hace la consulta es moderador o admin. Es security definer para
-- poder leer perfiles desde las políticas sin que la política se evalúe a sí misma.
create function public.es_moderador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.perfiles
        where id = (select auth.uid())
          and rol in ('moderador', 'admin')
    );
$$;

-- Convierte un texto en un nombre de usuario válido y libre: minúsculas, números y guion
-- bajo, entre 3 y 20 caracteres. Si el nombre ya existe, le agrega un número al final.
create function public.generar_nombre_usuario(base text)
returns text
language plpgsql
set search_path = ''
as $$
declare
    limpio text;
    candidato text;
    sufijo integer := 1;
begin
    limpio := left(regexp_replace(lower(coalesce(base, '')), '[^a-z0-9_]', '_', 'g'), 16);
    if char_length(limpio) < 3 then
        limpio := 'usuario';
    end if;

    candidato := limpio;
    while exists (select 1 from public.perfiles where nombre_usuario = candidato) loop
        sufijo := sufijo + 1;
        candidato := limpio || sufijo;
    end loop;

    return candidato;
end;
$$;

-- Crea el perfil de una cuenta. Las cuentas de Discord usan el nombre y el avatar que
-- entrega Discord; las de email reciben un nombre provisorio que la persona reemplaza
-- la primera vez que inicia sesión.
create function public.crear_perfil_de(usuario auth.users)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    datos jsonb := coalesce(usuario.raw_user_meta_data, '{}'::jsonb);
    es_discord boolean := coalesce(usuario.raw_app_meta_data ->> 'provider', '') = 'discord';
    usuario_discord text;
begin
    if es_discord then
        -- Discord entrega el nombre de usuario en name, con la forma "nombre#0", y el nombre
        -- para mostrar en custom_claims.global_name. full_name queda como respaldo.
        usuario_discord := coalesce(nullif(split_part(datos ->> 'name', '#', 1), ''), datos ->> 'full_name');

        insert into public.perfiles (id, nombre_usuario, nombre_usuario_elegido, nombre_visible, avatar_url)
        values (
            usuario.id,
            public.generar_nombre_usuario(usuario_discord),
            true,
            left(coalesce(nullif(btrim(datos -> 'custom_claims' ->> 'global_name'), ''),
                          nullif(btrim(datos ->> 'full_name'), ''),
                          nullif(btrim(usuario_discord), ''),
                          'Miembro de Valhalla'), 40),
            datos ->> 'avatar_url'
        );
    else
        insert into public.perfiles (id, nombre_usuario, nombre_usuario_elegido, nombre_visible)
        values (
            usuario.id,
            public.generar_nombre_usuario('usuario_' || left(replace(usuario.id::text, '-', ''), 8)),
            false,
            'Nuevo miembro'
        );
    end if;
end;
$$;

-- Trigger: crea el perfil cada vez que se registra una cuenta nueva.
create function public.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    perform public.crear_perfil_de(new);
    return new;
end;
$$;

create trigger al_crear_usuario
    after insert on auth.users
    for each row execute function public.crear_perfil();

-- Trigger: protege los datos del perfil cuando lo edita su dueño desde el sitio.
-- Los permisos de columna (más abajo) ya impiden cambiar el rol y el avatar; este trigger
-- impide cambiar un nombre de usuario ya elegido y lleva la fecha de actualización.
create function public.proteger_perfil()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    -- Los cambios desde el panel de Supabase (Table Editor o SQL Editor) no pasan por
    -- estas reglas: así un admin puede asignar roles o corregir datos.
    if current_user in ('anon', 'authenticated') then
        if new.nombre_usuario is distinct from old.nombre_usuario then
            if old.nombre_usuario_elegido then
                raise exception 'El nombre de usuario ya fue elegido y no se puede cambiar.'
                    using errcode = 'check_violation';
            end if;
            new.nombre_usuario_elegido := true;
        else
            new.nombre_usuario_elegido := old.nombre_usuario_elegido;
        end if;
    end if;

    new.updated_at := now();
    return new;
end;
$$;

create trigger al_editar_perfil
    before update on public.perfiles
    for each row execute function public.proteger_perfil();

-- Permisos ------------------------------------------------------------------------------

-- Las funciones internas no se pueden llamar desde el sitio. Las funciones de trigger no
-- necesitan esta línea: Postgres no permite llamarlas fuera de un trigger.
revoke execute on function public.generar_nombre_usuario(text) from public, anon, authenticated;
revoke execute on function public.crear_perfil_de(auth.users) from public, anon, authenticated;

-- Desde el sitio, cualquiera puede leer los perfiles, y una cuenta con sesión iniciada solo
-- puede modificar su nombre de usuario y su nombre visible.
revoke all on table public.perfiles from anon, authenticated;
grant select on table public.perfiles to anon, authenticated;
grant update (nombre_usuario, nombre_visible) on table public.perfiles to authenticated;

-- Reglas de acceso (RLS) ----------------------------------------------------------------

alter table public.perfiles enable row level security;

create policy "Todos pueden ver los perfiles"
    on public.perfiles
    for select
    to anon, authenticated
    using (true);

create policy "Cada cuenta edita su propio perfil"
    on public.perfiles
    for update
    to authenticated
    using (id = (select auth.uid()))
    with check (id = (select auth.uid()));

-- Cuentas existentes --------------------------------------------------------------------

-- Crea el perfil de las cuentas que se registraron antes de esta migración, por ejemplo
-- la cuenta de Discord con la que se probó el inicio de sesión al configurar el proyecto.
select public.crear_perfil_de(u)
from auth.users as u
where not exists (select 1 from public.perfiles as p where p.id = u.id);
