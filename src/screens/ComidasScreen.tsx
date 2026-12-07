import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import styles from './ComidasScreen.module.css';
import { WeekNav } from '../features/comidas/WeekNav';
import { DayCard } from '../features/comidas/DayCard';
import { AsignarComidaPanel } from '../features/comidas/AsignarComidaPanel';
import { PropuestaGeneradorPanel } from '../features/comidas/PropuestaGeneradorPanel';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { IconCarta, IconMes, IconRestricciones, IconSparkles } from '../components/icons';
import type { LayoutContext } from '../lib/layoutContext';
import { getWeekDays, toISODate } from '../lib/week';
import {
  describirAlcance,
  huecosVacios,
  planificar,
  rehacerSlot,
  slotsObjetivo,
  type GeneradorInput,
  type ResultadoGeneracion,
} from '../lib/generador';
import { sincronizarConsumoComida } from '../lib/consumo';
import { useModo } from '../lib/modo';
import { useSubViewHistory } from '../lib/useSubViewHistory';
import { ingredientesUrgentes } from '../lib/despensa';
import {
  comidaId,
  getAllComidas,
  getAllIngredientes,
  getAllPlatos,
  getDespensa,
  getPreferencias,
  setComida,
  clearComida,
  type Comida,
  type DespensaEntry,
  type Especial,
  type Ingrediente,
  type Plato,
  type Preferencias,
  type TipoComida,
} from '../lib/db';

interface SlotSelection {
  fecha: string;
  tipo: TipoComida;
}

export function ComidasScreen() {
  const location = useLocation();
  // Se puede llegar aquí con una semana concreta ya elegida (ej. tocar un día desde la vista de
  // Mes). Solo se lee al montar; después manda el estado local, igual que el patrón de
  // `selectedId` en PlatosScreen.
  const [weekOffset, setWeekOffset] = useState(
    (location.state as { weekOffset?: number } | null)?.weekOffset ?? 0,
  );
  // Día al que hay que hacer scroll al aterrizar: el que se tocó en Mes, o "hoy" por defecto
  // (mismo patrón de "solo se lee al montar" que weekOffset arriba).
  const [targetFecha] = useState(
    (location.state as { fecha?: string } | null)?.fecha ?? toISODate(new Date()),
  );
  // Posición exacta del scroll de la lista al salir a ver una receta (ver `abrirFicha`). Si viene,
  // se restaura tal cual en vez de colocar `targetFecha` arriba. Solo se lee al montar.
  const restoreScrollRef = useRef<number | null>(
    (location.state as { scrollTop?: number } | null)?.scrollTop ?? null,
  );
  const [platos, setPlatos] = useState<Plato[]>([]);
  const [comidas, setComidas] = useState<Comida[]>([]);
  const [prefs, setPrefs] = useState<Preferencias | null>(null);
  const [despensa, setDespensa] = useState<DespensaEntry[]>([]);
  const [ingredientes, setIngredientes] = useState<Ingrediente[]>([]);
  const [loading, setLoading] = useState(true);
  const [selection, setSelection] = useState<SlotSelection | null>(null);
  const [generateStep, setGenerateStep] = useState<'idle' | 'past' | 'completo' | 'confirm'>('idle');
  const [propuesta, setPropuesta] = useState<ResultadoGeneracion | null>(null);
  const [generadorInput, setGeneradorInput] = useState<GeneradorInput | null>(null);
  const [readyToReveal, setReadyToReveal] = useState(false);
  const { close: closeSelection } = useSubViewHistory(selection !== null, () => setSelection(null));
  const { close: closePropuesta } = useSubViewHistory(propuesta !== null, () => setPropuesta(null));
  const { setTopRightAction } = useOutletContext<LayoutContext>();
  const navigate = useNavigate();
  const { modoCompleto } = useModo();
  const targetCardRef = useRef<HTMLDivElement | null>(null);
  const dayListRef = useRef<HTMLDivElement | null>(null);
  const hasScrolledRef = useRef(false);
  const scrollPosRef = useRef(0);

  useEffect(() => {
    Promise.all([
      getAllPlatos(),
      getAllComidas(),
      getPreferencias(),
      getDespensa(),
      getAllIngredientes(),
    ]).then(([p, c, pr, d, i]) => {
      setPlatos(p);
      setComidas(c);
      setPrefs(pr);
      setDespensa(d);
      setIngredientes(i);
      setLoading(false);
    });
  }, []);

  const days = useMemo(() => getWeekDays(weekOffset), [weekOffset]);
  /** Huecos del tramo de Ajustes para la semana en pantalla. */
  const slotsDelTramo = useCallback(
    (p: Preferencias) => slotsObjetivo(p, new Date(), weekOffset > 0 ? days[0] : undefined),
    [weekOffset, days],
  );
  const platoById = useMemo(() => new Map(platos.map((p) => [p.id, p])), [platos]);
  const ingredienteById = useMemo(() => new Map(ingredientes.map((i) => [i.id, i])), [ingredientes]);

  useEffect(() => {
    if (selection || propuesta) {
      setTopRightAction(null);
      return;
    }
    setTopRightAction([
      {
        icon: <IconSparkles />,
        label: 'Generar comidas',
        variant: 'accent',
        onClick: () => {
          if (weekOffset < 0) {
            setGenerateStep('past');
            return;
          }
          if (!prefs) return;
          if (huecosVacios(slotsDelTramo(prefs), comidas).length === 0) {
            setGenerateStep('completo');
          } else {
            setGenerateStep('confirm');
          }
        },
      },
      {
        icon: <IconRestricciones />,
        label: 'Restricciones',
        variant: 'danger',
        onClick: () => navigate('/comidas/restricciones'),
      },
      // En modo sencillo estos dos van en la barra de abajo.
      ...(modoCompleto
        ? [
            {
              icon: <IconMes />,
              label: 'Calendario',
              showLabel: true,
              onClick: () => navigate('/comidas/mes'),
            },
            {
              icon: <IconCarta />,
              label: 'Platos',
              showLabel: true,
              onClick: () => navigate('/comidas/platos'),
            },
          ]
        : []),
    ]);
    return () => setTopRightAction(null);
  }, [setTopRightAction, navigate, selection, propuesta, weekOffset, prefs, comidas, modoCompleto, slotsDelTramo]);

  // Coloca la vista en `targetFecha` (hoy por defecto, o el día que se tocó desde Mes) cuando esa
  // fecha cae en la semana visible; si no (p. ej. navegando con ‹/› a otra semana), vuelve al
  // principio. Ported de comidas-app: doble rAF para medir tras el layout real, retry de
  // respaldo, y la lista oculta hasta el primer intento para que no se vea el salto desde el lunes.
  // Restauración exacta al volver de una receta: síncrona y antes del primer pintado, así que no
  // hay salto ni animación. Va antes que el efecto de abajo, que consume `restoreScrollRef`.
  useLayoutEffect(() => {
    if (loading || restoreScrollRef.current === null || !dayListRef.current) return;
    dayListRef.current.scrollTop = restoreScrollRef.current;
    hasScrolledRef.current = true;
    setReadyToReveal(true);
  }, [loading]);

  useEffect(() => {
    if (loading) return;

    // Primera colocación tras volver de una receta: ya restaurada arriba, no hay que moverla.
    if (restoreScrollRef.current !== null) {
      restoreScrollRef.current = null;
      return;
    }

    function scrollToTarget() {
      const container = dayListRef.current;
      const card = targetCardRef.current;
      if (container && card) {
        const delta = card.getBoundingClientRect().top - container.getBoundingClientRect().top;
        if (Math.abs(delta) >= 1) {
          container.scrollBy({ top: delta, behavior: hasScrolledRef.current ? 'smooth' : 'auto' });
        }
        hasScrolledRef.current = true;
      } else if (container) {
        container.scrollTop = 0;
      }
      setReadyToReveal(true);
    }

    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(scrollToTarget);
    });
    const retry = setTimeout(scrollToTarget, 350);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      clearTimeout(retry);
    };
  }, [weekOffset, loading]);

  // Al volver del panel de asignar, restaura el scroll de la lista de días (síncrono,
  // antes de pintar, para que no haya parpadeo).
  useLayoutEffect(() => {
    if (selection) return;
    if (dayListRef.current) dayListRef.current.scrollTop = scrollPosRef.current;
  }, [selection]);

  function getComida(fecha: string, tipo: TipoComida): Comida | undefined {
    return comidas.find((c) => c.id === comidaId(fecha, tipo));
  }

  function getPlatoNombre(platoId: string): string {
    return platos.find((p) => p.id === platoId)?.nombre ?? '(eliminado)';
  }

  function upsertLocalComida(c: Comida) {
    setComidas((prev) => [...prev.filter((x) => x.id !== c.id), c]);
  }

  // Abre la receta en la pantalla de Platos. Antes de salir deja en la entrada actual del
  // historial la semana y el scroll exacto en los que estamos, para que al volver (botón o swipe)
  // aterrice en el mismo punto, sin saltos.
  function abrirFicha(platoId: string, fecha: string) {
    navigate('/comidas', {
      replace: true,
      state: { weekOffset, fecha, scrollTop: dayListRef.current?.scrollTop ?? 0 },
    });
    navigate('/comidas/platos', { state: { platoId } });
  }

  function openSlot(fecha: string, tipo: TipoComida) {
    scrollPosRef.current = dayListRef.current?.scrollTop ?? 0;
    setSelection({ fecha, tipo });
  }

  async function handleAssignPlato(platoId: string) {
    if (!selection) return;
    const existing = getComida(selection.fecha, selection.tipo);
    const c: Comida = {
      id: comidaId(selection.fecha, selection.tipo),
      fecha: selection.fecha,
      tipo: selection.tipo,
      platoId,
      especial: null,
      tags: [],
      consumoAplicado: existing?.consumoAplicado ?? null,
    };
    await setComida(c);
    // Fase 5: si el día ya toca (hoy o pasado), ajusta la despensa — revierte lo del plato
    // anterior si lo había y aplica lo del nuevo.
    const actualizada = await sincronizarConsumoComida(c, platoById, new Date());
    upsertLocalComida(actualizada ?? c);
    setSelection(null);
  }

  async function handleAssignEspecial(especial: Especial, tags: string[]) {
    if (!selection) return;
    const existing = getComida(selection.fecha, selection.tipo);
    const c: Comida = {
      id: comidaId(selection.fecha, selection.tipo),
      fecha: selection.fecha,
      tipo: selection.tipo,
      platoId: null,
      especial,
      tags,
      consumoAplicado: existing?.consumoAplicado ?? null,
    };
    await setComida(c);
    const actualizada = await sincronizarConsumoComida(c, platoById, new Date());
    upsertLocalComida(actualizada ?? c);
    setSelection(null);
  }

  async function handleClear() {
    if (!selection) return;
    const existing = getComida(selection.fecha, selection.tipo);
    if (existing) {
      // Si ya se había descontado, devolver esa cantidad a la despensa antes de borrar la fila.
      await sincronizarConsumoComida(
        { ...existing, platoId: null, especial: null, tags: [] },
        platoById,
        new Date(),
      );
    }
    await clearComida(selection.fecha, selection.tipo);
    setComidas((prev) => prev.filter((c) => c.id !== comidaId(selection.fecha, selection.tipo)));
    setSelection(null);
  }

  function handleGenerar() {
    if (!prefs) return;
    const slots = slotsDelTramo(prefs);
    const fechas = [...new Set(slots.map((s) => s.fecha))].sort();
    if (fechas.length === 0) return;
    const rango = { desde: fechas[0], hasta: fechas[fechas.length - 1] };
    // En modo sencillo el sorteo no mira la despensa. Un ingrediente en déficit (cantidad negativa, ver consumirDeDespensa en db.ts) no cuenta
    // como "hay algo en la despensa" — no hay comida física, es una deuda.
    const enCasa = modoCompleto ? despensa : [];
    const despensaIngredienteIds = new Set(
      enCasa.filter((e) => e.cantidad > 0).map((e) => e.ingredienteId),
    );
    const perecederosUrgentesIds = ingredientesUrgentes(enCasa, ingredienteById, new Date());
    const input: GeneradorInput = {
      slots,
      platos,
      comidas,
      despensaIngredienteIds,
      perecederosUrgentesIds,
      semanasAntiRepeticion: prefs.semanasAntiRepeticion,
      rango,
    };
    setGenerateStep('idle');
    setGeneradorInput(input);
    // "Volver a tirar" no repone lo que se quitó de la propuesta.
    const quitados = propuesta?.propuestas.filter((p) => p.quitado) ?? [];
    const claves = new Set(quitados.map((p) => comidaId(p.fecha, p.tipo)));
    const nueva = planificar({
      ...input,
      slots: slots.filter((s) => !claves.has(comidaId(s.fecha, s.tipo))),
    });
    // El tipo se ordena al revés: alfabéticamente 'cena' iría antes que 'comida'.
    const propuestas = [...nueva.propuestas, ...quitados].sort(
      (a, b) => a.fecha.localeCompare(b.fecha) || b.tipo.localeCompare(a.tipo),
    );
    setPropuesta({ propuestas, sinCandidato: nueva.sinCandidato });
  }

  function cambiarFila(index: number, fila: ResultadoGeneracion['propuestas'][number]) {
    if (!propuesta) return;
    const propuestas = propuesta.propuestas.map((p, i) => (i === index ? fila : p));
    const sinCandidato = propuestas.filter((p) => p.platoId === null && !p.quitado).length;
    setPropuesta({ propuestas, sinCandidato });
  }

  function handleRerollSlot(index: number) {
    if (!propuesta || !generadorInput) return;
    cambiarFila(index, rehacerSlot(generadorInput, propuesta.propuestas, index));
  }

  function handleQuitarSlot(index: number) {
    if (!propuesta) return;
    const fila = propuesta.propuestas[index];
    cambiarFila(index, { ...fila, platoId: null, perecederoUrgente: false, quitado: true });
  }

  async function handleAceptarPropuesta() {
    if (!propuesta) return;
    const asignadas = propuesta.propuestas.filter(
      (p): p is typeof p & { platoId: string } => p.platoId !== null,
    );
    await Promise.all(
      asignadas.map((p) =>
        setComida({
          id: comidaId(p.fecha, p.tipo),
          fecha: p.fecha,
          tipo: p.tipo,
          platoId: p.platoId,
          especial: null,
          tags: [],
          consumoAplicado: null,
        }),
      ),
    );
    for (const p of asignadas) {
      upsertLocalComida({
        id: comidaId(p.fecha, p.tipo),
        fecha: p.fecha,
        tipo: p.tipo,
        platoId: p.platoId,
        especial: null,
        tags: [],
        consumoAplicado: null,
      });
    }
    setPropuesta(null);
  }

  if (loading) return null;

  if (selection) {
    return (
      <AsignarComidaPanel
        fecha={selection.fecha}
        tipo={selection.tipo}
        platos={platos}
        currentComida={getComida(selection.fecha, selection.tipo)}
        onClose={closeSelection}
        onAssignPlato={handleAssignPlato}
        onAssignEspecial={handleAssignEspecial}
        onClear={handleClear}
      />
    );
  }

  if (propuesta) {
    return (
      <PropuestaGeneradorPanel
        propuesta={propuesta}
        getPlatoNombre={getPlatoNombre}
        onReroll={handleGenerar}
        onRerollSlot={handleRerollSlot}
        onQuitarSlot={handleQuitarSlot}
        onAccept={handleAceptarPropuesta}
        onCancel={closePropuesta}
      />
    );
  }

  return (
    <div className={styles.screen}>
      <div className={styles.header}>
        <WeekNav days={days} weekOffset={weekOffset} onChangeOffset={setWeekOffset} />
      </div>

      <div
        className={`${styles.dayList} ${readyToReveal ? '' : styles.dayListHidden}`}
        ref={dayListRef}
      >
        {days.map((date) => {
          const fecha = toISODate(date);
          return (
            <div key={fecha} ref={fecha === targetFecha ? targetCardRef : undefined}>
              <DayCard
                date={date}
                getComida={(tipo) => getComida(fecha, tipo)}
                getPlatoNombre={getPlatoNombre}
                onTapSlot={(tipo) => openSlot(fecha, tipo)}
                onOpenPlato={(platoId) => abrirFicha(platoId, fecha)}
              />
            </div>
          );
        })}
      </div>

      {generateStep === 'past' && (
        <ConfirmDialog
          title="Semana pasada"
          message="No se pueden generar comidas de una semana que ya pasó."
          confirmLabel="Entendido"
          onConfirm={() => setGenerateStep('idle')}
          onCancel={() => setGenerateStep('idle')}
        />
      )}
      {generateStep === 'completo' && (
        <ConfirmDialog
          title="Ya está todo generado"
          message="Ya tienes plato asignado en todos los huecos de ese rango. Si quieres generar alguno en concreto, quita antes su asignación."
          confirmLabel="Entendido"
          onConfirm={() => setGenerateStep('idle')}
          onCancel={() => setGenerateStep('idle')}
        />
      )}
      {generateStep === 'confirm' && prefs && (
        <ConfirmDialog
          title={`¿Generar ${describirAlcance(slotsDelTramo(prefs))}?`}
          message="Rellena solo los huecos vacíos, y no toca lo que ya pusiste a mano."
          confirmLabel="Generar"
          cancelLabel="Cancelar"
          onConfirm={handleGenerar}
          onCancel={() => setGenerateStep('idle')}
        />
      )}
    </div>
  );
}
