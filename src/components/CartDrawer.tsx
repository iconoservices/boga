"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { CartItem } from '@/context/CartContext';
import { fetchCatalogo } from '@/lib/catalogo';
import { enviarPedidoPorWhatsApp } from '@/lib/whatsapp';
import { pedirDatosCliente } from '@/components/pedirDatosCliente';
import { hrefTienda, esFuera } from '@/lib/tiendaUrl';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (keyOrName: string, delta: number) => void;
  onRemove: (keyOrName: string) => void;
  onRemoveStore?: (storeSlug: string) => void;
}

interface StoreMeta {
  slug: string;
  name: string;
  logo?: string;
  whatsapp?: string;
  externalUrl?: string;
}

interface StoreGroup {
  storeSlug: string;
  storeName: string;
  storeLogo?: string;
  storeWhatsapp?: string;
  storeExternalUrl?: string;
  items: CartItem[];
  subtotal: number;
  totalQty: number;
}

export default function CartDrawer({
  isOpen,
  onClose,
  items,
  onUpdateQuantity,
  onRemove,
  onRemoveStore,
}: CartDrawerProps) {
  const [storesMeta, setStoresMeta] = useState<Record<string, StoreMeta>>({});
  const [sendingSlug, setSendingSlug] = useState<string | null>(null);

  // Si algún ítem (ej. agregado desde Favoritos o guardado antes) no trae WhatsApp o nombre real,
  // consultamos /api/catalog una sola vez para completar la info de su tienda.
  const needsStoreMeta = useMemo(
    () =>
      items.some(
        (it) =>
          it.storeSlug &&
          !storesMeta[it.storeSlug] &&
          (!it.storeWhatsapp || !it.storeLogo || it.storeName === it.storeSlug)
      ),
    [items, storesMeta]
  );

  useEffect(() => {
    if (!isOpen || !needsStoreMeta) return;
    let cancelled = false;
    fetchCatalogo().then(({ stores }) => {
      if (cancelled || !Array.isArray(stores)) return;
      const map: Record<string, StoreMeta> = {};
      stores.forEach((s: any) => {
        if (!s?.slug) return;
        map[s.slug] = {
          slug: s.slug,
          name: s.name || s.slug,
          logo: s.logo_image || undefined,
          whatsapp: s.whatsapp || undefined,
          externalUrl: s.external_url || undefined,
        };
      });
      setStoresMeta((prev) => ({ ...prev, ...map }));
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, needsStoreMeta]);

  const groups = useMemo<StoreGroup[]>(() => {
    const map = new Map<string, StoreGroup>();
    for (const item of items) {
      const slug = item.storeSlug || 'boga';
      const meta = storesMeta[slug];
      const existing = map.get(slug);
      if (existing) {
        existing.items.push(item);
        existing.subtotal += item.price * item.quantity;
        existing.totalQty += item.quantity;
        if (!existing.storeLogo) existing.storeLogo = item.storeLogo || meta?.logo;
        if (!existing.storeWhatsapp) existing.storeWhatsapp = item.storeWhatsapp || meta?.whatsapp;
        if (!existing.storeExternalUrl) existing.storeExternalUrl = item.storeExternalUrl || meta?.externalUrl;
      } else {
        map.set(slug, {
          storeSlug: slug,
          storeName: meta?.name || item.storeName || slug,
          storeLogo: item.storeLogo || meta?.logo,
          storeWhatsapp: item.storeWhatsapp || meta?.whatsapp,
          storeExternalUrl: item.storeExternalUrl || meta?.externalUrl,
          items: [item],
          subtotal: item.price * item.quantity,
          totalQty: item.quantity,
        });
      }
    }
    return Array.from(map.values());
  }, [items, storesMeta]);

  const totalGeneral = useMemo(
    () => groups.reduce((acc, g) => acc + g.subtotal, 0),
    [groups]
  );

  const totalUnidades = useMemo(
    () => items.reduce((acc, item) => acc + item.quantity, 0),
    [items]
  );

  const handleOrderStore = async (group: StoreGroup) => {
    if (sendingSlug) return;
    setSendingSlug(group.storeSlug);
    try {
      const cliente = await pedirDatosCliente({
        titulo: `Pedido para ${group.storeName}`,
        pedirEntrega: true,
        color: '#16a34a',
      });
      if (!cliente) return;

      const lineas = group.items.map(
        (it) => `• ${it.quantity}x ${it.name} — S/ ${(it.price * it.quantity).toFixed(2)}`
      );

      const detallesEntrega = [
        `Cliente: ${cliente.nombre}`,
        `Celular: ${cliente.telefono}`,
        cliente.entrega === 'recojo' ? 'Entrega: Recojo en tienda' : 'Entrega: Delivery',
        cliente.entrega === 'delivery' && cliente.direccion ? `Dirección: ${cliente.direccion}` : null,
      ]
        .filter(Boolean)
        .join('\n');

      const mensaje =
        `Hola ${group.storeName}, quiero hacer este pedido desde Boga Market:\n\n` +
        `${lineas.join('\n')}\n\n` +
        `Total: S/ ${group.subtotal.toFixed(2)}\n\n` +
        detallesEntrega;

      const ok = enviarPedidoPorWhatsApp(
        {
          slug: group.storeSlug,
          name: group.storeName,
          whatsapp: group.storeWhatsapp || '',
        },
        mensaje,
        {
          items: group.items
            .filter((it) => Boolean(it.id))
            .map((it) => ({
              id: String(it.id),
              quantity: it.quantity,
              ...(it.pres ? { pres: it.pres } : {}),
            })),
          cliente: {
            nombre: cliente.nombre,
            telefono: cliente.telefono,
            direccion: cliente.direccion,
            entrega: cliente.entrega,
          },
        }
      );

      if (ok && onRemoveStore) {
        onRemoveStore(group.storeSlug);
      }
    } finally {
      setSendingSlug(null);
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/40 backdrop-blur-sm z-[60] transition-opacity duration-300 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div
        className={`fixed top-0 right-0 h-full w-full max-w-[420px] bg-white z-[70] shadow-2xl transition-[transform,visibility] duration-300 ease-out flex flex-col ${
          isOpen ? 'translate-x-0 visible' : 'translate-x-full invisible pointer-events-none'
        }`}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-surface-container-high flex justify-between items-center bg-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-primary text-[24px]">shopping_basket</span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-[18px] font-black text-on-surface leading-tight">Mi Carrito</h2>
                {totalUnidades > 0 && (
                  <span className="bg-primary/10 text-primary text-[11px] font-extrabold px-2 py-0.5 rounded-full">
                    {totalUnidades}
                  </span>
                )}
              </div>
              {groups.length > 0 && (
                <p className="text-[11px] text-secondary font-medium">
                  {groups.length === 1
                    ? '1 tienda · Pedido directo por WhatsApp'
                    : `${groups.length} tiendas · Cada una recibe su propio pedido`}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar carrito"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-surface-container-low transition-colors shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-on-surface text-[20px]">close</span>
          </button>
        </div>

        {/* Items List Grouped by Store */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 flex flex-col gap-4 bg-surface-container-low/50">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-6">
              <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center text-secondary/40">
                <span className="material-symbols-outlined text-[36px]">shopping_cart_off</span>
              </div>
              <p className="text-[15px] font-extrabold text-on-surface">Tu carrito está vacío</p>
              <p className="text-xs text-secondary max-w-[26ch]">
                Agrega productos de distintas tiendas y pide a cada una directo por su WhatsApp.
              </p>
              <button
                onClick={onClose}
                className="mt-1 bg-primary text-white px-6 py-2.5 rounded-full text-[13px] font-bold shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                Seguir Comprando
              </button>
            </div>
          ) : (
            groups.map((group) => {
              const storeHref = hrefTienda(group.storeSlug, group.storeExternalUrl);
              const isExternal = esFuera(storeHref);
              const isSending = sendingSlug === group.storeSlug;

              return (
                <section
                  key={group.storeSlug}
                  className="shrink-0 bg-white rounded-2xl border border-surface-container-highest shadow-[0_6px_20px_rgba(0,0,0,0.04)] overflow-hidden"
                >
                  {/* Store Header */}
                  <div className="px-3.5 py-2.5 bg-surface-container-low/70 border-b border-surface-container-high flex items-center justify-between gap-2">
                    <Link
                      href={storeHref}
                      target={isExternal ? '_blank' : undefined}
                      rel={isExternal ? 'noopener' : undefined}
                      onClick={() => !isExternal && onClose()}
                      className="flex items-center gap-2 min-w-0 group"
                    >
                      {group.storeLogo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={group.storeLogo}
                          alt={group.storeName}
                          className="w-7 h-7 rounded-full object-cover border border-surface-container-highest shrink-0 bg-white"
                        />
                      ) : (
                        <span className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[11px] font-black shrink-0">
                          {group.storeName.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <h3 className="text-[13px] font-extrabold text-on-surface group-hover:text-primary transition-colors truncate leading-tight">
                          {group.storeName}
                        </h3>
                        <span className="text-[10px] text-secondary font-semibold">
                          {group.totalQty} {group.totalQty === 1 ? 'producto' : 'productos'}
                        </span>
                      </div>
                    </Link>

                    {onRemoveStore && (
                      <button
                        type="button"
                        onClick={() => onRemoveStore(group.storeSlug)}
                        title={`Quitar productos de ${group.storeName}`}
                        className="text-[11px] font-bold text-secondary/70 hover:text-red-500 px-2 py-1 rounded-lg hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                      >
                        Vaciar
                      </button>
                    )}
                  </div>

                  {/* Store Products */}
                  <div className="divide-y divide-surface-container-low px-3.5">
                    {group.items.map((item) => (
                      <div key={item.key} className="py-3 flex gap-3 items-center">
                        <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-surface-container-high bg-surface-container-low">
                          {item.img ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.img} alt={item.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-secondary/30">
                              <span className="material-symbols-outlined text-[20px]">inventory_2</span>
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                          <div className="flex justify-between items-start gap-2">
                            <h4 className="text-[13px] font-bold text-on-surface line-clamp-2 leading-snug">
                              {item.name}
                            </h4>
                            <button
                              type="button"
                              onClick={() => onRemove(item.key)}
                              aria-label={`Quitar ${item.name}`}
                              className="text-secondary/60 hover:text-red-500 transition-colors shrink-0 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[17px]">delete</span>
                            </button>
                          </div>

                          <div className="flex justify-between items-center mt-0.5">
                            <span className="text-primary font-black text-[14px]">
                              S/ {(item.price * item.quantity).toFixed(2)}
                            </span>
                            <div className="flex items-center gap-2 bg-surface-container-low px-1.5 py-0.5 rounded-lg border border-surface-container-high">
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.key, -1)}
                                aria-label="Disminuir cantidad"
                                className="w-6 h-6 flex items-center justify-center text-on-surface active:scale-90 cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[15px]">remove</span>
                              </button>
                              <span className="text-[12px] font-extrabold text-on-surface min-w-[16px] text-center">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.key, 1)}
                                aria-label="Aumentar cantidad"
                                className="w-6 h-6 flex items-center justify-center text-on-surface active:scale-90 cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[15px]">add</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Store Subtotal + WhatsApp Order CTA */}
                  <div className="px-3.5 py-3 bg-surface-container-low/40 border-t border-surface-container-high flex flex-col gap-2.5">
                    <div className="flex justify-between items-center text-[13px]">
                      <span className="text-secondary font-semibold">Subtotal de esta tienda</span>
                      <span className="font-black text-on-surface text-[15px]">
                        S/ {group.subtotal.toFixed(2)}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={isSending}
                      onClick={() => handleOrderStore(group)}
                      className="w-full bg-[#16a34a] hover:bg-[#15803d] text-white py-2.5 px-4 rounded-xl font-extrabold text-[13px] flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="17"
                        height="17"
                        fill="currentColor"
                        viewBox="0 0 16 16"
                        aria-hidden="true"
                        className="shrink-0"
                      >
                        <path d="M13.601 2.326A7.85 7.85 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.9 7.9 0 0 0 13.6 2.326zM7.994 14.521a6.6 6.6 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.56 6.56 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592m3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.73.73 0 0 0-.529.247c-.182.198-.691.677-.691 1.654s.71 1.916.81 2.049c.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232" />
                      </svg>
                      <span className="truncate">
                        {isSending ? 'Preparando pedido…' : `Pedir a ${group.storeName}`}
                      </span>
                    </button>
                  </div>
                </section>
              );
            })
          )}
        </div>

        {/* Footer / Reference Summary */}
        {items.length > 0 && (
          <div className="px-5 py-3.5 bg-white border-t border-surface-container-high flex flex-col gap-1 shrink-0">
            <div className="flex justify-between items-center">
              <span className="text-[13px] font-bold text-secondary">
                Total ({groups.length} {groups.length === 1 ? 'tienda' : 'tiendas'})
              </span>
              <span className="text-[18px] font-black text-primary">
                S/ {totalGeneral.toFixed(2)}
              </span>
            </div>
            <p className="text-[11px] text-secondary/80 leading-snug">
              Cada tienda recibe su pedido directo en su WhatsApp y coordina el delivery o recojo contigo.
            </p>
          </div>
        )}
      </div>
    </>
  );
}
