/**
 * PRUEBA TEMPORAL para el hueco que iOS deja debajo de la barra de pestañas: la app instalada se
 * dibuja una barra de estado más corta que la pantalla. Apagada por defecto y solo en el móvil
 * donde se active (Ajustes). Quitar entera cuando se decida.
 *
 * - `a`: solo alarga el documento (regla en global.css) para que iOS vuelva a medir.
 * - `b`: además, la app ocupa el alto físico de la pantalla.
 */
export type ModoPrueba = 'no' | 'a' | 'b';

const CLAVE = 'rutina.pruebaPantalla';
// El hueco es la barra de estado; si falta más que esto, es el teclado.
const HUECO_MAXIMO = 80;

export function leerModoPrueba(): ModoPrueba {
  const modo = localStorage.getItem(CLAVE);
  return modo === 'a' || modo === 'b' ? modo : 'no';
}

export function guardarModoPrueba(modo: ModoPrueba): void {
  localStorage.setItem(CLAVE, modo);
  window.dispatchEvent(new Event('resize'));
}

const CLAVE_COLORES = 'rutina.pruebaColores';

export function leerColores(): boolean {
  return localStorage.getItem(CLAVE_COLORES) === 'si';
}

export function guardarColores(colores: boolean): void {
  localStorage.setItem(CLAVE_COLORES, colores ? 'si' : 'no');
  window.dispatchEvent(new Event('resize'));
}

/** Alto que debe ocupar la app según el modo, y las marcas que usa el CSS de la prueba. */
export function aplicarPrueba(altoVisible: number): number {
  const modo = leerModoPrueba();
  const raiz = document.documentElement;
  raiz.toggleAttribute('data-colores', leerColores());
  if (modo === 'no') {
    delete raiz.dataset.prueba;
    delete raiz.dataset.lleno;
    return altoVisible;
  }
  raiz.dataset.prueba = modo;
  const instalada = window.matchMedia('(display-mode: standalone)').matches;
  const hueco = window.screen.height - altoVisible;
  const alto = modo === 'b' && instalada && hueco > 0 && hueco <= HUECO_MAXIMO ? window.screen.height : altoVisible;
  // Solo si llega abajo del todo hace falta separar las pestañas del indicador de inicio.
  raiz.toggleAttribute('data-lleno', instalada && alto >= window.screen.height - 1);
  return alto;
}
