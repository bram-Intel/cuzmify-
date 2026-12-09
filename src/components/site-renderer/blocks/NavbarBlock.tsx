import React from 'react';
import type { ResolvedSiteRenderContext } from '../theme-tokens';

export function NavbarBlock({ ctx }: { ctx: ResolvedSiteRenderContext }) {
  const { blueprint, templateId, tokens, niche, logoUrl, getSlotHtml } = ctx;
  const profile = blueprint.profile;
  const primaryCta = blueprint.customCopy?.primaryCta || niche.vocabulary.primaryCta;
  const navActionsHtml = getSlotHtml('nav_actions', 3000);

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

  const navStyle: React.CSSProperties =
    templateId === 'noir-showcase'
      ? {
          position: 'sticky',
          top: 0,
          zIndex: 30,
          backgroundColor: tokens.bgVar,
          color: tokens.inkVar,
          borderBottom: `1px solid ${tokens.borderVar}`,
        }
      : templateId === 'modern-studio'
        ? {
            position: 'sticky',
            top: 0,
            zIndex: 30,
            backgroundColor: tokens.surfaceVar,
            borderBottom: `1px solid ${tokens.borderVar}`,
          }
        : {
            position: 'sticky',
            top: 0,
            zIndex: 30,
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
          borderRadius: 10,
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
            borderRadius: 10,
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

  return (
    <nav data-cuzmify-type="navbar" style={navStyle}>
      <div
        className={tokens.containerClass}
        style={{
          height: templateId === 'modern-studio' ? 60 : 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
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
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <a data-cuzmify-field="primary-cta" href="#booking" style={ctaStyle}>
            {primaryCta}
          </a>
          {navActionsHtml ? (
            <span
              data-cuzmify-slot="nav_actions"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0 }}
              dangerouslySetInnerHTML={{ __html: navActionsHtml }}
            />
          ) : null}
        </div>
      </div>
    </nav>
  );
}
