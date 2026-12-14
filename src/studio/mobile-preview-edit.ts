import type { BlueprintSlotId, BusinessBlueprint, MediaVaultAsset } from '@/core/blueprint-schema';
import {
  getActiveSlotInjections,
  resolveTemplateEngineId,
  type TemplateEngineId,
} from '@/core/template-engines';
import {
  getAssetRenderSource,
  isVideoMediaUrl,
  resolveAssetMediaKind,
  type MediaKind,
} from '@/core/media-utils';
import {
  applyTextEditToHtml,
  getTextOccurrenceIndex,
  getVisibleText,
  pickTextElementAtPoint,
} from './html-text-edit';

export type BlueprintCopyKey = Extract<keyof NonNullable<BusinessBlueprint['customCopy']>, string>;

export interface MobileImageTarget {
  role:
    | 'hero'
    | 'service'
    | 'product'
    | 'gallery'
    | 'before_after_before'
    | 'before_after_after'
    | 'subpage_hero'
    | 'custom_section_media'
    | 'custom_card_image';
  label: string;
  currentSrc: string;
  mediaKind?: MediaKind;
  serviceId?: string;
  productId?: string;
  assetId?: string;
  customSectionId?: string;
  pageSlug?: string;
  itemIndex?: number;
}

function findCustomSectionInBlueprint(
  bp: BusinessBlueprint,
  sectionId: string,
  pageSlug?: string
) {
  if (pageSlug) {
    const pg = (bp.pages || []).find((p) => p.slug === pageSlug);
    const inPage = (pg?.sections || []).find((s) => s.id === sectionId);
    if (inPage) return inPage;
  }
  const onHome = (bp.customSections || []).find((s) => s.id === sectionId);
  if (onHome) return onHome;
  for (const pg of bp.pages || []) {
    const found = (pg.sections || []).find((s) => s.id === sectionId);
    if (found) return found;
  }
  return undefined;
}

/**
 * Builds a semantic image swap target for a Before / After custom section slot.
 */
export function resolveBeforeAfterImageTarget(
  bp: BusinessBlueprint,
  sectionId: string,
  side: 'before' | 'after',
  pageSlug?: string
): MobileImageTarget | null {
  const sec = findCustomSectionInBlueprint(bp, sectionId, pageSlug);
  if (!sec) return null;
  const sideLabel = side === 'before' ? sec.beforeLabel?.trim() || 'Before' : sec.afterLabel?.trim() || 'After';
  const currentSrc = side === 'before' ? (sec.beforeImageUrl || '').trim() : (sec.afterImageUrl || '').trim();
  return {
    role: side === 'before' ? 'before_after_before' : 'before_after_after',
    customSectionId: sec.id,
    pageSlug,
    label: `${sideLabel} Photo`,
    currentSrc,
    mediaKind: 'image',
  };
}

export type MobileTextTarget =
  | {
      kind: 'profile';
      key: 'name' | 'email';
      label: string;
      value: string;
      multiline: false;
    }
  | {
      kind: 'copy';
      key: BlueprintCopyKey;
      label: string;
      value: string;
      multiline: boolean;
    }
  | {
      kind: 'service';
      serviceId: string;
      field: 'name' | 'description';
      label: string;
      value: string;
      multiline: boolean;
    }
  | {
      kind: 'service_price';
      serviceId: string;
      label: string;
      value: string;
      multiline: false;
    }
  | {
      kind: 'product';
      productId: string;
      field: 'name' | 'description';
      label: string;
      value: string;
      multiline: boolean;
    }
  | {
      kind: 'product_price';
      productId: string;
      label: string;
      value: string;
      multiline: false;
    }
  | {
      kind: 'slot_text';
      slot: BlueprintSlotId;
      templateId?: TemplateEngineId;
      originalText: string;
      occurrenceIndex: number;
      label: string;
      value: string;
      multiline: boolean;
    }
  | {
      kind: 'bespoke_hero';
      originalText: string;
      occurrenceIndex: number;
      label: string;
      value: string;
      multiline: boolean;
    }
  | {
      kind: 'subpage';
      pageSlug: string;
      part: 'eyebrow' | 'title' | 'subtitle';
      label: string;
      value: string;
      multiline: boolean;
    }
  | {
      kind: 'custom_section';
      sectionId: string;
      pageSlug?: string;
      part:
        | 'title'
        | 'eyebrow'
        | 'subtitle'
        | 'body'
        | 'ctaText'
        | 'item_label'
        | 'item_detail'
        | 'item_tag'
        | 'item_price'
        | 'html_text';
      itemIndex?: number;
      originalText?: string;
      occurrenceIndex?: number;
      label: string;
      value: string;
      multiline: boolean;
    }
  | {
      kind: 'faq';
      faqId?: string;
      itemIndex: number;
      part: 'question' | 'answer';
      label: string;
      value: string;
      multiline: boolean;
    }
  | {
      kind: 'testimonial';
      testimonialId?: string;
      itemIndex: number;
      part: 'quote' | 'clientName';
      label: string;
      value: string;
      multiline: boolean;
    };

const COPY_FIELD_META: Record<
  string,
  { key: BlueprintCopyKey; label: string; multiline: boolean; stripArrow?: boolean }
> = {
  headline: { key: 'headline', label: 'Hero Headline', multiline: true },
  subheadline: { key: 'subheadline', label: 'Hero Bio / Subheadline', multiline: true },
  'hero-badge': { key: 'heroBadge', label: 'Hero Badge', multiline: false },
  'primary-cta': { key: 'primaryCta', label: 'Primary CTA Button', multiline: false, stripArrow: true },
  'services-eyebrow': { key: 'servicesEyebrow', label: 'Services Eyebrow', multiline: false },
  'services-heading': { key: 'servicesHeading', label: 'Services Heading', multiline: false },
  'service-item-cta': { key: 'serviceItemCta', label: 'Service Button Label', multiline: false, stripArrow: true },
  'portfolio-eyebrow': { key: 'portfolioEyebrow', label: 'Portfolio Eyebrow', multiline: false },
  'portfolio-headline': { key: 'portfolioHeading', label: 'Portfolio Heading', multiline: false },
  'enquiry-eyebrow': { key: 'enquiryEyebrow', label: 'Booking Eyebrow', multiline: false },
  'enquiry-heading': { key: 'enquiryHeading', label: 'Booking Heading', multiline: false },
  'enquiry-subheading': { key: 'enquirySubheading', label: 'Booking Subheading', multiline: true },
  'submit-button-text': { key: 'submitButtonText', label: 'Submit Button Text', multiline: false },
  'testimonials-heading': { key: 'testimonialsHeading', label: 'Testimonials Heading', multiline: false },
  'faq-heading': { key: 'faqHeading', label: 'FAQ Heading', multiline: false },
  'products-eyebrow': { key: 'productsEyebrow', label: 'Products Eyebrow', multiline: false },
  'products-heading': { key: 'productsHeading', label: 'Products Heading', multiline: false },
};

/**
 * Resolves a clicked <img> or <video> inside the mobile live preview to its semantic blueprint slot.
 */
export function resolveMobileImageTarget(
  mediaEl: HTMLElement,
  bp: BusinessBlueprint
): MobileImageTarget {
  const roleAttr = mediaEl.getAttribute('data-cuzmify-img-role');
  const assetAttr = mediaEl.getAttribute('data-cuzmify-asset-id') || undefined;
  const customSectionAttr =
    mediaEl.getAttribute('data-cuzmify-section-id') ||
    mediaEl.closest('[data-cuzmify-section-id]')?.getAttribute('data-cuzmify-section-id') ||
    undefined;
  const pageSlugAttr =
    mediaEl.getAttribute('data-cuzmify-page-slug') ||
    mediaEl.closest('[data-cuzmify-page-slug]')?.getAttribute('data-cuzmify-page-slug') ||
    undefined;

  if ((roleAttr === 'before_after_before' || roleAttr === 'before_after_after') && customSectionAttr) {
    const resolved = resolveBeforeAfterImageTarget(
      bp,
      customSectionAttr,
      roleAttr === 'before_after_before' ? 'before' : 'after',
      pageSlugAttr || undefined
    );
    if (resolved) return resolved;
  }

  if (roleAttr === 'subpage_hero' && pageSlugAttr) {
    const pg = (bp.pages || []).find((p) => p.slug === pageSlugAttr);
    return {
      role: 'subpage_hero',
      pageSlug: pageSlugAttr,
      label: pg ? `${pg.title} Header Photo` : 'Page Header Photo',
      currentSrc: pg?.heroImageUrl || mediaEl.getAttribute('src') || '',
      mediaKind: 'image',
    };
  }

  if (roleAttr === 'custom_section_media' && customSectionAttr) {
    const sec = findCustomSectionInBlueprint(bp, customSectionAttr, pageSlugAttr || undefined);
    const currentSrc = sec?.imageUrl || mediaEl.getAttribute('src') || '';
    const isVid =
      mediaEl.tagName?.toLowerCase() === 'video' ||
      mediaEl.getAttribute('data-cuzmify-media-kind') === 'video' ||
      isVideoMediaUrl(currentSrc);
    return {
      role: 'custom_section_media',
      customSectionId: customSectionAttr,
      pageSlug: pageSlugAttr || undefined,
      label: sec?.title ? `${sec.title} Media` : 'Section Media',
      currentSrc,
      mediaKind: isVid ? 'video' : 'image',
    };
  }

  if (roleAttr === 'custom_card_image' && customSectionAttr) {
    const idxRaw = mediaEl.getAttribute('data-cuzmify-item-index');
    const itemIndex = idxRaw !== null ? parseInt(idxRaw, 10) : -1;
    const sec = findCustomSectionInBlueprint(bp, customSectionAttr, pageSlugAttr || undefined);
    const item = itemIndex >= 0 ? sec?.items?.[itemIndex] : undefined;
    return {
      role: 'custom_card_image',
      customSectionId: customSectionAttr,
      pageSlug: pageSlugAttr || undefined,
      itemIndex: itemIndex >= 0 ? itemIndex : 0,
      label: item?.label ? `${item.label} Photo` : 'Card Photo',
      currentSrc: item?.imageUrl || mediaEl.getAttribute('src') || '',
      mediaKind: 'image',
    };
  }

  const targetAttr =
    mediaEl.getAttribute('data-cuzmify-target-id') ||
    mediaEl.closest('[data-cuzmify-target-id]')?.getAttribute('data-cuzmify-target-id') ||
    undefined;
  const currentSrc =
    mediaEl.getAttribute('src') ||
    mediaEl.getAttribute('poster') ||
    (mediaEl as HTMLImageElement).currentSrc ||
    (mediaEl as HTMLImageElement).src ||
    '';
  const tagName = mediaEl.tagName?.toLowerCase();
  const explicitKind = mediaEl.getAttribute('data-cuzmify-media-kind');
  const mediaKind: MediaKind =
    explicitKind === 'video' || tagName === 'video' || isVideoMediaUrl(currentSrc) ? 'video' : 'image';

  if (roleAttr === 'product' || (targetAttr && mediaEl.closest('[data-cuzmify-type="products"]'))) {
    const prd = (bp.modules?.products?.items || []).find((p) => p.id === targetAttr);
    return {
      role: 'product',
      productId: targetAttr,
      label: prd ? `${prd.name} Photo` : 'Product Photo',
      currentSrc,
      mediaKind: 'image',
    };
  }

  if (roleAttr === 'service' || (targetAttr && mediaEl.closest('[data-cuzmify-type="services"]'))) {
    const srv = bp.modules.services.items.find((s) => s.id === targetAttr);
    return {
      role: 'service',
      serviceId: targetAttr,
      label: srv ? `${srv.name} ${mediaKind === 'video' ? 'Video' : 'Photo'}` : 'Service Media',
      currentSrc,
      mediaKind,
    };
  }

  if (roleAttr === 'hero' || mediaEl.closest('[data-cuzmify-type="hero"], .cz-hero-media')) {
    return {
      role: 'hero',
      assetId: assetAttr,
      label: mediaKind === 'video' ? 'Hero Cover Video' : 'Hero Cover Photo',
      currentSrc,
      mediaKind,
    };
  }

  const resolvedAsset =
    (assetAttr ? bp.mediaVault.find((m) => m.id === assetAttr) : undefined) ||
    bp.mediaVault.find(
      (m) => m.url === currentSrc || m.thumbnailUrl === currentSrc || getAssetRenderSource(m) === currentSrc
    );

  return {
    role: 'gallery',
    assetId: resolvedAsset?.id || assetAttr,
    label: resolvedAsset?.name ? `Portfolio: ${resolvedAsset.name}` : 'Portfolio Media',
    currentSrc,
    mediaKind: resolvedAsset ? resolveAssetMediaKind(resolvedAsset) : mediaKind,
  };
}

/**
 * Replaces the target image/video slot cleanly inside a cloned BusinessBlueprint.
 */
export function applyMobileImageReplacement(
  inputBp: BusinessBlueprint,
  target: MobileImageTarget,
  pickedAsset: MediaVaultAsset
): { blueprint: BusinessBlueprint; summary: string } {
  const bp: BusinessBlueprint = JSON.parse(JSON.stringify(inputBp));
  const pickedKind = resolveAssetMediaKind(pickedAsset);
  const nextUrl = getAssetRenderSource(pickedAsset);
  const kindNoun = pickedKind === 'video' ? 'video' : 'photo';

  if (target.role === 'product' && target.productId) {
    bp.modules.products.items = (bp.modules.products.items || []).map((prd) =>
      prd.id === target.productId ? { ...prd, imageUrl: nextUrl } : prd
    );
    bp.updatedAt = new Date().toISOString();
    return { blueprint: bp, summary: `Updated product ${kindNoun}` };
  }

  if (target.role === 'service' && target.serviceId) {
    bp.modules.services.items = bp.modules.services.items.map((srv) =>
      srv.id === target.serviceId ? { ...srv, imageUrl: nextUrl } : srv
    );
    bp.updatedAt = new Date().toISOString();
    return { blueprint: bp, summary: `Updated service ${kindNoun}` };
  }

  const vault = [...(bp.mediaVault || [])];
  const existsIdx = vault.findIndex((m) => m.id === pickedAsset.id);
  if (existsIdx === -1) {
    // Lock the existing Hero Cover so adding a new upload for another slot never hijacks the Hero
    if (vault.length > 0 && !vault.some((m) => m.type === 'hero')) {
      vault[0] = { ...vault[0], type: 'hero' };
    }
    const safeType: MediaVaultAsset['type'] =
      target.role === 'hero'
        ? 'hero'
        : target.role === 'gallery'
          ? pickedKind === 'video'
            ? 'video'
            : 'gallery'
          : target.role === 'service'
            ? 'service'
            : target.role === 'product'
              ? 'product'
              : 'general';
    vault.push({ ...pickedAsset, type: safeType, mediaKind: pickedKind });
  }

  const mapMatchingSection = (
    updater: (sec: NonNullable<BusinessBlueprint['customSections']>[number]) => NonNullable<BusinessBlueprint['customSections']>[number]
  ) => {
    let matchedInPage = false;
    if (Array.isArray(bp.pages) && bp.pages.length > 0) {
      bp.pages = bp.pages.map((pg) => {
        if (target.pageSlug && pg.slug !== target.pageSlug) return pg;
        const hasMatch = (pg.sections || []).some((s) => s.id === target.customSectionId);
        if (!hasMatch) return pg;
        matchedInPage = true;
        return {
          ...pg,
          sections: (pg.sections || []).map((sec) =>
            sec.id === target.customSectionId ? updater(sec) : sec
          ),
        };
      });
    }
    if (!matchedInPage) {
      bp.customSections = (bp.customSections || []).map((sec) =>
        sec.id === target.customSectionId ? updater(sec) : sec
      );
    }
  };

  if (target.role === 'subpage_hero' && target.pageSlug) {
    bp.mediaVault = vault;
    bp.pages = (bp.pages || []).map((pg) =>
      pg.slug === target.pageSlug ? { ...pg, heroImageUrl: nextUrl } : pg
    );
    bp.updatedAt = new Date().toISOString();
    return { blueprint: bp, summary: `Updated page header ${kindNoun}` };
  }

  if (target.role === 'custom_section_media' && target.customSectionId) {
    bp.mediaVault = vault;
    mapMatchingSection((sec) => ({ ...sec, imageUrl: nextUrl }));
    bp.updatedAt = new Date().toISOString();
    return { blueprint: bp, summary: `Updated section ${kindNoun}` };
  }

  if (
    target.role === 'custom_card_image' &&
    target.customSectionId &&
    typeof target.itemIndex === 'number'
  ) {
    bp.mediaVault = vault;
    mapMatchingSection((sec) => ({
      ...sec,
      items: (sec.items || []).map((it, i) =>
        i === target.itemIndex ? { ...it, imageUrl: nextUrl } : it
      ),
    }));
    bp.updatedAt = new Date().toISOString();
    return { blueprint: bp, summary: `Updated card ${kindNoun}` };
  }

  if (
    (target.role === 'before_after_before' || target.role === 'before_after_after') &&
    target.customSectionId
  ) {
    bp.mediaVault = vault;
    mapMatchingSection((sec) =>
      target.role === 'before_after_before'
        ? { ...sec, beforeImageUrl: nextUrl }
        : { ...sec, afterImageUrl: nextUrl }
    );
    bp.updatedAt = new Date().toISOString();
    return {
      blueprint: bp,
      summary:
        target.role === 'before_after_before' ? 'Updated Before photo' : 'Updated After photo',
    };
  }

  if (target.role === 'hero') {
    const pickedIdx = vault.findIndex((m) => m.id === pickedAsset.id);
    if (pickedIdx >= 0) {
      const [chosen] = vault.splice(pickedIdx, 1);
      const updatedRest = vault.map((m) =>
        m.type === 'hero'
          ? { ...m, type: (resolveAssetMediaKind(m) === 'video' ? 'video' : 'gallery') as MediaVaultAsset['type'] }
          : m
      );
      bp.mediaVault = [{ ...chosen, type: 'hero', mediaKind: pickedKind }, ...updatedRest];
    }
    bp.updatedAt = new Date().toISOString();
    return { blueprint: bp, summary: `Updated hero cover ${kindNoun}` };
  }

  // Gallery slot swap: swap clicked portfolio position with picked asset cleanly
  const targetIdx = target.assetId ? vault.findIndex((m) => m.id === target.assetId) : -1;
  const pickedIdx = vault.findIndex((m) => m.id === pickedAsset.id);
  if (targetIdx >= 0 && pickedIdx >= 0 && targetIdx !== pickedIdx) {
    const temp = vault[targetIdx];
    vault[targetIdx] = vault[pickedIdx];
    vault[pickedIdx] = temp;
  }
  bp.mediaVault = vault;
  bp.updatedAt = new Date().toISOString();
  return { blueprint: bp, summary: `Updated portfolio ${kindNoun}` };
}

const INLINE_PHRASING_TAGS = new Set([
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'P',
  'SPAN',
  'A',
  'BUTTON',
  'LI',
  'STRONG',
  'B',
  'EM',
  'I',
  'SMALL',
  'LABEL',
  'BLOCKQUOTE',
  'FIGCAPTION',
  'CAPTION',
  'DT',
  'DD',
  'TD',
  'TH',
  'CITE',
  'MARK',
  'Q',
  'TIME',
  'FOOTER',
]);

const INLINE_CHILD_ONLY_TAGS = new Set([
  'SPAN',
  'STRONG',
  'B',
  'EM',
  'I',
  'SMALL',
  'MARK',
  'U',
  'SUB',
  'SUP',
  'A',
  'CODE',
  'ABBR',
  'TIME',
]);

const BLOCK_DESCENDANT_SELECTOR =
  'div, section, article, aside, main, ul, ol, li, table, form, header, nav, footer, h1, h2, h3, h4, h5, h6, p, blockquote, figure';

const NON_TEXT_TAGS = new Set([
  'IMG',
  'VIDEO',
  'SVG',
  'PATH',
  'CIRCLE',
  'RECT',
  'LINE',
  'POLYLINE',
  'POLYGON',
  'INPUT',
  'SELECT',
  'TEXTAREA',
  'FORM',
  'HR',
  'BR',
]);

function normalizeInlineText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

function escapeHtmlBasic(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  copy: '©',
  reg: '®',
  trade: '™',
  bull: '•',
  middot: '·',
  mdash: '—',
  ndash: '–',
  rarr: '→',
  larr: '←',
  hearts: '♥',
  sparkles: '✨',
};

function decodeHtmlEntities(raw: string): string {
  return raw.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = parseInt(entity.slice(2), 16);
      return Number.isNaN(code) ? full : String.fromCodePoint(code);
    }
    if (entity.startsWith('#')) {
      const code = parseInt(entity.slice(1), 10);
      return Number.isNaN(code) ? full : String.fromCodePoint(code);
    }
    const mapped = NAMED_HTML_ENTITIES[entity.toLowerCase()];
    return mapped !== undefined ? mapped : full;
  });
}

/**
 * Replaces a targeted visible text string inside an HTML fragment without touching tag names or attributes.
 * Prefers DOM-accurate minimal-diff patching (preserving inline `<strong>`, `<span>`, `<br>`, and `{{icon:...}}` tokens),
 * with a pure-string fallback for non-DOM Node test environments.
 */
export function replaceTextInHtmlFragment(
  rawHtml: string,
  originalText: string,
  nextText: string,
  occurrenceIndex = 0
): { html: string; replaced: boolean } {
  const targetNorm = normalizeInlineText(originalText);
  if (!rawHtml || !targetNorm) return { html: rawHtml, replaced: false };

  // DOM-first path (browser & happy-dom): preserves inline formatting, entities, <br>, and template tokens
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const domResult = applyTextEditToHtml(rawHtml, originalText, nextText, occurrenceIndex);
    if (domResult.replaced) return domResult;
  }

  const escapedNext = escapeHtmlBasic(nextText);

  // Pass 1 (Node fallback): exact text-node match between HTML tags (never touches attributes inside <...>)
  const tokens = rawHtml.split(/(<[^>]+>)/g);
  let seen = 0;
  for (let i = 0; i < tokens.length; i += 2) {
    const decoded = decodeHtmlEntities(tokens[i]);
    if (normalizeInlineText(decoded) === targetNorm) {
      if (seen === occurrenceIndex) {
        const leadMatch = tokens[i].match(/^\s*/)?.[0] || '';
        const trailMatch = tokens[i].match(/\s*$/)?.[0] || '';
        tokens[i] = `${leadMatch}${escapedNext}${trailMatch}`;
        return { html: tokens.join(''), replaced: true };
      }
      seen += 1;
    }
  }

  // Pass 2 (Node fallback): phrasing element match when inline tags (e.g. <strong>, <span>, <br>) split a sentence
  let elemSeen = 0;
  let elemReplaced = false;
  const phrasingRe =
    /<(h[1-6]|p|span|a|button|li|small|strong|em|b|i|blockquote|figcaption|dt|dd|td|th|div)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  const nextHtml = rawHtml.replace(phrasingRe, (full, tag: string, attrs: string, inner: string) => {
    if (elemReplaced) return full;
    if (/<(?:div|section|ul|ol|table|form|nav|header|footer)\b/i.test(inner)) return full;
    const stripped = normalizeInlineText(
      decodeHtmlEntities(inner.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ''))
    );
    if (stripped === targetNorm) {
      if (elemSeen === occurrenceIndex) {
        elemReplaced = true;
        return `<${tag}${attrs}>${escapedNext}</${tag}>`;
      }
      elemSeen += 1;
    }
    return full;
  });

  return { html: nextHtml, replaced: elemReplaced };
}

function readNodeVisibleText(node: HTMLElement): string {
  if (typeof document !== 'undefined' && typeof node.childNodes !== 'undefined') {
    const vis = getVisibleText(node);
    if (vis) return vis;
  }
  return normalizeInlineText(node.textContent || '');
}

/**
 * Finds the nearest inline-editable text element on Desktop or Mobile Studio, supporting standard
 * `[data-cuzmify-field]` elements, FAQs, Testimonials, Custom Sections, and AI-injected slots
 * (`[data-cuzmify-slot="services_below"]`, `footer`, `hero_below`, etc.), including slight
 * padding misses on wrapper cards and mixed inline-tag elements (`<span>01</span> — ENQUIRE`).
 */
export function findEditableMobileTextElement(
  el: HTMLElement | null,
  point?: { clientX: number; clientY: number }
): HTMLElement | null {
  if (!el) return null;
  const fieldEl = el.closest('[data-cuzmify-field]') as HTMLElement | null;
  if (fieldEl) return fieldEl;

  // If tap/double-click landed on card/row padding right next to `[data-cuzmify-field]` children, snap to nearest child
  const childFields = Array.from(el.querySelectorAll('[data-cuzmify-field]')) as HTMLElement[];
  if (childFields.length > 0 && childFields.length <= 6) {
    if (childFields.length === 1) return childFields[0];
    if (point && typeof childFields[0].getBoundingClientRect === 'function') {
      let best: HTMLElement | null = null;
      let bestDist = Infinity;
      for (const cand of childFields) {
        const rect = cand.getBoundingClientRect();
        const dy = point.clientY < rect.top ? rect.top - point.clientY : point.clientY > rect.bottom ? point.clientY - rect.bottom : 0;
        const dx = point.clientX < rect.left ? rect.left - point.clientX : point.clientX > rect.right ? point.clientX - rect.right : 0;
        const dist = Math.hypot(dx, dy);
        if (dist < bestDist) {
          bestDist = dist;
          best = cand;
        }
      }
      if (best && bestDist <= 48) return best;
    }
  }

  const container = el.closest(
    '[data-cuzmify-slot], section[data-cuzmify-bespoke-hero="true"], section[data-cuzmify-type="subpage-hero"], section[data-cuzmify-type="custom-section"], section[data-cuzmify-type="faq"], section[data-cuzmify-type="testimonials"]'
  ) as HTMLElement | null;
  if (!container) return null;

  const isLeafEditableNode = (node: HTMLElement): boolean => {
    const tag = node.tagName?.toUpperCase() || '';
    if (NON_TEXT_TAGS.has(tag)) return false;
    const text = readNodeVisibleText(node);
    if (text.length === 0 || text.length > 520) return false;
    const hasBlockDescendants = Boolean(node.querySelector(BLOCK_DESCENDANT_SELECTOR));
    if (hasBlockDescendants) return false;
    if (node.children.length === 0) return true;
    if (INLINE_PHRASING_TAGS.has(tag)) return true;
    // Allow <div> / <header> / <figure> that directly hold text + inline tags / <br> / <svg> (e.g. `<div class="kicker"><span>01</span> — Enquire</div>`)
    const hasDirectText = Array.from(node.childNodes || []).some(
      (n) => n.nodeType === 3 && normalizeInlineText(n.textContent || '').length > 0
    );
    return hasDirectText;
  };

  /**
   * If user clicked an inline child (`<span>01</span>`, `<strong>filmmaker's</strong>`) whose parent
   * is itself a clean phrasing/text container with sibling text, edit the whole sentence/kicker together.
   */
  const promoteInlineFragment = (leaf: HTMLElement): HTMLElement => {
    let curr = leaf;
    while (curr.parentElement && curr.parentElement !== container && container.contains(curr.parentElement)) {
      const tag = curr.tagName?.toUpperCase() || '';
      if (!INLINE_CHILD_ONLY_TAGS.has(tag)) break;
      const parent = curr.parentElement;
      if (parent.hasAttribute('data-cuzmify-slot') || parent.hasAttribute('data-cuzmify-type')) break;
      if (!isLeafEditableNode(parent)) break;
      const parentHasOtherText = readNodeVisibleText(parent) !== readNodeVisibleText(curr);
      if (!parentHasOtherText) break;
      curr = parent;
    }
    return curr;
  };

  let curr: HTMLElement | null = el;
  while (curr && container.contains(curr)) {
    const tag = curr.tagName?.toUpperCase() || '';
    if (NON_TEXT_TAGS.has(tag)) return null;
    if (isLeafEditableNode(curr)) return promoteInlineFragment(curr);

    // Try geometric hit-test first when pointer coordinates are available (handles padding & overlaid children cleanly)
    if (point && typeof curr.getBoundingClientRect === 'function') {
      const picked = pickTextElementAtPoint(curr, point, 16);
      if (picked && container.contains(picked) && isLeafEditableNode(picked)) {
        return promoteInlineFragment(picked);
      }
    }

    // If user tapped a compact wrapper div (e.g. `.cz-process > div`, footer wrap, or card wrapper),
    // pick its single editable child or closest editable child within 48px of the tap/click coordinate.
    const leafDescendants = (Array.from(curr.querySelectorAll('*')) as HTMLElement[]).filter(isLeafEditableNode);
    if (leafDescendants.length === 1) {
      return promoteInlineFragment(leafDescendants[0]);
    }
    if (leafDescendants.length > 1 && leafDescendants.length <= 12 && point) {
      let nearest: HTMLElement | null = null;
      let nearestDist = Infinity;
      for (const cand of leafDescendants) {
        const rect = cand.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;
        const dy = point.clientY < rect.top ? rect.top - point.clientY : point.clientY > rect.bottom ? point.clientY - rect.bottom : 0;
        const dx = point.clientX < rect.left ? rect.left - point.clientX : point.clientX > rect.right ? point.clientX - rect.right : 0;
        const dist = Math.hypot(dx, dy);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearest = cand;
        }
      }
      if (nearest && nearestDist <= 48) return promoteInlineFragment(nearest);
    }

    if (curr === container) break;
    curr = curr.parentElement;
  }

  return null;
}

function formatSlotLabel(slot: string): string {
  const clean = slot.replace(/_/g, ' ').trim();
  return clean ? `${clean.charAt(0).toUpperCase() + clean.slice(1)} Text` : 'Section Text';
}

function resolveRenderedSlotHtml(
  bp: BusinessBlueprint,
  slot: BlueprintSlotId,
  domTemplateAttr?: string | null,
  activeTemplateHint?: string | null
): { html: string; resolvedTemplateId: TemplateEngineId } | null {
  const candidates: TemplateEngineId[] = [];
  if (domTemplateAttr) candidates.push(resolveTemplateEngineId(domTemplateAttr));
  if (activeTemplateHint) candidates.push(resolveTemplateEngineId(activeTemplateHint));
  if (bp.templateId) candidates.push(resolveTemplateEngineId(bp.templateId));
  for (const k of Object.keys(bp.templateInjections || {})) {
    candidates.push(resolveTemplateEngineId(k));
  }

  const seen = new Set<TemplateEngineId>();
  for (const tpl of candidates) {
    if (seen.has(tpl)) continue;
    seen.add(tpl);
    const scoped = bp.templateInjections?.[tpl]?.[slot];
    if (typeof scoped === 'string' && scoped.trim()) {
      return { html: scoped, resolvedTemplateId: tpl };
    }
    const activeInj = getActiveSlotInjections(tpl, bp)?.[slot];
    if (typeof activeInj === 'string' && activeInj.trim()) {
      return { html: activeInj, resolvedTemplateId: tpl };
    }
  }

  if (typeof bp.injections?.[slot] === 'string' && bp.injections[slot]!.trim()) {
    const fallbackTpl = candidates[0] || resolveTemplateEngineId(bp.templateId);
    return { html: bp.injections[slot]!, resolvedTemplateId: fallbackTpl };
  }

  return null;
}

/**
 * Resolves a double-tapped text element inside the mobile preview to a blueprint field,
 * FAQ, Testimonial, Custom Section, or AI-injected slot text node.
 */
export function resolveMobileTextTarget(
  el: HTMLElement,
  bp: BusinessBlueprint,
  activeTemplateId?: string,
  point?: { clientX: number; clientY: number }
): MobileTextTarget | null {
  const resolvedCandidate = findEditableMobileTextElement(el, point) || el;
  const fieldEl = resolvedCandidate.closest('[data-cuzmify-field]') as HTMLElement | null;
  if (fieldEl) {
    const field = fieldEl.getAttribute('data-cuzmify-field') || '';
    const rawText = (fieldEl.textContent || '').trim();

    if (field === 'business-name') {
      return {
        kind: 'profile',
        key: 'name',
        label: 'Business Name',
        value: bp.profile.name || rawText,
        multiline: false,
      };
    }

    if (field === 'profile-email') {
      return {
        kind: 'profile',
        key: 'email',
        label: 'Business Email',
        value: bp.profile.email || rawText,
        multiline: false,
      };
    }

    // Sub-page Hero explicit `[data-cuzmify-field="subpage-*"]` hooks
    if (field === 'subpage-eyebrow' || field === 'subpage-title' || field === 'subpage-subtitle') {
      const pageSlug =
        fieldEl.getAttribute('data-cuzmify-page-slug') ||
        fieldEl.closest('[data-cuzmify-page-slug]')?.getAttribute('data-cuzmify-page-slug') ||
        '';
      const pg = (bp.pages || []).find((p) => p.slug.toLowerCase() === pageSlug.toLowerCase());
      if (pg) {
        if (field === 'subpage-eyebrow') {
          return {
            kind: 'subpage',
            pageSlug: pg.slug,
            part: 'eyebrow',
            label: `${pg.title} Eyebrow`,
            value: pg.eyebrow || rawText,
            multiline: false,
          };
        }
        if (field === 'subpage-title') {
          return {
            kind: 'subpage',
            pageSlug: pg.slug,
            part: 'title',
            label: 'Page Title',
            value: pg.title || rawText,
            multiline: false,
          };
        }
        return {
          kind: 'subpage',
          pageSlug: pg.slug,
          part: 'subtitle',
          label: `${pg.title} Subtitle`,
          value: pg.subtitle || rawText,
          multiline: true,
        };
      }
    }

    // Custom Section explicit `[data-cuzmify-field="custom-*"]` hooks (works on Home AND sub-pages)
    if (field.startsWith('custom-')) {
      const secEl = fieldEl.closest('section[data-cuzmify-type="custom-section"]') as HTMLElement | null;
      const sectionId =
        secEl?.getAttribute('data-cuzmify-section-id') || secEl?.getAttribute('id') || '';
      const pageSlug =
        secEl?.getAttribute('data-cuzmify-page-slug') ||
        fieldEl.closest('[data-cuzmify-page-slug]')?.getAttribute('data-cuzmify-page-slug') ||
        undefined;
      const sec = findCustomSectionInBlueprint(bp, sectionId, pageSlug);
      if (sec) {
        const idxAttr =
          fieldEl.getAttribute('data-cuzmify-item-index') ??
          fieldEl.closest('[data-cuzmify-item-index]')?.getAttribute('data-cuzmify-item-index');
        const itemIdx = idxAttr !== null && idxAttr !== undefined ? parseInt(idxAttr, 10) : -1;

        if (field === 'custom-title') {
          return {
            kind: 'custom_section',
            sectionId,
            pageSlug,
            part: 'title',
            label: 'Section Heading',
            value: sec.title || rawText,
            multiline: false,
          };
        }
        if (field === 'custom-eyebrow') {
          return {
            kind: 'custom_section',
            sectionId,
            pageSlug,
            part: 'eyebrow',
            label: 'Section Eyebrow',
            value: sec.eyebrow || rawText,
            multiline: false,
          };
        }
        if (field === 'custom-subtitle') {
          return {
            kind: 'custom_section',
            sectionId,
            pageSlug,
            part: 'subtitle',
            label: 'Section Subtitle',
            value: sec.subtitle || rawText,
            multiline: true,
          };
        }
        if (field === 'custom-body') {
          return {
            kind: 'custom_section',
            sectionId,
            pageSlug,
            part: 'body',
            label: 'Section Story / Body',
            value: sec.body || rawText,
            multiline: true,
          };
        }
        if (field === 'custom-cta') {
          return {
            kind: 'custom_section',
            sectionId,
            pageSlug,
            part: 'ctaText',
            label: 'Button Label',
            value: sec.ctaText || rawText.replace(/\s*→\s*$/, '').trim(),
            multiline: false,
          };
        }
        if (field === 'custom-item-label' && itemIdx >= 0 && sec.items?.[itemIdx]) {
          return {
            kind: 'custom_section',
            sectionId,
            pageSlug,
            part: 'item_label',
            itemIndex: itemIdx,
            label: 'Item Title',
            value: sec.items[itemIdx].label || rawText.replace(/^✓\s*/, '').trim(),
            multiline: false,
          };
        }
        if (field === 'custom-item-detail' && itemIdx >= 0 && sec.items?.[itemIdx]) {
          return {
            kind: 'custom_section',
            sectionId,
            pageSlug,
            part: 'item_detail',
            itemIndex: itemIdx,
            label: 'Item Description',
            value: sec.items[itemIdx].detail || rawText.replace(/^—\s*/, '').trim(),
            multiline: true,
          };
        }
        if (field === 'custom-item-tag' && itemIdx >= 0 && sec.items?.[itemIdx]) {
          return {
            kind: 'custom_section',
            sectionId,
            pageSlug,
            part: 'item_tag',
            itemIndex: itemIdx,
            label: 'Card Badge / Tag',
            value: sec.items[itemIdx].tag || rawText,
            multiline: false,
          };
        }
        if (field === 'custom-item-price' && itemIdx >= 0 && sec.items?.[itemIdx]) {
          return {
            kind: 'custom_section',
            sectionId,
            pageSlug,
            part: 'item_price',
            itemIndex: itemIdx,
            label: 'Card Price',
            value: sec.items[itemIdx].price || rawText,
            multiline: false,
          };
        }
      }
    }

    // FAQ explicit `[data-cuzmify-field="faq-question" | "faq-answer"]` hooks
    if (field === 'faq-question' || field === 'faq-answer') {
      const idxAttr =
        fieldEl.getAttribute('data-cuzmify-item-index') ??
        fieldEl.closest('[data-cuzmify-item-index]')?.getAttribute('data-cuzmify-item-index');
      const targetId =
        fieldEl.closest('[data-cuzmify-target-id]')?.getAttribute('data-cuzmify-target-id') || undefined;
      const faqs = bp.faqs || [];
      let itemIndex = idxAttr !== null && idxAttr !== undefined ? parseInt(idxAttr, 10) : -1;
      if ((Number.isNaN(itemIndex) || itemIndex < 0) && targetId) {
        itemIndex = faqs.findIndex((f) => f.id === targetId);
      }
      if (itemIndex >= 0 && faqs[itemIndex]) {
        const faqItem = faqs[itemIndex];
        return {
          kind: 'faq',
          faqId: faqItem.id || targetId,
          itemIndex,
          part: field === 'faq-question' ? 'question' : 'answer',
          label: field === 'faq-question' ? 'FAQ Question' : 'FAQ Answer',
          value: field === 'faq-question' ? faqItem.question : faqItem.answer,
          multiline: field === 'faq-answer',
        };
      }
    }

    // Testimonial explicit `[data-cuzmify-field="testimonial-quote" | "testimonial-client"]` hooks
    if (field === 'testimonial-quote' || field === 'testimonial-client') {
      const idxAttr =
        fieldEl.getAttribute('data-cuzmify-item-index') ??
        fieldEl.closest('[data-cuzmify-item-index]')?.getAttribute('data-cuzmify-item-index');
      const targetId =
        fieldEl.closest('[data-cuzmify-target-id]')?.getAttribute('data-cuzmify-target-id') || undefined;
      const list = bp.testimonials || [];
      let itemIndex = idxAttr !== null && idxAttr !== undefined ? parseInt(idxAttr, 10) : -1;
      if ((Number.isNaN(itemIndex) || itemIndex < 0) && targetId) {
        itemIndex = list.findIndex((t) => t.id === targetId);
      }
      if (itemIndex >= 0 && list[itemIndex]) {
        const tItem = list[itemIndex];
        return {
          kind: 'testimonial',
          testimonialId: tItem.id || targetId,
          itemIndex,
          part: field === 'testimonial-quote' ? 'quote' : 'clientName',
          label: field === 'testimonial-quote' ? 'Testimonial Quote' : 'Client Name',
          value: field === 'testimonial-quote' ? tItem.quote : tItem.clientName,
          multiline: field === 'testimonial-quote',
        };
      }
    }

    const serviceContainer = fieldEl.closest('[data-cuzmify-target-id]') as HTMLElement | null;
    const serviceId = serviceContainer?.getAttribute('data-cuzmify-target-id') || '';

    if (serviceId) {
      const srv = bp.modules.services.items.find((s) => s.id === serviceId);
      if (srv) {
        if (field === 'service-name') {
          return {
            kind: 'service',
            serviceId,
            field: 'name',
            label: 'Service Title',
            value: srv.name,
            multiline: false,
          };
        }
        if (field === 'service-description') {
          return {
            kind: 'service',
            serviceId,
            field: 'description',
            label: `${srv.name} Description`,
            value: srv.description || '',
            multiline: true,
          };
        }
        if (field === 'service-price') {
          return {
            kind: 'service_price',
            serviceId,
            label: `${srv.name} Price (0 = Quote)`,
            value: srv.price > 0 ? String(srv.price) : '0',
            multiline: false,
          };
        }
      }

      const prd = (bp.modules?.products?.items || []).find((p) => p.id === serviceId);
      if (prd) {
        if (field === 'product-name') {
          return {
            kind: 'product',
            productId: prd.id,
            field: 'name',
            label: 'Product Name',
            value: prd.name,
            multiline: false,
          };
        }
        if (field === 'product-description') {
          return {
            kind: 'product',
            productId: prd.id,
            field: 'description',
            label: `${prd.name} Description`,
            value: prd.description || '',
            multiline: true,
          };
        }
        if (field === 'product-price') {
          return {
            kind: 'product_price',
            productId: prd.id,
            label: `${prd.name} Price`,
            value: String(prd.price || 0),
            multiline: false,
          };
        }
      }
    }

    const copyMeta = COPY_FIELD_META[field];
    if (copyMeta) {
      const existing = bp.customCopy?.[copyMeta.key];
      const cleanFallback = copyMeta.stripArrow ? rawText.replace(/\s*→\s*$/, '').trim() : rawText;
      return {
        kind: 'copy',
        key: copyMeta.key,
        label: copyMeta.label,
        value: existing !== undefined && existing !== '' ? String(existing) : cleanFallback,
        multiline: copyMeta.multiline,
      };
    }
  }

  const editableEl = findEditableMobileTextElement(el, point);
  if (!editableEl) return null;
  const tappedText = readNodeVisibleText(editableEl);
  if (!tappedText) return null;

  // 2. AI-injected slot text (e.g. services_below, hero_below, footer, top_bar, etc.)
  const slotContainer = editableEl.closest('[data-cuzmify-slot]') as HTMLElement | null;
  if (slotContainer) {
    const slot = (slotContainer.getAttribute('data-cuzmify-slot') || 'footer') as BlueprintSlotId;
    const domTpl = slotContainer.closest('[data-cuzmify-template]')?.getAttribute('data-cuzmify-template');
    const resolvedSlot = resolveRenderedSlotHtml(bp, slot, domTpl, activeTemplateId);
    if (resolvedSlot) {
      const occurrenceIndex = getTextOccurrenceIndex(slotContainer, editableEl);
      return {
        kind: 'slot_text',
        slot,
        templateId: resolvedSlot.resolvedTemplateId,
        originalText: tappedText,
        occurrenceIndex,
        label: formatSlotLabel(slot),
        value: tappedText,
        multiline: tappedText.length > 60 || editableEl.tagName === 'P',
      };
    }
  }

  // 3. Fallback text matching for legacy FAQ / Testimonial / Custom-HTML sections
  const faqSecEl = editableEl.closest('section[data-cuzmify-type="faq"]') as HTMLElement | null;
  if (faqSecEl && Array.isArray(bp.faqs)) {
    for (let i = 0; i < bp.faqs.length; i++) {
      if (normalizeInlineText(bp.faqs[i].question || '') === tappedText) {
        return {
          kind: 'faq',
          faqId: bp.faqs[i].id,
          itemIndex: i,
          part: 'question',
          label: 'FAQ Question',
          value: bp.faqs[i].question,
          multiline: false,
        };
      }
      if (normalizeInlineText(bp.faqs[i].answer || '') === tappedText) {
        return {
          kind: 'faq',
          faqId: bp.faqs[i].id,
          itemIndex: i,
          part: 'answer',
          label: 'FAQ Answer',
          value: bp.faqs[i].answer,
          multiline: true,
        };
      }
    }
  }

  // 2b. Bespoke AI Hero text (`section[data-cuzmify-bespoke-hero="true"]`)
  const bespokeHeroEl = editableEl.closest('section[data-cuzmify-bespoke-hero="true"]') as HTMLElement | null;
  if (bespokeHeroEl && bp.bespokeHero?.html) {
    return {
      kind: 'bespoke_hero',
      originalText: tappedText,
      occurrenceIndex: getTextOccurrenceIndex(bespokeHeroEl, editableEl),
      label: `${bp.bespokeHero.title || 'Bespoke Hero'} Text`,
      value: tappedText,
      multiline: tappedText.length > 60 || editableEl.tagName === 'P',
    };
  }

  // 3. Structured, bespoke, or custom-HTML section in bp.customSections OR bp.pages[].sections
  const customSecEl = editableEl.closest('section[data-cuzmify-type="custom-section"]') as HTMLElement | null;
  if (customSecEl) {
    const sectionId =
      customSecEl.getAttribute('data-cuzmify-section-id') || customSecEl.getAttribute('id') || '';
    const pageSlug = customSecEl.getAttribute('data-cuzmify-page-slug') || undefined;
    const sec = findCustomSectionInBlueprint(bp, sectionId, pageSlug);
    if (sec) {
      if ((sec.layout === 'custom_html' || sec.layout === 'bespoke') && sec.html) {
        return {
          kind: 'custom_section',
          sectionId,
          pageSlug,
          part: 'html_text',
          originalText: tappedText,
          occurrenceIndex: getTextOccurrenceIndex(customSecEl, editableEl),
          label: `${sec.title || 'Custom Section'} Text`,
          value: tappedText,
          multiline: tappedText.length > 60 || editableEl.tagName === 'P',
        };
      }
      if (sec.title && normalizeInlineText(sec.title) === tappedText) {
        return {
          kind: 'custom_section',
          sectionId,
          pageSlug,
          part: 'title',
          label: 'Section Heading',
          value: sec.title,
          multiline: false,
        };
      }
      if (sec.eyebrow && normalizeInlineText(sec.eyebrow) === tappedText) {
        return {
          kind: 'custom_section',
          sectionId,
          pageSlug,
          part: 'eyebrow',
          label: 'Section Eyebrow',
          value: sec.eyebrow,
          multiline: false,
        };
      }
      if (sec.subtitle && normalizeInlineText(sec.subtitle) === tappedText) {
        return {
          kind: 'custom_section',
          sectionId,
          pageSlug,
          part: 'subtitle',
          label: 'Section Subtitle',
          value: sec.subtitle,
          multiline: true,
        };
      }
      if (sec.body && normalizeInlineText(sec.body) === tappedText) {
        return {
          kind: 'custom_section',
          sectionId,
          pageSlug,
          part: 'body',
          label: 'Section Story / Body',
          value: sec.body,
          multiline: true,
        };
      }
      const strippedArrow = tappedText.replace(/\s*→\s*$/, '').trim();
      if (sec.ctaText && normalizeInlineText(sec.ctaText) === strippedArrow) {
        return {
          kind: 'custom_section',
          sectionId,
          pageSlug,
          part: 'ctaText',
          label: 'Button Label',
          value: sec.ctaText,
          multiline: false,
        };
      }
      const items = sec.items || [];
      const strippedCheck = tappedText.replace(/^✓\s*/, '').trim();
      const strippedDash = tappedText.replace(/^—\s*/, '').trim();
      for (let i = 0; i < items.length; i++) {
        if (items[i].label && normalizeInlineText(items[i].label) === strippedCheck) {
          return {
            kind: 'custom_section',
            sectionId,
            pageSlug,
            part: 'item_label',
            itemIndex: i,
            label: 'Item Title',
            value: items[i].label,
            multiline: false,
          };
        }
        if (
          items[i].detail &&
          (normalizeInlineText(items[i].detail || '') === tappedText ||
            normalizeInlineText(items[i].detail || '') === strippedDash)
        ) {
          return {
            kind: 'custom_section',
            sectionId,
            pageSlug,
            part: 'item_detail',
            itemIndex: i,
            label: 'Item Detail',
            value: items[i].detail || '',
            multiline: true,
          };
        }
      }
    }
  }

  return null;
}

/**
 * Resolves BOTH the exact DOM element to turn editable AND its semantic blueprint target in one pass,
 * ensuring Desktop `ReactBlockCanvas` and Mobile `MobilePreviewPane` never edit a wrapper card instead of the text leaf.
 */
export function resolveEditableTextAction(
  el: HTMLElement | null,
  bp: BusinessBlueprint,
  activeTemplateId?: string,
  point?: { clientX: number; clientY: number }
): { targetEl: HTMLElement; target: MobileTextTarget } | null {
  if (!el) return null;
  const targetEl = findEditableMobileTextElement(el, point) || el;
  const target = resolveMobileTextTarget(targetEl, bp, activeTemplateId, point);
  if (!target) return null;
  return { targetEl, target };
}

/**
 * Writes an inline text edit back into a cloned BusinessBlueprint.
 * Returns `changed: false` if an HTML fragment replacement could not locate the target text.
 */
export function applyMobileTextEdit(
  inputBp: BusinessBlueprint,
  target: MobileTextTarget,
  nextRawValue: string
): { blueprint: BusinessBlueprint; summary: string; changed: boolean } {
  const bp: BusinessBlueprint = JSON.parse(JSON.stringify(inputBp));
  const trimmed = nextRawValue.trim();

  if (target.kind === 'profile') {
    if (trimmed) {
      if (target.key === 'email') {
        bp.profile = { ...bp.profile, email: trimmed.slice(0, 120) };
      } else {
        bp.profile = { ...bp.profile, name: trimmed.slice(0, 80) };
      }
    }
    bp.updatedAt = new Date().toISOString();
    return { blueprint: bp, summary: `Updated ${target.label}`, changed: Boolean(trimmed) };
  }

  if (target.kind === 'service') {
    bp.modules.services.items = bp.modules.services.items.map((srv) =>
      srv.id === target.serviceId
        ? {
            ...srv,
            [target.field]: trimmed.slice(0, target.field === 'name' ? 80 : 220),
          }
        : srv
    );
    bp.updatedAt = new Date().toISOString();
    return { blueprint: bp, summary: `Updated ${target.label}`, changed: true };
  }

  if (target.kind === 'service_price') {
    const parsed = parseFloat(trimmed.replace(/[^\d.]/g, ''));
    const numericPrice = !Number.isNaN(parsed) && parsed > 0 ? parsed : 0;
    bp.modules.services.items = bp.modules.services.items.map((srv) => {
      if (srv.id !== target.serviceId) return srv;
      const nextMode = numericPrice <= 0 ? 'quote' : srv.priceMode === 'quote' || !srv.priceMode ? 'fixed' : srv.priceMode;
      return { ...srv, price: numericPrice, priceMode: nextMode };
    });
    bp.updatedAt = new Date().toISOString();
    return { blueprint: bp, summary: `Updated ${target.label}`, changed: true };
  }

  if (target.kind === 'product') {
    bp.modules.products.items = (bp.modules.products.items || []).map((prd) =>
      prd.id === target.productId
        ? {
            ...prd,
            [target.field]: trimmed.slice(0, target.field === 'name' ? 80 : 240),
          }
        : prd
    );
    bp.updatedAt = new Date().toISOString();
    return { blueprint: bp, summary: `Updated ${target.label}`, changed: true };
  }

  if (target.kind === 'product_price') {
    const parsed = parseFloat(trimmed.replace(/[^\d.]/g, ''));
    const numericPrice = !Number.isNaN(parsed) && parsed >= 0 ? parsed : 0;
    bp.modules.products.items = (bp.modules.products.items || []).map((prd) =>
      prd.id === target.productId ? { ...prd, price: numericPrice } : prd
    );
    bp.updatedAt = new Date().toISOString();
    return { blueprint: bp, summary: `Updated ${target.label}`, changed: true };
  }

  if (target.kind === 'slot_text') {
    const resolvedSlot = resolveRenderedSlotHtml(bp, target.slot, target.templateId, bp.templateId);
    const activeTpl = target.templateId || resolvedSlot?.resolvedTemplateId || resolveTemplateEngineId(bp.templateId);
    const currentHtml =
      bp.templateInjections?.[activeTpl]?.[target.slot] ??
      resolvedSlot?.html ??
      bp.injections?.[target.slot] ??
      '';
    let didReplace = false;
    if (currentHtml && trimmed) {
      const { html: updatedHtml, replaced } = replaceTextInHtmlFragment(
        currentHtml,
        target.originalText,
        trimmed.slice(0, 520),
        target.occurrenceIndex
      );
      if (replaced) {
        didReplace = true;
        const prevTplInj = bp.templateInjections?.[activeTpl] || {};
        bp.templateInjections = {
          ...(bp.templateInjections || {}),
          [activeTpl]: {
            ...prevTplInj,
            [target.slot]: updatedHtml,
          },
        };
        if (bp.injections?.[target.slot] !== undefined && (!bp.templateInjections || activeTpl === resolveTemplateEngineId(bp.templateId))) {
          bp.injections = {
            ...bp.injections,
            [target.slot]: updatedHtml,
          };
        }
      }
    }
    if (didReplace) {
      bp.updatedAt = new Date().toISOString();
    }
    return { blueprint: bp, summary: `Updated ${target.label}`, changed: didReplace };
  }

  if (target.kind === 'faq') {
    bp.faqs = (bp.faqs || []).map((item, idx) => {
      const isMatch = target.faqId ? item.id === target.faqId || idx === target.itemIndex : idx === target.itemIndex;
      if (!isMatch) return item;
      return {
        ...item,
        [target.part]: trimmed.slice(0, target.part === 'question' ? 180 : 600),
      };
    });
    bp.updatedAt = new Date().toISOString();
    return { blueprint: bp, summary: `Updated ${target.label}`, changed: true };
  }

  if (target.kind === 'testimonial') {
    bp.testimonials = (bp.testimonials || []).map((item, idx) => {
      const isMatch = target.testimonialId
        ? item.id === target.testimonialId || idx === target.itemIndex
        : idx === target.itemIndex;
      if (!isMatch) return item;
      const cleanVal =
        target.part === 'quote'
          ? trimmed.replace(/^[“"]+|[”"]+$/g, '').slice(0, 420)
          : trimmed.replace(/^—\s*/, '').slice(0, 90);
      return {
        ...item,
        [target.part]: cleanVal,
      };
    });
    bp.updatedAt = new Date().toISOString();
    return { blueprint: bp, summary: `Updated ${target.label}`, changed: true };
  }

  if (target.kind === 'bespoke_hero') {
    if (!bp.bespokeHero?.html || !trimmed) {
      return { blueprint: bp, summary: `Updated ${target.label}`, changed: false };
    }
    const nextVal = trimmed.slice(0, 520);
    let patch = replaceTextInHtmlFragment(
      bp.bespokeHero.html,
      target.originalText,
      nextVal,
      target.occurrenceIndex || 0
    );
    if (!patch.replaced && /\{\{\s*(?:business_name|business_city)\s*\}\}/i.test(bp.bespokeHero.html)) {
      const cityLine = [bp.profile?.city, bp.profile?.country].filter(Boolean).join(', ');
      const withTextTokensExpanded = bp.bespokeHero.html
        .replace(/\{\{\s*business_name\s*\}\}/gi, bp.profile?.name?.trim() || 'Studio')
        .replace(/\{\{\s*business_city\s*\}\}/gi, cityLine);
      patch = replaceTextInHtmlFragment(
        withTextTokensExpanded,
        target.originalText,
        nextVal,
        target.occurrenceIndex || 0
      );
    }
    if (patch.replaced) {
      bp.bespokeHero = { ...bp.bespokeHero, html: patch.html };
      bp.updatedAt = new Date().toISOString();
    }
    return { blueprint: bp, summary: `Updated ${target.label}`, changed: patch.replaced };
  }

  if (target.kind === 'subpage') {
    bp.pages = (bp.pages || []).map((pg) => {
      if (pg.slug.toLowerCase() !== target.pageSlug.toLowerCase()) return pg;
      if (target.part === 'eyebrow') return { ...pg, eyebrow: trimmed.slice(0, 60) };
      if (target.part === 'title') return { ...pg, title: trimmed.slice(0, 120) };
      return { ...pg, subtitle: trimmed.slice(0, 320) };
    });
    bp.updatedAt = new Date().toISOString();
    return { blueprint: bp, summary: `Updated ${target.label}`, changed: true };
  }

  if (target.kind === 'custom_section') {
    let htmlReplaced = true;
    const updateSec = (
      sec: NonNullable<BusinessBlueprint['customSections']>[number]
    ): NonNullable<BusinessBlueprint['customSections']>[number] => {
      if (sec.id !== target.sectionId) return sec;
      if (target.part === 'html_text' && sec.html && target.originalText) {
        const nextVal = trimmed.slice(0, 520);
        let patch = replaceTextInHtmlFragment(
          sec.html,
          target.originalText,
          nextVal,
          target.occurrenceIndex || 0
        );
        if (!patch.replaced && /\{\{\s*(?:business_name|business_city)\s*\}\}/i.test(sec.html)) {
          const cityLine = [bp.profile?.city, bp.profile?.country].filter(Boolean).join(', ');
          const withTextTokensExpanded = sec.html
            .replace(/\{\{\s*business_name\s*\}\}/gi, bp.profile?.name?.trim() || 'Studio')
            .replace(/\{\{\s*business_city\s*\}\}/gi, cityLine);
          patch = replaceTextInHtmlFragment(
            withTextTokensExpanded,
            target.originalText,
            nextVal,
            target.occurrenceIndex || 0
          );
        }
        htmlReplaced = patch.replaced;
        return patch.replaced ? { ...sec, html: patch.html } : sec;
      }
      if (target.part === 'title') return { ...sec, title: trimmed.slice(0, 120) };
      if (target.part === 'eyebrow') return { ...sec, eyebrow: trimmed.slice(0, 60) };
      if (target.part === 'subtitle') return { ...sec, subtitle: trimmed.slice(0, 320) };
      if (target.part === 'body') return { ...sec, body: trimmed.slice(0, 2000) };
      if (target.part === 'ctaText') return { ...sec, ctaText: trimmed.slice(0, 60) };
      if (target.part === 'item_label' && typeof target.itemIndex === 'number' && Array.isArray(sec.items)) {
        const nextItems = sec.items.map((it, idx) =>
          idx === target.itemIndex ? { ...it, label: trimmed.slice(0, 90) } : it
        );
        return { ...sec, items: nextItems };
      }
      if (target.part === 'item_detail' && typeof target.itemIndex === 'number' && Array.isArray(sec.items)) {
        const nextItems = sec.items.map((it, idx) =>
          idx === target.itemIndex ? { ...it, detail: trimmed.replace(/^—\s*/, '').slice(0, 260) } : it
        );
        return { ...sec, items: nextItems };
      }
      if (target.part === 'item_tag' && typeof target.itemIndex === 'number' && Array.isArray(sec.items)) {
        const nextItems = sec.items.map((it, idx) =>
          idx === target.itemIndex ? { ...it, tag: trimmed.slice(0, 40) } : it
        );
        return { ...sec, items: nextItems };
      }
      if (target.part === 'item_price' && typeof target.itemIndex === 'number' && Array.isArray(sec.items)) {
        const nextItems = sec.items.map((it, idx) =>
          idx === target.itemIndex ? { ...it, price: trimmed.slice(0, 40) } : it
        );
        return { ...sec, items: nextItems };
      }
      return sec;
    };

    let updatedInSubPage = false;
    if (Array.isArray(bp.pages) && bp.pages.length > 0) {
      bp.pages = bp.pages.map((pg) => {
        if (target.pageSlug && pg.slug.toLowerCase() !== target.pageSlug.toLowerCase()) return pg;
        const hasMatch = (pg.sections || []).some((s) => s.id === target.sectionId);
        if (!hasMatch) return pg;
        updatedInSubPage = true;
        return {
          ...pg,
          sections: (pg.sections || []).map(updateSec),
        };
      });
    }

    if (!updatedInSubPage) {
      bp.customSections = (bp.customSections || []).map(updateSec);
    }

    if (htmlReplaced) {
      bp.updatedAt = new Date().toISOString();
    }
    return { blueprint: bp, summary: `Updated ${target.label}`, changed: htmlReplaced };
  }

  bp.customCopy = {
    ...(bp.customCopy || {}),
    [target.key]: trimmed.slice(0, 260),
  };
  bp.updatedAt = new Date().toISOString();
  return { blueprint: bp, summary: `Updated ${target.label}`, changed: true };
}
