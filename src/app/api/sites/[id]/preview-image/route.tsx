import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import type { BusinessBlueprint } from '@/core/blueprint-schema';

export const runtime = 'nodejs';

const TEMPLATE_PALETTES: Record<
  string,
  { bg: string; surface: string; text: string; muted: string; accent: string; label: string }
> = {
  'noir-showcase': {
    bg: '#09090D',
    surface: '#14141C',
    text: '#FAFAFA',
    muted: '#A1A1AA',
    accent: '#F59E0B',
    label: 'Noir Showcase',
  },
  'modern-studio': {
    bg: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#0F172A',
    muted: '#475569',
    accent: '#0D5771',
    label: 'Modern Studio',
  },
  'editorial-atelier': {
    bg: '#FAF7F2',
    surface: '#FFFFFF',
    text: '#1C1917',
    muted: '#57534E',
    accent: '#9A6B4C',
    label: 'Editorial Atelier',
  },
};

/**
 * Resolves a safe image source (base64 data URI or verified reachable image URL)
 * so Satori / ImageResponse never fails if a remote CDN image is expired or unreachable.
 */
async function resolveRenderableHeroImage(bp: Partial<BusinessBlueprint> | null): Promise<string | null> {
  if (!bp) return null;

  const candidates: string[] = [];
  if (bp.seo?.ogImageUrl) candidates.push(bp.seo.ogImageUrl);

  const vault = Array.isArray(bp.mediaVault) ? bp.mediaVault : [];
  const heroAsset = vault.find((m) => m?.type === 'hero' && (m.url || m.thumbnailUrl));
  if (heroAsset) {
    if (heroAsset.url) candidates.push(heroAsset.url);
    if (heroAsset.thumbnailUrl) candidates.push(heroAsset.thumbnailUrl);
  }
  for (const item of vault.slice(0, 4)) {
    if (item?.type === 'video') continue;
    if (item?.thumbnailUrl) candidates.push(item.thumbnailUrl);
    if (item?.url) candidates.push(item.url);
  }

  for (const raw of candidates) {
    const src = raw.trim();
    if (!src) continue;
    // Inline data URIs (PNG/JPEG/WebP — skip SVG/huge payloads)
    if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(src) && src.length < 2_500_000) {
      return src;
    }
    if (/^https?:\/\//i.test(src)) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2200);
        const res = await fetch(src, {
          signal: controller.signal,
          headers: { Accept: 'image/*' },
        });
        clearTimeout(timer);
        if (!res.ok) continue;
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!ct.startsWith('image/') || ct.includes('svg')) continue;
        const buf = await res.arrayBuffer();
        if (buf.byteLength === 0 || buf.byteLength > 2_500_000) continue;
        const b64 = Buffer.from(buf).toString('base64');
        const mime = ct.split(';')[0] || 'image/jpeg';
        return `data:${mime};base64,${b64}`;
      } catch {
        // Ignore unreachable external URL and try next candidate
      }
    }
  }

  return null;
}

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
      customDomain: true,
      category: true,
      plan: true,
      status: true,
      templateId: true,
      publishedTemplateId: true,
      blueprintData: true,
      publishedBlueprintData: true,
    },
  });

  if (!site) {
    return new Response('Site not found', { status: 404 });
  }

  let bp: Partial<BusinessBlueprint> | null = null;
  const activeRawBp = site.publishedBlueprintData || site.blueprintData;
  if (activeRawBp) {
    try {
      bp =
        typeof activeRawBp === 'string'
          ? (JSON.parse(activeRawBp) as Partial<BusinessBlueprint>)
          : (activeRawBp as Partial<BusinessBlueprint>);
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
  const category = bp?.profile?.category || site.category || 'Service Business';
  const city = bp?.profile?.city?.trim();
  const headline = bp?.customCopy?.headline || bp?.profile?.tagline || `${siteName} — Portfolio & Bookings`;
  const bio =
    bp?.customCopy?.subheadline ||
    bp?.profile?.bio ||
    'Explore services, view our portfolio, and book directly on WhatsApp.';
  const servicesCount = (bp?.modules?.services?.items || []).filter((s) => s.enabled !== false).length;
  const subdomain = site.subdomain || siteName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24) || 'studio';
  const liveLabel = site.customDomain || `${subdomain}.cuzmify.com`;
  const isPro = site.plan === 'pro';

  const heroImageDataUri = await resolveRenderableHeroImage(bp);

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          flexDirection: 'row',
          justifyContent: 'space-between',
          backgroundColor: bg,
          color: text,
          padding: '48px 54px',
          fontFamily: 'sans-serif',
          position: 'relative',
        }}
      >
        {/* Left Editorial Column */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: heroImageDataUri ? '665px' : '1092px',
            height: '100%',
            paddingRight: heroImageDataUri ? '36px' : '0px',
          }}
        >
          {/* Top Brand & Category Bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '14px',
                  height: '14px',
                  borderRadius: '999px',
                  backgroundColor: accent,
                }}
              />
              <span
                style={{
                  fontSize: '21px',
                  fontWeight: 800,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                }}
              >
                {siteName.slice(0, 34)}
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                padding: '7px 16px',
                borderRadius: '999px',
                border: `1.5px solid ${accent}80`,
                color: accent,
                fontSize: '15px',
                fontWeight: 700,
              }}
            >
              {city ? `${category} · ${city}` : category}
            </div>
          </div>

          {/* Center Hero Copy */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <span
              style={{
                fontSize: heroImageDataUri ? '50px' : '58px',
                fontWeight: 900,
                lineHeight: 1.08,
                letterSpacing: '-0.025em',
              }}
            >
              {headline.slice(0, heroImageDataUri ? 72 : 95)}
            </span>
            <span
              style={{
                fontSize: '23px',
                lineHeight: 1.42,
                opacity: 0.78,
              }}
            >
              {bio.slice(0, heroImageDataUri ? 125 : 155)}
            </span>

            {/* Pill CTA Indicator */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginTop: '6px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '12px 24px',
                  borderRadius: '999px',
                  backgroundColor: accent,
                  color: '#FFFFFF',
                  fontSize: '18px',
                  fontWeight: 800,
                }}
              >
                Book via WhatsApp →
              </div>
              {servicesCount > 0 && (
                <span style={{ fontSize: '17px', fontWeight: 700, opacity: 0.72 }}>
                  {servicesCount} {servicesCount === 1 ? 'Service' : 'Services'} Available
                </span>
              )}
            </div>
          </div>

          {/* Bottom Domain & Brand Bar */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderTop: `1.5px solid ${accent}38`,
              paddingTop: '20px',
              fontSize: '18px',
            }}
          >
            <span style={{ fontWeight: 800, color: accent }}>{liveLabel}</span>
            {!isPro && (
              <span style={{ opacity: 0.65, fontSize: '15px', fontWeight: 700 }}>
                Powered by Cuzmify
              </span>
            )}
          </div>
        </div>

        {/* Right Hero Photo Frame (when available) */}
        {heroImageDataUri && (
          <div
            style={{
              width: '410px',
              height: '534px',
              display: 'flex',
              borderRadius: '28px',
              overflow: 'hidden',
              border: `3px solid ${accent}55`,
              backgroundColor: palette.surface,
              boxShadow: '0 24px 60px rgba(0,0,0,0.22)',
            }}
          >
            <img
              src={heroImageDataUri}
              alt={siteName}
              width={410}
              height={534}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
            />
          </div>
        )}
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        'Cache-Control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600',
      },
    }
  );
}
