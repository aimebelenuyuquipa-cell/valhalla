// Formato de fechas, nombres y avatares compartido por las páginas. Todas las fechas se muestran en
// la hora de Buenos Aires, sin importar la zona horaria de quien visita el sitio.

const ZONA = 'America/Argentina/Buenos_Aires';
// Argentina no usa horario de verano: la diferencia con UTC es siempre de 3 horas.
const DIFERENCIA_UTC = '-03:00';

const formatoFecha = new Intl.DateTimeFormat('es-AR', {
    timeZone: ZONA,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
});
const formatoHora = new Intl.DateTimeFormat('es-AR', {
    timeZone: ZONA,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
});
const formatoDia = new Intl.DateTimeFormat('es-AR', {
    timeZone: ZONA,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
});
const formatoAnio = new Intl.DateTimeFormat('es-AR', { timeZone: ZONA, year: 'numeric' });
const formatoRelativo = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });

function conMayuscula(texto) {
    return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// "Sábado 12 de diciembre · 18:30". Agrega el año si no es el actual.
export function fechaDeEvento(iso) {
    const fecha = new Date(iso);
    let texto = conMayuscula(formatoFecha.format(fecha));
    if (formatoAnio.format(fecha) !== formatoAnio.format(new Date())) {
        texto += ` de ${formatoAnio.format(fecha)}`;
    }
    return `${texto} · ${formatoHora.format(fecha)}`;
}

// "14 dic 2026", para las tarjetas de la galería.
export function fechaCorta(iso) {
    const partes = Object.fromEntries(
        formatoDia.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]),
    );
    return `${partes.day} ${partes.month.replace('.', '')} ${partes.year}`;
}

// "hace 2 horas", "ayer", "hace 3 días".
export function haceCuanto(iso) {
    const segundos = (new Date(iso).getTime() - Date.now()) / 1000;
    const unidades = [
        ['year', 31536000],
        ['month', 2592000],
        ['day', 86400],
        ['hour', 3600],
        ['minute', 60],
    ];
    for (const [unidad, tamanio] of unidades) {
        if (Math.abs(segundos) >= tamanio) {
            return formatoRelativo.format(Math.round(segundos / tamanio), unidad);
        }
    }
    return 'recién';
}

// Convierte el valor de un <input type="datetime-local"> ("2026-12-20T18:30") a una fecha
// ISO en hora de Buenos Aires, aunque el navegador esté en otra zona horaria.
export function fechaLocalAIso(valor) {
    return new Date(`${valor}:00${DIFERENCIA_UTC}`).toISOString();
}

// Valor para un <input type="datetime-local"> a partir de una fecha ISO, en hora de
// Buenos Aires. Se usa para mostrar la fecha guardada al editar un evento.
export function isoParaInput(iso) {
    const partes = Object.fromEntries(
        new Intl.DateTimeFormat('en-CA', {
            timeZone: ZONA,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        })
            .formatToParts(new Date(iso))
            .map(({ type, value }) => [type, value]),
    );
    return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}`;
}

// Valor mínimo para un <input type="datetime-local">: el minuto actual en Buenos Aires.
export function ahoraParaInput() {
    return isoParaInput(new Date().toISOString());
}

export function inicialDe(nombre) {
    return (nombre ?? '').trim().charAt(0).toUpperCase() || '?';
}

// "1 persona inscrita", "3 personas inscritas", "Sin comentarios"...
export function plural(cantidad, singular, pluralTexto) {
    return `${cantidad} ${cantidad === 1 ? singular : pluralTexto}`;
}

// Dirección del perfil de una cuenta, por ejemplo perfil.html?u=martina_rojas.
export function urlPerfil(nombreUsuario) {
    return `perfil.html?u=${encodeURIComponent(nombreUsuario)}`;
}

// Nombres de las categorías de capturas tal como se muestran. Las claves son los valores
// del tipo categoria_captura de la base de datos.
export const CATEGORIAS = {
    divertido: 'Divertido',
    casual: 'Casual',
    triste: 'Triste',
    polemico: 'Polémico',
    conmovedor: 'Conmovedor',
    romantico: 'Romántico',
};

// Pone en elemento la foto de perfil, o la inicial del nombre si no hay foto o no carga.
export function ponerAvatar(elemento, perfil) {
    const nombre = perfil?.nombre_visible ?? '';
    elemento.replaceChildren();
    if (perfil?.avatar_url) {
        const imagen = document.createElement('img');
        imagen.src = perfil.avatar_url;
        imagen.alt = '';
        imagen.addEventListener('error', () => {
            elemento.textContent = inicialDe(nombre);
        });
        elemento.append(imagen);
    } else {
        elemento.textContent = inicialDe(nombre);
    }
}
