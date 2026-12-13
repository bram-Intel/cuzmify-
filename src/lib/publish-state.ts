/**
 * Canonical Draft vs. Published Snapshot Helpers
 *
 * Ensures live public websites (`/s/[domain]`, custom domains, sub-pages, SEO, OG cards)
 * serve ONLY the explicitly published snapshot (`publishedBlueprintData`), while Studio
 * auto-saves and AI edits safely mutate the cloud draft (`blueprintData`) until Publish.
 */

export interface PublishableSiteRecord {
  status?: string | null;
  blueprintData?: string | null;
  publishedBlueprintData?: string | null;
  htmlContent?: string | null;
  publishedHtmlContent?: string | null;
  templateId?: string | null;
  publishedTemplateId?: string | null;
  publishedAt?: Date | string | null;
}

/** Strips volatile `updatedAt` timestamp so identical draft/published blueprints compare equal. */
export function normalizeBlueprintForDiff(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const clone = { ...parsed };
      delete (clone as any).updatedAt;
      return JSON.stringify(clone);
    }
    return raw.trim();
  } catch {
    return raw.trim();
  }
}

/** True when a live site has draft edits that have not yet been published to visitors. */
export function hasUnpublishedDraftChanges(site?: PublishableSiteRecord | null): boolean {
  if (!site || site.status !== 'live') return false;
  if (!site.publishedBlueprintData) return false;
  return (
    normalizeBlueprintForDiff(site.blueprintData) !==
    normalizeBlueprintForDiff(site.publishedBlueprintData)
  );
}

/**
 * Resolves what public visitors should see on `/s/[domain]` and custom domains:
 * - Draft / unpublished sites return `isLive: false` (shows offline placeholder).
 * - Live sites serve `publishedBlueprintData` (falling back to `blueprintData` ONLY for
 *   legacy sites published before `publishedBlueprintData` existed so zero sites break).
 */
export function resolvePublishedSiteSnapshot(site?: PublishableSiteRecord | null): {
  isLive: boolean;
  blueprintRaw: string | null;
  htmlContent: string | null;
  templateId: string | null;
} {
  if (!site || site.status !== 'live') {
    return { isLive: false, blueprintRaw: null, htmlContent: null, templateId: null };
  }
  return {
    isLive: true,
    blueprintRaw: site.publishedBlueprintData || site.blueprintData || null,
    htmlContent: site.publishedHtmlContent || site.htmlContent || null,
    templateId: site.publishedTemplateId || site.templateId || null,
  };
}
