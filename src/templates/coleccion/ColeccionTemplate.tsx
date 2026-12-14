'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StoreConfig } from '@/lib/stores.config';
import { filtrarProductosTienda } from '@/lib/busqueda';
import { useTrackStoreSearch } from '@/lib/useTrackStoreSearch';
import { enviarPedidoPorWhatsApp, tieneWhatsApp } from '@/lib/whatsapp';
import StoreFloatingActions from '@/components/StoreFloatingActions';
import { useCatalogo } from '../shared/useCatalogo';
import { soles, soloConsulta, type Producto } from '../shared/tokens';
import {
  BotonFavorito, IgvTag, ProductModal, CartPanel, ContactPanel, PerfilPanel, BottomNav,
} from '../shared/CatalogoUI';
import { AddedToast } from '../shared/AddFeedback';
import { useTabRuta } from '../shared/useTabRuta';
import { slugCategoria } from '@/lib/rutasTienda';
import FotoCiclica from '../shared/FotoCiclica';
import BannerSlider from '../shared/BannerSlider';
import IconoWhatsApp from '../shared/IconoWhatsApp';
import { porcentajeOferta } from '@/lib/ofertas';
import { textoOtrosPrecios } from '@/lib/preciosMoneda';

interface Props {
  store: StoreConfig;
  initialProductId?: string;
  initialTab?: string;
  initialCategory?: string;
}

/**
 * Plantilla "Colección" — Ropa, lentes, calzado y accesorios (inspirada en Secont).
 *
 * Estética editorial limpia en azul petróleo (#001f2e) + blanco + escenario estudio (#eceeec):
 *  - Cabecera compacta en petróleo con buscador, cuenta y carrito.
 *  - Hero con pieza destacada (o banner limpio si el dueño subió arte propio).
 *  - Filtros horizontales tipo píldora con conteo por categoría.
 *  - Grilla 2 columnas en celular / 3 en escritorio, tarjetas con fondo estudio
 *    y botón píldora "Pedir" con ícono de WhatsApp.
 */
export default function ColeccionTemplate({ store, initialProductId, initialTab, initialCategory }: Props) {
  const t = store.theme;
  const petroleo = t.primary || '#001f2e';
  const escenario = t.surfaceContainer || '#eceeec';
  const hueso = t.surfaceContainerLow || '#f4f5f3';
  const tinta = t.onBackground || '#0a1a22';
  const tintaSuave = t.onSurfaceVariant || '#4a5d66';

  const limpio = store.hideHeroText === true || (store.slug !== 'coleccion' && store.template !== 'coleccion');
  const c = useCatalogo(store, initialProductId);

  const [activeTab, setActiveTab] = useTabRuta(store.slug, 'inicio' as string, initialTab);
  const categoriaInicialAplicada = useRef(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [contactoAbierto, setContactoAbierto] = useState(false);
  const [waNombre, setWaNombre] = useState('');
  const [waTelefono, setWaTelefono] = useState('');
  const [waMensaje, setWaMensaje] = useState('');

  const selectedProduct = c.detalle;
  const iniciales = store.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  const slogan = store.tagline?.trim() || '';
  const [sloganLinea1, sloganLinea2] = useMemo(() => {
    if (!slogan) return ['Mira distinto.', 'Llévalo puesto.'];
    if (slogan.includes('\n')) {
      const [first, ...rest] = slogan.split('\n').map((s) => s.trim()).filter(Boolean);
      return [first || slogan, rest.join(' ')];
    }
    const match = slogan.match(/^([^.!?]+[.!?])\s+(.+)$/);
    if (match) return [match[1], match[2]];
    return [slogan, ''];
  }, [slogan]);

  const TABS = [
    { id: 'inicio', label: 'Inicio', icon: 'home' },
    { id: 'catalogo', label: 'Colección', icon: 'grid_view' },
    { id: 'pedidos', label: 'Pedido', icon: 'shopping_bag' },
  ] as const;

  // Conteo de productos por categoría para mostrar en cada píldora ("Todos 11", "Deportivos 3"...)
  const conteoPorCategoria = useMemo(() => {
    const counts: Record<string, number> = { all: c.products.length, __combos__: c.combosYOfertas.length };
    for (const cat of c.categoriasEfectivas) {
      const ch = cat.id.toLowerCase().trim();
      const cn = cat.label.toLowerCase().trim();
      counts[cat.id] = c.products.filter((p) => {
        const pc = (p.category || '').toLowerCase().trim();
        return pc === ch || pc === cn;
      }).length;
    }
    return counts;
  }, [c.products, c.combosYOfertas, c.categoriasEfectivas]);

  const productosVisibles = useMemo(() => {
    if (!searchQuery.trim()) return c.filtered;
    return filtrarProductosTienda(c.filtered, searchQuery, (p) => ({
      name: p.name,
      description: p.desc,
      category: p.category,
    }));
  }, [c.filtered, searchQuery]);
  useTrackStoreSearch(searchQuery, productosVisibles.length, store.slug, !c.cargando);

  // Banner destacado: primero combos y ofertas en stock; si no hay, los últimos agregados.
  const destacadosBanner = useMemo(() => {
    const enStock = c.products.filter((p) => !p.agotado && !p.reservable);
    const ofertas = c.combosYOfertas.filter((p) => !p.agotado && !p.reservable);
    if (ofertas.length > 0) return ofertas.slice(0, 6);
    const ultimos = enStock.some((p) => p.creado)
      ? [...enStock].filter((p) => p.creado).sort((a, b) => String(b.creado).localeCompare(String(a.creado)))
      : [...enStock].reverse();
    return (ultimos.length > 0 ? ultimos : enStock).slice(0, 6);
  }, [c.products, c.combosYOfertas]);

  const nombreCategoriaDe = (p: Producto) => {
    const pc = (p.category || '').toLowerCase().trim();
    const found = c.categoriasEfectivas.find(
      (cat) => cat.id.toLowerCase().trim() === pc || cat.label.toLowerCase().trim() === pc
    );
    return found?.label || (p.category ? p.category.charAt(0).toUpperCase() + p.category.slice(1) : 'Colección');
  };

  const abrirWhatsAppDirecto = (texto: string) => {
    if (!tieneWhatsApp(store)) return;
    enviarPedidoPorWhatsApp(store, texto);
  };

  const manejarPedirTarjeta = (e: React.MouseEvent, p: Producto) => {
    e.stopPropagation();
    const agotado = p.agotado === true;
    const reservable = p.reservable === true;
    if (agotado && !reservable) return;

    if (reservable) {
      c.abrirProducto(p);
      return;
    }

    if (soloConsulta(p) && c.whatsappVisible) {
      abrirWhatsAppDirecto(`Hola ${store.name}, me interesa este producto: *${p.name}*. ¿Me confirmas precio y stock?`);
      return;
    }

    if (p.presentaciones && p.presentaciones.length > 0) {
      c.abrirProducto(p);
      return;
    }

    c.addToCart(p);
    setRecentlyAddedId(p.id);
    setTimeout(() => {
      setRecentlyAddedId((prev) => (prev === p.id ? null : prev));
    }, 1100);
  };

  // Aplicar categoría inicial cuando se entra directo a /<tienda>/<categoria> (ej. /kinggorilla/ropa).
  useEffect(() => {
    if (!initialCategory || categoriaInicialAplicada.current) return;
    const obj = slugCategoria(initialCategory);
    const match = c.categoriasEfectivas.find(
      (cat) => slugCategoria(cat.id) === obj || slugCategoria(cat.label) === obj
    );
    if (match) {
      c.setActiveCategory(match.id);
      categoriaInicialAplicada.current = true;
    } else if (!c.cargando) {
      c.setActiveCategory(initialCategory);
      categoriaInicialAplicada.current = true;
    }
  }, [initialCategory, c.categoriasEfectivas, c.cargando]);

  // Sincronizar botón atrás/adelante del navegador para rutas de categoría (/<tienda>/ropa, /<tienda>/calzado…).
  useEffect(() => {
    const alVolver = () => {
      if (window.location.pathname.startsWith('/preview/')) return;
      const partes = window.location.pathname.split('/').filter(Boolean);
      if (partes[0] !== store.slug) return;
      if (partes[1] === 'producto') return;
      if (!partes[1] || ['catalogo', 'pedidos', 'contacto', 'perfil'].includes(partes[1])) {
        c.setActiveCategory('all');
        return;
      }
      const obj = slugCategoria(partes[1]);
      const match = c.categoriasEfectivas.find(
        (cat) => slugCategoria(cat.id) === obj || slugCategoria(cat.label) === obj
      );
      if (match) {
        c.setActiveCategory(match.id);
        setActiveTab('catalogo');
      }
    };
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, [store.slug, c.categoriasEfectivas, setActiveTab]);

  const seleccionarCategoria = (catId: string) => {
    c.setActiveCategory(catId);
    if (activeTab !== 'catalogo') {
      setActiveTab('catalogo');
    }
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/preview/')) {
      const cat = c.categoriasEfectivas.find((x) => x.id === catId);
      const slug = cat ? slugCategoria(cat.id || cat.label) : slugCategoria(catId);
      const ruta = catId === 'all' || catId === '__combos__' || !slug
        ? `/${store.slug}/catalogo`
        : `/${store.slug}/${slug}`;
      if (window.location.pathname !== ruta) window.history.pushState(null, '', ruta);
    }
  };

  const irAColeccion = (catId?: string) => {
    seleccionarCategoria(catId || 'all');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderTarjeta = (p: Producto, idx: number) => {
    const pct = p.priceAnterior && p.priceAnterior > p.price ? porcentajeOferta(p.price, p.priceAnterior) : 0;
    const agotado = p.agotado === true;
    const reservable = p.reservable === true;
    const masBarata = p.presentaciones?.length
      ? p.presentaciones.reduce((a, b) => (b.price < a.price ? b : a))
      : null;
    const precioMostrado = Number(masBarata ? masBarata.price : p.price) || 0;
    const otrosPreciosTexto = !p.sinPrecio
      ? textoOtrosPrecios(masBarata ? masBarata.preciosMoneda : p.preciosMoneda)
      : '';
    const enCarrito = c.cartItems
      .filter((item) => item.producto.id === p.id)
      .reduce((sum, item) => sum + item.qty, 0);
    const recienAgregado = recentlyAddedId === p.id;
    const esConsulta = soloConsulta(p);

    return (
      <li
        key={p.id}
        className="flex flex-col h-full rounded-2xl bg-white border border-black/[0.06] shadow-[0_2px_12px_rgba(0,0,0,0.03)] overflow-hidden transition-shadow hover:shadow-[0_6px_20px_rgba(0,0,0,0.07)]"
      >
        {/* Imagen del producto */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => c.abrirProducto(p)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              c.abrirProducto(p);
            }
          }}
          className="group relative w-full aspect-square overflow-hidden cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{
            background: '#f6f7f8',
            outlineColor: petroleo,
          }}
        >
          <FotoCiclica
            fotos={p.images && p.images.length > 0 ? p.images : [p.image]}
            alt={p.name}
            className={`w-full h-full object-cover transition-all duration-500 ease-out group-hover:scale-105 ${agotado && !reservable ? 'opacity-45 grayscale' : ''}`}
          />

          {/* Etiqueta superior izquierda (Nuevo / -XX% / Agotado / Reserva) */}
          {agotado && !reservable ? (
            <span
              className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-wide text-white"
              style={{ background: '#64748b' }}
            >
              Agotado
            </span>
          ) : reservable ? (
            <span
              className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-wide text-white"
              style={{ background: petroleo }}
            >
              Reserva
            </span>
          ) : Number(pct) > 0 ? (
            <span
              className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-wide text-white"
              style={{ background: petroleo }}
            >
              -{pct}%
            </span>
          ) : idx < 2 ? (
            <span
              className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-wide text-white"
              style={{ background: petroleo }}
            >
              Nuevo
            </span>
          ) : null}

          {/* Favorito */}
          <div className="absolute top-2 right-2 z-10">
            <BotonFavorito producto={p} />
          </div>
        </div>

        {/* Info + botón */}
        <div className="p-3 sm:p-3.5 flex-1 flex flex-col">
          <div
            onClick={() => c.abrirProducto(p)}
            className="flex-1 flex flex-col cursor-pointer"
          >
            <span className="text-[11px] uppercase tracking-wider truncate" style={{ color: tintaSuave }}>
              {nombreCategoriaDe(p)}
            </span>
            <h3
              className="mt-0.5 text-[14.5px] sm:text-[15.5px] font-medium leading-snug tracking-[-0.01em] line-clamp-2"
              style={{ color: tinta }}
            >
              {p.name}
            </h3>

            <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
              {soloConsulta(p) ? (
                <span className="text-[14px] font-semibold" style={{ color: petroleo }}>
                  Consultar
                </span>
              ) : (
                <>
                  <span className="text-[15px] sm:text-[16px] font-semibold tabular-nums" style={{ color: tinta }}>
                    {masBarata ? `Desde ${soles(precioMostrado)}` : soles(precioMostrado)}
                  </span>
                  {p.priceAnterior && p.priceAnterior > precioMostrado && (
                    <span className="text-[12px] line-through tabular-nums" style={{ color: tintaSuave }}>
                      {soles(p.priceAnterior)}
                    </span>
                  )}
                </>
              )}
            </div>

            {otrosPreciosTexto && (
              <span className="text-[11px] font-medium mt-0.5" style={{ color: tintaSuave }}>
                {otrosPreciosTexto}
              </span>
            )}
            <IgvTag t={t} p={p} className="mt-0.5" />
          </div>

          {/* Botón píldora Agregar / Consultar */}
          <button
            type="button"
            disabled={agotado && !reservable}
            onClick={(e) => manejarPedirTarjeta(e, p)}
            className="mt-3 w-full min-h-[38px] px-3.5 rounded-full border active:scale-[0.97] transition-all flex items-center justify-center gap-1.5 text-[13.5px] font-medium disabled:opacity-45 disabled:cursor-not-allowed"
            style={
              recienAgregado
                ? { background: '#16a34a', borderColor: '#16a34a', color: '#ffffff' }
                : { background: '#ffffff', borderColor: 'rgba(0, 31, 46, 0.14)', color: tinta }
            }
          >
            {agotado && !reservable ? (
              <span>Agotado</span>
            ) : reservable ? (
              <>
                <span className="material-symbols-outlined text-[17px]" style={{ color: petroleo }}>event_available</span>
                <span>Reservar</span>
              </>
            ) : recienAgregado ? (
              <>
                <span className="material-symbols-outlined text-[17px]">check</span>
                <span>¡Agregado!</span>
              </>
            ) : esConsulta ? (
              <>
                <IconoWhatsApp className="w-[16px] h-[16px] text-[#128c4b] shrink-0" />
                <span>Consultar</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[17px]" style={{ color: petroleo }}>
                  {p.presentaciones && p.presentaciones.length > 0 ? 'tune' : 'add_shopping_cart'}
                </span>
                <span>
                  {p.presentaciones && p.presentaciones.length > 0
                    ? 'Elegir opción'
                    : enCarrito > 0
                      ? `Agregar (${enCarrito})`
                      : 'Agregar'}
                </span>
              </>
            )}
          </button>
        </div>
      </li>
    );
  };

  return (
    <div
      className="min-h-screen w-full antialiased"
      style={{
        background: t.background || '#ffffff',
        color: tinta,
        fontFamily: "'Jost', 'Plus Jakarta Sans', system-ui, sans-serif",
      }}
    >
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Jost:wght@300;400;500;600;700;800&display=swap');
        .coleccion-espejo {
          background: linear-gradient(90deg, #f3c34a 0%, #ff7a1c 28%, #e5352b 55%, #c2412a 70%, #79bd4b 100%);
        }
      `}</style>

      {/* Modal Vista Rápida */}
      {selectedProduct && (
        <ProductModal
          t={t}
          producto={selectedProduct}
          productos={c.products}
          onClose={c.cerrarProducto}
          onAdd={c.addToCart}
        />
      )}

      <AddedToast t={t} onVerPedido={() => setActiveTab('pedidos')} />

      {/* ─── CABECERA ─── */}
      <header
        className="sticky top-0 z-50 border-b transition-shadow"
        style={{
          background: petroleo,
          color: '#ffffff',
          borderColor: 'rgba(255,255,255,0.12)',
        }}
      >
        <div className="max-w-[1240px] mx-auto px-3 sm:px-8 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-3">
          {/* Logo / Nombre */}
          <button
            type="button"
            onClick={() => { setActiveTab('inicio'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 text-left"
          >
            {store.logoImage ? (
              <img
                src={store.logoImage}
                alt={store.name}
                className="h-12 w-12 sm:h-14 sm:w-14 object-contain shrink-0"
              />
            ) : (
              <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-full bg-white/15 ring-2 ring-white/30 shadow-md flex items-center justify-center text-base sm:text-lg font-bold tracking-wider shrink-0">
                {iniciales}
              </div>
            )}
            {(() => {
              const palabras = store.name.trim().split(/\s+/);
              if (palabras.length >= 2) {
                const mitad = Math.ceil(palabras.length / 2);
                return (
                  <span className="flex flex-col leading-[1.02] text-[18px] sm:text-[22px] font-extrabold tracking-tight text-white min-w-0">
                    <span className="truncate">{palabras.slice(0, mitad).join(' ')}</span>
                    <span className="truncate">{palabras.slice(mitad).join(' ')}</span>
                  </span>
                );
              }
              return (
                <span className="text-[19px] sm:text-[23px] font-extrabold tracking-tight leading-[1.08] text-white line-clamp-2">
                  {store.name}
                </span>
              );
            })()}
          </button>

          {/* Navegación escritorio */}
          <nav className="hidden md:flex items-center gap-7 text-[15px] text-white/75">
            <button
              type="button"
              onClick={() => { setActiveTab('inicio'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              className={`hover:text-white transition-colors ${activeTab === 'inicio' ? 'text-white font-medium' : ''}`}
            >
              Inicio
            </button>
            <button
              type="button"
              onClick={() => irAColeccion()}
              className={`hover:text-white transition-colors ${activeTab === 'catalogo' ? 'text-white font-medium' : ''}`}
            >
              Colección
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('inicio');
                setTimeout(() => document.getElementById('como-pedir')?.scrollIntoView({ behavior: 'smooth' }), 40);
              }}
              className="hover:text-white transition-colors"
            >
              Cómo pedir
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('inicio');
                setTimeout(() => document.getElementById('confianza')?.scrollIntoView({ behavior: 'smooth' }), 40);
              }}
              className="hover:text-white transition-colors"
            >
              Garantía
            </button>
            <button
              type="button"
              onClick={() => setContactoAbierto(true)}
              className="hover:text-white transition-colors"
            >
              Contacto
            </button>
          </nav>

          {/* Acciones derecha */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <StoreFloatingActions store={store} variant="encabezado" />
            <button
              type="button"
              onClick={() => {
                setShowSearch((prev) => !prev);
                if (activeTab !== 'inicio' && activeTab !== 'catalogo') setActiveTab('catalogo');
              }}
              aria-label="Buscar en la colección"
              className="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center hover:bg-white/10 transition-colors"
            >
              <span className="material-symbols-outlined text-[19px]">search</span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('perfil'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              aria-label="Mi perfil"
              title="Mi perfil"
              className={`w-9 h-9 rounded-full border hidden md:flex items-center justify-center transition-colors ${activeTab === 'perfil' ? 'bg-white border-white' : 'border-white/20 hover:bg-white/10'}`}
              style={activeTab === 'perfil' ? { color: petroleo } : undefined}
            >
              <span className="material-symbols-outlined text-[19px]">person</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pedidos')}
              className="h-9 px-3.5 rounded-full bg-white text-[13.5px] font-medium flex items-center gap-1.5 hover:bg-[#e3eaec] active:scale-95 transition-all"
              style={{ color: petroleo }}
            >
              <span className="material-symbols-outlined text-[17px]">shopping_bag</span>
              <span className="hidden sm:inline">Pedido</span>
              {c.cartCount > 0 && (
                <span
                  className="ml-0.5 min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold flex items-center justify-center text-white"
                  style={{ background: petroleo }}
                >
                  {c.cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Barra de búsqueda desplegable */}
        {showSearch && (
          <div className="border-t border-white/12 px-4 sm:px-8 py-2.5" style={{ background: petroleo }}>
            <div className="max-w-[1240px] mx-auto flex items-center gap-2">
              <div className="relative flex-1">
                <span className="material-symbols-outlined text-[18px] text-white/50 absolute left-3.5 top-1/2 -translate-y-1/2">
                  search
                </span>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar prenda, modelo o accesorio..."
                  autoFocus
                  className="w-full h-10 pl-10 pr-4 rounded-full bg-white/10 border border-white/20 text-white placeholder:text-white/55 text-[14px] focus:outline-none focus:border-white/50"
                />
              </div>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-xs text-white/75 hover:text-white px-2"
                >
                  Limpiar
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* ─── CONTENIDO PRINCIPAL ─── */}
      <main className="pb-24 md:pb-0">
        {activeTab === 'pedidos' ? (
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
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
              onIrAlMenu={() => setActiveTab('catalogo')}
              whatsappVisible={c.whatsappVisible}
              entregaDisponible={store.entrega}
              catalogo
            />
          </div>
        ) : activeTab === 'contacto' ? (
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
            <ContactPanel
              t={t}
              catalogo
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
          </div>
        ) : activeTab === 'perfil' ? (
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
            <PerfilPanel storeSlug={store.slug} storeName={store.name} />
          </div>
        ) : (
          <>
            {/* ─── HERO ─── */}
            {activeTab === 'inicio' && (
              <section
                className="relative overflow-hidden text-white"
                style={{ background: petroleo }}
              >
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: 'radial-gradient(60% 70% at 75% 45%, rgba(40, 98, 120, 0.35), transparent 70%)',
                  }}
                />

                {limpio && store.heroImage ? (
                  <div className="max-w-[1240px] mx-auto px-4 sm:px-8 py-6 sm:py-10 relative">
                    <div className="rounded-2xl overflow-hidden aspect-[16/9] sm:aspect-[21/9] bg-black/20">
                      <img
                        src={store.heroImage}
                        alt={store.heroAlt || store.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="max-w-[1240px] mx-auto px-4 sm:px-8 py-9 sm:py-16 relative grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 items-center">
                    <div className="md:col-span-6">
                      <h1 className="text-[2.35rem] sm:text-[3.5rem] lg:text-[4.25rem] font-medium leading-[1.03] tracking-[-0.03em]">
                        {sloganLinea1}
                        {sloganLinea2 && (
                          <>
                            <br />
                            <span className="font-light text-white/75">{sloganLinea2}</span>
                          </>
                        )}
                      </h1>
                      <p className="mt-4 sm:mt-5 text-[15.5px] sm:text-[18px] text-white/75 max-w-[36ch] leading-relaxed">
                        Ropa y accesorios seleccionados. Elige tu modelo y pídelo directo por WhatsApp.
                      </p>
                      <div className="mt-6 sm:mt-8 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:gap-3">
                        <button
                          type="button"
                          onClick={() => irAColeccion()}
                          className="min-h-[44px] sm:min-h-[46px] px-3 sm:px-5 rounded-full bg-white font-medium text-[13px] sm:text-[15px] inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:bg-[#e3eaec] active:scale-[0.97] transition-all whitespace-nowrap"
                          style={{ color: petroleo }}
                        >
                          <span>Ver colección</span>
                          <span className="material-symbols-outlined text-[16px] sm:text-[18px]">arrow_forward</span>
                        </button>
                        {c.whatsappVisible && (
                          <button
                            type="button"
                            onClick={() => setContactoAbierto(true)}
                            className="min-h-[44px] sm:min-h-[46px] px-3 sm:px-5 rounded-full border border-white/40 text-white font-medium text-[13px] sm:text-[15px] inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:border-white hover:bg-white/10 active:scale-[0.97] transition-all whitespace-nowrap"
                          >
                            <IconoWhatsApp className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px] shrink-0" />
                            <span className="sm:hidden">WhatsApp</span>
                            <span className="hidden sm:inline">Escribir por WhatsApp</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Pieza destacada: combos/ofertas o últimos agregados */}
                    {destacadosBanner.length > 0 && (
                      <div className="md:col-span-6">
                        <BannerSlider
                          slides={destacadosBanner.map((pieza) => {
                            const pctBanner = pieza.priceAnterior && pieza.priceAnterior > pieza.price
                              ? porcentajeOferta(pieza.price, pieza.priceAnterior)
                              : 0;
                            const etiquetaBanner = pieza.esCombo
                              ? '🔥 Combo'
                              : Number(pctBanner) > 0
                                ? `-${pctBanner}% Oferta`
                                : 'Recién llegado';
                            return {
                              key: pieza.id,
                              contenido: (
                                <div className={destacadosBanner.length > 1 ? 'pb-6' : ''}>
                                  <div
                                    onClick={() => c.abrirProducto(pieza)}
                                    className="group cursor-pointer rounded-[14px] aspect-[16/11] overflow-hidden relative shadow-lg"
                                    style={{ background: escenario }}
                                  >
                                    <img
                                      src={pieza.image}
                                      alt={pieza.name}
                                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                                    />
                                    <span
                                      className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide text-white shadow-sm"
                                      style={{ background: pieza.esCombo || Number(pctBanner) > 0 ? '#dc2626' : petroleo }}
                                    >
                                      {etiquetaBanner}
                                    </span>
                                  </div>
                                  <div className="mt-3 flex items-end justify-between gap-4">
                                    <div className="min-w-0">
                                      <span className="block text-[12px] uppercase tracking-[0.14em] text-white/70">
                                        {nombreCategoriaDe(pieza)}
                                      </span>
                                      <strong className="block text-[17px] font-medium truncate">
                                        {pieza.name}
                                      </strong>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => c.abrirProducto(pieza)}
                                      className="shrink-0 text-[14.5px] font-medium text-white underline underline-offset-4 decoration-white/40 hover:decoration-white inline-flex items-center gap-1"
                                    >
                                      <span>Ver detalle</span>
                                      <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                                    </button>
                                  </div>
                                </div>
                              ),
                            };
                          })}
                        />
                      </div>
                    )}
                  </div>
                )}
                <span className="coleccion-espejo block h-[3px] w-full opacity-90" aria-hidden="true" />
              </section>
            )}

            {/* ─── CARRUSELES POR CATEGORÍA EN INICIO ─── */}
            {activeTab === 'inicio' && (
              <section id="coleccion" className="py-8 sm:py-12 space-y-10">
                <div className="max-w-[1240px] mx-auto px-4 sm:px-8 space-y-10">
                  {c.cargando ? (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      {[1, 2, 3, 4].map((n) => (
                        <div key={n} className="animate-pulse rounded-2xl bg-white p-3">
                          <div className="aspect-square rounded-xl" style={{ background: escenario }} />
                          <div className="h-4 w-3/4 rounded mt-3" style={{ background: escenario }} />
                          <div className="h-9 w-full rounded-full mt-3" style={{ background: escenario }} />
                        </div>
                      ))}
                    </div>
                  ) : c.categoriasEfectivas.length > 0 ? (
                    c.categoriasEfectivas.map((cat) => {
                      const ch = cat.id.toLowerCase().trim();
                      const cn = cat.label.toLowerCase().trim();
                      const prodsCat = c.products.filter((p) => {
                        const pc = (p.category || '').toLowerCase().trim();
                        return pc === ch || pc === cn;
                      });
                      if (prodsCat.length === 0) return null;
                      return (
                        <div key={cat.id}>
                          <div className="flex items-center justify-between gap-3 mb-4">
                            <h2
                              className="text-[1.35rem] sm:text-[1.75rem] font-medium tracking-[-0.02em]"
                              style={{ color: tinta }}
                            >
                              {cat.label}
                            </h2>
                            <button
                              type="button"
                              onClick={() => irAColeccion(cat.id)}
                              className="text-[13.5px] font-medium inline-flex items-center gap-1 hover:underline"
                              style={{ color: petroleo }}
                            >
                              <span>Ver todo</span>
                              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                            </button>
                          </div>
                          <ul className="hide-scrollbar flex gap-3.5 sm:gap-5 overflow-x-auto snap-x snap-mandatory pb-2 list-none p-0 m-0">
                            {prodsCat.slice(0, 10).map((p, idx) => (
                              <div key={p.id} className="w-[172px] sm:w-[230px] shrink-0 snap-start">
                                {renderTarjeta(p, idx)}
                              </div>
                            ))}
                          </ul>
                        </div>
                      );
                    })
                  ) : (
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <h2
                          className="text-[1.35rem] sm:text-[1.75rem] font-medium tracking-[-0.02em]"
                          style={{ color: tinta }}
                        >
                          La colección
                        </h2>
                        <button
                          type="button"
                          onClick={() => irAColeccion()}
                          className="text-[13.5px] font-medium inline-flex items-center gap-1 hover:underline"
                          style={{ color: petroleo }}
                        >
                          <span>Ver todo</span>
                          <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                        </button>
                      </div>
                      <ul className="hide-scrollbar flex gap-3.5 sm:gap-5 overflow-x-auto snap-x snap-mandatory pb-2 list-none p-0 m-0">
                        {productosVisibles.slice(0, 10).map((p, idx) => (
                          <div key={p.id} className="w-[172px] sm:w-[230px] shrink-0 snap-start">
                            {renderTarjeta(p, idx)}
                          </div>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* ─── CATÁLOGO COMPLETO (PESTAÑA COLECCIÓN) ─── */}
            {activeTab === 'catalogo' && (
            <section id="coleccion" className="py-5 sm:py-10">
              <div className="max-w-[1240px] mx-auto px-4 sm:px-8">
                {/* Cabecera de sección */}
                <div className="flex items-baseline justify-between gap-3 mb-4 sm:mb-6">
                  <h2
                    className="text-[1.5rem] sm:text-[2.25rem] font-medium tracking-[-0.025em] leading-[1.1]"
                    style={{ color: tinta }}
                  >
                    Catálogo
                  </h2>
                  <span className="text-[13px] font-medium tabular-nums" style={{ color: tintaSuave }}>
                    {productosVisibles.length} {productosVisibles.length === 1 ? 'producto' : 'productos'}
                  </span>
                </div>

                {/* Filtros tipo píldora horizontales con conteo */}
                <div
                  role="group"
                  aria-label="Filtrar por categoría"
                  className="hide-scrollbar flex gap-2 overflow-x-auto pb-1 mb-5 sm:mb-7 -mx-1 px-1"
                >
                  {c.categoryTabs.map((tab) => {
                    const activo = c.activeCategory === tab.id;
                    const count = conteoPorCategoria[tab.id] ?? 0;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        aria-pressed={activo}
                        onClick={() => seleccionarCategoria(tab.id)}
                        className="flex-none inline-flex items-center gap-2 min-h-[38px] sm:min-h-[42px] px-4 rounded-full border text-[13.5px] sm:text-[14.5px] transition-all active:scale-[0.97]"
                        style={
                          activo
                            ? { background: petroleo, borderColor: petroleo, color: '#ffffff' }
                            : { background: '#ffffff', borderColor: 'rgba(0, 31, 46, 0.14)', color: tinta }
                        }
                      >
                        <span>{tab.label}</span>
                        <small className="text-[12px] opacity-60 tabular-nums">{count}</small>
                      </button>
                    );
                  })}
                </div>

                {/* Grilla de productos */}
                {c.cargando ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <div key={n} className="animate-pulse rounded-2xl bg-white p-3">
                        <div className="aspect-square rounded-xl" style={{ background: escenario }} />
                        <div className="h-4 w-3/4 rounded mt-3" style={{ background: escenario }} />
                        <div className="h-3 w-1/2 rounded mt-2" style={{ background: escenario }} />
                        <div className="h-9 w-full rounded-full mt-3" style={{ background: escenario }} />
                      </div>
                    ))}
                  </div>
                ) : productosVisibles.length === 0 ? (
                  <div
                    className="py-12 px-6 text-center rounded-2xl border border-dashed flex flex-col items-center gap-4 bg-white/60"
                    style={{ borderColor: 'rgba(0, 31, 46, 0.18)' }}
                  >
                    <span className="material-symbols-outlined text-[40px]" style={{ color: 'rgba(0,31,46,0.35)' }}>
                      inventory_2
                    </span>
                    <p className="text-[15px]" style={{ color: tintaSuave }}>
                      <strong className="font-medium" style={{ color: tinta }}>
                        No encontramos productos aquí.
                      </strong>
                      <br />
                      Prueba con otra categoría o escríbenos para ver más opciones.
                    </p>
                    {searchQuery ? (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="min-h-[42px] px-5 rounded-full text-white text-[14px] font-medium"
                        style={{ background: petroleo }}
                      >
                        Ver todo el catálogo
                      </button>
                    ) : c.whatsappVisible ? (
                      <button
                        type="button"
                        onClick={() => abrirWhatsAppDirecto(`Hola ${store.name}, quisiera ver modelos disponibles.`)}
                        className="min-h-[42px] px-5 rounded-full text-white text-[14px] font-medium inline-flex items-center gap-2"
                        style={{ background: petroleo }}
                      >
                        <IconoWhatsApp className="w-[17px] h-[17px]" />
                        <span>Pedir fotos por WhatsApp</span>
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5 list-none p-0 m-0">
                    {productosVisibles.map((p, idx) => renderTarjeta(p, idx))}
                  </ul>
                )}
              </div>
            </section>
            )}

            {activeTab === 'inicio' && (
              <>
            {/* ─── CÓMO PEDIR ─── */}
            <section id="como-pedir" className="py-14 sm:py-20" style={{ background: hueso }}>
              <div className="max-w-[1240px] mx-auto px-4 sm:px-8">
                <h2
                  className="text-[1.85rem] sm:text-[2.75rem] font-medium tracking-[-0.03em]"
                  style={{ color: tinta }}
                >
                  Pedir es así de simple
                </h2>
                <ol className="mt-8 sm:mt-12 grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-10 list-none p-0">
                  {[
                    { n: '1', title: 'Elige tu modelo', desc: 'Revisa la colección y toca el que más te guste.' },
                    { n: '2', title: 'Toca “Pedir”', desc: 'Agrega al pedido o escríbenos con el modelo ya listo.' },
                    { n: '3', title: 'Coordina y recíbelo', desc: 'Te confirmamos talla, stock y la forma de entrega.' },
                  ].map((step) => (
                    <li
                      key={step.n}
                      className="pt-5 border-t"
                      style={{ borderColor: 'rgba(0, 31, 46, 0.12)' }}
                    >
                      <span
                        className="block text-[2.5rem] sm:text-[3.25rem] font-light leading-none mb-3 sm:mb-5 tabular-nums"
                        style={{ color: petroleo }}
                      >
                        {step.n}
                      </span>
                      <h3 className="text-[18px] sm:text-[20px] font-medium mb-1.5" style={{ color: tinta }}>
                        {step.title}
                      </h3>
                      <p className="text-[14.5px] sm:text-[15.5px] max-w-[32ch]" style={{ color: tintaSuave }}>
                        {step.desc}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            </section>

            {/* ─── CONFIANZA / GARANTÍA ─── */}
            <section id="confianza" className="py-14 sm:py-20">
              <div className="max-w-[1240px] mx-auto px-4 sm:px-8 grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12">
                <div className="md:col-span-4">
                  <h2
                    className="text-[1.85rem] sm:text-[2.75rem] font-medium tracking-[-0.03em] leading-[1.08]"
                    style={{ color: tinta }}
                  >
                    Compra con tranquilidad
                  </h2>
                </div>
                <dl className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-7 sm:gap-10 m-0">
                  {[
                    { icon: 'local_shipping', title: 'Envíos rápidos', desc: 'Delivery en la ciudad y envíos a provincia por agencia.' },
                    { icon: 'verified_user', title: 'Garantía de cambio', desc: 'Si llega con algún detalle o necesitas otra talla, lo cambiamos.' },
                    { icon: 'checkroom', title: 'Calidad seleccionada', desc: 'Prendas y accesorios revisados antes de cada envío.' },
                    { icon: 'chat', title: 'Te asesoramos', desc: 'Fotos reales, medidas y recomendaciones antes de que compres.' },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="pt-4 border-t"
                      style={{ borderColor: 'rgba(0, 31, 46, 0.12)' }}
                    >
                      <dt className="flex items-center gap-2.5 text-[17px] font-medium" style={{ color: tinta }}>
                        <span className="material-symbols-outlined text-[22px]" style={{ color: petroleo }}>
                          {item.icon}
                        </span>
                        <span>{item.title}</span>
                      </dt>
                      <dd className="mt-2 ml-0 text-[14.5px]" style={{ color: tintaSuave }}>
                        {item.desc}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>

            {/* ─── CONTACTO ─── */}
            <section className="relative text-white py-14 sm:py-20" style={{ background: petroleo }}>
              <div className="max-w-[1240px] mx-auto px-4 sm:px-8 grid grid-cols-1 md:grid-cols-12 gap-10 items-end">
                <div className="md:col-span-7">
                  <h2 className="text-[2.2rem] sm:text-[3.5rem] font-medium leading-[1.03] tracking-[-0.035em]">
                    ¿Ya elegiste?
                    <br />
                    Escríbenos.
                  </h2>
                  <p className="mt-4 text-white/75 text-[15.5px] max-w-[38ch]">
                    Respondemos por WhatsApp con precio, stock y fotos del modelo que te interesa.
                  </p>
                  {c.whatsappVisible && (
                    <button
                      type="button"
                      onClick={() => abrirWhatsAppDirecto(`Hola ${store.name}, quiero consultar sobre un producto de la colección.`)}
                      className="mt-6 w-full sm:w-auto min-h-[52px] px-7 rounded-full bg-white font-medium text-[16px] inline-flex items-center justify-center gap-2.5 hover:bg-[#e3eaec] active:scale-[0.97] transition-all tabular-nums"
                      style={{ color: petroleo }}
                    >
                      <IconoWhatsApp className="w-[20px] h-[20px] text-[#128c4b]" />
                      <span>{c.telefonoVisible || 'Escribir por WhatsApp'}</span>
                    </button>
                  )}
                </div>

                <ul className="md:col-span-5 list-none p-0 m-0">
                  {[
                    { label: 'Tienda', value: store.name, icon: 'storefront' },
                    ...(store.direccion ? [{ label: 'Dirección', value: store.direccion, icon: 'location_on' }] : []),
                    ...(store.horario ? [{ label: 'Horario', value: store.horario, icon: 'schedule' }] : []),
                  ].map((d, i, arr) => (
                    <li
                      key={d.label}
                      className={`flex gap-3.5 py-4 border-t ${i === arr.length - 1 ? 'border-b' : ''}`}
                      style={{ borderColor: 'rgba(255,255,255,0.14)' }}
                    >
                      <span className="material-symbols-outlined text-[20px] text-white/70 mt-0.5">{d.icon}</span>
                      <div>
                        <span className="block text-[11.5px] uppercase tracking-[0.08em] text-white/70">{d.label}</span>
                        <strong className="block mt-0.5 font-normal text-[15.5px]">{d.value}</strong>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              <span className="coleccion-espejo block h-[3px] w-full opacity-90 mt-14 sm:mt-20 -mb-14 sm:-mb-20" aria-hidden="true" />
            </section>
              </>
            )}
          </>
        )}
      </main>

      {/* ─── PIE DE PÁGINA ─── */}
      <footer className="py-10" style={{ background: hueso }}>
        <div className="max-w-[1240px] mx-auto px-4 sm:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {store.logoImage && (
              <img src={store.logoImage} alt={store.name} className="h-8 w-8 rounded-full object-cover" />
            )}
            <span className="font-medium text-[15px]" style={{ color: petroleo }}>
              {store.name}
            </span>
          </div>
          <p className="text-[13px]" style={{ color: tintaSuave }}>
            © {new Date().getFullYear()} {store.name}
          </p>
        </div>
      </footer>

      {/* Botón flotante de WhatsApp */}
      {c.whatsappVisible && (
        <button
          type="button"
          onClick={() => setContactoAbierto(true)}
          aria-label="Escribir por WhatsApp"
          className="fixed right-4 bottom-24 md:bottom-6 md:right-6 z-40 w-13 h-13 rounded-full bg-[#1fa855] text-white shadow-[0_10px_24px_-6px_rgba(0,31,46,0.5)] flex items-center justify-center hover:brightness-105 active:scale-95 transition-all"
        >
          <IconoWhatsApp className="w-6 h-6" />
        </button>
      )}

      {/* Tarjetita flotante de contacto / WhatsApp */}
      {contactoAbierto && (
        <div
          className="fixed inset-0 z-[105] bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setContactoAbierto(false)}
          role="dialog"
          aria-label={`Contactar a ${store.name}`}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 flex items-center justify-between text-white" style={{ background: petroleo }}>
              <div className="flex items-center gap-3 min-w-0">
                {store.logoImage ? (
                  <img src={store.logoImage} alt={store.name} className="w-9 h-9 rounded-full object-cover bg-white/10 shrink-0" />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center text-xs font-semibold shrink-0">
                    {iniciales}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-[15px] font-medium truncate">{store.name}</p>
                  <p className="text-[11.5px] text-white/75 truncate">Escríbenos directo por WhatsApp</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setContactoAbierto(false)}
                aria-label="Cerrar"
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const texto = [
                  `Hola ${store.name}, soy ${waNombre.trim() || 'un cliente'}${waTelefono.trim() ? ` (${waTelefono.trim()})` : ''}.`,
                  waMensaje.trim() || 'Quisiera consultar sobre sus productos.',
                ].join('\n\n');
                abrirWhatsAppDirecto(texto);
                setContactoAbierto(false);
              }}
              className="p-5 space-y-3.5"
            >
              {(store.direccion || store.horario) && (
                <div className="rounded-xl p-3 text-[12.5px] space-y-1" style={{ background: hueso, color: tintaSuave }}>
                  {store.direccion && (
                    <p className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px]" style={{ color: petroleo }}>location_on</span>
                      <span>{store.direccion}</span>
                    </p>
                  )}
                  {store.horario && (
                    <p className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px]" style={{ color: petroleo }}>schedule</span>
                      <span>{store.horario}</span>
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-[12px] font-medium mb-1" style={{ color: tintaSuave }}>
                  Tu nombre
                </label>
                <input
                  type="text"
                  required
                  value={waNombre}
                  onChange={(e) => setWaNombre(e.target.value)}
                  placeholder="Ej. Carlos Pérez"
                  className="w-full h-10 px-3.5 rounded-xl border border-black/15 text-[14px] focus:outline-none focus:border-black/40"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium mb-1" style={{ color: tintaSuave }}>
                  Tu WhatsApp (opcional)
                </label>
                <input
                  type="tel"
                  value={waTelefono}
                  onChange={(e) => setWaTelefono(e.target.value)}
                  placeholder="Ej. 987 654 321"
                  className="w-full h-10 px-3.5 rounded-xl border border-black/15 text-[14px] focus:outline-none focus:border-black/40"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium mb-1" style={{ color: tintaSuave }}>
                  ¿En qué te ayudamos?
                </label>
                <textarea
                  rows={2}
                  value={waMensaje}
                  onChange={(e) => setWaMensaje(e.target.value)}
                  placeholder="Consulta por tallas, modelos, envíos..."
                  className="w-full p-3 rounded-xl border border-black/15 text-[14px] resize-none focus:outline-none focus:border-black/40"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-full bg-[#1fa855] text-white font-medium text-[15px] flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.98] transition-all"
              >
                <IconoWhatsApp className="w-[18px] h-[18px]" />
                <span>Enviar por WhatsApp</span>
              </button>
            </form>
          </div>
        </div>
      )}

      <BottomNav
        t={t}
        tabs={TABS.map((tab) => ({ ...tab, id: tab.id }))}
        active={activeTab}
        cartCount={c.cartCount}
        onSelect={(id: string) => {
          setActiveTab(id as typeof activeTab);
          if (id === 'catalogo') {
            setTimeout(() => document.getElementById('coleccion')?.scrollIntoView({ behavior: 'smooth' }), 40);
          } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
      />
    </div>
  );
}
