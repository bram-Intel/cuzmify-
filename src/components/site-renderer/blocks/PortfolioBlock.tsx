import React from 'react';
import { getAssetPosterUrl, getAssetRenderSource, resolveAssetMediaKind } from '@/core/media-utils';
import type { ResolvedSiteRenderContext } from '../theme-tokens';
import { PortfolioLightboxIsland, type GalleryMediaEntry } from '../islands/PortfolioLightboxIsland';

export function PortfolioBlock({ ctx }: { ctx: ResolvedSiteRenderContext }) {
  const { blueprint, templateId, tokens, niche, overrides, galleryAssets, galleryLimit, igHandle } = ctx;
  if (galleryAssets.length === 0) return null;

  const copy = blueprint.customCopy || {};
  const eyebrow = copy.portfolioEyebrow || niche.vocabulary.portfolioEyebrow;
  const heading = copy.portfolioHeading || niche.vocabulary.portfolioHeading;
  const galleryLayout = overrides?.galleryLayout || 'grid';
  const layoutClass =
    galleryLayout === 'bento'
      ? 'cz-gallery--bento'
      : galleryLayout === 'staggered'
        ? 'cz-gallery--staggered'
        : galleryLayout === 'filmstrip'
          ? 'cz-gallery--filmstrip'
          : galleryLayout === 'list'
            ? 'cz-gallery--list'
            : '';
  const resolvedAspect =
    overrides?.galleryAspect && overrides.galleryAspect !== 'auto'
      ? overrides.galleryAspect
      : templateId === 'modern-studio'
        ? '1/1'
        : '3/4';

  const entries: GalleryMediaEntry[] = galleryAssets.slice(0, galleryLimit).map((m) => ({
    id: m.id,
    src: getAssetRenderSource(m),
    poster: getAssetPosterUrl(m),
    alt: m.name || blueprint.profile?.name || 'Portfolio work',
    isVideo: resolveAssetMediaKind(m) === 'video',
  }));

  return (
    <section
      id="portfolio"
      data-cuzmify-type="gallery"
      data-cz-size={overrides?.gallerySize || undefined}
      style={{
        padding: '56px 0',
        borderTop: templateId === 'noir-showcase' ? undefined : `1px solid ${tokens.borderVar}`,
      }}
    >
      <div className={tokens.containerClass}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            marginBottom: 24,
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div>
            {templateId !== 'noir-showcase' && (
              <span
                data-cuzmify-field="portfolio-eyebrow"
                style={{
                  fontSize: 11,
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                  color: tokens.accentVar,
                  fontWeight: 700,
                  display: 'block',
                  marginBottom: 6,
                }}
              >
                {eyebrow}
              </span>
            )}
            <h2
              className={tokens.headingClass}
              data-cuzmify-field="portfolio-headline"
              style={{
                fontSize: 'clamp(1.5rem,3.5cqw,2.35rem)',
                fontWeight: templateId === 'editorial-atelier' ? 600 : 800,
                margin: 0,
                lineHeight: 1.15,
              }}
            >
              {heading}
            </h2>
          </div>

          {igHandle ? (
            <a
              href={`https://instagram.com/${igHandle}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                fontSize: 12,
                color: tokens.accentVar,
                textDecoration: 'none',
                fontWeight: 700,
              }}
            >
              @{igHandle} ↗
            </a>
          ) : null}
        </div>

        <PortfolioLightboxIsland
          items={entries}
          gridClassName={`${tokens.galleryClass}${layoutClass ? ` ${layoutClass}` : ''}`}
          galleryLayout={galleryLayout}
          cardRadius={templateId === 'modern-studio' ? 16 : 18}
          aspectRatio={resolvedAspect}
          placeholderBg={tokens.isDark ? '#18181B' : '#E2E8F0'}
          studioEditable={ctx.studioEditable}
        />
      </div>
    </section>
  );
}
