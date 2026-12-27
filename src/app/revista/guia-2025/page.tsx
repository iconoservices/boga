import type { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import { enMarketplace } from "@/lib/modulos";
import { hrefTienda, esFuera } from "@/lib/tiendaUrl";
import type { Categoria2025 } from "@/lib/guia2025";
import Guia2025Client, { type NegocioGuiaReal, type ProductoGuia } from "./Guia2025Client";

export const revalidate = 300;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://bogahub.app";
const DOMINIO = new URL(SITE_URL).host;

export const metadata: Metadata = {
  title: "Guía Comercial & Turística de Pucallpa 2026 · Revista De la Selva",
  description:
    "Edición Oficial 2026 de De la Selva: Pucallpa en 48 horas, mejores restaurantes (El Tuyuyo, PapáCholo, Balsa Anaconda), cafés de cacao ucayalino, hoteles y rutas en Yarinacocha y el Boquerón.",
  keywords: [
    "Guia turistica Pucallpa 2026",
    "que hacer en Pucallpa",
    "mejores restaurantes en Pucallpa",
    "mejores hoteles en Pucallpa",
    "Yarinacocha",
    "Revista De la Selva",
    "BogaHub",
  ],
  alternates: { canonical: "/revista/guia-2025" },
  openGraph: {
    type: "website",
    locale: "es_PE",
    url: "/revista/guia-2025",
    siteName: "BogaHub · Revista De la Selva",
    title: "Guía Comercial & Turística de Pucallpa 2026 · De la Selva",
    description:
      "Restaurantes icónicos, cafés de cacao ucayalino, hoteles y rutas recomendadas de Pucallpa en la edición anual de De la Selva.",
    images: [{ url: `${SITE_URL}/portada-guia-2025.jpg`, width: 900, height: 1200, alt: "Portada Guía Oficial Pucallpa 2026" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Guía Comercial & Turística de Pucallpa 2026 · De la Selva",
    description:
      "Restaurantes, cafés de cacao, hoteles y rutas imperdibles de Pucallpa y Ucayali.",
    images: [`${SITE_URL}/portada-guia-2025.jpg`],
  },
};

function clasificarCategoria(rawCat?: string | null, template?: string | null, nombre?: string | null): Categoria2025 {
  const txt = `${rawCat || ""} ${template || ""} ${nombre || ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (/(hotel|hosped|hostal|lodge|apart|cabana|bungalow|posada)/.test(txt)) return "Hospedaje";
  if (/(tour|turism|viaje|aventur|artesan|recreo|excursion)/.test(txt)) return "Turismo & Aventura";
  if (/(bar|pub|discotec|lounge|coctel|licor|nocturn|terraza)/.test(txt)) return "Vida Nocturna";
  if (
    /(poller|restaur|comida|cevich|cafe|panader|pizz|chifa|hamburg|helad|juguer|pastel|parrill|gastronom|food|bodegon|huarique|menu|sushi|broaster|brasa)/.test(
      txt,
    )
  ) {
    return "Gastronomía";
  }
  if (
    /(servic|taller|mecan|clinic|dental|salud|veterin|spa|barber|salon|imprent|disen|gimnas|gym|educac|lavand|foto|tecnic|abog|contab|inmob|gasfiter|electric)/.test(
      txt,
    )
  ) {
    return "Servicios";
  }
  return "Comercio";
}

function calcularNivelPrecio(precios: number[]): "$" | "$$" | "$$$" | undefined {
  const validos = precios.filter((p) => Number.isFinite(p) && p > 0);
  if (validos.length === 0) return undefined;
  const promedio = validos.reduce((a, b) => a + b, 0) / validos.length;
  if (promedio <= 25) return "$";
  if (promedio <= 90) return "$$";
  return "$$$";
}

function limpiarWhatsapp(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const digitos = String(raw).replace(/\D/g, "");
  if (digitos.length < 7) return undefined;
  return digitos.length === 9 && digitos.startsWith("9") ? `51${digitos}` : digitos;
}

function armarNotaEditorial(
  nombre: string,
  categoria: Categoria2025,
  subcategoria: string,
  tagline: string,
  descripcion: string,
  zona: string,
  productos: ProductoGuia[],
): string[] {
  const parrafos: string[] = [];

  if (tagline) {
    parrafos.push(`“${tagline}”`);
  } else {
    parrafos.push(
      `${nombre} forma parte de la selección oficial de ${categoria.toLowerCase()} de BogaHub en Pucallpa.`,
    );
  }

  if (descripcion && descripcion !== tagline) {
    parrafos.push(descripcion);
  } else {
    const rubro = subcategoria ? subcategoria.toLowerCase() : categoria.toLowerCase();
    parrafos.push(
      `Ubicado en ${zona}, este negocio local destaca en el rubro de ${rubro} con atención directa y catálogo digital actualizado en BogaHub.`,
    );
  }

  if (productos.length > 0) {
    const nombres = productos
      .slice(0, 3)
      .map((p) => p.name)
      .join(", ");
    parrafos.push(
      `Entre las opciones que puedes encontrar en su tienda destacan ${nombres}${productos.length > 3 ? " y más alternativas disponibles para pedir o consultar en línea" : ""}.`,
    );
  }

  return parrafos;
}

async function cargarNegociosReales(): Promise<NegocioGuiaReal[]> {
  try {
    const [storesRes, productsRes] = await Promise.all([
      supabase.from("stores").select("*"),
      supabase
        .from("products")
        .select("id,name,price,image,store,status,en_market"),
    ]);

    if (storesRes.error || !storesRes.data) return [];

    const esTiendaReventa = (s: Record<string, unknown>) => {
      const tpl = String(s.template || "").toLowerCase();
      const cat = String(s.marketplace_category || "").toLowerCase();
      return (
        tpl === "network" ||
        Boolean(s.es_revendedor) ||
        Boolean(s.esRevendedor) ||
        cat.includes("reventa") ||
        cat.includes("revendedor") ||
        cat.includes("dropship")
      );
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tiendasVisibles = (storesRes.data as any[]).filter(
      (s) => s.status !== "inactive" && enMarketplace(s.modulos) && !esTiendaReventa(s),
    );

    // Agrupar productos activos por tienda
    const productosPorTienda = new Map<string, ProductoGuia[]>();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const p of (productsRes.data ?? []) as any[]) {
      if (p.status === "Agotado" || p.status === "Inactivo" || p.en_market === false) continue;
      const slug = String(p.store || "");
      if (!slug) continue;
      const lista = productosPorTienda.get(slug) ?? [];
      lista.push({
        id: String(p.id),
        name: String(p.name || "").trim(),
        price: Number(p.price) || 0,
        image: typeof p.image === "string" && p.image.trim() ? p.image.trim() : undefined,
      });
      productosPorTienda.set(slug, lista);
    }

    const negocios: NegocioGuiaReal[] = tiendasVisibles.map((s) => {
      const slug = String(s.slug || "");
      const nombre = String(s.name || slug).trim();
      const tagline = typeof s.tagline === "string" ? s.tagline.trim() : "";
      const descripcion = typeof s.description === "string" ? s.description.trim() : "";
      const subcategoria = typeof s.marketplace_category === "string" ? s.marketplace_category.trim() : "";
      const categoria = clasificarCategoria(subcategoria, s.template, nombre);
      const prods = productosPorTienda.get(slug) ?? [];
      const prodsConFoto = prods.filter((p) => Boolean(p.image));
      const productosDestacados = (prodsConFoto.length > 0 ? prodsConFoto : prods).slice(0, 4);

      const heroImg = typeof s.hero_image === "string" ? s.hero_image.trim() : "";
      const logoImg = typeof s.logo_image === "string" ? s.logo_image.trim() : "";
      const img = heroImg || productosDestacados[0]?.image || logoImg || "";

      const zona =
        (typeof s.address === "string" && s.address.trim()) ||
        (typeof s.location === "string" && s.location.trim()) ||
        "Pucallpa · Ucayali";

      const horario = typeof s.hours === "string" && s.hours.trim() ? s.hours.trim() : undefined;
      const externalUrl =
        (typeof s.external_url === "string" && s.external_url.trim()) ||
        (s.subdominio_activo ? `https://${slug}.${DOMINIO}` : null);
      const href = hrefTienda(slug, externalUrl);

      const resumen =
        tagline ||
        descripcion ||
        (prods.length > 0
          ? `${subcategoria || categoria} en ${zona} con ${prods.length} ${prods.length === 1 ? "producto disponible" : "productos disponibles"} en BogaHub.`
          : `${subcategoria || categoria} seleccionado en la Guía Oficial de Pucallpa.`);

      return {
        id: slug,
        slug,
        nombre,
        categoria,
        subcategoria: subcategoria || undefined,
        img,
        logo: logoImg || undefined,
        resumen,
        notaEditorial: armarNotaEditorial(
          nombre,
          categoria,
          subcategoria,
          tagline,
          descripcion,
          zona,
          productosDestacados,
        ),
        zona,
        horario,
        whatsapp: limpiarWhatsapp(s.whatsapp || s.phone),
        href,
        externo: esFuera(href),
        precio: calcularNivelPrecio(prods.map((p) => p.price)),
        productosDestacados,
        totalProductos: prods.length,
      };
    });

    // Ordenar poniendo primero los negocios con foto y más catálogo
    negocios.sort((a, b) => {
      const scoreA = (a.img ? 100 : 0) + a.totalProductos;
      const scoreB = (b.img ? 100 : 0) + b.totalProductos;
      return scoreB - scoreA;
    });

    // Marcar hasta los primeros 3–4 negocios con foto como destacados de la guía
    let marcados = 0;
    for (const n of negocios) {
      if (marcados < 3 && n.img) {
        n.destacado = true;
        n.badge = marcados === 0 ? "Destacado" : "Recomendado";
        marcados++;
      } else {
        n.badge = "En la Guía";
      }
    }

    return negocios;
  } catch {
    return [];
  }
}

export default async function Guia2025Page() {
  const negocios = await cargarNegociosReales();
  const issueLd = {
    "@context": "https://schema.org",
    "@type": "PublicationIssue",
    name: "De la Selva · Edición #01: Guía Comercial & Turística de Pucallpa 2026",
    issueNumber: "01",
    datePublished: "2026",
    inLanguage: "es-PE",
    image: `${SITE_URL}/portada-guia-2025.jpg`,
    url: `${SITE_URL}/revista/guia-2025`,
    publisher: { "@type": "Organization", name: "BogaHub", url: SITE_URL },
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(issueLd) }}
      />
      <Guia2025Client negocios={negocios} />
    </>
  );
}
