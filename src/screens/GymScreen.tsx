import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { MarkdownView } from '../components/MarkdownView';
import { IconXmark } from '../components/icons';
import type { LayoutContext } from '../lib/layoutContext';
import { clearGymDoc, getGymDoc, setGymDoc, type GymDoc } from '../lib/db';
import { NOMBRES_DIA, dividirSesiones } from '../lib/gymSesiones';
import styles from './GymScreen.module.css';

const MAX_BYTES = 2 * 1024 * 1024;
const EXT_MD = /\.(md|markdown)$/i;

export function GymScreen() {
  const { setTopRightAction, setTitle } = useOutletContext<LayoutContext>();
  const [doc, setDoc] = useState<GymDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [hoy, setHoy] = useState(() => new Date().getDay());
  // Día que se está viendo en lugar de hoy (null = hoy) y si el selector de día está abierto.
  const [diaElegido, setDiaElegido] = useState<number | null>(null);
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const sesiones = useMemo(() => (doc ? dividirSesiones(doc.contenido) : null), [doc]);

  // Si la app se queda abierta de un día para otro, "hoy" se actualiza al volver a primer plano.
  useEffect(() => {
    const actualizar = () => setHoy(new Date().getDay());
    document.addEventListener('visibilitychange', actualizar);
    return () => document.removeEventListener('visibilitychange', actualizar);
  }, []);

  useEffect(() => {
    getGymDoc().then((d) => {
      setDoc(d);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!doc) return;
    setTitle(doc.nombre.replace(EXT_MD, ''));
    setTopRightAction({
      icon: <IconXmark />,
      label: 'Cerrar',
      showLabel: true,
      onClick: () => {
        clearGymDoc().then(() => setDoc(null));
      },
    });
    return () => {
      setTitle(null);
      setTopRightAction(null);
    };
  }, [doc, setTitle, setTopRightAction]);

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!EXT_MD.test(file.name)) {
      setError('Solo se admiten archivos .md');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('El archivo pesa más de 2 MB.');
      return;
    }
    try {
      const contenido = await file.text();
      if (!contenido.trim()) {
        setError('El archivo está vacío.');
        return;
      }
      const nuevo = { nombre: file.name, contenido, subidoEn: new Date().toISOString() };
      await setGymDoc(nuevo);
      setDoc({ ...nuevo, id: 'main' });
      setDiaElegido(null);
      setSelectorAbierto(false);
      setError(null);
    } catch {
      setError('No se pudo leer el archivo.');
    }
  }

  if (loading) return null;

  if (doc && sesiones) {
    // Sin ningún `##` con día de la semana, el archivo se muestra entero (como un .md cualquiera).
    if (sesiones.porDia.size === 0) return <MarkdownView source={doc.contenido} />;

    const dia = diaElegido ?? hoy;
    const sesion = sesiones.porDia.get(dia);
    const diasConSesion = [1, 2, 3, 4, 5, 6, 0].filter((d) => sesiones.porDia.has(d));
    const proxima = [1, 2, 3, 4, 5, 6, 7].map((n) => (hoy + n) % 7).find((d) => sesiones.porDia.has(d));

    function elegirDia(d: number | null) {
      setDiaElegido(d);
      setSelectorAbierto(false);
      document.querySelector<HTMLElement>('.app-content-scroll')?.scrollTo({ top: 0 });
    }

    return (
      <div>
        <div className={styles.barra}>
          <span className={styles.diaActual}>
            {diaElegido === null ? 'Hoy' : 'Viendo'} · {NOMBRES_DIA[dia]}
          </span>
          <button type="button" className={styles.verOtro} onClick={() => setSelectorAbierto((v) => !v)}>
            Ver otro día
          </button>
        </div>
        {selectorAbierto && (
          <div className={styles.chips}>
            {diaElegido !== null && (
              <button type="button" className={styles.chip} onClick={() => elegirDia(null)}>
                Hoy
              </button>
            )}
            {diasConSesion.map((d) => (
              <button
                key={d}
                type="button"
                className={d === dia ? `${styles.chip} ${styles.chipActivo}` : styles.chip}
                onClick={() => elegirDia(d === hoy ? null : d)}
              >
                {NOMBRES_DIA[d]}
              </button>
            ))}
          </div>
        )}

        {sesion ? (
          <MarkdownView source={sesion.contenido} />
        ) : (
          <div className={styles.card}>
            <p className={styles.title}>Hoy toca descanso</p>
            <p className={styles.subtitle}>
              {proxima !== undefined ? `Próxima sesión: ${NOMBRES_DIA[proxima]}` : 'No hay más sesiones en el archivo.'}
            </p>
          </div>
        )}

        {sesiones.generales && (
          <details className={styles.generales}>
            <summary>Información general</summary>
            <MarkdownView source={sesiones.generales} />
          </details>
        )}
        {/\]\([^)]*\.gif/i.test(doc.contenido) && (
          <p className={styles.atribucion}>Ejercicios: © Gym visual — gymvisual.com</p>
        )}
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <p className={styles.title}>Ningún archivo abierto</p>
      <p className={styles.subtitle}>Abre un archivo .md para leerlo aquí.</p>
      <button type="button" className={styles.openButton} onClick={() => fileInputRef.current?.click()}>
        Abrir archivo .md
      </button>
      {error && <p className={styles.error}>{error}</p>}
      <input
        ref={fileInputRef}
        type="file"
        accept=".md,.markdown,text/markdown,text/plain"
        hidden
        onChange={handleFile}
      />
    </div>
  );
}
