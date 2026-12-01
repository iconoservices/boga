'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const LS_KEY = 'boga_revista_logo';
const EVT = 'boga:revista-logo';

let cacheMemoria: string | null | undefined;

export function actualizarCacheLogoRevista(url: string | null) {
  const limpio = url?.trim() || null;
  cacheMemoria = limpio;
  try {
    if (limpio) localStorage.setItem(LS_KEY, limpio);
    else localStorage.removeItem(LS_KEY);
    window.dispatchEvent(new CustomEvent(EVT, { detail: limpio }));
  } catch {}
}

/** Lee el logo personalizado de la revista «De la Selva» (site_settings: revista_logo). */
export function useLogoRevista(): string {
  const [logo, setLogo] = useState<string>(() => {
    if (cacheMemoria) return cacheMemoria;
    return '/logo-mark.svg';
  });

  useEffect(() => {
    let vivo = true;
    try {
      const guardado = localStorage.getItem(LS_KEY);
      if (guardado) {
        cacheMemoria = guardado;
        setLogo(guardado);
      }
    } catch {}

    supabase
      .from('site_settings')
      .select('valor')
      .eq('clave', 'revista_logo')
      .maybeSingle()
      .then(({ data, error }) => {
        if (!vivo || error) return;
        const limpio = typeof data?.valor === 'string' ? data.valor.trim() : '';
        cacheMemoria = limpio || null;
        try {
          if (limpio) localStorage.setItem(LS_KEY, limpio);
          else localStorage.removeItem(LS_KEY);
        } catch {}
        setLogo(limpio || '/logo-mark.svg');
      });

    const onCambio = (e: Event) => {
      const val = (e as CustomEvent<string | null>).detail;
      setLogo(val?.trim() || '/logo-mark.svg');
    };
    window.addEventListener(EVT, onCambio);
    return () => {
      vivo = false;
      window.removeEventListener(EVT, onCambio);
    };
  }, []);

  return logo;
}
