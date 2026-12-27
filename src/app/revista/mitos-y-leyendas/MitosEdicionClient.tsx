"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useOcultarAlScroll } from "@/lib/useOcultarAlScroll";

const VERDE = "#0b4d2c";
const ORO = "#e0a72e";
const WSP_BOGA = "51987911213";
const MASTER_W = 1160;
const MASTER_H = 780;

function waUrl(msg: string) {
  return `https://wa.me/${WSP_BOGA}?text=${encodeURIComponent(msg)}`;
}

type SpreadMeta = {
  id: string;
  paginas: string;
  seccion: string;
  titulo: string;
};

const SPREADS: SpreadMeta[] = [
  { id: "portada", paginas: "Portada", seccion: "Edición Especial Nº 02", titulo: "May Yushin · Mitos y Leyendas de la Selva" },
  { id: "monte", paginas: "02 — 03", seccion: "Bestiario · El Monte", titulo: "El Chullachaqui & El Tunche" },
  { id: "agua", paginas: "04 — 05", seccion: "Aguas Encantadas", titulo: "La Yacumama, El Yacuruna & La Yara" },
  { id: "bufeo", paginas: "06 — 07", seccion: "Leyenda del Río", titulo: "El Bufeo Colorado" },
  { id: "colosos", paginas: "08 — 09", seccion: "Colosos del Bosque", titulo: "La Sachamama, El Mapinguari & El Motelo Mama" },
  { id: "noche", paginas: "10 — 11", seccion: "Folclore Nocturno", titulo: "La Ayaymama & La Runamula" },
  { id: "lugares", paginas: "12 — 13", seccion: "Geografía Sagrada", titulo: "Lugares con leyenda & De May Yushin a Pucallpa" },
  { id: "cierre", paginas: "14 — 15", seccion: "Staff & Cierre", titulo: "Staff, Glosario Amazónico y contraportada" },
];

// ── Capitular estilo revista impresa (Asia Sur) ────────────────────────────
function DropCapParagraph({ children }: { children: string }) {
  const first = children.charAt(0);
  const rest = children.slice(1);
  return (
    <p className="font-body-md text-[13px] xl:text-[13.5px] leading-[1.65] text-[#222] text-pretty">
      <span className="float-left mr-2.5 mt-0.5 w-9 h-9 bg-[#111] text-white font-serif font-black text-xl flex items-center justify-center leading-none select-none">
        {first}
      </span>
      {rest}
    </p>
  );
}

// ── Contenedor de página editorial ─────────────────────────────────────────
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
      className={`relative flex flex-col min-h-[480px] lg:min-h-0 lg:h-full overflow-hidden ${
        dark ? "bg-[#082d1a] text-white" : "bg-white text-[#141414]"
      } ${noPadding ? "" : "px-5 py-5 sm:px-7 sm:py-6 lg:px-7 lg:py-5 xl:px-9 xl:py-6"}`}
    >
      {!noPadding && kicker && (
        <div className="flex items-center justify-between border-b border-current/12 pb-1.5 mb-3 shrink-0">
          <span className="text-[9.5px] font-extrabold uppercase tracking-[0.24em] opacity-70">
            {kicker}
          </span>
          <span className="text-[9px] font-mono uppercase tracking-[0.2em] opacity-45">
            De la Selva · Especial
          </span>
        </div>
      )}

      <div className="flex-1 flex flex-col min-h-0">
        {children}
      </div>

      {!noPadding && pageNum && (
        <div className="pt-2.5 mt-3 border-t border-current/10 flex items-center justify-between text-[10px] font-mono tracking-widest opacity-55 shrink-0">
          <span>DE LA SELVA · PUCALLPA</span>
          <span className="font-bold opacity-90">{pageNum}</span>
        </div>
      )}
    </article>
  );
}

// ── Doble página (spread) ──────────────────────────────────────────────────
function SpreadShell({
  left,
  right,
  id,
  fitViewport = false,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
  id: string;
  fitViewport?: boolean;
}) {
  return (
    <section
      id={id}
      className={`scroll-mt-14 grid grid-cols-1 lg:grid-cols-2 bg-white shadow-[0_6px_20px_rgba(0,0,0,0.08)] lg:shadow-[0_20px_60px_rgba(0,0,0,0.14)] border-y lg:border border-black/10 overflow-hidden ${
        fitViewport ? "lg:w-full lg:h-full" : "lg:min-h-[700px]"
      }`}
    >
      <div className="lg:border-r lg:border-black/10 relative lg:h-full lg:min-h-0">
        {left}
        {/* Sombra sutil de lomo central en escritorio */}
        <div className="hidden lg:block pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-black/[0.06] to-transparent" />
      </div>
      <div className="relative border-t border-black/10 lg:border-t-0 lg:h-full lg:min-h-0">
        {right}
        <div className="hidden lg:block pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-black/[0.04] to-transparent" />
      </div>
    </section>
  );
}

// ── Componente principal ───────────────────────────────────────────────────
export default function MitosEdicionClient() {
  const [spreadIdx, setSpreadIdx] = useState(0);
  const [turnDir, setTurnDir] = useState<"next" | "prev">("next");
  const [modoLectura, setModoLectura] = useState<"revista" | "continuo">("revista");
  const [sumarioOpen, setSumarioOpen] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [scale, setScale] = useState<number | null>(null);
  const ocultoScroll = useOcultarAlScroll();

  const total = SPREADS.length;
  const actual = SPREADS[spreadIdx];

  // En celular arranca por defecto en Continuo (lectura vertical natural); en PC en Páginas.
  useEffect(() => {
    if (window.innerWidth < 1024) {
      setModoLectura("continuo");
    }
  }, []);

  // Auto-escala el pliego maestro (1160x740) en PC para que el 100% del contenido
  // siempre entre a simple vista sin cortar líneas ni pedir scroll interno.
  useEffect(() => {
    if (modoLectura !== "revista") {
      setScale(null);
      return;
    }
    const updateScale = () => {
      if (window.innerWidth < 1024 || !stageRef.current) {
        setScale(null);
        return;
      }
      const rect = stageRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const next = Math.min(rect.width / MASTER_W, rect.height / MASTER_H, 1.15);
      setScale(Math.max(0.45, next));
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

  const irA = (idx: number) => {
    const clamped = Math.max(0, Math.min(total - 1, idx));
    setTurnDir(clamped >= spreadIdx ? "next" : "prev");
    setSpreadIdx(clamped);
    setSumarioOpen(false);
    if (modoLectura === "continuo") {
      const el = document.getElementById(SPREADS[clamped].id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Swipe táctil izquierda/derecha para pasar página en móvil (modo Páginas)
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
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0 && spreadIdx < total - 1) irA(spreadIdx + 1);
      if (dx > 0 && spreadIdx > 0) irA(spreadIdx - 1);
    }
  };

  // Activa modo lector inmersivo sin barras, sidebar, dock flotante ni footer de BogaHub
  useEffect(() => {
    document.documentElement.dataset.revistaLector = "1";
    return () => {
      delete document.documentElement.dataset.revistaLector;
    };
  }, []);

  // Navegación con flechas del teclado en modo revista
  useEffect(() => {
    if (modoLectura !== "revista") return;
    const onKey = (e: KeyboardEvent) => {
      if (sumarioOpen) {
        if (e.key === "Escape") setSumarioOpen(false);
        return;
      }
      if (e.key === "ArrowRight") {
        setTurnDir("next");
        setSpreadIdx((i) => Math.min(total - 1, i + 1));
      }
      if (e.key === "ArrowLeft") {
        setTurnDir("prev");
        setSpreadIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modoLectura, sumarioOpen, total]);

  const compartir = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "https://bogahub.app/revista/mitos-y-leyendas";
    const data = {
      title: "De la Selva · Edición Especial: Mitos y Leyendas de la Amazonía",
      text: "Descubre la edición especial digital tipo revista de BogaHub: Chullachaqui, Tunche, Yacumama, Sachamama, Bufeo Colorado y más.",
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

  // Renderizado de cada doble página
  const renderSpread = (idx: number) => {
    switch (idx) {
      // ── 0. PORTADA DE COLECCIÓN ─────────────────────────────────────────
      case 0:
        return (
          <section
            id="portada"
            className={`scroll-mt-14 relative bg-[#071f12] text-white lg:shadow-[0_24px_70px_rgba(0,0,0,0.25)] overflow-hidden grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] min-h-[calc(100dvh-48px)] lg:min-h-0 lg:border lg:border-black/15 ${
              fitVp ? "lg:w-full lg:h-full" : "lg:min-h-[700px]"
            }`}
          >
            {/* Imagen de portada a sangre */}
            <div className="relative min-h-[380px] lg:min-h-0 lg:h-full overflow-hidden">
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

            {/* Columna editorial de portada */}
            <div className="p-6 sm:p-8 lg:p-7 xl:p-10 flex flex-col justify-between bg-gradient-to-b from-[#082616] to-[#061b10] lg:overflow-y-auto hide-scrollbar">
              <div>
                <p className="hidden lg:block text-[10px] font-extrabold uppercase tracking-[0.42em] text-[#f4d978]">
                  BogaHub · Revista De la Selva
                </p>
                <div className="hidden lg:block w-12 h-0.5 mt-3 mb-3.5" style={{ backgroundColor: ORO }} />
                <h1 className="hidden lg:block font-serif font-black text-4xl xl:text-[52px] tracking-tight leading-[1.01]">
                  May Yushin
                </h1>
                <p className="hidden lg:block font-serif italic text-lg xl:text-xl text-white/85 mt-2 leading-snug">
                  Mitos, Leyendas y Espíritus de la Amazonía
                </p>

                <p className="font-body-md text-[13px] xl:text-sm text-white/75 leading-relaxed lg:mt-4 max-w-[44ch]">
                  Antes de llamarse Pucallpa, los shipibo-konibo llamaban a esta tierra{" "}
                  <strong className="text-white">May Yushin</strong> —“tierra de espíritus”—. En esta edición
                  especial reunimos el bestiario completo del monte, el río y la noche amazónica en formato revista
                  digital de colección.
                </p>

                {/* Sumario rápido interactivo en portada */}
                <div className="mt-5 pt-4 border-t border-white/15 grid grid-cols-2 gap-x-4 gap-y-2">
                  {[
                    [1, "02", "Chullachaqui & El Tunche"],
                    [2, "04", "La Yacumama & La Yara"],
                    [3, "06", "El Bufeo Colorado"],
                    [4, "08", "Sachamama, Mapinguari & Motelo Mama"],
                    [5, "10", "Ayaymama & La Runamula"],
                    [6, "12", "Shanay-timpishka & Kené"],
                  ].map(([target, num, label]) => (
                    <button
                      key={String(num)}
                      type="button"
                      onClick={() => irA(Number(target))}
                      className="flex items-baseline gap-2 text-left hover:text-[#f4d978] transition cursor-pointer"
                    >
                      <span className="font-mono text-[11px] font-bold shrink-0" style={{ color: ORO }}>
                        {num}
                      </span>
                      <span className="text-xs text-white/85 hover:text-white leading-snug">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => irA(1)}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#e0a72e] text-[#071f12] font-bold text-xs uppercase tracking-[0.18em] hover:brightness-105 active:scale-95 transition cursor-pointer"
                >
                  <span>Abrir revista</span>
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
          </section>
        );

      // ── 1. EL CHULLACHAQUI & EL TUNCHE ──────────────────────────────────
      case 1:
        return (
          <SpreadShell
            id="monte"
            fitViewport={fitVp}
            left={
              <MagPage pageNum="02" kicker="Bestiario · El Monte">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                  Guardianes de la Espesura
                </p>
                <h2 className="font-serif font-black text-2xl sm:text-3xl xl:text-4xl tracking-tight leading-[1.05] mt-1">
                  EL CHULLACHAQUI &amp; EL TUNCHE
                </h2>
                <p className="font-serif italic text-[13.5px] text-neutral-600 mt-1.5 leading-snug">
                  Uno engaña la vista en las trochas de día; el otro hiela el oído al caer la noche.
                </p>

                <div className="my-3.5 overflow-hidden bg-stone-900 aspect-[4/3] lg:max-h-[210px] xl:max-h-[255px] w-full shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/edicion-mitos/chullachaqui-tunche.jpg"
                    alt="Ilustración editorial de El Chullachaqui y El Tunche"
                    className="w-full h-full object-cover"
                  />
                </div>

                <DropCapParagraph>
                  El Chullachaqui (“pies desiguales”) adopta el rostro de un familiar o un animal de caza para internar
                  al caminante en el monte hasta borrar el camino de vuelta. Por eso los mayores enseñan una sola regla
                  en la trocha: mirar siempre las huellas del que camina adelante.
                </DropCapParagraph>
              </MagPage>
            }
            right={
              <MagPage pageNum="03" kicker="Bestiario · El Monte">
                <div className="space-y-3.5">
                  <div>
                    <h3 className="text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-[#111]">
                      El silbido que no se responde
                    </h3>
                    <p className="font-body-md text-[13px] xl:text-[13.5px] leading-[1.66] text-[#222] mt-1">
                      <strong>El Tunche</strong> reclama la noche. Este espíritu errante recorre los senderos oscuros
                      con un silbido agudo —<em>“fin… fin… fin…”</em>— que suena lejano justo cuando está más cerca.
                      Jamás se le debe imitar ni insultar: recuerda que la noche en la selva pertenece a sus espíritus.
                    </p>
                  </div>

                  {/* Pull quote gigante estilo Asia Sur */}
                  <blockquote className="my-3 py-3 border-y-2 border-[#111]">
                    <p className="font-serif font-black text-lg xl:text-2xl leading-[1.15] tracking-tight text-[#111] uppercase">
                      “Nunca respondas al silbido en el monte ni sigas a un conocido sin mirar sus huellas.”
                    </p>
                  </blockquote>

                  {/* Ficha editorial */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="bg-[#f6f5f1] border border-black/10 p-3">
                      <span className="text-[9.5px] font-extrabold uppercase tracking-[0.2em]" style={{ color: VERDE }}>
                        Ficha · Chullachaqui
                      </span>
                      <p className="text-xs text-neutral-700 mt-1 leading-relaxed">
                        <strong>Hábitat:</strong> Trochas y purmas.
                        <br />
                        <strong>Señal:</strong> Un pie humano y otro de venado.
                      </p>
                    </div>
                    <div className="bg-[#f6f5f1] border border-black/10 p-3">
                      <span className="text-[9.5px] font-extrabold uppercase tracking-[0.2em]" style={{ color: VERDE }}>
                        Ficha · El Tunche
                      </span>
                      <p className="text-xs text-neutral-700 mt-1 leading-relaxed">
                        <strong>Hábitat:</strong> Caminos nocturnos.
                        <br />
                        <strong>Señal:</strong> Silbido que cambia de distancia.
                      </p>
                    </div>
                  </div>
                </div>
              </MagPage>
            }
          />
        );

      // ── 2. LA YACUMAMA, YACURUNA & LA YARA + PÁGINA MARCA LOCAL ─────────
      case 2:
        return (
          <SpreadShell
            id="agua"
            fitViewport={fitVp}
            left={
              <MagPage pageNum="04" kicker="Aguas Encantadas">
                <h2 className="font-serif font-black text-2xl sm:text-3xl tracking-tight leading-[1.06]">
                  LA YACUMAMA, EL YACURUNA &amp; LA YARA
                </h2>
                <p className="font-serif italic text-[13.5px] text-neutral-600 mt-1">
                  En las cochas quietas y los remolinos del Ucayali habitan los protectores del agua.
                </p>

                <div className="my-3.5 overflow-hidden bg-stone-900 aspect-[4/3] lg:max-h-[205px] xl:max-h-[245px] w-full shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/edicion-mitos/yacumama-agua.jpg"
                    alt="Ilustración editorial de La Yacumama"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="space-y-2">
                  <DropCapParagraph>
                    Yaku significa agua; mama, madre. La Yacumama es una boa colosal cuyo paso abre quebradas y levanta
                    remolinos cuando alguien pesca con codicia o irrumpe sin respeto en una cocha encantada.
                  </DropCapParagraph>
                  <p className="font-body-md text-[12.5px] xl:text-[13px] leading-[1.64] text-[#222]">
                    Con ella reinan <strong>El Yacuruna</strong> —señor de las ciudades sumergidas que navega sobre
                    caimanes negros— y <strong>La Yara</strong>, la sirena de voz hipnótica al caer la tarde.
                  </p>
                </div>
              </MagPage>
            }
            right={
              <MagPage dark noPadding>
                <div className="relative flex-1 flex flex-col justify-between p-6 sm:p-8 min-h-[480px] lg:min-h-0 lg:h-full bg-gradient-to-br from-[#082d1a] via-[#0d4427] to-[#061f12]">
                  <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />
                  <div className="absolute -left-16 -bottom-16 w-72 h-72 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />

                  <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-2.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.26em] text-[#f4d978]">
                      Espacio Editorial · Marcas de Pucallpa
                    </span>
                    <span className="text-[10px] font-mono text-white/60">05</span>
                  </div>

                  <div className="relative z-10 my-auto py-4 text-center flex flex-col items-center">
                    <span className="w-10 h-10 rounded-full border border-[#e0a72e]/50 flex items-center justify-center text-[#f4d978] mb-3.5">
                      <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
                    </span>
                    <p className="font-serif italic text-white/75 text-xs sm:text-sm">
                      Presencia a página completa en De la Selva
                    </p>
                    <h2 className="font-serif font-black text-2xl sm:text-3xl xl:text-4xl leading-[1.08] mt-1.5 max-w-[14ch]">
                      Tu marca puede estar en esta página
                    </h2>
                    <p className="font-body-md text-xs sm:text-[13px] text-white/80 mt-3 max-w-[36ch] leading-relaxed">
                      Hoteles, lodges en Yarinacocha, restaurantes amazónicos e inmobiliarias de Ucayali: presencia de
                      revista con enlace directo a tu WhatsApp o tienda en BogaHub.
                    </p>

                    <div className="mt-5 grid grid-cols-3 gap-2 w-full max-w-sm text-left">
                      {[
                        ["Página completa", "Diseño editorial a medida"],
                        ["100% interactivo", "Botón a WhatsApp o tienda"],
                        ["Permanente", "Indexado en BogaHub"],
                      ].map(([t, s]) => (
                        <div key={t} className="bg-white/8 border border-white/15 p-2.5">
                          <p className="text-[10px] font-bold text-[#f4d978]">{t}</p>
                          <p className="text-[9.5px] text-white/70 mt-0.5 leading-snug">{s}</p>
                        </div>
                      ))}
                    </div>

                    <a
                      href={waUrl(
                        "Hola BogaHub, vi la Edición Especial de Mitos y Leyendas en la Revista De la Selva y quiero reservar una página de marca para mi negocio.",
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 bg-[#e0a72e] text-[#071f12] font-bold text-xs uppercase tracking-[0.16em] hover:brightness-105 transition"
                    >
                      <span>Reservar espacio por WhatsApp</span>
                      <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                    </a>
                  </div>

                  <div className="relative z-10 text-center text-[10px] font-mono uppercase tracking-[0.22em] text-white/50">
                    De la Selva · Edición Especial Nº 02 · BogaHub
                  </div>
                </div>
              </MagPage>
            }
          />
        );

      // ── 3. EL BUFEO COLORADO ────────────────────────────────────────────
      case 3:
        return (
          <SpreadShell
            id="bufeo"
            fitViewport={fitVp}
            left={
              <MagPage pageNum="06" kicker="Leyenda del Río">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                  Magia en el Ucayali
                </p>
                <h2 className="font-serif font-black text-2xl sm:text-3xl xl:text-4xl tracking-tight leading-[1.05] mt-1">
                  EL BUFEO COLORADO
                </h2>
                <p className="font-serif italic text-[13.5px] text-neutral-600 mt-1 leading-snug">
                  El delfín rosado que, según los puertos, se viste de blanco para bailar en las fiestas patronales.
                </p>

                <div className="my-3.5 overflow-hidden bg-stone-900 aspect-[4/3] lg:max-h-[240px] w-full shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/edicion-mitos/bufeo-fiesta.jpg"
                    alt="Ilustración editorial de El Bufeo Colorado"
                    className="w-full h-full object-cover"
                  />
                </div>

                <DropCapParagraph>
                  En las tardes calmas del río Ucayali y en los canales que conectan con Yarinacocha, ver emerger el
                  lomo rosado del bufeo colorado (Inia geoffrensis) es un espectáculo tan real como magnético. De esa
                  fascinación nació una de las leyendas más románticas y traviesas de toda la selva peruana.
                </DropCapParagraph>
              </MagPage>
            }
            right={
              <MagPage pageNum="07" kicker="Leyenda del Río">
                <div className="flex-1 flex flex-col justify-between gap-3.5">
                  <div className="space-y-2.5">
                    <h3 className="text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-[#111]">
                      El forastero que nunca se quita el sombrero
                    </h3>
                    <p className="font-body-md text-[13px] leading-[1.66] text-[#222]">
                      Cuentan en las comunidades ribereñas que durante las noches de fiesta patronal el bufeo se
                      transforma en un forastero apuesto, elegante y gran bailarín, vestido siempre de blanco impecable
                      y con un sombrero que jamás se quita —porque debajo esconde el espiráculo por donde respira en el
                      río—.
                    </p>
                    <p className="font-body-md text-[13px] leading-[1.66] text-[#222]">
                      Seduce con su encanto a las jóvenes del pueblo y, justo antes de que cante el gallo y despunte el
                      alba, desaparece rumbo al puerto para sumergirse de nuevo en las aguas oscuras. Más allá del
                      relato, el mito protegió durante siglos al delfín rosado: la gente evitaba dañarlo por respeto a
                      su poder espiritual.
                    </p>
                  </div>

                  <blockquote className="py-3 border-y-2 border-[#111]">
                    <p className="font-serif font-black text-lg xl:text-2xl leading-[1.15] tracking-tight uppercase">
                      “Cuando el forastero de blanco no se quita el sombrero, es el río entero el que está bailando en la
                      fiesta.”
                    </p>
                  </blockquote>

                  <div className="bg-[#f6f5f1] border-l-4 p-3.5" style={{ borderColor: VERDE }}>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#111]">
                      Dato de conservación
                    </p>
                    <p className="text-xs text-neutral-700 mt-1 leading-relaxed">
                      El delfín rosado amazónico es una especie vulnerable. Hoy en Pucallpa y Yarinacocha su avistamiento
                      responsable es uno de los mayores tesoros del ecoturismo regional.
                    </p>
                  </div>
                </div>
              </MagPage>
            }
          />
        );

      // ── 4. LA SACHAMAMA, EL MAPINGUARI & EL MOTELO MAMA ─────────────────
      case 4:
        return (
          <SpreadShell
            id="colosos"
            fitViewport={fitVp}
            left={
              <MagPage pageNum="08" kicker="Colosos del Bosque">
                <h2 className="font-serif font-black text-2xl sm:text-3xl tracking-tight leading-[1.06]">
                  LA SACHAMAMA, EL MAPINGUARI &amp; EL MOTELO MAMA
                </h2>
                <p className="font-serif italic text-[13.5px] text-neutral-600 mt-1">
                  Los gigantes milenarios que sostienen el equilibrio del bosque amazónico.
                </p>

                <div className="my-3.5 overflow-hidden bg-stone-900 aspect-[4/3] lg:max-h-[205px] xl:max-h-[245px] w-full shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/edicion-mitos/sachamama-bosque.jpg"
                    alt="Ilustración editorial de La Sachamama"
                    className="w-full h-full object-cover"
                  />
                </div>

                <DropCapParagraph>
                  La Sachamama (“madre del monte”) es una serpiente tan antigua que permanece dormida durante décadas
                  hasta que musgos, helechos y lianas la vuelven idéntica a un tronco caído. Quien pisa su espalda
                  despierta la fuerza más vieja del bosque.
                </DropCapParagraph>
              </MagPage>
            }
            right={
              <MagPage pageNum="09" kicker="Colosos del Bosque">
                <div className="space-y-3.5">
                  <div>
                    <span className="text-[9.5px] font-extrabold uppercase tracking-[0.2em]" style={{ color: VERDE }}>
                      Padre Monte
                    </span>
                    <h3 className="font-serif font-black text-xl xl:text-2xl leading-tight mt-0.5">El Mapinguari</h3>
                    <p className="font-body-md text-[13px] leading-[1.64] text-[#222] mt-1">
                      Bestia gigantesca cubierta de pelaje rojizo y olor penetrante que castiga a quienes depredan la
                      selva sin medida. Muchos lo asocian con la memoria ancestral del perezoso gigante sudamericano.
                    </p>
                  </div>

                  <div className="pt-3 border-t border-black/15">
                    <span className="text-[9.5px] font-extrabold uppercase tracking-[0.2em]" style={{ color: VERDE }}>
                      La Isla Viviente
                    </span>
                    <h3 className="font-serif font-black text-xl xl:text-2xl leading-tight mt-0.5">El Motelo Mama</h3>
                    <p className="font-body-md text-[13px] leading-[1.64] text-[#222] mt-1">
                      Una tortuga colosal tan antigua que sobre su caparazón creció un parche entero de selva. Cuando el
                      bosque corre peligro, despierta y cambia de lugar llevándose la vida que protege.
                    </p>
                  </div>

                  <blockquote className="mt-2 py-3 border-y-2 border-[#111]">
                    <p className="font-serif font-black text-base xl:text-xl leading-snug uppercase">
                      “En la selva, incluso un tronco caído o una colina quieta puede estar respirando.”
                    </p>
                  </blockquote>
                </div>
              </MagPage>
            }
          />
        );

      // ── 5. LA AYAYMAMA & LA RUNAMULA ────────────────────────────────────
      case 5:
        return (
          <SpreadShell
            id="noche"
            fitViewport={fitVp}
            left={
              <MagPage pageNum="10" kicker="Folclore Nocturno">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                  Voces de la Madrugada
                </p>
                <h2 className="font-serif font-black text-2xl sm:text-3xl xl:text-4xl tracking-tight leading-[1.05] mt-1">
                  LA AYAYMAMA &amp; LA RUNAMULA
                </h2>
                <p className="font-serif italic text-[13.5px] text-neutral-600 mt-1">
                  Cuando cae la noche en la Amazonía, el cielo llora y las trochas tiemblan bajo la luna llena.
                </p>

                <div className="my-3.5 overflow-hidden bg-stone-900 aspect-[4/3] lg:max-h-[230px] w-full shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/edicion-mitos/noche-selva.jpg"
                    alt="Ilustración editorial de La Ayaymama y la noche amazónica"
                    className="w-full h-full object-cover"
                  />
                </div>

                <DropCapParagraph>
                  El canto del ave ayaymama (Nyctibius) bajo la luna llena suena como un lamento humano: “¡ay, ay,
                  mamá!”. La leyenda cuenta que nació de dos niños perdidos en la espesura que, al no hallar el camino
                  a casa, fueron transformados por el espíritu del bosque en aves nocturnas para que jamás volvieran a
                  sufrir hambre ni frío.
                </DropCapParagraph>
              </MagPage>
            }
            right={
              <MagPage pageNum="11" kicker="Folclore Nocturno">
                <div className="flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    <span className="text-[9.5px] font-extrabold uppercase tracking-[0.2em]" style={{ color: VERDE }}>
                      Leyenda de Luna Llena
                    </span>
                    <h3 className="font-serif font-black text-2xl leading-tight">La Runa Mula</h3>
                    <p className="font-body-md text-[12.5px] xl:text-[13px] leading-[1.64] text-[#222]">
                      Nacida con la llegada de los primeros misioneros españoles a la selva, esta leyenda relata que
                      cuando una mujer casada o prometida caía en amores prohibidos, un hechizo la transformaba en las
                      noches de luna llena en una criatura con <strong>cuerpo de mula, cabeza y pecho de mujer</strong>.
                    </p>
                    <p className="font-body-md text-[12.5px] xl:text-[13px] leading-[1.64] text-[#222]">
                      Deambulaba sin rumbo por los caseríos asustando a los vecinos con relinchos espeluznantes y el
                      estruendo de sus cascos. Los más valientes seguían sus huellas al amanecer para descubrir quién
                      era, y solo un buen curandero podía romper el encantamiento mediante{" "}
                      <strong>baños de plantas y sesiones de ayahuasca</strong>.
                    </p>
                  </div>

                  <blockquote className="py-2.5 border-y-2 border-[#111]">
                    <p className="font-serif font-black text-base xl:text-xl leading-[1.18] uppercase">
                      “La noche amazónica guarda memoria de cada secreto: del llanto del bosque al galope bajo la luna.”
                    </p>
                  </blockquote>

                  <div className="bg-[#f6f5f1] border border-black/10 p-3">
                    <p className="text-[9.5px] font-extrabold uppercase tracking-[0.18em]" style={{ color: VERDE }}>
                      Tradición viva en Ucayali
                    </p>
                    <p className="text-xs text-neutral-700 mt-0.5 leading-relaxed">
                      Relatos que siguen contándose en sobremesas de Pucallpa, fogatas en Yarinacocha y viajes por río
                      hacia Contamana o Aguaytía.
                    </p>
                  </div>
                </div>
              </MagPage>
            }
          />
        );

      // ── 6. LUGARES CON LEYENDA & DE MAY YUSHIN A PUCALLPA ───────────────
      case 6:
        return (
          <SpreadShell
            id="lugares"
            fitViewport={fitVp}
            left={
              <MagPage pageNum="12" kicker="Geografía Sagrada">
                <h2 className="font-serif font-black text-2xl sm:text-3xl tracking-tight leading-[1.06]">
                  DONDE EL MITO TOCA LA TIERRA
                </h2>
                <p className="font-serif italic text-[13px] text-neutral-600 mt-1">
                  Tres lugares reales a un viaje de Pucallpa donde el paisaje parece escrito por una leyenda.
                </p>

                <div className="mt-3.5 space-y-3">
                  {[
                    {
                      tag: "Honoria · Ruta desde Pucallpa",
                      titulo: "Shanay-timpishka: el río que hierve",
                      desc: "Hasta 90 °C de agua en plena selva sin volcán cercano. Santuario medicinal y sagrado asháninka.",
                      maps: "Mayantuyacu, río hirviente, Honoria, Huánuco, Perú",
                      slug: "/revista/el-rio-que-hierve-shanay-timpishka-a-un-viaje-de-pucallpa",
                    },
                    {
                      tag: "Boquerón del Padre Abad · Aguaytía",
                      titulo: "La Ducha del Diablo & Velo de la Novia",
                      desc: "Cañón de casi 70 cascadas donde el padre Abad bautizó en 1757 una caída junto a un rostro en piedra.",
                      maps: "Boquerón del Padre Abad, Aguaytía, Ucayali, Perú",
                      slug: "/revista/boqueron-del-padre-abad-el-canon-de-casi-70-cascadas",
                    },
                    {
                      tag: "Pucallpa · Ucayali",
                      titulo: "Yarinacocha & Cashibococha",
                      desc: "Antiguos meandros del Ucayali donde nacen las historias de la Yacumama, el bufeo y el arte shipibo.",
                      maps: "Laguna de Yarinacocha, Pucallpa, Perú",
                      slug: "/revista/por-que-yarinacocha-se-llama-asi-la-respuesta-esta-en-el-shipibo",
                    },
                  ].map((item) => (
                    <div key={item.titulo} className="pb-3 border-b border-black/12 last:border-b-0 last:pb-0">
                      <span className="text-[9px] font-extrabold uppercase tracking-[0.2em]" style={{ color: VERDE }}>
                        {item.tag}
                      </span>
                      <h3 className="font-serif font-bold text-base leading-snug mt-0.5">{item.titulo}</h3>
                      <p className="text-xs text-neutral-700 leading-relaxed mt-0.5">{item.desc}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] font-bold">
                        <Link href={item.slug} className="text-[#0b4d2c] hover:underline inline-flex items-center gap-1">
                          Leer nota
                          <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                        </Link>
                        <a
                          href={`https://www.google.com/maps/search/${encodeURIComponent(item.maps)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-neutral-600 hover:text-[#111] inline-flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-[14px]">location_on</span>
                          Mapa
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </MagPage>
            }
            right={
              <MagPage pageNum="13" kicker="Historia & Memoria">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em]" style={{ color: VERDE }}>
                  Raíces de Ucayali
                </p>
                <h2 className="font-serif font-black text-2xl sm:text-3xl tracking-tight leading-[1.06] mt-1">
                  DE MAY YUSHIN A PUCALLPA
                </h2>

                <div className="mt-3.5 space-y-3">
                  <DropCapParagraph>
                    Antes de que la arcilla rojiza le diera el nombre quechua de Puka Allpa (“tierra roja”), los
                    shipibo-konibo llamaban a esta orilla del Ucayali May Yushin: tierra de espíritus. Ese mundo
                    espiritual se convirtió también en geometría y color.
                  </DropCapParagraph>

                  <p className="font-body-md text-[13px] leading-[1.66] text-[#222]">
                    En el <strong>Kené shipibo</strong> (Patrimonio Cultural de la Nación), las líneas entrelazadas
                    trazan los <em>cano</em> o caminos entre lo visible y lo invisible. Y en Pucallpa floreció{" "}
                    <strong>Usko Ayar</strong>, la escuela de <strong>Pablo Amaringo</strong> que llevó el arte
                    visionario amazónico al mundo.
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Link
                    href="/revista/el-kene-shipibo-no-es-un-adorno-es-un-idioma"
                    className="group bg-[#f6f5f1] border border-black/10 p-3 hover:border-[#0b4d2c] transition"
                  >
                    <span className="text-[9px] font-extrabold uppercase tracking-[0.18em]" style={{ color: VERDE }}>
                      Cultura
                    </span>
                    <p className="font-serif font-bold text-xs sm:text-sm leading-snug mt-1 group-hover:text-[#0b4d2c]">
                      El kené shipibo es un idioma →
                    </p>
                  </Link>
                  <Link
                    href="/revista/usko-ayar-el-taller-de-pablo-amaringo-hoy-escuela-de-pintura"
                    className="group bg-[#f6f5f1] border border-black/10 p-3 hover:border-[#0b4d2c] transition"
                  >
                    <span className="text-[9px] font-extrabold uppercase tracking-[0.18em]" style={{ color: VERDE }}>
                      Arte Visionario
                    </span>
                    <p className="font-serif font-bold text-xs sm:text-sm leading-snug mt-1 group-hover:text-[#0b4d2c]">
                      Usko Ayar: Pablo Amaringo →
                    </p>
                  </Link>
                </div>
              </MagPage>
            }
          />
        );

      // ── 7. STAFF, GLOSARIO AMAZÓNICO & CONTRAPORTADA ────────────────────
      default:
        return (
          <SpreadShell
            id="cierre"
            fitViewport={fitVp}
            left={
              <MagPage pageNum="14" kicker="Staff & Glosario">
                <div className="border-[3px] border-[#111] p-4 sm:p-5">
                  <div className="flex items-baseline justify-between border-b border-[#111] pb-2">
                    <h2 className="font-serif font-black text-2xl sm:text-3xl tracking-tight leading-none">STAFF</h2>
                    <span className="font-mono text-[10px] font-bold tracking-widest">DE LA SELVA · Nº 02</span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[10.5px] leading-snug">
                    <div>
                      <p className="font-extrabold uppercase tracking-[0.14em] text-[#111]">Dirección Editorial</p>
                      <p className="text-neutral-600">Redacción De la Selva</p>
                    </div>
                    <div>
                      <p className="font-extrabold uppercase tracking-[0.14em] text-[#111]">Arte &amp; Ilustración</p>
                      <p className="text-neutral-600">Estudio De la Selva · Ucayali</p>
                    </div>
                  </div>
                </div>

                <h3 className="font-serif font-black text-xl tracking-tight mt-4">Glosario Amazónico</h3>
                <dl className="mt-2 divide-y divide-black/10">
                  {[
                    ["May Yushin", "Nombre antiguo en shipibo-konibo para Pucallpa: “tierra de espíritus”."],
                    ["Cocha", "Laguna amazónica formada por un antiguo meandro del río."],
                    ["Purma", "Bosque secundario que crece sobre una chacra abandonada."],
                    ["Kené / Icaro", "Diseños geométricos shipibo y cantos sagrados de la tradición amazónica."],
                  ].map(([term, def]) => (
                    <div key={term} className="py-2">
                      <dt className="font-serif font-bold text-sm text-[#111]">{term}</dt>
                      <dd className="text-[11.5px] text-neutral-700 leading-snug mt-0.5">{def}</dd>
                    </div>
                  ))}
                </dl>
              </MagPage>
            }
            right={
              <MagPage dark noPadding>
                <div className="relative flex-1 flex flex-col justify-between p-7 sm:p-9 min-h-[480px] lg:min-h-0 lg:h-full bg-gradient-to-b from-[#082d1a] to-[#051a0f] text-center items-center">
                  <span className="text-[10px] font-mono uppercase tracking-[0.28em] text-[#f4d978]">
                    Fin de la Edición Especial · Nº 02
                  </span>

                  <div className="my-auto py-6 flex flex-col items-center">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.38em] text-white/60">
                      BogaHub · Revista
                    </p>
                    <h2 className="font-serif font-black text-4xl sm:text-5xl tracking-tight mt-2">
                      De la <span style={{ color: "#f4d978" }}>Selva</span>
                    </h2>
                    <div className="w-12 h-0.5 my-4" style={{ backgroundColor: ORO }} />
                    <p className="font-serif italic text-sm sm:text-base text-white/80 max-w-[30ch]">
                      Gracias por hojear nuestra edición digital de mitos, leyendas y memoria de Ucayali.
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
                      onClick={() => irA(0)}
                      className="hover:text-white transition cursor-pointer uppercase tracking-widest"
                    >
                      ↑ Volver a portada
                    </button>
                    <span>15</span>
                  </div>
                </div>
              </MagPage>
            }
          />
        );
    }
  };

  return (
    <div
      className={`min-h-dvh flex flex-col ${
        fitVp ? "bg-white lg:bg-[#e9e6df] lg:h-dvh lg:overflow-hidden" : "bg-[#e9e6df]"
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
      {/* Barra superior del lector de revista (pegada arriba, sin espacio muerto) */}
      <header className="sticky top-0 z-40 shrink-0 bg-[#111312]/95 text-white backdrop-blur-md border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-4 lg:px-8 h-12 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/revista"
              className="inline-flex items-center gap-1 text-xs font-bold text-white/80 hover:text-white transition shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_back</span>
              <span className="hidden sm:inline">Revista</span>
            </Link>
            <span className="hidden sm:block w-px h-4 bg-white/15 shrink-0" />
            <div className="hidden sm:block min-w-0 truncate">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#f4d978] mr-2 hidden md:inline">
                Edición Especial Nº 02
              </span>
              <span className="text-xs font-semibold text-white/90 truncate">{actual.titulo}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Switch Modo Páginas vs Continuo (visible en móvil y PC) */}
            <div className="inline-flex items-center bg-white/10 rounded-full p-0.5 text-[10.5px] sm:text-[11px]">
              <button
                type="button"
                onClick={() => setModoLectura("revista")}
                className={`px-2 sm:px-2.5 py-1 rounded-full font-semibold transition cursor-pointer ${
                  modoLectura === "revista" ? "bg-white text-[#111]" : "text-white/75 hover:text-white"
                }`}
              >
                Páginas
              </button>
              <button
                type="button"
                onClick={() => setModoLectura("continuo")}
                className={`px-2 sm:px-2.5 py-1 rounded-full font-semibold transition cursor-pointer ${
                  modoLectura === "continuo" ? "bg-white text-[#111]" : "text-white/75 hover:text-white"
                }`}
              >
                Continuo
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSumarioOpen(true)}
              aria-label="Abrir sumario"
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold transition cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">toc</span>
              <span className="hidden xs:inline sm:inline">Sumario</span>
            </button>

            <button
              type="button"
              onClick={compartir}
              aria-label="Compartir edición"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#e0a72e] text-[#071f12] text-xs font-bold hover:brightness-105 transition cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">share</span>
              <span className="hidden sm:inline">{copiado ? "Copiado" : "Compartir"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mesa de lectura: pantalla completa en móvil; pliego maestro auto-escalado en PC */}
      <main
        className={`flex-1 ${
          fitVp ? "pb-16 lg:pb-4 lg:min-h-0 lg:p-4 lg:flex lg:flex-col lg:overflow-hidden" : "lg:py-3 lg:px-5 lg:pb-8"
        }`}
      >
        {modoLectura === "revista" ? (
          <div
            ref={stageRef}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            className="w-full lg:flex-1 lg:min-h-0 lg:flex lg:items-center lg:justify-center"
          >
            {scale !== null ? (
              <div
                style={{
                  width: `${Math.round(MASTER_W * scale)}px`,
                  height: `${Math.round(MASTER_H * scale)}px`,
                }}
                className="relative shrink-0"
              >
                <div
                  style={{
                    width: `${MASTER_W}px`,
                    height: `${MASTER_H}px`,
                    transform: `scale(${scale})`,
                    transformOrigin: "top left",
                  }}
                >
                  <div
                    key={spreadIdx}
                    className={`w-full h-full ${turnDir === "next" ? "mag-turn-next" : "mag-turn-prev"}`}
                  >
                    {renderSpread(spreadIdx)}
                  </div>
                </div>
              </div>
            ) : (
              <div
                key={spreadIdx}
                className={`w-full ${turnDir === "next" ? "mag-turn-next" : "mag-turn-prev"}`}
              >
                {renderSpread(spreadIdx)}
              </div>
            )}
          </div>
        ) : (
          <div className="max-w-[1160px] w-full mx-auto space-y-3 pb-6 lg:pb-0">
            {SPREADS.map((s, i) => (
              <div key={s.id}>{renderSpread(i)}</div>
            ))}
          </div>
        )}
      </main>

      {/* Barra inferior de paginación: fija abajo en PC; en móvil se oculta al bajar (como BottomNav) */}
      {modoLectura === "revista" && (
        <div
          className={`fixed inset-x-0 bottom-0 lg:static z-30 shrink-0 bg-white/95 backdrop-blur-md border-t border-black/10 transition-all duration-300 ease-out ${
            ocultoScroll
              ? "translate-y-full opacity-0 pointer-events-none lg:translate-y-0 lg:opacity-100 lg:pointer-events-auto"
              : "translate-y-0 opacity-100"
          }`}
        >
          <div className="max-w-[1280px] mx-auto px-3 sm:px-4 lg:px-8 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:py-2 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={spreadIdx === 0}
              onClick={() => irA(spreadIdx - 1)}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-[0.12em] border border-black/20 text-[#111] hover:bg-[#111] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              <span>Anterior</span>
            </button>

            <div className="flex flex-col items-center">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-neutral-500">
                {actual.paginas} · {spreadIdx + 1}/{total}
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                {SPREADS.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Ir a ${s.titulo}`}
                    onClick={() => irA(i)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      i === spreadIdx ? "w-5 sm:w-6 bg-[#0b4d2c]" : "w-1.5 bg-black/20 hover:bg-black/40"
                    }`}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={spreadIdx === total - 1}
              onClick={() => irA(spreadIdx + 1)}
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
                    onClick={() => irA(i)}
                    className={`w-full text-left py-3 px-2 flex items-start justify-between gap-3 hover:bg-neutral-50 transition cursor-pointer ${
                      i === spreadIdx ? "bg-emerald-50/70" : ""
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
              Tip: en computadora también puedes pasar de página con las flechas ← y → de tu teclado.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
