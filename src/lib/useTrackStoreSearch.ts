'use client';

import { useEffect, useRef } from 'react';
import { analizarBusqueda, trackSearch } from './busqueda';

/**
 * Registra búsquedas dentro de una tienda (/[slug]) con debounce para no
 * guardar letras sueltas mientras el cliente escribe.
 */
export function useTrackStoreSearch(
  query: string,
  resultsCount: number,
  storeSlug: string,
  enabled = true
) {
  const lastLoggedRef = useRef('');

  useEffect(() => {
    if (!enabled) return;
    const raw = (query || '').trim();
    if (raw.length < 2) return;

    const timer = setTimeout(() => {
      const analyzed = analizarBusqueda(raw);
      if (!analyzed.norm) return;
      const origen = storeSlug ? `/${storeSlug}` : '/tienda';
      const key = `${analyzed.norm}|${resultsCount}|${origen}`;
      if (lastLoggedRef.current === key) return;
      lastLoggedRef.current = key;

      trackSearch({
        query: raw,
        resultsCount,
        productsCount: resultsCount,
        storesCount: 0,
        categoriaDetectada: analyzed.categoriaDetectada,
        origen,
        metadata: {
          tienda: storeSlug,
          grupos: analyzed.matchedGroups.map((g) => g.id),
        },
      });
    }, 1200);

    return () => clearTimeout(timer);
  }, [query, resultsCount, storeSlug, enabled]);
}
