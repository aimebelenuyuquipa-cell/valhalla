# Plan de desarrollo de Valhalla

Este documento describe las funciones de Valhalla, la arquitectura con GitHub Pages y Supabase, el modelo de datos y el orden de trabajo. Es la guía del equipo de desarrollo para construir el sitio paso a paso y la referencia de todas las decisiones tomadas.

Valhalla es el espacio digital de una comunidad que comparte capturas de un videojuego y organiza eventos. Cualquier persona puede ver el contenido; para publicar, comentar, dar "me gusta" o sumarse a un evento hay que iniciar sesión.

## Cómo trabajar con este plan

El trabajo se reparte en dos planes que avanzan al mismo tiempo:

- **Configuración de cuentas:** la dueña del proyecto crea y configura las cuentas de GitHub, Supabase, Discord y Gmail siguiendo el [plan de configuración](PLAN-CONFIGURACION.md). Al terminar, invita al equipo a su proyecto de Supabase y le pasa la URL y la clave pública.
- **Desarrollo:** el equipo de desarrollo construye el sitio siguiendo este plan, con el proyecto de Supabase de la dueña del proyecto (ver [Un solo proyecto de Supabase](#un-solo-proyecto-de-supabase)).

### Indicaciones para quien implementa

Estas indicaciones valen para las personas del equipo y para cualquier agente de programación que trabaje con este plan:

- **Un paso a la vez.** Cada paso de una fase termina probado antes de empezar el siguiente.
- **Respeta las decisiones del plan.** Si algo no está definido, se consulta con la dueña del proyecto en lugar de inventarlo. Si una decisión parece un error, se explica el motivo y se decide en conjunto.
- **Sin herramientas nuevas sin consultar.** El sitio usa HTML, CSS y JavaScript sin frameworks ni paso de compilación, más `supabase-js`. No se agregan librerías, frameworks ni herramientas de build sin consultarlo antes.
- **Secretos fuera del repositorio.** La clave `service_role` de Supabase, el Client Secret de Discord, la contraseña de aplicación de Gmail y la contraseña de la base de datos nunca se escriben en el código ni en el repositorio.
- **No tocar la configuración de cuentas.** Los ajustes que hace la dueña del proyecto con el plan de configuración (proveedores de inicio de sesión, SMTP, URLs autorizadas, secretos de GitHub) no se cambian sin avisarle.
- **Código comentado en español.** Los comentarios explican el porqué de las partes que no son obvias.
- **Textos del sitio en español.** La interfaz usa español con tuteo ("Inicia sesión", "Elige una categoría"), igual que el contenido que ya existe.
- **Commits descriptivos en español,** directamente en la rama `main`.

## Funciones

| Función | Comportamiento |
|---|---|
| Cuentas | Inicio de sesión con Discord o con email (enlace mágico). Cada cuenta tiene un perfil con nombre de usuario, nombre visible, avatar y rol (`usuario`, `moderador` o `admin`). |
| Galería de capturas | Cada publicación tiene de una a cinco imágenes, título, categoría, descripción opcional, ubicación dentro del juego (opcional) y, opcionalmente, el evento pasado en el que se sacó. Las categorías son Divertido, Casual, Triste, Polémico, Conmovedor y Romántico. |
| Detalle de una captura | La tarjeta de la galería muestra la primera imagen. Al hacer clic se abre una ventana con todas las imágenes y los datos de la publicación. |
| Filtro de la galería | La galería se filtra por categoría y muestra las capturas más recientes primero, de a 12, con un botón **Cargar más**. |
| Me gusta | Cada usuario marca "me gusta" una sola vez por captura y puede desmarcarlo. La tarjeta muestra el total. |
| Eventos activos | Muro con los eventos aprobados que todavía no terminaron. Un evento dura un solo día y termina a la medianoche de su fecha, en hora de Buenos Aires (Argentina). Cada evento tiene título, fecha y hora, lugar, descripción, imagen de portada y organizador. |
| Me sumo | Botón para anotarse o bajarse de un evento, sin cupo. La tarjeta muestra la cantidad de personas inscritas y quiénes son. |
| Conversación del evento | Comentarios de usuarios con sesión iniciada. Cuando el evento pasa al historial, la conversación queda en solo lectura. |
| Historial de eventos | Los eventos que ya ocurrieron salen del muro y pasan a una lista de eventos pasados, con las capturas vinculadas a cada uno. |
| Moderación | Los eventos y las capturas nuevos quedan pendientes hasta que un moderador los aprueba o los rechaza, con un motivo, desde un panel del sitio. Los moderadores también pueden borrar eventos, capturas y comentarios. |
| Perfil | Página con el nombre, el avatar y lo que publicó cada usuario. En su propio perfil, el usuario ve el estado de sus publicaciones (pendiente, aprobada o rechazada, con el motivo del rechazo) y puede cambiar su nombre visible. |
| Edición | El autor edita o borra sus capturas y sus eventos. En una captura se editan el título, la categoría, la descripción, la ubicación y el evento; para cambiar las imágenes se borra la captura y se sube otra. Una publicación que se edita, aprobada o rechazada, vuelve a quedar pendiente hasta que un moderador la revisa otra vez. Al borrar un evento se borran también sus inscripciones y sus comentarios. |
| Contadores | La portada muestra la cantidad de eventos y de capturas aprobados. |

### Fuera del alcance

Estas funciones se descartaron y no forman parte del plan:

- Grupos, clanes o inscripción grupal.
- Comentarios en las capturas.
- Avisos por email o por Discord. Los avisos se ven solo en el perfil.
- Borrar o editar comentarios propios. Solo los moderadores borran comentarios.
- Cupo máximo en los eventos.
- Eventos de más de un día.
- Avisar a los inscritos cuando se borra un evento.
- Subir una foto de avatar. Las cuentas de Discord usan su avatar de Discord; las de email muestran la inicial del nombre, como en el diseño actual.
- Borrar la propia cuenta desde el sitio.

## Punto de partida

El repositorio contiene la maqueta estática del sitio:

- `index.html` tiene la portada, la galería con tres tarjetas de ejemplo, el muro con un evento de ejemplo y dos ventanas emergentes hechas con el atributo `popover` de HTML: **Subir nueva captura** y **Crea un evento**. Los formularios todavía no envían datos.
- `css/styles.css` contiene Bootstrap y los estilos base de la plantilla original. `css/home.css` contiene los estilos propios de Valhalla.
- `docs/PLAN-CONFIGURACION.md` es el plan con el que la dueña del proyecto configura las cuentas.
- `.github/workflows/supabase-keepalive.yml` es el workflow que mantiene activo el proyecto de Supabase (ver [Mantener activo el proyecto](#mantener-activo-el-proyecto)).

El contenido de ejemplo se reemplaza por datos de Supabase a medida que avanzan las fases. Para no perder el diseño, cada tarjeta de ejemplo se convierte en un elemento `<template>` que JavaScript copia y completa con los datos.

## Arquitectura

El sitio es estático y se publica en GitHub Pages. Toda la lógica de datos vive en Supabase:

```
Navegador (GitHub Pages)  ──supabase-js──►  Supabase
                                            ├─ Auth: Discord y email
                                            ├─ Postgres: tablas, RLS, funciones y triggers
                                            └─ Storage: imágenes de capturas y portadas
```

- **Sin paso de compilación.** Las páginas son HTML, CSS y módulos de JavaScript (`<script type="module">`). La librería `supabase-js` se importa desde un CDN, fijando la versión principal: `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm`.
- **Las reglas de negocio están en la base de datos.** Las políticas de Row Level Security (RLS) y los triggers deciden quién puede leer y escribir cada fila. Cualquiera puede modificar el JavaScript desde su navegador, así que toda validación que importe se repite en Postgres.
- **La clave pública va en el frontend.** El archivo `js/config.js` contiene la URL del proyecto y la clave pública (*anon* o *publishable*). Esa clave está pensada para el navegador: la seguridad la dan las políticas RLS. La clave `service_role` saltea RLS y nunca se guarda en el repositorio ni en el navegador.
- **Contenido de usuarios como texto.** Todo lo que escriben los usuarios (títulos, descripciones, comentarios, nombres) se muestra con `textContent`, nunca con `innerHTML`. Así, si alguien escribe código HTML o JavaScript en un comentario, se ve como texto y no se ejecuta.
- **Sin Edge Functions.** Las funciones de este plan no las necesitan.

### Estructura de archivos

```
index.html            Portada, galería, eventos activos e historial
perfil.html           Perfil de un usuario (perfil.html?u=NOMBRE_DE_USUARIO)
moderacion.html       Panel de moderación (solo moderadores y admins)
css/
js/
  config.js           URL de Supabase y clave pública
  supabase.js         Cliente de Supabase compartido
  auth.js             Inicio y cierre de sesión, sesión en la barra de navegación
  galeria.js          Listado, filtro, detalle, subida y "me gusta" de capturas
  eventos.js          Muro, historial, inscripción y comentarios
  imagenes.js         Compresión de imágenes antes de subirlas
  formato.js          Fechas en hora de Buenos Aires, tiempo relativo, avatares y categorías
  perfil.js           Datos del perfil, estado de las publicaciones propias y edición
  publicaciones.js    Borrado de eventos, capturas y comentarios, con sus archivos
  moderacion.js       Eventos y capturas pendientes
  contadores.js       Contadores de eventos y capturas aprobados en la portada
  ventanas.js         Foco del teclado al abrir y cerrar las ventanas emergentes
supabase/
  migrations/         Scripts SQL de tablas, políticas y triggers, en orden
  revision-seguridad.sql  Revisión de las reglas de acceso para el SQL Editor
docs/
```

Cada script de `supabase/migrations/` lleva un número al principio para indicar el orden, por ejemplo `0001_perfiles.sql` y `0003_eventos.sql`. Un script que ya se ejecutó en Supabase no se modifica: los cambios posteriores van en un script nuevo. Así se puede reconstruir la base de datos desde cero ejecutando los scripts en orden, y cada cambio queda registrado en el historial de Git.

### Probar en la computadora

Si se abre `index.html` con doble clic, el sitio no se conecta con Supabase, porque el navegador bloquea los módulos de JavaScript en archivos abiertos desde el disco (`file://`). Para probar el sitio se usa la extensión **Live Server** de Visual Studio Code, que lo sirve en `http://127.0.0.1:5500` y recarga la página con cada cambio. Esa dirección figura como URL de redirección autorizada en el proyecto de Supabase.

### Un solo proyecto de Supabase

El sitio usa un único proyecto de Supabase, el de la dueña del proyecto. Lo usan tanto el sitio publicado en GitHub Pages como las pruebas en Live Server. Para un proyecto de este tamaño, un segundo proyecto de pruebas duplicaría la configuración (Discord, correo, URLs autorizadas) sin una ventaja clara.

Como las pruebas se hacen sobre la base de datos real, hay que tener en cuenta lo siguiente:

- Las migraciones nuevas se aplican en cuanto están listas, y el sitio publicado las ve enseguida. Por eso cada migración agrega cosas sin romper lo que ya usa el sitio publicado: por ejemplo, una tabla nueva no molesta a una versión del sitio que todavía no la usa.
- El contenido de prueba (eventos, capturas, comentarios) se borra al terminar de probar. Mientras está pendiente de moderación, solo lo ven su autor y los moderadores, así que no aparece en el sitio público.
- Las pruebas de permisos que modifican datos se hacen dentro de una transacción que se deshace al final, para no dejar restos.

## Límites del plan gratuito de Supabase

| Recurso | Límite |
|---|---|
| Base de datos | 500 MB por proyecto |
| Almacenamiento de archivos | 1 GB |
| Transferencia (egress) | 5 GB por mes |
| Usuarios activos | 50.000 por mes |
| Proyectos | 2 activos |

Si el proyecto tiene muy poca actividad durante una semana, Supabase lo pausa. Para evitarlo, el workflow de GitHub Actions `.github/workflows/supabase-keepalive.yml` consulta la tabla `perfiles` una vez por día (ver [Mantener activo el proyecto](#mantener-activo-el-proyecto)).

El límite de 1 GB de almacenamiento es el que más condiciona el diseño. Por eso las imágenes se comprimen en el navegador antes de subirlas (ver [Imágenes](#imágenes)). La galería carga las capturas de a 12 para no gastar transferencia en imágenes que nadie mira.

## Modelo de datos

Todas las tablas usan `uuid` como clave primaria, salvo las tablas de relación, y registran `created_at`. Las tablas con contenido editable registran también `updated_at`.

### Tipos

| Tipo | Valores |
|---|---|
| `rol` | `usuario`, `moderador`, `admin` |
| `estado_moderacion` | `pendiente`, `aprobado`, `rechazado` |
| `categoria_captura` | `divertido`, `casual`, `triste`, `polemico`, `conmovedor`, `romantico` |

### Tablas

**`perfiles`**: un registro por cuenta. El `id` es el mismo que el de `auth.users`, la tabla de usuarios que administra Supabase Auth.

| Columna | Descripción |
|---|---|
| `id` | Referencia a `auth.users.id` |
| `nombre_usuario` | Único. Entre 3 y 20 caracteres: letras minúsculas, números y guion bajo. Se usa en la URL del perfil y no se cambia después de elegirlo. |
| `nombre_usuario_elegido` | `true` cuando el nombre de usuario ya es definitivo: desde el registro en las cuentas de Discord, y desde que la persona lo elige en las de email. |
| `nombre_visible` | Nombre que se muestra en las tarjetas. Hasta 40 caracteres. |
| `avatar_url` | Avatar de Discord. Vacío en las cuentas de email. |
| `rol` | `usuario` por defecto. Solo un admin lo cambia, desde el **Table Editor** de Supabase. |

**`eventos`**

| Columna | Descripción |
|---|---|
| `autor_id` | Organizador, referencia a `perfiles` |
| `titulo` | Hasta 80 caracteres |
| `descripcion` | Hasta 600 caracteres |
| `fecha_hora` | `timestamptz`. Al crear un evento, tiene que ser una fecha futura. |
| `lugar` | Hasta 120 caracteres |
| `portada_path` | Ruta de la imagen en Storage |
| `estado` | `estado_moderacion`, `pendiente` por defecto |
| `motivo_rechazo` | Texto opcional que escribe el moderador |
| `revisado_por`, `revisado_en` | Moderador y fecha de la revisión |

**`inscripciones`**: clave primaria compuesta por `evento_id` y `usuario_id`. La clave foránea a `eventos` usa `on delete cascade`, así que al borrar un evento se borran sus inscripciones.

**`comentarios`**: `evento_id`, `autor_id` y `texto` (hasta 500 caracteres). La clave foránea a `eventos` usa `on delete cascade`.

**`capturas`**

| Columna | Descripción |
|---|---|
| `autor_id` | Referencia a `perfiles` |
| `titulo` | Hasta 80 caracteres |
| `categoria` | `categoria_captura` |
| `descripcion` | Opcional, hasta 500 caracteres |
| `ubicacion` | Opcional, hasta 120 caracteres. Texto libre con el lugar dentro del juego. |
| `evento_id` | Opcional. Solo puede apuntar a un evento aprobado que ya terminó. La clave foránea usa `on delete set null`: si se borra el evento, la captura sigue publicada sin vínculo, porque pertenece a otro autor. |
| `estado`, `motivo_rechazo`, `revisado_por`, `revisado_en` | Igual que en `eventos` |

**`captura_imagenes`**: `captura_id`, `path` y `orden` (de 1 a 5). La clave foránea a `capturas` usa `on delete cascade`. La clave primaria es `(captura_id, orden)` y `orden` solo acepta valores de 1 a 5, así que una captura no puede tener más de cinco imágenes. No hace falta un trigger para eso.

**`me_gusta`**: clave primaria compuesta por `captura_id` y `usuario_id`. La clave foránea a `capturas` usa `on delete cascade`.

### Funciones y triggers

| Nombre | Propósito |
|---|---|
| `crear_perfil()` | Trigger sobre `auth.users`. Crea el perfil al registrarse llamando a `crear_perfil_de()`. |
| `crear_perfil_de(usuario)` | Crea el perfil de una cuenta. En las cuentas de Discord toma el nombre y el avatar de los datos que entrega Discord (`raw_user_meta_data`). Las cuentas de email reciben un nombre de usuario provisorio (`usuario_` y ocho caracteres del `id`) y el nombre visible "Nuevo miembro", y eligen los suyos la primera vez que inician sesión. La migración también la usa para crear los perfiles de las cuentas que ya existían. |
| `generar_nombre_usuario(base)` | Convierte un texto en un nombre de usuario válido y, si ya existe, le agrega un número al final. |
| `private.es_moderador()` | Devuelve `true` si el usuario actual tiene rol `moderador` o `admin`. Se declara `security definer` y con `set search_path = ''` para poder usarla dentro de las políticas de `perfiles` sin que la consulta se llame a sí misma. Está en el esquema `private`, que la API no publica, para que no se pueda llamar desde internet. |
| `proteger_perfil()` | Trigger en `perfiles`. Rechaza el cambio de `nombre_usuario` una vez elegido, marca `nombre_usuario_elegido` cuando se elige y actualiza `updated_at`. Los cambios desde el panel de Supabase no pasan por estas reglas, para que un admin pueda asignar roles y corregir datos. |
| `proteger_estado()` | Trigger en `eventos` y `capturas`. Si quien crea o edita no es moderador, fuerza `estado = 'pendiente'` y borra los datos de revisión. Así nadie aprueba su propio contenido, y una publicación editada vuelve a revisión. Las cuentas de moderador no pasan por esta regla, por eso el formulario de edición del perfil pide además `estado = 'pendiente'`: así lo que edita un moderador también vuelve a revisión. |
| `evento_activo(evento)` | Devuelve `true` si todavía no pasó la medianoche del día del evento, en la zona horaria `America/Argentina/Buenos_Aires`. La usan las políticas de inscripciones y comentarios. Como recibe una fila de `eventos` y está en el esquema `public`, el sitio la pide como si fuera una columna más (`select=*,evento_activo`) y la usa para separar el muro del historial. |

## Reglas de acceso (RLS)

RLS está activado en todas las tablas. Sin RLS, cualquiera que tenga la clave pública puede leer y modificar la tabla completa.

Además de las políticas, los permisos de columna limitan qué se puede modificar desde el sitio. Por ejemplo, en `perfiles` el rol `authenticated` solo tiene permiso de `update` sobre `nombre_usuario` y `nombre_visible`, así que nadie puede cambiarse el rol ni el avatar aunque la política le permita editar su fila.

| Tabla | Leer | Crear | Modificar | Borrar |
|---|---|---|---|---|
| `perfiles` | Todos | Solo el trigger | El propio usuario, solo `nombre_usuario` (si todavía no lo eligió) y `nombre_visible` | Nadie |
| `eventos` | Aprobados: todos. Pendientes y rechazados: el autor y los moderadores. | Usuario con sesión, como autor, con fecha futura | El autor y los moderadores | El autor y los moderadores |
| `inscripciones` | Todos | El propio usuario, en eventos aprobados y activos | — | El propio usuario |
| `comentarios` | Todos, en eventos aprobados | Usuario con sesión, como autor, en eventos aprobados y activos | Nadie | Moderadores |
| `capturas` | Igual que `eventos` | Usuario con sesión, como autor. Si tiene evento, el evento está aprobado y terminado. | El autor y los moderadores, con la misma condición sobre el evento | El autor y los moderadores |
| `captura_imagenes` | Igual que su captura | El autor de la captura, solo mientras está pendiente y con una ruta dentro de su carpeta | — | El autor de la captura y los moderadores |
| `me_gusta` | Todos | El propio usuario, en capturas aprobadas | — | El propio usuario |

## Imágenes

Las imágenes se guardan en dos buckets públicos de Supabase Storage:

| Bucket | Ruta |
|---|---|
| `capturas` | `USUARIO_ID/CAPTURA_ID/ORDEN.webp` |
| `portadas` | `USUARIO_ID/EVENTO_ID.webp` |

Los buckets aceptan archivos de hasta 1 MB en formato WEBP o JPEG. El límite lo aplica Supabase, así que vale aunque alguien saltee el formulario.

Las políticas de Storage permiten subir y borrar archivos solo dentro de la carpeta que coincide con el `id` del usuario. Los moderadores pueden borrar cualquier archivo.

Al crear un evento, el navegador genera el `id` del evento con `crypto.randomUUID()`, sube la portada con ese `id` en la ruta y después guarda el evento ya con su `portada_path`. Si el evento no se puede guardar, borra la portada que subió.

Las capturas siguen el mismo orden: el navegador genera el `id`, sube todas las imágenes, guarda la captura y por último guarda la lista de imágenes en `captura_imagenes`. Si algún paso falla, borra la captura y las imágenes que ya subió, para que no quede una captura sin imágenes. Además, la galería pide las capturas con `captura_imagenes!inner`, que deja afuera cualquier captura sin imágenes.

Antes de subir, `js/imagenes.js` dibuja cada imagen en un `canvas`, la reduce a un máximo de 1920 px de ancho y la exporta como WEBP con calidad 0.8. Si el navegador no sabe generar WEBP, la exporta como JPEG y la ruta termina en `.jpg`. Una captura de pantalla queda en unos 200 a 400 KB, lo que permite guardar varios miles de imágenes dentro de 1 GB. Si una imagen comprimida sigue pesando más de 1 MB, el formulario la rechaza con un mensaje.

> **Nota:** Como los buckets son públicos, la imagen de una captura pendiente es accesible para quien conozca su URL. La ruta incluye identificadores aleatorios y el sitio no la muestra hasta que se aprueba, así que el riesgo es bajo.

## Correo para el inicio de sesión

El inicio de sesión con email envía un enlace por correo. El servicio de correo incluido en Supabase envía como máximo 2 emails por hora y solo a los miembros del proyecto, así que no sirve para el sitio publicado. Por eso, Supabase envía los correos a través del servidor SMTP de una cuenta de Gmail creada para el proyecto. Google limita la cantidad de correos diarios de una cuenta personal; para una comunidad chica alcanza de sobra.

La dueña del proyecto configura la cuenta de Gmail, la conexión SMTP y las plantillas de correo en español con el [paso 9 del plan de configuración](PLAN-CONFIGURACION.md#paso-9-crear-el-correo-del-proyecto-y-conectarlo-con-supabase). La contraseña de aplicación de Gmail queda solo en Supabase.

Con SMTP propio, Supabase arranca con un límite de 30 emails por hora, que se ajusta en **Authentication > Rate Limits**.

## Mantener activo el proyecto

Si el proyecto de Supabase tiene muy poca actividad durante una semana, Supabase lo pausa. El workflow `.github/workflows/supabase-keepalive.yml` lo evita: corre todos los días y hace una consulta de lectura a la tabla `perfiles` con la clave pública. También se puede ejecutar a mano desde la pestaña **Actions** del repositorio, con el botón **Run workflow**.

El workflow usa los secretos `SUPABASE_URL` y `SUPABASE_PUBLIC_KEY`, que la dueña del proyecto carga en el [paso 4 del plan de configuración](PLAN-CONFIGURACION.md#paso-4-guardar-los-datos-de-supabase-en-github). Según el estado del proyecto, el resultado es distinto:

| Situación | Resultado |
|---|---|
| Los secretos no existen | Termina sin error y muestra un aviso. |
| La tabla `perfiles` todavía no existe | Termina sin error y muestra un aviso. |
| La tabla existe | Termina con el mensaje "Supabase respondió correctamente." |
| Supabase no responde o rechaza la clave | Falla, y GitHub avisa por email a la dueña del repositorio. |

> **Nota:** GitHub ejecuta los workflows programados solo desde la rama por defecto (`main`), así que el workflow empieza a correr cuando el archivo llega a `main`. Además, en un repositorio público, GitHub desactiva los workflows programados si el repositorio pasa 60 días sin actividad. Antes de un período largo sin trabajar en el proyecto, revisa en **Actions** que el workflow siga activo, y vuelve a activarlo si GitHub lo desactivó.

## Fases de trabajo

Cada fase termina con algo que funciona. El trabajo se hace directamente en la rama `main` y se prueba con Live Server antes de subirlo. Cada vez que se sube a `main`, GitHub Pages publica los cambios, así que solo se sube lo que ya funciona.

Para probar los permisos hacen falta al menos dos cuentas: una con rol `usuario` y otra con rol `moderador`. Con Gmail se pueden crear direcciones de prueba que llegan a la misma casilla agregando `+` y una palabra antes de la arroba, por ejemplo `nombre+prueba1@gmail.com`.

### Fase 0: preparar el entorno

1. Crear `js/config.js` con la URL y la clave pública del proyecto de Supabase que envía la dueña del proyecto.
2. Crear `js/supabase.js` con el cliente compartido y la carpeta `supabase/migrations/`.

**Listo cuando:** el sitio abre con Live Server y la consola del navegador muestra que el cliente de Supabase se conecta.

### Fase 1: cuentas y perfiles

1. Crear la tabla `perfiles`, el tipo `rol`, las funciones `crear_perfil()`, `private.es_moderador()` y `proteger_perfil()`, y los permisos de columna y las políticas de `perfiles`.
2. Incluir en la misma migración la creación de perfiles para los usuarios que ya existen en `auth.users`. Hay al menos uno: el usuario de Discord que la dueña del proyecto crea al probar el inicio de sesión en el [paso 6 del plan de configuración](PLAN-CONFIGURACION.md#paso-6-conectar-discord).
3. Reemplazar los enlaces **Iniciar sesión** por una ventana con dos opciones: **Continuar con Discord** y **Recibir un enlace por email**. El inicio de sesión vuelve a la misma página desde la que se pidió, así funciona igual en Live Server y en GitHub Pages.
4. Mostrar el avatar (o la inicial) y el nombre en la barra de navegación cuando hay sesión, con la opción de cerrarla.
5. Pedir el nombre de usuario a las cuentas de email en su primer inicio de sesión.
6. Asignar roles desde el **Table Editor** de Supabase: `admin` a la cuenta de la dueña del proyecto y `moderador` a una cuenta del equipo.

**Listo cuando:** una cuenta de Discord y una de email pueden entrar y salir, cada una tiene su fila en `perfiles` y un usuario común no puede cambiarse el rol. Después de pasar los cambios a `main`, el workflow **Mantener activo Supabase** termina con el mensaje "Supabase respondió correctamente."

### Fase 2: eventos y moderación de eventos

1. Crear el tipo `estado_moderacion`, las tablas `eventos`, `inscripciones` y `comentarios`, las funciones `proteger_estado()` y `evento_activo()`, el bucket `portadas` y todas sus políticas.
2. Conectar el formulario **Crea un evento**: comprimir la portada, subirla a Storage y guardar el evento como pendiente. Al terminar, mostrar un mensaje que explique que el evento se publica cuando un moderador lo aprueba.
3. Cargar el muro de eventos activos desde la base de datos, en lugar del contenido de ejemplo.
4. Agregar el botón **Me sumo** y la lista de inscritos. Sin sesión, el botón invita a iniciar sesión.
5. Conectar la conversación: listar los comentarios y permitir comentar con sesión iniciada.
6. Crear `moderacion.html` con la lista de eventos pendientes y las acciones **Aprobar** y **Rechazar**, esta última con un campo para el motivo. La página redirige a la portada si el usuario no es moderador. Esa redirección es solo por comodidad: lo que realmente impide que alguien apruebe sin permiso son las políticas RLS.
7. Mostrar el historial de eventos pasados.

**Listo cuando:** un usuario crea un evento, un moderador lo aprueba, el evento aparece en el muro, otros usuarios se suman y comentan, y después de la fecha pasa al historial con los comentarios en solo lectura. Para probar el paso al historial sin esperar, un moderador puede cambiar la fecha del evento desde el **Table Editor**.

### Fase 3: galería de capturas

1. Crear el tipo `categoria_captura`, las tablas `capturas`, `captura_imagenes` y `me_gusta`, el límite de cinco imágenes por captura, el bucket `capturas` y todas sus políticas.
2. Agregar al formulario **Subir nueva captura** los campos de ubicación y de evento. El campo de evento lista los eventos aprobados que ya terminaron.
3. Comprimir y subir hasta cinco imágenes, guardar la captura como pendiente y mostrar el mismo mensaje de aprobación que en los eventos. El botón **Publicar captura** se desactiva mientras se suben las imágenes.
4. Cargar la galería desde la base de datos, de a 12 capturas, con el botón **Cargar más**.
5. Reemplazar el filtro actual (**Galería** y **Eventos**) por un filtro de categorías.
6. Agregar la ventana de detalle con todas las imágenes de la captura.
7. Conectar el botón **♡** para marcar y desmarcar "me gusta".
8. Agregar las capturas pendientes al panel de moderación.
9. Mostrar en cada evento del historial las capturas vinculadas.

**Listo cuando:** una captura subida aparece en la galería después de aprobarse, se puede filtrar por categoría, se ven todas sus imágenes y el contador de "me gusta" cambia al marcarla.

> **Nota:** Las políticas dejan que quien sube una captura y los moderadores vean las pendientes. Por eso, toda consulta pública (la galería, las capturas de cada evento y la lista de eventos del formulario) filtra por `estado = 'aprobado'`. Si no lo hiciera, una cuenta de moderador vería en la galería contenido que el resto no ve.

### Fase 4: perfil y edición

1. Crear `perfil.html` con los datos del usuario y sus eventos y capturas aprobados. Los nombres de los autores en las tarjetas enlazan a su perfil.
2. En el perfil propio, mostrar también lo pendiente y lo rechazado, con el motivo del rechazo, y permitir cambiar el nombre visible.
3. Permitir editar y borrar capturas y eventos propios. Antes de borrar, pedir confirmación. Al borrar, eliminar también los archivos de Storage.
4. Permitir a los moderadores borrar eventos, capturas y comentarios desde el sitio.

**Listo cuando:** un usuario ve el estado de todo lo que publicó, puede editarlo (y lo editado vuelve a revisión) o borrarlo, y un moderador puede borrar contenido de otros.

> **Nota:** Al borrar, el sitio borra primero la fila y después los archivos de Storage. Si fallara al revés, la publicación quedaría con imágenes rotas; así, en el peor caso, queda un archivo sin usar. Un evento que ya terminó no se puede editar, porque la base exige una fecha futura, pero sí se puede borrar. Al cambiar la portada de un evento, la nueva se sube con otro nombre, para que el navegador no siga mostrando la vieja guardada en su caché, y la vieja se borra.

### Fase 5: portada y cierre

1. Mostrar en la portada los contadores de eventos y capturas aprobados.
2. Revisar la seguridad. Preparar un script para el **SQL Editor** que simula tres tipos de visitante (sin sesión, usuario común y moderador) e intenta leer publicaciones pendientes ajenas, aprobar el propio contenido, cambiarse el rol y borrar contenido ajeno. El script termina mostrando una tabla con cada intento y si quedó bloqueado. Todos los intentos tienen que quedar bloqueados, salvo los que corresponden al moderador.
3. Revisar la accesibilidad: textos alternativos en las imágenes, uso de las ventanas con el teclado y contraste de los colores.
4. Actualizar el `README.md` con una descripción del proyecto, la URL del sitio y cómo probarlo en una computadora.

**Listo cuando:** todas las funciones de la tabla [Funciones](#funciones) funcionan en el sitio publicado y la revisión de seguridad no encuentra accesos indebidos.

> **Nota:** La revisión de seguridad incluye también algunos intentos que tienen que estar permitidos, como leer un evento aprobado sin sesión o sumarse a un evento. Sirven de control: si una regla bloqueara todo por error, esos intentos lo mostrarían. Por eso cada fila compara lo esperado con lo que pasó, y la columna **ok** dice `sí` cuando coinciden.
>
> En la revisión de accesibilidad, los botones con estilo de Bootstrap no mostraban el foco del teclado, porque Bootstrap quita el contorno y los estilos del sitio reemplazan la sombra que lo sustituye. Una regla al final de `css/home.css` lo vuelve a mostrar. Cada página tiene además un enlace **Saltar al contenido**, que aparece con la primera pulsación de `Tab`.
>
> Las ventanas que el sitio abre desde JavaScript (el detalle de una captura y las de edición del perfil) no recibían el foco, porque el navegador solo lo mueve cuando la ventana se abre con un botón `popovertarget`. `js/ventanas.js` lleva el foco al primer control de cualquier ventana al abrirla y lo devuelve al elemento que la abrió al cerrarla.

## Conceptos clave

Estos enlaces llevan a la documentación oficial de cada tema:

- [Row Level Security (RLS)](https://supabase.com/docs/guides/database/postgres/row-level-security): reglas que deciden qué filas puede leer o modificar cada usuario.
- [Inicio de sesión con Discord](https://supabase.com/docs/guides/auth/social-login/auth-discord): cómo conectar una aplicación de Discord con Supabase Auth (OAuth).
- [Inicio de sesión con enlace mágico](https://supabase.com/docs/guides/auth/auth-email-passwordless): inicio de sesión por email sin contraseña.
- [SMTP propio en Supabase](https://supabase.com/docs/guides/auth/auth-smtp): cómo Supabase envía los correos con un servidor externo.
- [Storage](https://supabase.com/docs/guides/storage): almacenamiento de archivos en buckets.
- [Referencia de supabase-js](https://supabase.com/docs/reference/javascript): todas las funciones de la librería del navegador.
- [GitHub Pages](https://docs.github.com/pages): publicación de sitios estáticos desde un repositorio.
- [Elemento `<template>`](https://developer.mozilla.org/docs/Web/HTML/Element/template): moldes de HTML que JavaScript copia y completa.
- [Atributo `popover`](https://developer.mozilla.org/docs/Web/HTML/Global_attributes/popover): ventanas emergentes sin JavaScript, como las del sitio.
