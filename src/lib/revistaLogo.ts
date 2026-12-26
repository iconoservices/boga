'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const cacheMemoria: Record<string, string | null | undefined> = {};

function emitirCambio(clave: string, lsKey: string, evt: string, url: string | null) {
  const limpio = url?.trim() || null;
  cacheMemoria[clave] = limpio;
  try {
    if (limpio) localStorage.setItem(lsKey, limpio);
    else localStorage.removeItem(lsKey);
    window.dispatchEvent(new CustomEvent(evt, { detail: limpio }));
  } catch {}
}

function useImagenSiteSetting(clave: string, lsKey: string, evt: string, fallback: string, inicial?: string): string {
  const [url, setUrl] = useState<string>(() => (inicial?.trim() || cacheMemoria[clave] || fallback));

  useEffect(() => {
    let vivo = true;
    if (inicial?.trim()) {
      cacheMemoria[clave] = inicial.trim();
      try { localStorage.setItem(lsKey, inicial.trim()); } catch {}
    } else {
      try {
        const guardado = localStorage.getItem(lsKey);
        if (guardado) {
          cacheMemoria[clave] = guardado;
          setUrl(guardado);
        }
      } catch {}
    }

    supabase
      .from('site_settings')
      .select('valor')
      .eq('clave', clave)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!vivo || error) return;
        const limpio = typeof data?.valor === 'string' ? data.valor.trim() : '';
        cacheMemoria[clave] = limpio || null;
        try {
          if (limpio) localStorage.setItem(lsKey, limpio);
          else localStorage.removeItem(lsKey);
        } catch {}
        setUrl(limpio || fallback);
      });

    const onCambio = (e: Event) => {
      const val = (e as CustomEvent<string | null>).detail;
      setUrl(val?.trim() || fallback);
    };
    window.addEventListener(evt, onCambio);
    return () => {
      vivo = false;
      window.removeEventListener(evt, onCambio);
    };
  }, [clave, lsKey, evt, fallback, inicial]);

  return url;
}

export function actualizarCacheLogoRevista(url: string | null) {
  emitirCambio('revista_logo', 'boga_revista_logo', 'boga:revista-logo', url);
}

export function actualizarCacheBannerRevista(url: string | null) {
  emitirCambio('revista_banner', 'boga_revista_banner', 'boga:revista-banner', url);
}

/** Lee el logo personalizado de la revista «De la Selva» (site_settings: revista_logo). */
export function useLogoRevista(inicial?: string): string {
  return useImagenSiteSetting('revista_logo', 'boga_revista_logo', 'boga:revista-logo', '/logo-mark.svg', inicial);
}

/** Lee el banner opcional de fondo para la cabecera editorial de «De la Selva» (site_settings: revista_banner). */
export function useBannerRevista(inicial?: string): string {
  return useImagenSiteSetting('revista_banner', 'boga_revista_banner', 'boga:revista-banner', '', inicial);
}
