// Datos de conexión de los dos proyectos de Supabase (ver "Entornos" en docs/PLAN.md).
// La URL y la clave pública están pensadas para usarse en el navegador: lo que protege
// los datos son las políticas RLS de la base. La clave service_role nunca va acá.

const PROYECTOS = {
    produccion: {
        url: 'PRODUCCION_URL',
        clavePublica: 'PRODUCCION_CLAVE_PUBLICA',
    },
    desarrollo: {
        url: 'https://ujekppekusrpsiievyga.supabase.co',
        clavePublica: 'sb_publishable_CDojxAXog-E885DHuUmUvw_TX2uMfbK',
    },
};

// El sitio publicado en GitHub Pages usa producción; cualquier otra dirección
// (Live Server, otro servidor local) usa desarrollo.
const HOST_PRODUCCION = 'aimebelenuyuquipa-cell.github.io';

export const entorno = window.location.hostname === HOST_PRODUCCION ? 'produccion' : 'desarrollo';

const proyecto = PROYECTOS[entorno];

// Un marcador sin reemplazar haría fallar a supabase-js con un mensaje poco claro.
if (!proyecto.url.startsWith('https://') || proyecto.clavePublica.endsWith('_CLAVE_PUBLICA')) {
    throw new Error(`Falta configurar el proyecto de Supabase de ${entorno} en js/config.js.`);
}

export const SUPABASE_URL = proyecto.url;
export const SUPABASE_CLAVE_PUBLICA = proyecto.clavePublica;
