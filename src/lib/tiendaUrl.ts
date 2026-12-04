// Dirección a la que se manda a una tienda desde dentro de BogaHub.
//
// Todas las tiendas de BogaHub (tengan o no subdominio propio <tienda>.bogahub.app)
// navegan en rutas internas (/<tienda> y /<tienda>/producto/<id>) para que tanto en
// la app instalada (PWA) como en navegador se sienta como una app nativa sin saltar a
// otra pestaña. Sus subdominios propios siguen funcionando en src/proxy.ts cuando se
// comparten por fuera. Solo un dominio externo ajeno a bogahub.app abre afuera.

function esSubdominioBoga(url: string): boolean {
  return /^https?:\/\/([a-z0-9-]+\.)?bogahub\.app(\/|$)/i.test(url.trim());
}

export function hrefTienda(slug: string, externalUrl?: string | null): string {
  if (externalUrl && !esSubdominioBoga(externalUrl)) return externalUrl;
  return `/${slug}`;
}

/** true solo si el enlace sale a un dominio externo fuera de BogaHub. */
export function esFuera(href: string): boolean {
  return /^https?:\/\//i.test(href) && !esSubdominioBoga(href);
}

/**
 * Dirección del PRODUCTO de una tienda: dentro de BogaHub va siempre a /<tienda>/producto/<id>.
 * Si la tienda apunta a un dominio externo ajeno a BogaHub, manda a su portada externa.
 */
export function hrefProducto(slug: string, externalUrl: string | null | undefined, productoId: string): string {
  if (externalUrl && !esSubdominioBoga(externalUrl)) return externalUrl;
  return `/${slug}/producto/${productoId}`;
}
