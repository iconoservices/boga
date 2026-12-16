'use client';

// Extraído del page.tsx gigante de /superadmin (era la pestaña `personalizacion`): banners de los
// carruseles de portada (/market, Inicio y la foto de /negocios). Son del sitio entero, no de una tienda.

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { uploadFile } from '@/lib/uploadClient';
import { useEsSuperadmin } from '@/lib/superadmin';
import SuperadminSidebarNav from '@/components/superadmin/SuperadminSidebarNav';
import SuperadminSubheader from '@/components/SuperadminSubheader';
import Toggle from '@/components/superadmin/Toggle';
import ImageUploadInput from '@/components/superadmin/ImageUploadInput';
import { useDemo } from '@/context/DemoContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { PRODUCTOS_MOSTRADOR, portadaDe } from '@/lib/productos';
import { armarCatalogoHome, type HomeMarketConfig } from '@/lib/homeShape';
import { actualizarCacheLogoRevista, actualizarCacheBannerRevista } from '@/lib/revistaLogo';

export default function BannersAdmin() {
  const { esSuperadmin, cargando } = useEsSuperadmin();
  const router = useRouter();

  useEffect(() => {
    if (!cargando && !esSuperadmin) router.replace('/login?redirect=/superadmin/banners');
  }, [cargando, esSuperadmin, router]);

  const { isDemoVisible, toggleDemoProducts } = useDemo();
  const { getSettings, updateSetting } = useStoreSettings();

  // Del listado de tiendas solo hace falta nombre, slug y categorías (para los banners por sección).
  const [storeList, setStoreList] = useState<{ slug: string; name: string; categories: { name: string; href: string }[] }[]>([]);
  useEffect(() => {
    if (!esSuperadmin) return;
    supabase.from('stores').select('slug,name,categories').order('name', { ascending: true }).then(({ data }) =>
      setStoreList((data ?? []).map((s: any) => ({ slug: s.slug, name: s.name, categories: Array.isArray(s.categories) ? s.categories : [] }))));
  }, [esSuperadmin]);

  // ── Estado y acciones (idénticos a los que vivían en el dashboard) ──
  // Banners del carrusel de /market: antes vivian hardcodeados en el codigo
  // (BANNERS_RAW), ahora se editan aca y /market los lee de la tabla
  // market_banners (via el mismo endpoint cacheado /api/catalog).
  const [marketBanners, setMarketBanners] = useState<any[]>([]);
  const [isLoadingMarketBanners, setIsLoadingMarketBanners] = useState(true);
  // Que carrusel o recurso visual se esta editando: /market, Inicio "/", /negocios, /trabajos, /productos o logo De la Selva.
  const [bannerPageTab, setBannerPageTab] = useState<'market' | 'home' | 'lo_que_se_pide' | 'negocios' | 'trabajos' | 'productos' | 'logos'>('home');
  const [revistaLogo, setRevistaLogo] = useState<string>('');
  const [revistaBanner, setRevistaBanner] = useState<string>('');
  const fetchRevistaLogo = async () => {
    try {
      const { data } = await supabase
        .from('site_settings')
        .select('clave, valor')
        .in('clave', ['revista_logo', 'revista_banner']);
      data?.forEach((row: any) => {
        if (row.clave === 'revista_logo' && typeof row.valor === 'string') setRevistaLogo(row.valor);
        if (row.clave === 'revista_banner' && typeof row.valor === 'string') setRevistaBanner(row.valor);
      });
    } catch {}
  };
  const [homeMarketConfig, setHomeMarketConfig] = useState<HomeMarketConfig>({
    tiendasPrioritarias: ['delva'],
    tiendasOcultas: [],
    productosOcultos: [],
  });
  const [allCatalogProducts, setAllCatalogProducts] = useState<any[]>([]);
  const [tiendaSeleccionadaPrioridad, setTiendaSeleccionadaPrioridad] = useState('');
  const [busquedaTiendaLoQueSePide, setBusquedaTiendaLoQueSePide] = useState('');

  const fetchHomeMarketConfig = async () => {
    try {
      const { data } = await supabase.from('site_settings').select('valor').eq('clave', 'home_lo_que_se_pide').maybeSingle();
      if (data?.valor) {
        const parsed = typeof data.valor === 'string' ? JSON.parse(data.valor) : data.valor;
        setHomeMarketConfig({
          tiendasPrioritarias: Array.isArray(parsed?.tiendasPrioritarias) ? parsed.tiendasPrioritarias : ['delva'],
          tiendasOcultas: Array.isArray(parsed?.tiendasOcultas) ? parsed.tiendasOcultas : [],
          productosOcultos: Array.isArray(parsed?.productosOcultos) ? parsed.productosOcultos : [],
        });
      }
    } catch {}
  };

  const fetchCatalogForPreview = async () => {
    try {
      const res = await fetch('/api/catalog');
      const d = await res.json();
      if (d.products) setAllCatalogProducts(d.products);
    } catch {}
  };
  const [productosBanners, setProductosBanners] = useState<Record<string, string>>({});
  const [guardandoProductoSlug, setGuardandoProductoSlug] = useState<string | null>(null);
  const [mensajeProducto, setMensajeProducto] = useState<string | null>(null);

  const fetchProductosBanners = async () => {
    const { data } = await supabase.from('site_settings').select('valor').eq('clave', 'productos_banners').maybeSingle();
    if (data?.valor) {
      try {
        const parsed = typeof data.valor === 'string' ? JSON.parse(data.valor) : data.valor;
        setProductosBanners(parsed || {});
      } catch { }
    }
  };

  const handleSaveProductoBanner = async (slug: string, url: string) => {
    setGuardandoProductoSlug(slug);
    setMensajeProducto(null);
    const updated = { ...productosBanners };
    if (url && url.trim()) {
      updated[slug] = url.trim();
    } else {
      delete updated[slug];
    }
    setProductosBanners(updated);
    const { error } = await supabase.from('site_settings').upsert({
      clave: 'productos_banners',
      valor: JSON.stringify(updated),
      updated_at: new Date().toISOString(),
    });
    setGuardandoProductoSlug(null);
    if (error) {
      alert('Error al guardar banner: ' + error.message);
    } else {
      setMensajeProducto(`✅ Banner actualizado para "${slug}"`);
      setTimeout(() => setMensajeProducto(null), 3500);
      await revalidarCatalogo();
    }
  };
  const visibleMarketBanners = React.useMemo(() => {
    return [...marketBanners]
      .filter(b => (b.page || 'market') === bannerPageTab)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }, [marketBanners, bannerPageTab]);
  // Estilo visual de cada carrusel completo (no de cada banner): 'center'
  // (el look de siempre de /market) o 'bottom' (el look de siempre del
  // Inicio). Tabla banner_page_settings, una fila por pagina.
  const [bannerStyles, setBannerStyles] = useState<Record<string, 'center' | 'bottom'>>({ market: 'center', home: 'bottom' });
  const fetchBannerStyles = async () => {
    const { data } = await supabase.from('banner_page_settings').select('page,style');
    if (!data) return;
    setBannerStyles(prev => {
      const next = { ...prev };
      data.forEach((row: any) => { next[row.page] = row.style; });
      return next;
    });
  };
  // /api/catalog cachea hasta ~12 min (s-maxage=120 + stale-while-revalidate=600).
  // Sin esto, guardar/borrar/reordenar un banner (o cambiar el estilo) podia
  // tardar todo eso en verse reflejado en /market, /explore o el Inicio.
  const revalidarCatalogo = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch('/api/revalidate-catalog', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
    } catch { /* no bloquea el guardado si esto falla */ }
  };

  const handleSetBannerStyle = (style: 'center' | 'bottom') => {
    if ((bannerStyles[bannerPageTab] || 'center') === style) return;
    setBannerStyles(prev => ({ ...prev, [bannerPageTab]: style }));
    setHayCambios(true);
    setGuardadoExito(false);
  };
  // ── Reordenamiento y Guardado Único de Banners ──
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [isReordering, setIsReordering] = useState(false);
  const [hayCambios, setHayCambios] = useState(false);
  const [guardandoTodo, setGuardandoTodo] = useState(false);
  const [guardadoExito, setGuardadoExito] = useState(false);
  const [bannersEliminados, setBannersEliminados] = useState<string[]>([]);

  // Aplica el nuevo orden normalizando sort_order a 1, 2, 3... en memoria
  const aplicarNuevoOrden = (nuevaLista: any[]) => {
    const normalizados = nuevaLista.map((item, idx) => ({
      ...item,
      sort_order: idx + 1,
    }));
    setMarketBanners(prev => {
      const otros = prev.filter(b => (b.page || 'market') !== bannerPageTab);
      return [...otros, ...normalizados];
    });
    setHayCambios(true);
    setGuardadoExito(false);
  };

  const handleMoveBanner = (indexActual: number, indexDestino: number) => {
    if (indexDestino < 0 || indexDestino >= visibleMarketBanners.length) return;
    const items = [...visibleMarketBanners];
    const [movido] = items.splice(indexActual, 1);
    items.splice(indexDestino, 0, movido);
    aplicarNuevoOrden(items);
  };

  // ÚNICO botón de guardado: guarda estilo, nuevos banners, editados y orden en una sola operación
  const handleGuardarCambios = async () => {
    setGuardandoTodo(true);
    setGuardadoExito(false);
    try {
      // Guardar logo y banner personalizados de Revista "De la Selva"
      if (bannerPageTab === 'logos') {
        const cleanLogo = revistaLogo.trim();
        const cleanBanner = revistaBanner.trim();
        const { error: errLogo } = cleanLogo
          ? await supabase.from('site_settings').upsert({
              clave: 'revista_logo',
              valor: cleanLogo,
              updated_at: new Date().toISOString(),
            })
          : await supabase.from('site_settings').delete().eq('clave', 'revista_logo');
        if (errLogo) throw errLogo;

        const { error: errBanner } = cleanBanner
          ? await supabase.from('site_settings').upsert({
              clave: 'revista_banner',
              valor: cleanBanner,
              updated_at: new Date().toISOString(),
            })
          : await supabase.from('site_settings').delete().eq('clave', 'revista_banner');
        if (errBanner) throw errBanner;

        actualizarCacheLogoRevista(cleanLogo || null);
        actualizarCacheBannerRevista(cleanBanner || null);
        setHayCambios(false);
        setGuardadoExito(true);
        setTimeout(() => setGuardadoExito(false), 4500);
        return;
      }
      // Guardar configuración de "Lo que se pide en Market" (Inicio)
      if (bannerPageTab === 'lo_que_se_pide') {
        const { error } = await supabase.from('site_settings').upsert({
          clave: 'home_lo_que_se_pide',
          valor: JSON.stringify(homeMarketConfig),
          updated_at: new Date().toISOString(),
        });
        if (error) throw error;
        await revalidarCatalogo();
        setHayCambios(false);
        setGuardadoExito(true);
        setTimeout(() => setGuardadoExito(false), 4500);
        return;
      }
      // 1. Guardar estilo del carrusel si no es /productos
      if (bannerPageTab !== 'productos') {
        const estiloActual = bannerStyles[bannerPageTab] || (bannerPageTab === 'home' ? 'bottom' : 'center');
        const { error: errEstilo } = await supabase
          .from('banner_page_settings')
          .upsert({ page: bannerPageTab, style: estiloActual }, { onConflict: 'page' });
        if (errEstilo) console.warn('Aviso estilo:', errEstilo.message);
      }

      // 2. Eliminar banners marcados para borrar en la base de datos
      if (bannersEliminados.length > 0) {
        const { error: errDel } = await supabase.from('market_banners').delete().in('id', bannersEliminados);
        if (errDel) throw errDel;
      }

      // 3. Guardar / insertar banners de esta pestaña con su orden normalizado 1, 2, 3...
      for (let idx = 0; idx < visibleMarketBanners.length; idx++) {
        const item = visibleMarketBanners[idx];
        const payload: Record<string, any> = {
          image: item.image,
          tag: item.tag || null,
          title1: item.title1 || '',
          title2: item.title2 || null,
          sub: item.sub || null,
          link: item.link || null,
          active: item.active !== false,
          show_text: item.show_text !== false,
          sort_order: idx + 1,
          page: item.page || bannerPageTab,
        };

        if (item.id && !item.id.startsWith('temp-')) {
          const { error: errUpd } = await supabase.from('market_banners').update(payload).eq('id', item.id);
          if (errUpd) throw errUpd;
        } else {
          const { error: errIns } = await supabase.from('market_banners').insert([payload]);
          if (errIns) throw errIns;
        }
      }

      // 4. Revalidar una sola vez servidor y Cloudflare
      await revalidarCatalogo();
      setBannersEliminados([]);
      setHayCambios(false);
      setGuardadoExito(true);
      setTimeout(() => setGuardadoExito(false), 4500);
      await fetchMarketBanners();
    } catch (err: any) {
      alert('Error al guardar cambios: ' + err.message);
    } finally {
      setGuardandoTodo(false);
    }
  };

  // ── Modal y eventos para banner de Inicio ──
  const [modalEventosAbierto, setModalEventosAbierto] = useState(false);
  const [eventosDisponibles, setEventosDisponibles] = useState<any[]>([]);
  const [cargandoEventos, setCargandoEventos] = useState(false);

  // ── Switch automático para mostrar siempre el próximo evento en Inicio ──
  const [autoEventoActivo, setAutoEventoActivo] = useState(false);
  const [guardandoAutoEvento, setGuardandoAutoEvento] = useState(false);
  const [proximoEventoPreview, setProximoEventoPreview] = useState<any | null>(null);
  const [facebookPageUrl, setFacebookPageUrl] = useState('https://www.facebook.com/Delaselvaa/');
  const [guardandoFb, setGuardandoFb] = useState(false);
  const [fbGuardado, setFbGuardado] = useState(false);

  const fetchAutoEventoSetting = async () => {
    try {
      const [{ data }, { data: fbData }] = await Promise.all([
        supabase
          .from('site_settings')
          .select('valor')
          .eq('clave', 'banner_inicio_proximo_evento')
          .maybeSingle(),
        supabase
          .from('site_settings')
          .select('valor')
          .eq('clave', 'facebook_post_urls')
          .maybeSingle(),
      ]);
      setAutoEventoActivo(data?.valor === 'true');
      if (typeof fbData?.valor === 'string' && fbData.valor.trim()) {
        setFacebookPageUrl(fbData.valor.trim());
      }

      const hoy = new Date().toISOString().slice(0, 10);
      const { data: ev } = await supabase
        .from('events')
        .select('id,titulo,lugar,dia,mes,fecha,img')
        .eq('status', 'activo')
        .or(`fecha.is.null,fecha.gte.${hoy}`)
        .order('fecha', { ascending: true, nullsFirst: false })
        .order('orden', { ascending: true })
        .limit(1)
        .maybeSingle();
      setProximoEventoPreview(ev || null);
    } catch {}
  };

  const handleGuardarFacebookUrl = async () => {
    setGuardandoFb(true);
    setFbGuardado(false);
    try {
      const { error } = await supabase.from('site_settings').upsert({
        clave: 'facebook_post_urls',
        valor: facebookPageUrl.trim(),
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      await revalidarCatalogo();
      setFbGuardado(true);
      setTimeout(() => setFbGuardado(false), 3000);
    } catch (err: any) {
      alert('Error guardando URL de Facebook: ' + err.message);
    } finally {
      setGuardandoFb(false);
    }
  };

  const handleToggleAutoEvento = async () => {
    const nuevo = !autoEventoActivo;
    setAutoEventoActivo(nuevo);
    setGuardandoAutoEvento(true);
    try {
      const { error } = await supabase.from('site_settings').upsert({
        clave: 'banner_inicio_proximo_evento',
        valor: nuevo ? 'true' : 'false',
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      await revalidarCatalogo();
    } catch (err: any) {
      alert('Error guardando configuración de evento automático: ' + err.message);
      setAutoEventoActivo(!nuevo);
    } finally {
      setGuardandoAutoEvento(false);
    }
  };

  const fetchEventosProximos = async () => {
    setCargandoEventos(true);
    const hoy = new Date().toISOString().slice(0, 10);
    const { data, error } = await supabase
      .from('events')
      .select('id,titulo,categoria,descripcion,lugar,dia,mes,fecha,img,link_entradas')
      .eq('status', 'activo')
      .or(`fecha.is.null,fecha.gte.${hoy}`)
      .order('fecha', { ascending: true, nullsFirst: false })
      .order('orden', { ascending: true })
      .limit(8);
    setCargandoEventos(false);
    if (!error && data) {
      setEventosDisponibles(data);
    }
  };

  const handleVincularEvento = async (ev: any, modo: 'directo' | 'editar') => {
    const tag = `Próximo Evento · ${ev.dia || ''} ${ev.mes || ''}`.trim();
    const titulo1 = ev.titulo || 'Evento en Pucallpa';
    const titulo2 = ev.lugar ? `en ${ev.lugar}` : '';
    const desc = ev.descripcion
      ? (ev.descripcion.length > 80 ? ev.descripcion.slice(0, 77) + '...' : ev.descripcion)
      : 'Entradas y detalles en la agenda de eventos de Pucallpa';
    const link = '/eventos';
    const imgUrl = ev.img || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&q=80';

    if (modo === 'editar') {
      setEditingMarketBannerId('new');
      setMarketBannerForm({
        tag: tag.length > 3 ? tag : 'Próximo Evento',
        title1: titulo1,
        title2: titulo2,
        sub: desc,
        link: link,
        active: true,
        showText: true,
      });
      setMarketBannerImageFile(null);
      setMarketBannerImagePreview(imgUrl);
      setModalEventosAbierto(false);
      return;
    }

    // Modo directo: agregar a la lista local (se guarda al presionar Guardar Cambios)
    const nuevoBanner = {
      id: 'temp-' + Date.now(),
      image: imgUrl,
      tag: tag.length > 3 ? tag : 'Próximo Evento',
      title1: titulo1,
      title2: titulo2 || null,
      sub: desc,
      link: link,
      active: true,
      show_text: true,
      sort_order: 1,
      page: bannerPageTab,
    };
    setMarketBanners(prev => {
      const otros = prev.filter(b => (b.page || 'market') !== bannerPageTab);
      const estaPestaña = [nuevoBanner, ...prev.filter(b => (b.page || 'market') === bannerPageTab)];
      return [...otros, ...estaPestaña.map((item, idx) => ({ ...item, sort_order: idx + 1 }))];
    });
    setHayCambios(true);
    setGuardadoExito(false);
    setModalEventosAbierto(false);
  };

  // ── Modal y notas para vincular notas de la Revista como Banner ──
  const [modalRevistaAbierto, setModalRevistaAbierto] = useState(false);
  const [notasRevistaDisponibles, setNotasRevistaDisponibles] = useState<any[]>([]);
  const [cargandoRevista, setCargandoRevista] = useState(false);

  const fetchNotasRevistaModal = async () => {
    setCargandoRevista(true);
    try {
      const res = await fetch('/api/revista');
      const data = await res.json();
      const items = Array.isArray(data) ? data : (data?.notas || []);
      setNotasRevistaDisponibles(items);
    } catch (e) {
      console.error('Error cargando notas de revista:', e);
    } finally {
      setCargandoRevista(false);
    }
  };

  const handleVincularNota = (nota: any, modo: 'directo' | 'editar') => {
    const tag = nota.kicker ? `Revista · ${nota.kicker}` : 'Revista';
    const titulo1 = nota.titulo || '';
    const desc = nota.descripcion
      ? (nota.descripcion.length > 90 ? nota.descripcion.slice(0, 87) + '...' : nota.descripcion)
      : '';
    const link = `/revista/${nota.slug}`;
    const imgUrl = nota.img || 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&q=80';

    if (modo === 'editar') {
      setEditingMarketBannerId('new');
      setMarketBannerForm({
        tag: tag,
        title1: titulo1,
        title2: '',
        sub: desc,
        link: link,
        active: true,
        showText: true,
      });
      setMarketBannerImageFile(null);
      setMarketBannerImagePreview(imgUrl);
      setModalRevistaAbierto(false);
      return;
    }

    const nuevoBanner = {
      id: 'temp-' + Date.now(),
      image: imgUrl,
      tag: tag,
      title1: titulo1,
      title2: null,
      sub: desc,
      link: link,
      active: true,
      show_text: true,
      sort_order: 1,
      page: bannerPageTab,
    };
    setMarketBanners(prev => {
      const otros = prev.filter(b => (b.page || 'market') !== bannerPageTab);
      const estaPestaña = [nuevoBanner, ...prev.filter(b => (b.page || 'market') === bannerPageTab)];
      return [...otros, ...estaPestaña.map((item, idx) => ({ ...item, sort_order: idx + 1 }))];
    });
    setHayCambios(true);
    setGuardadoExito(false);
    setModalRevistaAbierto(false);
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index.toString());
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }
    handleMoveBanner(draggedIndex, targetIndex);
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const [editingMarketBannerId, setEditingMarketBannerId] = useState<string | 'new' | null>(null);
  const [marketBannerForm, setMarketBannerForm] = useState({ tag: '', title1: '', title2: '', sub: '', link: '', active: true, showText: true });
  const [marketBannerImageFile, setMarketBannerImageFile] = useState<File | null>(null);
  const [marketBannerImagePreview, setMarketBannerImagePreview] = useState<string | null>(null);
  const [isSavingMarketBanner, setIsSavingMarketBanner] = useState(false);

  const fetchMarketBanners = async () => {
    setIsLoadingMarketBanners(true);
    const { data, error } = await supabase.from('market_banners').select('*').order('sort_order', { ascending: true });
    setIsLoadingMarketBanners(false);
    if (error) { console.error('Error cargando banners:', error); return; }
    setMarketBanners(data || []);
  };

  React.useEffect(() => { fetchMarketBanners(); fetchBannerStyles(); fetchProductosBanners(); fetchAutoEventoSetting(); fetchHomeMarketConfig(); fetchRevistaLogo(); fetchCatalogForPreview(); }, []);

  const handleOpenNewMarketBanner = () => {
    setEditingMarketBannerId('new');
    setMarketBannerForm({ tag: '', title1: '', title2: '', sub: '', link: '', active: true, showText: true });
    setMarketBannerImageFile(null);
    setMarketBannerImagePreview(null);
  };

  const handleOpenEditMarketBanner = (b: any) => {
    setEditingMarketBannerId(b.id);
    setMarketBannerForm({ tag: b.tag || '', title1: b.title1 || '', title2: b.title2 || '', sub: b.sub || '', link: b.link || '', active: b.active !== false, showText: b.show_text !== false });
    setMarketBannerImageFile(null);
    setMarketBannerImagePreview(b.image || null);
  };

  const handleSaveMarketBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const isNew = editingMarketBannerId === 'new';
    const current = !isNew ? marketBanners.find(b => b.id === editingMarketBannerId) : null;
    if (!marketBannerImageFile && !current?.image) { alert('Falta la imagen del banner.'); return; }
    setIsSavingMarketBanner(true);
    try {
      let imageUrl = current?.image || '';
      if (marketBannerImageFile) {
        imageUrl = await uploadFile(marketBannerImageFile, 'store-assets/market-banners');
      }
      const bannerData = {
        image: imageUrl,
        tag: marketBannerForm.tag || null,
        title1: marketBannerForm.title1.trim(),
        title2: marketBannerForm.title2 || null,
        sub: marketBannerForm.sub || null,
        link: marketBannerForm.link || null,
        active: marketBannerForm.active,
        show_text: marketBannerForm.showText,
        page: bannerPageTab,
      };

      if (isNew) {
        const nuevo = {
          id: 'temp-' + Date.now(),
          ...bannerData,
          sort_order: visibleMarketBanners.length + 1,
        };
        setMarketBanners(prev => [...prev, nuevo]);
      } else {
        setMarketBanners(prev => prev.map(b => b.id === editingMarketBannerId ? { ...b, ...bannerData } : b));
      }

      setEditingMarketBannerId(null);
      setHayCambios(true);
      setGuardadoExito(false);
    } catch (err: any) {
      alert('No se pudo procesar el banner: ' + err.message);
    } finally {
      setIsSavingMarketBanner(false);
    }
  };

  const handleDeleteMarketBanner = (id: string) => {
    if (!confirm('¿Eliminar este banner? (Haz clic en Guardar Cambios para confirmar)')) return;
    setMarketBanners(prev => prev.filter(b => b.id !== id));
    if (!id.startsWith('temp-')) {
      setBannersEliminados(prev => [...prev, id]);
    }
    setHayCambios(true);
    setGuardadoExito(false);
  };


  if (!esSuperadmin) return null;

  return (
    <div className="min-h-screen bg-[#f9f9ff] flex">
      <SuperadminSidebarNav />

      <div className="flex-1 min-w-0 bg-[#f9f9ff] text-[#191b23] flex flex-col">
        <SuperadminSubheader title="Banners de portada" icon="view_carousel" />
        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 w-full flex-1 flex flex-col gap-6">
          <div className="space-y-6 animate-fade-in">
            {/* Configuración de últimas publicaciones de Facebook (Inicio y Revista) */}
            <div className="bg-white rounded-md border border-[#c2c6d6] p-5 shadow-sm flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex-1 min-w-0">
                <h2 className="text-sm font-bold text-[#191b23]">Publicaciones de Facebook (Inicio y Revista)</h2>
                <p className="text-[11px] text-[#424754] mt-0.5 mb-2">
                  Pega los enlaces de las publicaciones de Facebook que quieres mostrar (uno por línea). Déjalo vacío para ocultarlo.
                </p>
                <textarea
                  rows={3}
                  value={facebookPageUrl}
                  onChange={(e) => setFacebookPageUrl(e.target.value)}
                  placeholder={"https://www.facebook.com/Delaselvaa/posts/...\nhttps://www.facebook.com/Delaselvaa/posts/..."}
                  className="w-full px-3 py-2 text-xs rounded-md border border-[#c2c6d6] bg-[#f9f9ff] text-[#191b23] focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {fbGuardado && (
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-md">
                    ¡Guardado!
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleGuardarFacebookUrl}
                  disabled={guardandoFb}
                  className="px-4 py-2 rounded-md bg-[#1877F2] hover:bg-[#166fe5] text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {guardandoFb ? 'Guardando...' : 'Guardar URL'}
                </button>
              </div>
            </div>

            {/* Banners de los carruseles de portada — no son de una tienda puntual, son del sitio entero */}
            <div className="bg-white rounded-md border border-[#c2c6d6] overflow-hidden shadow-sm">
              <div className="p-5 border-b border-[#c2c6d6] flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#191b23]">Banners de Portada</h2>
                  <p className="text-[11px] text-[#424754] mt-0.5">Los carruseles de /market y del Inicio — son del sitio entero, no de una tienda.</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    {guardadoExito && (
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-md flex items-center gap-1.5 animate-fade-in">
                        <span className="material-symbols-outlined text-[16px]">check_circle</span>
                        ¡Guardado!
                      </span>
                    )}
                    {bannerPageTab !== 'productos' && (
                      <button
                        type="button"
                        onClick={handleGuardarCambios}
                        disabled={guardandoTodo || (!hayCambios && !guardadoExito)}
                        className={`px-3.5 py-2 rounded-md font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer ${
                          guardandoTodo
                            ? 'bg-slate-400 text-white cursor-wait'
                            : hayCambios
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white ring-2 ring-emerald-400 ring-offset-1 shadow-md'
                            : guardadoExito
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-60'
                        }`}
                        title="Guarda todos los cambios de esta sección en una sola operación"
                      >
                        <span className={`material-symbols-outlined text-[16px] ${guardandoTodo ? 'animate-spin' : ''}`}>
                          {guardandoTodo ? 'refresh' : guardadoExito ? 'check' : 'save'}
                        </span>
                        {guardandoTodo ? 'Guardando...' : guardadoExito ? '¡Guardado!' : hayCambios ? 'Guardar Cambios' : 'Guardar Cambios'}
                      </button>
                    )}
                    {(bannerPageTab === 'home' || bannerPageTab === 'market' || bannerPageTab === 'negocios' || bannerPageTab === 'trabajos') && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            fetchEventosProximos();
                            setModalEventosAbierto(true);
                          }}
                          className="px-3 py-2 bg-emerald-600 text-white rounded-md font-bold text-xs hover:bg-emerald-700 transition-colors flex items-center gap-1.5 shrink-0 shadow-xs cursor-pointer"
                          title="Seleccionar un evento de la agenda de Pucallpa y ponerlo en este carrusel"
                        >
                          <span className="material-symbols-outlined text-[16px]">celebration</span>
                          Vincular Evento
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            fetchNotasRevistaModal();
                            setModalRevistaAbierto(true);
                          }}
                          className="px-3 py-2 bg-amber-600 text-white rounded-md font-bold text-xs hover:bg-amber-700 transition-colors flex items-center gap-1.5 shrink-0 shadow-xs cursor-pointer"
                          title="Seleccionar un artículo de la Revista y ponerlo en este carrusel"
                        >
                          <span className="material-symbols-outlined text-[16px]">menu_book</span>
                          Vincular Revista
                        </button>
                        <button
                          type="button"
                          onClick={handleOpenNewMarketBanner}
                          className="px-3 py-2 bg-[#0058be] text-white rounded-md font-bold text-xs hover:bg-[#004395] transition-colors flex items-center gap-1.5 shrink-0 shadow-xs cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">add</span>
                          Nuevo Banner
                        </button>
                      </>
                    )}
                  </div>
              </div>

              <div className="px-5 pt-3 flex items-center justify-between flex-wrap gap-2">
                <div className="flex gap-1.5 flex-wrap">
                  {([['home', 'Inicio (Banners)'], ['lo_que_se_pide', '«Lo que se pide» (Inicio)'], ['market', 'Market'], ['negocios', 'Foto de /negocios'], ['trabajos', 'Trabajos (/trabajos)'], ['productos', 'Productos (/productos)'], ['logos', 'De la Selva']] as const).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => { setBannerPageTab(id); setHayCambios(false); setGuardadoExito(false); }}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${bannerPageTab === id ? 'bg-[#0058be] text-white' : 'bg-[#f2f3fd] text-[#545f73] hover:bg-[#e6e7f2]'
                        }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {bannerPageTab !== 'productos' && bannerPageTab !== 'lo_que_se_pide' && bannerPageTab !== 'logos' && (
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-[#727785] uppercase tracking-wide">Estilo del carrusel:</span>
                    <div className="flex gap-1 bg-[#f2f3fd] p-0.5 rounded-full">
                      {([['center', 'Centrado'], ['bottom', 'Abajo']] as const).map(([id, label]) => (
                        <button
                          key={id}
                          onClick={() => handleSetBannerStyle(id)}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${(bannerStyles[bannerPageTab] || 'center') === id ? 'bg-white text-[#0058be] shadow-sm' : 'text-[#727785] hover:text-[#424754]'
                            }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {bannerPageTab === 'logos' ? (
                <div className="px-5 pb-2 pt-1 border-b border-[#ecedf7]">
                  <p className="text-[11px] text-[#424754] font-medium">
                    Personaliza el logo de cabecera y el banner de fondo de <b>De la Selva</b> en <a href="/revista" target="_blank" className="text-[#0058be] underline font-bold">/revista</a> y sus artículos.
                  </p>
                </div>
              ) : bannerPageTab !== 'productos' && bannerPageTab !== 'lo_que_se_pide' ? (
                <p className="px-5 pb-1 text-[10px] text-[#727785] font-semibold">
                  Afecta a TODOS los banners de {{ market: '/market', home: 'el Inicio', negocios: 'la portada de /negocios (se usa la primera foto activa)', trabajos: 'el banner entre empleos en /trabajos' }[bannerPageTab]}, no solo al que estés editando.
                </p>
              ) : bannerPageTab === 'productos' ? (
                <div className="px-5 pb-2 pt-1 flex items-center justify-between gap-2 flex-wrap border-b border-[#ecedf7]">
                  <p className="text-[11px] text-[#424754] font-medium">
                    Portadas de las tarjetas de <a href="/productos" target="_blank" className="text-[#0058be] underline font-bold">/productos</a>. Sube una imagen (16:9) o pega un enlace para personalizar cada solución.
                  </p>
                  {mensajeProducto && (
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-0.5 rounded-full animate-fade-in">
                      {mensajeProducto}
                    </span>
                  )}
                </div>
              ) : null}

              <div className="p-4">
                {bannerPageTab === 'logos' ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 animate-fade-in">
                    {/* 1. Logo de cabecera */}
                    <div className="bg-white rounded-xl border border-[#c2c6d6] p-5 space-y-4 shadow-xs flex flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-sm text-[#191b23]">Logo de la Revista «De la Selva»</h3>
                          <p className="text-xs text-[#545f73] mt-0.5">
                            Sale arriba a la izquierda en /revista y en los artículos. Recomendado: cuadrado (128×128 px).
                          </p>
                        </div>
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded shrink-0 ${revistaLogo.trim() ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                          {revistaLogo.trim() ? 'Personalizado' : 'Por defecto'}
                        </span>
                      </div>

                      <div className="rounded-xl bg-[#f8f9fa] border border-[#e6e7f2] p-3">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#727785] mb-2">
                          Vista previa en cabecera móvil
                        </span>
                        <div className="bg-white rounded-xl border border-[#e6e7f2] px-3 py-2 flex items-center justify-between shadow-2xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={revistaLogo.trim() || '/logo-mark.svg'}
                              alt="Vista previa logo De la Selva"
                              className={`${revistaLogo.trim() ? 'w-10 h-10' : 'w-8 h-8'} object-contain rounded-lg shrink-0`}
                            />
                            <span className="font-bold text-sm text-[#191b23]">De la Selva</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[#727785]">
                            <span className="material-symbols-outlined text-[16px]">shopping_cart</span>
                            <span className="material-symbols-outlined text-[16px]">notifications</span>
                            <span className="material-symbols-outlined text-[16px]">person</span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2 mt-auto">
                        <label className="text-[10px] font-extrabold text-[#424754] uppercase tracking-wider block">
                          Subir archivo o pegar URL del logo:
                        </label>
                        <ImageUploadInput
                          value={revistaLogo}
                          onChange={(url) => {
                            setRevistaLogo(url);
                            setHayCambios(true);
                            setGuardadoExito(false);
                          }}
                          placeholder="URL del logo de De la Selva o sube un archivo..."
                        />
                        {revistaLogo.trim() && (
                          <button
                            type="button"
                            onClick={() => {
                              setRevistaLogo('');
                              setHayCambios(true);
                              setGuardadoExito(false);
                            }}
                            className="text-[11px] font-semibold text-red-600 hover:text-red-800"
                          >
                            Usar ícono de Boga por defecto
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 2. Banner editorial de fondo */}
                    <div className="bg-white rounded-xl border border-[#c2c6d6] p-5 space-y-4 shadow-xs flex flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-sm text-[#191b23]">Banner de portada «De la Selva»</h3>
                          <p className="text-xs text-[#545f73] mt-0.5">
                            Imagen de fondo del encabezado editorial (mantiene el mismo tamaño y distribución actual).
                          </p>
                        </div>
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded shrink-0 ${revistaBanner.trim() ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                          {revistaBanner.trim() ? 'Personalizado' : 'Por defecto'}
                        </span>
                      </div>

                      <div className="rounded-xl overflow-hidden border border-[#e6e7f2] relative text-white" style={{ background: 'radial-gradient(circle at 85% 20%, #15663b 0%, #0b4d2c 55%, #072f1b 100%)' }}>
                        {revistaBanner.trim() && (
                          <>
                            <img src={revistaBanner.trim()} alt="" className="absolute inset-0 w-full h-full object-cover" />
                            <div className="absolute inset-0" style={{ background: 'linear-gradient(95deg, rgba(7,47,27,0.88) 0%, rgba(11,77,44,0.68) 55%, rgba(0,0,0,0.35) 100%)' }} />
                          </>
                        )}
                        <div className="h-1 bg-[#e0a72e] relative z-10" />
                        <div className="relative z-10 p-4 flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[8px] font-extrabold uppercase tracking-[0.38em] text-white/75">BogaHub · Revista</p>
                            <p className="font-black text-2xl tracking-tight leading-none mt-1">
                              De la <span className="text-[#f4d978]">Selva</span>
                            </p>
                          </div>
                          <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-white/15 border border-white/20">
                            2026
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2 mt-auto">
                        <label className="text-[10px] font-extrabold text-[#424754] uppercase tracking-wider block">
                          Subir archivo o pegar URL del banner:
                        </label>
                        <ImageUploadInput
                          value={revistaBanner}
                          onChange={(url) => {
                            setRevistaBanner(url);
                            setHayCambios(true);
                            setGuardadoExito(false);
                          }}
                          placeholder="URL del banner de De la Selva o sube un archivo..."
                        />
                        {revistaBanner.trim() && (
                          <button
                            type="button"
                            onClick={() => {
                              setRevistaBanner('');
                              setHayCambios(true);
                              setGuardadoExito(false);
                            }}
                            className="text-[11px] font-semibold text-red-600 hover:text-red-800"
                          >
                            Usar fondo verde por defecto
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="lg:col-span-2 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={handleGuardarCambios}
                        disabled={guardandoTodo || !hayCambios}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span className="material-symbols-outlined text-[16px]">save</span>
                        {guardandoTodo ? 'Guardando...' : 'Guardar cambios'}
                      </button>
                    </div>
                  </div>
                ) : bannerPageTab === 'lo_que_se_pide' ? (
                  <div className="space-y-6 animate-fade-in">
                    {/* Tarjeta Explicativa */}
                    <div className="bg-[#f2f3fd]/60 border border-[#c2c6d6] rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="w-10 h-10 rounded-xl bg-[#0058be] text-white flex items-center justify-center shrink-0 shadow-xs">
                          <span className="material-symbols-outlined text-[22px]">storefront</span>
                        </span>
                        <div>
                          <h3 className="font-bold text-sm text-[#191b23]">
                            Fila «Lo que se pide en Market» (Inicio)
                          </h3>
                          <p className="text-xs text-[#545f73] mt-0.5">
                            Esta fila aparece en la pantalla de Inicio (<b>/</b>) mostrando productos destacados de comercios locales. Puedes dar favoritismo a una tienda para que sus productos aparezcan <b>primero</b>, o activar/desactivar tiendas y productos específicos.
                          </p>
                        </div>
                      </div>
                      {hayCambios && (
                        <button
                          type="button"
                          onClick={handleGuardarCambios}
                          disabled={guardandoTodo}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-colors shadow-sm shrink-0 flex items-center gap-1.5 cursor-pointer ring-2 ring-emerald-400"
                        >
                          <span className="material-symbols-outlined text-[16px]">save</span>
                          {guardandoTodo ? 'Guardando...' : 'Guardar Cambios'}
                        </button>
                      )}
                    </div>

                    {/* 1. Tiendas con Favoritismo / Prioritarias */}
                    <div className="bg-white rounded-xl border border-[#c2c6d6] p-4 sm:p-5 shadow-xs space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <h4 className="font-bold text-xs uppercase tracking-wider text-[#191b23] flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-amber-500 text-[18px]">star</span>
                            Tiendas con Favoritismo (Sus productos salen primero)
                          </h4>
                          <p className="text-[11px] text-[#727785] mt-0.5">
                            Las tiendas añadidas aquí encabezan la fila de productos del Inicio. Delva está configurada con prioridad por defecto.
                          </p>
                        </div>

                        {/* Añadir otra tienda a favoritas */}
                        <div className="flex items-center gap-2">
                          <select
                            value={tiendaSeleccionadaPrioridad}
                            onChange={(e) => setTiendaSeleccionadaPrioridad(e.target.value)}
                            className="text-xs border border-[#c2c6d6] rounded-lg px-2.5 py-1.5 bg-white text-[#191b23] font-semibold outline-none focus:border-[#0058be]"
                          >
                            <option value="">Seleccionar tienda para dar favoritismo...</option>
                            {storeList
                              .filter((s) => !(homeMarketConfig.tiendasPrioritarias || []).includes(s.slug))
                              .map((s) => (
                                <option key={s.slug} value={s.slug}>
                                  {s.name} (/{s.slug})
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              if (!tiendaSeleccionadaPrioridad) return;
                              setHomeMarketConfig((prev) => ({
                                ...prev,
                                tiendasPrioritarias: [...(prev.tiendasPrioritarias || []), tiendaSeleccionadaPrioridad],
                              }));
                              setTiendaSeleccionadaPrioridad('');
                              setHayCambios(true);
                              setGuardadoExito(false);
                            }}
                            disabled={!tiendaSeleccionadaPrioridad}
                            className="px-3 py-1.5 bg-[#0058be] hover:bg-[#004395] text-white font-bold text-xs rounded-lg transition-colors disabled:opacity-40 cursor-pointer flex items-center gap-1"
                          >
                            <span className="material-symbols-outlined text-[15px]">add</span>
                            Dar Prioridad
                          </button>
                        </div>
                      </div>

                      {/* Lista de chips prioritarios */}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {(homeMarketConfig.tiendasPrioritarias || []).length === 0 ? (
                          <p className="text-xs text-[#727785] italic">No hay tiendas con favoritismo fijadas. Se repartirán de forma equitativa.</p>
                        ) : (
                          (homeMarketConfig.tiendasPrioritarias || []).map((slug, idx) => {
                            const st = storeList.find((s) => s.slug === slug);
                            return (
                              <span
                                key={slug}
                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold shadow-2xs"
                              >
                                <span className="flex items-center gap-1">
                                  <span className="material-symbols-outlined text-[16px] text-amber-500">star</span>
                                  <span>#{idx + 1} {st ? st.name : slug}</span>
                                  <span className="text-[10px] text-amber-700/80 font-mono font-normal">({slug})</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHomeMarketConfig((prev) => ({
                                      ...prev,
                                      tiendasPrioritarias: (prev.tiendasPrioritarias || []).filter((s) => s !== slug),
                                    }));
                                    setHayCambios(true);
                                    setGuardadoExito(false);
                                  }}
                                  className="w-4 h-4 rounded-full hover:bg-amber-200 flex items-center justify-center text-amber-800 cursor-pointer"
                                  title="Quitar favoritismo"
                                >
                                  <span className="material-symbols-outlined text-[14px]">close</span>
                                </button>
                              </span>
                            );
                          })
                        )}
                      </div>
                    </div>

                    {/* 2. Vista Previa en Vivo de la Fila del Inicio */}
                    <div className="bg-white rounded-xl border border-[#c2c6d6] p-4 sm:p-5 shadow-xs space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <h4 className="font-bold text-xs uppercase tracking-wider text-[#191b23] flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[#0058be] text-[18px]">preview</span>
                            Vista Previa en Vivo de la Fila (Orden exacto en el Inicio)
                          </h4>
                          <p className="text-[11px] text-[#727785] mt-0.5">
                            Así se verá exactamente el carrusel de «Lo que se pide en Market». Puedes ocultar productos específicos haciendo clic en el icono.
                          </p>
                        </div>
                        {(homeMarketConfig.productosOcultos || []).length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setHomeMarketConfig((prev) => ({ ...prev, productosOcultos: [] }));
                              setHayCambios(true);
                              setGuardadoExito(false);
                            }}
                            className="text-xs text-[#0058be] font-bold hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">undo</span>
                            Restaurar {homeMarketConfig.productosOcultos?.length} producto(s) oculto(s)
                          </button>
                        )}
                      </div>

                      {/* Tira de productos preview */}
                      {(() => {
                        const { productos: previewProds } = armarCatalogoHome(storeList, allCatalogProducts, homeMarketConfig);
                        if (previewProds.length === 0) {
                          return (
                            <p className="text-xs text-[#727785] italic py-4 text-center">
                              No hay productos visibles con la configuración actual. Revisa las tiendas desactivadas.
                            </p>
                          );
                        }
                        return (
                          <div className="flex gap-3 overflow-x-auto pb-2 pt-1">
                            {previewProds.map((p, pIdx) => {
                              const isFromFav = (homeMarketConfig.tiendasPrioritarias || []).includes(p.storeSlug);
                              return (
                                <div
                                  key={p.id + '-' + pIdx}
                                  className="w-[140px] shrink-0 bg-white border border-[#c2c6d6] rounded-xl overflow-hidden shadow-2xs flex flex-col relative group"
                                >
                                  {isFromFav && (
                                    <span className="absolute top-1.5 left-1.5 z-10 bg-amber-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded shadow flex items-center gap-0.5">
                                      <span className="material-symbols-outlined text-[10px]">star</span>
                                      FAVORITA
                                    </span>
                                  )}
                                  <div className="aspect-square bg-[#f2f3fd] overflow-hidden relative">
                                    <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setHomeMarketConfig((prev) => ({
                                          ...prev,
                                          productosOcultos: [...(prev.productosOcultos || []), p.id],
                                        }));
                                        setHayCambios(true);
                                        setGuardadoExito(false);
                                      }}
                                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-black/60 hover:bg-red-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow"
                                      title="Ocultar este producto específico de la fila del Inicio"
                                    >
                                      <span className="material-symbols-outlined text-[14px]">visibility_off</span>
                                    </button>
                                  </div>
                                  <div className="p-2 flex flex-col gap-0.5 flex-1">
                                    <span className="text-[9px] font-bold text-[#727785] truncate uppercase">{p.storeName}</span>
                                    <h5 className="font-bold text-[11px] text-[#191b23] line-clamp-1 leading-tight">{p.name}</h5>
                                    <span className="text-xs font-black text-[#0058be] mt-auto">S/ {p.price.toFixed(2)}</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>

                    {/* 3. Directorio de Tiendas (Activar / Desactivar en la fila) */}
                    <div className="bg-white rounded-xl border border-[#c2c6d6] p-4 sm:p-5 shadow-xs space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <h4 className="font-bold text-xs uppercase tracking-wider text-[#191b23] flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[#0058be] text-[18px]">toggle_on</span>
                            Activar / Desactivar Tiendas en la Fila de Inicio
                          </h4>
                          <p className="text-[11px] text-[#727785] mt-0.5">
                            Si desactivas una tienda aquí, sus productos no aparecerán en la fila del Inicio, pero la tienda continuará funcionando normalmente en su enlace y en /market.
                          </p>
                        </div>
                        <input
                          type="text"
                          placeholder="Buscar tienda por nombre o slug..."
                          value={busquedaTiendaLoQueSePide}
                          onChange={(e) => setBusquedaTiendaLoQueSePide(e.target.value)}
                          className="text-xs border border-[#c2c6d6] rounded-lg px-3 py-1.5 bg-white text-[#191b23] outline-none focus:border-[#0058be] w-64"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
                        {storeList
                          .filter((s) =>
                            s.name.toLowerCase().includes(busquedaTiendaLoQueSePide.toLowerCase()) ||
                            s.slug.toLowerCase().includes(busquedaTiendaLoQueSePide.toLowerCase())
                          )
                          .map((st) => {
                            const isFav = (homeMarketConfig.tiendasPrioritarias || []).includes(st.slug);
                            const isHidden = (homeMarketConfig.tiendasOcultas || []).includes(st.slug);

                            return (
                              <div
                                key={st.slug}
                                className={`p-3 rounded-xl border flex items-center justify-between gap-2.5 transition-all ${
                                  isHidden
                                    ? 'bg-slate-50/70 border-slate-200 opacity-60 text-slate-400'
                                    : isFav
                                    ? 'bg-amber-50/50 border-amber-300'
                                    : 'bg-white border-[#ecedf7] hover:border-[#c2c6d6]'
                                }`}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-xs truncate text-[#191b23]">{st.name}</span>
                                    {isFav && (
                                      <span className="inline-flex items-center gap-0.5 text-[9px] font-black bg-amber-200 text-amber-900 px-1 py-0.2 rounded">
                                        ⭐ Favorita
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[10px] text-[#727785] truncate font-mono">/{st.slug}</p>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setHomeMarketConfig((prev) => {
                                        const list = prev.tiendasPrioritarias || [];
                                        const updated = isFav ? list.filter((s) => s !== st.slug) : [...list, st.slug];
                                        return { ...prev, tiendasPrioritarias: updated };
                                      });
                                      setHayCambios(true);
                                      setGuardadoExito(false);
                                    }}
                                    className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                                      isFav
                                        ? 'bg-amber-500 text-white border-amber-500'
                                        : 'bg-white text-slate-400 border-slate-200 hover:text-amber-500 hover:border-amber-300'
                                    }`}
                                    title={isFav ? 'Quitar favoritismo' : 'Dar favoritismo (sale primero)'}
                                  >
                                    <span className="material-symbols-outlined text-[16px]">star</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setHomeMarketConfig((prev) => {
                                        const list = prev.tiendasOcultas || [];
                                        const updated = isHidden ? list.filter((s) => s !== st.slug) : [...list, st.slug];
                                        return { ...prev, tiendasOcultas: updated };
                                      });
                                      setHayCambios(true);
                                      setGuardadoExito(false);
                                    }}
                                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer flex items-center gap-1 ${
                                      isHidden
                                        ? 'bg-slate-200 text-slate-700 border-slate-300 hover:bg-slate-300'
                                        : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                    }`}
                                    title={isHidden ? 'Activar en Inicio' : 'Ocultar de Inicio'}
                                  >
                                    <span className="material-symbols-outlined text-[13px]">
                                      {isHidden ? 'visibility_off' : 'visibility'}
                                    </span>
                                    <span>{isHidden ? 'Oculta' : 'Activa'}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  </div>
                ) : bannerPageTab === 'productos' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {PRODUCTOS_MOSTRADOR.map((p) => {
                      const customUrl = productosBanners[p.slug] || '';
                      const currentImg = customUrl || portadaDe(p);
                      const isSaving = guardandoProductoSlug === p.slug;

                      return (
                        <div key={p.slug} className="bg-white rounded-xl border border-[#c2c6d6] overflow-hidden flex flex-col shadow-sm">
                          <div className="relative aspect-[16/9] bg-[#e6e7f2] overflow-hidden">
                            {currentImg ? (
                              <img src={currentImg} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#727785]">
                                <span className="material-symbols-outlined text-[48px] opacity-60">{p.icon}</span>
                              </div>
                            )}
                            <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 bg-black/60 backdrop-blur-sm text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
                              <span className="material-symbols-outlined text-[13px]">{p.icon}</span>
                              {p.para}
                            </div>
                            {customUrl ? (
                              <span className="absolute top-2.5 right-2.5 text-[9px] font-extrabold uppercase bg-emerald-600 text-white px-2 py-0.5 rounded shadow">
                                Personalizado
                              </span>
                            ) : (
                              <span className="absolute top-2.5 right-2.5 text-[9px] font-extrabold uppercase bg-black/50 text-white/80 px-2 py-0.5 rounded">
                                Por defecto
                              </span>
                            )}
                          </div>

                          <div className="p-4 flex flex-col gap-2.5 flex-1">
                            <div>
                              <h4 className="font-bold text-sm text-[#191b23]">{p.titulo}</h4>
                              <p className="text-[11px] text-[#727785] line-clamp-1">{p.gancho}</p>
                            </div>

                            <div className="mt-auto pt-2 space-y-2">
                              <label className="text-[10px] font-extrabold text-[#424754] uppercase tracking-wider block">
                                Banner (recomendado 16:9):
                              </label>
                              <ImageUploadInput
                                value={customUrl}
                                onChange={(url) => handleSaveProductoBanner(p.slug, url)}
                                placeholder="URL del banner o sube un archivo..."
                              />

                              <div className="flex items-center justify-between pt-1">
                                <a
                                  href={`/productos/${p.slug}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[11px] font-bold text-[#0058be] hover:underline flex items-center gap-0.5"
                                >
                                  Ver producto
                                  <span className="material-symbols-outlined text-[13px]">open_in_new</span>
                                </a>

                                {customUrl && (
                                  <button
                                    type="button"
                                    onClick={() => handleSaveProductoBanner(p.slug, '')}
                                    disabled={isSaving}
                                    className="text-[11px] font-semibold text-red-600 hover:text-red-800 disabled:opacity-50"
                                  >
                                    Restablecer por defecto
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <>
                    {/* Formulario ahora se abre como tarjeta emergente (modal) */}

                    {isLoadingMarketBanners ? (
                      <p className="text-xs text-[#727785] italic py-3 text-center">Cargando…</p>
                    ) : visibleMarketBanners.length === 0 ? (
                      <p className="text-xs text-[#727785] italic py-3 text-center">
                        Sin banners cargados para {{ market: '/market', home: 'el Inicio', negocios: 'la portada de /negocios (se usa la primera foto activa)', trabajos: 'el banner entre empleos en /trabajos' }[bannerPageTab]} — muestra los de ejemplo por defecto.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {/* Instrucciones de arrastre */}
                        <div className="flex items-center justify-between pb-1 text-[11px] text-[#727785] px-1 flex-wrap gap-2">
                          <span className="flex items-center gap-1.5 font-bold text-[#191b23]">
                            <span className="material-symbols-outlined text-[18px] text-[#0058be]">drag_indicator</span>
                            Arrastra las filas para reordenar los banners (el #1 aparece primero)
                          </span>
                          {hayCambios && (
                            <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md flex items-center gap-1 animate-pulse">
                              <span className="material-symbols-outlined text-[14px]">info</span>
                              Tienes cambios sin guardar arriba
                            </span>
                          )}
                        </div>

                        {/* Listado con números de orden #1, #2... */}
                        <div className="space-y-2">
                          {visibleMarketBanners.map((b, idx) => {
                            const isDragging = draggedIndex === idx;
                            const isOver = dragOverIndex === idx;
                            return (
                              <div
                                key={b.id}
                                draggable
                                onDragStart={(e) => handleDragStart(e, idx)}
                                onDragOver={(e) => handleDragOver(e, idx)}
                                onDragEnd={handleDragEnd}
                                onDrop={(e) => handleDrop(e, idx)}
                                className={`flex items-center gap-2.5 sm:gap-3 p-2.5 rounded-lg border transition-all duration-150 select-none ${
                                  isDragging
                                    ? 'opacity-30 border-dashed border-[#0058be] bg-[#f2f3fd]/60 scale-[0.99]'
                                    : isOver
                                    ? 'border-2 border-[#0058be] bg-[#d8e2ff]/40 shadow-md scale-[1.005]'
                                    : 'border-[#ecedf7] hover:border-[#c2c6d6] hover:bg-slate-50/70 bg-white'
                                }`}
                              >
                                {/* Número de posición en el carrusel */}
                                <div
                                  className="w-7 h-7 rounded-md bg-[#f2f3fd] border border-[#c2c6d6] text-[#0058be] font-black text-xs flex items-center justify-center shrink-0 shadow-2xs"
                                  title={`Posición ${idx + 1} en el carrusel`}
                                >
                                  #{idx + 1}
                                </div>

                                <div
                                  className="cursor-grab active:cursor-grabbing p-1 text-[#727785] hover:text-[#0058be] shrink-0 flex items-center justify-center transition-colors"
                                  title="Arrastra para cambiar el orden"
                                >
                                  <span className="material-symbols-outlined text-[20px]">drag_indicator</span>
                                </div>
                                <img
                                  src={b.image}
                                  alt=""
                                  className="w-16 h-9 rounded-md object-cover shrink-0 bg-[#e6e7f2] pointer-events-none border border-slate-200"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-bold text-[#191b23] truncate flex items-center gap-1.5">
                                    <span>{b.title1} {b.title2}</span>
                                    {b.tag && (
                                      <span className="text-[9px] font-bold px-1.5 py-0.2 bg-[#d8e2ff] text-[#0058be] rounded">
                                        {b.tag}
                                      </span>
                                    )}
                                    {!b.active && (
                                      <span className="text-[9px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200 uppercase">
                                        Oculto
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[10px] text-[#727785] truncate">{b.sub}{b.link ? ` · → ${b.link}` : ''}</p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditMarketBanner(b)}
                                    className="material-symbols-outlined text-[18px] text-[#424754] hover:text-[#0058be] p-1.5 hover:bg-[#e6e7f2] rounded-md cursor-pointer transition-colors"
                                    title="Editar banner"
                                  >
                                    edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMarketBanner(b.id)}
                                    className="material-symbols-outlined text-[18px] text-[#424754] hover:text-red-600 p-1.5 hover:bg-red-50 rounded-md cursor-pointer transition-colors"
                                    title="Eliminar banner"
                                  >
                                    delete
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {visibleMarketBanners.length > 0 && (
                          <p className="text-[11px] text-[#727785] pt-1 text-right">
                            Total de banners en esta sección: <b>{visibleMarketBanners.length}</b>
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="border-b border-[#c2c6d6] pb-4">
              <h2 className="text-xl font-bold text-[#191b23]">Personalización de Tiendas</h2>
              <p className="text-xs text-[#424754] mt-1">Ajusta la apariencia visual, banners promocionales y contenido demostrativo de cada comercio.</p>
            </div>

            <div className="bg-white rounded-md border border-[#c2c6d6] overflow-hidden divide-y divide-[#ecedf7] shadow-sm">
              {storeList.map((store) => {
                const settings = getSettings(store.slug);
                const demoOn = isDemoVisible(store.slug);
                return (
                  <div key={store.slug} className="p-5 flex flex-col lg:flex-row gap-6 lg:items-start justify-between hover:bg-[#f2f3fd]/10 transition-colors">
                    <div className="min-w-0 lg:w-1/3">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-xs text-[#191b23]">{store.name}</span>
                        <span className="text-[9px] font-bold text-[#424754] bg-[#ecedf7] px-2 py-0.5 rounded-full border border-[#c2c6d6]">/{store.slug}</span>
                      </div>
                      <p className="text-[11px] text-[#424754] font-medium leading-relaxed">
                        Define el comportamiento de visualización del catálogo e imágenes para la tienda en su sitio independiente.
                      </p>
                    </div>

                    <div className="flex-1 flex flex-col gap-4">
                      {/* Option toggles */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-3 bg-[#f2f3fd]/35 p-4 rounded-md border border-[#c2c6d6]/60">
                        {[
                          { label: 'Productos Demo', on: demoOn, toggle: () => toggleDemoProducts(store.slug) },
                          { label: 'Fotos Productos', on: settings.showProductImages, toggle: () => updateSetting(store.slug, 'showProductImages', !settings.showProductImages) },
                          { label: 'Splash Inicial', on: settings.showSplash, toggle: () => updateSetting(store.slug, 'showSplash', !settings.showSplash) },
                          { label: 'Imagen Splash', on: settings.showHeroImage, toggle: () => updateSetting(store.slug, 'showHeroImage', !settings.showHeroImage), disabled: !settings.showSplash },
                          { label: 'Auto-Banner Cat', on: settings.useCategoryFeaturedImage, toggle: () => updateSetting(store.slug, 'useCategoryFeaturedImage', !settings.useCategoryFeaturedImage) },
                        ].map(item => (
                          <div key={item.label} className={`flex items-center justify-between gap-3 ${item.disabled ? 'opacity-40 pointer-events-none' : ''}`}>
                            <span className="text-[11px] font-bold text-[#424754]">{item.label}</span>
                            <Toggle on={item.on} onChange={item.toggle} />
                          </div>
                        ))}
                      </div>

                      {/* Manual Category Banners */}
                      {!settings.useCategoryFeaturedImage && (
                        <div className="bg-[#f2f3fd]/20 rounded-md p-4 border border-[#c2c6d6] space-y-4">
                          <div className="border-b border-[#c2c6d6] pb-2 flex justify-between items-center">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#424754]">Banners Promocionales por Sección</span>
                            <span className="text-[9px] font-bold text-[#0058be] bg-[#d8e2ff] px-2 py-0.5 rounded">Manuales</span>
                          </div>

                          {[{ href: 'all', name: 'Todas las secciones' }, ...store.categories].map(cat => (
                            <div key={cat.href} className="bg-white rounded-md p-3 border border-[#c2c6d6] space-y-2.5 shadow-sm">
                              <p className="text-[10px] font-extrabold text-[#0058be] uppercase tracking-wide">{cat.name}</p>
                              <ImageUploadInput
                                value={settings.categoryBannerUrls[cat.href] || ''}
                                onChange={(url) => updateSetting(store.slug, 'categoryBannerUrls', { ...settings.categoryBannerUrls, [cat.href]: url })}
                                placeholder="Imagen de banner (URL)..."
                              />
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <div className="sm:col-span-2">
                                  <input
                                    type="text"
                                    placeholder="Título del banner..."
                                    value={settings.categoryBannerTitles[cat.href] || ''}
                                    onChange={(e) => updateSetting(store.slug, 'categoryBannerTitles', { ...settings.categoryBannerTitles, [cat.href]: e.target.value })}
                                    className="w-full bg-[#f9f9ff] border border-[#c2c6d6] rounded-lg px-2.5 py-1.5 text-xs text-[#191b23] outline-none focus:border-[#0058be] transition-colors"
                                  />
                                </div>
                                <div>
                                  <input
                                    type="text"
                                    placeholder="Precio destacado..."
                                    value={settings.categoryBannerPrices[cat.href] || ''}
                                    onChange={(e) => updateSetting(store.slug, 'categoryBannerPrices', { ...settings.categoryBannerPrices, [cat.href]: e.target.value })}
                                    className="w-full bg-[#f9f9ff] border border-[#c2c6d6] rounded-lg px-2.5 py-1.5 text-xs text-[#191b23] outline-none focus:border-[#0058be] transition-colors"
                                  />
                                </div>
                                <div className="sm:col-span-3">
                                  <input
                                    type="text"
                                    placeholder="Descripción promocional..."
                                    value={settings.categoryBannerDescs[cat.href] || ''}
                                    onChange={(e) => updateSetting(store.slug, 'categoryBannerDescs', { ...settings.categoryBannerDescs, [cat.href]: e.target.value })}
                                    className="w-full bg-[#f9f9ff] border border-[#c2c6d6] rounded-lg px-2.5 py-1.5 text-xs text-[#191b23] outline-none focus:border-[#0058be] transition-colors"
                                  />
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Splash hero URL */}
                      <div className={`transition-opacity ${(!settings.showSplash || !settings.showHeroImage) ? 'opacity-30 pointer-events-none' : ''}`}>
                        <label className="text-[10px] font-bold uppercase tracking-wider text-[#424754] mb-1.5 block">Imagen Splash de Bienvenida</label>
                        <ImageUploadInput
                          value={settings.customHeroUrl}
                          onChange={(url) => updateSetting(store.slug, 'customHeroUrl', url)}
                          placeholder="Predeterminada del sistema (dejar en blanco)..."
                        />
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          </div>
        </main>
      </div>

      {/* Modal / Tarjeta Emergente para Crear o Editar Banner */}
      {editingMarketBannerId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-[#c2c6d6]">
            {/* Cabecera de la Tarjeta */}
            <div className="p-4 sm:p-5 border-b border-[#c2c6d6] flex items-center justify-between bg-[#f8fafc]">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-[#0058be] flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]">
                    {editingMarketBannerId === 'new' ? 'add_photo_alternate' : 'edit_document'}
                  </span>
                </span>
                <div>
                  <h3 className="font-bold text-sm text-[#191b23]">
                    {editingMarketBannerId === 'new' ? 'Nuevo Banner de Portada' : 'Editar Banner de Portada'}
                  </h3>
                  <p className="text-[11px] text-[#727785]">
                    {editingMarketBannerId === 'new'
                      ? 'Configura la foto y textos para agregar un nuevo banner'
                      : 'Modifica los datos del banner para esta sección'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingMarketBannerId(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-200 flex items-center justify-center text-[#727785] cursor-pointer transition-colors"
                title="Cerrar sin guardar"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {/* Formulario / Cuestionario en la Tarjeta */}
            <form onSubmit={handleSaveMarketBanner} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl text-[11px] text-amber-900 leading-relaxed flex items-start gap-2">
                <span className="material-symbols-outlined text-[16px] text-amber-600 shrink-0 mt-0.5">info</span>
                <span>
                  <b>Consejo:</b> Si tu imagen ya tiene el texto dibujado (diseñado en Canva), deja los títulos y subtítulos vacíos para no tapar tu diseño.
                </span>
              </div>

              {/* Imagen del Banner */}
              <div>
                <label className="block text-[11px] font-bold text-[#424754] uppercase tracking-wider mb-1.5">
                  Imagen del Banner (Recomendado 16:9):
                </label>
                <div className="flex gap-3 items-center">
                  <label className="relative aspect-video w-36 rounded-xl border-2 border-dashed border-[#c2c6d6] hover:border-[#0058be] bg-[#f8fafc] flex flex-col items-center justify-center cursor-pointer overflow-hidden transition-all group shrink-0">
                    {marketBannerImagePreview ? (
                      <>
                        <img src={marketBannerImagePreview} alt="" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-bold gap-1">
                          <span className="material-symbols-outlined text-[16px]">change_circle</span>
                          Cambiar
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-[#727785] p-2 text-center">
                        <span className="material-symbols-outlined text-[24px]">add_a_photo</span>
                        <span className="text-[10px] font-bold">Subir foto</span>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setMarketBannerImageFile(file);
                        setMarketBannerImagePreview(URL.createObjectURL(file));
                      }}
                    />
                  </label>
                  <div className="flex-1 text-[11px] text-[#727785] space-y-1">
                    <p className="font-semibold text-[#191b23]">Selecciona una foto desde tu computadora o celular.</p>
                    <p className="text-[10px]">Formatos aceptados: JPG, PNG, WebP.</p>
                  </div>
                </div>
              </div>

              {/* Tag y Títulos */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#424754] mb-1">
                    Etiqueta / Tag (opcional):
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Promo Exclusiva, Revista · Cultura, Servicios..."
                    value={marketBannerForm.tag}
                    onChange={(e) => setMarketBannerForm(prev => ({ ...prev, tag: e.target.value }))}
                    className="w-full bg-white border border-[#c2c6d6] focus:border-[#0058be] rounded-lg px-3 py-2 text-xs font-bold text-[#191b23] outline-none transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-[#424754] mb-1">
                      Título línea 1 (opcional):
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: 2X1 EN, Startup ucayalina..."
                      value={marketBannerForm.title1}
                      onChange={(e) => setMarketBannerForm(prev => ({ ...prev, title1: e.target.value }))}
                      className="w-full bg-white border border-[#c2c6d6] focus:border-[#0058be] rounded-lg px-3 py-2 text-xs font-bold text-[#191b23] outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#424754] mb-1">
                      Título línea 2 (opcional):
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: HAMBURGUESAS, Pucallpa..."
                      value={marketBannerForm.title2}
                      onChange={(e) => setMarketBannerForm(prev => ({ ...prev, title2: e.target.value }))}
                      className="w-full bg-white border border-[#c2c6d6] focus:border-[#0058be] rounded-lg px-3 py-2 text-xs font-bold text-[#191b23] outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#424754] mb-1">
                    Descripción corta o subtítulo:
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Solo por hoy en locales seleccionados..."
                    value={marketBannerForm.sub}
                    onChange={(e) => setMarketBannerForm(prev => ({ ...prev, sub: e.target.value }))}
                    className="w-full bg-white border border-[#c2c6d6] focus:border-[#0058be] rounded-lg px-3 py-2 text-xs font-medium text-[#191b23] outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#424754] mb-1">
                    Enlace de destino al hacer clic:
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: /eventos, /revista/..., https://..."
                    value={marketBannerForm.link}
                    onChange={(e) => setMarketBannerForm(prev => ({ ...prev, link: e.target.value }))}
                    className="w-full bg-white border border-[#c2c6d6] focus:border-[#0058be] rounded-lg px-3 py-2 text-xs font-medium text-[#191b23] outline-none transition-colors font-mono"
                  />
                </div>
              </div>

              {/* Opciones booleanas */}
              <div className="pt-2 border-t border-[#ecedf7] flex flex-col sm:flex-row gap-4">
                <label className="flex items-center gap-2 text-xs font-bold text-[#424754] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={marketBannerForm.active}
                    onChange={(e) => setMarketBannerForm(prev => ({ ...prev, active: e.target.checked }))}
                    className="w-4 h-4 accent-[#0058be] rounded"
                  />
                  <span>Visible en {bannerPageTab === 'home' ? 'el Inicio' : bannerPageTab}</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-[#424754] cursor-pointer" title="Desmarca si la imagen ya tiene textos dibujados">
                  <input
                    type="checkbox"
                    checked={marketBannerForm.showText}
                    onChange={(e) => setMarketBannerForm(prev => ({ ...prev, showText: e.target.checked }))}
                    className="w-4 h-4 accent-[#0058be] rounded"
                  />
                  <span>Mostrar texto encima de la foto</span>
                </label>
              </div>

              {/* Pie de la Tarjeta */}
              <div className="pt-4 border-t border-[#c2c6d6] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setEditingMarketBannerId(null)}
                  className="px-4 py-2 border border-[#c2c6d6] rounded-lg font-bold text-xs text-[#424754] hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingMarketBanner}
                  className="px-5 py-2 bg-[#0058be] hover:bg-[#004395] text-white rounded-lg font-bold text-xs transition-colors shadow-sm cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isSavingMarketBanner ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Guardando foto…</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[16px]">check</span>
                      <span>Listo (Aplicar a lista)</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal para Vincular Notas de Revista como Banner */}
      {modalRevistaAbierto && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden border border-[#c2c6d6]">
            <div className="p-4 border-b border-[#c2c6d6] flex items-center justify-between bg-[#f8fafc]">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-amber-600 text-xl">menu_book</span>
                <div>
                  <h3 className="font-bold text-sm text-[#191b23]">Vincular Artículo de Revista ({bannerPageTab === 'home' ? 'Inicio' : bannerPageTab})</h3>
                  <p className="text-[11px] text-[#727785]">Selecciona un artículo de la revista para mostrarlo como banner en la portada</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalRevistaAbierto(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-200 flex items-center justify-center text-[#727785] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2 flex-1">
              {cargandoRevista ? (
                <div className="py-8 text-center text-xs text-[#727785] flex flex-col items-center gap-2">
                  <div className="w-6 h-6 border-2 border-amber-600 border-t-transparent rounded-full animate-spin"></div>
                  <span>Cargando notas de la revista…</span>
                </div>
              ) : notasRevistaDisponibles.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#727785]">
                  <p>No se encontraron artículos en la revista.</p>
                </div>
              ) : (
                notasRevistaDisponibles.map((nota) => (
                  <div
                    key={nota.slug || nota.id}
                    className="p-3 rounded-lg border border-[#ecedf7] hover:border-amber-500 hover:bg-amber-50/20 transition-all flex items-center gap-3 bg-white"
                  >
                    <img
                      src={nota.img || 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=300&q=80'}
                      alt=""
                      className="w-16 h-12 rounded object-cover shrink-0 bg-slate-100 border border-slate-200"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {nota.kicker && (
                          <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                            {nota.kicker}
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs font-bold text-[#191b23] truncate mt-0.5">
                        {nota.titulo}
                      </h4>
                      <p className="text-[10px] text-[#727785] truncate">
                        {nota.descripcion || `/revista/${nota.slug}`}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleVincularNota(nota, 'editar')}
                        className="px-2.5 py-1.5 rounded border border-[#c2c6d6] hover:bg-slate-100 text-[11px] font-bold text-[#424754] transition cursor-pointer"
                        title="Personalizar texto o foto antes de publicar"
                      >
                        Ajustar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVincularNota(nota, 'directo')}
                        className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition shadow-xs cursor-pointer flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[14px]">add</span>
                        Publicar
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-3 bg-slate-50 border-t border-[#c2c6d6] flex items-center justify-between text-xs">
              <span className="text-[11px] text-[#727785]">Se agregará a la lista. Haz clic en <b>Guardar Cambios</b> en la cabecera para persistir.</span>
              <button
                type="button"
                onClick={() => setModalRevistaAbierto(false)}
                className="px-3 py-1.5 border border-[#c2c6d6] rounded-md text-[#424754] hover:bg-slate-100 font-bold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Vincular Próximos Eventos como Banner */}
      {modalEventosAbierto && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden border border-[#c2c6d6]">
            <div className="p-4 border-b border-[#c2c6d6] flex items-center justify-between bg-[#f8fafc]">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-emerald-600 text-xl">celebration</span>
                <div>
                  <h3 className="font-bold text-sm text-[#191b23]">Vincular Evento a Portada ({bannerPageTab === 'home' ? 'Inicio' : bannerPageTab})</h3>
                  <p className="text-[11px] text-[#727785]">Selecciona un evento próximo de la agenda para mostrarlo como banner</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalEventosAbierto(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-200 flex items-center justify-center text-[#727785] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2 flex-1">
              {cargandoEventos ? (
                <div className="py-8 text-center text-xs text-[#727785] flex flex-col items-center gap-2">
                  <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                  <span>Cargando agenda de eventos…</span>
                </div>
              ) : eventosDisponibles.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#727785]">
                  <p>No hay eventos activos programados actualmente en /eventos.</p>
                </div>
              ) : (
                eventosDisponibles.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3 rounded-lg border border-[#ecedf7] hover:border-emerald-500 hover:bg-emerald-50/20 transition-all flex items-center gap-3 bg-white"
                  >
                    <img
                      src={ev.img || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300&q=80'}
                      alt=""
                      className="w-16 h-12 rounded object-cover shrink-0 bg-slate-100 border border-slate-200"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          {ev.dia || ''} {ev.mes || ''}
                        </span>
                        {ev.categoria && (
                          <span className="text-[9px] font-semibold text-[#727785]">
                            · {ev.categoria}
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs font-bold text-[#191b23] truncate mt-0.5">
                        {ev.titulo}
                      </h4>
                      <p className="text-[10px] text-[#727785] truncate">
                        {ev.lugar ? `📍 ${ev.lugar}` : 'Pucallpa'} {ev.precio ? `· ${ev.precio}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleVincularEvento(ev, 'editar')}
                        className="px-2.5 py-1.5 rounded border border-[#c2c6d6] hover:bg-slate-100 text-[11px] font-bold text-[#424754] transition cursor-pointer"
                        title="Personalizar texto o foto antes de publicar"
                      >
                        Ajustar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVincularEvento(ev, 'directo')}
                        className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition shadow-xs cursor-pointer flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[14px]">add</span>
                        Publicar
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-3 bg-slate-50 border-t border-[#c2c6d6] flex items-center justify-between text-xs">
              <span className="text-[11px] text-[#727785]">Los eventos se publican en el carrusel de <b>{bannerPageTab === 'home' ? 'Inicio' : bannerPageTab}</b></span>
              <button
                type="button"
                onClick={() => setModalEventosAbierto(false)}
                className="px-3 py-1.5 border border-[#c2c6d6] rounded-md text-[#424754] hover:bg-slate-100 font-bold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
