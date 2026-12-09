'use client';

import { useEffect, useRef, useState } from 'react';
import { buildCustomerToVendorWhatsAppUrl } from '@/lib/enquiry-utils';
import { attachCuzmifySitePrimitives } from '@/core/site-primitives-runtime';

interface LightboxMediaItem {
  src: string;
  alt: string;
  isVideo: boolean;
}

/**
 * Lightweight (<2KB) delegated client runtime mounted on live published sites (`/s/[domain]`).
 * 1. Pre-selects a service in the booking form when a visitor taps any service CTA (`[data-select-service]`).
 * 2. Intercepts `<form data-cuzmify-enquiry="true">` (and legacy `#booking` forms), logs the lead to
 *    PostgreSQL via `/api/enquiries`, and opens WhatsApp with the structured booking brief.
 */
export function PublicEnquiryRuntime({
  siteId,
  domain,
  businessName,
  whatsappPhone,
}: {
  siteId: string;
  domain?: string;
  businessName: string;
  whatsappPhone?: string | null;
}) {
  const [lightboxItems, setLightboxItems] = useState<LightboxMediaItem[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Attach declarative data-cz-* interactive primitives (tabs, filters, before/after, countdown, copy, carousel, drawers)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const detach = attachCuzmifySitePrimitives(document, {
      onToast: (message) => {
        setToastMsg(message);
        if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2200);
      },
    });
    return () => {
      detach();
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Lightweight session-deduped page view beacon for Dashboard analytics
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
    const handleKeyDown = (e: KeyboardEvent) => {
      if (lightboxIdx === null) return;
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowRight' && lightboxItems.length > 1) {
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % lightboxItems.length));
      } else if (e.key === 'ArrowLeft' && lightboxItems.length > 1) {
        setLightboxIdx((prev) => (prev === null ? null : (prev - 1 + lightboxItems.length) % lightboxItems.length));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIdx, lightboxItems.length]);

  useEffect(() => {
    const trackWhatsAppClick = () => {
      if (!siteId || typeof window === 'undefined') return;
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
      } catch {
        // Non-critical telemetry
      }
    };

    const handleClick = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;

      // Track outbound WhatsApp button / CTA taps
      const anchor = el?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (anchor) {
        const href = (anchor.getAttribute('href') || '').toLowerCase();
        if (href.includes('wa.me/') || href.includes('api.whatsapp.com/')) {
          trackWhatsAppClick();
        }
      }

      const galleryMedia = el?.closest?.('[data-cuzmify-img-role="gallery"]') as HTMLImageElement | HTMLVideoElement | null;
      if (galleryMedia && !galleryMedia.closest('a')) {
        const allNodes = Array.from(
          document.querySelectorAll<HTMLImageElement | HTMLVideoElement>('[data-cuzmify-img-role="gallery"]')
        );
        const items: LightboxMediaItem[] = allNodes
          .map((node) => ({
            src: node.currentSrc || node.getAttribute('src') || '',
            alt: node.getAttribute('alt') || businessName || 'Portfolio item',
            isVideo: node.tagName.toLowerCase() === 'video' || node.getAttribute('data-cuzmify-media-kind') === 'video',
          }))
          .filter((item) => Boolean(item.src));
        const clickedSrc = galleryMedia.currentSrc || galleryMedia.getAttribute('src') || '';
        const idx = Math.max(0, items.findIndex((i) => i.src === clickedSrc));
        if (items.length > 0) {
          e.preventDefault();
          setLightboxItems(items);
          setLightboxIdx(idx);
          return;
        }
      }

      const target = el?.closest?.('[data-select-service]') as HTMLElement | null;
      if (!target) return;
      const serviceVal = target.getAttribute('data-select-service');
      if (!serviceVal) return;

      const selectEl = document.querySelector<HTMLSelectElement>(
        'form[data-cuzmify-enquiry="true"] select[name="serviceName"], section#booking select'
      );
      if (selectEl) {
        const match = Array.from(selectEl.options).find(
          (o) => o.value === serviceVal || o.text.includes(serviceVal.split('(')[0].trim())
        );
        if (match) selectEl.value = match.value;
      }
    };

    const handleSubmit = async (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement | null;
      if (!form || !form.matches('form[data-cuzmify-enquiry="true"]')) return;
      e.preventDefault();

      const fd = new FormData(form);
      const clientName = String(fd.get('clientName') || '').trim();
      const clientPhone = String(fd.get('clientPhone') || '').trim();
      const serviceName = String(fd.get('serviceName') || '').trim();
      const eventDate = String(fd.get('eventDate') || '').trim();
      const location = String(fd.get('location') || '').trim();
      const notes = String(fd.get('notes') || '').trim();

      const resolvedWa = form.getAttribute('data-whatsapp') || whatsappPhone || '';
      const resolvedBiz = form.getAttribute('data-business-name') || businessName;
      const feedbackEl = form.querySelector<HTMLElement>('[data-cuzmify-enquiry-feedback="true"]');
      const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');

      if (submitBtn) submitBtn.disabled = true;
      if (feedbackEl) {
        feedbackEl.style.display = 'block';
        feedbackEl.textContent = 'Saving your enquiry…';
      }

      const localWaUrl = buildCustomerToVendorWhatsAppUrl(resolvedWa, {
        businessName: resolvedBiz,
        clientName,
        clientPhone,
        serviceName,
        eventDate,
        location,
        notes,
      });

      let finalWaUrl = localWaUrl;

      try {
        const res = await fetch('/api/enquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            siteId: form.getAttribute('data-site-id') || siteId,
            domain,
            businessName: resolvedBiz,
            fallbackWhatsapp: resolvedWa,
            clientName,
            clientPhone,
            serviceName,
            eventDate,
            location,
            notes,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.whatsappUrl) finalWaUrl = data.whatsappUrl;
        }
      } catch {
        // Fallback to client-built WhatsApp link if offline/flaky 3G
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }

      if (finalWaUrl) {
        trackWhatsAppClick();
        if (feedbackEl) {
          feedbackEl.textContent = '✓ Enquiry recorded! Opening WhatsApp…';
        }
        window.location.href = finalWaUrl;
      } else {
        if (feedbackEl) {
          feedbackEl.textContent = `✓ Thank you, ${clientName}! Your enquiry has been sent to ${resolvedBiz}.`;
        }
        form.reset();
      }
    };

    document.addEventListener('click', handleClick);
    document.addEventListener('submit', handleSubmit);
    return () => {
      document.removeEventListener('click', handleClick);
      document.removeEventListener('submit', handleSubmit);
    };
  }, [siteId, domain, businessName, whatsappPhone]);

  const showLightbox = lightboxIdx !== null && Boolean(lightboxItems[lightboxIdx]);
  const active = showLightbox && lightboxIdx !== null ? lightboxItems[lightboxIdx] : null;

  if (!showLightbox && !toastMsg) {
    return null;
  }

  return (
    <>
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[10001] px-4 py-2 rounded-full bg-[#0F172A]/92 text-white text-xs font-semibold shadow-lg backdrop-blur-md pointer-events-none"
        >
          ✓ {toastMsg}
        </div>
      )}

      {showLightbox && active && lightboxIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Portfolio media viewer"
          onClick={() => setLightboxIdx(null)}
          className="fixed inset-0 z-[10000] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            aria-label="Close viewer"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white text-xl font-bold flex items-center justify-center cursor-pointer"
          >
            ×
          </button>

          {lightboxItems.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((lightboxIdx - 1 + lightboxItems.length) % lightboxItems.length);
              }}
              aria-label="Previous item"
              className="absolute left-3 sm:left-6 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white text-lg font-bold flex items-center justify-center cursor-pointer"
            >
              ‹
            </button>
          )}

          <div onClick={(e) => e.stopPropagation()} className="max-w-4xl max-h-[85vh] flex flex-col items-center gap-3">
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
              {active.alt} {lightboxItems.length > 1 ? `(${lightboxIdx + 1}/${lightboxItems.length})` : ''}
            </p>
          </div>

          {lightboxItems.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((lightboxIdx + 1) % lightboxItems.length);
              }}
              aria-label="Next item"
              className="absolute right-3 sm:right-6 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white text-lg font-bold flex items-center justify-center cursor-pointer"
            >
              ›
            </button>
          )}
        </div>
      )}
    </>
  );
}
