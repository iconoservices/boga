'use client';

// «Planes desde S/ 50 al mes»: el precio más bajo de los planes activos, leído de la base (Cobros → Precios).
// Si viene `initialPrecio` del servidor, se pinta al instante sin destello.

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { PLANES_BASE, cargarPlanes, precioVigente } from '@/lib/planesComerciales';

export default function PrecioDesde({ initialPrecio }: { initialPrecio?: number }) {
  const [precio, setPrecio] = useState(initialPrecio ?? PLANES_BASE[0].precio_mes);
  useEffect(() => {
    if (initialPrecio != null) return;
    cargarPlanes(supabase).then(({ planes }) => {
      const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
      const precios = planes.filter((p) => p.activo && !p.pronto).map((p) => precioVigente(p, hoy)).filter((n) => n > 0);
      if (precios.length) setPrecio(Math.min(...precios));
    });
  }, [initialPrecio]);
  const precioTexto = precio.toLocaleString('es-PE', { maximumFractionDigits: 0 });

  return (
    <a
      href="#precios"
      className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-surface-container-lowest border border-primary/25 shadow-sm hover:border-primary/50 hover:shadow-md transition-all group"
    >
      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-secondary">
        <span className="material-symbols-outlined text-[16px] text-primary">sell</span>
        Planes desde
      </span>
      <span className="h-4 w-px bg-surface-container-highest" aria-hidden="true" />
      <span className="flex items-baseline gap-1">
        <span className="text-2xl font-black text-primary tracking-tight leading-none">
          S/ {precioTexto}
        </span>
        <span className="text-xs font-bold text-on-background">
          al mes
        </span>
      </span>
      <span className="material-symbols-outlined text-[16px] text-primary/70 group-hover:translate-x-0.5 transition-transform">
        arrow_downward
      </span>
    </a>
  );
}
