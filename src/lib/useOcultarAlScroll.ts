"use client";

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Detecta la dirección del scroll para ocultar barras fijas al bajar (dando más
 * espacio en móvil) y volver a mostrarlas al subir, al inicio o al final.
 */
export function useOcultarAlScroll(activo = true): boolean {
  const pathname = usePathname();
  const [oculto, setOculto] = useState(false);

  useEffect(() => {
    setOculto(false);
    if (!activo) return;

    let lastY = window.scrollY;
    let pivotY = lastY;
    let lastDir = 0;

    const onScroll = () => {
      const y = window.scrollY;
      const alFinal = window.innerHeight + y >= document.documentElement.scrollHeight - 48;
      if (y < 60 || alFinal) {
        setOculto(false);
        pivotY = y;
        lastY = y;
        return;
      }
      const dir = y > lastY ? 1 : y < lastY ? -1 : lastDir;
      if (dir !== lastDir) {
        pivotY = lastY;
        lastDir = dir;
      }
      const delta = y - pivotY;
      if (dir === 1 && delta > 18 && y > 80) {
        setOculto(true);
      } else if (dir === -1 && delta < -14) {
        setOculto(false);
      }
      lastY = y;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname, activo]);

  return activo && oculto;
}
