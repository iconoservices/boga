"use client";

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import AppHeader from '@/components/AppHeader';
import { useCart } from '@/context/CartContext';

type Categoria = 'todos' | 'seguridad' | 'salud' | 'bomberos' | 'servicios';

interface ContactoEmergencia {
  id: string;
  categoria: Exclude<Categoria, 'todos'>;
  nombre: string;
  subtitulo: string;
  direccion?: string;
  telefonos: { label: string; dial: string }[];
  mapsQuery?: string;
}

const LINEAS_NACIONALES = [
  {
    numero: '105',
    titulo: 'Policía Nacional',
    sub: 'Emergencias policiales 24h',
    icon: 'local_police',
    bg: 'bg-[#1D4ED8]',
  },
  {
    numero: '116',
    titulo: 'Bomberos',
    sub: 'Incendios y rescates 24h',
    icon: 'local_fire_department',
    bg: 'bg-[#DC2626]',
  },
  {
    numero: '106',
    titulo: 'SAMU',
    sub: 'Ambulancias y urgencias',
    icon: 'medical_services',
    bg: 'bg-[#059669]',
  },
  {
    numero: '100',
    titulo: 'Línea 100',
    sub: 'Violencia familiar y ayuda',
    icon: 'support_agent',
    bg: 'bg-[#7C3AED]',
  },
];

const DIRECTORIO: ContactoEmergencia[] = [
  // Seguridad y Serenazgo
  {
    id: 'serenazgo-cp',
    categoria: 'seguridad',
    nombre: 'Serenazgo Coronel Portillo',
    subtitulo: 'Seguridad ciudadana · Callería / Pucallpa Centro',
    direccion: 'Pucallpa Centro, Callería',
    telefonos: [
      { label: '(061) 594-008', dial: '+5161594008' },
      { label: '(061) 575-757', dial: '+5161575757' },
    ],
    mapsQuery: 'Municipalidad Provincial de Coronel Portillo Pucallpa',
  },
  {
    id: 'serenazgo-yarina',
    categoria: 'seguridad',
    nombre: 'Serenazgo Yarinacocha',
    subtitulo: 'Seguridad ciudadana · Distrito de Yarinacocha',
    direccion: 'Puerto Callao, Yarinacocha',
    telefonos: [{ label: '(061) 578-439', dial: '+5161578439' }],
    mapsQuery: 'Municipalidad Distrital de Yarinacocha Pucallpa',
  },
  {
    id: 'serenazgo-manantay',
    categoria: 'seguridad',
    nombre: 'Serenazgo Manantay',
    subtitulo: 'Seguridad ciudadana · Distrito de Manantay',
    direccion: 'San Fernando, Manantay',
    telefonos: [{ label: '(061) 575-340', dial: '+5161575340' }],
    mapsQuery: 'Municipalidad Distrital de Manantay Pucallpa',
  },
  {
    id: 'comisaria-pucallpa',
    categoria: 'seguridad',
    nombre: 'Comisaría PNP Pucallpa',
    subtitulo: 'Policía Nacional · Central Callería',
    direccion: 'Jr. Independencia, Pucallpa',
    telefonos: [{ label: '(061) 571-011', dial: '+5161571011' }],
    mapsQuery: 'Comisaria PNP Pucallpa',
  },
  {
    id: 'comisaria-san-fernando',
    categoria: 'seguridad',
    nombre: 'Comisaría PNP San Fernando',
    subtitulo: 'Policía Nacional · Manantay',
    direccion: 'San Fernando, Manantay',
    telefonos: [{ label: '(061) 578-051', dial: '+5161578051' }],
    mapsQuery: 'Comisaria PNP San Fernando Pucallpa',
  },
  {
    id: 'comisaria-yarinacocha',
    categoria: 'seguridad',
    nombre: 'Comisaría PNP Yarinacocha',
    subtitulo: 'Policía Nacional · Puerto Callao',
    direccion: 'Puerto Callao, Yarinacocha',
    telefonos: [{ label: '(061) 596-645', dial: '+5161596645' }],
    mapsQuery: 'Comisaria PNP Yarinacocha Pucallpa',
  },

  // Hospitales y Salud
  {
    id: 'hospital-regional',
    categoria: 'salud',
    nombre: 'Hospital Regional de Pucallpa',
    subtitulo: 'Emergencias médicas 24 horas · MINSA',
    direccion: 'Jr. Agustín Cauper 285, Pucallpa',
    telefonos: [
      { label: '(061) 575-209', dial: '+5161575209' },
      { label: '(061) 575-211', dial: '+5161575211' },
    ],
    mapsQuery: 'Hospital Regional de Pucallpa',
  },
  {
    id: 'hospital-amazonico',
    categoria: 'salud',
    nombre: 'Hospital Amazónico de Yarinacocha',
    subtitulo: 'Emergencias médicas · Yarinacocha',
    direccion: 'Jr. Aguaytía 605, Yarinacocha',
    telefonos: [
      { label: '(061) 596-041', dial: '+5161596041' },
      { label: '(061) 596-288', dial: '+5161596288' },
    ],
    mapsQuery: 'Hospital Amazonico de Yarinacocha Pucallpa',
  },
  {
    id: 'essalud-pucallpa',
    categoria: 'salud',
    nombre: 'EsSalud Hospital II Pucallpa',
    subtitulo: 'Asegurados EsSalud · Emergencias',
    direccion: 'Jr. Lloque Yupanqui 510, Callería',
    telefonos: [
      { label: '(061) 501-300', dial: '+5161501300' },
      { label: '(061) 586-090', dial: '+5161586090' },
    ],
    mapsQuery: 'Hospital II EsSalud Pucallpa',
  },

  // Bomberos
  {
    id: 'bomberos-46',
    categoria: 'bomberos',
    nombre: 'Compañía de Bomberos Pucallpa N° 46',
    subtitulo: 'Incendios, accidentes y rescates · Callería',
    direccion: 'Av. Sáenz Peña, Pucallpa',
    telefonos: [
      { label: '(061) 572-723', dial: '+5161572723' },
      { label: '(061) 575-555', dial: '+5161575555' },
    ],
    mapsQuery: 'Compania de Bomberos Pucallpa 46',
  },
  {
    id: 'bomberos-103',
    categoria: 'bomberos',
    nombre: 'Compañía de Bomberos Yarinacocha N° 103',
    subtitulo: 'Incendios y rescates · Yarinacocha',
    direccion: 'Yarinacocha, Pucallpa',
    telefonos: [{ label: '(061) 596-850', dial: '+5161596850' }],
    mapsQuery: 'Compania de Bomberos Yarinacocha 103 Pucallpa',
  },

  // Luz y Agua
  {
    id: 'electro-ucayali',
    categoria: 'servicios',
    nombre: 'Electro Ucayali · Fonoluz',
    subtitulo: 'Cortes de luz, postes o cables en riesgo',
    direccion: 'Av. Circunvalación 300, Yarinacocha',
    telefonos: [
      { label: '(061) 596-454', dial: '+5161596454' },
      { label: '(061) 571-717', dial: '+5161571717' },
    ],
    mapsQuery: 'Electro Ucayali Pucallpa',
  },
  {
    id: 'emapacopsa',
    categoria: 'servicios',
    nombre: 'EMAPACOPSA (Agua y Desagüe)',
    subtitulo: 'Cortes de agua, fugas y emergencias operacionales',
    direccion: 'Jr. Julio C. Arana 433, Pucallpa',
    telefonos: [
      { label: '(061) 629-900', dial: '+5161629900' },
      { label: '945 168 064', dial: '+51945168064' },
    ],
    mapsQuery: 'EMAPACOPSA Pucallpa',
  },
];

const CATEGORIAS: { id: Categoria; label: string; icon: string }[] = [
  { id: 'todos', label: 'Todos', icon: 'apps' },
  { id: 'seguridad', label: 'Seguridad', icon: 'shield' },
  { id: 'salud', label: 'Hospitales', icon: 'local_hospital' },
  { id: 'bomberos', label: 'Bomberos', icon: 'local_fire_department' },
  { id: 'servicios', label: 'Luz y Agua', icon: 'bolt' },
];

const BADGE_CAT: Record<Exclude<Categoria, 'todos'>, { label: string; cls: string; icon: string }> = {
  seguridad: { label: 'Seguridad', cls: 'bg-blue-50 text-blue-700 border-blue-200/70', icon: 'shield' },
  salud: { label: 'Salud', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/70', icon: 'local_hospital' },
  bomberos: { label: 'Bomberos', cls: 'bg-red-50 text-red-700 border-red-200/70', icon: 'local_fire_department' },
  servicios: { label: 'Servicios', cls: 'bg-amber-50 text-amber-800 border-amber-200/70', icon: 'bolt' },
};

export default function EmergenciasPage() {
  const { cartCount, setIsCartOpen } = useCart();
  const [catActiva, setCatActiva] = useState<Categoria>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [ubicando, setUbicando] = useState(false);
  const [ubicError, setUbicError] = useState('');

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return DIRECTORIO.filter((item) => {
      if (catActiva !== 'todos' && item.categoria !== catActiva) return false;
      if (!q) return true;
      return (
        item.nombre.toLowerCase().includes(q) ||
        item.subtitulo.toLowerCase().includes(q) ||
        (item.direccion || '').toLowerCase().includes(q)
      );
    });
  }, [catActiva, busqueda]);

  const compartirUbicacion = () => {
    setUbicError('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setUbicError('Tu navegador no permite obtener la ubicación GPS.');
      return;
    }
    setUbicando(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUbicando(false);
        const mapsUrl = `https://maps.google.com/?q=${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`;
        const texto = `Necesito ayuda / estoy compartiendo mi ubicación actual en Pucallpa: ${mapsUrl}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener,noreferrer');
      },
      (err) => {
        setUbicando(false);
        setUbicError(
          err.code === 1
            ? 'Activa el permiso de ubicación en tu navegador para compartir tu GPS.'
            : 'No pudimos obtener tu ubicación en este momento. Intenta de nuevo.'
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  };

  return (
    <>
      <AppHeader cartCount={cartCount} onCartClick={() => setIsCartOpen(true)} />

      {/* Portada compacta */}
      <div className="bg-gradient-to-br from-[#7F1D1D] via-[#991B1B] to-[#1F1716] text-white">
        <div className="max-w-[1000px] mx-auto px-container-margin lg:px-6 py-6 lg:py-8">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/75">
            <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
            Utilidad Pública · Pucallpa
          </span>
          <h1 className="font-headline-lg font-extrabold tracking-tight text-2xl lg:text-3xl mt-1.5 leading-tight">
            Teléfonos de Emergencia en Pucallpa
          </h1>
          <p className="font-body-md text-white/80 text-xs sm:text-sm mt-1.5 max-w-[56ch]">
            Llamada directa en un toque a Policía, Bomberos, SAMU, Serenazgo, Hospitales, Electro Ucayali y EMAPACOPSA.
          </p>
        </div>
      </div>

      <main className="max-w-[1000px] mx-auto px-container-margin lg:px-6 w-full py-5 lg:py-8 pb-24 flex flex-col gap-6">

        {/* 4 Líneas Nacionales 24h — Llamada directa en 1 toque */}
        <section className="flex flex-col gap-2.5">
          <h2 className="font-headline-md font-extrabold text-sm sm:text-base text-on-surface uppercase tracking-wide">
            Llamada inmediata 24h
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {LINEAS_NACIONALES.map((l) => (
              <a
                key={l.numero}
                href={`tel:${l.numero}`}
                className={`${l.bg} text-white rounded-2xl p-3.5 sm:p-4 shadow-sm hover:brightness-110 active:scale-[0.98] transition-all flex flex-col justify-between gap-2`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                      {l.icon}
                    </span>
                  </span>
                  <span className="font-black text-2xl sm:text-3xl tracking-tight leading-none">
                    {l.numero}
                  </span>
                </div>
                <div>
                  <span className="block font-extrabold text-sm leading-tight">{l.titulo}</span>
                  <span className="block text-[11px] text-white/80 leading-snug mt-0.5">{l.sub}</span>
                </div>
              </a>
            ))}
          </div>
        </section>

        {/* Compartir ubicación GPS por WhatsApp */}
        <section className="bg-white border border-black/[0.07] rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]">share_location</span>
            </span>
            <div className="min-w-0">
              <h3 className="font-headline-sm font-extrabold text-sm text-on-surface leading-tight">
                Enviar mi ubicación GPS por WhatsApp
              </h3>
              <p className="text-xs text-secondary mt-0.5 leading-snug">
                Comparte tu punto exacto en Google Maps con un familiar o contacto de confianza en un toque.
              </p>
              {ubicError && <p className="text-xs font-semibold text-red-600 mt-1">{ubicError}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={compartirUbicacion}
            disabled={ubicando}
            className="shrink-0 bg-[#16a34a] hover:bg-[#15803d] text-white font-extrabold text-xs px-4 py-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[17px]">my_location</span>
            <span>{ubicando ? 'Ubicando…' : 'Compartir ubicación'}</span>
          </button>
        </section>

        {/* Directorio local filtrado */}
        <section className="flex flex-col gap-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-headline-md font-extrabold text-base sm:text-lg text-on-surface">
              Directorio local de Pucallpa
            </h2>
            <div className="relative sm:w-64">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-secondary/60 text-[18px] pointer-events-none">
                search
              </span>
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar comisaría, hospital, luz…"
                className="w-full h-9 pl-9 pr-3 rounded-full bg-white border border-surface-container-highest text-xs text-on-surface placeholder:text-secondary/65 focus:outline-none focus:border-primary/50"
              />
            </div>
          </div>

          {/* Chips de categoría */}
          <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-0.5" style={{ scrollbarWidth: 'none' }}>
            {CATEGORIAS.map((cat) => {
              const activa = catActiva === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCatActiva(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold shrink-0 transition cursor-pointer ${
                    activa
                      ? 'bg-primary text-white shadow-sm'
                      : 'bg-white text-secondary border border-surface-container-highest hover:text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">{cat.icon}</span>
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Lista de contactos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filtrados.map((item) => {
              const badge = BADGE_CAT[item.categoria];
              const mapsUrl = item.mapsQuery
                ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.mapsQuery)}`
                : null;
              return (
                <div
                  key={item.id}
                  className="bg-white border border-black/[0.06] rounded-2xl p-4 shadow-[0_3px_12px_rgba(0,0,0,0.03)] flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border ${badge.cls}`}>
                        <span className="material-symbols-outlined text-[12px]">{badge.icon}</span>
                        {badge.label}
                      </span>
                      <h3 className="font-headline-sm font-extrabold text-[15px] text-on-surface mt-1.5 leading-snug">
                        {item.nombre}
                      </h3>
                      <p className="text-xs text-secondary mt-0.5">{item.subtitulo}</p>
                      {item.direccion && (
                        <p className="text-[11px] text-secondary/80 flex items-center gap-1 mt-1">
                          <span className="material-symbols-outlined text-[13px] shrink-0">location_on</span>
                          <span className="truncate">{item.direccion}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-surface-container-low mt-auto">
                    {item.telefonos.map((tel) => (
                      <a
                        key={tel.dial}
                        href={`tel:${tel.dial}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-extrabold shadow-2xs hover:brightness-105 active:scale-95 transition"
                      >
                        <span className="material-symbols-outlined text-[15px]">call</span>
                        <span>{tel.label}</span>
                      </a>
                    ))}
                    {mapsUrl && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface-container-low text-on-surface border border-surface-container-high text-xs font-bold hover:bg-surface-container active:scale-95 transition ml-auto"
                      >
                        <span className="material-symbols-outlined text-[15px] text-primary">directions</span>
                        <span>Mapa</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Nota y enlace a Guía */}
        <div className="bg-surface-container-low/70 border border-surface-container-high rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-secondary">
          <p className="leading-relaxed">
            Directorio informativo con números institucionales de Pucallpa y líneas nacionales del Perú. En emergencias graves, marca siempre primero el <strong>105</strong>, <strong>116</strong> o <strong>106</strong>.
          </p>
          <Link
            href="/guia"
            className="shrink-0 font-extrabold text-primary inline-flex items-center gap-1 hover:underline"
          >
            <span>Ir a Guía de Pucallpa</span>
            <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
          </Link>
        </div>
      </main>
    </>
  );
}
