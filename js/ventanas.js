// Foco del teclado en las ventanas emergentes (elementos con el atributo popover).
//
// Cuando una ventana se abre desde JavaScript con showPopover(), el navegador no mueve el
// foco: con Tab, quien usa el teclado sigue recorriendo la página de atrás y no llega al
// formulario. Este módulo lleva el foco al primer control de la ventana al abrirla y lo
// devuelve al elemento que la abrió al cerrarla.

const ENFOCABLES = 'button, a[href], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])';

// Elemento que tenía el foco antes de abrir cada ventana.
const origenes = new WeakMap();

function primerControl(ventana) {
    return [...ventana.querySelectorAll(ENFOCABLES)].find((control) => !control.disabled && control.checkVisibility());
}

// Los eventos de las ventanas no suben por el documento, así que se escuchan en la fase
// de captura.
document.addEventListener('beforetoggle', (evento) => {
    if (evento.newState === 'open' && !evento.target.contains(document.activeElement)) {
        origenes.set(evento.target, document.activeElement);
    }
}, true);

document.addEventListener('toggle', (evento) => {
    const ventana = evento.target;
    if (!(ventana instanceof HTMLElement) || !ventana.hasAttribute('popover')) {
        return;
    }
    if (evento.newState === 'open') {
        if (!ventana.contains(document.activeElement)) {
            primerControl(ventana)?.focus();
        }
        return;
    }
    // Al cerrar, el foco vuelve a quien abrió la ventana, si sigue en la página. Si el foco
    // ya está en otro lugar (por ejemplo, porque se abrió otra ventana), no se mueve.
    const origen = origenes.get(ventana);
    origenes.delete(ventana);
    const focoPerdido = document.activeElement === document.body || ventana.contains(document.activeElement);
    if (origen?.isConnected && focoPerdido) {
        origen.focus();
    }
}, true);
