// Acceso a datos de Eventos por el LADO DEL SERVIDOR — para el layout de /eventos,
// las fichas individuales /eventos/[slug] y el sitemap.
// La interacción y estado de cliente siguen en /eventos/page.tsx y /eventos/agenda/page.tsx.

import { supabase } from '@/lib/supabase';
import { hoyLima } from '@/lib/fechaLima';
import { parseEventoRow, claveFechaEvento, slugEvento, type Evento } from '@/lib/eventos';

export { slugEvento };

const MESES_MAP: Record<string, string> = {
  ENE: '01', FEB: '02', MAR: '03', ABR: '04', MAY: '05', JUN: '06',
  JUL: '07', AGO: '08', SEP: '09', OCT: '10', NOV: '11', DIC: '12',
};

/**
 * Resuelve una fecha ISO (YYYY-MM-DD) para Schema.org Event.
 * Si tiene fecha directa de BD la usa; de lo contrario calcula con día y mes.
 */
export function resolverFechaISO(e: Evento): string | null {
  if (e.fecha && /^\d{4}-\d{2}-\d{2}$/.test(e.fecha)) {
    return e.fecha;
  }
  const diaNum = parseInt(e.dia, 10);
  const mesKey = (e.mes || '').toUpperCase().slice(0, 3);
  const mesNum = MESES_MAP[mesKey];
  if (!diaNum || !mesNum) return null;

  const hoy = new Date();
  const anioActual = hoy.getFullYear();
  const diaStr = String(diaNum).padStart(2, '0');
  const fechaEsteAnio = `${anioActual}-${mesNum}-${diaStr}`;
  const hoyStr = `${anioActual}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;

  return fechaEsteAnio >= hoyStr ? fechaEsteAnio : `${anioActual + 1}-${mesNum}-${diaStr}`;
}

/**
 * Obtiene todos los eventos activos y no vencidos desde Supabase en el servidor.
 */
export async function getEventosActivos(): Promise<Evento[]> {
  const hoy = hoyLima();
  const cols = 'id,titulo,categoria,descripcion,lugar,dia,mes,fecha,precio,organiza,img,destacado,orden,reservable,aforo';
  const consulta = (extra: string) =>
    supabase
      .from('events')
      .select(cols + extra)
      .eq('status', 'activo')
      .or(`fecha.is.null,fecha.gte.${hoy}`)
      .order('fecha', { ascending: true, nullsFirst: false })
      .order('orden', { ascending: true })
      .order('created_at', { ascending: true });

  let { data, error } = await consulta(',link_entradas,link_post_original');
  if (error) ({ data, error } = await consulta(',link_entradas'));
  if (error) ({ data, error } = await consulta(''));
  if (error || !data) return [];

  return (data as unknown as Record<string, unknown>[])
    .map(parseEventoRow)
    .sort((a, b) => claveFechaEvento(a).localeCompare(claveFechaEvento(b)));
}

/** El evento cuyo slug generado coincide con `slug`, o null. */
export async function getEventoPorSlug(slug: string): Promise<Evento | null> {
  const activos = await getEventosActivos();
  return activos.find((e) => slugEvento(e) === slug) ?? null;
}
