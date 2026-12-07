import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { darPorHechasSinRestar, sincronizarConsumoPendiente } from '../lib/consumo';
import { getPreferencias, setPreferencias } from '../lib/db';
import { ModoContext } from '../lib/modo';

export function ModoProvider({ children }: { children: ReactNode }) {
  const [modoCompleto, setModoCompleto] = useState<boolean | null>(null);

  const recargarModo = useCallback(async () => {
    setModoCompleto((await getPreferencias()).modoCompleto);
  }, []);

  useEffect(() => {
    recargarModo();
  }, [recargarModo]);

  const cambiarModo = useCallback(async (completo: boolean) => {
    setModoCompleto(completo);
    const hoy = new Date();
    if (completo) await darPorHechasSinRestar(hoy);
    await setPreferencias({ ...(await getPreferencias()), modoCompleto: completo });
    if (completo) await sincronizarConsumoPendiente(hoy);
  }, []);

  const valor = useMemo(
    () => ({ modoCompleto: modoCompleto === true, cambiarModo, recargarModo }),
    [modoCompleto, cambiarModo, recargarModo],
  );

  // No se pinta nada hasta saber el modo, para que la barra de abajo no cambie a la vista.
  if (modoCompleto === null) return null;
  return <ModoContext.Provider value={valor}>{children}</ModoContext.Provider>;
}
