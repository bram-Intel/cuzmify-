'use client';

import React from 'react';
import { renderCzIcon } from '@/core/icon-registry';

export interface FloatingWhatsAppIslandProps {
  phone: string;
  label?: string;
  greeting?: string;
  businessName: string;
  position?: 'bottom-right' | 'bottom-left';
  siteId?: string;
  enableTelemetry?: boolean;
}

/**
 * Lightweight native Floating WhatsApp Quick-Book CTA pill for live Cuzmify sites.
 * Tracks `whatsapp_click` telemetry automatically via sendBeacon / keepalive fetch.
 */
export function FloatingWhatsAppIsland({
  phone,
  label = 'Book on WhatsApp',
  greeting,
  businessName,
  position = 'bottom-right',
  siteId,
  enableTelemetry = true,
}: FloatingWhatsAppIslandProps) {
  const cleanPhone = (phone || '').replace(/[^\d]/g, '');
  if (!cleanPhone) return null;

  const message =
    (greeting || '').trim() ||
    `Hi ${businessName}, I'd love to check your availability and book a session.`;
  const href = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  const waIconSvg = renderCzIcon('whatsapp', { size: 17, color: '#062111' });

  const handleClick = () => {
    if (!enableTelemetry || !siteId) return;
    try {
      const payload = JSON.stringify({ siteId, event: 'whatsapp_click', source: 'floating_widget' });
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        navigator.sendBeacon('/api/analytics/track', new Blob([payload], { type: 'application/json' }));
      } else {
        void fetch('/api/analytics/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {
      // Ignore analytics errors
    }
  };

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      data-cuzmify-action="whatsapp:floating"
      aria-label={`${label} with ${businessName}`}
      className={`cz-floating-wa ${position === 'bottom-left' ? 'cz-floating-wa--left' : 'cz-floating-wa--right'}`}
    >
      <span
        aria-hidden="true"
        style={{ display: 'inline-flex', alignItems: 'center' }}
        dangerouslySetInnerHTML={{ __html: waIconSvg }}
      />
      <span>{label}</span>
    </a>
  );
}
