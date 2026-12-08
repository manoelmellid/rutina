// El `.md` de Gym trae una sesión por día: cada `##` (o `#`) cuyo título contiene un día de la
// semana ("## Martes — Empuje") es una sesión. Todo lo demás (el texto de arriba, un `## Progresión`…)
// es información general. Esta función solo divide el texto; qué día mostrar lo decide la pantalla.

export const NOMBRES_DIA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

const DIAS: Record<string, number> = {
  domingo: 0,
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
};
const DIA_RE = /\b(domingo|lunes|martes|miercoles|jueves|viernes|sabado)\b/;
const ENCABEZADO_RE = /^ {0,3}#{1,2}\s+(.*)$/;
const VALLA_RE = /^ {0,3}(```|~~~)/;

function detectarDia(titulo: string): number | null {
  const plano = titulo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
  const m = DIA_RE.exec(plano);
  return m ? DIAS[m[1]] : null;
}

export interface SesionGym {
  titulo: string;
  contenido: string;
}

export interface SesionesGym {
  /** Sesiones por día de la semana (0 = domingo … 6 = sábado). */
  porDia: Map<number, SesionGym>;
  /** Todo lo que no es una sesión: texto inicial y secciones sin día. */
  generales: string;
}

/** "Martes — Empuje" → "Empuje". Vacío si el título es solo el día. */
export function nombreSesion(titulo: string): string {
  return titulo
    .replace(/\b(domingo|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado)\b/i, '')
    .replace(/^[\s—–\-:·|,]+|[\s—–\-:·|,]+$/g, '');
}

export function dividirSesiones(md: string): SesionesGym {
  const bloques: { dia: number | null; titulo: string; lineas: string[] }[] = [{ dia: null, titulo: '', lineas: [] }];
  let enValla = false;

  for (const linea of md.split(/\r?\n/)) {
    if (VALLA_RE.test(linea)) enValla = !enValla;
    const enc = enValla ? null : ENCABEZADO_RE.exec(linea);
    if (enc) {
      const titulo = enc[1].replace(/\s*#+\s*$/, '').trim();
      bloques.push({ dia: detectarDia(titulo), titulo, lineas: [linea] });
    } else {
      bloques[bloques.length - 1].lineas.push(linea);
    }
  }

  const porDia = new Map<number, SesionGym>();
  const generales: string[] = [];
  for (const b of bloques) {
    const texto = b.lineas.join('\n').trim();
    if (!texto) continue;
    if (b.dia === null) {
      generales.push(texto);
      continue;
    }
    const previa = porDia.get(b.dia);
    porDia.set(b.dia, previa ? { ...previa, contenido: `${previa.contenido}\n\n${texto}` } : { titulo: b.titulo, contenido: texto });
  }
  return { porDia, generales: generales.join('\n\n') };
}
