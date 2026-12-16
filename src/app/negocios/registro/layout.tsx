import type { Metadata } from 'next';

const OG_IMAGE = 'https://fotos.bogahub.app/store-assets/market-banners/1797430495868-pd9x81.webp';

// El layout de /negocios declara su propia canónica; sin este, el formulario de registro heredaría
// "/negocios" y Google lo tomaría por copia de la landing.
export const metadata: Metadata = {
  title: 'Registra tu negocio en BogaHub',
  description: 'Cuéntanos de tu negocio en 2 minutos y armamos tu tienda propia con pedidos por WhatsApp.',
  alternates: { canonical: '/negocios/registro' },
  openGraph: {
    type: 'website',
    locale: 'es_PE',
    url: '/negocios/registro',
    siteName: 'BogaHub',
    title: 'Registra tu negocio en BogaHub',
    images: [{ url: OG_IMAGE, width: 1200, height: 675, alt: 'Registra tu negocio en BogaHub' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Registra tu negocio en BogaHub',
    description: 'Cuéntanos de tu negocio en 2 minutos y armamos tu tienda propia con pedidos por WhatsApp.',
    images: [OG_IMAGE],
  },
};

export default function RegistroNegocioLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
