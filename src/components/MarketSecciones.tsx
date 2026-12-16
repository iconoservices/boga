'use client';

// Las secciones principales del Market, como pestañas compactas arriba de la página + buscador:
//  · Inicio    → /market: feed general y categorías (Bebidas, Mercado, Salud, Moda)
//  · Explorar  → /explore: categorías principales y tiendas destacadas
//  · Comida    → /market?cat=Comida: apartado directo de comida y sus subcategorías
//  · Servicios → /market?tipo=servicios: servicios locales y negocios
//  · Promos    → /promotions: apartado dedicado de promociones y combos
// Cada una se sincroniza con esta barra para que el encabezado quede compacto y sin filas duplicadas.

import { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CitySwitcher } from '@/components/CityWaitlist';

const PESTANAS = [
  { id: 'inicio', href: '/market', label: 'Inicio', icon: 'home' },
  { id: 'explorar', href: '/explore', label: 'Explorar', icon: 'explore' },
  { id: 'comida', href: '/market?cat=Comida', label: 'Comida', icon: 'restaurant' },
  { id: 'servicios', href: '/market?tipo=servicios', label: 'Servicios', icon: 'handyman' },
  { id: 'promos', href: '/promotions', label: 'Promos', icon: 'loyalty' },
];

function Barra({ embebido = false }: { embebido?: boolean }) {
  const pathname = usePathname() || '';
  const router = useRouter();
  const searchParams = useSearchParams();
  const vista = searchParams.get('vista');
  const catParam = searchParams.get('cat');
  const tipoParam = searchParams.get('tipo');
  const qParam = searchParams.get('q') || '';
  const [texto, setTexto] = useState(qParam);

  useEffect(() => {
    setTexto(qParam);
  }, [qParam]);

  const activa = pathname.startsWith('/promotions')
    ? 'promos'
    : pathname.startsWith('/explore')
    ? 'explorar'
    : tipoParam === 'servicios'
    ? 'servicios'
    : catParam === 'Comida'
    ? 'comida'
    : 'inicio';

  const manejarBuscar = (e: React.FormEvent) => {
    e.preventDefault();
    const query = texto.trim();
    if (query) {
      router.push(`/explore?q=${encodeURIComponent(query)}`);
    } else {
      router.push(vista ? `/explore?vista=${vista}` : '/explore');
    }
  };

  const limpiar = () => {
    setTexto('');
    if (qParam) {
      router.push(vista ? `/explore?vista=${vista}` : '/explore');
    }
  };

  const contenido = (
    <div className={embebido ? 'flex flex-col gap-2' : 'flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-3'}>
      {/* Pestañas compactas: Inicio | Explorar | Comida | Servicios | Promos */}
      <div
        className={
          embebido
            ? 'bg-white rounded-2xl border border-surface-container-highest shadow-[0_2px_8px_rgba(0,0,0,0.02)] overflow-hidden'
            : '-mx-2 sm:mx-0 bg-white sm:rounded-2xl sm:border sm:border-surface-container-highest border-b border-surface-container-high shadow-[0_2px_8px_rgba(0,0,0,0.02)] lg:shrink-0'
        }
      >
        <div className={embebido ? 'grid grid-cols-5' : 'grid grid-cols-5 lg:flex lg:items-center lg:gap-0.5 lg:px-1.5'}>
          {PESTANAS.map((p) => {
            const isActiva = activa === p.id;
            const targetPath = p.href.split('?')[0];
            return (
              <Link
                key={p.id}
                href={p.href}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                  // Misma página (/explore o /market) con distintos parámetros: actualizar la URL al instante;
                  // Next sincroniza useSearchParams automáticamente.
                  if (
                    ((targetPath === '/explore' && pathname.startsWith('/explore')) ||
                      (targetPath === '/market' && pathname === '/market'))
                  ) {
                    e.preventDefault();
                    window.history.pushState(null, '', p.href);
                    return;
                  }
                  if (!p.href.startsWith('/explore')) {
                    e.preventDefault();
                    router.push(p.href);
                    window.setTimeout(() => { if (window.location.pathname !== targetPath) window.location.assign(p.href); }, 700);
                  }
                }}
                aria-current={isActiva ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-95 whitespace-nowrap ${embebido
                    ? 'py-1.5 px-1'
                    : 'py-2 px-0.5 sm:px-2 lg:flex-row lg:gap-1.5 lg:py-2.5 lg:px-3.5'
                  } ${isActiva ? 'text-primary' : 'text-secondary hover:text-on-surface'
                  }`}
              >
                <span
                  className="material-symbols-outlined text-[19px] lg:text-[20px]"
                  style={isActiva ? { fontVariationSettings: "'FILL' 1" } : undefined}
                >
                  {p.icon}
                </span>
                <span className="font-label-md text-[9.5px] sm:text-[10px] lg:text-xs font-extrabold uppercase tracking-tight lg:tracking-wider">
                  {p.label}
                </span>
                {isActiva && <span className="absolute bottom-0 inset-x-2 lg:inset-x-3 h-[2.5px] rounded-full bg-primary" />}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Buscador de Market + selector de ciudad móvil */}
      <div className={embebido ? 'w-full' : 'w-full lg:flex-1 shrink-0 flex items-center gap-2'}>
        <form
          onSubmit={manejarBuscar}
          className="flex-1 min-w-0"
        >
          <div className="relative flex items-center w-full">
            <span className="material-symbols-outlined absolute left-3.5 text-secondary/70 text-[19px] pointer-events-none">
              search
            </span>
            <input
              type="text"
              value={texto}
              onChange={(e) => {
                const val = e.target.value;
                setTexto(val);
                if (!val && qParam) {
                  router.push(vista ? `/explore?vista=${vista}` : '/explore');
                }
              }}
              placeholder="Buscar productos, tiendas o servicios…"
              className={`w-full pl-10 pr-9 rounded-2xl bg-white border border-surface-container-highest text-on-surface placeholder:text-secondary/70 focus:outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/15 transition-all shadow-[0_2px_10px_rgba(0,0,0,0.03)] ${embebido ? 'h-10 text-sm' : 'h-10 lg:h-11 text-sm'
                }`}
            />
            {texto ? (
              <button
                type="button"
                onClick={limpiar}
                className="absolute right-3 w-6 h-6 rounded-full bg-surface-container-low text-secondary flex items-center justify-center hover:text-on-surface hover:bg-surface-container-high active:scale-90 transition"
                title="Limpiar búsqueda"
              >
                <span className="material-symbols-outlined text-[15px]">close</span>
              </button>
            ) : null}
          </div>
        </form>

        {!embebido && (
          <div className="lg:hidden shrink-0">
            <CitySwitcher variant="pill" />
          </div>
        )}
      </div>
    </div>
  );

  if (embebido) {
    return (
      <nav aria-label="Secciones del Market" className="w-full">
        {contenido}
      </nav>
    );
  }

  return (
    <nav
      aria-label="Secciones del Market"
      className="max-w-[1440px] mx-auto w-full px-2 sm:px-container-margin lg:px-6 pt-0 sm:pt-3"
    >
      {contenido}
    </nav>
  );
}

// useSearchParams exige un Suspense a su alrededor al compilar.
export default function MarketSecciones({ embebido = false }: { embebido?: boolean }) {
  return (
    <Suspense fallback={null}>
      <Barra embebido={embebido} />
    </Suspense>
  );
}
