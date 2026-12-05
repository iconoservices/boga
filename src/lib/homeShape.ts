// Datos del Inicio "/" ya masticados para pintar (sin lógica de red). Los usa el servidor
// (src/lib/homeData.ts, que los deja dentro del HTML) y el cliente (HomeClient), que solo vuelve
// a pedir una sección si el servidor no pudo leerla. Así la misma transformación vive en un sitio.

/* eslint-disable @typescript-eslint/no-explicit-any */

import type { NotaCard } from '@/lib/revista';
import { slugEvento, type Evento } from '@/lib/eventos';
import type { Lugar } from '@/lib/lugares';
import type { Empleo, Oficio } from '@/lib/chamba';
import type { RutaViaje } from '@/lib/viajes';
import type { Aviso } from '@/lib/alquileres';
import type { AvisoVenta } from '@/lib/ventas';
import type { Sorteo } from '@/lib/sorteos';

export type BannerEstilo = 'center' | 'bottom';

export type HomeSlide = {
  kicker: string;
  title: string;
  sub?: string;
  href: string;
  img: string;
  portrait?: string;
  pura?: boolean;
  esEvento?: boolean;
};
export type NotaHome = Pick<NotaCard, 'slug' | 'kicker' | 'titulo' | 'img'>;
export type QueHacerItem = {
  id: string;
  title: string;
  img: string;
  tag: string;
  meta: string;
  dia?: string;
  mes?: string;
  lugar?: string;
  href?: string;
};
export type EmpleoHome = { id: string; puesto: string; negocio: string; zona: string; tipo: string; pago: string; img: string; subido: string };
export type OficioHome = { id: string; nombre: string; oficio: string; zona: string; img: string };
export type ViajeHome = { id: string; titulo: string; medio: string; tiempo: string; precio: string; icon: string };
export type InmuebleHome = { id: string; titulo: string; zona: string; precio: string; tag: string; img: string };
export type ProductoHome = { id: string; name: string; price: number; priceAnterior?: number; image: string; storeSlug: string; storeName: string; storeExternalUrl?: string };
export type TiendaComida = { slug: string; name: string; tagline: string; logo: string; externalUrl?: string; productos: { id: string; name: string; price: number; priceAnterior?: number; image: string }[] };

/** Cada bloque del Inicio que se lee por separado; si uno falla en el servidor, el cliente lo pide él solo. */
export type SeccionHome = 'revista' | 'promos' | 'agenda' | 'chamba' | 'sorteos' | 'viajes' | 'inmuebles' | 'catalogo';

export type HomeData = {
  notas: NotaHome[];
  promos: HomeSlide[];
  bannerStyle: BannerEstilo;
  queHacer: QueHacerItem[];
  empleos: EmpleoHome[];
  oficios: OficioHome[];
  sorteos: Sorteo[];
  viajes: ViajeHome[];
  inmuebles: InmuebleHome[];
  productos: ProductoHome[];
  tiendasComida: TiendaComida[];
  fallidas: SeccionHome[];
};

export const HOME_VACIO: HomeData = {
  notas: [], promos: [], bannerStyle: 'bottom', queHacer: [], empleos: [], oficios: [], sorteos: [],
  viajes: [], inmuebles: [], productos: [], tiendasComida: [], fallidas: [],
};

export function armarNotas(notas: NotaCard[]): NotaHome[] {
  return notas.slice(0, 8).map((n) => ({ slug: n.slug, kicker: n.kicker, titulo: n.titulo, img: n.img }));
}

export function armarPromos(banners: any[]): HomeSlide[] {
  return banners.map((b) => {
    const conTexto = b.show_text !== false && (b.tag || b.title1 || b.title2 || b.sub);
    const esEvento =
      (b.link && (b.link === '/eventos' || b.link.startsWith('/eventos'))) ||
      (b.tag && /pr[oó]ximo evento/i.test(b.tag)) ||
      (b.id && String(b.id).startsWith('auto-event-'));

    const rawLink = typeof b.link === 'string' ? b.link.trim() : '';

    return {
      kicker: conTexto ? (b.tag || 'Promo') : '',
      title: conTexto ? [b.title1, b.title2].filter(Boolean).join(' ') : '',
      sub: b.sub || '',
      href: rawLink || (esEvento ? '/eventos' : ''),
      img: b.image,
      pura: !conTexto && !esEvento,
      esEvento: !!esEvento,
    };
  });
}

function formatoPrecioEvento(precio?: string): string {
  const limpio = (precio || '').trim();
  if (!limpio) return 'Por confirmar';
  if (/^desde\b/i.test(limpio) || !/\d/.test(limpio)) return limpio;
  return `Desde ${limpio}`;
}

// "Qué hacer en Pucallpa hoy": la agenda (events) y los lugares para visitar (lugares) en una sola tira.
export function armarQueHacer(eventos: Evento[], lugares: Lugar[]): QueHacerItem[] {
  return [
    ...eventos.slice(0, 4).map((e) => ({
      id: e.id,
      title: e.titulo,
      img: e.img,
      tag: [e.dia, e.mes].filter(Boolean).join(' ') || 'Evento',
      meta: formatoPrecioEvento(e.precio),
      dia: e.dia,
      mes: e.mes,
      lugar: e.lugar,
      href: `/eventos/${slugEvento(e)}`,
    })),
    ...lugares.slice(0, 4).map((l) => ({
      id: l.id,
      title: l.nombre,
      img: l.img,
      tag: l.tag || 'Para visitar',
      meta: 'Para visitar',
      href: '/eventos',
    })),
  ];
}

export function armarChamba(empleos: Empleo[], oficios: Oficio[]): { empleos: EmpleoHome[]; oficios: OficioHome[] } {
  return {
    empleos: empleos.slice(0, 8).map((e) => ({
      id: e.id, puesto: e.puesto, negocio: e.negocio || '', zona: e.zona || '', tipo: e.tipo || '', pago: e.pago || '',
      img: e.img || '', subido: e.subido || '',
    })),
    oficios: oficios.slice(0, 6).map((o) => ({ id: o.id, nombre: o.nombre, oficio: o.oficio, zona: o.zona, img: o.img })),
  };
}

export function armarViajes(rows: RutaViaje[]): ViajeHome[] {
  const nombreMedio = { fluvial: 'Fluvial', terrestre: 'Terrestre', aereo: 'Aéreo' } as const;
  return rows.slice(0, 6).map((r) => ({
    id: r.id, titulo: r.destino, medio: nombreMedio[r.medio], tiempo: r.duracion,
    precio: r.precio || 'Consultar', icon: r.icon,
  }));
}

export function armarInmuebles(alq: Aviso[], vta: AvisoVenta[]): InmuebleHome[] {
  const precio = (n: number, moneda: string) =>
    n > 0 ? `${moneda === 'USD' ? '$' : 'S/'} ${n.toLocaleString('es-PE')}` : 'Consultar';
  return [
    ...alq.slice(0, 4).map((a) => ({
      id: `alq-${a.id}`, titulo: a.titulo, zona: a.zona,
      precio: precio(a.precio, 'PEN'), tag: a.tipo === 'Pensión' ? 'Hotel' : a.tipo,
      img: a.img || '',
    })),
    ...vta.slice(0, 2).map((v) => ({
      id: `vta-${v.id}`, titulo: v.titulo, zona: v.zona,
      precio: precio(v.precio, v.moneda), tag: 'Venta',
      img: v.img || '',
    })),
  ];
}

// Mezclador SOLO para el cliente (navegador): nunca debe ejecutarse en el servidor durante
// la generación de páginas ISR/SSG porque Math.random() produce un resultado distinto cada vez,
// lo que hace que Vercel detecte el HTML como «cambiado» y escriba en disco cada regeneración.
export const clientMezclar = <T,>(a: T[]): T[] => [...a].sort(() => Math.random() - 0.5);

// Mezclador DETERMINISTA para el servidor: ordena por un hash del id (o del nombre si no hay id)
// para que, con los mismos datos de Supabase, el HTML de salida sea siempre idéntico.
// Así Vercel no gasta Write Units si nada en la base de datos cambió.
function hashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h;
}
function mezclarDeterminista<T>(a: T[]): T[] {
  return [...a].sort((x, y) => hashCode(String((x as any)?.id ?? (Array.isArray(x) ? (x[0] as any)?.id : x))) - hashCode(String((y as any)?.id ?? (Array.isArray(y) ? (y[0] as any)?.id : y))));
}

export type HomeMarketConfig = {
  tiendasPrioritarias?: string[]; // Slugs de tiendas que van primero (ej. ['delva'])
  tiendasOcultas?: string[];      // Slugs de tiendas desactivadas en esta fila
  productosOcultos?: string[];    // IDs de productos específicos desactivados en esta fila
};

// "Lo que se pide en Market" (productos de TODAS las categorías, con soporte para tiendas prioritarias
// como Delva primero, exclusiones de tiendas o productos y rondas deterministas para variedad)
// y "Tiendas de comida" (solo rubro comida/bebida, con su logo).
export function armarCatalogoHome(
  dbStores: any[],
  dbProducts: any[],
  config?: HomeMarketConfig | null
): { productos: ProductoHome[]; tiendasComida: TiendaComida[] } {
  const tiendasPorSlug: Record<string, any> = {};
  (dbStores || []).forEach((s) => { tiendasPorSlug[s.slug] = s; });

  const tiendasOcultasSet = new Set((config?.tiendasOcultas || []).map((s) => s.toLowerCase()));
  const productosOcultosSet = new Set((config?.productosOcultos || []).map(String));
  // Si en el panel de Superadmin se configuró la lista (incluso vacía []), se respeta.
  // Solo si no existe configuración alguna, arranca con 'delva' por defecto.
  const prioritarias = Array.isArray(config?.tiendasPrioritarias)
    ? config.tiendasPrioritarias.map((s) => s.toLowerCase())
    : ['delva'];

  const items: ProductoHome[] = (dbProducts || [])
    .filter((p) => {
      if (!tiendasPorSlug[p.store] || !p.image) return false;
      if (tiendasOcultasSet.has(p.store.toLowerCase())) return false;
      if (productosOcultosSet.has(String(p.id))) return false;
      return true;
    })
    .map((p) => ({
      id: p.id,
      name: p.name,
      price: Number(p.price) || 0,
      priceAnterior: Number(p.price_anterior) > 0 ? Number(p.price_anterior) : undefined,
      image: p.image,
      storeSlug: p.store,
      storeName: tiendasPorSlug[p.store]?.name || p.store,
      storeExternalUrl: tiendasPorSlug[p.store]?.external_url || undefined,
    }));

  // Repartir en rondas con orden determinista, colocando primero los productos de las tiendas prioritarias
  const porTienda: Record<string, ProductoHome[]> = {};
  mezclarDeterminista(items).forEach((it) => { (porTienda[it.storeSlug] ||= []).push(it); });

  const productos: ProductoHome[] = [];

  // 1. Las tiendas con favoritismo/prioridad (ej. Delva) ponen sus primeros productos al inicio de la fila
  for (const slugP of prioritarias) {
    const matchingKey = Object.keys(porTienda).find((k) => k.toLowerCase() === slugP);
    if (matchingKey && porTienda[matchingKey]?.length) {
      // Tomamos hasta 2 productos destacados de la tienda prioritaria para abrir la fila
      const destacados = porTienda[matchingKey].splice(0, 2);
      for (const p of destacados) {
        if (productos.length < 12) productos.push(p);
      }
    }
  }

  // 2. El resto se reparte en rondas equitativas (round-robin)
  // Primero las tiendas prioritarias si aún tienen productos restantes, luego el resto ordenado determinista
  const colasRestantesPrioritarias: ProductoHome[][] = [];
  const otrasTiendasMap: Record<string, ProductoHome[]> = { ...porTienda };
  for (const slugP of prioritarias) {
    const matchingKey = Object.keys(otrasTiendasMap).find((k) => k.toLowerCase() === slugP);
    if (matchingKey && otrasTiendasMap[matchingKey]?.length) {
      colasRestantesPrioritarias.push(otrasTiendasMap[matchingKey]);
      delete otrasTiendasMap[matchingKey];
    }
  }
  const otrasColas = mezclarDeterminista(Object.values(otrasTiendasMap).filter((arr) => arr.length > 0));
  const colas = [...colasRestantesPrioritarias, ...otrasColas];

  while (productos.length < 12 && colas.some((c) => c.length)) {
    for (const c of colas) {
      const it = c.shift();
      if (it && productos.length < 12) productos.push(it);
    }
  }

  const esComida = (cat: string) => {
    const c = cat.toLowerCase();
    if (/rack|soporte|tecnolog|electr|mueble|ropa|moda|calzado|ferreter|construc|inmueble|alquiler|hogar/.test(c)) return false;
    return /restaurante|gastronom|comida|pizz|poller|pollo|caf[eé]|helad|bebida|panader|pasteler|jugo|hamburg|chifa|parrilla|cevicher|marisquer|snack|bodega|minimarket/.test(c);
  };
  const tiendasComida: TiendaComida[] = (dbStores || [])
    .filter((st) => esComida(st.marketplace_category || ''))
    .map((st) => ({
      slug: st.slug,
      name: st.name,
      tagline: st.tagline || st.marketplace_category || '',
      logo: st.logo_image || '',
      externalUrl: st.external_url || undefined,
      // En el servidor: orden determinista (sin Math.random). El cliente puede reordenar con clientMezclar si quiere variedad visual.
      productos: mezclarDeterminista((dbProducts || []).filter((p) => p.store === st.slug && p.image))
        .slice(0, 3)
        .map((p) => ({ id: p.id, name: p.name, price: Number(p.price) || 0, priceAnterior: Number(p.price_anterior) > 0 ? Number(p.price_anterior) : undefined, image: p.image })),
    }))
    .filter((t) => t.productos.length > 0);

  return { productos, tiendasComida };
}
