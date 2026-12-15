// Borrado de eventos y capturas, compartido por la portada y el perfil. Quién puede borrar
// lo deciden las políticas de la base de datos: el autor y los moderadores.
import { supabase } from './supabase.js';
import { sesionActual, esModerador } from './auth.js';

// Solo sirve para mostrar u ocultar el botón de borrar.
export function puedeBorrar(autorId) {
    const usuario = sesionActual().usuario;
    return Boolean(usuario) && (usuario.id === autorId || esModerador());
}

// Borra una fila y devuelve true si la base la borró. Cuando una política no deja borrar,
// Supabase no devuelve un error sino cero filas.
async function borrarFila(tabla, id) {
    const { data, error } = await supabase.from(tabla).delete().eq('id', id).select('id');
    if (error || data.length === 0) {
        console.error(`No se pudo borrar la fila de ${tabla}.`, error);
        return false;
    }
    return true;
}

// Los archivos se borran después de la fila. Si fallara al revés, la publicación quedaría
// con imágenes rotas; así, en el peor caso, queda un archivo sin usar en Storage.
async function borrarArchivos(bucket, rutas) {
    if (rutas.length === 0) {
        return;
    }
    const { error } = await supabase.storage.from(bucket).remove(rutas);
    if (error) {
        console.error(`No se pudieron borrar los archivos de ${bucket}.`, error);
    }
}

// Pide confirmación y borra el evento con sus inscripciones, sus comentarios y su portada.
// Devuelve true si se borró.
export async function borrarEvento(evento) {
    const pregunta = `¿Borrar el evento «${evento.titulo}»? También se borran sus inscripciones y sus comentarios. No se puede deshacer.`;
    if (!window.confirm(pregunta)) {
        return false;
    }
    if (!(await borrarFila('eventos', evento.id))) {
        window.alert('No se pudo borrar el evento. Recarga la página e intenta de nuevo.');
        return false;
    }
    await borrarArchivos('portadas', evento.portada_path ? [evento.portada_path] : []);
    return true;
}

// Pide confirmación y borra la captura con sus imágenes y sus "me gusta". Devuelve true si
// se borró. Las rutas de las imágenes se leen antes, porque al borrar la captura se borra
// también su lista de imágenes.
export async function borrarCaptura(captura) {
    const pregunta = `¿Borrar la captura «${captura.titulo}»? También se borran sus imágenes y sus "me gusta". No se puede deshacer.`;
    if (!window.confirm(pregunta)) {
        return false;
    }
    const rutas = captura.captura_imagenes.map((imagen) => imagen.path);
    if (!(await borrarFila('capturas', captura.id))) {
        window.alert('No se pudo borrar la captura. Recarga la página e intenta de nuevo.');
        return false;
    }
    await borrarArchivos('capturas', rutas);
    return true;
}

// Solo los moderadores borran comentarios.
export async function borrarComentario(comentario) {
    if (!window.confirm('¿Borrar este comentario? No se puede deshacer.')) {
        return false;
    }
    if (!(await borrarFila('comentarios', comentario.id))) {
        window.alert('No se pudo borrar el comentario. Recarga la página e intenta de nuevo.');
        return false;
    }
    return true;
}
