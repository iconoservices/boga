import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { revalidatePath, revalidateTag } from 'next/cache';
import { purgeCloudflare, rutasCatalogo } from '@/lib/cloudflare';

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, serviceKey);
}

async function verificarSuperadmin(request: Request) {
  const token = (request.headers.get('authorization') || '').replace('Bearer ', '');
  if (!token) return false;

  const comoUsuario = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  );

  const { data: esSuperadmin, error } = await comoUsuario.rpc('is_superadmin');
  if (error || esSuperadmin !== true) return false;
  return true;
}

// GET: Cargar solicitudes y tiendas con permisos de admin
export async function GET(request: Request) {
  const esAdmin = await verificarSuperadmin(request);
  if (!esAdmin) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  const admin = getAdminClient();

  const [{ data: solicitudes, error: errSol }, { data: stores, error: errStores }] = await Promise.all([
    admin.from('store_requests').select('*').order('created_at', { ascending: false }),
    admin.from('stores').select('id, name, slug, status, whatsapp, user_id, plan, created_at, tienda_proveedora, modulos, es_revendedor, template').order('created_at', { ascending: false }),
  ]);

  if (errSol) {
    return NextResponse.json({ error: errSol.message }, { status: 500 });
  }

  // Resolver user_id -> email desde auth.users para asociar tiendas por correo real y no mezclar por WhatsApp
  const emailByUserId = new Map<string, string>();
  const userIds = Array.from(
    new Set((stores || []).map((s: any) => s.user_id).filter(Boolean))
  );
  if (userIds.length > 0) {
    try {
      const { data: usersData } = await admin.auth.admin.listUsers({ perPage: 1000 });
      (usersData?.users || []).forEach((u) => {
        if (u.id && u.email) {
          emailByUserId.set(u.id, u.email.trim().toLowerCase());
        }
      });
    } catch (e) {
      console.warn('No se pudo resolver emails de auth.users:', e);
    }
  }

  const storesConEmail = (stores || []).map((s: any) => ({
    ...s,
    owner_email: s.user_id ? emailByUserId.get(s.user_id) || undefined : undefined,
  }));

  return NextResponse.json({
    solicitudes: solicitudes || [],
    stores: storesConEmail,
  });
}

// POST: Realizar acciones (activar, desactivar, eliminar)
export async function POST(request: Request) {
  const esAdmin = await verificarSuperadmin(request);
  if (!esAdmin) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  let body: Record<string, any> = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Cuerpo de solicitud inválido' }, { status: 400 });
  }

  const { accion, id, business_name, whatsapp, email, city, tipo, es_perfil } = body;
  const admin = getAdminClient();

  const esPerfil =
    es_perfil === true ||
    tipo === 'perfil' ||
    (typeof business_name === 'string' && business_name.startsWith('[Perfil]'));

  if (accion === 'activar') {
    // 1. Marcar solicitud como approved
    if (id) {
      await admin.from('store_requests').update({ status: 'approved' }).eq('id', id);
    }

    // Si es solo activación de perfil de afiliado, no crear tienda virtual
    if (esPerfil) {
      return NextResponse.json({ ok: true, mensaje: `Perfil de afiliado activado con éxito` });
    }

    // 2. Slug seguro para tienda de reventa
    const baseSlug = (business_name || 'tienda')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slugSinBm = baseSlug.replace(/-bm$/, '');
    const nameSinBm = (business_name || '').replace(/\s+bm$/i, '').trim();

    // 2.5 Resolver user_id del propietario por correo (si se proporcionó email)
    let ownerUserId: string | null = null;
    if (typeof email === 'string' && email.trim()) {
      const emailNorm = email.trim().toLowerCase();
      try {
        const { data: usersData } = await admin.auth.admin.listUsers({ perPage: 1000 });
        const match = (usersData?.users || []).find(
          (u) => (u.email || '').trim().toLowerCase() === emailNorm
        );
        if (match?.id) ownerUserId = match.id;
      } catch {}
    }

    // 3. Revisar si existe en stores
    const { data: existing } = await admin
      .from('stores')
      .select('id, slug, status, user_id')
      .or(`name.ilike.${business_name},name.ilike.${nameSinBm},slug.eq.${baseSlug},slug.eq.${slugSinBm},slug.eq.${slugSinBm}-bm`)
      .limit(1);

    if (existing && existing.length > 0) {
      await admin
        .from('stores')
        .update({
          status: 'active',
          template: 'network',
          plan: 'revendedor',
          es_revendedor: true,
          tienda_proveedora: 'delva',
          whatsapp: whatsapp || undefined,
          ...(ownerUserId && !existing[0].user_id ? { user_id: ownerUserId } : {}),
        })
        .eq('id', existing[0].id);
    } else {
      const payload: Record<string, any> = {
        name: business_name,
        slug: baseSlug,
        status: 'active',
        plan: 'revendedor',
        es_revendedor: true,
        tienda_proveedora: 'delva',
        whatsapp: whatsapp || null,
        marketplace_category: 'Tienda de Reventa',
        tagline: `Catálogo Oficial · Envíos en ${(city || 'Pucallpa').replace(/\b\w/g, (l: string) => l.toUpperCase())}`,
        template: 'network',
        zona: city || 'pucallpa',
        ...(ownerUserId ? { user_id: ownerUserId } : {}),
      };
      const { error: insErr } = await admin.from('stores').insert(payload);
      if (insErr) {
        console.error('Error insertando en stores:', insErr);
        // Reintentar sin columnas opcionales si alguna no existiera
        await admin.from('stores').insert({
          name: business_name,
          slug: baseSlug,
          status: 'active',
          template: 'network',
          whatsapp: whatsapp || null,
        });
      }
    }

    try {
      revalidateTag('stores', { expire: 0 });
      if (baseSlug) {
        revalidatePath(`/${baseSlug}`);
        await purgeCloudflare(rutasCatalogo(baseSlug));
      }
      if (slugSinBm) {
        revalidatePath(`/${slugSinBm}`);
        await purgeCloudflare(rutasCatalogo(slugSinBm));
      }
    } catch {}

    return NextResponse.json({ ok: true, mensaje: `Tienda "${business_name}" activada (Verde)` });
  }

  if (accion === 'desactivar') {
    if (id) {
      await admin.from('store_requests').update({ status: 'pending' }).eq('id', id);
    }

    if (esPerfil) {
      return NextResponse.json({ ok: true, mensaje: `Perfil de afiliado puesto en revisión (Gris)` });
    }

    const baseSlug = business_name
      ? business_name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '')
      : '';
    const slugSinBm = baseSlug ? baseSlug.replace(/-bm$/, '') : '';
    const nameSinBm = (business_name || '').replace(/\s+bm$/i, '').trim();

    if (business_name) {
      await admin
        .from('stores')
        .update({ status: 'inactive' })
        .or(`name.ilike.${business_name},name.ilike.${nameSinBm},slug.eq.${baseSlug},slug.eq.${slugSinBm},slug.eq.${slugSinBm}-bm`);
    }

    try {
      revalidateTag('stores', { expire: 0 });
      if (baseSlug) {
        revalidatePath(`/${baseSlug}`);
        await purgeCloudflare(rutasCatalogo(baseSlug));
      }
      if (slugSinBm) {
        revalidatePath(`/${slugSinBm}`);
        await purgeCloudflare(rutasCatalogo(slugSinBm));
      }
    } catch {}

    return NextResponse.json({ ok: true, mensaje: `Tienda "${business_name}" puesta en gris` });
  }

  if (accion === 'eliminar') {
    if (!id) {
      return NextResponse.json({ error: 'Falta el ID a eliminar' }, { status: 400 });
    }

    const { error: delErr } = await admin.from('store_requests').delete().eq('id', id);
    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 });
    }

    const baseSlug = business_name
      ? business_name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '')
      : '';
    const slugSinBm = baseSlug ? baseSlug.replace(/-bm$/, '') : '';
    const nameSinBm = (business_name || '').replace(/\s+bm$/i, '').trim();

    if (!esPerfil && business_name) {
      await admin
        .from('stores')
        .delete()
        .or(`name.ilike.${business_name},name.ilike.${nameSinBm},slug.eq.${baseSlug},slug.eq.${slugSinBm},slug.eq.${slugSinBm}-bm`);
    }

    try {
      revalidateTag('stores', { expire: 0 });
      if (baseSlug) {
        revalidatePath(`/${baseSlug}`);
        await purgeCloudflare(rutasCatalogo(baseSlug));
      }
      if (slugSinBm) {
        revalidatePath(`/${slugSinBm}`);
        await purgeCloudflare(rutasCatalogo(slugSinBm));
      }
    } catch {}

    return NextResponse.json({ ok: true, mensaje: `Registro eliminado con éxito` });
  }

  if (accion === 'eliminar_perfil') {
    const solicitudIds: string[] = Array.isArray(body.solicitudIds)
      ? body.solicitudIds.filter((s: unknown): s is string => typeof s === 'string' && s.length > 0)
      : [];
    const storeIds: string[] = Array.isArray(body.storeIds)
      ? body.storeIds.filter((s: unknown): s is string => typeof s === 'string' && s.length > 0)
      : [];
    const storeSlugs: string[] = Array.isArray(body.storeSlugs)
      ? body.storeSlugs.filter((s: unknown): s is string => typeof s === 'string' && s.length > 0)
      : [];

    if (solicitudIds.length === 0 && storeIds.length === 0) {
      return NextResponse.json({ error: 'No se encontraron registros para eliminar' }, { status: 400 });
    }

    if (solicitudIds.length > 0) {
      const { error: delSolErr } = await admin.from('store_requests').delete().in('id', solicitudIds);
      if (delSolErr) {
        return NextResponse.json({ error: delSolErr.message }, { status: 500 });
      }
    }

    if (storeIds.length > 0) {
      const { error: delStoreErr } = await admin.from('stores').delete().in('id', storeIds);
      if (delStoreErr) {
        return NextResponse.json({ error: delStoreErr.message }, { status: 500 });
      }
    }

    try {
      if (storeIds.length > 0 || storeSlugs.length > 0) {
        revalidateTag('stores', { expire: 0 });
        for (const slug of storeSlugs) {
          revalidatePath(`/${slug}`);
          await purgeCloudflare(rutasCatalogo(slug));
        }
      }
    } catch {}

    return NextResponse.json({ ok: true, mensaje: 'Perfil de afiliado eliminado con éxito' });
  }

  return NextResponse.json({ error: 'Acción no reconocida' }, { status: 400 });
}

