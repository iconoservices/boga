"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppHeader from "@/components/AppHeader";
import RepisaGuias from "@/components/RepisaGuias";
import { trackWhatsappClick } from "@/lib/trackWhatsapp";
import {
  CATEGORIAS_2025,
  PATROCINADORES_2025,
  type Categoria2025,
} from "@/lib/guia2025";

const VERDE = "#0f3d22";
const VERDE_ACCENT = "#166534";
const ORO = "#e0a72e";
const ORO_CLARO = "#f4d978";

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

const PRECIO_LABEL: Record<string, string> = {
  "$": "Económico",
  "$$": "Moderado",
  "$$$": "Premium",
};

function BadgePrecio({ p }: { p?: NegocioGuiaReal["precio"] }) {
  if (!p || !PRECIO_LABEL[p]) return null;
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
      <span>{p}</span>
      <span className="text-emerald-600/70">·</span>
      <span>{PRECIO_LABEL[p]}</span>
    </span>
  );
}

function TarjetaNegocio({
  n,
  grande = false,
  onSelect,
}: {
  n: NegocioGuiaReal;
  grande?: boolean;
  onSelect: (n: NegocioGuiaReal) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(n)}
      className={`group relative text-left bg-white rounded-2xl border border-stone-200/90 overflow-hidden flex flex-col shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_14px_32px_rgba(15,61,34,0.12)] hover:border-emerald-900/20 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer ${
        grande ? "sm:col-span-2 lg:col-span-2" : ""
      }`}
    >
      {/* Imagen editorial */}
      <div className={`relative w-full overflow-hidden bg-stone-100 ${grande ? "h-56 sm:h-64" : "h-44"}`}>
        {n.img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={n.img}
            alt={n.nombre}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #134e2c 0%, #092616 100%)" }}
          >
            <span className="material-symbols-outlined text-white/30 text-[42px]">storefront</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

        {/* Badge superior */}
        {n.badge && (
          <span
            className="absolute top-3 left-3 text-[9.5px] font-extrabold uppercase tracking-[0.16em] px-2.5 py-1 rounded-full shadow-sm"
            style={{ backgroundColor: ORO, color: VERDE }}
          >
            {n.badge}
          </span>
        )}

        {/* Categoría sutil */}
        <span className="absolute top-3 right-3 text-[9.5px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md text-white/90 border border-white/15">
          {n.subcategoria || n.categoria}
        </span>

        {/* Logo + Nombre sobre la foto */}
        <div className="absolute bottom-0 left-0 right-0 p-3.5 sm:p-4 flex items-end gap-2.5">
          {n.logo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={n.logo}
              alt=""
              className="w-9 h-9 rounded-xl object-cover bg-white border border-white/80 shadow-md shrink-0"
            />
          )}
          <h3
            className={`text-white font-serif font-bold tracking-tight leading-snug drop-shadow-sm line-clamp-2 ${
              grande ? "text-xl sm:text-2xl" : "text-[15px] sm:text-base"
            }`}
          >
            {n.nombre}
          </h3>
        </div>
      </div>

      {/* Cuerpo limpio (sin botón de WhatsApp en la miniatura) */}
      <div className="flex flex-col gap-2 p-3.5 sm:p-4 flex-1 w-full">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <BadgePrecio p={n.precio} />
          <span className="inline-flex items-center gap-0.5 text-[11px] text-stone-500 font-medium truncate">
            <span className="material-symbols-outlined text-[13px] text-stone-400">location_on</span>
            {n.zona}
          </span>
        </div>

        <p className="text-[12.5px] text-stone-600 leading-relaxed line-clamp-2 flex-1">
          {n.resumen}
        </p>

        <div className="pt-2 mt-1 border-t border-stone-100 flex items-center justify-between text-[11px] font-bold text-emerald-900/80 group-hover:text-emerald-800">
          <span>Leer nota editorial</span>
          <span className="material-symbols-outlined text-[15px] transition-transform group-hover:translate-x-1">
            arrow_forward
          </span>
        </div>
      </div>
    </button>
  );
}

function ModalNegocio({ n, onClose }: { n: NegocioGuiaReal; onClose: () => void }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const wa = n.whatsapp
    ? `https://wa.me/${n.whatsapp}?text=${encodeURIComponent(
        `Hola, vi la nota de ${n.nombre} en la Guía BogaHub 2025 y me interesa saber más.`,
      )}`
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl border border-stone-200 max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-56 sm:h-64 w-full bg-stone-100 shrink-0">
          {n.img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={n.img} alt={n.nombre} className="w-full h-full object-cover" />
          ) : (
            <div
              className="w-full h-full flex items-center justify-center"
              style={{ background: "linear-gradient(135deg, #134e2c 0%, #092616 100%)" }}
            >
              <span className="material-symbols-outlined text-white/30 text-[48px]">storefront</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar nota"
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-black/50 backdrop-blur-md text-white hover:bg-black/70 flex items-center justify-center transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[19px]">close</span>
          </button>

          {n.badge && (
            <span
              className="absolute top-3.5 left-3.5 text-[10px] font-extrabold uppercase tracking-[0.16em] px-3 py-1 rounded-full shadow-sm"
              style={{ backgroundColor: ORO, color: VERDE }}
            >
              {n.badge}
            </span>
          )}

          <div className="absolute bottom-0 left-0 right-0 p-5 flex items-end gap-3.5">
            {n.logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={n.logo}
                alt=""
                className="w-12 h-12 rounded-2xl object-cover bg-white border-2 border-white shadow-lg shrink-0"
              />
            )}
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
                {n.subcategoria || n.categoria} · Guía Oficial 2025
              </span>
              <h3 className="text-white font-serif font-black text-2xl leading-tight mt-0.5">
                {n.nombre}
              </h3>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex flex-col gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <BadgePrecio p={n.precio} />
            <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-600 bg-stone-100 px-2.5 py-1 rounded-full">
              <span className="material-symbols-outlined text-[14px] text-emerald-700">location_on</span>
              {n.zona}
            </span>
            {n.horario && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-600 bg-stone-100 px-2.5 py-1 rounded-full">
                <span className="material-symbols-outlined text-[14px] text-emerald-700">schedule</span>
                {n.horario}
              </span>
            )}
          </div>

          {/* Nota editorial */}
          <div className="space-y-2.5">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-emerald-800">
              Nota editorial · BogaHub
            </p>
            {n.notaEditorial.map((parrafo, idx) => (
              <p
                key={idx}
                className={
                  idx === 0
                    ? "font-serif italic text-stone-800 text-[15px] leading-relaxed"
                    : "text-sm text-stone-600 leading-relaxed"
                }
              >
                {parrafo}
              </p>
            ))}
          </div>

          {/* Productos reales destacados del negocio */}
          {n.productosDestacados.length > 0 && (
            <div className="pt-2 border-t border-stone-100">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-stone-500">
                  En su catálogo ({n.totalProductos})
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {n.productosDestacados.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-2.5 p-2 rounded-xl bg-stone-50 border border-stone-200/70"
                  >
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.image}
                        alt={p.name}
                        className="w-11 h-11 rounded-lg object-cover shrink-0 bg-stone-200"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-stone-200 flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-stone-400 text-[18px]">inventory_2</span>
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-stone-800 line-clamp-1">{p.name}</p>
                      {p.price > 0 && (
                        <p className="text-[11px] font-extrabold text-emerald-800 mt-0.5">
                          S/ {p.price.toFixed(2)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Acciones dentro de la ficha */}
          <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
            <Link
              href={n.href}
              target={n.externo ? "_blank" : undefined}
              rel={n.externo ? "noopener noreferrer" : undefined}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-full text-xs font-extrabold uppercase tracking-wider text-white px-5 py-3 shadow-sm hover:brightness-110 active:scale-[0.98] transition-all"
              style={{ backgroundColor: VERDE }}
            >
              <span className="material-symbols-outlined text-[17px]">storefront</span>
              Visitar tienda
            </Link>

            {wa && (
              <a
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackWhatsappClick({
                    slug: n.slug,
                    tipo: "guia",
                    metadata: { nombre: n.nombre, zona: n.zona, categoria: n.categoria },
                  })
                }
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-full text-xs font-extrabold uppercase tracking-wider text-white px-5 py-3 shadow-sm hover:brightness-95 active:scale-[0.98] transition-all"
                style={{ backgroundColor: "#16a34a" }}
              >
                <span className="material-symbols-outlined text-[17px]">chat</span>
                WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Guia2025Client({ negocios }: { negocios: NegocioGuiaReal[] }) {
  const [catActiva, setCatActiva] = useState<Categoria2025 | "Todos">("Todos");
  const [seleccionado, setSeleccionado] = useState<NegocioGuiaReal | null>(null);

  const categoriasActivas = CATEGORIAS_2025.filter((cat) =>
    negocios.some((n) => n.categoria === cat.id),
  );

  const negociosFiltrados =
    catActiva === "Todos"
      ? negocios
      : negocios.filter((n) => n.categoria === catActiva);

  const destacados = negocios.filter((n) => n.destacado);

  return (
    <>
      <AppHeader />

      <main className="w-full pb-20 bg-[#f6f7f5]">
        {/* ── PORTADA / HERO EDITORIAL ───────────────────────────────────── */}
        <div
          className="relative overflow-hidden text-white"
          style={{
            background: "radial-gradient(circle at 80% 18%, #185c35 0%, #0d3a21 55%, #072213 100%)",
          }}
        >
          <div
            className="absolute -top-24 -left-24 w-96 h-96 rounded-full blur-3xl opacity-15 pointer-events-none"
            style={{ backgroundColor: ORO }}
          />
          <div
            className="absolute -bottom-32 right-1/4 w-80 h-80 rounded-full blur-3xl opacity-10 pointer-events-none"
            style={{ backgroundColor: ORO_CLARO }}
          />

          <div className="h-1 w-full" style={{ backgroundColor: ORO }} />

          <div className="relative max-w-[1220px] mx-auto px-4 lg:px-8 py-9 lg:py-14 flex flex-col lg:flex-row lg:items-center justify-between gap-10">
            <div className="flex flex-col gap-4 max-w-[580px]">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">
                <Link
                  href="/revista"
                  className="inline-flex items-center gap-1 hover:text-white transition-colors"
                >
                  <span className="material-symbols-outlined text-[14px]">arrow_back</span>
                  De la Selva
                </Link>
                <span className="text-white/30">/</span>
                <span style={{ color: ORO_CLARO }}>Guía Oficial 2025</span>
              </div>

              <div className="flex flex-col gap-2">
                <span
                  className="inline-flex items-center gap-1.5 w-fit text-[10px] font-extrabold uppercase tracking-[0.25em] px-3 py-1 rounded-full border border-[#e0a72e]/35 bg-[#e0a72e]/12"
                  style={{ color: ORO_CLARO }}
                >
                  Edición Anual · Pucallpa &amp; La Selva
                </span>

                <h1 className="font-serif text-3xl sm:text-5xl font-black tracking-tight leading-[1.05] mt-1">
                  Guía Comercial{" "}
                  <span style={{ color: ORO_CLARO }}>&amp; Turística</span>
                </h1>

                <p className="font-serif italic text-white/80 text-xl sm:text-2xl leading-snug">
                  Lo mejor de Pucallpa ·{" "}
                  <span className="not-italic font-sans font-black" style={{ color: ORO }}>
                    2025
                  </span>
                </p>

                <p className="text-white/75 text-sm sm:text-[15px] leading-relaxed max-w-[52ch] mt-1">
                  Selección editorial de negocios reales activos en BogaHub — conoce su propuesta,
                  catálogo y ficha completa en un solo lugar.
                </p>
              </div>

              <div className="flex flex-wrap gap-7 mt-3 pt-5 border-t border-white/12">
                {[
                  { n: negocios.length.toString(), l: negocios.length === 1 ? "Negocio seleccionado" : "Negocios seleccionados" },
                  { n: categoriasActivas.length.toString(), l: categoriasActivas.length === 1 ? "Categoría" : "Categorías" },
                  { n: "2025", l: "Edición anual" },
                ].map((s) => (
                  <div key={s.l} className="flex flex-col">
                    <span className="font-serif text-2xl sm:text-3xl font-black leading-none" style={{ color: ORO_CLARO }}>
                      {s.n}
                    </span>
                    <span className="text-[10px] text-white/55 uppercase tracking-[0.16em] mt-1.5">
                      {s.l}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="w-full lg:w-auto lg:shrink-0 flex justify-center lg:pr-6">
              <RepisaGuias anioActivo={2025} />
            </div>
          </div>

          <div className="h-px w-full bg-gradient-to-r from-transparent via-[#e0a72e]/60 to-transparent" />
        </div>

        {/* ── SIN NEGOCIOS AÚN ───────────────────────────────────────────── */}
        {negocios.length === 0 ? (
          <section className="max-w-[1220px] mx-auto px-4 lg:px-8 mt-12">
            <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center max-w-xl mx-auto">
              <span className="material-symbols-outlined text-[40px] text-emerald-800/60">auto_stories</span>
              <h2 className="font-serif font-bold text-xl text-stone-900 mt-3">
                Edición en preparación
              </h2>
              <p className="text-sm text-stone-500 mt-2 leading-relaxed">
                Aún estamos sumando los negocios locales verificados a esta edición de la Guía Oficial.
              </p>
            </div>
          </section>
        ) : (
          <>
            {/* ── DESTACADOS DEL AÑO ─────────────────────────────────────────── */}
            {destacados.length > 0 && (
              <section className="max-w-[1220px] mx-auto px-4 lg:px-8 mt-10">
                <div className="flex items-end justify-between gap-4 border-b border-stone-200 pb-3.5 mb-6">
                  <div>
                    <span
                      className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.22em]"
                      style={{ color: "#b67d0b" }}
                    >
                      ★ Selección Editorial
                    </span>
                    <h2 className="font-serif font-black text-stone-900 text-2xl sm:text-3xl tracking-tight mt-0.5">
                      Destacados de la Guía
                    </h2>
                  </div>
                  <span className="hidden sm:inline text-xs text-stone-400 font-medium">
                    Toca cualquier negocio para leer su nota editorial
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {destacados.map((n, i) => (
                    <TarjetaNegocio
                      key={n.id}
                      n={n}
                      grande={i === 0 && destacados.length >= 3}
                      onSelect={setSeleccionado}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* ── DIRECTORIO COMPLETO + FILTRO DE CATEGORÍAS ─────────────────── */}
            <section className="max-w-[1220px] mx-auto px-4 lg:px-8 mt-14">
              <div className="flex items-end justify-between gap-4 border-b border-stone-200 pb-3.5 mb-6">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-emerald-800">
                    Guía Oficial 2025
                  </span>
                  <h2 className="font-serif font-black text-stone-900 text-2xl sm:text-3xl tracking-tight mt-0.5">
                    Directorio de Negocios
                  </h2>
                </div>
                <span className="text-xs font-semibold text-stone-400">
                  {negociosFiltrados.length} {negociosFiltrados.length === 1 ? "negocio" : "negocios"}
                </span>
              </div>

              {categoriasActivas.length > 1 && (
                <div className="flex flex-wrap gap-2 mb-8">
                  <button
                    type="button"
                    onClick={() => setCatActiva("Todos")}
                    className={`px-4 py-2 rounded-full text-xs font-bold transition-all border cursor-pointer ${
                      catActiva === "Todos"
                        ? "text-white border-transparent shadow-sm"
                        : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
                    }`}
                    style={catActiva === "Todos" ? { backgroundColor: VERDE_ACCENT } : {}}
                  >
                    Todos ({negocios.length})
                  </button>
                  {categoriasActivas.map((cat) => {
                    const count = negocios.filter((n) => n.categoria === cat.id).length;
                    const active = catActiva === cat.id;
                    return (
                      <button
                        type="button"
                        key={cat.id}
                        onClick={() => setCatActiva(cat.id)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all border cursor-pointer ${
                          active
                            ? "text-white border-transparent shadow-sm"
                            : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
                        }`}
                        style={active ? { backgroundColor: cat.color } : {}}
                      >
                        <span className="material-symbols-outlined text-[15px]">{cat.icon}</span>
                        {cat.id}
                        <span
                          className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold ${
                            active ? "bg-white/20 text-white" : "bg-stone-100 text-stone-500"
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {catActiva === "Todos" && categoriasActivas.length > 1 ? (
                <div className="flex flex-col gap-12">
                  {categoriasActivas.map((cat) => {
                    const negs = negocios.filter((n) => n.categoria === cat.id);
                    return (
                      <div key={cat.id}>
                        <div className="flex items-center gap-2.5 mb-5 pb-2.5 border-b border-stone-200">
                          <span
                            className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-xs shrink-0"
                            style={{ backgroundColor: cat.color }}
                          >
                            <span className="material-symbols-outlined text-[17px]">{cat.icon}</span>
                          </span>
                          <h3 className="font-serif font-bold text-lg sm:text-xl text-stone-900 tracking-tight">
                            {cat.id}
                          </h3>
                          <span className="text-xs text-stone-400 font-medium ml-auto">
                            {negs.length} {negs.length === 1 ? "negocio" : "negocios"}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                          {negs.map((n) => (
                            <TarjetaNegocio key={n.id} n={n} onSelect={setSeleccionado} />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {negociosFiltrados.map((n) => (
                    <TarjetaNegocio key={n.id} n={n} onSelect={setSeleccionado} />
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {/* ── CTA APARECE AQUÍ ───────────────────────────────────────────── */}
        <section className="max-w-[1220px] mx-auto px-4 lg:px-8 mt-16">
          <div
            className="relative overflow-hidden rounded-3xl p-7 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center gap-6 border border-[#e0a72e]/25 shadow-lg"
            style={{
              background: "linear-gradient(120deg, #0b331d 0%, #134e2c 60%, #092616 100%)",
            }}
          >
            <div
              className="absolute top-0 right-0 w-80 h-80 rounded-full -mr-36 -mt-36 opacity-12 blur-2xl pointer-events-none"
              style={{ backgroundColor: ORO }}
            />
            <div className="relative z-10 flex-1 flex flex-col gap-2">
              <p
                className="text-[10.5px] font-extrabold uppercase tracking-[0.28em]"
                style={{ color: ORO_CLARO }}
              >
                ¿Tienes un negocio en Pucallpa?
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-black text-white leading-tight">
                Aparece en la Guía Comercial{" "}
                <span style={{ color: ORO_CLARO }}>2026</span>
              </h2>
              <p className="text-white/70 text-sm leading-relaxed max-w-[52ch]">
                Las revistas antiguas cobraban un dineral. En BogaHub, tu local llega a toda
                Pucallpa con su propia tienda digital, nota editorial y catálogo en vivo.
              </p>
            </div>
            <div className="relative z-10 flex flex-col sm:items-stretch gap-2.5 shrink-0 w-full sm:w-auto">
              <a
                href={`https://wa.me/51987911213?text=${encodeURIComponent("Hola, quiero aparecer en la Guía Comercial BogaHub 2026.")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-6 py-3 rounded-full font-extrabold text-xs uppercase tracking-wider transition-all hover:brightness-105 active:scale-95 flex items-center justify-center gap-2 shadow-md"
                style={{ backgroundColor: ORO, color: VERDE }}
              >
                <span className="material-symbols-outlined text-[18px]">storefront</span>
                Quiero aparecer aquí
              </a>
              <Link
                href="/vende-con-boga"
                className="px-6 py-2.5 rounded-full font-bold text-xs text-white/80 border border-white/20 hover:bg-white/10 transition-all text-center"
              >
                Ver planes para negocios →
              </Link>
            </div>
          </div>
        </section>

        {/* ── PATROCINADORES ─────────────────────────────────────────────── */}
        <section className="max-w-[1220px] mx-auto px-4 lg:px-8 mt-12">
          <p className="text-[10px] uppercase tracking-[0.3em] text-stone-400 text-center mb-4 font-semibold">
            Guía patrocinada por
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {PATROCINADORES_2025.map((p) => (
              <div
                key={p.nombre}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 bg-white text-stone-700 text-xs font-semibold shadow-2xs"
              >
                <span className="text-base">{p.logo}</span>
                {p.nombre}
              </div>
            ))}
          </div>
        </section>

        {/* ── FOOTER DE LA GUIA ──────────────────────────────────────────── */}
        <footer className="max-w-[1220px] mx-auto px-4 lg:px-8 mt-12 pt-6 border-t border-stone-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-stone-400 font-semibold">
              Guía Comercial &amp; Turística · Pucallpa 2025
            </p>
            <p className="text-xs text-stone-400 mt-1">
              Selección editorial de negocios reales activos en BogaHub. Verifica horarios y precios
              directamente en cada tienda.
            </p>
          </div>
          <Link
            href="/revista"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900 hover:text-emerald-700 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            Volver a De la Selva
          </Link>
        </footer>
      </main>

      {seleccionado && <ModalNegocio n={seleccionado} onClose={() => setSeleccionado(null)} />}
    </>
  );
}
