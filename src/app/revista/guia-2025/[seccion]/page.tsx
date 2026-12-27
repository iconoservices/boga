import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SECCIONES_GUIA, seccionGuiaPorSlug } from "@/lib/guiaEdicion";
import Guia2025Client from "../Guia2025Client";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://bogahub.app";

export function generateStaticParams() {
  return SECCIONES_GUIA.map((s) => ({ seccion: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ seccion: string }>;
}): Promise<Metadata> {
  const { seccion } = await params;
  const sec = seccionGuiaPorSlug(seccion);
  if (!sec) return { title: "Sección no encontrada · De la Selva" };

  const title = `${sec.titulo} · Guía Oficial Pucallpa 2026`;
  const description = sec.bajada;
  const canonical = `/revista/guia-2025/${sec.slug}`;
  const ogImg = `${SITE_URL}${sec.img}`;

  return {
    title,
    description,
    keywords: [...sec.seoKeywords, "De la Selva", "BogaHub", "Guía Oficial Pucallpa 2026"],
    alternates: { canonical },
    openGraph: {
      type: "article",
      locale: "es_PE",
      url: canonical,
      siteName: "BogaHub · Revista De la Selva",
      title,
      description,
      images: [{ url: ogImg, width: 1200, height: 900, alt: sec.imgAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImg],
    },
  };
}

export default async function SeccionGuiaPage({
  params,
}: {
  params: Promise<{ seccion: string }>;
}) {
  const { seccion } = await params;
  const sec = seccionGuiaPorSlug(seccion);
  if (!sec) notFound();

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: sec.titulo,
    description: sec.bajada,
    image: `${SITE_URL}${sec.img}`,
    inLanguage: "es-PE",
    isPartOf: {
      "@type": "PublicationIssue",
      name: "De la Selva · Edición #01: Guía Comercial & Turística de Pucallpa 2026",
      url: `${SITE_URL}/revista/guia-2025`,
    },
    author: { "@type": "Organization", name: "Redacción De la Selva · BogaHub" },
    publisher: { "@type": "Organization", name: "BogaHub", url: SITE_URL },
    mainEntityOfPage: `${SITE_URL}/revista/guia-2025/${sec.slug}`,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }}
      />
      <Guia2025Client negocios={[]} initialSlug={sec.slug} />
    </>
  );
}
