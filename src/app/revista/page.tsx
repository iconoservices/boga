import type { Metadata } from 'next';
import { permanentRedirect } from 'next/navigation';
import { notaHref } from '@/lib/revista';
import { getNotasPublicadas, getNotaPublicadaById } from '@/lib/revista.data';
import RevistaIndex from './RevistaIndex';
import FacebookFeedEmbed from '@/components/FacebookFeedEmbed';
import { supabase } from '@/lib/supabase';

// Portada de la Revista. Server Component: expone su propia metadata y
// canónica, y redirige los links viejos /revista?nota=<id> a la URL nueva
// del artículo (/revista/<slug>). La UI con estado vive en RevistaIndex.
// Lee de la tabla revista_notas (con fallback a NOTAS_SEED) y revalida cada 5 min;
// al publicar/editar desde /superadmin/revista se fuerza un refresco inmediato.

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'De la Selva · Revista de Pucallpa',
  description:
    'La revista digital de BogaHub: historias, cultura, gastronomía y rutas de Pucallpa y la ' +
    'Amazonía peruana. Notas de Actualidad, Cultura, Vida Social, Naturaleza y más.',
  alternates: { canonical: '/revista' },
  openGraph: {
    type: 'website',
    title: 'De la Selva · Revista de Pucallpa',
    description:
      'Historias, cultura, gastronomía y rutas de Pucallpa y la Amazonía peruana, por BogaHub.',
    url: '/revista',
  },
};

type Props = { searchParams: Promise<{ nota?: string }> };

export default async function RevistaPage({ searchParams }: Props) {
  const { nota } = await searchParams;
  if (nota) {
    const n = await getNotaPublicadaById(nota);
    if (n) permanentRedirect(notaHref(n));
  }
  const [notas, settingsRes] = await Promise.all([
    getNotasPublicadas(),
    supabase
      .from('site_settings')
      .select('clave, valor')
      .in('clave', ['facebook_post_urls', 'revista_banner', 'revista_logo', 'revista_categorias']),
  ]);
  const settingsMap = new Map<string, string>(
    (settingsRes.data ?? []).map((r: { clave: string; valor: unknown }) => [r.clave, String(r.valor ?? '').trim()]),
  );
  const fbUrls = settingsMap.get('facebook_post_urls') ?? '';
  const bannerRevista = settingsMap.get('revista_banner') ?? '';
  const logoRevista = settingsMap.get('revista_logo') ?? '';
  let categoriasExtra: string[] = [];
  try {
    const rawCats = settingsMap.get('revista_categorias');
    if (rawCats) {
      const parsed = JSON.parse(rawCats);
      if (Array.isArray(parsed)) {
        categoriasExtra = parsed.map((c) => String(c || '').trim()).filter(Boolean);
      }
    }
  } catch {}

  return (
    <>
      <RevistaIndex
        notas={notas}
        bannerInicial={bannerRevista}
        logoInicial={logoRevista}
        categoriasExtra={categoriasExtra}
      />
      {fbUrls && (
        <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pb-12">
          <FacebookFeedEmbed postUrls={fbUrls} />
        </div>
      )}
    </>
  );
}
