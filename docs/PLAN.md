# Plan de desarrollo de Valhalla

Este documento describe las funciones de Valhalla, la arquitectura con GitHub Pages y Supabase, el modelo de datos y el orden de trabajo. Es la guía para construir el sitio paso a paso con la ayuda de un agente de programación (GitHub Copilot) y la referencia de todas las decisiones tomadas.

Valhalla es el espacio digital de una comunidad que comparte capturas de un videojuego y organiza eventos. Cualquier persona puede ver el contenido; para publicar, comentar, dar "me gusta" o sumarse a un evento hay que iniciar sesión.

## Cómo trabajar con este plan

El agente de programación (GitHub Copilot) hace el trabajo técnico: escribe el código, prepara la base de datos y resuelve los errores. La persona que lleva el proyecto no necesita saber programar. Su papel es decidir, probar que el sitio hace lo que tiene que hacer y entender en líneas generales qué construye el agente y por qué.

Para empezar una sesión de trabajo con el agente, pídele que lea este archivo y dile en qué fase y en qué paso estás. Por ejemplo: "Lee `docs/PLAN.md`. Vamos a hacer el paso 2 de la Fase 1."

### Indicaciones para el agente

Estas indicaciones son para el agente que implementa el plan. La persona con la que trabajas no tiene formación técnica: no le pidas que revise ni apruebe código o SQL. Lo que sí necesita es saber qué estás haciendo y por qué, en palabras simples.

- **Cuenta qué vas a hacer y por qué.** Antes de cada paso, explica en dos o tres oraciones, sin jerga, qué vas a construir y para qué sirve en el sitio. Por ejemplo: "Voy a crear la lista donde se guardan los eventos y las reglas que deciden quién puede verlos. Así, un evento que todavía no aprobó un moderador no aparece para el resto de la comunidad."
- **Traduce los términos técnicos.** Si tienes que nombrar algo técnico (una tabla, una política, un trigger, un bucket), di primero qué es con una comparación de la vida cotidiana. No des clases de programación ni muestres el código salvo que te lo pidan.
- **Un paso a la vez.** Trabaja solo en el paso pedido. Al terminarlo, espera a que la persona confirme que lo probó y que funciona antes de seguir.
- **Guía los pasos en los paneles.** Los pasos en Supabase, Discord, Google y GitHub los hace la persona, porque el agente no tiene acceso a esos paneles. Dale el recorrido exacto de menús, botón por botón, y explica en una oración para qué sirve cada cosa que cambia.
- **Base de datos sin tecnicismos.** Escribe los scripts SQL en `supabase/migrations/`. Para ejecutarlos, indica a la persona que abra el **SQL Editor** de Supabase, pegue el contenido del archivo y haga clic en **Run**. Antes, explica en una oración qué cambia en el sitio con ese script, y después dile qué resultado tiene que ver.
- **Código comentado.** Agrega comentarios en español que expliquen el porqué de las partes que no son obvias, para quien mantenga el proyecto en el futuro.
- **Pruebas que cualquiera puede hacer.** Al final de cada paso, explica cómo comprobar que funciona desde el navegador, como lo haría un usuario del sitio: qué página abrir, qué hacer y qué tiene que pasar. Si algo falla, cuenta en palabras simples qué salió mal y cómo lo vas a resolver.
- **Git a cargo del agente.** Haz los commits con mensajes descriptivos en español y avisa cuándo los subes. Explica qué es un pull request la primera vez que haga falta uno.
- **Resumen al final.** Al cerrar cada paso, resume en dos o tres líneas qué cambió en el sitio. Al cerrar cada fase, cuenta qué puede hacer ahora un usuario que antes no podía.
- **Respeta las decisiones del plan.** Si algo no está definido en este documento, pregunta en lugar de inventar, con opciones concretas y sus consecuencias para el sitio, no para el código. Si una decisión del plan parece un error, explica el motivo y deja que la persona decida.
- **Sin herramientas nuevas sin preguntar.** El sitio usa HTML, CSS y JavaScript sin frameworks ni paso de compilación, más `supabase-js`. No agregues librerías, frameworks ni herramientas de build sin consultarlo antes.
- **Secretos fuera del repositorio.** La clave `service_role` de Supabase, el Client Secret de Discord y la contraseña de aplicación de Gmail nunca se escriben en el código ni en el repositorio. Solo se cargan en los paneles de Supabase o de GitHub.
- **Textos del sitio en español.** La interfaz usa español con tuteo ("Inicia sesión", "Elige una categoría"), igual que el contenido que ya existe.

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
- `docs/bosquejos/` contiene los bocetos a mano del diseño.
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
  perfil.js
  moderacion.js
supabase/
  migrations/         Scripts SQL de tablas, políticas y triggers, en orden
docs/
```

Cada script de `supabase/migrations/` lleva un número al principio para indicar el orden, por ejemplo `0001_perfiles.sql` y `0002_eventos.sql`. Un script que ya se ejecutó en Supabase no se modifica: los cambios posteriores van en un script nuevo. Así se puede reconstruir la base de datos desde cero ejecutando los scripts en orden, y cada cambio queda registrado en el historial de Git.

### Probar en tu computadora

Si abres `index.html` con doble clic, el sitio no se conecta con Supabase, porque el navegador bloquea esa conexión en archivos abiertos de esa forma. Para ver el sitio funcionando en tu computadora se usa la extensión **Live Server** de Visual Studio Code: con un clic en **Go Live** abre el sitio en `http://127.0.0.1:5500` y lo actualiza solo cada vez que el agente guarda un cambio. La primera vez, el agente explica cómo instalarla.

Para que el inicio de sesión funcione también en tu computadora, esa dirección se agrega como URL de redirección permitida en Supabase (ver la [Fase 0](#fase-0-preparar-el-entorno)).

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

**`captura_imagenes`**: `captura_id`, `path` y `orden` (de 1 a 5). La clave foránea a `capturas` usa `on delete cascade`. Un trigger impide más de cinco imágenes por captura.

**`me_gusta`**: clave primaria compuesta por `captura_id` y `usuario_id`. La clave foránea a `capturas` usa `on delete cascade`.

### Funciones y triggers

| Nombre | Propósito |
|---|---|
| `crear_perfil()` | Trigger sobre `auth.users`. Crea el perfil al registrarse. En las cuentas de Discord toma el nombre y el avatar de los datos que entrega Discord (`raw_user_meta_data`). Si el nombre de usuario ya existe, le agrega un número al final. Las cuentas de email reciben un nombre de usuario provisorio y lo eligen la primera vez que inician sesión. |
| `es_moderador()` | Devuelve `true` si el usuario actual tiene rol `moderador` o `admin`. Se declara `security definer` y con `set search_path = ''` para poder usarla dentro de las políticas de `perfiles` sin que la consulta se llame a sí misma. |
| `proteger_perfil()` | Trigger en `perfiles`. Rechaza el cambio de `rol` si quien edita no es admin, y el cambio de `nombre_usuario` una vez elegido. |
| `proteger_estado()` | Trigger en `eventos` y `capturas`. Si quien crea o edita no es moderador, fuerza `estado = 'pendiente'` y borra los datos de revisión. Así nadie aprueba su propio contenido, y una publicación editada vuelve a revisión. |
| `evento_activo(evento)` | Devuelve `true` si todavía no pasó la medianoche del día del evento, en la zona horaria `America/Argentina/Buenos_Aires`. La usan las políticas de inscripciones y comentarios, y la consulta del muro. |

## Reglas de acceso (RLS)

RLS está activado en todas las tablas. Sin RLS, cualquiera que tenga la clave pública puede leer y modificar la tabla completa.

| Tabla | Leer | Crear | Modificar | Borrar |
|---|---|---|---|---|
| `perfiles` | Todos | Solo el trigger | El propio usuario, sin cambiar `rol` ni un `nombre_usuario` ya elegido | Nadie |
| `eventos` | Aprobados: todos. Pendientes y rechazados: el autor y los moderadores. | Usuario con sesión, como autor, con fecha futura | El autor y los moderadores | El autor y los moderadores |
| `inscripciones` | Todos | El propio usuario, en eventos aprobados y activos | — | El propio usuario |
| `comentarios` | Todos, en eventos aprobados | Usuario con sesión, como autor, en eventos aprobados y activos | Nadie | Moderadores |
| `capturas` | Igual que `eventos` | Usuario con sesión, como autor. Si tiene evento, el evento está aprobado y terminado. | El autor y los moderadores, con la misma condición sobre el evento | El autor y los moderadores |
| `captura_imagenes` | Igual que su captura | El autor de la captura | — | El autor de la captura y los moderadores |
| `me_gusta` | Todos | El propio usuario, en capturas aprobadas | — | El propio usuario |

## Imágenes

Las imágenes se guardan en dos buckets públicos de Supabase Storage:

| Bucket | Ruta |
|---|---|
| `capturas` | `USUARIO_ID/CAPTURA_ID/ORDEN.webp` |
| `portadas` | `USUARIO_ID/EVENTO_ID.webp` |

Las políticas de Storage permiten subir y borrar archivos solo dentro de la carpeta que coincide con el `id` del usuario. Los moderadores pueden borrar cualquier archivo.

Antes de subir, `js/imagenes.js` dibuja cada imagen en un `canvas`, la reduce a un máximo de 1920 px de ancho y la exporta como WEBP con calidad 0.8. Una captura de pantalla queda en unos 200 a 400 KB, lo que permite guardar varios miles de imágenes dentro de 1 GB. Si una imagen comprimida sigue pesando más de 1 MB, el formulario la rechaza con un mensaje.

> **Nota:** Como los buckets son públicos, la imagen de una captura pendiente es accesible para quien conozca su URL. La ruta incluye identificadores aleatorios y el sitio no la muestra hasta que se aprueba, así que el riesgo es bajo.

## Correo para el inicio de sesión

El inicio de sesión con email envía un enlace por correo. El servicio de correo incluido en Supabase envía como máximo 2 emails por hora y solo a los miembros del equipo del proyecto, así que no sirve para el sitio publicado. Por eso Supabase envía los correos a través del servidor SMTP de una cuenta de Gmail creada para el proyecto.

Google limita la cantidad de correos diarios de una cuenta personal. Para una comunidad chica alcanza de sobra.

Para conectar Gmail con Supabase, sigue estos pasos:

1. Crea una cuenta de Gmail exclusiva para el proyecto, por ejemplo `valhalla.comunidad@gmail.com`. No uses una cuenta personal: Supabase va a enviar correos en su nombre.
2. En esa cuenta, activa la **Verificación en dos pasos** desde **Cuenta de Google > Seguridad**. Las contraseñas de aplicación solo existen con la verificación en dos pasos activada.
3. Crea una contraseña de aplicación llamada "Supabase" (ver [Iniciar sesión con contraseñas de aplicación](https://support.google.com/accounts/answer/185833)). Google muestra una contraseña de 16 letras una sola vez. Cópiala sin los espacios.
4. En Supabase, abre **Authentication > Emails > SMTP Settings**, activa **Enable Custom SMTP** y completa los campos:

   | Campo | Valor |
   |---|---|
   | Sender email | La dirección de Gmail del proyecto |
   | Sender name | `Valhalla` |
   | Host | `smtp.gmail.com` |
   | Port number | `465` |
   | Username | La dirección de Gmail del proyecto |
   | Password | La contraseña de aplicación del paso 3 |

5. En **Authentication > Emails > Templates**, traduce al español la plantilla **Magic Link**, que es el correo con el enlace para iniciar sesión.
6. En **Authentication > Rate Limits**, revisa el límite de emails por hora. Con SMTP propio, el límite inicial es de 30 por hora.

Para comprobar que funciona, inicia sesión con email desde el sitio y revisa que el correo llegue desde la cuenta del proyecto. Si no llega, revisa la carpeta de spam y los registros en **Logs > Auth** de Supabase.

> **Nota:** La contraseña de aplicación permite enviar correo desde la cuenta del proyecto. Solo se guarda en Supabase. Si se filtra, bórrala desde la cuenta de Google y crea otra.

## Mantener activo el proyecto

El workflow `.github/workflows/supabase-keepalive.yml` corre todos los días y hace una consulta de lectura a la tabla `perfiles` con la clave pública. También se puede ejecutar a mano desde la pestaña **Actions** del repositorio.

Para activarlo, sigue estos pasos después de crear la tabla `perfiles` en la [Fase 1](#fase-1-cuentas-y-perfiles):

1. En GitHub, abre **Settings > Secrets and variables > Actions** del repositorio.
2. Crea el secreto `SUPABASE_URL` con la URL del proyecto, por ejemplo `https://PROYECTO.supabase.co`.
3. Crea el secreto `SUPABASE_PUBLIC_KEY` con la clave pública, la misma de `js/config.js`.
4. En **Actions**, abre **Mantener activo Supabase** y haz clic en **Run workflow**. La ejecución termina con el mensaje "Supabase respondió correctamente."

Reemplaza `PROYECTO` por el identificador del proyecto de Supabase.

Mientras los secretos no existen, el workflow termina sin error y muestra un aviso.

> **Nota:** GitHub ejecuta los workflows programados solo desde la rama por defecto (`main`), así que el workflow empieza a correr cuando el archivo llega a `main`. Además, en un repositorio público, GitHub desactiva los workflows programados si el repositorio pasa 60 días sin actividad. Antes de un período largo sin trabajar en el proyecto, revisa en **Actions** que el workflow siga activo, y vuelve a activarlo si GitHub lo desactivó.

## Fases de trabajo

Cada fase termina con algo que funciona. El trabajo se hace en la rama `agenteTest` y se prueba en tu computadora con Live Server. Al terminar cada fase, se abre un pull request de `agenteTest` hacia `main`; al aprobarlo, GitHub Pages publica los cambios.

En cada fase, los pasos que se hacen en los paneles de Supabase, Discord, Google o GitHub los hace la persona, con la guía del agente. El resto (código, scripts de base de datos y commits) lo hace el agente.

Para probar los permisos hacen falta al menos dos cuentas: una con rol `usuario` y otra con rol `moderador`. Con Gmail puedes crear direcciones de prueba que llegan a la misma casilla agregando `+` y una palabra antes de la arroba, por ejemplo `valhalla.comunidad+prueba1@gmail.com`.

### Fase 0: preparar el entorno

1. Crear el proyecto en Supabase. Elegir la región más cercana a la comunidad y guardar la contraseña de la base de datos en un lugar seguro.
2. Activar GitHub Pages desde la rama `main`, carpeta raíz (**Settings > Pages**). La URL del sitio es `https://aimebelenuyuquipa-cell.github.io/valhalla/`.
3. En Supabase, en **Authentication > URL Configuration**, cargar la URL del sitio como **Site URL**. En **Redirect URLs**, agregar `https://aimebelenuyuquipa-cell.github.io/valhalla/**` y `http://127.0.0.1:5500/**`. Los dos asteriscos permiten volver a cualquier página del sitio, por ejemplo a `perfil.html`.
4. Crear una aplicación en el Discord Developer Portal. En **OAuth2 > Redirects**, agregar `https://PROYECTO.supabase.co/auth/v1/callback`. Después, en Supabase, activar el proveedor Discord en **Authentication > Sign In / Providers** con el Client ID y el Client Secret de la aplicación.
5. Conectar Gmail con Supabase (ver [Correo para el inicio de sesión](#correo-para-el-inicio-de-sesión)).
6. Crear `js/config.js` con la URL y la clave pública, `js/supabase.js` con el cliente compartido, y la carpeta `supabase/migrations/`.

Reemplaza `PROYECTO` por el identificador del proyecto de Supabase, que aparece en la URL del proyecto.

**Listo cuando:** el sitio abre con Live Server y el agente confirma que se conecta con Supabase. Para comprobarlo, el agente indica cómo abrir la consola del navegador (`F12`) y qué mensaje buscar.

### Fase 1: cuentas y perfiles

1. Crear la tabla `perfiles`, el tipo `rol`, las funciones `crear_perfil()`, `es_moderador()` y `proteger_perfil()`, y las políticas de `perfiles`.
2. Cargar los secretos del workflow que mantiene activo el proyecto (ver [Mantener activo el proyecto](#mantener-activo-el-proyecto)).
3. Reemplazar los enlaces **Iniciar sesión** por una ventana con dos opciones: **Continuar con Discord** y **Recibir un enlace por email**. El inicio de sesión vuelve a la misma página desde la que se pidió, así funciona igual en Live Server y en GitHub Pages.
4. Mostrar el avatar (o la inicial) y el nombre en la barra de navegación cuando hay sesión, con la opción de cerrarla.
5. Pedir el nombre de usuario a las cuentas de email en su primer inicio de sesión.
6. Asignar el rol `admin` a la cuenta principal desde el **Table Editor** de Supabase, y el rol `moderador` a una cuenta de prueba.

**Listo cuando:** una cuenta de Discord y una de email pueden entrar y salir, cada una tiene su fila en `perfiles`, un usuario común no puede cambiarse el rol, y el workflow **Mantener activo Supabase** termina con éxito.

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

1. Crear el tipo `categoria_captura`, las tablas `capturas`, `captura_imagenes` y `me_gusta`, el trigger que limita las imágenes a cinco, el bucket `capturas` y todas sus políticas.
2. Agregar al formulario **Subir nueva captura** los campos de ubicación y de evento. El campo de evento lista los eventos aprobados que ya terminaron.
3. Comprimir y subir hasta cinco imágenes, guardar la captura como pendiente y mostrar el mismo mensaje de aprobación que en los eventos. El botón **Publicar captura** se desactiva mientras se suben las imágenes.
4. Cargar la galería desde la base de datos, de a 12 capturas, con el botón **Cargar más**.
5. Reemplazar el filtro actual (**Galería** y **Eventos**) por un filtro de categorías.
6. Agregar la ventana de detalle con todas las imágenes de la captura.
7. Conectar el botón **♡** para marcar y desmarcar "me gusta".
8. Agregar las capturas pendientes al panel de moderación.
9. Mostrar en cada evento del historial las capturas vinculadas.

**Listo cuando:** una captura subida aparece en la galería después de aprobarse, se puede filtrar por categoría, se ven todas sus imágenes y el contador de "me gusta" cambia al marcarla.

### Fase 4: perfil y edición

1. Crear `perfil.html` con los datos del usuario y sus eventos y capturas aprobados. Los nombres de los autores en las tarjetas enlazan a su perfil.
2. En el perfil propio, mostrar también lo pendiente y lo rechazado, con el motivo del rechazo, y permitir cambiar el nombre visible.
3. Permitir editar y borrar capturas y eventos propios. Antes de borrar, pedir confirmación. Al borrar, eliminar también los archivos de Storage.
4. Permitir a los moderadores borrar eventos, capturas y comentarios desde el sitio.

**Listo cuando:** un usuario ve el estado de todo lo que publicó, puede editarlo (y lo editado vuelve a revisión) o borrarlo, y un moderador puede borrar contenido de otros.

### Fase 5: portada y cierre

1. Mostrar en la portada los contadores de eventos y capturas aprobados.
2. Revisar la seguridad. El agente prepara un script para el **SQL Editor** que simula tres tipos de visitante (sin sesión, usuario común y moderador) e intenta leer publicaciones pendientes ajenas, aprobar el propio contenido, cambiarse el rol y borrar contenido ajeno. El script termina mostrando una tabla con cada intento y si quedó bloqueado. Todos los intentos tienen que quedar bloqueados, salvo los que corresponden al moderador.
3. Revisar la accesibilidad: textos alternativos en las imágenes, uso de las ventanas con el teclado y contraste de los colores.
4. Actualizar el `README.md` con una descripción del proyecto, la URL del sitio y cómo probarlo en una computadora.

**Listo cuando:** todas las funciones de la tabla [Funciones](#funciones) funcionan en el sitio publicado y la revisión de seguridad no encuentra accesos indebidos.

## Conceptos clave

Estos enlaces llevan a la documentación oficial de cada tema. Son la referencia del agente y de quien quiera profundizar en cómo funciona el sitio:

- [Row Level Security (RLS)](https://supabase.com/docs/guides/database/postgres/row-level-security): reglas que deciden qué filas puede leer o modificar cada usuario.
- [Inicio de sesión con Discord](https://supabase.com/docs/guides/auth/social-login/auth-discord): cómo conectar una aplicación de Discord con Supabase Auth (OAuth).
- [Inicio de sesión con enlace mágico](https://supabase.com/docs/guides/auth/auth-email-passwordless): inicio de sesión por email sin contraseña.
- [SMTP propio en Supabase](https://supabase.com/docs/guides/auth/auth-smtp): cómo Supabase envía los correos con un servidor externo.
- [Storage](https://supabase.com/docs/guides/storage): almacenamiento de archivos en buckets.
- [Referencia de supabase-js](https://supabase.com/docs/reference/javascript): todas las funciones de la librería del navegador.
- [GitHub Pages](https://docs.github.com/pages): publicación de sitios estáticos desde un repositorio.
- [Elemento `<template>`](https://developer.mozilla.org/docs/Web/HTML/Element/template): moldes de HTML que JavaScript copia y completa.
- [Atributo `popover`](https://developer.mozilla.org/docs/Web/HTML/Global_attributes/popover): ventanas emergentes sin JavaScript, como las del sitio.
