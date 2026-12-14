// Cliente de Supabase compartido por todas las páginas. Los demás módulos lo importan
// desde acá para que haya una sola sesión de usuario en todo el sitio.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { entorno, SUPABASE_URL, SUPABASE_CLAVE_PUBLICA } from './config.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_CLAVE_PUBLICA);

export { entorno };

// Comprueba que el proyecto responde y acepta la clave pública. El endpoint de salud
// de Auth existe en todos los proyectos, aunque la base todavía no tenga tablas.
export async function verificarConexion() {
    try {
        const respuesta = await fetch(`${SUPABASE_URL}/auth/v1/health`, {
            headers: { apikey: SUPABASE_CLAVE_PUBLICA },
        });
        if (respuesta.ok) {
            console.info(`Supabase conectado (${entorno}).`);
        } else {
            console.error(`Supabase respondió con el código HTTP ${respuesta.status} (${entorno}).`);
        }
    } catch (error) {
        console.error(`No se pudo conectar con Supabase (${entorno}).`, error);
    }
}

// En desarrollo, el estado de la conexión queda a la vista en la consola del navegador.
if (entorno === 'desarrollo') {
    verificarConexion();
}
