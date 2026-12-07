import { useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import sharedStyles from './AsignarComidaPanel.module.css';
import styles from './PropuestaGeneradorPanel.module.css';
import { formatFullDayLabel, parseISODate } from '../../lib/week';
import type { LayoutContext } from '../../lib/layoutContext';
import type { ResultadoGeneracion } from '../../lib/generador';
import { IconXmark } from '../../components/icons';

interface PropuestaGeneradorPanelProps {
  propuesta: ResultadoGeneracion;
  getPlatoNombre: (platoId: string) => string;
  onReroll: () => void;
  onRerollSlot: (index: number) => void;
  onQuitarSlot: (index: number) => void;
  onAccept: () => void;
  onCancel: () => void;
}

export function PropuestaGeneradorPanel({
  propuesta,
  getPlatoNombre,
  onReroll,
  onRerollSlot,
  onQuitarSlot,
  onAccept,
  onCancel,
}: PropuestaGeneradorPanelProps) {
  const { setTopLeftBack, setTitle } = useOutletContext<LayoutContext>();

  useEffect(() => {
    setTitle('Propuesta del generador');
    setTopLeftBack({ label: 'Comidas', onClick: onCancel });
    return () => {
      setTitle(null);
      setTopLeftBack(null);
    };
  }, [onCancel, setTitle, setTopLeftBack]);

  return (
    <div>
      <p className={sharedStyles.dateLabel}>
        Huecos rellenados al azar. Revisa la propuesta, vuelve a tirar si no convence, o acéptala
        para guardarla.
      </p>

      <div className={sharedStyles.group}>
        {propuesta.propuestas.map((p, index) => {
          const etiquetaSlot = `${formatFullDayLabel(parseISODate(p.fecha))} · ${p.tipo === 'comida' ? 'Comida' : 'Cena'}`;
          return (
            <div key={`${p.fecha}__${p.tipo}`} className={sharedStyles.row}>
              <span className={styles.slotInfo}>
                <span className={styles.slotEtiqueta}>{etiquetaSlot}</span>
                <span className={p.platoId ? undefined : styles.sinPlato}>
                  {p.platoId ? getPlatoNombre(p.platoId) : p.quitado ? 'Vacío' : 'Sin plato'}
                </span>
                {p.perecederoUrgente && (
                  <span className={styles.motivoCaducidad}>Usa algo que caduca pronto</span>
                )}
              </span>
              <button
                type="button"
                className={styles.rerollButton}
                onClick={() => onRerollSlot(index)}
                aria-label={`Volver a tirar: ${etiquetaSlot}`}
              >
                ↻
              </button>
              <button
                type="button"
                className={`${styles.quitarButton} ${p.platoId ? '' : styles.oculto}`}
                onClick={() => onQuitarSlot(index)}
                aria-label={`Quitar: ${etiquetaSlot}`}
              >
                <IconXmark />
              </button>
            </div>
          );
        })}
      </div>

      {propuesta.sinCandidato > 0 && (
        <p className={sharedStyles.emptyHint}>
          {propuesta.sinCandidato} hueco(s) sin plato: no hay platos de ese tipo o todos se
          repetían. Añade platos o baja las semanas sin repetir en Ajustes.
        </p>
      )}

      <button type="button" className={sharedStyles.saveButton} onClick={onAccept}>
        Aceptar
      </button>
      <div className={styles.secondaryRow}>
        <button type="button" className={styles.secondaryButton} onClick={onReroll}>
          Volver a tirar
        </button>
        <button type="button" className={styles.secondaryButton} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
