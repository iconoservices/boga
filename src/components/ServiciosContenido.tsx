"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { fetchCatalogo } from '@/lib/catalogo';
import { hrefTienda, hrefProducto, esFuera } from '@/lib/tiendaUrl';

/* eslint-disable @typescript-eslint/no-explicit-any */

export const RUBROS_SERVICIOS = [
  { icon: 'gavel', nombre: 'Abogados y trámites', desc: 'Consultas legales, notarías y gestiones.' },
  { icon: 'medical_services', nombre: 'Salud y clínicas', desc: 'Consultorios, odontólogos y laboratorios.' },
  { icon: 'fitness_center', nombre: 'Gimnasios y deporte', desc: 'Planes, clases y entrenadores.' },
  { icon: 'spa', nombre: 'Belleza y bienestar', desc: 'Salones, barberías, spa y uñas.' },
  { icon: 'school', nombre: 'Educación', desc: 'Academias, idiomas y clases particulares.' },
  { icon: 'engineering', nombre: 'Técnicos y oficios', desc: 'Reparaciones, instalaciones y mantenimiento.' },
];

interface TiendaServicio {
  slug: string;
  name: string;
  tagline?: string;
  logoImage?: string | null;
  marketplaceCategory: string;
  externalUrl?: string | null;
}

interface ItemServicio {
  id: string;
  name: string;
  description?: string;
  price: number;
  image?: string;
  category?: string;
  storeSlug: string;
  storeName: string;
  storeLogo?: string | null;
  storeExternalUrl?: string | null;
}

export default function ServiciosContenido() {
  // null = todavía cargando; [] = ya cargó y no hay ninguna.
  const [tiendas, setTiendas] = useState<TiendaServicio[] | null>(null);
  const [servicios, setServicios] = useState<ItemServicio[]>([]);
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    let vivo = true;
    fetchCatalogo().then(({ stores, products }) => {
      if (!vivo) return;
      const storeMap: Record<string, any> = {};
      (stores as any[]).forEach((s) => {
        if (s.es_revendedor || s.template === 'network') return;
        storeMap[s.slug] = s;
      });

      const itemsServicio = (products as any[]).filter(
        (p) => p.es_servicio === true && p.status !== 'Agotado' && storeMap[p.store],
      );

      const slugsConServicio = new Set(itemsServicio.map((p) => p.store));

      setServicios(
        itemsServicio.map((p) => {
          const st = storeMap[p.store];
          return {
            id: String(p.id),
            name: p.name,
            description: p.description || '',
            price: Number(p.price) || 0,
            image: p.image || '',
            category: p.category || st?.marketplace_category || 'Servicio',
            storeSlug: p.store,
            storeName: st?.name || p.store,
            storeLogo: st?.logo_image || null,
            storeExternalUrl: st?.external_url || null,
          };
        }),
      );

      setTiendas(
        Object.values(storeMap)
          .filter((s: any) => slugsConServicio.has(s.slug))
          .map((s: any) => ({
            slug: s.slug,
            name: s.name,
            tagline: s.tagline || '',
            logoImage: s.logo_image,
            marketplaceCategory: s.marketplace_category || 'Servicios',
            externalUrl: s.external_url,
          })),
      );
    });
    return () => { vivo = false; };
  }, []);

  const q = busqueda.trim().toLowerCase();

  const serviciosFiltrados = useMemo(() => {
    if (!q) return servicios;
    return servicios.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q) ||
        (s.category || '').toLowerCase().includes(q) ||
        s.storeName.toLowerCase().includes(q),
    );
  }, [servicios, q]);

  const tiendasFiltradas = useMemo(() => {
    if (!tiendas) return null;
    if (!q) return tiendas;
    return tiendas.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.tagline || '').toLowerCase().includes(q) ||
        t.marketplaceCategory.toLowerCase().includes(q),
    );
  }, [tiendas, q]);

  return (
    <div className="flex flex-col gap-7 pb-12">
      <header className="flex flex-col gap-2">
        {tiendas !== null && tiendas.length === 0 && (
          <span className="text-[11px] font-bold uppercase tracking-wide text-primary">Próximamente</span>
        )}
        <h1 className="font-headline-lg text-3xl md:text-4xl font-extrabold tracking-tight">Servicios en Pucallpa</h1>
        <p className="text-secondary font-body-md max-w-[560px]">
          Profesionales y locales de tu ciudad en un solo lugar: busca el servicio que necesitas, revisa qué ofrecen y entra directo al negocio.
        </p>

        {/* Buscador de servicios y negocios */}
        <div className="relative max-w-md mt-2">
          <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-secondary text-[19px]">
            search
          </span>
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar servicio o negocio (ej. gas, abogado, uñas...)"
            className="w-full pl-10 pr-9 py-2.5 rounded-full bg-white border border-surface-container-highest text-sm text-on-surface placeholder:text-secondary/70 focus:outline-none focus:border-primary shadow-2xs"
          />
          {busqueda && (
            <button
              type="button"
              onClick={() => setBusqueda('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary hover:text-on-surface"
              aria-label="Limpiar búsqueda"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          )}
        </div>
      </header>

      {/* Servicios ofrecidos (cada ítem con lo que ofrece + botón Ver negocio) */}
      {serviciosFiltrados.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline-sm text-base font-bold">Servicios disponibles</h2>
            <span className="text-xs text-secondary font-label-md">{serviciosFiltrados.length} publicados</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {serviciosFiltrados.map((srv) => {
              const tiendaHref = hrefTienda(srv.storeSlug, srv.storeExternalUrl);
              const itemHref = hrefProducto(srv.storeSlug, srv.storeExternalUrl, srv.id);
              const fuera = esFuera(tiendaHref);
              return (
                <div
                  key={`${srv.storeSlug}-${srv.id}`}
                  className="bg-white border border-surface-container-highest rounded-2xl p-3.5 shadow-[0_6px_16px_rgba(0,0,0,0.03)] flex items-center gap-3.5 hover:border-primary/30 transition-colors"
                >
                  <Link
                    href={itemHref}
                    target={esFuera(itemHref) ? '_blank' : undefined}
                    rel={esFuera(itemHref) ? 'noopener' : undefined}
                    className="w-20 h-20 rounded-xl overflow-hidden bg-surface-container-low shrink-0 flex items-center justify-center"
                  >
                    {srv.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={srv.image} alt={srv.name} className="w-full h-full object-cover" />
                    ) : srv.storeLogo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={srv.storeLogo} alt={srv.storeName} className="w-full h-full object-cover" />
                    ) : (
                      <span className="material-symbols-outlined text-primary text-2xl">handyman</span>
                    )}
                  </Link>

                  <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {srv.storeLogo && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={srv.storeLogo} alt={srv.storeName} className="w-4 h-4 rounded-full object-cover shrink-0" />
                      )}
                      <span className="text-[11px] font-label-md text-secondary truncate">{srv.storeName}</span>
                    </div>
                    <Link
                      href={itemHref}
                      target={esFuera(itemHref) ? '_blank' : undefined}
                      rel={esFuera(itemHref) ? 'noopener' : undefined}
                      className="font-headline-sm text-sm sm:text-base font-bold text-on-surface line-clamp-1 hover:text-primary transition-colors"
                    >
                      {srv.name}
                    </Link>
                    <p className="text-secondary text-xs line-clamp-2">
                      {srv.description || srv.category}
                    </p>
                    <span className="font-price-lg text-sm font-bold text-slate-900 mt-0.5">
                      {srv.price > 0 ? `S/ ${srv.price.toFixed(2)}` : 'Consultar'}
                    </span>
                  </div>

                  <Link
                    href={tiendaHref}
                    target={fuera ? '_blank' : undefined}
                    rel={fuera ? 'noopener' : undefined}
                    className="shrink-0 bg-primary-fixed hover:bg-primary text-primary hover:text-white font-label-md text-xs font-bold px-3.5 py-2 rounded-xl transition-colors whitespace-nowrap"
                  >
                    Ver negocio
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Negocios que ofrecen servicios */}
      {tiendasFiltradas && tiendasFiltradas.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-headline-sm text-base font-bold">Negocios de servicios</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {tiendasFiltradas.map((t) => {
              const href = hrefTienda(t.slug, t.externalUrl);
              const fuera = esFuera(href);
              return (
                <div
                  key={t.slug}
                  className="flex items-center justify-between gap-3 bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-4 hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {t.logoImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={t.logoImage} alt={t.name} className="w-14 h-14 rounded-xl object-cover shrink-0" />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-primary">handyman</span>
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-headline-sm text-base font-bold truncate">{t.name}</h3>
                      <p className="text-secondary text-xs line-clamp-2">
                        {t.tagline || t.marketplaceCategory}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={href}
                    target={fuera ? '_blank' : undefined}
                    rel={fuera ? 'noopener' : undefined}
                    className="shrink-0 bg-slate-100 hover:bg-primary text-on-surface hover:text-white font-label-md text-xs font-bold px-3 py-2 rounded-xl transition-colors whitespace-nowrap"
                  >
                    Ver negocio
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3">
        {tiendas && tiendas.length > 0 && (
          <h2 className="font-headline-sm text-base font-bold">Explora por rubro</h2>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {RUBROS_SERVICIOS.map((r) => (
            <div key={r.nombre} className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-5 flex flex-col gap-2">
              <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-primary">{r.icon}</span>
              </div>
              <h2 className="font-headline-sm text-base font-bold">{r.nombre}</h2>
              <p className="text-secondary text-sm leading-relaxed">{r.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex-1">
          <h2 className="font-headline-sm text-lg font-extrabold">¿Ofreces un servicio?</h2>
          <p className="text-secondary text-sm mt-1">
            Registra tu negocio y entra desde el inicio: tu propia página con tu WhatsApp, y apareces en BogaHub Pucallpa.
          </p>
        </div>
        <Link href="/negocios/registro?i=tienda" className="bg-primary text-on-primary font-bold text-sm px-6 py-3 rounded-full text-center hover:opacity-90 transition-opacity">
          Registrar mi negocio
        </Link>
      </section>
    </div>
  );
}
