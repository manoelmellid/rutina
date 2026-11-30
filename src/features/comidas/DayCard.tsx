import styles from './DayCard.module.css';
import { formatDayLabel, isSameDate } from '../../lib/week';
import { IconCambiar } from '../../components/icons';
import type { Comida, TipoComida } from '../../lib/db';

const TIPOS: { tipo: TipoComida; label: string }[] = [
  { tipo: 'comida', label: 'Comida' },
  { tipo: 'cena', label: 'Cena' },
];

interface DayCardProps {
  date: Date;
  getComida: (tipo: TipoComida) => Comida | undefined;
  getPlatoNombre: (platoId: string) => string;
  onTapSlot: (tipo: TipoComida) => void;
  onOpenPlato: (platoId: string) => void;
}

export function DayCard({ date, getComida, getPlatoNombre, onTapSlot, onOpenPlato }: DayCardProps) {
  const today = isSameDate(date, new Date());

  return (
    <div className={styles.card}>
      <p className={`${styles.dayLabel} ${today ? styles.dayLabelToday : ''}`}>
        {formatDayLabel(date)}
      </p>
      {TIPOS.map(({ tipo, label }) => {
        const comida = getComida(tipo);
        let valor: string;
        let valorClass = styles.valorVacio;

        if (!comida) {
          valor = 'Añadir';
        } else if (comida.especial) {
          const nombreEspecial = comida.especial === 'tupper' ? 'Tupper' : 'Fuera';
          valor = comida.tags.length ? `${nombreEspecial} · ${comida.tags.join(', ')}` : nombreEspecial;
          valorClass = styles.valorEspecial;
        } else if (comida.platoId) {
          valor = getPlatoNombre(comida.platoId);
          valorClass = valor === '(eliminado)' ? styles.valorEliminado : '';
        } else {
          valor = 'Añadir';
        }

        const platoId =
          comida && !comida.especial && comida.platoId && valor !== '(eliminado)'
            ? comida.platoId
            : null;

        return (
          <div key={tipo} className={styles.row}>
            {/* Con plato: tocar la fila abre su receta. Sin plato (vacío, Tupper/Fuera o plato
                eliminado) no hay receta que abrir, así que la fila abre el selector. */}
            <button
              type="button"
              className={styles.rowMain}
              onClick={() => (platoId ? onOpenPlato(platoId) : onTapSlot(tipo))}
            >
              <span className={styles.tipo}>{label}</span>
              <span className={`${styles.valor} ${valorClass}`}>{valor}</span>
            </button>
            <button
              type="button"
              className={styles.cambiar}
              onClick={() => onTapSlot(tipo)}
              aria-label={platoId ? `Cambiar ${label.toLowerCase()}` : `Asignar ${label.toLowerCase()}`}
            >
              <IconCambiar />
            </button>
          </div>
        );
      })}
    </div>
  );
}
