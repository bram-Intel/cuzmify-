import React from 'react';
import {
  compileScopedBespokeCss,
  parseBespokeHtmlSegments,
} from '@/core/bespoke-bindings';
import type { ResolvedSiteRenderContext } from '../theme-tokens';
import { BookingBlock } from './BookingBlock';
import { ServicesBlock } from './ServicesBlock';
import { PortfolioBlock } from './PortfolioBlock';

/**
 * Renders an AI-composed bespoke HTML/CSS section safely inside Cuzmify's React Site Renderer:
 * - Strictly scopes CSS under `[data-cuzmify-template="<tpl>"] #<domId>` so styles never leak.
 * - Expands live Media Vault, Brand Logo, WhatsApp CTA, Social Links, and SVG Icon tokens.
 * - Hydrates live unbreakable React engines (`{{booking_form}}`, `{{services_engine}}`, `{{gallery_engine}}`).
 */
export function BespokeSectionContent({
  domId,
  html,
  css,
  ctx,
}: {
  domId: string;
  html: string;
  css?: string;
  ctx: ResolvedSiteRenderContext;
}) {
  const segments = parseBespokeHtmlSegments(html, ctx.blueprint, 20000);
  const scopedCss = compileScopedBespokeCss(css, ctx.templateId, domId, 10000);

  if (segments.length === 0) return null;

  return (
    <div className="cz-bespoke-stage">
      {scopedCss ? <style dangerouslySetInnerHTML={{ __html: scopedCss }} /> : null}
      {segments.map((seg, idx) => {
        if (seg.type === 'html') {
          return <div key={`bhtml-${idx}`} dangerouslySetInnerHTML={{ __html: seg.html }} />;
        }
        if (seg.kind === 'booking_form') {
          return (
            <div key={`bisland-${idx}`} className="cz-bespoke-embedded-engine">
              <BookingBlock ctx={ctx} />
            </div>
          );
        }
        if (seg.kind === 'services_engine') {
          return (
            <div key={`bisland-${idx}`} className="cz-bespoke-embedded-engine">
              <ServicesBlock ctx={ctx} />
            </div>
          );
        }
        return (
          <div key={`bisland-${idx}`} className="cz-bespoke-embedded-engine">
            <PortfolioBlock ctx={ctx} />
          </div>
        );
      })}
    </div>
  );
}
