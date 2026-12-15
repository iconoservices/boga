"use client";

import { DOMINIO_BASE } from '@/lib/authCookies';
import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { RUTA_DE_TAB, TAB_DE_RUTA } from '@/lib/adminRutas';
import { useOcultarAlScroll } from '@/lib/useOcultarAlScroll';
import { supabase } from '@/lib/supabase';
import { type StoreConfig } from '@/lib/stores.config';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { QRCodeSVG } from 'qrcode.react';
import PerfilEmpresaEditor from './PerfilEmpresaEditor';
import { normalizarPerfilEmpresa, type PerfilEmpresa } from '@/lib/perfilEmpresa';
import { useAuth } from '@/context/AuthContext';
import type { User } from '@supabase/supabase-js';
import { COLOR_PRESETS, getColorPreset } from '@/lib/colorPresets';
import { extractThemeFromImageClient } from '@/lib/extractThemeClient';
import { uploadFile } from '@/lib/uploadClient';
import { refrescarTienda } from '@/lib/refrescar';
import { useEsSuperadmin } from '@/lib/superadmin';
import type { StoreTheme } from '@/lib/templates.config';
import { getTemplate } from '@/lib/templates.config';
import { iconForCategory } from '@/templates/shared/tokens';
import { moduloActivo, moduloAcademia, STOCK_BAJO, type ModuloId } from '@/lib/modulos';
import { fechaLima, hoyLima } from '@/lib/fechaLima';
import { moverStock, registrarMovimientos, stockIlimitado, devolverStockDePedido as devolverStock, liberarPedidosVencidos } from '@/lib/stock';
import PedidosTab, { type Pedido } from '@/components/admin/PedidosTab';
import CategoriasTab from '@/components/admin/CategoriasTab';
import CerrarOtrasSesiones from '@/components/CerrarOtrasSesiones';
import ModalImportarCatalogo from '@/components/admin/ModalImportarCatalogo';
import HistorialStock from '@/components/admin/HistorialStock';
import LoyverseSyncModal from '@/components/admin/LoyverseSyncModal';
import MiPlan from '@/components/admin/MiPlan';
import { MONEDAS_SUGERIDAS, ejemploDeCambio, normalizarMonedas, precioSugerido } from '@/lib/monedas';
import { COL_PRECIOS_MONEDA, normalizarPreciosMoneda, type PreciosMoneda } from '@/lib/preciosMoneda';
import { useCambioDeHoy } from '@/lib/useCambio';
import CobroOnline from '@/components/admin/CobroOnline';
import CobrosMensuales from '@/components/admin/CobrosMensuales';
import { normalizarIgv } from '@/lib/igv';
import { COLS_OFERTA, precioOfertaVigente, porcentajeOferta } from '@/lib/ofertas';
import { cargarImagenPdf, ajustarImagen, textoPdf, hexToRgb, type ImagenPdf } from '@/lib/imagenPdf';
import { compartirPDF, enlaceTienda } from '@/lib/pdfPedido';
import EscanerCamara from '@/components/EscanerCamara';
import { cargarPlanes, planDeTienda, type PlanComercial } from '@/lib/planesComerciales';
import { generarEan13Interno } from '@/lib/ean13';
import AvisoLimiteProductos from '@/components/admin/AvisoLimiteProductos';
import { COL_PRESENTACIONES, presentacionesSugeridas, textosPresentacion, leerPresentaciones, precioDesde, tipoPresentacionDe, UNIDADES_DE_MEDIDA, completarMedida, ordenarPresentaciones, type ModoMedida } from '@/lib/presentaciones';
import { plantillaConReserva } from '@/lib/reserva';

interface Product {
  id: string;
  name: string;
  store: string;
  price: number;
  category: string;
  subcategory?: string;
  stock: number;
  status: string;
  image: string;
  /** Todas las fotos en orden (la [0] es `image`). Sin lista, el producto tiene una sola foto. */
  images?: string[] | null;
  description?: string;
  created_at: string;
  /** Precio rebajado y último día de la oferta (SQL «OFERTAS EN PRODUCTOS»). Sin oferta = null. */
  precio_oferta?: number | null;
  oferta_hasta?: string | null;
  /** Medidas o tamaños con su precio (100 g / 250 g / 1 kg…). Sin lista = un solo precio. */
  presentaciones?: { label: string; price: number; promo?: boolean; preciosMoneda?: PreciosMoneda; imagen?: string }[] | null;
  /** true = es un servicio (se reserva/consulta, no se agrega al carrito). Decide si sale en el toggle "Servicios" del Market. */
  es_servicio?: boolean | null;
  /** Reservas (lib/reserva.ts): true = siempre en reserva, false = nunca, null = automático (agotado → reserva). */
  reserva?: boolean | null;
  /** false = no sale en BogaHub (Inicio, Explorar, Market); sigue en la carta de su tienda. Vacío/true = sale. */
  en_market?: boolean | null;
  /** Lo que te costó cada unidad (opcional, solo lo ves tú): con él, Métricas calcula tu inversión en mercadería y la ganancia estimada. */
  costo?: number | null;
  /** true = es un combo o paquete promocional con sello propio y presencia en Promociones. */
  es_combo?: boolean | null;
  /** IGV incluido en el precio de este producto: 'con' | 'sin'; vacío = lo que diga la tienda. Ver lib/igv.ts. */
  igv?: string | null;
  /** Precio del producto en otras monedas, escrito por el dueño: {"USD": 10, "MXN": 180}. El precio normal (price) es en soles. */
  precios_moneda?: PreciosMoneda | null;
  /** Comisión para afiliados en % (10, 15, 20, 30): null o no definido = no participa */
  afiliado_comision?: number | null;
}

type TabId = 'inicio' | 'products' | 'categories' | 'orders' | 'pos' | 'metrics' | 'cobros' | 'stores' | 'afiliados';

// Orden canónico de la navegación. La sidebar de escritorio, la barra inferior
// móvil, el menú Perfil y las tarjetas de "Gestión" del Inicio se arman TODAS
// desde acá: así no se desincronizan ni quedan en distinto orden.
const NAV_TABS: { id: TabId; label: string; icon: string; sub: string; inBottomBar: boolean }[] = [
  { id: 'inicio', label: 'Inicio', icon: 'home', sub: 'Resumen de tu carta', inBottomBar: true },
  { id: 'orders', label: 'Pedidos', icon: 'receipt_long', sub: 'Gestiona los pedidos', inBottomBar: true },
  { id: 'pos', label: 'Vender (POS)', icon: 'point_of_sale', sub: 'Caja rápida en el local', inBottomBar: true },
  { id: 'products', label: 'Productos', icon: 'inventory_2', sub: 'Añade o modifica ítems', inBottomBar: true },
  { id: 'afiliados', label: 'Afiliados', icon: 'loyalty', sub: 'Programa de promotores', inBottomBar: false },
  { id: 'metrics', label: 'Métricas', icon: 'bar_chart', sub: 'Rendimiento del negocio', inBottomBar: false },
  { id: 'cobros', label: 'Cobros', icon: 'event_repeat', sub: 'Cobros mensuales a tus clientes', inBottomBar: false },
  { id: 'stores', label: 'Mis Tiendas', icon: 'store', sub: 'Administra tus sucursales', inBottomBar: false },
];

// Métodos de pago que una carta puede aceptar. Un solo lugar: lo usan el editor
// de tienda (qué acepta el negocio) y la caja POS (cómo se pagó esta venta).
const PAYMENT_METHODS: { id: string; label: string; icon: string; color: string }[] = [
  { id: 'Efectivo', label: 'Efectivo', icon: 'payments', color: '#16a34a' },
  { id: 'Yape/Plin', label: 'Yape / Plin', icon: 'qr_code_2', color: '#7c3aed' },
  { id: 'Transferencia', label: 'Transferencia', icon: 'account_balance', color: '#0ea5e9' },
  { id: 'Visa', label: 'Visa', icon: 'credit_card', color: '#1d4ed8' },
  { id: 'Mastercard', label: 'Mastercard', icon: 'credit_card', color: '#ea580c' },
];

// Cómo se cobró una venta en el POS. "Tarjeta" agrupa Visa/Mastercard.
const POS_PAYMENT_METHODS: { id: 'Efectivo' | 'Yape/Plin' | 'Tarjeta'; label: string; icon: string; color: string }[] = [
  { id: 'Efectivo', label: 'Efectivo', icon: 'payments', color: '#16a34a' },
  { id: 'Yape/Plin', label: 'Yape / Plin', icon: 'qr_code_2', color: '#7c3aed' },
  { id: 'Tarjeta', label: 'Tarjeta', icon: 'credit_card', color: '#1d4ed8' },
];

// Enlace de Google Maps dentro de la descripción de un terreno (ver templates/terrenos/useTerrenos.ts).
const RE_MAPS = /https?:\/\/(?:www\.)?(?:google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps)[^\s)]*/i;
// Etiqueta de comisión de afiliado en la descripción: [afiliado:15%]
const RE_AFILIADO = /\[afiliado:(\d+)%?\]/i;

// Constructor de "Horario de atención": arma el texto (ej. "Lun a Vie: 9:00 am – 6:00 pm") a partir
// de los días marcados y la hora elegida. `horario` en la base sigue siendo un texto libre.
const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
function formatHora12(hhmm: string): string {
  const [hStr, m] = hhmm.split(':');
  let h = parseInt(hStr, 10) % 24;
  const ampm = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}
function formatDiasHorario(seleccionados: string[]): string {
  const idx = DIAS_SEMANA.map((d, i) => (seleccionados.includes(d) ? i : -1)).filter((i) => i >= 0);
  if (idx.length === 0) return '';
  if (idx.length === 7) return 'Todos los días';
  const grupos: number[][] = [];
  let actual: number[] = [idx[0]];
  for (let i = 1; i < idx.length; i++) {
    if (idx[i] === idx[i - 1] + 1) actual.push(idx[i]);
    else { grupos.push(actual); actual = [idx[i]]; }
  }
  grupos.push(actual);
  const partes = grupos.map((g) =>
    g.length === 1 ? DIAS_SEMANA[g[0]]
      : g.length === 2 ? `${DIAS_SEMANA[g[0]]} y ${DIAS_SEMANA[g[1]]}`
        : `${DIAS_SEMANA[g[0]]} a ${DIAS_SEMANA[g[g.length - 1]]}`
  );
  return partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;
}
function formatearHorario(dias: string[], desde: string, hasta: string): string {
  const textoDias = formatDiasHorario(dias);
  return textoDias ? `${textoDias}: ${formatHora12(desde)} – ${formatHora12(hasta)}` : '';
}

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f9f9ff]">
        <div className="w-8 h-8 border-2 border-[#c2c6d6] border-t-[var(--tienda-color)] rounded-full animate-spin" />
      </div>
    );
  }

  return <AdminDashboard user={user} />;
}

function AdminDashboard({ user }: { user: User }) {
  const { signOut } = useAuth();
  // "Ver como su dueño": el superadmin abre /admin?como=<tienda> y ve el panel exacto de esa tienda. Solo con la sesión
  // de superadmin (para cualquier otra persona el parámetro no hace nada).
  const { esSuperadmin } = useEsSuperadmin();
  const [comoSlug, setComoSlug] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setComoSlug(new URLSearchParams(window.location.search).get('como'));
  }, []);
  const viendoComo = esSuperadmin && comoSlug ? comoSlug : null;
  const router = useRouter();
  // El QR y los links a las tiendas apuntan al dominio real donde corre la app
  // (antes estaba escrito 'https://boga.com' fijo, que no es el dominio en uso).
  // Origen del sitio principal: si el panel se abrió desde <tienda>.bogahub.app, hay que volver a bogahub.app;
  // con el origen tal cual, el link de la tienda salía duplicado (<tienda>.<tienda>.bogahub.app).
  const siteOrigin = (() => {
    if (typeof window === 'undefined') return '';
    const { protocol, hostname, origin } = window.location;
    return hostname === DOMINIO_BASE || hostname.endsWith('.' + DOMINIO_BASE) ? `${protocol}//${DOMINIO_BASE}` : origin;
  })();
  const [selectedStore, setSelectedStore] = useState<string>('all');
  const tiendaInicialElegidaRef = useRef(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [networkPedidos, setNetworkPedidos] = useState<any[]>([]);
  const [cambiandoNetworkPedidoId, setCambiandoNetworkPedidoId] = useState<string | null>(null);
  const [pedidoOcupado, setPedidoOcupado] = useState<string | null>(null);
  const [isHistorialOpen, setIsHistorialOpen] = useState(false);
  const [isLoyverseOpen, setIsLoyverseOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilterCategory, setSelectedFilterCategory] = useState('all');
  // Tabla de productos: orden por columna, filtro de precio y estado, y páginas.
  type ColOrden = 'nombre' | 'categoria' | 'stock' | 'estado' | 'precio';
  const [tablaOrden, setTablaOrden] = useState<{ col: ColOrden; dir: 'asc' | 'desc' } | null>(null);
  const [tablaPagina, setTablaPagina] = useState(1);
  const [tablaTamano, setTablaTamano] = useState(20);
  const [precioMin, setPrecioMin] = useState('');
  const [precioMax, setPrecioMax] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'all' | 'Activo' | 'Inactivo' | 'Agotado' | 'Desactivado'>('all');
  // Al cambiar cualquier filtro u orden, vuelve a la primera página.
  useEffect(() => { setTablaPagina(1); }, [searchQuery, selectedFilterCategory, selectedStore, precioMin, precioMax, filtroEstado, tablaOrden, tablaTamano]);
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [isPDFModalOpen, setIsPDFModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('inicio');
  // La pestaña vive también en la dirección (/admin/pedidos): la dirección manda al entrar y con "atrás", y cada cambio de pestaña la actualiza.
  const pathname = usePathname();
  const primeraRuta = useRef(true);
  useEffect(() => {
    const t = TAB_DE_RUTA[pathname.replace(/\/$/, '') || '/admin'];
    if (t && t !== activeTab) setActiveTab(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  useEffect(() => {
    if (primeraRuta.current) { primeraRuta.current = false; return; }
    const destino = RUTA_DE_TAB[activeTab];
    if (destino && window.location.pathname.replace(/\/$/, '') !== destino) window.history.pushState(null, '', destino + window.location.search);
  }, [activeTab]);
  // A qué sección del editor de tienda saltar al abrirlo desde las tarjetas
  // del Inicio (Datos del negocio / Horarios / Métodos de pago / Avisos).
  const [storeEditorSection, setStoreEditorSection] = useState<string | null>(null);

  // POS (Caja Rápida) States
  const [posCart, setPosCart] = useState<{ product: Product; quantity: number }[]>([]);
  const [editingPosPriceId, setEditingPosPriceId] = useState<string | null>(null);
  const [editingPosPriceValue, setEditingPosPriceValue] = useState('');
  const [posPaymentMethod, setPosPaymentMethod] = useState<'Efectivo' | 'Yape/Plin' | 'Tarjeta'>('Efectivo');
  const [posSeller, setPosSeller] = useState('Administrador');
  const [customSeller, setCustomSeller] = useState('');
  const [posCustomerName, setPosCustomerName] = useState('');
  const [posCustomerPhone, setPosCustomerPhone] = useState('');
  const [posProductSearch, setPosProductSearch] = useState('');
  const [posProductCategory, setPosProductCategory] = useState('all');
  const [isPosSaving, setIsPosSaving] = useState(false);
  const [lastCompletedSale, setLastCompletedSale] = useState<any | null>(null);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);
  const [isCustomerDetailsOpen, setIsCustomerDetailsOpen] = useState(false);
  const [isMobileCheckoutOpen, setIsMobileCheckoutOpen] = useState(false);
  const [isEquipoOpen, setIsEquipoOpen] = useState(false);
  const [nuevoVendedor, setNuevoVendedor] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  // "Crear y hacer otro igual": tras guardar, el formulario sigue abierto con lo mismo (categoría, precio, presentaciones…) y solo falta el nombre y la foto.
  const crearOtroRef = useRef(false);
  // Cómo vende el producto (para elegir primero y ver solo los atajos que corresponden): por unidades o por peso.
  const [modoPres, setModoPres] = useState<ModoMedida | null>(null);
  const [avisoCreado, setAvisoCreado] = useState('');
  const storeLogoInputRef = useRef<HTMLInputElement>(null);
  const storeHeroInputRef = useRef<HTMLInputElement>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [dbStores, setDbStores] = useState<any[]>([]);

  // Estados y acciones para el Programa de Afiliados (Boga Network)
  const [busquedaAfiliados, setBusquedaAfiliados] = useState('');
  const [filtroAfiliados, setFiltroAfiliados] = useState<'todos' | 'activos' | 'inactivos'>('todos');
  const [modalAgregarAfiliados, setModalAgregarAfiliados] = useState(false);
  const [busquedaModalAfiliados, setBusquedaModalAfiliados] = useState('');
  const [afiliadosDraft, setAfiliadosDraft] = useState<Record<string, { activo: boolean; comision: number }>>({});
  const [guardandoTodosAfiliados, setGuardandoTodosAfiliados] = useState(false);
  const [afiliadosGuardadoExito, setAfiliadosGuardadoExito] = useState(false);

  // Obtiene el estado efectivo de afiliado de un producto (desde draft o desde el producto original)
  const getAfiliadoEstado = React.useCallback((prod: Product) => {
    if (afiliadosDraft[prod.id] !== undefined) {
      return afiliadosDraft[prod.id];
    }
    const comMatch = (prod.description || '').match(RE_AFILIADO);
    const comisionActual = (prod as any).afiliado_comision != null
      ? Number((prod as any).afiliado_comision)
      : (comMatch ? parseInt(comMatch[1], 10) : null);
    return {
      activo: comisionActual != null && comisionActual > 0,
      comision: comisionActual || 15,
    };
  }, [afiliadosDraft]);

  const toggleDraftAfiliado = (prod: Product, nuevoActivo: boolean) => {
    setAfiliadosDraft((prev) => {
      const actual = prev[prod.id] ?? getAfiliadoEstado(prod);
      return {
        ...prev,
        [prod.id]: {
          ...actual,
          activo: nuevoActivo,
        },
      };
    });
  };

  const setComisionDraftAfiliado = (prod: Product, nuevaComision: number) => {
    setAfiliadosDraft((prev) => {
      const actual = prev[prod.id] ?? getAfiliadoEstado(prod);
      return {
        ...prev,
        [prod.id]: {
          ...actual,
          activo: true,
          comision: Math.max(10, Math.min(80, Math.round(nuevaComision))),
        },
      };
    });
  };

  const descartarCambiosAfiliados = () => {
    setAfiliadosDraft({});
  };

  // Tiendas que este usuario administra: las que tienen su user_id en la
  // base (RLS ya solo deja editar las propias). Antes esto era una lista
  // guardada en localStorage sin ninguna verificacion real de dueño — cualquiera
  // que abriera /admin podia "elegir" y editar la tienda de otro comercio.

  // Tiendas donde este usuario es co-administrador (store_admins), además de las que tiene como
  // dueño (user_id) — una tienda ahora puede tener más de una persona con el mismo acceso.
  const [coAdminSlugs, setCoAdminSlugs] = useState<string[]>([]);
  useEffect(() => {
    let vivo = true;
    supabase.from('store_admins').select('store').eq('user_id', user.id).then(({ data, error }) => {
      // Tabla nueva: si el SQL todavía no se corrió, sigue funcionando como antes (solo dueño).
      if (!vivo || error) return;
      setCoAdminSlugs((data ?? []).map((r: any) => r.store));
    });
    return () => { vivo = false; };
  }, [user.id]);

  const myStoreSlugs = React.useMemo(
    () => viendoComo
      ? dbStores.filter((s: any) => s.slug === viendoComo).map((s: any) => s.slug)
      : dbStores.filter((s: any) => s.user_id === user.id || coAdminSlugs.includes(s.slug)).map((s: any) => s.slug),
    [dbStores, user.id, viendoComo, coAdminSlugs]
  );
  const managedSlugs = myStoreSlugs.length > 0 ? myStoreSlugs : null;

  const visibleDbStores = React.useMemo(() => {
    if (!managedSlugs) return [];
    return dbStores.filter((s: any) => managedSlugs.includes(s.slug));
  }, [dbStores, managedSlugs]);

  const stores = React.useMemo<Record<string, StoreConfig>>(() => {
    const merged = {} as Record<string, StoreConfig>;
    visibleDbStores.forEach(s => {
      if (!merged[s.slug]) {
        merged[s.slug] = {
          slug: s.slug,
          name: s.name,
          tagline: s.tagline || '',
          marketplaceCategory: s.marketplace_category || 'General',
          template: (s.template || 'default') as any,
          heroImage: s.hero_image || 'https://images.unsplash.com/photo-1590012314607-cda9d9b699ae?w=1200&q=80',
          heroAlt: s.hero_alt || 'store image',
          logoImage: s.logo_image || undefined,
          whatsapp: s.whatsapp || undefined,
          horario: s.horario || undefined,
          perfilEmpresa: normalizarPerfilEmpresa(s.perfil_empresa) ?? undefined,
          metodosPago: s.metodos_pago || undefined,
          monedas: normalizarMonedas(s.monedas),
          igvIncluido: s.igv_incluido === true,
          facebook: s.facebook || undefined,
          instagram: s.instagram || undefined,
          tiktok: s.tiktok || undefined,
          // Sin categorías propias guardadas: cae a las de fábrica de su plantilla (ej. Estilos Mirka nunca las tuvo en la BD).
          categories: (s.categories && s.categories.length ? s.categories : getTemplate(s.template)?.categories) || [],
          theme: s.theme || {
            primary: '#0058be',
            onPrimary: '#ffffff',
            primaryContainer: '#2170e4',
            secondary: '#545f73',
            secondaryContainer: '#d5e0f8',
            background: '#f9f9ff',
            surface: '#ffffff',
            surfaceContainer: '#ecedf7',
            surfaceContainerLow: '#f2f3fd',
            surfaceContainerLowest: '#ffffff',
            surfaceContainerHigh: '#e6e7f2',
            onBackground: '#191b23',
            onSurface: '#191b23',
            onSurfaceVariant: '#424754',
            outlineVariant: '#c2c6d6',
            fontHeadline: "'Inter', sans-serif",
            fontBody: "'Inter', sans-serif",
            fontLabel: "'Inter', sans-serif",
          },
          modulos: s.modulos || {},
        };
      }
    });
    return merged;
  }, [visibleDbStores]);

  // Productos visibles: solo los de las tiendas que administra este cliente
  const visibleProducts = React.useMemo(() => {
    if (!managedSlugs) return [];
    return products.filter(p => managedSlugs.includes(p.store));
  }, [products, managedSlugs]);

  // Las pantallas que operan sobre UNA sola carta (Inicio, POS) usan esto:
  // con "Todas mis tiendas" elegido cae a la primera. Así el carrito del POS
  // no puede mezclar tiendas y el Inicio siempre muestra una carta concreta.
  // Módulos (POS, inventario) que el superadmin prendió por tienda. Ver src/lib/modulos.ts.
  // Sin tienda elegida todavía (ej. "Nuevo producto" con "Todas mis tiendas"), vale si alguna de las mías lo tiene.
  const tiendaTiene = (slug: string, modulo: ModuloId) => {
    if (!slug) return visibleDbStores.length === 0 || visibleDbStores.some((s: any) => moduloActivo(s.modulos, modulo));
    return moduloActivo(dbStores.find((s: any) => s.slug === slug)?.modulos, modulo);
  };
  // Una pestaña/sección se muestra según la tienda elegida en el selector: con una tienda puntual elegida, decide
  // SOLO esa tienda (antes se prendía si CUALQUIER otra tienda mía tenía el módulo, y un cliente con varios rubros
  // veía el POS de una tienda en la que no existía). Con "Todas mis tiendas" alcanza con que alguna lo tenga.
  // Mientras las tiendas todavía no cargaron, NO se asume que sí (antes hacía eso, y a una tienda con el módulo
  // apagado le salía el tab un instante para luego desaparecer apenas llegaban los datos reales).
  const algunaTiene = (modulo: ModuloId) => {
    if (selectedStore !== 'all') {
      const s = dbStores.find((s: any) => s.slug === selectedStore);
      if (!s) return false;
      return moduloActivo(s.modulos, modulo);
    }
    if (visibleDbStores.length === 0) return false;
    return visibleDbStores.some((s: any) => moduloActivo(s.modulos, modulo));
  };
  const posOn = algunaTiene('pos');
  const inventarioOn = algunaTiene('inventario');
  // Pedidos es para todos: los pedidos de la carta ahora se registran. Caja y Métricas de ventas son del módulo de ventas.
  // «Cobros mensuales» NO usa moduloActivo: tiendas viejas sin módulos guardados no lo tienen (solo si está en true).
  const tiendaConCobros = selectedStore !== 'all'
    ? ((dbStores.find((s: any) => s.slug === selectedStore) as any)?.modulos?.cobros_mensuales === true ? selectedStore : '')
    : ((visibleDbStores.find((s: any) => s.modulos?.cobros_mensuales === true) as any)?.slug ?? '');
  const cobrosOn = !!tiendaConCobros;
  const navTabsBase = NAV_TABS.filter(t => !['pos', 'metrics'].includes(t.id) || posOn).filter(t => t.id !== 'cobros' || cobrosOn);

  const focusedStore = selectedStore === 'all'
    ? ((activeTab === 'pos' ? Object.keys(stores).find(k => tiendaTiene(k, 'pos')) : undefined) ?? Object.keys(stores)[0] ?? '')
    : selectedStore;
  const posDisponible = !!focusedStore && tiendaTiene(focusedStore, 'pos');
  // Si apagan el POS mientras está abierto, volver al Inicio.
  useEffect(() => {
    if ((activeTab === 'pos' || activeTab === 'metrics') && !posOn && dbStores.length > 0) setActiveTab('inicio');
  }, [activeTab, posOn, dbStores.length]);

  useEffect(() => {
    if (activeTab === 'cobros' && !cobrosOn && dbStores.length > 0) setActiveTab('inicio');
  }, [activeTab, cobrosOn, dbStores.length]);

  // Por defecto selecciona UNA sola tienda (no "Todas mis tiendas"):
  // 1) ?store= / ?tienda= / ?como= en la URL, o subdominio, o tienda de origen (document.referrer)
  // 2) Si no coincide ninguna, la primera tienda visible del usuario.
  useEffect(() => {
    if (tiendaInicialElegidaRef.current || visibleDbStores.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const candidatos: string[] = [];
    const fromParam = params.get('store') || params.get('tienda') || params.get('como');
    if (fromParam) candidatos.push(fromParam.trim().toLowerCase());

    const host = window.location.hostname.toLowerCase();
    if (host.endsWith('.' + DOMINIO_BASE)) {
      const sub = host.slice(0, -(DOMINIO_BASE.length + 1)).split('.')[0];
      if (sub && sub !== 'www') candidatos.push(sub);
    }

    if (document.referrer) {
      try {
        const refUrl = new URL(document.referrer);
        const refHost = refUrl.hostname.toLowerCase();
        if (refHost.endsWith('.' + DOMINIO_BASE)) {
          const refSub = refHost.slice(0, -(DOMINIO_BASE.length + 1)).split('.')[0];
          if (refSub && refSub !== 'www') candidatos.push(refSub);
        }
        const firstSeg = refUrl.pathname.split('/').filter(Boolean)[0]?.toLowerCase();
        if (firstSeg && !['admin', 'superadmin', 'profile', 'login', 'explore', 'market'].includes(firstSeg)) {
          candidatos.push(firstSeg);
        }
      } catch { /* ignorar referrer inválido */ }
    }

    const match = candidatos
      .map((slug) => visibleDbStores.find((s: any) => String(s.slug || '').toLowerCase() === slug))
      .find(Boolean);

    setSelectedStore(match ? match.slug : visibleDbStores[0].slug);
    tiendaInicialElegidaRef.current = true;
  }, [visibleDbStores]);

  // Datos derivados para la pestaña Inicio (una sola carta).
  const inicioStore = stores[focusedStore];
  // Tiendas de tipo "empresa" (plantilla de servicios): el catálogo se llama "servicios", no "productos".
  const esEmpresa = stores[focusedStore]?.template === 'empresa';
  const esAcademia = stores[focusedStore]?.template === 'academia';
  // Categorías ya no tiene pestaña propia: se abre desde Productos (y desde el Inicio), y mientras tanto Productos queda resaltado.
  const navActivo = activeTab === 'categories' ? 'products' : activeTab;
  const ocultoScroll = useOcultarAlScroll();
  const esconderNavMovil = ocultoScroll && !isMobileMenuOpen;
  // Pestañitas arriba de Productos / Categorías / Afiliados: son la misma sección de catálogo.
  const pestanasCatalogo = (
    <div className="flex gap-2 mb-4 overflow-x-auto pb-1 [scrollbar-width:none]">
      {([
        { id: 'products', label: esEmpresa ? 'Servicios' : esAcademia ? 'Grupos' : 'Productos', icon: 'inventory_2' },
        { id: 'categories', label: 'Categorías', icon: 'category' },
        { id: 'afiliados', label: 'Afiliados (Boga Network)', icon: 'loyalty' },
      ] as const).map((p) => (
        <button
          key={p.id}
          onClick={() => setActiveTab(p.id)}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-bold transition-colors whitespace-nowrap ${activeTab === p.id ? 'bg-[var(--tienda-color)] text-white shadow-md' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}
        >
          <span className="material-symbols-outlined text-[18px]">{p.icon}</span>
          {p.label}
        </button>
      ))}
    </div>
  );

  const productosTiendaActual = React.useMemo(() => {
    return products.filter((p) => p.store === focusedStore);
  }, [products, focusedStore]);

  const cambiosPendientesAfiliados = React.useMemo(() => {
    const dirtyIds = Object.keys(afiliadosDraft);
    const changes: { prod: Product; activo: boolean; comision: number }[] = [];
    for (const id of dirtyIds) {
      const prod = products.find((p) => p.id === id);
      if (!prod) continue;
      const comMatch = (prod.description || '').match(RE_AFILIADO);
      const originalCom = (prod as any).afiliado_comision != null
        ? Number((prod as any).afiliado_comision)
        : (comMatch ? parseInt(comMatch[1], 10) : null);
      const originalActivo = originalCom != null && originalCom > 0;
      const originalPct = originalCom || 15;

      const draft = afiliadosDraft[id];
      if (draft.activo !== originalActivo || (draft.activo && draft.comision !== originalPct)) {
        changes.push({ prod, activo: draft.activo, comision: draft.comision });
      }
    }
    return changes;
  }, [afiliadosDraft, products]);

  const hayCambiosAfiliados = cambiosPendientesAfiliados.length > 0;

  const guardarCambiosAfiliados = async () => {
    if (cambiosPendientesAfiliados.length === 0 || guardandoTodosAfiliados) return;
    setGuardandoTodosAfiliados(true);

    try {
      const actualizadosMap = new Map<string, { descNueva: string; comisionVal: number | null }>();
      cambiosPendientesAfiliados.forEach(({ prod, activo, comision }) => {
        const descLimpia = (prod.description || '').replace(RE_AFILIADO, '').trim();
        const descNueva = activo ? `${descLimpia} [afiliado:${comision}%]`.trim() : descLimpia;
        const comisionVal = activo ? comision : null;
        actualizadosMap.set(prod.id, { descNueva, comisionVal });
      });

      // Actualizar estado local inmediatamente para feedback instantáneo
      setProducts((prev) =>
        prev.map((p) => {
          const act = actualizadosMap.get(p.id);
          if (!act) return p;
          return {
            ...p,
            description: act.descNueva,
            afiliado_comision: act.comisionVal,
          };
        })
      );

      // Guardar en Supabase en paralelo
      const promesas = cambiosPendientesAfiliados.map(async ({ prod }) => {
        const act = actualizadosMap.get(prod.id)!;
        let { error } = await supabase
          .from('products')
          .update({
            description: act.descNueva,
            afiliado_comision: act.comisionVal,
          })
          .eq('id', prod.id);

        if (error && error.message?.toLowerCase().includes('afiliado_comision')) {
          const { error: err2 } = await supabase
            .from('products')
            .update({ description: act.descNueva })
            .eq('id', prod.id);
          if (err2) throw err2;
        } else if (error) {
          throw error;
        }
      });

      await Promise.all(promesas);

      if (focusedStore) {
        supabase.from('stores').update({ permite_revendedores: true }).eq('slug', focusedStore).then(() => { });
        refrescarTienda(focusedStore);
      }

      setAfiliadosDraft({});
      setAfiliadosGuardadoExito(true);
      setTimeout(() => setAfiliadosGuardadoExito(false), 3000);
    } catch (err: any) {
      console.error('Error al guardar cambios de afiliados:', err);
      alert('Error al guardar los cambios de afiliados: ' + (err?.message || 'Error desconocido'));
      fetchProducts(undefined, true);
    } finally {
      setGuardandoTodosAfiliados(false);
    }
  };

  const productosAfiliadosActivos = React.useMemo(() => {
    return productosTiendaActual.filter((p) => {
      const st = getAfiliadoEstado(p);
      return st.activo;
    });
  }, [productosTiendaActual, getAfiliadoEstado]);

  const comisionPromedio = React.useMemo(() => {
    if (productosAfiliadosActivos.length === 0) return 15;
    const suma = productosAfiliadosActivos.reduce((acc, p) => {
      const st = getAfiliadoEstado(p);
      return acc + (isNaN(st.comision) ? 15 : st.comision);
    }, 0);
    return Math.round(suma / productosAfiliadosActivos.length);
  }, [productosAfiliadosActivos, getAfiliadoEstado]);

  const productosAfiliadosFiltrados = React.useMemo(() => {
    return productosTiendaActual.filter((p) => {
      const st = getAfiliadoEstado(p);
      if (filtroAfiliados === 'activos' && !st.activo) return false;
      if (filtroAfiliados === 'inactivos' && st.activo) return false;
      return productosAfiliadosActivos.filter((p) => {
        if (!busquedaAfiliados.trim()) return true;
        const b = busquedaAfiliados.toLowerCase();
        return p.name.toLowerCase().includes(b) || (p.category || '').toLowerCase().includes(b);
      });
    }, [productosTiendaActual, filtroAfiliados, busquedaAfiliados, getAfiliadoEstado]);
  }, [productosAfiliadosActivos, busquedaAfiliados]);

  const productosParaAgregarAfiliados = React.useMemo(() => {
    return productosTiendaActual.filter((p) => {
      const st = getAfiliadoEstado(p);
      if (st.activo) return false;
      if (!busquedaModalAfiliados.trim()) return true;
      const b = busquedaModalAfiliados.toLowerCase();
      return p.name.toLowerCase().includes(b) || (p.category || '').toLowerCase().includes(b);
    });
  }, [productosTiendaActual, getAfiliadoEstado, busquedaModalAfiliados]);
  // Una empresa no tiene pedidos ni caja: el cliente cotiza por WhatsApp y no queda nada que gestionar aquí.
  const navTabs = (esEmpresa || esAcademia) ? navTabsBase.filter(t => t.id !== 'orders') : navTabsBase;
  const inicioDb = dbStores.find((s: any) => s.slug === focusedStore);
  const inicioActiva = (inicioDb?.status ?? 'active') === 'active';
  const inicioNombre = (user.user_metadata?.name as string | undefined)?.split(' ')[0];
  // Color de la marca del panel. Antes del primer dato de la tienda salía el rojo de BogaHub un instante;
  // ahora se usa el último color que tuvo este navegador, y si no hay, un gris neutro (ya no hay rojo por defecto).
  const [colorGuardado] = useState<string>(() => {
    try { return localStorage.getItem('boga_admin_color') || ''; } catch { return ''; }
  });
  const colorPanel = inicioStore?.theme?.primary || colorGuardado || '#52525b';
  // WhatsApp del asesor de BogaHub (lo edita el superadmin en Paquetes): para pedir que le asignen la tienda.
  const [waAsesor, setWaAsesor] = useState('');
  useEffect(() => {
    let vivo = true;
    fetch('/api/contacto').then(r => (r.ok ? r.json() : null)).then(d => { if (vivo && d?.whatsapp) setWaAsesor(d.whatsapp); }).catch(() => { });
    return () => { vivo = false; };
  }, []);
  useEffect(() => {
    const c = inicioStore?.theme?.primary;
    if (c) { try { localStorage.setItem('boga_admin_color', c); } catch { /* sin storage: no se recuerda */ } }
  }, [inicioStore?.theme?.primary]);
  // Con subdominio propio activo, el link/QR/compartir apuntan ahí en vez de a bogahub.app/<tienda>
  // (mismo criterio que el QR de abajo, que sí lo revisaba — este no, y por eso quedaban distintos).
  // Una sola función para todos los lados (ver tienda, QR, compartir): subdominio si lo tiene activo, ruta si no.
  const urlDeTienda = (slug: string) => {
    if (dbStores.find((x: any) => x.slug === slug)?.subdominio_activo === true) {
      try {
        const u = new URL(siteOrigin);
        // En local (localhost) el subdominio <tienda>.localhost no lo atiende el proxy y cae en el inicio de BogaHub:
        // allá se usa la ruta normal /<tienda>.
        if (u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') return `${u.protocol}//${slug}.${u.host}`;
      } catch { /* siteOrigin vacío en el primer render del servidor: cae al de abajo */ }
    }
    return `${siteOrigin}/${slug}`;
  };
  const inicioUrl = inicioStore ? urlDeTienda(inicioStore.slug) : '';
  // Producto "sin categoría": no tiene o tiene una que ya no existe en su tienda. A los clientes solo les sale
  // bajo "Todos", sin sección propia, así que conviene que el dueño lo vea y lo arregle.
  const sinCategoria = (p: Product) =>
    !p.category?.trim() ||
    !stores[p.store]?.categories?.some((c) => c.name.trim().toLowerCase() === p.category.trim().toLowerCase());
  const inicioOrders = inicioStore ? orders.filter(o => o.store === inicioStore.slug) : [];
  const compartirCarta = async () => {
    if (typeof navigator === 'undefined') return;
    if (navigator.share) { try { await navigator.share({ title: inicioStore?.name, url: inicioUrl }); } catch { } }
    else if (navigator.clipboard) { await navigator.clipboard.writeText(inicioUrl); alert('Link copiado: ' + inicioUrl); }
  };

  // Pedidos visibles: solo los de las tiendas que administra este cliente, y
  // acotados a la tienda elegida en el selector "Todas mis tiendas".
  const visibleOrders = React.useMemo(() => {
    if (!managedSlugs) return [];
    const scoped = orders.filter(o => managedSlugs.includes(o.store));
    return selectedStore === 'all' ? scoped : scoped.filter(o => o.store === selectedStore);
  }, [orders, managedSlugs, selectedStore]);

  // Pedidos por atender (de todas mis tiendas): globito en el menú y aviso cuando llega uno nuevo.
  const pedidosPendientes = React.useMemo(
    () => (managedSlugs ? orders.filter(o => managedSlugs.includes(o.store) && o.status === 'Pendiente').length : 0),
    [orders, managedSlugs]
  );

  const [isStoreEditorOpen, setIsStoreEditorOpen] = useState(false);
  const [editingStoreSlug, setEditingStoreSlug] = useState<string | null>(null);
  const [isStoreSaving, setIsStoreSaving] = useState(false);
  const [storeForm, setStoreForm] = useState({ name: '', tagline: '', marketplace_category: '', whatsapp: '', show_demo_products: false, reserva_activa: false, hide_hero_text: false, igv_incluido: false, zona: '', direccion: '', horario: '', rating: '', metodos_pago: [] as string[], monedas: [] as { codigo: string; simbolo: string; tasa: string }[], facebook: '', instagram: '', tiktok: '', latitud: null as number | null, longitud: null as number | null, mostrar_ubicacion: false, entrega: 'ambos' as 'delivery' | 'recojo' | 'ambos', perfil_empresa: {} as PerfilEmpresa, permite_revendedores: false, notas_revendedores: '', es_revendedor: false, tienda_proveedora: null as string | null, modo_pedidos_reventa: 'revendedor' as 'revendedor' | 'proveedor_referido' });
  // Constructor de horario a golpe de clic: arma el texto de storeForm.horario a partir de los días
  // y la hora elegidos, en vez de que el dueño tenga que escribirlo a mano. El campo de texto sigue
  // ahí para ajustarlo o escribir algo distinto (ej. "Cerramos los feriados").
  type BloqueHorario = { dias: string[]; desde: string; hasta: string };
  const BLOQUE_VACIO: BloqueHorario = { dias: [], desde: '09:00', hasta: '18:00' };
  const [horarioBloques, setHorarioBloques] = useState<BloqueHorario[]>([BLOQUE_VACIO]);
  // Un mismo día no puede estar en dos bloques a la vez (¿cuál horario valdría?): el JSX
  // deshabilita el botón de ese día en los demás bloques mientras esté marcado en uno.
  const actualizarBloques = (bloques: BloqueHorario[]) => {
    setHorarioBloques(bloques);
    const texto = bloques.map((b) => formatearHorario(b.dias, b.desde, b.hasta)).filter(Boolean).join(' · ');
    setStoreForm((prev) => ({ ...prev, horario: texto || prev.horario }));
  };
  const [storeLogoFile, setStoreLogoFile] = useState<File | null>(null);
  const [storeHeroFile, setStoreHeroFile] = useState<File | null>(null);
  const [storeLogoPreview, setStoreLogoPreview] = useState<string | null>(null);
  const [storeHeroPreview, setStoreHeroPreview] = useState<string | null>(null);
  // Banners extra (además de la portada): los ya guardados traen `url`; los nuevos traen `file` y una vista previa local.
  const [storeExtraBanners, setStoreExtraBanners] = useState<{ url: string; file?: File }[]>([]);
  const storeExtraInputRef = useRef<HTMLInputElement>(null);
  const MAX_BANNERS_EXTRA = 6;
  const [storeCategories, setStoreCategories] = useState<{ name: string; icon: string; href: string }[]>([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  // null = no tocar el color: se deja el que ya tenia (de la plantilla o de
  // un preset elegido antes). Con un id, ese preset pisa el primary al guardar.
  // 'logo' es dinamico: el color sale de logoTheme (extraido de una imagen),
  // no de COLOR_PRESETS.
  const [colorPreset, setColorPreset] = useState<string | null>(null);
  const [logoTheme, setLogoTheme] = useState<StoreTheme | null>(null);
  const [extractingTheme, setExtractingTheme] = useState(false);

  // Fotos del producto en el formulario: la [0] es la portada. `file` solo está en las
  // recién elegidas (aún no subidas); las que ya venían del producto solo traen `url`.
  const [fotos, setFotos] = useState<{ url: string; file?: File }[]>([]);
  const [dragFotoIdx, setDragFotoIdx] = useState<number | null>(null);
  const [dragOverFotoIdx, setDragOverFotoIdx] = useState<number | null>(null);
  const agregarFotos = (archivos: File[]) => {
    const imagenes = archivos.filter((f) => f.type.startsWith('image/'));
    if (imagenes.length === 0) return;
    setFotos((prev) => [...prev, ...imagenes.map((file) => ({ url: URL.createObjectURL(file), file }))]);
  };
  const moverFoto = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= fotos.length || toIdx >= fotos.length) return;
    setFotos((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, item);
      return copy;
    });
    // Mantener cada presentación enlazada a la misma foto aunque cambie de posición.
    setNewProduct((prev) => ({
      ...prev,
      presentaciones: prev.presentaciones.map((y) => {
        if (y.fotoIdx == null) return y;
        if (y.fotoIdx === fromIdx) return { ...y, fotoIdx: toIdx };
        if (fromIdx < toIdx && y.fotoIdx > fromIdx && y.fotoIdx <= toIdx) return { ...y, fotoIdx: y.fotoIdx - 1 };
        if (toIdx < fromIdx && y.fotoIdx >= toIdx && y.fotoIdx < fromIdx) return { ...y, fotoIdx: y.fotoIdx + 1 };
        return y;
      }),
    }));
  };

  const [newProduct, setNewProduct] = useState({
    name: '',
    // "all" sin tienda propia que asumir, salvo que solo administres una: ahí no hay ambigüedad.
    store: selectedStore === 'all' ? (Object.keys(stores).length === 1 ? Object.keys(stores)[0] : '') : selectedStore,
    price: '',
    category: '',
    subcategory: '',
    image: '',
    desc: '',
    stockType: 'ilimitado' as 'ilimitado' | 'limitado',
    stockQuantity: '',
    status: 'Activo',
    ubicacion: '',
    precioOferta: '',
    ofertaHasta: '',
    igv: '' as '' | 'con' | 'sin',
    // fotoIdx: posición (en `fotos`) de la foto que corresponde a la opción; al guardar pasa a ser la URL (`imagen`).
    presentaciones: [] as { label: string; price: string; promo?: boolean; preciosMoneda?: Record<string, string>; fotoIdx?: number }[],
    preciosMoneda: {} as Record<string, string>,
    esServicio: false,
    reserva: '' as '' | 'si' | 'no',
    esCombo: false,
    costo: '',
    codigoBarras: "",
    afiliado: false,
    afiliadoComision: 15,
  });

  // Tiendas de terrenos: "Subcategoría" pasa a ser el área, y aparece un campo para la ubicación (enlace de Maps).
  const esTerreno = ['terreno1', 'terreno2'].includes(String((stores as any)[newProduct.store]?.template ?? ''));
  // Gas: los productos se publican sin precio (el cliente consulta por WhatsApp).
  // Vocabulario del formulario: según la tienda a la que se asigna el ítem.
  const formEmpresa = (stores as any)[newProduct.store]?.template === 'empresa';
  // Tipo de cambio para SUGERIR precios en otras monedas: el de la tienda (Editar tienda → Monedas) o, si no lo tiene,
  // el que se escribe aquí mismo (solo vale mientras se edita este producto).
  const [tasasLocales, setTasasLocales] = useState<Record<string, string>>({});
  // Cotización del día (lib/useCambio.ts): se pide solo con un formulario abierto, de las monedas de la tienda que se edita.
  const codigosCambio = Array.from(new Set([
    ...(isModalOpen ? (((stores as any)[newProduct.store]?.monedas ?? []) as { codigo: string }[]).map((m) => m.codigo) : []),
    ...(isStoreEditorOpen ? storeForm.monedas.map((m) => m.codigo) : []),
  ]));
  // Se consulta SOLO cuando el dueño lo necesita: al tocar un campo de precio en otra moneda o el botón "Traer cambio de hoy".
  const [pedirCambio, setPedirCambio] = useState(false);
  const [cambioParaTienda, setCambioParaTienda] = useState<string | null>(null);
  const cambioHoy = useCambioDeHoy(codigosCambio, pedirCambio);
  // "Traer cambio de hoy" en Editar tienda: cuando llega la cotización, se escribe en esa moneda.
  useEffect(() => {
    const v = cambioParaTienda ? cambioHoy?.tasas[cambioParaTienda] : undefined;
    if (!cambioParaTienda || !v) return;
    setStoreForm((prev) => ({ ...prev, monedas: prev.monedas.map((x) => (x.codigo === cambioParaTienda ? { ...x, tasa: String(v) } : x)) }));
    setCambioParaTienda(null);
  }, [cambioHoy, cambioParaTienda]);
  const fechaCambio = cambioHoy?.fecha ? new Date(cambioHoy.fecha).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' }) : '';
  // Orden: el cambio que escribió el dueño en su tienda, luego el que escribe aquí, y si no hay ninguno, el de hoy.
  const tasaDe = (m: { codigo: string; tasa?: number }): number | undefined =>
    m.tasa ?? (Number(String(tasasLocales[m.codigo] ?? '').replace(',', '.')) || undefined) ?? cambioHoy?.tasas[m.codigo];
  const precioOpcional = (stores as any)[newProduct.store]?.template === 'gas' || (stores as any)[newProduct.store]?.template === 'academia' || (stores as any)[newProduct.store]?.template === 'empresa';

  const resetForm = () => {
    setModoPres(null);
    setEditingProductId(null);
    setNewProduct({
      name: '',
      // "all" sin tienda propia que asumir, salvo que solo administres una: ahí no hay ambigüedad.
      store: selectedStore === 'all' ? (Object.keys(stores).length === 1 ? Object.keys(stores)[0] : '') : selectedStore,
      price: '',
      category: '',
      subcategory: '',
      image: '',
      desc: '',
      stockType: 'ilimitado',
      stockQuantity: '',
      status: 'Activo',
      ubicacion: '',
      precioOferta: '',
      ofertaHasta: '',
      igv: '',
      presentaciones: [],
      preciosMoneda: {},
      esServicio: false,
      reserva: '' as '' | 'si' | 'no',
      esCombo: false,
      costo: '',
      codigoBarras: '',
      afiliado: false,
      afiliadoComision: 15,
    });
    setFotos([]);
  };

  // Tiendas y pedidos al iniciar (los pedidos ya vienen filtrados por dueño desde la base).
  useEffect(() => {
    fetchStores();
    fetchOrders();
  }, []);

  // Los pedidos de la carta llegan solos: se vuelve a mirar cada 45 s mientras el panel está a la vista.
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') fetchOrders(); }, 45_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Avisa (pitido corto y número en la pestaña) cuando sube la cantidad de pedidos pendientes.
  // Suena solo cuando entra un pedido pendiente NUEVO (un id que no se había visto), nunca por abrir el panel o
  // la pestaña: la primera carga solo fija la base, y tampoco suena al cambiar de tienda o al pasar un pedido de estado.
  const [silencio, setSilencio] = useState(false);
  useEffect(() => { try { setSilencio(localStorage.getItem('boga_sonido_pedidos') === 'off'); } catch { /* sin almacenamiento */ } }, []);
  const alternarSilencio = () => setSilencio((v) => { try { localStorage.setItem('boga_sonido_pedidos', v ? 'on' : 'off'); } catch { /* sin almacenamiento */ } return !v; });
  const pedidosYaCargados = useRef(false);
  const pendientesVistos = useRef<Set<string> | null>(null);
  const pendientesAntes = useRef<number | null>(null);
  useEffect(() => {
    if (!pedidosYaCargados.current || !managedSlugs) return;
    const ids = new Set(orders.filter(o => managedSlugs.includes(o.store) && o.status === 'Pendiente').map(o => String(o.id)));
    const hayNuevo = pendientesVistos.current !== null && [...ids].some(id => !pendientesVistos.current!.has(id));
    pendientesVistos.current = new Set([...(pendientesVistos.current ?? []), ...ids]);
    if (hayNuevo && !silencio) {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.frequency.value = 880; gain.gain.value = 0.08;
        osc.start(); osc.stop(ctx.currentTime + 0.25);
      } catch { /* el navegador puede bloquear el sonido: no pasa nada */ }
    }
  }, [orders, managedSlugs, silencio]);

  useEffect(() => {
    pendientesAntes.current = pedidosPendientes;
    const base = document.title.replace(/^\(\d+\)\s*/, '');
    document.title = pedidosPendientes > 0 ? `(${pedidosPendientes}) ${base}` : base;
  }, [pedidosPendientes]);

  // Productos: solo los de MIS tiendas. Antes se bajaba el catálogo de TODAS las tiendas y se filtraba
  // acá (más datos por cada dueño que abría el panel, y crece con cada tienda nueva).
  useEffect(() => {
    fetchProducts(myStoreSlugs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myStoreSlugs.join(',')]);

  // Al abrir el editor desde una tarjeta del Inicio, saltar a esa sección.
  useEffect(() => {
    if (!isStoreEditorOpen || !storeEditorSection) return;
    const t = setTimeout(() => {
      document.getElementById(`editor-${storeEditorSection}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return () => clearTimeout(t);
  }, [isStoreEditorOpen, storeEditorSection]);

  const [lotes, setLotes] = useState<{ id: string; product_id: string; cantidad_restante: number; costo: number | null; created_at: string }[]>([]);
  const fetchProducts = async (slugs: string[] = myStoreSlugs, enSilencio = false) => {
    if (slugs.length === 0) {
      setProducts([]);
      if (dbStores.length > 0) setIsLoading(false);   // ya cargaron las tiendas y no hay ninguna propia
      return;
    }
    if (!enSilencio) setIsLoading(true);
    const base = 'id,name,store,price,category,subcategory,stock,status,image,description,created_at';
    let { data, error } = await supabase
      .from('products')
      .select(`${base},images,${COLS_OFERTA},${COL_PRESENTACIONES},es_servicio,es_combo,${COL_PRECIOS_MONEDA},igv,reserva`)
      .in('store', slugs)
      .order('created_at', { ascending: false });
    // Si el SQL de «reservas» aún no se corrió, se pide sin esa columna.
    if (error) ({ data, error } = await supabase.from('products').select(`${base},images,${COLS_OFERTA},${COL_PRESENTACIONES},es_servicio,es_combo,${COL_PRECIOS_MONEDA},igv`).in('store', slugs).order('created_at', { ascending: false }) as any);
    // Si el SQL de "IGV incluido" aún no se corrió, se pide sin esa columna.
    if (error) ({ data, error } = await supabase.from('products').select(`${base},images,${COLS_OFERTA},${COL_PRESENTACIONES},es_servicio,es_combo,${COL_PRECIOS_MONEDA}`).in('store', slugs).order('created_at', { ascending: false }) as any);
    // Si el SQL de "precios en otras monedas" aún no se corrió, se pide sin esa columna.
    if (error) ({ data, error } = await supabase.from('products').select(`${base},images,${COLS_OFERTA},${COL_PRESENTACIONES},es_servicio,es_combo`).in('store', slugs).order('created_at', { ascending: false }) as any);
    // Si el SQL de "es_combo" aún no se corrió, se pide sin esa columna.
    if (error) ({ data, error } = await supabase.from('products').select(`${base},images,${COLS_OFERTA},${COL_PRESENTACIONES},es_servicio`).in('store', slugs).order('created_at', { ascending: false }) as any);
    // Si el SQL de "fotos extra" (galería) aún no se corrió, se pide sin esa columna.
    if (error) ({ data, error } = await supabase.from('products').select(`${base},${COLS_OFERTA},${COL_PRESENTACIONES},es_servicio`).in('store', slugs).order('created_at', { ascending: false }) as any);
    // Si el SQL de "es_servicio" aún no se corrió, se pide sin esa columna.
    if (error) ({ data, error } = await supabase.from('products').select(`${base},${COLS_OFERTA},${COL_PRESENTACIONES}`).in('store', slugs).order('created_at', { ascending: false }) as any);
    // Si el SQL de presentaciones aún no se corrió, se pide sin esa columna.
    if (error) ({ data, error } = await supabase.from('products').select(`${base},${COLS_OFERTA}`).in('store', slugs).order('created_at', { ascending: false }) as any);
    // Si el SQL de ofertas aún no se corrió, esas columnas no existen: se pide lo de siempre.
    if (error) ({ data, error } = await supabase.from('products').select(base).in('store', slugs).order('created_at', { ascending: false }) as any);

    if (error) {
      console.error('Error fetching products:', error);
    } else {
      let lista: any[] = data || [];
      const { data: costos, error: errCosto } = await supabase.from('products').select('id,costo').in('store', slugs);
      if (!errCosto && costos) {
        const c = new Map((costos as any[]).map((x) => [x.id, x.costo]));
        lista = lista.map((p) => ({ ...p, costo: c.get(p.id) != null ? Number(c.get(p.id)) : null }));
      }
      // Lotes de compra (tabla stock_lotes): si el SQL aún no se corrió, simplemente no hay detalle por precio.
      const { data: lotesDb, error: errLotes } = await supabase.from('stock_lotes').select('id,product_id,cantidad_restante,costo,created_at').in('store', slugs).gt('cantidad_restante', 0).order('created_at', { ascending: true });
      setLotes(!errLotes && lotesDb ? (lotesDb as any[]).map((x) => ({ ...x, costo: x.costo != null ? Number(x.costo) : null })) : []);
      setProducts(lista);
    }
    setIsLoading(false);
  };

  // Pedidos de la carta que nunca se concretaron: se liberan una vez por visita al panel (además de con cada pedido nuevo).
  const vencidosRevisados = useRef(false);
  const fetchOrders = async () => {
    if (!vencidosRevisados.current && myStoreSlugs.length > 0) {
      vencidosRevisados.current = true;
      const conInventario = myStoreSlugs.filter((s) => tiendaTiene(s, 'inventario'));
      const liberados = (await Promise.all(conInventario.map((s) => liberarPedidosVencidos(supabase, s).catch(() => 0)))).reduce((a, b) => a + b, 0);
      if (liberados > 0) { conInventario.forEach((s) => refrescarTienda(s)); fetchProducts(); }
    }
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching orders:', error);
    } else {
      setOrders(data || []);
      pedidosYaCargados.current = true;
    }

    // Cargar también pedidos provenientes de tiendas revendedoras (Boga Network)
    try {
      const slugsTarget = selectedStore === 'all' ? myStoreSlugs : [selectedStore];
      if (slugsTarget.length > 0) {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (token) {
          const resNet = await fetch(
            `/api/admin/network-pedidos?stores=${encodeURIComponent(slugsTarget.join(','))}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (resNet.ok) {
            const dNet = await resNet.json();
            if (Array.isArray(dNet.pedidos)) setNetworkPedidos(dNet.pedidos);
          }
        }
      }
    } catch (e) {
      console.warn('Error cargando pedidos de revendedores:', e);
    }
  };

  const cambiarEstadoNetworkPedido = async (
    pedidoId: string,
    nuevoEstado: string,
    supplierStore: string,
    confirmarPago?: boolean
  ) => {
    setCambiandoNetworkPedidoId(pedidoId);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      const res = await fetch('/api/admin/network-pedidos', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          id: pedidoId,
          status: nuevoEstado,
          supplierStore,
          ...(confirmarPago ? { payment_method: 'Pago verificado por proveedor' } : {}),
        }),
      });
      if (res.ok) {
        setNetworkPedidos((prev) =>
          prev.map((p) =>
            p.id === pedidoId
              ? {
                  ...p,
                  status: nuevoEstado,
                  ...(confirmarPago ? { pago_reportado: true, payment_method: 'Pago verificado por proveedor' } : {}),
                }
              : p
          )
        );
        if (nuevoEstado === 'Entregado' || nuevoEstado === 'Cancelado') {
          if (supplierStore) refrescarTienda(supplierStore);
          await fetchProducts();
        }
      } else {
        const d = await res.json().catch(() => ({}));
        alert('No se pudo actualizar el pedido de revendedor: ' + (d.error || 'Error'));
      }
    } finally {
      setCambiandoNetworkPedidoId(null);
    }
  };

  // Cancelar un pedido devuelve al inventario lo que ese pedido había descontado (según el historial de stock).
  const devolverStockDePedido = async (o: Pedido) => {
    const devuelto = await devolverStock(supabase, { id: o.id, store: o.store }, user.email ?? null);
    if (!devuelto) return;
    refrescarTienda(o.store);
    await fetchProducts();
  };

  const cambiarEstadoPedido = async (o: Pedido, estado: string) => {
    if (o.status === estado) return;
    setPedidoOcupado(o.id);
    const { error } = await supabase.from('orders').update({ status: estado }).eq('id', o.id);
    if (error) {
      alert('No se pudo cambiar el estado del pedido: ' + error.message);
      setPedidoOcupado(null);
      return;
    }
    if (estado === 'Cancelado') await devolverStockDePedido(o);
    await fetchOrders();
    setPedidoOcupado(null);
  };

  // Borra un pedido para siempre. Solo el superadmin y solo si ya está cancelado (limpia pedidos de prueba o equivocados); el admin de la tienda solo cancela.
  const eliminarPedido = async (o: Pedido) => {
    if (!esSuperadmin || o.status !== 'Cancelado') return;
    setPedidoOcupado(o.id);
    const { error } = await supabase.from('orders').delete().eq('id', o.id);
    setPedidoOcupado(null);
    if (error) {
      alert('No se pudo eliminar el pedido: ' + error.message);
      return;
    }
    setOrders((prev) => prev.filter((x: any) => x.id !== o.id));
  };

  // Hasta que llega la primera lista de tiendas no se sabe si el usuario tiene o no (evita mostrar «no tienes ninguna carta» mientras carga).
  const [tiendasListas, setTiendasListas] = useState(false);
  const fetchStores = async () => {
    const { data } = await supabase.from('stores').select('*');
    if (data) setDbStores(data);
    setTiendasListas(true);
  };

  // "Carta activa": prende/apaga la tienda. Si está inactiva sigue existiendo
  // pero no recibe pedidos (lo respeta cada plantilla al leer el status).
  const [togglingActive, setTogglingActive] = useState(false);
  const toggleStoreActive = async (slug: string, activa: boolean) => {
    setTogglingActive(true);
    setDbStores(prev => prev.map((s: any) => s.slug === slug ? { ...s, status: activa ? 'active' : 'inactive' } : s));
    const { error } = await supabase.from('stores').update({ status: activa ? 'active' : 'inactive' }).eq('slug', slug);
    if (error) {
      setDbStores(prev => prev.map((s: any) => s.slug === slug ? { ...s, status: activa ? 'inactive' : 'active' } : s));
      alert('No se pudo cambiar el estado de la carta: ' + error.message);
    } else {
      refrescarTienda(slug);
    }
    setTogglingActive(false);
  };

  const addToCart = (product: Product) => {
    setPosCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      // Un producto Agotado no se vende; con inventario tampoco más unidades de las que hay.
      if (product.status === 'Agotado') return prev;
      if (tiendaTiene(product.store, 'inventario') && !stockIlimitado(product) && (existing?.quantity ?? 0) + 1 > product.stock) return prev;
      if (existing) {
        return prev.map(item => item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      // Entra con el precio vigente (oferta si la hay): de ahí salen el total, el pedido guardado y el ticket.
      return [...prev, { product: { ...product, price: precioOfertaVigente(product) ?? product.price }, quantity: 1 }];
    });
  };

  const removeFromCart = (productId: string) => {
    setPosCart(prev => {
      const existing = prev.find(item => item.product.id === productId);
      if (existing && existing.quantity > 1) {
        return prev.map(item => item.product.id === productId ? { ...item, quantity: item.quantity - 1 } : item);
      }
      return prev.filter(item => item.product.id !== productId);
    });
  };

  const updatePosItemPrice = (productId: string, raw: string) => {
    const parsed = Number(raw);
    if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= 0 && parsed <= 1_000_000) {
      const rounded = Math.round(parsed * 100) / 100;
      setPosCart(prev => prev.map(item => item.product.id === productId ? { ...item, product: { ...item.product, price: rounded } } : item));
    }
    setEditingPosPriceId(null);
  };

  const renderPosItemPrice = (item: { product: Product; quantity: number }, textSizeClass: string) => {
    if (editingPosPriceId === item.product.id) {
      return (
        <div className="flex items-center gap-1 mt-0.5">
          <span className={`${textSizeClass} text-gray-500`}>S/</span>
          <input
            type="number"
            step="0.01"
            min="0"
            autoFocus
            value={editingPosPriceValue}
            onChange={(e) => setEditingPosPriceValue(e.target.value)}
            onBlur={() => updatePosItemPrice(item.product.id, editingPosPriceValue)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') updatePosItemPrice(item.product.id, editingPosPriceValue);
              if (e.key === 'Escape') setEditingPosPriceId(null);
            }}
            className="w-16 px-1 py-0.5 text-[11px] font-bold text-[#191c1d] bg-white border border-[var(--tienda-color)] rounded outline-none"
          />
          <span className={`${textSizeClass} text-gray-500`}>x {item.quantity}</span>
        </div>
      );
    }
    return (
      <button
        type="button"
        title="Clic para cambiar precio en esta venta"
        onClick={() => {
          setEditingPosPriceId(item.product.id);
          setEditingPosPriceValue(item.product.price.toFixed(2));
        }}
        className={`${textSizeClass} text-gray-500 hover:text-[var(--tienda-color)] inline-flex items-center gap-1 cursor-pointer group/price`}
      >
        <span className="underline decoration-dotted underline-offset-2">S/ {item.product.price.toFixed(2)}</span>
        <span className="material-symbols-outlined text-[11px] opacity-60 group-hover/price:opacity-100">edit</span>
        <span>x {item.quantity}</span>
      </button>
    );
  };

  const handlePosCheckout = async () => {
    if (posCart.length === 0 || !focusedStore || !posDisponible) return;
    setIsPosSaving(true);
    // La venta la guarda el servidor junto con el descuento de stock (api/pos/venta): si se corta el internet a mitad,
    // no queda una venta registrada sin su stock descontado. Precios y stock se revisan allá con lo que hay en la base.
    let r: { ok?: boolean; error?: string; venta?: any; sinDescontar?: string[] } = {};
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/pos/venta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
        body: JSON.stringify({
          store: focusedStore,
          items: posCart.map(item => ({ id: item.product.id, quantity: item.quantity, price: item.product.price })),
          cliente: posCustomerName.trim(),
          telefono: posCustomerPhone.trim(),
          metodo: posPaymentMethod,
          vendedor: posSeller === 'Otro' ? customSeller.trim() || 'Otro' : posSeller,
        }),
      });
      r = await res.json().catch(() => ({ error: 'Respuesta inválida del servidor' }));
    } catch {
      r = { error: 'Sin conexión: la venta NO se registró. Revisa el internet e intenta de nuevo.' };
    }

    if (!r.ok || !r.venta) {
      alert('No se registró la venta: ' + (r.error || 'error desconocido'));
      await fetchProducts();   // por si el stock cambió (otra venta, un pedido de la carta)
    } else {
      const data = r.venta;
      if (r.sinDescontar?.length) alert('La venta se registró, pero no se pudo descontar el stock de: ' + r.sinDescontar.join(', ') + '. Revísalo en Productos.');
      if (tiendaTiene(focusedStore, 'inventario')) { refrescarTienda(focusedStore); await fetchProducts(); }
      setLastCompletedSale(data);
      setPosCart([]);
      setPosCustomerName('');
      setPosCustomerPhone('');
      setIsTicketModalOpen(true);
      fetchOrders();
    }
    setIsPosSaving(false);
  };

  // Boleta de la venta del POS en PDF (formato ticket 80mm). El modal ya tiene
  // "Imprimir" (window.print) y "Compartir por WhatsApp" en texto; esto agrega
  // un archivo descargable/archivable.
  // Se arma en dos pasadas: una para medir el alto real y otra para dibujar en una hoja a la medida.
  const armarBoletaPDF = async (venta: any): Promise<{ doc: jsPDF; nombre: string }> => {
    const tienda = stores[venta.store];
    const storeName = textoPdf(tienda?.name || String(venta.store).toUpperCase());
    const items = Array.isArray(venta.items)
      ? venta.items
      : typeof venta.items === 'string' ? JSON.parse(venta.items) : [];
    const logo = await cargarImagenPdf(tienda?.logoImage, 300);
    const [cr, cg, cb] = hexToRgb(tienda?.theme?.primary || colorPanel);

    const W = 80, M = 6;
    const dibujar = (doc: jsPDF) => {
      let y = 8;
      const txt = (t: string, o: { size?: number; bold?: boolean; align?: 'left' | 'center' | 'right'; color?: [number, number, number]; gap?: number } = {}) => {
        doc.setFont('helvetica', o.bold ? 'bold' : 'normal').setFontSize(o.size ?? 8).setTextColor(...(o.color ?? [28, 27, 31]));
        const x = o.align === 'center' ? W / 2 : o.align === 'right' ? W - M : M;
        const lineas: string[] = doc.splitTextToSize(t, W - M * 2);
        lineas.forEach((l) => { doc.text(l, x, y, { align: o.align ?? 'left' }); y += (o.size ?? 8) * 0.44 + 0.9; });
        y += o.gap ?? 0;
      };
      const fila = (l: string, r: string) => {
        doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(28, 27, 31);
        doc.text(l, M, y);
        doc.text(r, W - M, y, { align: 'right' });
        y += 4.4;
      };
      const regla = () => { doc.setDrawColor(190, 190, 190).setLineDashPattern([0.8, 0.8], 0).line(M, y, W - M, y); doc.setLineDashPattern([], 0); y += 4; };

      if (logo) {
        const t = ajustarImagen(logo, 24, 24);
        try { doc.addImage(logo.data, 'JPEG', (W - t.w) / 2, y, t.w, t.h); } catch { }
        y += t.h + 3;
      }
      txt(storeName, { size: 12, bold: true, align: 'center' });
      txt('BOLETA DE VENTA', { size: 8, bold: true, align: 'center', color: [cr, cg, cb], gap: 1 });
      regla();

      fila('N° de venta:', '#' + String(venta.id).substring(0, 8).toUpperCase());
      fila('Fecha:', new Date(venta.created_at).toLocaleString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }));
      if (venta.seller_name) fila('Vendedor:', textoPdf(venta.seller_name));
      fila('Pago:', textoPdf(venta.payment_method) || '-');
      if (venta.customer_name && venta.customer_name !== 'Cliente Local (POS)') fila('Cliente:', textoPdf(venta.customer_name));
      regla();

      // Detalle: Cant | Producto | Importe
      doc.setFont('helvetica', 'bold').setFontSize(7).setTextColor(130, 130, 130);
      doc.text('CANT', M, y);
      doc.text('PRODUCTO', M + 9, y);
      doc.text('IMPORTE', W - M, y, { align: 'right' });
      y += 4;
      items.forEach((it: any) => {
        doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(28, 27, 31);
        const nombre: string[] = doc.splitTextToSize(textoPdf(it.name), W - M * 2 - 9 - 20);
        doc.text(String(it.quantity), M, y);
        doc.text(`S/ ${(Number(it.price) * Number(it.quantity)).toFixed(2)}`, W - M, y, { align: 'right' });
        nombre.forEach((l, i) => { doc.text(l, M + 9, y); if (i < nombre.length - 1) y += 3.8; });
        y += 4;
        if (Number(it.quantity) > 1) {
          doc.setFontSize(6.5).setTextColor(130, 130, 130);
          doc.text(`${it.quantity} x S/ ${Number(it.price).toFixed(2)}`, M + 9, y - 0.6);
          y += 2.6;
        }
      });
      y += 1;
      regla();

      // Total destacado
      doc.setFillColor(cr, cg, cb).roundedRect(M, y - 1, W - M * 2, 9, 1.5, 1.5, 'F');
      doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(255, 255, 255);
      doc.text('TOTAL', M + 3, y + 5);
      doc.text(`S/ ${Number(venta.total_amount).toFixed(2)}`, W - M - 3, y + 5, { align: 'right' });
      y += 15;

      txt('¡Gracias por su compra!', { size: 8, bold: true, align: 'center' });
      txt('Comprobante de venta interno, no válido como factura electrónica.', { size: 6, align: 'center', color: [150, 150, 150] });
      if (tienda) txt(enlaceTienda(tienda.slug, tienda.externalUrl, tienda.subdominioActivo), { size: 6, align: 'center', color: [150, 150, 150] });
      return y + 4;
    };

    const alto = dibujar(new jsPDF({ unit: 'mm', format: [W, 400] }));
    const doc = new jsPDF({ unit: 'mm', format: [W, Math.max(alto, 100)] });
    dibujar(doc);
    return { doc, nombre: `Boleta_${storeName.replace(/[^\w-]+/g, '_')}_${String(venta.id).substring(0, 8)}.pdf` };
  };

  const descargarBoletaPDF = async (venta: any) => {
    try {
      const { doc, nombre } = await armarBoletaPDF(venta);
      doc.save(nombre);
    } catch (e) {
      console.error(e);
      alert('No se pudo generar la boleta: ' + ((e as Error)?.message || 'error desconocido'));
    }
  };

  // WhatsApp: en el celular abre el menú de compartir con la boleta (PDF) adjunta; en la compu la descarga
  // y abre el chat del cliente para que la adjunten.
  const enviarBoletaWhatsApp = async (venta: any) => {
    try {
      const { doc, nombre } = await armarBoletaPDF(venta);
      const storeName = stores[venta.store]?.name || String(venta.store);
      const mensaje = `Hola${venta.customer_name && venta.customer_name !== 'Cliente Local (POS)' ? ' ' + venta.customer_name : ''}, te comparto tu boleta de ${storeName} por S/ ${Number(venta.total_amount).toFixed(2)}. ¡Gracias por tu compra!`;
      const file = new File([doc.output('blob')], nombre, { type: 'application/pdf' });
      const r = await compartirPDF(file, mensaje);
      if (r === 'descargado') {
        const tel = venta.customer_phone ? String(venta.customer_phone).replace(/\D/g, '') : '';
        const url = tel
          ? `https://wa.me/${tel.startsWith('51') ? tel : '51' + tel}?text=${encodeURIComponent(mensaje)}`
          : `https://wa.me/?text=${encodeURIComponent(mensaje)}`;
        window.open(url, '_blank');
      }
    } catch (e) {
      console.error(e);
      alert('No se pudo preparar la boleta: ' + ((e as Error)?.message || 'error desconocido'));
    }
  };

  // El editor de tienda habla el idioma de la plantilla: una empresa de servicios no "vende", "cotiza".
  const editEmpresa = editingStoreSlug ? stores[editingStoreSlug]?.template === 'empresa' : false;

  const openStoreEditor = (slug: string, section: string | null = null) => {
    const config = stores[slug];
    const dbData = dbStores.find((s: any) => s.slug === slug);
    setStoreEditorSection(section);
    setEditingStoreSlug(slug);
    setStoreForm({
      name: dbData?.name || config?.name || '',
      tagline: dbData?.tagline || config?.tagline || '',
      marketplace_category: dbData?.marketplace_category || config?.marketplaceCategory || '',
      whatsapp: dbData?.whatsapp || '',
      show_demo_products: dbData?.show_demo_products ?? false,
      reserva_activa: dbData?.reserva_activa === true,
      hide_hero_text: dbData?.hide_hero_text === true || config?.hideHeroText === true,
      igv_incluido: dbData?.igv_incluido === true,
      zona: dbData?.zona || config?.zona || '',
      direccion: dbData?.direccion || config?.direccion || '',
      horario: dbData?.horario || config?.horario || '',
      rating: dbData?.rating != null ? String(dbData.rating) : (config?.rating != null ? String(config.rating) : ''),
      metodos_pago: dbData?.metodos_pago || config?.metodosPago || [],
      monedas: normalizarMonedas(dbData?.monedas).map((m) => ({ ...m, tasa: m.tasa ? String(m.tasa) : '' })),
      facebook: dbData?.facebook || config?.facebook || '',
      instagram: dbData?.instagram || config?.instagram || '',
      tiktok: dbData?.tiktok || config?.tiktok || '',
      latitud: typeof dbData?.latitud === 'number' ? dbData.latitud : null,
      longitud: typeof dbData?.longitud === 'number' ? dbData.longitud : null,
      mostrar_ubicacion: dbData?.mostrar_ubicacion === true,
      entrega: dbData?.entrega === 'delivery' || dbData?.entrega === 'recojo' ? dbData.entrega : 'ambos',
      perfil_empresa: normalizarPerfilEmpresa(dbData?.perfil_empresa) ?? {},
      permite_revendedores: dbData?.permite_revendedores === true,
      notas_revendedores: dbData?.notas_revendedores || '',
      es_revendedor: dbData?.es_revendedor === true,
      tienda_proveedora: dbData?.tienda_proveedora || null,
      modo_pedidos_reventa: dbData?.modo_pedidos_reventa || 'revendedor',
    });
    // El constructor de horario arranca en blanco: no intenta adivinar los días/hora desde el texto libre que ya tenía.
    setHorarioBloques([BLOQUE_VACIO]);
    setStoreHeroPreview(dbData?.hero_image || config?.heroImage || null);
    setStoreExtraBanners((Array.isArray(dbData?.hero_images) ? dbData.hero_images : []).filter((u: unknown): u is string => typeof u === 'string').map((url: string) => ({ url })));
    setStoreLogoPreview(dbData?.logo_image || config?.logoImage || null);
    setStoreLogoFile(null);
    setStoreHeroFile(null);
    setStoreCategories(dbData?.categories || config?.categories || []);
    setNewCategoryName('');
    const currentPrimary = (dbData?.theme || config?.theme)?.primary;
    setColorPreset(COLOR_PRESETS.find((p) => p.theme.primary === currentPrimary)?.id ?? null);
    setLogoTheme(null);
    setIsStoreEditorOpen(true);
  };

  // Preset dinamico: saca la paleta de la imagen que el comercio ya cargo
  // (logo si tiene, si no el banner) en vez de un color fijo elegido a mano.
  const handlePickLogoColor = async () => {
    const imageUrl = storeLogoPreview || storeHeroPreview;
    if (!imageUrl) {
      alert('Sube un logo o una portada primero para poder sacar sus colores.');
      return;
    }
    setExtractingTheme(true);
    const extracted = await extractThemeFromImageClient(imageUrl);
    setExtractingTheme(false);
    if (!extracted) {
      alert('No se pudieron sacar colores de esa imagen. Prueba con otra.');
      return;
    }
    setLogoTheme(extracted);
    setColorPreset('logo');
  };

  const handleStoreSave = async () => {
    if (!editingStoreSlug) return;
    setIsStoreSaving(true);
    try {
      let logoUrl: string | null = storeLogoPreview;
      let heroUrl: string | null = storeHeroPreview;

      // En paralelo: son subidas independientes, esperarlas en fila duplica lo
      // que tarda guardar cuando el comercio cambia logo y portada a la vez.
      const [logoSubido, heroSubido] = await Promise.all([
        storeLogoFile
          ? uploadFile(storeLogoFile, `store-assets/${editingStoreSlug}`).catch((err) => {
            console.error('Error subiendo logo:', err);
            return null;
          })
          : null,
        storeHeroFile
          ? uploadFile(storeHeroFile, `store-assets/${editingStoreSlug}`).catch((err) => {
            console.error('Error subiendo portada:', err);
            return null;
          })
          : null,
      ]);
      if (logoSubido) logoUrl = logoSubido;
      if (heroSubido) heroUrl = heroSubido;
      // Banners extra: los nuevos se suben (en paralelo); los que fallan se omiten y se avisa en consola.
      const extrasSubidos = await Promise.all(
        storeExtraBanners.map((b) => (b.file ? uploadFile(b.file, `store-assets/${editingStoreSlug}`).catch((err) => { console.error('Error subiendo banner:', err); return null; }) : b.url)),
      );
      const bannersExtra = extrasSubidos.filter((u): u is string => !!u);

      const upsertData: any = {
        slug: editingStoreSlug,
        name: storeForm.name,
        tagline: storeForm.tagline,
        marketplace_category: storeForm.marketplace_category,
        whatsapp: storeForm.whatsapp || null,
        show_demo_products: storeForm.show_demo_products,
        // Solo se manda si está prendido o ya lo tenía (para poder apagarlo): sin el SQL, guardar una tienda que no lo usa no avisa nada.
        ...(storeForm.reserva_activa || dbStores.find((x: any) => x.slug === editingStoreSlug)?.reserva_activa === true ? { reserva_activa: storeForm.reserva_activa } : {}),
        hide_hero_text: storeForm.hide_hero_text,
        // Solo se manda si está marcado o ya lo tenía (para poder destildarlo): sin el SQL, guardar una tienda que no lo usa no avisa nada.
        ...(storeForm.igv_incluido || dbStores.find((x: any) => x.slug === editingStoreSlug)?.igv_incluido === true ? { igv_incluido: storeForm.igv_incluido } : {}),
        zona: storeForm.zona || null,
        direccion: storeForm.direccion || null,
        horario: storeForm.horario || null,
        rating: storeForm.rating !== '' ? Number(storeForm.rating) : null,
        metodos_pago: storeForm.metodos_pago.length ? storeForm.metodos_pago : null,
        // Solo se manda si hay monedas válidas (o si tenía y las quitó): así, sin la columna en la base, no sale el aviso de "no se guardó" en tiendas que no usan monedas.
        ...(() => {
          const v = normalizarMonedas(storeForm.monedas.map((m) => ({ ...m, tasa: String(m.tasa).replace(',', '.') })));
          const antes = dbStores.find((x: any) => x.slug === editingStoreSlug)?.monedas;
          return v.length || antes != null ? { monedas: v.length ? v : null } : {};
        })(),
        entrega: storeForm.entrega,
        facebook: storeForm.facebook || null,
        instagram: storeForm.instagram || null,
        tiktok: storeForm.tiktok || null,
        categories: storeCategories,
        permite_revendedores: storeForm.permite_revendedores,
        notas_revendedores: storeForm.notas_revendedores || null,
        es_revendedor: storeForm.es_revendedor,
        tienda_proveedora: storeForm.tienda_proveedora || null,
        modo_pedidos_reventa: storeForm.modo_pedidos_reventa || 'revendedor',
      };
      // Perfil de empresa: solo se manda en tiendas con esa plantilla o que ya tenían uno (así guardar otra tienda no depende del SQL).
      const tienePerfilEmpresa = stores[editingStoreSlug]?.template === 'empresa' || !!dbStores.find((x: any) => x.slug === editingStoreSlug)?.perfil_empresa;
      if (tienePerfilEmpresa) upsertData.perfil_empresa = normalizarPerfilEmpresa(storeForm.perfil_empresa);
      // Ubicación: solo se manda si la tienda tiene o tuvo una (así, sin correr el SQL, guardar la tienda no avisa nada).
      const tuvoUbicacion = typeof dbStores.find((x: any) => x.slug === editingStoreSlug)?.latitud === 'number';
      if (storeForm.latitud != null || tuvoUbicacion) {
        upsertData.latitud = storeForm.latitud;
        upsertData.longitud = storeForm.longitud;
        upsertData.mostrar_ubicacion = storeForm.latitud != null && storeForm.longitud != null && storeForm.mostrar_ubicacion;
      }
      if (heroUrl) upsertData.hero_image = heroUrl;
      // Solo se manda si hay banners extra (o si tenía y los quitó): así, sin la columna en la base, guardar una tienda que no los usa no avisa nada.
      if (bannersExtra.length || Array.isArray(dbStores.find((x: any) => x.slug === editingStoreSlug)?.hero_images)) {
        upsertData.hero_images = bannersExtra.length ? bannersExtra : null;
      }
      if (logoUrl) upsertData.logo_image = logoUrl;

      // Solo se manda el theme si el comercio eligio un preset (incluido "logo",
      // el extraido de una imagen): sin esto, no tocar el color no rompe el que
      // ya venia de la plantilla o de un preset anterior (el upsert es parcial,
      // no pisa columnas que no se incluyen).
      if (colorPreset) {
        const preset = colorPreset !== 'logo' ? getColorPreset(colorPreset) : null;
        const chosenColors = colorPreset === 'logo' ? logoTheme : preset?.theme;
        const currentTheme = stores[editingStoreSlug]?.theme;
        if (chosenColors) {
          upsertData.theme = {
            ...chosenColors,
            fontHeadline: currentTheme?.fontHeadline ?? chosenColors.fontHeadline,
            fontBody: currentTheme?.fontBody ?? chosenColors.fontBody,
            fontLabel: currentTheme?.fontLabel ?? chosenColors.fontLabel,
          };
        }
      }

      // Si la tienda ya existe en la base se hace UPDATE: un upsert también pasa por la política de INSERT, que es solo del superadmin, y al dueño/admin le daba "violates row-level security".
      const existeEnBase = dbStores.some((x: any) => x.slug === editingStoreSlug);
      // Un UPDATE bloqueado por RLS no da error, solo afecta 0 filas: se pide la fila de vuelta para no decir "guardado" sin haber guardado.
      const guardar = async () => {
        // status solo al crear: en una tienda que ya existe, guardar no debe volver a prender una carta apagada (por el dueño o el superadmin).
        if (!existeEnBase) return supabase.from('stores').upsert({ ...upsertData, status: 'active' }, { onConflict: 'slug' });
        const r = await supabase.from('stores').update(upsertData).eq('slug', editingStoreSlug).select('slug');
        if (!r.error && (r.data ?? []).length === 0) {
          return { error: { message: 'Tu cuenta no tiene permiso para editar esta tienda (no figura como dueño ni administrador).' } } as { error: any };
        }
        return { error: r.error };
      };
      let { error } = await guardar();

      // Si alguna columna nueva todavia no existe en la base, reintenta sin ella
      // en vez de perder todo el guardado. Paso exactamente esto con `whatsapp`:
      // el panel quedo sin poder guardar NADA de ninguna tienda hasta correr la
      // migracion. Columnas opcionales porque llegaron despues del lanzamiento.
      const columnasOpcionales = ['igv_incluido', 'show_demo_products', 'hide_hero_text', 'zona', 'direccion', 'horario', 'rating', 'metodos_pago', 'categories', 'facebook', 'instagram', 'tiktok', 'latitud', 'longitud', 'mostrar_ubicacion', 'perfil_empresa', 'monedas', 'hero_images', 'reserva_activa', 'permite_revendedores', 'notas_revendedores', 'es_revendedor', 'tienda_proveedora', 'modo_pedidos_reventa'];
      const columnasFaltantes: string[] = [];
      let faltante = columnasOpcionales.find((col) => col in upsertData && new RegExp(col).test(error?.message || ''));
      while (error && faltante) {
        delete upsertData[faltante];
        columnasFaltantes.push(faltante);
        ({ error } = await guardar());
        faltante = columnasOpcionales.find((col) => col in upsertData && new RegExp(col).test(error?.message || ''));
      }
      if (!error && columnasFaltantes.length) {
        alert(
          `Tienda guardada, pero estos campos todavía no se guardaron: ${columnasFaltantes.join(', ')}.\n\n` +
          'Corré la migración pendiente en el SQL editor de Supabase (ver supabase_setup.sql).'
        );
      }
      if (error) throw error;

      refrescarTienda(String(upsertData.slug));
      await fetchStores();
      setIsStoreEditorOpen(false);
    } catch (err: any) {
      alert('Error al guardar: ' + err.message);
    } finally {
      setIsStoreSaving(false);
    }
  };

  // Reiniciar el DISEÑO: vuelve a los colores y las categorías de la plantilla. La tienda NO se borra: se queda con su
  // nombre, logo, portada, WhatsApp, módulos, dueño y productos. (Antes este botón borraba la fila entera de la tienda.)
  const handleStoreReset = async () => {
    if (!editingStoreSlug) return;
    if (!window.confirm('¿Reiniciar el diseño? Los colores y las categorías vuelven a los de la plantilla. Tu nombre, logo, portada, WhatsApp y productos NO se tocan.')) return;
    setIsStoreSaving(true);
    try {
      const { error } = await supabase
        .from('stores')
        .update({ theme: {}, categories: [], hide_hero_text: false })
        .eq('slug', editingStoreSlug);
      if (error) throw error;
      refrescarTienda(editingStoreSlug);
      await fetchStores();
      setIsStoreEditorOpen(false);
    } catch (err: any) {
      alert('Error al reiniciar: ' + err.message);
    } finally {
      setIsStoreSaving(false);
    }
  };

  // Reservas por producto (lib/reserva.ts): un toque lo pone «siempre en reserva» (con o sin stock, también si es ilimitado) y otro lo deja en automático.
  const tiendaConReservas = (slug: string) => dbStores.find((x: any) => x.slug === slug)?.reserva_activa === true;
  const toggleReserva = async (p: Product) => {
    // Con las reservas apagadas en la tienda, se ofrece prenderlas ahí mismo (antes el botón ni se veía y no había cómo enterarse).
    if (!tiendaConReservas(p.store)) {
      const ok = window.confirm('Las reservas están apagadas en esta tienda.\n\n¿Prenderlas ahora? Los productos que marques con este botón saldrán con «Reservar por WhatsApp».');
      if (!ok) return;
      const { error: errTienda } = await supabase.from('stores').update({ reserva_activa: true }).eq('slug', p.store);
      if (errTienda) { alert('No se pudieron prender las reservas: ' + errTienda.message + '\n\n(¿corriste el SQL de reservas en Supabase?)'); return; }
      setDbStores((prev) => prev.map((x: any) => x.slug === p.store ? { ...x, reserva_activa: true } : x));
    }
    const nuevo = p.reserva === true ? null : true;
    setProducts(prev => prev.map(x => x.id === p.id ? { ...x, reserva: nuevo } : x));
    const { error } = await supabase.from('products').update({ reserva: nuevo }).eq('id', p.id);
    if (error) { alert('No se pudo cambiar la reserva: ' + error.message + '\n\n(¿corriste el SQL de reservas en Supabase?)'); await fetchProducts(); return; }
    refrescarTienda(p.store);
  };

  // Producto en 0 unidades que se quiere volver a activar: se elige qué hacer (ingresar mercadería, ilimitado o reserva).
  const [opcionesCero, setOpcionesCero] = useState<Product | null>(null);
  const activarIlimitado = async (prod: Product) => {
    setOpcionesCero(null);
    // Ilimitado = se vende normal: si estaba marcado «siempre en reserva», se quita (si no, seguiría saliendo como reserva).
    const quitaReserva = prod.reserva === true ? { reserva: null } : {};
    setProducts(prev => prev.map(p => p.id === prod.id ? { ...p, status: 'Activo', stock: null as unknown as number, ...quitaReserva } : p));
    const { error } = await supabase.from('products').update({ status: 'Activo', stock: null, ...quitaReserva }).eq('id', prod.id);
    if (error) { alert('No se pudo activar: ' + error.message); await fetchProducts(); return; }
    refrescarTienda(prod.store);
  };
  // Desde la etiqueta «Ilimitado»: empezar a llevar la cuenta con una cantidad inicial.
  const fijarStock = async (prod: Product) => {
    setOpcionesCero(null);
    const txt = window.prompt(`¿Cuántas unidades tienes de "${prod.name}"?`, '10');
    if (txt == null) return;
    const n = parseInt(txt, 10);
    if (isNaN(n) || n <= 0) { alert('Escribe un número mayor a 0.'); return; }
    const quitaReserva = prod.reserva === true ? { reserva: null } : {};
    setProducts(prev => prev.map(p => p.id === prod.id ? { ...p, status: 'Activo', stock: n, ...quitaReserva } : p));
    const { error } = await supabase.from('products').update({ status: 'Activo', stock: n, ...quitaReserva }).eq('id', prod.id);
    if (error) { alert('No se pudo guardar el stock: ' + error.message); await fetchProducts(); return; }
    refrescarTienda(prod.store);
  };
  const quitarReserva = async (prod: Product) => {
    setOpcionesCero(null);
    setProducts(prev => prev.map(p => p.id === prod.id ? { ...p, reserva: null } : p));
    const { error } = await supabase.from('products').update({ reserva: null }).eq('id', prod.id);
    if (error) { alert('No se pudo quitar la reserva: ' + error.message); await fetchProducts(); return; }
    refrescarTienda(prod.store);
  };
  const activarEnReserva = async (prod: Product) => {
    setOpcionesCero(null);
    // Queda Activo (interruptor prendido) y siempre en reserva. Con stock 0 y Activo se contaría como ilimitado, por eso stock null.
    if (!tiendaConReservas(prod.store)) {
      const ok = window.confirm('Las reservas están apagadas en esta tienda.\n\n¿Prenderlas ahora? El producto saldrá con «Reservar por WhatsApp».');
      if (!ok) return;
      const { error: errTienda } = await supabase.from('stores').update({ reserva_activa: true }).eq('slug', prod.store);
      if (errTienda) { alert('No se pudieron prender las reservas: ' + errTienda.message); return; }
      setDbStores((prev) => prev.map((x: any) => x.slug === prod.store ? { ...x, reserva_activa: true } : x));
    }
    setProducts(prev => prev.map(p => p.id === prod.id ? { ...p, status: 'Activo', stock: null as unknown as number, reserva: true } : p));
    const { error } = await supabase.from('products').update({ status: 'Activo', stock: null, reserva: true }).eq('id', prod.id);
    if (error) { alert('No se pudo activar: ' + error.message); await fetchProducts(); return; }
    refrescarTienda(prod.store);
  };

  const toggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'Activo' ? 'Agotado' : 'Activo';
    // Con inventario, un producto en 0 unidades no se reactiva a mano: con stock 0 y "Activo" contaría como ilimitado
    // (ver stockIlimitado) y se vendería sin tope. Primero se ingresa mercadería (botón + de la columna Stock).
    const prod = products.find(p => p.id === id);
    if (newStatus === 'Activo' && prod && tiendaTiene(prod.store, 'inventario') && prod.stock === 0) {
      setOpcionesCero(prod);
      return;
    }
    setProducts(prev => prev.map(p => p.id === id ? { ...p, status: newStatus } : p));
    try {
      const { error } = await supabase.from('products').update({ status: newStatus }).eq('id', id);
      if (error) throw error;
      const tiendaDelProducto = products.find(p => p.id === id)?.store;
      if (tiendaDelProducto) refrescarTienda(tiendaDelProducto);
    } catch (error) {
      console.error('Error updating status:', error);
      setProducts(prev => prev.map(p => p.id === id ? { ...p, status: currentStatus } : p));
      alert('Error al actualizar el estado.');
    }
  };

  // Equipo de la caja: los vendedores propios de cada negocio (columna stores.vendedores).
  const equipo: string[] = (dbStores.find((s: any) => s.slug === focusedStore)?.vendedores as string[] | null | undefined) ?? [];
  const guardarEquipo = async (lista: string[]) => {
    const { error } = await supabase.from('stores').update({ vendedores: lista }).eq('slug', focusedStore);
    if (error) { alert('No se pudo guardar el equipo: ' + error.message + '\n\nSi dice que falta la columna "vendedores", falta correr la migración (supabase_setup.sql).'); return; }
    setDbStores(prev => prev.map((s: any) => s.slug === focusedStore ? { ...s, vendedores: lista } : s));
  };
  const agregarVendedor = async () => {
    const nombre = nuevoVendedor.trim();
    if (!nombre || equipo.some(n => n.toLowerCase() === nombre.toLowerCase()) || nombre.toLowerCase() === 'administrador') { setNuevoVendedor(''); return; }
    await guardarEquipo([...equipo, nombre]);
    setPosSeller(nombre);
    setNuevoVendedor('');
  };
  const quitarVendedor = async (nombre: string) => {
    await guardarEquipo(equipo.filter(n => n !== nombre));
    if (posSeller === nombre) setPosSeller('Administrador');
  };
  // Al cambiar de tienda, el vendedor elegido ya no aplica.
  useEffect(() => { setPosSeller('Administrador'); setIsEquipoOpen(false); }, [focusedStore]);

  const panelEquipo = isEquipoOpen ? (
    <div className="p-2 border-b border-[#e1e3e4]/10 bg-white flex flex-col gap-1.5">
      <h4 className="text-[8px] font-extrabold text-gray-400 uppercase tracking-widest">Mi equipo</h4>
      {equipo.length === 0 ? (
        <p className="text-[10px] text-gray-500">Agrega a quienes cobran en tu local. Aparecerán como vendedor en cada boleta.</p>
      ) : (
        <div className="flex flex-wrap gap-1">
          {equipo.map(n => (
            <span key={n} className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 bg-[#ffece9]/60 border border-[#e1e3e4]/40 rounded-full text-[10px] font-semibold text-gray-700">
              {n}
              <button type="button" onClick={() => quitarVendedor(n)} title={`Quitar a ${n}`} className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-white text-gray-400 hover:text-[#8c0009] cursor-pointer">
                <span className="material-symbols-outlined text-[12px]">close</span>
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-1">
        <input
          type="text"
          value={nuevoVendedor}
          onChange={(e) => setNuevoVendedor(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregarVendedor(); } }}
          placeholder="Nombre del vendedor"
          className="flex-1 min-w-0 px-1.5 py-0.5 bg-[#ffece9]/40 border border-[#e1e3e4]/30 rounded text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--tienda-color)] h-7"
        />
        <button type="button" onClick={agregarVendedor} className="px-2 h-7 rounded bg-[var(--tienda-color)] text-white text-[10px] font-bold cursor-pointer">Agregar</button>
      </div>
    </div>
  ) : null;

  // Inventario: "Ingresar mercadería" suma unidades al stock de un producto con stock controlado.
  // Si estaba Agotado por llegar a 0, vuelve a Activo.
  const agregarStock = async (p: Product) => {
    const txt = window.prompt(`¿Cuántas unidades entraron de "${p.name}"?`, '10');
    if (txt == null) return;
    const n = parseInt(txt, 10);
    if (isNaN(n) || n <= 0) { alert('Escribe un número mayor a 0.'); return; }
    // Costo de esta compra (opcional): cada ingreso queda como un lote con su propio costo. Vacío = el costo que ya tiene el producto.
    const txtCosto = window.prompt(`¿A cuánto te costó cada unidad de esta compra? (S/, opcional)${p.costo != null ? `\nSi lo dejas vacío se usa S/ ${p.costo}.` : ''}`, p.costo != null ? String(p.costo) : '');
    if (txtCosto == null) return;
    const costoLote = txtCosto.trim() === '' ? null : Number(txtCosto.replace(',', '.'));
    if (costoLote != null && (!Number.isFinite(costoLote) || costoLote < 0)) { alert('Escribe un costo válido, o déjalo vacío.'); return; }
    const { fallidos } = await moverStock(supabase, {
      store: p.store,
      motivo: 'ingreso',
      usuario: user.email ?? null,
      lineas: [{ id: p.id, name: p.name, delta: n, costo: costoLote }],
    });
    if (fallidos.length) { alert('No se pudo ingresar la mercadería. Inténtalo de nuevo.'); return; }
    // Con mercadería nueva se vende normal: se quita la marca «siempre en reserva».
    if (p.reserva === true) await supabase.from('products').update({ reserva: null }).eq('id', p.id);
    refrescarTienda(p.store);
    await fetchProducts();
  };

  // Celda de stock de la tabla y de las tarjetas de Productos (solo con el módulo de inventario).
  const celdaStock = (p: Product) => {
    if (!tiendaTiene(p.store, 'inventario')) return <span className="text-xs text-gray-300">—</span>;
    if (p.reserva === true && p.status === 'Activo' && stockIlimitado(p)) {
      return (
        <button type="button" onClick={() => setOpcionesCero(p)} title="Cambiar stock" className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-violet-50 text-violet-700 border border-violet-100/80 cursor-pointer hover:bg-violet-100">
          <span className="material-symbols-outlined text-[13px]">event_available</span>
          Solo reserva
        </button>
      );
    }
    if (stockIlimitado(p)) {
      return (
        <button type="button" onClick={() => setOpcionesCero(p)} title="Cambiar stock" className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100/80 cursor-pointer hover:bg-emerald-100">
          <span className="material-symbols-outlined text-[13px]">all_inclusive</span>
          Ilimitado
        </button>
      );
    }
    const sin = p.stock <= 0;
    const bajo = !sin && p.stock <= STOCK_BAJO;
    const estilo = sin
      ? 'bg-red-50 text-red-600 border-red-100/80'
      : bajo ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-blue-50 text-blue-700 border-blue-100/80';
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${estilo}`}>
          <span className="material-symbols-outlined text-[13px]">{sin ? 'block' : bajo ? 'warning' : 'inventory_2'}</span>
          {sin ? 'Sin stock' : bajo ? `Quedan ${p.stock}` : `${p.stock} unid.`}
        </span>
        <button
          type="button"
          onClick={() => agregarStock(p)}
          title="Ingresar mercadería"
          className="w-6 h-6 flex items-center justify-center rounded-full border border-gray-200 text-gray-500 hover:text-[var(--tienda-color)] hover:border-[var(--tienda-color)]/40 transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[14px]">add</span>
        </button>
      </span>
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) agregarFotos(Array.from(e.target.files));
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fotos.length === 0) {
      alert("Por favor selecciona al menos una foto");
      return;
    }
    setIsSaving(true);

    try {
      // 1. Subir las fotos nuevas (las que ya venían del producto no se vuelven a subir)
      const folder = `product-images/${newProduct.store.replace(/\s+/g, '-').toLowerCase()}`;
      const urlsFotos = await Promise.all(fotos.map((f) => (f.file ? uploadFile(f.file, folder) : Promise.resolve(f.url))));
      const finalImageUrl = urlsFotos[0];

      // 2. Calcular stock y status
      let finalStock: number | null = null;
      let finalStatus = newProduct.status || 'Activo';

      if (newProduct.stockType === 'limitado' && tiendaTiene(newProduct.store, 'inventario')) {
        const parsed = parseInt(newProduct.stockQuantity, 10);
        finalStock = isNaN(parsed) ? 0 : Math.max(0, parsed);
        if (finalStock === 0) {
          finalStatus = 'Agotado';
        } else if (finalStatus === 'Agotado' && editingProductId) {
          // Si estaba Agotado porque se le acabó el stock y ahora le cargan unidades, vuelve a Activo.
          const antes = products.find(x => x.id === editingProductId);
          if (antes && antes.status === 'Agotado' && !(antes.stock > 0)) finalStatus = 'Activo';
        }
      } else {
        finalStock = null; // null = ilimitado / siempre disponible
      }

      // El enlace de ubicación de un terreno y la comisión de afiliado se guardan en la descripción
      let descBase = newProduct.desc.trim();
      if (newProduct.afiliado && newProduct.afiliadoComision) {
        descBase = `${descBase} [afiliado:${newProduct.afiliadoComision}%]`.trim();
      }
      const descripcionFinal = esTerreno && newProduct.ubicacion.trim()
        ? `${descBase}\n${newProduct.ubicacion.trim()}`.trim()
        : descBase;

      // Oferta: precio rebajado (menor al normal) y, si quiere, hasta qué día. Los campos solo se mandan si hay
      // oferta o si el producto tenía una que se está quitando (así guardar un producto normal no depende del SQL).
      // Presentaciones (100 g / 250 g / 1 kg…): filas con etiqueta y precio válidos. Si hay, `price` guarda la más barata
      // ("Desde S/ …") y no se usa oferta (cada medida ya tiene su precio).
      // Se guardan de menor a mayor cantidad (1 unidad, 2, 3, 12…), sin importar el orden en que se escribieron.
      const presLimpias = ordenarPresentaciones(leerPresentaciones(newProduct.presentaciones.map((x) => ({
        label: x.label,
        price: parseFloat(x.price),
        promo: x.promo === true,
        preciosMoneda: x.preciosMoneda,
        // Con una sola foto no hay galería que enlazar.
        imagen: urlsFotos.length > 1 && x.fotoIdx != null ? urlsFotos[x.fotoIdx] : undefined,
      }))));
      if (newProduct.presentaciones.some((x) => (x.label.trim() || x.price.trim()) && !(x.label.trim() && parseFloat(x.price) > 0))) {
        throw new Error('Cada presentación necesita un nombre (ej. 250 g) y un precio mayor a 0. Completa o quita las filas vacías.');
      }
      const hayPres = presLimpias.length > 0;
      const precioNormal = hayPres ? precioDesde(presLimpias) : (precioOpcional ? (parseFloat(newProduct.price) || 0) : parseFloat(newProduct.price));
      const precioOfertaNum = hayPres ? 0 : parseFloat(newProduct.precioOferta);
      const hayOferta = !hayPres && newProduct.precioOferta.trim() !== '' && precioOfertaNum > 0;
      if (hayOferta && !(precioOfertaNum < precioNormal)) throw new Error('El precio en oferta debe ser menor al precio normal.');
      const productoPrevio = editingProductId ? products.find(x => x.id === editingProductId) : undefined;
      const camposOferta = hayOferta || productoPrevio?.precio_oferta
        ? { precio_oferta: hayOferta ? precioOfertaNum : null, oferta_hasta: hayOferta && newProduct.ofertaHasta ? newProduct.ofertaHasta : null }
        : {};
      // Igual que la oferta: la columna solo se manda si hay presentaciones o si el producto tenía y se le quitan.
      const camposPres = hayPres || (productoPrevio?.presentaciones?.length ?? 0) > 0
        ? { [COL_PRESENTACIONES]: hayPres ? presLimpias : null }
        : {};
      // Precios en otras monedas (US$, MX$…): solo se mandan si hay alguno o si el producto ya tenía (para poder quitarlos).
      // Un producto con presentaciones tiene un precio por medida: ahí no aplica.
      const preciosMon = hayPres ? {} : normalizarPreciosMoneda(newProduct.preciosMoneda);
      const hayPreciosMon = Object.keys(preciosMon).length > 0;
      const camposMoneda = hayPreciosMon || Object.keys(normalizarPreciosMoneda(productoPrevio?.precios_moneda)).length > 0
        ? { [COL_PRECIOS_MONEDA]: hayPreciosMon ? preciosMon : null }
        : {};
      // IGV por producto: solo se manda si eligió 'con'/'sin' o si el producto ya tenía uno (para poder volver a "según la tienda").
      const camposIgv = newProduct.igv || productoPrevio?.igv
        ? { igv: newProduct.igv || null }
        : {};
      // Igual que arriba: la columna solo se manda si está marcado o si el producto ya la tenía (para poder destildarla).
      const camposServicio = newProduct.esServicio || productoPrevio?.es_servicio
        ? { es_servicio: newProduct.esServicio }
        : {};
      // Reserva por producto: solo se manda si se eligió «siempre» o «nunca», o si ya tenía una (para poder volver a «automática»).
      if (newProduct.reserva === 'si' && !tiendaConReservas(newProduct.store)) {
        const { error: errRes } = await supabase.from('stores').update({ reserva_activa: true }).eq('slug', newProduct.store);
        if (!errRes) setDbStores((prev) => prev.map((x: any) => x.slug === newProduct.store ? { ...x, reserva_activa: true } : x));
      }
      const camposReserva = newProduct.reserva || productoPrevio?.reserva != null
        ? { reserva: newProduct.reserva === 'si' ? true : newProduct.reserva === 'no' ? false : null }
        : {};
      // Combo: la columna solo se manda si está marcado o si el producto ya la tenía (para poder destildarla).
      const camposCombo = newProduct.esCombo || productoPrevio?.es_combo
        ? { es_combo: newProduct.esCombo }
        : {};
      // Costo por unidad (opcional): solo se manda si se escribió algo o si el producto ya tenía uno (para poder borrarlo).
      const costoNum = newProduct.costo.trim() === '' ? null : Math.max(0, Number(newProduct.costo.replace(',', '.')));
      const camposCosto = newProduct.costo.trim() !== '' || productoPrevio?.costo != null
        ? { costo: costoNum != null && Number.isFinite(costoNum) ? costoNum : null }
        : {};
      // Igual que arriba: solo se manda si hay más de una foto o si el producto ya tenía galería (para poder achicarla a una sola).
      const camposFotos = urlsFotos.length > 1 || (productoPrevio?.images?.length ?? 0) > 0
        ? { images: urlsFotos.length > 1 ? urlsFotos : null }
        : {};
      // Comisión de afiliados Boga Network: 10%, 15%, 20%, 30%
      const camposAfiliado = newProduct.afiliado
        ? { afiliado_comision: Number(newProduct.afiliadoComision) || 15 }
        : (productoPrevio as any)?.afiliado_comision != null
          ? { afiliado_comision: null }
          : {};

      // Tope de productos del plan: se avisa acá con un mensaje claro (la base también lo hace cumplir).
      if (!editingProductId) {
        const tope = topeDeTienda(newProduct.store);
        const lleva = products.filter((x) => x.store === newProduct.store).length;
        if (tope != null && lleva >= tope) throw new Error(`Tu plan permite hasta ${tope.toLocaleString('es-PE')} productos y ya tienes ${lleva}. Pasa a un plan mayor para agregar más.`);
      }

      // 3. Guardar en la base de datos
      let idGuardado: string | null = editingProductId;
      if (editingProductId) {
        let { error: dbError } = await supabase.from('products').update({
          name: newProduct.name,
          store: newProduct.store,
          price: precioNormal,
          category: newProduct.category,
          subcategory: newProduct.subcategory,
          image: finalImageUrl,
          description: descripcionFinal,
          ...camposOferta,
          ...camposPres,
          ...camposMoneda,
          ...camposServicio,
          ...camposReserva,
          ...camposCombo,
          ...camposCosto,
          ...camposFotos,
          ...camposIgv,
          ...camposAfiliado,
          // Sin módulo de inventario no se toca el stock guardado (por si lo vuelven a prender).
          ...(tiendaTiene(newProduct.store, 'inventario') ? { stock: finalStock } : {}),
          status: finalStatus,
        }).eq('id', editingProductId);

        if (dbError && dbError.message?.toLowerCase().includes('afiliado_comision')) {
          const resRetry = await supabase.from('products').update({
            name: newProduct.name,
            store: newProduct.store,
            price: precioNormal,
            category: newProduct.category,
            subcategory: newProduct.subcategory,
            image: finalImageUrl,
            description: descripcionFinal,
            ...camposOferta,
            ...camposPres,
            ...camposMoneda,
            ...camposServicio,
            ...camposReserva,
            ...camposCombo,
            ...camposCosto,
            ...camposFotos,
            ...camposIgv,
            ...(tiendaTiene(newProduct.store, 'inventario') ? { stock: finalStock } : {}),
            status: finalStatus,
          }).eq('id', editingProductId);
          dbError = resRetry.error;
        }

        if (dbError) throw dbError;

        // Se ve el cambio de inmediato en la lista, sin esperar a volver a pedirla.
        setProducts((prev) => prev.map((x) => x.id !== editingProductId ? x : {
          ...x,
          name: newProduct.name,
          store: newProduct.store,
          price: precioNormal,
          category: newProduct.category,
          subcategory: newProduct.subcategory,
          image: finalImageUrl,
          description: descripcionFinal,
          status: finalStatus,
          afiliado_comision: newProduct.afiliado ? Number(newProduct.afiliadoComision) || 15 : null,
          ...(tiendaTiene(newProduct.store, 'inventario') ? { stock: finalStock as number } : {}),
          ...camposOferta,
          ...camposPres,
          ...camposMoneda,
          ...camposServicio,
          ...camposReserva,
          ...camposCombo,
          ...camposCosto,
          ...camposFotos,
          ...camposIgv,
        } as Product));

        // Con inventario, un cambio de stock hecho a mano queda como "ajuste" en el historial.
        if (tiendaTiene(newProduct.store, 'inventario')) {
          const antes = products.find(x => x.id === editingProductId);
          if (antes && finalStock !== null && !stockIlimitado(antes) && finalStock !== antes.stock) {
            await registrarMovimientos(supabase, [{
              store: newProduct.store,
              product_id: editingProductId,
              product_name: newProduct.name,
              delta: finalStock - (antes.stock || 0),
              stock_despues: finalStock,
              motivo: 'ajuste',
              usuario: user.email ?? null,
            }]);
          }
        }
      } else {
        let { data: creado, error: dbError } = await supabase.from('products').insert([
          {
            name: newProduct.name,
            store: newProduct.store,
            price: precioNormal,
            category: newProduct.category,
            subcategory: newProduct.subcategory,
            image: finalImageUrl,
            description: descripcionFinal,
            ...camposOferta,
            ...camposPres,
            ...camposMoneda,
            ...camposServicio,
            ...camposReserva,
            ...camposCombo,
            ...camposCosto,
            ...camposFotos,
            ...camposIgv,
            ...camposAfiliado,
            stock: finalStock,
            status: finalStatus,
          }
        ]).select().single();

        if (dbError && dbError.message?.toLowerCase().includes('afiliado_comision')) {
          const resRetry = await supabase.from('products').insert([
            {
              name: newProduct.name,
              store: newProduct.store,
              price: precioNormal,
              category: newProduct.category,
              subcategory: newProduct.subcategory,
              image: finalImageUrl,
              description: descripcionFinal,
              ...camposOferta,
              ...camposPres,
              ...camposMoneda,
              ...camposServicio,
              ...camposReserva,
              ...camposCombo,
              ...camposCosto,
              ...camposFotos,
              ...camposIgv,
              stock: finalStock,
              status: finalStatus,
            }
          ]).select().single();
          creado = resRetry.data;
          dbError = resRetry.error;
        }

        if (dbError) throw dbError;
        // Aparece en la lista de inmediato, sin esperar a que se vuelva a pedir todo.
        if (creado) {
          (creado as any).afiliado_comision = newProduct.afiliado ? Number(newProduct.afiliadoComision) || 15 : null;
          setProducts((prev) => [creado as Product, ...prev.filter((x) => x.id !== (creado as Product).id)]);
        }
        idGuardado = (creado as Product | null)?.id ?? null;
      }

      // Código de barras (columna aparte, solo si la tienda tiene caja): se guarda si lo escribió o si el producto ya tenía uno.
      if (idGuardado && tiendaTiene(newProduct.store, 'pos') && (newProduct.codigoBarras.trim() || editingProductId)) {
        const { error: errCodigo } = await supabase.from('products').update({ codigo_barras: newProduct.codigoBarras.trim() || null }).eq('id', idGuardado);
        if (errCodigo && newProduct.codigoBarras.trim()) alert('El producto se guardó, pero no se pudo guardar el código de barras: ' + errCodigo.message + '\n(Falta correr el SQL del código de barras en Supabase.)');
      }

      // Éxito: se cierra el formulario ya (antes esperaba a volver a pedir TODA la lista) y se refresca en segundo plano.
      const tiendaGuardada = newProduct.store;
      const seguir = crearOtroRef.current && !editingProductId;
      crearOtroRef.current = false;
      if (seguir) {
        // Se queda abierto con los mismos datos: solo cambian el nombre y la foto del siguiente producto.
        setAvisoCreado(newProduct.name);
        setNewProduct((prev) => ({ ...prev, name: '', image: '' }));
        setFotos([]);
        document.getElementById('form-producto-dueno')?.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setAvisoCreado('');
        setIsModalOpen(false);
        resetForm();
      }
      // Se espera a que la caché del catálogo se refresque (el formulario ya se cerró arriba): si el cliente abre la tienda
      // justo después de guardar, ya no ve la copia vieja.
      await refrescarTienda(tiendaGuardada);
      fetchProducts(undefined, true);

    } catch (error: any) {
      console.error('Error saving product:', error);
      alert('Hubo un error al guardar: ' + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProductId(product.id);
    // stock 0 con estado Activo = "no se cargó" (es el valor por defecto de la base), no "agotado": abrirlo a
    // editar no debe convertirlo en stock limitado con 0 (al guardar quedaría marcado como Agotado).
    const hasFixedStock = !stockIlimitado(product);
    const comisionMatch = (product.description || '').match(RE_AFILIADO);
    const pctAfiliado = product.afiliado_comision != null
      ? Number(product.afiliado_comision)
      : comisionMatch ? parseInt(comisionMatch[1], 10) : null;

    setNewProduct({
      name: product.name,
      store: product.store,
      price: product.price.toString(),
      category: product.category,
      subcategory: product.subcategory || '',
      image: product.image,
      desc: (product.description || '').replace(RE_MAPS, '').replace(RE_AFILIADO, '').trim(),
      stockType: hasFixedStock ? 'limitado' : 'ilimitado',
      stockQuantity: hasFixedStock ? product.stock.toString() : '',
      status: product.status || 'Activo',
      ubicacion: (product.description || '').match(RE_MAPS)?.[0] ?? '',
      igv: normalizarIgv(product.igv) ?? '',
      precioOferta: product.precio_oferta ? String(product.precio_oferta) : '',
      ofertaHasta: product.oferta_hasta ? product.oferta_hasta.slice(0, 10) : '',
      presentaciones: leerPresentaciones(product.presentaciones).map((x) => ({
        label: x.label,
        price: String(x.price),
        promo: x.promo === true,
        preciosMoneda: x.preciosMoneda ? Object.fromEntries(Object.entries(x.preciosMoneda).map(([c, n]) => [c, String(n)])) : undefined,
        fotoIdx: x.imagen && (product.images?.indexOf(x.imagen) ?? -1) >= 0 ? product.images!.indexOf(x.imagen) : undefined,
      })),
      preciosMoneda: Object.fromEntries(Object.entries(normalizarPreciosMoneda(product.precios_moneda)).map(([c, n]) => [c, String(n)])),
      esServicio: product.es_servicio === true,
      esCombo: product.es_combo === true,
      costo: product.costo != null ? String(product.costo) : '',
      reserva: product.reserva === true ? 'si' : product.reserva === false ? 'no' : '',
      codigoBarras: '',
      afiliado: pctAfiliado !== null && pctAfiliado > 0,
      afiliadoComision: pctAfiliado || 15,
    });
    setFotos(
      product.images?.length ? product.images.map((url) => ({ url })) : product.image ? [{ url: product.image }] : []
    );
    setIsModalOpen(true);
    // El código de barras no viaja en la lista (columna aparte): se pide solo para este producto. Sin el SQL, no hay nada que mostrar.
    if (tiendaTiene(product.store, 'pos')) {
      supabase.from('products').select('codigo_barras').eq('id', product.id).maybeSingle().then(({ data }) => {
        const cod = (data as { codigo_barras?: string | null } | null)?.codigo_barras;
        if (cod) setNewProduct((prev) => ({ ...prev, codigoBarras: cod }));
      });
    }
  };

  // Planes comerciales: de ahí sale el tope de productos de cada tienda (la base lo hace cumplir; esto avisa antes).
  const [planesTope, setPlanesTope] = useState<PlanComercial[]>([]);
  useEffect(() => { cargarPlanes(supabase).then((rp) => setPlanesTope(rp.planes)); }, []);
  const topeDeTienda = (slug: string): number | null => {
    const t = dbStores.find((x: any) => x.slug === slug);
    return t ? planDeTienda(t, planesTope)?.max_productos ?? null : null;
  };

  // ── Cobro con cámara (POS) ──
  const [escanerPosAbierto, setEscanerPosAbierto] = useState(false);
  const [escanerCodigoAbierto, setEscanerCodigoAbierto] = useState(false);
  const codigosPos = useRef<Record<string, string> | null>(null);   // código de barras → id de producto, de la tienda del POS
  const abrirEscanerPos = async () => {
    codigosPos.current = null;
    setEscanerPosAbierto(true);
    const { data, error } = await supabase.from('products').select('id,codigo_barras').eq('store', focusedStore).not('codigo_barras', 'is', null);
    if (error) { codigosPos.current = {}; return; }
    codigosPos.current = Object.fromEntries((data as { id: string; codigo_barras: string }[]).map((r) => [String(r.codigo_barras).trim(), r.id]));
  };
  // Etiquetas con código de barras (PDF para imprimir). A los productos sin código se les puede crear uno interno (EAN-13 que empieza en 2).
  const [haciendoEtiquetas, setHaciendoEtiquetas] = useState(false);
  const imprimirEtiquetas = async () => {
    if (!focusedStore || haciendoEtiquetas) return;
    const lista = products.filter((p) => p.store === focusedStore);
    if (lista.length === 0) { alert('Esta tienda todavía no tiene productos.'); return; }
    setHaciendoEtiquetas(true);
    try {
      const { data, error } = await supabase.from('products').select('id,codigo_barras').eq('store', focusedStore);
      if (error) throw new Error('Falta correr el SQL del código de barras en Supabase.');
      const codigos: Record<string, string> = {};
      const usados = new Set<string>();
      ((data ?? []) as { id: string; codigo_barras: string | null }[]).forEach((r) => {
        const c = (r.codigo_barras ?? '').trim();
        if (c) { codigos[r.id] = c; usados.add(c); }
      });
      const sin = lista.filter((p) => !codigos[p.id]);
      if (sin.length > 0 && window.confirm(`${sin.length} producto(s) no tienen código de barras. ¿Les creo uno interno a cada uno? Sirve para cobrar e ingresar mercadería con la cámara.`)) {
        for (const p of sin) {
          let c = generarEan13Interno();
          while (usados.has(c)) c = generarEan13Interno();
          usados.add(c);
          const { error: e2 } = await supabase.from('products').update({ codigo_barras: c }).eq('id', p.id);
          if (!e2) codigos[p.id] = c;
        }
      }
      const items = lista.filter((p) => codigos[p.id]).map((p) => ({ name: p.name, price: precioOfertaVigente(p) ?? p.price, codigo: codigos[p.id] }));
      if (items.length === 0) { alert('Ningún producto tiene código para imprimir.'); return; }
      const { etiquetasPDF } = await import('@/lib/etiquetasPdf');
      const nombreTienda = stores[focusedStore]?.name || focusedStore;
      const doc = await etiquetasPDF(items, nombreTienda);
      doc.save(`Etiquetas_${textoPdf(nombreTienda).replace(/[^\w-]+/g, '_')}.pdf`);
    } catch (e) {
      alert('No se pudieron preparar las etiquetas: ' + ((e as Error)?.message || 'error desconocido'));
    } finally {
      setHaciendoEtiquetas(false);
    }
  };

  // Ingreso de mercadería con la cámara: cada escaneo suma 1 unidad al stock (para más, el "+" de la fila). Queda en el historial.
  const [escanerIngresoAbierto, setEscanerIngresoAbierto] = useState(false);
  // Al escanear un código nuevo se abre la MISMA tarjeta de «Agregar producto» con el código ya puesto; al guardarla o cerrarla se vuelve a la cámara.
  const volverALaCamara = useRef(false);
  const abrirEscanerIngreso = async () => {
    codigosPos.current = null;
    setEscanerIngresoAbierto(true);
    const { data, error } = await supabase.from('products').select('id,codigo_barras').eq('store', focusedStore).not('codigo_barras', 'is', null);
    codigosPos.current = error ? {} : Object.fromEntries((data as { id: string; codigo_barras: string }[]).map((r) => [String(r.codigo_barras).trim(), r.id]));
  };
  useEffect(() => {
    if (isModalOpen || !volverALaCamara.current) return;
    volverALaCamara.current = false;
    abrirEscanerIngreso();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModalOpen]);
  const alEscanearIngreso = async (codigo: string): Promise<{ ok: boolean; mensaje: string }> => {
    for (let i = 0; i < 20 && codigosPos.current === null; i++) await new Promise((r) => setTimeout(r, 100));
    const id = codigosPos.current?.[codigo];
    const producto = id ? products.find((p) => p.id === id) : undefined;
    if (!producto) {
      // Código nuevo: se abre la tarjeta de «Agregar producto» (la de siempre) con este código; al cerrarla vuelve la cámara.
      volverALaCamara.current = true;
      setEscanerIngresoAbierto(false);
      resetForm();
      setNewProduct((prev) => ({ ...prev, store: focusedStore, codigoBarras: codigo }));
      setIsModalOpen(true);
      return { ok: true, mensaje: `Código nuevo ${codigo}` };
    }
    if (stockIlimitado(producto)) return { ok: false, mensaje: `${producto.name}: tiene stock ilimitado, no se controla. Ponle una cantidad en el producto.` };
    const { fallidos } = await moverStock(supabase, { store: producto.store, motivo: 'ingreso', usuario: user.email ?? null, lineas: [{ id: producto.id, name: producto.name, delta: 1 }] });
    if (fallidos.length) return { ok: false, mensaje: `No se pudo sumar ${producto.name}. Intenta de nuevo.` };
    setProducts((prev) => prev.map((x) => x.id !== producto.id ? x : { ...x, stock: (x.stock || 0) + 1, status: x.status === 'Agotado' ? 'Activo' : x.status }));
    refrescarTienda(producto.store);
    return { ok: true, mensaje: `${producto.name}: +1 (ahora ${(producto.stock || 0) + 1})` };
  };
  const alEscanearPos = async (codigo: string): Promise<{ ok: boolean; mensaje: string }> => {
    // Si todavía se están pidiendo los códigos, espera un momento.
    for (let i = 0; i < 20 && codigosPos.current === null; i++) await new Promise((r) => setTimeout(r, 100));
    const id = codigosPos.current?.[codigo];
    const producto = id ? products.find((p) => p.id === id) : undefined;
    if (!producto) return { ok: false, mensaje: `El código ${codigo} no está registrado en ningún producto de esta tienda.` };
    if (producto.status === 'Agotado') return { ok: false, mensaje: `${producto.name}: agotado.` };
    // Con inventario no se vende más de lo que hay (addToCart lo ignoraría en silencio y el lector diría "agregado").
    const enCarro = posCart.find((i) => i.product.id === producto.id)?.quantity ?? 0;
    if (tiendaTiene(producto.store, 'inventario') && !stockIlimitado(producto) && enCarro + 1 > producto.stock) {
      return { ok: false, mensaje: `${producto.name}: solo quedan ${producto.stock}, ya están en el carrito.` };
    }
    addToCart(producto);
    return { ok: true, mensaje: `${producto.name} agregado` };
  };

  // Duplicar: abre el formulario con todo lo del producto (categoría, precio, presentaciones, oferta, combo…) pero como
  // producto NUEVO y sin foto. Sirve para el mismo producto en otro color o sabor: solo cambian el nombre y la foto.
  const handleDuplicate = (product: Product) => {
    handleEdit(product);
    setEditingProductId(null);
    // Sin fotos, las opciones no pueden seguir enlazadas a la foto del original.
    setNewProduct((prev) => ({ ...prev, name: `${product.name} (copia)`, image: '', presentaciones: prev.presentaciones.map(({ fotoIdx, ...resto }) => resto) }));
    setFotos([]);
  };

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`¿Estás seguro de que deseas eliminar "${name}"? Esta acción no se puede deshacer.`)) {
      setIsDeleting(id);
      try {
        const tiendaDelProducto = products.find(p => p.id === id)?.store;
        const { error } = await supabase.from('products').delete().eq('id', id);
        if (error) throw error;
        if (tiendaDelProducto) refrescarTienda(tiendaDelProducto);
        setProducts((prev) => prev.filter((p) => p.id !== id));
        fetchProducts(undefined, true);
      } catch (error: any) {
        alert('Error al eliminar: ' + error.message);
      } finally {
        setIsDeleting(null);
      }
    }
  };

  const getBase64Image = async (url: string): Promise<string | null> => {
    try {
      // fotos.bogahub.app (R2) no manda cabeceras CORS: pedir la imagen directo desde el navegador
      // falla siempre ("Failed to fetch"), por eso el PDF salía sin fotos. Mismo arreglo que ya
      // existe para sacar la paleta de colores del logo (ver lib/extractThemeClient.ts).
      const remota = /^https?:\/\//i.test(url) && typeof window !== 'undefined' && new URL(url).origin !== window.location.origin;
      const res = await fetch(remota ? `/api/img-proxy?u=${encodeURIComponent(url)}` : url);
      const blob = await res.blob();
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  };

  // Datos de marca del QR: el mismo bloque se pinta en el modal y se dibuja en el PNG descargable.
  const qrMarca = (() => {
    const t = selectedStore !== 'all' ? stores[selectedStore] : undefined;
    return {
      nombre: t?.name || 'BogaHub',
      logo: t?.logoImage as string | undefined,
      etiqueta: t ? 'Escanea y pide' : 'Escanea y explora',
      url: selectedStore === 'all' ? `${siteOrigin}/explore` : urlDeTienda(selectedStore),
    };
  })();

  // PNG del QR con el mismo diseño del modal (franja de color + logo + nombre + QR + leyenda).
  const descargarQRPNG = async () => {
    const svg = document.querySelector('#qr-container svg');
    if (!svg) return;
    try {
      const svgData = new XMLSerializer().serializeToString(svg);
      const qrImg = await new Promise<HTMLImageElement>((ok, fail) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = () => fail(new Error('No se pudo dibujar el QR'));
        i.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
      });
      const logo = await cargarImagenPdf(qrMarca.logo, 200);
      const logoImg = logo ? await new Promise<HTMLImageElement | null>((ok) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = () => ok(null);
        i.src = logo.data;
      }) : null;

      const W = 640, H = 820;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      // Franja de marca
      ctx.fillStyle = colorPanel;
      ctx.fillRect(0, 0, W, 150);
      // Logo completo (sin recortar) sobre una caja blanca del tamaño de su forma
      let textoX = 30;
      if (logoImg) {
        const alto = 96, ancho = Math.min(220, Math.max(96, (logoImg.width / logoImg.height) * (alto - 16) + 16));
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(30, 27, ancho, alto, 20);
        ctx.fill();
        const r = Math.min((ancho - 16) / logoImg.width, (alto - 16) / logoImg.height);
        ctx.drawImage(logoImg, 30 + (ancho - logoImg.width * r) / 2, 27 + (alto - logoImg.height * r) / 2, logoImg.width * r, logoImg.height * r);
        textoX = 30 + ancho + 24;
      }
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '700 20px sans-serif';
      ctx.fillText(qrMarca.etiqueta.toUpperCase(), textoX, 62);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 36px sans-serif';
      let nombre = qrMarca.nombre;
      while (ctx.measureText(nombre).width > W - textoX - 30 && nombre.length > 4) nombre = nombre.slice(0, -2);
      ctx.fillText(nombre === qrMarca.nombre ? nombre : nombre + '…', textoX, 108);

      // QR en caja con borde
      const box = 440, bx = (W - box) / 2, by = 205;
      ctx.strokeStyle = colorPanel + '33';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(bx, by, box, box, 28);
      ctx.stroke();
      ctx.drawImage(qrImg, bx + 20, by + 20, box - 40, box - 40);

      ctx.fillStyle = '#727785';
      ctx.font = '600 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Escanea con la cámara de tu celular', W / 2, by + box + 50);
      ctx.fillStyle = '#9aa0ad';
      ctx.font = '500 18px sans-serif';
      ctx.fillText(qrMarca.url.replace(/^https?:\/\//, ''), W / 2, by + box + 84);

      const a = document.createElement('a');
      a.download = `QR_${selectedStore === 'all' ? 'bogahub' : selectedStore}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
    } catch (e) {
      console.error(e);
      alert('No se pudo generar el QR para descargar.');
    }
  };

  // Catálogo en PDF: logo y datos de la tienda arriba, productos agrupados por categoría con su foto.
  const exportStoreMenuPDF = async (storeSlug: string) => {
    if (isExporting) return;
    const storeObj = Object.values(stores).find(s => s.slug === storeSlug);
    if (!storeObj) return;

    setIsExporting(true);
    try {
      const storeProducts = products.filter(p => p.store === storeSlug);
      if (storeProducts.length === 0) {
        alert('Esta tienda todavía no tiene productos para exportar.');
        return;
      }

      const doc = new jsPDF();
      const pageW = doc.internal.pageSize.getWidth();
      const [r, g, b] = hexToRgb(colorPanel);

      // Se cargan el logo y las fotos antes de dibujar (en JPEG: jsPDF no lee WebP).
      const logo = await cargarImagenPdf(storeObj.logoImage, 300);
      const imagesMap: Record<string, ImagenPdf> = {};
      await Promise.all(storeProducts.map(async (p) => {
        const img = await cargarImagenPdf(p.image, 200);
        if (img) imagesMap[p.id] = img;
      }));

      // Encabezado con franja de la marca
      doc.setFillColor(r, g, b);
      doc.rect(0, 0, pageW, 34, 'F');
      let textoX = 14;
      if (logo) {
        const t = ajustarImagen(logo, 40, 20);
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(14, 17 - t.h / 2 - 2, t.w + 4, t.h + 4, 2, 2, 'F');
        try { doc.addImage(logo.data, 'JPEG', 16, 17 - t.h / 2, t.w, t.h); } catch { }
        textoX = 14 + t.w + 4 + 6;
      }
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold').setFontSize(20);
      doc.text(textoPdf(storeObj.name) || 'Catálogo', textoX, 17, { maxWidth: pageW - textoX - 14 });
      doc.setFont('helvetica', 'normal').setFontSize(10);
      const sub = textoPdf(storeObj.tagline) || 'Catálogo de productos';
      doc.text(sub, textoX, 25, { maxWidth: pageW - textoX - 14 });

      doc.setTextColor(120, 120, 120).setFontSize(8);
      doc.text(`Precios en soles (S/). Actualizado el ${new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' })}`, 14, 41);

      let yOffset = 46;

      // Se agrupa por la categoría real de cada producto (storeObj.categories solo lleva iconos de la vitrina).
      const categorias = Array.from(new Set(storeProducts.map(p => p.category || 'Sin categoría')));

      categorias.forEach(cat => {
        const catProducts = storeProducts.filter(p => (p.category || 'Sin categoría') === cat);
        if (catProducts.length === 0) return;

        autoTable(doc, {
          startY: yOffset,
          head: [['', textoPdf(cat).toUpperCase(), 'Descripción', 'Precio']],
          body: catProducts.map(p => {
            const pv = precioOfertaVigente(p);
            return [
              '',
              textoPdf(p.name) + (p.subcategory ? `\n${textoPdf(p.subcategory)}` : ''),
              textoPdf(p.description) || '-',
              `S/ ${Number(pv ?? p.price).toFixed(2)}`,
            ];
          }),
          theme: 'grid',
          headStyles: { fillColor: [r, g, b], textColor: 255, fontStyle: 'bold' },
          styles: { fontSize: 9, cellPadding: 3, minCellHeight: 20, valign: 'middle' },
          columnStyles: {
            0: { cellWidth: 22 },
            1: { cellWidth: 52, fontStyle: 'bold' },
            2: { cellWidth: 'auto' },
            3: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
          },
          rowPageBreak: 'avoid',
          margin: { top: 14, left: 14, right: 14, bottom: 16 },
          didDrawCell: (data) => {
            if (data.section === 'body' && data.column.index === 0 && data.row.index >= 0) {
              const prod = catProducts[data.row.index];
              const img = prod ? imagesMap[prod.id] : undefined;
              if (img) {
                const t = ajustarImagen(img, 16, 16);
                try { doc.addImage(img.data, 'JPEG', data.cell.x + 3 + (16 - t.w) / 2, data.cell.y + 2 + (16 - t.h) / 2, t.w, t.h); } catch { }
              }
            }
          },
        });

        yOffset = ((doc as any).lastAutoTable?.finalY ?? yOffset) + 10;
        if (yOffset > 265) {
          doc.addPage();
          yOffset = 20;
        }
      });

      // Pie de página con número
      const paginas = doc.getNumberOfPages();
      for (let i = 1; i <= paginas; i++) {
        doc.setPage(i);
        doc.setFontSize(8).setTextColor(150, 150, 150);
        doc.text(`${textoPdf(storeObj.name)}  -  Página ${i} de ${paginas}`, pageW / 2, 290, { align: 'center' });
      }

      doc.save(`Catalogo_${textoPdf(storeObj.name).replace(/[^\w-]+/g, '_')}.pdf`);
    } catch (error) {
      console.error(error);
      alert('Hubo un error al generar el PDF: ' + ((error as Error)?.message || 'desconocido'));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      data-admin-root
      className="min-h-screen md:h-screen md:overflow-hidden bg-[#f8f9fa] font-['Outfit'] flex flex-col md:flex-row"
      // Todo el rojo fijo del panel (bg-[var(--tienda-color)], text-[var(--tienda-color)]...) ahora
      // toma la marca de la tienda que se está viendo; sin tienda (o sin color propio) cae al rojo de BogaHub.
      style={{ '--tienda-color': colorPanel } as React.CSSProperties}
    >
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&display=swap" rel="stylesheet" />
      <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet" />

      {/* Sidebar (Visible en Desktop) — el padre ya no scrollea (md:overflow-hidden),
          asi que se queda fijo sin depender de `sticky`: antes se despegaba al
          bajar con la rueda del mouse porque el documento entero scrolleaba. */}
      <aside className="hidden md:flex w-64 shrink-0 bg-white border-r border-gray-100 flex-col h-screen">
        <div className="p-6 flex items-center gap-3 border-b border-gray-50">
          <div className="w-8 h-8 rounded-lg bg-[var(--tienda-color)] text-white flex items-center justify-center font-bold text-xl">B</div>
          <span className="font-extrabold text-xl tracking-tight text-gray-900">Workspace</span>
        </div>
        <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
          {navTabs.map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md font-semibold transition-colors ${navActivo === t.id ? 'bg-[var(--tienda-color)] text-white' : 'text-gray-600 hover:bg-gray-50'}`}
            >
              <span className="material-symbols-outlined text-[20px]">{t.icon}</span>
              {t.id === 'products' && esEmpresa ? 'Servicios' : t.id === 'products' && esAcademia ? 'Grupos' : t.label}
              {t.id === 'orders' && pedidosPendientes > 0 && (
                <span className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-orange-500 text-white text-[11px] font-black flex items-center justify-center">{pedidosPendientes}</span>
              )}
            </button>
          ))}

          {/* Static Install Button */}
          <button
            onClick={() => {
              if (typeof window !== 'undefined') {
                localStorage.removeItem('bogadash_pwa_stats');
                window.location.reload();
              }
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-[var(--tienda-color)] hover:bg-[var(--tienda-color)]/10 rounded-md font-bold transition-colors mt-4"
          >
            <span className="material-symbols-outlined text-[20px]">install_mobile</span>
            Instalar App
          </button>
        </nav>
        <div className="p-4 border-t border-gray-100 space-y-1">
          <p className="px-4 text-[11px] text-gray-400 font-semibold truncate">{user.email}</p>
          {inicioStore && (
            <a href={inicioUrl} className="flex items-center gap-3 px-4 py-3 text-[var(--tienda-color)] hover:text-gray-900 font-bold transition-colors">
              <span className="material-symbols-outlined text-[20px]">storefront</span>
              {esEmpresa ? 'Volver a mi página' : 'Volver a mi tienda'}
            </a>
          )}
          <Link href="/" className="flex items-center gap-3 px-4 py-3 text-gray-500 hover:text-gray-900 font-semibold transition-colors">
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            Volver a BogaHub
          </Link>
          <CerrarOtrasSesiones className="w-full flex items-center gap-3 px-4 py-3 text-gray-500 hover:text-gray-900 font-semibold transition-colors text-left">
            <span className="material-symbols-outlined text-[20px]">devices</span>
            Cerrar en otros dispositivos
          </CerrarOtrasSesiones>
          <button
            onClick={async () => { await signOut(); router.replace('/login'); }}
            className="w-full flex items-center gap-3 px-4 py-3 text-gray-500 hover:text-gray-900 font-semibold transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">logout</span>
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Main Content */}
      {/* min-w-0: sin esto el flex item no baja de su ancho de contenido y desborda la pagina */}
      <main className={`flex-1 min-w-0 px-3 py-4 md:p-6 w-full pb-28 md:pb-6 md:h-screen md:overflow-y-auto ${activeTab === 'pos' ? 'max-w-none md:px-6' : 'max-w-7xl mx-auto'}`}>
        {opcionesCero && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4" onClick={() => setOpcionesCero(null)}>
            <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
              {(() => {
                const sinCuenta = stockIlimitado(opcionesCero);
                const enReserva = opcionesCero.reserva === true;
                const btn = 'flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5 text-left text-sm font-semibold hover:bg-gray-50 cursor-pointer';
                return (
                  <>
                    <h3 className="text-base font-bold text-gray-900">&quot;{opcionesCero.name}&quot; {sinCuenta ? 'tiene stock ilimitado' : 'tiene 0 unidades'}</h3>
                    <p className="mt-1 mb-4 text-xs text-gray-500">¿Qué quieres hacer con este producto?</p>
                    <div className="flex flex-col gap-2">
                      {sinCuenta ? (
                        <button type="button" onClick={() => fijarStock(opcionesCero)} className={btn}>
                          <span className="material-symbols-outlined text-[18px]">inventory_2</span>
                          <span>Llevar la cuenta<span className="block text-[11px] font-normal text-gray-500">Le pones cuántas unidades tienes.</span></span>
                        </button>
                      ) : (
                        <>
                          <button type="button" onClick={() => { const p = opcionesCero; setOpcionesCero(null); agregarStock(p); }} className={btn}>
                            <span className="material-symbols-outlined text-[18px]">add_box</span>
                            <span>Ingresar mercadería<span className="block text-[11px] font-normal text-gray-500">Llegaron unidades; se activa solo.</span></span>
                          </button>
                          <button type="button" onClick={() => activarIlimitado(opcionesCero)} className={btn}>
                            <span className="material-symbols-outlined text-[18px]">all_inclusive</span>
                            <span>Ponerlo ilimitado<span className="block text-[11px] font-normal text-gray-500">Ya no llevas la cuenta de unidades.</span></span>
                          </button>
                        </>
                      )}
                      {sinCuenta && enReserva ? (
                        <button type="button" onClick={() => quitarReserva(opcionesCero)} className={btn}>
                          <span className="material-symbols-outlined text-[18px]">event_busy</span>
                          <span>Quitar de reservas<span className="block text-[11px] font-normal text-gray-500">Vuelve a venderse normal.</span></span>
                        </button>
                      ) : (
                        <button type="button" onClick={() => activarEnReserva(opcionesCero)} className={btn}>
                          <span className="material-symbols-outlined text-[18px]">event_available</span>
                          <span>Dejarlo para reservas<span className="block text-[11px] font-normal text-gray-500">Se ofrece como «Reservar por WhatsApp».</span></span>
                        </button>
                      )}
                      <button type="button" onClick={() => setOpcionesCero(null)} className="mt-1 text-xs font-semibold text-gray-500 hover:text-gray-700 cursor-pointer">Cancelar</button>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}
        {viendoComo && (
          <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-900">
            <span className="material-symbols-outlined text-[18px]">visibility</span>
            <span>
              Modo superadmin: estás viendo el panel de <b>{dbStores.find((s: any) => s.slug === viendoComo)?.name || viendoComo}</b> tal como lo ve su dueño.
              Lo que cambies aquí se guarda de verdad.
            </span>
            <Link href="/superadmin" className="ml-auto underline font-bold">Volver al superadmin</Link>
          </div>
        )}
        <header className={`hidden md:flex flex-col md:flex-row md:items-center justify-between gap-4 ${activeTab === 'pos' || activeTab === 'orders' ? 'mb-2' : 'mb-6'}`}>
          <div>
            <h1 className={`${activeTab === 'pos' || activeTab === 'orders' ? 'text-lg font-black' : 'text-2xl font-extrabold'} text-gray-900 tracking-tight`}>
              {activeTab === 'inicio' ? 'Inicio' : activeTab === 'products' ? (esEmpresa ? 'Gestión de Servicios' : esAcademia ? 'Grupos y horarios' : 'Gestión de Productos') : activeTab === 'categories' ? 'Categorías' : activeTab === 'orders' ? 'Gestión de Pedidos' : activeTab === 'stores' ? 'Mis Tiendas' : activeTab === 'pos' ? 'Caja Rápida (POS)' : activeTab === 'cobros' ? 'Cobros mensuales' : activeTab === 'afiliados' ? 'Programa de Afiliados (Boga Network)' : 'Métricas y Rendimiento'}
              {(activeTab === 'pos' || activeTab === 'inicio') && stores[focusedStore] && (
                <span className="ml-2 text-gray-400 font-semibold">· {stores[focusedStore].name}</span>
              )}
            </h1>
            {activeTab !== 'pos' && activeTab !== 'inicio' && (
              <p className={`text-gray-500 text-sm font-medium mt-1 ${activeTab === 'orders' ? 'hidden' : ''}`}>
                {activeTab === 'products' ? (esEmpresa ? 'Administra los servicios de tu empresa.' : esAcademia ? 'Los grupos de tu academia: nombre, horario (una línea por día) y mensualidad opcional.' : inventarioOn ? 'Administra el inventario de tus tiendas.' : 'Administra la carta de tus tiendas.') : activeTab === 'categories' ? 'Crea, ordena y renombra las categorías de tu negocio.' : activeTab === 'orders' ? 'Gestiona los pedidos de tus clientes.' : activeTab === 'stores' ? 'Administra la información de tus sucursales.' : activeTab === 'afiliados' ? 'Elige qué productos ofrecer a promotores de Boga Network y define su comisión desde 10%.' : 'Analiza el rendimiento de tu negocio.'}
              </p>
            )}
          </div>
          <div className="hidden md:flex flex-col md:flex-row gap-3">
            <div className="flex items-center gap-1.5">
              <select
                value={activeTab === 'products' && selectedStore === 'all' ? focusedStore : selectedStore}
                onChange={(e) => setSelectedStore(e.target.value)}
                className={`bg-white border border-gray-200 text-gray-900 rounded-md font-semibold shadow-sm focus:outline-none focus:ring-2 focus:ring-black/5 cursor-pointer ${activeTab === 'pos' || activeTab === 'orders' ? 'px-3 py-1.5 text-xs h-9' : 'px-4 py-2.5 text-sm'}`}
              >
                {activeTab !== 'products' && <option value="all">Todas mis tiendas</option>}
                {Object.values(stores).map(s => (
                  <option key={s.slug} value={s.slug}>{s.name}</option>
                ))}
              </select>
            </div>
            {/* Cada pestaña muestra solo su accion principal */}
            {activeTab === 'pos' ? (
              <div className="flex items-center gap-2 w-full md:w-auto">
                <Link
                  href={`/admin/caja?tienda=${focusedStore}`}
                  className="flex items-center justify-center gap-1.5 bg-white text-gray-800 border border-gray-200 hover:bg-gray-50 px-3.5 py-1.5 rounded-md font-bold text-xs transition-all w-full md:w-auto h-9"
                >
                  <span className="material-symbols-outlined text-[16px]">payments</span>
                  Caja chica
                </Link>
                <button
                  onClick={() => setPosCart([])}
                  className="flex items-center justify-center gap-1.5 bg-white text-[#8c0009] border border-[#8c0009]/25 hover:bg-[#8c0009]/5 px-3.5 py-1.5 rounded-md font-bold text-xs transition-all w-full md:w-auto h-9 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">delete_sweep</span>
                  Limpiar Carrito
                </button>
              </div>
            ) : activeTab === 'products' ? (
              <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
                {selectedStore !== 'all' && (
                  <button
                    type="button"
                    onClick={async () => {
                      const tiendaActual = dbStores.find((s: any) => s.slug === selectedStore);
                      const estaActivo = tiendaActual?.permite_revendedores === true || selectedStore === 'delva';
                      const nuevoEstado = !estaActivo;
                      const { error } = await supabase.from('stores').update({ permite_revendedores: nuevoEstado }).eq('slug', selectedStore);
                      if (!error) {
                        setDbStores(prev => prev.map((s: any) => s.slug === selectedStore ? { ...s, permite_revendedores: nuevoEstado } : s));
                      }
                    }}
                    className={`flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-md font-bold text-xs border transition-all cursor-pointer ${(dbStores.find((s: any) => s.slug === selectedStore)?.permite_revendedores === true || selectedStore === 'delva')
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                      : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                      }`}
                    title="Permitir que revendedores de BogaHub vendan los productos de esta tienda"
                  >
                    <span className={`w-2 h-2 rounded-full ${(dbStores.find((s: any) => s.slug === selectedStore)?.permite_revendedores === true || selectedStore === 'delva')
                      ? 'bg-emerald-500 animate-pulse'
                      : 'bg-gray-400'
                      }`} />
                    <span>
                      {(dbStores.find((s: any) => s.slug === selectedStore)?.permite_revendedores === true || selectedStore === 'delva')
                        ? 'Compartiendo con revendedores'
                        : 'Compartir con revendedores: No'}
                    </span>
                  </button>
                )}
                <button
                  onClick={() => { resetForm(); setIsModalOpen(true); }}
                  className="flex items-center justify-center gap-2 bg-[var(--tienda-color)] text-white px-5 py-2.5 rounded-md font-bold shadow-lg shadow-[var(--tienda-color)]/20 hover:shadow-[var(--tienda-color)]/30 transition-all hover:-translate-y-0.5 active:translate-y-0 w-full md:w-auto cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">add</span>
                  Nuevo Producto
                </button>
              </div>
            ) : null}
          </div>
        </header>

        {activeTab === 'inicio' && !inicioStore && !tiendasListas && (
          <div className="py-24 flex justify-center"><span className="material-symbols-outlined animate-spin text-gray-300 text-[32px]">progress_activity</span></div>
        )}

        {activeTab === 'inicio' && !inicioStore && tiendasListas && (
          <div className="max-w-md mx-auto py-16 text-center">
            <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
              <span className="material-symbols-outlined text-gray-400 text-[28px]">storefront</span>
            </div>
            <h3 className="font-bold text-gray-900">Todavía no tienes ninguna carta</h3>
            <p className="text-gray-500 text-sm mt-1">Las tiendas ya no se reclaman solas: el equipo de BogaHub la asigna a tu correo.</p>
            <p className="text-gray-700 text-sm mt-3 font-semibold">Tu correo: {user.email}</p>
            <p className="text-gray-500 text-sm mt-3">Escríbenos por WhatsApp con ese correo y el nombre de tu negocio. Apenas la asignemos, recarga esta página y ya la ves.</p>
            <div className="mt-5 flex flex-col sm:flex-row gap-2 justify-center">
              {waAsesor && (
                <a
                  href={`https://wa.me/${waAsesor}?text=${encodeURIComponent(`Hola, quiero que me asignen mi tienda en BogaHub. Mi correo es ${user.email}. Mi negocio se llama: `)}`}
                  target="_blank" rel="noopener noreferrer"
                  className="px-4 py-2.5 bg-[#25D366] text-white font-bold rounded-md text-sm inline-flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-[18px]">chat</span>Escribir por WhatsApp
                </a>
              )}
              <button onClick={() => window.location.reload()} className="px-4 py-2.5 bg-[var(--tienda-color)] text-white font-bold rounded-md text-sm">Ya me la asignaron, recargar</button>
              <button onClick={async () => { await signOut(); router.replace('/login'); }} className="px-4 py-2.5 border border-gray-200 text-gray-600 font-bold rounded-md text-sm">Entrar con otro correo</button>
            </div>
          </div>
        )}

        {activeTab === 'inicio' && inicioStore && (() => {
          // ── Datos del día (hora de Perú). Las canceladas no cuentan como venta. ──
          const hoy = hoyLima();
          const validas = inicioOrders.filter(o => o.status !== 'Cancelado');
          const deHoy = validas.filter(o => fechaLima(o.created_at) === hoy);
          const ventasHoy = deHoy.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
          const deMes = validas.filter(o => fechaLima(o.created_at).slice(0, 7) === hoy.slice(0, 7));
          const ventasMes = deMes.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
          const pendientes = inicioOrders.filter(o => o.status === 'Pendiente');
          // Pedidos por atender en las OTRAS tiendas que administra: el globito del menú cuenta todas, y sin
          // este aviso parecía que esta tienda tenía pedidos cuando en realidad eran de otra.
          const otrasPendientes = (() => {
            const porTienda: Record<string, number> = {};
            orders.forEach(o => {
              if (o.status !== 'Pendiente' || o.store === inicioStore.slug) return;
              if (managedSlugs && !managedSlugs.includes(o.store)) return;
              porTienda[o.store] = (porTienda[o.store] || 0) + 1;
            });
            return Object.entries(porTienda).map(([slug, n]) => ({ nombre: stores[slug]?.name || slug, n }));
          })();
          const misProductos = products.filter(p => p.store === inicioStore.slug);

          // ── "Completa tu tienda": lo que falta para vender bien, con un toque para arreglarlo ──
          const tareasTienda = [
            { ok: !!inicioStore.logoImage, icon: 'add_photo_alternate', titulo: 'Sube tu logo', sub: 'Tus clientes te reconocen al instante', ir: () => openStoreEditor(inicioStore.slug, 'portada') },
            { ok: misProductos.length >= 3, icon: 'inventory_2', titulo: esEmpresa ? 'Carga al menos 3 servicios' : 'Carga al menos 3 productos', sub: `Tienes ${misProductos.length}`, ir: () => { resetForm(); setNewProduct(prev => ({ ...prev, store: inicioStore.slug })); setIsModalOpen(true); } },
            { ok: !!inicioStore.whatsapp, icon: 'chat', titulo: 'Agrega tu WhatsApp de pedidos', sub: 'Sin él, los pedidos no llegan a ti', ir: () => openStoreEditor(inicioStore.slug, 'avisos') },
            { ok: !!inicioStore.horario, icon: 'schedule', titulo: 'Define tu horario', sub: 'Para que sepan cuándo atiendes', ir: () => openStoreEditor(inicioStore.slug, 'horario') },
            { ok: (inicioStore.metodosPago?.length ?? 0) > 0, icon: 'payments', titulo: 'Elige cómo te pagan', sub: 'Efectivo, Yape, tarjeta…', ir: () => openStoreEditor(inicioStore.slug, 'pagos') },
          ];
          const pe = inicioStore.perfilEmpresa;
          const irPerfil = () => openStoreEditor(inicioStore.slug, 'empresa');
          const tareasEmpresa = [
            { ok: !!inicioStore.logoImage, icon: 'add_photo_alternate', titulo: 'Sube tu logo', sub: 'Tus clientes te reconocen al instante', ir: () => openStoreEditor(inicioStore.slug, 'portada') },
            { ok: !!inicioStore.tagline?.trim(), icon: 'title', titulo: 'Escribe tu lema', sub: 'Es el titular grande de tu portada', ir: () => openStoreEditor(inicioStore.slug, 'datos') },
            { ok: misProductos.length >= 3, icon: 'construction', titulo: 'Carga al menos 3 servicios', sub: `Tienes ${misProductos.length}`, ir: () => { resetForm(); setNewProduct(prev => ({ ...prev, store: inicioStore.slug })); setIsModalOpen(true); } },
            { ok: !!pe?.nosotros, icon: 'business_center', titulo: 'Cuenta quiénes son', sub: 'La presentación de tu empresa', ir: irPerfil },
            { ok: !!(pe?.mision || pe?.vision), icon: 'flag', titulo: 'Agrega misión y visión', sub: 'Qué buscan y hacia dónde van', ir: irPerfil },
            { ok: (pe?.politicas?.length ?? 0) > 0, icon: 'verified_user', titulo: 'Agrega tus políticas', sub: 'Calidad, seguridad, ambiental…', ir: irPerfil },
            { ok: (pe?.clientes?.length ?? 0) > 0, icon: 'groups', titulo: 'Lista tus clientes', sub: 'Las empresas que confían en ti', ir: irPerfil },
            { ok: (pe?.obras?.length ?? 0) >= 3, icon: 'photo_library', titulo: 'Sube fotos de tus obras', sub: `Tienes ${pe?.obras?.length ?? 0}. Con 3 o más se ve profesional`, ir: irPerfil },
            { ok: !!inicioStore.whatsapp, icon: 'chat', titulo: 'Agrega tu WhatsApp de cotizaciones', sub: 'Sin él, no te pueden escribir', ir: () => openStoreEditor(inicioStore.slug, 'avisos') },
            { ok: !!pe?.email, icon: 'mail', titulo: 'Agrega tu correo', sub: 'Para cotizaciones por correo', ir: irPerfil },
            { ok: !!inicioStore.horario, icon: 'schedule', titulo: 'Define tu horario', sub: 'Para que sepan cuándo atiendes', ir: () => openStoreEditor(inicioStore.slug, 'horario') },
          ];
          const tareas = esEmpresa ? tareasEmpresa : tareasTienda;
          const hechas = tareas.filter(t => t.ok).length;
          const faltan = tareas.filter(t => !t.ok);

          const fila = 'w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors';
          const icono = 'w-9 h-9 rounded-lg bg-[var(--tienda-color)]/10 text-[var(--tienda-color)] flex items-center justify-center shrink-0';
          const titulo = 'text-[11px] font-extrabold uppercase tracking-wider text-gray-400 mb-2 px-1';

          return (
            <div className="max-w-md md:max-w-2xl lg:max-w-5xl mx-auto flex flex-col gap-4 pb-24 md:pb-4">
              {/* Tu tienda: logo, selector, enlace y el interruptor "activa" */}
              <div className="rounded-xl p-3.5 text-white shadow-sm flex items-center gap-3" style={{ background: inicioStore.theme?.primary || 'var(--tienda-color)' }}>
                <div className="w-10 h-10 rounded-full bg-white/15 border border-white/25 overflow-hidden flex items-center justify-center shrink-0">
                  {inicioStore.logoImage
                    ? <img src={inicioStore.logoImage} alt={inicioStore.name} className="w-full h-full object-cover" />
                    : <span className="material-symbols-outlined text-white text-[20px]">storefront</span>}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-white/70 text-[11px] font-semibold leading-none">Hola{inicioNombre ? `, ${inicioNombre}` : ''}</p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <select
                      value={selectedStore === 'all' ? inicioStore.slug : selectedStore}
                      onChange={(e) => setSelectedStore(e.target.value)}
                      className="max-w-full bg-transparent text-white font-black text-base leading-tight truncate focus:outline-none cursor-pointer appearance-none"
                    >
                      {Object.values(stores).map(s => (
                        <option key={s.slug} value={s.slug} className="text-gray-900">{s.name}</option>
                      ))}
                    </select>
                    {Object.keys(stores).length > 1 && <span className="material-symbols-outlined text-white/70 text-[18px] shrink-0">unfold_more</span>}
                  </div>
                  <p className="text-white/70 text-[11px] truncate">{inicioUrl.replace(/^https?:\/\//, '')}</p>
                </div>
                <div className="flex flex-col items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => toggleStoreActive(inicioStore.slug, !inicioActiva)}
                    disabled={togglingActive}
                    title={inicioActiva ? 'Carta activa — recibe pedidos' : 'Carta inactiva'}
                    className={`relative w-11 h-6 rounded-full transition-colors ${inicioActiva ? 'bg-[#25D366]' : 'bg-white/30'} disabled:opacity-60`}
                    aria-pressed={inicioActiva}
                  >
                    <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${inicioActiva ? 'translate-x-5' : ''}`} />
                  </button>
                  <span className="text-white/90 text-[10px] font-bold">{inicioActiva ? 'Abierta' : 'Cerrada'}</span>
                </div>
              </div>

              {/* Acceso directo a la tienda: misma pestaña, así en la app instalada se puede volver con "atrás" */}
              <a href={inicioUrl} className="flex items-center justify-center gap-2 bg-white border-2 border-[var(--tienda-color)] text-[var(--tienda-color)] rounded-xl py-3 font-extrabold text-sm shadow-sm hover:bg-[var(--tienda-color)]/5 active:scale-[0.99] transition">
                <span className="material-symbols-outlined text-[20px]">storefront</span>
                {esEmpresa ? 'Ver mi página' : 'Ver mi tienda'}
              </a>

              {/* Pantalla ancha: dos columnas (lo de hoy a la izquierda; completar y configurar a la derecha).
                En celular y tablet es una sola columna en el mismo orden. */}
              <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-5 lg:items-start">
                <div className="flex flex-col gap-4">
                  {/* Hoy: lo que importa de un vistazo (una empresa no tiene ventas ni pedidos que mostrar) */}
                  {!esEmpresa && (<>
                    <div>
                      <p className={titulo}>Hoy</p>
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="bg-white border border-gray-100 rounded-xl p-3 shadow-sm">
                          <p className="text-[11px] font-semibold text-gray-400">Ventas</p>
                          <p className="text-xl font-black text-gray-900 leading-tight mt-1">S/ {ventasHoy.toFixed(2)}</p>
                          <p className="text-[10px] font-semibold text-gray-400 mt-1.5">Mes: S/ {ventasMes.toFixed(2)}</p>
                        </div>
                        <div className="bg-white border border-gray-100 rounded-xl p-3 shadow-sm">
                          <p className="text-[11px] font-semibold text-gray-400">Pedidos</p>
                          <p className="text-xl font-black text-gray-900 leading-tight mt-1">{deHoy.length}</p>
                          <p className="text-[10px] font-semibold text-gray-400 mt-1.5">Mes: {deMes.length}</p>
                        </div>
                        <button
                          onClick={() => setActiveTab('orders')}
                          className={`rounded-xl p-3 shadow-sm text-left border transition-colors ${pendientes.length > 0 ? 'bg-[var(--tienda-color)] border-[var(--tienda-color)] text-white' : 'bg-white border-gray-100 text-gray-900'}`}
                        >
                          <p className={`text-[11px] font-semibold ${pendientes.length > 0 ? 'text-white/80' : 'text-gray-400'}`}>Por atender</p>
                          <p className="text-xl font-black leading-tight mt-1">{pendientes.length}</p>
                        </button>
                      </div>
                    </div>

                    {/* Pedidos por atender (los más recientes), o aviso de que está todo al día */}
                    <div className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
                      {pendientes.length === 0 ? (
                        <div className="px-4 py-4 flex items-center gap-3">
                          <span className="w-9 h-9 rounded-lg bg-green-50 text-green-600 flex items-center justify-center shrink-0"><span className="material-symbols-outlined text-[20px]">task_alt</span></span>
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-gray-900 text-sm">Todo al día</p>
                            <p className="text-[11px] text-gray-500">No tienes pedidos por atender. Cuando llegue uno, aparece aquí.</p>
                            {otrasPendientes.length > 0 && (
                              <p className="text-[11px] font-semibold text-orange-700 mt-1">
                                Pendientes en otras tiendas: {otrasPendientes.map(x => `${x.nombre} (${x.n})`).join(', ')}
                              </p>
                            )}
                          </div>
                          <button onClick={() => { if (otrasPendientes.length > 0) setSelectedStore('all'); setActiveTab('orders'); }} className="text-xs font-bold text-[var(--tienda-color)] shrink-0">Ver pedidos</button>
                        </div>
                      ) : (
                        <>
                          <div className="px-4 pt-3 pb-1 flex items-center justify-between">
                            <p className="font-bold text-gray-900 text-sm">Pedidos por atender</p>
                            <button onClick={() => setActiveTab('orders')} className="text-xs font-bold text-[var(--tienda-color)]">Ver todos ({pendientes.length})</button>
                          </div>
                          <div className="divide-y divide-gray-100">
                            {pendientes.slice(0, 3).map(o => (
                              <button key={o.id} onClick={() => setActiveTab('orders')} className={fila}>
                                <span className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0"><span className="material-symbols-outlined text-[20px]">schedule</span></span>
                                <span className="min-w-0 flex-1">
                                  <span className="block font-bold text-gray-900 text-sm truncate">{o.customer_name || 'Cliente'}</span>
                                  <span className="block text-[11px] text-gray-500">{new Date(o.created_at).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' })} · {o.customer_address || 'Recojo'}</span>
                                </span>
                                <span className="font-black text-gray-900 text-sm shrink-0">S/ {(Number(o.total_amount) || 0).toFixed(2)}</span>
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>

                  </>)}

                  {/* Acciones rápidas: lo que más se hace, a un toque */}
                  <div>
                    <p className={titulo}>Acciones rápidas</p>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { icon: 'add_circle', t: esEmpresa ? 'Agregar servicio' : esAcademia ? 'Agregar grupo' : 'Agregar producto', s: esEmpresa ? 'Súbelo con su foto y descripción' : 'Súbelo con su foto y precio', on: () => { setActiveTab('products'); setSelectedStore(inicioStore.slug); resetForm(); setNewProduct(prev => ({ ...prev, store: inicioStore.slug })); setIsModalOpen(true); } },
                        ...(posOn ? [{ icon: 'point_of_sale', t: 'Nueva venta', s: 'Caja rápida en el local', on: () => setActiveTab('pos') }] : []),
                        ...(moduloAcademia(inicioDb?.modulos) ? [{ icon: 'school', t: 'Alumnos', s: 'Carnet con QR y asistencia', on: () => router.push('/admin/alumnos') }] : []),
                        ...((inicioStore?.template === 'sweetkittynails' || inicioStore?.template === 'belleza') ? [{ icon: 'event_available', t: 'Reservas', s: 'Citas que piden tus clientas', on: () => router.push('/admin/reservas') }] : []),
                        { icon: 'share', t: esEmpresa ? 'Compartir mi página' : 'Compartir mi tienda', s: 'Envía tu enlace por WhatsApp', on: compartirCarta },
                        { icon: 'qr_code_2', t: 'Código QR', s: 'Para tus mesas o tu puerta', on: () => { setSelectedStore(inicioStore.slug); setIsQRModalOpen(true); } },
                        { icon: 'notifications', t: 'Notificaciones', s: 'Avisa a tus clientes de una oferta', on: () => { window.location.href = '/admin/notificaciones'; } },
                      ].map(a => (
                        <button key={a.t} onClick={a.on} className="bg-white border border-gray-100 rounded-xl p-4 shadow-sm text-left hover:shadow-md hover:border-gray-200 transition-all flex flex-col gap-2 active:scale-[0.98]">
                          <span className={icono}><span className="material-symbols-outlined text-[20px]">{a.icon}</span></span>
                          <span className="font-bold text-gray-900 text-sm leading-tight">{a.t}</span>
                          <span className="text-[11px] text-gray-500 leading-snug">{a.s}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                </div>
                <div className="flex flex-col gap-4">
                  {/* Completa tu tienda: solo mientras falte algo */}
                  {faltan.length > 0 && (
                    <div className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
                      <div className="px-4 pt-3 pb-3">
                        <div className="flex items-center justify-between">
                          <p className="font-bold text-gray-900 text-sm">{esEmpresa ? 'Completa tu página' : 'Completa tu tienda'}</p>
                          <span className="text-xs font-bold text-gray-500">{hechas} de {tareas.length}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-gray-100 mt-2 overflow-hidden">
                          <div className="h-full rounded-full bg-[var(--tienda-color)] transition-all" style={{ width: `${(hechas / tareas.length) * 100}%` }} />
                        </div>
                      </div>
                      <div className="divide-y divide-gray-100 border-t border-gray-100">
                        {faltan.map(tarea => (
                          <button key={tarea.titulo} onClick={tarea.ir} className={fila}>
                            <span className={icono}><span className="material-symbols-outlined text-[20px]">{tarea.icon}</span></span>
                            <span className="min-w-0 flex-1">
                              <span className="block font-bold text-gray-900 text-sm leading-tight">{tarea.titulo}</span>
                              <span className="block text-[11px] text-gray-500 leading-snug">{tarea.sub}</span>
                            </span>
                            <span className="material-symbols-outlined text-gray-300 text-[20px] shrink-0">chevron_right</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Configuración y herramientas: lista compacta (lo de gestión ya está en el menú, no se repite) */}
                  <div>
                    <p className={titulo}>{esEmpresa ? 'Configura tu página' : 'Configura tu tienda'}</p>
                    <div className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden divide-y divide-gray-100">
                      {[
                        { icon: 'palette', t: esEmpresa ? 'Personaliza tu página' : 'Personaliza tu tienda', s: esEmpresa ? 'Logo, portada, perfil de la empresa, horario y contacto' : 'Logo, portada, datos, horario y pagos', on: () => openStoreEditor(inicioStore.slug) },
                        { icon: 'category', t: 'Categorías', s: 'Crea y ordena las categorías de tu negocio', on: () => setActiveTab('categories') },
                        { icon: 'notifications', t: 'Avisos de pedidos', s: 'WhatsApp y correo donde los recibes', on: () => openStoreEditor(inicioStore.slug, 'avisos') },
                        { icon: 'campaign', t: 'Notificaciones a clientes', s: 'Envía avisos a quienes instalaron tu app', on: () => router.push('/admin/notificaciones') },
                        { icon: 'picture_as_pdf', t: 'Exportar catálogo en PDF', s: 'Descarga tu carta para compartirla', on: () => { setSelectedStore(inicioStore.slug); setIsPDFModalOpen(true); } },
                        { icon: 'store', t: 'Mis Tiendas', s: 'Todas tus sucursales, una por una', on: () => setActiveTab('stores') },
                      ].map(f => (
                        <button key={f.t} onClick={f.on} className={fila}>
                          <span className={icono}><span className="material-symbols-outlined text-[20px]">{f.icon}</span></span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-bold text-gray-900 text-sm leading-tight">{f.t}</span>
                            <span className="block text-[11px] text-gray-500 leading-snug">{f.s}</span>
                          </span>
                          <span className="material-symbols-outlined text-gray-300 text-[20px] shrink-0">chevron_right</span>
                        </button>
                      ))}
                      <a href={inicioUrl} target="_blank" rel="noopener noreferrer" className={fila}>
                        <span className={icono}><span className="material-symbols-outlined text-[20px]">open_in_new</span></span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold text-gray-900 text-sm leading-tight">{esEmpresa ? 'Ver mi página' : 'Ver mi tienda'}</span>
                          <span className="block text-[11px] text-gray-500 leading-snug">Tal como la ven tus clientes</span>
                        </span>
                        <span className="material-symbols-outlined text-gray-300 text-[20px] shrink-0">chevron_right</span>
                      </a>
                    </div>
                  </div>

                  {/* Tu plan: nivel, cuánto paga y hasta cuándo (solo si tiene costo o fecha de pago) */}
                  <MiPlan slug={focusedStore} modulos={inicioDb?.modulos} subdominioActivo={inicioDb?.subdominio_activo} plan={inicioDb?.plan} />
                </div>
              </div>
            </div>
          );
        })()}

        {activeTab === 'products' && (
          <>
            {pestanasCatalogo}
            {/* Store Selector Global for Dashboard */}
            {Object.keys(stores).length > 1 && (
              <div className="md:hidden flex gap-2 overflow-x-auto hide-scrollbar pb-2 mb-4" style={{ scrollbarWidth: 'none' }}>
                {Object.values(stores).map((store) => {
                  const activa = (selectedStore === 'all' ? focusedStore : selectedStore) === store.slug;
                  return (
                    <button
                      key={store.slug}
                      onClick={() => setSelectedStore(store.slug)}
                      className={`px-4 py-2 rounded-md text-sm font-bold whitespace-nowrap transition-colors flex items-center gap-2 border ${activa
                        ? 'bg-[var(--tienda-color)] text-white border-[var(--tienda-color)] shadow-md'
                        : 'bg-white text-gray-600 hover:bg-gray-50 border-gray-200'
                        }`}
                    >
                      {store.name}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Stats Row */}
            {(() => {
              const tiendaProductos = selectedStore === 'all' ? focusedStore : selectedStore;
              const storeFiltered = tiendaProductos ? visibleProducts.filter(p => p.store === tiendaProductos) : visibleProducts;
              // Sin las categorías vacías: ya salen juntas en el botón «Sin categoría».
              const normCat = (c: string) => (c || '').trim().toLowerCase();
              // Sin repetidos por mayúsculas o espacios ("Relojes" y "relojes " son la misma categoría).
              const availableCategories = Array.from(new Map(storeFiltered.filter((p) => normCat(p.category)).map((p) => [normCat(p.category), p.category.trim()] as const)).values());

              const filtradosBase = storeFiltered.filter(p => {
                const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  (p.subcategory || '').toLowerCase().includes(searchQuery.toLowerCase());
                const matchesCategory = selectedFilterCategory === 'all' || (selectedFilterCategory === '__sin__' ? sinCategoria(p) : normCat(p.category) === normCat(selectedFilterCategory));
                return matchesSearch && matchesCategory;
              });

              const pMin = parseFloat(precioMin.replace(',', '.'));
              const pMax = parseFloat(precioMax.replace(',', '.'));
              const filtrados = filtradosBase.filter(p => (isNaN(pMin) || p.price >= pMin) && (isNaN(pMax) || p.price <= pMax) && (filtroEstado === 'all' || (filtroEstado === 'Agotado' ? p.status === 'Agotado' && p.stock === 0 : filtroEstado === 'Desactivado' ? p.status === 'Agotado' && p.stock !== 0 : p.status === filtroEstado)));
              const esNoDisponible = (p: Product) => {
                if (p.status !== 'Activo') return 1;
                if (!stockIlimitado(p) && (p.stock ?? 0) <= 0) return 1;
                return 0;
              };

              const ordenados = [...filtrados].sort((a, b) => {
                if (tablaOrden?.col !== 'estado') {
                  const dispA = esNoDisponible(a);
                  const dispB = esNoDisponible(b);
                  if (dispA !== dispB) return dispA - dispB;
                }
                if (!tablaOrden) return 0;
                const f = tablaOrden.dir === 'asc' ? 1 : -1;
                switch (tablaOrden.col) {
                  case 'nombre': return f * a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
                  case 'categoria': return f * (a.category || '').localeCompare(b.category || '', 'es', { sensitivity: 'base' });
                  case 'stock': return f * ((a.stock || 0) - (b.stock || 0));
                  case 'estado': return f * (a.status || '').localeCompare(b.status || '', 'es');
                  default: return f * ((a.price || 0) - (b.price || 0));
                }
              });
              const totalPaginas = Math.max(1, Math.ceil(ordenados.length / tablaTamano));
              const paginaActual = Math.min(tablaPagina, totalPaginas);
              const desde = (paginaActual - 1) * tablaTamano;
              const filteredProducts = ordenados.slice(desde, desde + tablaTamano);
              const hayFiltrosExtra = !!precioMin || !!precioMax || filtroEstado !== 'all' || !!tablaOrden;
              const alternarOrden = (col: ColOrden) => setTablaOrden(prev => (!prev || prev.col !== col ? { col, dir: 'asc' } : prev.dir === 'asc' ? { col, dir: 'desc' } : null));
              const flecha = (col: ColOrden) => (tablaOrden?.col === col ? (tablaOrden.dir === 'asc' ? '↑' : '↓') : '↕');
              const thOrden = (col: ColOrden, texto: string) => (
                <th className="p-3 font-bold" aria-sort={tablaOrden?.col === col ? (tablaOrden.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" onClick={() => alternarOrden(col)} className={`uppercase tracking-wider inline-flex items-center gap-1 hover:text-black transition-colors ${tablaOrden?.col === col ? 'text-black' : ''}`}>
                    {texto}<span className={tablaOrden?.col === col ? '' : 'opacity-40'}>{flecha(col)}</span>
                  </button>
                </th>
              );

              return (
                <>
                  {/* Aviso del tope de productos del plan (desde el 90%) con botón para pasar al plan siguiente */}
                  {focusedStore && topeDeTienda(focusedStore) != null && (
                    <AvisoLimiteProductos
                      nombreTienda={stores[focusedStore]?.name || focusedStore}
                      slug={focusedStore}
                      usados={products.filter((x) => x.store === focusedStore).length}
                      max={topeDeTienda(focusedStore)}
                      plan={planDeTienda(dbStores.find((x: any) => x.slug === focusedStore) ?? {}, planesTope)}
                      planes={planesTope}
                    />
                  )}

                  {/* Products Table */}
                  <div className="bg-white border border-gray-100 rounded-md overflow-hidden shadow-sm">
                    <div className="p-4 border-b border-gray-100 flex flex-col gap-4 bg-white">
                      <div className="flex items-center justify-between flex-wrap gap-4">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <h2 className="text-base font-bold text-gray-900">Catálogo {selectedStore !== 'all' ? `· ${stores[selectedStore]?.name}` : ''}</h2>
                          {(() => {
                            const bajos = inventarioOn ? storeFiltered.filter(p => tiendaTiene(p.store, 'inventario') && !stockIlimitado(p) && p.stock <= STOCK_BAJO).length : 0;
                            return (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-bold text-gray-600 bg-gray-100 rounded-full px-2.5 py-0.5">{storeFiltered.length} {esEmpresa ? 'servicios' : 'productos'}</span>
                                {selectedStore === 'all' && <span className="text-[11px] font-bold text-gray-600 bg-gray-100 rounded-full px-2.5 py-0.5">{new Set(visibleProducts.map(p => p.store)).size || 0} tiendas</span>}
                                {inventarioOn && bajos > 0 && <span className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-0.5">⚠ {bajos} con poco stock</span>}
                              </div>
                            );
                          })()}
                        </div>
                        <details className="relative">
                          <summary className="list-none cursor-pointer select-none px-3 py-1.5 text-[11px] font-bold rounded-md border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 flex items-center gap-1.5 shadow-sm [&::-webkit-details-marker]:hidden">
                            <span className="material-symbols-outlined text-[16px]">more_horiz</span>
                            Acciones
                            <span className="material-symbols-outlined text-[16px]">expand_more</span>
                          </summary>
                          <div
                            className="absolute right-0 mt-1.5 z-30 w-64 rounded-lg border border-gray-200 bg-white shadow-xl p-1.5 flex flex-col"
                            onClick={(e) => (e.currentTarget.parentElement as HTMLDetailsElement | null)?.removeAttribute('open')}
                          >
                            <button onClick={() => setIsQRModalOpen(true)} className="flex items-center gap-2.5 w-full px-3 py-2 rounded-md text-left text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-60">
                              <span className="material-symbols-outlined text-[18px] text-gray-500">qr_code_2</span>Código QR
                            </button>
                            <button onClick={() => setIsPDFModalOpen(true)} className="flex items-center gap-2.5 w-full px-3 py-2 rounded-md text-left text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-60">
                              <span className="material-symbols-outlined text-[18px] text-gray-500">picture_as_pdf</span>Exportar PDF
                            </button>
                            {inventarioOn && (
                              <button onClick={abrirEscanerIngreso} className="flex items-center gap-2.5 w-full px-3 py-2 rounded-md text-left text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-60">
                                <span className="material-symbols-outlined text-[18px] text-gray-500">photo_camera</span>Ingresar con cámara
                              </button>
                            )}
                            {inventarioOn && (
                              <button onClick={imprimirEtiquetas} disabled={haciendoEtiquetas} className="flex items-center gap-2.5 w-full px-3 py-2 rounded-md text-left text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-60" title="Crea los códigos de barras que falten e imprime las etiquetas">
                                <span className="material-symbols-outlined text-[18px] text-gray-500">barcode</span>{haciendoEtiquetas ? 'Preparando…' : 'Etiquetas con código'}
                              </button>
                            )}
                            {inventarioOn && (
                              <button onClick={() => setIsHistorialOpen(true)} className="flex items-center gap-2.5 w-full px-3 py-2 rounded-md text-left text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-60">
                                <span className="material-symbols-outlined text-[18px] text-gray-500">history</span>Historial de stock
                              </button>
                            )}
                            <button onClick={() => setIsLoyverseOpen(true)} className="flex items-center gap-2.5 w-full px-3 py-2 rounded-md text-left text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-60" title="Sincronizar catálogo con Loyverse POS">
                              <span className="material-symbols-outlined text-[18px] text-emerald-600">sync_alt</span>Loyverse POS
                            </button>
                          </div>
                        </details>
                      </div>

                      {/* Search and Filters */}
                      <div className="flex flex-col md:flex-row md:items-center gap-3">
                        <div className="relative w-full md:w-96 shrink-0">
                          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[20px]">search</span>
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Buscar nombre o categoría..."
                            className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-md text-sm font-medium focus:outline-none focus:ring-1 focus:ring-black focus:border-black transition-all"
                          />
                        </div>
                        <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1 md:pb-0" style={{ scrollbarWidth: 'none' }}>
                          <button
                            onClick={() => setSelectedFilterCategory('all')}
                            className={`px-4 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors uppercase tracking-wider border ${selectedFilterCategory === 'all'
                              ? 'bg-[var(--tienda-color)] text-white border-transparent'
                              : 'bg-transparent text-gray-600 border-gray-200 hover:bg-gray-50'
                              }`}
                          >
                            Todos
                          </button>
                          {storeFiltered.some(sinCategoria) && (
                            <button
                              onClick={() => setSelectedFilterCategory('__sin__')}
                              className={`px-4 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap uppercase tracking-wider transition-colors border flex items-center gap-1 ${selectedFilterCategory === '__sin__'
                                ? 'bg-amber-500 text-white border-transparent'
                                : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                }`}
                            >
                              <span className="material-symbols-outlined text-[14px]">warning</span>
                              Sin categoría ({storeFiltered.filter(sinCategoria).length})
                            </button>
                          )}
                          {availableCategories.map(cat => (
                            <button
                              key={cat}
                              onClick={() => setSelectedFilterCategory(cat)}
                              className={`px-4 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap uppercase tracking-wider transition-colors border ${selectedFilterCategory === cat
                                ? 'bg-[var(--tienda-color)] text-white border-transparent'
                                : 'bg-transparent text-gray-600 border-gray-200 hover:bg-gray-50'
                                }`}
                            >
                              {cat}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Precio, estado y orden (en celular no hay cabeceras para ordenar, por eso el selector). */}
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-gray-600">
                        <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest">Precio</span>
                        <input type="number" inputMode="decimal" min="0" value={precioMin} onChange={(e) => setPrecioMin(e.target.value)} placeholder="Desde S/" className="w-24 px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-md focus:outline-none focus:border-black" />
                        <span className="text-gray-400">a</span>
                        <input type="number" inputMode="decimal" min="0" value={precioMax} onChange={(e) => setPrecioMax(e.target.value)} placeholder="Hasta S/" className="w-24 px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-md focus:outline-none focus:border-black" />
                        <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value as typeof filtroEstado)} className="px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-md focus:outline-none focus:border-black cursor-pointer" aria-label="Filtrar por estado">
                          <option value="all">Todos los estados</option>
                          <option value="Activo">Activos</option>
                          <option value="Inactivo">Ocultos</option>
                          <option value="Agotado">Agotados (sin stock)</option>
                          <option value="Desactivado">Desactivados</option>
                        </select>
                        <select
                          value={tablaOrden ? `${tablaOrden.col}:${tablaOrden.dir}` : ''}
                          onChange={(e) => { const [col, dir] = e.target.value.split(':'); setTablaOrden(col ? { col: col as ColOrden, dir: dir as 'asc' | 'desc' } : null); }}
                          className="px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-md focus:outline-none focus:border-black cursor-pointer"
                          aria-label="Ordenar por"
                        >
                          <option value="">Orden: como se cargaron</option>
                          <option value="nombre:asc">Nombre A → Z</option>
                          <option value="nombre:desc">Nombre Z → A</option>
                          <option value="categoria:asc">Categoría A → Z</option>
                          <option value="precio:asc">Precio: menor a mayor</option>
                          <option value="precio:desc">Precio: mayor a menor</option>
                          <option value="stock:asc">Stock: menor a mayor</option>
                          <option value="stock:desc">Stock: mayor a menor</option>
                        </select>
                        {hayFiltrosExtra && (
                          <button type="button" onClick={() => { setPrecioMin(''); setPrecioMax(''); setFiltroEstado('all'); setTablaOrden(null); }} className="text-[11px] font-bold text-gray-500 hover:text-black underline">
                            Quitar filtros
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      {isLoading ? (
                        <div className="p-8 text-center text-gray-400">esEmpresa ? 'Cargando servicios...' : 'Cargando productos...'</div>
                      ) : filteredProducts.length === 0 ? (
                        <div className="p-12 flex flex-col items-center justify-center text-center">
                          <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                            <span className="material-symbols-outlined text-3xl text-gray-400">inventory_2</span>
                          </div>
                          <h3 className="text-lg font-bold text-gray-900 mb-1">{esEmpresa ? 'No hay servicios' : 'No hay productos'}</h3>
                          <p className="text-gray-500 text-sm max-w-sm">{esEmpresa ? 'No se encontraron servicios para esta tienda. Empieza añadiendo el primero.' : 'No se encontraron productos para esta tienda. Empieza añadiendo el primero.'}</p>
                          <button
                            onClick={() => { resetForm(); setIsModalOpen(true); }}
                            className="mt-6 px-4 py-2 bg-[var(--tienda-color)] text-white font-semibold rounded-lg hover:bg-[#8f0f0b] transition-colors"
                          >
                            Añadir Producto
                          </button>
                        </div>
                      ) : (
                        <>
                          {/* Desktop Table View */}
                          <div className="hidden md:block">
                            <table className="w-full text-left border-collapse min-w-[800px]">
                              <thead>
                                <tr className="bg-[#f8f9fa] text-[10px] uppercase tracking-wider text-gray-500 border-b border-gray-100">
                                  <th className="p-3 font-bold w-1/3" aria-sort={tablaOrden?.col === 'nombre' ? (tablaOrden.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                                    <button type="button" onClick={() => alternarOrden('nombre')} className={`uppercase tracking-wider inline-flex items-center gap-1 hover:text-black transition-colors ${tablaOrden?.col === 'nombre' ? 'text-black' : ''}`}>
                                      {esEmpresa ? 'Servicio' : 'Producto'}<span className={tablaOrden?.col === 'nombre' ? '' : 'opacity-40'}>{flecha('nombre')}</span>
                                    </button>
                                  </th>
                                  {selectedStore === 'all' && <th className="p-3 font-bold">Tienda</th>}
                                  {thOrden('categoria', 'Categoría')}
                                  {inventarioOn && thOrden('stock', 'Stock')}
                                  {thOrden('estado', 'Estado')}
                                  {thOrden('precio', 'Precio')}
                                  <th className="p-3 font-bold text-right">Acciones</th>
                                </tr>
                              </thead>
                              <tbody>
                                {filteredProducts.map((p) => (
                                  <tr key={p.id} className={`group border-b border-gray-50 hover:bg-gray-50/50 transition-colors ${p.status === 'Agotado' ? 'opacity-70' : ''}`}>
                                    <td className="p-3">
                                      <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-lg bg-gray-100 overflow-hidden shrink-0 border border-gray-200">
                                          {p.image ? (
                                            <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                                          ) : (
                                            <div className="w-full h-full flex items-center justify-center">
                                              <span className="material-symbols-outlined text-gray-400">image</span>
                                            </div>
                                          )}
                                        </div>
                                        <div>
                                          <p className="font-bold text-gray-900 flex items-center gap-1.5 flex-wrap">
                                            {p.name}
                                            {tiendaConReservas(p.store) && p.reserva === true && (
                                              <span className="bg-orange-100 text-orange-800 text-[10px] font-black px-1.5 py-0.5 rounded tracking-wide uppercase">🗓️ Reserva</span>
                                            )}
                                            {p.es_combo && (
                                              <span className="bg-amber-100 text-amber-800 text-[10px] font-black px-1.5 py-0.5 rounded tracking-wide uppercase">
                                                🔥 Combo
                                              </span>
                                            )}
                                            {(() => {
                                              const comMatch = (p.description || '').match(RE_AFILIADO);
                                              const pct = (p as any).afiliado_comision ?? (comMatch ? comMatch[1] : null);
                                              if (!pct) return null;
                                              return (
                                                <span className="bg-sky-100 text-sky-800 text-[10px] font-black px-1.5 py-0.5 rounded tracking-wide uppercase flex items-center gap-0.5">
                                                  <span className="material-symbols-outlined text-[12px]">loyalty</span>
                                                  Afiliado {pct}%
                                                </span>
                                              );
                                            })()}
                                          </p>
                                          {p.subcategory && (
                                            <span className="text-xs font-medium text-gray-500 bg-white px-2 py-0.5 rounded border border-gray-100 mt-1 inline-block">
                                              {p.subcategory}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </td>
                                    {selectedStore === 'all' && (
                                      <td className="p-3">
                                        <span className="text-sm font-medium text-gray-600">{stores[p.store]?.name || p.store}</span>
                                      </td>
                                    )}
                                    <td className="p-3">
                                      {sinCategoria(p) ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200" title="Este producto no tiene una categoría válida: a tus clientes solo les sale en Todos">
                                          <span className="material-symbols-outlined text-[13px]">warning</span>
                                          Sin categoría
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">
                                          {p.category}
                                        </span>
                                      )}
                                    </td>
                                    {inventarioOn && <td className="p-3">{celdaStock(p)}</td>}
                                    <td className="p-3">
                                      <label className="flex items-center cursor-pointer">
                                        <div className="relative">
                                          <input type="checkbox" className="sr-only" checked={p.status === 'Activo'} onChange={() => toggleStatus(p.id, p.status)} />
                                          <div className={`block w-10 h-6 rounded-full transition-colors ${p.status === 'Activo' ? 'bg-[#25D366]' : 'bg-red-500'}`}></div>
                                          <div className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${p.status === 'Activo' ? 'translate-x-4' : ''}`}></div>
                                        </div>
                                        <span className={`ml-2 text-xs font-bold ${p.status === 'Activo' ? 'text-green-700' : 'text-red-600'}`}>{p.status === 'Activo' ? 'ACTIVO' : p.stock === 0 ? 'AGOTADO' : 'DESACTIVADO'}</span>
                                      </label>
                                    </td>
                                    <td className="p-3 font-bold text-gray-900">
                                      {precioOfertaVigente(p) !== null ? (
                                        <>
                                          S/ {precioOfertaVigente(p)!.toFixed(2)}
                                          <span className="block text-[11px] font-medium text-gray-400 line-through">S/ {Number(p.price).toFixed(2)}</span>
                                        </>
                                      ) : (
                                        <>S/ {Number(p.price).toFixed(2)}</>
                                      )}
                                    </td>
                                    <td className="p-3 text-right">
                                      {/* Solo se ocultan hasta pasar el mouse donde HAY mouse; en tablet/celular (sin hover) siempre se ven. */}
                                      <div className="flex items-center justify-end gap-1">
                                        <button
                                          onClick={() => toggleReserva(p)}
                                          className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors ${tiendaConReservas(p.store) && p.reserva === true ? 'text-orange-600 bg-orange-50 hover:bg-orange-100' : 'text-gray-400 hover:text-orange-600 hover:bg-orange-50'}`}
                                          title={tiendaConReservas(p.store) ? (p.reserva === true ? 'Quitar de reserva' : 'Activar reserva (los clientes podrán reservarlo por WhatsApp)') : 'Activar reserva'}
                                        >
                                          <span className="material-symbols-outlined text-[18px]">event_available</span>
                                        </button>
                                        <button
                                          onClick={() => handleEdit(p)}
                                          className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-black hover:bg-gray-100 rounded-lg transition-colors"
                                          title="Editar"
                                        >
                                          <span className="material-symbols-outlined text-[18px]">edit</span>
                                        </button>
                                        <button
                                          onClick={() => handleDuplicate(p)}
                                          className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-black hover:bg-gray-100 rounded-lg transition-colors"
                                          title="Duplicar (mismo producto en otro color o sabor)"
                                        >
                                          <span className="material-symbols-outlined text-[18px]">content_copy</span>
                                        </button>
                                        <button
                                          onClick={() => handleDelete(p.id, p.name)}
                                          disabled={isDeleting === p.id}
                                          className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-[#8c0009] hover:bg-[#8c0009]/8 rounded-lg transition-colors"
                                          title="Eliminar"
                                        >
                                          <span className={`material-symbols-outlined text-[18px] ${isDeleting === p.id ? 'animate-spin' : ''}`}>
                                            {isDeleting === p.id ? 'refresh' : 'delete'}
                                          </span>
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          {/* Mobile Cards View */}
                          <div className="md:hidden flex flex-col p-4 gap-3">
                            {filteredProducts.map((p) => (
                              <div key={p.id} className={`bg-white border border-gray-100 rounded-md p-3 flex gap-4 shadow-sm relative ${p.status === 'Agotado' ? 'opacity-70 grayscale-[0.3]' : ''}`}>
                                {/* Image */}
                                <div className="w-20 h-20 rounded-md bg-gray-50 border border-gray-100 overflow-hidden shrink-0">
                                  {p.image ? (
                                    <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center">
                                      <span className="material-symbols-outlined text-gray-400">image</span>
                                    </div>
                                  )}
                                </div>

                                {/* Details */}
                                <div className="flex flex-col flex-1 min-w-0 py-0.5">
                                  <div className="flex justify-between items-start gap-2">
                                    <h3 className="font-bold text-gray-900 text-[13px] leading-tight line-clamp-2">
                                      {p.es_combo && (
                                        <span className="bg-amber-100 text-amber-800 text-[9px] font-black px-1.5 py-0.5 rounded tracking-wide uppercase mr-1 inline-block align-middle">
                                          🔥 Combo
                                        </span>
                                      )}
                                      {(() => {
                                        const comMatch = (p.description || '').match(RE_AFILIADO);
                                        const pct = (p as any).afiliado_comision ?? (comMatch ? comMatch[1] : null);
                                        if (!pct) return null;
                                        return (
                                          <span className="bg-sky-100 text-sky-800 text-[9px] font-black px-1.5 py-0.5 rounded tracking-wide uppercase mr-1 inline-flex items-center gap-0.5 align-middle">
                                            <span className="material-symbols-outlined text-[11px]">loyalty</span>
                                            Afiliado {pct}%
                                          </span>
                                        );
                                      })()}
                                      {p.name}
                                    </h3>
                                    <span className="font-bold text-primary text-[13px] whitespace-nowrap">
                                      {precioOfertaVigente(p) !== null ? (
                                        <>S/ {precioOfertaVigente(p)!.toFixed(2)} <span className="text-[10px] font-medium text-gray-400 line-through">S/ {Number(p.price).toFixed(2)}</span></>
                                      ) : (
                                        <>S/ {Number(p.price).toFixed(2)}</>
                                      )}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                    {sinCategoria(p) ? (
                                      <span className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 uppercase font-bold tracking-wider flex items-center gap-1">
                                        <span className="material-symbols-outlined text-[12px]">warning</span>
                                        Sin categoría
                                      </span>
                                    ) : (
                                      <span className="text-[10px] text-gray-500 uppercase font-bold tracking-wider truncate">
                                        {p.category} {p.subcategory ? `• ${p.subcategory}` : ''}
                                      </span>
                                    )}
                                    {tiendaTiene(p.store, 'inventario') && (
                                      <>
                                        <span className="text-[10px] text-gray-300">•</span>
                                        {celdaStock(p)}
                                      </>
                                    )}
                                  </div>

                                  <div className="flex justify-between items-center mt-auto">
                                    <label className="flex items-center cursor-pointer" onClick={(e) => e.stopPropagation()}>
                                      <div className="relative">
                                        <input type="checkbox" className="sr-only" checked={p.status === 'Activo'} onChange={() => toggleStatus(p.id, p.status)} />
                                        <div className={`block w-8 h-5 rounded-full transition-colors ${p.status === 'Activo' ? 'bg-[#25D366]' : 'bg-red-500'}`}></div>
                                        <div className={`absolute left-0.5 top-0.5 bg-white w-4 h-4 rounded-full transition-transform ${p.status === 'Activo' ? 'translate-x-3' : ''}`}></div>
                                      </div>
                                      <span className={`ml-1.5 text-[9px] font-extrabold ${p.status === 'Activo' ? 'text-green-700' : 'text-red-600'}`}>
                                        {p.status === 'Activo' ? 'ACTIVO' : p.stock === 0 ? 'AGOTADO' : 'DESACTIVADO'}
                                      </span>
                                    </label>

                                    <div className="flex items-center gap-1">
                                      <button onClick={() => toggleReserva(p)} title={p.reserva === true && tiendaConReservas(p.store) ? 'Quitar de reserva' : 'Poner en reserva'} className={`p-1.5 rounded-lg transition-colors ${tiendaConReservas(p.store) && p.reserva === true ? 'text-orange-600 bg-orange-50' : 'text-gray-400 hover:text-orange-600 hover:bg-orange-50'}`}>
                                        <span className="material-symbols-outlined text-[16px]">event_available</span>
                                      </button>
                                      <button onClick={() => handleEdit(p)} className="p-1.5 text-gray-400 hover:text-black rounded-lg hover:bg-gray-100 transition-colors">
                                        <span className="material-symbols-outlined text-[16px]">edit</span>
                                      </button>
                                      <button onClick={() => handleDuplicate(p)} title="Duplicar" className="p-1.5 text-gray-400 hover:text-black rounded-lg hover:bg-gray-100 transition-colors">
                                        <span className="material-symbols-outlined text-[16px]">content_copy</span>
                                      </button>
                                      <button onClick={() => handleDelete(p.id, p.name)} className="p-1.5 text-gray-400 hover:text-[#8c0009] rounded-lg hover:bg-[#8c0009]/8 transition-colors">
                                        <span className={`material-symbols-outlined text-[16px] ${isDeleting === p.id ? 'animate-spin' : ''}`}>
                                          {isDeleting === p.id ? 'refresh' : 'delete'}
                                        </span>
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Páginas */}
                          {(ordenados.length > 20 || totalPaginas > 1) && (
                            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 text-xs font-semibold text-gray-600">
                              <span>Mostrando {desde + 1}–{Math.min(desde + tablaTamano, ordenados.length)} de {ordenados.length}</span>
                              <div className="flex items-center gap-2">
                                <label className="flex items-center gap-1.5">
                                  Por página
                                  <select value={tablaTamano} onChange={(e) => setTablaTamano(Number(e.target.value))} className="px-2 py-1 bg-gray-50 border border-gray-200 rounded-md cursor-pointer">
                                    {[20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
                                  </select>
                                </label>
                                <button type="button" disabled={paginaActual <= 1} onClick={() => setTablaPagina(paginaActual - 1)} className="px-3 py-1.5 rounded-md border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">← Anterior</button>
                                <span className="px-1">Página {paginaActual} de {totalPaginas}</span>
                                <button type="button" disabled={paginaActual >= totalPaginas} onClick={() => setTablaPagina(paginaActual + 1)} className="px-3 py-1.5 rounded-md border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">Siguiente →</button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </>
              );
            })()}
          </>
        )}

        {activeTab === 'categories' && (() => {
          const tienda = stores[focusedStore];
          if (!tienda) return <p className="text-sm text-gray-400">No hay una tienda seleccionada.</p>;
          const conteos: Record<string, number> = {};
          products.filter((p) => p.store === tienda.slug).forEach((p) => { conteos[p.category] = (conteos[p.category] || 0) + 1; });
          return (
            <>
              {pestanasCatalogo}
              <CategoriasTab
                key={tienda.slug}
                nombreTienda={tienda.name}
                categorias={tienda.categories}
                conteos={conteos}
                onGuardar={async (lista) => {
                  const { error } = await supabase.from('stores').update({ categories: lista }).eq('slug', tienda.slug);
                  if (error) { alert('No se pudo guardar: ' + error.message); return false; }
                  setDbStores((prev) => prev.map((x: any) => x.slug === tienda.slug ? { ...x, categories: lista } : x));
                  return true;
                }}
                onRenombrarProductos={async (viejo, nuevo) => {
                  const { error } = await supabase.from('products').update({ category: nuevo }).eq('store', tienda.slug).eq('category', viejo);
                  if (error) { alert('La categoría cambió, pero no se pudieron mover los productos: ' + error.message); return false; }
                  setProducts((prev) => prev.map((p) => p.store === tienda.slug && p.category === viejo ? { ...p, category: nuevo } : p));
                  refrescarTienda(tienda.slug);
                  return true;
                }}
              />
            </>
          );
        })()}

        {activeTab === 'orders' && (
          <div className="flex flex-col gap-6">
            {networkPedidos.length > 0 && (
              <div className="bg-white rounded-2xl border border-sky-200 p-4 sm:p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-[11px] font-bold mb-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-pulse" />
                      Boga Network · Pedidos de Revendedores
                    </div>
                    <h3 className="text-base font-black text-slate-900">
                      Pedidos de tiendas revendedoras ({networkPedidos.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      El revendedor cobra al cliente y te transfiere el costo proveedor. Cambia el estado aquí y se refleja en su panel.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {networkPedidos.map((np) => {
                    const ocupado = cambiandoNetworkPedidoId === np.id;
                    const itemsArr = Array.isArray(np.items) ? np.items : [];
                    return (
                      <div
                        key={np.id}
                        className={`rounded-2xl border p-4 flex flex-col gap-3 ${
                          np.status === 'Entregado'
                            ? 'border-emerald-200 bg-emerald-50/30'
                            : np.status === 'Cancelado'
                            ? 'border-red-200 bg-red-50/20'
                            : 'border-slate-200 bg-slate-50/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-black text-slate-900">
                                #{String(np.codigo || np.id).slice(0, 8).toUpperCase()}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-extrabold">
                                Tienda: {np.revendedor_nombre}
                              </span>
                              {np.pago_reportado ? (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                                  ✓ Pago reportado
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                  Pago pendiente
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-600 mt-1">
                              Cliente: <b>{np.customer_name}</b> · {np.customer_address}
                            </p>
                          </div>
                          <span
                            className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full shrink-0 ${
                              np.status === 'Entregado'
                                ? 'bg-emerald-100 text-emerald-800'
                                : np.status === 'En camino'
                                ? 'bg-sky-100 text-sky-800'
                                : np.status === 'Cancelado'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {np.status}
                          </span>
                        </div>

                        <div className="bg-white rounded-xl border border-slate-200/80 p-2.5 text-xs flex flex-col gap-1">
                          {itemsArr.map((it: any, i: number) => (
                            <div key={i} className="flex justify-between gap-2 text-[11px]">
                              <span className="text-slate-700 truncate">
                                {it.quantity || 1}x {it.name || it.id}
                              </span>
                              <span className="font-mono font-bold text-slate-800 shrink-0">
                                Costo: S/ {(Number(it.cost_price ?? it.price ?? 0) * (Number(it.quantity) || 1)).toFixed(2)}
                              </span>
                            </div>
                          ))}
                          <div className="border-t border-slate-100 pt-1.5 mt-1 flex items-center justify-between text-xs">
                            <span className="text-slate-500">
                              Venta cliente: <b className="text-slate-800">S/ {Number(np.total_amount).toFixed(2)}</b>
                            </span>
                            <span className="font-extrabold text-sky-700">
                              Tu cobro proveedor: S/ {Number(np.costo_proveedor).toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {['Pendiente', 'En camino', 'Entregado', 'Cancelado'].map((st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={ocupado || np.status === st}
                              onClick={() =>
                                cambiarEstadoNetworkPedido(
                                  np.id,
                                  st,
                                  np.tienda_proveedora,
                                  st === 'En camino' || st === 'Entregado'
                                )
                              }
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${
                                np.status === st
                                  ? st === 'Entregado'
                                    ? 'bg-emerald-600 text-white'
                                    : st === 'Cancelado'
                                    ? 'bg-red-600 text-white'
                                    : st === 'En camino'
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-amber-500 text-white'
                                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <PedidosTab
              pedidos={visibleOrders as Pedido[]}
              nombreTienda={(slug) => stores[slug]?.name || slug}
              colorTienda={(slug) => stores[slug]?.theme?.primary}
              mostrarTienda={selectedStore === 'all' && Object.keys(stores).length > 1}
              cambiarEstado={cambiarEstadoPedido}
              eliminar={eliminarPedido}
              puedeEliminar={esSuperadmin}
              silencio={silencio}
              alternarSilencio={alternarSilencio}
              ocupado={pedidoOcupado}
            />
          </div>
        )}

        {activeTab === 'afiliados' && (
          <div className="flex flex-col gap-3.5 sm:gap-5">
            {pestanasCatalogo}

            {/* Banner Informativo — compacto en celular, equilibrado en PC */}
            <div className="bg-gradient-to-r from-teal-900 via-emerald-900 to-slate-900 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 lg:p-6 text-white shadow-md relative overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-5">
              <div className="relative z-10 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[10px] sm:text-xs font-bold mb-1.5 sm:mb-2">
                  <span className="material-symbols-outlined text-[13px] sm:text-[15px]">verified</span>
                  <span>Boga Network · Red de Promotores</span>
                </div>
                <h2 className="text-base sm:text-xl font-black tracking-tight leading-snug">
                  Vende más con promotores de Boga Network
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-300 mt-1 leading-relaxed sm:hidden">
                  Activa productos y define tu comisión (desde 10%). Solo pagas cuando se concreta la venta.
                </p>
                <p className="hidden sm:block text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
                  Activa los productos que deseas promocionar y elige la comisión que pagas por cada venta concretada (desde 10%). Los promotores afiliados compartirán tus productos en sus estados de WhatsApp y redes. Solo pagas comisión cuando el cliente compra.
                </p>
              </div>

              {/* Métricas rápidas en tira compacta de 3 columnas */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 shrink-0 relative z-10">
                <div className="bg-white/10 backdrop-blur-md rounded-xl sm:rounded-2xl px-2 py-2 sm:px-3.5 sm:py-2.5 border border-white/10 text-center sm:min-w-[96px]">
                  <span className="text-[9px] sm:text-[10px] uppercase font-bold text-slate-300 block truncate">Catálogo</span>
                  <span className="text-base sm:text-lg font-black text-white leading-tight block mt-0.5">{productosTiendaActual.length}</span>
                  <span className="hidden sm:block text-[10px] text-slate-400">productos</span>
                </div>
                <div className="bg-emerald-500/20 backdrop-blur-md rounded-xl sm:rounded-2xl px-2 py-2 sm:px-3.5 sm:py-2.5 border border-emerald-400/30 text-center sm:min-w-[96px]">
                  <span className="text-[9px] sm:text-[10px] uppercase font-bold text-emerald-300 block truncate">En Red</span>
                  <span className="text-base sm:text-lg font-black text-emerald-300 leading-tight block mt-0.5">{productosAfiliadosActivos.length}</span>
                  <span className="hidden sm:block text-[10px] text-emerald-200/80">con comisión</span>
                </div>
                <div className="bg-white/10 backdrop-blur-md rounded-xl sm:rounded-2xl px-2 py-2 sm:px-3.5 sm:py-2.5 border border-white/10 text-center sm:min-w-[96px]">
                  <span className="text-[9px] sm:text-[10px] uppercase font-bold text-slate-300 block truncate">Com. Prom.</span>
                  <span className="text-base sm:text-lg font-black text-white leading-tight block mt-0.5">
                    {comisionPromedio > 0 ? `${comisionPromedio}%` : '15%'}
                  </span>
                  <span className="hidden sm:block text-[10px] text-slate-400">por venta</span>
                </div>
              </div>
            </div>

            {/* Barra de Filtros, Búsqueda y Guardar Cambios en Lote */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3 bg-white p-2.5 sm:p-3.5 rounded-2xl border border-gray-200 shadow-2xs">
              <div className="relative flex-1 lg:max-w-md">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[18px]">
                  search
                </span>
                <input
                  type="text"
                  value={busquedaAfiliados}
                  onChange={(e) => setBusquedaAfiliados(e.target.value)}
                  placeholder="Buscar producto por nombre o categoría..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 text-xs font-medium focus:outline-none focus:border-emerald-500 bg-gray-50 focus:bg-white transition"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 [scrollbar-width:none]">
                  <button
                    type="button"
                    onClick={() => setFiltroAfiliados('todos')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${filtroAfiliados === 'todos'
                      ? 'bg-gray-900 text-white shadow-2xs'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                  >
                    Todos ({productosTiendaActual.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFiltroAfiliados('activos')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap flex items-center gap-1 ${filtroAfiliados === 'activos'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">loyalty</span>
                    <span>Activos en Red ({productosAfiliadosActivos.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFiltroAfiliados('inactivos')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${filtroAfiliados === 'inactivos'
                      ? 'bg-gray-900 text-white shadow-2xs'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                  >
                    Sin Comisión ({productosTiendaActual.length - productosAfiliadosActivos.length})
                  </button>
                </div>
                <span className="hidden sm:inline-flex px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200/80 items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px]">loyalty</span>
                  <span>Activos en Red ({productosAfiliadosActivos.length})</span>
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setBusquedaModalAfiliados('');
                    setModalAgregarAfiliados(true);
                  }}
                  className="flex-1 sm:flex-none justify-center px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <span className="material-symbols-outlined text-[16px]">add</span>
                  <span>Agregar Productos</span>
                </button>

                {/* Botón Guardar Cambios en Lote */}
                <div className="flex items-center gap-2 flex-1 sm:flex-none sm:ml-auto">
                  {hayCambiosAfiliados && (
                    <button
                      type="button"
                      disabled={guardandoTodosAfiliados}
                      onClick={descartarCambiosAfiliados}
                      className="px-3 py-2 rounded-xl text-xs font-bold text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition cursor-pointer"
                    >
                      Descartar
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!hayCambiosAfiliados || guardandoTodosAfiliados}
                    onClick={guardarCambiosAfiliados}
                    className={`w-full sm:w-auto justify-center px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-xs cursor-pointer ${hayCambiosAfiliados
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95'
                      : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      }`}
                  >
                    {guardandoTodosAfiliados ? (
                      <>
                        <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Guardando...</span>
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[16px]">save</span>
                        <span>Guardar {hayCambiosAfiliados ? `(${cambiosPendientesAfiliados.length})` : 'Cambios'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Listado de Productos */}
            {/* Listado de Productos Activos en Afiliados */}
            {productosAfiliadosFiltrados.length === 0 ? (
              <div className="bg-white rounded-3xl border border-gray-200 p-8 sm:p-12 text-center flex flex-col items-center justify-center max-w-md mx-auto">
                <span className="material-symbols-outlined text-4xl text-gray-300 mb-2">inventory_2</span>
                <p className="text-sm font-bold text-gray-700">No se encontraron productos</p>
                <p className="text-xs text-gray-400 mt-1">Prueba cambiando el filtro o agrega productos a tu catálogo.</p>
                <span className="material-symbols-outlined text-4xl text-emerald-300 mb-2">loyalty</span>
                <p className="text-sm font-bold text-gray-800">
                  {busquedaAfiliados.trim()
                    ? 'No se encontraron productos activos con esa búsqueda'
                    : 'Aún no tienes productos en afiliados'}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  {busquedaAfiliados.trim()
                    ? 'Prueba con otro nombre o categoría.'
                    : 'Agrega productos de tu catálogo para que los promotores de Boga Network los compartan.'}
                </p>
                {!busquedaAfiliados.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setBusquedaModalAfiliados('');
                      setModalAgregarAfiliados(true);
                    }}
                    className="mt-4 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer active:scale-95"
                  >
                    <span className="material-symbols-outlined text-[16px]">add</span>
                    <span>Agregar Productos a Afiliados</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {productosAfiliadosFiltrados.map((prod) => {
                  const st = getAfiliadoEstado(prod);
                  const estaActivo = st.activo;
                  const pctSeleccionado = st.comision;
                  const precio = Number(prod.price) || 0;
                  const gananciaPromotor = (precio * (pctSeleccionado / 100)).toFixed(2);
                  const ingresoTienda = (precio - (precio * (pctSeleccionado / 100))).toFixed(2);
                  const esModificado = afiliadosDraft[prod.id] !== undefined;

                  return (
                    <div
                      key={prod.id}
                      className={`bg-white rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition shadow-2xs relative ${esModificado
                        ? 'border-amber-400 ring-2 ring-amber-100'
                        : estaActivo
                          ? 'border-emerald-300 ring-2 ring-emerald-100/80'
                          : 'border-gray-200 hover:border-gray-300'
                        }`}
                    >
                      {/* Badge si fue modificado en borrador */}
                      {esModificado && (
                        <div className="absolute -top-2.5 right-3 bg-amber-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-xs flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          <span>Pendiente de guardar</span>
                        </div>
                      )}

                      {/* Cabecera del Item */}
                      <div className="flex items-start gap-3">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-gray-100 overflow-hidden shrink-0 border border-gray-100">
                          {prod.image ? (
                            <img
                              src={prod.image}
                              alt={prod.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-300">
                              <span className="material-symbols-outlined text-2xl">image</span>
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide block truncate">
                            {prod.category || 'General'}
                          </span>
                          <h4 className="text-sm font-extrabold text-gray-900 leading-snug line-clamp-2 mt-0.5" title={prod.name}>
                            {prod.name}
                          </h4>
                          <span className="text-sm font-black text-gray-900 block mt-1.5">
                            S/ {precio.toFixed(2)}
                          </span>
                        </div>
                      </div>

                      {/* Configuración de Afiliado */}
                      <div className="pt-3 border-t border-gray-100 flex flex-col gap-3">
                        {/* Toggle de Activación */}
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={estaActivo}
                              disabled={guardandoTodosAfiliados}
                              onChange={(e) => {
                                toggleDraftAfiliado(prod, e.target.checked);
                              }}
                              className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                            />
                            <span className="text-xs font-bold text-gray-800">
                              {estaActivo ? 'Ofrecer a promotores' : 'Sin comisión de afiliados'}
                            </span>
                          </label>

                          {esModificado && (
                            <span className="text-[10px] text-amber-700 font-bold bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                              Editado
                            </span>
                          )}
                        </div>

                        {/* Botones de Porcentaje (Desde 10% según requisito) */}
                        {estaActivo && (
                          <div className="flex flex-col gap-2 pt-1 animate-in fade-in">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                              Porcentaje de comisión:
                            </span>
                            <div className="grid grid-cols-4 gap-1.5">
                              {[10, 15, 20, 30].map((pct) => (
                                <button
                                  key={pct}
                                  type="button"
                                  disabled={guardandoTodosAfiliados}
                                  onClick={() => setComisionDraftAfiliado(prod, pct)}
                                  className={`py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${pctSeleccionado === pct
                                    ? 'bg-emerald-600 text-white shadow-2xs'
                                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                                    }`}
                                >
                                  {pct}%
                                </button>
                              ))}
                            </div>

                            {/* Desglose de Ganancias */}
                            <div className="bg-emerald-50/80 border border-emerald-100 rounded-xl p-2.5 flex items-center justify-between text-xs mt-1">
                              <div>
                                <span className="text-[9px] uppercase font-bold text-emerald-700 block">
                                  Promotor gana
                                </span>
                                <span className="text-xs font-black text-emerald-800 block">
                                  +S/ {gananciaPromotor}
                                </span>
                              </div>
                              <div className="text-right border-l border-emerald-200/80 pl-3">
                                <span className="text-[9px] uppercase font-bold text-gray-500 block">
                                  Tu tienda recibe
                                </span>
                                <span className="text-xs font-black text-gray-900 block">
                                  S/ {ingresoTienda}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Modal para elegir y agregar productos al Programa de Afiliados */}
            {modalAgregarAfiliados && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
                onClick={() => setModalAgregarAfiliados(false)}
              >
                <div
                  className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-gray-200 overflow-hidden animate-in zoom-in-95"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-black text-gray-900">
                        Agregar Productos a Afiliados
                      </h3>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Elige los productos que deseas ofrecer a promotores (comisión inicial 15%, editable luego).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setModalAgregarAfiliados(false)}
                      className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <span className="material-symbols-outlined text-[18px]">close</span>
                    </button>
                  </div>

                  <div className="p-3.5 sm:p-4 border-b border-gray-100 bg-gray-50/70">
                    <div className="relative">
                      <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[18px]">
                        search
                      </span>
                      <input
                        type="text"
                        value={busquedaModalAfiliados}
                        onChange={(e) => setBusquedaModalAfiliados(e.target.value)}
                        placeholder="Buscar producto para agregar..."
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 text-xs font-medium bg-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {productosParaAgregarAfiliados.length === 0 ? (
                      <div className="col-span-full py-10 text-center text-gray-400 text-xs">
                        No hay más productos disponibles para agregar.
                      </div>
                    ) : (
                      productosParaAgregarAfiliados.map((prod) => (
                        <div
                          key={prod.id}
                          className="flex items-center gap-3 p-2.5 rounded-2xl border border-gray-200 hover:border-emerald-300 bg-white transition"
                        >
                          <div className="w-12 h-12 rounded-xl bg-gray-100 overflow-hidden shrink-0">
                            {prod.image ? (
                              <img src={prod.image} alt={prod.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-gray-300">
                                <span className="material-symbols-outlined text-xl">image</span>
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-gray-900 truncate">{prod.name}</p>
                            <p className="text-[11px] text-gray-500">S/ {Number(prod.price || 0).toFixed(2)}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleDraftAfiliado(prod, true)}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 text-[11px] font-black transition cursor-pointer shrink-0 flex items-center gap-1"
                          >
                            <span className="material-symbols-outlined text-[14px]">add</span>
                            <span>Agregar</span>
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="p-3.5 sm:p-4 border-t border-gray-100 bg-gray-50 flex items-center justify-between gap-3">
                    <span className="text-xs text-gray-600 font-semibold">
                      Activos en red: <strong className="text-emerald-700">{productosAfiliadosActivos.length}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setModalAgregarAfiliados(false)}
                      className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-black cursor-pointer transition"
                    >
                      Listo
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Barra flotante inferior cuando hay cambios pendientes */}
            {hayCambiosAfiliados && (
              <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 backdrop-blur-md text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-4 border border-slate-700 animate-in slide-in-from-bottom-5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                  <span className="text-xs font-bold text-slate-200">
                    Tienes <strong className="text-white">{cambiosPendientesAfiliados.length}</strong> {cambiosPendientesAfiliados.length === 1 ? 'cambio pendiente' : 'cambios pendientes'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={guardandoTodosAfiliados}
                    onClick={descartarCambiosAfiliados}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
                  >
                    Descartar
                  </button>
                  <button
                    type="button"
                    disabled={guardandoTodosAfiliados}
                    onClick={guardarCambiosAfiliados}
                    className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs transition shadow-md flex items-center gap-1.5 active:scale-95 cursor-pointer"
                  >
                    {guardandoTodosAfiliados ? (
                      <>
                        <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Guardando...</span>
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[16px]">check</span>
                        <span>Guardar Cambios</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Toast de éxito al guardar */}
            {afiliadosGuardadoExito && (
              <div className="fixed bottom-6 right-6 z-50 bg-emerald-700 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 border border-emerald-500 animate-in slide-in-from-bottom-4">
                <span className="material-symbols-outlined text-lg">check_circle</span>
                <span className="text-xs font-bold">¡Cambios guardados correctamente en catálogo de afiliados!</span>
              </div>
            )}
          </div>
        )}

        {activeTab === 'stores' && (
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-black tracking-tight text-gray-900">Mis Tiendas</h2>
                <p className="text-sm text-gray-500 font-medium mt-1">Personaliza el perfil y apariencia de cada sucursal.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {Object.values(stores).filter(store => dbStores.find((s: any) => s.slug === store.slug)).map((store) => {
                const dbStore = dbStores.find((s: any) => s.slug === store.slug);
                const displayName = dbStore?.name || store.name;
                const displayTagline = dbStore?.tagline || store.tagline;
                const heroImg = dbStore?.hero_image || store.heroImage;
                const productCount = products.filter(p => p.store === store.slug).length;
                return (
                  <div key={store.slug} className="bg-white border border-gray-100 rounded-lg overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 group">
                    {/* Hero */}
                    <div className="h-36 relative overflow-hidden bg-gray-100">
                      {heroImg && <img src={heroImg} alt={displayName} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                      <div className="absolute top-3 right-3">
                        <span className="text-[10px] font-bold text-white bg-green-500/90 backdrop-blur-sm px-2 py-0.5 rounded-full uppercase tracking-wider">Activo</span>
                      </div>
                      <div className="absolute bottom-3 left-3 right-3">
                        <h3 className="text-white font-extrabold text-base leading-tight drop-shadow">{displayName}</h3>
                        <p className="text-white/75 text-[11px] font-medium mt-0.5">{displayTagline}</p>
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="p-4 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-semibold text-gray-500 bg-gray-50 px-2.5 py-1 rounded-full border border-gray-100">
                          {store.marketplaceCategory}
                        </span>
                        <span className="text-[11px] font-semibold text-gray-400">
                          {productCount} producto{productCount !== 1 ? 's' : ''}
                        </span>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <a
                          href={urlDeTienda(store.slug)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-black hover:bg-gray-100 rounded-lg transition-colors"
                          title="Ver tienda"
                        >
                          <span className="material-symbols-outlined text-[18px]">open_in_new</span>
                        </a>
                        <button
                          onClick={() => {
                            setSelectedStore(store.slug);
                            setIsQRModalOpen(true);
                          }}
                          className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-black hover:bg-gray-100 rounded-lg transition-colors"
                          title="Código QR"
                        >
                          <span className="material-symbols-outlined text-[18px]">qr_code_2</span>
                        </button>
                        <button
                          onClick={() => exportStoreMenuPDF(store.slug)}
                          disabled={isExporting}
                          className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-[#8c0009] hover:bg-[#8c0009]/8 rounded-lg transition-colors disabled:opacity-50"
                          title="Exportar PDF"
                        >
                          <span className="material-symbols-outlined text-[18px]">picture_as_pdf</span>
                        </button>
                        <button
                          onClick={() => openStoreEditor(store.slug)}
                          className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-black hover:bg-gray-100 rounded-lg transition-colors"
                          title="Editar tienda"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Info banner */}
            <div className="bg-gray-50 border border-dashed border-gray-200 rounded-lg p-5 flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-[var(--tienda-color)]/10 text-[var(--tienda-color)] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>tips_and_updates</span>
              </div>
              <div>
                <h4 className="font-bold text-gray-900 text-sm">Personaliza cada tienda</h4>
                <p className="text-sm text-gray-500 mt-1">Haz clic en <strong>Editar</strong> para cambiar el nombre, slogan, foto de portada y logo de cada tienda. Los cambios se guardan en la nube y se reflejan en el marketplace automáticamente.</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'cobros' && tiendaConCobros && (
          <CobrosMensuales slug={tiendaConCobros} />
        )}

        {activeTab === 'metrics' && (
          <div className="flex flex-col gap-6">
            {/* El titulo de la seccion ya lo pone el header de la pagina */}

            {(() => {
              // Ventas registradas en la caja (POS), en hora de Perú. Las canceladas no cuentan.
              const validas = visibleOrders.filter(o => o.status !== 'Cancelado');
              const hoy = hoyLima();
              const mes = hoy.slice(0, 7);
              const total = (lista: any[]) => lista.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
              const deHoy = validas.filter(o => fechaLima(o.created_at) === hoy);
              const delMes = validas.filter(o => fechaLima(o.created_at).slice(0, 7) === mes);

              // Más vendidos del mes, por unidades.
              const porProducto = new Map<string, { name: string; unidades: number; monto: number }>();
              delMes.forEach(o => {
                const items = Array.isArray(o.items) ? o.items : typeof o.items === 'string' ? (() => { try { return JSON.parse(o.items); } catch { return []; } })() : [];
                items.forEach((it: any) => {
                  const clave = String(it.id ?? it.name);
                  const previo = porProducto.get(clave) ?? { name: it.name, unidades: 0, monto: 0 };
                  previo.unidades += Number(it.quantity) || 0;
                  previo.monto += (Number(it.price) || 0) * (Number(it.quantity) || 0);
                  porProducto.set(clave, previo);
                });
              });
              const masVendidos = Array.from(porProducto.values()).sort((a, b) => b.unidades - a.unidades).slice(0, 5);

              // Mercadería en stock (solo tiendas con inventario y productos con unidades contadas).
              const enStock = products.filter(p => (selectedStore === 'all' || p.store === selectedStore) && tiendaTiene(p.store, 'inventario') && !stockIlimitado(p) && p.stock > 0);
              const unidadesStock = enStock.reduce((n, p) => n + p.stock, 0);
              const valorVenta = enStock.reduce((n, p) => n + p.stock * (Number(p.price) || 0), 0);
              // Por producto: lo que está en lotes de compra se valora con el costo de cada lote; el resto (stock de antes de usar lotes) con el costo del producto.
              const detalle = enStock.map(p => {
                const susLotes = lotes.filter(l => l.product_id === p.id);
                const enLotes = Math.min(p.stock, susLotes.reduce((n, l) => n + l.cantidad_restante, 0));
                const sinLote = p.stock - enLotes;
                const conCostoLotes = susLotes.filter(l => l.costo != null);
                const unidCostadas = conCostoLotes.reduce((n, l) => n + l.cantidad_restante, 0) + (p.costo != null ? sinLote : 0);
                const invers = conCostoLotes.reduce((n, l) => n + l.cantidad_restante * (l.costo as number), 0) + (p.costo != null ? sinLote * p.costo : 0);
                return { p, susLotes, sinLote, unidCostadas, invers };
              });
              const conCosto = detalle.filter(d => d.unidCostadas > 0);
              const inversion = detalle.reduce((n, d) => n + d.invers, 0);
              const gananciaEst = detalle.reduce((n, d) => n + d.unidCostadas * (Number(d.p.price) || 0) - d.invers, 0);
              const conVariosPrecios = detalle.filter(d => d.susLotes.length > 0 || d.p.costo != null);

              const kpi = (icono: string, color: string, titulo: string, valor: string, nota?: string, colorValor = 'text-gray-900') => (
                <div className="min-w-0">
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center mb-3 ${color}`}>
                    <span className="material-symbols-outlined text-[20px]">{icono}</span>
                  </div>
                  <p className="text-xs font-bold text-gray-500">{titulo}</p>
                  <p className={`text-2xl md:text-[1.7rem] leading-tight font-black mt-0.5 truncate ${colorValor}`}>{valor}</p>
                  {nota && <p className="text-[11px] font-semibold text-gray-400 mt-0.5">{nota}</p>}
                </div>
              );
              const hayCosto = conCosto.length > 0;

              return (
                <>
                  {/* Dos tableros lado a lado: lo que vendes y lo que tienes en mercadería, separados para que no se confundan. */}
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 border-t-4 border-t-green-500">
                      <div className="flex items-center justify-between mb-4">
                        <h2 className="text-sm font-extrabold uppercase tracking-widest text-gray-700">Ventas</h2>
                        <span className="text-[11px] font-semibold text-gray-400">lo que ya cobraste</span>
                      </div>
                      <div className="grid grid-cols-3 gap-4">
                        {kpi('payments', 'bg-green-50 text-green-600', 'Ventas de hoy', `S/ ${total(deHoy).toFixed(2)}`)}
                        {kpi('shopping_bag', 'bg-blue-50 text-blue-600', 'Ventas hoy', String(deHoy.length), 'registradas')}
                        {kpi('calendar_month', 'bg-purple-50 text-purple-600', 'Ventas del mes', `S/ ${total(delMes).toFixed(2)}`)}
                      </div>
                    </section>

                    <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 border-t-4 border-t-amber-500">
                      <div className="flex items-center justify-between mb-4 gap-2">
                        <h2 className="text-sm font-extrabold uppercase tracking-widest text-gray-700">Valor del inventario</h2>
                        <span className="text-[11px] font-semibold text-gray-400 text-right">{enStock.length > 0 ? `${unidadesStock.toLocaleString('es-PE')} unid. · ${enStock.length} productos` : 'lo que tienes en stock'}</span>
                      </div>
                      {enStock.length === 0 ? (
                        <p className="text-sm text-gray-500 py-4">Aquí verás cuánto vale tu mercadería cuando tengas productos con stock contado (con el módulo de inventario).</p>
                      ) : (
                        <div className="grid grid-cols-3 gap-4">
                          {kpi('sell', 'bg-amber-50 text-amber-600', 'A precio de venta', `S/ ${valorVenta.toFixed(2)}`)}
                          {kpi('savings', 'bg-sky-50 text-sky-600', 'Tu inversión', hayCosto ? `S/ ${inversion.toFixed(2)}` : '—', hayCosto ? undefined : 'sin costos aún')}
                          {kpi('trending_up', hayCosto && gananciaEst < 0 ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600', 'Ganancia estimada', hayCosto ? `S/ ${gananciaEst.toFixed(2)}` : '—', hayCosto ? undefined : 'sin costos aún', hayCosto && gananciaEst < 0 ? 'text-red-600' : hayCosto ? 'text-green-700' : 'text-gray-900')}
                        </div>
                      )}
                      {enStock.length > 0 && (
                        <p className="text-[11px] text-gray-400 mt-4">
                          {!hayCosto
                            ? 'Anota el costo al ingresar mercadería (botón +) o el «Costo por unidad» al editar un producto para ver tu inversión y ganancia.'
                            : conCosto.length < enStock.length
                              ? `Inversión y ganancia cuentan solo las unidades con costo anotado (${conCosto.length} de ${enStock.length} productos).`
                              : 'Calculado con el costo de cada compra que anotaste.'}
                        </p>
                      )}
                    </section>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    <div className="bg-white border border-gray-100 rounded-xl overflow-hidden shadow-sm">
                      <div className="p-4 border-b border-gray-100 bg-gray-50">
                        <h3 className="font-bold text-gray-900">Productos más vendidos del mes</h3>
                      </div>
                      {masVendidos.length === 0 ? (
                        <div className="p-8 text-center">
                          <p className="text-gray-500">Todavía no hay ventas este mes. Cuando cobres en la caja, aquí verás qué se vende más.</p>
                        </div>
                      ) : (
                        <ul className="divide-y divide-gray-50">
                          {masVendidos.map((m, idx) => (
                            <li key={m.name + idx} className="flex items-center gap-3 px-4 py-3">
                              <span className="w-6 h-6 rounded-full bg-[var(--tienda-color)]/10 text-[var(--tienda-color)] text-xs font-black flex items-center justify-center shrink-0">{idx + 1}</span>
                              <span className="flex-1 min-w-0 truncate text-sm font-bold text-gray-900">{m.name}</span>
                              <span className="text-xs font-semibold text-gray-500">{m.unidades} unid.</span>
                              <span className="text-sm font-extrabold text-gray-900">S/ {m.monto.toFixed(2)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {conVariosPrecios.length > 0 && (
                      <div className="bg-white border border-gray-100 rounded-xl overflow-hidden shadow-sm">
                        <div className="p-4 border-b border-gray-100 bg-gray-50">
                          <h3 className="font-bold text-gray-900">Unidades por precio de compra</h3>
                          <p className="text-[11px] text-gray-400">Cuántas te quedan de cada lote, por producto</p>
                        </div>
                        <ul className="divide-y divide-gray-50 max-h-[22rem] overflow-y-auto">
                          {conVariosPrecios.map(d => (
                            <li key={d.p.id} className="px-4 py-3 text-xs flex flex-wrap items-baseline gap-x-3 gap-y-1">
                              <span className="font-bold text-gray-900 min-w-0 flex-1 truncate text-sm">{d.p.name}</span>
                              <span className="text-gray-600 font-semibold">
                                {d.susLotes.map(l => `${l.cantidad_restante} × ${l.costo != null ? `S/ ${l.costo.toFixed(2)}` : 'sin costo'}`).join(' · ')}
                                {d.sinLote > 0 && `${d.susLotes.length ? ' · ' : ''}${d.sinLote} × ${d.p.costo != null ? `S/ ${d.p.costo.toFixed(2)}` : 'sin costo'}`}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}

            {/* Install App Card for Mobile users */}
            <div className="md:hidden bg-[var(--tienda-color)] text-white p-6 rounded-md shadow-md mt-2 flex flex-col items-center text-center">
              <span className="material-symbols-outlined text-4xl mb-2">install_mobile</span>
              <h3 className="font-bold text-lg mb-1">Instalar Boga Dash</h3>
              <p className="text-white/80 text-sm mb-4">Instala la app en tu celular para una experiencia más rápida y nativa.</p>
              <button
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    localStorage.removeItem('bogadash_pwa_stats');
                    window.location.reload();
                  }
                }}
                className="w-full py-3 bg-white text-[var(--tienda-color)] rounded-md font-bold hover:bg-gray-50 transition-colors"
              >
                Instalar Ahora
              </button>
            </div>
          </div>
        )}

        {activeTab === 'pos' && !posDisponible && (
          <div className="p-12 text-center flex flex-col items-center justify-center bg-white border border-gray-100 rounded-lg shadow-sm">
            <span className="material-symbols-outlined text-4xl text-gray-300 mb-2">lock</span>
            <p className="text-gray-700 font-bold text-sm">Esta tienda no tiene la caja (POS) activada.</p>
            <p className="text-gray-500 text-xs mt-1">Elige otra tienda arriba o pídenos activarla.</p>
          </div>
        )}

        {activeTab === 'pos' && posDisponible && (
          <Link href={`/admin/caja?tienda=${focusedStore}`} className="md:hidden mb-2 flex items-center justify-center gap-1.5 bg-white text-gray-800 border border-gray-200 rounded-md h-9 text-xs font-bold">
            <span className="material-symbols-outlined text-[16px]">payments</span>
            Caja chica: abrir, gastos y cierre
          </Link>
        )}
        {activeTab === 'pos' && posDisponible && (
          <div className="flex flex-col lg:flex-row gap-3 w-full items-stretch lg:items-start bg-[#f8f9fa] p-2 md:p-3 min-h-[calc(100vh-100px)] rounded-lg">
            {/* Catalog Grid (Left Side) — min-w-0 para que ceda espacio al carrito
                en vez de empujarlo fuera de la pantalla */}
            <div className="flex-1 min-w-0 w-full flex flex-col gap-3 pb-60 lg:pb-0">
              {/* Row 1: Unified Search Bar & Categories */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center w-full gap-2 bg-white p-1 md:p-1.5 rounded-md border border-[#e1e3e4]/40 shadow-sm shrink-0">
                <div className="flex items-center gap-1.5 w-full sm:w-auto shrink-0">
                  <div className="relative flex-1 sm:w-56 shrink-0 group">
                    <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">search</span>
                    <input
                      type="text"
                      value={posProductSearch}
                      onChange={(e) => setPosProductSearch(e.target.value)}
                      placeholder="Buscar productos..."
                      className="w-full h-8 pl-8 pr-2.5 bg-gray-50 border border-[#e1e3e4]/40 rounded-lg focus:ring-1 focus:ring-[var(--tienda-color)] focus:border-[var(--tienda-color)] focus:outline-none transition-all text-xs font-medium text-[#191c1d]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={abrirEscanerPos}
                    className="h-8 px-3 shrink-0 rounded-lg bg-[var(--tienda-color)] text-white text-xs font-bold flex items-center gap-1.5 active:scale-95 cursor-pointer shadow-sm"
                    title="Escanear código de barras con la cámara"
                  >
                    <span className="material-symbols-outlined text-[18px]">photo_camera</span>
                    Escanear
                  </button>
                </div>
                <div className="flex-1 flex gap-1 overflow-x-auto hide-scrollbar py-0.5" style={{ scrollbarWidth: 'none' }}>
                  <button
                    onClick={() => setPosProductCategory('all')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-all border ${posProductCategory === 'all'
                      ? 'bg-[var(--tienda-color)] text-white border-transparent shadow-sm'
                      : 'bg-transparent text-gray-600 border-gray-100 hover:bg-gray-50'
                      }`}
                  >
                    Todos
                  </button>
                  {Array.from(new Set(visibleProducts.filter(p => p.store === focusedStore).map(p => p.category))).map(cat => (
                    <button
                      key={cat}
                      onClick={() => setPosProductCategory(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-all border ${posProductCategory === cat
                        ? 'bg-[var(--tienda-color)] text-white border-transparent shadow-sm'
                        : 'bg-transparent text-gray-600 border-gray-100 hover:bg-gray-50'
                        }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grid */}
              {(() => {
                const posFilteredStoreProducts = visibleProducts.filter(p => p.store === focusedStore);
                const esAgotado = (p: Product) => {
                  const conInventario = tiendaTiene(p.store, 'inventario');
                  const limitado = conInventario && !stockIlimitado(p);
                  return p.status === 'Agotado' || (limitado && p.stock <= 0);
                };
                const posProducts = posFilteredStoreProducts
                  .filter(p => {
                    const matchesSearch = p.name.toLowerCase().includes(posProductSearch.toLowerCase()) ||
                      p.category.toLowerCase().includes(posProductSearch.toLowerCase());
                    const matchesCategory = posProductCategory === 'all' || p.category === posProductCategory;
                    return matchesSearch && matchesCategory;
                  })
                  .sort((a, b) => Number(esAgotado(a)) - Number(esAgotado(b)));

                if (posProducts.length === 0) {
                  return (
                    <div className="p-12 text-center flex flex-col items-center justify-center bg-white border border-[#e1e3e4]/40 rounded-lg shadow-sm">
                      <span className="material-symbols-outlined text-4xl text-gray-300 mb-2">shopping_basket</span>
                      <p className="text-gray-500 font-bold text-sm">No se encontraron productos.</p>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6 gap-2">
                    {posProducts.map(p => {
                      const cartItem = posCart.find(item => item.product.id === p.id);
                      const quantity = cartItem?.quantity || 0;
                      const conInventario = tiendaTiene(p.store, 'inventario');
                      const limitado = conInventario && !stockIlimitado(p);
                      const agotado = esAgotado(p);
                      const enMaximo = limitado && quantity >= p.stock;
                      return (
                        <div
                          key={p.id}
                          onClick={() => { if (!agotado) addToCart(p); }}
                          className={`product-card text-left flex flex-col bg-white border rounded-md overflow-hidden transition-all group ${agotado ? 'opacity-50 cursor-not-allowed' : 'hover:shadow-sm active:scale-[0.98] cursor-pointer'
                            } ${quantity > 0 ? 'border-[var(--tienda-color)] ring-1 ring-[var(--tienda-color)]/20' : 'border-[#e1e3e4]/30'
                            }`}
                        >
                          <div className="h-20 w-full bg-[#ffece9] relative overflow-hidden shrink-0">
                            {p.image ? (
                              <img src={p.image} alt={p.name} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-gray-400">
                                <span className="material-symbols-outlined text-xl">image</span>
                              </div>
                            )}
                            {(agotado || quantity > 0 || limitado) && (
                              <div className={`absolute top-1 right-1 px-1 py-0.5 backdrop-blur rounded font-bold text-[7px] ${agotado ? 'bg-[#8c0009] text-white' : 'bg-white/90 text-[var(--tienda-color)]'}`}>
                                {agotado ? 'AGOTADO' : enMaximo ? `${quantity} EN CARRO · MÁX.` : quantity > 0 ? `${quantity} EN CARRO` : `QUEDAN ${p.stock}`}
                              </div>
                            )}
                          </div>
                          <div className="p-1.5 flex-1 flex flex-col justify-between">
                            <h3 className="font-bold text-[11px] text-[#191c1d] truncate leading-tight" title={p.name}>{p.name}</h3>
                            <div className="flex items-center justify-between mt-1">
                              <p className="font-extrabold text-xs text-[var(--tienda-color)]">
                                S/ {(precioOfertaVigente(p) ?? p.price).toFixed(2)}
                                {precioOfertaVigente(p) !== null && <span className="ml-1 text-[9px] font-medium text-gray-400 line-through">S/ {p.price.toFixed(2)}</span>}
                              </p>
                              {quantity > 0 && (
                                <div className="flex items-center gap-0.5 bg-[#ffece9] border border-[#e1e3e4]/20 p-0.5 rounded" onClick={e => e.stopPropagation()}>
                                  <button
                                    onClick={() => removeFromCart(p.id)}
                                    className="text-gray-500 hover:text-[#8c0009] transition-colors flex items-center justify-center font-bold text-[10px] bg-white rounded shadow-sm cursor-pointer"
                                    style={{ width: '18px', height: '18px' }}
                                  >
                                    -
                                  </button>
                                  <span className="text-[10px] font-black text-[#191c1d] w-3 text-center">{quantity}</span>
                                  <button
                                    onClick={() => addToCart(p)}
                                    className="text-gray-500 hover:text-[var(--tienda-color)] transition-colors flex items-center justify-center font-bold text-[10px] bg-white rounded shadow-sm cursor-pointer"
                                    style={{ width: '18px', height: '18px' }}
                                  >
                                    +
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            {/* Sidebar (Right Side) - Desktop Only */}
            <aside className="hidden lg:flex w-full lg:w-[320px] lg:h-[calc(100vh-100px)] lg:sticky lg:top-[80px] bg-white border border-[#e1e3e4]/40 rounded-lg flex-col shrink-0 overflow-hidden shadow-sm">
              {/* Receipt Header */}
              <div className="p-2 border-b border-[#e1e3e4]/30 bg-[#f8f9fa]">
                <div className="flex items-center justify-between">
                  <h2 className="font-extrabold text-[11px] text-[#191c1d]">Venta Actual</h2>
                  <button
                    onClick={() => setPosCart([])}
                    className="text-[#8c0009] hover:text-[#6b0007] font-bold text-[9px] hover:underline cursor-pointer"
                  >
                    Limpiar Todo
                  </button>
                </div>
                <button
                  onClick={() => setIsCustomerDetailsOpen(!isCustomerDetailsOpen)}
                  className="flex items-center gap-1 text-[var(--tienda-color)] font-bold text-[9px] mt-0.5 hover:underline cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[13px]">person_add</span>
                  {posCustomerName ? `${posCustomerName} (${posCustomerPhone || 'Sin Celular'})` : 'Agregar Cliente'}
                </button>
              </div>

              {/* Collapsible Customer Form */}
              {isCustomerDetailsOpen && (
                <div className="p-2 border-b border-[#e1e3e4]/20 bg-white flex flex-col gap-1">
                  <h4 className="text-[7px] font-extrabold text-gray-400 uppercase tracking-widest">Datos del Cliente</h4>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={posCustomerName}
                      onChange={(e) => setPosCustomerName(e.target.value)}
                      placeholder="Nombre"
                      className="w-full px-1.5 py-0.5 bg-[#ffece9]/40 border border-[#e1e3e4]/30 rounded text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--tienda-color)] h-7"
                    />
                    <input
                      type="text"
                      value={posCustomerPhone}
                      onChange={(e) => setPosCustomerPhone(e.target.value)}
                      placeholder="WhatsApp"
                      className="w-full px-1.5 py-0.5 bg-[#ffece9]/40 border border-[#e1e3e4]/30 rounded text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--tienda-color)] h-7"
                    />
                  </div>
                </div>
              )}

              {/* Seller Selection */}
              <div className="p-2 border-b border-[#e1e3e4]/10 bg-white/65 flex items-center justify-between gap-2 shrink-0">
                <span className="text-[8px] font-extrabold text-gray-400 uppercase tracking-widest shrink-0">Vendedor:</span>
                <div className="flex-1 flex gap-1 justify-end">
                  <select
                    value={posSeller}
                    onChange={(e) => setPosSeller(e.target.value)}
                    className="px-1.5 py-0.5 bg-[#ffece9]/40 border border-[#e1e3e4]/30 rounded text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--tienda-color)] cursor-pointer h-7"
                  >
                    <option value="Administrador">Admin</option>
                    {equipo.map(n => <option key={n} value={n}>{n}</option>)}
                    <option value="Otro">Otro...</option>
                  </select>
                  {posSeller === 'Otro' && (
                    <input
                      type="text"
                      value={customSeller}
                      onChange={(e) => setCustomSeller(e.target.value)}
                      placeholder="Nombre"
                      className="w-24 px-1.5 py-0.5 bg-[#ffece9]/40 border border-[#e1e3e4]/30 rounded text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--tienda-color)] h-7"
                    />
                  )}
                  <button type="button" onClick={() => setIsEquipoOpen(v => !v)} title="Mi equipo" className="w-7 h-7 shrink-0 flex items-center justify-center rounded border border-[#e1e3e4]/40 text-gray-500 hover:text-[var(--tienda-color)] cursor-pointer">
                    <span className="material-symbols-outlined text-[15px]">group</span>
                  </button>
                </div>
              </div>
              {panelEquipo}

              {/* Cart Items List */}
              <div className="flex-1 overflow-y-auto p-2 space-y-1.5 min-h-[90px] custom-scrollbar bg-white/20">
                {posCart.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-gray-400 py-4">
                    <span className="material-symbols-outlined text-xl mb-1">shopping_basket</span>
                    <p className="text-[10px] font-semibold">El carrito está vacío</p>
                  </div>
                ) : (
                  posCart.map((item) => (
                    <div key={item.product.id} className="flex items-center justify-between gap-2 pb-1.5 border-b border-gray-100 last:border-0 last:pb-0">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-xs text-[#191c1d] truncate">{item.product.name}</h4>
                        {renderPosItemPrice(item, 'text-[10px]')}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-bold text-xs text-[#191c1d]">S/ {(item.product.price * item.quantity).toFixed(2)}</span>
                        <div className="flex items-center gap-0.5 bg-[#ffece9] border border-[#e1e3e4]/20 p-0.5 rounded">
                          <button
                            onClick={() => removeFromCart(item.product.id)}
                            className="text-gray-500 hover:text-[#8c0009] transition-colors flex items-center justify-center font-bold text-[10px] bg-white rounded shadow-sm cursor-pointer"
                            style={{ width: '18px', height: '18px' }}
                          >
                            -
                          </button>
                          <span className="text-[10px] font-black text-[#191c1d] w-3 text-center">{item.quantity}</span>
                          <button
                            onClick={() => addToCart(item.product)}
                            className="text-gray-500 hover:text-[var(--tienda-color)] transition-colors flex items-center justify-center font-bold text-[10px] bg-white rounded shadow-sm cursor-pointer"
                            style={{ width: '18px', height: '18px' }}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Checkout Summary Footer */}
              <div className="p-2 bg-[#f8f9fa] border-t border-[#e1e3e4]/30">
                <div className="space-y-0.5 mb-1.5">
                  <div className="flex justify-between text-gray-500 font-semibold text-[9px]">
                    <span>Subtotal</span>
                    <span>S/ {posCart.reduce((sum, item) => sum + item.product.price * item.quantity, 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-gray-500 font-semibold text-[9px]">
                    <span>IGV (18% Incluido)</span>
                    <span>S/ {(posCart.reduce((sum, item) => sum + item.product.price * item.quantity, 0) * 0.18 / 1.18).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[#191c1d] font-black text-[11px] mt-0.5 pt-0.5 border-t border-[#e1e3e4]/20">
                    <span>Total</span>
                    <span>S/ {posCart.reduce((sum, item) => sum + item.product.price * item.quantity, 0).toFixed(2)}</span>
                  </div>
                </div>

                {/* Payment Actions */}
                <div className="flex flex-col gap-2">
                  <div className="flex flex-col gap-1">
                    <h4 className="text-[8px] font-extrabold text-gray-400 uppercase tracking-widest">Método de Pago</h4>
                    <div className="grid grid-cols-3 gap-1">
                      {POS_PAYMENT_METHODS.map(m => {
                        const on = posPaymentMethod === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setPosPaymentMethod(m.id)}
                            className="py-1.5 px-1 rounded-lg border-2 transition-all flex flex-col items-center gap-0.5 cursor-pointer bg-white"
                            style={on ? { borderColor: m.color, background: `${m.color}0d`, color: m.color } : { borderColor: '#e5e7eb', color: '#6b7280' }}
                          >
                            <span className="material-symbols-outlined text-[15px]">{m.icon}</span>
                            <span className="text-[10px] font-bold">{m.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    onClick={handlePosCheckout}
                    disabled={posCart.length === 0 || isPosSaving}
                    className="w-full py-2 bg-[var(--tienda-color)] text-white rounded-lg font-bold text-[13px] shadow-lg shadow-[var(--tienda-color)]/20 hover:scale-[1.01] active:scale-95 transition-all disabled:bg-gray-200 disabled:text-gray-400 disabled:shadow-none cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {isPosSaving ? (
                      <>
                        <span className="material-symbols-outlined animate-spin text-[15px]">refresh</span>
                        Procesando...
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[15px]">receipt_long</span>
                        Cobrar y Generar Ticket
                      </>
                    )}
                  </button>
                </div>
              </div>
            </aside>

            {/* Mobile Pinned Checkout Bar */}
            <div className="lg:hidden fixed bottom-[76px] md:bottom-0 left-0 right-0 bg-white border-t border-[#e1e3e4]/20 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] px-4 py-3 z-40 flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-[10px] text-gray-400 font-extrabold uppercase tracking-wider">Total</span>
                <span className="text-base font-black text-[var(--tienda-color)]">S/ {posCart.reduce((sum, item) => sum + item.product.price * item.quantity, 0).toFixed(2)}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={abrirEscanerPos}
                  aria-label="Escanear código de barras con la cámara"
                  className="w-11 h-11 rounded-full bg-gray-900 text-white flex items-center justify-center active:scale-95 transition-transform shadow-md cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[22px]">photo_camera</span>
                </button>
                <button
                  onClick={() => setIsMobileCheckoutOpen(true)}
                  disabled={posCart.length === 0}
                  className="bg-[var(--tienda-color)] text-white px-5 h-11 rounded-md font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-transform disabled:bg-gray-200 disabled:text-gray-400 cursor-pointer shadow-md"
                >
                  <span className="material-symbols-outlined text-[16px]">shopping_cart</span>
                  Cobrar ({posCart.reduce((sum, item) => sum + item.quantity, 0)})
                </button>
              </div>
            </div>

            {/* Mobile Checkout Drawer */}
            {isMobileCheckoutOpen && (
              <div className="lg:hidden fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex flex-col justify-end" onClick={() => setIsMobileCheckoutOpen(false)}>
                <div className="bg-white rounded-t-[24px] shadow-2xl flex flex-col max-h-[85vh] w-full" onClick={e => e.stopPropagation()}>
                  {/* Drawer Header */}
                  <div className="p-4 border-b border-[#e1e3e4]/30 bg-white flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[var(--tienda-color)] text-[20px]">shopping_cart</span>
                      <h3 className="font-extrabold text-base text-[#191c1d]">Confirmar Venta</h3>
                    </div>
                    <button onClick={() => setIsMobileCheckoutOpen(false)} className="text-gray-400 hover:text-black">
                      <span className="material-symbols-outlined">close</span>
                    </button>
                  </div>

                  {/* Drawer Scrollable Content */}
                  <div className="overflow-y-auto flex-1 bg-[#f8f9fa]">
                    {/* Receipt Header Actions (like Limpiar Todo) */}
                    <div className="p-3 border-b border-[#e1e3e4]/30 bg-white flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-500">Detalles de Venta</span>
                      <button
                        onClick={() => {
                          setPosCart([]);
                          setIsMobileCheckoutOpen(false);
                        }}
                        className="text-[#8c0009] hover:text-[#6b0007] font-bold text-xs hover:underline cursor-pointer"
                      >
                        Limpiar Todo
                      </button>
                    </div>

                    {/* Client Add button & form */}
                    <div className="p-3 border-b border-[#e1e3e4]/30 bg-white">
                      <button
                        onClick={() => setIsCustomerDetailsOpen(!isCustomerDetailsOpen)}
                        className="flex items-center gap-1 text-[var(--tienda-color)] font-bold text-xs hover:underline cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">person_add</span>
                        {posCustomerName ? `${posCustomerName} (${posCustomerPhone || 'Sin Celular'})` : 'Agregar Cliente'}
                      </button>
                      {isCustomerDetailsOpen && (
                        <div className="mt-3 flex flex-col gap-2">
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={posCustomerName}
                              onChange={(e) => setPosCustomerName(e.target.value)}
                              placeholder="Nombre"
                              className="w-full px-2.5 py-1.5 bg-[#ffece9]/40 border border-[#e1e3e4]/30 rounded-lg text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--tienda-color)]"
                            />
                            <input
                              type="text"
                              value={posCustomerPhone}
                              onChange={(e) => setPosCustomerPhone(e.target.value)}
                              placeholder="WhatsApp"
                              className="w-full px-2.5 py-1.5 bg-[#ffece9]/40 border border-[#e1e3e4]/30 rounded-lg text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--tienda-color)]"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Seller Selector */}
                    <div className="p-3 border-b border-[#e1e3e4]/10 bg-white flex flex-col gap-1.5">
                      <h4 className="text-[9px] font-extrabold text-gray-400 uppercase tracking-widest">Vendedor</h4>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={posSeller}
                          onChange={(e) => setPosSeller(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-[#ffece9]/40 border border-[#e1e3e4]/30 rounded-lg text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--tienda-color)] cursor-pointer"
                        >
                          <option value="Administrador">Administrador</option>
                          {equipo.map(n => <option key={n} value={n}>{n}</option>)}
                          <option value="Otro">Otro...</option>
                        </select>
                        {posSeller === 'Otro' && (
                          <input
                            type="text"
                            value={customSeller}
                            onChange={(e) => setCustomSeller(e.target.value)}
                            placeholder="Nombre"
                            className="w-full px-2.5 py-1.5 bg-[#ffece9]/40 border border-[#e1e3e4]/30 rounded-lg text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--tienda-color)]"
                          />
                        )}
                      </div>
                      <button type="button" onClick={() => setIsEquipoOpen(v => !v)} className="self-start flex items-center gap-1 text-[var(--tienda-color)] font-bold text-[10px] hover:underline cursor-pointer">
                        <span className="material-symbols-outlined text-[14px]">group</span>
                        {isEquipoOpen ? 'Cerrar mi equipo' : 'Mi equipo'}
                      </button>
                    </div>
                    {panelEquipo}

                    {/* Cart Items List */}
                    <div className="p-3 bg-white border-b border-[#e1e3e4]/10 space-y-3">
                      <h4 className="text-[9px] font-extrabold text-gray-400 uppercase tracking-widest">Productos</h4>
                      {posCart.map((item) => (
                        <div key={item.product.id} className="flex items-center justify-between gap-3 group">
                          <div className="flex-1 min-w-0">
                            <h4 className="font-semibold text-xs text-[#191c1d] truncate">{item.product.name}</h4>
                            {renderPosItemPrice(item, 'text-[11px] mt-0.5')}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-bold text-xs text-[#191c1d]">S/ {(item.product.price * item.quantity).toFixed(2)}</span>
                            <div className="flex items-center gap-0.5 bg-[#ffece9] border border-[#e1e3e4]/20 p-0.5 rounded-lg">
                              <button
                                onClick={() => removeFromCart(item.product.id)}
                                className="text-gray-500 hover:text-[#8c0009] transition-colors w-5.5 h-5.5 flex items-center justify-center font-bold text-xs"
                              >
                                -
                              </button>
                              <span className="text-[11px] font-black text-[#191c1d] w-3 text-center">{item.quantity}</span>
                              <button
                                onClick={() => addToCart(item.product)}
                                className="text-gray-500 hover:text-[var(--tienda-color)] transition-colors w-5.5 h-5.5 flex items-center justify-center font-bold text-xs"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Payment & Action Footer */}
                  <div className="p-4 bg-white border-t border-[#e1e3e4]/30 shrink-0">
                    <div className="space-y-1 mb-2.5">
                      <div className="flex justify-between text-gray-500 font-semibold text-[11px]">
                        <span>Subtotal</span>
                        <span>S/ {posCart.reduce((sum, item) => sum + item.product.price * item.quantity, 0).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-gray-500 font-semibold text-[11px]">
                        <span>IGV (18% Incluido)</span>
                        <span>S/ {(posCart.reduce((sum, item) => sum + item.product.price * item.quantity, 0) * 0.18 / 1.18).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-[#191c1d] font-black text-sm mt-1.5 pt-1.5 border-t border-[#e1e3e4]/20">
                        <span>Total</span>
                        <span>S/ {posCart.reduce((sum, item) => sum + item.product.price * item.quantity, 0).toFixed(2)}</span>
                      </div>
                    </div>

                    {/* Payment Actions */}
                    <div className="flex flex-col gap-2.5">
                      <div className="flex flex-col gap-1">
                        <h4 className="text-[9px] font-extrabold text-gray-400 uppercase tracking-widest">Método de Pago</h4>
                        <div className="grid grid-cols-3 gap-1.5">
                          {POS_PAYMENT_METHODS.map(m => {
                            const on = posPaymentMethod === m.id;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => setPosPaymentMethod(m.id)}
                                className="py-1.5 px-2 rounded-lg border-2 transition-all flex flex-col items-center gap-0.5 cursor-pointer bg-white"
                                style={on ? { borderColor: m.color, background: `${m.color}0d`, color: m.color } : { borderColor: '#e5e7eb', color: '#6b7280' }}
                              >
                                <span className="material-symbols-outlined text-[16px]">{m.icon}</span>
                                <span className="text-[9px] font-bold">{m.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <button
                        onClick={async () => {
                          await handlePosCheckout();
                          setIsMobileCheckoutOpen(false);
                        }}
                        disabled={posCart.length === 0 || isPosSaving}
                        className="w-full py-3 bg-[var(--tienda-color)] text-white rounded-lg font-bold text-sm shadow-lg shadow-[var(--tienda-color)]/20 hover:scale-[1.01] active:scale-95 transition-all disabled:bg-gray-200 disabled:text-gray-400 disabled:shadow-none cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        {isPosSaving ? (
                          <>
                            <span className="material-symbols-outlined animate-spin text-[16px]">refresh</span>
                            Procesando...
                          </>
                        ) : (
                          <>
                            <span className="material-symbols-outlined text-[16px]">receipt_long</span>
                            Cobrar y Generar Ticket
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

      </main>

      {/* Modal for New Product */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => !isSaving && setIsModalOpen(false)}></div>

          <div className="relative bg-white w-[90vw] md:w-[980px] md:max-w-[95vw] rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Mismo formato que el formulario de productos del superadmin: las acciones van ARRIBA y fijas (no hay que bajar
                hasta el final del formulario) y en escritorio la foto queda a la izquierda y los campos a la derecha. */}
            <div className="px-6 py-4 md:px-8 border-b border-gray-100 flex justify-between items-center gap-3 bg-white sticky top-0 z-10">
              <h2 className="text-xl md:text-2xl font-extrabold text-gray-900 tracking-tight truncate">{editingProductId ? (formEmpresa ? 'Editar Servicio' : 'Editar Producto') : (formEmpresa ? 'Añadir Servicio' : 'Añadir Producto')}</h2>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => { if (!isSaving) { setIsModalOpen(false); setAvisoCreado(''); resetForm(); } }}
                  disabled={isSaving}
                  className="px-4 py-2.5 rounded-md font-bold text-sm text-gray-600 border border-gray-200 hover:bg-gray-100 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                {!editingProductId && (
                  <button
                    type="submit"
                    form="form-producto-dueno"
                    disabled={isSaving}
                    onClick={() => { crearOtroRef.current = true; }}
                    title="Guarda este producto y deja el formulario abierto con los mismos datos, para crear otro igual (otro color o sabor)"
                    className="hidden sm:flex items-center gap-1.5 px-4 py-2.5 rounded-md font-bold text-sm text-[var(--tienda-color)] border border-[var(--tienda-color)]/40 hover:bg-[var(--tienda-color)]/5 transition-colors disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[18px]">content_copy</span>
                    Crear y hacer otro igual
                  </button>
                )}
                <button
                  type="submit"
                  form="form-producto-dueno"
                  disabled={isSaving}
                  onClick={() => { crearOtroRef.current = false; }}
                  className="flex items-center gap-2 px-5 py-2.5 bg-[var(--tienda-color)] text-white rounded-md font-bold text-sm shadow-md shadow-[var(--tienda-color)]/20 hover:bg-[#8f0f0b] transition-colors disabled:opacity-70"
                >
                  {isSaving ? (
                    <>
                      <span className="material-symbols-outlined animate-spin text-[18px]">refresh</span>
                      Guardando...
                    </>
                  ) : editingProductId ? (
                    'Guardar Cambios'
                  ) : (
                    (formEmpresa ? 'Crear Servicio' : 'Crear Producto')
                  )}
                </button>
              </div>
            </div>

            {avisoCreado && (
              <div className="px-6 md:px-8 py-2.5 bg-green-50 border-b border-green-200 text-sm font-semibold text-green-800 flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                «{avisoCreado}» creado. Escribe el nombre y sube la foto del siguiente.
              </div>
            )}

            <form id="form-producto-dueno" onSubmit={handleSave} className="p-6 md:p-8 overflow-y-auto overflow-x-hidden flex-1 custom-scrollbar md:grid md:grid-cols-[300px_minmax(0,1fr)] md:gap-8 md:items-start">

              {/* Fotos del producto: la primera es la portada. Se pueden elegir/soltar/pegar varias de una sola vez. */}
              <div className="mb-8 md:mb-0">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/*"
                  multiple
                  className="sr-only"
                />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  tabIndex={0}
                  onPaste={(e) => {
                    const archivos = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith('image/'));
                    if (archivos.length) { e.preventDefault(); agregarFotos(archivos); }
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragFotoIdx !== null) {
                      moverFoto(dragFotoIdx, 0);
                      setDragFotoIdx(null);
                      setDragOverFotoIdx(null);
                      return;
                    }
                    agregarFotos(Array.from(e.dataTransfer.files));
                  }}
                  className="w-full h-48 md:h-auto md:aspect-square border-2 border-dashed border-gray-200 rounded-lg flex flex-col items-center justify-center text-gray-400 hover:border-black hover:text-black transition-colors cursor-pointer bg-gray-50/50 overflow-hidden relative group focus:outline-none focus:border-black"
                >
                  {fotos[0] ? (
                    <>
                      <img src={fotos[0].url} alt="Portada" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white font-bold transition-opacity text-center px-2">
                        Agregar más fotos
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-4xl mb-2">add_a_photo</span>
                      <span className="font-bold text-sm">Clic para subir foto(s)</span>
                      <span className="text-xs mt-1 opacity-70">Puedes elegir varias a la vez</span>
                    </>
                  )}
                </div>

                {fotos.length > 0 && (
                  <div className="mt-3">
                    <div className="flex flex-wrap gap-2">
                      {fotos.map((foto, i) => (
                        <div
                          key={foto.url}
                          draggable={fotos.length > 1}
                          onDragStart={(e) => {
                            setDragFotoIdx(i);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onDragOver={(e) => {
                            if (dragFotoIdx === null || dragFotoIdx === i) return;
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            setDragOverFotoIdx(i);
                          }}
                          onDragLeave={() => {
                            if (dragOverFotoIdx === i) setDragOverFotoIdx(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (dragFotoIdx !== null && dragFotoIdx !== i) {
                              moverFoto(dragFotoIdx, i);
                            }
                            setDragFotoIdx(null);
                            setDragOverFotoIdx(null);
                          }}
                          onDragEnd={() => {
                            setDragFotoIdx(null);
                            setDragOverFotoIdx(null);
                          }}
                          className={`flex flex-col items-center gap-1 shrink-0 transition-all ${
                            fotos.length > 1 ? 'cursor-grab active:cursor-grabbing' : ''
                          } ${dragFotoIdx === i ? 'opacity-40 scale-95' : ''} ${
                            dragOverFotoIdx === i ? 'ring-2 ring-[var(--tienda-color)] rounded-lg scale-105' : ''
                          }`}
                        >
                          <div className="relative w-14 h-14 rounded-lg overflow-hidden border border-gray-200 group/thumb">
                            <img src={foto.url} alt={i === 0 ? 'Portada' : `Foto ${i + 1}`} className="w-full h-full object-cover pointer-events-none" />
                            {i === 0 && (
                              <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[8px] font-bold text-center py-0.5">PORTADA</span>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setFotos((prev) => prev.filter((_, j) => j !== i));
                                // Las opciones enlazadas a esta foto quedan sin foto; las de fotos posteriores se corren un lugar.
                                setNewProduct((prev) => ({
                                  ...prev,
                                  presentaciones: prev.presentaciones.map((y) => y.fotoIdx == null ? y : y.fotoIdx === i ? { ...y, fotoIdx: undefined } : y.fotoIdx > i ? { ...y, fotoIdx: y.fotoIdx - 1 } : y),
                                }));
                              }}
                              className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center shadow-sm hover:bg-red-600 transition-colors"
                              aria-label={`Quitar foto ${i + 1}`}
                            >
                              <span className="material-symbols-outlined text-[13px]">close</span>
                            </button>
                          </div>
                          {fotos.length > 1 && (
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                disabled={i === 0}
                                onClick={(e) => { e.stopPropagation(); moverFoto(i, i - 1); }}
                                className="w-6 h-5 rounded bg-gray-100 hover:bg-gray-200 text-gray-600 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-colors"
                                aria-label={`Mover foto ${i + 1} a la izquierda`}
                                title="Mover antes"
                              >
                                <span className="material-symbols-outlined text-[15px]">chevron_left</span>
                              </button>
                              <button
                                type="button"
                                disabled={i === fotos.length - 1}
                                onClick={(e) => { e.stopPropagation(); moverFoto(i, i + 1); }}
                                className="w-6 h-5 rounded bg-gray-100 hover:bg-gray-200 text-gray-600 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-colors"
                                aria-label={`Mover foto ${i + 1} a la derecha`}
                                title="Mover después"
                              >
                                <span className="material-symbols-outlined text-[15px]">chevron_right</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-14 h-14 rounded-lg border-2 border-dashed border-gray-200 hover:border-black hover:text-black flex items-center justify-center text-gray-400 transition-colors shrink-0"
                        aria-label="Agregar más fotos"
                      >
                        <span className="material-symbols-outlined text-xl">add</span>
                      </button>
                    </div>
                    {fotos.length > 1 && (
                      <p className="text-[11px] text-gray-400 mt-2">
                        Arrastra o usa las flechas para ordenar. La primera es la portada.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">{formEmpresa ? 'Nombre del Servicio' : 'Nombre del Producto'}</label>
                  <input
                    required
                    type="text"
                    value={newProduct.name}
                    onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                    placeholder="Ej: Sunset Ribeye"
                    className="w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">{formEmpresa ? 'Descripción del servicio' : 'Descripción Corta'}</label>
                  <textarea
                    value={newProduct.desc}
                    onChange={(e) => setNewProduct({ ...newProduct, desc: e.target.value })}
                    placeholder="Breve descripción de los ingredientes o detalles..."
                    rows={2}
                    className="w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all resize-none"
                  />
                </div>

                {!formEmpresa && (<>
                  {/* Servicio: se reserva o se consulta, no se "agrega al carrito" como un producto normal. Decide si la tienda aparece en el toggle "Servicios" de BogaHub. */}
                  <div>
                    <div className="grid grid-cols-2 gap-2">
                      {([
                        { v: false, icon: 'inventory_2', label: 'Producto' },
                        { v: true, icon: 'handyman', label: 'Servicio' },
                      ] as const).map((o) => {
                        const activo = !!newProduct.esServicio === o.v;
                        return (
                          <button
                            key={o.label}
                            type="button"
                            onClick={() => setNewProduct({ ...newProduct, esServicio: o.v })}
                            className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 font-bold text-sm transition-all ${activo ? 'border-[var(--tienda-color)] bg-[var(--tienda-color)]/10 text-gray-900' : 'border-gray-200 bg-gray-50 text-gray-500'}`}
                          >
                            <span className="material-symbols-outlined text-[20px]">{o.icon}</span>
                            {o.label}
                          </button>
                        );
                      })}
                    </div>
                    {newProduct.esServicio && (
                      <p className="text-xs text-gray-500 mt-2">Ej. un corte, una consulta, una reserva. En tu tienda no tendrá carrito: el cliente te consulta por WhatsApp.</p>
                    )}
                  </div>
                </>)}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Precio (S/){precioOpcional && <span className="font-medium text-gray-400"> · opcional, no se muestra</span>}</label>
                    <input
                      required={newProduct.presentaciones.length === 0 && !precioOpcional}
                      disabled={newProduct.presentaciones.length > 0}
                      type="number"
                      step="0.10"
                      value={newProduct.presentaciones.length > 0 ? '' : newProduct.price}
                      onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
                      placeholder={newProduct.presentaciones.length > 0 ? 'Según presentaciones' : '0.00'}
                      className="w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black transition-all disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Asignar a Tienda</label>
                    <select
                      required
                      value={newProduct.store}
                      onChange={(e) => {
                        const newStore = e.target.value;
                        const storeObj = Object.values(stores).find(s => s.slug === newStore);
                        setNewProduct({
                          ...newProduct,
                          store: newStore,
                          // Seleccionar la primera categoría por defecto si cambia de tienda
                          category: storeObj?.categories[0]?.name || ''
                        });
                      }}
                      className="w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black transition-all appearance-none cursor-pointer"
                      style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 24 24\' stroke=\'black\'%3E%3Cpath stroke-linecap=\'round\' stroke-linejoin=\'round\' stroke-width=\'2\' d=\'M19 9l-7 7-7-7\'%3E%3C/path%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 1rem center', backgroundSize: '1.2em' }}
                    >
                      <option value="" disabled>Selecciona...</option>
                      {Object.values(stores).map(store => (
                        <option key={store.slug} value={store.slug}>{store.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Categoría</label>
                    <select
                      required
                      value={newProduct.category}
                      onChange={async (e) => {
                        if (e.target.value !== '__nueva__') { setNewProduct({ ...newProduct, category: e.target.value }); return; }
                        const nombre = window.prompt('Nombre de la nueva categoría (ej: Bebidas)')?.trim();
                        if (!nombre) return;
                        const href = nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
                        const tienda = Object.values(stores).find((s) => s.slug === newProduct.store);
                        if (!tienda) return;
                        // Ya existe con ese mismo nombre (mismo enlace): no se duplica, solo se selecciona.
                        // Se compara por nombre (no por enlace): "Racks" y "Racks para TV" son categorías distintas.
                        const existente = tienda.categories.find((c) => c.name.trim().toLowerCase() === nombre.toLowerCase());
                        if (existente) { setNewProduct({ ...newProduct, category: existente.name }); return; }
                        let hrefUnico = href || 'categoria';
                        for (let n = 2; tienda.categories.some((c) => c.href === hrefUnico); n++) hrefUnico = `${href || 'categoria'}-${n}`;
                        const categoriasNuevas = [...tienda.categories, { name: nombre, icon: iconForCategory(nombre), href: hrefUnico }];
                        const { error } = await supabase.from('stores').update({ categories: categoriasNuevas }).eq('slug', newProduct.store);
                        if (error) { alert('No se pudo crear la categoría: ' + error.message); return; }
                        setDbStores((prev) => prev.map((s: any) => s.slug === newProduct.store ? { ...s, categories: categoriasNuevas } : s));
                        setNewProduct({ ...newProduct, category: nombre });
                      }}
                      className="w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black transition-all appearance-none cursor-pointer"
                      style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 24 24\' stroke=\'black\'%3E%3Cpath stroke-linecap=\'round\' stroke-linejoin=\'round\' stroke-width=\'2\' d=\'M19 9l-7 7-7-7\'%3E%3C/path%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 1rem center', backgroundSize: '1.2em' }}
                    >
                      <option value="" disabled>Selecciona...</option>
                      {Object.values(stores).find(s => s.slug === newProduct.store)?.categories.map(cat => (
                        <option key={cat.name} value={cat.name}>{cat.name}</option>
                      ))}
                      <option value="__nueva__">+ Nueva categoría...</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => { setIsModalOpen(false); setActiveTab('categories'); }}
                      className="mt-2 text-xs font-bold text-gray-500 hover:text-black flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[16px]">category</span>
                      Administrar categorías
                    </button>
                  </div>
                  {!formEmpresa && (
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-2">{esTerreno ? 'Área del terreno' : 'Subcategoría (Ej: Entradas)'}</label>
                      <input
                        type="text"
                        list="existing-subcategories"
                        value={newProduct.subcategory}
                        onChange={(e) => setNewProduct({ ...newProduct, subcategory: e.target.value })}
                        placeholder={esTerreno ? 'Ej. 200 m² o 1 hectárea' : 'Título separador...'}
                        className="w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black transition-all"
                      />
                      <datalist id="existing-subcategories">
                        {Array.from(new Set(products.filter(p => p.store === newProduct.store && p.category === newProduct.category && p.subcategory).map(p => p.subcategory))).map(sub => (
                          <option key={sub} value={sub} />
                        ))}
                      </datalist>
                    </div>
                  )}
                </div>

                {/* Costo (opcional): solo lo ves tú; sirve para calcular tu inversión y ganancia en Métricas. */}
                {!formEmpresa && (
                  <div className="mt-5">
                    <label className="block text-sm font-bold text-gray-700 mb-2">Costo por unidad <span className="font-medium text-gray-400">· opcional, solo lo ves tú</span></label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-gray-400">S/</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={newProduct.costo}
                        onChange={(e) => setNewProduct({ ...newProduct, costo: e.target.value.replace(/[^0-9.,]/g, '') })}
                        placeholder="Lo que te costó cada unidad"
                        className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black transition-all"
                      />
                    </div>
                  </div>
                )}

                {/* IGV: por defecto sigue a la tienda (Personaliza tu tienda → «Mis precios incluyen IGV»); aquí se puede salir de eso. */}
                {!formEmpresa && !precioOpcional && (
                  <div className="mt-5">
                    <label className="block text-sm font-bold text-gray-700 mb-2">IGV <span className="font-medium text-gray-400">· aviso junto al precio</span></label>
                    <select
                      value={newProduct.igv}
                      onChange={(e) => setNewProduct({ ...newProduct, igv: e.target.value as '' | 'con' | 'sin' })}
                      className="w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black transition-all"
                    >
                      <option value="">Según la tienda ({(stores as any)[newProduct.store]?.igvIncluido ? 'con IGV incluido' : 'sin aviso de IGV'})</option>
                      <option value="con">Precio con IGV incluido</option>
                      <option value="sin">Sin aviso de IGV</option>
                    </select>
                  </div>
                )}

                {/* Oferta: aparece en tu tienda con el precio anterior tachado y en la página Promos de BogaHub */}
                {!formEmpresa && newProduct.presentaciones.length === 0 && (
                  <div className="mt-5 rounded-xl border border-dashed border-primary/40 bg-primary/5 p-4">
                    <p className="text-sm font-bold text-gray-800 flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-primary text-[18px]">local_offer</span>
                      ¿Está en oferta? <span className="font-medium text-gray-500">(opcional)</span>
                    </p>
                    <div className="grid grid-cols-2 gap-4 mt-3">
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1.5">Precio en oferta (S/)</label>
                        <input
                          type="number"
                          step="0.10"
                          min="0"
                          value={newProduct.precioOferta}
                          onChange={(e) => setNewProduct({ ...newProduct, precioOferta: e.target.value })}
                          placeholder="Déjalo vacío si no"
                          className="w-full px-3 py-3 bg-white border border-gray-200 rounded-md font-medium focus:outline-none focus:border-black transition-all"
                        />
                      </div>
                      {/* La fecha «Hasta el día» es del módulo «Ofertas con fecha de vencimiento» (aparte). Hoy las ofertas son manuales. */}
                    </div>
                    {newProduct.precioOferta && parseFloat(newProduct.precioOferta) > 0 && parseFloat(newProduct.price) > 0 && (
                      <p className="text-xs mt-2 font-medium" style={{ color: parseFloat(newProduct.precioOferta) < parseFloat(newProduct.price) ? '#15803d' : '#b91c1c' }}>
                        {parseFloat(newProduct.precioOferta) < parseFloat(newProduct.price)
                          ? `Tus clientes verán S/ ${parseFloat(newProduct.precioOferta).toFixed(2)} y el precio normal tachado (${porcentajeOferta(parseFloat(newProduct.price), parseFloat(newProduct.precioOferta))}). Sin fecha, la oferta dura hasta que la quites.`
                          : 'El precio en oferta tiene que ser menor al precio normal.'}
                      </p>
                    )}
                  </div>
                )}

                {/* ── PROGRAMA DE AFILIADOS BOGA NETWORK ── */}
                {!formEmpresa && (
                  <div className="mt-5 p-4 rounded-xl border border-sky-200 bg-sky-50/60 transition">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[19px]">loyalty</span>
                        </span>
                        <div>
                          <label className="text-xs font-bold text-slate-900 block">
                            Programa de Afiliados (Boga Network)
                          </label>
                          <p className="text-[11px] text-slate-500 leading-tight">
                            Permite que revendedores y promotores recomienden este producto en WhatsApp y redes.
                          </p>
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={newProduct.afiliado}
                          onChange={(e) => setNewProduct({ ...newProduct, afiliado: e.target.checked })}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-sky-600"></div>
                      </label>
                    </div>

                    {newProduct.afiliado && (
                      <div className="mt-3 pt-3 border-t border-sky-200/80 flex flex-col gap-2.5">
                        <div>
                          <span className="block text-xs font-bold text-slate-800">
                            Comisión o bono por venta para el afiliado:
                          </span>
                          <p className="text-[10px] text-slate-500">
                            Elige qué porcentaje de ganancia ganará el promotor al vender este producto:
                          </p>
                        </div>

                        <div className="grid grid-cols-4 gap-2">
                          {[10, 15, 20, 30].map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setNewProduct({ ...newProduct, afiliadoComision: pct })}
                              className={`py-2 px-2.5 rounded-xl text-xs font-black transition border text-center cursor-pointer ${newProduct.afiliadoComision === pct
                                ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-sky-50'
                                }`}
                            >
                              {pct}%
                            </button>
                          ))}
                        </div>

                        {parseFloat(newProduct.price) > 0 && (
                          <div className="bg-white rounded-xl p-2.5 border border-sky-200 text-xs flex items-center justify-between shadow-2xs">
                            <span className="text-slate-600 font-medium">Ganancia para el afiliado por venta:</span>
                            <span className="font-black text-sky-800 text-sm">
                              +S/ {((parseFloat(newProduct.price) * (newProduct.afiliadoComision || 15)) / 100).toFixed(2)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}


                {/* Precio en otras monedas: solo si la tienda activó alguna (Editar tienda → Monedas) y el producto tiene un solo precio.
                    El cambio de la tienda solo SUGIERE el monto; se puede aceptar o escribir otro a mano. */}
                {(() => {
                  const monedasTienda = ((stores as any)[newProduct.store]?.monedas ?? []) as { codigo: string; simbolo: string; tasa?: number }[];
                  if (monedasTienda.length === 0 || newProduct.presentaciones.length > 0 || formEmpresa || precioOpcional) return null;
                  const soles = parseFloat(newProduct.price);
                  return (
                    <div className="mt-5 p-4 rounded-lg border border-dashed border-gray-300 bg-gray-50/60" onFocusCapture={() => setPedirCambio(true)}>
                      <p className="text-sm font-bold text-gray-700">Precio en otras monedas (opcional)</p>
                      <p className="text-xs text-gray-500 mt-0.5 mb-3">Si lo escribes, tu tienda muestra este producto con el precio en soles y también en esa moneda.</p>
                      <div className="space-y-2.5">
                        {monedasTienda.map((m) => {
                          const valor = newProduct.preciosMoneda[m.codigo] ?? '';
                          const sugerido = precioSugerido(soles, { ...m, tasa: tasaDe(m) } as any);
                          return (
                            <div key={m.codigo} className="flex items-center gap-2 flex-wrap">
                              <label className="text-sm font-bold text-gray-700 w-24">Precio en {m.simbolo}</label>
                              <div className="relative w-36">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-400">{m.simbolo}</span>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={valor}
                                  onChange={(e) => setNewProduct({ ...newProduct, preciosMoneda: { ...newProduct.preciosMoneda, [m.codigo]: e.target.value } })}
                                  placeholder="0.00"
                                  className="w-full pl-12 pr-2 py-3 bg-white border border-gray-200 rounded-md font-medium focus:outline-none focus:border-black transition-all"
                                />
                              </div>
                              {/* Siempre visible: cuando cambia el tipo de cambio, con un toque se recalcula este precio. */}
                              <button
                                type="button"
                                disabled={sugerido === null || String(sugerido) === valor}
                                onClick={() => sugerido !== null && setNewProduct({ ...newProduct, preciosMoneda: { ...newProduct.preciosMoneda, [m.codigo]: String(sugerido) } })}
                                className={`px-3 py-2 rounded-full border text-xs font-bold transition-colors ${sugerido !== null && String(sugerido) === valor
                                  ? 'border-green-300 bg-green-50 text-green-700'
                                  : sugerido !== null
                                    ? 'border-gray-300 bg-white text-gray-700 hover:border-black'
                                    : 'border-gray-200 bg-gray-100 text-gray-400'
                                  } disabled:cursor-default`}
                                title={sugerido === null
                                  ? 'Escribe el precio en soles y el tipo de cambio de esta moneda para calcularlo'
                                  : 'Calculado con el tipo de cambio de tu tienda; puedes escribir otro precio a mano'}
                              >
                                {sugerido === null
                                  ? 'Aplicar precio sugerido'
                                  : String(sugerido) === valor
                                    ? `✓ Precio sugerido aplicado`
                                    : `Aplicar precio sugerido: ${m.simbolo} ${sugerido.toFixed(2)}`}
                              </button>
                              {!m.tasa && (
                                <span className="flex items-center gap-1.5 text-xs text-gray-500">
                                  {cambioHoy?.tasas[m.codigo] ? <>Cambio de hoy: 1 {m.simbolo} = S/ <b className="text-gray-700">{cambioHoy.tasas[m.codigo]}</b> · otro:</> : <>¿Cuántos soles vale 1 {m.simbolo}? S/</>}
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={tasasLocales[m.codigo] ?? ''}
                                    onChange={(e) => setTasasLocales({ ...tasasLocales, [m.codigo]: e.target.value })}
                                    placeholder={cambioHoy?.tasas[m.codigo] ? String(cambioHoy.tasas[m.codigo]) : `ej. ${ejemploDeCambio(m.codigo)}`}
                                    aria-label={`Cuántos soles vale 1 ${m.simbolo}, para sugerirte el precio`}
                                    className="w-16 px-2 py-1.5 bg-white border border-gray-200 rounded-md text-xs font-medium focus:outline-none focus:border-black"
                                  />
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      {monedasTienda.map((m) => {
                        const hoy = cambioHoy?.tasas[m.codigo];
                        return m.tasa && hoy && Math.abs(m.tasa - hoy) / hoy > 0.02 ? (
                          <p key={`viejo-${m.codigo}`} className="text-[11px] text-amber-700 mt-2">
                            Ojo: tu tienda usa 1 {m.simbolo} = S/ {m.tasa}, pero hoy está en S/ {hoy}. Actualízalo en <b>Editar tienda → Monedas</b>.
                          </p>
                        ) : null;
                      })}
                      {monedasTienda.map((m) => {
                        const tasa = tasaDe(m);
                        return tasa && soles > 0 ? (
                          <p key={`calc-${m.codigo}`} className="text-[11px] text-gray-500 mt-2">
                            Con S/ {tasa} por cada {m.simbolo}: S/ {soles.toFixed(2)} ÷ {tasa} = <b>{m.simbolo} {(soles / tasa).toFixed(2)}</b>
                            {tasa > 0 && soles / tasa < 0.5 ? ' — ¿seguro que el cambio es correcto? Es cuántos soles vale 1 ' + m.simbolo + ' (no el precio del producto).' : ''}
                          </p>
                        ) : null;
                      })}
                      {cambioHoy && monedasTienda.some((m) => cambioHoy.tasas[m.codigo]) && (
                        <p className="text-[10px] text-gray-400 mt-2">Cambio de referencia: ExchangeRate-API{fechaCambio ? `, actualizado el ${fechaCambio}` : ''}. Es solo una sugerencia: tú decides el precio.</p>
                      )}
                      {monedasTienda.some((m) => !m.tasa) && !cambioHoy && (
                        <p className="text-[11px] text-gray-400 mt-2.5">Escribe el cambio para que te sugiera el precio. Para no escribirlo cada vez, guárdalo en <b>Editar tienda → Monedas</b>.</p>
                      )}
                    </div>
                  );
                })()}

                {!formEmpresa && (<>
                  {/* Presentaciones: tallas, tamaños de vaso, medidas o peso con su precio */}
                  {(() => {
                    const storeObj = Object.values(stores).find(s => s.slug === newProduct.store);
                    const infoPres = textosPresentacion(newProduct.category, storeObj?.template);
                    const tipoPres = tipoPresentacionDe(newProduct.category, storeObj?.template);
                    const usaModo = tipoPres === 'unidades' || tipoPres === 'peso';
                    // Por defecto: bodega -> unidades; plantillas de comida -> tamaño o porción; el resto -> peso. Siempre se puede cambiar.
                    const esDeComida = ['helados', 'menudirecto', 'polleria', 'iniciocatalogo', 'fichadigital', 'fichaplana'].includes(String(storeObj?.template));
                    const modo: ModoMedida = modoPres ?? (tipoPres === 'unidades' ? 'unidades' : esDeComida ? 'tamano' : 'peso');
                    const medidaElegida = UNIDADES_DE_MEDIDA.find((m) => m.id === modo);
                    const sugeridas = usaModo
                      ? (medidaElegida?.sugeridas ?? [])
                      : presentacionesSugeridas(newProduct.category, storeObj?.template);
                    return (
                      <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-4">
                        <p className="text-sm font-bold text-gray-800 flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-gray-600 text-[18px]">{infoPres.icono}</span>
                          {infoPres.titulo}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          {infoPres.subtitulo}
                        </p>
                        {newProduct.presentaciones.length > 0 && tiendaTiene(newProduct.store, 'inventario') && (
                          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-2 flex items-start gap-1.5">
                            <span className="material-symbols-outlined text-[14px] mt-px">info</span>
                            Con presentaciones el inventario no cuenta unidades de este producto (se vende por medida). Para que no se venda, márcalo Agotado.
                          </p>
                        )}

                        {newProduct.presentaciones.length > 0 && (
                          <div className="flex flex-col gap-2 mt-3">
                            {newProduct.presentaciones.map((x, i) => (
                              <div key={i} className="space-y-1.5">
                                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                                  <input
                                    value={x.label}
                                    maxLength={30}
                                    onChange={(e) => setNewProduct({ ...newProduct, presentaciones: newProduct.presentaciones.map((y, j) => j === i ? { ...y, label: e.target.value } : y) })}
                                    placeholder={infoPres.ejemploLabel}
                                    // Si escribe solo el número, se completa con la unidad elegida: "12" -> "12 unidades".
                                    onBlur={(e) => {
                                      const completo = completarMedida(e.target.value, usaModo ? modo : null);
                                      if (completo !== e.target.value) setNewProduct((prev) => ({ ...prev, presentaciones: prev.presentaciones.map((y, j) => j === i ? { ...y, label: completo } : y) }));
                                    }}
                                    className="w-full sm:w-auto sm:flex-1 min-w-0 px-3 py-3 bg-white border border-gray-200 rounded-md font-medium focus:outline-none focus:border-black transition-all"
                                  />
                                  <div className="relative flex-1 min-w-[7rem] sm:flex-none sm:w-32">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-400">S/</span>
                                    <input
                                      type="number"
                                      step="0.10"
                                      min="0"
                                      value={x.price}
                                      onChange={(e) => setNewProduct({ ...newProduct, presentaciones: newProduct.presentaciones.map((y, j) => j === i ? { ...y, price: e.target.value } : y) })}
                                      placeholder="0.00"
                                      className="w-full pl-9 pr-2 py-3 bg-white border border-gray-200 rounded-md font-medium focus:outline-none focus:border-black transition-all"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    aria-label={x.promo ? 'Quitar la marca de promo' : 'Marcar como promo'}
                                    title={x.promo ? 'Promo: toca para quitar la marca' : 'Marcar esta opción como promo (precio por cantidad)'}
                                    aria-pressed={x.promo === true}
                                    onClick={() => setNewProduct({ ...newProduct, presentaciones: newProduct.presentaciones.map((y, j) => j === i ? { ...y, promo: !y.promo } : y) })}
                                    className={`h-10 shrink-0 px-2.5 rounded-md border flex items-center justify-center gap-1 text-xs font-bold transition-colors ${x.promo ? 'bg-amber-50 border-amber-300 text-amber-700' : 'bg-white border-gray-200 text-gray-400 hover:text-amber-600 hover:border-amber-300'}`}
                                  >
                                    <span className="text-[15px] leading-none" style={{ filter: x.promo ? 'none' : 'grayscale(1)', opacity: x.promo ? 1 : 0.7 }}>🔥</span>
                                    <span className="hidden sm:inline">Promo</span>
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Quitar opción"
                                    onClick={() => setNewProduct({ ...newProduct, presentaciones: newProduct.presentaciones.filter((_, j) => j !== i) })}
                                    className="w-10 h-10 shrink-0 rounded-md flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50"
                                  >
                                    <span className="material-symbols-outlined text-[20px]">close</span>
                                  </button>
                                </div>
                                {/* Foto de esta opción (sabor, color…): solo si el producto tiene más de una foto. Al elegir la opción el cliente ve esa foto y al tocar la foto se elige la opción. */}
                                {fotos.length > 1 && (
                                  <div className="flex items-center gap-1.5 pl-1">
                                    <span className="text-[11px] font-bold text-gray-500 shrink-0">Foto de esta opción:</span>
                                    <div className="flex flex-wrap gap-1">
                                      {fotos.map((foto, k) => {
                                        const activa = x.fotoIdx === k;
                                        return (
                                          <button
                                            key={foto.url}
                                            type="button"
                                            aria-label={`Foto ${k + 1}`}
                                            aria-pressed={activa}
                                            onClick={() => setNewProduct({ ...newProduct, presentaciones: newProduct.presentaciones.map((y, j) => j === i ? { ...y, fotoIdx: activa ? undefined : k } : y) })}
                                            className={`w-8 h-8 rounded-md overflow-hidden border-2 transition-all ${activa ? 'border-black scale-105' : 'border-transparent opacity-60 hover:opacity-100'}`}
                                          >
                                            <img src={foto.url} alt="" className="w-full h-full object-cover" />
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                                {/* Precio de esta medida en otras monedas: opcional, solo si la tienda activó monedas. El cambio solo sugiere. */}
                                {(() => {
                                  const monedasTienda = ((stores as any)[newProduct.store]?.monedas ?? []) as { codigo: string; simbolo: string; tasa?: number }[];
                                  if (monedasTienda.length === 0) return null;
                                  return (
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pl-1" onFocusCapture={() => setPedirCambio(true)}>
                                      {monedasTienda.map((m) => {
                                        const valor = x.preciosMoneda?.[m.codigo] ?? '';
                                        const sugerido = precioSugerido(parseFloat(x.price), { ...m, tasa: tasaDe(m) } as any);
                                        const poner = (v: string) => setNewProduct({
                                          ...newProduct,
                                          presentaciones: newProduct.presentaciones.map((y, j) => j === i ? { ...y, preciosMoneda: { ...(y.preciosMoneda ?? {}), [m.codigo]: v } } : y),
                                        });
                                        return (
                                          <div key={m.codigo} className="flex items-center gap-1.5">
                                            <span className="text-xs font-bold text-gray-500 w-9">{m.simbolo}</span>
                                            <input
                                              type="number"
                                              step="0.01"
                                              min="0"
                                              value={valor}
                                              onChange={(e) => poner(e.target.value)}
                                              placeholder="0.00"
                                              aria-label={`Precio de ${x.label || 'esta opción'} en ${m.simbolo}`}
                                              className="w-24 px-2 py-2 bg-white border border-gray-200 rounded-md text-sm font-medium focus:outline-none focus:border-black transition-all"
                                            />
                                            {sugerido !== null && String(sugerido) !== valor && (
                                              <button type="button" onClick={() => poner(String(sugerido))} className="text-[11px] font-bold text-gray-500 underline hover:text-black" title="Calculado con el tipo de cambio de tu tienda; puedes escribir otro">
                                                Usar {sugerido.toFixed(2)}
                                              </button>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  );
                                })()}
                              </div>
                            ))}
                          </div>
                        )}

                        {newProduct.presentaciones.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const precioSugerido = newProduct.presentaciones[newProduct.presentaciones.length - 1]?.price || newProduct.price || '';
                              setNewProduct({ ...newProduct, presentaciones: [...newProduct.presentaciones, { label: '', price: precioSugerido }] });
                            }}
                            className="mt-2 w-full flex items-center justify-center gap-1.5 py-2.5 rounded-md border-2 border-dashed border-gray-300 text-sm font-bold text-gray-600 hover:border-black hover:text-black hover:bg-white transition-colors"
                          >
                            <span className="material-symbols-outlined text-[18px]">add</span>
                            Agregar otra opción
                          </button>
                        )}

                        {usaModo && (
                          <div className="mt-3">
                            <p className="text-[11px] font-bold text-gray-500 mb-1.5">¿En qué unidad de medida lo vendes?</p>
                            <div className="inline-flex flex-wrap rounded-lg border border-gray-200 bg-white p-0.5">
                              {UNIDADES_DE_MEDIDA.map(({ id, label, icono }) => (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => setModoPres(id)}
                                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors ${modo === id ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                                >
                                  <span className="material-symbols-outlined text-[16px]">{icono}</span>
                                  {label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {usaModo && medidaElegida && (
                          <p className="text-[11px] text-gray-500 font-medium mt-2">
                            {medidaElegida.id === 'otra'
                              ? <>Escribe tu propia medida con <strong>+ Otra</strong> y ponle su precio.</>
                              : <>{medidaElegida.ayuda}. Toca un atajo, o escribe solo el número en una fila y se completa con la unidad.</>}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-2 mt-3">
                          {sugeridas.filter((l) => !newProduct.presentaciones.some((x) => x.label.trim().toLowerCase() === l.toLowerCase())).map((l) => (
                            <button
                              key={l}
                              type="button"
                              onClick={() => {
                                const precioSugerido = newProduct.price || (newProduct.presentaciones[0]?.price ?? '');
                                setNewProduct({ ...newProduct, presentaciones: [...newProduct.presentaciones, { label: l, price: precioSugerido }] });
                              }}
                              className="px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-bold text-gray-700 hover:border-black"
                            >
                              + {l}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              const precioSugerido = newProduct.price || (newProduct.presentaciones[0]?.price ?? '');
                              setNewProduct({ ...newProduct, presentaciones: [...newProduct.presentaciones, { label: '', price: precioSugerido }] });
                            }}
                            className="px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-bold text-gray-700 hover:border-black"
                          >
                            + Otra
                          </button>
                        </div>

                        {newProduct.presentaciones.length > 0 && (
                          <p className="text-xs mt-2 font-medium text-gray-600">
                            Tus clientes verán «Desde S/ {(() => {
                              const precios = newProduct.presentaciones.map((x) => parseFloat(x.price)).filter((n) => n > 0);
                              return precios.length ? Math.min(...precios).toFixed(2) : '0.00';
                            })()}» y elegirán la opción al pedir.
                          </p>
                        )}
                      </div>
                    );
                  })()}

                </>)}

                {!formEmpresa && (<>
                  {/* Combo / Pack: solo si la tienda tiene el módulo 'promociones' activo (o si es superadmin) */}
                  {(tiendaTiene(newProduct.store, 'promociones') || esSuperadmin) && (
                    <label className="flex items-center gap-3 rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-4 cursor-pointer hover:bg-amber-50/90 transition-colors">
                      <input
                        type="checkbox"
                        checked={newProduct.esCombo}
                        onChange={(e) => setNewProduct({ ...newProduct, esCombo: e.target.checked })}
                        className="w-5 h-5 accent-amber-600 shrink-0"
                      />
                      <span>
                        <span className="block text-sm font-bold text-amber-950 flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[18px] text-amber-600">takeout_dining</span>
                          🔥 Es un Combo / Pack
                        </span>
                        <span className="block text-xs text-amber-800/80 mt-0.5">
                          Ideal para paquetes de comida (pollerías, combos familiares) o packs. Se destaca en tu carta con sello especial y aparece en Promociones de BogaHub.
                        </span>
                      </span>
                    </label>
                  )}
                  {/* Aviso: un producto con precios por cantidad (incluida 1 sola unidad) no es un combo. */}
                  {newProduct.esCombo && newProduct.presentaciones.some((x) => /^1\s*(unidad|und|u)?$/i.test(x.label.trim())) && (
                    <div className="-mt-3 rounded-lg border border-amber-300 bg-amber-100/60 px-4 py-3 text-xs font-semibold text-amber-900 flex items-start gap-2">
                      <span className="material-symbols-outlined text-[18px] text-amber-600 shrink-0">info</span>
                      <span>
                        Este producto tiene <strong>1 unidad</strong> entre sus opciones, así que se vende por cantidad: no es un combo. Un combo es un paquete fijo
                        (por ejemplo "Escoba + recogedor"). Si lo dejas marcado, saldrá en Promociones con el precio de 1 unidad. Mejor desmárcalo.
                      </span>
                    </div>
                  )}

                  {tiendaTiene(newProduct.store, 'pos') && (
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-2">Código de barras <span className="font-medium text-gray-400">(opcional, para cobrar con la cámara)</span></label>
                      <div className="flex gap-2">
                        <input
                          value={newProduct.codigoBarras}
                          onChange={(e) => setNewProduct({ ...newProduct, codigoBarras: e.target.value })}
                          inputMode="numeric"
                          placeholder="Escanéalo o escríbelo"
                          className="flex-1 min-w-0 px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setEscanerCodigoAbierto(true)}
                          aria-label="Escanear el código del producto con la cámara"
                          className="px-3 sm:px-4 rounded-md bg-gray-900 text-white font-bold text-sm flex items-center gap-1.5 hover:bg-black"
                        >
                          <span className="material-symbols-outlined text-[20px]">photo_camera</span>
                          <span className="hidden sm:inline">Escanear</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewProduct((prev) => ({ ...prev, codigoBarras: generarEan13Interno() }))}
                          title="Crear un código de barras interno para este producto"
                          aria-label="Crear un código de barras interno"
                          className="px-3 rounded-md bg-white border border-gray-300 text-gray-800 font-bold text-sm flex items-center gap-1.5 hover:bg-gray-50"
                        >
                          <span className="material-symbols-outlined text-[20px]">autorenew</span>
                          <span className="hidden sm:inline">Crear</span>
                        </button>
                      </div>
                      <p className="text-xs text-gray-500 mt-1.5">Es el código de barras impreso en el empaque. Si el producto no trae, toca «Crear» para darle uno propio e imprime su etiqueta desde Productos → «Etiquetas con código».</p>
                    </div>
                  )}

                  {esTerreno && (
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-2">Ubicación (enlace de Google Maps)</label>
                      <input
                        value={newProduct.ubicacion}
                        onChange={(e) => setNewProduct({ ...newProduct, ubicacion: e.target.value })}
                        placeholder="https://maps.app.goo.gl/…"
                        className="w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                      />
                      <p className="text-xs text-gray-500 mt-1.5">
                        Abre el terreno en Google Maps, toca Compartir y copia el enlace. Aparece como &quot;Ver ubicación&quot; en la tarjeta.
                      </p>
                    </div>
                  )}

                </>)}
                {/* Disponibilidad: siempre disponible, stock controlado (con inventario) o por reserva (se reserva por WhatsApp, no se vende al momento). */}
                {(() => {
                  const conInventario = tiendaTiene(newProduct.store, 'inventario');
                  const porReserva = newProduct.reserva === 'si';
                  const tiendaReserva = tiendaConReservas(newProduct.store);
                  const tarjeta = (activa: boolean) => `p-3 rounded-lg border text-left transition-all flex items-start gap-2.5 ${activa ? 'border-[var(--tienda-color)] bg-white ring-2 ring-[var(--tienda-color)]/10 shadow-sm' : 'border-gray-200 bg-white/50 hover:bg-white text-gray-600'}`;
                  return (
                    <div className="bg-gray-50/70 border border-gray-200/80 rounded-xl p-4 space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[18px] text-[var(--tienda-color)]">inventory_2</span>
                            {conInventario ? 'Disponibilidad e Inventario' : 'Disponibilidad'}
                          </h4>
                          <p className="text-xs text-gray-500 mt-0.5">{conInventario ? 'Define si el producto tiene stock controlado, siempre está disponible o se vende por reserva' : 'Define si el producto se vende al momento o por reserva'}</p>
                        </div>
                      </div>

                      <div className={`grid gap-3 ${conInventario ? 'grid-cols-3' : 'grid-cols-2'}`}>
                        <button
                          type="button"
                          onClick={() => setNewProduct({ ...newProduct, stockType: 'ilimitado', reserva: '' })}
                          className={tarjeta(!porReserva && newProduct.stockType === 'ilimitado')}
                        >
                          <span className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 ${!porReserva && newProduct.stockType === 'ilimitado' ? 'text-[var(--tienda-color)]' : 'text-gray-400'}`}>
                            all_inclusive
                          </span>
                          <div>
                            <p className="text-xs font-bold text-gray-900">Siempre disponible</p>
                            <p className="text-[11px] text-gray-500 leading-tight mt-0.5">Ideal para comida, menús o servicios bajo pedido</p>
                          </div>
                        </button>

                        {conInventario && (
                          <button
                            type="button"
                            onClick={() => setNewProduct({ ...newProduct, stockType: 'limitado', stockQuantity: newProduct.stockQuantity || '10', reserva: newProduct.reserva === 'no' ? 'no' : '' })}
                            className={tarjeta(!porReserva && newProduct.stockType === 'limitado')}
                          >
                            <span className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 ${!porReserva && newProduct.stockType === 'limitado' ? 'text-[var(--tienda-color)]' : 'text-gray-400'}`}>
                              inventory
                            </span>
                            <div>
                              <p className="text-xs font-bold text-gray-900">Stock controlado</p>
                              <p className="text-[11px] text-gray-500 leading-tight mt-0.5">Para prendas, abarrotes o unidades exactas</p>
                            </div>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setNewProduct({ ...newProduct, reserva: 'si' })}
                          className={tarjeta(porReserva)}
                        >
                          <span className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 ${porReserva ? 'text-orange-600' : 'text-gray-400'}`}>
                            event_available
                          </span>
                          <div>
                            <p className="text-xs font-bold text-gray-900">Por reserva</p>
                            <p className="text-[11px] text-gray-500 leading-tight mt-0.5">Se reserva por WhatsApp, no se vende al momento</p>
                          </div>
                        </button>
                      </div>

                      {porReserva && !tiendaReserva && (
                        <p className="text-[11px] font-semibold text-orange-700 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2">Las reservas están apagadas en esta tienda: al guardar se prenden solas.</p>
                      )}

                      {conInventario && !porReserva && newProduct.stockType === 'limitado' && tiendaReserva && (
                        <label className="flex items-start gap-2 text-[11px] text-gray-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newProduct.reserva === 'no'}
                            onChange={(e) => setNewProduct({ ...newProduct, reserva: e.target.checked ? 'no' : '' })}
                            className="mt-0.5 w-3.5 h-3.5 accent-black"
                          />
                          <span>Si se agota, <b>esconderlo</b> (no ofrecerlo en reserva). Sin marcar, un producto agotado pasa a reserva solo.</span>
                        </label>
                      )}

                      {conInventario && !porReserva && newProduct.stockType === 'limitado' && (
                        <div className="pt-2 border-t border-gray-200/60 flex items-center justify-between gap-4">
                          <div>
                            <label className="block text-xs font-bold text-gray-700">Cantidad de unidades en stock</label>
                            <p className="text-[11px] text-gray-500">Si llega a 0, se marcará automáticamente como Agotado</p>
                          </div>
                          <div className="w-32 shrink-0">
                            <input
                              type="number"
                              min="0"
                              value={newProduct.stockQuantity}
                              onChange={(e) => setNewProduct({ ...newProduct, stockQuantity: e.target.value })}
                              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-center font-bold text-gray-900 focus:outline-none focus:border-[var(--tienda-color)]"
                              placeholder="Ej: 15"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </form>

          </div>
        </div>
      )}

      {/* Store Editor Modal */}
      {isStoreEditorOpen && editingStoreSlug && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => !isStoreSaving && setIsStoreEditorOpen(false)} />
          <div className="relative bg-white w-[94vw] md:w-[820px] lg:w-[900px] rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[94vh] md:h-[92vh]">
            {/* Header */}
            <div className="p-6 border-b border-gray-100 flex justify-between items-center sticky top-0 bg-white z-10">
              <div>
                <h2 className="text-xl font-extrabold text-gray-900">Editar Tienda</h2>
                <p className="text-sm text-gray-500 mt-0.5 font-medium">{stores[editingStoreSlug]?.name} <span className="text-gray-400">· {editingStoreSlug} · plantilla {stores[editingStoreSlug]?.template}</span></p>
              </div>
              <button
                onClick={() => setIsStoreEditorOpen(false)}
                className="w-10 h-10 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 transition-colors"
                disabled={isStoreSaving}
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-6 md:p-8 overflow-y-auto flex-1 custom-scrollbar space-y-8">
              {/* Hero Image Upload */}
              <div id="editor-portada" className="scroll-mt-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-bold text-gray-700">Foto de Portada</label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={storeForm.hide_hero_text} onChange={e => setStoreForm({ ...storeForm, hide_hero_text: e.target.checked })} className="w-4 h-4 rounded text-black focus:ring-black border-gray-300 accent-black" />
                    <span className="text-xs font-semibold text-gray-600">{editEmpresa ? 'Mi banner ya trae el texto: mostrarlo entero, sin titular encima' : 'Ocultar texto sobre banner (Modo Flyer)'}</span>
                  </label>
                </div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Foto de Portada</label>
                <input type="file" ref={storeHeroInputRef} onChange={e => { if (e.target.files?.[0]) { setStoreHeroFile(e.target.files[0]); setStoreHeroPreview(URL.createObjectURL(e.target.files[0])); } }} accept="image/*" className="sr-only" />
                <div
                  onClick={() => storeHeroInputRef.current?.click()}
                  tabIndex={0}
                  onPaste={(e) => {
                    const file = Array.from(e.clipboardData.files)[0]
                      || Array.from(e.clipboardData.items).find(i => i.type.startsWith('image/'))?.getAsFile();
                    if (file) { setStoreHeroFile(file); setStoreHeroPreview(URL.createObjectURL(file)); }
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) { setStoreHeroFile(file); setStoreHeroPreview(URL.createObjectURL(file)); }
                  }}
                  className="w-full h-36 rounded-lg border-2 border-dashed border-gray-200 overflow-hidden cursor-pointer relative group hover:border-black transition-colors bg-gray-50 focus:outline-none focus:border-black"
                >
                  {storeHeroPreview ? (
                    <>
                      <img src={storeHeroPreview} className="w-full h-full object-cover" alt="Hero preview" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white font-bold transition-opacity">
                        Cambiar Portada
                      </div>
                    </>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-gray-400">
                      <span className="material-symbols-outlined text-3xl mb-1">landscape</span>
                      <span className="text-sm font-bold">Clic para subir portada</span>
                      <span className="text-xs opacity-70">Imagen panorámica (16:9)</span>
                    </div>
                  )}
                </div>

                {/* Más banners: la tienda los muestra en carrusel, junto a la portada. */}
                <div className="mt-4">
                  <label className="block text-sm font-bold text-gray-700 mb-1">Más banners (opcional)</label>
                  <p className="text-xs text-gray-500 mb-3">
                    Suma otras fotos de promoción y tu tienda las muestra una tras otra, junto a la portada. Hasta {MAX_BANNERS_EXTRA} más.
                  </p>
                  <input
                    type="file"
                    ref={storeExtraInputRef}
                    multiple
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const archivos = Array.from(e.target.files ?? []);
                      e.target.value = '';
                      if (!archivos.length) return;
                      setStoreExtraBanners((prev) => [...prev, ...archivos.map((file) => ({ url: URL.createObjectURL(file), file }))].slice(0, MAX_BANNERS_EXTRA));
                    }}
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {storeExtraBanners.map((b, i) => (
                      <div key={b.url} className="relative aspect-video rounded-lg overflow-hidden border border-gray-200 bg-gray-50 group">
                        <img src={b.url} alt={`Banner ${i + 2}`} className="w-full h-full object-cover" />
                        <span className="absolute left-1.5 top-1.5 text-[10px] font-bold bg-black/60 text-white rounded px-1.5 py-0.5">{i + 2}</span>
                        <button
                          type="button"
                          onClick={() => setStoreExtraBanners((prev) => prev.filter((_, j) => j !== i))}
                          className="absolute right-1.5 top-1.5 w-7 h-7 rounded-full bg-white/95 text-gray-700 hover:text-red-600 flex items-center justify-center shadow"
                          aria-label={`Quitar banner ${i + 2}`}
                        >
                          <span className="material-symbols-outlined text-[16px]">close</span>
                        </button>
                      </div>
                    ))}
                    {storeExtraBanners.length < MAX_BANNERS_EXTRA && (
                      <button
                        type="button"
                        onClick={() => storeExtraInputRef.current?.click()}
                        className="aspect-video rounded-lg border-2 border-dashed border-gray-200 hover:border-black transition-colors bg-gray-50 flex flex-col items-center justify-center text-gray-400 hover:text-gray-700"
                      >
                        <span className="material-symbols-outlined text-2xl">add_photo_alternate</span>
                        <span className="text-xs font-bold">Agregar banner</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Logo Upload */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Logo / Miniatura</label>
                <input type="file" ref={storeLogoInputRef} onChange={e => { if (e.target.files?.[0]) { setStoreLogoFile(e.target.files[0]); setStoreLogoPreview(URL.createObjectURL(e.target.files[0])); } }} accept="image/*" className="sr-only" />
                <div className="flex items-center gap-4">
                  <div
                    onClick={() => storeLogoInputRef.current?.click()}
                    tabIndex={0}
                    onPaste={(e) => {
                      const file = Array.from(e.clipboardData.files)[0]
                        || Array.from(e.clipboardData.items).find(i => i.type.startsWith('image/'))?.getAsFile();
                      if (file) { setStoreLogoFile(file); setStoreLogoPreview(URL.createObjectURL(file)); }
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const file = e.dataTransfer.files?.[0];
                      if (file) { setStoreLogoFile(file); setStoreLogoPreview(URL.createObjectURL(file)); }
                    }}
                    className="w-20 h-20 rounded-lg border-2 border-dashed border-gray-200 overflow-hidden cursor-pointer relative group hover:border-black transition-colors bg-gray-50 shrink-0 focus:outline-none focus:border-black"
                  >
                    {storeLogoPreview ? (
                      <>
                        <img src={storeLogoPreview} className="w-full h-full object-cover" alt="Logo" />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white font-bold transition-opacity text-xs text-center rounded-lg">
                          Cambiar
                        </div>
                      </>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-gray-400">
                        <span className="material-symbols-outlined text-2xl">add_photo_alternate</span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-700">Logo cuadrado</p>
                    <p className="text-xs text-gray-500 mt-1">Aparece como miniatura en el marketplace. Recomendado: 200×200px, fondo transparente o color sólido.</p>
                  </div>
                </div>
              </div>

              {/* Categorias del menu (chips que filtran el catalogo publico) */}
              <div id="editor-categorias" className="scroll-mt-4">
                <label className="block text-sm font-bold text-gray-700 mb-2">Categorías del Menú</label>
                <p className="text-xs text-gray-500 mb-3">
                  Los rubros de tu carta (ej: Bebidas, Comidas, Postres). Al agregar un producto, eliges a cuál pertenece.
                </p>
                <div className="flex flex-wrap gap-2 mb-3">
                  {storeCategories.length === 0 && (
                    <span className="text-xs text-gray-400 italic">Todavía no agregaste ninguna categoría.</span>
                  )}
                  {storeCategories.map((cat, idx) => (
                    <span
                      key={cat.href + idx}
                      className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 bg-gray-100 rounded-full text-xs font-bold text-gray-700"
                    >
                      {cat.name}
                      <button
                        type="button"
                        onClick={() => {
                          const usados = products.filter(p => p.store === editingStoreSlug && p.category === cat.name).length;
                          if (usados > 0) { alert(`"${cat.name}" tiene ${usados} producto${usados !== 1 ? 's' : ''}. Pásalos a otra categoría desde la pestaña Categorías antes de quitarla.`); return; }
                          setStoreCategories(prev => prev.filter((_, i) => i !== idx));
                        }}
                        className="w-5 h-5 rounded-full flex items-center justify-center hover:bg-gray-300 transition-colors"
                        aria-label={`Quitar ${cat.name}`}
                      >
                        <span className="material-symbols-outlined text-[14px]">close</span>
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter') return;
                      e.preventDefault();
                      const name = newCategoryName.trim();
                      if (!name) return;
                      const href = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
                      if (storeCategories.some(c => c.name.trim().toLowerCase() === name.toLowerCase())) { setNewCategoryName(''); return; }
                      let hu = href || 'categoria'; for (let n = 2; storeCategories.some(c => c.href === hu); n++) hu = `${href || 'categoria'}-${n}`;
                      setStoreCategories(prev => [...prev, { name, icon: iconForCategory(name), href: hu }]);
                      setNewCategoryName('');
                    }}
                    placeholder="Ej: Bebidas"
                    className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-md font-medium text-sm focus:bg-white focus:outline-none focus:border-black transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const name = newCategoryName.trim();
                      if (!name) return;
                      const href = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
                      if (storeCategories.some(c => c.name.trim().toLowerCase() === name.toLowerCase())) { setNewCategoryName(''); return; }
                      let hu = href || 'categoria'; for (let n = 2; storeCategories.some(c => c.href === hu); n++) hu = `${href || 'categoria'}-${n}`;
                      setStoreCategories(prev => [...prev, { name, icon: iconForCategory(name), href: hu }]);
                      setNewCategoryName('');
                    }}
                    className="px-4 py-2.5 bg-black text-white rounded-md font-bold text-sm hover:bg-gray-800 transition-colors"
                  >
                    Agregar
                  </button>
                </div>
              </div>

              {/* Paleta de colores */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Color de la Tienda</label>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setColorPreset(null)}
                    className="flex flex-col items-center gap-1.5"
                    title="Dejar el color actual"
                  >
                    <div
                      className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all ${colorPreset === null ? 'ring-2 ring-offset-2 ring-black' : 'border-gray-200 hover:scale-105'
                        }`}
                      style={{ background: stores[editingStoreSlug || '']?.theme?.primary || '#0058be' }}
                    >
                      {colorPreset === null && <span className="material-symbols-outlined text-white text-[16px] drop-shadow">check</span>}
                    </div>
                    <span className="text-[9px] font-bold text-gray-500 uppercase tracking-wide">Actual</span>
                  </button>

                  {COLOR_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setColorPreset(p.id)}
                      className="flex flex-col items-center gap-1.5"
                      title={p.name}
                    >
                      <div
                        className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all ${colorPreset === p.id ? 'ring-2 ring-offset-2 ring-black' : 'border-gray-200 hover:scale-105'
                          }`}
                        style={{ background: p.swatch }}
                      >
                        {colorPreset === p.id && <span className="material-symbols-outlined text-white text-[16px] drop-shadow">check</span>}
                      </div>
                      <span className="text-[9px] font-bold text-gray-500 uppercase tracking-wide">{p.name}</span>
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={handlePickLogoColor}
                    disabled={extractingTheme}
                    className="flex flex-col items-center gap-1.5 disabled:opacity-60"
                    title="Sacar los colores del logo o portada ya cargados"
                  >
                    <div
                      className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all bg-[conic-gradient(from_180deg,#f43f5e,#f59e0b,#22c55e,#3b82f6,#a855f7,#f43f5e)] ${colorPreset === 'logo' ? 'ring-2 ring-offset-2 ring-black' : 'border-gray-200 hover:scale-105'
                        }`}
                    >
                      {extractingTheme ? (
                        <span className="material-symbols-outlined text-white text-[16px] animate-spin drop-shadow">progress_activity</span>
                      ) : colorPreset === 'logo' ? (
                        <span className="material-symbols-outlined text-white text-[16px] drop-shadow">check</span>
                      ) : (
                        <span className="material-symbols-outlined text-white text-[16px] drop-shadow">colorize</span>
                      )}
                    </div>
                    <span className="text-[9px] font-bold text-gray-500 uppercase tracking-wide">Del logo</span>
                  </button>
                </div>
              </div>

              {/* Name */}
              <div id="editor-datos" className="scroll-mt-4">
                <label className="block text-sm font-bold text-gray-700 mb-2">{editEmpresa ? 'Nombre de la empresa' : 'Nombre de la Tienda'}</label>
                <input
                  type="text"
                  value={storeForm.name}
                  onChange={e => setStoreForm({ ...storeForm, name: e.target.value })}
                  className="w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                  placeholder={editEmpresa ? 'Ej: S.E.L. Perú' : 'Ej: Sunset Lounge'}
                />
              </div>

              {/* Tagline */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">{editEmpresa ? 'Lema (el titular de tu portada)' : 'Slogan / Descripción Corta'}</label>
                <input
                  type="text"
                  value={storeForm.tagline}
                  onChange={e => setStoreForm({ ...storeForm, tagline: e.target.value })}
                  className="w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                  placeholder={editEmpresa ? 'Ej: Fabricación y montaje de estructuras metálicas' : 'Ej: Bar & Café'}
                />
              </div>

              {/* Category */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Rubro de tu negocio</label>
                <p className="text-xs text-gray-500 mb-2">Decide en qué sección de Explorar aparece tu negocio.</p>
                <select
                  value={storeForm.marketplace_category}
                  onChange={e => setStoreForm({ ...storeForm, marketplace_category: e.target.value })}
                  className="w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all appearance-none cursor-pointer"
                  style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 24 24\' stroke=\'black\'%3E%3Cpath stroke-linecap=\'round\' stroke-linejoin=\'round\' stroke-width=\'2\' d=\'M19 9l-7 7-7-7\'%3E%3C/path%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 1rem center', backgroundSize: '1.2em' }}
                >
                  <option value="" disabled>Selecciona...</option>
                  <option value="Restaurantes">Restaurantes</option>
                  <option value="Mercado">Mercado</option>
                  <option value="Salud y Bienestar">Salud y Bienestar</option>
                  <option value="Moda y Belleza">Moda y Belleza</option>
                  <option value="Moda">Moda</option>
                  <option value="Servicios">Servicios</option>
                  <option value="Tecnología">Tecnología</option>
                  <option value="Hogar">Hogar</option>
                  <option value="Regalos y Detalles">Regalos y Detalles</option>
                </select>
              </div>

              {/* WhatsApp de pedidos */}
              <div id="editor-avisos" className="scroll-mt-4">
                <label className="block text-sm font-bold text-gray-700 mb-2">{editEmpresa ? 'WhatsApp de cotizaciones' : 'WhatsApp de Pedidos'}</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={storeForm.whatsapp}
                  onChange={e => setStoreForm({ ...storeForm, whatsapp: e.target.value.replace(/\D/g, '') })}
                  className="w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                  placeholder="51987654321"
                />
                <p className="text-xs text-gray-500 mt-1.5">
                  Con código de país y sin espacios ni signos. {editEmpresa ? 'Es el número al que te escriben para pedir una cotización.' : 'Es el número al que te llegan los pedidos de tu tienda.'}
                </p>
                {!storeForm.whatsapp && (
                  <p className="text-xs text-[#8c0009] font-semibold mt-1.5 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">warning</span>
                    Sin este número, el botón de pedir de tu tienda no llega a nadie.
                  </p>
                )}
              </div>

              {!editEmpresa && (<>
                {/* IGV: un solo ajuste para todo el catálogo; cada producto puede salirse de él. */}
                <div className="scroll-mt-4">
                  <label className="flex items-start gap-3 cursor-pointer p-4 rounded-xl border border-gray-200 bg-white">
                    <input type="checkbox" checked={storeForm.igv_incluido} onChange={e => setStoreForm({ ...storeForm, igv_incluido: e.target.checked })} className="mt-0.5 w-4 h-4 rounded text-black focus:ring-black border-gray-300 accent-black" />
                    <span>
                      <span className="block text-sm font-bold text-gray-700">Mis precios incluyen IGV</span>
                      <span className="block text-xs text-gray-500 mt-0.5">Tu tienda muestra «IGV incluido» junto a cada precio, en el carrito y en el pedido por WhatsApp. En cada producto puedes quitarlo o ponerlo solo a ese.</span>
                    </span>
                  </label>
                </div>

                {/* Metodos de pago: solo informativos, el pago se coordina por WhatsApp */}
                <div id="editor-pagos" className="scroll-mt-4">
                  <label className="block text-sm font-bold text-gray-700 mb-1">Métodos de Pago que Aceptas</label>
                  <p className="text-xs text-gray-500 mb-3">
                    Se muestran en tu tienda como referencia. El pago se coordina por WhatsApp{dbStores.find((s: any) => s.slug === editingStoreSlug)?.modulos?.pasarela_pago === true ? ', salvo el cobro online de más abajo' : ''}.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {PAYMENT_METHODS.map((m) => {
                      const activo = storeForm.metodos_pago.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setStoreForm({
                            ...storeForm,
                            metodos_pago: activo
                              ? storeForm.metodos_pago.filter((x) => x !== m.id)
                              : [...storeForm.metodos_pago, m.id],
                          })}
                          className="relative flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all bg-white hover:border-gray-300"
                          style={activo
                            ? { borderColor: m.color, background: `${m.color}0d` }
                            : { borderColor: '#e5e7eb' }}
                        >
                          {activo && (
                            <span className="material-symbols-outlined absolute top-1 right-1 text-[16px]" style={{ color: m.color }}>check_circle</span>
                          )}
                          <span
                            className="w-9 h-9 rounded-lg flex items-center justify-center overflow-hidden"
                            style={{ background: `${m.color}1a`, color: m.color }}
                          >
                            {m.id === 'Visa' ? (
                              <span className="italic font-black text-[11px] tracking-tight" style={{ color: m.color }}>VISA</span>
                            ) : m.id === 'Mastercard' ? (
                              <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden="true">
                                <circle cx="8" cy="7" r="7" fill="#eb001b" />
                                <circle cx="14" cy="7" r="7" fill="#f79e1b" fillOpacity="0.85" />
                              </svg>
                            ) : (
                              <span className="material-symbols-outlined text-[20px]">{m.icon}</span>
                            )}
                          </span>
                          <span className="text-xs font-bold" style={{ color: activo ? m.color : '#374151' }}>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {storeForm.metodos_pago.length === 0 && (
                    <p className="text-xs text-gray-400 mt-2">Si no eliges ninguno, tu tienda muestra solo Efectivo.</p>
                  )}

                  <label className="block text-sm font-bold text-gray-700 mt-6 mb-1">Monedas para tus clientes</label>
                  <p className="text-xs text-gray-500 mb-3">
                    Tus precios están en soles. Si también vendes en otra moneda (por ejemplo dólares, para quien compra desde fuera), actívala aquí.
                    Luego, en cada producto, escribes su precio en esa moneda y tu tienda muestra los dos precios.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {MONEDAS_SUGERIDAS.map((m) => {
                      const activa = storeForm.monedas.some((x) => x.codigo === m.codigo);
                      return (
                        <button
                          key={m.codigo}
                          type="button"
                          onClick={() => setStoreForm({
                            ...storeForm,
                            monedas: activa
                              ? storeForm.monedas.filter((x) => x.codigo !== m.codigo)
                              : [...storeForm.monedas, { codigo: m.codigo, simbolo: m.simbolo, tasa: '' }],
                          })}
                          className={`px-3 py-2 rounded-full border-2 text-xs font-bold transition-all ${activa ? 'border-[#0058be] bg-[#0058be]/10 text-[#0058be]' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'}`}
                        >
                          {activa && <span className="material-symbols-outlined text-[14px] align-middle mr-0.5">check</span>}
                          {m.simbolo} · {m.nombre}
                        </button>
                      );
                    })}
                  </div>

                  {storeForm.monedas.length > 0 && (
                    <div className="mt-3 space-y-2">
                      <p className="text-xs text-gray-500">Tipo de cambio (opcional): sirve para <b>sugerirte</b> el precio al editar un producto. Siempre puedes escribir otro precio a mano.</p>
                      {storeForm.monedas.map((m, i) => (
                        <div key={m.codigo} className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-gray-700 w-28">1 {m.simbolo} =</span>
                          <span className="text-sm font-bold text-gray-500">S/</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={m.tasa}
                            onChange={(e) => setStoreForm({
                              ...storeForm,
                              monedas: storeForm.monedas.map((x, j) => (j === i ? { ...x, tasa: e.target.value } : x)),
                            })}
                            placeholder={`ej. ${ejemploDeCambio(m.codigo)}`}
                            className="w-28 px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#0058be]"
                          />
                          {!(cambioHoy?.tasas[m.codigo] && String(cambioHoy.tasas[m.codigo]) === m.tasa) && (
                            <button
                              type="button"
                              onClick={() => {
                                const hoy = cambioHoy?.tasas[m.codigo];
                                if (hoy) {
                                  setStoreForm({ ...storeForm, monedas: storeForm.monedas.map((x, j) => (j === i ? { ...x, tasa: String(hoy) } : x)) });
                                } else {
                                  // Recién ahora se consulta la cotización; al llegar se escribe sola.
                                  setCambioParaTienda(m.codigo);
                                  setPedirCambio(true);
                                }
                              }}
                              className="px-3 py-2 rounded-full border border-gray-300 bg-white text-xs font-bold text-gray-700 hover:border-black transition-colors"
                              title={`Cotización de ExchangeRate-API${fechaCambio ? `, actualizada el ${fechaCambio}` : ''}`}
                            >
                              {cambioHoy?.tasas[m.codigo]
                                ? `Usar cambio de hoy: S/ ${cambioHoy.tasas[m.codigo]}`
                                : cambioParaTienda === m.codigo ? 'Trayendo…' : 'Traer cambio de hoy'}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <label className="block text-sm font-bold text-gray-700 mt-6 mb-1">¿Cómo entregas tus pedidos?</label>
                  <p className="text-xs text-gray-500 mb-3">Define qué le ofrece el carrito al cliente al confirmar su pedido.</p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {([
                      { id: 'ambos', label: 'Ambos', icon: 'sync_alt' },
                      { id: 'delivery', label: 'Solo delivery', icon: 'moped' },
                      { id: 'recojo', label: 'Solo recojo', icon: 'storefront' },
                    ] as const).map((op) => {
                      const activo = storeForm.entrega === op.id;
                      return (
                        <button
                          key={op.id}
                          type="button"
                          onClick={() => setStoreForm({ ...storeForm, entrega: op.id })}
                          className="relative flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all bg-white hover:border-gray-300"
                          style={activo ? { borderColor: '#111827', background: '#1118270d' } : { borderColor: '#e5e7eb' }}
                        >
                          {activo && <span className="material-symbols-outlined absolute top-1 right-1 text-[16px] text-gray-900">check_circle</span>}
                          <span className="material-symbols-outlined text-[20px] text-gray-700">{op.icon}</span>
                          <span className="text-xs font-bold text-gray-700">{op.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

              </>)}

              {/* Cobro online (Izipay): solo con el módulo «pasarela_pago» prendido por el superadmin */}
              {editingStoreSlug && dbStores.find((s: any) => s.slug === editingStoreSlug)?.modulos?.pasarela_pago === true && (
                <div id="editor-cobro" className="scroll-mt-4">
                  <CobroOnline slug={editingStoreSlug} />
                </div>
              )}

              {/* Ficha del local: todo opcional, para negocios sin sede fisica (puro delivery) */}
              <div id="editor-horario" className="space-y-4 pt-2 border-t border-gray-100 scroll-mt-4">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Ficha del local (opcional)</label>
                  <p className="text-xs text-gray-500">
                    Si tu negocio no tiene local a la calle o no quieres mostrar estos datos, déjalos vacíos: tu tienda simplemente no los muestra.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">Zona / Distrito</label>
                  <input
                    type="text"
                    value={storeForm.zona}
                    onChange={e => setStoreForm({ ...storeForm, zona: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                    placeholder="Ej: Miraflores"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">Horario de atención</label>
                  <div className="space-y-3">
                    {horarioBloques.map((bloque, idx) => {
                      // Un día ya usado en otro bloque no se puede volver a marcar aquí (evita dos horarios para el mismo día).
                      const diasUsadosEnOtros = new Set(horarioBloques.flatMap((b, j) => (j === idx ? [] : b.dias)));
                      return (
                        <div key={idx} className="p-3 bg-gray-50 border border-gray-200 rounded-lg space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex flex-wrap gap-1.5">
                              {DIAS_SEMANA.map((dia) => {
                                const activo = bloque.dias.includes(dia);
                                const usadoEnOtro = diasUsadosEnOtros.has(dia);
                                return (
                                  <button
                                    key={dia}
                                    type="button"
                                    disabled={usadoEnOtro}
                                    onClick={() => {
                                      const dias = activo ? bloque.dias.filter((d) => d !== dia) : [...bloque.dias, dia];
                                      actualizarBloques(horarioBloques.map((b, j) => (j === idx ? { ...b, dias } : b)));
                                    }}
                                    className={`w-9 h-8 rounded-lg text-xs font-bold transition-colors ${usadoEnOtro ? 'bg-gray-100 text-gray-300 cursor-not-allowed' : activo ? 'bg-black text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
                                      }`}
                                  >
                                    {dia}
                                  </button>
                                );
                              })}
                            </div>
                            {horarioBloques.length > 1 && (
                              <button
                                type="button"
                                onClick={() => actualizarBloques(horarioBloques.filter((_, j) => j !== idx))}
                                className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                                aria-label="Quitar este horario"
                              >
                                <span className="material-symbols-outlined text-[16px]">close</span>
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="time"
                              value={bloque.desde}
                              onChange={(e) => actualizarBloques(horarioBloques.map((b, j) => (j === idx ? { ...b, desde: e.target.value } : b)))}
                              className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-md font-medium text-sm focus:outline-none focus:border-black transition-all"
                            />
                            <span className="text-xs font-bold text-gray-400 shrink-0">a</span>
                            <input
                              type="time"
                              value={bloque.hasta}
                              onChange={(e) => actualizarBloques(horarioBloques.map((b, j) => (j === idx ? { ...b, hasta: e.target.value } : b)))}
                              className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-md font-medium text-sm focus:outline-none focus:border-black transition-all"
                            />
                          </div>
                        </div>
                      );
                    })}
                    {horarioBloques.some((b) => b.dias.length) && horarioBloques.length < 7 && (
                      <button
                        type="button"
                        onClick={() => setHorarioBloques([...horarioBloques, { ...BLOQUE_VACIO }])}
                        className="text-xs font-bold text-gray-600 hover:text-black flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[16px]">add</span>
                        Agregar otro horario (ej. fin de semana distinto)
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={storeForm.horario}
                    onChange={e => setStoreForm({ ...storeForm, horario: e.target.value })}
                    className="w-full px-4 py-3 mt-2 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                    placeholder="Ej: Lun a Dom, 12pm - 11pm"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">Marca los días y la hora, o escribe el texto tal como quieres que se vea.</p>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">Dirección completa</label>
                  <input
                    type="text"
                    value={storeForm.direccion}
                    onChange={e => setStoreForm({ ...storeForm, direccion: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                    placeholder="Ej: Av. Larco 123, Miraflores, Lima"
                  />
                </div>
                <div className="rounded-md border border-gray-200 bg-gray-50 p-4 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">Ubicación de tu local (opcional)</label>
                    <p className="text-xs text-gray-500">
                      Estando en tu local, toca el botón y se guarda el punto exacto. Es <b>privada</b>: solo sirve para calcular distancias.
                      Si prendes el interruptor de abajo, tus clientes verán un botón «Cómo llegar».
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!navigator.geolocation) { alert('Este dispositivo no permite ubicarte.'); return; }
                      navigator.geolocation.getCurrentPosition(
                        (pos) => setStoreForm(prev => ({ ...prev, latitud: Number(pos.coords.latitude.toFixed(6)), longitud: Number(pos.coords.longitude.toFixed(6)) })),
                        () => alert('No pudimos ubicarte. Activa el permiso de ubicación del navegador e inténtalo de nuevo.'),
                        { enableHighAccuracy: true, timeout: 15000 },
                      );
                    }}
                    className="px-4 py-2.5 bg-black text-white rounded-md text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <span className="material-symbols-outlined text-[16px]">my_location</span>
                    {storeForm.latitud != null ? 'Actualizar con mi ubicación actual' : 'Ubicar mi tienda'}
                  </button>
                  {storeForm.latitud != null && storeForm.longitud != null ? (
                    <div className="flex flex-wrap items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                      <span className="material-symbols-outlined text-green-600 text-[18px] shrink-0">check_circle</span>
                      <span className="text-xs font-bold text-green-800">Ubicación guardada</span>
                      <span className="text-[10px] text-green-700/70 font-mono">{storeForm.latitud}, {storeForm.longitud}</span>
                      <div className="flex items-center gap-1 ml-auto">
                        <a
                          href={`https://www.google.com/maps?q=${storeForm.latitud},${storeForm.longitud}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-bold text-blue-700 bg-white border border-blue-200 rounded-full px-2.5 py-1 hover:bg-blue-50 transition-colors"
                        >
                          Ver en el mapa
                        </a>
                        <button
                          type="button"
                          onClick={() => setStoreForm(prev => ({ ...prev, latitud: null, longitud: null, mostrar_ubicacion: false }))}
                          className="text-xs font-bold text-red-600 bg-white border border-red-200 rounded-full px-2.5 py-1 hover:bg-red-50 transition-colors"
                        >
                          Quitar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-gray-400">Todavía no ubicaste tu tienda.</p>
                  )}
                  <label className={`flex items-start gap-2 text-xs ${storeForm.latitud == null ? 'opacity-50' : ''}`}>
                    <input
                      type="checkbox"
                      disabled={storeForm.latitud == null}
                      checked={storeForm.mostrar_ubicacion}
                      onChange={e => setStoreForm(prev => ({ ...prev, mostrar_ubicacion: e.target.checked }))}
                      className="mt-0.5"
                    />
                    <span><b>Mostrar «Cómo llegar»</b> a mis clientes (abre Google Maps con la ruta a tu local). Déjalo apagado si atiendes desde tu casa.</span>
                  </label>
                </div>
              </div>

              {/* Redes sociales: opcional, se muestran como links en la ficha de contacto */}
              {stores[editingStoreSlug ?? '']?.template === 'empresa' && (
                <PerfilEmpresaEditor slug={editingStoreSlug ?? ''} perfil={storeForm.perfil_empresa} onChange={(perfil_empresa) => setStoreForm(prev => ({ ...prev, perfil_empresa }))} />
              )}

              <div id="editor-redes" className="space-y-4 pt-2 border-t border-gray-100 scroll-mt-4">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Redes sociales (opcional)</label>
                  <p className="text-xs text-gray-500">
                    Pega el link completo de tu perfil. Si dejas uno vacío, tu tienda simplemente no lo muestra.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">Facebook</label>
                    <input
                      type="url"
                      value={storeForm.facebook}
                      onChange={e => setStoreForm({ ...storeForm, facebook: e.target.value })}
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                      placeholder="https://facebook.com/tu-negocio"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">Instagram</label>
                    <input
                      type="url"
                      value={storeForm.instagram}
                      onChange={e => setStoreForm({ ...storeForm, instagram: e.target.value })}
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                      placeholder="https://instagram.com/tu-negocio"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">TikTok</label>
                    <input
                      type="url"
                      value={storeForm.tiktok}
                      onChange={e => setStoreForm({ ...storeForm, tiktok: e.target.value })}
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-md font-medium focus:bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                      placeholder="https://tiktok.com/@tu-negocio"
                    />
                  </div>
                </div>
              </div>

              {/* Productos de ejemplo */}
              <div>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={storeForm.show_demo_products}
                    onChange={e => setStoreForm({ ...storeForm, show_demo_products: e.target.checked })}
                    className="mt-0.5 w-4 h-4 shrink-0 accent-black"
                  />
                  <span>
                    <span className="block text-sm font-bold text-gray-700">
                      Mostrar productos de ejemplo mientras mi tienda está vacía
                    </span>
                    <span className="block text-xs text-gray-500 mt-1">
                      Sirve para ver cómo queda el diseño antes de cargar tu catálogo. En cuanto
                      subas tu primer producto propio, los de ejemplo dejan de mostrarse solos.
                    </span>
                  </span>
                </label>
              </div>

              {/* Reservas: apagado por defecto */}
              <div>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={storeForm.reserva_activa}
                    onChange={e => setStoreForm({ ...storeForm, reserva_activa: e.target.checked })}
                    className="mt-0.5 w-4 h-4 shrink-0 accent-black"
                  />
                  <span>
                    <span className="block text-sm font-bold text-gray-700">🗓️ Ofrecer reservas</span>
                    <span className="block text-xs text-gray-500 mt-1">
                      Los productos que se quedan sin stock no se esconden: salen con un botón «Reservar» que le escribe a tu WhatsApp. En cada producto puedes elegir
                      si va <b>siempre</b> en reserva, <b>nunca</b> o <b>automática</b> (solo cuando se agota).
                    </span>
                    {storeForm.reserva_activa && editingStoreSlug && !plantillaConReserva(stores[editingStoreSlug]?.template) && (
                      <span className="block text-xs font-semibold text-amber-700 mt-1">Tu plantilla todavía no muestra las reservas: se activarán cuando la actualicemos.</span>
                    )}
                  </span>
                </label>
              </div>

              {/* Red de Revendedores (Dropshipping B2B) */}
              <div className="pt-4 border-t border-gray-100 space-y-3">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={storeForm.permite_revendedores}
                    onChange={e => setStoreForm({ ...storeForm, permite_revendedores: e.target.checked })}
                    className="mt-0.5 w-4 h-4 shrink-0 accent-black"
                  />
                  <span>
                    <span className="block text-sm font-bold text-gray-800 flex items-center gap-1.5">
                      🤝 Permitir catálogo para revendedores (Dropshipping)
                    </span>
                    <span className="block text-xs text-gray-500 mt-1">
                      Otros comerciantes y emprendedores de Pucallpa podrán crear una tienda con tus productos para ayudarte a vender más.
                    </span>
                  </span>
                </label>

                {storeForm.permite_revendedores && (
                  <div className="pl-7 space-y-1.5 animate-in fade-in">
                    <label className="block text-xs font-bold text-gray-700">
                      Bono, comisión o condiciones para revendedores (opcional):
                    </label>
                    <input
                      type="text"
                      value={storeForm.notas_revendedores}
                      onChange={e => setStoreForm({ ...storeForm, notas_revendedores: e.target.value })}
                      placeholder="Ej: 15% de comisión por venta, o precio mayorista por interno"
                      className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-md text-xs font-medium focus:bg-white focus:outline-none focus:border-black"
                    />
                  </div>
                )}

                {/* Si la tienda es revendedora o importó de otra tienda */}
                {(storeForm.es_revendedor || storeForm.tienda_proveedora) && (
                  <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-100 text-xs text-blue-900 space-y-2">
                    <p className="font-bold flex items-center gap-1">
                      <span className="material-symbols-outlined text-[16px]">info</span>
                      Esta tienda es revendedora de: <span className="underline font-black">{storeForm.tienda_proveedora}</span>
                    </p>
                    <p className="text-[11px] text-blue-800">
                      ¿A qué WhatsApp prefieres que lleguen los pedidos de tus clientes?
                    </p>
                    <div className="space-y-1.5 pt-1">
                      <label className="flex items-center gap-2 cursor-pointer font-medium text-xs">
                        <input
                          type="radio"
                          name="modo_pedidos_reventa"
                          value="revendedor"
                          checked={storeForm.modo_pedidos_reventa !== 'proveedor_referido'}
                          onChange={() => setStoreForm({ ...storeForm, modo_pedidos_reventa: 'revendedor' })}
                          className="accent-primary"
                        />
                        <span>A mi WhatsApp directo (Yo atiendo y gano mi margen)</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer font-medium text-xs">
                        <input
                          type="radio"
                          name="modo_pedidos_reventa"
                          value="proveedor_referido"
                          checked={storeForm.modo_pedidos_reventa === 'proveedor_referido'}
                          onChange={() => setStoreForm({ ...storeForm, modo_pedidos_reventa: 'proveedor_referido' })}
                          className="accent-primary"
                        />
                        <span>Directo al Proveedor (con mi código de referido en el mensaje)</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer: en celular "Guardar" va arriba y a todo el ancho; Cancelar y Reiniciar diseño debajo, a mitades */}
            <div className="p-4 sm:p-6 border-t border-gray-100 bg-gray-50/90 backdrop-blur grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-3 sticky bottom-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                onClick={handleStoreSave}
                disabled={isStoreSaving}
                className="order-1 sm:order-3 col-span-2 flex items-center justify-center gap-2 px-8 py-3.5 bg-[var(--tienda-color)] text-white rounded-xl sm:rounded-md font-bold shadow-lg shadow-[var(--tienda-color)]/20 hover:shadow-[var(--tienda-color)]/30 transition-all active:scale-[0.98] disabled:opacity-70"
              >
                {isStoreSaving ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-[20px]">refresh</span>
                    Guardando...
                  </>
                ) : 'Guardar Cambios'}
              </button>
              <button
                onClick={() => setIsStoreEditorOpen(false)}
                disabled={isStoreSaving}
                className="order-2 sm:order-2 sm:ml-auto px-6 py-3 rounded-xl sm:rounded-md font-bold text-gray-600 bg-white border border-gray-200 sm:border-transparent sm:bg-transparent hover:bg-gray-200 transition-colors disabled:opacity-50 text-sm"
              >
                Cancelar
              </button>
              <button
                onClick={handleStoreReset}
                disabled={isStoreSaving}
                className="order-3 sm:order-1 flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl sm:rounded-md font-bold text-gray-600 bg-white border border-gray-200 sm:border-transparent sm:bg-transparent hover:bg-gray-200 transition-colors disabled:opacity-50 text-sm"
              >
                <span className="material-symbols-outlined text-[18px]">restart_alt</span>
                Reiniciar diseño
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lectores de cámara: cobrar escaneando (POS) y registrar el código de un producto */}
      {escanerPosAbierto && (
        <EscanerCamara
          titulo="Cobrar con la cámara"
          ayuda="Cada código que escanees se agrega al carrito"
          onCodigo={alEscanearPos}
          onCerrar={() => setEscanerPosAbierto(false)}
        />
      )}
      {escanerIngresoAbierto && (
        <EscanerCamara
          titulo="Ingresar mercadería"
          ayuda="Cada código que escanees suma 1 unidad al stock"
          textoListo="Listo"
          onCodigo={alEscanearIngreso}
          onCerrar={() => { setEscanerIngresoAbierto(false); fetchProducts(undefined, true); }}
        />
      )}
      {escanerCodigoAbierto && (
        <EscanerCamara
          titulo="Escanear código del producto"
          continuo={false}
          onCodigo={(c) => { setNewProduct((prev) => ({ ...prev, codigoBarras: c })); return { ok: true, mensaje: `Código ${c}` }; }}
          onCerrar={() => setEscanerCodigoAbierto(false)}
        />
      )}

      {/* QR Modal */}
      {isQRModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4 bg-black/40 backdrop-blur-sm" onClick={() => setIsQRModalOpen(false)}>
          <div className="bg-white rounded-lg shadow-2xl overflow-hidden flex flex-col w-[350px]" onClick={e => e.stopPropagation()}>
            <div className="p-6 text-center border-b border-gray-100 relative">
              <button onClick={() => setIsQRModalOpen(false)} className="absolute right-4 top-4 text-gray-400 hover:text-black">
                <span className="material-symbols-outlined">close</span>
              </button>
              <h2 className="text-xl font-extrabold text-gray-900 tracking-tight">Código QR</h2>
              <p className="text-xs text-gray-500 mt-1">Imprímelo para tus mesas o local</p>
            </div>
            <div className="p-5 flex flex-col items-center gap-5" id="qr-container">
              {/* Mismo formato que el carnet de la academia: franja de color con logo y nombre, QR en caja y leyenda. */}
              <div className="w-full bg-white rounded-3xl shadow-xl overflow-hidden border border-black/5">
                <div className="bg-[var(--tienda-color)] text-white px-5 py-4 flex items-center gap-3">
                  {qrMarca.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <span className="h-12 max-w-[120px] shrink-0 rounded-xl bg-white p-1.5 flex items-center justify-center">
                      <img src={qrMarca.logo} alt="" className="h-full w-auto max-w-full object-contain" />
                    </span>
                  ) : (
                    <span className="w-11 h-11 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined">storefront</span>
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-white/70">{qrMarca.etiqueta}</p>
                    <p className="font-extrabold leading-tight truncate">{qrMarca.nombre}</p>
                  </div>
                </div>
                <div className="px-5 pt-5 pb-6 flex flex-col items-center text-center">
                  <div className="p-3 bg-white rounded-2xl border-2 border-[var(--tienda-color)]/20">
                    <QRCodeSVG value={qrMarca.url} size={200} level="H" />
                  </div>
                  <p className="text-[11px] text-[#727785] font-semibold mt-3">Escanea con la cámara de tu celular</p>
                </div>
              </div>
              <button
                onClick={descargarQRPNG}
                className="w-full flex items-center justify-center gap-2 bg-[var(--tienda-color)] text-white px-5 py-3 rounded-md font-bold shadow-lg hover:shadow-[var(--tienda-color)]/30 transition-all"
              >
                <span className="material-symbols-outlined text-[18px]">download</span>
                Descargar PNG
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PDF Export Modal */}
      {isPDFModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4 bg-black/40 backdrop-blur-sm" onClick={() => setIsPDFModalOpen(false)}>
          <div className="bg-white rounded-lg shadow-2xl overflow-hidden flex flex-col w-[420px]" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-gray-100 relative text-center">
              <button onClick={() => setIsPDFModalOpen(false)} className="absolute right-4 top-4 text-gray-400 hover:text-black">
                <span className="material-symbols-outlined">close</span>
              </button>
              <h2 className="text-xl font-extrabold text-gray-900 tracking-tight">Exportar Catálogo PDF</h2>
              <p className="text-xs text-gray-500 mt-1">Selecciona qué tienda deseas descargar en PDF</p>
            </div>
            <div className="p-6 flex flex-col gap-3 max-h-[60vh] overflow-y-auto custom-scrollbar">
              {Object.values(stores)
                .filter(store => selectedStore === 'all' || store.slug === selectedStore)
                .map(store => (
                  <button
                    key={store.slug}
                    onClick={() => {
                      exportStoreMenuPDF(store.slug);
                      setIsPDFModalOpen(false);
                    }}
                    disabled={isExporting}
                    className="w-full flex items-center justify-between p-4 bg-[#f8f9fa] hover:bg-[var(--tienda-color)]/5 border border-gray-100 hover:border-[var(--tienda-color)]/20 rounded-lg transition-all text-left group cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-md bg-white border border-gray-100 flex items-center justify-center text-red-500 shadow-sm">
                        <span className="material-symbols-outlined text-[24px]">picture_as_pdf</span>
                      </div>
                      <div>
                        <h4 className="font-extrabold text-sm text-gray-900">{store.name}</h4>
                        <p className="text-[11px] text-gray-500 mt-0.5">Catálogo listo para descargar</p>
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-gray-400 group-hover:text-[var(--tienda-color)] transition-colors">download</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Importación de Catálogo (Red de Revendedores / Dropshipping / Remate) */}
      <ModalImportarCatalogo
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        targetStoreSlug={selectedStore === 'all' ? (focusedStore || Object.keys(stores)[0] || '') : selectedStore}
        targetStoreName={stores[selectedStore === 'all' ? (focusedStore || Object.keys(stores)[0] || '') : selectedStore]?.name}
        userStores={dbStores.map((s: any) => ({ slug: s.slug, name: s.name }))}
        onProductosImportados={() => {
          fetchProducts();
        }}
      />

      {/* Mobile Floating Action Button (FAB) */}
      {activeTab === 'products' && (
        <div className="md:hidden fixed right-4 bottom-24 z-40">
          <button
            onClick={() => { setIsModalOpen(true); resetForm(); }}
            className="w-14 h-14 bg-[var(--tienda-color)] text-white rounded-full flex items-center justify-center shadow-lg hover:bg-[#8f0f0b] transition-colors"
          >
            <span className="material-symbols-outlined text-3xl">add</span>
          </button>
        </div>
      )}

      {/* Mobile Bottom Navigation — estilo pastilla flotante BogaHub */}
      <nav
        aria-label="Navegación de administración"
        className={`md:hidden fixed inset-x-3 bottom-[max(20px,calc(env(safe-area-inset-bottom)+12px))] z-50 flex items-center justify-center gap-2 pointer-events-none transition-all duration-300 ease-out ${esconderNavMovil ? 'translate-y-[calc(100%+36px)] opacity-0' : 'translate-y-0 opacity-100'
          }`}
      >
        <div
          className={`flex items-stretch flex-1 min-w-0 max-w-[380px] rounded-full overflow-hidden bg-white/95 backdrop-blur-md border border-gray-200/80 shadow-[0_8px_28px_rgba(0,0,0,0.14)] p-1.5 ${esconderNavMovil ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
        >
          <div
            className="flex-1 flex items-center justify-around gap-1 overflow-x-auto hide-scrollbar pl-1 pr-1"
            style={{ scrollbarWidth: 'none' }}
          >
            {navTabs.filter(t => t.inBottomBar).map(t => {
              const isActive = navActivo === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`relative flex-1 min-w-[54px] flex flex-col items-center justify-center rounded-full px-2 py-1.5 transition-transform duration-150 active:scale-90 ${isActive
                    ? 'bg-[var(--tienda-color)]/15 text-[var(--tienda-color)]'
                    : 'text-gray-500 hover:bg-gray-100/70'
                    }`}
                >
                  {t.id === 'orders' && pedidosPendientes > 0 && (
                    <span className="absolute top-0.5 right-[18%] min-w-4 h-4 px-1 rounded-full bg-orange-500 text-white text-[9px] font-black flex items-center justify-center">
                      {pedidosPendientes}
                    </span>
                  )}
                  <span
                    className="material-symbols-outlined text-[22px] leading-none"
                    style={isActive ? { fontVariationSettings: "'FILL' 1" } : {}}
                  >
                    {t.icon}
                  </span>
                  <span className={`text-[10px] mt-0.5 leading-none whitespace-nowrap ${isActive ? 'font-bold' : 'font-medium'}`}>
                    {t.id === 'pos' ? 'Vender' : t.id === 'products' && esEmpresa ? 'Servicios' : t.id === 'products' && esAcademia ? 'Grupos' : t.label}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Ver todas las secciones"
            className="shrink-0 min-w-[52px] flex flex-col items-center justify-center gap-0.5 pl-2.5 pr-3 py-1.5 border-l border-gray-200/80 text-gray-500 active:scale-90 transition-transform"
          >
            <span className="material-symbols-outlined text-[22px] leading-none">apps</span>
            <span className="text-[10px] leading-none whitespace-nowrap font-medium">Más</span>
          </button>
        </div>

        {inicioUrl && (
          <a
            href={inicioUrl}
            aria-label={esEmpresa ? 'Volver a mi página' : 'Volver a mi tienda'}
            className={`shrink-0 w-11 h-11 rounded-full flex items-center justify-center overflow-hidden bg-white/95 backdrop-blur-md border border-gray-200/80 shadow-[0_8px_28px_rgba(0,0,0,0.14)] text-[var(--tienda-color)] transition-transform duration-150 active:scale-90 ${esconderNavMovil ? 'pointer-events-none' : 'pointer-events-auto'
              }`}
          >
            {inicioStore?.logoImage ? (
              <img src={inicioStore.logoImage} alt={inicioStore.name} className="w-full h-full object-cover" />
            ) : (
              <span className="material-symbols-outlined text-[22px]">storefront</span>
            )}
          </a>
        )}
      </nav>


      {isHistorialOpen && (
        <HistorialStock
          slugs={selectedStore === 'all' ? myStoreSlugs : [selectedStore]}
          nombreTienda={(slug) => stores[slug]?.name || slug}
          onClose={() => setIsHistorialOpen(false)}
        />
      )}

      {isLoyverseOpen && (
        <LoyverseSyncModal
          store={stores[selectedStore !== 'all' ? selectedStore : (focusedStore || myStoreSlugs[0])] || { slug: selectedStore !== 'all' ? selectedStore : (focusedStore || myStoreSlugs[0] || ''), name: 'Mi Tienda' }}
          allStores={myStoreSlugs.map((slug) => ({
            slug,
            name: stores[slug]?.name || slug,
            modulos: stores[slug]?.modulos || {},
          }))}
          onClose={() => setIsLoyverseOpen(false)}
          onSyncComplete={async () => {
            await fetchProducts();
            if (selectedStore !== 'all') {
              refrescarTienda(selectedStore);
            } else {
              myStoreSlugs.forEach((s) => refrescarTienda(s));
            }
          }}
        />
      )}

      {/* Mobile Profile Menu Modal */}
      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-[100] flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)}></div>
          <div className="relative bg-white w-full rounded-t-lg sm:rounded-lg sm:w-[400px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-[slideDown_0.3s_ease-out]">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-white sticky top-0 z-10">
              <h2 className="text-xl font-extrabold text-gray-900 tracking-tight">Menú</h2>
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              {/* Tiendas: tarjetas con logo en vez del selector nativo. Con una sola tienda no hace falta elegir. */}
              <div className="mb-6">
                <p className="text-[11px] font-extrabold text-gray-400 uppercase tracking-widest mb-2">
                  {Object.keys(stores).length > 1 ? 'Tus tiendas' : 'Tu tienda'}
                </p>
                <div className="flex flex-col gap-2">
                  {(Object.keys(stores).length > 1 ? [{ slug: 'all', name: 'Todas mis tiendas', logo: '' }] : [])
                    .concat(Object.values(stores).map(s => ({ slug: s.slug, name: s.name, logo: s.logoImage || '' })))
                    .map(t => {
                      const activa = t.slug === 'all' ? selectedStore === 'all' : (selectedStore === t.slug || (selectedStore === 'all' && Object.keys(stores).length === 1));
                      return (
                        <button
                          key={t.slug}
                          type="button"
                          onClick={() => { setSelectedStore(t.slug); setIsMobileMenuOpen(false); }}
                          className={`flex items-center gap-3 w-full text-left rounded-2xl border-2 px-3 py-2.5 transition active:scale-[0.99] ${activa ? 'border-[var(--tienda-color)] bg-[var(--tienda-color)]/5' : 'border-gray-100 bg-white hover:bg-gray-50'}`}
                        >
                          <span className="w-10 h-10 rounded-full bg-gray-100 overflow-hidden flex items-center justify-center shrink-0">
                            {t.logo
                              ? <img src={t.logo} alt="" className="w-full h-full object-cover" />
                              : <span className="material-symbols-outlined text-gray-400 text-[20px]">{t.slug === 'all' ? 'apps' : 'storefront'}</span>}
                          </span>
                          <span className="min-w-0 flex-1 font-bold text-sm text-gray-900 truncate">{t.name}</span>
                          {activa && <span className="material-symbols-outlined text-[var(--tienda-color)] text-[22px] shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>}
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Cuadros en vez de lista: más fáciles de tocar y se ve todo de un vistazo */}
              {(() => {
                const cuadro = 'aspect-square rounded-2xl flex flex-col items-center justify-center gap-2 p-2 text-center text-[12px] font-bold leading-tight transition active:scale-95';
                const normal = `${cuadro} bg-gray-50 border border-gray-100 text-gray-700 hover:bg-gray-100`;
                const destacado = `${cuadro} bg-[var(--tienda-color)] text-white shadow-md`;
                const suave = `${cuadro} bg-[var(--tienda-color)]/10 text-[var(--tienda-color)]`;
                const ico = (n: string) => <span className="material-symbols-outlined text-[28px]">{n}</span>;
                return (
                  <div className="grid grid-cols-3 gap-3 border-t border-gray-100 pt-6">
                    {/* Misma pestaña (no _blank): en la app instalada es la forma de regresar a la tienda desde donde se entró */}
                    {inicioStore && (
                      <a href={inicioUrl} className={destacado}>{ico('storefront')}{esEmpresa ? 'Volver a mi página' : 'Volver a mi tienda'}</a>
                    )}
                    {/* Secciones que no entran en la barra inferior, en el mismo orden */}
                    {navTabs.filter(t => !t.inBottomBar).map(t => (
                      <button
                        key={t.id}
                        onClick={() => { setActiveTab(t.id); setIsMobileMenuOpen(false); }}
                        className={navActivo === t.id ? destacado : normal}
                      >
                        {ico(t.icon)}{t.id === 'products' && esEmpresa ? 'Servicios' : t.id === 'products' && esAcademia ? 'Grupos' : t.label}
                      </button>
                    ))}
                    {inicioStore && (
                      <>
                        <a href={inicioUrl} target="_blank" rel="noopener noreferrer" className={normal}>{ico('open_in_new')}Ver enlace de mi carta</a>
                        <button onClick={() => { openStoreEditor(inicioStore.slug, 'datos'); setIsMobileMenuOpen(false); }} className={normal}>
                          {ico('edit')}Editar perfil
                        </button>
                      </>
                    )}
                    <Link href="/" className={normal}>{ico('arrow_back')}Volver a BogaHub</Link>
                    <button
                      onClick={() => {
                        if (typeof window !== 'undefined') {
                          localStorage.removeItem('bogadash_pwa_stats');
                          window.location.reload();
                        }
                      }}
                      className={suave}
                    >
                      {ico('install_mobile')}Instalar App
                    </button>
                    <button onClick={async () => { await signOut(); router.replace('/login'); }} className={`${normal} text-red-600`}>
                      {ico('logout')}Cerrar sesión
                    </button>
                    <p className="col-span-3 text-center text-[11px] text-gray-400 font-semibold truncate">{user.email}</p>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Ticket Modal */}
      {isTicketModalOpen && lastCompletedSale && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center px-4 bg-black/55 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-2xl overflow-hidden flex flex-col w-full max-w-[400px] max-h-[90vh]">
            {/* Header */}
            <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-white sticky top-0 z-10">
              <h3 className="font-extrabold text-gray-900 flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-green-600">check_circle</span>
                Venta Registrada
              </h3>
              <button
                onClick={() => setIsTicketModalOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {/* Scrollable Receipt Body */}
            <div className="p-6 overflow-y-auto flex-1 custom-scrollbar flex flex-col items-center bg-gray-50/50">
              {/* Receipt Visual Container */}
              <div
                id="thermal-ticket"
                className="bg-white border border-gray-200 shadow-sm rounded-md p-5 w-full font-mono text-xs text-gray-800 flex flex-col gap-4 relative overflow-hidden"
              >
                {/* Decorative cut details */}
                <div className="absolute top-0 left-0 right-0 h-1 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-gray-200 via-transparent to-transparent"></div>

                {/* Header info */}
                <div className="text-center flex flex-col items-center border-b border-dashed border-gray-200 pb-4">
                  <span className="font-black text-lg text-gray-900 tracking-tight">BOGA MARKET</span>
                  <span className="text-[10px] font-bold text-gray-500 uppercase mt-0.5">{stores[lastCompletedSale.store]?.name || lastCompletedSale.store}</span>
                  <span className="text-[10px] text-gray-400 mt-2">TICKET DE VENTA LOCAL</span>
                </div>

                {/* Meta details */}
                <div className="flex flex-col gap-1.5 border-b border-dashed border-gray-200 pb-3 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-gray-400">ID Venta:</span>
                    <span className="font-bold text-gray-900">#{lastCompletedSale.id.substring(0, 8)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Fecha:</span>
                    <span className="font-bold text-gray-900">
                      {new Date(lastCompletedSale.created_at).toLocaleDateString('es-PE', {
                        day: '2-digit', month: '2-digit', year: 'numeric',
                        hour: '2-digit', minute: '2-digit'
                      })}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Vendedor:</span>
                    <span className="font-bold text-gray-900">{lastCompletedSale.seller_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Pago:</span>
                    <span className="font-bold text-gray-900">{lastCompletedSale.payment_method}</span>
                  </div>
                  {lastCompletedSale.customer_name && lastCompletedSale.customer_name !== 'Cliente Local (POS)' && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Cliente:</span>
                      <span className="font-bold text-gray-900">{lastCompletedSale.customer_name}</span>
                    </div>
                  )}
                </div>

                {/* Items Table */}
                <div className="flex flex-col gap-2 border-b border-dashed border-gray-200 pb-4">
                  <div className="grid grid-cols-12 font-bold text-[10px] text-gray-400 uppercase">
                    <span className="col-span-2">Cant</span>
                    <span className="col-span-6">Producto</span>
                    <span className="col-span-4 text-right">Subtotal</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {(() => {
                      const items = Array.isArray(lastCompletedSale.items)
                        ? lastCompletedSale.items
                        : typeof lastCompletedSale.items === 'string'
                          ? JSON.parse(lastCompletedSale.items)
                          : [];
                      return items.map((item: any, idx: number) => (
                        <div key={idx} className="grid grid-cols-12 text-[11px] leading-tight">
                          <span className="col-span-2 font-bold">{item.quantity}x</span>
                          <span className="col-span-6 truncate pr-1">{item.name}</span>
                          <span className="col-span-4 text-right">S/ {(item.price * item.quantity).toFixed(2)}</span>
                        </div>
                      ));
                    })()}
                  </div>
                </div>

                {/* Totals */}
                <div className="flex justify-between items-center text-sm font-black text-gray-900 pt-1">
                  <span>TOTAL</span>
                  <span>S/ {lastCompletedSale.total_amount.toFixed(2)}</span>
                </div>

                {/* Footer text */}
                <div className="text-center text-[10px] text-gray-400 border-t border-dashed border-gray-200 pt-3 mt-1 uppercase font-bold tracking-widest">
                  ¡Gracias por su compra!
                </div>
              </div>
            </div>

            {/* Print and Share Actions */}
            <div className="p-6 border-t border-gray-100 flex flex-col gap-3 bg-white sticky bottom-0">
              <button
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    window.print();
                  }
                }}
                className="w-full flex items-center justify-center gap-2 py-3 bg-[var(--tienda-color)] text-white hover:bg-[#8f0f0b] font-bold rounded-md transition-all shadow-md cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">print</span>
                Imprimir Ticket (Impresora Térmica)
              </button>

              <button
                onClick={() => descargarBoletaPDF(lastCompletedSale)}
                className="w-full flex items-center justify-center gap-2 py-3 bg-gray-900 text-white hover:bg-black font-bold rounded-md transition-all shadow-md cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">picture_as_pdf</span>
                Descargar boleta (PDF)
              </button>

              <button
                onClick={() => enviarBoletaWhatsApp(lastCompletedSale)}
                className="w-full flex items-center justify-center gap-2 py-3 bg-[#25D366] text-white hover:bg-[#20ba59] font-bold rounded-md transition-all shadow-md cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">share</span>
                Enviar boleta por WhatsApp
              </button>
            </div>
          </div>
          {/* Custom Print Style */}
          <style dangerouslySetInnerHTML={{
            __html: `
            @media print {
              body * {
                visibility: hidden !important;
              }
              #thermal-ticket, #thermal-ticket * {
                visibility: visible !important;
              }
              #thermal-ticket {
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                max-width: 100% !important;
                border: none !important;
                box-shadow: none !important;
                padding: 10px !important;
                margin: 0 !important;
                font-size: 11px !important;
              }
            }
          `}} />
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e5e7eb;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #d1d5db;
        }
      `}</style>
    </div>
  );
}
