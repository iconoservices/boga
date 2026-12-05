'use client';

import Link from 'next/link';

export default function DigitalizaNegocioBanner() {
  return (
    <Link
      href="/negocios"
      className="group relative overflow-hidden rounded-2xl text-white p-5 sm:p-7 lg:px-9 lg:py-8 lg:pr-16 flex items-center justify-between gap-4 active:scale-[0.99] transition-transform shadow-sm"
      style={{
        background: 'linear-gradient(135deg, #16141a 0%, #4b1218 52%, #991b22 85%, #c9342d 100%)',
      }}
    >
      <div className="relative z-10 min-w-0 max-w-2xl flex flex-col gap-2.5 sm:gap-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/20 backdrop-blur-xs text-[11px] font-semibold text-white/95 w-fit">
          <span className="material-symbols-outlined text-[14px]">storefront</span>
          <span>Para negocios en Pucallpa</span>
        </span>

        <h3 className="font-headline-lg text-lg sm:text-2xl lg:text-[26px] font-extrabold leading-tight tracking-tight text-white">
          Digitaliza tu negocio con BogaHub
        </h3>

        <p className="font-body-md text-xs sm:text-sm text-white/80 font-medium">
          Tu tienda propia, catálogo QR, inventario y pedidos directo a tu WhatsApp
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <span className="inline-flex items-center gap-1 bg-white text-slate-900 text-xs sm:text-sm font-extrabold px-4 py-2 rounded-full shadow-md group-hover:scale-105 transition-transform">
            <span>Crear mi tienda</span>
            <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
          </span>

          <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-white/95">
            <span className="w-5 h-5 rounded-full bg-emerald-500/90 text-white flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[13px]">verified</span>
            </span>
            <span>Sin comisiones por venta</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
