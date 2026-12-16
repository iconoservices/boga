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
  return <span className="font-extrabold">Planes desde S/ {precio.toLocaleString('es-PE', { maximumFractionDigits: 0 })} al mes</span>;
}
