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

/** Fetch site by subdomain, custom domain, id, or normalized business name */
export async function getPublicSiteByDomain(domainSlug: string) {
  const normalized = decodeURIComponent(domainSlug).toLowerCase().trim();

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

  if (!site) {
    const allSites = await prisma.site.findMany({
      select: {
        id: true,
        name: true,
        subdomain: true,
        htmlContent: true,
        grapesData: true,
        blueprintData: true,
        publishedBlueprintData: true,
        publishedHtmlContent: true,
        publishedTemplateId: true,
        publishedAt: true,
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

    site =
      (allSites.find((s: { name: string }) => {
        const slug = s.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        const slugWithHyphens = s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        return slug === normalized.replace(/[^a-z0-9]/g, '') || slugWithHyphens === normalized;
      }) as any) || null;
  }

  return site;
}

/** Sync creator's blocked off-days from Dashboard Booking Calendar into live Booking Form */
export async function getSiteUnavailableDateKeys(siteId: string): Promise<string[]> {
  try {
    const blockedRows = await prisma.enquiry.findMany({
      where: { siteId, status: 'blocked' },
      select: { eventDate: true },
      take: 120,
    });
    return blockedRows
      .map((r: { eventDate: string | null }) => parseEventDateToKey(r.eventDate))
      .filter((k: string | null): k is string => Boolean(k));
  } catch {
    return [];
  }
}
