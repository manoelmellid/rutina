import type { ReactNode } from 'react';
import { IconVolver } from './icons';
import styles from './TopBar.module.css';

export interface TopBarAction {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  variant?: 'accent' | 'danger';
  showLabel?: boolean;
}

export interface TopBarBack {
  label: string;
  onClick: () => void;
}

interface TopBarProps {
  title: string;
  subtitle?: string | null;
  action: TopBarAction | TopBarAction[] | null;
  back?: TopBarBack | null;
  /** Si llega, la cabecera es de la pantalla: solo se pinta el contenedor donde ella la monta. */
  slotRef?: (el: HTMLElement | null) => void;
}

export function TopBar({ title, subtitle, action, back, slotRef }: TopBarProps) {
  if (slotRef) return <header className={styles.topBar} ref={slotRef} />;
  const actions = action ? (Array.isArray(action) ? action : [action]) : [];
  // Solo se reserva el hueco de la etiqueta si algún botón la enseña; si no, el icono queda
  // centrado con el título.
  const conEtiquetas = actions.some((a) => a.showLabel);
  return (
    <header className={styles.topBar}>
      {/* El volver va en la misma fila que el título: más arriba, iOS 27 lo difumina. */}
      <div className={styles.titleRow}>
        {back && (
          <button type="button" className={styles.back} onClick={back.onClick} aria-label={`Volver a ${back.label}`}>
            <IconVolver />
          </button>
        )}
        <div className={styles.titulos}>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          <h1 className={back ? `${styles.title} ${styles.compacto}` : styles.title}>{title}</h1>
        </div>
        {actions.length > 0 && (
          <div className={styles.actions}>
            {actions.map((a) => (
              <button
                key={a.label}
                type="button"
                className={[styles.gearButton, a.variant && styles[a.variant]].filter(Boolean).join(' ')}
                onClick={a.onClick}
                aria-label={a.label}
              >
                {a.icon}
                {/* Con etiquetas, todos la llevan (oculta con visibility si no toca) para que
                    los iconos queden a la misma altura. */}
                {conEtiquetas && (
                  <span className={`${styles.gearLabel} ${a.showLabel ? '' : styles.gearLabelHidden}`}>
                    {a.label}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
