import React from 'react';
import type { ResolvedSiteRenderContext } from '../theme-tokens';
import { FaqAccordionIsland } from '../islands/FaqAccordionIsland';

export function FaqBlock({ ctx }: { ctx: ResolvedSiteRenderContext }) {
  const { blueprint, tokens, overrides } = ctx;
  const limit =
    typeof overrides?.faqLimit === 'number' && overrides.faqLimit > 0
      ? Math.min(15, Math.max(1, Math.round(overrides.faqLimit)))
      : 10;
  const items = (blueprint.faqs || [])
    .filter((f) => Boolean(f.question?.trim() && f.answer?.trim()))
    .slice(0, limit);
  if (items.length === 0) return null;

  const heading = blueprint.customCopy?.faqHeading || 'Frequently Asked Questions';

  return (
    <section
      id="faq"
      data-cuzmify-type="faq"
      data-cz-size={overrides?.faqSize || undefined}
      style={{ padding: '52px 0', borderTop: `1px solid ${tokens.borderVar}` }}
    >
      <div style={{ maxWidth: 820, margin: '0 auto', padding: '0 20px', boxSizing: 'border-box' }}>
        <h2
          data-cuzmify-field="faq-heading"
          className={tokens.headingClass}
          style={{ fontSize: 'clamp(1.45rem,3cqw,2rem)', fontWeight: 700, margin: '0 0 22px' }}
        >
          {heading}
        </h2>
        <FaqAccordionIsland
          items={items}
          borderColor={tokens.borderVar}
          cardBg={tokens.surfaceVar}
          mutedColor={tokens.mutedVar}
        />
      </div>
    </section>
  );
}
