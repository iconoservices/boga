"use client";

import React, { useEffect, useState } from 'react';
import AppHeader from '@/components/AppHeader';
import { useCart } from '@/context/CartContext';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fetchChamba, haceCuanto, fechaAviso, slugEmpleo } from '@/lib/chamba';
import PixelEvent from '@/components/PixelEvent';
import { CitySwitcher } from '@/components/CityWaitlist';
import TrabajosBanner, { mapearBannersTrabajos, type TrabajosBannerItem } from '@/components/TrabajosBanner';
import { fetchBanners } from '@/lib/catalogo';
import type { BannerStyle } from '@/components/BannerOverlay';

// Servicios = tablero local de trabajo, oficios y empleos. Por ahora es un DIRECTORIO curado a mano
// (sin tabla en Supabase todavía): gente que ofrece su oficio y avisos de
// trabajo de negocios de la zona. El contacto sale por WhatsApp directo.

type Vista = 'servicios' | 'empleos' | 'guardados';
const LS_SAVED_KEY = 'boga_trabajos_guardados';

// Discreto a propósito: una línea de texto (sin caja ni fondo) al pie de cada aviso, no una
// tarjeta de alerta que compita visualmente con el puesto o el botón de postular.
function AvisoSeguridadEmpleo() {
  return (
    <p className="flex items-center gap-1 text-[10px] font-label-md text-on-surface">
      <span className="material-symbols-outlined text-[12px] text-red-600/80">error</span>
      BogaHub solo indexa este aviso, no es el empleador. Ninguna empresa seria te pedirá dinero por examen médico, uniforme o capacitación.
    </p>
  );
}

// Descripción / requisitos de un empleo: 3 líneas y "Ver más" para desplegar.
// Cuadrito de color de cada aviso en móvil: un color estable por aviso, para que la
// lista se lea de un vistazo (como las tarjetas de las piezas de Boga).
const COLORES_EMPLEO = ['#7C5CFC', '#2DB56B', '#F08A3C', '#1B8EBF', '#E4655A', '#D4A017'];
const colorEmpleo = (id: string) => {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORES_EMPLEO[h % COLORES_EMPLEO.length];
};

// "Subido hoy" -> "Hoy"; "Subido hace 3 días" -> "Hace 3 días" (en móvil sobra el "Subido").
const haceCuantoCorto = (fecha?: string) => {
  const t = haceCuanto(fecha).replace(/^Subido\s+/i, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
};

function DescripcionEmpleo({ texto }: { texto: string }) {
  const [abierta, setAbierta] = useState(false);
  const larga = texto.length > 140 || texto.split('\n').length > 3;
  return (
    <div className="mt-2">
      <p className={`text-secondary font-body-md text-xs leading-relaxed whitespace-pre-line ${abierta ? '' : 'line-clamp-3'}`}>{texto}</p>
      {larga && (
        <button type="button" onClick={() => setAbierta((v) => !v)} className="text-primary font-label-md text-[11px] mt-0.5">
          {abierta ? 'Ver menos' : 'Ver más'}
        </button>
      )}
    </div>
  );
}

function waLink(numero: string, texto: string) {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

export default function Servicios() {
  const router = useRouter();
  const { cartCount, setIsCartOpen } = useCart();
  // Arranca en "Empleos": los avisos de trabajo tienen más demanda que el
  // directorio de oficios.
  const [vista, setVista] = useState<Vista>('empleos');

  // Datos reales de /api/chamba (sin ejemplos: si no hay nada cargado, se avisa).
  const [servicios, setServicios] = useState<any[]>([]);
  const [empleos, setEmpleos] = useState<any[]>([]);
  const [cargado, setCargado] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [guardadosSlugs, setGuardadosSlugs] = useState<string[]>([]);
  const [wspBoga, setWspBoga] = useState('51987911213');
  const [bannersTrabajos, setBannersTrabajos] = useState<TrabajosBannerItem[]>([]);
  const [bannerStyleTrabajos, setBannerStyleTrabajos] = useState<BannerStyle>('center');
  const [bannersCargado, setBannersCargado] = useState(false);

  useEffect(() => {
    const cargarGuardados = () => {
      try {
        const raw = localStorage.getItem(LS_SAVED_KEY);
        if (!raw) { setGuardadosSlugs([]); return; }
        const parsed = JSON.parse(raw);
        setGuardadosSlugs(
          Array.isArray(parsed)
            ? parsed.map((x: { slug?: string }) => String(x?.slug || '')).filter(Boolean)
            : [],
        );
      } catch {
        setGuardadosSlugs([]);
      }
    };
    cargarGuardados();
    window.addEventListener('focus', cargarGuardados);
    window.addEventListener('storage', cargarGuardados);
    return () => {
      window.removeEventListener('focus', cargarGuardados);
      window.removeEventListener('storage', cargarGuardados);
    };
  }, []);

  const norm = (t: string) => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const q = norm(busqueda.trim());
  const empleosFiltrados = q
    ? empleos.filter((e) => norm(`${e.puesto} ${e.negocio} ${e.zona} ${e.tipo} ${e.descripcion}`).includes(q))
    : empleos;
  const empleosGuardados = empleosFiltrados.filter((e) => guardadosSlugs.includes(slugEmpleo(e)));
  const guardadosActivosCount = empleos.filter((e) => guardadosSlugs.includes(slugEmpleo(e))).length;
  const listaEmpleosVista = vista === 'guardados' ? empleosGuardados : empleosFiltrados;
  const serviciosFiltrados = q
    ? servicios.filter((s) => norm(`${s.nombre} ${s.oficio} ${s.zona}`).includes(q))
    : servicios;

  useEffect(() => {
    fetch('/api/contacto')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.whatsapp) setWspBoga(d.whatsapp); })
      .catch(() => { });
  }, []);
  // Visor: la imagen del aviso se abre grande aquí mismo (no en otra página).
  const [visor, setVisor] = useState<any | null>(null);
  const [publicarOpen, setPublicarOpen] = useState(false);
  const [tipoPublicar, setTipoPublicar] = useState<'empleo' | 'oficio'>('empleo');
  const mensajePublicar =
    tipoPublicar === 'empleo'
      ? 'Hola BogaHub, quiero publicar gratis un aviso de EMPLEO en Trabajos de BogaHub. ¿Qué datos les envío?'
      : 'Hola BogaHub, quiero publicar gratis mi OFICIO / SERVICIO en Trabajos de BogaHub. ¿Qué datos les envío?';

  useEffect(() => {
    if (!visor && !publicarOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setVisor(null);
        setPublicarOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [visor, publicarOpen]);
  useEffect(() => {
    fetchChamba().then(({ empleos: e, oficios: o }) => {
      setServicios(o);
      setEmpleos(e);
      setCargado(true);
    });
    fetchBanners('trabajos')
      .then(({ banners: dbBanners, style }) => {
        setBannerStyleTrabajos(style || 'center');
        setBannersTrabajos(mapearBannersTrabajos(dbBanners || []));
      })
      .catch(() => {})
      .finally(() => setBannersCargado(true));
  }, []);

  return (
    <>
      <AppHeader cartCount={cartCount} onCartClick={() => setIsCartOpen(true)} />

      <main className="max-w-[1440px] mx-auto px-2 sm:px-container-margin lg:px-6 w-full pt-0 sm:pt-4 flex flex-col gap-3.5 sm:gap-5 pb-12">

        {/* Barra superior estilo tabs limpios + buscador + banner Gana Dinero */}
        <h1 className="sr-only">Trabajos en Pucallpa</h1>
        <div className="flex flex-col gap-3">
          <div className="-mx-2 sm:mx-0 bg-white sm:rounded-2xl sm:border sm:border-surface-container-highest border-b border-surface-container-high shadow-[0_2px_8px_rgba(0,0,0,0.02)]">
            <div className="grid grid-cols-4 lg:flex lg:items-center lg:gap-2 lg:px-2">
              <button
                type="button"
                onClick={() => setVista('empleos')}
                className={`relative flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-2 py-2.5 lg:py-3 lg:px-4 transition-colors active:scale-95 ${vista === 'empleos' ? 'text-primary' : 'text-secondary hover:text-on-surface'
                  }`}
              >
                <span className="material-symbols-outlined text-[21px]" style={vista === 'empleos' ? { fontVariationSettings: "'FILL' 1" } : {}}>
                  work
                </span>
                <span className="font-label-md text-[10px] lg:text-xs font-extrabold uppercase tracking-wider">Empleos</span>
                {vista === 'empleos' && <span className="absolute bottom-0 inset-x-2 lg:inset-x-3 h-[2.5px] rounded-full bg-primary" />}
              </button>

              <button
                type="button"
                onClick={() => setVista('servicios')}
                className={`relative flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-2 py-2.5 lg:py-3 lg:px-4 transition-colors active:scale-95 ${vista === 'servicios' ? 'text-primary' : 'text-secondary hover:text-on-surface'
                  }`}
              >
                <span className="material-symbols-outlined text-[21px]" style={vista === 'servicios' ? { fontVariationSettings: "'FILL' 1" } : {}}>
                  construction
                </span>
                <span className="font-label-md text-[10px] lg:text-xs font-extrabold uppercase tracking-wider">Oficios</span>
                {vista === 'servicios' && <span className="absolute bottom-0 inset-x-2 lg:inset-x-3 h-[2.5px] rounded-full bg-primary" />}
              </button>

              <button
                type="button"
                onClick={() => setVista('guardados')}
                className={`relative flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-2 py-2.5 lg:py-3 lg:px-4 transition-colors active:scale-95 ${vista === 'guardados' ? 'text-primary' : 'text-secondary hover:text-on-surface'
                  }`}
              >
                <span className="relative inline-flex">
                  <span className="material-symbols-outlined text-[21px]" style={vista === 'guardados' ? { fontVariationSettings: "'FILL' 1" } : {}}>
                    bookmark
                  </span>
                  {guardadosActivosCount > 0 && (
                    <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-primary text-white text-[9px] font-black flex items-center justify-center border border-white">
                      {guardadosActivosCount > 9 ? '9+' : guardadosActivosCount}
                    </span>
                  )}
                </span>
                <span className="font-label-md text-[10px] lg:text-xs font-extrabold uppercase tracking-wider">Guardados</span>
                {vista === 'guardados' && <span className="absolute bottom-0 inset-x-2 lg:inset-x-3 h-[2.5px] rounded-full bg-primary" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setTipoPublicar(vista === 'servicios' ? 'oficio' : 'empleo');
                  setPublicarOpen(true);
                }}
                className={`relative flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-2 py-2.5 lg:py-3 lg:px-4 transition-colors active:scale-95 lg:ml-auto lg:rounded-xl ${publicarOpen ? 'text-primary' : 'text-secondary hover:text-primary hover:bg-surface-container-low/70'
                  }`}
              >
                <span className="material-symbols-outlined text-[21px]" style={publicarOpen ? { fontVariationSettings: "'FILL' 1" } : {}}>campaign</span>
                <span className="font-label-md text-[10px] lg:text-xs font-extrabold uppercase tracking-wider">Publicar</span>
                {publicarOpen && <span className="absolute bottom-0 inset-x-2 lg:inset-x-3 h-[2.5px] rounded-full bg-primary" />}
              </button>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            {/* Buscador + selector de ciudad móvil */}
            <div className="w-full lg:flex-1 shrink-0 flex items-center gap-2">
              <label className="flex-1 min-w-0 flex items-center gap-2.5 bg-white rounded-2xl border border-surface-container-highest shadow-[0_2px_10px_rgba(0,0,0,0.03)] px-4 h-12 focus-within:border-primary/50 transition-colors">
                <span className="material-symbols-outlined text-secondary/70 text-[20px] shrink-0">search</span>
                <input
                  type="search"
                  value={busqueda}
                  onChange={(ev) => setBusqueda(ev.target.value)}
                  placeholder={vista === 'servicios' ? 'Busca por oficio, nombre o zona...' : 'Busca por puesto, empresa o lugar...'}
                  className="flex-1 min-w-0 bg-transparent text-sm text-on-surface placeholder:text-secondary/70 outline-none"
                />
                {busqueda && (
                  <button
                    type="button"
                    aria-label="Borrar búsqueda"
                    onClick={() => setBusqueda('')}
                    className="w-6 h-6 rounded-full bg-surface-container-low text-secondary flex items-center justify-center hover:bg-surface-container-high active:scale-90 transition"
                  >
                    <span className="material-symbols-outlined text-[15px]">close</span>
                  </button>
                )}
              </label>
              <div className="lg:hidden shrink-0">
                <CitySwitcher variant="pill" />
              </div>
            </div>

            {/* Gana Dinero con Boga — banner completo sin recortes */}
            <Link
              href="/network"
              aria-label="Gana Dinero con Boga · Reventa y Afiliados"
              className="lg:w-auto lg:min-w-[300px] rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-600 to-teal-700 text-white px-3.5 py-2.5 flex items-center justify-between gap-3 active:scale-[0.99] hover:shadow-xl hover:shadow-emerald-600/30 transition-all shadow-md text-left border border-emerald-400/40 group relative overflow-hidden ring-1 ring-emerald-400/30"
              style={{ animation: 'gentle-wiggle 6s ease-in-out infinite' }}
            >
              {/* Rayo de luz brillante / Shimmer */}
              <span
                className="absolute inset-0 w-1/2 h-full bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none"
                style={{ animation: 'btn-shimmer 3.5s cubic-bezier(0.4, 0, 0.2, 1) infinite' }}
              />
              {/* Burbujitas animadas */}
              <span
                className="absolute w-2 h-2 rounded-full bg-emerald-200/60 pointer-events-none"
                style={{ right: '18%', bottom: '20%', animation: 'bubble-float-1 3s ease-in-out infinite' }}
              />
              <span
                className="absolute w-3 h-3 rounded-full bg-teal-200/50 pointer-events-none"
                style={{ right: '8%', top: '15%', animation: 'bubble-float-2 4s ease-in-out infinite' }}
              />
              <span
                className="absolute w-1.5 h-1.5 rounded-full bg-white/70 pointer-events-none"
                style={{ left: '42%', bottom: '15%', animation: 'bubble-float-1 2.5s ease-in-out infinite 1s' }}
              />

              <div className="flex items-center gap-2.5 min-w-0 relative z-10">
                <span className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform shadow-xs">
                  <span className="material-symbols-outlined text-[19px] text-white">payments</span>
                </span>
                <span className="flex flex-col min-w-0 leading-tight">
                  <span className="font-headline-sm text-[13px] font-bold flex items-center gap-1.5">
                    Gana Dinero con Boga
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-200" />
                    </span>
                  </span>
                  <span className="text-[10px] font-semibold text-emerald-100 tracking-wide">Reventa &amp; Afiliados</span>
                </span>
              </div>

              <span className="material-symbols-outlined text-white/90 text-[18px] shrink-0 relative z-10 group-hover:translate-x-0.5 transition-transform">
                chevron_right
              </span>
            </Link>
          </div>
        </div>

        {/* Directorio de servicios */}
        {vista === 'servicios' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {cargado && serviciosFiltrados.length === 0 && (
              <div className="col-span-full bg-white rounded-2xl border border-dashed border-surface-container-highest p-8 text-center">
                <span className="material-symbols-outlined text-secondary/40 text-[32px]">construction</span>
                <p className="font-headline-sm text-sm text-on-surface mt-2">
                  {q ? `Sin resultados para «${busqueda.trim()}»` : 'Todavía no hay oficios publicados'}
                </p>
                {q ? (
                  <button type="button" onClick={() => setBusqueda('')} className="mt-3 text-xs font-bold text-primary underline">
                    Limpiar búsqueda
                  </button>
                ) : (
                  <p className="text-secondary font-body-md text-xs mt-1">Publica el tuyo gratis desde la pestaña «Publicar» arriba.</p>
                )}
              </div>
            )}
            {serviciosFiltrados.map((s) => (
              <div key={s.id} className="bg-white rounded-2xl p-4 shadow-[0_15px_15px_rgba(0,0,0,0.04)] border border-surface-container-highest flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-surface-container-low">
                    {s.img ? (
                      <img src={s.img} alt={s.nombre} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-secondary/40"><span className="material-symbols-outlined text-[24px]">construction</span></div>
                    )}
                  </div>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="font-headline-sm text-sm text-on-surface leading-tight line-clamp-1">{s.nombre}</span>
                    <span className="text-secondary font-label-md text-[11px] line-clamp-1">{s.oficio}</span>
                    {s.rating && (
                      <div className="flex items-center gap-1 mt-1">
                        <span className="material-symbols-outlined text-tertiary text-xs" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                        <span className="text-[11px] font-label-md text-secondary">{s.rating} <span className="opacity-60">· {s.trabajos} trabajos</span></span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-surface-container pt-3">
                  <span className="text-[11px] font-label-md text-secondary flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">location_on</span>{s.zona}
                  </span>
                  <a
                    href={waLink(s.wsp, `Hola ${s.nombre}, te contacto desde BogaHub por tu servicio de ${s.oficio}.`)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 bg-[#25D366] text-white text-[12px] font-label-md px-3 py-1.5 rounded-full active:scale-95 transition-transform"
                  >
                    <span className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>chat</span>
                    Contactar
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Avisos de empleo y Guardados */}
        {(vista === 'empleos' || vista === 'guardados') && (
          <div className="flex flex-col gap-2.5 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4 sm:items-stretch">
            {cargado && listaEmpleosVista.length === 0 && (
              <div className="col-span-full bg-white rounded-2xl border border-dashed border-surface-container-highest p-8 text-center">
                <span className="material-symbols-outlined text-secondary/40 text-[32px]">
                  {vista === 'guardados' ? 'bookmark_border' : 'work'}
                </span>
                <p className="font-headline-sm text-sm text-on-surface mt-2">
                  {q
                    ? `Sin avisos para «${busqueda.trim()}»`
                    : vista === 'guardados'
                      ? 'Todavía no tienes avisos guardados'
                      : 'Todavía no hay avisos de empleo'}
                </p>
                {q ? (
                  <button type="button" onClick={() => setBusqueda('')} className="mt-3 text-xs font-bold text-primary underline">
                    Limpiar búsqueda
                  </button>
                ) : vista === 'guardados' ? (
                  <>
                    <p className="text-secondary font-body-md text-xs mt-1">
                      Entra a cualquier empleo y toca el ícono de guardar arriba a la derecha para tenerlo siempre a mano.
                    </p>
                    <button
                      type="button"
                      onClick={() => setVista('empleos')}
                      className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-white text-xs font-bold active:scale-95 transition-transform"
                    >
                      Explorar empleos
                    </button>
                  </>
                ) : (
                  <p className="text-secondary font-body-md text-xs mt-1">Publica el tuyo gratis desde la pestaña «Publicar» arriba.</p>
                )}
              </div>
            )}
            {listaEmpleosVista.map((e, idx) => (
              <React.Fragment key={e.id}>
                {/* ── Móvil: tarjeta compacta con miniatura a sangre a la izquierda ── */}
                <Link
                  href={`/trabajos/${slugEmpleo(e)}`}
                  className="sm:hidden w-full group bg-white rounded-2xl shadow-[0_10px_15px_rgba(0,0,0,0.04)] border border-surface-container-highest overflow-hidden flex items-stretch min-h-[104px] active:scale-[0.99] hover:border-primary/30 transition-all"
                >
                  {e.img ? (
                    <div className="shrink-0 w-[92px] bg-surface-container-low border-r border-surface-container-highest/60">
                      <img
                        src={e.img}
                        alt={e.puesto}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  ) : (
                    <div className="w-[92px] flex items-center justify-center shrink-0" style={{ background: colorEmpleo(e.id) }}>
                      <span className="material-symbols-outlined text-white text-[26px]">work</span>
                    </div>
                  )}

                  <div className="flex-1 min-w-0 p-3 flex items-center gap-2">
                    <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
                      <h2 className="font-headline-sm text-sm font-bold text-on-surface leading-tight line-clamp-2 group-hover:text-primary transition-colors">
                        {e.puesto}
                      </h2>
                      <span className="text-secondary font-body-md text-xs line-clamp-1">
                        {[e.negocio, e.zona].filter(Boolean).join(' · ')}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        {e.tipo && (
                          <span className="text-[10px] font-label-md text-secondary bg-surface-container-low px-2 py-0.5 rounded-full border border-surface-container-highest">
                            {e.tipo}
                          </span>
                        )}
                        {e.pago && (
                          <span className="text-[10px] font-label-md text-primary font-bold bg-primary-fixed/60 px-2 py-0.5 rounded-full">
                            {e.pago}
                          </span>
                        )}
                        {haceCuanto(e.subido) && (
                          <span className="text-[10px] font-label-md text-secondary/80 flex items-center gap-0.5">
                            <span className="material-symbols-outlined text-[12px]">schedule</span>
                            {haceCuantoCorto(e.subido)}
                          </span>
                        )}
                      </div>
                    </div>

                    <span className="material-symbols-outlined text-[18px] text-secondary/50 shrink-0 -mr-1 group-hover:translate-x-0.5 group-hover:text-primary transition-all">
                      chevron_right
                    </span>
                  </div>
                </Link>

                {/* ── Desde sm: tarjeta con miniatura ocupando el lado izquierdo completo ── */}
                <div
                  role="link"
                  tabIndex={0}
                  onClick={(ev) => {
                    const target = ev.target as HTMLElement;
                    if (target.closest('a, button')) return;
                    router.push(`/trabajos/${slugEmpleo(e)}`);
                  }}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter' || ev.key === ' ') {
                      const target = ev.target as HTMLElement;
                      if (target.closest('a, button')) return;
                      ev.preventDefault();
                      router.push(`/trabajos/${slugEmpleo(e)}`);
                    }
                  }}
                  className="hidden sm:flex bg-white rounded-2xl overflow-hidden shadow-[0_10px_15px_rgba(0,0,0,0.04)] border border-surface-container-highest items-stretch min-h-[144px] cursor-pointer hover:border-primary/40 hover:shadow-md transition-all group"
                >
                  {e.img ? (
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setVisor(e);
                      }}
                      aria-label={`Ver imagen del aviso de ${e.puesto} en grande`}
                      className="group/img relative w-28 md:w-32 shrink-0 overflow-hidden bg-surface-container-low border-r border-surface-container-highest/60 transition-transform"
                    >
                      <img src={e.img} alt={e.puesto} loading="lazy" referrerPolicy="no-referrer" className="w-full h-full object-cover object-top" />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover/img:bg-black/30 transition-colors">
                        <span className="material-symbols-outlined text-white text-[24px] opacity-0 group-hover/img:opacity-100 transition-opacity">zoom_in</span>
                      </span>
                    </button>
                  ) : (
                    <div className="w-28 md:w-32 flex items-center justify-center shrink-0" style={{ background: colorEmpleo(e.id) }}>
                      <span className="material-symbols-outlined text-white text-[30px]">work</span>
                    </div>
                  )}

                  <div className="flex flex-col min-w-0 flex-1 p-4 gap-2 self-stretch justify-between">
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <div className="flex flex-col min-w-0">
                        <h2 className="font-headline-sm text-sm sm:text-[15px] font-bold text-on-surface leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                          {e.puesto}
                        </h2>
                        <span className="text-secondary font-body-md text-xs line-clamp-1 mt-0.5">
                          {[e.negocio, e.zona].filter(Boolean).join(' · ')}
                        </span>
                      </div>

                      {/* Chips informativos */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {e.tipo && (
                          <span className="h-6 inline-flex items-center bg-surface-container-low text-secondary text-[10px] font-label-md px-2 rounded-full border border-surface-container-highest">
                            {e.tipo}
                          </span>
                        )}
                        {e.pago && (
                          <span className="h-6 inline-flex items-center bg-emerald-50 text-emerald-700 font-bold text-[10px] font-label-md px-2 rounded-full border border-emerald-200/60">
                            {e.pago}
                          </span>
                        )}
                        {haceCuanto(e.subido) && (
                          <span className="h-6 inline-flex items-center gap-1 bg-surface-container-low text-secondary text-[10px] font-label-md px-2 rounded-full border border-surface-container-highest">
                            <span className="material-symbols-outlined text-[12px]">schedule</span>
                            {haceCuantoCorto(e.subido)}
                          </span>
                        )}
                        {fechaAviso(e.publicado) && (
                          <span className="h-6 inline-flex items-center gap-1 bg-surface-container-low text-secondary text-[10px] font-label-md px-2 rounded-full border border-surface-container-highest">
                            <span className="material-symbols-outlined text-[12px]">event</span>
                            {fechaAviso(e.publicado)}
                          </span>
                        )}
                      </div>

                      {e.descripcion && (
                        <p className="text-secondary font-body-md text-xs leading-relaxed line-clamp-2 mt-0.5">
                          {e.descripcion}
                        </p>
                      )}
                    </div>


                  </div>
                </div>
                {vista === 'empleos' &&
                  (listaEmpleosVista.length < 3
                    ? idx === listaEmpleosVista.length - 1
                    : idx >= 2 && (idx - 2) % 5 === 0) && (
                  <TrabajosBanner
                    wspBoga={wspBoga}
                    bannersProp={bannersTrabajos}
                    bannerStyleProp={bannerStyleTrabajos}
                    cargadoProp={bannersCargado}
                    startIndex={listaEmpleosVista.length < 3 ? 0 : Math.floor((idx - 2) / 5)}
                  />
                )}
              </React.Fragment>
            ))}
          </div>
        )}

        <p className="text-secondary/70 font-body-md text-[11px] text-center pt-2">
          BogaHub conecta, pero no es empleador ni responsable de los acuerdos. Verifica siempre con quién tratas.
        </p>

        {/* Visor de la imagen del aviso */}
        {visor && (
          <div className="fixed inset-0 z-[80] bg-black/85 flex flex-col items-center justify-center p-3 sm:p-6" onClick={() => setVisor(null)} role="dialog" aria-modal="true" aria-label={`Aviso de ${visor.puesto}`}>
            <PixelEvent
              event="ViewContent"
              data={{
                content_name: `${visor.puesto}${visor.negocio ? ` · ${visor.negocio}` : ''}`,
                content_category: 'Empleo',
                content_type: 'job',
                content_ids: [visor.id],
              }}
            />
            <button type="button" aria-label="Cerrar" onClick={() => setVisor(null)} className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 active:scale-90 transition">
              <span className="material-symbols-outlined">close</span>
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={visor.img} alt={visor.puesto} referrerPolicy="no-referrer" onClick={(ev) => ev.stopPropagation()} className="max-w-full max-h-[76dvh] object-contain rounded-xl shadow-2xl" />
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2" onClick={(ev) => ev.stopPropagation()}>
              <p className="w-full text-center text-white/85 font-headline-sm text-sm">{visor.puesto}{visor.negocio ? ` · ${visor.negocio}` : ''}</p>
              {(visor.link || visor.wsp) && (
                <a
                  href={visor.link || waLink(visor.wsp, `Hola, vi el aviso de "${visor.puesto}" en ${visor.negocio} por BogaHub. Me interesa postular.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 bg-primary text-white text-[13px] font-label-md px-4 py-2 rounded-full active:scale-95 transition-transform"
                >
                  {visor.link ? 'Ver aviso en la web' : 'Postular por WhatsApp'}
                  <span className="material-symbols-outlined text-[16px]">{visor.link ? 'open_in_new' : 'arrow_forward'}</span>
                </a>
              )}
              {visor.email && (
                <a href={`mailto:${visor.email}?subject=${encodeURIComponent(`Postulación: ${visor.puesto}`)}`} className="flex items-center gap-1.5 bg-white text-primary text-[13px] font-label-md px-4 py-2 rounded-full active:scale-95 transition-transform">
                  <span className="material-symbols-outlined text-[16px]">mail</span>Enviar CV
                </a>
              )}
            </div>
          </div>
        )}

        {/* Tarjeta informativa para publicar aviso (mensaje predeterminado de solo lectura) */}
        {publicarOpen && (
          <div
            className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
            onClick={() => setPublicarOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Publicar aviso en Trabajos"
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
                    <span className="material-symbols-outlined text-[22px]">campaign</span>
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="font-headline-sm text-base font-extrabold text-on-surface leading-tight">
                        Publica tu aviso
                      </h2>
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Gratis
                      </span>
                    </div>
                    <p className="font-body-md text-xs text-secondary mt-0.5">
                      Directorio de empleos y oficios en Pucallpa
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
                Aquí puedes publicar gratis una vacante de trabajo de tu negocio o anunciar tu servicio/oficio en BogaHub. Nuestro equipo verifica la información antes de subirla.
              </p>

              {/* Tipo de publicación */}
              <div className="grid grid-cols-2 gap-2">
                {([
                  ['empleo', 'Empleo', 'Busco personal'],
                  ['oficio', 'Oficio', 'Ofrezco servicio'],
                ] as const).map(([id, titulo, sub]) => {
                  const activo = tipoPublicar === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTipoPublicar(id)}
                      className={`text-left px-3 py-2 rounded-xl border transition-all active:scale-[0.98] ${activo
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

              {/* Mensaje predeterminado (no editable) */}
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
                <span className="material-symbols-outlined text-[19px]" style={{ fontVariationSettings: "'FILL' 1" }}>chat</span>
                Enviar mensaje por WhatsApp
                <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
              </a>
            </div>
          </div>
        )}

      </main>
    </>
  );
}
