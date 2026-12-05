'use client';

import React, { useState } from 'react';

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

function isSinglePostUrl(url: string): boolean {
  return /\/(posts|reel|videos|photo|permalink|story\.php)/i.test(url) || url.includes('story_fbid=');
}

function buildEmbedSrc(url: string, compact: boolean) {
  if (isSinglePostUrl(url)) {
    return `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(
      url,
    )}&show_text=true&width=500`;
  }
  const height = compact ? 420 : 500;
  return `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(
    url,
  )}&tabs=timeline&width=500&height=${height}&small_header=true&adapt_container_width=true&hide_cover=true&show_facepile=false`;
}

export default function FacebookFeedEmbed({
  postUrls,
  titulo = 'Últimas publicaciones en Facebook',
  compact = false,
}: FacebookFeedEmbedProps) {
  const urls = parsePostUrls(postUrls);
  const [indice, setIndice] = useState(0);

  if (urls.length === 0) return null;

  const actual = Math.min(indice, urls.length - 1);
  const prev = () => setIndice((i) => (i - 1 + urls.length) % urls.length);
  const next = () => setIndice((i) => (i + 1) % urls.length);

  if (compact) {
    return (
      <section className="w-full h-full flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#1877F2]/10 text-[#1877F2] font-bold text-sm shrink-0">
              f
            </span>
            <h2 className="font-headline-sm font-bold text-on-surface text-base truncate">
              {titulo}
            </h2>
          </div>

          {urls.length > 1 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={prev}
                aria-label="Publicación anterior"
                className="w-8 h-8 rounded-full border border-surface-container-high bg-surface-container-lowest hover:bg-surface-container-low flex items-center justify-center text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">chevron_left</span>
              </button>
              <span className="text-xs font-semibold text-secondary tabular-nums px-1">
                {actual + 1}/{urls.length}
              </span>
              <button
                type="button"
                onClick={next}
                aria-label="Siguiente publicación"
                className="w-8 h-8 rounded-full border border-surface-container-high bg-surface-container-lowest hover:bg-surface-container-low flex items-center justify-center text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">chevron_right</span>
              </button>
            </div>
          )}
        </div>

        <div className="bg-surface-container-lowest border border-surface-container-high rounded-2xl overflow-hidden flex justify-center flex-1">
          <iframe
            key={urls[actual]}
            src={buildEmbedSrc(urls[actual], true)}
            title={`Publicación de Facebook ${actual + 1}`}
            width={500}
            height={420}
            style={{ border: 'none', overflow: 'hidden', width: '100%', maxWidth: '500px' }}
            scrolling="no"
            frameBorder={0}
            allowFullScreen
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            loading="lazy"
          />
        </div>
      </section>
    );
  }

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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {urls.map((url) => (
          <div
            key={url}
            className="bg-surface-container-lowest border border-surface-container-high rounded-2xl overflow-hidden flex justify-center"
          >
            <iframe
              src={buildEmbedSrc(url, false)}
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
        ))}
      </div>
    </section>
  );
}
