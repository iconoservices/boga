import type { Metadata } from 'next';

// Título y descripción propios para Google. La página es un componente de cliente (no puede exportar
// `metadata`), así que se declaran acá en el layout de la ruta. Sin esto heredaba el título genérico
// del inicio y Google no distinguía esta sección de las demás.
const TITULO = 'Digitaliza tu negocio';
const DESC =
  'Tienda propia con pedidos por WhatsApp, carta digital y, si quieres, tu lugar en el Market de tu ciudad.';
const OG_IMAGE = 'https://fotos.bogahub.app/store-assets/market-banners/1797430495868-pd9x81.webp';

export const metadata: Metadata = {
  title: TITULO,
  description: DESC,
  keywords: ['carta digital', 'tienda online Pucallpa', 'vender por WhatsApp', 'digitalizar negocio'],
  alternates: { canonical: '/negocios' },
  openGraph: {
    type: 'website',
    locale: 'es_PE',
    url: '/negocios',
    siteName: 'BogaHub',
    title: `${TITULO} · BogaHub`,
    description: DESC,
    images: [{ url: OG_IMAGE, width: 1200, height: 675, alt: `${TITULO} · BogaHub` }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${TITULO} · BogaHub`,
    description: DESC,
    images: [OG_IMAGE],
  },
};

export default function NegociosLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
