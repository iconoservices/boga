"use client";

import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useFavoritos } from '@/lib/useFavoritos';
import PedirCuentaModal from '@/components/PedirCuentaModal';

import { fetchCatalogo } from '@/lib/catalogo';
import { MarketCityBanner } from '@/components/CityWaitlist';
import MarketSecciones from '@/components/MarketSecciones';
import ServiciosContenido from '@/components/ServiciosContenido';
import { hrefTienda, hrefProducto, esFuera } from '@/lib/tiendaUrl';

export default function Home() {
  return (
    <Suspense fallback={null}>
      <MarketHomeContenido />
    </Suspense>
  );
}

function MarketHomeContenido() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [activeCategory, setActiveCategory] = useState('Todas');
  const [tipoFiltro, setTipoFiltro] = useState<'todos' | 'productos' | 'servicios'>('todos');
  const [showAllSubCategories, setShowAllSubCategories] = useState(false);
  const [numCols, setNumCols] = useState(2);

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam && qParam.trim()) {
      router.replace(`/explore?q=${encodeURIComponent(qParam.trim())}`);
      return;
    }
    const catParam = searchParams.get('cat');
    const tipoParam = searchParams.get('tipo');
    if (tipoParam === 'servicios') {
      setTipoFiltro('servicios');
      setActiveCategory('Todas');
    } else if (tipoParam === 'productos') {
      setTipoFiltro('productos');
      setActiveCategory(catParam || 'Todas');
    } else {
      setTipoFiltro('todos');
      setActiveCategory(catParam || 'Todas');
    }
    setShowAllSubCategories(false);
  }, [searchParams, router]);

  useEffect(() => {
    const getCols = () => {
      const w = window.innerWidth;
      if (w >= 1280) return 5;
      if (w >= 1024) return 4;
      if (w >= 768) return 3;
      return 2;
    };
    const handleResize = () => setNumCols((prev) => {
      const next = getCols();
      return prev === next ? prev : next;
    });
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const { addToCart, cartCount, setIsCartOpen } = useCart();
  const [addedItems, setAddedItems] = useState<Record<string, boolean>>({});
  const [activeSort, setActiveSort] = useState('Populares');
  const { esFavorito, alternar } = useFavoritos();
  const BATCH_SIZE = 20;
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const cargandoMasRef = useRef(false);
  const [cargandoInicial, setCargandoInicial] = useState(true);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const [pedirCuenta, setPedirCuenta] = useState(false);
  const [vistaRapida, setVistaRapida] = useState<any | null>(null);
  const [fotoActivaIdx, setFotoActivaIdx] = useState(0);
  const [copiadoQuick, setCopiadoQuick] = useState(false);

  useEffect(() => {
    if (!vistaRapida) return;
    setFotoActivaIdx(0);
    setCopiadoQuick(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVistaRapida(null);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [vistaRapida]);

  useEffect(() => {
    setVisibleCount(BATCH_SIZE);
  }, [activeCategory, tipoFiltro, activeSort]);

  useEffect(() => {
    if (cargandoInicial) return;
    const el = loadMoreRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !cargandoMasRef.current) {
          cargandoMasRef.current = true;
          window.setTimeout(() => {
            setVisibleCount((prev) => prev + BATCH_SIZE);
            cargandoMasRef.current = false;
          }, 180);
        }
      },
      { rootMargin: '320px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [cargandoInicial, activeCategory, tipoFiltro, activeSort, visibleCount]);
  const [marketplaceProducts, setMarketplaceProducts] = useState<any[]>([]);

  const [storeData, setStoreData] = useState<{ name: string; slug: string; category: string; time: string; delivery: string; logo: string; externalUrl?: string; products: { name: string; price: string; original?: string; img: string }[] }[]>([]);

  useEffect(() => {
    const fetchRealData = async () => {
      // 1. Fetch dynamic stores
      const { stores: dbStoresData, products: dbProductsData } = await fetchCatalogo();

      const allStores: Record<string, any> = {};
      if (dbStoresData) {
        dbStoresData.forEach((s: any) => {
          if (s.es_revendedor || s.template === 'network') return;
          allStores[s.slug] = {
            slug: s.slug,
            name: s.name,
            tagline: s.tagline || '',
            marketplaceCategory: s.marketplace_category || 'General',
            template: s.template || 'default',
            heroImage: s.hero_image || 'https://images.unsplash.com/photo-1590012314607-cda9d9b699ae?w=1200&q=80',
            heroAlt: s.hero_alt || 'store image',
            logoImage: s.logo_image || '',
            whatsapp: s.whatsapp || '',
            theme: s.theme || {},
            categories: s.categories || [],
            externalUrl: s.external_url || undefined,
          };
        });
      }

      // Re-initialize storeData using allStores
      setStoreData(
        Object.values(allStores).map((s: any) => ({
          name: s.name,
          slug: s.slug,
          category: s.tagline || 'TIENDA OFICIAL',
          time: '20-40 min',
          delivery: 'S/ 5.00',
          // Logo real de la tienda, no la portada: antes usaba heroImage y una
          // tienda sin portada propia mostraba la foto generica de la
          // plantilla (ej. una hamburguesa) como si fuera su logo.
          logo: s.logoImage || '',
          externalUrl: s.externalUrl,
          products: [] // sin productos de muestra: se llenan con los de la base
        }))
      );

      // 2. Fetch products
      const data = dbProductsData;
      if (data && data.length > 0) {
        const filteredData = data.filter((p: any) => allStores[p.store] !== undefined);
        const formattedProducts = filteredData.map((p: any) => {
          const storeDef = allStores[p.store];
          return {
            id: p.id || p.name,
            name: p.name,
            title: p.name,
            description: p.description || '',
            category: p.category || '',
            priceRaw: Number(p.price) || 0,
            price: p.price > 0 ? `S/ ${p.price.toFixed(2)}` : 'Consultar',
            original: p.price_anterior > 0 ? `S/ ${Number(p.price_anterior).toFixed(2)}` : undefined,
            slug: p.store,
            image: p.image || 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80',
            images: Array.isArray(p.images) ? p.images.filter((u: unknown) => typeof u === 'string' && u) : [],
            store: storeDef?.name || p.store,
            logo: storeDef?.logoImage || '',
            whatsapp: storeDef?.whatsapp || '',
            esServicio: p.es_servicio === true,
            rating: (4 + Math.random()).toFixed(1),
            reviews: `(${Math.floor(Math.random() * 200) + 10}+)`
          }
        });

        setStoreData(prev => prev.map(s => {
          const sProducts = formattedProducts.filter(p => p.slug === s.slug).slice(0, 5);
          return {
            ...s,
            products: sProducts.length > 0
              ? sProducts.map(p => ({ name: p.title, price: p.price, original: p.original, img: p.image }))
              : s.products
          };
        }));

        const newSectionsProducts: Record<string, any[]> = {
          'Combos & Promos': [],
          'Comida': [],
          'Bebidas': [],
          'Mercado': [],
          'Salud': [],
          'Moda': [],
          'Servicios': []
        };

        filteredData.forEach((p: any) => {
          const storeDef = allStores[p.store];
          let macroCat = 'Mercado';

          const storeCategory = storeDef?.marketplaceCategory?.toLowerCase() || '';
          const productCategory = p.category?.toLowerCase() || '';

          if (p.es_servicio === true || storeCategory.includes('servicio') || productCategory.includes('servicio')) {
            macroCat = 'Servicios';
          } else if (storeCategory.includes('moda') || productCategory.includes('ropa') || productCategory.includes('vestido') || storeCategory.includes('boutique')) {
            macroCat = 'Moda';
          } else if (storeCategory.includes('salud') || productCategory.includes('salud') || storeCategory.includes('belleza')) {
            macroCat = 'Salud';
          } else if (/rack|soporte|televis|pedestal|tv/.test(`${p.name || ''} ${productCategory}`.toLowerCase())) {
            macroCat = 'Mercado'; // tecnología/hogar: no es comida aunque la tienda esté como restaurante
          } else if (storeCategory.includes('restaurante') || productCategory.includes('comida') || productCategory.includes('cocina')) {
            macroCat = 'Comida';
          } else if (productCategory.includes('bebida') || productCategory.includes('bar') || productCategory.includes('café')) {
            macroCat = 'Bebidas';
          } else if (storeCategory.includes('mercado') || productCategory.includes('fruta') || productCategory.includes('carne')) {
            macroCat = 'Mercado';
          }

          const enOferta = p.price_anterior > 0 && p.price_anterior > p.price;
          const esCombo = p.es_combo === true;
          const item = {
            id: p.id,
            slug: p.store,
            name: p.name,
            title: p.name,
            description: p.description || '',
            category: p.category || '',
            priceRaw: Number(p.price) || 0,
            price: p.price > 0 ? `S/ ${p.price.toFixed(2)}` : 'Consultar',
            original: p.price_anterior > 0 ? `S/ ${Number(p.price_anterior).toFixed(2)}` : undefined,
            rubro: macroCat,
            badge: esCombo ? 'Combo' : enOferta ? 'Oferta' : 'Nuevo',
            esCombo,
            esServicio: p.es_servicio === true,
            img: p.image || 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80',
            image: p.image || 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80',
            images: Array.isArray(p.images) ? p.images.filter((u: unknown) => typeof u === 'string' && u) : [],
            store: storeDef?.name || p.store,
            logo: storeDef?.logoImage || '',
            whatsapp: storeDef?.whatsapp || '',
            externalUrl: allStores[p.store]?.externalUrl
          };
          if (newSectionsProducts[macroCat]) newSectionsProducts[macroCat].push(item);
          // Promos y Combos: junta ofertas Y combos de todas las categorías
          if ((enOferta || esCombo) && macroCat !== 'Combos & Promos') newSectionsProducts['Combos & Promos'].push(item);
        });

        setSections(prev => {
          const updated = [...prev];
          Object.keys(newSectionsProducts).forEach(catId => {
            const products = newSectionsProducts[catId];
            if (products.length > 0) {
              const existingIdx = updated.findIndex(s => s.id === catId);
              if (existingIdx >= 0) {
                updated[existingIdx].products = products;
              } else {
                let title = catId;
                if (catId === 'Moda') title = 'Moda y Estilo 👗';
                if (catId === 'Salud') title = 'Salud y Bienestar 💊';
                if (catId === 'Servicios') title = 'Servicios 🛠️';

                updated.push({
                  id: catId,
                  title: title,
                  products: products
                });
              }
            }
          });
          return updated;
        });

        // Mezclar aleatoriamente los productos para que salgan variados en el home
        const homeProducts = formattedProducts.map((p) => ({
          ...p,
          rating: '4.9',
          reviews: '(+50)',
          externalUrl: allStores[p.slug]?.externalUrl,
        }));
        setMarketplaceProducts([...homeProducts].sort(() => Math.random() - 0.5));
      }
      setCargandoInicial(false);
    };
    fetchRealData();
  }, []);

  // Favoritos ligados a la cuenta: sin sesión se abre un aviso para entrar / crear cuenta (sin salir de la página)
  const precioNum = (v: any) => (typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[^\d.]/g, '')) || 0);
  const toggleFavorite = (product: any) => {
    const ok = alternar({
      store: product.slug || product.store,
      id: product.id,
      name: product.title || product.name,
      price: precioNum(product.price),
      image: product.image || product.img,
    });
    if (!ok) setPedirCuenta(true);
  };
  const esFav = (product: any) => !!product.id && esFavorito(product.slug || product.store, product.id);

  // Vista rápida instantánea (0 ms) al tocar cualquier producto interno del Market.
  // Mantiene el <Link href> intacto para Google SEO, abrir en pestaña nueva (Ctrl/Cmd+clic) y compartir.
  const abrirVistaRapida = (e: React.MouseEvent, prod: any, href: string) => {
    if (esFuera(href) || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setVistaRapida({ ...prod, href });
  };


  const handleAddToCartWithAnim = (product: any) => {
    addToCart(product);

    // Trigger micro-animation
    setAddedItems(prev => ({ ...prev, [product.name]: true }));
    setTimeout(() => {
      setAddedItems(prev => ({ ...prev, [product.name]: false }));
    }, 1000);
  };

  // Categorías rápidas en la fila inferior de Inicio (Comida, Servicios y Promos ahora son pestañas principales arriba).
  const macroCategories = [
    { id: 'Todas', name: 'Descubrir', icon: 'explore' },
    { id: 'Bebidas', name: 'Bebidas', icon: 'local_bar' },
    { id: 'Mercado', name: 'Mercado', icon: 'storefront' },
    { id: 'Salud', name: 'Salud', icon: 'medical_services' },
    { id: 'Moda', name: 'Moda', icon: 'apparel' },
  ];

  const subCategories: Record<string, { name: string, icon: string }[]> = {
    'Combos & Promos': [
      { name: 'Combos Comida', icon: 'lunch_dining' },
      { name: 'Packs Bebidas', icon: 'celebration' },
      { name: 'Menú Semanal', icon: 'calendar_month' },
      { name: 'Promociones flash', icon: 'bolt' },
    ],
    'Comida': [
      { name: 'Menú del Día', icon: 'set_meal' },
      { name: 'Criollo', icon: 'soup_kitchen' },
      { name: 'Hamburguesas', icon: 'lunch_dining' },
      { name: 'Pizzas', icon: 'local_pizza' },
      { name: 'Sándwiches', icon: 'bakery_dining' },
      { name: 'Desayunos', icon: 'breakfast_dining' },
      { name: 'Ensaladas', icon: 'eco' },
      { name: 'Postres', icon: 'cake' },
    ],
    'Bebidas': [
      { name: 'Piqueos & Snacks', icon: 'tapas' },
      { name: 'Cervezas', icon: 'sports_bar' },
      { name: 'Licores', icon: 'liquor' },
      { name: 'Jugos & Smoothies', icon: 'blender' },
      { name: 'Café & Té', icon: 'coffee' },
      { name: 'Gaseosas', icon: 'water_full' },
      { name: 'Cócteles', icon: 'local_bar' },
    ],
    'Mercado': [
      { name: 'Carnes', icon: 'kebab_dining' },
      { name: 'Frutas', icon: 'nutrition' },
      { name: 'Verduras', icon: 'eco' },
      { name: 'Lácteos', icon: 'egg' },
      { name: 'Panadería', icon: 'bakery_dining' },
    ],
    'Salud': [
      { name: 'Medicamentos', icon: 'medication' },
      { name: 'Cuidado Personal', icon: 'face_6' },
      { name: 'Suplementos', icon: 'pill' },
    ],
    'Moda': [
      { name: 'Relojes', icon: 'watch' },
      { name: 'Lentes', icon: 'eyeglasses' },
      { name: 'Calzado', icon: 'steps' },
      { name: 'Camisas', icon: 'checkroom' },
      { name: 'Accesorios', icon: 'shopping_bag' },
    ],
    'Servicios': [
      { name: 'Limpieza', icon: 'cleaning_services' },
      { name: 'Reparación', icon: 'build' },
      { name: 'Delivery', icon: 'delivery_dining' },
    ],
  };

  const subBase = activeCategory === 'Todas'
    ? Object.values(subCategories).flat()
    : subCategories[activeCategory] || [];

  // Arranca vacio: antes tenia productos de ejemplo (Classic Burger, Ají de
  // Gallina, etc.) que no eran de ninguna tienda real, y "Combos & Promos"
  // nunca los reemplazaba porque el fetch de abajo no arma esa categoria (no
  // hay ningun campo de "promo" en products todavia). Se llena solo con lo
  // que sí vino de una tienda dinamica.
  const [sections, setSections] = useState<{ id: string; title: string; link?: string; products: any[] }[]>([
    { id: 'Combos & Promos', title: 'Promociones 🏷️', link: '/promotions', products: [] },
    { id: 'Comida', title: 'Comida Destacada 🍱', products: [] },
    { id: 'Bebidas', title: 'Bebidas & Piqueos 🥤', products: [] },
    { id: 'Mercado', title: 'Mercado Fresco 🥬', products: [] },
  ]);

  // Dentro de Promos y Combos las "subcategorías" son los rubros que tienen ofertas ahora mismo;
  // en el resto, las de siempre. Tocar una filtra los productos de la lista (tocarla otra vez la quita).
  const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const rubrosConOferta = Array.from(new Set(((sections.find((x) => x.id === 'Combos & Promos')?.products || []) as any[]).map((x) => x.rubro).filter(Boolean))) as string[];
  const currentSubCategories: { name: string; icon: string }[] = activeCategory === 'Combos & Promos'
    ? rubrosConOferta.map((r) => ({ name: r, icon: macroCategories.find((c) => c.id === r)?.icon || 'sell' }))
    : subBase;
  const [subSel, setSubSel] = useState<{ cat: string; sub: string } | null>(null);
  useEffect(() => { setVisibleCount(BATCH_SIZE); }, [subSel]);
  const subActiva = subSel && subSel.cat === activeCategory ? subSel.sub : null;
  const productosVista = (prods: any[]) => {
    let lista = tipoFiltro === 'productos' ? prods.filter((x) => !x.esServicio) : prods;
    if (subActiva) {
      if (activeCategory === 'Combos & Promos') lista = prods.filter((x) => x.rubro === subActiva);
      else {
        const k = norm(subActiva);
        const raiz = k.slice(0, Math.max(4, k.length - 2));
        lista = prods.filter((x) => norm(String(x.name || '')).includes(raiz));
      }
    }
    // Orden elegido arriba (Populares = el orden en que vienen)
    const precio = (x: any) => parseFloat(String(x.price ?? '').replace(/[^\d.]/g, '')) || 0;
    if (activeSort === 'Menor Precio') return [...lista].sort((a, b) => precio(a) - precio(b));
    if (activeSort === 'A-Z') return [...lista].sort((a, b) => norm(String(a.name || '')).localeCompare(norm(String(b.name || ''))));
    if (activeSort === 'Nuevos') return [...lista].reverse();
    return lista;
  };

  const renderMasonry = <T,>(items: T[], renderItem: (item: T, idx: number) => React.ReactNode) => {
    const buckets: { item: T; idx: number }[][] = Array.from({ length: numCols }, () => []);
    items.forEach((item, idx) => {
      buckets[idx % numCols].push({ item, idx });
    });
    return (
      <div className="flex gap-3 items-start">
        {buckets.map((col, colIdx) => (
          <div key={colIdx} className="flex-1 min-w-0 flex flex-col gap-3">
            {col.map(({ item, idx }) => renderItem(item, idx))}
          </div>
        ))}
      </div>
    );
  };

  return (
    <>
      <PedirCuentaModal abierto={pedirCuenta} onCerrar={() => setPedirCuenta(false)} motivo="guardar tus favoritos" volverA="/market" />
      <AppHeader
        cartCount={cartCount}
        onCartClick={() => setIsCartOpen(true)}
      />


      <MarketSecciones />

      <div className="max-w-[1440px] mx-auto w-full">
        <MarketCityBanner />
      </div>

      <main className="max-w-[1440px] mx-auto w-full flex flex-col gap-3 lg:gap-5 mt-1.5 lg:mt-3 pb-12">
        {tipoFiltro === 'servicios' ? (
          <div className="px-container-margin lg:px-6">
            <ServiciosContenido />
          </div>
        ) : (
        <>
        {/* Categorías compactas (el banner ahora vive en Explorar: components/MarketBannerSlider.tsx).
            En el apartado Comida se oculta esta fila y se muestran directo sus subcategorías. */}
        <div className="lg:px-6">
          <div className="flex flex-col gap-2 lg:gap-3">
            {/* Adaptive Macro-Categories Selector (sticky al hacer scroll, igual que Revista) */}
            {activeCategory !== 'Comida' && (
              <>
                <style>{`
                  .mk-cat-sticky { position: sticky; top: 64px; z-index: 30; transition: top 0.3s ease-out; }
                  html[data-header-hidden='1'] .mk-cat-sticky { top: 0; }
                  @media (min-width: 1024px) {
                    .mk-cat-sticky { top: 56px; }
                    html[data-sidebar='open'] .mk-cat-sticky { top: 0; }
                  }
                `}</style>
                <section className="mk-cat-sticky bg-[#F8FAFC]/95 backdrop-blur-md border-b border-surface-container-highest/60 py-1.5 px-container-margin lg:px-0">
                  <div className="flex gap-2 overflow-x-auto hide-scrollbar transition-all duration-500 ease-in-out"
                    style={{ scrollbarWidth: 'none' }}
                  >
                    {macroCategories.map((cat) => {
                      const isActive = activeCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          onClick={() => {
                            setActiveCategory(cat.id);
                            setShowAllSubCategories(false);
                          }}
                          className={`
                          flex flex-row items-center gap-1 px-3 py-1 rounded-full shadow-sm
                          transition-all duration-300 active:scale-95 shrink-0 group
                          ${isActive
                              ? 'bg-primary text-white border-primary shadow-md'
                              : 'bg-white border border-surface-container-highest text-secondary'
                            }
                        `}
                        >
                          <span className={`material-symbols-outlined shrink-0 transition-all text-[16px] ${isActive ? 'text-white' : 'text-primary'}`}>
                            {cat.icon}
                          </span>
                          <span className={`font-label-md transition-all text-[11px] whitespace-nowrap ${isActive ? 'text-white' : 'text-secondary group-hover:text-on-primary-container'}`}>
                            {cat.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {/* Specific Sub-Categories (Filtered): solo salen cuando eligen una categoría; con «Todas» estorban. */}
            {activeCategory !== 'Todas' && currentSubCategories.length > 0 && (
              <section className="hide-scrollbar overflow-x-auto w-full px-container-margin lg:px-0">
                <div
                  className={`py-0.5 ${showAllSubCategories ? 'flex flex-wrap gap-2' : 'flex gap-2 items-center'}`}
                  style={{ scrollbarWidth: 'none' }}
                >
                  <button
                    type="button"
                    onClick={() => setShowAllSubCategories(!showAllSubCategories)}
                    className="shrink-0 h-8 w-8 rounded-full bg-primary-fixed text-primary flex items-center justify-center shadow-sm active:scale-90 transition-transform"
                    aria-label={showAllSubCategories ? 'Ver menos' : 'Ver todo'}
                  >
                    <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                      {showAllSubCategories ? 'unfold_less' : 'unfold_more'}
                    </span>
                  </button>
                  {currentSubCategories.map((sub, idx) => {
                    const activa = subActiva === sub.name;
                    return (
                      <button
                        type="button"
                        key={idx}
                        onClick={() => setSubSel(activa ? null : { cat: activeCategory, sub: sub.name })}
                        className={`shrink-0 h-8 px-3 rounded-full flex items-center gap-1.5 text-[11px] font-label-md shadow-sm active:scale-95 transition-all border ${activa ? 'bg-primary text-white border-primary' : 'bg-white text-secondary border-surface-container-highest hover:border-primary'
                          }`}
                      >
                        <span className="material-symbols-outlined text-[16px]" style={{ color: activa ? '#fff' : undefined }}>{sub.icon}</span>
                        {sub.name}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        </div>
        {/* fin del bloque banner + categorías + subcategorías */}

        {/* Discovery Mode (Todas) or Listing Mode (Specific Category) */}
        {activeCategory === 'Todas' ? (
          <div className="flex flex-col gap-6 lg:gap-8 px-container-margin lg:px-6">

            {/* Recomendados para ti */}
            <section className="flex flex-col gap-4">
              <div className="flex justify-between items-end mb-1">
                <h3 className="font-headline-lg text-on-surface">Recomendados para ti</h3>
                <Link href="/explore" className="text-primary font-label-md text-sm">Ver todo</Link>
              </div>
              {cargandoInicial ? (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3" aria-hidden="true">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className="rounded-xl bg-white border border-surface-container-highest overflow-hidden animate-pulse">
                      <div className={`${i % 2 === 0 ? 'aspect-[3/4]' : 'aspect-square'} bg-surface-container-low`} />
                      <div className="p-3 space-y-2">
                        <div className="h-3.5 bg-surface-container-low rounded w-3/4" />
                        <div className="h-4 bg-surface-container-low rounded w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (() => {
                const descProducts = marketplaceProducts.filter((p) => tipoFiltro !== 'productos' || !p.esServicio);
                const visibleDesc = descProducts.slice(0, visibleCount);
                const hasMoreDesc = visibleCount < descProducts.length;
                return (
                  <>
              {renderMasonry(visibleDesc, (prod, idx) => {
                  const isFeaturedStore = (idx + 1) % 10 === 5;
                  const isFeaturedProduct = (idx + 1) % 10 === 0;

                  if (isFeaturedStore) {
                    const storesWithProducts = storeData.filter(s => s.products && s.products.length > 0);
                    const storeIdx = storesWithProducts.length > 0 ? Math.floor(idx / 10) % storesWithProducts.length : 0;
                    const featuredStore = storesWithProducts[storeIdx];
                    if (featuredStore) {
                      return (
                        <Link
                          href={hrefTienda(featuredStore.slug, featuredStore.externalUrl)}
                          key={`store-${idx}`}
                          target={esFuera(hrefTienda(featuredStore.slug, featuredStore.externalUrl)) ? '_blank' : undefined}
                          rel={esFuera(hrefTienda(featuredStore.slug, featuredStore.externalUrl)) ? 'noopener' : undefined}
                          className="bg-white rounded-xl p-2.5 shadow-sm border border-surface-container-highest flex flex-col gap-2 group overflow-hidden"
                        >
                          <div className="flex gap-2 items-center pb-2 border-b border-surface-container">
                            <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 border border-surface-container-highest bg-surface-container-low flex items-center justify-center">
                              {featuredStore.logo ? (
                                <img loading="lazy" decoding="async" src={featuredStore.logo} className="w-full h-full object-cover" alt={featuredStore.name} />
                              ) : (
                                <span className="text-secondary font-headline-sm text-xs">{featuredStore.name?.charAt(0)}</span>
                              )}
                            </div>
                            <div className="flex flex-col flex-1 min-w-0">
                              <span className="font-headline-sm text-xs text-on-surface leading-tight truncate">{featuredStore.name}</span>
                              <span className="text-[9px] text-secondary font-label-md uppercase tracking-wider truncate mt-0.5">{featuredStore.category}</span>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {featuredStore.products?.slice(0, 4).map((sp, i) => (
                              <div key={i} className="min-w-0 flex flex-col gap-0.5">
                                <div className="aspect-square rounded-lg overflow-hidden relative bg-surface-container-low">
                                  <img loading="lazy" decoding="async" src={sp.img} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" alt={sp.name} />
                                </div>
                                <h4 className="text-[10px] font-label-md text-secondary leading-tight truncate mt-0.5">{sp.name}</h4>
                                <span className={`font-price-lg ${sp.original ? 'text-red-600' : 'text-slate-900'} font-bold text-[11px] truncate`}>
                                  {sp.price}
                                  {sp.original && <span className="ml-1 text-[9px] font-normal text-secondary line-through">{sp.original}</span>}
                                </span>
                              </div>
                            ))}
                          </div>
                        </Link>
                      );
                    }
                  }

                  if (isFeaturedProduct) {
                    const isFav = esFav(prod);
                    const href = prod.id ? hrefProducto(prod.slug, prod.externalUrl, String(prod.id)) : hrefTienda(prod.slug, prod.externalUrl);
                    return (
                      <Link
                        key={prod.id}
                        href={href}
                        onClick={(e) => abrirVistaRapida(e, prod, href)}
                        target={esFuera(href) ? '_blank' : undefined}
                        rel={esFuera(href) ? 'noopener' : undefined}
                        className="block group cursor-pointer"
                      >
                        <div className="relative min-h-[160px] rounded-xl overflow-hidden bg-surface-container-low">
                          <img loading="lazy" decoding="async" alt={prod.title} className="w-full h-auto object-cover group-hover:scale-105 transition-transform duration-500" src={prod.image} />
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              toggleFavorite(prod);
                            }}
                            className="absolute top-2 right-2 w-8 h-8 bg-white/80 backdrop-blur rounded-full flex items-center justify-center text-secondary shadow-sm active:scale-90 transition-transform"
                          >
                            <span className="material-symbols-outlined text-[18px]" style={isFav ? { fontVariationSettings: "'FILL' 1" } : {}}>favorite</span>
                          </button>
                          <div className="absolute top-2 left-2 bg-[#864f00] text-white text-[9px] font-bold px-2 py-[3px] rounded-lg flex items-center gap-0.5 uppercase shadow-sm">
                            <span className="material-symbols-outlined text-[10px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span> Destacado
                          </div>
                          {prod.store && (
                            <div className="absolute bottom-2 left-2 bg-white/95 backdrop-blur-sm shadow-sm rounded-lg px-2 py-1 flex items-center gap-1 border border-surface-container-highest">
                              {prod.logo ? (
                                <img loading="lazy" decoding="async" alt={prod.store} className="w-3.5 h-3.5 rounded-full object-cover" src={prod.logo} />
                              ) : (
                                <span className="w-3.5 h-3.5 rounded-full bg-surface-container-highest flex items-center justify-center text-[7px] font-bold text-secondary shrink-0">{prod.store?.charAt(0)}</span>
                              )}
                              <span className="text-[9px] font-label-md text-on-surface uppercase truncate max-w-[65px]">{prod.store}</span>
                            </div>
                          )}
                        </div>
                        <div className="p-3 flex flex-col flex-1 justify-between">
                          <div>
                            <h4 className="font-headline-sm text-sm text-on-surface line-clamp-1 group-hover:text-primary transition-colors">{prod.title}</h4>
                          </div>
                          <div className="flex justify-between items-center pt-2 mt-auto">
                            <span className={`font-price-lg ${prod.original ? 'text-red-600' : 'text-slate-900'} font-bold text-base`}>{prod.price}{prod.original && <span className="ml-1.5 text-[11px] font-normal text-secondary line-through">{prod.original}</span>}</span>
                          </div>
                        </div>
                      </Link>
                    );
                  }

                  const isFav = esFav(prod);
                  const href = prod.id ? hrefProducto(prod.slug, prod.externalUrl, String(prod.id)) : hrefTienda(prod.slug, prod.externalUrl);
                  return (
                    <Link
                      key={prod.id}
                      href={href}
                      onClick={(e) => abrirVistaRapida(e, prod, href)}
                      target={esFuera(href) ? '_blank' : undefined}
                      rel={esFuera(href) ? 'noopener' : undefined}
                      className="block group cursor-pointer"
                    >
                      <div className="relative min-h-[160px] rounded-xl overflow-hidden bg-surface-container-low">
                        <img loading="lazy" decoding="async" alt={prod.title} className="w-full h-auto object-cover group-hover:scale-105 transition-transform duration-500" src={prod.image} />
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            toggleFavorite(prod);
                          }}
                          className="absolute top-2 right-2 w-8 h-8 bg-white/80 backdrop-blur rounded-full flex items-center justify-center text-secondary shadow-sm active:scale-90 transition-transform"
                        >
                          <span className="material-symbols-outlined text-[18px] text-secondary" style={isFav ? { fontVariationSettings: "'FILL' 1" } : {}}>favorite</span>
                        </button>
                        {prod.store && (
                          <div className="absolute bottom-2 left-2 bg-white/95 backdrop-blur-sm shadow-sm rounded-lg px-2 py-1 flex items-center gap-1 border border-surface-container-highest">
                            {prod.logo ? (
                              <img loading="lazy" decoding="async" alt={prod.store} className="w-3.5 h-3.5 rounded-full object-cover" src={prod.logo} />
                            ) : (
                              <span className="w-3.5 h-3.5 rounded-full bg-surface-container-highest flex items-center justify-center text-[7px] font-bold text-secondary shrink-0">{prod.store?.charAt(0)}</span>
                            )}
                            <span className="text-[9px] font-label-md text-on-surface uppercase truncate max-w-[65px]">{prod.store}</span>
                          </div>
                        )}
                      </div>
                      <div className="p-3 flex flex-col flex-1 justify-between">
                        <div>
                          <h4 className="font-headline-sm text-sm text-on-surface line-clamp-1 group-hover:text-primary transition-colors">{prod.title}</h4>
                        </div>
                        <div className="flex justify-between items-center pt-2 mt-auto">
                          <span className={`font-price-lg ${prod.original ? 'text-red-600' : 'text-slate-900'} font-bold text-base`}>{prod.price}{prod.original && <span className="ml-1.5 text-[11px] font-normal text-secondary line-through">{prod.original}</span>}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              {hasMoreDesc && (
                <div ref={loadMoreRef} className="pt-2 flex flex-col items-center gap-3">
                  <div className="w-full grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3" aria-hidden="true">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="rounded-xl bg-white border border-surface-container-highest overflow-hidden animate-pulse">
                        <div className="aspect-square bg-surface-container-low" />
                        <div className="p-3 space-y-2">
                          <div className="h-3 bg-surface-container-low rounded w-3/4" />
                          <div className="h-3.5 bg-surface-container-low rounded w-1/2" />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 py-2 text-xs font-label-md text-secondary">
                    <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    <span>Cargando más productos...</span>
                  </div>
                </div>
              )}
                  </>
                );
              })()}
            </section>
          </div>
        ) : (
          <section className="flex flex-col gap-3 px-container-margin lg:px-6">
            <div className="flex items-center gap-3 justify-between">
              <h2 className="font-headline-md text-base text-on-surface shrink-0">
                {sections.find(s => s.id === activeCategory)?.title || activeCategory}
              </h2>
              <div className="flex gap-1.5 overflow-x-auto hide-scrollbar" style={{ scrollbarWidth: 'none' }}>
                {['Populares', 'Menor Precio', 'Nuevos', 'A-Z'].map(sort => (
                  <button
                    key={sort}
                    onClick={() => setActiveSort(sort)}
                    className={`px-3 py-1 rounded-full text-[11px] font-label-md shrink-0 transition-all shadow-sm ${activeSort === sort
                      ? 'bg-primary text-white border border-primary shadow-md'
                      : 'bg-white border border-surface-container-highest text-secondary hover:shadow-md'
                      }`}
                  >
                    {sort}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const catProducts = productosVista(sections.find(s => s.id === activeCategory)?.products || []);
              if (catProducts.length === 0) {
                return (
                  <div className="py-16 flex flex-col items-center justify-center text-center gap-2">
                    <span className="material-symbols-outlined text-4xl text-secondary/40">storefront</span>
                    <p className="text-secondary font-body-md text-sm">Todavía no hay productos de tiendas dinámicas en esta categoría.</p>
                  </div>
                );
              }
              const visibleCat = catProducts.slice(0, visibleCount);
              const hasMoreCat = visibleCount < catProducts.length;
              return (
                <>
            {renderMasonry(visibleCat, (p: any, idx) => {
                const isFav = esFav(p);
                const storeSlug = p.slug || p.store;
                const targetHref = p.id ? hrefProducto(storeSlug, p.externalUrl, String(p.id)) : hrefTienda(storeSlug, p.externalUrl);
                const isExternal = esFuera(targetHref);
                return (
                  <Link
                    key={p.id ? `${storeSlug}-${p.id}` : idx}
                    href={targetHref}
                    onClick={(e) => abrirVistaRapida(e, p, targetHref)}
                    target={isExternal ? '_blank' : undefined}
                    rel={isExternal ? 'noopener' : undefined}
                    className="block group cursor-pointer"
                  >
                    <div className="relative min-h-[160px] rounded-xl overflow-hidden bg-surface-container-low">
                      <img loading="lazy" decoding="async" className="w-full h-auto object-cover group-hover:scale-105 transition-transform duration-500" src={p.img} alt={p.name} />
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          toggleFavorite(p);
                        }}
                        className="absolute top-2 right-2 w-8 h-8 bg-white/80 backdrop-blur rounded-full flex items-center justify-center text-secondary shadow-sm active:scale-90 transition-transform"
                      >
                        <span className="material-symbols-outlined text-[18px] text-secondary" style={isFav ? { fontVariationSettings: "'FILL' 1" } : {}}>favorite</span>
                      </button>
                      <div className={`absolute top-2 left-2 text-white text-[10px] font-black px-2 py-0.5 rounded-lg ${p.esCombo ? 'bg-gradient-to-r from-amber-500 to-orange-500' :
                        p.badge === 'Oferta' ? 'bg-red-500' : 'bg-primary'
                        }`}>{p.esCombo ? '🔥 Combo' : p.badge}</div>
                    </div>
                    <div className="p-3 flex flex-col flex-1 justify-between">
                      <div>
                        <h4 className="font-headline-sm text-sm text-on-surface line-clamp-1 group-hover:text-primary transition-colors">{p.name}</h4>
                      </div>
                      <div className="flex justify-between items-center pt-2 mt-auto">
                        <span className={`font-price-lg ${(p as any).original ? 'text-red-600' : 'text-slate-900'} font-bold text-base`}>
                          {p.price}
                          {(p as any).original && <span className="ml-1.5 text-[11px] font-normal text-secondary line-through">{(p as any).original}</span>}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            {hasMoreCat && (
              <div ref={loadMoreRef} className="pt-2 flex flex-col items-center gap-3">
                <div className="w-full grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3" aria-hidden="true">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="rounded-xl bg-white border border-surface-container-highest overflow-hidden animate-pulse">
                      <div className="aspect-square bg-surface-container-low" />
                      <div className="p-3 space-y-2">
                        <div className="h-3 bg-surface-container-low rounded w-3/4" />
                        <div className="h-3.5 bg-surface-container-low rounded w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 py-2 text-xs font-label-md text-secondary">
                  <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  <span>Cargando más productos...</span>
                </div>
              </div>
            )}
                </>
              );
            })()}
          </section>
        )}
        </>
        )}
      </main>

      {/* Modal de Vista Rápida Instantánea (0 ms) */}
      {vistaRapida && (() => {
        const fotosQuick = Array.from(
          new Set([vistaRapida.image || vistaRapida.img, ...(Array.isArray(vistaRapida.images) ? vistaRapida.images : [])].filter(Boolean))
        ) as string[];
        const fotoActual = fotosQuick[fotoActivaIdx] || fotosQuick[0];
        const favQuick = esFav(vistaRapida);
        const wspDigits = String(vistaRapida.whatsapp || '').replace(/\D/g, '');
        const wspNum = wspDigits.length === 9 && wspDigits.startsWith('9') ? `51${wspDigits}` : wspDigits;
        const wspHref = wspNum
          ? `https://wa.me/${wspNum}?text=${encodeURIComponent(`Hola ${vistaRapida.store || ''}, me interesa "${vistaRapida.title || vistaRapida.name}" (${vistaRapida.price}) que vi en BogaHub.`)}`
          : null;
        const storeHref = hrefTienda(vistaRapida.slug, vistaRapida.externalUrl);
        const tituloQuick = vistaRapida.title || vistaRapida.name;
        const addedNow = !!addedItems[tituloQuick];

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tituloQuick}
            onClick={() => setVistaRapida(null)}
            className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-2xl max-h-[92dvh] bg-white rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl grid grid-cols-1 sm:grid-cols-[1.05fr_1fr] relative"
            >
              {/* Botón cerrar */}
              <button
                type="button"
                aria-label="Cerrar vista rápida"
                onClick={() => setVistaRapida(null)}
                className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-white/90 backdrop-blur shadow-md flex items-center justify-center text-on-surface hover:bg-white active:scale-90 transition cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>

              {/* Columna de imagen */}
              <div className="bg-surface-container-low flex flex-col">
                <div className="relative aspect-[4/3] sm:aspect-square w-full overflow-hidden bg-surface-container-low">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={fotoActual}
                    alt={tituloQuick}
                    className="w-full h-full object-contain sm:object-cover bg-surface-container-low"
                  />
                </div>
                {fotosQuick.length > 1 && (
                  <div className="flex items-center gap-2 p-2.5 overflow-x-auto bg-white border-t border-surface-container-high">
                    {fotosQuick.slice(0, 6).map((src, i) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setFotoActivaIdx(i)}
                        className={`w-12 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition cursor-pointer ${
                          i === fotoActivaIdx ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Columna de info + acciones */}
              <div className="p-4 sm:p-5 flex flex-col justify-between overflow-y-auto max-h-[50dvh] sm:max-h-[85dvh]">
                <div>
                  {/* Tienda */}
                  <Link
                    href={storeHref}
                    className="inline-flex items-center gap-2 pr-10 group"
                  >
                    {vistaRapida.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={vistaRapida.logo} alt={vistaRapida.store} className="w-6 h-6 rounded-full object-cover border border-surface-container-highest" />
                    ) : (
                      <span className="w-6 h-6 rounded-full bg-surface-container-high flex items-center justify-center text-[10px] font-bold text-secondary">
                        {(vistaRapida.store || 'T').charAt(0)}
                      </span>
                    )}
                    <span className="text-xs font-bold uppercase tracking-wider text-secondary group-hover:text-primary transition truncate">
                      {vistaRapida.store}
                    </span>
                  </Link>

                  <h3 className="font-headline-sm font-extrabold text-lg sm:text-xl text-on-surface leading-snug mt-2">
                    {tituloQuick}
                  </h3>

                  <div className="flex items-baseline gap-2 mt-2">
                    <span className={`font-price-lg font-extrabold text-2xl ${vistaRapida.original ? 'text-red-600' : 'text-slate-900'}`}>
                      {vistaRapida.price}
                    </span>
                    {vistaRapida.original && (
                      <span className="text-sm text-secondary line-through">{vistaRapida.original}</span>
                    )}
                  </div>

                  {vistaRapida.description && (
                    <p className="font-body-md text-xs sm:text-[13px] text-secondary leading-relaxed mt-3 line-clamp-4">
                      {vistaRapida.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-surface-container-high space-y-2.5">
                  <div className="flex items-center gap-2">
                    {vistaRapida.priceRaw > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleAddToCartWithAnim({
                            name: tituloQuick,
                            price: vistaRapida.priceRaw,
                            img: fotoActual,
                          })
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-bold uppercase tracking-wider hover:brightness-105 active:scale-[0.98] transition cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[17px]">
                          {addedNow ? 'check' : 'add_shopping_cart'}
                        </span>
                        <span>{addedNow ? 'Agregado' : 'Agregar'}</span>
                      </button>
                    )}

                    {wspHref && (
                      <a
                        href={wspHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#16a34a] text-white text-xs font-bold uppercase tracking-wider hover:brightness-105 active:scale-[0.98] transition"
                      >
                        <span className="material-symbols-outlined text-[17px]">chat</span>
                        <span>WhatsApp</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleFavorite(vistaRapida)}
                      aria-label="Guardar en favoritos"
                      className={`w-10 h-10 shrink-0 rounded-xl border inline-flex items-center justify-center transition cursor-pointer ${
                        favQuick ? 'border-red-300 bg-red-50 text-red-600' : 'border-surface-container-highest text-secondary hover:text-on-surface'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[19px]" style={favQuick ? { fontVariationSettings: "'FILL' 1" } : undefined}>
                        favorite
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        const url = `${window.location.origin}${vistaRapida.href}`;
                        try {
                          if (navigator.share) {
                            await navigator.share({ title: tituloQuick, url });
                          } else {
                            await navigator.clipboard.writeText(url);
                            setCopiadoQuick(true);
                            setTimeout(() => setCopiadoQuick(false), 2000);
                          }
                        } catch { /* cancelado */ }
                      }}
                      aria-label="Compartir producto"
                      className="w-10 h-10 shrink-0 rounded-xl border border-surface-container-highest text-secondary hover:text-on-surface inline-flex items-center justify-center transition cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[19px]">{copiadoQuick ? 'check' : 'ios_share'}</span>
                    </button>
                  </div>

                  <Link
                    href={vistaRapida.href}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-surface-container-highest text-xs font-bold text-on-surface hover:bg-surface-container-low transition"
                  >
                    <span>Ver ficha completa en la tienda</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
