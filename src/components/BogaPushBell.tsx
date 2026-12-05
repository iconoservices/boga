'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  hayClave,
  pushDisponible,
  sigueTienda,
  seguirTienda,
  dejarDeSeguir,
  resincronizar,
  motivoError,
  esIOS,
  enModoApp,
} from '@/lib/push';
import { CANAL_BOGA } from '@/lib/pushLimites';
import { supabase } from '@/lib/supabase';

type Novedad = {
  id: string;
  titulo: string;
  subtitulo?: string;
  href: string;
};

/**
 * Campana de BogaHub: abre un panel con el estado de las notificaciones push
 * (activar / desactivar directamente) y las novedades recientes de la plataforma.
 */
export default function BogaPushBell({ className, iconClass }: { className: string; iconClass: string }) {
  const [estado, setEstado] = useState<'sin-soporte' | 'apagado' | 'activo' | 'ios' | 'trabajando'>('sin-soporte');
  const [abierto, setAbierto] = useState(false);
  const [novedades, setNovedades] = useState<Novedad[]>([]);
  const [cargandoNov, setCargandoNov] = useState(false);

  useEffect(() => {
    let vivo = true;
    (async () => {
      if (!hayClave()) return;
      if (esIOS() && !enModoApp()) {
        if (vivo) setEstado('ios');
        return;
      }
      if (!pushDisponible()) return;
      const sigue = await sigueTienda(CANAL_BOGA);
      if (sigue) resincronizar(CANAL_BOGA);
      if (vivo) setEstado(sigue ? 'activo' : 'apagado');
    })();
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (!abierto || novedades.length > 0) return;
    setCargandoNov(true);
    const hoy = new Date().toISOString().slice(0, 10);
    supabase
      .from('events')
      .select('id,titulo,lugar,dia,mes')
      .eq('status', 'activo')
      .or(`fecha.is.null,fecha.gte.${hoy}`)
      .order('fecha', { ascending: true, nullsFirst: false })
      .limit(4)
      .then(({ data }) => {
        const items: Novedad[] = (data ?? []).map((e: any) => ({
          id: `ev-${e.id}`,
          titulo: e.titulo,
          subtitulo: [e.dia && e.mes ? `${e.dia} ${e.mes}` : '', e.lugar].filter(Boolean).join(' · '),
          href: '/eventos',
        }));
        setNovedades(items);
        setCargandoNov(false);
      });
  }, [abierto, novedades.length]);

  const togglePush = async () => {
    if (estado === 'sin-soporte' || estado === 'trabajando') return;
    if (estado === 'ios') {
      alert('Para recibir los avisos de BogaHub en iPhone, primero instala la app en tu pantalla de inicio (Compartir → Agregar a Inicio) y actívalos desde ahí.');
      return;
    }
    if (estado === 'activo') {
      setEstado('trabajando');
      await dejarDeSeguir(CANAL_BOGA);
      setEstado('apagado');
      return;
    }
    setEstado('trabajando');
    const r = await seguirTienda(CANAL_BOGA);
    if (r === 'ok') {
      setEstado('activo');
    } else {
      setEstado('apagado');
      if (r === 'denegado') {
        alert('Los avisos están bloqueados en este navegador. Puedes permitirlos en los ajustes del sitio.');
      } else {
        alert('No se pudieron activar los avisos. Motivo: ' + motivoError());
      }
    }
  };

  const activo = estado === 'activo';

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        className={className}
        aria-label="Notificaciones de BogaHub"
        title="Notificaciones de BogaHub"
      >
        <span
          className={`material-symbols-outlined ${iconClass} ${activo ? 'text-primary' : ''}`}
          style={{ fontVariationSettings: `'FILL' ${activo ? 1 : 0}` }}
        >
          notifications
        </span>
      </button>

      {abierto && (
        <div
          className="fixed inset-0 z-[75] bg-black/30 flex items-start justify-end p-3 pt-16 sm:p-5 sm:pt-16"
          onClick={() => setAbierto(false)}
        >
          <div
            role="dialog"
            aria-label="Notificaciones"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] bg-surface-container-lowest border border-surface-container-high rounded-2xl shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-4 py-3 border-b border-surface-container-high flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-primary">notifications</span>
                <h3 className="font-headline-sm font-bold text-on-surface text-sm">Notificaciones</h3>
              </div>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                aria-label="Cerrar"
                className="w-7 h-7 rounded-full hover:bg-surface-container-high flex items-center justify-center text-secondary cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {/* Estado de notificaciones push + botón activar/desactivar */}
            <div className="px-4 py-3 bg-surface-container-low border-b border-surface-container-high flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-on-surface">
                  Avisos en este dispositivo:{' '}
                  <span className={activo ? 'text-emerald-600' : 'text-secondary'}>
                    {estado === 'trabajando'
                      ? 'Actualizando...'
                      : activo
                      ? 'Activados'
                      : estado === 'sin-soporte'
                      ? 'No disponible'
                      : 'Desactivados'}
                  </span>
                </p>
                <p className="text-[11px] text-secondary truncate">
                  Eventos, sorteos, trabajos y novedades
                </p>
              </div>
              {estado !== 'sin-soporte' && (
                <button
                  type="button"
                  onClick={togglePush}
                  disabled={estado === 'trabajando'}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors disabled:opacity-60 ${
                    activo
                      ? 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest'
                      : 'bg-primary text-white hover:opacity-95'
                  }`}
                >
                  {activo ? 'Desactivar' : 'Activar'}
                </button>
              )}
            </div>

            {/* Lista de novedades recientes */}
            <div className="p-3 max-h-[320px] overflow-y-auto flex flex-col gap-1.5">
              {cargandoNov ? (
                <p className="text-xs text-secondary text-center py-6">Cargando novedades...</p>
              ) : novedades.length === 0 ? (
                <p className="text-xs text-secondary text-center py-6">
                  No hay notificaciones nuevas por ahora.
                </p>
              ) : (
                novedades.map((n) => (
                  <Link
                    key={n.id}
                    href={n.href}
                    onClick={() => setAbierto(false)}
                    className="p-2.5 rounded-xl hover:bg-surface-container-low transition-colors flex items-start gap-2.5"
                  >
                    <span className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[16px]">campaign</span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-on-surface leading-snug line-clamp-2">{n.titulo}</p>
                      {n.subtitulo && (
                        <p className="text-[11px] text-secondary mt-0.5 truncate">{n.subtitulo}</p>
                      )}
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
