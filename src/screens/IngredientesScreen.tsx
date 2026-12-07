import { IconAvanzar } from '../components/icons';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { IngredienteDetail } from '../features/compra/IngredienteDetail';
import sharedStyles from '../features/comidas/AsignarComidaPanel.module.css';
import type { LayoutContext } from '../lib/layoutContext';
import { useSubViewHistory } from '../lib/useSubViewHistory';
import {
  deleteIngrediente,
  getAllIngredientes,
  getAllPlatos,
  newId,
  saveIngrediente,
  type Ingrediente,
  type Plato,
} from '../lib/db';

export function IngredientesScreen() {
  const [ingredientes, setIngredientes] = useState<Ingrediente[]>([]);
  const [platos, setPlatos] = useState<Plato[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const { setTopLeftBack, setTitle } = useOutletContext<LayoutContext>();
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedId, setSelectedId] = useState<string | null>(
    (location.state as { ingredienteId?: string } | null)?.ingredienteId ?? null,
  );

  useEffect(() => {
    Promise.all([getAllIngredientes(), getAllPlatos()]).then(([i, p]) => {
      setIngredientes(i);
      setPlatos(p);
      setLoading(false);
    });
  }, []);

  const selected = ingredientes.find((i) => i.id === selectedId) ?? null;
  // Posición de scroll de la lista (vive en el `.content` de Layout, no en esta pantalla).
  const scrollPosRef = useRef(0);

  const { close: closeDetail } = useSubViewHistory(selectedId !== null, () => setSelectedId(null));

  useLayoutEffect(() => {
    if (selected) return;
    const el = document.querySelector<HTMLElement>('.app-content-scroll');
    if (el) el.scrollTop = scrollPosRef.current;
  }, [selected]);

  function abrirIngrediente(id: string) {
    const el = document.querySelector<HTMLElement>('.app-content-scroll');
    scrollPosRef.current = el?.scrollTop ?? 0;
    setSelectedId(id);
  }

  useEffect(() => {
    if (selected) {
      setTitle(selected.nombre);
      setTopLeftBack({ label: 'Ingredientes', onClick: closeDetail });
    } else {
      setTitle(null);
      setTopLeftBack({ label: 'Compra', onClick: () => navigate('/compra') });
    }
    return () => {
      setTitle(null);
      setTopLeftBack(null);
    };
  }, [selected, setTitle, setTopLeftBack, navigate, closeDetail]);

  const filtered = useMemo(() => {
    const sorted = [...ingredientes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((i) => i.nombre.toLowerCase().includes(q));
  }, [ingredientes, query]);

  const exactMatch = ingredientes.some(
    (i) => i.nombre.toLowerCase() === query.trim().toLowerCase(),
  );

  function usageCount(id: string): number {
    return platos.filter((p) => p.ingredientes.some((pi) => pi.ingredienteId === id)).length;
  }

  async function handleCreate() {
    const nombre = query.trim();
    if (!nombre) return;
    const el = document.querySelector<HTMLElement>('.app-content-scroll');
    scrollPosRef.current = el?.scrollTop ?? 0;
    const ingrediente: Ingrediente = {
      id: newId(),
      nombre,
      unidad: 'ud',
      tamanoPaquete: null,
      diasAbierto: null,
    };
    await saveIngrediente(ingrediente);
    setIngredientes((prev) => [...prev, ingrediente]);
    setQuery('');
    setSelectedId(ingrediente.id);
  }

  async function handleUpdate(updated: Ingrediente) {
    await saveIngrediente(updated);
    setIngredientes((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
    setSelectedId(null);
  }

  async function handleDelete(id: string) {
    await deleteIngrediente(id);
    setIngredientes((prev) => prev.filter((i) => i.id !== id));
    setSelectedId(null);
  }

  if (loading) return null;

  if (selected) {
    return (
      <IngredienteDetail
        ingrediente={selected}
        ingredientes={ingredientes}
        usageCount={usageCount(selected.id)}
        onSave={handleUpdate}
        onDelete={() => handleDelete(selected.id)}
      />
    );
  }

  return (
    <div>
      <input
        className={sharedStyles.search}
        placeholder="Buscar o crear ingrediente…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && query.trim() && !exactMatch) handleCreate();
        }}
      />

      {query.trim() && exactMatch && (
        <p className={sharedStyles.emptyHint}>Ya existe un ingrediente con este nombre, lo tienes debajo.</p>
      )}

      <div className={sharedStyles.group}>
        {query.trim() && !exactMatch && (
          <button
            type="button"
            className={`${sharedStyles.row} ${sharedStyles.rowAccent}`}
            onClick={handleCreate}
          >
            + Crear "{query.trim()}"
          </button>
        )}
        {filtered.length === 0 && !query.trim() && (
          <p className={sharedStyles.emptyHint}>
            Aún no tienes ingredientes. Escribe uno arriba para crearlo.
          </p>
        )}
        {filtered.map((i) => (
          <button
            key={i.id}
            type="button"
            className={sharedStyles.row}
            onClick={() => abrirIngrediente(i.id)}
          >
            <span>{i.nombre}</span>
            <IconAvanzar className={sharedStyles.chevron} />
          </button>
        ))}
      </div>
    </div>
  );
}
