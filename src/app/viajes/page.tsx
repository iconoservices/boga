"use client";

import React, { useEffect, useState } from 'react';
import AppHeader from '@/components/AppHeader';
import ViajesCabecera from '@/components/ViajesCabecera';
import VuelosWidget from '@/components/VuelosWidget';
import { useCart } from '@/context/CartContext';
import { fetchViajes } from '@/lib/viajes';

// Viajes & Transporte desde Pucallpa — directorio de agencias de transporte
// fluvial (rápidos), terrestre (colectivos/buses) y aéreo (vuelos).

type Medio = 'todos' | 'fluvial' | 'terrestre' | 'aereo';

const MENSAJE_PUBLICAR =
  'Hola BogaHub, soy agencia de transporte y quiero contactarme con ustedes para publicar en la sección Pasajes.';

type Ruta = {
  id: string;
  medio: 'fluvial' | 'terrestre' | 'aereo';
  destino: string;
  via: string;
  agencia: string;
  duracion: string;
  frecuencia: string;
  precio: string;
  wsp: string;
  icon: string;
  notas?: string;
};

function waLink(numero: string, texto: string) {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

export default function Viajes() {
  const { cartCount, setIsCartOpen } = useCart();
  const [filtro, setFiltro] = useState<Medio>('todos');

  // Solo rutas reales de /api/viajes (sin ejemplos: si no hay ninguna, se avisa).
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [cargado, setCargado] = useState(false);
  const [wspBoga, setWspBoga] = useState('51987911213');
  const [publicarOpen, setPublicarOpen] = useState(false);

  useEffect(() => {
    fetch('/api/contacto')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.whatsapp) setWspBoga(d.whatsapp); })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!publicarOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setPublicarOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [publicarOpen]);
  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get('medio');
    if (m === 'fluvial' || m === 'terrestre' || m === 'aereo' || m === 'vuelos') {
      setFiltro(m === 'vuelos' ? 'aereo' : m);
    }
  }, []);
  useEffect(() => {
    fetchViajes().then((rows) => { setRutas(rows); setCargado(true); });
  }, []);

  const lista = filtro === 'todos' ? rutas : rutas.filter((r) => r.medio === filtro);

  const conteo = {
    fluvial: rutas.filter((r) => r.medio === 'fluvial').length,
    terrestre: rutas.filter((r) => r.medio === 'terrestre').length,
    aereo: rutas.filter((r) => r.medio === 'aereo').length || 'Kiwi',
  };

  return (
    <>
      <AppHeader cartCount={cartCount} onCartClick={() => setIsCartOpen(true)} />

      <main className="max-w-[1440px] mx-auto px-2.5 sm:px-container-margin lg:px-6 w-full pt-0 sm:pt-4 flex flex-col gap-3.5 sm:gap-5 pb-14">

        <h1 className="sr-only">Pasajes</h1>

        {/* Barra superior estilo tabs limpios igual que Trabajos e Inmuebles */}
        <ViajesCabecera
          activo={filtro}
          onSelect={(m) => {
            setPublicarOpen(false);
            setFiltro(m);
          }}
          onPublicar={() => setPublicarOpen(true)}
          publicarActivo={publicarOpen}
          conteo={{ fluvial: conteo.fluvial, terrestre: conteo.terrestre }}
        />

        {/* Grilla de rutas y contenido según la pestaña seleccionada */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* En Todos y en Vuelos muestra el cotizador completo directamente (por ahora solo hay vuelos) */}
          {(filtro === 'todos' || filtro === 'aereo') && (
            <div className="col-span-full">
              <VuelosWidget primaryColor="B8130E" destinos={4} />
            </div>
          )}

          {/* Si eligió Fluvial o Terrestre y aún no hay rutas cargadas */}
          {cargado && lista.length === 0 && (filtro === 'fluvial' || filtro === 'terrestre') && (
            <div className="col-span-full bg-white rounded-2xl border border-dashed border-surface-container-highest p-8 text-center">
              <span className="material-symbols-outlined text-secondary/40 text-[32px]">{filtro === 'fluvial' ? 'directions_boat' : 'directions_bus'}</span>
              <p className="font-headline-sm text-sm text-on-surface mt-2">
                {`Próximamente: rutas ${filtro === 'fluvial' ? 'fluviales' : 'terrestres'} desde Pucallpa`}
              </p>
              <p className="text-secondary font-body-md text-xs mt-1">
                Si eres empresa de transporte, toca Publicar arriba para anunciar tus horarios.
              </p>
            </div>
          )}
          {lista.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl overflow-hidden shadow-[0_15px_15px_rgba(0,0,0,0.04)] border border-surface-container-highest flex flex-col">
              {/* Header con ícono y destino */}
              <div className={`px-4 py-3 flex items-center gap-3 ${
                r.medio === 'fluvial' ? 'bg-[#1B8EBF]/5' :
                r.medio === 'terrestre' ? 'bg-[#E8894A]/5' : 'bg-[#8B7FD4]/5'
              }`}>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  r.medio === 'fluvial' ? 'bg-[#1B8EBF]/15' :
                  r.medio === 'terrestre' ? 'bg-[#E8894A]/15' : 'bg-[#8B7FD4]/15'
                }`}>
                  <span className={`material-symbols-outlined text-[22px] ${
                    r.medio === 'fluvial' ? 'text-[#1B8EBF]' :
                    r.medio === 'terrestre' ? 'text-[#E8894A]' : 'text-[#8B7FD4]'
                  }`}>{r.icon}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="font-headline-sm text-sm text-on-surface leading-tight">{r.destino}</h4>
                  <span className="font-label-md text-[10px] text-secondary uppercase tracking-wider">
                    {r.medio === 'fluvial' ? 'Rápido fluvial' : r.medio === 'terrestre' ? 'Terrestre' : 'Vuelo'}
                  </span>
                </div>
              </div>

              <div className="p-3 flex flex-col gap-2 flex-1">
                {/* Detalles */}
                <div className="flex flex-col gap-1.5 text-[11px] text-secondary font-label-md">
                  <span className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[13px]">route</span>
                    {r.via}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[13px]">business</span>
                    {r.agencia}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[13px]">schedule</span>
                    {r.duracion} · {r.frecuencia}
                  </span>
                </div>

                {r.notas && (
                  <p className="text-[10px] text-secondary/70 font-body-md bg-surface-container-low rounded-lg px-2.5 py-1.5 mt-0.5">
                    💡 {r.notas}
                  </p>
                )}

                {/* Precio + WhatsApp */}
                <div className="flex items-end justify-between border-t border-surface-container pt-2.5 mt-auto">
                  <div className="flex flex-col">
                    <span className="font-price-lg text-primary text-base leading-none">{r.precio}</span>
                    <span className="text-secondary font-label-md text-[10px] mt-0.5">por persona</span>
                  </div>
                  <a
                    href={waLink(r.wsp, `Hola, vi la ruta "${r.destino}" (${r.medio}) en Viajes de BogaHub. ¿Tienen disponibilidad?`)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 bg-[#25D366] text-white text-[12px] font-label-md px-3 py-1.5 rounded-full active:scale-95 transition-transform"
                  >
                    <span className="material-symbols-outlined text-[15px]" style={{ fontVariationSettings: "'FILL' 1" }}>chat</span>
                    Consultar
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>

        <p className="text-secondary/70 font-body-md text-[11px] text-center pt-2">
          Los horarios y precios son referenciales. Confirma directamente con la agencia antes de viajar. BogaHub solo conecta.
        </p>

        {/* Modal informativo para agencias de transporte (mismo estilo que Trabajos / Inmuebles) */}
        {publicarOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setPublicarOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="publicar-viajes-titulo"
              onClick={(ev) => ev.stopPropagation()}
              className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-surface-container-highest shadow-2xl p-5 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-primary-fixed text-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[22px]">add_business</span>
                  </div>
                  <div className="min-w-0">
                    <h2 id="publicar-viajes-titulo" className="font-headline-sm text-base sm:text-lg font-extrabold text-on-surface leading-tight">
                      ¿Eres agencia de transporte?
                    </h2>
                    <p className="font-body-md text-xs text-secondary mt-0.5">
                      Publica tus rutas en Pasajes de BogaHub
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar"
                  onClick={() => setPublicarOpen(false)}
                  className="w-8 h-8 rounded-full bg-surface-container-low text-secondary flex items-center justify-center hover:bg-surface-container-high active:scale-90 transition shrink-0"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>

              <p className="font-body-md text-xs sm:text-[13px] text-on-surface/80 leading-relaxed">
                Publica gratis los horarios, rutas fluviales o terrestres y tarifas de tu empresa para que los viajeros de Pucallpa te contacten directo.
              </p>

              <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest p-3.5 select-none">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-label-md text-[10px] uppercase tracking-wider text-secondary font-bold">
                    Mensaje que se enviará
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-secondary/80">
                    <span className="material-symbols-outlined text-[12px]">lock</span>
                    Predeterminado
                  </span>
                </div>
                <p className="font-body-md text-xs sm:text-[13px] text-on-surface leading-relaxed">
                  “{MENSAJE_PUBLICAR}”
                </p>
              </div>

              <a
                href={waLink(wspBoga, MENSAJE_PUBLICAR)}
                target="_blank"
                rel="noreferrer"
                onClick={() => setPublicarOpen(false)}
                className="w-full h-11 rounded-2xl bg-[#25D366] hover:bg-[#1ebe5b] text-white font-headline-sm text-sm font-bold flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all"
              >
                <span className="material-symbols-outlined text-[19px]" style={{ fontVariationSettings: "'FILL' 1" }}>chat</span>
                Enviar mensaje por WhatsApp
                <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
              </a>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
