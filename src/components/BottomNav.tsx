"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import { HUBS, ACCOUNT_LINKS, isHubActive } from '@/lib/hubs';
import { useOcultarAlScroll } from '@/lib/useOcultarAlScroll';
import { useAuth } from '@/context/AuthContext';

// Barra inferior móvil. Lleva TODAS las secciones (hubs + cuenta), en el mismo
// orden que el riel y el SectionNav (fuente única: lib/hubs). La fila se
// desliza en horizontal y el botón "Más" (fijo a la derecha) abre una hoja con
// la grilla completa.
const ALL = [...HUBS, ...ACCOUNT_LINKS];
const EXTRA_ROUTES = ['/explore', '/promotions', '/login', '/guia', '/profile'];

export default function BottomNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [sheetOpen, setSheetOpen] = useState(false);
  const avatarUrl = user?.user_metadata?.avatar_url || user?.user_metadata?.picture;
  const isProfileActive = pathname.startsWith('/profile');
  const ocultoScroll = useOcultarAlScroll();
  const activeRef = useRef<HTMLAnchorElement>(null);

  const esconder = ocultoScroll && !sheetOpen;

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('boga:bottomnav', { detail: esconder ? 'hidden' : 'shown' }));
  }, [esconder]);

  // La fila es scrolleable y no todas las pestañas entran en pantalla; si la
  // activa cae fuera de vista (ej. Taxi Seguro) queda pegada a un borde en
  // vez de a la vista. La centramos cada vez que cambia la ruta.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [pathname]);

  const onNavRoute =
    ALL.some((i) => isHubActive(pathname, i.href)) ||
    EXTRA_ROUTES.some((r) => pathname.startsWith(r));

  useEffect(() => {
    if (!sheetOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSheetOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [sheetOpen]);

  // En detalle de nota (/revista/<slug>), empleo (/trabajos/<slug>) o evento (/eventos/<slug>) ocultamos
  // la barra inferior para dejar pantalla completa sin tapar botones; en las portadas sí se ve.
  const enDetalleEvento =
    pathname.startsWith('/eventos/') &&
    !/^\/eventos\/(agenda|promotores|validar)(\/|$)/.test(pathname);
  const enDetalle =
    pathname.startsWith('/revista/') ||
    pathname.startsWith('/trabajos/') ||
    enDetalleEvento;

  // El pedido de taxi, la app del chofer y repartidor son pantallas de uso: sin la barra inferior.
  const enPantallaDeTaxi = /^\/transporte\/(chofer|pedir|pedido)/.test(pathname) || pathname.startsWith('/repartidor');

  if (!onNavRoute || enDetalle || enPantallaDeTaxi) return null;

  return (
    <>
      {/* Spacer para que el contenido no quede tapado por la pastilla flotante */}
      <div className="h-[92px] w-full shrink-0 lg:hidden" aria-hidden="true" />

      <nav
        aria-label="Navegación principal"
        className={`fixed inset-x-3 bottom-[max(20px,calc(env(safe-area-inset-bottom)+12px))] z-50 flex items-center justify-center gap-2 pointer-events-none lg:hidden transition-all duration-300 ease-out ${
          esconder ? 'translate-y-[calc(100%+36px)] opacity-0' : 'translate-y-0 opacity-100'
        }`}
      >
        <div className={`flex items-stretch flex-1 min-w-0 max-w-[380px] rounded-full overflow-hidden bg-surface-container-lowest/95 dark:bg-inverse-surface/95 backdrop-blur-md border border-surface-container-highest shadow-[0_8px_28px_rgba(0,0,0,0.14)] p-1.5 ${esconder ? 'pointer-events-none' : 'pointer-events-auto'}`}>
          <div
            className="flex-1 flex items-center gap-1 overflow-x-auto hide-scrollbar pl-2 pr-1 snap-x scroll-pl-2"
            style={{ scrollbarWidth: 'none' }}
          >
            {ALL.map((item) => {
              const isActive = isHubActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  ref={isActive ? activeRef : undefined}
                  className={`snap-start shrink-0 min-w-[58px] flex flex-col items-center justify-center rounded-full px-2.5 py-1.5 transition-transform duration-150 active:scale-90 ${
                    isActive
                      ? 'bg-primary-fixed text-primary dark:bg-primary-container dark:text-on-primary-container'
                      : 'text-secondary dark:text-secondary-fixed-dim hover:bg-surface-container-high'
                  }`}
                >
                  <span
                    className="material-symbols-outlined text-[22px] leading-none"
                    style={isActive ? { fontVariationSettings: "'FILL' 1" } : {}}
                  >
                    {item.icon}
                  </span>
                  <span className="font-label-md text-[10px] mt-0.5 leading-none whitespace-nowrap">{item.label}</span>
                </Link>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label="Ver todas las secciones"
            className="shrink-0 w-13 pr-1.5 flex flex-col items-center justify-center gap-0.5 border-l border-surface-container-high/80 text-secondary dark:text-secondary-fixed-dim active:scale-90 transition-transform"
          >
            <span className="material-symbols-outlined text-[22px] leading-none">apps</span>
            <span className="font-label-md text-[10px] leading-none">Más</span>
          </button>
        </div>

        {/* Botón circular compacto de Perfil */}
        <Link
          href={user ? '/profile' : '/login'}
          aria-label={user ? 'Mi Perfil' : 'Iniciar sesión'}
          className={`shrink-0 w-11 h-11 rounded-full flex items-center justify-center overflow-hidden bg-surface-container-lowest/95 dark:bg-inverse-surface/95 backdrop-blur-md shadow-[0_8px_28px_rgba(0,0,0,0.14)] transition-transform duration-150 active:scale-90 ${
            esconder ? 'pointer-events-none' : 'pointer-events-auto'
          } ${
            isProfileActive
              ? 'ring-2 ring-primary border-2 border-white'
              : 'border border-surface-container-highest'
          }`}
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt="Perfil"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span
              className={`material-symbols-outlined text-[22px] ${isProfileActive ? 'text-primary' : 'text-secondary dark:text-secondary-fixed-dim'}`}
              style={user ? { fontVariationSettings: "'FILL' 1" } : {}}
            >
              person
            </span>
          )}
        </Link>
      </nav>

      {/* Hoja "Todo BogaHub" */}
      <div
        className={`lg:hidden fixed inset-0 z-[70] transition-opacity duration-200 ${
          sheetOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="absolute inset-0 bg-black/45" onClick={() => setSheetOpen(false)} aria-hidden="true" />
        <div
          className={`absolute bottom-0 left-0 right-0 bg-surface rounded-t-2xl pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_-8px_28px_rgba(0,0,0,0.22)] transition-transform duration-300 ease-out ${
            sheetOpen ? 'translate-y-0' : 'translate-y-full'
          }`}
        >
          <div className="pt-3 pb-1 flex justify-center">
            <span className="w-10 h-1 rounded-full bg-surface-container-high" />
          </div>
          <div className="flex items-center justify-between px-5 pb-2">
            <h3 className="font-headline-sm font-bold text-on-surface">Todo BogaHub</h3>
            <button
              onClick={() => setSheetOpen(false)}
              aria-label="Cerrar"
              className="w-8 h-8 flex items-center justify-center rounded-full text-secondary hover:bg-surface-container-high active:scale-90 transition-all"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
          <div className="px-4 pb-5 grid grid-cols-3 gap-2">
            {ALL.map((item) => {
              const isActive = isHubActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSheetOpen(false)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl text-center transition-colors ${
                    isActive
                      ? 'bg-primary-fixed text-primary'
                      : 'text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  <span
                    className="material-symbols-outlined text-[24px]"
                    style={isActive ? { fontVariationSettings: "'FILL' 1" } : {}}
                  >
                    {item.icon}
                  </span>
                  <span className="font-label-md text-[11px] leading-tight">{item.long ?? item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
