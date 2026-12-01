import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import { clienteServicio } from '@/lib/pushServidor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SIN_CACHE = { 'Cache-Control': 'no-store' };

/**
 * Devuelve si la cuenta autenticada está registrada como repartidor o chofer activo
 * (comparando su email o teléfono de cuenta contra `drivers`), junto con su token de acceso.
 */
export async function GET(request: Request) {
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return NextResponse.json({ activo: false }, { headers: SIN_CACHE });

  const db = clienteServicio();
  if (!db) return NextResponse.json({ activo: false }, { headers: SIN_CACHE });

  const comoUsuario = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const { data: { user }, error } = await comoUsuario.auth.getUser(token);
  if (error || !user) return NextResponse.json({ activo: false }, { headers: SIN_CACHE });

  const userEmail = (user.email || '').trim().toLowerCase();
  const rawTel = String(user.phone || (user.user_metadata?.phone as string) || '').replace(/\D/g, '');
  const tel9 = rawTel.length >= 9 ? rawTel.slice(-9) : '';

  interface DriverRow {
    id: string;
    nombre: string;
    tipo: string;
    tel: string | null;
    email?: string | null;
    store_slug?: string | null;
  }

  let drivers: DriverRow[] = [];
  const res1 = await db
    .from('drivers')
    .select('id,nombre,tipo,tel,email,store_slug')
    .eq('status', 'activo');

  if (res1.error) {
    const res2 = await db
      .from('drivers')
      .select('id,nombre,tipo,tel,store_slug')
      .eq('status', 'activo');
    drivers = (res2.data as unknown as DriverRow[]) || [];
  } else {
    drivers = (res1.data as unknown as DriverRow[]) || [];
  }

  // Priorizar registros tipo 'Repartidor' si la persona tiene más de uno
  const ordenados = [...drivers].sort((a, b) => (a.tipo === 'Repartidor' ? -1 : b.tipo === 'Repartidor' ? 1 : 0));

  const driver = ordenados.find((d) => {
    if (userEmail && d.email && String(d.email).trim().toLowerCase() === userEmail) return true;
    if (tel9 && d.tel) {
      const dTel = String(d.tel).replace(/\D/g, '');
      if (dTel.length >= 9 && dTel.endsWith(tel9)) return true;
    }
    return false;
  });

  if (!driver) return NextResponse.json({ activo: false }, { headers: SIN_CACHE });

  let { data: acceso } = await db
    .from('driver_acceso')
    .select('token')
    .eq('driver_id', driver.id)
    .maybeSingle();

  if (!acceso?.token) {
    const nuevoToken = crypto.randomBytes(32).toString('hex');
    const ins = await db
      .from('driver_acceso')
      .insert({ driver_id: driver.id, token: nuevoToken })
      .select('token')
      .single();
    acceso = ins.data;
  }

  return NextResponse.json(
    {
      activo: true,
      nombre: driver.nombre,
      tipo: driver.tipo,
      storeSlug: driver.store_slug ?? null,
      token: acceso?.token ?? null,
    },
    { headers: SIN_CACHE },
  );
}
