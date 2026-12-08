/* public/sw.js - Cuzmify Unified PWA & Web Push Service Worker (no stale HTML caching).
 *
 * Modeled on Jureb's production SW pattern: imports Web Push listeners and keeps every
 * page/bundle request hitting the network directly so new Vercel deploys load immediately
 * without stale precache bugs.
 */

importScripts('/push-sw.js');

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

// Network pass-through listener (zero caching — satisfies Android WebAPK installability heuristics)
self.addEventListener('fetch', () => {});
