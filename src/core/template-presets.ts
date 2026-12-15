import type {
  BlueprintSlotId,
  BusinessBlueprint,
  SavedCustomTemplatePreset,
  TemplateDesignOverrides,
} from './blueprint-schema';
import {
  resolveTemplateEngineId,
  type TemplateEngineId,
} from './template-engines';

export type TemplatePresetCategory =
  | 'all'
  | 'elegance'
  | 'girly_warm'
  | 'artistic_freedom'
  | 'tech_cinema'
  | 'minimal_corporate';

export interface TemplatePresetCategoryMeta {
  id: TemplatePresetCategory;
  label: string;
}

export const TEMPLATE_PRESET_CATEGORIES: TemplatePresetCategoryMeta[] = [
  { id: 'all', label: 'All (12)' },
  { id: 'elegance', label: 'Elegance & Luxury' },
  { id: 'girly_warm', label: 'Soft & Warm' },
  { id: 'artistic_freedom', label: 'Artistic & Freedom' },
  { id: 'tech_cinema', label: 'Techy & Cinema' },
  { id: 'minimal_corporate', label: 'Simplistic & Corporate' },
];

export interface TemplatePresetPreviewMeta {
  heroStyle:
    | 'split'
    | 'full_bleed'
    | 'centered'
    | 'asymmetric'
    | 'minimal_card'
    | 'poster'
    | 'split_bleed'
    | 'avatar_glass'
    | 'typo_poster'
    | 'editorial_cover';
  imageShape: 'arch' | 'rounded' | 'card';
  galleryStyle: 'grid' | 'bento' | 'staggered' | 'filmstrip';
  navStyle: 'classic' | 'centered' | 'floating_pill' | 'none';
  cardVisual: 'clean' | 'glass' | 'brutalist' | 'soft_pill' | 'framed' | 'corporate';
  pattern: 'none' | 'tech_grid' | 'dot_matrix' | 'silk_mesh' | 'editorial_lines' | 'wave_lines' | 'iso_grid';
  archetypeBadge: string;
  slideshow?: boolean;
  dark: boolean;
  serif: boolean;
  mono?: boolean;
}

export interface TemplatePreset {
  id: string;
  baseTemplateId: TemplateEngineId;
  name: string;
  shortName: string;
  vibe: string;
  tagline: string;
  category: Exclude<TemplatePresetCategory, 'all'>;
  recommendedNiches: string[];
  /** [background, surface, text, accent] */
  swatches: [string, string, string, string];
  previewMeta: TemplatePresetPreviewMeta;
  overrides: TemplateDesignOverrides;
}

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  {
    id: 'editorial-atelier',
    baseTemplateId: 'editorial-atelier',
    name: 'Editorial Atelier',
    shortName: 'Editorial Atelier',
    vibe: 'Elegance',
    tagline: 'Ivory editorial paper, arch portrait frame, hairline luxury columns & numbered menu.',
    category: 'elegance',
    recommendedNiches: ['beauty_makeup', 'design_fashion'],
    swatches: ['#FAF7F2', '#FFFFFF', '#1C1917', '#9A6B4C'],
    previewMeta: {
      heroStyle: 'split',
      imageShape: 'arch',
      galleryStyle: 'grid',
      navStyle: 'classic',
      cardVisual: 'framed',
      pattern: 'editorial_lines',
      archetypeBadge: 'Elegance',
      dark: false,
      serif: true,
    },
    overrides: {
      backgroundColor: '#FAF7F2',
      surfaceColor: '#FFFFFF',
      textColor: '#1C1917',
      accentColor: '#9A6B4C',
      fontMood: 'editorial_serif',
      fontScale: 'normal',
      buttonRadius: 'pill',
      navStyle: 'classic',
      heroLayout: 'split',
      heroImageShape: 'arch',
      heroTextAlign: 'left',
      heroSlideshow: false,
      servicesLayout: 'editorial_list',
      galleryLayout: 'grid',
      cardStyle: 'framed',
      backgroundPattern: 'editorial_lines',
      sectionTransition: 'flat',
      motionPreset: 'editorial',
      atmosphere: 'none',
      headlineStyle: 'solid',
      imageHoverZoom: true,
      sectionDividers: 'subtle',
    },
  },
  {
    id: 'blush-velvet',
    baseTemplateId: 'editorial-atelier',
    name: 'Blush Velvet',
    shortName: 'Blush Velvet',
    vibe: '50/50 Split Luxe',
    tagline: 'Headerless 50/50 edge-to-edge photo split, silky wave texture, circular socials & soft pill cards.',
    category: 'girly_warm',
    recommendedNiches: ['beauty_makeup', 'design_fashion'],
    swatches: ['#FDF5F7', '#FFFFFF', '#2D1720', '#C95B7A'],
    previewMeta: {
      heroStyle: 'split_bleed',
      imageShape: 'rounded',
      galleryStyle: 'staggered',
      navStyle: 'none',
      cardVisual: 'soft_pill',
      pattern: 'wave_lines',
      archetypeBadge: '50/50 Split',
      slideshow: true,
      dark: false,
      serif: true,
    },
    overrides: {
      backgroundColor: '#FDF5F7',
      surfaceColor: '#FFFFFF',
      textColor: '#2D1720',
      accentColor: '#C95B7A',
      fontMood: 'soft_luxe',
      fontScale: 'large',
      buttonRadius: 'pill',
      navStyle: 'none',
      heroLayout: 'split_bleed',
      heroImageShape: 'rounded',
      heroTextAlign: 'left',
      heroSlideshow: true,
      heroSlideshowIntervalSec: 5,
      servicesLayout: 'card_grid',
      galleryLayout: 'staggered',
      cardStyle: 'soft_pill',
      backgroundPattern: 'wave_lines',
      sectionTransition: 'curve',
      motionPreset: 'editorial',
      atmosphere: 'cinematic_glow',
      headlineStyle: 'solid',
      imageHoverZoom: true,
      sectionDividers: 'none',
    },
  },
  {
    id: 'midnight-pulse',
    baseTemplateId: 'noir-showcase',
    name: 'Midnight Pulse',
    shortName: 'Midnight Pulse',
    vibe: 'Techy Cyber',
    tagline: 'Space Grotesk + JetBrains Mono, glowing 36px tech grid, cyan status dot & diagonal flow.',
    category: 'tech_cinema',
    recommendedNiches: ['photography_media', 'general_services'],
    swatches: ['#060913', '#0F172A', '#F8FAFC', '#38BDF8'],
    previewMeta: {
      heroStyle: 'centered',
      imageShape: 'rounded',
      galleryStyle: 'bento',
      navStyle: 'floating_pill',
      cardVisual: 'glass',
      pattern: 'tech_grid',
      archetypeBadge: 'Techy',
      dark: true,
      serif: false,
      mono: true,
    },
    overrides: {
      backgroundColor: '#060913',
      surfaceColor: '#0F172A',
      textColor: '#F8FAFC',
      accentColor: '#38BDF8',
      fontMood: 'tech_mono',
      fontScale: 'large',
      buttonRadius: 'pill',
      navStyle: 'floating_pill',
      heroLayout: 'centered',
      heroImageShape: 'rounded',
      heroTextAlign: 'center',
      heroSlideshow: false,
      servicesLayout: 'card_grid',
      galleryLayout: 'bento',
      cardStyle: 'glass',
      backgroundPattern: 'tech_grid',
      sectionTransition: 'diagonal',
      motionPreset: 'cinematic',
      atmosphere: 'spotlight',
      headlineStyle: 'gradient',
      imageHoverZoom: true,
      sectionDividers: 'none',
    },
  },
  {
    id: 'artistic-studio',
    baseTemplateId: 'modern-studio',
    name: 'Artistic Studio',
    shortName: 'Artistic Studio',
    vibe: 'Typo Poster',
    tagline: 'Headerless kinetic typography canvas with radiating line strokes & bold brutalist offset cards.',
    category: 'artistic_freedom',
    recommendedNiches: ['design_fashion', 'photography_media'],
    swatches: ['#F6F6F4', '#FFFFFF', '#09090B', '#E5482B'],
    previewMeta: {
      heroStyle: 'typo_poster',
      imageShape: 'card',
      galleryStyle: 'bento',
      navStyle: 'none',
      cardVisual: 'brutalist',
      pattern: 'dot_matrix',
      archetypeBadge: 'Typo Poster',
      dark: false,
      serif: false,
    },
    overrides: {
      backgroundColor: '#F6F6F4',
      surfaceColor: '#FFFFFF',
      textColor: '#09090B',
      accentColor: '#E5482B',
      fontMood: 'artistic_grotesk',
      fontScale: 'large',
      buttonRadius: 'sharp',
      navStyle: 'none',
      heroLayout: 'typo_poster',
      heroImageShape: 'card',
      heroTextAlign: 'center',
      heroSlideshow: false,
      servicesLayout: 'card_grid',
      galleryLayout: 'bento',
      cardStyle: 'brutalist',
      backgroundPattern: 'dot_matrix',
      sectionTransition: 'flat',
      motionPreset: 'subtle',
      atmosphere: 'none',
      headlineStyle: 'solid',
      imageHoverZoom: true,
      sectionDividers: 'accent_hairline',
    },
  },
  {
    id: 'zen-minimal',
    baseTemplateId: 'noir-showcase',
    name: 'Zen Minimal',
    shortName: 'Zen Minimal',
    vibe: 'Glass Profile',
    tagline: 'Atmospheric blurred cover, circular avatar portrait, isometric mesh & frosted glass social dock.',
    category: 'minimal_corporate',
    recommendedNiches: ['events_planning', 'general_services', 'beauty_makeup'],
    swatches: ['#10151C', '#18212C', '#F8FAFC', '#38BDF8'],
    previewMeta: {
      heroStyle: 'avatar_glass',
      imageShape: 'rounded',
      galleryStyle: 'grid',
      navStyle: 'none',
      cardVisual: 'glass',
      pattern: 'iso_grid',
      archetypeBadge: 'Glass Card',
      dark: true,
      serif: false,
    },
    overrides: {
      backgroundColor: '#10151C',
      surfaceColor: '#18212C',
      textColor: '#F8FAFC',
      accentColor: '#38BDF8',
      fontMood: 'modern_sans',
      fontScale: 'normal',
      buttonRadius: 'pill',
      navStyle: 'none',
      heroLayout: 'avatar_glass',
      heroImageShape: 'circle',
      heroTextAlign: 'center',
      heroSlideshow: false,
      sectionSpacing: 'airy',
      servicesLayout: 'editorial_list',
      galleryLayout: 'grid',
      cardStyle: 'glass',
      backgroundPattern: 'iso_grid',
      sectionTransition: 'glow_blend',
      motionPreset: 'subtle',
      atmosphere: 'none',
      headlineStyle: 'solid',
      imageHoverZoom: true,
      sectionDividers: 'none',
    },
  },
  {
    id: 'obsidian-cinema',
    baseTemplateId: 'noir-showcase',
    name: 'Obsidian Cinema',
    shortName: 'Obsidian Cinema',
    vibe: 'Dark Cinema',
    tagline: 'Edge-to-edge auto-slideshow screening room, burnished gold & floating pill navbar.',
    category: 'tech_cinema',
    recommendedNiches: ['photography_media', 'events_planning'],
    swatches: ['#07070A', '#121218', '#F5F1E8', '#E2B354'],
    previewMeta: {
      heroStyle: 'full_bleed',
      imageShape: 'rounded',
      galleryStyle: 'staggered',
      navStyle: 'floating_pill',
      cardVisual: 'glass',
      pattern: 'none',
      archetypeBadge: 'Cinema',
      slideshow: true,
      dark: true,
      serif: false,
    },
    overrides: {
      backgroundColor: '#07070A',
      surfaceColor: '#121218',
      textColor: '#F5F1E8',
      accentColor: '#E2B354',
      fontMood: 'bold_display',
      fontScale: 'large',
      buttonRadius: 'pill',
      navStyle: 'floating_pill',
      heroLayout: 'full_bleed',
      heroImageShape: 'rounded',
      heroTextAlign: 'left',
      heroSlideshow: true,
      heroSlideshowIntervalSec: 4,
      servicesLayout: 'editorial_list',
      galleryLayout: 'staggered',
      cardStyle: 'glass',
      backgroundPattern: 'none',
      sectionTransition: 'glow_blend',
      motionPreset: 'cinematic',
      atmosphere: 'spotlight',
      headlineStyle: 'gradient',
      imageHoverZoom: true,
      sectionDividers: 'none',
    },
  },
  {
    id: 'executive-slate',
    baseTemplateId: 'modern-studio',
    name: 'Executive Slate',
    shortName: 'Executive Slate',
    vibe: 'Editorial Cover',
    tagline: 'Headerless full-bleed cover with bold left typography, monospace role line & corporate cards.',
    category: 'minimal_corporate',
    recommendedNiches: ['general_services', 'events_planning'],
    swatches: ['#F8FAFC', '#FFFFFF', '#0F172A', '#1E40AF'],
    previewMeta: {
      heroStyle: 'editorial_cover',
      imageShape: 'card',
      galleryStyle: 'grid',
      navStyle: 'none',
      cardVisual: 'corporate',
      pattern: 'none',
      archetypeBadge: 'Executive',
      dark: false,
      serif: true,
    },
    overrides: {
      backgroundColor: '#F8FAFC',
      surfaceColor: '#FFFFFF',
      textColor: '#0F172A',
      accentColor: '#1E40AF',
      fontMood: 'corporate_serif',
      fontScale: 'normal',
      buttonRadius: 'rounded',
      navStyle: 'none',
      heroLayout: 'editorial_cover',
      heroImageShape: 'card',
      heroTextAlign: 'left',
      heroSlideshow: false,
      servicesLayout: 'card_grid',
      servicesColumns: 2,
      galleryLayout: 'grid',
      cardStyle: 'corporate',
      backgroundPattern: 'none',
      sectionTransition: 'flat',
      motionPreset: 'subtle',
      atmosphere: 'none',
      headlineStyle: 'solid',
      imageHoverZoom: false,
      sectionDividers: 'subtle',
    },
  },
  {
    id: 'freedom-street',
    baseTemplateId: 'noir-showcase',
    name: 'Freedom Street',
    shortName: 'Freedom Street',
    vibe: 'Freedom Drop',
    tagline: 'Unfiltered dark poster display, acid-lime brutalist edges & products-first streetwear flow.',
    category: 'artistic_freedom',
    recommendedNiches: ['design_fashion', 'photography_media'],
    swatches: ['#0C0C0F', '#16161C', '#FAFAFA', '#BEF264'],
    previewMeta: {
      heroStyle: 'poster',
      imageShape: 'card',
      galleryStyle: 'bento',
      navStyle: 'classic',
      cardVisual: 'brutalist',
      pattern: 'dot_matrix',
      archetypeBadge: 'Freedom',
      dark: true,
      serif: false,
    },
    overrides: {
      backgroundColor: '#0C0C0F',
      surfaceColor: '#16161C',
      textColor: '#FAFAFA',
      accentColor: '#BEF264',
      fontMood: 'artistic_grotesk',
      fontScale: 'large',
      buttonRadius: 'sharp',
      navStyle: 'classic',
      heroLayout: 'poster',
      heroImageShape: 'card',
      heroTextAlign: 'left',
      heroSlideshow: false,
      servicesLayout: 'card_grid',
      productsColumns: 3,
      galleryLayout: 'bento',
      cardStyle: 'brutalist',
      backgroundPattern: 'dot_matrix',
      sectionTransition: 'diagonal',
      motionPreset: 'subtle',
      atmosphere: 'none',
      headlineStyle: 'solid',
      imageHoverZoom: true,
      sectionDividers: 'none',
      sectionOrder: ['hero', 'products', 'portfolio', 'services', 'custom', 'testimonials', 'faq', 'booking'],
    },
  },
  {
    id: 'emerald-luxe',
    baseTemplateId: 'noir-showcase',
    name: 'Emerald Luxe',
    shortName: 'Emerald Luxe',
    vibe: 'Heritage Luxury',
    tagline: 'Deep velvet emerald, champagne gold serif, gilded double-hairline frames & arch hero.',
    category: 'elegance',
    recommendedNiches: ['events_planning', 'design_fashion'],
    swatches: ['#061611', '#0D241C', '#F4F1EA', '#D6AF66'],
    previewMeta: {
      heroStyle: 'asymmetric',
      imageShape: 'arch',
      galleryStyle: 'bento',
      navStyle: 'centered',
      cardVisual: 'framed',
      pattern: 'editorial_lines',
      archetypeBadge: 'Heritage',
      dark: true,
      serif: true,
    },
    overrides: {
      backgroundColor: '#061611',
      surfaceColor: '#0D241C',
      textColor: '#F4F1EA',
      accentColor: '#D6AF66',
      fontMood: 'editorial_serif',
      fontScale: 'large',
      buttonRadius: 'pill',
      navStyle: 'centered',
      heroLayout: 'asymmetric',
      heroImageShape: 'arch',
      heroTextAlign: 'left',
      heroSlideshow: false,
      servicesLayout: 'card_grid',
      galleryLayout: 'bento',
      cardStyle: 'framed',
      backgroundPattern: 'editorial_lines',
      sectionTransition: 'wave',
      motionPreset: 'cinematic',
      atmosphere: 'cinematic_glow',
      headlineStyle: 'gradient',
      imageHoverZoom: true,
      sectionDividers: 'none',
    },
  },
  {
    id: 'sunset-bistro',
    baseTemplateId: 'editorial-atelier',
    name: 'Sunset Bistro',
    shortName: 'Sunset Bistro',
    vibe: 'Warm Artisan',
    tagline: 'Full-bleed dish & event slideshow, dotted-leader restaurant menu & swipeable filmstrip.',
    category: 'girly_warm',
    recommendedNiches: ['catering_cakes', 'events_planning'],
    swatches: ['#FAF2E6', '#FFFDF9', '#241711', '#C2410C'],
    previewMeta: {
      heroStyle: 'full_bleed',
      imageShape: 'rounded',
      galleryStyle: 'filmstrip',
      navStyle: 'floating_pill',
      cardVisual: 'soft_pill',
      pattern: 'silk_mesh',
      archetypeBadge: 'Hospitality',
      slideshow: true,
      dark: false,
      serif: true,
    },
    overrides: {
      backgroundColor: '#FAF2E6',
      surfaceColor: '#FFFDF9',
      textColor: '#241711',
      accentColor: '#C2410C',
      fontMood: 'soft_luxe',
      fontScale: 'large',
      buttonRadius: 'rounded',
      navStyle: 'floating_pill',
      heroLayout: 'full_bleed',
      heroImageShape: 'rounded',
      heroTextAlign: 'left',
      heroSlideshow: true,
      heroSlideshowIntervalSec: 4,
      servicesLayout: 'compact_menu',
      galleryLayout: 'filmstrip',
      cardStyle: 'elevated',
      backgroundPattern: 'silk_mesh',
      sectionTransition: 'wave',
      motionPreset: 'editorial',
      atmosphere: 'none',
      headlineStyle: 'solid',
      imageHoverZoom: true,
      sectionDividers: 'none',
    },
  },
  {
    id: 'royal-couture',
    baseTemplateId: 'noir-showcase',
    name: 'Royal Couture',
    shortName: 'Royal Couture',
    vibe: 'Runway Glam',
    tagline: 'Plum-obsidian silk canvas, rose champagne glow, film grain & auto-sliding runway hero.',
    category: 'elegance',
    recommendedNiches: ['design_fashion', 'beauty_makeup'],
    swatches: ['#120A16', '#1D1224', '#FAF5F9', '#E8A5B8'],
    previewMeta: {
      heroStyle: 'full_bleed',
      imageShape: 'rounded',
      galleryStyle: 'staggered',
      navStyle: 'centered',
      cardVisual: 'framed',
      pattern: 'editorial_lines',
      archetypeBadge: 'Couture',
      slideshow: true,
      dark: true,
      serif: true,
    },
    overrides: {
      backgroundColor: '#120A16',
      surfaceColor: '#1D1224',
      textColor: '#FAF5F9',
      accentColor: '#E8A5B8',
      fontMood: 'editorial_serif',
      fontScale: 'large',
      buttonRadius: 'pill',
      navStyle: 'centered',
      heroLayout: 'full_bleed',
      heroImageShape: 'rounded',
      heroTextAlign: 'left',
      heroSlideshow: true,
      heroSlideshowIntervalSec: 4,
      servicesLayout: 'editorial_list',
      galleryLayout: 'staggered',
      testimonialsLayout: 'marquee',
      cardStyle: 'framed',
      backgroundPattern: 'editorial_lines',
      sectionTransition: 'glow_blend',
      motionPreset: 'cinematic',
      atmosphere: 'film_grain',
      headlineStyle: 'gradient',
      imageHoverZoom: true,
      sectionDividers: 'none',
    },
  },
  {
    id: 'modern-studio',
    baseTemplateId: 'modern-studio',
    name: 'Modern Studio',
    shortName: 'Modern Studio',
    vibe: 'Clean & Crisp',
    tagline: 'Versatile crisp teal studio with multi-photo hero strip & conversion-ready service cards.',
    category: 'minimal_corporate',
    recommendedNiches: ['general_services', 'beauty_makeup', 'catering_cakes'],
    swatches: ['#F8FAFC', '#FFFFFF', '#0F172A', '#0D5771'],
    previewMeta: {
      heroStyle: 'split',
      imageShape: 'rounded',
      galleryStyle: 'grid',
      navStyle: 'classic',
      cardVisual: 'clean',
      pattern: 'none',
      archetypeBadge: 'Modern',
      dark: false,
      serif: false,
    },
    overrides: {
      backgroundColor: '#F8FAFC',
      surfaceColor: '#FFFFFF',
      textColor: '#0F172A',
      accentColor: '#0D5771',
      fontMood: 'modern_sans',
      fontScale: 'normal',
      buttonRadius: 'rounded',
      navStyle: 'classic',
      heroLayout: 'split',
      heroImageShape: 'rounded',
      heroTextAlign: 'left',
      heroSlideshow: false,
      servicesLayout: 'card_grid',
      galleryLayout: 'grid',
      cardStyle: 'elevated',
      backgroundPattern: 'none',
      sectionTransition: 'flat',
      motionPreset: 'subtle',
      atmosphere: 'none',
      headlineStyle: 'solid',
      imageHoverZoom: false,
      sectionDividers: 'subtle',
    },
  },
];

const LEGACY_PRESET_ALIASES: Record<string, string> = {
  'monochrome-swiss': 'artistic-studio',
  'coastal-clay': 'zen-minimal',
  'crisp-storefront': 'freedom-street',
  'noir-showcase': 'obsidian-cinema',
};

const PRESETS_BY_ID = new Map<string, TemplatePreset>(
  TEMPLATE_PRESETS.map((p) => [p.id.toLowerCase(), p])
);

/** Returns the exact matching curated preset if input matches one of the 12 preset IDs, aliases, or names. */
export function findTemplatePreset(input?: string | null): TemplatePreset | null {
  if (!input) return null;
  const clean = String(input).trim().toLowerCase();
  if (!clean) return null;
  const aliased = LEGACY_PRESET_ALIASES[clean] || clean;
  const exact = PRESETS_BY_ID.get(aliased);
  if (exact) return exact;
  return (
    TEMPLATE_PRESETS.find(
      (p) =>
        p.name.toLowerCase() === clean ||
        p.shortName.toLowerCase() === clean
    ) || null
  );
}

/** Resolves any template or preset string into a concrete TemplatePreset. */
export function resolveTemplatePreset(input?: string | null): TemplatePreset {
  const matched = findTemplatePreset(input);
  if (matched) return matched;
  const baseId = resolveTemplateEngineId(input);
  const aliased = LEGACY_PRESET_ALIASES[baseId] || baseId;
  return PRESETS_BY_ID.get(aliased) || TEMPLATE_PRESETS[0];
}

/** Detects which curated preset (or user-saved custom preset) currently represents a blueprint. */
export function detectActivePreset(bp?: BusinessBlueprint | null): TemplatePreset {
  if (bp?.templatePresetId) {
    const customMatch = (bp.savedCustomTemplates || []).find(
      (c) => c.id === bp.templatePresetId
    );
    if (customMatch) {
      return savedCustomToTemplatePreset(customMatch);
    }
    const exact = findTemplatePreset(bp.templatePresetId);
    if (exact && (!bp.templateId || exact.baseTemplateId === resolveTemplateEngineId(bp.templateId))) {
      return exact;
    }
  }
  const baseId = resolveTemplateEngineId(bp?.templateId);
  const aliased = LEGACY_PRESET_ALIASES[baseId] || baseId;
  return PRESETS_BY_ID.get(aliased) || TEMPLATE_PRESETS[0];
}

/** Returns curated presets tailored first to a business niche, filling cleanly up to `limit`. */
export function getNicheRecommendedPresets(nicheId?: string | null, limit = 12): TemplatePreset[] {
  const cleanNiche = String(nicheId || '').trim().toLowerCase();
  const preferred = TEMPLATE_PRESETS.filter((p) =>
    p.recommendedNiches.includes(cleanNiche)
  );
  const rest = TEMPLATE_PRESETS.filter((p) => !p.recommendedNiches.includes(cleanNiche));
  return [...preferred, ...rest].slice(0, limit);
}

const PRESERVED_CONTENT_OVERRIDE_KEYS: Array<keyof TemplateDesignOverrides> = [
  'hideHeroImage',
  'hideServiceImages',
  'galleryLimit',
  'servicesLimit',
  'productsLimit',
  'testimonialsLimit',
  'faqLimit',
  'galleryColumns',
  'servicesColumns',
  'productsColumns',
  'productsMobileColumns',
  'gallerySize',
  'servicesSize',
  'productsSize',
  'testimonialsSize',
  'faqSize',
  'bookingSize',
  'submitButtonIcon',
  'submitButtonColor',
];

/**
 * Applies any of the 12 curated presets cleanly onto a BusinessBlueprint while:
 * - Preserving 100% of owner data (mediaVault, services, products, pages, FAQs, custom sections, SEO)
 * - Preserving content density/visibility preferences (galleryLimit, hideHeroImage, etc.)
 * - Optionally preserving existing brand palette tokens (or `profile.brandColor`) when `keepBrandColors` is enabled
 */
export function applyTemplatePresetToBlueprint(
  bp: BusinessBlueprint,
  presetInput: string,
  options?: { keepBrandColors?: boolean }
): { blueprint: BusinessBlueprint; preset: TemplatePreset } {
  const preset = resolveTemplatePreset(presetInput);
  const prevTpl = resolveTemplateEngineId(bp.templateId);
  const prevOverrides: TemplateDesignOverrides =
    bp.templateDesignOverrides?.[prevTpl] || bp.designOverrides || {};

  const preservedContentPrefs: Partial<TemplateDesignOverrides> = {};
  for (const key of PRESERVED_CONTENT_OVERRIDE_KEYS) {
    if (prevOverrides[key] !== undefined) {
      (preservedContentPrefs as Record<string, unknown>)[key] = prevOverrides[key];
    }
  }

  let colorOverrides: Partial<TemplateDesignOverrides> = {};
  if (options?.keepBrandColors) {
    const prevWasDark = prevTpl === 'noir-showcase';
    const nextIsDark = preset.baseTemplateId === 'noir-showcase';
    const savedBrandAccent = bp.profile?.brandColor || prevOverrides.accentColor;
    if (savedBrandAccent) {
      colorOverrides.accentColor = savedBrandAccent;
    }
    if (prevWasDark === nextIsDark) {
      if (prevOverrides.backgroundColor) colorOverrides.backgroundColor = prevOverrides.backgroundColor;
      if (prevOverrides.surfaceColor) colorOverrides.surfaceColor = prevOverrides.surfaceColor;
      if (prevOverrides.textColor) colorOverrides.textColor = prevOverrides.textColor;
    }
  }

  const nextOverrides: TemplateDesignOverrides = {
    ...preservedContentPrefs,
    ...preset.overrides,
    ...colorOverrides,
    responsive: prevOverrides.responsive ? { ...prevOverrides.responsive } : undefined,
  };

  const scopedOverrides = { ...(bp.templateDesignOverrides || {}) };
  if (prevTpl !== preset.baseTemplateId && bp.designOverrides && Object.keys(bp.designOverrides).length > 0) {
    scopedOverrides[prevTpl] = { ...bp.designOverrides };
  }
  scopedOverrides[preset.baseTemplateId] = nextOverrides;

  const scopedInjections: Record<string, Partial<Record<BlueprintSlotId, string>>> = {
    ...(bp.templateInjections || {}),
  };
  let nextInjections = bp.injections || {};
  if (prevTpl !== preset.baseTemplateId) {
    if (bp.injections && Object.keys(bp.injections).length > 0) {
      scopedInjections[prevTpl] = { ...bp.injections };
    }
    nextInjections = scopedInjections[preset.baseTemplateId]
      ? { ...scopedInjections[preset.baseTemplateId] }
      : {};
  }

  const nextVisibility = {
    ...(bp.sectionVisibility || {}),
    navbar: nextOverrides.navStyle !== 'none',
  };

  const nextBlueprint: BusinessBlueprint = {
    ...bp,
    templateId: preset.baseTemplateId,
    templatePresetId: preset.id,
    designOverrides: nextOverrides,
    templateDesignOverrides: scopedOverrides,
    sectionVisibility: nextVisibility,
    injections: nextInjections,
    templateInjections: scopedInjections,
    updatedAt: new Date().toISOString(),
  };

  return { blueprint: nextBlueprint, preset };
}

/** Converts a user's SavedCustomTemplatePreset into a full TemplatePreset so TemplateMiniPreview renders it natively. */
export function savedCustomToTemplatePreset(saved: SavedCustomTemplatePreset): TemplatePreset {
  const ov = saved.overrides || {};
  const isDark = saved.baseTemplateId === 'noir-showcase';
  const fontMood = ov.fontMood || (saved.baseTemplateId === 'editorial-atelier' ? 'editorial_serif' : 'modern_sans');
  const cardVisual: TemplatePresetPreviewMeta['cardVisual'] =
    ov.cardStyle === 'brutalist'
      ? 'brutalist'
      : ov.cardStyle === 'soft_pill'
        ? 'soft_pill'
        : ov.cardStyle === 'framed'
          ? 'framed'
          : ov.cardStyle === 'corporate'
            ? 'corporate'
            : ov.cardStyle === 'glass'
              ? 'glass'
              : 'clean';
  const imageShape: TemplatePresetPreviewMeta['imageShape'] =
    ov.heroImageShape === 'arch' ? 'arch' : ov.heroImageShape === 'card' ? 'card' : 'rounded';
  const galleryStyle: TemplatePresetPreviewMeta['galleryStyle'] =
    ov.galleryLayout === 'bento' || ov.galleryLayout === 'staggered' || ov.galleryLayout === 'filmstrip'
      ? ov.galleryLayout
      : 'grid';
  const navStyle: TemplatePresetPreviewMeta['navStyle'] =
    saved.sectionVisibility?.navbar === false || ov.navStyle === 'none'
      ? 'none'
      : ov.navStyle || 'classic';

  return {
    id: saved.id,
    baseTemplateId: saved.baseTemplateId,
    name: saved.name,
    shortName: saved.name,
    vibe: saved.vibe || 'Custom AI',
    tagline:
      saved.prompt?.trim()
        ? `Saved from: "${saved.prompt.trim().slice(0, 96)}"`
        : 'Your personal saved layout on Cuzmify’s composable engine.',
    category: 'elegance',
    recommendedNiches: [],
    swatches: saved.swatches,
    previewMeta: {
      heroStyle: ov.heroLayout || (saved.baseTemplateId === 'noir-showcase' ? 'full_bleed' : 'split'),
      imageShape,
      galleryStyle,
      navStyle,
      cardVisual,
      pattern: ov.backgroundPattern || 'none',
      archetypeBadge: 'My Custom',
      slideshow: Boolean(ov.heroSlideshow),
      dark: isDark,
      serif:
        fontMood === 'editorial_serif' ||
        fontMood === 'soft_luxe' ||
        fontMood === 'corporate_serif',
      mono: fontMood === 'tech_mono',
    },
    overrides: ov,
  };
}

/** Captures the active blueprint's visual & structural setup as a reusable personal custom template. */
export function snapshotCurrentBlueprintAsCustomTemplate(
  bp: BusinessBlueprint,
  meta?: { name?: string; vibe?: string; prompt?: string; id?: string }
): SavedCustomTemplatePreset {
  const baseTemplateId = resolveTemplateEngineId(bp.templateId);
  const activeOv: TemplateDesignOverrides = JSON.parse(
    JSON.stringify(bp.templateDesignOverrides?.[baseTemplateId] || bp.designOverrides || {})
  );
  const isDark = baseTemplateId === 'noir-showcase';
  const defaultSwatches: [string, string, string, string] = isDark
    ? ['#090A0F', '#141722', '#F8FAFC', '#E2B354']
    : baseTemplateId === 'modern-studio'
      ? ['#F8FAFC', '#FFFFFF', '#0F172A', '#0D5771']
      : ['#FAF7F2', '#FFFFFF', '#1C1917', '#9A6B4C'];

  const swatches: [string, string, string, string] = [
    activeOv.backgroundColor || defaultSwatches[0],
    activeOv.surfaceColor || defaultSwatches[1],
    activeOv.textColor || defaultSwatches[2],
    activeOv.accentColor || bp.profile?.brandColor || defaultSwatches[3],
  ];

  const cleanName =
    (meta?.name || '').trim().slice(0, 48) ||
    `My ${activeOv.heroLayout ? activeOv.heroLayout.replace(/_/g, ' ') : 'Custom'} Style`;
  const slug = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);

  return {
    id: meta?.id || `custom-${slug || 'style'}-${Date.now().toString(36)}`,
    name: cleanName,
    vibe: (meta?.vibe || 'Saved Custom').trim().slice(0, 32),
    ...(meta?.prompt ? { prompt: meta.prompt.trim().slice(0, 240) } : {}),
    baseTemplateId,
    swatches,
    overrides: activeOv,
    sectionVisibility: bp.sectionVisibility ? { ...bp.sectionVisibility } : undefined,
    createdAt: new Date().toISOString(),
  };
}

/** Upserts a personal custom template onto the user's blueprint (newest first, max 12). */
export function saveCustomTemplateToBlueprint(
  bp: BusinessBlueprint,
  entry: SavedCustomTemplatePreset
): BusinessBlueprint {
  const existing = Array.isArray(bp.savedCustomTemplates) ? bp.savedCustomTemplates : [];
  const signature = JSON.stringify({
    base: entry.baseTemplateId,
    hero: entry.overrides.heroLayout,
    nav: entry.overrides.navStyle,
    font: entry.overrides.fontMood,
    card: entry.overrides.cardStyle,
    pattern: entry.overrides.backgroundPattern,
    bg: entry.overrides.backgroundColor,
    accent: entry.overrides.accentColor,
  });
  const filtered = existing.filter((item) => {
    if (item.id === entry.id) return false;
    if (item.name.trim().toLowerCase() === entry.name.trim().toLowerCase()) return false;
    const itemSig = JSON.stringify({
      base: item.baseTemplateId,
      hero: item.overrides?.heroLayout,
      nav: item.overrides?.navStyle,
      font: item.overrides?.fontMood,
      card: item.overrides?.cardStyle,
      pattern: item.overrides?.backgroundPattern,
      bg: item.overrides?.backgroundColor,
      accent: item.overrides?.accentColor,
    });
    return itemSig !== signature;
  });

  return {
    ...bp,
    templatePresetId: entry.id,
    savedCustomTemplates: [entry, ...filtered].slice(0, 12),
    updatedAt: new Date().toISOString(),
  };
}

/** Applies one of the user's saved custom templates cleanly without losing any owner content. */
export function applySavedCustomTemplateToBlueprint(
  bp: BusinessBlueprint,
  savedId: string,
  options?: { keepBrandColors?: boolean }
): { blueprint: BusinessBlueprint; saved: SavedCustomTemplatePreset } | null {
  const saved = (bp.savedCustomTemplates || []).find((c) => c.id === savedId);
  if (!saved) return null;

  const prevTpl = resolveTemplateEngineId(bp.templateId);
  const prevOverrides: TemplateDesignOverrides =
    bp.templateDesignOverrides?.[prevTpl] || bp.designOverrides || {};

  const preservedContentPrefs: Partial<TemplateDesignOverrides> = {};
  for (const key of PRESERVED_CONTENT_OVERRIDE_KEYS) {
    if (prevOverrides[key] !== undefined) {
      (preservedContentPrefs as Record<string, unknown>)[key] = prevOverrides[key];
    }
  }

  const nextOverrides: TemplateDesignOverrides = {
    ...preservedContentPrefs,
    ...JSON.parse(JSON.stringify(saved.overrides || {})),
    ...(options?.keepBrandColors && bp.profile?.brandColor
      ? { accentColor: bp.profile.brandColor }
      : {}),
  };

  const scopedOverrides = { ...(bp.templateDesignOverrides || {}) };
  scopedOverrides[saved.baseTemplateId] = nextOverrides;

  const nextVisibility: Record<string, boolean> = {
    ...(bp.sectionVisibility || {}),
    ...(saved.sectionVisibility || {}),
    navbar: saved.sectionVisibility?.navbar === false || nextOverrides.navStyle === 'none' ? false : true,
  };

  const nextBlueprint: BusinessBlueprint = {
    ...bp,
    templateId: saved.baseTemplateId,
    templatePresetId: saved.id,
    designOverrides: nextOverrides,
    templateDesignOverrides: scopedOverrides,
    sectionVisibility: nextVisibility,
    updatedAt: new Date().toISOString(),
  };

  return { blueprint: nextBlueprint, saved };
}

export function deleteSavedCustomTemplateFromBlueprint(
  bp: BusinessBlueprint,
  savedId: string
): BusinessBlueprint {
  const nextList = (bp.savedCustomTemplates || []).filter((c) => c.id !== savedId);
  return {
    ...bp,
    templatePresetId: bp.templatePresetId === savedId ? undefined : bp.templatePresetId,
    savedCustomTemplates: nextList,
    updatedAt: new Date().toISOString(),
  };
}
