import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styles from './MenuGym.module.css';

export interface OpcionMenu {
  etiqueta: string;
  icono: ReactNode;
  onClick: () => void;
  peligro?: boolean;
  desactivada?: boolean;
}

interface MenuGymProps {
  /** Rectángulo del botón que lo abre: el menú se despliega desde ahí. */
  ancla: DOMRect;
  opciones: OpcionMenu[];
  onCerrar: () => void;
}

/**
 * Menú contextual con el aspecto del de iOS (una web no puede abrir el nativo). Va en un portal a
 * `body`: dentro de la cabecera, su `backdrop-filter` recortaría el fondo `position: fixed`.
 */
export function MenuGym({ ancla, opciones, onCerrar }: MenuGymProps) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onCerrar();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCerrar]);

  return createPortal(
    <div className={styles.fondo} onClick={onCerrar}>
      <div
        className={styles.menu}
        style={{ top: ancla.bottom + 6, left: ancla.left }}
        role="menu"
        onClick={(e) => e.stopPropagation()}
      >
        {opciones.map((o) => (
          <button
            key={o.etiqueta}
            type="button"
            role="menuitem"
            className={o.peligro ? `${styles.opcion} ${styles.peligro}` : styles.opcion}
            disabled={o.desactivada}
            onClick={() => {
              onCerrar();
              // Síncrono a propósito: el selector de archivos y "compartir" exigen el gesto del usuario.
              o.onClick();
            }}
          >
            <span>{o.etiqueta}</span>
            <span className={styles.icono}>{o.icono}</span>
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
}
