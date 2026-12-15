import type {
  BlueprintSlotId,
  BusinessBlueprint,
  TemplateDesignOverrides,
} from './blueprint-schema';
import {
  resolveTemplateEngineId,
  type TemplateEngineId,
} from './template-engines';

export type TemplatePresetCategory =
  | 'all'
  | 'luxury_beauty'
  | 'photo_video'
  | 'food_events'
  | 'business_clean'
  | 'shop';

export interface TemplatePresetCategoryMeta {
  id: TemplatePresetCategory;
  label: string;
}

export const TEMPLATE_PRESET_CATEGORIES: TemplatePresetCategoryMeta[] = [
  { id: 'all', label: 'All (12)' },
  { id: 'luxury_beauty', label: 'Beauty & Luxury' },
  { id: 'photo_video', label: 'Photo & Video' },
  { id: 'food_events', label: 'Food & Events' },
  { id: 'business_clean', label: 'Clean & Business' },
  { id: 'shop', label: 'Shop' },
];

export interface TemplatePresetPreviewMeta {
  heroStyle: 'split' | 'full_bleed' | 'centered' | 'asymmetric';
  imageShape: 'arch' | 'rounded' | 'card';
  galleryStyle: 'grid' | 'bento' | 'staggered' | 'filmstrip';
  navStyle: 'classic' | 'centered' | 'floating_pill';
  slideshow?: boolean;
  dark: boolean;
  serif: boolean;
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
    vibe: 'Luxury Editorial',
    tagline: 'Warm ivory paper, serif typography, arch frame & numbered menu.',
    category: 'luxury_beauty',
    recommendedNiches: ['beauty_makeup', 'design_fashion'],
    swatches: ['#FAF7F2', '#FFFFFF', '#1C1917', '#9A6B4C'],
    previewMeta: {
      heroStyle: 'split',
      imageShape: 'arch',
      galleryStyle: 'grid',
      navStyle: 'classic',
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
      cardStyle: 'editorial',
      sectionTransition: 'flat',
      motionPreset: 'editorial',
      atmosphere: 'none',
      headlineStyle: 'solid',
      imageHoverZoom: true,
      sectionDividers: 'subtle',
    },
  },
  {
    id: 'obsidian-cinema',
    baseTemplateId: 'noir-showcase',
    name: 'Obsidian Cinema',
    shortName: 'Obsidian Cinema',
    vibe: 'Dark Cinema',
    tagline: 'Full-bleed auto-slideshow hero, gold accents, floating pill nav & spotlight aura.',
    category: 'photo_video',
    recommendedNiches: ['photography_media', 'events_planning'],
    swatches: ['#07070A', '#121218', '#F5F1E8', '#E2B354'],
    previewMeta: {
      heroStyle: 'full_bleed',
      imageShape: 'rounded',
      galleryStyle: 'staggered',
      navStyle: 'floating_pill',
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
      sectionTransition: 'glow_blend',
      motionPreset: 'cinematic',
      atmosphere: 'spotlight',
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
    tagline: 'Crisp teal palette, multi-photo hero strip & conversion-ready service cards.',
    category: 'business_clean',
    recommendedNiches: ['general_services', 'beauty_makeup'],
    swatches: ['#F8FAFC', '#FFFFFF', '#0F172A', '#0D5771'],
    previewMeta: {
      heroStyle: 'split',
      imageShape: 'rounded',
      galleryStyle: 'grid',
      navStyle: 'classic',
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
      sectionTransition: 'flat',
      motionPreset: 'subtle',
      atmosphere: 'none',
      headlineStyle: 'solid',
      imageHoverZoom: false,
      sectionDividers: 'subtle',
    },
  },
  {
    id: 'blush-velvet',
    baseTemplateId: 'editorial-atelier',
    name: 'Blush Velvet',
    shortName: 'Blush Velvet',
    vibe: 'Soft Bridal Glow',
    tagline: 'Centered magazine cover slideshow, soft rose-espresso ink & organic curves.',
    category: 'luxury_beauty',
    recommendedNiches: ['beauty_makeup', 'design_fashion'],
    swatches: ['#FDF6F4', '#FFFFFF', '#2B1B1B', '#B85D6E'],
    previewMeta: {
      heroStyle: 'centered',
      imageShape: 'rounded',
      galleryStyle: 'staggered',
      navStyle: 'floating_pill',
      slideshow: true,
      dark: false,
      serif: true,
    },
    overrides: {
      backgroundColor: '#FDF6F4',
      surfaceColor: '#FFFFFF',
      textColor: '#2B1B1B',
      accentColor: '#B85D6E',
      fontMood: 'editorial_serif',
      fontScale: 'large',
      buttonRadius: 'pill',
      navStyle: 'floating_pill',
      heroLayout: 'centered',
      heroImageShape: 'rounded',
      heroTextAlign: 'center',
      heroSlideshow: true,
      heroSlideshowIntervalSec: 5,
      servicesLayout: 'editorial_list',
      galleryLayout: 'staggered',
      cardStyle: 'editorial',
      sectionTransition: 'curve',
      motionPreset: 'editorial',
      atmosphere: 'cinematic_glow',
      headlineStyle: 'solid',
      imageHoverZoom: true,
      sectionDividers: 'none',
    },
  },
  {
    id: 'emerald-luxe',
    baseTemplateId: 'noir-showcase',
    name: 'Emerald Luxe',
    shortName: 'Emerald Luxe',
    vibe: 'Velvet Heritage',
    tagline: 'Deep forest obsidian, champagne gold serif & asymmetric arch spotlight.',
    category: 'luxury_beauty',
    recommendedNiches: ['events_planning', 'design_fashion'],
    swatches: ['#071712', '#0D241C', '#F4F1EA', '#D6AF66'],
    previewMeta: {
      heroStyle: 'asymmetric',
      imageShape: 'arch',
      galleryStyle: 'bento',
      navStyle: 'centered',
      dark: true,
      serif: true,
    },
    overrides: {
      backgroundColor: '#071712',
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
      cardStyle: 'glass',
      sectionTransition: 'wave',
      motionPreset: 'cinematic',
      atmosphere: 'cinematic_glow',
      headlineStyle: 'gradient',
      imageHoverZoom: true,
      sectionDividers: 'none',
    },
  },
  {
    id: 'monochrome-swiss',
    baseTemplateId: 'modern-studio',
    name: 'Monochrome Swiss',
    shortName: 'Swiss Mono',
    vibe: 'High-Contrast Studio',
    tagline: 'Pure white gallery canvas, sharp architectural corners & bento showcase.',
    category: 'photo_video',
    recommendedNiches: ['photography_media', 'design_fashion'],
    swatches: ['#FFFFFF', '#F4F4F5', '#09090B', '#18181B'],
    previewMeta: {
      heroStyle: 'asymmetric',
      imageShape: 'card',
      galleryStyle: 'bento',
      navStyle: 'classic',
      dark: false,
      serif: false,
    },
    overrides: {
      backgroundColor: '#FFFFFF',
      surfaceColor: '#F4F4F5',
      textColor: '#09090B',
      accentColor: '#18181B',
      fontMood: 'bold_display',
      fontScale: 'large',
      buttonRadius: 'sharp',
      navStyle: 'classic',
      heroLayout: 'asymmetric',
      heroImageShape: 'card',
      heroTextAlign: 'left',
      heroSlideshow: false,
      servicesLayout: 'compact_menu',
      galleryLayout: 'bento',
      cardStyle: 'solid',
      sectionTransition: 'flat',
      motionPreset: 'subtle',
      atmosphere: 'none',
      headlineStyle: 'solid',
      imageHoverZoom: true,
      sectionDividers: 'accent_hairline',
    },
  },
  {
    id: 'sunset-bistro',
    baseTemplateId: 'editorial-atelier',
    name: 'Sunset Bistro',
    shortName: 'Sunset Bistro',
    vibe: 'Warm Hospitality',
    tagline: 'Full-bleed food & event reel, compact pricing menu & swipeable filmstrip.',
    category: 'food_events',
    recommendedNiches: ['catering_cakes', 'events_planning'],
    swatches: ['#FAF3E8', '#FFFDF9', '#241711', '#C2410C'],
    previewMeta: {
      heroStyle: 'full_bleed',
      imageShape: 'rounded',
      galleryStyle: 'filmstrip',
      navStyle: 'floating_pill',
      slideshow: true,
      dark: false,
      serif: true,
    },
    overrides: {
      backgroundColor: '#FAF3E8',
      surfaceColor: '#FFFDF9',
      textColor: '#241711',
      accentColor: '#C2410C',
      fontMood: 'editorial_serif',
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
      sectionTransition: 'wave',
      motionPreset: 'editorial',
      atmosphere: 'none',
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
    vibe: 'Electric Stage',
    tagline: 'Deep midnight stage, neon cyan gradient type, diagonal seams & bento grid.',
    category: 'photo_video',
    recommendedNiches: ['photography_media', 'general_services'],
    swatches: ['#080B14', '#111827', '#F8FAFC', '#38BDF8'],
    previewMeta: {
      heroStyle: 'centered',
      imageShape: 'rounded',
      galleryStyle: 'bento',
      navStyle: 'floating_pill',
      dark: true,
      serif: false,
    },
    overrides: {
      backgroundColor: '#080B14',
      surfaceColor: '#111827',
      textColor: '#F8FAFC',
      accentColor: '#38BDF8',
      fontMood: 'bold_display',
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
      sectionTransition: 'diagonal',
      motionPreset: 'cinematic',
      atmosphere: 'spotlight',
      headlineStyle: 'gradient',
      imageHoverZoom: true,
      sectionDividers: 'none',
    },
  },
  {
    id: 'coastal-clay',
    baseTemplateId: 'editorial-atelier',
    name: 'Coastal Clay',
    shortName: 'Coastal Clay',
    vibe: 'Organic Serenity',
    tagline: 'Sand linen backdrop, ocean slate accent, auto-sliding showcase & staggered frames.',
    category: 'food_events',
    recommendedNiches: ['events_planning', 'catering_cakes'],
    swatches: ['#F5F2EB', '#FFFFFF', '#1E293B', '#2A6F7D'],
    previewMeta: {
      heroStyle: 'split',
      imageShape: 'rounded',
      galleryStyle: 'staggered',
      navStyle: 'centered',
      slideshow: true,
      dark: false,
      serif: true,
    },
    overrides: {
      backgroundColor: '#F5F2EB',
      surfaceColor: '#FFFFFF',
      textColor: '#1E293B',
      accentColor: '#2A6F7D',
      fontMood: 'editorial_serif',
      fontScale: 'normal',
      buttonRadius: 'pill',
      navStyle: 'centered',
      heroLayout: 'split',
      heroImageShape: 'rounded',
      heroTextAlign: 'left',
      heroSlideshow: true,
      heroSlideshowIntervalSec: 5,
      servicesLayout: 'card_grid',
      galleryLayout: 'staggered',
      cardStyle: 'elevated',
      sectionTransition: 'curve',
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
    vibe: 'Runway Prestige',
    tagline: 'Plum-obsidian canvas, rose champagne glow, film grain & auto-sliding runway cover.',
    category: 'luxury_beauty',
    recommendedNiches: ['design_fashion', 'beauty_makeup'],
    swatches: ['#110B14', '#1C1322', '#FAF5F9', '#E5A9B8'],
    previewMeta: {
      heroStyle: 'full_bleed',
      imageShape: 'rounded',
      galleryStyle: 'staggered',
      navStyle: 'centered',
      slideshow: true,
      dark: true,
      serif: true,
    },
    overrides: {
      backgroundColor: '#110B14',
      surfaceColor: '#1C1322',
      textColor: '#FAF5F9',
      accentColor: '#E5A9B8',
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
      cardStyle: 'glass',
      sectionTransition: 'glow_blend',
      motionPreset: 'cinematic',
      atmosphere: 'film_grain',
      headlineStyle: 'gradient',
      imageHoverZoom: true,
      sectionDividers: 'none',
    },
  },
  {
    id: 'crisp-storefront',
    baseTemplateId: 'modern-studio',
    name: 'Crisp Storefront',
    shortName: 'Storefront',
    vibe: 'Commerce First',
    tagline: 'Brings your Products shop forward with elevated cobalt CTAs & crisp grid clarity.',
    category: 'shop',
    recommendedNiches: ['design_fashion', 'catering_cakes', 'beauty_makeup'],
    swatches: ['#F9FAFB', '#FFFFFF', '#111827', '#2563EB'],
    previewMeta: {
      heroStyle: 'split',
      imageShape: 'card',
      galleryStyle: 'grid',
      navStyle: 'classic',
      dark: false,
      serif: false,
    },
    overrides: {
      backgroundColor: '#F9FAFB',
      surfaceColor: '#FFFFFF',
      textColor: '#111827',
      accentColor: '#2563EB',
      fontMood: 'modern_sans',
      fontScale: 'normal',
      buttonRadius: 'rounded',
      navStyle: 'classic',
      heroLayout: 'split',
      heroImageShape: 'card',
      heroTextAlign: 'left',
      heroSlideshow: false,
      servicesLayout: 'card_grid',
      productsColumns: 3,
      galleryLayout: 'grid',
      cardStyle: 'elevated',
      sectionTransition: 'flat',
      motionPreset: 'subtle',
      atmosphere: 'none',
      headlineStyle: 'solid',
      imageHoverZoom: false,
      sectionDividers: 'subtle',
      sectionOrder: ['hero', 'products', 'services', 'portfolio', 'custom', 'testimonials', 'faq', 'booking'],
    },
  },
  {
    id: 'executive-slate',
    baseTemplateId: 'modern-studio',
    name: 'Executive Slate',
    shortName: 'Executive Slate',
    vibe: 'Trust & Clarity',
    tagline: 'Centered clean showcase with slate mist surface & deep navy trust buttons.',
    category: 'business_clean',
    recommendedNiches: ['general_services', 'events_planning'],
    swatches: ['#F1F5F9', '#FFFFFF', '#0F172A', '#1E3A8A'],
    previewMeta: {
      heroStyle: 'centered',
      imageShape: 'card',
      galleryStyle: 'grid',
      navStyle: 'classic',
      dark: false,
      serif: false,
    },
    overrides: {
      backgroundColor: '#F1F5F9',
      surfaceColor: '#FFFFFF',
      textColor: '#0F172A',
      accentColor: '#1E3A8A',
      fontMood: 'modern_sans',
      fontScale: 'normal',
      buttonRadius: 'rounded',
      navStyle: 'classic',
      heroLayout: 'centered',
      heroImageShape: 'card',
      heroTextAlign: 'center',
      heroSlideshow: false,
      servicesLayout: 'card_grid',
      servicesColumns: 2,
      galleryLayout: 'grid',
      cardStyle: 'elevated',
      sectionTransition: 'flat',
      motionPreset: 'subtle',
      atmosphere: 'none',
      headlineStyle: 'solid',
      imageHoverZoom: false,
      sectionDividers: 'subtle',
    },
  },
];

const PRESETS_BY_ID = new Map<string, TemplatePreset>(
  TEMPLATE_PRESETS.map((p) => [p.id.toLowerCase(), p])
);

/** Returns the exact matching curated preset if input matches one of the 12 preset IDs or names. */
export function findTemplatePreset(input?: string | null): TemplatePreset | null {
  if (!input) return null;
  const clean = String(input).trim().toLowerCase();
  if (!clean) return null;
  const exact = PRESETS_BY_ID.get(clean);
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
  return PRESETS_BY_ID.get(baseId) || TEMPLATE_PRESETS[0];
}

/** Detects which curated preset currently represents a blueprint. */
export function detectActivePreset(bp?: BusinessBlueprint | null): TemplatePreset {
  if (bp?.templatePresetId) {
    const exact = findTemplatePreset(bp.templatePresetId);
    if (exact && (!bp.templateId || exact.baseTemplateId === resolveTemplateEngineId(bp.templateId))) {
      return exact;
    }
  }
  const baseId = resolveTemplateEngineId(bp?.templateId);
  return PRESETS_BY_ID.get(baseId) || TEMPLATE_PRESETS[0];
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
 * - Optionally preserving existing brand palette tokens when `keepBrandColors` is enabled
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
    if (prevOverrides.accentColor) {
      colorOverrides.accentColor = prevOverrides.accentColor;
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

  const nextBlueprint: BusinessBlueprint = {
    ...bp,
    templateId: preset.baseTemplateId,
    templatePresetId: preset.id,
    designOverrides: nextOverrides,
    templateDesignOverrides: scopedOverrides,
    injections: nextInjections,
    templateInjections: scopedInjections,
    updatedAt: new Date().toISOString(),
  };

  return { blueprint: nextBlueprint, preset };
}
