import { IconBalanza, IconHoja } from '../../components/icons';
import type { TipoIngrediente } from '../../lib/tipos';
import styles from './TipoIcono.module.css';

const ICONO: Record<TipoIngrediente, typeof IconHoja> = {
  fruteria: IconHoja,
  carniceria: IconBalanza,
  charcuteria: IconBalanza,
};

const COLOR: Record<TipoIngrediente, string> = {
  fruteria: styles.fruteria,
  carniceria: styles.carniceria,
  charcuteria: styles.charcuteria,
};

/** Icono de color de un tipo de ingrediente. Decorativo: el nombre del tipo va aparte o en `titulo`. */
export function TipoIcono({ tipo, className }: { tipo: TipoIngrediente; className?: string }) {
  const Icono = ICONO[tipo];
  return <Icono className={`${styles.icono} ${COLOR[tipo]} ${className ?? ''}`} />;
}
