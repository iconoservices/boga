'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { StoreConfig } from '@/lib/stores.config';
import { enviarPedidoPorWhatsApp } from '@/lib/whatsapp';
import { trackWhatsappClick } from '@/lib/trackWhatsapp';
import { guardarCliente, leerCliente } from '@/lib/cliente';
import StoreFloatingActions from '@/components/StoreFloatingActions';
import { useCatalogo } from '../shared/useCatalogo';
import { useTabRuta } from '../shared/useTabRuta';
import { TXT } from '../shared/tokens';
import {
  CategoryChips, CombosCarrusel, ProductGrid, ProductModal, CartPanel, ContactPanel, PerfilPanel, BottomNav, StoreFooter,
} from '../shared/CatalogoUI';

interface Props {
  store: StoreConfig;
  initialProductId?: string;
  /** Pestaña con la que abre (desde /<tienda>/<sección>). */
  initialTab?: string;
}

/**
 * Plantilla "Menú Directo" — header oscuro con selector de dirección y buscador,
 * layout 2 columnas en escritorio (ficha + categorías a la izquierda, banner + catálogo a la derecha)
 * y orden móvil banner → ficha de tienda → promos y carta.
 */
export default function MenuDirectoTemplate({ store, initialProductId, initialTab }: Props) {
  const t = store.theme;
  const c = useCatalogo(store, initialProductId);

  const [activeTab, setActiveTab] = useTabRuta(store.slug, 'menu', initialTab);
  const [modoEntrega, setModoEntrega] = useState<'delivery' | 'recojo'>(
    store.entrega === 'recojo' ? 'recojo' : 'delivery'
  );
  const [busqueda, setBusqueda] = useState('');
  const [buscarMovilAbierto, setBuscarMovilAbierto] = useState(false);

  // Dirección compartida con el resto de BogaHub (`lib/cliente.ts`)
  const [direccionGuardada, setDireccionGuardada] = useState('');
  const [modalDireccion, setModalDireccion] = useState(false);
  const [dirInput, setDirInput] = useState('');
  const [ubicando, setUbicando] = useState(false);
  const [ubicMsg, setUbicMsg] = useState('');

  useEffect(() => {
    const cli = leerCliente();
    if (cli?.direccion) {
      setDireccionGuardada(cli.direccion);
      setDirInput(cli.direccion);
    }
  }, []);

  const abrirModalDireccion = () => {
    setDirInput(direccionGuardada);
    setUbicMsg('');
    setModalDireccion(true);
  };

  const guardarDireccion = (e?: React.FormEvent) => {
    e?.preventDefault();
    const limpia = dirInput.trim();
    setDireccionGuardada(limpia);
    const prev = leerCliente();
    guardarCliente({
      nombre: prev?.nombre ?? '',
      telefono: prev?.telefono ?? '',
      direccion: limpia || undefined,
    });
    setModalDireccion(false);
  };

  const usarUbicacionGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setUbicMsg('Tu navegador no permite ubicarte. Escribe tu dirección.');
      return;
    }
    setUbicando(true);
    setUbicMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const enlace = `https://maps.google.com/?q=${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`;
        setDirInput((d) => {
          const base = d.replace(/\s*·?\s*📍\s*https:\/\/maps\.google\.com\/\?q=\S+/g, '').trim();
          return (base ? `${base} · ` : '') + `📍 ${enlace}`;
        });
        setUbicMsg('Ubicación agregada. Puedes añadir una referencia.');
        setUbicando(false);
      },
      () => {
        setUbicMsg('No pudimos obtener tu ubicación. Escribe tu dirección.');
        setUbicando(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  };

  const selectedProduct = c.detalle;
  const tienePromos = !!c.combosYOfertas && c.combosYOfertas.length > 0;

  const compartir = () => {
    if (navigator.share) {
      navigator.share({ title: store.name, text: store.tagline, url: window.location.href }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(window.location.href);
      alert('Enlace copiado ✅');
    }
  };

  const irAlMenu = (catId?: string) => {
    if (catId) c.setActiveCategory(catId);
    setActiveTab('carta');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Foto representativa por categoría para el menú lateral con miniaturas circulares
  const categoriasSidebar = useMemo(() => {
    return c.categoriasEfectivas.map((cat) => {
      const items = c.products.filter((p) => {
        const pc = (p.category || '').toLowerCase().trim();
        return pc === cat.id.toLowerCase().trim() || pc === cat.label.toLowerCase().trim();
      });
      return {
        ...cat,
        thumb: items[0]?.image || store.logoImage || store.heroImage,
        count: items.length,
      };
    });
  }, [c.categoriasEfectivas, c.products, store.logoImage, store.heroImage]);

  // Búsqueda en vivo dentro de la carta de la tienda
  const qNorm = busqueda.trim().toLowerCase();
  const resultadosBusqueda = useMemo(() => {
    if (!qNorm) return [];
    return c.products.filter(
      (p) =>
        p.name.toLowerCase().includes(qNorm) ||
        (p.desc || '').toLowerCase().includes(qNorm) ||
        (p.category || '').toLowerCase().includes(qNorm)
    );
  }, [c.products, qNorm]);

  const wspLimpio = (store.whatsapp || '').replace(/\D/g, '');
  const wspHref = wspLimpio ? `https://wa.me/${wspLimpio.length === 9 ? `51${wspLimpio}` : wspLimpio}` : '';
  const mapsHref =
    store.mostrarUbicacion && store.latitud != null && store.longitud != null
      ? `https://www.google.com/maps?q=${store.latitud},${store.longitud}`
      : undefined;

  const mostrarToggleEntrega = store.entrega === 'ambos' || !store.entrega;
  const direccionCorta = direccionGuardada
    ? direccionGuardada.replace(/\s*·?\s*📍\s*https:\/\/maps\.google\.com\/\?q=\S+/g, '').trim() || 'Ubicación GPS guardada'
    : 'Elige tu dirección';

  // Hero Banner redondeado
  const HeroBanner = (
    <section
      className="relative w-full rounded-3xl overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.08)]"
      style={{ background: t.surface }}
    >
      <img
        aria-hidden
        className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-70"
        alt=""
        src={store.heroImage}
      />
      <div className="relative w-full md:h-[clamp(230px,28vw,380px)] flex items-center justify-center">
        <img
          className="relative w-full h-auto max-h-[52vh] object-contain md:h-full md:max-h-none"
          alt={store.heroAlt}
          src={store.heroImage}
        />
        <StoreFloatingActions store={store} />
      </div>
    </section>
  );

  // Tarjeta de tienda reutilizable (sidebar en escritorio y debajo del banner en móvil)
  const FichaTienda = (
    <div
      className="rounded-3xl overflow-hidden shadow-[0_6px_24px_rgba(0,0,0,0.06)]"
      style={{ background: t.surface, border: `1px solid ${t.outlineVariant}35` }}
    >
      {/* Mini portada superior (solo escritorio) */}
      <div className="hidden lg:block relative h-24 w-full overflow-hidden" style={{ background: t.primary }}>
        <img
          src={store.heroImage}
          alt=""
          aria-hidden
          className="w-full h-full object-cover opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />
      </div>

      {/* Cuerpo blanco */}
      <div className="p-4 lg:pt-3.5 relative lg:-mt-4 rounded-t-3xl" style={{ background: t.surface }}>
        <div className="flex items-center gap-3">
          {store.logoImage ? (
            <img
              src={store.logoImage}
              alt={store.name}
              className="w-12 h-12 rounded-full object-cover shrink-0 shadow-sm"
              style={{ border: `2px solid ${t.outlineVariant}40` }}
            />
          ) : (
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 font-black text-lg shadow-sm"
              style={{ background: t.primary, color: t.onPrimary }}
            >
              {store.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1
              className="font-extrabold text-[22px] uppercase tracking-tight leading-none truncate"
              style={{ color: t.onSurface, fontFamily: "'Barlow Condensed', sans-serif" }}
            >
              {store.name}
            </h1>
            {(store.direccion || store.zona) && (
              <p className="text-[11px] font-medium truncate mt-0.5 flex items-center gap-0.5" style={{ color: t.onSurfaceVariant }}>
                <span className="material-symbols-outlined text-[13px] shrink-0" style={{ color: t.primary }}>location_on</span>
                <span className="truncate">{store.direccion || store.zona}</span>
              </p>
            )}
          </div>
        </div>

        {/* Estado / Horario */}
        {store.horario && (
          <div
            className="mt-3 px-3 py-2 rounded-xl flex items-center gap-2 text-[11px] font-bold"
            style={{ background: '#10b98114', color: '#047857' }}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="truncate">{store.horario}</span>
          </div>
        )}

        {/* Selector Delivery / Recojo */}
        {mostrarToggleEntrega ? (
          <div
            className="mt-3 p-1 rounded-full grid grid-cols-2 gap-1"
            style={{ background: `${t.outlineVariant}28` }}
          >
            {(['delivery', 'recojo'] as const).map((op) => {
              const activo = modoEntrega === op;
              return (
                <button
                  key={op}
                  type="button"
                  onClick={() => setModoEntrega(op)}
                  className="py-2 px-2.5 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  style={
                    activo
                      ? { background: '#161514', color: '#ffffff', boxShadow: '0 2px 8px rgba(0,0,0,0.14)' }
                      : { background: 'transparent', color: t.onSurfaceVariant }
                  }
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {op === 'delivery' ? 'two_wheeler' : 'storefront'}
                  </span>
                  <span>{op === 'delivery' ? 'Delivery' : 'Recojo'}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div
            className="mt-3 px-3 py-2 rounded-xl flex items-center gap-1.5 text-xs font-bold"
            style={{ background: `${t.outlineVariant}22`, color: t.onSurface }}
          >
            <span className="material-symbols-outlined text-[16px]" style={{ color: t.primary }}>
              {store.entrega === 'recojo' ? 'storefront' : 'two_wheeler'}
            </span>
            <span>{store.entrega === 'recojo' ? 'Solo recojo en local' : 'Solo delivery'}</span>
          </div>
        )}

        {/* Acciones rápidas compactas (WhatsApp, Llamar, Info/Llegar, Compartir) */}
        <div
          className="mt-3 pt-3 border-t flex items-center justify-between gap-1.5"
          style={{ borderColor: `${t.outlineVariant}28` }}
        >
          {wspHref && (
            <a
              href={wspHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsappClick({ slug: store.slug, tipo: 'contacto', metadata: { tienda: store.name, plantilla: 'menudirecto' } })}
              className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-[11px] font-bold transition active:scale-95"
              style={{ background: '#25D3661A', color: '#128C7E' }}
            >
              <span className="material-symbols-outlined text-[15px]">chat</span>
              <span>WhatsApp</span>
            </a>
          )}
          {wspLimpio && (
            <a
              href={`tel:${store.whatsapp}`}
              title="Llamar"
              className="w-8 h-8 rounded-xl inline-flex items-center justify-center transition active:scale-95 shrink-0"
              style={{ background: `${t.outlineVariant}22`, color: t.onSurface }}
            >
              <span className="material-symbols-outlined text-[16px]" style={{ color: t.primary }}>call</span>
            </a>
          )}
          {mapsHref ? (
            <a
              href={mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              title="Cómo llegar"
              className="w-8 h-8 rounded-xl inline-flex items-center justify-center transition active:scale-95 shrink-0"
              style={{ background: `${t.outlineVariant}22`, color: t.onSurface }}
            >
              <span className="material-symbols-outlined text-[16px]" style={{ color: t.primary }}>directions</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('contacto')}
              title="Información"
              className="w-8 h-8 rounded-xl inline-flex items-center justify-center transition active:scale-95 shrink-0 cursor-pointer"
              style={{ background: `${t.outlineVariant}22`, color: t.onSurface }}
            >
              <span className="material-symbols-outlined text-[16px]" style={{ color: t.primary }}>info</span>
            </button>
          )}
          <button
            type="button"
            onClick={compartir}
            title="Compartir"
            className="w-8 h-8 rounded-xl inline-flex items-center justify-center transition active:scale-95 shrink-0 cursor-pointer"
            style={{ background: `${t.outlineVariant}22`, color: t.onSurface }}
          >
            <span className="material-symbols-outlined text-[16px]" style={{ color: t.primary }}>share</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen" style={{ background: t.background, color: t.onBackground, fontFamily: t.fontBody }}>
      <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet" />

      {/* ══ HEADER OSCURO ESTILO DELIVERY (Móvil + Escritorio) ══ */}
      <header className="fixed top-0 inset-x-0 z-50 bg-[#161514] text-white shadow-md">
        {/* Franja superior de acento con el color primario de la tienda */}
        <div className="h-[3px] w-full" style={{ background: t.primary }} />

        <div className="max-w-[1360px] mx-auto px-3 sm:px-5 lg:px-6 h-[60px] flex items-center gap-2.5 lg:gap-4">
          {/* Logo circular */}
          <button
            type="button"
            onClick={() => { setActiveTab('menu'); setBusqueda(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            className="w-10 h-10 rounded-full overflow-hidden shrink-0 ring-2 ring-white/15 bg-white/10 flex items-center justify-center cursor-pointer active:scale-95 transition"
            aria-label={store.name}
          >
            {store.logoImage ? (
              <img src={store.logoImage} alt={store.name} className="w-full h-full object-cover" />
            ) : (
              <span className="font-black text-sm text-white">{store.name.charAt(0).toUpperCase()}</span>
            )}
          </button>

          {/* Navegación escritorio (INICIO · CARTA · PROMOS/CONTACTO) */}
          <nav className="hidden lg:flex items-center gap-1 shrink-0" aria-label="Secciones de la tienda">
            {[
              { id: 'menu', label: 'INICIO', action: () => { setActiveTab('menu'); window.scrollTo({ top: 0, behavior: 'smooth' }); } },
              { id: 'carta', label: 'CARTA', action: () => irAlMenu('all') },
              ...(tienePromos
                ? [{ id: 'promos', label: 'PROMOS', action: () => irAlMenu('__combos__') }]
                : [{ id: 'contacto', label: 'CONTACTO', action: () => { setActiveTab('contacto'); window.scrollTo({ top: 0, behavior: 'smooth' }); } }]),
            ].map((item) => {
              const isActiva =
                (item.id === 'promos' && activeTab === 'carta' && c.activeCategory === '__combos__') ||
                (item.id === 'carta' && activeTab === 'carta' && c.activeCategory !== '__combos__') ||
                (item.id === activeTab && item.id !== 'carta');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold tracking-wider transition-all cursor-pointer ${
                    isActiva
                      ? 'bg-white text-[#161514] shadow-sm'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Selector "ENTREGA EN · Elige tu dirección" (móvil y escritorio) */}
          <button
            type="button"
            onClick={abrirModalDireccion}
            className="flex-1 lg:flex-initial lg:min-w-[235px] lg:max-w-[290px] min-w-0 h-10 pl-1.5 pr-3 rounded-full bg-white/[0.09] hover:bg-white/[0.14] border border-white/10 flex items-center gap-2.5 text-left transition cursor-pointer active:scale-[0.99]"
          >
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
              style={{ background: t.primary, color: t.onPrimary }}
            >
              <span className="material-symbols-outlined text-[16px]">location_on</span>
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span
                className="block text-[9px] font-extrabold uppercase tracking-wider"
                style={{ color: t.primaryContainer || '#fb923c' }}
              >
                Entrega en
              </span>
              <span className="block text-xs font-bold text-white truncate">
                {direccionCorta}
              </span>
            </span>
            <span className="material-symbols-outlined text-[18px] text-white/60 shrink-0">expand_more</span>
          </button>

          {/* Buscador inline en escritorio ("¿Qué se te antoja?") */}
          <div className="hidden lg:flex relative items-center flex-1 min-w-[200px]">
            <span className="material-symbols-outlined absolute left-3.5 text-white/45 text-[19px] pointer-events-none">
              search
            </span>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value);
                if (activeTab !== 'menu') setActiveTab('menu');
              }}
              placeholder="¿Qué se te antoja?"
              className="w-full h-10 pl-10 pr-9 rounded-full bg-white/[0.09] border border-white/10 text-sm text-white placeholder:text-white/45 focus:outline-none focus:bg-white/[0.14] focus:border-white/25 transition-all"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 w-6 h-6 rounded-full bg-white/10 text-white/80 flex items-center justify-center hover:bg-white/20 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">close</span>
              </button>
            )}
          </div>

          {/* Botón lupa en móvil */}
          <button
            type="button"
            onClick={() => {
              setBuscarMovilAbierto((v) => !v);
              if (activeTab !== 'menu') setActiveTab('menu');
            }}
            aria-label="Buscar en la carta"
            className="lg:hidden w-10 h-10 rounded-full bg-white/[0.09] hover:bg-white/[0.16] border border-white/10 flex items-center justify-center shrink-0 transition active:scale-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-white">
              {buscarMovilAbierto ? 'close' : 'search'}
            </span>
          </button>

          {/* Botón carrito circular */}
          <button
            type="button"
            onClick={() => { setActiveTab('pedidos'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            aria-label="Ver carrito"
            className="relative w-10 h-10 rounded-full bg-white/[0.09] hover:bg-white/[0.16] border border-white/10 flex items-center justify-center shrink-0 transition active:scale-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-white">shopping_bag</span>
            {c.cartCount > 0 && (
              <span
                className="absolute -top-1 -right-1 min-w-[19px] h-[19px] px-1 rounded-full text-[10px] font-black flex items-center justify-center border-2 border-[#161514]"
                style={{ background: t.primary, color: t.onPrimary }}
              >
                {c.cartCount}
              </span>
            )}
          </button>
        </div>

        {/* Barra de búsqueda desplegable en móvil */}
        {buscarMovilAbierto && (
          <div className="lg:hidden px-3 pb-3 pt-0.5 bg-[#161514] border-t border-white/10">
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-3.5 text-white/50 text-[18px] pointer-events-none">
                search
              </span>
              <input
                type="search"
                autoFocus
                value={busqueda}
                onChange={(e) => {
                  setBusqueda(e.target.value);
                  if (activeTab !== 'menu') setActiveTab('menu');
                }}
                placeholder={`¿Qué se te antoja hoy en ${store.name}?`}
                className="w-full h-10 pl-10 pr-9 rounded-full bg-white/[0.11] border border-white/15 text-sm text-white placeholder:text-white/50 focus:outline-none focus:bg-white/[0.16]"
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 w-6 h-6 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[15px]">close</span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main className={`${buscarMovilAbierto ? 'pt-[120px] lg:pt-[76px]' : 'pt-[72px] lg:pt-[76px]'} pb-24 md:pb-12 transition-[padding] duration-200`}>

        {/* ─── INICIO ─── */}
        {activeTab === 'menu' && (
          <div className="animate-fade-in max-w-[1360px] mx-auto px-3 sm:px-5 lg:px-6 pt-2 lg:pt-3">
            {qNorm ? (
              /* Resultados de búsqueda en vivo */
              <section className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-black text-base uppercase tracking-tight" style={{ color: t.onSurface }}>
                    Resultados para «{busqueda.trim()}» ({resultadosBusqueda.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setBusqueda('')}
                    className="text-xs font-bold cursor-pointer"
                    style={{ color: t.primary }}
                  >
                    Ver todo
                  </button>
                </div>
                {resultadosBusqueda.length > 0 ? (
                  <ProductGrid
                    t={t}
                    productos={resultadosBusqueda}
                    onSelect={c.abrirProducto}
                    onAdd={c.addToCart}
                    onVerTodo={() => setBusqueda('')}
                  />
                ) : (
                  <div
                    className="rounded-2xl p-8 text-center"
                    style={{ background: t.surface, border: `1px solid ${t.outlineVariant}35` }}
                  >
                    <p className="text-sm font-bold" style={{ color: t.onSurface }}>
                      No encontramos «{busqueda.trim()}» en la carta.
                    </p>
                    <button
                      type="button"
                      onClick={() => setBusqueda('')}
                      className="mt-3 px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
                      style={{ background: t.primary, color: t.onPrimary }}
                    >
                      Limpiar búsqueda
                    </button>
                  </div>
                )}
              </section>
            ) : (
              <div className="flex flex-col lg:grid lg:grid-cols-[280px_minmax(0,1fr)] gap-4 lg:gap-6 items-start">

                {/* En móvil: Banner redondeado PRIMERO arriba (igual que la captura móvil de Bary Garage) */}
                <div className="lg:hidden w-full">
                  {HeroBanner}
                </div>

                {/* ══ COLUMNA IZQUIERDA (Sidebar fijo en escritorio; debajo del banner en móvil) ══ */}
                <aside className="w-full lg:sticky lg:top-[80px] flex flex-col gap-4">
                  {FichaTienda}

                  {/* Lista vertical de categorías con fotos reales (escritorio) */}
                  {(tienePromos || categoriasSidebar.length > 0) && (
                    <nav
                      aria-label="Categorías de la carta"
                      className="hidden lg:flex flex-col rounded-3xl p-2 shadow-[0_6px_24px_rgba(0,0,0,0.05)] max-h-[calc(100vh-400px)] overflow-y-auto"
                      style={{ background: t.surface, border: `1px solid ${t.outlineVariant}35` }}
                    >
                      {tienePromos && (
                        <button
                          type="button"
                          onClick={() => irAlMenu('__combos__')}
                          className="flex items-center gap-3 px-2.5 py-2 rounded-2xl text-left transition-colors hover:bg-black/[0.04] cursor-pointer"
                        >
                          <span
                            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                            style={{ background: `${t.primary}18`, color: t.primary }}
                          >
                            <span className="material-symbols-outlined text-[18px]">local_offer</span>
                          </span>
                          <span className="text-[13px] font-bold truncate flex-1" style={{ color: t.onSurface }}>
                            Promociones
                          </span>
                        </button>
                      )}

                      {categoriasSidebar.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => irAlMenu(cat.id)}
                          className="flex items-center gap-3 px-2.5 py-2 rounded-2xl text-left transition-colors hover:bg-black/[0.04] cursor-pointer group"
                        >
                          <div
                            className="w-9 h-9 rounded-full overflow-hidden shrink-0 flex items-center justify-center"
                            style={{ background: `${t.outlineVariant}25` }}
                          >
                            {cat.thumb ? (
                              <img src={cat.thumb} alt={cat.label} loading="lazy" className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
                            ) : (
                              <span className="material-symbols-outlined text-[18px]" style={{ color: t.primary }}>
                                {cat.icon}
                              </span>
                            )}
                          </div>
                          <span className="text-[13px] font-bold truncate flex-1" style={{ color: t.onSurface }}>
                            {cat.label}
                          </span>
                          <span className="text-[11px] font-semibold opacity-45 shrink-0" style={{ color: t.onSurfaceVariant }}>
                            {cat.count}
                          </span>
                        </button>
                      ))}
                    </nav>
                  )}
                </aside>

                {/* ══ COLUMNA DERECHA: Banner (escritorio) + Promos + Carruseles ══ */}
                <div className="w-full min-w-0 flex flex-col gap-5">
                  {/* En escritorio el banner vive arriba de esta columna */}
                  <div className="hidden lg:block">
                    {HeroBanner}
                  </div>

                  {/* Categorías rápidas con foto circular en móvil */}
                  {categoriasSidebar.length > 1 && (
                    <div className="lg:hidden flex gap-2.5 overflow-x-auto hide-scrollbar pb-0.5" style={{ scrollbarWidth: 'none' }}>
                      {tienePromos && (
                        <button
                          type="button"
                          onClick={() => irAlMenu('__combos__')}
                          className="flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full shrink-0 shadow-2xs active:scale-95 transition cursor-pointer"
                          style={{ background: t.surface, border: `1px solid ${t.outlineVariant}40` }}
                        >
                          <span
                            className="w-7 h-7 rounded-full flex items-center justify-center"
                            style={{ background: `${t.primary}18`, color: t.primary }}
                          >
                            <span className="material-symbols-outlined text-[15px]">local_offer</span>
                          </span>
                          <span className="text-xs font-bold whitespace-nowrap" style={{ color: t.onSurface }}>
                            Promos
                          </span>
                        </button>
                      )}
                      {categoriasSidebar.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => irAlMenu(cat.id)}
                          className="flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full shrink-0 shadow-2xs active:scale-95 transition cursor-pointer"
                          style={{ background: t.surface, border: `1px solid ${t.outlineVariant}40` }}
                        >
                          <div className="w-7 h-7 rounded-full overflow-hidden shrink-0" style={{ background: `${t.outlineVariant}25` }}>
                            {cat.thumb ? (
                              <img src={cat.thumb} alt={cat.label} loading="lazy" className="w-full h-full object-cover" />
                            ) : (
                              <span className="material-symbols-outlined text-[15px] flex items-center justify-center w-full h-full" style={{ color: t.primary }}>
                                {cat.icon}
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-bold whitespace-nowrap" style={{ color: t.onSurface }}>
                            {cat.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Promos y Combos */}
                  {tienePromos && (
                    <div className="-mx-3 sm:-mx-5 lg:mx-0">
                      <CombosCarrusel
                        t={t}
                        estilo="condensado"
                        productos={c.combosYOfertas}
                        titulo="Promos y Combos"
                        icono=""
                        onSelect={c.abrirProducto}
                        onAdd={c.addToCart}
                        onVerMas={() => irAlMenu('__combos__')}
                      />
                    </div>
                  )}

                  {/* Carrusel: Para ti */}
                  <div className="-mx-3 sm:-mx-5 lg:mx-0">
                    <CombosCarrusel
                      t={t}
                      estilo="condensado"
                      titulo="Para ti"
                      icono=""
                      productos={c.products.slice(0, 10)}
                      onSelect={c.abrirProducto}
                      onAdd={c.addToCart}
                      onVerMas={() => irAlMenu('all')}
                    />
                  </div>

                  {/* Carruseles por categoría */}
                  {c.categoriasEfectivas.map((cat) => {
                    const itemsCat = c.products.filter((p) => {
                      const pc = (p.category || '').toLowerCase().trim();
                      return pc === cat.id.toLowerCase().trim() || pc === cat.label.toLowerCase().trim();
                    });
                    if (itemsCat.length === 0) return null;
                    return (
                      <div key={cat.id} className="-mx-3 sm:-mx-5 lg:mx-0">
                        <CombosCarrusel
                          t={t}
                          estilo="condensado"
                          titulo={cat.label}
                          icono=""
                          productos={itemsCat.slice(0, 10)}
                          onSelect={c.abrirProducto}
                          onAdd={c.addToCart}
                          onVerMas={() => irAlMenu(cat.id)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── CARTA (catálogo directo, ruta /<tienda>/carta) ─── */}
        {activeTab === 'carta' && (
          <div className="animate-fade-in pt-3 max-w-[1360px] mx-auto">
            <CategoryChips
              t={t}
              tabs={c.categoryTabs}
              active={c.activeCategory}
              onSelect={c.setActiveCategory}
            />

            <div className="px-5 md:px-6 mt-2">
              <h2 className={`${TXT.title} font-black uppercase italic tracking-tighter mb-4`} style={{ color: t.onSurface }}>
                {c.activeCategory === 'all'
                  ? 'Nuestra Carta'
                  : c.categoryTabs.find((x) => x.id === c.activeCategory)?.label}
              </h2>
            </div>

            <section className="px-5 md:px-6 pb-8">
              <ProductGrid
                t={t}
                productos={c.filtered}
                onSelect={c.abrirProducto}
                onAdd={c.addToCart}
                onVerTodo={() => c.setActiveCategory('all')}
              />
            </section>
          </div>
        )}

        {/* ─── PEDIDOS ─── */}
        {activeTab === 'pedidos' && (
          <CartPanel
            t={t}
            cartItems={c.cartItems}
            subtotal={c.subtotal}
            onAdd={c.addToCart}
            onRemove={c.removeFromCart}
            onVaciar={c.vaciarCarrito}
            onConfirmar={c.confirmarPedido}
            pagoOnline={c.cobraOnline}
            onPagarOnline={c.pagarOnline}
            onIrAlMenu={() => irAlMenu()}
            whatsappVisible={c.whatsappVisible}
            entregaDisponible={store.entrega}
          />
        )}

        {/* ─── CONTACTO ─── */}
        {activeTab === 'contacto' && (
          <ContactPanel
            t={t}
            telefonoVisible={c.telefonoVisible}
            direccionVisible={store.direccion}
            horarioVisible={store.horario}
            facebookVisible={store.facebook}
            instagramVisible={store.instagram}
            tiktokVisible={store.tiktok}
            onEnviar={(d) =>
              enviarPedidoPorWhatsApp(store, `Hola ${store.name}, soy ${d.nombre} (${d.telefono}).\n\n${d.mensaje}`)
            }
          />
        )}

        {/* ─── PERFIL ─── */}
        {activeTab === 'perfil' && <PerfilPanel storeSlug={store.slug} storeName={store.name} />}

        <StoreFooter
          t={t}
          storeName={store.name}
          acciones={[
            { icon: 'share', label: 'Compartir', onClick: compartir },
            { icon: 'restaurant', label: 'Carta', onClick: () => irAlMenu() },
            { icon: 'chat', label: 'Contacto', onClick: () => setActiveTab('contacto') },
          ]}
        />
      </main>

      <BottomNav
        t={t}
        tabs={[
          { id: 'menu', icon: 'home', label: 'Inicio' },
          { id: 'carta', icon: 'restaurant_menu', label: 'Carta' },
          { id: 'pedidos', icon: 'shopping_cart', label: 'Pedidos' },
          { id: 'contacto', icon: 'chat', label: 'Contacto' },
        ]}
        active={activeTab}
        onSelect={setActiveTab}
        cartCount={c.cartCount}
      />

      <ProductModal
        t={t}
        producto={selectedProduct}
        productos={c.products}
        onSelect={c.abrirProducto}
        onClose={c.cerrarProducto}
        onAdd={c.addToCart}
        onConsultar={(p) => enviarPedidoPorWhatsApp(store, `Hola ${store.name}, quiero consultar por "${p.name}".`)}
      />

      {/* Modal rápido para elegir o actualizar dirección de entrega */}
      {modalDireccion && (
        <div
          className="fixed inset-0 z-[100] bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setModalDireccion(false)}
        >
          <form
            onSubmit={guardarDireccion}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl sm:rounded-3xl p-5 flex flex-col gap-3 shadow-2xl text-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Dirección de entrega</h3>
              <button
                type="button"
                onClick={() => setModalDireccion(false)}
                aria-label="Cerrar"
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Se guarda para tus pedidos en {store.name} y en todo BogaHub.
            </p>
            <input
              type="text"
              autoFocus
              value={dirInput}
              onChange={(e) => setDirInput(e.target.value)}
              placeholder="Ej. Jr. Ucayali 420, frente al parque..."
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:border-slate-500"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={usarUbicacionGps}
                disabled={ubicando}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 active:scale-95 transition disabled:opacity-60 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">my_location</span>
                {ubicando ? 'Ubicándote…' : 'Usar mi ubicación GPS'}
              </button>
              {dirInput.trim() && (
                <button
                  type="button"
                  onClick={() => { setDirInput(''); setUbicMsg(''); }}
                  className="text-xs font-semibold text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  Limpiar
                </button>
              )}
            </div>
            {ubicMsg && <p className="text-xs text-slate-500">{ubicMsg}</p>}
            <button
              type="submit"
              className="w-full py-3 rounded-full font-extrabold text-sm text-white mt-1 active:scale-[0.99] transition cursor-pointer shadow-sm"
              style={{ background: t.primary, color: t.onPrimary }}
            >
              Guardar dirección
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
