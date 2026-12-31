import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { enMarketplace } from '@/lib/modulos';
import { COLS_OFERTA, aplicarOferta } from '@/lib/ofertas';
import { hoyLima } from '@/lib/fechaLima';
import { claveFechaEvento } from '@/lib/eventos';

// Catálogo completo del marketplace (todas las tiendas + productos), en UN
// endpoint cacheado. /market y /explore lo consumen en vez de pegarle a
// Supabase desde el navegador de cada visitante.
//
// Antes: cada visita a /market bajaba la tabla entera de `products` con
// select('*'). Con tráfico o un bot, eso se comía los GB de egress de Supabase.
// Ahora: Supabase se consulta como máximo 1 vez cada 2 min y el resto sale del
// caché de Vercel. Se piden solo las columnas que el marketplace muestra
// (sin `description`, que es el campo pesado).

export const revalidate = 120;

// Una tienda con subdominio propio activo (plan de pago) se abre en su dirección
// <slug>.bogahub.app, FUERA de la app instalada, como si fuera una app aparte
// (igual que Delva). Se calcula acá para que todas las pantallas lo reciban como
// `external_url` sin tocar cada una. Un external_url propio de la tienda manda.
const DOMINIO = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://bogahub.app').host;
const conDireccionPropia = <T extends { slug: string; external_url?: string | null; subdominio_activo?: boolean | null }>(s: T) => {
  const { subdominio_activo, ...resto } = s;
  return { ...resto, external_url: s.external_url || (subdominio_activo ? `https://${s.slug}.${DOMINIO}` : null) };
};

// `page` distingue el carrusel de banners a devolver: 'market' (default, con
// tiendas+productos) o 'home' (el Inicio "/", que no necesita ni tiendas ni
// productos — pedirlos igual seria egress de mas por nada).
// Sin fila en banner_page_settings para una pagina, cae al estilo que esa
// pagina ya tenia hardcodeado antes de que esto fuera editable.
const ESTILO_DEFECTO: Record<string, string> = { market: 'center', home: 'bottom', trabajos: 'center' };

// Productos con su precio de oferta (ver lib/ofertas.ts). Si las columnas todavía no existen en la base
// (SQL de ofertas sin correr), pide las de siempre para que el catálogo no quede vacío.
async function productosConOferta() {
  const base = 'id,name,price,category,image,store,status';
  // `en_market` (false = no sale en BogaHub): si el SQL aún no se corrió, se pide sin esa columna.
  const r0 = await supabase.from('products').select(`${base},${COLS_OFERTA},es_servicio,es_combo,en_market`);
  if (!r0.error) return r0;
  const r = await supabase.from('products').select(`${base},${COLS_OFERTA},es_servicio,es_combo`);
  if (!r.error) return r;
  const r1 = await supabase.from('products').select(`${base},${COLS_OFERTA},es_servicio`);
  if (!r1.error) return r1;
  const r2 = await supabase.from('products').select(`${base},${COLS_OFERTA}`);
  if (!r2.error) return r2;
  return supabase.from('products').select(base);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const page = searchParams.get('page') || 'market';
  // stale-if-error: si Supabase falla (p. ej. 402 por egress), Cloudflare sigue
  // sirviendo la última copia buena hasta 24 h en vez de mostrar el catálogo vacío.
  const cacheHeaders = { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600, stale-if-error=86400' };
  const falloSupabase = () =>
    NextResponse.json({ error: 'catalogo no disponible' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });

  const estiloPromise = supabase.from('banner_page_settings').select('style').eq('page', page).maybeSingle();

  if (page !== 'market') {
    const [{ data: banners, error: errBanners }, { data: estilo }] = await Promise.all([
      supabase
        .from('market_banners')
        .select('id,image,tag,title1,title2,sub,link,show_text')
        .eq('active', true)
        .eq('page', page)
        .order('sort_order', { ascending: true }),
      estiloPromise,
    ]);
    if (errBanners) return falloSupabase();

    let bannersFinales = banners ?? [];

    if (page === 'home') {
      try {
        const { data: configEvento } = await supabase
          .from('site_settings')
          .select('valor')
          .eq('clave', 'banner_inicio_proximo_evento')
          .maybeSingle();

        if (configEvento?.valor === 'true') {
          const hoy = hoyLima();
          const { data: eventosActivos } = await supabase
            .from('events')
            .select('id,titulo,lugar,dia,mes,fecha,img,descripcion')
            .eq('status', 'activo')
            .or(`fecha.is.null,fecha.gte.${hoy}`)
            .order('fecha', { ascending: true, nullsFirst: false })
            .order('orden', { ascending: true })
            .order('created_at', { ascending: true });

          const [proxEvento] = (eventosActivos ?? [])
            .filter((e) => Boolean(e.img))
            .sort((a, b) =>
              claveFechaEvento({ fecha: a.fecha ?? '', dia: a.dia ?? '', mes: a.mes ?? '' }, hoy)
                .localeCompare(claveFechaEvento({ fecha: b.fecha ?? '', dia: b.dia ?? '', mes: b.mes ?? '' }, hoy)),
            );

          if (proxEvento && proxEvento.img) {
            const tag = `Próximo Evento · ${proxEvento.dia || ''} ${proxEvento.mes || ''}`.trim();
            const bannerEvento = {
              id: `auto-event-${proxEvento.id}`,
              image: proxEvento.img,
              tag: tag.length > 3 ? tag : 'Próximo Evento',
              title1: proxEvento.titulo,
              title2: proxEvento.lugar ? `en ${proxEvento.lugar}` : '',
              sub: proxEvento.descripcion ? (proxEvento.descripcion.length > 80 ? proxEvento.descripcion.slice(0, 77) + '...' : proxEvento.descripcion) : 'Entradas y detalles en la agenda de eventos',
              link: '/eventos',
              show_text: true,
            };
            bannersFinales = [bannerEvento, ...bannersFinales];
          }
        }
      } catch (e) {
        console.error('Error insertando banner de evento automático:', e);
      }
    }

    return NextResponse.json(
      { stores: [], products: [], banners: bannersFinales, bannerStyle: estilo?.style || ESTILO_DEFECTO[page] || 'center' },
      { headers: cacheHeaders },
    );
  }

  const [stores, products, banners, estilo, configRow] = await Promise.all([
    supabase
      .from('stores')
      .select('slug,name,tagline,marketplace_category,template,hero_image,hero_alt,logo_image,whatsapp,theme,categories,status,external_url,subdominio_activo,modulos'),
    productosConOferta(),
    supabase
      .from('market_banners')
      .select('id,image,tag,title1,title2,sub,link,show_text')
      .eq('active', true)
      .eq('page', 'market')
      .order('sort_order', { ascending: true }),
    estiloPromise,
    supabase.from('site_settings').select('valor').eq('clave', 'home_lo_que_se_pide').maybeSingle(),
  ]);

  let homeMarketConfig = null;
  if (configRow?.data?.valor) {
    try {
      homeMarketConfig = typeof configRow.data.valor === 'string' ? JSON.parse(configRow.data.valor) : configRow.data.valor;
    } catch { }
  }

  if (stores.error || products.error) return falloSupabase();

  // Las tiendas que el superadmin sacó del marketplace (modulos.marketplace = false) no salen acá ni
  // con sus productos; siguen abiertas en su propio link.
  const visibles = (stores.data ?? []).filter((s) => s.status !== 'inactive' && enMarketplace(s.modulos));
  const slugsVisibles = new Set(visibles.map((s) => s.slug));

  return NextResponse.json(
    {
      stores: visibles.map(({ modulos: _modulos, ...s }) => conDireccionPropia(s)),
      // Apagado = no aparece: ni los Agotados (sin stock o desactivados a mano) ni los Inactivos (ocultos) salen en Inicio, Explorar ni Market.
      // La carta de cada tienda sí los puede pedir (ver /api/catalog/[slug]) para ofrecerlos como reserva.
      products: ((products.data ?? []) as any[])
        .filter((p) => slugsVisibles.has(p.store) && p.status !== 'Agotado' && p.status !== 'Inactivo' && p.en_market !== false)
        .map(aplicarOferta),
      banners: banners.data ?? [],
      bannerStyle: estilo.data?.style || ESTILO_DEFECTO.market,
      homeMarketConfig,
    },
    { headers: cacheHeaders },
  );
}
