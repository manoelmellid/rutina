import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import comunes from '../styles/comunes.module.css';
import styles from './HoyScreen.module.css';
import { IconAjustes, IconAvanzar, IconCompra, IconGym } from '../components/icons';
import type { LayoutContext } from '../lib/layoutContext';
import { useModo } from '../lib/modo';
import {
  esCompraUrgente,
  estadoCompra,
  reconciliarListaCompra,
  ventanaCompra,
  type EstadoCompra,
} from '../lib/compra';
import { proximosDias } from '../lib/generador';
import { dividirSesiones, nombreSesion } from '../lib/gymSesiones';
import {
  formatLongDayLabel,
  formatShortWeekday,
  parseISODate,
  toISODate,
  weekOffsetDe,
} from '../lib/week';
import {
  comidaId,
  deleteItemCompra,
  getAllIngredientes,
  getAllPlatos,
  getComidasEnRango,
  getDespensa,
  getGymDoc,
  getListaCompra,
  getPreferencias,
  saveItemCompra,
  type Comida,
  type Plato,
  type TipoComida,
} from '../lib/db';

const TIPOS: { tipo: TipoComida; label: string }[] = [
  { tipo: 'comida', label: 'Comida' },
  { tipo: 'cena', label: 'Cena' },
];

/** Nombre de la sesión de Gym de ese día, "Descanso", o null si no hay rutina con días. */
async function sesionDeGym(dia: number): Promise<string | null> {
  const doc = await getGymDoc();
  if (!doc) return null;
  const { porDia } = dividirSesiones(doc.contenido);
  if (porDia.size === 0) return null;
  const sesion = porDia.get(dia);
  return sesion ? nombreSesion(sesion.titulo) || 'Sesión' : 'Descanso';
}

interface ResumenComida {
  texto: string;
  clase: string;
}

function resumenComida(comida: Comida | undefined, platoById: Map<string, Plato>): ResumenComida {
  if (!comida) return { texto: 'Sin asignar', clase: styles.valorVacio };
  if (comida.especial) {
    const nombre = comida.especial === 'tupper' ? 'Tupper' : 'Fuera';
    return {
      texto: comida.tags.length ? `${nombre} · ${comida.tags.join(', ')}` : nombre,
      clase: styles.valorEspecial,
    };
  }
  if (comida.platoId) {
    const nombre = platoById.get(comida.platoId)?.nombre ?? '(eliminado)';
    return { texto: nombre, clase: nombre === '(eliminado)' ? styles.valorEliminado : '' };
  }
  return { texto: 'Sin asignar', clase: styles.valorVacio };
}

export function HoyScreen() {
  const { setTopRightAction, setSubtitle } = useOutletContext<LayoutContext>();
  const navigate = useNavigate();
  const { modoCompleto } = useModo();
  const [ahora, setAhora] = useState(() => new Date());
  const [fechas, setFechas] = useState<string[]>([]);
  const [enTramo, setEnTramo] = useState<Set<string>>(new Set());
  const [comidas, setComidas] = useState<Comida[]>([]);
  const [platos, setPlatos] = useState<Plato[]>([]);
  const [estado, setEstado] = useState<EstadoCompra | null>(null);
  const [gym, setGym] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setTopRightAction({
      icon: <IconAjustes />,
      label: 'Ajustes',
      onClick: () => navigate('/ajustes'),
    });
    return () => setTopRightAction(null);
  }, [setTopRightAction, navigate]);

  useEffect(() => {
    setSubtitle(formatLongDayLabel(ahora));
    return () => setSubtitle(null);
  }, [ahora, setSubtitle]);

  // Si la app se queda abierta de un día para otro, "hoy" se actualiza al volver a primer plano.
  useEffect(() => {
    const actualizar = () => {
      if (document.visibilityState === 'visible') setAhora(new Date());
    };
    document.addEventListener('visibilitychange', actualizar);
    return () => document.removeEventListener('visibilitychange', actualizar);
  }, []);

  useEffect(() => {
    async function cargar() {
      // La ventana de Compra (8 días) contiene siempre los que pinta Hoy (7 como mucho), así que
      // las comidas se piden una sola vez y todo lo demás a la vez.
      const ventana = ventanaCompra(ahora);
      const [prefs, comidasVentana, platosAll, compra] = await Promise.all([
        getPreferencias(),
        getComidasEnRango(ventana.desde, ventana.hasta),
        getAllPlatos(),
        modoCompleto
          ? Promise.all([getListaCompra(), getDespensa(), getAllIngredientes(), sesionDeGym(ahora.getDay())])
          : null,
      ]);
      const proximos = proximosDias(prefs, ahora, comidasVentana);

      if (compra) {
        const [itemsRaw, despensaAll, ingredientesAll, sesion] = compra;
        const resultado = reconciliarListaCompra({
          items: itemsRaw,
          comidas: comidasVentana,
          platos: platosAll,
          despensa: despensaAll,
          ingredientes: ingredientesAll,
        });
        await Promise.all([
          ...resultado.aGuardar.map((i) => saveItemCompra(i)),
          ...resultado.aBorrar.map((id) => deleteItemCompra(id)),
        ]);
        const comidasPorId = new Map(comidasVentana.map((c) => [c.id, c]));
        setEstado(estadoCompra(resultado.items, comidasPorId, ahora));
        setGym(sesion);
      }

      setFechas([toISODate(ahora), ...proximos.fechas]);
      setEnTramo(proximos.enTramo);
      setComidas(comidasVentana);
      setPlatos(platosAll);
      setLoading(false);
    }
    cargar();
  }, [modoCompleto, ahora]);

  const platoById = useMemo(() => new Map(platos.map((p) => [p.id, p])), [platos]);

  if (loading) return null;

  const [hoy, ...siguientes] = fechas;
  const comidaDe = (fecha: string, tipo: TipoComida) => comidas.find((c) => c.fecha === fecha && c.tipo === tipo);

  function irAComidas(fecha: string) {
    navigate('/comidas', { state: { fecha, weekOffset: weekOffsetDe(parseISODate(fecha), new Date()) } });
  }

  // Con plato, abre su receta; si no hay receta que abrir, va a Comidas.
  function abrirHoy(comida: Comida | undefined) {
    const platoId = !comida?.especial ? comida?.platoId : null;
    if (platoId && platoById.has(platoId)) {
      navigate('/comidas/platos', { state: { platoId, desde: 'Hoy' } });
    } else {
      irAComidas(hoy);
    }
  }

  const pendientes = estado?.pendientes ?? 0;
  const urgente = estado ? esCompraUrgente(estado) : false;

  return (
    <div>
      <div className={comunes.grupo}>
        {TIPOS.map(({ tipo, label }) => {
          const comida = comidaDe(hoy, tipo);
          const r = resumenComida(comida, platoById);
          return (
            <button key={tipo} type="button" className={`${comunes.fila} ${styles.filaHoy}`} onClick={() => abrirHoy(comida)}>
              <span className={styles.info}>
                <span className={styles.etiqueta}>{label}</span>
                <span className={`${styles.platoHoy} ${r.clase}`}>{r.texto}</span>
              </span>
              <IconAvanzar className={comunes.flecha} />
            </button>
          );
        })}
      </div>

      {modoCompleto && (
        <div className={styles.baldosas}>
          <button type="button" className={styles.baldosa} onClick={() => navigate('/compra')}>
            <span className={styles.baldosaTitulo}>
              <IconCompra />
              Compra
            </span>
            <span className={`${styles.baldosaValor} ${pendientes === 0 ? styles.alDia : urgente ? styles.urgente : ''}`}>
              {pendientes === 0 ? 'Al día' : pendientes === 1 ? '1 cosa' : `${pendientes} cosas`}
            </span>
          </button>
          {gym && (
            <button type="button" className={styles.baldosa} onClick={() => navigate('/gym')}>
              <span className={styles.baldosaTitulo}>
                <IconGym />
                Gym
              </span>
              <span className={styles.baldosaValor}>{gym}</span>
            </button>
          )}
        </div>
      )}

      {siguientes.length > 0 && (
        <>
          <p className={`${comunes.tituloSeccion} ${styles.proximos}`}>Próximos días</p>
          <div className={comunes.grupo}>
            {siguientes.map((fecha) => {
              const d = parseISODate(fecha);
              return (
                <button key={fecha} type="button" className={comunes.fila} onClick={() => irAComidas(fecha)}>
                  <span className={styles.fecha}>
                    <span className={styles.diaSemana}>{formatShortWeekday(d)}</span>
                    <span className={styles.diaNumero}>{d.getDate()}</span>
                  </span>
                  <span className={styles.dosComidas}>
                    {TIPOS.map(({ tipo }) => {
                      const comida = comidaDe(fecha, tipo);
                      const r = resumenComida(comida, platoById);
                      // Fuera del tramo y sin nada: la línea queda en blanco, sin "Sin asignar".
                      const enBlanco =
                        !enTramo.has(comidaId(fecha, tipo)) && !comida?.especial && !comida?.platoId;
                      return (
                        <span key={tipo} className={`${styles.recortado} ${r.clase}`}>
                          {enBlanco ? '\u00a0' : r.texto}
                        </span>
                      );
                    })}
                  </span>
                  <IconAvanzar className={comunes.flecha} />
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
