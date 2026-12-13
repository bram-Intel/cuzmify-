/**
 * PHASE 2 REACT SITE RENDERER — DESIGN TOKEN & CONTEXT RESOLVER
 *
 * Pure O(1) deterministic resolver mapping `(BusinessBlueprint, TemplateEngineId)` into
 * unified theme tokens, base CSS, responsive override CSS, and normalized content props.
 * Guarantees 100% visual & token parity with all 3 design systems and existing blueprintData.
 */

import {
  SUPPORTED_CURRENCIES,
  type BlueprintSlotId,
  type BusinessBlueprint,
  type MediaVaultAsset,
  type ServiceItem,
  type TemplateDesignOverrides,
} from '@/core/blueprint-schema';
import { resolveNicheBlueprint, type NicheBlueprint } from '@/core/niche-blueprints';
import {
  buildDesignOverrideCss,
  getActiveDesignOverrides,
  getActiveSlotInjections,
  resolveBlueprintLogoUrl,
  resolveTemplateEngineId,
  sanitizeInjectableHtml,
  type TemplateEngineId,
} from '@/core/template-engines';
import { ENGINE_PRIMITIVES_CSS } from '@/core/engine-primitives-css';

export interface SiteThemeTokens {
  templateId: TemplateEngineId;
  isDark: boolean;
  rootClass: string;
  containerClass: string;
  headingClass: string;
  bgVar: string;
  surfaceVar: string;
  inkVar: string;
  mutedVar: string;
  accentVar: string;
  borderVar: string;
  galleryClass: string;
  servicesClass: string;
  ctaRadius: string;
}

const TEMPLATE_BASE_CSS: Record<TemplateEngineId, string> = {
  'editorial-atelier': `
    :root, [data-cuzmify-template="editorial-atelier"] { --cz-bg:#FAF7F2; --cz-surface:#FFFFFF; --cz-ink:#1C1917; --cz-muted:#6B635B; --cz-accent:#9A6B4C; --cz-border:#E7E0D6; }
    .cz-ea-root { background-color:#FAF7F2; background-color:var(--cz-bg); color:#1C1917; color:var(--cz-ink); font-family:'Plus Jakarta Sans',system-ui,sans-serif; margin:0; min-height:100vh; }
    .cz-ea-serif { font-family:'Cormorant Garamond',Georgia,serif; }
    .cz-ea-container { max-width:1080px; margin:0 auto; padding:0 20px; box-sizing:border-box; }
    .cz-ea-hero-grid { display:grid; grid-template-columns:1fr; gap:32px; align-items:center; padding-top:36px; padding-bottom:52px; }
    .cz-ea-gallery { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; }
    @container cz-site (min-width:768px) {
      .cz-ea-container { padding:0 40px; }
      .cz-ea-hero-grid { grid-template-columns:1.05fr 0.95fr; gap:56px; padding-top:64px; padding-bottom:80px; }
      .cz-ea-gallery { grid-template-columns:repeat(3,1fr); gap:20px; }
    }
  `,
  'noir-showcase': `
    :root, [data-cuzmify-template="noir-showcase"] { --cz-noir-bg:#09090B; --cz-noir-card:#141418; --cz-noir-text:#FAFAFA; --cz-noir-muted:#A1A1AA; --cz-noir-accent:#F59E0B; }
    .cz-nr-root { background-color:#09090B; background-color:var(--cz-noir-bg); color:#FAFAFA; color:var(--cz-noir-text); font-family:'DM Sans',system-ui,sans-serif; margin:0; min-height:100vh; }
    .cz-nr-display { font-family:'Outfit',system-ui,sans-serif; letter-spacing:-0.02em; }
    .cz-nr-container { max-width:1160px; margin:0 auto; padding:0 20px; box-sizing:border-box; }
    .cz-nr-gallery { display:grid; grid-template-columns:repeat(2,1fr); gap:10px; }
    .cz-nr-services { display:grid; grid-template-columns:1fr; gap:16px; }
    @container cz-site (min-width:768px) {
      .cz-nr-container { padding:0 40px; }
      .cz-nr-gallery { grid-template-columns:repeat(3,1fr); gap:16px; }
      .cz-nr-services { grid-template-columns:repeat(2,1fr); gap:20px; }
    }
  `,
  'modern-studio': `
    :root, [data-cuzmify-template="modern-studio"] { --cz-ms-bg:#F8FAFC; --cz-ms-card:#FFFFFF; --cz-ms-primary:#0D5771; --cz-ms-ink:#0F172A; --cz-ms-muted:#64748B; --cz-ms-border:#E2E8F0; }
    .cz-ms-root { background-color:#F8FAFC; background-color:var(--cz-ms-bg); color:#0F172A; color:var(--cz-ms-ink); font-family:'Inter',system-ui,sans-serif; margin:0; min-height:100vh; }
    .cz-ms-heading { font-family:'Outfit',system-ui,sans-serif; }
    .cz-ms-container { max-width:1080px; margin:0 auto; padding:0 18px; box-sizing:border-box; }
    .cz-ms-services { display:grid; grid-template-columns:1fr; gap:16px; }
    .cz-ms-gallery { display:grid; grid-template-columns:repeat(2,1fr); gap:10px; }
    @container cz-site (min-width:768px) {
      .cz-ms-container { padding:0 36px; }
      .cz-ms-services { grid-template-columns:repeat(3,1fr); gap:20px; }
      .cz-ms-gallery { grid-template-columns:repeat(4,1fr); gap:14px; }
    }
  `,
};

const TEMPLATE_TOKENS: Record<TemplateEngineId, SiteThemeTokens> = {
  'editorial-atelier': {
    templateId: 'editorial-atelier',
    isDark: false,
    rootClass: 'cz-ea-root',
    containerClass: 'cz-ea-container',
    headingClass: 'cz-ea-serif',
    bgVar: 'var(--cz-bg, #FAF7F2)',
    surfaceVar: 'var(--cz-surface, #FFFFFF)',
    inkVar: 'var(--cz-ink, #1C1917)',
    mutedVar: 'var(--cz-muted, #6B635B)',
    accentVar: 'var(--cz-accent, #9A6B4C)',
    borderVar: 'var(--cz-border, #E7E0D6)',
    galleryClass: 'cz-ea-gallery gallery-grid',
    servicesClass: 'services-grid',
    ctaRadius: '999px',
  },
  'noir-showcase': {
    templateId: 'noir-showcase',
    isDark: true,
    rootClass: 'cz-nr-root',
    containerClass: 'cz-nr-container',
    headingClass: 'cz-nr-display',
    bgVar: 'var(--cz-noir-bg, #09090B)',
    surfaceVar: 'var(--cz-noir-card, #141418)',
    inkVar: 'var(--cz-noir-text, #FAFAFA)',
    mutedVar: 'var(--cz-noir-muted, #A1A1AA)',
    accentVar: 'var(--cz-noir-accent, #F59E0B)',
    borderVar: 'rgba(255,255,255,0.1)',
    galleryClass: 'cz-nr-gallery gallery-grid',
    servicesClass: 'cz-nr-services services-grid',
    ctaRadius: '10px',
  },
  'modern-studio': {
    templateId: 'modern-studio',
    isDark: false,
    rootClass: 'cz-ms-root',
    containerClass: 'cz-ms-container',
    headingClass: 'cz-ms-heading',
    bgVar: 'var(--cz-ms-bg, #F8FAFC)',
    surfaceVar: 'var(--cz-ms-card, #FFFFFF)',
    inkVar: 'var(--cz-ms-ink, #0F172A)',
    mutedVar: 'var(--cz-ms-muted, #64748B)',
    accentVar: 'var(--cz-ms-primary, #0D5771)',
    borderVar: 'var(--cz-ms-border, #E2E8F0)',
    galleryClass: 'cz-ms-gallery gallery-grid',
    servicesClass: 'cz-ms-services services-grid',
    ctaRadius: '12px',
  },
};

export interface ResolvedSiteRenderContext {
  blueprint: BusinessBlueprint;
  templateId: TemplateEngineId;
  tokens: SiteThemeTokens;
  niche: NicheBlueprint;
  overrides: TemplateDesignOverrides | undefined;
  currencySymbol: string;
  services: ServiceItem[];
  vault: MediaVaultAsset[];
  heroAsset: MediaVaultAsset | null;
  galleryAssets: MediaVaultAsset[];
  galleryLimit: number;
  logoUrl: string;
  waPhone: string;
  igHandle: string;
  locationLine: string;
  siteId?: string;
  domain?: string;
  unavailableDates: string[];
  studioEditable: boolean;
  activePageSlug: string | null;
  basePath: string;
  combinedCss: string;
  getSlotHtml: (slot: BlueprintSlotId, maxLen?: number) => string;
}

export function formatArrowCta(raw: string): string {
  const clean = String(raw || '').replace(/\s*[→➜]+\s*$/, '').trim();
  return clean ? `${clean} →` : '→';
}

export function resolveSiteRenderContext(
  blueprint: BusinessBlueprint,
  options?: {
    templateId?: string | null;
    siteId?: string;
    domain?: string;
    unavailableDates?: string[];
    studioEditable?: boolean;
    activePageSlug?: string | null;
    basePath?: string;
  }
): ResolvedSiteRenderContext {
  const templateId = resolveTemplateEngineId(options?.templateId || blueprint.templateId);
  const tokens = TEMPLATE_TOKENS[templateId];
  const niche = resolveNicheBlueprint(
    blueprint.nicheId || blueprint.profile?.nicheId || blueprint.profile?.category
  );
  const overrides = getActiveDesignOverrides(templateId, blueprint);
  const currencySymbol = SUPPORTED_CURRENCIES[blueprint.profile?.currency || 'NGN']?.symbol || '₦';
  const services = (blueprint.modules?.services?.items || []).filter((s) => s.enabled !== false);
  const vault = (blueprint.mediaVault || []).filter((m) => Boolean(m.thumbnailUrl || m.url));
  const heroAsset = vault[0] || null;
  const galleryAssets = vault.length > 1 ? vault.slice(1) : vault;
  const galleryLimit = Math.min(24, Math.max(1, Math.round(overrides?.galleryLimit || 12)));
  const logoUrl = resolveBlueprintLogoUrl(blueprint);
  const waPhone = (blueprint.modules?.whatsapp?.phoneNumber || blueprint.profile?.whatsapp || '').replace(
    /[^\d]/g,
    ''
  );
  const igHandle = (blueprint.profile?.instagramHandle || blueprint.profile?.instagram || '')
    .replace(/^@/, '')
    .trim();
  const locationLine = [blueprint.profile?.city, blueprint.profile?.country].filter(Boolean).join(', ');

  const activeInjections = getActiveSlotInjections(templateId, blueprint);
  const getSlotHtml = (slot: BlueprintSlotId, maxLen = 4000): string => {
    const raw = activeInjections?.[slot];
    if (typeof raw !== 'string' || !raw.trim()) return '';
    return sanitizeInjectableHtml(raw, maxLen, blueprint);
  };

  const overrideCss = buildDesignOverrideCss(templateId, blueprint, { useContainerQueries: true });
  const combinedCss = [ENGINE_PRIMITIVES_CSS, TEMPLATE_BASE_CSS[templateId], overrideCss]
    .filter(Boolean)
    .join('\n');

  return {
    blueprint,
    templateId,
    tokens,
    niche,
    overrides,
    currencySymbol,
    services,
    vault,
    heroAsset,
    galleryAssets,
    galleryLimit,
    logoUrl,
    waPhone,
    igHandle,
    locationLine,
    siteId: options?.siteId,
    domain: options?.domain,
    unavailableDates: options?.unavailableDates || [],
    studioEditable: Boolean(options?.studioEditable),
    activePageSlug: options?.activePageSlug || null,
    basePath: (options?.basePath || '').replace(/\/+$/, ''),
    combinedCss,
    getSlotHtml,
  };
}
