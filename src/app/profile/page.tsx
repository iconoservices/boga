'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { guardarCliente as guardarClienteBasico } from '@/lib/cliente';
import { useEsSuperadmin } from '@/lib/superadmin';
import PasswordInput from '@/components/PasswordInput';
import PedidosPanel from '@/components/PedidosPanel';
import AvisosBogaSwitch from '@/components/AvisosBogaSwitch';
import CerrarOtrasSesiones from '@/components/CerrarOtrasSesiones';

// Placeholder mientras se resuelve la sesión / mientras redirige a /login.
// El contenido real de la página sale de la cuenta autenticada, no de esto.
const EMPTY_USER = {
  name: '',
  email: '',
  phone: '',
  address: '',
  avatar: '',
  isMerchant: false,
  merchantStoreName: '',
  joinedDate: '',
};

export default function ProfilePage() {
  const router = useRouter();
  const { user: authUser, loading: authLoading, signOut } = useAuth();
  const [user, setUser] = useState(EMPTY_USER);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ name: user.name, phone: user.phone, address: user.address });
  const [activeSection, setActiveSection] = useState<'perfil' | 'ajustes' | 'favoritos'>('perfil');
  // Enlaces directos: /profile?seccion=favoritos o /profile?seccion=ajustes
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get('seccion');
    if (s === 'ajustes' || s === 'favoritos' || s === 'pedidos') {
      setActiveSection(s === 'pedidos' ? 'favoritos' : s as any);
    }
  }, []);
  const [darkMode, setDarkMode] = useState(false);

  // Cambiar contraseña: la sesion ya esta autenticada, asi que Supabase no
  // pide la clave actual para updateUser — no hace falta el flujo de "te
  // mandamos un correo" que sí necesita quien no puede entrar.
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);

  // Boga Network
  const [networkStoreName, setNetworkStoreName] = useState<string>('');
  const [hasNetworkStore, setHasNetworkStore] = useState(false);

  // Acceso como Repartidor (solo visible si la cuenta está registrada o tiene token activo en este equipo)
  const [repartidorAcceso, setRepartidorAcceso] = useState<{ nombre: string; storeSlug: string | null; token: string | null } | null>(null);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    if (newPassword.length < 6) { setPasswordError('La contraseña tiene que tener al menos 6 caracteres.'); return; }
    if (newPassword !== confirmPassword) { setPasswordError('Las contraseñas no coinciden.'); return; }
    setIsSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setIsSavingPassword(false);
    if (error) { setPasswordError(error.message); return; }
    setPasswordSaved(true);
    setNewPassword('');
    setConfirmPassword('');
    setTimeout(() => { setShowPasswordModal(false); setPasswordSaved(false); }, 1800);
  };

  // Sin sesión real no hay perfil que mostrar — a /login. Cada cuenta ve
  // sus propios datos, no un "Carlos Mejía" fijo para cualquiera que entre.
  useEffect(() => {
    if (authLoading) return;
    if (!authUser) {
      router.replace('/login');
      return;
    }
    let localDatos: { nombre?: string; telefono?: string; direccion?: string } | null = null;
    try {
      const raw = localStorage.getItem('boga_cliente_datos');
      if (raw) localDatos = JSON.parse(raw);
    } catch {}

    const base = {
      name: authUser.user_metadata?.boga_nombre || localDatos?.nombre || authUser.user_metadata?.name || authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'Usuario',
      email: authUser.email || '',
      phone: authUser.user_metadata?.boga_telefono || localDatos?.telefono || authUser.user_metadata?.phone || authUser.phone || '',
      address: authUser.user_metadata?.boga_direccion || localDatos?.direccion || '',
      avatar: authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || '',
      joinedDate: authUser.created_at
        ? new Date(authUser.created_at).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })
        : '',
    };
    setUser({ ...base, isMerchant: false, merchantStoreName: '' });

    // ¿Esta cuenta ya tiene tienda(s)? (stores.user_id la referencia). Antes
    // usaba maybeSingle(), que rompe en silencio si hay MAS de una tienda con
    // el mismo dueño (ej. superadmin con varias) — nunca marcaba isMerchant.
    supabase.from('stores').select('name').eq('user_id', authUser.id)
      .then(({ data }) => {
        if (data && data.length > 0) {
          const nombre = data.length === 1 ? data[0].name : `${data[0].name} y ${data.length - 1} más`;
          setUser((u) => ({ ...u, isMerchant: true, merchantStoreName: nombre }));
        }
      });

    // ¿Esta cuenta tiene tienda(s) de revendedor en Boga Network?
    if (authUser.email) {
      supabase
        .from('store_requests')
        .select('business_name')
        .eq('email', authUser.email)
        .eq('interest', 'revendedor')
        .order('created_at', { ascending: false })
        .then(({ data }) => {
          if (data && data.length > 0 && data[0].business_name) {
            setHasNetworkStore(true);
            const nombre = data.length === 1 ? data[0].business_name : `${data[0].business_name} y ${data.length - 1} más`;
            setNetworkStoreName(nombre);
          }
        });
    }

    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem(`boga_revendedor_draft_${authUser.id}`) || localStorage.getItem('boga_revendedor_draft') : null;
      if (raw) {
        const p = JSON.parse(raw);
        if (p.nombreTienda) {
          setHasNetworkStore(true);
          setNetworkStoreName((prev) => prev || p.nombreTienda);
        }
      }
    } catch {}

    // Verificar si la cuenta está registrada como repartidor activo (o tiene token guardado localmente)
    supabase.auth.getSession().then(async ({ data }) => {
      const accessToken = data.session?.access_token;
      if (accessToken) {
        try {
          const res = await fetch('/api/repartidores/mio', {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          if (res.ok) {
            const info = await res.json();
            if (info?.activo && info.token) {
              setRepartidorAcceso({ nombre: info.nombre || 'Repartidor', storeSlug: info.storeSlug ?? null, token: info.token });
              return;
            }
          }
        } catch {}
      }
      try {
        const tokLocal = localStorage.getItem('boga_chofer_token');
        if (tokLocal) {
          const res2 = await fetch(`/api/transporte/chofer?t=${encodeURIComponent(tokLocal)}`);
          if (res2.ok) {
            const info2 = await res2.json();
            if (info2?.chofer?.nombre) {
              setRepartidorAcceso({
                nombre: info2.chofer.nombre,
                storeSlug: info2.repartidorDe?.tienda ?? null,
                token: tokLocal,
              });
            }
          }
        }
      } catch {}
    });
  }, [authLoading, authUser, router]);

  const initials = (user.name || '?').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  const { esSuperadmin: isSuperadmin } = useEsSuperadmin();

  const handleSave = () => {
    setUser(prev => ({ ...prev, ...editForm }));
    setIsEditing(false);
    try {
      localStorage.setItem('boga_cliente_datos', JSON.stringify({
        nombre: editForm.name.trim(),
        telefono: editForm.phone.trim(),
        direccion: editForm.address.trim(),
        email: user.email,
      }));
      if (editForm.name.trim() && editForm.phone.trim()) {
        guardarClienteBasico({ nombre: editForm.name.trim(), telefono: editForm.phone.trim() });
      }
    } catch {}
    supabase.auth.updateUser({
      data: {
        boga_nombre: editForm.name.trim(),
        boga_telefono: editForm.phone.trim(),
        boga_direccion: editForm.address.trim(),
      },
    }).catch(() => {});
  };

  if (authLoading || !authUser) {
    return (
      <>
        <AppHeader />
        <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-12 flex items-center justify-center text-secondary text-sm">
          {authLoading ? 'Cargando tu perfil…' : 'Redirigiendo a inicio de sesión…'}
        </main>
      </>
    );
  }

  const navTabs: { key: typeof activeSection; label: string; icon: string }[] = [
    { key: 'perfil', label: 'Mi Perfil', icon: 'person' },
    { key: 'favoritos', label: 'Favoritos', icon: 'favorite' },
    { key: 'ajustes', label: 'Ajustes', icon: 'settings' },
  ];

  return (
    <>
      <AppHeader />

      <main className="max-w-5xl mx-auto px-0 lg:px-8 pt-0 lg:pt-6 pb-28 lg:pb-16">
        <div className="flex flex-col lg:grid lg:grid-cols-12 lg:gap-8 items-start">

          {/* Columna Izquierda: Cabecera de perfil y Navegación */}
          <div className="w-full lg:col-span-4 flex flex-col lg:gap-4 lg:sticky lg:top-24">
            {/* Cabecera del usuario: libre de borde a borde en móvil, tarjeta en escritorio */}
            <div className="bg-white px-4 pt-4 pb-3.5 border-b border-surface-container-high lg:border-0 lg:bg-gradient-to-r lg:from-on-surface lg:to-inverse-surface lg:rounded-2xl lg:p-5 flex items-center gap-3.5 lg:shadow-md">
              <div className="w-14 h-14 lg:w-12 lg:h-12 rounded-full bg-gradient-to-r from-primary to-primary-container flex items-center justify-center shrink-0 ring-2 ring-primary/15 lg:ring-0 lg:shadow-md overflow-hidden">
                {user.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="font-bold text-lg text-white">{initials}</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-secondary/70 lg:text-white/50 text-[10px] uppercase tracking-wider font-bold">Bienvenido 👋</p>
                <h1 className="font-black lg:font-bold text-[17px] lg:text-base text-on-surface lg:text-white leading-tight truncate mt-0.5">{user.name}</h1>
                <p className="text-secondary lg:text-white/50 text-xs lg:text-[11px] mt-0.5 truncate">
                  {user.email}
                </p>
                {user.joinedDate && (
                  <p className="text-secondary/60 lg:text-white/35 text-[11px] lg:text-[10px] mt-0.5 truncate">
                    Miembro desde {user.joinedDate}
                  </p>
                )}
              </div>
            </div>

            {/* Selector: barra de pestañas nativa en móvil · píldoras laterales en escritorio */}
            <div className="grid grid-cols-3 bg-white border-b border-surface-container-high px-2 lg:flex lg:flex-col lg:gap-1.5 lg:bg-surface-container lg:p-1.5 lg:rounded-2xl lg:border lg:border-surface-container-highest lg:shadow-inner">
              {navTabs.map(tab => {
                const active = activeSection === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setActiveSection(tab.key)}
                    className={`relative py-3 lg:py-2.5 px-2 lg:px-3.5 lg:rounded-xl font-bold text-xs flex items-center justify-center lg:justify-start gap-1.5 lg:gap-2 transition-all active:scale-95 cursor-pointer ${
                      active
                        ? 'text-primary lg:bg-primary lg:text-white lg:shadow-sm'
                        : 'text-secondary/80 hover:text-on-surface lg:hover:bg-surface-container-high'
                    }`}
                  >
                    <span
                      className="material-symbols-outlined text-[18px]"
                      style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
                    >
                      {tab.icon}
                    </span>
                    <span>{tab.label}</span>
                    {active && (
                      <span className="lg:hidden absolute bottom-0 inset-x-4 h-[2.5px] rounded-full bg-primary" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Columna Derecha: Accesos Directos de Gestión y Contenido */}
          <div className="w-full lg:col-span-8 flex flex-col lg:gap-5">
            {/* Accesos de Gestión: lista limpia sin tarjetas en móvil, grilla en escritorio */}
            <div className="flex flex-col lg:gap-2">
              <div className="px-4 pt-3.5 pb-1.5 lg:px-1 lg:pt-0 lg:pb-0 bg-surface-container-low/60 lg:bg-transparent">
                <span className="text-[10px] font-extrabold text-secondary/70 uppercase tracking-wider">
                  Accesos y Espacios de Gestión
                </span>
              </div>

              <div className="bg-white border-y border-surface-container-high divide-y divide-surface-container-low lg:bg-transparent lg:border-0 lg:divide-y-0 lg:grid lg:grid-cols-3 lg:gap-3">
                {/* Superadmin */}
                {isSuperadmin && (
                  <Link
                    href="/superadmin"
                    className="px-4 py-3 lg:p-3.5 bg-white hover:bg-slate-50/80 lg:border lg:border-slate-200/90 lg:rounded-2xl lg:shadow-2xs lg:hover:shadow-md transition-all flex items-center justify-between gap-3 group active:bg-surface-container-low"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 lg:w-10 lg:h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                        <span className="material-symbols-outlined text-[19px] lg:text-[20px]">admin_panel_settings</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] lg:text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block leading-none">Panel General</span>
                        <span className="text-[13px] lg:text-xs font-extrabold text-slate-900 truncate block mt-0.5">Super Admin</span>
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition text-[18px] shrink-0">chevron_right</span>
                  </Link>
                )}

                {/* Tienda propia */}
                {user.isMerchant ? (
                  <Link
                    href="/admin"
                    className="px-4 py-3 lg:p-3.5 bg-white hover:bg-red-50/40 lg:border lg:border-red-200/80 lg:rounded-2xl lg:shadow-2xs lg:hover:shadow-md transition-all flex items-center justify-between gap-3 group active:bg-surface-container-low"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 lg:w-10 lg:h-10 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                        <span className="material-symbols-outlined text-[19px] lg:text-[20px]">storefront</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] lg:text-[9px] font-extrabold text-red-600 uppercase tracking-wider block leading-none">Tu Negocio</span>
                        <span className="text-[13px] lg:text-xs font-extrabold text-slate-900 truncate block mt-0.5">{user.merchantStoreName}</span>
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-slate-400 group-hover:text-red-600 group-hover:translate-x-0.5 transition text-[18px] shrink-0">chevron_right</span>
                  </Link>
                ) : (
                  <Link
                    href="/negocios"
                    className="px-4 py-3 lg:p-3.5 bg-white lg:bg-gradient-to-r lg:from-red-50 lg:to-orange-50/50 hover:bg-red-50/50 lg:border lg:border-red-200/70 lg:rounded-2xl lg:shadow-2xs transition-all flex items-center justify-between gap-3 group active:bg-surface-container-low"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 lg:w-10 lg:h-10 rounded-xl bg-red-600/10 text-red-600 flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[19px] lg:text-[20px]">add_business</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] lg:text-[9px] font-extrabold text-red-600 uppercase tracking-wider block leading-none">¿Tienes un negocio?</span>
                        <span className="text-[13px] lg:text-xs font-extrabold text-slate-900 truncate block mt-0.5">Crear carta digital</span>
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-red-400 group-hover:text-red-600 group-hover:translate-x-0.5 transition text-[18px] shrink-0">chevron_right</span>
                  </Link>
                )}

                {/* Boga Network · Tienda de Reventa */}
                {hasNetworkStore ? (
                  <Link
                    href="/network/panel"
                    className="px-4 py-3 lg:p-3.5 bg-white hover:bg-emerald-50/40 lg:border lg:border-emerald-200/80 lg:rounded-2xl lg:shadow-2xs lg:hover:shadow-md transition-all flex items-center justify-between gap-3 group active:bg-surface-container-low"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 lg:w-10 lg:h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                        <span className="material-symbols-outlined text-[19px] lg:text-[20px]">payments</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] lg:text-[9px] font-extrabold text-emerald-700 uppercase tracking-wider block leading-none">Boga Network</span>
                        <span className="text-[13px] lg:text-xs font-extrabold text-slate-900 truncate block mt-0.5">{networkStoreName || 'Mis Tiendas'}</span>
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-slate-400 group-hover:text-emerald-700 group-hover:translate-x-0.5 transition text-[18px] shrink-0">chevron_right</span>
                  </Link>
                ) : (
                  <Link
                    href="/network"
                    className="px-4 py-3 lg:p-3.5 bg-white lg:bg-gradient-to-r lg:from-emerald-50 lg:to-teal-50/50 hover:bg-emerald-50/50 lg:border lg:border-emerald-200/70 lg:rounded-2xl lg:shadow-2xs transition-all flex items-center justify-between gap-3 group active:bg-surface-container-low"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 lg:w-10 lg:h-10 rounded-xl bg-emerald-600/10 text-emerald-700 flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[19px] lg:text-[20px]">payments</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] lg:text-[9px] font-extrabold text-emerald-700 uppercase tracking-wider block leading-none">Boga Network</span>
                        <span className="text-[13px] lg:text-xs font-extrabold text-slate-900 truncate block mt-0.5">Gana dinero revendiendo</span>
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-emerald-400 group-hover:text-emerald-700 group-hover:translate-x-0.5 transition text-[18px] shrink-0">chevron_right</span>
                  </Link>
                )}

                {/* Repartidor · Entregas (solo aparece si la cuenta es repartidor activo) */}
                {repartidorAcceso && (
                  <Link
                    href={repartidorAcceso.token ? `/repartidor?t=${encodeURIComponent(repartidorAcceso.token)}` : '/repartidor'}
                    className="px-4 py-3 lg:p-3.5 bg-white hover:bg-emerald-50/40 lg:border lg:border-emerald-200/80 lg:rounded-2xl lg:shadow-2xs lg:hover:shadow-md transition-all flex items-center justify-between gap-3 group active:bg-surface-container-low"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 lg:w-10 lg:h-10 rounded-xl bg-[#00875A] text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                        <span className="material-symbols-outlined text-[19px] lg:text-[20px]">two_wheeler</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] lg:text-[9px] font-extrabold text-[#00875A] uppercase tracking-wider block leading-none">
                          {repartidorAcceso.storeSlug ? `Repartidor · ${repartidorAcceso.storeSlug}` : 'Repartidor BogaHub'}
                        </span>
                        <span className="text-[13px] lg:text-xs font-extrabold text-slate-900 truncate block mt-0.5">Mis entregas</span>
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-slate-400 group-hover:text-[#00875A] group-hover:translate-x-0.5 transition text-[18px] shrink-0">chevron_right</span>
                  </Link>
                )}
              </div>
            </div>

        {/* SECTION: Mi Perfil */}
        {activeSection === 'perfil' && (
          <div className="flex flex-col">
            <div className="flex justify-between items-center px-4 pt-4 pb-2 bg-surface-container-low/60 lg:hidden">
              <span className="text-[10px] font-extrabold text-secondary/70 uppercase tracking-wider">
                Información personal
              </span>
              <button
                onClick={() => {
                  setIsEditing(!isEditing);
                  setEditForm({ name: user.name, phone: user.phone, address: user.address });
                }}
                className={`py-1 px-2.5 rounded-full text-[11px] font-bold transition-all active:scale-95 flex items-center gap-1 cursor-pointer ${
                  isEditing
                    ? 'bg-red-50 text-red-600'
                    : 'text-primary hover:bg-primary/10'
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">{isEditing ? 'close' : 'edit'}</span>
                {isEditing ? 'Cancelar' : 'Editar'}
              </button>
            </div>

            <div className="bg-white border-y border-surface-container-high lg:rounded-2xl lg:p-6 lg:shadow-[0_15px_15px_rgba(0,0,0,0.04)] lg:border lg:border-surface-container-highest">
              <div className="hidden lg:flex justify-between items-center mb-5">
                <h2 className="font-bold text-base text-on-surface">Información personal</h2>
                <button
                  onClick={() => {
                    setIsEditing(!isEditing);
                    setEditForm({ name: user.name, phone: user.phone, address: user.address });
                  }}
                  className={`py-1.5 px-4 rounded-xl text-xs font-bold transition-all active:scale-95 flex items-center gap-1.5 shadow-sm cursor-pointer ${
                    isEditing
                      ? 'bg-red-50 text-red-500 hover:bg-red-100'
                      : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">{isEditing ? 'close' : 'edit'}</span>
                  {isEditing ? 'Cancelar' : 'Editar'}
                </button>
              </div>

              <div className="divide-y divide-surface-container-low lg:divide-y-0 flex flex-col lg:gap-4">
                {[
                  { label: 'Nombre completo', value: user.name, field: 'name', icon: 'person' },
                  { label: 'Correo electrónico', value: user.email, field: 'email', icon: 'mail', readonly: true },
                  { label: 'WhatsApp', value: user.phone || '—', field: 'phone', icon: 'phone' },
                  { label: 'Dirección de entrega', value: user.address || '—', field: 'address', icon: 'location_on' },
                ].map(({ label, value, field, icon, readonly }) => (
                  <div key={field} className="px-4 py-3 lg:p-0 flex flex-col">
                    <label className="text-[10px] font-bold text-secondary/80 uppercase tracking-wider mb-1">
                      {label}
                    </label>
                    {isEditing && !readonly ? (
                      <div className="relative">
                        <span className="material-symbols-outlined text-secondary text-[18px] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                          {icon}
                        </span>
                        <input
                          value={(editForm as any)[field] || ''}
                          onChange={e => setEditForm(f => ({ ...f, [field]: e.target.value }))}
                          className="w-full pl-10 pr-4 py-2.5 bg-surface-container-low border border-transparent rounded-xl focus:ring-2 focus:ring-primary/20 focus:outline-none text-sm text-on-surface transition-all focus:bg-white focus:border-surface-container-highest placeholder:text-secondary/60"
                        />
                      </div>
                    ) : (
                      <div className="flex items-start gap-2.5">
                        <span className="material-symbols-outlined text-[18px] text-secondary/45 mt-0.5 shrink-0">{icon}</span>
                        <span className={`text-sm font-semibold break-words min-w-0 flex-1 ${value === '—' ? 'text-secondary/40' : 'text-on-surface'}`}>
                          {value}
                        </span>
                        {readonly && (
                          <span className="text-[9px] font-bold text-secondary bg-surface-container px-2 py-0.5 rounded-md uppercase shrink-0">
                            Fijo
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {isEditing && (
                <div className="px-4 py-3 lg:px-0 lg:pb-0 lg:pt-6">
                  <button
                    onClick={handleSave}
                    className="w-full py-3 bg-primary text-white font-bold rounded-xl text-sm hover:bg-primary-container active:scale-95 shadow-md transition-all flex items-center justify-center gap-1 cursor-pointer"
                  >
                    Guardar cambios ✓
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SECTION: Favoritos */}
        {activeSection === 'favoritos' && (
          <div className="px-4 pt-4 lg:px-0 lg:pt-0">
            <PedidosPanel />
          </div>
        )}

        {activeSection === 'ajustes' && (
          <div className="flex flex-col lg:gap-4">

            {/* Notificaciones */}
            <div className="px-4 pt-4 pb-1.5 bg-surface-container-low/60 lg:hidden">
              <span className="text-[10px] font-extrabold text-secondary/70 uppercase tracking-wider">Notificaciones</span>
            </div>
            <div className="bg-white px-4 py-3.5 border-y border-surface-container-high lg:rounded-2xl lg:p-5 lg:border lg:border-surface-container-highest lg:shadow-[0_15px_15px_rgba(0,0,0,0.04)]">
              <h3 className="hidden lg:block font-bold text-sm text-on-surface mb-4">Notificaciones</h3>
              <AvisosBogaSwitch />
            </div>

            {/* Apariencia */}
            <div className="px-4 pt-4 pb-1.5 bg-surface-container-low/60 lg:hidden">
              <span className="text-[10px] font-extrabold text-secondary/70 uppercase tracking-wider">Apariencia</span>
            </div>
            <div className="bg-white px-4 py-3.5 border-y border-surface-container-high lg:rounded-2xl lg:p-5 lg:border lg:border-surface-container-highest lg:shadow-[0_15px_15px_rgba(0,0,0,0.04)]">
              <h3 className="hidden lg:block font-bold text-sm text-on-surface mb-4">Apariencia</h3>
              <div className="flex justify-between items-center">
                <div>
                  <p className="font-bold text-[13px] lg:text-xs text-on-surface">Modo oscuro</p>
                  <p className="text-[11px] lg:text-[10px] text-secondary/60 mt-0.5 leading-normal">Próximamente</p>
                </div>
                <button
                  onClick={() => setDarkMode(v => !v)}
                  className={`w-11 h-6 rounded-full relative transition-colors cursor-pointer ${darkMode ? 'bg-primary' : 'bg-surface-container-high'}`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all shadow-sm ${darkMode ? 'left-6' : 'left-1'}`} />
                </button>
              </div>
            </div>

            {/* Cuenta */}
            <div className="px-4 pt-4 pb-1.5 bg-surface-container-low/60 lg:hidden">
              <span className="text-[10px] font-extrabold text-secondary/70 uppercase tracking-wider">Cuenta</span>
            </div>
            <div className="bg-white border-y border-surface-container-high lg:rounded-2xl lg:border lg:border-surface-container-highest lg:shadow-[0_15px_15px_rgba(0,0,0,0.04)] overflow-hidden">
              <h3 className="hidden lg:block font-bold text-sm text-on-surface p-5 pb-3">Cuenta</h3>
              <button
                onClick={() => setShowPasswordModal(true)}
                className="flex items-center gap-3.5 px-4 lg:px-5 py-3.5 lg:border-t lg:border-surface-container-low w-full text-left bg-transparent border-0 cursor-pointer text-on-surface hover:bg-surface-container-low transition-colors"
              >
                <span className="material-symbols-outlined text-[20px] text-secondary/50">lock</span>
                <span className="font-bold text-[13px] lg:text-xs flex-1">Cambiar contraseña</span>
                <span className="material-symbols-outlined text-[18px] text-secondary/35">chevron_right</span>
              </button>
              {[
                { icon: 'help', label: 'Centro de ayuda', action: '#' },
                { icon: 'privacy_tip', label: 'Privacidad y términos', action: '#' },
              ].map(({ icon, label, action }) => (
                <a
                  key={label}
                  href={action}
                  className="flex items-center gap-3.5 px-4 lg:px-5 py-3.5 border-t border-surface-container-low text-on-surface hover:bg-surface-container-low transition-colors"
                >
                  <span className="material-symbols-outlined text-[20px] text-secondary/50">{icon}</span>
                  <span className="font-bold text-[13px] lg:text-xs flex-1">{label}</span>
                  <span className="material-symbols-outlined text-[18px] text-secondary/35">chevron_right</span>
                </a>
              ))}

              <CerrarOtrasSesiones className="flex items-center gap-3.5 px-4 lg:px-5 py-3.5 border-t border-surface-container-low w-full text-left bg-transparent border-0 cursor-pointer text-on-surface-variant hover:bg-surface-container-low/50 transition-colors font-bold text-[13px] lg:text-xs">
                <span className="material-symbols-outlined text-[20px]">devices</span>
                Cerrar sesión en otros dispositivos
              </CerrarOtrasSesiones>

              <button
                onClick={async () => { await signOut(); window.location.href = '/login'; }}
                className="flex items-center gap-3.5 px-4 lg:px-5 py-3.5 border-t border-surface-container-low w-full text-left bg-transparent border-0 cursor-pointer text-red-500 hover:bg-red-50/50 transition-colors"
              >
                <span className="material-symbols-outlined text-[20px] text-red-500">logout</span>
                <span className="font-bold text-[13px] lg:text-xs">Cerrar sesión</span>
              </button>
            </div>

            {/* Version badge */}
            <p className="text-center font-label-md text-[10px] text-secondary/45 py-4 lg:py-0 lg:mt-2">
              Boga Market v1.0 · © 2026
            </p>
          </div>
        )}

          </div>
        </div>
      </main>

      {showPasswordModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-[380px] bg-white rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-headline-md text-lg text-on-surface font-black">Cambiar contraseña</h3>
              <button
                onClick={() => { setShowPasswordModal(false); setPasswordError(null); setNewPassword(''); setConfirmPassword(''); }}
                className="w-8 h-8 flex items-center justify-center rounded-full text-secondary hover:bg-surface-container-low transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <p className="text-xs text-secondary mb-5 leading-normal font-body-md">
              Como ya iniciaste sesión, no hace falta la contraseña actual — solo elige una nueva.
            </p>

            {passwordError && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-error-container text-on-error-container text-xs font-bold">
                {passwordError}
              </div>
            )}

            {passwordSaved ? (
              <div className="px-3.5 py-2.5 rounded-xl bg-primary-container/20 text-on-surface text-xs font-bold border border-primary/20">
                ¡Listo! Tu contraseña se actualizó.
              </div>
            ) : (
              <form onSubmit={handleChangePassword} className="flex flex-col gap-4">
                <div className="flex flex-col">
                  <label className="text-[10px] font-bold text-secondary mb-1.5 uppercase tracking-wider">Contraseña nueva</label>
                  <PasswordInput
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-4 py-3 bg-surface-container-low border border-transparent rounded-xl focus:ring-2 focus:ring-primary/20 focus:outline-none text-sm text-on-surface transition-all focus:bg-white focus:border-surface-container-highest placeholder:text-secondary/40 font-body-md"
                  />
                </div>
                <div className="flex flex-col">
                  <label className="text-[10px] font-bold text-secondary mb-1.5 uppercase tracking-wider">Repetila</label>
                  <PasswordInput
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-4 py-3 bg-surface-container-low border border-transparent rounded-xl focus:ring-2 focus:ring-primary/20 focus:outline-none text-sm text-on-surface transition-all focus:bg-white focus:border-surface-container-highest placeholder:text-secondary/40 font-body-md"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSavingPassword}
                  className={`w-full mt-1 py-3 bg-primary text-white font-bold rounded-xl text-sm hover:bg-primary-container active:scale-95 transition-all flex items-center justify-center gap-2 shadow-md ${
                    isSavingPassword ? 'opacity-70 cursor-not-allowed' : ''
                  }`}
                >
                  {isSavingPassword ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Guardando...
                    </>
                  ) : 'Guardar contraseña →'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
