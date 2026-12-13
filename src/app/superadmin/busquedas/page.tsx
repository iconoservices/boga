'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import SuperadminSidebarNav from '@/components/superadmin/SuperadminSidebarNav';
import { useEsSuperadmin } from '@/lib/superadmin';
import { supabase } from '@/lib/supabase';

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

type SearchStat = {
  queryNorm: string;
  ejemplo: string;
  total: number;
  fallidas: number;
  exitosas: number;
  promedioResultados: number;
  categoria: string | null;
  ultimaFecha: string;
};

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
  const [cargando, setCargando] = useState(true);
  const [tablaExiste, setTablaExiste] = useState(true);
  const [copiadoSql, setCopiadoSql] = useState(false);

  const [periodo, setPeriodo] = useState<'hoy' | 'semana' | 'mes' | 'todo'>('mes');
  const [estadoFiltro, setEstadoFiltro] = useState<'todas' | 'fallidas' | 'exitosas'>('todas');
  const [busquedaFiltro, setBusquedaFiltro] = useState('');

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    try {
      const { data, error } = await supabase
        .from('search_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(2000);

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

  const resumen = useMemo(() => {
    const total = logsPeriodo.length;
    const fallidas = logsPeriodo.filter((l) => l.results_count === 0).length;
    const exitosas = total - fallidas;
    const unicas = new Set(logsPeriodo.map((l) => l.query_norm)).size;
    const tasaExito = total > 0 ? Math.round((exitosas / total) * 100) : 0;
    return { total, fallidas, exitosas, unicas, tasaExito };
  }, [logsPeriodo]);

  const porCategoria = useMemo(() => {
    const map: Record<string, { label: string; total: number; fallidas: number }> = {};
    logsPeriodo.forEach((l) => {
      const key = l.categoria_detectada || 'Sin intención detectada';
      if (!map[key]) map[key] = { label: key, total: 0, fallidas: 0 };
      map[key].total++;
      if (l.results_count === 0) map[key].fallidas++;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [logsPeriodo]);

  const rankingTerminos = useMemo(() => {
    const filtrados = logsPeriodo.filter((l) => {
      if (estadoFiltro === 'fallidas' && l.results_count > 0) return false;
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

    const map: Record<string, SearchStat & { sumRes: number }> = {};
    filtrados.forEach((l) => {
      const k = l.query_norm || l.query_raw.toLowerCase();
      if (!map[k]) {
        map[k] = {
          queryNorm: k,
          ejemplo: l.query_raw,
          total: 0,
          fallidas: 0,
          exitosas: 0,
          promedioResultados: 0,
          categoria: l.categoria_detectada,
          ultimaFecha: l.created_at,
          sumRes: 0,
        };
      }
      map[k].total++;
      map[k].sumRes += l.results_count;
      if (l.results_count === 0) map[k].fallidas++;
      else map[k].exitosas++;
      if (new Date(l.created_at) > new Date(map[k].ultimaFecha)) {
        map[k].ultimaFecha = l.created_at;
        map[k].ejemplo = l.query_raw;
      }
      if (!map[k].categoria && l.categoria_detectada) {
        map[k].categoria = l.categoria_detectada;
      }
    });

    return Object.values(map)
      .map((s) => ({
        queryNorm: s.queryNorm,
        ejemplo: s.ejemplo,
        total: s.total,
        fallidas: s.fallidas,
        exitosas: s.exitosas,
        promedioResultados: s.total > 0 ? Math.round((s.sumRes / s.total) * 10) / 10 : 0,
        categoria: s.categoria,
        ultimaFecha: s.ultimaFecha,
      }))
      .sort((a, b) => b.total - a.total);
  }, [logsPeriodo, estadoFiltro, busquedaFiltro]);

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
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-[#c2c6d6]/40 p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#424754]/60 font-semibold">Total búsquedas</div>
            <div className="text-2xl font-bold text-[#0058be] mt-1">{resumen.total}</div>
            <div className="text-[11px] text-[#424754]/60 mt-1">{resumen.unicas} términos únicos</div>
          </div>
          <div className="bg-white rounded-xl border border-red-200 p-4">
            <div className="text-[11px] uppercase tracking-wider text-red-700/80 font-semibold">Fallidas (0 resultados)</div>
            <div className="text-2xl font-bold text-red-600 mt-1">{resumen.fallidas}</div>
            <div className="text-[11px] text-red-700/70 mt-1">Oportunidad de catálogo o sinónimos</div>
          </div>
          <div className="bg-white rounded-xl border border-emerald-200 p-4">
            <div className="text-[11px] uppercase tracking-wider text-emerald-700/80 font-semibold">Exitosas</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">{resumen.exitosas}</div>
            <div className="text-[11px] text-emerald-700/70 mt-1">Con al menos 1 resultado</div>
          </div>
          <div className="bg-white rounded-xl border border-[#c2c6d6]/40 p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#424754]/60 font-semibold">Tasa de éxito</div>
            <div className="text-2xl font-bold text-[#1c1f26] mt-1">{resumen.tasaExito}%</div>
            <div className="text-[11px] text-[#424754]/60 mt-1">Meta sugerida: &gt;85%</div>
          </div>
        </div>

        {/* Segmentación por intención/categoría */}
        {porCategoria.length > 0 && (
          <section className="bg-white rounded-xl border border-[#c2c6d6]/40 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#1c1f26]">Demanda por intención / categoría</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {porCategoria.map((c) => (
                <div key={c.label} className="rounded-lg bg-[#f7f8ff] border border-[#c2c6d6]/40 p-3 flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1c1f26] truncate">{c.label}</div>
                    <div className="text-[11px] text-[#424754]/70">
                      {c.fallidas > 0 ? (
                        <span className="text-red-600 font-semibold">{c.fallidas} fallidas</span>
                      ) : (
                        <span className="text-emerald-600">0 fallidas</span>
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
            <div className="flex items-center gap-2">
              {(['todas', 'fallidas', 'exitosas'] as const).map((est) => (
                <button
                  key={est}
                  onClick={() => setEstadoFiltro(est)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold capitalize transition-all ${
                    estadoFiltro === est
                      ? est === 'fallidas'
                        ? 'bg-red-600 text-white'
                        : 'bg-[#2170e4] text-white'
                      : 'bg-[#f2f3fd] text-[#424754] hover:bg-[#e6e7f2]'
                  }`}
                >
                  {est === 'fallidas' ? `Fallidas (${resumen.fallidas})` : est}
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
                      <td className="px-4 py-3 text-right font-mono">{item.promedioResultados}</td>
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
