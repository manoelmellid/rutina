import type { FocusEvent, TouchEvent } from 'react';

const DURACION = 250;
// Margen tras cada cambio de alto, y espera máxima si el alto no llega a cambiar (sin teclado).
const ESPERA_AJUSTE = 50;
const ESPERA_SIN_TECLADO = 450;
// Cuánto tiene que menguar la pantalla para dar el teclado por abierto.
const ALTO_MINIMO_TECLADO = 150;
// Si el dedo se mueve más que esto, es un scroll y no un toque.
const MARGEN_TOQUE = 10;

// Se toma al arrancar, sin teclado: así acierta aunque la primera casilla centrada se toque con
// el teclado ya abierto desde otra.
let altoCompleto = window.visualViewport?.height ?? window.innerHeight;
let animacion = 0;
let inicioToque = { x: 0, y: 0 };

function esCampo(el: EventTarget | null): el is HTMLInputElement | HTMLTextAreaElement {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
}

function tecladoAbierto(): boolean {
  const alto = window.visualViewport?.height ?? window.innerHeight;
  altoCompleto = Math.max(altoCompleto, alto);
  return altoCompleto - alto > ALTO_MINIMO_TECLADO;
}

/**
 * Al abrirse el teclado, Safari desplaza la pantalla para enseñar el campo y se ve como un tirón.
 * No lo hace con un campo invisible en el instante de enfocarlo, así que se oculta un fotograma.
 * No sustituir por moverlo fuera de la pantalla: a veces Safari lo seguía y subía el scroll.
 */
function frenarSaltoDeSafari(campo: HTMLElement): void {
  if (tecladoAbierto()) return;
  campo.style.opacity = '0';
  requestAnimationFrame(() => {
    campo.style.opacity = '';
  });
}

function deslizar(zona: HTMLElement, destino: number): void {
  cancelAnimationFrame(animacion);
  const origen = zona.scrollTop;
  const delta = Math.max(0, Math.min(destino, zona.scrollHeight - zona.clientHeight)) - origen;
  const inicio = performance.now();
  const paso = (ahora: number) => {
    const t = Math.max(0, Math.min(1, (ahora - inicio) / DURACION));
    zona.scrollTop = origen + delta * (1 - (1 - t) ** 3);
    if (t < 1) animacion = requestAnimationFrame(paso);
  };
  animacion = requestAnimationFrame(paso);
}

/**
 * Deja el campo recién enfocado a media altura del hueco que queda libre entre la cabecera y la
 * barra de pestañas (que con el teclado abierto va justo encima de él). Se repite si el alto
 * visible cambia mientras el campo sigue enfocado.
 */
function centrarCampo(campo: HTMLElement): void {
  const zona = campo.closest<HTMLElement>('.app-content-scroll');
  if (!zona) return;

  let temporizador = 0;
  const centrar = () => {
    const caja = zona.getBoundingClientRect();
    const barra = document.querySelector('nav')?.getBoundingClientRect();
    const abajo = Math.min(caja.bottom, barra?.top ?? caja.bottom);
    const { top, bottom } = campo.getBoundingClientRect();
    deslizar(zona, zona.scrollTop + (top + bottom) / 2 - (caja.top + abajo) / 2);
  };
  const programar = (espera: number) => {
    window.clearTimeout(temporizador);
    temporizador = window.setTimeout(centrar, espera);
  };
  const alRedimensionar = () => programar(ESPERA_AJUSTE);

  // Con el teclado ya abierto (se pasa de una casilla a otra) no hay nada que esperar.
  programar(tecladoAbierto() ? 0 : ESPERA_SIN_TECLADO);

  window.visualViewport?.addEventListener('resize', alRedimensionar);
  campo.addEventListener(
    'blur',
    () => {
      window.clearTimeout(temporizador);
      cancelAnimationFrame(animacion);
      window.visualViewport?.removeEventListener('resize', alRedimensionar);
    },
    { once: true },
  );
}

/** Manejadores para el contenedor de los campos: enfocan sin tirón y centran el campo. */
export const camposCentrados = {
  onTouchStart(e: TouchEvent) {
    const { clientX: x, clientY: y } = e.touches[0];
    inicioToque = { x, y };
  },
  onTouchEnd(e: TouchEvent) {
    const campo = e.target;
    if (!esCampo(campo) || campo === document.activeElement) return;
    const { clientX, clientY } = e.changedTouches[0];
    if (Math.hypot(clientX - inicioToque.x, clientY - inicioToque.y) > MARGEN_TOQUE) return;
    e.preventDefault();
    frenarSaltoDeSafari(campo);
    campo.focus({ preventScroll: true });
    // Al enfocar así, el cursor no va donde se ha tocado: en un texto largo, se sigue por el final.
    if (campo instanceof HTMLTextAreaElement) {
      campo.setSelectionRange(campo.value.length, campo.value.length);
      campo.scrollTop = campo.scrollHeight;
    }
  },
  onFocus(e: FocusEvent) {
    if (!esCampo(e.target)) return;
    frenarSaltoDeSafari(e.target);
    centrarCampo(e.target);
  },
};
