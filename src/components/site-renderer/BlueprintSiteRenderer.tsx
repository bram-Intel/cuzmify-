import React from 'react';
import type { BlueprintSlotId, BusinessBlueprint } from '@/core/blueprint-schema';
import type { TemplateEngineId } from '@/core/template-engines';
import { resolveSiteRenderContext, type ResolvedSiteRenderContext } from './theme-tokens';
import { NavbarBlock } from './blocks/NavbarBlock';
import { HeroBlock } from './blocks/HeroBlock';
import { ServicesBlock } from './blocks/ServicesBlock';
import { ProductsBlock } from './blocks/ProductsBlock';
import { PortfolioBlock } from './blocks/PortfolioBlock';
import { CustomSectionsBlock } from './blocks/CustomSectionsBlock';
import { TestimonialsBlock } from './blocks/TestimonialsBlock';
import { FaqBlock } from './blocks/FaqBlock';
import { BookingBlock } from './blocks/BookingBlock';
import { FooterBlock } from './blocks/FooterBlock';
import { SiteTelemetryAndPrimitivesIsland } from './islands/SiteTelemetryAndPrimitivesIsland';
import { SectionRevealIsland } from './islands/SectionRevealIsland';
import { FloatingWhatsAppIsland } from './islands/FloatingWhatsAppIsland';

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
}: BlueprintSiteRendererProps) {
  const ctx = resolveSiteRenderContext(blueprint, {
    templateId,
    siteId,
    domain,
    unavailableDates,
    studioEditable,
  });

  const { tokens, overrides, getSlotHtml } = ctx;
  const vis = blueprint.sectionVisibility || {};
  const topBarHtml = getSlotHtml('top_bar', 4000);
  const orderedBodyKeys = resolveOrderedBodyKeys(ctx.templateId, overrides?.sectionOrder);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: ctx.combinedCss }} />

      <div
        className={tokens.rootClass}
        data-cuzmify-template={ctx.templateId}
        data-cuzmify-renderer="react-v2"
        style={{
          backgroundColor: tokens.bgVar,
          color: tokens.inkVar,
          minHeight: '100vh',
        }}
      >
        {topBarHtml ? (
          <div data-cuzmify-slot="top_bar" dangerouslySetInnerHTML={{ __html: topBarHtml }} />
        ) : null}

        {vis.navbar !== false ? <NavbarBlock ctx={ctx} /> : null}

        {orderedBodyKeys.map((key) => {
          if (vis[key] === false) return null;
          const Component = SECTION_REGISTRY[key];
          if (!Component) return null;

          const slotPair = SECTION_SLOT_WRAPPERS[key];
          const aboveHtml = slotPair ? getSlotHtml(slotPair[0], 4000) : '';
          const belowHtml = slotPair ? getSlotHtml(slotPair[1], 4000) : '';

          const sectionNode = <Component ctx={ctx} />;
          const shouldReveal = animate && key !== 'hero';

          return (
            <React.Fragment key={key}>
              {aboveHtml && slotPair ? (
                <div data-cuzmify-slot={slotPair[0]} dangerouslySetInnerHTML={{ __html: aboveHtml }} />
              ) : null}
              {shouldReveal ? <SectionRevealIsland>{sectionNode}</SectionRevealIsland> : sectionNode}
              {belowHtml && slotPair ? (
                <div data-cuzmify-slot={slotPair[1]} dangerouslySetInnerHTML={{ __html: belowHtml }} />
              ) : null}
            </React.Fragment>
          );
        })}

        <FooterBlock ctx={ctx} />
      </div>

      {!studioEditable && blueprint.modules?.whatsapp?.floatingWidgetEnabled && ctx.waPhone ? (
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
