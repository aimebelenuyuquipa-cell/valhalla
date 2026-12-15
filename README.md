# Valhalla

Valhalla es la página de la comunidad Valhalla. En ella, quienes forman parte de la comunidad organizan eventos y comparten capturas de lo que vivieron juntos.

El sitio está publicado en <https://aimebelenuyuquipa-cell.github.io/valhalla/>.

## Funciones

- **Inicio de sesión** con Discord o con un enlace por email. Cada cuenta elige un nombre de usuario y un nombre visible.
- **Eventos:** cualquier cuenta propone un evento con portada, fecha y lugar. Los eventos activos admiten inscripciones ("Me sumo") y comentarios. Los eventos terminados pasan al historial.
- **Galería de capturas:** cualquier cuenta sube hasta cinco imágenes por captura, con categoría y, si quiere, el evento en el que se tomó. Las capturas reciben "me gusta".
- **Moderación:** cada evento y cada captura nuevos o editados quedan pendientes hasta que una cuenta moderadora los aprueba o los rechaza con un motivo.
- **Perfiles:** cada cuenta tiene una página con lo que publicó. En su propio perfil, cada persona ve el estado de sus publicaciones y puede editarlas o borrarlas.

## Cómo está hecho

El sitio es HTML, CSS y JavaScript sin paso de compilación, publicado con GitHub Pages. Los datos, las cuentas y las imágenes están en [Supabase](https://supabase.com/): una base de datos PostgreSQL con reglas de acceso por fila (RLS), Supabase Auth y Supabase Storage. El navegador se conecta a Supabase con [supabase-js](https://supabase.com/docs/reference/javascript), que se carga desde un CDN.

```text
index.html, perfil.html, moderacion.html   Páginas del sitio
css/                                       Estilos
js/                                        Un módulo por sección del sitio
supabase/migrations/                       Scripts que construyen la base de datos
supabase/revision-seguridad.sql            Revisión de las reglas de acceso
docs/                                      Plan de desarrollo y configuración
```

El [plan de desarrollo](docs/PLAN.md) describe el modelo de datos, las reglas de acceso y las decisiones del proyecto. La [guía de configuración](docs/PLAN-CONFIGURACION.md) explica cómo preparar Supabase, Discord y el correo.

## Probar el sitio en la computadora

Si abres `index.html` con doble clic, el sitio no se conecta con Supabase, porque el navegador bloquea los módulos de JavaScript en archivos abiertos desde el disco. Para probarlo, sírvelo con un servidor local en el puerto 5500, que es la dirección autorizada para volver después del inicio de sesión.

Para servir el sitio con Visual Studio Code, sigue estos pasos:

1. Instala la extensión **Live Server**.
2. Abre la carpeta del proyecto en Visual Studio Code.
3. Haz clic derecho en `index.html` y elige **Open with Live Server**. El navegador abre el sitio en `http://127.0.0.1:5500/index.html`.

Si tienes Python, puedes servir el sitio desde la carpeta del proyecto con este comando:

```bash
python -m http.server 5500 --bind 127.0.0.1
```

Después abre `http://127.0.0.1:5500/index.html` en el navegador.

> **Importante:** el sitio en la computadora usa el mismo proyecto de Supabase que el sitio publicado. Lo que crees, edites o borres durante las pruebas aparece en el sitio publicado. Usa títulos que se reconozcan como prueba y borra el contenido al terminar.

## Revisar la seguridad

El script [`supabase/revision-seguridad.sql`](supabase/revision-seguridad.sql) comprueba que las reglas de acceso de la base de datos funcionan. Simula tres tipos de visitante (sin sesión, usuario común y moderador) e intenta, entre otras cosas, leer publicaciones pendientes ajenas, aprobar el propio contenido, cambiarse el rol y borrar contenido ajeno.

Para ejecutar la revisión, sigue estos pasos:

1. Abre el proyecto en Supabase y entra en **SQL Editor**.
2. Pega el contenido completo de `supabase/revision-seguridad.sql` y haz clic en **Run**. El resultado es una tabla con cada intento, lo esperado y lo que pasó.
3. Revisa la columna **ok**. Si alguna fila dice `NO`, una regla de acceso no funciona como se espera.

El script no cambia la base de datos: crea cuentas y publicaciones de prueba y las deshace al terminar.

Conviene repetir la revisión después de aplicar un script nuevo de `supabase/migrations/`.
