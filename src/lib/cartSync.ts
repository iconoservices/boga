// Sincronización bidireccional entre el carrito global de Boga Market (`boga_market_cart`)
// y los carritos propios de cada tienda (`boga_cart_<slug>` en useCatalogo).

export const MARKET_CART_KEY = 'boga_market_cart';
export const STORE_CART_PREFIX = 'boga_cart_';
export const CART_SYNC_EVENT = 'boga:cart-sync';

export interface SyncedCartItem {
  key: string;
  id?: string;
  pres?: string;
  name: string;
  price: number;
  quantity: number;
  img: string;
  storeSlug: string;
  storeName: string;
  storeLogo?: string;
  storeWhatsapp?: string;
  storeExternalUrl?: string;
}

export function claveDeItem(item: Pick<SyncedCartItem, 'id' | 'pres' | 'name'>): string | null {
  if (!item.id) return null;
  return item.pres ? `${item.id}|${item.pres}` : item.id;
}

export function leerMarketCart(): SyncedCartItem[] {
  try {
    const raw = localStorage.getItem(MARKET_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Propaga los cambios hechos en Boga Market hacia `boga_cart_<slug>` de las tiendas afectadas.
 */
export function syncMarketToStoreStorage(
  items: SyncedCartItem[],
  affectedSlugs: Iterable<string>
): void {
  if (typeof window === 'undefined') return;
  const slugs = new Set<string>();
  for (const s of affectedSlugs) if (s && s !== 'boga') slugs.add(s);
  for (const it of items) if (it.storeSlug && it.storeSlug !== 'boga') slugs.add(it.storeSlug);

  for (const slug of slugs) {
    const storeKey = `${STORE_CART_PREFIX}${slug}`;
    const storeItems = items.filter((it) => it.storeSlug === slug);
    const map: Record<string, number> = {};
    for (const it of storeItems) {
      const clave = claveDeItem(it);
      if (clave && it.quantity > 0) {
        map[clave] = (map[clave] ?? 0) + it.quantity;
      }
    }
    try {
      if (Object.keys(map).length === 0) localStorage.removeItem(storeKey);
      else localStorage.setItem(storeKey, JSON.stringify(map));
    } catch { /* sin storage */ }

    window.dispatchEvent(
      new CustomEvent(CART_SYNC_EVENT, { detail: { source: 'market', storeSlug: slug } })
    );
  }
}

/**
 * Propaga los cambios hechos dentro de una tienda (`useCatalogo`) hacia `boga_market_cart`.
 */
export function syncStoreToMarketStorage(
  store: {
    slug: string;
    name: string;
    logoImage?: string;
    whatsapp?: string;
    externalUrl?: string;
  },
  lines: {
    clave: string;
    id: string;
    pres?: string;
    name: string;
    price: number;
    quantity: number;
    img: string;
  }[]
): void {
  if (typeof window === 'undefined' || !store.slug) return;
  try {
    const current = leerMarketCart();
    // Conserva todos los productos de otras tiendas, y también productos de esta tienda
    // que no tengan id (por si vinieran de una fuente legacy sin id).
    const others = current.filter((it) => it.storeSlug !== store.slug);
    const mapped: SyncedCartItem[] = lines
      .filter((l) => l.quantity > 0 && !l.id.startsWith('demo-'))
      .map((l) => ({
        key: `${store.slug}::${l.clave}`,
        id: l.id,
        pres: l.pres,
        name: l.name,
        price: l.price,
        quantity: l.quantity,
        img: l.img,
        storeSlug: store.slug,
        storeName: store.name || store.slug,
        storeLogo: store.logoImage || undefined,
        storeWhatsapp: store.whatsapp || undefined,
        storeExternalUrl: store.externalUrl || undefined,
      }));

    const next = [...others, ...mapped];
    if (next.length === 0) localStorage.removeItem(MARKET_CART_KEY);
    else localStorage.setItem(MARKET_CART_KEY, JSON.stringify(next));

    window.dispatchEvent(
      new CustomEvent(CART_SYNC_EVENT, { detail: { source: 'store', storeSlug: store.slug } })
    );
  } catch { /* sin storage */ }
}
