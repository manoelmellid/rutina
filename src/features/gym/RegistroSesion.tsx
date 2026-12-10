import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { MarkdownView } from '../../components/MarkdownView';
import {
  deleteBorrador,
  saveBorrador,
  saveEntreno,
  type BorradorEntreno,
  type EjercicioBorrador,
  type Entreno,
} from '../../lib/db';
import { camposCentrados } from '../../lib/centrarCampo';
import { dividirEjercicios, type EjercicioSesion } from '../../lib/gymEjercicios';
import {
  completo,
  construirEjercicios,
  estadoInicial,
  fechaCorta,
  resumenSeries,
  tieneContenido,
  ultimaVez,
} from '../../lib/gymRegistro';
import { TarjetaEjercicio } from './TarjetaEjercicio';
import { IconCheck } from '../../components/icons';
import comunes from '../../styles/comunes.module.css';
import styles from './RegistroSesion.module.css';

interface RegistroSesionProps {
  /** Día de la semana de la sesión que se ve. */
  dia: number;
  titulo: string;
  contenido: string;
  /** Fecha real de hoy (YYYY-MM-DD). */
  hoy: string;
  entrenos: Entreno[];
  /** Borrador de este día al montar; los cambios se avisan con `onBorrador`. */
  borradorInicial: BorradorEntreno | null;
  onBorrador: (borrador: BorradorEntreno | null) => void;
  onGuardado: (entreno: Entreno) => void;
}

/** Ejercicios de una sesión con su registro: borrador automático y "Guardar entreno". */
export function RegistroSesion({
  dia,
  titulo,
  contenido,
  hoy,
  entrenos,
  borradorInicial,
  onBorrador,
  onGuardado,
}: RegistroSesionProps) {
  const sesion = useMemo(() => dividirEjercicios(contenido), [contenido]);
  const [borrador, setBorrador] = useState(borradorInicial);
  // Copia síncrona del borrador: dos cambios seguidos no pueden partir de un estado atrasado.
  const borradorRef = useRef(borradorInicial);
  const [recienGuardado, setRecienGuardado] = useState(false);
  const [avisarFaltan, setAvisarFaltan] = useState(false);

  function fijarBorrador(b: BorradorEntreno | null) {
    borradorRef.current = b;
    setBorrador(b);
    onBorrador(b);
  }

  // Un borrador de otro día sin nada apuntado no merece conservarse. Antes de pintar, para que
  // no llegue a verse el aviso de "Borrador sin guardar".
  useLayoutEffect(() => {
    const b = borradorRef.current;
    if (b && b.fecha !== hoy && !Object.values(b.ejercicios).some(tieneContenido)) {
      deleteBorrador(dia);
      fijarBorrador(null);
    }
    // Solo al montar o al cambiar de fecha.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dia, hoy]);

  const fecha = borrador?.fecha ?? hoy;
  const guardado = entrenos.find((e) => e.id === `${fecha}__${dia}`);

  function estadoDe(ej: EjercicioSesion): EjercicioBorrador {
    return (
      borradorRef.current?.ejercicios[ej.nombre] ??
      estadoInicial(ej, guardado?.ejercicios.find((g) => g.nombre === ej.nombre))
    );
  }

  // Al entrar queda abierto el primer ejercicio sin terminar.
  const [abiertos, setAbiertos] = useState<ReadonlySet<string>>(() => {
    const primero = sesion.ejercicios.find((ej) => ej.series !== null && !completo(ej, estadoDe(ej)));
    return new Set(primero ? [primero.nombre] : []);
  });

  function alternar(nombre: string) {
    setAbiertos((prev) => {
      const nuevos = new Set(prev);
      if (!nuevos.delete(nombre)) nuevos.add(nombre);
      return nuevos;
    });
  }

  /** Pliega los demás al escribir en uno, compensando el scroll para que la casilla no salte. */
  function dejarSolo(nombre: string, casilla: HTMLElement) {
    if ([...abiertos].every((n) => n === nombre)) return;
    const zona = casilla.closest<HTMLElement>('.app-content-scroll');
    const antes = casilla.getBoundingClientRect().top;
    flushSync(() => setAbiertos(new Set([nombre])));
    if (zona) zona.scrollTop += casilla.getBoundingClientRect().top - antes;
  }

  function cambiar(nombre: string, estado: EjercicioBorrador) {
    const base = borradorRef.current ?? { id: String(dia), fecha, ejercicios: {} };
    const nuevo = { ...base, ejercicios: { ...base.ejercicios, [nombre]: estado } };
    fijarBorrador(nuevo);
    setRecienGuardado(false);
    saveBorrador(nuevo);
  }

  function descartar() {
    fijarBorrador(null);
    deleteBorrador(dia);
  }

  const aGuardar = construirEjercicios(sesion.ejercicios, estadoDe, guardado, 0);

  // Ejercicios a los que aún les falta el ✓ verde (todas las series que marca la rutina).
  const sinTerminar = sesion.ejercicios.filter((ej) => ej.series !== null && !completo(ej, estadoDe(ej))).length;
  // Ya guardado y sin cambios desde entonces: no hay nada nuevo que guardar.
  const sinCambios = !!guardado && !borrador;

  function pedirGuardar() {
    if (sinTerminar > 0) setAvisarFaltan(true);
    else guardar();
  }

  async function guardar() {
    setAvisarFaltan(false);
    const entreno: Entreno = {
      id: `${fecha}__${dia}`,
      fecha,
      dia,
      titulo,
      ejercicios: construirEjercicios(sesion.ejercicios, estadoDe, guardado, Date.now()),
      guardadoEn: new Date().toISOString(),
    };
    await saveEntreno(entreno);
    await deleteBorrador(dia);
    onGuardado(entreno);
    fijarBorrador(null);
    setRecienGuardado(true);
  }

  const registrable = sesion.ejercicios.some((e) => e.series !== null);

  return (
    <div {...camposCentrados}>
      {borrador && borrador.fecha !== hoy && (
        <div className={styles.aviso}>
          <span>Borrador sin guardar del {fechaCorta(borrador.fecha)}</span>
          <button type="button" onClick={descartar}>
            Descartar
          </button>
        </div>
      )}

      {sesion.intro && <MarkdownView source={sesion.intro} />}

      {sesion.ejercicios.map((ej) => {
        const anterior = ultimaVez(entrenos, ej.nombre, dia, fecha);
        return (
          <TarjetaEjercicio
            // La fecha en la clave pliega los apartados al pasar a otro entreno.
            key={`${ej.nombre}__${fecha}`}
            ejercicio={ej}
            estado={estadoDe(ej)}
            ultima={anterior && `Última (${fechaCorta(anterior.fecha)}): ${resumenSeries(anterior.ejercicio)}`}
            onCambio={(estado) => cambiar(ej.nombre, estado)}
            abierto={abiertos.has(ej.nombre)}
            onAlternar={() => alternar(ej.nombre)}
            onTocarCasilla={(casilla) => dejarSolo(ej.nombre, casilla)}
          />
        );
      })}

      {registrable && (
        <>
          <button type="button" className={`${comunes.botonGrande} ${styles.guardar}`} disabled={!aGuardar.length || sinCambios}
            onClick={pedirGuardar}
          >
            Guardar entreno
          </button>
          <p className={styles.estado} role="status">
            {recienGuardado ? (
              <>
                Entreno guardado <IconCheck /> {fechaCorta(fecha)}
              </>
            ) : guardado && !borrador ? (
              `Guardado el ${fechaCorta(fecha)}`
            ) : (
              ''
            )}
          </p>
        </>
      )}

      {avisarFaltan && (
        <ConfirmDialog
          title="Faltan ejercicios por terminar"
          message={
            sinTerminar === 1
              ? 'Hay 1 ejercicio sin el ✓ verde. ¿Guardar el entreno así?'
              : `Hay ${sinTerminar} ejercicios sin el ✓ verde. ¿Guardar el entreno así?`
          }
          confirmLabel="Guardar así"
          cancelLabel="Seguir"
          onConfirm={guardar}
          onCancel={() => setAvisarFaltan(false)}
        />
      )}
    </div>
  );
}
