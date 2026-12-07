import type { FocusEvent, TouchEvent } from 'react';

const DURACION = 250;
// Margen tras cada cambio de alto, y espera máxima si el alto no llega a cambiar (sin teclado).
const ESPERA_AJUSTE = 50;
const ESPERA_SIN_TECLADO = 450;
// Cuánto tiene que menguar la pantalla para dar el teclado por abierto.
const ALTO_MINIMO_TECLADO = 150;
// Si el dedo se mueve más que esto, es un scroll y no un toque.
const MARGEN_TOQUE = 10;

let altoCompleto = 0;
let animacion = 0;
let inicioToque = { x: 0, y: 0 };

function tecladoAbierto(): boolean {
  const alto = window.visualViewport?.height ?? window.innerHeight;
  altoCompleto = Math.max(altoCompleto, alto);
  return altoCompleto - alto > ALTO_MINIMO_TECLADO;
}

/**
 * Al abrirse el teclado, Safari desplaza la pantalla para enseñar el campo y se ve como un tirón.
 * No lo hace si en ese instante cree que el campo está fuera, así que se aparta un fotograma.
 * Con el teclado ya abierto no hace falta, y apartarlo mandaría el scroll arriba del todo.
 */
function frenarSaltoDeSafari(campo: HTMLElement): void {
  if (tecladoAbierto()) return;
  campo.style.transform = 'translateY(-2000px)';
  requestAnimationFrame(() => {
    campo.style.transform = '';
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
    if (!(campo instanceof HTMLInputElement) || campo === document.activeElement) return;
    const { clientX, clientY } = e.changedTouches[0];
    if (Math.hypot(clientX - inicioToque.x, clientY - inicioToque.y) > MARGEN_TOQUE) return;
    e.preventDefault();
    frenarSaltoDeSafari(campo);
    campo.focus({ preventScroll: true });
  },
  onFocus(e: FocusEvent) {
    if (!(e.target instanceof HTMLInputElement)) return;
    frenarSaltoDeSafari(e.target);
    centrarCampo(e.target);
  },
};
