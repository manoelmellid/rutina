// Divide el markdown de una sesión (ver gymSesiones.ts) en ejercicios (`###`) y saca de cada uno
// lo que la pantalla necesita: nombre, foto, ajuste, nº de series, peso de partida y los apartados
// plegables.
//
// Formato esperado:
//   ### Ejercicio 1 · Press de pecho
//   ![…](imagenes/….gif)
//   **3 x 8-10** &emsp;·&emsp; **39 kg** &emsp;·&emsp; **Descanso 90 s**
//   **Ajuste:** Asiento 4        (opcional)
//   **Ejecución**
//   1. …
//   **Notas**
//   - …

export interface EjercicioSesion {
  /** Clave de lo registrado: el título, numerado si se repite en la sesión. */
  nombre: string;
  titulo: string;
  imagen: { src: string; alt: string } | null;
  /** Ajuste de la máquina ('' = ninguno). */
  ajuste: string;
  /** Markdown encima de la ficha, sin el título, la foto ni el ajuste. */
  cabecera: string;
  /** Trozos de la línea de series/peso/descanso, en markdown (vacío = no hay línea reconocible). */
  ficha: string[];
  /** Markdown visible siempre, debajo de la ficha. */
  pie: string;
  ejecucion: string;
  notas: string;
  /** null = el bloque no dice cuántas series: no es un ejercicio que se registre. */
  series: number | null;
  /** Peso de partida tal como se escribe en el campo ('' = sin peso / corporal). */
  peso: string;
  unidad: 'reps' | 's';
}

export interface SesionDividida {
  intro: string;
  ejercicios: EjercicioSesion[];
}

const EJERCICIO_RE = /^ {0,3}###\s+(.*)$/;
const VALLA_RE = /^ {0,3}(```|~~~)/;
const APARTADO_RE = /^\*\*\s*(ejecuci[oó]n|notas)\s*:?\s*\*\*\s*:?\s*$/i;
const PREFIJO_RE = /^ejercicio\s+\d+\s*[·.:\-–—]\s*/i;
const IMAGEN_RE = /^!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?\s*\)$/;
// "**Ajuste:** Asiento 4" o "**Ajuste: Asiento 4**".
const AJUSTE_RES = [/^\*\*\s*ajustes?\s*:?\s*\*\*\s*:?\s*(.+)$/i, /^\*\*\s*ajustes?\s*:\s*([^*]+)\*\*$/i];

/** Quita los separadores `---` y huecos del final (en el .md separan sesiones). */
function recortar(lineas: string[]): string {
  const copia = [...lineas];
  while (copia.length && /^\s*(-{3,}|\*{3,})?\s*$/.test(copia[copia.length - 1])) copia.pop();
  return copia.join('\n').trim();
}

function leerFicha(cabecera: string): Pick<EjercicioSesion, 'series' | 'peso' | 'unidad'> {
  for (const linea of cabecera.split('\n')) {
    const negritas = [...linea.matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1].trim());
    const series = negritas.find((t) => /^\d+\s*x(\s|$)/i.test(t));
    if (!series) continue;
    const kg = negritas.map((t) => /(\d+(?:[.,]\d+)?)\s*kg\b/i.exec(t)).find(Boolean);
    return {
      series: Number.parseInt(series, 10),
      peso: kg ? kg[1].replace('.', ',') : '',
      unidad: /\d\s*s\b/.test(series) ? 's' : 'reps',
    };
  }
  // Formato antiguo: "- **Series x reps:** 3 x 12-20 (5 kg)".
  const antiguo = /series[^\n]*?\*\*\s*(\d+)\s*x([^\n]*)/i.exec(cabecera);
  if (antiguo) {
    const kg = /(\d+(?:[.,]\d+)?)\s*kg\b/i.exec(antiguo[2]);
    return { series: Number(antiguo[1]), peso: kg ? kg[1].replace('.', ',') : '', unidad: 'reps' };
  }
  return { series: null, peso: '', unidad: 'reps' };
}

/** Aparta la línea `**3 x 8-10** · **39 kg** · …` para que la pantalla la pinte en una sola fila. */
function separarFicha(cabecera: string): Pick<EjercicioSesion, 'cabecera' | 'ficha' | 'pie'> {
  const lineas = cabecera.split('\n');
  const i = lineas.findIndex((l) => l.includes('·') && /\*\*\s*\d+\s*x(\s|\*)/i.test(l) && !/^\s*([-*+]\s|#)/.test(l));
  if (i < 0) return { cabecera, ficha: [], pie: '' };
  const ficha = lineas[i]
    .replace(/&(emsp|ensp|nbsp);/g, ' ')
    .split('·')
    .map((t) => t.trim())
    .filter(Boolean);
  return { cabecera: recortar(lineas.slice(0, i)), ficha, pie: lineas.slice(i + 1).join('\n').trim() };
}

function leerEjercicio(titulo: string, lineas: string[]): EjercicioSesion {
  const partes: Record<'cabecera' | 'ejecucion' | 'notas', string[]> = { cabecera: [], ejecucion: [], notas: [] };
  let actual: keyof typeof partes = 'cabecera';
  for (const linea of lineas) {
    const apartado = APARTADO_RE.exec(linea.trim());
    if (apartado) {
      actual = apartado[1].toLowerCase() === 'notas' ? 'notas' : 'ejecucion';
      continue;
    }
    partes[actual].push(linea);
  }
  let imagen: EjercicioSesion['imagen'] = null;
  let ajuste = '';
  // La primera línea es el propio `###`.
  const resto = partes.cabecera.slice(1).filter((linea) => {
    const texto = linea.trim();
    const foto = imagen ? null : IMAGEN_RE.exec(texto);
    if (foto) {
      imagen = { alt: foto[1], src: foto[2] };
      return false;
    }
    const marcado = AJUSTE_RES.map((re) => re.exec(texto)).find(Boolean);
    if (marcado) {
      ajuste = marcado[1].replace(/\*\*/g, '').trim();
      return false;
    }
    return true;
  });
  const cabecera = recortar(resto);
  const nombre = titulo.replace(PREFIJO_RE, '').trim();
  return {
    nombre,
    titulo: nombre,
    imagen,
    ajuste,
    ...separarFicha(cabecera),
    ejecucion: recortar(partes.ejecucion),
    notas: recortar(partes.notas),
    ...leerFicha(cabecera),
  };
}

export function dividirEjercicios(sesion: string): SesionDividida {
  const intro: string[] = [];
  const bloques: { titulo: string; lineas: string[] }[] = [];
  let enValla = false;
  for (const linea of sesion.split('\n')) {
    if (VALLA_RE.test(linea)) enValla = !enValla;
    const enc = enValla ? null : EJERCICIO_RE.exec(linea);
    if (enc) bloques.push({ titulo: enc[1].trim(), lineas: [linea] });
    else if (bloques.length) bloques[bloques.length - 1].lineas.push(linea);
    else intro.push(linea);
  }

  const ejercicios = bloques.map((b) => leerEjercicio(b.titulo, b.lineas));
  // El nombre identifica lo registrado: dos iguales en la misma sesión no pueden compartirlo.
  const vistos = new Map<string, number>();
  for (const e of ejercicios) {
    const n = (vistos.get(e.nombre) ?? 0) + 1;
    vistos.set(e.nombre, n);
    if (n > 1) e.nombre = `${e.nombre} (${n})`;
  }
  return { intro: recortar(intro), ejercicios };
}
