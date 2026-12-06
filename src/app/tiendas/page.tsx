"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import AppHeader from '@/components/AppHeader';
import MarketSecciones from '@/components/MarketSecciones';
import { useCart } from '@/context/CartContext';
import { fetchCatalogo } from '@/lib/catalogo';
import { hrefTienda, esFuera } from '@/lib/tiendaUrl';

/* eslint-disable @typescript-eslint/no-explicit-any */

type StorePreview = {
  slug: string;
  name: string;
  category: string;
  macroCat: string;
  logo: string;
  externalUrl?: string;
  products: { name: string; price: string; original?: string; img: string }[];
};

const clasificarMacro = (storeCategoryRaw: string): string => {
  const cat = storeCategoryRaw.toLowerCase();
  if (cat.includes('servicio') || cat.includes('limpieza') || cat.includes('taller')) return 'Servicios';
  if (cat.includes('moda') || cat.includes('ropa') || cat.includes('boutique')) return 'Moda';
  if (cat.includes('salud') || cat.includes('belleza') || cat.includes('farmacia')) return 'Salud';
  if (cat.includes('restaurante') || cat.includes('polleria') || cat.includes('comida') || cat.includes('café')) return 'Comida';
  if (cat.includes('bebida') || cat.includes('licor') || cat.includes('bar')) return 'Bebidas';
  if (cat.includes('mercado') || cat.includes('bodega') || cat.includes('minimarket')) return 'Mercado';
  return 'Otros';
};

export default function TiendasPage() {
  const { cartCount, setIsCartOpen } = useCart();
  const [stores, setStores] = useState<StorePreview[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState('Todas');

  useEffect(() => {
    fetchCatalogo().then(({ stores: dbStores, products: dbProducts }) => {
      const validStores: Record<string, StorePreview> = {};
      (dbStores || []).forEach((s: any) => {
        if (s.es_revendedor || s.template === 'network') return;
        validStores[s.slug] = {
          slug: s.slug,
          name: s.name,
          category: s.tagline || 'TIENDA OFICIAL',
          macroCat: clasificarMacro(String(s.marketplace_category || s.tagline || '')),
          logo: s.logo_image || '',
          externalUrl: s.external_url || undefined,
          products: [],
        };
      });

      (dbProducts || []).forEach((p: any) => {
        const st = validStores[p.store];
        if (!st || p.status === 'Agotado') return;
        if (st.products.length >= 4) return;
        st.products.push({
          name: p.name,
          price: Number(p.price) > 0 ? `S/ ${Number(p.price).toFixed(2)}` : 'Consultar',
          original: Number(p.price_anterior) > 0 && Number(p.price_anterior) > Number(p.price)
            ? `S/ ${Number(p.price_anterior).toFixed(2)}`
            : undefined,
          img: p.image || 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80',
        });
      });

      setStores(Object.values(validStores).filter((s) => s.products.length > 0));
      setCargando(false);
    });
  }, []);

  const categorias = useMemo(
    () => ['Todas', ...Array.from(new Set(stores.map((s) => s.macroCat)))],
    [stores]
  );

  const visibles = useMemo(
    () => (filtro === 'Todas' ? stores : stores.filter((s) => s.macroCat === filtro)),
    [stores, filtro]
  );

  return (
    <>
      <AppHeader cartCount={cartCount} onCartClick={() => setIsCartOpen(true)} />
      <MarketSecciones />

      <main className="max-w-[1440px] mx-auto px-container-margin lg:px-6 w-full pt-4 pb-24 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h1 className="font-headline-lg text-on-surface">Tiendas</h1>
            <p className="text-secondary font-body-md text-xs sm:text-sm">
              Explora los catálogos oficiales de negocios locales
            </p>
          </div>
          <Link
            href="/explore"
            className="text-xs font-label-md font-bold text-primary bg-primary-fixed px-3 py-1.5 rounded-full shrink-0"
          >
            Volver a Explorar
          </Link>
        </div>

        {/* Filtros por rubro */}
        {!cargando && categorias.length > 2 && (
          <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1" style={{ scrollbarWidth: 'none' }}>
            {categorias.map((cat) => (
              <button
                key={cat}
                onClick={() => setFiltro(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-label-md shrink-0 transition-all border ${
                  filtro === cat
                    ? 'bg-primary text-white border-primary shadow-sm'
                    : 'bg-white text-secondary border-surface-container-highest hover:border-primary/40'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {cargando ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" aria-hidden="true">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-56 rounded-2xl bg-surface-container-low animate-pulse" />
            ))}
          </div>
        ) : visibles.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-14 text-center bg-white border border-surface-container-highest rounded-2xl shadow-sm px-6">
            <span className="material-symbols-outlined text-primary/60 text-[44px]">storefront</span>
            <h2 className="font-headline-sm text-lg text-on-surface">No hay tiendas en esta categoría</h2>
            <button
              onClick={() => setFiltro('Todas')}
              className="bg-primary text-on-primary font-label-md text-sm font-bold px-5 py-2 rounded-full"
            >
              Ver todas las tiendas
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {visibles.map((store) => {
              const href = hrefTienda(store.slug, store.externalUrl);
              const external = esFuera(href);
              return (
                <Link
                  key={store.slug}
                  href={href}
                  target={external ? '_blank' : undefined}
                  rel={external ? 'noopener' : undefined}
                  className="bg-white rounded-2xl p-4 shadow-[0_15px_15px_rgba(0,0,0,0.04)] border border-surface-container-highest flex flex-col gap-3 group hover:border-primary/30 transition-all"
                >
                  <div className="flex gap-3 items-center pb-2.5 border-b border-surface-container">
                    <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-surface-container-highest bg-surface-container-low flex items-center justify-center">
                      {store.logo ? (
                        <img loading="lazy" decoding="async" src={store.logo} className="w-full h-full object-cover" alt={store.name} />
                      ) : (
                        <span className="text-secondary font-headline-sm text-sm">{store.name?.charAt(0)}</span>
                      )}
                    </div>
                    <div className="flex flex-col flex-1 min-w-0">
                      <span className="font-headline-sm text-sm text-on-surface leading-tight truncate group-hover:text-primary transition-colors">
                        {store.name}
                      </span>
                      <span className="text-[9px] text-secondary font-label-md uppercase tracking-wider truncate mt-0.5">
                        {store.category}
                      </span>
                    </div>
                    <span className="material-symbols-outlined text-[18px] text-secondary group-hover:text-primary transition-colors">
                      chevron_right
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {store.products.slice(0, 3).map((p, i) => (
                      <div key={i} className="min-w-0 flex flex-col gap-1">
                        <div className="aspect-square rounded-xl overflow-hidden bg-surface-container-low">
                          <img
                            loading="lazy"
                            decoding="async"
                            src={p.img}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            alt={p.name}
                          />
                        </div>
                        <span className="font-label-md text-[10px] text-secondary leading-tight truncate mt-0.5">
                          {p.name}
                        </span>
                        <span className={`font-price-lg ${p.original ? 'text-red-600' : 'text-slate-900'} font-bold text-xs truncate`}>
                          {p.price}
                          {p.original && (
                            <span className="ml-1 text-[9px] font-normal text-secondary line-through">{p.original}</span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
