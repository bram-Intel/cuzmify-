import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import type { BusinessBlueprint } from '@/core/blueprint-schema';

export const runtime = 'nodejs';

const TEMPLATE_PALETTES: Record<string, { bg: string; surface: string; text: string; accent: string; label: string }> = {
  'noir-showcase': {
    bg: '#0A0A0D',
    surface: '#14141A',
    text: '#F8FAFC',
    accent: '#F59E0B',
    label: 'Noir Showcase',
  },
  'modern-studio': {
    bg: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#0F172A',
    accent: '#0D5771',
    label: 'Modern Studio',
  },
  'editorial-atelier': {
    bg: '#FAF7F2',
    surface: '#FFFFFF',
    text: '#1C1917',
    accent: '#9A6B4C',
    label: 'Editorial Atelier',
  },
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const site = await prisma.site.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      subdomain: true,
      status: true,
      templateId: true,
      blueprintData: true,
    },
  });

  if (!site) {
    return new Response('Site not found', { status: 404 });
  }

  let bp: Partial<BusinessBlueprint> | null = null;
  if (site.blueprintData) {
    try {
      bp =
        typeof site.blueprintData === 'string'
          ? (JSON.parse(site.blueprintData) as Partial<BusinessBlueprint>)
          : (site.blueprintData as Partial<BusinessBlueprint>);
    } catch {
      bp = null;
    }
  }
  const templateId = bp?.templateId || site.templateId || 'editorial-atelier';
  const palette = TEMPLATE_PALETTES[templateId] || TEMPLATE_PALETTES['editorial-atelier'];
  const bg = bp?.designOverrides?.backgroundColor || palette.bg;
  const text = bp?.designOverrides?.textColor || palette.text;
  const accent = bp?.designOverrides?.accentColor || palette.accent;
  const siteName = bp?.profile?.name || site.name || 'Cuzmify Studio';
  const headline = bp?.customCopy?.headline || bp?.profile?.tagline || 'Portfolio & Booking Website';
  const bio = bp?.customCopy?.subheadline || bp?.profile?.bio || 'Explore services and book directly via WhatsApp.';
  const servicesCount = bp?.modules?.services?.items?.length || 0;
  const mediaCount = bp?.mediaVault?.length || 0;
  const subdomain = site.subdomain || siteName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24) || 'studio';
  const liveLabel = site.status === 'live' ? `https://${subdomain}.cuzmify.com` : `Draft · ${subdomain}.cuzmify.com`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: bg,
          color: text,
          padding: '56px 64px',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '14px',
                height: '14px',
                borderRadius: '999px',
                backgroundColor: accent,
              }}
            />
            <span style={{ fontSize: '24px', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              {siteName}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              padding: '10px 20px',
              borderRadius: '999px',
              border: `2px solid ${accent}`,
              color: accent,
              fontSize: '18px',
              fontWeight: 700,
            }}
          >
            {palette.label}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '960px' }}>
          <span
            style={{
              fontSize: '58px',
              fontWeight: 900,
              lineHeight: 1.1,
              letterSpacing: '-0.02em',
            }}
          >
            {headline.slice(0, 90)}
          </span>
          <span
            style={{
              fontSize: '26px',
              lineHeight: 1.4,
              opacity: 0.82,
            }}
          >
            {bio.slice(0, 140)}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: `1px solid ${accent}40`,
            paddingTop: '24px',
            fontSize: '20px',
          }}
        >
          <span style={{ fontWeight: 700, color: accent }}>{liveLabel}</span>
          <span style={{ opacity: 0.8 }}>
            {servicesCount} Services · {mediaCount} Portfolio Items · Powered by Cuzmify
          </span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
