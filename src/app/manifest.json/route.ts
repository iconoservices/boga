import { NextRequest } from 'next/server';
import { getTemplate } from '@/lib/templates.config';
import { BOGA_DEFAULT_ICON } from '@/lib/stores.config';
import { supabase } from '@/lib/supabase';
import { tieneAppPropia } from '@/lib/appPropia';

// El icono puede venir de una subida del comercio (jpg, png, webp) o de un
// asset propio (svg). Declarar un tipo que no corresponde hace que el navegador
// pueda descartar el icono y dejar la tienda sin poder instalarse.
function mimeFromUrl(url: string): string {
  const ext = url.split('?')[0].split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'svg': return 'image/svg+xml';
    case 'jpg':
    case 'jpeg': return 'image/jpeg';
    case 'webp': return 'image/webp';
    default: return 'image/png';
  }
}

// En <tienda>.bogahub.app la portada "/" es la tienda, así que la ruta no trae el slug:
// se saca del subdominio. Ahí la app se instala con su propia identidad (id/scope "/").
const SUBDOMINIOS_RESERVADOS = new Set(['www', 'tiendas', 'fotos', 'api', 'admin', 'app', 'mail', 'cdn', 'static', 'assets']);
function tiendaDeSubdominio(host: string): string | null {
  const base = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://bogahub.app').host;
  const h = host.replace(/:\d+$/, '');
  if (!h.endsWith('.' + base)) return null;
  const etiqueta = h.slice(0, -(base.length + 1));
  return /^[a-z0-9-]+$/.test(etiqueta) && !SUBDOMINIOS_RESERVADOS.has(etiqueta) ? etiqueta : null;
}

export async function GET(request: NextRequest) {
  let tmpl = null;
  let storeName: string | null = null;
  let storeSlug: string | null = null;

  const slugDeSubdominio = tiendaDeSubdominio(request.headers.get('host') || '');
  const slug = request.nextUrl.searchParams.get('slug') || slugDeSubdominio;
  if (slug) {
    tmpl = getTemplate(slug);
  }

  // Sin slug de tienda hay dos apps propias de la plataforma: el marketplace
  // publico (raiz) y el panel de administracion. Por defecto, el marketplace.
  // Tambien es lo que se instala desde una tienda SIN subdominio propio (ver mas abajo).
  const app = request.nextUrl.searchParams.get('app');
  const respuestaPlataforma = (modo: 'admin' | 'repartidor' | 'boga') => {
    const manifest = modo === 'admin'
      ? {
          id: '/admin',
          name: 'Boga Dash',
          short_name: 'Boga Dash',
          description: 'Tu panel de administración empresarial.',
          start_url: '/admin',
          scope: '/admin',
          theme_color: '#5244e1',
        }
      : modo === 'repartidor'
      ? {
          id: '/repartidor',
          name: 'Boga Repartidor',
          short_name: 'Repartidor',
          description: 'App privada de entregas y repartidores en BogaHub.',
          start_url: '/repartidor',
          scope: '/repartidor',
          theme_color: '#00875A',
        }
      : {
          id: '/',
          name: 'BogaHub · Todo Pucallpa en una app',
          short_name: 'BogaHub',
          description: 'El sistema operativo digital de Pucallpa: comercio, movilidad, trabajo, inmuebles, viajes y eventos.',
          start_url: '/',
          scope: '/',
          theme_color: '#f8f9fa',
        };

    return new Response(
      JSON.stringify({
        ...manifest,
        display: 'standalone',
        background_color: '#ffffff',
        lang: 'es',
        orientation: 'portrait',
        icons: modo === 'admin'
          ? [
              {
                src: BOGA_DEFAULT_ICON,
                sizes: '512x512',
                type: mimeFromUrl(BOGA_DEFAULT_ICON),
                purpose: 'any maskable',
              },
            ]
          : [
              { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
              { src: '/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
      }),
      { headers: { 'Content-Type': 'application/manifest+json' } }
    );
  };
  if (!slug) return respuestaPlataforma(app === 'admin' ? 'admin' : app === 'repartidor' ? 'repartidor' : 'boga');

  let dbLogo: string | null = null;
  let dbHero: string | null = null;
  let dbTheme: Record<string, string> | null = null;
  if (slug) {
    const { data } = await supabase
      .from('stores')
      .select('name, logo_image, hero_image, theme, template, subdominio_activo, modulos, external_url')
      .eq('slug', slug)
      .maybeSingle();
    // Solo una tienda con subdominio propio (<tienda>.bogahub.app, plan de pago) se instala como SU app, con su
    // nombre y su logo. Sin subdominio, "Instalar" instala BogaHub: nombre e ícono de Boga, no los de la tienda.
    // (Con subdominio, dominio propio o enlace externo propio la tienda sí tiene app propia: ver lib/appPropia.ts.)
    if (data && slugDeSubdominio !== slug
      && !tieneAppPropia({ subdominioActivo: data.subdominio_activo, modulos: data.modulos, externalUrl: data.external_url })) return respuestaPlataforma('boga');
    if (data) {
      storeName = data.name;
      storeSlug = slug;
      if (data.logo_image) dbLogo = data.logo_image;
      if (data.hero_image) dbHero = data.hero_image;
      if (data.theme && Object.keys(data.theme).length > 0) dbTheme = data.theme;
      // La tienda guarda el id de su plantilla; el slug de la tienda no es el id de la plantilla
      if (!tmpl && data.template) tmpl = getTemplate(data.template);
    }
  }

  if (!tmpl) {
    const referer = request.headers.get('referer') || '';
    const match = referer.match(/\/(preview\/)?(\w+)/);
    if (match) {
      tmpl = getTemplate(match[2]);
    }
  }

  const iconSrc = dbLogo || dbHero || (storeSlug ? `/api/tienda-icono?slug=${storeSlug}` : null) || tmpl?.iconImage || tmpl?.heroImage || BOGA_DEFAULT_ICON;
  const iconType = mimeFromUrl(iconSrc);

  const displayName = storeName || tmpl?.name || 'Boga Dash';
  // El tema propio de la tienda manda sobre el de su plantilla
  const bgColor = dbTheme?.background || tmpl?.theme?.background || '#ffffff';
  const themeColor = dbTheme?.primary || tmpl?.theme?.primary || '#5244e1';

  // Cada tienda se instala como su propia app: scope propio para que el navegador
  // no las trate como una sola PWA compartida
  const enSubdominio = !!storeSlug && storeSlug === slugDeSubdominio;
  const scope = enSubdominio ? '/' : storeSlug ? `/${storeSlug}` : (tmpl ? `/preview/${tmpl.id}` : '/');

  const manifest = {
    // Identidad de la app. Sin `id`, dos tiendas del mismo dominio pueden
    // terminar tratadas como la misma PWA instalada (y el acceso directo de
    // una abre la otra, o el marketplace).
    id: enSubdominio ? '/' : storeSlug ? `/${storeSlug}` : (tmpl ? `/preview/${tmpl.id}` : '/admin'),
    name: displayName,
    short_name: displayName.slice(0, 12),
    description: storeName ? `${storeName} en Boga Market` : (tmpl ? `Plantilla: ${tmpl.name}` : 'Tu panel de administración empresarial.'),
    // `?source=pwa` solo llega al abrirla desde su ícono: así la tienda sabe que está instalada
    start_url: enSubdominio ? '/?source=pwa' : storeSlug ? `/${storeSlug}` : (tmpl ? `/preview/${tmpl.id}` : '/admin'),
    display: 'standalone',
    background_color: bgColor,
    theme_color: themeColor,
    lang: 'es',
    scope,
    orientation: 'portrait',
    icons: [
      {
        src: iconSrc,
        sizes: '512x512',
        type: iconType,
        purpose: 'any maskable',
      },
    ],
  };

  return new Response(JSON.stringify(manifest), {
    headers: { 'Content-Type': 'application/manifest+json' },
  });
}
