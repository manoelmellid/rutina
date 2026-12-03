import { useMemo } from 'react';
import { renderMarkdown } from '../lib/markdown';
import styles from './MarkdownView.module.css';

interface MarkdownViewProps {
  source: string;
  /** Sin tarjeta propia: para incrustarlo dentro de otra. */
  plano?: boolean;
}

export function MarkdownView({ source, plano }: MarkdownViewProps) {
  // Se memoriza el objeto entero, no solo el texto: React 19 reescribe el innerHTML cada vez que
  // recibe un objeto nuevo, y eso recreaba las fotos en cada toque (lo de debajo daba un salto).
  // Seguro: `renderMarkdown` pasa siempre por DOMPurify antes de devolver el HTML.
  const contenido = useMemo(() => ({ __html: renderMarkdown(source) }), [source]);
  const clase = plano ? `${styles.markdown} ${styles.plano}` : styles.markdown;
  return <article className={clase} dangerouslySetInnerHTML={contenido} />;
}
