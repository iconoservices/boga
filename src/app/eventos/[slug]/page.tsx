// Ficha de UN evento en su propia URL (/eventos/<slug>). Server Component,
// igual que /trabajos/<slug>: ocupa pantalla completa, muestra el flyer sin
// recortar (AficheModal), detalles claros, mapa y links oficiales, además de JSON-LD Event.

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import AficheModal from '@/components/AficheModal';
import ReservaEntrada from '@/components/ReservaEntrada';
import EventoDetalleHeader from './EventoDetalleHeader';
import { getEventoPorSlug, getEventosActivos, resolverFechaISO, slugEvento } from '@/lib/eventos.data';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://bogahub.app';

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const eventos = await getEventosActivos();
  return eventos.map((e) => ({ slug: slugEvento(e) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const e = await getEventoPorSlug(slug);
  if (!e) return { title: 'Evento no encontrado' };
  const fechaCorta = [e.dia, e.mes].filter(Boolean).join(' ');
  const titulo = `${e.titulo}${fechaCorta ? ` · ${fechaCorta}` : ''}`;
  const desc =
    e.descripcion?.slice(0, 160) ||
    `${e.titulo}${e.lugar ? ` en ${e.lugar}` : ''}. ${e.precio || 'Consulta entradas y horarios en BogaHub.'}`;
  return {
    title: titulo,
    description: desc,
    alternates: { canonical: `/eventos/${slug}` },
    openGraph: {
      type: 'website',
      locale: 'es_PE',
      url: `/eventos/${slug}`,
      siteName: 'BogaHub',
      title: `${titulo} · Boga Eventos`,
      description: desc,
      ...(e.img && { images: [{ url: e.img }] }),
    },
    twitter: {
      card: e.img ? 'summary_large_image' : 'summary',
      title: `${titulo} · Boga Eventos`,
      description: desc,
      ...(e.img && { images: [e.img] }),
    },
  };
}

export default async function EventoDetallePage({ params }: Props) {
  const { slug } = await params;
  const todos = await getEventosActivos();
  const e = todos.find((x) => slugEvento(x) === slug);
  if (!e) notFound();

  const fechaLabel = [e.dia, e.mes].filter(Boolean).join(' ') || 'Por confirmar';
  const fechaIso = resolverFechaISO(e);
  const otros = todos.filter((x) => x.id !== e.id).slice(0, 6);
  const mapsUrl = `https://www.google.com/maps/search/${encodeURIComponent(e.lugar || 'Pucallpa')}`;
  const shareWaUrl = `https://wa.me/?text=${encodeURIComponent(`${e.titulo}${e.lugar ? ` — ${e.lugar}` : ''} ${SITE_URL}/eventos/${slug}`)}`;
  const esFacebook = /facebook\.com|fb\.(com|watch|me)/i.test(e.linkPostOriginal || '');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: e.titulo,
    ...(fechaIso && { startDate: fechaIso }),
    ...(e.descripcion && { description: e.descripcion }),
    ...(e.img && { image: [e.img] }),
    location: {
      '@type': 'Place',
      name: e.lugar || 'Pucallpa',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Pucallpa',
        addressRegion: 'Ucayali',
        addressCountry: 'PE',
      },
    },
    ...(e.organiza && { organizer: { '@type': 'Organization', name: e.organiza } }),
    url: `${SITE_URL}/eventos/${slug}`,
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'BogaHub', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Eventos', item: `${SITE_URL}/eventos` },
      { '@type': 'ListItem', position: 3, name: e.titulo, item: `${SITE_URL}/eventos/${slug}` },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />

      <EventoDetalleHeader titulo={e.titulo} lugar={e.lugar} />
      <div className="hidden lg:block">
        <AppHeader />
      </div>

      <main className="max-w-[1240px] mx-auto px-container-margin lg:px-6 pt-0 lg:pt-5 pb-16 flex flex-col gap-6">
        {/* Navegación superior en escritorio */}
        <div className="hidden lg:flex items-center justify-between gap-4">
          <Link
            href="/eventos"
            className="inline-flex items-center gap-1.5 text-secondary hover:text-primary font-label-md text-sm transition-colors group"
          >
            <span className="material-symbols-outlined text-[18px] group-hover:-translate-x-0.5 transition-transform">arrow_back</span>
            Volver a Eventos
          </Link>
          <div className="flex items-center gap-1.5 text-xs text-secondary font-label-md">
            <Link href="/" className="hover:text-primary transition-colors">Inicio</Link>
            <span>/</span>
            <Link href="/eventos" className="hover:text-primary transition-colors">Eventos</Link>
            <span>/</span>
            <span className="text-on-surface font-semibold truncate max-w-[280px]">{e.titulo}</span>
          </div>
        </div>

        {/* Layout principal: Banner libre a ancho completo sin marco + detalles limpios */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start">
          {/* ── Flyer / Banner libre a ancho completo ── */}
          <div className="lg:col-span-5 -mx-container-margin lg:mx-0 lg:sticky lg:top-24">
            <div className="lg:rounded-2xl lg:overflow-hidden">
              {e.img ? (
                <AficheModal sinMarco imgSrc={e.img} altText={`Flyer de ${e.titulo}`} />
              ) : (
                <div className="w-full min-h-[210px] sm:min-h-[320px] bg-gradient-to-br from-primary/10 via-surface-container-low to-primary/5 flex flex-col items-center justify-center p-6 text-center gap-2.5">
                  <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined text-[30px]">celebration</span>
                  </div>
                  <p className="font-headline-sm text-sm font-bold text-on-surface">Evento sin afiche gráfico</p>
                  <p className="text-secondary text-xs">Revisa la fecha, lugar y detalles en esta ficha.</p>
                </div>
              )}
            </div>
          </div>

          {/* ── Detalles y acciones estilo limpio ── */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-[0_6px_18px_rgba(0,0,0,0.03)] flex flex-col gap-4">
              {/* Categoría + destacado */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider font-label-md text-primary bg-primary-fixed px-2.5 py-0.5 rounded-full">
                  {e.cat}
                </span>
                {e.destacado && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold font-label-md text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    <span className="material-symbols-outlined text-[13px]">local_fire_department</span>
                    Destacado
                  </span>
                )}
              </div>

              <h1 className="font-headline-lg text-xl sm:text-2xl lg:text-[28px] font-black text-on-surface leading-tight tracking-tight">
                {e.titulo}
              </h1>

              {/* 3 tarjetas suaves: Lugar · Entrada · Fecha / Organiza */}
              <div className="grid grid-cols-3 gap-2">
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-2xl bg-[#f4f3ee] hover:bg-[#ebe9e1] p-3 flex flex-col gap-0.5 min-w-0 transition-colors"
                >
                  <span className="flex items-center gap-1 text-xs font-extrabold text-on-surface truncate">
                    <span className="material-symbols-outlined text-[15px] text-emerald-700 shrink-0">location_on</span>
                    <span className="truncate">Lugar</span>
                  </span>
                  <span className="text-[11px] sm:text-xs text-secondary truncate" title={e.lugar || 'Pucallpa'}>
                    {e.lugar || 'Pucallpa'}
                  </span>
                </a>

                <div className="rounded-2xl bg-emerald-50/90 border border-emerald-100/80 p-3 flex flex-col gap-0.5 min-w-0">
                  <span className="flex items-center gap-1 text-xs font-extrabold text-emerald-800 truncate">
                    <span className="material-symbols-outlined text-[15px] text-emerald-700 shrink-0">sell</span>
                    <span className="truncate">Entrada</span>
                  </span>
                  <span className="text-[11px] sm:text-xs font-semibold text-emerald-900/85 truncate" title={e.precio || 'Por confirmar'}>
                    {e.precio || 'Por confirmar'}
                  </span>
                </div>

                <div className="rounded-2xl bg-[#f4f3ee] p-3 flex flex-col gap-0.5 min-w-0">
                  <span className="flex items-center gap-1 text-xs font-extrabold text-on-surface truncate">
                    <span className="material-symbols-outlined text-[15px] text-emerald-700 shrink-0">calendar_today</span>
                    <span className="truncate">{fechaLabel}</span>
                  </span>
                  <span className="text-[11px] sm:text-xs text-secondary truncate" title={e.organiza || 'Pucallpa'}>
                    {e.organiza || 'Pucallpa'}
                  </span>
                </div>
              </div>

              {/* Filas de acción: Publicación original y Entradas */}
              {(e.linkPostOriginal || e.linkEntradas) && (
                <div className="flex flex-col gap-2">
                  {e.linkPostOriginal && (
                    <a
                      href={e.linkPostOriginal}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-2xl bg-[#f4f3ee] hover:bg-[#ebe9e1] p-3.5 flex items-center gap-3.5 transition-colors active:scale-[0.99]"
                    >
                      <span className={`w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 ${esFacebook ? 'bg-[#1877F2]' : 'bg-[#0058be]'}`}>
                        {esFacebook ? (
                          <span className="font-black text-xl leading-none">f</span>
                        ) : (
                          <span className="material-symbols-outlined text-[20px]">open_in_new</span>
                        )}
                      </span>
                      <div className="flex-1 min-w-0">
                        <span className="block font-headline-sm text-sm font-bold text-on-surface leading-tight">
                          Ver publicación original
                        </span>
                        <span className="block text-xs text-secondary truncate mt-0.5">
                          {e.organiza ? `Publicado por ${e.organiza}` : 'Abrir publicación oficial'}
                        </span>
                      </div>
                      <span className="material-symbols-outlined text-secondary/70 text-[20px] shrink-0">chevron_right</span>
                    </a>
                  )}

                  {e.linkEntradas && (
                    <a
                      href={e.linkEntradas}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-2xl bg-[#f4f3ee] hover:bg-[#ebe9e1] p-3.5 flex items-center gap-3.5 transition-colors active:scale-[0.99]"
                    >
                      <span className="w-11 h-11 rounded-xl bg-primary text-white flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[20px]">confirmation_number</span>
                      </span>
                      <div className="flex-1 min-w-0">
                        <span className="block font-headline-sm text-sm font-bold text-on-surface leading-tight">
                          Comprar entradas
                        </span>
                        <span className="block text-xs text-secondary truncate mt-0.5">
                          Adquiere tu entrada oficial
                        </span>
                      </div>
                      <span className="material-symbols-outlined text-secondary/70 text-[20px] shrink-0">chevron_right</span>
                    </a>
                  )}
                </div>
              )}

              {/* Botones circulares centrados: Compartir + Cómo llegar */}
              <div className="flex items-center justify-center gap-12 py-2">
                <a
                  href={shareWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1.5 group"
                >
                  <span className="w-12 h-12 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-[0_8px_20px_rgba(37,211,102,0.35)] group-hover:scale-105 group-active:scale-95 transition-transform">
                    <span className="material-symbols-outlined text-[22px]">chat_bubble_outline</span>
                  </span>
                  <span className="text-xs font-bold text-on-surface">Compartir</span>
                </a>

                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1.5 group"
                >
                  <span className="w-12 h-12 rounded-full bg-[#eef2f1] text-emerald-800 border border-black/5 flex items-center justify-center group-hover:scale-105 group-active:scale-95 transition-transform">
                    <span className="material-symbols-outlined text-[22px]">location_on</span>
                  </span>
                  <span className="text-xs font-bold text-on-surface">Cómo llegar</span>
                </a>
              </div>

              {/* Descripción completa */}
              {e.descripcion && (
                <div className="border-t border-black/5 pt-4">
                  <h2 className="font-headline-sm text-xs uppercase tracking-wider text-secondary font-bold mb-2">
                    Detalles del evento
                  </h2>
                  <p className="text-on-surface font-body-md text-sm leading-relaxed whitespace-pre-line">
                    {e.descripcion}
                  </p>
                </div>
              )}
            </div>

            {e.reservable && (
              <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-[0_6px_18px_rgba(0,0,0,0.03)]">
                <ReservaEntrada eventoId={e.id} />
              </div>
            )}
          </div>
        </div>

        {/* Otros próximos eventos */}
        {otros.length > 0 && (
          <section className="flex flex-col gap-3 pt-2">
            <div className="flex items-end justify-between">
              <h2 className="font-headline-md text-base sm:text-lg font-extrabold text-on-surface">
                Más eventos en Pucallpa
              </h2>
              <Link href="/eventos/agenda" className="text-primary font-label-md text-xs font-bold flex items-center gap-0.5 hover:underline">
                <span>Ver toda la agenda</span>
                <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
              </Link>
            </div>
            <div className="flex gap-3 overflow-x-auto hide-scrollbar -mx-container-margin px-container-margin lg:mx-0 lg:px-0 pb-2 snap-x" style={{ scrollbarWidth: 'none' }}>
              {otros.map((o) => (
                <Link
                  key={o.id}
                  href={`/eventos/${slugEvento(o)}`}
                  className="min-w-[175px] w-[175px] lg:min-w-[205px] lg:w-[205px] bg-white rounded-2xl overflow-hidden shadow-[0_10px_15px_rgba(0,0,0,0.04)] border border-surface-container-highest snap-start flex flex-col hover:border-primary/30 active:scale-[0.98] transition-all"
                >
                  <div className="relative aspect-square overflow-hidden bg-surface-container-low">
                    {o.img ? (
                      <img src={o.img} alt={o.titulo} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-primary/40">
                        <span className="material-symbols-outlined text-[36px]">celebration</span>
                      </div>
                    )}
                    <span className="absolute top-2 left-2 bg-white text-primary text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow-xs">
                      {o.dia} {o.mes}
                    </span>
                  </div>
                  <div className="p-3 flex flex-col gap-1 flex-1">
                    <h3 className="font-headline-sm text-xs sm:text-sm font-bold text-on-surface line-clamp-2 leading-snug">
                      {o.titulo}
                    </h3>
                    <span className="text-[11px] text-secondary truncate mt-auto pt-1">{o.lugar}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </>
  );
}
