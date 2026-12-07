import { createContext, useContext } from 'react';

export interface Modo {
  /** `false` = solo comidas: sin Compra, Finanzas, Gym ni despensa (se ocultan, no se borran). */
  modoCompleto: boolean;
  cambiarModo: (completo: boolean) => Promise<void>;
  /** Relee el valor guardado, tras importar o borrar datos. */
  recargarModo: () => Promise<void>;
}

export const ModoContext = createContext<Modo | null>(null);

export function useModo(): Modo {
  const modo = useContext(ModoContext);
  if (!modo) throw new Error('useModo fuera de ModoProvider');
  return modo;
}
