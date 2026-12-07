import { useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import styles from './AjustesScreen.module.css';
import { exportBackup, importBackup, type ImportMode } from '../lib/backup';
import { sincronizarConsumoPendiente } from '../lib/consumo';
import {
  clearAllData,
  getAllCategorias,
  getPreferencias,
  setPreferencias,
  type AlcanceGenerador,
  type Categoria,
  type Preferencias,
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

const ALCANCE_OPTIONS: { value: AlcanceGenerador; label: string }[] = [
  { value: 'semanaEnVista', label: 'Semana en vista' },
  { value: 'diasAdelante', label: 'Días adelante' },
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
      <div className={styles.group}>
        <div className={styles.row}>
          <span>Modo completo</span>
          <Switch checked={modoCompleto} label="Modo completo" onChange={cambiarModo} />
        </div>
      </div>
      <p className={styles.nota}>Añade Compra, Finanzas, Gym y la despensa.</p>

      <p className={styles.sectionLabel}>Datos</p>
      <div className={styles.group}>
        <button type="button" className={`${styles.row} ${styles.accion}`} onClick={() => exportBackup()}>
          Exportar datos
        </button>
        <button
          type="button"
          className={`${styles.row} ${styles.accion}`}
          onClick={() => fileInputRef.current?.click()}
        >
          Importar datos
        </button>
      </div>
      {status && <p className={styles.nota}>{status}</p>}

      {prefs && (
        <>
          <p className={styles.sectionLabel}>Generador</p>
          <div className={styles.group}>
            <div className={styles.row}>
              <span>Semanas sin repetir</span>
              <Stepper
                value={prefs.semanasAntiRepeticion}
                onChange={(v) => updatePrefs({ semanasAntiRepeticion: v })}
                min={0}
                max={12}
              />
            </div>
            <div className={styles.stackedRow}>
              <span>Hasta dónde genera</span>
              <SegmentedControl<AlcanceGenerador>
                options={ALCANCE_OPTIONS}
                value={prefs.alcanceGenerador}
                onChange={(v) => updatePrefs({ alcanceGenerador: v })}
              />
            </div>
            {prefs.alcanceGenerador === 'semanaEnVista' ? (
              <label className={styles.row}>
                <span>Hasta el día</span>
                <select
                  className={styles.select}
                  value={prefs.alcanceDiaFin}
                  onChange={(e) => updatePrefs({ alcanceDiaFin: Number(e.target.value) })}
                >
                  {DIAS_SEMANA.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className={styles.row}>
                <span>Días hacia adelante</span>
                <Stepper
                  value={prefs.alcanceDiasAdelante}
                  onChange={(v) => updatePrefs({ alcanceDiasAdelante: v })}
                  min={1}
                  max={28}
                />
              </div>
            )}
          </div>
          <p className={styles.nota}>Con 0 semanas se puede repetir plato.</p>
        </>
      )}

      <div className={styles.group}>
        <button type="button" className={styles.row} onClick={() => setEnCategorias(true)}>
          <span>Categorías de plato</span>
          <span className={styles.valor}>
            {categorias.length}
            <IconAvanzar />
          </span>
        </button>
      </div>

      <div className={styles.group}>
        <button
          type="button"
          className={`${styles.row} ${styles.peligro}`}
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
