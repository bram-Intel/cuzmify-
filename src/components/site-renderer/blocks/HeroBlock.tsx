import React from 'react';
import {
  getAssetPosterUrl,
  getAssetRenderSource,
  resolveAssetMediaKind,
  resolveHeroSlideshowAssets,
} from '@/core/media-utils';
import type { MediaVaultAsset } from '@/core/blueprint-schema';
import { formatArrowCta, type ResolvedSiteRenderContext } from '../theme-tokens';
import { BespokeSectionContent } from './BespokeSectionContent';
import { HeroSlideshowIsland } from '../islands/HeroSlideshowIsland';

function HeroMediaElement({
  asset,
  role,
  className,
  style,
}: {
  asset: MediaVaultAsset;
  role: 'hero' | 'gallery';
  className?: string;
  style?: React.CSSProperties;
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
        className={className}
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
      className={className}
      fetchPriority={role === 'hero' ? 'high' : undefined}
      decoding={role === 'hero' ? 'sync' : 'async'}
      data-cuzmify-img-role={role}
      data-cuzmify-media-kind="image"
      data-cuzmify-asset-id={asset.id}
      style={style}
    />
  );
}

function resolveHeroImageBorderRadius(
  shape: string | undefined,
  defaultRadius: string | number
): string | number {
  if (shape === 'arch') return '180px 180px 22px 22px';
  if (shape === 'circle') return '9999px';
  if (shape === 'sharp') return 4;
  if (shape === 'rounded') return 24;
  return defaultRadius;
}

export function HeroBlock({ ctx }: { ctx: ResolvedSiteRenderContext }) {
  const {
    blueprint,
    templateId,
    tokens,
    niche,
    overrides,
    heroAsset,
    vault,
    igHandle,
    waPhone,
    locationLine,
    studioEditable,
    getSlotHtml,
  } = ctx;
  const profile = blueprint.profile;
  const copy = blueprint.customCopy || {};
  const primaryCta = copy.primaryCta || niche.vocabulary.primaryCta;
  const heroCtaAfterHtml = getSlotHtml('hero_cta_after', 3000);
  const hideHeroImage = Boolean(overrides?.hideHeroImage);
  const requestedLayout = overrides?.heroLayout;
  const slideshowAssets = resolveHeroSlideshowAssets(
    vault,
    heroAsset,
    overrides?.heroSlideshowAssetIds,
    5
  );
  const heroIsVideo = Boolean(heroAsset && resolveAssetMediaKind(heroAsset) === 'video');
  const useSlideshow =
    Boolean(overrides?.heroSlideshow) &&
    slideshowAssets.length > 1 &&
    (!heroIsVideo || (overrides?.heroSlideshowAssetIds?.length || 0) > 1);
  const slideshowIntervalSec = overrides?.heroSlideshowIntervalSec || 4;

  const ctaRadius =
    overrides?.buttonRadius === 'pill'
      ? 999
      : overrides?.buttonRadius === 'sharp'
        ? 4
        : overrides?.buttonRadius === 'rounded'
          ? 12
          : tokens.ctaRadius;

  const headline =
    copy.headline ||
    profile.tagline ||
    (templateId === 'editorial-atelier'
      ? `${niche.label}${locationLine ? ` in ${locationLine}` : ''}`
      : templateId === 'modern-studio'
        ? `${profile.name} — ${niche.shortLabel}`
        : profile.name);

  const subheadline =
    copy.subheadline ||
    profile.bio ||
    (templateId === 'editorial-atelier'
      ? igHandle
        ? `Explore selected work from @${igHandle} and check availability directly.`
        : 'Explore selected work and enquire directly below.'
      : templateId === 'modern-studio'
        ? locationLine
          ? `Serving clients in ${locationLine}. View packages and book directly below.`
          : 'View our packages, recent work, and check availability directly below.'
        : `${niche.label}${locationLine ? ` • ${locationLine}` : ''}`);

  const heroBadge = copy.heroBadge || `${niche.shortLabel}${locationLine ? ` • ${locationLine}` : ''}`;
  const isTechMood = overrides?.fontMood === 'tech_mono';
  const isSoftLuxe = overrides?.fontMood === 'soft_luxe';
  const formattedHeroBadge = isSoftLuxe ? `✦  ${heroBadge}  ✦` : heroBadge;

  const primaryCtaBg = templateId === 'editorial-atelier' ? tokens.inkVar : tokens.accentVar;
  const primaryCtaColor =
    templateId === 'editorial-atelier'
      ? tokens.bgVar
      : tokens.isDark
        ? '#09090B'
        : '#FFFFFF';

  const waDirectHref = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(`Hello ${profile.name}, I found your website and would like to enquire.`)}`
    : '';

  // ── 0. BESPOKE AI HERO (1-click revertible back to standard Hero from Sections Layer) ──
  const bespokeHero = blueprint.bespokeHero;
  const isBespokeHeroActive =
    Boolean(bespokeHero?.html?.trim()) &&
    (!bespokeHero?.templateId || bespokeHero.templateId === templateId);
  if (isBespokeHeroActive && bespokeHero) {
    return (
      <section
        id="hero"
        data-cuzmify-type="hero"
        data-cuzmify-bespoke-hero="true"
        data-cuzmify-hero-layout="bespoke"
        style={{ position: 'relative' }}
      >
        <BespokeSectionContent
          domId="hero"
          html={bespokeHero.html}
          css={bespokeHero.css}
          ctx={ctx}
        />
      </section>
    );
  }

  // ── 1. IMMERSIVE FULL-BLEED CINEMA HERO (honors heroLayout="full_bleed") ──
  if (requestedLayout === 'full_bleed') {
    const hasBgMedia = Boolean(heroAsset && !hideHeroImage);
    const overMedia = hasBgMedia;
    const textInk = overMedia ? '#FAF8F4' : tokens.inkVar;
    const textMuted = overMedia ? 'rgba(248, 245, 238, 0.82)' : tokens.mutedVar;
    const scrimBg = tokens.isDark
      ? `linear-gradient(180deg, rgba(6,6,10,0.42) 0%, rgba(6,6,10,0.34) 38%, rgba(6,6,10,0.78) 76%, ${tokens.bgVar} 100%), linear-gradient(90deg, rgba(6,6,10,0.72) 0%, rgba(6,6,10,0.28) 58%, rgba(6,6,10,0.12) 100%)`
      : `linear-gradient(180deg, rgba(12,14,18,0.46) 0%, rgba(12,14,18,0.34) 40%, rgba(12,14,18,0.76) 80%, ${tokens.bgVar} 100%), linear-gradient(90deg, rgba(12,14,18,0.68) 0%, rgba(12,14,18,0.2) 60%, transparent 100%)`;

    return (
      <section
        id="hero"
        data-cuzmify-type="hero"
        data-cuzmify-hero-layout="full_bleed"
        className="cz-hero-cinema"
      >
        {hasBgMedia && heroAsset ? (
          <>
            {useSlideshow ? (
              <HeroSlideshowIsland
                slides={slideshowAssets}
                intervalSec={slideshowIntervalSec}
                variant="background"
              />
            ) : (
              <HeroMediaElement
                asset={heroAsset}
                role="hero"
                className="cz-hero-cinema-media"
              />
            )}
            <div className="cz-hero-cinema-scrim" style={{ background: scrimBg }} />
          </>
        ) : null}

        {studioEditable && hasBgMedia && heroAsset ? (
          <button
            type="button"
            data-cuzmify-img-role="hero"
            data-cuzmify-asset-id={heroAsset.id}
            style={{
              position: 'absolute',
              top: 18,
              right: 20,
              zIndex: 5,
              padding: '7px 13px',
              borderRadius: 999,
              background: 'rgba(15, 23, 42, 0.72)',
              color: '#FFFFFF',
              border: '1px solid rgba(255,255,255,0.24)',
              backdropFilter: 'blur(12px)',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Swap Cover Media
          </button>
        ) : null}

        <div className={`${tokens.containerClass} cz-hero-cinema-content`}>
          <div className="cz-hero-text" style={{ maxWidth: 720 }}>
            <span
              data-cuzmify-field="hero-badge"
              style={{
                display: 'inline-block',
                padding: '6px 14px',
                borderRadius: 999,
                background: overMedia ? 'rgba(255,255,255,0.12)' : 'rgba(245,158,11,0.12)',
                border: overMedia
                  ? '1px solid rgba(255,255,255,0.24)'
                  : `1px solid ${tokens.borderVar}`,
                backdropFilter: 'blur(14px)',
                color: overMedia ? '#F8F5EE' : tokens.accentVar,
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                marginBottom: 18,
              }}
            >
              {heroBadge}
            </span>
            <h1
              data-cuzmify-field="headline"
              className={`${tokens.headingClass} cz-hero-title`}
              style={{
                fontSize: 'clamp(2.5rem, 6.2cqw, 4.75rem)',
                fontWeight: templateId === 'editorial-atelier' ? 600 : 800,
                lineHeight: 1.02,
                margin: '0 0 18px',
                color: textInk,
                letterSpacing: '-0.025em',
              }}
            >
              {headline}
            </h1>
            <p
              data-cuzmify-field="subheadline"
              style={{
                fontSize: 'clamp(0.98rem, 1.5cqw, 1.15rem)',
                color: textMuted,
                lineHeight: 1.72,
                margin: '0 0 30px',
                maxWidth: 560,
              }}
            >
              {subheadline}
            </p>
            <div className="cz-hero-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
              <a
                data-cuzmify-field="primary-cta"
                href="#booking"
                style={{
                  padding: '15px 30px',
                  borderRadius: ctaRadius,
                  backgroundColor: overMedia ? tokens.accentVar : primaryCtaBg,
                  color: overMedia ? (tokens.isDark ? '#09090B' : '#FFFFFF') : primaryCtaColor,
                  fontWeight: 800,
                  fontSize: 13,
                  textDecoration: 'none',
                  boxShadow: '0 14px 36px -12px rgba(0, 0, 0, 0.5)',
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
                    padding: '15px 22px',
                    borderRadius: ctaRadius,
                    background: overMedia ? 'rgba(255,255,255,0.1)' : 'transparent',
                    backdropFilter: overMedia ? 'blur(12px)' : undefined,
                    border: overMedia
                      ? '1px solid rgba(255,255,255,0.28)'
                      : `1px solid ${tokens.borderVar}`,
                    color: textInk,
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

            <a
              href="#portfolio"
              className="cz-hero-scroll-cue"
              style={{ color: textInk }}
            >
              <span className="cz-hero-scroll-line" />
              <span>Scroll to explore</span>
            </a>
          </div>
        </div>
      </section>
    );
  }

  // ── 2. CENTERED MAGAZINE COVER HERO (honors heroLayout="centered") ─────────
  if (requestedLayout === 'centered') {
    const frameRadius = resolveHeroImageBorderRadius(overrides?.heroImageShape, 26);
    return (
      <section
        id="hero"
        data-cuzmify-type="hero"
        data-cuzmify-hero-layout="centered"
        className="cz-hero-centered-stage"
      >
        <div className={tokens.containerClass}>
          <div className="cz-hero-text" style={{ maxWidth: 780, margin: '0 auto' }}>
            <span
              data-cuzmify-field="hero-badge"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '6px 14px',
                borderRadius: 999,
                background: tokens.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)',
                border: `1px solid ${tokens.borderVar}`,
                color: tokens.accentVar,
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                marginBottom: 16,
              }}
            >
              {isTechMood && <span className="cz-tech-status-dot" style={{ backgroundColor: tokens.accentVar }} />}
              {formattedHeroBadge}
            </span>
            <h1
              data-cuzmify-field="headline"
              className={`${tokens.headingClass} cz-hero-title`}
              style={{
                fontSize: 'clamp(2.4rem, 5.8cqw, 4.4rem)',
                fontWeight: templateId === 'editorial-atelier' ? 600 : 800,
                lineHeight: 1.04,
                margin: '0 0 18px',
                color: tokens.inkVar,
              }}
            >
              {headline}
            </h1>
            <p
              data-cuzmify-field="subheadline"
              style={{
                fontSize: 16,
                color: tokens.mutedVar,
                lineHeight: 1.72,
                margin: '0 auto 28px',
                maxWidth: 600,
              }}
            >
              {subheadline}
            </p>
            <div
              className="cz-hero-actions"
              style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'center' }}
            >
              <a
                data-cuzmify-field="primary-cta"
                href="#booking"
                style={{
                  padding: '14px 30px',
                  borderRadius: ctaRadius,
                  backgroundColor: primaryCtaBg,
                  color: primaryCtaColor,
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
                    padding: '14px 22px',
                    borderRadius: ctaRadius,
                    border: `1px solid ${tokens.borderVar}`,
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

          {heroAsset && !hideHeroImage ? (
            <div
              className="cz-hero-media cz-hero-centered-frame"
              style={{
                borderRadius: frameRadius,
                aspectRatio: '16/9',
                maxHeight: overrides?.heroImageMaxHeight || 560,
                border: `1px solid ${tokens.borderVar}`,
                background: tokens.isDark ? '#141418' : '#ECE6DC',
              }}
            >
              {useSlideshow ? (
                <HeroSlideshowIsland
                  slides={slideshowAssets}
                  intervalSec={slideshowIntervalSec}
                  variant="frame"
                />
              ) : (
                <HeroMediaElement
                  asset={heroAsset}
                  role="hero"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              )}
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  // ── 3. ASYMMETRIC EDITORIAL OFFSET HERO (honors heroLayout="asymmetric") ──
  if (requestedLayout === 'asymmetric') {
    const frameRadius = resolveHeroImageBorderRadius(
      overrides?.heroImageShape,
      templateId === 'editorial-atelier' ? '180px 180px 24px 24px' : '28px 28px 96px 28px'
    );
    return (
      <section
        id="hero"
        data-cuzmify-type="hero"
        data-cuzmify-hero-layout="asymmetric"
      >
        <div className={`${tokens.containerClass} cz-hero-asym-grid`}>
          <div className="cz-hero-text">
            <span
              data-cuzmify-field="hero-badge"
              style={{
                display: 'inline-block',
                fontSize: 11,
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                color: tokens.accentVar,
                fontWeight: 700,
                marginBottom: 16,
              }}
            >
              {heroBadge}
            </span>
            <h1
              data-cuzmify-field="headline"
              className={`${tokens.headingClass} cz-hero-title`}
              style={{
                fontSize: 'clamp(2.35rem, 5.4cqw, 4.15rem)',
                fontWeight: templateId === 'editorial-atelier' ? 600 : 800,
                lineHeight: 1.05,
                margin: '0 0 18px',
                color: tokens.inkVar,
              }}
            >
              {headline}
            </h1>
            <p
              data-cuzmify-field="subheadline"
              style={{
                fontSize: 15.5,
                color: tokens.mutedVar,
                lineHeight: 1.75,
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
                  padding: '14px 28px',
                  borderRadius: ctaRadius,
                  backgroundColor: primaryCtaBg,
                  color: primaryCtaColor,
                  fontWeight: 700,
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
                    borderRadius: ctaRadius,
                    border: `1px solid ${tokens.borderVar}`,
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

          {heroAsset && !hideHeroImage ? (
            <div className="cz-hero-asym-media-wrap">
              <div
                className="cz-hero-media"
                style={{
                  position: 'relative',
                  borderRadius: frameRadius,
                  overflow: 'hidden',
                  aspectRatio: '4/5',
                  maxHeight: overrides?.heroImageMaxHeight || 560,
                  border: `1px solid ${tokens.borderVar}`,
                  boxShadow: '0 30px 70px -24px rgba(0,0,0,0.42)',
                  background: tokens.isDark ? '#141418' : '#ECE6DC',
                }}
              >
                {useSlideshow ? (
                  <HeroSlideshowIsland
                    slides={slideshowAssets}
                    intervalSec={slideshowIntervalSec}
                    variant="frame"
                  />
                ) : (
                  <HeroMediaElement
                    asset={heroAsset}
                    role="hero"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                )}
              </div>
              {locationLine ? (
                <span
                  className="cz-hero-float-badge"
                  style={{
                    background: tokens.isDark ? 'rgba(15,15,20,0.78)' : 'rgba(255,255,255,0.85)',
                    color: tokens.inkVar,
                    border: `1px solid ${tokens.borderVar}`,
                  }}
                >
                  {locationLine}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  // ── 3b. ARTISTIC / FREEDOM POSTER HERO (honors heroLayout="poster") ──────
  if (requestedLayout === 'poster') {
    const frameRadius = resolveHeroImageBorderRadius(overrides?.heroImageShape, 4);
    return (
      <section
        id="hero"
        data-cuzmify-type="hero"
        data-cuzmify-hero-layout="poster"
        className="cz-hero-poster"
      >
        <div className={tokens.containerClass}>
          <div style={{ borderBottom: `1.5px solid ${tokens.borderVar}`, paddingBottom: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <span
                data-cuzmify-field="hero-badge"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '5px 12px',
                  borderRadius: ctaRadius,
                  background: tokens.isDark ? 'rgba(255,255,255,0.08)' : tokens.surfaceVar,
                  border: `1.5px solid ${tokens.borderVar}`,
                  color: tokens.accentVar,
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: '0.16em',
                  textTransform: 'uppercase',
                }}
              >
                {isTechMood && <span className="cz-tech-status-dot" style={{ backgroundColor: tokens.accentVar }} />}
                {formattedHeroBadge}
              </span>
              {locationLine ? (
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: tokens.mutedVar }}>
                  {locationLine}
                </span>
              ) : null}
            </div>

            <h1
              data-cuzmify-field="headline"
              className={`${tokens.headingClass} cz-hero-title`}
              style={{
                fontSize: 'clamp(2.65rem, 7.6cqw, 5.6rem)',
                fontWeight: 800,
                lineHeight: 0.96,
                margin: 0,
                color: tokens.inkVar,
                letterSpacing: '-0.035em',
                maxWidth: 980,
              }}
            >
              {headline}
            </h1>
          </div>

          <div className="cz-hero-poster-grid">
            <div className="cz-hero-text" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <p
                data-cuzmify-field="subheadline"
                style={{
                  fontSize: 16,
                  color: tokens.mutedVar,
                  lineHeight: 1.7,
                  margin: 0,
                  maxWidth: 460,
                }}
              >
                {subheadline}
              </p>
              <div className="cz-hero-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                <a
                  data-cuzmify-field="primary-cta"
                  href="#booking"
                  style={{
                    padding: '15px 28px',
                    borderRadius: ctaRadius,
                    backgroundColor: tokens.accentVar,
                    color: tokens.isDark ? '#09090B' : '#FFFFFF',
                    fontWeight: 800,
                    fontSize: 13,
                    textDecoration: 'none',
                    letterSpacing: '0.02em',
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
                      padding: '15px 20px',
                      borderRadius: ctaRadius,
                      border: `1.5px solid ${tokens.borderVar}`,
                      color: tokens.inkVar,
                      fontWeight: 700,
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

            {heroAsset && !hideHeroImage ? (
              <div
                className="cz-hero-media"
                style={{
                  position: 'relative',
                  borderRadius: frameRadius,
                  overflow: 'hidden',
                  aspectRatio: '16/10',
                  maxHeight: overrides?.heroImageMaxHeight || 480,
                  border: `1px solid ${tokens.borderVar}`,
                  background: tokens.isDark ? '#141418' : '#ECE6DC',
                }}
              >
                {useSlideshow ? (
                  <HeroSlideshowIsland
                    slides={slideshowAssets}
                    intervalSec={slideshowIntervalSec}
                    variant="frame"
                  />
                ) : (
                  <HeroMediaElement
                    asset={heroAsset}
                    role="hero"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                )}
              </div>
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  // ── 3c. ZEN MINIMAL / SIMPLISTIC HERO (honors heroLayout="minimal_card") ─
  if (requestedLayout === 'minimal_card') {
    const frameRadius = resolveHeroImageBorderRadius(overrides?.heroImageShape, 14);
    return (
      <section
        id="hero"
        data-cuzmify-type="hero"
        data-cuzmify-hero-layout="minimal_card"
        className="cz-hero-minimal"
      >
        <div className={tokens.containerClass}>
          <div className="cz-hero-minimal-top cz-hero-text" style={{ maxWidth: 740 }}>
            <span
              data-cuzmify-field="hero-badge"
              style={{
                fontSize: 11,
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                color: tokens.mutedVar,
                fontWeight: 600,
              }}
            >
              {formattedHeroBadge}
            </span>
            <h1
              data-cuzmify-field="headline"
              className={`${tokens.headingClass} cz-hero-title`}
              style={{
                fontSize: 'clamp(2.1rem, 4.6cqw, 3.5rem)',
                fontWeight: 500,
                lineHeight: 1.12,
                margin: 0,
                color: tokens.inkVar,
                letterSpacing: '-0.025em',
              }}
            >
              {headline}
            </h1>
            <p
              data-cuzmify-field="subheadline"
              style={{
                fontSize: 15,
                color: tokens.mutedVar,
                lineHeight: 1.75,
                margin: 0,
                maxWidth: 560,
              }}
            >
              {subheadline}
            </p>
            <div className="cz-hero-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', paddingTop: 6 }}>
              <a
                data-cuzmify-field="primary-cta"
                href="#booking"
                style={{
                  padding: '12px 24px',
                  borderRadius: ctaRadius,
                  backgroundColor: tokens.accentVar,
                  color: tokens.isDark ? '#09090B' : '#FFFFFF',
                  fontWeight: 600,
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
                    color: tokens.inkVar,
                    fontWeight: 500,
                    fontSize: 13,
                    textDecoration: 'underline',
                    textUnderlineOffset: '5px',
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

          {heroAsset && !hideHeroImage ? (
            <div
              className="cz-hero-media"
              style={{
                position: 'relative',
                marginTop: 40,
                borderRadius: frameRadius,
                overflow: 'hidden',
                aspectRatio: '16/9',
                maxHeight: overrides?.heroImageMaxHeight || 520,
                border: `1px solid ${tokens.borderVar}`,
                background: tokens.isDark ? '#141418' : '#EFECE6',
              }}
            >
              {useSlideshow ? (
                <HeroSlideshowIsland
                  slides={slideshowAssets}
                  intervalSec={slideshowIntervalSec}
                  variant="frame"
                />
              ) : (
                <HeroMediaElement
                  asset={heroAsset}
                  role="hero"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              )}
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  // ── 4. DEFAULT / SPLIT TEMPLATE HEROES ─────────────────────────────────────
  if (templateId === 'noir-showcase') {
    const frameRadius = resolveHeroImageBorderRadius(overrides?.heroImageShape, 20);
    return (
      <section
        id="hero"
        data-cuzmify-type="hero"
        data-cuzmify-hero-layout="split"
        style={{ position: 'relative', padding: '52px 0 60px' }}
      >
        <div className={tokens.containerClass}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit,minmax(290px,1fr))',
              gap: 36,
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
                  fontSize: 'clamp(2.1rem,5cqw,3.6rem)',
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
                    borderRadius: ctaRadius,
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
                      borderRadius: ctaRadius,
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

            {heroAsset && !hideHeroImage ? (
              <div
                className="cz-hero-media"
                style={{
                  position: 'relative',
                  borderRadius: frameRadius,
                  overflow: 'hidden',
                  aspectRatio: '4/5',
                  maxHeight: overrides?.heroImageMaxHeight || 520,
                  border: `1px solid ${tokens.borderVar}`,
                  background: '#18181B',
                }}
              >
                {useSlideshow ? (
                  <HeroSlideshowIsland
                    slides={slideshowAssets}
                    intervalSec={slideshowIntervalSec}
                    variant="frame"
                  />
                ) : (
                  <HeroMediaElement
                    asset={heroAsset}
                    role="hero"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                )}
              </div>
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  if (templateId === 'modern-studio') {
    const stripAssets = vault.slice(0, 3);
    return (
      <section id="hero" data-cuzmify-type="hero" data-cuzmify-hero-layout="split" style={{ padding: '36px 0 28px' }}>
        <div className={tokens.containerClass}>
          <div
            className="cz-hero-text cz-custom-card"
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
                fontSize: 'clamp(1.75rem,4.2cqw,2.75rem)',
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
                  borderRadius: ctaRadius,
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
                    borderRadius: ctaRadius,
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

            {!hideHeroImage && useSlideshow ? (
              <div
                className="cz-hero-media"
                style={{
                  position: 'relative',
                  borderRadius: resolveHeroImageBorderRadius(overrides?.heroImageShape, 18),
                  overflow: 'hidden',
                  aspectRatio: '16/9',
                  maxHeight: overrides?.heroImageMaxHeight || 460,
                  marginTop: 28,
                  border: `1px solid ${tokens.borderVar}`,
                  background: tokens.isDark ? '#141418' : '#E2E8F0',
                }}
              >
                <HeroSlideshowIsland
                  slides={slideshowAssets}
                  intervalSec={slideshowIntervalSec}
                  variant="frame"
                />
              </div>
            ) : stripAssets.length > 0 && !hideHeroImage ? (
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
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  // Default: Editorial Atelier Split
  const frameRadius = resolveHeroImageBorderRadius(overrides?.heroImageShape, '180px 180px 20px 20px');
  return (
    <section id="hero" data-cuzmify-type="hero" data-cuzmify-hero-layout="split">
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
              fontSize: 'clamp(2.25rem,5.2cqw,3.8rem)',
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
                borderRadius: ctaRadius,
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
                  borderRadius: ctaRadius,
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

        {heroAsset && !hideHeroImage ? (
          <div
            className="cz-hero-media"
            style={{
              position: 'relative',
              borderRadius: frameRadius,
              overflow: 'hidden',
              aspectRatio: '4/5',
              maxHeight: overrides?.heroImageMaxHeight || 540,
              border: `1px solid ${tokens.borderVar}`,
              background: '#ECE6DC',
            }}
          >
            {useSlideshow ? (
              <HeroSlideshowIsland
                slides={slideshowAssets}
                intervalSec={slideshowIntervalSec}
                variant="frame"
              />
            ) : (
              <HeroMediaElement
                asset={heroAsset}
                role="hero"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
