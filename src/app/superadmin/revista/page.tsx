'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useEsSuperadmin, usePuedeEditarRevista } from '@/lib/superadmin';
import { uploadFile } from '@/lib/uploadClient';
import { SECCIONES, slugify, NOTAS_SEED, fechaISO } from '@/lib/revista';
import type { NotaFila } from '@/lib/revista.data';
import SuperadminSidebarNav from '@/components/superadmin/SuperadminSidebarNav';
import SuperadminSubheader from '@/components/SuperadminSubheader';

// Panel editorial de la Revista ("De la Selva") integrado al layout de Boga Admin.
// - Redactores: crean y editan notas, las dejan en borrador / "en revisión".
// - Superadmin: publica/despublica, crea categorías personalizadas y gestiona redactores.

type Estado = 'borrador' | 'en_revision' | 'publicada';

type Form = {
  id: string | null;
  slug: string;
  kicker: string;
  titulo: string;
  dek: string;
  autor_nombre: string;
  fecha: string;
  lectura: string;
  img: string;
  img_credito: string;
  cuerpo: string;
  cita_texto: string;
  cita_autor: string;
  ubicacion_maps: string;
  fuente_nombre: string;
  fuente_url: string;
  destacado: boolean;
  portada: boolean;
  estado: Estado;
};

const HOY = () => new Date().toISOString().slice(0, 10);

const FORM_VACIO: Form = {
  id: null,
  slug: '',
  kicker: 'Actualidad',
  titulo: '',
  dek: '',
  autor_nombre: 'Redacción BogaHub',
  fecha: HOY(),
  lectura: '3 min',
  img: '',
  img_credito: 'Foto: archivo BogaHub',
  cuerpo: '',
  cita_texto: '',
  cita_autor: '',
  ubicacion_maps: '',
  fuente_nombre: '',
  fuente_url: '',
  destacado: false,
  portada: false,
  estado: 'borrador',
};

function filaAForm(f: NotaFila): Form {
  return {
    id: f.id,
    slug: f.slug,
    kicker: f.kicker,
    titulo: f.titulo,
    dek: f.dek,
    autor_nombre: f.autor_nombre,
    fecha: (f.fecha || '').slice(0, 10),
    lectura: f.lectura,
    img: f.img,
    img_credito: f.img_credito,
    cuerpo: (Array.isArray(f.cuerpo) ? f.cuerpo : []).join('\n\n'),
    cita_texto: f.cita?.texto ?? '',
    cita_autor: f.cita?.autor ?? '',
    ubicacion_maps: f.ubicacion_maps ?? '',
    fuente_nombre: f.fuente?.nombre ?? '',
    fuente_url: f.fuente?.url ?? '',
    destacado: f.destacado,
    portada: f.portada,
    estado: f.estado,
  };
}

function formAFila(form: Form, autorId: string | null) {
  const cuerpo = form.cuerpo
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return {
    slug: form.slug.trim(),
    kicker: form.kicker.trim() || 'Actualidad',
    titulo: form.titulo.trim(),
    dek: form.dek.trim(),
    autor_id: autorId,
    autor_nombre: form.autor_nombre.trim() || 'Redacción BogaHub',
    fecha: form.fecha || HOY(),
    lectura: form.lectura.trim() || '3 min',
    img: form.img.trim(),
    img_credito: form.img_credito.trim(),
    cuerpo,
    cita: form.cita_texto.trim()
      ? { texto: form.cita_texto.trim(), autor: form.cita_autor.trim() }
      : null,
    ubicacion_maps: form.ubicacion_maps.trim() || null,
    fuente: form.fuente_nombre.trim()
      ? { nombre: form.fuente_nombre.trim(), url: form.fuente_url.trim() || undefined }
      : null,
    destacado: form.destacado,
    portada: form.portada,
  };
}

function estimarLectura(texto: string): string {
  const palabras = texto.trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.round(palabras / 180));
  return `${mins} min`;
}

const CHIP: Record<Estado, string> = {
  borrador: 'bg-slate-100 text-slate-600 border border-slate-200',
  en_revision: 'bg-amber-50 text-amber-700 border border-amber-200',
  publicada: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
};
const CHIP_TXT: Record<Estado, string> = {
  borrador: 'Borrador',
  en_revision: 'En revisión',
  publicada: 'Publicada',
};

const inp =
  'w-full bg-white border border-[#c2c6d6]/70 rounded-xl px-3.5 py-2.5 text-sm text-[#191b23] placeholder:text-[#424754]/45 focus:outline-none focus:border-[#2170e4] focus:ring-2 focus:ring-[#2170e4]/15 transition';
const lbl = 'text-[#424754]/80 text-[11px] font-bold uppercase tracking-wider';

export default function AdminRevista() {
  const { user, session } = useAuth();
  const { esSuperadmin } = useEsSuperadmin();
  const { puede, cargando } = usePuedeEditarRevista();
  const router = useRouter();

  const [notas, setNotas] = React.useState<NotaFila[]>([]);
  const [dbSlugs, setDbSlugs] = React.useState<Set<string>>(new Set());
  const [cargandoLista, setCargandoLista] = React.useState(true);
  const [filtro, setFiltro] = React.useState<'todas' | Estado | 'base'>('todas');
  const [filtroCat, setFiltroCat] = React.useState<string>('todas');
  const [busqueda, setBusqueda] = React.useState('');

  // Editor de nota
  const [form, setForm] = React.useState<Form | null>(null);
  const [slugTocado, setSlugTocado] = React.useState(false);
  const [mostrarExtras, setMostrarExtras] = React.useState(false);
  const [guardando, setGuardando] = React.useState(false);
  const [subiendo, setSubiendo] = React.useState(false);
  const [subiendoFilaId, setSubiendoFilaId] = React.useState<string | null>(null);
  const [importando, setImportando] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [msgExito, setMsgExito] = React.useState<string | null>(null);

  // Categorías dinámicas (site_settings: revista_categorias)
  const [categoriasExtra, setCategoriasExtra] = React.useState<string[]>([]);
  const [nuevaCategoria, setNuevaCategoria] = React.useState('');
  const [guardandoCat, setGuardandoCat] = React.useState(false);
  const [mostrarGestorCats, setMostrarGestorCats] = React.useState(false);

  // Redactores
  const [redactores, setRedactores] = React.useState<{ email: string; name: string | null }[]>([]);
  const [nuevoRedactor, setNuevoRedactor] = React.useState('');

  const todasLasCategorias = React.useMemo(() => {
    const set = new Set<string>([...SECCIONES, ...categoriasExtra]);
    for (const n of notas) {
      if (n.kicker?.trim()) set.add(n.kicker.trim());
    }
    return Array.from(set);
  }, [categoriasExtra, notas]);

  React.useEffect(() => {
    if (cargando) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (!puede) {
      router.replace('/admin');
    }
  }, [cargando, user, puede, router]);

  const cargarNotas = React.useCallback(async () => {
    setCargandoLista(true);
    const { data, error } = await supabase
      .from('revista_notas')
      .select('*')
      .order('fecha', { ascending: false });
    if (error) setMsg(error.message);
    const db = (data as NotaFila[]) ?? [];
    const slugs = new Set(db.map((n) => n.slug));
    setDbSlugs(slugs);

    const seedRestantes: NotaFila[] = NOTAS_SEED.filter((n) => !slugs.has(n.slug)).map((n) => ({
      id: `seed_${n.slug}`,
      slug: n.slug,
      kicker: n.kicker,
      titulo: n.titulo,
      dek: n.dek,
      autor_id: null,
      autor_nombre: n.autor || 'Redacción BogaHub',
      fecha: fechaISO(n.fecha),
      lectura: n.lectura || '3 min',
      img: n.img,
      img_credito: n.imgCredito || 'Foto: archivo BogaHub',
      cuerpo: n.cuerpo || [],
      cita: n.cita || null,
      ubicacion_maps: n.ubicacionMaps || null,
      fuente: n.fuente || null,
      destacado: !!n.destacado,
      portada: !!n.portada,
      estado: 'publicada',
    }));

    setNotas([...db, ...seedRestantes]);
    setCargandoLista(false);
  }, []);

  const cargarCategorias = React.useCallback(async () => {
    const { data } = await supabase
      .from('site_settings')
      .select('valor')
      .eq('clave', 'revista_categorias')
      .maybeSingle();
    if (!data?.valor) return;
    try {
      const parsed = JSON.parse(String(data.valor));
      if (Array.isArray(parsed)) {
        setCategoriasExtra(parsed.map((c) => String(c || '').trim()).filter(Boolean));
      }
    } catch {}
  }, []);

  const cargarRedactores = React.useCallback(async () => {
    const { data } = await supabase.from('profiles').select('email,name,rol').eq('rol', 'redactor');
    setRedactores((data as { email: string; name: string | null }[]) ?? []);
  }, []);

  React.useEffect(() => {
    if (puede) {
      cargarNotas();
      cargarCategorias();
    }
    if (esSuperadmin) cargarRedactores();
  }, [puede, esSuperadmin, cargarNotas, cargarCategorias, cargarRedactores]);

  if (cargando || !user || !puede) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8f9ff]">
        <div className="w-8 h-8 border-2 border-[#2170e4]/20 border-t-[#2170e4] rounded-full animate-spin" />
      </div>
    );
  }

  const token = session?.access_token;

  const revalidar = async () => {
    if (!token) return;
    await fetch('/api/revista/revalidate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  };

  const guardarListaCategorias = async (nuevaLista: string[], mensajeOk: string) => {
    setGuardandoCat(true);
    setMsg(null);
    setMsgExito(null);
    const { error } = await supabase
      .from('site_settings')
      .upsert(
        { clave: 'revista_categorias', valor: JSON.stringify(nuevaLista) },
        { onConflict: 'clave' },
      );
    setGuardandoCat(false);
    if (error) {
      setMsg(`No se pudo guardar categorías: ${error.message}`);
      return false;
    }
    setCategoriasExtra(nuevaLista);
    await revalidar();
    setMsgExito(mensajeOk);
    return true;
  };

  const agregarCategoria = async (nombreRaw?: string, seleccionarEnForm = false) => {
    const limpio = (nombreRaw ?? nuevaCategoria).trim();
    if (!limpio) return;
    const existe = todasLasCategorias.some((c) => c.toLowerCase() === limpio.toLowerCase());
    if (existe) {
      if (seleccionarEnForm && form) set('kicker', limpio);
      setNuevaCategoria('');
      setMsgExito(`La categoría "${limpio}" ya existe.`);
      return;
    }
    const next = [...categoriasExtra, limpio];
    const ok = await guardarListaCategorias(next, `Categoría "${limpio}" creada.`);
    if (ok) {
      setNuevaCategoria('');
      if (seleccionarEnForm && form) set('kicker', limpio);
    }
  };

  const eliminarCategoria = async (nombre: string) => {
    if (!confirm(`¿Quitar la categoría "${nombre}" de la lista personalizada?`)) return;
    const next = categoriasExtra.filter((c) => c !== nombre);
    await guardarListaCategorias(next, `Categoría "${nombre}" eliminada.`);
  };

  const abrirNueva = () => {
    setForm({ ...FORM_VACIO, fecha: HOY() });
    setSlugTocado(false);
    setMostrarExtras(false);
    setMsg(null);
    setMsgExito(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const abrirEditar = (f: NotaFila) => {
    setForm(filaAForm(f));
    setSlugTocado(true);
    setMostrarExtras(Boolean(f.cita?.texto || f.ubicacion_maps || f.fuente?.nombre));
    setMsg(null);
    setMsgExito(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cerrar = () => {
    setForm(null);
    setMsg(null);
    setMsgExito(null);
  };

  const set = <K extends keyof Form>(k: K, v: Form[K]) =>
    setForm((f) => (f ? { ...f, [k]: v } : f));

  const onTitulo = (v: string) => {
    setForm((f) => {
      if (!f) return f;
      const next = { ...f, titulo: v };
      if (!slugTocado) next.slug = slugify(v);
      return next;
    });
  };

  const onCuerpo = (v: string) => {
    setForm((f) => (f ? { ...f, cuerpo: v, lectura: estimarLectura(v) } : f));
  };

  const subirFoto = async (file: File) => {
    setSubiendo(true);
    setMsg(null);
    try {
      const url = await uploadFile(file, 'revista');
      set('img', url);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'No se pudo subir la foto');
    } finally {
      setSubiendo(false);
    }
  };

  const cambiarFotoDirecta = async (f: NotaFila, file: File) => {
    setSubiendoFilaId(f.id);
    setMsg(null);
    setMsgExito(null);
    try {
      const url = await uploadFile(file, 'revista');
      const fila = {
        slug: f.slug,
        kicker: f.kicker,
        titulo: f.titulo,
        dek: f.dek,
        autor_id: user?.id ?? null,
        autor_nombre: f.autor_nombre || 'Redacción BogaHub',
        fecha: f.fecha || HOY(),
        lectura: f.lectura || '3 min',
        img: url,
        img_credito: f.img_credito || 'Foto: archivo BogaHub',
        cuerpo: Array.isArray(f.cuerpo) ? f.cuerpo : [],
        cita: f.cita || null,
        ubicacion_maps: f.ubicacion_maps || null,
        fuente: f.fuente || null,
        destacado: f.destacado,
        portada: f.portada,
        estado: f.estado || 'publicada',
      };

      if (!f.id.startsWith('seed_')) {
        await supabase.from('revista_notas').update({ img: url }).eq('id', f.id);
      } else {
        await supabase.from('revista_notas').upsert(fila, { onConflict: 'slug' });
      }

      await revalidar();
      await cargarNotas();
      setMsgExito(`¡Foto actualizada para "${f.titulo}"!`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Error al subir la foto');
    } finally {
      setSubiendoFilaId(null);
    }
  };

  const validar = (f: Form): string | null => {
    if (!f.titulo.trim()) return 'Falta el título';
    if (!f.slug.trim()) return 'Falta el slug (URL)';
    if (!f.dek.trim()) return 'Falta la bajada (resumen)';
    if (!f.img.trim()) return 'Falta la foto principal';
    if (!f.img_credito.trim()) return 'El crédito de la foto es obligatorio';
    if (formAFila(f, null).cuerpo.length === 0) return 'El cuerpo de la nota no puede estar vacío';
    return null;
  };

  const guardar = async (nuevoEstado: Estado) => {
    if (!form) return;
    const err = validar(form);
    if (err) {
      setMsg(err);
      return;
    }
    setGuardando(true);
    setMsg(null);

    const fila = { ...formAFila(form, user.id), estado: nuevoEstado } as Record<string, unknown>;
    if (nuevoEstado === 'publicada') fila.published_at = new Date().toISOString();

    if (form.portada) {
      await supabase.from('revista_notas').update({ portada: false }).eq('portada', true);
    }

    let error;
    if (form.id && !form.id.startsWith('seed_')) {
      ({ error } = await supabase.from('revista_notas').update(fila).eq('id', form.id));
    } else {
      ({ error } = await supabase.from('revista_notas').upsert(fila, { onConflict: 'slug' }));
    }
    setGuardando(false);

    if (error) {
      setMsg(error.message);
      return;
    }
    await revalidar();
    setForm(null);
    setMsgExito(`¡Nota "${form.titulo}" guardada correctamente!`);
    cargarNotas();
  };

  const despublicar = async (f: NotaFila) => {
    if (f.id.startsWith('seed_')) {
      const fila = { ...f, id: undefined, estado: 'borrador' };
      await supabase.from('revista_notas').upsert(fila, { onConflict: 'slug' });
    } else {
      await supabase.from('revista_notas').update({ estado: 'borrador' }).eq('id', f.id);
    }
    await revalidar();
    cargarNotas();
  };

  const borrar = async (f: NotaFila) => {
    if (!confirm(`¿Borrar "${f.titulo}"? No se puede deshacer.`)) return;
    if (f.id.startsWith('seed_')) {
      const fila = { ...f, id: undefined, estado: 'borrador' };
      await supabase.from('revista_notas').upsert(fila, { onConflict: 'slug' });
    } else {
      const { error } = await supabase.from('revista_notas').delete().eq('id', f.id);
      if (error) {
        setMsg(error.message);
        return;
      }
    }
    await revalidar();
    cargarNotas();
  };

  const importarTodas = async () => {
    if (!token) return;
    setImportando(true);
    setMsg(null);
    setMsgExito(null);
    try {
      const r = await fetch('/api/revista/seed', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const j = await r.json();
      if (!r.ok) {
        setMsg(j.error || 'Error al importar');
        return;
      }
      await revalidar();
      await cargarNotas();
      setMsgExito('¡Se sincronizaron todas las notas base a la base de datos!');
    } catch {
      setMsg('Error al conectar con el servidor.');
    } finally {
      setImportando(false);
    }
  };

  const toggleRedactor = async (correo: string, activar: boolean) => {
    const { error } = await supabase.rpc('set_rol_redactor', {
      correo: correo.trim().toLowerCase(),
      activar,
    });
    if (error) {
      setMsg(error.message);
      return;
    }
    setNuevoRedactor('');
    cargarRedactores();
  };

  const faltanImportar = NOTAS_SEED.filter((s) => !dbSlugs.has(s.slug)).length;
  const totalPublicadas = notas.filter((n) => n.estado === 'publicada').length;
  const totalBorradores = notas.filter((n) => n.estado !== 'publicada').length;

  const listaFiltrada = notas.filter((n) => {
    if (filtro === 'base') {
      if (!n.id.startsWith('seed_')) return false;
    } else if (filtro !== 'todas') {
      if (n.estado !== filtro) return false;
    }
    if (filtroCat !== 'todas' && n.kicker !== filtroCat) return false;
    if (!busqueda.trim()) return true;
    const q = busqueda.toLowerCase();
    return (
      n.titulo.toLowerCase().includes(q) ||
      n.kicker.toLowerCase().includes(q) ||
      n.slug.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex min-h-screen bg-[#f8f9ff] text-[#191b23]">
      {esSuperadmin && <SuperadminSidebarNav />}

      <div className="flex-1 min-w-0 flex flex-col">
        <SuperadminSubheader title="Revista · De la Selva" icon="menu_book" />

        <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
          {/* ── Encabezado y Acciones ───────────────────────────────────── */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-black tracking-tight text-[#191b23]">
                Gestión de Revista · De la Selva
              </h1>
              <p className="text-xs sm:text-sm text-[#424754]/70 mt-0.5">
                {esSuperadmin
                  ? 'Publica crónicas, administra categorías personalizadas, fotos y redactores.'
                  : 'Crea y edita notas; el superadmin las revisa y publica.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/revista"
                target="_blank"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#c2c6d6]/70 text-xs font-bold text-[#424754] hover:border-[#2170e4] hover:text-[#2170e4] transition shadow-2xs"
              >
                <span>Ver revista</span>
                <span className="material-symbols-outlined text-[15px]">open_in_new</span>
              </Link>
              {esSuperadmin && (
                <button
                  type="button"
                  onClick={() => setMostrarGestorCats((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition cursor-pointer shadow-2xs ${
                    mostrarGestorCats
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                      : 'bg-white border-[#c2c6d6]/70 text-[#424754] hover:border-emerald-500 hover:text-emerald-700'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">category</span>
                  Categorías ({todasLasCategorias.length})
                </button>
              )}
              <button
                type="button"
                onClick={abrirNueva}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2170e4] text-white font-bold text-xs hover:bg-[#195ec4] active:scale-95 transition cursor-pointer shadow-md shadow-[#2170e4]/20"
              >
                <span className="material-symbols-outlined text-[17px]">add</span>
                Nueva Nota
              </button>
            </div>
          </div>

          {/* ── Tarjetas de Métricas ─────────────────────────────────────── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'TOTAL NOTAS', value: notas.length, icon: 'article', bg: 'bg-blue-50 text-[#2170e4]' },
              { label: 'PUBLICADAS', value: totalPublicadas, icon: 'check_circle', bg: 'bg-emerald-50 text-emerald-700' },
              { label: 'BORRADORES / REV.', value: totalBorradores, icon: 'edit_note', bg: 'bg-amber-50 text-amber-700' },
              { label: 'CATEGORÍAS', value: todasLasCategorias.length, icon: 'label', bg: 'bg-indigo-50 text-indigo-700' },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-[#c2c6d6]/45 bg-white px-4 py-3.5 flex items-center gap-3 shadow-2xs"
              >
                <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${s.bg}`}>
                  <span className="material-symbols-outlined text-[20px]">{s.icon}</span>
                </span>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#424754]/60">{s.label}</p>
                  <p className="text-xl font-black text-[#191b23] leading-tight mt-0.5 tabular-nums">{s.value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Alertas */}
          {msg && (
            <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 flex items-center justify-between gap-2">
              <span>{msg}</span>
              <button type="button" onClick={() => setMsg(null)} className="text-red-500 hover:text-red-800 text-xs font-bold">✕</button>
            </div>
          )}
          {msgExito && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-4 py-3 flex items-center justify-between gap-2">
              <span>{msgExito}</span>
              <button type="button" onClick={() => setMsgExito(null)} className="text-emerald-600 hover:text-emerald-900 text-xs font-bold">✕</button>
            </div>
          )}

          {/* ── Gestor de Categorías ─────────────────────────────────────── */}
          {mostrarGestorCats && esSuperadmin && (
            <section className="rounded-2xl border border-[#c2c6d6]/55 bg-white p-5 flex flex-col gap-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-base text-[#191b23] flex items-center gap-2">
                    <span className="material-symbols-outlined text-[#2170e4] text-[19px]">category</span>
                    Categorías de la Revista
                  </h2>
                  <p className="text-xs text-[#424754]/70 mt-0.5">
                    Las categorías que crees aquí aparecen automáticamente en la barra superior de /revista y en el selector al redactar.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMostrarGestorCats(false)}
                  className="text-[#424754]/60 hover:text-[#191b23] text-xs font-bold px-2 py-1 cursor-pointer"
                >
                  Cerrar ✕
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  agregarCategoria();
                }}
                className="flex gap-2 flex-wrap sm:flex-nowrap"
              >
                <input
                  value={nuevaCategoria}
                  onChange={(e) => setNuevaCategoria(e.target.value)}
                  placeholder="Ej: Deportes, Emprendedores, Tecnología, Opinión…"
                  className={inp + ' flex-1'}
                />
                <button
                  type="submit"
                  disabled={guardandoCat || !nuevaCategoria.trim()}
                  className="px-4 py-2.5 rounded-xl bg-[#2170e4] text-white font-bold text-xs hover:bg-[#195ec4] disabled:opacity-40 transition cursor-pointer shrink-0"
                >
                  {guardandoCat ? 'Guardando…' : '+ Crear categoría'}
                </button>
              </form>

              <div className="flex flex-wrap gap-2">
                {todasLasCategorias.map((cat) => {
                  const esCustom = categoriasExtra.includes(cat);
                  const count = notas.filter((n) => n.kicker === cat).length;
                  return (
                    <div
                      key={cat}
                      className={`inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-full text-xs border ${
                        esCustom
                          ? 'bg-blue-50 border-blue-200 text-[#0058be]'
                          : 'bg-slate-50 border-slate-200 text-[#424754]'
                      }`}
                    >
                      <span className="font-semibold">{cat}</span>
                      <span className="text-[10px] opacity-60">({count})</span>
                      {esCustom && (
                        <button
                          type="button"
                          onClick={() => eliminarCategoria(cat)}
                          title="Quitar categoría personalizada"
                          className="ml-0.5 w-4 h-4 rounded-full hover:bg-red-100 text-[#0058be]/70 hover:text-red-600 flex items-center justify-center text-[12px] cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Banner de sincronización */}
          {faltanImportar > 0 && esSuperadmin && !form && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-center justify-between flex-wrap gap-3">
              <div>
                <p className="text-sm font-bold text-amber-900">
                  Hay {faltanImportar} nota{faltanImportar > 1 ? 's' : ''} base fuera de Supabase.
                </p>
                <p className="text-xs text-amber-800/75 mt-0.5">
                  Sincronízalas a la base de datos para editarlas libremente.
                </p>
              </div>
              <button
                type="button"
                disabled={importando}
                onClick={importarTodas}
                className="px-4 py-2 rounded-xl bg-amber-500 text-white font-bold text-xs hover:bg-amber-600 disabled:opacity-50 transition cursor-pointer"
              >
                {importando ? 'Sincronizando…' : `Sincronizar (${faltanImportar})`}
              </button>
            </div>
          )}

          {/* ── Editor de Nota (diseño editorial 2 columnas) ──────────────── */}
          {form && (
            <section className="rounded-2xl border border-[#c2c6d6]/60 bg-white shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-[#c2c6d6]/40 bg-[#f2f3fd]/60 flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#2170e4]" />
                  <h2 className="font-bold text-base text-[#191b23]">
                    {form.id ? 'Editando nota' : 'Nueva nota editorial'}
                  </h2>
                  <span className="text-xs text-[#424754]/60 hidden sm:inline font-mono">
                    /revista/{form.slug || 'sin-slug'}
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={guardando}
                    onClick={() => guardar('borrador')}
                    className="px-3.5 py-2 rounded-xl bg-white border border-[#c2c6d6]/80 text-xs font-bold text-[#424754] hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                  >
                    Guardar borrador
                  </button>
                  {!esSuperadmin && (
                    <button
                      type="button"
                      disabled={guardando}
                      onClick={() => guardar('en_revision')}
                      className="px-4 py-2 rounded-xl bg-amber-500 text-white font-bold text-xs hover:bg-amber-600 disabled:opacity-50 cursor-pointer"
                    >
                      Mandar a revisión
                    </button>
                  )}
                  {esSuperadmin && (
                    <button
                      type="button"
                      disabled={guardando}
                      onClick={() => guardar('publicada')}
                      className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 disabled:opacity-50 cursor-pointer shadow-sm"
                    >
                      {guardando ? 'Guardando…' : 'Publicar nota'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={cerrar}
                    className="px-2.5 py-2 rounded-xl text-[#424754]/60 hover:text-[#191b23] hover:bg-white text-xs font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="grid lg:grid-cols-[1fr_340px] divide-y lg:divide-y-0 lg:divide-x divide-[#c2c6d6]/40">
                {/* Columna izquierda: Redacción */}
                <div className="p-5 sm:p-6 flex flex-col gap-5">
                  <label className="flex flex-col gap-1.5">
                    <span className={lbl}>Título principal</span>
                    <input
                      value={form.titulo}
                      onChange={(e) => onTitulo(e.target.value)}
                      className="w-full bg-transparent border-b-2 border-[#c2c6d6]/60 pb-2 text-xl sm:text-2xl font-serif font-bold text-[#191b23] placeholder:text-[#424754]/35 focus:outline-none focus:border-[#2170e4]"
                      placeholder="Escribe un titular atractivo…"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className={lbl}>Bajada / Resumen (dek)</span>
                    <textarea
                      value={form.dek}
                      onChange={(e) => set('dek', e.target.value)}
                      rows={2}
                      className={inp}
                      placeholder="Resumen en 1 o 2 líneas que enganche al lector…"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between flex-wrap gap-1">
                      <span className={lbl}>Cuerpo de la nota</span>
                      <span className="text-[11px] text-[#424754]/65">
                        Enter doble para nuevo párrafo · Lectura: <strong className="text-[#191b23]">{form.lectura}</strong>
                      </span>
                    </div>
                    <textarea
                      value={form.cuerpo}
                      onChange={(e) => onCuerpo(e.target.value)}
                      rows={12}
                      className={inp + ' leading-relaxed text-[14px]'}
                      placeholder="Escribe el primer párrafo de tu crónica o noticia aquí...&#10;&#10;Deja una línea en blanco para empezar el segundo párrafo."
                    />
                  </label>

                  {/* Extras opcionales */}
                  <div className="rounded-xl border border-[#c2c6d6]/50 bg-[#f8f9ff] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setMostrarExtras((v) => !v)}
                      className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#424754] hover:bg-[#f2f3fd] cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-[16px] text-[#2170e4]">tune</span>
                        Extras opcionales (cita destacada, Google Maps, fuente)
                      </span>
                      <span className="material-symbols-outlined text-[18px]">
                        {mostrarExtras ? 'expand_less' : 'expand_more'}
                      </span>
                    </button>

                    {mostrarExtras && (
                      <div className="p-4 pt-3 border-t border-[#c2c6d6]/40 flex flex-col gap-4 bg-white">
                        <div className="grid sm:grid-cols-2 gap-3">
                          <label className="flex flex-col gap-1">
                            <span className={lbl}>Cita destacada</span>
                            <input
                              value={form.cita_texto}
                              onChange={(e) => set('cita_texto', e.target.value)}
                              className={inp}
                              placeholder="Una frase memorable de la entrevista"
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className={lbl}>Autor de la cita</span>
                            <input
                              value={form.cita_autor}
                              onChange={(e) => set('cita_autor', e.target.value)}
                              className={inp}
                              placeholder="Nombre y cargo"
                            />
                          </label>
                        </div>

                        <label className="flex flex-col gap-1">
                          <span className={lbl}>Ubicación Google Maps (botón &quot;Cómo llegar&quot;)</span>
                          <input
                            value={form.ubicacion_maps}
                            onChange={(e) => set('ubicacion_maps', e.target.value)}
                            className={inp}
                            placeholder="Ej: Laguna de Yarinacocha, Pucallpa, Perú"
                          />
                        </label>

                        <div className="grid sm:grid-cols-2 gap-3">
                          <label className="flex flex-col gap-1">
                            <span className={lbl}>Fuente — nombre</span>
                            <input
                              value={form.fuente_nombre}
                              onChange={(e) => set('fuente_nombre', e.target.value)}
                              className={inp}
                              placeholder="Ej: Andina / archivo propio"
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className={lbl}>Fuente — URL</span>
                            <input
                              value={form.fuente_url}
                              onChange={(e) => set('fuente_url', e.target.value)}
                              className={inp}
                              placeholder="https://…"
                            />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Columna derecha: Portada, Categoría y Metadatos */}
                <aside className="p-5 bg-[#f8f9ff]/60 flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <span className={lbl}>Foto principal</span>
                    <div className="relative aspect-[16/10] rounded-xl overflow-hidden border border-[#c2c6d6]/60 bg-slate-100 flex items-center justify-center">
                      {form.img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={form.img} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="text-center text-[#424754]/50 p-4">
                          <span className="material-symbols-outlined text-[32px]">add_photo_alternate</span>
                          <p className="text-xs mt-1">Sube una imagen o pega un enlace</p>
                        </div>
                      )}
                    </div>
                    <label className="w-full py-2.5 px-3 rounded-xl bg-blue-50 text-[#0058be] border border-blue-200 text-xs font-bold text-center cursor-pointer hover:bg-blue-100 transition">
                      {subiendo ? 'Subiendo foto…' : 'Subir archivo de foto'}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={subiendo}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) subirFoto(f);
                        }}
                      />
                    </label>
                    <input
                      value={form.img}
                      onChange={(e) => set('img', e.target.value)}
                      className={inp + ' text-xs'}
                      placeholder="O pega el enlace https://…"
                    />
                    <input
                      value={form.img_credito}
                      onChange={(e) => set('img_credito', e.target.value)}
                      className={inp + ' text-xs'}
                      placeholder="Crédito: Foto archivo BogaHub"
                    />
                  </div>

                  {/* Categoría + crear nueva inline */}
                  <div className="flex flex-col gap-2 pt-3 border-t border-[#c2c6d6]/40">
                    <span className={lbl}>Categoría / Sección</span>
                    <select
                      value={form.kicker}
                      onChange={(e) => set('kicker', e.target.value)}
                      className={inp}
                    >
                      {todasLasCategorias.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    {esSuperadmin && (
                      <div className="flex gap-1.5">
                        <input
                          value={nuevaCategoria}
                          onChange={(e) => setNuevaCategoria(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              agregarCategoria(nuevaCategoria, true);
                            }
                          }}
                          placeholder="Crear categoría nueva…"
                          className={inp + ' text-xs py-2 flex-1'}
                        />
                        <button
                          type="button"
                          disabled={guardandoCat || !nuevaCategoria.trim()}
                          onClick={() => agregarCategoria(nuevaCategoria, true)}
                          className="px-3 py-2 rounded-xl bg-[#2170e4] text-white text-xs font-bold hover:bg-[#195ec4] disabled:opacity-40 cursor-pointer shrink-0"
                        >
                          + Crear
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[#c2c6d6]/40">
                    <label className="flex flex-col gap-1">
                      <span className={lbl}>Fecha</span>
                      <input
                        type="date"
                        value={form.fecha}
                        onChange={(e) => set('fecha', e.target.value)}
                        className={inp + ' text-xs'}
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className={lbl}>Lectura</span>
                      <input
                        value={form.lectura}
                        onChange={(e) => set('lectura', e.target.value)}
                        className={inp + ' text-xs'}
                        placeholder="3 min"
                      />
                    </label>
                  </div>

                  <label className="flex flex-col gap-1">
                    <span className={lbl}>Autor (firma)</span>
                    <input
                      value={form.autor_nombre}
                      onChange={(e) => set('autor_nombre', e.target.value)}
                      className={inp + ' text-xs'}
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className={lbl}>URL (slug)</span>
                    <input
                      value={form.slug}
                      onChange={(e) => {
                        setSlugTocado(true);
                        set('slug', slugify(e.target.value));
                      }}
                      className={inp + ' text-xs font-mono'}
                    />
                  </label>

                  <div className="flex flex-col gap-2 pt-3 border-t border-[#c2c6d6]/40">
                    <label className="flex items-center gap-2.5 text-xs text-[#191b23] font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.destacado}
                        onChange={(e) => set('destacado', e.target.checked)}
                        className="rounded accent-[#2170e4]"
                      />
                      <span>Destacada (aparece en la fila superior de portada)</span>
                    </label>
                  </div>
                </aside>
              </div>
            </section>
          )}

          {/* ── Buscador, Filtros y Directorio de Notas ───────────────────── */}
          <section className="rounded-2xl border border-[#c2c6d6]/50 bg-white shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-[#c2c6d6]/40 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar nota por título, categoría o URL…"
                  className={inp + ' pl-10'}
                />
                <span className="material-symbols-outlined absolute left-3 top-2.5 text-[#424754]/45 text-[18px]">
                  search
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={filtroCat}
                  onChange={(e) => setFiltroCat(e.target.value)}
                  className="bg-white border border-[#c2c6d6]/70 rounded-xl px-3 py-2 text-xs font-semibold text-[#424754] focus:outline-none focus:border-[#2170e4]"
                >
                  <option value="todas">Todas las categorías</option>
                  {todasLasCategorias.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <div className="flex gap-1 text-xs flex-wrap">
                  {(['todas', 'publicada', 'en_revision', 'borrador', 'base'] as const).map((f) => (
                    <button
                      type="button"
                      key={f}
                      onClick={() => setFiltro(f)}
                      className={`px-3 py-1.5 rounded-full border transition cursor-pointer ${
                        filtro === f
                          ? 'border-[#2170e4] bg-[#2170e4] text-white font-bold'
                          : 'border-[#c2c6d6]/70 text-[#424754]/75 hover:border-[#2170e4]/50 hover:text-[#191b23]'
                      }`}
                    >
                      {f === 'todas'
                        ? `Todas (${notas.length})`
                        : f === 'base'
                          ? `Base (${faltanImportar})`
                          : CHIP_TXT[f]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {cargandoLista ? (
              <p className="text-[#424754]/60 text-sm py-10 text-center">Cargando notas…</p>
            ) : listaFiltrada.length === 0 ? (
              <p className="text-[#424754]/60 text-sm py-10 text-center">
                No se encontraron notas con ese criterio.
              </p>
            ) : (
              <div className="divide-y divide-[#c2c6d6]/35">
                {listaFiltrada.map((n) => {
                  const esSemilla = n.id.startsWith('seed_');
                  const estaSubiendo = subiendoFilaId === n.id;
                  return (
                    <div
                      key={n.id}
                      className="flex flex-col sm:flex-row sm:items-center gap-3.5 px-4 py-3.5 hover:bg-[#f8f9ff] transition"
                    >
                      <div className="flex items-center gap-3.5 flex-1 min-w-0">
                        <div className="relative shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={n.img}
                            alt=""
                            className="w-16 h-16 rounded-xl object-cover bg-slate-100 border border-[#c2c6d6]/50"
                          />
                          {estaSubiendo && (
                            <div className="absolute inset-0 bg-black/60 rounded-xl flex items-center justify-center">
                              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {esSemilla ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-[#0058be] border border-blue-200">
                                Base
                              </span>
                            ) : (
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${CHIP[n.estado]}`}>
                                {CHIP_TXT[n.estado]}
                              </span>
                            )}
                            <span className="text-[10.5px] font-bold text-[#424754]/70 uppercase tracking-wider">
                              {n.kicker}
                            </span>
                            {n.destacado && (
                              <span className="text-[10px] font-bold text-emerald-700">★ Destacada</span>
                            )}
                          </div>
                          <p className="text-sm font-bold truncate mt-1 text-[#191b23]">{n.titulo}</p>
                          <p className="text-[11px] text-[#424754]/60 truncate mt-0.5">
                            /revista/{n.slug} · {n.autor_nombre} · {n.fecha}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                        <label className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-[#424754] text-xs font-semibold hover:bg-slate-200 cursor-pointer flex items-center gap-1 transition">
                          <span className="material-symbols-outlined text-[15px]">photo_camera</span>
                          <span>{estaSubiendo ? 'Subiendo…' : 'Foto'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            disabled={estaSubiendo}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) cambiarFotoDirecta(n, f);
                            }}
                          />
                        </label>

                        <a
                          href={`/revista/${n.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 rounded-lg border border-[#c2c6d6]/70 text-xs font-semibold hover:bg-slate-50 text-[#424754]"
                        >
                          Ver
                        </a>

                        <button
                          type="button"
                          onClick={() => abrirEditar(n)}
                          className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-bold hover:bg-blue-100 text-[#0058be] cursor-pointer"
                        >
                          Editar
                        </button>

                        {esSuperadmin && n.estado === 'publicada' && !esSemilla && (
                          <button
                            type="button"
                            onClick={() => despublicar(n)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#c2c6d6]/60 text-xs font-semibold hover:bg-slate-100 text-[#424754]/70 cursor-pointer"
                          >
                            Ocultar
                          </button>
                        )}

                        {(esSuperadmin || n.estado !== 'publicada') && (
                          <button
                            type="button"
                            onClick={() => borrar(n)}
                            className="px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                          >
                            Borrar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* ── Redactores (solo superadmin) ──────────────────────────────── */}
          {esSuperadmin && (
            <section className="rounded-2xl border border-[#c2c6d6]/50 bg-white p-5 flex flex-col gap-3 shadow-2xs">
              <div>
                <h2 className="font-bold text-base text-[#191b23]">Equipo de redactores</h2>
                <p className="text-[#424754]/70 text-xs mt-0.5">
                  Pueden crear y editar notas (sin publicar). La cuenta debe estar registrada en BogaHub.
                </p>
              </div>
              <div className="flex gap-2">
                <input
                  value={nuevoRedactor}
                  onChange={(e) => setNuevoRedactor(e.target.value)}
                  placeholder="correo@ejemplo.com"
                  className={inp + ' flex-1'}
                />
                <button
                  type="button"
                  onClick={() => toggleRedactor(nuevoRedactor, true)}
                  disabled={!nuevoRedactor.trim()}
                  className="px-4 py-2 rounded-xl bg-[#2170e4] text-white text-xs font-bold hover:bg-[#195ec4] disabled:opacity-40 cursor-pointer"
                >
                  Agregar
                </button>
              </div>
              {redactores.length > 0 && (
                <ul className="divide-y divide-[#c2c6d6]/35">
                  {redactores.map((r) => (
                    <li key={r.email} className="flex items-center justify-between py-2.5 text-sm">
                      <span className="font-medium text-[#191b23]">
                        {r.name ? `${r.name} · ` : ''}
                        <span className="text-[#424754]/70 font-normal">{r.email}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleRedactor(r.email, false)}
                        className="text-red-600 text-xs font-semibold hover:underline cursor-pointer"
                      >
                        Quitar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
