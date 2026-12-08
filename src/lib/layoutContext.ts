import type { TopBarAction, TopBarBack } from '../components/TopBar';

export interface LayoutContext {
  setTopRightAction: (action: TopBarAction | TopBarAction[] | null) => void;
  setTopLeftBack: (back: TopBarBack | null) => void;
  setTitle: (title: string | null) => void;
  /** Línea pequeña encima del título. */
  setSubtitle: (subtitle: string | null) => void;
  /** Sustituye la fila del título por una cabecera propia de la pantalla, que se pinta con un portal en `headerSlot`. */
  setCabeceraPropia: (activa: boolean) => void;
  headerSlot: HTMLElement | null;
}
