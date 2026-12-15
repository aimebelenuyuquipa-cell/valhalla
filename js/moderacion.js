// Panel de moderación: lista los eventos pendientes y permite aprobarlos o rechazarlos.
// La redirección de quien no es moderador es solo por comodidad; lo que impide moderar
// sin permiso son las políticas de la base de datos.
import { supabase } from './supabase.js';
import { sesionLista, esModerador } from './auth.js';
import { fechaDeEvento, haceCuanto } from './formato.js';

const lista = document.querySelector('[data-pendientes]');
const plantilla = document.getElementById('plantilla-pendiente');

function salirSiNoModera() {
    if (!esModerador()) {
        window.location.replace('index.html');
        return true;
    }
    return false;
}

function mostrarEstado(texto) {
    const mensaje = document.createElement('p');
    mensaje.className = 'feed-message';
    mensaje.textContent = texto;
    lista.replaceChildren(mensaje);
}

function crearTarjeta(evento) {
    const tarjeta = plantilla.content.firstElementChild.cloneNode(true);
    const campo = (nombre) => tarjeta.querySelector(`[data-${nombre}]`);

    if (evento.portada_path) {
        campo('portada').src = supabase.storage.from('portadas').getPublicUrl(evento.portada_path).data.publicUrl;
        campo('portada').hidden = false;
    }
    campo('fecha').textContent = fechaDeEvento(evento.fecha_hora);
    campo('titulo').textContent = evento.titulo;
    campo('descripcion').textContent = evento.descripcion;
    campo('lugar').textContent = evento.lugar;
    campo('autor').textContent = `${evento.autor?.nombre_visible ?? 'Alguien'} (@${evento.autor?.nombre_usuario ?? '?'})`;
    campo('enviado').textContent = `enviado ${haceCuanto(evento.created_at)}`;
    campo('fecha-pasada').hidden = evento.evento_activo;

    const formulario = tarjeta.querySelector('[data-formulario="moderar"]');
    formulario.addEventListener('submit', (e) => moderar(e, evento.id, tarjeta));
    return tarjeta;
}

async function cargarPendientes() {
    const { data, error } = await supabase
        .from('eventos')
        .select(`id, titulo, descripcion, fecha_hora, lugar, portada_path, created_at, evento_activo,
            autor:perfiles!eventos_autor_id_fkey(nombre_visible, nombre_usuario)`)
        .eq('estado', 'pendiente')
        .order('created_at');
    if (error) {
        console.error('No se pudieron cargar los eventos pendientes.', error);
        mostrarEstado('No se pudieron cargar los eventos pendientes. Recarga la página para intentar de nuevo.');
        return;
    }
    if (data.length === 0) {
        mostrarEstado('No hay eventos pendientes. ¡Todo al día!');
        return;
    }
    lista.replaceChildren(...data.map(crearTarjeta));
}

async function moderar(evento, eventoId, tarjeta) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const estado = evento.submitter.value;
    const mensaje = formulario.querySelector('[data-mensaje]');
    const botones = formulario.querySelectorAll('button');
    const motivo = formulario.elements.motivo.value.trim();

    botones.forEach((boton) => (boton.disabled = true));
    // Quién revisó y cuándo lo completa la base de datos.
    const { data, error } = await supabase
        .from('eventos')
        .update({ estado, motivo_rechazo: estado === 'rechazado' && motivo ? motivo : null })
        .eq('id', eventoId)
        .select('id');
    botones.forEach((boton) => (boton.disabled = false));

    // Si la base no dejó modificar el evento, no devuelve error sino cero filas.
    if (error || data.length === 0) {
        console.error('No se pudo moderar el evento.', error);
        mensaje.textContent = 'No se pudo guardar la decisión. Recarga la página e intenta de nuevo.';
        mensaje.dataset.tipo = 'error';
        return;
    }

    tarjeta.remove();
    if (!lista.querySelector('.discussion-card')) {
        mostrarEstado('No hay eventos pendientes. ¡Todo al día!');
    }
}

await sesionLista;
if (!salirSiNoModera()) {
    await cargarPendientes();
}
// Si se cierra la sesión desde esta página, vuelve a la portada.
document.addEventListener('valhalla:sesion', salirSiNoModera);
