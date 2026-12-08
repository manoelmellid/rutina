import { useCallback, useEffect, useRef } from 'react';

// Arranca en la hora actual para no repetir números que sigan en el historial tras recargar.
let subViewSeq = Date.now();

/** Sub-vistas abiertas según una entrada del historial, de la de fuera a la de dentro. */
function pilaDe(state: unknown): number[] {
  return (state as { __subViews?: number[] } | null)?.__subViews ?? [];
}

export interface UseSubViewHistoryResult {
  /**
   * Usar como el onClick del botón "‹ Volver" en pantalla (y de cualquier "Cancelar" que cierre
   * la sub-vista) — nunca cerrar una sub-vista llamando a `onClose` directamente desde ahí. Las
   * acciones que COMPLETAN la sub-vista (guardar, aceptar, borrar) siguen llamando a `onClose`
   * directamente, sin pasar por aquí.
   */
  close: () => void;
}

/**
 * Sincroniza una sub-vista "en el sitio" (lista → detalle dentro de la MISMA ruta, vía useState,
 * sin cambiar la URL — el patrón de `selectedId`/`view` usado en Platos, Ingredientes, Comidas y
 * Despensa) con el historial real del navegador, para que el gesto nativo de "volver" de iOS
 * (swipe desde el borde) cierre la sub-vista en vez de saltarse un nivel de navegación entero.
 *
 * Sin esto, entrar a un detalle nunca deja rastro en `history` (todas las transiciones lista→
 * detalle de esta app son solo cambios de estado local) — el gesto de iOS hace `history.back()`
 * sobre el historial real, que salta directo a la última RUTA real anterior.
 *
 * `active`: booleano derivado por cada sitio (`selectedId !== null`, `view.mode !== 'list'`...).
 * `onClose`: vuelve al estado "sin sub-vista" (p. ej. `() => setSelectedId(null)`).
 *
 * Deliberadamente SIN cleanup al desmontar: si el componente se desmonta por una navegación real
 * (p. ej. tocar otra pestaña de la tab bar) con la sub-vista aún abierta, no hay forma segura de
 * "hacer pop" de la entrada sintética sin pelearse con esa navegación — la Web History API solo
 * puede tocar la entrada superior. Coste aceptado: un swipe-atrás extra en ese caso concreto y
 * poco común; nunca navega mal ni pierde datos. Ver CLAUDE.md.
 */
export function useSubViewHistory(active: boolean, onClose: () => void): UseSubViewHistoryResult {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const pushedRef = useRef(false); // ¿tenemos ahora mismo una entrada sintética sin hacer pop?
  const tokenRef = useRef<number | null>(null);
  const prevActiveRef = useRef(false);

  const handlePopState = useCallback((e: PopStateEvent) => {
    if (!pushedRef.current) return; // esta instancia no es la dueña de lo que acaba de pasar
    // Se ha cerrado una sub-vista de dentro: la nuestra sigue abierta.
    if (tokenRef.current !== null && pilaDe(e.state).includes(tokenRef.current)) return;
    pushedRef.current = false;
    onCloseRef.current();
  }, []);

  useEffect(() => {
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [handlePopState]);

  // Bookkeeping de push/pop. Sin cleanup a propósito (ver el comentario del JSDoc).
  useEffect(() => {
    const wasActive = prevActiveRef.current;
    prevActiveRef.current = active;

    if (active && !wasActive) {
      const token = ++subViewSeq;
      tokenRef.current = token;
      window.history.pushState(
        { ...(window.history.state ?? {}), __subViews: [...pilaDe(window.history.state), token] },
        '',
      );
      pushedRef.current = true;
    } else if (!active && wasActive && pushedRef.current) {
      // Se cerró por una vía que NO fue nuestro popstate (guardar/aceptar/borrar) — la entrada
      // sintética queda colgando, la quitamos nosotros (junto con las de dentro, si quedaban).
      pushedRef.current = false;
      const pila = pilaDe(window.history.state);
      const i = tokenRef.current === null ? -1 : pila.indexOf(tokenRef.current);
      window.history.go(i === -1 ? -1 : i - pila.length);
    }
  }, [active]);

  const close = useCallback(() => {
    if (pushedRef.current) window.history.back();
    else onCloseRef.current();
  }, []);

  return { close };
}
