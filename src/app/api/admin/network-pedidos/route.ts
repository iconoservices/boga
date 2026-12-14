import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { moduloActivo } from '@/lib/modulos';
import { devolverStockDePedido, moverStock } from '@/lib/stock';
import { descontarStockEnLoyverse } from '@/lib/loyverse';
import { leerCredencialesLoyverse } from '@/lib/loyverseServidor';

export const dynamic = 'force-dynamic';

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, serviceKey, { auth: { persistSession: false } });
}

async function verificarAccesoTienda(request: Request, supplierSlugs: string[]) {
  const token = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();
  if (!token) return { ok: false };

  const comoUsuario = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } }
  );

  const [{ data: userRes }, { data: esSuperadmin }] = await Promise.all([
    comoUsuario.auth.getUser(),
    comoUsuario.rpc('is_superadmin'),
  ]);

  if (esSuperadmin === true) return { ok: true, esSuperadmin: true, userEmail: userRes?.user?.email ?? null };
  const user = userRes?.user;
  if (!user || supplierSlugs.length === 0) return { ok: false, userEmail: null };

  const admin = getAdminClient();
  const { data: stores } = await admin
    .from('stores')
    .select('slug, user_id, co_admins')
    .in('slug', supplierSlugs);

  const emailLower = (user.email || '').trim().toLowerCase();
  const autorizado = (stores || []).some((st: any) => {
    if (st.user_id && st.user_id === user.id) return true;
    const co = Array.isArray(st.co_admins) ? st.co_admins : [];
    return co.some((e: string) => String(e).trim().toLowerCase() === emailLower);
  });

  return { ok: autorizado, esSuperadmin: false, userEmail: user.email ?? null };
}

// GET: Listar pedidos provenientes de tiendas revendedoras para uno o más proveedores (ej: ?stores=delva)
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const storesParam = searchParams.get('stores') || searchParams.get('store') || '';
  const supplierSlugs = storesParam
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (supplierSlugs.length === 0) {
    return NextResponse.json({ ok: true, pedidos: [] });
  }

  const acceso = await verificarAccesoTienda(request, supplierSlugs);
  if (!acceso.ok) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  const admin = getAdminClient();

  // 1. Buscar todas las tiendas revendedoras que tienen como proveedora a alguna de las tiendas administradas
  const { data: revendedoras, error: errRev } = await admin
    .from('stores')
    .select('slug, name, whatsapp, tienda_proveedora, modulos')
    .in('tienda_proveedora', supplierSlugs);

  if (errRev) {
    return NextResponse.json({ error: errRev.message }, { status: 500 });
  }

  const revList = (revendedoras || []).filter(
    (s: any) => s.slug && !supplierSlugs.includes(s.slug)
  );
  if (revList.length === 0) {
    return NextResponse.json({ ok: true, pedidos: [] });
  }

  const revPorSlug = new Map<string, any>();
  revList.forEach((r: any) => revPorSlug.set(r.slug, r));
  const revSlugs = revList.map((r: any) => r.slug);

  // 2. Obtener pedidos de esas tiendas revendedoras
  const { data: orders, error: errOrders } = await admin
    .from('orders')
    .select('*')
    .in('store', revSlugs)
    .order('created_at', { ascending: false })
    .limit(100);

  if (errOrders) {
    return NextResponse.json({ error: errOrders.message }, { status: 500 });
  }

  const pedidos = (orders || []).map((o: any) => {
    const rev = revPorSlug.get(o.store);
    const mod = rev?.modulos && typeof rev.modulos === 'object' ? rev.modulos : {};
    const margen = typeof mod.margenPorcentaje === 'number' ? mod.margenPorcentaje : 15;
    const total = Number(o.total_amount) || 0;
    const itemsArr = Array.isArray(o.items) ? o.items : [];
    const tieneCostoExacto = itemsArr.some((it: any) => typeof it?.cost_price === 'number');
    const costoProveedor = tieneCostoExacto
      ? Math.round(
          itemsArr.reduce((acc: number, it: any) => {
            const q = Number(it?.quantity) || 1;
            const c = typeof it?.cost_price === 'number' ? it.cost_price : Number(it?.price || 0) / (1 + margen / 100);
            return acc + c * q;
          }, 0) * 100
        ) / 100
      : Math.round((total / (1 + margen / 100)) * 100) / 100;
    const gananciaRevendedor = Math.max(0, Math.round((total - costoProveedor) * 100) / 100);
    const pm = String(o.payment_method || '');
    const pagoReportado =
      /pago enviado|verificado|pagado al proveedor/i.test(pm) ||
      (o.status && o.status !== 'Pendiente' && o.status !== 'Cancelado');

    return {
      id: o.id,
      codigo: o.codigo || String(o.id).slice(0, 8),
      store: o.store,
      revendedor_nombre: rev?.name || o.store,
      revendedor_whatsapp: rev?.whatsapp || '',
      tienda_proveedora: rev?.tienda_proveedora || supplierSlugs[0],
      customer_name: o.customer_name || 'Cliente',
      customer_phone: o.customer_phone || '',
      customer_address: o.customer_address || '',
      items: itemsArr,
      total_amount: total,
      costo_proveedor: costoProveedor,
      ganancia_revendedor: gananciaRevendedor,
      pago_reportado: pagoReportado,
      payment_method: pm || 'Revendedor · Pago pendiente al proveedor',
      status: o.status || 'Pendiente',
      created_at: o.created_at,
    };
  });

  return NextResponse.json({ ok: true, pedidos });
}

// PATCH: La tienda proveedora actualiza el estado del pedido o confirma el pago del revendedor
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, status, payment_method, supplierStore } = body;

    if (!id || (!status && !payment_method)) {
      return NextResponse.json({ error: 'Faltan parámetros' }, { status: 400 });
    }

    const admin = getAdminClient();
    const { data: orderRow } = await admin
      .from('orders')
      .select('id, store, status, items')
      .eq('id', id)
      .maybeSingle();

    if (!orderRow) {
      return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 });
    }

    const { data: revStore } = await admin
      .from('stores')
      .select('tienda_proveedora')
      .eq('slug', orderRow.store)
      .maybeSingle();

    const proveedorSlug = revStore?.tienda_proveedora || supplierStore;
    if (!proveedorSlug) {
      return NextResponse.json({ error: 'No se encontró la tienda proveedora' }, { status: 400 });
    }

    const acceso = await verificarAccesoTienda(request, [proveedorSlug]);
    if (!acceso.ok) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const updatePayload: Record<string, any> = {};
    if (status) updatePayload.status = status;
    if (payment_method) updatePayload.payment_method = payment_method;

    const { error } = await admin
      .from('orders')
      .update(updatePayload)
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Al marcar como Entregado, descontar del inventario del proveedor (si tiene inventario activo y aún no se descontó).
    if (status === 'Entregado' && orderRow.status !== 'Entregado') {
      const { data: provStore } = await admin
        .from('stores')
        .select('modulos')
        .eq('slug', proveedorSlug)
        .maybeSingle();

      if (moduloActivo(provStore?.modulos, 'inventario')) {
        const { data: movs } = await admin
          .from('stock_movements')
          .select('delta')
          .eq('pedido_id', id);
        const netDelta = (movs || []).reduce((acc, m: any) => acc + (Number(m.delta) || 0), 0);

        if (netDelta >= 0) {
          const itemsArr = Array.isArray(orderRow.items) ? orderRow.items : [];
          const lineas = itemsArr
            .map((it: any) => ({
              id: typeof it?.id === 'string' || typeof it?.id === 'number' ? String(it.id).trim() : '',
              name: String(it?.name || it?.id || 'Producto'),
              quantity: Math.max(0, Math.floor(Number(it?.quantity) || 0)),
            }))
            .filter((l) => l.id.length > 0 && l.quantity > 0);

          if (lineas.length > 0) {
            await moverStock(admin, {
              store: proveedorSlug,
              motivo: 'venta_carta',
              pedidoId: id,
              usuario: acceso.userEmail,
              lineas: lineas.map((l) => ({ id: l.id, name: l.name, delta: -l.quantity })),
            });

            const credLoyverse = provStore?.modulos?.loyverse ? await leerCredencialesLoyverse(admin, proveedorSlug) : null;
            if (credLoyverse) {
              const ids = Array.from(new Set(lineas.map((l) => l.id)));
              const { data: prods } = await admin
                .from('products')
                .select('id, name, sku, stock')
                .eq('store', proveedorSlug)
                .in('id', ids);
              if (prods && prods.length > 0) {
                descontarStockEnLoyverse({
                  token: credLoyverse.token,
                  itemsVendidos: lineas.map((l) => ({ id: l.id, name: l.name, quantity: l.quantity })),
                  productosDb: prods.map((p: any) => ({
                    id: p.id,
                    name: p.name,
                    sku: p.sku,
                    stock: p.stock ?? 0,
                  })),
                }).catch((err) => console.error('[Loyverse Network Order Sync Error]:', err));
              }
            }
          }
        }
      }
    } else if (status === 'Cancelado' && orderRow.status !== 'Cancelado') {
      await devolverStockDePedido(admin, { id, store: proveedorSlug }, acceso.userEmail);
    }

    return NextResponse.json({ ok: true, id, ...updatePayload });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Error del servidor' }, { status: 500 });
  }
}
