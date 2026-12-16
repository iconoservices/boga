'use client';

// Sección de planes de /negocios. Cliente porque tiene el toggle mensual/anual.
// El resto de la landing (/negocios/page.tsx) sigue siendo Server Component.

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

import { CAPACIDADES_PLAN, MODULOS_VENTA, POR_DEFINIR, planIncluye } from '@/lib/planesNegocios';
import { PLANES_BASE, cargarPlanes, enOferta, precioVigente, type PlanComercial } from '@/lib/planesComerciales';
import { supabase } from '@/lib/supabase';

const REGISTRO = '/negocios/registro';

export default function NegociosPlanes() {
  const [anual, setAnual] = useState(false);
  const [detalle, setDetalle] = useState(false);
  const [elegido, setElegido] = useState<string | null>(null);
  const [planes, setPlanes] = useState<PlanComercial[]>(PLANES_BASE);

  useEffect(() => {
    cargarPlanes(supabase).then((r) => setPlanes(r.planes.filter((p) => p.activo)));
  }, []);

  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
  // Mostramos primero los planes disponibles para contratar hoy; los "pronto" no compiten por atención.
  const planesDisponibles = planes.filter((p) => !p.pronto);
  const planesVisibles = planesDisponibles.length > 0 ? planesDisponibles : planes;
  const idVisible = elegido ?? (planesVisibles.find((x) => x.recomendado) ?? planesVisibles[0])?.id;

  const [preciosMod, setPreciosMod] = useState<Record<string, string>>({});
  useEffect(() => {
    (async () => {
      type Fila = { clave: string; monto: number; periodo?: string | null; monto_anual?: number | null; monto_oferta?: number | null; oferta_hasta?: string | null };
      let res = await supabase.from('plan_precios').select('clave,monto,periodo,monto_anual,monto_oferta,oferta_hasta');
      if (res.error) res = (await supabase.from('plan_precios').select('clave,monto')) as unknown as typeof res;
      if (res.error || !res.data) return;
      const filas = res.data as unknown as Fila[];
      const hoyLocal = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
      const out: Record<string, string> = {};
      for (const f of filas) {
        const esAnual = f.periodo === 'anio' && f.monto_anual != null && Number(f.monto_anual) > 0;
        const oferta = f.monto_oferta != null && Number(f.monto_oferta) > 0 && (!f.oferta_hasta || f.oferta_hasta >= hoyLocal);
        const monto = esAnual ? Number(f.monto_anual) : Number(f.monto);
        const vigente = oferta ? Number(f.monto_oferta) : monto;
        if (vigente > 0) out[f.clave] = `S/ ${vigente.toLocaleString('es-PE', { maximumFractionDigits: 2 })} ${esAnual ? '/año' : '/mes'}`;
      }
      setPreciosMod(out);
    })();
  }, []);

  const CLAVE_MODULO: Record<string, string> = {
    dominio_propio: 'extra:dominio_propio',
    google: 'extra:google',
    loyverse: 'extra:loyverse',
    caja: 'operacion:ventas',
    inventario: 'operacion:inventario',
    market: 'mod:marketplace',
  };

  // Solo módulos listos para vender (sin "Próximamente" ni "enDesarrollo", ni "app" que ya viene incluida).
  const modulosOpcionales = MODULOS_VENTA
    .flatMap((g) => g.items)
    .filter((it) => !it.pronto && !it.enDesarrollo && it.id !== 'app');

  return (
    <section id="precios" className="scroll-mt-24 py-10 md:py-14 border-t border-surface-container-highest/60">
      <div className="text-center max-w-[540px] mx-auto mb-6">
        <h2 className="font-headline-md text-2xl md:text-3xl font-extrabold text-on-background">
          Planes simples, sin comisiones
        </h2>
        <p className="text-secondary text-sm md:text-base mt-2">
          Todos incluyen tu propia app (<span className="font-semibold text-on-background">tunegocio.bogahub.app</span>), QR y pedidos por WhatsApp.
        </p>
      </div>

      {/* Toggle mensual / anual */}
      <div className="flex justify-center mb-7">
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-surface-container border border-surface-container-highest">
          <button
            type="button"
            onClick={() => setAnual(false)}
            className={`px-4 py-1.5 rounded-full text-sm font-bold transition-colors ${
              !anual ? 'bg-surface-container-lowest text-on-background shadow-sm' : 'text-secondary hover:text-on-background'
            }`}
          >
            Mensual
          </button>
          <button
            type="button"
            onClick={() => setAnual(true)}
            className={`px-4 py-1.5 rounded-full text-sm font-bold transition-colors flex items-center gap-1.5 ${
              anual ? 'bg-surface-container-lowest text-on-background shadow-sm' : 'text-secondary hover:text-on-background'
            }`}
          >
            Anual
            <span className="text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded uppercase tracking-wide">
              2 meses gratis
            </span>
          </button>
        </div>
      </div>

      {/* Selector en móvil */}
      {planesVisibles.length > 1 && (
        <div role="tablist" aria-label="Planes" className="md:hidden flex gap-1 p-1 mb-4 rounded-full bg-surface-container border border-surface-container-highest">
          {planesVisibles.map((x) => (
            <button
              key={x.id}
              role="tab"
              aria-selected={x.id === idVisible}
              type="button"
              onClick={() => setElegido(x.id)}
              className={`flex-1 min-w-0 px-3 py-2 rounded-full text-[13px] font-bold truncate transition-colors ${
                x.id === idVisible ? 'bg-primary text-on-primary shadow-sm' : 'text-secondary'
              }`}
            >
              {x.nombre.split(' / ')[0]}
            </button>
          ))}
        </div>
      )}

      {/* Tarjetas de planes */}
      <div className={`grid grid-cols-1 gap-5 mx-auto ${
        planesVisibles.length === 2
          ? 'md:grid-cols-2 max-w-[780px]'
          : planesVisibles.length >= 4
            ? 'md:grid-cols-2 lg:grid-cols-4'
            : 'md:grid-cols-3'
      }`}>
        {planesVisibles.map((plan) => {
          const vigente = precioVigente(plan, hoy);
          const rebajado = enOferta(plan, hoy);
          const precio = anual ? vigente * 10 : vigente;
          const fmt = (n: number) => `S/ ${n.toLocaleString('es-PE', { maximumFractionDigits: 0 })}`;
          return (
            <div
              key={plan.id}
              className={`relative bg-surface-container-lowest rounded-2xl p-6 flex-col gap-3.5 min-w-0 ${
                plan.id === idVisible ? 'flex' : 'hidden md:flex'
              } ${
                plan.recomendado
                  ? 'border-2 border-primary shadow-[0_12px_32px_-12px_rgba(184,19,14,0.22)]'
                  : 'border border-surface-container-highest'
              }`}
            >
              {plan.recomendado && (
                <span className="absolute -top-3 right-5 text-[10px] font-bold text-on-primary bg-primary px-2.5 py-1 rounded-full uppercase tracking-wide shadow-sm">
                  Más popular
                </span>
              )}

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-primary text-[20px]">{plan.icono}</span>
                </div>
                <div>
                  <h3 className="font-headline-sm text-lg font-bold text-on-background leading-tight">{plan.nombre}</h3>
                  {plan.etiqueta && <p className="text-[11px] font-semibold text-secondary">{plan.etiqueta}</p>}
                </div>
              </div>

              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-headline-md text-4xl font-extrabold text-on-background">{fmt(precio)}</span>
                  <span className="text-secondary text-sm font-medium">{anual ? '/año' : '/mes'}</span>
                  {rebajado && (
                    <span className="ml-1 text-sm text-secondary line-through">
                      {fmt(anual ? plan.precio_mes * 10 : plan.precio_mes)}
                    </span>
                  )}
                </div>
                {rebajado && (
                  <p className="text-primary text-[11px] font-bold uppercase tracking-wide mt-0.5">
                    Oferta{plan.oferta_hasta ? ` hasta el ${plan.oferta_hasta.split('-').reverse().join('/')}` : ' de lanzamiento'}
                  </p>
                )}
                {anual && !rebajado && (
                  <p className="text-primary text-[11px] font-bold mt-0.5">
                    2 meses gratis (≈ {fmt((vigente * 10) / 12)}/mes)
                  </p>
                )}
              </div>

              {plan.limite_productos && (
                <p className="inline-flex items-center gap-1.5 self-start text-xs font-bold text-on-background bg-surface-container px-3 py-1 rounded-full">
                  <span className="material-symbols-outlined text-[15px] text-primary">inventory_2</span>
                  {plan.limite_productos}
                </p>
              )}

              <ul className="flex flex-col gap-2 my-1">
                {plan.caracteristicas.map((b) => (
                  <li key={b} className="flex items-start gap-2 text-[13px] leading-snug text-on-background/85">
                    <span className="material-symbols-outlined text-primary text-[18px] shrink-0">check_circle</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>

              <Link
                href={`${REGISTRO}?i=tienda&nivel=${plan.id}${anual ? '&plan=anual' : ''}`}
                className={`w-full mt-auto py-3 rounded-full font-bold text-sm text-center transition-all active:scale-95 ${
                  plan.recomendado
                    ? 'bg-primary text-on-primary hover:opacity-90 shadow-sm'
                    : 'border-[1.5px] border-primary text-primary hover:bg-primary/5'
                }`}
              >
                Empezar con {plan.nombre}
              </Link>
            </div>
          );
        })}
      </div>

      {/* Nota breve para catálogos grandes / multi-sede */}
      {planes.some((p) => p.pronto) && (
        <p className="text-center text-xs text-secondary mt-5">
          ¿Manejas más de 1 000 productos o varias sucursales?{' '}
          <Link href={REGISTRO} className="font-bold text-primary hover:underline">
            Cuéntanos tu caso y armamos tu plan
          </Link>.
        </p>
      )}

      {/* Comparación completa desplegable */}
      <div className="mt-6 text-center">
        <button
          type="button"
          onClick={() => setDetalle((v) => !v)}
          aria-expanded={detalle}
          className="inline-flex items-center gap-1 text-xs font-bold text-secondary hover:text-primary transition-colors"
        >
          {detalle ? 'Ocultar comparación detallada' : 'Ver comparación detallada'}
          <span className="material-symbols-outlined text-[18px]">{detalle ? 'expand_less' : 'expand_more'}</span>
        </button>
      </div>

      {detalle && (
        <div className="mt-4 bg-surface-container-lowest border border-surface-container-highest rounded-2xl overflow-x-auto max-w-[900px] mx-auto">
          <table className="w-full text-left text-sm min-w-[420px]">
            <thead>
              <tr className="bg-surface-container text-[11px] uppercase tracking-wide text-secondary">
                <th className="p-3 font-bold">Qué incluye</th>
                {planesVisibles.map((p) => <th key={p.id} className="p-3 font-bold text-center w-28">{p.nombre}</th>)}
              </tr>
            </thead>
            <tbody>
              {CAPACIDADES_PLAN.map((c) => (
                <tr key={c.texto} className="border-t border-surface-container-highest">
                  <td className="p-3 font-semibold text-on-background">{c.texto}</td>
                  {planesVisibles.map((p) => {
                    const nivel = (p.nivel ?? 'app_google') as 'carta' | 'app' | 'app_google';
                    const esLimite = c.texto === 'Límite de productos en el catálogo';
                    return (
                      <td key={p.id} className="p-3 text-center">
                        {!planIncluye(nivel, c.desde)
                          ? <span className="text-secondary/40">—</span>
                          : esLimite && p.limite_productos
                            ? <span className="text-xs font-bold text-on-background">{p.limite_productos}</span>
                            : c.valor?.[nivel] && !esLimite
                              ? <span className="text-xs font-bold text-on-background">{c.valor[nivel]}</span>
                              : <span className="material-symbols-outlined text-primary text-[20px]">check_circle</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Extras opcionales compactos (solo los listos para vender) */}
      {modulosOpcionales.length > 0 && (
        <div className="mt-10 max-w-[900px] mx-auto">
          <div className="text-center mb-4">
            <h3 className="font-headline-sm text-base font-bold text-on-background">Extras opcionales cuando crezcas</h3>
            <p className="text-secondary text-xs mt-0.5">Se activan desde tu panel en cualquier momento.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {modulosOpcionales.map((it) => {
              const precioTexto = preciosMod[CLAVE_MODULO[it.id] ?? ''] ?? (it.precio === POR_DEFINIR ? 'Incluido en lanzamiento' : `${it.precio}${it.unidad ?? ' /mes'}`);
              return (
                <div key={it.id} className="bg-surface-container-lowest border border-surface-container-highest rounded-xl p-4 flex items-start gap-3">
                  <div className="w-9 h-9 shrink-0 rounded-lg bg-primary/10 flex items-center justify-center">
                    <span className="material-symbols-outlined text-primary text-[18px]">{it.icon}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-bold text-sm text-on-background">{it.nombre}</h4>
                      <span className="text-xs font-bold text-primary shrink-0">{precioTexto}</span>
                    </div>
                    <p className="text-secondary text-xs leading-snug mt-1">{it.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
