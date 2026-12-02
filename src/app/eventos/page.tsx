"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import AppHeader from '@/components/AppHeader';
import { useCart } from '@/context/CartContext';
import { fetchEventos, slugEvento } from '@/lib/eventos';
import { fetchLugares, type Lugar } from '@/lib/lugares';

// Eventos = agenda + descubrimiento local de Pucallpa, estilo plataforma de
// tickets (Joinnus): carrusel destacado, categorías, "a dónde ir" y agenda.
// Contenido de muestra; sin venta de entradas todavía.

type Cat =
  | 'Conciertos' | 'Arte & Cultura' | 'Ferias' | 'Deporte'
  | 'Cine' | 'Cursos y talleres' | 'Comidas & Bebidas' | 'Familia' | 'Fiestas';

const CATEGORIAS: { cat: Cat; icon: string }[] = [
  { cat: 'Conciertos',        icon: 'mic_external_on' },
  { cat: 'Arte & Cultura',    icon: 'palette' },
  { cat: 'Ferias',            icon: 'storefront' },
  { cat: 'Deporte',           icon: 'sports_soccer' },
  { cat: 'Cine',              icon: 'movie' },
  { cat: 'Cursos y talleres', icon: 'school' },
  { cat: 'Comidas & Bebidas', icon: 'restaurant' },
  { cat: 'Familia',           icon: 'family_restroom' },
  { cat: 'Fiestas',           icon: 'celebration' },
];

// Foto de evento/lugar: si no hay imagen (o la dirección falla) muestra un
// fondo de marca en vez del ícono roto con el texto.
function Foto({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  const [falla, setFalla] = useState(false);
  if (!src || falla) {
    return (
      <div className={`${className ?? ''} bg-gradient-to-br from-primary-fixed to-surface-container flex items-center justify-center`} aria-label={alt} role="img">
        <span className="material-symbols-outlined text-primary/40 text-[40px]">celebration</span>
      </div>
    );
  }
  return <img referrerPolicy="no-referrer" src={src} alt={alt} className={className} onError={() => setFalla(true)} />;
}

type Evento = {
  id: string; titulo: string; cat: Cat; descripcion?: string; lugar: string; dia: string; mes: string;
  precio: string; organiza: string; img: string; destacado?: boolean;
  reservable?: boolean; aforo?: number | null; linkEntradas?: string;
  linkPostOriginal?: string;
};

export default function Eventos() {
  const { cartCount, setIsCartOpen } = useCart();
  const [slide, setSlide] = useState(0);
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [lugares, setLugares] = useState<Lugar[]>([]);
  const [lugarAbierto, setLugarAbierto] = useState<Lugar | null>(null);

  useEffect(() => {
    fetchEventos().then(setEventos);
    fetchLugares().then(setLugares);
  }, []);

  // El carrusel de arriba usa los eventos marcados "Destacado" en el admin;
  // si todavia no marcaron ninguno, cae a los primeros 3 para no dejar el
  // carrusel vacio.
  const destacados = eventos.filter((e) => e.destacado);
  const carrusel = destacados.length > 0 ? destacados : eventos.slice(0, 3);

  const next = useCallback(() => setSlide((s) => (carrusel.length ? (s + 1) % carrusel.length : 0)), [carrusel.length]);
  const swipeX = useRef<number | null>(null);
  const prev = () => setSlide((s) => (carrusel.length ? (s - 1 + carrusel.length) % carrusel.length : 0));

  useEffect(() => {
    if (carrusel.length < 2) return;
    const id = setInterval(next, 5000);
    return () => clearInterval(id);
  }, [next, carrusel.length]);

  return (
    <>
      <AppHeader cartCount={cartCount} onCartClick={() => setIsCartOpen(true)} />

      <main className="max-w-[1440px] mx-auto px-container-margin lg:px-6 w-full pt-3 lg:pt-5 flex flex-col gap-5 lg:gap-8 pb-14">

        {/* Destacado a la izquierda + título y categorías a la derecha en escritorio */}
        <div className={carrusel.length > 0 ? 'flex flex-col gap-5 lg:grid lg:grid-cols-[1.25fr_1fr] lg:gap-8 lg:items-center' : 'contents'}>

        {/* Carrusel destacado estilo Market (tarjeta redondeada + puntos debajo) */}
        {carrusel.length > 0 && (
        <section className="w-full">
          <div
            className="relative overflow-hidden rounded-2xl shadow-sm aspect-[16/9.5] sm:aspect-[16/8.5] lg:h-[360px] lg:aspect-auto w-full"
            onTouchStart={(e) => { swipeX.current = e.touches[0].clientX; }}
            onTouchEnd={(e) => {
              if (swipeX.current === null) return;
              const dx = e.changedTouches[0].clientX - swipeX.current;
              swipeX.current = null;
              if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
            }}
          >
            <div
              className="flex h-full transition-transform duration-500 ease-out"
              style={{ transform: `translateX(-${slide * 100}%)` }}
            >
              {carrusel.map((c) => (
                <Link
                  key={c.id}
                  href={`/eventos/${slugEvento(c)}`}
                  className="relative w-full h-full shrink-0 bg-slate-950 flex items-center overflow-hidden cursor-pointer group"
                >
                  <img
                    src={c.img}
                    alt=""
                    aria-hidden
                    className="absolute inset-0 w-full h-full object-cover blur-2xl scale-125 brightness-95 saturate-150 pointer-events-none"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-black/15 pointer-events-none" />

                  <div className="relative z-10 w-full h-full flex items-center justify-between p-4 sm:p-6 gap-3 sm:gap-5">
                    <div className="flex-1 min-w-0 flex flex-col justify-center gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="bg-white text-on-surface rounded-lg px-2 py-0.5 font-extrabold text-[10px] sm:text-xs shadow-sm shrink-0">
                          {c.dia} {c.mes}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 font-extrabold text-[9px] sm:text-[11px] tracking-wider uppercase backdrop-blur-xs">
                          <span className="material-symbols-outlined text-[11px] sm:text-[13px]">celebration</span>
                          Destacado
                        </span>
                      </div>

                      <h2 className="font-extrabold text-white text-base sm:text-xl lg:text-2xl leading-tight line-clamp-2 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
                        {c.titulo}
                      </h2>

                      <div className="flex items-center gap-1.5 text-white/90 text-[11px] sm:text-xs">
                        <span className="material-symbols-outlined text-[14px] text-rose-400 shrink-0">location_on</span>
                        <span className="truncate">{c.lugar}</span>
                        {c.precio && (
                          <span className="text-emerald-300 font-bold shrink-0">· {c.precio}</span>
                        )}
                      </div>

                      <div className="pt-0.5">
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-on-surface font-extrabold text-[11px] sm:text-xs group-hover:scale-105 transition-transform shadow-md">
                          <span>Ver evento</span>
                          <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                        </span>
                      </div>
                    </div>

                    <div className="h-full max-h-full w-[40%] sm:w-[42%] flex items-center justify-center shrink-0">
                      <img
                        src={c.img}
                        alt={c.titulo}
                        className="max-h-full max-w-full w-auto h-auto object-contain rounded-xl shadow-2xl border border-white/20 group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {carrusel.length > 1 && (
              <div className="absolute bottom-2.5 right-2.5 flex gap-1.5 z-20">
                <button
                  type="button"
                  onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); prev(); }}
                  aria-label="Anterior"
                  className="flex w-8 h-8 rounded-full bg-white/90 hover:bg-white items-center justify-center shadow-md active:scale-90 transition-transform"
                >
                  <span className="material-symbols-outlined text-[18px] text-on-surface">chevron_left</span>
                </button>
                <button
                  type="button"
                  onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); next(); }}
                  aria-label="Siguiente"
                  className="flex w-8 h-8 rounded-full bg-white/90 hover:bg-white items-center justify-center shadow-md active:scale-90 transition-transform"
                >
                  <span className="material-symbols-outlined text-[18px] text-on-surface">chevron_right</span>
                </button>
              </div>
            )}
          </div>

          {/* Puntos indicadores afuera abajo, igual que Market */}
          {carrusel.length > 1 && (
            <div className="flex justify-center gap-1.5 mt-2">
              {carrusel.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSlide(i)}
                  aria-label={`Ir al destacado ${i + 1}`}
                  className={`rounded-full transition-all duration-300 ${
                    i === slide ? 'w-4 h-1.5 bg-primary' : 'w-1.5 h-1.5 bg-surface-container-highest'
                  }`}
                />
              ))}
            </div>
          )}
        </section>
        )}

        {/* Categorías */}
        <div className={`flex flex-col gap-3 justify-center ${carrusel.length === 0 ? 'pt-2' : ''}`}>
          <h1 className="font-headline-lg font-extrabold tracking-tight text-on-surface text-base sm:text-lg lg:text-2xl leading-tight">
            Agenda en Pucallpa
          </h1>

          {/* Categorías */}
          <section>
            <div className="flex gap-3.5 overflow-x-auto hide-scrollbar -mx-container-margin px-container-margin lg:mx-0 lg:px-0 pb-1 lg:grid lg:grid-cols-5 lg:gap-x-2 lg:gap-y-3.5 lg:overflow-visible" style={{ scrollbarWidth: 'none' }}>
              <Link
                href="/eventos/agenda"
                className="flex flex-col items-center gap-1.5 shrink-0 w-[64px] lg:w-auto group"
              >
                <span className="w-13 h-13 lg:w-14 lg:h-14 rounded-full flex items-center justify-center transition-all bg-[#f4f3ee] text-primary group-hover:bg-primary-fixed group-hover:scale-105">
                  <span className="material-symbols-outlined text-[22px]">apps</span>
                </span>
                <span className="font-label-md text-[10px] text-center leading-tight text-secondary group-hover:text-primary">Todos</span>
              </Link>
              {CATEGORIAS.map((c) => (
                <Link
                  key={c.cat}
                  href={`/eventos/agenda?cat=${encodeURIComponent(c.cat)}`}
                  className="flex flex-col items-center gap-1.5 shrink-0 w-[64px] lg:w-auto group"
                >
                  <span className="w-13 h-13 lg:w-14 lg:h-14 rounded-full flex items-center justify-center transition-all bg-[#f4f3ee] text-primary group-hover:bg-primary-fixed group-hover:scale-105">
                    <span className="material-symbols-outlined text-[22px]">{c.icon}</span>
                  </span>
                  <span className="font-label-md text-[10px] text-center leading-tight text-secondary group-hover:text-primary">{c.cat}</span>
                </Link>
              ))}
            </div>
          </section>
        </div>

        </div>

        {/* Lugares para visitar */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline-lg text-base sm:text-lg font-extrabold text-on-surface">Lugares para visitar</h2>
          </div>
          <div className="flex gap-3 overflow-x-auto hide-scrollbar -mx-container-margin px-container-margin lg:mx-0 lg:px-0 pb-2 snap-x scroll-pl-container-margin lg:scroll-pl-0" style={{ scrollbarWidth: 'none' }}>
            {lugares.map((l) => (
              <div
                key={l.id}
                onClick={() => setLugarAbierto(l)}
                className="relative min-w-[168px] w-[168px] h-[190px] lg:min-w-[205px] lg:w-[205px] lg:h-[225px] shrink-0 rounded-2xl overflow-hidden snap-start shadow-[0_6px_16px_rgba(0,0,0,0.05)] group cursor-pointer active:scale-[0.98] transition-transform"
              >
                <Foto src={l.img} alt={l.nombre} className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                {l.tag?.toLowerCase().includes('gratis') && (
                  <span className="absolute top-2.5 right-2.5 bg-emerald-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs">Gratis</span>
                )}
                <div className="absolute inset-x-0 bottom-0 p-3">
                  <span className="font-label-md text-[9px] uppercase tracking-wider text-white/75">{l.tag}</span>
                  <h3 className="font-headline-sm text-white text-sm leading-tight mt-0.5">{l.nombre}</h3>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Próximos eventos — estilo limpio igual que el detalle */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline-lg text-base sm:text-lg font-extrabold text-on-surface">Próximos eventos</h2>
            <Link
              href="/eventos/agenda"
              className="text-primary font-bold text-xs bg-primary-fixed px-3 py-1 rounded-full flex items-center gap-0.5 shrink-0 active:scale-95 transition-transform"
            >
              <span>Ver todo</span>
              <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
            </Link>
          </div>
          <div className="flex gap-3 overflow-x-auto hide-scrollbar -mx-container-margin px-container-margin lg:mx-0 lg:px-0 pb-2 snap-x scroll-pl-container-margin lg:scroll-pl-0" style={{ scrollbarWidth: 'none' }}>
            {eventos.map((e) => (
              <Link
                key={e.id}
                href={`/eventos/${slugEvento(e)}`}
                className="min-w-[176px] w-[176px] lg:min-w-[215px] lg:w-[215px] bg-white rounded-2xl overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.04)] border border-black/[0.04] snap-start flex flex-col active:scale-[0.98] transition-all group"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#f4f3ee]">
                  <Foto src={e.img} alt={e.titulo} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  <span className="absolute top-2 left-2 bg-white/95 backdrop-blur-xs text-on-surface text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow-xs">
                    {e.dia} {e.mes}
                  </span>
                </div>
                <div className="p-3 flex flex-col gap-2 flex-1">
                  <h3 className="font-headline-sm text-[13px] sm:text-sm font-bold leading-snug text-on-surface line-clamp-2 group-hover:text-primary transition-colors">
                    {e.titulo}
                  </h3>
                  <div className="mt-auto flex flex-col gap-1.5">
                    <span className="rounded-xl bg-[#f4f3ee] px-2.5 py-1.5 text-[11px] text-secondary flex items-center gap-1 min-w-0">
                      <span className="material-symbols-outlined text-[13px] text-emerald-700 shrink-0">location_on</span>
                      <span className="truncate">{e.lugar || 'Pucallpa'}</span>
                    </span>
                    <span className="rounded-xl bg-emerald-50 border border-emerald-100/80 px-2.5 py-1 text-[11px] font-bold text-emerald-800 truncate flex items-center gap-1">
                      <span className="material-symbols-outlined text-[13px] text-emerald-700 shrink-0">sell</span>
                      <span className="truncate">{e.precio || 'Por confirmar'}</span>
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Sección temática */}
        <section className="relative overflow-hidden rounded-2xl bg-[#0b4d2c] text-white p-5 lg:p-7">
          <div className="absolute -right-10 -top-12 w-56 h-56 bg-white/5 rounded-full blur-2xl" aria-hidden="true" />
          <div className="grid lg:grid-cols-[240px_1fr] gap-5 items-center relative">
            <div>
              <h2 className="font-headline-lg font-extrabold text-xl lg:text-2xl leading-tight">Fiestas de la Selva</h2>
              <p className="text-white/75 font-body-md text-xs sm:text-sm mt-1">Cumbia, ferias y música en vivo.</p>
              <Link
                href="/eventos/agenda?cat=Fiestas"
                className="mt-3.5 bg-white text-on-surface font-label-md text-[12px] font-bold px-4 py-2 rounded-full active:scale-95 transition-transform inline-block w-fit"
              >
                Ver fiestas
              </Link>
            </div>
            <div className="flex gap-3 overflow-x-auto hide-scrollbar pb-1 snap-x" style={{ scrollbarWidth: 'none' }}>
              {eventos.filter((e) => ['Conciertos', 'Fiestas', 'Ferias'].includes(e.cat)).map((e) => (
                <Link key={e.id} href={`/eventos/${slugEvento(e)}`} className="min-w-[148px] w-[148px] shrink-0 snap-start active:scale-[0.98] transition-transform block">
                  <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-white/10">
                    <Foto src={e.img} alt={e.titulo} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-2.5">
                      <span className="font-label-md text-[9px] uppercase tracking-wider text-white/75">{e.dia} {e.mes}</span>
                      <h3 className="font-headline-sm text-white text-[12px] leading-tight line-clamp-2">{e.titulo}</h3>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Cartelera completa — tarjeta limpia */}
        <section className="rounded-2xl bg-[#f4f3ee] border border-black/[0.04] p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-left">
            <h3 className="font-headline-lg font-extrabold text-base sm:text-lg text-on-surface leading-tight">
              Toda la agenda en Pucallpa
            </h3>
            <p className="text-secondary text-xs mt-0.5">
              Filtra por fecha o categoría en un solo lugar.
            </p>
          </div>
          <Link
            href="/eventos/agenda"
            className="bg-primary text-white hover:opacity-95 font-bold text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-sm active:scale-95 transition-all shrink-0 flex items-center gap-1.5"
          >
            <span>Ver agenda completa</span>
            <span className="material-symbols-outlined text-base">arrow_forward</span>
          </Link>
        </section>
      </main>

      {/* Ficha ampliada del lugar */}
      {lugarAbierto && (
        <div
          className="fixed inset-0 z-[80] bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setLugarAbierto(null)}
        >
          <div
            className="bg-white w-full sm:max-w-[480px] sm:rounded-2xl rounded-t-2xl min-h-[92dvh] sm:min-h-0 max-h-[98dvh] pb-[env(safe-area-inset-bottom)] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/10] sm:aspect-[4/3] bg-surface-container-low">
              <Foto src={lugarAbierto.img} alt={lugarAbierto.nombre} className="w-full h-full object-cover" />
              <button
                onClick={() => setLugarAbierto(null)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center"
                aria-label="Cerrar"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="p-5 flex flex-col gap-3">
              <span className="w-fit bg-primary-fixed text-primary text-[10px] font-label-md px-2 py-0.5 rounded-full uppercase tracking-wider">{lugarAbierto.tag}</span>
              <h3 className="font-headline-lg text-xl text-on-surface leading-tight">{lugarAbierto.nombre}</h3>
              {lugarAbierto.descripcion && (
                <p className="text-on-surface font-body-md text-sm leading-relaxed border-t border-surface-container pt-3">
                  {lugarAbierto.descripcion}
                </p>
              )}
              <a
                href={`https://www.google.com/maps/search/${encodeURIComponent(lugarAbierto.nombre + ', Pucallpa')}`}
                target="_blank"
                rel="noreferrer"
                className="mt-1 flex items-center justify-center gap-1.5 bg-primary text-white font-label-md text-sm px-5 py-2.5 rounded-full active:scale-95 transition-transform"
              >
                <span className="material-symbols-outlined text-[16px]">location_on</span>
                Ver en Google Maps
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
