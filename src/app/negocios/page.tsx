// Landing B2B de BogaHub (/negocios).
// Enfocada en conversión: propuesta de valor clara, beneficios clave, planes simples,
// pasos rápidos para empezar y CTA de cierre.

import React from 'react';
import Link from 'next/link';
import NegociosPlanes from '@/components/NegociosPlanes';
import WhatsAppAsesor from '@/components/WhatsAppAsesor';
import PrecioDesde from '@/components/PrecioDesde';
import NegociosHeroImagen from '@/components/NegociosHeroImagen';
import { cargarDatosNegocios, precioVigente } from '@/lib/planesComerciales';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const REGISTRO = '/negocios/registro';

const BENEFITS = [
  {
    icon: 'chat',
    title: 'Pedidos directo a tu WhatsApp',
    body: 'Tus clientes eligen en tu catálogo y el pedido llega ordenado a tu WhatsApp. Tú cobras directo, sin comisiones.',
  },
  {
    icon: 'install_mobile',
    title: 'Tu propia app instalable',
    body: 'Recibes tu link tunegocio.bogahub.app para que tus clientes la guarden en su celular y reciban tus avisos.',
  },
  {
    icon: 'travel_explore',
    title: 'Más clientes de tu ciudad',
    body: 'Activa Boga Market cuando quieras y aparece frente a personas de tu zona que buscan lo que vendes.',
  },
];

const STEPS = [
  { n: '1', title: 'Registra tu negocio', body: 'Completa qué vendes y tu WhatsApp en 2 minutos.' },
  { n: '2', title: 'Subimos tu catálogo', body: 'Dejamos tu tienda y tu QR listos, sin código ni complicaciones.' },
  { n: '3', title: 'Empiezas a vender', body: 'Comparte tu link en redes y recibe pedidos desde el primer día.' },
];

export default async function NegociosPage() {
  const { planes, vistaAnualDefault, filasPrecios } = await cargarDatosNegocios(supabase);
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
  const preciosActivos = planes.filter((p) => p.activo && !p.pronto).map((p) => precioVigente(p, hoy)).filter((n) => n > 0);
  const precioDesde = preciosActivos.length ? Math.min(...preciosActivos) : undefined;

  return (
    <div className="min-h-screen bg-background text-on-background font-body-md overflow-x-hidden">
      {/* Header limpio */}
      <header className="sticky top-0 z-20 w-full bg-background/85 backdrop-blur-md border-b border-surface-container-highest/70">
        <div className="max-w-[1120px] mx-auto px-container-margin py-3.5 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <img src="/logo-mark.svg" alt="BogaHub" className="w-8 h-8 shrink-0" />
            <span className="font-headline-sm text-headline-sm text-on-background">BogaHub</span>
            <span className="text-[11px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md">Negocios</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6">
            <a href="#beneficios" className="font-label-md text-label-md text-secondary hover:text-primary transition-colors">Beneficios</a>
            <a href="#precios" className="font-label-md text-label-md text-secondary hover:text-primary transition-colors">Planes</a>
            <a href="#como-funciona" className="font-label-md text-label-md text-secondary hover:text-primary transition-colors">Cómo funciona</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login?redirect=/admin"
              className="hidden sm:inline-block font-label-md text-label-md text-secondary hover:text-primary transition-colors"
            >
              Iniciar sesión
            </Link>
            <Link
              href={REGISTRO}
              className="font-label-md text-label-md px-4 py-2 rounded-full bg-primary text-on-primary font-bold hover:opacity-90 transition-opacity shadow-sm"
            >
              Crear tienda
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero: texto y CTA primero en móvil para no quedar debajo del banner */}
        <section className="relative max-w-[1120px] mx-auto px-container-margin pt-7 pb-10 md:py-14">
          <div className="absolute -top-24 -right-24 w-[380px] h-[380px] bg-primary/10 rounded-full blur-3xl pointer-events-none" aria-hidden="true" />

          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-6 flex flex-col items-start text-left gap-4">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary bg-primary/10 border border-primary/20 px-3 py-1 rounded-full">
                <span className="material-symbols-outlined text-[15px]">verified</span>
                0% comisión por venta · Prueba sin costo
              </span>

              <h1 className="font-headline-lg text-on-background text-[34px] sm:text-4xl md:text-[46px] font-extrabold tracking-tight leading-[1.08]">
                Tu tienda online y pedidos por <span className="text-primary">WhatsApp</span>
              </h1>

              <p className="text-secondary text-base md:text-lg max-w-[460px] leading-relaxed">
                Crea tu catálogo digital con tu propia app instalable y recibe pedidos sin intermediarios.{' '}
                <PrecioDesde initialPrecio={precioDesde} />.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mt-1 w-full sm:w-auto">
                <Link
                  href={REGISTRO}
                  className="justify-center bg-primary text-on-primary font-bold text-sm px-7 py-3.5 rounded-full shadow-[0_8px_24px_-6px_rgba(184,19,14,0.45)] hover:opacity-95 transition-all active:scale-95 flex items-center gap-2"
                >
                  <span>Crear tu tienda gratis</span>
                  <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                </Link>
                <a
                  href="#precios"
                  className="justify-center bg-surface-container-lowest text-on-surface font-bold text-sm px-6 py-3.5 rounded-full border border-surface-container-highest hover:border-primary hover:text-primary transition-all flex items-center gap-1.5"
                >
                  <span>Ver planes</span>
                </a>
              </div>

              <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-semibold text-secondary">
                <li className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-primary text-[16px]">check_circle</span>
                  Cobras directo a tu cuenta
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-primary text-[16px]">check_circle</span>
                  Listo en minutos
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-primary text-[16px]">check_circle</span>
                  Sin contratos
                </li>
              </ul>
            </div>

            <div className="lg:col-span-6">
              <div className="relative rounded-2xl md:rounded-3xl overflow-hidden shadow-xl border border-surface-container-highest/60 w-full max-w-[540px] mx-auto lg:ml-auto">
                <NegociosHeroImagen />
              </div>
            </div>
          </div>
        </section>

        <div className="max-w-[1120px] mx-auto px-container-margin">
          {/* 3 beneficios clave */}
          <section id="beneficios" className="scroll-mt-24 py-8 md:py-12 border-t border-surface-container-highest/60">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
              {BENEFITS.map((b) => (
                <div
                  key={b.title}
                  className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-5 flex flex-col gap-2.5"
                >
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <span className="material-symbols-outlined text-primary text-[20px]">{b.icon}</span>
                  </div>
                  <h2 className="font-headline-sm text-base font-bold text-on-background">{b.title}</h2>
                  <p className="text-secondary text-sm leading-relaxed">{b.body}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Planes */}
          <NegociosPlanes initialPlanes={planes} initialAnual={vistaAnualDefault} initialFilas={filasPrecios} />

          {/* Cómo funciona en 3 pasos */}
          <section id="como-funciona" className="scroll-mt-24 py-10 md:py-14 border-t border-surface-container-highest/60">
            <div className="text-center max-w-[500px] mx-auto mb-8">
              <h2 className="font-headline-md text-2xl md:text-3xl font-extrabold text-on-background">
                Empieza en 3 pasos
              </h2>
              <p className="text-secondary text-sm md:text-base mt-1.5">
                Sin saber programar ni configurar servidores.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {STEPS.map((s) => (
                <div key={s.n} className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-5 flex items-start gap-4">
                  <div className="w-8 h-8 shrink-0 rounded-full bg-primary text-on-primary font-bold text-sm flex items-center justify-center">
                    {s.n}
                  </div>
                  <div>
                    <h3 className="font-headline-sm text-base font-bold text-on-background">{s.title}</h3>
                    <p className="text-secondary text-sm leading-relaxed mt-1">{s.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* CTA final de conversión */}
          <section className="pb-24 md:pb-16">
            <div className="rounded-3xl bg-on-background text-background p-7 md:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="max-w-[520px]">
                <h2 className="font-headline-md text-2xl md:text-3xl font-extrabold leading-tight">
                  ¿Listo para vender sin pagar comisiones?
                </h2>
                <p className="text-background/75 text-sm md:text-base mt-2">
                  Crea tu tienda hoy, pruébala gratis y empieza a recibir pedidos por WhatsApp.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto shrink-0">
                <Link
                  href={REGISTRO}
                  className="justify-center bg-primary text-on-primary font-bold text-sm px-7 py-3.5 rounded-full hover:opacity-95 transition-all active:scale-95 flex items-center gap-2"
                >
                  <span>Crear tu tienda ahora</span>
                  <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                </Link>
                <Link
                  href="/productos"
                  className="justify-center border border-background/25 text-background font-bold text-sm px-6 py-3.5 rounded-full hover:bg-background/10 transition-colors flex items-center gap-1.5"
                >
                  <span>Ver ejemplo</span>
                </Link>
              </div>
            </div>
          </section>
        </div>
      </main>

      <WhatsAppAsesor />

      <footer className="w-full px-container-margin py-8 pb-24 md:pb-8 text-center border-t border-surface-container-highest">
        <p className="text-secondary font-body-md text-xs">© {new Date().getFullYear()} BogaHub. Todos los derechos reservados.</p>
      </footer>
    </div>
  );
}
