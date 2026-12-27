"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Categoria2025 } from "@/lib/guia2025";
import { useOcultarAlScroll } from "@/lib/useOcultarAlScroll";
import { useLogoRevista } from "@/lib/revistaLogo";
import {
  LIBRO_GUIA_2025,
  estaEnBiblioteca,
  toggleLibroBiblioteca,
} from "@/lib/bibliotecaRevista";

const VERDE = "#0b4d2c";
const ORO = "#e0a72e";
const WSP_BOGA = "51987911213";
const MASTER_W = 1160;
const PAGE_W = 580;
const MASTER_H = 780;

export interface ProductoGuia {
  id: string;
  name: string;
  price: number;
  image?: string;
}

export interface NegocioGuiaReal {
  id: string;
  slug: string;
  nombre: string;
  categoria: Categoria2025;
  subcategoria?: string;
  img: string;
  logo?: string;
  resumen: string;
  notaEditorial: string[];
  zona: string;
  horario?: string;
  whatsapp?: string;
  href: string;
  externo?: boolean;
  precio?: "$" | "$$" | "$$$";
  destacado?: boolean;
  badge?: string;
  productosDestacados: ProductoGuia[];
  totalProductos: number;
}

function waUrl(msg: string) {
  return `https://wa.me/${WSP_BOGA}?text=${encodeURIComponent(msg)}`;
}

function mapsUrl(q: string) {
  return `https://www.google.com/maps/search/${encodeURIComponent(`${q}, Pucallpa, Ucayali, Perú`)}`;
}

type SpreadEntry = {
  id: string;
  paginas: string;
  seccion: string;
  titulo: string;
};

const SPREADS: SpreadEntry[] = [
  { id: "portada", paginas: "Portada", seccion: "Edición #01 · 2025", titulo: "Guía Comercial & Turística · Pucallpa" },
  { id: "pucallpa-48h", paginas: "02 — 03", seccion: "Bienvenida · Ciudad", titulo: "Pucallpa en 48 horas & El Corazón Urbano" },
  { id: "gastronomia-1", paginas: "04 — 05", seccion: "Gastronomía · Autor", titulo: "El Tuyuyo & PapáCholo: la nueva mesa amazónica" },
  { id: "gastronomia-2", paginas: "06 — 07", seccion: "Gastronomía · Clásicos", titulo: "Balsa Anaconda, Parrillas & Los 5 Platos Imperdibles" },
  { id: "cafes-cacao", paginas: "08 — 09", seccion: "Cafés & Cacao", titulo: "Ukaw, Manu Café & La Ruta del Cacao Ucayalino" },
  { id: "intermedio-1", paginas: "10 — 11", seccion: "Clima & Marcas", titulo: "Cuándo viajar a Ucayali & Espacio de Marca 01" },
  { id: "hospedaje", paginas: "12 — 13", seccion: "Dónde Dormir", titulo: "Mejores Hoteles y Lodges en Pucallpa & Yarinacocha" },
  { id: "turismo-rutas", paginas: "14 — 15", seccion: "Turismo & Rutas", titulo: "Yarinacocha, San Francisco Shipibo & El Boquerón" },
  { id: "directorio-bogahub", paginas: "16 — 17", seccion: "Comercio Local", titulo: "Negocios Activos en Pucallpa & Convocatoria 2026" },
  { id: "cierre", paginas: "18 — 19", seccion: "Staff & Cierre", titulo: "Staff De la Selva y contraportada" },
];

// ── Capitular editorial ────────────────────────────────────────────────────
function DropCap({ children, continuo = false }: { children: string; continuo?: boolean }) {
  const first = children.charAt(0);
  const rest = children.slice(1);
  return (
    <p
      className={`font-body-md text-[#1f1f1f] text-pretty ${
        continuo
          ? "text-[16px] sm:text-[16.5px] lg:text-[15px] leading-[1.8] lg:leading-[1.74]"
          : "text-[13px] leading-[1.65]"
      }`}
    >
      <span
        className={`float-left mr-2.5 mt-1 bg-[#0b4d2c] text-white font-serif font-black flex items-center justify-center leading-none select-none ${
          continuo ? "w-11 h-11 text-2xl" : "w-9 h-9 text-xl"
        }`}
      >
        {first}
      </span>
      {rest}
    </p>
  );
}

// ── Hoja editorial ─────────────────────────────────────────────────────────
function MagPage({
  pageNum,
  kicker,
  children,
  dark = false,
  noPadding = false,
}: {
  pageNum?: string;
  kicker?: string;
  children: React.ReactNode;
  dark?: boolean;
  noPadding?: boolean;
}) {
  return (
    <article
      className={`relative flex flex-col h-full lg:min-h-0 overflow-hidden ${
        dark ? "bg-[#082d1a] text-white" : "bg-white text-[#141414]"
      } ${noPadding ? "" : "px-5 py-5 sm:px-7 sm:py-6 lg:px-7 lg:py-5 xl:px-9 xl:py-6"}`}
    >
      {!noPadding && kicker && (
        <div className="flex items-center justify-between border-b border-current/12 pb-1.5 mb-3 shrink-0">
          <span className="text-[9.5px] font-extrabold uppercase tracking-[0.24em] opacity-70">{kicker}</span>
          <span className="text-[9px] font-mono uppercase tracking-[0.2em] opacity-45">Guía Oficial · 2025</span>
        </div>
      )}
      <div className="flex-1 flex flex-col min-h-0">{children}</div>
      {!noPadding && pageNum && (
        <div className="flex pt-2.5 mt-4 lg:mt-3 border-t border-current/10 items-center justify-between text-[10px] font-mono tracking-widest opacity-55 shrink-0">
          <span>DE LA SELVA · PUCALLPA</span>
          <span className="font-bold opacity-90">{pageNum}</span>
        </div>
      )}
    </article>
  );
}

// ── Doble página (PC) / hojas individuales reales separadas (móvil) ────────
function SpreadShell({
  left,
  right,
  id,
  fitViewport = false,
  onlySide,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
  id: string;
  fitViewport?: boolean;
  onlySide?: "left" | "right";
}) {
  if (onlySide) {
    return (
      <section
        id={id}
        className="w-full h-full bg-white shadow-[0_14px_40px_rgba(0,0,0,0.16)] border border-black/10 overflow-hidden"
      >
        {onlySide === "left" ? left : right}
      </section>
    );
  }
  return (
    <section
      id={id}
      className={`scroll-mt-14 grid grid-cols-1 gap-3 lg:gap-0 lg:grid-cols-2 lg:bg-white lg:shadow-[0_20px_60px_rgba(0,0,0,0.14)] lg:border lg:border-black/10 lg:overflow-hidden ${
        fitViewport ? "lg:w-full lg:h-full" : "lg:min-h-[740px]"
      }`}
    >
      <div className="bg-white shadow-[0_6px_18px_rgba(0,0,0,0.08)] border-y border-black/10 lg:shadow-none lg:border-y-0 lg:border-r lg:border-black/10 relative lg:h-full lg:min-h-0 overflow-hidden">
        {left}
        <div className="hidden lg:block pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-black/[0.06] to-transparent" />
      </div>
      <div className="bg-white shadow-[0_6px_18px_rgba(0,0,0,0.08)] border-y border-black/10 lg:shadow-none lg:border-y-0 relative lg:h-full lg:min-h-0 overflow-hidden">
        {right}
        <div className="hidden lg:block pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-black/[0.04] to-transparent" />
      </div>
    </section>
  );
}

// ── Collage editorial estilo Asia Sur (1 foto principal + 2 detalles apilados) ──
function CollageEditorial({
  mainSrc,
  topSrc,
  bottomSrc,
  altMain,
  altTop,
  altBottom,
  compact = false,
}: {
  mainSrc: string;
  topSrc: string;
  bottomSrc: string;
  altMain: string;
  altTop: string;
  altBottom: string;
  compact?: boolean;
}) {
  return (
    <div className={`grid grid-cols-[1.45fr_1fr] gap-2 w-full shrink-0 ${compact ? "h-[205px]" : "h-[230px] sm:h-[260px] lg:h-[225px]"}`}>
      <div className="overflow-hidden bg-stone-900 h-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mainSrc} alt={altMain} className="w-full h-full object-cover" />
      </div>
      <div className="grid grid-rows-2 gap-2 h-full">
        <div className="overflow-hidden bg-stone-900 h-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={topSrc} alt={altTop} className="w-full h-full object-cover" />
        </div>
        <div className="overflow-hidden bg-stone-900 h-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={bottomSrc} alt={altBottom} className="w-full h-full object-cover" />
        </div>
      </div>
    </div>
  );
}

// ── Ficha de negocio/lugar real ────────────────────────────────────────────
function LugarEditorial({
  nombre,
  zona,
  tag,
  desc,
  continuo = false,
}: {
  nombre: string;
  zona: string;
  tag: string;
  desc: string;
  continuo?: boolean;
}) {
  return (
    <div className="pb-3 border-b border-black/10 last:border-b-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9.5px] font-extrabold uppercase tracking-[0.18em]" style={{ color: VERDE }}>
          {tag}
        </span>
        <a
          href={mapsUrl(nombre)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-neutral-500 hover:text-[#0b4d2c] transition"
        >
          <span className="material-symbols-outlined text-[13px]">location_on</span>
          <span>Mapa</span>
        </a>
      </div>
      <h3 className={`font-serif font-black text-[#111] leading-snug mt-0.5 ${continuo ? "text-lg" : "text-[15.5px]"}`}>
        {nombre}
      </h3>
      <p className="text-[11px] font-mono text-neutral-500">{zona}</p>
      <p className={`text-neutral-700 mt-1 ${continuo ? "text-[14.5px] leading-[1.68]" : "text-[12px] leading-relaxed"}`}>
        {desc}
      </p>
    </div>
  );
}

// ── Componente principal ───────────────────────────────────────────────────
export default function Guia2025Client({ negocios }: { negocios: NegocioGuiaReal[] }) {
  const [spreadIdx, setSpreadIdx] = useState(0);
  const [mobilePageIdx, setMobilePageIdx] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const [turnDir, setTurnDir] = useState<"next" | "prev">("next");
  const [modoLectura, setModoLectura] = useState<"continuo" | "revista">("continuo");
  const [sumarioOpen, setSumarioOpen] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [guardadoBib, setGuardadoBib] = useState(false);
  const [toastBib, setToastBib] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [scale, setScale] = useState<number>(1);
  const ocultoScroll = useOcultarAlScroll();
  const logoRevista = useLogoRevista();

  const totalSpreads = SPREADS.length;
  const totalMobilePages = SPREADS.length * 2;
  const activeSpreadIdx = isMobile && modoLectura === "revista" ? Math.floor(mobilePageIdx / 2) : spreadIdx;
  const activeSide: "left" | "right" | undefined =
    isMobile && modoLectura === "revista" ? (mobilePageIdx % 2 === 0 ? "left" : "right") : undefined;
  const actual = SPREADS[activeSpreadIdx];
  const currentStep = isMobile && modoLectura === "revista" ? mobilePageIdx : spreadIdx;
  const totalSteps = isMobile && modoLectura === "revista" ? totalMobilePages : totalSpreads;

  useEffect(() => {
    setGuardadoBib(estaEnBiblioteca(LIBRO_GUIA_2025.id));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.revistaLector = "1";
    return () => {
      delete document.documentElement.dataset.revistaLector;
    };
  }, []);

  useEffect(() => {
    const updateScale = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      if (modoLectura !== "revista" || !stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const targetW = mobile ? PAGE_W : MASTER_W;
      const next = Math.min(rect.width / targetW, rect.height / MASTER_H, 1.15);
      setScale(Math.max(0.35, next));
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    if (stageRef.current) ro.observe(stageRef.current);
    window.addEventListener("resize", updateScale);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateScale);
    };
  }, [modoLectura]);

  const irASpread = (idx: number) => {
    const clamped = Math.max(0, Math.min(totalSpreads - 1, idx));
    setTurnDir(clamped >= activeSpreadIdx ? "next" : "prev");
    setSpreadIdx(clamped);
    setMobilePageIdx(clamped * 2);
    setSumarioOpen(false);
    if (modoLectura === "continuo") {
      const el = document.getElementById(SPREADS[clamped].id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const irPaso = (delta: 1 | -1) => {
    setTurnDir(delta > 0 ? "next" : "prev");
    if (isMobile && modoLectura === "revista") {
      setMobilePageIdx((p) => {
        const next = Math.max(0, Math.min(totalMobilePages - 1, p + delta));
        setSpreadIdx(Math.floor(next / 2));
        return next;
      });
    } else {
      setSpreadIdx((i) => {
        const next = Math.max(0, Math.min(totalSpreads - 1, i + delta));
        setMobilePageIdx(next * 2);
        return next;
      });
    }
  };

  useEffect(() => {
    if (modoLectura !== "revista") return;
    const onKey = (e: KeyboardEvent) => {
      if (sumarioOpen) {
        if (e.key === "Escape") setSumarioOpen(false);
        return;
      }
      if (e.key === "ArrowRight") irPaso(1);
      if (e.key === "ArrowLeft") irPaso(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modoLectura, sumarioOpen, isMobile]);

  const onTouchStart = (e: React.TouchEvent) => {
    if (modoLectura !== "revista") return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (modoLectura !== "revista" || !touchStartRef.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0 && currentStep < totalSteps - 1) irPaso(1);
      if (dx > 0 && currentStep > 0) irPaso(-1);
    }
  };

  const compartir = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "https://bogahub.app/revista/guia-2025";
    try {
      if (navigator.share) {
        await navigator.share({
          title: "Guía Comercial & Turística de Pucallpa · De la Selva #01",
          text: "Restaurantes, hoteles, cafés, rutas y comercios recomendados de Pucallpa en la Revista De la Selva.",
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2200);
    } catch {
      /* cancelado */
    }
  };

  const toggleGuardar = () => {
    const { guardado } = toggleLibroBiblioteca(LIBRO_GUIA_2025);
    setGuardadoBib(guardado);
    setToastBib(guardado ? "Guardado en Mi Biblioteca" : "Quitado de Mi Biblioteca");
    window.setTimeout(() => setToastBib(null), 2200);
  };

  const fitVp = modoLectura === "revista";
  const continuo = !fitVp;
  const bodyCls = continuo
    ? "font-body-md text-[16px] sm:text-[16.5px] lg:text-[15px] leading-[1.8] lg:leading-[1.74] text-[#1f1f1f]"
    : "font-body-md text-[13px] leading-[1.65] text-[#222]";

  const renderSpread = (idx: number, onlySide?: "left" | "right") => {
    switch (idx) {
      // ── 0. PORTADA ──────────────────────────────────────────────────────
      case 0: {
        const portadaVisual = (
          <div className="relative min-h-[380px] h-full overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/portada-guia-2025.jpg"
              alt="Portada Guía Comercial & Turística de Pucallpa 2025 · De la Selva"
              className="absolute inset-0 w-full h-full object-cover"
            />
          </div>
        );

        const portadaSumario = (
          <div className="p-6 sm:p-8 lg:p-8 xl:p-10 h-full flex flex-col justify-between bg-gradient-to-b from-[#082616] to-[#061b10] text-white">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.42em] text-[#f4d978]">
                BogaHub · Revista De la Selva
              </p>
              <div className="w-12 h-0.5 mt-3 mb-3.5" style={{ backgroundColor: ORO }} />
              <h1 className="font-serif font-black text-4xl xl:text-[48px] tracking-tight leading-[1.03]">
                Guía Oficial Pucallpa
              </h1>
              <p className="font-serif italic text-lg xl:text-xl text-white/85 mt-2 leading-snug">
                Edición Comercial &amp; Turística · 2025
              </p>

              <p className="font-body-md text-[13px] xl:text-sm text-white/75 leading-relaxed mt-4 max-w-[44ch]">
                Restaurantes icónicos, cafés de cacao ucayalino, hoteles, lagunas y comercios recomendados reunidos en
                la primera edición anual de <strong>De la Selva</strong>.
              </p>

              <div className="mt-5 pt-4 border-t border-white/15 grid grid-cols-2 gap-x-4 gap-y-2">
                {[
                  [1, "02", "Pucallpa en 48 horas"],
                  [2, "04", "El Tuyuyo & PapáCholo"],
                  [3, "06", "Balsa Anaconda & Clásicos"],
                  [4, "08", "Ukaw & Cafés de Ucayali"],
                  [6, "12", "Hoteles & Lodges"],
                  [7, "14", "Yarinacocha & Boquerón"],
                  [8, "16", "Comercios en BogaHub"],
                  [9, "18", "Staff & Cierre"],
                ].map(([target, pag, label]) => (
                  <button
                    key={String(pag)}
                    type="button"
                    onClick={() => irASpread(Number(target))}
                    className="flex items-baseline gap-2 text-left hover:text-[#f4d978] transition cursor-pointer"
                  >
                    <span className="font-mono text-[11px] font-bold shrink-0" style={{ color: ORO }}>
                      {pag}
                    </span>
                    <span className="text-xs text-white/85 hover:text-white leading-snug">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => irASpread(1)}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#e0a72e] text-[#071f12] font-bold text-xs uppercase tracking-[0.18em] hover:brightness-105 active:scale-95 transition cursor-pointer"
              >
                <span>Abrir guía</span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </button>
              <button
                type="button"
                onClick={() => setSumarioOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-3 border border-white/25 text-white/90 text-xs font-bold uppercase tracking-[0.16em] hover:bg-white/10 transition cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">menu_book</span>
                <span>Ver sumario</span>
              </button>
            </div>
          </div>
        );

        if (onlySide) {
          return (
            <section id="portada" className="w-full h-full bg-[#071f12] text-white shadow-[0_14px_40px_rgba(0,0,0,0.25)] overflow-hidden">
              {onlySide === "left" ? portadaVisual : portadaSumario}
            </section>
          );
        }

        return (
          <section
            id="portada"
            className={`scroll-mt-14 relative bg-[#071f12] text-white shadow-[0_6px_20px_rgba(0,0,0,0.12)] lg:shadow-[0_24px_70px_rgba(0,0,0,0.25)] overflow-hidden grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] min-h-[calc(100dvh-56px)] lg:min-h-0 lg:border lg:border-black/15 ${
              fitVp ? "lg:w-full lg:h-full" : "lg:min-h-[740px]"
            }`}
          >
            {portadaVisual}
            {portadaSumario}
          </section>
        );
      }

      // ── 1. PUCALLPA EN 48 HORAS ─────────────────────────────────────────
      case 1:
        return (
          <SpreadShell
            id="pucallpa-48h"
            fitViewport={fitVp}
            onlySide={onlySide}
            left={
              <MagPage pageNum="02" kicker="Bienvenida · Pucallpa">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                  La Capital de Ucayali
                </p>
                <h2 className="font-serif font-black text-3xl tracking-tight leading-[1.05] mt-1">
                  PUCALLPA EN 48 HORAS
                </h2>
                <p className="font-serif italic text-[14px] text-neutral-600 mt-1.5 leading-snug">
                  Tierra roja a orillas del Ucayali: gastronomía vibrante, lagunas navegables y hospitalidad amazónica.
                </p>

                <div className="my-3.5">
                  <CollageEditorial
                    mainSrc="https://upload.wikimedia.org/wikipedia/commons/thumb/0/01/Plaza_de_Armas_de_Pucallpa%2C_Per%C3%BA.jpg/800px-Plaza_de_Armas_de_Pucallpa%2C_Per%C3%BA.jpg"
                    topSrc="https://upload.wikimedia.org/wikipedia/commons/thumb/3/32/La_catedral_de_Pucallpa_2022.jpg/500px-La_catedral_de_Pucallpa_2022.jpg"
                    bottomSrc="https://upload.wikimedia.org/wikipedia/commons/thumb/1/1f/Reloj_publico_pucallpa_2022.jpg/500px-Reloj_publico_pucallpa_2022.jpg"
                    altMain="Plaza de Armas de Pucallpa"
                    altTop="Catedral de Pucallpa"
                    altBottom="Reloj Público de Pucallpa"
                    compact={fitVp}
                  />
                </div>

                <DropCap continuo={continuo}>
                  Pucallpa se descubre sin apuro: empieza temprano con un café ucayalino o un desayuno de tacacho,
                  recorre a pie la Plaza de Armas y el Reloj Público, y reserva la tarde para navegar hacia las
                  comunidades shipibo-konibo de Yarinacocha cuando cae el sol sobre el agua.
                </DropCap>
              </MagPage>
            }
            right={
              <MagPage pageNum="03" kicker="Datos Prácticos">
                <div className="flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <h3 className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#111]">
                      Lo esencial antes de salir
                    </h3>
                    <p className={bodyCls}>
                      A menos de una hora de vuelo desde Lima y conectada por la carretera Federico Basadre, Pucallpa es
                      el gran puerto fluvial de la selva central peruana. Su temperatura promedio ronda los 26–33 °C todo
                      el año, así que ropa fresca de algodón, bloqueador solar y repelente son indispensables.
                    </p>
                    <p className={bodyCls}>
                      Dentro de la ciudad todo se mueve en <strong>motocarro (mototaxi)</strong>: las carreras cortas
                      rondan los S/ 3 a S/ 5 y siempre se acuerdan antes de subir. Para ir a Yarinacocha (a 15–20 min),
                      los taxis y motocarros salen constantemente desde el centro.
                    </p>
                  </div>

                  <blockquote className="py-3 border-y-2 border-[#111]">
                    <p className="font-serif font-black text-lg xl:text-xl leading-[1.18] uppercase">
                      “En Pucallpa la ciudad se vive entre el aroma de la brasa, el murmullo del río y el atardecer en Yarinacocha.”
                    </p>
                  </blockquote>

                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      ["Clima", "26° – 33 °C · Cálido tropical"],
                      ["Transporte", "Motocarro urbano · S/ 3–5"],
                      ["Imperdible", "Atardecer en Yarinacocha"],
                    ].map(([t, d]) => (
                      <div key={t} className="bg-[#f6f5f1] border border-black/10 p-3">
                        <p className="text-[9.5px] font-extrabold uppercase tracking-[0.16em]" style={{ color: VERDE }}>
                          {t}
                        </p>
                        <p className="text-[11.5px] text-neutral-700 mt-1 leading-snug">{d}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </MagPage>
            }
          />
        );

      // ── 2. GASTRONOMÍA DE AUTOR: EL TUYUYO & PAPÁCHOLO ──────────────────
      case 2:
        return (
          <SpreadShell
            id="gastronomia-1"
            fitViewport={fitVp}
            onlySide={onlySide}
            left={
              <MagPage pageNum="04" kicker="Gastronomía · Alta Cocina">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                  Sabores de Ucayali
                </p>
                <h2 className="font-serif font-black text-3xl tracking-tight leading-[1.05] mt-1">
                  LA NUEVA MESA AMAZÓNICA
                </h2>
                <p className="font-serif italic text-[14px] text-neutral-600 mt-1.5 leading-snug">
                  Cocinas pucallpinas que elevan el paiche, la cocona, el ají charapita y el camu camu a nivel de autor.
                </p>

                <div className="my-3.5">
                  <CollageEditorial
                    mainSrc="https://upload.wikimedia.org/wikipedia/commons/thumb/1/11/Tacacho_con_cecina.jpg/800px-Tacacho_con_cecina.jpg"
                    topSrc="https://upload.wikimedia.org/wikipedia/commons/thumb/e/e6/Patarashca_en_hoja_de_bijao.jpg/500px-Patarashca_en_hoja_de_bijao.jpg"
                    bottomSrc="https://upload.wikimedia.org/wikipedia/commons/thumb/e/eb/Juane%2C_plato_emblema_de_la_selva_del_Per%C3%BA.jpg/500px-Juane%2C_plato_emblema_de_la_selva_del_Per%C3%BA.jpg"
                    altMain="Tacacho con cecina amazónica"
                    altTop="Patarashca en hoja de bijao"
                    altBottom="Juane tradicional de la selva"
                    compact={fitVp}
                  />
                </div>

                <DropCap continuo={continuo}>
                  Comer en Pucallpa es descubrir una despensa única en el mundo: pescados de río como paiche, doncella y
                  boquichico; frutas intensas como aguaje, camu camu y cocona; y técnicas ancestrales a la brasa y en
                  hoja de bijao reinterpretadas por chefs locales.
                </DropCap>
              </MagPage>
            }
            right={
              <MagPage pageNum="05" kicker="Gastronomía · Recomendados">
                <div className="flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <LugarEditorial
                      nombre="El Tuyuyo"
                      zona="Centro de Pucallpa · Ucayali"
                      tag="Cocina Amazónica Contemporánea"
                      desc="Referente gastronómico en Pucallpa por su propuesta que revaloriza insumos locales: paiche en distintas técnicas, tiraditos con toques selváticos, salsas de cocona y maridajes frescos."
                      continuo={continuo}
                    />
                    <LugarEditorial
                      nombre="PapáCholo Restaurante"
                      zona="Pucallpa · Zona Urbana"
                      tag="Alta Cocina Artesanal"
                      desc="Combina cocina artesanal con sabores de la selva: canastas de plátano con camarones, pastas hechas en casa con carnes regionales y cócteles de camu camu y açaí."
                      continuo={continuo}
                    />
                  </div>

                  <blockquote className="py-3 border-y-2 border-[#111]">
                    <p className="font-serif font-black text-lg xl:text-xl leading-[1.18] uppercase">
                      “El ají charapita y la hoja de bijao son el alma silenciosa de toda gran cocina ucayalina.”
                    </p>
                  </blockquote>
                </div>
              </MagPage>
            }
          />
        );

      // ── 3. GASTRONOMÍA CLÁSICA: BALSA ANACONDA, PARRILLAS & 5 PLATOS ────
      case 3:
        return (
          <SpreadShell
            id="gastronomia-2"
            fitViewport={fitVp}
            onlySide={onlySide}
            left={
              <MagPage pageNum="06" kicker="Gastronomía · Clásicos">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                  Frente a la Laguna y a la Brasa
                </p>
                <h2 className="font-serif font-black text-3xl tracking-tight leading-[1.05] mt-1">
                  TRADICIÓN &amp; SABOR LOCAL
                </h2>

                <div className="mt-4 space-y-4">
                  <LugarEditorial
                    nombre="Balsa Turística Anaconda"
                    zona="Malecón de Puerto Callao · Yarinacocha"
                    tag="Restaurante Flotante"
                    desc="Clásico imperdible construido sobre una plataforma flotante en la laguna de Yarinacocha. Ideal para almorzar juane, patarashca o ceviche de doncella sintiendo la brisa del agua."
                    continuo={continuo}
                  />
                  <LugarEditorial
                    nombre="La Chonta al Palo / Al Palo y la Parrilla"
                    zona="Pucallpa · Ucayali"
                    tag="Parrillas & Ambiente Familiar"
                    desc="Espacios amplios muy queridos por familias pucallpinas que combinan carnes al palo, cortes a la parrilla, platos típicos y música en vivo los fines de semana."
                    continuo={continuo}
                  />
                  <LugarEditorial
                    nombre="Restaurant Pihuichos Perú"
                    zona="Yarinacocha · Pucallpa"
                    tag="Cocina Regional & Marina"
                    desc="Porciones generosas de pescado fresco de río y platos típicos preparados al momento, destacado por su atención cálida cerca de la laguna."
                    continuo={continuo}
                  />
                </div>
              </MagPage>
            }
            right={
              <MagPage pageNum="07" kicker="Guía de Sabores">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                  Menú Esencial
                </p>
                <h2 className="font-serif font-black text-2xl sm:text-3xl tracking-tight leading-[1.08] mt-1">
                  5 PLATOS QUE DEBES PROBAR EN PUCALLPA
                </h2>

                <ol className="mt-4 space-y-3">
                  {[
                    ["01", "Tacacho con cecina y chorizo", "Plátano bellaco asado a las brasas y machacado, servido con cerdo ahumado y ají de cocona."],
                    ["02", "Patarashca en hoja de bijao", "Pescado de río sazonado con sacha culantro y ají dulce, asado envuelto en su propia hoja."],
                    ["03", "Juane de gallina", "Arroz sazonado con palillo y gallina regional envuelto en hoja de bijao; emblema de San Juan."],
                    ["04", "Inchicapi de gallina", "Sopa prehispánica espesa de maní tostado, choclo, yuca y culantro de monte."],
                    ["05", "Ceviche de doncella o paiche", "Pescado fresco de agua dulce marinado al instante con limón regional y ají charapita."],
                  ].map(([n, t, d]) => (
                    <li key={n} className="flex items-start gap-3 pb-2.5 border-b border-black/10 last:border-b-0">
                      <span className="font-mono text-xs font-extrabold px-2 py-0.5 bg-[#0b4d2c] text-white shrink-0 mt-0.5">
                        {n}
                      </span>
                      <div>
                        <p className="font-serif font-bold text-sm text-[#111]">{t}</p>
                        <p className="text-xs text-neutral-700 leading-relaxed mt-0.5">{d}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </MagPage>
            }
          />
        );

      // ── 4. CAFÉS & CACAO FINO ───────────────────────────────────────────
      case 4:
        return (
          <SpreadShell
            id="cafes-cacao"
            fitViewport={fitVp}
            onlySide={onlySide}
            left={
              <MagPage pageNum="08" kicker="Cafés & Cacao Fino">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                  Tardes en la Ciudad
                </p>
                <h2 className="font-serif font-black text-3xl tracking-tight leading-[1.05] mt-1">
                  LA RUTA DEL CACAO &amp; EL CAFÉ
                </h2>
                <p className="font-serif italic text-[14px] text-neutral-600 mt-1.5 leading-snug">
                  Ucayali produce uno de los cacaos finos de aroma más premiados del Perú —y hoy se disfruta en barras y cafés locales.
                </p>

                <div className="my-3.5 overflow-hidden bg-stone-900 aspect-[16/10] max-h-[215px] w-full shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=900&q=80"
                    alt="Café y cacao amazónico en Pucallpa"
                    className="w-full h-full object-cover"
                  />
                </div>

                <DropCap continuo={continuo}>
                  Cuando el calor del mediodía cede paso a la brisa de las cinco de la tarde, Pucallpa despliega una
                  escena cada vez más cuidada de chocolaterías artesanales y cafeterías con aire acondicionado, ideales
                  para conversar, trabajar o llevar un recuerdo gourmet de la región.
                </DropCap>
              </MagPage>
            }
            right={
              <MagPage pageNum="09" kicker="Cafés · Recomendados">
                <div className="space-y-4">
                  <LugarEditorial
                    nombre="Ukaw Chocolate Fino Amazónico"
                    zona="Pucallpa · Ucayali"
                    tag="Chocolatería & Café de Origen"
                    desc="Parada obligada para probar barras de chocolate fino elaborado con granos nativos de Ucayali, bebidas frías de cacao y postres regionales con identidad."
                    continuo={continuo}
                  />
                  <LugarEditorial
                    nombre="Manu Café"
                    zona="Plaza de Armas & Centros Comerciales"
                    tag="Cafetería Clásica"
                    desc="Espacio moderno y céntrico muy popular en la ciudad para disfrutar espressos, frappés, helados, sándwiches y repostería."
                    continuo={continuo}
                  />
                  <LugarEditorial
                    nombre="Rutta Café & Dilema"
                    zona="Centro de Pucallpa"
                    tag="Café de Especialidad & Tardes"
                    desc="Alternativas acogedoras con personalidad propia para una buena taza de café peruano, infusiones frías y piqueos ligeros."
                    continuo={continuo}
                  />
                </div>
              </MagPage>
            }
          />
        );

      // ── 5. INTERMEDIO: CUÁNDO VIAJAR + ESPACIO DE MARCA 01 ──────────────
      case 5:
        return (
          <SpreadShell
            id="intermedio-1"
            fitViewport={fitVp}
            onlySide={onlySide}
            left={
              <MagPage pageNum="10" kicker="Consejos del Viajero">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                  Calendario Amazónico
                </p>
                <h2 className="font-serif font-black text-3xl tracking-tight leading-[1.06] mt-1">
                  ¿CUÁNDO VISITAR PUCALLPA?
                </h2>

                <div className="mt-4 space-y-3.5">
                  <DropCap continuo={continuo}>
                    Ucayali tiene dos grandes estaciones marcadas por el río: la temporada seca o verano amazónico (de
                    mayo a septiembre) y la época de lluvias y creciente (de noviembre a marzo). Cada una ofrece una cara
                    distinta de la selva.
                  </DropCap>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div className="bg-[#f6f5f1] border-l-4 p-3.5" style={{ borderColor: ORO }}>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#111]">
                        Mayo – Septiembre
                      </p>
                      <p className="text-xs text-neutral-700 mt-1 leading-relaxed">
                        <strong>Verano amazónico:</strong> cielos despejados, playas de arena blanca a orillas del
                        Ucayali y Fiesta de San Juan (24 de junio).
                      </p>
                    </div>
                    <div className="bg-[#f6f5f1] border-l-4 p-3.5" style={{ borderColor: VERDE }}>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#111]">
                        Octubre – Abril
                      </p>
                      <p className="text-xs text-neutral-700 mt-1 leading-relaxed">
                        <strong>Creciente y verdor:</strong> selva exuberante, ríos altos para navegar canales internos y
                        Semana Jubilar de Pucallpa (octubre).
                      </p>
                    </div>
                  </div>
                </div>
              </MagPage>
            }
            right={
              <MagPage dark noPadding>
                <div className="relative flex-1 flex flex-col justify-between p-6 sm:p-8 min-h-[480px] h-full bg-gradient-to-br from-[#082d1a] via-[#0d4427] to-[#061f12]">
                  <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-2.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.26em] text-[#f4d978]">
                      Espacio de Marca · 01
                    </span>
                    <span className="text-[10px] font-mono text-white/60">11</span>
                  </div>

                  <div className="relative z-10 my-auto py-4 text-center flex flex-col items-center">
                    <span className="w-10 h-10 rounded-full border border-[#e0a72e]/50 flex items-center justify-center text-[#f4d978] mb-3.5">
                      <span className="material-symbols-outlined text-[20px]">restaurant</span>
                    </span>
                    <p className="font-serif italic text-white/75 text-xs sm:text-sm">
                      Presencia a página completa en la Guía Oficial
                    </p>
                    <h2 className="font-serif font-black text-2xl sm:text-3xl xl:text-4xl leading-[1.08] mt-1.5 max-w-[14ch]">
                      Destaca tu restaurante o hotel aquí
                    </h2>
                    <p className="font-body-md text-xs sm:text-[13px] text-white/80 mt-3 max-w-[34ch] leading-relaxed">
                      Llega a viajeros y residentes de Pucallpa con una página editorial propia y enlace directo a tus
                      reservas o WhatsApp.
                    </p>
                    <a
                      href={waUrl("Hola De la Selva, quiero reservar un espacio en la Guía Comercial & Turística de Pucallpa.")}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-[#e0a72e] text-[#071f12] font-bold text-xs uppercase tracking-[0.16em] hover:brightness-105 transition"
                    >
                      <span>Reservar por WhatsApp</span>
                      <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                    </a>
                  </div>

                  <div className="relative z-10 text-center text-[10px] font-mono uppercase tracking-[0.22em] text-white/50">
                    De la Selva · Guía Oficial Pucallpa
                  </div>
                </div>
              </MagPage>
            }
          />
        );

      // ── 6. HOSPEDAJE EN PUCALLPA & YARINACOCHA ──────────────────────────
      case 6:
        return (
          <SpreadShell
            id="hospedaje"
            fitViewport={fitVp}
            onlySide={onlySide}
            left={
              <MagPage pageNum="12" kicker="Dónde Hospedarse">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                  Hoteles &amp; Descanso
                </p>
                <h2 className="font-serif font-black text-3xl tracking-tight leading-[1.05] mt-1">
                  HOSPEDAJE EN PUCALLPA
                </h2>
                <p className="font-serif italic text-[13.5px] text-neutral-600 mt-1.5 leading-snug">
                  Desde hoteles ejecutivos con piscina en el centro hasta refugios rodeados de vegetación hacia Yarinacocha.
                </p>

                <div className="mt-4 space-y-4">
                  <LugarEditorial
                    nombre="Wyndham Costa del Sol Pucallpa"
                    zona="Av. San Martín · Centro"
                    tag="Hotel 5 Estrellas · Negocios & Placer"
                    desc="Uno de los hoteles de mayor categoría de la ciudad: piscina al aire libre, spa, restaurante, salones de eventos y ubicación céntrica."
                    continuo={continuo}
                  />
                  <LugarEditorial
                    nombre="Casa Andina Select Pucallpa"
                    zona="Av. Centenario · Pucallpa"
                    tag="Confort Moderno"
                    desc="Diseño contemporáneo con acentos amazónicos, piscina amplia, excelente restaurante y rápida conexión con el aeropuerto."
                    continuo={continuo}
                  />
                </div>
              </MagPage>
            }
            right={
              <MagPage pageNum="13" kicker="Dónde Hospedarse">
                <div className="flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <LugarEditorial
                      nombre="Manish Hotel Ecológico"
                      zona="Ruta a Yarinacocha · Pucallpa"
                      tag="Ecolodge & Naturaleza"
                      desc="Rodeado de amplios jardines tropicales y piscinas, perfecto para desconectarse del ruido urbano sin alejarse de la ciudad."
                      continuo={continuo}
                    />
                    <LugarEditorial
                      nombre="Del Castillo Plaza Hotel"
                      zona="Frente a la Plaza de Armas"
                      tag="Corazón de la Ciudad"
                      desc="Ubicación privilegiada frente a la Plaza de Armas y la Catedral, ideal para recorrer el centro financiero y cultural a pie."
                      continuo={continuo}
                    />
                  </div>

                  <div className="bg-[#f6f5f1] border-l-4 p-3.5" style={{ borderColor: VERDE }}>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#111]">
                      Consejo de reserva
                    </p>
                    <p className="text-xs text-neutral-700 mt-1 leading-relaxed">
                      Para la Fiesta de San Juan (junio), ExpoAmazónica o Semana Jubilar (octubre), conviene reservar
                      hospedaje con 3 a 4 semanas de anticipación.
                    </p>
                  </div>
                </div>
              </MagPage>
            }
          />
        );

      // ── 7. TURISMO & RUTAS IMPERDIBLES ──────────────────────────────────
      case 7:
        return (
          <SpreadShell
            id="turismo-rutas"
            fitViewport={fitVp}
            onlySide={onlySide}
            left={
              <MagPage pageNum="14" kicker="Turismo & Aventura">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                  Imperdibles de Ucayali
                </p>
                <h2 className="font-serif font-black text-3xl tracking-tight leading-[1.05] mt-1">
                  LAGUNAS, CULTURA &amp; CASCADAS
                </h2>

                <div className="my-3.5">
                  <CollageEditorial
                    mainSrc="https://upload.wikimedia.org/wikipedia/commons/thumb/4/46/Laguna_Yarinacocha.jpg/800px-Laguna_Yarinacocha.jpg"
                    topSrc="https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Textiler%C3%ADa_shipiba_en_pucalla.jpg/500px-Textiler%C3%ADa_shipiba_en_pucalla.jpg"
                    bottomSrc="https://upload.wikimedia.org/wikipedia/commons/thumb/8/81/Velo_de_la-novia_de_pucallpa.jpg/500px-Velo_de_la-novia_de_pucallpa.jpg"
                    altMain="Laguna de Yarinacocha"
                    altTop="Textilería shipibo-konibo Kené"
                    altBottom="Catarata Velo de la Novia en el Boquerón"
                    compact={fitVp}
                  />
                </div>

                <DropCap continuo={continuo}>
                  Desde el renovado Bulevar de Yarinacocha salen los botes hacia las comunidades nativas de San
                  Francisco y Santa Clara, donde maestras artesanas bordan el Kené —Patrimonio Cultural de la Nación— a
                  orillas de la laguna.
                </DropCap>
              </MagPage>
            }
            right={
              <MagPage pageNum="15" kicker="Rutas · Ucayali">
                <div className="space-y-3.5">
                  <LugarEditorial
                    nombre="Laguna de Yarinacocha & Bulevar"
                    zona="Puerto Callao · A 20 min del centro"
                    tag="Paseo en Bote & Atardecer"
                    desc="Antiguo meandro del Ucayali ideal para navegar, observar bufeos colorados y disfrutar el malecón al caer la tarde."
                    continuo={continuo}
                  />
                  <LugarEditorial
                    nombre="Comunidad Nativa San Francisco"
                    zona="Orillas de Yarinacocha"
                    tag="Arte Shipibo-Konibo"
                    desc="Talleres familiares de cerámica, bisutería y textiles bordados a mano con diseños geométricos Kené."
                    continuo={continuo}
                  />
                  <LugarEditorial
                    nombre="Boquerón del Padre Abad & Velo de la Novia"
                    zona="Aguaytía · A 3 horas por carretera"
                    tag="Naturaleza & Cascadas"
                    desc="Cañón de casi 70 caídas de agua cristalina en la Cordillera Azul; el Velo de la Novia cae 101 metros en dos saltos."
                    continuo={continuo}
                  />
                </div>
              </MagPage>
            }
          />
        );

      // ── 8. COMERCIO ACTIVO EN BOGAHUB + CONVOCATORIA 2026 ───────────────
      case 8:
        return (
          <SpreadShell
            id="directorio-bogahub"
            fitViewport={fitVp}
            onlySide={onlySide}
            left={
              <MagPage pageNum="16" kicker="Comercio Local · BogaHub">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                  Tiendas Digitales de Pucallpa
                </p>
                <h2 className="font-serif font-black text-2xl sm:text-3xl tracking-tight leading-[1.06] mt-1">
                  NEGOCIOS ACTIVOS EN BOGAHUB
                </h2>
                <p className="font-serif italic text-[13px] text-neutral-600 mt-1">
                  Emprendimientos locales con catálogo en línea y pedido directo por WhatsApp.
                </p>

                <div className="mt-4 space-y-2.5">
                  {negocios.slice(0, 5).map((n) => (
                    <a
                      key={n.id}
                      href={n.href}
                      target={n.externo ? "_blank" : undefined}
                      rel={n.externo ? "noopener noreferrer" : undefined}
                      className="group flex items-center gap-3 p-2.5 bg-[#f6f5f1] border border-black/10 hover:border-[#0b4d2c] transition"
                    >
                      {n.img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={n.img} alt={n.nombre} className="w-12 h-12 object-cover shrink-0 bg-stone-200" />
                      ) : (
                        <div className="w-12 h-12 bg-[#0b4d2c]/10 text-[#0b4d2c] flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[20px]">storefront</span>
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-serif font-bold text-sm text-[#111] truncate group-hover:text-[#0b4d2c]">
                          {n.nombre}
                        </p>
                        <p className="text-[11px] text-neutral-600 truncate">
                          {n.categoria} · {n.zona}
                        </p>
                      </div>
                      <span className="material-symbols-outlined text-[16px] text-neutral-400 group-hover:text-[#0b4d2c]">
                        arrow_forward
                      </span>
                    </a>
                  ))}
                  {negocios.length === 0 && (
                    <p className="text-xs text-neutral-600 py-4">
                      Explora todos los negocios activos de Pucallpa directamente en el directorio de BogaHub.
                    </p>
                  )}
                </div>

                <Link
                  href="/market"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#0b4d2c] hover:underline"
                >
                  <span>Ver todos los comercios en BogaHub</span>
                  <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                </Link>
              </MagPage>
            }
            right={
              <MagPage dark noPadding>
                <div className="relative flex-1 flex flex-col justify-between p-6 sm:p-8 min-h-[480px] h-full bg-gradient-to-br from-[#191612] via-[#262018] to-[#12100d]">
                  <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-2.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.26em] text-[#f4d978]">
                      Edición #02 · Convocatoria 2026
                    </span>
                    <span className="text-[10px] font-mono text-white/60">17</span>
                  </div>

                  <div className="relative z-10 my-auto py-4 text-center flex flex-col items-center">
                    <span className="w-10 h-10 rounded-full border border-[#e0a72e]/50 flex items-center justify-center text-[#f4d978] mb-3.5">
                      <span className="material-symbols-outlined text-[20px]">campaign</span>
                    </span>
                    <p className="font-serif italic text-white/75 text-xs sm:text-sm">
                      La Selva se Renueva · Anuario 2026
                    </p>
                    <h2 className="font-serif font-black text-2xl sm:text-3xl xl:text-4xl leading-[1.08] mt-1.5 max-w-[14ch]">
                      Postula tu negocio para la Edición 2026
                    </h2>
                    <p className="font-body-md text-xs sm:text-[13px] text-white/80 mt-3 max-w-[34ch] leading-relaxed">
                      Si tienes un restaurante, hotel, café, agencia de tours o marca local en Ucayali, separa tu lugar
                      en el próximo anuario de De la Selva.
                    </p>
                    <a
                      href={waUrl("Hola De la Selva, quiero postular mi negocio para la Guía Comercial & Turística 2026.")}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-white text-[#141414] font-bold text-xs uppercase tracking-[0.16em] hover:bg-neutral-100 transition"
                    >
                      <span>Postular por WhatsApp</span>
                      <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                    </a>
                  </div>

                  <div className="relative z-10 text-center text-[10px] font-mono uppercase tracking-[0.22em] text-white/50">
                    De la Selva · BogaHub Ucayali
                  </div>
                </div>
              </MagPage>
            }
          />
        );

      // ── 9. STAFF & CONTRAPORTADA ────────────────────────────────────────
      default:
        return (
          <SpreadShell
            id="cierre"
            fitViewport={fitVp}
            onlySide={onlySide}
            left={
              <MagPage pageNum="18" kicker="Créditos · De la Selva">
                <div className="border-[5px] border-[#111] p-6 sm:p-7 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-baseline justify-between border-b-2 border-[#111] pb-2.5">
                      <h2 className="font-serif font-black text-3xl sm:text-4xl tracking-tight leading-none">STAFF</h2>
                      <span className="font-mono text-[10.5px] font-bold tracking-widest">DE LA SELVA · Nº 01</span>
                    </div>

                    <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-[11.5px] leading-relaxed">
                      <div>
                        <p className="font-extrabold uppercase tracking-[0.16em] text-[#111]">Dirección Editorial</p>
                        <p className="text-neutral-600 mt-0.5">Redacción De la Selva</p>
                      </div>
                      <div>
                        <p className="font-extrabold uppercase tracking-[0.16em] text-[#111]">Curaduría Local</p>
                        <p className="text-neutral-600 mt-0.5">Guía Oficial Pucallpa · Ucayali</p>
                      </div>
                      <div>
                        <p className="font-extrabold uppercase tracking-[0.16em] text-[#111]">Arte &amp; Diseño</p>
                        <p className="text-neutral-600 mt-0.5">Estudio De la Selva</p>
                      </div>
                      <div>
                        <p className="font-extrabold uppercase tracking-[0.16em] text-[#111]">Publicación</p>
                        <p className="text-neutral-600 mt-0.5">Edición Anual 2025 · BogaHub</p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-8 pt-4 border-t border-black/15 flex items-end justify-between">
                    <div>
                      <span className="font-serif font-black text-xl tracking-tight">
                        De la <span style={{ color: VERDE }}>Selva</span>
                      </span>
                      <p className="text-[10px] text-neutral-500 mt-0.5">bogahub.app/revista</p>
                    </div>
                    <span className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-neutral-500">
                      Pucallpa · Ucayali · 2025
                    </span>
                  </div>
                </div>
              </MagPage>
            }
            right={
              <MagPage dark noPadding>
                <div className="relative flex-1 flex flex-col justify-between p-7 sm:p-9 min-h-[480px] h-full bg-gradient-to-b from-[#082d1a] to-[#051a0f] text-center items-center">
                  <span className="text-[10px] font-mono uppercase tracking-[0.28em] text-[#f4d978]">
                    Fin de la Edición #01 · 2025
                  </span>

                  <div className="my-auto py-6 flex flex-col items-center">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.38em] text-white/60">
                      BogaHub · Revista
                    </p>
                    <h2 className="font-serif font-black text-4xl sm:text-5xl tracking-tight mt-2 text-white">
                      De la Selva
                    </h2>
                    <div className="w-12 h-0.5 my-4" style={{ backgroundColor: ORO }} />
                    <p className="font-serif italic text-sm sm:text-base text-white/80 max-w-[30ch]">
                      Guía Comercial &amp; Turística de Pucallpa. Guárdala en tu biblioteca o compártela con quien
                      visite Ucayali.
                    </p>

                    <div className="mt-6 flex flex-col sm:flex-row items-center gap-3">
                      <button
                        type="button"
                        onClick={compartir}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#e0a72e] text-[#071f12] font-bold text-xs uppercase tracking-[0.16em] hover:brightness-105 transition cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">share</span>
                        <span>{copiado ? "¡Enlace copiado!" : "Compartir guía"}</span>
                      </button>
                      <Link
                        href="/revista"
                        className="inline-flex items-center gap-2 px-5 py-2.5 border border-white/30 text-white font-bold text-xs uppercase tracking-[0.16em] hover:bg-white/10 transition"
                      >
                        <span>Volver a la Revista</span>
                      </Link>
                    </div>
                  </div>

                  <div className="w-full pt-3 border-t border-white/15 flex items-center justify-between text-[10px] font-mono text-white/55">
                    <button
                      type="button"
                      onClick={() => irASpread(0)}
                      className="hover:text-white transition cursor-pointer uppercase tracking-widest"
                    >
                      ↑ Volver a portada
                    </button>
                    <span>19</span>
                  </div>
                </div>
              </MagPage>
            }
          />
        );
    }
  };

  const canvasW = isMobile ? PAGE_W : MASTER_W;

  return (
    <div className={`min-h-dvh flex flex-col bg-[#e9e6df] ${fitVp ? "h-dvh overflow-hidden" : ""}`}>
      <style>{`
        @keyframes magTurnNext {
          0% { opacity: 0; transform: perspective(1400px) rotateY(-6deg) translateX(26px); }
          100% { opacity: 1; transform: perspective(1400px) rotateY(0deg) translateX(0); }
        }
        @keyframes magTurnPrev {
          0% { opacity: 0; transform: perspective(1400px) rotateY(6deg) translateX(-26px); }
          100% { opacity: 1; transform: perspective(1400px) rotateY(0deg) translateX(0); }
        }
        .mag-turn-next { animation: magTurnNext 0.34s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .mag-turn-prev { animation: magTurnPrev 0.34s cubic-bezier(0.22, 1, 0.36, 1) both; }
      `}</style>

      {/* Cabecera limpia estilo De la Selva */}
      <header className="sticky top-0 z-40 shrink-0 bg-surface/95 text-on-surface backdrop-blur-md border-b border-surface-container-high">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-4 lg:px-8 h-14 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Link
              href="/revista"
              aria-label="Volver a De la Selva"
              className="w-9 h-9 -ml-1.5 flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container-high active:scale-90 transition shrink-0"
            >
              <span className="material-symbols-outlined text-[24px]">chevron_left</span>
            </Link>
            <Link href="/revista" className="flex items-center gap-2 min-w-0 shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoRevista} alt="De la Selva" className="w-8 h-8 rounded-lg object-contain shrink-0" />
              <span className="font-headline-sm font-black tracking-tight text-[15px] text-on-surface leading-none whitespace-nowrap">
                De la <span style={{ color: VERDE }}>Selva</span>
              </span>
            </Link>
            <span className="hidden md:block w-px h-4 bg-black/15 mx-1 shrink-0" />
            <span className="hidden md:block text-xs font-medium text-secondary truncate">
              Guía Oficial 2025 · {actual.titulo}
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div className="inline-flex items-center bg-surface-container-high rounded-full p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setModoLectura("continuo")}
                className={`px-2.5 py-1 rounded-full font-bold transition cursor-pointer ${
                  modoLectura === "continuo" ? "bg-[#0b4d2c] text-white shadow-2xs" : "text-secondary hover:text-on-surface"
                }`}
              >
                Continuo
              </button>
              <button
                type="button"
                onClick={() => setModoLectura("revista")}
                className={`px-2.5 py-1 rounded-full font-bold transition cursor-pointer ${
                  modoLectura === "revista" ? "bg-[#0b4d2c] text-white shadow-2xs" : "text-secondary hover:text-on-surface"
                }`}
              >
                Páginas
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSumarioOpen(true)}
              aria-label="Abrir sumario"
              title="Sumario"
              className="w-9 h-9 sm:w-auto sm:h-9 sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-full text-on-surface hover:bg-surface-container-high text-xs font-bold transition cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">toc</span>
              <span className="hidden sm:inline">Sumario</span>
            </button>

            <button
              type="button"
              onClick={compartir}
              aria-label="Compartir guía"
              title={copiado ? "Enlace copiado" : "Compartir"}
              className="w-9 h-9 inline-flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container-high active:scale-90 transition cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">{copiado ? "check" : "ios_share"}</span>
            </button>

            <button
              type="button"
              onClick={toggleGuardar}
              aria-label={guardadoBib ? "Quitar de Mi Biblioteca" : "Guardar en Mi Biblioteca"}
              title={guardadoBib ? "En Mi Biblioteca" : "Guardar en Mi Biblioteca"}
              className={`w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-surface-container-high active:scale-90 transition cursor-pointer ${
                guardadoBib ? "text-[#0b4d2c]" : "text-on-surface"
              }`}
            >
              <span
                className="material-symbols-outlined text-[21px]"
                style={guardadoBib ? { fontVariationSettings: "'FILL' 1" } : undefined}
              >
                bookmark
              </span>
            </button>
          </div>
        </div>
      </header>

      {toastBib && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[90] px-4 py-2 rounded-full bg-[#071f12] text-white text-xs font-bold shadow-lg border border-white/15">
          {toastBib}
        </div>
      )}

      {/* Mesa de lectura */}
      <main
        className={`flex-1 ${
          fitVp ? "min-h-0 p-2.5 sm:p-4 flex flex-col overflow-hidden" : "lg:py-3 lg:px-5 lg:pb-8"
        }`}
      >
        {modoLectura === "revista" ? (
          <div
            ref={stageRef}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            className="w-full flex-1 min-h-0 flex items-center justify-center"
          >
            <div
              style={{
                width: `${Math.round(canvasW * scale)}px`,
                height: `${Math.round(MASTER_H * scale)}px`,
              }}
              className="relative shrink-0"
            >
              <div
                style={{
                  width: `${canvasW}px`,
                  height: `${MASTER_H}px`,
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                }}
              >
                <div
                  key={`${activeSpreadIdx}-${activeSide ?? "both"}`}
                  className={`w-full h-full ${turnDir === "next" ? "mag-turn-next" : "mag-turn-prev"}`}
                >
                  {renderSpread(activeSpreadIdx, activeSide)}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-[1160px] w-full mx-auto space-y-4 lg:space-y-3 pb-6 lg:pb-0">
            {SPREADS.map((s, i) => (
              <div key={s.id}>{renderSpread(i)}</div>
            ))}
          </div>
        )}
      </main>

      {/* Barra inferior de paginación */}
      {modoLectura === "revista" && (
        <div
          className={`z-30 shrink-0 bg-white/95 backdrop-blur-md border-t border-black/10 transition-all duration-300 ease-out ${
            !fitVp && ocultoScroll ? "translate-y-full opacity-0" : "translate-y-0 opacity-100"
          }`}
        >
          <div className="max-w-[1280px] mx-auto px-3 sm:px-4 lg:px-8 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:py-2 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentStep === 0}
              onClick={() => irPaso(-1)}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-[0.12em] border border-black/20 text-[#111] hover:bg-[#111] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              <span>Anterior</span>
            </button>

            <div className="flex flex-col items-center">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-neutral-500">
                {isMobile ? `Hoja ${currentStep + 1} / ${totalSteps}` : `${actual.paginas} · ${currentStep + 1}/${totalSteps}`}
              </span>
              <div className="hidden sm:flex items-center gap-1 mt-1">
                {SPREADS.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Ir a ${s.titulo}`}
                    onClick={() => irASpread(i)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      i === activeSpreadIdx ? "w-5 bg-[#0b4d2c]" : "w-1.5 bg-black/20 hover:bg-black/40"
                    }`}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={currentStep === totalSteps - 1}
              onClick={() => irPaso(1)}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-[0.12em] bg-[#0b4d2c] text-white hover:brightness-110 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
            >
              <span>Siguiente</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </button>
          </div>
        </div>
      )}

      {/* Drawer de Sumario */}
      {sumarioOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setSumarioOpen(false)}
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white h-full p-6 overflow-y-auto shadow-2xl flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between border-b border-black/15 pb-3.5">
                <div>
                  <span className="text-[9.5px] font-mono uppercase tracking-[0.22em] text-neutral-500">
                    De la Selva · Nº 01
                  </span>
                  <h2 className="font-serif font-black text-2xl text-[#111]">Sumario</h2>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar sumario"
                  onClick={() => setSumarioOpen(false)}
                  className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-600 hover:bg-neutral-200 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>

              <div className="mt-4 divide-y divide-black/10">
                {SPREADS.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => irASpread(i)}
                    className={`w-full text-left py-2.5 px-2 flex items-start justify-between gap-3 hover:bg-neutral-50 transition cursor-pointer ${
                      i === activeSpreadIdx ? "bg-emerald-50/70" : ""
                    }`}
                  >
                    <div>
                      <span className="block text-[9.5px] font-extrabold uppercase tracking-[0.18em] text-[#0b4d2c]">
                        {s.seccion}
                      </span>
                      <span className="block font-serif font-bold text-sm text-[#111] mt-0.5">{s.titulo}</span>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-neutral-500 shrink-0 mt-1">
                      {s.paginas}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-6 pt-4 border-t border-black/10 text-[11px] text-neutral-500">
              Guía Comercial &amp; Turística de Pucallpa · De la Selva.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
