import { cache } from 'react';
import { unstable_cache, revalidateTag } from 'next/cache';
import { headers } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { parseEventDateToKey } from '@/lib/calendar-utils';

const ROOT_HOSTS = new Set([
  'cuzmify.com',
  'www.cuzmify.com',
  'cuzmify.vercel.app',
  'localhost',
  '127.0.0.1',
]);

const PUBLIC_SITE_CACHE_TTL_SECONDS = 300;
const PUBLIC_SITES_ALL_TAG = 'public-sites';

function publicSiteDomainTag(key: string): string {
  return `public-site-domain:${key.toLowerCase().trim()}`;
}

function publicSiteDatesTag(siteId: string): string {
  return `public-site-dates:${siteId.trim()}`;
}

const PUBLIC_SITE_SELECT = {
  id: true,
  name: true,
  subdomain: true,
  customDomain: true,
  domain: true,
  status: true,
  liveUrl: true,
  plan: true,
  theme: true,
  category: true,
  template: true,
  templateId: true,
  whatsappPhone: true,
  updatedAt: true,
  publishedAt: true,
  publishedTemplateId: true,
  publishedBlueprintData: true,
  publishedHtmlContent: true,
  blueprintData: true,
  htmlContent: true,
  grapesData: true,
  user: {
    select: {
      plan: true,
    },
  },
} as const;

type RawPublicSiteRow = {
  id: string;
  name: string;
  subdomain: string | null;
  customDomain: string | null;
  domain: string | null;
  status: string;
  liveUrl: string | null;
  plan: string;
  theme: string | null;
  category: string | null;
  template: string | null;
  templateId: string | null;
  whatsappPhone: string | null;
  updatedAt: Date | string;
  publishedAt: Date | string | null;
  publishedTemplateId: string | null;
  publishedBlueprintData: string | null;
  publishedHtmlContent: string | null;
  blueprintData: string | null;
  htmlContent: string | null;
  grapesData: string | null;
  user?: { plan: string } | null;
};

type PublicSiteRow = Omit<RawPublicSiteRow, 'user'>;

/**
 * Resolve effective site plan (a site is Pro if either the site itself OR its owner account is Pro)
 * and strip redundant draft/legacy blobs + nested user relation before caching.
 */
function compactPublicSiteForCache(rawSite: RawPublicSiteRow | null): PublicSiteRow | null {
  if (!rawSite) return null;
  const { user, ...rest } = rawSite;
  const effectivePlan = rest.plan === 'pro' || user?.plan === 'pro' ? 'pro' : 'free';
  const site: PublicSiteRow = { ...rest, plan: effectivePlan };
  const hasPublishedBlueprint = Boolean(site.publishedBlueprintData);
  const isLegacyGrapes = Boolean(site.grapesData);

  if (site.status !== 'live') {
    return {
      ...site,
      blueprintData: null,
      htmlContent: null,
      publishedBlueprintData: null,
      publishedHtmlContent: null,
      grapesData: null,
    };
  }

  if (hasPublishedBlueprint && !isLegacyGrapes) {
    return {
      ...site,
      blueprintData: null,
      htmlContent: null,
      publishedHtmlContent: null,
    };
  }

  return site;
}

/**
 * Resolves the clean base path for multi-page navbar links:
 * - On custom domains & subdomains (nivea.cuzmify.com), returns '' -> links are `/` and `/about`.
 * - On root platform path routes (cuzmify.com/s/nivea), returns '/s/nivea' -> links are `/s/nivea` and `/s/nivea/about`.
 */
export async function resolvePublicSiteBasePath(domainSlug: string): Promise<string> {
  try {
    const hdrs = await headers();
    const rawHost = (hdrs.get('x-forwarded-host') || hdrs.get('host') || '')
      .split(':')[0]
      .toLowerCase()
      .trim();
    const isRootPlatformHost =
      !rawHost ||
      ROOT_HOSTS.has(rawHost) ||
      (rawHost.endsWith('.vercel.app') && !rawHost.endsWith('.cuzmify.vercel.app'));
    return isRootPlatformHost ? `/s/${encodeURIComponent(domainSlug)}` : '';
  } catch {
    return `/s/${encodeURIComponent(domainSlug)}`;
  }
}

async function queryPublicSiteByNormalizedDomain(normalized: string): Promise<PublicSiteRow | null> {
  let site = (await prisma.site.findFirst({
    where: {
      OR: [
        { subdomain: { equals: normalized, mode: 'insensitive' } },
        { customDomain: { equals: normalized, mode: 'insensitive' } },
        { domain: { equals: normalized, mode: 'insensitive' } },
        { id: normalized },
      ],
    },
    select: PUBLIC_SITE_SELECT,
    orderBy: { updatedAt: 'desc' },
  })) as RawPublicSiteRow | null;

  if (!site) {
    const allSites = (await prisma.site.findMany({
      select: PUBLIC_SITE_SELECT,
      orderBy: { updatedAt: 'desc' },
      take: 100,
    })) as RawPublicSiteRow[];

    site =
      allSites.find((s) => {
        const slug = s.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        const slugWithHyphens = s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        return slug === normalized.replace(/[^a-z0-9]/g, '') || slugWithHyphens === normalized;
      }) || null;
  }

  return compactPublicSiteForCache(site);
}

/**
 * Fetch site by subdomain, custom domain, id, or normalized business name.
 * - Wrapped in React `cache()` to deduplicate `generateMetadata` + page render in a single request.
 * - Backed by Next.js `unstable_cache` (5 min TTL + instant on-demand `revalidateTag` on Publish/Unpublish/Domain changes)
 *   so live visitor TTFB drops from seconds to ~100ms.
 */
export const getPublicSiteByDomain = cache(async (domainSlug: string): Promise<PublicSiteRow | null> => {
  const normalized = decodeURIComponent(domainSlug).toLowerCase().trim();
  if (!normalized) return null;

  const loadCached = unstable_cache(
    async () => queryPublicSiteByNormalizedDomain(normalized),
    ['public-site-by-domain-v2', normalized],
    {
      revalidate: PUBLIC_SITE_CACHE_TTL_SECONDS,
      tags: [PUBLIC_SITES_ALL_TAG, publicSiteDomainTag(normalized)],
    }
  );

  return loadCached();
});

/** Deduplicated per-request lookup by site ID for `/site/[id]` routes. */
export const getPublicSiteById = cache(async (siteId: string): Promise<PublicSiteRow | null> => {
  const cleanId = siteId.trim();
  if (!cleanId) return null;
  const raw = (await prisma.site.findUnique({
    where: { id: cleanId },
    select: PUBLIC_SITE_SELECT,
  })) as RawPublicSiteRow | null;
  if (!raw) return null;
  const { user, ...rest } = raw;
  return {
    ...rest,
    plan: rest.plan === 'pro' || user?.plan === 'pro' ? 'pro' : 'free',
  };
});

/** Sync creator's blocked off-days from Dashboard Booking Calendar into live Booking Form (cached + tagged). */
export const getSiteUnavailableDateKeys = cache(async (siteId: string): Promise<string[]> => {
  const cleanId = siteId.trim();
  if (!cleanId) return [];

  const loadDates = unstable_cache(
    async () => {
      try {
        const blockedRows = await prisma.enquiry.findMany({
          where: { siteId: cleanId, status: 'blocked' },
          select: { eventDate: true },
          take: 120,
        });
        return blockedRows
          .map((r: { eventDate: string | null }) => parseEventDateToKey(r.eventDate))
          .filter((k: string | null): k is string => Boolean(k));
      } catch {
        return [];
      }
    },
    ['public-site-dates-v1', cleanId],
    {
      revalidate: PUBLIC_SITE_CACHE_TTL_SECONDS,
      tags: [PUBLIC_SITES_ALL_TAG, publicSiteDatesTag(cleanId)],
    }
  );

  return loadDates();
});

/**
 * Instantly invalidates cached live-site payloads for every domain/subdomain/alias
 * associated with a site whenever it is published, unpublished, upgraded, or re-routed.
 */
export function revalidatePublicSiteCache(site?: {
  id?: string | null;
  name?: string | null;
  subdomain?: string | null;
  domain?: string | null;
  customDomain?: string | null;
  previousSubdomain?: string | null;
  previousDomain?: string | null;
  previousCustomDomain?: string | null;
}) {
  try {
    if (!site) {
      revalidateTag(PUBLIC_SITES_ALL_TAG);
      return;
    }

    const keys = new Set<string>();
    const addKey = (val?: string | null) => {
      const clean = (val || '').toLowerCase().trim();
      if (clean) keys.add(clean);
    };

    addKey(site.id);
    addKey(site.subdomain);
    if (site.subdomain) {
      addKey(`${site.subdomain}.cuzmify.com`);
    }
    addKey(site.domain);
    addKey(site.customDomain);
    addKey(site.previousSubdomain);
    if (site.previousSubdomain) {
      addKey(`${site.previousSubdomain}.cuzmify.com`);
    }
    addKey(site.previousDomain);
    addKey(site.previousCustomDomain);

    if (site.name) {
      const compact = site.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const hyphenated = site.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      addKey(compact);
      addKey(hyphenated);
    }

    for (const k of keys) {
      revalidateTag(publicSiteDomainTag(k));
    }

    if (site.id) {
      revalidateTag(publicSiteDatesTag(site.id));
    }
  } catch {
    // Safe no-op outside Next.js server request context (e.g. unit tests)
  }
}

/** Invalidates only the cached blocked-dates list for a site when calendar availability changes. */
export function revalidatePublicSiteDatesCache(siteId?: string | null) {
  const cleanId = (siteId || '').trim();
  if (!cleanId) return;
  try {
    revalidateTag(publicSiteDatesTag(cleanId));
  } catch {
    // Safe no-op outside Next.js server request context
  }
}
