import React from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { RESPONSIVE_CORE_CSS } from '@/core/responsive-core';
import { resolveTemplateEngineId, TEMPLATE_ENGINES } from '@/core/template-engines';
import { PublicEnquiryRuntime } from '@/components/public-site/PublicEnquiryRuntime';
import { BlueprintSiteRenderer } from '@/components/site-renderer/BlueprintSiteRenderer';
import {
  buildPublicSiteFaqJsonLd,
  buildPublicSiteJsonLd,
  buildPublicSiteMetadata,
  serializeJsonLd,
} from '@/lib/seo-metadata';
import { getPublicSiteById, getSiteUnavailableDateKeys } from '@/lib/public-site-loader';
import { getAssetPosterUrl, getAssetRenderSource, resolveAssetMediaKind } from '@/core/media-utils';
import type { BusinessBlueprint } from '@/core/blueprint-schema';

interface SitePageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: SitePageProps): Promise<Metadata> {
  const { id } = await params;
  const site = await getPublicSiteById(id);

  return buildPublicSiteMetadata(site as any);
}

export default async function PublicSitePage({ params }: SitePageProps) {
  const { id } = await params;
  const site = await getPublicSiteById(id);

  if (!site) notFound();

  let parsedBlueprint: BusinessBlueprint | null = null;
  let finalHtml = '';
  let tplId = resolveTemplateEngineId((site as any).templateId || site.template);

  if (site.blueprintData && !(site as any).grapesData) {
    try {
      const bp = JSON.parse(site.blueprintData) as BusinessBlueprint;
      if (bp && bp.profile) {
        parsedBlueprint = bp;
        tplId = resolveTemplateEngineId(bp.templateId || tplId);
      }
    } catch {}
  }

  if (!parsedBlueprint && site.htmlContent) {
    finalHtml = site.htmlContent;
  }

  if (!parsedBlueprint && !finalHtml) notFound();

  const fontUrl = TEMPLATE_ENGINES[tplId]?.googleFontsUrl || TEMPLATE_ENGINES['editorial-atelier'].googleFontsUrl;
  const jsonLd = buildPublicSiteJsonLd(site as any);
  const faqJsonLd = buildPublicSiteFaqJsonLd(site as any);

  let heroPreloadUrl: string | null = null;
  if (parsedBlueprint && !parsedBlueprint.designOverrides?.hideHeroImage) {
    const vault = Array.isArray(parsedBlueprint.mediaVault) ? parsedBlueprint.mediaVault : [];
    const heroAsset = vault.find((a) => a.type === 'hero') || vault[0];
    if (heroAsset) {
      const kind = resolveAssetMediaKind(heroAsset);
      const src = kind === 'video' ? getAssetPosterUrl(heroAsset) : getAssetRenderSource(heroAsset);
      if (src && (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('/'))) {
        heroPreloadUrl = src;
      }
    }
  }

  const unavailableDates = parsedBlueprint ? await getSiteUnavailableDateKeys(site.id) : [];

  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      {heroPreloadUrl && (
        <link rel="preload" as="image" href={heroPreloadUrl} fetchPriority="high" />
      )}
      <link href={fontUrl} rel="stylesheet" />
      <style dangerouslySetInnerHTML={{ __html: RESPONSIVE_CORE_CSS }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
        />
      )}
      {parsedBlueprint ? (
        <main
          className={
            tplId === 'noir-showcase'
              ? 'min-h-screen w-full bg-[#09090B] text-[#FAFAFA] antialiased'
              : 'min-h-screen w-full bg-white text-[#1A202C] antialiased'
          }
        >
          <BlueprintSiteRenderer
            blueprint={parsedBlueprint}
            templateId={tplId}
            siteId={site.id}
            unavailableDates={unavailableDates}
            animate
          />
        </main>
      ) : (
        <>
          <main
            className="min-h-screen w-full bg-white text-[#1A202C] antialiased"
            dangerouslySetInnerHTML={{ __html: finalHtml }}
          />
          <PublicEnquiryRuntime
            siteId={site.id}
            businessName={site.name}
            whatsappPhone={site.whatsappPhone}
          />
        </>
      )}

      {site.plan !== 'pro' && (
        <div className="fixed bottom-3 right-3 z-[9999] pointer-events-auto">
          <a
            href={`${
              process.env.NEXT_PUBLIC_APP_URL?.trim() ||
              (process.env.NEXT_PUBLIC_ROOT_DOMAIN ? `https://${process.env.NEXT_PUBLIC_ROOT_DOMAIN}` : 'https://cuzmify.com')
            }/onboarding?ref=${encodeURIComponent(site.subdomain || site.id)}`}
            target="_blank"
            rel="noopener noreferrer"
            title="Create your own portfolio & WhatsApp booking website free on Cuzmify"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0D212A]/90 hover:bg-[#0D212A] text-white text-[10px] font-bold shadow-lg border border-[#163847] backdrop-blur-md transition-all hover:scale-105"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[#94A3B8]">Built with</span>
            <span className="text-[#38BDF8] font-extrabold tracking-wide">CUZMIFY</span>
          </a>
        </div>
      )}
    </>
  );
}
