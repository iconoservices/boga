"use client";

import React, { useEffect, useState } from 'react';
import AppHeader from '@/components/AppHeader';
import { useCart } from '@/context/CartContext';
import { fetchAlquileres, type Aviso, type TipoAviso } from '@/lib/alquileres';
import { fetchVentas, type AvisoVenta, type TipoVenta } from '@/lib/ventas';
import IconoWhatsApp from '@/templates/shared/IconoWhatsApp';

// Inmuebles = hub unificado de bienes raíces en Pucallpa: alquileres (habitaciones,
// mini-dptos, casas, hospedajes) y ventas (terrenos, lotes, casas, chacras).
// Los alquileres vienen de `rental_listings` vía /api/inmuebles, las ventas
// de `sale_listings` vía /api/ventas.

type Modo = 'alquiler' | 'venta';
type Tipo = TipoAviso;

const FILTROS_ALQUILER: (Tipo | 'Todos')[] = ['Todos', 'Habitación', 'Mini-dpto', 'Casa', 'Pensión'];
const FILTROS_VENTA: (TipoVenta | 'Todos')[] = ['Todos', 'Terreno', 'Lote', 'Casa', 'Chacra'];

const ETIQUETA_ALQUILER: Record<Tipo, string> = {
  'Habitación': 'Habitación',
  'Mini-dpto': 'Mini-dpto',
  'Casa': 'Casa',
  'Pensión': 'Hospedaje',
};

const ICONO_ALQUILER: Record<Tipo, string> = {
  'Habitación': 'bed',
  'Mini-dpto': 'apartment',
  'Casa': 'home',
  'Pensión': 'hotel',
};

const ICONO_VENTA: Record<TipoVenta, string> = {
  'Terreno': 'landscape',
  'Lote': 'grid_view',
  'Casa': 'home',
  'Chacra': 'agriculture',
};

const LS_FAVS_KEY = 'boga_inmuebles_guardados';

function waLink(numero: string, texto: string) {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

export default function Inmuebles() {
  const { cartCount, setIsCartOpen } = useCart();
  const [modo, setModo] = useState<Modo>('alquiler');
  const [filtroAlq, setFiltroAlq] = useState<Tipo | 'Todos'>('Todos');
  const [filtroVta, setFiltroVta] = useState<TipoVenta | 'Todos'>('Todos');
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [avisoAbierto, setAvisoAbierto] = useState<Aviso | null>(null);
  const [ventas, setVentas] = useState<AvisoVenta[]>([]);
  const [cargado, setCargado] = useState(false);
  const [ventaAbierta, setVentaAbierta] = useState<AvisoVenta | null>(null);
  const [publicarOpen, setPublicarOpen] = useState(false);
  const [tipoPublicar, setTipoPublicar] = useState<Modo>('alquiler');
  const [favoritos, setFavoritos] = useState<string[]>([]);
  const [wspBoga, setWspBoga] = useState('51987911213');

  const mensajePublicar =
    tipoPublicar === 'alquiler'
      ? 'Hola BogaHub, quiero publicar un inmueble en ALQUILER (habitación, mini-dpto, casa o hospedaje). ¿Qué datos les envío?'
      : 'Hola BogaHub, quiero publicar un inmueble en VENTA (terreno, lote, casa o chacra). ¿Qué datos les envío?';

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_FAVS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setFavoritos(parsed);
      }
    } catch {}
  }, []);

  useEffect(() => {
    fetch('/api/contacto')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.whatsapp) setWspBoga(d.whatsapp); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    Promise.all([fetchAlquileres(), fetchVentas()]).then(([alq, vta]) => {
      setAvisos(alq);
      setVentas(vta);
      setCargado(true);
    });
  }, []);

  useEffect(() => {
    if (!avisoAbierto && !ventaAbierta && !publicarOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setAvisoAbierto(null);
        setVentaAbierta(null);
        setPublicarOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [avisoAbierto, ventaAbierta, publicarOpen]);

  const toggleFav = (key: string, ev: React.MouseEvent) => {
    ev.stopPropagation();
    setFavoritos((prev) => {
      const next = prev.includes(key) ? prev.filter((x) => x !== key) : [key, ...prev];
      try { localStorage.setItem(LS_FAVS_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const listaAlq = filtroAlq === 'Todos' ? avisos : avisos.filter((a) => a.tipo === filtroAlq);
  const listaVta = filtroVta === 'Todos' ? ventas : ventas.filter((v) => v.tipo === filtroVta);

  return (
    <>
      <AppHeader cartCount={cartCount} onCartClick={() => setIsCartOpen(true)} />

      <main className="max-w-[1440px] mx-auto px-2.5 sm:px-container-margin lg:px-6 w-full pt-0 sm:pt-4 flex flex-col gap-4 sm:gap-5 pb-14">
        <h1 className="sr-only">Inmuebles en Pucallpa</h1>

        {/* Barra superior estilo tabs limpios + filtros */}
        <div className="flex flex-col gap-3">
          <div className="-mx-2.5 sm:mx-0 bg-white sm:rounded-2xl sm:border sm:border-surface-container-highest border-b border-surface-container-high shadow-[0_2px_8px_rgba(0,0,0,0.02)]">
            <div className="grid grid-cols-3 lg:flex lg:items-center lg:gap-2 lg:px-2">
              <button
                type="button"
                onClick={() => setModo('alquiler')}
                className={`relative flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-2 py-2.5 lg:py-3 lg:px-4 transition-colors active:scale-95 ${
                  modo === 'alquiler' ? 'text-primary' : 'text-secondary hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[21px]" style={modo === 'alquiler' ? { fontVariationSettings: "'FILL' 1" } : undefined}>
                  bed
                </span>
                <span className="font-label-md text-[10px] lg:text-xs font-extrabold uppercase tracking-wider">Alquiler</span>
                {modo === 'alquiler' && <span className="absolute bottom-0 inset-x-3 h-[2.5px] rounded-full bg-primary" />}
              </button>

              <button
                type="button"
                onClick={() => setModo('venta')}
                className={`relative flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-2 py-2.5 lg:py-3 lg:px-4 transition-colors active:scale-95 ${
                  modo === 'venta' ? 'text-primary' : 'text-secondary hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[21px]" style={modo === 'venta' ? { fontVariationSettings: "'FILL' 1" } : undefined}>
                  sell
                </span>
                <span className="font-label-md text-[10px] lg:text-xs font-extrabold uppercase tracking-wider">En Venta</span>
                {modo === 'venta' && <span className="absolute bottom-0 inset-x-3 h-[2.5px] rounded-full bg-primary" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setTipoPublicar(modo);
                  setPublicarOpen(true);
                }}
                className={`relative flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-2 py-2.5 lg:py-3 lg:px-4 transition-colors active:scale-95 lg:ml-auto lg:rounded-xl ${
                  publicarOpen ? 'text-primary' : 'text-secondary hover:text-primary hover:bg-surface-container-low/70'
                }`}
              >
                <span className="material-symbols-outlined text-[21px]" style={publicarOpen ? { fontVariationSettings: "'FILL' 1" } : undefined}>
                  {modo === 'alquiler' ? 'add_home' : 'add_business'}
                </span>
                <span className="font-label-md text-[10px] lg:text-xs font-extrabold uppercase tracking-wider">Publicar</span>
                {publicarOpen && <span className="absolute bottom-0 inset-x-3 h-[2.5px] rounded-full bg-primary" />}
              </button>
            </div>
          </div>

          {/* Filtros de categoría */}
          <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar pb-0.5" style={{ scrollbarWidth: 'none' }}>
            {modo === 'alquiler' ? (
              FILTROS_ALQUILER.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFiltroAlq(f)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-label-md shrink-0 transition-all shadow-xs active:scale-95 ${
                    filtroAlq === f
                      ? 'bg-primary text-white border border-primary shadow-sm'
                      : 'bg-white border border-surface-container-highest text-secondary hover:text-on-surface'
                  }`}
                >
                  {f !== 'Todos' && <span className="material-symbols-outlined text-[15px]">{ICONO_ALQUILER[f as Tipo]}</span>}
                  {f === 'Todos' ? 'Todos' : ETIQUETA_ALQUILER[f as Tipo]}
                </button>
              ))
            ) : (
              FILTROS_VENTA.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFiltroVta(f)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-label-md shrink-0 transition-all shadow-xs active:scale-95 ${
                    filtroVta === f
                      ? 'bg-primary text-white border border-primary shadow-sm'
                      : 'bg-white border border-surface-container-highest text-secondary hover:text-on-surface'
                  }`}
                >
                  {f !== 'Todos' && <span className="material-symbols-outlined text-[15px]">{ICONO_VENTA[f as TipoVenta]}</span>}
                  {f}
                </button>
              ))
            )}
          </div>
        </div>

        {/* ──── MODO ALQUILER (estilo limpio tipo Airbnb a ancho completo en móvil) ──── */}
        {modo === 'alquiler' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-7">
            {cargado && listaAlq.length === 0 && (
              <div className="col-span-full bg-white rounded-2xl border border-dashed border-surface-container-highest p-8 text-center">
                <span className="material-symbols-outlined text-secondary/40 text-[32px]">bed</span>
                <p className="font-headline-sm text-sm text-on-surface mt-2">Todavía no hay avisos de alquiler publicados</p>
                <p className="text-secondary font-body-md text-xs mt-1">Publica el tuyo gratis desde la pestaña «Publicar» arriba.</p>
              </div>
            )}
            {listaAlq.map((a) => {
              const fav = favoritos.includes(`alq-${a.id}`);
              const tipoLabel = ETIQUETA_ALQUILER[a.tipo];
              return (
                <article
                  key={a.id}
                  onClick={() => setAvisoAbierto(a)}
                  className="group flex flex-col cursor-pointer"
                >
                  {/* Fotografía amplia redondeada sin marco grueso */}
                  <div className="relative aspect-[5/4] sm:aspect-[4/3] w-full rounded-3xl overflow-hidden bg-surface-container-low shadow-[0_6px_18px_rgba(0,0,0,0.06)]">
                    <img
                      referrerPolicy="no-referrer"
                      src={a.img}
                      alt={a.titulo}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-md text-on-surface text-[11px] font-bold font-label-md px-2.5 py-1 rounded-full shadow-sm flex items-center gap-1">
                      <span className="material-symbols-outlined text-[13px] text-primary">{ICONO_ALQUILER[a.tipo]}</span>
                      {tipoLabel}
                    </span>
                    <button
                      type="button"
                      onClick={(ev) => toggleFav(`alq-${a.id}`, ev)}
                      aria-label={fav ? 'Quitar de favoritos' : 'Guardar inmueble'}
                      className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-black/25 backdrop-blur-xs flex items-center justify-center text-white hover:scale-105 active:scale-90 transition-transform"
                    >
                      <span
                        className={`material-symbols-outlined text-[20px] ${fav ? 'text-primary-fixed' : 'text-white'}`}
                        style={{ fontVariationSettings: fav ? "'FILL' 1" : "'FILL' 0" }}
                      >
                        favorite
                      </span>
                    </button>
                  </div>

                  {/* Información limpia debajo de la imagen */}
                  <div className="pt-2.5 px-1 flex flex-col gap-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-headline-sm font-extrabold text-[15px] text-on-surface leading-snug line-clamp-1 group-hover:text-primary transition-colors">
                        {a.titulo}
                      </h4>
                      {a.verificado && (
                        <span className="shrink-0 inline-flex items-center gap-0.5 text-[11px] font-bold text-primary">
                          <span className="material-symbols-outlined text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
                        </span>
                      )}
                    </div>

                    <p className="text-secondary text-[13px] leading-snug line-clamp-1 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px] shrink-0">location_on</span>
                      {a.zona}
                    </p>

                    {a.extras.length > 0 && (
                      <p className="text-secondary/80 text-[12px] leading-snug line-clamp-1">
                        {a.extras.slice(0, 3).join(' · ')}
                      </p>
                    )}

                    <div className="pt-1.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        {a.precio > 0 ? (
                          <p className="text-on-surface text-[15px] leading-tight">
                            <span className="font-price-lg font-black">S/ {a.precio.toLocaleString('es-PE')}</span>{' '}
                            <span className="text-secondary text-[12px] font-normal">
                              al mes{a.incluyeComidas ? ' · con comidas' : a.incluyeServicios ? ' · serv. incl.' : ''}
                            </span>
                          </p>
                        ) : (
                          <span className="font-price-lg font-bold text-primary text-sm">Consultar precio</span>
                        )}
                      </div>

                      <a
                        href={waLink(a.wsp, `Hola, vi tu aviso "${a.titulo}" (${a.zona}) en Inmuebles de BogaHub. ¿Sigue disponible?`)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(ev) => ev.stopPropagation()}
                        aria-label={`Contactar por WhatsApp sobre ${a.titulo}`}
                        className="shrink-0 inline-flex items-center gap-1.5 bg-[#25D366] hover:bg-[#1ebe5b] text-white text-[12px] font-bold font-label-md px-3.5 py-1.5 rounded-full shadow-xs active:scale-95 transition-all"
                      >
                        <IconoWhatsApp className="w-4 h-4" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* ──── MODO VENTA (estilo limpio tipo Airbnb a ancho completo en móvil) ──── */}
        {modo === 'venta' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-7">
            {cargado && listaVta.length === 0 && (
              <div className="col-span-full bg-white rounded-2xl border border-dashed border-surface-container-highest p-8 text-center">
                <span className="material-symbols-outlined text-secondary/40 text-[32px]">sell</span>
                <p className="font-headline-sm text-sm text-on-surface mt-2">Todavía no hay avisos de venta publicados</p>
                <p className="text-secondary font-body-md text-xs mt-1">Publica el tuyo gratis desde la pestaña «Publicar» arriba.</p>
              </div>
            )}
            {listaVta.map((v) => {
              const fav = favoritos.includes(`vta-${v.id}`);
              return (
                <article
                  key={v.id}
                  onClick={() => setVentaAbierta(v)}
                  className="group flex flex-col cursor-pointer"
                >
                  <div className="relative aspect-[5/4] sm:aspect-[4/3] w-full rounded-3xl overflow-hidden bg-surface-container-low shadow-[0_6px_18px_rgba(0,0,0,0.06)]">
                    <img
                      referrerPolicy="no-referrer"
                      src={v.img}
                      alt={v.titulo}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-md text-on-surface text-[11px] font-bold font-label-md px-2.5 py-1 rounded-full shadow-sm flex items-center gap-1">
                      <span className="material-symbols-outlined text-[13px] text-primary">{ICONO_VENTA[v.tipo]}</span>
                      {v.tipo}{v.area ? ` · ${v.area}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={(ev) => toggleFav(`vta-${v.id}`, ev)}
                      aria-label={fav ? 'Quitar de favoritos' : 'Guardar inmueble'}
                      className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-black/25 backdrop-blur-xs flex items-center justify-center text-white hover:scale-105 active:scale-90 transition-transform"
                    >
                      <span
                        className={`material-symbols-outlined text-[20px] ${fav ? 'text-primary-fixed' : 'text-white'}`}
                        style={{ fontVariationSettings: fav ? "'FILL' 1" : "'FILL' 0" }}
                      >
                        favorite
                      </span>
                    </button>
                  </div>

                  <div className="pt-2.5 px-1 flex flex-col gap-0.5">
                    <h4 className="font-headline-sm font-extrabold text-[15px] text-on-surface leading-snug line-clamp-1 group-hover:text-primary transition-colors">
                      {v.titulo}
                    </h4>

                    <p className="text-secondary text-[13px] leading-snug line-clamp-1 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px] shrink-0">location_on</span>
                      {v.zona}
                    </p>

                    {v.extras.length > 0 && (
                      <p className="text-secondary/80 text-[12px] leading-snug line-clamp-1">
                        {v.extras.slice(0, 3).join(' · ')}
                      </p>
                    )}

                    <div className="pt-1.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-on-surface text-[15px] leading-tight">
                          <span className="font-price-lg font-black">
                            {v.moneda === 'USD' ? 'US$ ' : 'S/ '}{v.precio.toLocaleString('es-PE')}
                          </span>{' '}
                          <span className="text-secondary text-[12px] font-normal">venta</span>
                        </p>
                      </div>

                      <a
                        href={waLink(v.wsp, `Hola, vi tu aviso "${v.titulo}" (${v.zona}) en Inmuebles de BogaHub. ¿Sigue disponible?`)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(ev) => ev.stopPropagation()}
                        aria-label={`Contactar por WhatsApp sobre ${v.titulo}`}
                        className="shrink-0 inline-flex items-center gap-1.5 bg-[#25D366] hover:bg-[#1ebe5b] text-white text-[12px] font-bold font-label-md px-3.5 py-1.5 rounded-full shadow-xs active:scale-95 transition-all"
                      >
                        <IconoWhatsApp className="w-4 h-4" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <p className="text-secondary/70 font-body-md text-[11px] text-center pt-2">
          BogaHub solo conecta. Visita el lugar antes de pagar cualquier adelanto y no transfieras dinero sin ver el contrato o título.
        </p>
      </main>

      {/* Ficha ampliada del aviso de alquiler */}
      {avisoAbierto && (
        <div
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAvisoAbierto(null)}
          role="dialog"
          aria-modal="true"
          aria-label={avisoAbierto.titulo}
        >
          <div
            className="bg-white w-full sm:max-w-[480px] sm:rounded-3xl rounded-t-3xl min-h-[88dvh] sm:min-h-0 max-h-[96dvh] pb-[env(safe-area-inset-bottom)] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/10] sm:aspect-[4/3] bg-surface-container-low">
              <img referrerPolicy="no-referrer" src={avisoAbierto.img} alt={avisoAbierto.titulo} className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => setAvisoAbierto(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/55 text-white flex items-center justify-center active:scale-90 transition"
                aria-label="Cerrar"
              >
                <span className="material-symbols-outlined text-[19px]">close</span>
              </button>
              {avisoAbierto.verificado && (
                <span className="absolute top-3 left-3 bg-white text-primary text-[10px] font-label-md font-bold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm">
                  <span className="material-symbols-outlined text-[13px]" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>Verificado
                </span>
              )}
            </div>
            <div className="p-5 flex flex-col gap-3">
              <span className="w-fit bg-primary-fixed text-primary text-[10px] font-bold font-label-md px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                {ETIQUETA_ALQUILER[avisoAbierto.tipo]}
              </span>
              <h3 className="font-headline-lg text-xl text-on-surface leading-tight">{avisoAbierto.titulo}</h3>
              <a
                href={`https://www.google.com/maps/search/${encodeURIComponent(avisoAbierto.zona + ', Pucallpa')}`}
                target="_blank"
                rel="noreferrer"
                className="text-secondary font-label-md text-[13px] flex items-center gap-1.5 hover:text-primary"
              >
                <span className="material-symbols-outlined text-[16px]">location_on</span>
                {avisoAbierto.zona}
                <span className="material-symbols-outlined text-[14px]">open_in_new</span>
              </a>
              {avisoAbierto.extras.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {avisoAbierto.extras.map((x) => (
                    <span key={x} className="bg-surface-container-low text-secondary text-[10px] font-label-md px-2.5 py-1 rounded-full border border-surface-container-highest">{x}</span>
                  ))}
                </div>
              )}
              {avisoAbierto.descripcion && (
                <p className="text-on-surface font-body-md text-sm leading-relaxed border-t border-surface-container pt-3">
                  {avisoAbierto.descripcion}
                </p>
              )}
              <div className="flex items-center justify-between border-t border-surface-container pt-3 mt-1">
                <div className="flex flex-col">
                  {avisoAbierto.precio > 0 ? (
                    <>
                      <span className="font-price-lg text-primary text-lg leading-none">S/ {avisoAbierto.precio.toLocaleString('es-PE')}</span>
                      <span className="text-secondary font-label-md text-[10px] mt-0.5">
                        al mes{avisoAbierto.incluyeComidas ? ' · con comidas' : avisoAbierto.incluyeServicios ? ' · servicios incl.' : ''}
                      </span>
                    </>
                  ) : (
                    <span className="font-price-lg text-primary text-base leading-none">Consultar precio</span>
                  )}
                </div>
                <a
                  href={waLink(avisoAbierto.wsp, `Hola, vi tu aviso "${avisoAbierto.titulo}" (${avisoAbierto.zona}) en Inmuebles de BogaHub. ¿Sigue disponible?`)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 bg-[#25D366] hover:bg-[#1ebe5b] text-white font-label-md font-bold text-sm px-4 py-2.5 rounded-full active:scale-95 transition-all shadow-sm"
                >
                  <IconoWhatsApp className="w-[18px] h-[18px]" />
                  Contactar
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Ficha ampliada del aviso de venta */}
      {ventaAbierta && (
        <div
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setVentaAbierta(null)}
          role="dialog"
          aria-modal="true"
          aria-label={ventaAbierta.titulo}
        >
          <div
            className="bg-white w-full sm:max-w-[480px] sm:rounded-3xl rounded-t-3xl min-h-[88dvh] sm:min-h-0 max-h-[96dvh] pb-[env(safe-area-inset-bottom)] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/10] sm:aspect-[4/3] bg-surface-container-low">
              <img referrerPolicy="no-referrer" src={ventaAbierta.img} alt={ventaAbierta.titulo} className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => setVentaAbierta(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/55 text-white flex items-center justify-center active:scale-90 transition"
                aria-label="Cerrar"
              >
                <span className="material-symbols-outlined text-[19px]">close</span>
              </button>
              {ventaAbierta.area && (
                <span className="absolute top-3 left-3 bg-white text-primary text-[10px] font-bold font-label-md px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm">
                  <span className="material-symbols-outlined text-[13px]">straighten</span>{ventaAbierta.area}
                </span>
              )}
            </div>
            <div className="p-5 flex flex-col gap-3">
              <span className="w-fit bg-primary-fixed text-primary text-[10px] font-bold font-label-md px-2.5 py-0.5 rounded-full uppercase tracking-wider">{ventaAbierta.tipo}</span>
              <h3 className="font-headline-lg text-xl text-on-surface leading-tight">{ventaAbierta.titulo}</h3>
              <a
                href={`https://www.google.com/maps/search/${encodeURIComponent(ventaAbierta.zona + ', Pucallpa')}`}
                target="_blank"
                rel="noreferrer"
                className="text-secondary font-label-md text-[13px] flex items-center gap-1.5 hover:text-primary"
              >
                <span className="material-symbols-outlined text-[16px]">location_on</span>
                {ventaAbierta.zona}
                <span className="material-symbols-outlined text-[14px]">open_in_new</span>
              </a>
              {ventaAbierta.extras.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {ventaAbierta.extras.map((x) => (
                    <span key={x} className="bg-surface-container-low text-secondary text-[10px] font-label-md px-2.5 py-1 rounded-full border border-surface-container-highest">{x}</span>
                  ))}
                </div>
              )}
              {ventaAbierta.descripcion && (
                <p className="text-on-surface font-body-md text-sm leading-relaxed border-t border-surface-container pt-3">
                  {ventaAbierta.descripcion}
                </p>
              )}
              <div className="flex items-center justify-between border-t border-surface-container pt-3 mt-1">
                <div className="flex flex-col">
                  <span className="font-price-lg text-primary text-lg leading-none">
                    {ventaAbierta.moneda === 'USD' ? 'US$ ' : 'S/ '}{ventaAbierta.precio.toLocaleString('es-PE')}
                  </span>
                  <span className="text-secondary font-label-md text-[10px] mt-0.5">precio de venta</span>
                </div>
                <a
                  href={waLink(ventaAbierta.wsp, `Hola, vi tu aviso "${ventaAbierta.titulo}" (${ventaAbierta.zona}) en Inmuebles de BogaHub. ¿Sigue disponible?`)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 bg-[#25D366] hover:bg-[#1ebe5b] text-white font-label-md font-bold text-sm px-4 py-2.5 rounded-full active:scale-95 transition-all shadow-sm"
                >
                  <IconoWhatsApp className="w-[18px] h-[18px]" />
                  Contactar
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tarjeta informativa para publicar inmueble (mensaje predeterminado de solo lectura) */}
      {publicarOpen && (
        <div
          className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setPublicarOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Publicar inmueble"
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-surface-container-highest p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:pb-5 flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-6 duration-200"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="sm:hidden flex justify-center -mt-2 pb-0.5">
              <span className="w-10 h-1 rounded-full bg-surface-container-high" />
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-2xl bg-primary-fixed text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]">
                    {tipoPublicar === 'alquiler' ? 'add_home' : 'add_business'}
                  </span>
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-headline-sm text-base font-extrabold text-on-surface leading-tight">
                      Publica tu inmueble
                    </h2>
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Gratis
                    </span>
                  </div>
                  <p className="font-body-md text-xs text-secondary mt-0.5">
                    Alquileres y ventas en Pucallpa
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setPublicarOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container-low text-secondary flex items-center justify-center hover:bg-surface-container-high active:scale-90 transition shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <p className="font-body-md text-xs sm:text-[13px] text-on-surface/80 leading-relaxed">
              Publica una habitación, mini-depa, casa, hospedaje, terreno o lote en BogaHub para que te contacten directo sin intermediarios.
            </p>

            <div className="grid grid-cols-2 gap-2">
              {([
                ['alquiler', 'En Alquiler', 'Cuarto, depa, casa'],
                ['venta', 'En Venta', 'Terreno, lote, casa'],
              ] as const).map(([id, titulo, sub]) => {
                const activo = tipoPublicar === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTipoPublicar(id)}
                    className={`text-left px-3 py-2 rounded-xl border transition-all active:scale-[0.98] ${
                      activo
                        ? 'bg-primary-fixed/50 border-primary text-primary'
                        : 'bg-surface-container-low/60 border-surface-container-highest text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <span className="block font-headline-sm text-xs font-extrabold">{titulo}</span>
                    <span className={`block text-[10px] ${activo ? 'text-primary/80' : 'text-secondary'}`}>{sub}</span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl bg-surface-container-low border border-surface-container-highest p-3.5 select-none">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="font-label-md text-[10px] uppercase tracking-wider text-secondary font-bold">
                  Mensaje que se enviará
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-secondary/80">
                  <span className="material-symbols-outlined text-[12px]">lock</span>
                  Predeterminado
                </span>
              </div>
              <p className="font-body-md text-xs sm:text-[13px] text-on-surface leading-relaxed">
                “{mensajePublicar}”
              </p>
            </div>

            <a
              href={waLink(wspBoga, mensajePublicar)}
              target="_blank"
              rel="noreferrer"
              onClick={() => setPublicarOpen(false)}
              className="w-full h-11 rounded-2xl bg-[#25D366] hover:bg-[#1ebe5b] text-white font-headline-sm text-sm font-bold flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all"
            >
              <IconoWhatsApp className="w-[18px] h-[18px]" />
              Enviar mensaje por WhatsApp
              <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
            </a>
          </div>
        </div>
      )}
    </>
  );
}
