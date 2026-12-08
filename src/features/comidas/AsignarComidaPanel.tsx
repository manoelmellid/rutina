import { IconAvanzar, IconXmark } from '../../components/icons';
import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import comunes from '../../styles/comunes.module.css';
import styles from './AsignarComidaPanel.module.css';
import { formatFullDayLabel, parseISODate } from '../../lib/week';
import type { LayoutContext } from '../../lib/layoutContext';
import { useSubViewHistory } from '../../lib/useSubViewHistory';
import type { Comida, Especial, Plato, TipoComida } from '../../lib/db';

interface AsignarComidaPanelProps {
  fecha: string;
  tipo: TipoComida;
  platos: Plato[];
  currentComida: Comida | undefined;
  onClose: () => void;
  onAssignPlato: (platoId: string) => void;
  onAssignEspecial: (especial: Especial, tags: string[]) => void;
  onClear: () => void;
}

type Mode = 'list' | 'tupper' | 'fuera';

export function AsignarComidaPanel({
  fecha,
  tipo,
  platos,
  currentComida,
  onClose,
  onAssignPlato,
  onAssignEspecial,
  onClear,
}: AsignarComidaPanelProps) {
  const { setTopLeftBack, setTitle } = useOutletContext<LayoutContext>();
  const dateLabel = formatFullDayLabel(parseISODate(fecha));
  const tipoLabel = tipo === 'comida' ? 'comida' : 'cena';
  const [mode, setMode] = useState<Mode>('list');
  const [query, setQuery] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(currentComida?.tags ?? []);

  // Para que deslizar atrás desde Tupper/Fuera vuelva a la lista y no salga hasta Comidas.
  const { close: cerrarEspecial } = useSubViewHistory(mode !== 'list', () => setMode('list'));

  useEffect(() => {
    if (mode === 'list') {
      setTitle(`Asignar ${tipoLabel}`);
      setTopLeftBack({ label: 'Comidas', onClick: onClose });
    } else {
      setTitle(mode === 'tupper' ? 'Tupper' : 'Fuera');
      setTopLeftBack({ label: 'Atrás', onClick: cerrarEspecial });
    }
    return () => {
      setTitle(null);
      setTopLeftBack(null);
    };
  }, [mode, tipoLabel, onClose, cerrarEspecial, setTitle, setTopLeftBack]);

  const filtered = useMemo(() => {
    const sorted = [...platos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((p) => p.nombre.toLowerCase().includes(q));
  }, [platos, query]);

  function addTag() {
    const t = tagInput.trim();
    if (!t) return;
    setTags((prev) => [...prev, t]);
    setTagInput('');
  }

  if (mode === 'tupper' || mode === 'fuera') {
    return (
      <div>
        <p className={styles.dateLabel}>{dateLabel}</p>

        {tags.length > 0 && (
          <div className={styles.tagsWrap}>
            {tags.map((t, i) => (
              <span key={i} className={styles.tag}>
                {t}
                <button
                  type="button"
                  className={`${comunes.botonQuitar} ${styles.tagRemove}`}
                  onClick={() => setTags((prev) => prev.filter((_, idx) => idx !== i))}
                >
                  <IconXmark />
                </button>
              </span>
            ))}
          </div>
        )}

        <input
          className={comunes.buscador}
          placeholder="Añadir nota (ej. Empanada) y pulsa Enter"
          value={tagInput}
          onChange={(e) => setTagInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addTag();
            }
          }}
        />

        <button
          type="button"
          className={comunes.botonGrande}
          onClick={() => onAssignEspecial(mode, tags)}
        >
          Guardar
        </button>
      </div>
    );
  }

  return (
    <div>
      <p className={styles.dateLabel}>{dateLabel}</p>

      <input
        className={comunes.buscador}
        placeholder="Buscar plato…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {currentComida && (
        <div className={comunes.grupo}>
          <button type="button" className={`${comunes.fila} ${comunes.peligro}`} onClick={onClear}>
            Quitar asignación
          </button>
        </div>
      )}

      <div className={comunes.grupo}>
        <button type="button" className={comunes.fila} onClick={() => setMode('tupper')}>
          <span>Tupper</span>
          <IconAvanzar className={comunes.flecha} />
        </button>
        <button type="button" className={comunes.fila} onClick={() => setMode('fuera')}>
          <span>Fuera</span>
          <IconAvanzar className={comunes.flecha} />
        </button>
      </div>

      <div className={comunes.grupo}>
        {filtered.length === 0 && (
          <p className={comunes.vacio}>
            No hay platos que coincidan. Créalos en la pantalla Platos.
          </p>
        )}
        {filtered.map((p) => (
          <button key={p.id} type="button" className={comunes.fila} onClick={() => onAssignPlato(p.id)}>
            {p.nombre}
          </button>
        ))}
      </div>
    </div>
  );
}
