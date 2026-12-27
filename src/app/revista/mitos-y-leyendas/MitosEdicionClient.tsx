"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useOcultarAlScroll } from "@/lib/useOcultarAlScroll";
import { useLogoRevista } from "@/lib/revistaLogo";
import { CAPITULOS_MITOS, type CapituloMito } from "@/lib/mitosEdicion";
import {
  LIBRO_MAY_YUSHIN,
  estaEnBiblioteca,
  toggleLibroBiblioteca,
} from "@/lib/bibliotecaRevista";

const VERDE = "#0b4d2c";
const ORO = "#e0a72e";
const WSP_BOGA = "51987911213";
const MASTER_W = 1160;
const PAGE_W = 580;
const MASTER_H = 780;

function waUrl(msg: string) {
  return `https://wa.me/${WSP_BOGA}?text=${encodeURIComponent(msg)}`;
}

type SpreadEntry =
  | { kind: "portada"; id: string; paginas: string; seccion: string; titulo: string }
  | { kind: "mito"; cap: CapituloMito; id: string; slug: string; paginas: string; seccion: string; titulo: string }
  | { kind: "mito-parte2"; cap: CapituloMito; id: string; slug: string; paginas: string; seccion: string; titulo: string }
  | { kind: "marca-1"; id: string; paginas: string; seccion: string; titulo: string }
  | { kind: "marca-2"; id: string; paginas: string; seccion: string; titulo: string }
  | { kind: "epilogo"; id: string; paginas: string; seccion: string; titulo: string }
  | { kind: "cierre"; id: string; paginas: string; seccion: string; titulo: string };

const SPREADS: SpreadEntry[] = [
  {
    kind: "portada",
    id: "portada",
    paginas: "Portada",
    seccion: "Edición Especial Nº 02",
    titulo: "May Yushin · Mitos y Leyendas de la Selva",
  },
  ...CAPITULOS_MITOS.flatMap((c): SpreadEntry[] => {
    const first: SpreadEntry = {
      kind: "mito",
      cap: c,
      id: c.slug,
      slug: c.slug,
      paginas: `${c.paginaIzq} — ${c.paginaDer}`,
      seccion: `${c.seccion} · Cap. ${c.numero}`,
      titulo: c.titulo,
    };
    const items: SpreadEntry[] = c.segundoPliego
      ? [
          first,
          {
            kind: "mito-parte2",
            cap: c,
            id: `${c.slug}-parte-2`,
            slug: c.slug,
            paginas: `${c.segundoPliego.paginaIzq} — ${c.segundoPliego.paginaDer}`,
            seccion: `${c.seccion} · Cap. ${c.numero} (cont.)`,
            titulo: `${c.titulo} (II)`,
          },
        ]
      : [first];
    // Intermedio 1: después de La Yacumama (Editorial Lugares Sagrados + Marca 01)
    if (c.slug === "la-yacumama") {
      items.push({
        kind: "marca-1",
        id: "lugares-y-marca-1",
        paginas: "Especial",
        seccion: "Geografía Sagrada · Ucayali",
        titulo: "Lugares con Leyenda & Turismo",
      });
    }
    // Intermedio 2: después de El Mapinguari (Reglas del Monte + Marca 02)
    if (c.slug === "el-mapinguari") {
      items.push({
        kind: "marca-2",
        id: "reglas-y-marca-2",
        paginas: "Especial",
        seccion: "Sabiduría Amazónica",
        titulo: "Las Reglas del Monte & Pucallpa",
      });
    }
    return items;
  }),
  {
    kind: "epilogo",
    id: "epilogo",
    paginas: "38 — 39",
    seccion: "Epílogo & Glosario",
    titulo: "¿Por qué May Yushin? & Glosario Amazónico",
  },
  {
    kind: "cierre",
    id: "cierre",
    paginas: "40 — 41",
    seccion: "Staff & Cierre",
    titulo: "Staff De la Selva y contraportada",
  },
];

function spreadIdxPorSlug(slug?: string): number {
  if (!slug) return 0;
  const idx = SPREADS.findIndex((s) => s.kind === "mito" && s.slug === slug);
  return idx >= 0 ? idx : 0;
}

// ── Capitular estilo revista impresa (se agranda cómodamente en modo Continuo) ──
function DropCapParagraph({ children, continuo = false }: { children: string; continuo?: boolean }) {
  const first = children.charAt(0);
  const rest = children.slice(1);
  return (
    <p
      className={`font-body-md text-[#1f1f1f] text-pretty ${
        continuo
          ? "text-[16px] sm:text-[16.5px] lg:text-[15px] leading-[1.8] lg:leading-[1.74]"
          : "text-[13px] xl:text-[13.5px] leading-[1.66]"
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

// ── Contenedor de página editorial (numeración real idéntica en PC y móvil) ──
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
          <span className="text-[9px] font-mono uppercase tracking-[0.2em] opacity-45">De la Selva · Especial</span>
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

// ── Pliego estándar de 1 mito completo (1 mito = 1 capítulo / doble página) ──
function CapituloMitoSpread({
  cap,
  fitViewport,
  onlySide,
}: {
  cap: CapituloMito;
  fitViewport: boolean;
  onlySide?: "left" | "right";
}) {
  const continuo = !fitViewport;
  const bodyCls = continuo
    ? "font-body-md text-[16px] sm:text-[16.5px] lg:text-[15px] leading-[1.8] lg:leading-[1.74] text-[#1f1f1f]"
    : "font-body-md text-[13px] leading-[1.66] text-[#222]";

  return (
    <SpreadShell
      id={cap.slug}
      fitViewport={fitViewport}
      onlySide={onlySide}
      left={
        <MagPage pageNum={cap.paginaIzq} kicker={`${cap.seccion} · Cap. ${cap.numero}`}>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
            {cap.subseccion}
          </p>
          <h2 className="font-serif font-black text-3xl sm:text-[34px] xl:text-4xl tracking-tight leading-[1.04] mt-1">
            {cap.titulo}
          </h2>
          <p className={`font-serif italic text-neutral-600 mt-1.5 leading-snug ${continuo ? "text-[15.5px] lg:text-[14.5px]" : "text-[13.5px]"}`}>
            {cap.bajada}
          </p>

          <div className={`my-3.5 overflow-hidden bg-stone-900 aspect-[4/3] w-full shrink-0 ${continuo ? "rounded-lg lg:rounded-none" : "max-h-[250px]"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cap.img} alt={cap.imgAlt} className="w-full h-full object-cover" />
          </div>

          <DropCapParagraph continuo={continuo}>{cap.intro}</DropCapParagraph>
        </MagPage>
      }
      right={
        <MagPage pageNum={cap.paginaDer} kicker={`${cap.seccion} · Cap. ${cap.numero}`}>
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-3.5">
              <h3 className={`font-extrabold uppercase tracking-[0.16em] text-[#111] ${continuo ? "text-xs" : "text-[10.5px]"}`}>
                {cap.subtituloDerecha}
              </h3>
              {cap.parrafos.map((p, i) => (
                <p key={i} className={bodyCls}>
                  {p}
                </p>
              ))}
            </div>

            <blockquote className="py-3 border-y-2 border-[#111]">
              <p className="font-serif font-black text-lg lg:text-xl leading-[1.18] tracking-tight text-[#111] uppercase">
                {cap.cita}
              </p>
            </blockquote>

            {!cap.segundoPliego ? (
              <div className="bg-[#f6f5f1] border-l-4 p-3.5" style={{ borderColor: VERDE }}>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#111]">{cap.fichaTitulo}</p>
                <ul className="mt-1.5 space-y-1 text-xs text-neutral-700 leading-relaxed">
                  {cap.fichaDatos.map((d) => (
                    <li key={d.etiqueta}>
                      <strong className="text-[#111]">{d.etiqueta}:</strong> {d.valor}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-[10.5px] font-mono uppercase tracking-[0.18em] text-neutral-500 text-right">
                Continúa en la página siguiente →
              </p>
            )}
          </div>
        </MagPage>
      }
    />
  );
}

// ── Segundo pliego para reportajes centrales de 4 hojas (ej. La Sachamama) ──
function CapituloMitoParte2Spread({
  cap,
  fitViewport,
  onlySide,
}: {
  cap: CapituloMito;
  fitViewport: boolean;
  onlySide?: "left" | "right";
}) {
  const seg = cap.segundoPliego!;
  const continuo = !fitViewport;
  const bodyCls = continuo
    ? "font-body-md text-[16px] sm:text-[16.5px] lg:text-[15px] leading-[1.8] lg:leading-[1.74] text-[#1f1f1f]"
    : "font-body-md text-[13px] leading-[1.68] text-[#222]";

  return (
    <SpreadShell
      id={`${cap.slug}-parte-2`}
      fitViewport={fitViewport}
      onlySide={onlySide}
      left={
        <MagPage pageNum={seg.paginaIzq} kicker={`${cap.seccion} · ${cap.titulo}`}>
          <div className="space-y-3.5">
            <h3 className="font-serif font-black text-2xl sm:text-[26px] tracking-tight leading-[1.1] text-[#111]">
              {seg.subtituloIzq}
            </h3>
            {seg.parrafosIzq.map((p, i) => (
              <p key={i} className={bodyCls}>
                {p}
              </p>
            ))}
          </div>
        </MagPage>
      }
      right={
        <MagPage pageNum={seg.paginaDer} kicker={`${cap.seccion} · ${cap.titulo}`}>
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-3.5">
              <h3 className="font-serif font-black text-2xl sm:text-[26px] tracking-tight leading-[1.1] text-[#111]">
                {seg.subtituloDer}
              </h3>
              {seg.parrafosDer.map((p, i) => (
                <p key={i} className={bodyCls}>
                  {p}
                </p>
              ))}
            </div>

            <blockquote className="py-3 border-y-2 border-[#111]">
              <p className="font-serif font-black text-lg lg:text-xl leading-[1.18] tracking-tight text-[#111] uppercase">
                {seg.citaFinal}
              </p>
            </blockquote>

            <div className="bg-[#f6f5f1] border-l-4 p-3.5" style={{ borderColor: VERDE }}>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#111]">{cap.fichaTitulo}</p>
              <ul className="mt-1.5 space-y-1 text-xs text-neutral-700 leading-relaxed">
                {cap.fichaDatos.map((d) => (
                  <li key={d.etiqueta}>
                    <strong className="text-[#111]">{d.etiqueta}:</strong> {d.valor}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </MagPage>
      }
    />
  );
}

// ── Componente principal ───────────────────────────────────────────────────
export default function MitosEdicionClient({ initialSlug }: { initialSlug?: string }) {
  const initialIdx = spreadIdxPorSlug(initialSlug);
  const [spreadIdx, setSpreadIdx] = useState(initialIdx);
  const [mobilePageIdx, setMobilePageIdx] = useState(initialIdx * 2);
  const [isMobile, setIsMobile] = useState(false);
  const [turnDir, setTurnDir] = useState<"next" | "prev">("next");
  // Continuo por defecto tanto en PC como en celular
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

  useEffect(() => {
    setGuardadoBib(estaEnBiblioteca(LIBRO_MAY_YUSHIN.id));
  }, []);

  const toggleGuardarEdicion = () => {
    const { guardado } = toggleLibroBiblioteca(LIBRO_MAY_YUSHIN);
    setGuardadoBib(guardado);
    setToastBib(guardado ? "Guardado en Mi Biblioteca" : "Quitado de Mi Biblioteca");
    window.setTimeout(() => setToastBib(null), 2200);
  };

  const totalSpreads = SPREADS.length;
  const totalMobilePages = SPREADS.length * 2;
  const activeSpreadIdx = isMobile && modoLectura === "revista" ? Math.floor(mobilePageIdx / 2) : spreadIdx;
  const activeSide: "left" | "right" | undefined =
    isMobile && modoLectura === "revista" ? (mobilePageIdx % 2 === 0 ? "left" : "right") : undefined;
  const actual = SPREADS[activeSpreadIdx];
  const currentStep = isMobile && modoLectura === "revista" ? mobilePageIdx : spreadIdx;
  const totalSteps = isMobile && modoLectura === "revista" ? totalMobilePages : totalSpreads;

  // Si llegó por URL directa de un capítulo en modo Continuo, desplaza directo a ese capítulo
  useEffect(() => {
    if (initialSlug) {
      setTimeout(() => {
        const el = document.getElementById(initialSlug);
        if (el) el.scrollIntoView({ behavior: "auto", block: "start" });
      }, 80);
    }
  }, [initialSlug]);

  // Sincroniza la URL del navegador al cambiar de capítulo en modo Páginas (SEO + compartir exacto)
  useEffect(() => {
    if (typeof window === "undefined" || modoLectura !== "revista") return;
    const slugActual = "slug" in actual ? actual.slug : undefined;
    const targetPath = slugActual
      ? `/revista/mitos-y-leyendas/${slugActual}`
      : "/revista/mitos-y-leyendas";
    if (window.location.pathname !== targetPath) {
      window.history.replaceState(null, "", targetPath);
    }
  }, [actual, modoLectura]);

  // Auto-escala el lienzo maestro en modo Páginas:
  //  - En PC (>= 1024px): doble hoja (1160 x 780)
  //  - En celular (< 1024px): 1 sola hoja fija (580 x 780) que encaja completa en pantalla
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

  // Swipe táctil izquierda/derecha para pasar hoja en móvil (modo Páginas)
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

  // Activa modo lector inmersivo (mantiene sidebar izquierdo en PC; oculta dock derecho, chat y footer)
  useEffect(() => {
    document.documentElement.dataset.revistaLector = "1";
    return () => {
      delete document.documentElement.dataset.revistaLector;
    };
  }, []);

  // Navegación con flechas del teclado en modo Páginas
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

  const compartir = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "https://bogahub.app/revista/mitos-y-leyendas";
    const data = {
      title: `${actual.titulo} · De la Selva (Edición Especial)`,
      text: "Lee la edición especial de mitos y leyendas de la selva en la Revista De la Selva.",
      url,
    };
    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2200);
    } catch {
      /* usuario canceló */
    }
  };

  const fitVp = modoLectura === "revista";

  const renderSpread = (idx: number, onlySide?: "left" | "right") => {
    // 0: Portada
    if (idx === 0) {
      const portadaVisual = (
        <div
          className={`relative overflow-hidden bg-[#071f12] ${
            onlySide || fitVp ? "h-full" : "aspect-[3/4] sm:aspect-[4/5] lg:aspect-auto lg:h-full"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/edicion-mitos/portada.jpg"
            alt="Portada Edición Especial May Yushin · Mitos y Leyendas de la Selva"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#071f12] via-[#071f12]/30 to-black/30 lg:bg-gradient-to-r lg:from-black/25 lg:via-transparent lg:to-[#071f12]" />

          <div className="relative z-10 p-6 sm:p-8 flex flex-col justify-between h-full">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-headline-lg font-black text-4xl sm:text-5xl leading-[0.88] tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)]">
                  De la
                  <br />
                  Selva
                </p>
                <div className="w-20 h-[3px] bg-[#e0a72e] mt-2" />
                <p className="text-[10px] font-semibold tracking-[0.18em] text-white/90 mt-1.5 uppercase drop-shadow-xs">
                  ESPECIAL · 2026
                </p>
              </div>
              <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] bg-black/45 backdrop-blur-xs px-3 py-1.5 border border-white/20">
                Nº 02
              </span>
            </div>

            <div className="mt-16 lg:mt-auto">
              <p className="font-headline-lg font-bold text-2xl sm:text-3xl leading-[1.06] tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
                May Yushin
                <br />
                Mitos &amp; Leyendas
              </p>
              <p className="text-[11px] text-white/85 mt-1.5 tracking-wide drop-shadow-xs">
                Ucayali &amp; la Amazonía · Edición Especial
              </p>
            </div>
          </div>
        </div>
      );

      const portadaSumario = (
        <div className="p-6 sm:p-8 lg:p-8 xl:p-10 h-full flex flex-col justify-between bg-gradient-to-b from-[#082616] to-[#061b10] text-white">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.42em] text-[#f4d978]">
              BogaHub · Revista De la Selva
            </p>
            <div className="w-12 h-0.5 mt-3 mb-3.5" style={{ backgroundColor: ORO }} />
            <h1 className="font-serif font-black text-4xl xl:text-[52px] tracking-tight leading-[1.01]">
              May Yushin
            </h1>
            <p className="font-serif italic text-lg xl:text-xl text-white/85 mt-2 leading-snug">
              Mitos, Leyendas y Espíritus de la Amazonía
            </p>

            <p className="font-body-md text-[13px] xl:text-sm text-white/75 leading-relaxed mt-4 max-w-[44ch]">
              Antes de llamarse Pucallpa, los shipibo-konibo llamaban a esta tierra{" "}
              <strong className="text-white">May Yushin</strong> —“tierra de espíritus”—. En esta edición especial
              reunimos 9 leyendas completas de la selva peruana, cada una con su propio capítulo ilustrado.
            </p>

            {/* Sumario completo interactivo en portada */}
            <div className="mt-5 pt-4 border-t border-white/15 grid grid-cols-2 gap-x-4 gap-y-2">
              {[
                ...CAPITULOS_MITOS.map((c) => ({
                  key: c.slug,
                  pag: c.paginaIzq,
                  label: c.titulo.toLowerCase(),
                  idx: spreadIdxPorSlug(c.slug),
                  cap: true,
                })),
                {
                  key: "epilogo",
                  pag: "38",
                  label: "¿Por qué May Yushin?",
                  idx: SPREADS.length - 2,
                  cap: false,
                },
                {
                  key: "cierre",
                  pag: "40",
                  label: "Staff & Cierre",
                  idx: SPREADS.length - 1,
                  cap: false,
                },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => irASpread(item.idx)}
                  className="flex items-baseline gap-2 text-left hover:text-[#f4d978] transition cursor-pointer"
                >
                  <span className="font-mono text-[11px] font-bold shrink-0" style={{ color: ORO }}>
                    {item.pag}
                  </span>
                  <span className={`text-xs text-white/85 hover:text-white leading-snug ${item.cap ? "capitalize" : ""}`}>
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/15 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => irASpread(1)}
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-2.5 sm:py-3 bg-[#e0a72e] text-[#071f12] font-bold text-[11px] sm:text-xs uppercase tracking-[0.14em] sm:tracking-[0.18em] hover:brightness-105 active:scale-95 transition cursor-pointer whitespace-nowrap"
            >
              <span>Abrir revista</span>
              <span className="material-symbols-outlined text-[15px] sm:text-[16px]">arrow_forward</span>
            </button>
            <button
              type="button"
              onClick={() => setSumarioOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 sm:py-3 border border-white/25 text-white/90 text-[11px] sm:text-xs font-bold uppercase tracking-[0.12em] sm:tracking-[0.16em] hover:bg-white/10 transition cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px] sm:text-[16px]">menu_book</span>
              <span>Ver sumario</span>
            </button>
          </div>
        </div>
      );

      if (onlySide) {
        return (
          <section
            id="portada"
            className="w-full h-full bg-[#071f12] text-white shadow-[0_14px_40px_rgba(0,0,0,0.25)] overflow-hidden"
          >
            {onlySide === "left" ? portadaVisual : portadaSumario}
          </section>
        );
      }

      return (
        <section
          id="portada"
          className={`scroll-mt-14 relative bg-[#071f12] text-white shadow-[0_6px_20px_rgba(0,0,0,0.12)] lg:shadow-[0_24px_70px_rgba(0,0,0,0.25)] overflow-hidden grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] min-h-[calc(100dvh-48px)] lg:min-h-0 lg:border lg:border-black/15 ${
            fitVp ? "lg:w-full lg:h-full" : "lg:min-h-[740px]"
          }`}
        >
          {portadaVisual}
          {portadaSumario}
        </section>
      );
    }

    const entry = SPREADS[idx];
    if (entry.kind === "mito") {
      return <CapituloMitoSpread cap={entry.cap} fitViewport={fitVp} onlySide={onlySide} />;
    }
    if (entry.kind === "mito-parte2") {
      return <CapituloMitoParte2Spread cap={entry.cap} fitViewport={fitVp} onlySide={onlySide} />;
    }

    // Intermedio 1 (después de La Yacumama): Lugares con Leyenda + Espacio de Marca 01
    if (entry.kind === "marca-1") {
      return (
        <SpreadShell
          id="lugares-y-marca-1"
          fitViewport={fitVp}
          onlySide={onlySide}
          left={
            <MagPage pageNum="·" kicker="Geografía Sagrada · Ucayali">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                Donde el mito toca la tierra
              </p>
              <h2 className="font-serif font-black text-2xl sm:text-3xl tracking-tight leading-[1.06] mt-1">
                LUGARES REALES CON LEYENDA
              </h2>
              <p className="font-serif italic text-[13.5px] text-neutral-600 mt-1.5 leading-snug">
                Tres destinos a un viaje de Pucallpa donde el paisaje parece escrito por una historia antigua.
              </p>

              <div className="mt-5 space-y-4">
                {[
                  {
                    lugar: "Honoria · Ruta desde Pucallpa",
                    titulo: "Shanay-timpishka: el río que hierve",
                    texto:
                      "Hasta 90 °C de agua en plena selva sin un volcán a menos de 700 km. Para las comunidades asháninka de Mayantuyacu es un santuario medicinal y sagrado.",
                  },
                  {
                    lugar: "Aguaytía · Padre Abad",
                    titulo: "Boquerón y la Ducha del Diablo",
                    texto:
                      "Cañón de casi 70 cascadas en la Cordillera Azul donde el padre Abad bautizó en 1757 una caída de agua junto a una roca con rostro enigmático.",
                  },
                  {
                    lugar: "Pucallpa · Ucayali",
                    titulo: "Yarinacocha & Cashibococha",
                    texto:
                      "Antiguos meandros del Ucayali de aguas quietas donde siguen vivas las leyendas de la Yacumama, el bufeo colorado y el arte shipibo-konibo.",
                  },
                ].map((item) => (
                  <div key={item.titulo} className="pb-3.5 border-b border-black/12 last:border-b-0 last:pb-0">
                    <span className="text-[9.5px] font-extrabold uppercase tracking-[0.2em]" style={{ color: VERDE }}>
                      {item.lugar}
                    </span>
                    <h3 className="font-serif font-bold text-lg leading-snug mt-0.5">{item.titulo}</h3>
                    <p className="text-xs text-neutral-700 leading-relaxed mt-1">{item.texto}</p>
                  </div>
                ))}
              </div>
            </MagPage>
          }
          right={
            <MagPage dark noPadding>
              <div className="relative flex-1 flex flex-col justify-between p-6 sm:p-8 min-h-[480px] h-full bg-gradient-to-br from-[#082d1a] via-[#0d4427] to-[#061f12]">
                <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />

                <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-2.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.26em] text-[#f4d978]">
                    Espacio de Marca · 01
                  </span>
                  <span className="text-[10px] font-mono text-white/60">DE LA SELVA</span>
                </div>

                <div className="relative z-10 my-auto py-4 text-center flex flex-col items-center">
                  <span className="w-10 h-10 rounded-full border border-[#e0a72e]/50 flex items-center justify-center text-[#f4d978] mb-3.5">
                    <span className="material-symbols-outlined text-[20px]">storefront</span>
                  </span>
                  <p className="font-serif italic text-white/75 text-xs sm:text-sm">
                    Turismo, Hoteles &amp; Gastronomía en Ucayali
                  </p>
                  <h2 className="font-serif font-black text-2xl sm:text-3xl xl:text-4xl leading-[1.08] mt-1.5 max-w-[14ch]">
                    Tu marca puede estar en esta página
                  </h2>
                  <p className="font-body-md text-xs sm:text-[13px] text-white/80 mt-3 max-w-[34ch] leading-relaxed">
                    En el corazón de la lectura: presencia a página completa para lodges en Yarinacocha, restaurantes
                    amazónicos y experiencias locales.
                  </p>

                  <a
                    href={waUrl(
                      "Hola De la Selva, quiero reservar el Espacio de Marca 01 dentro de la Edición Especial May Yushin.",
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-[#e0a72e] text-[#071f12] font-bold text-xs uppercase tracking-[0.16em] hover:brightness-105 transition"
                  >
                    <span>Reservar por WhatsApp</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </a>
                </div>

                <div className="relative z-10 text-center text-[10px] font-mono uppercase tracking-[0.22em] text-white/50">
                  De la Selva · Edición Especial Nº 02
                </div>
              </div>
            </MagPage>
          }
        />
      );
    }

    // Intermedio 2 (después de El Mapinguari): Las 5 Reglas del Monte + Espacio de Marca 02
    if (entry.kind === "marca-2") {
      return (
        <SpreadShell
          id="reglas-y-marca-2"
          fitViewport={fitVp}
          onlySide={onlySide}
          left={
            <MagPage pageNum="·" kicker="Sabiduría Amazónica">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                Código de los Mayores
              </p>
              <h2 className="font-serif font-black text-2xl sm:text-3xl tracking-tight leading-[1.06] mt-1">
                5 REGLAS PARA CAMINAR EN LA SELVA
              </h2>
              <p className="font-serif italic text-[13.5px] text-neutral-600 mt-1.5 leading-snug">
                Lo que enseñan los abuelos de Ucayali detrás de cada leyenda del monte y del río.
              </p>

              <ol className="mt-5 space-y-3.5">
                {[
                  ["01", "Pide permiso al entrar", "Al cruzar una trocha nueva o remar en una cocha virgen, entra en silencio y con respeto."],
                  ["02", "Mira siempre las huellas", "Si alguien te llama desde la espesura, observa sus pisadas antes de apartarte del camino."],
                  ["03", "Nunca respondas al silbido", "Si escuchas al Tunche de noche, no imites su sonido ni te burles: sigue en calma."],
                  ["04", "Toma solo lo necesario", "Cazar o pescar por codicia despierta el enojo de las madres del monte y del agua."],
                  ["05", "Si el bosque calla, retírate", "Cuando el silencio pesa distinto y el suelo parece tibio, sal despacio y sin bulla."],
                ].map(([num, titulo, desc]) => (
                  <li key={num} className="flex items-start gap-3">
                    <span className="font-mono text-xs font-extrabold px-2 py-0.5 bg-[#111] text-white shrink-0 mt-0.5">
                      {num}
                    </span>
                    <div>
                      <p className="font-serif font-bold text-sm text-[#111] leading-snug">{titulo}</p>
                      <p className="text-xs text-neutral-700 leading-relaxed mt-0.5">{desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </MagPage>
          }
          right={
            <MagPage dark noPadding>
              <div className="relative flex-1 flex flex-col justify-between p-6 sm:p-8 min-h-[480px] h-full bg-gradient-to-br from-[#191612] via-[#262018] to-[#12100d]">
                <div className="absolute -left-16 -bottom-16 w-72 h-72 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />

                <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-2.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.26em] text-[#f4d978]">
                    Espacio de Marca · 02
                  </span>
                  <span className="text-[10px] font-mono text-white/60">PUCALLPA</span>
                </div>

                <div className="relative z-10 my-auto py-4 text-center flex flex-col items-center">
                  <span className="w-10 h-10 rounded-full border border-[#e0a72e]/50 flex items-center justify-center text-[#f4d978] mb-3.5">
                    <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
                  </span>
                  <p className="font-serif italic text-white/75 text-xs sm:text-sm">
                    Inmobiliarias, Comercios &amp; Emprendimientos
                  </p>
                  <h2 className="font-serif font-black text-2xl sm:text-3xl xl:text-4xl leading-[1.08] mt-1.5 max-w-[14ch]">
                    Anuncia junto a las historias de la selva
                  </h2>
                  <p className="font-body-md text-xs sm:text-[13px] text-white/80 mt-3 max-w-[34ch] leading-relaxed">
                    Diseño editorial a medida a página completa, con botón directo a tu WhatsApp o catálogo en BogaHub.
                  </p>

                  <div className="mt-5 grid grid-cols-3 gap-2 w-full max-w-sm text-left">
                    {[
                      ["Página completa", "Arte a medida"],
                      ["Interactivo", "Directo a WhatsApp"],
                      ["Permanente", "Indexado en Google"],
                    ].map(([t, s]) => (
                      <div key={t} className="bg-white/8 border border-white/15 p-2.5">
                        <p className="text-[10px] font-bold text-[#f4d978]">{t}</p>
                        <p className="text-[9.5px] text-white/70 mt-0.5 leading-snug">{s}</p>
                      </div>
                    ))}
                  </div>

                  <a
                    href={waUrl(
                      "Hola De la Selva, quiero reservar el Espacio de Marca 02 dentro de la Edición Especial May Yushin.",
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 bg-white text-[#141414] font-bold text-xs uppercase tracking-[0.16em] hover:bg-neutral-100 transition"
                  >
                    <span>Cotizar espacio</span>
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
    }

    // Penúltimo pliego (págs. 38-39): Epílogo completo (¿Por qué May Yushin?) + Glosario Amazónico
    if (entry.kind === "epilogo") {
      return (
        <SpreadShell
          id="epilogo"
          fitViewport={fitVp}
          onlySide={onlySide}
          left={
            <MagPage pageNum="38" kicker="Epílogo · El Nombre de la Edición">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                El porqué de nuestra portada
              </p>
              <h2 className="font-serif font-black text-2xl sm:text-3xl tracking-tight leading-[1.08] mt-1">
                ¿POR QUÉ ESTA EDICIÓN SE LLAMA MAY YUSHIN?
              </h2>
              <p className="font-serif italic text-[13.5px] text-neutral-600 mt-1.5 leading-snug">
                El título de esta revista no es inventado: es el nombre antiguo que los shipibo-konibo le daban a Pucallpa.
              </p>

              <div className="mt-4 space-y-3.5">
                <DropCapParagraph continuo={!fitVp}>
                  Elegimos titular esta edición especial May Yushin porque, mucho antes de que la arcilla rojiza le
                  diera a nuestra ciudad el nombre quechua de Puka Allpa (“tierra roja”), los pueblos shipibo-konibo
                  llamaban a esta orilla del río Ucayali May Yushin: “tierra de espíritus”. Ningún otro nombre resumía
                  mejor las nueve leyendas que acabas de leer.
                </DropCapParagraph>

                <p className={`font-body-md text-[#1f1f1f] ${!fitVp ? "text-[16px] lg:text-[15px] leading-[1.8]" : "text-[13px] leading-[1.68]"}`}>
                  En Ucayali, ese mundo de espíritus no vivió solo en los cuentos de fogata: se convirtió en arte y
                  geografía. Vive en los trazos geométricos del <strong>Kené shipibo</strong> (Patrimonio Cultural de la
                  Nación), que dibujan los caminos entre lo visible y lo invisible, y en las pinturas visionarias de{" "}
                  <strong>Pablo Amaringo</strong> y su escuela <strong>Usko Ayar</strong> en Pucallpa.
                </p>

                <p className={`font-body-md text-[#1f1f1f] ${!fitVp ? "text-[16px] lg:text-[15px] leading-[1.8]" : "text-[13px] leading-[1.68]"}`}>
                  Y sigue latiendo en lugares reales a pocas horas de la ciudad —el río hirviente{" "}
                  <strong>Shanay-timpishka</strong>, el <strong>Boquerón del Padre Abad</strong>,{" "}
                  <strong>Yarinacocha</strong> y <strong>Cashibococha</strong>— donde la frontera entre la historia y la
                  leyenda todavía se siente al caminar.
                </p>
              </div>
            </MagPage>
          }
          right={
            <MagPage pageNum="39" kicker="Glosario Amazónico">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                Diccionario de la Edición
              </p>
              <h2 className="font-serif font-black text-2xl sm:text-3xl tracking-tight leading-[1.06] mt-1">
                GLOSARIO AMAZÓNICO
              </h2>
              <p className="font-serif italic text-[13px] text-neutral-600 mt-1">
                Palabras esenciales que aparecen a lo largo de nuestras leyendas de Ucayali.
              </p>

              <dl className="mt-4 divide-y divide-black/10">
                {[
                  ["May Yushin", "Nombre antiguo en shipibo-konibo para la zona de Pucallpa: “tierra de espíritus”."],
                  ["Cocha", "Laguna amazónica formada por un antiguo meandro del río, de aguas quietas y profundas."],
                  ["Purma", "Bosque secundario que vuelve a crecer sobre una chacra abandonada."],
                  ["Mitayero", "Cazador tradicional del monte amazónico que busca sustento para su familia."],
                  ["Kené / Icaro", "Diseños geométricos shipibo-konibo y cantos sagrados de la tradición amazónica."],
                  ["Sacha / Yaku", "Raíces quechuas presentes en los mitos: sacha (selva/monte) y yaku (agua/río)."],
                  ["Chulla", "Palabra quechua que significa desigual o impar (origen de Chullachaqui)."],
                ].map(([term, def]) => (
                  <div key={term} className="py-2">
                    <dt className="font-serif font-bold text-sm text-[#111]">{term}</dt>
                    <dd className="text-[11.5px] text-neutral-700 leading-snug mt-0.5">{def}</dd>
                  </div>
                ))}
              </dl>
            </MagPage>
          }
        />
      );
    }

    // Último pliego (págs. 40-41): Staff De la Selva + Contraportada
    return (
      <SpreadShell
        id="cierre"
        fitViewport={fitVp}
        onlySide={onlySide}
        left={
          <MagPage pageNum="40" kicker="Créditos · De la Selva">
            <div className="border-[5px] border-[#111] p-6 sm:p-7 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-baseline justify-between border-b-2 border-[#111] pb-2.5">
                  <h2 className="font-serif font-black text-3xl sm:text-4xl tracking-tight leading-none">STAFF</h2>
                  <span className="font-mono text-[10.5px] font-bold tracking-widest">DE LA SELVA · Nº 02</span>
                </div>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-[11.5px] leading-relaxed">
                  <div>
                    <p className="font-extrabold uppercase tracking-[0.16em] text-[#111]">Dirección Editorial</p>
                    <p className="text-neutral-600 mt-0.5">Redacción De la Selva</p>
                  </div>
                  <div>
                    <p className="font-extrabold uppercase tracking-[0.16em] text-[#111]">Arte &amp; Ilustración</p>
                    <p className="text-neutral-600 mt-0.5">Estudio De la Selva · Ucayali</p>
                  </div>
                  <div>
                    <p className="font-extrabold uppercase tracking-[0.16em] text-[#111]">Investigación &amp; Folclore</p>
                    <p className="text-neutral-600 mt-0.5">Tradición Oral de Pucallpa y Ucayali</p>
                  </div>
                  <div>
                    <p className="font-extrabold uppercase tracking-[0.16em] text-[#111]">Edición &amp; Publicación</p>
                    <p className="text-neutral-600 mt-0.5">Revista De la Selva · BogaHub</p>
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
                  Pucallpa · Ucayali · 2026
                </span>
              </div>
            </div>
          </MagPage>
        }
        right={
          <MagPage dark noPadding>
            <div className="relative flex-1 flex flex-col justify-between p-7 sm:p-9 min-h-[480px] h-full bg-gradient-to-b from-[#082d1a] to-[#051a0f] text-center items-center">
              <span className="text-[10px] font-mono uppercase tracking-[0.28em] text-[#f4d978]">
                Fin de la Edición Especial · Nº 02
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
                  Gracias por hojear nuestra edición de mitos, leyendas y memoria de Ucayali.
                </p>

                <div className="mt-6 flex flex-col sm:flex-row items-center gap-3">
                  <button
                    type="button"
                    onClick={compartir}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#e0a72e] text-[#071f12] font-bold text-xs uppercase tracking-[0.16em] hover:brightness-105 transition cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">share</span>
                    <span>{copiado ? "¡Enlace copiado!" : "Compartir edición"}</span>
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
                <span>41</span>
              </div>
            </div>
          </MagPage>
        }
      />
    );
  };

  const canvasW = isMobile ? PAGE_W : MASTER_W;

  return (
    <div
      className={`min-h-dvh flex flex-col bg-[#e9e6df] ${
        fitVp ? "h-dvh overflow-hidden" : ""
      }`}
    >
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

      {/* Barra superior limpia estilo Revista De la Selva */}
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
              <img
                src={logoRevista}
                alt="De la Selva"
                className="w-8 h-8 rounded-lg object-contain shrink-0"
              />
              <span className="hidden sm:inline font-headline-sm font-black tracking-tight text-[15px] text-on-surface leading-none whitespace-nowrap">
                De la <span style={{ color: VERDE }}>Selva</span>
              </span>
            </Link>
            <span className="hidden md:block w-px h-4 bg-black/15 mx-1 shrink-0" />
            <span className="hidden md:block text-xs font-medium text-secondary truncate">
              Edición Especial Nº 02 · {actual.titulo}
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Switch Continuo (izquierda, por defecto) vs Páginas (derecha) */}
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
              aria-label="Compartir edición"
              title={copiado ? "Enlace copiado" : "Compartir"}
              className="w-9 h-9 inline-flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container-high active:scale-90 transition cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">
                {copiado ? "check" : "ios_share"}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleGuardarEdicion}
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

      {/* Mesa de lectura:
          - Continuo (por defecto): lectura vertical limpia en móvil y PC
          - Páginas: hoja individual auto-escalada en móvil (580x780) y doble hoja en PC (1160x780) */}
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

      {/* Barra inferior de paginación (pegada abajo en móvil y PC en modo Páginas) */}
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
                    De la Selva · Nº 02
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
              Cada capítulo tiene su propia URL para compartir o leer directo desde Google.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
