"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useOcultarAlScroll } from '@/lib/useOcultarAlScroll';

type TrabajoRef = {
  slug: string;
  puesto: string;
  negocio?: string;
  zona?: string;
};

const LS_SAVED_KEY = 'boga_trabajos_guardados';

function readSaved(): TrabajoRef[] {
  try {
    const raw = localStorage.getItem(LS_SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Cabecera limpia en móvil (< lg) para detalle de empleo: <, Boga Trabajos, compartir y guardar. */
export default function TrabajoDetalleHeader({ trabajo }: { trabajo: TrabajoRef }) {
  const [guardado, setGuardado] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const ocultoScroll = useOcultarAlScroll();

  useEffect(() => {
    setGuardado(readSaved().some((x) => x.slug === trabajo.slug));
  }, [trabajo.slug]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const compartir = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    const title = trabajo.negocio ? `${trabajo.puesto} · ${trabajo.negocio}` : trabajo.puesto;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title,
          text: `${title} en BogaHub Trabajos`,
          url,
        });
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

  const toggleGuardar = () => {
    const list = readSaved();
    const existe = list.some((x) => x.slug === trabajo.slug);
    const next = existe ? list.filter((x) => x.slug !== trabajo.slug) : [trabajo, ...list].slice(0, 40);
    try {
      localStorage.setItem(LS_SAVED_KEY, JSON.stringify(next));
    } catch {}
    setGuardado(!existe);
    setToast(existe ? 'Quitado de guardados' : 'Aviso guardado');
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
              href="/trabajos"
              aria-label="Volver a Trabajos"
              className="w-9 h-9 -ml-2 flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container-high active:scale-90 transition-all shrink-0"
            >
              <span className="material-symbols-outlined text-[24px]">chevron_left</span>
            </Link>
            <Link href="/trabajos" aria-label="Boga Trabajos" className="flex items-center gap-2 min-w-0">
              <img src="/logo-mark.svg" alt="" className="w-7 h-7 shrink-0" />
              <span className="font-headline-sm font-black tracking-tight text-on-surface text-[17px] truncate">
                Boga <span className="text-primary">Trabajos</span>
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={compartir}
              aria-label="Compartir aviso"
              title="Compartir aviso"
              className="w-9 h-9 flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container-high active:scale-90 transition-all"
            >
              <span className="material-symbols-outlined text-[21px]">ios_share</span>
            </button>
            <button
              type="button"
              onClick={toggleGuardar}
              aria-label={guardado ? 'Quitar de guardados' : 'Guardar aviso'}
              aria-pressed={guardado}
              title={guardado ? 'Guardado' : 'Guardar aviso'}
              className={`w-9 h-9 flex items-center justify-center rounded-full hover:bg-surface-container-high active:scale-90 transition-all ${
                guardado ? 'text-primary' : 'text-on-surface'
              }`}
            >
              <span
                className="material-symbols-outlined text-[22px]"
                style={guardado ? { fontVariationSettings: "'FILL' 1" } : undefined}
              >
                bookmark
              </span>
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-full bg-on-surface text-surface font-label-md text-[12px] shadow-lg pointer-events-none animate-in fade-in duration-150">
          {toast}
        </div>
      )}
    </>
  );
}
