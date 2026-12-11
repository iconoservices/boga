'use client';

import React, { useState, useMemo } from 'react';
import { StoreConfig } from '@/lib/stores.config';
import { enviarPedidoPorWhatsApp, tieneWhatsApp } from '@/lib/whatsapp';
import StoreFloatingActions from '@/components/StoreFloatingActions';
import { useCatalogo } from '../shared/useCatalogo';
import { TXT, ICON, soles, soloConsulta, type Producto } from '../shared/tokens';
import {
  CombosCarrusel, ProductModal, CartPanel, BottomNav,
  BotonFavorito, IgvTag,
} from '../shared/CatalogoUI';
import { AddedToast } from '../shared/AddFeedback';
import FotoCiclica from '../shared/FotoCiclica';
import IconoWhatsApp from '../shared/IconoWhatsApp';
import { porcentajeOferta } from '@/lib/ofertas';
import { textoOtrosPrecios } from '@/lib/preciosMoneda';

interface Props {
  store: StoreConfig;
  initialProductId?: string;
}

/**
 * Plantilla "TechHome / Servicios Múltiples" (RackTemplate).
 *
 * Mantiene el tema y datos del negocio (servicios, instalación, garantía real,
 * delivery/recojo), adaptando el diseño de tarjetas al estilo editorial limpio
 * de Colección y la cabecera/portada móvil al formato ficha-perfil.
 */
export default function RackTemplate({ store, initialProductId }: Props) {
  const t = store.theme;
  // El texto "Tu TV merece más" es de la demo: en una tienda real el banner del dueño va limpio, sin letras encima.
  const limpio = store.hideHeroText === true || store.slug !== 'rack';
  const c = useCatalogo(store, initialProductId);
  const [activeTab, setActiveTab] = useState<'inicio' | 'catalogo' | 'pedidos'>('inicio');
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [contactoAbierto, setContactoAbierto] = useState(false);
  const [waNombre, setWaNombre] = useState('');
  const [waTelefono, setWaTelefono] = useState('');
  const [waMensaje, setWaMensaje] = useState('');
  const selectedProduct = c.detalle;

  const iniciales = store.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const surface = t.surface || '#ffffff';

  const TABS = [
    { id: 'inicio', label: 'Inicio', icon: 'home' },
    { id: 'catalogo', label: 'Catálogo', icon: 'grid_view' },
    { id: 'pedidos', label: 'Pedidos', icon: 'shopping_bag' },
  ] as const;

  const irAlCatalogo = (cat?: string) => {
    setActiveTab('catalogo');
    if (cat) c.setActiveCategory(cat);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Conteo de productos por categoría para los chips del catálogo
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

  // Grupos de categorías con sus productos para la página de inicio
  const seccionesDestacadas = useMemo(() => {
    return c.categoriasEfectivas.slice(0, 3).map((cat) => ({
      ...cat,
      productos: c.products.filter((p) => p.category === cat.id).slice(0, 4),
    })).filter((s) => s.productos.length > 0);
  }, [c.categoriasEfectivas, c.products]);

  const nombreCategoriaDe = (p: Producto) => {
    const pc = (p.category || '').toLowerCase().trim();
    const found = c.categoriasEfectivas.find(
      (cat) => cat.id.toLowerCase().trim() === pc || cat.label.toLowerCase().trim() === pc
    );
    return found?.label || (p.category ? p.category.charAt(0).toUpperCase() + p.category.slice(1) : 'Catálogo');
  };

  const manejarPedirTarjeta = (e: React.MouseEvent, p: Producto) => {
    e.stopPropagation();
    const agotado = p.agotado === true;
    const reservable = p.reservable === true;
    if (agotado && !reservable) return;

    if (reservable || (p.presentaciones && p.presentaciones.length > 0)) {
      c.abrirProducto(p);
      return;
    }

    if (soloConsulta(p) && c.whatsappVisible) {
      enviarPedidoPorWhatsApp(store, `Hola ${store.name}, me interesa: *${p.name}*. ¿Me confirmas precio y disponibilidad?`);
      return;
    }

    c.addToCart(p);
    setRecentlyAddedId(p.id);
    setTimeout(() => {
      setRecentlyAddedId((prev) => (prev === p.id ? null : prev));
    }, 1100);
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
        className="flex flex-col h-full rounded-2xl border overflow-hidden shadow-[0_2px_12px_rgba(0,0,0,0.04)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)] transition-shadow"
        style={{ background: surface, borderColor: `${t.outlineVariant}55` }}
      >
        {/* Imagen cuadrada limpia */}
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
          className="group relative w-full aspect-square overflow-hidden cursor-pointer text-left"
          style={{ background: t.surfaceContainerLow || '#f6f7f8' }}
        >
          <FotoCiclica
            fotos={p.images && p.images.length > 0 ? p.images : [p.image]}
            alt={p.name}
            className={`w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 ${agotado && !reservable ? 'opacity-45 grayscale' : ''}`}
          />

          {agotado && !reservable ? (
            <span
              className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide text-white"
              style={{ background: '#64748b' }}
            >
              Agotado
            </span>
          ) : reservable ? (
            <span
              className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide"
              style={{ background: t.primary, color: t.onPrimary }}
            >
              Reserva
            </span>
          ) : Number(pct) > 0 ? (
            <span
              className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide"
              style={{ background: t.primary, color: t.onPrimary }}
            >
              -{pct}%
            </span>
          ) : idx < 2 ? (
            <span
              className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide"
              style={{ background: t.primary, color: t.onPrimary }}
            >
              Nuevo
            </span>
          ) : null}

          <div className="absolute top-2 right-2 z-10">
            <BotonFavorito producto={p} />
          </div>
        </div>

        {/* Info + Botón píldora */}
        <div className="p-3 sm:p-3.5 flex-1 flex flex-col">
          <div onClick={() => c.abrirProducto(p)} className="flex-1 flex flex-col cursor-pointer">
            <span className="text-[11px] uppercase tracking-wider truncate font-medium" style={{ color: t.onSurfaceVariant }}>
              {nombreCategoriaDe(p)}
            </span>
            <h3
              className="mt-0.5 text-[14px] sm:text-[15px] font-semibold leading-snug tracking-[-0.01em] line-clamp-2"
              style={{ color: t.onSurface }}
            >
              {p.name}
            </h3>

            <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
              {esConsulta ? (
                <span className="text-[14px] font-bold" style={{ color: t.primary }}>
                  Consultar
                </span>
              ) : (
                <>
                  <span className="text-[15px] sm:text-[16px] font-bold tabular-nums" style={{ color: t.onSurface }}>
                    {masBarata ? `Desde ${soles(precioMostrado)}` : soles(precioMostrado)}
                  </span>
                  {p.priceAnterior && p.priceAnterior > precioMostrado && (
                    <span className="text-[12px] line-through tabular-nums" style={{ color: t.onSurfaceVariant }}>
                      {soles(p.priceAnterior)}
                    </span>
                  )}
                </>
              )}
            </div>

            {otrosPreciosTexto && (
              <span className="text-[11px] font-medium mt-0.5" style={{ color: t.onSurfaceVariant }}>
                {otrosPreciosTexto}
              </span>
            )}
            <IgvTag t={t} p={p} className="mt-0.5" />
          </div>

          <button
            type="button"
            disabled={agotado && !reservable}
            onClick={(e) => manejarPedirTarjeta(e, p)}
            className="mt-3 w-full min-h-[38px] px-3.5 rounded-full border active:scale-[0.97] transition-all flex items-center justify-center gap-1.5 text-[13px] font-semibold disabled:opacity-45 disabled:cursor-not-allowed"
            style={
              recienAgregado
                ? { background: '#16a34a', borderColor: '#16a34a', color: '#ffffff' }
                : { background: surface, borderColor: `${t.outlineVariant}90`, color: t.onSurface }
            }
          >
            {agotado && !reservable ? (
              <span>Agotado</span>
            ) : reservable ? (
              <>
                <span className="material-symbols-outlined text-[17px]" style={{ color: t.primary }}>event_available</span>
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
                <span className="material-symbols-outlined text-[17px]" style={{ color: t.primary }}>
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
    <div className="min-h-screen w-full" style={{ background: t.background }}>
    <main
      className="min-h-screen flex flex-col mx-auto w-full relative pb-24 md:pb-0 overflow-x-hidden md:max-w-6xl md:border-x"
      style={{ background: t.background, color: t.onBackground, fontFamily: t.fontBody, borderColor: `${t.outlineVariant}50` }}
    >
      {/* ─── MODALES ─── */}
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

      {/* ─── NAVEGACIÓN SUPERIOR ─── */}
      <header
        className="sticky top-0 z-50 px-4 md:px-8 h-16 flex items-center justify-between border-b"
        style={{ background: `${surface}F2`, backdropFilter: 'blur(16px)', borderColor: `${t.outlineVariant}60` }}
      >
        <button
          type="button"
          onClick={() => { setActiveTab('inicio'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          className="flex items-center gap-3 min-w-0 text-left"
        >
          {store.logoImage ? (
            <img src={store.logoImage} alt={store.name} className="w-10 h-10 rounded-xl object-cover border shrink-0" style={{ borderColor: `${t.outlineVariant}50` }} />
          ) : (
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0"
              style={{ background: t.primary, color: t.onPrimary }}
            >
              {iniciales}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-extrabold uppercase italic leading-tight text-[15px] md:text-base truncate" style={{ color: t.primary }}>
              {store.name}
            </h1>
            {store.tagline && (
              <p className="hidden md:block text-[11px] font-medium leading-tight truncate" style={{ color: t.onSurfaceVariant }}>
                {store.tagline}
              </p>
            )}
          </div>
        </button>

        <nav className="hidden md:flex items-center gap-1 mx-4">
          {TABS.map((tab) => {
            const activo = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); window.scrollTo({ top: 0 }); }}
                className="px-4 py-2 rounded-full text-sm font-bold transition-all hover:brightness-110 active:scale-95"
                style={{ background: activo ? `${t.primary}18` : 'transparent', color: activo ? t.primary : t.onSurfaceVariant }}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {c.cartCount > 0 && (
            <button
              onClick={() => setActiveTab('pedidos')}
              className="relative w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-95"
              style={{ background: t.primary, color: t.onPrimary }}
              aria-label="Ver pedidos"
            >
              <span className={`material-symbols-outlined ${ICON.md}`} style={{ fontVariationSettings: "'FILL' 1" }}>
                shopping_bag
              </span>
              <span
                className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full text-[10px] font-black flex items-center justify-center px-1"
                style={{ background: '#ef4444', color: '#fff' }}
              >
                {c.cartCount}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* ─── TAB: INICIO ─── */}
      {activeTab === 'inicio' && (
        <div className="animate-fade-in">

          {/* ══ PORTADA ESTILO FICHA / PERFIL (móvil y escritorio) ══ */}
          <section className="relative">
            {limpio ? (
              <div className="relative w-full aspect-[16/9] md:max-h-[380px] overflow-hidden">
                <img src={store.heroImage} alt={store.heroAlt || store.name} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
                <StoreFloatingActions store={store} />
              </div>
            ) : (
              <div className="relative h-[42vh] min-h-[260px] max-h-[380px] md:h-[420px] md:max-h-none overflow-hidden">
                <img
                  src={store.heroImage}
                  alt={store.heroAlt || store.name}
                  className="w-full h-full object-cover"
                  style={{ filter: 'brightness(0.55)' }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                <StoreFloatingActions store={store} />
                <div className="absolute inset-0 flex flex-col justify-end px-5 md:px-10 pb-14 md:pb-16 md:max-w-2xl">
                  <span
                    className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest mb-2 w-fit px-3 py-1 rounded-full border"
                    style={{ color: t.primary, borderColor: `${t.primary}60`, background: 'rgba(0,0,0,0.45)' }}
                  >
                    <span className="material-symbols-outlined text-[12px]">tv</span>
                    Racks · Soportes · Instalación
                  </span>
                  <h2
                    className="font-black uppercase italic leading-none drop-shadow-lg"
                    style={{ fontSize: 'clamp(1.75rem, 6vw, 3rem)', color: '#ffffff' }}
                  >
                    Tu TV <span style={{ color: t.primary }}>merece más.</span>
                  </h2>
                </div>
              </div>
            )}

            {/* Tarjeta de perfil superpuesta (igual al diseño de Ficha Digital) */}
            <div className="px-4 md:px-8 -mt-10 md:-mt-12 relative z-20">
              <div
                className="rounded-2xl shadow-lg border p-4 md:p-6"
                style={{ background: surface, borderColor: `${t.outlineVariant}55` }}
              >
                <div className="flex items-end gap-3.5 md:gap-4 mb-4">
                  {store.logoImage ? (
                    <img
                      src={store.logoImage}
                      alt={store.name}
                      className="w-16 h-16 md:w-20 md:h-20 rounded-2xl object-cover border-4 shadow-md shrink-0 -mt-10 md:-mt-12 bg-white"
                      style={{ borderColor: surface }}
                    />
                  ) : (
                    <div
                      className="w-16 h-16 md:w-20 md:h-20 rounded-2xl flex items-center justify-center border-4 shadow-md shrink-0 -mt-10 md:-mt-12"
                      style={{ background: t.primary, borderColor: surface }}
                    >
                      <span className="font-black text-xl md:text-2xl italic" style={{ color: t.onPrimary }}>
                        {iniciales}
                      </span>
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="font-black text-lg md:text-2xl leading-tight truncate" style={{ color: t.onSurface }}>
                      {store.name}
                    </h2>
                    <p className="text-xs md:text-sm font-medium truncate" style={{ color: t.onSurfaceVariant }}>
                      {store.tagline || store.marketplaceCategory || 'Servicios e Instalación'}
                    </p>
                  </div>
                </div>

                {(c.telefonoVisible || store.zona) && (
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 mb-3.5 border-y text-xs font-semibold"
                    style={{ borderColor: `${t.outlineVariant}45`, color: t.onSurfaceVariant }}
                  >
                    <span>
                      {store.entrega === 'recojo' ? 'Recojo en tienda' : store.entrega === 'delivery' ? 'Delivery' : 'Delivery y recojo'}
                      {store.zona ? ` · ${store.zona}` : ''}
                    </span>
                    {c.telefonoVisible && (
                      <span className="font-bold tabular-nums" style={{ color: t.onSurface }}>
                        {c.telefonoVisible}
                      </span>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 md:flex md:gap-3">
                  <button
                    onClick={() => irAlCatalogo()}
                    className="px-4 py-2.5 md:px-6 md:py-3 rounded-full font-bold text-xs md:text-sm transition-all hover:brightness-110 active:scale-95 flex items-center justify-center gap-1.5 border-2"
                    style={{ borderColor: t.primary, color: t.primary, background: surface }}
                  >
                    <span className={`material-symbols-outlined ${ICON.sm}`} style={{ fontVariationSettings: "'FILL' 1" }}>grid_view</span>
                    Ver catálogo
                  </button>
                  <button
                    onClick={() => setContactoAbierto(true)}
                    className="px-4 py-2.5 md:px-6 md:py-3 rounded-full font-bold text-xs md:text-sm transition-all hover:brightness-110 active:scale-95 flex items-center justify-center gap-2 shadow-sm"
                    style={{ background: '#25D366', color: '#ffffff' }}
                  >
                    <IconoWhatsApp className="w-[17px] h-[17px] shrink-0" />
                    <span>{tieneWhatsApp(store) ? 'WhatsApp' : 'Consultar'}</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* STATS / TRUST BAR */}
          <div
            className="mx-4 md:mx-8 mt-4 px-4 py-3.5 rounded-2xl border grid grid-cols-3 gap-2"
            style={{ background: surface, borderColor: `${t.outlineVariant}50` }}
          >
            {[
              { icon: 'local_shipping', label: store.entrega === 'recojo' ? 'Recojo en tienda' : store.entrega === 'delivery' ? 'Delivery' : 'Delivery y recojo' },
              { icon: 'build', label: 'Instalación incluida' },
              { icon: 'verified', label: 'Garantía real' },
            ].map((item) => (
              <div key={item.icon} className="flex flex-col items-center gap-1 text-center">
                <span
                  className={`material-symbols-outlined ${ICON.md}`}
                  style={{ color: t.primary, fontVariationSettings: "'FILL' 1" }}
                >
                  {item.icon}
                </span>
                <span className="text-[10px] font-bold uppercase leading-tight" style={{ color: t.onSurfaceVariant }}>
                  {item.label}
                </span>
              </div>
            ))}
          </div>

          {/* SECCIONES POR CATEGORÍA */}
          <div className="py-7 space-y-9">
            {c.cargando ? (
              <div className="flex justify-center py-16">
                <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: `${t.primary}40`, borderTopColor: t.primary }} />
              </div>
            ) : (
              <>
                {c.combosYOfertas && c.combosYOfertas.length > 0 && (
                  <CombosCarrusel
                    t={t}
                    productos={c.combosYOfertas}
                    titulo={c.comboLabel}
                    onSelect={c.abrirProducto}
                    onAdd={c.addToCart}
                    onVerMas={() => { irAlCatalogo(); c.setActiveCategory('__combos__'); }}
                  />
                )}

                {seccionesDestacadas.map((sec) => (
                  <section key={sec.id} className="px-4 md:px-8">
                    <div className="flex items-center justify-between mb-3.5">
                      <div className="flex items-center gap-2">
                        {sec.icon && (
                          <span
                            className={`material-symbols-outlined ${ICON.md}`}
                            style={{ color: t.primary, fontVariationSettings: "'FILL' 1" }}
                          >
                            {sec.icon}
                          </span>
                        )}
                        <h3
                          className={`font-bold tracking-tight ${TXT.title}`}
                          style={{ color: t.onBackground }}
                        >
                          {sec.label}
                        </h3>
                      </div>
                      <button
                        onClick={() => irAlCatalogo(sec.id)}
                        className={`${TXT.small} font-semibold flex items-center gap-0.5 transition-all active:scale-95`}
                        style={{ color: t.primary }}
                      >
                        Ver todos
                        <span className={`material-symbols-outlined ${ICON.sm}`}>arrow_forward</span>
                      </button>
                    </div>
                    <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                      {sec.productos.map((p, idx) => renderTarjeta(p, idx))}
                    </ul>
                  </section>
                ))}

                {c.products.length > 4 && (
                  <div className="px-4 md:px-8 pb-2">
                    <button
                      onClick={() => irAlCatalogo()}
                      className="w-full py-3.5 rounded-full font-bold text-sm border transition-all hover:brightness-95 active:scale-[0.99] flex items-center justify-center gap-2"
                      style={{ borderColor: `${t.primary}50`, color: t.primary, background: surface }}
                    >
                      <span className={`material-symbols-outlined ${ICON.sm}`}>grid_view</span>
                      Ver todo el catálogo ({c.products.length} productos)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* INFO DEL NEGOCIO */}
          {(store.zona || store.horario || store.direccion) && (
            <section
              className="mx-4 md:mx-8 mb-8 rounded-2xl p-5 border"
              style={{ background: surface, borderColor: `${t.outlineVariant}55` }}
            >
              <h3
                className={`font-bold tracking-tight ${TXT.body} mb-3.5 flex items-center gap-2`}
                style={{ color: t.primary }}
              >
                <span className={`material-symbols-outlined ${ICON.sm}`} style={{ fontVariationSettings: "'FILL' 1" }}>
                  store
                </span>
                Información
              </h3>
              <div className={`space-y-2.5 ${TXT.small}`} style={{ color: t.onSurfaceVariant }}>
                {store.zona && (
                  <div className="flex items-center gap-2.5">
                    <span className={`material-symbols-outlined ${ICON.sm}`} style={{ color: t.primary }}>location_on</span>
                    <span>{store.zona}</span>
                  </div>
                )}
                {store.direccion && (
                  <div className="flex items-center gap-2.5">
                    <span className={`material-symbols-outlined ${ICON.sm}`} style={{ color: t.primary }}>maps_home_work</span>
                    <span>{store.direccion}</span>
                  </div>
                )}
                {store.horario && (
                  <div className="flex items-center gap-2.5">
                    <span className={`material-symbols-outlined ${ICON.sm}`} style={{ color: t.primary }}>schedule</span>
                    <span>{store.horario}</span>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ─── TAB: CATÁLOGO ─── */}
      {activeTab === 'catalogo' && (
        <div className="animate-fade-in">
          <div className="px-4 md:px-8 pt-6 pb-2 flex items-baseline justify-between gap-2">
            <div>
              <h2
                className="font-bold text-2xl md:text-3xl tracking-tight"
                style={{ color: t.onBackground }}
              >
                Catálogo
              </h2>
              <p className={TXT.small} style={{ color: t.onSurfaceVariant }}>
                Selecciona una categoría para explorar
              </p>
            </div>
            <span className="text-xs font-medium" style={{ color: t.onSurfaceVariant }}>
              {c.filtered.length} {c.filtered.length === 1 ? 'producto' : 'productos'}
            </span>
          </div>

          {/* Chips de categoría estilo Colección con conteo */}
          <nav
            className="hide-scrollbar px-4 md:px-8 overflow-x-auto flex gap-2 whitespace-nowrap sticky top-16 py-3 z-40"
            style={{ background: `${t.background}F2`, backdropFilter: 'blur(12px)' }}
          >
            {c.categoryTabs.map((tab) => {
              const isActive = c.activeCategory === tab.id;
              const count = conteoPorCategoria[tab.id];
              return (
                <button
                  key={tab.id}
                  onClick={() => c.setActiveCategory(tab.id)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full shrink-0 text-[13px] font-medium transition-all active:scale-95 border"
                  style={{
                    background: isActive ? t.primary : surface,
                    color: isActive ? t.onPrimary : t.onSurface,
                    borderColor: isActive ? t.primary : `${t.outlineVariant}60`,
                  }}
                >
                  <span>{tab.label}</span>
                  {typeof count === 'number' && (
                    <span className={`text-[11px] tabular-nums ${isActive ? 'opacity-80' : 'opacity-60'}`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Carrusel combos/ofertas en vista "Todos" */}
          {c.activeCategory === 'all' && c.combosYOfertas && c.combosYOfertas.length > 0 && (
            <CombosCarrusel
              t={t}
              productos={c.combosYOfertas}
              titulo={c.comboLabel}
              onSelect={c.abrirProducto}
              onAdd={c.addToCart}
              onVerMas={() => c.setActiveCategory('__combos__')}
            />
          )}

          <section className="px-4 md:px-8 py-5">
            {c.filtered.length === 0 ? (
              <div className="text-center py-14 rounded-2xl border" style={{ background: surface, borderColor: `${t.outlineVariant}50` }}>
                <p className="text-sm font-medium mb-3" style={{ color: t.onSurfaceVariant }}>
                  No hay productos en esta categoría.
                </p>
                <button
                  onClick={() => c.setActiveCategory('all')}
                  className="px-5 py-2 rounded-full text-xs font-bold"
                  style={{ background: t.primary, color: t.onPrimary }}
                >
                  Ver todos
                </button>
              </div>
            ) : (
              <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                {c.filtered.map((p, idx) => renderTarjeta(p, idx))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* ─── TAB: PEDIDOS ─── */}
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
          onIrAlMenu={() => setActiveTab('catalogo')}
          whatsappVisible={c.whatsappVisible}
          entregaDisponible={store.entrega}
          catalogo
        />
      )}

      {/* ─── BOTÓN FLOTANTE DE WHATSAPP ─── */}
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

      {/* ─── VENTANITA FLOTANTE DE CONTACTO / WHATSAPP ─── */}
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
            <div className="px-5 py-4 flex items-center justify-between" style={{ background: t.primary, color: t.onPrimary }}>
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
                  <p className="text-[11.5px] opacity-80 truncate">Escríbenos directo por WhatsApp</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setContactoAbierto(false)}
                aria-label="Cerrar"
                className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const texto = [
                  `Hola ${store.name}, soy ${waNombre.trim() || 'un cliente'}${waTelefono.trim() ? ` (${waTelefono.trim()})` : ''}.`,
                  waMensaje.trim() || 'Quisiera consultar sobre sus productos y servicios.',
                ].join('\n\n');
                enviarPedidoPorWhatsApp(store, texto);
                setContactoAbierto(false);
              }}
              className="p-5 space-y-3.5"
            >
              {(store.direccion || store.horario) && (
                <div
                  className="rounded-xl p-3 text-[12.5px] space-y-1"
                  style={{ background: t.surfaceContainer || '#f1f5f9', color: t.onSurfaceVariant }}
                >
                  {store.direccion && (
                    <p className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px]" style={{ color: t.primary }}>location_on</span>
                      <span>{store.direccion}</span>
                    </p>
                  )}
                  {store.horario && (
                    <p className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px]" style={{ color: t.primary }}>schedule</span>
                      <span>{store.horario}</span>
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-[12px] font-medium mb-1" style={{ color: t.onSurfaceVariant }}>
                  Tu nombre
                </label>
                <input
                  type="text"
                  required
                  value={waNombre}
                  onChange={(e) => setWaNombre(e.target.value)}
                  placeholder="Ej. Carlos Pérez"
                  className="w-full h-10 px-3.5 rounded-xl border border-black/15 text-[14px] focus:outline-none focus:border-black/40"
                  style={{ color: t.onSurface }}
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium mb-1" style={{ color: t.onSurfaceVariant }}>
                  Tu WhatsApp (opcional)
                </label>
                <input
                  type="tel"
                  value={waTelefono}
                  onChange={(e) => setWaTelefono(e.target.value)}
                  placeholder="Ej. 987 654 321"
                  className="w-full h-10 px-3.5 rounded-xl border border-black/15 text-[14px] focus:outline-none focus:border-black/40"
                  style={{ color: t.onSurface }}
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium mb-1" style={{ color: t.onSurfaceVariant }}>
                  ¿En qué te ayudamos?
                </label>
                <textarea
                  rows={2}
                  value={waMensaje}
                  onChange={(e) => setWaMensaje(e.target.value)}
                  placeholder="Consulta por precios, instalación, envíos..."
                  className="w-full p-3 rounded-xl border border-black/15 text-[14px] resize-none focus:outline-none focus:border-black/40"
                  style={{ color: t.onSurface }}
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

      {/* ─── NAV INFERIOR ─── */}
      <BottomNav
        t={t}
        tabs={TABS.map((tab) => ({ ...tab, id: tab.id }))}
        active={activeTab}
        cartCount={c.cartCount}
        onSelect={(id) => {
          setActiveTab(id as typeof activeTab);
          window.scrollTo({ top: 0 });
        }}
      />
    </main>
    </div>
  );
}
