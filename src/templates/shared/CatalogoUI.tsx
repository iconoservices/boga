'use client';

import IconoWhatsApp from './IconoWhatsApp';
import { useCicloFotos } from './useCicloFotos';
import React, { useEffect } from 'react';
import { useOcultarAlScroll } from '@/lib/useOcultarAlScroll';
import { useCustomerSession } from '@/context/CustomerSessionContext';
import { useAuth } from '@/context/AuthContext';
export { CustomerProfilePanel as PerfilPanel } from '@/components/CustomerSessionModal';
import { guardarCliente, leerCliente, normalizarCelular } from '@/lib/cliente';
import type { StoreTheme } from '@/lib/templates.config';
import { ahorroPorCantidad, type Presentacion } from '@/lib/presentaciones';
import { textoOtrosPrecios } from '@/lib/preciosMoneda';
import { TXT, ICON, soles, soloConsulta, type Producto, type Categoria } from './tokens';
import { AddButton, CartBadge, EVENTO_VER_PEDIDO } from './AddFeedback';
import { useFavoritosTienda } from '@/context/FavoritosTiendaContext';

/** Aviso chico "IGV incluido" junto a un precio. Solo si el producto lo incluye (lo marca la tienda o el producto) y muestra precio. */
export function IgvTag({ t, p, className = '' }: { t: StoreTheme; p: Pick<Producto, 'conIgv' | 'sinPrecio'>; className?: string }) {
  if (!p.conIgv || p.sinPrecio) return null;
  return <span className={`block ${TXT.micro} font-semibold ${className}`} style={{ color: t.onSurfaceVariant }}>IGV incluido</span>;
}

/** Corazón de favoritos: guarda el producto en la cuenta del cliente (sin sesión le pide entrar). No se dibuja fuera de una tienda. */
export function BotonFavorito({ producto, className = '', grande = false }: { producto: Producto; className?: string; grande?: boolean }) {
  const fav = useFavoritosTienda();
  if (!fav) return null;
  const activo = fav.esFavorito(producto.id);
  return (
    <button
      type="button"
      aria-label={activo ? `Quitar ${producto.name} de favoritos` : `Guardar ${producto.name} en favoritos`}
      aria-pressed={activo}
      onClick={(e) => { e.stopPropagation(); fav.alternar({ id: producto.id, name: producto.name, price: producto.price, image: producto.image }); }}
      className={`${grande ? 'w-10 h-10' : 'w-8 h-8'} rounded-full flex items-center justify-center bg-white/90 shadow-md backdrop-blur-sm active:scale-90 transition-transform ${className}`}
    >
      <span
        className={`material-symbols-outlined ${grande ? 'text-[22px]' : 'text-[18px]'}`}
        style={{ color: activo ? '#e11d48' : '#64748b', fontVariationSettings: activo ? "'FILL' 1" : "'FILL' 0" }}
      >
        favorite
      </span>
    </button>
  );
}

/** Precio(s) del producto en otras monedas ("US$ 10.00 · MX$ 185.00"), debajo del precio en soles. Nada si no tiene. */
function OtrosPrecios({ producto, t, className = '' }: { producto: Producto; t: StoreTheme; className?: string }) {
  if (producto.sinPrecio) return null;
  // Con medidas, la tarjeta muestra "Desde" la más barata: los otros precios son los de esa medida.
  const masBarata = producto.presentaciones?.length ? producto.presentaciones.reduce((a, b) => (b.price < a.price ? b : a)) : null;
  const texto = textoOtrosPrecios(masBarata ? masBarata.preciosMoneda : producto.preciosMoneda);
  if (!texto) return null;
  return <span className={`block font-semibold ${className}`} style={{ color: t.onSurfaceVariant }}>{texto}</span>;
}

/* ════════════════════════════════════════════
   CHIPS DE CATEGORIA
   ════════════════════════════════════════════ */

export function CategoryChips({
  t, tabs, active, onSelect, sticky = 'top-16 md:top-[60px]',
}: {
  t: StoreTheme;
  tabs: Categoria[];
  active: string;
  onSelect: (id: string) => void;
  sticky?: string;
}) {
  return (
    <nav
      className={`hide-scrollbar px-5 md:px-6 overflow-x-auto flex gap-3 whitespace-nowrap sticky ${sticky} py-3 z-40`}
      style={{ background: `${t.background}F0`, backdropFilter: 'blur(12px)' }}
    >
      {tabs.map((tab) => {
        const isActive = active === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onSelect(tab.id)}
            className={`flex items-center gap-1.5 px-5 py-2.5 rounded-full shrink-0 ${TXT.small} font-bold transition-all active:scale-95 shadow-sm border`}
            style={{
              background: isActive ? t.primary : t.surface,
              color: isActive ? t.onPrimary : t.onSurfaceVariant,
              borderColor: isActive ? 'transparent' : `${t.outlineVariant}60`,
              boxShadow: isActive ? `0 4px 12px ${t.primary}40` : 'none',
            }}
          >
            {tab.icon && (
              <span
                className={`material-symbols-outlined ${ICON.sm}`}
                style={{ fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0" }}
              >
                {tab.icon}
              </span>
            )}
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}

/** Foto de una tarjeta del catálogo: con varias fotos van cambiando solas (mouse encima en computadora; a la vista en celular). Ver useCicloFotos. */
function FotoTarjeta({ product }: { product: Producto }) {
  const fotos = product.images && product.images.length > 1 ? product.images : [product.image];
  const { ref, activa, handlers } = useCicloFotos(fotos.length);

  return (
    <div
      ref={ref}
      className={`aspect-square overflow-hidden relative ${product.agotado ? 'grayscale-[0.35]' : ''}`}
      {...handlers}
    >
      {fotos.map((src, i) => (
        <img
          key={i}
          className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-[opacity,transform] duration-500"
          style={{ opacity: activa === i ? 1 : 0 }}
          alt={product.name}
          src={src}
          loading="lazy"
        />
      ))}
      {fotos.length > 1 && (
        <div className="absolute bottom-1.5 left-1.5 right-1.5 flex gap-1">
          {fotos.map((_, i) => (
            <div
              key={i}
              className="h-[3px] flex-1 rounded-full transition-colors"
              style={{ background: activa === i ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.4)' }}
            />
          ))}
        </div>
      )}
      {product.reservable ? (
        <div className={`absolute left-2 ${product.esCombo ? 'top-8' : 'top-2'} bg-[#f39c12] text-white text-[10px] font-black px-2 py-0.5 rounded-lg shadow-md z-10`}>🗓️ RESERVA</div>
      ) : product.agotado ? (
        <div className={`absolute left-2 ${product.esCombo ? 'top-8' : 'top-2'} bg-[#e11d48] text-white text-[10px] font-black px-2 py-0.5 rounded-lg shadow-md z-10`}>AGOTADO</div>
      ) : null}
      {product.esCombo && (
        <div className="absolute top-2 left-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[10px] font-black px-2 py-0.5 rounded-lg shadow-md z-10 flex items-center gap-0.5">
          <span>🔥</span> COMBO
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════
   GRILLA DE PRODUCTOS
   ════════════════════════════════════════════ */

export function ProductGrid({
  t, productos, onSelect, onAdd, onVerTodo, catalogo, servicios, onConsultar, carrusel,
}: {
  t: StoreTheme;
  productos: Producto[];
  onSelect: (p: Producto) => void;
  onAdd: (p: Producto) => void;
  onVerTodo?: () => void;
  /** Tienda de catálogo (no de comida): cambia los textos de "platos" y "menú". */
  catalogo?: boolean;
  /** Empresa de servicios: los textos hablan de "servicios" en vez de platos o productos. */
  servicios?: boolean;
  /** Si se pasa, los productos sin precio muestran un botón de WhatsApp en la tarjeta (ej. distribuidora de gas). */
  onConsultar?: (p: Producto) => void;
  /** Mensaje propio al reservar (si no, se usa el de consulta). */
  onReservar?: (p: Producto) => void;
  /** Una sola fila que se desliza de lado, con la MISMA tarjeta de la grilla (para el inicio, donde cada categoría tiene pocos productos). */
  carrusel?: boolean;
}) {
  // Antes una categoria sin productos dejaba la pantalla en blanco.
  if (productos.length === 0) {
    return (
      <div className="py-16 text-center">
        <span className={`material-symbols-outlined ${ICON.xl} mb-3 block`} style={{ color: `${t.onSurfaceVariant}80` }}>
          {servicios ? 'construction' : 'restaurant_menu'}
        </span>
        <p className={`font-bold ${TXT.body}`} style={{ color: t.onSurface }}>
          {servicios ? 'Todavía no hay servicios en esta categoría' : catalogo ? 'Todavía no hay productos en esta categoría' : 'Todavía no hay platos en esta categoría'}
        </p>
        {onVerTodo && (
          <button
            onClick={onVerTodo}
            className={`mt-4 px-6 py-2.5 rounded-full font-bold ${TXT.small} uppercase active:scale-95 transition-all`}
            style={{ background: t.primary, color: t.onPrimary }}
          >
            {servicios ? 'Ver todos los servicios' : catalogo ? 'Ver todo el catálogo' : 'Ver todo el menú'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={carrusel ? 'flex gap-3 overflow-x-auto hide-scrollbar snap-x scroll-px-5 md:scroll-px-6 pb-2' : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 2xl:grid-cols-7 gap-3'}>
      {productos.map((product) => (
        <div
          key={product.id}
          onClick={() => onSelect(product)}
          className={`rounded-2xl overflow-hidden group relative cursor-pointer border hover:shadow-lg transition-all duration-300 flex flex-col ${carrusel ? 'w-[168px] sm:w-[190px] shrink-0 snap-start' : ''}`}
          style={{ background: t.surface, borderColor: `${t.outlineVariant}30` }}
        >
          <FotoTarjeta product={product} />
          <BotonFavorito producto={product} className="absolute top-2 right-2 z-10" />
          <div className="p-2.5 flex flex-col flex-1">
            <h4 className={`font-bold ${TXT.body} leading-tight mb-1 line-clamp-2`} style={{ color: t.onSurface }}>
              {product.name}
            </h4>
            <p className={`${TXT.micro} mb-2 line-clamp-2 flex-1`} style={{ color: t.onSurfaceVariant }}>
              {product.presentaciones?.length ? product.presentaciones.map((x) => x.label).join(' · ') : product.desc}
            </p>
            {product.presentaciones?.some((x) => x.promo) && (
              <span className="mb-1.5 w-fit text-[10px] font-black px-1.5 py-0.5 rounded-md bg-gradient-to-r from-amber-500 to-orange-500 text-white">🔥 Promos por cantidad</span>
            )}
            {onConsultar && product.sinPrecio ? (
              <button
                onClick={(e) => { e.stopPropagation(); onConsultar(product); }}
                className={`mt-auto w-full flex items-center justify-center gap-1.5 py-2 rounded-full font-bold ${TXT.small} active:scale-95 transition-all`}
                style={{ background: '#25D36622', color: '#0e7a3c', border: '1px solid #25D36666' }}
              >
                <IconoWhatsApp className="w-4 h-4" />
                Consultar precio
              </button>
            ) : (
              <div className="flex justify-between items-center mt-auto">
                <span className={`font-extrabold ${TXT.lead}`} style={{ color: t.primary }}>
                  {product.presentaciones?.length ? <span className={`block ${TXT.micro} font-semibold`} style={{ color: t.onSurfaceVariant }}>Desde</span> : null}
                  {product.sinPrecio ? <span className={`${TXT.small} font-bold`}>Consultar precio</span> : soles(product.price)}
                  {!product.sinPrecio && product.priceAnterior && (
                    <span className={`block ${TXT.micro} font-medium line-through`} style={{ color: t.onSurfaceVariant }}>{soles(product.priceAnterior)}</span>
                  )}
                  <OtrosPrecios producto={product} t={t} className={TXT.micro} />
                  <IgvTag t={t} p={product} />
                </span>
                {/* Un servicio no se "agrega": se consulta desde su ficha (el tap en la tarjeta ya la abre). */}
                {product.reservable && (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onSelect(product); }}
                    className={`px-3 py-1.5 rounded-full font-bold ${TXT.small} bg-[#f39c12] text-white active:scale-95 transition-transform`}
                  >
                    Reservar
                  </button>
                )}
                {product.agotado && !product.reservable && (
                  <span className={`px-2.5 py-1 rounded-full font-bold ${TXT.small} bg-gray-100 text-gray-400`}>
                    Agotado
                  </span>
                )}
                {!soloConsulta(product) && (
                  // Con medidas, el "+" agrega la más chica (la del precio "Desde"); para otra medida se toca el producto.
                  <AddButton t={t} nombre={product.name} onAdd={() => onAdd(product)} />
                )}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ════════════════════════════════════════════
   CARRUSEL DE COMBOS Y OFERTAS (Primera fila destacada)
   ════════════════════════════════════════════ */

/** Fotos del producto, en orden: la galería si tiene más de una, o solo la portada. */
const fotosDe = (p: Producto | null): string[] => (!p ? [] : p.images && p.images.length > 1 ? p.images : [p.image]);

export function CombosCarrusel({
  t,
  productos,
  onSelect,
  onAdd,
  onVerMas,
  titulo,
  icono = '🔥',
  extra,
  estilo = 'default',
}: {
  t: StoreTheme;
  productos: Producto[];
  onSelect: (p: Producto) => void;
  onAdd: (p: Producto) => void;
  onVerMas?: () => void;
  titulo?: string;
  /** Emoji delante del título (por defecto 🔥, para combos y ofertas). Vacío = sin emoji, para filas de categoría. */
  icono?: string;
  /** Algo a la derecha del título, junto a "Ver todos" (ej. la cuenta regresiva de la oferta). */
  extra?: React.ReactNode;
  /** 'condensado': tipografía condensada alta tipo app de delivery (títulos, nombres y precios con decimales arriba). */
  estilo?: 'default' | 'condensado';
}) {
  if (!productos || productos.length === 0) return null;
  const cond = estilo === 'condensado';
  const fontCond = "'Barlow Condensed', sans-serif";

  const tieneCombos = productos.some((p) => p.esCombo);
  const tieneOfertas = productos.some((p) => Boolean(p.priceAnterior) && p.priceAnterior! > p.price);
  const encabezado = titulo || (tieneCombos && tieneOfertas
    ? 'Combos & Ofertas'
    : tieneCombos
      ? 'Combos de la Casa'
      : 'Ofertas del Día');

  return (
    <section className="mb-6 animate-fade-in">
      <div className={`${cond ? 'px-3 sm:px-5 lg:px-0' : 'px-5 md:px-6'} flex items-center justify-between gap-3 ${extra ? 'mb-2' : 'mb-3'}`}>
        <h3
          className={
            cond
              ? 'text-[23px] sm:text-[26px] font-extrabold uppercase tracking-tight leading-none flex items-center gap-1.5 min-w-0'
              : `${TXT.lead} font-black uppercase italic tracking-tight flex items-center gap-1.5 min-w-0`
          }
          style={{ color: t.onSurface, ...(cond ? { fontFamily: fontCond } : {}) }}
        >
          {icono && <span className="text-amber-500">{icono}</span>} {encabezado}
        </h3>
        {onVerMas && (
          <button
            onClick={onVerMas}
            className={`${TXT.small} font-bold flex items-center gap-0.5 whitespace-nowrap shrink-0 hover:underline active:scale-95 transition-transform cursor-pointer`}
            style={{ color: t.primary }}
          >
            {cond ? 'Ver todas' : 'Ver todos'} <span className="material-symbols-outlined text-[16px]">{cond ? 'chevron_right' : 'arrow_forward'}</span>
          </button>
        )}
      </div>
      {extra && <div className={`${cond ? 'px-3 sm:px-5 lg:px-0' : 'px-5 md:px-6'} mb-3`}>{extra}</div>}

      <div
        className={`flex gap-3 overflow-x-auto hide-scrollbar ${cond ? 'px-3 sm:px-5 lg:px-0 scroll-px-3 sm:scroll-px-5 lg:scroll-px-0' : 'px-5 md:px-6 scroll-px-5 md:scroll-px-6'} pb-2 snap-x`}
        style={{ scrollbarWidth: 'none' }}
      >
        {productos.map((product) => {
          const pct = product.priceAnterior && product.priceAnterior > product.price
            ? `-${Math.round((1 - product.price / product.priceAnterior) * 100)}%`
            : null;
          const [entero, decimales] = product.price.toFixed(2).split('.');

          return (
            <div
              key={product.id}
              onClick={() => onSelect(product)}
              className={`${cond ? 'w-[186px] sm:w-[205px]' : 'w-[170px] sm:w-[195px]'} shrink-0 snap-start rounded-2xl overflow-hidden group relative cursor-pointer border shadow-sm hover:shadow-md transition-all duration-300 flex flex-col`}
              style={{ background: t.surface, borderColor: `${t.outlineVariant}38` }}
            >
              <div className={`${cond ? 'aspect-square' : 'aspect-[4/3]'} overflow-hidden relative bg-black/5`}>
                <BotonFavorito producto={product} className="absolute top-2 right-2 z-10" />
                <img
                  src={product.images?.[0] || product.image}
                  alt={product.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
                <div className="absolute top-2 left-2 z-10 flex flex-col gap-1 items-start">
                  {product.esCombo && (
                    <span className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[9px] font-black px-2 py-0.5 rounded-lg shadow-sm flex items-center gap-0.5">
                      <span>🔥</span> COMBO
                    </span>
                  )}
                  {pct && (
                    <span className="bg-primary text-white text-[9px] font-black px-2 py-0.5 rounded-lg shadow-sm" style={{ background: t.primary }}>
                      {pct}
                    </span>
                  )}
                </div>
              </div>

              <div className={`${cond ? 'p-3.5' : 'p-3'} flex flex-col flex-1`}>
                <h4
                  className={
                    cond
                      ? 'font-extrabold text-[18px] uppercase leading-[1.08] tracking-tight mb-1.5 line-clamp-2'
                      : `font-bold ${TXT.body} leading-tight mb-1 line-clamp-2`
                  }
                  style={{ color: t.onSurface, ...(cond ? { fontFamily: fontCond } : {}) }}
                >
                  {product.name}
                </h4>
                <p
                  className={
                    cond
                      ? 'text-[11px] leading-[1.35] mb-3 line-clamp-3 flex-1'
                      : `${TXT.micro} mb-2 line-clamp-2 flex-1`
                  }
                  style={{ color: t.onSurfaceVariant }}
                >
                  {product.desc || (product.presentaciones?.length ? product.presentaciones.map((x) => x.label).join(' · ') : '')}
                </p>
                <div className={`flex justify-between items-center mt-auto ${cond ? 'pt-1' : 'pt-1 border-t'}`} style={cond ? undefined : { borderColor: `${t.outlineVariant}25` }}>
                  <div className="flex flex-col">
                    {cond && !product.sinPrecio ? (
                      <span
                        className="font-extrabold text-[22px] leading-none tracking-tight inline-flex items-start"
                        style={{ color: t.onSurface, fontFamily: fontCond }}
                      >
                        <span>S/ {entero}</span>
                        <span className="text-[12px] leading-none mt-0.5 ml-0.5">.{decimales}</span>
                      </span>
                    ) : (
                      <span className={`font-extrabold ${TXT.lead}`} style={{ color: t.primary }}>
                        {product.sinPrecio ? 'Consultar precio' : soles(product.price)}
                      </span>
                    )}
                    {!product.sinPrecio && product.priceAnterior && product.priceAnterior > product.price && (
                      <span className={`${TXT.micro} font-medium line-through`} style={{ color: t.onSurfaceVariant }}>
                        {soles(product.priceAnterior)}
                      </span>
                    )}
                    <OtrosPrecios producto={product} t={t} className={TXT.micro} />
                    <IgvTag t={t} p={product} />
                  </div>
                  {!soloConsulta(product) && (
                    <AddButton t={t} nombre={product.name} onAdd={() => onAdd(product)} />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ════════════════════════════════════════════
   MODAL DE PRODUCTO
   ════════════════════════════════════════════ */

export function ProductModal({
  t, producto, productos = [], onClose, onAdd, onSelect, onConsultar, onReservar, textoConsultar,
}: {
  t: StoreTheme;
  producto: Producto | null;
  /** Catalogo completo de la tienda: de aca salen los "Tambien te puede interesar". */
  productos?: Producto[];
  onClose: () => void;
  onAdd: (p: Producto, pres?: Presentacion, cantidad?: number) => void;
  /** Para poder tocar un sugerido y que el modal cambie al producto elegido. */
  onSelect?: (p: Producto) => void;
  /** Un servicio no se agrega al carrito: este botón manda directo a WhatsApp. */
  onConsultar?: (p: Producto) => void;
  /** Mensaje propio al reservar (si no, se usa el de consulta). */
  onReservar?: (p: Producto) => void;
  /** Texto del botón de los servicios (por defecto «Consultar por WhatsApp»; los salones ponen «Reservar cita»). */
  textoConsultar?: { texto: string; icono: string };
}) {
  const ahorros = React.useMemo(() => ahorroPorCantidad(producto?.presentaciones ?? []), [producto]);
  const [agregado, setAgregado] = React.useState(false);
  // Cuántas unidades se agregan de una vez (como en cualquier tienda: − 1 +).
  const [cantidad, setCantidad] = React.useState(1);
  // Medida elegida cuando el producto tiene presentaciones (por defecto la primera, la más chica).
  const [medida, setMedida] = React.useState<Presentacion | null>(null);
  // Foto que se ve arriba, cuando el producto tiene más de una.
  const [fotoActiva, setFotoActiva] = React.useState(0);
  // Visor a pantalla completa: se abre al tocar la foto; un toque más acerca (zoom) y otro la devuelve a su tamaño.
  const [visor, setVisor] = React.useState(false);
  const [zoomVisor, setZoomVisor] = React.useState(false);
  // Zoom en su recuadro (computadora con mouse, como AliExpress): la foto se acerca ahí mismo siguiendo el mouse. Se maneja directo
  // sobre el elemento (sin estado) para no repintar el modal entero en cada movimiento.
  const fotoZoomRef = React.useRef<HTMLImageElement>(null);
  const conMouse = () => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches && window.matchMedia('(min-width: 768px)').matches;
  const moverZoom = (e: React.MouseEvent<HTMLElement>) => {
    const img = fotoZoomRef.current;
    if (!img || !conMouse()) return;
    const r = e.currentTarget.getBoundingClientRect();
    img.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
    img.style.transform = 'scale(2.6)';
  };
  const quitarZoom = () => {
    const img = fotoZoomRef.current;
    if (img) img.style.transform = 'scale(1)';
  };
  const swipeFoto = React.useRef<number | null>(null);
  const cierre = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const contenedor = React.useRef<HTMLDivElement>(null);

  // Al cambiar de producto (por ejemplo tocando un sugerido) se limpia el boton y
  // se vuelve arriba: el modal conserva el scroll y si no, el nuevo producto
  // aparecia con la pantalla ya en la zona de sugeridos.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAgregado(false);
    setCantidad(1);
    const primera = producto?.presentaciones?.[0] ?? null;
    setMedida(primera);
    // Si la primera opción tiene su propia foto, el modal abre mostrándola.
    setFotoActiva(Math.max(0, fotosDe(producto).indexOf(primera?.imagen ?? '')));
    setVisor(false);
    setZoomVisor(false);
    contenedor.current?.scrollTo({ top: 0 });
    return () => { if (cierre.current) clearTimeout(cierre.current); };
  }, [producto]);

  // Opción y foto van enlazadas: al cambiar de foto (tocándola, deslizando o con las flechas) se elige la opción que le
  // corresponde (`irAFoto`); y al elegir una opción se muestra su foto (`elegirMedida`).
  const irAFoto = (i: number) => {
    setFotoActiva(i);
    const img = fotosDe(producto)[i];
    const pres = producto?.presentaciones?.find((x) => x.imagen === img);
    if (pres && medida?.imagen !== img) setMedida(pres);
  };

  const elegirMedida = (x: Presentacion) => {
    setMedida(x);
    const i = fotosDe(producto).indexOf(x.imagen ?? '');
    if (i >= 0) setFotoActiva(i);
  };

  // "Ver" del aviso "Agregado": el modal tapa la pantalla, asi que se cierra
  // para que el cliente vea el pedido.
  useEffect(() => {
    if (!producto) return;
    window.addEventListener(EVENTO_VER_PEDIDO, onClose);
    return () => window.removeEventListener(EVENTO_VER_PEDIDO, onClose);
  }, [producto, onClose]);

  // Bloquea el scroll del fondo y cierra con Escape.
  useEffect(() => {
    if (!producto) return;
    const previo = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (visor) { setVisor(false); setZoomVisor(false); } else onClose(); } };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previo;
      window.removeEventListener('keydown', onKey);
    };
  }, [producto, onClose, visor]);

  const sugeridos = producto
    ? productos.filter((p) => p.id !== producto.id && p.category === producto.category).slice(0, 6)
    : [];

  if (!producto) return null;

  const fotos = fotosDe(producto);

  const precioTexto = producto.sinPrecio ? 'Consultar precio' : soles((medida?.price ?? producto.price) * (producto.esServicio ? 1 : cantidad));
  // Precios en otras monedas de lo que está elegido (la medida, o el producto) y por la cantidad.
  const otrosPrecios = producto.sinPrecio ? '' : textoOtrosPrecios(medida ? medida.preciosMoneda : producto.preciosMoneda, producto.esServicio ? 1 : cantidad);
  // La oferta sigue marcada con más de una unidad: el precio anterior tachado se multiplica igual que el precio (2 unidades → 2 × el anterior).
  const enOferta = !producto.sinPrecio && !medida && !!producto.priceAnterior && producto.priceAnterior > producto.price;
  const pctOferta = enOferta ? Math.round((1 - producto.price / producto.priceAnterior!) * 100) : 0;
  const anteriorTotal = enOferta ? producto.priceAnterior! * (producto.esServicio ? 1 : cantidad) : 0;

  const controlCantidad = !soloConsulta(producto) ? (
    <div className="flex items-center gap-1 shrink-0 rounded-full border p-0.5" style={{ borderColor: `${t.outlineVariant}`, background: t.surface }}>
      <button
        type="button"
        aria-label="Menos"
        disabled={cantidad <= 1}
        onClick={() => setCantidad((n) => Math.max(1, n - 1))}
        className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center active:scale-90 transition-transform disabled:opacity-30"
        style={{ background: `${t.primary}15`, color: t.primary }}
      >
        <span className={`material-symbols-outlined ${ICON.sm}`}>remove</span>
      </button>
      <span className="min-w-[1.5rem] text-center font-black text-sm tabular-nums" style={{ color: t.onSurface }}>{cantidad}</span>
      <button
        type="button"
        aria-label="Más"
        onClick={() => setCantidad((n) => Math.min(99, n + 1))}
        className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center active:scale-90 transition-transform"
        style={{ background: t.primary, color: t.onPrimary }}
      >
        <span className={`material-symbols-outlined ${ICON.sm}`}>add</span>
      </button>
    </div>
  ) : null;

  const botonCompra = soloConsulta(producto) ? (
    producto.agotado && !producto.reservable ? (
      <button
        disabled
        className={`px-6 py-2.5 md:py-3 rounded-full font-bold ${TXT.body} flex items-center gap-1.5 bg-gray-200 text-gray-500 cursor-not-allowed`}
      >
        <span className={`material-symbols-outlined ${ICON.sm}`}>block</span>
        Agotado
      </button>
    ) : (
      <button
        onClick={() => {
          if (producto.reservable) { if (onReservar) onReservar(producto); else onConsultar?.({ ...producto, name: `${producto.name} (para reservar)` }); return; }
          onConsultar?.(producto);
        }}
        className={`px-6 py-2.5 md:py-3 rounded-full font-bold ${TXT.body} flex items-center gap-1.5 active:scale-95 bg-[#25D366] text-white`}
        style={textoConsultar ? { background: t.primary, color: t.onPrimary } : producto.reservable ? { background: '#f39c12', color: '#fff' } : undefined}
      >
        <span className={`material-symbols-outlined ${ICON.sm}`}>{textoConsultar?.icono ?? (producto.reservable ? 'event_available' : 'chat')}</span>
        {textoConsultar?.texto ?? (producto.reservable ? 'Reservar por WhatsApp' : 'Consultar por WhatsApp')}
      </button>
    )
  ) : (
    <button
      onClick={() => {
        // El modal se queda abierto: abajo hay sugeridos y el cliente
        // puede seguir agregando o mirando mas platos sin salir de aca.
        onAdd(producto, medida ?? undefined, cantidad);
        setAgregado(true);
        if (cierre.current) clearTimeout(cierre.current);
        cierre.current = setTimeout(() => setAgregado(false), 1200);
      }}
      className={`px-3 sm:px-6 md:px-10 py-2.5 md:py-3 rounded-full font-bold ${TXT.body} flex items-center gap-1 sm:gap-1.5 shrink-0 transition-[background-color,transform] active:scale-95 ${agregado ? 'add-btn-pop' : ''}`}
      style={{ background: agregado ? '#16a34a' : t.primary, color: agregado ? '#fff' : t.onPrimary }}
    >
      <span className={`material-symbols-outlined ${ICON.sm}`}>{agregado ? 'check' : 'add'}</span>
      {agregado ? 'Agregado' : 'Agregar'}
    </button>
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-end md:items-center justify-center md:p-6 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={producto.name}
    >
      {visor && (
        <div
          className="fixed inset-0 z-[120] bg-black flex flex-col"
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label={`Foto de ${producto.name}`}
          onTouchStart={(e) => { swipeFoto.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            if (swipeFoto.current === null || fotos.length < 2 || zoomVisor) return;
            const dx = e.changedTouches[0].clientX - swipeFoto.current;
            swipeFoto.current = null;
            if (Math.abs(dx) > 50) irAFoto((dx < 0 ? fotoActiva + 1 : fotoActiva - 1 + fotos.length) % fotos.length);
          }}
        >
          <div className="flex items-center justify-between px-4 py-3 text-white">
            <span className="text-sm font-bold truncate pr-3">{producto.name}</span>
            <button type="button" onClick={() => { setVisor(false); setZoomVisor(false); }} aria-label="Cerrar la foto" className="w-9 h-9 shrink-0 rounded-full bg-white/15 flex items-center justify-center">
              <span className={`material-symbols-outlined ${ICON.md}`}>close</span>
            </button>
          </div>
          <div className={`flex-1 min-h-0 relative ${zoomVisor ? 'overflow-auto' : 'overflow-hidden flex items-center justify-center'}`}>
            <img
              src={fotos[fotoActiva] ?? producto.image}
              alt={producto.name}
              onClick={() => setZoomVisor((z) => !z)}
              className={zoomVisor ? 'max-w-none w-[220%] h-auto cursor-zoom-out' : 'max-w-full max-h-full object-contain cursor-zoom-in'}
              draggable={false}
            />
            {fotos.length > 1 && !zoomVisor && (
              <>
                <button type="button" aria-label="Foto anterior" onClick={() => irAFoto((fotoActiva - 1 + fotos.length) % fotos.length)} className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/20 text-white flex items-center justify-center">
                  <span className={`material-symbols-outlined ${ICON.md}`}>chevron_left</span>
                </button>
                <button type="button" aria-label="Foto siguiente" onClick={() => irAFoto((fotoActiva + 1) % fotos.length)} className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/20 text-white flex items-center justify-center">
                  <span className={`material-symbols-outlined ${ICON.md}`}>chevron_right</span>
                </button>
              </>
            )}
          </div>
          <p className="text-center text-white/70 text-[11px] font-semibold py-2.5">
            {fotos.length > 1 ? `${fotoActiva + 1} / ${fotos.length} · ` : ''}Toca la foto para acercar
          </p>
        </div>
      )}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full h-[92dvh] md:h-auto md:max-h-[90vh] md:max-w-5xl rounded-t-3xl md:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        style={{ background: t.surface }}
      >
        <button
          type="button"
          onClick={onClose}
          className="md:hidden absolute top-3.5 left-3.5 z-20 h-9 px-3 rounded-full flex items-center gap-1 shadow-lg text-xs font-bold"
          style={{ background: 'rgba(0,0,0,0.52)', color: '#fff', backdropFilter: 'blur(4px)' }}
        >
          <span className="material-symbols-outlined text-[16px]">storefront</span>
          Ver tienda
        </button>
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full flex items-center justify-center shadow-lg"
          style={{ background: 'rgba(0,0,0,0.52)', color: '#fff', backdropFilter: 'blur(4px)' }}
          aria-label="Cerrar"
        >
          <span className={`material-symbols-outlined ${ICON.md}`}>close</span>
        </button>

        <div ref={contenedor} className="flex-1 min-h-0 overflow-y-auto">
          <div className="md:max-w-6xl md:mx-auto md:px-8 md:pt-8">
            <nav className="hidden md:flex items-center gap-2 mb-5 pr-12 text-sm font-semibold" style={{ color: t.onSurfaceVariant }} aria-label="Ruta">
              <button type="button" onClick={onClose} className="inline-flex items-center gap-1 hover:underline" style={{ color: t.primary }}>
                <span className="material-symbols-outlined text-[16px]">storefront</span>
                Ver tienda completa
              </button>
              {producto.category && (<><span aria-hidden="true">›</span><span className="capitalize">{producto.category}</span></>)}
              <span aria-hidden="true">›</span>
              <span className="truncate max-w-[40ch]" style={{ color: t.onSurface }}>{producto.name}</span>
            </nav>

            <div className="md:grid md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:gap-12 md:items-start">
              {/* Galería: la foto se ve ENTERA (contain, con la misma foto desenfocada de fondo) y se puede deslizar a los lados.
              Las miniaturas van debajo en celular y en una columna a la izquierda en escritorio. */}
              <div className="w-full md:flex md:gap-4 md:sticky md:top-6">
                <div
                  className="w-full aspect-square md:flex-1 md:min-w-0 md:rounded-2xl relative overflow-hidden touch-pan-y"
                  style={{ background: t.surfaceContainerLow }}
                  onTouchStart={(e) => { swipeFoto.current = e.touches[0].clientX; }}
                  onClick={() => setVisor(true)}
                  onMouseMove={moverZoom}
                  onMouseLeave={quitarZoom}
                  role="button"
                  aria-label={`Ver la foto de ${producto.name} en grande`}
                  onTouchEnd={(e) => {
                    if (swipeFoto.current === null || fotos.length < 2) return;
                    const dx = e.changedTouches[0].clientX - swipeFoto.current;
                    swipeFoto.current = null;
                    if (Math.abs(dx) > 40) irAFoto((dx < 0 ? fotoActiva + 1 : fotoActiva - 1 + fotos.length) % fotos.length);
                  }}
                >
                  <img aria-hidden alt="" src={fotos[fotoActiva] ?? producto.image} className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-60" />
                  <img ref={fotoZoomRef} className="relative w-full h-full object-contain md:cursor-zoom-in transition-transform duration-150 ease-out will-change-transform" alt={producto.name} src={fotos[fotoActiva] ?? producto.image} />
                  <span className="absolute bottom-2 left-3 w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center pointer-events-none md:hidden" aria-hidden="true">
                    <span className={`material-symbols-outlined ${ICON.sm}`}>zoom_in</span>
                  </span>
                  {fotos.length > 1 && (
                    <span className="absolute bottom-2 right-3 text-[11px] font-bold px-2 py-0.5 rounded-full bg-black/55 text-white">
                      {fotoActiva + 1} / {fotos.length}
                    </span>
                  )}
                </div>
                {fotos.length > 1 && (
                  <div className="flex justify-center gap-2 px-4 pt-3 overflow-x-auto hide-scrollbar md:order-first md:flex-col md:justify-start md:gap-3 md:px-0 md:pt-0 md:overflow-x-visible md:overflow-y-auto md:max-h-[560px]" style={{ scrollbarWidth: 'none' }}>
                    {fotos.map((foto, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => irAFoto(i)}
                        aria-label={`Ver foto ${i + 1} de ${producto.name}`}
                        aria-current={fotoActiva === i}
                        className="w-14 h-14 md:w-16 md:h-16 rounded-lg overflow-hidden border-2 shrink-0 transition-all active:scale-95"
                        style={{ borderColor: fotoActiva === i ? t.primary : `${t.outlineVariant}`, opacity: fotoActiva === i ? 1 : 0.75, background: t.surfaceContainerLow }}
                      >
                        <img src={foto} className="w-full h-full object-contain" alt="" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="max-w-2xl mx-auto px-5 pt-5 pb-2 md:max-w-none md:mx-0 md:px-0 md:pt-0 md:pb-6">
                {producto.esCombo && (
                  <div className="mb-2">
                    <span className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[11px] font-black px-2.5 py-1 rounded-lg shadow-sm inline-flex items-center gap-1">
                      <span>🔥</span> COMBO / PACK
                    </span>
                  </div>
                )}
                <div className="flex items-start justify-between gap-3">
                  <h2 className={`font-bold ${TXT.title} md:text-3xl md:leading-tight`} style={{ color: t.onSurface }}>{producto.name}</h2>
                  <BotonFavorito producto={producto} grande className="shrink-0 border" />
                </div>

                {/* Precio destacado (solo escritorio: en celular el precio va en la barra de abajo). */}
                <div className="hidden md:flex items-baseline gap-3 flex-wrap mt-4 pt-4 border-t" style={{ borderColor: `${t.outlineVariant}80` }}>
                  <span className="text-4xl font-black" style={{ color: t.primary }}>{precioTexto}</span>
                  <IgvTag t={t} p={producto} className="self-center" />
                  {enOferta && (
                    <>
                      <span className="text-lg font-medium line-through" style={{ color: t.onSurfaceVariant }}>{soles(anteriorTotal)}</span>
                      <span className="text-xs font-black px-2 py-1 rounded-md bg-red-100 text-red-700">-{pctOferta}%</span>
                    </>
                  )}
                  {otrosPrecios && (
                    <span className="basis-full text-lg font-bold" style={{ color: t.onSurfaceVariant }}>{otrosPrecios}</span>
                  )}
                </div>

                {producto.desc && (
                  <p className={`${TXT.body} mt-2 md:mt-4 leading-relaxed whitespace-pre-line`} style={{ color: t.onSurfaceVariant }}>{producto.desc}</p>
                )}

                {/* Presentaciones: el cliente elige la cantidad (100 g, 250 g, 1 kg…) y el precio cambia. */}
                {producto.presentaciones && producto.presentaciones.length > 0 && (
                  <div className="mt-6">
                    <h3 className={`font-bold ${TXT.body} mb-2`} style={{ color: t.onSurface }}>Elige la cantidad</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {producto.presentaciones.map((x) => {
                        const activa = medida?.label === x.label;
                        const ahorro = ahorros[x.label];
                        return (
                          <button
                            key={x.label}
                            type="button"
                            onClick={() => elegirMedida(x)}
                            aria-pressed={activa}
                            className="rounded-xl px-3 py-2.5 text-left border-2 transition-colors active:scale-[0.98]"
                            style={{ borderColor: activa ? t.primary : `${t.outlineVariant}80`, background: activa ? `${t.primary}14` : t.surface, color: t.onSurface }}
                          >
                            <span className={`flex items-center justify-between gap-1 font-extrabold ${TXT.body}`}>
                              {x.label}
                              {x.promo && <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-gradient-to-r from-amber-500 to-orange-500 text-white shrink-0">🔥 PROMO</span>}
                            </span>
                            <span className={`block font-bold ${TXT.body}`} style={{ color: t.primary }}>{soles(x.price)}</span>
                            {x.preciosMoneda && (
                              <span className="block text-[11px] font-semibold leading-tight" style={{ color: t.onSurfaceVariant }}>{textoOtrosPrecios(x.preciosMoneda)}</span>
                            )}
                            {ahorro && (
                              <span className="block text-[10px] font-bold leading-tight mt-0.5 text-green-700">
                                Ahorras {soles(ahorro.ahorro)} · {soles(ahorro.porUnidad)} c/u
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Compra en escritorio: cantidad y botón junto a los datos (en celular van en la barra fija de abajo). */}
                <div className="hidden md:flex items-center gap-4 flex-wrap mt-8">
                  {controlCantidad}
                  {botonCompra}
                </div>
              </div>
            </div>

            {sugeridos.length > 0 && (
              <div className="max-w-2xl mx-auto px-5 mt-8 pb-6 md:max-w-none md:px-0 md:mt-14 md:pb-12">
                <h3 className={`font-black uppercase italic tracking-tight mb-4 ${TXT.title}`} style={{ color: t.onBackground }}>
                  También te puede interesar
                </h3>
                <ProductGrid t={t} productos={sugeridos} onSelect={(p) => onSelect?.(p)} onAdd={onAdd} />
              </div>
            )}
            {sugeridos.length === 0 && <div className="pb-6 md:pb-10" />}
          </div>
        </div>

        {/* Barra de compra fija: solo celular. */}
        <div
          className="md:hidden shrink-0 px-4 py-3.5 flex justify-center"
          style={{ background: `${t.surface}F5`, backdropFilter: 'blur(12px)', borderTop: `1px solid ${t.outlineVariant}40` }}
        >
          {/* flex-wrap: si el precio (con otras monedas) + cantidad + botón no caben en una línea, la cantidad y el botón pasan
            a la siguiente en vez de salirse de la pantalla y cortar "Agregar". */}
          <div className="w-full max-w-2xl flex flex-wrap items-center justify-between gap-x-2 gap-y-2 sm:gap-x-4 px-1">
            <span className="font-black text-lg sm:text-xl min-w-0" style={{ color: t.primary }}>
              {precioTexto}
              {producto.conIgv && !producto.sinPrecio && <span className="block text-[10px] font-semibold leading-none mt-0.5" style={{ color: t.onSurfaceVariant }}>IGV incluido</span>}
              {enOferta && (
                <span className="ml-2 text-sm font-medium line-through" style={{ color: t.onSurfaceVariant }}>{soles(anteriorTotal)}</span>
              )}
              {otrosPrecios && (
                <span className="block text-xs font-semibold" style={{ color: t.onSurfaceVariant }}>{otrosPrecios}</span>
              )}
            </span>
            <div className="flex items-center gap-2 ml-auto shrink-0">
              {controlCantidad}
              {botonCompra}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════
   PESTAÑA: PEDIDOS
   ════════════════════════════════════════════ */

export function CartPanel({
  t, cartItems, subtotal, onAdd, onRemove, onVaciar, onConfirmar, onIrAlMenu, whatsappVisible, pagoOnline, onPagarOnline, catalogo, entregaDisponible = 'ambos',
}: {
  t: StoreTheme;
  /** `clave`, `pres` y `precio` los pone useCatalogo (ver lib/presentaciones.ts); sin ellos la línea es el producto a su precio. */
  cartItems: { producto: Producto; qty: number; clave?: string; pres?: Presentacion; precio?: number }[];
  subtotal: number;
  onAdd: (p: Producto, pres?: Presentacion) => void;
  onRemove: (id: string) => void;
  onVaciar: () => void;
  onConfirmar: (datos: { nombre: string; telefono: string; entrega: 'delivery' | 'recojo'; direccion: string }) => void;
  onIrAlMenu: () => void;
  whatsappVisible: boolean;
  /** Tienda de catálogo (no de comida): cambia los textos de "menú" y "platos". */
  catalogo?: boolean;
  /** La tienda cobra con tarjeta / Yape (Izipay): se ofrece pagar online además de confirmar por WhatsApp. */
  pagoOnline?: boolean;
  onPagarOnline?: (datos: { nombre: string; telefono: string; entrega: 'delivery' | 'recojo'; direccion: string }) => Promise<void> | void;
  /** Cómo entrega la tienda: 'ambos' deja elegir (de siempre); 'delivery'/'recojo' fuerza esa sola opción y esconde el selector. */
  entregaDisponible?: 'delivery' | 'recojo' | 'ambos';
}) {
  const { cliente, guardarCliente: guardarEnCuenta } = useCustomerSession();
  const { user } = useAuth();
  const [pagando, setPagando] = React.useState(false);
  // «Usar mi ubicación»: en Pucallpa muchas direcciones son «jirón tal, frente al colegio»; con el punto del GPS el repartidor llega.
  // Se agrega a la dirección un enlace de Google Maps (la tienda lo abre con un toque). Solo se envía a la tienda, al confirmar.
  const [ubicando, setUbicando] = React.useState(false);
  const [ubicMsg, setUbicMsg] = React.useState('');
  // Antes el pedido se mandaba por WhatsApp con solo los items y el total: el
  // dueño tenia que volver a preguntar quien pedia y si era delivery o recojo.
  // Pedirlo aca hace que el primer mensaje ya venga completo.
  const [nombre, setNombre] = React.useState('');
  const [entrega, setEntrega] = React.useState<'delivery' | 'recojo'>(entregaDisponible === 'recojo' ? 'recojo' : 'delivery');
  const [direccion, setDireccion] = React.useState('');
  const [celular, setCelular] = React.useState('');
  const [editandoDatos, setEditandoDatos] = React.useState(false);
  const [confirmandoEnvio, setConfirmandoEnvio] = React.useState(false);

  // Si ya pidió antes o tiene datos en su cuenta, se rellenan nombre, celular y dirección.
  React.useEffect(() => {
    const previo = leerCliente();
    const nombreCuenta = user?.user_metadata?.name || user?.user_metadata?.full_name || '';
    setNombre((n) => n || cliente?.nombre || previo?.nombre || nombreCuenta);
    setCelular((c) => c || cliente?.telefono || previo?.telefono || '');
    setDireccion((d) => d || cliente?.direccion || previo?.direccion || '');
  }, [cliente, user]);

  const telefono = normalizarCelular(celular);
  const usarUbicacion = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) { setUbicMsg('Tu navegador no permite ubicarte. Escribe tu dirección.'); return; }
    setUbicando(true);
    setUbicMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const enlace = `https://maps.google.com/?q=${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`;
        // Si ya había una ubicación agregada antes, se reemplaza (no se acumulan enlaces).
        setDireccion((d) => {
          const base = d.replace(/\s*·?\s*📍\s*https:\/\/maps\.google\.com\/\?q=\S+/g, '').trim();
          return (base ? `${base} · ` : '') + `📍 ${enlace}`;
        });
        setUbicMsg(`Ubicación agregada (precisión aproximada: ${Math.round(pos.coords.accuracy)} m). Suma una referencia: color de la casa, frente a qué queda.`);
        setUbicando(false);
      },
      (err) => {
        setUbicMsg(err.code === 1 ? 'No diste permiso de ubicación. Actívalo en tu navegador o escribe tu dirección.' : 'No pudimos obtener tu ubicación. Escribe tu dirección.');
        setUbicando(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  const faltaCelular = !telefono;
  const faltaNombre = !nombre.trim();
  const faltaDireccion = entrega === 'delivery' && !direccion.trim();
  const [celularTocado, setCelularTocado] = React.useState(false);
  // El error solo sale si ya escribió algo (o salió del campo): no se le grita a quien recién llega.
  const celularInvalido = faltaCelular && (celularTocado || celular.trim().length >= 9);
  const faltantes = [
    faltaNombre && 'tu nombre',
    faltaCelular && 'un celular válido',
    faltaDireccion && 'la dirección de entrega',
  ].filter(Boolean) as string[];

  return (
    <div className={`animate-fade-in ${cartItems.length === 0 ? 'px-5 py-8 max-w-[600px] mx-auto text-center space-y-6' : 'px-4 py-4 md:max-w-[680px] md:mx-auto text-center space-y-5'}`}>
      {/* El círculo grande solo acompaña al carrito vacío: con productos ocupaba el primer pantallazo sin aportar nada. */}
      {cartItems.length === 0 && (
        <div
          className="w-20 h-20 mx-auto rounded-full flex items-center justify-center shadow-inner"
          style={{ backgroundColor: `${t.primary}15` }}
        >
          <span className={`material-symbols-outlined ${ICON.xl}`} style={{ color: t.primary }}>
            shopping_cart_checkout
          </span>
        </div>
      )}

      {cartItems.length === 0 ? (
        <div className="space-y-4">
          <h3 className={`font-bold ${TXT.title}`}>Tu carrito está vacío</h3>
          <p className={`${TXT.body} max-w-xs mx-auto`} style={{ color: t.onSurfaceVariant }}>
            {catalogo ? 'Explora nuestro catálogo y agrega tus productos favoritos.' : 'Explora nuestro delicioso menú y agrega tus combos o platos favoritos.'}
          </p>
          <button
            onClick={onIrAlMenu}
            className={`px-8 py-3 rounded-full font-bold ${TXT.body} shadow-md uppercase inline-block active:scale-95 transition-all`}
            style={{ backgroundColor: t.primary, color: t.onPrimary }}
          >
            {catalogo ? 'Ir al catálogo' : 'Ir al Menú'}
          </button>
        </div>
      ) : (
        <div className="space-y-5 text-left">
          <h3
            className="font-black text-xl uppercase italic border-b pb-3"
            style={{ color: t.primary, borderColor: `${t.outlineVariant}60` }}
          >
            Resumen de tu Pedido
          </h3>

          <div className="space-y-3">
            {cartItems.map((l) => (
              <div
                key={l.clave ?? l.producto.id}
                className="flex items-center gap-3 pb-3 border-b"
                style={{ borderColor: `${t.outlineVariant}40` }}
              >
                <img src={l.producto.image} alt={l.producto.name} className="w-12 h-12 rounded-lg object-cover shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className={`font-bold ${TXT.body} leading-tight line-clamp-2`} style={{ color: t.onSurface }}>
                    {l.producto.esCombo && (
                      <span className="inline-block bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded mr-1.5 align-middle shadow-xs">
                        COMBO
                      </span>
                    )}
                    {l.producto.name}{l.pres ? ` · ${l.pres.label}` : ''}
                  </p>
                  <p className={TXT.micro} style={{ color: t.onSurfaceVariant }}>{soles(l.precio ?? l.producto.price)} c/u{l.producto.conIgv && !l.producto.sinPrecio ? ' · IGV incluido' : ''}</p>
                </div>
                {/* Total y controles apilados: en una sola fila el nombre quedaba en "Pa..." a 375px */}
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className={`font-black ${TXT.body}`} style={{ color: t.primary }}>
                    {soles((l.precio ?? l.producto.price) * l.qty)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onRemove(l.clave ?? l.producto.id)}
                      className="w-7 h-7 rounded-full flex items-center justify-center active:scale-90 transition-all"
                      style={{ background: `${t.primary}15`, color: t.primary }}
                      aria-label={`Quitar uno de ${l.producto.name}`}
                    >
                      <span className={`material-symbols-outlined ${ICON.sm}`}>remove</span>
                    </button>
                    <span className={`font-black ${TXT.body} w-5 text-center`} style={{ color: t.onSurface }}>{l.qty}</span>
                    <button
                      onClick={() => onAdd(l.producto, l.pres)}
                      className="w-7 h-7 rounded-full flex items-center justify-center active:scale-90 transition-all"
                      style={{ background: t.primary, color: t.onPrimary }}
                      aria-label={`Agregar otro ${l.producto.name}`}
                    >
                      <span className={`material-symbols-outlined ${ICON.sm}`}>add</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 rounded-2xl flex justify-between items-center" style={{ background: t.surfaceContainer }}>
            <span className={`font-bold ${TXT.small} uppercase`} style={{ color: t.onSurfaceVariant }}>Total</span>
            <span className={`font-black ${TXT.title} text-right`} style={{ color: t.primary }}>
              {soles(subtotal)}
              {cartItems.length > 0 && cartItems.every((l) => l.producto.conIgv) && <span className={`block ${TXT.micro} font-semibold`} style={{ color: t.onSurfaceVariant }}>IGV incluido</span>}
            </span>
          </div>

          <div className="space-y-3 pt-1">
            {entregaDisponible === 'ambos' && (
              <div className="flex gap-2">
                {(['delivery', 'recojo'] as const).map((opcion) => (
                  <button
                    key={opcion}
                    type="button"
                    onClick={() => setEntrega(opcion)}
                    className={`flex-1 py-2.5 rounded-xl font-bold ${TXT.small} uppercase border transition-all`}
                    style={{
                      background: entrega === opcion ? t.primary : t.surface,
                      color: entrega === opcion ? t.onPrimary : t.onSurfaceVariant,
                      borderColor: entrega === opcion ? 'transparent' : `${t.outlineVariant}80`,
                    }}
                  >
                    {opcion === 'delivery' ? 'Delivery' : 'Recojo en tienda'}
                  </button>
                ))}
              </div>
            )}

            {!editandoDatos ? (
              !faltaNombre && !faltaCelular && !faltaDireccion ? (
                <div
                  className="flex items-start justify-between gap-3 p-3.5 rounded-2xl border"
                  style={{ background: t.surface, borderColor: `${t.outlineVariant}60` }}
                >
                  <div className="min-w-0 space-y-0.5 text-left">
                    <p className={`font-bold ${TXT.small} truncate`} style={{ color: t.onSurface }}>
                      {nombre} · {telefono}
                    </p>
                    {entrega === 'delivery' ? (
                      <p className={`${TXT.micro} line-clamp-2`} style={{ color: t.onSurfaceVariant }}>
                        {direccion}
                      </p>
                    ) : (
                      <p className={TXT.micro} style={{ color: t.onSurfaceVariant }}>
                        Recojo en tienda
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditandoDatos(true)}
                    className={`shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full ${TXT.micro} font-bold border active:scale-95 transition-all`}
                    style={{ borderColor: `${t.primary}50`, color: t.primary, background: `${t.primary}0d` }}
                  >
                    <span className="material-symbols-outlined text-[14px]">edit</span>
                    Editar info
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditandoDatos(true)}
                  className="w-full flex items-center justify-between gap-3 p-4 rounded-2xl border-2 text-left active:scale-[0.99] transition-all shadow-xs"
                  style={{ background: `${t.primary}10`, borderColor: `${t.primary}66` }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                      style={{ background: `${t.primary}1f`, color: t.primary }}
                    >
                      <span className="material-symbols-outlined text-[20px]">person_add</span>
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <p className={`font-extrabold ${TXT.body}`} style={{ color: t.primary }}>
                        Llena tus datos para pedir
                      </p>
                      <p className={`${TXT.micro} line-clamp-2 font-medium`} style={{ color: t.onSurfaceVariant }}>
                        Falta: {faltantes.join(', ')}.
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-full ${TXT.micro} font-bold shadow-sm`}
                    style={{ background: t.primary, color: t.onPrimary }}
                  >
                    <span className="material-symbols-outlined text-[15px]">add</span>
                    Agregar
                  </span>
                </button>
              )
            ) : (
              <div className="space-y-3">
                <div>
                  <label htmlFor="carrito-nombre" className={`block ${TXT.micro} font-bold uppercase mb-1`} style={{ color: t.onSurfaceVariant }}>
                    Tu nombre
                  </label>
                  <input
                    id="carrito-nombre"
                    type="text"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="¿A nombre de quién va el pedido?"
                    className={`w-full border rounded-xl px-3 py-2.5 ${TXT.small} font-semibold focus:outline-none`}
                    style={{ borderColor: `${t.outlineVariant}80`, background: t.surface, color: t.onSurface }}
                  />
                </div>

                <div>
                  <label htmlFor="carrito-celular" className={`block ${TXT.micro} font-bold uppercase mb-1`} style={{ color: t.onSurfaceVariant }}>
                    Tu celular
                  </label>
                  <input
                    id="carrito-celular"
                    type="tel"
                    inputMode="numeric"
                    value={celular}
                    onChange={(e) => setCelular(e.target.value)}
                    onBlur={() => setCelularTocado(true)}
                    aria-invalid={celularInvalido}
                    aria-describedby="carrito-celular-ayuda"
                    placeholder="9XX XXX XXX"
                    className={`w-full border rounded-xl px-3 py-2.5 ${TXT.small} font-semibold focus:outline-none`}
                    style={{ borderColor: celularInvalido ? '#dc2626' : `${t.outlineVariant}80`, background: t.surface, color: t.onSurface }}
                  />
                  {/* Antes el boton quedaba apagado sin decir por que: quien ponia un
                      numero que no era un celular no sabia que era eso lo que fallaba. */}
                  <p
                    id="carrito-celular-ayuda"
                    className={`${TXT.micro} mt-1 text-left`}
                    style={{ color: celularInvalido ? '#dc2626' : t.onSurfaceVariant }}
                  >
                    {celularInvalido
                      ? 'Ese número no es válido. Escribe un celular peruano real: 9 dígitos que empiecen con 9 (ej. 987 654 321).'
                      : 'Pon un número de celular real: te avisamos de tu pedido por WhatsApp a este número.'}
                  </p>
                </div>

                {entrega === 'delivery' && (
                  <div>
                    <label htmlFor="carrito-direccion" className={`block ${TXT.micro} font-bold uppercase mb-1`} style={{ color: t.onSurfaceVariant }}>
                      Dirección de entrega
                    </label>
                    <input
                      id="carrito-direccion"
                      type="text"
                      value={direccion}
                      onChange={(e) => setDireccion(e.target.value)}
                      placeholder="Calle, número, referencia"
                      className={`w-full border rounded-xl px-3 py-2.5 ${TXT.small} font-semibold focus:outline-none`}
                      style={{ borderColor: `${t.outlineVariant}80`, background: t.surface, color: t.onSurface }}
                    />
                    <button
                      type="button"
                      onClick={usarUbicacion}
                      disabled={ubicando}
                      className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 ${TXT.small} font-bold active:scale-95 transition-all disabled:opacity-60`}
                      style={{ borderColor: `${t.primary}66`, color: t.primary, background: `${t.primary}0d` }}
                    >
                      <span className={`material-symbols-outlined ${ICON.md}`}>my_location</span>
                      {ubicando ? 'Ubicándote…' : 'Usar mi ubicación'}
                    </button>
                    {ubicMsg && <p className={`${TXT.micro} mt-1.5 leading-snug`} style={{ color: t.onSurfaceVariant }}>{ubicMsg}</p>}
                  </div>
                )}

                {!faltaNombre && !faltaCelular && !faltaDireccion ? (
                  <button
                    type="button"
                    onClick={() => {
                      guardarCliente({ nombre: nombre.trim(), telefono, direccion: direccion.trim() });
                      guardarEnCuenta({ nombre: nombre.trim(), telefono, direccion: direccion.trim() });
                      setEditandoDatos(false);
                    }}
                    className={`w-full py-2.5 rounded-xl font-bold ${TXT.small} border active:scale-95 transition-all`}
                    style={{ borderColor: t.primary, color: t.primary, background: `${t.primary}10` }}
                  >
                    Listo, guardar datos
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditandoDatos(false)}
                    className={`w-full py-2 rounded-xl font-bold ${TXT.micro} transition-opacity hover:opacity-75`}
                    style={{ color: t.onSurfaceVariant }}
                  >
                    Cerrar
                  </button>
                )}
              </div>
            )}
          </div>

          {editandoDatos && faltantes.length > 0 && (
            <p className={`${TXT.small} font-semibold text-center`} style={{ color: t.onSurfaceVariant }}>
              Para confirmar falta: {faltantes.join(', ')}.
            </p>
          )}
          {pagoOnline && onPagarOnline && (
            <button
              onClick={async () => {
                if (!telefono || pagando) return;
                guardarCliente({ nombre: nombre.trim(), telefono, direccion: direccion.trim() });
                guardarEnCuenta({ nombre: nombre.trim(), telefono, direccion: direccion.trim() });
                setPagando(true);
                try { await onPagarOnline({ nombre: nombre.trim(), telefono, entrega, direccion: direccion.trim() }); } finally { setPagando(false); }
              }}
              disabled={faltaNombre || faltaCelular || faltaDireccion || pagando}
              className={`w-full py-4 rounded-full font-bold ${TXT.lead} shadow-md hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2 uppercase disabled:opacity-50`}
              style={{ backgroundColor: t.primary, color: t.onPrimary }}
            >
              <span className={`material-symbols-outlined ${ICON.md}`}>credit_card</span>
              {pagando ? 'Abriendo pago…' : 'Pagar con tarjeta o Yape'}
            </button>
          )}
          <button
            onClick={() => {
              if (faltaNombre || faltaCelular || faltaDireccion || !telefono) {
                setEditandoDatos(true);
                return;
              }
              setConfirmandoEnvio(true);
            }}
            className={`w-full py-4 rounded-full font-bold ${TXT.lead} shadow-md hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2 uppercase`}
            style={{ backgroundColor: t.primary, color: t.onPrimary }}
          >
            <span className={`material-symbols-outlined ${ICON.md}`}>chat</span>
            Confirmar por WhatsApp
          </button>

          {confirmandoEnvio && (
            <div
              className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-fade-in"
              onClick={() => setConfirmandoEnvio(false)}
            >
              <div
                className="w-full max-w-[420px] p-5 rounded-3xl border shadow-2xl space-y-4 text-left animate-slide-up"
                style={{ background: t.surface, borderColor: `${t.outlineVariant}55` }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: `${t.outlineVariant}40` }}>
                  <span className={`font-black ${TXT.body} uppercase`} style={{ color: t.primary }}>
                    Así se enviará tu pedido
                  </span>
                  <span className={`font-black ${TXT.lead}`} style={{ color: t.primary }}>
                    {soles(subtotal)}
                  </span>
                </div>
                <div className="space-y-1.5 max-h-[40vh] overflow-y-auto pr-1">
                  {cartItems.map((l) => (
                    <div key={l.clave ?? l.producto.id} className={`flex justify-between gap-2 ${TXT.small}`} style={{ color: t.onSurface }}>
                      <span className="truncate font-semibold">
                        {l.qty}x {l.producto.name}{l.pres ? ` (${l.pres.label})` : ''}
                      </span>
                      <span className="shrink-0 font-bold">{soles((l.precio ?? l.producto.price) * l.qty)}</span>
                    </div>
                  ))}
                </div>
                <div className={`pt-3 border-t space-y-1 ${TXT.micro}`} style={{ borderColor: `${t.outlineVariant}40`, color: t.onSurfaceVariant }}>
                  <p><strong style={{ color: t.onSurface }}>Cliente:</strong> {nombre.trim()} · {telefono}</p>
                  <p>
                    <strong style={{ color: t.onSurface }}>Entrega:</strong>{' '}
                    {entrega === 'delivery' ? `Delivery — ${direccion.trim()}` : 'Recojo en tienda'}
                  </p>
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmandoEnvio(false)}
                    className={`px-4 py-3 rounded-full font-bold ${TXT.small} border active:scale-95 transition-all`}
                    style={{ borderColor: `${t.outlineVariant}80`, color: t.onSurfaceVariant }}
                  >
                    Volver
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!telefono) return;
                      guardarCliente({ nombre: nombre.trim(), telefono, direccion: direccion.trim() });
                      guardarEnCuenta({ nombre: nombre.trim(), telefono, direccion: direccion.trim() });
                      setConfirmandoEnvio(false);
                      onConfirmar({ nombre: nombre.trim(), telefono, entrega, direccion: direccion.trim() });
                    }}
                    className={`flex-1 py-3 rounded-full font-bold ${TXT.small} shadow-md hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-1.5 uppercase`}
                    style={{ backgroundColor: t.primary, color: t.onPrimary }}
                  >
                    <span className={`material-symbols-outlined ${ICON.sm}`}>send</span>
                    Enviar por WhatsApp
                  </button>
                </div>
              </div>
            </div>
          )}
          {!whatsappVisible && (
            <p className={`${TXT.micro} text-center`} style={{ color: t.onSurfaceVariant }}>
              Esta tienda todavía no configuró su WhatsApp de pedidos.
            </p>
          )}
          <button
            onClick={onVaciar}
            className={`w-full py-2 rounded-full font-bold ${TXT.small} uppercase transition-colors hover:opacity-70`}
            style={{ color: t.onSurfaceVariant }}
          >
            Vaciar Carrito
          </button>
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════
   PROMO LATERAL (escritorio): una tarjeta de plato a la derecha del banner.
   Con más de un combo u oferta va rotando sola; se pausa al pasar el mouse.
   ════════════════════════════════════════════ */

export function PromoLateral({
  t, productos, onSelect, onAdd, titulo,
}: {
  t: StoreTheme;
  productos: Producto[];
  onSelect: (p: Producto) => void;
  onAdd: (p: Producto) => void;
  titulo?: string;
}) {
  const [indice, setIndice] = React.useState(0);
  const [pausa, setPausa] = React.useState(false);
  const n = productos?.length ?? 0;

  React.useEffect(() => {
    if (n < 2 || pausa) return;
    const id = window.setInterval(() => setIndice((i) => (i + 1) % n), 5000);
    return () => window.clearInterval(id);
  }, [n, pausa]);

  if (n === 0) return null;
  const p = productos[indice % n];
  const pct = p.priceAnterior && p.priceAnterior > p.price
    ? `-${Math.round((1 - p.price / p.priceAnterior) * 100)}%`
    : null;

  return (
    <div
      className="h-full rounded-2xl overflow-hidden border shadow-sm flex flex-col"
      style={{ background: t.surface, borderColor: `${t.outlineVariant}60` }}
      onMouseEnter={() => setPausa(true)}
      onMouseLeave={() => setPausa(false)}
    >
      <div className="px-4 pt-3 pb-2 flex items-center justify-between gap-2">
        <span className={`${TXT.small} font-black uppercase italic tracking-tight flex items-center gap-1`} style={{ color: t.onSurface }}>
          <span className="text-amber-500">🔥</span> {titulo || 'Promo del día'}
        </span>
        {n > 1 && (
          <div className="flex items-center gap-1">
            {productos.map((_, k) => (
              <button
                key={k}
                onClick={() => setIndice(k)}
                aria-label={`Ver promo ${k + 1}`}
                className="h-1.5 rounded-full transition-all"
                style={{ width: k === indice % n ? 16 : 6, background: k === indice % n ? t.primary : `${t.outlineVariant}` }}
              />
            ))}
          </div>
        )}
      </div>

      <div className="relative flex-1 min-h-0 cursor-pointer group" onClick={() => onSelect(p)}>
        <img
          key={p.id}
          src={p.images?.[0] || p.image}
          alt={p.name}
          className="absolute inset-0 w-full h-full object-cover animate-fade-in group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute top-2 left-2 z-10 flex flex-col gap-1 items-start">
          {p.esCombo && (
            <span className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[9px] font-black px-2 py-0.5 rounded-lg shadow-sm">🔥 COMBO</span>
          )}
          {pct && (
            <span className="text-white text-[9px] font-black px-2 py-0.5 rounded-lg shadow-sm" style={{ background: t.primary }}>{pct}</span>
          )}
        </div>
      </div>

      <div className="px-4 py-3 flex items-center gap-3">
        <div className="min-w-0 flex-1 cursor-pointer" onClick={() => onSelect(p)}>
          <p className={`font-bold ${TXT.body} leading-tight line-clamp-2`} style={{ color: t.onSurface }}>{p.name}</p>
          <p className="mt-0.5 flex items-baseline gap-1.5">
            <span className={`font-black ${TXT.body}`} style={{ color: t.primary }}>{p.sinPrecio ? 'Consultar precio' : soles(p.price)}</span>
            {p.conIgv && !p.sinPrecio && <span className={`${TXT.micro} font-semibold`} style={{ color: t.onSurfaceVariant }}>IGV incl.</span>}
            {pct && p.priceAnterior && <span className={`${TXT.micro} line-through`} style={{ color: t.onSurfaceVariant }}>{soles(p.priceAnterior)}</span>}
          </p>
        </div>
        {!soloConsulta(p) && <button
          onClick={() => onAdd(p)}
          aria-label={`Agregar ${p.name}`}
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 active:scale-90 transition-all shadow-md"
          style={{ background: t.primary, color: t.onPrimary }}
        >
          <span className={`material-symbols-outlined ${ICON.md}`}>add</span>
        </button>}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════
   PESTAÑA: CONTACTO
   ════════════════════════════════════════════ */

export function ContactPanel({
  t, telefonoVisible, direccionVisible, horarioVisible, facebookVisible, instagramVisible, tiktokVisible, onEnviar, catalogo, tarjeta,
}: {
  t: StoreTheme;
  /** Tienda de catálogo (no de comida): el texto no habla de "mesa" ni de "eventos". */
  catalogo?: boolean;
  /** Reemplaza al formulario "Déjanos un mensaje" (p. ej. el de cotización de las empresas). */
  tarjeta?: React.ReactNode;
  telefonoVisible: string | null;
  direccionVisible?: string | null;
  horarioVisible?: string | null;
  facebookVisible?: string | null;
  instagramVisible?: string | null;
  tiktokVisible?: string | null;
  onEnviar: (datos: { nombre: string; telefono: string; mensaje: string }) => void;
}) {
  const redes = [
    ...(facebookVisible ? [{ href: facebookVisible, label: 'Facebook' }] : []),
    ...(instagramVisible ? [{ href: instagramVisible, label: 'Instagram' }] : []),
    ...(tiktokVisible ? [{ href: tiktokVisible, label: 'TikTok' }] : []),
  ];
  const campos = [
    { name: 'nombre', label: 'Nombre Completo', type: 'text' },
    { name: 'telefono', label: 'Tu Teléfono', type: 'tel' },
  ];

  return (
    <div className="animate-fade-in px-5 py-8 max-w-[800px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 text-left">
      <div className="space-y-6">
        <h3 className="font-black text-2xl uppercase italic" style={{ color: t.primary }}>¡Visítanos o Escríbenos!</h3>
        <p className={`${TXT.body} leading-relaxed`} style={{ color: t.onSurfaceVariant }}>
          {catalogo
            ? 'Cuéntanos qué necesitas y te respondemos por WhatsApp. Si tienes dudas, medidas especiales o pedidos grandes, ponte en contacto.'
            : 'Estamos listos para llevarte la mejor experiencia a tu mesa. Si tienes dudas, eventos especiales o pedidos corporativos, ponte en contacto.'}
        </p>
        <div className="space-y-4">
          {[
            // Direccion, telefono y horario: cada uno solo aparece si la tienda lo cargo
            // en su panel. Antes eran datos de relleno que salian igual para todas.
            ...(direccionVisible ? [{ icon: 'location_on', title: 'Nuestra Sede', desc: direccionVisible }] : []),
            ...(telefonoVisible ? [{ icon: 'call', title: 'Teléfono / WhatsApp', desc: telefonoVisible }] : []),
            ...(horarioVisible ? [{ icon: 'schedule', title: 'Horario de Atención', desc: horarioVisible }] : []),
          ].map((item) => (
            <div key={item.icon} className="flex items-start gap-4">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-md"
                style={{ backgroundColor: t.primary, color: t.onPrimary }}
              >
                <span className={`material-symbols-outlined ${ICON.md}`}>{item.icon}</span>
              </div>
              <div>
                <h4 className={`font-bold ${TXT.body}`} style={{ color: t.onSurface }}>{item.title}</h4>
                <p className={`${TXT.small} mt-0.5`} style={{ color: t.onSurfaceVariant }}>{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {redes.length > 0 && (
          <div className="flex gap-2.5 pt-1">
            {redes.map((r) => (
              <a
                key={r.label}
                href={r.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={r.label}
                title={r.label}
                className="w-10 h-10 rounded-xl flex items-center justify-center shadow-md transition-transform active:scale-90"
                style={{ backgroundColor: t.primary, color: t.onPrimary }}
              >
                <span className={`material-symbols-outlined ${ICON.md}`}>link</span>
              </a>
            ))}
          </div>
        )}
      </div>

      {tarjeta ?? (
        <div className="p-6 rounded-3xl border shadow-sm space-y-4" style={{ background: t.surface, borderColor: `${t.outlineVariant}40` }}>
          <h4 className={`font-bold ${TXT.lead} uppercase`} style={{ color: t.onSurface }}>Déjanos un Mensaje</h4>
          {/* El mensaje se abre en el WhatsApp de la tienda. Antes era un alert de mentira. */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              onEnviar({
                nombre: String(f.get('nombre') ?? ''),
                telefono: String(f.get('telefono') ?? ''),
                mensaje: String(f.get('mensaje') ?? ''),
              });
            }}
            className="space-y-3.5"
          >
            {campos.map((f) => (
              <div key={f.name}>
                <label
                  htmlFor={`contacto-${f.name}`}
                  className={`block ${TXT.micro} font-bold uppercase mb-1`}
                  style={{ color: t.onSurfaceVariant }}
                >
                  {f.label}
                </label>
                <input
                  id={`contacto-${f.name}`}
                  name={f.name}
                  type={f.type}
                  required
                  className={`w-full border rounded-xl px-3 py-2 ${TXT.small} font-semibold focus:outline-none`}
                  style={{ borderColor: `${t.outlineVariant}80`, background: t.surface, color: t.onSurface }}
                  onFocus={(e) => (e.target.style.outline = `2px solid ${t.primary}`)}
                  onBlur={(e) => (e.target.style.outline = 'none')}
                />
              </div>
            ))}
            <div>
              <label
                htmlFor="contacto-mensaje"
                className={`block ${TXT.micro} font-bold uppercase mb-1`}
                style={{ color: t.onSurfaceVariant }}
              >
                Mensaje o Consulta
              </label>
              <textarea
                id="contacto-mensaje"
                name="mensaje"
                rows={3}
                required
                className={`w-full border rounded-xl px-3 py-2 ${TXT.small} font-semibold focus:outline-none`}
                style={{ borderColor: `${t.outlineVariant}80`, background: t.surface, color: t.onSurface }}
                onFocus={(e) => (e.target.style.outline = `2px solid ${t.primary}`)}
                onBlur={(e) => (e.target.style.outline = 'none')}
              />
            </div>
            <button
              type="submit"
              className={`w-full py-3 rounded-full font-bold ${TXT.small} shadow-md uppercase active:scale-95 transition-all`}
              style={{ backgroundColor: t.primary, color: t.onPrimary }}
            >
              Enviar por WhatsApp
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════
   NAV INFERIOR (movil)
   ════════════════════════════════════════════ */

export function BottomNav({
  t, tabs, active, onSelect, cartCount,
}: {
  t: StoreTheme;
  tabs: { id: string; icon: string; label: string }[];
  active: string;
  onSelect: (id: string) => void;
  cartCount: number;
}) {
  const oculto = useOcultarAlScroll();
  const { cliente, setCuentaEnEncabezado } = useCustomerSession();
  const { user } = useAuth();
  const avatarUrl = user?.user_metadata?.avatar_url || user?.user_metadata?.picture;
  const isProfileActive = active === 'perfil';

  useEffect(() => {
    setCuentaEnEncabezado(true);
    return () => setCuentaEnEncabezado(false);
  }, [setCuentaEnEncabezado]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('boga:bottomnav', { detail: oculto ? 'hidden' : 'shown' }));
  }, [oculto]);

  return (
    <nav
      aria-label="Navegación de la tienda"
      className={`md:hidden fixed inset-x-3 bottom-[max(20px,calc(env(safe-area-inset-bottom)+12px))] z-50 flex items-center justify-center gap-2 pointer-events-none transition-all duration-300 ease-out ${oculto ? 'translate-y-[calc(100%+36px)] opacity-0' : 'translate-y-0 opacity-100'
        }`}
    >
      <div
        className={`flex items-stretch flex-1 min-w-0 max-w-[380px] rounded-full overflow-hidden backdrop-blur-md shadow-[0_8px_28px_rgba(0,0,0,0.14)] p-1.5 ${oculto ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        style={{
          background: `${t.surface}F2`,
          border: `1px solid ${t.outlineVariant}55`,
        }}
      >
        <div
          className="flex-1 flex items-center justify-around gap-1 overflow-x-auto hide-scrollbar px-1"
          style={{ scrollbarWidth: 'none' }}
        >
          {tabs.map((item) => {
            const isActive = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => { onSelect(item.id); window.scrollTo({ top: 0 }); }}
                className="flex-1 min-w-[58px] flex flex-col items-center justify-center rounded-full px-2.5 py-1.5 transition-transform duration-150 active:scale-90 relative"
                style={{
                  background: isActive ? `${t.primary}18` : 'transparent',
                  color: isActive ? t.primary : t.onSurfaceVariant,
                }}
              >
                <span
                  className="material-symbols-outlined text-[22px] leading-none transition-all"
                  style={{ fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0" }}
                >
                  {item.icon}
                </span>
                <span className={`text-[10px] mt-0.5 leading-none whitespace-nowrap ${isActive ? 'font-bold' : 'font-medium'}`}>
                  {item.label}
                </span>
                {item.id === 'pedidos' && (
                  <CartBadge t={t} count={cartCount} className="absolute top-0.5 right-[18%] min-w-4 h-4 px-1 text-[9px]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Botón circular compacto de Perfil integrado a la pastilla (abre su propia pestaña/ruta /perfil) */}
      <button
        type="button"
        onClick={() => { onSelect('perfil'); window.scrollTo({ top: 0 }); }}
        aria-label="Mi Perfil"
        className={`shrink-0 w-12 h-12 rounded-full flex items-center justify-center overflow-hidden backdrop-blur-md transition-transform duration-150 active:scale-90 ${oculto ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        style={{
          background: `${t.surface}F2`,
          border: isProfileActive ? '2px solid #ffffff' : `1px solid ${t.outlineVariant}55`,
          boxShadow: isProfileActive
            ? `0 0 0 2px ${t.primary}, 0 8px 28px rgba(0,0,0,0.14)`
            : '0 8px 28px rgba(0,0,0,0.14)',
          color: isProfileActive || user || cliente ? t.primary : t.onSurfaceVariant,
        }}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt="Perfil"
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span
            className="material-symbols-outlined text-[22px]"
            style={isProfileActive || user || cliente ? { fontVariationSettings: "'FILL' 1" } : {}}
          >
            person
          </span>
        )}
      </button>
    </nav>
  );
}

/* ════════════════════════════════════════════
   FOOTER
   ════════════════════════════════════════════ */

export function StoreFooter({
  t, storeName, acciones,
}: {
  t: StoreTheme;
  storeName: string;
  acciones: { icon: string; label: string; onClick: () => void }[];
}) {
  return (
    <footer className="w-full py-8 mt-10" style={{ background: t.surfaceContainer, borderTop: `1px solid ${t.outlineVariant}40` }}>
      <div className="px-6 flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex flex-col gap-0.5 items-center md:items-start">
          <span className={`font-extrabold italic uppercase tracking-tight ${TXT.lead}`} style={{ color: t.primary }}>
            {storeName}
          </span>
          <p className={TXT.small} style={{ color: t.onSurfaceVariant }}>
            © {new Date().getFullYear()}. Todos los derechos reservados.
          </p>
        </div>
        <div className="flex gap-2">
          {acciones.map((s) => (
            <button
              key={s.icon}
              onClick={s.onClick}
              className="w-9 h-9 rounded-full flex items-center justify-center transition-all"
              style={{ background: `${t.primary}15`, color: t.primary }}
              onMouseEnter={(e) => { e.currentTarget.style.background = t.primary; e.currentTarget.style.color = t.onPrimary; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = `${t.primary}15`; e.currentTarget.style.color = t.primary; }}
              aria-label={s.label}
              title={s.label}
            >
              <span className={`material-symbols-outlined ${ICON.sm}`}>{s.icon}</span>
            </button>
          ))}
        </div>
      </div>
    </footer>
  );
}
