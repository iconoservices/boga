"use client";

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

const UMBRAL = 64;
const RUTAS_SIN_PTR = ['/admin', '/superadmin', '/repartidor', '/transporte/chofer', '/transporte/pedir'];

function tieneAncestorScrolleado(target: EventTarget | null): boolean {
  let el = target instanceof HTMLElement ? target : null;
  while (el && el !== document.body) {
    if (el.scrollTop > 0) return true;
    const style = window.getComputedStyle(el);
    if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && el.scrollHeight > el.clientHeight && el.scrollTop > 0) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * Pull-to-refresh estilo Facebook para móvil y PWA (iOS/Android):
 * al estar arriba del todo y jalar hacia abajo aparece el indicador
 * circular y, al soltar pasado el umbral, recarga la vista con datos frescos.
 */
export default function PullToRefresh() {
  const pathname = usePathname();
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const estado = useRef({
    activo: false,
    bloqueado: false,
    startX: 0,
    startY: 0,
    pullActual: 0,
  });

  const deshabilitado = RUTAS_SIN_PTR.some((r) => pathname.startsWith(r));

  useEffect(() => {
    if (deshabilitado) return;

    const onTouchStart = (e: TouchEvent) => {
      if (refreshing || e.touches.length !== 1) return;
      if (window.scrollY > 2) return;
      if (document.body.style.overflow === 'hidden' || document.querySelector('[role="dialog"]')) return;
      if (tieneAncestorScrolleado(e.target)) return;

      const t = e.touches[0];
      estado.current = {
        activo: true,
        bloqueado: false,
        startX: t.clientX,
        startY: t.clientY,
        pullActual: 0,
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      const st = estado.current;
      if (!st.activo || st.bloqueado || refreshing || e.touches.length !== 1) return;
      if (window.scrollY > 2) {
        st.activo = false;
        if (st.pullActual > 0) {
          st.pullActual = 0;
          setPull(0);
        }
        return;
      }

      const t = e.touches[0];
      const dx = t.clientX - st.startX;
      const dy = t.clientY - st.startY;

      // Si es gesto horizontal (carrusel) o hacia arriba, soltamos el control.
      if (st.pullActual === 0 && (dy <= 4 || (Math.abs(dx) > 10 && Math.abs(dx) >= Math.abs(dy)))) {
        if (Math.abs(dx) > 10 || dy < -4) st.bloqueado = true;
        return;
      }

      if (dy > 8) {
        const distancia = Math.min(96, Math.pow(dy - 8, 0.82) * 1.45);
        st.pullActual = distancia;
        setPull(distancia);
      }
    };

    const finalizar = () => {
      const st = estado.current;
      if (!st.activo) return;
      const alcanzo = st.pullActual >= UMBRAL;
      st.activo = false;
      st.bloqueado = false;
      st.pullActual = 0;

      if (alcanzo) {
        setRefreshing(true);
        setPull(UMBRAL);
        window.setTimeout(() => {
          window.location.reload();
        }, 240);
      } else {
        setPull(0);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', finalizar, { passive: true });
    window.addEventListener('touchcancel', finalizar, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', finalizar);
      window.removeEventListener('touchcancel', finalizar);
    };
  }, [deshabilitado, refreshing]);

  if (deshabilitado || (pull <= 4 && !refreshing)) return null;

  const listo = refreshing || pull >= UMBRAL;
  const progreso = Math.min(1, pull / UMBRAL);

  return (
    <div
      aria-live="polite"
      className="fixed top-0 left-1/2 z-[120] pointer-events-none transition-transform duration-150 ease-out"
      style={{
        transform: `translate(-50%, ${Math.round(Math.min(72, pull * 0.72))}px)`,
        opacity: refreshing ? 1 : Math.min(1, progreso * 1.15),
      }}
    >
      <div className="flex items-center gap-2 rounded-full bg-white/95 backdrop-blur-md border border-surface-container-highest shadow-[0_8px_24px_rgba(0,0,0,0.14)] px-3.5 py-2">
        <span
          className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
            listo ? 'bg-primary text-white' : 'bg-primary-fixed text-primary'
          }`}
        >
          <span
            className={`material-symbols-outlined text-[16px] leading-none ${refreshing ? 'animate-spin' : ''}`}
            style={!refreshing ? { transform: `rotate(${Math.round(progreso * 260)}deg)` } : undefined}
          >
            refresh
          </span>
        </span>
        <span className="font-label-md text-[11px] font-bold text-on-surface whitespace-nowrap">
          {refreshing ? 'Actualizando...' : listo ? 'Suelta para recargar' : 'Jala para recargar'}
        </span>
      </div>
    </div>
  );
}
