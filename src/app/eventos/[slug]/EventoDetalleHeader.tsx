"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useOcultarAlScroll } from '@/lib/useOcultarAlScroll';

type EventoHeaderProps = {
  titulo: string;
  lugar?: string;
};

/** Cabecera limpia en móvil (< lg) para detalle de evento: <, Boga Eventos y compartir. */
export default function EventoDetalleHeader({ titulo, lugar }: EventoHeaderProps) {
  const [toast, setToast] = useState<string | null>(null);
  const ocultoScroll = useOcultarAlScroll();

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const compartir = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    const text = lugar ? `${titulo} — ${lugar} en Boga Eventos` : `${titulo} en Boga Eventos`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: titulo, text, url });
        return;
      } catch {
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setToast('Enlace copiado');
    } catch {
      setToast('No se pudo copiar');
    }
  };

  return (
    <>
      <header
        className={`lg:hidden sticky top-0 z-50 w-full bg-surface/95 backdrop-blur-md border-b border-surface-container-high transition-transform duration-300 ease-out ${
          ocultoScroll ? '-translate-y-full' : 'translate-y-0'
        }`}
      >
        <div className="flex items-center justify-between h-14 px-container-margin">
          <div className="flex items-center gap-1 min-w-0">
            <Link
              href="/eventos"
              aria-label="Volver a Eventos"
              className="w-9 h-9 -ml-2 flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container-high active:scale-90 transition-all shrink-0"
            >
              <span className="material-symbols-outlined text-[24px]">chevron_left</span>
            </Link>
            <Link href="/eventos" aria-label="Boga Eventos" className="flex items-center gap-2 min-w-0">
              <img src="/logo-mark.svg" alt="" className="w-7 h-7 shrink-0" />
              <span className="font-headline-sm font-black tracking-tight text-on-surface text-[17px] truncate">
                Boga <span className="text-primary">Eventos</span>
              </span>
            </Link>
          </div>

          <button
            type="button"
            onClick={compartir}
            aria-label="Compartir evento"
            title="Compartir evento"
            className="w-9 h-9 flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container-high active:scale-90 transition-all shrink-0"
          >
            <span className="material-symbols-outlined text-[21px]">ios_share</span>
          </button>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-6 inset-x-0 flex justify-center z-[90] pointer-events-none lg:hidden">
          <span className="bg-on-surface text-white font-label-md text-xs font-bold px-4 py-2 rounded-full shadow-lg">
            {toast}
          </span>
        </div>
      )}
    </>
  );
}
