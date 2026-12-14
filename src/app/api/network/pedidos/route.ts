import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, serviceKey);
}

// GET: Obtener pedidos y resumen de recaudación de las tiendas del revendedor
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slugsParam = searchParams.get('slug')?.toLowerCase().trim();

  if (!slugsParam) {
    return NextResponse.json({ error: 'Falta el parámetro slug' }, { status: 400 });
  }

  const slugs = slugsParam.split(',').map((s) => s.trim()).filter(Boolean);
  const admin = getAdminClient();

  try {
    // 1. Obtener información de las tiendas para conocer los márgenes y proveedor
    const { data: storesData } = await admin
      .from('stores')
      .select('slug, name, modulos, tienda_proveedora')
      .in('slug', slugs);

    const margenesPorTienda: Record<string, number> = {};
    const proveedorPorTienda: Record<string, string> = {};
    const provSlugs = new Set<string>();
    (storesData || []).forEach((st) => {
      const mod = st.modulos && typeof st.modulos === 'object' ? st.modulos : {};
      margenesPorTienda[st.slug] = typeof mod.margenPorcentaje === 'number' ? mod.margenPorcentaje : 15;
      const prov = st.tienda_proveedora || mod.tiendaSeleccionada || 'delva';
      proveedorPorTienda[st.slug] = prov;
      if (prov) provSlugs.add(prov);
    });

    const provInfo: Record<string, { name: string; whatsapp: string }> = {};
    if (provSlugs.size > 0) {
      const { data: provRows } = await admin
        .from('stores')
        .select('slug, name, whatsapp')
        .in('slug', Array.from(provSlugs));
      (provRows || []).forEach((p) => {
        provInfo[p.slug] = { name: p.name || p.slug, whatsapp: p.whatsapp || '' };
      });
    }

    // 2. Obtener pedidos de estas tiendas
    const { data: orders, error: errOrders } = await admin
      .from('orders')
      .select('*')
      .in('store', slugs)
      .order('created_at', { ascending: false });

    if (errOrders) {
      console.error('[API network/pedidos GET error]:', errOrders.message);
      return NextResponse.json({ error: errOrders.message }, { status: 500 });
    }

    const pedidosProcesados = (orders || []).map((o) => {
      const total = Number(o.total_amount) || 0;
      const margen = margenesPorTienda[o.store] || 15;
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

      const ganancia = Math.max(0, Math.round((total - costoProveedor) * 100) / 100);
      const pm = String(o.payment_method || '');
      const pagoReportado =
        /pago enviado|verificado|pagado al proveedor/i.test(pm) ||
        (o.status && o.status !== 'Pendiente' && o.status !== 'Cancelado');
      const provSlug = proveedorPorTienda[o.store] || 'delva';

      return {
        id: o.id,
        codigo: o.codigo || o.id.slice(0, 8),
        store: o.store,
        tienda_proveedora: provSlug,
        proveedor_nombre: provInfo[provSlug]?.name || provSlug,
        proveedor_whatsapp: provInfo[provSlug]?.whatsapp || '',
        customer_name: o.customer_name || 'Cliente de WhatsApp',
        customer_phone: o.customer_phone || '',
        customer_address: o.customer_address || '',
        items: itemsArr,
        total_amount: total,
        costo_proveedor: costoProveedor,
        ganancia_estimada: ganancia,
        pago_reportado: pagoReportado,
        status: o.status || 'Pendiente',
        order_source: o.order_source || 'Catálogo Virtual',
        payment_method: pm || 'Revendedor · Pago pendiente al proveedor',
        created_at: o.created_at,
      };
    });

    // 3. Métricas de recaudación
    let totalRecaudado = 0;
    let gananciasCobradas = 0;
    let gananciasPendientes = 0;
    let pedidosEntregados = 0;
    let pedidosPendientes = 0;

    pedidosProcesados.forEach((p) => {
      if (p.status === 'Entregado') {
        totalRecaudado += p.total_amount;
        gananciasCobradas += p.ganancia_estimada;
        pedidosEntregados += 1;
      } else if (p.status !== 'Cancelado') {
        gananciasPendientes += p.ganancia_estimada;
        pedidosPendientes += 1;
      }
    });

    return NextResponse.json({
      ok: true,
      resumen: {
        totalRecaudado: Number(totalRecaudado.toFixed(2)),
        gananciasCobradas: Number(gananciasCobradas.toFixed(2)),
        gananciasPendientes: Number(gananciasPendientes.toFixed(2)),
        totalPedidos: pedidosProcesados.length,
        pedidosEntregados,
        pedidosPendientes,
      },
      pedidos: pedidosProcesados,
    });
  } catch (err: any) {
    console.error('[API network/pedidos unexpected error]:', err);
    return NextResponse.json({ error: err?.message || 'Error del servidor' }, { status: 500 });
  }
}

// PATCH: Reportar pago al proveedor (revendedor) o actualizar estado
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, status, accion } = body;

    if (!id || (!status && accion !== 'reportar_pago')) {
      return NextResponse.json({ error: 'Faltan campos id o status' }, { status: 400 });
    }

    const admin = getAdminClient();
    const updatePayload =
      accion === 'reportar_pago'
        ? {
            payment_method: 'Pago enviado al proveedor',
            order_source: 'Boga Network · Pago reportado',
          }
        : { status };

    const { error } = await admin
      .from('orders')
      .update(updatePayload)
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, id, ...updatePayload });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Error del servidor' }, { status: 500 });
  }
}

// POST: Registrar un pedido manual o de prueba para el revendedor
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      store,
      customer_name,
      customer_phone,
      customer_address,
      items,
      total_amount,
      status = 'Pendiente',
    } = body;

    if (!store || !customer_name || !total_amount) {
      return NextResponse.json({ error: 'Faltan datos obligatorios (store, customer_name, total_amount)' }, { status: 400 });
    }

    const admin = getAdminClient();
    const codigo = Math.random().toString(36).substring(2, 9);

    const { data, error } = await admin
      .from('orders')
      .insert({
        store,
        codigo,
        customer_name,
        customer_phone: customer_phone || null,
        customer_address: customer_address || 'Entrega en Pucallpa',
        items: items || [{ name: 'Venta por catálogo', quantity: 1, price: total_amount }],
        total_amount: Number(total_amount),
        status,
        order_source: 'Boga Network Revendedor',
      })
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, pedido: data });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Error del servidor' }, { status: 500 });
  }
}

