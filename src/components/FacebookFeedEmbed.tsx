'use client';

import React from 'react';

interface FacebookFeedEmbedProps {
  /** Lista de URLs de publicaciones individuales (o separadas por salto de línea/coma). */
  postUrls?: string | string[] | null;
  titulo?: string;
  compact?: boolean;
}

function parsePostUrls(input?: string | string[] | null): string[] {
  if (!input) return [];
  const rawList = Array.isArray(input) ? input : input.split(/[\n,]+/);
  return rawList
    .map((u) => u.trim())
    .filter((u) => u.startsWith('http'));
}

export default function FacebookFeedEmbed({
  postUrls,
  titulo = 'Últimas publicaciones en Facebook',
  compact = false,
}: FacebookFeedEmbedProps) {
  const urls = parsePostUrls(postUrls);
  if (urls.length === 0) return null;

  return (
    <section className="w-full flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#1877F2]/10 text-[#1877F2] font-bold text-sm">
            f
          </span>
          <h2 className="font-headline-sm font-bold text-on-surface text-base sm:text-lg">
            {titulo}
          </h2>
        </div>
      </div>

      <div className={compact ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'}>
        {urls.map((url) => {
          const src = `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(
            url,
          )}&show_text=true&width=500`;
          return (
            <div
              key={url}
              className="bg-surface-container-lowest border border-surface-container-high rounded-2xl overflow-hidden flex justify-center"
            >
              <iframe
                src={src}
                title="Publicación de Facebook"
                width={500}
                height={480}
                style={{ border: 'none', overflow: 'hidden', width: '100%', maxWidth: '500px' }}
                scrolling="no"
                frameBorder={0}
                allowFullScreen
                allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                loading="lazy"
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
