/**
 * Shared client-side request deduplicator & SSR bootstrap cache for `/api/sites?mode=studio`.
 *
 * Prevents `EditorShell` and `EditorService.loadFromDatabase` from firing duplicate
 * concurrent fetches on Studio mount, and lets the `/studio` Server Component seed the
 * active site payload on frame 0 with zero client-side waterfall.
 */

export interface StudioSitePayload {
  site: Record<string, any> | null;
  sites: Array<Record<string, any>>;
}

interface CacheEntry {
  payload: StudioSitePayload;
  seededAt: number;
}

const CACHE_TTL_MS = 15_000;
const cacheByProject = new Map<string, CacheEntry>();
const inFlightByProject = new Map<string, Promise<StudioSitePayload | null>>();

function keyFor(projectId?: string | null): string {
  return (projectId && projectId.trim()) || 'proj_default';
}

export function seedStudioSitePayload(projectId: string | null | undefined, payload: StudioSitePayload | null | undefined): void {
  if (!payload) return;
  const k = keyFor(projectId);
  cacheByProject.set(k, { payload, seededAt: Date.now() });
  if (payload.site?.id && payload.site.id !== k) {
    cacheByProject.set(String(payload.site.id), { payload, seededAt: Date.now() });
  }
}

export function invalidateStudioSiteCache(projectId?: string | null): void {
  if (projectId) {
    const k = keyFor(projectId);
    cacheByProject.delete(k);
    inFlightByProject.delete(k);
  } else {
    cacheByProject.clear();
    inFlightByProject.clear();
  }
}

export async function fetchStudioSitePayload(
  projectId: string,
  opts?: { forceFresh?: boolean }
): Promise<StudioSitePayload | null> {
  const k = keyFor(projectId);

  if (!opts?.forceFresh) {
    const hit = cacheByProject.get(k);
    if (hit && Date.now() - hit.seededAt < CACHE_TTL_MS) {
      return hit.payload;
    }
    const existing = inFlightByProject.get(k);
    if (existing) return existing;
  } else {
    cacheByProject.delete(k);
    inFlightByProject.delete(k);
  }

  const req = fetch(`/api/sites?mode=studio&siteId=${encodeURIComponent(k)}`, { cache: 'no-store' })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = await res.json();
      const sites = Array.isArray(data?.sites) ? data.sites : data?.site ? [data.site] : [];
      const payload: StudioSitePayload = {
        site: data?.site || sites[0] || null,
        sites,
      };
      seedStudioSitePayload(k, payload);
      return payload;
    })
    .catch(() => null)
    .finally(() => {
      inFlightByProject.delete(k);
    });

  inFlightByProject.set(k, req);
  return req;
}
