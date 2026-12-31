import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Teléfonos de Emergencia en Pucallpa (Ucayali) · BogaHub',
  description:
    'Números oficiales de emergencia en Pucallpa: Policía (105), Bomberos (116), SAMU (106), Serenazgo de Coronel Portillo, Yarinacocha y Manantay, hospitales, Electro Ucayali y EMAPACOPSA.',
  alternates: { canonical: '/emergencias' },
  openGraph: {
    type: 'website',
    locale: 'es_PE',
    title: 'Teléfonos de Emergencia en Pucallpa · BogaHub',
    description:
      'Directorio rápido de emergencia en Pucallpa: comisarías, serenazgo, bomberos, hospitales, luz y agua en un toque.',
  },
};

export default function EmergenciasLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
