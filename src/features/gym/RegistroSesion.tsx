import { useEffect, useMemo, useRef, useState } from 'react';
import { MarkdownView } from '../../components/MarkdownView';
import {
  deleteBorrador,
  getBorrador,
  saveBorrador,
  saveEntreno,
  type BorradorEntreno,
  type EjercicioBorrador,
  type Entreno,
} from '../../lib/db';
import { dividirEjercicios, type EjercicioSesion } from '../../lib/gymEjercicios';
import {
  construirEjercicios,
  estadoInicial,
  fechaCorta,
  resumenSeries,
  tieneContenido,
  ultimaVez,
} from '../../lib/gymRegistro';
import { TarjetaEjercicio } from './TarjetaEjercicio';
import styles from './RegistroSesion.module.css';

interface RegistroSesionProps {
  /** Día de la semana de la sesión que se ve. */
  dia: number;
  titulo: string;
  contenido: string;
  /** Fecha real de hoy (YYYY-MM-DD). */
  hoy: string;
  entrenos: Entreno[];
  onGuardado: (entreno: Entreno) => void;
}

/** Ejercicios de una sesión con su registro: borrador automático y "Guardar entreno". */
export function RegistroSesion({ dia, titulo, contenido, hoy, entrenos, onGuardado }: RegistroSesionProps) {
  const sesion = useMemo(() => dividirEjercicios(contenido), [contenido]);
  // `undefined` = aún cargando.
  const [borrador, setBorrador] = useState<BorradorEntreno | null | undefined>(undefined);
  // Copia síncrona del borrador: dos cambios seguidos no pueden partir de un estado atrasado.
  const borradorRef = useRef<BorradorEntreno | null>(null);
  const [recienGuardado, setRecienGuardado] = useState(false);

  function fijarBorrador(b: BorradorEntreno | null) {
    borradorRef.current = b;
    setBorrador(b);
  }

  useEffect(() => {
    let vigente = true;
    getBorrador(dia).then((b) => {
      if (!vigente) return;
      // Un borrador de otro día sin nada apuntado no merece conservarse.
      if (b && b.fecha !== hoy && !Object.values(b.ejercicios).some(tieneContenido)) {
        deleteBorrador(dia);
        b = null;
      }
      fijarBorrador(b);
    });
    return () => {
      vigente = false;
    };
  }, [dia, hoy]);

  if (borrador === undefined) return null;

  const fecha = borrador?.fecha ?? hoy;
  const guardado = entrenos.find((e) => e.id === `${fecha}__${dia}`);

  function estadoDe(ej: EjercicioSesion): EjercicioBorrador {
    return (
      borradorRef.current?.ejercicios[ej.nombre] ??
      estadoInicial(ej, guardado?.ejercicios.find((g) => g.nombre === ej.nombre))
    );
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

  async function guardar() {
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
    <div>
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
          />
        );
      })}

      {registrable && (
        <>
          <button type="button" className={styles.guardar} disabled={!aGuardar.length} onClick={guardar}>
            Guardar entreno
          </button>
          <p className={styles.estado} role="status">
            {recienGuardado
              ? `Entreno guardado ✓ ${fechaCorta(fecha)}`
              : guardado && !borrador
                ? `Guardado el ${fechaCorta(fecha)}`
                : ''}
          </p>
        </>
      )}
    </div>
  );
}
