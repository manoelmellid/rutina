import { comidaId, type Comida, type Plato, type Preferencias, type TipoComida } from './db';
import { addDays, formatFullDayLabel, parseISODate, startOfWeek, toISODate } from './week';

const TIPOS: TipoComida[] = ['comida', 'cena'];

export interface SlotObjetivo {
  fecha: string; // YYYY-MM-DD
  tipo: TipoComida;
}

export interface PropuestaSlot {
  fecha: string;
  tipo: TipoComida;
  platoId: string | null; // null = no había ningún plato candidato
  perecederoUrgente: boolean; // el plato elegido usa un ingrediente que caduca pronto (Fase 6)
  quitado?: boolean; // el usuario lo dejó vacío en la propuesta
}

export interface ResultadoGeneracion {
  propuestas: PropuestaSlot[];
  sinCandidato: number;
}

export interface GeneradorInput {
  slots: SlotObjetivo[]; // ya recortados al alcance (ver slotsObjetivo)
  platos: Plato[];
  comidas: Comida[]; // todas — para anti-repetición y para saltar huecos ya ocupados
  despensaIngredienteIds: Set<string>;
  perecederosUrgentesIds: Set<string>; // ingredientes con lote abierto que caduca pronto (Fase 6)
  semanasAntiRepeticion: number; // 0 = desactivado
  rango: { desde: string; hasta: string }; // fechas del alcance (para la ventana anti-rep)
  rng?: () => number; // por defecto Math.random
}

/**
 * Huecos del tramo de Ajustes: del día `alcanceDiaInicio` hasta la `alcanceTipoFin` del día
 * `alcanceDiaFin` (si el fin cae antes que el inicio en la semana, el tramo cruza a la siguiente).
 * Con `lunesVista` (lunes de una semana futura en pantalla) se usa el tramo de esa semana; sin él,
 * el tramo en curso o, si ya pasó, el siguiente. Nunca incluye días anteriores a hoy.
 */
export function slotsObjetivo(prefs: Preferencias, hoy: Date, lunesVista?: Date): SlotObjetivo[] {
  const inicioEnSemana = (prefs.alcanceDiaInicio + 6) % 7; // 0 = lunes
  const dias = (prefs.alcanceDiaFin - prefs.alcanceDiaInicio + 7) % 7;
  const hoyISO = toISODate(hoy);

  let inicio: Date;
  if (lunesVista) {
    inicio = addDays(lunesVista, inicioEnSemana);
  } else {
    // Se empieza una semana atrás por los tramos que cruzan de semana.
    inicio = addDays(startOfWeek(hoy), inicioEnSemana - 7);
    while (toISODate(addDays(inicio, dias)) < hoyISO) inicio = addDays(inicio, 7);
  }
  const ultimo = toISODate(addDays(inicio, dias));

  return Array.from({ length: dias + 1 }, (_, i) => toISODate(addDays(inicio, i)))
    .filter((fecha) => fecha >= hoyISO)
    .flatMap((fecha) => TIPOS.map((tipo) => ({ fecha, tipo })))
    .filter((s) => !(s.fecha === ultimo && s.tipo === 'cena' && prefs.alcanceTipoFin === 'comida'));
}

/**
 * Lo que Hoy lista en "Próximos días": desde mañana hasta que acaba el tramo en curso (o el
 * siguiente, si ya pasó). Los días de fuera del tramo solo salen si tienen algo puesto.
 * `enTramo` son los ids de las comidas que caen dentro.
 */
export function proximosDias(prefs: Preferencias, hoy: Date, comidas: Comida[]) {
  const slots = slotsObjetivo(prefs, hoy);
  const enTramo = new Set(slots.map((s) => comidaId(s.fecha, s.tipo)));
  const conAlgo = new Set(comidas.filter((c) => c.especial || c.platoId).map((c) => c.id));

  // Con el tramo en marcha se miran también los días libres de después, hasta que empiece otro.
  const libres = 6 - ((prefs.alcanceDiaFin - prefs.alcanceDiaInicio + 7) % 7);
  const ultimo = slots[slots.length - 1].fecha;
  const enMarcha = slots[0].fecha === toISODate(hoy);
  const limite = enMarcha ? toISODate(addDays(parseISODate(ultimo), libres)) : ultimo;

  const fechas = Array.from({ length: 6 }, (_, i) => toISODate(addDays(hoy, i + 1))).filter(
    (fecha) =>
      fecha <= limite &&
      TIPOS.some((tipo) => enTramo.has(comidaId(fecha, tipo)) || conAlgo.has(comidaId(fecha, tipo))),
  );
  return { fechas, enTramo };
}

/** Slots de `slots` que todavía no tienen una `Comida` asignada (ni por el usuario ni por una generación previa). */
export function huecosVacios(slots: SlotObjetivo[], comidas: Comida[]): SlotObjetivo[] {
  const comidaByKey = new Map(comidas.map((c) => [c.id, c]));
  return slots.filter((s) => !comidaByKey.has(comidaId(s.fecha, s.tipo)));
}

/** Para el diálogo de confirmación: "del lunes 7 dic al viernes 11 dic, hasta la comida". */
export function describirAlcance(slots: SlotObjetivo[]): string {
  if (slots.length === 0) return '';
  const primero = slots[0];
  const ultimo = slots[slots.length - 1];
  const dia = (fecha: string) => formatFullDayLabel(parseISODate(fecha)).toLowerCase();
  const soloComida = ultimo.tipo === 'comida';
  if (primero.fecha === ultimo.fecha) {
    return soloComida ? `la comida del ${dia(ultimo.fecha)}` : `el ${dia(ultimo.fecha)}`;
  }
  const rango = `del ${dia(primero.fecha)} al ${dia(ultimo.fecha)}`;
  return soloComida ? `${rango}, hasta la comida` : rango;
}

/**
 * Sesgo suave, no un filtro: cada candidato pesa `1 + PESO_DESPENSA` si usa algo de la despensa,
 * `+PESO_URGENTE` más si además caduca pronto — así todo sigue pudiendo salir, pero lo que
 * conviene usar sale con más frecuencia. `PESO_URGENTE` pesa más que `PESO_DESPENSA` (evitar
 * desperdicio pesa más que "ya lo tengo"). 2026-09-15: sustituye al filtro duro anterior (dejaba
 * fuera el 100% de lo que no conectaba con la despensa — demasiado agresivo).
 */
const PESO_DESPENSA = 2;
const PESO_URGENTE = 5;

function pickWeighted<T>(items: T[], pesos: number[], rng: () => number): T {
  const total = pesos.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= pesos[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

/** Fisher–Yates in place, con `rng` inyectable. */
function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Construye el sorteador para un `input` dado: candidatos filtrados por tipo, anti-repetición
 * (con degradación) y el sesgo caducidad-pronto > despensa > pool tal cual. `usadosEstaTanda` se
 * pasa por referencia — el llamador decide cuándo añadir un plato elegido (para que la ventana de
 * "ya usado esta tanda" se pueda componer de comidas reales, de otras filas de una propuesta ya
 * generada, o de ambas — ver `planificar` y `rehacerSlot`). Compartido para no duplicar la lógica.
 */
function crearElegidor(input: GeneradorInput, usadosEstaTanda: Set<string>) {
  const rng = input.rng ?? Math.random;
  const platoById = new Map(input.platos.map((p) => [p.id, p]));

  const usadosRecientes = new Set<string>();
  if (input.semanasAntiRepeticion > 0) {
    // Semanas naturales (lunes a domingo), no "los 7 días anteriores": con 1, no sale nada de la
    // semana pasada entera ni de lo ya comido esta semana, aunque hayan pasado más de 7 días.
    const lunes = startOfWeek(parseISODate(input.rango.desde));
    const desde = toISODate(addDays(lunes, -7 * input.semanasAntiRepeticion));
    const hasta = toISODate(addDays(parseISODate(input.rango.desde), -1));
    for (const c of input.comidas) {
      if (c.platoId && c.fecha >= desde && c.fecha <= hasta) usadosRecientes.add(c.platoId);
    }
  }

  function usaDespensa(platoId: string): boolean {
    const plato = platoById.get(platoId);
    if (!plato) return false;
    return plato.ingredientes.some((pi) => input.despensaIngredienteIds.has(pi.ingredienteId));
  }

  function usaPerecederoUrgente(platoId: string): boolean {
    const plato = platoById.get(platoId);
    if (!plato) return false;
    return plato.ingredientes.some((pi) => input.perecederosUrgentesIds.has(pi.ingredienteId));
  }

  function elegir(tipo: TipoComida): string | null {
    const base = input.platos.filter((p) => p.tipo === 'ambas' || p.tipo === tipo).map((p) => p.id);
    if (base.length === 0) return null;

    const escalones = [
      base.filter((id) => !usadosRecientes.has(id) && !usadosEstaTanda.has(id)),
      base.filter((id) => !usadosEstaTanda.has(id)),
      base,
    ];
    const pool = escalones.find((e) => e.length > 0) ?? base;

    // Sesgo suave (ver PESO_DESPENSA/PESO_URGENTE): más probable, nunca excluyente.
    const pesos = pool.map(
      (id) => 1 + (usaDespensa(id) ? PESO_DESPENSA : 0) + (usaPerecederoUrgente(id) ? PESO_URGENTE : 0),
    );
    return pickWeighted(pool, pesos, rng);
  }

  return { elegir, usaPerecederoUrgente };
}

/**
 * Sorteo aleatorio y sencillo: filtra por tipo de plato, evita repetir lo usado recientemente
 * (degradando si hace falta), y dentro de eso sesga hacia platos con algún ingrediente ya en
 * la despensa. Puro — no lee ni escribe la base de datos.
 */
export function planificar(input: GeneradorInput): ResultadoGeneracion {
  const rng = input.rng ?? Math.random;
  const huecos = huecosVacios(input.slots, input.comidas);

  const usadosEstaTanda = new Set<string>();
  for (const c of input.comidas) {
    if (c.platoId && c.fecha >= input.rango.desde && c.fecha <= input.rango.hasta) {
      usadosEstaTanda.add(c.platoId);
    }
  }

  const { elegir, usaPerecederoUrgente } = crearElegidor(input, usadosEstaTanda);

  const propuestas: PropuestaSlot[] = [];
  for (const slot of shuffle(huecos, rng)) {
    const platoId = elegir(slot.tipo);
    if (platoId) usadosEstaTanda.add(platoId);
    propuestas.push({
      fecha: slot.fecha,
      tipo: slot.tipo,
      platoId,
      perecederoUrgente: platoId !== null && usaPerecederoUrgente(platoId),
    });
  }

  propuestas.sort((a, b) => {
    if (a.fecha !== b.fecha) return a.fecha < b.fecha ? -1 : 1;
    if (a.tipo === b.tipo) return 0;
    return a.tipo === 'comida' ? -1 : 1;
  });

  return { propuestas, sinCandidato: propuestas.filter((p) => p.platoId === null).length };
}

/**
 * Vuelve a sortear UNA fila de una propuesta ya generada (botón "volver a tirar" por fila en
 * `PropuestaGeneradorPanel`), dejando el resto igual. `usadosEstaTanda` se reconstruye con las
 * comidas reales del rango más los platos de las OTRAS filas de `propuestaActual` (para no
 * duplicar lo que ya salió en la misma tanda), excluyendo la fila que se está rehaciendo.
 */
export function rehacerSlot(
  input: GeneradorInput,
  propuestaActual: PropuestaSlot[],
  index: number,
): PropuestaSlot {
  const slot = propuestaActual[index];
  const usadosEstaTanda = new Set<string>();
  for (const c of input.comidas) {
    if (c.platoId && c.fecha >= input.rango.desde && c.fecha <= input.rango.hasta) {
      usadosEstaTanda.add(c.platoId);
    }
  }
  propuestaActual.forEach((p, i) => {
    if (i !== index && p.platoId) usadosEstaTanda.add(p.platoId);
  });

  const { elegir, usaPerecederoUrgente } = crearElegidor(input, usadosEstaTanda);
  const platoId = elegir(slot.tipo);
  return {
    ...slot,
    platoId,
    quitado: false,
    perecederoUrgente: platoId !== null && usaPerecederoUrgente(platoId),
  };
}
