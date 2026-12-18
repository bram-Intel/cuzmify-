import { SchemaType, type FunctionDeclaration } from '@google/generative-ai';
import {
  BLUEPRINT_CUSTOM_SECTION_LAYOUTS,
  BLUEPRINT_INJECTION_SLOTS,
  normalizePageSlug,
  SUPPORTED_CURRENCIES,
  type BlueprintCustomEnquiryField,
  type BlueprintCustomSection,
  type BlueprintCustomSectionLayout,
  type BlueprintPage,
  type BlueprintSlotId,
  type BusinessBlueprint,
  type CurrencyCode,
  type ServicePriceMode,
  type SocialLinkItem,
  type TemplateDesignOverrides,
} from '@/core/blueprint-schema';
import {
  buildSocialPlatformUrl,
  CZ_SOCIAL_ICONS,
  CZ_SOCIAL_PLATFORM_NAMES,
  CZ_UI_ICONS,
  resolveCzIconName,
  type SocialPlatform,
} from '@/core/icon-registry';
import { resolveNicheBlueprint } from '@/core/niche-blueprints';
import {
  resolveBlueprintLogoUrl,
  resolveBlueprintSocialMap,
  resolveBlueprintSocialUrl,
  resolveTemplateEngineId,
  TEMPLATE_ENGINES,
} from '@/core/template-engines';
import {
  applyTemplatePresetToBlueprint,
  detectActivePreset,
  findTemplatePreset,
  TEMPLATE_PRESETS,
} from '@/core/template-presets';
import { FREE_PLAN_SERVICE_LIMIT } from '@/lib/billing-constants';
import {
  getAssetPosterUrl,
  getAssetRenderSource,
  isVideoMediaUrl,
  resolveAssetMediaKind,
} from '@/core/media-utils';
import { inspectRenderedSite, type SiteAccountMeta } from './site-inspector';

export interface McpToolProperty {
  type: 'string' | 'number' | 'boolean' | 'array';
  description: string;
  enum?: string[];
  items?: {
    type: 'string' | 'object';
    properties?: Record<string, { type: 'string'; description: string }>;
  };
}

export interface McpToolAnnotations {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  idempotentHint: boolean;
  openWorldHint: boolean;
}

export interface McpToolDefinition {
  name: string;
  description: string;
  annotations: McpToolAnnotations;
  inputSchema: {
    type: 'object';
    properties: Record<string, McpToolProperty>;
    required?: string[];
  };
}

const READ_ONLY_ANNOTATIONS: McpToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const MUTATE_IDEMPOTENT_ANNOTATIONS: McpToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const MUTATE_NON_IDEMPOTENT_ANNOTATIONS: McpToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: true,
};

const DESTRUCTIVE_ANNOTATIONS: McpToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: true,
};

export const CUZMIFY_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'get_site_blueprint',
    description:
      'Read-only. Returns editable website data and content inventory: active templateId, publish status (draft or live), liveUrl, services, products, mediaItems (photoNumber and id), pages, customSections, FAQs, testimonials, copy overrides, SEO config, active injection slot names, and accountSites. Pass siteId to inspect a specific site with full contact fields; omit siteId for the default site summary.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID from accountSites; omit for the default site.' },
      },
    },
  },
  {
    name: 'inspect_rendered_page',
    description:
      'Read-only visual and DOM audit of the rendered website: CSS palette, WCAG contrast ratios, effective per-device design tokens (mobile/tablet/desktop), section DOM tree, skipped sections, media inventory, SEO score, and QA warnings. Defaults: viewport="all", includeHtml=false, includeCss=false, includeImages=true.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        viewport: {
          type: 'string',
          description: 'Focus effective breakpoint telemetry on all, mobile, tablet, or desktop (default: "all").',
          enum: ['all', 'mobile', 'tablet', 'desktop'],
        },
        includeHtml: {
          type: 'boolean',
          description: 'Include full compiled rendered HTML string (default: false; output can be large).',
        },
        includeCss: {
          type: 'boolean',
          description: 'Include full compiled rendered CSS string (default: false; output can be large).',
        },
        includeImages: {
          type: 'boolean',
          description: 'Include Media Vault image blocks alongside audit report for multimodal clients (default: true).',
        },
      },
    },
  },
  {
    name: 'update_business_profile',
    description:
      'Partially updates business identity, primary Hero headline and bio, and social media links (name, headline, bio, city, country, currency, email, instagramHandle, socialLinks). Omitted fields remain unchanged. Configured socialLinks render official brand SVG icons in the footer and social_bar blocks.',
    annotations: DESTRUCTIVE_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID (external MCP).' },
        name: { type: 'string', description: 'Business / studio name.' },
        headline: { type: 'string', description: 'Main Hero <h1> headline shown at the top of the website.' },
        bio: { type: 'string', description: 'Main Hero subheadline / business bio description.' },
        city: { type: 'string', description: 'City or service area (e.g. Lagos, Abuja, London).' },
        country: { type: 'string', description: 'Country name.' },
        currency: {
          type: 'string',
          description: '3-letter currency code.',
          enum: ['NGN', 'USD', 'GBP', 'EUR', 'KES', 'ZAR', 'CAD', 'AED'],
        },
        email: { type: 'string', description: 'Public business contact email.' },
        instagramHandle: { type: 'string', description: 'Instagram username without @.' },
        brandColor: {
          type: 'string',
          description:
            'Optional owner signature brand accent hex color (e.g. "#C95B7A", "#0D5771") preserved when switching templates with keepBrandColors=true. Pass "" to clear.',
        },
        logoUrl: {
          type: 'string',
          description: 'Public https:// brand logo URL (rendered automatically in navbar, footer & {{brand_logo}} tokens). Pass "" to remove logo.',
        },
        logoPhotoNumber: {
          type: 'number',
          description: 'Optional 1-based photoNumber from mediaItems to set as the brand logo.',
        },
        socialLinks: {
          type: 'array',
          description:
            'Social media links rendered with crisp official SVG icons in the footer and social_bar sections. Each item has platform (instagram, tiktok, whatsapp, x, youtube, facebook, snapchat, threads, pinterest, linkedin, telegram, behance, dribbble, spotify, googlemaps, linktree, website) and url or handle.',
          items: {
            type: 'object',
            properties: {
              platform: { type: 'string', description: 'Social platform slug (e.g. instagram, tiktok, youtube, x, whatsapp, facebook, linkedin).' },
              url: { type: 'string', description: 'Full https:// profile URL or @handle.' },
              handle: { type: 'string', description: 'Optional display handle (e.g. @glambysara).' },
              label: { type: 'string', description: 'Optional custom button label.' },
            },
          },
        },
      },
    },
  },
  {
    name: 'customize_template_copy',
    description:
      'Partially updates template labels, badges, CTA button labels, and section headings (heroBadge, primaryCta, submitButtonText, servicesHeading, portfolioHeading, enquiryHeading, etc.) without resetting omitted fields.',
    annotations: DESTRUCTIVE_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        heroBadge: { type: 'string', description: 'Small uppercase eyebrow badge above the Hero headline.' },
        primaryCta: { type: 'string', description: 'Main booking/navbar CTA button label (e.g. Reserve Your Date).' },
        servicesEyebrow: { type: 'string', description: 'Eyebrow text above the Services heading.' },
        servicesHeading: { type: 'string', description: 'Services section main heading.' },
        serviceItemCta: { type: 'string', description: 'Action button text inside each service row/card.' },
        portfolioEyebrow: { type: 'string', description: 'Eyebrow text above the Portfolio/Gallery heading.' },
        portfolioHeading: { type: 'string', description: 'Portfolio/Gallery section main heading.' },
        enquiryEyebrow: { type: 'string', description: 'Eyebrow label above booking/enquiry heading.' },
        enquiryHeading: { type: 'string', description: 'Booking/Enquiry section heading.' },
        enquirySubheading: { type: 'string', description: 'Short instruction right below the booking heading.' },
        submitButtonText: { type: 'string', description: 'Exact booking/enquiry submit button label (e.g. Send Enquiry →, Order via WhatsApp →).' },
        testimonialsHeading: { type: 'string', description: 'Heading for client testimonials section.' },
        faqHeading: { type: 'string', description: 'Heading for FAQ section.' },
      },
    },
  },
  {
    name: 'customize_template_design',
    description:
      'Partially updates visual design tokens: brand palette colors, button corners/icons/colors, 7 typography moods, 10 structural hero shells (including 50/50 split_bleed, avatar_glass, typo_poster, editorial_cover, poster), auto-playing hero slideshow, headerless navStyle="none", 8 card archetypes, 7 pure-CSS background patterns, organic SVG section transitions, testimonials layout, scroll/ambient motion presets, device-scoped spacing overrides, and optional scoped customCss.',
    annotations: DESTRUCTIVE_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        device: {
          type: 'string',
          description: 'Target screen scope for layout/padding/hero sizing overrides ("all" default, or isolate strictly to "mobile", "tablet", or "desktop").',
          enum: ['all', 'mobile', 'tablet', 'desktop'],
        },
        accentColor: { type: 'string', description: 'Hex brand accent color (e.g. #D97706, #0D5771, #E11D48).' },
        backgroundColor: { type: 'string', description: 'Hex page background color (e.g. #FAF7F2, #09090B).' },
        surfaceColor: { type: 'string', description: 'Hex card/panel surface color (e.g. #FFFFFF, #18181B).' },
        textColor: { type: 'string', description: 'Hex primary text color (e.g. #1C1917, #FAFAFA).' },
        buttonRadius: {
          type: 'string',
          description: 'Corner style for buttons and CTAs.',
          enum: ['pill', 'rounded', 'sharp'],
        },
        submitButtonIcon: {
          type: 'string',
          description: 'Icon rendered on the booking form submit button (.cz-submit-btn): "whatsapp" shows WhatsApp SVG even before phone setup.',
          enum: ['auto', 'whatsapp', 'sparkles', 'calendar', 'none'],
        },
        submitButtonColor: {
          type: 'string',
          description: 'Hex background color override for the booking submit button (e.g. #25D366, #0D5771).',
        },
        customCss: {
          type: 'string',
          description: 'Style-only scoped CSS rules targeting existing elements without adding HTML DOM nodes. Pass "" to clear.',
        },
        fontMood: {
          type: 'string',
          description:
            'Typography pairing mood: "editorial_serif", "modern_sans", "bold_display", "tech_mono" (Space Grotesk + JetBrains Mono), "soft_luxe" (romantic soft serif), "artistic_grotesk" (high-contrast art display), or "corporate_serif" (executive editorial).',
          enum: [
            'editorial_serif',
            'modern_sans',
            'bold_display',
            'tech_mono',
            'soft_luxe',
            'artistic_grotesk',
            'corporate_serif',
          ],
        },
        heroLayout: {
          type: 'string',
          description:
            'Structural Hero shell: "split_bleed" (50/50 edge-to-edge photo split), "avatar_glass" (blurred cover + circular avatar + frosted glass social dock), "typo_poster" (kinetic display typography + radiating strokes), "editorial_cover" (full-bleed moody cover + left editorial copy), "poster" (bold streetwear drop poster), "full_bleed" (cinema cover), "centered" (magazine cover), "asymmetric", "split", or "minimal_card".',
          enum: [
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
          ],
        },
        heroSlideshow: {
          type: 'boolean',
          description: 'Enable smooth automatic multi-photo crossfade slideshow in the Hero banner using Media Vault photos.',
        },
        heroSlideshowIntervalSec: {
          type: 'number',
          description: 'Seconds between Hero slideshow transitions (3 to 10, default: 4).',
        },
        servicesLayout: {
          type: 'string',
          description: 'Services section structural presentation ("editorial_list", "card_grid", or "compact_menu").',
          enum: ['editorial_list', 'card_grid', 'compact_menu'],
        },
        testimonialsLayout: {
          type: 'string',
          description: 'Client testimonials layout: "grid" (standard cards), "carousel" (swipeable showcase), or "marquee" (continuous editorial ticker).',
          enum: ['grid', 'carousel', 'marquee'],
        },
        heroTextAlign: {
          type: 'string',
          description: 'Align Hero headline, bio & CTA buttons left or centered (great for mobile isolation).',
          enum: ['left', 'center'],
        },
        hideHeroImage: {
          type: 'boolean',
          description: 'Hide or show the hero image container cleanly on the chosen device scope.',
        },
        fontScale: {
          type: 'string',
          description: 'Headline display scale on the target device.',
          enum: ['compact', 'normal', 'large'],
        },
        pagePaddingX: {
          type: 'string',
          description: 'Horizontal page margin/padding preset on the target device.',
          enum: ['compact', 'normal', 'spacious'],
        },
        sectionSpacing: {
          type: 'string',
          description: 'Vertical padding rhythm between sections on the target device.',
          enum: ['compact', 'normal', 'airy'],
        },
        heroImageAspect: {
          type: 'string',
          description: 'Hero image frame aspect ratio.',
          enum: ['auto', 'square', 'landscape', 'portrait', 'wide'],
        },
        heroImageMaxHeight: {
          type: 'number',
          description: 'Maximum height in pixels for the Hero image frame (140 to 680).',
        },
        heroImageShape: {
          type: 'string',
          description: 'Corner silhouette for the Hero image card.',
          enum: ['arch', 'rounded', 'card', 'circle'],
        },
        heroImageFit: {
          type: 'string',
          description: 'Image fitting inside the Hero frame ("contain" fits logos/icons cleanly without cropping).',
          enum: ['cover', 'contain'],
        },
        galleryColumns: {
          type: 'number',
          description: 'Portfolio gallery grid columns (1 to 4).',
        },
        galleryLimit: {
          type: 'number',
          description: 'Maximum number of portfolio gallery items to render in HTML (1 to 12, default: 12) so excess vault items are omitted cleanly without loading in the background.',
        },
        servicesColumns: {
          type: 'number',
          description: 'Services grid columns (1 to 3).',
        },
        navStyle: {
          type: 'string',
          description:
            'Responsive Navbar layout style: "classic" (brand left, links center, CTA right), "centered" (editorial centered logo), "floating_pill" (glassmorphic floating pill bar), or "none" (headerless full-viewport landing mode; automatically syncs sectionVisibility.navbar=false).',
          enum: ['classic', 'centered', 'floating_pill', 'none'],
        },
        backgroundPattern: {
          type: 'string',
          description:
            'Subtle pure-CSS architectural background texture: "none", "wave_lines" (organic flowing contours), "iso_grid" (isometric diamond mesh), "tech_grid" (36px glowing grid), "dot_matrix" (artistic dot field), "silk_mesh" (warm silk gradient), or "editorial_lines" (fine print rules).',
          enum: ['none', 'wave_lines', 'iso_grid', 'tech_grid', 'dot_matrix', 'silk_mesh', 'editorial_lines'],
        },
        atmosphere: {
          type: 'string',
          description:
            'Cinematic page atmosphere overlay: "none", "cinematic_glow" (ambient accent radial glow), "film_grain" (subtle cinema grain), or "spotlight" (ambient glow + grain).',
          enum: ['none', 'cinematic_glow', 'film_grain', 'spotlight'],
        },
        headlineStyle: {
          type: 'string',
          description: 'Hero H1 typography fill: "solid" (default) or "gradient" (smooth ink-to-accent gradient).',
          enum: ['solid', 'gradient'],
        },
        imageHoverZoom: {
          type: 'boolean',
          description: 'Enable smooth GPU hover zoom on portfolio/service/product photos and subtle accent button lift.',
        },
        sectionDividers: {
          type: 'string',
          description: 'Divider line between sections: "subtle" (default), "accent_hairline" (tinted accent hairline + selection tint), or "none".',
          enum: ['subtle', 'accent_hairline', 'none'],
        },
        sectionTransition: {
          type: 'string',
          description:
            'Organic architectural transition between alternating tonal section bands: "flat" (default), "curve" (sweeping curved SVG arch), "wave" (fluid S-wave ribbon), "diagonal" (editorial angled cut), or "glow_blend" (borderless radial light veil).',
          enum: ['flat', 'curve', 'wave', 'diagonal', 'glow_blend'],
        },
        galleryLayout: {
          type: 'string',
          description:
            'Portfolio gallery structural layout: "grid" (standard), "list" (editorial single-column media+details rows), "bento" (asymmetric 2x2 hero feature tile + curated frames), "staggered" (editorial vertical rhythm with hover float), or "filmstrip" (horizontal cinema reel).',
          enum: ['grid', 'list', 'bento', 'staggered', 'filmstrip'],
        },
        galleryAspect: {
          type: 'string',
          description: 'Portfolio gallery card frame aspect ratio: "auto", "3/4", "1/1", "4/3", or "16/9".',
          enum: ['auto', '3/4', '1/1', '4/3', '16/9'],
        },
        servicesLimit: {
          type: 'number',
          description: 'Optional maximum number of services displayed (1-30).',
        },
        productsLayout: {
          type: 'string',
          description: 'Products section display mode: "grid" or "list".',
          enum: ['grid', 'list'],
        },
        productsLimit: {
          type: 'number',
          description: 'Maximum number of products shown (1-24).',
        },
        productsColumns: {
          type: 'number',
          description: 'Products grid column count on desktop (1-4).',
        },
        productsMobileColumns: {
          type: 'number',
          description: 'Products grid column count on mobile phones (1 or 2).',
        },
        testimonialsLimit: {
          type: 'number',
          description: 'Maximum number of testimonials displayed (1-12).',
        },
        faqLimit: {
          type: 'number',
          description: 'Maximum number of FAQs displayed (1-15).',
        },
        gallerySize: {
          type: 'string',
          description: 'Portfolio gallery card & section scale: "compact" (smaller thumbnails), "normal", or "large".',
          enum: ['compact', 'normal', 'large'],
        },
        servicesSize: {
          type: 'string',
          description: 'Services cards/rows scale: "compact" (smaller cards), "normal", or "large".',
          enum: ['compact', 'normal', 'large'],
        },
        hideServiceImages: {
          type: 'boolean',
          description: 'Hide photos on service cards/rows for a sleeker compact price list.',
        },
        productsSize: {
          type: 'string',
          description: 'Products cards scale: "compact", "normal", or "large".',
          enum: ['compact', 'normal', 'large'],
        },
        testimonialsSize: {
          type: 'string',
          description: 'Testimonials cards scale: "compact", "normal", or "large".',
          enum: ['compact', 'normal', 'large'],
        },
        faqSize: {
          type: 'string',
          description: 'FAQ accordion scale: "compact", "normal", or "large".',
          enum: ['compact', 'normal', 'large'],
        },
        bookingSize: {
          type: 'string',
          description: 'Booking form shell scale: "compact", "normal", or "large".',
          enum: ['compact', 'normal', 'large'],
        },
        cardStyle: {
          type: 'string',
          description:
            'Surface archetype across services, testimonials, FAQs, products, and booking cards: "solid", "glass" (frosted glassmorphism), "elevated" (sculptural depth shadows), "editorial" (borderless hairline), "brutalist" (hard-offset art frames), "soft_pill" (plush rounded rose/pastel cards), "framed" (gilded double-hairline gallery frame), or "corporate" (crisp top-accented executive cards).',
          enum: ['solid', 'glass', 'elevated', 'editorial', 'brutalist', 'soft_pill', 'framed', 'corporate'],
        },
        motionPreset: {
          type: 'string',
          description:
            'Site-wide scroll reveal animation & ambient atmosphere intensity: "none" (static, zero entrance animations), "subtle" (gentle fade-up reveals), "editorial" (staggered smooth choreography), or "cinematic" (drifting ambient light orbs + dramatic scroll entrances + silky media motion).',
          enum: ['none', 'subtle', 'editorial', 'cinematic'],
        },
        resetToDefaults: {
          type: 'boolean',
          description: 'Set true to clear custom overrides for the active template (or just the targeted device scope).',
        },
      },
    },
  },
  {
    name: 'reorder_sections',
    description:
      'Set the top-to-bottom section order for the active template (hero, services, products, portfolio, custom, testimonials, faq, booking). Missing keys are appended automatically.',
    annotations: MUTATE_IDEMPOTENT_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        order: {
          type: 'array',
          description: 'Ordered list of section keys: hero, services, products, portfolio, custom, testimonials, faq, booking.',
          items: { type: 'string' },
        },
      },
      required: ['order'],
    },
  },
  {
    name: 'upsert_custom_section',
    description:
      'Creates, updates, or removes (remove=true) a standalone content section on the Home page or on a specific sub-page (via pageSlug). Supports 14 structured layouts (split_feature, media_embed, cards, process_steps, ticker_strip, checklist, hours_info, banner_cta, social_bar, before_after, stats_strip, tabs, countdown_banner, custom_html). Matches by id first, then case-insensitive title.',
    annotations: MUTATE_NON_IDEMPOTENT_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        pageSlug: { type: 'string', description: 'Optional sub-page slug (e.g. "about") to add/update/remove a section on that page instead of Home.' },
        id: { type: 'string', description: 'Existing custom section ID to update or remove (matched before title).' },
        title: { type: 'string', description: 'Section heading (e.g. Our Story, Studio Location, Pricing Tiers, Transformation Showcase).' },
        eyebrow: { type: 'string', description: 'Optional small label above title.' },
        subtitle: { type: 'string', description: 'Optional intro paragraph below title.' },
        body: { type: 'string', description: 'Optional multi-line narrative copy for layout="split_feature".' },
        layout: {
          type: 'string',
          description: 'Presentation layout for this section.',
          enum: [...BLUEPRINT_CUSTOM_SECTION_LAYOUTS],
        },
        imageUrl: { type: 'string', description: 'Image or video URL for layout="split_feature" or "media_embed".' },
        photoNumber: { type: 'number', description: 'Optional 1-based photoNumber from mediaItems for layout="split_feature" or "media_embed".' },
        mediaSide: { type: 'string', description: 'Media column placement for layout="split_feature" ("left" or "right").', enum: ['left', 'right'] },
        embedUrl: { type: 'string', description: 'YouTube, Vimeo, Google Maps, or Spotify URL for layout="media_embed".' },
        aspectRatio: { type: 'string', description: 'Aspect ratio for layout="media_embed" ("16:9", "4:3", "21:9", "1:1").', enum: ['16:9', '4:3', '21:9', '1:1'] },
        html: {
          type: 'string',
          description:
            'Custom inner HTML markup when layout is "custom_html" (supports {{icon:instagram}}, <span data-cz-icon="tiktok"></span>, data-cz-tabs, data-cz-filter-group, data-cz-copy, data-cz-carousel, and CSS vars).',
        },
        items: {
          type: 'array',
          description: 'List of items (cards, bullets, process steps, ticker labels, checklist rows, stats, tabs, or social_bar links).',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string', description: 'Heading, step title, stat figure (e.g. 500+), tab title, or label.' },
              detail: { type: 'string', description: 'Supporting description, tab body copy, or hours.' },
              icon: { type: 'string', description: 'Optional Cuzmify icon name (e.g. instagram, tiktok, star, shield-check, clock, award, calendar, map-pin).' },
              url: { type: 'string', description: 'Optional link URL (used by social_bar and card links).' },
              tag: { type: 'string', description: 'Optional badge/category tag.' },
              imageUrl: { type: 'string', description: 'Optional photo URL for card items (e.g. team members or featured items).' },
              price: { type: 'string', description: 'Optional formatted price text for pricing/menu cards (e.g. ₦50,000).' },
            },
          },
        },
        beforeImageUrl: { type: 'string', description: 'Before image URL for layout="before_after".' },
        afterImageUrl: { type: 'string', description: 'After image URL for layout="before_after".' },
        beforePhotoNumber: { type: 'number', description: 'Optional 1-based photoNumber from mediaItems for the Before photo.' },
        afterPhotoNumber: { type: 'number', description: 'Optional 1-based photoNumber from mediaItems for the After photo.' },
        beforeLabel: { type: 'string', description: 'Label badge for Before photo (default: "Before").' },
        afterLabel: { type: 'string', description: 'Label badge for After photo (default: "After").' },
        countdownTargetIso: { type: 'string', description: 'ISO 8601 deadline timestamp for layout="countdown_banner" (e.g. 2026-12-31T23:59:59Z).' },
        countdownExpiredText: { type: 'string', description: 'Fallback text once countdown finishes.' },
        ctaText: { type: 'string', description: 'Optional CTA button text for banner_cta, split_feature, or countdown_banner.' },
        ctaHref: { type: 'string', description: 'Optional CTA link (defaults to #booking).' },
        remove: { type: 'boolean', description: 'Set true to permanently delete the matching custom section by id or title.' },
      },
      required: ['title'],
    },
  },
  {
    name: 'upsert_page',
    description:
      'Create or update a dedicated sub-page (e.g. /about, /pricing, /lookbook, /policies, /links) rendered with the active template, auto-linked in the Navbar, and accessible at /<slug> (or /s/<subdomain>/<slug>). Every sub-page supports universal structured sections (split_feature, media_embed, cards, process_steps, checklist, tabs, before_after, stats_strip, social_bar, banner_cta, etc.) plus an optional booking form.',
    annotations: DESTRUCTIVE_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        slug: { type: 'string', description: 'URL path segment (e.g. "about", "pricing", "lookbook", "policies").' },
        title: { type: 'string', description: 'Main H1 page heading (e.g. About Maison Zuri).' },
        navLabel: { type: 'string', description: 'Short label shown in the top Navbar (e.g. About).' },
        showInNav: { type: 'boolean', description: 'Show this page link automatically in the top Navbar (default: true).' },
        eyebrow: { type: 'string', description: 'Optional small uppercase label above the page title.' },
        subtitle: { type: 'string', description: 'Optional sub-page intro description.' },
        heroImageUrl: { type: 'string', description: 'Optional header banner photo URL for the sub-page.' },
        heroPhotoNumber: { type: 'number', description: 'Optional 1-based photoNumber from mediaItems for the sub-page header image.' },
        includeBookingForm: { type: 'boolean', description: 'Include the live Booking & WhatsApp form at the bottom of this sub-page (default: false).' },
        metaTitle: { type: 'string', description: 'Optional custom SEO <title> for this sub-page.' },
        metaDescription: { type: 'string', description: 'Optional custom SEO meta description for this sub-page.' },
        sections: {
          type: 'array',
          description: 'Ordered list of structured sections on this sub-page. Omit to preserve existing sections on update.',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', description: 'Optional section ID.' },
              layout: { type: 'string', description: 'Layout: split_feature, media_embed, cards, process_steps, checklist, hours_info, banner_cta, social_bar, before_after, stats_strip, tabs, ticker_strip, countdown_banner, or custom_html.' },
              eyebrow: { type: 'string', description: 'Optional eyebrow label.' },
              title: { type: 'string', description: 'Section heading.' },
              subtitle: { type: 'string', description: 'Optional subtitle.' },
              body: { type: 'string', description: 'Optional narrative body text (for split_feature).' },
              imageUrl: { type: 'string', description: 'Optional image or video URL.' },
              embedUrl: { type: 'string', description: 'Optional YouTube/Vimeo/Google Maps embed URL.' },
              mediaSide: { type: 'string', description: '"left" or "right" for split_feature.' },
              aspectRatio: { type: 'string', description: '"16:9", "4:3", "21:9", or "1:1" for media_embed.' },
              ctaText: { type: 'string', description: 'Optional CTA button text.' },
              ctaHref: { type: 'string', description: 'Optional CTA link.' },
              itemsJson: { type: 'string', description: 'Optional JSON array string of items: [{"label":"...","detail":"...","icon":"...","price":"...","tag":"...","imageUrl":"...","url":"..."}].' },
              html: { type: 'string', description: 'Optional HTML for custom_html layout.' },
            },
          },
        },
      },
      required: ['slug', 'title'],
    },
  },
  {
    name: 'compose_bespoke_section',
    description:
      'Creates, updates, or removes a bespoke HTML and scoped CSS section (or replaces/reverts the Hero stage when placement="hero") inside the composable section layer. Supports live data bindings ({{hero_media}}, {{photo:1}}, {{photo_url:1}}, {{brand_logo}}, {{business_name}}, {{business_city}}, {{whatsapp_cta}}, {{social_links}}, {{icon:name}}, {{booking_form}}, {{services_engine}}, {{gallery_engine}}) and declarative attributes (data-cz-tabs, data-cz-carousel, data-cz-countdown, data-cz-copy). CSS is automatically scoped to the section ID; scripts are stripped.',
    annotations: MUTATE_NON_IDEMPOTENT_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        id: { type: 'string', description: 'Existing bespoke section ID to update or remove (matched before title).' },
        title: { type: 'string', description: 'Human-readable section title displayed in the Studio Sections layer (e.g. "Vogue Editorial Hero", "Cinema Story Showcase").' },
        placement: {
          type: 'string',
          description: 'Target layer placement: "body" (default — adds/updates a reorderable, deletable section) or "hero" (replaces the Hero visual stage; removable to restore the standard Hero).',
          enum: ['body', 'hero'],
        },
        pageSlug: { type: 'string', description: 'Optional sub-page slug (e.g. "about") when placement="body".' },
        fullBleed: { type: 'boolean', description: 'Render edge-to-edge full width without default container padding (default: true).' },
        html: {
          type: 'string',
          description:
            'Sanitized bespoke HTML markup. May include live bindings: {{hero_media}}, {{photo:1}}, {{photo_url:1}}, {{brand_logo}}, {{business_name}}, {{business_city}}, {{whatsapp_cta:Label}}, {{social_links}}, {{icon:name}}, {{booking_form}}, {{services_engine}}, {{gallery_engine}}.',
        },
        css: {
          type: 'string',
          description: 'Optional section-scoped CSS (supports CSS Grid, clip-path, animations, glassmorphism, @media queries). Automatically scoped strictly to this section ID.',
        },
        remove: {
          type: 'boolean',
          description: 'Set true to delete the matching bespoke section or revert placement="hero" back to the standard Hero.',
        },
      },
    },
  },
  {
    name: 'delete_page',
    description: 'Permanently delete a sub-page by its slug (e.g. "about") and remove it from the Navbar.',
    annotations: DESTRUCTIVE_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        slug: { type: 'string', description: 'Slug of the sub-page to delete (e.g. "about").' },
      },
      required: ['slug'],
    },
  },
  {
    name: 'configure_booking_form',
    description:
      'Configures custom questions shown in the website Booking & Enquiry form (such as Event Venue, Budget Range dropdown, Instagram Handle, or Preferred Time). Pass resetToDefault=true to restore default niche fields.',
    annotations: DESTRUCTIVE_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        resetToDefault: { type: 'boolean', description: 'Set true to restore default niche enquiry fields.' },
        fields: {
          type: 'array',
          description: 'Ordered list of custom enquiry fields (after Client Name, Phone, and Service selector).',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Field key (e.g. "eventDate", "venue", "budget", "instagram").' },
              label: { type: 'string', description: 'Visible field label (e.g. "Estimated Budget", "Event Date").' },
              type: { type: 'string', description: 'Input type: "text", "textarea", "date", or "select".' },
              placeholder: { type: 'string', description: 'Optional input placeholder.' },
              required: { type: 'string', description: '"true" or "false" (optional).' },
              optionsCsv: { type: 'string', description: 'Comma-separated dropdown options when type="select" (e.g. "Under ₦100k, ₦100k–₦300k, ₦300k+").' },
            },
          },
        },
      },
    },
  },
  {
    name: 'inject_slot',
    description:
      'Injects, replaces, or clears (clear=true) sanitized HTML and optional scoped CSS inside one of 12 fixed template anchors (top_bar, nav_actions, hero_above, hero_cta_after, hero_below, services_above, services_below, booking_above, submit_button_prefix, submit_button_suffix, booking_below, footer). Supports {{icon:name}} SVG tokens and declarative interactive attributes (data-cz-copy, data-cz-countdown, data-cz-tabs, data-cz-filter-btn, data-cz-carousel); script tags are stripped by the sanitizer.',
    annotations: DESTRUCTIVE_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        slot: {
          type: 'string',
          description: 'Named injection anchor inside the active template.',
          enum: [...BLUEPRINT_INJECTION_SLOTS],
        },
        html: {
          type: 'string',
          description: 'Sanitized HTML to inject into the slot (supports {{icon:instagram}}, <span data-cz-icon="tiktok"></span>, data-cz-copy, data-cz-countdown, and var(--cz-accent)).',
        },
        css: {
          type: 'string',
          description: 'Optional sanitized CSS rule(s) appended into the active template stylesheet.',
        },
        clear: {
          type: 'boolean',
          description: 'Set true to clear injected HTML from this slot cleanly.',
        },
      },
      required: ['slot'],
    },
  },
  {
    name: 'configure_seo',
    description:
      'Partially updates SSR search engine metadata (metaTitle, metaDescription, keywords, canonicalUrl, ogImageUrl, noIndex) and Schema.org LocalBusiness/Service JSON-LD structured data. Omitted fields remain unchanged.',
    annotations: DESTRUCTIVE_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        metaTitle: { type: 'string', description: 'Custom <title> tag (30-60 chars recommended).' },
        metaDescription: { type: 'string', description: 'Custom meta description (70-160 chars recommended).' },
        keywords: {
          type: 'array',
          description: 'Target search keywords (e.g. ["bridal makeup lagos", "editorial makeup artist"]).',
          items: { type: 'string' },
        },
        canonicalUrl: { type: 'string', description: 'Custom canonical URL (https://...).' },
        ogImageUrl: { type: 'string', description: 'Public https:// OpenGraph share image URL (live sites also auto-generate a branded preview card at /api/sites/<id>/preview-image when omitted).' },
        ogPhotoNumber: { type: 'number', description: 'Optional 1-based photoNumber from mediaItems to set as the OpenGraph WhatsApp/Instagram share image.' },
        noIndex: { type: 'boolean', description: 'Set true to hide site from search engine indexing.' },
        schemaType: {
          type: 'string',
          description: 'Schema.org JSON-LD entity type.',
          enum: ['LocalBusiness', 'BeautySalon', 'PhotographyBusiness', 'EventVenue', 'Bakery', 'ProfessionalService'],
        },
        priceRange: { type: 'string', description: 'Schema priceRange indicator (e.g. ₦₦, $$$).' },
        openingHours: { type: 'string', description: 'Schema openingHours (e.g. Tu-Sa 09:00-19:00).' },
        areaServed: { type: 'string', description: 'Service area served (e.g. Lagos, Abuja, Worldwide).' },
      },
    },
  },
  {
    name: 'toggle_section_visibility',
    description:
      'Non-destructively show or hide any composable page section (navbar, hero, services, products, portfolio, custom, testimonials, faq, booking, footer) without deleting its underlying data. Hiding "navbar" cleanly switches the site into headerless mode.',
    annotations: MUTATE_IDEMPOTENT_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        section: {
          type: 'string',
          description: 'Target composable section ID.',
          enum: ['navbar', 'hero', 'services', 'products', 'portfolio', 'custom', 'testimonials', 'faq', 'booking', 'footer'],
        },
        visible: { type: 'boolean', description: 'True to display section, false to hide it.' },
      },
      required: ['section', 'visible'],
    },
  },
  {
    name: 'upsert_service_package',
    description:
      'Add a service package or partial-update an existing one. Matches by id first, then case-insensitive exact name; omitted fields stay unchanged. Supports optional imageUrl (or "" to remove image), mediaAssetId, or 1-based photoNumber from get_site_blueprint mediaItems. Use priceMode="quote" with price=0 when pricing is custom/unstated.',
    annotations: MUTATE_NON_IDEMPOTENT_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID (external MCP).' },
        id: { type: 'string', description: 'Existing service ID to update (matched before name).' },
        name: { type: 'string', description: 'Service or package title (e.g. Bridal Glam Package).' },
        price: { type: 'number', description: 'Numeric price in the business currency (0 for quote).' },
        priceMode: {
          type: 'string',
          description: 'Pricing display style.',
          enum: ['fixed', 'starting_at', 'quote'],
        },
        description: { type: 'string', description: 'What is included in this package.' },
        durationMinutes: { type: 'number', description: 'Estimated duration in minutes.' },
        tag: { type: 'string', description: 'Short badge label like SIGNATURE, BRIDAL, VIP, POPULAR.' },
        imageUrl: {
          type: 'string',
          description: 'Public https:// image or video URL (or empty string "" to remove the current service media).',
        },
        mediaAssetId: {
          type: 'string',
          description: 'Media Vault asset ID from mediaItems (photo or video) to attach as the service media.',
        },
        photoNumber: {
          type: 'number',
          description: '1-based item number from mediaItems (photo or video) to attach as the service media (e.g. 1, 2).',
        },
      },
      required: ['name'],
    },
  },
  {
    name: 'delete_service_package',
    description: 'Permanently delete a service package from the catalog (irreversible). Matches by id first, or case-insensitive exact name if id is omitted; at least one of id or name must match.',
    annotations: DESTRUCTIVE_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID (external MCP).' },
        id: { type: 'string', description: 'Service ID to delete (checked before name).' },
        name: { type: 'string', description: 'Case-insensitive exact service name when ID is not known.' },
      },
    },
  },
  {
    name: 'upsert_product_item',
    description:
      'Add a new product or partial-update an existing physical/digital product. Matches by id first, then case-insensitive exact name; omitted fields stay unchanged.',
    annotations: MUTATE_NON_IDEMPOTENT_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        id: { type: 'string', description: 'Existing product ID to update (matched before name).' },
        name: { type: 'string', description: 'Product name.' },
        price: { type: 'number', description: 'Product price in business currency.' },
        description: { type: 'string', description: 'Short product description.' },
        inStock: { type: 'boolean', description: 'Whether product is currently available.' },
      },
      required: ['name'],
    },
  },
  {
    name: 'delete_product_item',
    description: 'Permanently delete a product from the catalog (irreversible). Matches by id first, or case-insensitive exact name.',
    annotations: DESTRUCTIVE_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        id: { type: 'string', description: 'Product ID (checked before name).' },
        name: { type: 'string', description: 'Case-insensitive exact product name.' },
      },
    },
  },
  {
    name: 'upsert_testimonial',
    description:
      'Adds, updates, or removes (remove=true) a client testimonial item. Matches existing testimonials by id first, then case-insensitive exact clientName.',
    annotations: MUTATE_NON_IDEMPOTENT_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        id: { type: 'string', description: 'Testimonial ID (matched before clientName).' },
        clientName: { type: 'string', description: 'Client display name provided by the business owner.' },
        quote: { type: 'string', description: 'Exact client testimonial quote (required unless remove=true).' },
        roleOrEvent: { type: 'string', description: 'Optional event/context like Bridal Client.' },
        remove: { type: 'boolean', description: 'Set true to permanently delete matching testimonial by id or clientName.' },
      },
      required: ['clientName'],
    },
  },
  {
    name: 'upsert_faq',
    description:
      'Add, update, or permanently remove (remove=true) a Frequently Asked Question item. Matches by id first, then case-insensitive exact question.',
    annotations: MUTATE_NON_IDEMPOTENT_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        id: { type: 'string', description: 'FAQ ID (matched before question).' },
        question: { type: 'string', description: 'Customer question.' },
        answer: { type: 'string', description: 'Clear vendor answer (required unless remove=true).' },
        remove: { type: 'boolean', description: 'Set true to permanently delete matching FAQ.' },
      },
      required: ['question'],
    },
  },
  {
    name: 'switch_template_style',
    description:
      'Switches the active visual template engine or applies any of Cuzmify’s 12 curated designer presets (blush-velvet 50/50 split, zen-minimal glass profile card, artistic-studio typo poster, executive-slate editorial cover, midnight-pulse techy cyber, obsidian-cinema dark cinema, freedom-street streetwear drop, emerald-luxe heritage, sunset-bistro hospitality, royal-couture runway, editorial-atelier, modern-studio, or noir-showcase) losslessly while preserving 100% of owner content.',
    annotations: MUTATE_IDEMPOTENT_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID (external MCP).' },
        templateId: {
          type: 'string',
          description: 'Target base engine ID or curated designer preset ID.',
          enum: [
            'editorial-atelier',
            'noir-showcase',
            'modern-studio',
            'blush-velvet',
            'midnight-pulse',
            'artistic-studio',
            'zen-minimal',
            'obsidian-cinema',
            'executive-slate',
            'freedom-street',
            'emerald-luxe',
            'sunset-bistro',
            'royal-couture',
          ],
        },
        keepBrandColors: {
          type: 'boolean',
          description:
            'When true, preserves the owner brand accent color (profile.brandColor or current accentColor) and matching dark/light palette polarity while applying the new template layout.',
        },
      },
      required: ['templateId'],
    },
  },
  {
    name: 'switch_niche_blueprint',
    description:
      'Switch the service vendor industry niche blueprint (adapts default section headings, booking CTA wording, and enquiry form prompts without overwriting custom overrides).',
    annotations: MUTATE_IDEMPOTENT_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID (external MCP).' },
        nicheId: {
          type: 'string',
          description: 'Target vendor niche.',
          enum: [
            'beauty_makeup',
            'photography_media',
            'events_planning',
            'catering_cakes',
            'design_fashion',
            'general_services',
          ],
        },
      },
      required: ['nicheId'],
    },
  },
  {
    name: 'configure_whatsapp',
    description: 'Partially updates WhatsApp booking phone number, pre-filled enquiry template, or floating chat widget settings. Omitted fields remain unchanged.',
    annotations: DESTRUCTIVE_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID (external MCP).' },
        phoneNumber: { type: 'string', description: 'WhatsApp number with country code digits (e.g. 2348031234567).' },
        bookingTemplate: { type: 'string', description: 'Optional custom pre-filled WhatsApp enquiry template.' },
        floatingWidgetEnabled: { type: 'boolean', description: 'Toggle native floating WhatsApp quick-book CTA button on the live site.' },
        floatingWidgetPosition: {
          type: 'string',
          description: 'Corner placement for the floating WhatsApp button ("bottom-right" default or "bottom-left").',
          enum: ['bottom-right', 'bottom-left'],
        },
        floatingWidgetGreeting: { type: 'string', description: 'Pre-filled WhatsApp message or greeting used by the floating WhatsApp button.' },
      },
    },
  },
  {
    name: 'promote_media_to_hero',
    description: 'Set an existing Media Vault photo or video reel as the main Hero cover media (matched by assetId first, then 1-based photoNumber from get_site_blueprint mediaItems, then name/caption query). Preserves mediaKind ("video" renders as <video>, "image" as <img>).',
    annotations: MUTATE_IDEMPOTENT_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID (external MCP).' },
        assetId: { type: 'string', description: 'Media asset ID from mediaItems.' },
        photoNumber: { type: 'number', description: '1-based index of the photo or video in the Media Vault.' },
        query: { type: 'string', description: 'Keyword to match asset name or caption.' },
      },
    },
  },
  {
    name: 'manage_media_vault',
    description:
      'Manage Media Vault items natively without CSS hiding hacks: limit rendered gallery count (action="set_gallery_limit", galleryLimit 1-12), delete an asset (action="remove" by assetId or photoNumber), or reorder items (action="reorder" with orderedIds or assetId + targetPosition).',
    annotations: DESTRUCTIVE_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        action: {
          type: 'string',
          description: 'Operation to perform on the Media Vault or gallery.',
          enum: ['set_gallery_limit', 'remove', 'reorder'],
        },
        galleryLimit: {
          type: 'number',
          description: 'Number of gallery items to render (1-12) when action="set_gallery_limit".',
        },
        assetId: { type: 'string', description: 'Media asset ID from get_site_blueprint mediaItems.' },
        photoNumber: { type: 'number', description: '1-based index from get_site_blueprint mediaItems.' },
        targetPosition: { type: 'number', description: '1-based destination index for action="reorder".' },
        orderedIds: {
          type: 'array',
          description: 'Optional list of assetIds in desired display order for action="reorder".',
          items: { type: 'string' },
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'list_enquiries',
    description: 'Read-only. List recent client booking enquiries submitted on the website (ordered newest first). Returns count and bounded enquiry list.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
        limit: { type: 'number', description: 'Maximum leads to return (1-25, default: 10).' },
      },
    },
  },
  {
    name: 'publish_site',
    description:
      'Publish the current draft blueprint live (`status: "live"`) to its public `https://<subdomain>.cuzmify.com` (or connected custom domain) URL so clients can view updates and submit bookings. Edits remain safely in draft until publish_site is called. To take a live site back offline, call unpublish_site.',
    annotations: MUTATE_IDEMPOTENT_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
      },
    },
  },
  {
    name: 'unpublish_site',
    description:
      'Take a live website offline (`status: "draft"`) without deleting any content, designs, or bookings. Clients visiting the public link will no longer see the live site until publish_site is called again.',
    annotations: MUTATE_IDEMPOTENT_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string', description: 'Optional site ID.' },
      },
    },
  },
];

const TOOL_DEFINITION_MAP = new Map<string, McpToolDefinition>(CUZMIFY_MCP_TOOLS.map((t) => [t.name, t]));

/**
 * Strictly validates runtime arguments against the tool's declared JSON inputSchema before execution.
 */
export function validateMcpToolArguments(
  toolName: string,
  rawArgs: unknown
): { valid: true; args: Record<string, any> } | { valid: false; error: string } {
  const def = TOOL_DEFINITION_MAP.get(toolName);
  if (!def) {
    return { valid: false, error: `Unknown MCP tool: "${toolName}"` };
  }

  if (rawArgs !== undefined && rawArgs !== null && (typeof rawArgs !== 'object' || Array.isArray(rawArgs))) {
    return { valid: false, error: `Invalid arguments for ${toolName}: expected an object.` };
  }
  const args = (rawArgs && typeof rawArgs === 'object' ? rawArgs : {}) as Record<string, unknown>;

  for (const reqKey of def.inputSchema.required || []) {
    if (args[reqKey] === undefined || args[reqKey] === null || args[reqKey] === '') {
      return { valid: false, error: `Missing required parameter "${reqKey}" for ${toolName}.` };
    }
  }

  for (const [key, value] of Object.entries(args)) {
    if (value === undefined) continue;
    const schema = def.inputSchema.properties[key];
    if (!schema) continue; // Tolerate harmless client metadata if not declared

    if (schema.type === 'string') {
      if (typeof value !== 'string') {
        return { valid: false, error: `Invalid type for "${key}": expected string, got ${typeof value}.` };
      }
      if (schema.enum && !schema.enum.includes(value)) {
        return {
          valid: false,
          error: `Invalid value "${value}" for "${key}". Expected one of: ${schema.enum.join(', ')}.`,
        };
      }
    } else if (schema.type === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        return { valid: false, error: `Invalid type for "${key}": expected finite number.` };
      }
    } else if (schema.type === 'boolean') {
      if (typeof value !== 'boolean') {
        return { valid: false, error: `Invalid type for "${key}": expected boolean, got ${typeof value}.` };
      }
    } else if (schema.type === 'array') {
      if (!Array.isArray(value)) {
        return { valid: false, error: `Invalid type for "${key}": expected array.` };
      }
      if (schema.items?.type === 'string') {
        if (value.some((item) => typeof item !== 'string')) {
          return { valid: false, error: `Invalid element in "${key}": all items must be strings.` };
        }
      } else if (schema.items?.type === 'object') {
        if (value.some((item) => !item || typeof item !== 'object' || Array.isArray(item))) {
          return { valid: false, error: `Invalid element in "${key}": all items must be objects.` };
        }
      }
    }
  }

  return { valid: true, args };
}

/** Converts MCP JSON schemas into Gemini SDK FunctionDeclaration format. */
export function toGeminiFunctionDeclarations(includeServerOnly = true): FunctionDeclaration[] {
  const excluded = includeServerOnly
    ? new Set<string>()
    : new Set(['list_enquiries', 'publish_site', 'unpublish_site']);
  return CUZMIFY_MCP_TOOLS.filter((t) => !excluded.has(t.name)).map((tool) => {
    const props: Record<string, any> = {};
    for (const [k, v] of Object.entries(tool.inputSchema.properties)) {
      if (k === 'siteId') continue; // Studio/account context supplies active site automatically
      if (v.type === 'array') {
        if (v.items?.type === 'object' && v.items.properties) {
          const nestedProps: Record<string, any> = {};
          for (const [nk, nv] of Object.entries(v.items.properties)) {
            nestedProps[nk] = { type: SchemaType.STRING, description: nv.description };
          }
          props[k] = {
            type: SchemaType.ARRAY,
            description: v.description,
            items: {
              type: SchemaType.OBJECT,
              properties: nestedProps,
            },
          };
        } else {
          props[k] = {
            type: SchemaType.ARRAY,
            description: v.description,
            items: { type: SchemaType.STRING },
          };
        }
        continue;
      }
      const schemaType =
        v.type === 'number'
          ? SchemaType.NUMBER
          : v.type === 'boolean'
            ? SchemaType.BOOLEAN
            : SchemaType.STRING;
      props[k] = {
        type: schemaType,
        description: v.description,
        ...(v.enum ? { enum: v.enum } : {}),
      };
    }
    const filteredReq = (tool.inputSchema.required || []).filter((r) => r !== 'siteId');
    return {
      name: tool.name,
      description: tool.description,
      parameters: {
        type: SchemaType.OBJECT,
        properties: props,
        ...(filteredReq.length > 0 ? { required: filteredReq } : {}),
      },
    };
  });
}

export interface BlueprintToolExecutionResult {
  ok: boolean;
  blueprint: BusinessBlueprint;
  changeSummary: string;
  data?: Record<string, unknown>;
  error?: string;
}

function normalizeSafeHex(val?: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed)) return trimmed.toUpperCase();
  return undefined;
}

/**
 * Pure deterministic executor for blueprint-level MCP tools.
 * Used identically by both `/api/ai/chat` (in-app Copilot) and `/api/mcp` (external MCP clients).
 */
export function executeBlueprintMcpTool(
  toolName: string,
  rawArgs: Record<string, any>,
  inputBlueprint: BusinessBlueprint,
  options?: { plan?: 'free' | 'pro'; siteMeta?: SiteAccountMeta }
): BlueprintToolExecutionResult {
  const validation = validateMcpToolArguments(toolName, rawArgs);
  if (!validation.valid) {
    return {
      ok: false,
      blueprint: inputBlueprint,
      changeSummary: validation.error,
      error: validation.error,
    };
  }
  const args = validation.args;
  const bp: BusinessBlueprint = JSON.parse(JSON.stringify(inputBlueprint));
  const plan = options?.plan === 'pro' ? 'pro' : 'free';

  switch (toolName) {
    case 'get_site_blueprint': {
      const inspection = inspectRenderedSite(bp, options?.siteMeta);
      const activePreset = detectActivePreset(bp);
      const isExplicitSiteLookup = typeof args.siteId === 'string' && args.siteId.trim().length > 0;
      const maskDigits = (val: string) => {
        const clean = val.trim();
        if (!clean) return '';
        return clean.length > 4 ? `***${clean.slice(-4)}` : '***';
      };
      return {
        ok: true,
        blueprint: bp,
        changeSummary: `Read ${inspection.template.name} blueprint & content inventory`,
        data: {
          name: bp.profile.name,
          headline: inspection.copyMetrics.headline,
          bio: inspection.copyMetrics.subheadline,
          nicheId: bp.nicheId,
          templateId: inspection.template.id,
          templatePresetId: activePreset.id,
          templatePresetName: activePreset.name,
          templateName: inspection.template.name,
          templateTagline: inspection.template.tagline,
          brandColor: bp.profile.brandColor || '',
          savedCustomTemplatesCount: (bp.savedCustomTemplates || []).length,
          currency: bp.profile.currency,
          city: bp.profile.city,
          country: bp.profile.country,
          instagramHandle: bp.profile.instagramHandle || '',
          logoUrl: resolveBlueprintLogoUrl(bp) || '',
          socialLinks: bp.profile.socialLinks || [],
          resolvedSocialUrls: resolveBlueprintSocialMap(bp),
          whatsappConfigured: Boolean(bp.modules.whatsapp.phoneNumber),
          whatsapp: isExplicitSiteLookup ? bp.modules.whatsapp.phoneNumber : maskDigits(bp.modules.whatsapp.phoneNumber),
          customCopy: bp.customCopy || {},
          designOverrides: bp.designOverrides || {},
          templateDesignOverrides: bp.templateDesignOverrides || {},
          sectionVisibility: bp.sectionVisibility || {},
          servicesCount: bp.modules.services.items.length,
          services: bp.modules.services.items.map((s) => {
            const mediaKind = s.imageUrl ? (isVideoMediaUrl(s.imageUrl) ? 'video' : 'image') : null;
            return {
              id: s.id,
              name: s.name,
              price: s.price,
              priceMode: s.priceMode,
              hasImage: Boolean(s.imageUrl),
              mediaKind,
              imageUrl: s.imageUrl?.startsWith('data:')
                ? mediaKind === 'video'
                  ? '[embedded uploaded video]'
                  : '[embedded uploaded image]'
                : s.imageUrl || '',
            };
          }),
          productsCount: bp.modules.products?.items?.length || 0,
          products: (bp.modules.products?.items || []).map((p) => ({
            id: p.id,
            name: p.name,
            price: p.price,
            inStock: p.inStock,
          })),
          testimonialsCount: bp.testimonials?.length || 0,
          testimonials: (bp.testimonials || []).slice(0, 10),
          faqsCount: bp.faqs?.length || 0,
          faqs: (bp.faqs || []).slice(0, 15),
          customSections: bp.customSections || [],
          bespokeHero: bp.bespokeHero
            ? { id: bp.bespokeHero.id, title: bp.bespokeHero.title, templateId: bp.bespokeHero.templateId }
            : null,
          mediaCount: bp.mediaVault.length,
          mediaSummary: inspection.mediaSummary,
          mediaItems: inspection.mediaInventory,
          seo: bp.seo || {},
          activeInjections: inspection.activeInjections,
          availableSlots: inspection.availableSlots,
          enginePrimitives: {
            iconTokenSyntax: '{{icon:name}} or {{icon:name:size:brand}} or <span data-cz-icon="name"></span>',
            socialUrlTokenSyntax: '{{social_url:platform}} (resolves to saved link or "#")',
            brandLogoTokenSyntax: '{{brand_logo}} or {{brand_logo:40}} (renders uploaded brand logo)',
            socialIcons: Object.keys(CZ_SOCIAL_ICONS),
            uiIcons: Object.keys(CZ_UI_ICONS),
            customSectionLayouts: [...BLUEPRINT_CUSTOM_SECTION_LAYOUTS],
            templatePresets: TEMPLATE_PRESETS.map((p) => ({
              id: p.id,
              name: p.name,
              vibe: p.vibe,
              heroLayout: p.previewMeta.heroStyle,
              navStyle: p.previewMeta.navStyle,
            })),
            interactiveAttributes: [
              'data-cz-tabs',
              'data-cz-filter-group',
              'data-cz-compare',
              'data-cz-countdown',
              'data-cz-copy',
              'data-cz-carousel',
              'data-cz-accordion="single"',
              'data-cz-drawer-toggle',
            ],
          },
          previewImageUrl: options?.siteMeta?.id
            ? `https://cuzmify.com/api/sites/${options.siteMeta.id}/preview-image`
            : undefined,
          previewPolicy:
            'Only reference the user real Cuzmify liveUrl, previewImageUrl, or mediaItems. Never search the web or display Dribbble or third-party website screenshots as previews of this site.',
          status: inspection.account.status,
          published: inspection.account.status === 'live',
          liveUrl: inspection.account.liveUrl,
          subdomain: inspection.account.subdomain,
          customDomain: inspection.account.customDomain,
          account: inspection.account,
        },
      };
    }

    case 'inspect_rendered_page': {
      const inspection = inspectRenderedSite(bp, options?.siteMeta);
      const vp =
        args.viewport === 'mobile' || args.viewport === 'tablet' || args.viewport === 'desktop'
          ? args.viewport
          : 'all';
      return {
        ok: true,
        blueprint: bp,
        changeSummary: `Inspected rendered ${inspection.template.name} (${vp}) — ${inspection.renderedSections.length} active sections, ${inspection.qaFindings.length} QA notes`,
        data: {
          account: inspection.account,
          template: inspection.template,
          effectivePalette: inspection.effectivePalette,
          contrastAudit: inspection.contrastAudit,
          effectiveDesign:
            vp === 'all'
              ? inspection.effectiveDesign
              : {
                  viewport: vp,
                  ...(inspection.effectiveDesign as any)[vp],
                  servicesLayout: inspection.effectiveDesign.servicesLayout,
                  sectionOrder: inspection.effectiveDesign.sectionOrder,
                },
          renderedSections: inspection.renderedSections,
          skippedSections: inspection.skippedSections,
          copyMetrics: inspection.copyMetrics,
          mediaInventory: inspection.mediaInventory,
          mediaSummary: inspection.mediaSummary,
          seoAudit: inspection.seoAudit,
          activeInjections: inspection.activeInjections,
          availableSlots: inspection.availableSlots,
          enginePrimitives: {
            iconTokenSyntax: '{{icon:name}} or {{icon:name:size:brand}} or <span data-cz-icon="name"></span>',
            socialUrlTokenSyntax: '{{social_url:platform}} (resolves to saved link or "#")',
            brandLogoTokenSyntax: '{{brand_logo}} or {{brand_logo:40}} (renders uploaded brand logo)',
            socialIcons: Object.keys(CZ_SOCIAL_ICONS),
            uiIcons: Object.keys(CZ_UI_ICONS),
            customSectionLayouts: [...BLUEPRINT_CUSTOM_SECTION_LAYOUTS],
            templatePresets: TEMPLATE_PRESETS.map((p) => ({
              id: p.id,
              name: p.name,
              vibe: p.vibe,
              heroLayout: p.previewMeta.heroStyle,
              navStyle: p.previewMeta.navStyle,
            })),
            interactiveAttributes: [
              'data-cz-tabs',
              'data-cz-filter-group',
              'data-cz-compare',
              'data-cz-countdown',
              'data-cz-copy',
              'data-cz-carousel',
              'data-cz-accordion="single"',
              'data-cz-drawer-toggle',
            ],
          },
          qaFindings: inspection.qaFindings,
          renderedHtmlBytes: inspection.renderedHtmlBytes,
          renderedCssBytes: inspection.renderedCssBytes,
          ...(args.includeCss ? { css: inspection.rendered.css } : {}),
          ...(args.includeHtml ? { html: inspection.rendered.html } : {}),
        },
      };
    }

    case 'update_business_profile': {
      const updated: string[] = [];
      if (typeof args.name === 'string' && args.name.trim()) {
        bp.profile.name = args.name.trim().slice(0, 80);
        updated.push(`name="${bp.profile.name}"`);
      }
      if (typeof args.headline === 'string' && args.headline.trim()) {
        bp.profile.tagline = args.headline.trim().slice(0, 140);
        bp.customCopy = { ...(bp.customCopy || {}), headline: bp.profile.tagline };
        updated.push('headline');
      }
      if (typeof args.bio === 'string' && args.bio.trim()) {
        bp.profile.bio = args.bio.trim().slice(0, 400);
        bp.customCopy = { ...(bp.customCopy || {}), subheadline: bp.profile.bio };
        updated.push('bio');
      }
      if (typeof args.city === 'string') {
        bp.profile.city = args.city.trim().slice(0, 60);
        updated.push(`city="${bp.profile.city}"`);
      }
      if (typeof args.country === 'string') {
        bp.profile.country = args.country.trim().slice(0, 60);
        updated.push('country');
      }
      if (typeof args.email === 'string' && args.email.includes('@')) {
        bp.profile.email = args.email.trim();
        updated.push('email');
      }
      if (typeof args.instagramHandle === 'string' && args.instagramHandle.trim()) {
        bp.profile.instagramHandle = args.instagramHandle.trim().replace(/^@/, '').slice(0, 40);
        updated.push(`@${bp.profile.instagramHandle}`);
      }
      if (typeof args.brandColor === 'string') {
        if (!args.brandColor.trim()) {
          delete bp.profile.brandColor;
          updated.push('brandColorCleared');
        } else {
          const brandHex = normalizeSafeHex(args.brandColor);
          if (brandHex) {
            bp.profile.brandColor = brandHex;
            updated.push(`brandColor=${brandHex}`);
          }
        }
      }
      if (typeof args.logoUrl === 'string') {
        const cleanLogo = args.logoUrl.trim().slice(0, 500);
        if (!cleanLogo) {
          bp.profile.logoUrl = undefined;
          updated.push('logoRemoved');
        } else if (!/^(?:javascript|vbscript):/i.test(cleanLogo)) {
          bp.profile.logoUrl = cleanLogo;
          updated.push('logoUrl');
        }
      } else if (typeof args.logoPhotoNumber === 'number' && Number.isFinite(args.logoPhotoNumber)) {
        const idx = Math.floor(args.logoPhotoNumber) - 1;
        const asset = (bp.mediaVault || [])[idx];
        const src = asset ? getAssetRenderSource(asset) || asset.url : '';
        if (src) {
          bp.profile.logoUrl = src;
          updated.push(`logoPhoto#${idx + 1}`);
        }
      }
      if (Array.isArray(args.socialLinks)) {
        const cleanedSocials: SocialLinkItem[] = [];
        for (const raw of args.socialLinks.slice(0, 12)) {
          if (!raw || typeof raw !== 'object') continue;
          const resolvedKey = resolveCzIconName(String((raw as any).platform || ''));
          const platform = (
            CZ_SOCIAL_PLATFORM_NAMES.includes(resolvedKey as SocialPlatform)
              ? resolvedKey
              : String((raw as any).platform || '').trim().toLowerCase() === 'website'
                ? 'website'
                : ''
          ) as SocialPlatform | '';
          if (!platform) continue;
          const rawUrlOrHandle = String((raw as any).url || (raw as any).handle || '').trim();
          const url = buildSocialPlatformUrl(platform, rawUrlOrHandle);
          if (!url) continue;
          cleanedSocials.push({
            platform,
            url,
            ...(typeof (raw as any).handle === 'string' && (raw as any).handle.trim()
              ? { handle: (raw as any).handle.trim().slice(0, 60) }
              : {}),
            ...(typeof (raw as any).label === 'string' && (raw as any).label.trim()
              ? { label: (raw as any).label.trim().slice(0, 40) }
              : {}),
          });
        }
        bp.profile.socialLinks = cleanedSocials;
        updated.push(`socialLinks(${cleanedSocials.length})`);
      }
      if (typeof args.currency === 'string') {
        const code = args.currency.toUpperCase() as CurrencyCode;
        if (SUPPORTED_CURRENCIES[code]) {
          bp.profile.currency = code;
          bp.modules.services.currency = code;
          updated.push(`currency=${code}`);
        }
      }
      bp.updatedAt = new Date().toISOString();
      return {
        ok: true,
        blueprint: bp,
        changeSummary: updated.length > 0 ? `Updated profile (${updated.join(', ')})` : 'Profile unchanged',
        data: { updated },
      };
    }

    case 'customize_template_copy': {
      const allowedKeys = [
        'heroBadge',
        'primaryCta',
        'servicesEyebrow',
        'servicesHeading',
        'serviceItemCta',
        'portfolioEyebrow',
        'portfolioHeading',
        'enquiryEyebrow',
        'enquiryHeading',
        'enquirySubheading',
        'submitButtonText',
        'testimonialsHeading',
        'faqHeading',
      ] as const;
      const updatedKeys: string[] = [];
      const nextCopy = { ...(bp.customCopy || {}) };
      for (const k of allowedKeys) {
        if (typeof args[k] === 'string' && args[k].trim()) {
          nextCopy[k] = args[k].trim().slice(0, 180);
          updatedKeys.push(k);
        }
      }
      bp.customCopy = nextCopy;
      bp.updatedAt = new Date().toISOString();
      return {
        ok: true,
        blueprint: bp,
        changeSummary: updatedKeys.length > 0 ? `Updated template copy (${updatedKeys.join(', ')})` : 'Template copy unchanged',
        data: { updatedKeys, customCopy: nextCopy },
      };
    }

    case 'customize_template_design': {
      const activeTpl = resolveTemplateEngineId(bp.templateId);
      const scopedMap: Record<string, TemplateDesignOverrides> = { ...(bp.templateDesignOverrides || {}) };
      const scope: 'all' | 'mobile' | 'tablet' | 'desktop' =
        args.device === 'mobile' || args.device === 'tablet' || args.device === 'desktop'
          ? args.device
          : 'all';

      if (args.resetToDefaults) {
        const curTplOv: TemplateDesignOverrides = { ...(scopedMap[activeTpl] || bp.designOverrides || {}) };
        if (scope === 'all') {
          scopedMap[activeTpl] = {};
          bp.templateDesignOverrides = scopedMap;
          bp.designOverrides = {};
          bp.updatedAt = new Date().toISOString();
          return {
            ok: true,
            blueprint: bp,
            changeSummary: `Restored ${TEMPLATE_ENGINES[activeTpl].name} native defaults (other templates untouched)`,
            data: { templateId: activeTpl, device: 'all', designOverrides: {}, templateDesignOverrides: scopedMap },
          };
        }
        const nextResp = { ...(curTplOv.responsive || {}) };
        delete nextResp[scope];
        curTplOv.responsive = nextResp;
        scopedMap[activeTpl] = curTplOv;
        bp.templateDesignOverrides = scopedMap;
        bp.designOverrides = curTplOv;
        bp.updatedAt = new Date().toISOString();
        return {
          ok: true,
          blueprint: bp,
          changeSummary: `Cleared ${scope}-only overrides on ${TEMPLATE_ENGINES[activeTpl].name}`,
          data: { templateId: activeTpl, device: scope, designOverrides: curTplOv },
        };
      }

      const nextDesign: TemplateDesignOverrides = {
        ...(scopedMap[activeTpl] || bp.designOverrides || {}),
      };
      const targetSlice: Record<string, any> =
        scope === 'all'
          ? nextDesign
          : { ...((nextDesign.responsive && nextDesign.responsive[scope]) || {}) };

      const changed: string[] = [];

      // Site/template-level colors, typography & section variant choices
      const accent = normalizeSafeHex(args.accentColor);
      if (accent) {
        nextDesign.accentColor = accent;
        changed.push(`accent=${accent}`);
      }
      const bg = normalizeSafeHex(args.backgroundColor);
      if (bg) {
        nextDesign.backgroundColor = bg;
        changed.push(`background=${bg}`);
      }
      const surface = normalizeSafeHex(args.surfaceColor);
      if (surface) {
        nextDesign.surfaceColor = surface;
        changed.push(`surface=${surface}`);
      }
      const ink = normalizeSafeHex(args.textColor);
      if (ink) {
        nextDesign.textColor = ink;
        changed.push(`text=${ink}`);
      }
      if (args.buttonRadius === 'pill' || args.buttonRadius === 'rounded' || args.buttonRadius === 'sharp') {
        nextDesign.buttonRadius = args.buttonRadius;
        changed.push(`buttons=${args.buttonRadius}`);
      }
      if (
        args.submitButtonIcon === 'auto' ||
        args.submitButtonIcon === 'whatsapp' ||
        args.submitButtonIcon === 'sparkles' ||
        args.submitButtonIcon === 'calendar' ||
        args.submitButtonIcon === 'none'
      ) {
        nextDesign.submitButtonIcon = args.submitButtonIcon;
        changed.push(`submitIcon=${args.submitButtonIcon}`);
      }
      const submitBtnColor = normalizeSafeHex(args.submitButtonColor);
      if (submitBtnColor) {
        nextDesign.submitButtonColor = submitBtnColor;
        changed.push(`submitColor=${submitBtnColor}`);
      }
      if (typeof args.customCss === 'string') {
        nextDesign.customCss = args.customCss.trim().slice(0, 6000);
        changed.push(nextDesign.customCss ? 'customCss' : 'cleared customCss');
      }
      if (
        args.fontMood === 'editorial_serif' ||
        args.fontMood === 'modern_sans' ||
        args.fontMood === 'bold_display' ||
        args.fontMood === 'tech_mono' ||
        args.fontMood === 'soft_luxe' ||
        args.fontMood === 'artistic_grotesk' ||
        args.fontMood === 'corporate_serif'
      ) {
        nextDesign.fontMood = args.fontMood;
        changed.push(`font=${args.fontMood}`);
      }
      if (args.servicesLayout === 'editorial_list' || args.servicesLayout === 'card_grid' || args.servicesLayout === 'compact_menu') {
        nextDesign.servicesLayout = args.servicesLayout;
        changed.push(`servicesLayout=${args.servicesLayout}`);
      }
      if (
        args.testimonialsLayout === 'grid' ||
        args.testimonialsLayout === 'carousel' ||
        args.testimonialsLayout === 'marquee'
      ) {
        nextDesign.testimonialsLayout = args.testimonialsLayout;
        changed.push(`testimonialsLayout=${args.testimonialsLayout}`);
      }

      // Breakpoint-isolatable layout, padding, hero & grid properties (all / mobile / tablet / desktop)
      if (
        args.heroLayout === 'split' ||
        args.heroLayout === 'centered' ||
        args.heroLayout === 'full_bleed' ||
        args.heroLayout === 'asymmetric' ||
        args.heroLayout === 'minimal_card' ||
        args.heroLayout === 'poster' ||
        args.heroLayout === 'split_bleed' ||
        args.heroLayout === 'avatar_glass' ||
        args.heroLayout === 'typo_poster' ||
        args.heroLayout === 'editorial_cover'
      ) {
        targetSlice.heroLayout = args.heroLayout;
        if (bp.bespokeHero) {
          delete bp.bespokeHero;
        }
        changed.push(`${scope}:heroLayout=${args.heroLayout}`);
      }
      if (typeof args.heroSlideshow === 'boolean') {
        targetSlice.heroSlideshow = args.heroSlideshow;
        changed.push(`${scope}:heroSlideshow=${args.heroSlideshow}`);
      }
      if (typeof args.heroSlideshowIntervalSec === 'number' && !Number.isNaN(args.heroSlideshowIntervalSec)) {
        const secs = Math.min(10, Math.max(3, Math.round(args.heroSlideshowIntervalSec)));
        targetSlice.heroSlideshowIntervalSec = secs;
        changed.push(`${scope}:heroSlideshowInterval=${secs}s`);
      }
      if (args.heroTextAlign === 'left' || args.heroTextAlign === 'center') {
        targetSlice.heroTextAlign = args.heroTextAlign;
        changed.push(`${scope}:heroAlign=${args.heroTextAlign}`);
      }
      if (typeof args.hideHeroImage === 'boolean') {
        targetSlice.hideHeroImage = args.hideHeroImage;
        changed.push(`${scope}:hideHeroImage=${args.hideHeroImage}`);
      }
      if (args.fontScale === 'compact' || args.fontScale === 'normal' || args.fontScale === 'large') {
        targetSlice.fontScale = args.fontScale;
        changed.push(`${scope}:fontScale=${args.fontScale}`);
      }
      if (args.pagePaddingX === 'compact' || args.pagePaddingX === 'normal' || args.pagePaddingX === 'spacious') {
        targetSlice.pagePaddingX = args.pagePaddingX;
        changed.push(`${scope}:paddingX=${args.pagePaddingX}`);
      }
      if (args.sectionSpacing === 'compact' || args.sectionSpacing === 'normal' || args.sectionSpacing === 'airy') {
        targetSlice.sectionSpacing = args.sectionSpacing;
        changed.push(`${scope}:spacing=${args.sectionSpacing}`);
      }
      if (
        args.heroImageAspect === 'auto' ||
        args.heroImageAspect === 'square' ||
        args.heroImageAspect === 'landscape' ||
        args.heroImageAspect === 'portrait' ||
        args.heroImageAspect === 'wide'
      ) {
        targetSlice.heroImageAspect = args.heroImageAspect;
        changed.push(`${scope}:heroAspect=${args.heroImageAspect}`);
      }
      if (typeof args.heroImageMaxHeight === 'number' && !Number.isNaN(args.heroImageMaxHeight)) {
        const clamped = Math.min(680, Math.max(140, Math.round(args.heroImageMaxHeight)));
        targetSlice.heroImageMaxHeight = clamped;
        changed.push(`${scope}:heroMaxH=${clamped}px`);
      }
      if (
        args.heroImageShape === 'arch' ||
        args.heroImageShape === 'rounded' ||
        args.heroImageShape === 'card' ||
        args.heroImageShape === 'circle'
      ) {
        targetSlice.heroImageShape = args.heroImageShape;
        changed.push(`${scope}:heroShape=${args.heroImageShape}`);
      }
      if (args.heroImageFit === 'cover' || args.heroImageFit === 'contain') {
        targetSlice.heroImageFit = args.heroImageFit;
        changed.push(`${scope}:heroFit=${args.heroImageFit}`);
      }
      if (typeof args.galleryColumns === 'number' && !Number.isNaN(args.galleryColumns)) {
        const cols = Math.min(4, Math.max(1, Math.round(args.galleryColumns)));
        targetSlice.galleryColumns = cols;
        changed.push(`${scope}:galleryCols=${cols}`);
      }
      if (typeof args.galleryLimit === 'number' && !Number.isNaN(args.galleryLimit)) {
        const limit = Math.min(24, Math.max(1, Math.round(args.galleryLimit)));
        nextDesign.galleryLimit = limit;
        changed.push(`galleryLimit=${limit}`);
      }
      if (typeof args.servicesColumns === 'number' && !Number.isNaN(args.servicesColumns)) {
        const cols = Math.min(3, Math.max(1, Math.round(args.servicesColumns)));
        targetSlice.servicesColumns = cols;
        changed.push(`${scope}:servicesCols=${cols}`);
      }
      if (
        args.navStyle === 'classic' ||
        args.navStyle === 'centered' ||
        args.navStyle === 'floating_pill' ||
        args.navStyle === 'none'
      ) {
        nextDesign.navStyle = args.navStyle;
        bp.sectionVisibility = {
          ...(bp.sectionVisibility || {}),
          navbar: args.navStyle !== 'none',
        };
        changed.push(`navStyle=${args.navStyle}`);
      }
      if (
        args.backgroundPattern === 'none' ||
        args.backgroundPattern === 'wave_lines' ||
        args.backgroundPattern === 'iso_grid' ||
        args.backgroundPattern === 'tech_grid' ||
        args.backgroundPattern === 'dot_matrix' ||
        args.backgroundPattern === 'silk_mesh' ||
        args.backgroundPattern === 'editorial_lines'
      ) {
        nextDesign.backgroundPattern = args.backgroundPattern;
        changed.push(`backgroundPattern=${args.backgroundPattern}`);
      }
      if (
        args.atmosphere === 'none' ||
        args.atmosphere === 'cinematic_glow' ||
        args.atmosphere === 'film_grain' ||
        args.atmosphere === 'spotlight'
      ) {
        nextDesign.atmosphere = args.atmosphere;
        changed.push(`atmosphere=${args.atmosphere}`);
      }
      if (args.headlineStyle === 'solid' || args.headlineStyle === 'gradient') {
        nextDesign.headlineStyle = args.headlineStyle;
        changed.push(`headlineStyle=${args.headlineStyle}`);
      }
      if (typeof args.imageHoverZoom === 'boolean') {
        nextDesign.imageHoverZoom = args.imageHoverZoom;
        changed.push(`imageHoverZoom=${args.imageHoverZoom}`);
      }
      if (
        args.sectionDividers === 'subtle' ||
        args.sectionDividers === 'accent_hairline' ||
        args.sectionDividers === 'none'
      ) {
        nextDesign.sectionDividers = args.sectionDividers;
        changed.push(`sectionDividers=${args.sectionDividers}`);
      }
      if (
        args.sectionTransition === 'flat' ||
        args.sectionTransition === 'curve' ||
        args.sectionTransition === 'wave' ||
        args.sectionTransition === 'diagonal' ||
        args.sectionTransition === 'glow_blend'
      ) {
        nextDesign.sectionTransition = args.sectionTransition;
        changed.push(`sectionTransition=${args.sectionTransition}`);
      }
      if (
        args.galleryLayout === 'grid' ||
        args.galleryLayout === 'list' ||
        args.galleryLayout === 'bento' ||
        args.galleryLayout === 'staggered' ||
        args.galleryLayout === 'filmstrip'
      ) {
        nextDesign.galleryLayout = args.galleryLayout;
        changed.push(`galleryLayout=${args.galleryLayout}`);
      }
      if (
        args.galleryAspect === 'auto' ||
        args.galleryAspect === '3/4' ||
        args.galleryAspect === '1/1' ||
        args.galleryAspect === '4/3' ||
        args.galleryAspect === '16/9'
      ) {
        nextDesign.galleryAspect = args.galleryAspect;
        changed.push(`galleryAspect=${args.galleryAspect}`);
      }
      if (typeof args.servicesLimit === 'number' && !Number.isNaN(args.servicesLimit)) {
        const limit = Math.min(30, Math.max(1, Math.round(args.servicesLimit)));
        nextDesign.servicesLimit = limit;
        changed.push(`servicesLimit=${limit}`);
      }
      if (args.productsLayout === 'grid' || args.productsLayout === 'list') {
        nextDesign.productsLayout = args.productsLayout;
        changed.push(`productsLayout=${args.productsLayout}`);
      }
      if (typeof args.productsLimit === 'number' && !Number.isNaN(args.productsLimit)) {
        const limit = Math.min(24, Math.max(1, Math.round(args.productsLimit)));
        nextDesign.productsLimit = limit;
        changed.push(`productsLimit=${limit}`);
      }
      if (typeof args.productsColumns === 'number' && !Number.isNaN(args.productsColumns)) {
        const cols = Math.min(4, Math.max(1, Math.round(args.productsColumns)));
        nextDesign.productsColumns = cols;
        changed.push(`productsColumns=${cols}`);
      }
      if (typeof args.productsMobileColumns === 'number' && !Number.isNaN(args.productsMobileColumns)) {
        const cols = Math.min(2, Math.max(1, Math.round(args.productsMobileColumns)));
        nextDesign.productsMobileColumns = cols;
        changed.push(`productsMobileColumns=${cols}`);
      }
      if (typeof args.testimonialsLimit === 'number' && !Number.isNaN(args.testimonialsLimit)) {
        const limit = Math.min(12, Math.max(1, Math.round(args.testimonialsLimit)));
        nextDesign.testimonialsLimit = limit;
        changed.push(`testimonialsLimit=${limit}`);
      }
      if (typeof args.faqLimit === 'number' && !Number.isNaN(args.faqLimit)) {
        const limit = Math.min(15, Math.max(1, Math.round(args.faqLimit)));
        nextDesign.faqLimit = limit;
        changed.push(`faqLimit=${limit}`);
      }
      if (typeof args.hideServiceImages === 'boolean') {
        nextDesign.hideServiceImages = args.hideServiceImages;
        changed.push(`hideServiceImages=${args.hideServiceImages}`);
      }
      for (const sizeKey of [
        'gallerySize',
        'servicesSize',
        'productsSize',
        'testimonialsSize',
        'faqSize',
        'bookingSize',
      ] as const) {
        const sv = args[sizeKey];
        if (sv === 'compact' || sv === 'normal' || sv === 'large') {
          nextDesign[sizeKey] = sv;
          changed.push(`${sizeKey}=${sv}`);
        }
      }
      if (
        args.cardStyle === 'solid' ||
        args.cardStyle === 'glass' ||
        args.cardStyle === 'elevated' ||
        args.cardStyle === 'editorial' ||
        args.cardStyle === 'brutalist' ||
        args.cardStyle === 'soft_pill' ||
        args.cardStyle === 'framed' ||
        args.cardStyle === 'corporate'
      ) {
        nextDesign.cardStyle = args.cardStyle;
        changed.push(`cardStyle=${args.cardStyle}`);
      }
      if (
        args.motionPreset === 'none' ||
        args.motionPreset === 'subtle' ||
        args.motionPreset === 'editorial' ||
        args.motionPreset === 'cinematic'
      ) {
        nextDesign.motionPreset = args.motionPreset;
        changed.push(`motionPreset=${args.motionPreset}`);
      }

      if (scope !== 'all') {
        nextDesign.responsive = {
          ...(nextDesign.responsive || {}),
          [scope]: targetSlice,
        };
      }

      scopedMap[activeTpl] = nextDesign;
      bp.templateDesignOverrides = scopedMap;
      bp.designOverrides = nextDesign;
      bp.updatedAt = new Date().toISOString();
      return {
        ok: changed.length > 0,
        blueprint: bp,
        changeSummary:
          changed.length > 0
            ? `Customized ${TEMPLATE_ENGINES[activeTpl].name} (${changed.join(', ')})`
            : 'No valid design or layout tokens specified',
        ...(changed.length === 0
          ? { error: 'Pass colors, heroLayout, servicesLayout, device overrides, spacing, or heroImage* parameters.' }
          : {}),
        data: { templateId: activeTpl, device: scope, designOverrides: nextDesign },
      };
    }

    case 'reorder_sections': {
      const activeTpl = resolveTemplateEngineId(bp.templateId);
      const validKeys = ['hero', 'services', 'products', 'portfolio', 'custom', 'testimonials', 'faq', 'booking'];
      const rawOrder = Array.isArray(args.order) ? args.order : [];
      const cleaned = Array.from(
        new Set(
          rawOrder
            .map((k: any) => String(k || '').trim().toLowerCase())
            .filter((k: string) => validKeys.includes(k))
        )
      );
      if (cleaned.length === 0) {
        return {
          ok: false,
          blueprint: bp,
          changeSummary: 'Invalid section order',
          error: `Provide an order array using: ${validKeys.join(', ')}`,
        };
      }
      const scopedMap: Record<string, TemplateDesignOverrides> = { ...(bp.templateDesignOverrides || {}) };
      const nextDesign: TemplateDesignOverrides = {
        ...(scopedMap[activeTpl] || bp.designOverrides || {}),
        sectionOrder: cleaned,
      };
      scopedMap[activeTpl] = nextDesign;
      bp.templateDesignOverrides = scopedMap;
      bp.designOverrides = nextDesign;
      bp.updatedAt = new Date().toISOString();
      return {
        ok: true,
        blueprint: bp,
        changeSummary: `Reordered sections: ${cleaned.join(' → ')}`,
        data: { templateId: activeTpl, sectionOrder: cleaned },
      };
    }

    case 'upsert_custom_section': {
      const title = String(args.title || '').trim().slice(0, 100);
      const targetPageSlug = typeof args.pageSlug === 'string' && args.pageSlug.trim() ? normalizePageSlug(args.pageSlug) : '';
      const targetPageIdx = targetPageSlug
        ? (bp.pages || []).findIndex((p) => p.slug === targetPageSlug)
        : -1;
      if (targetPageSlug && targetPageIdx < 0) {
        return {
          ok: false,
          blueprint: bp,
          changeSummary: `Sub-page "/${targetPageSlug}" not found`,
          error: `No sub-page found with slug "${targetPageSlug}". Create it first with upsert_page.`,
        };
      }

      const list: BlueprintCustomSection[] = targetPageSlug
        ? [...((bp.pages || [])[targetPageIdx]?.sections || [])]
        : [...(bp.customSections || [])];

      if (args.remove) {
        const next = list.filter(
          (s) => !(args.id && s.id === args.id) && !(title && s.title.toLowerCase() === title.toLowerCase())
        );
        if (targetPageSlug && bp.pages) {
          bp.pages[targetPageIdx] = { ...bp.pages[targetPageIdx], sections: next };
        } else {
          bp.customSections = next;
        }
        bp.updatedAt = new Date().toISOString();
        return {
          ok: next.length < list.length,
          blueprint: bp,
          changeSummary: next.length < list.length ? 'Removed custom section' : 'Custom section not found',
          ...(next.length === list.length ? { error: 'No matching custom section found.' } : {}),
        };
      }
      if (!title) {
        return { ok: false, blueprint: bp, changeSummary: 'Missing section title', error: 'title is required.' };
      }
      const validLayouts = BLUEPRINT_CUSTOM_SECTION_LAYOUTS;
      const layout: BlueprintCustomSectionLayout = (validLayouts as readonly string[]).includes(args.layout)
        ? (args.layout as BlueprintCustomSectionLayout)
        : 'cards';
      const parsedItems: NonNullable<BlueprintCustomSection['items']> = Array.isArray(args.items)
        ? args.items
            .map((it: any) => {
              if (typeof it === 'string') {
                const [l, ...rest] = it.split(':');
                return { label: (l || '').trim().slice(0, 80), detail: rest.join(':').trim().slice(0, 220) };
              }
              return {
                label: String(it?.label || '').trim().slice(0, 80),
                detail: String(it?.detail || '').trim().slice(0, 400),
                ...(typeof it?.icon === 'string' && it.icon.trim() ? { icon: resolveCzIconName(it.icon) || it.icon.trim().slice(0, 32) } : {}),
                ...(typeof it?.url === 'string' && it.url.trim() ? { url: it.url.trim().slice(0, 300) } : {}),
                ...(typeof it?.tag === 'string' && it.tag.trim() ? { tag: it.tag.trim().slice(0, 40) } : {}),
                ...(typeof it?.imageUrl === 'string' && it.imageUrl.trim() ? { imageUrl: it.imageUrl.trim().slice(0, 500) } : {}),
                ...(typeof it?.price === 'string' && it.price.trim() ? { price: it.price.trim().slice(0, 40) } : {}),
              };
            })
            .filter((it: { label: string; detail: string; url?: string }) => Boolean(it.label || it.detail || it.url))
            .slice(0, 12)
        : [];

      const resolveVaultPhoto = (photoNum: unknown): string | undefined => {
        const n = typeof photoNum === 'number' ? Math.floor(photoNum) : NaN;
        if (!Number.isFinite(n) || n < 1) return undefined;
        const asset = (bp.mediaVault || [])[n - 1];
        return asset ? getAssetRenderSource(asset) || asset.url : undefined;
      };

      const imageUrl =
        (typeof args.imageUrl === 'string' && args.imageUrl.trim() ? args.imageUrl.trim().slice(0, 500) : undefined) ||
        resolveVaultPhoto(args.photoNumber);
      const beforeImageUrl =
        (typeof args.beforeImageUrl === 'string' && args.beforeImageUrl.trim() ? args.beforeImageUrl.trim().slice(0, 500) : undefined) ||
        resolveVaultPhoto(args.beforePhotoNumber);
      const afterImageUrl =
        (typeof args.afterImageUrl === 'string' && args.afterImageUrl.trim() ? args.afterImageUrl.trim().slice(0, 500) : undefined) ||
        resolveVaultPhoto(args.afterPhotoNumber);

      const idx = list.findIndex(
        (s) => (args.id && s.id === args.id) || s.title.toLowerCase() === title.toLowerCase()
      );
      const entry: BlueprintCustomSection = {
        id: idx >= 0 ? list[idx].id : `sec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title,
        ...(typeof args.eyebrow === 'string' && args.eyebrow.trim() ? { eyebrow: args.eyebrow.trim().slice(0, 40) } : {}),
        ...(typeof args.subtitle === 'string' && args.subtitle.trim() ? { subtitle: args.subtitle.trim().slice(0, 260) } : {}),
        ...(typeof args.body === 'string' && args.body.trim() ? { body: args.body.trim().slice(0, 2000) } : {}),
        layout,
        items: parsedItems,
        ...(typeof args.ctaText === 'string' && args.ctaText.trim() ? { ctaText: args.ctaText.trim().slice(0, 50) } : {}),
        ...(typeof args.ctaHref === 'string' && args.ctaHref.trim() ? { ctaHref: args.ctaHref.trim().slice(0, 120) } : {}),
        ...(imageUrl ? { imageUrl } : {}),
        ...(args.mediaSide === 'left' || args.mediaSide === 'right' ? { mediaSide: args.mediaSide } : {}),
        ...(typeof args.embedUrl === 'string' && args.embedUrl.trim() ? { embedUrl: args.embedUrl.trim().slice(0, 500) } : {}),
        ...(args.aspectRatio === '16:9' || args.aspectRatio === '4:3' || args.aspectRatio === '21:9' || args.aspectRatio === '1:1'
          ? { aspectRatio: args.aspectRatio }
          : {}),
        ...(beforeImageUrl ? { beforeImageUrl } : {}),
        ...(afterImageUrl ? { afterImageUrl } : {}),
        ...(typeof args.beforeLabel === 'string' && args.beforeLabel.trim() ? { beforeLabel: args.beforeLabel.trim().slice(0, 30) } : {}),
        ...(typeof args.afterLabel === 'string' && args.afterLabel.trim() ? { afterLabel: args.afterLabel.trim().slice(0, 30) } : {}),
        ...(typeof args.countdownTargetIso === 'string' && args.countdownTargetIso.trim()
          ? { countdownTargetIso: args.countdownTargetIso.trim().slice(0, 40) }
          : {}),
        ...(typeof args.countdownExpiredText === 'string' && args.countdownExpiredText.trim()
          ? { countdownExpiredText: args.countdownExpiredText.trim().slice(0, 80) }
          : {}),
        ...(typeof args.html === 'string' && args.html.trim() ? { html: args.html.trim().slice(0, 12000) } : {}),
      };
      if (idx >= 0) {
        list[idx] = entry;
      } else {
        list.push(entry);
      }

      if (targetPageSlug && bp.pages) {
        bp.pages[targetPageIdx] = { ...bp.pages[targetPageIdx], sections: list };
      } else {
        bp.customSections = list;
        bp.sectionVisibility = { ...(bp.sectionVisibility || {}), custom: true };
      }
      bp.updatedAt = new Date().toISOString();

      // Detect any social platforms in social_bar that have no configured link yet (defaulting safely to "#")
      const unsetPlatforms: string[] = [];
      if (layout === 'social_bar' && parsedItems.length > 0) {
        for (const item of parsedItems) {
          const platform = item.icon || item.label || 'website';
          const resolved = resolveBlueprintSocialUrl(bp, platform, item.url || item.detail);
          if (!resolved.isConfigured && resolved.platformKey && !unsetPlatforms.includes(resolved.platformKey)) {
            unsetPlatforms.push(resolved.platformKey);
          }
        }
      }

      const unsetSuffix =
        unsetPlatforms.length > 0
          ? ` (Unset social links defaulted to "#": ${unsetPlatforms.join(', ')} — remind the owner to add them in Business Setup → Social Links)`
          : '';
      const pageSuffix = targetPageSlug ? ` on /${targetPageSlug}` : '';

      return {
        ok: true,
        blueprint: bp,
        changeSummary: `${idx >= 0 ? 'Updated' : 'Added'} section "${title}" (${layout})${pageSuffix}${unsetSuffix}`,
        data: {
          section: entry,
          ...(targetPageSlug ? { pageSlug: targetPageSlug } : {}),
          ...(unsetPlatforms.length > 0 ? { unsetPlatforms } : {}),
        },
      };
    }

    case 'compose_bespoke_section': {
      const placement = args.placement === 'hero' ? 'hero' : 'body';
      const activeTpl = resolveTemplateEngineId(bp.templateId);
      const rawId = typeof args.id === 'string' ? args.id.trim() : '';
      const title = String(args.title || '').trim().slice(0, 100);
      const html = typeof args.html === 'string' ? args.html.trim().slice(0, 20000) : '';
      const css = typeof args.css === 'string' ? args.css.trim().slice(0, 10000) : undefined;
      const fullBleed = typeof args.fullBleed === 'boolean' ? args.fullBleed : true;

      if (placement === 'hero') {
        if (args.remove === true) {
          if (!bp.bespokeHero) {
            return { ok: true, blueprint: bp, changeSummary: 'Hero is already using standard template layout' };
          }
          delete bp.bespokeHero;
          bp.updatedAt = new Date().toISOString();
          return {
            ok: true,
            blueprint: bp,
            changeSummary: 'Reverted bespoke Hero back to standard Hero layout',
            data: { revertedHero: true },
          };
        }
        if (!html) {
          return {
            ok: false,
            blueprint: bp,
            changeSummary: 'Missing bespoke HTML',
            error: 'Provide html for the bespoke Hero section (or set remove=true to revert).',
          };
        }
        const heroTitle = title || bp.bespokeHero?.title || 'Bespoke Hero';
        bp.bespokeHero = {
          id: 'hero',
          title: heroTitle,
          html,
          css: css || undefined,
          templateId: activeTpl,
        };
        bp.sectionVisibility = { ...(bp.sectionVisibility || {}), hero: true };
        bp.updatedAt = new Date().toISOString();
        return {
          ok: true,
          blueprint: bp,
          changeSummary: `Composed bespoke Hero "${heroTitle}"`,
          data: {
            placement: 'hero',
            title: heroTitle,
            templateId: activeTpl,
          },
        };
      }

      // placement === 'body' (Home or Sub-Page composable section layer)
      const targetPageSlug =
        typeof args.pageSlug === 'string' && args.pageSlug.trim()
          ? normalizePageSlug(args.pageSlug)
          : '';
      let targetPageIdx = -1;
      if (targetPageSlug) {
        targetPageIdx = (bp.pages || []).findIndex((p) => p.slug === targetPageSlug);
        if (targetPageIdx < 0) {
          return {
            ok: false,
            blueprint: bp,
            changeSummary: `Page "/${targetPageSlug}" not found`,
            error: `Sub-page "/${targetPageSlug}" does not exist yet. Create it with upsert_page first.`,
          };
        }
      }

      const list: BlueprintCustomSection[] =
        targetPageIdx >= 0 ? [...(bp.pages![targetPageIdx].sections || [])] : [...(bp.customSections || [])];

      const idx = list.findIndex(
        (s) => (rawId && s.id === rawId) || (title && s.title.toLowerCase() === title.toLowerCase())
      );

      if (args.remove === true) {
        if (idx < 0) {
          return {
            ok: false,
            blueprint: bp,
            changeSummary: 'Bespoke section not found',
            error: `No matching section found for id="${rawId}" or title="${title}".`,
          };
        }
        const [removed] = list.splice(idx, 1);
        if (targetPageIdx >= 0) {
          bp.pages![targetPageIdx] = { ...bp.pages![targetPageIdx], sections: list };
        } else {
          bp.customSections = list;
        }
        bp.updatedAt = new Date().toISOString();
        return {
          ok: true,
          blueprint: bp,
          changeSummary: `Removed bespoke section "${removed.title}"`,
          data: { removedId: removed.id, ...(targetPageSlug ? { pageSlug: targetPageSlug } : {}) },
        };
      }

      if (!html) {
        return {
          ok: false,
          blueprint: bp,
          changeSummary: 'Missing bespoke HTML',
          error: 'html is required when composing a bespoke section.',
        };
      }

      const existing = idx >= 0 ? list[idx] : undefined;
      const resolvedTitle = title || existing?.title || 'Bespoke Section';
      const entry: BlueprintCustomSection = {
        id: existing?.id || rawId || `bespoke-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        title: resolvedTitle,
        layout: 'bespoke',
        html,
        css: css !== undefined ? (css || undefined) : existing?.css,
        fullBleed,
      };

      if (idx >= 0) list[idx] = entry;
      else list.push(entry);

      if (targetPageIdx >= 0) {
        bp.pages![targetPageIdx] = { ...bp.pages![targetPageIdx], sections: list.slice(0, 12) };
      } else {
        bp.customSections = list.slice(0, 12);
        bp.sectionVisibility = { ...(bp.sectionVisibility || {}), custom: true };
      }
      bp.updatedAt = new Date().toISOString();

      return {
        ok: true,
        blueprint: bp,
        changeSummary: `${idx >= 0 ? 'Updated' : 'Added'} bespoke section "${resolvedTitle}"${targetPageSlug ? ` on /${targetPageSlug}` : ''}`,
        data: {
          section: { id: entry.id, title: entry.title, layout: entry.layout, fullBleed: entry.fullBleed },
          ...(targetPageSlug ? { pageSlug: targetPageSlug } : {}),
        },
      };
    }

    case 'upsert_page': {
      const slug = normalizePageSlug(String(args.slug || ''));
      const title = String(args.title || '').trim().slice(0, 100);
      if (!slug) {
        return {
          ok: false,
          blueprint: bp,
          changeSummary: 'Invalid page slug',
          error: 'Provide a URL-safe slug like "about", "pricing", "lookbook", or "policies" (system routes like "api" or "studio" are reserved).',
        };
      }
      if (!title) {
        return { ok: false, blueprint: bp, changeSummary: 'Missing page title', error: 'title is required.' };
      }

      const existingPages: BlueprintPage[] = [...(bp.pages || [])];
      const idx = existingPages.findIndex((p) => p.slug === slug);
      const prev = idx >= 0 ? existingPages[idx] : undefined;

      const resolveVaultPhoto = (photoNum: unknown): string | undefined => {
        const n = typeof photoNum === 'number' ? Math.floor(photoNum) : NaN;
        if (!Number.isFinite(n) || n < 1) return undefined;
        const asset = (bp.mediaVault || [])[n - 1];
        return asset ? getAssetRenderSource(asset) || asset.url : undefined;
      };

      const heroImageUrl =
        (typeof args.heroImageUrl === 'string' && args.heroImageUrl.trim()
          ? args.heroImageUrl.trim().slice(0, 500)
          : undefined) ||
        resolveVaultPhoto(args.heroPhotoNumber) ||
        (args.heroImageUrl === '' ? undefined : prev?.heroImageUrl);

      let nextSections: BlueprintCustomSection[] = prev?.sections || [];
      if (Array.isArray(args.sections)) {
        nextSections = args.sections
          .map((rawSec: any, sIdx: number): BlueprintCustomSection | null => {
            const sTitle = String(rawSec?.title || '').trim().slice(0, 100);
            if (!sTitle && !rawSec?.html && !rawSec?.body) return null;
            const layout: BlueprintCustomSectionLayout = (BLUEPRINT_CUSTOM_SECTION_LAYOUTS as readonly string[]).includes(
              rawSec?.layout
            )
              ? (rawSec.layout as BlueprintCustomSectionLayout)
              : 'split_feature';

            let rawItems: any[] = Array.isArray(rawSec?.items) ? rawSec.items : [];
            if (rawItems.length === 0 && typeof rawSec?.itemsJson === 'string' && rawSec.itemsJson.trim()) {
              try {
                const parsed = JSON.parse(rawSec.itemsJson);
                if (Array.isArray(parsed)) rawItems = parsed;
              } catch {}
            }

            const items = rawItems
              .map((it: any) => ({
                label: String(it?.label || '').trim().slice(0, 80),
                detail: String(it?.detail || '').trim().slice(0, 400),
                ...(typeof it?.icon === 'string' && it.icon.trim()
                  ? { icon: resolveCzIconName(it.icon) || it.icon.trim().slice(0, 32) }
                  : {}),
                ...(typeof it?.url === 'string' && it.url.trim() ? { url: it.url.trim().slice(0, 300) } : {}),
                ...(typeof it?.tag === 'string' && it.tag.trim() ? { tag: it.tag.trim().slice(0, 40) } : {}),
                ...(typeof it?.imageUrl === 'string' && it.imageUrl.trim() ? { imageUrl: it.imageUrl.trim().slice(0, 500) } : {}),
                ...(typeof it?.price === 'string' && it.price.trim() ? { price: it.price.trim().slice(0, 40) } : {}),
              }))
              .filter((it) => Boolean(it.label || it.detail || it.url))
              .slice(0, 12);

            return {
              id:
                typeof rawSec?.id === 'string' && rawSec.id.trim()
                  ? rawSec.id.trim().slice(0, 60)
                  : `pg-${slug}-sec-${sIdx + 1}-${Date.now().toString(36)}`,
              title: sTitle || title,
              ...(typeof rawSec?.eyebrow === 'string' && rawSec.eyebrow.trim() ? { eyebrow: rawSec.eyebrow.trim().slice(0, 40) } : {}),
              ...(typeof rawSec?.subtitle === 'string' && rawSec.subtitle.trim() ? { subtitle: rawSec.subtitle.trim().slice(0, 260) } : {}),
              ...(typeof rawSec?.body === 'string' && rawSec.body.trim() ? { body: rawSec.body.trim().slice(0, 2000) } : {}),
              layout,
              items,
              ...(typeof rawSec?.imageUrl === 'string' && rawSec.imageUrl.trim() ? { imageUrl: rawSec.imageUrl.trim().slice(0, 500) } : {}),
              ...(rawSec?.mediaSide === 'left' || rawSec?.mediaSide === 'right' ? { mediaSide: rawSec.mediaSide } : {}),
              ...(typeof rawSec?.embedUrl === 'string' && rawSec.embedUrl.trim() ? { embedUrl: rawSec.embedUrl.trim().slice(0, 500) } : {}),
              ...(rawSec?.aspectRatio === '16:9' || rawSec?.aspectRatio === '4:3' || rawSec?.aspectRatio === '21:9' || rawSec?.aspectRatio === '1:1'
                ? { aspectRatio: rawSec.aspectRatio }
                : {}),
              ...(typeof rawSec?.ctaText === 'string' && rawSec.ctaText.trim() ? { ctaText: rawSec.ctaText.trim().slice(0, 50) } : {}),
              ...(typeof rawSec?.ctaHref === 'string' && rawSec.ctaHref.trim() ? { ctaHref: rawSec.ctaHref.trim().slice(0, 120) } : {}),
              ...(typeof rawSec?.html === 'string' && rawSec.html.trim() ? { html: rawSec.html.trim().slice(0, 12000) } : {}),
            };
          })
          .filter((s): s is BlueprintCustomSection => Boolean(s))
          .slice(0, 12);
      }

      const nextPage: BlueprintPage = {
        id: prev?.id || `page-${slug}-${Date.now().toString(36)}`,
        slug,
        title,
        navLabel:
          typeof args.navLabel === 'string' && args.navLabel.trim()
            ? args.navLabel.trim().slice(0, 32)
            : prev?.navLabel || title.slice(0, 32),
        showInNav: typeof args.showInNav === 'boolean' ? args.showInNav : prev?.showInNav ?? true,
        ...(typeof args.eyebrow === 'string' && args.eyebrow.trim()
          ? { eyebrow: args.eyebrow.trim().slice(0, 40) }
          : prev?.eyebrow
            ? { eyebrow: prev.eyebrow }
            : {}),
        ...(typeof args.subtitle === 'string' && args.subtitle.trim()
          ? { subtitle: args.subtitle.trim().slice(0, 260) }
          : prev?.subtitle
            ? { subtitle: prev.subtitle }
            : {}),
        ...(heroImageUrl ? { heroImageUrl } : {}),
        ...(args.metaTitle || args.metaDescription || prev?.seo
          ? {
              seo: {
                ...(prev?.seo || {}),
                ...(typeof args.metaTitle === 'string' && args.metaTitle.trim()
                  ? { metaTitle: args.metaTitle.trim().slice(0, 80) }
                  : {}),
                ...(typeof args.metaDescription === 'string' && args.metaDescription.trim()
                  ? { metaDescription: args.metaDescription.trim().slice(0, 180) }
                  : {}),
              },
            }
          : {}),
        sections: nextSections,
        includeBookingForm:
          typeof args.includeBookingForm === 'boolean'
            ? args.includeBookingForm
            : prev?.includeBookingForm ?? false,
      };

      if (idx >= 0) {
        existingPages[idx] = nextPage;
      } else {
        existingPages.push(nextPage);
      }
      bp.pages = existingPages.slice(0, 12);
      bp.updatedAt = new Date().toISOString();

      return {
        ok: true,
        blueprint: bp,
        changeSummary: `${idx >= 0 ? 'Updated' : 'Created'} sub-page "/${slug}" (${title}, ${nextSections.length} sections)`,
        data: { page: nextPage, totalPages: bp.pages.length },
      };
    }

    case 'delete_page': {
      const slug = normalizePageSlug(String(args.slug || ''));
      const existingPages = bp.pages || [];
      const nextPages = existingPages.filter((p) => p.slug !== slug);
      if (nextPages.length === existingPages.length) {
        return {
          ok: false,
          blueprint: bp,
          changeSummary: `Page "/${slug}" not found`,
          error: `No sub-page found with slug "${slug}".`,
        };
      }
      bp.pages = nextPages;
      bp.updatedAt = new Date().toISOString();
      return {
        ok: true,
        blueprint: bp,
        changeSummary: `Deleted sub-page "/${slug}"`,
        data: { remainingPages: nextPages.map((p) => p.slug) },
      };
    }

    case 'configure_booking_form': {
      if (args.resetToDefault) {
        delete bp.customEnquiryFields;
        bp.updatedAt = new Date().toISOString();
        return {
          ok: true,
          blueprint: bp,
          changeSummary: 'Reset booking form fields to default niche questions',
        };
      }
      const rawFields = Array.isArray(args.fields) ? args.fields : [];
      const allowedTypes = new Set(['text', 'textarea', 'date', 'select']);
      const parsedFields: BlueprintCustomEnquiryField[] = rawFields
        .map((f: any, idx: number): BlueprintCustomEnquiryField | null => {
          const label = String(f?.label || '').trim().slice(0, 60);
          if (!label) return null;
          const rawName = String(f?.name || label)
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 32);
          const name = rawName || `field_${idx + 1}`;
          const fType = allowedTypes.has(String(f?.type || '').toLowerCase())
            ? (String(f.type).toLowerCase() as BlueprintCustomEnquiryField['type'])
            : 'text';
          const options: string[] = Array.isArray(f?.options)
            ? f.options.map((o: any) => String(o || '').trim()).filter(Boolean).slice(0, 12)
            : typeof f?.optionsCsv === 'string' && f.optionsCsv.trim()
              ? f.optionsCsv.split(',').map((o: string) => o.trim()).filter(Boolean).slice(0, 12)
              : [];
          const isReq = f?.required === true || String(f?.required || '').toLowerCase() === 'true';
          return {
            name,
            label,
            type: fType,
            ...(typeof f?.placeholder === 'string' && f.placeholder.trim()
              ? { placeholder: f.placeholder.trim().slice(0, 90) }
              : {}),
            required: isReq,
            ...(fType === 'select' && options.length > 0 ? { options } : {}),
          };
        })
        .filter((f): f is BlueprintCustomEnquiryField => Boolean(f))
        .slice(0, 8);

      if (parsedFields.length === 0) {
        return {
          ok: false,
          blueprint: bp,
          changeSummary: 'No valid booking form fields provided',
          error: 'Pass a fields array with at least one field containing label and type ("text"|"textarea"|"date"|"select").',
        };
      }

      bp.customEnquiryFields = parsedFields;
      bp.updatedAt = new Date().toISOString();
      return {
        ok: true,
        blueprint: bp,
        changeSummary: `Updated booking form with ${parsedFields.length} custom field${parsedFields.length === 1 ? '' : 's'} (${parsedFields.map((f) => f.label).join(', ')})`,
        data: { customEnquiryFields: parsedFields },
      };
    }

    case 'inject_slot': {
      const slot = typeof args.slot === 'string' ? args.slot.trim() : '';
      if (!(BLUEPRINT_INJECTION_SLOTS as readonly string[]).includes(slot)) {
        return {
          ok: false,
          blueprint: bp,
          changeSummary: `Invalid injection slot "${slot}". Allowed: ${BLUEPRINT_INJECTION_SLOTS.join(', ')}`,
        };
      }
      const typedSlot = slot as BlueprintSlotId;
      const activeTpl = resolveTemplateEngineId(bp.templateId);
      const scopedInjMap: Record<string, Partial<Record<BlueprintSlotId, string>>> = {
        ...(bp.templateInjections || {}),
      };
      const baseActiveInj =
        scopedInjMap[activeTpl] ||
        (bp.templateInjections ? {} : { ...(bp.injections || {}) });
      const nextInjections: Partial<Record<BlueprintSlotId, string>> = { ...baseActiveInj };

      if (args.clear === true) {
        delete nextInjections[typedSlot];
        scopedInjMap[activeTpl] = nextInjections;
        bp.templateInjections = scopedInjMap;
        bp.injections = nextInjections;
        bp.updatedAt = new Date().toISOString();
        return {
          ok: true,
          blueprint: bp,
          changeSummary: `Cleared injection slot "${typedSlot}" for ${TEMPLATE_ENGINES[activeTpl].name}`,
          data: { templateId: activeTpl, slot: typedSlot, activeInjections: Object.keys(nextInjections) },
        };
      }

      const rawHtml = typeof args.html === 'string' ? args.html.trim().slice(0, 12000) : '';
      const rawCss = typeof args.css === 'string' ? args.css.trim().slice(0, 4000) : '';
      if (!rawHtml && !rawCss) {
        return {
          ok: false,
          blueprint: bp,
          changeSummary: 'Provide sanitized HTML (`html`), CSS (`css`), or `clear: true`.',
        };
      }

      if (rawHtml) {
        nextInjections[typedSlot] = rawHtml;
        scopedInjMap[activeTpl] = nextInjections;
        bp.templateInjections = scopedInjMap;
        bp.injections = nextInjections;
      }

      if (rawCss) {
        const prevTplOverrides = bp.templateDesignOverrides?.[activeTpl] || {};
        const prevTplCss = prevTplOverrides.customCss || '';
        const nextTplCss = [prevTplCss, rawCss].filter(Boolean).join('\n').slice(0, 6000);
        const nextOv = { ...prevTplOverrides, customCss: nextTplCss };
        bp.templateDesignOverrides = {
          ...(bp.templateDesignOverrides || {}),
          [activeTpl]: nextOv,
        };
        bp.designOverrides = nextOv;
      }

      bp.updatedAt = new Date().toISOString();

      // Detect any {{social_url:platform}} placeholders whose platform is not configured yet
      const savedSocialMap = resolveBlueprintSocialMap(bp);
      const unsetPlatforms: string[] = [];
      const tokenRe = /\{\{\s*social_url:([a-z0-9_-]+)\s*\}\}/gi;
      let tokenMatch: RegExpExecArray | null;
      while ((tokenMatch = tokenRe.exec(rawHtml)) !== null) {
        const key = resolveCzIconName(tokenMatch[1]) || tokenMatch[1].toLowerCase();
        if (key && !savedSocialMap[key] && !unsetPlatforms.includes(key)) {
          unsetPlatforms.push(key);
        }
      }
      const unsetNote =
        unsetPlatforms.length > 0
          ? ` (Unset social links defaulted to "#": ${unsetPlatforms.join(', ')} — remind the owner to add them in Business Setup → Social Links)`
          : '';

      return {
        ok: true,
        blueprint: bp,
        changeSummary: `Injected content into "${typedSlot}" for ${TEMPLATE_ENGINES[activeTpl].name}${unsetNote}`,
        data: {
          templateId: activeTpl,
          slot: typedSlot,
          activeInjections: Object.keys(nextInjections),
          cssApplied: Boolean(rawCss),
          ...(unsetPlatforms.length > 0 ? { unsetPlatforms } : {}),
        },
      };
    }

    case 'configure_seo': {
      const ALLOWED_SCHEMA_TYPES = [
        'LocalBusiness',
        'BeautySalon',
        'PhotographyBusiness',
        'EventVenue',
        'Bakery',
        'ProfessionalService',
      ] as const;
      type SeoConfig = NonNullable<BusinessBlueprint['seo']>;
      const prevSeo: SeoConfig = { ...(bp.seo || {}) };
      const nextSeo: SeoConfig = { ...prevSeo };

      if (typeof args.metaTitle === 'string') {
        const val = args.metaTitle.trim().slice(0, 120);
        if (val) nextSeo.metaTitle = val;
        else delete nextSeo.metaTitle;
      }
      if (typeof args.metaDescription === 'string') {
        const val = args.metaDescription.trim().slice(0, 320);
        if (val) nextSeo.metaDescription = val;
        else delete nextSeo.metaDescription;
      }
      if (Array.isArray(args.keywords)) {
        const cleanKeywords = args.keywords
          .filter((k: unknown): k is string => typeof k === 'string' && k.trim().length > 0)
          .map((k: string) => k.trim().slice(0, 60))
          .slice(0, 15);
        nextSeo.keywords = cleanKeywords;
      }
      if (typeof args.canonicalUrl === 'string') {
        const val = args.canonicalUrl.trim().slice(0, 300);
        if (/^https?:\/\//i.test(val)) nextSeo.canonicalUrl = val;
        else if (!val) delete nextSeo.canonicalUrl;
      }
      if (typeof args.ogImageUrl === 'string') {
        const val = args.ogImageUrl.trim().slice(0, 300);
        if (/^https?:\/\//i.test(val)) nextSeo.ogImageUrl = val;
        else if (!val) delete nextSeo.ogImageUrl;
      }
      if (typeof args.ogPhotoNumber === 'number' && !Number.isNaN(args.ogPhotoNumber)) {
        const idx = Math.round(args.ogPhotoNumber) - 1;
        const picked = (bp.mediaVault || [])[idx];
        const candidateUrl = picked ? getAssetPosterUrl(picked) || getAssetRenderSource(picked) || picked.url : '';
        if (candidateUrl && /^https?:\/\//i.test(candidateUrl)) {
          nextSeo.ogImageUrl = candidateUrl;
        }
      }
      if (typeof args.noIndex === 'boolean') {
        nextSeo.noIndex = args.noIndex;
      }
      if (typeof args.schemaType === 'string') {
        const candidate = args.schemaType.trim();
        if ((ALLOWED_SCHEMA_TYPES as readonly string[]).includes(candidate)) {
          nextSeo.schemaType = candidate as (typeof ALLOWED_SCHEMA_TYPES)[number];
        }
      }
      if (typeof args.priceRange === 'string') {
        const val = args.priceRange.trim().slice(0, 20);
        if (val) nextSeo.priceRange = val;
        else delete nextSeo.priceRange;
      }
      if (typeof args.openingHours === 'string') {
        const val = args.openingHours.trim().slice(0, 100);
        if (val) nextSeo.openingHours = val;
        else delete nextSeo.openingHours;
      }
      if (typeof args.areaServed === 'string') {
        const val = args.areaServed.trim().slice(0, 120);
        if (val) nextSeo.areaServed = val;
        else delete nextSeo.areaServed;
      }

      bp.seo = nextSeo;
      bp.updatedAt = new Date().toISOString();
      return {
        ok: true,
        blueprint: bp,
        changeSummary: 'Updated SEO metadata & Schema.org configuration',
        data: { seo: nextSeo },
      };
    }

    case 'toggle_section_visibility': {
      const valid = ['navbar', 'hero', 'services', 'products', 'portfolio', 'custom', 'testimonials', 'faq', 'booking', 'footer'];
      const sec = String(args.section || '').trim().toLowerCase();
      if (!valid.includes(sec)) {
        return { ok: false, blueprint: bp, changeSummary: 'Invalid section name', error: `Section must be one of: ${valid.join(', ')}` };
      }
      const visible = Boolean(args.visible);
      bp.sectionVisibility = { ...(bp.sectionVisibility || {}), [sec]: visible };
      if (sec === 'navbar') {
        const activeTpl = resolveTemplateEngineId(bp.templateId);
        const scopedMap: Record<string, TemplateDesignOverrides> = { ...(bp.templateDesignOverrides || {}) };
        const curOv: TemplateDesignOverrides = { ...(scopedMap[activeTpl] || bp.designOverrides || {}) };
        if (!visible) {
          curOv.navStyle = 'none';
        } else if (curOv.navStyle === 'none') {
          curOv.navStyle = activeTpl === 'noir-showcase' ? 'floating_pill' : 'classic';
        }
        scopedMap[activeTpl] = curOv;
        bp.templateDesignOverrides = scopedMap;
        bp.designOverrides = curOv;
      }
      bp.updatedAt = new Date().toISOString();
      return {
        ok: true,
        blueprint: bp,
        changeSummary: `${visible ? 'Shown' : 'Hidden'} "${sec}" section`,
        data: { section: sec, visible, sectionVisibility: bp.sectionVisibility },
      };
    }

    case 'upsert_service_package': {
      const cleanName = String(args.name || '').trim().slice(0, 80);
      if (!cleanName) {
        return { ok: false, blueprint: bp, changeSummary: 'Missing service name', error: 'Service name is required' };
      }

      const items = bp.modules.services.items || [];
      const existingIdx = items.findIndex(
        (s) => (args.id && s.id === args.id) || s.name.toLowerCase() === cleanName.toLowerCase()
      );

      if (existingIdx === -1 && plan !== 'pro' && items.length >= FREE_PLAN_SERVICE_LIMIT) {
        return {
          ok: false,
          blueprint: bp,
          changeSummary: `Free plan limit (${FREE_PLAN_SERVICE_LIMIT} services)`,
          error: `Free plan supports up to ${FREE_PLAN_SERVICE_LIMIT} services. Upgrade to Pro for unlimited packages.`,
        };
      }

      const numericPrice = typeof args.price === 'number' && !Number.isNaN(args.price) ? Math.max(0, args.price) : 0;
      const requestedMode = args.priceMode as ServicePriceMode | undefined;
      const finalMode: ServicePriceMode =
        numericPrice <= 0 ? 'quote' : requestedMode && ['fixed', 'starting_at', 'quote'].includes(requestedMode) ? requestedMode : 'fixed';

      const resolveServiceImageArg = (): { provided: boolean; url?: string; isVideo?: boolean } => {
        if (typeof args.mediaAssetId === 'string' && args.mediaAssetId.trim()) {
          const found = (bp.mediaVault || []).find((m) => m.id === args.mediaAssetId.trim());
          const src = getAssetRenderSource(found);
          if (found && src) {
            return { provided: true, url: src, isVideo: resolveAssetMediaKind(found) === 'video' };
          }
        }
        if (typeof args.photoNumber === 'number' && !Number.isNaN(args.photoNumber)) {
          const vault = (bp.mediaVault || []).filter((m) => Boolean(getAssetRenderSource(m)));
          const asset = vault[Math.max(0, Math.round(args.photoNumber) - 1)];
          const src = getAssetRenderSource(asset);
          if (asset && src) {
            return { provided: true, url: src, isVideo: resolveAssetMediaKind(asset) === 'video' };
          }
        }
        if (typeof args.imageUrl === 'string') {
          const trimmed = args.imageUrl.trim();
          if (!trimmed) return { provided: true, url: undefined };
          if (/^(https?:\/\/|data:(?:image|video)\/|\/api\/media\/ig\b)/i.test(trimmed)) {
            return { provided: true, url: trimmed.slice(0, 600000), isVideo: isVideoMediaUrl(trimmed) };
          }
        }
        return { provided: false };
      };
      const resolvedImg = resolveServiceImageArg();
      const mediaNote = resolvedImg.provided
        ? resolvedImg.url
          ? resolvedImg.isVideo
            ? ' (with video)'
            : ' (with photo)'
          : ' (removed media)'
        : '';

      if (existingIdx >= 0) {
        const cur = items[existingIdx];
        items[existingIdx] = {
          ...cur,
          name: cleanName,
          price: args.price !== undefined ? numericPrice : cur.price,
          priceMode: args.price !== undefined || requestedMode ? finalMode : cur.priceMode,
          description: typeof args.description === 'string' ? args.description.trim().slice(0, 220) : cur.description,
          durationMinutes: typeof args.durationMinutes === 'number' ? args.durationMinutes : cur.durationMinutes,
          tag: typeof args.tag === 'string' ? args.tag.trim().toUpperCase().slice(0, 20) : cur.tag,
          ...(resolvedImg.provided ? { imageUrl: resolvedImg.url } : {}),
        };
        bp.modules.services.items = items;
        bp.updatedAt = new Date().toISOString();
        return {
          ok: true,
          blueprint: bp,
          changeSummary: `Updated service "${cleanName}"${mediaNote}`,
          data: { service: items[existingIdx] },
        };
      }

      const created = {
        id: `srv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        price: numericPrice,
        priceMode: finalMode,
        durationMinutes: typeof args.durationMinutes === 'number' ? args.durationMinutes : 60,
        locationType: 'in_studio' as const,
        description: typeof args.description === 'string' ? args.description.trim().slice(0, 220) : '',
        tag: typeof args.tag === 'string' ? args.tag.trim().toUpperCase().slice(0, 20) : 'SIGNATURE',
        ...(resolvedImg.provided && resolvedImg.url ? { imageUrl: resolvedImg.url } : {}),
        enabled: true,
      };
      bp.modules.services.items = [...items, created];
      bp.updatedAt = new Date().toISOString();
      const sym = SUPPORTED_CURRENCIES[bp.profile.currency || 'NGN']?.symbol || '₦';
      const priceStr = finalMode === 'quote' ? 'Custom Quote' : `${finalMode === 'starting_at' ? 'From ' : ''}${sym}${numericPrice.toLocaleString('en-US')}`;
      return {
        ok: true,
        blueprint: bp,
        changeSummary: `Added service "${cleanName}" (${priceStr})${resolvedImg.provided && resolvedImg.url ? mediaNote : ''}`,
        data: { service: created },
      };
    }

    case 'delete_service_package': {
      const before = bp.modules.services.items.length;
      const targetName = String(args.name || '').trim().toLowerCase();
      bp.modules.services.items = bp.modules.services.items.filter(
        (s) => !(args.id && s.id === args.id) && !(targetName && s.name.toLowerCase() === targetName)
      );
      const removed = before - bp.modules.services.items.length;
      bp.updatedAt = new Date().toISOString();
      return {
        ok: removed > 0,
        blueprint: bp,
        changeSummary: removed > 0 ? `Removed service package` : 'Matching service not found',
        ...(removed === 0 ? { error: 'No matching service found to remove.' } : {}),
      };
    }

    case 'upsert_product_item': {
      const cleanName = String(args.name || '').trim().slice(0, 80);
      if (!cleanName) {
        return { ok: false, blueprint: bp, changeSummary: 'Missing product name', error: 'Product name is required.' };
      }
      const items = bp.modules.products?.items || [];
      const idx = items.findIndex((p) => (args.id && p.id === args.id) || p.name.toLowerCase() === cleanName.toLowerCase());
      const numPrice = typeof args.price === 'number' && !Number.isNaN(args.price) ? Math.max(0, args.price) : 0;
      if (idx >= 0) {
        items[idx] = {
          ...items[idx],
          name: cleanName,
          price: args.price !== undefined ? numPrice : items[idx].price,
          description: typeof args.description === 'string' ? args.description.trim().slice(0, 220) : items[idx].description,
          inStock: typeof args.inStock === 'boolean' ? args.inStock : items[idx].inStock,
        };
        bp.modules.products.items = items;
        bp.updatedAt = new Date().toISOString();
        return { ok: true, blueprint: bp, changeSummary: `Updated product "${cleanName}"` };
      }
      const created = {
        id: `prd-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        price: numPrice,
        inStock: typeof args.inStock === 'boolean' ? args.inStock : true,
        description: typeof args.description === 'string' ? args.description.trim().slice(0, 220) : '',
        enabled: true,
      };
      bp.modules.products = {
        enabled: true,
        currency: bp.profile.currency || 'NGN',
        items: [...items, created],
      };
      bp.updatedAt = new Date().toISOString();
      return { ok: true, blueprint: bp, changeSummary: `Added product "${cleanName}"` };
    }

    case 'delete_product_item': {
      const items = bp.modules.products?.items || [];
      const targetName = String(args.name || '').trim().toLowerCase();
      const filtered = items.filter(
        (p) => !(args.id && p.id === args.id) && !(targetName && p.name.toLowerCase() === targetName)
      );
      const removed = items.length - filtered.length;
      if (bp.modules.products) bp.modules.products.items = filtered;
      bp.updatedAt = new Date().toISOString();
      return {
        ok: removed > 0,
        blueprint: bp,
        changeSummary: removed > 0 ? 'Removed product item' : 'Product not found',
        ...(removed === 0 ? { error: 'No matching product found.' } : {}),
      };
    }

    case 'upsert_testimonial': {
      const clientName = String(args.clientName || '').trim().slice(0, 80);
      const list = bp.testimonials || [];
      if (args.remove) {
        const next = list.filter(
          (t) => !(args.id && t.id === args.id) && !(clientName && t.clientName.toLowerCase() === clientName.toLowerCase())
        );
        bp.testimonials = next;
        bp.updatedAt = new Date().toISOString();
        return { ok: next.length < list.length, blueprint: bp, changeSummary: `Removed testimonial` };
      }
      const quote = String(args.quote || '').trim().slice(0, 320);
      if (!clientName || !quote) {
        return { ok: false, blueprint: bp, changeSummary: 'Client name and quote required', error: 'clientName and quote are required.' };
      }
      const existingIdx = list.findIndex((t) => (args.id && t.id === args.id) || t.clientName.toLowerCase() === clientName.toLowerCase());
      if (existingIdx >= 0) {
        list[existingIdx] = {
          ...list[existingIdx],
          clientName,
          quote,
          ...(typeof args.roleOrEvent === 'string' ? { roleOrEvent: args.roleOrEvent.trim().slice(0, 60) } : {}),
        };
        bp.testimonials = list;
      } else {
        bp.testimonials = [
          ...list,
          {
            id: `tst-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            clientName,
            quote,
            ...(typeof args.roleOrEvent === 'string' ? { roleOrEvent: args.roleOrEvent.trim().slice(0, 60) } : {}),
          },
        ];
      }
      bp.sectionVisibility = { ...(bp.sectionVisibility || {}), testimonials: true };
      bp.updatedAt = new Date().toISOString();
      return { ok: true, blueprint: bp, changeSummary: `Saved testimonial from "${clientName}"` };
    }

    case 'upsert_faq': {
      const question = String(args.question || '').trim().slice(0, 160);
      const list = bp.faqs || [];
      if (args.remove) {
        const next = list.filter(
          (f) => !(args.id && f.id === args.id) && !(question && f.question.toLowerCase() === question.toLowerCase())
        );
        bp.faqs = next;
        bp.updatedAt = new Date().toISOString();
        return { ok: next.length < list.length, blueprint: bp, changeSummary: `Removed FAQ item` };
      }
      const answer = String(args.answer || '').trim().slice(0, 400);
      if (!question || !answer) {
        return { ok: false, blueprint: bp, changeSummary: 'Question and answer required', error: 'question and answer are required.' };
      }
      const existingIdx = list.findIndex((f) => (args.id && f.id === args.id) || f.question.toLowerCase() === question.toLowerCase());
      if (existingIdx >= 0) {
        list[existingIdx] = { ...list[existingIdx], question, answer };
        bp.faqs = list;
      } else {
        bp.faqs = [
          ...list,
          { id: `faq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, question, answer },
        ];
      }
      bp.sectionVisibility = { ...(bp.sectionVisibility || {}), faq: true };
      bp.updatedAt = new Date().toISOString();
      return { ok: true, blueprint: bp, changeSummary: `Saved FAQ: "${question}"` };
    }

    case 'switch_template_style': {
      const prevTpl = resolveTemplateEngineId(bp.templateId);
      const rawId = String(args.templateId || 'editorial-atelier').trim().toLowerCase();
      const keepBrandColors = Boolean(args.keepBrandColors);
      const BASE_ENGINE_IDS = new Set(['editorial-atelier', 'noir-showcase', 'modern-studio']);
      const matchedPreset = findTemplatePreset(rawId);
      const resolved = resolveTemplateEngineId(rawId);
      const isSpecializedPreset = !BASE_ENGINE_IDS.has(rawId) && Boolean(matchedPreset);
      const isResettingFromSpecializedPreset =
        BASE_ENGINE_IDS.has(rawId) &&
        resolved === prevTpl &&
        Boolean(bp.templatePresetId && bp.templatePresetId !== rawId);

      const previewImageUrl = options?.siteMeta?.id
        ? `https://cuzmify.com/api/sites/${options.siteMeta.id}/preview-image`
        : undefined;
      const previewPolicy =
        'Only reference the user real Cuzmify liveUrl, previewImageUrl, or mediaItems. Never search the web or display Dribbble or third-party website screenshots as previews of this site.';

      if (isSpecializedPreset || isResettingFromSpecializedPreset) {
        const { blueprint: appliedBp, preset } = applyTemplatePresetToBlueprint(bp, rawId, { keepBrandColors });
        if (appliedBp.bespokeHero) {
          delete appliedBp.bespokeHero;
        }
        return {
          ok: true,
          blueprint: appliedBp,
          changeSummary: `Switched template style to ${preset.name} (${preset.vibe})${keepBrandColors ? ' keeping brand colors' : ''}`,
          data: {
            templateId: appliedBp.templateId,
            templatePresetId: preset.id,
            templateName: preset.name,
            vibe: preset.vibe,
            keepBrandColors,
            designOverrides: appliedBp.designOverrides || {},
            previewImageUrl,
            previewPolicy,
          },
        };
      }

      const prevOverrides = bp.templateDesignOverrides?.[prevTpl] || bp.designOverrides || {};
      const scopedMap: Record<string, TemplateDesignOverrides> = { ...(bp.templateDesignOverrides || {}) };
      const scopedInjMap: Record<string, Partial<Record<BlueprintSlotId, string>>> = {
        ...(bp.templateInjections || {}),
      };
      if (prevTpl !== resolved) {
        if (bp.designOverrides && Object.keys(bp.designOverrides).length > 0 && !scopedMap[prevTpl]) {
          scopedMap[prevTpl] = { ...bp.designOverrides };
        }
        bp.templateDesignOverrides = scopedMap;
        bp.designOverrides = scopedMap[resolved] ? { ...scopedMap[resolved] } : {};

        if (bp.injections && Object.keys(bp.injections).length > 0 && !scopedInjMap[prevTpl]) {
          scopedInjMap[prevTpl] = { ...bp.injections };
        }
        bp.templateInjections = scopedInjMap;
        bp.injections = scopedInjMap[resolved] ? { ...scopedInjMap[resolved] } : {};
        if (bp.bespokeHero) {
          delete bp.bespokeHero;
        }
        if (bp.designOverrides.navStyle === 'none') {
          bp.sectionVisibility = { ...(bp.sectionVisibility || {}), navbar: false };
        } else if (bp.sectionVisibility?.navbar === false) {
          bp.sectionVisibility = { ...(bp.sectionVisibility || {}), navbar: true };
        }
      }
      if (keepBrandColors) {
        const savedBrandAccent = bp.profile?.brandColor || prevOverrides.accentColor;
        if (savedBrandAccent) {
          bp.designOverrides = { ...(bp.designOverrides || {}), accentColor: savedBrandAccent };
          scopedMap[resolved] = { ...bp.designOverrides };
          bp.templateDesignOverrides = scopedMap;
        }
      }
      bp.templateId = resolved;
      delete bp.templatePresetId;
      bp.updatedAt = new Date().toISOString();
      return {
        ok: true,
        blueprint: bp,
        changeSummary: `Switched template style to ${TEMPLATE_ENGINES[resolved].name}`,
        data: {
          templateId: resolved,
          templatePresetId: resolved === 'noir-showcase' ? 'obsidian-cinema' : resolved,
          templateName: TEMPLATE_ENGINES[resolved].name,
          designOverrides: bp.designOverrides || {},
          previewImageUrl,
          previewPolicy,
        },
      };
    }

    case 'switch_niche_blueprint': {
      const resolved = resolveNicheBlueprint(String(args.nicheId || 'beauty_makeup'));
      bp.nicheId = resolved.id;
      bp.profile.nicheId = resolved.id;
      bp.profile.category = resolved.label;
      bp.updatedAt = new Date().toISOString();
      return {
        ok: true,
        blueprint: bp,
        changeSummary: `Switched vendor niche to ${resolved.label}`,
        data: { nicheId: resolved.id, label: resolved.label },
      };
    }

    case 'configure_whatsapp': {
      const changed: string[] = [];
      if (typeof args.phoneNumber === 'string' && args.phoneNumber.trim()) {
        const cleanDigits = args.phoneNumber.replace(/[^\d]/g, '');
        bp.modules.whatsapp.phoneNumber = cleanDigits;
        bp.profile.whatsapp = cleanDigits;
        changed.push(`WhatsApp +${cleanDigits}`);
      }
      if (typeof args.bookingTemplate === 'string' && args.bookingTemplate.trim()) {
        bp.modules.whatsapp.defaultBookingTemplate = args.bookingTemplate.trim().slice(0, 300);
        changed.push('booking message template');
      }
      if (typeof args.floatingWidgetEnabled === 'boolean') {
        bp.modules.whatsapp.floatingWidgetEnabled = args.floatingWidgetEnabled;
        bp.modules.whatsapp.floatingWidgetConfigured = true;
        changed.push(`floating widget ${args.floatingWidgetEnabled ? 'on' : 'off'}`);
      }
      if (args.floatingWidgetPosition === 'bottom-right' || args.floatingWidgetPosition === 'bottom-left') {
        bp.modules.whatsapp.floatingWidgetPosition = args.floatingWidgetPosition;
        changed.push(`floating widget ${args.floatingWidgetPosition}`);
      }
      if (typeof args.floatingWidgetGreeting === 'string' && args.floatingWidgetGreeting.trim()) {
        bp.modules.whatsapp.floatingWidgetGreeting = args.floatingWidgetGreeting.trim().slice(0, 220);
        changed.push('floating widget greeting');
      }
      bp.updatedAt = new Date().toISOString();
      return {
        ok: true,
        blueprint: bp,
        changeSummary: changed.length > 0 ? `Updated ${changed.join(' & ')}` : 'WhatsApp settings unchanged',
      };
    }

    case 'promote_media_to_hero': {
      const vault = bp.mediaVault || [];
      if (vault.length === 0) {
        return {
          ok: false,
          blueprint: bp,
          changeSummary: 'Media Vault is empty',
          error: 'No photos in Media Vault yet. Upload or sync photos first.',
        };
      }
      let targetIdx = -1;
      if (typeof args.assetId === 'string' && args.assetId) {
        targetIdx = vault.findIndex((m) => m.id === args.assetId);
      } else if (typeof args.photoNumber === 'number' && args.photoNumber >= 1 && args.photoNumber <= vault.length) {
        targetIdx = Math.floor(args.photoNumber) - 1;
      } else if (typeof args.query === 'string' && args.query.trim()) {
        const q = args.query.trim().toLowerCase();
        targetIdx = vault.findIndex((m) => (m.name || '').toLowerCase().includes(q) || (m.caption || '').toLowerCase().includes(q));
      }
      if (targetIdx === -1) {
        return { ok: false, blueprint: bp, changeSummary: 'Photo not found', error: 'Could not find that photo in Media Vault.' };
      }
      const mediaKind = resolveAssetMediaKind(vault[targetIdx]);
      const picked = { ...vault[targetIdx], type: 'hero' as const, mediaKind };
      const rest = vault
        .filter((_, i) => i !== targetIdx)
        .map((m) =>
          m.type === 'hero'
            ? { ...m, type: (resolveAssetMediaKind(m) === 'video' ? 'video' : 'gallery') as 'video' | 'gallery' }
            : m
        );
      bp.mediaVault = [picked, ...rest];
      bp.updatedAt = new Date().toISOString();
      return {
        ok: true,
        blueprint: bp,
        changeSummary: `Promoted "${picked.name}" to Hero Cover ${mediaKind}`,
        data: {
          heroAssetId: picked.id,
          heroName: picked.name,
          heroMediaKind: mediaKind,
          hasPoster: mediaKind === 'video' ? Boolean(getAssetPosterUrl(picked)) : false,
        },
      };
    }

    case 'manage_media_vault': {
      const action = String(args.action || '').trim();
      const activeTpl = resolveTemplateEngineId(bp.templateId);
      if (action === 'set_gallery_limit') {
        const rawLimit = Number(args.galleryLimit);
        if (Number.isNaN(rawLimit) || rawLimit < 1) {
          return {
            ok: false,
            blueprint: bp,
            changeSummary: 'Invalid galleryLimit',
            error: 'Provide galleryLimit between 1 and 12.',
          };
        }
        const limit = Math.min(12, Math.max(1, Math.round(rawLimit)));
        const scopedMap: Record<string, TemplateDesignOverrides> = { ...(bp.templateDesignOverrides || {}) };
        const nextDesign: TemplateDesignOverrides = {
          ...(scopedMap[activeTpl] || bp.designOverrides || {}),
          galleryLimit: limit,
        };
        scopedMap[activeTpl] = nextDesign;
        bp.templateDesignOverrides = scopedMap;
        bp.designOverrides = nextDesign;
        bp.updatedAt = new Date().toISOString();
        return {
          ok: true,
          blueprint: bp,
          changeSummary: `Set gallery limit to ${limit} items (extra vault items are not rendered or loaded)`,
          data: { templateId: activeTpl, galleryLimit: limit, totalVaultItems: (bp.mediaVault || []).length },
        };
      }

      const vault = [...(bp.mediaVault || [])];
      if (vault.length === 0) {
        return { ok: false, blueprint: bp, changeSummary: 'Media Vault is empty', error: 'No media items in vault.' };
      }

      const resolveIdx = (): number => {
        if (typeof args.assetId === 'string' && args.assetId.trim()) {
          return vault.findIndex((m) => m.id === args.assetId.trim());
        }
        if (typeof args.photoNumber === 'number' && args.photoNumber >= 1 && args.photoNumber <= vault.length) {
          return Math.floor(args.photoNumber) - 1;
        }
        return -1;
      };

      if (action === 'remove') {
        const idx = resolveIdx();
        if (idx === -1) {
          return { ok: false, blueprint: bp, changeSummary: 'Media item not found', error: 'Provide a valid assetId or photoNumber.' };
        }
        const [removed] = vault.splice(idx, 1);
        bp.mediaVault = vault;
        bp.updatedAt = new Date().toISOString();
        return {
          ok: true,
          blueprint: bp,
          changeSummary: `Removed "${removed.name}" from Media Vault (${vault.length} remaining)`,
          data: { removedId: removed.id, remainingCount: vault.length },
        };
      }

      if (action === 'reorder') {
        if (Array.isArray(args.orderedIds) && args.orderedIds.length > 0) {
          const byId = new Map(vault.map((m) => [m.id, m]));
          const reordered: typeof vault = [];
          const seen = new Set<string>();
          for (const rawId of args.orderedIds) {
            const id = String(rawId || '').trim();
            const item = byId.get(id);
            if (item && !seen.has(id)) {
              reordered.push(item);
              seen.add(id);
            }
          }
          for (const item of vault) {
            if (!seen.has(item.id)) reordered.push(item);
          }
          bp.mediaVault = reordered;
          bp.updatedAt = new Date().toISOString();
          return {
            ok: true,
            blueprint: bp,
            changeSummary: `Reordered Media Vault (${reordered.length} items)`,
            data: { mediaIds: reordered.map((m) => m.id) },
          };
        }
        const idx = resolveIdx();
        const dest =
          typeof args.targetPosition === 'number'
            ? Math.min(vault.length - 1, Math.max(0, Math.floor(args.targetPosition) - 1))
            : -1;
        if (idx === -1 || dest === -1) {
          return {
            ok: false,
            blueprint: bp,
            changeSummary: 'Invalid reorder parameters',
            error: 'Provide orderedIds or (assetId/photoNumber + targetPosition).',
          };
        }
        const [moved] = vault.splice(idx, 1);
        vault.splice(dest, 0, moved);
        bp.mediaVault = vault;
        bp.updatedAt = new Date().toISOString();
        return {
          ok: true,
          blueprint: bp,
          changeSummary: `Moved "${moved.name}" to position ${dest + 1}`,
          data: { movedId: moved.id, position: dest + 1 },
        };
      }

      return {
        ok: false,
        blueprint: bp,
        changeSummary: 'Invalid manage_media_vault action',
        error: 'action must be set_gallery_limit, remove, or reorder.',
      };
    }

    default:
      return {
        ok: false,
        blueprint: bp,
        changeSummary: `Unknown tool: ${toolName}`,
        error: `Tool "${toolName}" is not supported.`,
      };
  }
}
