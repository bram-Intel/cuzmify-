import React, { Suspense } from 'react';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { hasUnpublishedDraftChanges } from '@/lib/publish-state';
import type { BusinessBlueprint } from '@/core/blueprint-schema';
import type { StudioSitePayload } from '@/studio/engine/studio-site-cache';
import StudioContent, { type StudioInitialUser } from './StudioContent';

export const metadata = {
  title: 'Cuzmify Studio — Visual Website Editor',
  description: 'Cuzmify Visual Studio: drag, customize, and launch your professional website.',
};

const STUDIO_BOOT_SELECT = {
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
  blueprintData: true,
  publishedBlueprintData: true,
  publishedAt: true,
} as const;

function extractHeroPreloadUrl(blueprintRaw?: string | null): string | null {
  if (!blueprintRaw) return null;
  try {
    const bp = JSON.parse(blueprintRaw) as Partial<BusinessBlueprint>;
    const vault = Array.isArray(bp.mediaVault) ? bp.mediaVault : [];
    const hero = vault.find((m) => m?.type === 'hero' && m?.mediaKind !== 'video') ||
      vault.find((m) => m?.mediaKind !== 'video' && m?.url);
    const candidate = hero?.url || hero?.thumbnailUrl || '';
    if (typeof candidate === 'string' && /^https?:\/\//i.test(candidate)) {
      return candidate;
    }
  } catch {
    // ignore malformed JSON
  }
  return null;
}

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [resolvedParams, session] = await Promise.all([searchParams, auth()]);
  const rawProjectId = resolvedParams?.projectId;
  const projectId =
    (Array.isArray(rawProjectId) ? rawProjectId[0] : rawProjectId)?.trim() || 'proj_default';

  let initialUser: StudioInitialUser | null = null;
  let initialSitePayload: StudioSitePayload | null = null;
  let heroPreloadUrl: string | null = null;

  if (session?.user) {
    initialUser = {
      id: session.user.id || null,
      name: session.user.name || null,
      email: session.user.email || null,
      image: session.user.image || null,
    };

    try {
      let userId = session.user.id || null;
      if (!userId && session.user.email) {
        const userRow = await prisma.user.findUnique({
          where: { email: session.user.email },
          select: { id: true },
        });
        userId = userRow?.id || null;
      }

      if (userId) {
        const targetId = projectId !== 'proj_default' ? projectId : undefined;
        const [owner, matchedSite] = await Promise.all([
          prisma.user.findUnique({
            where: { id: userId },
            select: { plan: true },
          }),
          targetId
            ? prisma.site.findFirst({
                where: { id: targetId, userId },
                select: STUDIO_BOOT_SELECT,
              })
            : Promise.resolve(null),
        ]);

        let site: any = matchedSite;
        if (!site) {
          site = await prisma.site.findFirst({
            where: { userId },
            orderBy: { updatedAt: 'desc' },
            select: STUDIO_BOOT_SELECT,
          });
        }

        if (site) {
          heroPreloadUrl = extractHeroPreloadUrl(site.blueprintData);
          const hasUnpublishedChanges = hasUnpublishedDraftChanges(site);
          const hasPublishedSnapshot = Boolean(site.publishedBlueprintData);
          const { publishedBlueprintData: _omitPublishedBlob, ...safeStudioSite } = site;
          const serializedSite = {
            ...safeStudioSite,
            createdAt: safeStudioSite.createdAt ? new Date(safeStudioSite.createdAt).toISOString() : null,
            updatedAt: safeStudioSite.updatedAt ? new Date(safeStudioSite.updatedAt).toISOString() : null,
            publishedAt: safeStudioSite.publishedAt ? new Date(safeStudioSite.publishedAt).toISOString() : null,
            plan: site.plan === 'pro' || owner?.plan === 'pro' ? 'pro' : 'free',
            hasUnpublishedChanges,
            hasPublishedSnapshot,
          };
          initialSitePayload = {
            site: serializedSite,
            sites: [serializedSite],
          };
        } else {
          initialSitePayload = { site: null, sites: [] };
        }
      }
    } catch {
      // Fall back cleanly to client-side fetch if SSR preload hits a transient error
    }
  }

  return (
    <>
      {heroPreloadUrl && (
        <link rel="preload" as="image" href={heroPreloadUrl} fetchPriority="high" />
      )}
      <Suspense
        fallback={
          <div className="flex h-screen w-screen items-center justify-center bg-[#041017]">
            <div className="text-center space-y-3">
              <div className="w-10 h-10 border-2 border-[#3B82F6] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-[#475569] text-xs font-mono">Initializing Cuzmify Studio…</p>
            </div>
          </div>
        }
      >
        <StudioContent
          initialUser={initialUser}
          initialSitePayload={initialSitePayload}
        />
      </Suspense>
    </>
  );
}
