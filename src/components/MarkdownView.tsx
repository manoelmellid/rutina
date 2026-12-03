import { useMemo } from 'react';
import { renderMarkdown } from '../lib/markdown';
import styles from './MarkdownView.module.css';

interface MarkdownViewProps {
  source: string;
  /** Sin tarjeta propia: para incrustarlo dentro de otra. */
  plano?: boolean;
}

export function MarkdownView({ source, plano }: MarkdownViewProps) {
  const html = useMemo(() => renderMarkdown(source), [source]);
  // Seguro: `renderMarkdown` pasa siempre por DOMPurify antes de devolver el HTML.
  const clase = plano ? `${styles.markdown} ${styles.plano}` : styles.markdown;
  return <article className={clase} dangerouslySetInnerHTML={{ __html: html }} />;
}
