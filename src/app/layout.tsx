import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import Script from 'next/script';
import './globals.css';
import BottomNav from '@/components/BottomNav';
import AppFooter from '@/components/AppFooter';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://bogahub.app';
const SITE_DESC =
  'Directorio Comercial y Turístico de Pucallpa (Ucayali, Perú): comercios, restaurantes, hoteles, tours, ' +
  'movilidad segura, alquiler de inmuebles, agenda de eventos y servicios en una sola plataforma.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'BogaHub · Directorio Comercial y Turístico | Todo Pucallpa en una sola plataforma',
    template: '%s · BogaHub',
  },
  description: SITE_DESC,
  applicationName: 'BogaHub',
  keywords: [
    'Pucallpa', 'Ucayali', 'directorio comercial Pucallpa', 'directorio turístico Pucallpa',
    'guía turística Pucallpa', 'hoteles en Pucallpa', 'restaurantes Pucallpa', 'delivery Pucallpa',
    'qué hacer en Pucallpa', 'eventos Pucallpa', 'turismo Ucayali', 'Yarinacocha',
    'inmuebles Pucallpa', 'alquiler Pucallpa', 'viajes Pucallpa', 'rápidos Pucallpa',
    'mototaxi seguro', 'trabajo Pucallpa', 'marketplace Pucallpa', 'BogaHub',
  ],
  // OJO: no poner `alternates.canonical` acá — se hereda a TODAS las rutas y
  // haría que /market, /revista, etc. se declaren copia de la home. Cada page
  // define su propia canónica; las que no, se auto-canonizan por su URL.
  openGraph: {
    type: 'website',
    locale: 'es_PE',
    url: SITE_URL,
    siteName: 'BogaHub',
    title: 'BogaHub · Directorio Comercial y Turístico de Pucallpa',
    description: 'Todo Pucallpa en una sola plataforma: comercios, servicios, turismo, gastronomía, eventos y mucho más.',
    images: [
      {
        url: `${SITE_URL}/og-directorio-pucallpa.jpg`,
        width: 1200,
        height: 675,
        alt: 'BogaHub · Directorio Comercial y Turístico de Pucallpa',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BogaHub · Directorio Comercial y Turístico de Pucallpa',
    description: 'Todo Pucallpa en una sola plataforma: comercios, servicios, turismo, gastronomía, eventos y mucho más.',
    images: [`${SITE_URL}/og-directorio-pucallpa.jpg`],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'BogaHub',
  },
  // Los íconos (favicon + apple-touch) los resuelve el App Router por convención
  // de archivos: src/app/icon.png y src/app/apple-icon.png.
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#f8f9fa',
};

import { CartProvider } from '@/context/CartContext';
import { DemoProvider } from '@/context/DemoContext';
import { StoreSettingsProvider } from '@/context/StoreSettingsContext';
import { AuthProvider } from '@/context/AuthContext';
import SharedUI from '@/components/SharedUI';
import MarketTabs from '@/components/MarketTabs';
import PlazaChatBubble from '@/components/PlazaChatBubble';
// Desactivados temporalmente (tarjetas emergentes de instalar y avisos):
// import AvisosBogaPrompt from '@/components/AvisosBogaPrompt';
// import InstalarBogaPrompt from '@/components/InstalarBogaPrompt';
import HomeFloatingActions from '@/components/HomeFloatingActions';
import { RUTAS_HUB } from '@/lib/rutasHub';
import MetaPixelTracker from '@/components/MetaPixelTracker';
import SplashInicial from '@/components/SplashInicial';
import PullToRefresh from '@/components/PullToRefresh';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={`${inter.variable} ${plusJakartaSans.variable}`} suppressHydrationWarning>
      <head>
        {/* Píxel de Meta "BogaHub" (ID 1326861772689912): mide visitas y
            actividad en todo el sitio para optimizar los anuncios. El ID no
            es secreto: va visible en el código por diseño de Meta. */}
        <Script
          id="meta-pixel"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','1326861772689912');fbq('track','PageView');`,
          }}
        />
        <noscript>
          <img
            height="1"
            width="1"
            style={{ display: 'none' }}
            src="https://www.facebook.com/tr?id=1326861772689912&ev=PageView&noscript=1"
            alt=""
          />
        </noscript>
        {/* Google Analytics (GA4) de BogaHub. Solo se carga si NEXT_PUBLIC_GA_ID está puesto en Vercel
            (ej. G-XXXXXXXXXX); sin la variable no hace nada. Delva es otro proyecto y no lo usa. */}
        {process.env.NEXT_PUBLIC_GA_ID && (
          <>
            <Script
              id="ga4-src"
              strategy="afterInteractive"
              src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_ID}`}
            />
            <Script
              id="ga4-init"
              strategy="afterInteractive"
              dangerouslySetInnerHTML={{
                __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${process.env.NEXT_PUBLIC_GA_ID}');`,
              }}
            />
          </>
        )}
        {/* Microsoft Clarity: analítica de comportamiento, mapas de calor y grabación de sesiones gratis (ID oficial: z6y3k78xah) */}
        <Script
          id="clarity-script"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "z6y3k78xah");`,
          }}
        />

        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
          rel="stylesheet"
        />
        {/* Fija data-sidebar en <html> antes del primer paint (misma lista de
            rutas y misma preferencia que lee MarketTabs), así el body ya nace
            con el padding-left correcto en vez de saltar cuando el efecto de
            React recién lo aplica. Es un <script> nativo (no next/script:
            en esta versión de Next romper la hidratación al no poder
            reconciliar un <script> hijo de <html>). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{
              var host=window.location.hostname, base=${JSON.stringify(new URL(SITE_URL).host)};
              // <tienda>.bogahub.app: dentro de la tienda no va nada del "marco" de BogaHub
              // (barra de abajo, pie, barra lateral, chat). Ver .boga-chrome en globals.css.
              if(host.length>base.length&&host.slice(-(base.length+1))==='.'+base&&host.split('.')[0]!=='www'){
                document.documentElement.dataset.tienda='1';return;
              }
              var p=window.location.pathname;
              var routes=${JSON.stringify(RUTAS_HUB)};
              var show=p==='/'||routes.some(function(r){return p.indexOf(r)===0;});
              if(show){document.documentElement.dataset.sidebar=localStorage.getItem('boga_sidebar_open')==='0'?'rail':'open';}
            }catch(e){}})();`,
          }}
        />
      </head>
      <body className="bg-background text-on-background font-body-md min-h-screen overflow-x-clip">
        <SplashInicial />
        <PullToRefresh />
        <noscript><style>{`.boga-splash{display:none}`}</style></noscript>
        <AuthProvider>
          <StoreSettingsProvider>
            <DemoProvider>
              <CartProvider>
                <div className="boga-chrome"><MarketTabs /></div>
                {children}
                <div className="boga-chrome"><AppFooter /></div>
                <div className="boga-chrome"><BottomNav /></div>
                <SharedUI />
                <MetaPixelTracker />
                <div className="boga-chrome"><PlazaChatBubble /></div>
                {/* Tarjetas emergentes de instalar app y activar avisos desactivadas por ahora */}
                {/* <div className="boga-chrome"><InstalarBogaPrompt /></div> */}
                {/* <div className="boga-chrome"><AvisosBogaPrompt /></div> */}
                <div className="boga-chrome"><HomeFloatingActions /></div>
              </CartProvider>
            </DemoProvider>
          </StoreSettingsProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
