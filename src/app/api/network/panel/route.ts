import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, serviceKey);
}

async function resolverContextoUsuario(
  request: Request,
  comoEmailParam?: string,
  comoWspParam?: string
) {
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;

  const comoUsuario = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  );

  const { data: userData, error: userErr } = await comoUsuario.auth.getUser();
  if (userErr || !userData?.user) return null;
  const callerUser = userData.user;

  let esSuperadmin = false;
  const comoEmail = (comoEmailParam || '').trim().toLowerCase();
  const comoWsp = (comoWspParam || '').trim();

  if (comoEmail || comoWsp) {
    const { data: saData } = await comoUsuario.rpc('is_superadmin');
    esSuperadmin = saData === true;
  }

  const viendoComo = esSuperadmin && !!(comoEmail || comoWsp);
  const targetEmail = viendoComo ? comoEmail : (callerUser.email || '').trim().toLowerCase();
  const targetWsp = viendoComo ? comoWsp : '';
  let targetUserId: string | null = viendoComo ? null : callerUser.id;

  const admin = getAdminClient();

  if (viendoComo && targetEmail) {
    try {
      const { data: usersData } = await admin.auth.admin.listUsers({ perPage: 1000 });
      const match = (usersData?.users || []).find(
        (u) => (u.email || '').trim().toLowerCase() === targetEmail
      );
      if (match?.id) targetUserId = match.id;
    } catch (e) {
      console.warn('Error resolviendo targetUserId en /api/network/panel:', e);
    }
  }

  return {
    admin,
    callerUser,
    esSuperadmin,
    viendoComo,
    targetUserId,
    targetEmail,
    targetWsp,
  };
}

function normSlug(val: string) {
  return (val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .replace(/-bm$/, '');
}

// GET: Cargar perfil y tiendas de Boga Network del usuario (o del afiliado en modo ?como=)
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const comoEmail = searchParams.get('como') || '';
  const comoWsp = searchParams.get('como_wsp') || '';

  const ctx = await resolverContextoUsuario(request, comoEmail, comoWsp);
  if (!ctx) {
    return NextResponse.json({ ok: false, error: 'No autorizado' }, { status: 401 });
  }

  const { admin, targetUserId, targetEmail, targetWsp } = ctx;
  const targetWspClean = targetWsp.replace(/\D/g, '').slice(-9);

  if (!targetEmail && !targetWspClean && !targetUserId) {
    return NextResponse.json({
      ok: true,
      rows: [],
      regPerfil: null,
      tiendasReales: [],
      cuentaActiva: false,
    });
  }

  let rows: any[] = [];
  if (targetEmail || targetWspClean) {
    let query = admin
      .from('store_requests')
      .select('id, business_name, contact_name, whatsapp, city, description, category, status, email, created_at')
      .eq('interest', 'revendedor')
      .order('created_at', { ascending: false });

    if (targetEmail) {
      query = query.ilike('email', targetEmail);
    } else {
      query = query.ilike('whatsapp', `%${targetWspClean}%`);
    }

    const { data, error } = await query;
    if (error) {
      console.error('Error leyendo store_requests en /api/network/panel:', error);
    } else if (data) {
      rows = data;
    }
  }

  const regPerfil =
    rows.find((d: any) => d.category === 'perfil' || d.business_name?.startsWith('[Perfil]')) ||
    rows[0] ||
    null;

  const wspParaBuscar = (regPerfil?.whatsapp || targetWspClean || '').replace(/\D/g, '').slice(-9);

  const tiendasReales: any[] = rows.filter((d: any) => {
    if (d.category === 'perfil') return false;
    if (d.description === 'Perfil de usuario activado en Boga Network') return false;
    if (d.description === 'Cuenta de dropshipping / revendedor activada desde Boga Network') return false;
    if (d.business_name?.startsWith('[Perfil]')) return false;
    return !!d.business_name;
  });

  // Complementar con tiendas en `stores` (por user_id o WhatsApp)
  try {
    let storesExtra: any[] = [];

    if (targetUserId) {
      const { data: stByUser } = await admin
        .from('stores')
        .select('id, name, slug, status, whatsapp, tagline, zona, created_at, es_revendedor, plan, template, user_id')
        .eq('user_id', targetUserId)
        .or('es_revendedor.eq.true,plan.eq.revendedor,template.eq.network');
      if (stByUser) storesExtra = [...storesExtra, ...stByUser];
    }

    if (wspParaBuscar.length >= 9) {
      const { data: stByWsp } = await admin
        .from('stores')
        .select('id, name, slug, status, whatsapp, tagline, zona, created_at, es_revendedor, plan, template, user_id')
        .ilike('whatsapp', `%${wspParaBuscar}%`)
        .or('es_revendedor.eq.true,plan.eq.revendedor,template.eq.network');
      if (stByWsp) storesExtra = [...storesExtra, ...stByWsp];
    }

    storesExtra.forEach((st) => {
      if (!st?.name || st.name.startsWith('[Perfil]')) return;
      // No mezclar tiendas que tienen un user_id explícito de otro usuario distinto
      if (targetUserId && st.user_id && st.user_id !== targetUserId) return;

      const stSlugBase = normSlug(st.slug || st.name);
      const existente = tiendasReales.find(
        (t: any) => normSlug(t.slug || t.business_name) === stSlugBase
      );

      if (existente) {
        existente.slug = st.slug || existente.slug;
        existente.store_id = st.id;
        if (st.status === 'active') existente.status = 'approved';
        else if (st.status === 'inactive') existente.status = 'desactivada';
      } else {
        tiendasReales.push({
          id: st.id,
          store_id: st.id,
          business_name: st.name,
          slug: st.slug,
          contact_name: regPerfil?.contact_name || st.name.replace(/\s+bm$/i, ''),
          whatsapp: st.whatsapp || regPerfil?.whatsapp || '',
          city: st.zona || regPerfil?.city || 'pucallpa',
          description: st.tagline || '',
          tagline: st.tagline || '',
          category: 'tienda_revendedor',
          status: st.status === 'active' ? 'approved' : 'desactivada',
          created_at: st.created_at,
        });
      }
    });
  } catch (e) {
    console.warn('Aviso al sincronizar stores en /api/network/panel:', e);
  }

  return NextResponse.json({
    ok: true,
    rows,
    regPerfil,
    tiendasReales,
    cuentaActiva: rows.length > 0 || tiendasReales.length > 0,
  });
}

// POST: Activar perfil, crear tienda o eliminar tienda usando service role
export async function POST(request: Request) {
  let body: Record<string, any> = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Cuerpo JSON inválido' }, { status: 400 });
  }

  const ctx = await resolverContextoUsuario(request, body.como, body.como_wsp);
  if (!ctx) {
    return NextResponse.json({ ok: false, error: 'Debes iniciar sesión para continuar.' }, { status: 401 });
  }

  const { admin, callerUser, targetUserId, targetEmail } = ctx;
  const { accion } = body;

  if (accion === 'activar_perfil') {
    const nombre = (body.nombre || '').trim();
    const whatsapp = (body.whatsapp || '').trim();
    const ciudad = (body.ciudad || 'pucallpa').trim();

    if (!nombre) {
      return NextResponse.json({ ok: false, error: 'Por favor ingresa tu nombre completo.' }, { status: 400 });
    }
    if (whatsapp.replace(/\D/g, '').length < 9) {
      return NextResponse.json({ ok: false, error: 'El número de WhatsApp es obligatorio (mínimo 9 dígitos).' }, { status: 400 });
    }

    const { data, error } = await admin
      .from('store_requests')
      .insert({
        contact_name: nombre,
        business_name: `[Perfil] ${nombre}`,
        whatsapp,
        city: ciudad,
        interest: 'revendedor',
        email: targetEmail || callerUser.email || '',
        category: 'perfil',
        description: 'Perfil de usuario activado en Boga Network',
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, perfil: data });
  }

  if (accion === 'crear_tienda') {
    const rawNombre = (body.nombreTienda || '').trim();
    if (rawNombre.length < 2) {
      return NextResponse.json({ ok: false, error: 'Por favor escribe un nombre para tu tienda.' }, { status: 400 });
    }

    const nombreSinBm = rawNombre.replace(/\s+bm$/i, '').trim();
    const nombreFinal = `${nombreSinBm} bm`;
    const contactName =
      (body.nombre || '').trim() ||
      callerUser.user_metadata?.full_name ||
      'Revendedor';
    const whatsapp = (body.whatsapp || '').trim();
    const ciudad = (body.ciudad || 'pucallpa').trim();
    const emailParaGuardar = targetEmail || callerUser.email || '';

    const { data, error } = await admin
      .from('store_requests')
      .insert({
        contact_name: contactName,
        business_name: nombreFinal,
        whatsapp,
        city: ciudad,
        interest: 'revendedor',
        email: emailParaGuardar,
        category: 'tienda_revendedor',
        description: 'Tienda creada desde el Panel de Revendedor',
        status: 'pending',
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, tienda: data });
  }

  if (accion === 'eliminar_tienda') {
    const id = body.id;
    const businessName = (body.business_name || '').trim();

    if (id && !String(id).startsWith('local_')) {
      let delQuery = admin.from('store_requests').delete().eq('id', id);
      if (targetEmail) {
        delQuery = delQuery.ilike('email', targetEmail);
      }
      await delQuery;
    }

    if (targetEmail && businessName) {
      await admin
        .from('store_requests')
        .delete()
        .ilike('email', targetEmail)
        .eq('business_name', businessName);
    }

    if (targetUserId && (id || businessName)) {
      const slugTarget = normSlug(businessName);
      if (slugTarget) {
        await admin
          .from('stores')
          .delete()
          .eq('user_id', targetUserId)
          .in('slug', [slugTarget, `${slugTarget}-bm`])
          .or('es_revendedor.eq.true,plan.eq.revendedor,template.eq.network');
      }
    }

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: 'Acción no reconocida' }, { status: 400 });
}
