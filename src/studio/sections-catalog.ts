/**
 * UNIFIED STUDIO SECTIONS CATALOG & CANONICAL FLOW BUILDER
 *
 * Single source of truth shared identically by Desktop Studio (`LeftPanel.tsx`),
 * Mobile Studio (`MobileSectionsSheet.tsx`), and `EditorService.ts` so Desktop & Mobile
 * always display the exact same page sections, section count, custom section titles,
 * and `+ Insert Section` blocks.
 */

import type { BlueprintSlotId, BusinessBlueprint } from '@/core/blueprint-schema';
import {
  getActiveSlotInjections,
  resolveBlueprintLogoUrl,
  resolveBlueprintSocialMap,
  resolveTemplateEngineId,
} from '@/core/template-engines';

export const CANONICAL_BODY_ORDER = [
  'hero',
  'services',
  'products',
  'portfolio',
  'custom',
  'testimonials',
  'faq',
  'booking',
] as const;

export interface CanonicalSectionItem {
  /** Stable unique identifier (e.g. 'navbar', 'hero', 'custom:sec-123', 'slot:services_below', 'footer') */
  key: string;
  /** Blueprint section key used for sectionVisibility & sectionOrder */
  sectionKey: string;
  /** Specific custom section ID when sectionKey === 'custom' */
  customSectionId?: string;
  /** Specific slot ID when sectionKey === 'slot' (e.g. 'services_below', 'hero_below', 'top_bar') */
  slotId?: BlueprintSlotId;
  /** DOM id / selector hint for focusing on Desktop canvas */
  domId?: string;
  /** Human-friendly label shown identically on Desktop & Mobile */
  label: string;
  /** Compact category badge */
  badge: string;
  /** True for reorderable body sections (navbar, footer & anchored slots stay pinned) */
  reorderable: boolean;
}

export interface InsertableSectionDef {
  id: string;
  sectionKey: string;
  customLayout?: NonNullable<BusinessBlueprint['customSections']>[number]['layout'];
  label: string;
  desc: string;
  iconName:
    | 'navbar'
    | 'hero'
    | 'gallery'
    | 'services'
    | 'booking'
    | 'testimonials'
    | 'faq'
    | 'products'
    | 'social'
    | 'stats'
    | 'tabs'
    | 'compare'
    | 'countdown'
    | 'cta'
    | 'footer';
  tone: 'slate' | 'sky' | 'amber' | 'emerald' | 'indigo' | 'teal' | 'rose';
}

export const CANONICAL_INSERT_BLOCKS: InsertableSectionDef[] = [
  {
    id: 'cuzmify-navbar',
    sectionKey: 'navbar',
    label: 'Navigation Bar',
    desc: 'Sticky top header with logo & CTA',
    iconName: 'navbar',
    tone: 'slate',
  },
  {
    id: 'cuzmify-hero',
    sectionKey: 'hero',
    label: 'Hero Banner',
    desc: 'Headline, cover photo & booking button',
    iconName: 'hero',
    tone: 'slate',
  },
  {
    id: 'cuzmify-gallery',
    sectionKey: 'portfolio',
    label: 'Portfolio Gallery',
    desc: 'Client work, Reels & IG showcase',
    iconName: 'gallery',
    tone: 'sky',
  },
  {
    id: 'cuzmify-services',
    sectionKey: 'services',
    label: 'Services & Rates',
    desc: 'Bookable packages with pricing',
    iconName: 'services',
    tone: 'amber',
  },
  {
    id: 'cuzmify-booking',
    sectionKey: 'booking',
    label: 'WhatsApp Booking',
    desc: 'Direct enquiry form to WhatsApp',
    iconName: 'booking',
    tone: 'emerald',
  },
  {
    id: 'cuzmify-testimonials',
    sectionKey: 'testimonials',
    label: 'Client Reviews',
    desc: 'Quotes & client social proof',
    iconName: 'testimonials',
    tone: 'amber',
  },
  {
    id: 'cuzmify-faq',
    sectionKey: 'faq',
    label: 'FAQ Accordion',
    desc: 'Collapsible Q&A with arrows',
    iconName: 'faq',
    tone: 'emerald',
  },
  {
    id: 'cuzmify-products',
    sectionKey: 'products',
    label: 'Products & Shop',
    desc: 'Featured items + WhatsApp order',
    iconName: 'products',
    tone: 'indigo',
  },
  {
    id: 'cuzmify-social-bar',
    sectionKey: 'custom',
    customLayout: 'social_bar',
    label: 'Social Links Bar',
    desc: 'Official brand social buttons',
    iconName: 'social',
    tone: 'indigo',
  },
  {
    id: 'cuzmify-stats-strip',
    sectionKey: 'custom',
    customLayout: 'stats_strip',
    label: 'Stats & Trust Bar',
    desc: 'Key numbers & achievements',
    iconName: 'stats',
    tone: 'teal',
  },
  {
    id: 'cuzmify-tabs',
    sectionKey: 'custom',
    customLayout: 'tabs',
    label: 'Interactive Tabs',
    desc: 'Switchable info & policy tabs',
    iconName: 'tabs',
    tone: 'sky',
  },
  {
    id: 'cuzmify-before-after',
    sectionKey: 'custom',
    customLayout: 'before_after',
    label: 'Before & After',
    desc: 'Draggable photo comparison slider',
    iconName: 'compare',
    tone: 'rose',
  },
  {
    id: 'cuzmify-countdown',
    sectionKey: 'custom',
    customLayout: 'countdown_banner',
    label: 'Countdown Banner',
    desc: 'Live ticking promo / booking timer',
    iconName: 'countdown',
    tone: 'amber',
  },
  {
    id: 'cuzmify-split-feature',
    sectionKey: 'custom',
    customLayout: 'split_feature',
    label: 'About / Story Split',
    desc: 'Photo + narrative story, bullets & CTA',
    iconName: 'hero',
    tone: 'sky',
  },
  {
    id: 'cuzmify-media-embed',
    sectionKey: 'custom',
    customLayout: 'media_embed',
    label: 'Video / Map Embed',
    desc: 'YouTube, Vimeo, Reel or Google Map',
    iconName: 'gallery',
    tone: 'teal',
  },
  {
    id: 'cuzmify-process-steps',
    sectionKey: 'custom',
    customLayout: 'process_steps',
    label: 'How It Works Steps',
    desc: 'Numbered 01–03 booking workflow',
    iconName: 'stats',
    tone: 'indigo',
  },
  {
    id: 'cuzmify-ticker-strip',
    sectionKey: 'custom',
    customLayout: 'ticker_strip',
    label: 'Cinema Ribbon Strip',
    desc: 'Editorial specialty tagline bar',
    iconName: 'cta',
    tone: 'amber',
  },
  {
    id: 'cuzmify-cta',
    sectionKey: 'custom',
    customLayout: 'banner_cta',
    label: 'Closing CTA',
    desc: 'Bottom action & booking banner',
    iconName: 'cta',
    tone: 'teal',
  },
  {
    id: 'cuzmify-footer',
    sectionKey: 'footer',
    label: 'Footer',
    desc: 'Brand details, email & social icons',
    iconName: 'footer',
    tone: 'slate',
  },
];

const BUILTIN_META: Record<string, { label: string; badge: string; domId: string }> = {
  hero: { label: 'Hero Banner', badge: 'Hero', domId: 'hero' },
  services: { label: 'Services & Rates', badge: 'Booking', domId: 'services' },
  products: { label: 'Products & Shop', badge: 'Store', domId: 'products' },
  portfolio: { label: 'Portfolio Gallery', badge: 'Media', domId: 'portfolio' },
  testimonials: { label: 'Client Reviews', badge: 'Proof', domId: 'testimonials' },
  faq: { label: 'FAQ Accordion', badge: 'Help', domId: 'faq' },
  booking: { label: 'WhatsApp Booking', badge: 'Lead', domId: 'booking' },
};

const SLOT_SECTION_FALLBACK_LABELS: Partial<Record<BlueprintSlotId, string>> = {
  top_bar: 'Top Announcement Bar',
  hero_above: 'Above Hero Block',
  hero_below: 'Below Hero Block',
  services_above: 'Above Services Block',
  services_below: 'After Services Block',
  booking_above: 'Above Booking Block',
  booking_below: 'Below Booking Block',
};

const SECTION_ANCHORED_SLOTS: Record<string, [BlueprintSlotId, BlueprintSlotId]> = {
  hero: ['hero_above', 'hero_below'],
  services: ['services_above', 'services_below'],
  booking: ['booking_above', 'booking_below'],
};

/** Derives a clean, readable label for an AI-injected slot section from its first heading/text. */
export function buildSlotSectionLabel(slotId: BlueprintSlotId, rawHtml?: string): string {
  const fallback = SLOT_SECTION_FALLBACK_LABELS[slotId] || `${slotId.replace(/_/g, ' ')} Block`;
  if (!rawHtml) return fallback;
  const headingMatch = rawHtml.match(/<(?:h[1-4]|b|strong)\b[^>]*>([\s\S]*?)<\/(?:h[1-4]|b|strong)>/i);
  const candidate = (headingMatch?.[1] || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{\{[^}]+\}\}/g, '')
    .replace(/&(?:amp|mdash|ndash|nbsp|quot|#39);/gi, (ent) => {
      const e = ent.toLowerCase();
      if (e === '&amp;') return '&';
      if (e === '&mdash;') return '—';
      if (e === '&ndash;') return '–';
      return ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();
  if (candidate && candidate.length >= 2 && candidate.length <= 36) {
    return candidate;
  }
  return fallback;
}

/**
 * Mirrors `renderTemplateEngine()` & `BlueprintSiteRenderer` visibility & ordering rules 1-to-1 so Desktop
 * and Mobile Page Sections always show the exact same sections, custom blocks, and active slot blocks.
 */
export function buildCanonicalPageSections(bp: BusinessBlueprint | null | undefined): CanonicalSectionItem[] {
  if (!bp) return [];
  const tplId = resolveTemplateEngineId(bp.templateId);
  const vis = bp.sectionVisibility || {};
  const activeInj = getActiveSlotInjections(tplId, bp);
  const result: CanonicalSectionItem[] = [];

  const pushSlotIfPresent = (slotId: BlueprintSlotId, badge = 'Block') => {
    const html = activeInj?.[slotId];
    if (typeof html !== 'string' || !html.trim()) return;
    result.push({
      key: `slot:${slotId}`,
      sectionKey: 'slot',
      slotId,
      domId: `slot:${slotId}`,
      label: buildSlotSectionLabel(slotId, html),
      badge,
      reorderable: false,
    });
  };

  // 0. Optional Top Announcement Bar slot
  pushSlotIfPresent('top_bar', 'Banner');

  // 1. Top pinned Navbar
  if (vis.navbar !== false) {
    result.push({
      key: 'navbar',
      sectionKey: 'navbar',
      domId: 'navbar',
      label: 'Navigation Bar',
      badge: 'Top',
      reorderable: false,
    });
  }

  // 2. Ordered body sections
  const rawOrder =
    bp.templateDesignOverrides?.[tplId]?.sectionOrder ||
    bp.designOverrides?.sectionOrder ||
    [...CANONICAL_BODY_ORDER];

  const seen = new Set<string>();
  const normalizedOrder: string[] = [];
  for (const key of [...rawOrder, ...CANONICAL_BODY_ORDER]) {
    const k = String(key || '').trim().toLowerCase();
    if (!k || seen.has(k) || !(CANONICAL_BODY_ORDER as readonly string[]).includes(k)) continue;
    seen.add(k);
    normalizedOrder.push(k);
  }

  for (const key of normalizedOrder) {
    if (vis[key] === false) continue;

    if (key === 'custom') {
      const customList = (bp.customSections || []).filter((s) => Boolean(s?.title?.trim() || s?.html?.trim() || s?.body?.trim()));
      for (const sec of customList.slice(0, 12)) {
        result.push({
          key: `custom:${sec.id}`,
          sectionKey: 'custom',
          customSectionId: sec.id,
          domId: sec.id,
          label: sec.title?.trim() || 'Custom Section',
          badge:
            sec.layout === 'bespoke'
              ? 'Bespoke'
              : sec.layout === 'social_bar'
                ? 'Socials'
                : sec.layout === 'before_after'
                  ? 'Compare'
                  : sec.layout === 'process_steps'
                    ? 'Process'
                    : sec.layout === 'ticker_strip'
                      ? 'Ribbon'
                      : sec.layout === 'split_feature'
                        ? 'Story'
                        : sec.layout === 'media_embed'
                          ? 'Embed'
                          : 'Custom',
          reorderable: true,
        });
      }
      continue;
    }

    const slotPair = SECTION_ANCHORED_SLOTS[key];
    if (slotPair) pushSlotIfPresent(slotPair[0], 'Custom');

    const skipEmpty =
      (key === 'services' && (bp.modules?.services?.items?.length || 0) === 0) ||
      (key === 'products' && (bp.modules?.products?.items?.length || 0) === 0) ||
      (key === 'portfolio' && (bp.mediaVault?.length || 0) === 0) ||
      (key === 'testimonials' && (bp.testimonials?.length || 0) === 0) ||
      (key === 'faq' && (bp.faqs?.length || 0) === 0);

    if (!skipEmpty) {
      const meta = BUILTIN_META[key];
      if (meta) {
        const hasBespokeHero =
          key === 'hero' &&
          Boolean(bp.bespokeHero?.html?.trim()) &&
          (!bp.bespokeHero?.templateId || bp.bespokeHero.templateId === tplId);
        result.push({
          key,
          sectionKey: key,
          domId: meta.domId,
          label: hasBespokeHero ? bp.bespokeHero?.title?.trim() || 'Hero Banner' : meta.label,
          badge: hasBespokeHero ? 'Bespoke' : meta.badge,
          reorderable: true,
        });
      }
    }

    if (slotPair) pushSlotIfPresent(slotPair[1], 'Custom');
  }

  // 3. Bottom pinned Footer (matches applyTemplateSlotInjections footer visibility)
  if (vis.footer !== false) {
    const hasCustomFooter = Boolean(activeInj?.footer?.trim());
    const hasSocials = Object.keys(resolveBlueprintSocialMap(bp)).length > 0;
    const hasEmail = Boolean(bp.profile?.email?.trim());
    const hasLoc = Boolean(bp.profile?.city?.trim() || bp.profile?.country?.trim());
    const hasLogo = Boolean(resolveBlueprintLogoUrl(bp));
    if (hasCustomFooter || hasSocials || hasEmail || hasLoc || hasLogo) {
      result.push({
        key: 'footer',
        sectionKey: 'footer',
        domId: 'footer',
        label: 'Footer',
        badge: 'Bottom',
        reorderable: false,
      });
    }
  }

  return result;
}

/**
 * Returns true if the given insertable block is already active on the page
 * (works for both built-in sections and layout-typed custom primitive blocks).
 */
export function isInsertBlockActive(
  block: InsertableSectionDef,
  bp: BusinessBlueprint | null | undefined,
  activeSectionKeys?: Set<string>
): boolean {
  if (!bp) return false;
  if (block.customLayout) {
    if (bp.sectionVisibility?.custom === false) return false;
    return (bp.customSections || []).some((s) => s.layout === block.customLayout);
  }
  const keys = activeSectionKeys || new Set(buildCanonicalPageSections(bp).map((s) => s.sectionKey));
  return keys.has(block.sectionKey);
}
