'use client';

import Link from 'next/link';
import AppHeader from '@/components/AppHeader';
import { useCart } from '@/context/CartContext';

export function BannerVistaSuperadmin({ seccion }: { seccion: string }) {
  return (
    <div className="bg-amber-500 text-slate-950 text-xs font-bold px-4 py-2 text-center flex items-center justify-center gap-2">
      <span className="material-symbols-outlined text-[16px]">visibility</span>
      <span>Vista solo Superadmin · «{seccion}» está oculto y en pausa para clientes.</span>
    </div>
  );
}

export function SeccionEnPausa({
  titulo,
  icono,
  ctaHref,
  ctaLabel,
}: {
  titulo: string;
  icono: string;
  ctaHref?: string;
  ctaLabel?: string;
}) {
  const { cartCount, setIsCartOpen } = useCart();

  return (
    <>
      <AppHeader cartCount={cartCount} onCartClick={() => setIsCartOpen(true)} />
      <main className="min-h-[75vh] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white border border-surface-container-highest rounded-3xl p-8 text-center shadow-sm flex flex-col items-center gap-3">
          <div className="w-16 h-16 rounded-2xl bg-surface-container-low text-primary flex items-center justify-center mb-1">
            <span className="material-symbols-outlined text-4xl">{icono}</span>
          </div>
          <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-extrabold uppercase tracking-wider">
            En pausa temporal
          </span>
          <h1 className="font-headline-lg font-extrabold text-2xl text-on-surface">{titulo}</h1>
          <p className="text-xs sm:text-sm text-secondary leading-relaxed">
            Estamos mejorando esta sección para ofrecerte un mejor servicio en Pucallpa. Muy pronto volverá a estar disponible.
          </p>
          {ctaHref && ctaLabel && (
            <Link
              href={ctaHref}
              className="w-full py-3 px-5 rounded-full bg-[#00875A] text-white font-bold text-xs shadow-sm hover:opacity-95 active:scale-95 transition-all mt-1"
            >
              {ctaLabel}
            </Link>
          )}
          <div className="flex flex-col sm:flex-row gap-2.5 w-full mt-3">
            <Link
              href="/explore"
              className="flex-1 py-3 px-5 rounded-full bg-primary text-white font-bold text-xs shadow-sm hover:opacity-95 active:scale-95 transition-all"
            >
              Explorar Market
            </Link>
            <Link
              href="/"
              className="flex-1 py-3 px-5 rounded-full bg-surface-container text-on-surface font-bold text-xs hover:bg-surface-container-high active:scale-95 transition-all"
            >
              Volver al inicio
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
