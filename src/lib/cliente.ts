// Datos del cliente que pide en una carta (nombre, celular y dirección), recordados en su propio celular
// y sincronizados con los datos del perfil (`boga_cliente_datos`) para no volver a escribirlos.

const CLAVE = 'boga_cliente';
const CLAVE_PERFIL = 'boga_cliente_datos';

export interface DatosCliente {
  nombre: string;
  telefono: string;
  direccion?: string;
}

/**
 * Deja solo los 9 dígitos de un celular peruano (acepta +51, espacios y guiones).
 * Devuelve null si no parece un celular (debe empezar con 9 y tener 9 dígitos).
 */
export function normalizarCelular(texto: string): string | null {
  let d = (texto || '').replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('51')) d = d.slice(2);
  return /^9\d{8}$/.test(d) ? d : null;
}

/** Lo último que escribió este cliente en cualquier carta de Boga o en su perfil. */
export function leerCliente(): DatosCliente | null {
  try {
    const raw1 = localStorage.getItem(CLAVE);
    const raw2 = localStorage.getItem(CLAVE_PERFIL);
    const v1 = raw1 ? JSON.parse(raw1) : null;
    const v2 = raw2 ? JSON.parse(raw2) : null;

    const nombre = String(v1?.nombre || v2?.nombre || '').trim();
    const telefono = String(v1?.telefono || v2?.telefono || '').trim();
    const direccion = String(v1?.direccion || v2?.direccion || '').trim() || undefined;

    if (!nombre && !telefono && !direccion) return null;
    return { nombre, telefono, ...(direccion ? { direccion } : {}) };
  } catch {
    return null;
  }
}

export function guardarCliente(datos: DatosCliente): void {
  try {
    const limpio: DatosCliente = {
      nombre: datos.nombre.trim(),
      telefono: datos.telefono.trim(),
      ...(datos.direccion?.trim() ? { direccion: datos.direccion.trim() } : {}),
    };
    localStorage.setItem(CLAVE, JSON.stringify(limpio));

    // Sincroniza también con los datos del perfil para que todo el sitio use la misma info
    const prevRaw = localStorage.getItem(CLAVE_PERFIL);
    const prev = prevRaw ? JSON.parse(prevRaw) : {};
    localStorage.setItem(
      CLAVE_PERFIL,
      JSON.stringify({
        ...prev,
        nombre: limpio.nombre || prev?.nombre || '',
        telefono: limpio.telefono || prev?.telefono || '',
        direccion: limpio.direccion ?? prev?.direccion ?? '',
      })
    );
  } catch { /* navegador sin almacenamiento: no pasa nada */ }
}
