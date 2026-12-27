'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { StoreConfig } from '@/lib/stores.config';
import { analizarBusqueda, puntuarCoincidencia } from '@/lib/busqueda';
import { useTrackStoreSearch } from '@/lib/useTrackStoreSearch';
import { fetchProductosDeTienda } from '@/lib/catalogo';
import OtrosPrecios, { preciosDeProducto } from '@/templates/shared/OtrosPrecios';
import type { PreciosMoneda } from '@/lib/preciosMoneda';
import { getDemoProducts } from '@/lib/templates.config';
import { pedirDatosCliente } from '@/components/pedirDatosCliente';
import StoreFloatingActions from '@/components/StoreFloatingActions';
import { leerPresentaciones, Presentacion } from '@/lib/presentaciones';
import { fetchEventos } from '@/lib/eventos';
import { trackWhatsappClick } from '@/lib/trackWhatsapp';
import FotoCiclica from '../shared/FotoCiclica';

interface CarteleraTemplateProps {
  store: StoreConfig;
  initialProductId?: string;
}

export interface EventoItem {
  id: string;
  titulo: string;
  fechaTexto: string; // ej. "Viernes 03 de Octubre"
  diaNum: string;     // ej. "03"
  mesTexto: string;   // ej. "OCT"
  diaSemana: string;  // ej. "VIERNES"
  hora: string;       // ej. "10:00 PM"
  lugar?: string;
  flyer: string;
  genero?: string;    // ej. "Electro & Tech House"
  lineup?: string;    // ej. "Guest DJ Marco + Visual Light Show 360°"
  descripcion?: string;
  precioDesde: number;
  precioTexto?: string; // ej. "Desde S/ 30.00"
  entradas?: { label: string; price: number; aforo?: string }[];
  isDestacado?: boolean;
  statusBadge?: string; // ej. "PREVENTA 1 ACTIVA", "ÚLTIMOS BOXES"
  ordenFecha: string;  // YYYY-MM-DD para ordenar
}

interface ProductItem {
  id: string;
  title: string;
  price: number;
  originalPrice?: number;
  hasOffer?: boolean;
  category: string;
  image: string;
  images?: string[];
  description?: string;
  presentaciones?: Presentacion[];
  /** Precio en otras monedas, escrito por el dueño (lib/preciosMoneda.ts). */
  preciosMoneda?: PreciosMoneda;
}

// Eventos de muestra si la tienda o Supabase aún no tienen eventos propios
const DEMO_EVENTOS_CARTELERA: EventoItem[] = [
  {
    id: 'evt-1',
    titulo: 'NEON GLOW PARTY 2026',
    fechaTexto: 'Viernes 03 de Octubre',
    diaNum: '03',
    mesTexto: 'OCT',
    diaSemana: 'VIERNES',
    hora: '10:00 PM',
    lugar: 'Main Stage VIP',
    flyer: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=900&q=85',
    genero: 'Electro & Tech House',
    lineup: 'Guest DJ Marco + Visual Light Show 360°',
    descripcion: 'Pintura neón en puerta, cotillón lumínico, pulsera LED de regalo y la mejor selección de música electrónica hasta las 6:00 AM.',
    precioDesde: 30,
    precioTexto: 'Desde S/ 30.00',
    statusBadge: 'PREVENTA 1 ACTIVA',
    isDestacado: true,
    ordenFecha: '2026-10-03',
    entradas: [
      { label: 'General + 1 Trago', price: 30 },
      { label: 'VIP Fast Pass + Barra Libre 1h', price: 60 },
      { label: 'Box Platinum (8 Personas + 2 Botellas)', price: 750 },
    ],
  },
  {
    id: 'evt-2',
    titulo: 'NOCHE DE BELLAKEO & CLÁSICOS',
    fechaTexto: 'Sábado 04 de Octubre',
    diaNum: '04',
    mesTexto: 'OCT',
    diaSemana: 'SÁBADO',
    hora: '09:30 PM',
    lugar: 'Pista Central & Terraza',
    flyer: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=900&q=85',
    genero: 'Reggaeton 2000s & Éxitos Actuales',
    lineup: 'DJ Peligro Style + Animación en Vivo',
    descripcion: 'Todos los clásicos que te sabes de memoria. Promociones en baldes de cerveza y tragos antes de la medianoche.',
    precioDesde: 25,
    precioTexto: 'Desde S/ 25.00',
    statusBadge: 'ÚLTIMOS BOXES',
    isDestacado: true,
    ordenFecha: '2026-10-04',
    entradas: [
      { label: 'General Preventa', price: 25 },
      { label: 'VIP Segundo Nivel', price: 50 },
      { label: 'Box Gold (10 Personas + 2 Whisky)', price: 850 },
    ],
  },
  {
    id: 'evt-3',
    titulo: 'FIESTA RETRO 90S & 2000S LIVE',
    fechaTexto: 'Viernes 17 de Octubre',
    diaNum: '17',
    mesTexto: 'OCT',
    diaSemana: 'VIERNES',
    hora: '10:00 PM',
    lugar: 'Terraza Lounge',
    flyer: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=900&q=85',
    genero: 'Rock, Pop Latino & Disco Hits',
    lineup: 'Banda en Vivo + DJ Set Retro',
    descripcion: 'Un viaje en el tiempo con lo mejor del pop, rock y dance de dos décadas doradas con sonido y luces retro.',
    precioDesde: 35,
    precioTexto: 'Desde S/ 35.00',
    statusBadge: 'CONFIRMADO',
    isDestacado: false,
    ordenFecha: '2026-10-17',
    entradas: [
      { label: 'Entrada General', price: 35 },
      { label: 'Mesa Alta Reservada (4 personas)', price: 200 },
    ],
  },
  {
    id: 'evt-4',
    titulo: 'HALLOWEEN HORROR FEST (EDICIÓN ESPECIAL)',
    fechaTexto: 'Sábado 31 de Octubre',
    diaNum: '31',
    mesTexto: 'OCT',
    diaSemana: 'SÁBADO',
    hora: '09:00 PM',
    lugar: 'Discoteca Completa (2 Zonas)',
    flyer: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=900&q=85',
    genero: 'Crossover, Pachanga & Top Hits',
    lineup: 'Premio S/ 2,000 al Mejor Disfraz + 3 DJs en Cabina',
    descripcion: 'La fiesta temática más grande del año. Decoración inmersiva de terror, máquinas de humo criogénico y barra libre para los mejores disfraces.',
    precioDesde: 40,
    precioTexto: 'Desde S/ 40.00',
    statusBadge: 'EVENTO EXCLUSIVO',
    isDestacado: true,
    ordenFecha: '2026-10-31',
    entradas: [
      { label: 'Early Bird General', price: 40 },
      { label: 'VIP Pass All Night', price: 80 },
      { label: 'Box Ultra Lounge (12 Personas + All Inclusive)', price: 1200 },
    ],
  },
  {
    id: 'evt-5',
    titulo: 'URBAN FESTIVAL NOCHE BLANCA',
    fechaTexto: 'Viernes 14 de Noviembre',
    diaNum: '14',
    mesTexto: 'NOV',
    diaSemana: 'VIERNES',
    hora: '10:00 PM',
    lugar: 'Open Air Stage',
    flyer: 'https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?w=900&q=85',
    genero: 'Trap, Reggaeton & Perreo',
    lineup: 'DJs Nacionales Invitados + Show de Láseres',
    descripcion: 'Dress code blanco obligatorio. 8 horas de fiesta continua con la mejor acústica de la ciudad.',
    precioDesde: 35,
    precioTexto: 'Desde S/ 35.00',
    statusBadge: 'NUEVA FECHA',
    isDestacado: false,
    ordenFecha: '2026-11-14',
    entradas: [
      { label: 'General White Pass', price: 35 },
      { label: 'VIP Lounge Pass', price: 70 },
      { label: 'Box Stage White', price: 900 },
    ],
  },
];

export default function CarteleraTemplate({ store, initialProductId }: CarteleraTemplateProps) {
  // Vista: 'inicio' (Carrusel de próximos eventos + Carta debajo) o 'cartelera_completa' (Apartado cronológico)
  const [vista, setVista] = useState<'inicio' | 'cartelera_completa'>('inicio');

  // Ref del carrusel horizontal
  const carouselRef = useRef<HTMLDivElement>(null);

  // Eventos state
  const [eventosLista, setEventosLista] = useState<EventoItem[]>(DEMO_EVENTOS_CARTELERA);
  const [searchEventoQuery, setSearchEventoQuery] = useState('');

  // Modal de Evento Seleccionado
  const [eventoSeleccionado, setEventoSeleccionado] = useState<EventoItem | null>(null);
  const [entradaSeleccionada, setEntradaSeleccionada] = useState<string>('');
  const [cantEntradas, setCantEntradas] = useState(1);

  // Productos de la carta / botellas
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [supabaseProducts, setSupabaseProducts] = useState<ProductItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [selectedSize, setSelectedSize] = useState('');
  const [detailQty, setDetailQty] = useState(1);

  // Cart State (soporta entradas y bebidas/boxes)
  const [cart, setCart] = useState<
    {
      isTicket?: boolean;
      ticketDetails?: { eventTitle: string; eventDate: string; ticketType: string };
      product: ProductItem;
      quantity: number;
      size?: string;
      unitPrice?: number;
    }[]
  >([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const theme = store.theme;
  const primaryColor = theme?.primary || '#8b5cf6'; // Violeta eléctrico
  const secondaryColor = theme?.secondary || '#06b6d4'; // Cyan neon

  const cerrarProducto = () => {
    setSelectedProduct(null);
    if (typeof window !== 'undefined' && window.location.pathname.includes('/producto/')) {
      window.history.pushState(null, '', `/${store.slug}`);
    }
  };

  // Cargar productos y eventos
  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      try {
        // 1. Cargar productos de la tienda
        const prods = await fetchProductosDeTienda(store.slug);
        if (isMounted && prods && prods.length > 0) {
          const formatted: ProductItem[] = prods.map((p) => ({
            id: String(p.id),
            title: p.name,
            price: Number(p.price) || 0,
            originalPrice: p.price_anterior > 0 ? Number(p.price_anterior) : Number(p.price) || 0,
            hasOffer: Boolean(p.price_anterior && Number(p.price_anterior) > Number(p.price)),
            category: (p.category || 'botellas').toLowerCase(),
            image: p.image || 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800&q=80',
            images: Array.isArray(p.images) && p.images.length > 1 ? p.images : undefined,
            description: p.description || '',
            presentaciones: leerPresentaciones(p.presentaciones),
            preciosMoneda: p.preciosMoneda,
          }));
          setSupabaseProducts(formatted);
          if (initialProductId) {
            const initP = formatted.find((x) => String(x.id) === String(initialProductId));
            if (initP) {
              setSelectedProduct(initP);
              setDetailQty(1);
              if (initP.presentaciones && initP.presentaciones.length > 0) {
                setSelectedSize(initP.presentaciones[0].label);
              }
            }
          }
        }

        // 2. Cargar eventos
        // Si es el preview de la plantilla demo ('cartelera'), usar los demo eventos nocturnos
        if (store.slug === 'cartelera' || store.slug === 'preview/cartelera') {
          if (isMounted) setEventosLista(DEMO_EVENTOS_CARTELERA);
          return;
        }

        const evts = await fetchEventos();
        if (isMounted) {
          const nom = (store.name || '').toLowerCase().trim();
          const slug = (store.slug || '').toLowerCase().trim();

          const matchTienda = evts.filter((e) => {
            const org = (e.organiza || '').toLowerCase().trim();
            return org.length > 2 && (org.includes(nom) || org.includes(slug) || (nom.length > 3 && nom.includes(org)));
          });

          if (matchTienda.length > 0) {
            const formateados: EventoItem[] = matchTienda.map((e) => {
              const precioNum = parseFloat(e.precio.replace(/[^\d.]/g, '')) || 25;
              return {
                id: e.id,
                titulo: e.titulo,
                fechaTexto: `${e.dia} de ${e.mes}`,
                diaNum: e.dia || '01',
                mesTexto: (e.mes || 'OCT').toUpperCase().slice(0, 3),
                diaSemana: 'EVENTO',
                hora: '09:00 PM',
                lugar: e.lugar || store.zona || 'Local Principal',
                flyer: e.img || store.heroImage || 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800&q=80',
                genero: e.cat,
                lineup: e.organiza || store.name,
                descripcion: e.descripcion || 'Entradas oficiales disponibles por WhatsApp.',
                precioDesde: precioNum,
                precioTexto: e.precio || `Desde S/ ${precioNum.toFixed(2)}`,
                statusBadge: e.destacado ? 'DESTACADO' : 'CONFIRMADO',
                isDestacado: Boolean(e.destacado),
                ordenFecha: e.fecha || '2026-12-31',
                entradas: [
                  { label: 'Entrada General', price: precioNum },
                  { label: 'Entrada VIP', price: Math.round(precioNum * 1.8) },
                  { label: 'Box Exclusivo (8 personas)', price: Math.round(precioNum * 10) },
                ],
              };
            });
            setEventosLista(formateados);
          } else {
            // Verificar si el dueño subió productos con categoría 'evento' o 'eventos'
            const prodsEventos = (prods || []).filter((p) => {
              const cat = (p.category || '').toLowerCase();
              return cat.includes('evento') || cat.includes('concierto') || cat.includes('fecha') || cat.includes('entrada');
            });

            if (prodsEventos.length > 0) {
              const formateadosDesdeProds: EventoItem[] = prodsEventos.map((p, idx) => {
                const presentaciones = leerPresentaciones(p.presentaciones);
                return {
                  id: `prod-evt-${p.id}`,
                  titulo: p.name,
                  fechaTexto: 'Próxima Fecha',
                  diaNum: String(idx + 1).padStart(2, '0'),
                  mesTexto: 'FEST',
                  diaSemana: 'NOCHE',
                  hora: '10:00 PM',
                  lugar: store.direccion || store.zona || 'Local',
                  flyer: p.image || store.heroImage,
                  genero: p.category,
                  lineup: store.name,
                  descripcion: p.description || 'Reserva tus entradas con anticipación.',
                  precioDesde: Number(p.price) || 30,
                  precioTexto: `Desde S/ ${Number(p.price).toFixed(2)}`,
                  statusBadge: 'DISPONIBLE',
                  isDestacado: true,
                  ordenFecha: `2026-10-0${idx + 1}`,
                  entradas:
                    presentaciones.length > 0
                      ? presentaciones.map((pr) => ({ label: pr.label, price: pr.price }))
                      : [{ label: 'Entrada General', price: Number(p.price) || 30 }],
                };
              });
              setEventosLista(formateadosDesdeProds);
            } else {
              setEventosLista(DEMO_EVENTOS_CARTELERA);
            }
          }
        }
      } catch (err) {
        console.error('Error cargando cartelera:', err);
        setEventosLista(DEMO_EVENTOS_CARTELERA);
      }
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, [store.slug, store.name, store.heroImage, store.zona, store.direccion]);

  // Lista de productos para la carta
  const allProducts = useMemo<ProductItem[]>(() => {
    if (supabaseProducts.length > 0) return supabaseProducts;
    const demoList = (store as any).demoProducts || getDemoProducts(store.template || 'cartelera');
    if (demoList && demoList.length > 0) {
      return demoList.map((p: any, idx: number) => ({
        id: `demo-${idx + 1}`,
        title: p.name,
        price: p.price,
        originalPrice: p.originalPrice || p.price,
        hasOffer: Boolean(p.originalPrice && p.originalPrice > p.price),
        category: (p.category || 'botellas').toLowerCase(),
        image: p.image,
        description: p.description || '',
        presentaciones: p.presentaciones || [
          { label: 'Botella Sola', price: p.price },
          { label: 'Combo + 2 Red Bull', price: p.price + 30 },
        ],
      }));
    }
    return [];
  }, [supabaseProducts, (store as any).demoProducts, store.template]);

  // Eventos ordenados cronológicamente por fecha (del más próximo al más lejano)
  const eventosOrdenados = useMemo(() => {
    return [...eventosLista].sort((a, b) => (a.ordenFecha || '').localeCompare(b.ordenFecha || ''));
  }, [eventosLista]);

  const eventoAnalizado = useMemo(() => analizarBusqueda(searchEventoQuery), [searchEventoQuery]);

  // Filtrado de eventos para la vista de Cartelera Completa
  const eventosFiltradosCartelera = useMemo(() => {
    if (!eventoAnalizado.norm) return eventosOrdenados;
    return eventosOrdenados.filter(
      (e) =>
        puntuarCoincidencia(eventoAnalizado, {
          name: e.titulo,
          category: e.genero,
          extra: `${e.lineup || ''} ${e.fechaTexto || ''}`,
        }) > 0
    );
  }, [eventosOrdenados, eventoAnalizado]);
  useTrackStoreSearch(searchEventoQuery, eventosFiltradosCartelera.length, store.slug, eventosOrdenados.length > 0);

  // Categorías de la carta con productos (SOLO las que realmente tienen items)
  const categoriasCarta = useMemo(() => {
    const categoriasConProductos = new Set(
      allProducts.map((p) => (p.category || '').toLowerCase().trim()).filter(Boolean)
    );

    if ((store.categories || []).length > 0) {
      const filtradas = store.categories.filter((c) => {
        const slug = (c.href || '').toLowerCase().trim();
        const nom = (c.name || '').toLowerCase().trim();
        return categoriasConProductos.has(slug) || categoriasConProductos.has(nom);
      });
      if (filtradas.length > 0) {
        return filtradas.map((c) => ({
          id: (c.href || '').toLowerCase().trim(),
          label: c.name,
          icon: c.icon || 'nightlife',
        }));
      }
    }

    const unicas = [...categoriasConProductos];
    return unicas.map((c) => ({
      id: c,
      label: c.charAt(0).toUpperCase() + c.slice(1),
      icon: 'liquor',
    }));
  }, [store.categories, allProducts]);

  const busquedaAnalizada = useMemo(() => analizarBusqueda(searchQuery), [searchQuery]);

  // Filtrado de carta
  const productosFiltrados = useMemo(() => {
    return allProducts.filter((prod) => {
      const prodCat = (prod.category || '').toLowerCase().trim();
      const matchedCategory = categoriasCarta.find((c) => c.id === activeCategory);
      const matchCategory =
        activeCategory === 'all' ||
        (!matchedCategory
          ? prodCat === activeCategory
          : prodCat === matchedCategory.id || prodCat === matchedCategory.label.toLowerCase().trim());
      const matchSearch =
        !busquedaAnalizada.norm ||
        puntuarCoincidencia(busquedaAnalizada, {
          name: prod.title,
          category: prod.category,
          description: prod.description,
        }) > 0;
      return matchCategory && matchSearch;
    });
  }, [allProducts, activeCategory, busquedaAnalizada, categoriasCarta]);
  useTrackStoreSearch(searchQuery, productosFiltrados.length, store.slug, allProducts.length > 0);

  // Scroll horizontal en carrusel
  const scrollCarrusel = (direction: 'left' | 'right') => {
    if (carouselRef.current) {
      const offset = direction === 'left' ? -320 : 320;
      carouselRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    }
  };

  // Abrir modal de evento
  const abrirModalEvento = (evento: EventoItem) => {
    setEventoSeleccionado(evento);
    setCantEntradas(1);
    if (evento.entradas && evento.entradas.length > 0) {
      setEntradaSeleccionada(evento.entradas[0].label);
    } else {
      setEntradaSeleccionada('General');
    }
  };

  // Carrito de compras y reservas
  const agregarEntradaAlCarrito = (evento: EventoItem, tipoEntrada: string, cantidad: number) => {
    const matched = (evento.entradas || []).find((e) => e.label === tipoEntrada);
    const unitPrice = matched ? matched.price : evento.precioDesde;

    const pseudoProduct: ProductItem = {
      id: `ticket-${evento.id}-${tipoEntrada}`,
      title: `Entrada: ${evento.titulo}`,
      price: unitPrice,
      category: 'entradas',
      image: evento.flyer,
      description: `Evento: ${evento.fechaTexto} · ${tipoEntrada}`,
    };

    setCart((prev) => {
      const exist = prev.find(
        (item) => item.isTicket && item.ticketDetails?.eventTitle === evento.titulo && item.size === tipoEntrada
      );
      if (exist) {
        return prev.map((item) =>
          item.isTicket && item.ticketDetails?.eventTitle === evento.titulo && item.size === tipoEntrada
            ? { ...item, quantity: item.quantity + cantidad }
            : item
        );
      }
      return [
        ...prev,
        {
          isTicket: true,
          ticketDetails: {
            eventTitle: evento.titulo,
            eventDate: evento.fechaTexto,
            ticketType: tipoEntrada,
          },
          product: pseudoProduct,
          quantity: cantidad,
          size: tipoEntrada,
          unitPrice,
        },
      ];
    });

    setEventoSeleccionado(null);
    setIsCartOpen(true);
  };

  const agregarProductoAlCarrito = (prod: ProductItem, size?: string, unitPrice?: number, qty = 1) => {
    const finalPrice = unitPrice ?? prod.price;
    setCart((prev) => {
      const existing = prev.find((item) => !item.isTicket && item.product.id === prod.id && item.size === size);
      if (existing) {
        return prev.map((item) =>
          !item.isTicket && item.product.id === prod.id && item.size === size
            ? { ...item, quantity: item.quantity + qty }
            : item
        );
      }
      return [...prev, { product: prod, quantity: qty, size, unitPrice: finalPrice }];
    });
    setSelectedProduct(null);
  };

  const cartItemsCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartTotal = cart.reduce((acc, item) => acc + (item.unitPrice ?? item.product.price) * item.quantity, 0);

  // Enviar pedido o reserva por WhatsApp
  const handleCheckoutWhatsApp = async () => {
    if (cart.length === 0) return;
    const datos = await pedirDatosCliente({
      titulo: 'Reserva de Entradas & Pedido',
      color: primaryColor,
      pedirEntrega: false,
    });
    if (!datos) return;

    let mensaje = `👋 ¡Hola *${store.name}*! Quiero confirmar mi reserva:\n\n`;

    const tickets = cart.filter((i) => i.isTicket);
    const tragos = cart.filter((i) => !i.isTicket);

    if (tickets.length > 0) {
      mensaje += `🎟️ *ENTRADAS & EVENTOS:*\n`;
      tickets.forEach((t) => {
        const sub = (t.unitPrice || 0) * t.quantity;
        mensaje += `• ${t.quantity}x ${t.ticketDetails?.eventTitle}\n  (${t.ticketDetails?.eventDate} - ${t.size}) → S/ ${sub.toFixed(2)}\n`;
      });
      mensaje += `\n`;
    }

    if (tragos.length > 0) {
      mensaje += `🍾 *CARTA / BOTELLAS & BOXES:*\n`;
      tragos.forEach((p) => {
        const sub = (p.unitPrice || 0) * p.quantity;
        mensaje += `• ${p.quantity}x ${p.product.title}${p.size ? ` (${p.size})` : ''} → S/ ${sub.toFixed(2)}\n`;
      });
      mensaje += `\n`;
    }

    mensaje += `💰 *TOTAL A PAGAR:* S/ ${cartTotal.toFixed(2)}\n\n`;
    mensaje += `👤 *Nombre:* ${datos.nombre}\n`;
    if (datos.telefono) mensaje += `📱 *Teléfono:* ${datos.telefono}\n`;

    const wspNum = store.whatsapp || '51987654321';
    trackWhatsappClick({ slug: store.slug, tipo: 'pedido', metadata: { tienda: store.name, plantilla: 'cartelera' } });
    const url = `https://wa.me/${wspNum.replace(/\D/g, '')}?text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank');
  };

  const whatsappReservaDirecta = (evento: EventoItem) => {
    const wsp = (store.whatsapp || '51987654321').replace(/\D/g, '');
    trackWhatsappClick({ slug: store.slug, tipo: 'contacto', metadata: { tienda: store.name, evento: evento.titulo, plantilla: 'cartelera' } });
    const txt = `¡Hola *${store.name}*! Quiero información y reservar entradas para el evento:\n\n🔥 *${evento.titulo}*\n📅 Fecha: ${evento.fechaTexto}\n🕒 Hora: ${evento.hora}\n\n¿Tienen boxes y preventas disponibles?`;
    window.open(`https://wa.me/${wsp}?text=${encodeURIComponent(txt)}`, '_blank');
  };

  return (
    <div className="min-h-screen bg-[#07070a] text-slate-100 flex flex-col font-sans selection:bg-purple-500 selection:text-white pb-24">
      {/* ── HEADER SUPERIOR ────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-[#09090f]/95 backdrop-blur-md border-b border-white/10 px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {store.logoImage || store.iconImage ? (
              <img
                src={store.logoImage || store.iconImage}
                alt={store.name}
                className="w-10 h-10 rounded-xl object-cover border border-purple-500/40 shadow-[0_0_10px_rgba(139,92,246,0.3)] shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-600 to-cyan-500 flex items-center justify-center text-white font-black text-lg shrink-0 shadow-lg">
                {store.name.charAt(0)}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-black text-sm sm:text-base tracking-wide truncate text-white uppercase">
                  {store.name}
                </h1>
                <span className="flex h-2 w-2 relative shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              </div>
              <p className="text-[11px] text-purple-300/80 truncate">
                Cartelera Oficial & Reservas VIP
              </p>
            </div>
          </div>

          {/* Botón Carrito / Entradas */}
          <div className="flex items-center gap-2.5">
            {store.whatsapp && (
              <a
                href={`https://wa.me/${store.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                  `Hola ${store.name}, tengo una consulta sobre sus eventos.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackWhatsappClick({ slug: store.slug, tipo: 'contacto', metadata: { tienda: store.name, plantilla: 'cartelera' } })}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-950/60 border border-purple-500/30 text-purple-200 hover:bg-purple-900/60 text-xs font-bold transition-all"
              >
                <span className="material-symbols-outlined text-sm text-emerald-400">chat</span>
                <span>WhatsApp</span>
              </a>
            )}

            <button
              onClick={() => setIsCartOpen(true)}
              className="relative flex items-center gap-2 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-full text-white transition-all active:scale-95 shadow-[0_0_20px_rgba(139,92,246,0.35)] cursor-pointer hover:brightness-110"
              style={{
                background: `linear-gradient(135deg, ${primaryColor} 0%, #4f46e5 100%)`,
              }}
            >
              <span className="material-symbols-outlined text-lg sm:text-xl">confirmation_number</span>
              <span className="text-xs sm:text-sm font-black">{cartItemsCount}</span>
              {cartTotal > 0 && (
                <span className="hidden sm:inline text-xs font-bold border-l border-white/20 pl-2">
                  S/ {cartTotal.toFixed(2)}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* ── PORTADA 100% VISUAL Y LIMPIA (SIN TEXTO ENCIMA) ─────────── */}
      <section className="w-full bg-[#050508] border-b border-white/5">
        <div className="max-w-6xl mx-auto px-0 sm:px-4 sm:py-4">
          <div className="w-full overflow-hidden sm:rounded-3xl shadow-2xl bg-black relative border border-white/5">
            <StoreFloatingActions store={store} />
            <img
              src={store.heroImage || 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=1600&q=85'}
              alt={store.heroAlt || store.name}
              className="w-full h-auto max-h-[520px] object-cover object-center block"
            />
          </div>
        </div>
      </section>

      {/* ── TICKER DE CARTELERA & ESTADO ───────────────────────────── */}
      <section className="bg-gradient-to-r from-purple-950 via-[#100a1c] to-purple-950 border-b border-purple-500/20 py-2.5 overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-purple-200/90 gap-6 overflow-x-auto scrollbar-none whitespace-nowrap">
          <span className="flex items-center gap-1.5 shrink-0">
            <span className="material-symbols-outlined text-sm text-yellow-400">calendar_month</span>
            <span>Cartelera de Fechas & Conciertos</span>
          </span>
          <span className="text-white/20">•</span>
          <span className="flex items-center gap-1.5 shrink-0">
            <span className="material-symbols-outlined text-sm text-cyan-400">confirmation_number</span>
            <span>Preventa Digital & Boxes</span>
          </span>
          <span className="text-white/20">•</span>
          <span className="flex items-center gap-1.5 shrink-0">
            <span className="material-symbols-outlined text-sm text-pink-400">stars</span>
            <span>Atención VIP & Lounge</span>
          </span>
          <span className="text-white/20">•</span>
          <span className="flex items-center gap-1.5 shrink-0">
            <span className="material-symbols-outlined text-sm text-emerald-400">verified</span>
            <span>Ingreso Seguro +18</span>
          </span>
        </div>
      </section>

      {/* ── TABS RÁPIDAS DE NAVEGACIÓN ─────────────────────────────── */}
      <section className="sticky top-[57px] z-30 bg-[#09090f]/95 backdrop-blur-md border-b border-white/10 py-2.5 px-4 shadow-xl">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setVista('inicio')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                vista === 'inicio'
                  ? 'bg-purple-600 text-white shadow-[0_0_15px_rgba(139,92,246,0.5)] border border-purple-400'
                  : 'bg-white/5 text-gray-400 hover:text-white border border-white/5'
              }`}
            >
              <span className="material-symbols-outlined text-sm">home</span>
              <span>Inicio & Carta</span>
            </button>

            <button
              onClick={() => setVista('cartelera_completa')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                vista === 'cartelera_completa'
                  ? 'bg-purple-600 text-white shadow-[0_0_15px_rgba(139,92,246,0.5)] border border-purple-400'
                  : 'bg-white/5 text-gray-400 hover:text-white border border-white/5'
              }`}
            >
              <span className="material-symbols-outlined text-sm">calendar_month</span>
              <span>Cartelera Completa ({eventosOrdenados.length})</span>
            </button>
          </div>

          {vista === 'inicio' && (
            <button
              onClick={() => setVista('cartelera_completa')}
              className="hidden sm:flex items-center gap-1 text-xs font-bold text-purple-300 hover:text-purple-200 transition-colors"
            >
              <span>Ver todas las fechas</span>
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </button>
          )}
        </div>
      </section>

      {/* ── CUERPO PRINCIPAL ────────────────────────────────────────── */}
      <main className="max-w-6xl mx-auto px-4 py-6 w-full flex-1">
        {/* ══════════════════════════════════════════════════════════════
            VISTA 1: INICIO (CARRUSEL HORIZONTAL HACIA LA DERECHA + CARTA)
           ══════════════════════════════════════════════════════════════ */}
        {vista === 'inicio' && (
          <div className="space-y-10">
            {/* ── 1. CARRUSEL HORIZONTAL DE PRÓXIMOS EVENTOS ───────────── */}
            <section className="space-y-4">
              {/* Header de la sección de eventos */}
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-purple-500/20 text-purple-400">
                      <span className="material-symbols-outlined text-sm">bolt</span>
                    </span>
                    <h2 className="text-lg sm:text-xl font-black text-white uppercase tracking-tight">
                      Próximos Eventos
                    </h2>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-950 border border-purple-500/30 text-purple-300 font-extrabold">
                      FECHAS CERCANAS
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">
                    Desliza hacia la derecha para ver los eventos más próximos de este mes.
                  </p>
                </div>

                {/* Controles y Botón Ver Más */}
                <div className="flex items-center gap-2">
                  <div className="hidden sm:flex items-center gap-1">
                    <button
                      onClick={() => scrollCarrusel('left')}
                      className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-white flex items-center justify-center transition-all cursor-pointer"
                      title="Anterior"
                    >
                      <span className="material-symbols-outlined text-base">chevron_left</span>
                    </button>
                    <button
                      onClick={() => scrollCarrusel('right')}
                      className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-white flex items-center justify-center transition-all cursor-pointer"
                      title="Siguiente"
                    >
                      <span className="material-symbols-outlined text-base">chevron_right</span>
                    </button>
                  </div>

                  <button
                    onClick={() => setVista('cartelera_completa')}
                    className="px-3.5 py-1.5 rounded-xl bg-purple-950/70 hover:bg-purple-900/80 border border-purple-500/30 text-purple-300 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>Ver más</span>
                    <span className="material-symbols-outlined text-sm">arrow_forward</span>
                  </button>
                </div>
              </div>

              {/* Contenedor del Carrusel Horizontal */}
              <div
                ref={carouselRef}
                className="flex gap-4 overflow-x-auto scrollbar-none snap-x snap-mandatory py-2 px-1"
                style={{ scrollBehavior: 'smooth' }}
              >
                {eventosOrdenados.map((evt) => (
                  <div
                    key={evt.id}
                    className="w-[270px] sm:w-[290px] shrink-0 snap-start bg-[#12121c] border border-white/10 hover:border-purple-500/50 rounded-2xl overflow-hidden shadow-xl transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between group relative"
                  >
                    {/* Badge de Estado en el flyer */}
                    {evt.statusBadge && (
                      <div className="absolute top-3 right-3 z-10">
                        <span className="px-2.5 py-1 rounded-full bg-black/80 backdrop-blur-md border border-purple-500/40 text-purple-300 text-[10px] font-black uppercase tracking-wider shadow-lg">
                          {evt.statusBadge}
                        </span>
                      </div>
                    )}

                    {/* Flyer con Aspect Ratio 4:5 estilo Afiche */}
                    <div
                      onClick={() => abrirModalEvento(evt)}
                      className="aspect-[4/5] w-full overflow-hidden bg-black/40 relative cursor-pointer"
                    >
                      <img
                        src={evt.flyer}
                        alt={evt.titulo}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#12121c] via-transparent to-black/20" />

                      {/* Fecha Destacada Estilo Calendario Neón */}
                      <div className="absolute bottom-3 left-3 z-10 flex items-center gap-2.5 bg-black/85 backdrop-blur-md border border-purple-500/40 px-3 py-1.5 rounded-xl shadow-2xl">
                        <div className="text-center pr-2 border-r border-white/20">
                          <span className="block text-[9px] font-black uppercase tracking-widest text-purple-400">
                            {evt.mesTexto}
                          </span>
                          <span className="block text-xl font-black text-white leading-none">
                            {evt.diaNum}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] font-black uppercase tracking-wider text-white">
                            {evt.diaSemana}
                          </span>
                          <span className="block text-[9px] text-gray-400">
                            {evt.hora}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Info de la tarjeta del carrusel */}
                    <div className="p-3.5 flex-1 flex flex-col justify-between">
                      <div>
                        {evt.genero && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400 block mb-1">
                            {evt.genero}
                          </span>
                        )}

                        <h3
                          onClick={() => abrirModalEvento(evt)}
                          className="text-sm sm:text-base font-black text-white hover:text-purple-300 transition-colors cursor-pointer line-clamp-1 leading-snug"
                        >
                          {evt.titulo}
                        </h3>

                        {evt.lineup && (
                          <p className="text-[11px] text-cyan-300 font-bold mt-1 truncate">
                            {evt.lineup}
                          </p>
                        )}
                      </div>

                      {/* Precios y Botón de Acción */}
                      <div className="pt-3 mt-3 border-t border-white/10 flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[9px] text-gray-400 block uppercase font-bold">
                            Entradas
                          </span>
                          <span className="text-sm font-black text-white">
                            {evt.precioTexto || `S/ ${evt.precioDesde.toFixed(2)}`}
                          </span>
                        </div>

                        <button
                          onClick={() => abrirModalEvento(evt)}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-[11px] font-black uppercase tracking-wider shadow-md transition-all active:scale-95 cursor-pointer"
                        >
                          Entradas
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Tarjeta especial al final del carrusel: "Ver Cartelera Completa" */}
                <div
                  onClick={() => setVista('cartelera_completa')}
                  className="w-[200px] shrink-0 snap-start bg-gradient-to-b from-[#141424] to-[#0c0c16] border border-dashed border-purple-500/40 hover:border-purple-400 rounded-2xl flex flex-col items-center justify-center p-6 text-center cursor-pointer transition-all hover:scale-102 group shadow-xl"
                >
                  <div className="w-14 h-14 rounded-full bg-purple-600/20 border border-purple-500/40 flex items-center justify-center text-purple-300 group-hover:scale-110 group-hover:bg-purple-600 group-hover:text-white transition-all shadow-[0_0_15px_rgba(139,92,246,0.3)] mb-3">
                    <span className="material-symbols-outlined text-2xl">calendar_month</span>
                  </div>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider">
                    Ver Cartelera Completa
                  </h4>
                  <p className="text-[11px] text-gray-400 mt-1">
                    Todas las {eventosOrdenados.length} fechas en orden cronológico
                  </p>
                  <span className="mt-4 px-3 py-1.5 rounded-xl bg-white/10 text-white text-[11px] font-bold flex items-center gap-1 group-hover:bg-purple-600 transition-colors">
                    <span>Ver más</span>
                    <span className="material-symbols-outlined text-xs">arrow_forward</span>
                  </span>
                </div>
              </div>
            </section>

            {/* ── 2. CARTA DE BOTELLAS, BOXES & BEBIDAS ────────────────── */}
            <section className="space-y-5 pt-4 border-t border-white/10">
              {/* Header de la Carta */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-pink-500/20 text-pink-400">
                      <span className="material-symbols-outlined text-sm">local_bar</span>
                    </span>
                    <h2 className="text-lg sm:text-xl font-black text-white uppercase tracking-tight">
                      Carta de Bebidas & Boxes VIP
                    </h2>
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Combos con energizantes, botellas premium, baldes de cerveza y atención a mesa o box.
                  </p>
                </div>

                {/* Buscador de tragos */}
                <div className="relative w-full sm:w-72">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-base">
                    search
                  </span>
                  <input
                    type="text"
                    placeholder="Buscar trago, box o botella..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 rounded-full bg-[#11111a] border border-white/10 text-white placeholder-gray-500 text-xs focus:outline-none focus:border-purple-500 transition-all"
                  />
                </div>
              </div>

              {/* Chips de Categorías de la Carta */}
              {categoriasCarta.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
                  <button
                    onClick={() => setActiveCategory('all')}
                    className={`px-4 py-2 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${
                      activeCategory === 'all'
                        ? 'bg-purple-600 text-white shadow-[0_0_12px_rgba(139,92,246,0.4)]'
                        : 'bg-[#12121c] text-gray-400 hover:text-white border border-white/10'
                    }`}
                  >
                    Todo ({allProducts.length})
                  </button>
                  {categoriasCarta.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setActiveCategory(c.id)}
                      className={`px-4 py-2 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                        activeCategory === c.id
                          ? 'bg-purple-600 text-white shadow-[0_0_12px_rgba(139,92,246,0.4)]'
                          : 'bg-[#12121c] text-gray-400 hover:text-white border border-white/10'
                      }`}
                    >
                      <span>{c.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Grilla de Productos */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {productosFiltrados.map((prod) => (
                  <div
                    key={prod.id}
                    className="bg-[#12121c] border border-white/10 hover:border-purple-500/40 rounded-2xl overflow-hidden shadow-lg transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between group"
                  >
                    <div
                      onClick={() => {
                        setSelectedProduct(prod);
                        setDetailQty(1);
                        if (prod.presentaciones && prod.presentaciones.length > 0) {
                          setSelectedSize(prod.presentaciones[0].label);
                        } else {
                          setSelectedSize('');
                        }
                      }}
                      className="aspect-square w-full overflow-hidden bg-black/40 relative cursor-pointer"
                    >
                      <FotoCiclica
                        fotos={prod.images?.length ? prod.images : [prod.image]}
                        alt={prod.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400 block">
                          {prod.category}
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-white line-clamp-2 mt-0.5">
                          {prod.title}
                        </h4>
                      </div>

                      <div className="pt-3 mt-2 border-t border-white/10 flex items-center justify-between gap-2">
                        <div>
                          {prod.presentaciones && prod.presentaciones.length > 0 && (
                            <span className="text-[9px] text-gray-400 block">Desde</span>
                          )}
                          <span className="text-sm font-black text-white">
                            S/ {prod.price.toFixed(2)}
                          </span>
                          <OtrosPrecios precios={preciosDeProducto(prod)} className="text-[10px] text-gray-400" />
                        </div>

                        <button
                          onClick={() => {
                            setSelectedProduct(prod);
                            setDetailQty(1);
                            if (prod.presentaciones && prod.presentaciones.length > 0) {
                              setSelectedSize(prod.presentaciones[0].label);
                            } else {
                              setSelectedSize('');
                            }
                          }}
                          className="w-8 h-8 rounded-xl bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-md"
                        >
                          <span className="material-symbols-outlined text-base">add</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            VISTA 2: APARTADO DE CARTELERA COMPLETA (ORDEN CRONOLÓGICO)
           ══════════════════════════════════════════════════════════════ */}
        {vista === 'cartelera_completa' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Header del Apartado Cronológico */}
            <div className="bg-[#11111a] border border-white/10 p-4 sm:p-6 rounded-3xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <button
                  onClick={() => setVista('inicio')}
                  className="flex items-center gap-1.5 text-xs font-bold text-purple-300 hover:text-white transition-colors self-start cursor-pointer px-3 py-1.5 rounded-full bg-white/5 border border-white/10"
                >
                  <span className="material-symbols-outlined text-base">arrow_back</span>
                  <span>Volver a la Tienda & Carta</span>
                </button>

                <span className="px-3 py-1.5 rounded-xl bg-purple-950/70 border border-purple-500/30 text-purple-300 text-xs font-bold self-start sm:self-auto">
                  {eventosOrdenados.length} Fechas Programadas
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase tracking-widest text-purple-400 font-black flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm">confirmation_number</span>
                  Cartelera Oficial en Orden Cronológico
                </span>
                <h2 className="text-xl sm:text-3xl font-black text-white uppercase tracking-tight mt-1">
                  Todos los Próximos Eventos
                </h2>
                <p className="text-xs sm:text-sm text-gray-400 mt-1 max-w-2xl leading-relaxed">
                  Consulta todas las fechas programadas organizadas del evento más próximo al más lejano. Selecciona cualquiera para ver tipos de entradas, aforo y reserva de boxes VIP.
                </p>
              </div>

              {/* Buscador de Eventos */}
              <div className="relative max-w-md pt-2">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-base">
                  search
                </span>
                <input
                  type="text"
                  placeholder="Buscar evento por artista, fiesta o fecha..."
                  value={searchEventoQuery}
                  onChange={(e) => setSearchEventoQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 rounded-full bg-[#181824] border border-white/15 text-white placeholder-gray-500 text-xs focus:outline-none focus:border-purple-500 transition-all"
                />
              </div>
            </div>

            {/* Grilla Completa de Fechas en Cronológico */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {eventosFiltradosCartelera.map((evt) => (
                <div
                  key={evt.id}
                  className="bg-[#12121c] border border-white/10 hover:border-purple-500/50 rounded-2xl overflow-hidden shadow-xl transition-all duration-300 hover:-translate-y-1 flex flex-col group relative"
                >
                  {/* Badge de Estado en el flyer */}
                  {evt.statusBadge && (
                    <div className="absolute top-3 right-3 z-10">
                      <span className="px-2.5 py-1 rounded-full bg-black/80 backdrop-blur-md border border-purple-500/40 text-purple-300 text-[10px] font-black uppercase tracking-wider shadow-lg">
                        {evt.statusBadge}
                      </span>
                    </div>
                  )}

                  {/* Flyer con Aspect Ratio 4:5 estilo Afiche */}
                  <div
                    onClick={() => abrirModalEvento(evt)}
                    className="aspect-[4/3] sm:aspect-[4/5] w-full overflow-hidden bg-black/40 relative cursor-pointer"
                  >
                    <img
                      src={evt.flyer}
                      alt={evt.titulo}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#12121c] via-transparent to-black/20" />

                    {/* Fecha Destacada Estilo Calendario Neón */}
                    <div className="absolute bottom-3 left-3 z-10 flex items-center gap-2.5 bg-black/85 backdrop-blur-md border border-purple-500/40 px-3 py-1.5 rounded-xl shadow-2xl">
                      <div className="text-center pr-2 border-r border-white/20">
                        <span className="block text-[9px] font-black uppercase tracking-widest text-purple-400">
                          {evt.mesTexto}
                        </span>
                        <span className="block text-xl font-black text-white leading-none">
                          {evt.diaNum}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-black uppercase tracking-wider text-white">
                          {evt.diaSemana}
                        </span>
                        <span className="block text-[9px] text-gray-400">
                          {evt.hora}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Info del Evento */}
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      {evt.genero && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400 block mb-1">
                          {evt.genero}
                        </span>
                      )}

                      <h3
                        onClick={() => abrirModalEvento(evt)}
                        className="text-base sm:text-lg font-black text-white hover:text-purple-300 transition-colors cursor-pointer line-clamp-2 leading-snug"
                      >
                        {evt.titulo}
                      </h3>

                      {evt.lineup && (
                        <p className="text-xs text-cyan-300 font-bold mt-1.5 flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-sm text-cyan-400">headphones</span>
                          <span className="truncate">{evt.lineup}</span>
                        </p>
                      )}

                      {evt.descripcion && (
                        <p className="text-xs text-gray-400 mt-2 line-clamp-2 leading-relaxed">
                          {evt.descripcion}
                        </p>
                      )}
                    </div>

                    {/* Precios y Botón de Acción */}
                    <div className="pt-4 mt-4 border-t border-white/10 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-[10px] text-gray-400 block uppercase font-bold">
                          Entradas
                        </span>
                        <span className="text-base font-black text-white">
                          {evt.precioTexto || `S/ ${evt.precioDesde.toFixed(2)}`}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => whatsappReservaDirecta(evt)}
                          title="Consultar por WhatsApp"
                          className="w-9 h-9 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 flex items-center justify-center transition-all cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-base">chat</span>
                        </button>

                        <button
                          onClick={() => abrirModalEvento(evt)}
                          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-black uppercase tracking-wider shadow-lg transition-all active:scale-95 cursor-pointer flex items-center gap-1"
                        >
                          <span>Entradas</span>
                          <span className="material-symbols-outlined text-sm">arrow_forward</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* ── MODAL DETALLE DE EVENTO & SELECCIÓN DE ENTRADAS ─────────── */}
      {eventoSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-[#10101b] border border-white/15 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
            {/* Header Modal */}
            <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full bg-black">
              <img
                src={eventoSeleccionado.flyer}
                alt={eventoSeleccionado.titulo}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#10101b] via-transparent to-black/40" />

              <button
                onClick={() => setEventoSeleccionado(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>

              {/* Fecha destacada */}
              <div className="absolute bottom-3 left-4 flex items-center gap-2.5 bg-black/80 backdrop-blur-md border border-purple-500/40 px-3 py-1.5 rounded-xl">
                <span className="text-sm font-black text-purple-400">
                  {eventoSeleccionado.diaSemana} {eventoSeleccionado.diaNum} {eventoSeleccionado.mesTexto}
                </span>
                <span className="text-xs text-gray-300">• {eventoSeleccionado.hora}</span>
              </div>
            </div>

            {/* Contenido Modal */}
            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-purple-400">
                  {eventoSeleccionado.genero || 'Evento Exclusivo'}
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-white mt-0.5">
                  {eventoSeleccionado.titulo}
                </h3>
                {eventoSeleccionado.lineup && (
                  <p className="text-xs text-cyan-300 font-bold mt-1">
                    Lineup: {eventoSeleccionado.lineup}
                  </p>
                )}
                {eventoSeleccionado.descripcion && (
                  <p className="text-xs text-gray-300 mt-2 leading-relaxed">
                    {eventoSeleccionado.descripcion}
                  </p>
                )}
              </div>

              {/* Selector de Entradas */}
              {eventoSeleccionado.entradas && eventoSeleccionado.entradas.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <span className="text-xs font-bold text-gray-300 block">
                    Selecciona tu tipo de entrada o box:
                  </span>
                  <div className="space-y-2">
                    {eventoSeleccionado.entradas.map((ent) => {
                      const isSel = entradaSeleccionada === ent.label;
                      return (
                        <div
                          key={ent.label}
                          onClick={() => setEntradaSeleccionada(ent.label)}
                          className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                            isSel
                              ? 'bg-purple-950/60 border-purple-500 shadow-[0_0_12px_rgba(139,92,246,0.3)] text-white'
                              : 'bg-white/5 border-white/10 text-gray-300 hover:border-white/20'
                          }`}
                        >
                          <div>
                            <span className="text-xs font-bold block">{ent.label}</span>
                            {ent.aforo && <span className="text-[10px] text-gray-400">{ent.aforo}</span>}
                          </div>
                          <span className="text-sm font-black text-white">S/ {ent.price.toFixed(2)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Selector de Cantidad */}
              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <span className="text-xs font-bold text-gray-300">Cantidad de entradas:</span>
                <div className="flex items-center gap-3 bg-white/5 px-3 py-1.5 rounded-full border border-white/10">
                  <button
                    onClick={() => setCantEntradas(Math.max(1, cantEntradas - 1))}
                    className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white cursor-pointer hover:bg-white/20"
                  >
                    -
                  </button>
                  <span className="font-bold text-sm text-white w-4 text-center">{cantEntradas}</span>
                  <button
                    onClick={() => setCantEntradas(cantEntradas + 1)}
                    className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white cursor-pointer hover:bg-white/20"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Footer Modal con Botón Full Width */}
            <div className="p-4 border-t border-white/10 bg-[#0c0c14] flex gap-2">
              <button
                onClick={() => whatsappReservaDirecta(eventoSeleccionado)}
                className="w-12 h-12 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 flex items-center justify-center shrink-0 transition-all cursor-pointer"
                title="Consultar por WhatsApp"
              >
                <span className="material-symbols-outlined text-xl">chat</span>
              </button>

              <button
                onClick={() =>
                  agregarEntradaAlCarrito(eventoSeleccionado, entradaSeleccionada, cantEntradas)
                }
                className="flex-1 py-3.5 px-4 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-black uppercase tracking-wider shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">confirmation_number</span>
                <span>Añadir a la Reserva</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL DETALLE DE PRODUCTO DE CARTA ──────────────────────── */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md" onClick={cerrarProducto}>
          <div className="bg-[#10101b] border border-white/15 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200" onClick={(e) => e.stopPropagation()}>
            <div className="relative aspect-square w-full bg-black">
              <img
                src={selectedProduct.image}
                alt={selectedProduct.title}
                className="w-full h-full object-cover"
              />
              <button
                onClick={cerrarProducto}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400">
                  {selectedProduct.category}
                </span>
                <h3 className="text-lg sm:text-xl font-black text-white mt-0.5">
                  {selectedProduct.title}
                </h3>
                <p className="text-xl font-black text-white mt-1">
                  S/{' '}
                  {(
                    (selectedProduct.presentaciones?.find((p) => p.label === selectedSize)?.price ??
                      selectedProduct.price) * detailQty
                  ).toFixed(2)}
                </p>
                <OtrosPrecios precios={preciosDeProducto(selectedProduct, selectedSize)} factor={detailQty} className="text-sm text-gray-300" />
                {selectedProduct.description && (
                  <p className="text-xs text-gray-300 mt-2">{selectedProduct.description}</p>
                )}
              </div>

              {selectedProduct.presentaciones && selectedProduct.presentaciones.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <span className="text-xs font-bold text-gray-300 block">Opción / Combo:</span>
                  <div className="flex flex-wrap gap-2">
                    {selectedProduct.presentaciones.map((p) => {
                      const isSel = selectedSize === p.label;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setSelectedSize(p.label)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            isSel
                              ? 'bg-purple-600 text-white border-purple-500 shadow-md'
                              : 'bg-white/5 text-gray-300 border-white/10'
                          }`}
                        >
                          {p.label} - S/ {p.price.toFixed(2)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <span className="text-xs font-bold text-gray-300">Cantidad:</span>
                <div className="flex items-center gap-3 bg-white/5 px-3 py-1.5 rounded-full border border-white/10">
                  <button
                    onClick={() => setDetailQty(Math.max(1, detailQty - 1))}
                    className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white cursor-pointer hover:bg-white/20"
                  >
                    -
                  </button>
                  <span className="font-bold text-sm text-white w-4 text-center">{detailQty}</span>
                  <button
                    onClick={() => setDetailQty(detailQty + 1)}
                    className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white cursor-pointer hover:bg-white/20"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-white/10 bg-[#0c0c14]">
              <button
                onClick={() => {
                  const matched = (selectedProduct.presentaciones || []).find(
                    (p) => p.label === selectedSize
                  );
                  const unitPrice = matched ? matched.price : selectedProduct.price;
                  agregarProductoAlCarrito(selectedProduct, selectedSize, unitPrice, detailQty);
                }}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-black uppercase tracking-wider shadow-lg transition-all active:scale-95 cursor-pointer"
              >
                Añadir al Pedido
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── DRAWER DE CARRITO / RESERVAS ────────────────────────────── */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div
            className="absolute inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
            onClick={() => setIsCartOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-[#0f0f18] text-white flex flex-col border-l border-white/10 shadow-2xl">
              <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-[#131320]">
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-purple-400 text-2xl">
                    confirmation_number
                  </span>
                  <h3 className="font-black text-base uppercase tracking-wider">
                    Mi Reserva & Pedido
                  </h3>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-purple-950 border border-purple-500/30 text-purple-300 font-bold">
                    {cartItemsCount}
                  </span>
                </div>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-gray-400 hover:text-white transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-lg">close</span>
                </button>
              </div>

              {/* Items del Carrito */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {cart.length === 0 ? (
                  <div className="py-16 text-center space-y-3">
                    <span className="material-symbols-outlined text-gray-600 text-5xl">
                      confirmation_number
                    </span>
                    <p className="text-sm text-gray-400">Tu reserva está vacía</p>
                    <p className="text-xs text-gray-600">
                      Selecciona un evento de la cartelera o botellas de la carta para añadirlas.
                    </p>
                  </div>
                ) : (
                  cart.map((item, index) => {
                    const price = item.unitPrice ?? item.product.price;
                    return (
                      <div
                        key={index}
                        className="flex gap-3 bg-[#141420] p-3.5 rounded-2xl border border-white/5"
                      >
                        <img
                          src={item.product.image}
                          alt={item.product.title}
                          className="w-16 h-16 rounded-xl object-cover bg-black/40 shrink-0"
                        />
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="text-xs font-bold text-white line-clamp-1">
                                {item.product.title}
                              </h4>
                              {item.size && (
                                <span className="text-[10px] text-purple-300 font-semibold block">
                                  {item.size}
                                </span>
                              )}
                              {item.ticketDetails && (
                                <span className="text-[10px] text-cyan-300 block">
                                  📅 {item.ticketDetails.eventDate}
                                </span>
                              )}
                            </div>
                            <button
                              onClick={() => setCart((prev) => prev.filter((_, i) => i !== index))}
                              className="text-gray-500 hover:text-rose-400 transition-colors p-1"
                            >
                              <span className="material-symbols-outlined text-base">delete</span>
                            </button>
                          </div>

                          <div className="flex items-center justify-between mt-2 pt-1 border-t border-white/5">
                            <span className="text-xs font-black text-white">
                              S/ {(price * item.quantity).toFixed(2)}
                            </span>
                            <div className="flex items-center gap-2 bg-white/5 px-2 py-0.5 rounded-full border border-white/10">
                              <button
                                onClick={() => {
                                  if (item.quantity === 1) {
                                    setCart((prev) => prev.filter((_, i) => i !== index));
                                  } else {
                                    setCart((prev) =>
                                      prev.map((it, i) =>
                                        i === index ? { ...it, quantity: it.quantity - 1 } : it
                                      )
                                    );
                                  }
                                }}
                                className="text-xs text-gray-400 hover:text-white px-1"
                              >
                                -
                              </button>
                              <span className="text-xs font-bold text-white">{item.quantity}</span>
                              <button
                                onClick={() =>
                                  setCart((prev) =>
                                    prev.map((it, i) =>
                                      i === index ? { ...it, quantity: it.quantity + 1 } : it
                                    )
                                  )
                                }
                                className="text-xs text-gray-400 hover:text-white px-1"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer Carrito */}
              {cart.length > 0 && (
                <div className="p-4 sm:p-6 border-t border-white/10 bg-[#131320] space-y-4">
                  <div className="space-y-1.5 text-xs text-gray-400">
                    <div className="flex justify-between">
                      <span>Total de ítems</span>
                      <span className="text-white font-bold">{cartItemsCount}</span>
                    </div>
                    <div className="flex justify-between text-base font-black text-white pt-2 border-t border-white/10">
                      <span>Total a Pagar</span>
                      <span className="text-purple-400">S/ {cartTotal.toFixed(2)}</span>
                    </div>
                  </div>

                  <button
                    onClick={handleCheckoutWhatsApp}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(160,185,129,0.3)] transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-lg">chat</span>
                    <span>Confirmar Reserva por WhatsApp</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
