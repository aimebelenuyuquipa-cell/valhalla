// Panel de moderación: lista los eventos y las capturas pendientes y permite aprobarlos o
// rechazarlos. La redirección de quien no es moderador es solo por comodidad; lo que impide
// moderar sin permiso son las políticas de la base de datos.
import { supabase } from './supabase.js';
import { sesionLista, esModerador } from './auth.js';
import { fechaDeEvento, haceCuanto, plural, urlPerfil, CATEGORIAS } from './formato.js';

// Cada tipo de contenido pendiente: su tabla, lo que se pide de ella, cómo se arma la
// tarjeta y el mensaje cuando no queda nada.
const SECCIONES = {
    eventos: {
        tabla: 'eventos',
        campos: `id, titulo, descripcion, fecha_hora, lugar, portada_path, created_at, evento_activo,
            autor:perfiles!eventos_autor_id_fkey(nombre_visible, nombre_usuario)`,
        crear: crearTarjetaEvento,
        vacio: 'No hay eventos pendientes. ¡Todo al día!',
        error: 'No se pudieron cargar los eventos pendientes. Recarga la página para intentar de nuevo.',
    },
    capturas: {
        tabla: 'capturas',
        campos: `id, titulo, categoria, descripcion, ubicacion, created_at,
            autor:perfiles!capturas_autor_id_fkey(nombre_visible, nombre_usuario),
            evento:eventos(titulo, fecha_hora),
            captura_imagenes(path, orden)`,
        crear: crearTarjetaCaptura,
        vacio: 'No hay capturas pendientes. ¡Todo al día!',
        error: 'No se pudieron cargar las capturas pendientes. Recarga la página para intentar de nuevo.',
    },
};

function salirSiNoModera() {
    if (!esModerador()) {
        window.location.replace('index.html');
        return true;
    }
    return false;
}

function contenedorDe(nombre) {
    return document.querySelector(`[data-pendientes="${nombre}"]`);
}

function mostrarEstado(contenedor, texto) {
    const mensaje = document.createElement('p');
    mensaje.className = 'feed-message';
    mensaje.textContent = texto;
    contenedor.replaceChildren(mensaje);
}

// Muestra "Nombre (@usuario)" con un enlace al perfil, por si hace falta ver qué más
// publicó esa cuenta antes de decidir.
function enlazarAutor(enlace, autor) {
    enlace.textContent = `${autor?.nombre_visible ?? 'Alguien'} (@${autor?.nombre_usuario ?? '?'})`;
    if (autor?.nombre_usuario) {
        enlace.href = urlPerfil(autor.nombre_usuario);
    }
}

function crearTarjetaEvento(evento) {
    const tarjeta = document.getElementById('plantilla-pendiente').content.firstElementChild.cloneNode(true);
    const campo = (nombre) => tarjeta.querySelector(`[data-${nombre}]`);

    if (evento.portada_path) {
        campo('portada').src = supabase.storage.from('portadas').getPublicUrl(evento.portada_path).data.publicUrl;
        campo('portada').hidden = false;
    }
    campo('fecha').textContent = fechaDeEvento(evento.fecha_hora);
    campo('titulo').textContent = evento.titulo;
    campo('descripcion').textContent = evento.descripcion;
    campo('lugar').textContent = evento.lugar;
    enlazarAutor(campo('autor'), evento.autor);
    campo('enviado').textContent = `enviado ${haceCuanto(evento.created_at)}`;
    campo('fecha-pasada').hidden = evento.evento_activo;
    return tarjeta;
}

function crearTarjetaCaptura(captura) {
    const tarjeta = document.getElementById('plantilla-captura-pendiente').content.firstElementChild.cloneNode(true);
    const campo = (nombre) => tarjeta.querySelector(`[data-${nombre}]`);
    const imagenes = [...captura.captura_imagenes].sort((a, b) => a.orden - b.orden);

    // Se muestran todas las imágenes, porque cualquiera de ellas puede ser un motivo para
    // rechazar la captura.
    for (const [indice, imagen] of imagenes.entries()) {
        const enlace = document.createElement('a');
        enlace.href = supabase.storage.from('capturas').getPublicUrl(imagen.path).data.publicUrl;
        enlace.target = '_blank';
        enlace.rel = 'noopener';
        enlace.setAttribute('aria-label', `Abrir la imagen ${indice + 1} de ${imagenes.length} en otra pestaña`);
        const miniatura = document.createElement('img');
        miniatura.src = enlace.href;
        miniatura.alt = '';
        miniatura.loading = 'lazy';
        enlace.append(miniatura);
        campo('imagenes').append(enlace);
    }
    campo('categoria').textContent = CATEGORIAS[captura.categoria];
    campo('cantidad-imagenes').textContent = plural(imagenes.length, 'imagen', 'imágenes');
    campo('titulo').textContent = captura.titulo;
    campo('descripcion').textContent = captura.descripcion ?? '';
    campo('descripcion').hidden = !captura.descripcion;
    campo('ubicacion').textContent = captura.ubicacion ?? '';
    campo('fila-ubicacion').hidden = !captura.ubicacion;
    campo('evento').textContent = captura.evento ? `Evento: ${captura.evento.titulo}` : '';
    campo('fila-evento').hidden = !captura.evento;
    enlazarAutor(campo('autor'), captura.autor);
    campo('enviado').textContent = `enviada ${haceCuanto(captura.created_at)}`;
    return tarjeta;
}

async function cargarPendientes(nombre) {
    const seccion = SECCIONES[nombre];
    const contenedor = contenedorDe(nombre);
    const { data, error } = await supabase
        .from(seccion.tabla)
        .select(seccion.campos)
        .eq('estado', 'pendiente')
        .order('created_at');
    if (error) {
        console.error(`No se pudieron cargar los ${nombre} pendientes.`, error);
        mostrarEstado(contenedor, seccion.error);
        return;
    }
    if (data.length === 0) {
        mostrarEstado(contenedor, seccion.vacio);
        return;
    }
    contenedor.replaceChildren(
        ...data.map((fila) => {
            const tarjeta = seccion.crear(fila);
            tarjeta
                .querySelector('[data-formulario="moderar"]')
                .addEventListener('submit', (e) => moderar(e, nombre, fila.id, tarjeta));
            return tarjeta;
        }),
    );
}

async function moderar(evento, nombre, id, tarjeta) {
    evento.preventDefault();
    const seccion = SECCIONES[nombre];
    const formulario = evento.currentTarget;
    const estado = evento.submitter.value;
    const mensaje = formulario.querySelector('[data-mensaje]');
    const botones = formulario.querySelectorAll('button');
    const motivo = formulario.elements.motivo.value.trim();

    botones.forEach((boton) => (boton.disabled = true));
    // Quién revisó y cuándo lo completa la base de datos.
    const { data, error } = await supabase
        .from(seccion.tabla)
        .update({ estado, motivo_rechazo: estado === 'rechazado' && motivo ? motivo : null })
        .eq('id', id)
        .select('id');
    botones.forEach((boton) => (boton.disabled = false));

    // Si la base no dejó modificar la fila, no devuelve error sino cero filas.
    if (error || data.length === 0) {
        console.error('No se pudo guardar la decisión.', error);
        mensaje.textContent = 'No se pudo guardar la decisión. Recarga la página e intenta de nuevo.';
        mensaje.dataset.tipo = 'error';
        return;
    }

    tarjeta.remove();
    const contenedor = contenedorDe(nombre);
    if (!contenedor.querySelector('.discussion-card')) {
        mostrarEstado(contenedor, seccion.vacio);
    }
}

await sesionLista;
if (!salirSiNoModera()) {
    await Promise.all(Object.keys(SECCIONES).map(cargarPendientes));
}
// Si se cierra la sesión desde esta página, vuelve a la portada.
document.addEventListener('valhalla:sesion', salirSiNoModera);
