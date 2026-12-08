import type { Metadata } from 'next';
import { supabase } from '@/lib/supabase';
import CatalogoAfiliadoClient from './CatalogoAfiliadoClient';

type PageProps = {
  params: Promise<{ ref: string }>;
  searchParams: Promise<{ p?: string }>;
};

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { ref } = await params;
  const { p: productId } = await searchParams;
  const refClean = decodeURIComponent(ref || '').trim();

  if (productId) {
    const { data: prod } = await supabase
      .from('products')
      .select('id,name,description,price,image,store')
      .eq('id', productId)
      .maybeSingle();

    if (prod) {
      const { data: tienda } = prod.store
        ? await supabase.from('stores').select('name').eq('slug', prod.store).maybeSingle()
        : { data: null };

      const precio = Number(prod.price) || 0;
      const tiendaNombre = tienda?.name || prod.store || 'Boga Market';
      const title = `${prod.name} · S/ ${precio.toFixed(2)} | ${tiendaNombre}`;
      const rawDesc = String(prod.description || '').replace(/\[afiliado:[^\]]*\]/gi, '').trim();
      const description = (rawDesc || `Pide ${prod.name} en ${tiendaNombre} con entrega rápida en Pucallpa.`).slice(0, 180);

      return {
        title,
        description,
        openGraph: {
          title,
          description,
          type: 'website',
          images: prod.image ? [{ url: prod.image, alt: prod.name }] : undefined,
        },
        twitter: {
          card: 'summary_large_image',
          title,
          description,
          images: prod.image ? [prod.image] : undefined,
        },
      };
    }
  }

  const title = `Catálogo Recomendado${refClean ? ` · #${refClean}` : ''} | Boga Market`;
  const description = 'Descubre productos seleccionados de tiendas verificadas en Pucallpa y pide directo por WhatsApp.';

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default function CatalogoAfiliadoPage() {
  return <CatalogoAfiliadoClient />;
}
