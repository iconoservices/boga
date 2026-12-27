'use client';

import React, { useState } from 'react';
import { StoreConfig } from '@/lib/stores.config';
import { enviarPedidoPorWhatsApp } from '@/lib/whatsapp';
import { trackWhatsappClick } from '@/lib/trackWhatsapp';
import StoreFloatingActions from '@/components/StoreFloatingActions';
import StoreHeader from '../shared/StoreHeader';
import { useCatalogo } from '../shared/useCatalogo';
import { useTabRuta } from '../shared/useTabRuta';
import { TXT, ICON } from '../shared/tokens';
import {
  CategoryChips, CombosCarrusel, PromoLateral, ProductGrid, ProductModal, CartPanel, ContactPanel, PerfilPanel, BottomNav, StoreFooter,
} from '../shared/CatalogoUI';

interface Props {
  store: StoreConfig;
  initialProductId?: string;
  /** Pestaña con la que abre (desde /<tienda>/<sección>). */
  initialTab?: string;
}

/**
 * Plantilla "Menú Directo".
 *
 * Abre directamente en la carta, sin pantalla de inicio: es como funcionan las
 * apps de delivery, y le saca al cliente el tap extra que habia entre entrar y
 * ver algo que pueda comprar. Solo tiene Menú, Pedidos y Contacto.
 *
 * Comparte motor (catalogo, carrito, WhatsApp) y componentes con las demas
 * plantillas de comida; aca solo cambia como se arma la pantalla.
 */
export default function MenuDirectoTemplate({ store, initialProductId, initialTab }: Props) {
  const t = store.theme;
  const c = useCatalogo(store, initialProductId);

  const [activeTab, setActiveTab] = useTabRuta(store.slug, 'menu', initialTab);
  const selectedProduct = c.detalle;
  const tienePromos = !!c.combosYOfertas && c.combosYOfertas.length > 0;

  const TABS = [
    { id: 'menu', label: 'Inicio' },
    { id: 'carta', label: 'Carta' },
    { id: 'pedidos', label: 'Pedidos' },
    { id: 'contacto', label: 'Contacto' },
  ];

  const compartir = () => {
    if (navigator.share) {
      navigator.share({ title: store.name, text: store.tagline, url: window.location.href }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(window.location.href);
      alert('Enlace copiado ✅');
    }
  };

  const irAlMenu = () => {
    setActiveTab('carta');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen" style={{ background: t.background, color: t.onBackground, fontFamily: t.fontBody }}>
      <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet" />

      <StoreHeader
        store={store}
        tabs={TABS}
        active={activeTab}
        onSelect={setActiveTab}
        cartCount={c.cartCount}
        onCarrito={() => setActiveTab('pedidos')}
        ctaLabel="Ver menú"
        onCta={irAlMenu}
      />

      <main className="pt-16 md:pt-[60px] pb-24 md:pb-12">

        {/* ─── MENÚ ─── */}
        {activeTab === 'menu' && (
          <div className="animate-fade-in">

            {/* Portada compacta: aca es el unico hero de la plantilla, asi que se
                queda. En las plantillas con Inicio se saca para no repetir foto.
                De borde a borde, sin padding ni esquinas redondeadas, igual que
                el hero de Pollería: es el banner que carga el comercio, tiene que
                verse entero y sin filtro negro encima. El texto va debajo. */}
            {/* En pantalla grande, si hay combos u ofertas, el banner queda a la izquierda y a su derecha va una
                tarjeta de plato (rota sola si hay más de una). En celular sigue como siempre: banner y, abajo, el carrusel. */}
            <div className="relative overflow-hidden lg:flex lg:items-stretch">
              {/* Un solo fondo desenfocado para toda la franja (banner + tarjeta), así se ve como una pieza. */}
              <img aria-hidden className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-70" alt="" src={store.heroImage} />
              {/* El banner del comercio puede venir en cualquier proporción (16:9, 21:9, cuadrado...): se muestra ENTERO
                  (object-contain) y lo que sobre se rellena con la misma imagen desenfocada, en vez de recortarlo.
                  En celular la altura sigue a la proporción real de la imagen (con tope); en pantalla ancha es una franja fija. */}
              <section className={`relative w-full md:h-[clamp(260px,32vw,460px)] ${tienePromos ? 'lg:flex-1 lg:min-w-0' : ''}`}>
                <img className="relative w-full h-auto max-h-[60vh] object-contain md:h-full md:max-h-none" alt={store.heroAlt} src={store.heroImage} />
                {/* Con la tarjeta de promo (escritorio) los botones van al borde derecho de toda la franja, más abajo. */}
                <div className={tienePromos ? 'lg:hidden' : ''}><StoreFloatingActions store={store} /></div>
              </section>
              {tienePromos && (
                <div className="relative hidden lg:block w-[432px] shrink-0 h-[clamp(260px,32vw,460px)] py-3 pl-3 pr-[72px]">
                  <PromoLateral
                    t={t}
                    productos={c.combosYOfertas}
                    titulo={c.comboLabel}
                    onSelect={c.abrirProducto}
                    onAdd={c.addToCart}
                  />
                </div>
              )}
              {tienePromos && (
                <div className="hidden lg:block"><StoreFloatingActions store={store} /></div>
              )}
            </div>

            {/* Tarjeta compacta de información rápida y acciones: se adapta a la cantidad de datos cargados */}
            {(() => {
              const wspLimpio = (store.whatsapp || '').replace(/\D/g, '');
              const wspHref = wspLimpio ? `https://wa.me/${wspLimpio.length === 9 ? `51${wspLimpio}` : wspLimpio}` : '';
              const mapsHref =
                store.mostrarUbicacion && store.latitud != null && store.longitud != null
                  ? `https://www.google.com/maps?q=${store.latitud},${store.longitud}`
                  : undefined;

              const entregaInfo =
                store.entrega === 'recojo'
                  ? { icon: 'storefront', label: 'Recojo en local' }
                  : store.entrega === 'ambos'
                    ? { icon: 'delivery_dining', label: 'Delivery · Recojo' }
                    : { icon: 'delivery_dining', label: 'Delivery' };

              const infoCount =
                (store.horario ? 1 : 0) +
                (store.zona || store.direccion ? 1 : 0) +
                1; // pastilla de entrega
              const actionCount = (wspHref ? 1 : 0) + (wspLimpio ? 1 : 0) + 1 /* Info o Llegar */ + 1 /* Compartir */;
              const modoCompacto = infoCount <= 1 && actionCount <= 2;

              return (
                <section className="px-4 md:px-6 pt-3">
                  <div
                    className={`rounded-2xl p-3 sm:px-4 sm:py-3 flex justify-between gap-2.5 shadow-2xs ${
                      modoCompacto ? 'flex-row items-center' : 'flex-col sm:flex-row sm:items-center'
                    }`}
                    style={{ background: t.surface, border: `1px solid ${t.outlineVariant}40` }}
                  >
                    {/* Info rápida en pastillas compactas */}
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      {store.horario && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold"
                          style={{ background: '#10b98118', color: '#047857' }}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                          <span className="truncate max-w-[170px] sm:max-w-none">{store.horario}</span>
                        </span>
                      )}
                      {(store.zona || store.direccion) && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold"
                          style={{ background: `${t.outlineVariant}22`, color: t.onSurface }}
                        >
                          <span className="material-symbols-outlined text-[13px]" style={{ color: t.primary }}>location_on</span>
                          <span className="truncate max-w-[160px] sm:max-w-[240px]">{store.direccion || store.zona}</span>
                        </span>
                      )}
                      <span
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold shrink-0"
                        style={{ background: `${t.outlineVariant}22`, color: t.onSurface }}
                      >
                        <span className="material-symbols-outlined text-[13px]" style={{ color: t.primary }}>{entregaInfo.icon}</span>
                        <span>{entregaInfo.label}</span>
                      </span>
                    </div>

                    {/* Acciones rápidas compactas */}
                    <div
                      className={`flex items-center gap-1.5 ${
                        modoCompacto
                          ? 'justify-end shrink-0'
                          : 'justify-between sm:justify-end pt-2 sm:pt-0 border-t sm:border-t-0'
                      }`}
                      style={modoCompacto ? undefined : { borderColor: `${t.outlineVariant}30` }}
                    >
                      {wspHref && (
                        <a
                          href={wspHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackWhatsappClick({ slug: store.slug, tipo: 'contacto', metadata: { tienda: store.name, plantilla: 'menudirecto' } })}
                          className={`${modoCompacto ? '' : 'flex-1 sm:flex-none justify-center '}flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition active:scale-95`}
                          style={{ background: '#25D3661A', color: '#128C7E' }}
                        >
                          <span className="material-symbols-outlined text-[15px]">chat</span>
                          <span>WhatsApp</span>
                        </a>
                      )}
                      {wspLimpio && (
                        <a
                          href={`tel:${store.whatsapp}`}
                          className={`${modoCompacto ? '' : 'flex-1 sm:flex-none justify-center '}flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition active:scale-95`}
                          style={{ background: `${t.outlineVariant}22`, color: t.onSurface }}
                        >
                          <span className="material-symbols-outlined text-[15px]" style={{ color: t.primary }}>call</span>
                          <span>Llamar</span>
                        </a>
                      )}
                      {mapsHref ? (
                        <a
                          href={mapsHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`${modoCompacto ? '' : 'flex-1 sm:flex-none justify-center '}flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition active:scale-95`}
                          style={{ background: `${t.outlineVariant}22`, color: t.onSurface }}
                        >
                          <span className="material-symbols-outlined text-[15px]" style={{ color: t.primary }}>directions</span>
                          <span>Llegar</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveTab('contacto')}
                          className={`${modoCompacto ? '' : 'flex-1 sm:flex-none justify-center '}flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition active:scale-95 cursor-pointer`}
                          style={{ background: `${t.outlineVariant}22`, color: t.onSurface }}
                        >
                          <span className="material-symbols-outlined text-[15px]" style={{ color: t.primary }}>info</span>
                          <span>Info</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={compartir}
                        className={`${modoCompacto ? '' : 'flex-1 sm:flex-none justify-center '}flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition active:scale-95 cursor-pointer`}
                        style={{ background: `${t.outlineVariant}22`, color: t.onSurface }}
                      >
                        <span className="material-symbols-outlined text-[15px]" style={{ color: t.primary }}>share</span>
                        <span className={actionCount >= 4 ? 'hidden sm:inline' : ''}>Compartir</span>
                      </button>
                    </div>
                  </div>
                </section>
              );
            })()}

            {tienePromos && (
              // En escritorio ya van a la derecha del banner: el carrusel queda solo para celular y tablet.
              <div className="lg:hidden">
                <CombosCarrusel
                  t={t}
                  productos={c.combosYOfertas}
                  titulo={c.comboLabel}
                  onSelect={c.abrirProducto}
                  onAdd={c.addToCart}
                  onVerMas={() => { c.setActiveCategory('__combos__'); setActiveTab('carta'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                />
              </div>
            )}

            {/* Carrusel 1: Para ti */}
            <CombosCarrusel
              t={t}
              titulo="Para ti"
              icono=""
              productos={c.products.slice(0, 10)}
              onSelect={c.abrirProducto}
              onAdd={c.addToCart}
              onVerMas={() => { c.setActiveCategory('all'); setActiveTab('carta'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            />

            {/* Carruseles por categoría */}
            {c.categoriasEfectivas.map((cat) => {
              const itemsCat = c.products.filter((p) => {
                const pc = (p.category || '').toLowerCase().trim();
                return pc === cat.id.toLowerCase().trim() || pc === cat.label.toLowerCase().trim();
              });
              if (itemsCat.length === 0) return null;
              return (
                <CombosCarrusel
                  key={cat.id}
                  t={t}
                  titulo={cat.label}
                  icono=""
                  productos={itemsCat.slice(0, 10)}
                  onSelect={c.abrirProducto}
                  onAdd={c.addToCart}
                  onVerMas={() => { c.setActiveCategory(cat.id); setActiveTab('carta'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                />
              );
            })}
          </div>
        )}

        {/* ─── CARTA (catálogo directo, ruta /<tienda>/carta) ─── */}
        {activeTab === 'carta' && (
          <div className="animate-fade-in pt-3">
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
            onIrAlMenu={irAlMenu}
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
            { icon: 'restaurant', label: 'Menú', onClick: irAlMenu },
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

      <ProductModal t={t} producto={selectedProduct} productos={c.products} onSelect={c.abrirProducto} onClose={c.cerrarProducto} onAdd={c.addToCart} onConsultar={(p) => enviarPedidoPorWhatsApp(store, `Hola ${store.name}, quiero consultar por "${p.name}".`)} />
    </div>
  );
}
