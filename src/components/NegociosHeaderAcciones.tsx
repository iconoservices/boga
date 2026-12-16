'use client';

// Acciones del header de /negocios: enlace a BogaHub y estado de sesión (perfil si ya inició sesión, o Iniciar sesión).

import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

export default function NegociosHeaderAcciones() {
  const { user, loading } = useAuth();

  const avatar = user?.user_metadata?.avatar_url || user?.user_metadata?.picture;
  const nombreRaw =
    user?.user_metadata?.name ||
    user?.user_metadata?.full_name ||
    (user?.email ? user.email.split('@')[0] : '');
  const primerNombre = nombreRaw ? String(nombreRaw).trim().split(' ')[0] : '';

  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 font-label-md text-label-md text-secondary hover:text-primary px-2.5 sm:px-3 py-1.5 rounded-full border border-surface-container-highest bg-surface-container-lowest hover:border-primary/40 transition-colors"
        title="Ir al directorio BogaHub"
      >
        <span className="material-symbols-outlined text-[16px]">storefront</span>
        <span className="hidden sm:inline">Ir a BogaHub</span>
        <span className="sm:hidden">BogaHub</span>
      </Link>

      {!loading && user ? (
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-surface-container border border-surface-container-highest hover:border-primary/40 text-on-background transition-colors"
          title="Ir a mi panel de negocio"
        >
          {avatar ? (
            <img src={avatar} alt="" className="w-6 h-6 rounded-full object-cover border border-surface-container-highest shrink-0" />
          ) : (
            <span className="material-symbols-outlined text-[20px] text-primary">account_circle</span>
          )}
          <span className="font-label-md text-label-md font-bold max-w-[96px] truncate">
            {primerNombre || 'Mi perfil'}
          </span>
        </Link>
      ) : !loading ? (
        <Link
          href="/login?redirect=/admin"
          className="hidden sm:inline-block font-label-md text-label-md text-secondary hover:text-primary transition-colors"
        >
          Iniciar sesión
        </Link>
      ) : null}

      <Link
        href="/negocios/registro"
        className="font-label-md text-label-md px-3.5 sm:px-4 py-2 rounded-full bg-primary text-on-primary font-bold hover:opacity-90 transition-opacity shadow-sm shrink-0"
      >
        Crear tienda
      </Link>
    </div>
  );
}
