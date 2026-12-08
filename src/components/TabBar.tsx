import { NavLink, useLocation } from 'react-router-dom';
import styles from './TabBar.module.css';
import { IconCarta, IconComidas, IconCompra, IconGym, IconHoy, IconMes } from './icons';
import { useModo } from '../lib/modo';

interface Tab {
  to: string;
  label: string;
  Icon: typeof IconHoy;
  end?: boolean;
  /** Otras rutas en las que la pestaña sigue marcada. */
  tambien?: string[];
}

// Finanzas está oculta hasta decidir qué va a ser (la ruta y la pantalla siguen).
const TABS_COMPLETO: Tab[] = [
  { to: '/', label: 'Hoy', Icon: IconHoy, end: true },
  { to: '/comidas', label: 'Comidas', Icon: IconComidas },
  { to: '/compra', label: 'Compra', Icon: IconCompra },
  { to: '/gym', label: 'Gym', Icon: IconGym },
];

const TABS_SENCILLO: Tab[] = [
  { to: '/', label: 'Hoy', Icon: IconHoy, end: true },
  { to: '/comidas', label: 'Comidas', Icon: IconComidas, end: true, tambien: ['/comidas/restricciones'] },
  { to: '/comidas/mes', label: 'Calendario', Icon: IconMes },
  { to: '/comidas/platos', label: 'Platos', Icon: IconCarta },
];

export function TabBar() {
  const { modoCompleto } = useModo();
  const { pathname } = useLocation();
  return (
    <nav className={styles.tabBar}>
      {(modoCompleto ? TABS_COMPLETO : TABS_SENCILLO).map(({ to, label, Icon, end, tambien }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `${styles.tab} ${isActive || tambien?.includes(pathname) ? styles.tabActive : ''}`
          }
        >
          <Icon />
          <span className={styles.label}>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
