import React from 'react';
import type { BlueprintSlotId, BusinessBlueprint } from '@/core/blueprint-schema';
import type { TemplateEngineId } from '@/core/template-engines';
import { resolveSiteRenderContext, type ResolvedSiteRenderContext } from './theme-tokens';
import { NavbarBlock } from './blocks/NavbarBlock';
import { HeroBlock } from './blocks/HeroBlock';
import { ServicesBlock } from './blocks/ServicesBlock';
import { ProductsBlock } from './blocks/ProductsBlock';
import { PortfolioBlock } from './blocks/PortfolioBlock';
import { CustomSectionList, CustomSectionsBlock } from './blocks/CustomSectionsBlock';
import { TestimonialsBlock } from './blocks/TestimonialsBlock';
import { FaqBlock } from './blocks/FaqBlock';
import { BookingBlock } from './blocks/BookingBlock';
import { FooterBlock } from './blocks/FooterBlock';
import { SiteTelemetryAndPrimitivesIsland } from './islands/SiteTelemetryAndPrimitivesIsland';
import { SectionRevealIsland } from './islands/SectionRevealIsland';
import { FloatingWhatsAppIsland } from './islands/FloatingWhatsAppIsland';
import { SectionTransitionBridge, type SectionTransitionVariant } from './SectionTransitionBridge';

type SectionComponent = React.ComponentType<{ ctx: ResolvedSiteRenderContext }>;

/** O(1) section dispatch registry */
const SECTION_REGISTRY: Record<string, SectionComponent> = {
  hero: HeroBlock,
  services: ServicesBlock,
  products: ProductsBlock,
  portfolio: PortfolioBlock,
  custom: CustomSectionsBlock,
  testimonials: TestimonialsBlock,
  faq: FaqBlock,
  booking: BookingBlock,
};

const TEMPLATE_DEFAULT_ORDER: Record<TemplateEngineId, string[]> = {
  'editorial-atelier': ['hero', 'services', 'products', 'portfolio', 'custom', 'testimonials', 'faq', 'booking'],
  'noir-showcase': ['hero', 'portfolio', 'services', 'products', 'custom', 'testimonials', 'faq', 'booking'],
  'modern-studio': ['hero', 'services', 'products', 'portfolio', 'custom', 'testimonials', 'faq', 'booking'],
};

const SECTION_SLOT_WRAPPERS: Record<string, [BlueprintSlotId, BlueprintSlotId]> = {
  hero: ['hero_above', 'hero_below'],
  services: ['services_above', 'services_below'],
  booking: ['booking_above', 'booking_below'],
};

/** Single-pass O(N) ordered body section resolver with deduplication */
export function resolveOrderedBodyKeys(
  templateId: TemplateEngineId,
  requestedOrder?: string[]
): string[] {
  const defaultOrder = TEMPLATE_DEFAULT_ORDER[templateId] || TEMPLATE_DEFAULT_ORDER['editorial-atelier'];
  const base = Array.isArray(requestedOrder) && requestedOrder.length > 0 ? requestedOrder : defaultOrder;
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of [...base, ...defaultOrder]) {
    const key = String(raw || '').trim().toLowerCase();
    if (!key || seen.has(key) || !(key in SECTION_REGISTRY)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

export interface BlueprintSiteRendererProps {
  blueprint: BusinessBlueprint;
  templateId?: string | null;
  siteId?: string;
  domain?: string;
  unavailableDates?: string[];
  enableTelemetry?: boolean;
  animate?: boolean;
  studioEditable?: boolean;
  activePageSlug?: string | null;
  basePath?: string;
}

function willBodySectionRender(key: string, ctx: ResolvedSiteRenderContext): boolean {
  const bp = ctx.blueprint;
  if (key === 'hero' || key === 'booking') return true;
  if (key === 'services') return ctx.services.length > 0;
  if (key === 'products') {
    return (bp.modules?.products?.items || []).some((p) => p.enabled !== false);
  }
  if (key === 'portfolio') return ctx.galleryAssets.length > 0;
  if (key === 'custom') {
    return (bp.customSections || []).some((s) => Boolean(s?.title?.trim() || s?.html?.trim() || s?.body?.trim()));
  }
  if (key === 'testimonials') return (bp.testimonials || []).length > 0;
  if (key === 'faq') return (bp.faqs || []).length > 0;
  return false;
}

/**
 * PHASE 2 CANONICAL REACT SITE RENDERER
 *
 * Server-first React renderer for published Cuzmify websites.
 * - Static sections render as pure 0-JS Server Components.
 * - Interactive blocks hydrate cleanly via lightweight Client Islands.
 * - Reuses exact template CSS variables, responsive overrides, and slot injections.
 */
export function BlueprintSiteRenderer({
  blueprint,
  templateId,
  siteId,
  domain,
  unavailableDates = [],
  enableTelemetry = true,
  animate = false,
  studioEditable = false,
  activePageSlug = null,
  basePath = '',
}: BlueprintSiteRendererProps) {
  const ctx = resolveSiteRenderContext(blueprint, {
    templateId,
    siteId,
    domain,
    unavailableDates,
    studioEditable,
    activePageSlug,
    basePath,
  });

  const { tokens, overrides, getSlotHtml } = ctx;
  const vis = blueprint.sectionVisibility || {};
  const topBarHtml = getSlotHtml('top_bar', 4000);
  const orderedBodyKeys = resolveOrderedBodyKeys(ctx.templateId, overrides?.sectionOrder);
  const activeBodyKeys = orderedBodyKeys.filter(
    (key) => vis[key] !== false && key in SECTION_REGISTRY && willBodySectionRender(key, ctx)
  );
  const matchedSubPage = activePageSlug
    ? (blueprint.pages || []).find((p) => p.slug.toLowerCase() === activePageSlug.toLowerCase()) || null
    : null;

  const sectionTransition: SectionTransitionVariant = overrides?.sectionTransition || 'flat';
  const hasOrganicFlow = sectionTransition !== 'flat';
  const cardStyle = overrides?.cardStyle || 'solid';
  const motionPreset = overrides?.motionPreset || 'subtle';
  const altBandBg = `color-mix(in srgb, ${tokens.surfaceVar} 62%, ${tokens.bgVar})`;
  const getBandBg = (bandIdx: number) =>
    hasOrganicFlow && bandIdx % 2 === 1 ? altBandBg : tokens.bgVar;
  const lastBandBg =
    !matchedSubPage && activeBodyKeys.length > 0
      ? getBandBg(activeBodyKeys.length - 1)
      : tokens.bgVar;

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: ctx.combinedCss }} />

      <div
        className={tokens.rootClass}
        data-cuzmify-template={ctx.templateId}
        data-cuzmify-renderer="react-v2"
        data-cz-theme-mode={tokens.isDark ? 'dark' : 'light'}
        data-cz-flow={sectionTransition}
        data-cz-card-style={cardStyle}
        data-cz-motion={motionPreset}
        data-cz-pattern={overrides?.backgroundPattern || 'none'}
        data-cz-font-mood={overrides?.fontMood || ''}
        style={{
          backgroundColor: tokens.bgVar,
          color: tokens.inkVar,
          minHeight: '100vh',
          position: 'relative',
          overflowX: 'clip',
          containerType: 'inline-size',
          containerName: 'cz-site',
        }}
      >
        {motionPreset === 'cinematic' ? (
          <div className="cz-ambient-stage" aria-hidden="true">
            <div
              className="cz-ambient-orb cz-ambient-orb--a"
              style={{ background: tokens.accentVar }}
            />
            <div
              className="cz-ambient-orb cz-ambient-orb--b"
              style={{ background: tokens.accentVar }}
            />
          </div>
        ) : null}

        {topBarHtml ? (
          <div data-cuzmify-slot="top_bar" dangerouslySetInnerHTML={{ __html: topBarHtml }} />
        ) : null}

        {vis.navbar !== false ? <NavbarBlock ctx={ctx} /> : null}

        {matchedSubPage ? (
          <>
            <section
              data-cuzmify-type="subpage-hero"
              data-cuzmify-page-slug={matchedSubPage.slug}
              style={{ padding: '56px 0 36px' }}
            >
              <div className={tokens.containerClass} style={{ maxWidth: 920 }}>
                {matchedSubPage.eyebrow ? (
                  <span
                    data-cuzmify-field="subpage-eyebrow"
                    data-cuzmify-page-slug={matchedSubPage.slug}
                    style={{
                      fontSize: 11,
                      letterSpacing: '0.18em',
                      textTransform: 'uppercase',
                      color: tokens.accentVar,
                      fontWeight: 700,
                      display: 'block',
                      marginBottom: 8,
                    }}
                  >
                    {matchedSubPage.eyebrow}
                  </span>
                ) : null}
                <h1
                  data-cuzmify-field="subpage-title"
                  data-cuzmify-page-slug={matchedSubPage.slug}
                  className={tokens.headingClass}
                  style={{
                    fontSize: 'clamp(1.85rem, 4.5cqw, 3.2rem)',
                    fontWeight: 800,
                    lineHeight: 1.08,
                    margin: '0 0 12px',
                  }}
                >
                  {matchedSubPage.title}
                </h1>
                {matchedSubPage.subtitle ? (
                  <p
                    data-cuzmify-field="subpage-subtitle"
                    data-cuzmify-page-slug={matchedSubPage.slug}
                    style={{
                      fontSize: 16,
                      lineHeight: 1.65,
                      color: tokens.mutedVar,
                      margin: 0,
                      maxWidth: 640,
                    }}
                  >
                    {matchedSubPage.subtitle}
                  </p>
                ) : null}
                {matchedSubPage.heroImageUrl ? (
                  <div style={{ marginTop: 28 }}>
                    <img
                      src={matchedSubPage.heroImageUrl}
                      alt={matchedSubPage.title}
                      width={1200}
                      height={675}
                      fetchPriority="high"
                      decoding="sync"
                      data-cuzmify-img-role="subpage_hero"
                      data-cuzmify-page-slug={matchedSubPage.slug}
                      data-cuzmify-media-kind="image"
                      style={{
                        width: '100%',
                        aspectRatio: '16 / 9',
                        maxHeight: 460,
                        objectFit: 'cover',
                        borderRadius: 20,
                        border: `1px solid ${tokens.borderVar}`,
                        display: 'block',
                        cursor: studioEditable ? 'pointer' : undefined,
                      }}
                    />
                  </div>
                ) : null}
              </div>
            </section>

            {animate && motionPreset !== 'none' ? (
              <SectionRevealIsland preset={motionPreset}>
                <CustomSectionList sections={matchedSubPage.sections || []} ctx={ctx} />
              </SectionRevealIsland>
            ) : (
              <CustomSectionList sections={matchedSubPage.sections || []} ctx={ctx} />
            )}

            {matchedSubPage.includeBookingForm ? <BookingBlock ctx={ctx} /> : null}
          </>
        ) : (
          activeBodyKeys.map((key, bandIdx) => {
            const Component = SECTION_REGISTRY[key];
            const slotPair = SECTION_SLOT_WRAPPERS[key];
            const aboveHtml = slotPair ? getSlotHtml(slotPair[0], 4000) : '';
            const belowHtml = slotPair ? getSlotHtml(slotPair[1], 4000) : '';

            const sectionNode = <Component ctx={ctx} />;
            const shouldReveal = animate && motionPreset !== 'none' && key !== 'hero';
            const bandBg = getBandBg(bandIdx);
            const prevBandBg = bandIdx > 0 ? getBandBg(bandIdx - 1) : tokens.bgVar;

            return (
              <React.Fragment key={key}>
                {hasOrganicFlow && bandIdx > 0 ? (
                  <SectionTransitionBridge
                    variant={sectionTransition}
                    fromColor={prevBandBg}
                    toColor={bandBg}
                    flip={bandIdx % 2 === 0}
                  />
                ) : null}
                <div
                  className={hasOrganicFlow ? 'cz-flow-band' : undefined}
                  style={hasOrganicFlow ? { backgroundColor: bandBg } : undefined}
                >
                  {aboveHtml && slotPair ? (
                    <div data-cuzmify-slot={slotPair[0]} dangerouslySetInnerHTML={{ __html: aboveHtml }} />
                  ) : null}
                  {shouldReveal ? (
                    <SectionRevealIsland preset={motionPreset}>{sectionNode}</SectionRevealIsland>
                  ) : (
                    sectionNode
                  )}
                  {belowHtml && slotPair ? (
                    <div data-cuzmify-slot={slotPair[1]} dangerouslySetInnerHTML={{ __html: belowHtml }} />
                  ) : null}
                </div>
              </React.Fragment>
            );
          })
        )}

        {hasOrganicFlow && lastBandBg !== tokens.bgVar ? (
          <SectionTransitionBridge
            variant={sectionTransition}
            fromColor={lastBandBg}
            toColor={tokens.bgVar}
            flip
          />
        ) : null}

        <FooterBlock ctx={ctx} />
      </div>

      {!studioEditable &&
      blueprint.modules?.whatsapp?.floatingWidgetEnabled &&
      blueprint.modules?.whatsapp?.floatingWidgetConfigured === true &&
      ctx.waPhone ? (
        <FloatingWhatsAppIsland
          phone={ctx.waPhone}
          label={blueprint.customCopy?.primaryCta?.trim() || 'Book on WhatsApp'}
          greeting={
            blueprint.modules.whatsapp.floatingWidgetGreeting ||
            blueprint.modules.whatsapp.generalInquiryTemplate
          }
          businessName={blueprint.profile.name}
          position={blueprint.modules.whatsapp.floatingWidgetPosition || 'bottom-right'}
          siteId={siteId}
          enableTelemetry={enableTelemetry}
        />
      ) : null}

      {enableTelemetry ? <SiteTelemetryAndPrimitivesIsland siteId={siteId} /> : null}
    </>
  );
}
