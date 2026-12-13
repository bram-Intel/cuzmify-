import type { BusinessBlueprint, MediaVaultAsset } from './blueprint-schema';
import { getSocialPlatformLabel, renderCzIcon } from './icon-registry';
import { getAssetPosterUrl, getAssetRenderSource, resolveAssetMediaKind } from './media-utils';
import {
  resolveBlueprintLogoUrl,
  resolveProfileSocialLinks,
  sanitizeInjectableHtml,
  scopeCssToTemplate,
  type TemplateEngineId,
} from './template-engines';

function escHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderLiveMediaTag(asset: MediaVaultAsset | undefined, role: 'hero' | 'gallery', fallbackLabel: string): string {
  if (!asset) {
    return `<div data-cuzmify-img-role="${role}" class="cz-bespoke-media-placeholder">${escHtml(fallbackLabel)}</div>`;
  }
  const src = getAssetRenderSource(asset);
  const poster = getAssetPosterUrl(asset);
  const kind = resolveAssetMediaKind(asset);
  const alt = escHtml(asset.name || fallbackLabel);
  const idAttr = escHtml(asset.id || '');

  if (kind === 'video') {
    return `<video src="${escHtml(src)}"${poster ? ` poster="${escHtml(poster)}"` : ''} autoplay muted loop playsinline data-cuzmify-img-role="${role}" data-cuzmify-media-kind="video" data-cuzmify-asset-id="${idAttr}" style="width:100%;height:100%;object-fit:cover;display:block;"></video>`;
  }

  return `<img src="${escHtml(src)}" alt="${alt}" loading="lazy" data-cuzmify-img-role="${role}" data-cuzmify-media-kind="image" data-cuzmify-asset-id="${idAttr}" style="width:100%;height:100%;object-fit:cover;display:block;" />`;
}

/**
 * Expands live Cuzmify data & asset bindings inside bespoke AI-authored HTML
 * BEFORE/AFTER sanitization while keeping `{{booking_form}}`, `{{services_engine}}`,
 * and `{{gallery_engine}}` island markers intact for React hydration.
 */
export function expandBespokeInlineTokens(rawHtml: string, bp: BusinessBlueprint): string {
  if (!rawHtml) return '';
  const vault = (bp.mediaVault || []).filter((m) => Boolean(m.thumbnailUrl || m.url));
  const heroAsset = vault[0];
  const businessName = bp.profile?.name?.trim() || 'Studio';
  const cityLine = [bp.profile?.city, bp.profile?.country].filter(Boolean).join(', ');
  const waPhone = (bp.modules?.whatsapp?.phoneNumber || bp.profile?.whatsapp || '').replace(/[^\d]/g, '');
  const waHref = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(`Hello ${businessName}, I found your website and would like to enquire.`)}`
    : '#booking';
  const logoUrl = resolveBlueprintLogoUrl(bp);

  // 1. Expand raw asset URLs (`{{hero_media_url}}`, `{{photo_url:1}}`) first so they work inside img src or style
  let out = rawHtml.replace(/\{\{\s*hero_media_url\s*\}\}/gi, () => {
    return heroAsset ? escHtml(getAssetRenderSource(heroAsset)) : '';
  });

  out = out.replace(/\{\{\s*photo_url\s*:\s*(\d+)\s*\}\}/gi, (_m, numStr: string) => {
    const idx = Math.max(1, parseInt(numStr, 10)) - 1;
    const asset = vault[idx] || vault[0];
    return asset ? escHtml(getAssetRenderSource(asset)) : '';
  });

  // 2. Expand live media elements (`{{hero_media}}`, `{{photo:1}}`) with Studio swap attributes
  out = out.replace(/\{\{\s*hero_media\s*\}\}/gi, () =>
    renderLiveMediaTag(heroAsset, 'hero', `${businessName} Cover Media`)
  );

  out = out.replace(/\{\{\s*photo\s*:\s*(\d+)\s*\}\}/gi, (_m, numStr: string) => {
    const idx = Math.max(1, parseInt(numStr, 10)) - 1;
    const asset = vault[idx] || vault[0];
    return renderLiveMediaTag(asset, idx === 0 ? 'hero' : 'gallery', `${businessName} Photo ${idx + 1}`);
  });

  // 3. Brand identity tokens
  out = out.replace(/\{\{\s*brand_logo\s*\}\}/gi, () => {
    if (logoUrl) {
      return `<img src="${escHtml(logoUrl)}" alt="${escHtml(businessName)}" data-cuzmify-img-role="logo" style="max-height:42px;width:auto;object-fit:contain;display:inline-block;" />`;
    }
    return `<span data-cuzmify-field="business-name" style="font-weight:800;letter-spacing:-0.02em;">${escHtml(businessName)}</span>`;
  });

  out = out.replace(/\{\{\s*business_name\s*\}\}/gi, () => escHtml(businessName));
  out = out.replace(/\{\{\s*business_city\s*\}\}/gi, () => escHtml(cityLine));
  out = out.replace(/\{\{\s*whatsapp_url\s*\}\}/gi, () => escHtml(waHref));

  // 4. Tracked WhatsApp CTA button (`{{whatsapp_cta}}` or `{{whatsapp_cta:Book a Shoot}}`)
  out = out.replace(/\{\{\s*whatsapp_cta(?:\s*:\s*([^}]+))?\s*\}\}/gi, (_m, customLabel?: string) => {
    const label = escHtml((customLabel || 'Book on WhatsApp').trim().slice(0, 60));
    const waIcon = renderCzIcon('whatsapp', { size: 16 });
    const isExt = waHref.startsWith('https://');
    return `<a href="${escHtml(waHref)}"${isExt ? ' target="_blank" rel="noopener noreferrer"' : ''} class="cz-bespoke-wa-btn">${waIcon}<span>${label}</span></a>`;
  });

  // 5. Official brand social links row (`{{social_links}}`)
  out = out.replace(/\{\{\s*social_links\s*\}\}/gi, () => {
    const socials = resolveProfileSocialLinks(bp);
    if (socials.length === 0) return '';
    const linksHtml = socials
      .map((s) => {
        const iconSvg = renderCzIcon(s.platform, { size: 16 }) || renderCzIcon('globe', { size: 16 });
        return `<a href="${escHtml(s.href)}" target="_blank" rel="noopener noreferrer" class="cz-social-btn" aria-label="${escHtml(getSocialPlatformLabel(s.platform))}">${iconSvg}<span>${escHtml(s.label)}</span></a>`;
      })
      .join('');
    return `<div class="cz-social-bar">${linksHtml}</div>`;
  });

  return out;
}

export type BespokeSegment =
  | { type: 'html'; html: string }
  | { type: 'island'; kind: 'booking_form' | 'services_engine' | 'gallery_engine' };

const BESPOKE_ISLAND_REGEX = /\{\{\s*(booking_form|services_engine|gallery_engine)\s*\}\}/gi;

/**
 * Sanitizes bespoke HTML, expands all live inline bindings & icon/social tokens,
 * and splits out live React Engine islands (`{{booking_form}}`, `{{services_engine}}`, `{{gallery_engine}}`)
 * so AI layouts can embed unbreakable live Cuzmify engines seamlessly.
 */
export function parseBespokeHtmlSegments(rawHtml: string, bp: BusinessBlueprint, maxLen = 20000): BespokeSegment[] {
  if (!rawHtml || !rawHtml.trim()) return [];
  const clipped = rawHtml.trim().slice(0, maxLen);
  const segments: BespokeSegment[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  BESPOKE_ISLAND_REGEX.lastIndex = 0;

  while ((match = BESPOKE_ISLAND_REGEX.exec(clipped)) !== null) {
    const chunk = clipped.slice(lastIdx, match.index);
    if (chunk.trim()) {
      const expanded = expandBespokeInlineTokens(chunk, bp);
      const safe = sanitizeInjectableHtml(expanded, maxLen, bp);
      if (safe) segments.push({ type: 'html', html: safe });
    }
    const kind = match[1].toLowerCase() as 'booking_form' | 'services_engine' | 'gallery_engine';
    segments.push({ type: 'island', kind });
    lastIdx = match.index + match[0].length;
  }

  const tail = clipped.slice(lastIdx);
  if (tail.trim()) {
    const expanded = expandBespokeInlineTokens(tail, bp);
    const safe = sanitizeInjectableHtml(expanded, maxLen, bp);
    if (safe) segments.push({ type: 'html', html: safe });
  }

  return segments;
}

/**
 * Sanitizes and strictly scopes bespoke section CSS to `[data-cuzmify-template="<tpl>"] #<domId>`
 * so bespoke styles can never bleed into Studio UI, Navbar, Footer, or sibling sections.
 */
export function compileScopedBespokeCss(
  rawCss: string | undefined,
  templateId: TemplateEngineId,
  domId: string,
  maxLen = 10000
): string {
  if (!rawCss || !rawCss.trim()) return '';
  const safeDomId = String(domId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeDomId) return '';

  const sanitized = rawCss
    .trim()
    .slice(0, maxLen)
    .replace(/<\/?[a-z!/][^>]*>/gi, '')
    .replace(/</g, '')
    .replace(/javascript:|expression\s*\(|@import|behavior\s*:|-moz-binding/gi, '');

  if (!sanitized) return '';
  return scopeCssToTemplate(sanitized, `[data-cuzmify-template="${templateId}"] #${safeDomId}`, {
    useContainerQueries: true,
  });
}
