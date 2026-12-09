import React from 'react';
import { prisma } from '@/lib/prisma';
import type { Metadata } from 'next';
import { RESPONSIVE_CORE_CSS } from '@/core/responsive-core';
import { resolveTemplateEngineId, TEMPLATE_ENGINES } from '@/core/template-engines';
import { PublicEnquiryRuntime } from '@/components/public-site/PublicEnquiryRuntime';
import { BlueprintSiteRenderer } from '@/components/site-renderer/BlueprintSiteRenderer';
import { buildPublicSiteJsonLd, buildPublicSiteMetadata } from '@/lib/seo-metadata';
import { parseEventDateToKey } from '@/lib/calendar-utils';
import type { BusinessBlueprint } from '@/core/blueprint-schema';
import Link from 'next/link';
import { ArrowRight, Globe } from 'lucide-react';
import { CuzmifyAiIcon } from '@/components/ui/CuzmifyLogo';

interface SubdomainPageProps {
  params: Promise<{ domain: string }>;
}

/** Fetch site by subdomain, custom domain, id, or normalized name */
async function getSiteByDomain(domainSlug: string) {
  const normalized = decodeURIComponent(domainSlug).toLowerCase().trim();

  // 1. Direct subdomain match (prioritize latest updated site)
  let site = await prisma.site.findFirst({
    where: {
      OR: [
        { subdomain: { equals: normalized, mode: 'insensitive' } },
        { customDomain: { equals: normalized, mode: 'insensitive' } },
        { domain: { equals: normalized, mode: 'insensitive' } },
        { id: normalized },
      ],
    },
    orderBy: { updatedAt: 'desc' },
  });

  // 2. If not found, try matching by business name slug
  if (!site) {
    const allSites = await prisma.site.findMany({
      select: {
        id: true,
        name: true,
        subdomain: true,
        htmlContent: true,
        grapesData: true,
        blueprintData: true,
        templateId: true,
        whatsappPhone: true,
        plan: true,
        theme: true,
        category: true,
        template: true,
        status: true,
        liveUrl: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });

    site = allSites.find((s: { name: string }) => {
      const slug = s.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const slugWithHyphens = s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      return slug === normalized.replace(/[^a-z0-9]/g, '') || slugWithHyphens === normalized;
    }) as any || null;
  }

  return site;
}

export async function generateMetadata({ params }: SubdomainPageProps): Promise<Metadata> {
  const { domain } = await params;
  const site = await getSiteByDomain(domain);
  return buildPublicSiteMetadata(site as any, domain);
}

export default async function SubdomainSitePage({ params }: SubdomainPageProps) {
  const { domain } = await params;
  const site = await getSiteByDomain(domain);

  // Canonical Phase 2 React Renderer: render modern blueprintData sites directly via
  // React Server Components + lightweight Client Islands (legacy grapesData sites fall back cleanly to HTML).
  let parsedBlueprint: BusinessBlueprint | null = null;
  let finalHtml = '';
  let resolvedTplId = resolveTemplateEngineId((site as any)?.templateId || site?.template);

  if (site && (site as any).blueprintData && !(site as any).grapesData) {
    try {
      const bp = JSON.parse((site as any).blueprintData) as BusinessBlueprint;
      if (bp && bp.profile) {
        parsedBlueprint = bp;
        resolvedTplId = resolveTemplateEngineId(bp.templateId || resolvedTplId);
      }
    } catch {}
  }

  if (!parsedBlueprint && site?.htmlContent) {
    finalHtml = site.htmlContent;
  }

  // If site not published yet or not found, show elegant placeholder
  if (!site || (!parsedBlueprint && !finalHtml)) {
    const displayDomain = decodeURIComponent(domain);
    return (
      <div className="min-h-screen bg-[#071318] text-white flex flex-col items-center justify-center p-6 text-center select-none font-sans">
        <div className="max-w-md w-full p-8 rounded-3xl bg-[#0D212A] border border-[#163847] shadow-2xl space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#0D5771] to-[#3498E3] mx-auto flex items-center justify-center shadow-lg shadow-[#0D5771]/30">
            <Globe className="w-8 h-8 text-white" />
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#38BDF8] font-mono px-3 py-1 rounded-full bg-[#38BDF8]/10 border border-[#38BDF8]/20 inline-block">
              CUZMIFY RESERVED DOMAIN
            </span>
            <h1 className="text-2xl font-black font-display tracking-tight text-white capitalize">
              {displayDomain}
            </h1>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              This space is reserved for a future website powered by <strong className="text-[#38BDF8]">Cuzmify</strong>.
            </p>
          </div>

          <div className="pt-4 border-t border-[#163847]/80 flex flex-col gap-3">
            <Link
              href="/"
              className="w-full py-3.5 px-6 rounded-xl bg-[#0D5771] hover:bg-[#116e8f] text-white text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 group"
            >
              <CuzmifyAiIcon className="w-4 h-4 text-sky-300" />
              Build Your Website on Cuzmify
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const fontUrl = TEMPLATE_ENGINES[resolvedTplId]?.googleFontsUrl || TEMPLATE_ENGINES['editorial-atelier'].googleFontsUrl;
  const isProSite = (site as any).plan === 'pro';
  const jsonLd = buildPublicSiteJsonLd(site as any);

  // Sync creator's blocked off-days from Dashboard Booking Calendar into live Booking Form
  let unavailableDates: string[] = [];
  if (parsedBlueprint) {
    try {
      const blockedRows = await prisma.enquiry.findMany({
        where: { siteId: site.id, status: 'blocked' },
        select: { eventDate: true },
        take: 120,
      });
      unavailableDates = blockedRows
        .map((r: { eventDate: string | null }) => parseEventDateToKey(r.eventDate))
        .filter((k: string | null): k is string => Boolean(k));
    } catch {
      // Non-critical calendar sync fallback
    }
  }

  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link href={fontUrl} rel="stylesheet" />
      <style
        dangerouslySetInnerHTML={{
          __html: RESPONSIVE_CORE_CSS,
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Live Site Canvas (Phase 2 Native React Renderer for modern sites, HTML fallback for legacy grapesData) */}
      {parsedBlueprint ? (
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
            unavailableDates={unavailableDates}
            animate
          />
        </main>
      ) : (
        <>
          <main
            suppressHydrationWarning
            className={
              resolvedTplId === 'noir-showcase'
                ? 'min-h-screen w-full bg-[#09090B] text-[#FAFAFA] antialiased'
                : 'min-h-screen w-full bg-white text-[#1A202C] antialiased'
            }
            dangerouslySetInnerHTML={{ __html: finalHtml }}
          />
          <PublicEnquiryRuntime
            siteId={site.id}
            domain={domain}
            businessName={site.name}
            whatsappPhone={(site as any).whatsappPhone}
          />
        </>
      )}

      {/* Viral Growth Badge on Free Plan Sites (Removed automatically on Pro) */}
      {!isProSite && (
        <div className="fixed bottom-3 right-3 z-[9999] pointer-events-auto">
          <a
            href={`${
              process.env.NEXT_PUBLIC_APP_URL?.trim() ||
              (process.env.NEXT_PUBLIC_ROOT_DOMAIN ? `https://${process.env.NEXT_PUBLIC_ROOT_DOMAIN}` : 'https://cuzmify.com')
            }/onboarding?ref=${encodeURIComponent(site.subdomain || domain || site.id)}`}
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
