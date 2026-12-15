'use client';

import React, { useEffect, useRef, useState } from 'react';

export type MotionRevealPreset = 'none' | 'subtle' | 'editorial' | 'cinematic';

/**
 * Lightweight, GPU-accelerated scroll-reveal wrapper using native IntersectionObserver.
 * - Zero Framer Motion client bundle overhead on live sites.
 * - Adapts easing, distance, and subtlety to the site's global `motionPreset`.
 * - Automatically respects `prefers-reduced-motion: reduce`.
 * - SSR-safe: never hides above-the-fold content before hydration.
 */
export function SectionRevealIsland({
  children,
  delayMs = 0,
  preset = 'subtle',
}: {
  children: React.ReactNode;
  delayMs?: number;
  preset?: MotionRevealPreset;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'idle' | 'hidden' | 'visible'>('idle');

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;

    if (preset === 'none') {
      setState('visible');
      return;
    }

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setState('visible');
      return;
    }

    const rect = el.getBoundingClientRect();
    // Already visible above or near the fold -> reveal immediately without hiding
    if (rect.top < window.innerHeight * 0.92) {
      setState('visible');
      return;
    }

    setState('hidden');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setState('visible');
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: '0px 0px -60px 0px', threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [preset]);

  if (preset === 'none') {
    return <div>{children}</div>;
  }

  const isHidden = state === 'hidden';
  const hiddenTransform =
    preset === 'cinematic'
      ? 'translate3d(0, 34px, 0) scale(0.975)'
      : preset === 'editorial'
        ? 'translate3d(0, 24px, 0) scale(0.988)'
        : 'translate3d(0, 14px, 0)';
  const durationSec = preset === 'cinematic' ? 0.82 : preset === 'editorial' ? 0.66 : 0.44;
  const easing =
    preset === 'cinematic'
      ? 'cubic-bezier(0.16, 1, 0.3, 1)'
      : 'cubic-bezier(0.22, 1, 0.36, 1)';

  return (
    <div
      ref={ref}
      data-cz-motion-preset={preset}
      style={{
        opacity: isHidden ? 0 : 1,
        transform: isHidden ? hiddenTransform : 'translate3d(0, 0, 0) scale(1)',
        filter: preset === 'cinematic' && isHidden ? 'blur(4px)' : 'blur(0px)',
        transition:
          state === 'idle'
            ? undefined
            : `opacity ${durationSec}s ${easing} ${delayMs}ms, transform ${durationSec + 0.06}s ${easing} ${delayMs}ms${
                preset === 'cinematic' ? `, filter ${durationSec}s ${easing} ${delayMs}ms` : ''
              }`,
        willChange: isHidden ? 'opacity, transform' : undefined,
      }}
    >
      {children}
    </div>
  );
}
