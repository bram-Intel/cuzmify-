import React from 'react';
import type { ResolvedSiteRenderContext } from '../theme-tokens';
import {
  NavbarMobileMenuIsland,
  type NavPageLinkItem,
} from '../islands/NavbarMobileMenuIsland';

function formatNavLabel(raw: string): string {
  const clean = (raw || '').trim();
  if (!clean) return 'Page';
  // If user typed all-lowercase like "about" or "my story", clean it to Title Case
  if (clean === clean.toLowerCase()) {
    return clean.replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
  }
  return clean;
}

export function NavbarBlock({ ctx }: { ctx: ResolvedSiteRenderContext }) {
  const {
    blueprint,
    templateId,
    tokens,
    niche,
    overrides,
    logoUrl,
    activePageSlug,
    basePath,
    getSlotHtml,
  } = ctx;
  const profile = blueprint.profile;
  const primaryCta = blueprint.customCopy?.primaryCta || niche.vocabulary.primaryCta;
  const navActionsHtml = getSlotHtml('nav_actions', 3000);
  const navStyleVariant = overrides?.navStyle || 'classic';

  // Optional headerless shell (for immersive split_bleed, avatar_glass, typo_poster, and cover designs).
  // If the visitor is currently on a sub-page (/about, etc.), still provide a minimal floating Back Home pill.
  if (navStyleVariant === 'none') {
    if (!activePageSlug) return null;
    const backHomeHref = basePath ? basePath : '/';
    return (
      <nav
        data-cuzmify-type="navbar"
        data-cz-nav-style="none-subpage"
        style={{
          position: 'sticky',
          top: 14,
          zIndex: 35,
          padding: '0 18px',
          pointerEvents: 'none',
        }}
      >
        <div className={tokens.containerClass} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <a
            href={backHomeHref}
            style={{
              pointerEvents: 'auto',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 16px',
              borderRadius: 999,
              backgroundColor: tokens.isDark ? 'rgba(15,15,22,0.82)' : 'rgba(255,255,255,0.88)',
              color: tokens.inkVar,
              border: `1px solid ${tokens.borderVar}`,
              backdropFilter: 'blur(12px)',
              fontSize: 12,
              fontWeight: 700,
              textDecoration: 'none',
              boxShadow: '0 8px 24px -10px rgba(0,0,0,0.22)',
            }}
          >
            ← {profile.name}
          </a>
        </div>
      </nav>
    );
  }

  const visibleSubPages = (blueprint.pages || []).filter((p) => p && p.slug && p.showInNav !== false);
  const homeHref = basePath ? basePath : '/';
  const activePage = activePageSlug
    ? (blueprint.pages || []).find((p) => p.slug === activePageSlug)
    : null;
  const bookingHref =
    activePage && !activePage.includeBookingForm
      ? `${homeHref === '/' ? '' : homeHref}/#booking`
      : '#booking';

  const navPageItems: NavPageLinkItem[] =
    visibleSubPages.length > 0
      ? [
          {
            slug: '',
            label: 'Home',
            href: homeHref,
            isActive: !activePageSlug,
          },
          ...visibleSubPages.map((pg) => ({
            slug: pg.slug,
            label: formatNavLabel(pg.navLabel?.trim() || pg.title),
            href: `${basePath}/${pg.slug}`,
            isActive: activePageSlug === pg.slug,
          })),
        ]
      : [];

  const logoEl = logoUrl ? (
    <img
      src={logoUrl}
      alt={`${profile.name} logo`}
      data-cuzmify-img-role="logo"
      style={{
        height: templateId === 'modern-studio' ? 30 : 32,
        width: 'auto',
        maxWidth: 140,
        objectFit: 'contain',
        borderRadius: 6,
        flexShrink: 0,
        display: 'inline-block',
      }}
    />
  ) : null;

  const isFloatingPill = navStyleVariant === 'floating_pill';
  const isCentered = navStyleVariant === 'centered' && navPageItems.length > 0;

  const navStyle: React.CSSProperties = isFloatingPill
    ? {
        position: 'sticky',
        top: 12,
        zIndex: 35,
        padding: '0 14px',
        background: 'transparent',
      }
    : templateId === 'noir-showcase'
      ? {
          position: 'sticky',
          top: 0,
          zIndex: 35,
          backgroundColor: tokens.bgVar,
          color: tokens.inkVar,
          borderBottom: `1px solid ${tokens.borderVar}`,
        }
      : templateId === 'modern-studio'
        ? {
            position: 'sticky',
            top: 0,
            zIndex: 35,
            backgroundColor: tokens.surfaceVar,
            borderBottom: `1px solid ${tokens.borderVar}`,
          }
        : {
            position: 'sticky',
            top: 0,
            zIndex: 35,
            backgroundColor: tokens.bgVar,
            borderBottom: `1px solid ${tokens.borderVar}`,
            backdropFilter: 'blur(10px)',
          };

  const brandStyle: React.CSSProperties =
    templateId === 'noir-showcase'
      ? {
          fontSize: '1.05rem',
          fontWeight: 800,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          color: tokens.inkVar,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }
      : templateId === 'modern-studio'
        ? {
            fontSize: '1.05rem',
            fontWeight: 800,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }
        : {
            fontSize: '1.3rem',
            fontWeight: 700,
            letterSpacing: '0.02em',
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          };

  const ctaStyle: React.CSSProperties =
    templateId === 'noir-showcase'
      ? {
          padding: '9px 18px',
          borderRadius: isFloatingPill ? 999 : 10,
          backgroundColor: tokens.accentVar,
          color: '#09090B',
          fontSize: 12,
          fontWeight: 800,
          textDecoration: 'none',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }
      : templateId === 'modern-studio'
        ? {
            padding: '8px 16px',
            borderRadius: isFloatingPill ? 999 : 10,
            backgroundColor: tokens.accentVar,
            color: '#FFFFFF',
            fontSize: 12,
            fontWeight: 700,
            textDecoration: 'none',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }
        : {
            padding: '9px 18px',
            borderRadius: 999,
            backgroundColor: tokens.inkVar,
            color: tokens.bgVar,
            fontSize: 12,
            fontWeight: 600,
            textDecoration: 'none',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          };

  const brandAnchor = (
    <a
      href={homeHref}
      data-cuzmify-page-slug=""
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        minWidth: 0,
        textDecoration: 'none',
        color: 'inherit',
        justifySelf: isCentered ? 'center' : undefined,
      }}
    >
      {logoEl ||
        (templateId === 'modern-studio' ? (
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              background: '#10B981',
              flexShrink: 0,
            }}
          />
        ) : null)}
      <span
        data-cuzmify-field="business-name"
        className={`brand-name ${tokens.headingClass}`}
        style={brandStyle}
      >
        {profile.name}
      </span>
    </a>
  );

  const desktopLinksEl =
    navPageItems.length > 0 ? (
      <div className="cz-nav-pages cz-nav-desktop-only" aria-label="Site pages">
        {navPageItems.map((item) => (
          <a
            key={item.slug || '__home'}
            href={item.href}
            data-cuzmify-page-slug={item.slug}
            className={`cz-nav-page-link ${item.isActive ? 'is-active' : ''}`}
            style={{ color: item.isActive ? tokens.accentVar : tokens.inkVar }}
          >
            {item.label}
          </a>
        ))}
      </div>
    ) : null;

  const rightActionsEl = (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        flexShrink: 0,
        justifySelf: isCentered ? 'end' : undefined,
      }}
    >
      <a data-cuzmify-field="primary-cta" className="cz-nav-cta" href={bookingHref} style={ctaStyle}>
        {primaryCta}
      </a>
      {navActionsHtml ? (
        <span
          data-cuzmify-slot="nav_actions"
          className="cz-nav-desktop-only"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0 }}
          dangerouslySetInnerHTML={{ __html: navActionsHtml }}
        />
      ) : null}
      <NavbarMobileMenuIsland
        pages={navPageItems}
        primaryCta={primaryCta}
        bookingHref={bookingHref}
        bgVar={tokens.bgVar}
        surfaceVar={tokens.surfaceVar}
        inkVar={tokens.inkVar}
        accentVar={tokens.accentVar}
        borderVar={tokens.borderVar}
        isDark={tokens.isDark}
        ctaRadius={tokens.ctaRadius}
      />
    </div>
  );

  const innerStyle: React.CSSProperties = isFloatingPill
    ? {
        maxWidth: 980,
        margin: '0 auto',
        height: 58,
        padding: '0 18px',
        borderRadius: 999,
        border: `1px solid ${tokens.borderVar}`,
        background: tokens.isDark ? 'rgba(15, 15, 20, 0.86)' : 'rgba(255, 255, 255, 0.88)',
        backdropFilter: 'blur(14px)',
        boxShadow: tokens.isDark
          ? '0 10px 30px rgba(0, 0, 0, 0.45)'
          : '0 10px 28px rgba(15, 23, 42, 0.08)',
        display: isCentered ? undefined : 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        boxSizing: 'border-box',
      }
    : {
        height: templateId === 'modern-studio' ? 60 : 64,
        display: isCentered ? undefined : 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      };

  return (
    <nav
      data-cuzmify-type="navbar"
      data-cuzmify-nav-style={navStyleVariant}
      className="cz-navbar"
      style={navStyle}
    >
      <div
        className={`${isFloatingPill ? '' : tokens.containerClass} ${isCentered ? 'cz-nav-inner--centered' : ''}`.trim()}
        style={innerStyle}
      >
        {isCentered ? (
          <>
            {desktopLinksEl}
            {brandAnchor}
            {rightActionsEl}
          </>
        ) : (
          <>
            {brandAnchor}
            {desktopLinksEl}
            {rightActionsEl}
          </>
        )}
      </div>
    </nav>
  );
}
