"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppHeader from "@/components/AppHeader";
import {
  SECCIONES, EDICION, EN_ESTA_EDICION, VERDE, VERDE_CLARO,
  notaHref, type Nota,
} from "@/lib/revista";
import { CAPITULOS_MITOS } from "@/lib/mitosEdicion";
import {
  LIBRO_MAY_YUSHIN,
  LIBRO_GUIA_2025,
  leerBiblioteca,
  toggleLibroBiblioteca,
  type LibroBiblioteca,
} from "@/lib/bibliotecaRevista";
import { CATEGORIAS_2025 } from "@/lib/guia2025";
import { useBannerRevista, useLogoRevista } from "@/lib/revistaLogo";

// "Yo Soy de la Selva" — portada de la revista/blog digital de BogaHub.
// Masthead editorial + nav de secciones + Guía Comercial 2025 + grilla de notas.
// Cada nota abre en su propia URL (/revista/<slug>), server-rendered con
// metadata y JSON-LD para indexación en Google y motores de IA.

const ORO = "#e0a72e";
const ORO_CLARO = "#f4d978";
const VERDE_OSC = "#0f3d22";
const LS_SAVED_KEY = "boga_revista_guardados";

// ── Tarjeta de nota estilo tapa de revista ────────────────────────────────
function NotaCard({ n, lead = false }: { n: Nota; lead?: boolean }) {
  return (
    <Link
      href={notaHref(n)}
      className={`group relative overflow-hidden rounded-2xl border border-surface-container-highest/70 shadow-sm hover:shadow-lg transition-all duration-300 text-left w-full block ${lead ? "aspect-[16/10] sm:aspect-[2/1] sm:col-span-2 lg:col-span-3" : "aspect-[4/3]"
        }`}
    >
      <img
        src={n.img}
        alt={n.titulo}
        loading="lazy"
        className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
      <div className={`absolute inset-x-0 bottom-0 ${lead ? "p-5 lg:p-7" : "p-4"}`}>
        <span
          className="inline-block text-white font-label-md text-[9px] uppercase tracking-[0.18em] px-2.5 py-0.5 rounded-full"
          style={{ backgroundColor: VERDE }}
        >
          {n.kicker}
        </span>
        <h3
          className={`text-white font-headline-lg font-extrabold tracking-tight leading-[1.12] mt-2 ${lead ? "text-xl sm:text-2xl lg:text-3xl max-w-[26ch]" : "text-[15px] lg:text-base"
            }`}
        >
          {n.titulo}
        </h3>
        <div className="flex items-center gap-2 mt-2 text-white/75">
          <span className="font-label-md text-[10px] uppercase tracking-wider">{n.fecha}</span>
          <span className="w-1 h-1 rounded-full bg-white/40" />
          <span className="font-label-md text-[10px]">{n.lectura}</span>
        </div>
      </div>
    </Link>
  );
}

function ListaNotas({ notas, conLead = false }: { notas: Nota[]; conLead?: boolean }) {
  if (notas.length === 0) {
    return (
      <p className="font-body-md text-secondary text-sm py-10">
        Todavía no hay notas en esta sección.
      </p>
    );
  }
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6">
      {notas.map((n, i) => (
        <NotaCard key={n.id} n={n} lead={conLead && i === 0} />
      ))}
    </div>
  );
}

// ── Apartado editorial de la Última Edición (Portada Revista May Yushin) ──
function EdicionGuiaEditorial({
  ultimasNotas,
  onVerEdiciones,
  hrefEdiciones,
  guardadoEnBib,
  onToggleGuardar,
}: {
  ultimasNotas?: Nota[];
  onVerEdiciones?: () => void;
  hrefEdiciones?: string;
  guardadoEnBib?: boolean;
  onToggleGuardar?: () => void;
}) {
  const mostrarColumnaNotas = Boolean(ultimasNotas && ultimasNotas.length > 0);

  return (
    <section className="pb-6 sm:pb-8 border-b border-on-surface/15">
      <div
        className={`grid gap-5 sm:gap-8 items-center py-1 sm:py-3 ${mostrarColumnaNotas
          ? "md:grid-cols-[220px_1fr] xl:grid-cols-[235px_1fr_320px] xl:gap-9"
          : "md:grid-cols-[250px_1fr] lg:grid-cols-[280px_1fr] lg:gap-12"
          }`}
      >
        {/* ── Móvil: Portada + Título lado a lado para que todo entre en pantalla ── */}
        <div className="grid grid-cols-[140px_1fr] gap-4 items-center md:contents">
          {/* Columna izquierda: Portada de revista De la Selva · May Yushin */}
          <Link
            href="/revista/mitos-y-leyendas"
            className="group relative block w-full aspect-[3/4] overflow-hidden shadow-[0_12px_28px_rgba(0,0,0,0.18)] bg-stone-900"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/edicion-mitos/portada.jpg"
              alt="De la Selva · May Yushin: Mitos y Leyendas de la Selva"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/75 pointer-events-none" />
            <div className="absolute inset-0 p-3.5 sm:p-4 flex flex-col justify-between text-white pointer-events-none select-none">
              <div>
                <p className="font-headline-lg font-black text-2xl sm:text-3xl leading-[0.88] tracking-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]">
                  De la
                  <br />
                  Selva
                </p>
                <div className="w-12 h-[2px] bg-[#e0a72e] mt-1.5" />
                <p className="text-[8px] font-semibold tracking-[0.14em] text-white/90 mt-1 uppercase">
                  ESPECIAL · 2026
                </p>
              </div>
              <div>
                <p className="font-headline-lg font-bold text-sm sm:text-base leading-[1.08] tracking-tight drop-shadow">
                  May Yushin
                  <br />
                  Mitos &amp; Leyendas
                </p>
              </div>
            </div>
          </Link>

          {/* Encabezado compacto en móvil (al costado de la portada, con Leer + Guardar ahí mismo) */}
          <div className="min-w-0 flex flex-col items-start text-left md:hidden">
            <span className="inline-block bg-[#191c1d] text-white text-[9px] font-bold uppercase tracking-[0.18em] px-2.5 py-1">
              Última edición
            </span>
            <h2 className="font-serif font-black text-on-surface text-[21px] tracking-tight leading-[1.08] mt-2">
              May Yushin · Mitos y Leyendas
            </h2>
            <p className="font-body-md text-[11.5px] text-secondary mt-1">
              Edición Especial 2026 · 41 páginas
            </p>
            <div className="mt-3 flex items-center gap-2 w-full">
              <Link
                href="/revista/mitos-y-leyendas"
                className="flex-1 justify-center inline-flex items-center gap-1 px-3 py-2.5 bg-[#0b4d2c] text-white text-[10.5px] font-bold uppercase tracking-[0.12em] whitespace-nowrap transition hover:bg-[#0f3d22]"
              >
                <span>Leer edición</span>
                <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
              </Link>
              {onToggleGuardar && (
                <button
                  type="button"
                  onClick={onToggleGuardar}
                  aria-label={guardadoEnBib ? "En Mi Biblioteca" : "Guardar en Mi Biblioteca"}
                  title={guardadoEnBib ? "En Mi Biblioteca" : "Guardar"}
                  className={`w-10 h-10 shrink-0 inline-flex items-center justify-center border transition cursor-pointer ${
                    guardadoEnBib
                      ? "bg-[#0b4d2c]/10 border-[#0b4d2c] text-[#0b4d2c]"
                      : "border-on-surface/30 text-on-surface hover:border-on-surface"
                  }`}
                >
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={guardadoEnBib ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  >
                    bookmark
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ── Columna central: Ficha editorial limpia ── */}
        <div className="min-w-0 flex flex-col items-start text-left">
          <div className="hidden md:flex flex-wrap items-center gap-2.5">
            <span className="inline-block bg-[#191c1d] text-white text-[10px] font-bold uppercase tracking-[0.2em] px-3 py-1.5">
              Última edición
            </span>
            <span className="text-[10px] font-mono uppercase tracking-widest text-secondary font-semibold">
              Edición Especial · Nº 02
            </span>
          </div>

          <h2 className="hidden md:block font-serif font-black text-on-surface text-3xl sm:text-4xl tracking-tight leading-[1.08] mt-3.5">
            May Yushin · Mitos y Leyendas
          </h2>

          <p className="font-serif italic text-on-surface/80 text-[14.5px] sm:text-[17px] leading-relaxed md:mt-2.5 max-w-[44ch]">
            Nueve leyendas completas de la selva peruana —del Chullachaqui y El Tunche a La Sachamama y La Runa Mula— en una edición ilustrada de colección.
          </p>

          <p className="hidden md:block font-body-md text-sm text-on-surface/85 mt-4">
            <strong className="font-bold text-on-surface">Publicado:</strong> Edición Especial 2026 · 41 páginas · Acceso libre
          </p>

          {/* Botones editoriales (solo escritorio; en móvil ya están al costado de la portada) */}
          <div className="hidden md:flex mt-6 flex-wrap items-center gap-2.5">
            <Link
              href="/revista/mitos-y-leyendas"
              className="group justify-center inline-flex items-center gap-1.5 px-6 py-3 bg-[#0b4d2c] text-white border border-[#0b4d2c] text-[11.5px] font-bold uppercase tracking-[0.14em] whitespace-nowrap transition-all hover:bg-[#0f3d22]"
            >
              Leer edición
              <span className="material-symbols-outlined text-[15px] transition-transform group-hover:translate-x-1">
                arrow_forward
              </span>
            </Link>

            {onToggleGuardar && (
              <button
                type="button"
                onClick={onToggleGuardar}
                aria-label={guardadoEnBib ? "En Mi Biblioteca" : "Guardar en Mi Biblioteca"}
                title={guardadoEnBib ? "En Mi Biblioteca" : "Guardar"}
                className={`justify-center inline-flex items-center gap-1.5 px-3.5 py-3 border text-[11.5px] font-bold uppercase tracking-[0.14em] whitespace-nowrap transition-all cursor-pointer ${
                  guardadoEnBib
                    ? "bg-[#0b4d2c]/10 border-[#0b4d2c] text-[#0b4d2c]"
                    : "border-on-surface/30 text-on-surface hover:border-on-surface hover:bg-surface-container-low"
                }`}
              >
                <span
                  className="material-symbols-outlined text-[17px]"
                  style={guardadoEnBib ? { fontVariationSettings: "'FILL' 1" } : undefined}
                >
                  bookmark
                </span>
                <span>{guardadoEnBib ? "Guardado" : "Guardar"}</span>
              </button>
            )}

            {onVerEdiciones ? (
              <button
                type="button"
                onClick={onVerEdiciones}
                className="justify-center inline-flex items-center gap-1.5 px-5 py-3 border border-on-surface/30 text-on-surface text-[11.5px] font-bold uppercase tracking-[0.14em] whitespace-nowrap transition-all hover:border-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                Ver ediciones
              </button>
            ) : hrefEdiciones ? (
              <a
                href={hrefEdiciones}
                className="justify-center inline-flex items-center gap-1.5 px-5 py-3 border border-on-surface/30 text-on-surface text-[11.5px] font-bold uppercase tracking-[0.14em] whitespace-nowrap transition-all hover:border-on-surface hover:bg-surface-container-low"
              >
                Ver ediciones
                <span className="material-symbols-outlined text-[15px]">south</span>
              </a>
            ) : null}
          </div>
        </div>

        {/* ── Columna derecha (escritorio ancho en Portada): Lo más reciente ── */}
        {mostrarColumnaNotas && (
          <div className="hidden xl:flex flex-col border-l border-on-surface/12 pl-7 pr-8 self-stretch justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-on-surface/12 pb-2.5 mb-3">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-on-surface">
                  Lo más reciente
                </span>
                <span className="text-[10px] font-mono uppercase tracking-wider text-secondary">
                  De la Selva
                </span>
              </div>

              <div className="divide-y divide-on-surface/10">
                {ultimasNotas!.slice(0, 3).map((n) => (
                  <Link
                    key={n.id}
                    href={notaHref(n)}
                    className="group flex items-start gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={n.img}
                      alt={n.titulo}
                      loading="lazy"
                      className="w-16 h-16 object-cover shrink-0 bg-surface-container-low transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="min-w-0 flex-1">
                      <span
                        className="block text-[9px] font-extrabold uppercase tracking-[0.16em]"
                        style={{ color: VERDE }}
                      >
                        {n.kicker}
                      </span>
                      <h3 className="font-serif font-bold text-[13px] text-on-surface leading-snug line-clamp-2 mt-0.5 group-hover:text-[#0b4d2c] transition-colors">
                        {n.titulo}
                      </h3>
                      <span className="block text-[10px] text-secondary mt-1">
                        {n.fecha} · {n.lectura}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <a
              href="#historias"
              className="mt-3 pt-2.5 border-t border-on-surface/10 inline-flex items-center justify-between text-[10.5px] font-bold uppercase tracking-[0.16em] text-secondary hover:text-on-surface transition-colors"
            >
              <span>Ver todas las notas</span>
              <span className="material-symbols-outlined text-[15px]">south</span>
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

// ── Catálogo compartido de Ediciones Oficiales ─────────────────────────────
type EdicionItem = {
  num: string;
  anio: string;
  titulo: string;
  sub: string;
  estado: string;
  estadoColor: string;
  img: string | null;
  portadaTipoRevista?: {
    codigo: string;
    linea1: string;
    linea2: string;
    pie: string;
  };
  libro?: LibroBiblioteca;
  href: string | null;
  cta: string;
  externo: boolean;
};

const EDICIONES_CATALOGO: EdicionItem[] = [
  {
    num: "Edición Especial",
    anio: "2026",
    titulo: "May Yushin · Mitos y Leyendas de la Selva",
    sub: "Edición de colección de mitos y leyendas amazónicas: Chullachaqui, Tunche, Yacumama, Sachamama, Bufeo Colorado, Mapinguari, Motelo Mama y más.",
    estado: "Nueva",
    estadoColor: "#b67d0b",
    img: "/edicion-mitos/portada.jpg",
    portadaTipoRevista: {
      codigo: "ESPECIAL · 2026",
      linea1: "May Yushin",
      linea2: "Mitos & Leyendas",
      pie: "Ucayali & la Amazonía · Edición Especial",
    },
    libro: LIBRO_MAY_YUSHIN,
    href: "/revista/mitos-y-leyendas",
    cta: "Abrir edición",
    externo: false,
  },
  {
    num: "Edición #01",
    anio: "2026",
    titulo: "Guía Comercial & Turística · Pucallpa",
    sub: "Lo mejor de Pucallpa, Ucayali y la Amazonía en una sola guía oficial con restaurantes, hoteles, cafés y rutas recomendadas.",
    estado: "Disponible",
    estadoColor: VERDE,
    img: "/portada-guia-2025.jpg?v=2026",
    libro: LIBRO_GUIA_2025,
    href: "/revista/guia-2025",
    cta: "Abrir edición",
    externo: false,
  },
  {
    num: "Edición #02",
    anio: "2027",
    titulo: "La Selva se Renueva",
    sub: "Convocatoria abierta para restaurantes, hoteles, comercios y emprendimientos de Pucallpa que quieran aparecer en el anuario 2027.",
    estado: "En convocatoria",
    estadoColor: "#b67d0b",
    img: null,
    href: `https://wa.me/51987911213?text=${encodeURIComponent("Hola BogaHub, quiero postular mi negocio para la Edición 2027 de la Revista De la Selva.")}`,
    cta: "Postular mi negocio",
    externo: true,
  },
];

function TarjetaEdicion({
  ed,
  bibliotecaIds,
  onToggleLibro,
}: {
  ed: EdicionItem;
  bibliotecaIds: string[];
  onToggleLibro: (libro: LibroBiblioteca) => void;
}) {
  const cardContent = (
    <article className="group h-full bg-white border border-surface-container-highest overflow-hidden shadow-xs hover:shadow-lg transition-all duration-300 flex flex-col">
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-gradient-to-br from-[#0f3d22] via-[#14532d] to-[#071f11]">
        {ed.img ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ed.img}
              alt={`${ed.num} · ${ed.titulo}`}
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
            />
            {ed.portadaTipoRevista && (
              <>
                <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/75 pointer-events-none" />
                <div className="absolute inset-0 p-4 sm:p-5 flex flex-col justify-between text-white pointer-events-none select-none">
                  <div>
                    <p className="font-headline-lg font-black text-3xl sm:text-[38px] leading-[0.88] tracking-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)]">
                      De la
                      <br />
                      Selva
                    </p>
                    <div className="w-16 h-[2.5px] bg-[#e0a72e] mt-1.5" />
                    <p className="text-[9px] font-semibold tracking-[0.14em] text-white/90 mt-1.5 uppercase drop-shadow-xs">
                      {ed.portadaTipoRevista.codigo}
                    </p>
                  </div>

                  <div>
                    <p className="font-headline-lg font-bold text-lg sm:text-[21px] leading-[1.08] tracking-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)]">
                      {ed.portadaTipoRevista.linea1}
                      <br />
                      {ed.portadaTipoRevista.linea2}
                    </p>
                    <p className="text-[8.5px] sm:text-[9px] text-white/85 mt-1 tracking-wide drop-shadow-xs">
                      {ed.portadaTipoRevista.pie}
                    </p>
                  </div>
                </div>
              </>
            )}
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white">
            <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-[#f4d978]/80">
              {ed.num}
            </span>
            <span className="font-serif font-black text-5xl text-[#f4d978] mt-2">
              {ed.anio}
            </span>
            <div className="w-10 h-px bg-[#e0a72e]/50 my-4" />
            <span className="font-serif text-lg font-bold leading-snug max-w-[16ch]">
              {ed.titulo}
            </span>
            <span className="text-[10px] uppercase tracking-[0.2em] text-white/60 mt-4">
              De la Selva · BogaHub
            </span>
          </div>
        )}
      </div>

      <div className="p-3.5 sm:p-4 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[9.5px] font-mono uppercase tracking-[0.14em] text-secondary font-bold whitespace-nowrap">
            {ed.num} · {ed.anio}
          </span>
          <span
            className="text-[8.5px] font-extrabold uppercase tracking-[0.12em] text-white px-2 py-0.5 shrink-0 whitespace-nowrap"
            style={{ backgroundColor: ed.estadoColor }}
          >
            {ed.estado}
          </span>
        </div>
        <h3 className="font-serif font-black text-on-surface text-[15px] leading-snug mt-1.5">
          {ed.titulo}
        </h3>
        <p className="font-body-md text-secondary text-[11.5px] leading-relaxed mt-1.5 line-clamp-2">
          {ed.sub}
        </p>

        <div className="mt-auto pt-3">
          <div className="pt-2.5 border-t border-surface-container-high flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-[0.12em] ${
                ed.href ? "text-on-surface group-hover:text-[#0b4d2c]" : "text-secondary/60"
              }`}
            >
              {ed.cta}
              {ed.href && (
                <span className="material-symbols-outlined text-[14px] transition-transform group-hover:translate-x-1">
                  arrow_forward
                </span>
              )}
            </span>
            {ed.libro && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggleLibro(ed.libro!);
                }}
                aria-label={bibliotecaIds.includes(ed.libro.id) ? "En Mi Biblioteca" : "Guardar en Mi Biblioteca"}
                title={bibliotecaIds.includes(ed.libro.id) ? "En Mi Biblioteca" : "Guardar en Mi Biblioteca"}
                className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition cursor-pointer ${
                  bibliotecaIds.includes(ed.libro.id)
                    ? "bg-[#0b4d2c]/10 text-[#0b4d2c]"
                    : "text-secondary hover:bg-surface-container-high hover:text-on-surface"
                }`}
              >
                <span
                  className="material-symbols-outlined text-[17px]"
                  style={bibliotecaIds.includes(ed.libro.id) ? { fontVariationSettings: "'FILL' 1" } : undefined}
                >
                  bookmark
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );

  if (!ed.href) return <div>{cardContent}</div>;
  if (ed.externo) {
    return (
      <a href={ed.href} target="_blank" rel="noopener noreferrer" className="block h-full">
        {cardContent}
      </a>
    );
  }
  return (
    <Link href={ed.href} className="block h-full">
      {cardContent}
    </Link>
  );
}

// ── Vista del tab "Ediciones" (archivo de ediciones oficiales) ─────────────
function VistaEdiciones({
  bibliotecaIds,
  onToggleLibro,
}: {
  bibliotecaIds: string[];
  onToggleLibro: (libro: LibroBiblioteca) => void;
}) {
  return (
    <div className="space-y-10">
      <EdicionGuiaEditorial
        hrefEdiciones="#todas-las-ediciones"
        guardadoEnBib={bibliotecaIds.includes(LIBRO_MAY_YUSHIN.id)}
        onToggleGuardar={() => onToggleLibro(LIBRO_MAY_YUSHIN)}
      />

      <section id="todas-las-ediciones" className="scroll-mt-24">
        <div className="flex items-end justify-between gap-4 border-b border-on-surface/15 pb-3.5">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-secondary">
              Archivo Oficial · De la Selva
            </span>
            <h2 className="font-serif font-black text-on-surface text-2xl sm:text-3xl tracking-tight mt-0.5">
              Todas las ediciones
            </h2>
          </div>
          <span className="text-xs text-secondary font-medium">
            {EDICIONES_CATALOGO.length} ediciones
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {EDICIONES_CATALOGO.map((ed) => (
            <TarjetaEdicion
              key={ed.num + ed.anio}
              ed={ed}
              bibliotecaIds={bibliotecaIds}
              onToggleLibro={onToggleLibro}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

// ── Vista del tab "Mi Biblioteca" (repisa de libros/ediciones + notas guardadas) ──
function VistaBiblioteca({
  libros,
  notasGuardadas,
  onQuitarLibro,
  onExplorarEdiciones,
}: {
  libros: LibroBiblioteca[];
  notasGuardadas: Nota[];
  onQuitarLibro: (libro: LibroBiblioteca) => void;
  onExplorarEdiciones: () => void;
}) {
  return (
    <div className="space-y-10">
      {/* Repisa editorial verde selva a ancho completo (sin recuadro ni márgenes desperdiciados) */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#082d1a] via-[#0d4427] to-[#061f12] text-white border-b border-white/10">
        <div className="max-w-[1260px] mx-auto px-container-margin lg:px-8 py-8 sm:py-10 lg:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-8 lg:gap-10 items-center">
            {/* Columna izquierda: info editorial + métricas doradas */}
            <div className="min-w-0">
              <span className="inline-block text-[10px] font-extrabold uppercase tracking-[0.24em] text-[#f4d978] px-3 py-1 rounded-full border border-[#e0a72e]/35 bg-white/5">
                Colección Personal · De la Selva
              </span>
              <h2 className="font-serif font-black text-3xl sm:text-4xl lg:text-[42px] leading-[1.06] tracking-tight mt-4">
                Mi <span style={{ color: ORO_CLARO }}>Biblioteca</span>
              </h2>
              <p className="font-serif italic text-white/85 text-base sm:text-lg mt-2">
                Tus libros, guías y notas · <span style={{ color: ORO }}>{EDICION}</span>
              </p>
              <p className="font-body-md text-xs sm:text-sm text-white/75 mt-3 max-w-[44ch] leading-relaxed">
                Guarda tus ediciones especiales, libros ilustrados y guías oficiales de Pucallpa para releerlos cuando
                quieras en un solo lugar.
              </p>

              <div className="mt-6 pt-5 border-t border-white/15 flex flex-wrap items-center gap-7 sm:gap-9">
                <div>
                  <span className="block font-serif font-black text-2xl sm:text-3xl leading-none" style={{ color: ORO_CLARO }}>
                    {libros.length}
                  </span>
                  <span className="block text-[9.5px] font-mono uppercase tracking-[0.18em] text-white/60 mt-1.5">
                    {libros.length === 1 ? "Edición guardada" : "Ediciones guardadas"}
                  </span>
                </div>
                <div>
                  <span className="block font-serif font-black text-2xl sm:text-3xl leading-none" style={{ color: ORO_CLARO }}>
                    {notasGuardadas.length}
                  </span>
                  <span className="block text-[9.5px] font-mono uppercase tracking-[0.18em] text-white/60 mt-1.5">
                    {notasGuardadas.length === 1 ? "Nota guardada" : "Notas guardadas"}
                  </span>
                </div>
                <div>
                  <span className="block font-serif font-black text-2xl sm:text-3xl leading-none" style={{ color: ORO_CLARO }}>
                    {EDICION}
                  </span>
                  <span className="block text-[9.5px] font-mono uppercase tracking-[0.18em] text-white/60 mt-1.5">
                    Estante activo
                  </span>
                </div>
              </div>
            </div>

            {/* Columna derecha: repisa 3D de libros */}
            <div className="min-w-0">
              <div className="flex items-center justify-between mb-2 px-1">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-[#e0a72e]">auto_stories</span>
                  <span className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#f4d978] font-bold">
                    Estante Personal
                  </span>
                </div>
                <span className="text-[10px] text-white/50 font-mono hidden sm:inline">
                  De la Selva · Pucallpa
                </span>
              </div>

              {libros.length === 0 ? (
                <div className="py-10 px-4 text-center flex flex-col items-center rounded-xl border border-white/10 bg-black/15">
                  <span className="w-11 h-11 rounded-full border border-white/20 bg-white/5 flex items-center justify-center text-[#f4d978] mb-3">
                    <span className="material-symbols-outlined text-[22px]">bookmark_add</span>
                  </span>
                  <p className="font-serif font-bold text-base text-white">Tu repisa aún está vacía</p>
                  <p className="text-xs text-white/70 mt-1 max-w-xs">
                    Toca el marcador en cualquier edición o libro para guardarlo en tu estante.
                  </p>
                  <button
                    type="button"
                    onClick={onExplorarEdiciones}
                    className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 bg-[#e0a72e] text-[#071f12] text-xs font-bold uppercase tracking-[0.16em] hover:brightness-105 transition cursor-pointer"
                  >
                    <span>Explorar ediciones</span>
                    <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                  </button>
                </div>
              ) : (
                <div>
                  <div className="flex items-end justify-center sm:justify-start gap-5 sm:gap-6 overflow-x-auto hide-scrollbar pt-4 pb-3 px-2">
                    {libros.map((lib) => (
                      <div key={lib.id} className="flex flex-col items-center group relative shrink-0 w-[132px] sm:w-[146px]">
                        {/* Badge superior dorado estilo RepisaGuias */}
                        <div className="mb-2 transition-transform duration-300 group-hover:-translate-y-1 flex items-center gap-1.5">
                          <span className="text-[9px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-sm bg-[#e0a72e] text-[#0f3d22]">
                            ★ Guardado
                          </span>
                          <button
                            type="button"
                            onClick={() => onQuitarLibro(lib)}
                            aria-label={`Quitar ${lib.titulo} de Mi Biblioteca`}
                            title="Quitar de Mi Biblioteca"
                            className="w-5 h-5 rounded-full bg-white/10 hover:bg-red-500/80 text-white/80 hover:text-white flex items-center justify-center transition cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[13px]">close</span>
                          </button>
                        </div>

                        {/* Libro 3D con lomo, sombra lateral y marco de encuadernación */}
                        <Link
                          href={lib.href}
                          className="relative block w-[124px] sm:w-[138px] h-[180px] sm:h-[200px] rounded-r-md rounded-l-xs overflow-hidden transition-all duration-300 shadow-[-6px_10px_20px_rgba(0,0,0,0.6),-1px_0_3px_rgba(0,0,0,0.4)] ring-1 ring-[#e0a72e]/50 hover:ring-2 hover:ring-[#e0a72e] hover:-translate-y-2.5 hover:scale-[1.03] hover:shadow-[-8px_16px_28px_rgba(0,0,0,0.7)] bg-[#0b2918]"
                        >
                          {/* Lomo / Pliegue 3D a la izquierda */}
                          <div
                            className="absolute inset-y-0 left-0 w-3.5 pointer-events-none z-20"
                            style={{
                              background:
                                "linear-gradient(to right, rgba(255,255,255,0.22) 0%, rgba(0,0,0,0.32) 30%, rgba(255,255,255,0.1) 60%, rgba(0,0,0,0.42) 100%)",
                            }}
                          />

                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={lib.img}
                            alt={lib.titulo}
                            className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />

                          {lib.portadaTipoRevista && (
                            <>
                              <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/75 pointer-events-none" />
                              <div className="absolute inset-0 pl-4 pr-2.5 py-2.5 flex flex-col justify-between text-white pointer-events-none z-10">
                                <div>
                                  <p className="font-headline-lg font-black text-[19px] leading-[0.88] tracking-tight drop-shadow">
                                    De la
                                    <br />
                                    Selva
                                  </p>
                                  <div className="w-9 h-[2px] bg-[#e0a72e] mt-1" />
                                </div>
                                <p className="font-headline-lg font-bold text-[11px] leading-tight drop-shadow">
                                  {lib.portadaTipoRevista.linea1}
                                  <br />
                                  {lib.portadaTipoRevista.linea2}
                                </p>
                              </div>
                            </>
                          )}

                          {/* Marco interior sutil + cinta marcadora dorada abajo */}
                          <div className="absolute inset-1.5 border border-white/15 rounded-xs pointer-events-none z-10" />
                          <span className="absolute bottom-0 right-3 w-2.5 h-4 bg-[#e0a72e] rounded-t-xs shadow-sm z-20 pointer-events-none" />
                        </Link>

                        <Link
                          href={lib.href}
                          className="mt-3 text-center text-[11.5px] font-bold text-white group-hover:text-[#f4d978] line-clamp-2 leading-snug"
                        >
                          {lib.titulo}
                        </Link>
                        <span className="text-[10px] text-white/55 font-mono mt-0.5">{lib.anio}</span>
                      </div>
                    ))}
                  </div>

                  {/* Repisa de madera oscura */}
                  <div className="h-3.5 w-full rounded-sm bg-gradient-to-b from-[#54341e] via-[#341f11] to-[#1a0f08] shadow-[0_10px_24px_rgba(0,0,0,0.55)] border-t border-amber-200/20" />
                  <p className="text-center text-[9.5px] font-mono uppercase tracking-[0.26em] text-white/45 mt-3">
                    Repisa Personal · De la Selva
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Notas individuales guardadas */}
      {notasGuardadas.length > 0 && (
        <section className="max-w-[1260px] mx-auto px-container-margin lg:px-8 pt-2">
          <h3 className="font-headline-lg font-extrabold tracking-tight text-on-surface text-xl border-b border-on-surface/15 pb-3">
            Notas guardadas ({notasGuardadas.length})
          </h3>
          <div className="mt-5">
            <ListaNotas notas={notasGuardadas} />
          </div>
        </section>
      )}
    </div>
  );
}

// ── Componente principal ──────────────────────────────────────────────────
export default function RevistaIndex({
  notas,
  bannerInicial,
  logoInicial,
  categoriasExtra = [],
}: {
  notas: Nota[];
  bannerInicial?: string;
  logoInicial?: string;
  categoriasExtra?: string[];
}) {
  const [seccion, setSeccion] = useState<string>("Portada");
  const [verTodasNotas, setVerTodasNotas] = useState<boolean>(false);
  const [guardadasSlugs, setGuardadasSlugs] = useState<string[]>([]);
  const [biblioteca, setBiblioteca] = useState<LibroBiblioteca[]>([]);
  const bannerRevista = useBannerRevista(bannerInicial);
  const logoRevista = useLogoRevista(logoInicial);

  useEffect(() => {
    setBiblioteca(leerBiblioteca());
    try {
      const raw = localStorage.getItem(LS_SAVED_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setGuardadasSlugs(parsed.map((x: { slug?: string }) => String(x?.slug || "")).filter(Boolean));
      }
    } catch { }
  }, []);

  const onToggleBiblioteca = (libro: LibroBiblioteca) => {
    const { lista } = toggleLibroBiblioteca(libro);
    setBiblioteca(lista);
  };

  const irASeccion = (s: string) => {
    setSeccion(s);
  };

  const notasCapitulosMitos: Nota[] = CAPITULOS_MITOS.map((c) => {
    const tituloFmt = c.titulo
      .toLowerCase()
      .replace(/(^|\s)\S/g, (ch) => ch.toUpperCase())
      .replace(/\b(De|Del|La|El|Los|Las)\b/g, (w, _g, offset) => (offset === 0 ? w : w.toLowerCase()));
    return {
      id: `mitos-${c.slug}`,
      slug: `mitos-y-leyendas/${c.slug}`,
      kicker: "Mitos & Leyendas",
      titulo: `${tituloFmt}: ${c.subseccion}`,
      dek: c.bajada,
      autor: "Redacción De la Selva",
      fecha: "Edición May Yushin",
      lectura: `Cap. ${c.numero}`,
      img: c.img,
      cuerpo: [c.intro, ...c.parrafos],
    };
  });

  // Evita duplicar notas sueltas de mitos que ya están integradas como capítulos del libro May Yushin
  const notasSinDuplicados = notas.filter(
    (n) => !/(sachamama|chullachaqui-yacumama)/i.test(`${n.slug} ${n.titulo}`),
  );
  const todasNotas: Nota[] = [...notasCapitulosMitos, ...notasSinDuplicados];

  const seccionesDinamicas = Array.from(
    new Set([
      "Mitos & Leyendas",
      ...SECCIONES,
      ...categoriasExtra,
      ...todasNotas.map((n) => n.kicker?.trim()).filter(Boolean),
    ]),
  );
  const tabs = ["Portada", "Ediciones", "Mi Biblioteca", ...seccionesDinamicas];
  const MOSTRAR_DESTACADOS = false;
  const destacados = MOSTRAR_DESTACADOS ? todasNotas.filter((n) => n.destacado).slice(0, 3) : [];
  const destacadosSlugs = new Set(destacados.map((d) => d.slug));
  const notasSeccion =
    seccion === "Guardadas"
      ? todasNotas.filter((n) => guardadasSlugs.includes(n.slug))
      : seccion === "Portada"
        ? todasNotas.filter((n) => !destacadosSlugs.has(n.slug))
        : todasNotas.filter((n) => n.kicker === seccion);

  return (
    <>
      <AppHeader showLocation={false} />
      <style>{`
        .rv-nav-sticky { position: sticky; top: 64px; z-index: 30; transition: top 0.3s ease-out; }
        html[data-header-hidden='1'] .rv-nav-sticky { top: 0; }
        @media (min-width: 1024px) {
          .rv-nav-sticky { top: 56px; }
          html[data-sidebar='open'] .rv-nav-sticky { top: 0; }
        }
      `}</style>

      <main className="w-full pb-16">

        {/* ── MASTHEAD EDITORIAL ───────────────────────────────────────── */}
        <div
          className="relative overflow-hidden text-white"
          style={{
            background: `radial-gradient(circle at 85% 20%, #15663b 0%, ${VERDE} 55%, #072f1b 100%)`,
          }}
        >
          {bannerRevista && (
            <>
              <img
                src={bannerRevista}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: "linear-gradient(95deg, rgba(7,47,27,0.88) 0%, rgba(11,77,44,0.68) 55%, rgba(0,0,0,0.35) 100%)",
                }}
              />
            </>
          )}

          {/* Banda dorada superior */}
          <div className="h-1" style={{ backgroundColor: ORO }} />

          <div className="relative max-w-[1260px] mx-auto px-container-margin lg:px-8">
            <div className="flex items-center justify-between gap-3 py-4 lg:py-5">
              <button onClick={() => irASeccion("Portada")} className="flex items-center gap-3.5 text-left group min-w-0 flex-1">
                {/* Logo de la revista en escritorio (en móvil ya aparece en el header superior) */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logoRevista}
                  alt="De la Selva"
                  className="hidden lg:block w-14 h-14 rounded-xl object-contain bg-white/95 p-1 shadow-md ring-1 ring-white/25 shrink-0 transition-transform group-hover:scale-105"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[9px] font-extrabold uppercase tracking-[0.42em] mb-1 text-white/75">
                    BogaHub · Revista
                  </p>
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <h1 className="font-headline-lg font-black tracking-tighter leading-none text-3xl sm:text-4xl lg:text-[42px] text-white">
                      De la Selva
                    </h1>
                    <span className="hidden md:inline text-xs text-white/80 font-medium">
                      Crónicas, cultura y rutas de Pucallpa
                    </span>
                  </div>
                  <p className="md:hidden text-[11px] text-white/80 font-medium mt-1 leading-snug truncate">
                    Crónicas, cultura y rutas de Pucallpa
                  </p>
                </div>
              </button>

              {/* Año + acceso rápido a notas guardadas */}
              <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 sm:gap-2 shrink-0">
                <span className="font-label-md text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-white/15 border border-white/20 text-white/90">
                  {EDICION}
                </span>
                {guardadasSlugs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => irASeccion(seccion === "Guardadas" ? "Portada" : "Guardadas")}
                    className={`inline-flex items-center gap-1.5 font-label-md text-[11px] font-bold px-3 py-1 rounded-full border transition-all active:scale-95 ${seccion === "Guardadas"
                      ? "bg-white text-[#0b4d2c] border-white"
                      : "bg-black/25 text-white border-white/20 hover:bg-black/40"
                      }`}
                  >
                    <span className="material-symbols-outlined text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                      bookmark
                    </span>
                    Guardadas ({guardadasSlugs.length})
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="h-px bg-white/15" />
        </div>

        {/* ── NAV DE SECCIONES (sticky, estilo píldoras sin cortes) ────── */}
        <nav className="rv-nav-sticky bg-surface/95 backdrop-blur-md border-b border-surface-container-high shadow-[0_4px_12px_rgba(0,0,0,0.03)]">
          <div
            className="max-w-[1260px] mx-auto px-container-margin lg:px-8 py-2.5 flex items-center gap-1.5 overflow-x-auto hide-scrollbar"
            style={{ scrollbarWidth: "none" }}
          >
            {tabs.map((s) => {
              const active = seccion === s;
              return (
                <button
                  key={s}
                  onClick={() => irASeccion(s)}
                  className={`shrink-0 px-3 py-1.5 rounded-full font-label-md text-[12px] whitespace-nowrap transition-all active:scale-95 ${active
                    ? "text-white font-bold shadow-xs"
                    : "text-secondary hover:text-on-surface hover:bg-surface-container-high"
                    }`}
                  style={active ? { backgroundColor: VERDE } : undefined}
                >
                  {s}
                </button>
              );
            })}

            {/* Guía como tab especial */}
            <Link
              href="/revista/guia-2025"
              className="shrink-0 ml-auto px-3.5 py-1.5 rounded-full font-label-md text-[12px] whitespace-nowrap flex items-center gap-1.5 transition-all hover:brightness-95 font-bold border"
              style={{ color: VERDE_OSC, backgroundColor: ORO + "26", borderColor: ORO + "55" }}
            >
              <span className="text-[11px]" style={{ color: "#b67d0b" }}>★</span>
              Guía Turística
            </Link>
          </div>
        </nav>

        {seccion === "Mi Biblioteca" ? (
          <VistaBiblioteca
            libros={biblioteca}
            notasGuardadas={todasNotas.filter((n) => guardadasSlugs.includes(n.slug))}
            onQuitarLibro={onToggleBiblioteca}
            onExplorarEdiciones={() => irASeccion("Ediciones")}
          />
        ) : (
          <div className="max-w-[1260px] mx-auto px-container-margin lg:px-8 pt-5">

            {/* ── Contenido Principal ────────────────────── */}
            <div className="min-w-0">
              {seccion === "Ediciones" ? (
                <VistaEdiciones
                  bibliotecaIds={biblioteca.map((b) => b.id)}
                  onToggleLibro={onToggleBiblioteca}
                />
              ) : (
                <>
                  {/* Apartado editorial de la Última Edición (arriba, May Yushin) */}
                  {seccion === "Portada" && (
                    <EdicionGuiaEditorial
                      ultimasNotas={todasNotas}
                      onVerEdiciones={() => irASeccion("Ediciones")}
                      guardadoEnBib={biblioteca.some((b) => b.id === LIBRO_MAY_YUSHIN.id)}
                      onToggleGuardar={() => onToggleBiblioteca(LIBRO_MAY_YUSHIN)}
                    />
                  )}

                  {/* ── EDICIONES RECIENTES (2 en móvil / hasta 4 en PC + Ver más) ── */}
                  {seccion === "Portada" && (
                    <section className="pt-8">
                      <div className="flex items-center justify-between gap-3 border-b border-on-surface/15 pb-3">
                        <h2 className="font-headline-lg font-extrabold tracking-tight text-on-surface text-xl lg:text-2xl">
                          Ediciones recientes
                        </h2>
                        <button
                          type="button"
                          onClick={() => irASeccion("Ediciones")}
                          className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.14em] text-[#0b4d2c] hover:underline cursor-pointer shrink-0"
                        >
                          <span>Ver más</span>
                          <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                        </button>
                      </div>
                      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {EDICIONES_CATALOGO.slice(0, 4).map((ed, i) => (
                          <div key={ed.num + ed.anio} className={i >= 2 ? "hidden sm:block" : ""}>
                            <TarjetaEdicion
                              ed={ed}
                              bibliotecaIds={biblioteca.map((b) => b.id)}
                              onToggleLibro={onToggleBiblioteca}
                            />
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {seccion === "Portada" && destacados.length > 0 && (
                    /* ── DESTACADOS ──────────────────────────────────────── */
                    <section className="mt-8">
                      <div className="flex items-center gap-2 border-b border-on-surface/15 pb-3 mb-5">
                        <span className="text-sm" style={{ color: "#b67d0b" }}>★</span>
                        <h2 className="font-headline-lg font-extrabold tracking-tight text-on-surface text-xl lg:text-2xl">
                          Destacados
                        </h2>
                      </div>
                      <div className="grid sm:grid-cols-3 gap-5">
                        {destacados.map((d) => (
                          <NotaCard key={d.id} n={d} />
                        ))}
                      </div>
                    </section>
                  )}

                  {/* ── LISTA DE NOTAS (filtrable por sección) ───────────────── */}
                  <section id="historias" className={seccion === "Portada" ? "pt-10" : "pt-3"}>
                    <div className="flex items-center justify-between gap-3 border-b border-on-surface/15 pb-3">
                      <h2 className="font-headline-lg font-extrabold tracking-tight text-on-surface text-xl lg:text-2xl">
                        {seccion === "Portada"
                          ? "Últimas notas"
                          : seccion === "Guardadas"
                            ? "Tus notas guardadas"
                            : seccion}
                      </h2>
                      {seccion === "Portada" && notasSeccion.length > 6 && (
                        <button
                          type="button"
                          onClick={() => setVerTodasNotas((v) => !v)}
                          className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.14em] text-[#0b4d2c] hover:underline cursor-pointer shrink-0"
                        >
                          <span>{verTodasNotas ? "Ver menos" : "Ver más"}</span>
                          <span className="material-symbols-outlined text-[15px]">
                            {verTodasNotas ? "expand_less" : "arrow_forward"}
                          </span>
                        </button>
                      )}
                    </div>
                    <div className="mt-6">
                      <ListaNotas
                        notas={seccion === "Portada" && !verTodasNotas ? notasSeccion.slice(0, 6) : notasSeccion}
                        conLead={false}
                      />
                    </div>
                    {seccion === "Portada" && !verTodasNotas && notasSeccion.length > 6 && (
                      <div className="mt-6 flex justify-center">
                        <button
                          type="button"
                          onClick={() => setVerTodasNotas(true)}
                          className="inline-flex items-center gap-1.5 px-6 py-2.5 border border-on-surface/25 text-on-surface text-xs font-bold uppercase tracking-[0.16em] hover:border-[#0b4d2c] hover:text-[#0b4d2c] transition cursor-pointer"
                        >
                          <span>Ver más notas ({notasSeccion.length - 6})</span>
                          <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                        </button>
                      </div>
                    )}
                  </section>

                  {seccion === "Portada" && (
                    <section className="mt-12">
                      <div className="bg-surface-container-low border border-surface-container-highest rounded-2xl p-6 lg:p-8">
                        <h2 className="font-headline-lg font-extrabold tracking-tight text-on-surface text-lg lg:text-xl">
                          También en la edición 07
                        </h2>
                        <ol className="mt-4 divide-y divide-on-surface/10">
                          {EN_ESTA_EDICION.map((t, i) => (
                            <li key={i} className="flex items-baseline gap-4 py-3">
                              <span
                                className="font-headline-lg font-black text-lg tabular-nums shrink-0"
                                style={{ color: VERDE_CLARO }}
                              >
                                {String(i + 1).padStart(2, "0")}
                              </span>
                              <span className="font-body-md text-on-surface text-sm lg:text-base leading-snug">
                                {t}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </section>
                  )}
                </>
              )}
            </div>

            <footer className="mt-14 pt-6 border-t border-on-surface/15">
              <p className="font-label-md text-[11px] uppercase tracking-[0.25em] text-secondary">
                De la Selva
              </p>
              <p className="font-body-md text-secondary/80 text-xs mt-2 max-w-[62ch] leading-relaxed">
                Revista oficial de BogaHub. Historias de Pucallpa y la Amazonía peruana, compiladas
                por el equipo de BogaHub a partir de fuentes públicas. Fotografías de Wikimedia
                Commons, acreditadas en cada nota.
              </p>
            </footer>
          </div>
        )}
      </main>
    </>
  );
}
