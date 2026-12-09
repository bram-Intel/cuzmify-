'use client';

import React, { useEffect, useRef, useState } from 'react';

/**
 * Lightweight, GPU-accelerated scroll-reveal wrapper using native IntersectionObserver.
 * - Zero Framer Motion client bundle overhead on live sites.
 * - Automatically respects `prefers-reduced-motion: reduce`.
 * - SSR-safe: never hides above-the-fold content before hydration.
 */
export function SectionRevealIsland({
  children,
  delayMs = 0,
}: {
  children: React.ReactNode;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'idle' | 'hidden' | 'visible'>('idle');

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;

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
  }, []);

  const isHidden = state === 'hidden';

  return (
    <div
      ref={ref}
      style={{
        opacity: isHidden ? 0 : 1,
        transform: isHidden ? 'translate3d(0, 18px, 0)' : 'translate3d(0, 0, 0)',
        transition:
          state === 'idle'
            ? undefined
            : `opacity 0.52s cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, transform 0.58s cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`,
        willChange: isHidden ? 'opacity, transform' : undefined,
      }}
    >
      {children}
    </div>
  );
}
