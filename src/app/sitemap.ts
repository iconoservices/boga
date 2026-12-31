import type { MetadataRoute } from 'next';
import { fechaISO } from '@/lib/revista';
import { getNotasPublicadas } from '@/lib/revista.data';
import { supabase } from '@/lib/supabase';
import { getEmpleosActivos, slugEmpleo } from '@/lib/chamba.data';
import { getEventosActivos, slugEvento } from '@/lib/eventos.data';
import { PRODUCTOS_MOSTRADOR } from '@/lib/productos';
import { RUTAS_PLANTILLA, slugCategoria } from '@/lib/rutasTienda';
import { CAPITULOS_MITOS } from '@/lib/mitosEdicion';
import { SECCIONES_GUIA } from '@/lib/guiaEdicion';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://bogahub.app';

// Los buscadores leen el sitemap cada pocos días, no cada 5 minutos.
// 24 h evita generar el XML completo (con todos los productos y tiendas) innecesariamente.
export const revalidate = 86400;

// Rutas fijas indexables. Las tiendas dinámicas (/[slug]) se agregan mas
// abajo, leyendo los slugs activos de Supabase.
const ROUTES: { path: string; changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']; priority: number }[] = [
  { path: '/', changeFrequency: 'daily', priority: 1 },
  { path: '/market', changeFrequency: 'daily', priority: 0.9 },
  { path: '/productos', changeFrequency: 'monthly', priority: 0.5 },
  { path: '/pension', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/explore', changeFrequency: 'daily', priority: 0.7 },
  { path: '/eventos', changeFrequency: 'daily', priority: 0.8 },
  { path: '/revista', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/revista/guia-2025', changeFrequency: 'weekly', priority: 0.9 },
  { path: '/revista/mitos-y-leyendas', changeFrequency: 'monthly', priority: 0.9 },
  // { path: '/sorteos',       changeFrequency: 'weekly',  priority: 0.7 },
  { path: '/trabajos', changeFrequency: 'weekly', priority: 0.7 },
  // { path: '/transporte',   changeFrequency: 'weekly',  priority: 0.7 },
  { path: '/inmuebles', changeFrequency: 'daily', priority: 0.8 },
  { path: '/viajes', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/viajes/vuelos', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/promotions', changeFrequency: 'daily', priority: 0.6 },
  { path: '/negocios', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/emergencias', changeFrequency: 'monthly', priority: 0.8 },
  // /vende-con-boga redirige a /negocios#registro — no va en el sitemap.
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const rutasFijas: MetadataRoute.Sitemap = ROUTES.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));

  // Cada artículo publicado de la Revista como URL propia e indexable.
  const publicadas = await getNotasPublicadas();
  const notas: MetadataRoute.Sitemap = publicadas.map((n) => ({
    url: `${SITE_URL}/revista/${n.slug}`,
    lastModified: new Date(fechaISO(n.fecha)),
    changeFrequency: 'monthly',
    priority: 0.6,
  }));

  // Cada tienda activa como URL propia e indexable (antes solo se descubrían
  // por los links internos de /market y /explore, nunca por el sitemap).
  const { data: activeStores } = await supabase.from('stores').select('slug,subdominio_activo,template,categories').eq('status', 'active');
  const tiendas: MetadataRoute.Sitemap = (activeStores ?? []).map((s) => ({
    // Una tienda con subdominio propio activo se lista en su propia dirección (es la oficial: ver canonical)
    url: s.subdominio_activo ? `https://${s.slug}.${new URL(SITE_URL).host}` : `${SITE_URL}/${s.slug}`,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  // Las pestañas con dirección propia (/<tienda>/servicios, /obras, /nosotros…), solo las que se indexan (el carrito no).
  const secciones: MetadataRoute.Sitemap = (activeStores ?? []).flatMap((s) =>
    Object.entries(RUTAS_PLANTILLA[s.template ?? '']?.secciones ?? {})
      .filter(([, def]) => def.indexar !== false)
      .map(([id]) => ({
        url: s.subdominio_activo ? `https://${s.slug}.${new URL(SITE_URL).host}/${s.slug}/${id}` : `${SITE_URL}/${s.slug}/${id}`,
        changeFrequency: 'weekly' as const,
        priority: 0.6,
      })),
  );

  // Cada producto disponible, en su página propia (/<tienda>/producto/<id>).
  const tiendaPorSlug = new Map((activeStores ?? []).map((t) => [t.slug, t]));
  // Con sus fotos (`image`, `images`): Google Imágenes las descubre desde el sitemap. Si la columna de galería aún no existe, se piden solo las principales.
  let { data: productosActivos, error: errProductos } = await supabase
    .from('products')
    .select('id,store,category,image,images')
    .neq('status', 'Inactivo')
    .neq('status', 'Agotado');
  if (errProductos) ({ data: productosActivos } = await supabase.from('products').select('id,store,category,image').neq('status', 'Inactivo').neq('status', 'Agotado') as any);

  // Rutas por categoría para tiendas Delva (p. ej. /delva/relojes, /delva/lentes, /delva/tecnologia).
  const categoriasDelva: MetadataRoute.Sitemap = (activeStores ?? [])
    .filter((s) => s.template === 'delva')
    .flatMap((s) => {
      const slugs = new Set<string>();
      for (const c of Array.isArray((s as { categories?: unknown }).categories) ? ((s as { categories: { href?: string; name?: string }[] }).categories) : []) {
        const sl = slugCategoria(c?.href || c?.name || '');
        if (sl) slugs.add(sl);
      }
      for (const pr of productosActivos ?? []) {
        if (pr.store === s.slug && (pr as { category?: string }).category) {
          const sl = slugCategoria((pr as { category: string }).category);
          if (sl) slugs.add(sl);
        }
      }
      return Array.from(slugs).map((sl) => ({
        url: s.subdominio_activo ? `https://${s.slug}.${new URL(SITE_URL).host}/${s.slug}/${sl}` : `${SITE_URL}/${s.slug}/${sl}`,
        changeFrequency: 'weekly' as const,
        priority: 0.65,
      }));
    });
  const fichasTienda: MetadataRoute.Sitemap = (productosActivos ?? [])
    .filter((pr) => tiendaPorSlug.has(pr.store))
    .map((pr) => {
      const t = tiendaPorSlug.get(pr.store)!;
      return {
        url: t.subdominio_activo
          ? `https://${t.slug}.${new URL(SITE_URL).host}/${t.slug}/producto/${pr.id}`
          : `${SITE_URL}/${t.slug}/producto/${pr.id}`,
        changeFrequency: 'weekly' as const,
        priority: 0.5,
        images: Array.from(new Set([pr.image, ...(Array.isArray((pr as { images?: unknown }).images) ? ((pr as { images: unknown[] }).images) : [])].filter((u): u is string => typeof u === 'string' && /^https?:\/\//.test(u)))).slice(0, 8),
      };
    });

  // Cada aviso de empleo activo, en su propia URL (para que Google los indexe uno por uno).
  const activos = await getEmpleosActivos();
  const empleos: MetadataRoute.Sitemap = activos.map((e) => ({
    url: `${SITE_URL}/trabajos/${slugEmpleo(e)}`,
    changeFrequency: 'weekly',
    priority: 0.5,
  }));

  // Cada evento activo en su propia URL (/eventos/<slug>).
  const eventosActivos = await getEventosActivos();
  const eventos: MetadataRoute.Sitemap = eventosActivos.map((ev) => ({
    url: `${SITE_URL}/eventos/${slugEvento(ev)}`,
    changeFrequency: 'daily',
    priority: 0.7,
  }));

  // Cada ficha de /productos (terrenos, carta digital, tienda…) en su propia URL.
  const fichasProductos: MetadataRoute.Sitemap = PRODUCTOS_MOSTRADOR.map((p) => ({
    url: `${SITE_URL}/productos/${p.slug}`,
    changeFrequency: 'monthly',
    priority: 0.4,
  }));

  // Capítulos de la Edición Especial "May Yushin · Mitos y Leyendas de la Selva"
  // (cada capítulo se indexa en Google como artículo propio y abre el libro directo en esa página).
  const capitulosMitos: MetadataRoute.Sitemap = CAPITULOS_MITOS.map((c) => ({
    url: `${SITE_URL}/revista/mitos-y-leyendas/${c.slug}`,
    changeFrequency: 'monthly',
    priority: 0.8,
    images: [`${SITE_URL}${c.img}`],
  }));

  // Secciones de la Edición #01 "Guía Comercial & Turística de Pucallpa 2026"
  // (cada sección se indexa como artículo propio y abre la revista directo en ese tema).
  const seccionesGuia: MetadataRoute.Sitemap = SECCIONES_GUIA.map((s) => ({
    url: `${SITE_URL}/revista/guia-2025/${s.slug}`,
    changeFrequency: 'monthly',
    priority: 0.85,
    images: [`${SITE_URL}${s.img}`],
  }));

  return [...rutasFijas, ...seccionesGuia, ...capitulosMitos, ...tiendas, ...secciones, ...categoriasDelva, ...fichasTienda, ...notas, ...empleos, ...eventos, ...fichasProductos];
}
