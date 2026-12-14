import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { moduloActivo } from '@/lib/modulos';
import { liberarPedidosVencidos, moverStock, stockIlimitado } from '@/lib/stock';
import { COLS_OFERTA, aplicarOferta } from '@/lib/ofertas';
import { descontarStockEnLoyverse } from '@/lib/loyverse';
import { leerCredencialesLoyverse } from '@/lib/loyverseServidor';
import { COL_PRESENTACIONES, claveLinea, leerPresentaciones, nombreConPresentacion, presentacionPorEtiqueta } from '@/lib/presentaciones';
import { frenar } from '@/lib/frenos';
import { ipDe } from '@/lib/transporteServidor';

// Guarda el pedido de la carta en la base ANTES de que el cliente abra WhatsApp.
//
// Antes el pedido salía directo por WhatsApp y no quedaba registrado en ningún lado: por eso no aparecía
// en el panel del dueño, no descontaba stock ni sumaba a las ventas. Esto es un registro extra: el pedido
// por WhatsApp sigue saliendo igual aunque esto falle (el cliente nunca se entera).
//
// El cliente solo manda qué productos y cuántos; los precios y nombres se leen de la base, así nadie
// puede inventar un total. Usa la llave de servicio porque los visitantes no tienen sesión.

export const dynamic = 'force-dynamic';

// products.id es texto: casi todos son UUID, pero los de Delva son números.
const ID_VALIDO = /^[A-Za-z0-9_-]{1,64}$/;
const SLUG = /^[a-z0-9-]{1,80}$/;

// Freno por IP, compartido entre todas las instancias del servidor (lib/frenos.ts).
const VENTANA_MS = 10 * 60_000;
const MAX_POR_VENTANA = 12;

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  // Sin llave de servicio no se puede guardar: no es un error para el cliente.
  if (!url || !key) return NextResponse.json({ ok: false, motivo: 'sin_servicio' });

  const ip = ipDe(request);
  if (await frenar(`pedido-carta:${ip}`, MAX_POR_VENTANA, VENTANA_MS)) return NextResponse.json({ ok: false, motivo: 'limite' }, { status: 429 });

  let body: { store?: unknown; items?: unknown; cliente?: Record<string, unknown>; codigo?: unknown } | null;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, motivo: 'json' }, { status: 400 }); }

  const slug = texto(body?.store, 80);
  if (!SLUG.test(slug)) return NextResponse.json({ ok: false, motivo: 'tienda' }, { status: 400 });

  // Solo ids válidos, cantidades de 1 a 99 y hasta 60 líneas; los repetidos se suman. Un producto con
  // presentaciones ("250 g") es una línea por cada medida pedida.
  const pedidas = new Map<string, { id: string; pres: string; q: number }>();
  for (const l of (Array.isArray(body?.items) ? body.items.slice(0, 60) : []) as { id?: unknown; quantity?: unknown; pres?: unknown }[]) {
    const id = texto(l?.id, 60);
    const pres = texto(l?.pres, 30);
    const q = Math.floor(Number(l?.quantity));
    if (!ID_VALIDO.test(id) || !(q >= 1)) continue;
    const clave = claveLinea(id, pres);
    pedidas.set(clave, { id, pres, q: Math.min(99, (pedidas.get(clave)?.q ?? 0) + Math.min(q, 99)) });
  }
  if (pedidas.size === 0) return NextResponse.json({ ok: false, motivo: 'sin_productos' });

  const db = createClient(url, key, { auth: { persistSession: false } });

  const { data: tienda } = await db
    .from('stores')
    .select('slug,status,modulos,es_revendedor,plan,template,tienda_proveedora')
    .eq('slug', slug)
    .maybeSingle();
  if (!tienda || tienda.status !== 'active') return NextResponse.json({ ok: false, motivo: 'tienda' }, { status: 404 });

  const esTiendaRevendedora =
    tienda.es_revendedor === true ||
    tienda.plan === 'revendedor' ||
    tienda.template === 'network';
  const storeProductos = esTiendaRevendedora ? (tienda.tienda_proveedora || 'delva') : slug;
  const modTienda = tienda.modulos && typeof tienda.modulos === 'object' ? tienda.modulos : {};
  const margenRevendedor = typeof modTienda.margenPorcentaje === 'number' ? modTienda.margenPorcentaje : 15;
  const preciosPersRevendedor =
    modTienda.preciosPersonalizados && typeof modTienda.preciosPersonalizados === 'object'
      ? modTienda.preciosPersonalizados
      : {};

  // Con inventario, antes de mirar el stock: los pedidos de la carta que nunca se concretaron (Pendiente hace más de
  // 24 h) se cancelan y devuelven lo que apartaron. En tiendas revendedoras (Boga Network) el stock del proveedor
  // no se aparta al crear el pedido: se descuenta recién cuando el proveedor lo marca como Entregado.
  if (!esTiendaRevendedora && moduloActivo(tienda.modulos, 'inventario')) await liberarPedidosVencidos(db, slug).catch(() => 0);

  // El precio se lee de la base (nunca del cliente) y es el vigente: si el producto está en oferta se cobra la oferta.
  const ids = Array.from(new Set(Array.from(pedidas.values(), (l) => l.id)));
  // Las columnas extra (ofertas, presentaciones) son opcionales: si su SQL aún no se corrió, cae al conjunto anterior.
  const baseCols = 'id,name,price,stock,status';
  const consulta = (cols: string) => db.from('products').select(cols).eq('store', storeProductos).in('id', ids);
  let { data: productos, error: errProductos } = await consulta(`${baseCols},${COLS_OFERTA},${COL_PRESENTACIONES}`);
  if (errProductos) ({ data: productos, error: errProductos } = await consulta(`${baseCols},${COLS_OFERTA}`) as any);
  if (errProductos) ({ data: productos } = await consulta(baseCols) as any);

  const porId = new Map(((productos ?? []) as any[]).map((p) => [String(p.id), aplicarOferta(p) as any]));
  const lineas: { id: string; name: string; price: number; costPrice?: number; quantity: number; conPres: boolean; sinStock?: boolean }[] = [];
  // Con inventario se revisa si alcanza: el pedido sale igual por WhatsApp (el navegador no espera esta respuesta), pero
  // la línea queda marcada «sin stock» para que el dueño lo vea en su panel antes de confirmarlo.
  let modulosInventario = tienda.modulos;
  if (esTiendaRevendedora && storeProductos !== slug) {
    const { data: prov } = await db.from('stores').select('modulos').eq('slug', storeProductos).maybeSingle();
    modulosInventario = prov?.modulos ?? null;
  }
  const conInventario = moduloActivo(modulosInventario, 'inventario');
  for (const { id, pres, q } of pedidas.values()) {
    const p = porId.get(id);
    if (!p) continue;
    if (pres) {
      // Con presentación el precio sale de la lista guardada en la base; una etiqueta que ya no existe se descarta.
      const elegida = presentacionPorEtiqueta(leerPresentaciones(p.presentaciones), pres);
      if (!elegida) continue;
      const precioFinal = esTiendaRevendedora
        ? Number((preciosPersRevendedor[id] ?? elegida.price * (1 + margenRevendedor / 100)).toFixed(2))
        : elegida.price;
      lineas.push({
        id,
        name: nombreConPresentacion(p.name as string, elegida.label),
        price: precioFinal,
        ...(esTiendaRevendedora ? { costPrice: elegida.price } : {}),
        quantity: q,
        conPres: true,
      });
    } else {
      const sinStock = conInventario && (p.status === 'Agotado' || (!stockIlimitado(p) && Number(p.stock) < q));
      const costoBase = Number(p.price) || 0;
      const precioFinal = esTiendaRevendedora
        ? Number((preciosPersRevendedor[id] ?? costoBase * (1 + margenRevendedor / 100)).toFixed(2))
        : costoBase;
      lineas.push({
        id,
        name: p.name as string,
        price: precioFinal,
        ...(esTiendaRevendedora ? { costPrice: costoBase } : {}),
        quantity: q,
        conPres: false,
        ...(sinStock ? { sinStock } : {}),
      });
    }
  }
  if (lineas.length === 0) return NextResponse.json({ ok: false, motivo: 'sin_productos' });

  const cliente = body?.cliente ?? {};
  const entrega = cliente?.entrega === 'delivery' ? 'delivery' : 'recojo';
  const direccion = texto(cliente?.direccion, 200);

  // Código corto que el cliente ya lleva en su enlace /pedido/<código> (solo letras minúsculas y números).
  const codigoCrudo = texto(body?.codigo, 12);
  const codigo = /^[a-z0-9]{6,12}$/.test(codigoCrudo) ? codigoCrudo : null;

  // Código de afiliado (?ref=...) si el cliente vino desde un enlace de Boga Network.
  const refCrudo = texto((body as any)?.afiliadoRef, 24).toLowerCase();
  const afiliadoRef = /^[a-z0-9-]{3,24}$/.test(refCrudo) ? refCrudo : null;
  let tieneProductoAfiliado = false;
  const comisionPorId = new Map<string, number>();
  if (afiliadoRef && ids.length > 0) {
    const { data: afData, error: afErr } = await db
      .from('products')
      .select('id,description,afiliado_activo,afiliado_comision')
      .eq('store', slug)
      .in('id', ids);
    const rows = afErr
      ? (await db.from('products').select('id,description').eq('store', slug).in('id', ids)).data
      : afData;
    (rows ?? []).forEach((p: any) => {
      const m = String(p.description || '').match(/\[afiliado:(\d+)%?\]/i);
      const pctTag = m ? parseInt(m[1], 10) : null;
      if (p.afiliado_activo === true || (pctTag != null && pctTag > 0)) {
        tieneProductoAfiliado = true;
        comisionPorId.set(String(p.id), Number(p.afiliado_comision) || pctTag || 15);
      }
    });
  }

  const fila = {
    store: slug,
    customer_name: texto(cliente?.nombre, 80) || 'Cliente de la carta',
    customer_phone: texto(cliente?.telefono, 30).replace(/\D/g, '') || null,
    customer_address: entrega === 'delivery' ? (direccion || 'Delivery (sin dirección)') : 'Recojo en tienda',
    items: lineas.map(({ id, name, price, costPrice, quantity, sinStock }) => ({
      id,
      name,
      price,
      ...(typeof costPrice === 'number' ? { cost_price: costPrice } : {}),
      quantity,
      ...(sinStock ? { sin_stock: true } : {}),
      ...(comisionPorId.has(id) ? { afiliado_pct: comisionPorId.get(id) } : {}),
    })),
    total_amount: lineas.reduce((s, l) => s + l.price * l.quantity, 0),
    status: 'Pendiente',
    ...(esTiendaRevendedora ? { payment_method: 'Revendedor · Pago pendiente al proveedor' } : {}),
    order_source: esTiendaRevendedora
      ? 'Boga Network · Revendedor'
      : afiliadoRef && tieneProductoAfiliado
        ? `Afiliado · ${afiliadoRef}`
        : 'Carta',
  };
  const guardar = (f: Record<string, unknown>) => db.from('orders').insert(f).select('id').single();
  let { data: pedido, error } = await guardar(codigo ? { ...fila, codigo } : fila);
  // Si la columna `codigo` todavía no existe (SQL sin correr), el pedido se guarda igual, sin código.
  if (error && codigo) ({ data: pedido, error } = await guardar(fila));

  if (error || !pedido) {
    console.error('Error guardando el pedido de la carta:', error?.message);
    return NextResponse.json({ ok: false, motivo: 'db' });
  }

  // Con inventario, el pedido descuenta stock (si se cancela, el panel lo devuelve).
  // En tiendas revendedoras (Boga Network) el descuento ocurre recién cuando el proveedor marca el pedido como Entregado.
  if (conInventario && !esTiendaRevendedora) {
    await moverStock(db, {
      store: slug,
      motivo: 'venta_carta',
      pedidoId: pedido.id,
      // El stock cuenta unidades enteras: no aplica a lo que se vende por peso o medida (presentaciones).
      lineas: lineas.filter((l) => !l.conPres).map((l) => ({ id: l.id, name: l.name, delta: -l.quantity })),
    });

    // Si tiene integración Loyverse POS activa, descontar también en Loyverse en segundo plano
    const credLoyverse = tienda.modulos?.loyverse ? await leerCredencialesLoyverse(db, slug) : null;
    if (credLoyverse) {
      descontarStockEnLoyverse({
        token: credLoyverse.token,
        itemsVendidos: lineas.filter((l) => !l.conPres).map((l) => ({ id: l.id, name: l.name, quantity: l.quantity })),
        productosDb: ((productos ?? []) as any[]).map((p) => ({
          id: p.id,
          name: p.name,
          sku: p.sku,
          stock: p.stock ?? 0,
        })),
      }).catch((err) => console.error('[Loyverse Order Sync Error]:', err));
    }
  }

  return NextResponse.json({ ok: true, id: pedido.id });
}
