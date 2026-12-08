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

  // Con el teclado abierto se quita el menú de abajo. Se pide además una casilla enfocada: así no
  // desaparece solo porque la pantalla se haga más pequeña.
  useEffect(() => {
    const vista = window.visualViewport;
    if (!vista) return;
    const mirar = () =>
      setEscribiendo(tecladoAbierto() && !!document.activeElement?.matches('input, textarea'));
    vista.addEventListener('resize', mirar);
    return () => vista.removeEventListener('resize', mirar);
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
