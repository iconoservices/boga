'use client';

import React from 'react';
import Link from 'next/link';

// Encabezado común de Viajes: pestañas estilo unificado (Todos · Fluvial · Terrestre · Vuelos · Publicar).
// Lo usan /viajes (los botones filtran ahí mismo) y /viajes/vuelos (los botones llevan de vuelta a /viajes).

export type MedioViaje = 'todos' | 'fluvial' | 'terrestre' | 'aereo';

const MEDIOS: { id: MedioViaje; label: string; icon: string }[] = [
  { id: 'todos',     label: 'Todos',     icon: 'travel_explore' },
  { id: 'fluvial',   label: 'Fluvial',   icon: 'directions_boat' },
  { id: 'terrestre', label: 'Terrestre', icon: 'directions_bus' },
  { id: 'aereo',     label: 'Vuelos',    icon: 'flight' },
];

interface Props {
  activo: MedioViaje;
  titulo?: string;
  subtitulo?: string;
  /** Si viene, Todos/Fluvial/Terrestre filtran en la misma página (sin navegar). Si no, son enlaces a /viajes. */
  onSelect?: (m: MedioViaje) => void;
  /** Si viene, agrega la pestaña "Publicar" alineada a la derecha igual que Trabajos e Inmuebles. */
  onPublicar?: () => void;
  publicarActivo?: boolean;
  /** Cantidad de rutas por medio; el número solo se muestra si es mayor que 0. */
  conteo?: Partial<Record<MedioViaje, number>>;
}

export default function ViajesCabecera({
  activo,
  titulo,
  subtitulo,
  onSelect,
  onPublicar,
  publicarActivo = false,
  conteo,
}: Props) {
  const colsClass = onPublicar ? 'grid-cols-5' : 'grid-cols-4';

  return (
    <>
      {titulo && (
        <div className="flex flex-col gap-1 px-0.5">
          <h1 className="font-headline-lg font-extrabold tracking-tight text-on-surface text-lg sm:text-xl lg:text-2xl leading-tight">{titulo}</h1>
          {subtitulo && <p className="font-body-md text-secondary text-xs">{subtitulo}</p>}
        </div>
      )}

      {/* Barra superior estilo tabs limpios, igual que Trabajos e Inmuebles */}
      <div className="-mx-2.5 sm:mx-0 bg-white sm:rounded-2xl sm:border sm:border-surface-container-highest border-b border-surface-container-high shadow-[0_2px_8px_rgba(0,0,0,0.02)]">
        <div className={`grid ${colsClass} lg:flex lg:items-center lg:gap-2 lg:px-2`}>
          {MEDIOS.map((m) => {
            const esActivo = activo === m.id && !publicarActivo;
            const n = conteo?.[m.id];
            const clase = `relative flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-2 py-2.5 lg:py-3 lg:px-4 transition-colors active:scale-95 ${
              esActivo ? 'text-primary' : 'text-secondary hover:text-on-surface'
            }`;
            const contenido = (
              <>
                <span className="relative inline-flex">
                  <span
                    className="material-symbols-outlined text-[21px]"
                    style={esActivo ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  >
                    {m.icon}
                  </span>
                  {m.id !== 'todos' && m.id !== 'aereo' && typeof n === 'number' && n > 0 && (
                    <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-primary text-white text-[9px] font-black flex items-center justify-center border border-white">
                      {n > 9 ? '9+' : n}
                    </span>
                  )}
                </span>
                <span className="font-label-md text-[10px] lg:text-xs font-extrabold uppercase tracking-wide lg:tracking-wider truncate max-w-full px-0.5">
                  {m.label}
                </span>
                {esActivo && (
                  <span className="absolute bottom-0 inset-x-2 lg:inset-x-3 h-[2.5px] rounded-full bg-primary" />
                )}
              </>
            );

            if (onSelect) {
              return (
                <button key={m.id} type="button" onClick={() => onSelect(m.id)} className={clase}>
                  {contenido}
                </button>
              );
            }
            return (
              <Link key={m.id} href={m.id === 'todos' ? '/viajes' : `/viajes?medio=${m.id}`} className={clase}>
                {contenido}
              </Link>
            );
          })}

          {onPublicar && (
            <button
              type="button"
              onClick={onPublicar}
              className={`relative flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-2 py-2.5 lg:py-3 lg:px-4 transition-colors active:scale-95 lg:ml-auto lg:rounded-xl ${
                publicarActivo ? 'text-primary' : 'text-secondary hover:text-primary hover:bg-surface-container-low/70'
              }`}
            >
              <span
                className="material-symbols-outlined text-[21px]"
                style={publicarActivo ? { fontVariationSettings: "'FILL' 1" } : undefined}
              >
                add_business
              </span>
              <span className="font-label-md text-[10px] lg:text-xs font-extrabold uppercase tracking-wide lg:tracking-wider truncate max-w-full px-0.5">
                Publicar
              </span>
              {publicarActivo && (
                <span className="absolute bottom-0 inset-x-2 lg:inset-x-3 h-[2.5px] rounded-full bg-primary" />
              )}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
