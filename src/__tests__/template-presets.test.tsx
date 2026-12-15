import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDefaultBlueprint } from '@/core/blueprint-schema';
import { resolveTemplateGoogleFontsUrl } from '@/core/template-engines';
import { resolveHeroSlideshowAssets } from '@/core/media-utils';
import {
  TEMPLATE_PRESETS,
  applySavedCustomTemplateToBlueprint,
  applyTemplatePresetToBlueprint,
  deleteSavedCustomTemplateFromBlueprint,
  detectActivePreset,
  getNicheRecommendedPresets,
  resolveTemplatePreset,
} from '@/core/template-presets';
import { BlueprintSiteRenderer } from '@/components/site-renderer/BlueprintSiteRenderer';
import {
  applyArchitectPlanToBlueprint,
  buildDeterministicArchitectPlan,
} from '@/lib/ai-blueprint-architect';
import {
  CANONICAL_INSERT_BLOCKS,
  buildCanonicalPageSections,
  isInsertBlockActive,
} from '@/studio/sections-catalog';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

describe('12 Curated Starter Presets & Hero Slideshow', () => {
  it('ships 12 unique curated presets with >= 7:1 text/background WCAG contrast', () => {
    expect(TEMPLATE_PRESETS).toHaveLength(12);
    const ids = new Set(TEMPLATE_PRESETS.map((p) => p.id));
    expect(ids.size).toBe(12);

    for (const preset of TEMPLATE_PRESETS) {
      const [bg, _surface, text] = preset.swatches;
      expect(contrastRatio(bg, text)).toBeGreaterThanOrEqual(7);
      // Light presets must sit on light base engines; dark presets on noir-showcase
      if (preset.previewMeta.dark) {
        expect(preset.baseTemplateId).toBe('noir-showcase');
      } else {
        expect(['editorial-atelier', 'modern-studio']).toContain(preset.baseTemplateId);
      }
    }
  });

  it('switches losslessly across all 12 presets while preserving owner data and content limits', () => {
    let bp = createDefaultBlueprint({
      name: 'Velvet Studio Lagos',
      tagline: 'Bridal & Editorial Artistry',
      nicheId: 'beauty_makeup',
      whatsapp: '2348099990000',
      mediaVault: [
        { id: 'img-hero', url: 'https://example.com/hero.webp', name: 'Hero Cover', type: 'hero', source: 'upload', addedAt: '' },
        { id: 'img-2', url: 'https://example.com/2.webp', name: 'Look 2', type: 'gallery', source: 'upload', addedAt: '' },
        { id: 'img-3', url: 'https://example.com/3.webp', name: 'Look 3', type: 'gallery', source: 'upload', addedAt: '' },
        { id: 'img-logo', url: 'https://example.com/logo.png', name: 'Logo', type: 'logo', source: 'upload', addedAt: '' },
      ],
      services: [
        {
          id: 'srv-1',
          name: 'Bridal Glow Session',
          price: 180000,
          priceMode: 'fixed',
          locationType: 'in_studio',
          description: 'Full bridal transformation',
          enabled: true,
        },
      ],
    });
    bp.designOverrides = { galleryLimit: 6, hideServiceImages: true };

    for (const preset of TEMPLATE_PRESETS) {
      const res = applyTemplatePresetToBlueprint(bp, preset.id);
      bp = res.blueprint;
      expect(bp.templatePresetId).toBe(preset.id);
      expect(bp.templateId).toBe(preset.baseTemplateId);
      expect(detectActivePreset(bp).id).toBe(preset.id);
      // Preserves owner media, services & content density limits
      expect(bp.mediaVault).toHaveLength(4);
      expect(bp.modules.services.items).toHaveLength(1);
      expect(bp.designOverrides?.galleryLimit).toBe(6);
      expect(bp.designOverrides?.hideServiceImages).toBe(true);
    }
  });

  it('preserves brand accent, profile.brandColor, and matching-polarity palette when keepBrandColors is enabled', () => {
    const startBp = createDefaultBlueprint({
      name: 'Test',
      templateId: 'editorial-atelier',
      brandColor: '#7C3AED',
    });
    startBp.designOverrides = {
      accentColor: '#7C3AED',
      backgroundColor: '#FFFDF7',
      textColor: '#111827',
    };

    // Light -> Light keeps both accent and custom light bg
    const lightSwitch = applyTemplatePresetToBlueprint(startBp, 'blush-velvet', { keepBrandColors: true });
    expect(lightSwitch.blueprint.designOverrides?.accentColor).toBe('#7C3AED');
    expect(lightSwitch.blueprint.designOverrides?.backgroundColor).toBe('#FFFDF7');
    expect(lightSwitch.blueprint.designOverrides?.heroLayout).toBe('split_bleed');

    // Light -> Dark keeps brand accent only so dark text is never left on dark bg or vice versa
    const darkSwitch = applyTemplatePresetToBlueprint(startBp, 'obsidian-cinema', { keepBrandColors: true });
    expect(darkSwitch.blueprint.designOverrides?.accentColor).toBe('#7C3AED');
    expect(darkSwitch.blueprint.designOverrides?.backgroundColor).toBe('#07070A');

    // Fresh blueprint with only profile.brandColor set carries it over cleanly
    const freshWithBrand = createDefaultBlueprint({ name: 'Fresh', brandColor: '#059669' });
    const applied = applyTemplatePresetToBlueprint(freshWithBrand, 'midnight-pulse', { keepBrandColors: true });
    expect(applied.blueprint.designOverrides?.accentColor).toBe('#059669');
  });

  it('ranks niche-recommended presets first, resolves legacy aliases, and renders distinct archetypes & fonts', () => {
    const photoRanked = getNicheRecommendedPresets('photography_media', 3);
    expect(photoRanked[0].recommendedNiches).toContain('photography_media');
    expect(resolveTemplatePreset('royal-couture').baseTemplateId).toBe('noir-showcase');
    expect(resolveTemplatePreset('monochrome-swiss').id).toBe('artistic-studio');
    expect(resolveTemplatePreset('coastal-clay').id).toBe('zen-minimal');
    expect(resolveTemplatePreset('crisp-storefront').id).toBe('freedom-street');

    // Every single one of the 12 presets loads <= 2 Google Font families
    for (const preset of TEMPLATE_PRESETS) {
      const bp = applyTemplatePresetToBlueprint(createDefaultBlueprint({ name: 'Archetype Demo' }), preset.id).blueprint;
      const fontUrl = resolveTemplateGoogleFontsUrl(bp.templateId, bp);
      expect((fontUrl.match(/family=/g) || []).length).toBeLessThanOrEqual(2);
    }

    // Techy archetype -> Space Grotesk + JetBrains Mono + tech_grid
    const techBp = applyTemplatePresetToBlueprint(createDefaultBlueprint({ name: 'Pulse Tech' }), 'midnight-pulse').blueprint;
    expect(resolveTemplateGoogleFontsUrl(techBp.templateId, techBp)).toContain('Space+Grotesk');
    const techHtml = renderToStaticMarkup(<BlueprintSiteRenderer blueprint={techBp} templateId={techBp.templateId} />);
    expect(techHtml).toContain('data-cz-pattern="tech_grid"');
    expect(techHtml).toContain('data-cz-font-mood="tech_mono"');

    // Artistic archetype -> headerless typo_poster hero + brutalist cards + dot_matrix + Syne font
    const artBp = applyTemplatePresetToBlueprint(createDefaultBlueprint({ name: 'Studio Art' }), 'artistic-studio').blueprint;
    expect(resolveTemplateGoogleFontsUrl(artBp.templateId, artBp)).toContain('Syne');
    const artHtml = renderToStaticMarkup(<BlueprintSiteRenderer blueprint={artBp} templateId={artBp.templateId} />);
    expect(artHtml).toContain('data-cuzmify-hero-layout="typo_poster"');
    expect(artHtml).toContain('data-cz-card-style="brutalist"');
    expect(artHtml).toContain('data-cz-pattern="dot_matrix"');
    expect(artHtml).not.toContain('data-cuzmify-type="navbar"');

    // 50/50 Split Bleed archetype -> headerless split_bleed + wave_lines (and framed padding when circle shape is set)
    const splitBp = applyTemplatePresetToBlueprint(createDefaultBlueprint({ name: 'Velvet Split' }), 'blush-velvet').blueprint;
    const splitHtml = renderToStaticMarkup(<BlueprintSiteRenderer blueprint={splitBp} templateId={splitBp.templateId} />);
    expect(splitHtml).toContain('data-cuzmify-hero-layout="split_bleed"');
    expect(splitHtml).toContain('data-cz-pattern="wave_lines"');
    expect(splitHtml).not.toContain('data-cuzmify-type="navbar"');

    const circleSplitBp = JSON.parse(JSON.stringify(splitBp));
    circleSplitBp.mediaVault = [
      { id: 'hero-c', url: 'https://example.com/c.webp', name: 'Portrait', type: 'hero', source: 'upload', addedAt: '' },
    ];
    circleSplitBp.designOverrides = { ...(circleSplitBp.designOverrides || {}), heroImageShape: 'circle' };
    circleSplitBp.templateDesignOverrides[circleSplitBp.templateId] = circleSplitBp.designOverrides;
    circleSplitBp.customCopy = { headline: 'Kemi: Bespoke *Artisanal* Design' };
    const circleSplitHtml = renderToStaticMarkup(
      <BlueprintSiteRenderer blueprint={circleSplitBp} templateId={circleSplitBp.templateId} />
    );
    expect(circleSplitHtml).toContain('cz-hero-split-bleed-framed');
    expect(circleSplitHtml).toContain('Kemi: Bespoke Artisanal Design');
    expect(circleSplitHtml).not.toContain('*Artisanal*');

    // Glass Profile Card archetype -> headerless avatar_glass + iso_grid
    const glassBp = applyTemplatePresetToBlueprint(createDefaultBlueprint({ name: 'Deckard Studio' }), 'zen-minimal').blueprint;
    const glassHtml = renderToStaticMarkup(<BlueprintSiteRenderer blueprint={glassBp} templateId={glassBp.templateId} />);
    expect(glassHtml).toContain('data-cuzmify-hero-layout="avatar_glass"');
    expect(glassHtml).toContain('data-cz-pattern="iso_grid"');
    expect(glassHtml).toContain('cz-avatar-glass-dock');

    // Corporate Editorial Cover archetype -> headerless editorial_cover + corporate cards
    const corpBp = applyTemplatePresetToBlueprint(createDefaultBlueprint({ name: 'Exec Advisory' }), 'executive-slate').blueprint;
    expect(resolveTemplateGoogleFontsUrl(corpBp.templateId, corpBp)).toContain('DM+Serif+Display');
    const corpHtml = renderToStaticMarkup(<BlueprintSiteRenderer blueprint={corpBp} templateId={corpBp.templateId} />);
    expect(corpHtml).toContain('data-cuzmify-hero-layout="editorial_cover"');
    expect(corpHtml).toContain('data-cz-card-style="corporate"');
  });

  it('AI Blueprint Architect composes native sections, enforces WCAG contrast, and hides unwanted sections non-destructively', () => {
    const bp = createDefaultBlueprint({
      name: 'Kemi Studio',
      brandColor: '#0D9488',
      services: [
        {
          id: 's1',
          name: 'Consultation',
          price: 50000,
          priceMode: 'fixed',
          locationType: 'in_studio',
          description: '1-on-1 spatial curation',
          enabled: true,
        },
      ],
    });
    bp.faqs = [{ id: 'f1', question: 'Do you travel?', answer: 'Yes worldwide.' }];

    const detPlan = buildDeterministicArchitectPlan(
      'Give me a blurred glass profile card with no navbar and hide faq and testimonials',
      bp
    );
    expect(detPlan.design.heroLayout).toBe('avatar_glass');
    expect(detPlan.design.navStyle).toBe('none');
    expect(detPlan.sectionVisibility?.faq).toBe(false);
    expect(detPlan.sectionVisibility?.testimonials).toBe(false);

    // Deliberately pass low-contrast colors to verify WCAG safety normalizer
    const applied = applyArchitectPlanToBlueprint(
      bp,
      {
        ...detPlan,
        design: {
          ...detPlan.design,
          backgroundColor: '#0A0D14',
          textColor: '#111827', // Broken contrast on dark bg — must be auto-corrected!
          accentColor: '#FF0000',
        },
        customSections: [
          {
            title: 'Studio Highlights',
            layout: 'stats_strip',
            items: [{ label: '120+', detail: 'Projects Delivered' }],
          },
        ],
      },
      { keepBrandColor: true }
    );

    // Brand color preserved, broken dark-on-dark contrast automatically repaired
    expect(applied.blueprint.designOverrides?.accentColor).toBe('#0D9488');
    expect(applied.blueprint.designOverrides?.textColor).toBe('#F8FAFC');
    expect(applied.blueprint.templateId).toBe('noir-showcase');
    // FAQ data preserved even though hidden non-destructively!
    expect(applied.blueprint.sectionVisibility?.faq).toBe(false);
    expect(applied.blueprint.faqs).toHaveLength(1);
    expect(applied.blueprint.modules.services.items).toHaveLength(1);
    // Composable custom block added cleanly
    expect(applied.blueprint.customSections?.some((s) => s.title === 'Studio Highlights')).toBe(true);
    // Headerless AI architecture omits navbar from Page Sections & keeps it insertable in + Insert Section
    expect(applied.blueprint.sectionVisibility?.navbar).toBe(false);
    const archSections = buildCanonicalPageSections(applied.blueprint);
    expect(archSections.some((s) => s.sectionKey === 'navbar')).toBe(false);
    const navInsertDef = CANONICAL_INSERT_BLOCKS.find((b) => b.id === 'cuzmify-navbar')!;
    expect(isInsertBlockActive(navInsertDef, applied.blueprint)).toBe(false);

    // Headerless preset omits navbar from Page Sections; navbar preset restores it cleanly
    const headerlessPreset = applyTemplatePresetToBlueprint(bp, 'blush-velvet').blueprint;
    expect(buildCanonicalPageSections(headerlessPreset).some((s) => s.sectionKey === 'navbar')).toBe(false);
    expect(isInsertBlockActive(navInsertDef, headerlessPreset)).toBe(false);

    const classicPreset = applyTemplatePresetToBlueprint(headerlessPreset, 'editorial-atelier').blueprint;
    expect(buildCanonicalPageSections(classicPreset).some((s) => s.sectionKey === 'navbar')).toBe(true);
    expect(isInsertBlockActive(navInsertDef, classicPreset)).toBe(true);

    // By default, AI edits/designs do NOT clutter My Custom until explicitly saved
    expect(applied.savedCustomTemplateId).toBeUndefined();
    expect(applied.blueprint.savedCustomTemplates || []).toHaveLength(0);

    // Explicit save into the user's personal My Custom category & detected as active preset
    const explicitlySaved = applyArchitectPlanToBlueprint(
      bp,
      {
        ...detPlan,
        design: {
          ...detPlan.design,
          backgroundColor: '#0A0D14',
          textColor: '#F8FAFC',
        },
      },
      { keepBrandColor: true, saveToCustomLibrary: true }
    );
    expect(explicitlySaved.savedCustomTemplateId).toBeTruthy();
    expect(explicitlySaved.blueprint.savedCustomTemplates).toHaveLength(1);
    expect(detectActivePreset(explicitlySaved.blueprint).id).toBe(
      explicitlySaved.savedCustomTemplateId
    );

    // Switching away to another curated preset and back to their saved custom template is 100% lossless
    const switchedAway = applyTemplatePresetToBlueprint(
      explicitlySaved.blueprint,
      'editorial-atelier'
    ).blueprint;
    expect(switchedAway.savedCustomTemplates).toHaveLength(1);
    expect(switchedAway.designOverrides?.heroLayout).toBe('split');

    const restored = applySavedCustomTemplateToBlueprint(
      switchedAway,
      explicitlySaved.savedCustomTemplateId!
    );
    expect(restored).not.toBeNull();
    expect(restored!.blueprint.designOverrides?.heroLayout).toBe('avatar_glass');
    expect(restored!.blueprint.sectionVisibility?.navbar).toBe(false);
    expect(restored!.blueprint.faqs).toHaveLength(1);

    const afterDelete = deleteSavedCustomTemplateFromBlueprint(
      restored!.blueprint,
      explicitlySaved.savedCustomTemplateId!
    );
    expect(afterDelete.savedCustomTemplates).toHaveLength(0);

    // Full parity: every native AI custom block layout is also 1-tap insertable by the user
    const insertableCustomLayouts = new Set(
      CANONICAL_INSERT_BLOCKS.map((b) => b.customLayout).filter(Boolean)
    );
    for (const layout of ['cards', 'checklist', 'hours_info', 'stats_strip', 'process_steps', 'social_bar', 'split_feature', 'banner_cta', 'before_after', 'tabs', 'countdown_banner', 'media_embed', 'ticker_strip']) {
      expect(insertableCustomLayouts.has(layout as any)).toBe(true);
    }
  });

  it('resolves hero slideshow slides safely (excluding logos) and renders interactive dots when >= 2 photos exist', () => {
    const bp = createDefaultBlueprint({
      name: 'Cinema Haus',
      mediaVault: [
        { id: 'logo-1', url: 'https://example.com/logo.png', name: 'Logo', type: 'logo', source: 'upload', addedAt: '' },
        { id: 'hero-1', url: 'https://example.com/hero.webp', name: 'Hero Cover', type: 'hero', source: 'upload', addedAt: '' },
        { id: 'gal-1', url: 'https://example.com/gal1.webp', name: 'Reel 2', type: 'gallery', source: 'upload', addedAt: '' },
        { id: 'gal-2', url: 'https://example.com/gal2.webp', name: 'Reel 3', type: 'gallery', source: 'upload', addedAt: '' },
      ],
    });

    const slides = resolveHeroSlideshowAssets(bp.mediaVault);
    expect(slides.map((s) => s.id)).toEqual(['hero-1', 'gal-1', 'gal-2']);

    const { blueprint: cinemaBp } = applyTemplatePresetToBlueprint(bp, 'obsidian-cinema');
    const html = renderToStaticMarkup(
      <BlueprintSiteRenderer blueprint={cinemaBp} templateId={cinemaBp.templateId} />
    );
    expect(html).toContain('data-cuzmify-slideshow="true"');
    expect(html).toContain('Hero showcase slides');
    expect(html).toContain('https://example.com/gal2.webp');

    // Single photo falls back to normal single hero image without extra slideshow DOM
    const singleBp = {
      ...cinemaBp,
      mediaVault: [bp.mediaVault[1]],
    };
    const singleHtml = renderToStaticMarkup(
      <BlueprintSiteRenderer blueprint={singleBp} templateId={singleBp.templateId} />
    );
    expect(singleHtml).not.toContain('data-cuzmify-slideshow="true"');
  });
});
