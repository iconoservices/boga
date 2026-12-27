// Persistencia local de "Mi Biblioteca" en la Revista De la Selva.
// Permite guardar ediciones/libros especiales para releerlos desde la repisa de Mi Biblioteca.

export type LibroBiblioteca = {
  id: string;
  num: string;
  anio: string;
  titulo: string;
  sub: string;
  img: string;
  href: string;
  portadaTipoRevista?: {
    codigo: string;
    linea1: string;
    linea2: string;
    pie: string;
  };
};

export const LS_BIBLIOTECA_KEY = "boga_revista_biblioteca";

export const LIBRO_MAY_YUSHIN: LibroBiblioteca = {
  id: "may-yushin-2026",
  num: "Edición Especial",
  anio: "2026",
  titulo: "May Yushin · Mitos y Leyendas de la Selva",
  sub: "9 leyendas amazónicas completas en 41 páginas: Chullachaqui, Tunche, Yacumama, Bufeo Colorado, Sachamama y más.",
  img: "/edicion-mitos/portada.jpg",
  href: "/revista/mitos-y-leyendas",
  portadaTipoRevista: {
    codigo: "ESPECIAL · 2026",
    linea1: "May Yushin",
    linea2: "Mitos & Leyendas",
    pie: "Ucayali & la Amazonía · Edición Especial",
  },
};

export const LIBRO_GUIA_2025: LibroBiblioteca = {
  id: "guia-2025",
  num: "Edición #01",
  anio: "2026",
  titulo: "Guía Comercial & Turística · Pucallpa",
  sub: "Lo mejor de Pucallpa, Ucayali y la Amazonía en una sola guía oficial con negocios reales verificados.",
  img: "/portada-guia-2025.jpg?v=2026",
  href: "/revista/guia-2025",
};

export function leerBiblioteca(): LibroBiblioteca[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LS_BIBLIOTECA_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LibroBiblioteca[]) : [];
  } catch {
    return [];
  }
}

export function estaEnBiblioteca(id: string): boolean {
  return leerBiblioteca().some((b) => b.id === id);
}

export function toggleLibroBiblioteca(libro: LibroBiblioteca): { guardado: boolean; lista: LibroBiblioteca[] } {
  const actual = leerBiblioteca();
  const existe = actual.some((b) => b.id === libro.id);
  const lista = existe ? actual.filter((b) => b.id !== libro.id) : [libro, ...actual];
  try {
    localStorage.setItem(LS_BIBLIOTECA_KEY, JSON.stringify(lista));
  } catch {
    /* modo privado sin storage */
  }
  return { guardado: !existe, lista };
}
