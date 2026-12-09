'use client';

import React, { useEffect, useRef, useState } from 'react';
import { attachCuzmifySitePrimitives } from '@/core/site-primitives-runtime';

/**
 * Lightweight client island for live React-rendered sites:
 * 1. Sends session-deduped `page_view` beacon to `/api/analytics/track`.
 * 2. Tracks outbound `wa.me` / `api.whatsapp.com` taps.
 * 3. Hydrates any declarative `data-cz-*` attributes inside custom HTML or slot injections.
 */
export function SiteTelemetryAndPrimitivesIsland({ siteId }: { siteId?: string }) {
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!siteId || typeof window === 'undefined') return;
    try {
      const key = `cz_pv_${siteId}`;
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, '1');
      const payload = JSON.stringify({
        siteId,
        eventType: 'page_view',
        path: window.location.pathname,
        referrer: document.referrer || undefined,
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/analytics/track', new Blob([payload], { type: 'application/json' }));
      } else {
        void fetch('/api/analytics/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: payload,
        });
      }
    } catch {
      // Non-critical telemetry
    }
  }, [siteId]);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const handleWaClick = (e: MouseEvent) => {
      if (!siteId) return;
      const el = e.target as HTMLElement | null;
      const anchor = el?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = (anchor.getAttribute('href') || '').toLowerCase();
      if (href.includes('wa.me/') || href.includes('api.whatsapp.com/')) {
        try {
          const payload = JSON.stringify({
            siteId,
            eventType: 'whatsapp_click',
            path: window.location.pathname,
          });
          if (navigator.sendBeacon) {
            navigator.sendBeacon('/api/analytics/track', new Blob([payload], { type: 'application/json' }));
          } else {
            void fetch('/api/analytics/track', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              keepalive: true,
              body: payload,
            });
          }
        } catch {}
      }
    };

    const detachPrimitives = attachCuzmifySitePrimitives(document, {
      onToast: (message) => {
        setToastMsg(message);
        if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2200);
      },
    });

    document.addEventListener('click', handleWaClick);
    return () => {
      document.removeEventListener('click', handleWaClick);
      detachPrimitives();
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, [siteId]);

  if (!toastMsg) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[10001] px-4 py-2 rounded-full bg-[#0F172A]/92 text-white text-xs font-semibold shadow-lg backdrop-blur-md pointer-events-none"
    >
      ✓ {toastMsg}
    </div>
  );
}
