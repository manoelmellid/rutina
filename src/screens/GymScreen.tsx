import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import { useOutletContext } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MarkdownView } from '../components/MarkdownView';
import { IconCompartir, IconDocumentoNuevo, IconPapelera, IconPuntos, IconXmark, IconAvanzar } from '../components/icons';
import { MenuGym } from '../features/gym/MenuGym';
import { RegistroSesion } from '../features/gym/RegistroSesion';
import type { LayoutContext } from '../lib/layoutContext';
import {
  clearGymDoc,
  deleteEntrenos,
  getAllBorradores,
  getAllEntrenos,
  getGymDoc,
  setGymDoc,
  type BorradorEntreno,
  type Entreno,
  type GymDoc,
} from '../lib/db';
import { entrenosABorrar, exportarMarkdown } from '../lib/gymRegistro';
import { NOMBRES_DIA, dividirSesiones } from '../lib/gymSesiones';
import { compartirTexto } from '../lib/compartir';
import { toISODate } from '../lib/week';
import styles from './GymScreen.module.css';

const MAX_BYTES = 2 * 1024 * 1024;
const EXT_MD = /\.(md|markdown)$/i;

export function GymScreen() {
  const { setCabeceraPropia, headerSlot } = useOutletContext<LayoutContext>();
  const [doc, setDoc] = useState<GymDoc | null>(null);
  const [entrenos, setEntrenos] = useState<Entreno[]>([]);
  // Los borradores se leen de golpe al entrar: al cambiar de día la sesión se pinta ya entera.
  const [borradores, setBorradores] = useState<Record<string, BorradorEntreno | null>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [ahora, setAhora] = useState(() => new Date());
  // Día que se está viendo en lugar de hoy (null = hoy) y si el selector de día está abierto.
  const [diaElegido, setDiaElegido] = useState<number | null>(null);
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  // Posición del botón ⋯ mientras el menú está abierto.
  const [menu, setMenu] = useState<DOMRect | null>(null);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const cerrarMenu = useCallback(() => setMenu(null), []);
  const sesiones = useMemo(() => (doc ? dividirSesiones(doc.contenido) : null), [doc]);

  const hoy = ahora.getDay();
  const fechaHoy = toISODate(ahora);

  // Si la app se queda abierta de un día para otro, "hoy" se actualiza al volver a primer plano.
  useEffect(() => {
    const actualizar = () => setAhora(new Date());
    document.addEventListener('visibilitychange', actualizar);
    return () => document.removeEventListener('visibilitychange', actualizar);
  }, []);

  useEffect(() => {
    Promise.all([getGymDoc(), getAllEntrenos(), getAllBorradores()]).then(([d, e, b]) => {
      setDoc(d);
      setEntrenos(e);
      setBorradores(Object.fromEntries(b.map((x) => [x.id, x])));
      setLoading(false);
    });
  }, []);

  // Con un documento abierto, la fila del título la pinta esta pantalla (⋯ · día · "Ver otro día").
  const hayDoc = doc !== null;
  useEffect(() => {
    if (!hayDoc) return;
    setCabeceraPropia(true);
    return () => setCabeceraPropia(false);
  }, [hayDoc, setCabeceraPropia]);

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

  const elegirArchivo = () => fileInputRef.current?.click();
  // Siempre montado: lo usan tanto la pantalla vacía como "Cargar nuevo" del menú.
  const inputArchivo = (
    <input
      ref={fileInputRef}
      type="file"
      accept=".md,.markdown,text/markdown,text/plain"
      hidden
      onChange={handleFile}
    />
  );

  if (loading) return null;

  if (!doc || !sesiones) {
    return (
      <div className={styles.card}>
        <p className={styles.title}>Ningún archivo abierto</p>
        <p className={styles.subtitle}>Abre un archivo .md para leerlo aquí.</p>
        <button type="button" className={styles.openButton} onClick={elegirArchivo}>
          Abrir archivo .md
        </button>
        {error && <p className={styles.error}>{error}</p>}
        {inputArchivo}
      </div>
    );
  }

  const hayDias = sesiones.porDia.size > 0;
  const dia = diaElegido ?? hoy;
  const sesion = sesiones.porDia.get(dia);
  const diasConSesion = [1, 2, 3, 4, 5, 6, 0].filter((d) => sesiones.porDia.has(d));
  const proxima = [1, 2, 3, 4, 5, 6, 7].map((n) => (hoy + n) % 7).find((d) => sesiones.porDia.has(d));
  const borrables = entrenosABorrar(entrenos);

  function elegirDia(d: number | null) {
    setDiaElegido(d);
    setSelectorAbierto(false);
    document.querySelector<HTMLElement>('.app-content-scroll')?.scrollTo({ top: 0 });
  }

  function borrarHistorial() {
    setConfirmarBorrado(false);
    deleteEntrenos(borrables).then(() => setEntrenos((prev) => prev.filter((e) => !borrables.includes(e.id))));
  }

  const cabecera = (
    <>
      <div className={styles.barra}>
        <button
          type="button"
          className={styles.puntos}
          aria-label="Opciones"
          aria-haspopup="menu"
          onClick={(e) => setMenu(e.currentTarget.getBoundingClientRect())}
        >
          <IconPuntos />
        </button>
        {hayDias && (
          <>
            <span className={styles.diaActual}>
              {diaElegido === null ? 'Hoy' : 'Viendo'} · {NOMBRES_DIA[dia]}
            </span>
            <button type="button" className={styles.verOtro} onClick={() => setSelectorAbierto((v) => !v)}>
              Ver otro día
            </button>
          </>
        )}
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
    </>
  );

  return (
    <div>
      {headerSlot && createPortal(cabecera, headerSlot)}
      {error && <p className={styles.error}>{error}</p>}

      {!hayDias ? (
        // Sin ningún `##` con día de la semana, el archivo se muestra entero (como un .md cualquiera).
        <MarkdownView source={doc.contenido} />
      ) : sesion ? (
        <RegistroSesion
          key={`${dia}__${doc.subidoEn}`}
          dia={dia}
          titulo={sesion.titulo}
          contenido={sesion.contenido}
          hoy={fechaHoy}
          entrenos={entrenos}
          borradorInicial={borradores[String(dia)] ?? null}
          onBorrador={(b) => setBorradores((prev) => ({ ...prev, [String(dia)]: b }))}
          onGuardado={(nuevo) => setEntrenos((prev) => [...prev.filter((e) => e.id !== nuevo.id), nuevo])}
        />
      ) : (
        <div className={styles.card}>
          <p className={styles.title}>Hoy toca descanso</p>
          <p className={styles.subtitle}>
            {proxima !== undefined ? `Próxima sesión: ${NOMBRES_DIA[proxima]}` : 'No hay más sesiones en el archivo.'}
          </p>
        </div>
      )}

      {hayDias && sesiones.generales && (
        <details className={styles.generales}>
          <summary>
            <IconAvanzar className={styles.flecha} />
            Información general
          </summary>
          <MarkdownView source={sesiones.generales} />
        </details>
      )}
      {/\]\([^)]*\.gif/i.test(doc.contenido) && (
        <p className={styles.atribucion}>Ejercicios: © Gym visual — gymvisual.com</p>
      )}

      {menu && (
        <MenuGym
          ancla={menu}
          onCerrar={cerrarMenu}
          opciones={[
            {
              etiqueta: 'Exportar',
              icono: <IconCompartir />,
              desactivada: entrenos.length === 0,
              onClick: () => compartirTexto(`entrenos_${toISODate(new Date())}.md`, exportarMarkdown(entrenos)),
            },
            { etiqueta: 'Cargar nuevo', icono: <IconDocumentoNuevo />, onClick: elegirArchivo },
            {
              etiqueta: 'Borrar historial',
              icono: <IconPapelera />,
              peligro: true,
              desactivada: borrables.length === 0,
              onClick: () => setConfirmarBorrado(true),
            },
            {
              etiqueta: 'Cerrar documento',
              icono: <IconXmark />,
              onClick: () => {
                clearGymDoc().then(() => {
                  setDoc(null);
                  setError(null);
                });
              },
            },
          ]}
        />
      )}
      {confirmarBorrado && (
        <ConfirmDialog
          title="Borrar historial"
          message={`Se ${borrables.length === 1 ? 'borrará 1 entreno' : `borrarán ${borrables.length} entrenos`}. Se conserva el último de cada sesión. No se puede deshacer.`}
          confirmLabel="Borrar"
          cancelLabel="Cancelar"
          danger
          onConfirm={borrarHistorial}
          onCancel={() => setConfirmarBorrado(false)}
        />
      )}
      {inputArchivo}
    </div>
  );
}
