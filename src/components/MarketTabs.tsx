"use client";

import { useState, useEffect, useLayoutEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HUBS as TABS, isHubActive } from '@/lib/hubs';
import { esRutaHub } from '@/lib/rutasHub';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { CitySwitcher } from '@/components/CityWaitlist';
import BogaPushBell from '@/components/BogaPushBell';
import { useInstalarBoga } from '@/lib/useInstalarBoga';

// Riel de secciones pegado al borde izquierdo (solo escritorio). Por defecto
// SOLO íconos (56px, empuja el contenido); con el botón de arriba se expande
// a 248px con etiquetas, y la preferencia se guarda. En móvil la navegación
// vive en BottomNav.
// Las etiquetas descriptivas también están en SectionNav (barra del header).
//
// Vive una sola vez en el layout raíz (como BottomNav) y se auto-oculta según
// la ruta — antes cada página lo declaraba por su cuenta, así que al navegar
// entre ellas se desmontaba y volvía a montar, y el efecto que fija el ancho
// del body (abajo) se apagaba y prendía de golpe: se veía como si la barra
// "se cerrara y volviera a abrir" en cada cambio de pestaña.
const LS_KEY = 'boga_sidebar_open';

export default function MarketTabs() {
  const pathname = usePathname();
  // Arranca expandido (248px), igual que el estado por defecto de layout.tsx
  // (html[data-sidebar='open']), para evitar el salto 56px -> 248px al cargar JS.
  // Si el usuario guardó '0' (colapsado), globals.css ya lo encoge antes del paint
  // y el efecto sincroniza el estado en React sin romper hidratación.
  const [deskOpen, setDeskOpen] = useState(true);
  const [prefCargada, setPrefCargada] = useState(false);
  const { user } = useAuth();
  const { cartCount, setIsCartOpen } = useCart();
  const instalarApp = useInstalarBoga();
  const isActive = (href: string) => isHubActive(pathname, href);
  const showSidebar = esRutaHub(pathname);
  const firstName = user?.user_metadata?.name?.split(' ')[0] || user?.email?.split('@')[0] || null;
  const enPerfil = pathname.startsWith('/profile');

  const handleShare = () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({
        title: typeof document !== 'undefined' ? document.title || 'BogaHub' : 'BogaHub',
        text: 'Descubre Pucallpa en BogaHub',
        url: typeof window !== 'undefined' ? window.location.href : '',
      }).catch(() => { });
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      alert('Enlace copiado ✅');
    }
  };

  useLayoutEffect(() => {
    let abierto = true;
    try {
      abierto = localStorage.getItem(LS_KEY) !== '0';
    } catch { }
    setDeskOpen(abierto);
    setPrefCargada(true);
  }, []);

  useLayoutEffect(() => {
    if (!prefCargada) return;
    const el = document.documentElement;
    if (!showSidebar || el.dataset.tienda) {
      delete el.dataset.sidebar;
      window.dispatchEvent(new CustomEvent('boga:sidebar', { detail: 'off' }));
      return;
    }
    el.dataset.sidebar = deskOpen ? 'open' : 'rail';
    window.dispatchEvent(new CustomEvent('boga:sidebar', { detail: deskOpen ? 'open' : 'rail' }));
    return () => {
      delete el.dataset.sidebar;
      window.dispatchEvent(new CustomEvent('boga:sidebar', { detail: 'off' }));
    };
  }, [deskOpen, showSidebar, prefCargada]);

  const toggleDesk = () => {
    setDeskOpen((v) => {
      const nv = !v;
      try { localStorage.setItem(LS_KEY, nv ? '1' : '0'); } catch { }
      return nv;
    });
  };

  if (!showSidebar) return null;

  const row = (tab: (typeof TABS)[number], labeled: boolean, onClick?: () => void) => {
    const active = isActive(tab.href);
    return (
      <Link
        key={tab.href}
        href={tab.href}
        onClick={onClick}
        title={tab.label}
        aria-label={tab.label}
        className={`flex items-center rounded-xl transition-colors ${labeled ? 'gap-3 mx-2 px-3 py-2.5' : 'justify-center w-9 h-9'
          } ${active ? 'bg-primary-fixed text-primary' : 'text-on-surface hover:bg-surface-container-high'}`}
      >
        <span className="material-symbols-outlined text-[21px] shrink-0" style={active ? { fontVariationSettings: "'FILL' 1" } : {}}>
          {tab.icon}
        </span>
        {labeled && <span data-sidebar-only-open className="font-label-md text-[13px] truncate">{tab.label}</span>}
      </Link>
    );
  };

  return (
    <>
      <aside
        data-market-sidebar
        className={`hidden lg:flex fixed left-0 top-0 bottom-0 z-40 flex-col bg-surface-container-lowest border-r border-surface-container-high transition-[width] duration-200 ${deskOpen ? 'w-[248px]' : 'w-[56px] items-center'
          }`}
      >
        <div className={`flex items-center h-16 border-b border-surface-container-high shrink-0 ${deskOpen ? 'px-4 justify-between w-full' : 'justify-center'}`}>
          {deskOpen && (
            <Link data-sidebar-only-open href="/" className="flex items-center gap-2.5 min-w-0">
              <img src="/logo-mark.svg" alt="" className="w-7 h-7 shrink-0" />
              <span className="font-headline-sm font-black tracking-tight text-[15px] text-on-surface truncate">
                Explora <span className="text-primary">BogaHub</span>
              </span>
            </Link>
          )}
          <button
            onClick={toggleDesk}
            aria-label={deskOpen ? 'Colapsar menú' : 'Expandir menú'}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-secondary hover:bg-surface-container-high active:scale-90 transition-all shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">{deskOpen ? 'menu_open' : 'menu'}</span>
          </button>
        </div>

        {/* Selector de ciudad en el menú expandido (reemplaza la ubicación del header oculto) */}
        {deskOpen && (
          <div data-sidebar-only-open className="px-3 py-2.5 border-b border-surface-container-high shrink-0">
            <div className="rounded-xl bg-surface-container-low px-3 py-2 flex items-center">
              <CitySwitcher variant="desktop" />
            </div>
          </div>
        )}

        <nav className={`flex-1 overflow-y-auto py-2 ${deskOpen ? '' : 'flex flex-col items-center gap-1'}`}>
          {TABS.map((tab) => row(tab, deskOpen))}
        </nav>

        {/* Perfil abajo del menú cuando está expandido */}
        {deskOpen && (
          <div data-sidebar-only-open className="p-3 border-t border-surface-container-high shrink-0">
            <Link
              href={enPerfil ? '/' : user ? '/profile' : '/login'}
              className="flex items-center gap-2.5 p-2 rounded-2xl bg-surface-container-low hover:bg-surface-container transition-colors active:scale-[0.98]"
            >
              <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 border border-surface-container-highest bg-primary-fixed flex items-center justify-center">
                <span
                  className="material-symbols-outlined text-primary text-[20px]"
                  style={user ? { fontVariationSettings: "'FILL' 1" } : {}}
                >
                  {enPerfil ? 'home' : 'person'}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <span className="block font-label-md font-bold text-[13px] text-on-surface truncate">
                  {enPerfil ? 'Volver al inicio' : firstName ? `Hola, ${firstName}` : 'Iniciar sesión'}
                </span>
                <span className="block text-[10px] text-secondary truncate">
                  {user ? 'Ver mi perfil y pedidos' : 'Entra con tu cuenta'}
                </span>
              </div>
              <span className="material-symbols-outlined text-secondary/60 text-[18px] shrink-0">chevron_right</span>
            </Link>
          </div>
        )}
      </aside>

      {/* Píldora flotante al costado derecho con burbuja de chat arriba (en Home) y acciones rápidas */}
      {deskOpen && (
        <div
          data-sidebar-only-open
          aria-label="Acciones rápidas"
          className="hidden lg:flex fixed right-3 top-1/2 -translate-y-1/2 z-40 flex-col items-center gap-3"
        >
          <div id="boga-side-chat-slot" className="empty:hidden" />
          <div className="flex flex-col items-center gap-1 p-1.5 rounded-full bg-white/95 backdrop-blur-md border border-surface-container-highest shadow-[0_8px_28px_rgba(0,0,0,0.12)]">
            {instalarApp.mostrar && (
              <button
                type="button"
                onClick={instalarApp.instalar}
                aria-label="Instalar la app"
                title="Instalar la app"
                className="w-9 h-9 hover:bg-surface-container-high transition-colors rounded-full active:scale-95 flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-primary text-[20px]">download</span>
              </button>
            )}
            <BogaPushBell
              className="w-9 h-9 hover:bg-surface-container-high transition-colors rounded-full active:scale-95 flex items-center justify-center"
              iconClass="text-secondary text-[20px]"
            />
            <button
              type="button"
              onClick={handleShare}
              title="Compartir"
              aria-label="Compartir"
              className="w-9 h-9 hover:bg-surface-container-high transition-colors rounded-full active:scale-95 flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-secondary text-[20px]">share</span>
            </button>
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              title="Carrito"
              aria-label="Carrito"
              className="w-9 h-9 hover:bg-surface-container-high transition-colors rounded-full active:scale-95 relative flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-secondary text-[20px]">shopping_cart</span>
              {cartCount > 0 && (
                <span className="absolute top-0 right-0 bg-primary text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
