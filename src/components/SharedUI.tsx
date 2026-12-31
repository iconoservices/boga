"use client";

import React from 'react';
import { usePathname } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useOcultarAlScroll } from '@/lib/useOcultarAlScroll';
import CartDrawer from '@/components/CartDrawer';

// Rutas de compra del Market donde tiene sentido mostrar la barra flotante del carrito.
// En el resto de BogaHub (Eventos, Revista, Viajes, Inmuebles, Perfil, Inicio, etc.)
// el carrito sigue accesible desde el ícono con contador en el header sin tapar contenido.
const RUTAS_BARRA_CARRITO = ['/market', '/explore', '/promotions', '/orders', '/product'];

export default function SharedUI() {
  const pathname = usePathname();
  const ocultoScroll = useOcultarAlScroll();
  const {
    cartItems,
    cartCount,
    cartTotal,
    storeCount,
    isCartOpen,
    setIsCartOpen,
    updateQuantity,
    removeItem,
    removeStoreItems,
  } = useCart();

  // El carrito del marketplace no aplica en los paneles de gestión ni en el registro de negocios
  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/superadmin') ||
    pathname.startsWith('/vende-con-boga') ||
    pathname.startsWith('/negocios') ||
    pathname.startsWith('/transporte/registro') ||
    pathname.startsWith('/repartidor') ||
    /^\/transporte\/(chofer|pedir|pedido)/.test(pathname)
  ) {
    return null;
  }

  const mostrarBarraFlotante = RUTAS_BARRA_CARRITO.some(
    (ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`)
  );

  return (
    <>
      {/* Barra flotante compacta solo en secciones de compra del Market: al ocultarse BottomNav baja pegada al borde */}
      {mostrarBarraFlotante && (
        <div
          className={`fixed left-0 w-full px-3 z-50 transition-all duration-300 ease-out pointer-events-none ${
            cartCount === 0
              ? 'bottom-[max(14px,calc(env(safe-area-inset-bottom)+10px))] translate-y-[calc(100%+40px)] opacity-0'
              : ocultoScroll
                ? 'bottom-[max(14px,calc(env(safe-area-inset-bottom)+10px))] lg:bottom-5 translate-y-0 opacity-100'
                : 'bottom-[max(90px,calc(env(safe-area-inset-bottom)+82px))] lg:bottom-5 translate-y-0 opacity-100'
          }`}
        >
          <div
            className={`max-w-md mx-auto bg-[#2B1B18]/95 backdrop-blur-md text-white rounded-2xl px-3.5 py-2.5 flex justify-between items-center shadow-[0_8px_28px_rgba(0,0,0,0.28)] border border-white/10 ${
              cartCount === 0 ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
          >
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] font-semibold text-white/75 truncate">
                {cartCount} {cartCount === 1 ? 'producto' : 'productos'}
                {storeCount > 1 ? ` · ${storeCount} tiendas` : ''}
              </span>
              <span className="text-[16px] font-black tracking-tight leading-tight">
                S/ {cartTotal.toFixed(2)}
              </span>
            </div>
            <button
              onClick={() => setIsCartOpen(true)}
              className="bg-primary text-white px-4 py-2 rounded-xl font-bold text-[13px] active:scale-95 transition-transform flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0"
            >
              <span>Ver Carrito</span>
              <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                shopping_bag
              </span>
            </button>
          </div>
        </div>
      )}

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        onUpdateQuantity={updateQuantity}
        onRemove={removeItem}
        onRemoveStore={removeStoreItems}
      />
    </>
  );
}
