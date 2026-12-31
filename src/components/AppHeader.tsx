"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { HUBS } from '@/lib/hubs';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import SectionNav from '@/components/SectionNav';
import { CitySwitcher } from '@/components/CityWaitlist';
import BogaPushBell from '@/components/BogaPushBell';
import { useInstalarBoga } from '@/lib/useInstalarBoga';
import { useOcultarAlScroll } from '@/lib/useOcultarAlScroll';
import { useLogoRevista } from '@/lib/revistaLogo';

interface AppHeaderProps {
  cartCount?: number;
  onCartClick?: () => void;
  /** Bloque "Entregar en <dirección>". Se apaga en pantallas de lectura (Revista). */
  showLocation?: boolean;
  /** Botón de soporte por WhatsApp. */
  showChat?: boolean;
  /** Botón de carrito. */
  showCart?: boolean;
}

export default function AppHeader({
  cartCount: propCartCount,
  onCartClick: propOnCartClick,
  showLocation = true,
  showChat = false,
  showCart = true
}: AppHeaderProps) {
  const { cartCount: contextCartCount, setIsCartOpen } = useCart();
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const instalarApp = useInstalarBoga();
  const pathname = usePathname();
  const ocultoScroll = useOcultarAlScroll();

  useEffect(() => {
    const el = document.documentElement;
    if (ocultoScroll) el.dataset.headerHidden = '1';
    else delete el.dataset.headerHidden;
    return () => { delete el.dataset.headerHidden; };
  }, [ocultoScroll]);

  const firstName = user?.user_metadata?.name?.split(' ')[0] || user?.email?.split('@')[0] || null;
  const enPerfil = pathname.startsWith('/profile');

  // Use props if provided, otherwise use context
  const handleShare = () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({
        title: typeof document !== 'undefined' ? document.title || 'BogaHub' : 'BogaHub',
        text: 'Descubre Pucallpa en BogaHub',
        url: typeof window !== 'undefined' ? window.location.href : '',
      }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      alert('Enlace copiado ✅');
    }
  };

  const displayCartCount = propCartCount !== undefined ? propCartCount : contextCartCount;
  const handleCartClick = propOnCartClick || (() => setIsCartOpen(true));
  const logoRevista = useLogoRevista();
  const marcaSeccion =
    pathname.startsWith('/market') || pathname.startsWith('/explore')
      ? { label: 'Boga Market', href: '/market', logo: '/logo-mark.svg' }
      : pathname.startsWith('/emergencias')
        ? { label: 'Emergencias', href: '/emergencias', logo: '/logo-mark.svg' }
      : pathname.startsWith('/eventos')
        ? { label: 'Boga Agenda', href: '/eventos', logo: '/logo-mark.svg' }
        : pathname.startsWith('/trabajos')
          ? { label: 'Boga Trabajos', href: '/trabajos', logo: '/logo-mark.svg' }
          : pathname.startsWith('/revista')
            ? { label: 'De la Selva', href: '/revista', logo: logoRevista }
            : null;

  return (
    <>
    <header
      data-app-header
      className={`bg-surface sticky top-0 z-50 w-full shadow-[0px_15px_15px_rgba(0,0,0,0.04)] border-b border-surface-container-high transition-transform duration-300 ease-out ${
        ocultoScroll ? '-translate-y-full lg:translate-y-0' : 'translate-y-0'
      }`}
    >
      {/* Mobile Nav Row */}
      <div className="flex lg:hidden flex-col px-container-margin pt-4 pb-2">
        {/* Location & Icons Row */}
        <div className="flex items-center justify-between">
          {/* En Market/Eventos/Trabajos muestra la marca de la sección; en pantallas de lectura muestra "BogaHub" */}
          {marcaSeccion ? (
            <Link href={marcaSeccion.href} className="flex items-center gap-2 min-w-0 flex-1 pr-2">
              <img
                src={marcaSeccion.logo}
                alt=""
                className={
                  pathname.startsWith('/revista') && logoRevista !== '/logo-mark.svg'
                    ? 'w-10 h-10 shrink-0 object-contain rounded-lg'
                    : 'w-8 h-8 shrink-0 object-contain rounded-lg'
                }
              />
              <span className="font-headline-sm text-headline-sm text-on-surface truncate">{marcaSeccion.label}</span>
            </Link>
          ) : enPerfil ? (
            <span className="font-headline-sm font-extrabold text-base text-on-surface flex items-center gap-2 min-w-0 flex-1 pr-2 truncate">
              <span className="material-symbols-outlined text-primary text-[20px] shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>person</span>
              <span className="truncate">Mi Perfil</span>
            </span>
          ) : showLocation ? (
            <CitySwitcher variant="mobile" />
          ) : (
            <Link href="/" className="flex items-center gap-2 min-w-0 flex-1 pr-2">
              <img src="/logo-mark.svg" alt="" className="w-8 h-8 shrink-0" />
              <span className="font-headline-sm text-headline-sm text-on-surface">BogaHub</span>
            </Link>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            {/* WhatsApp Support button */}
            {showChat && (
              <button className="p-2 bg-white rounded-full shadow-sm hover:shadow-md transition-all active:scale-90 flex items-center justify-center">
                <span className="material-symbols-outlined text-[#25D366] text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>chat</span>
              </button>
            )}

            {/* Cart button */}
            {showCart && (
              <button
                onClick={handleCartClick}
                className="p-2 bg-white rounded-full shadow-sm hover:shadow-md transition-all active:scale-90 relative flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-on-surface text-[20px]">shopping_cart</span>
                {displayCartCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-primary text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                    {displayCartCount}
                  </span>
                )}
              </button>
            )}

            {/* Instalar BogaHub como app — junto a notificaciones; desaparece una vez instalada */}
            {instalarApp.mostrar && (
              <button
                onClick={instalarApp.instalar}
                aria-label="Instalar la app"
                title="Instalar la app"
                className="p-2 bg-white rounded-full shadow-sm hover:shadow-md transition-all active:scale-90 flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-primary text-[20px]">download</span>
              </button>
            )}

            {/* Notifications button */}
            <BogaPushBell
              className="p-2 bg-white rounded-full shadow-sm hover:shadow-md transition-all active:scale-90 flex items-center justify-center"
              iconClass="text-on-surface text-[20px]"
            />

            {/* Menú hamburguesa */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Abrir menú"
              className="w-9 h-9 bg-white rounded-full shadow-sm hover:shadow-md transition-all active:scale-90 flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[20px] text-on-surface">menu</span>
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Nav Row — una sola fila compacta con logo, secciones y acciones */}
      <div className="hidden lg:flex items-center justify-between px-container-margin lg:px-6 py-2.5 max-w-[1440px] mx-auto gap-4">
        {/* Left: Brand logo & Location */}
        <div className="flex items-center gap-4 shrink-0">
          <Link href="/" className="flex items-center shrink-0" aria-label="BogaHub — Inicio">
            <img src="/logo.svg" alt="BogaHub" className="h-8 w-auto" />
          </Link>
          {showLocation && <CitySwitcher variant="desktop" />}
        </div>

        <SectionNav inline />

        {/* Right: Actions — soporte · notificaciones · compartir · carrito · perfil */}
        <div className="flex items-center gap-1.5 shrink-0">
          {showChat && (
            <button className="w-9 h-9 hover:bg-surface-container-high transition-colors rounded-full active:scale-95 flex items-center justify-center" title="Soporte por WhatsApp">
              <span className="material-symbols-outlined text-[#25D366] text-[21px]" style={{ fontVariationSettings: "'FILL' 1" }}>chat</span>
            </button>
          )}

          {instalarApp.mostrar && (
            <button
              onClick={instalarApp.instalar}
              aria-label="Instalar la app"
              title="Instalar la app"
              className="w-9 h-9 hover:bg-surface-container-high transition-colors rounded-full active:scale-95 flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-primary text-[21px]">download</span>
            </button>
          )}

          <BogaPushBell
            className="w-9 h-9 hover:bg-surface-container-high transition-colors rounded-full active:scale-95 flex items-center justify-center"
            iconClass="text-secondary text-[21px]"
          />

          <button
            onClick={handleShare}
            title="Compartir"
            aria-label="Compartir"
            className="w-9 h-9 hover:bg-surface-container-high transition-colors rounded-full active:scale-95 flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-secondary text-[21px]">share</span>
          </button>

          {showCart && (
            <button
              onClick={handleCartClick}
              className="w-9 h-9 hover:bg-surface-container-high transition-colors rounded-full active:scale-95 relative flex items-center justify-center"
              title="Carrito"
            >
              <span className="material-symbols-outlined text-secondary text-[21px]">shopping_cart</span>
              {displayCartCount > 0 && (
                <span className="absolute top-0 right-0 bg-primary text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center border-2 border-surface shadow-sm">
                  {displayCartCount}
                </span>
              )}
            </button>
          )}

          {/* Profile button */}
          <Link
            href={user ? '/profile' : '/login'}
            className="flex items-center gap-2 p-1 pl-3 bg-surface-container rounded-full hover:bg-surface-container-high transition-colors active:scale-95 duration-150"
          >
            <span className="font-label-md text-label-md text-on-surface">{firstName ? `Hola, ${firstName}` : 'Iniciar sesión'}</span>
            <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-surface-container-highest bg-primary-fixed flex items-center justify-center">
              <span className="material-symbols-outlined text-primary text-[20px]">person</span>
            </div>
          </Link>
        </div>
      </div>

      {/* Menú móvil desplegable desde las 3 rayitas (fuera de <header> para no quedar recortado) */}
    </header>
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-[80] bg-black/40 flex justify-end"
          onClick={() => setMobileMenuOpen(false)}
        >
          <nav
            aria-label="Menú principal"
            onClick={(e) => e.stopPropagation()}
            className="w-[85vw] max-w-[340px] h-full bg-surface-container-lowest shadow-2xl p-5 flex flex-col gap-3 overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-surface-container-high">
              <span className="font-headline-sm font-extrabold text-base text-on-surface">Todo BogaHub</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="w-8 h-8 rounded-full hover:bg-surface-container-high flex items-center justify-center text-secondary"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Tarjeta de perfil estilo Facebook en la parte superior del menú */}
            {(() => {
              const avatarUrl = user?.user_metadata?.avatar_url || user?.user_metadata?.picture;
              const fullName = user?.user_metadata?.name || firstName || 'Iniciar sesión';
              return (
                <Link
                  href={user ? '/profile' : '/login'}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 p-3 rounded-2xl bg-surface-container-low hover:bg-surface-container transition-colors border border-surface-container-high"
                >
                  <div className="w-11 h-11 rounded-full overflow-hidden shrink-0 bg-primary-fixed flex items-center justify-center border border-surface-container-highest">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={fullName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="material-symbols-outlined text-primary text-[22px]" style={user ? { fontVariationSettings: "'FILL' 1" } : {}}>
                        person
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-on-surface truncate">{fullName}</p>
                    <p className="text-xs text-secondary truncate">{user ? 'Ver mi perfil' : 'Toca para entrar'}</p>
                  </div>
                  <span className="material-symbols-outlined text-secondary text-[20px] shrink-0">chevron_right</span>
                </Link>
              );
            })()}

            {/* Acceso directo a BogaNetwork arriba de las categorías */}
            <Link
              href="/network"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 hover:from-emerald-100 hover:to-teal-100 border border-emerald-200/80 shadow-xs transition-all active:scale-[0.98]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <span className="material-symbols-outlined text-[19px]">payments</span>
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm text-emerald-950 truncate">BogaNetwork</p>
                  <p className="text-[11px] font-medium text-emerald-700 truncate">Reventa &amp; Afiliados</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">Entrar</span>
                <span className="w-7 h-7 rounded-full bg-white/80 border border-emerald-200/70 flex items-center justify-center text-emerald-800">
                  <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                </span>
              </div>
            </Link>

            <div className="flex flex-col gap-1">
              {HUBS.map((h) => (
                <Link
                  key={h.href}
                  href={h.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-surface-container-low text-on-surface font-label-md text-sm font-semibold"
                >
                  <span className="material-symbols-outlined text-[20px] text-primary">{h.icon}</span>
                  <span>{h.long || h.label}</span>
                </Link>
              ))}
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
