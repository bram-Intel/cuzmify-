import React from 'react';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import type { Metadata } from 'next';
import { RESPONSIVE_CORE_CSS } from '@/core/responsive-core';
import { renderTemplateEngine, resolveTemplateEngineId, TEMPLATE_ENGINES } from '@/core/template-engines';
import { PublicEnquiryRuntime } from '@/components/public-site/PublicEnquiryRuntime';
import { buildPublicSiteJsonLd, buildPublicSiteMetadata } from '@/lib/seo-metadata';

interface SitePageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: SitePageProps): Promise<Metadata> {
  const { id } = await params;
  const site = await prisma.site.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      subdomain: true,
      customDomain: true,
      category: true,
      whatsappPhone: true,
      blueprintData: true,
      updatedAt: true,
    },
  });

  return buildPublicSiteMetadata(site);
}

export default async function PublicSitePage({ params }: SitePageProps) {
  const { id } = await params;
  const site = await prisma.site.findUnique({ where: { id } });

  if (!site) notFound();

  let finalHtml = site.htmlContent || '';
  let tplId = resolveTemplateEngineId((site as any).templateId || site.template);

  if (!finalHtml && site.blueprintData) {
    try {
      const bp = JSON.parse(site.blueprintData);
      const rendered = renderTemplateEngine(bp.templateId || tplId, bp, { siteId: site.id });
      finalHtml = rendered.fullHtml;
      tplId = rendered.templateId;
    } catch {}
  }

  if (!finalHtml) notFound();

  const fontUrl = TEMPLATE_ENGINES[tplId]?.googleFontsUrl || TEMPLATE_ENGINES['editorial-atelier'].googleFontsUrl;
  const jsonLd = buildPublicSiteJsonLd(site);

  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link href={fontUrl} rel="stylesheet" />
      <style dangerouslySetInnerHTML={{ __html: RESPONSIVE_CORE_CSS }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <main
        className="min-h-screen w-full bg-white text-[#1A202C] antialiased"
        dangerouslySetInnerHTML={{ __html: finalHtml }}
      />
      <PublicEnquiryRuntime
        siteId={site.id}
        businessName={site.name}
        whatsappPhone={site.whatsappPhone}
      />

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
