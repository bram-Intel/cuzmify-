import { describe, expect, it } from 'vitest';
import { createDefaultBlueprint } from '@/core/blueprint-schema';
import {
  buildPageSectionsForSlug,
  buildSubPageSections,
  getInsertBlocksForPage,
  isInsertBlockActive,
  SUBPAGE_INSERT_BLOCKS,
} from '@/studio/sections-catalog';
import { EditorService } from '@/studio/engine/EditorService';

describe('Unified Multi-Page Studio Management', () => {
  it('builds canonical sub-page section layers mirroring Home structure', () => {
    const bp = createDefaultBlueprint({ name: 'Matamat Studio' });
    bp.profile.city = 'Lagos';
    bp.pages = [
      {
        id: 'page_about',
        slug: 'about',
        title: 'About Us',
        navLabel: 'About',
        showInNav: true,
        includeBookingForm: true,
        sections: [
          {
            id: 'sec_story',
            title: 'Our Story',
            layout: 'split_feature',
            body: 'Founded in Lagos.',
          },
          {
            id: 'sec_compare',
            title: 'Before & After',
            layout: 'before_after',
          },
        ],
      },
    ];

    const sections = buildSubPageSections(bp, 'about');
    expect(sections.map((s) => s.key)).toEqual([
      'navbar',
      'subpage-hero',
      'custom:sec_story',
      'custom:sec_compare',
      'booking',
      'footer',
    ]);
    expect(sections.find((s) => s.key === 'subpage-hero')?.reorderable).toBe(false);
    expect(sections.find((s) => s.key === 'custom:sec_story')?.reorderable).toBe(true);
    expect(sections.find((s) => s.key === 'custom:sec_compare')?.badge).toBe('Compare');

    // Unified dispatcher matches buildSubPageSections when slug is provided
    expect(buildPageSectionsForSlug(bp, 'about')).toEqual(sections);
    // Home blocks differ from sub-page blocks
    expect(getInsertBlocksForPage('about')).toBe(SUBPAGE_INSERT_BLOCKS);
  });

  it('reports accurate Active badges on sub-pages independently of Home', () => {
    const bp = createDefaultBlueprint({ name: 'Matamat Studio' });
    bp.customSections = [];
    bp.pages = [
      {
        id: 'page_about',
        slug: 'about',
        title: 'About',
        showInNav: true,
        includeBookingForm: false,
        sections: [
          {
            id: 'sec_about_ba',
            title: 'Before & After',
            layout: 'before_after',
          },
        ],
      },
    ];

    const beforeAfterBlock = SUBPAGE_INSERT_BLOCKS.find((b) => b.id === 'cuzmify-before-after')!;
    const bookingBlock = SUBPAGE_INSERT_BLOCKS.find((b) => b.id === 'cuzmify-booking')!;
    const statsBlock = SUBPAGE_INSERT_BLOCKS.find((b) => b.id === 'cuzmify-stats-strip')!;

    expect(isInsertBlockActive(beforeAfterBlock, bp, undefined, 'about')).toBe(true);
    expect(isInsertBlockActive(beforeAfterBlock, bp, undefined, null)).toBe(false);
    expect(isInsertBlockActive(bookingBlock, bp, undefined, 'about')).toBe(false);
    expect(isInsertBlockActive(statsBlock, bp, undefined, 'about')).toBe(false);
  });

  it('supports full sub-page CRUD, section insertion, reordering, and deletion via EditorService', () => {
    const service = new EditorService(null, 'Matamat Studio');
    const created = service.addSubPage('About Us');
    expect(created).not.toBeNull();
    expect(created?.slug).toBe('about-us');

    // Duplicate title gets deduplicated slug
    const dup = service.addSubPage('About Us');
    expect(dup?.slug).toBe('about-us-2');

    // Insert a Before & After block specifically onto about-us (not Home)
    const homeBeforeCount = service.getBlueprint().customSections?.length || 0;
    service.addBlock('cuzmify-before-after', 'about-us');
    const afterInsert = service.getBlueprint();
    expect(afterInsert.customSections?.length || 0).toBe(homeBeforeCount);

    const aboutPage = afterInsert.pages?.find((p) => p.slug === 'about-us');
    expect(aboutPage?.sections.length).toBe(2);
    const firstId = aboutPage!.sections[0].id;
    const secondId = aboutPage!.sections[1].id;
    expect(aboutPage!.sections[1].layout).toBe('before_after');

    // Reorder the two sections on about-us
    service.moveSubPageSection('about-us', `custom:${secondId}`, `custom:${firstId}`);
    const reorderedPage = service.getBlueprint().pages?.find((p) => p.slug === 'about-us');
    expect(reorderedPage?.sections.map((s) => s.id)).toEqual([secondId, firstId]);

    // Remove the Before & After section from about-us
    service.removeSectionByDescriptor({
      sectionKey: 'custom',
      customSectionId: secondId,
      pageSlug: 'about-us',
    });
    const afterRemove = service.getBlueprint().pages?.find((p) => p.slug === 'about-us');
    expect(afterRemove?.sections.map((s) => s.id)).toEqual([firstId]);

    // Remove Booking Form from about-us, then re-add it via addBlock
    service.removeSectionByDescriptor({ sectionKey: 'booking', pageSlug: 'about-us' });
    expect(service.getBlueprint().pages?.find((p) => p.slug === 'about-us')?.includeBookingForm).toBe(false);
    service.addBlock('cuzmify-booking', 'about-us');
    expect(service.getBlueprint().pages?.find((p) => p.slug === 'about-us')?.includeBookingForm).toBe(true);

    // Delete about-us-2 page cleanly
    service.deleteSubPage('about-us-2');
    expect(service.getBlueprint().pages?.map((p) => p.slug)).toEqual(['about-us']);
  });
});
