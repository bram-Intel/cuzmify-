import React from 'react';
import { getPublicRootDomain } from '@/lib/public-url';

interface CuzmifyWatermarkBadgeProps {
  /** Site subdomain, domain, or id passed as ?ref= for referral attribution */
  refSlug: string;
}

const SYSTEM_SANS_STACK =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/**
 * Premium floating attribution badge shown on Free-plan live sites
 * (automatically hidden on Pro sites).
 *
 * Pure Server Component (0 client JS) with inline font-stack isolation so
 * customer template fonts or custom CSS can never degrade it to browser serif.
 */
export function CuzmifyWatermarkBadge({ refSlug }: CuzmifyWatermarkBadgeProps) {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim()?.replace(/\/+$/, '') ||
    `https://${getPublicRootDomain()}`;
  const href = `${baseUrl}/onboarding?ref=${encodeURIComponent(refSlug)}`;

  return (
    <div
      data-cuzmify-watermark="true"
      className="fixed z-[9999] pointer-events-auto"
      style={{
        bottom: 'max(14px, env(safe-area-inset-bottom))',
        right: 'max(14px, env(safe-area-inset-right))',
      }}
    >
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        title="Build your own website & WhatsApp booking engine free on Cuzmify"
        className="group inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-[11px] bg-[#07151C]/90 hover:bg-[#0A1E28] border border-white/[0.15] hover:border-white/25 ring-1 ring-black/25 backdrop-blur-xl shadow-[0_8px_24px_-4px_rgba(0,0,0,0.42),0_2px_6px_-1px_rgba(0,0,0,0.22)] transition-all duration-200 hover:-translate-y-0.5"
        style={{
          fontFamily: SYSTEM_SANS_STACK,
          textDecoration: 'none',
          lineHeight: 1,
          WebkitFontSmoothing: 'antialiased',
        }}
      >
        {/* Crisp 20x20 Cuzmify Brand Mark (unique SVG gradient IDs) */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 48 48"
          width="20"
          height="20"
          fill="none"
          aria-hidden="true"
          className="shrink-0 rounded-[5px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]"
        >
          <defs>
            <linearGradient id="czWmBg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#071A24" />
              <stop offset="50%" stopColor="#0D5771" />
              <stop offset="100%" stopColor="#083D50" />
            </linearGradient>
            <linearGradient id="czWmStream" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="50%" stopColor="#3498E3" />
              <stop offset="100%" stopColor="#34D399" />
            </linearGradient>
          </defs>
          <rect width="48" height="48" rx="12" fill="url(#czWmBg)" />
          <path
            d="M 34,13 C 21,7 9,15 9,24 C 9,33 21,41 34,35"
            stroke="url(#czWmStream)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M 15,18 C 12,21 12,27 15,30"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.8"
          />
          <rect
            x="30"
            y="9"
            width="7.5"
            height="7.5"
            rx="2.5"
            fill="#38BDF8"
            transform="rotate(12 33.75 12.75)"
          />
          <rect
            x="20.25"
            y="20.25"
            width="7.5"
            height="7.5"
            rx="2.5"
            fill="#3498E3"
            transform="rotate(45 24 24)"
          />
          <circle cx="24" cy="24" r="1.4" fill="#FFFFFF" />
          <rect
            x="30"
            y="31.25"
            width="7.5"
            height="7.5"
            rx="2.5"
            fill="#34D399"
            transform="rotate(-12 33.75 35)"
          />
        </svg>

        <span
          className="inline-flex items-baseline gap-1 whitespace-nowrap"
          style={{ fontFamily: SYSTEM_SANS_STACK }}
        >
          <span
            className="text-[11px] font-medium text-white/65 group-hover:text-white/80 transition-colors"
            style={{ letterSpacing: '-0.005em' }}
          >
            Made with
          </span>
          <span
            className="text-[11.5px] font-semibold text-white"
            style={{ letterSpacing: '-0.02em' }}
          >
            Cuzmify
          </span>
        </span>
      </a>
    </div>
  );
}
