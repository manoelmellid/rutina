import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import styles from './Layout.module.css';
import { TopBar, type TopBarAction, type TopBarBack } from './TopBar';
import { TabBar } from './TabBar';
import type { LayoutContext } from '../lib/layoutContext';
import { sincronizarConsumoPendiente } from '../lib/consumo';
import { useModo } from '../lib/modo';
import { tecladoAbierto } from '../lib/centrarCampo';

const TITLES: Record<string, string> = {
  '/': 'Hoy',
  '/comidas': 'Comidas',
  '/comidas/platos': 'Platos',
  '/ajustes': 'Ajustes',
  '/compra': 'Compra',
  '/compra/ingredientes': 'Ingredientes',
  '/compra/despensa': 'Despensa',
  '/finanzas': 'Finanzas',
  '/gym': 'Gym',
};

const SOLO_MODO_COMPLETO = ['/compra', '/finanzas', '/gym'];

/** Casillas que sacan el teclado. */
const CON_TECLADO = 'textarea, input:not([type]), input[type="number"]';
// Margen al salir de una casilla, por si se pasa a otra o el teclado aún se está cerrando.
const ESPERA_AL_SALIR = 300;

export function Layout() {
  const location = useLocation();
  const { modoCompleto } = useModo();
  const [topRightAction, setTopRightAction] = useState<TopBarAction | TopBarAction[] | null>(null);
  const [topLeftBack, setTopLeftBack] = useState<TopBarBack | null>(null);
  const [customTitle, setCustomTitle] = useState<string | null>(null);
  const [subtitle, setSubtitle] = useState<string | null>(null);
  const [cabeceraPropia, setCabeceraPropia] = useState(false);
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
  const [escribiendo, setEscribiendo] = useState(false);
  const title = customTitle ?? TITLES[location.pathname] ?? 'Rutina';

  const setTitle = useCallback((t: string | null) => setCustomTitle(t), []);
  const context = useMemo<LayoutContext>(
    () => ({ setTopRightAction, setTopLeftBack, setTitle, setSubtitle, setCabeceraPropia, headerSlot }),
    [setTopRightAction, setTopLeftBack, setTitle, headerSlot],
  );

  // Descuento silencioso de la despensa al llegar el día de un plato planificado (Fase 5).
  // Fire-and-forget: sin loading state ni error visible — si falla, la próxima apertura de la
  // app lo reintenta (es idempotente).
  useEffect(() => {
    sincronizarConsumoPendiente(new Date());
  }, []);

  // Con el teclado abierto no hay menú de abajo. Se quita en el mismo toque, antes de que el teclado
  // se mueva (si no, se ve subir con él), y vuelve cuando el teclado ya se ha cerrado.
  useEffect(() => {
    const vista = window.visualViewport;
    if (!vista || !window.matchMedia('(pointer: coarse)').matches) return;
    const escribiendoEn = (el: EventTarget | null) => el instanceof Element && el.matches(CON_TECLADO);
    let abierto = false;
    let espera = 0;

    const alEntrar = (e: FocusEvent) => {
      if (escribiendoEn(e.target)) setEscribiendo(true);
    };
    const alSalir = () => {
      window.clearTimeout(espera);
      espera = window.setTimeout(() => {
        if (!escribiendoEn(document.activeElement) && !tecladoAbierto()) setEscribiendo(false);
      }, ESPERA_AL_SALIR);
    };
    const alCambiarAlto = () => {
      const ahora = tecladoAbierto();
      if (ahora !== abierto) setEscribiendo(ahora && escribiendoEn(document.activeElement));
      abierto = ahora;
    };

    document.addEventListener('focusin', alEntrar);
    document.addEventListener('focusout', alSalir);
    vista.addEventListener('resize', alCambiarAlto);
    return () => {
      window.clearTimeout(espera);
      document.removeEventListener('focusin', alEntrar);
      document.removeEventListener('focusout', alSalir);
      vista.removeEventListener('resize', alCambiarAlto);
    };
  }, []);

  const oculta = SOLO_MODO_COMPLETO.some(
    (ruta) => location.pathname === ruta || location.pathname.startsWith(`${ruta}/`),
  );
  if (!modoCompleto && oculta) return <Navigate to="/" replace />;

  return (
    <div className={styles.page}>
      <TopBar
        title={title}
        subtitle={subtitle}
        action={topRightAction}
        back={topLeftBack}
        slotRef={cabeceraPropia ? setHeaderSlot : undefined}
      />
      <main className={`${styles.content} app-content-scroll`}>
        <Outlet context={context} />
      </main>
      {!escribiendo && <TabBar />}
    </div>
  );
}
