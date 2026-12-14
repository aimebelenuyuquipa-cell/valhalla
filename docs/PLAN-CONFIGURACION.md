# Plan de configuración de cuentas de Valhalla

Este plan prepara las cuentas y los servicios que necesita Valhalla para funcionar: GitHub, Supabase, Discord y Gmail. Lo ejecutas tú, la dueña del proyecto, con la ayuda de tu agente de programación (GitHub Copilot). Al mismo tiempo, el equipo de desarrollo construye el sitio siguiendo el [plan de desarrollo](PLAN.md).

No hace falta saber programar. La mayoría de los pasos son clics en páginas web; los que usan la terminal los ejecuta el agente después de explicarte qué hacen.

## Cómo trabajar con este plan

Para empezar, abre el proyecto en Visual Studio Code, abre el chat de Copilot en modo agente y escribe: "Lee `docs/PLAN-CONFIGURACION.md`. Vamos a hacer el paso 1." Al terminar cada paso, pídele el siguiente.

Algunos pasos generan contraseñas y claves secretas. Esas claves nunca se escriben en el chat con el agente ni se envían a nadie: se copian directamente de una página a la otra. El plan avisa en cada paso cuál es secreta.

### Indicaciones para el agente

Estas indicaciones son para el agente que acompaña la configuración. La persona con la que trabajas no tiene formación técnica. Tu tarea es guiarla, explicarle qué hace cada paso y por qué, y ejecutar los comandos de la terminal.

- **Explica antes de hacer.** Antes de cada paso, cuenta en dos o tres oraciones, sin jerga, qué se va a configurar y para qué lo necesita el sitio. Si aparece un término técnico, explícalo con una comparación de la vida cotidiana.
- **Un paso a la vez.** Trabaja solo en el paso pedido. Al terminarlo, comprueba con ella que el resultado es el esperado y espera a que pida el siguiente.
- **Guía los clics.** En las páginas de GitHub, Supabase, Discord y Google, indica el recorrido exacto de menús, botón por botón. Si la pantalla que ella ve no coincide con la descripción del plan, porque los servicios cambian sus menús, ayúdala a encontrar la opción equivalente.
- **Comandos explicados.** Antes de ejecutar un comando de `gh` o de la terminal, explica en una oración qué hace y pide su confirmación. Después, cuéntale qué resultado obtuvo.
- **Secretos fuera del chat.** Nunca pidas que pegue en el chat una contraseña, el Client Secret de Discord, la contraseña de aplicación de Gmail ni la contraseña de la base de datos. Cuando un comando necesite un secreto, haz que la terminal se lo pida, para que ella lo pegue ahí.
- **No toques el código.** No modifiques archivos del repositorio ni hagas commits. El equipo de desarrollo está trabajando en el código al mismo tiempo.
- **Ante un error,** explica en palabras simples qué salió mal y cómo seguir.

## Qué vas a configurar

| Servicio | Para qué lo usa Valhalla |
|---|---|
| GitHub | Guarda el código del sitio y lo publica en internet con GitHub Pages. |
| Supabase | Guarda los datos de la comunidad (usuarios, eventos, capturas) y las imágenes. |
| Discord | Permite iniciar sesión en Valhalla con la cuenta de Discord. |
| Gmail | Envía los correos para iniciar sesión con email. |

## Antes de empezar

Necesitas:

- Tu cuenta de GitHub (`aimebelenuyuquipa-cell`), dueña del repositorio `valhalla`.
- GitHub CLI (`gh`) instalado y con la sesión iniciada en tu cuenta. El agente lo usa para hacer algunos pasos de GitHub por ti.
- Una cuenta de Discord.
- Un gestor de contraseñas para guardar las claves de este plan, por ejemplo el de Google o Bitwarden.
- El email que el equipo de desarrollo usa en Supabase, para invitarlo en el [paso 7](#paso-7-invitar-al-equipo-a-supabase).

## Paso 1: hacer público el repositorio

El repositorio es privado, y GitHub Pages solo publica gratis los sitios de repositorios públicos. Hacerlo público no expone nada sensible: el código no contiene contraseñas, y las claves secretas de este plan nunca se guardan en el repositorio.

1. Pídele al agente que revise que ningún archivo del repositorio contenga contraseñas o claves.
2. Pídele que ejecute este comando:

   ```bash
   gh repo edit aimebelenuyuquipa-cell/valhalla --visibility public --accept-visibility-change-consequences
   ```

**Resultado esperado:** la página del repositorio en GitHub muestra la etiqueta **Public** junto al nombre.

## Paso 2: activar GitHub Pages

GitHub Pages publica el sitio en internet cada vez que se actualiza la rama `main`.

1. Pídele al agente que ejecute este comando:

   ```bash
   gh api --method POST repos/aimebelenuyuquipa-cell/valhalla/pages -f "source[branch]=main" -f "source[path]=/"
   ```

2. Espera uno o dos minutos y abre `https://aimebelenuyuquipa-cell.github.io/valhalla/`.

**Resultado esperado:** la dirección muestra la portada de Valhalla. Es la versión actual de `main`; el sitio se actualiza a medida que el equipo publica cambios.

## Paso 3: crear la cuenta y el proyecto de Supabase

Supabase es el servicio que guarda los datos de la comunidad. Un "proyecto" de Supabase es la base de datos de Valhalla, con sus usuarios y sus imágenes.

1. Entra en `https://supabase.com` y haz clic en **Start your project**. Elige **Continue with GitHub** e inicia sesión con tu cuenta de GitHub.
2. Si te pide crear una organización, ponle `Valhalla` y elige el plan **Free**.
3. Crea un proyecto nuevo con estos datos:

   | Campo | Valor |
   |---|---|
   | Name | `valhalla` |
   | Database Password | Haz clic en **Generate a password** |
   | Region | South America (São Paulo) |

4. **Secreto:** antes de seguir, guarda la contraseña de la base de datos en tu gestor de contraseñas. Supabase la muestra una sola vez.
5. Haz clic en **Create new project** y espera a que termine de prepararse.
6. Busca la URL del proyecto y la clave pública. En la página del proyecto, haz clic en **Connect**, o abre **Project Settings > API Keys**. Copia:
   - **Project URL**, con la forma `https://XXXXXXXX.supabase.co`. Las letras entre `https://` y `.supabase.co` son el identificador del proyecto.
   - **Publishable key**. Si no aparece, usa la clave **anon**.

   Estos dos datos no son secretos: el sitio los usa a la vista de cualquiera. Guárdalos en un lugar a mano para los pasos siguientes.

> **Nota:** En la misma página hay una clave llamada **secret** o **service_role**. Esa clave da acceso total a la base de datos. No la copies ni la compartas con nadie.

**Resultado esperado:** el proyecto `valhalla` aparece en Supabase como activo y tienes anotadas la URL y la clave pública.

## Paso 4: guardar los datos de Supabase en GitHub

El repositorio tiene una tarea automática que se ejecuta todos los días y consulta la base de datos, para que Supabase no pause el proyecto por falta de uso. Esa tarea necesita la URL y la clave pública, guardadas como "secretos" del repositorio. Un secreto de GitHub no se puede volver a leer después de guardarlo: solo lo usan las tareas automáticas.

1. Pídele al agente que ejecute este comando. Cuando la terminal pida el valor, pega la URL del proyecto:

   ```bash
   gh secret set SUPABASE_URL --repo aimebelenuyuquipa-cell/valhalla
   ```

2. Pídele que ejecute este otro. Cuando la terminal pida el valor, pega la clave pública:

   ```bash
   gh secret set SUPABASE_PUBLIC_KEY --repo aimebelenuyuquipa-cell/valhalla
   ```

**Resultado esperado:** el comando `gh secret list --repo aimebelenuyuquipa-cell/valhalla` muestra `SUPABASE_URL` y `SUPABASE_PUBLIC_KEY`.

## Paso 5: indicar a Supabase la dirección del sitio

Cuando alguien inicia sesión, Supabase lo devuelve al sitio. Por seguridad, solo lo devuelve a direcciones que estén en una lista autorizada.

1. En Supabase, abre **Authentication > URL Configuration**.
2. En **Site URL**, escribe `https://aimebelenuyuquipa-cell.github.io/valhalla/` y guarda.
3. En **Redirect URLs**, agrega estas dos direcciones:
   - `https://aimebelenuyuquipa-cell.github.io/valhalla/**`
   - `http://127.0.0.1:5500/**`

   La primera es el sitio publicado. La segunda es la dirección que usa el equipo para probar el sitio en su computadora. Los dos asteriscos autorizan cualquier página dentro de esa dirección.

**Resultado esperado:** las dos direcciones aparecen en la lista de **Redirect URLs**.

## Paso 6: conectar Discord

Para que la gente pueda entrar a Valhalla con su cuenta de Discord, se crea una "aplicación" de Discord que representa al sitio. Supabase usa esa aplicación para pedirle a Discord que confirme quién es cada persona.

1. Entra en `https://discord.com/developers/applications` con tu cuenta de Discord y haz clic en **New Application**. Ponle `Valhalla` y acepta.
2. Abre la sección **OAuth2**. En **Redirects**, agrega esta dirección, reemplazando `PROYECTO` por el identificador de tu proyecto de Supabase, y guarda los cambios:

   ```
   https://PROYECTO.supabase.co/auth/v1/callback
   ```

3. En la misma sección, copia el **Client ID**.
4. En otra pestaña, en Supabase, abre **Authentication > Sign In / Providers > Discord**, activa el proveedor y pega el **Client ID**.
5. **Secreto:** vuelve a Discord, haz clic en **Reset Secret** y copia el **Client Secret**. Pégalo en Supabase, en el campo **Client Secret**, y guarda. No lo guardes en ningún otro lado: si alguna vez hace falta, se genera uno nuevo.
6. Para probar, abre esta dirección en el navegador, reemplazando `PROYECTO`:

   ```
   https://PROYECTO.supabase.co/auth/v1/authorize?provider=discord
   ```

   Discord te pide autorizar a Valhalla. Al aceptar, vuelves a la portada del sitio.

**Resultado esperado:** en Supabase, **Authentication > Users** muestra un usuario con tu cuenta de Discord.

## Paso 7: invitar al equipo a Supabase

El equipo de desarrollo necesita entrar al proyecto de Supabase para crear la base de datos de Valhalla.

1. En Supabase, abre la configuración de la organización `Valhalla` y la sección **Team**.
2. Haz clic en **Invite member**, escribe el email que te pasó el equipo y elige el rol **Administrator**.

**Resultado esperado:** el equipo aparece en la lista de miembros, primero como invitación pendiente y después como miembro, cuando la acepta.

## Paso 8: avisar al equipo

Con los pasos anteriores, el equipo de desarrollo ya puede trabajar con tu proyecto. Envíale:

- La URL del proyecto de Supabase.
- La clave pública (*publishable* o *anon*).
- La confirmación de que los pasos 1 a 7 dieron el resultado esperado.

No envíes nunca la contraseña de la base de datos, el Client Secret de Discord, la contraseña de aplicación de Gmail ni la clave **secret** o **service_role**. Quedan solo en tu gestor de contraseñas o en los paneles de cada servicio.

## Paso 9: crear el correo del proyecto y conectarlo con Supabase

Valhalla envía los correos de inicio de sesión desde una cuenta de Gmail propia del proyecto. Supabase tiene un servicio de correo incluido, pero envía como máximo dos correos por hora y solo a los miembros del proyecto. Para que cualquier persona pueda recibir el enlace de inicio de sesión, Supabase envía los correos a través de esa cuenta de Gmail. Se usa una cuenta nueva, y no una personal, porque Supabase va a enviar correos en su nombre.

Este es el último paso porque el equipo no lo necesita para empezar: hasta que esté listo, el sitio funciona con el inicio de sesión de Discord.

1. Crea una cuenta de Gmail para el proyecto, por ejemplo `valhalla.comunidad@gmail.com`. Guarda la contraseña en tu gestor de contraseñas.
2. En esa cuenta, abre **Cuenta de Google > Seguridad** y activa la **Verificación en dos pasos**. Sin ella, Google no permite crear la contraseña del paso siguiente.
3. Crea una contraseña de aplicación llamada `Supabase` (ver [Iniciar sesión con contraseñas de aplicación](https://support.google.com/accounts/answer/185833)). Es una contraseña especial que solo sirve para enviar correo desde otro programa.
4. **Secreto:** Google muestra una contraseña de 16 letras una sola vez. Cópiala sin los espacios y pégala directamente en el paso siguiente.
5. En Supabase, abre **Authentication > Emails > SMTP Settings**, activa **Enable Custom SMTP** y completa los campos:

   | Campo | Valor |
   |---|---|
   | Sender email | La dirección de Gmail del proyecto |
   | Sender name | `Valhalla` |
   | Host | `smtp.gmail.com` |
   | Port number | `465` |
   | Username | La dirección de Gmail del proyecto |
   | Password | La contraseña de aplicación |

6. Guarda los cambios.
7. En **Authentication > Emails > Templates**, abre la plantilla **Magic Link**, que es el correo con el enlace para iniciar sesión. Reemplaza el asunto por `Tu enlace para entrar a Valhalla` y el contenido por este texto:

   ```html
   <h2>Entra a Valhalla</h2>
   <p>Haz clic en el enlace para iniciar sesión:</p>
   <p><a href="{{ .ConfirmationURL }}">Iniciar sesión en Valhalla</a></p>
   <p>Si no pediste este correo, puedes ignorarlo.</p>
   ```

8. Haz lo mismo con la plantilla **Confirm signup**, que reciben las personas la primera vez que entran: asunto `Confirma tu cuenta de Valhalla` y este contenido:

   ```html
   <h2>Te damos la bienvenida a Valhalla</h2>
   <p>Haz clic en el enlace para confirmar tu cuenta:</p>
   <p><a href="{{ .ConfirmationURL }}">Confirmar mi cuenta</a></p>
   <p>Si no pediste este correo, puedes ignorarlo.</p>
   ```

9. Para probar, abre **Authentication > Users > Add user > Send invitation** e invita a la dirección de prueba `valhalla.comunidad+prueba@gmail.com`, cambiando la primera parte por la de la cuenta del proyecto. Gmail entrega los correos con `+` a la misma casilla.

**Resultado esperado:** la invitación llega a la casilla del proyecto, enviada por "Valhalla". Si no llega, revisa la carpeta de spam y los registros en **Logs > Auth** de Supabase. Después de la prueba, borra el usuario de prueba desde **Authentication > Users**.

> **Nota:** Si la contraseña de aplicación se filtra, bórrala desde la cuenta de Google, crea otra y cárgala de nuevo en Supabase.

Cuando el correo funcione, avísale al equipo.

## Resumen de dónde queda cada dato

| Dato | Dónde se guarda | ¿Es secreto? |
|---|---|---|
| Contraseña de la cuenta de Gmail del proyecto | Tu gestor de contraseñas | Sí |
| Contraseña de la base de datos de Supabase | Tu gestor de contraseñas | Sí |
| URL del proyecto de Supabase | Secreto `SUPABASE_URL` de GitHub y el código del sitio | No |
| Clave pública de Supabase | Secreto `SUPABASE_PUBLIC_KEY` de GitHub y el código del sitio | No |
| Client Secret de Discord | Solo en Supabase | Sí |
| Contraseña de aplicación de Gmail | Solo en Supabase | Sí |
| Clave **secret** o **service_role** de Supabase | En ningún lado fuera de Supabase | Sí |
