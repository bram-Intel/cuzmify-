import React from 'react';
import { getAssetPosterUrl, getAssetRenderSource, resolveAssetMediaKind } from '@/core/media-utils';
import type { MediaVaultAsset } from '@/core/blueprint-schema';
import { formatArrowCta, type ResolvedSiteRenderContext } from '../theme-tokens';

function HeroMediaElement({
  asset,
  role,
  style,
}: {
  asset: MediaVaultAsset;
  role: 'hero' | 'gallery';
  style: React.CSSProperties;
}) {
  const kind = resolveAssetMediaKind(asset);
  const src = getAssetRenderSource(asset);
  const poster = getAssetPosterUrl(asset);

  if (kind === 'video') {
    return (
      <video
        src={src}
        poster={poster}
        autoPlay
        muted
        loop
        playsInline
        data-cuzmify-img-role={role}
        data-cuzmify-media-kind="video"
        data-cuzmify-asset-id={asset.id}
        style={style}
      />
    );
  }

  return (
    <img
      src={src}
      alt={asset.name || 'Featured work'}
      data-cuzmify-img-role={role}
      data-cuzmify-media-kind="image"
      data-cuzmify-asset-id={asset.id}
      style={style}
    />
  );
}

export function HeroBlock({ ctx }: { ctx: ResolvedSiteRenderContext }) {
  const { blueprint, templateId, tokens, niche, heroAsset, vault, igHandle, waPhone, locationLine, getSlotHtml } = ctx;
  const profile = blueprint.profile;
  const copy = blueprint.customCopy || {};
  const primaryCta = copy.primaryCta || niche.vocabulary.primaryCta;
  const heroCtaAfterHtml = getSlotHtml('hero_cta_after', 3000);

  if (templateId === 'noir-showcase') {
    const headline = copy.headline || profile.tagline || profile.name;
    const subheadline =
      copy.subheadline || profile.bio || `${niche.label}${locationLine ? ` • ${locationLine}` : ''}`;
    const heroBadge = copy.heroBadge || `${niche.shortLabel}${locationLine ? ` • ${locationLine}` : ''}`;

    return (
      <section
        id="hero"
        data-cuzmify-type="hero"
        style={{ position: 'relative', padding: '48px 0 56px', borderBottom: `1px solid ${tokens.borderVar}` }}
      >
        <div className={tokens.containerClass}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit,minmax(290px,1fr))',
              gap: 32,
              alignItems: 'center',
            }}
          >
            <div className="cz-hero-text">
              <span
                data-cuzmify-field="hero-badge"
                style={{
                  display: 'inline-block',
                  padding: '5px 12px',
                  borderRadius: 999,
                  background: 'rgba(245,158,11,0.12)',
                  border: '1px solid rgba(245,158,11,0.3)',
                  color: tokens.accentVar,
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  marginBottom: 16,
                }}
              >
                {heroBadge}
              </span>
              <h1
                data-cuzmify-field="headline"
                className="cz-nr-display cz-hero-title"
                style={{
                  fontSize: 'clamp(2.1rem,5vw,3.6rem)',
                  fontWeight: 800,
                  lineHeight: 1.06,
                  margin: '0 0 16px',
                  color: tokens.inkVar,
                }}
              >
                {headline}
              </h1>
              <p
                data-cuzmify-field="subheadline"
                style={{
                  fontSize: 15,
                  color: tokens.mutedVar,
                  lineHeight: 1.7,
                  margin: '0 0 28px',
                  maxWidth: 520,
                }}
              >
                {subheadline}
              </p>
              <div className="cz-hero-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                <a
                  data-cuzmify-field="primary-cta"
                  href="#booking"
                  style={{
                    padding: '14px 26px',
                    borderRadius: 12,
                    backgroundColor: tokens.accentVar,
                    color: '#09090B',
                    fontWeight: 800,
                    fontSize: 13,
                    textDecoration: 'none',
                  }}
                >
                  {formatArrowCta(primaryCta)}
                </a>
                {igHandle ? (
                  <a
                    href={`https://instagram.com/${igHandle}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      padding: '14px 20px',
                      borderRadius: 12,
                      border: '1px solid rgba(255,255,255,0.16)',
                      color: tokens.inkVar,
                      fontWeight: 600,
                      fontSize: 13,
                      textDecoration: 'none',
                    }}
                  >
                    @{igHandle}
                  </a>
                ) : null}
                {heroCtaAfterHtml ? (
                  <span
                    data-cuzmify-slot="hero_cta_after"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
                    dangerouslySetInnerHTML={{ __html: heroCtaAfterHtml }}
                  />
                ) : null}
              </div>
            </div>

            {heroAsset ? (
              <div
                className="cz-hero-media"
                style={{
                  borderRadius: 20,
                  overflow: 'hidden',
                  aspectRatio: '4/5',
                  maxHeight: 520,
                  border: `1px solid ${tokens.borderVar}`,
                  background: '#18181B',
                }}
              >
                <HeroMediaElement
                  asset={heroAsset}
                  role="hero"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  if (templateId === 'modern-studio') {
    const headline = copy.headline || profile.tagline || `${profile.name} — ${niche.shortLabel}`;
    const subheadline =
      copy.subheadline ||
      profile.bio ||
      (locationLine
        ? `Serving clients in ${locationLine}. View packages and book directly below.`
        : 'View our packages, recent work, and check availability directly below.');
    const heroBadge = copy.heroBadge || `${niche.label}${locationLine ? ` • ${locationLine}` : ''}`;
    const stripAssets = vault.slice(0, 3);
    const waDirectHref = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(`Hello ${profile.name}, I found your website and would like to enquire.`)}`
      : '';

    return (
      <section id="hero" data-cuzmify-type="hero" style={{ padding: '36px 0 24px' }}>
        <div className={tokens.containerClass}>
          <div
            className="cz-hero-text"
            style={{
              background: tokens.surfaceVar,
              border: `1px solid ${tokens.borderVar}`,
              borderRadius: 24,
              padding: '28px 22px',
              boxShadow: '0 8px 30px rgba(13,87,113,0.05)',
            }}
          >
            <span
              data-cuzmify-field="hero-badge"
              style={{
                display: 'inline-block',
                padding: '4px 10px',
                borderRadius: 999,
                background: 'rgba(13,87,113,0.08)',
                color: tokens.accentVar,
                fontSize: 11,
                fontWeight: 700,
                marginBottom: 12,
              }}
            >
              {heroBadge}
            </span>
            <h1
              data-cuzmify-field="headline"
              className="cz-ms-heading cz-hero-title"
              style={{
                fontSize: 'clamp(1.75rem,4.2vw,2.75rem)',
                fontWeight: 800,
                lineHeight: 1.15,
                margin: '0 0 12px',
              }}
            >
              {headline}
            </h1>
            <p
              data-cuzmify-field="subheadline"
              style={{
                fontSize: 14,
                color: tokens.mutedVar,
                lineHeight: 1.65,
                margin: '0 0 22px',
                maxWidth: 600,
              }}
            >
              {subheadline}
            </p>
            <div className="cz-hero-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <a
                data-cuzmify-field="primary-cta"
                href="#booking"
                style={{
                  padding: '13px 22px',
                  borderRadius: 12,
                  background: tokens.accentVar,
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: 13,
                  textDecoration: 'none',
                }}
              >
                {formatArrowCta(primaryCta)}
              </a>
              {waDirectHref ? (
                <a
                  href={waDirectHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    padding: '13px 18px',
                    borderRadius: 12,
                    border: `1px solid ${tokens.borderVar}`,
                    color: tokens.inkVar,
                    fontWeight: 600,
                    fontSize: 13,
                    textDecoration: 'none',
                  }}
                >
                  Chat on WhatsApp
                </a>
              ) : null}
              {heroCtaAfterHtml ? (
                <span
                  data-cuzmify-slot="hero_cta_after"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
                  dangerouslySetInnerHTML={{ __html: heroCtaAfterHtml }}
                />
              ) : null}
            </div>

            {stripAssets.length > 0 && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${stripAssets.length}, 1fr)`,
                  gap: 10,
                  marginTop: 28,
                }}
              >
                {stripAssets.map((a, idx) => (
                  <div
                    key={a.id || `strip-${idx}`}
                    className="cz-hero-media"
                    style={{
                      borderRadius: 16,
                      overflow: 'hidden',
                      aspectRatio: '4/3',
                      background: '#E2E8F0',
                    }}
                  >
                    <HeroMediaElement
                      asset={a}
                      role={idx === 0 ? 'hero' : 'gallery'}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  // Default: Editorial Atelier
  const headline =
    copy.headline || profile.tagline || `${niche.label}${locationLine ? ` in ${locationLine}` : ''}`;
  const subheadline =
    copy.subheadline ||
    profile.bio ||
    (igHandle
      ? `Explore selected work from @${igHandle} and check availability directly.`
      : 'Explore selected work and enquire directly below.');
  const heroBadge = copy.heroBadge || `${niche.shortLabel}${locationLine ? ` • ${locationLine}` : ''}`;

  return (
    <section id="hero" data-cuzmify-type="hero">
      <div className="cz-ea-container cz-ea-hero-grid">
        <div className="cz-hero-text">
          <span
            data-cuzmify-field="hero-badge"
            style={{
              display: 'inline-block',
              fontSize: 11,
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: tokens.accentVar,
              fontWeight: 700,
              marginBottom: 14,
            }}
          >
            {heroBadge}
          </span>
          <h1
            data-cuzmify-field="headline"
            className="cz-ea-serif cz-hero-title"
            style={{
              fontSize: 'clamp(2.25rem,5.2vw,3.8rem)',
              fontWeight: 600,
              lineHeight: 1.08,
              margin: '0 0 18px',
              color: tokens.inkVar,
            }}
          >
            {headline}
          </h1>
          <p
            data-cuzmify-field="subheadline"
            style={{
              fontSize: 15,
              lineHeight: 1.75,
              color: tokens.mutedVar,
              margin: '0 0 28px',
              maxWidth: 500,
            }}
          >
            {subheadline}
          </p>
          <div className="cz-hero-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <a
              data-cuzmify-field="primary-cta"
              href="#booking"
              style={{
                padding: '14px 28px',
                borderRadius: 999,
                backgroundColor: tokens.inkVar,
                color: tokens.bgVar,
                fontSize: 13,
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              {formatArrowCta(primaryCta)}
            </a>
            {igHandle ? (
              <a
                href={`https://instagram.com/${igHandle}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '14px 22px',
                  borderRadius: 999,
                  border: `1px solid ${tokens.borderVar}`,
                  color: tokens.inkVar,
                  fontSize: 13,
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                @{igHandle}
              </a>
            ) : null}
            {heroCtaAfterHtml ? (
              <span
                data-cuzmify-slot="hero_cta_after"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
                dangerouslySetInnerHTML={{ __html: heroCtaAfterHtml }}
              />
            ) : null}
          </div>
        </div>

        {heroAsset ? (
          <div
            className="cz-hero-media"
            style={{
              borderRadius: '180px 180px 20px 20px',
              overflow: 'hidden',
              aspectRatio: '4/5',
              maxHeight: 540,
              border: `1px solid ${tokens.borderVar}`,
              background: '#ECE6DC',
            }}
          >
            <HeroMediaElement
              asset={heroAsset}
              role="hero"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}
