import { Fragment, useLayoutEffect, useMemo, useRef } from 'react';
import { IconTemporizador } from '../../components/icons';
import { renderMarkdownEnLinea } from '../../lib/markdown';
import styles from './FichaEjercicio.module.css';

const LETRA_MAXIMA = 15;
const LETRA_MINIMA = 11;
// "**Descanso 90 s**": delante de una cifra, la palabra se cambia por el icono para ahorrar línea.
const DESCANSO_RE = /^((?:\*\*)?)\s*descanso\s*:?\s*(?=\d)/i;

/**
 * Línea de series · peso · descanso en una sola fila: el hueco alrededor de cada "·" se reparte
 * según lo que sobre, y si ni así cabe se reduce la letra.
 */
export function FichaEjercicio({ partes }: { partes: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  // Seguro: `renderMarkdownEnLinea` pasa siempre por DOMPurify.
  const trozos = useMemo(
    () =>
      partes.map((p) => ({
        descanso: DESCANSO_RE.test(p),
        contenido: { __html: renderMarkdownEnLinea(p.replace(DESCANSO_RE, '$1')) },
      })),
    [partes],
  );

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let ancho = -1;
    const ajustar = () => {
      if (el.clientWidth === ancho) return; // cambiar la letra altera el alto: no volver a medir
      ancho = el.clientWidth;
      el.classList.remove(styles.partida);
      let letra = LETRA_MAXIMA;
      el.style.fontSize = `${letra}px`;
      while (el.scrollWidth > el.clientWidth && letra > LETRA_MINIMA) {
        letra -= 0.25;
        el.style.fontSize = `${letra}px`;
      }
      // Último recurso (una línea larguísima): mejor en dos filas que cortada.
      if (el.scrollWidth > el.clientWidth) el.classList.add(styles.partida);
    };
    ajustar();
    const observador = new ResizeObserver(ajustar);
    observador.observe(el);
    return () => observador.disconnect();
  }, [trozos]);

  return (
    <div ref={ref} className={styles.ficha}>
      {trozos.map((t, i) => (
        <Fragment key={i}>
          {i > 0 && <span className={styles.punto}>·</span>}
          <span>
            {t.descanso && (
              <span className={styles.icono} role="img" aria-label="Descanso">
                <IconTemporizador />
              </span>
            )}
            <span dangerouslySetInnerHTML={t.contenido} />
          </span>
        </Fragment>
      ))}
    </div>
  );
}
