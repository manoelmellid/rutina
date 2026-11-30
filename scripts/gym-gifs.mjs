// Copia a public/gym/ las imágenes que usa un .md de Gym, respetando la ruta relativa que lleva
// en el .md (`imagenes/0279.gif` → public/gym/imagenes/0279.gif). Uso:
//   npm run gym:gifs -- ruta/al/archivo.md
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const md = process.argv[2];
if (!md) {
  console.error('Uso: npm run gym:gifs -- ruta/al/archivo.md');
  process.exit(1);
}

const origen = dirname(resolve(md));
const destino = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'gym');
const texto = readFileSync(md, 'utf8');

const rutas = new Set();
for (const m of texto.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)/g)) {
  const ruta = decodeURI(m[1]);
  if (/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(ruta)) continue; // absoluta o externa: no se copia
  rutas.add(normalize(ruta));
}

let copiadas = 0;
const faltan = [];
for (const ruta of rutas) {
  if (ruta.startsWith('..')) {
    faltan.push(`${ruta} (sale de la carpeta del .md)`);
    continue;
  }
  const from = join(origen, ruta);
  if (!existsSync(from)) {
    faltan.push(ruta);
    continue;
  }
  const to = join(destino, ruta);
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  copiadas++;
}

console.log(`${copiadas} imagen(es) copiadas a public/gym/ (de ${rutas.size} en el .md).`);
if (faltan.length) {
  console.warn(`No encontradas junto al .md:\n  ${faltan.join('\n  ')}`);
  process.exitCode = 1;
}
