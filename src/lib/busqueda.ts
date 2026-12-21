// Motor de búsqueda inteligente + tracking de demanda para Boga Market.
// - Normaliza tildes, signos, stopwords y plurales simples en español.
// - Expande intenciones y sinónimos (ej: "lugares para relajarse" -> spa, masaje, sauna, piscina, hotel, etc.).
// - Puntúa coincidencias por relevancia (nombre > categoría/rubro > tienda/tagline > extras).
// - Registra las búsquedas (incluyendo las fallidas con 0 resultados) en /api/track/search.

export type SearchGroup = {
  id: string;
  label: string; // Nombre legible de la intención/categoría para analítica
  triggers: string[]; // Palabras normalizadas que disparan este grupo
  synonyms: string[]; // Palabras relacionadas que también coinciden
  suggestedCategories?: string[]; // Categorías útiles cuando no hay match exacto
};

export const STOPWORDS = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas',
  'de', 'del', 'al', 'a', 'en', 'con', 'sin', 'por', 'para',
  'y', 'o', 'u', 'e', 'que', 'donde', 'como', 'cuando', 'cual',
  'me', 'te', 'se', 'mi', 'tu', 'su', 'lo', 'le', 'les', 'es',
  'hay', 'quiero', 'busco', 'buscar', 'necesito', 'tengo', 'ver',
  'lugar', 'lugares', 'sitio', 'sitios', 'local', 'locales', 'tienda', 'tiendas',
  'pucallpa', 'cerca', 'aqui', 'buen', 'bueno', 'buena', 'buenos', 'buenas',
  'mejor', 'mejores', 'barato', 'barata', 'economico', 'economica',
]);

// Diccionario inicial de intenciones y sinónimos locales (editable/ampliable).
export const SEARCH_GROUPS: SearchGroup[] = [
  {
    id: 'relax_spa',
    label: 'Bienestar y Relax',
    triggers: [
      'relajar', 'relajarse', 'relajacion', 'relajante', 'relax', 'desestres', 'desestresarse',
      'estres', 'descansar', 'descanso', 'masaje', 'spa', 'sauna', 'jacuzzi', 'bienestar',
      'facial', 'exfoliacion', 'aromaterapia', 'terapia', 'reflexologia', 'quiromasaje', 'holistico',
    ],
    synonyms: [
      'masaje', 'spa', 'sauna', 'jacuzzi', 'relax', 'relajante', 'bienestar', 'piscina',
      'hotel', 'hospedaje', 'bungalow', 'resort', 'lodge', 'facial', 'estetica', 'belleza',
      'salon', 'yoga', 'pilates', 'terapia', 'cuidado', 'descanso', 'cafe', 'pasteleria',
    ],
    suggestedCategories: ['Salud', 'Servicios'],
  },
  {
    id: 'belleza',
    label: 'Belleza y Estética',
    triggers: [
      'belleza', 'estetica', 'peluqueria', 'barberia', 'barbero', 'cabello', 'corte', 'tinte',
      'laceado', 'alisado', 'una', 'manicure', 'pedicure', 'acrilica', 'ceja', 'pestana',
      'maquillaje', 'depilacion', 'skincare', 'crema', 'perfume', 'fragancia',
    ],
    synonyms: [
      'belleza', 'estetica', 'salon', 'spa', 'una', 'manicure', 'pedicure', 'cabello',
      'barberia', 'barbero', 'maquillaje', 'ceja', 'pestana', 'perfume', 'crema', 'facial',
      'skincare', 'cuidado', 'cosmetico', 'natura', 'shampoo', 'mascarilla',
    ],
    suggestedCategories: ['Salud', 'Moda', 'Servicios'],
  },
  {
    id: 'comida',
    label: 'Comida y Restaurantes',
    triggers: [
      'comida', 'comer', 'hambre', 'restaurante', 'almuerzo', 'cena', 'desayuno', 'menu',
      'polleria', 'pollo', 'brasa', 'ceviche', 'cevicheria', 'pizza', 'pizzeria',
      'hamburguesa', 'burger', 'chifa', 'parrilla', 'regional', 'juane', 'tacacho',
      'sandwich', 'postre', 'torta', 'helado', 'pastel', 'panaderia',
    ],
    synonyms: [
      'comida', 'restaurante', 'menu', 'pollo', 'brasa', 'ceviche', 'pizza', 'hamburguesa',
      'chifa', 'parrilla', 'combo', 'plato', 'sandwich', 'desayuno', 'almuerzo', 'cena',
      'postre', 'torta', 'helado', 'gelato', 'sundae', 'juane', 'tacacho', 'criollo', 'snack',
    ],
    suggestedCategories: ['Comida', 'Combos & Promos', 'Bebidas'],
  },
  {
    id: 'bebidas_fiesta',
    label: 'Bebidas y Vida Nocturna',
    triggers: [
      'bebida', 'tomar', 'trago', 'coctel', 'cerveza', 'licor', 'licoreria', 'vino', 'pisco',
      'whisky', 'ron', 'fiesta', 'discoteca', 'bar', 'juerga', 'noche', 'karaoke', 'cafe',
      'cafeteria', 'jugo', 'smoothie', 'gaseosa', 'refresco',
    ],
    synonyms: [
      'bebida', 'cerveza', 'licor', 'vino', 'pisco', 'coctel', 'trago', 'discoteca', 'bar',
      'sunset', 'evento', 'entrada', 'fiesta', 'cafe', 'jugo', 'smoothie', 'gaseosa', 'refresco',
    ],
    suggestedCategories: ['Bebidas', 'Comida'],
  },
  {
    id: 'regalos_detalles',
    label: 'Regalos y Detalles',
    triggers: [
      'regalo', 'detalle', 'sorpresa', 'cumpleano', 'aniversario', 'enamorado', 'novia', 'novio',
      'flor', 'floreria', 'ramo', 'rosa', 'girasol', 'peluche', 'chocolate', 'box', 'globo',
      'arreglo', 'desayuno sorpresa',
    ],
    synonyms: [
      'regalo', 'detalle', 'flor', 'ramo', 'rosa', 'arreglo', 'peluche', 'chocolate', 'box',
      'globo', 'perfume', 'joya', 'pulsera', 'collar', 'anillo', 'reloj', 'torta', 'postre',
    ],
    suggestedCategories: ['Moda', 'Comida', 'Salud'],
  },
  {
    id: 'moda_ropa',
    label: 'Moda y Calzado',
    triggers: [
      'ropa', 'moda', 'outfit', 'vestido', 'blusa', 'polo', 'camisa', 'pantalon', 'short',
      'falda', 'jean', 'casaca', 'buzo', 'uniforme', 'zapato', 'zapatilla', 'sandalia',
      'calzado', 'cartera', 'mochila', 'bolso', 'accesorio', 'lente', 'reloj', 'joya',
    ],
    synonyms: [
      'ropa', 'moda', 'boutique', 'vestido', 'blusa', 'polo', 'camisa', 'pantalon', 'short',
      'falda', 'casaca', 'buzo', 'uniforme', 'zapatilla', 'zapato', 'sandalia', 'calzado',
      'cartera', 'mochila', 'bolso', 'morral', 'reloj', 'joya', 'collar', 'arete', 'pulsera', 'anillo',
    ],
    suggestedCategories: ['Moda'],
  },
  {
    id: 'tecnologia',
    label: 'Tecnología y Electrónica',
    triggers: [
      'tecnologia', 'celular', 'telefono', 'iphone', 'samsung', 'xiaomi', 'laptop', 'computadora',
      'pc', 'tablet', 'audifono', 'airpod', 'cargador', 'cable', 'parlante', 'smartwatch',
      'teclado', 'mouse', 'usb', 'camara', 'tv', 'televisor', 'rack', 'soporte',
    ],
    synonyms: [
      'tecnologia', 'celular', 'laptop', 'tablet', 'audifono', 'cargador', 'cable', 'parlante',
      'bluetooth', 'smart', 'teclado', 'mouse', 'usb', 'camara', 'tv', 'televisor', 'rack',
      'soporte', 'pedestal', 'electronico', 'computo',
    ],
    suggestedCategories: ['Tecnología'],
  },
  {
    id: 'salud_farmacia',
    label: 'Salud y Farmacia',
    triggers: [
      'salud', 'farmacia', 'botica', 'medicina', 'medicamento', 'pastilla', 'vitamina',
      'suplemento', 'proteina', 'doctor', 'clinica', 'dentista', 'odontologia', 'psicologo',
      'fisioterapia', 'laboratorio', 'examen', 'optica', 'lente',
    ],
    synonyms: [
      'salud', 'medicamento', 'medicina', 'farmacia', 'botica', 'vitamina', 'suplemento',
      'proteina', 'bienestar', 'cuidado', 'clinica', 'dental', 'fisioterapia', 'terapia', 'optica',
    ],
    suggestedCategories: ['Salud', 'Servicios'],
  },
  {
    id: 'hogar_servicios',
    label: 'Hogar y Servicios',
    triggers: [
      'hogar', 'casa', 'mueble', 'decoracion', 'lampara', 'cortina', 'sabana', 'limpieza',
      'gas', 'balon', 'lavadero', 'ferreteria', 'electricista', 'gasfitero', 'carpintero',
      'mecanico', 'tecnico', 'reparacion', 'instalacion', 'delivery', 'servicio', 'mudanza',
    ],
    synonyms: [
      'hogar', 'mueble', 'decoracion', 'limpieza', 'gas', 'balon', 'acero', 'lavadero',
      'fregadero', 'servicio', 'tecnico', 'instalacion', 'reparacion', 'mantenimiento', 'soporte',
    ],
    suggestedCategories: ['Hogar', 'Servicios'],
  },
  {
    id: 'mascotas',
    label: 'Mascotas y Veterinaria',
    triggers: [
      'mascota', 'perro', 'gato', 'veterinaria', 'vet', 'pet', 'baño perro', 'grooming',
      'comida perro', 'comida gato', 'croqueta', 'vacuna mascota',
    ],
    synonyms: [
      'mascota', 'veterinaria', 'perro', 'gato', 'pet', 'grooming', 'croqueta', 'animal',
      'vacuna', 'desparasitacion',
    ],
    suggestedCategories: ['Servicios', 'Salud', 'Mercado'],
  },
  {
    id: 'turismo_hospedaje',
    label: 'Turismo y Hospedaje',
    triggers: [
      'hotel', 'hospedaje', 'hostal', 'bungalow', 'lodge', 'resort', 'piscina', 'tour',
      'viaje', 'vuelo', 'pasaje', 'turismo', 'paseo', 'laguna', 'yarinacocha', 'aventura',
    ],
    synonyms: [
      'hotel', 'hospedaje', 'hostal', 'bungalow', 'lodge', 'resort', 'piscina', 'tour',
      'viaje', 'vuelo', 'turismo', 'paseo', 'descanso', 'relax', 'spa',
    ],
    suggestedCategories: ['Servicios'],
  },
  {
    id: 'inmuebles',
    label: 'Inmuebles y Terrenos',
    triggers: [
      'terreno', 'lote', 'casa', 'departamento', 'alquiler', 'alquilar', 'cuarto', 'inmueble',
      'propiedad', 'venta casa', 'local comercial',
    ],
    synonyms: [
      'terreno', 'lote', 'casa', 'departamento', 'alquiler', 'inmueble', 'propiedad',
    ],
    suggestedCategories: ['Servicios'],
  },
];

/** Normaliza texto: minúsculas, sin tildes/diacríticos, sin puntuación rara. */
export function normalizarTexto(texto: string): string {
  if (!texto) return '';
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Singularización simple en español para que "masajes" coincida con "masaje". */
export function singularizarToken(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith('ces') && token.length > 4) return token.slice(0, -3) + 'z';
  if (token.endsWith('es') && token.length > 4 && !/[aeiou]es$/.test(token)) {
    return token.slice(0, -2);
  }
  if (token.endsWith('s') && !token.endsWith('ss')) {
    return token.slice(0, -1);
  }
  return token;
}

export type AnalyzedQuery = {
  raw: string;
  norm: string;
  baseTokens: string[]; // Tokens originales sin stopwords (antes de singularizar)
  tokens: string[]; // Tokens útiles sin stopwords (incluye singulares)
  expandedTerms: string[]; // Sinónimos e intenciones expandidas
  matchedGroups: SearchGroup[];
  categoriaDetectada: string | null;
  suggestedCategories: string[];
};

export type MatchEvaluation = {
  score: number;
  directMatch: boolean; // Al menos 1 token directo o frase completa coincidió
  exactMatch: boolean; // Todos los baseTokens (o su singular) o la frase completa coincidieron
  synonymOnly: boolean; // Solo coincidió por sinónimos/expansión de categoría
};

/** Analiza la consulta del usuario, extrae tokens y expande sinónimos/intenciones. */
export function analizarBusqueda(raw: string): AnalyzedQuery {
  const norm = normalizarTexto(raw);
  const rawTokens = norm ? norm.split(' ').filter((t) => t.length >= 2) : [];

  const sinStop = rawTokens.filter((t) => !STOPWORDS.has(t));
  // Si toda la frase eran stopwords, conservamos los tokens originales.
  const baseTokens = Array.from(new Set(sinStop.length > 0 ? sinStop : rawTokens));
  const tokens = Array.from(new Set(baseTokens.flatMap((t) => [t, singularizarToken(t)])));

  const matchedGroups: SearchGroup[] = [];
  const expandedSet = new Set<string>();
  const suggestedCats = new Set<string>();

  for (const group of SEARCH_GROUPS) {
    const triggered = group.triggers.some((tr) => {
      const trNorm = normalizarTexto(tr);
      if (trNorm.includes(' ')) return norm.includes(trNorm);
      const trSing = singularizarToken(trNorm);
      return tokens.some((tok) => tok === trNorm || tok === trSing || (tok.length >= 4 && trSing.length >= 4 && (tok.startsWith(trSing) || trSing.startsWith(tok))));
    });

    if (triggered) {
      matchedGroups.push(group);
      group.synonyms.forEach((s) => {
        const sn = normalizarTexto(s);
        expandedSet.add(sn);
        expandedSet.add(singularizarToken(sn));
      });
      group.suggestedCategories?.forEach((c) => suggestedCats.add(c));
    }
  }

  return {
    raw: raw.trim(),
    norm,
    baseTokens,
    tokens,
    expandedTerms: Array.from(expandedSet),
    matchedGroups,
    categoriaDetectada: matchedGroups[0]?.label || null,
    suggestedCategories: Array.from(suggestedCats),
  };
}

/**
 * Evalúa un elemento (producto o tienda) contra una consulta analizada,
 * distinguiendo coincidencias exactas/directas de coincidencias solo por sinónimos.
 */
export function evaluarCoincidencia(
  analyzed: AnalyzedQuery,
  campos: {
    name?: string;
    category?: string;
    store?: string;
    badge?: string;
    description?: string;
    extra?: string;
  }
): MatchEvaluation {
  if (!analyzed.norm) {
    return { score: 0, directMatch: false, exactMatch: false, synonymOnly: false };
  }

  const name = normalizarTexto(campos.name || '');
  const category = normalizarTexto(campos.category || '');
  const store = normalizarTexto(campos.store || '');
  const badge = normalizarTexto(campos.badge || '');
  const description = normalizarTexto(campos.description || '');
  const extra = normalizarTexto(campos.extra || '');
  const todo = `${name} ${category} ${store} ${badge} ${description} ${extra}`.trim();

  if (!todo) {
    return { score: 0, directMatch: false, exactMatch: false, synonymOnly: false };
  }

  let score = 0;
  let phraseMatch = false;

  // 1. Coincidencia exacta de frase completa (máxima prioridad)
  if (name.includes(analyzed.norm)) {
    score += 100;
    phraseMatch = true;
  } else if (category.includes(analyzed.norm)) {
    score += 70;
    phraseMatch = true;
  } else if (store.includes(analyzed.norm)) {
    score += 65;
    phraseMatch = true;
  } else if (todo.includes(analyzed.norm)) {
    score += 45;
    phraseMatch = true;
  }

  // 2. Coincidencia por tokens originales (sin stopwords)
  let tokenHits = 0;
  for (const tok of analyzed.tokens) {
    if (tok.length < 2) continue;
    let matched = false;
    if (name.includes(tok)) {
      score += 32;
      matched = true;
    } else if (category.includes(tok)) {
      score += 22;
      matched = true;
    } else if (store.includes(tok)) {
      score += 18;
      matched = true;
    } else if (badge.includes(tok) || description.includes(tok) || extra.includes(tok)) {
      score += 12;
      matched = true;
    }
    if (matched) tokenHits++;
  }

  // Bonus si coincidieron múltiples tokens
  if (tokenHits >= 2) score += tokenHits * 8;

  // Verificar si todos los conceptos base (tokens sin stopwords) aparecen en el elemento
  const allBaseTokensMatched =
    analyzed.baseTokens.length > 0 &&
    analyzed.baseTokens.every((bt) => {
      const sing = singularizarToken(bt);
      return todo.includes(bt) || todo.includes(sing);
    });

  // 3. Coincidencia por sinónimos / intención (ej: "lugares para relajarse" -> spa, masaje, hotel, piscina)
  for (const syn of analyzed.expandedTerms) {
    if (syn.length < 3) continue;
    if (name.includes(syn)) {
      score += 18;
    } else if (category.includes(syn)) {
      score += 14;
    } else if (store.includes(syn)) {
      score += 10;
    } else if (description.includes(syn) || extra.includes(syn)) {
      score += 6;
    }
  }

  const exactMatch = phraseMatch || allBaseTokensMatched;
  const directMatch = exactMatch || tokenHits > 0;
  const synonymOnly = score > 0 && !directMatch;

  return { score, directMatch, exactMatch, synonymOnly };
}

/**
 * Puntúa un elemento (producto o tienda) contra una consulta analizada.
 * Retorna 0 si no coincide; mayor número = más relevante.
 */
export function puntuarCoincidencia(
  analyzed: AnalyzedQuery,
  campos: {
    name?: string;
    category?: string;
    store?: string;
    badge?: string;
    description?: string;
    extra?: string;
  }
): number {
  return evaluarCoincidencia(analyzed, campos).score;
}

/**
 * Filtra y ordena por relevancia un catálogo de tienda usando análisis de consulta
 * (normalización de tildes, stopwords, singularización y sinónimos).
 */
export function filtrarProductosTienda<T>(
  items: T[],
  query: string,
  getCampos: (item: T) => {
    name?: string;
    category?: string;
    description?: string;
    extra?: string;
  }
): T[] {
  const q = (query || '').trim();
  if (!q) return items;
  const analyzed = analizarBusqueda(q);
  if (!analyzed.norm) return items;

  return items
    .map((item) => ({
      item,
      score: puntuarCoincidencia(analyzed, getCampos(item)),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);
}

/**
 * Registra una búsqueda en segundo plano (sendBeacon / fetch keepalive).
 * Mismo patrón que trackWhatsappClick.
 */
export function trackSearch(data: {
  query: string;
  resultsCount: number;
  productsCount?: number;
  storesCount?: number;
  categoriaDetectada?: string | null;
  origen?: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    if (typeof window === 'undefined') return;
    const raw = (data.query || '').trim();
    if (raw.length < 2) return;

    const payload = JSON.stringify({
      query_raw: raw.slice(0, 120),
      query_norm: normalizarTexto(raw).slice(0, 120),
      results_count: Math.max(0, Math.round(data.resultsCount || 0)),
      products_count: Math.max(0, Math.round(data.productsCount || 0)),
      stores_count: Math.max(0, Math.round(data.storesCount || 0)),
      categoria_detectada: data.categoriaDetectada || null,
      origen: data.origen || window.location.pathname,
      metadata: data.metadata || {},
    });

    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/track/search', new Blob([payload], { type: 'application/json' }));
    } else {
      fetch('/api/track/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Silencioso para no interferir con la experiencia del usuario
  }
}
