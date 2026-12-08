'use client';

import React, { createContext, useContext, useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { CLAVE_REABRIR_MODAL, getAuthCookie, deleteAuthCookie } from '@/lib/authCookies';
import { guardarCliente as guardarClienteBasico } from '@/lib/cliente';

export type DatosCliente = {
  nombre: string;
  telefono: string;
  direccion: string;
  email?: string;
};

type CustomerSessionContextType = {
  cliente: DatosCliente | null;
  guardarCliente: (datos: DatosCliente) => void;
  cerrarSesion: () => void;
  modalAbierto: boolean;
  setModalAbierto: (abierto: boolean) => void;
  // La plantilla trae su propio botón de cuenta dentro del encabezado: el flotante se oculta
  cuentaEnEncabezado: boolean;
  setCuentaEnEncabezado: (v: boolean) => void;
};

const CustomerSessionContext = createContext<CustomerSessionContextType | undefined>(undefined);

const CLAVE_CLIENTE_LOCAL = 'boga_cliente_datos';

export function CustomerSessionProvider({ children }: { children: React.ReactNode }) {
  const [cliente, setCliente] = useState<DatosCliente | null>(null);
  const [modalAbierto, setModalAbierto] = useState(false);
  // Cuántos botones de cuenta hay montados en el encabezado (el compartido monta uno de escritorio y otro de móvil).
  // Es un contador y no un sí/no: si uno se desmonta mientras el otro sigue, el botón flotante no debe reaparecer.
  const [botonesEnEncabezado, setBotonesEnEncabezado] = useState(0);
  const cuentaEnEncabezado = botonesEnEncabezado > 0;
  const setCuentaEnEncabezado = useCallback(
    (v: boolean) => setBotonesEnEncabezado((n) => Math.max(0, n + (v ? 1 : -1))),
    [],
  );

  // Cargar datos guardados del cliente
  useEffect(() => {
    try {
      const guardado = localStorage.getItem(CLAVE_CLIENTE_LOCAL);
      if (guardado) {
        setCliente(JSON.parse(guardado));
      }
    } catch {}

    const syncUsuario = (u: any) => {
      if (!u) return;
      const nombreCuenta = u.user_metadata?.boga_nombre || u.user_metadata?.full_name || u.user_metadata?.name || '';
      const emailGoogle = u.email || '';
      const phoneCuenta = u.user_metadata?.boga_telefono || u.user_metadata?.phone || u.phone || '';
      const dirCuenta = u.user_metadata?.boga_direccion || '';

      setCliente((prev) => {
        const nombreFinal = (prev?.nombre && prev.nombre !== 'Invitado') ? prev.nombre : (nombreCuenta || prev?.nombre || '');
        const nuevo: DatosCliente = {
          nombre: nombreFinal,
          telefono: prev?.telefono || phoneCuenta,
          direccion: prev?.direccion || dirCuenta,
          email: emailGoogle || prev?.email || '',
        };
        try {
          localStorage.setItem(CLAVE_CLIENTE_LOCAL, JSON.stringify(nuevo));
          if (nuevo.nombre && nuevo.telefono) guardarClienteBasico({ nombre: nuevo.nombre, telefono: nuevo.telefono });
        } catch {}
        return nuevo;
      });
    };

    // Sincronizar al montar
    supabase.auth.getSession().then(({ data }) => {
      syncUsuario(data?.session?.user);
    });

    // Sincronizar en tiempo real cuando cambia el estado de auth
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      syncUsuario(newSession?.user);
    });

    // Auto reabrir modal si venía de iniciar sesión con Google en esta tienda
    try {
      const debeReabrir = getAuthCookie(CLAVE_REABRIR_MODAL) === 'true' || localStorage.getItem(CLAVE_REABRIR_MODAL) === 'true';
      if (debeReabrir) {
        deleteAuthCookie(CLAVE_REABRIR_MODAL);
        localStorage.removeItem(CLAVE_REABRIR_MODAL);
        setModalAbierto(true);
      }
    } catch {}

    return () => subscription.unsubscribe();
  }, []);

  const guardarCliente = (datos: DatosCliente) => {
    setCliente(datos);
    try {
      localStorage.setItem(CLAVE_CLIENTE_LOCAL, JSON.stringify(datos));
      if (datos.nombre && datos.telefono) {
        guardarClienteBasico({ nombre: datos.nombre, telefono: datos.telefono });
      }
    } catch {}
    // Persistir también en la cuenta de Supabase para que no se pierda al recargar ni entre subdominios.
    supabase.auth.getSession().then(({ data }) => {
      if (data?.session?.user) {
        supabase.auth.updateUser({
          data: {
            boga_nombre: datos.nombre,
            boga_telefono: datos.telefono,
            boga_direccion: datos.direccion,
          },
        }).catch(() => {});
      }
    }).catch(() => {});
  };

  const cerrarSesion = () => {
    setCliente(null);
    try {
      localStorage.removeItem(CLAVE_CLIENTE_LOCAL);
      localStorage.removeItem(CLAVE_REABRIR_MODAL);
      deleteAuthCookie(CLAVE_REABRIR_MODAL);
    } catch {}
    supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  };

  return (
    <CustomerSessionContext.Provider
      value={{
        cliente,
        guardarCliente,
        cerrarSesion,
        modalAbierto,
        setModalAbierto,
        cuentaEnEncabezado,
        setCuentaEnEncabezado,
      }}
    >
      {children}
    </CustomerSessionContext.Provider>
  );
}

export function useCustomerSession() {
  const ctx = useContext(CustomerSessionContext);
  if (!ctx) {
    throw new Error('useCustomerSession debe usarse dentro de CustomerSessionProvider');
  }
  return ctx;
}
