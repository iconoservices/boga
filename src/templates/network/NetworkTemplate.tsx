'use client';

import React, { useState, useEffect, useMemo } from 'react';
import type { StoreConfig } from '@/lib/stores.config';
import { analizarBusqueda, puntuarCoincidencia } from '@/lib/busqueda';
import { useTrackStoreSearch } from '@/lib/useTrackStoreSearch';
import { supabase } from '@/lib/supabase';
import IconoWhatsApp from '@/templates/shared/IconoWhatsApp';
import CustomerAccountButton from '@/components/CustomerAccountButton';
import { registrarPedido, generarCodigoPedido, guardarMiPedido } from '@/lib/pedidos';
import { trackWhatsappClick } from '@/lib/trackWhatsapp';
import { pedirDatosCliente } from '@/components/pedirDatosCliente';
import { leerCliente } from '@/lib/cliente';
import { stockIlimitado } from '@/lib/stock';
import { esReservable } from '@/lib/reserva';

interface Props {
  store: StoreConfig;
  initialProductId?: string;
  initialTab?: string;
}

interface ProductoRed {
  id: string;
  name: string;
  price: number;
  category: string;
  image?: string;
  images?: string[];
  description?: string;
  store: string;
  status?: string;
  stock?: number;
  agotado?: boolean;
  reservable?: boolean;
}

interface ItemCarrito {
  producto: ProductoRed;
  qty: number;
  precioFinal: number;
}

export default function NetworkTemplate({ store, initialProductId }: Props) {
  const [productos, setProductos] = useState<ProductoRed[]>([]);
  const [cargando, setCargando] = useState(true);
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<string>('todas');
  const [busqueda, setBusqueda] = useState<string>('');
  const [productoModal, setProductoModal] = useState<ProductoRed | null>(null);
  const [cantidadModal, setCantidadModal] = useState<number>(1);
  const [entregaModal, setEntregaModal] = useState<'delivery' | 'recojo'>('delivery');

  // Carrito de compras
  const [carrito, setCarrito] = useState<Record<string, ItemCarrito>>({});
  const [modalCarritoAbierto, setModalCarritoAbierto] = useState(false);
  const [toastMensaje, setToastMensaje] = useState<string | null>(null);
  const [nombreCliente, setNombreCliente] = useState('');
  const [telefonoCliente, setTelefonoCliente] = useState('');
  const [direccionCliente, setDireccionCliente] = useState('');

  useEffect(() => {
    const previo = leerCliente();
    if (previo?.nombre) setNombreCliente((n) => n || previo.nombre);
    if (previo?.telefono) setTelefonoCliente((t) => t || previo.telefono);
  }, []);

  // Datos dinámicos del revendedor
  const [nombreContacto, setNombreContacto] = useState<string>(
    (store.modulos as any)?.nombreContacto || ''
  );
  const [whatsappNumero, setWhatsappNumero] = useState<string>(
    store.whatsapp || '987911213'
  );
  const [ciudad, setCiudad] = useState<string>(
    store.zona || (store.modulos as any)?.ciudad || 'pucallpa'
  );
  const [margenPorcentaje, setMargenPorcentaje] = useState<number>(
    typeof (store.modulos as any)?.margenPorcentaje === 'number'
      ? (store.modulos as any).margenPorcentaje
      : 15
  );
  const [tiendaProveedora, setTiendaProveedora] = useState<string>(
    store.tiendaProveedora || (store.modulos as any)?.tiendaSeleccionada || 'delva'
  );
  const [productosFiltradosIds, setProductosFiltradosIds] = useState<Set<string>>(
    new Set(
      Array.isArray((store.modulos as any)?.productosSeleccionados)
        ? (store.modulos as any).productosSeleccionados.map(String)
        : []
    )
  );
  const [preciosPersonalizados, setPreciosPersonalizados] = useState<Record<string, number>>(
    (store.modulos as any)?.preciosPersonalizados || {}
  );

  // 1. Cargar configuración guardada de la tienda desde el endpoint API
  useEffect(() => {
    fetch(`/api/network/tienda?slug=${encodeURIComponent(store.slug)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.ok && data.tienda) {
          const t = data.tienda;
          if (t.nombreContacto) setNombreContacto(t.nombreContacto);
          if (t.whatsapp) setWhatsappNumero(t.whatsapp);
          if (t.ciudad) setCiudad(t.ciudad);
          if (typeof t.margenPorcentaje === 'number') setMargenPorcentaje(t.margenPorcentaje);
          if (t.tiendaProveedora) setTiendaProveedora(t.tiendaProveedora);
          if (Array.isArray(t.productosSeleccionados) && t.productosSeleccionados.length > 0) {
            setProductosFiltradosIds(new Set(t.productosSeleccionados.map(String)));
          }
          if (t.preciosPersonalizados && typeof t.preciosPersonalizados === 'object') {
            setPreciosPersonalizados(t.preciosPersonalizados);
          }
        }
      })
      .catch((err) => console.warn('Error sincronizando config de red:', err));
  }, [store.slug]);

  // 2. Cargar los productos del catálogo del proveedor (Delva) y si tiene reservas activas
  useEffect(() => {
    setCargando(true);
    const prov = tiendaProveedora || 'delva';

    Promise.all([
      supabase
        .from('stores')
        .select('reserva_activa')
        .eq('slug', prov)
        .maybeSingle(),
      supabase
        .from('products')
        .select('id, name, price, category, image, images, description, store, status, stock, reserva')
        .eq('store', prov)
        .order('name')
        .limit(500),
    ]).then(([storeRes, prodRes]) => {
      if (prodRes.error) {
        console.error('Error cargando productos de red:', prodRes.error);
      }
      const reservaProvActiva = storeRes.data?.reserva_activa === true;

      const prods: ProductoRed[] = (prodRes.data || []).map((p: any) => {
        const esReserva = reservaProvActiva && esReservable(p);
        const esAgotado =
          !esReserva &&
          (p.status === 'Agotado' ||
            p.status === 'Inactivo' ||
            (!stockIlimitado(p) && typeof p.stock === 'number' && p.stock <= 0));

        return {
          id: String(p.id),
          name: p.name,
          price: Number(p.price) || 0,
          category: p.category || 'General',
          image: p.image || (Array.isArray(p.images) && p.images[0]) || undefined,
          images: Array.isArray(p.images) ? p.images : p.image ? [p.image] : [],
          description: p.description || '',
          store: p.store,
          status: p.status,
          stock: p.stock,
          agotado: esAgotado,
          reservable: esReserva,
        };
      });

      // Ordenar: disponibles primero, luego a pedido / reserva, al final agotados
      const rango = (p: ProductoRed) => (p.agotado ? 2 : p.reservable ? 1 : 0);
      prods.sort((a, b) => {
        const diff = rango(a) - rango(b);
        return diff !== 0 ? diff : a.name.localeCompare(b.name);
      });

      setProductos(prods);

      // Si llegó un id inicial para abrir modal
      if (initialProductId) {
        const initP = prods.find((x) => x.id === initialProductId);
        if (initP) setProductoModal(initP);
      }

      setCargando(false);
    });
  }, [tiendaProveedora, initialProductId]);

  // Calcular precio final con margen o precio personalizado
  const calcularPrecio = (costoBase: number, prodId?: string | number) => {
    if (prodId && preciosPersonalizados[String(prodId)] && preciosPersonalizados[String(prodId)] > 0) {
      return Number(preciosPersonalizados[String(prodId)]).toFixed(2);
    }
    const factor = 1 + (margenPorcentaje || 0) / 100;
    const final = Math.round(costoBase * factor * 10) / 10;
    return final.toFixed(2);
  };

  const abrirProductoModal = (prod: ProductoRed) => {
    setCantidadModal(1);
    setProductoModal(prod);
  };

  const cerrarProductoModal = () => {
    setProductoModal(null);
    if (typeof window !== 'undefined' && window.location.pathname.includes('/producto/')) {
      window.history.pushState(null, '', `/${store.slug}`);
    }
  };

  // Funciones del Carrito
  const agregarAlCarrito = (prod: ProductoRed, e?: React.MouseEvent, cantidad = 1) => {
    if (e) e.stopPropagation();
    const precioFinal = Number(calcularPrecio(prod.price, prod.id));
    setCarrito((prev) => {
      const actual = prev[prod.id];
      return {
        ...prev,
        [prod.id]: {
          producto: prod,
          qty: (actual?.qty || 0) + cantidad,
          precioFinal,
        },
      };
    });
    setToastMensaje(`+${cantidad} "${prod.name}" al carrito`);
    setTimeout(() => setToastMensaje(null), 2200);
  };

  const restarDelCarrito = (prodId: string) => {
    setCarrito((prev) => {
      const actual = prev[prodId];
      if (!actual) return prev;
      if (actual.qty <= 1) {
        const nuevo = { ...prev };
        delete nuevo[prodId];
        return nuevo;
      }
      return {
        ...prev,
        [prodId]: { ...actual, qty: actual.qty - 1 },
      };
    });
  };

  const eliminarDelCarrito = (prodId: string) => {
    setCarrito((prev) => {
      const nuevo = { ...prev };
      delete nuevo[prodId];
      return nuevo;
    });
  };

  const vaciarCarrito = () => setCarrito({});

  const itemsCarrito = useMemo(() => Object.values(carrito), [carrito]);
  const totalUnidades = useMemo(
    () => itemsCarrito.reduce((acc, it) => acc + it.qty, 0),
    [itemsCarrito]
  );
  const totalPrecio = useMemo(
    () => itemsCarrito.reduce((acc, it) => acc + it.qty * it.precioFinal, 0),
    [itemsCarrito]
  );

  // Función unificada para enviar por WhatsApp (soporta número celular o enlace de Grupo)
  const enviarPorWhatsApp = (texto: string) => {
    trackWhatsappClick({
      slug: store.slug,
      tipo: 'pedido',
      metadata: { tienda: store.name, plantilla: 'network' },
    });
    if (whatsappNumero.includes('chat.whatsapp.com')) {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(texto);
        setToastMensaje('¡Detalle del pedido copiado! Pégalo en el grupo.');
        setTimeout(() => setToastMensaje(null), 3500);
      }
      const url = whatsappNumero.startsWith('http') ? whatsappNumero : `https://${whatsappNumero}`;
      window.open(url, '_blank');
    } else {
      const num = whatsappNumero.replace(/\D/g, '');
      const cleanNum = num.startsWith('51') ? num : `51${num}`;
      window.open(`https://wa.me/${cleanNum}?text=${encodeURIComponent(texto)}`, '_blank');
    }
  };

  const obtenerDatosCliente = async (
    titulo: string,
    usarDatosFormulario: boolean
  ): Promise<{ nombre: string; telefono: string; entrega: 'delivery' | 'recojo'; direccion: string } | null> => {
    if (usarDatosFormulario && nombreCliente.trim() && telefonoCliente.trim()) {
      return {
        nombre: nombreCliente.trim(),
        telefono: telefonoCliente.trim(),
        entrega: entregaModal,
        direccion: direccionCliente.trim(),
      };
    }

    const datos = await pedirDatosCliente({
      color: '#059669',
      pedirEntrega: true,
      titulo,
    });
    if (!datos) return null;

    setNombreCliente(datos.nombre);
    setTelefonoCliente(datos.telefono);
    if (datos.entrega) setEntregaModal(datos.entrega);
    if (datos.direccion !== undefined) setDireccionCliente(datos.direccion);

    return {
      nombre: datos.nombre,
      telefono: datos.telefono,
      entrega: datos.entrega || 'delivery',
      direccion: datos.direccion || '',
    };
  };

  // Enviar pedido completo del carrito por WhatsApp y registrar en el sistema
  const enviarPedidoCarritoWhatsApp = async () => {
    if (itemsCarrito.length === 0) return;

    const datos = await obtenerDatosCliente('Antes de enviar tu pedido', true);
    if (!datos) return;

    const codigo = generarCodigoPedido();
    registrarPedido(
      store.slug,
      {
        items: itemsCarrito.map((it) => ({
          id: String(it.producto.id),
          quantity: it.qty,
        })),
        cliente: {
          nombre: datos.nombre,
          telefono: datos.telefono,
          direccion: datos.entrega === 'delivery' ? datos.direccion || undefined : undefined,
          entrega: datos.entrega,
        },
      },
      codigo
    );
    guardarMiPedido({ codigo, tienda: store.name, slug: store.slug });

    let texto = `¡Hola ${store.name}! Quiero realizar el siguiente pedido desde su catálogo online:\n\n🛒 *DETALLE DEL PEDIDO (N° ${codigo.toUpperCase()}):*\n`;
    itemsCarrito.forEach((it) => {
      texto += `• ${it.qty}x ${it.producto.name} - S/ ${(it.qty * it.precioFinal).toFixed(2)}\n`;
    });
    texto += `\n💰 *TOTAL A PAGAR:* S/ ${totalPrecio.toFixed(2)}`;
    texto += `\n📍 *Ciudad de entrega:* ${ciudad}`;
    texto += `\n👤 *Cliente:* ${datos.nombre}`;
    texto += `\n📱 *Celular:* ${datos.telefono}`;
    texto += `\n🚚 *Entrega:* ${datos.entrega === 'delivery' ? 'Delivery' : 'Recojo en tienda'}`;
    if (datos.entrega === 'delivery' && datos.direccion) {
      texto += `\n🏠 *Dirección:* ${datos.direccion}`;
    }
    texto += `\n\n_Pedido registrado en Boga Network (Ref: #${codigo.toUpperCase()})_`;

    enviarPorWhatsApp(texto);
  };

  const busquedaAnalizada = useMemo(() => analizarBusqueda(busqueda), [busqueda]);

  // Filtrar productos seleccionados por el revendedor
  const productosVisibles = useMemo(() => {
    return productos.filter((p) => {
      if (productosFiltradosIds.size > 0 && !productosFiltradosIds.has(p.id)) {
        return false;
      }
      if (categoriaSeleccionada !== 'todas' && p.category !== categoriaSeleccionada) {
        return false;
      }
      if (busquedaAnalizada.norm) {
        const score = puntuarCoincidencia(busquedaAnalizada, {
          name: p.name,
          category: p.category,
          description: p.description,
        });
        if (score <= 0) return false;
      }
      return true;
    });
  }, [productos, productosFiltradosIds, categoriaSeleccionada, busquedaAnalizada]);
  useTrackStoreSearch(busqueda, productosVisibles.length, store.slug, productos.length > 0);

  // Categorías dinámicas
  const categorias = useMemo(() => {
    const mapa: Record<string, number> = {};
    productos.forEach((p) => {
      if (productosFiltradosIds.size === 0 || productosFiltradosIds.has(p.id)) {
        mapa[p.category] = (mapa[p.category] || 0) + 1;
      }
    });
    return Object.entries(mapa).map(([nombre, count]) => ({ nombre, count }));
  }, [productos, productosFiltradosIds]);

  // Enviar mensaje directo de producto por WhatsApp y registrar pedido
  const pedirPorWhatsApp = async (
    prod: ProductoRed,
    e?: React.MouseEvent,
    opts?: { cantidad?: number; incluirDatosModal?: boolean }
  ) => {
    if (e) e.stopPropagation();

    const datos = await obtenerDatosCliente(
      prod.reservable ? 'Antes de enviar tu reserva' : 'Antes de enviar tu pedido',
      Boolean(opts?.incluirDatosModal)
    );
    if (!datos) return;

    const qty = opts?.cantidad && opts.cantidad > 0 ? opts.cantidad : 1;
    const precioUnit = Number(calcularPrecio(prod.price, prod.id));
    const total = (precioUnit * qty).toFixed(2);
    const codigo = generarCodigoPedido();

    registrarPedido(
      store.slug,
      {
        items: [{ id: String(prod.id), quantity: qty }],
        cliente: {
          nombre: datos.nombre,
          telefono: datos.telefono,
          direccion: datos.entrega === 'delivery' ? datos.direccion || undefined : undefined,
          entrega: datos.entrega,
        },
      },
      codigo
    );
    guardarMiPedido({ codigo, tienda: store.name, slug: store.slug });

    let texto = prod.reservable
      ? `¡Hola ${store.name}! Quiero *reservar (a pedido)*: *${qty}x ${prod.name}* (Total ref.: S/ ${total}).\n📦 *Reserva N°:* ${codigo.toUpperCase()}`
      : `¡Hola ${store.name}! Quiero pedir: *${qty}x ${prod.name}* (Total: S/ ${total}).\n📦 *Pedido N°:* ${codigo.toUpperCase()}`;

    texto += `\n👤 *Cliente:* ${datos.nombre}`;
    texto += `\n📱 *Celular:* ${datos.telefono}`;
    texto += `\n🚚 *Entrega:* ${datos.entrega === 'delivery' ? 'Delivery' : 'Recojo en tienda'}`;
    if (datos.entrega === 'delivery' && datos.direccion) {
      texto += `\n📍 *Dirección:* ${datos.direccion}`;
    }

    texto += `\n\n¿Tienen disponibilidad para entrega en ${ciudadLabel}?`;
    enviarPorWhatsApp(texto);
  };

  const inicial = (store.name || 'T').trim().charAt(0).toUpperCase();
  const nombreBase = store.name.replace(/\s+bm$/i, '').trim();
  const ciudadLabel = (ciudad || 'Pucallpa').replace(/\b\w/g, (l) => l.toUpperCase());
  const subtituloTienda =
    store.tagline && !/de reventa/i.test(store.tagline)
      ? store.tagline
      : `Catálogo Oficial · Envíos en ${ciudadLabel}`;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 flex flex-col font-sans pb-24 sm:pb-28">
      {/* ══ TOAST NOTIFICACIÓN AL AGREGAR ══ */}
      {toastMensaje && (
        <div className="fixed top-4 inset-x-4 max-w-sm mx-auto z-50 animate-in fade-in slide-in-from-top-4 pointer-events-none">
          <div className="bg-slate-900/95 text-white px-4 py-2.5 rounded-2xl shadow-xl border border-slate-700 flex items-center gap-2.5 backdrop-blur-xs text-xs font-bold">
            <span className="material-symbols-outlined text-emerald-400 text-[18px]">shopping_cart</span>
            <span className="truncate">{toastMensaje}</span>
          </div>
        </div>
      )}

      {/* ══ HEADER OFICIAL DE TIENDA DE NETWORK (SIN BANNER, SIN BOTÓN WSP ARRIBA) ══ */}
      <header className="w-full bg-[#0d1527] border-b border-slate-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
          <div className="flex items-start sm:items-center justify-between gap-3">
            {/* Identidad de la Tienda */}
            <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
              {store.logoImage ? (
                <img
                  src={store.logoImage}
                  alt={store.name}
                  className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl object-cover shrink-0 shadow-md ring-2 ring-emerald-400/30"
                />
              ) : (
                <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-emerald-600 text-white font-black text-2xl sm:text-3xl flex items-center justify-center shrink-0 shadow-md ring-2 ring-emerald-400/30 select-none">
                  {inicial}
                </div>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg sm:text-2xl font-black tracking-tight text-white capitalize flex items-baseline gap-1.5 leading-tight">
                    <span>{nombreBase}</span>
                    <span className="text-slate-400 font-bold text-xs sm:text-sm lowercase tracking-normal">bm</span>
                  </h1>
                  <span className="inline-flex items-center gap-1 bg-emerald-950/80 text-emerald-400 border border-emerald-500/40 text-[10px] sm:text-[11px] font-black px-2 py-0.5 rounded-full select-none shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Tienda Oficial
                  </span>
                </div>

                <p className="text-slate-300 text-xs sm:text-sm mt-1 truncate">
                  {subtituloTienda}
                </p>
              </div>
            </div>

            {/* Acciones derecha: Carrito (si hay) + Perfil integrado en el header */}
            <div className="flex items-center gap-2 shrink-0">
              {totalUnidades > 0 && (
                <button
                  type="button"
                  onClick={() => setModalCarritoAbierto(true)}
                  className="inline-flex items-center gap-1.5 sm:gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs px-2.5 sm:px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">shopping_cart</span>
                  <span className="hidden sm:inline">{totalUnidades} {totalUnidades === 1 ? 'item' : 'items'}</span>
                  <span className="bg-emerald-700 px-1.5 py-0.5 rounded-md font-mono">S/ {totalPrecio.toFixed(2)}</span>
                </button>
              )}
              <CustomerAccountButton variant="encabezado" background="#1e293b" color="#f8fafc" />
            </div>
          </div>
        </div>
      </header>

      {/* ══ BARRA DE FILTROS & BÚSQUEDA ══ */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Categorías deslizables */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <button
              type="button"
              onClick={() => setCategoriaSeleccionada('todas')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${categoriaSeleccionada === 'todas'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
            >
              Todos ({productos.filter((p) => productosFiltradosIds.size === 0 || productosFiltradosIds.has(p.id)).length})
            </button>

            {categorias.map((cat) => (
              <button
                key={cat.nombre}
                type="button"
                onClick={() => setCategoriaSeleccionada(cat.nombre)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${categoriaSeleccionada === cat.nombre
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
              >
                {cat.nombre} ({cat.count})
              </button>
            ))}
          </div>

          {/* Campo de búsqueda */}
          <div className="relative w-full sm:w-64 shrink-0">
            <span className="material-symbols-outlined absolute left-3 top-2 text-slate-400 text-[18px]">
              search
            </span>
            <input
              type="text"
              placeholder="Buscar en el catálogo..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500 focus:bg-white transition"
            />
          </div>
        </div>
      </div>

      {/* ══ CATÁLOGO DE PRODUCTOS ══ */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 w-full">
        {/* Cabecera de la sección */}
        <div className="flex items-center justify-between gap-2 mb-5">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
            <span>Productos Disponibles</span>
            <span className="bg-emerald-100 text-emerald-800 text-xs px-2 py-0.5 rounded-full font-black">
              {productosVisibles.length}
            </span>
          </h2>

          <span className="text-xs font-semibold text-slate-500 hidden sm:inline">
            Precios finales para clientes · Envíos en {ciudad}
          </span>
        </div>

        {/* Estado de Carga */}
        {cargando ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="bg-white rounded-2xl border border-slate-200 p-3 h-72 animate-pulse flex flex-col gap-3">
                <div className="w-full aspect-square rounded-xl bg-slate-100" />
                <div className="h-3 w-1/2 bg-slate-100 rounded" />
                <div className="h-4 w-5/6 bg-slate-100 rounded" />
                <div className="mt-auto h-8 w-full bg-slate-100 rounded-xl" />
              </div>
            ))}
          </div>
        ) : productosVisibles.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-16 text-center flex flex-col items-center justify-center gap-2">
            <span className="material-symbols-outlined text-5xl text-slate-300">inventory_2</span>
            <p className="text-sm font-bold text-slate-800">No hay productos en esta categoría</p>
            <p className="text-xs text-slate-500">Prueba cambiando de categoría o borrando la búsqueda.</p>
          </div>
        ) : (
          /* Grid de Productos */
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {productosVisibles.map((prod) => {
              const precio = calcularPrecio(prod.price, prod.id);
              const enCarrito = carrito[prod.id];

              return (
                <div
                  key={prod.id}
                  onClick={() => abrirProductoModal(prod)}
                  className={`bg-white rounded-2xl border p-2.5 sm:p-3.5 flex flex-col justify-between gap-2.5 transition-all hover:shadow-md group select-none cursor-pointer active:scale-[0.99] ${prod.agotado ? 'opacity-70 border-slate-200' : 'border-slate-200/90 hover:border-emerald-400'
                    }`}
                >
                  <div>
                    {/* Imagen del Producto */}
                    <div className="w-full aspect-square rounded-xl bg-slate-100 overflow-hidden relative border border-slate-100">
                      {prod.reservable && (
                        <div className="absolute top-1.5 left-1.5 z-10 bg-amber-500 text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow-md uppercase tracking-wider flex items-center gap-1">
                          <span className="material-symbols-outlined text-[11px]">schedule</span>
                          A pedido
                        </div>
                      )}
                      {prod.agotado && (
                        <div className="absolute top-1.5 left-1.5 z-10 bg-rose-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow-md uppercase tracking-wider flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          Agotado
                        </div>
                      )}
                      {prod.image ? (
                        <img
                          src={prod.image}
                          alt={prod.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                          <span className="material-symbols-outlined text-4xl">image</span>
                        </div>
                      )}
                    </div>

                    {/* Categoría & Título */}
                    <div className="mt-2.5">
                      <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 truncate">
                        <span className="material-symbols-outlined text-[12px] text-emerald-600">storefront</span>
                        <span className="truncate">{prod.category}</span>
                      </div>
                      <h3 className="text-xs sm:text-sm font-black text-slate-900 line-clamp-2 leading-snug group-hover:text-emerald-700 transition mt-0.5">
                        {prod.name}
                      </h3>
                    </div>
                  </div>

                  {/* Precios & Botones: WhatsApp + Agregar Carrito */}
                  <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm sm:text-base font-black text-emerald-700">
                        S/ {precio}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 group-hover:text-emerald-600 transition">
                        Ver detalle
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {prod.agotado ? (
                        <div className="w-full py-2 px-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-400 font-bold text-xs flex items-center justify-center gap-1 cursor-not-allowed">
                          <span className="material-symbols-outlined text-[15px]">block</span>
                          <span>Sin Stock</span>
                        </div>
                      ) : prod.reservable ? (
                        <button
                          type="button"
                          onClick={(e) => pedirPorWhatsApp(prod, e)}
                          className="w-full py-2 px-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer truncate"
                          title="Reservar este producto a pedido por WhatsApp"
                        >
                          <IconoWhatsApp className="w-3.5 h-3.5 shrink-0 text-white" />
                          <span className="truncate">Reservar</span>
                        </button>
                      ) : (
                        <>
                          {/* Botón WhatsApp */}
                          <button
                            type="button"
                            onClick={(e) => pedirPorWhatsApp(prod, e)}
                            className="flex-1 py-2 px-2.5 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer truncate"
                            title="Pedir este producto directo al WhatsApp"
                          >
                            <IconoWhatsApp className="w-3.5 h-3.5 shrink-0 text-white" />
                            <span className="truncate">Pedir</span>
                          </button>

                          {/* Botón + para agregar al Carrito */}
                          <button
                            type="button"
                            onClick={(e) => agregarAlCarrito(prod, e)}
                            className={`w-9 h-9 shrink-0 rounded-xl font-bold flex items-center justify-center shadow-xs transition active:scale-95 cursor-pointer relative ${enCarrito
                              ? 'bg-emerald-600 text-white ring-2 ring-emerald-200'
                              : 'bg-slate-900 hover:bg-slate-800 text-white'
                              }`}
                            title="Agregar al carrito (+)"
                          >
                            <span className="material-symbols-outlined text-[18px]">add_shopping_cart</span>
                            {enCarrito && (
                              <span className="absolute -top-1.5 -right-1.5 w-4.5 h-4.5 bg-emerald-500 text-white text-[10px] font-black rounded-full flex items-center justify-center ring-2 ring-white">
                                {enCarrito.qty}
                              </span>
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* ══ BARRA FLOTANTE DE CARRITO (CUANDO HAY PRODUCTOS) ══ */}
      {totalUnidades > 0 && (
        <div className="fixed bottom-4 inset-x-4 max-w-lg mx-auto z-40 animate-in slide-in-from-bottom-5">
          <div
            onClick={() => setModalCarritoAbierto(true)}
            className="bg-slate-900 text-white p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-700 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-850 transition active:scale-[0.99]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs relative">
                <span className="material-symbols-outlined text-xl">shopping_cart</span>
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-white text-emerald-900 text-[11px] font-black rounded-full flex items-center justify-center shadow-xs">
                  {totalUnidades}
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-300 truncate">
                  {totalUnidades} {totalUnidades === 1 ? 'producto' : 'productos'} en el carrito
                </p>
                <p className="text-sm font-black text-emerald-400">
                  Total: S/ {totalPrecio.toFixed(2)}
                </p>
              </div>
            </div>

            <button
              type="button"
              className="px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-white font-black text-xs flex items-center gap-1.5 shadow-sm transition shrink-0"
            >
              <span>Ver Carrito</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </button>
          </div>
        </div>
      )}

      {/* ══ MODAL DE DETALLE DE PRODUCTO (estilo catálogo de referidos) ══ */}
      {productoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in"
          onClick={cerrarProductoModal}
        >
          <div
            className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 flex flex-col animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Imagen superior con botón de cierre flotante */}
            <div className="relative h-60 sm:h-72 bg-slate-100 shrink-0">
              {productoModal.image ? (
                <img
                  src={productoModal.image}
                  alt={productoModal.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-300">
                  <span className="material-symbols-outlined text-5xl">image</span>
                </div>
              )}
              <button
                type="button"
                onClick={cerrarProductoModal}
                aria-label="Cerrar producto"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md flex items-center justify-center cursor-pointer transition"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Contenido Modal */}
            <div className="p-4 sm:p-6 flex flex-col gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                    <span className="material-symbols-outlined text-[13px]">storefront</span>
                    {nombreBase}
                  </span>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    {productoModal.category}
                  </span>
                </div>

                <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-2 leading-snug">
                  {productoModal.name}
                </h2>
                <p className="text-2xl font-black text-emerald-700 mt-1">
                  S/ {calcularPrecio(productoModal.price, productoModal.id)}
                </p>

                {productoModal.description &&
                  productoModal.description.replace(/\[afiliado:[^\]]*\]/gi, '').trim() && (
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed whitespace-pre-line">
                      {productoModal.description.replace(/\[afiliado:[^\]]*\]/gi, '').trim()}
                    </p>
                  )}
              </div>

              {/* Cantidad y datos de envío */}
              {!productoModal.agotado && (
                <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">Cantidad</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCantidadModal((c) => Math.max(1, c - 1))}
                        className="w-7 h-7 rounded-lg bg-white border border-slate-200 font-black text-sm cursor-pointer hover:bg-slate-100"
                      >
                        -
                      </button>
                      <span className="text-sm font-black w-6 text-center">{cantidadModal}</span>
                      <button
                        type="button"
                        onClick={() => setCantidadModal((c) => Math.min(20, c + 1))}
                        className="w-7 h-7 rounded-lg bg-white border border-slate-200 font-black text-sm cursor-pointer hover:bg-slate-100"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={nombreCliente}
                    onChange={(e) => setNombreCliente(e.target.value)}
                    placeholder="Tu nombre (opcional)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:border-emerald-500"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEntregaModal('delivery')}
                      className={`py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${entregaModal === 'delivery'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                    >
                      Delivery
                    </button>
                    <button
                      type="button"
                      onClick={() => setEntregaModal('recojo')}
                      className={`py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${entregaModal === 'recojo'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                    >
                      Recojo en tienda
                    </button>
                  </div>

                  {entregaModal === 'delivery' && (
                    <input
                      type="text"
                      value={direccionCliente}
                      onChange={(e) => setDireccionCliente(e.target.value)}
                      placeholder={`Dirección o referencia en ${ciudadLabel}`}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:border-emerald-500"
                    />
                  )}
                </div>
              )}

              {/* Botones del Modal: WhatsApp Directo arriba + Agregar al Carrito abajo (ancho completo) */}
              <div className="flex flex-col gap-2 pt-1">
                {productoModal.agotado ? (
                  <div className="w-full py-3.5 px-4 rounded-xl bg-slate-100 border border-slate-200 text-slate-400 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-not-allowed">
                    <span className="material-symbols-outlined text-[18px]">block</span>
                    <span>Producto temporalmente sin stock (Agotado en proveedor)</span>
                  </div>
                ) : productoModal.reservable ? (
                  <button
                    type="button"
                    onClick={() =>
                      pedirPorWhatsApp(productoModal, undefined, {
                        cantidad: cantidadModal,
                        incluirDatosModal: true,
                      })
                    }
                    className="w-full py-3.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-xs sm:text-sm shadow-sm transition flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                  >
                    <IconoWhatsApp className="w-4 h-4 text-white" />
                    <span>
                      Reservar por WhatsApp · S/{' '}
                      {(Number(calcularPrecio(productoModal.price, productoModal.id)) * cantidadModal).toFixed(2)}
                    </span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        pedirPorWhatsApp(productoModal, undefined, {
                          cantidad: cantidadModal,
                          incluirDatosModal: true,
                        })
                      }
                      className="w-full py-3.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-white font-black text-xs sm:text-sm shadow-sm transition flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                    >
                      <IconoWhatsApp className="w-4 h-4 text-white" />
                      <span>
                        Pedir directo al WhatsApp · S/{' '}
                        {(Number(calcularPrecio(productoModal.price, productoModal.id)) * cantidadModal).toFixed(2)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        agregarAlCarrito(productoModal, undefined, cantidadModal);
                        setProductoModal(null);
                      }}
                      className="w-full py-3.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs sm:text-sm shadow-sm transition flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                    >
                      <span className="material-symbols-outlined text-[18px]">add_shopping_cart</span>
                      <span>+ Agregar al Carrito</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ MODAL / DRAWER DE CARRITO DE COMPRAS ══ */}
      {modalCarritoAbierto && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setModalCarritoAbierto(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[90vh] animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera Carrito */}
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                  <span className="material-symbols-outlined text-[18px]">shopping_cart</span>
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    Tu Carrito de Pedido
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    {totalUnidades} {totalUnidades === 1 ? 'producto' : 'productos'} seleccionados
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setModalCarritoAbierto(false)}
                className="w-8 h-8 rounded-full bg-white hover:bg-slate-200 text-slate-500 flex items-center justify-center transition cursor-pointer border border-slate-200"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            {/* Listado de Productos en el Carrito */}
            <div className="overflow-y-auto p-4 sm:p-5 flex flex-col gap-3 flex-1 divide-y divide-slate-100">
              {itemsCarrito.length === 0 ? (
                <div className="py-12 text-center flex flex-col items-center justify-center gap-2">
                  <span className="material-symbols-outlined text-4xl text-slate-300">remove_shopping_cart</span>
                  <p className="text-xs font-bold text-slate-700">Tu carrito está vacío</p>
                  <p className="text-[11px] text-slate-400">Toca el botón (+) en cualquier producto para sumarlo.</p>
                </div>
              ) : (
                itemsCarrito.map((it) => (
                  <div key={it.producto.id} className="pt-3 first:pt-0 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {it.producto.image ? (
                        <img
                          src={it.producto.image}
                          alt={it.producto.name}
                          className="w-12 h-12 rounded-xl object-cover bg-slate-100 shrink-0 border border-slate-100"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-300 flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-xl">image</span>
                        </div>
                      )}
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 line-clamp-1">
                          {it.producto.name}
                        </h4>
                        <p className="text-xs font-black text-emerald-700 mt-0.5">
                          S/ {it.precioFinal.toFixed(2)}
                        </p>
                      </div>
                    </div>

                    {/* Controles de Cantidad */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50 p-0.5">
                        <button
                          type="button"
                          onClick={() => restarDelCarrito(it.producto.id)}
                          className="w-7 h-7 rounded-lg hover:bg-white text-slate-700 flex items-center justify-center font-bold text-xs transition cursor-pointer"
                        >
                          -
                        </button>
                        <span className="w-6 text-center text-xs font-black text-slate-900">
                          {it.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => agregarAlCarrito(it.producto)}
                          className="w-7 h-7 rounded-lg hover:bg-white text-slate-700 flex items-center justify-center font-bold text-xs transition cursor-pointer"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => eliminarDelCarrito(it.producto.id)}
                        className="w-7 h-7 rounded-lg text-slate-400 hover:text-red-600 transition flex items-center justify-center cursor-pointer"
                        title="Quitar"
                      >
                        <span className="material-symbols-outlined text-[16px]">delete</span>
                      </button>
                    </div>
                  </div>
                ))
              )}

              {/* Formulario de Entrega Rápida */}
              {itemsCarrito.length > 0 && (
                <div className="pt-4 flex flex-col gap-2.5">
                  <p className="text-xs font-bold text-slate-800 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px] text-emerald-600">local_shipping</span>
                    <span>Datos para tu envío en {ciudad} (Opcional):</span>
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Tu nombre completo"
                      value={nombreCliente}
                      onChange={(e) => setNombreCliente(e.target.value)}
                      className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
                    />
                    <input
                      type="text"
                      placeholder="Dirección o referencia"
                      value={direccionCliente}
                      onChange={(e) => setDireccionCliente(e.target.value)}
                      className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Footer Carrito con Total y Enviar WhatsApp */}
            {itemsCarrito.length > 0 && (
              <div className="p-4 sm:p-5 border-t border-slate-100 bg-slate-50 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500 font-bold">Total a Pagar:</span>
                  <span className="text-lg sm:text-xl font-black text-emerald-800 font-mono">
                    S/ {totalPrecio.toFixed(2)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={enviarPedidoCarritoWhatsApp}
                  className="w-full py-3.5 px-4 rounded-2xl bg-[#25D366] hover:bg-[#20ba5a] text-white font-black text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                >
                  <IconoWhatsApp className="w-5 h-5 text-white" />
                  <span>Enviar Pedido por WhatsApp (S/ {totalPrecio.toFixed(2)})</span>
                </button>

                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <button
                    type="button"
                    onClick={vaciarCarrito}
                    className="hover:text-red-600 underline cursor-pointer"
                  >
                    Vaciar carrito
                  </button>
                  <span>Envíos rápidos en {ciudad}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ PIE DE PÁGINA OFICIAL ══ */}
      <footer className="bg-slate-900 text-slate-400 border-t border-slate-800 py-6 text-xs text-center mt-auto">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-white text-sm">{store.name}</span>
            <span>· Catálogo oficial en Boga Network</span>
          </div>
          <p className="text-slate-500">
            Envíos y entregas en {ciudad} · Pedidos coordinados por WhatsApp
          </p>
        </div>
      </footer>
    </div>
  );
}
