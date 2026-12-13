import { describe, expect, it } from 'vitest';
import {
  hasUnpublishedDraftChanges,
  normalizeBlueprintForDiff,
  resolvePublishedSiteSnapshot,
} from '@/lib/publish-state';

describe('Draft vs. Published Snapshot Engine', () => {
  it('blocks draft/unpublished sites from rendering publicly', () => {
    const res = resolvePublishedSiteSnapshot({
      status: 'draft',
      blueprintData: JSON.stringify({ profile: { name: 'Draft Studio' } }),
      publishedBlueprintData: null,
    });
    expect(res.isLive).toBe(false);
    expect(res.blueprintRaw).toBeNull();
    expect(hasUnpublishedDraftChanges({ status: 'draft', blueprintData: '{}' })).toBe(false);
  });

  it('serves the published snapshot to live visitors while isolating newer Studio draft edits', () => {
    const publishedBp = JSON.stringify({
      profile: { name: 'Matamat Live' },
      updatedAt: '2026-12-13T10:00:00.000Z',
    });
    const draftBp = JSON.stringify({
      profile: { name: 'Matamat Experimental Draft' },
      updatedAt: '2026-12-13T12:00:00.000Z',
    });

    const site = {
      status: 'live',
      templateId: 'modern-studio',
      publishedTemplateId: 'noir-showcase',
      blueprintData: draftBp,
      publishedBlueprintData: publishedBp,
    };

    const snap = resolvePublishedSiteSnapshot(site);
    expect(snap.isLive).toBe(true);
    expect(snap.blueprintRaw).toBe(publishedBp);
    expect(snap.templateId).toBe('noir-showcase');
    expect(hasUnpublishedDraftChanges(site)).toBe(true);
  });

  it('ignores volatile updatedAt timestamps when comparing draft vs published blueprints', () => {
    const a = JSON.stringify({ profile: { name: 'Matamat' }, updatedAt: '2026-12-13T10:00:00.000Z' });
    const b = JSON.stringify({ profile: { name: 'Matamat' }, updatedAt: '2026-12-13T15:30:00.000Z' });
    expect(normalizeBlueprintForDiff(a)).toBe(normalizeBlueprintForDiff(b));
    expect(
      hasUnpublishedDraftChanges({
        status: 'live',
        blueprintData: b,
        publishedBlueprintData: a,
      })
    ).toBe(false);
  });

  it('keeps legacy already-live sites working seamlessly when publishedBlueprintData is null', () => {
    const legacyBp = JSON.stringify({ profile: { name: 'Legacy Live Studio' } });
    const snap = resolvePublishedSiteSnapshot({
      status: 'live',
      templateId: 'editorial-atelier',
      blueprintData: legacyBp,
      publishedBlueprintData: null,
    });
    expect(snap.isLive).toBe(true);
    expect(snap.blueprintRaw).toBe(legacyBp);
    expect(snap.templateId).toBe('editorial-atelier');
  });
});
