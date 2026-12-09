import React from 'react';
import type { BlueprintCustomSection } from '@/core/blueprint-schema';
import { getSocialPlatformLabel, renderCzIcon } from '@/core/icon-registry';
import {
  resolveBlueprintSocialUrl,
  resolveProfileSocialLinks,
  sanitizeInjectableHtml,
} from '@/core/template-engines';
import { formatArrowCta, type ResolvedSiteRenderContext } from '../theme-tokens';
import { BeforeAfterIsland } from '../islands/BeforeAfterIsland';
import { TabsIsland } from '../islands/TabsIsland';
import { CountdownIsland } from '../islands/CountdownIsland';

function SectionHeader({
  sec,
  ctx,
}: {
  sec: BlueprintCustomSection;
  ctx: ResolvedSiteRenderContext;
}) {
  const { tokens } = ctx;
  return (
    <>
      {sec.eyebrow ? (
        <span
          data-cuzmify-field="custom-eyebrow"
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
          {sec.eyebrow}
        </span>
      ) : null}
      {sec.title ? (
        <h2
          data-cuzmify-field="custom-title"
          className={tokens.headingClass}
          style={{ fontSize: 'clamp(1.5rem,3vw,2.1rem)', fontWeight: 700, margin: '0 0 8px' }}
        >
          {sec.title}
        </h2>
      ) : null}
      {sec.subtitle ? (
        <p
          data-cuzmify-field="custom-subtitle"
          style={{ fontSize: 14, color: tokens.mutedVar, lineHeight: 1.6, margin: '0 0 22px', maxWidth: 620 }}
        >
          {sec.subtitle}
        </p>
      ) : (
        <div style={{ height: 14 }} />
      )}
    </>
  );
}

type LayoutRenderer = (sec: BlueprintCustomSection, ctx: ResolvedSiteRenderContext) => React.ReactNode;

const CUSTOM_LAYOUT_REGISTRY: Record<string, LayoutRenderer> = {
  custom_html: (sec, ctx) => {
    const html = sec.html?.trim() ? sanitizeInjectableHtml(sec.html, 12000, ctx.blueprint) : '';
    return html ? <div dangerouslySetInnerHTML={{ __html: html }} /> : null;
  },

  social_bar: (sec, ctx) => {
    const { blueprint, tokens } = ctx;
    const rawItems = (sec.items || []).filter((i) => Boolean(i.label?.trim() || i.detail?.trim() || i.url?.trim()));
    const socials =
      rawItems.length > 0
        ? rawItems.map((item) => {
            const platform = item.icon || item.label || 'website';
            const resolved = resolveBlueprintSocialUrl(blueprint, platform, item.url || item.detail);
            return {
              platform: resolved.platformKey || platform,
              label: item.label || getSocialPlatformLabel(platform),
              href: resolved.href,
              isConfigured: resolved.isConfigured,
            };
          })
        : resolveProfileSocialLinks(blueprint).map((s) => ({ ...s, isConfigured: true }));

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'flex-start' }}>
        <div>
          <SectionHeader sec={sec} ctx={ctx} />
        </div>
        <div className="cz-social-bar">
          {socials.map((s, idx) => {
            const iconSvg = renderCzIcon(s.platform, { size: 17 }) || renderCzIcon('globe', { size: 17 });
            const isExternal = s.isConfigured && s.href !== '#';
            return (
              <a
                key={`${s.platform}-${idx}`}
                href={s.href}
                target={isExternal ? '_blank' : undefined}
                rel={isExternal ? 'noopener noreferrer' : undefined}
                data-cz-unset-social={!isExternal ? s.platform : undefined}
                title={
                  !isExternal
                    ? `Set your ${getSocialPlatformLabel(s.platform)} link in Business Setup → Logo & Socials`
                    : undefined
                }
                className="cz-social-btn"
                style={{ background: tokens.surfaceVar, borderColor: tokens.borderVar }}
              >
                <span dangerouslySetInnerHTML={{ __html: iconSvg }} />
                <span>{s.label}</span>
              </a>
            );
          })}
        </div>
      </div>
    );
  },

  before_after: (sec, ctx) => {
    const { tokens, studioEditable } = ctx;
    const beforeUrl = (sec.beforeImageUrl || '').trim();
    const afterUrl = (sec.afterImageUrl || '').trim();
    const beforeLbl = sec.beforeLabel?.trim() || 'Before';
    const afterLbl = sec.afterLabel?.trim() || 'After';
    return (
      <div style={{ maxWidth: 860, margin: '0 auto' }}>
        <SectionHeader sec={sec} ctx={ctx} />
        {beforeUrl && afterUrl ? (
          <BeforeAfterIsland
            sectionId={sec.id}
            beforeImageUrl={beforeUrl}
            afterImageUrl={afterUrl}
            beforeLabel={beforeLbl}
            afterLabel={afterLbl}
            borderColor={tokens.borderVar}
            studioEditable={studioEditable}
          />
        ) : (
          <div
            style={{
              padding: 24,
              borderRadius: 16,
              border: `1px dashed ${tokens.borderVar}`,
              background: tokens.surfaceVar,
              fontSize: 13,
              color: tokens.mutedVar,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              alignItems: 'flex-start',
            }}
          >
            <span>Add before &amp; after photos to activate the interactive comparison slider.</span>
            {studioEditable ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  data-cuzmify-img-role="before_after_before"
                  data-cuzmify-section-id={sec.id}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 999,
                    background: tokens.accentVar,
                    color: tokens.isDark ? '#09090B' : '#FFFFFF',
                    border: 'none',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {beforeUrl ? `Change ${beforeLbl} Photo` : `Choose ${beforeLbl} Photo`}
                </button>
                <button
                  type="button"
                  data-cuzmify-img-role="before_after_after"
                  data-cuzmify-section-id={sec.id}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 999,
                    background: 'transparent',
                    color: tokens.inkVar,
                    border: `1px solid ${tokens.borderVar}`,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {afterUrl ? `Change ${afterLbl} Photo` : `Choose ${afterLbl} Photo`}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    );
  },

  stats_strip: (sec, ctx) => {
    const { tokens } = ctx;
    const items = (sec.items || []).filter((i) => Boolean(i.label?.trim() || i.detail?.trim()));
    return (
      <div>
        <SectionHeader sec={sec} ctx={ctx} />
        <div className="cz-stats-grid">
          {items.map((it, idx) => {
            const iconSvg = it.icon ? renderCzIcon(it.icon, { size: 18, color: tokens.accentVar }) : '';
            return (
              <div
                key={`${it.label}-${idx}`}
                className="cz-stat-card"
                data-cuzmify-item-index={idx}
                style={{ border: `1px solid ${tokens.borderVar}`, background: tokens.surfaceVar }}
              >
                {iconSvg ? <div dangerouslySetInnerHTML={{ __html: iconSvg }} /> : null}
                <strong
                  data-cuzmify-field="custom-item-label"
                  data-cuzmify-item-index={idx}
                  className={tokens.headingClass}
                  style={{ fontSize: 'clamp(1.5rem,3vw,2.1rem)', fontWeight: 800, lineHeight: 1.1, color: tokens.accentVar }}
                >
                  {it.label}
                </strong>
                {it.detail ? (
                  <span
                    data-cuzmify-field="custom-item-detail"
                    data-cuzmify-item-index={idx}
                    style={{ fontSize: 13, color: tokens.mutedVar, lineHeight: 1.45 }}
                  >
                    {it.detail}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    );
  },

  tabs: (sec, ctx) => {
    const { tokens } = ctx;
    const items = (sec.items || [])
      .filter((i) => Boolean(i.label?.trim() || i.detail?.trim()))
      .map((it, idx) => ({
        id: `${sec.id}-tab-${idx}`,
        label: it.label,
        detail: it.detail,
        iconSvg: it.icon ? renderCzIcon(it.icon, { size: 15 }) : undefined,
      }));
    return (
      <div>
        <SectionHeader sec={sec} ctx={ctx} />
        <TabsIsland
          items={items}
          accentVar={tokens.accentVar}
          surfaceVar={tokens.surfaceVar}
          borderVar={tokens.borderVar}
          mutedVar={tokens.mutedVar}
        />
      </div>
    );
  },

  ticker_strip: (sec, ctx) => {
    const { tokens } = ctx;
    const items = (sec.items || []).filter((i) => Boolean(i.label?.trim()));
    const labels = items.length > 0 ? items.map((i) => i.label) : [sec.title];
    return (
      <div className="cz-ticker-strip" style={{ color: tokens.accentVar }}>
        {labels.map((lbl, idx) => (
          <React.Fragment key={`${lbl}-${idx}`}>
            {idx > 0 ? (
              <span className="cz-ticker-sep" aria-hidden="true">
                ·
              </span>
            ) : null}
            <span data-cuzmify-field="custom-item-label" data-cuzmify-item-index={idx}>
              {lbl}
            </span>
          </React.Fragment>
        ))}
      </div>
    );
  },

  process_steps: (sec, ctx) => {
    const { tokens } = ctx;
    const items = (sec.items || []).filter((i) => Boolean(i.label?.trim() || i.detail?.trim()));
    return (
      <div>
        <SectionHeader sec={sec} ctx={ctx} />
        <div className="cz-process-grid">
          {items.map((it, idx) => (
            <div
              key={`${it.label}-${idx}`}
              className="cz-process-step"
              data-cuzmify-item-index={idx}
              style={{ border: `1px solid ${tokens.borderVar}`, background: tokens.surfaceVar }}
            >
              <span className="cz-process-num" style={{ color: tokens.accentVar }}>
                {String(idx + 1).padStart(2, '0')}
              </span>
              <h3
                data-cuzmify-field="custom-item-label"
                data-cuzmify-item-index={idx}
                className={tokens.headingClass}
                style={{ margin: 0, fontSize: 17, fontWeight: 700 }}
              >
                {it.label}
              </h3>
              {it.detail ? (
                <p
                  data-cuzmify-field="custom-item-detail"
                  data-cuzmify-item-index={idx}
                  style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: tokens.mutedVar }}
                >
                  {it.detail}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    );
  },

  countdown_banner: (sec, ctx) => {
    const { tokens } = ctx;
    return (
      <div
        style={{
          padding: '28px 24px',
          borderRadius: 20,
          border: `1px solid ${tokens.borderVar}`,
          background: tokens.surfaceVar,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 20,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ maxWidth: 520 }}>
          {sec.eyebrow ? (
            <span
              data-cuzmify-field="custom-eyebrow"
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
              {sec.eyebrow}
            </span>
          ) : null}
          <h2
            data-cuzmify-field="custom-title"
            className={tokens.headingClass}
            style={{ fontSize: 'clamp(1.45rem,3vw,2rem)', fontWeight: 700, margin: 0 }}
          >
            {sec.title}
          </h2>
          {sec.subtitle ? (
            <p
              data-cuzmify-field="custom-subtitle"
              style={{ fontSize: 14, color: tokens.mutedVar, lineHeight: 1.6, margin: '8px 0 0' }}
            >
              {sec.subtitle}
            </p>
          ) : null}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
          {sec.countdownTargetIso ? (
            <CountdownIsland
              targetIso={sec.countdownTargetIso}
              expiredText={sec.countdownExpiredText || 'Booking window closed'}
              accentVar={tokens.accentVar}
            />
          ) : null}
          {sec.ctaText ? (
            <a
              data-cuzmify-field="custom-cta"
              href={sec.ctaHref || '#booking'}
              style={{
                padding: '12px 22px',
                borderRadius: 999,
                background: tokens.accentVar,
                color: tokens.isDark ? '#09090B' : '#FFFFFF',
                fontSize: 13,
                fontWeight: 700,
                textDecoration: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              {formatArrowCta(sec.ctaText)}
            </a>
          ) : null}
        </div>
      </div>
    );
  },

  banner_cta: (sec, ctx) => {
    const { tokens } = ctx;
    return (
      <div
        style={{
          padding: '28px 24px',
          borderRadius: 20,
          border: `1px solid ${tokens.borderVar}`,
          background: tokens.surfaceVar,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 16,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ maxWidth: 620 }}>
          {sec.eyebrow ? (
            <span
              data-cuzmify-field="custom-eyebrow"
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
              {sec.eyebrow}
            </span>
          ) : null}
          <h2
            data-cuzmify-field="custom-title"
            className={tokens.headingClass}
            style={{ fontSize: 'clamp(1.45rem,3vw,2rem)', fontWeight: 700, margin: 0 }}
          >
            {sec.title}
          </h2>
          {sec.subtitle ? (
            <p
              data-cuzmify-field="custom-subtitle"
              style={{ fontSize: 14, color: tokens.mutedVar, lineHeight: 1.6, margin: '8px 0 0' }}
            >
              {sec.subtitle}
            </p>
          ) : null}
        </div>
        {sec.ctaText ? (
          <a
            data-cuzmify-field="custom-cta"
            href={sec.ctaHref || '#booking'}
            style={{
              padding: '12px 22px',
              borderRadius: 999,
              background: tokens.accentVar,
              color: tokens.isDark ? '#09090B' : '#FFFFFF',
              fontSize: 13,
              fontWeight: 700,
              textDecoration: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {formatArrowCta(sec.ctaText)}
          </a>
        ) : null}
      </div>
    );
  },

  checklist: (sec, ctx) => {
    const { tokens } = ctx;
    const items = (sec.items || []).filter((i) => Boolean(i.label?.trim() || i.detail?.trim()));
    return (
      <div style={{ maxWidth: 780, margin: '0 auto' }}>
        <SectionHeader sec={sec} ctx={ctx} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map((it, idx) => {
            const iconSvg = renderCzIcon(it.icon || (sec.layout === 'hours_info' ? 'clock' : 'check-circle'), {
              size: 15,
              color: tokens.accentVar,
            });
            return (
              <div
                key={`${it.label}-${idx}`}
                data-cuzmify-item-index={idx}
                style={{
                  padding: '14px 18px',
                  borderRadius: 14,
                  border: `1px solid ${tokens.borderVar}`,
                  background: tokens.surfaceVar,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 8,
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <strong
                  data-cuzmify-field="custom-item-label"
                  data-cuzmify-item-index={idx}
                  style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 8 }}
                >
                  <span dangerouslySetInnerHTML={{ __html: iconSvg }} />
                  <span>{it.label}</span>
                </strong>
                {it.detail ? (
                  <span
                    data-cuzmify-field="custom-item-detail"
                    data-cuzmify-item-index={idx}
                    style={{ fontSize: 13, color: tokens.mutedVar }}
                  >
                    {it.detail}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    );
  },

  cards: (sec, ctx) => {
    const { tokens } = ctx;
    const items = (sec.items || []).filter((i) => Boolean(i.label?.trim() || i.detail?.trim()));
    return (
      <div>
        <SectionHeader sec={sec} ctx={ctx} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 16 }}>
          {items.map((it, idx) => {
            const iconSvg = it.icon ? renderCzIcon(it.icon, { size: 18, color: tokens.accentVar }) : '';
            return (
              <div
                key={`${it.label}-${idx}`}
                data-cuzmify-item-index={idx}
                style={{
                  padding: 20,
                  borderRadius: 16,
                  border: `1px solid ${tokens.borderVar}`,
                  background: tokens.surfaceVar,
                }}
              >
                {iconSvg ? <div style={{ marginBottom: 10 }} dangerouslySetInnerHTML={{ __html: iconSvg }} /> : null}
                <h3
                  data-cuzmify-field="custom-item-label"
                  data-cuzmify-item-index={idx}
                  style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 700, color: tokens.accentVar }}
                >
                  {it.label}
                </h3>
                {it.detail ? (
                  <p
                    data-cuzmify-field="custom-item-detail"
                    data-cuzmify-item-index={idx}
                    style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: tokens.mutedVar }}
                  >
                    {it.detail}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    );
  },
};

CUSTOM_LAYOUT_REGISTRY.hours_info = CUSTOM_LAYOUT_REGISTRY.checklist;

export function CustomSectionsBlock({ ctx }: { ctx: ResolvedSiteRenderContext }) {
  const { blueprint, tokens } = ctx;
  const list = (blueprint.customSections || []).filter((s) => Boolean(s?.title?.trim() || s?.html?.trim()));
  if (list.length === 0) return null;

  return (
    <>
      {list.slice(0, 8).map((sec) => {
        const renderer = CUSTOM_LAYOUT_REGISTRY[sec.layout] || CUSTOM_LAYOUT_REGISTRY.cards;
        const isSlimRibbon = sec.layout === 'ticker_strip';
        return (
          <section
            key={sec.id}
            id={sec.id}
            data-cuzmify-type="custom-section"
            data-cuzmify-layout={sec.layout}
            data-cuzmify-section-id={sec.id}
            style={{
              padding: isSlimRibbon ? '10px 0' : '48px 0',
              borderTop: `1px solid ${tokens.borderVar}`,
            }}
          >
            <div className={tokens.containerClass}>{renderer(sec, ctx)}</div>
          </section>
        );
      })}
    </>
  );
}
