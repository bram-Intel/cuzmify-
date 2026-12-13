import React from 'react';
import { getSocialPlatformLabel, renderCzIcon } from '@/core/icon-registry';
import { resolveProfileSocialLinks } from '@/core/template-engines';
import type { ResolvedSiteRenderContext } from '../theme-tokens';

export function FooterBlock({ ctx }: { ctx: ResolvedSiteRenderContext }) {
  const { blueprint, tokens, logoUrl, locationLine, getSlotHtml } = ctx;
  if (blueprint.sectionVisibility?.footer === false) return null;

  const customFooterHtml = getSlotHtml('footer', 6000);
  if (customFooterHtml) {
    const hasOwnContainer = /cz-(?:ea|nr|ms)-container/i.test(customFooterHtml);
    return (
      <footer
        data-cuzmify-type="footer"
        data-cuzmify-slot="footer"
        style={{ width: '100%', boxSizing: 'border-box' }}
      >
        {hasOwnContainer ? (
          <div dangerouslySetInnerHTML={{ __html: customFooterHtml }} />
        ) : (
          <div
            className={tokens.containerClass}
            style={{ paddingTop: 12, paddingBottom: 12 }}
            dangerouslySetInnerHTML={{ __html: customFooterHtml }}
          />
        )}
      </footer>
    );
  }

  const socialLinks = resolveProfileSocialLinks(blueprint);
  const email = (blueprint.profile?.email || '').trim();
  if (socialLinks.length === 0 && !email && !locationLine && !logoUrl) return null;

  const mailIcon = renderCzIcon('mail', { size: 14 });

  return (
    <footer data-cuzmify-type="footer" data-cuzmify-slot="footer">
      <div
        className={tokens.containerClass}
        style={{
          paddingTop: 24,
          paddingBottom: 24,
          borderTop: `1px solid ${tokens.borderVar}`,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          fontSize: 12,
          color: tokens.mutedVar,
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={`${blueprint.profile?.name || 'Brand'} logo`}
              data-cuzmify-img-role="logo"
              style={{ height: 24, width: 'auto', maxWidth: 108, objectFit: 'contain', borderRadius: 5 }}
            />
          ) : null}
          <span>
            <strong data-cuzmify-field="business-name">{blueprint.profile?.name || 'Studio'}</strong>
            {locationLine ? ` • ${locationLine}` : ''}
          </span>
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          {email ? (
            <a
              href={`mailto:${email}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                color: tokens.accentVar,
                textDecoration: 'none',
                fontWeight: 600,
              }}
            >
              <span dangerouslySetInnerHTML={{ __html: mailIcon }} />
              <span data-cuzmify-field="profile-email">{email}</span>
            </a>
          ) : null}

          {socialLinks.length > 0 && (
            <div className="cz-social-bar" style={{ gap: 8 }}>
              {socialLinks.map((s, idx) => {
                const iconSvg = renderCzIcon(s.platform, { size: 16 }) || renderCzIcon('globe', { size: 16 });
                return (
                  <a
                    key={`${s.platform}-${idx}`}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={getSocialPlatformLabel(s.platform)}
                    title={s.label}
                    className="cz-social-btn cz-social-btn--icon-only"
                    style={{ borderColor: tokens.borderVar, color: tokens.accentVar }}
                    dangerouslySetInnerHTML={{ __html: iconSvg }}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
