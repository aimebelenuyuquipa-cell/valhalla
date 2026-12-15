// Muro de eventos activos, historial, creación de eventos, "Me sumo" y comentarios.
// Todo el texto que escriben las personas se muestra con textContent, nunca con innerHTML,
// para que nadie pueda inyectar código en la página.
import { supabase } from './supabase.js';
import { sesionActual, sesionLista, pedirInicioDeSesion, ajustarASesion } from './auth.js';
import { comprimirImagen, ImagenDemasiadoPesada } from './imagenes.js';
import { fechaDeEvento, haceCuanto, fechaLocalAIso, ahoraParaInput, plural, ponerAvatar, urlPerfil } from './formato.js';
import { puedeBorrar, borrarEvento, borrarComentario } from './publicaciones.js';

// eventos tiene dos referencias a perfiles (autor y moderador), por eso el autor se pide
// nombrando la clave foránea. evento_activo es una función de la base que se pide como
// si fuera una columna. Las capturas vinculadas se muestran en los eventos del historial.
const CAMPOS_EVENTO = `
    id, autor_id, titulo, descripcion, fecha_hora, lugar, portada_path, created_at, evento_activo,
    autor:perfiles!eventos_autor_id_fkey(nombre_usuario, nombre_visible, avatar_url),
    inscripciones(usuario_id, created_at, usuario:perfiles(nombre_visible, avatar_url)),
    comentarios(id, texto, created_at, autor:perfiles(nombre_usuario, nombre_visible, avatar_url)),
    capturas(id, titulo, created_at, captura_imagenes!inner(path, orden))
`;

const HISTORIAL_POR_PAGINA = 10;

const muro = document.querySelector('[data-muro]');
const historial = document.querySelector('[data-historial]');
const botonVerMas = document.querySelector('[data-accion="ver-mas-historial"]');
const plantillaEvento = document.getElementById('plantilla-evento');
const plantillaComentario = document.getElementById('plantilla-comentario');

let historialCargados = 0;

// Consultas -----------------------------------------------------------------------------

function consultaEventos() {
    return supabase
        .from('eventos')
        .select(CAMPOS_EVENTO)
        .eq('estado', 'aprobado')
        // Quien subió una captura pendiente también la ve; acá se muestran solo las aprobadas.
        .eq('capturas.estado', 'aprobado')
        .order('created_at', { referencedTable: 'inscripciones' })
        .order('created_at', { referencedTable: 'comentarios' })
        .order('created_at', { referencedTable: 'capturas' });
}

function urlPortada(path) {
    return supabase.storage.from('portadas').getPublicUrl(path).data.publicUrl;
}

function urlCaptura(path) {
    return supabase.storage.from('capturas').getPublicUrl(path).data.publicUrl;
}

// Armado de tarjetas --------------------------------------------------------------------

// Un enlace al perfil del autor. Si el perfil no llegó, queda solo el nombre.
function enlazarPerfil(enlace, perfil) {
    enlace.textContent = perfil?.nombre_visible ?? 'Alguien';
    if (perfil?.nombre_usuario) {
        enlace.href = urlPerfil(perfil.nombre_usuario);
    }
}

function crearComentario(comentario, tarjeta) {
    const nodo = plantillaComentario.content.firstElementChild.cloneNode(true);
    ponerAvatar(nodo.querySelector('[data-avatar]'), comentario.autor);
    enlazarPerfil(nodo.querySelector('[data-nombre]'), comentario.autor);
    const borrar = nodo.querySelector('[data-accion="borrar-comentario"]');
    borrar.setAttribute('aria-label', `Borrar el comentario de ${comentario.autor?.nombre_visible ?? 'alguien'}`);
    borrar.addEventListener('click', async () => {
        if (await borrarComentario(comentario)) {
            await recargarTarjeta(tarjeta);
        }
    });
    nodo.querySelector('[data-texto]').textContent = comentario.texto;
    const cuando = nodo.querySelector('[data-cuando]');
    cuando.dateTime = comentario.created_at;
    cuando.textContent = haceCuanto(comentario.created_at);
    return nodo;
}

function crearTarjeta(evento) {
    const tarjeta = plantillaEvento.content.firstElementChild.cloneNode(true);
    const usuario = sesionActual().usuario;
    const campo = (nombre) => tarjeta.querySelector(`[data-${nombre}]`);
    tarjeta.dataset.eventoId = evento.id;

    if (evento.portada_path) {
        campo('portada').src = urlPortada(evento.portada_path);
        campo('portada').hidden = false;
    }
    ponerAvatar(campo('autor-avatar'), evento.autor);
    enlazarPerfil(campo('autor-nombre'), evento.autor);
    const botonBorrar = tarjeta.querySelector('[data-accion="borrar-evento"]');
    botonBorrar.hidden = !puedeBorrar(evento.autor_id);
    botonBorrar.addEventListener('click', async () => {
        if (await borrarEvento(evento)) {
            await cargarTodo();
            document.dispatchEvent(new CustomEvent('valhalla:evento-borrado', { detail: { id: evento.id } }));
        }
    });
    campo('publicado').textContent = `publicado ${haceCuanto(evento.created_at)}`;
    campo('fecha').textContent = fechaDeEvento(evento.fecha_hora);
    campo('titulo').textContent = evento.titulo;
    campo('descripcion').textContent = evento.descripcion;
    campo('lugar').textContent = evento.lugar;

    // Inscripciones
    const inscripciones = evento.inscripciones ?? [];
    campo('inscritos-cantidad').textContent = evento.evento_activo
        ? plural(inscripciones.length, 'persona inscrita', 'personas inscritas')
        : plural(inscripciones.length, 'persona participó', 'personas participaron');
    const lista = campo('inscritos');
    for (const inscripcion of inscripciones) {
        const item = document.createElement('li');
        const avatar = document.createElement('span');
        avatar.className = 'author-avatar';
        avatar.title = inscripcion.usuario?.nombre_visible ?? '';
        ponerAvatar(avatar, inscripcion.usuario);
        const nombre = document.createElement('span');
        nombre.className = 'visually-hidden';
        nombre.textContent = inscripcion.usuario?.nombre_visible ?? '';
        item.append(avatar, nombre);
        lista.append(item);
    }
    const inscripto = Boolean(usuario) && inscripciones.some((i) => i.usuario_id === usuario.id);
    const botonSumarse = tarjeta.querySelector('[data-accion="sumarse"]');
    botonSumarse.textContent = inscripto ? 'Cancelar inscripción' : 'Me sumo';
    botonSumarse.setAttribute('aria-pressed', String(inscripto));
    botonSumarse.addEventListener('click', () => alternarInscripcion(tarjeta, inscripto));

    // Comentarios
    const comentarios = evento.comentarios ?? [];
    campo('comentarios-cantidad').textContent = plural(comentarios.length, 'comentario', 'comentarios');
    campo('comentarios').append(...comentarios.map((comentario) => crearComentario(comentario, tarjeta)));
    campo('sin-comentarios').hidden = comentarios.length > 0;
    tarjeta.querySelector('[data-formulario="comentario"]').addEventListener('submit', (e) => comentar(e, tarjeta));

    // Capturas vinculadas: solo los eventos terminados las tienen. Cada miniatura abre el
    // detalle de la captura, que maneja galeria.js.
    const capturasEvento = evento.capturas ?? [];
    campo('capturas-evento').hidden = capturasEvento.length === 0;
    for (const captura of capturasEvento) {
        const primera = [...captura.captura_imagenes].sort((a, b) => a.orden - b.orden)[0];
        const item = document.createElement('li');
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'event-capture';
        boton.setAttribute('aria-label', `Ver la captura «${captura.titulo}»`);
        const imagen = document.createElement('img');
        imagen.src = urlCaptura(primera.path);
        imagen.alt = '';
        imagen.loading = 'lazy';
        boton.append(imagen);
        boton.addEventListener('click', () => {
            document.dispatchEvent(new CustomEvent('valhalla:ver-captura', { detail: { id: captura.id } }));
        });
        item.append(boton);
        campo('capturas-lista').append(item);
    }

    // Un evento terminado queda en modo lectura: sin "Me sumo" ni formulario de comentarios.
    for (const elemento of tarjeta.querySelectorAll('[data-solo-activo]')) {
        elemento.hidden = !evento.evento_activo;
    }
    campo('solo-pasado').hidden = evento.evento_activo;

    ajustarASesion(tarjeta);
    return tarjeta;
}

function mostrarEstado(contenedor, texto) {
    const mensaje = document.createElement('p');
    mensaje.className = 'feed-message';
    mensaje.textContent = texto;
    contenedor.replaceChildren(mensaje);
}

// Vuelve a pedir un evento y reemplaza su tarjeta, manteniendo abierta la conversación si
// estaba abierta.
async function recargarTarjeta(tarjeta) {
    const { data, error } = await consultaEventos().eq('id', tarjeta.dataset.eventoId).maybeSingle();
    if (error || !data) {
        console.error('No se pudo actualizar el evento.', error);
        return;
    }
    const nueva = crearTarjeta(data);
    nueva.querySelector('details').open = tarjeta.querySelector('details').open;
    tarjeta.replaceWith(nueva);
}

// Muro e historial ----------------------------------------------------------------------

async function cargarMuro() {
    const { data, error } = await consultaEventos().eq('evento_activo', true).order('fecha_hora');
    if (error) {
        console.error('No se pudieron cargar los eventos.', error);
        mostrarEstado(muro, 'No se pudieron cargar los eventos. Recarga la página para intentar de nuevo.');
        return;
    }
    if (data.length === 0) {
        mostrarEstado(muro, 'Todavía no hay eventos activos. ¿Organizas el primero?');
        return;
    }
    muro.replaceChildren(...data.map(crearTarjeta));
}

async function cargarHistorial({ reiniciar }) {
    if (reiniciar) {
        historialCargados = 0;
    }
    // Se pide uno más de los que se muestran para saber si hay más páginas.
    const { data, error } = await consultaEventos()
        .eq('evento_activo', false)
        .order('fecha_hora', { ascending: false })
        .range(historialCargados, historialCargados + HISTORIAL_POR_PAGINA);
    if (error) {
        console.error('No se pudo cargar el historial.', error);
        mostrarEstado(historial, 'No se pudo cargar el historial. Recarga la página para intentar de nuevo.');
        return;
    }
    const pagina = data.slice(0, HISTORIAL_POR_PAGINA);
    if (reiniciar) {
        historial.replaceChildren();
    }
    if (historialCargados === 0 && pagina.length === 0) {
        mostrarEstado(historial, 'Todavía no hay eventos pasados.');
    } else {
        historial.append(...pagina.map(crearTarjeta));
    }
    historialCargados += pagina.length;
    botonVerMas.hidden = data.length <= HISTORIAL_POR_PAGINA;
}

botonVerMas.addEventListener('click', async () => {
    botonVerMas.disabled = true;
    await cargarHistorial({ reiniciar: false });
    botonVerMas.disabled = false;
});

// Me sumo -------------------------------------------------------------------------------

async function alternarInscripcion(tarjeta, inscripto) {
    const usuario = sesionActual().usuario;
    if (!usuario) {
        pedirInicioDeSesion();
        return;
    }
    const boton = tarjeta.querySelector('[data-accion="sumarse"]');
    const mensaje = tarjeta.querySelector('[data-mensaje-sumarse]');
    const eventoId = tarjeta.dataset.eventoId;
    boton.disabled = true;

    const { error } = inscripto
        ? await supabase.from('inscripciones').delete().eq('evento_id', eventoId).eq('usuario_id', usuario.id)
        : await supabase.from('inscripciones').insert({ evento_id: eventoId });

    if (error) {
        console.error('No se pudo actualizar la inscripción.', error);
        boton.disabled = false;
        mensaje.textContent = 'No se pudo actualizar tu inscripción. Si el evento ya terminó, recarga la página.';
        return;
    }
    await recargarTarjeta(tarjeta);
}

// Comentarios ---------------------------------------------------------------------------

async function comentar(evento, tarjeta) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const mensaje = tarjeta.querySelector('[data-mensaje]');
    const texto = formulario.elements.texto.value.trim();
    if (!texto) {
        return;
    }
    const boton = formulario.querySelector('[type="submit"]');
    boton.disabled = true;
    const { error } = await supabase.from('comentarios').insert({ evento_id: tarjeta.dataset.eventoId, texto });
    boton.disabled = false;

    if (error) {
        console.error('No se pudo publicar el comentario.', error);
        mensaje.textContent = 'No se pudo publicar el comentario. Si el evento ya terminó, recarga la página.';
        return;
    }
    await recargarTarjeta(tarjeta);
}

// Crear un evento -----------------------------------------------------------------------

const ventanaEvento = document.getElementById('create-event-popover');
const formularioEvento = ventanaEvento.querySelector('[data-formulario="evento"]');
const mensajeEvento = formularioEvento.querySelector('[data-mensaje]');

function avisarEvento(texto, tipo) {
    mensajeEvento.textContent = texto;
    mensajeEvento.dataset.tipo = tipo;
}

// Al abrir la ventana, la fecha mínima es el momento actual en Buenos Aires.
ventanaEvento.addEventListener('toggle', (evento) => {
    if (evento.newState === 'open') {
        formularioEvento.elements.fecha.min = ahoraParaInput();
        avisarEvento('', 'info');
    }
});

formularioEvento.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const usuario = sesionActual().usuario;
    if (!usuario) {
        pedirInicioDeSesion();
        return;
    }
    const campos = formularioEvento.elements;
    const fechaHora = fechaLocalAIso(campos.fecha.value);
    if (new Date(fechaHora) <= new Date()) {
        avisarEvento('La fecha del evento tiene que ser futura.', 'error');
        return;
    }

    const boton = formularioEvento.querySelector('[type="submit"]');
    boton.disabled = true;
    try {
        avisarEvento('Preparando la imagen…', 'info');
        let imagen;
        try {
            imagen = await comprimirImagen(campos.portada.files[0]);
        } catch (error) {
            console.error('No se pudo preparar la portada.', error);
            avisarEvento(
                error instanceof ImagenDemasiadoPesada
                    ? 'La imagen es demasiado pesada aun después de reducirla. Prueba con otra.'
                    : 'No se pudo leer la imagen. Prueba con otra en formato JPG, PNG o WEBP.',
                'error',
            );
            return;
        }

        // El id del evento se genera acá para usarlo en la ruta de la portada. Así la
        // imagen se sube primero y el evento se guarda una sola vez, ya con su portada.
        const id = crypto.randomUUID();
        const ruta = `${usuario.id}/${id}.${imagen.extension}`;
        avisarEvento('Subiendo la portada…', 'info');
        const subida = await supabase.storage
            .from('portadas')
            .upload(ruta, imagen.blob, { contentType: imagen.blob.type, cacheControl: '31536000' });
        if (subida.error) {
            console.error('No se pudo subir la portada.', subida.error);
            avisarEvento('No se pudo subir la imagen. Intenta de nuevo.', 'error');
            return;
        }

        avisarEvento('Guardando el evento…', 'info');
        const { error } = await supabase.from('eventos').insert({
            id,
            titulo: campos.titulo.value.trim(),
            descripcion: campos.descripcion.value.trim(),
            fecha_hora: fechaHora,
            lugar: campos.lugar.value.trim(),
            portada_path: ruta,
        });
        if (error) {
            console.error('No se pudo guardar el evento.', error);
            // Si el evento no se guardó, la portada no sirve: se borra para no ocupar espacio.
            await supabase.storage.from('portadas').remove([ruta]);
            avisarEvento('No se pudo guardar el evento. Revisa los datos y que la fecha sea futura.', 'error');
            return;
        }

        formularioEvento.reset();
        avisarEvento(
            '¡Listo! Tu evento quedó pendiente de revisión. Aparece en el muro cuando un moderador lo aprueba.',
            'ok',
        );
    } finally {
        boton.disabled = false;
    }
});

// Arranque ------------------------------------------------------------------------------

async function cargarTodo() {
    await Promise.all([cargarMuro(), cargarHistorial({ reiniciar: true })]);
}

await sesionLista;
await cargarTodo();
// Al iniciar o cerrar sesión cambian los botones y el estado de "Me sumo".
document.addEventListener('valhalla:sesion', cargarTodo);
// Si se borra una captura desde la galería, puede desaparecer del historial.
document.addEventListener('valhalla:captura-borrada', () => cargarHistorial({ reiniciar: true }));
