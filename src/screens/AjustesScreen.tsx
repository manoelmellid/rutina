import { useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { CATEGORIAS_VISIBLES } from '../lib/ocultas';
import comunes from '../styles/comunes.module.css';
import styles from './AjustesScreen.module.css';
import { exportBackup, importBackup, type ImportMode } from '../lib/backup';
import { sincronizarConsumoPendiente } from '../lib/consumo';
import {
  clearAllData,
  getAllCategorias,
  getPreferencias,
  setPreferencias,
  type Categoria,
  type Preferencias,
  type TipoComida,
} from '../lib/db';
import type { LayoutContext } from '../lib/layoutContext';
import { useModo } from '../lib/modo';
import { useSubViewHistory } from '../lib/useSubViewHistory';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { IconAvanzar } from '../components/icons';
import { Stepper } from '../components/Stepper';
import { SegmentedControl } from '../components/SegmentedControl';
import { Switch } from '../components/Switch';
import { CategoriasManager } from '../features/ajustes/CategoriasManager';

const TIPO_FIN_OPTIONS: { value: TipoComida; label: string }[] = [
  { value: 'comida', label: 'Comida' },
  { value: 'cena', label: 'Cena' },
];

const DIAS_SEMANA: { value: number; label: string }[] = [
  { value: 1, label: 'Lunes' },
  { value: 2, label: 'Martes' },
  { value: 3, label: 'Miércoles' },
  { value: 4, label: 'Jueves' },
  { value: 5, label: 'Viernes' },
  { value: 6, label: 'Sábado' },
  { value: 0, label: 'Domingo' },
];

/** Archivo elegido, pendiente de decidir cómo se importa. */
interface Importacion {
  file: File;
  resumen: string;
}

function contar(n: number, nombre: string): string {
  return `${n} ${nombre}${n === 1 ? '' : 's'}`;
}

async function leerImportacion(file: File): Promise<Importacion> {
  const data = JSON.parse(await file.text());
  if (!data.formatVersion || !Array.isArray(data.platos)) throw new Error('No es una copia');
  const comidas = Array.isArray(data.comidas) ? data.comidas.length : 0;
  return { file, resumen: `${contar(data.platos.length, 'plato')} · ${contar(comidas, 'comida')}` };
}

export function AjustesScreen() {
  const { setTopLeftBack, setTitle } = useOutletContext<LayoutContext>();
  const navigate = useNavigate();
  const { modoCompleto, cambiarModo, recargarModo } = useModo();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [importacion, setImportacion] = useState<Importacion | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [enCategorias, setEnCategorias] = useState(false);
  const [prefs, setPrefs] = useState<Preferencias | null>(null);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const { close: cerrarCategorias } = useSubViewHistory(enCategorias, () => setEnCategorias(false));

  useEffect(() => {
    setTitle(enCategorias ? 'Categorías' : 'Ajustes');
    setTopLeftBack(
      enCategorias
        ? { label: 'Ajustes', onClick: cerrarCategorias }
        : { label: 'Hoy', onClick: () => navigate('/') },
    );
    return () => {
      setTitle(null);
      setTopLeftBack(null);
    };
  }, [setTitle, setTopLeftBack, navigate, enCategorias, cerrarCategorias]);

  async function recargar() {
    const [p, c] = await Promise.all([getPreferencias(), getAllCategorias()]);
    setPrefs(p);
    setCategorias(c);
  }

  useEffect(() => {
    recargar();
  }, []);

  function refetchCategorias() {
    getAllCategorias().then(setCategorias);
  }

  async function updatePrefs(patch: Partial<Preferencias>) {
    if (!prefs) return;
    setPrefs({ ...prefs, ...patch });
    // Se parte de lo guardado, no del estado: el modo lo cambia el interruptor por su cuenta.
    await setPreferencias({ ...(await getPreferencias()), ...patch });
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStatus(null);
    try {
      setImportacion(await leerImportacion(file));
    } catch {
      setStatus('Ese archivo no es una copia de Rutina.');
    }
  }

  async function handleImportar(mode: ImportMode) {
    if (!importacion) return;
    setImportacion(null);
    try {
      await importBackup(importacion.file, mode);
    } catch {
      setStatus('No se pudieron importar los datos.');
      return;
    }
    await recargarModo();
    await sincronizarConsumoPendiente(new Date());
    await recargar();
    setStatus('Datos importados.');
  }

  async function handleClearAll() {
    setConfirmingClear(false);
    await clearAllData();
    await recargarModo();
    await recargar();
    setStatus('Datos borrados.');
  }

  if (enCategorias) {
    return <CategoriasManager categorias={categorias} onChange={refetchCategorias} />;
  }

  return (
    <div>
      <div className={`${comunes.grupo} ${styles.apartado}`}>
        <div className={comunes.fila}>
          <span>Modo completo</span>
          <Switch checked={modoCompleto} label="Modo completo" onChange={cambiarModo} />
        </div>
      </div>
      <p className={styles.nota}>Añade Compra, Gym y la despensa.</p>

      <p className={comunes.tituloSeccion}>Datos</p>
      <div className={`${comunes.grupo} ${styles.apartado}`}>
        <button type="button" className={`${comunes.fila} ${comunes.acento}`} onClick={() => exportBackup()}>
          Exportar datos
        </button>
        <button
          type="button"
          className={`${comunes.fila} ${comunes.acento}`}
          onClick={() => fileInputRef.current?.click()}
        >
          Importar datos
        </button>
      </div>
      {status && <p className={styles.nota}>{status}</p>}

      {prefs && (
        <>
          <p className={comunes.tituloSeccion}>Generador</p>
          <div className={`${comunes.grupo} ${styles.apartado}`}>
            <label className={comunes.fila}>
              <span>Desde</span>
              <select
                className={styles.select}
                value={prefs.alcanceDiaInicio}
                onChange={(e) => updatePrefs({ alcanceDiaInicio: Number(e.target.value) })}
              >
                {DIAS_SEMANA.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>
            <div className={comunes.fila}>
              <span>Hasta</span>
              <span className={styles.fin}>
                <select
                  className={styles.select}
                  aria-label="Último día"
                  value={prefs.alcanceDiaFin}
                  onChange={(e) => updatePrefs({ alcanceDiaFin: Number(e.target.value) })}
                >
                  {DIAS_SEMANA.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
                <SegmentedControl<TipoComida>
                  options={TIPO_FIN_OPTIONS}
                  value={prefs.alcanceTipoFin}
                  onChange={(v) => updatePrefs({ alcanceTipoFin: v })}
                />
              </span>
            </div>
            <div className={comunes.fila}>
              <span>Semanas sin repetir</span>
              <Stepper
                value={prefs.semanasAntiRepeticion}
                onChange={(v) => updatePrefs({ semanasAntiRepeticion: v })}
                min={0}
                max={12}
              />
            </div>
          </div>
          <p className={styles.nota}>Con 0 semanas se puede repetir plato.</p>
        </>
      )}

      {CATEGORIAS_VISIBLES && (
        <div className={`${comunes.grupo} ${styles.apartado}`}>
          <button type="button" className={comunes.fila} onClick={() => setEnCategorias(true)}>
            <span>Categorías de plato</span>
            <span className={styles.valor}>
              {categorias.length}
              <IconAvanzar />
            </span>
          </button>
        </div>
      )}

      <div className={`${comunes.grupo} ${styles.apartado}`}>
        <button
          type="button"
          className={`${comunes.fila} ${comunes.centrada} ${comunes.peligro}`}
          onClick={() => setConfirmingClear(true)}
        >
          Borrar todos los datos
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        hidden
        onChange={handleImportFile}
      />

      {importacion && (
        <ConfirmDialog
          title="Importar datos"
          message={`${importacion.file.name}\n${importacion.resumen}\n\nSustituir borra lo que hay ahora.`}
          confirmLabel="Sustituir todo"
          danger
          secondaryLabel="Fusionar"
          onSecondary={() => handleImportar('fusionar')}
          cancelLabel="Cancelar"
          onConfirm={() => handleImportar('reemplazar')}
          onCancel={() => setImportacion(null)}
        />
      )}
      {confirmingClear && (
        <ConfirmDialog
          title="¿Borrar todos los datos?"
          message="No se puede deshacer."
          confirmLabel="Borrar"
          danger
          cancelLabel="Cancelar"
          onConfirm={handleClearAll}
          onCancel={() => setConfirmingClear(false)}
        />
      )}
    </div>
  );
}
