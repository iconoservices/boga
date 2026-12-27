import type { Metadata } from 'next';

const TITULO = 'Edición Especial: May Yushin · Mitos y Leyendas de la Selva';
const DESC =
  'Revista digital de colección de De la Selva (BogaHub): El Chullachaqui, El Tunche, La Yacumama, La Sachamama, El Bufeo Colorado, La Ayaymama, La Runamula, El Mapinguari, El Motelo Mama y los lugares sagrados de Ucayali.';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://bogahub.app';

export const metadata: Metadata = {
  title: TITULO,
  description: DESC,
  keywords: [
    'mitos y leyendas de la selva',
    'mitos de Pucallpa',
    'Chullachaqui',
    'El Tunche',
    'La Yacumama',
    'La Sachamama',
    'Bufeo Colorado',
    'Ayaymama',
    'Runamula',
    'Mapinguari',
    'Motelo Mama',
    'revista De la Selva',
    'BogaHub',
  ],
  alternates: { canonical: '/revista/mitos-y-leyendas' },
  openGraph: {
    type: 'article',
    locale: 'es_PE',
    url: '/revista/mitos-y-leyendas',
    siteName: 'BogaHub · Revista De la Selva',
    title: `${TITULO} · BogaHub`,
    description: DESC,
    images: [
      {
        url: `${SITE_URL}/edicion-mitos/portada.jpg`,
        width: 900,
        height: 1200,
        alt: TITULO,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${TITULO} · BogaHub`,
    description: DESC,
    images: [`${SITE_URL}/edicion-mitos/portada.jpg`],
  },
};

export default function MitosEdicionLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
