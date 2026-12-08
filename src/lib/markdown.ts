import { marked } from 'marked';
import DOMPurify from 'dompurify';

// Los enlaces externos se abren fuera de la app: en una PWA standalone un <a> normal
// reemplazaría la propia app por la web enlazada, sin botón de volver.
// Las imágenes con ruta relativa (`imagenes/0279.gif`) cuelgan de /gym/ — ahí viven los GIFs de la
// app (public/gym/, se copian con `npm run gym:gifs`). Rutas absolutas, https:, data: y blob: no se tocan.
const RUTA_IMAGENES = '/gym/';
const RUTA_ABSOLUTA_RE = /^([a-z][a-z0-9+.-]*:|\/|#)/i;

/** Dirección con la que se pide una imagen escrita en un `.md`. */
export function rutaImagen(src: string): string {
  return RUTA_ABSOLUTA_RE.test(src) ? src : RUTA_IMAGENES + src.replace(/^(\.\/)+/, '');
}

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A' && node.hasAttribute('href')) {
    // Un enlace relativo a otro archivo (`registro_gimnasio.md`) no lleva a ningún sitio dentro
    // de la app (abriría la propia PWA): se deja como texto, sin enlace.
    if (!RUTA_ABSOLUTA_RE.test(node.getAttribute('href') ?? '')) {
      node.removeAttribute('href');
    } else {
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
    }
  }
  if (node.tagName === 'IMG') {
    const src = node.getAttribute('src');
    if (src && !RUTA_ABSOLUTA_RE.test(src)) {
      node.setAttribute('src', rutaImagen(src));
      // Los GIFs de la app miden 180×180: reservar el hueco evita que el texto salte al cargarlos.
      if (/\.gif$/i.test(src) && !node.hasAttribute('width') && !node.hasAttribute('height')) {
        node.setAttribute('width', '180');
        node.setAttribute('height', '180');
      }
    }
    node.setAttribute('loading', 'lazy');
  }
});

/**
 * Markdown (GFM) → HTML saneado. `breaks: false` replica la vista previa de VS Code: un salto
 * de línea simple dentro de un párrafo no rompe la línea. El saneado con DOMPurify es lo que
 * hace seguro inyectar el resultado con `dangerouslySetInnerHTML` (un `.md` con `<script>`,
 * `onerror=`, `javascript:`… queda neutralizado).
 */
export function renderMarkdown(md: string): string {
  const html = marked.parse(md, { gfm: true, breaks: false, async: false });
  return DOMPurify.sanitize(html);
}

/** Como `renderMarkdown`, para un fragmento de una línea (sin `<p>` alrededor). */
export function renderMarkdownEnLinea(md: string): string {
  return DOMPurify.sanitize(marked.parseInline(md, { gfm: true, async: false }));
}
