import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CAPITULOS_MITOS, capituloPorSlug } from "@/lib/mitosEdicion";
import MitosEdicionClient from "../MitosEdicionClient";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://bogahub.app";

export function generateStaticParams() {
  return CAPITULOS_MITOS.map((c) => ({ capitulo: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ capitulo: string }>;
}): Promise<Metadata> {
  const { capitulo } = await params;
  const cap = capituloPorSlug(capitulo);
  if (!cap) return { title: "Capítulo no encontrado · De la Selva" };

  const title = `${cap.titulo} · Mitos y Leyendas de la Selva (Edición Especial)`;
  const description = cap.bajada;
  const canonical = `/revista/mitos-y-leyendas/${cap.slug}`;
  const ogImg = `${SITE_URL}${cap.img}`;

  return {
    title,
    description,
    keywords: [...cap.seoKeywords, "De la Selva", "BogaHub", "Mitos y leyendas de la selva"],
    alternates: { canonical },
    openGraph: {
      type: "article",
      locale: "es_PE",
      url: canonical,
      siteName: "BogaHub · Revista De la Selva",
      title,
      description,
      images: [{ url: ogImg, width: 1200, height: 900, alt: cap.imgAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImg],
    },
  };
}

export default async function CapituloMitoPage({
  params,
}: {
  params: Promise<{ capitulo: string }>;
}) {
  const { capitulo } = await params;
  const cap = capituloPorSlug(capitulo);
  if (!cap) notFound();

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: cap.titulo,
    description: cap.bajada,
    image: `${SITE_URL}${cap.img}`,
    inLanguage: "es-PE",
    isPartOf: {
      "@type": "PublicationIssue",
      name: "De la Selva · Edición Especial Nº 02: May Yushin",
      url: `${SITE_URL}/revista/mitos-y-leyendas`,
    },
    author: { "@type": "Organization", name: "Redacción De la Selva · BogaHub" },
    publisher: { "@type": "Organization", name: "BogaHub", url: SITE_URL },
    mainEntityOfPage: `${SITE_URL}/revista/mitos-y-leyendas/${cap.slug}`,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }}
      />
      <MitosEdicionClient initialSlug={cap.slug} />
    </>
  );
}
