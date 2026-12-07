// Lo que tarda en subir el teclado de iOS, y el margen tras cada cambio de alto.
const ESPERA_TECLADO = 300;
const ESPERA_AJUSTE = 100;

/**
 * Deja el campo recién enfocado a media altura del hueco que queda libre entre la cabecera y la
 * barra de pestañas (que con el teclado abierto va justo encima de él). Se repite si el alto
 * visible cambia mientras el campo sigue enfocado.
 */
export function centrarCampo(campo: HTMLElement): void {
  const zona = campo.closest<HTMLElement>('.app-content-scroll');
  if (!zona) return;

  let temporizador = 0;
  const centrar = () => {
    const caja = zona.getBoundingClientRect();
    const barra = document.querySelector('nav')?.getBoundingClientRect();
    const abajo = Math.min(caja.bottom, barra?.top ?? caja.bottom);
    const { top, bottom } = campo.getBoundingClientRect();
    zona.scrollTop += (top + bottom) / 2 - (caja.top + abajo) / 2;
  };
  const programar = (espera: number) => {
    window.clearTimeout(temporizador);
    temporizador = window.setTimeout(centrar, espera);
  };
  const alRedimensionar = () => programar(ESPERA_AJUSTE);

  programar(ESPERA_TECLADO);
  window.visualViewport?.addEventListener('resize', alRedimensionar);
  campo.addEventListener(
    'blur',
    () => {
      window.clearTimeout(temporizador);
      window.visualViewport?.removeEventListener('resize', alRedimensionar);
    },
    { once: true },
  );
}
