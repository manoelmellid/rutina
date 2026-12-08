import { addDays, toISODate } from './week';
import {
  addToDespensa,
  consumirDeDespensa,
  getAllPlatos,
  getComidasEnRango,
  getPreferencias,
  setComida,
  type Comida,
  type Plato,
  type PlatoIngrediente,
} from './db';

interface DecisionConsumo {
  comidaActualizada: Comida;
  aAplicar: PlatoIngrediente[]; // restar de la despensa (y abrir su lote si hace falta)
  aRevertir: PlatoIngrediente[]; // devolver a la despensa (lote abierto)
  cambia: boolean; // false = nada que hacer (ni setComida ni tocar despensa)
}

/**
 * Pura: decide qué hace falta ajustar en la despensa para que `comida.consumoAplicado` refleje
 * la realidad de hoy (¿toca ya, con qué plato?). No escribe nada — eso lo hace
 * `sincronizarConsumoComida`. Solo reacciona a *qué plato* tiene asignada la comida, no al
 * contenido de `Plato.ingredientes` en sí: si el plato ya asignado cambia su receta después de
 * haberse consumido, ese consumo pasado no se recalcula (alcance explícito de esta fase).
 */
function decidirConsumo(comida: Comida, plato: Plato | undefined, hoy: Date): DecisionConsumo {
  const toca = comida.platoId !== null && comida.fecha <= toISODate(hoy);
  const deseado = toca ? { platoId: comida.platoId!, ingredientes: plato?.ingredientes ?? [] } : null;
  const actual = comida.consumoAplicado;

  const sinCambios =
    (actual === null && deseado === null) ||
    (actual !== null && deseado !== null && actual.platoId === deseado.platoId);
  if (sinCambios) return { comidaActualizada: comida, aAplicar: [], aRevertir: [], cambia: false };

  return {
    comidaActualizada: { ...comida, consumoAplicado: deseado },
    aAplicar: deseado?.ingredientes ?? [],
    aRevertir: actual?.ingredientes ?? [],
    cambia: true,
  };
}

/** En modo sencillo la despensa no se toca. */
async function despensaActiva(): Promise<boolean> {
  return (await getPreferencias()).modoCompleto;
}

/**
 * Aplica `decidirConsumo` para una comida concreta: revierte lo del plato anterior si lo hubiera,
 * aplica lo del plato actual si toca, y guarda la comida con `consumoAplicado` al día. Devuelve la
 * comida actualizada si hubo cambios, o `null` si no hacía falta tocar nada (llamada barata,
 * segura de invocar siempre que se guarda/borra una comida).
 */
export async function sincronizarConsumoComida(
  comida: Comida,
  platoById: Map<string, Plato>,
  hoy: Date,
): Promise<Comida | null> {
  // Primero se mira si hay algo que ajustar: casi nunca lo hay, y así no se lee nada de más.
  const decision = decidirConsumo(comida, comida.platoId ? platoById.get(comida.platoId) : undefined, hoy);
  if (!decision.cambia || !(await despensaActiva())) return null;
  for (const pi of decision.aRevertir) await addToDespensa(pi.ingredienteId, pi.cantidad, true);
  for (const pi of decision.aAplicar) await consumirDeDespensa(pi.ingredienteId, pi.cantidad);
  await setComida(decision.comidaActualizada);
  return decision.comidaActualizada;
}

function mismosIngredientes(a: PlatoIngrediente[], b: PlatoIngrediente[]): boolean {
  if (a.length !== b.length) return false;
  const mapa = new Map(a.map((pi) => [pi.ingredienteId, pi.cantidad]));
  return b.every((pi) => mapa.get(pi.ingredienteId) === pi.cantidad);
}

/**
 * Si `plato` tiene alguna comida de HOY ya consumida (`consumoAplicado`) con una receta distinta
 * a la actual, la reajusta: revierte lo que se había restado con la receta vieja y aplica la
 * nueva. Se llama al guardar un plato — sin esto, editar la receta de un plato ya "cocinado" hoy
 * (recuerda: el descuento es por fecha, no por hora — a las 12:55 la comida de hoy ya puede estar
 * marcada como consumida aunque aún no la hayas hecho de verdad) no se refleja ni en la despensa ni
 * en la lista de la compra hasta el día siguiente.
 *
 * Deliberadamente acotado a HOY, no al mismo barrido de `VENTANA_DIAS` días que usa
 * `sincronizarConsumoPendiente` — decisión explícita del usuario 2026-09-15: una comida de hace
 * semanas ya es historial, no tiene sentido reescribirla solo porque hoy cambies la receta.
 */
export async function resincronizarRecetaHoy(plato: Plato, hoy: Date): Promise<void> {
  if (!(await despensaActiva())) return;
  const hoyISO = toISODate(hoy);
  const comidasHoy = await getComidasEnRango(hoyISO, hoyISO);
  for (const c of comidasHoy) {
    if (c.platoId !== plato.id || c.consumoAplicado === null) continue;
    if (mismosIngredientes(c.consumoAplicado.ingredientes, plato.ingredientes)) continue;
    for (const pi of c.consumoAplicado.ingredientes) await addToDespensa(pi.ingredienteId, pi.cantidad, true);
    for (const pi of plato.ingredientes) await consumirDeDespensa(pi.ingredienteId, pi.cantidad);
    await setComida({ ...c, consumoAplicado: { platoId: plato.id, ingredientes: plato.ingredientes } });
  }
}

const VENTANA_DIAS = 60; // cuánto para atrás se revisa en el barrido de arranque

let enCurso: Promise<void> | null = null;

/**
 * Al activar el modo completo: las comidas de días anteriores a hoy se marcan como ya
 * descontadas sin restar nada. Sin esto, el barrido de arranque restaría de golpe todo lo
 * planificado mientras la despensa estaba parada. Hoy cuenta con normalidad.
 */
export async function darPorHechasSinRestar(hoy: Date): Promise<void> {
  const desde = toISODate(addDays(hoy, -VENTANA_DIAS));
  const ayer = toISODate(addDays(hoy, -1));
  for (const c of await getComidasEnRango(desde, ayer)) {
    if ((c.consumoAplicado?.platoId ?? null) === c.platoId) continue;
    const consumoAplicado = c.platoId ? { platoId: c.platoId, ingredientes: [] } : null;
    await setComida({ ...c, consumoAplicado });
  }
}

/**
 * Barrido de arranque: revisa las comidas de los últimos `VENTANA_DIAS` días hasta hoy y
 * sincroniza cada una (la mayoría son no-ops baratos: ya están al día). Deduplicado con un guard
 * en memoria para que un doble montaje del efecto que la llama (p. ej. React StrictMode) no
 * aplique el mismo consumo dos veces — misma lección que el bug de ids duplicados de Compra/F4.
 */
export function sincronizarConsumoPendiente(hoy: Date): Promise<void> {
  if (enCurso) return enCurso;
  enCurso = ejecutar(hoy).finally(() => {
    enCurso = null;
  });
  return enCurso;
}

async function ejecutar(hoy: Date): Promise<void> {
  if (!(await despensaActiva())) return;
  const desde = toISODate(addDays(hoy, -VENTANA_DIAS));
  const hasta = toISODate(hoy);
  const [comidas, platos] = await Promise.all([getComidasEnRango(desde, hasta), getAllPlatos()]);
  const platoById = new Map(platos.map((p) => [p.id, p]));
  for (const comida of comidas) {
    await sincronizarConsumoComida(comida, platoById, hoy);
  }
}
