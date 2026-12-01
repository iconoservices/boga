'use client';

import React, { useEffect, useRef } from 'react';

interface VuelosWidgetProps {
  primaryColor?: string; // Sin '#', ej: 'B8130E'
  kiwiUrl?: string;
  /** Cuántos destinos populares muestra el buscador (Kiwi acepta de 1 en adelante; 0 da error). */
  destinos?: number;
}

export default function VuelosWidget({
  primaryColor = 'B8130E',
  kiwiUrl = 'https://kiwi.tpo.lv/QQudEv2V',
  destinos = 4,
}: VuelosWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.innerHTML = '';

    const script = document.createElement('script');
    script.async = true;
    script.charset = 'utf-8';
    script.src = `https://tpemd.com/content?currency=pen&trs=577562&shmarker=781488&from_name=pucallpa_pe&locale=es&powered_by=true&limit=${destinos}&primary_color=${primaryColor}&results_background_color=FFFFFF&form_background_color=FFFFFF&campaign_id=111&promo_id=3411`;

    el.appendChild(script);

    return () => {
      if (el) el.innerHTML = '';
    };
  }, [primaryColor, destinos]);

  return (
    <div className="relative overflow-hidden rounded-2xl bg-white border border-surface-container-highest shadow-sm flex flex-col w-full">
      {/* Cabecera compacta: Rojo Boga */}
      <div className="px-3.5 py-3 sm:px-5 sm:py-3.5 bg-gradient-to-r from-[#B8130E] to-[#cf211b] text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center shrink-0 border border-white/20">
            <span className="material-symbols-outlined text-[22px] text-white rotate-45">flight</span>
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-headline-sm text-sm sm:text-base font-bold leading-tight text-white">
                Vuelos desde Pucallpa
              </h3>
              <span className="bg-white/20 text-white text-[10px] font-label-md px-2 py-0.5 rounded-full font-semibold">
                PCL · Soles (PEN)
              </span>
            </div>
            <p className="text-white/85 font-body-md text-[11px] sm:text-xs leading-snug mt-0.5">
              Compara tarifas a Lima, todo el Perú y el mundo en tiempo real.
            </p>
          </div>
        </div>
      </div>

      {/* Contenedor del Widget Interactivo de Vuelos — aprovechamiento completo del ancho */}
      <div className="p-2.5 sm:p-5 flex flex-col gap-3 w-full">
        <div ref={containerRef} className="tp-flight-widget w-full min-h-[140px] [&>div]:w-full [&_iframe]:w-full" />

        {/* Píldoras de beneficios combinados */}
        <div className="pt-3 px-1.5 sm:px-0 border-t border-surface-container flex items-center justify-between flex-wrap gap-2 text-[11px] text-secondary">
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-primary text-[15px]">verified</span>
            <span>Tarifas actualizadas en vivo</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-primary text-[15px]">savings</span>
            <span>Garantía de mejores precios</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-primary text-[15px]">airplane_ticket</span>
            <span>LATAM, Sky, Star Perú y más</span>
          </div>
        </div>
      </div>
    </div>
  );
}
