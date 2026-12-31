"use client";

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  CART_SYNC_EVENT,
  MARKET_CART_KEY,
  syncMarketToStoreStorage,
  type SyncedCartItem,
} from '@/lib/cartSync';

export type CartItem = SyncedCartItem;

interface CartContextType {
  cartItems: CartItem[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (product: any, qty?: number) => void;
  updateQuantity: (keyOrName: string, delta: number) => void;
  removeItem: (keyOrName: string) => void;
  removeStoreItems: (storeSlug: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartTotal: number;
  storeCount: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function normalizeCartItem(raw: any): CartItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const name = String(raw.name || raw.title || '').trim();
  if (!name) return null;
  const priceNum = typeof raw.price === 'number'
    ? raw.price
    : parseFloat(String(raw.price || '0').replace(/[^\d.]/g, '')) || 0;
  const quantity = Math.max(1, Number(raw.quantity) || 1);
  const storeSlug = String(raw.storeSlug || raw.slug || 'boga').trim() || 'boga';
  const storeName = String(raw.storeName || raw.store || storeSlug).trim() || storeSlug;
  const id = raw.id != null && String(raw.id).trim() ? String(raw.id).trim() : undefined;
  const pres = raw.pres ? String(raw.pres) : undefined;
  const clave = id ? (pres ? `${id}|${pres}` : id) : name;
  const key = String(raw.key || `${storeSlug}::${clave}`);
  return {
    key,
    id,
    pres,
    name,
    price: priceNum,
    quantity,
    img: String(raw.img || raw.image || ''),
    storeSlug,
    storeName,
    storeLogo: raw.storeLogo || raw.logo || undefined,
    storeWhatsapp: raw.storeWhatsapp || raw.whatsapp || undefined,
    storeExternalUrl: raw.storeExternalUrl || raw.externalUrl || undefined,
  };
}

function readNormalizedCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(MARKET_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeCartItem)
      .filter((item): item is CartItem => item !== null);
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartLoaded, setCartLoaded] = useState(false);
  // Evita re-escribir/re-propagar cuando el cambio vino de una tienda (`source: 'store'`).
  const skipNextSyncRef = useRef(false);
  const prevSlugsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const initial = readNormalizedCart();
    prevSlugsRef.current = new Set(initial.map((i) => i.storeSlug));
    setCartItems(initial);
    setCartLoaded(true);
  }, []);

  // Escucha cambios hechos desde las plantillas de tienda (mismo tab) o desde otra pestaña
  useEffect(() => {
    const onCartSync = (ev: Event) => {
      const detail = (ev as CustomEvent<{ source?: string }>).detail;
      if (detail?.source !== 'store') return;
      skipNextSyncRef.current = true;
      const next = readNormalizedCart();
      prevSlugsRef.current = new Set(next.map((i) => i.storeSlug));
      setCartItems(next);
    };
    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== MARKET_CART_KEY) return;
      skipNextSyncRef.current = true;
      const next = readNormalizedCart();
      prevSlugsRef.current = new Set(next.map((i) => i.storeSlug));
      setCartItems(next);
    };
    window.addEventListener(CART_SYNC_EVENT, onCartSync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CART_SYNC_EVENT, onCartSync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    if (!cartLoaded) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }
    try {
      if (cartItems.length === 0) localStorage.removeItem(MARKET_CART_KEY);
      else localStorage.setItem(MARKET_CART_KEY, JSON.stringify(cartItems));
    } catch { /* sin storage disponible */ }

    const affected = new Set<string>(prevSlugsRef.current);
    cartItems.forEach((it) => affected.add(it.storeSlug));
    syncMarketToStoreStorage(cartItems, affected);
    prevSlugsRef.current = new Set(cartItems.map((i) => i.storeSlug));
  }, [cartItems, cartLoaded]);

  const cartCount = useMemo(
    () => cartItems.reduce((acc, item) => acc + item.quantity, 0),
    [cartItems]
  );

  const cartTotal = useMemo(
    () => cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0),
    [cartItems]
  );

  const storeCount = useMemo(
    () => new Set(cartItems.map((item) => item.storeSlug)).size,
    [cartItems]
  );

  const addToCart = (product: any, qty: number = 1) => {
    const rawPrice = product.priceRaw ?? product.priceNum ?? product.price ?? 0;
    const price = typeof rawPrice === 'string'
      ? parseFloat(rawPrice.replace(/[^\d.]/g, '')) || 0
      : Number(rawPrice) || 0;

    const productName = String(product.title || product.name || '').trim();
    if (!productName) return;

    const productImage = String(product.image || product.img || '');
    const id = product.id != null && String(product.id).trim() ? String(product.id).trim() : undefined;
    const pres = product.pres ? String(product.pres) : undefined;
    const storeSlug = String(product.storeSlug || product.slug || 'boga').trim() || 'boga';
    const storeName = String(product.storeName || product.store || storeSlug).trim() || storeSlug;
    const storeLogo = product.storeLogo || product.logo || undefined;
    const storeWhatsapp = product.storeWhatsapp || product.whatsapp || undefined;
    const storeExternalUrl = product.storeExternalUrl || product.externalUrl || undefined;
    const clave = id ? (pres ? `${id}|${pres}` : id) : productName;
    const key = `${storeSlug}::${clave}`;

    setCartItems((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key
            ? {
                ...item,
                quantity: item.quantity + qty,
                price: price > 0 ? price : item.price,
                img: productImage || item.img,
                storeName: storeName || item.storeName,
                storeLogo: storeLogo || item.storeLogo,
                storeWhatsapp: storeWhatsapp || item.storeWhatsapp,
                storeExternalUrl: storeExternalUrl || item.storeExternalUrl,
              }
            : item
        );
      }
      return [
        ...prev,
        {
          key,
          id,
          pres,
          name: productName,
          price,
          quantity: Math.max(1, qty),
          img: productImage,
          storeSlug,
          storeName,
          storeLogo,
          storeWhatsapp,
          storeExternalUrl,
        },
      ];
    });
  };

  const updateQuantity = (keyOrName: string, delta: number) => {
    setCartItems((prev) =>
      prev.map((item) => {
        if (item.key === keyOrName || item.name === keyOrName) {
          const newQty = Math.max(1, item.quantity + delta);
          return { ...item, quantity: newQty };
        }
        return item;
      })
    );
  };

  const removeItem = (keyOrName: string) => {
    setCartItems((prev) =>
      prev.filter((item) => item.key !== keyOrName && item.name !== keyOrName)
    );
  };

  const removeStoreItems = (storeSlug: string) => {
    setCartItems((prev) => prev.filter((item) => item.storeSlug !== storeSlug));
  };

  const clearCart = () => setCartItems([]);

  return (
    <CartContext.Provider
      value={{
        cartItems,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateQuantity,
        removeItem,
        removeStoreItems,
        clearCart,
        cartCount,
        cartTotal,
        storeCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
