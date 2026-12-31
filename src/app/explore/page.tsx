"use client";

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import AppHeader from '@/components/AppHeader';
import { useCart } from '@/context/CartContext';

import { fetchCatalogo } from '@/lib/catalogo';
import { hrefTienda, hrefProducto, esFuera } from '@/lib/tiendaUrl';
import MarketSecciones from '@/components/MarketSecciones';
import MarketBannerSlider from '@/components/MarketBannerSlider';
import ServiciosContenido, { RUBROS_SERVICIOS } from '@/components/ServiciosContenido';
import DigitalizaNegocioBanner from '@/components/DigitalizaNegocioBanner';
import { useFavoritos } from '@/lib/useFavoritos';
import PedirCuentaModal from '@/components/PedirCuentaModal';
import { analizarBusqueda, evaluarCoincidencia, trackSearch } from '@/lib/busqueda';

// useSearchParams exige un Suspense a su alrededor al compilar.
export default function Explore() {
  return (
    <Suspense fallback={null}>
      <ExploreContenido />
    </Suspense>
  );
}

function ExploreContenido() {
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState('Todas');
  const [viewMode, setViewMode] = useState<'products' | 'stores'>('products');
  // La barra de arriba (Explorar | Tiendas | Servicios) manda: ?vista=servicios muestra Servicios; sin ?vista se ve el feed de siempre (Explorar).
  const searchParams = useSearchParams();
  const vista = searchParams.get('vista');
  const qRaw = searchParams.get('q') || '';
  const q = qRaw.trim().toLowerCase();
  const seccion: 'productos' | 'servicios' = vista === 'servicios' ? 'servicios' : 'productos';
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [catalogoCargado, setCatalogoCargado] = useState(false);
  const lastLoggedRef = useRef<string>('');
  const [showAllSubCategories, setShowAllSubCategories] = useState(false);

  const { addToCart, cartCount, setIsCartOpen } = useCart();
  const [addedItems, setAddedItems] = useState<Record<string, boolean>>({});
  const [activeSort, setActiveSort] = useState('Populares');
  const { esFavorito, alternar } = useFavoritos();
  const [pedirCuenta, setPedirCuenta] = useState(false);

  type StoreDataType = { name: string, slug: string, category: string, macroCat: string, time: string, delivery: string, logo: string, externalUrl?: string, products: { name: string, price: string, original?: string, img: string, status?: string }[] };
  const [storeData, setStoreData] = useState<StoreDataType[]>([]);


  useEffect(() => {
    const fetchRealData = async () => {
      // 1. Fetch dynamic stores
      const { stores: dbStoresData, products: dbProductsData } = await fetchCatalogo();

      const allStores: Record<string, any> = {};
      if (dbStoresData) {
        dbStoresData.forEach((s: any) => {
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
        Object.values(allStores).map((s: any) => {
          let macroCat = 'Mercado';
          const storeCategory = s.marketplaceCategory?.toLowerCase() || '';
          if (storeCategory.includes('moda') || storeCategory.includes('boutique')) macroCat = 'Moda';
          else if (storeCategory.includes('salud') || storeCategory.includes('belleza')) macroCat = 'Salud';
          else if (storeCategory.includes('restaurante') || storeCategory.includes('comida')) macroCat = 'Comida';
          else if (storeCategory.includes('servicio')) macroCat = 'Servicios';

          return {
            name: s.name,
            slug: s.slug,
            category: s.tagline || 'TIENDA OFICIAL',
            macroCat,
            time: '20-40 min',
            delivery: 'S/ 5.00',
            // Logo real, no la portada (una tienda sin foto propia mostraba
            // la generica de la plantilla como si fuera su logo).
            logo: s.logoImage || '',
            externalUrl: s.externalUrl,
            products: []
          };
        })
      );

      // 2. Fetch products
      const data = dbProductsData;
      if (data && data.length > 0) {
        const filteredData = data.filter((p: any) => allStores[p.store] !== undefined);
        const formattedProducts = filteredData.map((p: any) => {
          return {
            title: p.name,
            price: p.price > 0 ? `S/ ${p.price.toFixed(2)}` : 'Consultar',
            original: p.price_anterior > 0 ? `S/ ${Number(p.price_anterior).toFixed(2)}` : undefined,
            slug: p.store,
            image: p.image || 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80',
            status: p.status || 'Activo',
          }
        });

        setStoreData(prev => prev.map(s => {
          const sProducts = formattedProducts.filter(p => p.slug === s.slug).slice(0, 5);
          return {
            ...s,
            products: sProducts.length > 0
              ? sProducts.map(p => ({ name: p.title, price: p.price, original: p.original, img: p.image, status: p.status }))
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
          'Tecnología': [],
          'Hogar': [],
          'Servicios': []
        };

        // Clasifica mirando primero el producto (nombre y categoría) y solo después la tienda:
        // así una tienda de variedades no mete todo en la misma fila.
        const macroDeProducto = (nombre: string, categoria: string, catTienda: string, esServicio: boolean): string => {
          const t = `${nombre} ${categoria}`.toLowerCase();
          const tiene = (...ks: string[]) => ks.some((k) => t.includes(k));
          if (esServicio || catTienda.includes('servicio') || tiene('servicio')) return 'Servicios';
          if (tiene('reloj', 'ropa', 'vestido', 'blusa', 'polo', 'pantal', 'short', 'falda', 'camisa', 'camiseta', 'uniforme', 'buzo', 'casaca', 'zapat', 'zapatill', 'sandal', 'calzado', 'cartera', 'mochila', 'morral', 'bolso', 'lentes', 'collar', 'arete', 'anillo', 'pulsera', 'joya', 'accesorio', 'enteriz', 'conjunto', 'gorra', 'cinturon', 'cinturón')) return 'Moda';
          if (tiene('celular', 'audífono', 'audifono', 'cargador', 'cable', 'parlante', 'laptop', 'tablet', 'teclado', 'mouse', 'usb', 'cámara', 'camara', 'smart', 'bluetooth', 'tecnolog', 'electr', 'televis', 'rack', 'soporte', 'pedestal', ' tv')) return 'Tecnología';
          if (tiene('hogar', 'lavader', 'fregader', 'acero inox', 'decorac', 'lámpara', 'lampara', 'mueble', 'menaje', 'sábana', 'sabana', 'cortina', 'limpieza')) return 'Hogar';
          if (tiene('salud', 'medic', 'suplement', 'vitamin', 'cuidado', 'crema', 'shampoo', 'perfum', 'maquill', 'belleza', 'uñas', 'unas')) return 'Salud';
          if (tiene('cerveza', 'licor', 'vino', 'pisco', 'cóctel', 'coctel', 'gaseosa', 'jugo', 'bebida', 'café', 'cafe', 'refresco')) return 'Bebidas';
          if (tiene('helad', 'sundae', 'gelato', 'barquillo', 'pollo', 'pizza', 'hamburg', 'menú', 'menu', 'almuerzo', 'desayuno', 'combo', 'comida', 'cocina', 'plato', 'sandwich', 'sándwich', 'postre', 'torta', 'ceviche', 'juane')) return 'Comida';
          if (tiene('fruta', 'verdura', 'carne', 'lácteo', 'lacteo', 'huevo', 'abarrote', 'condimento', 'especia', 'mercado')) return 'Mercado';
          // Sin pistas en el producto: manda la categoría de la tienda
          if (catTienda.includes('moda') || catTienda.includes('boutique')) return 'Moda';
          if (catTienda.includes('salud') || catTienda.includes('belleza')) return 'Salud';
          if (catTienda.includes('restaurante') || catTienda.includes('comida')) return 'Comida';
          if (catTienda.includes('tecnolog')) return 'Tecnología';
          if (catTienda.includes('hogar')) return 'Hogar';
          return 'Mercado';
        };

        const todosLosItems: any[] = [];
        filteredData.forEach((p: any) => {
          const storeDef = allStores[p.store];
          const storeCategory = storeDef?.marketplaceCategory?.toLowerCase() || '';
          const macroCat = macroDeProducto(p.name || '', p.category || '', storeCategory, p.es_servicio === true);
          const enOferta = p.price_anterior > 0 && p.price_anterior > p.price;

          const item = {
            id: p.id,
            name: p.name,
            price: p.price > 0 ? `S/ ${p.price.toFixed(2)}` : 'Consultar',
            priceNum: p.price,
            original: p.price_anterior > 0 ? `S/ ${Number(p.price_anterior).toFixed(2)}` : undefined,
            badge: p.es_servicio === true && !enOferta && !p.es_combo ? 'Servicio' : p.es_combo === true ? 'Combo' : enOferta ? 'Oferta' : 'Nuevo',
            img: p.image || 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80',
            status: p.status || 'Activo',
            store: storeDef?.name || p.store,
            logo: storeDef?.logoImage || '',
            whatsapp: storeDef?.whatsapp || '',
            slug: p.store,
            externalUrl: storeDef?.externalUrl,
            category: p.category || macroCat,
          };
          todosLosItems.push(item);
          newSectionsProducts[macroCat].push(item);
          // Las ofertas también salen en la fila de Promos
          if ((enOferta || p.es_combo === true) && macroCat !== 'Combos & Promos') newSectionsProducts['Combos & Promos'].push(item);
        });
        setAllProducts(todosLosItems);

        // Mezcla para que cada fila se vea variada: se baraja y se intercalan las tiendas
        // (una de cada una por vuelta) para no ver 12 productos seguidos de la misma tienda.
        const barajar = <T,>(arr: T[]): T[] => {
          const a = [...arr];
          for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
          }
          return a;
        };
        const intercalar = (arr: any[]): any[] => {
          const porTienda = new Map<string, any[]>();
          barajar(arr).forEach((it) => {
            const k = it.slug || it.store || '';
            if (!porTienda.has(k)) porTienda.set(k, []);
            porTienda.get(k)!.push(it);
          });
          const colas = barajar(Array.from(porTienda.values()));
          const salida: any[] = [];
          while (colas.some((c) => c.length > 0)) {
            colas.forEach((c) => { const x = c.shift(); if (x) salida.push(x); });
          }
          return salida;
        };

        // Filas mixtas: productos variados de todas las categorías y tiendas (sin servicios ni promos)
        const todos = Object.keys(newSectionsProducts)
          .filter((k) => k !== 'Combos & Promos' && k !== 'Servicios')
          .flatMap((k) => newSectionsProducts[k]);
        const mezcla = intercalar(todos);
        const cortes = [0, 14, 28];
        const filasMixtas: Record<string, any[]> = {
          'Para ti': mezcla.slice(cortes[0], cortes[1]),
          'Descubre más': mezcla.slice(cortes[1], cortes[2]),
          'Variedad del día': mezcla.slice(cortes[2], cortes[2] + 14),
        };
        // Cada categoría también sale mezclada entre tiendas
        Object.keys(newSectionsProducts).forEach((k) => { newSectionsProducts[k] = intercalar(newSectionsProducts[k]); });
        Object.keys(filasMixtas).forEach((k) => {
          if (k === 'Para ti' ? filasMixtas[k].length > 0 : filasMixtas[k].length >= 4) {
            newSectionsProducts[k] = filasMixtas[k];
          }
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
                if (catId === 'Tecnología') title = 'Tecnología 🎧';
                if (catId === 'Hogar') title = 'Hogar y Decoración 🏠';
                if (catId === 'Para ti') title = 'Productos para ti 🎁';
                if (catId === 'Descubre más') title = 'Descubre más ✨';
                if (catId === 'Variedad del día') title = 'Variedad del día 🛍️';

                updated.push({
                  id: catId,
                  title: title,
                  products: products
                });
              }
            }
          });
          // Categorías: primero las que más productos tienen. Las filas mixtas se reparten entre ellas
          // (Para ti arriba del todo) para que el feed se sienta variado de punta a punta.
          const mixtas = ['Para ti', 'Descubre más', 'Variedad del día'];
          // Promos y Combos va fija arriba (primera fila del feed): es lo que más mueve a comprar.
          const promos = updated.find((x) => x.id === 'Combos & Promos');
          const porCategoria = updated.filter((x) => !mixtas.includes(x.id) && x.id !== 'Combos & Promos').sort((x, y) => y.products.length - x.products.length);
          const filasM = mixtas.map((id) => updated.find((x) => x.id === id)).filter(Boolean) as typeof updated;
          const salida: typeof updated = [];
          const posiciones = [1, 4, 6];
          let iCat = 0, iMix = 0;
          for (let pos = 0; iCat < porCategoria.length || iMix < filasM.length; pos++) {
            if (pos === 0 && promos) { salida.push(promos); continue; }
            if (iMix < filasM.length && (posiciones.includes(pos) || iCat >= porCategoria.length)) salida.push(filasM[iMix++]);
            else salida.push(porCategoria[iCat++]);
          }
          if (promos && !salida.includes(promos)) salida.push(promos);
          return salida;
        });
      }
      setCatalogoCargado(true);
    };
    fetchRealData();
  }, []);

  // Favoritos ligados a la cuenta: sin sesión se abre un aviso para entrar / crear cuenta (sin salir de la página)
  const toggleFavorito = (e: React.MouseEvent, p: any) => {
    e.preventDefault();
    e.stopPropagation();
    if (!p.id) return;
    const ok = alternar({ store: p.slug, id: p.id, name: p.name, price: p.priceNum, image: p.img });
    if (!ok) setPedirCuenta(true);
  };

  const handleAddToCartWithAnim = (product: any) => {
    addToCart(product);

    // Trigger micro-animation
    setAddedItems(prev => ({ ...prev, [product.name]: true }));
    setTimeout(() => {
      setAddedItems(prev => ({ ...prev, [product.name]: false }));
    }, 1000);
  };

  const macroCategories = [
    { id: 'Todas', name: 'Descubrir', icon: 'explore' },
    { id: 'Combos & Promos', name: 'Promos y Combos', icon: 'loyalty' },
    { id: 'Comida', name: 'Comida', icon: 'restaurant' },
    { id: 'Bebidas', name: 'Bebidas', icon: 'local_bar' },
    { id: 'Mercado', name: 'Mercado', icon: 'storefront' },
    { id: 'Salud', name: 'Salud', icon: 'medical_services' },
    { id: 'Moda', name: 'Moda', icon: 'apparel' },
    { id: 'Tecnología', name: 'Tecnología', icon: 'headphones' },
    { id: 'Hogar', name: 'Hogar', icon: 'chair' },
    { id: 'Servicios', name: 'Servicios', icon: 'handyman' },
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
    'Tecnología': [
      { name: 'Audífonos', icon: 'headphones' },
      { name: 'Cargadores', icon: 'battery_charging_full' },
      { name: 'Celulares', icon: 'smartphone' },
    ],
    'Hogar': [
      { name: 'Decoración', icon: 'chair' },
      { name: 'Cocina', icon: 'kitchen' },
      { name: 'Limpieza', icon: 'cleaning_services' },
    ],
    'Servicios': [
      { name: 'Limpieza', icon: 'cleaning_services' },
      { name: 'Reparación', icon: 'build' },
      { name: 'Delivery', icon: 'delivery_dining' },
    ],
  };

  const currentSubCategories: { name: string; icon: string; href?: string }[] = activeCategory === 'Todas'
    ? Object.values(subCategories).flat()
    : subCategories[activeCategory] || [];

  type SectionType = { id: string, title: string, link?: string, products: { id?: string, slug?: string, priceNum?: number, name: string, price: string, original?: string, badge?: string, img: string, status?: string, store?: string, logo?: string }[] };
  // Sin productos de muestra: cada sección se llena con lo que hay en la base y la que queda vacía no se muestra.
  const [sections, setSections] = useState<SectionType[]>([
    { id: 'Combos & Promos', title: 'Promociones 🏷️', link: '/promotions', products: [] },
    { id: 'Comida', title: 'Comida Destacada 🍱', products: [] },
    { id: 'Bebidas', title: 'Bebidas & Piqueos 🥤', products: [] },
    { id: 'Mercado', title: 'Mercado Fresco 🥬', products: [] },
  ]);

  const busquedaAnalizada = useMemo(() => analizarBusqueda(qRaw), [qRaw]);

  const productosEvaluados = useMemo(() => {
    if (!q) return [];
    return allProducts
      .map((p) => {
        const ev = evaluarCoincidencia(busquedaAnalizada, {
          name: p.name,
          store: p.store,
          category: p.category,
          badge: p.badge,
        });
        return { item: p, ...ev };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
  }, [q, allProducts, busquedaAnalizada]);

  const productosFiltrados = useMemo(
    () => productosEvaluados.map((x) => x.item),
    [productosEvaluados]
  );

  const tiendasEvaluadas = useMemo(() => {
    if (!q) return [];
    return storeData
      .map((s) => {
        const ev = evaluarCoincidencia(busquedaAnalizada, {
          name: s.name,
          category: s.category,
          extra: `${s.macroCat} ${(s.products || []).map((p) => p.name).join(' ')}`,
        });
        return { item: s, ...ev };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
  }, [q, storeData, busquedaAnalizada]);

  const tiendasFiltradas = useMemo(
    () => tiendasEvaluadas.map((x) => x.item),
    [tiendasEvaluadas]
  );

  // Registrar búsquedas (exitosas, aproximadas y fallidas) una sola vez cuando el catálogo ya cargó.
  useEffect(() => {
    if (!catalogoCargado || !q || qRaw.trim().length < 2) return;
    const total = productosEvaluados.length + tiendasEvaluadas.length;
    const exactCount =
      productosEvaluados.filter((x) => x.exactMatch).length +
      tiendasEvaluadas.filter((x) => x.exactMatch).length;
    const directCount =
      productosEvaluados.filter((x) => x.directMatch).length +
      tiendasEvaluadas.filter((x) => x.directMatch).length;
    const synonymOnlyCount = total - directCount;
    const matchQuality =
      total === 0
        ? 'none'
        : exactCount > 0
          ? 'exact'
          : directCount > 0
            ? 'partial'
            : 'synonym_only';

    const key = `${busquedaAnalizada.norm}|${total}|${exactCount}|${vista || 'explore'}`;
    if (lastLoggedRef.current === key) return;
    lastLoggedRef.current = key;

    trackSearch({
      query: qRaw,
      resultsCount: total,
      productsCount: productosEvaluados.length,
      storesCount: tiendasEvaluadas.length,
      categoriaDetectada: busquedaAnalizada.categoriaDetectada,
      origen: vista ? `/explore?vista=${vista}` : '/explore',
      metadata: {
        expandedCount: busquedaAnalizada.expandedTerms.length,
        grupos: busquedaAnalizada.matchedGroups.map((g) => g.id),
        exactCount,
        directCount,
        synonymOnlyCount,
        matchQuality,
      },
    });
  }, [catalogoCargado, q, qRaw, vista, busquedaAnalizada, productosEvaluados, tiendasEvaluadas]);

  const heroConPanelDerecho = !q && seccion !== 'servicios' && activeCategory === 'Todas';

  return (
    <>
      <PedirCuentaModal abierto={pedirCuenta} onCerrar={() => setPedirCuenta(false)} motivo="guardar tus favoritos" volverA="/explore" />
      <AppHeader
        cartCount={cartCount}
        onCartClick={() => setIsCartOpen(true)}
      />

      <div className={heroConPanelDerecho ? 'lg:hidden' : ''}>
        <MarketSecciones />
      </div>

      {seccion === 'productos' && activeCategory !== 'Todas' && !q && <MarketBannerSlider />}

      {q ? (
        <main className="max-w-[1440px] mx-auto px-container-margin w-full pt-6 pb-16 flex flex-col gap-8">
          {/* Encabezado con conteo y botón para limpiar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-container-highest pb-4">
            <div>
              <h1 className="font-headline-md text-xl sm:text-2xl text-on-surface font-black">
                Resultados para <span className="text-primary font-black">“{qRaw}”</span>
              </h1>
              <p className="text-xs text-secondary mt-1">
                {productosFiltrados.length} {productosFiltrados.length === 1 ? 'producto encontrado' : 'productos encontrados'}
                {tiendasFiltradas.length > 0 && ` · ${tiendasFiltradas.length} ${tiendasFiltradas.length === 1 ? 'tienda' : 'tiendas'}`}
              </p>
              {busquedaAnalizada.categoriaDetectada && (
                <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-bold">
                  <span className="material-symbols-outlined text-[14px]">auto_awesome</span>
                  Intención detectada: {busquedaAnalizada.categoriaDetectada}
                </div>
              )}
            </div>
            <Link
              href={vista ? `/explore?vista=${vista}` : '/explore'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container border border-surface-container-highest text-xs font-bold text-secondary hover:text-on-surface hover:border-primary transition-all self-start sm:self-auto"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
              Limpiar búsqueda
            </Link>
          </div>

          {/* Tiendas que coinciden */}
          {tiendasFiltradas.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-headline-sm text-sm uppercase tracking-wider text-secondary font-bold">
                Tiendas
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {tiendasFiltradas.map((store) => (
                  <Link
                    key={store.slug}
                    href={hrefTienda(store.slug, store.externalUrl)}
                    target={esFuera(hrefTienda(store.slug, store.externalUrl)) ? '_blank' : undefined}
                    rel={esFuera(hrefTienda(store.slug, store.externalUrl)) ? 'noopener' : undefined}
                    className="flex items-center gap-3 p-3.5 bg-white rounded-2xl border border-surface-container-highest shadow-xs hover:border-primary hover:shadow-md transition-all group"
                  >
                    <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-surface-container-highest bg-surface-container-low flex items-center justify-center">
                      {store.logo ? (
                        <img src={store.logo} className="w-full h-full object-cover" alt={store.name} />
                      ) : (
                        <span className="text-secondary font-headline-sm text-base font-bold">{store.name?.charAt(0)}</span>
                      )}
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="font-headline-sm text-sm font-bold text-on-surface group-hover:text-primary transition-colors truncate">
                        {store.name}
                      </span>
                      <span className="text-[11px] text-secondary truncate mt-0.5">
                        {store.category}
                      </span>
                    </div>
                    <span className="material-symbols-outlined text-secondary group-hover:text-primary transition-colors text-[20px]">
                      chevron_right
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Productos que coinciden */}
          {productosFiltrados.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-headline-sm text-sm uppercase tracking-wider text-secondary font-bold">
                Productos
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 lg:gap-4">
                {productosFiltrados.map((p, idx) => {
                  const href = p.id ? hrefProducto(p.slug, p.externalUrl, String(p.id)) : hrefTienda(p.slug, p.externalUrl);
                  return (
                    <Link
                      key={`${p.name}-${idx}`}
                      href={href}
                      target={esFuera(href) ? '_blank' : undefined}
                      rel={esFuera(href) ? 'noopener' : undefined}
                      className="bg-white rounded-2xl shadow-[0_15px_15px_rgba(0,0,0,0.04)] overflow-hidden flex flex-col border border-surface-container-highest hover:border-primary hover:shadow-md transition-all group"
                    >
                      <div className="relative aspect-square overflow-hidden bg-surface-container-low">
                        <img className={`w-full h-full object-cover ${p.status === 'Agotado' ? 'grayscale opacity-60' : ''}`} src={p.img} alt={p.name} />
                        <div className="absolute top-2 left-2 bg-[#dc3225] text-white text-[10px] font-black px-2 py-0.5 rounded-lg">{p.badge}</div>
                        <button
                          type="button"
                          onClick={(e) => toggleFavorito(e, p)}
                          aria-label={esFavorito(p.slug, p.id) ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                          className="absolute top-2 right-2 w-8 h-8 bg-white/85 backdrop-blur rounded-full flex items-center justify-center shadow-sm active:scale-90 transition-transform z-10"
                        >
                          <span className="material-symbols-outlined text-[18px]" style={{ color: esFavorito(p.slug, p.id) ? '#dc2626' : undefined, fontVariationSettings: esFavorito(p.slug, p.id) ? "'FILL' 1" : "'FILL' 0" }}>favorite</span>
                        </button>
                        {p.store && (
                          <div className="absolute bottom-2 left-2 bg-white/95 backdrop-blur-sm shadow-sm rounded-lg px-2 py-1 flex items-center gap-1 border border-surface-container-highest">
                            {p.logo ? (
                              <img loading="lazy" decoding="async" alt={p.store} className="w-3.5 h-3.5 rounded-full object-cover" src={p.logo} />
                            ) : (
                              <span className="w-3.5 h-3.5 rounded-full bg-surface-container-highest flex items-center justify-center text-[7px] font-bold text-secondary shrink-0">{p.store.charAt(0)}</span>
                            )}
                            <span className="text-[9px] font-label-md text-on-surface uppercase truncate max-w-[65px]">{p.store}</span>
                          </div>
                        )}
                        {p.status === 'Agotado' && (
                          <div className="absolute inset-0 bg-white/40 flex items-center justify-center backdrop-blur-[1px]">
                            <span className="bg-black/85 text-white text-[10px] font-black px-2 py-0.5 rounded-full tracking-wider uppercase shadow-md">Agotado</span>
                          </div>
                        )}
                      </div>
                      <div className="p-3 flex flex-col flex-1 justify-between">
                        <div>
                          <h4 className={`font-headline-sm text-sm line-clamp-2 ${p.status === 'Agotado' ? 'text-secondary/50' : 'text-on-surface'}`}>{p.name}</h4>
                          {p.original && <span className="text-secondary text-[11px] line-through">{p.original}</span>}
                        </div>
                        <div className="flex items-center justify-between pt-2 mt-auto">
                          <span className={`font-price-lg ${p.original ? 'text-red-600' : 'text-slate-900'} text-base font-bold ${p.status === 'Agotado' ? 'text-secondary/50' : ''}`}>{p.price}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* Sin resultados */}
          {productosFiltrados.length === 0 && tiendasFiltradas.length === 0 && (
            <div className="text-center py-20 flex flex-col items-center justify-center max-w-md mx-auto">
              <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center text-secondary mb-4">
                <span className="material-symbols-outlined text-3xl">search_off</span>
              </div>
              <h2 className="font-headline-sm text-lg text-on-surface font-bold">
                No encontramos resultados para “{qRaw}”
              </h2>
              <p className="text-xs text-secondary mt-1.5 leading-relaxed">
                Registramos tu búsqueda para sumar más negocios y servicios en Pucallpa. Prueba también buscando por palabras clave como <span className="font-semibold text-on-surface">masajes, spa, comida, regalos, ropa, celular</span>.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
                {['Comida', 'Regalos', 'Belleza', 'Salud', 'Moda', 'Servicios'].map((sug) => (
                  <Link
                    key={sug}
                    href={`/explore?q=${encodeURIComponent(sug)}`}
                    className="px-3 py-1.5 rounded-full bg-surface-container border border-surface-container-highest text-xs font-semibold text-on-surface hover:border-primary hover:text-primary transition-all"
                  >
                    {sug}
                  </Link>
                ))}
              </div>
              <Link
                href="/explore"
                className="mt-6 px-5 py-2.5 bg-primary text-white rounded-full text-xs font-bold shadow-sm active:scale-95 transition-all hover:opacity-90"
              >
                Volver a Explorar Market
              </Link>
            </div>
          )}
        </main>
      ) : seccion === 'servicios' ? (
        <main className="max-w-[1440px] mx-auto px-container-margin w-full pt-6 pb-12">
          <ServiciosContenido />
        </main>
      ) : (
        <main className={`max-w-[1440px] mx-auto px-container-margin lg:px-6 w-full pt-4 lg:pt-5 flex flex-col gap-6 lg:gap-12 pb-12 ${activeCategory === 'Todas' ? 'lg:grid lg:grid-cols-2 lg:gap-x-6 lg:gap-y-12 lg:*:col-span-2' : ''}`}>

          {/* Escritorio: el banner ocupa la mitad izquierda y las pestañas + buscador + botones la derecha. En celular va arriba, a todo el ancho. */}
          {activeCategory === 'Todas' && <MarketBannerSlider embebido />}

          {/* Adaptive Macro-Categories Selector */}
          <section className="flex flex-col gap-3 transition-all duration-500 lg:min-w-0 lg:[[data-banner]+&]:col-span-1 lg:justify-start lg:gap-4">
            {activeCategory === 'Todas' && (
              <div className="hidden lg:block">
                <MarketSecciones embebido />
              </div>
            )}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center px-1">
                <h2 className="font-headline-sm text-sm text-on-surface">{activeCategory === 'Todas' ? 'Secciones' : 'Categorías'}</h2>
                <div className="flex items-center gap-3 shrink-0">
                  {activeCategory !== 'Todas' && (
                    <Link
                      href="/pension"
                      className="flex items-center gap-1.5 rounded-full pl-1.5 pr-3 py-1 shadow-sm active:scale-95 transition-transform"
                      style={{ background: '#0f3d24' }}
                    >
                      <span className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: '#e7b84b' }}>
                        <span className="material-symbols-outlined text-[15px]" style={{ color: '#0f3d24', fontVariationSettings: "'FILL' 1" }}>lunch_dining</span>
                      </span>
                      <span className="font-label-md text-[12px] font-bold" style={{ color: '#f4e7d3' }}>Pensión</span>
                    </Link>
                  )}
                  {viewMode === 'stores' ? (
                    <button
                      onClick={() => { setViewMode('products'); setActiveCategory('Todas'); }}
                      className="text-primary text-[11px] font-label-md font-bold active:scale-90"
                    >
                      Volver a Productos
                    </button>
                  ) : activeCategory !== 'Todas' ? (
                    <button
                      onClick={() => setActiveCategory('Todas')}
                      className="text-primary text-[11px] font-label-md font-bold active:scale-90"
                    >
                      Restablecer
                    </button>
                  ) : null}
                </div>
              </div>

              {activeCategory === 'Todas' ? (
                /* Fila de atajos: Comprar lleva a Market, Promociones a /promotions, Servicios a su pestaña y Pensión a /pension. */
                <div className="grid grid-cols-4 gap-2 transition-all duration-500 lg:grid-cols-3 lg:gap-2.5">
                  {([
                    { href: '/market', nombre: 'Comprar', sub: 'Catálogos y rubros', icon: 'shopping_bag', pill: 'lg:bg-red-50 lg:text-primary' },
                    { href: '/promotions', nombre: 'Promociones', sub: 'Combos y ofertas', icon: 'loyalty', pill: 'lg:bg-amber-50 lg:text-amber-600' },
                    { href: '/market?tipo=servicios', nombre: 'Servicios', sub: 'Salud, técnicos y más', icon: 'handyman', pill: 'lg:bg-slate-100 lg:text-slate-700' },
                  ] as const).map((g) => (
                    <Link
                      key={g.nombre}
                      href={g.href}
                      className="group flex flex-col items-center lg:items-start justify-center lg:justify-between gap-1 lg:gap-2 py-2.5 px-1.5 lg:p-3.5 rounded-xl lg:rounded-2xl shadow-xs hover:shadow-md active:scale-95 lg:hover:-translate-y-0.5 transition-all bg-white border border-surface-container-highest hover:border-primary/40 text-secondary"
                    >
                      <div className="lg:w-full lg:flex lg:items-center lg:justify-between">
                        <span className={`lg:w-9 lg:h-9 lg:rounded-xl lg:flex lg:items-center lg:justify-center transition-colors ${g.pill}`}>
                          <span className="material-symbols-outlined text-xl lg:text-[20px] text-primary lg:text-current">{g.icon}</span>
                        </span>
                        <span className="hidden lg:inline-flex material-symbols-outlined text-[15px] text-secondary/40 group-hover:text-primary group-hover:translate-x-0.5 transition-all">
                          arrow_forward
                        </span>
                      </div>
                      <div className="text-center lg:text-left">
                        <span className="block font-label-md font-bold text-[10px] lg:text-[13px] leading-tight text-secondary lg:text-on-surface group-hover:text-primary transition-colors">{g.nombre}</span>
                        <span className="hidden lg:block text-[11px] text-secondary/80 leading-snug mt-0.5">{g.sub}</span>
                      </div>
                    </Link>
                  ))}
                  {/* Pensión de almuerzos: destacada, ocupa toda la fila inferior en escritorio. */}
                  <Link
                    href="/pension"
                    className="group relative overflow-hidden flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-1 lg:gap-3 py-2.5 px-1.5 lg:px-4 lg:py-3.5 rounded-xl lg:rounded-2xl shadow-sm hover:shadow-md active:scale-95 lg:hover:-translate-y-0.5 transition-all lg:col-span-3 bg-gradient-to-br from-[#0f3d24] to-[#165734]"
                  >
                    <div className="hidden lg:block absolute -right-8 -bottom-8 w-24 h-24 rounded-full bg-white/5 pointer-events-none" aria-hidden />
                    <div className="flex flex-col lg:flex-row items-center gap-1 lg:gap-3 relative z-10">
                      <span className="lg:w-10 lg:h-10 lg:rounded-xl lg:bg-[#e7b84b]/15 lg:border lg:border-[#e7b84b]/30 lg:flex lg:items-center lg:justify-center shrink-0">
                        <span className="material-symbols-outlined text-xl lg:text-[22px]" style={{ color: '#e7b84b', fontVariationSettings: "'FILL' 1" }}>lunch_dining</span>
                      </span>
                      <div className="text-center lg:text-left">
                        <span className="block font-label-md text-[10px] lg:text-sm leading-tight font-bold" style={{ color: '#f4e7d3' }}>Pensión</span>
                        <span className="hidden lg:block text-[11px] leading-snug mt-0.5" style={{ color: 'rgba(244, 231, 211, 0.78)' }}>
                          Menús diarios y almuerzos semanales
                        </span>
                      </div>
                    </div>
                    <span className="hidden lg:inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 relative z-10 transition-transform group-hover:scale-105" style={{ background: '#e7b84b', color: '#0f3d24' }}>
                      <span>Ver menús</span>
                      <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                    </span>
                  </Link>
                </div>
              ) : (
                <div className={`
            transition-all duration-500 ease-in-out
            ${activeCategory === 'Todas'
                    ? 'grid grid-cols-4 gap-2'
                    : 'flex gap-3 overflow-x-auto hide-scrollbar pb-1.5'
                  }`}
                  style={{ scrollbarWidth: 'none' }}
                >
                  {macroCategories.map((cat) => {
                    const isActive = activeCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        onClick={() => {
                          // Promos no es un filtro: entra a su propia página (/promotions)
                          if (cat.id === 'Combos & Promos') { router.push('/promotions'); return; }
                          setActiveCategory(cat.id);
                          setShowAllSubCategories(false);
                        }}
                        className={`
                    flex transition-all duration-300 active:scale-95 shrink-0
                    ${activeCategory === 'Todas'
                            ? 'flex-col items-center justify-center gap-1 py-2 px-1.5 rounded-xl shadow-sm hover:shadow-md'
                            : 'flex-row items-center gap-1.5 px-4 py-1.5 rounded-full shadow-sm'
                          }
                    ${isActive
                            ? 'bg-primary text-white border-primary shadow-md'
                            : cat.id === 'Combos & Promos'
                              ? 'bg-primary-fixed border border-primary/25 text-primary'
                              : 'bg-white border border-surface-container-highest text-secondary'
                          }
                  `}
                      >
                        <div className={isActive ? 'text-white' : 'text-primary'}>
                          <span className={`material-symbols-outlined shrink-0 transition-all ${activeCategory === 'Todas' ? 'text-xl' : 'text-[18px]'
                            }`}>
                            {cat.icon}
                          </span>
                        </div>
                        <span className={`font-label-md transition-all ${activeCategory === 'Todas' ? 'text-[10px] text-center leading-tight' : 'text-[11px] whitespace-nowrap'
                          } ${isActive ? 'text-white' : 'text-secondary'}`}>
                          {cat.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Specific Sub-Categories (Filtered) */}
          {/* Los círculos de subcategorías solo salen cuando hay una categoría elegida; con «Todo» estorban (viven en Tiendas). */}
          {viewMode === 'products' && activeCategory !== 'Todas' && (
            <section className="hide-scrollbar overflow-x-auto flex gap-4 items-start">
              <div
                className={`py-1 ${showAllSubCategories ? 'flex flex-wrap gap-x-3 gap-y-2.5 justify-start w-full' : 'flex gap-3.5 items-center'}`}
                style={{ scrollbarWidth: 'none' }}
              >
                <div
                  onClick={() => setShowAllSubCategories(!showAllSubCategories)}
                  className="flex flex-col items-center gap-1 shrink-0 group cursor-pointer active:scale-90 transition-transform"
                >
                  <div className="w-14 h-14 rounded-full bg-primary-fixed flex items-center justify-center text-primary shadow-sm">
                    <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
                      {showAllSubCategories ? 'unfold_less' : 'unfold_more'}
                    </span>
                  </div>
                  <span className="text-primary font-label-md text-[10px] text-center leading-tight mt-0.5">
                    {showAllSubCategories ? 'Ver menos' : 'Ver todo'}
                  </span>
                </div>

                {currentSubCategories.map((sub, index) => {
                  const Item: any = sub.href ? Link : 'div';
                  return (
                    <Item key={index} {...(sub.href ? { href: sub.href } : {})} className="flex flex-col items-center gap-1 shrink-0 group cursor-pointer active:scale-90 transition-transform">
                      <div className="w-14 h-14 rounded-full bg-white border border-surface-container-highest flex items-center justify-center text-on-surface shadow-sm group-hover:border-primary group-hover:shadow-md transition-all">
                        <span className="material-symbols-outlined text-[22px]">
                          {sub.icon}
                        </span>
                      </div>
                      <span className="text-secondary font-label-md text-[10px] text-center leading-tight mt-0.5">{sub.name}</span>
                    </Item>
                  );
                })}
              </div>
            </section>
          )}

          {/* Discovery Mode (Todas) or Listing Mode (Specific Category) */}
          {activeCategory === 'Todas' && viewMode === 'products' ? (() => {
            const paraTiSection = sections.find((s) => s.id === 'Para ti' && s.products.length > 0);
            const serviciosSection = sections.find((s) => s.id === 'Servicios' && s.products.length > 0);
            const restoSections = sections.filter(
              (s) => s.id !== 'Para ti' && s.id !== 'Servicios' && s.products.length > 0,
            );

            const renderCarruselSeccion = (section: SectionType, hrefTodo?: string) => (
              <section key={section.id} className="flex flex-col gap-3">
                <div className="flex justify-between items-end mb-1">
                  <h3 className="font-headline-md text-on-surface">{section.title}</h3>
                  <Link
                    href={hrefTodo || `/market?cat=${encodeURIComponent(section.id)}`}
                    className="text-primary font-label-md text-sm bg-primary-fixed px-3 py-1 rounded-full active:scale-95 transition-all"
                  >
                    Ver todo
                  </Link>
                </div>
                <div className="flex gap-3 overflow-x-auto hide-scrollbar -mx-container-margin px-container-margin pb-3 snap-x scroll-pl-container-margin lg:scroll-pl-0" style={{ scrollbarWidth: 'none' }}>
                  {section.products.slice(0, 12).map((p: any, idx) => {
                    const href = p.id ? hrefProducto(p.slug, p.externalUrl, String(p.id)) : hrefTienda(p.slug, p.externalUrl);
                    return (
                      <Link
                        key={idx}
                        href={href}
                        target={esFuera(href) ? '_blank' : undefined}
                        rel={esFuera(href) ? 'noopener' : undefined}
                        className="min-w-[160px] w-[160px] bg-white rounded-2xl shadow-[0_15px_15px_rgba(0,0,0,0.04)] overflow-hidden flex flex-col border border-surface-container-highest snap-start"
                      >
                        <div className="relative aspect-square overflow-hidden bg-surface-container-low">
                          <img className={`w-full h-full object-cover ${p.status === 'Agotado' ? 'grayscale opacity-60' : ''}`} src={p.img} alt={p.name} />
                          <div className="absolute top-2 left-2 bg-[#dc3225] text-white text-[10px] font-black px-2 py-0.5 rounded-lg">{p.badge}</div>
                          <button
                            type="button"
                            onClick={(e) => toggleFavorito(e, p)}
                            aria-label={esFavorito(p.slug, p.id) ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                            className="absolute top-2 right-2 w-8 h-8 bg-white/85 backdrop-blur rounded-full flex items-center justify-center shadow-sm active:scale-90 transition-transform z-10"
                          >
                            <span className="material-symbols-outlined text-[18px]" style={{ color: esFavorito(p.slug, p.id) ? '#dc2626' : undefined, fontVariationSettings: esFavorito(p.slug, p.id) ? "'FILL' 1" : "'FILL' 0" }}>favorite</span>
                          </button>
                          {p.store && (
                            <div className="absolute bottom-2 left-2 bg-white/95 backdrop-blur-sm shadow-sm rounded-lg px-2 py-1 flex items-center gap-1 border border-surface-container-highest">
                              {p.logo ? (
                                <img loading="lazy" decoding="async" alt={p.store} className="w-3.5 h-3.5 rounded-full object-cover" src={p.logo} />
                              ) : (
                                <span className="w-3.5 h-3.5 rounded-full bg-surface-container-highest flex items-center justify-center text-[7px] font-bold text-secondary shrink-0">{p.store.charAt(0)}</span>
                              )}
                              <span className="text-[9px] font-label-md text-on-surface uppercase truncate max-w-[65px]">{p.store}</span>
                            </div>
                          )}
                          {p.status === 'Agotado' && (
                            <div className="absolute inset-0 bg-white/40 flex items-center justify-center backdrop-blur-[1px]">
                              <span className="bg-black/85 text-white text-[10px] font-black px-2 py-0.5 rounded-full tracking-wider uppercase shadow-md">Agotado</span>
                            </div>
                          )}
                        </div>
                        <div className="p-3 flex flex-col flex-1 justify-between">
                          <div>
                            <h4 className={`font-headline-sm text-sm line-clamp-1 ${p.status === 'Agotado' ? 'text-secondary/50' : 'text-on-surface'}`}>{p.name}</h4>
                          </div>
                          <div className="flex items-center mt-2">
                            <span className={`font-price-lg ${p.original ? 'text-red-600' : 'text-slate-900'} font-bold text-sm ${p.status === 'Agotado' ? 'text-secondary/50' : ''}`}>{p.price}{p.original && <span className="ml-1.5 text-[11px] font-normal text-secondary line-through">{p.original}</span>}</span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            );

            const serviciosBloque = serviciosSection ? (
              renderCarruselSeccion(serviciosSection, '/market?tipo=servicios')
            ) : (
              <section className="flex flex-col gap-3">
                <div className="flex justify-between items-end mb-1">
                  <h3 className="font-headline-md text-on-surface">Servicios 🛠️</h3>
                  <Link
                    href="/market?tipo=servicios"
                    className="text-primary font-label-md text-sm bg-primary-fixed px-3 py-1 rounded-full active:scale-95 transition-all"
                  >
                    Ver todo
                  </Link>
                </div>
                <div className="flex gap-3 overflow-x-auto hide-scrollbar -mx-container-margin px-container-margin pb-3 snap-x scroll-pl-container-margin lg:scroll-pl-0" style={{ scrollbarWidth: 'none' }}>
                  {RUBROS_SERVICIOS.map((r) => (
                    <Link
                      key={r.nombre}
                      href="/market?tipo=servicios"
                      className="min-w-[175px] w-[175px] bg-white rounded-2xl p-3.5 shadow-[0_15px_15px_rgba(0,0,0,0.04)] border border-surface-container-highest snap-start flex flex-col gap-2.5 hover:border-primary/30 active:scale-[0.98] transition-all"
                    >
                      <div className="w-10 h-10 rounded-xl bg-primary-fixed flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-primary text-[20px]">{r.icon}</span>
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-headline-sm text-sm text-on-surface leading-snug line-clamp-2">{r.nombre}</h4>
                        <p className="font-body-md text-[11px] text-secondary line-clamp-2 mt-1 leading-snug">{r.desc}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            );

            return (
              <div className="flex flex-col gap-6">
                {/* 1. Productos para ti */}
                {paraTiSection && renderCarruselSeccion(paraTiSection, '/market')}

                {/* 2. Tiendas Destacadas */}
                <section className="flex flex-col gap-3">
                  <div className="flex justify-between items-end mb-1">
                    <h3 className="font-headline-md text-on-surface">Tiendas Destacadas</h3>
                    <Link href="/tiendas" className="text-primary font-label-md text-sm bg-primary-fixed px-3 py-1 rounded-full active:scale-95 transition-all">Ver todo</Link>
                  </div>
                  <div className="flex gap-3 overflow-x-auto hide-scrollbar -mx-container-margin px-container-margin pb-3 snap-x scroll-pl-container-margin lg:scroll-pl-0" style={{ scrollbarWidth: 'none' }}>
                    {storeData.filter((store) => store.products.length > 0).map((store) => (
                      <Link
                        href={hrefTienda(store.slug, store.externalUrl)}
                        key={store.slug}
                        target={esFuera(hrefTienda(store.slug, store.externalUrl)) ? '_blank' : undefined}
                        rel={esFuera(hrefTienda(store.slug, store.externalUrl)) ? 'noopener' : undefined}
                        className="min-w-[280px] w-[80vw] max-w-[310px] bg-white rounded-2xl p-4 shadow-[0_15px_15px_rgba(0,0,0,0.04)] border border-surface-container-highest snap-start flex flex-col gap-3 group"
                      >
                        <div className="flex gap-2 overflow-x-auto hide-scrollbar snap-x" style={{ scrollbarWidth: 'none' }}>
                          {store.products.map((p, i) => (
                            <div key={`${p.name}-${i}`} className="min-w-[85px] w-[85px] snap-start flex flex-col gap-1">
                              <div className="aspect-square rounded-xl overflow-hidden bg-surface-container-low">
                                <img src={p.img} className="w-full h-full object-cover" alt={p.name} />
                              </div>
                              <span className="font-label-md text-[9px] text-secondary uppercase leading-tight line-clamp-1 mt-0.5">{p.name}</span>
                              <span className={`font-price-lg ${p.original ? 'text-red-600' : 'text-slate-900'} font-bold text-xs`}>{p.price}{p.original && <span className="ml-1 text-[9px] font-normal text-secondary line-through">{p.original}</span>}</span>
                            </div>
                          ))}
                        </div>
                        <div className="flex gap-3 items-center border-t border-surface-container pt-3">
                          <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-surface-container-highest bg-surface-container-low flex items-center justify-center">
                            {store.logo ? (
                              <img src={store.logo} className="w-full h-full object-cover" alt={store.name} />
                            ) : (
                              <span className="text-secondary font-headline-sm text-sm">{store.name?.charAt(0)}</span>
                            )}
                          </div>
                          <div className="flex flex-col flex-1 min-w-0">
                            <span className="font-headline-sm text-sm text-on-surface leading-tight">{store.name}</span>
                            <span className="text-[9px] text-secondary font-label-md uppercase tracking-wider truncate mt-0.5">{store.category}</span>
                            {/* Sin tiempo ni costo de delivery: BogaHub todavía no ofrece delivery propio (cada tienda coordina el suyo). */}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>

                {/* 3. Primera fila de productos / promociones */}
                {restoSections.slice(0, 1).map((section) => renderCarruselSeccion(section))}

                {/* Banner Digitaliza tu negocio entre los carruseles */}
                <DigitalizaNegocioBanner />

                {/* 4. Siguiente fila de productos */}
                {restoSections.slice(1, 2).map((section) => renderCarruselSeccion(section))}

                {/* 5. Servicios */}
                {serviciosBloque}

                {/* 6+. Resto de productos y categorías */}
                {restoSections.slice(2).map((section) => renderCarruselSeccion(section))}
              </div>
            );
          })() : viewMode === 'stores' ? (
            <section className="flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline-md text-on-surface">Nuestras Tiendas</h2>
                <p className="text-secondary font-body-md text-xs">Descubre los mejores locales</p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {storeData.filter(s => activeCategory === 'Todas' || s.macroCat === activeCategory).map((store) => (
                  <Link
                    href={hrefTienda(store.slug, store.externalUrl)}
                    key={store.slug}
                    target={esFuera(hrefTienda(store.slug, store.externalUrl)) ? '_blank' : undefined}
                    rel={esFuera(hrefTienda(store.slug, store.externalUrl)) ? 'noopener' : undefined}
                    className="bg-white rounded-2xl p-3 shadow-[0_15px_15px_rgba(0,0,0,0.04)] border border-surface-container-highest flex flex-col gap-3 group hover:border-primary/20 transition-all"
                  >
                    <div className="flex gap-2">
                      {store.products.slice(0, 2).map((p, i) => (
                        <div key={i} className="flex-1 aspect-square rounded-xl overflow-hidden bg-surface-container-low">
                          <img src={p.img} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" alt={p.name} />
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2 items-center border-t border-surface-container pt-2.5 mt-0.5">
                      <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 border border-surface-container-highest bg-surface-container-low flex items-center justify-center">
                        {store.logo ? (
                          <img src={store.logo} className="w-full h-full object-cover" alt={store.name} />
                        ) : (
                          <span className="text-secondary font-headline-sm text-[10px]">{store.name?.charAt(0)}</span>
                        )}
                      </div>
                      <div className="flex flex-col flex-1 min-w-0">
                        <span className="font-headline-sm text-xs text-on-surface leading-tight truncate">{store.name}</span>
                        <span className="text-[8px] text-secondary font-label-md uppercase tracking-wider truncate mt-0.5">{store.category}</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ) : (
            <section className="flex flex-col gap-4">
              <div className="flex flex-col gap-3">
                <div>
                  <h2 className="font-headline-md text-on-surface">
                    {sections.find(s => s.id === activeCategory)?.title || activeCategory}
                  </h2>
                  <p className="text-secondary font-body-md text-xs">Mostrando todos los productos disponibles</p>
                </div>

                <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1" style={{ scrollbarWidth: 'none' }}>
                  <button className="flex items-center justify-center w-8 h-8 rounded-full border border-surface-container-highest bg-white shrink-0 text-on-surface shadow-sm hover:shadow-md transition-all active:scale-95">
                    <span className="material-symbols-outlined text-[18px]">tune</span>
                  </button>
                  {['Populares', 'Menor Precio', 'Nuevos', 'A-Z'].map(sort => (
                    <button
                      key={sort}
                      onClick={() => setActiveSort(sort)}
                      className={`px-4 py-1.5 rounded-full text-[12px] font-label-md shrink-0 transition-all shadow-sm ${activeSort === sort
                          ? 'bg-primary text-white border border-primary shadow-md'
                          : 'bg-white border border-surface-container-highest text-secondary hover:shadow-md'
                        }`}
                    >
                      {sort}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4 lg:gap-stack-lg">
                {(sections.find(s => s.id === activeCategory)?.products || []).map((p: any, idx) => {
                  const href = p.id ? hrefProducto(p.slug, p.externalUrl, String(p.id)) : hrefTienda(p.slug, p.externalUrl);
                  return (
                    <Link
                      key={idx}
                      href={href}
                      target={esFuera(href) ? '_blank' : undefined}
                      rel={esFuera(href) ? 'noopener' : undefined}
                      className="bg-white rounded-2xl overflow-hidden shadow-[0_15px_15px_rgba(0,0,0,0.04)] border border-surface-container-highest flex flex-col"
                    >
                      <div className="relative aspect-square overflow-hidden bg-surface-container-low p-4">
                        <img className={`w-full h-full object-contain ${p.status === 'Agotado' ? 'grayscale opacity-60' : ''}`} src={p.img} alt={p.name} />
                        <div className="absolute top-2 left-2 bg-[#dc3225] text-white text-[10px] font-black px-2 py-0.5 rounded-lg">{p.badge}</div>
                        <button
                          type="button"
                          onClick={(e) => toggleFavorito(e, p)}
                          aria-label={esFavorito(p.slug, p.id) ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                          className="absolute top-2 right-2 w-8 h-8 bg-white/85 backdrop-blur rounded-full flex items-center justify-center shadow-sm active:scale-90 transition-transform z-10"
                        >
                          <span className="material-symbols-outlined text-[18px]" style={{ color: esFavorito(p.slug, p.id) ? '#dc2626' : undefined, fontVariationSettings: esFavorito(p.slug, p.id) ? "'FILL' 1" : "'FILL' 0" }}>favorite</span>
                        </button>
                        {p.store && (
                          <div className="absolute bottom-2 left-2 bg-white/95 backdrop-blur-sm shadow-sm rounded-lg px-2 py-1 flex items-center gap-1 border border-surface-container-highest">
                            {p.logo ? (
                              <img loading="lazy" decoding="async" alt={p.store} className="w-3.5 h-3.5 rounded-full object-cover" src={p.logo} />
                            ) : (
                              <span className="w-3.5 h-3.5 rounded-full bg-surface-container-highest flex items-center justify-center text-[7px] font-bold text-secondary shrink-0">{p.store.charAt(0)}</span>
                            )}
                            <span className="text-[9px] font-label-md text-on-surface uppercase truncate max-w-[65px]">{p.store}</span>
                          </div>
                        )}
                        {p.status === 'Agotado' && (
                          <div className="absolute inset-0 bg-white/40 flex items-center justify-center backdrop-blur-[1px]">
                            <span className="bg-black/85 text-white text-[10px] font-black px-2 py-0.5 rounded-full tracking-wider uppercase shadow-md">Agotado</span>
                          </div>
                        )}
                      </div>
                      <div className="p-3 flex flex-col flex-1 justify-between">
                        <div>
                          <h4 className={`font-headline-sm text-sm line-clamp-1 ${p.status === 'Agotado' ? 'text-secondary/50' : 'text-on-surface'}`}>{p.name}</h4>
                          {(p as any).original && <span className="text-secondary text-[11px] line-through">{(p as any).original}</span>}
                        </div>
                        <div className="flex items-center pt-2 mt-auto">
                          <span className={`font-price-lg ${(p as any).original ? 'text-red-600' : 'text-slate-900'} font-bold text-base ${p.status === 'Agotado' ? 'text-secondary/50' : ''}`}>{p.price}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </main>
      )}
    </>
  );
}
