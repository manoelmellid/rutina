import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { PlatoDetail } from '../features/comidas/PlatoDetail';
import sharedStyles from '../features/comidas/AsignarComidaPanel.module.css';
import { IconPlus, IconAvanzar } from '../components/icons';
import type { LayoutContext } from '../lib/layoutContext';
import { useSubViewHistory } from '../lib/useSubViewHistory';
import { resincronizarRecetaHoy } from '../lib/consumo';
import { useModo } from '../lib/modo';
import {
  deletePlato,
  getAllCategorias,
  getAllComidas,
  getAllIngredientes,
  getAllPlatos,
  newId,
  savePlato,
  saveIngrediente,
  type Categoria,
  type Comida,
  type Ingrediente,
  type Plato,
  type Unidad,
} from '../lib/db';

export function PlatosScreen() {
  const [platos, setPlatos] = useState<Plato[]>([]);
  const [ingredientes, setIngredientes] = useState<Ingrediente[]>([]);
  const [comidas, setComidas] = useState<Comida[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const { setTopLeftBack, setTitle, setTopRightAction } = useOutletContext<LayoutContext>();
  const navigate = useNavigate();
  const location = useLocation();
  const { modoCompleto } = useModo();
  // Se puede llegar aquí con un plato concreto ya elegido (ej. tocar la ficha desde
  // la vista de Semana). Solo se lee al montar; después manda el estado local.
  const platoIdInicial = (location.state as { platoId?: string } | null)?.platoId ?? null;
  const [selectedId, setSelectedId] = useState<string | null>(platoIdInicial);
  // Entrada directa a una receta (desde Comidas): esa receta ES la pantalla, no un detalle de la
  // lista. Atrás (botón o swipe), guardar o borrar salen de Platos hacia donde se vino, nunca a la
  // lista de platos. Solo se evalúa al montar; si se sale de la receta ya no hay nada que mostrar.
  const entradaDirecta = useRef(platoIdInicial !== null).current;
  const origen = (location.state as { desde?: string } | null)?.desde ?? 'Comidas';
  // Un plato recién creado con "+" vive solo aquí hasta que se pulsa "Guardar cambios" — no se
  // escribe en IndexedDB al crearlo (a diferencia de antes), así que "atrás" sin guardar no deja
  // rastro y no hace falta revertir nada.
  const [draftPlato, setDraftPlato] = useState<Plato | null>(null);
  // Posición de scroll de la lista (vive en el `.content` de Layout, no en esta pantalla — ver
  // `app-content-scroll`) al entrar a un plato, para restaurarla al volver.
  const scrollPosRef = useRef(0);

  const selectedPlato =
    draftPlato && draftPlato.id === selectedId ? draftPlato : (platos.find((p) => p.id === selectedId) ?? null);

  // En entrada directa no se apila entrada sintética en el historial: el "atrás" nativo ya
  // vuelve a la pantalla de origen por sí solo.
  const { close: closeDetail } = useSubViewHistory(selectedId !== null && !entradaDirecta, () => {
    setDraftPlato(null);
    setSelectedId(null);
  });

  // Sale de la receta abierta por entrada directa hacia la pantalla de origen. Si no hay
  // historial previo (recarga sobre esta URL), cae a Comidas.
  function salirAOrigen() {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate('/comidas', { replace: true });
  }
  // Al volver del detalle, restaura el scroll de la lista (síncrono, antes de pintar).
  useLayoutEffect(() => {
    if (selectedPlato) return;
    const el = document.querySelector<HTMLElement>('.app-content-scroll');
    if (el) el.scrollTop = scrollPosRef.current;
  }, [selectedPlato]);

  function abrirPlato(id: string) {
    const el = document.querySelector<HTMLElement>('.app-content-scroll');
    scrollPosRef.current = el?.scrollTop ?? 0;
    setSelectedId(id);
  }

  useEffect(() => {
    Promise.all([getAllPlatos(), getAllIngredientes(), getAllComidas(), getAllCategorias()]).then(
      ([p, i, c, cat]) => {
        setPlatos(p);
        setIngredientes(i);
        setComidas(c);
        setCategorias(cat);
        setLoading(false);
      },
    );
  }, []);

  useEffect(() => {
    if (selectedPlato) {
      setTitle(draftPlato ? 'Nuevo plato' : selectedPlato.nombre);
      setTopLeftBack({
        label: entradaDirecta ? origen : 'Platos',
        onClick: entradaDirecta ? salirAOrigen : closeDetail,
      });
      setTopRightAction(null);
    } else {
      setTitle(null);
      // En modo sencillo Platos es una pestaña: no hay a dónde volver.
      setTopLeftBack(modoCompleto ? { label: 'Comidas', onClick: () => navigate('/comidas') } : null);
      setTopRightAction({ icon: <IconPlus />, label: 'Crear plato', onClick: () => handleCreate() });
    }
    return () => {
      setTitle(null);
      setTopLeftBack(null);
      setTopRightAction(null);
    };
  }, [selectedPlato, draftPlato, setTitle, setTopLeftBack, setTopRightAction, navigate, closeDetail, entradaDirecta, origen, modoCompleto]);

  const filtered = useMemo(() => {
    const sorted = [...platos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((p) => p.nombre.toLowerCase().includes(q));
  }, [platos, query]);

  function handleCreate() {
    const el = document.querySelector<HTMLElement>('.app-content-scroll');
    scrollPosRef.current = el?.scrollTop ?? 0;
    const plato: Plato = {
      id: newId(),
      nombre: '',
      ingredientes: [],
      notas: '',
      categoriaIds: [],
      tipo: 'ambas',
    };
    setDraftPlato(plato);
    setSelectedId(plato.id);
  }

  async function handleUpdatePlato(plato: Plato) {
    await savePlato(plato);
    // Si el plato tiene alguna comida de hoy ya "consumida" (descuento por fecha, no por hora —
    // ver CLAUDE.md), reajusta la despensa a la receta nueva. Acotado a hoy a propósito.
    await resincronizarRecetaHoy(plato, new Date());
    setPlatos((prev) =>
      prev.some((p) => p.id === plato.id) ? prev.map((p) => (p.id === plato.id ? plato : p)) : [...prev, plato],
    );
    // En entrada directa se mantiene la receta en pantalla hasta que se sale, para que no
    // parpadee la lista de platos durante la transición.
    if (entradaDirecta) {
      salirAOrigen();
      return;
    }
    setDraftPlato(null);
    setSelectedId(null);
  }

  async function handleDeletePlato(id: string) {
    await deletePlato(id);
    setPlatos((prev) => prev.filter((p) => p.id !== id));
    // En entrada directa se mantiene la receta en pantalla hasta que se sale, para que no
    // parpadee la lista de platos durante la transición.
    if (entradaDirecta) {
      salirAOrigen();
      return;
    }
    setDraftPlato(null);
    setSelectedId(null);
  }

  async function handleCreateIngrediente(data: {
    nombre: string;
    unidad: Unidad;
    tamanoPaquete: number | null;
  }): Promise<string> {
    const ingrediente: Ingrediente = { id: newId(), diasAbierto: null, ...data };
    await saveIngrediente(ingrediente);
    setIngredientes((prev) => [...prev, ingrediente]);
    return ingrediente.id;
  }

  async function handleRenameIngrediente(id: string, nombre: string) {
    const existing = ingredientes.find((i) => i.id === id);
    if (!existing) return;
    const updated = { ...existing, nombre };
    await saveIngrediente(updated);
    setIngredientes((prev) => prev.map((i) => (i.id === id ? updated : i)));
  }

  if (loading) return null;

  if (selectedPlato) {
    return (
      <PlatoDetail
        plato={selectedPlato}
        platos={platos}
        ingredientes={ingredientes}
        categorias={categorias}
        usageCount={comidas.filter((c) => c.platoId === selectedPlato.id).length}
        onSave={handleUpdatePlato}
        onDelete={() => handleDeletePlato(selectedPlato.id)}
        onCreateIngrediente={handleCreateIngrediente}
        onRenameIngrediente={handleRenameIngrediente}
      />
    );
  }

  return (
    <div>
      <input
        className={sharedStyles.search}
        placeholder="Buscar plato…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className={sharedStyles.group}>
        {filtered.length === 0 && !query.trim() && (
          <p className={sharedStyles.emptyHint}>Aún no tienes platos. Usa "+" para crear el primero.</p>
        )}
        {filtered.length === 0 && query.trim() && (
          <p className={sharedStyles.emptyHint}>Ningún plato coincide con "{query.trim()}".</p>
        )}
        {filtered.map((p) => (
          <button key={p.id} type="button" className={sharedStyles.row} onClick={() => abrirPlato(p.id)}>
            <span>{p.nombre}</span>
            <IconAvanzar className={sharedStyles.chevron} />
          </button>
        ))}
      </div>
    </div>
  );
}
