import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { RESPONSIVE_CORE_CSS } from '@/core/responsive-core';
import { resolveTemplateEngineId, TEMPLATE_ENGINES } from '@/core/template-engines';
import { BlueprintSiteRenderer } from '@/components/site-renderer/BlueprintSiteRenderer';
import { CuzmifyWatermarkBadge } from '@/components/public-site/CuzmifyWatermarkBadge';
import {
  buildPublicSiteMetadata,
  buildPublicSubPageJsonLd,
  serializeJsonLd,
} from '@/lib/seo-metadata';
import {
  getPublicSiteByDomain,
  getSiteUnavailableDateKeys,
  resolvePublicSiteBasePath,
} from '@/lib/public-site-loader';
import { resolvePublishedSiteSnapshot } from '@/lib/publish-state';
import type { BusinessBlueprint } from '@/core/blueprint-schema';

interface SubPageProps {
  params: Promise<{ domain: string; slug: string }>;
}

export async function generateMetadata({ params }: SubPageProps): Promise<Metadata> {
  const { domain, slug } = await params;
  const site = await getPublicSiteByDomain(domain);
  const baseMeta = buildPublicSiteMetadata(site as any, domain);
  const published = resolvePublishedSiteSnapshot(site as any);
  if (!site || !published.isLive || !published.blueprintRaw) return baseMeta;

  try {
    const bp = JSON.parse(published.blueprintRaw) as BusinessBlueprint;
    const targetSlug = decodeURIComponent(slug).toLowerCase().trim();
    const matched = (bp.pages || []).find((p) => p.slug.toLowerCase() === targetSlug);
    if (!matched) return baseMeta;

    const title = matched.seo?.metaTitle?.trim() || `${matched.title} | ${bp.profile?.name || site.name}`;
    const description =
      matched.seo?.metaDescription?.trim() ||
      matched.subtitle?.trim() ||
      (typeof baseMeta.description === 'string' ? baseMeta.description : undefined);

    return {
      ...baseMeta,
      title,
      description,
      openGraph: {
        ...(baseMeta.openGraph || {}),
        title,
        description,
        ...(matched.seo?.ogImageUrl ? { images: [{ url: matched.seo.ogImageUrl }] } : {}),
      },
    };
  } catch {
    return baseMeta;
  }
}

export default async function SubdomainSubPage({ params }: SubPageProps) {
  const { domain, slug } = await params;
  const targetSlug = decodeURIComponent(slug).toLowerCase().trim();
  const [site, basePath] = await Promise.all([
    getPublicSiteByDomain(domain),
    resolvePublicSiteBasePath(domain),
  ]);

  const published = resolvePublishedSiteSnapshot(site as any);
  let parsedBlueprint: BusinessBlueprint | null = null;
  let resolvedTplId = resolveTemplateEngineId(published.templateId || (site as any)?.templateId || site?.template);

  if (site && published.isLive && published.blueprintRaw) {
    try {
      const bp = JSON.parse(published.blueprintRaw) as BusinessBlueprint;
      if (bp && bp.profile) {
        parsedBlueprint = bp;
        resolvedTplId = resolveTemplateEngineId(bp.templateId || resolvedTplId);
      }
    } catch {}
  }

  const matchedPage = parsedBlueprint
    ? (parsedBlueprint.pages || []).find((p) => p.slug.toLowerCase() === targetSlug) || null
    : null;

  if (!site || !parsedBlueprint || !matchedPage) {
    const homeHref = basePath || '/';
    return (
      <div className="min-h-screen bg-[#071318] text-white flex flex-col items-center justify-center p-6 text-center font-sans">
        <div className="max-w-md w-full p-8 rounded-3xl bg-[#0D212A] border border-[#163847] shadow-2xl space-y-5">
          <p className="text-[11px] font-mono uppercase tracking-widest text-sky-400 font-bold">
            Page Not Found
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight">
            We couldn&apos;t find &ldquo;/{targetSlug}&rdquo;
          </h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            This page may have been renamed or removed. Return to the main page to explore services and bookings.
          </p>
          <Link
            href={homeHref}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0D5771] hover:bg-[#116e8f] text-white text-xs font-bold transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to {site?.name || 'Home'}
          </Link>
        </div>
      </div>
    );
  }

  const fontUrl =
    TEMPLATE_ENGINES[resolvedTplId]?.googleFontsUrl ||
    TEMPLATE_ENGINES['editorial-atelier'].googleFontsUrl;
  const unavailableDates = matchedPage.includeBookingForm
    ? await getSiteUnavailableDateKeys(site.id)
    : [];
  const isProSite = (site as any).plan === 'pro';
  const subPageJsonLd = buildPublicSubPageJsonLd(site as any, matchedPage);

  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      {matchedPage.heroImageUrl && (
        <link rel="preload" as="image" href={matchedPage.heroImageUrl} fetchPriority="high" />
      )}
      <link href={fontUrl} rel="stylesheet" />
      <style dangerouslySetInnerHTML={{ __html: RESPONSIVE_CORE_CSS }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(subPageJsonLd) }}
      />

      <main
        className={
          resolvedTplId === 'noir-showcase'
            ? 'min-h-screen w-full bg-[#09090B] text-[#FAFAFA] antialiased'
            : 'min-h-screen w-full bg-white text-[#1A202C] antialiased'
        }
      >
        <BlueprintSiteRenderer
          blueprint={parsedBlueprint}
          templateId={resolvedTplId}
          siteId={site.id}
          domain={domain}
          basePath={basePath}
          activePageSlug={matchedPage.slug}
          unavailableDates={unavailableDates}
          animate
        />
      </main>

      {!isProSite && (
        <CuzmifyWatermarkBadge refSlug={site.subdomain || domain || site.id} />
      )}
    </>
  );
}
