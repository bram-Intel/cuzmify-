'use client';

import React, { useEffect, useState } from 'react';
import { getAssetRenderSource } from '@/core/media-utils';
import type { MediaVaultAsset } from '@/core/blueprint-schema';

interface HeroSlideshowIslandProps {
  slides: MediaVaultAsset[];
  intervalSec?: number;
  variant?: 'background' | 'frame';
  className?: string;
}

/**
 * Lightweight progressive-enhancement Client Island for auto-playing Hero Slideshows.
 * - Renders Slide 0 immediately at opacity 1 with fetchPriority="high" so SSR/LCP has zero delay.
 * - Crossfades with subtle GPU Ken Burns scale motion and pauses on hover, hidden tab, or reduced motion.
 * - Exposes data-cuzmify-img-role on only the currently active slide so click-to-swap in Studio targets the visible slide.
 */
export function HeroSlideshowIsland({
  slides,
  intervalSec = 4,
  variant = 'frame',
  className = '',
}: HeroSlideshowIslandProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const safeLen = slides.length;
  const clampedActive = safeLen > 0 ? activeIndex % safeLen : 0;
  const intervalMs = Math.min(12000, Math.max(2500, Math.round((intervalSec || 4) * 1000)));

  useEffect(() => {
    if (safeLen <= 1 || isHovered || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      setActiveIndex((prev) => (prev + 1) % safeLen);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [safeLen, isHovered, intervalMs]);

  if (safeLen === 0) return null;

  const isBg = variant === 'background';
  const dotsPosition: React.CSSProperties = isBg
    ? { bottom: 26, right: 24 }
    : { bottom: 14, right: 14 };

  return (
    <div
      className={`cz-hero-slideshow ${isBg ? 'cz-hero-slideshow--bg' : ''} ${className}`.trim()}
      data-cuzmify-slideshow="true"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {slides.map((asset, idx) => {
        const isActive = idx === clampedActive;
        const src = getAssetRenderSource(asset);
        return (
          <div
            key={asset.id || `slide-${idx}`}
            className={`cz-hero-slideshow-layer ${isActive ? 'is-active' : ''}`}
            aria-hidden={!isActive}
          >
            <img
              src={src}
              alt={asset.name || `Featured showcase ${idx + 1}`}
              fetchPriority={idx === 0 ? 'high' : undefined}
              decoding={idx === 0 ? 'sync' : 'async'}
              loading="eager"
              data-cuzmify-img-role={isActive ? (idx === 0 ? 'hero' : 'gallery') : undefined}
              data-cuzmify-media-kind="image"
              data-cuzmify-asset-id={isActive ? asset.id : undefined}
            />
          </div>
        );
      })}

      {safeLen > 1 && (
        <div
          className="cz-hero-slideshow-dots"
          style={dotsPosition}
          role="tablist"
          aria-label="Hero showcase slides"
          data-cuzmify-slideshow-nav="true"
        >
          {slides.map((asset, idx) => {
            const isActive = idx === clampedActive;
            return (
              <button
                key={asset.id || `dot-${idx}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Show slide ${idx + 1} of ${safeLen}`}
                className={`cz-hero-slideshow-dot ${isActive ? 'is-active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setActiveIndex(idx);
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
