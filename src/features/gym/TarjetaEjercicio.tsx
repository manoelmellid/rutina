import { useState } from 'react';
import { MarkdownView } from '../../components/MarkdownView';
import type { EjercicioBorrador } from '../../lib/db';
import type { EjercicioSesion } from '../../lib/gymEjercicios';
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

  function cambiarFila(i: number, cambio: Partial<EjercicioBorrador['filas'][number]>) {
    const filas = estado.filas.map((f, j) => (j === i ? { ...f, ...cambio } : f));
    const inicio = estado.inicio ?? (filas.some((f) => f.reps) ? Date.now() : null);
    onCambio({ ...estado, filas, inicio });
  }

  return (
    <section className={styles.tarjeta}>
      <MarkdownView source={ejercicio.cabecera} plano />

      {(ejercicio.ejecucion || ejercicio.notas) && (
        <div className={styles.plegables}>
          {ejercicio.ejecucion && (
            <button type="button" aria-expanded={verEjecucion} onClick={() => setVerEjecucion((v) => !v)}>
              <span className={styles.flecha}>▸</span> Ejecución
            </button>
          )}
          {ejercicio.notas && (
            <button type="button" aria-expanded={verNotas} onClick={() => setVerNotas((v) => !v)}>
              <span className={styles.flecha}>▸</span> Notas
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
          <div className={styles.fila} aria-hidden="true">
            <span />
            <span className={styles.columna}>kg</span>
            <span className={styles.columna}>{unidad}</span>
            <span />
          </div>
          {estado.filas.map((fila, i) => {
            const arriba = estado.filas[i - 1];
            return (
              <div key={i} className={styles.fila}>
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
                    =
                  </button>
                ) : (
                  <span />
                )}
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
