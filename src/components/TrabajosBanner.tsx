'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { fetchBanners } from '@/lib/catalogo';
import { BannerOverlay, type BannerStyle } from '@/components/BannerOverlay';

/**
 * Mantiene dentro de BogaHub cualquier enlace a bogahub.app o a un subdominio
 * propio (<tienda>.bogahub.app), igual que src/lib/tiendaUrl.ts. Solo los
 * dominios externos abren en otra pestaña/navegador.
 */
function resolverLinkBanner(raw: string): { href: string; externo: boolean } {
  const limpio = raw.trim();
  if (!/^https?:\/\//i.test(limpio)) {
    return { href: limpio, externo: false };
  }
  try {
    const u = new URL(limpio);
    const host = u.hostname.toLowerCase();
    const match = host.match(/^(?:([a-z0-9-]+)\.)?bogahub\.app$/);
    if (!match) {
      return { href: limpio, externo: true };
    }
    const sub = match[1];
    const path = u.pathname || '/';
    const rest = `${u.search}${u.hash}`;
    if (!sub || sub === 'www') {
      return { href: `${path}${rest}`, externo: false };
    }
    // Si ya trae /<subdominio>/... no lo duplicamos; si no, lo anteponemos para ruta interna.
    if (path === `/${sub}` || path.startsWith(`/${sub}/`)) {
      return { href: `${path}${rest}`, externo: false };
    }
    return { href: `/${sub}${path === '/' ? '' : path}${rest}`, externo: false };
  } catch {
    return { href: limpio, externo: true };
  }
}

export type TrabajosBannerItem = {
  id: string;
  img: string;
  tag: string | null;
  title1: string | null;
  title2: string | null;
  sub: string | null;
  link: string | null;
  pura: boolean;
};

export function mapearBannersTrabajos(dbBanners: any[]): TrabajosBannerItem[] {
  return (dbBanners || []).map((b: any) => {
    const conTexto = b.show_text !== false && (b.tag || b.title1 || b.title2 || b.sub);
    return {
      id: b.id,
      img: b.image,
      link: b.link,
      tag: conTexto ? b.tag : null,
      title1: conTexto ? b.title1 : null,
      title2: conTexto ? b.title2 : null,
      sub: conTexto ? b.sub : null,
      pura: !conTexto,
    };
  });
}

type TrabajosBannerProps = {
  wspBoga?: string;
  /** Lista ya cargada desde la página padre para evitar peticiones duplicadas cuando se repite cada 5 avisos. */
  bannersProp?: TrabajosBannerItem[];
  bannerStyleProp?: BannerStyle;
  cargadoProp?: boolean;
  /** Índice inicial del carrusel para rotar banners entre slots si hay varios configurados. */
  startIndex?: number;
};

export default function TrabajosBanner({
  wspBoga = '51987911213',
  bannersProp,
  bannerStyleProp,
  cargadoProp,
  startIndex = 0,
}: TrabajosBannerProps) {
  const sliderRef = useRef<HTMLDivElement>(null);
  const usandoProps = bannersProp !== undefined;
  const [bannersLocal, setBannersLocal] = useState<TrabajosBannerItem[]>([]);
  const [bannerStyleLocal, setBannerStyleLocal] = useState<BannerStyle>('center');
  const [cargadoLocal, setCargadoLocal] = useState(false);
  const [ratios, setRatios] = useState<Record<string, number>>({});

  const banners = usandoProps ? bannersProp : bannersLocal;
  const bannerStyle = usandoProps ? (bannerStyleProp || 'center') : bannerStyleLocal;
  const cargado = usandoProps ? (cargadoProp ?? true) : cargadoLocal;

  const bannerCount = banners.length;
  const initialIdx = bannerCount > 0 ? startIndex % bannerCount : 0;
  const [bannerIdx, setBannerIdx] = useState(initialIdx);
  const bannerIdxRef = useRef(initialIdx);

  const registrarRatio = useCallback((id: string, img: HTMLImageElement | null) => {
    if (!img) return;
    const medir = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        const r = img.naturalWidth / img.naturalHeight;
        setRatios((prev) => (prev[id] === r ? prev : { ...prev, [id]: r }));
      }
    };
    if (img.complete) medir();
    else img.addEventListener('load', medir, { once: true });
  }, []);

  useEffect(() => {
    if (usandoProps) return;
    let vivo = true;
    fetchBanners('trabajos')
      .then(({ banners: dbBanners, style }) => {
        if (!vivo) return;
        setBannerStyleLocal(style || 'center');
        if (dbBanners && dbBanners.length > 0) {
          setBannersLocal(mapearBannersTrabajos(dbBanners));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (vivo) setCargadoLocal(true);
      });
    return () => {
      vivo = false;
    };
  }, [usandoProps]);

  const scrollToBanner = useCallback((idx: number, smooth = true) => {
    const slider = sliderRef.current;
    if (!slider) return;
    const w = slider.clientWidth;
    slider.scrollTo({ left: idx * w, behavior: smooth ? 'smooth' : ('instant' as ScrollBehavior) });
    bannerIdxRef.current = idx;
    setBannerIdx(idx);
  }, []);

  useEffect(() => {
    if (bannerCount <= 1 || initialIdx === 0) return;
    scrollToBanner(initialIdx, false);
  }, [bannerCount, initialIdx, scrollToBanner]);

  useEffect(() => {
    if (bannerCount <= 1) return;
    const id = setInterval(() => {
      const next = (bannerIdxRef.current + 1) % bannerCount;
      scrollToBanner(next);
    }, 4500);
    return () => clearInterval(id);
  }, [scrollToBanner, bannerCount]);

  useEffect(() => {
    const slider = sliderRef.current;
    if (!slider || bannerCount <= 1) return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const w = slider.clientWidth;
        if (w === 0) {
          ticking = false;
          return;
        }
        const idx = Math.round(slider.scrollLeft / w);
        if (idx !== bannerIdxRef.current) {
          bannerIdxRef.current = idx;
          setBannerIdx(idx);
        }
        ticking = false;
      });
    };
    slider.addEventListener('scroll', onScroll, { passive: true });
    return () => slider.removeEventListener('scroll', onScroll);
  }, [bannerCount]);

  // Mientras carga, no parpadear el placeholder si luego hay banner configurado
  if (!cargado) return null;

  // Sin banners cargados en /superadmin/banners -> banner promocional por defecto
  if (banners.length === 0) {
    const waHref = `https://wa.me/${wspBoga}?text=${encodeURIComponent(
      'Hola BogaHub, quiero promocionar mi negocio o vacante en el banner de Trabajos.',
    )}`;

    return (
      <div className="sm:col-span-full my-0.5">
        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          className="relative flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#141b2d] via-[#1c2942] to-[#0058be] text-white px-4 py-3.5 sm:px-6 sm:py-4 overflow-hidden shadow-[0_10px_20px_rgba(0,88,190,0.16)] border border-white/10 group active:scale-[0.99] transition-all"
        >
          <span className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/10 blur-xl pointer-events-none" />
          <span className="absolute left-1/3 -bottom-10 w-40 h-24 rounded-full bg-sky-400/15 blur-xl pointer-events-none" />

          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <span className="material-symbols-outlined text-[22px] text-amber-300">campaign</span>
            </span>
            <div className="min-w-0">
              <span className="inline-block text-[9px] font-extrabold uppercase tracking-wider bg-amber-400/20 text-amber-200 border border-amber-300/30 px-2 py-0.5 rounded-full mb-1">
                Promoción · BogaHub
              </span>
              <h3 className="font-headline-sm text-sm sm:text-base font-extrabold leading-tight line-clamp-1">
                Destaca tu negocio o vacante aquí
              </h3>
              <p className="text-[11px] sm:text-xs text-white/80 line-clamp-1 mt-0.5">
                Llega a miles de personas en Pucallpa que buscan empleo cada día.
              </p>
            </div>
          </div>

          <span className="relative z-10 shrink-0 inline-flex items-center gap-1 bg-white text-[#0058be] font-extrabold text-[11px] sm:text-xs px-3 py-1.5 sm:px-4 sm:py-2 rounded-full shadow-sm group-hover:bg-amber-300 group-hover:text-[#141b2d] transition-colors">
            Anunciar
            <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
          </span>
        </a>
      </div>
    );
  }

  const rawRatio = banners[bannerIdx] ? ratios[banners[bannerIdx].id] : undefined;
  const ratioActual = rawRatio ? Math.max(1.2, Math.min(3.2, rawRatio)) : 16 / 6;

  return (
    <div className="sm:col-span-full my-0.5">
      <div
        className="relative w-full max-h-[220px] sm:max-h-[260px] rounded-2xl overflow-hidden shadow-sm border border-surface-container-highest bg-surface-container-low"
        style={{ aspectRatio: String(ratioActual) }}
      >
        {/* Etiqueta fija estilo anuncio */}
        <span className="pointer-events-none absolute top-2.5 left-2.5 z-20 inline-flex items-center rounded-md bg-black/55 backdrop-blur-sm text-white text-[10px] font-bold tracking-wide px-2 py-0.5 shadow-sm border border-white/15">
          Anuncio
        </span>

        <div
          ref={sliderRef}
          className={`flex w-full h-full hide-scrollbar touch-pan-y overscroll-y-auto ${
            bannerCount > 1 ? 'overflow-x-auto overflow-y-hidden' : 'overflow-hidden'
          }`}
          style={
            bannerCount > 1
              ? ({
                  scrollSnapType: 'x mandatory',
                  scrollbarWidth: 'none',
                  msOverflowStyle: 'none',
                } as React.CSSProperties)
              : undefined
          }
        >
          {banners.map((b) => {
            const destino = b.link ? resolverLinkBanner(b.link) : null;
            const Slide = (destino ? (destino.externo ? 'a' : Link) : 'div') as any;
            const slideProps = destino
              ? destino.externo
                ? { href: destino.href, target: '_blank', rel: 'noreferrer' }
                : { href: destino.href }
              : {};
            return (
              <Slide
                key={b.id}
                {...slideProps}
                className="relative w-full h-full overflow-hidden shrink-0 group block select-none"
                style={{ scrollSnapAlign: 'start', flex: '0 0 100%' }}
              >
                {b.pura ? (
                  <>
                    <img
                      alt=""
                      aria-hidden
                      draggable={false}
                      className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-60 pointer-events-none"
                      src={b.img}
                    />
                    <img
                      ref={(el) => {
                        registrarRatio(b.id, el);
                      }}
                      alt=""
                      draggable={false}
                      className="relative w-full h-full object-contain pointer-events-none"
                      src={b.img}
                    />
                  </>
                ) : (
                  <img
                    ref={(el) => {
                      registrarRatio(b.id, el);
                    }}
                    alt=""
                    draggable={false}
                    className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700 pointer-events-none"
                    src={b.img}
                  />
                )}
                <BannerOverlay style={bannerStyle} tag={b.tag} title1={b.title1} title2={b.title2} sub={b.sub} />
                {b.link && (
                  <span className="absolute bottom-2.5 right-2.5 z-20 inline-flex items-center gap-1 rounded-full bg-white/95 text-[#141b2d] text-[11px] font-extrabold px-3 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.22)] border border-black/10 group-hover:bg-primary group-hover:text-white transition-colors">
                    Más información
                    <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                  </span>
                )}
              </Slide>
            );
          })}
        </div>

        {bannerCount > 1 && (
          <>
            <button
              type="button"
              aria-label="Banner anterior"
              onClick={() => scrollToBanner((bannerIdxRef.current - 1 + bannerCount) % bannerCount)}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-20 flex w-7 h-7 rounded-full bg-white/90 items-center justify-center shadow-md active:scale-90 transition-transform"
            >
              <span className="material-symbols-outlined text-[17px] text-on-surface">chevron_left</span>
            </button>
            <button
              type="button"
              aria-label="Banner siguiente"
              onClick={() => scrollToBanner((bannerIdxRef.current + 1) % bannerCount)}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-20 flex w-7 h-7 rounded-full bg-white/90 items-center justify-center shadow-md active:scale-90 transition-transform"
            >
              <span className="material-symbols-outlined text-[17px] text-on-surface">chevron_right</span>
            </button>
          </>
        )}
      </div>

      {bannerCount > 1 && (
        <div className="flex justify-center gap-1.5 mt-1.5">
          {banners.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Ir al banner ${i + 1}`}
              onClick={() => scrollToBanner(i)}
              className={`rounded-full transition-all duration-300 ${
                bannerIdx === i ? 'w-4 h-1.5 bg-primary' : 'w-1.5 h-1.5 bg-surface-container-highest'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
