import { useState } from 'react';
import { MarkdownView } from '../../components/MarkdownView';
import { IconAvanzar, IconIgual, IconXmark } from '../../components/icons';
import type { EjercicioBorrador } from '../../lib/db';
import type { EjercicioSesion } from '../../lib/gymEjercicios';
import { FichaEjercicio } from './FichaEjercicio';
import comunes from '../../styles/comunes.module.css';
import styles from './TarjetaEjercicio.module.css';

interface TarjetaEjercicioProps {
  ejercicio: EjercicioSesion;
  estado: EjercicioBorrador;
  /** Texto de la línea "Última …", o null si no hay vez anterior. */
  ultima: string | null;
  onCambio: (estado: EjercicioBorrador) => void;
}

const soloPeso = (v: string) => v.replace(/[^\d.,]/g, '');
const soloEntero = (v: string) => v.replace(/\D/g, '');

export function TarjetaEjercicio({ ejercicio, estado, ultima, onCambio }: TarjetaEjercicioProps) {
  const [verEjecucion, setVerEjecucion] = useState(false);
  const [verNotas, setVerNotas] = useState(false);
  const [notaAbierta, setNotaAbierta] = useState(false);
  const registrable = ejercicio.series !== null;
  const unidad = ejercicio.unidad === 's' ? 'seg' : 'reps';
  // Solo las series añadidas por encima de las que marca la rutina se pueden quitar.
  const planeadas = ejercicio.series ?? 0;
  const hayExtras = estado.filas.length > planeadas;
  const claseFila = hayExtras ? `${styles.fila} ${styles.conExtra}` : styles.fila;

  function cambiarFila(i: number, cambio: Partial<EjercicioBorrador['filas'][number]>) {
    const filas = estado.filas.map((f, j) => (j === i ? { ...f, ...cambio } : f));
    const inicio = estado.inicio ?? (filas.some((f) => f.reps) ? Date.now() : null);
    onCambio({ ...estado, filas, inicio });
  }

  return (
    <section className={styles.tarjeta}>
      <MarkdownView source={ejercicio.cabecera} plano />
      {ejercicio.ficha.length > 0 && <FichaEjercicio partes={ejercicio.ficha} />}
      {ejercicio.pie && <MarkdownView source={ejercicio.pie} plano />}

      {(ejercicio.ejecucion || ejercicio.notas) && (
        <div className={styles.plegables}>
          {ejercicio.ejecucion && (
            <button type="button" aria-expanded={verEjecucion} onClick={() => setVerEjecucion((v) => !v)}>
              <IconAvanzar className={styles.flecha} /> Ejecución
            </button>
          )}
          {ejercicio.notas && (
            <button type="button" aria-expanded={verNotas} onClick={() => setVerNotas((v) => !v)}>
              <IconAvanzar className={styles.flecha} /> Notas
            </button>
          )}
        </div>
      )}
      {verEjecucion && (
        <div className={styles.apartado}>
          <MarkdownView source={ejercicio.ejecucion} plano />
        </div>
      )}
      {verNotas && (
        <div className={styles.apartado}>
          <MarkdownView source={ejercicio.notas} plano />
        </div>
      )}

      {registrable && (
        <div className={styles.registro}>
          {ultima && <p className={styles.ultima}>{ultima}</p>}
          <div className={claseFila} aria-hidden="true">
            <span />
            <span className={styles.columna}>kg</span>
            <span className={styles.columna}>{unidad}</span>
            <span />
            {hayExtras && <span />}
          </div>
          {estado.filas.map((fila, i) => {
            const arriba = estado.filas[i - 1];
            return (
              <div key={i} className={claseFila}>
                <span className={styles.numero}>{i + 1}</span>
                <input
                  className={styles.campo}
                  inputMode="decimal"
                  aria-label={`${ejercicio.nombre}, serie ${i + 1}, peso en kg`}
                  placeholder={ejercicio.peso === '' && i === 0 ? 'corporal' : ''}
                  value={fila.peso}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => cambiarFila(i, { peso: soloPeso(e.target.value) })}
                />
                <input
                  className={styles.campo}
                  inputMode="numeric"
                  aria-label={`${ejercicio.nombre}, serie ${i + 1}, ${unidad}`}
                  value={fila.reps}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => cambiarFila(i, { reps: soloEntero(e.target.value) })}
                />
                {arriba ? (
                  <button
                    type="button"
                    className={styles.igual}
                    aria-label={`Serie ${i + 1}: igual que la anterior`}
                    disabled={!arriba.peso && !arriba.reps}
                    onClick={() => cambiarFila(i, { ...arriba })}
                  >
                    <IconIgual />
                  </button>
                ) : (
                  <span />
                )}
                {hayExtras &&
                  (i >= planeadas ? (
                    <button
                      type="button"
                      className={`${comunes.botonQuitar} ${styles.quitar}`}
                      aria-label={`Quitar serie ${i + 1}`}
                      onClick={() => onCambio({ ...estado, filas: estado.filas.filter((_, j) => j !== i) })}
                    >
                      <IconXmark />
                    </button>
                  ) : (
                    <span />
                  ))}
              </div>
            );
          })}
          {(notaAbierta || estado.nota) && (
            <input
              className={styles.nota}
              placeholder="Nota del ejercicio"
              aria-label={`${ejercicio.nombre}, nota`}
              autoFocus={notaAbierta && !estado.nota}
              value={estado.nota}
              onChange={(e) => onCambio({ ...estado, nota: e.target.value })}
            />
          )}
          <div className={styles.extras}>
            <button
              type="button"
              onClick={() => onCambio({ ...estado, filas: [...estado.filas, { peso: '', reps: '' }] })}
            >
              + serie
            </button>
            {!notaAbierta && !estado.nota && (
              <button type="button" onClick={() => setNotaAbierta(true)}>
                + nota
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
