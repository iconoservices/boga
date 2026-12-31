"use client";

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import { CitySwitcher } from '@/components/CityWaitlist';
import { useCart } from '@/context/CartContext';
import { fetchNotasRevista } from '@/lib/revista';
import { fetchBanners, fetchCatalogo } from '@/lib/catalogo';
import { fetchEventos } from '@/lib/eventos';
import { fetchAlquileres } from '@/lib/alquileres';
import { fetchVentas } from '@/lib/ventas';
import { fetchViajes } from '@/lib/viajes';
import { fetchChamba, haceCuanto } from '@/lib/chamba';
import { fetchSorteos } from '@/lib/sorteos';
import { CarruselSorteos } from '@/components/SorteosCarrusel';
import { fetchLugares } from '@/lib/lugares';
import { BannerOverlay, type BannerStyle } from '@/components/BannerOverlay';
import DigitalizaNegocioBanner from '@/components/DigitalizaNegocioBanner';
import { hrefTienda, hrefProducto, esFuera } from '@/lib/tiendaUrl';
import { MARCA, REDES } from '@/lib/marca';
import {
  armarCatalogoHome, armarChamba, armarInmuebles, armarNotas, armarPromos, armarQueHacer, armarViajes,
  type HomeData, type HomeSlide, type NotaHome,
} from '@/lib/homeShape';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://bogahub.app';

// "/" = el Inicio del lado consumidor. Es el índice vivo de BogaHub: un vistazo a
// cada hub + contenido editorial fresco (SEO). Nada se resuelve acá, solo se
// descubre; cada bloque termina en "Ver todo". Buscador = /explore, B2B = /negocios.
// Los datos llegan ya leídos desde el servidor (app/page.tsx → lib/homeData.ts) y vienen
// dentro del HTML; este componente solo los pinta y anima. Si el servidor no pudo leer una
// sección (`inicial.fallidas`), esa sección se pide desde el navegador, como antes.

// Portada rotativa — un solo banner que va cambiando entre notas REALES de la
// Revista y promos cargadas por el superadmin.
type Slide = HomeSlide;

// Construye la lista de slides con datos REALES: las promos que cargó el superadmin (la primera
// abre el carrusel) intercaladas con las 2 notas más recientes de la Revista. Sin demos: si no
// hay nada, la lista queda vacía y el banner no se muestra.
const SLIDE_GUIA_2025: Slide = {
  kicker: '★ Edición Anual · Pucallpa',
  title: 'Guía Comercial & Turística — Lo mejor de Pucallpa',
  href: '/revista/guia-2025',
  img: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&q=80',
};

function armarSlides(notas: NotaHome[], promos: Slide[]): Slide[] {
  // Si el superadmin cargó banners para el Inicio, se muestran ÚNICAMENTE esos banners
  // en el orden exacto configurado en el panel, sin inyecciones ocultas.
  if (promos.length > 0) {
    return promos;
  }
  const rev: Slide[] = notas.slice(0, 2).map((n) => ({
    kicker: `Revista · ${n.kicker}`,
    title: n.titulo,
    href: `/revista/${n.slug}`,
    img: n.img,
  }));
  // Solo como respaldo si no hay ningún banner cargado en superadmin:
  return [rev[0], SLIDE_GUIA_2025, rev[1]].filter(Boolean) as Slide[];
}

// Los 6 Portales de BogaHub — el lanzador de la ciudad (Negocios va abajo en su propia tarjeta destacada).
const PORTALES = [
  { href: '/explore', label: 'Market', icon: 'storefront', sub: 'Tiendas, comida y productos', color: '#E8894A' },
  { href: '/eventos', label: 'Agenda', icon: 'celebration', sub: 'Agenda, conciertos y planes', color: '#EBB05C' },
  // { href: '/transporte',  label: 'Taxi Seguro', icon: 'local_taxi',          sub: 'Te llevamos con chofer verificado',  color: '#E4655A' },
  { href: '/trabajos', label: 'Trabajos', icon: 'construction', sub: 'Empleos y oficios locales', color: '#3E9B5F' },
  { href: '/viajes', label: 'Pasajes', icon: 'flight', sub: 'Vuelos desde Pucallpa', color: '#1B8EBF' },
  { href: '/inmuebles', label: 'Inmuebles', icon: 'real_estate_agent', sub: 'Alquiler y venta en la zona', color: '#8B7FD4' },
  // { href: '/sorteos',     label: 'Sorteos',     icon: 'confirmation_number', sub: 'Te hacemos ganar con tus compras',  color: '#2E9B76' },
  { href: '/revista', label: 'Revista', icon: 'menu_book', sub: 'Crónicas y cultura amazónica', color: '#D97742' },
];

// Guía rápida — "¿Primera vez en Pucallpa?". 6 necesidades, cada tarjeta
// manda al portal que la resuelve; la guía completa (clima, plata, etc.)
// vive en /guia. Tarjetas compactas (ícono + texto), sin foto.
const GUIA_PUCALLPA = [
  { href: '/inmuebles', icon: 'real_estate_agent', titulo: 'Dónde quedarte', sub: 'Alquiler y venta de cuartos, casas y terrenos', color: '#8B7FD4', img: '/guia/donde-quedarte.jpg' },
  // { href: '/transporte', icon: 'local_taxi',   titulo: 'Cómo moverte',   sub: 'Mototaxi, auto o moto con chofer verificado',       color: '#E4655A', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8d/Jir%C3%B3n_Sucre_Pucallpa.jpg/500px-Jir%C3%B3n_Sucre_Pucallpa.jpg' },
  { href: '/eventos', icon: 'map', titulo: 'Qué hacer', sub: 'Yarinacocha, Boquerón, ferias y agenda cultural', color: '#EBB05C', img: '/guia/que-hacer.jpg' },
  { href: '/market?cat=Comida', icon: 'ramen_dining', titulo: 'Dónde comer', sub: 'Huariques, menús del día y cocina de la selva', color: '#E8894A', img: '/guia/donde-comer.jpg' },
  { href: '/trabajos', icon: 'construction', titulo: 'Buscar trabajo', sub: 'Técnicos de confianza y bolsa de empleo local', color: '#3E9B5F', img: '/guia/buscar-trabajo.jpg' },
  { href: '/explore', icon: 'storefront', titulo: 'Qué comprar', sub: 'Pescado y carne fresca, abarrotes y artesanía', color: '#D97742', img: '/guia/que-comprar.jpg' },
];

// Atajo a /negocios compartido vía DigitalizaNegocioBanner.

function SectionHead({ title, href, cta = 'Ver todo', sub }: { title: string; href: string; cta?: string; sub?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-headline-lg font-extrabold tracking-tight text-on-surface text-[17px] sm:text-xl lg:text-2xl leading-tight">
          {title}
        </h2>
        {sub && <p className="font-body-md text-secondary text-[11px] sm:text-xs mt-0.5">{sub}</p>}
      </div>
      <Link
        href={href}
        className="group font-label-md text-[11px] sm:text-xs font-bold text-primary bg-primary/[0.08] hover:bg-primary/15 px-2.5 py-1 rounded-full shrink-0 inline-flex items-center gap-0.5 whitespace-nowrap transition-colors"
      >
        <span>{cta}</span>
        <span className="material-symbols-outlined text-[14px] transition-transform group-hover:translate-x-0.5">arrow_forward</span>
      </Link>
    </div>
  );
}

const CAROUSEL = "flex gap-3 overflow-x-auto hide-scrollbar -mx-container-margin px-container-margin lg:mx-0 lg:px-0 pb-2 snap-x scroll-pl-container-margin lg:scroll-pl-0";

// Un solo banner de portada que rota entre notas de la Revista y promos.
// Mismo diseño en móvil y escritorio: foto a sangre, deslizable con el dedo (swipe),
// puntos de posición y botón "Ir" abajo a la derecha cuando el banner tiene enlace activo.
function PortadaCarrusel({ notas, promos, style, cargando }: { notas: NotaHome[]; promos: Slide[]; style: BannerStyle; cargando: boolean }) {
  const slides = React.useMemo(() => armarSlides(notas, promos), [notas, promos]);
  const [i, setI] = useState(0);
  const [dragX, setDragX] = useState(0);
  const n = slides.length;

  const touchStartX = React.useRef<number | null>(null);
  const touchStartY = React.useRef<number | null>(null);
  const ejeBloqueado = React.useRef<'x' | 'y' | null>(null);
  const didSwipe = React.useRef(false);
  const pausaHasta = React.useRef(0);

  // Si cambia la cantidad de slides (llegan las notas reales), no dejar el
  // índice fuera de rango.
  useEffect(() => { setI((v) => (v < n ? v : 0)); }, [n]);

  const next = useCallback(() => setI((v) => (n ? (v + 1) % n : 0)), [n]);
  const prev = useCallback(() => setI((v) => (n ? (v - 1 + n) % n : 0)), [n]);

  useEffect(() => {
    if (n < 2) return;
    const id = setInterval(() => {
      if (Date.now() < pausaHasta.current || touchStartX.current !== null) return;
      next();
    }, 6000);
    return () => clearInterval(id);
  }, [next, n]);

  const onTouchStart = (e: React.TouchEvent) => {
    if (n < 2) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    ejeBloqueado.current = null;
    didSwipe.current = false;
    pausaHasta.current = Date.now() + 6000;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.touches[0].clientX - touchStartX.current;
    const dy = e.touches[0].clientY - touchStartY.current;
    if (!ejeBloqueado.current && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      ejeBloqueado.current = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (ejeBloqueado.current === 'x') {
      didSwipe.current = true;
      setDragX(dx);
    }
  };

  const onTouchEnd = () => {
    if (ejeBloqueado.current === 'x' && Math.abs(dragX) > 45 && n > 1) {
      if (dragX < 0) next();
      else prev();
      pausaHasta.current = Date.now() + 6000;
    }
    touchStartX.current = null;
    touchStartY.current = null;
    ejeBloqueado.current = null;
    setDragX(0);
  };

  // Mientras llegan los datos reales: recuadro gris neutro (nunca un flyer de muestra).
  if (cargando) {
    return (
      <div className="w-full">
        <div className="bg-surface-container-low animate-pulse aspect-video lg:rounded-2xl" aria-hidden="true" />
      </div>
    );
  }
  if (n === 0) return null;

  const slideActual = slides[i];
  const linkActual = slideActual?.href?.trim() || '';

  return (
    <div className="w-full">
      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        className="relative overflow-hidden lg:rounded-2xl bg-surface-container-low shadow-sm aspect-video touch-pan-y select-none"
      >
        <div
          className={`flex h-full ${dragX !== 0 ? 'transition-none' : 'transition-transform duration-500 ease-out'}`}
          style={{ transform: `translateX(calc(-${i * 100}% + ${dragX}px))` }}
        >
          {slides.map((s, idx) => {
            const href = s.href?.trim() || '';
            const contenido = (
              <>
                {s.esEvento ? (
                  <div className="relative w-full h-full overflow-hidden bg-slate-950 flex items-center">
                    {/* Fondo difuminado vivo y colorido del mismo flyer */}
                    <img
                      src={s.img}
                      alt=""
                      aria-hidden
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      className="absolute inset-0 w-full h-full object-cover blur-2xl scale-125 brightness-95 saturate-150 pointer-events-none"
                    />
                    {/* Degradado suave para asegurar lectura perfecta del texto en el lado izquierdo */}
                    <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/15 pointer-events-none" />

                    {/* 2 Columnas: Izquierda texto y detalles, Derecha flyer completo */}
                    <div className="relative z-10 w-full h-full flex items-center justify-between px-4 pt-3.5 pb-7 sm:px-8 sm:pt-7 sm:pb-9 lg:px-10 lg:pt-8 lg:pb-10 gap-3.5 sm:gap-6">
                      <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5 sm:gap-2.5">
                        {s.kicker && (
                          <div className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 font-extrabold text-[9px] sm:text-xs tracking-wider uppercase w-fit max-w-full truncate backdrop-blur-xs shadow-xs">
                            <span className="material-symbols-outlined text-[11px] sm:text-[14px] shrink-0">celebration</span>
                            <span className="truncate">{s.kicker}</span>
                          </div>
                        )}
                        <h2 className="font-extrabold text-white text-[14px] sm:text-2xl lg:text-3xl leading-snug sm:leading-tight line-clamp-2 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
                          {s.title}
                        </h2>
                        {s.sub && (
                          <p className="text-white/85 text-[11px] sm:text-sm line-clamp-1 sm:line-clamp-2 max-w-md drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
                            {s.sub}
                          </p>
                        )}
                        <div className="pt-0.5 sm:pt-1">
                          <span className="inline-flex items-center gap-1 px-3 py-1 sm:px-4 sm:py-2 rounded-full bg-white text-slate-900 font-extrabold text-[10px] sm:text-xs lg:text-sm group-hover:bg-emerald-400 group-hover:text-slate-950 transition-colors shadow-lg">
                            <span>Ver evento</span>
                            <span className="material-symbols-outlined text-[13px] sm:text-[16px]">arrow_forward</span>
                          </span>
                        </div>
                      </div>

                      {/* Flyer completo a la derecha, sin recortar y ajustado a su proporción real */}
                      <div className="w-[34%] sm:w-[36%] h-full flex items-center justify-center shrink-0">
                        <img
                          src={s.img}
                          alt={s.title}
                          loading={idx === 0 ? 'eager' : 'lazy'}
                          fetchPriority={idx === 0 ? 'high' : 'auto'}
                          className="max-h-full max-w-full w-auto h-auto object-contain rounded-xl sm:rounded-2xl shadow-[0_10px_28px_rgba(0,0,0,0.55)] ring-1 ring-white/25 group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      </div>
                    </div>
                  </div>
                ) : s.pura ? (
                  <>
                    <img src={s.img} alt="" aria-hidden loading={idx === 0 ? 'eager' : 'lazy'} className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-60" />
                    <img src={s.img} alt={s.title} loading={idx === 0 ? 'eager' : 'lazy'} fetchPriority={idx === 0 ? 'high' : 'auto'} className="absolute inset-0 w-full h-full object-contain" />
                  </>
                ) : (
                  <img src={s.img} alt={s.title} loading={idx === 0 ? 'eager' : 'lazy'} fetchPriority={idx === 0 ? 'high' : 'auto'} className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
                )}
                {s.portrait && (
                  <div className="absolute top-3 left-3 lg:top-5 lg:left-5 w-16 h-16 lg:w-24 lg:h-24 rounded-full overflow-hidden border-4 border-white shadow-xl z-10">
                    <img src={s.portrait} alt="" className="w-full h-full object-cover" />
                  </div>
                )}
                {!s.esEvento && <BannerOverlay style={style} tag={s.kicker} title1={s.title} />}
              </>
            );

            if (!href) {
              return (
                <div key={`${idx}-sin-link`} className="group relative w-full h-full shrink-0">
                  {contenido}
                </div>
              );
            }
            if (esFuera(href)) {
              return (
                <a
                  key={`${idx}-${href}`}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => { if (didSwipe.current) { e.preventDefault(); didSwipe.current = false; } }}
                  className="group relative w-full h-full shrink-0"
                >
                  {contenido}
                </a>
              );
            }
            return (
              <Link
                key={`${idx}-${href}`}
                href={href}
                onClick={(e) => { if (didSwipe.current) { e.preventDefault(); didSwipe.current = false; } }}
                className="group relative w-full h-full shrink-0"
              >
                {contenido}
              </Link>
            );
          })}
        </div>

        {/* Botón "Ir" donde iban los controles de cambio, visible solo si el banner tiene link activado y no es evento (eventos ya tienen "Ver evento") */}
        {linkActual && !slideActual?.esEvento && (
          esFuera(linkActual) ? (
            <a
              href={linkActual}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-white/95 hover:bg-white text-on-surface font-headline-sm text-xs font-extrabold shadow-md active:scale-95 transition-all"
            >
              <span>Ir</span>
              <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
            </a>
          ) : (
            <Link
              href={linkActual}
              className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-white/95 hover:bg-white text-on-surface font-headline-sm text-xs font-extrabold shadow-md active:scale-95 transition-all"
            >
              <span>Ir</span>
              <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
            </Link>
          )
        )}

        {n > 1 && (
          <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 z-10 pointer-events-none">
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setI(idx);
                  pausaHasta.current = Date.now() + 6000;
                }}
                aria-label={`Ir al banner ${idx + 1}`}
                className={`pointer-events-auto h-1.5 rounded-full transition-all ${idx === i ? 'w-5 bg-white' : 'w-1.5 bg-white/50'}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Panel "Todo Pucallpa en una sola app": buscador "¿Qué buscas hoy?" arriba + 6 secciones en 2 por fila.
function PortalesPanel() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState('');

  const buscar = (e: React.FormEvent) => {
    e.preventDefault();
    const q = busqueda.trim();
    router.push(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore');
  };

  return (
    <div className="hidden lg:block px-container-margin lg:px-0 pt-5 lg:pt-0 lg:relative lg:min-h-0">
      <div className="panel-portales flex flex-col gap-3.5 lg:absolute lg:inset-0 lg:gap-2.5 lg:justify-between">
        {/* ¿Qué buscas hoy? (solo desktop aquí; en móvil va encima del banner) */}
        <form onSubmit={buscar} className="hidden lg:flex flex-col gap-1.5">
          <div>
            <h2 className="font-headline-lg font-extrabold tracking-tight text-on-surface text-lg sm:text-xl leading-tight">
              ¿Qué buscas hoy?
            </h2>
            <p className="font-body-md text-secondary text-xs mt-0.5">
              Descubre todo lo que ofrece tu ciudad.
            </p>
          </div>
          <div className="relative flex items-center w-full mt-0.5">
            <span className="material-symbols-outlined absolute left-3.5 text-secondary/70 text-[19px] pointer-events-none">
              search
            </span>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar negocios, productos y lugares..."
              className="w-full h-11 pl-10 pr-10 rounded-2xl bg-white lg:bg-surface-container-low/90 border border-surface-container-highest text-sm text-on-surface placeholder:text-secondary/75 focus:outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/15 transition-all"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-3 w-6 h-6 rounded-full bg-surface-container text-secondary flex items-center justify-center hover:text-on-surface active:scale-90 transition"
              >
                <span className="material-symbols-outlined text-[15px]">close</span>
              </button>
            )}
          </div>
        </form>

        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-headline-lg font-extrabold tracking-tight text-on-surface text-base sm:text-lg lg:text-[18px] lg:whitespace-nowrap leading-tight">
              Todo Pucallpa en un solo lugar
            </h2>
            <p className="panel-portales-sub font-body-md text-secondary text-xs mt-0.5 max-w-[52ch]">
              <span className="lg:hidden">Todo lo que necesitas en la ciudad, en un solo lugar.</span>
              <span className="hidden lg:inline">Comercio, eventos, empleo, viajes, inmuebles y cultura en tiempo real.</span>
            </p>
          </div>
          <span className="panel-portales-sinc hidden sm:flex lg:hidden 2xl:flex items-center gap-1.5 font-label-md text-[10px] text-secondary shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0F8A55] animate-pulse" />
            Sincronizado
          </span>
        </div>

        <div className="grid grid-cols-3 lg:grid-cols-2 lg:grid-rows-3 gap-2 lg:gap-2.5 lg:flex-1 lg:min-h-0">
          {PORTALES.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              className="group flex flex-col sm:flex-row items-center text-center sm:text-left gap-1.5 sm:gap-2.5 lg:gap-3 px-2 py-2.5 sm:px-3 lg:px-3.5 lg:py-0 lg:h-full lg:min-h-0 bg-white border border-surface-container-highest rounded-2xl shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-md hover:border-primary/30 active:scale-[0.98] transition-all min-w-0"
            >
              <span
                className="w-10 h-10 lg:w-[clamp(30px,7cqh,42px)] lg:h-[clamp(30px,7cqh,42px)] rounded-xl flex items-center justify-center shadow-xs shrink-0 group-hover:scale-105 transition-transform"
                style={{ backgroundColor: p.color }}
              >
                <span className="material-symbols-outlined text-white text-[20px] lg:text-[length:clamp(16px,3.8cqh,22px)]" style={{ fontVariationSettings: "'FILL' 1" }}>{p.icon}</span>
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block font-headline-sm text-[13px] sm:text-sm font-extrabold text-on-surface truncate group-hover:text-primary transition-colors">
                  {p.label}
                </span>
                <span className="block font-body-md text-[10px] sm:text-[11px] text-secondary line-clamp-1 mt-0.5">
                  {p.sub}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function HomeClient({ inicial }: { inicial: HomeData }) {
  const { cartCount, setIsCartOpen } = useCart();

  const [d, setD] = useState<HomeData>(inicial);
  // Secciones que el servidor no pudo leer y que aún faltan por llegar desde el navegador.
  const [pendientes, setPendientes] = useState<string[]>(inicial.fallidas);

  // Plan B: solo si el servidor no pudo leer alguna sección (p. ej. Supabase caído justo al generar
  // la página), esa sección se pide desde acá con los mismos endpoints cacheados y las mismas
  // transformaciones de siempre. En el caso normal no hace ninguna llamada.
  useEffect(() => {
    if (inicial.fallidas.length === 0) return;
    let vivo = true;
    const pide = (s: HomeData['fallidas'][number], cargar: () => Promise<Partial<HomeData>>) => {
      if (!inicial.fallidas.includes(s)) return;
      cargar().then((parcial) => {
        if (!vivo) return;
        setD((v) => ({ ...v, ...parcial }));
        setPendientes((p) => p.filter((x) => x !== s));
      });
    };
    pide('revista', async () => ({ notas: armarNotas(await fetchNotasRevista()) }));
    pide('promos', async () => {
      const { banners, style } = await fetchBanners('home');
      return { promos: armarPromos(banners), bannerStyle: style };
    });
    pide('agenda', async () => {
      const [eventos, lugares] = await Promise.all([fetchEventos(), fetchLugares()]);
      return { queHacer: armarQueHacer(eventos, lugares) };
    });
    pide('chamba', async () => {
      const { empleos, oficios } = await fetchChamba();
      return armarChamba(empleos, oficios);
    });
    pide('sorteos', async () => ({ sorteos: (await fetchSorteos()).filter((x) => x.status === 'abierto') }));
    pide('viajes', async () => ({ viajes: armarViajes(await fetchViajes()) }));
    pide('inmuebles', async () => {
      const [alq, vta] = await Promise.all([fetchAlquileres(), fetchVentas()]);
      return { inmuebles: armarInmuebles(alq, vta) };
    });
    pide('catalogo', async () => {
      const { stores, products } = await fetchCatalogo();
      return armarCatalogoHome(stores, products);
    });
    return () => { vivo = false; };
  }, [inicial]);

  const { notas: notasRevista, promos: promoBanners, bannerStyle, queHacer, empleos: empleosHome, oficios: oficiosHome,
    sorteos: sorteosHome, viajes: viajesHome, inmuebles: inmueblesHome, productos: comidaProducts, tiendasComida } = d;

  const masRevista = notasRevista.map((n) => ({ key: n.slug, href: `/revista/${n.slug}`, cat: n.kicker, title: n.titulo, img: n.img }));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}#organizacion`,
        name: MARCA.nombre,
        alternateName: [...MARCA.alias],
        url: SITE_URL,
        logo: `${SITE_URL}/icon.png`,
        description: MARCA.descripcion,
        areaServed: { '@type': 'City', name: MARCA.ciudad },
        ...(REDES.length ? { sameAs: REDES } : {}),
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}#sitio`,
        name: 'BogaHub · Directorio Comercial y Turístico de Pucallpa',
        url: SITE_URL,
        inLanguage: 'es-PE',
        publisher: { '@id': `${SITE_URL}#organizacion` },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${SITE_URL}/market?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <AppHeader cartCount={cartCount} onCartClick={() => setIsCartOpen(true)} showLocation={false} />

      {/* En móvil: "¿Qué buscas hoy?" + buscador encima del banner */}
      <BuscadorMovilInicio />

      {/* Portada rotativa + panel "Los Portales de BogaHub" (lado a lado en escritorio) */}
      <div className="max-w-[1440px] mx-auto w-full px-container-margin lg:px-8 pt-1.5 pb-3 lg:pt-6 lg:pb-0 bg-white lg:bg-transparent">
        <div className="lg:grid lg:grid-cols-[1.7fr_1fr] lg:gap-5 lg:items-stretch">
          <div className="rounded-2xl overflow-hidden shadow-[0_6px_22px_rgba(0,0,0,0.07)] lg:shadow-none ring-1 ring-black/[0.05] lg:ring-0">
            <PortadaCarrusel notas={notasRevista} promos={promoBanners} style={bannerStyle} cargando={pendientes.includes('revista') || pendientes.includes('promos')} />
          </div>
          <PortalesPanel />
        </div>

        {/* En móvil: accesos rápidos estilo super-app justo debajo del banner */}
        <div className="lg:hidden grid grid-cols-3 gap-2 pt-3.5">
          {PORTALES.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              className="group flex items-center gap-2 px-2.5 py-2 rounded-2xl bg-surface-container-low/75 hover:bg-surface-container border border-black/[0.04] active:scale-[0.97] transition-all min-w-0"
            >
              <span
                className="w-8 h-8 rounded-xl flex items-center justify-center shadow-xs shrink-0"
                style={{ backgroundColor: p.color }}
              >
                <span className="material-symbols-outlined text-white text-[17px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                  {p.icon}
                </span>
              </span>
              <span className="font-headline-sm text-[12px] font-extrabold text-on-surface truncate leading-tight">
                {p.label}
              </span>
            </Link>
          ))}
        </div>
      </div>

      <main className="max-w-[1440px] mx-auto w-full flex flex-col gap-3 lg:gap-8 pt-3 pb-10 lg:pt-8 lg:pb-12 px-container-margin lg:px-8">

        {/* Lo que se pide en Market — productos reales de todas las categorías */}
        {comidaProducts.length > 0 && (
          <section className="-mx-container-margin lg:mx-0 bg-white lg:border lg:border-surface-container-highest lg:rounded-2xl py-4 px-container-margin lg:p-5 lg:shadow-xs flex flex-col gap-3.5">
            <SectionHead title="Lo que se pide en Market" href="/market" cta="Ver todo" />
            <div className={CAROUSEL} style={{ scrollbarWidth: 'none' }}>
              {comidaProducts.map((p) => {
                const target = hrefProducto(p.storeSlug, p.storeExternalUrl, p.id);
                const enOferta = Boolean(p.priceAnterior && p.priceAnterior > p.price);
                return (
                  <Link
                    href={target}
                    key={p.id}
                    target={esFuera(target) ? '_blank' : undefined}
                    rel={esFuera(target) ? 'noopener' : undefined}
                    className="group bg-white border border-black/[0.06] rounded-2xl overflow-hidden shadow-[0_3px_12px_rgba(0,0,0,0.04)] hover:border-primary/30 hover:shadow-md transition-all min-w-[152px] w-[152px] sm:min-w-[168px] sm:w-[168px] snap-start shrink-0 flex flex-col"
                  >
                    <div className="relative aspect-square bg-surface-container-low overflow-hidden">
                      <img loading="lazy" src={p.image} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      {enOferta && (
                        <span className="absolute top-2 left-2 bg-red-600 text-white text-[9px] font-black uppercase tracking-wide px-2 py-0.5 rounded-full shadow-xs">
                          Oferta
                        </span>
                      )}
                    </div>
                    <div className="p-2.5 flex flex-col gap-1 flex-1">
                      <span className="font-label-md text-[9px] font-bold text-secondary/80 uppercase tracking-wider truncate">{p.storeName}</span>
                      <h3 className="font-headline-sm text-[12px] font-bold text-on-surface leading-snug line-clamp-2 min-h-[2.4em]">
                        {p.name}
                      </h3>
                      <div className="flex items-baseline gap-1.5 mt-auto pt-0.5">
                        <span className={`font-price-lg ${enOferta ? 'text-red-600 font-black' : 'text-slate-900 font-black'} text-[14px]`}>
                          S/ {p.price.toFixed(2)}
                        </span>
                        {enOferta && p.priceAnterior && (
                          <span className="text-[10px] font-medium text-secondary/70 line-through">S/ {p.priceAnterior.toFixed(2)}</span>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Qué hacer en Pucallpa hoy — estilo tarjeta legible con fecha en calendario */}
        {queHacer.length > 0 && (
          <section className="-mx-container-margin lg:mx-0 bg-white lg:border lg:border-surface-container-highest lg:rounded-2xl py-4 px-container-margin lg:p-5 lg:shadow-xs flex flex-col gap-3.5">
            <SectionHead title="Qué hacer en Pucallpa hoy" href="/eventos" cta="Ver agenda" />
            <div className={CAROUSEL} style={{ scrollbarWidth: 'none' }}>
              {queHacer.map((e) => (
                <Link
                  href={e.href || '/eventos'}
                  key={e.id}
                  className="min-w-[205px] w-[205px] lg:min-w-[238px] lg:w-[238px] bg-white border border-black/[0.06] overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.04)] hover:shadow-md rounded-2xl snap-start group flex flex-col active:scale-[0.98] transition-all"
                >
                  <div className="relative h-44 sm:h-48 overflow-hidden bg-[#f4f3ee] flex items-center justify-center">
                    {e.img ? (
                      <>
                        <img aria-hidden loading="lazy" src={e.img} alt="" onError={(ev) => { ev.currentTarget.style.display = 'none'; }} className="absolute inset-0 w-full h-full object-cover blur-xl scale-125 opacity-60" />
                        <img loading="lazy" src={e.img} alt={e.title} onError={(ev) => { ev.currentTarget.style.display = 'none'; }} className="relative z-[1] w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-500" />
                      </>
                    ) : (
                      <span className="material-symbols-outlined text-[40px] text-secondary/35" aria-hidden>event</span>
                    )}

                    {e.dia && e.mes ? (
                      <span className="absolute z-[2] top-2.5 left-2.5 bg-white rounded-xl px-2.5 py-1.5 shadow-md text-center min-w-[40px] leading-none">
                        <span className="block text-[15px] font-black text-[#102e24] leading-none">{e.dia}</span>
                        <span className="block text-[9px] font-extrabold text-emerald-800 uppercase tracking-wider mt-0.5">{e.mes}</span>
                      </span>
                    ) : (
                      <span className="absolute z-[2] top-2.5 left-2.5 bg-white/95 backdrop-blur-sm text-on-surface text-[10px] font-bold px-2.5 py-1 rounded-full shadow-sm">
                        {e.tag}
                      </span>
                    )}
                  </div>
                  <div className="p-3.5 flex flex-col gap-1 flex-1">
                    <h4 className="font-headline-sm text-[13px] sm:text-sm font-extrabold text-on-surface line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                      {e.title}
                    </h4>
                    {e.lugar && (
                      <span className="text-[11px] sm:text-xs text-secondary truncate">{e.lugar}</span>
                    )}
                    <span className="text-[11px] sm:text-xs font-extrabold text-emerald-700 mt-auto pt-1 truncate">
                      {e.meta}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Vuelos: banner ilustrado puerta al buscador de /viajes */}
        <Link
          href="/viajes?medio=aereo"
          className="group relative overflow-hidden -mx-container-margin lg:mx-0 rounded-none lg:rounded-2xl text-white p-5 sm:p-7 lg:px-9 lg:py-8 lg:pr-16 flex items-center justify-between gap-4 active:scale-[0.99] transition-transform shadow-sm"
          style={{
            background: 'linear-gradient(135deg, #121036 0%, #3c1c57 46%, #8e3560 78%, #d47a57 100%)',
          }}
        >
          {/* Arte vectorial del atardecer amazónico, sol, río, trayectoria y avión */}
          <svg
            aria-hidden="true"
            viewBox="0 0 960 280"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 w-full h-full pointer-events-none select-none"
          >
            <defs>
              <radialGradient id="boga-sun-glow" cx="72%" cy="68%" r="42%">
                <stop offset="0%" stopColor="#ffe799" stopOpacity="0.95" />
                <stop offset="32%" stopColor="#ffae63" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#ffae63" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="boga-sun-disc" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fff4be" />
                <stop offset="100%" stopColor="#f5c16c" />
              </linearGradient>
            </defs>

            {/* Resplandor y sol */}
            <rect width="960" height="280" fill="url(#boga-sun-glow)" />
            <circle cx="695" cy="182" r="56" fill="url(#boga-sun-disc)" opacity="0.9" />

            {/* Estrellas sutiles en la parte alta */}
            <circle cx="290" cy="48" r="1.5" fill="#fff" opacity="0.5" />
            <circle cx="420" cy="34" r="1.2" fill="#fff" opacity="0.4" />
            <circle cx="565" cy="56" r="1.8" fill="#fff" opacity="0.55" />
            <circle cx="840" cy="42" r="1.3" fill="#fff" opacity="0.45" />

            {/* Colinas en capas */}
            <path d="M0 220 Q160 190 340 212 T670 198 T960 192 L960 280 L0 280 Z" fill="#2c1d3e" opacity="0.72" />
            <path d="M0 236 Q220 205 450 228 T820 204 L960 216 L960 280 L0 280 Z" fill="#1d1832" opacity="0.88" />

            {/* Agua del río */}
            <rect x="0" y="232" width="960" height="48" fill="#1b1a34" opacity="0.92" />
            <path d="M120 245 Q460 240 880 246" stroke="#c89e7c" strokeOpacity="0.28" strokeWidth="1.5" fill="none" />
            <path d="M220 258 Q560 254 920 259" stroke="#c89e7c" strokeOpacity="0.2" strokeWidth="1.2" fill="none" />

            {/* Ruta punteada hacia el avión */}
            <path
              d="M340 202 Q520 75 768 86"
              stroke="#ffffff"
              strokeOpacity="0.38"
              strokeWidth="3"
              strokeDasharray="7 10"
              strokeLinecap="round"
              fill="none"
            />

            {/* Silueta nítida del avión al final de la ruta */}
            <g transform="translate(805, 84) rotate(12) scale(1.75)" fill="#ffffff" opacity="0.95">
              <path d="M16 -2 C18 -2 20 -1 20 0 C20 1 18 2 16 2 L5 2 L-4 15 L-8 15 L-2 2 L-11 2 L-15 7 L-18 7 L-15 0 L-18 -7 L-15 -7 L-11 -2 L-2 -2 L-8 -15 L-4 -15 L5 -2 Z" />
            </g>
          </svg>

          {/* Contenido izquierdo */}
          <div className="relative z-10 min-w-0 max-w-2xl flex flex-col gap-2.5 sm:gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/20 backdrop-blur-xs text-[11px] font-semibold text-white/95 w-fit">
              <span className="material-symbols-outlined text-[14px] rotate-45">flight</span>
              <span>Vuelos desde Pucallpa (PCL)</span>
            </span>

            <h3 className="font-headline-lg text-lg sm:text-2xl lg:text-[26px] font-extrabold leading-tight tracking-tight text-white">
              Compra tu pasaje o cotiza tu vuelo con Boga
            </h3>

            <p className="font-body-md text-xs sm:text-sm text-white/80 font-medium">
              Compara tarifas desde Pucallpa, en soles · LATAM, Sky, Star Perú y más
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="inline-flex items-center gap-1 bg-white text-slate-900 text-xs sm:text-sm font-extrabold px-4 py-2 rounded-full shadow-md group-hover:scale-105 transition-transform">
                <span>Buscar vuelos</span>
                <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
              </span>

              <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-white/95">
                <span className="w-5 h-5 rounded-full bg-emerald-500/90 text-white flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[13px]">verified</span>
                </span>
                <span>Tarifas actualizadas en vivo</span>
              </span>
            </div>
          </div>
        </Link>

        {/* Tiendas de comida — solo rubro comida/bebida, con su logo y sus productos */}
        {tiendasComida.length > 0 && (
          <section className="-mx-container-margin lg:mx-0 bg-white border-y lg:border border-surface-container-highest lg:rounded-2xl py-4 px-container-margin lg:p-5 shadow-xs flex flex-col gap-4">
            <SectionHead title="Tiendas de comida" href="/market?cat=Comida" cta="Ver todas" />
            <div className={CAROUSEL} style={{ scrollbarWidth: 'none' }}>
              {tiendasComida.map((t) => (
                <Link
                  key={t.slug}
                  href={hrefTienda(t.slug, t.externalUrl)}
                  target={esFuera(hrefTienda(t.slug, t.externalUrl)) ? '_blank' : undefined}
                  rel={esFuera(hrefTienda(t.slug, t.externalUrl)) ? 'noopener' : undefined}
                  className="group snap-start shrink-0 w-[290px] bg-white border border-surface-container-highest rounded-2xl overflow-hidden shadow-sm hover:border-primary/30 hover:shadow-md transition-all"
                >
                  <div className="flex items-center gap-3 p-3 border-b border-surface-container-high">
                    <div className="w-11 h-11 rounded-xl overflow-hidden bg-surface-container-low border border-surface-container-highest flex items-center justify-center shrink-0">
                      {t.logo ? (
                        <img src={t.logo} alt={t.name} loading="lazy" className="w-full h-full object-cover" />
                      ) : (
                        <span className="font-headline-sm text-primary">{t.name.charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-headline-sm text-sm text-on-surface leading-tight line-clamp-1">{t.name}</h3>
                      <p className="font-body-md text-[11px] text-secondary leading-tight line-clamp-1 mt-0.5">{t.tagline}</p>
                    </div>
                    <span className="material-symbols-outlined text-secondary/40 text-[18px] shrink-0 group-hover:translate-x-0.5 transition-transform">chevron_right</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 p-3">
                    {t.productos.map((p) => (
                      <div key={p.id} className="min-w-0">
                        <div className="aspect-square rounded-lg overflow-hidden bg-surface-container-low">
                          <img src={p.image} alt={p.name} loading="lazy" className="w-full h-full object-cover" />
                        </div>
                        <p className="font-label-md text-[10px] text-on-surface leading-tight line-clamp-1 mt-1">{p.name}</p>
                        <p className={`font-price-lg ${p.priceAnterior && p.priceAnterior > p.price ? 'text-red-600 font-bold' : 'text-slate-900 font-bold'} text-[11px]`}>
                          S/ {p.price.toFixed(2)}
                          {p.priceAnterior && p.priceAnterior > p.price && (
                            <span className="ml-1 text-[9px] font-normal text-secondary line-through">S/ {p.priceAnterior.toFixed(2)}</span>
                          )}
                        </p>
                      </div>
                    ))}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Digitaliza tu negocio — 4ta fila del Inicio (mismo estilo ancho completo que banner de vuelos) */}
        <Link
          href="/negocios"
          className="group relative overflow-hidden -mx-container-margin lg:mx-0 rounded-none lg:rounded-2xl text-white p-5 sm:p-7 lg:px-9 lg:py-8 lg:pr-16 flex items-center justify-between gap-4 active:scale-[0.99] transition-transform shadow-sm"
          style={{
            background: 'linear-gradient(135deg, #16141a 0%, #4b1218 52%, #991b22 85%, #c9342d 100%)',
          }}
        >
          <div className="relative z-10 min-w-0 max-w-2xl flex flex-col gap-2.5 sm:gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/20 backdrop-blur-xs text-[11px] font-semibold text-white/95 w-fit">
              <span className="material-symbols-outlined text-[14px]">storefront</span>
              <span>Para negocios en Pucallpa</span>
            </span>

            <h3 className="font-headline-lg text-lg sm:text-2xl lg:text-[26px] font-extrabold leading-tight tracking-tight text-white">
              Digitaliza tu negocio con BogaHub
            </h3>

            <p className="font-body-md text-xs sm:text-sm text-white/80 font-medium">
              Tu tienda propia, catálogo QR, inventario y pedidos directo a tu WhatsApp
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="inline-flex items-center gap-1 bg-white text-slate-900 text-xs sm:text-sm font-extrabold px-4 py-2 rounded-full shadow-md group-hover:scale-105 transition-transform">
                <span>Crear mi tienda</span>
                <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
              </span>

              <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-white/95">
                <span className="w-5 h-5 rounded-full bg-emerald-500/90 text-white flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[13px]">verified</span>
                </span>
                <span>Sin comisiones por venta</span>
              </span>
            </div>
          </div>
        </Link>

        {/* Guía rápida — ¿Primera vez en Pucallpa? */}
        <section className="-mx-container-margin lg:mx-0 bg-white lg:border lg:border-surface-container-highest lg:rounded-2xl py-4 px-container-margin lg:p-5 lg:shadow-xs flex flex-col gap-3.5">
          <SectionHead
            title="¿Primera vez en Pucallpa?"
            href="/guia"
            cta="Guía completa"
            sub="Lo esencial para moverte, dormir, comer y pasarla bien."
          />
          <div className={CAROUSEL} style={{ scrollbarWidth: 'none' }}>
            {GUIA_PUCALLPA.map((g) => (
              <Link
                href={g.href}
                key={g.titulo}
                className="group bg-white border border-surface-container-highest rounded-2xl overflow-hidden shadow-sm hover:border-primary/30 hover:shadow-md transition-all min-w-[150px] w-[150px] snap-start shrink-0"
              >
                <div className="aspect-square bg-surface-container-low overflow-hidden relative">
                  <img loading="lazy" src={g.img} alt={g.titulo} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  <span className="absolute top-2 left-2 w-7 h-7 rounded-lg flex items-center justify-center shadow-sm" style={{ backgroundColor: g.color }}>
                    <span className="material-symbols-outlined text-white text-[15px]" style={{ fontVariationSettings: "'FILL' 1" }}>{g.icon}</span>
                  </span>
                </div>
                <div className="p-2.5 flex flex-col gap-0.5">
                  <h3 className="font-headline-sm text-xs text-on-surface leading-tight">{g.titulo}</h3>
                  <p className="font-body-md text-secondary text-[10px] leading-snug line-clamp-2">{g.sub}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Más de la Revista — SEO */}
        {masRevista.length > 0 && (
          <section className="-mx-container-margin lg:mx-0 bg-white border-y lg:border border-surface-container-highest lg:rounded-2xl py-4 px-container-margin lg:p-5 shadow-xs flex flex-col gap-4">
            <SectionHead title="Más de la Revista" href="/revista" cta="Ver revista" />
            <div className={CAROUSEL} style={{ scrollbarWidth: 'none' }}>
              {masRevista.map((n) => (
                <Link
                  href={n.href}
                  key={n.key}
                  className="min-w-[260px] w-[260px] lg:min-w-[300px] lg:w-[300px] snap-start group flex flex-col bg-white border border-surface-container-highest rounded-2xl overflow-hidden shadow-sm hover:border-primary/30 hover:shadow-md transition-all"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-surface-container-low">
                    <img loading="lazy" src={n.img} alt={n.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  </div>
                  <div className="p-3.5 flex flex-col gap-2 flex-1">
                    <span className="inline-flex items-center w-fit rounded-full bg-primary/10 text-primary text-[10px] font-bold px-2.5 py-0.5 uppercase tracking-wider">
                      {n.cat}
                    </span>
                    <h3 className="font-headline-sm text-sm font-extrabold text-on-surface leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                      {n.title}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}



        {/* Trabajos y oficios — solo datos reales; sin ninguno, no se muestra */}
        {(empleosHome.length > 0 || oficiosHome.length > 0) && (
          <section className="-mx-container-margin lg:mx-0 bg-white lg:border lg:border-surface-container-highest lg:rounded-2xl py-4 px-container-margin lg:p-5 lg:shadow-xs flex flex-col gap-3.5">
            <SectionHead
              title="Trabajos"
              href="/trabajos"
              cta="Ver todo"
              sub="Empleos y oficios disponibles en Pucallpa"
            />

            {empleosHome.length > 0 && (
              <div className={CAROUSEL} style={{ scrollbarWidth: 'none' }}>
                {empleosHome.map((e) => (
                  <Link
                    href="/trabajos"
                    key={e.id}
                    className="group min-w-[272px] w-[272px] lg:min-w-[300px] lg:w-[300px] snap-start shrink-0 bg-white border border-black/[0.06] rounded-2xl p-3.5 flex flex-col gap-3 shadow-[0_4px_14px_rgba(0,0,0,0.04)] hover:border-emerald-500/40 hover:shadow-md active:scale-[0.98] transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-emerald-50 ring-1 ring-black/[0.06] flex items-center justify-center">
                        {e.img ? (
                          <img src={e.img} alt={e.puesto} loading="lazy" referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        ) : (
                          <span className="material-symbols-outlined text-emerald-700 text-[26px]">work</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-headline-sm font-extrabold text-[13px] sm:text-sm text-on-surface leading-snug line-clamp-2 group-hover:text-emerald-700 transition-colors">
                          {e.puesto}
                        </h3>
                        {e.negocio && (
                          <span className="block text-[11px] font-bold text-on-surface/80 truncate mt-1">
                            {e.negocio}
                          </span>
                        )}
                        {e.zona && (
                          <span className="flex items-center gap-0.5 text-[10px] font-medium text-secondary truncate mt-0.5">
                            <span className="material-symbols-outlined text-[12px] text-secondary/70 shrink-0">location_on</span>
                            <span className="truncate">{e.zona}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 pt-2.5 border-t border-surface-container-low">
                      {e.tipo && (
                        <span className="bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0">
                          {e.tipo}
                        </span>
                      )}
                      {e.pago && (
                        <span className="bg-primary/10 text-primary text-[10px] font-extrabold px-2.5 py-0.5 rounded-full truncate">
                          {e.pago}
                        </span>
                      )}
                      {haceCuanto(e.subido) && (
                        <span className="text-secondary/75 text-[10px] font-semibold ml-auto shrink-0">
                          {haceCuanto(e.subido)}
                        </span>
                      )}
                      <span className="material-symbols-outlined text-secondary/40 group-hover:text-emerald-700 group-hover:translate-x-0.5 transition text-[16px] shrink-0">
                        chevron_right
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {oficiosHome.length > 0 && (
              <div className={CAROUSEL} style={{ scrollbarWidth: 'none' }}>
                {oficiosHome.map((s) => (
                  <Link
                    href="/trabajos"
                    key={s.id}
                    className="group min-w-[248px] w-[248px] lg:min-w-[280px] lg:w-[280px] snap-start shrink-0 bg-white border border-black/[0.06] rounded-2xl p-3 flex items-center gap-3 shadow-[0_4px_14px_rgba(0,0,0,0.04)] hover:border-emerald-500/40 hover:shadow-md active:scale-[0.98] transition-all"
                  >
                    <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-emerald-50 ring-1 ring-black/[0.06]">
                      {s.img ? (
                        <img loading="lazy" src={s.img} alt={s.nombre} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-emerald-700/70">
                          <span className="material-symbols-outlined text-[24px]">construction</span>
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block font-headline-sm font-extrabold text-[13px] text-on-surface leading-tight line-clamp-1 group-hover:text-emerald-700 transition-colors">
                        {s.nombre}
                      </span>
                      <span className="inline-block text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full mt-1 max-w-full truncate">
                        {s.oficio}
                      </span>
                      <span className="text-[10px] font-medium text-secondary flex items-center gap-0.5 mt-1">
                        <span className="material-symbols-outlined text-[12px] shrink-0">location_on</span>
                        <span className="truncate">{s.zona}</span>
                      </span>
                    </div>
                    <span className="material-symbols-outlined text-secondary/40 group-hover:text-emerald-700 group-hover:translate-x-0.5 transition text-[18px] shrink-0">
                      chevron_right
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Dónde quedarte — solo avisos reales; sin ninguno, no se muestra */}
        {inmueblesHome.length > 0 && (
          <section className="-mx-container-margin lg:mx-0 bg-white border-y lg:border border-surface-container-highest lg:rounded-2xl py-4 px-container-margin lg:p-5 shadow-xs flex flex-col gap-4">
            <SectionHead title="Dónde quedarte" href="/inmuebles" cta="Ver inmuebles" />
            <div className={CAROUSEL} style={{ scrollbarWidth: 'none' }}>
              {inmueblesHome.map((a) => (
                <Link href="/inmuebles" key={a.id} className="min-w-[220px] w-[220px] lg:min-w-[260px] lg:w-[260px] bg-white border border-surface-container-highest overflow-hidden shadow-sm rounded-2xl snap-start group flex flex-col">
                  <div className="relative h-32 overflow-hidden bg-surface-container-low">
                    {a.img ? <img src={a.img} alt={a.titulo} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" /> : <div className="w-full h-full flex items-center justify-center text-secondary/30"><span className="material-symbols-outlined text-[36px]">real_estate_agent</span></div>}
                    <span className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm text-white text-[10px] font-label-md px-2 py-0.5 rounded-full uppercase tracking-wider">{a.tag}</span>
                    <span className="absolute bottom-2 right-2 bg-white text-primary font-price-lg text-sm px-2 py-0.5 shadow-sm">{a.precio}</span>
                  </div>
                  <div className="p-3">
                    <h4 className="font-headline-sm text-sm text-on-surface line-clamp-2 leading-tight">{a.titulo}</h4>
                    <span className="font-label-md text-[11px] text-secondary flex items-center gap-0.5 mt-1">
                      <span className="material-symbols-outlined text-[12px] shrink-0">location_on</span><span className="truncate">{a.zona}</span>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}



        {/* Sorteos — oculto temporalmente para clientes */}
        {false && sorteosHome.length > 0 && (
          <section className="-mx-container-margin lg:mx-0 bg-white border-y lg:border border-surface-container-highest lg:rounded-2xl py-4 px-container-margin lg:p-5 shadow-xs flex flex-col gap-4">
            <SectionHead title="Sorteos" href="/sorteos" cta="Ver sorteos" />
            <CarruselSorteos items={sorteosHome} />
          </section>
        )}

        {/* Viajes & Transporte — solo con rutas reales cargadas */}
        {viajesHome.length > 0 && (<section className="-mx-container-margin lg:mx-0 bg-white border-y lg:border border-surface-container-highest lg:rounded-2xl py-4 px-container-margin lg:p-5 shadow-xs flex flex-col gap-4">
          <SectionHead title="Pasajes desde Pucallpa" href="/viajes" cta="Ver rutas" />
          <div className={CAROUSEL} style={{ scrollbarWidth: 'none' }}>
            {viajesHome.map((v) => (
              <Link href="/viajes" key={v.id} className="min-w-[250px] w-[250px] lg:min-w-[290px] lg:w-[290px] snap-start shrink-0 bg-white border border-surface-container-highest rounded-2xl overflow-hidden shadow-sm hover:border-primary/30 hover:shadow-md transition-all group flex items-center gap-3 p-3">
                <div className="w-11 h-11 rounded-xl bg-[#1B8EBF]/10 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[#1B8EBF] text-[22px]">{v.icon}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="font-headline-sm text-sm text-on-surface leading-tight line-clamp-1">{v.titulo}</h4>
                  <span className="font-label-md text-[11px] text-secondary">{v.medio} · {v.tiempo}</span>
                  <span className="block font-price-lg text-primary text-xs mt-0.5">{v.precio}</span>
                </div>
                <span className="material-symbols-outlined text-secondary/40 text-[18px] shrink-0 group-hover:translate-x-1 transition-transform">chevron_right</span>
              </Link>
            ))}
          </div>
        </section>
        )}

        {/* Qué es BogaHub */}
        <section
          className="rounded-2xl p-5 sm:p-7 lg:p-10 text-white shadow-sm relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #1b1716 0%, #2d201d 55%, #471819 100%)' }}
        >
          <span className="inline-flex items-center gap-1.5 font-label-md text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/60">
            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
            Qué es BogaHub
          </span>
          <p className="font-headline-lg font-extrabold tracking-tight text-base sm:text-lg lg:text-2xl leading-snug mt-2.5 max-w-[46ch]">
            BogaHub es la super-app de Pucallpa: comercio, agenda cultural, trabajo, inmuebles, viajes y tiendas locales en un solo lugar.
          </p>
          <Link
            href="/negocios"
            className="inline-flex items-center gap-1.5 mt-4 bg-white text-slate-900 hover:bg-white/90 px-4 py-2 rounded-full font-headline-sm text-xs font-extrabold shadow-sm active:scale-95 transition-all"
          >
            <span>¿Tienes un negocio? Vende con BogaHub</span>
            <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
          </Link>
        </section>

      </main>
    </>
  );
}

function BuscadorMovilInicio() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState('');

  const buscar = (e: React.FormEvent) => {
    e.preventDefault();
    const q = busqueda.trim();
    router.push(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore');
  };

  return (
    <form onSubmit={buscar} className="lg:hidden bg-white px-container-margin pt-2.5 pb-2 flex items-center gap-2">
      <div className="relative flex items-center flex-1 min-w-0">
        <span className="material-symbols-outlined absolute left-3.5 text-secondary/65 text-[18px] pointer-events-none">
          search
        </span>
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar en Pucallpa…"
          className="w-full h-10 pl-10 pr-9 rounded-full bg-surface-container-low border border-black/[0.06] text-[13px] text-on-surface placeholder:text-secondary/70 focus:outline-none focus:bg-white focus:border-primary/50 focus:ring-2 focus:ring-primary/15 transition-all"
        />
        {busqueda && (
          <button
            type="button"
            onClick={() => setBusqueda('')}
            aria-label="Limpiar búsqueda"
            className="absolute right-2.5 w-6 h-6 rounded-full bg-surface-container text-secondary flex items-center justify-center hover:text-on-surface active:scale-90 transition"
          >
            <span className="material-symbols-outlined text-[14px]">close</span>
          </button>
        )}
      </div>
      <div className="shrink-0">
        <CitySwitcher variant="pill" />
      </div>
    </form>
  );
}
