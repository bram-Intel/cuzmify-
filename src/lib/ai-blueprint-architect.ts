import type {
  BlueprintCustomSection,
  BusinessBlueprint,
  DeviceDesignOverrides,
  TemplateDesignOverrides,
} from '@/core/blueprint-schema';
import { resolveTemplateEngineId, type TemplateEngineId } from '@/core/template-engines';
import {
  saveCustomTemplateToBlueprint,
  snapshotCurrentBlueprintAsCustomTemplate,
} from '@/core/template-presets';
import {
  getGeminiClient,
  getOrderedGeminiModels,
  generateContentWithTimeout,
  isTransientGeminiError,
  markGeminiModelDegraded,
  markGeminiModelHealthy,
} from './gemini';

export type ArchitectCoreSectionKey =
  | 'navbar'
  | 'hero'
  | 'services'
  | 'products'
  | 'portfolio'
  | 'custom'
  | 'testimonials'
  | 'faq'
  | 'booking'
  | 'footer';

export type ArchitectCustomLayout =
  | 'stats_strip'
  | 'process_steps'
  | 'checklist'
  | 'banner_cta'
  | 'social_bar'
  | 'split_feature'
  | 'cards';

export interface AiArchitecturePlan {
  archetypeName: string;
  summary: string;
  baseTemplateId: TemplateEngineId;
  design: {
    heroLayout?: DeviceDesignOverrides['heroLayout'];
    navStyle?: TemplateDesignOverrides['navStyle'];
    fontMood?: TemplateDesignOverrides['fontMood'];
    cardStyle?: TemplateDesignOverrides['cardStyle'];
    backgroundPattern?: TemplateDesignOverrides['backgroundPattern'];
    sectionTransition?: TemplateDesignOverrides['sectionTransition'];
    galleryLayout?: TemplateDesignOverrides['galleryLayout'];
    servicesLayout?: TemplateDesignOverrides['servicesLayout'];
    buttonRadius?: TemplateDesignOverrides['buttonRadius'];
    motionPreset?: TemplateDesignOverrides['motionPreset'];
    atmosphere?: TemplateDesignOverrides['atmosphere'];
    headlineStyle?: TemplateDesignOverrides['headlineStyle'];
    fontScale?: TemplateDesignOverrides['fontScale'];
    sectionSpacing?: TemplateDesignOverrides['sectionSpacing'];
    heroTextAlign?: 'left' | 'center';
    heroImageShape?: 'arch' | 'rounded' | 'card' | 'circle';
    heroSlideshow?: boolean;
    hideHeroImage?: boolean;
    backgroundColor?: string;
    surfaceColor?: string;
    textColor?: string;
    accentColor?: string;
  };
  sectionVisibility?: Partial<Record<ArchitectCoreSectionKey, boolean>>;
  sectionOrder?: string[];
  copy?: {
    headline?: string;
    subheadline?: string;
    heroBadge?: string;
    primaryCta?: string;
  };
  customSections?: Array<{
    title: string;
    eyebrow?: string;
    subtitle?: string;
    body?: string;
    layout: ArchitectCustomLayout;
    items?: Array<{ label: string; detail: string; icon?: string; tag?: string }>;
    ctaText?: string;
    ctaHref?: string;
  }>;
}

const VALID_HERO_LAYOUTS = new Set<NonNullable<DeviceDesignOverrides['heroLayout']>>([
  'split',
  'centered',
  'full_bleed',
  'asymmetric',
  'minimal_card',
  'poster',
  'split_bleed',
  'avatar_glass',
  'typo_poster',
  'editorial_cover',
]);
const VALID_NAV_STYLES = new Set<NonNullable<TemplateDesignOverrides['navStyle']>>([
  'classic',
  'centered',
  'floating_pill',
  'none',
]);
const VALID_FONT_MOODS = new Set<NonNullable<TemplateDesignOverrides['fontMood']>>([
  'editorial_serif',
  'modern_sans',
  'bold_display',
  'tech_mono',
  'soft_luxe',
  'artistic_grotesk',
  'corporate_serif',
]);
const VALID_CARD_STYLES = new Set<NonNullable<TemplateDesignOverrides['cardStyle']>>([
  'solid',
  'glass',
  'elevated',
  'editorial',
  'brutalist',
  'soft_pill',
  'framed',
  'corporate',
]);
const VALID_PATTERNS = new Set<NonNullable<TemplateDesignOverrides['backgroundPattern']>>([
  'none',
  'tech_grid',
  'dot_matrix',
  'silk_mesh',
  'editorial_lines',
  'wave_lines',
  'iso_grid',
]);
const VALID_TRANSITIONS = new Set<NonNullable<TemplateDesignOverrides['sectionTransition']>>([
  'flat',
  'curve',
  'wave',
  'diagonal',
  'glow_blend',
]);
const VALID_GALLERY_LAYOUTS = new Set<NonNullable<TemplateDesignOverrides['galleryLayout']>>([
  'grid',
  'list',
  'bento',
  'staggered',
  'filmstrip',
]);
const VALID_SERVICES_LAYOUTS = new Set<NonNullable<TemplateDesignOverrides['servicesLayout']>>([
  'editorial_list',
  'card_grid',
  'compact_menu',
]);
const VALID_BUTTON_RADII = new Set<NonNullable<TemplateDesignOverrides['buttonRadius']>>([
  'pill',
  'rounded',
  'sharp',
]);
const VALID_MOTIONS = new Set<NonNullable<TemplateDesignOverrides['motionPreset']>>([
  'none',
  'subtle',
  'editorial',
  'cinematic',
]);
const VALID_ATMOSPHERES = new Set<NonNullable<TemplateDesignOverrides['atmosphere']>>([
  'none',
  'cinematic_glow',
  'film_grain',
  'spotlight',
]);
const VALID_CUSTOM_LAYOUTS = new Set<ArchitectCustomLayout>([
  'stats_strip',
  'process_steps',
  'checklist',
  'banner_cta',
  'social_bar',
  'split_feature',
  'cards',
]);
const VALID_SECTION_KEYS = new Set<ArchitectCoreSectionKey>([
  'navbar',
  'hero',
  'services',
  'products',
  'portfolio',
  'custom',
  'testimonials',
  'faq',
  'booking',
  'footer',
]);
const VALID_BODY_ORDER_KEYS = new Set([
  'hero',
  'services',
  'products',
  'portfolio',
  'custom',
  'testimonials',
  'faq',
  'booking',
]);

function isValidHex(hex?: unknown): hex is string {
  return typeof hex === 'string' && /^#[0-9a-f]{6}$/i.test(hex.trim());
}

/** Strips accidental Markdown emphasis (*word*, **word**, _word_) from plain website copy fields. */
function cleanPlainCopy(raw: string, maxLen: number): string {
  return raw
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/(^|\s)_([^_\n]+)_(?=\s|$|[.,!?;:])/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(parseInt(clean.slice(0, 2), 16));
  const g = toLinear(parseInt(clean.slice(2, 4), 16));
  const b = toLinear(parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = hexLuminance(hexA);
  const l2 = hexLuminance(hexB);
  const light = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * Deterministic safety-net architect when offline or if all AI models are temporarily busy.
 * Translates natural-language preferences into a real composable blueprint plan.
 */
export function buildDeterministicArchitectPlan(
  prompt: string,
  bp: BusinessBlueprint
): AiArchitecturePlan {
  const lower = prompt.toLowerCase();
  const wantsDark = /\b(dark|noir|black|obsidian|night|cyber|neon|moody|cinema|midnight|luxury dark)\b/.test(
    lower
  );
  const wantsSplitBleed = /\b(50\/50|split screen|split-screen|split bleed|half photo|side by side|left photo)\b/.test(
    lower
  );
  const wantsAvatarGlass = /\b(avatar|glass card|glass profile|profile card|link in bio|bio card|blurred|frosted|dock)\b/.test(
    lower
  );
  const wantsTypoPoster = /\b(typo|typographic|no photo|text only|text-only|poster|launch page|minimal text|bold text)\b/.test(
    lower
  );
  const wantsEditorialCover = /\b(editorial cover|moody cover|full cover|cover hero|john smith|cinematic cover|director)\b/.test(
    lower
  );
  const wantsNoNav =
    /\b(no nav|no navbar|without nav|hide nav|headerless|no header|clean top)\b/.test(lower) ||
    wantsSplitBleed ||
    wantsAvatarGlass ||
    wantsTypoPoster ||
    wantsEditorialCover;

  const wantsTech = /\b(tech|cyber|saas|agency|developer|modern tech|futuristic|mono)\b/.test(lower);
  const wantsGirly = /\b(girly|feminine|soft|blush|rose|pink|pastel|beauty|bridal|dreamy)\b/.test(lower);
  const wantsBrutalist = /\b(brutalist|street|edgy|artistic|raw|punk|bold art|zine)\b/.test(lower);
  const wantsCorporate = /\b(corporate|executive|consulting|law|finance|boardroom|b2b|formal)\b/.test(lower);
  const wantsMinimal = /\b(minimal|simple|simplistic|clean|zen|quiet|minimalist)\b/.test(lower);

  const heroLayout: DeviceDesignOverrides['heroLayout'] = wantsAvatarGlass
    ? 'avatar_glass'
    : wantsSplitBleed
      ? 'split_bleed'
      : wantsTypoPoster
        ? 'typo_poster'
        : wantsEditorialCover
          ? 'editorial_cover'
          : wantsBrutalist
            ? 'poster'
            : wantsMinimal
              ? 'minimal_card'
              : wantsDark
                ? 'full_bleed'
                : 'split';

  const baseTemplateId: TemplateEngineId =
    wantsDark || wantsAvatarGlass || wantsTech
      ? 'noir-showcase'
      : wantsCorporate || wantsBrutalist || wantsTypoPoster
        ? 'modern-studio'
        : 'editorial-atelier';

  const isDark = baseTemplateId === 'noir-showcase';
  const backgroundColor = wantsGirly
    ? '#FDF5F7'
    : wantsTech
      ? '#060913'
      : isDark
        ? '#090A0F'
        : wantsMinimal
          ? '#FAF9F7'
          : '#FBFBF9';
  const surfaceColor = isDark ? '#141722' : '#FFFFFF';
  const textColor = isDark ? '#F8FAFC' : '#111827';
  const accentColor =
    bp.profile?.brandColor && isValidHex(bp.profile.brandColor)
      ? bp.profile.brandColor
      : wantsGirly
        ? '#C95B7A'
        : wantsTech
          ? '#38BDF8'
          : wantsBrutalist
            ? '#E5482B'
            : wantsCorporate
              ? '#1E40AF'
              : isDark
                ? '#E2B354'
                : '#0D5771';

  const sectionVisibility: Partial<Record<ArchitectCoreSectionKey, boolean>> = {};
  const hideClauses = lower.match(/\b(?:hide|no|remove|skip|without)\s+[^.!?;]+/g) || [];
  const hideScope = hideClauses.join(' ');
  if (/\b(faq|faqs)\b/.test(hideScope)) sectionVisibility.faq = false;
  if (/\b(testimonial|testimonials|reviews)\b/.test(hideScope)) {
    sectionVisibility.testimonials = false;
  }
  if (/\b(service|services|pricing|packages)\b/.test(hideScope)) {
    sectionVisibility.services = false;
  }
  if (/\b(portfolio|gallery|photos)\b/.test(hideScope)) {
    sectionVisibility.portfolio = false;
  }
  if (/\b(product|products|shop)\b/.test(hideScope)) {
    sectionVisibility.products = false;
  }
  if (/\b(booking|form|contact)\b/.test(hideScope)) {
    sectionVisibility.booking = false;
  }
  if (/\bfooter\b/.test(hideScope)) {
    sectionVisibility.footer = false;
  }
  // Lean profile/bio card prompts hide heavy sections unless explicitly requested
  if (/\b(just|only)\b/.test(lower) && /\b(profile|bio card|link in bio|links)\b/.test(lower)) {
    sectionVisibility.services = false;
    sectionVisibility.testimonials = false;
    sectionVisibility.faq = false;
    sectionVisibility.products = false;
  }

  return {
    archetypeName: wantsAvatarGlass
      ? 'Atmospheric Glass Profile'
      : wantsSplitBleed
        ? '50/50 Editorial Split'
        : wantsTypoPoster
          ? 'Kinetic Typographic Poster'
          : wantsEditorialCover
            ? 'Moody Editorial Cover'
            : wantsTech
              ? 'Cyber Grid Studio'
              : wantsGirly
                ? 'Soft Velvet Atelier'
                : wantsBrutalist
                  ? 'Neo-Brutalist Craft'
                  : 'Bespoke Composable Layout',
    summary: `Built a custom ${heroLayout.replace('_', ' ')} layout${wantsNoNav ? ' with a clean headerless top' : ''} while keeping all sections composable in your Sections Layer.`,
    baseTemplateId,
    design: {
      heroLayout,
      navStyle: wantsNoNav ? 'none' : wantsDark || wantsGirly ? 'floating_pill' : 'classic',
      fontMood: wantsTech
        ? 'tech_mono'
        : wantsGirly
          ? 'soft_luxe'
          : wantsBrutalist || wantsTypoPoster
            ? 'artistic_grotesk'
            : wantsCorporate
              ? 'corporate_serif'
              : wantsMinimal
                ? 'modern_sans'
                : 'editorial_serif',
      cardStyle: wantsBrutalist
        ? 'brutalist'
        : wantsGirly
          ? 'soft_pill'
          : wantsCorporate
            ? 'corporate'
            : isDark
              ? 'glass'
              : 'elevated',
      backgroundPattern: wantsTech
        ? 'tech_grid'
        : wantsAvatarGlass
          ? 'iso_grid'
          : wantsSplitBleed
            ? 'wave_lines'
            : wantsBrutalist || wantsTypoPoster
              ? 'dot_matrix'
              : wantsGirly
                ? 'silk_mesh'
                : 'none',
      sectionTransition: wantsDark || wantsGirly ? 'glow_blend' : 'flat',
      galleryLayout: wantsBrutalist || wantsTech ? 'bento' : wantsGirly ? 'staggered' : 'grid',
      servicesLayout: wantsCorporate || wantsGirly ? 'card_grid' : 'editorial_list',
      buttonRadius: wantsBrutalist || wantsTypoPoster ? 'sharp' : wantsCorporate ? 'rounded' : 'pill',
      motionPreset: isDark ? 'cinematic' : 'editorial',
      atmosphere: wantsDark ? 'spotlight' : 'none',
      headlineStyle: wantsTech || wantsDark ? 'gradient' : 'solid',
      fontScale: wantsMinimal ? 'compact' : 'large',
      sectionSpacing: wantsMinimal ? 'airy' : 'normal',
      heroTextAlign: wantsAvatarGlass || wantsTypoPoster ? 'center' : 'left',
      backgroundColor,
      surfaceColor,
      textColor,
      accentColor,
    },
    sectionVisibility,
  };
}

/**
 * Applies an AI Architecture Plan cleanly onto a BusinessBlueprint:
 * - Strictly whitelists every design token and enforces WCAG contrast (>= 5.5:1)
 * - Preserves 100% of owner media, services, products, testimonials, FAQs, pages & WhatsApp
 * - Applies non-destructive sectionVisibility & sectionOrder (everything stays toggleable in Sections Layer)
 */
export function applyArchitectPlanToBlueprint(
  bp: BusinessBlueprint,
  rawPlan: Partial<AiArchitecturePlan>,
  options?: { keepBrandColor?: boolean; prompt?: string; saveToCustomLibrary?: boolean }
): {
  blueprint: BusinessBlueprint;
  archetypeName: string;
  savedCustomTemplateId?: string;
  changesApplied: string[];
} {
  const next: BusinessBlueprint = JSON.parse(JSON.stringify(bp));
  const changesApplied: string[] = [];

  const designIn = rawPlan.design || {};

  // Resolve background polarity & enforce safe WCAG contrast
  let bgHex = isValidHex(designIn.backgroundColor) ? designIn.backgroundColor.trim() : undefined;
  let surfaceHex = isValidHex(designIn.surfaceColor) ? designIn.surfaceColor.trim() : undefined;
  let textHex = isValidHex(designIn.textColor) ? designIn.textColor.trim() : undefined;
  let accentHex = isValidHex(designIn.accentColor) ? designIn.accentColor.trim() : undefined;

  if (options?.keepBrandColor && isValidHex(bp.profile?.brandColor)) {
    accentHex = bp.profile.brandColor.trim();
  }

  let baseTemplateId: TemplateEngineId = resolveTemplateEngineId(
    rawPlan.baseTemplateId || bp.templateId
  );
  if (bgHex) {
    const bgLum = hexLuminance(bgHex);
    if (bgLum < 0.22 && baseTemplateId !== 'noir-showcase') {
      baseTemplateId = 'noir-showcase';
    } else if (bgLum >= 0.45 && baseTemplateId === 'noir-showcase') {
      baseTemplateId = 'editorial-atelier';
    }
    if (textHex && contrastRatio(bgHex, textHex) < 5.5) {
      textHex = bgLum < 0.35 ? '#F8FAFC' : '#0F172A';
    }
    if (!textHex) {
      textHex = bgLum < 0.35 ? '#F8FAFC' : '#0F172A';
    }
    if (!surfaceHex) {
      surfaceHex = bgLum < 0.35 ? '#141722' : '#FFFFFF';
    }
  }

  const prevTpl = resolveTemplateEngineId(bp.templateId);
  const prevOverrides: TemplateDesignOverrides =
    next.templateDesignOverrides?.[prevTpl] || next.designOverrides || {};

  const nextOverrides: TemplateDesignOverrides = {
    ...prevOverrides,
  };

  if (designIn.heroLayout && VALID_HERO_LAYOUTS.has(designIn.heroLayout)) {
    nextOverrides.heroLayout = designIn.heroLayout;
    changesApplied.push(`Hero layout: ${designIn.heroLayout.replace(/_/g, ' ')}`);
  }
  if (designIn.navStyle && VALID_NAV_STYLES.has(designIn.navStyle)) {
    nextOverrides.navStyle = designIn.navStyle;
    changesApplied.push(
      designIn.navStyle === 'none' ? 'Header bar: hidden (clean edge-to-edge)' : `Header: ${designIn.navStyle.replace(/_/g, ' ')}`
    );
  }
  if (designIn.fontMood && VALID_FONT_MOODS.has(designIn.fontMood)) {
    nextOverrides.fontMood = designIn.fontMood;
  }
  if (designIn.cardStyle && VALID_CARD_STYLES.has(designIn.cardStyle)) {
    nextOverrides.cardStyle = designIn.cardStyle;
  }
  if (designIn.backgroundPattern && VALID_PATTERNS.has(designIn.backgroundPattern)) {
    nextOverrides.backgroundPattern = designIn.backgroundPattern;
  }
  if (designIn.sectionTransition && VALID_TRANSITIONS.has(designIn.sectionTransition)) {
    nextOverrides.sectionTransition = designIn.sectionTransition;
  }
  if (designIn.galleryLayout && VALID_GALLERY_LAYOUTS.has(designIn.galleryLayout)) {
    nextOverrides.galleryLayout = designIn.galleryLayout;
  }
  if (designIn.servicesLayout && VALID_SERVICES_LAYOUTS.has(designIn.servicesLayout)) {
    nextOverrides.servicesLayout = designIn.servicesLayout;
  }
  if (designIn.buttonRadius && VALID_BUTTON_RADII.has(designIn.buttonRadius)) {
    nextOverrides.buttonRadius = designIn.buttonRadius;
  }
  if (designIn.motionPreset && VALID_MOTIONS.has(designIn.motionPreset)) {
    nextOverrides.motionPreset = designIn.motionPreset;
  }
  if (designIn.atmosphere && VALID_ATMOSPHERES.has(designIn.atmosphere)) {
    nextOverrides.atmosphere = designIn.atmosphere;
  }
  if (designIn.headlineStyle === 'solid' || designIn.headlineStyle === 'gradient') {
    nextOverrides.headlineStyle = designIn.headlineStyle;
  }
  if (designIn.fontScale === 'compact' || designIn.fontScale === 'normal' || designIn.fontScale === 'large') {
    nextOverrides.fontScale = designIn.fontScale;
  }
  if (
    designIn.sectionSpacing === 'compact' ||
    designIn.sectionSpacing === 'normal' ||
    designIn.sectionSpacing === 'airy'
  ) {
    nextOverrides.sectionSpacing = designIn.sectionSpacing;
  }
  if (designIn.heroTextAlign === 'left' || designIn.heroTextAlign === 'center') {
    nextOverrides.heroTextAlign = designIn.heroTextAlign;
  }
  if (
    designIn.heroImageShape === 'arch' ||
    designIn.heroImageShape === 'rounded' ||
    designIn.heroImageShape === 'card' ||
    designIn.heroImageShape === 'circle'
  ) {
    nextOverrides.heroImageShape = designIn.heroImageShape;
  }
  if (typeof designIn.heroSlideshow === 'boolean') {
    nextOverrides.heroSlideshow = designIn.heroSlideshow;
  }
  if (typeof designIn.hideHeroImage === 'boolean') {
    nextOverrides.hideHeroImage = designIn.hideHeroImage;
  }
  if (bgHex) nextOverrides.backgroundColor = bgHex;
  if (surfaceHex) nextOverrides.surfaceColor = surfaceHex;
  if (textHex) nextOverrides.textColor = textHex;
  if (accentHex) nextOverrides.accentColor = accentHex;

  // Section ordering
  if (Array.isArray(rawPlan.sectionOrder) && rawPlan.sectionOrder.length > 0) {
    const cleanOrder: string[] = [];
    for (const rawKey of rawPlan.sectionOrder) {
      const k = String(rawKey || '').trim().toLowerCase();
      if (VALID_BODY_ORDER_KEYS.has(k) && !cleanOrder.includes(k)) {
        cleanOrder.push(k);
      }
    }
    if (cleanOrder.length > 0) {
      nextOverrides.sectionOrder = cleanOrder;
      changesApplied.push(`Section flow: ${cleanOrder.slice(0, 5).join(' → ')}`);
    }
  }

  // Non-destructive selective section visibility
  if (rawPlan.sectionVisibility && typeof rawPlan.sectionVisibility === 'object') {
    const vis = { ...(next.sectionVisibility || {}) };
    const hiddenNames: string[] = [];
    const shownNames: string[] = [];
    for (const [rawKey, val] of Object.entries(rawPlan.sectionVisibility)) {
      if (typeof val !== 'boolean') continue;
      const key = rawKey.trim().toLowerCase() as ArchitectCoreSectionKey;
      if (!VALID_SECTION_KEYS.has(key)) continue;
      if (key === 'hero') continue; // Never hide the hero by accident
      vis[key] = val;
      if (val === false) hiddenNames.push(key);
      else shownNames.push(key);
    }
    next.sectionVisibility = vis;
    if (hiddenNames.length > 0) {
      changesApplied.push(`Hidden (reversible in Sections): ${hiddenNames.join(', ')}`);
    }
    if (shownNames.length > 0 && hiddenNames.length === 0) {
      changesApplied.push(`Enabled sections: ${shownNames.join(', ')}`);
    }
  }

  // Optional tailored hero copy (preserve existing if blank; strip accidental Markdown asterisks)
  if (rawPlan.copy && typeof rawPlan.copy === 'object') {
    next.customCopy = { ...(next.customCopy || {}) };
    if (typeof rawPlan.copy.headline === 'string' && rawPlan.copy.headline.trim()) {
      next.customCopy.headline = cleanPlainCopy(rawPlan.copy.headline, 140);
    }
    if (typeof rawPlan.copy.subheadline === 'string' && rawPlan.copy.subheadline.trim()) {
      next.customCopy.subheadline = cleanPlainCopy(rawPlan.copy.subheadline, 280);
    }
    if (typeof rawPlan.copy.heroBadge === 'string' && rawPlan.copy.heroBadge.trim()) {
      next.customCopy.heroBadge = cleanPlainCopy(rawPlan.copy.heroBadge, 80);
    }
    if (typeof rawPlan.copy.primaryCta === 'string' && rawPlan.copy.primaryCta.trim()) {
      next.customCopy.primaryCta = cleanPlainCopy(rawPlan.copy.primaryCta, 48);
    }
  }

  // Optional composable custom sections (max 2, deduped by title, fully editable & deletable)
  if (Array.isArray(rawPlan.customSections) && rawPlan.customSections.length > 0) {
    const existing = Array.isArray(next.customSections) ? [...next.customSections] : [];
    const addedTitles: string[] = [];
    for (const sec of rawPlan.customSections.slice(0, 2)) {
      if (!sec || typeof sec.title !== 'string' || !sec.title.trim()) continue;
      if (!VALID_CUSTOM_LAYOUTS.has(sec.layout)) continue;
      const titleClean = sec.title.trim().slice(0, 90);
      const alreadyExists = existing.some(
        (e) => e.title.trim().toLowerCase() === titleClean.toLowerCase()
      );
      if (alreadyExists) continue;
      const slug = titleClean
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 28);
      const newBlock: BlueprintCustomSection = {
        id: `ai-arch-${slug || Date.now().toString(36)}`,
        title: titleClean,
        layout: sec.layout,
        ...(sec.eyebrow ? { eyebrow: String(sec.eyebrow).trim().slice(0, 60) } : {}),
        ...(sec.subtitle ? { subtitle: String(sec.subtitle).trim().slice(0, 180) } : {}),
        ...(sec.body ? { body: String(sec.body).trim().slice(0, 500) } : {}),
        ...(sec.ctaText ? { ctaText: String(sec.ctaText).trim().slice(0, 48) } : {}),
        ...(sec.ctaHref ? { ctaHref: String(sec.ctaHref).trim().slice(0, 120) } : {}),
        ...(Array.isArray(sec.items) && sec.items.length > 0
          ? {
              items: sec.items.slice(0, 6).map((it) => ({
                label: String(it?.label || '').trim().slice(0, 80),
                detail: String(it?.detail || '').trim().slice(0, 200),
                ...(it?.icon ? { icon: String(it.icon).trim().slice(0, 32) } : {}),
                ...(it?.tag ? { tag: String(it.tag).trim().slice(0, 32) } : {}),
              })),
            }
          : {}),
      };
      existing.push(newBlock);
      addedTitles.push(titleClean);
    }
    if (addedTitles.length > 0) {
      next.customSections = existing;
      next.sectionVisibility = { ...(next.sectionVisibility || {}), custom: true };
      changesApplied.push(`Added composable block${addedTitles.length > 1 ? 's' : ''}: ${addedTitles.join(', ')}`);
    }
  }

  // Keep sectionVisibility.navbar and navStyle 100% unified so Sections Layer & Insert Section stay in sync
  if (nextOverrides.navStyle === 'none') {
    next.sectionVisibility = { ...(next.sectionVisibility || {}), navbar: false };
  } else if (next.sectionVisibility?.navbar === false) {
    nextOverrides.navStyle = 'none';
  } else if (designIn.navStyle && VALID_NAV_STYLES.has(designIn.navStyle)) {
    next.sectionVisibility = { ...(next.sectionVisibility || {}), navbar: true };
  }

  // Clear bespokeHero if the architect explicitly chose a native structural hero shell
  if (designIn.heroLayout && VALID_HERO_LAYOUTS.has(designIn.heroLayout) && next.bespokeHero) {
    delete next.bespokeHero;
  }

  const hasStructuralChange = Boolean(
    (designIn.heroLayout && VALID_HERO_LAYOUTS.has(designIn.heroLayout)) ||
      (rawPlan.baseTemplateId && resolveTemplateEngineId(rawPlan.baseTemplateId) !== prevTpl)
  );
  next.templateId = baseTemplateId;
  next.templatePresetId = hasStructuralChange ? undefined : bp.templatePresetId;
  next.designOverrides = nextOverrides;
  next.templateDesignOverrides = {
    ...(next.templateDesignOverrides || {}),
    [baseTemplateId]: nextOverrides,
  };
  next.updatedAt = new Date().toISOString();

  const archetypeName =
    typeof rawPlan.archetypeName === 'string' && rawPlan.archetypeName.trim()
      ? rawPlan.archetypeName.trim().slice(0, 60)
      : 'AI Custom Architecture';

  let finalBlueprint = next;
  let savedCustomTemplateId: string | undefined;
  if (options?.saveToCustomLibrary === true) {
    const customPreset = snapshotCurrentBlueprintAsCustomTemplate(next, {
      name: archetypeName,
      vibe: 'AI Custom',
      prompt: options?.prompt,
    });
    finalBlueprint = saveCustomTemplateToBlueprint(next, customPreset);
    savedCustomTemplateId = customPreset.id;
  }

  return {
    blueprint: finalBlueprint,
    archetypeName,
    savedCustomTemplateId,
    changesApplied:
      changesApplied.length > 0
        ? changesApplied
        : [`Applied "${archetypeName}" composable architecture`],
  };
}

/**
 * Generates a complete Composable Site Architecture Plan using Gemini structured JSON output.
 * Falls back cleanly to deterministic keyword architecture if AI is unreachable.
 */
export async function generateArchitectPlanWithGemini(
  prompt: string,
  bp: BusinessBlueprint,
  options?: { keepBrandColor?: boolean }
): Promise<{ plan: AiArchitecturePlan; model: string; source: 'gemini' | 'deterministic' }> {
  const genAI = getGeminiClient();
  if (!genAI) {
    return {
      plan: buildDeterministicArchitectPlan(prompt, bp),
      model: 'deterministic',
      source: 'deterministic',
    };
  }

  const systemInstruction = `You are Cuzmify's Lead Website Architect.
Instead of writing fragile raw HTML/CSS, you design bespoke, world-class, Carrd-to-Awwwards caliber websites by composing Cuzmify's native Composable Engine tokens and sections.
Every site you design remains 100% editable, reorderable, mobile-responsive, and lossless inside Cuzmify's Sections Layer.

AVAILABLE STRUCTURAL PRIMITIVES:
- baseTemplateId: "editorial-atelier" (light editorial/luxury) | "noir-showcase" (dark/moody/cyber/glass) | "modern-studio" (crisp/corporate/brutalist/poster)
- heroLayout:
  * "split_bleed": 50/50 full-viewport edge-to-edge photo on left, crisp whitespace + title + circular social icons + CTA on right (ideal with navStyle="none" and backgroundPattern="wave_lines")
  * "avatar_glass": Full-bleed blurred atmospheric cover backdrop, crisp circular portrait/logo, refined centered title, and frosted glass pill dock holding CTA + circular white social icons (ideal with navStyle="none", baseTemplateId="noir-showcase", backgroundPattern="iso_grid")
  * "typo_poster": Pure zero-photo kinetic typography poster with subtle radiating geometric lines and massive italic display headline (ideal with navStyle="none" for launches, agencies, bold minimalist statements)
  * "editorial_cover": Full-bleed moody cover photo with asymmetric directional gradient, bold left-aligned uppercase display title, monospace role line, thin hairline divider, bio, and inline social icons (ideal with navStyle="none")
  * "full_bleed": Full-screen cinematic hero with floating headline and scroll cue
  * "poster": Oversized sculptural headline bar over asymmetric media split
  * "minimal_card": Ultra-clean understated hairline card hero with generous whitespace
  * "centered": Magazine cover centered stack with showcase frame below
  * "asymmetric": Editorial offset split
  * "split": Classic 2-column side-by-side
- navStyle: "none" (headerless art/profile/split/poster sites — strongly preferred when user wants minimal, Carrd-like, split, profile, or poster vibes) | "floating_pill" | "centered" | "classic"
- fontMood: "editorial_serif" | "soft_luxe" (Playfair + DM Sans) | "modern_sans" | "tech_mono" (Space Grotesk + JetBrains Mono) | "artistic_grotesk" (Syne + Inter) | "corporate_serif" (DM Serif Display + Inter) | "bold_display"
- cardStyle: "solid" | "glass" | "elevated" | "editorial" | "brutalist" | "soft_pill" | "framed" | "corporate"
- backgroundPattern: "none" | "wave_lines" | "iso_grid" | "tech_grid" | "dot_matrix" | "silk_mesh" | "editorial_lines"
- sectionTransition: "flat" | "curve" | "wave" | "diagonal" | "glow_blend"
- galleryLayout: "grid" | "list" | "bento" | "staggered" | "filmstrip"
- servicesLayout: "editorial_list" | "card_grid" | "compact_menu"
- buttonRadius: "pill" | "rounded" | "sharp"
- motionPreset: "none" | "subtle" | "editorial" | "cinematic"
- atmosphere: "none" | "cinematic_glow" | "film_grain" | "spotlight"
- headlineStyle: "solid" | "gradient"

SELECTIVE SECTION COMPOSITION:
- Core sections: "navbar", "hero", "portfolio", "services", "products", "custom", "testimonials", "faq", "booking", "footer".
- Set sectionVisibility[key] = false for sections the user explicitly wants to skip/hide OR sections that clash with a lean requested format (e.g. a minimal personal bio card or link-in-bio page). Always keep hero=true. Never hide sections the user asked to include!
- Set sectionOrder to arrange body sections intentionally (e.g. ["hero","portfolio","booking"] or ["hero","products","services","booking"]).
- Optionally include 0–2 native customSections ("stats_strip", "process_steps", "checklist", "banner_cta", "social_bar", "split_feature", "cards") ONLY when they genuinely elevate the user's request. NEVER invent fake prices, street addresses, or fake client testimonials!
- Always ensure high WCAG contrast (>= 7:1) between backgroundColor and textColor.
- For "split_bleed", omit heroImageShape (or use "card") for a crisp edge-to-edge 50/50 split; only set heroImageShape="circle" or "arch" when the user explicitly wants a padded circular/arch portrait frame inside the left panel.
- NEVER use Markdown syntax (*asterisks*, **bold**, or _underscores_) inside copy.headline, copy.subheadline, copy.heroBadge, or copy.primaryCta — always write clean plain text.
${options?.keepBrandColor && bp.profile?.brandColor ? `- IMPORTANT: Keep the user's signature brand accent color "${bp.profile.brandColor}" as design.accentColor.` : ''}

Return STRICT valid JSON matching this schema:
{
  "archetypeName": "Short 2-4 word style name",
  "summary": "1 concise sentence explaining the design choices",
  "baseTemplateId": "editorial-atelier" | "noir-showcase" | "modern-studio",
  "design": {
    "heroLayout": "...",
    "navStyle": "...",
    "fontMood": "...",
    "cardStyle": "...",
    "backgroundPattern": "...",
    "sectionTransition": "...",
    "galleryLayout": "...",
    "servicesLayout": "...",
    "buttonRadius": "...",
    "motionPreset": "...",
    "atmosphere": "...",
    "headlineStyle": "...",
    "fontScale": "compact" | "normal" | "large",
    "sectionSpacing": "compact" | "normal" | "airy",
    "heroTextAlign": "left" | "center",
    "heroImageShape": "arch" | "rounded" | "card" | "circle",
    "heroSlideshow": boolean,
    "backgroundColor": "#RRGGBB",
    "surfaceColor": "#RRGGBB",
    "textColor": "#RRGGBB",
    "accentColor": "#RRGGBB"
  },
  "sectionVisibility": { "services": true, "portfolio": true, ... },
  "sectionOrder": ["hero", "portfolio", "services", "booking"],
  "copy": {
    "headline": "optional crisp headline only if user asked to rewrite or if current is generic",
    "subheadline": "optional concise subheadline",
    "heroBadge": "optional short eyebrow",
    "primaryCta": "optional CTA label"
  },
  "customSections": []
}`;

  const userContext = `BUSINESS CONTEXT:
- Brand Name: ${bp.profile?.name || 'My Studio'}
- Category / Niche: ${bp.profile?.category || bp.nicheId}
- City: ${bp.profile?.city || '(not set)'}
- Saved Brand Color: ${bp.profile?.brandColor || '(auto)'}
- Current Headline: ${bp.customCopy?.headline || bp.profile?.tagline || '(default)'}
- Services count: ${bp.modules?.services?.items?.length || 0}
- Products count: ${bp.modules?.products?.items?.length || 0}
- Portfolio photos: ${bp.mediaVault?.length || 0}
- Testimonials: ${bp.testimonials?.length || 0}
- FAQs: ${bp.faqs?.length || 0}

USER DESIGN REQUEST:
"${prompt}"`;

  const models = getOrderedGeminiModels();
  for (const modelName of models) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.45,
          maxOutputTokens: 2048,
        },
      });
      const result = await generateContentWithTimeout(model, userContext, 15_000, modelName);
      markGeminiModelHealthy(modelName);
      const rawText = result.response.text().trim();
      const cleaned = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();
      const parsed = JSON.parse(cleaned) as AiArchitecturePlan;
      if (parsed && typeof parsed === 'object' && parsed.design) {
        return { plan: parsed, model: modelName, source: 'gemini' };
      }
    } catch (err) {
      if (isTransientGeminiError(err)) markGeminiModelDegraded(modelName);
      console.warn(`[AI Architect] Model ${modelName} failed:`, (err as Error)?.message || err);
    }
  }

  return {
    plan: buildDeterministicArchitectPlan(prompt, bp),
    model: 'deterministic',
    source: 'deterministic',
  };
}
