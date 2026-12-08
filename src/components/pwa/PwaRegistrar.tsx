'use client';

import { useEffect } from 'react';

/**
 * Quietly registers Cuzmify's unified PWA & Web Push service worker (`/sw.js`)
 * on platform hosts (`cuzmify.com`) without caching stale HTML/JS bundles.
 */
export function PwaRegistrar() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const register = async () => {
      try {
        await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      } catch (err) {
        console.warn('[PWA] Service worker registration warning:', err);
      }
    };

    if (document.readyState === 'complete') {
      void register();
    } else {
      window.addEventListener('load', register, { once: true });
      return () => window.removeEventListener('load', register);
    }
  }, []);

  return null;
}
