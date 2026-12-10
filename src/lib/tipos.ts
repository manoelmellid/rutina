/**
 * Tipo de un ingrediente (opcional, uno solo): sirve para que la lista de la compra ponga juntos
 * los de un mismo mostrador. Un ingrediente sin tipo va al final y sin icono.
 */
export type TipoIngrediente = 'fruteria' | 'carniceria' | 'charcuteria';

/** En el orden en que salen en la lista de la compra. */
export const TIPOS_INGREDIENTE: { value: TipoIngrediente; label: string }[] = [
  { value: 'charcuteria', label: 'Charcutería' },
  { value: 'carniceria', label: 'Carnicería' },
  { value: 'fruteria', label: 'Frutería' },
];

export function esTipoIngrediente(valor: unknown): valor is TipoIngrediente {
  return TIPOS_INGREDIENTE.some((t) => t.value === valor);
}

/** Posición en la lista de la compra; sin tipo, detrás de todos. */
export function ordenTipo(tipo: TipoIngrediente | undefined): number {
  const i = TIPOS_INGREDIENTE.findIndex((t) => t.value === tipo);
  return i === -1 ? TIPOS_INGREDIENTE.length : i;
}
