'use client';

// Pide nombre y celular al cliente justo antes de mandar su pedido por WhatsApp.
// Opcionalmente (pedirEntrega) también pregunta delivery o recojo, y la dirección.
//
// Si el cliente ya tiene datos guardados (en su perfil o de un pedido anterior), los precarga
// en un resumen compacto con botones para editar o cambiar ubicación, evitando volver a escribir todo.

import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { guardarCliente, leerCliente, normalizarCelular, type DatosCliente } from '@/lib/cliente';
import { supabase } from '@/lib/supabase';

export type DatosClienteConEntrega = DatosCliente & { entrega?: 'delivery' | 'recojo'; direccion?: string };

type Opts = {
  color?: string;
  titulo?: string;
  /** Además de nombre y celular, pregunta delivery/recojo y la dirección (como en el resto de plantillas). */
  pedirEntrega?: boolean;
  /** 'ambos' (por defecto) deja elegir; 'delivery'/'recojo' fuerza esa sola opción y esconde el selector. */
  entregaDisponible?: 'delivery' | 'recojo' | 'ambos';
};

function Ventana({ color, titulo, pedirEntrega, entregaDisponible = 'ambos', onListo }: Opts & { onListo: (d: DatosClienteConEntrega | null) => void }) {
  const previo = leerCliente();
  const [nombre, setNombre] = useState(previo?.nombre ?? '');
  const [celular, setCelular] = useState(previo?.telefono ?? '');
  const [entrega, setEntrega] = useState<'delivery' | 'recojo'>(entregaDisponible === 'recojo' ? 'recojo' : 'delivery');
  const [direccion, setDireccion] = useState(previo?.direccion ?? '');
  const [ubicando, setUbicando] = useState(false);
  const [ubicMsg, setUbicMsg] = useState('');
  const [intento, setIntento] = useState(false);

  const tieneDatosBaseInicial = Boolean(previo?.nombre?.trim() && normalizarCelular(previo?.telefono ?? ''));
  const [editandoDatos, setEditandoDatos] = useState(!tieneDatosBaseInicial);
  const [editandoDireccion, setEditandoDireccion] = useState(!previo?.direccion?.trim());

  // Completa automáticamente desde la cuenta iniciada (Supabase) si faltaba algún dato en localStorage
  useEffect(() => {
    let vivo = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!vivo || !data?.user) return;
      const meta = data.user.user_metadata || {};
      const nombrePerfil = String(meta.boga_nombre || meta.name || meta.full_name || '').trim();
      const telPerfil = String(meta.boga_telefono || meta.phone || data.user.phone || '').trim();
      const dirPerfil = String(meta.boga_direccion || '').trim();

      setNombre((prev) => prev.trim() ? prev : nombrePerfil);
      setCelular((prev) => prev.trim() ? prev : telPerfil);
      setDireccion((prev) => prev.trim() ? prev : dirPerfil);

      const finalNombre = (previo?.nombre || nombrePerfil).trim();
      const finalTel = normalizarCelular(previo?.telefono || telPerfil);
      const finalDir = (previo?.direccion || dirPerfil).trim();

      if (finalNombre && finalTel) setEditandoDatos(false);
      if (finalDir) setEditandoDireccion(false);
    }).catch(() => {});
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tel = normalizarCelular(celular);
  const faltaNombre = !nombre.trim();
  const faltaDireccion = pedirEntrega && entrega === 'delivery' && !direccion.trim();

  const usarUbicacion = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setEditandoDireccion(true);
      setUbicMsg('Tu navegador no permite ubicarte. Escribe tu dirección.');
      return;
    }
    setUbicando(true);
    setUbicMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const enlace = `https://maps.google.com/?q=${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`;
        setDireccion((d) => {
          const base = d.replace(/\s*·?\s*📍\s*https:\/\/maps\.google\.com\/\?q=\S+/g, '').trim();
          return (base ? `${base} · ` : '') + `📍 ${enlace}`;
        });
        setEditandoDireccion(true);
        setUbicMsg(`Ubicación agregada (precisión ~${Math.round(pos.coords.accuracy)} m). Puedes sumar una referencia.`);
        setUbicando(false);
      },
      (err) => {
        setEditandoDireccion(true);
        setUbicMsg(err.code === 1 ? 'No diste permiso de ubicación. Escribe tu dirección.' : 'No pudimos obtener tu ubicación. Escribe tu dirección.');
        setUbicando(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  const confirmar = () => {
    setIntento(true);
    if (faltaNombre || !tel) {
      setEditandoDatos(true);
      return;
    }
    if (faltaDireccion) {
      setEditandoDireccion(true);
      return;
    }
    const datos: DatosClienteConEntrega = {
      nombre: nombre.trim(),
      telefono: tel,
    };
    if (pedirEntrega) {
      datos.entrega = entrega;
      datos.direccion = entrega === 'delivery' ? direccion.trim() : undefined;
    }
    guardarCliente({
      nombre: datos.nombre,
      telefono: datos.telefono,
      direccion: direccion.trim() || undefined,
    });
    onListo(datos);
  };

  const campo = 'w-full border border-gray-300 rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-900 bg-white focus:outline-none focus:border-gray-500';
  const acento = color ?? '#111827';

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 100000, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
      onClick={() => onListo(null)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:m-4 flex flex-col gap-3 max-h-[90vh] overflow-y-auto"
        style={{ fontFamily: 'system-ui, sans-serif' }}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold text-gray-900 truncate">{titulo ?? 'Antes de enviar tu pedido'}</h3>
          <button type="button" aria-label="Cerrar" onClick={() => onListo(null)} className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 font-bold shrink-0 cursor-pointer">✕</button>
        </div>

        {/* Datos del cliente: resumen si ya los tiene guardados, o inputs si está editando */}
        {!editandoDatos && nombre.trim() && tel ? (
          <div className="rounded-2xl bg-gray-50 border border-gray-200 px-3.5 py-3 flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Tus datos</p>
              <p className="text-sm font-extrabold text-gray-900 truncate mt-0.5">{nombre.trim()}</p>
              <p className="text-xs font-semibold text-gray-600 mt-0.5">📱 {tel}</p>
            </div>
            <button
              type="button"
              onClick={() => setEditandoDatos(true)}
              className="text-xs font-bold px-3 py-1.5 rounded-full bg-white border border-gray-200 text-gray-700 hover:bg-gray-100 active:scale-95 transition shrink-0 cursor-pointer"
            >
              Editar
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <p className="text-xs text-gray-500 font-medium">Para que el negocio te reconozca y te avise cuando tu pedido esté listo.</p>
            <label className="text-[11px] font-bold text-gray-500 uppercase">Tu nombre
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="¿A nombre de quién va el pedido?" className={`${campo} mt-1`} autoFocus />
            </label>
            {intento && faltaNombre && <p className="text-xs font-semibold text-red-600 -mt-1">Escribe tu nombre.</p>}

            <label className="text-[11px] font-bold text-gray-500 uppercase">Tu celular
              <input
                value={celular}
                onChange={(e) => setCelular(e.target.value)}
                type="tel"
                inputMode="numeric"
                placeholder="9XX XXX XXX"
                className={`${campo} mt-1`}
              />
            </label>
            {intento && !tel && <p className="text-xs font-semibold text-red-600 -mt-1">Escribe un celular de 9 dígitos que empiece con 9.</p>}
          </div>
        )}

        {pedirEntrega && (
          <>
            {entregaDisponible === 'ambos' && (
              <div className="flex gap-2">
                {(['delivery', 'recojo'] as const).map((op) => (
                  <button
                    key={op}
                    type="button"
                    onClick={() => setEntrega(op)}
                    className="flex-1 py-2.5 rounded-xl text-xs font-bold uppercase border transition-all cursor-pointer"
                    style={{
                      background: entrega === op ? acento : '#fff',
                      color: entrega === op ? '#fff' : '#374151',
                      borderColor: entrega === op ? 'transparent' : '#d1d5db',
                    }}
                  >
                    {op === 'delivery' ? 'Delivery' : 'Recojo en tienda'}
                  </button>
                ))}
              </div>
            )}

            {entrega === 'delivery' && (
              !editandoDireccion && direccion.trim() ? (
                <div className="rounded-2xl bg-gray-50 border border-gray-200 px-3.5 py-3 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Dirección de entrega</p>
                      <p className="text-xs font-semibold text-gray-800 break-words mt-0.5 leading-snug">{direccion.trim()}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setEditandoDireccion(true)}
                      className="inline-flex items-center gap-1 rounded-full bg-white border border-gray-200 px-3 py-1 text-[11px] font-bold text-gray-700 hover:bg-gray-100 active:scale-95 transition cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[14px]">edit_location_alt</span>
                      Cambiar dirección
                    </button>
                    <button
                      type="button"
                      onClick={usarUbicacion}
                      disabled={ubicando}
                      className="inline-flex items-center gap-1 rounded-full bg-white border border-gray-200 px-3 py-1 text-[11px] font-bold text-gray-700 hover:bg-gray-100 active:scale-95 transition disabled:opacity-60 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[14px]">my_location</span>
                      {ubicando ? 'Ubicándote…' : 'Nueva ubicación'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold text-gray-500 uppercase">Dirección de entrega
                    <input value={direccion} onChange={(e) => setDireccion(e.target.value)} placeholder="Calle, número, referencia" className={`${campo} mt-1`} />
                  </label>
                  {intento && faltaDireccion && <p className="text-xs font-semibold text-red-600">Escribe tu dirección de entrega.</p>}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={usarUbicacion}
                      disabled={ubicando}
                      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold active:scale-95 transition-all disabled:opacity-60 border-gray-300 text-gray-700 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">my_location</span>
                      {ubicando ? 'Ubicándote…' : 'Usar mi ubicación'}
                    </button>
                    {direccion.trim() && (
                      <button
                        type="button"
                        onClick={() => { setDireccion(''); setUbicMsg(''); }}
                        className="text-xs font-semibold text-gray-400 hover:text-gray-600 cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                  {ubicMsg && <p className="text-xs text-gray-500 leading-snug">{ubicMsg}</p>}
                </div>
              )
            )}
          </>
        )}

        <button
          type="button"
          onClick={confirmar}
          className="w-full py-3.5 rounded-full text-white font-extrabold text-base mt-1 active:scale-[0.99] cursor-pointer shadow-sm"
          style={{ background: acento }}
        >
          Continuar por WhatsApp
        </button>
      </div>
    </div>
  );
}

export function pedirDatosCliente(opts: Opts = {}): Promise<DatosClienteConEntrega | null> {
  return new Promise((resolve) => {
    const cont = document.createElement('div');
    document.body.appendChild(cont);
    const root = createRoot(cont);
    const cerrar = (d: DatosClienteConEntrega | null) => {
      resolve(d);
      // se desmonta después de este ciclo para no cortar el clic que la cerró
      setTimeout(() => { root.unmount(); cont.remove(); }, 0);
    };
    root.render(<Ventana {...opts} onListo={cerrar} />);
  });
}
