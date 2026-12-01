'use client';

// Las tres partes del Market, como pestañas arriba de la página + buscador en la misma fila:
//  · Explorar  → /explore: categorías principales y tiendas destacadas
//  · Tiendas   → /market: el banner, las categorías y los recomendados (el Market de siempre)
//  · Servicios → /explore?vista=servicios: abogados, salud, gimnasios… (los negocios "serios")
// Cada una sigue siendo su propia página; esta barra las une y agrega el buscador del Market al costado.

import { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CitySwitcher } from '@/components/CityWaitlist';

const PESTANAS = [
  { id: 'explorar', href: '/explore', label: 'Explorar', icon: 'explore' },
  { id: 'tiendas', href: '/market', label: 'Productos', icon: 'shopping_bag' },
  { id: 'servicios', href: '/explore?vista=servicios', label: 'Servicios', icon: 'handyman' },
];

function Barra({ embebido = false }: { embebido?: boolean }) {
  const pathname = usePathname() || '';
  const router = useRouter();
  const searchParams = useSearchParams();
  const vista = searchParams.get('vista');
  const qParam = searchParams.get('q') || '';
  const [texto, setTexto] = useState(qParam);

  useEffect(() => {
    setTexto(qParam);
  }, [qParam]);

  const activa = pathname.startsWith('/explore') ? (vista === 'servicios' ? 'servicios' : 'explorar') : 'tiendas';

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
    <div className={embebido ? 'flex flex-col gap-2.5' : 'flex flex-col lg:flex-row lg:items-center gap-3'}>
      {/* Pestañas: Explorar | Productos | Servicios (mismo estilo de Trabajos) */}
      <div
        className={
          embebido
            ? 'bg-white rounded-2xl border border-surface-container-highest shadow-[0_2px_8px_rgba(0,0,0,0.02)] overflow-hidden'
            : '-mx-2 sm:mx-0 bg-white sm:rounded-2xl sm:border sm:border-surface-container-highest border-b border-surface-container-high shadow-[0_2px_8px_rgba(0,0,0,0.02)] lg:shrink-0'
        }
      >
        <div className={embebido ? 'grid grid-cols-3' : 'grid grid-cols-3 lg:flex lg:items-center lg:gap-1 lg:px-2'}>
          {PESTANAS.map((p) => {
            const isActiva = activa === p.id;
            return (
              <Link
                key={p.id}
                href={p.href}
                onClick={(e) => {
                  // Explorar y Servicios son la MISMA página (/explore) con distinto ?vista. En producción el router de Next
                  // no navegaba de /explore?vista=servicios a /explore (el clic en Explorar no hacía nada), así que dentro
                  // de /explore se cambia la URL directamente; Next la sincroniza con useSearchParams.
                  if (p.href.startsWith('/explore') && pathname.startsWith('/explore') && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
                    e.preventDefault();
                    window.history.pushState(null, '', p.href);
                    return;
                  }
                  // Después de cambiar entre Explorar y Servicios (que cambia la URL a mano), el router de Next a veces no sigue un enlace a OTRA
                  // página (Productos): el toque no hacía nada. Se navega con el router y, si en un instante la dirección no cambió, se entra normal.
                  if (!p.href.startsWith('/explore') && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
                    e.preventDefault();
                    router.push(p.href);
                    window.setTimeout(() => { if (window.location.pathname !== p.href.split('?')[0]) window.location.assign(p.href); }, 700);
                  }
                }}
                aria-current={isActiva ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 transition-colors active:scale-95 whitespace-nowrap ${embebido
                    ? 'py-2 px-2'
                    : 'py-2.5 lg:flex-row lg:gap-2 lg:py-3 lg:px-4'
                  } ${isActiva ? 'text-primary' : 'text-secondary hover:text-on-surface'
                  }`}
              >
                <span
                  className="material-symbols-outlined text-[21px]"
                  style={isActiva ? { fontVariationSettings: "'FILL' 1" } : undefined}
                >
                  {p.icon}
                </span>
                <span className="font-label-md text-[10px] lg:text-xs font-extrabold uppercase tracking-wider">
                  {p.label}
                </span>
                {isActiva && <span className="absolute bottom-0 inset-x-3 h-[2.5px] rounded-full bg-primary" />}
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
            <span className="material-symbols-outlined absolute left-4 text-secondary/70 text-[20px] pointer-events-none">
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
              className={`w-full pl-11 pr-10 rounded-2xl bg-white border border-surface-container-highest text-on-surface placeholder:text-secondary/70 focus:outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/15 transition-all shadow-[0_2px_10px_rgba(0,0,0,0.03)] ${embebido ? 'h-11 text-sm' : 'h-12 text-sm'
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
      className="max-w-[1440px] mx-auto w-full px-2 sm:px-container-margin lg:px-6 pt-0 sm:pt-4"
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
