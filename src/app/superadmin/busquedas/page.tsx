'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import SuperadminSidebarNav from '@/components/superadmin/SuperadminSidebarNav';
import { useEsSuperadmin } from '@/lib/superadmin';
import { supabase } from '@/lib/supabase';
import { fetchCatalogo } from '@/lib/catalogo';
import { analizarBusqueda, evaluarCoincidencia } from '@/lib/busqueda';

type SearchLogRow = {
  id: number;
  query_raw: string;
  query_norm: string;
  results_count: number;
  products_count: number;
  stores_count: number;
  categoria_detectada: string | null;
  origen: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

type MatchQuality = 'exact' | 'partial' | 'synonym_only' | 'none' | 'unknown';

type SearchStat = {
  queryNorm: string;
  ejemplo: string;
  total: number;
  fallidas: number;
  sinExactos: number;
  exitosas: number;
  exactas: number;
  promedioResultados: number;
  promedioExactos: number | null;
  categoria: string | null;
  ultimaFecha: string;
  calidadDominante: MatchQuality;
};

function getMatchQuality(row: SearchLogRow): MatchQuality {
  if (row.results_count === 0) return 'none';
  const meta = row.metadata || {};
  const mq = meta.matchQuality;
  if (mq === 'exact' || mq === 'partial' || mq === 'synonym_only' || mq === 'none') {
    return mq;
  }
  if (typeof meta.exactCount === 'number') {
    if (meta.exactCount > 0) return 'exact';
    if (typeof meta.directCount === 'number' && meta.directCount > 0) return 'partial';
    return 'synonym_only';
  }
  return 'unknown';
}

function getExactCount(row: SearchLogRow): number | null {
  if (row.results_count === 0) return 0;
  const meta = row.metadata || {};
  return typeof meta.exactCount === 'number' ? meta.exactCount : null;
}

const SQL_SETUP = `create table if not exists public.search_logs (
  id bigint generated always as identity primary key,
  query_raw text not null,
  query_norm text not null,
  results_count integer not null default 0,
  products_count integer not null default 0,
  stores_count integer not null default 0,
  categoria_detectada text,
  origen text default '/explore',
  metadata jsonb default '{}'::jsonb,
  user_agent text,
  created_at timestamptz default now()
);

create index if not exists idx_search_logs_created_at on public.search_logs (created_at desc);
create index if not exists idx_search_logs_query_norm on public.search_logs (query_norm);
create index if not exists idx_search_logs_results_count on public.search_logs (results_count);
create index if not exists idx_search_logs_categoria on public.search_logs (categoria_detectada);

alter table public.search_logs enable row level security;

drop policy if exists "Cualquiera puede registrar una busqueda" on public.search_logs;
create policy "Cualquiera puede registrar una busqueda"
  on public.search_logs for insert with check (true);

drop policy if exists "Lectura de busquedas para superadmin y anon" on public.search_logs;
create policy "Lectura de busquedas para superadmin y anon"
  on public.search_logs for select using (true);`;

export default function SuperadminBusquedasPage() {
  const { esSuperadmin, cargando: cargandoAuth } = useEsSuperadmin();
  const [logs, setLogs] = useState<SearchLogRow[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [catalogo, setCatalogo] = useState<{ stores: any[]; products: any[] } | null>(null);
  const [cargando, setCargando] = useState(true);
  const [tablaExiste, setTablaExiste] = useState(true);
  const [copiadoSql, setCopiadoSql] = useState(false);

  const [periodo, setPeriodo] = useState<'hoy' | 'semana' | 'mes' | 'todo'>('mes');
  const [estadoFiltro, setEstadoFiltro] = useState<'todas' | 'oportunidades' | 'fallidas' | 'sin_exactos' | 'exitosas'>('todas');
  const [busquedaFiltro, setBusquedaFiltro] = useState('');

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    try {
      const [{ data, error }, cat] = await Promise.all([
        supabase
          .from('search_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(2000),
        fetchCatalogo(),
      ]);

      setCatalogo({ stores: cat.stores || [], products: cat.products || [] });

      if (error) {
        if (error.code === '42P01') {
          setTablaExiste(false);
        }
        setLogs([]);
      } else {
        setTablaExiste(true);
        setLogs((data as SearchLogRow[]) || []);
      }
    } catch {
      setLogs([]);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (esSuperadmin) cargarDatos();
  }, [esSuperadmin, cargarDatos]);

  const logsPeriodo = useMemo(() => {
    const ahora = new Date();
    return logs.filter((l) => {
      const fecha = new Date(l.created_at);
      if (periodo === 'hoy') {
        return (
          fecha.getDate() === ahora.getDate() &&
          fecha.getMonth() === ahora.getMonth() &&
          fecha.getFullYear() === ahora.getFullYear()
        );
      }
      if (periodo === 'semana') {
        const hace7 = new Date(ahora.getTime() - 7 * 24 * 60 * 60 * 1000);
        return fecha >= hace7;
      }
      if (periodo === 'mes') {
        return fecha.getMonth() === ahora.getMonth() && fecha.getFullYear() === ahora.getFullYear();
      }
      return true;
    });
  }, [logs, periodo]);

  // Para búsquedas antiguas sin metadata.matchQuality, evaluamos contra el catálogo actual
  const liveQualityByQuery = useMemo(() => {
    const map: Record<string, { quality: MatchQuality; exactCount: number }> = {};
    if (!catalogo) return map;

    const terminosSinDetalle = new Map<string, string>();
    logsPeriodo.forEach((l) => {
      if (l.results_count > 0 && getMatchQuality(l) === 'unknown') {
        const k = l.query_norm || l.query_raw.toLowerCase();
        if (!terminosSinDetalle.has(k)) terminosSinDetalle.set(k, l.query_raw);
      }
    });

    terminosSinDetalle.forEach((raw, k) => {
      const analyzed = analizarBusqueda(raw);
      if (!analyzed.norm) return;

      let total = 0;
      let exactCount = 0;
      let directCount = 0;

      for (const p of catalogo.products) {
        const ev = evaluarCoincidencia(analyzed, {
          name: p.name,
          category: p.category,
          badge: p.badge,
          store: p.store_name || p.store_slug,
        });
        if (ev.score > 0) {
          total++;
          if (ev.exactMatch) exactCount++;
          if (ev.directMatch) directCount++;
        }
      }

      for (const s of catalogo.stores) {
        const ev = evaluarCoincidencia(analyzed, {
          name: s.name,
          category: s.marketplace_category || s.category,
          extra: s.tagline || '',
        });
        if (ev.score > 0) {
          total++;
          if (ev.exactMatch) exactCount++;
          if (ev.directMatch) directCount++;
        }
      }

      const quality: MatchQuality =
        exactCount > 0
          ? 'exact'
          : directCount > 0
            ? 'partial'
            : total > 0
              ? 'synonym_only'
              : 'synonym_only';

      map[k] = { quality, exactCount };
    });

    return map;
  }, [catalogo, logsPeriodo]);

  const resolverMatchQuality = useCallback(
    (row: SearchLogRow): MatchQuality => {
      const mq = getMatchQuality(row);
      if (mq !== 'unknown') return mq;
      const k = row.query_norm || row.query_raw.toLowerCase();
      return liveQualityByQuery[k]?.quality ?? 'unknown';
    },
    [liveQualityByQuery]
  );

  const resolverExactCount = useCallback(
    (row: SearchLogRow): number | null => {
      const ex = getExactCount(row);
      if (ex !== null) return ex;
      const k = row.query_norm || row.query_raw.toLowerCase();
      return liveQualityByQuery[k] ? liveQualityByQuery[k].exactCount : null;
    },
    [liveQualityByQuery]
  );

  const resumen = useMemo(() => {
    const total = logsPeriodo.length;
    const fallidas = logsPeriodo.filter((l) => l.results_count === 0).length;
    const sinExactos = logsPeriodo.filter((l) => {
      const mq = resolverMatchQuality(l);
      return mq === 'synonym_only' || mq === 'partial';
    }).length;
    const oportunidades = fallidas + sinExactos;
    const exitosas = total - fallidas;
    const unicas = new Set(logsPeriodo.map((l) => l.query_norm)).size;
    const tasaExito = total > 0 ? Math.round((exitosas / total) * 100) : 0;
    const tasaExacta = total > 0 ? Math.round(((exitosas - sinExactos) / total) * 100) : 0;
    return { total, fallidas, sinExactos, oportunidades, exitosas, unicas, tasaExito, tasaExacta };
  }, [logsPeriodo, resolverMatchQuality]);

  const porCategoria = useMemo(() => {
    const map: Record<string, { label: string; total: number; fallidas: number; sinExactos: number }> = {};
    logsPeriodo.forEach((l) => {
      const key = l.categoria_detectada || 'Sin intención detectada';
      if (!map[key]) map[key] = { label: key, total: 0, fallidas: 0, sinExactos: 0 };
      map[key].total++;
      if (l.results_count === 0) map[key].fallidas++;
      else {
        const mq = resolverMatchQuality(l);
        if (mq === 'synonym_only' || mq === 'partial') map[key].sinExactos++;
      }
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [logsPeriodo, resolverMatchQuality]);

  const construirRanking = useCallback((rows: SearchLogRow[]): SearchStat[] => {
    const map: Record<
      string,
      SearchStat & { sumRes: number; sumExact: number; exactTrackedCount: number }
    > = {};

    rows.forEach((l) => {
      const k = l.query_norm || l.query_raw.toLowerCase();
      if (!map[k]) {
        map[k] = {
          queryNorm: k,
          ejemplo: l.query_raw,
          total: 0,
          fallidas: 0,
          sinExactos: 0,
          exitosas: 0,
          exactas: 0,
          promedioResultados: 0,
          promedioExactos: null,
          categoria: l.categoria_detectada,
          ultimaFecha: l.created_at,
          calidadDominante: 'unknown',
          sumRes: 0,
          sumExact: 0,
          exactTrackedCount: 0,
        };
      }
      const mq = resolverMatchQuality(l);
      const ex = resolverExactCount(l);

      map[k].total++;
      map[k].sumRes += l.results_count;
      if (ex !== null) {
        map[k].sumExact += ex;
        map[k].exactTrackedCount++;
      }

      if (l.results_count === 0) {
        map[k].fallidas++;
      } else {
        map[k].exitosas++;
        if (mq === 'synonym_only' || mq === 'partial') {
          map[k].sinExactos++;
        } else if (mq === 'exact') {
          map[k].exactas++;
        }
      }

      if (new Date(l.created_at) > new Date(map[k].ultimaFecha)) {
        map[k].ultimaFecha = l.created_at;
        map[k].ejemplo = l.query_raw;
      }
      if (!map[k].categoria && l.categoria_detectada) {
        map[k].categoria = l.categoria_detectada;
      }
    });

    return Object.values(map)
      .map((s) => {
        let calidadDominante: MatchQuality = 'unknown';
        if (s.exactas > 0) calidadDominante = 'exact';
        else if (s.sinExactos > 0) calidadDominante = 'synonym_only';
        else if (s.fallidas === s.total) calidadDominante = 'none';

        return {
          queryNorm: s.queryNorm,
          ejemplo: s.ejemplo,
          total: s.total,
          fallidas: s.fallidas,
          sinExactos: s.sinExactos,
          exitosas: s.exitosas,
          exactas: s.exactas,
          promedioResultados: s.total > 0 ? Math.round((s.sumRes / s.total) * 10) / 10 : 0,
          promedioExactos:
            s.exactTrackedCount > 0
              ? Math.round((s.sumExact / s.exactTrackedCount) * 10) / 10
              : null,
          categoria: s.categoria,
          ultimaFecha: s.ultimaFecha,
          calidadDominante,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [resolverMatchQuality, resolverExactCount]);

  const oportunidadesLista = useMemo(() => {
    const oppRows = logsPeriodo.filter((l) => {
      if (l.results_count === 0) return true;
      const mq = resolverMatchQuality(l);
      return mq === 'synonym_only' || mq === 'partial';
    });
    return construirRanking(oppRows)
      .sort((a, b) => b.fallidas + b.sinExactos - (a.fallidas + a.sinExactos))
      .slice(0, 12);
  }, [logsPeriodo, construirRanking, resolverMatchQuality]);

  const rankingTerminos = useMemo(() => {
    const filtrados = logsPeriodo.filter((l) => {
      const mq = resolverMatchQuality(l);
      const esSinExacto = mq === 'synonym_only' || mq === 'partial';
      if (estadoFiltro === 'fallidas' && l.results_count > 0) return false;
      if (estadoFiltro === 'sin_exactos' && !esSinExacto) return false;
      if (estadoFiltro === 'oportunidades' && l.results_count > 0 && !esSinExacto) return false;
      if (estadoFiltro === 'exitosas' && l.results_count === 0) return false;
      if (busquedaFiltro.trim()) {
        const f = busquedaFiltro.trim().toLowerCase();
        return (
          l.query_raw.toLowerCase().includes(f) ||
          l.query_norm.toLowerCase().includes(f) ||
          (l.categoria_detectada || '').toLowerCase().includes(f)
        );
      }
      return true;
    });

    return construirRanking(filtrados);
  }, [logsPeriodo, estadoFiltro, busquedaFiltro, construirRanking, resolverMatchQuality]);

  const copiarSql = async () => {
    try {
      await navigator.clipboard.writeText(SQL_SETUP);
      setCopiadoSql(true);
      setTimeout(() => setCopiadoSql(false), 2500);
    } catch {
      setCopiadoSql(false);
    }
  };

  const formatearFecha = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('es-PE', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  if (cargandoAuth) {
    return (
      <div className="min-h-screen bg-[#f7f8ff] flex items-center justify-center text-sm text-[#424754]/70">
        Cargando…
      </div>
    );
  }

  if (!esSuperadmin) {
    return (
      <div className="min-h-screen bg-[#f7f8ff] flex items-center justify-center text-sm text-[#424754]">
        Acceso restringido a superadmin.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f8ff] flex text-[#1c1f26]">
      <SuperadminSidebarNav />

      <main className="flex-1 p-4 md:p-8 max-w-6xl mx-auto w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0058be] tracking-tight">Búsquedas y Demanda</h1>
            <p className="text-xs text-[#424754]/70 mt-1">
              Qué buscan los usuarios en Boga Market, intenciones detectadas y búsquedas fallidas (0 resultados).
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {(['hoy', 'semana', 'mes', 'todo'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriodo(p)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-all ${
                  periodo === p
                    ? 'bg-[#2170e4] text-white shadow-sm'
                    : 'bg-white border border-[#c2c6d6]/60 text-[#424754] hover:bg-[#eef0fb]'
                }`}
              >
                {p === 'todo' ? 'Todo' : p}
              </button>
            ))}
            <button
              onClick={cargarDatos}
              className="px-3 py-1.5 rounded-md text-xs font-semibold bg-white border border-[#c2c6d6]/60 text-[#424754] hover:bg-[#eef0fb] flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[16px]">refresh</span>
              Actualizar
            </button>
          </div>
        </div>

        {!tablaExiste && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-3">
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-amber-600">warning</span>
              <div className="flex-1">
                <h2 className="text-sm font-bold text-amber-900">Falta crear la tabla `search_logs` en Supabase</h2>
                <p className="text-xs text-amber-800 mt-1">
                  Copia este SQL (también está en <code>supabase_search_logs.sql</code>) y ejecútalo en el SQL Editor de Supabase para empezar a registrar búsquedas.
                </p>
              </div>
              <button
                onClick={copiarSql}
                className="px-3 py-1.5 rounded-md bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 shrink-0"
              >
                {copiadoSql ? 'Copiado ✓' : 'Copiar SQL'}
              </button>
            </div>
            <pre className="bg-[#1c1f26] text-[#e6e7f2] text-[11px] p-3 rounded-lg overflow-x-auto max-h-56">
              {SQL_SETUP}
            </pre>
          </div>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white rounded-xl border border-[#c2c6d6]/40 p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#424754]/60 font-semibold">Total búsquedas</div>
            <div className="text-2xl font-bold text-[#0058be] mt-1">{resumen.total}</div>
            <div className="text-[11px] text-[#424754]/60 mt-1">{resumen.unicas} términos únicos</div>
          </div>
          <div className="bg-white rounded-xl border border-red-200 p-4">
            <div className="text-[11px] uppercase tracking-wider text-red-700/80 font-semibold">Fallidas (0 resultados)</div>
            <div className="text-2xl font-bold text-red-600 mt-1">{resumen.fallidas}</div>
            <div className="text-[11px] text-red-700/70 mt-1">Sin ningún resultado</div>
          </div>
          <div className="bg-white rounded-xl border border-amber-200 p-4">
            <div className="text-[11px] uppercase tracking-wider text-amber-800/80 font-semibold">Sin match exacto</div>
            <div className="text-2xl font-bold text-amber-600 mt-1">{resumen.sinExactos}</div>
            <div className="text-[11px] text-amber-800/70 mt-1">Solo mostró sinónimos/aprox.</div>
          </div>
          <div className="bg-white rounded-xl border border-emerald-200 p-4">
            <div className="text-[11px] uppercase tracking-wider text-emerald-700/80 font-semibold">Exitosas</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">{resumen.exitosas}</div>
            <div className="text-[11px] text-emerald-700/70 mt-1">Con al menos 1 resultado</div>
          </div>
          <div className="bg-white rounded-xl border border-[#c2c6d6]/40 p-4 col-span-2 lg:col-span-1">
            <div className="text-[11px] uppercase tracking-wider text-[#424754]/60 font-semibold">Tasa de éxito</div>
            <div className="text-2xl font-bold text-[#1c1f26] mt-1">{resumen.tasaExito}%</div>
            <div className="text-[11px] text-[#424754]/60 mt-1">
              Exactitud real: <span className="font-semibold text-[#1c1f26]">{resumen.tasaExacta}%</span>
            </div>
          </div>
        </div>

        {/* Oportunidades de catálogo (0 resultados o sin coincidencia exacta) */}
        {oportunidadesLista.length > 0 && (
          <section className="bg-amber-50/60 rounded-xl border border-amber-200/80 p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-amber-950 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[18px] text-amber-600">lightbulb</span>
                  Oportunidades de catálogo (qué busca la gente y no encuentra exacto)
                </h2>
                <p className="text-[11px] text-amber-900/75 mt-0.5">
                  Incluye búsquedas con 0 resultados y búsquedas donde el sistema solo mostró sinónimos o categoría general (0 productos exactos).
                </p>
              </div>
              <button
                onClick={() => setEstadoFiltro('oportunidades')}
                className="text-xs font-bold text-amber-800 hover:underline self-start sm:self-center shrink-0"
              >
                Ver todas en la tabla →
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {oportunidadesLista.map((op) => {
                const esSoloAprox = op.fallidas === 0 && op.sinExactos > 0;
                return (
                  <div
                    key={op.queryNorm}
                    className="bg-white rounded-lg border border-amber-200/70 p-3 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1c1f26] truncate">{op.ejemplo}</div>
                      <div className="text-[11px] text-[#424754]/70 mt-0.5">
                        {op.categoria || 'Sin clasificar'}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {op.fallidas > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold text-[10px]">
                            0 resultados ({op.fallidas})
                          </span>
                        )}
                        {op.sinExactos > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                            {esSoloAprox ? `Solo aprox. (${op.promedioResultados} res, 0 exactos)` : `Sin exactos (${op.sinExactos})`}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base font-bold text-[#0058be]">{op.fallidas + op.sinExactos}</div>
                      <div className="text-[10px] text-[#424754]/60">búsquedas</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Segmentación por intención/categoría */}
        {porCategoria.length > 0 && (
          <section className="bg-white rounded-xl border border-[#c2c6d6]/40 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#1c1f26]">Demanda por intención / categoría</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {porCategoria.map((c) => (
                <div key={c.label} className="rounded-lg bg-[#f7f8ff] border border-[#c2c6d6]/40 p-3 flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1c1f26] truncate">{c.label}</div>
                    <div className="text-[11px] text-[#424754]/70 flex items-center gap-2 flex-wrap">
                      {c.fallidas > 0 ? (
                        <span className="text-red-600 font-semibold">{c.fallidas} fallidas</span>
                      ) : (
                        <span className="text-emerald-600">0 fallidas</span>
                      )}
                      {c.sinExactos > 0 && (
                        <span className="text-amber-700 font-semibold">· {c.sinExactos} sin exactos</span>
                      )}
                    </div>
                  </div>
                  <div className="text-lg font-bold text-[#0058be] pl-3">{c.total}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Tabla ranking de términos */}
        <section className="bg-white rounded-xl border border-[#c2c6d6]/40 overflow-hidden">
          <div className="p-4 border-b border-[#c2c6d6]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              {(
                [
                  { id: 'todas', label: 'Todas' },
                  { id: 'oportunidades', label: `Oportunidades (${resumen.oportunidades})` },
                  { id: 'fallidas', label: `Fallidas (${resumen.fallidas})` },
                  { id: 'sin_exactos', label: `Sin exactos (${resumen.sinExactos})` },
                  { id: 'exitosas', label: 'Exitosas' },
                ] as const
              ).map((est) => (
                <button
                  key={est.id}
                  onClick={() => setEstadoFiltro(est.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                    estadoFiltro === est.id
                      ? est.id === 'fallidas'
                        ? 'bg-red-600 text-white'
                        : est.id === 'sin_exactos' || est.id === 'oportunidades'
                          ? 'bg-amber-600 text-white'
                          : 'bg-[#2170e4] text-white'
                      : 'bg-[#f2f3fd] text-[#424754] hover:bg-[#e6e7f2]'
                  }`}
                >
                  {est.label}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={busquedaFiltro}
              onChange={(e) => setBusquedaFiltro(e.target.value)}
              placeholder="Filtrar término o categoría…"
              className="px-3 py-1.5 rounded-md border border-[#c2c6d6] text-xs outline-none focus:border-[#2170e4] w-full sm:w-64"
            />
          </div>

          {cargando ? (
            <div className="p-10 text-center text-xs text-[#424754]/60">Cargando búsquedas…</div>
          ) : rankingTerminos.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#424754]/60">
              No hay búsquedas registradas para este filtro todavía.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f2f3fd] text-[#424754]/80 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Término buscado</th>
                    <th className="px-4 py-3">Intención / Categoría</th>
                    <th className="px-4 py-3 text-right">Búsquedas</th>
                    <th className="px-4 py-3 text-right">Fallidas</th>
                    <th className="px-4 py-3">Calidad de match</th>
                    <th className="px-4 py-3 text-right">Prom. resultados</th>
                    <th className="px-4 py-3">Última vez</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#c2c6d6]/30">
                  {rankingTerminos.map((item) => (
                    <tr key={item.queryNorm} className="hover:bg-[#f7f8ff]">
                      <td className="px-4 py-3 font-semibold text-[#1c1f26]">{item.ejemplo}</td>
                      <td className="px-4 py-3">
                        {item.categoria ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#2170e4]/10 text-[#0058be] font-semibold text-[11px]">
                            {item.categoria}
                          </span>
                        ) : (
                          <span className="text-[#424754]/50">Sin clasificar</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#0058be]">{item.total}</td>
                      <td className="px-4 py-3 text-right">
                        {item.fallidas > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold text-[11px]">
                            {item.fallidas}
                          </span>
                        ) : (
                          <span className="text-[#424754]/40">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {item.calidadDominante === 'none' ? (
                          <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold text-[11px]">
                            Sin resultados
                          </span>
                        ) : item.calidadDominante === 'synonym_only' || item.calidadDominante === 'partial' ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">
                            Solo aproximados (0 exactos)
                          </span>
                        ) : item.calidadDominante === 'exact' ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[11px]">
                            Exacta
                          </span>
                        ) : (
                          <span className="text-[#424754]/45 text-[11px]">Sin detalle</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {item.promedioResultados}
                        {item.promedioExactos !== null && item.promedioResultados > 0 && (
                          <span className="text-[10px] text-[#424754]/60 ml-1">
                            ({item.promedioExactos} ex.)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[#424754]/70">{formatearFecha(item.ultimaFecha)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
