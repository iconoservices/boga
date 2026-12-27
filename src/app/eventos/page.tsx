"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import AppHeader from '@/components/AppHeader';
import { useCart } from '@/context/CartContext';
import { fetchEventos, slugEvento, esEventoPasado } from '@/lib/eventos';
import { fetchLugares, type Lugar } from '@/lib/lugares';

// Eventos = agenda + descubrimiento local de Pucallpa.
// Flujo:
//  1. Portada oscura con pósters 3:4 de próximos eventos vigentes + botón "Publicar evento gratis"
//  2. Buscador + filtro rápido por categoría
//  3. Próximos eventos (grilla + "Ver más", eventos pasados en gris al final)
//  4. Lugares para visitar en Pucallpa (filtro Todos / Gratis + "Ver más" + Google Maps)

type Cat =
  | 'Conciertos' | 'Arte & Cultura' | 'Ferias' | 'Deporte'
  | 'Cine' | 'Cursos y talleres' | 'Comidas & Bebidas' | 'Familia' | 'Fiestas';

const CATEGORIAS: { cat: Cat; icon: string }[] = [
  { cat: 'Conciertos', icon: 'mic_external_on' },
  { cat: 'Fiestas', icon: 'celebration' },
  { cat: 'Ferias', icon: 'storefront' },
  { cat: 'Arte & Cultura', icon: 'palette' },
  { cat: 'Comidas & Bebidas', icon: 'restaurant' },
  { cat: 'Deporte', icon: 'sports_soccer' },
  { cat: 'Familia', icon: 'family_restroom' },
  { cat: 'Cursos y talleres', icon: 'school' },
  { cat: 'Cine', icon: 'movie' },
];

const MENSAJE_PUBLICAR =
  'Hola BogaHub, quiero publicar gratis mi evento en la Agenda de Pucallpa. Tengo el flyer, la fecha, el lugar y el precio de entrada.';

function waLink(numero: string, texto: string) {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

function Foto({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  const [falla, setFalla] = useState(false);
  if (!src || falla) {
    return (
      <div
        className={`${className ?? ''} bg-gradient-to-br from-primary-fixed to-surface-container flex items-center justify-center`}
        aria-label={alt}
        role="img"
      >
        <span className="material-symbols-outlined text-primary/40 text-[40px]">celebration</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img referrerPolicy="no-referrer" src={src} alt={alt} className={className} onError={() => setFalla(true)} />
  );
}

type Evento = {
  id: string;
  titulo: string;
  cat: Cat;
  descripcion?: string;
  lugar: string;
  dia: string;
  mes: string;
  fecha?: string;
  precio: string;
  organiza: string;
  img: string;
  destacado?: boolean;
  reservable?: boolean;
  aforo?: number | null;
  linkEntradas?: string;
  linkPostOriginal?: string;
};

export default function Eventos() {
  const { cartCount, setIsCartOpen } = useCart();
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [lugares, setLugares] = useState<Lugar[]>([]);
  const [cargando, setCargando] = useState(true);
  const [catActiva, setCatActiva] = useState<Cat | 'Todos'>('Todos');
  const [soloGratisLugares, setSoloGratisLugares] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [verTodosEventos, setVerTodosEventos] = useState(false);
  const [verTodosLugares, setVerTodosLugares] = useState(false);
  const [lugarAbierto, setLugarAbierto] = useState<Lugar | null>(null);
  const [publicarOpen, setPublicarOpen] = useState(false);
  const [wspBoga, setWspBoga] = useState('51987911213');

  useEffect(() => {
    let vivo = true;
    Promise.all([fetchEventos(), fetchLugares()])
      .then(([ev, lug]) => {
        if (!vivo) return;
        setEventos(ev);
        setLugares(lug);
      })
      .finally(() => {
        if (vivo) setCargando(false);
      });
    fetch('/api/contacto')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (vivo && d?.whatsapp) setWspBoga(d.whatsapp);
      })
      .catch(() => { });
    return () => {
      vivo = false;
    };
  }, []);

  // Cerrar modales con ESC
  useEffect(() => {
    if (!lugarAbierto && !publicarOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLugarAbierto(null);
        setPublicarOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [lugarAbierto, publicarOpen]);

  const vigentes = useMemo(() => eventos.filter((e) => !esEventoPasado(e)), [eventos]);
  const postersPortada = useMemo(() => {
    const dest = vigentes.filter((e) => e.destacado);
    const resto = vigentes.filter((e) => !e.destacado);
    return [...dest, ...resto].slice(0, 8);
  }, [vigentes]);

  const eventosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const lista = eventos.filter((e) => {
      if (catActiva !== 'Todos' && e.cat !== catActiva) return false;
      if (!q) return true;
      return (
        e.titulo.toLowerCase().includes(q) ||
        (e.lugar || '').toLowerCase().includes(q) ||
        (e.cat || '').toLowerCase().includes(q)
      );
    });
    return [...lista].sort((a, b) => Number(esEventoPasado(a)) - Number(esEventoPasado(b)));
  }, [eventos, catActiva, busqueda]);

  const LIMITE_EVENTOS = 4;
  const eventosVisibles = verTodosEventos ? eventosFiltrados : eventosFiltrados.slice(0, LIMITE_EVENTOS);
  const hayMasEventos = eventosFiltrados.length > LIMITE_EVENTOS;

  const lugaresFiltrados = useMemo(
    () => (soloGratisLugares ? lugares.filter((l) => l.tag?.toLowerCase().includes('gratis')) : lugares),
    [lugares, soloGratisLugares],
  );
  const LIMITE_LUGARES = 6;
  const lugaresVisibles = verTodosLugares ? lugaresFiltrados : lugaresFiltrados.slice(0, LIMITE_LUGARES);
  const hayMasLugares = lugaresFiltrados.length > LIMITE_LUGARES;

  const conteoPorCat = useMemo(() => {
    const m: Record<string, number> = {};
    for (const e of vigentes) m[e.cat] = (m[e.cat] || 0) + 1;
    return m;
  }, [vigentes]);

  return (
    <>
      <AppHeader cartCount={cartCount} onCartClick={() => setIsCartOpen(true)} />
      <style>{`
        .ev-nav-sticky { position: sticky; top: 64px; z-index: 30; transition: top 0.3s ease-out; }
        html[data-header-hidden='1'] .ev-nav-sticky { top: 0; }
        @media (min-width: 1024px) {
          .ev-nav-sticky { top: 56px; }
          html[data-sidebar='open'] .ev-nav-sticky { top: 0; }
        }
      `}</style>

      <main className="w-full pb-16">
        {/* ── PORTADA PRINCIPAL: Banda verde selva simétrica con buscador y pósters grandes ── */}
        <section className="relative overflow-hidden bg-gradient-to-r from-[#082d1a] via-[#0d4427] to-[#082d1a] text-white">
          <div className="absolute -right-12 -top-12 w-72 h-72 bg-emerald-400/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -left-16 -bottom-16 w-60 h-60 bg-amber-400/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative max-w-[1360px] mx-auto px-container-margin lg:px-8 py-5 sm:py-6 lg:py-7">
            <div className="grid lg:grid-cols-[minmax(340px,430px)_1fr] gap-6 lg:gap-8 items-center">
              {/* Columna izquierda: título, buscador y acciones */}
              <div className="min-w-0 flex flex-col gap-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-emerald-300">
                    Agenda Pucallpa
                  </span>
                  {!cargando && (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/15 border border-white/15 text-white/95">
                      {vigentes.length} próximos · {lugares.length} lugares
                    </span>
                  )}
                </div>

                <h1 className="font-headline-lg font-black text-2xl sm:text-3xl lg:text-[34px] leading-[1.1] tracking-tight">
                  Eventos &amp; Planes en la Selva
                </h1>

                <p className="text-white/80 font-body-md text-xs sm:text-sm leading-relaxed max-w-[40ch]">
                  Conciertos, fiestas, ferias, cultura y los mejores lugares para visitar en Pucallpa.
                </p>

                {/* Buscador integrado en la portada */}
                <div className="relative w-full mt-1">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#0b4d2c]/70 text-[19px] pointer-events-none">
                    search
                  </span>
                  <input
                    type="search"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar conciertos, fiestas, ferias o locales..."
                    aria-label="Buscar eventos en Pucallpa"
                    className="w-full h-11 pl-10 pr-10 rounded-full bg-white text-on-surface text-xs sm:text-sm placeholder:text-secondary/75 shadow-md border border-white/80 focus:outline-none focus:ring-2 focus:ring-emerald-300/70 transition"
                  />
                  {busqueda && (
                    <button
                      type="button"
                      onClick={() => setBusqueda('')}
                      aria-label="Limpiar búsqueda"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-surface-container text-secondary flex items-center justify-center hover:text-on-surface cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px]">close</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setPublicarOpen(true)}
                    className="bg-white text-[#072f1b] hover:bg-emerald-50 font-bold text-xs px-4 py-2.5 rounded-full active:scale-95 transition inline-flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[16px]">campaign</span>
                    <span>Publicar gratis</span>
                  </button>
                  <Link
                    href="/eventos/agenda"
                    className="bg-white/12 hover:bg-white/20 border border-white/25 text-white font-bold text-xs px-4 py-2.5 rounded-full active:scale-95 transition inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <span>Agenda completa</span>
                    <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                  </Link>
                </div>
              </div>

              {/* Columna derecha: pósters grandes y distribuidos simétricamente */}
              <div className="min-w-0">
                {cargando ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 lg:gap-4">
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="aspect-[4/5] rounded-2xl bg-white/10 animate-pulse"
                      />
                    ))}
                  </div>
                ) : postersPortada.length > 0 ? (
                  <div
                    className={
                      postersPortada.length <= 3
                        ? `flex gap-3 overflow-x-auto hide-scrollbar pb-1 snap-x sm:grid sm:overflow-visible sm:pb-0 sm:gap-3.5 lg:gap-4 ${
                            postersPortada.length === 1
                              ? 'sm:grid-cols-1 sm:max-w-[270px] lg:ml-auto'
                              : postersPortada.length === 2
                                ? 'sm:grid-cols-2 sm:max-w-[520px] lg:ml-auto'
                                : 'sm:grid-cols-3'
                          }`
                        : 'flex gap-3.5 overflow-x-auto hide-scrollbar pb-1 snap-x'
                    }
                    style={{ scrollbarWidth: 'none' }}
                  >
                    {postersPortada.map((e) => (
                      <Link
                        key={e.id}
                        href={`/eventos/${slugEvento(e)}`}
                        className={`shrink-0 snap-start active:scale-[0.98] transition-transform block group ${
                          postersPortada.length <= 3
                            ? 'min-w-[165px] w-[165px] sm:min-w-0 sm:w-full'
                            : 'min-w-[168px] w-[168px] sm:min-w-[195px] sm:w-[195px] lg:min-w-[210px] lg:w-[210px]'
                        }`}
                      >
                        <div className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-white/10 border border-white/15 shadow-lg">
                          <Foto
                            src={e.img}
                            alt={e.titulo}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
                          {e.destacado && (
                            <span className="absolute top-2.5 left-2.5 bg-emerald-500 text-white text-[9.5px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-xs">
                              Destacado
                            </span>
                          )}
                          <div className="absolute inset-x-0 bottom-0 p-3">
                            <span className="font-label-md text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                              {e.dia} {e.mes}
                            </span>
                            <h3 className="font-headline-sm text-white text-[13px] sm:text-sm font-bold leading-snug line-clamp-2 mt-0.5">
                              {e.titulo}
                            </h3>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="w-full rounded-2xl border border-white/15 bg-white/5 p-8 text-center">
                    <p className="text-sm font-bold text-white">¿Tienes un evento próximo en Pucallpa?</p>
                    <p className="text-xs text-white/75 mt-1">Publícalo gratis y llega a toda la ciudad.</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="h-px bg-white/15" />
        </section>

        {/* ── NAV DE CATEGORÍAS (sticky estilo Revista, fijo arriba al hacer scroll) ── */}
        <nav className="ev-nav-sticky bg-surface/95 backdrop-blur-md border-b border-surface-container-high shadow-[0_4px_12px_rgba(0,0,0,0.03)]">
          <div
            className="max-w-[1360px] mx-auto px-container-margin lg:pl-8 lg:pr-16 py-2.5 flex items-center gap-1.5 overflow-x-auto hide-scrollbar"
            style={{ scrollbarWidth: 'none' }}
          >
            <button
              type="button"
              onClick={() => setCatActiva('Todos')}
              className={`shrink-0 px-3.5 py-1.5 rounded-full font-label-md text-[12px] whitespace-nowrap transition-all active:scale-95 cursor-pointer inline-flex items-center gap-1.5 ${
                catActiva === 'Todos'
                  ? 'bg-[#0b4d2c] text-white font-bold shadow-xs'
                  : 'text-secondary hover:text-on-surface hover:bg-surface-container-high'
              }`}
            >
              Todos
            </button>

            {CATEGORIAS.map((c) => {
              const active = catActiva === c.cat;
              const count = conteoPorCat[c.cat] || 0;
              return (
                <button
                  type="button"
                  key={c.cat}
                  onClick={() => setCatActiva(active ? 'Todos' : c.cat)}
                  className={`shrink-0 px-3 py-1.5 rounded-full font-label-md text-[12px] whitespace-nowrap transition-all active:scale-95 cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#0b4d2c] text-white font-bold shadow-xs'
                      : 'text-secondary hover:text-on-surface hover:bg-surface-container-high'
                  }`}
                >
                  <span>{c.cat}</span>
                  {count > 0 && (
                    <span
                      className={`text-[10px] font-bold px-1.5 rounded-full ${
                        active ? 'bg-white/25 text-white' : 'bg-surface-container-high text-on-surface/75'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}

            <Link
              href="/eventos/agenda"
              className="shrink-0 ml-auto px-3.5 py-1.5 rounded-full font-label-md text-[12px] whitespace-nowrap flex items-center gap-1.5 transition-all hover:brightness-95 font-bold border"
              style={{ color: '#0f3d22', backgroundColor: '#e0a72e26', borderColor: '#e0a72e55' }}
            >
              <span className="material-symbols-outlined text-[14px]" style={{ color: '#b67d0b' }}>
                calendar_month
              </span>
              Agenda
            </Link>
          </div>
        </nav>

        <div className="max-w-[1360px] mx-auto px-container-margin lg:px-8 pt-5 flex flex-col gap-8">

        {/* ── SECCIÓN 1: PRÓXIMOS EVENTOS ────────────────────────────────── */}
        <section className="flex flex-col gap-4">
          <div className="flex items-end justify-between gap-3 border-b border-surface-container-highest pb-3">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-primary">
                {catActiva === 'Todos' ? 'Cartelera activa' : `Categoría · ${catActiva}`}
              </span>
              <h2 className="font-headline-lg text-xl sm:text-2xl font-black text-on-surface tracking-tight mt-0.5">
                Próximos eventos
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {(catActiva !== 'Todos' || busqueda.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    setCatActiva('Todos');
                    setBusqueda('');
                  }}
                  className="text-xs font-bold text-secondary hover:text-on-surface px-3 py-1.5 rounded-full bg-surface-container-low cursor-pointer"
                >
                  Limpiar filtros
                </button>
              )}
              <Link
                href="/eventos/agenda"
                className="text-primary font-bold text-xs bg-primary-fixed px-3.5 py-1.5 rounded-full inline-flex items-center gap-1 shrink-0 hover:brightness-95 transition"
              >
                <span>Ver agenda</span>
                <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
              </Link>
            </div>
          </div>

          {cargando ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((k) => (
                <div key={k} className="h-[290px] rounded-2xl bg-surface-container-low animate-pulse" />
              ))}
            </div>
          ) : eventosFiltrados.length === 0 ? (
            <div className="rounded-2xl bg-white border border-surface-container-highest p-8 text-center flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-[36px] text-secondary/40">event_busy</span>
              <p className="font-headline-sm font-bold text-on-surface">
                No hay eventos con ese filtro
              </p>
              <p className="text-xs text-secondary max-w-sm">
                Prueba con otra categoría o limpia la búsqueda para ver toda la cartelera de Pucallpa.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCatActiva('Todos');
                  setBusqueda('');
                }}
                className="mt-2 px-4 py-2 rounded-full bg-primary text-white text-xs font-bold cursor-pointer"
              >
                Ver todos los eventos
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-5">
                {eventosVisibles.map((e) => {
                  const pasado = esEventoPasado(e);
                  return (
                    <Link
                      key={e.id}
                      href={`/eventos/${slugEvento(e)}`}
                      className={`bg-white rounded-2xl overflow-hidden shadow-[0_4px_16px_rgba(0,0,0,0.04)] border border-surface-container-highest hover:border-primary/30 hover:shadow-lg hover:-translate-y-0.5 flex flex-col transition-all group ${pasado ? 'opacity-65 grayscale hover:grayscale-0 hover:opacity-90' : ''
                        }`}
                    >
                      <div className="relative aspect-[16/11] overflow-hidden bg-slate-900 flex items-center justify-center">
                        {e.img && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            aria-hidden
                            src={e.img}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover blur-xl scale-125 opacity-60 pointer-events-none"
                          />
                        )}
                        <Foto
                          src={e.img}
                          alt={e.titulo}
                          className="relative z-[1] w-full h-full object-contain group-hover:scale-[1.04] transition-transform duration-300"
                        />
                        <span className="absolute z-[2] top-2.5 left-2.5 bg-white rounded-xl px-2.5 py-1.5 shadow-md text-center min-w-[44px] leading-none">
                          <span className="block text-[15px] font-black text-on-surface leading-none">{e.dia}</span>
                          <span className="block text-[9px] font-extrabold text-primary uppercase tracking-wider mt-0.5">
                            {e.mes}
                          </span>
                        </span>
                        {pasado ? (
                          <span className="absolute z-[2] top-2.5 right-2.5 bg-zinc-800/90 text-zinc-200 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">
                            Finalizado
                          </span>
                        ) : e.cat ? (
                          <span className="absolute z-[2] top-2.5 right-2.5 bg-black/60 backdrop-blur-xs text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
                            {e.cat}
                          </span>
                        ) : null}
                      </div>

                      <div className="p-4 flex flex-col gap-1.5 flex-1">
                        <h3 className="font-headline-sm text-[15px] font-extrabold leading-snug text-on-surface line-clamp-2 group-hover:text-primary transition-colors">
                          {e.titulo}
                        </h3>
                        <div className="flex items-center gap-1 text-xs text-secondary">
                          <span className="material-symbols-outlined text-[14px] text-secondary/70 shrink-0">
                            location_on
                          </span>
                          <span className="truncate">{e.lugar || 'Pucallpa'}</span>
                        </div>

                        <div className="mt-auto pt-3 border-t border-surface-container flex items-center justify-between gap-2">
                          <span className={`text-xs font-extrabold truncate ${pasado ? 'text-secondary' : 'text-emerald-700'}`}>
                            {pasado ? 'Evento pasado' : e.precio || 'Entrada libre'}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-primary">
                            <span>Ver</span>
                            <span className="material-symbols-outlined text-[14px] transition-transform group-hover:translate-x-0.5">
                              arrow_forward
                            </span>
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>

              {hayMasEventos && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setVerTodosEventos((v) => !v)}
                    className="px-8 py-2.5 bg-white border border-on-surface/25 text-on-surface text-xs font-bold uppercase tracking-[0.18em] hover:bg-on-surface hover:text-white transition cursor-pointer"
                  >
                    {verTodosEventos ? 'Ver menos' : `Ver más (${eventosFiltrados.length - LIMITE_EVENTOS})`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* ── SECCIÓN 2: LUGARES PARA VISITAR EN PUCALLPA ────────────────── */}
        {lugares.length > 0 && (
          <section className="flex flex-col gap-4">
            <div className="flex items-end justify-between gap-3 border-b border-surface-container-highest pb-3 flex-wrap">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-emerald-700">
                  Turismo &amp; Paseos
                </span>
                <h2 className="font-headline-lg text-xl sm:text-2xl font-black text-on-surface tracking-tight mt-0.5">
                  Lugares para visitar en Pucallpa
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSoloGratisLugares(false)}
                  className={`px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${!soloGratisLugares
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-secondary border-surface-container-highest hover:text-on-surface'
                    }`}
                >
                  Todos ({lugares.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSoloGratisLugares(true)}
                  className={`px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${soloGratisLugares
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-secondary border-surface-container-highest hover:text-on-surface'
                    }`}
                >
                  Gratis
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
              {lugaresVisibles.map((l) => (
                <button
                  type="button"
                  key={l.id}
                  onClick={() => setLugarAbierto(l)}
                  className="relative aspect-[4/5] w-full text-left rounded-2xl overflow-hidden shadow-[0_6px_16px_rgba(0,0,0,0.06)] group cursor-pointer active:scale-[0.98] transition-transform"
                >
                  <Foto
                    src={l.img}
                    alt={l.nombre}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                  {l.tag?.toLowerCase().includes('gratis') && (
                    <span className="absolute top-2.5 right-2.5 bg-emerald-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                      Gratis
                    </span>
                  )}
                  <div className="absolute inset-x-0 bottom-0 p-3">
                    <span className="block font-label-md text-[9px] uppercase tracking-wider text-white/75 line-clamp-1">
                      {l.tag}
                    </span>
                    <h3 className="font-headline-sm text-white text-sm font-bold leading-tight mt-0.5 line-clamp-2">
                      {l.nombre}
                    </h3>
                  </div>
                </button>
              ))}
            </div>

            {hayMasLugares && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVerTodosLugares((v) => !v)}
                  className="px-8 py-2.5 bg-white border border-on-surface/25 text-on-surface text-xs font-bold uppercase tracking-[0.18em] hover:bg-on-surface hover:text-white transition cursor-pointer"
                >
                  {verTodosLugares ? 'Ver menos' : `Ver más (${lugaresFiltrados.length - LIMITE_LUGARES})`}
                </button>
              </div>
            )}
          </section>
        )}

        {/* ── CTA FINAL: PUBLICA TU EVENTO GRATIS ────────────────────────── */}
        <section className="rounded-2xl bg-white border border-surface-container-highest p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-2xs">
          <div className="text-center sm:text-left">
            <h3 className="font-headline-lg font-extrabold text-base sm:text-lg text-on-surface leading-tight">
              ¿Organizas un concierto, feria o fiesta en Pucallpa?
            </h3>
            <p className="text-secondary text-xs sm:text-sm mt-0.5">
              Publica gratis tu flyer en la agenda oficial de BogaHub y llega a miles de personas.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPublicarOpen(true)}
            className="bg-primary text-white hover:opacity-95 font-bold text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-sm active:scale-95 transition shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">campaign</span>
            <span>Publicar evento gratis</span>
          </button>
        </section>
        </div>
      </main>

      {/* ── MODAL: PUBLICAR EVENTO (estilo unificado con Pasajes / Trabajos / Inmuebles) ── */}
      {publicarOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="publicar-eventos-titulo"
          onClick={() => setPublicarOpen(false)}
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl border border-surface-container-highest flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]">celebration</span>
                </span>
                <div>
                  <h2
                    id="publicar-eventos-titulo"
                    className="font-headline-sm text-base sm:text-lg font-extrabold text-on-surface leading-tight"
                  >
                    ¿Organizas un evento?
                  </h2>
                  <p className="font-body-md text-xs text-secondary mt-0.5">
                    Publica tu anuncio gratis en BogaHub
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setPublicarOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container-low text-secondary flex items-center justify-center hover:bg-surface-container-high active:scale-90 transition shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <p className="font-body-md text-xs sm:text-[13px] text-on-surface/80 leading-relaxed">
              Envíanos por WhatsApp el <strong>flyer</strong>, la <strong>fecha</strong>, el{' '}
              <strong>lugar</strong> y el <strong>precio</strong> para subir tu evento a la cartelera oficial de Pucallpa.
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
              <span className="material-symbols-outlined text-[19px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                chat
              </span>
              Enviar mensaje por WhatsApp
              <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
            </a>
          </div>
        </div>
      )}

      {/* ── MODAL: FICHA DEL LUGAR ─────────────────────────────────────── */}
      {lugarAbierto && (
        <div
          className="fixed inset-0 z-[80] bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setLugarAbierto(null)}
        >
          <div
            className="bg-white w-full sm:max-w-[480px] sm:rounded-3xl rounded-t-3xl max-h-[90dvh] pb-[env(safe-area-inset-bottom)] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/10] sm:aspect-[4/3] bg-surface-container-low">
              <Foto src={lugarAbierto.img} alt={lugarAbierto.nombre} className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => setLugarAbierto(null)}
                className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-black/55 text-white hover:bg-black/75 flex items-center justify-center cursor-pointer"
                aria-label="Cerrar"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="p-5 sm:p-6 flex flex-col gap-3">
              <span className="w-fit bg-primary-fixed text-primary text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                {lugarAbierto.tag}
              </span>
              <h3 className="font-headline-lg font-black text-xl text-on-surface leading-tight">
                {lugarAbierto.nombre}
              </h3>
              {lugarAbierto.descripcion && (
                <p className="text-on-surface/85 font-body-md text-sm leading-relaxed border-t border-surface-container pt-3">
                  {lugarAbierto.descripcion}
                </p>
              )}
              <a
                href={`https://www.google.com/maps/search/${encodeURIComponent(lugarAbierto.nombre + ', Pucallpa')}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2 flex items-center justify-center gap-1.5 bg-primary text-white font-bold text-sm px-5 py-3 rounded-full active:scale-95 transition"
              >
                <span className="material-symbols-outlined text-[17px]">location_on</span>
                Ver en Google Maps
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
