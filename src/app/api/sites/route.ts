import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import { InstagramImporter } from '@/services/importer/instagram-importer';
import { createDefaultBlueprint, type CurrencyCode, type MediaVaultAsset } from '@/core/blueprint-schema';
import { renderTemplateEngine } from '@/core/template-engines';
import { applyTemplatePresetToBlueprint, resolveTemplatePreset } from '@/core/template-presets';
import { resolveUniqueSubdomain } from '@/lib/subdomain';
import { hasUnpublishedDraftChanges } from '@/lib/publish-state';
import { revalidatePublicSiteCache } from '@/lib/public-site-loader';

async function resolveUserId() {
  const session = await auth();
  if (session?.user?.id) return session.user.id;
  if (session?.user?.email) {
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    return user?.id || null;
  }
  return null;
}

const DASHBOARD_SITE_SELECT = {
  id: true,
  userId: true,
  name: true,
  subdomain: true,
  customDomain: true,
  domain: true,
  domainVerified: true,
  nicheId: true,
  templateId: true,
  template: true,
  category: true,
  plan: true,
  status: true,
  liveUrl: true,
  theme: true,
  instagramHandle: true,
  whatsappPhone: true,
  currency: true,
  createdAt: true,
  updatedAt: true,
} as const;

const STUDIO_SITE_SELECT = {
  ...DASHBOARD_SITE_SELECT,
  blueprintData: true,
  publishedBlueprintData: true,
  publishedAt: true,
} as const;

export async function GET(req: Request) {
  try {
    const userId = await resolveUserId();
    if (!userId) {
      return NextResponse.json({ sites: [] }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
    }

    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('mode');
    const siteId = searchParams.get('siteId');

    // Fast path for Studio hydration: fetch only the active site without heavy htmlContent/grapesData blobs
    if (mode === 'studio') {
      const targetId = siteId && siteId !== 'proj_default' ? siteId : undefined;
      const [owner, matchedSite] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: { plan: true },
        }),
        targetId
          ? prisma.site.findFirst({
              where: { id: targetId, userId },
              select: STUDIO_SITE_SELECT,
            })
          : Promise.resolve(null),
      ]);

      let site: any = matchedSite;
      if (!site) {
        site = await prisma.site.findFirst({
          where: { userId },
          orderBy: { updatedAt: 'desc' },
          select: STUDIO_SITE_SELECT,
        });
      }

      if (site && !site.blueprintData) {
        const legacy = await prisma.site.findUnique({
          where: { id: site.id },
          select: { htmlContent: true, grapesData: true },
        });
        if (legacy) {
          site = { ...site, ...legacy };
        }
      }

      if (site) {
        const hasUnpublishedChanges = hasUnpublishedDraftChanges(site);
        const hasPublishedSnapshot = Boolean(site.publishedBlueprintData);
        const { publishedBlueprintData: _omitPublishedBlob, ...safeStudioSite } = site;
        site = {
          ...safeStudioSite,
          plan: site.plan === 'pro' || owner?.plan === 'pro' ? 'pro' : 'free',
          hasUnpublishedChanges,
          hasPublishedSnapshot,
        };
      }

      return NextResponse.json(
        { site: site || null, sites: site ? [site] : [] },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    const [owner, rawSites] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { plan: true },
      }),
      prisma.site.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        select: DASHBOARD_SITE_SELECT,
      }),
    ]);

    const sites = rawSites.map((s: any) => ({
      ...s,
      plan: s.plan === 'pro' || owner?.plan === 'pro' ? 'pro' : 'free',
    }));

    return NextResponse.json({ sites }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (err: any) {
    console.error('[API GET /api/sites Error]:', err);
    return NextResponse.json({ error: err?.message || 'Failed to fetch sites' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const userId = await resolveUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized: Please sign in first.' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const siteName = (body.name || 'My New Studio').trim();
    const category = body.category || 'Service Business';
    const nicheId = body.nicheId || 'beauty_makeup';
    const requestedPreset = resolveTemplatePreset(body.templateId || body.template);
    const templateId = requestedPreset.baseTemplateId;
    const template = body.template || requestedPreset.name;
    const currency: CurrencyCode = body.currency || 'NGN';
    const safeBrandColor =
      typeof body.brandColor === 'string' && /^#[0-9a-f]{6}$/i.test(body.brandColor.trim())
        ? body.brandColor.trim().toUpperCase()
        : undefined;
    const city = typeof body.city === 'string' ? body.city.trim().slice(0, 80) : undefined;
    const whatsappPhone = (body.whatsappPhone || body.whatsapp || '').replace(/[^\d]/g, '');
    const rawIg = body.instagramHandle ? InstagramImporter.cleanHandle(body.instagramHandle) : undefined;

    // Hydrate Instagram token & media across stateless serverless invocations via onboarding cookies
    let hydratedMedia: MediaVaultAsset[] = rawIg ? (InstagramImporter.getCachedMedia(rawIg) || []) : [];
    let onboardingIgToken: string | undefined;
    let onboardingIgExpiresAt: Date | undefined;

    if (Array.isArray(body.mediaVault) && body.mediaVault.length > 0) {
      const uploadedItems: MediaVaultAsset[] = body.mediaVault
        .slice(0, 12)
        .filter((m: any) => m && typeof m.url === 'string' && (m.url.startsWith('data:image/') || m.url.startsWith('http') || m.url.startsWith('/api/')))
        .map((m: any, idx: number) => ({
          id: typeof m.id === 'string' ? m.id : `mv-onb-${Date.now()}-${idx}`,
          url: m.url,
          thumbnailUrl: typeof m.thumbnailUrl === 'string' ? m.thumbnailUrl : m.url,
          name: typeof m.name === 'string' ? m.name.slice(0, 60) : `Portfolio Photo ${idx + 1}`,
          type: idx === 0 ? 'hero' : (m.type || 'gallery'),
          source: m.source === 'instagram' ? 'instagram' : 'upload',
          addedAt: m.addedAt || new Date().toISOString(),
        }));
      if (uploadedItems.length > 0) {
        hydratedMedia = [...uploadedItems, ...hydratedMedia.filter((ig) => !uploadedItems.some((u) => u.id === ig.id))].slice(0, 16);
      }
    }

    try {
      const cookieStore = await cookies();
      const mediaCookie = cookieStore.get('cuzmify_ig_media')?.value;
      if (hydratedMedia.length === 0 && mediaCookie) {
        const parsed = JSON.parse(mediaCookie);
        if (Array.isArray(parsed) && parsed.length > 0) {
          hydratedMedia = parsed;
        }
      }
      const tokenCookie = cookieStore.get('cuzmify_ig_token')?.value;
      if (tokenCookie) {
        const parsedTok = JSON.parse(tokenCookie);
        if (parsedTok?.accessToken && (!rawIg || !parsedTok?.handle || parsedTok.handle === rawIg)) {
          onboardingIgToken = parsedTok.accessToken;
          if (parsedTok.expiresAt) onboardingIgExpiresAt = new Date(parsedTok.expiresAt);
        }
      }
    } catch {}

    const baseBp = createDefaultBlueprint({
      name: siteName,
      category,
      nicheId,
      templateId,
      templatePresetId: requestedPreset.id,
      currency,
      city,
      brandColor: safeBrandColor,
      whatsapp: whatsappPhone,
      instagramHandle: rawIg,
      mediaVault: hydratedMedia,
    });
    const { blueprint: initialBp } = applyTemplatePresetToBlueprint(baseBp, requestedPreset.id, {
      keepBrandColors: Boolean(safeBrandColor),
    });

    const [uniqueSubdomain, ownerRecord] = await Promise.all([
      resolveUniqueSubdomain(siteName),
      prisma.user.findUnique({ where: { id: userId }, select: { plan: true } }),
    ]);
    const inheritedPlan = ownerRecord?.plan === 'pro' ? 'pro' : 'free';

    const initialRendered = renderTemplateEngine(templateId, initialBp);

    const newSite = await prisma.site.create({
      data: {
        userId,
        name: siteName,
        category,
        nicheId,
        templateId,
        template,
        plan: inheritedPlan,
        theme: body.theme || (requestedPreset.previewMeta.dark ? 'dark-obsidian' : 'bram-light'),
        currency,
        whatsappPhone: whatsappPhone || undefined,
        subdomain: uniqueSubdomain,
        domain: `${uniqueSubdomain}.cuzmify.com`,
        status: 'draft',
        liveUrl: `/s/${uniqueSubdomain}`,
        instagramHandle: rawIg || undefined,
        ...(onboardingIgToken ? { instagramToken: onboardingIgToken } : {}),
        ...(onboardingIgExpiresAt ? { instagramTokenExpiresAt: onboardingIgExpiresAt } : {}),
        htmlContent: initialRendered.fullHtml,
        blueprintData: JSON.stringify(initialBp),
      },
    });

    // Bind concrete siteId into /api/media/ig proxy URLs so public sites self-heal IG images seamlessly
    if (rawIg && hydratedMedia.length > 0) {
      const boundVault = InstagramImporter.bindSiteIdToVault(hydratedMedia, newSite.id, rawIg);
      const updatedBp = { ...initialBp, mediaVault: boundVault };
      await prisma.site.update({
        where: { id: newSite.id },
        data: { blueprintData: JSON.stringify(updatedBp) },
      });
    }

    return NextResponse.json({ success: true, site: newSite });
  } catch (err: any) {
    console.error('[API POST /api/sites Error]:', err);
    return NextResponse.json({ error: err?.message || 'Failed to create new site project' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const userId = await resolveUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized: You must be logged in to delete sites.' }, { status: 401 });
    }

    const url = new URL(req.url);
    const siteId = url.searchParams.get('siteId');

    if (siteId) {
      const target = await prisma.site.findFirst({
        where: { id: siteId, userId },
        select: { id: true, name: true, subdomain: true, domain: true, customDomain: true },
      });
      await prisma.site.deleteMany({
        where: { id: siteId, userId },
      });
      if (target) {
        revalidatePublicSiteCache(target);
      }
      return NextResponse.json({ success: true, message: 'Website project deleted.' });
    }

    await prisma.site.deleteMany({ where: { userId } });
    revalidatePublicSiteCache();
    return NextResponse.json({ success: true, message: 'All user sites reset successfully.' });
  } catch (err: any) {
    console.error('[API DELETE /api/sites Error]:', err);
    return NextResponse.json({ error: err?.message || 'Failed to delete site' }, { status: 500 });
  }
}
