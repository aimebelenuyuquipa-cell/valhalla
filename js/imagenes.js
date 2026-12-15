// Compresión de imágenes en el navegador antes de subirlas a Supabase Storage.
// Reducir el tamaño acá ahorra espacio (el plan gratuito tiene 1 GB) y tráfico.

const ANCHO_MAXIMO = 1920;
const CALIDAD = 0.8;
const PESO_MAXIMO = 1024 * 1024; // 1 MB, el mismo límite que tienen los buckets.

export class ImagenDemasiadoPesada extends Error {}

function cargar(archivo) {
    return new Promise((resolver, rechazar) => {
        const url = URL.createObjectURL(archivo);
        const imagen = new Image();
        imagen.onload = () => {
            URL.revokeObjectURL(url);
            resolver(imagen);
        };
        imagen.onerror = () => {
            URL.revokeObjectURL(url);
            rechazar(new Error('El archivo no es una imagen que el navegador pueda abrir.'));
        };
        imagen.src = url;
    });
}

function exportar(canvas, tipo) {
    return new Promise((resolver) => canvas.toBlob(resolver, tipo, CALIDAD));
}

// Devuelve { blob, extension } con la imagen reducida a 1920 px de ancho como máximo.
// Usa WEBP; si el navegador no sabe generarlo (devuelve otro formato), usa JPEG.
export async function comprimirImagen(archivo) {
    const imagen = await cargar(archivo);
    const escala = Math.min(1, ANCHO_MAXIMO / imagen.naturalWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(imagen.naturalWidth * escala);
    canvas.height = Math.round(imagen.naturalHeight * escala);
    canvas.getContext('2d').drawImage(imagen, 0, 0, canvas.width, canvas.height);

    let blob = await exportar(canvas, 'image/webp');
    let extension = 'webp';
    if (!blob || blob.type !== 'image/webp') {
        blob = await exportar(canvas, 'image/jpeg');
        extension = 'jpg';
    }

    if (blob.size > PESO_MAXIMO) {
        throw new ImagenDemasiadoPesada('La imagen pesa más de 1 MB aun después de comprimirla.');
    }
    return { blob, extension };
}
