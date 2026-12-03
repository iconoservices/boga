'use client';

import Link from 'next/link';

/** Banner promocional compacto hacia /negocios (usado en Inicio y entre carruseles de Market Explorar). */
export default function DigitalizaNegocioBanner() {
  return (
    <Link
      href="/negocios"
      className="group relative overflow-hidden flex items-center gap-3.5 sm:gap-4 rounded-2xl px-4 py-3.5 sm:px-6 sm:py-4 lg:pr-14 text-white shadow-sm hover:shadow-md active:scale-[0.99] transition-all"
      style={{
        background: 'linear-gradient(120deg, #161822 0%, #3a1116 58%, #B8130E 100%)',
      }}
    >
      <div className="absolute -right-8 -top-10 w-36 h-36 rounded-full bg-white/10 blur-2xl pointer-events-none" aria-hidden="true" />
      <span className="relative w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
        <span className="material-symbols-outlined text-white text-[22px] sm:text-[26px]" style={{ fontVariationSettings: "'FILL' 1" }}>
          storefront
        </span>
      </span>
      <span className="relative min-w-0 flex-1 leading-tight">
        <span className="block font-headline-sm text-sm sm:text-base lg:text-lg font-extrabold text-white truncate">
          Digitaliza tu negocio
        </span>
        <span className="block font-body-md text-[11px] sm:text-xs text-white/80 mt-0.5 truncate">
          Tu tienda propia, catálogo QR y ventas por WhatsApp
        </span>
      </span>
      <span className="relative hidden sm:inline-flex items-center gap-1 bg-white text-[#161822] text-xs sm:text-sm font-extrabold px-4 py-2 rounded-full shrink-0 shadow-xs group-hover:scale-105 transition-transform">
        <span>Empezar</span>
        <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
      </span>
      <span className="relative sm:hidden material-symbols-outlined text-white/85 text-[22px] shrink-0 group-hover:translate-x-0.5 transition-transform">
        chevron_right
      </span>
    </Link>
  );
}
