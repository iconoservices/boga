'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useInstalarBoga, navegadorIPhone } from '@/lib/useInstalarBoga';
import { RUTAS_HUB } from '@/lib/rutasHub';

/**
 * Barra flotante «Instala BogaHub» encima del menú inferior (BottomNav).
 */

const LLAVE = 'boga_instalar_aviso';
const ESPERA_DIAS = 3;
const ESPERA_INICIAL_MS = 3_000;
const RUTAS = new Set(['', 'explore', 'promotions', ...RUTAS_HUB.map((r) => r.slice(1))]);

const enModoApp = () =>
  typeof window !== 'undefined' &&
  (!!(window.navigator as unknown as { standalone?: boolean }).standalone || window.matchMedia('(display-mode: standalone)').matches);

export default function InstalarBogaPrompt() {
  const pathname = usePathname();
  const { mostrar, puede, instalar } = useInstalarBoga();
  const [visible, setVisible] = useState(false);

  const permitida = RUTAS.has((pathname || '').split('/')[1] || '');
  const elegible = permitida && mostrar && puede;

  useEffect(() => {
    if (!elegible || enModoApp()) { setVisible(false); return; }
    try { if (Date.now() < Number(localStorage.getItem(LLAVE) || 0)) return; } catch { /* sin almacenamiento */ }
    const timer = setTimeout(() => {
      try { localStorage.setItem(LLAVE, String(Date.now() + ESPERA_DIAS * 86_400_000)); } catch { /* sin almacenamiento */ }
      setVisible(true);
    }, ESPERA_INICIAL_MS);
    return () => clearTimeout(timer);
  }, [elegible]);

  const abierta = visible && elegible;
  useEffect(() => {
    if (abierta) document.documentElement.dataset.instalarBoga = '1';
    else delete document.documentElement.dataset.instalarBoga;
    return () => { delete document.documentElement.dataset.instalarBoga; };
  }, [abierta]);

  if (!abierta) return null;

  const navIPhone = navegadorIPhone();
  const enIPhone = navIPhone !== null;
  const cerrar = () => setVisible(false);
  const agregar = () => { instalar(); cerrar(); };

  return (
    <div
      role="dialog"
      aria-label="Instalar BogaHub"
      className="fixed bottom-[76px] left-3 right-3 md:left-auto md:right-6 md:bottom-6 md:w-[400px] z-[60] bg-[#1a1c22] text-white rounded-2xl px-3.5 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.35)] border border-white/10 flex items-center gap-3"
    >
      <img
        src="/icon-192.png"
        alt="BogaHub"
        className="w-10 h-10 rounded-xl shrink-0 bg-white object-cover"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-tight truncate">Instala BogaHub</p>
        <p className="text-[11px] text-white/75 leading-snug line-clamp-2">
          {enIPhone
            ? `Toca Compartir y "Agregar a inicio" en ${navIPhone === 'safari' ? 'Safari' : 'tu navegador'}`
            : 'Ábrela como app desde tu pantalla de inicio'}
        </p>
      </div>
      {!enIPhone && (
        <button
          type="button"
          onClick={agregar}
          className="px-3.5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shrink-0 cursor-pointer active:scale-95 transition-transform"
        >
          Instalar
        </button>
      )}
      <button
        type="button"
        onClick={cerrar}
        aria-label="Cerrar"
        className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 shrink-0 cursor-pointer"
      >
        <span className="material-symbols-outlined text-[16px]">close</span>
      </button>
    </div>
  );
}
