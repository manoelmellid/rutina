import { useState } from 'react';
import comunes from '../../styles/comunes.module.css';
import styles from './IngredienteDetail.module.css';
import { SegmentedControl } from '../../components/SegmentedControl';
import { formatCantidad, parseCantidad } from '../../lib/units';
import { hayCoincidencia } from '../../lib/nombres';
import { camposCentrados } from '../../lib/centrarCampo';
import { TIPOS_INGREDIENTE, type TipoIngrediente } from '../../lib/tipos';
import { TipoIcono } from './TipoIcono';
import type { Ingrediente, Unidad } from '../../lib/db';

interface IngredienteDetailProps {
  ingrediente: Ingrediente;
  ingredientes: Ingrediente[];
  usageCount: number;
  onSave: (updated: Ingrediente) => Promise<void>;
  onDelete: () => Promise<void>;
}

const UNIDAD_OPTIONS: { value: Unidad; label: string }[] = [
  { value: 'g', label: 'g' },
  { value: 'ml', label: 'ml' },
  { value: 'ud', label: 'ud' },
];

export function IngredienteDetail({
  ingrediente,
  ingredientes,
  usageCount,
  onSave,
  onDelete,
}: IngredienteDetailProps) {
  const [nombre, setNombre] = useState(ingrediente.nombre);
  const [unidad, setUnidad] = useState<Unidad>(ingrediente.unidad);
  const [aGranel, setAGranel] = useState(ingrediente.tamanoPaquete === null);
  const [paqueteInput, setPaqueteInput] = useState(
    ingrediente.tamanoPaquete !== null
      ? formatCantidad(ingrediente.tamanoPaquete, ingrediente.unidad)
      : '',
  );
  const [paqueteError, setPaqueteError] = useState(false);
  const [dias, setDias] = useState(
    ingrediente.diasAbierto !== null ? String(ingrediente.diasAbierto) : '',
  );
  const [tipo, setTipo] = useState<TipoIngrediente | undefined>(ingrediente.tipo);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const nombreDuplicado = hayCoincidencia(nombre, ingredientes, ingrediente.id);

  function normalizePaqueteOnBlur() {
    if (aGranel || !paqueteInput.trim()) return;
    const parsed = parseCantidad(paqueteInput, unidad);
    if (parsed !== null && parsed > 0) {
      setPaqueteInput(formatCantidad(parsed, unidad));
      setPaqueteError(false);
    } else {
      setPaqueteError(true);
    }
  }

  async function handleSave() {
    let tamanoPaquete: number | null = null;
    if (!aGranel) {
      const parsed = parseCantidad(paqueteInput, unidad);
      if (parsed === null || parsed <= 0) {
        setPaqueteError(true);
        return;
      }
      tamanoPaquete = parsed;
    }
    const diasNum = dias.trim() ? Math.round(Number(dias)) : NaN;
    await onSave({
      ...ingrediente,
      nombre: nombre.trim() || ingrediente.nombre,
      unidad,
      tamanoPaquete,
      diasAbierto: Number.isFinite(diasNum) && diasNum > 0 ? diasNum : null,
      tipo,
    });
  }

  function handleDeleteClick() {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    onDelete();
  }

  return (
    <div>
      <input
        className={comunes.buscador}
        placeholder="Nombre del ingrediente…"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
      />
      {nombreDuplicado && <p className={styles.error}>Ya existe un ingrediente con este nombre.</p>}

      <p className={comunes.tituloCampo}>Unidad</p>
      <SegmentedControl<Unidad> options={UNIDAD_OPTIONS} value={unidad} onChange={setUnidad} />
      {usageCount > 0 && (
        <p className={styles.hint}>
          Cambiar la unidad no convierte las cantidades ya puestas en los platos.
        </p>
      )}

      <p className={comunes.tituloCampo}>Tamaño del paquete</p>
      <div className={styles.paqueteRow}>
        <input
          {...camposCentrados}
          className={styles.paqueteInput}
          placeholder={unidad === 'ud' ? 'ej. 12' : unidad === 'ml' ? 'ej. 1 l' : 'ej. 400 g'}
          value={paqueteInput}
          disabled={aGranel}
          onChange={(e) => {
            setPaqueteInput(e.target.value);
            setPaqueteError(false);
          }}
          onBlur={normalizePaqueteOnBlur}
        />
        <button
          type="button"
          className={`${styles.granelToggle} ${aGranel ? styles.granelToggleOn : ''}`}
          onClick={() => {
            setAGranel((v) => !v);
            setPaqueteError(false);
          }}
        >
          A granel
        </button>
      </div>
      {paqueteError && (
        <p className={styles.error}>No se entiende esa cantidad para la unidad elegida.</p>
      )}

      <p className={comunes.tituloCampo}>Días que dura abierto (opcional)</p>
      <input
        {...camposCentrados}
        className={styles.diasInput}
        type="number"
        inputMode="numeric"
        min="1"
        placeholder="ej. 7"
        value={dias}
        onChange={(e) => setDias(e.target.value)}
      />

      <p className={comunes.tituloCampo}>Tipo (opcional)</p>
      <div className={styles.tipos}>
        {TIPOS_INGREDIENTE.map((t) => (
          <button
            key={t.value}
            type="button"
            className={`${styles.tipoChip} ${tipo === t.value ? styles.tipoChipActivo : ''}`}
            onClick={() => setTipo((actual) => (actual === t.value ? undefined : t.value))}
          >
            <TipoIcono tipo={t.value} />
            {t.label}
          </button>
        ))}
      </div>

      <button type="button" className={comunes.botonGrande} onClick={handleSave}>
        Guardar cambios
      </button>

      <div className={comunes.grupo}>
        <button
          type="button"
          className={`${comunes.fila} ${comunes.peligro}`}
          onClick={handleDeleteClick}
        >
          {confirmingDelete
            ? usageCount > 0
              ? `¿Seguro? Está en ${usageCount} plato(s), quedará como "(eliminado)". Toca de nuevo`
              : '¿Seguro? Toca de nuevo para confirmar'
            : 'Eliminar ingrediente'}
        </button>
      </div>
    </div>
  );
}
