import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { cache } from 'react';
import StoreRenderer from '../StoreRenderer';
import { getDynamicStore } from '../cargarTienda';
import { RUTAS_PLANTILLA, seccionDe, slugCategoria, type SeccionRuta } from '@/lib/rutasTienda';
import { supabase } from '@/lib/supabase';
import type { StoreConfig } from '@/lib/stores.config';

// Una pestaña o categoría de la tienda con dirección propia: /<tienda>/tienda, /<tienda>/relojes, /<tienda>/lentes…
// Abre la MISMA tienda (misma plantilla que /<tienda>) ya posicionada en esa pestaña o categoría.

export const dynamic = 'force-dynamic';

type Params = { slug: string; seccion: string };

type SeccionResuelta =
  | { tipo: 'tab'; tab: string; def: SeccionRuta }
  | { tipo: 'categoria'; tab: string; categoryId: string; def: SeccionRuta };

const resolverSeccion = cache(async (store: StoreConfig, seccion: string): Promise<SeccionResuelta | null> => {
  const def = seccionDe(store.template, seccion);
  if (def) return { tipo: 'tab', tab: seccion, def };

  // Categorías con ruta propia (p. ej. /delva/relojes, /kinggorilla/ropa, /kinggorilla/calzado).
  if (store.template !== 'delva' && store.template !== 'coleccion') return null;

  const objetivo = slugCategoria(seccion);
  if (!objetivo) return null;

  const tabCategoria = store.template === 'coleccion'
    ? 'catalogo'
    : (RUTAS_PLANTILLA[store.template]?.inicial ?? 'home');

  const catConfig = (store.categories ?? []).find(
    (c) => slugCategoria(c.href || c.name) === objetivo || slugCategoria(c.name) === objetivo,
  );
  if (catConfig) {
    return {
      tipo: 'categoria',
      tab: tabCategoria,
      categoryId: catConfig.href || catConfig.name,
      def: { titulo: catConfig.name },
    };
  }

  // Respaldo: categorías creadas directamente en los productos de la tienda en Supabase.
  const { data: rows } = await supabase
    .from('products')
    .select('category')
    .eq('store', store.slug)
    .neq('status', 'Inactivo');

  const matchProd = (rows ?? []).find((r: { category?: string | null }) => slugCategoria(r.category || '') === objetivo);
  if (matchProd?.category) {
    const label = matchProd.category.trim();
    return {
      tipo: 'categoria',
      tab: tabCategoria,
      categoryId: objetivo,
      def: { titulo: label },
    };
  }

  return null;
});

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug, seccion } = await params;
  const store = await getDynamicStore(slug);
  const res = store ? await resolverSeccion(store, seccion) : null;
  if (!store || !res) return { title: 'Página no encontrada' };
  const { def } = res;

  const descripcion = store.tagline
    ? `${def.titulo} de ${store.name}: ${store.tagline}`
    : `${def.titulo} de ${store.name} en Pucallpa.`;
  return {
    title: `${def.titulo} · ${store.name} en Pucallpa`,
    description: descripcion,
    // Igual que la tienda: con subdominio propio activo, la dirección oficial es la del subdominio.
    alternates: {
      canonical: store.subdominioActivo
        ? `https://${slug}.${new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://bogahub.app').host}/${slug}/${seccion}`
        : `/${slug}/${seccion}`,
    },
    ...(def.indexar === false ? { robots: { index: false, follow: true } } : {}),
    openGraph: { title: `${def.titulo} · ${store.name}`, description: descripcion, images: [{ url: store.heroImage }] },
    twitter: { card: 'summary_large_image', title: `${def.titulo} · ${store.name}`, description: descripcion, images: [store.heroImage] },
  };
}

export default async function SeccionTiendaPage({ params }: { params: Promise<Params> }) {
  const { slug, seccion } = await params;
  const store = await getDynamicStore(slug);
  const res = store ? await resolverSeccion(store, seccion) : null;
  if (!store || !res) notFound();
  return (
    <StoreRenderer
      store={store}
      initialTab={res.tab}
      initialCategory={res.tipo === 'categoria' ? res.categoryId : undefined}
    />
  );
}
