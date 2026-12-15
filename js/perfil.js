// Perfil de una cuenta: sus datos y lo que publicó. En el perfil propio se ven también las
// publicaciones pendientes y rechazadas, con el motivo, y se pueden editar o borrar.
// La dirección es perfil.html?u=NOMBRE_DE_USUARIO; sin "u" se muestra el perfil propio.
import { supabase } from './supabase.js';
import { sesionActual, sesionLista, ajustarASesion, cambiarNombreVisible, pedirInicioDeSesion } from './auth.js';
import { comprimirImagen, ImagenDemasiadoPesada } from './imagenes.js';
import {
    fechaDeEvento,
    fechaCorta,
    fechaLocalAIso,
    isoParaInput,
    ahoraParaInput,
    plural,
    ponerAvatar,
    urlPerfil,
    CATEGORIAS,
} from './formato.js';
import { puedeBorrar, borrarEvento, borrarCaptura } from './publicaciones.js';

const ROLES = { usuario: 'MIEMBRO DE LA COMUNIDAD', moderador: 'MODERACIÓN', admin: 'ADMINISTRACIÓN' };
const ESTADOS = { pendiente: 'Pendiente de revisión', aprobado: 'Publicado', rechazado: 'Rechazado' };

const estadoPerfil = document.querySelector('[data-estado-perfil]');
const contenido = document.querySelector('[data-perfil]');
const plantilla = document.getElementById('plantilla-publicacion');

// Perfil que se está mostrando y si es el de la cuenta actual.
let perfil = null;
let propio = false;

function mostrarAviso(texto) {
    contenido.hidden = true;
    estadoPerfil.hidden = false;
    estadoPerfil.textContent = texto;
}

function urlDe(bucket, path) {
    return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

// Datos del perfil ----------------------------------------------------------------------

function mostrarDatos() {
    const campo = (nombre) => contenido.querySelector(`[data-${nombre}]`);
    document.title = `${perfil.nombre_visible} — Valhalla`;
    ponerAvatar(campo('avatar'), perfil);
    campo('rol').textContent = ROLES[perfil.rol];
    campo('nombre-visible').textContent = perfil.nombre_visible;
    campo('nombre-usuario').textContent = perfil.nombre_usuario;
    campo('desde').textContent = fechaCorta(perfil.created_at);
    for (const elemento of contenido.querySelectorAll('[data-solo-propio]')) {
        elemento.hidden = !propio;
    }
    const formulario = contenido.querySelector('[data-formulario="nombre-visible"]');
    formulario.elements.nombre_visible.value = perfil.nombre_visible;
    formulario.querySelector('[data-mensaje]').textContent = '';
}

contenido.querySelector('[data-formulario="nombre-visible"]').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const mensaje = formulario.querySelector('[data-mensaje]');
    const boton = formulario.querySelector('[type="submit"]');
    boton.disabled = true;
    // Al guardar, auth.js avisa el cambio de sesión y este módulo vuelve a cargar el perfil.
    const error = await cambiarNombreVisible(formulario.elements.nombre_visible.value.trim());
    boton.disabled = false;
    if (error) {
        console.error('No se pudo cambiar el nombre.', error);
        mensaje.dataset.tipo = 'error';
        mensaje.textContent = error.code === '23514'
            ? 'El nombre tiene que tener entre 1 y 40 caracteres.'
            : 'No se pudo guardar el nombre. Intenta de nuevo.';
    }
});

// Tarjetas de publicaciones -------------------------------------------------------------

// Arma la tarjeta común a eventos y capturas. El estado y el motivo solo se muestran en el
// perfil propio: el resto de la comunidad solo ve lo aprobado.
function crearTarjeta({ imagen, meta, titulo, detalle, fila, alEditar, alBorrar }) {
    const tarjeta = plantilla.content.firstElementChild.cloneNode(true);
    const campo = (nombre) => tarjeta.querySelector(`[data-${nombre}]`);

    if (imagen) {
        campo('imagen').src = imagen;
        campo('imagen').hidden = false;
    }
    campo('meta').textContent = meta;
    campo('titulo').textContent = titulo;
    campo('detalle').textContent = detalle;
    campo('detalle').hidden = !detalle;

    if (propio) {
        campo('estado').textContent = ESTADOS[fila.estado];
        campo('estado').dataset.estado = fila.estado;
        campo('estado').hidden = false;
        if (fila.estado === 'rechazado') {
            campo('motivo').textContent = fila.motivo_rechazo
                ? `Motivo: ${fila.motivo_rechazo}`
                : 'El moderador no dejó un motivo.';
            campo('motivo').hidden = false;
        }
    }

    const editar = tarjeta.querySelector('[data-accion="editar"]');
    if (propio && alEditar) {
        editar.hidden = false;
        editar.addEventListener('click', alEditar);
    }
    const borrar = tarjeta.querySelector('[data-accion="borrar"]');
    if (puedeBorrar(fila.autor_id)) {
        borrar.hidden = false;
        borrar.addEventListener('click', alBorrar);
    }
    editar.setAttribute('aria-label', `Editar «${titulo}»`);
    borrar.setAttribute('aria-label', `Borrar «${titulo}»`);
    return tarjeta;
}

function llenarLista(nombre, tarjetas, vacio) {
    const lista = contenido.querySelector(`[data-lista="${nombre}"]`);
    if (tarjetas.length === 0) {
        const mensaje = document.createElement('p');
        mensaje.className = 'feed-message';
        mensaje.textContent = vacio;
        lista.replaceChildren(mensaje);
        return;
    }
    lista.replaceChildren(...tarjetas);
}

async function cargarEventos() {
    let consulta = supabase
        .from('eventos')
        .select('id, autor_id, titulo, descripcion, fecha_hora, lugar, portada_path, estado, motivo_rechazo, evento_activo')
        .eq('autor_id', perfil.id)
        .order('fecha_hora', { ascending: false });
    // Las políticas dejan ver lo pendiente a los moderadores; en un perfil ajeno se muestra
    // solo lo aprobado, igual que lo ve cualquier visitante.
    if (!propio) {
        consulta = consulta.eq('estado', 'aprobado');
    }
    const { data, error } = await consulta;
    if (error) {
        console.error('No se pudieron cargar los eventos.', error);
        llenarLista('eventos', [], 'No se pudieron cargar los eventos. Recarga la página.');
        return;
    }
    const tarjetas = data.map((evento) =>
        crearTarjeta({
            imagen: evento.portada_path ? urlDe('portadas', evento.portada_path) : null,
            meta: fechaDeEvento(evento.fecha_hora),
            titulo: evento.titulo,
            detalle: `${evento.lugar}${evento.evento_activo ? '' : ' · Terminado'}`,
            fila: evento,
            // Un evento que ya pasó no se puede editar: la base exige una fecha futura.
            alEditar: evento.evento_activo ? () => abrirEdicionEvento(evento) : null,
            alBorrar: async () => {
                if (await borrarEvento(evento)) {
                    await cargarPublicaciones();
                }
            },
        }),
    );
    llenarLista('eventos', tarjetas, propio ? 'Todavía no creaste eventos.' : 'Todavía no hay eventos publicados.');
}

async function cargarCapturas() {
    let consulta = supabase
        .from('capturas')
        .select(`id, autor_id, titulo, categoria, descripcion, ubicacion, evento_id, estado, motivo_rechazo, created_at,
            captura_imagenes!inner(path, orden), me_gusta(usuario_id)`)
        .eq('autor_id', perfil.id)
        .order('created_at', { ascending: false });
    if (!propio) {
        consulta = consulta.eq('estado', 'aprobado');
    }
    const { data, error } = await consulta;
    if (error) {
        console.error('No se pudieron cargar las capturas.', error);
        llenarLista('capturas', [], 'No se pudieron cargar las capturas. Recarga la página.');
        return;
    }
    const tarjetas = data.map((captura) => {
        const imagenes = [...captura.captura_imagenes].sort((a, b) => a.orden - b.orden);
        return crearTarjeta({
            imagen: urlDe('capturas', imagenes[0].path),
            meta: `${CATEGORIAS[captura.categoria]} · ${fechaCorta(captura.created_at)}`,
            titulo: captura.titulo,
            detalle: `${plural(imagenes.length, 'imagen', 'imágenes')} · ${plural(captura.me_gusta.length, 'me gusta', 'me gusta')}`,
            fila: captura,
            alEditar: () => abrirEdicionCaptura(captura),
            alBorrar: async () => {
                if (await borrarCaptura(captura)) {
                    await cargarPublicaciones();
                }
            },
        });
    });
    llenarLista('capturas', tarjetas, propio ? 'Todavía no subiste capturas.' : 'Todavía no hay capturas publicadas.');
}

async function cargarPublicaciones() {
    await Promise.all([cargarEventos(), cargarCapturas()]);
}

// Editar un evento ----------------------------------------------------------------------

const ventanaEvento = document.getElementById('edit-event-popover');
const formularioEvento = ventanaEvento.querySelector('[data-formulario="editar-evento"]');
const mensajeEvento = formularioEvento.querySelector('[data-mensaje]');
let eventoEnEdicion = null;

function avisar(elemento, texto, tipo) {
    elemento.textContent = texto;
    elemento.dataset.tipo = tipo;
}

function abrirEdicionEvento(evento) {
    eventoEnEdicion = evento;
    const campos = formularioEvento.elements;
    formularioEvento.reset();
    campos.titulo.value = evento.titulo;
    campos.fecha.value = isoParaInput(evento.fecha_hora);
    campos.fecha.min = ahoraParaInput();
    campos.lugar.value = evento.lugar;
    campos.descripcion.value = evento.descripcion;
    avisar(mensajeEvento, '', 'info');
    ventanaEvento.showPopover();
}

formularioEvento.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const usuario = sesionActual().usuario;
    const campos = formularioEvento.elements;
    const fechaHora = fechaLocalAIso(campos.fecha.value);
    if (new Date(fechaHora) <= new Date()) {
        avisar(mensajeEvento, 'La fecha del evento tiene que ser futura.', 'error');
        return;
    }

    const boton = formularioEvento.querySelector('[type="submit"]');
    boton.disabled = true;
    let portadaNueva = null;
    try {
        const cambios = {
            titulo: campos.titulo.value.trim(),
            descripcion: campos.descripcion.value.trim(),
            fecha_hora: fechaHora,
            lugar: campos.lugar.value.trim(),
            // Lo editado vuelve a revisión. Para quien no modera lo fuerza también la base;
            // se pide igual para que una cuenta de moderador no publique su edición sin revisar.
            estado: 'pendiente',
            motivo_rechazo: null,
        };

        // La portada nueva se sube con otro nombre, para que el navegador no muestre la
        // anterior guardada en su caché. La vieja se borra después de guardar el evento.
        if (campos.portada.files.length > 0) {
            avisar(mensajeEvento, 'Preparando la imagen…', 'info');
            let imagen;
            try {
                imagen = await comprimirImagen(campos.portada.files[0]);
            } catch (error) {
                console.error('No se pudo preparar la portada.', error);
                avisar(
                    mensajeEvento,
                    error instanceof ImagenDemasiadoPesada
                        ? 'La imagen es demasiado pesada aun después de reducirla. Prueba con otra.'
                        : 'No se pudo leer la imagen. Prueba con otra en formato JPG, PNG o WEBP.',
                    'error',
                );
                return;
            }
            portadaNueva = `${usuario.id}/${crypto.randomUUID()}.${imagen.extension}`;
            avisar(mensajeEvento, 'Subiendo la portada…', 'info');
            const subida = await supabase.storage
                .from('portadas')
                .upload(portadaNueva, imagen.blob, { contentType: imagen.blob.type, cacheControl: '31536000' });
            if (subida.error) {
                console.error('No se pudo subir la portada.', subida.error);
                portadaNueva = null;
                avisar(mensajeEvento, 'No se pudo subir la imagen. Intenta de nuevo.', 'error');
                return;
            }
            cambios.portada_path = portadaNueva;
        }

        avisar(mensajeEvento, 'Guardando los cambios…', 'info');
        const { data, error } = await supabase
            .from('eventos')
            .update(cambios)
            .eq('id', eventoEnEdicion.id)
            .select('id');
        if (error || data.length === 0) {
            console.error('No se pudo editar el evento.', error);
            avisar(mensajeEvento, 'No se pudieron guardar los cambios. Revisa los datos y que la fecha sea futura.', 'error');
            return;
        }

        if (portadaNueva && eventoEnEdicion.portada_path) {
            await supabase.storage.from('portadas').remove([eventoEnEdicion.portada_path]);
        }
        portadaNueva = null;
        ventanaEvento.hidePopover();
        await cargarPublicaciones();
    } finally {
        // Si el evento no se guardó, la portada nueva no sirve.
        if (portadaNueva) {
            await supabase.storage.from('portadas').remove([portadaNueva]);
        }
        boton.disabled = false;
    }
});

// Editar una captura --------------------------------------------------------------------

const ventanaCaptura = document.getElementById('edit-capture-popover');
const formularioCaptura = ventanaCaptura.querySelector('[data-formulario="editar-captura"]');
const mensajeCaptura = formularioCaptura.querySelector('[data-mensaje]');
let capturaEnEdicion = null;

// Igual que al subir una captura: solo eventos aprobados que ya terminaron.
async function cargarEventosPasados(elegido) {
    const selector = formularioCaptura.elements.evento;
    const { data, error } = await supabase
        .from('eventos')
        .select('id, titulo, fecha_hora')
        .eq('estado', 'aprobado')
        .eq('evento_activo', false)
        .order('fecha_hora', { ascending: false })
        .limit(50);
    selector.replaceChildren(new Option('Ninguno', ''));
    if (error) {
        console.error('No se pudieron cargar los eventos pasados.', error);
        return;
    }
    for (const evento of data) {
        selector.append(new Option(`${evento.titulo} · ${fechaCorta(evento.fecha_hora)}`, evento.id));
    }
    selector.value = data.some((e) => e.id === elegido) ? elegido : '';
}

async function abrirEdicionCaptura(captura) {
    capturaEnEdicion = captura;
    const campos = formularioCaptura.elements;
    campos.titulo.value = captura.titulo;
    campos.categoria.value = captura.categoria;
    campos.descripcion.value = captura.descripcion ?? '';
    campos.ubicacion.value = captura.ubicacion ?? '';
    avisar(mensajeCaptura, '', 'info');
    await cargarEventosPasados(captura.evento_id);
    ventanaCaptura.showPopover();
}

formularioCaptura.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const campos = formularioCaptura.elements;
    const boton = formularioCaptura.querySelector('[type="submit"]');
    boton.disabled = true;
    const { data, error } = await supabase
        .from('capturas')
        .update({
            titulo: campos.titulo.value.trim(),
            categoria: campos.categoria.value,
            descripcion: campos.descripcion.value.trim() || null,
            ubicacion: campos.ubicacion.value.trim() || null,
            evento_id: campos.evento.value || null,
            estado: 'pendiente',
            motivo_rechazo: null,
        })
        .eq('id', capturaEnEdicion.id)
        .select('id');
    boton.disabled = false;
    if (error || data.length === 0) {
        console.error('No se pudo editar la captura.', error);
        avisar(mensajeCaptura, 'No se pudieron guardar los cambios. Revisa los datos e intenta de nuevo.', 'error');
        return;
    }
    ventanaCaptura.hidePopover();
    await cargarPublicaciones();
});

// Arranque ------------------------------------------------------------------------------

async function cargarPerfil() {
    const usuario = sesionActual();
    let nombreUsuario = new URLSearchParams(window.location.search).get('u');

    // Sin "u" en la dirección, se muestra el perfil propio y se completa la dirección para
    // que se pueda compartir.
    if (!nombreUsuario) {
        if (!usuario.perfil) {
            mostrarAviso('Inicia sesión para ver tu perfil.');
            pedirInicioDeSesion();
            return;
        }
        nombreUsuario = usuario.perfil.nombre_usuario;
        window.history.replaceState(null, '', urlPerfil(nombreUsuario));
    }

    const { data, error } = await supabase
        .from('perfiles')
        .select('id, nombre_usuario, nombre_visible, avatar_url, rol, created_at')
        .eq('nombre_usuario', nombreUsuario)
        .maybeSingle();
    if (error) {
        console.error('No se pudo cargar el perfil.', error);
        mostrarAviso('No se pudo cargar el perfil. Recarga la página para intentar de nuevo.');
        return;
    }
    if (!data) {
        mostrarAviso('No encontramos ese perfil. Revisa la dirección.');
        return;
    }

    perfil = data;
    propio = usuario.usuario?.id === perfil.id;
    mostrarDatos();
    estadoPerfil.hidden = true;
    contenido.hidden = false;
    ajustarASesion(contenido);
    await cargarPublicaciones();
}

await sesionLista;
await cargarPerfil();
// Al iniciar o cerrar sesión cambia lo que se ve: el perfil propio muestra más cosas.
document.addEventListener('valhalla:sesion', cargarPerfil);
