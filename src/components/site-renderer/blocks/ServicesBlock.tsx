import React from 'react';
import { formatServicePrice } from '@/core/template-engines';
import { isVideoMediaUrl } from '@/core/media-utils';
import type { ServiceItem } from '@/core/blueprint-schema';
import type { ResolvedSiteRenderContext } from '../theme-tokens';

function ServiceMediaThumb({ srv, style }: { srv: ServiceItem; style: React.CSSProperties }) {
  if (!srv.imageUrl) return null;
  if (isVideoMediaUrl(srv.imageUrl)) {
    return (
      <video
        src={srv.imageUrl}
        muted
        playsInline
        preload="metadata"
        data-cuzmify-img-role="service"
        data-cuzmify-target-id={srv.id}
        style={style}
      />
    );
  }
  return (
    <img
      src={srv.imageUrl}
      alt={srv.name}
      width={640}
      height={400}
      loading="lazy"
      decoding="async"
      data-cuzmify-img-role="service"
      data-cuzmify-target-id={srv.id}
      style={style}
    />
  );
}

export function ServicesBlock({ ctx }: { ctx: ResolvedSiteRenderContext }) {
  const { blueprint, templateId, tokens, niche, overrides, services: allServices, currencySymbol } = ctx;
  const servicesLimit =
    typeof overrides?.servicesLimit === 'number' && overrides.servicesLimit > 0
      ? Math.min(30, Math.round(overrides.servicesLimit))
      : allServices.length;
  const services = allServices.slice(0, servicesLimit);
  if (services.length === 0) return null;

  const copy = blueprint.customCopy || {};
  const eyebrow = copy.servicesEyebrow || niche.vocabulary.servicesEyebrow;
  const heading = copy.servicesHeading || niche.vocabulary.servicesHeading;
  const itemCta = copy.serviceItemCta || niche.vocabulary.serviceItemCta;

  const effectiveLayout =
    overrides?.servicesLayout ||
    (templateId === 'editorial-atelier' ? 'editorial_list' : 'card_grid');
  const hideServiceImages = Boolean(overrides?.hideServiceImages);

  return (
    <section
      id="services"
      data-cuzmify-type="services"
      data-cz-size={overrides?.servicesSize || undefined}
      style={{ padding: '64px 0', borderTop: `1px solid ${tokens.borderVar}` }}
    >
      <div className={tokens.containerClass}>
        <div style={{ marginBottom: 32 }}>
          <span
            data-cuzmify-field="services-eyebrow"
            style={{
              fontSize: 11,
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: tokens.accentVar,
              fontWeight: 700,
              display: 'block',
            }}
          >
            {eyebrow}
          </span>
          <h2
            data-cuzmify-field="services-heading"
            className={tokens.headingClass}
            style={{
              fontSize: 'clamp(1.75rem,4cqw,2.6rem)',
              fontWeight: templateId === 'editorial-atelier' ? 600 : 800,
              margin: '8px 0 0',
              lineHeight: 1.15,
            }}
          >
            {heading}
          </h2>
        </div>

        {effectiveLayout === 'editorial_list' ? (
          <div className="services-grid" style={{ display: 'flex', flexDirection: 'column' }}>
            {services.map((srv, idx) => {
              const pText = formatServicePrice(srv, currencySymbol);
              return (
                <div
                  key={srv.id}
                  className="cz-service-row"
                  data-cuzmify-target-id={srv.id}
                  style={{
                    padding: '24px 0',
                    borderBottom: `1px solid ${tokens.borderVar}`,
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 16,
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flex: '1 1 260px' }}>
                    <span
                      className={tokens.headingClass}
                      style={{
                        fontSize: overrides?.fontMood === 'tech_mono' ? '0.95rem' : '1.2rem',
                        color: tokens.accentVar,
                        fontStyle: overrides?.fontMood === 'tech_mono' ? 'normal' : 'italic',
                        fontFamily: overrides?.fontMood === 'tech_mono' ? "'JetBrains Mono', monospace" : undefined,
                        minWidth: 32,
                      }}
                    >
                      {overrides?.fontMood === 'tech_mono'
                        ? `[${String(idx + 1).padStart(2, '0')}]`
                        : String(idx + 1).padStart(2, '0')}
                    </span>
                    {!hideServiceImages ? (
                      <ServiceMediaThumb
                        srv={srv}
                        style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }}
                      />
                    ) : null}
                    <div>
                      <h3
                        data-cuzmify-field="service-name"
                        className={tokens.headingClass}
                        style={{ fontSize: '1.35rem', fontWeight: 600, margin: 0, color: tokens.inkVar }}
                      >
                        {srv.name}
                      </h3>
                      {srv.description ? (
                        <p
                          data-cuzmify-field="service-description"
                          style={{
                            fontSize: 13,
                            color: tokens.mutedVar,
                            margin: '6px 0 0',
                            lineHeight: 1.6,
                            maxWidth: 540,
                          }}
                        >
                          {srv.description}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginLeft: 'auto' }}>
                    <span
                      data-cuzmify-field="service-price"
                      style={{ fontSize: '1.05rem', fontWeight: 700, color: tokens.inkVar }}
                    >
                      {pText}
                    </span>
                    <a
                      data-cuzmify-field="service-item-cta"
                      href="#booking"
                      data-select-service={`${srv.name} (${pText})`}
                      style={{
                        padding: '9px 16px',
                        borderRadius: tokens.ctaRadius,
                        border: `1px solid ${tokens.inkVar}`,
                        color: tokens.inkVar,
                        textDecoration: 'none',
                        fontSize: 12,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {itemCta}
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        ) : effectiveLayout === 'compact_menu' ? (
          <div className="services-grid" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {services.map((srv) => {
              const pText = formatServicePrice(srv, currencySymbol);
              return (
                <div
                  key={srv.id}
                  className="cz-service-card"
                  data-cuzmify-target-id={srv.id}
                  style={{
                    padding: '14px 18px',
                    borderRadius: 14,
                    border: `1px solid ${tokens.borderVar}`,
                    background: tokens.surfaceVar,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: '1 1 200px' }}>
                    {!hideServiceImages ? (
                      <ServiceMediaThumb
                        srv={srv}
                        style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }}
                      />
                    ) : null}
                    <div style={{ minWidth: 0, flex: '1 1 auto' }}>
                      <strong data-cuzmify-field="service-name" style={{ fontSize: 14, display: 'block' }}>
                        {srv.name}
                      </strong>
                      {srv.description ? (
                        <span
                          data-cuzmify-field="service-description"
                          style={{ fontSize: 12, color: tokens.mutedVar }}
                        >
                          {srv.description}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <span className="cz-menu-dotted-line" aria-hidden="true" />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span
                      data-cuzmify-field="service-price"
                      style={{ fontSize: 14, fontWeight: 800, color: tokens.accentVar }}
                    >
                      {pText}
                    </span>
                    <a
                      data-cuzmify-field="service-item-cta"
                      href="#booking"
                      data-select-service={`${srv.name} (${pText})`}
                      style={{
                        padding: '7px 14px',
                        borderRadius: 999,
                        background: tokens.accentVar,
                        color: tokens.isDark ? '#09090B' : '#FFFFFF',
                        fontSize: 11,
                        fontWeight: 700,
                        textDecoration: 'none',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {itemCta}
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className={`${tokens.servicesClass} cz-services-cards`}>
            {services.map((srv) => {
              const pText = formatServicePrice(srv, currencySymbol);
              return (
                <div
                  key={srv.id}
                  className="cz-service-card"
                  data-cuzmify-target-id={srv.id}
                  style={{
                    borderRadius: 18,
                    border: `1px solid ${tokens.borderVar}`,
                    background: tokens.surfaceVar,
                    padding: 20,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 14,
                  }}
                >
                  <div>
                    {!hideServiceImages && srv.imageUrl ? (
                      <div
                        className="cz-service-media-wrap"
                        style={{ marginBottom: 14, borderRadius: 12, overflow: 'hidden', aspectRatio: '16/10' }}
                      >
                        <ServiceMediaThumb
                          srv={srv}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                      </div>
                    ) : null}
                    {srv.tag?.trim() ? (
                      <span
                        style={{
                          display: 'inline-block',
                          marginBottom: 6,
                          fontSize: 9.5,
                          fontWeight: 700,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: tokens.isDark ? 'rgba(245,158,11,0.14)' : 'rgba(13,87,113,0.08)',
                          color: tokens.accentVar,
                          maxWidth: '100%',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {srv.tag.trim()}
                      </span>
                    ) : null}
                    <h3
                      data-cuzmify-field="service-name"
                      className={tokens.headingClass}
                      style={{
                        fontSize: '1.1rem',
                        fontWeight: 700,
                        margin: 0,
                        color: tokens.inkVar,
                        overflowWrap: 'break-word',
                      }}
                    >
                      {srv.name}
                    </h3>
                    {srv.description ? (
                      <p
                        data-cuzmify-field="service-description"
                        style={{ fontSize: 13, color: tokens.mutedVar, margin: '8px 0 0', lineHeight: 1.6 }}
                      >
                        {srv.description}
                      </p>
                    ) : null}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      paddingTop: 12,
                      borderTop: `1px solid ${tokens.borderVar}`,
                    }}
                  >
                    <span
                      data-cuzmify-field="service-price"
                      style={{ fontSize: '1.05rem', fontWeight: 800, color: tokens.inkVar }}
                    >
                      {pText}
                    </span>
                    <a
                      data-cuzmify-field="service-item-cta"
                      href="#booking"
                      data-select-service={`${srv.name} (${pText})`}
                      style={{
                        padding: '8px 14px',
                        borderRadius: tokens.ctaRadius,
                        background: tokens.accentVar,
                        color: tokens.isDark ? '#09090B' : '#FFFFFF',
                        fontSize: 12,
                        fontWeight: 700,
                        textDecoration: 'none',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {itemCta}
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
