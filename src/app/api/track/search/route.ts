import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { normalizarTexto } from '@/lib/busqueda';

// Endpoint para registrar búsquedas (exitosas y fallidas) en segundo plano.
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const queryRaw = typeof body.query_raw === 'string' ? body.query_raw.trim().slice(0, 120) : '';
    const queryNorm = typeof body.query_norm === 'string' && body.query_norm.trim()
      ? normalizarTexto(body.query_norm).slice(0, 120)
      : normalizarTexto(queryRaw).slice(0, 120);

    if (queryRaw.length < 2 || !queryNorm) {
      return NextResponse.json({ ok: false, error: 'query inválida' }, { status: 400 });
    }

    const resultsCount = Number.isFinite(body.results_count) ? Math.max(0, Math.round(body.results_count)) : 0;
    const productsCount = Number.isFinite(body.products_count) ? Math.max(0, Math.round(body.products_count)) : 0;
    const storesCount = Number.isFinite(body.stores_count) ? Math.max(0, Math.round(body.stores_count)) : 0;
    const categoriaDetectada = typeof body.categoria_detectada === 'string' && body.categoria_detectada.trim()
      ? body.categoria_detectada.trim().slice(0, 80)
      : null;
    const origen = typeof body.origen === 'string' ? body.origen.trim().slice(0, 120) : '/explore';
    const metadata = typeof body.metadata === 'object' && body.metadata !== null ? body.metadata : {};
    const userAgent = req.headers.get('user-agent') || '';

    // Insertar en Supabase (si la tabla aún no existe, no bloquea al cliente)
    const { error } = await supabase.from('search_logs').insert({
      query_raw: queryRaw,
      query_norm: queryNorm,
      results_count: resultsCount,
      products_count: productsCount,
      stores_count: storesCount,
      categoria_detectada: categoriaDetectada,
      origen,
      metadata,
      user_agent: userAgent.slice(0, 200),
    });

    if (error) {
      console.warn('search_logs insert notice:', error.message);
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'error';
    return NextResponse.json({ ok: false, error: msg }, { status: 200 }); // Siempre 200 para que sendBeacon no genere ruido
  }
}
