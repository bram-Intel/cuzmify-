'use client';

import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';

export interface NavPageLinkItem {
  slug: string;
  label: string;
  href: string;
  isActive: boolean;
}

export function NavbarMobileMenuIsland({
  pages,
  primaryCta,
  bookingHref,
  bgVar,
  surfaceVar,
  inkVar,
  accentVar,
  borderVar,
  isDark,
  ctaRadius,
}: {
  pages: NavPageLinkItem[];
  primaryCta: string;
  bookingHref: string;
  bgVar: string;
  surfaceVar: string;
  inkVar: string;
  accentVar: string;
  borderVar: string;
  isDark: boolean;
  ctaRadius: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (pages.length === 0) return null;

  return (
    <div className="cz-nav-mobile-only" style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={open}
        className="cz-nav-menu-btn"
        style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          border: `1px solid ${borderVar}`,
          background: surfaceVar,
          color: inkVar,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          flexShrink: 0,
        }}
      >
        {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
      </button>

      {open && (
        <div
          className="cz-nav-drawer"
          role="dialog"
          aria-label="Mobile navigation"
          style={{
            position: 'absolute',
            top: 'calc(100% + 10px)',
            right: 0,
            minWidth: 230,
            maxWidth: 'calc(100cqw - 32px)',
            padding: 12,
            borderRadius: 16,
            border: `1px solid ${borderVar}`,
            background: isDark ? '#121216' : bgVar,
            boxShadow: isDark
              ? '0 20px 50px rgba(0, 0, 0, 0.65)'
              : '0 20px 44px rgba(15, 23, 42, 0.16)',
            zIndex: 80,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          {pages.map((item) => (
            <a
              key={item.slug || '__home'}
              href={item.href}
              data-cuzmify-page-slug={item.slug}
              onClick={() => setOpen(false)}
              style={{
                padding: '11px 14px',
                borderRadius: 10,
                fontSize: 14,
                fontWeight: item.isActive ? 700 : 600,
                textDecoration: 'none',
                color: item.isActive ? accentVar : inkVar,
                background: item.isActive
                  ? isDark
                    ? 'rgba(255,255,255,0.06)'
                    : 'rgba(15,23,42,0.05)'
                  : 'transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span>{item.label}</span>
              {item.isActive ? (
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 999,
                    background: accentVar,
                  }}
                />
              ) : null}
            </a>
          ))}

          <div style={{ height: 1, background: borderVar, margin: '6px 0' }} />

          <a
            href={bookingHref}
            onClick={() => setOpen(false)}
            style={{
              padding: '11px 14px',
              borderRadius: ctaRadius,
              background: accentVar,
              color: isDark ? '#09090B' : '#FFFFFF',
              fontSize: 13,
              fontWeight: 700,
              textDecoration: 'none',
              textAlign: 'center',
            }}
          >
            {primaryCta}
          </a>
        </div>
      )}
    </div>
  );
}
