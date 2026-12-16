// Planes comerciales: la lista que se vende en /negocios y se edita en Cobros → Precios (tabla planes_comerciales).
// PLANES_BASE es el respaldo mientras la tabla no exista o esté vacía, para que la landing nunca quede sin planes.

import type { SupabaseClient } from '@supabase/supabase-js';

export type NivelPlan = 'carta' | 'app' | 'app_google' | null;

export interface PlanComercial {
  id: string;
  orden: number;
  nombre: string;
  etiqueta: string;
  icono: string;
  descripcion: string;
  caracteristicas: string[];
  /** Lo que paga una tienda por este plan en total, por mes. */
  precio_mes: number;
  /** Precio anual opcional (si es null/0, /negocios usa 10 × precio_mes). */
  precio_anual?: number | null;
  /** Precio anual en oferta opcional (antes precio_anual → ahora precio_anual_oferta). */
  precio_anual_oferta?: number | null;
  precio_oferta: number | null;
  oferta_hasta: string | null;
  recomendado: boolean;
  activo: boolean;
  limite_productos: string;
  /** Número máximo de productos que admite el plan (null = sin tope). Lo hace cumplir un trigger en la base. */
  max_productos: number | null;
  pronto: boolean;
  nivel: NivelPlan;
  /** IDs de módulos incluidos en este plan/paquete (seleccionables en Superadmin). */
  modulos_incluidos?: string[];
}

export const PLANES_BASE: PlanComercial[] = [
  {
    id: 'carta', orden: 1, nombre: 'Esencial', etiqueta: 'Huariques y menús', icono: 'storefront',
    descripcion: 'Tu página de pedidos con tu propia dirección (tunegocio.bogahub.app), que tus clientes instalan como app en el celular. Tú vendes y cobras directo — BogaHub no toca tu plata.',
    caracteristicas: ['Catálogo y gestión de pedidos', 'Pedidos directo a tu WhatsApp, sin comisión', 'Tu dirección propia: tunegocio.bogahub.app', 'Tus clientes la instalan como app en el celular', 'Notificaciones push a tus clientes (2 por semana)', 'Promociones y combos con etiqueta especial', 'Funciona en cualquier ciudad'],
    precio_mes: 50, precio_oferta: null, oferta_hasta: null, recomendado: false, activo: true, limite_productos: 'Hasta 100 productos', max_productos: 100, pronto: false, nivel: 'carta',
  },
  {
    id: 'app', orden: 2, nombre: 'Negocio', etiqueta: 'Para tiendas', icono: 'install_mobile',
    descripcion: 'Todo lo de Esencial y, además, espacio para un catálogo más grande: de 101 a 1 000 productos.',
    caracteristicas: ['Todo lo del plan Esencial', 'Catálogo de 101 a 1 000 productos'],
    precio_mes: 100, precio_oferta: null, oferta_hasta: null, recomendado: true, activo: true, limite_productos: 'De 101 a 1 000 productos', max_productos: 1000, pronto: false, nivel: 'app',
  },
  {
    id: 'app_google', orden: 3, nombre: 'Premium', etiqueta: 'Alta capacidad', icono: 'shopping_bag',
    descripcion: 'Todo lo de Negocio y, además, un catálogo grande: de 1 001 a 5 000 productos. Pagas según tu catálogo: S/ 150 hasta 2 000 productos y S/ 50 más por cada 1 000 productos extra.',
    caracteristicas: ['Todo lo del plan Negocio', 'Catálogo de 1 001 a 5 000 productos', 'S/ 50 más al mes por cada 1 000 productos extra (hasta 3 000 → S/ 200, hasta 4 000 → S/ 250…)'],
    precio_mes: 150, precio_oferta: null, oferta_hasta: null, recomendado: false, activo: true, limite_productos: 'De 1 001 a 5 000 productos', max_productos: 5000, pronto: true, nivel: 'app_google',
  },
  {
    id: 'multisede', orden: 4, nombre: 'Multi-sede / Franquicia', etiqueta: 'Empresarial', icono: 'account_tree',
    descripcion: 'Varias sucursales con métricas consolidadas por sede, acceso para gerentes y cajeros y marca blanca incluida.',
    caracteristicas: ['Todo lo del plan Premium', 'Múltiples sucursales', 'Métricas consolidadas por sede', 'Acceso para gerentes y cajeros', 'Marca blanca incluida'],
    precio_mes: 399, precio_oferta: null, oferta_hasta: null, recomendado: false, activo: true, limite_productos: 'Más de 5 000 productos', max_productos: null, pronto: true, nivel: null,
  },
];

/** El precio que rige hoy: la oferta si hay y no venció; si no, el normal. `hoy` en AAAA-MM-DD. */
export const precioVigente = (p: Pick<PlanComercial, 'precio_mes' | 'precio_oferta' | 'oferta_hasta'>, hoy: string) =>
  p.precio_oferta != null && p.precio_oferta > 0 && (!p.oferta_hasta || p.oferta_hasta >= hoy) ? p.precio_oferta : p.precio_mes;

export const enOferta = (p: Pick<PlanComercial, 'precio_mes' | 'precio_oferta' | 'oferta_hasta'>, hoy: string) =>
  precioVigente(p, hoy) < p.precio_mes;

type Fila = Partial<Omit<PlanComercial, 'caracteristicas' | 'precio_mes' | 'precio_anual' | 'precio_anual_oferta' | 'precio_oferta' | 'max_productos' | 'modulos_incluidos'>> & {
  id: string;
  caracteristicas?: unknown;
  modulos_incluidos?: unknown;
  precio_mes?: number | string;
  precio_anual?: number | string | null;
  precio_anual_oferta?: number | string | null;
  precio_oferta?: number | string | null;
  max_productos?: number | string | null;
};

const aPlan = (f: Fila, base?: PlanComercial): PlanComercial => ({
  id: f.id,
  orden: Number(f.orden ?? base?.orden ?? 99),
  nombre: f.nombre ?? base?.nombre ?? f.id,
  etiqueta: f.etiqueta ?? base?.etiqueta ?? '',
  icono: f.icono ?? base?.icono ?? 'storefront',
  descripcion: f.descripcion ?? base?.descripcion ?? '',
  caracteristicas: Array.isArray(f.caracteristicas) ? (f.caracteristicas as unknown[]).map(String) : base?.caracteristicas ?? [],
  precio_mes: Number(f.precio_mes ?? base?.precio_mes ?? 0) || 0,
  precio_anual: f.precio_anual == null || Number(f.precio_anual) <= 0 ? (base?.precio_anual ?? null) : Number(f.precio_anual),
  precio_anual_oferta: f.precio_anual_oferta == null || Number(f.precio_anual_oferta) <= 0 ? (base?.precio_anual_oferta ?? null) : Number(f.precio_anual_oferta),
  precio_oferta: f.precio_oferta == null ? null : Number(f.precio_oferta) || 0,
  oferta_hasta: f.oferta_hasta ?? null,
  recomendado: f.recomendado === true,
  activo: f.activo !== false,
  limite_productos: f.limite_productos ?? base?.limite_productos ?? '',
  max_productos: f.max_productos == null ? (base?.max_productos ?? null) : Number(f.max_productos),
  pronto: f.pronto === true,
  nivel: (f.nivel ?? base?.nivel ?? null) as NivelPlan,
  modulos_incluidos: Array.isArray(f.modulos_incluidos) ? (f.modulos_incluidos as unknown[]).map(String) : base?.modulos_incluidos ?? [],
});

/** Lee los planes de la base. Si la tabla no existe o está vacía, devuelve los de respaldo (`deDb: false`). */
export async function cargarPlanes(db: SupabaseClient): Promise<{ planes: PlanComercial[]; deDb: boolean }> {
  const { data, error } = await db.from('planes_comerciales').select('*').order('orden');
  if (error || !data || data.length === 0) return { planes: PLANES_BASE, deDb: false };
  return { planes: (data as Fila[]).map((f) => aPlan(f, PLANES_BASE.find((b) => b.id === f.id))), deDb: true };
}

/** Plan que le corresponde a una tienda según su alcance (igual que el panel y el trigger de la base). */
export function planDeTienda(t: { modulos?: { google?: boolean } | null; subdominio_activo?: boolean | null; plan?: string | null }, planes: PlanComercial[]): PlanComercial | undefined {
  const nivel: NivelPlan = t.plan === 'carta' || t.plan === 'app' || t.plan === 'app_google' ? t.plan : t.subdominio_activo ? 'app' : 'carta';
  return planes.find((p) => p.nivel === nivel);
}

export type FilaPrecioRaw = {
  clave: string;
  monto: number;
  periodo?: string | null;
  monto_anual?: number | null;
  monto_oferta?: number | null;
  oferta_hasta?: string | null;
  nombre?: string | null;
  ayuda?: string | null;
  por?: string | null;
};

/** Carga en una sola tanda planes + plan_precios (anual, ofertas, módulos y vista por defecto) sin race conditions. */
export async function cargarDatosNegocios(db: SupabaseClient): Promise<{
  planes: PlanComercial[];
  vistaAnualDefault: boolean;
  filasPrecios: FilaPrecioRaw[];
  deDb: boolean;
}> {
  const [resPlanes, resPreciosInicial] = await Promise.all([
    cargarPlanes(db),
    db.from('plan_precios').select('clave,monto,periodo,monto_anual,monto_oferta,oferta_hasta,nombre,ayuda,por'),
  ]);
  let resPrecios = resPreciosInicial;
  if (resPrecios.error) {
    resPrecios = (await db.from('plan_precios').select('clave,monto')) as unknown as typeof resPreciosInicial;
  }
  const filasPrecios = (!resPrecios.error && resPrecios.data ? resPrecios.data : []) as unknown as FilaPrecioRaw[];
  const porClave = Object.fromEntries(filasPrecios.map((f) => [f.clave, f]));

  const vistaAnualDefault = Number(porClave['config:vista_anual_default']?.monto ?? 0) === 1;

  const planes = resPlanes.planes.map((p) => {
    const ex = porClave[`plan_anual:${p.id}`];
    if (!ex) return p;
    let mods = p.modulos_incluidos ?? [];
    if (mods.length === 0 && ex.ayuda) {
      try {
        const parsed = JSON.parse(ex.ayuda);
        if (Array.isArray(parsed)) mods = parsed.map(String);
      } catch {}
    }
    return {
      ...p,
      precio_anual: p.precio_anual ?? (Number(ex.monto) > 0 ? Number(ex.monto) : null),
      precio_anual_oferta: p.precio_anual_oferta ?? (ex.monto_oferta != null && Number(ex.monto_oferta) > 0 ? Number(ex.monto_oferta) : null),
      modulos_incluidos: mods,
    };
  });

  return { planes, vistaAnualDefault, filasPrecios, deDb: resPlanes.deDb };
}
