"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { VERDE, VERDE_CLARO } from '@/lib/revista';
import { useOcultarAlScroll } from '@/lib/useOcultarAlScroll';
import { useLogoRevista } from '@/lib/revistaLogo';

type NotaRef = {
  slug: string;
  titulo: string;
  kicker: string;
  img: string;
  fecha: string;
  dek: string;
};

const LS_SAVED_KEY = 'boga_revista_guardados';

function readSavedSlugs(): NotaRef[] {
  try {
    const raw = localStorage.getItem(LS_SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function useNotaActions(nota: NotaRef) {
  const [guardada, setGuardada] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const list = readSavedSlugs();
    setGuardada(list.some((item) => item.slug === nota.slug));
  }, [nota.slug]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const compartir = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: nota.titulo,
          text: nota.dek,
          url,
        });
        return;
      } catch {
        // Si el usuario cancela, no mostramos error
        return;
      }
    }
    copiarEnlace();
  };

  const copiarEnlace = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      await navigator.clipboard.writeText(url);
      setToast('Enlace copiado');
    } catch {
      setToast('No se pudo copiar');
    }
  };

  const compartirWhatsApp = () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    const msg = `${nota.titulo} — ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const toggleGuardar = () => {
    const list = readSavedSlugs();
    const exists = list.some((item) => item.slug === nota.slug);
    const next = exists ? list.filter((item) => item.slug !== nota.slug) : [nota, ...list].slice(0, 40);
    try {
      localStorage.setItem(LS_SAVED_KEY, JSON.stringify(next));
    } catch {}
    setGuardada(!exists);
    setToast(exists ? 'Quitada de guardados' : 'Nota guardada');
  };

  return { guardada, toast, compartir, copiarEnlace, compartirWhatsApp, toggleGuardar };
}

/** Cabecera limpia de lectura en móvil (< lg): volver (<), marca, compartir y guardar. */
export function RevistaNotaMobileHeader({ nota }: { nota: NotaRef }) {
  const { guardada, toast, compartir, toggleGuardar } = useNotaActions(nota);
  const ocultoScroll = useOcultarAlScroll();
  const logoRevista = useLogoRevista();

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
              href="/revista"
              aria-label="Volver a De la Selva"
              className="w-9 h-9 -ml-2 flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container-high active:scale-90 transition-all shrink-0"
            >
              <span className="material-symbols-outlined text-[24px]">chevron_left</span>
            </Link>
            <Link href="/revista" aria-label="Revista De la Selva" className="flex items-center gap-2 min-w-0">
              <img
                src={logoRevista}
                alt=""
                className={
                  logoRevista !== '/logo-mark.svg'
                    ? 'w-9 h-9 shrink-0 object-contain rounded-lg'
                    : 'w-7 h-7 shrink-0 object-contain rounded-md'
                }
              />
              <span className="font-headline-sm font-black tracking-tight text-on-surface text-[17px] truncate">
                De la <span style={{ color: VERDE_CLARO }}>Selva</span>
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={compartir}
              aria-label="Compartir nota"
              title="Compartir nota"
              className="w-9 h-9 flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container-high active:scale-90 transition-all"
            >
              <span className="material-symbols-outlined text-[21px]">ios_share</span>
            </button>
            <button
              type="button"
              onClick={toggleGuardar}
              aria-label={guardada ? 'Quitar de guardados' : 'Guardar nota'}
              aria-pressed={guardada}
              title={guardada ? 'Guardada' : 'Guardar nota'}
              className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-surface-container-high active:scale-90 transition-all"
              style={guardada ? { color: VERDE } : undefined}
            >
              <span
                className={`material-symbols-outlined text-[22px] ${guardada ? '' : 'text-on-surface'}`}
                style={guardada ? { fontVariationSettings: "'FILL' 1" } : undefined}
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

/** Barra inferior de compartir dentro de la nota. */
export function RevistaNotaCompartirBar({ nota }: { nota: NotaRef }) {
  const { guardada, toast, compartir, copiarEnlace, compartirWhatsApp, toggleGuardar } = useNotaActions(nota);

  return (
    <div className="mt-10 pt-5 border-t border-on-surface/15 flex items-center justify-between gap-3 flex-wrap">
      <div className="flex items-center gap-2.5">
        <span className="font-label-md text-[11px] uppercase tracking-wider text-secondary">Compartir</span>
        <button
          type="button"
          onClick={compartir}
          aria-label="Compartir"
          title="Compartir"
          className="w-8 h-8 rounded-full border border-surface-container-highest flex items-center justify-center text-secondary hover:text-on-surface hover:bg-surface-container-high active:scale-90 transition-all"
        >
          <span className="material-symbols-outlined text-[16px]">ios_share</span>
        </button>
        <button
          type="button"
          onClick={copiarEnlace}
          aria-label="Copiar enlace"
          title="Copiar enlace"
          className="w-8 h-8 rounded-full border border-surface-container-highest flex items-center justify-center text-secondary hover:text-on-surface hover:bg-surface-container-high active:scale-90 transition-all"
        >
          <span className="material-symbols-outlined text-[16px]">link</span>
        </button>
        <button
          type="button"
          onClick={compartirWhatsApp}
          aria-label="Enviar por WhatsApp"
          title="Enviar por WhatsApp"
          className="w-8 h-8 rounded-full border border-surface-container-highest flex items-center justify-center text-secondary hover:text-[#25D366] hover:bg-surface-container-high active:scale-90 transition-all"
        >
          <span className="material-symbols-outlined text-[16px]">chat</span>
        </button>
      </div>

      <div className="flex items-center gap-2">
        {toast && <span className="font-label-md text-[11px] text-secondary">{toast}</span>}
        <button
          type="button"
          onClick={toggleGuardar}
          aria-pressed={guardada}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-surface-container-highest font-label-md text-[11px] text-on-surface hover:bg-surface-container-high active:scale-95 transition-all"
          style={guardada ? { borderColor: VERDE, color: VERDE } : undefined}
        >
          <span
            className="material-symbols-outlined text-[16px]"
            style={guardada ? { fontVariationSettings: "'FILL' 1" } : undefined}
          >
            bookmark
          </span>
          {guardada ? 'Guardada' : 'Guardar'}
        </button>
      </div>
    </div>
  );
}
