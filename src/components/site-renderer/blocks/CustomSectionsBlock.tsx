import React from 'react';
import type { BlueprintCustomSection } from '@/core/blueprint-schema';
import { getSocialPlatformLabel, renderCzIcon } from '@/core/icon-registry';
import { isVideoMediaUrl } from '@/core/media-utils';
import {
  resolveBlueprintSocialUrl,
  resolveProfileSocialLinks,
  sanitizeInjectableHtml,
} from '@/core/template-engines';
import { formatArrowCta, type ResolvedSiteRenderContext } from '../theme-tokens';
import { BeforeAfterIsland } from '../islands/BeforeAfterIsland';
import { TabsIsland } from '../islands/TabsIsland';
import { CountdownIsland } from '../islands/CountdownIsland';
import { BespokeSectionContent } from './BespokeSectionContent';

/** Strictly allowlisted embed URL converter for YouTube, Vimeo, Google Maps, and Spotify. */
export function resolveSafeEmbedIframeUrl(rawUrl: string): string | null {
  const raw = (rawUrl || '').trim();
  if (!raw || !/^https:\/\//i.test(raw)) return null;
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();

    // YouTube watch / shorts / youtu.be / embed
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return `https://www.youtube-nocookie.com/embed/${id}`;
      }
    }
    if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com' || host === 'www.youtube-nocookie.com') {
      if (parsed.pathname.startsWith('/embed/')) {
        const id = parsed.pathname.replace('/embed/', '').split('/')[0];
        if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
          return `https://www.youtube-nocookie.com/embed/${id}`;
        }
      }
      if (parsed.pathname.startsWith('/shorts/')) {
        const id = parsed.pathname.replace('/shorts/', '').split('/')[0];
        if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
          return `https://www.youtube-nocookie.com/embed/${id}`;
        }
      }
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
        return `https://www.youtube-nocookie.com/embed/${v}`;
      }
    }

    // Vimeo
    if (host === 'vimeo.com' || host === 'www.vimeo.com') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (id && /^\d{5,15}$/.test(id)) {
        return `https://player.vimeo.com/video/${id}`;
      }
    }
    if (host === 'player.vimeo.com' && /^\/video\/\d{5,15}/.test(parsed.pathname)) {
      return `https://player.vimeo.com${parsed.pathname}`;
    }

    // Google Maps embed
    if (
      (host === 'www.google.com' || host === 'maps.google.com') &&
      (parsed.pathname.startsWith('/maps/embed') || parsed.searchParams.get('output') === 'embed')
    ) {
      return parsed.toString();
    }

    // Spotify embed
    if (host === 'open.spotify.com' && parsed.pathname.startsWith('/embed/')) {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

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
          style={{ fontSize: 'clamp(1.5rem,3cqw,2.1rem)', fontWeight: 700, margin: '0 0 8px' }}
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
  bespoke: (sec, ctx) => {
    if (!sec.html?.trim()) return null;
    return <BespokeSectionContent domId={sec.id} html={sec.html} css={sec.css} ctx={ctx} />;
  },

  custom_html: (sec, ctx) => {
    if (!sec.html?.trim()) return null;
    if (sec.css?.trim() || /\{\{\s*(?:hero_media|photo:|photo_url:|brand_logo|business_name|whatsapp_cta|social_links|booking_form|services_engine|gallery_engine)/i.test(sec.html)) {
      return <BespokeSectionContent domId={sec.id} html={sec.html} css={sec.css} ctx={ctx} />;
    }
    const html = sanitizeInjectableHtml(sec.html, 12000, ctx.blueprint);
    return html ? <div dangerouslySetInnerHTML={{ __html: html }} /> : null;
  },

  social_bar: (sec, ctx) => {
    const { blueprint, tokens } = ctx;
    const rawItems = (sec.items || [])
      .map((item, rawIdx) => ({ item, rawIdx }))
      .filter(({ item }) => Boolean(item.label?.trim() || item.detail?.trim() || item.url?.trim()));
    const socials =
      rawItems.length > 0
        ? rawItems.map(({ item, rawIdx }) => {
            const platform = item.icon || item.label || 'website';
            const resolved = resolveBlueprintSocialUrl(blueprint, platform, item.url || item.detail);
            return {
              platform: resolved.platformKey || platform,
              label: item.label || getSocialPlatformLabel(platform),
              href: resolved.href,
              isConfigured: resolved.isConfigured,
              rawIdx,
            };
          })
        : resolveProfileSocialLinks(blueprint).map((s) => ({ ...s, isConfigured: true, rawIdx: -1 }));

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
                <span
                  data-cuzmify-field={s.rawIdx >= 0 ? 'custom-item-label' : undefined}
                  data-cuzmify-item-index={s.rawIdx >= 0 ? s.rawIdx : undefined}
                >
                  {s.label}
                </span>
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
            initialPos={sec.beforeAfterInitialPos ?? 50}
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
    const items = (sec.items || [])
      .map((item, rawIdx) => ({ item, rawIdx }))
      .filter(({ item }) => Boolean(item.label?.trim() || item.detail?.trim()));
    return (
      <div>
        <SectionHeader sec={sec} ctx={ctx} />
        <div className="cz-stats-grid">
          {items.map(({ item: it, rawIdx }) => {
            const iconSvg = it.icon ? renderCzIcon(it.icon, { size: 18, color: tokens.accentVar }) : '';
            return (
              <div
                key={`${it.label}-${rawIdx}`}
                className="cz-stat-card"
                data-cuzmify-item-index={rawIdx}
                style={{ border: `1px solid ${tokens.borderVar}`, background: tokens.surfaceVar }}
              >
                {iconSvg ? <div dangerouslySetInnerHTML={{ __html: iconSvg }} /> : null}
                <strong
                  data-cuzmify-field="custom-item-label"
                  data-cuzmify-item-index={rawIdx}
                  className={tokens.headingClass}
                  style={{ fontSize: 'clamp(1.5rem,3cqw,2.1rem)', fontWeight: 800, lineHeight: 1.1, color: tokens.accentVar }}
                >
                  {it.label}
                </strong>
                {it.detail ? (
                  <span
                    data-cuzmify-field="custom-item-detail"
                    data-cuzmify-item-index={rawIdx}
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
      .map((item, rawIdx) => ({ item, rawIdx }))
      .filter(({ item }) => Boolean(item.label?.trim() || item.detail?.trim()))
      .map(({ item: it, rawIdx }) => ({
        id: `${sec.id}-tab-${rawIdx}`,
        label: it.label,
        detail: it.detail,
        iconSvg: it.icon ? renderCzIcon(it.icon, { size: 15 }) : undefined,
        rawIndex: rawIdx,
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
    const items = (sec.items || [])
      .map((item, rawIdx) => ({ item, rawIdx }))
      .filter(({ item }) => Boolean(item.label?.trim()));
    const labels =
      items.length > 0
        ? items.map(({ item, rawIdx }) => ({ label: item.label, rawIdx }))
        : [{ label: sec.title, rawIdx: -1 }];
    return (
      <div className="cz-ticker-strip" style={{ color: tokens.accentVar }}>
        {labels.map(({ label: lbl, rawIdx }, idx) => (
          <React.Fragment key={`${lbl}-${idx}`}>
            {idx > 0 ? (
              <span className="cz-ticker-sep" aria-hidden="true">
                ·
              </span>
            ) : null}
            <span
              data-cuzmify-field={rawIdx >= 0 ? 'custom-item-label' : 'custom-title'}
              data-cuzmify-item-index={rawIdx >= 0 ? rawIdx : undefined}
            >
              {lbl}
            </span>
          </React.Fragment>
        ))}
      </div>
    );
  },

  process_steps: (sec, ctx) => {
    const { tokens } = ctx;
    const items = (sec.items || [])
      .map((item, rawIdx) => ({ item, rawIdx }))
      .filter(({ item }) => Boolean(item.label?.trim() || item.detail?.trim()));
    return (
      <div>
        <SectionHeader sec={sec} ctx={ctx} />
        <div className="cz-process-grid">
          {items.map(({ item: it, rawIdx }, displayIdx) => (
            <div
              key={`${it.label}-${rawIdx}`}
              className="cz-process-step"
              data-cuzmify-item-index={rawIdx}
              style={{ border: `1px solid ${tokens.borderVar}`, background: tokens.surfaceVar }}
            >
              <span className="cz-process-num" style={{ color: tokens.accentVar }}>
                {String(displayIdx + 1).padStart(2, '0')}
              </span>
              <h3
                data-cuzmify-field="custom-item-label"
                data-cuzmify-item-index={rawIdx}
                className={tokens.headingClass}
                style={{ margin: 0, fontSize: 17, fontWeight: 700 }}
              >
                {it.label}
              </h3>
              {it.detail ? (
                <p
                  data-cuzmify-field="custom-item-detail"
                  data-cuzmify-item-index={rawIdx}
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
            style={{ fontSize: 'clamp(1.45rem,3cqw,2rem)', fontWeight: 700, margin: 0 }}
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
            style={{ fontSize: 'clamp(1.45rem,3cqw,2rem)', fontWeight: 700, margin: 0 }}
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
    const items = (sec.items || [])
      .map((item, rawIdx) => ({ item, rawIdx }))
      .filter(({ item }) => Boolean(item.label?.trim() || item.detail?.trim()));
    return (
      <div style={{ maxWidth: 780, margin: '0 auto' }}>
        <SectionHeader sec={sec} ctx={ctx} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map(({ item: it, rawIdx }) => {
            const iconSvg = renderCzIcon(it.icon || (sec.layout === 'hours_info' ? 'clock' : 'check-circle'), {
              size: 15,
              color: tokens.accentVar,
            });
            return (
              <div
                key={`${it.label}-${rawIdx}`}
                className="cz-custom-card"
                data-cuzmify-item-index={rawIdx}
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
                  style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 8 }}
                >
                  <span dangerouslySetInnerHTML={{ __html: iconSvg }} />
                  <span data-cuzmify-field="custom-item-label" data-cuzmify-item-index={rawIdx}>
                    {it.label}
                  </span>
                </strong>
                {it.detail ? (
                  <span
                    data-cuzmify-field="custom-item-detail"
                    data-cuzmify-item-index={rawIdx}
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

  split_feature: (sec, ctx) => {
    const { tokens, studioEditable, activePageSlug } = ctx;
    const mediaUrl = (sec.imageUrl || '').trim();
    const isVideo = mediaUrl ? isVideoMediaUrl(mediaUrl) : false;
    const items = (sec.items || [])
      .map((item, rawIdx) => ({ item, rawIdx }))
      .filter(({ item }) => Boolean(item.label?.trim() || item.detail?.trim()));
    const mediaRight = sec.mediaSide === 'right';

    return (
      <div className={`cz-split-grid ${mediaRight ? 'cz-split-grid--media-right' : ''}`}>
        {mediaUrl ? (
          <div className="cz-split-media" style={{ position: 'relative' }}>
            {isVideo ? (
              <video
                src={mediaUrl}
                muted
                loop
                autoPlay
                playsInline
                controls={!studioEditable}
                data-cuzmify-img-role="custom_section_media"
                data-cuzmify-section-id={sec.id}
                data-cuzmify-page-slug={activePageSlug || ''}
                data-cuzmify-media-kind="video"
                style={{ border: `1px solid ${tokens.borderVar}`, cursor: studioEditable ? 'pointer' : undefined }}
              />
            ) : (
              <img
                src={mediaUrl}
                alt={sec.title}
                width={960}
                height={720}
                loading="lazy"
                decoding="async"
                data-cuzmify-img-role="custom_section_media"
                data-cuzmify-section-id={sec.id}
                data-cuzmify-page-slug={activePageSlug || ''}
                data-cuzmify-media-kind="image"
                style={{
                  border: `1px solid ${tokens.borderVar}`,
                  aspectRatio: '4 / 3',
                  cursor: studioEditable ? 'pointer' : undefined,
                }}
              />
            )}
          </div>
        ) : studioEditable ? (
          <button
            type="button"
            data-cuzmify-img-role="custom_section_media"
            data-cuzmify-section-id={sec.id}
            data-cuzmify-page-slug={activePageSlug || ''}
            style={{
              minHeight: 240,
              borderRadius: 18,
              border: `1.5px dashed ${tokens.borderVar}`,
              background: tokens.surfaceVar,
              color: tokens.mutedVar,
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20,
            }}
          >
            + Click to Choose Photo or Video
          </button>
        ) : null}

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <SectionHeader sec={sec} ctx={ctx} />
            {sec.body ? (
              <p
                data-cuzmify-field="custom-body"
                style={{
                  fontSize: 15,
                  lineHeight: 1.75,
                  color: tokens.inkVar,
                  opacity: 0.88,
                  margin: '0 0 12px',
                  whiteSpace: 'pre-line',
                }}
              >
                {sec.body}
              </p>
            ) : null}
          </div>

          {items.length > 0 ? (
            <ul
              style={{
                listStyle: 'none',
                padding: 0,
                margin: '0 0 8px',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                width: '100%',
              }}
            >
              {items.map(({ item: it, rawIdx }) => {
                const iconSvg = renderCzIcon(it.icon || 'check-circle', {
                  size: 15,
                  color: tokens.accentVar,
                });
                return (
                  <li
                    key={`${it.label}-${rawIdx}`}
                    data-cuzmify-item-index={rawIdx}
                    style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 14, lineHeight: 1.5 }}
                  >
                    <span style={{ marginTop: 2 }} dangerouslySetInnerHTML={{ __html: iconSvg }} />
                    <span>
                      <strong data-cuzmify-field="custom-item-label" data-cuzmify-item-index={rawIdx}>
                        {it.label}
                      </strong>
                      {it.detail ? (
                        <span
                          data-cuzmify-field="custom-item-detail"
                          data-cuzmify-item-index={rawIdx}
                          style={{ color: tokens.mutedVar }}
                        >
                          {' '}
                          — {it.detail}
                        </span>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : null}

          {sec.ctaText ? (
            <a
              data-cuzmify-field="custom-cta"
              href={sec.ctaHref || '#booking'}
              style={{
                padding: '12px 22px',
                borderRadius: tokens.ctaRadius,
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

  media_embed: (sec, ctx) => {
    const { tokens } = ctx;
    const safeIframe = sec.embedUrl ? resolveSafeEmbedIframeUrl(sec.embedUrl) : null;
    const directMedia = (sec.imageUrl || '').trim();
    const isVideo = directMedia ? isVideoMediaUrl(directMedia) : false;
    const ratioCss =
      sec.aspectRatio === '4:3'
        ? '4 / 3'
        : sec.aspectRatio === '21:9'
          ? '21 / 9'
          : sec.aspectRatio === '1:1'
            ? '1 / 1'
            : '16 / 9';

    return (
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        <SectionHeader sec={sec} ctx={ctx} />
        <div
          className="cz-media-embed-frame"
          style={{ aspectRatio: ratioCss, border: `1px solid ${tokens.borderVar}` }}
        >
          {safeIframe ? (
            <iframe
              src={safeIframe}
              title={sec.title || 'Embedded Media'}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
            />
          ) : directMedia ? (
            isVideo ? (
              <video
                src={directMedia}
                controls={!ctx.studioEditable}
                playsInline
                preload="metadata"
                data-cuzmify-img-role="custom_section_media"
                data-cuzmify-section-id={sec.id}
                data-cuzmify-page-slug={ctx.activePageSlug || ''}
                data-cuzmify-media-kind="video"
              />
            ) : (
              <img
                src={directMedia}
                alt={sec.title}
                width={960}
                height={540}
                loading="lazy"
                decoding="async"
                data-cuzmify-img-role="custom_section_media"
                data-cuzmify-section-id={sec.id}
                data-cuzmify-page-slug={ctx.activePageSlug || ''}
                data-cuzmify-media-kind="image"
              />
            )
          ) : (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 24,
                fontSize: 13,
                color: '#94A3B8',
                textAlign: 'center',
              }}
            >
              Add a YouTube, Vimeo, Google Maps embed URL, or a video/photo URL to display media here.
            </div>
          )}
        </div>
      </div>
    );
  },

  cards: (sec, ctx) => {
    const { tokens } = ctx;
    const items = (sec.items || [])
      .map((item, rawIdx) => ({ item, rawIdx }))
      .filter(({ item }) => Boolean(item.label?.trim() || item.detail?.trim()));
    return (
      <div>
        <SectionHeader sec={sec} ctx={ctx} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 16 }}>
          {items.map(({ item: it, rawIdx }) => {
            const iconSvg = it.icon ? renderCzIcon(it.icon, { size: 18, color: tokens.accentVar }) : '';
            const safeUrl =
              it.url && (/^https?:\/\//i.test(it.url) || it.url.startsWith('/') || it.url.startsWith('#'))
                ? it.url
                : '';
            return (
              <div
                key={`${it.label}-${rawIdx}`}
                className="cz-custom-card"
                data-cuzmify-item-index={rawIdx}
                style={{
                  padding: it.imageUrl ? 0 : 20,
                  borderRadius: 16,
                  border: `1px solid ${tokens.borderVar}`,
                  background: tokens.surfaceVar,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {it.imageUrl ? (
                  <img
                    src={it.imageUrl}
                    alt={it.label}
                    width={640}
                    height={480}
                    loading="lazy"
                    decoding="async"
                    data-cuzmify-img-role="custom_card_image"
                    data-cuzmify-section-id={sec.id}
                    data-cuzmify-item-index={rawIdx}
                    data-cuzmify-page-slug={ctx.activePageSlug || ''}
                    data-cuzmify-media-kind="image"
                    style={{
                      width: '100%',
                      aspectRatio: '4 / 3',
                      objectFit: 'cover',
                      display: 'block',
                      cursor: ctx.studioEditable ? 'pointer' : undefined,
                    }}
                  />
                ) : null}
                <div style={{ padding: it.imageUrl ? 18 : 0, display: 'flex', flexDirection: 'column', flex: 1 }}>
                  {iconSvg && !it.imageUrl ? (
                    <div style={{ marginBottom: 10 }} dangerouslySetInnerHTML={{ __html: iconSvg }} />
                  ) : null}
                  {(it.tag || it.price) ? (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                      {it.tag ? (
                        <span
                          data-cuzmify-field="custom-item-tag"
                          data-cuzmify-item-index={rawIdx}
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            letterSpacing: '0.12em',
                            textTransform: 'uppercase',
                            color: tokens.accentVar,
                          }}
                        >
                          {it.tag}
                        </span>
                      ) : <span />}
                      {it.price ? (
                        <span
                          data-cuzmify-field="custom-item-price"
                          data-cuzmify-item-index={rawIdx}
                          style={{ fontSize: 13, fontWeight: 800, color: tokens.inkVar }}
                        >
                          {it.price}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                  <h3
                    data-cuzmify-field="custom-item-label"
                    data-cuzmify-item-index={rawIdx}
                    style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 700, color: tokens.accentVar }}
                  >
                    {it.label}
                  </h3>
                  {it.detail ? (
                    <p
                      data-cuzmify-field="custom-item-detail"
                      data-cuzmify-item-index={rawIdx}
                      style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: tokens.mutedVar }}
                    >
                      {it.detail}
                    </p>
                  ) : null}
                  {safeUrl ? (
                    <a
                      href={safeUrl}
                      target={safeUrl.startsWith('http') ? '_blank' : undefined}
                      rel={safeUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                      style={{
                        marginTop: 12,
                        fontSize: 12,
                        fontWeight: 700,
                        color: tokens.accentVar,
                        textDecoration: 'none',
                      }}
                    >
                      Explore →
                    </a>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  },
};

CUSTOM_LAYOUT_REGISTRY.hours_info = CUSTOM_LAYOUT_REGISTRY.checklist;

export function CustomSectionList({
  sections,
  ctx,
}: {
  sections: BlueprintCustomSection[];
  ctx: ResolvedSiteRenderContext;
}) {
  const { tokens } = ctx;
  const list = (sections || []).filter((s) => Boolean(s?.title?.trim() || s?.html?.trim() || s?.body?.trim()));
  if (list.length === 0) return null;

  return (
    <>
      {list.slice(0, 12).map((sec) => {
        const renderer = CUSTOM_LAYOUT_REGISTRY[sec.layout] || CUSTOM_LAYOUT_REGISTRY.cards;
        const isSlimRibbon = sec.layout === 'ticker_strip';
        const isFullBleedBespoke = sec.layout === 'bespoke' && sec.fullBleed !== false;
        return (
          <section
            key={sec.id}
            id={sec.id}
            data-cuzmify-type="custom-section"
            data-cuzmify-layout={sec.layout}
            data-cuzmify-section-id={sec.id}
            data-cuzmify-page-slug={ctx.activePageSlug || undefined}
            data-cz-size={sec.size || undefined}
            style={{
              padding: isFullBleedBespoke ? 0 : isSlimRibbon ? '10px 0' : '48px 0',
              borderTop: isFullBleedBespoke ? undefined : `1px solid ${tokens.borderVar}`,
            }}
          >
            {isFullBleedBespoke ? (
              renderer(sec, ctx)
            ) : (
              <div className={tokens.containerClass}>{renderer(sec, ctx)}</div>
            )}
          </section>
        );
      })}
    </>
  );
}

export function CustomSectionsBlock({ ctx }: { ctx: ResolvedSiteRenderContext }) {
  return <CustomSectionList sections={ctx.blueprint.customSections || []} ctx={ctx} />;
}
