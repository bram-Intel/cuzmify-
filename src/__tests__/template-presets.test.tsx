import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDefaultBlueprint } from '@/core/blueprint-schema';
import { resolveTemplateGoogleFontsUrl } from '@/core/template-engines';
import { resolveHeroSlideshowAssets } from '@/core/media-utils';
import {
  TEMPLATE_PRESETS,
  applyTemplatePresetToBlueprint,
  detectActivePreset,
  getNicheRecommendedPresets,
  resolveTemplatePreset,
} from '@/core/template-presets';
import { BlueprintSiteRenderer } from '@/components/site-renderer/BlueprintSiteRenderer';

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
    expect(lightSwitch.blueprint.designOverrides?.heroLayout).toBe('centered');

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

    // Artistic archetype -> poster hero + brutalist cards + dot_matrix + Syne font
    const artBp = applyTemplatePresetToBlueprint(createDefaultBlueprint({ name: 'Studio Art' }), 'artistic-studio').blueprint;
    expect(resolveTemplateGoogleFontsUrl(artBp.templateId, artBp)).toContain('Syne');
    const artHtml = renderToStaticMarkup(<BlueprintSiteRenderer blueprint={artBp} templateId={artBp.templateId} />);
    expect(artHtml).toContain('data-cuzmify-hero-layout="poster"');
    expect(artHtml).toContain('data-cz-card-style="brutalist"');
    expect(artHtml).toContain('data-cz-pattern="dot_matrix"');

    // Simplistic / Corporate archetypes -> minimal_card hero + corporate cards
    const corpBp = applyTemplatePresetToBlueprint(createDefaultBlueprint({ name: 'Exec Advisory' }), 'executive-slate').blueprint;
    expect(resolveTemplateGoogleFontsUrl(corpBp.templateId, corpBp)).toContain('DM+Serif+Display');
    const corpHtml = renderToStaticMarkup(<BlueprintSiteRenderer blueprint={corpBp} templateId={corpBp.templateId} />);
    expect(corpHtml).toContain('data-cuzmify-hero-layout="minimal_card"');
    expect(corpHtml).toContain('data-cz-card-style="corporate"');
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
