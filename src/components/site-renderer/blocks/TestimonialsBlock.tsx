import React from 'react';
import type { ResolvedSiteRenderContext } from '../theme-tokens';

export function TestimonialsBlock({ ctx }: { ctx: ResolvedSiteRenderContext }) {
  const { blueprint, tokens, overrides } = ctx;
  const limit =
    typeof overrides?.testimonialsLimit === 'number' && overrides.testimonialsLimit > 0
      ? Math.min(12, Math.max(1, Math.round(overrides.testimonialsLimit)))
      : 6;
  const items = (blueprint.testimonials || [])
    .filter((t) => Boolean(t.quote?.trim() && t.clientName?.trim()))
    .slice(0, limit);
  if (items.length === 0) return null;

  const heading = blueprint.customCopy?.testimonialsHeading || 'Client Love';
  const layout = overrides?.testimonialsLayout || blueprint.designOverrides?.testimonialsLayout || 'grid';

  const renderCard = (t: (typeof items)[number], idx: number, isClone = false) => (
    <blockquote
      key={`${t.id || idx}-${isClone ? 'clone' : 'orig'}`}
      className="cz-testimonial-card"
      aria-hidden={isClone ? true : undefined}
      data-cuzmify-target-id={isClone ? undefined : t.id || ''}
      data-cuzmify-item-index={isClone ? undefined : idx}
      style={{
        border: `1px solid ${tokens.borderVar}`,
        background: tokens.surfaceVar,
        margin: 0,
      }}
    >
      <p
        data-cuzmify-field={isClone ? undefined : 'testimonial-quote'}
        data-cuzmify-item-index={isClone ? undefined : idx}
        style={{ margin: 0, fontSize: 14, lineHeight: 1.65 }}
      >
        “{t.quote}”
      </p>
      <footer
        data-cuzmify-field={isClone ? undefined : 'testimonial-client'}
        data-cuzmify-item-index={isClone ? undefined : idx}
        style={{ fontSize: 12, fontWeight: 700, color: tokens.mutedVar }}
      >
        — {t.clientName}
        {t.roleOrEvent ? ` • ${t.roleOrEvent}` : ''}
      </footer>
    </blockquote>
  );

  return (
    <section
      id="testimonials"
      data-cuzmify-type="testimonials"
      data-cz-size={overrides?.testimonialsSize || undefined}
      style={{ padding: '52px 0', borderTop: `1px solid ${tokens.borderVar}` }}
    >
      <div className={tokens.containerClass}>
        <h2
          data-cuzmify-field="testimonials-heading"
          className={tokens.headingClass}
          style={{ fontSize: 'clamp(1.45rem,3cqw,2rem)', fontWeight: 700, margin: '0 0 24px' }}
        >
          {heading}
        </h2>

        {layout === 'marquee' ? (
          <div className="cz-testimonials-marquee">
            <div className="cz-testimonials-track">
              {items.map((t, idx) => renderCard(t, idx, false))}
              {items.map((t, idx) => renderCard(t, idx, true))}
            </div>
          </div>
        ) : (
          <div className={`cz-testimonials-grid${layout === 'carousel' ? ' cz-testimonials-carousel' : ''}`}>
            {items.map((t, idx) => renderCard(t, idx, false))}
          </div>
        )}
      </div>
    </section>
  );
}
