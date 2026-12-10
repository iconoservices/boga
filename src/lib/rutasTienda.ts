// Cada pestaña de una tienda tiene su propia dirección: /<tienda>/servicios, /<tienda>/obras, /<tienda>/contacto…
// El segmento de la dirección es el id de la pestaña de la plantilla. La pestaña inicial vive en /<tienda> (sin segmento).
//
// Una plantilla participa si está en RUTAS_PLANTILLA Y usa el hook `useTabRuta` (templates/shared/useTabRuta.ts) para su pestaña
// activa. Las que todavía no están aquí siguen como antes: una sola dirección con pestañas internas.

export interface SeccionRuta {
  /** Texto del título de la página para Google ("<título> · <tienda>"). */
  titulo: string;
  /** false = no se indexa (p. ej. el carrito): sigue funcionando el enlace, pero Google no lo lista. */
  indexar?: boolean;
}

export interface RutasPlantilla {
  /** Id de la pestaña que se ve en /<tienda>. */
  inicial: string;
  /** Pestañas con dirección propia (todas menos la inicial), por id. */
  secciones: Record<string, SeccionRuta>;
}

const contacto: SeccionRuta = { titulo: 'Contacto' };
const pedidos: SeccionRuta = { titulo: 'Tu pedido', indexar: false };
const perfil: SeccionRuta = { titulo: 'Mi perfil', indexar: false };

export const RUTAS_PLANTILLA: Record<string, RutasPlantilla> = {
  empresa: {
    inicial: 'home',
    secciones: { servicios: { titulo: 'Servicios' }, obras: { titulo: 'Obras realizadas' }, nosotros: { titulo: 'Nosotros' }, contacto, perfil },
  },
  academia: { inicial: 'home', secciones: { grupos: { titulo: 'Grupos y horarios' }, alumnos: { titulo: 'Alumnos y padres', indexar: false }, contacto, perfil } },
  gas: { inicial: 'home', secciones: { productos: { titulo: 'Productos' }, contacto, perfil } },
  belleza: { inicial: 'home', secciones: { servicios: { titulo: 'Servicios' }, productos: { titulo: 'Productos' }, pedidos, contacto, perfil } },
  polleria: { inicial: 'home', secciones: { menu: { titulo: 'Carta y precios' }, pedidos, contacto, perfil } },
  fichadigital: { inicial: 'home', secciones: { menu: { titulo: 'Carta y precios' }, pedidos, contacto, perfil } },
  fichaplana: { inicial: 'home', secciones: { menu: { titulo: 'Carta y precios' }, pedidos, contacto, perfil } },
  iniciocatalogo: { inicial: 'home', secciones: { menu: { titulo: 'Carta y precios' }, pedidos, contacto, perfil } },
  menudirecto: { inicial: 'menu', secciones: { carta: { titulo: 'Carta y precios' }, pedidos, contacto, perfil } },
  detalles: { inicial: 'menu', secciones: { pedidos, contacto, perfil } },
  flores: { inicial: 'menu', secciones: { pedidos, contacto, perfil } },
  bazar: { inicial: 'menu', secciones: { catalogo: { titulo: 'Catálogo' }, pedidos, contacto, perfil } },
  tecnologia: { inicial: 'home', secciones: { catalogo: { titulo: 'Catálogo' }, pedidos, contacto, perfil } },
  delva: { inicial: 'home', secciones: { tienda: { titulo: 'Tienda' }, pedidos, contacto, perfil } },
  coleccion: { inicial: 'inicio', secciones: { catalogo: { titulo: 'Colección' }, pedidos, contacto, perfil } },
  veterinaria: {
    inicial: 'home',
    secciones: { menu: { titulo: 'Tienda' }, cartilla: { titulo: 'Cartilla de mascota' }, pedidos, contacto, perfil },
  },
};

/** Sección válida de una plantilla, o null (no participa, o ese segmento no existe). La pestaña inicial no tiene sección propia. */
export function seccionDe(plantilla: string, seccion: string): SeccionRuta | null {
  return RUTAS_PLANTILLA[plantilla]?.secciones[seccion] ?? null;
}

/** Convierte un nombre o href de categoría ("Relojes", "Tecnología", "Lentes") en slug URL limpio. */
export function slugCategoria(valor: string): string {
  return (valor || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
