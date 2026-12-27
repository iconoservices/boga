// Agenda de Eventos. La página los lee del endpoint cacheado /api/eventos
// (no de Supabase directo). Si la tabla `events` todavía está vacía, la
// página cae al seed hardcodeado (EVENTOS_SEED en la propia página).

import { slugify } from '@/lib/revista';
import { hoyLima } from '@/lib/fechaLima';

export type CategoriaEvento =
  | 'Conciertos' | 'Arte & Cultura' | 'Ferias' | 'Deporte'
  | 'Cine' | 'Cursos y talleres' | 'Comidas & Bebidas' | 'Familia' | 'Fiestas';

export type Evento = {
  id: string;
  titulo: string;
  cat: CategoriaEvento;
  descripcion?: string;
  lugar: string;
  dia: string;
  mes: string;
  fecha?: string;
  precio: string;
  organiza: string;
  img: string;
  destacado?: boolean;
  reservable?: boolean;
  aforo?: number | null;
  /** Enlace externo de entradas o registro (Novikpass, etc.). */
  linkEntradas?: string;
  /** Enlace al post o publicación original (Facebook, Instagram, web del evento). */
  linkPostOriginal?: string;
};

// Extrae el link del post original de la columna directa o del tag en la descripción (fallback).
export function extraerLinkPostOriginal(rawDesc?: string, directLink?: string): { desc: string; link: string } {
  if (directLink) {
    const cleanDesc = (rawDesc ?? '')
      .replace(/<!--\s*post_original:\s*(https?:\/\/[^\s>]+)\s*-->/gi, '')
      .replace(/\[(?:post_original|Post original):\s*(https?:\/\/[^\s\]]+)\]/gi, '')
      .trim();
    return { desc: cleanDesc, link: directLink };
  }
  if (!rawDesc) return { desc: '', link: '' };
  const m = rawDesc.match(/<!--\s*post_original:\s*(https?:\/\/[^\s>]+)\s*-->/i) ||
            rawDesc.match(/\[(?:post_original|Post original):\s*(https?:\/\/[^\s\]]+)\]/i);
  if (m) {
    const cleanDesc = rawDesc.replace(m[0], '').trim();
    return { desc: cleanDesc, link: m[1] };
  }
  return { desc: rawDesc, link: '' };
}

// Mapea una fila de la tabla `events` (snake_case) al shape que usa la UI.
export function parseEventoRow(r: Record<string, unknown>): Evento {
  const directLink = (r.link_post_original as string) ?? (r.link_orig as string) ?? '';
  const { desc, link } = extraerLinkPostOriginal(r.descripcion as string, directLink);

  return {
    id: String(r.id),
    titulo: (r.titulo as string) ?? '',
    cat: ((r.categoria as string) ?? 'Fiestas') as CategoriaEvento,
    descripcion: desc,
    lugar: (r.lugar as string) ?? '',
    dia: (r.dia as string) ?? '',
    mes: (r.mes as string) ?? '',
    fecha: (r.fecha as string) ?? '',
    precio: (r.precio as string) ?? '',
    organiza: (r.organiza as string) ?? '',
    img: (r.img as string) ?? '',
    destacado: Boolean(r.destacado),
    reservable: Boolean(r.reservable),
    aforo: r.aforo == null ? null : Number(r.aforo),
    linkEntradas: (r.link_entradas as string) ?? '',
    linkPostOriginal: link,
  };
}

/** URL amigable y estable para la ficha de un evento: /eventos/<slug>. */
export function slugEvento(e: Pick<Evento, 'id' | 'titulo'>): string {
  const base = slugify(e.titulo || 'evento');
  return `${base}-${e.id.slice(0, 8)}`;
}

const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

function indiceMes(raw?: string): number {
  const m = (raw || '').trim().toUpperCase().slice(0, 3);
  if (m === 'SET') return 8;
  return MESES.indexOf(m);
}

/** True si el evento ya pasó respecto a hoy (hora Lima), usando `fecha` o `dia`+`mes`. */
export function esEventoPasado(
  e: Pick<Evento, 'fecha' | 'dia' | 'mes'>,
  hoyClave = hoyLima(),
): boolean {
  if (e.fecha) return e.fecha.slice(0, 10) < hoyClave;
  const dia = parseInt(e.dia, 10);
  const mes = indiceMes(e.mes);
  if (!dia || mes < 0) return false;
  const mesHoy = parseInt(hoyClave.slice(5, 7), 10) - 1;
  const diaHoy = parseInt(hoyClave.slice(8, 10), 10);
  // Si estamos en nov/dic y el evento es en ene/feb, corresponde al próximo año.
  if (mesHoy >= 10 && mes <= 1) return false;
  return mes < mesHoy || (mes === mesHoy && dia < diaHoy);
}

// Clave "AAAA-MM-DD" para ordenar. Si el evento no tiene `fecha` completa pero sí
// día y mes (los escritos a mano), se arma con el año en curso, o el siguiente si
// esa fecha ya pasó. Sin nada de eso va al final.
export function claveFechaEvento(e: Pick<Evento, 'fecha' | 'dia' | 'mes'>, hoyClave = hoyLima()): string {
  if (e.fecha) return e.fecha;
  const dia = parseInt(e.dia, 10);
  const mes = indiceMes(e.mes);
  if (!dia || mes < 0) return '9999-12-31';
  const anioActual = parseInt(hoyClave.slice(0, 4), 10) || new Date().getFullYear();
  const armar = (y: number) => `${y}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  const esteAnio = armar(anioActual);
  return esteAnio >= hoyClave ? esteAnio : armar(anioActual + 1);
}

export function parseEventos(json: unknown): Evento[] {
  const events = (json as { events?: unknown } | null)?.events;
  if (!Array.isArray(events)) return [];
  // Del más próximo al más lejano. Array.sort es estable: a igual fecha se
  // respeta el orden manual que ya trae el endpoint.
  return events.map(parseEventoRow).sort((a, b) => claveFechaEvento(a).localeCompare(claveFechaEvento(b)));
}

export async function fetchEventos(): Promise<Evento[]> {
  try {
    const res = await fetch('/api/eventos', { cache: 'no-store' });
    if (!res.ok) return [];
    return parseEventos(await res.json());
  } catch {
    return [];
  }
}
