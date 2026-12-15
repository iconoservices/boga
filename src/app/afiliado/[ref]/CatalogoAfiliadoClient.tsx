'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { generarCodigoPedido, guardarMiPedido } from '@/lib/pedidos';

interface ProductoAfiliado {
  id: string;
  name: string;
  description?: string | null;
  price: number;
  precio_oferta?: number | null;
  oferta_hasta?: string | null;
  image?: string | null;
  category?: string | null;
  store: string;
  status?: string | null;
  afiliado_activo?: boolean;
  afiliado_comision?: number | null;
}

interface TiendaInfo {
  slug: string;
  name: string;
  whatsapp?: string | null;
  logo_image?: string | null;
}

function precioVigente(p: ProductoAfiliado): number {
  const base = Number(p.price) || 0;
  const oferta = Number(p.precio_oferta);
  if (oferta > 0 && oferta < base) {
    if (!p.oferta_hasta) return oferta;
    const hasta = new Date(p.oferta_hasta).getTime();
    if (!Number.isNaN(hasta) && hasta >= Date.now()) return oferta;
  }
  return base;
}

function CatalogoAfiliadoContent() {
  const params = useParams<{ ref: string }>();
  const searchParams = useSearchParams();
  const refCode = decodeURIComponent(String(params?.ref || '')).trim().toLowerCase();
  const initialProductId = searchParams.get('p') || '';

  const [productos, setProductos] = useState<ProductoAfiliado[]>([]);
  const [tiendasMap, setTiendasMap] = useState<Record<string, TiendaInfo>>({});
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [categoria, setCategoria] = useState('todas');
  const [productoActivo, setProductoActivo] = useState<ProductoAfiliado | null>(null);

  // Formulario rápido de pedido en el modal
  const [cantidad, setCantidad] = useState(1);
  const [nombreCliente, setNombreCliente] = useState('');
  const [telefonoCliente, setTelefonoCliente] = useState('');
  const [entrega, setEntrega] = useState<'delivery' | 'recojo'>('delivery');
  const [direccion, setDireccion] = useState('');
  const [pedidoEnviado, setPedidoEnviado] = useState(false);
  const [errorForm, setErrorForm] = useState('');

  useEffect(() => {
    let vivo = true;
    setCargando(true);

    Promise.allSettled([
      supabase
        .from('stores')
        .select('slug,name,whatsapp,logo_image,status')
        .eq('status', 'active'),
      supabase
        .from('products')
        .select('id,name,description,price,image,category,store,status')
        .ilike('description', '%[afiliado:%')
        .limit(200),
      supabase
        .from('products')
        .select('id,name,description,price,image,category,store,status,afiliado_activo,afiliado_comision')
        .eq('afiliado_activo', true)
        .limit(200),
    ])
      .then(([resStores, resTag, resCol]) => {
        if (!vivo) return;
        const storesData = resStores.status === 'fulfilled' ? ((resStores.value as any)?.data || []) : [];
        const map: Record<string, TiendaInfo> = {};
        storesData.forEach((s: any) => {
          map[s.slug] = {
            slug: s.slug,
            name: s.name || s.slug,
            whatsapp: s.whatsapp || '',
            logo_image: s.logo_image || '',
          };
        });
        setTiendasMap(map);

        const tagProds = resTag.status === 'fulfilled' ? ((resTag.value as any)?.data || []) : [];
        const colProds = resCol.status === 'fulfilled' ? ((resCol.value as any)?.data || []) : [];
        const merged = new Map<string, ProductoAfiliado>();
        [...tagProds, ...colProds].forEach((p: any) => {
          if (p && p.id && p.status !== 'Inactivo' && map[p.store]) {
            merged.set(String(p.id), p);
          }
        });
        const lista = Array.from(merged.values());
        setProductos(lista);

        if (initialProductId) {
          const found = lista.find((p) => String(p.id) === String(initialProductId));
          if (found) setProductoActivo(found);
        }
      })
      .finally(() => {
        if (vivo) setCargando(false);
      });

    return () => {
      vivo = false;
    };
  }, [initialProductId]);

  // Guardar atribución cuando se abre un producto de una tienda
  useEffect(() => {
    if (!productoActivo || !refCode || typeof window === 'undefined') return;
    try {
      localStorage.setItem(
        'boga_afiliado_ref',
        JSON.stringify({ code: refCode, store: productoActivo.store, ts: Date.now() })
      );
    } catch {}
  }, [productoActivo, refCode]);

  const categorias = useMemo(() => {
    const counts: Record<string, number> = {};
    productos.forEach((p) => {
      const cat = (p.category || 'General').trim();
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [productos]);

  const filtrados = useMemo(() => {
    return productos.filter((p) => {
      const q = busqueda.trim().toLowerCase();
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (tiendasMap[p.store]?.name || p.store).toLowerCase().includes(q);
      const matchCat =
        categoria === 'todas' ||
        (p.category || 'General').trim().toLowerCase() === categoria.toLowerCase();
      return matchQ && matchCat;
    });
  }, [productos, busqueda, categoria, tiendasMap]);

  const abrirProducto = (p: ProductoAfiliado) => {
    setProductoActivo(p);
    setCantidad(1);
    setPedidoEnviado(false);
    setErrorForm('');
  };

  const hacerPedidoWhatsApp = (prod: ProductoAfiliado) => {
    if (!nombreCliente.trim()) {
      setErrorForm('Ingresa tu nombre para registrar el pedido.');
      return;
    }
    if (telefonoCliente.replace(/\D/g, '').length < 6) {
      setErrorForm('Ingresa tu número de WhatsApp o teléfono para contactarte.');
      return;
    }
    setErrorForm('');
    const tienda = tiendasMap[prod.store];
    const precio = precioVigente(prod);
    const total = (precio * cantidad).toFixed(2);
    const codigo = generarCodigoPedido();

    try {
      localStorage.setItem(
        'boga_afiliado_ref',
        JSON.stringify({ code: refCode, store: prod.store, ts: Date.now() })
      );
      void fetch('/api/pedidos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          store: prod.store,
          items: [{ id: String(prod.id), quantity: cantidad }],
          cliente: {
            nombre: nombreCliente.trim() || 'Cliente Afiliado',
            telefono: telefonoCliente.trim(),
            entrega,
            direccion: entrega === 'delivery' ? direccion.trim() : 'Recojo en tienda',
          },
          codigo,
          afiliadoRef: refCode,
        }),
        keepalive: true,
      }).catch(() => {});

      guardarMiPedido({
        codigo,
        tienda: tienda?.name || prod.store,
        slug: prod.store,
      });
    } catch {}

    const wspRaw = (tienda?.whatsapp || '').replace(/\D/g, '');
    const wspNum = wspRaw.length === 9 ? `51${wspRaw}` : wspRaw;
    const msg = [
      `¡Hola *${tienda?.name || prod.store}*! Vengo recomendado (código: *${refCode}*).`,
      ``,
      `🛒 *Pedido:* ${cantidad}x ${prod.name}`,
      `💰 *Total:* S/ ${total}`,
      nombreCliente.trim() ? `👤 *Nombre:* ${nombreCliente.trim()}` : '',
      telefonoCliente.trim() ? `📱 *WhatsApp:* ${telefonoCliente.trim()}` : '',
      entrega === 'delivery'
        ? `🚚 *Entrega:* Delivery${direccion.trim() ? ` (${direccion.trim()})` : ''}`
        : `🏪 *Entrega:* Recojo en tienda`,
      `🔖 *Código pedido:* #${codigo}`,
    ]
      .filter(Boolean)
      .join('\n');

    setPedidoEnviado(true);
    if (wspNum) {
      window.open(`https://wa.me/${wspNum}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Cabecera fija con acceso a Boga Market */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shrink-0 shadow-xs">
              <span className="material-symbols-outlined text-[20px]">loyalty</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm sm:text-base font-black text-slate-900 truncate">
                  Catálogo Recomendado
                </h1>
                {refCode && (
                  <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-[10px] font-bold">
                    #{refCode}
                  </span>
                )}
              </div>
              <p className="text-[10px] sm:text-xs text-slate-500 truncate">
                Productos seleccionados de tiendas verificadas en BogaHub
              </p>
            </div>
          </div>

          <Link
            href="/market"
            className="px-3 sm:px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center gap-1.5 shrink-0 transition active:scale-95 shadow-xs"
          >
            <span className="material-symbols-outlined text-[16px]">storefront</span>
            <span>Ir a Boga Market</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-6 flex flex-col gap-4">
        {/* Buscador y filtros */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white p-3 rounded-2xl border border-slate-200/90 shadow-2xs">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
              search
            </span>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar producto o tienda..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-medium focus:outline-hidden focus:border-emerald-500 transition"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
            <button
              type="button"
              onClick={() => setCategoria('todas')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                categoria === 'todas'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Todos ({productos.length})
            </button>
            {categorias.map((c) => (
              <button
                key={c.name}
                type="button"
                onClick={() => setCategoria(c.name)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                  categoria.toLowerCase() === c.name.toLowerCase()
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {c.name} ({c.count})
              </button>
            ))}
          </div>
        </div>

        {/* Grilla de productos con comisión activa */}
        {cargando ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="bg-white rounded-2xl border border-slate-200 p-3 h-64 animate-pulse" />
            ))}
          </div>
        ) : filtrados.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center max-w-md mx-auto my-6">
            <span className="material-symbols-outlined text-4xl text-slate-300">inventory_2</span>
            <p className="text-sm font-bold text-slate-800 mt-2">No hay productos disponibles</p>
            <p className="text-xs text-slate-500 mt-1">Explora todas las tiendas en Boga Market.</p>
            <Link
              href="/market"
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-black"
            >
              <span className="material-symbols-outlined text-[16px]">storefront</span>
              <span>Ir a Boga Market</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {filtrados.map((prod) => {
              const precio = precioVigente(prod);
              const tiendaNombre = tiendasMap[prod.store]?.name || prod.store;
              const agotado = prod.status === 'Agotado';
              return (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => abrirProducto(prod)}
                  className="text-left bg-white rounded-2xl border border-slate-200/90 hover:border-emerald-400 hover:shadow-md transition p-2.5 sm:p-3.5 flex flex-col justify-between gap-2.5 cursor-pointer group active:scale-[0.99]"
                >
                  <div>
                    <div className="w-full aspect-square rounded-xl bg-slate-100 overflow-hidden relative border border-slate-100">
                      {agotado && (
                        <span className="absolute top-1.5 left-1.5 z-10 bg-rose-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full">
                          Agotado
                        </span>
                      )}
                      {prod.image ? (
                        <img
                          src={prod.image}
                          alt={prod.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                          <span className="material-symbols-outlined text-3xl">image</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-2.5">
                      <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 truncate">
                        <span className="material-symbols-outlined text-[12px] text-emerald-600">storefront</span>
                        <span className="truncate">{tiendaNombre}</span>
                      </div>
                      <h2 className="text-xs sm:text-sm font-black text-slate-900 line-clamp-2 mt-0.5 leading-snug">
                        {prod.name}
                      </h2>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <span className="text-sm sm:text-base font-black text-emerald-700">
                      S/ {precio.toFixed(2)}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-600 group-hover:bg-emerald-700 text-white text-[10px] sm:text-xs font-black">
                      Ver / Pedir
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal de Producto Seleccionado */}
      {productoActivo && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setProductoActivo(null)}
        >
          <div
            className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-60 sm:h-72 bg-slate-100 shrink-0">
              {productoActivo.image ? (
                <img
                  src={productoActivo.image}
                  alt={productoActivo.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-300">
                  <span className="material-symbols-outlined text-5xl">image</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setProductoActivo(null)}
                aria-label="Cerrar producto"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-4 sm:p-6 flex flex-col gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                    <span className="material-symbols-outlined text-[13px]">storefront</span>
                    {tiendasMap[productoActivo.store]?.name || productoActivo.store}
                  </span>
                  {refCode && (
                    <span className="text-[10px] font-mono font-bold text-slate-400">
                      Ref: {refCode}
                    </span>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-2 leading-snug">
                  {productoActivo.name}
                </h2>
                <p className="text-2xl font-black text-emerald-700 mt-1">
                  S/ {precioVigente(productoActivo).toFixed(2)}
                </p>
                {productoActivo.description && productoActivo.description.replace(/\[afiliado:[^\]]*\]/gi, '').trim() && (
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed whitespace-pre-line">
                    {productoActivo.description.replace(/\[afiliado:[^\]]*\]/gi, '').trim()}
                  </p>
                )}
              </div>

              {/* Cantidad y datos de envío */}
              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Cantidad</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCantidad((c) => Math.max(1, c - 1))}
                      className="w-7 h-7 rounded-lg bg-white border border-slate-200 font-black text-sm cursor-pointer"
                    >
                      -
                    </button>
                    <span className="text-sm font-black w-6 text-center">{cantidad}</span>
                    <button
                      type="button"
                      onClick={() => setCantidad((c) => Math.min(20, c + 1))}
                      className="w-7 h-7 rounded-lg bg-white border border-slate-200 font-black text-sm cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={nombreCliente}
                  onChange={(e) => { setNombreCliente(e.target.value); if (errorForm) setErrorForm(''); }}
                  placeholder="Tu nombre completo *"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />

                <input
                  type="tel"
                  value={telefonoCliente}
                  onChange={(e) => { setTelefonoCliente(e.target.value); if (errorForm) setErrorForm(''); }}
                  placeholder="Tu WhatsApp / teléfono *"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEntrega('delivery')}
                    className={`py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      entrega === 'delivery'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntrega('recojo')}
                    className={`py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      entrega === 'recojo'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    Recojo en tienda
                  </button>
                </div>

                {entrega === 'delivery' && (
                  <input
                    type="text"
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                    placeholder="Dirección o referencia en Pucallpa"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                )}
              </div>

              {errorForm && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold text-center">
                  {errorForm}
                </div>
              )}

              {pedidoEnviado && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold text-center">
                  ¡Pedido registrado! Puedes seguir viendo más productos en el catálogo.
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  disabled={productoActivo.status === 'Agotado'}
                  onClick={() => hacerPedidoWhatsApp(productoActivo)}
                  className="flex-1 py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[18px]">chat</span>
                  <span>Pedir por WhatsApp · S/ {(precioVigente(productoActivo) * cantidad).toFixed(2)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setProductoActivo(null)}
                  className="py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Ver más del catálogo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CatalogoAfiliadoPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <CatalogoAfiliadoContent />
    </Suspense>
  );
}
