import { forwardRef } from 'react';
import { IconXmark, IconCheck } from '../../components/icons';
import type { TipoIngrediente } from '../../lib/tipos';
import { TipoIcono } from './TipoIcono';
import comunes from '../../styles/comunes.module.css';
import styles from './CompraItemRow.module.css';

interface CompraItemRowProps {
  nombre: string;
  comprado: boolean;
  cantidadLabel?: string;
  origenLabel?: string;
  avisoObsoleto?: boolean;
  tipo?: TipoIngrediente;
  onToggle: () => void;
  onDelete: () => void;
}

// forwardRef (en vez de envolver en un <div> extra desde CompraScreen) para que .row siga siendo
// hijo DIRECTO del grupo -- el separador entre filas depende de eso, un wrapper lo rompería.
export const CompraItemRow = forwardRef<HTMLDivElement, CompraItemRowProps>(function CompraItemRow(
  { nombre, comprado, cantidadLabel, origenLabel, avisoObsoleto, tipo, onToggle, onDelete },
  ref,
) {
  return (
    <div className={styles.row} ref={ref}>
      <button
        type="button"
        className={`${styles.checkbox} ${comprado ? styles.checkboxChecked : ''}`}
        onClick={onToggle}
        aria-label={comprado ? 'Marcar como no comprado' : 'Marcar como comprado'}
      >
        {comprado && <IconCheck />}
      </button>
      <button type="button" className={styles.texts} onClick={onToggle}>
        <p className={`${styles.nombre} ${comprado ? styles.nombreComprado : ''}`}>
          {nombre}
          {avisoObsoleto && <span className={comunes.pastillaGris}>ya no hace falta</span>}
        </p>
        {cantidadLabel && <p className={styles.cantidad}>{cantidadLabel}</p>}
        {origenLabel && <p className={styles.origen}>{origenLabel}</p>}
      </button>
      {tipo && <TipoIcono tipo={tipo} className={comprado ? styles.tipoComprado : undefined} />}
      <button type="button" className={`${comunes.botonQuitar} ${styles.deleteButton}`} onClick={onDelete} aria-label="Eliminar">
        <IconXmark />
      </button>
    </div>
  );
});
