// Panel de depuración visual. Vive en .development/ (no se sube). Ver LEEME.md.
// No lee ni toca los datos de la app, y no copia textos de la pantalla.

const ID = 'dev-panel';
const errores: string[] = [];
let panel: HTMLElement | null = null;
let salida: HTMLElement | null = null;
let lupa = false;
let arriba = true;

const CAPAS: [string, string, string][] = [
  ['html', '#ff2d92', 'rosa'],
  ['body', '#ff3b30', 'rojo'],
  ['#root', '#ff9500', 'naranja'],
  ['#root > div', '#ffcc00', 'amarillo'],
  ['#root header', '#34c759', 'verde'],
  ['#root main', '#007aff', 'azul'],
  ['#root main > *', '#af52de', 'morado'],
  ['#root nav', '#00c7be', 'turquesa'],
];

function estilo(id: string, css: string): boolean {
  const previo = document.getElementById(id);
  if (previo) {
    previo.remove();
    return false;
  }
  const el = document.createElement('style');
  el.id = id;
  el.textContent = css;
  document.head.append(el);
  return true;
}

function escribir(texto: string): void {
  if (salida) salida.textContent = texto;
}

// Con colores o contornos puestos el panel se esconde para poder hacer la captura entera;
// mantener 2 segundos en la cabecera lo vuelve a enseñar.
function ocultar(): void {
  if (panel) panel.style.display = 'none';
}

function colores(): void {
  const css = CAPAS.map(([sel, color]) => `${sel} { background: ${color} !important; }`).join('\n');
  const puestos = estilo('dev-colores', css);
  escribir(puestos ? CAPAS.map(([sel, , nombre]) => `${nombre}: ${sel}`).join('\n') : 'Colores quitados');
  if (puestos) ocultar();
}

function contornos(): void {
  const puesto = estilo(
    'dev-contornos',
    `*:not(#${ID}, #${ID} *) { outline: 1px solid rgba(255, 0, 0, 0.6) !important; outline-offset: -1px; }`,
  );
  escribir(puesto ? 'Contornos puestos' : 'Contornos quitados');
  if (puesto) ocultar();
}

function nombre(el: Element): string {
  const clase = typeof el.className === 'string' ? el.className.split(' ')[0] : '';
  return el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (clase ? `.${clase}` : '');
}

function px(n: number): string {
  return String(Math.round(n * 10) / 10);
}

function describir(el: Element): string {
  const r = el.getBoundingClientRect();
  const s = getComputedStyle(el);
  const extra: string[] = [];
  if (parseFloat(s.borderTopWidth) > 0) extra.push(`borde arriba ${s.borderTopWidth} ${s.borderTopColor}`);
  if (parseFloat(s.borderBottomWidth) > 0) extra.push(`borde abajo ${s.borderBottomWidth} ${s.borderBottomColor}`);
  if (s.boxShadow !== 'none') extra.push('sombra');
  if (s.backgroundColor !== 'rgba(0, 0, 0, 0)') extra.push(`fondo ${s.backgroundColor}`);
  if (s.overflowY !== 'visible') extra.push(`overflow ${s.overflowY}`);
  return `${nombre(el)}\n  de ${px(r.top)} a ${px(r.bottom)}, ancho ${px(r.width)}${extra.length ? `\n  ${extra.join('\n  ')}` : ''}`;
}

function marca(y: number): void {
  document.getElementById('dev-marca')?.remove();
  if (y < 0) return;
  const el = document.createElement('div');
  el.id = 'dev-marca';
  el.style.cssText = `position:fixed;left:0;right:0;top:${y}px;height:1px;background:#ff2d92;z-index:99998;pointer-events:none`;
  document.body.append(el);
}

function inspeccionar(x: number, y: number): void {
  const propios = (el: Element) => el.id !== 'dev-marca' && !el.closest(`#${ID}`);
  const debajo = document.elementsFromPoint(x, y).filter(propios).slice(0, 4);
  // Elementos que empiezan o acaban a esa altura: suele ser lo que se ve como una línea.
  const cerca = [...document.querySelectorAll('#root *')]
    .filter((el) => {
      const r = el.getBoundingClientRect();
      return r.height > 0 && (Math.abs(r.top - y) <= 8 || Math.abs(r.bottom - y) <= 8);
    })
    .slice(0, 8)
    .map((el) => {
      const r = el.getBoundingClientRect();
      return Math.abs(r.top - y) <= 8 ? `${nombre(el)} empieza en ${px(r.top)}` : `${nombre(el)} acaba en ${px(r.bottom)}`;
    });
  marca(y);
  escribir(
    `Tocado en x ${px(x)}, y ${px(y)}\n\nBordes a esa altura:\n${cerca.join('\n') || 'ninguno'}\n\nDebajo del dedo:\n${debajo.map(describir).join('\n')}`,
  );
}

// Cambios de alto desde que arrancó la app: iOS a veces cambia el alto de la ventana al poco de abrirla.
const cambiosAlto: string[] = [];
const anotarAlto = () => {
  const vv = window.visualViewport;
  cambiosAlto.push(`${Math.round(performance.now())} ms: innerHeight ${innerHeight}, visualViewport ${vv ? px(vv.height) : '-'}`);
  if (cambiosAlto.length > 12) cambiosAlto.shift();
};
anotarAlto();
window.addEventListener('resize', anotarAlto);
window.visualViewport?.addEventListener('resize', anotarAlto);

function cajaFija(css: string): string {
  const el = document.createElement('div');
  el.style.cssText = `position:fixed;width:1px;visibility:hidden;pointer-events:none;${css}`;
  document.body.append(el);
  const r = el.getBoundingClientRect();
  el.remove();
  return `de ${px(r.top)} a ${px(r.bottom)} (alto ${px(r.height)})`;
}

function metaDe(doc: ParentNode, nombreMeta: string): string {
  return doc.querySelector(`meta[name="${nombreMeta}"]`)?.getAttribute('content') ?? 'no hay';
}

function enMedia(q: string): string {
  return window.matchMedia(q).matches ? 'sí' : 'no';
}

// Todo lo que sirve para entender cómo reparte iOS la pantalla. Se copia, no se enseña.
async function textoMedidas(): Promise<string> {
  const sonda = document.createElement('div');
  sonda.style.cssText =
    'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(sonda);
  const s = getComputedStyle(sonda);
  const seguras = `arriba ${s.paddingTop}, abajo ${s.paddingBottom}, izq ${s.paddingLeft}, der ${s.paddingRight}`;
  sonda.remove();
  const vv = window.visualViewport;
  const raiz = document.documentElement;
  const raizEstilo = raiz.style;
  const zona = (sel: string) => {
    const el = document.querySelector(sel);
    if (!el) return `${sel}: no está`;
    const r = el.getBoundingClientRect();
    const fondo = getComputedStyle(el).backgroundColor;
    return `${sel}: de ${px(r.top)} a ${px(r.bottom)} (alto ${px(r.height)}), fondo ${fondo}`;
  };
  const zonas = ['html', 'body', '#root', '#root > div', '#root header', '#root main', '#root nav'].map(zona).join('\n');
  const unidades = ['vh', 'svh', 'lvh', 'dvh']
    .map((u) => `${u}: ${cajaFija(`left:0;top:0;height:100${u}`)}`)
    .join('\n');
  const x = Math.round(innerWidth / 2);
  const puntos = [1, 5, innerHeight - 40, innerHeight - 1, innerHeight + 1, innerHeight + 10, innerHeight + 30, innerHeight + 46]
    .map((y) => {
      const el = document.elementFromPoint(x, y);
      return `y=${y}: ${el ? nombre(el) : 'nada (fuera de la ventana)'}`;
    })
    .join('\n');
  const sw = navigator.serviceWorker;
  const registros = sw ? (await sw.getRegistrations()).length : 0;
  const cachés = 'caches' in window ? (await caches.keys()).join(', ') || 'ninguna' : 'no disponible';

  // El HTML que ve ahora el servidor, para compararlo con el que cargó esta app (¿caché vieja?).
  let servidor = 'no se pudo leer';
  try {
    const parar = new AbortController();
    const reloj = window.setTimeout(() => parar.abort(), 4000);
    const r = await fetch(`/?medidas=${Date.now()}`, { cache: 'no-store', signal: parar.signal });
    window.clearTimeout(reloj);
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    servidor = [
      `barra de estado: ${metaDe(doc, 'apple-mobile-web-app-status-bar-style')}`,
      `viewport: ${metaDe(doc, 'viewport')}`,
      `script: ${doc.querySelector('script[type="module"]')?.getAttribute('src') ?? 'no hay'}`,
    ].join(' · ');
  } catch {
    /* sin conexión o bloqueado */
  }

  return [
    `Medidas — ${new Date().toISOString()} — ${Math.round(performance.now())} ms desde que arrancó`,
    `Ruta: ${location.pathname}`,
    '',
    '## Cómo está abierta',
    `navigator.standalone: ${String((navigator as Navigator & { standalone?: boolean }).standalone)}`,
    `display-mode: standalone ${enMedia('(display-mode: standalone)')}, fullscreen ${enMedia('(display-mode: fullscreen)')}, minimal-ui ${enMedia('(display-mode: minimal-ui)')}, browser ${enMedia('(display-mode: browser)')}`,
    `Modo oscuro: ${enMedia('(prefers-color-scheme: dark)')} · Reducir transparencia: ${enMedia('(prefers-reduced-transparency: reduce)')} · Reducir movimiento: ${enMedia('(prefers-reduced-motion: reduce)')} · Contraste alto: ${enMedia('(prefers-contrast: more)')}`,
    `Orientación vertical: ${enMedia('(orientation: portrait)')}`,
    navigator.userAgent,
    '',
    '## Lo que dice la página que cargó esta app',
    `barra de estado: ${metaDe(document, 'apple-mobile-web-app-status-bar-style')} · viewport: ${metaDe(document, 'viewport')}`,
    `script: ${document.querySelector('script[type="module"]')?.getAttribute('src') ?? 'no hay'}`,
    `theme-color: ${[...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.getAttribute('content')).join(' / ')}`,
    '',
    '## Lo que dice ahora el servidor',
    servidor,
    `Service worker: ${sw?.controller ? 'controla esta página' : 'no controla'}, registros ${registros}`,
    `Cachés: ${cachés}`,
    '',
    '## Pantalla y ventana',
    `screen: ${screen.width}x${screen.height} (x${devicePixelRatio}), disponible ${screen.availWidth}x${screen.availHeight}`,
    `window: inner ${innerWidth}x${innerHeight}, outer ${outerWidth}x${outerHeight}`,
    `documentElement: client ${raiz.clientWidth}x${raiz.clientHeight}, scroll ${raiz.scrollWidth}x${raiz.scrollHeight}, scrollY ${px(scrollY)}`,
    `visualViewport: ${vv ? `${px(vv.width)}x${px(vv.height)}, offsetTop ${px(vv.offsetTop)}, pageTop ${px(vv.pageTop)}, escala ${vv.scale}` : 'no disponible'}`,
    `Márgenes seguros: ${seguras}`,
    `Variables: --app-height ${raizEstilo.getPropertyValue('--app-height')}, --app-width ${raizEstilo.getPropertyValue('--app-width')}, --app-offset-top ${raizEstilo.getPropertyValue('--app-offset-top')}`,
    '',
    '## Cajas fijas (cómo las ve iOS)',
    `arriba y abajo a 0: ${cajaFija('left:0;top:0;bottom:0')}`,
    `pegada abajo: ${cajaFija('left:0;bottom:0;height:10px')}`,
    `pegada arriba: ${cajaFija('left:0;top:0;height:10px')}`,
    `100% de alto: ${cajaFija('left:0;top:0;height:100%')}`,
    unidades,
    '',
    '## Zonas de la app',
    zonas,
    '',
    '## Qué hay en cada punto de la pantalla (columna central)',
    puntos,
    '',
    '## Cambios de alto desde que arrancó',
    cambiosAlto.join('\n'),
  ].join('\n');
}

// Se copia directo, sin enseñarlo. `ClipboardItem` con promesa: Safari solo deja copiar tras un
// toque, y la medida espera a la red.
async function copiarMedidas(): Promise<void> {
  escribir('Midiendo…');
  const trabajo = textoMedidas();
  try {
    await navigator.clipboard.write([
      new ClipboardItem({ 'text/plain': trabajo.then((t) => new Blob([t], { type: 'text/plain' })) }),
    ]);
    escribir(`Medidas copiadas (${(await trabajo).split('\n').length} líneas). Pégalas en un mensaje.`);
  } catch {
    const texto = await trabajo;
    try {
      await navigator.clipboard.writeText(texto);
      escribir(`Medidas copiadas (${texto.split('\n').length} líneas). Pégalas en un mensaje.`);
    } catch {
      escribir(`${texto}\n\n(no se pudo copiar: haz una captura)`);
    }
  }
}

function verErrores(): void {
  escribir(errores.join('\n\n') || 'Sin errores desde que arrancó la app');
}

async function copiar(): Promise<void> {
  const texto = salida?.textContent ?? '';
  try {
    await navigator.clipboard.writeText(texto);
    escribir(`${texto}\n\n(copiado)`);
  } catch {
    escribir(`${texto}\n\n(no se pudo copiar: haz una captura)`);
  }
}

function colocar(): void {
  if (!panel) return;
  panel.style.top = arriba ? 'calc(env(safe-area-inset-top) + 4px)' : 'auto';
  panel.style.bottom = arriba ? 'auto' : 'calc(env(safe-area-inset-bottom) + 4px)';
}

function cerrar(): void {
  for (const id of ['dev-colores', 'dev-contornos', 'dev-marca']) document.getElementById(id)?.remove();
  panel?.remove();
  panel = null;
  salida = null;
  lupa = false;
}

function abrir(): void {
  panel = document.createElement('div');
  panel.id = ID;
  panel.style.cssText =
    'position:fixed;left:8px;right:8px;z-index:99999;background:rgba(0,0,0,0.88);color:#fff;border-radius:12px;padding:8px;font:11px/1.4 ui-monospace,monospace';
  const botones = document.createElement('div');
  botones.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px';
  salida = document.createElement('div');
  salida.style.cssText = 'white-space:pre-wrap;overflow-y:auto;max-height:30vh;margin-top:6px';

  const boton = (texto: string, alTocar: (b: HTMLButtonElement) => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = texto;
    b.style.cssText = 'background:#3a3a3c;color:#fff;border-radius:8px;padding:7px 9px;font-size:12px';
    b.addEventListener('click', () => alTocar(b));
    botones.append(b);
  };

  boton('Colores', colores);
  boton('Contornos', contornos);
  boton('Lupa', (b) => {
    lupa = !lupa;
    b.style.background = lupa ? '#007aff' : '#3a3a3c';
    if (!lupa) marca(-1);
    escribir(lupa ? 'Toca la pantalla donde veas lo raro' : 'Lupa quitada');
  });
  boton('Copiar medidas', () => void copiarMedidas());
  boton('Errores', verErrores);
  boton('Copiar', () => void copiar());
  boton('↕', () => {
    arriba = !arriba;
    colocar();
  });
  boton('✕', cerrar);

  panel.append(botones, salida);
  document.body.append(panel);
  colocar();
}

function alternar(): void {
  if (!panel) abrir();
  else if (panel.style.display === 'none') panel.style.display = '';
  else cerrar();
}

// Con la lupa puesta, los toques fuera del panel no llegan a la app.
function fueraDelPanel(e: Event): boolean {
  return lupa && !(e.target as Element).closest(`#${ID}`);
}

document.addEventListener(
  'pointerup',
  (e) => {
    if (fueraDelPanel(e)) inspeccionar(e.clientX, e.clientY);
  },
  true,
);
document.addEventListener(
  'click',
  (e) => {
    if (!fueraDelPanel(e)) return;
    e.preventDefault();
    e.stopPropagation();
  },
  true,
);

// Abrir y cerrar: mantener el dedo 2 segundos en la cabecera, fuera de los botones.
let espera = 0;
const soltar = () => window.clearTimeout(espera);
document.addEventListener('pointerdown', (e) => {
  const t = e.target as Element;
  if (!t.closest('header') || t.closest('button, a, input')) return;
  espera = window.setTimeout(alternar, 2000);
});
document.addEventListener('pointerup', soltar);
document.addEventListener('pointercancel', soltar);

window.addEventListener('error', (e) => errores.push(`${e.message} (${e.filename}:${e.lineno})`));
window.addEventListener('unhandledrejection', (e) => errores.push(`Promesa: ${String(e.reason)}`));

// Aviso de que esta versión lleva el panel: una mariquita roja (SF Symbol `ladybug`) junto al
// título de cada pantalla. Flota fuera de `#root` y no se puede tocar, así que no mueve nada ni
// cambia las medidas.
const MARIQUITA =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="9.77 -81.54 88.04 92.33" width="100%" height="100%" fill="currentColor"><path d="M53.8086 10.791C74.2676 10.791 87.8906-3.125 87.8906-24.1211C87.8906-35.791 82.8125-47.5586 74.4629-54.9805C74.3652-65.8203 66.3086-72.1191 53.8086-72.1191C41.2109-72.1191 33.2031-65.7715 33.1055-54.9805C24.8535-47.6074 19.6777-35.9375 19.6777-24.1211C19.6777-3.125 33.3496 10.791 53.8086 10.791ZM53.8086-45.3125C60.4004-45.3125 66.9434-46.5332 71.3379-48.4863C75.7812-43.7012 81.1035-35.3027 81.1035-24.1211C81.1035-7.27539 70.166 3.95508 53.8086 3.95508C37.4023 3.95508 26.5137-7.27539 26.5137-24.1211C26.5137-35.3027 31.7871-43.6523 36.2793-48.4863C40.625-46.5332 47.168-45.3125 53.8086-45.3125ZM50.7812 5.9082L56.4453 5.9082L56.4453-38.1348C56.4453-39.6973 55.1758-40.9668 53.6133-40.9668C52.0508-40.9668 50.7812-39.6973 50.7812-38.1348ZM41.6504-32.1289C44.3359-32.1289 46.4844-34.3262 46.4844-36.9629C46.4844-39.5996 44.3359-41.7969 41.6504-41.7969C39.0137-41.7969 36.8652-39.5996 36.8652-36.9629C36.8652-34.3262 39.0137-32.1289 41.6504-32.1289ZM37.1094-17.041C40.1855-17.041 42.7246-19.5801 42.7246-22.7051C42.7246-25.7812 40.1855-28.3203 37.1094-28.3203C33.9844-28.3203 31.4453-25.7812 31.4453-22.7051C31.4453-19.5801 33.9844-17.041 37.1094-17.041ZM41.6504-3.95508C44.1895-3.95508 46.1914-5.95703 46.1914-8.44727C46.1914-10.9863 44.1895-13.0371 41.6504-13.0371C39.1602-13.0371 37.1582-10.9863 37.1582-8.44727C37.1582-5.95703 39.1602-3.95508 41.6504-3.95508ZM65.918-32.1289C68.5547-32.1289 70.7031-34.3262 70.7031-36.9629C70.7031-39.5996 68.5547-41.7969 65.918-41.7969C63.2324-41.7969 61.084-39.5996 61.084-36.9629C61.084-34.3262 63.2324-32.1289 65.918-32.1289ZM70.459-17.041C73.584-17.041 76.123-19.5801 76.123-22.7051C76.123-25.7812 73.584-28.3203 70.459-28.3203C67.3828-28.3203 64.8438-25.7812 64.8438-22.7051C64.8438-19.5801 67.3828-17.041 70.459-17.041ZM65.918-3.95508C68.4082-3.95508 70.459-5.95703 70.459-8.44727C70.459-10.9863 68.4082-13.0371 65.918-13.0371C63.4277-13.0371 61.377-10.9863 61.377-8.44727C61.377-5.95703 63.4277-3.95508 65.918-3.95508ZM37.207-74.0723L39.3066-73.4375C41.0156-72.9492 41.6992-72.0703 41.3574-70.7031L40.918-68.9941L47.3145-69.043L47.5098-70.8496C47.9492-74.8535 46.0449-77.832 41.9922-79.1992L39.3066-80.127C35.0098-81.543 32.959-75.2441 37.207-74.0723ZM70.3613-74.0723C74.6094-75.2441 72.5586-81.543 68.2617-80.127L65.5762-79.1992C61.5234-77.832 59.6191-74.8535 60.0586-70.8496L60.3027-69.043L66.6504-68.9941L66.2109-70.7031C65.918-72.0703 66.5527-72.9492 68.2617-73.4375ZM29.8828-47.5586L22.8027-53.6133C21.1914-54.9805 19.1406-55.127 17.8223-53.5156C16.5039-52.002 16.9922-49.8535 18.5547-48.5352L25.6836-42.4805ZM22.8516-29.6387L13.3301-29.5898C11.1816-29.5898 9.76562-28.2715 9.76562-26.2695C9.76562-24.3164 11.1816-22.998 13.3301-22.998L22.8516-23.0469ZM25.6348-7.22656L18.5059-1.17188C16.9434 0.146484 16.4551 2.24609 17.7734 3.80859C19.0918 5.41992 21.1426 5.22461 22.7539 3.85742L29.834-2.14844ZM77.6855-47.5586L81.8848-42.4805L89.0137-48.5352C90.5762-49.8535 91.1133-52.002 89.7949-53.5156C88.4766-55.127 86.377-54.9805 84.7656-53.6133ZM84.7168-29.6387L84.7168-23.0469L94.2383-22.998C96.3867-22.998 97.8027-24.3164 97.8027-26.2695C97.8027-28.2715 96.3867-29.5898 94.2383-29.5898ZM81.9336-7.22656L77.7344-2.19727L84.8145 3.85742C86.4258 5.22461 88.4766 5.41992 89.7949 3.80859C91.1133 2.24609 90.625 0.146484 89.0625-1.17188Z"/></svg>';

function avisar(): void {
  let icono = document.getElementById('dev-aviso');
  const cabecera = document.querySelector('header');
  const titulo = cabecera?.querySelector('h1');
  if (!cabecera || !document.body) {
    icono?.remove();
    return;
  }
  if (!icono) {
    icono = document.createElement('div');
    icono.id = 'dev-aviso';
    icono.style.cssText = 'position:fixed;z-index:99990;pointer-events:none;color:#ff3b30';
    icono.innerHTML = MARIQUITA;
    document.body.append(icono);
  }
  let alto: number;
  let izq: number;
  let arriba: number;
  if (titulo) {
    // El rectángulo del texto, no el de la caja: la caja ocupa todo el ancho.
    const rango = document.createRange();
    rango.selectNodeContents(titulo);
    const t = rango.getBoundingClientRect();
    alto = Math.min(Math.max(t.height * 0.55, 10), 18);
    izq = t.right + 6;
    arriba = t.top + (t.height - alto) / 2;
  } else {
    // Cabecera propia (Gym): a la derecha de la cabecera.
    const c = cabecera.getBoundingClientRect();
    alto = 14;
    izq = c.right - alto - 8;
    arriba = c.top + (c.height - alto) / 2;
  }
  const ancho = (alto * 88.04) / 92.33;
  const caja = `${alto}|${Math.min(izq, window.innerWidth - ancho - 4)}|${arriba}`;
  if (icono.dataset.caja === caja) return;
  icono.dataset.caja = caja;
  icono.style.height = `${alto}px`;
  icono.style.width = `${ancho}px`;
  icono.style.left = `${Math.min(izq, window.innerWidth - ancho - 4)}px`;
  icono.style.top = `${arriba}px`;
}
// En cada fotograma: así acompaña al título durante el cambio de pantalla, sin quedarse atrás.
const seguir = () => {
  avisar();
  window.requestAnimationFrame(seguir);
};
window.requestAnimationFrame(seguir);

// Para abrirlo desde la consola en el Mac.
Object.assign(window, { herramientas: alternar });

export {};
