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

function colores(): void {
  const css = CAPAS.map(([sel, color]) => `${sel} { background: ${color} !important; }`).join('\n');
  escribir(
    estilo('dev-colores', css)
      ? CAPAS.map(([sel, , nombre]) => `${nombre}: ${sel}`).join('\n')
      : 'Colores quitados',
  );
}

function contornos(): void {
  const puesto = estilo(
    'dev-contornos',
    `*:not(#${ID}, #${ID} *) { outline: 1px solid rgba(255, 0, 0, 0.6) !important; outline-offset: -1px; }`,
  );
  escribir(puesto ? 'Contornos puestos' : 'Contornos quitados');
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

function medidas(): void {
  const sonda = document.createElement('div');
  sonda.style.cssText =
    'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(sonda);
  const s = getComputedStyle(sonda);
  const seguras = `arriba ${s.paddingTop}, abajo ${s.paddingBottom}, izq ${s.paddingLeft}, der ${s.paddingRight}`;
  sonda.remove();
  const vv = window.visualViewport;
  const raiz = document.documentElement.style;
  const zonas = ['#root > div', '#root header', '#root main', '#root nav']
    .map((sel) => {
      const el = document.querySelector(sel);
      if (!el) return `${sel}: no está`;
      const r = el.getBoundingClientRect();
      return `${sel}: de ${px(r.top)} a ${px(r.bottom)}`;
    })
    .join('\n');
  const instalada = window.matchMedia('(display-mode: standalone)').matches;
  const oscuro = window.matchMedia('(prefers-color-scheme: dark)').matches;
  escribir(
    [
      `Ruta: ${location.pathname}`,
      `Instalada: ${instalada ? 'sí' : 'no'} · Modo oscuro: ${oscuro ? 'sí' : 'no'}`,
      `Pantalla: ${screen.width}x${screen.height} (x${devicePixelRatio})`,
      `Ventana: ${innerWidth}x${innerHeight}`,
      `Zona visible: ${vv ? `${px(vv.width)}x${px(vv.height)}, desplazada ${px(vv.offsetTop)}` : 'no disponible'}`,
      `--app-height: ${raiz.getPropertyValue('--app-height')}`,
      `Márgenes seguros: ${seguras}`,
      zonas,
      navigator.userAgent,
    ].join('\n'),
  );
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
  boton('Medidas', medidas);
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
  if (panel) cerrar();
  else abrir();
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

// Para abrirlo desde la consola en el Mac.
Object.assign(window, { herramientas: alternar });

export {};
