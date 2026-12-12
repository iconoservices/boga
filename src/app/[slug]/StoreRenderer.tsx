'use client';

import { StoreConfig, BOGA_DEFAULT_ICON } from '@/lib/stores.config';
import dynamic from 'next/dynamic';
import React, { useState, useEffect, useLayoutEffect } from 'react';
import PixelEvent from '@/components/PixelEvent';
import AvisoTiendaMovida from '@/components/AvisoTiendaMovida';
import PedidoEnviadoSheet from '@/components/PedidoEnviadoSheet';
import { CustomerSessionProvider } from '@/context/CustomerSessionContext';
import { FavoritosTiendaProvider } from '@/context/FavoritosTiendaContext';
import CustomerSessionModal from '@/components/CustomerSessionModal';
import CustomerAccountButton from '@/components/CustomerAccountButton';

// Lazy load templates so only the needed one is downloaded
const SunsetTemplate = dynamic(() => import('@/templates/sunset/SunsetTemplate'));
const NaturaTemplate = dynamic(() => import('@/templates/natura/NaturaTemplate'));
const AmazoniaTemplate = dynamic(() => import('@/templates/amazonia/AmazoniaTemplate'));
const SweetKittyNailsTemplate = dynamic(() => import('@/templates/sweetkittynails/SweetKittyNailsTemplate'));
const EstilosMirkaTemplate = dynamic(() => import('@/templates/estilosmirka/EstilosMirkaTemplate'));
const MirkaVisualTemplate = dynamic(() => import('@/templates/mirkavisual/MirkaVisualTemplate'));
const AtelierTemplate = dynamic(() => import('@/templates/atelier/AtelierTemplate'));
const LookbookTemplate = dynamic(() => import('@/templates/lookbook/LookbookTemplate'));
const DiscotecaTemplate = dynamic(() => import('@/templates/discoteca/DiscotecaTemplate'));
const CarteleraTemplate = dynamic(() => import('@/templates/cartelera/CarteleraTemplate'));
const PolleriaTemplate = dynamic(() => import('@/templates/polleria/PolleriaTemplate'));
const MercadoTemplate = dynamic(() => import('@/templates/mercado/MercadoTemplate'));
const MenuDirectoTemplate = dynamic(() => import('@/templates/menudirecto/MenuDirectoTemplate'));
const InicioCatalogoTemplate = dynamic(() => import('@/templates/iniciocatalogo/InicioCatalogoTemplate'));
const FichaDigitalTemplate = dynamic(() => import('@/templates/fichadigital/FichaDigitalTemplate'));
const DetallesTemplate = dynamic(() => import('@/templates/detalles/DetallesTemplate'));
const FloresTemplate = dynamic(() => import('@/templates/flores/FloresTemplate'));
const BazarTemplate = dynamic(() => import('@/templates/bazar/BazarTemplate'));
const TecnologiaTemplate = dynamic(() => import('@/templates/tecnologia/TecnologiaTemplate'));
const DelvaTemplate = dynamic(() => import('@/templates/delva/DelvaTemplate'));
const FichaPlanaTemplate = dynamic(() => import('@/templates/fichaplana/FichaPlanaTemplate'));
const VeterinariaTemplate = dynamic(() => import('@/templates/veterinaria/VeterinariaTemplate'));
const EmpresaTemplate = dynamic(() => import('@/templates/empresa/EmpresaTemplate'));
const GasTemplate = dynamic(() => import('@/templates/gas/GasTemplate'));
const AcademiaTemplate = dynamic(() => import('@/templates/academia/AcademiaTemplate'));
const BellezaTemplate = dynamic(() => import('@/templates/belleza/BellezaTemplate'));
const TerrenosPortalTemplate = dynamic(() => import('@/templates/terrenos/TerrenosPortalTemplate'));
const TerrenosCampoTemplate = dynamic(() => import('@/templates/terrenos/TerrenosCampoTemplate'));
const RackTemplate = dynamic(() => import('@/templates/rack/RackTemplate'));
const UniformesTemplate = dynamic(() => import('@/templates/uniformes/UniformesTemplate'));
const HeladosTemplate = dynamic(() => import('@/templates/helados/HeladosTemplate'));
const ColeccionTemplate = dynamic(() => import('@/templates/coleccion/ColeccionTemplate'));
const NetworkTemplate = dynamic(() => import('@/templates/network/NetworkTemplate'));

interface Props {
  store: StoreConfig;
  // Solo llega desde /<tienda>/producto/<id> (el link que ve Google): abre ese
  // producto ni bien carga el catalogo, en vez de la tienda vacía.
  initialProductId?: string;
  // Solo desde /<tienda>/<sección>: la pestaña que se abre primero (ver lib/rutasTienda.ts).
  initialTab?: string;
  // Opcional desde /<tienda>/<categoria> (p. ej. /delva/lentes, /delva/relojes).
  initialCategory?: string;
}

import SplashInicial from '@/components/SplashInicial';

export default function StoreRenderer({ store: initialStore, initialProductId, initialTab, initialCategory }: Props) {
  const [store, setStore] = useState<StoreConfig>(initialStore);

  // Sync state if props change (e.g. initial load)
  useEffect(() => {
    setStore(initialStore);
  }, [initialStore]);

  // Mensaje para quien abre la consola del navegador en una tienda (desarrolladores, curiosos, otros comercios):
  // dice con qué está hecha y lleva a BogaHub. Es solo un texto; no hace nada más. No sale en vistas previas ni dentro del admin.
  useEffect(() => {
    if (store.demoDePlantilla || window.parent !== window) return;
    console.log(
      '%cBogaHub%c Esta tienda está hecha con BogaHub. ¿Quieres la tuya? https://bogahub.app/negocios?ref=consola',
      'background:#B8130E;color:#fff;font-weight:900;padding:2px 8px;border-radius:4px',
      'font-size:12px;font-weight:600',
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Capturar código de afiliado (?ref=...) cuando un cliente llega desde un enlace de Boga Network
  useEffect(() => {
    if (typeof window === 'undefined' || store.demoDePlantilla) return;
    try {
      const ref = new URLSearchParams(window.location.search).get('ref')?.trim();
      if (ref && ref !== 'menu' && ref !== 'consola') {
        localStorage.setItem('boga_afiliado_ref', JSON.stringify({ code: ref, store: store.slug, ts: Date.now() }));
      }
    } catch {}
  }, [store.slug, store.demoDePlantilla]);

  // Asegurar que dentro de una tienda o preview no se muestre el marco/chat de BogaHub
  useLayoutEffect(() => {
    document.documentElement.dataset.tienda = '1';
    return () => {
      delete document.documentElement.dataset.tienda;
    };
  }, []);

  // Update favicon dynamically when store changes
  useEffect(() => {
    // La pestaña y los íconos de la página llevan siempre el logo de la tienda. Solo el ícono de "Agregar a inicio" del
    // iPhone (apple-touch-icon) depende de si la tienda tiene app propia (subdominio, dominio o enlace propio): si no, el de Boga.
    const conApp = !!store.appPropia;
    const iconUrl = store.logoImage || store.iconImage || store.heroImage || BOGA_DEFAULT_ICON;

    // Add timestamp to force browser to reload favicon (bypass cache)
    const timestampedIcon = `${iconUrl}${iconUrl.includes('?') ? '&' : '?'}t=${Date.now()}`;
    
    // Update existing favicon link or create new one
    let faviconLink = document.querySelector("link[rel='icon']") as HTMLLinkElement;
    if (!faviconLink) {
      faviconLink = document.createElement('link');
      faviconLink.rel = 'icon';
      faviconLink.type = 'image/png';
      document.head.appendChild(faviconLink);
    }
    faviconLink.href = timestampedIcon;

    // Update or create apple touch icon
    let appleLink = document.querySelector("link[rel='apple-touch-icon']") as HTMLLinkElement;
    if (!appleLink) {
      appleLink = document.createElement('link');
      appleLink.rel = 'apple-touch-icon';
      document.head.appendChild(appleLink);
    }
    // El ícono de "Agregar a inicio": el de la tienda solo si tiene subdominio propio; si no, el de BogaHub.
    // Chrome/Firefox de iPhone (no instalan apps): su menú Compartir usa este ícono, así que va el logo de la tienda.
    const iosNoSafari = /CriOS|FxiOS|EdgiOS/i.test(navigator.userAgent);
    appleLink.href = iosNoSafari ? timestampedIcon : conApp ? timestampedIcon : '/apple-touch-icon.png';

    // Update manifest to ensure it has the latest icon
    const manifestLink = document.querySelector("link[rel='manifest']") as HTMLLinkElement;
    if (manifestLink) {
      const currentHref = manifestLink.href;
      const pathParts = window.location.pathname.split('/').filter(Boolean);
      const slug = pathParts[0] === 'preview' ? pathParts[1] : pathParts[0];
      if (slug && !currentHref.includes(`slug=${slug}`)) {
        manifestLink.href = `/manifest.json?slug=${slug}`;
      }
    }
  }, [store.logoImage, store.heroImage, store.appPropia]);

  // Listen to postMessage from parent customizer for live updates
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'BOGA_STORE_PREVIEW_UPDATE') {
        setStore(event.data.store);
      }
    };
    window.addEventListener('message', handleMessage);
    
    // Notify parent window that preview frame is ready to receive data
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'BOGA_STORE_PREVIEW_READY' }, '*');
    }

    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const template = (() => {
  // Tiendas de Boga Network (Reventa / Dropshipping): usan su plantilla oficial especializada
  if (store.template === 'network' || store.template === 'revendedor' || store.plan === 'revendedor' || store.esRevendedor === true) {
    return <NetworkTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
  }

  switch (store.template) {
    case 'network':
    case 'revendedor':
      return <NetworkTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'default':
      return <MenuDirectoTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'sunset':
      return <SunsetTemplate store={store} initialProductId={initialProductId} />;
    case 'natura':
      return <NaturaTemplate store={store} initialProductId={initialProductId} />;
    case 'amazonia':
      return <AmazoniaTemplate store={store} initialProductId={initialProductId} />;
    case 'sweetkittynails':
      return <SweetKittyNailsTemplate store={store} />;
    case 'estilosmirka':
      return <EstilosMirkaTemplate store={store} initialProductId={initialProductId} />;
    case 'mirkavisual':
      return <MirkaVisualTemplate store={store} initialProductId={initialProductId} />;
    case 'atelier':
      return <AtelierTemplate store={store} initialProductId={initialProductId} />;
    case 'lookbook':
      return <LookbookTemplate store={store} initialProductId={initialProductId} />;
    case 'discoteca':
      return <DiscotecaTemplate store={store} initialProductId={initialProductId} />;
    case 'cartelera':
      return <CarteleraTemplate store={store} initialProductId={initialProductId} />;
    case 'polleria':
      return <PolleriaTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'mercado':
    case 'condimentos':
      return <MercadoTemplate store={store} initialProductId={initialProductId} />;
    case 'menudirecto':
      return <MenuDirectoTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'iniciocatalogo':
      return <InicioCatalogoTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'tecnologia':
      return <TecnologiaTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'delva':
      return <DelvaTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} initialCategory={initialCategory} />;
    case 'bazar':
      return <BazarTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'flores':
      return <FloresTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'fichadigital':
      return <FichaDigitalTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'detalles':
      return <DetallesTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'fichaplana':
      return <FichaPlanaTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'veterinaria':
      return <VeterinariaTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'empresa':
      return <EmpresaTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'belleza':
      return <BellezaTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'academia':
      return <AcademiaTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'gas':
      return <GasTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} />;
    case 'terreno1':
      return <TerrenosPortalTemplate store={store} initialProductId={initialProductId} />;
    case 'terreno2':
      return <TerrenosCampoTemplate store={store} initialProductId={initialProductId} />;
    case 'rack':
    case 'hogar':
      return <RackTemplate store={store} initialProductId={initialProductId} />;
    case 'uniformes':
      return <UniformesTemplate store={store} initialProductId={initialProductId} />;
    case 'helados':
      return <HeladosTemplate store={store} initialProductId={initialProductId} />;
    case 'coleccion':
      return <ColeccionTemplate store={store} initialProductId={initialProductId} initialTab={initialTab} initialCategory={initialCategory} />;
    default:
      return (
        <div className="flex items-center justify-center min-h-screen">
          <p>Plantilla no encontrada: {store.template}</p>
        </div>
      );
  }
  })();

  return (
    <CustomerSessionProvider>
      <PixelEvent
        event="ViewContent"
        data={{
          content_name: store.name,
          content_category: store.marketplaceCategory || 'Tienda',
          content_type: 'product_group',
          content_ids: [store.slug],
        }}
      />
      <SplashInicial tienda={{ nombre: store.name, logo: store.logoImage, fondo: store.theme.background, acento: store.theme.primary }} />
      <AvisoTiendaMovida nombre={store.name} />
      <PedidoEnviadoSheet />
      <CustomerSessionModal storeSlug={store.slug} storeName={store.name} />
      <CustomerAccountButton />
      <FavoritosTiendaProvider slug={store.slug} demo={store.demoDePlantilla === true}>
        {template}
      </FavoritosTiendaProvider>
      <a
        href="/negocios?ref=menu"
        target="_blank"
        rel="noopener"
        className="block bg-white py-3 pl-4 pr-24 pb-20 text-center text-xs text-gray-500 border-t border-gray-100"
      >
        Menú digital creado por <strong className="text-gray-800">Boga</strong> · <span className="underline">Pide el tuyo aquí</span>
      </a>
    </CustomerSessionProvider>
  );
}
