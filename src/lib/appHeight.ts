/** Se lanza en `window` cuando la app cambia de alto de verdad. */
export const ALTO_APLICADO = 'alto-aplicado';
// Lo que tarda el teclado en subir. iOS avisa al empezar: si la app se encoge entonces, el fondo liso
// llega a su sitio antes que el teclado.
const ESPERA_TECLADO = 300;
// Cuánto tiene que menguar la pantalla para dar por hecho que es el teclado.
const ALTO_MINIMO_TECLADO = 150;

/**
 * Track the real visible viewport height in a CSS var, so .page can size
 * itself from it instead of vh/dvh (unreliable across iOS versions/modes).
 *
 * We tried using window.screen.height in standalone mode to reach the true
 * physical screen edge, but elementFromPoint() confirmed the OS reserves the
 * bottom ~47px (status bar + home indicator) as non-interactive: content
 * painted there gets covered by a native black layer, clipping the tab bar.
 * innerHeight/visualViewport.height reflect the actual usable area on every
 * mode, standalone included, so we always use that instead.
 *
 * Also compensates for a WebKit bug (WebKit bug 297779, active as of iOS 26):
 * visualViewport.offsetTop drifts when the keyboard opens/closes and doesn't
 * reliably reset, so `position: fixed` elements (anchored to the layout
 * viewport, not the visual one) end up visibly offset from where the user is
 * actually looking. We can't fix WebKit's positioning, so `.page` stops
 * relying on it being correct and instead translates itself by
 * -offsetTop via `--app-offset-top`, keeping it pinned to the visual
 * viewport regardless of what the layout viewport thinks.
 *
 * `--app-width` is the same idea for the horizontal axis — added for `MesScreen`'s CSS-fake-
 * landscape trick (the manifest locks `orientation: portrait`, so the device never rotates for
 * real; `MesScreen` rotates its own content 90deg instead, and needs both real dimensions to size
 * the rotated box correctly).
 */
export function initAppHeight(): void {
  let aplicado = 0;
  let completo = 0;
  let espera = 0;
  const altoVisible = () => window.visualViewport?.height ?? window.innerHeight;

  const aplicarAlto = () => {
    espera = 0;
    const alto = altoVisible();
    if (alto === aplicado) return;
    aplicado = alto;
    completo = Math.max(completo, alto);

    const raiz = document.documentElement;
    raiz.style.setProperty('--app-height', `${alto}px`);
    const campo = document.activeElement;
    const teclado = completo - alto > ALTO_MINIMO_TECLADO && !!campo?.matches('input, textarea');
    // El menú de abajo se quita a la vez que se encoge, cuando el teclado ya lo tapa.
    raiz.toggleAttribute('data-teclado', teclado);
    // Por si la casilla ha quedado detrás del teclado (las de `camposCentrados` se centran después).
    if (teclado) campo?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    window.dispatchEvent(new Event(ALTO_APLICADO));
  };

  const setHeight = () => {
    const vv = window.visualViewport;
    const width = vv?.width ?? window.innerWidth;
    document.documentElement.style.setProperty('--app-width', `${width}px`);
    document.documentElement.style.setProperty('--app-offset-top', `${vv?.offsetTop ?? 0}px`);

    // Al abrirse el teclado se encoge tarde; todo lo demás, al momento.
    if (aplicado - altoVisible() > ALTO_MINIMO_TECLADO) {
      espera ||= window.setTimeout(aplicarAlto, ESPERA_TECLADO);
      return;
    }
    window.clearTimeout(espera);
    aplicarAlto();
  };

  setHeight();
  window.visualViewport?.addEventListener('resize', setHeight);
  window.visualViewport?.addEventListener('scroll', setHeight);
  window.addEventListener('resize', setHeight);
  window.addEventListener('orientationchange', setHeight);
}
