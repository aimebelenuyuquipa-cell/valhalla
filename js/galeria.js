// Galería de capturas: listado de a 12, filtro por categoría, ventana de detalle, "me gusta"
// y el formulario para subir una captura nueva.
// Todo el texto que escriben las personas se muestra con textContent, nunca con innerHTML,
// para que nadie pueda inyectar código en la página.
import { supabase } from './supabase.js';
import { sesionActual, sesionLista, pedirInicioDeSesion, ajustarASesion } from './auth.js';
import { comprimirImagen, ImagenDemasiadoPesada } from './imagenes.js';
import { fechaCorta, fechaDeEvento, plural, ponerAvatar, urlPerfil, CATEGORIAS } from './formato.js';
import { puedeBorrar, borrarCaptura } from './publicaciones.js';

// capturas tiene dos referencias a perfiles (autor y moderador), por eso el autor se pide
// nombrando la clave foránea. "!inner" deja afuera las capturas que no tienen imágenes.
const CAMPOS_CAPTURA = `
    id, autor_id, titulo, categoria, descripcion, ubicacion, created_at,
    autor:perfiles!capturas_autor_id_fkey(nombre_usuario, nombre_visible, avatar_url),
    evento:eventos(titulo, fecha_hora),
    captura_imagenes!inner(path, orden),
    me_gusta(usuario_id)
`;

const POR_PAGINA = 12;
const MAXIMO_IMAGENES = 5;

const galeria = document.querySelector('[data-galeria]');
const filtro = document.querySelector('[data-filtro]');
const botonCargarMas = document.querySelector('[data-accion="cargar-mas"]');
const plantillaCaptura = document.getElementById('plantilla-captura');
const ventanaDetalle = document.getElementById('capture-detail-popover');

// Capturas que se muestran en la página, por id. Las usan la tarjeta y la ventana de detalle
// para mostrar el mismo total de "me gusta".
const capturas = new Map();
let categoriaElegida = '';
let cargadas = 0;
// Número de la última consulta pedida. Si alguien cambia de categoría antes de que llegue la
// respuesta anterior, esa respuesta vieja se descarta para no mezclar categorías.
let consultaActual = 0;

// Consultas -----------------------------------------------------------------------------

// Las políticas de la base dejan ver sus capturas pendientes a quien las subió y todas a los
// moderadores. La galería es pública, así que pide solo las aprobadas para que todos vean lo
// mismo.
function consultaCapturas() {
    return supabase
        .from('capturas')
        .select(CAMPOS_CAPTURA)
        .eq('estado', 'aprobado');
}

function urlImagen(path) {
    return supabase.storage.from('capturas').getPublicUrl(path).data.publicUrl;
}

// Un enlace al perfil del autor. Si el perfil no llegó, queda solo el nombre.
function enlazarPerfil(enlace, perfil) {
    enlace.textContent = perfil?.nombre_visible ?? 'Alguien';
    if (perfil?.nombre_usuario) {
        enlace.href = urlPerfil(perfil.nombre_usuario);
    } else {
        enlace.removeAttribute('href');
    }
}

function imagenesOrdenadas(captura) {
    return [...captura.captura_imagenes].sort((a, b) => a.orden - b.orden);
}

// Me gusta ------------------------------------------------------------------------------

function meGustaDe(captura) {
    const usuario = sesionActual().usuario;
    const lista = captura.me_gusta ?? [];
    return {
        cantidad: lista.length,
        marcado: Boolean(usuario) && lista.some((m) => m.usuario_id === usuario.id),
    };
}

function pintarMeGusta(boton, captura) {
    const { cantidad, marcado } = meGustaDe(captura);
    boton.setAttribute('aria-pressed', String(marcado));
    boton.querySelector('[aria-hidden="true"]').textContent = marcado ? '♥' : '♡';
    boton.querySelector('[data-me-gusta-cantidad]').textContent = cantidad;
}

// Actualiza todos los botones de una captura: el de su tarjeta y el de la ventana de detalle.
function actualizarBotonesMeGusta(id) {
    const captura = capturas.get(id);
    for (const boton of document.querySelectorAll(`[data-captura-id="${id}"] [data-accion="me-gusta"]`)) {
        pintarMeGusta(boton, captura);
    }
}

async function alternarMeGusta(id, mensaje) {
    const usuario = sesionActual().usuario;
    if (!usuario) {
        pedirInicioDeSesion();
        return;
    }
    const captura = capturas.get(id);
    const { marcado } = meGustaDe(captura);
    const botones = document.querySelectorAll(`[data-captura-id="${id}"] [data-accion="me-gusta"]`);
    botones.forEach((boton) => (boton.disabled = true));

    const { error } = marcado
        ? await supabase.from('me_gusta').delete().eq('captura_id', id).eq('usuario_id', usuario.id)
        : await supabase.from('me_gusta').insert({ captura_id: id });

    botones.forEach((boton) => (boton.disabled = false));
    if (error) {
        console.error('No se pudo actualizar el me gusta.', error);
        if (mensaje) {
            mensaje.textContent = 'No se pudo guardar tu "me gusta". Intenta de nuevo.';
        }
        return;
    }
    captura.me_gusta = marcado
        ? captura.me_gusta.filter((m) => m.usuario_id !== usuario.id)
        : [...captura.me_gusta, { usuario_id: usuario.id }];
    actualizarBotonesMeGusta(id);
}

// Tarjetas ------------------------------------------------------------------------------

function crearTarjeta(captura) {
    const columna = plantillaCaptura.content.firstElementChild.cloneNode(true);
    const campo = (nombre) => columna.querySelector(`[data-${nombre}]`);
    const imagenes = imagenesOrdenadas(captura);
    columna.dataset.capturaId = captura.id;

    campo('imagen').src = urlImagen(imagenes[0].path);
    campo('cantidad-imagenes').textContent = plural(imagenes.length, 'imagen', 'imágenes');
    campo('categoria').textContent = CATEGORIAS[captura.categoria];
    campo('fecha').dateTime = captura.created_at;
    campo('fecha').textContent = fechaCorta(captura.created_at);
    campo('titulo').textContent = captura.titulo;
    campo('descripcion').textContent = captura.descripcion ?? '';
    ponerAvatar(campo('autor-avatar'), captura.autor);
    enlazarPerfil(campo('autor-nombre'), captura.autor);

    const miniatura = columna.querySelector('.capture-thumb');
    miniatura.setAttribute('aria-label', `Ver la captura «${captura.titulo}»`);
    for (const boton of columna.querySelectorAll('[data-accion="ver-captura"]')) {
        boton.addEventListener('click', () => abrirDetalle(captura.id));
    }
    const botonMeGusta = columna.querySelector('[data-accion="me-gusta"]');
    pintarMeGusta(botonMeGusta, captura);
    botonMeGusta.addEventListener('click', () => alternarMeGusta(captura.id));

    ajustarASesion(columna);
    return columna;
}

function mostrarEstado(texto) {
    const columna = document.createElement('div');
    columna.className = 'col-12';
    const mensaje = document.createElement('p');
    mensaje.className = 'feed-message';
    mensaje.textContent = texto;
    columna.append(mensaje);
    galeria.replaceChildren(columna);
}

// Listado y filtro ----------------------------------------------------------------------

async function cargarGaleria({ reiniciar }) {
    const mia = ++consultaActual;
    const desde = reiniciar ? 0 : cargadas;
    let consulta = consultaCapturas();
    if (categoriaElegida) {
        consulta = consulta.eq('categoria', categoriaElegida);
    }
    // El orden por id desempata capturas creadas en el mismo instante, para que ninguna se
    // repita ni se saltee entre páginas. Se pide una más de las que se muestran para saber si
    // hay otra página.
    const { data, error } = await consulta
        .order('created_at', { ascending: false })
        .order('id')
        .range(desde, desde + POR_PAGINA);
    if (mia !== consultaActual) {
        return;
    }
    if (error) {
        console.error('No se pudieron cargar las capturas.', error);
        mostrarEstado('No se pudieron cargar las capturas. Recarga la página para intentar de nuevo.');
        botonCargarMas.hidden = true;
        return;
    }
    const pagina = data.slice(0, POR_PAGINA);
    if (reiniciar) {
        galeria.replaceChildren();
    }
    cargadas = desde;
    if (cargadas === 0 && pagina.length === 0) {
        mostrarEstado(
            categoriaElegida
                ? `Todavía no hay capturas en la categoría ${CATEGORIAS[categoriaElegida]}.`
                : 'Todavía no hay capturas. ¿Subes la primera?',
        );
    } else {
        for (const captura of pagina) {
            capturas.set(captura.id, captura);
        }
        galeria.append(...pagina.map(crearTarjeta));
    }
    cargadas += pagina.length;
    botonCargarMas.hidden = data.length <= POR_PAGINA;
}

filtro.addEventListener('click', async (evento) => {
    const boton = evento.target.closest('button');
    if (!boton || boton.value === categoriaElegida) {
        return;
    }
    categoriaElegida = boton.value;
    for (const otro of filtro.querySelectorAll('button')) {
        otro.setAttribute('aria-pressed', String(otro === boton));
    }
    await cargarGaleria({ reiniciar: true });
});

botonCargarMas.addEventListener('click', async () => {
    botonCargarMas.disabled = true;
    await cargarGaleria({ reiniciar: false });
    botonCargarMas.disabled = false;
});

// Ventana de detalle --------------------------------------------------------------------

function mostrarImagen(captura, indice) {
    const imagenes = imagenesOrdenadas(captura);
    const principal = ventanaDetalle.querySelector('[data-imagen-principal]');
    principal.src = urlImagen(imagenes[indice].path);
    principal.alt = `Imagen ${indice + 1} de ${imagenes.length} de «${captura.titulo}»`;
    ventanaDetalle.querySelectorAll('[data-miniaturas] button').forEach((boton, i) => {
        boton.setAttribute('aria-pressed', String(i === indice));
    });
}

function llenarDetalle(captura) {
    const campo = (nombre) => ventanaDetalle.querySelector(`[data-${nombre}]`);
    const imagenes = imagenesOrdenadas(captura);
    ventanaDetalle.dataset.capturaId = captura.id;

    campo('categoria').textContent = CATEGORIAS[captura.categoria].toUpperCase();
    campo('titulo').textContent = captura.titulo;
    campo('descripcion').textContent = captura.descripcion ?? '';
    campo('descripcion').hidden = !captura.descripcion;
    campo('ubicacion').textContent = captura.ubicacion ?? '';
    campo('fila-ubicacion').hidden = !captura.ubicacion;
    campo('evento').textContent = captura.evento
        ? `${captura.evento.titulo} (${fechaDeEvento(captura.evento.fecha_hora)})`
        : '';
    campo('fila-evento').hidden = !captura.evento;
    ponerAvatar(campo('autor-avatar'), captura.autor);
    enlazarPerfil(campo('autor-nombre'), captura.autor);
    campo('acciones-detalle').hidden = !puedeBorrar(captura.autor_id);
    campo('fecha').dateTime = captura.created_at;
    campo('fecha').textContent = fechaCorta(captura.created_at);
    campo('mensaje').textContent = '';
    pintarMeGusta(ventanaDetalle.querySelector('[data-accion="me-gusta"]'), captura);

    // Con una sola imagen no hacen falta miniaturas.
    const miniaturas = campo('miniaturas');
    miniaturas.replaceChildren();
    miniaturas.hidden = imagenes.length < 2;
    imagenes.forEach((imagen, indice) => {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.setAttribute('aria-label', `Ver la imagen ${indice + 1} de ${imagenes.length}`);
        const miniatura = document.createElement('img');
        miniatura.src = urlImagen(imagen.path);
        miniatura.alt = '';
        miniatura.loading = 'lazy';
        boton.append(miniatura);
        boton.addEventListener('click', () => mostrarImagen(captura, indice));
        miniaturas.append(boton);
    });
    mostrarImagen(captura, 0);
}

// Abre el detalle de una captura. Si no está en la página (por ejemplo, una captura del
// historial de eventos que no se cargó en la galería), la pide a la base de datos.
async function abrirDetalle(id) {
    if (!capturas.has(id)) {
        const { data, error } = await consultaCapturas().eq('id', id).maybeSingle();
        if (error || !data) {
            console.error('No se pudo abrir la captura.', error);
            return;
        }
        capturas.set(id, data);
    }
    llenarDetalle(capturas.get(id));
    ventanaDetalle.showPopover();
}

ventanaDetalle.querySelector('[data-accion="me-gusta"]').addEventListener('click', () => {
    alternarMeGusta(ventanaDetalle.dataset.capturaId, ventanaDetalle.querySelector('[data-mensaje]'));
});

ventanaDetalle.querySelector('[data-accion="borrar-captura"]').addEventListener('click', async () => {
    const id = ventanaDetalle.dataset.capturaId;
    if (await borrarCaptura(capturas.get(id))) {
        ventanaDetalle.hidePopover();
        capturas.delete(id);
        // La captura puede estar también en el historial de eventos: se recarga todo.
        await recargar();
        document.dispatchEvent(new CustomEvent('valhalla:captura-borrada', { detail: { id } }));
    }
});

// Las capturas vinculadas a un evento del historial piden abrir su detalle con este evento.
document.addEventListener('valhalla:ver-captura', (evento) => abrirDetalle(evento.detail.id));

// Subir una captura ---------------------------------------------------------------------

const ventanaSubida = document.getElementById('create-capture-popover');
const formulario = ventanaSubida.querySelector('[data-formulario="captura"]');
const mensajeSubida = formulario.querySelector('[data-mensaje]');
const textoArchivos = formulario.querySelector('[data-archivos-elegidos]');
const TEXTO_ARCHIVOS = textoArchivos.textContent;

function avisar(texto, tipo) {
    mensajeSubida.textContent = texto;
    mensajeSubida.dataset.tipo = tipo;
}

// Lista los eventos aprobados que ya terminaron, del más reciente al más viejo. Se piden
// solo los aprobados porque los moderadores también pueden ver los pendientes.
async function cargarEventosPasados() {
    const selector = formulario.elements.evento;
    const { data, error } = await supabase
        .from('eventos')
        .select('id, titulo, fecha_hora')
        .eq('estado', 'aprobado')
        .eq('evento_activo', false)
        .order('fecha_hora', { ascending: false })
        .limit(50);
    if (error) {
        console.error('No se pudieron cargar los eventos pasados.', error);
        return;
    }
    const elegido = selector.value;
    selector.replaceChildren(new Option('Ninguno', ''));
    for (const evento of data) {
        selector.append(new Option(`${evento.titulo} · ${fechaCorta(evento.fecha_hora)}`, evento.id));
    }
    selector.value = data.some((e) => e.id === elegido) ? elegido : '';
}

ventanaSubida.addEventListener('toggle', (evento) => {
    if (evento.newState === 'open') {
        avisar('', 'info');
        cargarEventosPasados();
    }
});

formulario.elements.imagenes.addEventListener('change', () => {
    const cantidad = formulario.elements.imagenes.files.length;
    textoArchivos.textContent = cantidad ? plural(cantidad, 'imagen elegida', 'imágenes elegidas') : TEXTO_ARCHIVOS;
    avisar(cantidad > MAXIMO_IMAGENES ? `Elige hasta ${MAXIMO_IMAGENES} imágenes.` : '', 'error');
});

formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const usuario = sesionActual().usuario;
    if (!usuario) {
        pedirInicioDeSesion();
        return;
    }
    const campos = formulario.elements;
    const archivos = [...campos.imagenes.files];
    if (archivos.length === 0 || archivos.length > MAXIMO_IMAGENES) {
        avisar(`Elige entre 1 y ${MAXIMO_IMAGENES} imágenes.`, 'error');
        return;
    }

    const boton = formulario.querySelector('[type="submit"]');
    boton.disabled = true;
    // Rutas ya subidas, para borrarlas si algo falla después.
    const subidas = [];
    try {
        const comprimidas = [];
        for (const [indice, archivo] of archivos.entries()) {
            avisar(`Preparando la imagen ${indice + 1} de ${archivos.length}…`, 'info');
            try {
                comprimidas.push(await comprimirImagen(archivo));
            } catch (error) {
                console.error('No se pudo preparar una imagen.', error);
                avisar(
                    error instanceof ImagenDemasiadoPesada
                        ? `La imagen ${indice + 1} es demasiado pesada aun después de reducirla. Prueba con otra.`
                        : `No se pudo leer la imagen ${indice + 1}. Prueba con otra en formato JPG, PNG o WEBP.`,
                    'error',
                );
                return;
            }
        }

        // El id de la captura se genera acá para usarlo en las rutas de las imágenes:
        // USUARIO_ID/CAPTURA_ID/ORDEN.webp. Primero se suben las imágenes, después se guarda
        // la captura y por último la lista de sus imágenes.
        const id = crypto.randomUUID();
        const filas = [];
        for (const [indice, imagen] of comprimidas.entries()) {
            avisar(`Subiendo la imagen ${indice + 1} de ${comprimidas.length}…`, 'info');
            const orden = indice + 1;
            const ruta = `${usuario.id}/${id}/${orden}.${imagen.extension}`;
            const subida = await supabase.storage
                .from('capturas')
                .upload(ruta, imagen.blob, { contentType: imagen.blob.type, cacheControl: '31536000' });
            if (subida.error) {
                console.error('No se pudo subir una imagen.', subida.error);
                avisar('No se pudo subir una de las imágenes. Intenta de nuevo.', 'error');
                return;
            }
            subidas.push(ruta);
            filas.push({ captura_id: id, orden, path: ruta });
        }

        avisar('Guardando la captura…', 'info');
        const guardada = await supabase.from('capturas').insert({
            id,
            titulo: campos.titulo.value.trim(),
            categoria: campos.categoria.value,
            descripcion: campos.descripcion.value.trim() || null,
            ubicacion: campos.ubicacion.value.trim() || null,
            evento_id: campos.evento.value || null,
        });
        if (guardada.error) {
            console.error('No se pudo guardar la captura.', guardada.error);
            avisar('No se pudo guardar la captura. Revisa los datos e intenta de nuevo.', 'error');
            return;
        }
        const conImagenes = await supabase.from('captura_imagenes').insert(filas);
        if (conImagenes.error) {
            console.error('No se pudieron guardar las imágenes de la captura.', conImagenes.error);
            // Una captura sin imágenes no sirve: se borra para que no quede a medias.
            await supabase.from('capturas').delete().eq('id', id);
            avisar('No se pudo guardar la captura. Intenta de nuevo.', 'error');
            return;
        }

        subidas.length = 0;
        formulario.reset();
        textoArchivos.textContent = TEXTO_ARCHIVOS;
        avisar(
            '¡Listo! Tu captura quedó pendiente de revisión. Aparece en la galería cuando un moderador la aprueba.',
            'ok',
        );
    } finally {
        // Si algo falló, las imágenes subidas no sirven: se borran para no ocupar espacio.
        if (subidas.length > 0) {
            await supabase.storage.from('capturas').remove(subidas);
        }
        boton.disabled = false;
    }
});

// Arranque ------------------------------------------------------------------------------

async function recargar() {
    capturas.clear();
    await cargarGaleria({ reiniciar: true });
}

await sesionLista;
await recargar();
// Al iniciar o cerrar sesión cambian los botones y el estado de los "me gusta".
document.addEventListener('valhalla:sesion', recargar);
