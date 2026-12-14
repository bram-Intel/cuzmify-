'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface GalleryMediaEntry {
  id: string;
  src: string;
  poster?: string;
  alt: string;
  isVideo: boolean;
}

export function PortfolioLightboxIsland({
  items,
  gridClassName,
  galleryLayout = 'grid',
  cardRadius,
  aspectRatio,
  placeholderBg,
  studioEditable = false,
}: {
  items: GalleryMediaEntry[];
  gridClassName: string;
  galleryLayout?: 'grid' | 'list' | 'bento' | 'staggered' | 'filmstrip';
  cardRadius: number;
  aspectRatio: string;
  placeholderBg: string;
  studioEditable?: boolean;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  useEffect(() => {
    if (openIdx === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenIdx(null);
      else if (e.key === 'ArrowRight' && items.length > 1) {
        setOpenIdx((prev) => (prev === null ? null : (prev + 1) % items.length));
      } else if (e.key === 'ArrowLeft' && items.length > 1) {
        setOpenIdx((prev) => (prev === null ? null : (prev - 1 + items.length) % items.length));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [openIdx, items.length]);

  const active = openIdx !== null ? items[openIdx] : null;

  return (
    <>
      <div
        className={gridClassName}
        data-cuzmify-gallery-layout={galleryLayout}
        style={
          {
            '--cz-gallery-radius': `${cardRadius}px`,
            '--cz-gallery-aspect': aspectRatio,
          } as React.CSSProperties
        }
      >
        {items.map((item, idx) => (
          <button
            key={item.id || `gal-${idx}`}
            type="button"
            className="cz-gallery-tile"
            onClick={() => {
              if (!studioEditable) setOpenIdx(idx);
            }}
            aria-label={studioEditable ? `Swap ${item.alt}` : `View ${item.alt}`}
            style={{
              background: placeholderBg,
            }}
          >
            {item.isVideo ? (
              <video
                src={item.src}
                poster={item.poster}
                muted
                playsInline
                preload="metadata"
                data-cuzmify-img-role="gallery"
                data-cuzmify-media-kind="video"
                data-cuzmify-asset-id={item.id}
              />
            ) : (
              <img
                src={item.src}
                alt={item.alt}
                width={600}
                height={800}
                loading="lazy"
                decoding="async"
                data-cuzmify-img-role="gallery"
                data-cuzmify-media-kind="image"
                data-cuzmify-asset-id={item.id}
              />
            )}
            {galleryLayout === 'list' ? (
              <span className="cz-gallery-list-meta">
                <strong style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>{item.alt}</strong>
                <span style={{ fontSize: 12, opacity: 0.72 }}>
                  {item.isVideo ? 'Video showcase' : 'Featured gallery piece'} · Tap to view
                </span>
              </span>
            ) : !studioEditable && item.alt && galleryLayout !== 'grid' ? (
              <span className="cz-gallery-caption">{item.alt}</span>
            ) : null}
          </button>
        ))}
      </div>

      {!studioEditable && active && openIdx !== null && typeof document !== 'undefined'
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Portfolio media viewer"
              onClick={() => setOpenIdx(null)}
              className="fixed inset-0 z-[10000] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
            >
              <button
                type="button"
                onClick={() => setOpenIdx(null)}
                aria-label="Close viewer"
                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              {items.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenIdx((openIdx - 1 + items.length) % items.length);
                  }}
                  aria-label="Previous item"
                  className="absolute left-3 sm:left-6 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <div
                onClick={(e) => e.stopPropagation()}
                className="max-w-4xl max-h-[85vh] flex flex-col items-center gap-3"
              >
                {active.isVideo ? (
                  <video
                    src={active.src}
                    controls
                    autoPlay
                    playsInline
                    className="max-h-[75vh] max-w-full rounded-xl shadow-2xl bg-black"
                  />
                ) : (
                  <img
                    src={active.src}
                    alt={active.alt}
                    className="max-h-[75vh] max-w-full object-contain rounded-xl shadow-2xl"
                  />
                )}
                <p className="text-xs sm:text-sm text-white/80 text-center max-w-xl">
                  {active.alt} {items.length > 1 ? `(${openIdx + 1}/${items.length})` : ''}
                </p>
              </div>

              {items.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenIdx((openIdx + 1) % items.length);
                  }}
                  aria-label="Next item"
                  className="absolute right-3 sm:right-6 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>,
            document.body
          )
        : null}
    </>
  );
}
