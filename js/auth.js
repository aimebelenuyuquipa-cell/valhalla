// Inicio y cierre de sesión, perfil de la cuenta actual y estado de la sesión en la página.
// Otros módulos pueden leer la sesión con sesionActual(), esperar la primera carga con
// sesionLista o escuchar el evento "valhalla:sesion", que se emite cada vez que la sesión
// cambia. Las ventanas de inicio de sesión y de nombre de usuario son opcionales: una
// página que no las tiene solo muestra la sesión en la barra.
import { supabase } from './supabase.js';
import { urlPerfil } from './formato.js';

const CAMPOS_PERFIL = 'id, nombre_usuario, nombre_usuario_elegido, nombre_visible, avatar_url, rol';

const estado = { usuario: null, perfil: null };

let avisarSesionLista;
export const sesionLista = new Promise((resolver) => {
    avisarSesionLista = resolver;
});

export function sesionActual() {
    return estado;
}

// Solo sirve para mostrar u ocultar opciones. Lo que impide que alguien modere sin
// permiso son las políticas de la base de datos.
export function esModerador() {
    return ['moderador', 'admin'].includes(estado.perfil?.rol);
}

// Abre la ventana de inicio de sesión, por ejemplo cuando alguien sin sesión toca "Me sumo".
export function pedirInicioDeSesion() {
    document.getElementById('login-popover')?.showPopover();
}

// Después de iniciar sesión, Supabase devuelve a la misma página, sin anclas ni parámetros.
// Esta dirección tiene que figurar en las Redirect URLs del proyecto de Supabase.
function urlDeRetorno() {
    return window.location.origin + window.location.pathname;
}

function mostrarMensaje(elemento, texto, tipo) {
    elemento.textContent = texto;
    elemento.dataset.tipo = tipo;
}

function inicialDe(nombre) {
    return nombre.trim().charAt(0).toUpperCase() || '?';
}

// Perfil --------------------------------------------------------------------------------

async function cargarPerfil(usuario) {
    if (!usuario) {
        return null;
    }
    const { data, error } = await supabase
        .from('perfiles')
        .select(CAMPOS_PERFIL)
        .eq('id', usuario.id)
        .maybeSingle();
    if (error) {
        console.error('No se pudo cargar el perfil.', error);
        return null;
    }
    return data;
}

// Si el avatar de Discord ya no existe (por ejemplo, porque la persona lo cambió), se
// muestra la inicial en su lugar.
for (const imagen of document.querySelectorAll('[data-avatar-imagen]')) {
    imagen.addEventListener('error', () => {
        imagen.hidden = true;
        imagen.nextElementSibling.hidden = false;
    });
}

// Muestra u oculta los elementos que dependen de la sesión dentro de raiz. Los módulos que
// crean tarjetas después de cargar la página la llaman con cada tarjeta nueva.
export function ajustarASesion(raiz = document) {
    const conSesion = Boolean(estado.usuario);
    for (const elemento of raiz.querySelectorAll('[data-sin-sesion]')) {
        elemento.hidden = conSesion;
    }
    for (const elemento of raiz.querySelectorAll('[data-con-sesion]')) {
        elemento.hidden = !conSesion;
    }
    for (const elemento of raiz.querySelectorAll('[data-solo-moderador]')) {
        elemento.hidden = !esModerador();
    }
}

// Ajusta la página a la sesión y completa el menú de la cuenta con el nombre, el avatar y
// el enlace al perfil propio.
function mostrarSesion() {
    ajustarASesion();

    const nombre = estado.perfil?.nombre_visible ?? 'Mi cuenta';
    for (const menu of document.querySelectorAll('[data-menu-sesion]')) {
        menu.querySelector('[data-nombre]').textContent = nombre;
        if (estado.perfil) {
            menu.querySelector('[data-enlace-perfil]').href = urlPerfil(estado.perfil.nombre_usuario);
        }
        const imagen = menu.querySelector('[data-avatar-imagen]');
        const inicial = menu.querySelector('[data-avatar-inicial]');
        inicial.textContent = inicialDe(nombre);
        if (estado.perfil?.avatar_url) {
            imagen.src = estado.perfil.avatar_url;
            imagen.hidden = false;
            inicial.hidden = true;
        } else {
            imagen.removeAttribute('src');
            imagen.hidden = true;
            inicial.hidden = false;
        }
    }

    document.dispatchEvent(new CustomEvent('valhalla:sesion', { detail: estado }));
}

async function actualizarSesion(sesion) {
    const usuario = sesion?.user ?? null;
    // Al renovar el token llega la misma cuenta: no hace falta volver a pedir el perfil.
    if (usuario && usuario.id === estado.usuario?.id && estado.perfil) {
        return;
    }
    estado.usuario = usuario;
    estado.perfil = await cargarPerfil(usuario);
    mostrarSesion();
    avisarSesionLista(estado);

    if (estado.perfil && !estado.perfil.nombre_usuario_elegido) {
        pedirNombreUsuario();
    }
}

// Inicio de sesión ----------------------------------------------------------------------

const ventanaLogin = document.getElementById('login-popover');
const mensajeLogin = ventanaLogin?.querySelector('[data-mensaje]');
const formularioEmail = ventanaLogin?.querySelector('[data-formulario="email"]');

ventanaLogin?.querySelector('[data-accion="discord"]').addEventListener('click', async (evento) => {
    const boton = evento.currentTarget;
    boton.disabled = true;
    mostrarMensaje(mensajeLogin, 'Abriendo Discord…', 'info');
    const { error } = await supabase.auth.signInWithOAuth({
        provider: 'discord',
        options: { redirectTo: urlDeRetorno() },
    });
    // Si todo sale bien, el navegador ya está yendo a Discord y este código no sigue.
    if (error) {
        console.error('Error al iniciar sesión con Discord.', error);
        mostrarMensaje(mensajeLogin, 'No se pudo conectar con Discord. Intenta de nuevo.', 'error');
        boton.disabled = false;
    }
});

formularioEmail?.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const boton = formularioEmail.querySelector('[type="submit"]');
    const email = formularioEmail.elements.email.value.trim();

    boton.disabled = true;
    mostrarMensaje(mensajeLogin, 'Enviando el enlace…', 'info');
    const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: urlDeRetorno() },
    });
    boton.disabled = false;

    if (error) {
        console.error('Error al enviar el enlace de inicio de sesión.', error);
        const texto = error.status === 429
            ? 'Se enviaron demasiados correos. Espera unos minutos e intenta de nuevo.'
            : 'No se pudo enviar el enlace. Revisa el correo e intenta de nuevo.';
        mostrarMensaje(mensajeLogin, texto, 'error');
        return;
    }
    formularioEmail.reset();
    mostrarMensaje(mensajeLogin, `Te enviamos un enlace a ${email}. Ábrelo para entrar a Valhalla.`, 'ok');
});

// Si el inicio de sesión falla o se cancela en Discord, Supabase vuelve con el error en la
// dirección. Se muestra el aviso y se limpia la dirección.
function revisarErrorDeRetorno() {
    const parametros = new URLSearchParams(window.location.search);
    const ancla = new URLSearchParams(window.location.hash.slice(1));
    const descripcion = parametros.get('error_description') ?? ancla.get('error_description');
    if (!descripcion) {
        return;
    }
    console.error('Error al volver del inicio de sesión:', descripcion);
    window.history.replaceState(null, '', urlDeRetorno());
    if (ventanaLogin) {
        ventanaLogin.showPopover();
        mostrarMensaje(mensajeLogin, 'No se pudo iniciar sesión. Intenta de nuevo.', 'error');
    }
}

// Cierre de sesión ----------------------------------------------------------------------

for (const boton of document.querySelectorAll('[data-accion="cerrar-sesion"]')) {
    boton.addEventListener('click', async () => {
        boton.disabled = true;
        const { error } = await supabase.auth.signOut();
        boton.disabled = false;
        if (error) {
            console.error('Error al cerrar la sesión.', error);
        }
    });
}

// Cambia el nombre visible de la cuenta actual. Devuelve el error de Supabase, si hubo uno.
export async function cambiarNombreVisible(nombreVisible) {
    const { data, error } = await supabase
        .from('perfiles')
        .update({ nombre_visible: nombreVisible })
        .eq('id', estado.usuario.id)
        .select(CAMPOS_PERFIL)
        .single();
    if (!error) {
        estado.perfil = data;
        mostrarSesion();
    }
    return error;
}

// Nombre de usuario de las cuentas de email ---------------------------------------------

const ventanaNombre = document.getElementById('username-popover');
const mensajeNombre = ventanaNombre?.querySelector('[data-mensaje]');
const formularioNombre = ventanaNombre?.querySelector('[data-formulario="nombre-usuario"]');

function pedirNombreUsuario() {
    if (ventanaNombre && !ventanaNombre.matches(':popover-open')) {
        mostrarMensaje(mensajeNombre, '', 'info');
        ventanaNombre.showPopover();
    }
}

// El nombre de usuario solo admite minúsculas: se convierte mientras se escribe.
formularioNombre?.elements.nombre_usuario.addEventListener('input', (evento) => {
    evento.target.value = evento.target.value.toLowerCase();
});

formularioNombre?.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const boton = formularioNombre.querySelector('[type="submit"]');
    const nombreUsuario = formularioNombre.elements.nombre_usuario.value.trim().toLowerCase();
    const nombreVisible = formularioNombre.elements.nombre_visible.value.trim();

    boton.disabled = true;
    const { data, error } = await supabase
        .from('perfiles')
        .update({ nombre_usuario: nombreUsuario, nombre_visible: nombreVisible })
        .eq('id', estado.usuario.id)
        .select(CAMPOS_PERFIL)
        .single();
    boton.disabled = false;

    if (error) {
        console.error('Error al guardar el nombre de usuario.', error);
        // 23505: el nombre ya existe. 23514: no cumple el formato o ya estaba elegido.
        const texto = {
            23505: 'Ese nombre de usuario ya está en uso. Prueba con otro.',
            23514: 'Revisa el nombre: entre 3 y 20 caracteres, solo letras minúsculas, números y guion bajo.',
        }[error.code] ?? 'No se pudo guardar el nombre. Intenta de nuevo.';
        mostrarMensaje(mensajeNombre, texto, 'error');
        return;
    }

    estado.perfil = data;
    mostrarSesion();
    formularioNombre.reset();
    ventanaNombre.hidePopover();
});

// Arranque ------------------------------------------------------------------------------

revisarErrorDeRetorno();

// Al suscribirse, Supabase avisa enseguida la sesión inicial (o su ausencia), y después
// cada inicio o cierre de sesión. La librería recomienda no llamar a Supabase dentro de
// este callback, por eso el trabajo se difiere con setTimeout.
supabase.auth.onAuthStateChange((_evento, sesion) => {
    setTimeout(() => actualizarSesion(sesion), 0);
});
