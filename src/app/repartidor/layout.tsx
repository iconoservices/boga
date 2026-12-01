import type { Metadata } from 'next';

// App privada del repartidor: nunca se indexa.
export const metadata: Metadata = {
  title: 'Repartidor · BogaHub',
  robots: { index: false, follow: false },
  manifest: '/manifest.json?app=repartidor',
};

export default function RepartidorLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
