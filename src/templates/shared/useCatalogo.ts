'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import type { StoreConfig } from '@/lib/stores.config';
import { fetchProductosDeTienda } from '@/lib/catalogo';
import { plantillaConReserva, esReservable } from '@/lib/reserva';
import { demoSlug } from '@/lib/demoPlantilla';
import { getDemoProducts } from '@/lib/templates.config';
import { debeMostrarDemo } from '@/lib/demo';
import { enviarPedidoPorWhatsApp, tieneWhatsApp } from '@/lib/whatsapp';
import { soles, iconForCategory, iconoDeCategoria, type Producto, type Categoria } from './tokens';
import { avisarAgregado } from './AddFeedback';
import { claveLinea, nombreConPresentacion, type Presentacion } from '@/lib/presentaciones';
import { useDetalleProducto } from './useDetalleProducto';
import { hoyLima } from '@/lib/fechaLima';
import { llevaIgv } from '@/lib/igv';
import { leerAfiliadoRef } from '@/lib/pedidos';
import {
  CART_SYNC_EVENT,
  claveDeItem,
  leerMarketCart,
  syncStoreToMarketStorage,
} from '@/lib/cartSync';

/** AAAA-MM-DD de dentro de N días (hora de Perú). Solo para las demos de plantilla. */
const diaDentroDe = (dias: number) => {
  const d = new Date(`${hoyLima()}T12:00:00-05:00`);
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
};

/** Una línea del carrito: el mismo producto en dos medidas distintas son dos líneas. */
type LineaCarrito = { clave: string; producto: Producto; pres?: Presentacion; qty: number; precio: number };

/**
 * El motor de las plantillas de comida: catalogo, categorias y carrito.
 *
 * Vive en un hook y no copiado en cada plantilla porque ya pasamos por eso:
 * la logica de instalar PWA estaba duplicada en tres plantillas y se
 * desincronizo. Aca, un arreglo del carrito o del mensaje de WhatsApp llega a
 * todas las plantillas que lo usan.
 */
export function useCatalogo(store: StoreConfig, initialProductId?: string) {
  const demoPermitido = store.showDemoProducts === true;
  // Distribuidoras de gas: ningún producto muestra precio, se consulta por WhatsApp. En las demás plantillas, solo el producto con precio 0.
  const sinPrecioTodo = store.template === 'gas' || store.template === 'empresa';

  const [products, setProducts] = useState<Producto[]>([]);
  // Falso cuando ya llego la respuesta del catalogo (para mostrar esqueletos en vez de "sin productos" mientras carga).
  const [cargando, setCargando] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  // clave de la linea -> cantidad. La clave es el id del producto, o "id|medida" si se pidio una presentacion
  // (ver claveLinea). Se persiste en localStorage por tienda para no perder el pedido si el navegador móvil recarga.
  const cartStorageKey = store.demoDePlantilla ? null : `boga_cart_${store.slug}`;
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartListo, setCartListo] = useState(false);
  const userMutatedCartRef = useRef(false);

  const leerCarritoTienda = (storageKey: string, slug: string): Record<string, number> => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as Record<string, number>;
        }
      }
      // Si todavía no había clave de tienda, revisa si Boga Market ya tiene productos de esta tienda.
      const fromMarket = leerMarketCart().filter((it) => it.storeSlug === slug);
      if (fromMarket.length > 0) {
        const merged: Record<string, number> = {};
        for (const it of fromMarket) {
          const clave = claveDeItem(it);
          if (clave && it.quantity > 0) merged[clave] = (merged[clave] ?? 0) + it.quantity;
        }
        return merged;
      }
    } catch { /* sin storage */ }
    return {};
  };

  useEffect(() => {
    setCartListo(false);
    userMutatedCartRef.current = false;
    if (!cartStorageKey) { setCart({}); setCartListo(true); return; }
    setCart(leerCarritoTienda(cartStorageKey, store.slug));
    setCartListo(true);
  }, [cartStorageKey, store.slug]);

  // Escucha cambios hechos desde el carrito global de Boga Market (mismo tab o en otra pestaña)
  useEffect(() => {
    if (!cartStorageKey) return;
    const onCartSync = (ev: Event) => {
      const detail = (ev as CustomEvent<{ source?: string; storeSlug?: string }>).detail;
      if (detail?.source !== 'market') return;
      if (detail.storeSlug && detail.storeSlug !== store.slug) return;
      userMutatedCartRef.current = false;
      setCart(leerCarritoTienda(cartStorageKey, store.slug));
    };
    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== cartStorageKey) return;
      userMutatedCartRef.current = false;
      setCart(leerCarritoTienda(cartStorageKey, store.slug));
    };
    window.addEventListener(CART_SYNC_EVENT, onCartSync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CART_SYNC_EVENT, onCartSync);
      window.removeEventListener('storage', onStorage);
    };
  }, [cartStorageKey, store.slug]);

  useEffect(() => {
    if (!cartStorageKey || !cartListo) return;
    try {
      if (Object.keys(cart).length === 0) localStorage.removeItem(cartStorageKey);
      else localStorage.setItem(cartStorageKey, JSON.stringify(cart));
    } catch { /* sin storage disponible */ }
  }, [cart, cartStorageKey, cartListo]);

  // Clave estable de las categorias: store.categories es un array nuevo en cada
  // render del padre y como dependencia reejecutaba la carga sin parar.
  const catsKey = JSON.stringify(store.categories ?? []);
  const categorias = useMemo(
    () => JSON.parse(catsKey) as { name: string; icon: string; href: string }[],
    [catsKey]
  );

  // ── Carga de productos ──
  // Los demo salen de templates.config (getDemoProducts) y no de una lista
  // propia por plantilla: esas listas se desincronizaban del config y dejaban
  // categorias enteras vacias.
  useEffect(() => {
    const hrefDeCategoria = (nombre: string) =>
      categorias.find((c) => c.name === nombre)?.href ?? (nombre || '').toLowerCase();

    const cargar = async () => {
      // Reservas: solo con la tienda prendida y una plantilla que sepa pintarlas (lib/reserva.ts). Si no, los agotados no se piden.
      const reservaOn = store.reservaActiva === true && plantillaConReserva(store.template);
      const crudo = await fetchProductosDeTienda(store.demoDePlantilla ? demoSlug(store.slug) : store.slug, reservaOn);
      // Un agotado que no es reservable (el dueño lo marcó «nunca», o es de stock ilimitado y lo apagó a mano) se esconde, como siempre.
      const data = crudo.filter((p) => p.status !== 'Agotado' || (reservaOn && esReservable(p)));

      const deLaBase: Producto[] = data
        ? data.map((p) => ({
          id: String(p.id),
          name: p.name,
          desc: p.description || '',
          price: Number(p.price) || 0,
          priceAnterior: Number(p.price_anterior) > 0 ? Number(p.price_anterior) : undefined,
          category: hrefDeCategoria(p.category),
          image: p.image || store.heroImage,
          images: Array.isArray(p.images) && p.images.length > 1 ? p.images : undefined,
          extra: p.subcategory ? { area: String(p.subcategory) } : undefined,
          presentaciones: Array.isArray(p.presentaciones) && p.presentaciones.length ? p.presentaciones : undefined,
          esServicio: p.es_servicio === true,
          agotado: p.status === 'Agotado' ? true : undefined,
          reservable: reservaOn && esReservable(p) ? true : undefined,
          sinPrecio: sinPrecioTodo || !(Number(p.price) > 0),
          esCombo: p.es_combo === true,
          preciosMoneda: p.preciosMoneda && Object.keys(p.preciosMoneda).length ? p.preciosMoneda : undefined,
          creado: typeof p.created_at === 'string' ? p.created_at : undefined,
          ofertaHasta: typeof p.oferta_hasta === 'string' ? p.oferta_hasta : undefined,
          conIgv: llevaIgv(p.igv, store.igvIncluido),
        }))
        : [];

      // Los demo solo entran si la tienda esta vacia: si ya cargo lo suyo, el
      // cliente final no puede terminar pidiendo un plato que no existe.
      const demo: Producto[] = debeMostrarDemo({ showDemoProducts: demoPermitido }, deLaBase.length)
        ? getDemoProducts(store.template).map((p, i) => ({
          id: `demo-${i}`,
          name: p.name,
          desc: p.description || '',
          price: p.price,
          category: hrefDeCategoria(p.category),
          image: p.image,
          extra: p.subcategory ? { area: String(p.subcategory) } : undefined,
          presentaciones: p.presentaciones,
          esServicio: p.esServicio,
          esCombo: p.esCombo,
          priceAnterior: p.priceAnterior,
          preciosMoneda: p.preciosMoneda,
          ofertaHasta: p.ofertaDias ? diaDentroDe(p.ofertaDias) : undefined,
          sinPrecio: sinPrecioTodo || !(p.price > 0),
          conIgv: llevaIgv(null, store.igvIncluido),
        }))
        : [];

      setProducts([...deLaBase, ...demo]);
      setCargando(false);
    };

    cargar();
  }, [store.slug, store.template, store.heroImage, store.igvIncluido, demoPermitido, categorias, sinPrecioTodo]);

  // ── Carrito derivado ──
  const cartItems = useMemo<LineaCarrito[]>(() => {
    const out: LineaCarrito[] = [];
    for (const [clave, qty] of Object.entries(cart)) {
      const corte = clave.indexOf('|');
      const id = corte < 0 ? clave : clave.slice(0, corte);
      const label = corte < 0 ? '' : clave.slice(corte + 1);
      const producto = products.find((p) => p.id === id);
      if (!producto) continue;
      const pres = label ? producto.presentaciones?.find((x) => x.label === label) : undefined;
      if (label && !pres) continue;   // la medida ya no existe: la linea se descarta
      out.push({ clave, producto, pres, qty, precio: pres?.price ?? producto.price });
    }
    return out;
  }, [cart, products]);
  const cartCount = cartItems.reduce((n, l) => n + l.qty, 0);
  const subtotal = cartItems.reduce((n, l) => n + l.precio * l.qty, 0);

  // Propaga al carrito global de Boga Market solo cuando el usuario modificó el carrito en la tienda
  useEffect(() => {
    if (!cartStorageKey || !cartListo || !userMutatedCartRef.current) return;
    userMutatedCartRef.current = false;
    syncStoreToMarketStorage(
      {
        slug: store.slug,
        name: store.name,
        logoImage: store.logoImage,
        whatsapp: store.whatsapp,
        externalUrl: store.externalUrl,
      },
      cartItems.map((l) => ({
        clave: l.clave,
        id: l.producto.id,
        pres: l.pres?.label,
        name: l.pres ? nombreConPresentacion(l.producto.name, l.pres.label) : l.producto.name,
        price: l.precio,
        quantity: l.qty,
        img: l.producto.image,
      }))
    );
  }, [cartItems, cartStorageKey, cartListo, store.slug, store.name, store.logoImage, store.whatsapp, store.externalUrl]);

  // Con presentaciones, quien llama elige la medida (el modal del producto); si no llega ninguna, va la primera.
  const addToCart = (p: Producto, pres?: Presentacion, cantidad = 1) => {
    const medida = pres ?? p.presentaciones?.[0];
    const clave = claveLinea(p.id, medida?.label);
    const n = Math.max(1, Math.floor(cantidad) || 1);
    userMutatedCartRef.current = true;
    setCart((c) => ({ ...c, [clave]: (c[clave] ?? 0) + n }));
    avisarAgregado(medida ? nombreConPresentacion(p.name, medida.label) : p.name);
  };
  // `clave` es el id del producto (igual que siempre) o, con presentacion, "id|medida".
  const removeFromCart = (clave: string) => {
    userMutatedCartRef.current = true;
    setCart((c) => {
      const qty = (c[clave] ?? 0) - 1;
      const next = { ...c };
      if (qty <= 0) delete next[clave];
      else next[clave] = qty;
      return next;
    });
  };
  const vaciarCarrito = () => {
    userMutatedCartRef.current = true;
    setCart({});
  };

  // Cobro online (tarjeta / Yape por Izipay): solo si la tienda lo tiene activo (módulo + claves), y no con productos de muestra.
  const [cobraOnline, setCobraOnline] = useState(false);
  useEffect(() => {
    if (store.demoDePlantilla) return;
    let vivo = true;
    fetch(`/api/pagos/estado?store=${encodeURIComponent(store.slug)}`)
      .then((r) => r.json())
      .then((d) => { if (vivo) setCobraOnline(d?.activo === true); })
      .catch(() => { /* sin cobro online: queda el pedido por WhatsApp */ });
    return () => { vivo = false; };
  }, [store.slug, store.demoDePlantilla]);

  const pagarOnline = async (datos: { nombre: string; telefono: string; entrega: 'delivery' | 'recojo'; direccion: string }) => {
    if (cartItems.some((l) => l.producto.id.startsWith('demo-'))) {
      alert('Esos productos son de muestra: no se pueden pagar.');
      return;
    }
    try {
      const afiliadoRef = leerAfiliadoRef(store.slug);
      const r = await fetch('/api/pagos/crear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          store: store.slug,
          items: cartItems.map((l) => ({ id: l.producto.id, quantity: l.qty, pres: l.pres?.label })),
          cliente: { nombre: datos.nombre, telefono: datos.telefono, entrega: datos.entrega, direccion: datos.direccion },
          ...(afiliadoRef ? { afiliadoRef } : {}),
        }),
      });
      const d = await r.json().catch(() => ({} as { ok?: boolean; codigo?: string; motivo?: string; producto?: string }));
      if (d.ok && d.codigo) {
        // El pago corre en el sitio principal (Izipay vuelve ahí). En una tienda con dominio propio (mitienda.pe), /pagar no existe.
        const sitio = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');
        const h = window.location.hostname;
        const principal = !sitio || h === new URL(sitio).hostname || h === 'localhost' || h === '127.0.0.1' || h.endsWith('.vercel.app');
        window.location.href = `${principal ? '' : sitio}/pagar/${d.codigo}`;
        return;
      }
      alert(
        d.motivo === 'agotado' ? `«${d.producto}» está agotado. Quítalo del carrito para continuar.`
          : d.motivo === 'stock' ? `No hay stock suficiente de «${d.producto}».`
            : d.motivo === 'limite' ? 'Demasiados intentos seguidos. Espera unos minutos.'
              : 'No se pudo abrir el pago. Intenta de nuevo o confirma tu pedido por WhatsApp.'
      );
    } catch {
      alert('No se pudo abrir el pago. Revisa tu conexión e intenta de nuevo.');
    }
  };

  const confirmarPedido = (datos: { nombre: string; telefono: string; entrega: 'delivery' | 'recojo'; direccion: string }) => {
    // Aviso de IGV: si todo lo pedido lo incluye va junto al total; si es mixto, se marca solo lo que sí lo incluye.
    const todoConIgv = cartItems.length > 0 && cartItems.every((l) => l.producto.conIgv);
    const lineas = cartItems
      .map((l) => `• ${l.qty}x ${l.producto.esCombo ? '🔥 [COMBO] ' : ''}${l.pres ? nombreConPresentacion(l.producto.name, l.pres.label) : l.producto.name} — ${soles(l.precio * l.qty)}${!todoConIgv && l.producto.conIgv ? ' (IGV incl.)' : ''}`)
      .join('\n');
    const entregaTexto = datos.entrega === 'delivery'
      ? `Delivery a: ${datos.direccion}`
      : 'Recojo en tienda';
    enviarPedidoPorWhatsApp(
      store,
      `¡Hola ${store.name}! Soy ${datos.nombre} (${datos.telefono}). Quiero hacer este pedido:\n\n${lineas}\n\nTotal: ${soles(subtotal)}${todoConIgv ? ' (IGV incluido)' : ''}\n\n${entregaTexto}`,
      {
        items: cartItems.map((l) => ({ id: l.producto.id, quantity: l.qty, pres: l.pres?.label })),
        cliente: { nombre: datos.nombre, telefono: datos.telefono, entrega: datos.entrega, direccion: datos.direccion },
      },
    );
  };

  // ── Categorias ──
  // Salen de las categorias reales de la tienda; si no cargo ninguna, se
  // deducen del catalogo para no dejar el menu con un unico chip "Todos".
  // En ambos casos se filtran las que no tienen ni un producto todavia: una
  // categoria vacia en el menu del cliente parece un error, no un catalogo
  // en construccion (mientras carga, `cargando` ya evita este filtro raro).
  const categoriasEfectivas: Categoria[] = categorias.length
    ? categorias
      .filter((c) =>
        cargando ||
        products.some((p) => {
          const pc = (p.category || '').toLowerCase().trim();
          const ch = (c.href || '').toLowerCase().trim();
          const cn = (c.name || '').toLowerCase().trim();
          return pc === ch || pc === cn;
        })
      )
      .map((c) => ({
        id: c.href,
        label: c.name,
        // 'category' es el icono generico que se guardaba antes por defecto
        // para toda categoria nueva; se recalcula para no dejarlo pegado.
        icon: iconoDeCategoria(c.name, c.icon),
      }))
    : [...new Set(products.map((p) => p.category))]
      .filter(Boolean)
      .map((c) => ({ id: c, label: c.charAt(0).toUpperCase() + c.slice(1), icon: iconForCategory(c) }));

  const combosYOfertas = useMemo(() => {
    return products.filter((p) => p.esCombo || (Boolean(p.priceAnterior) && p.priceAnterior! > p.price));
  }, [products]);

  const tieneCombos = combosYOfertas.some((p) => p.esCombo);
  const tieneOfertas = combosYOfertas.some((p) => Boolean(p.priceAnterior) && p.priceAnterior! > p.price);
  const comboLabel = tieneCombos && tieneOfertas
    ? 'Combos & Ofertas 🔥'
    : tieneCombos
      ? 'Combos 🔥'
      : 'Ofertas 🔥';

  const comboTab: Categoria[] = combosYOfertas.length > 0 ? [{ id: '__combos__', label: comboLabel, icon: 'takeout_dining' }] : [];
  const categoryTabs: Categoria[] = [{ id: 'all', label: 'Todos', icon: 'apps' }, ...comboTab, ...categoriasEfectivas];

  const filtered = activeCategory === 'all'
    ? products
    : activeCategory === '__combos__'
      ? combosYOfertas
      : products.filter((p) => {
        const pc = (p.category || '').toLowerCase().trim();
        const cat = categoriasEfectivas.find((c) => c.id === activeCategory);
        if (!cat) return pc === activeCategory.toLowerCase().trim();
        return pc === cat.id.toLowerCase().trim() || pc === cat.label.toLowerCase().trim();
      });

  /** Categorias con una foto real del catalogo, para las tarjetas del inicio. */
  const categoriasConFoto = (limite = 3) =>
    categoriasEfectivas.slice(0, limite).map((c) => ({
      ...c,
      image: products.find((p) => p.category === c.id)?.image || store.heroImage,
    }));

  const whatsappVisible = tieneWhatsApp(store);
  const telefonoVisible = whatsappVisible ? `+${(store.whatsapp || '').replace(/\D/g, '')}` : null;

  // Detalle de producto con URL propia (/<tienda>/producto/<id>): compartible y
  // es lo que Google indexa, en vez de un modal que solo vivía en un useState.
  const { seleccionado: detalle, abrir: abrirProducto, cerrar: cerrarProducto } = useDetalleProducto(store.slug, products, initialProductId);

  return {
    products,
    cargando,
    filtered,
    activeCategory,
    setActiveCategory,
    categoriasEfectivas,
    categoryTabs,
    categoriasConFoto,
    cartItems,
    cartCount,
    subtotal,
    addToCart,
    removeFromCart,
    vaciarCarrito,
    confirmarPedido,
    cobraOnline,
    pagarOnline,
    whatsappVisible,
    telefonoVisible,
    detalle,
    abrirProducto,
    cerrarProducto,
    combosYOfertas,
    comboLabel,
  };
}

export type Catalogo = ReturnType<typeof useCatalogo>;
