# Migraciones de la base de datos

Esta carpeta contiene los scripts SQL que construyen la base de datos de Valhalla: tipos, tablas, funciones, triggers, políticas RLS y buckets de Storage.

## Convenciones

- Cada script empieza con un número de cuatro cifras que indica el orden, seguido de una descripción: `0001_perfiles.sql`, `0003_eventos.sql`.
- Un script que ya se ejecutó en algún proyecto no se modifica. Los cambios posteriores van en un script nuevo.
- Cada script empieza con un comentario que explica qué cambia en el sitio.
- Las funciones que solo usa la base de datos (en políticas o triggers) van en el esquema `private` o no tienen permiso de ejecución para `anon` y `authenticated`. Todo lo que está en el esquema `public` se puede llamar desde internet en `/rest/v1/rpc/NOMBRE`.

## Aplicar un script

Para aplicar un script en un proyecto de Supabase, sigue estos pasos:

1. Abre el proyecto en Supabase y entra en **SQL Editor**.
2. Pega el contenido completo del script y haz clic en **Run**.
3. Repite con el script siguiente, en orden.

Si tu agente tiene conectado el MCP de Supabase, puede aplicar el script con la herramienta `apply_migration`, usando el mismo nombre del archivo sin la extensión. Después de aplicar, revisa los avisos de **Advisors > Security Advisor** (o la herramienta `get_advisors`).

Hay un solo proyecto de Supabase, que usan el sitio publicado y las pruebas en la computadora. Un script nuevo agrega cosas sin romper lo que usa el sitio publicado (ver "Un solo proyecto de Supabase" en [el plan de desarrollo](../../docs/PLAN.md#un-solo-proyecto-de-supabase)).
