import type { ReactNode } from 'react';
import styles from './Placeholder.module.css';

interface PlaceholderProps {
  title: string;
  subtitle?: string;
  /** Lo que va debajo del texto, por ejemplo un botón. */
  children?: ReactNode;
}

export function Placeholder({ title, subtitle, children }: PlaceholderProps) {
  return (
    <div className={styles.card}>
      <p className={styles.title}>{title}</p>
      {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      {children}
    </div>
  );
}
