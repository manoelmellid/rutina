// Lógica del registro de entrenos de Gym: sin React ni base de datos.
import type { EjercicioBorrador, EjercicioRegistrado, Entreno, SerieRegistrada } from './db';
import type { EjercicioSesion } from './gymEjercicios';

/** "02-12" a partir de "2026-12-02". */
export function fechaCorta(fecha: string): string {
  return `${fecha.slice(8, 10)}-${fecha.slice(5, 7)}`;
}

function numero(texto: string): number | null {
  const limpio = texto.trim().replace(',', '.');
  if (!limpio) return null;
  const n = Number(limpio);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function textoNumero(n: number): string {
  return String(n).replace('.', ',');
}

/** Campos de un ejercicio sin nada tecleado: tantas filas como series, la primera con el peso del .md. */
export function estadoInicial(ej: EjercicioSesion, guardado?: EjercicioRegistrado): EjercicioBorrador {
  const planeadas = ej.series ?? 0;
  if (!guardado) {
    return {
      filas: Array.from({ length: planeadas }, (_, i) => ({ peso: i === 0 ? ej.peso : '', reps: '' })),
      nota: '',
      inicio: null,
    };
  }
  const filas = guardado.series.map((s) => ({
    peso: s.peso === null ? '' : textoNumero(s.peso),
    reps: String(s.reps),
  }));
  while (filas.length < planeadas) filas.push({ peso: filas.length === 0 ? ej.peso : '', reps: '' });
  return { filas, nota: guardado.nota, inicio: guardado.inicio };
}

/** Solo cuentan las series con repeticiones; sin peso propio, heredan el de la serie de arriba. */
export function seriesValidas(filas: EjercicioBorrador['filas']): SerieRegistrada[] {
  const series: SerieRegistrada[] = [];
  let arriba: number | null = null;
  for (const fila of filas) {
    const peso: number | null = numero(fila.peso) ?? arriba;
    arriba = peso;
    const reps = numero(fila.reps);
    if (reps !== null && reps > 0) series.push({ peso, reps });
  }
  return series;
}

export function tieneContenido(estado: EjercicioBorrador): boolean {
  return estado.nota.trim() !== '' || estado.filas.some((f) => f.reps.trim() !== '');
}

/**
 * Ejercicios a guardar: los de la sesión que tengan series o nota, más los que ya estaban guardados
 * ese día y han desaparecido del .md (cambiarlo no debe borrar lo hecho). En orden de realización.
 */
export function construirEjercicios(
  ejercicios: EjercicioSesion[],
  estadoDe: (ej: EjercicioSesion) => EjercicioBorrador,
  previo: Entreno | undefined,
  ahora: number,
): EjercicioRegistrado[] {
  const enSesion = new Set(ejercicios.map((e) => e.nombre));
  const resultado = (previo?.ejercicios ?? []).filter((e) => !enSesion.has(e.nombre));
  ejercicios.forEach((ej, i) => {
    if (ej.series === null) return;
    const estado = estadoDe(ej);
    const series = seriesValidas(estado.filas);
    const nota = estado.nota.trim();
    if (!series.length && !nota) return;
    resultado.push({ nombre: ej.nombre, unidad: ej.unidad, series, nota, inicio: estado.inicio ?? ahora + i });
  });
  return resultado.sort((a, b) => a.inicio - b.inicio);
}

/** La vez anterior que se hizo un ejercicio: primero en la misma sesión, si no en cualquiera. */
export function ultimaVez(
  entrenos: Entreno[],
  nombre: string,
  dia: number,
  antesDe: string,
): { fecha: string; ejercicio: EjercicioRegistrado } | null {
  const candidatos = entrenos
    .filter((e) => e.fecha < antesDe)
    .flatMap((e) => {
      const ejercicio = e.ejercicios.find((x) => x.nombre === nombre && x.series.length > 0);
      return ejercicio ? [{ fecha: e.fecha, dia: e.dia, ejercicio }] : [];
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  return candidatos.find((c) => c.dia === dia) ?? candidatos[0] ?? null;
}

export function resumenSeries(ej: Pick<EjercicioRegistrado, 'unidad' | 'series'>): string {
  const sufijo = ej.unidad === 's' ? ' s' : '';
  return ej.series
    .map((s) => (s.peso === null ? `${s.reps}${sufijo}` : `${textoNumero(s.peso)}×${s.reps}${sufijo}`))
    .join(' · ');
}

/** Todas las series que marca la rutina tienen repeticiones. */
export function completo(ej: EjercicioSesion, estado: EjercicioBorrador): boolean {
  const planeadas = ej.series ?? 0;
  return planeadas > 0 && seriesValidas(estado.filas.slice(0, planeadas)).length === planeadas;
}

/** Segunda línea del ejercicio plegado: lo apuntado ("39 kg × 10 · 10 · 9") o, si no hay, lo previsto. */
export function resumenPlegado(ej: EjercicioSesion, estado: EjercicioBorrador): string {
  const series = seriesValidas(estado.filas);
  if (series.length) {
    const peso = series[0].peso;
    if (!series.every((s) => s.peso === peso)) return resumenSeries({ unidad: ej.unidad, series });
    const reps = series.map((s) => s.reps).join(' · ') + (ej.unidad === 's' ? ' s' : '');
    return peso === null ? reps : `${textoNumero(peso)} kg × ${reps}`;
  }
  const previsto = ej.ficha
    .map((t) => t.replace(/\*\*/g, '').trim())
    .filter((t) => !/^descanso/i.test(t))
    .join(' · ')
    .replace(/(\d)\s+x\s+/i, '$1 × ');
  return previsto || `${ej.series} series`;
}

/** "Borrar historial": todo menos el último entreno de cada sesión. */
export function entrenosABorrar(entrenos: Entreno[]): string[] {
  const conservado = new Map<number, Entreno>();
  for (const e of entrenos) {
    const actual = conservado.get(e.dia);
    if (!actual || e.fecha > actual.fecha) conservado.set(e.dia, e);
  }
  const ids = new Set([...conservado.values()].map((e) => e.id));
  return entrenos.filter((e) => !ids.has(e.id)).map((e) => e.id);
}

/** Un solo valor si todos son iguales; si no, separados por guiones (formato de registro_gimnasio.md). */
function compactar(valores: string[]): string {
  return valores.every((v) => v === valores[0]) ? (valores[0] ?? '') : valores.join('-');
}

const celda = (texto: string) => texto.replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');

export function exportarMarkdown(entrenos: Entreno[]): string {
  const ordenados = [...entrenos].sort(
    (a, b) => a.fecha.localeCompare(b.fecha) || a.guardadoEn.localeCompare(b.guardadoEn),
  );
  const bloques = ordenados.map((e) => {
    const filas = e.ejercicios.map((ej, i) => {
      const peso = compactar(ej.series.map((s) => (s.peso === null ? 'corporal' : textoNumero(s.peso))));
      const reps = compactar(ej.series.map((s) => String(s.reps)));
      const unidad = ej.unidad === 's' && reps ? ' s' : '';
      return `| ${i + 1} | ${celda(ej.nombre)} | ${peso} | ${ej.series.length} | ${reps}${unidad} | ${celda(ej.nota)} |`;
    });
    return [
      `## ${e.fecha} — ${e.titulo.replace(/\s+[–—-]\s+/, ', ')}`,
      '',
      '| Orden | Ejercicio | Peso (kg) | Series | Repeticiones | Notas |',
      '|---|---|---|---|---|---|',
      ...filas,
    ].join('\n');
  });
  return `# Entrenos de gimnasio\n\n${bloques.join('\n\n')}\n`;
}
