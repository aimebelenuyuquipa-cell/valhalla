// Contadores de la portada: cuántos eventos y cuántas capturas aprobados hay.
import { supabase } from './supabase.js';

const lista = document.querySelector('[data-contadores]');

// Pide solo la cantidad (head: true), sin traer las filas. Se filtra por "aprobado" porque
// los moderadores también pueden leer lo pendiente.
async function contar(tabla) {
    const { count, error } = await supabase
        .from(tabla)
        .select('id', { count: 'exact', head: true })
        .eq('estado', 'aprobado');
    if (error) {
        throw error;
    }
    return count;
}

async function actualizarContadores() {
    try {
        const [eventos, capturas] = await Promise.all([contar('eventos'), contar('capturas')]);
        lista.querySelector('[data-contador="eventos"]').textContent = eventos;
        lista.querySelector('[data-contador="capturas"]').textContent = capturas;
        lista.hidden = false;
    } catch (error) {
        // Sin los números la portada sigue funcionando: solo se ocultan.
        console.error('No se pudieron cargar los contadores.', error);
        lista.hidden = true;
    }
}

await actualizarContadores();
// Al borrar un evento o una captura, o al cambiar de sesión, los números pueden cambiar.
document.addEventListener('valhalla:evento-borrado', actualizarContadores);
document.addEventListener('valhalla:captura-borrada', actualizarContadores);
document.addEventListener('valhalla:sesion', actualizarContadores);
