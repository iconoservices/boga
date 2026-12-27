// Secciones indexables de la Edición #01: Guía Comercial & Turística · Pucallpa 2026 (Revista De la Selva).
// Cada sección tiene su propia URL SEO (/revista/guia-2025/[seccion]) y abre la revista directo en ese capítulo.

export interface SeccionGuia {
  slug: string;
  spreadId: string;
  spreadIdx: number;
  paginas: string;
  categoria: string;
  titulo: string;
  bajada: string;
  img: string;
  imgAlt: string;
  seoKeywords: string[];
}

export const SECCIONES_GUIA: SeccionGuia[] = [
  {
    slug: "pucallpa-en-48-horas",
    spreadId: "pucallpa-48h",
    spreadIdx: 1,
    paginas: "02 — 03",
    categoria: "Ciudad & Guía",
    titulo: "Pucallpa en 48 horas: qué hacer, clima y cómo moverse",
    bajada:
      "Guía práctica para recorrer la capital de Ucayali: Plaza de Armas, Catedral, Reloj Público, clima tropical y tarifas reales de motocarro.",
    img: "/edicion-guia-2025/pucallpa-plaza.jpg",
    imgAlt: "Plaza de Armas y Catedral de Pucallpa",
    seoKeywords: [
      "que hacer en Pucallpa",
      "Pucallpa en 48 horas",
      "guia turistica Pucallpa 2026",
      "Plaza de Armas de Pucallpa",
      "motocarro Pucallpa precios",
    ],
  },
  {
    slug: "restaurantes-de-autor-pucallpa",
    spreadId: "gastronomia-1",
    spreadIdx: 2,
    paginas: "04 — 05",
    categoria: "Gastronomía",
    titulo: "La nueva mesa amazónica: El Tuyuyo y PapáCholo en Pucallpa",
    bajada:
      "Restaurantes recomendados en Pucallpa que elevan el paiche, la cocona, el ají charapita y el camu camu a nivel de autor.",
    img: "/edicion-guia-2025/gastronomia-paiche.jpg",
    imgAlt: "Alta cocina amazónica con paiche y cocona en Pucallpa",
    seoKeywords: [
      "mejores restaurantes en Pucallpa",
      "El Tuyuyo Pucallpa",
      "PapaCholo Restaurante Pucallpa",
      "donde comer en Pucallpa",
      "gastronomia amazonica Ucayali",
    ],
  },
  {
    slug: "platos-tipicos-y-clasicos-pucallpa",
    spreadId: "gastronomia-2",
    spreadIdx: 3,
    paginas: "06 — 07",
    categoria: "Gastronomía",
    titulo: "Balsa Anaconda, parrillas y los 5 platos que debes probar en Pucallpa",
    bajada:
      "Restaurantes clásicos frente a la laguna de Yarinacocha y el menú esencial de Ucayali: tacacho con cecina, patarashca, juane, inchicapi y ceviche de doncella.",
    img: "/edicion-guia-2025/balsa-anaconda.jpg",
    imgAlt: "Balsa Turística Anaconda sobre la laguna de Yarinacocha",
    seoKeywords: [
      "Balsa Turistica Anaconda Yarinacocha",
      "platos tipicos de Pucallpa",
      "tacacho con cecina Pucallpa",
      "patarashca Pucallpa",
      "La Chonta al Palo Pucallpa",
    ],
  },
  {
    slug: "cafes-y-cacao-fino-ucayali",
    spreadId: "cafes-cacao",
    spreadIdx: 4,
    paginas: "08 — 09",
    categoria: "Cafés & Cacao",
    titulo: "La ruta del cacao y el café en Pucallpa: Ukaw, Manu Café y Rutta",
    bajada:
      "Chocolaterías artesanales de cacao fino ucayalino y cafeterías de especialidad para disfrutar las tardes en Pucallpa.",
    img: "/edicion-guia-2025/cafe-cacao-ucayali.jpg",
    imgAlt: "Chocolate fino amazónico y café de especialidad en Pucallpa",
    seoKeywords: [
      "cafeterias en Pucallpa",
      "Ukaw chocolate Pucallpa",
      "Manu Cafe Pucallpa",
      "Rutta Cafe Pucallpa",
      "cacao fino de Ucayali",
    ],
  },
  {
    slug: "cuando-visitar-pucallpa",
    spreadId: "intermedio-1",
    spreadIdx: 5,
    paginas: "10 — 11",
    categoria: "Planifica tu Viaje",
    titulo: "¿Cuándo visitar Pucallpa? Clima, verano amazónico y festividades",
    bajada:
      "Temporada seca (mayo a septiembre) vs. creciente y lluvias (octubre a abril): elige la mejor época para viajar a Ucayali.",
    img: "/edicion-guia-2025/yarinacocha-bulevar.jpg",
    imgAlt: "Bulevar y laguna de Yarinacocha en Pucallpa",
    seoKeywords: [
      "cuando viajar a Pucallpa",
      "mejor epoca para visitar Pucallpa",
      "clima en Pucallpa Ucayali",
      "Fiesta de San Juan Pucallpa",
    ],
  },
  {
    slug: "mejores-hoteles-en-pucallpa",
    spreadId: "hospedaje",
    spreadIdx: 6,
    paginas: "12 — 13",
    categoria: "Hospedaje",
    titulo: "Dónde hospedarse en Pucallpa: Wyndham, Casa Andina, Manish y Del Castillo",
    bajada:
      "Selección de hoteles ejecutivos con piscina en el centro y ecolodges rodeados de vegetación en la ruta a Yarinacocha.",
    img: "/edicion-guia-2025/hotel-piscina-lujo.jpg",
    imgAlt: "Hotel con piscina rodeado de palmeras en Pucallpa",
    seoKeywords: [
      "mejores hoteles en Pucallpa",
      "donde hospedarse en Pucallpa",
      "Wyndham Costa del Sol Pucallpa",
      "Casa Andina Select Pucallpa",
      "Manish Hotel Ecologico Pucallpa",
    ],
  },
  {
    slug: "yarinacocha-san-francisco-y-boqueron",
    spreadId: "turismo-rutas",
    spreadIdx: 7,
    paginas: "14 — 15",
    categoria: "Turismo & Rutas",
    titulo: "Turismo en Ucayali: Laguna de Yarinacocha, San Francisco Shipibo y Velo de la Novia",
    bajada:
      "Las rutas imperdibles desde Pucallpa: paseo en bote por Yarinacocha, talleres de arte Kené shipibo-konibo y las cascadas del Boquerón del Padre Abad.",
    img: "/edicion-guia-2025/yarinacocha-laguna.jpg",
    imgAlt: "Laguna de Yarinacocha en Pucallpa, Ucayali",
    seoKeywords: [
      "lugares turisticos de Pucallpa",
      "Laguna de Yarinacocha",
      "Comunidad Nativa San Francisco Pucallpa",
      "Velo de la Novia Boqueron del Padre Abad",
      "turismo en Ucayali",
    ],
  },
];

export function seccionGuiaPorSlug(slug: string): SeccionGuia | undefined {
  return SECCIONES_GUIA.find((s) => s.slug === slug);
}
