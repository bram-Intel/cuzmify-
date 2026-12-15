import React from 'react';
import type { ResolvedSiteRenderContext } from '../theme-tokens';

export function ProductsBlock({ ctx }: { ctx: ResolvedSiteRenderContext }) {
  const { blueprint, tokens, overrides, currencySymbol, waPhone } = ctx;
  const productsLimit =
    typeof overrides?.productsLimit === 'number' && overrides.productsLimit > 0
      ? Math.min(24, Math.max(1, Math.round(overrides.productsLimit)))
      : 12;
  const productsLayout = overrides?.productsLayout || 'grid';
  const productsColumns =
    typeof overrides?.productsColumns === 'number' && overrides.productsColumns >= 1 && overrides.productsColumns <= 4
      ? Math.round(overrides.productsColumns)
      : 0;
  const productsMobileColumns =
    overrides?.productsMobileColumns === 1 || overrides?.productsMobileColumns === 2
      ? overrides.productsMobileColumns
      : undefined;
  const items = (blueprint.modules?.products?.items || []).filter((p) => Boolean(p?.name?.trim()));
  if (items.length === 0) return null;

  const eyebrow = blueprint.customCopy?.productsEyebrow || 'CURATED STORE';
  const heading = blueprint.customCopy?.productsHeading || 'Shop & Products';
  const bizName = blueprint.profile?.name || 'Studio';

  return (
    <section
      id="products"
      data-cuzmify-type="products"
      data-cz-size={overrides?.productsSize || undefined}
      style={{ padding: '56px 0', borderTop: `1px solid ${tokens.borderVar}` }}
    >
      <div className={tokens.containerClass}>
        <div style={{ marginBottom: 24 }}>
          <span
            data-cuzmify-field="products-eyebrow"
            style={{
              fontSize: 11,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: tokens.accentVar,
              fontWeight: 700,
              display: 'block',
              marginBottom: 6,
            }}
          >
            {eyebrow}
          </span>
          <h2
            data-cuzmify-field="products-heading"
            className={tokens.headingClass}
            style={{ fontSize: 'clamp(1.5rem,3.2cqw,2.2rem)', fontWeight: 700, margin: 0 }}
          >
            {heading}
          </h2>
        </div>

        <div
          className="cz-products-grid"
          data-cuzmify-products-layout={productsLayout}
          data-cz-mobile-cols={productsLayout === 'grid' && productsMobileColumns ? String(productsMobileColumns) : undefined}
          style={
            productsLayout === 'list'
              ? { display: 'flex', flexDirection: 'column', gap: 14 }
              : {
                  display: 'grid',
                  gridTemplateColumns:
                    productsColumns > 0
                      ? `repeat(${productsColumns}, minmax(0, 1fr))`
                      : 'repeat(auto-fit,minmax(230px,1fr))',
                  gap: 18,
                }
          }
        >
          {items.slice(0, productsLimit).map((p) => {
            const priceLabel = `${currencySymbol}${Number(p.price || 0).toLocaleString('en-US')}`;
            const orderMsg = `Hello ${bizName}, I would like to order "${p.name}" (${priceLabel}).`;
            const href = waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(orderMsg)}` : '#booking';
            const isExternal = Boolean(waPhone);

            return (
              <div
                key={p.id}
                className="cz-product-card"
                data-cuzmify-target-id={p.id}
                style={{
                  border: `1px solid ${tokens.borderVar}`,
                  borderRadius: 18,
                  background: tokens.surfaceVar,
                  padding: 18,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  {p.imageUrl ? (
                    <div style={{ marginBottom: 12, borderRadius: 12, overflow: 'hidden', aspectRatio: '4/3' }}>
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        width={640}
                        height={480}
                        loading="lazy"
                        decoding="async"
                        data-cuzmify-img-role="product"
                        data-cuzmify-target-id={p.id}
                        data-cuzmify-media-kind="image"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          display: 'block',
                          cursor: ctx.studioEditable ? 'pointer' : undefined,
                        }}
                      />
                    </div>
                  ) : null}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <h3 data-cuzmify-field="product-name" style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>
                      {p.name}
                    </h3>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: 999,
                        background: p.inStock ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.12)',
                        color: p.inStock ? '#10B981' : '#EF4444',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {p.inStock ? 'In Stock' : 'Sold Out'}
                    </span>
                  </div>
                  {p.description ? (
                    <p
                      data-cuzmify-field="product-description"
                      style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.55, color: tokens.mutedVar }}
                    >
                      {p.description}
                    </p>
                  ) : null}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <strong data-cuzmify-field="product-price" style={{ fontSize: 16 }}>
                    {priceLabel}
                  </strong>
                  <a
                    href={href}
                    target={isExternal ? '_blank' : undefined}
                    rel={isExternal ? 'noopener noreferrer' : undefined}
                    data-cuzmify-action="whatsapp:order"
                    data-cuzmify-target-id={p.id}
                    style={{
                      padding: '8px 14px',
                      borderRadius: tokens.ctaRadius,
                      background: tokens.accentVar,
                      color: tokens.isDark ? '#09090B' : '#FFFFFF',
                      fontSize: 12,
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    Order Now →
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
