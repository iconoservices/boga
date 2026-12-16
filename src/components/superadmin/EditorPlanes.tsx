'use client';

// Editor de planes / paquetes comerciales y módulos (tipo plugins) en Cobros → Precios.
// - Permite crear nuevos planes (+ Nuevo plan), editar precio mensual, precio en oferta (antes/ahora)
//   y precio anual opcional, además de marcar qué módulos incluye cada paquete.
// - Permite crear nuevos módulos (+ Nuevo módulo) en tarjetitas con nombre, icono, descripción y precios.

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { PLANES_BASE, cargarPlanes, precioVigente, type PlanComercial } from '@/lib/planesComerciales';
import { MODULOS_VENTA } from '@/lib/planesNegocios';

const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const CLAVE_NIVEL: Record<string, string> = { carta: 'alcance:carta', app: 'alcance:app', app_google: 'alcance:app_google' };
const PLANES_FIJOS = new Set(['carta', 'app', 'app_google', 'multisede']);

const ICONOS_OPCIONES = [
  { id: 'storefront', label: 'Tienda' },
  { id: 'install_mobile', label: 'App móvil' },
  { id: 'shopping_bag', label: 'Catálogo' },
  { id: 'account_tree', label: 'Multi-sede' },
  { id: 'rocket_launch', label: 'Despegue' },
  { id: 'workspace_premium', label: 'Premium' },
  { id: 'extension', label: 'Módulo / Plugin' },
  { id: 'language', label: 'Dominio web' },
  { id: 'travel_explore', label: 'Market / Visibilidad' },
  { id: 'notifications_active', label: 'Notificaciones' },
  { id: 'sync_alt', label: 'Sincronización' },
  { id: 'point_of_sale', label: 'Caja / POS' },
  { id: 'inventory_2', label: 'Inventario' },
];

const CLAVE_MODULO_BASE: Record<string, string> = {
  dominio_propio: 'extra:dominio_propio',
  google: 'extra:google',
  loyverse: 'extra:loyverse',
  caja: 'operacion:ventas',
  inventario: 'operacion:inventario',
  market: 'mod:marketplace',
};

type ModuloEditable = {
  id: string;
  clave: string;
  nombre: string;
  descripcion: string;
  icono: string;
  precio_mes: string;
  precio_anual: string;
  visible: boolean;
  esBase: boolean;
};

const modulosBaseIniciales = (): ModuloEditable[] =>
  MODULOS_VENTA.flatMap((g) => g.items)
    .filter((m) => m.id !== 'app')
    .map((m) => ({
      id: m.id,
      clave: CLAVE_MODULO_BASE[m.id] ?? `modulo:${m.id}`,
      nombre: m.nombre,
      descripcion: m.body,
      icono: m.icon,
      precio_mes: m.precio.startsWith('S/') ? m.precio.replace(/[^\d.]/g, '') : '',
      precio_anual: '',
      visible: !m.pronto && !m.enDesarrollo,
      esBase: true,
    }));

export default function EditorPlanes({
  hoy, flexOk, onGuardado, onPlanes,
}: {
  hoy: string;
  /** ¿Existen ya las columnas de oferta de plan_precios? (SQL «Cobros flexibles») */
  flexOk: boolean;
  onGuardado: () => void;
  onPlanes?: (planes: PlanComercial[]) => void;
}) {
  const [planes, setPlanes] = useState<PlanComercial[]>(PLANES_BASE);
  const [deDb, setDeDb] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');

  // Módulos (plugins) editables y creables
  const [modulos, setModulos] = useState<ModuloEditable[]>(modulosBaseIniciales);
  const [guardandoMod, setGuardandoMod] = useState(false);
  const [msgMod, setMsgMod] = useState('');
  const [vistaAnualDefault, setVistaAnualDefault] = useState(false);

  const cargar = useCallback(async () => {
    const [r, resAnual] = await Promise.all([
      cargarPlanes(supabase),
      supabase.from('plan_precios').select('clave,monto,monto_oferta,ayuda').like('clave', 'plan_anual:%'),
    ]);
    type FilaAnual = { clave: string; monto: number; monto_oferta?: number | null; ayuda?: string | null };
    const extrasAnual = Object.fromEntries(
      ((resAnual.data ?? []) as unknown as FilaAnual[]).map((f) => [f.clave.replace('plan_anual:', ''), f])
    );
    const merged = r.planes.map((p) => {
      const ex = extrasAnual[p.id];
      if (!ex) return p;
      let mods = p.modulos_incluidos ?? [];
      if (mods.length === 0 && ex.ayuda) {
        try { const parsed = JSON.parse(ex.ayuda); if (Array.isArray(parsed)) mods = parsed.map(String); } catch {}
      }
      return {
        ...p,
        precio_anual: p.precio_anual ?? (Number(ex.monto) > 0 ? Number(ex.monto) : null),
        precio_anual_oferta: p.precio_anual_oferta ?? (ex.monto_oferta != null && Number(ex.monto_oferta) > 0 ? Number(ex.monto_oferta) : null),
        modulos_incluidos: mods,
      };
    });
    setPlanes(merged);
    setDeDb(r.deDb);
    onPlanes?.(merged);
  }, [onPlanes]);

  const cargarModulos = useCallback(async () => {
    const { data, error } = await supabase.from('plan_precios').select('clave,monto,monto_anual,nombre,ayuda,por');
    if (error || !data) return;
    type FilaMod = { clave: string; monto: number; monto_anual?: number | null; nombre?: string | null; ayuda?: string | null; por?: string | null };
    const filas = data as unknown as FilaMod[];
    const porClave = Object.fromEntries(filas.map((f) => [f.clave, f]));
    if (porClave['config:vista_anual_default']) {
      setVistaAnualDefault(Number(porClave['config:vista_anual_default'].monto) === 1);
    }

    const base = modulosBaseIniciales().map((m) => {
      const f = porClave[m.clave];
      if (!f) return m;
      return {
        ...m,
        nombre: f.nombre?.trim() || m.nombre,
        descripcion: f.ayuda?.trim() || m.descripcion,
        icono: f.por && f.por !== 'oculto' ? f.por : m.icono,
        precio_mes: f.monto > 0 ? String(f.monto) : m.precio_mes,
        precio_anual: f.monto_anual != null && Number(f.monto_anual) > 0 ? String(f.monto_anual) : '',
        visible: f.por === 'oculto' ? false : m.visible,
      };
    });

    const extrasDb: ModuloEditable[] = filas
      .filter((f) => f.clave.startsWith('modulo:'))
      .map((f) => ({
        id: f.clave.replace('modulo:', ''),
        clave: f.clave,
        nombre: f.nombre?.trim() || 'Módulo',
        descripcion: f.ayuda?.trim() || '',
        icono: f.por && f.por !== 'oculto' ? f.por : 'extension',
        precio_mes: f.monto > 0 ? String(f.monto) : '',
        precio_anual: f.monto_anual != null && Number(f.monto_anual) > 0 ? String(f.monto_anual) : '',
        visible: f.por !== 'oculto',
        esBase: false,
      }));

    setModulos([...base, ...extrasDb]);
  }, []);

  useEffect(() => {
    cargar();
    cargarModulos();
  }, [cargar, cargarModulos]);

  const cambiar = (id: string, c: Partial<PlanComercial>) => {
    setPlanes((l) => {
      const sig = l.map((p) => (p.id === id ? { ...p, ...c } : p));
      onPlanes?.(sig);
      return sig;
    });
  };

  // Solo uno puede ser el «Recomendado».
  const marcarRecomendado = (id: string, si: boolean) => {
    setPlanes((l) => {
      const sig = l.map((p) => ({ ...p, recomendado: si && p.id === id }));
      onPlanes?.(sig);
      return sig;
    });
  };

  const toggleModuloEnPlan = (planId: string, moduloId: string) => {
    setPlanes((l) => {
      const sig = l.map((p) => {
        if (p.id !== planId) return p;
        const actuales = p.modulos_incluidos ?? [];
        const existe = actuales.includes(moduloId);
        return {
          ...p,
          modulos_incluidos: existe ? actuales.filter((m) => m !== moduloId) : [...actuales, moduloId],
        };
      });
      onPlanes?.(sig);
      return sig;
    });
  };

  const cambiarVistaDefault = async (anual: boolean) => {
    setVistaAnualDefault(anual);
    await supabase.from('plan_precios').upsert(
      { clave: 'config:vista_anual_default', monto: anual ? 1 : 0, updated_at: new Date().toISOString() },
      { onConflict: 'clave' }
    );
  };

  const agregarPlan = () => {
    const id = `plan_${Date.now().toString(36)}`;
    const nuevo: PlanComercial = {
      id,
      orden: planes.length + 1,
      nombre: 'Nuevo plan',
      etiqueta: 'Paquete personalizado',
      icono: 'rocket_launch',
      descripcion: '',
      caracteristicas: ['Catálogo online y pedidos por WhatsApp', 'Tu dirección propia: tunegocio.bogahub.app'],
      precio_mes: 0,
      precio_anual: null,
      precio_anual_oferta: null,
      precio_oferta: null,
      oferta_hasta: null,
      recomendado: false,
      activo: true,
      limite_productos: 'Hasta 200 productos',
      max_productos: 200,
      pronto: false,
      nivel: null,
      modulos_incluidos: [],
    };
    setPlanes((l) => {
      const sig = [...l, nuevo];
      onPlanes?.(sig);
      return sig;
    });
  };

  const eliminarPlan = async (id: string) => {
    setPlanes((l) => {
      const sig = l.filter((p) => p.id !== id);
      onPlanes?.(sig);
      return sig;
    });
    await supabase.from('planes_comerciales').delete().eq('id', id);
  };

  const guardar = async () => {
    setGuardando(true);
    setMensaje('');
    const ahora = new Date().toISOString();
    const filas = planes.map((p, idx) => ({
      id: p.id,
      orden: p.orden || idx + 1,
      nombre: p.nombre.trim() || p.id,
      etiqueta: p.etiqueta.trim() || null,
      icono: p.icono,
      descripcion: p.descripcion.trim() || null,
      caracteristicas: p.caracteristicas.map((c) => c.trim()).filter(Boolean),
      precio_mes: Math.max(0, p.precio_mes || 0),
      precio_anual: p.precio_anual != null && p.precio_anual > 0 ? p.precio_anual : null,
      precio_anual_oferta: p.precio_anual_oferta != null && p.precio_anual_oferta > 0 ? p.precio_anual_oferta : null,
      precio_oferta: p.precio_oferta != null && p.precio_oferta > 0 ? p.precio_oferta : null,
      oferta_hasta: (p.precio_oferta != null && p.precio_oferta > 0) || (p.precio_anual_oferta != null && p.precio_anual_oferta > 0) ? (p.oferta_hasta || null) : null,
      recomendado: p.recomendado,
      activo: p.activo,
      limite_productos: p.limite_productos.trim() || null,
      max_productos: p.max_productos != null && p.max_productos > 0 ? Math.round(p.max_productos) : null,
      pronto: p.pronto,
      nivel: p.nivel,
      modulos_incluidos: p.modulos_incluidos ?? [],
      updated_at: ahora,
    }));

    let { error } = await supabase.from('planes_comerciales').upsert(filas, { onConflict: 'id' });

    // Si aún no corrieron las columnas nuevas (precio_anual / precio_anual_oferta / modulos_incluidos), reintentar sin ellas; esos datos también se guardan en plan_precios.
    if (error && /precio_anual|precio_anual_oferta|modulos_incluidos|column/i.test(error.message)) {
      const filasCompat = filas.map(({ precio_anual: _pa, precio_anual_oferta: _pao, modulos_incluidos: _mi, ...rest }) => rest);
      const retry = await supabase.from('planes_comerciales').upsert(filasCompat, { onConflict: 'id' });
      error = retry.error;
    }

    if (error) {
      setGuardando(false);
      setMensaje(`No se pudo guardar: ${error.message} (¿corriste el SQL «Planes comerciales»?)`);
      return;
    }

    const carta = planes.find((p) => p.nivel === 'carta');
    const baseNormal = carta?.precio_mes ?? 0;
    const baseVigente = carta ? precioVigente(carta, hoy) : 0;
    const pasos = planes.filter((p) => p.nivel).map((p) => {
      const esCarta = p.nivel === 'carta';
      const conOferta = p.precio_oferta != null && p.precio_oferta > 0;
      return {
        clave: CLAVE_NIVEL[p.nivel as string],
        monto: esCarta ? p.precio_mes : Math.max(0, p.precio_mes - baseNormal),
        ...(flexOk ? {
          monto_oferta: conOferta ? (esCarta ? p.precio_oferta : Math.max(0, (p.precio_oferta as number) - baseVigente)) : null,
          oferta_hasta: conOferta && p.oferta_hasta ? p.oferta_hasta : null,
        } : {}),
        updated_at: ahora,
      };
    });
    const filasAnuales = planes.map((p) => ({
      clave: `plan_anual:${p.id}`,
      monto: p.precio_anual != null && p.precio_anual > 0 ? p.precio_anual : 0,
      ...(flexOk ? {
        monto_oferta: p.precio_anual_oferta != null && p.precio_anual_oferta > 0 ? p.precio_anual_oferta : null,
        ayuda: JSON.stringify(p.modulos_incluidos ?? []),
      } : {}),
      updated_at: ahora,
    }));
    const { error: e2 } = await supabase.from('plan_precios').upsert([...pasos, ...filasAnuales], { onConflict: 'clave' });
    setGuardando(false);
    if (e2) {
      setMensaje(`Los planes se guardaron, pero no se pudieron actualizar los cobros: ${e2.message}`);
    } else {
      setMensaje('Planes guardados. Ya se ven en /negocios (mensual, anual y ofertas) y los cobros se actualizaron.');
    }
    if (!e2) { onGuardado(); cargar(); }
  };

  const agregarModulo = () => {
    const id = `mod_${Date.now().toString(36)}`;
    setModulos((l) => [
      ...l,
      {
        id,
        clave: `modulo:${id}`,
        nombre: 'Nuevo módulo',
        descripcion: 'Describe qué activa este módulo en la tienda.',
        icono: 'extension',
        precio_mes: '29',
        precio_anual: '',
        visible: true,
        esBase: false,
      },
    ]);
  };

  const cambiarModulo = (id: string, c: Partial<ModuloEditable>) => {
    setModulos((l) => l.map((m) => (m.id === id ? { ...m, ...c } : m)));
  };

  const eliminarModulo = async (m: ModuloEditable) => {
    setModulos((l) => l.filter((x) => x.id !== m.id));
    if (!m.esBase) {
      await supabase.from('plan_precios').delete().eq('clave', m.clave);
    }
  };

  const guardarModulos = async () => {
    setGuardandoMod(true);
    setMsgMod('');
    const ahora = new Date().toISOString();
    const filas = modulos.map((m) => ({
      clave: m.clave,
      nombre: m.nombre.trim() || m.id,
      ayuda: m.descripcion.trim() || null,
      monto: Math.max(0, Number(m.precio_mes) || 0),
      ...(flexOk ? {
        monto_anual: Number(m.precio_anual) > 0 ? Number(m.precio_anual) : null,
        por: m.visible ? m.icono : 'oculto',
      } : {}),
      updated_at: ahora,
    }));
    const { error } = await supabase.from('plan_precios').upsert(filas, { onConflict: 'clave' });
    setGuardandoMod(false);
    if (error) {
      setMsgMod(`No se pudieron guardar los módulos: ${error.message}`);
    } else {
      setMsgMod('Módulos guardados. Ya aparecen como opciones en /negocios y en los paquetes.');
      onGuardado();
      cargarModulos();
    }
  };

  const campo = 'w-full bg-white border border-[#ecedf7] rounded-md px-3 py-2 text-xs font-bold outline-none focus:border-[#0058be]';

  return (
    <div className="flex flex-col gap-6">
      {/* PLANES / PAQUETES */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-bold text-[#545f73]">
            Edita precios, ofertas, precio anual y qué módulos incluye cada paquete.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-0.5 rounded-md bg-[#f2f3fd] border border-[#c2c6d6]">
              <span className="text-[10px] font-bold text-[#545f73] px-2">Mostrar primero:</span>
              <button
                type="button"
                onClick={() => cambiarVistaDefault(false)}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors ${
                  !vistaAnualDefault ? 'bg-[#0058be] text-white' : 'text-[#424754] hover:text-[#0058be]'
                }`}
              >
                Mensual
              </button>
              <button
                type="button"
                onClick={() => cambiarVistaDefault(true)}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors ${
                  vistaAnualDefault ? 'bg-[#0058be] text-white' : 'text-[#424754] hover:text-[#0058be]'
                }`}
              >
                Anual
              </button>
            </div>
            <button
              type="button"
              onClick={agregarPlan}
              className="px-3 py-2 rounded-md border border-[#0058be] text-[#0058be] font-bold text-xs hover:bg-[#f2f3fd] transition-colors"
            >
              + Nuevo plan / paquete
            </button>
          </div>
        </div>

        {!deDb && (
          <p className="text-[11px] font-semibold text-[#5c4a00] bg-[#fff8e1] border border-[#f5c518]/50 rounded-md px-3 py-2">
            Falta correr el SQL «Planes comerciales» de <code>supabase_setup.sql</code> en Supabase. Mientras tanto se muestran los planes de ejemplo y no se pueden guardar cambios.
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {planes.map((p) => {
            const vigente = precioVigente(p, hoy);
            const esFijo = PLANES_FIJOS.has(p.id);
            return (
              <div key={p.id} className={`flex flex-col gap-3 rounded-lg p-3 border ${p.recomendado ? 'border-[#0058be] bg-[#f5f8ff]' : 'border-[#c2c6d6] bg-[#f9f9ff]'} ${p.activo ? '' : 'opacity-60'}`}>
                <div className="flex items-center gap-2">
                  <select
                    value={p.icono}
                    onChange={(e) => cambiar(p.id, { icono: e.target.value })}
                    aria-label="Icono del plan"
                    className="bg-white border border-[#ecedf7] rounded-md px-1.5 py-1.5 text-[11px] font-bold text-[#0058be] outline-none"
                  >
                    {ICONOS_OPCIONES.map((ic) => (
                      <option key={ic.id} value={ic.id}>{ic.label}</option>
                    ))}
                  </select>
                  <input value={p.nombre} onChange={(e) => cambiar(p.id, { nombre: e.target.value })} className={`${campo} !text-sm !font-black`} aria-label="Nombre del plan" />
                  {!esFijo && (
                    <button
                      type="button"
                      onClick={() => eliminarPlan(p.id)}
                      title="Eliminar plan"
                      className="text-[#727785] hover:text-red-600 p-1"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  )}
                </div>

                {p.recomendado && (
                  <span className="self-start text-[9px] font-black uppercase tracking-wider bg-[#0058be] text-white rounded-full px-2 py-0.5">
                    Recomendado
                  </span>
                )}

                <label className="text-[10px] font-bold text-[#545f73]">Etiqueta (frase corta sobre el plan)
                  <input value={p.etiqueta} onChange={(e) => cambiar(p.id, { etiqueta: e.target.value })} className={`${campo} mt-1`} />
                </label>

                {/* Precios: mensual + oferta (antes/ahora) + anual */}
                <div className="bg-white border border-[#ecedf7] rounded-md p-2.5 flex flex-col gap-2">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[10px] font-bold text-[#545f73]">Precio normal (S/ mes)
                      <input type="number" min={0} step="1" inputMode="decimal" value={p.precio_mes || ''} onChange={(e) => cambiar(p.id, { precio_mes: Number(e.target.value) || 0 })} placeholder="0" className={`${campo} mt-1 !text-base`} />
                    </label>
                    <label className="text-[10px] font-bold text-[#b8130e]">En oferta (S/ ahora)
                      <input
                        type="number"
                        min={0}
                        step="1"
                        inputMode="decimal"
                        value={p.precio_oferta ?? ''}
                        onChange={(e) => cambiar(p.id, { precio_oferta: e.target.value === '' ? null : Number(e.target.value) })}
                        placeholder="Ej. 29"
                        className={`${campo} mt-1 !text-sm`}
                      />
                    </label>
                  </div>

                  {p.precio_oferta != null && p.precio_oferta > 0 && (
                    <div className="flex items-center justify-between gap-2 text-[10px] bg-amber-50 border border-amber-200 rounded px-2 py-1">
                      <span className="font-bold text-amber-800">
                        Antes <span className="line-through">{soles(p.precio_mes)}</span> → Ahora {soles(vigente)}
                      </span>
                      <input
                        type="date"
                        value={p.oferta_hasta ?? ''}
                        onChange={(e) => cambiar(p.id, { oferta_hasta: e.target.value || null })}
                        title="Válido hasta (opcional)"
                        className="bg-white border border-amber-200 rounded px-1.5 py-0.5 text-[10px] font-bold"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#ecedf7]">
                    <label className="text-[10px] font-bold text-[#545f73]">Anual normal (S/ año)
                      <input
                        type="number"
                        min={0}
                        step="1"
                        inputMode="decimal"
                        value={p.precio_anual ?? ''}
                        onChange={(e) => cambiar(p.id, { precio_anual: e.target.value === '' ? null : Number(e.target.value) })}
                        placeholder={vigente > 0 ? `Auto: ${vigente * 10}` : 'Ej. 500'}
                        className={`${campo} mt-1 !text-sm`}
                      />
                    </label>
                    <label className="text-[10px] font-bold text-[#b8130e]">Oferta anual (S/ año)
                      <input
                        type="number"
                        min={0}
                        step="1"
                        inputMode="decimal"
                        value={p.precio_anual_oferta ?? ''}
                        onChange={(e) => cambiar(p.id, { precio_anual_oferta: e.target.value === '' ? null : Number(e.target.value) })}
                        placeholder="Ej. 290"
                        className={`${campo} mt-1 !text-sm`}
                      />
                    </label>
                  </div>

                  {p.precio_anual_oferta != null && p.precio_anual_oferta > 0 && (
                    <div className="flex items-center justify-between gap-2 text-[10px] bg-amber-50 border border-amber-200 rounded px-2 py-1">
                      <span className="font-bold text-amber-800">
                        Anual: antes <span className="line-through">{soles(p.precio_anual && p.precio_anual > 0 ? p.precio_anual : p.precio_mes * 12)}</span> → Ahora {soles(p.precio_anual_oferta)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-[1fr_90px] gap-2">
                  <label className="text-[10px] font-bold text-[#545f73]">Cómo se lee el límite
                    <input value={p.limite_productos} onChange={(e) => cambiar(p.id, { limite_productos: e.target.value })} placeholder="Ej. Hasta 100 productos" className={`${campo} mt-1`} />
                  </label>
                  <label className="text-[10px] font-bold text-[#545f73]" title="Tope real en la base de datos. Vacío = sin tope.">Máximo (n.º)
                    <input type="number" min={0} step="1" value={p.max_productos ?? ''} onChange={(e) => cambiar(p.id, { max_productos: e.target.value === '' ? null : Number(e.target.value) })} placeholder="Sin tope" className={`${campo} mt-1`} />
                  </label>
                </div>

                {/* Módulos incluidos en el paquete (estilo Odoo) */}
                <div className="bg-white border border-[#ecedf7] rounded-md p-2.5">
                  <p className="text-[10px] font-bold text-[#545f73] mb-1.5">Módulos incluidos en este paquete</p>
                  <div className="flex flex-wrap gap-1.5">
                    {modulos.map((m) => {
                      const incluido = (p.modulos_incluidos ?? []).includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => toggleModuloEnPlan(p.id, m.id)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border transition-colors ${
                            incluido
                              ? 'bg-[#0058be] text-white border-[#0058be]'
                              : 'bg-[#f8fafc] text-[#424754] border-[#ecedf7] hover:border-[#0058be]'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[12px]">{incluido ? 'check' : 'add'}</span>
                          {m.nombre}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="text-[10px] font-bold text-[#545f73]">Qué incluye (una línea por cada punto)
                  <textarea
                    rows={4}
                    value={p.caracteristicas.join('\n')}
                    onChange={(e) => cambiar(p.id, { caracteristicas: e.target.value.split('\n') })}
                    className={`${campo} mt-1 resize-y font-semibold`}
                  />
                </label>

                <div className="flex flex-col gap-1.5 pt-1 border-t border-[#ecedf7]">
                  <label className="flex items-center gap-2 text-[11px] font-bold text-[#424754] cursor-pointer">
                    <input type="checkbox" checked={p.recomendado} onChange={(e) => marcarRecomendado(p.id, e.target.checked)} className="accent-[#0058be]" /> Marcar como «Recomendado»
                  </label>
                  <label className="flex items-center gap-2 text-[11px] font-bold text-[#424754] cursor-pointer">
                    <input type="checkbox" checked={p.pronto} onChange={(e) => cambiar(p.id, { pronto: e.target.checked })} className="accent-[#0058be]" /> Próximamente (aún no se puede contratar)
                  </label>
                  <label className="flex items-center gap-2 text-[11px] font-bold text-[#424754] cursor-pointer">
                    <input type="checkbox" checked={p.activo} onChange={(e) => cambiar(p.id, { activo: e.target.checked })} className="accent-[#0058be]" /> Mostrar en /negocios
                  </label>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button onClick={guardar} disabled={guardando || !deDb} className="px-4 py-2.5 bg-[#0058be] text-white rounded-md font-bold text-xs hover:bg-[#004395] disabled:opacity-50">
            {guardando ? 'Guardando…' : 'Guardar planes'}
          </button>
          <a href="/negocios#precios" target="_blank" rel="noreferrer" className="text-xs font-bold text-[#0058be] underline">Ver cómo queda en /negocios</a>
          {mensaje && <p className="text-[11px] font-semibold text-[#424754]">{mensaje}</p>}
        </div>
      </div>

      {/* MÓDULOS / PLUGINS (TARJETITAS TIPO ODOO) */}
      <div className="border-t border-[#ecedf7] pt-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-black text-[#424754] uppercase tracking-widest">Módulos / Plugins (tarjetitas independientes)</p>
            <p className="text-[11px] text-[#727785] font-semibold mt-0.5">
              Crea módulos nuevos o edita los existentes. Puedes asignarlos a un paquete arriba o venderlos como extras en /negocios.
            </p>
          </div>
          <button
            type="button"
            onClick={agregarModulo}
            className="px-3 py-2 rounded-md border border-[#0058be] text-[#0058be] font-bold text-xs hover:bg-[#f2f3fd] transition-colors"
          >
            + Nuevo módulo
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {modulos.map((m) => (
            <div key={m.id} className={`bg-white border border-[#c2c6d6] rounded-lg p-3 flex flex-col gap-2.5 ${m.visible ? '' : 'opacity-60'}`}>
              <div className="flex items-center gap-2">
                <select
                  value={m.icono}
                  onChange={(e) => cambiarModulo(m.id, { icono: e.target.value })}
                  aria-label="Icono del módulo"
                  className="bg-[#f8fafc] border border-[#ecedf7] rounded-md px-1.5 py-1.5 text-[11px] font-bold text-[#0058be] outline-none"
                >
                  {ICONOS_OPCIONES.map((ic) => (
                    <option key={ic.id} value={ic.id}>{ic.label}</option>
                  ))}
                </select>
                <input
                  value={m.nombre}
                  onChange={(e) => cambiarModulo(m.id, { nombre: e.target.value })}
                  className={`${campo} !text-xs !font-black`}
                  aria-label="Nombre del módulo"
                />
                {!m.esBase && (
                  <button
                    type="button"
                    onClick={() => eliminarModulo(m)}
                    title="Eliminar módulo"
                    className="text-[#727785] hover:text-red-600 p-1"
                  >
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                )}
              </div>

              <label className="text-[10px] font-bold text-[#545f73]">Descripción corta
                <input
                  value={m.descripcion}
                  onChange={(e) => cambiarModulo(m.id, { descripcion: e.target.value })}
                  className={`${campo} mt-1 font-semibold`}
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px] font-bold text-[#545f73]">Precio mensual (S/)
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={m.precio_mes}
                    onChange={(e) => cambiarModulo(m.id, { precio_mes: e.target.value })}
                    placeholder="0 = incluido"
                    className={`${campo} mt-1`}
                  />
                </label>
                <label className="text-[10px] font-bold text-[#545f73]">Precio anual (S/, opc.)
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={m.precio_anual}
                    onChange={(e) => cambiarModulo(m.id, { precio_anual: e.target.value })}
                    placeholder="Opcional"
                    className={`${campo} mt-1`}
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-[11px] font-bold text-[#424754] cursor-pointer pt-1 border-t border-[#ecedf7]">
                <input
                  type="checkbox"
                  checked={m.visible}
                  onChange={(e) => cambiarModulo(m.id, { visible: e.target.checked })}
                  className="accent-[#0058be]"
                />
                Mostrar como extra en /negocios
              </label>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button onClick={guardarModulos} disabled={guardandoMod} className="px-4 py-2.5 bg-[#0058be] text-white rounded-md font-bold text-xs hover:bg-[#004395] disabled:opacity-50">
            {guardandoMod ? 'Guardando módulos…' : 'Guardar módulos'}
          </button>
          {msgMod && <p className="text-[11px] font-semibold text-[#424754]">{msgMod}</p>}
        </div>
      </div>
    </div>
  );
}
