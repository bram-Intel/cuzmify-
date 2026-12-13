import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createDefaultBlueprint, normalizePageSlug } from '@/core/blueprint-schema';
import { resolveSafeEmbedIframeUrl } from '@/components/site-renderer/blocks/CustomSectionsBlock';
import { EditorService } from '@/studio/engine/EditorService';
import { executeBlueprintMcpTool } from '@/lib/mcp/cuzmify-tools';
import { inspectRenderedSite } from '@/lib/mcp/site-inspector';
import {
  applyMobileImageReplacement,
  applyMobileTextEdit,
  resolveBeforeAfterImageTarget,
} from '@/studio/mobile-preview-edit';
import { buildCanonicalPageSections } from '@/studio/sections-catalog';
import {
  BlueprintSiteRenderer,
  resolveOrderedBodyKeys,
} from '@/components/site-renderer/BlueprintSiteRenderer';

describe('Phase 2 Canonical React Site Renderer (Slice 1)', () => {
  it('resolves ordered body section keys cleanly in O(N) without duplicates', () => {
    expect(resolveOrderedBodyKeys('noir-showcase')).toEqual([
      'hero',
      'portfolio',
      'services',
      'products',
      'custom',
      'testimonials',
      'faq',
      'booking',
    ]);
    expect(resolveOrderedBodyKeys('editorial-atelier', ['booking', 'hero', 'hero', 'unknown'])).toEqual([
      'booking',
      'hero',
      'services',
      'products',
      'portfolio',
      'custom',
      'testimonials',
      'faq',
    ]);
  });

  it('renders all 3 templates, brand logo, socials, FAQs, rich custom blocks, and slot injections cleanly via SSR', () => {
    const bp = createDefaultBlueprint({
      name: 'Maison Zuri',
      city: 'Lagos',
      country: 'Nigeria',
      instagramHandle: 'maisonzuri',
      whatsapp: '2348012345678',
      services: [
        {
          id: 'srv-1',
          name: 'Bridal Signature Glam',
          price: 150000,
          priceMode: 'fixed',
          locationType: 'on_location',
          description: 'Full bridal styling and skin prep.',
          enabled: true,
        },
      ],
      mediaVault: [
        { id: 'm-1', url: 'https://example.com/hero.jpg', name: 'Hero', type: 'hero', source: 'upload', addedAt: new Date().toISOString() },
        { id: 'm-2', url: 'https://example.com/gal1.jpg', name: 'Bride 1', type: 'gallery', source: 'upload', addedAt: new Date().toISOString() },
      ],
    });
    bp.profile.logoUrl = 'https://example.com/logo.png';
    bp.profile.socialLinks = [
      { platform: 'tiktok', url: 'https://tiktok.com/@maisonzuri', handle: '@maisonzuri' },
    ];
    bp.faqs = [
      { id: 'f1', question: 'Do you travel?', answer: 'Yes, nationwide.' },
    ];
    bp.testimonials = [
      { id: 't1', clientName: 'Chidinma', quote: 'Absolutely flawless!', roleOrEvent: 'Bride' },
    ];
    bp.customSections = [
      {
        id: 'sec-ba',
        title: 'Glam Transformation',
        layout: 'before_after',
        beforeImageUrl: 'https://example.com/before.jpg',
        afterImageUrl: 'https://example.com/after.jpg',
      },
      {
        id: 'sec-tabs',
        title: 'Studio Policies',
        layout: 'tabs',
        items: [{ label: 'Deposits', detail: '50% secures your slot.', icon: 'shield-check' }],
      },
      {
        id: 'sec-stats',
        title: 'By The Numbers',
        layout: 'stats_strip',
        items: [{ label: '300+', detail: 'Brides Styled', icon: 'award' }],
      },
    ];
    bp.templateInjections = {
      'editorial-atelier': {
        top_bar: '<div>{{icon:sparkles:14}} December slots open! <a href="{{social_url:tiktok}}">TikTok</a></div>',
      },
    };

    for (const tpl of ['editorial-atelier', 'noir-showcase', 'modern-studio'] as const) {
      const markup = renderToStaticMarkup(
        <BlueprintSiteRenderer
          blueprint={bp}
          templateId={tpl}
          siteId="site_123"
          unavailableDates={['2026-12-25']}
          enableTelemetry={false}
        />
      );

      expect(markup).toContain(`data-cuzmify-template="${tpl}"`);
      expect(markup).toContain('data-cuzmify-renderer="react-v2"');
      expect(markup).toContain('Maison Zuri');
      expect(markup).toContain('https://example.com/logo.png');
      expect(markup).toContain('Bridal Signature Glam');
      expect(markup).toContain('Glam Transformation');
      expect(markup).toContain('data-cz-compare');
      expect(markup).toContain('Studio Policies');
      expect(markup).toContain('By The Numbers');
      expect(markup).toContain('Do you travel?');
      expect(markup).toContain('Absolutely flawless!');
      expect(markup).toContain('https://tiktok.com/@maisonzuri');
    }

    const eaMarkup = renderToStaticMarkup(
      <BlueprintSiteRenderer blueprint={bp} templateId="editorial-atelier" enableTelemetry={false} />
    );
    expect(eaMarkup).toContain('data-cuzmify-slot="top_bar"');
    expect(eaMarkup).toContain('data-cz-rendered-icon="sparkles"');
    expect(eaMarkup).toContain('href="https://tiktok.com/@maisonzuri"');
  });

  it('respects sectionVisibility flags including hidden navbar and footer', () => {
    const bp = createDefaultBlueprint({ name: 'Minimal Studio', city: 'Abuja' });
    bp.sectionVisibility = { navbar: false, footer: false, booking: false };

    const markup = renderToStaticMarkup(
      <BlueprintSiteRenderer blueprint={bp} templateId="modern-studio" enableTelemetry={false} />
    );
    expect(markup).not.toContain('data-cuzmify-type="navbar"');
    expect(markup).not.toContain('data-cuzmify-type="footer"');
    expect(markup).not.toContain('id="booking"');
  });

  it('supports headless ReactBlockCanvas selection details and deselect for AI targeting', () => {
    const service = new EditorService(null, 'Maison Zuri');
    expect(service.isHeadlessMode()).toBe(true);

    const fakeEl = {
      tagName: 'H1',
      textContent: 'Luxury Bridal Artistry',
      className: 'cz-ea-serif cz-hero-title',
      outerHTML: '<h1 data-cuzmify-field="headline">Luxury Bridal Artistry</h1>',
      getAttribute: (attr: string) => (attr === 'data-cuzmify-field' ? 'headline' : null),
    } as unknown as HTMLElement;

    service.setReactSelectedElement(fakeEl);
    const details = service.getSelectedElementDetails();
    expect(details).toEqual({
      id: 'headline',
      tagName: 'h1',
      type: 'headline',
      text: 'Luxury Bridal Artistry',
      href: '',
      classes: 'cz-ea-serif cz-hero-title',
      htmlSnippet: '<h1 data-cuzmify-field="headline">Luxury Bridal Artistry</h1>',
    });
    expect(service.getSelectedElementDom()).toBe(fakeEl);

    service.deselect();
    expect(service.getSelectedElementDom()).toBeNull();
    expect(service.getSelectedElementDetails()).toBeNull();
    service.destroy();
  });

  it('renders upcoming blocked calendar dates as transparent availability chips and stays SSR-visible when animate=true', () => {
    const bp = createDefaultBlueprint({ name: 'Luxe Beauty', city: 'Lagos' });
    const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const futureKey = `${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, '0')}-${String(future.getDate()).padStart(2, '0')}`;

    const markup = renderToStaticMarkup(
      <BlueprintSiteRenderer
        blueprint={bp}
        templateId="editorial-atelier"
        unavailableDates={[futureKey]}
        enableTelemetry={false}
        animate
      />
    );

    expect(markup).toContain('Unavailable soon:');
    expect(markup).toContain('opacity:1');
    expect(markup).not.toContain('opacity:0');
  });

  it('exposes Before & After swap buttons only in studioEditable mode and replaces both images cleanly', () => {
    const bp = createDefaultBlueprint({ name: 'Glow Atelier', city: 'Lagos' });
    bp.customSections = [
      {
        id: 'sec-ba-edit',
        title: 'Makeup Transformation',
        layout: 'before_after',
        beforeImageUrl: 'https://example.com/old-before.jpg',
        afterImageUrl: 'https://example.com/old-after.jpg',
        beforeLabel: 'Raw Skin',
        afterLabel: 'Final Glam',
      },
    ];

    const liveMarkup = renderToStaticMarkup(
      <BlueprintSiteRenderer blueprint={bp} templateId="editorial-atelier" enableTelemetry={false} />
    );
    expect(liveMarkup).not.toContain('Change Raw Skin');
    expect(liveMarkup).not.toContain('Change Final Glam');

    const studioMarkup = renderToStaticMarkup(
      <BlueprintSiteRenderer
        blueprint={bp}
        templateId="editorial-atelier"
        enableTelemetry={false}
        studioEditable
      />
    );
    expect(studioMarkup).toContain('Change Raw Skin');
    expect(studioMarkup).toContain('Change Final Glam');
    expect(studioMarkup).toContain('data-cuzmify-img-role="before_after_before"');
    expect(studioMarkup).toContain('data-cuzmify-img-role="before_after_after"');

    const beforeTarget = resolveBeforeAfterImageTarget(bp, 'sec-ba-edit', 'before');
    expect(beforeTarget?.role).toBe('before_after_before');
    expect(beforeTarget?.currentSrc).toBe('https://example.com/old-before.jpg');

    const { blueprint: afterBeforeSwap } = applyMobileImageReplacement(bp, beforeTarget!, {
      id: 'mv-new-before',
      url: 'https://example.com/new-before.jpg',
      name: 'New Before',
      type: 'gallery',
      source: 'upload',
      addedAt: new Date().toISOString(),
    });
    expect(afterBeforeSwap.customSections?.[0].beforeImageUrl).toBe('https://example.com/new-before.jpg');
    expect(afterBeforeSwap.customSections?.[0].afterImageUrl).toBe('https://example.com/old-after.jpg');

    const afterTarget = resolveBeforeAfterImageTarget(afterBeforeSwap, 'sec-ba-edit', 'after');
    const { blueprint: afterBothSwaps } = applyMobileImageReplacement(afterBeforeSwap, afterTarget!, {
      id: 'mv-new-after',
      url: 'https://example.com/new-after.jpg',
      name: 'New After',
      type: 'gallery',
      source: 'upload',
      addedAt: new Date().toISOString(),
    });
    expect(afterBothSwaps.customSections?.[0].beforeImageUrl).toBe('https://example.com/new-before.jpg');
    expect(afterBothSwaps.customSections?.[0].afterImageUrl).toBe('https://example.com/new-after.jpg');
  });

  it('renders Phase 3 cinematic design tokens, ticker_strip, process_steps, floating WhatsApp, and auto-OG SEO audit', () => {
    let bp = createDefaultBlueprint({
      name: 'Nivea Cinema',
      templateId: 'noir-showcase',
      whatsapp: '2348012345678',
      mediaVault: [
        {
          id: 'mv-1',
          url: 'https://example.com/reel-poster.jpg',
          name: 'Cinema Cover',
          type: 'hero',
          source: 'upload',
          addedAt: new Date().toISOString(),
        },
      ],
    });

    // Apply cinematic design tokens via MCP
    const designRes = executeBlueprintMcpTool(
      'customize_template_design',
      {
        atmosphere: 'spotlight',
        headlineStyle: 'gradient',
        imageHoverZoom: true,
        sectionDividers: 'accent_hairline',
      },
      bp
    );
    expect(designRes.ok).toBe(true);
    bp = designRes.blueprint;

    // Enable floating WhatsApp CTA via MCP
    const waRes = executeBlueprintMcpTool(
      'configure_whatsapp',
      {
        floatingWidgetEnabled: true,
        floatingWidgetPosition: 'bottom-left',
        floatingWidgetGreeting: 'Hi Nivea, I want to book a cinematic shoot!',
      },
      bp
    );
    expect(waRes.ok).toBe(true);
    bp = waRes.blueprint;

    // Add ticker_strip & process_steps structured sections
    bp.customSections = [
      {
        id: 'sec-ticker',
        title: 'Cinema Ribbon',
        layout: 'ticker_strip',
        items: [
          { label: 'Photography', detail: '' },
          { label: 'Videography', detail: '' },
          { label: 'Visual Storytelling', detail: '' },
        ],
      },
      {
        id: 'sec-process',
        title: 'How It Works',
        layout: 'process_steps',
        items: [
          { label: 'Enquire', detail: 'Share your shoot date and concept.' },
          { label: 'Shoot', detail: 'Directed on location or in studio.' },
          { label: 'Deliver', detail: 'Color-graded stills & film delivered fast.' },
        ],
      },
    ];

    // Live site renders cinematic CSS, new blocks, and floating WhatsApp pill
    const liveHtml = renderToStaticMarkup(
      <BlueprintSiteRenderer
        blueprint={bp}
        templateId="noir-showcase"
        siteId="site_nivea"
        enableTelemetry={false}
      />
    );
    expect(liveHtml).toContain('radial-gradient');
    expect(liveHtml).toContain('-webkit-background-clip:text');
    expect(liveHtml).toContain('transform:scale(1.045)');
    expect(liveHtml).toContain('cz-ticker-strip');
    expect(liveHtml).toContain('Visual Storytelling');
    expect(liveHtml).toContain('cz-process-grid');
    expect(liveHtml).toContain('>01<');
    expect(liveHtml).toContain('>03<');
    expect(liveHtml).toContain('data-cuzmify-action="whatsapp:floating"');
    expect(liveHtml).toContain('cz-floating-wa--left');

    // Studio edit mode hides floating WhatsApp so it never collides with Studio chrome
    const editHtml = renderToStaticMarkup(
      <BlueprintSiteRenderer
        blueprint={bp}
        templateId="noir-showcase"
        siteId="site_nivea"
        enableTelemetry={false}
        studioEditable
      />
    );
    expect(editHtml).not.toContain('data-cuzmify-action="whatsapp:floating"');

    // Auto OG preview card recognition even when vault photo is relative/data URL
    const localImgBp = createDefaultBlueprint({ name: 'Local Vault Studio' });
    localImgBp.mediaVault = [
      {
        id: 'mv-local',
        url: '/api/media/local-hero.jpg',
        name: 'Local Hero',
        type: 'hero',
        source: 'upload',
        addedAt: new Date().toISOString(),
      },
    ];
    const audit = inspectRenderedSite(localImgBp, { id: 'site_auto_og', subdomain: 'localstudio' });
    expect(audit.seoAudit.hasOgImage).toBe(true);
    expect(audit.seoAudit.ogImageMode).toBe('auto_preview_card');
    expect(audit.seoAudit.autoPreviewUrl).toBe('/api/sites/site_auto_og/preview-image');

    // configure_seo supports ogPhotoNumber from Media Vault
    const seoRes = executeBlueprintMcpTool('configure_seo', { ogPhotoNumber: 1 }, bp);
    expect(seoRes.ok).toBe(true);
    expect(seoRes.blueprint.seo?.ogImageUrl).toBe('https://example.com/reel-poster.jpg');
  });

  it('supports Phase 4 multi-page websites, universal LEGO blocks (split_feature, media_embed, upgraded cards), and custom booking form fields', () => {
    // 1. Slug safety & reserved route guard
    expect(normalizePageSlug(' About Us! ')).toBe('about-us');
    expect(normalizePageSlug('api')).toBe('');
    expect(normalizePageSlug('studio')).toBe('');

    // 2. Strict allowlist embed sanitization
    expect(resolveSafeEmbedIframeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'
    );
    expect(resolveSafeEmbedIframeUrl('https://vimeo.com/123456789')).toBe(
      'https://player.vimeo.com/video/123456789'
    );
    expect(resolveSafeEmbedIframeUrl('https://evil.example.com/phish')).toBeNull();

    // 3. Create /about sub-page via MCP upsert_page
    let bp = createDefaultBlueprint({ name: 'Nivea Cinema', city: 'Lagos' });
    const pageRes = executeBlueprintMcpTool(
      'upsert_page',
      {
        slug: 'about',
        title: 'About Nivea Cinema',
        navLabel: 'About',
        eyebrow: 'The Studio',
        subtitle: 'Storytelling crafted frame by frame.',
        includeBookingForm: true,
        sections: [
          {
            layout: 'split_feature',
            title: 'Our Philosophy',
            body: 'Every frame is composed with cinema lighting.',
            imageUrl: 'https://example.com/founder.jpg',
            mediaSide: 'right',
            ctaText: 'Book Now',
          },
          {
            layout: 'media_embed',
            title: '2026 Showreel',
            embedUrl: 'https://youtu.be/dQw4w9WgXcQ',
          },
          {
            layout: 'cards',
            title: 'Meet The Crew',
            itemsJson: JSON.stringify([
              {
                label: 'Ada',
                detail: 'Lead Director',
                tag: 'FOUNDER',
                price: 'Lagos',
                imageUrl: 'https://example.com/ada.jpg',
                url: 'https://instagram.com/ada',
              },
            ]),
          },
        ],
      },
      bp
    );
    expect(pageRes.ok).toBe(true);
    bp = pageRes.blueprint;
    expect(bp.pages).toHaveLength(1);

    // 4. Add a section directly onto /about via upsert_custom_section(pageSlug="about")
    const subSecRes = executeBlueprintMcpTool(
      'upsert_custom_section',
      {
        pageSlug: 'about',
        layout: 'stats_strip',
        title: 'Studio Numbers',
        items: [{ label: '200+', detail: 'Films Shot', icon: 'award' }],
      },
      bp
    );
    expect(subSecRes.ok).toBe(true);
    bp = subSecRes.blueprint;
    expect(bp.pages?.[0].sections).toHaveLength(4);

    // 5. Configure custom booking form fields (dropdown + text)
    const formRes = executeBlueprintMcpTool(
      'configure_booking_form',
      {
        fields: [
          {
            name: 'shoot_budget',
            label: 'Estimated Budget',
            type: 'select',
            optionsCsv: 'Under ₦200k, ₦200k–₦500k, ₦500k+',
            required: 'true',
          },
          {
            name: 'venue',
            label: 'Shoot Location',
            type: 'text',
            placeholder: 'Lekki / VI / Studio',
          },
        ],
      },
      bp
    );
    expect(formRes.ok).toBe(true);
    bp = formRes.blueprint;

    // 6. Render /about sub-page via BlueprintSiteRenderer
    const aboutHtml = renderToStaticMarkup(
      <BlueprintSiteRenderer
        blueprint={bp}
        templateId="noir-showcase"
        basePath="/s/nivea"
        activePageSlug="about"
        enableTelemetry={false}
      />
    );
    expect(aboutHtml).toContain('href="/s/nivea/about"');
    expect(aboutHtml).toContain('About Nivea Cinema');
    expect(aboutHtml).toContain('cz-split-grid--media-right');
    expect(aboutHtml).toContain('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(aboutHtml).toContain('https://example.com/ada.jpg');
    expect(aboutHtml).toContain('FOUNDER');
    expect(aboutHtml).toContain('Studio Numbers');
    expect(aboutHtml).toContain('Estimated Budget');
    expect(aboutHtml).toContain('₦200k–₦500k');

    // 7. Delete sub-page cleanly via MCP delete_page
    const delRes = executeBlueprintMcpTool('delete_page', { slug: 'about' }, bp);
    expect(delRes.ok).toBe(true);
    expect(delRes.blueprint.pages).toHaveLength(0);
  });

  it('supports universal sub-page image swap, opt-in floating WhatsApp, and 3 responsive Navbar variants', () => {
    // 1. Default blueprint does NOT show floating WhatsApp unless explicitly enabled
    const freshBp = createDefaultBlueprint({ name: 'Nivea', whatsapp: '2348012345678' });
    expect(freshBp.modules.whatsapp.floatingWidgetEnabled).toBe(false);
    // Even legacy blueprints with floatingWidgetEnabled=true but floatingWidgetConfigured unset stay clean
    freshBp.modules.whatsapp.floatingWidgetEnabled = true;
    const legacyHtml = renderToStaticMarkup(
      <BlueprintSiteRenderer blueprint={freshBp} templateId="noir-showcase" enableTelemetry={false} />
    );
    expect(legacyHtml).not.toContain('data-cuzmify-action="whatsapp:floating"');

    // 2. Universal image swapping on About sub-page (split_feature + card + subpage_hero)
    freshBp.pages = [
      {
        id: 'pg-about',
        slug: 'about',
        title: 'about',
        navLabel: 'about',
        showInNav: true,
        heroImageUrl: 'https://example.com/old-header.jpg',
        sections: [
          {
            id: 'sec-about-story',
            title: 'Our Story',
            layout: 'split_feature',
            imageUrl: 'https://example.com/old-story.jpg',
          },
          {
            id: 'sec-about-team',
            title: 'Crew',
            layout: 'cards',
            items: [{ label: 'Lead', detail: 'Director', imageUrl: 'https://example.com/old-card.jpg' }],
          },
        ],
      },
    ];

    const newAsset = {
      id: 'mv-swap-1',
      url: 'https://example.com/new-photo.jpg',
      name: 'New Photo',
      type: 'gallery' as const,
      source: 'upload' as const,
      addedAt: new Date().toISOString(),
    };

    const swappedHero = applyMobileImageReplacement(
      freshBp,
      { role: 'subpage_hero', pageSlug: 'about', label: 'About Header', currentSrc: 'https://example.com/old-header.jpg' },
      newAsset
    ).blueprint;
    expect(swappedHero.pages?.[0].heroImageUrl).toBe('https://example.com/new-photo.jpg');

    const swappedSplit = applyMobileImageReplacement(
      swappedHero,
      {
        role: 'custom_section_media',
        pageSlug: 'about',
        customSectionId: 'sec-about-story',
        label: 'Story Media',
        currentSrc: 'https://example.com/old-story.jpg',
      },
      newAsset
    ).blueprint;
    expect(swappedSplit.pages?.[0].sections[0].imageUrl).toBe('https://example.com/new-photo.jpg');

    const swappedCard = applyMobileImageReplacement(
      swappedSplit,
      {
        role: 'custom_card_image',
        pageSlug: 'about',
        customSectionId: 'sec-about-team',
        itemIndex: 0,
        label: 'Lead Photo',
        currentSrc: 'https://example.com/old-card.jpg',
      },
      newAsset
    ).blueprint;
    expect(swappedCard.pages?.[0].sections[1].items?.[0].imageUrl).toBe('https://example.com/new-photo.jpg');

    // 3. All 3 responsive Navbar styles render cleanly with Title Case nav labels & mobile drawer button
    for (const style of ['classic', 'centered', 'floating_pill'] as const) {
      const styledBp = executeBlueprintMcpTool(
        'customize_template_design',
        { navStyle: style },
        { ...swappedCard, templateId: 'noir-showcase' }
      ).blueprint;
      const html = renderToStaticMarkup(
        <BlueprintSiteRenderer blueprint={styledBp} templateId="noir-showcase" enableTelemetry={false} />
      );
      expect(html).toContain(`data-cuzmify-nav-style="${style}"`);
      expect(html).toContain('>About<');
      expect(html).toContain('cz-nav-menu-btn');
    }
  });

  it('renders Organic Flow & Living Cinema engine: 4 hero architectures, SVG section transitions, Bento/Staggered galleries, glass cards, and ambient orbs', () => {
    let bp = createDefaultBlueprint({
      name: 'Nivea Cinema',
      templateId: 'noir-showcase',
      mediaVault: [
        { id: 'h1', url: 'https://example.com/hero.jpg', name: 'Hero Frame', type: 'hero', source: 'upload', addedAt: '' },
        { id: 'g1', url: 'https://example.com/g1.jpg', name: 'Frame 1', type: 'gallery', source: 'upload', addedAt: '' },
        { id: 'g2', url: 'https://example.com/g2.jpg', name: 'Frame 2', type: 'gallery', source: 'upload', addedAt: '' },
        { id: 'g3', url: 'https://example.com/g3.jpg', name: 'Frame 3', type: 'gallery', source: 'upload', addedAt: '' },
      ],
    });
    bp.modules.services.items = [
      {
        id: 'srv-1',
        name: 'Signature Session',
        price: 25000,
        priceMode: 'fixed',
        locationType: 'flexible',
        description: 'Tailored cinema portrait shoot.',
        enabled: true,
      },
    ];

    const res = executeBlueprintMcpTool(
      'customize_template_design',
      {
        heroLayout: 'full_bleed',
        sectionTransition: 'wave',
        galleryLayout: 'bento',
        cardStyle: 'glass',
        motionPreset: 'cinematic',
        navStyle: 'floating_pill',
      },
      bp
    );
    expect(res.ok).toBe(true);
    bp = res.blueprint;

    const html = renderToStaticMarkup(
      <BlueprintSiteRenderer blueprint={bp} templateId="noir-showcase" enableTelemetry={false} />
    );

    expect(html).toContain('data-cuzmify-hero-layout="full_bleed"');
    expect(html).toContain('cz-hero-cinema-media');
    expect(html).toContain('Scroll to explore');
    expect(html).toContain('data-cz-flow="wave"');
    expect(html).toContain('cz-flow-bridge');
    expect(html).toContain('cz-flow-band');
    expect(html).toContain('cz-gallery--bento');
    expect(html).toContain('data-cz-card-style="glass"');
    expect(html).toContain('data-cz-motion="cinematic"');
    expect(html).toContain('cz-ambient-stage');

    // Also verify centered & asymmetric hero architectures + curve & glow_blend transitions
    const centeredBp = executeBlueprintMcpTool(
      'customize_template_design',
      { heroLayout: 'centered', sectionTransition: 'curve', galleryLayout: 'staggered' },
      bp
    ).blueprint;
    const centeredHtml = renderToStaticMarkup(
      <BlueprintSiteRenderer blueprint={centeredBp} templateId="noir-showcase" enableTelemetry={false} />
    );
    expect(centeredHtml).toContain('data-cuzmify-hero-layout="centered"');
    expect(centeredHtml).toContain('cz-hero-centered-frame');
    expect(centeredHtml).toContain('cz-gallery--staggered');

    const asymBp = executeBlueprintMcpTool(
      'customize_template_design',
      { heroLayout: 'asymmetric', sectionTransition: 'glow_blend', galleryLayout: 'filmstrip' },
      bp
    ).blueprint;
    const asymHtml = renderToStaticMarkup(
      <BlueprintSiteRenderer blueprint={asymBp} templateId="noir-showcase" enableTelemetry={false} />
    );
    expect(asymHtml).toContain('data-cuzmify-hero-layout="asymmetric"');
    expect(asymHtml).toContain('cz-flow-glow-seam');
    expect(asymHtml).toContain('cz-gallery--filmstrip');
  });

  it('renders Bespoke AI Layout Mode with live engine bindings, scoped CSS, composable layer badges, inline text edit, and safe 1-click revert/deletion', () => {
    let bp = createDefaultBlueprint({
      name: 'Nivea Cinema',
      templateId: 'noir-showcase',
      whatsapp: '2348012345678',
      mediaVault: [
        { id: 'h1', url: 'https://example.com/hero.jpg', name: 'Hero Frame', type: 'hero', source: 'upload', addedAt: '' },
        { id: 'g2', url: 'https://example.com/g2.jpg', name: 'Second Frame', type: 'gallery', source: 'upload', addedAt: '' },
      ],
    });
    bp.modules.services.items = [
      {
        id: 'srv-1',
        name: 'Cinema Film Session',
        price: 75000,
        priceMode: 'fixed',
        locationType: 'flexible',
        description: 'Full editorial film production.',
        enabled: true,
      },
    ];

    // 1. Compose a Bespoke Hero via MCP (including XSS script tag to verify stripping)
    const heroRes = executeBlueprintMcpTool(
      'compose_bespoke_section',
      {
        placement: 'hero',
        title: 'Vogue Editorial Hero',
        html: '<div class="vg-hero"><h1>{{business_name}} — Cinema</h1><div class="vg-frame">{{hero_media}}</div>{{whatsapp_cta:Reserve Shoot}}<script>alert(1)</script></div>',
        css: '.vg-hero { padding: 90px 24px; } .vg-frame { clip-path: inset(0 round 32px); }',
      },
      bp
    );
    expect(heroRes.ok).toBe(true);
    bp = heroRes.blueprint;

    // 2. Compose a Bespoke Body Section embedding live photo + live Services & Booking engines
    const bodyRes = executeBlueprintMcpTool(
      'compose_bespoke_section',
      {
        placement: 'body',
        title: 'Brutalist Poster Showcase',
        fullBleed: true,
        html: '<div class="brut-grid"><h2>Raw Cinema Frames</h2><div class="brut-img">{{photo:2}}</div>{{services_engine}}{{booking_form}}</div>',
        css: '.brut-grid { background: #09090B; padding: 64px 20px; }',
      },
      bp
    );
    expect(bodyRes.ok).toBe(true);
    bp = bodyRes.blueprint;
    const bespokeSectionId = (bodyRes.data as any).section.id as string;

    // 3. Verify SSR output: live bindings expanded, CSS strictly scoped, scripts stripped, real engines mounted
    const html = renderToStaticMarkup(
      <BlueprintSiteRenderer blueprint={bp} templateId="noir-showcase" enableTelemetry={false} />
    );
    expect(html).toContain('data-cuzmify-bespoke-hero="true"');
    expect(html).toContain('Nivea Cinema — Cinema');
    expect(html).toContain('https://example.com/hero.jpg');
    expect(html).toContain('data-cuzmify-img-role="hero"');
    expect(html).toContain('Reserve Shoot');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('[data-cuzmify-template="noir-showcase"] #hero .vg-hero');
    expect(html).toContain(`[data-cuzmify-template="noir-showcase"] #${bespokeSectionId} .brut-grid`);
    expect(html).toContain('https://example.com/g2.jpg');
    expect(html).toContain('Cinema Film Session');
    expect(html).toContain('cz-bespoke-embedded-engine');

    // 4. Verify Composable Section Layer shows both Bespoke Hero and Bespoke Body section with "Bespoke" badges
    const flow = buildCanonicalPageSections(bp);
    const heroLayer = flow.find((s) => s.sectionKey === 'hero');
    const bodyLayer = flow.find((s) => s.customSectionId === bespokeSectionId);
    expect(heroLayer?.badge).toBe('Bespoke');
    expect(heroLayer?.label).toBe('Vogue Editorial Hero');
    expect(bodyLayer?.badge).toBe('Bespoke');
    expect(bodyLayer?.label).toBe('Brutalist Poster Showcase');
    expect(bodyLayer?.reorderable).toBe(true);

    // 5. Inline text editing works inside both Bespoke Hero and Bespoke Body section
    const heroEdit = applyMobileTextEdit(
      bp,
      {
        kind: 'bespoke_hero',
        originalText: 'Nivea Cinema — Cinema',
        occurrenceIndex: 0,
        label: 'Vogue Editorial Hero Text',
        value: 'Nivea Cinema — Cinema',
        multiline: false,
      },
      'Nivea — Motion Pictures'
    );
    expect(heroEdit.blueprint.bespokeHero?.html).toContain('Nivea — Motion Pictures');

    const bodyEdit = applyMobileTextEdit(
      heroEdit.blueprint,
      {
        kind: 'custom_section',
        sectionId: bespokeSectionId,
        part: 'html_text',
        originalText: 'Raw Cinema Frames',
        occurrenceIndex: 0,
        label: 'Brutalist Poster Showcase Text',
        value: 'Raw Cinema Frames',
        multiline: false,
      },
      'Curated Motion Frames'
    );
    expect(bodyEdit.blueprint.customSections?.find((s) => s.id === bespokeSectionId)?.html).toContain(
      'Curated Motion Frames'
    );

    // 6. Safe 1-click revert of Bespoke Hero + deletion of Bespoke Body section
    const reverted = executeBlueprintMcpTool(
      'compose_bespoke_section',
      { placement: 'hero', remove: true },
      bodyEdit.blueprint
    );
    expect(reverted.ok).toBe(true);
    expect(reverted.blueprint.bespokeHero).toBeUndefined();

    const deletedBody = executeBlueprintMcpTool(
      'compose_bespoke_section',
      { placement: 'body', id: bespokeSectionId, remove: true },
      reverted.blueprint
    );
    expect(deletedBody.ok).toBe(true);
    expect(deletedBody.blueprint.customSections?.some((s) => s.id === bespokeSectionId)).toBe(false);
  });

  it('uses CSS Container Queries (@container cz-site) and cqw units so Desktop Studio mobile preview matches real phones', () => {
    const bp = createDefaultBlueprint({
      name: 'Matamat Beauty Atelier',
      nicheId: 'beauty_salon',
      whatsapp: '2348012345678',
    });
    bp.templateDesignOverrides = {
      'editorial-atelier': {
        heroLayout: 'split',
        fontScale: 'large',
        customCss:
          '@media (min-width: 768px) { .custom-card { padding: 32px; } } @media (prefers-reduced-motion: reduce) { .custom-card { transition: none; } }',
        responsive: {
          mobile: { galleryColumns: 2 },
          desktop: { galleryColumns: 3 },
        },
      },
    };

    const html = renderToStaticMarkup(
      <BlueprintSiteRenderer blueprint={bp} templateId="editorial-atelier" enableTelemetry={false} />
    );

    // Root establishes inline-size container `cz-site`
    expect(html).toContain('container-type:inline-size');
    expect(html).toContain('container-name:cz-site');

    // Template grids, split hero base, and responsive breakpoints use @container cz-site
    expect(html).toContain('@container cz-site (min-width:768px)');
    expect(html).toContain('@container cz-site (max-width:767px)');
    expect(html).toContain('@container cz-site (min-width:1024px)');

    // Fluid typography uses container-width cqw units instead of viewport vw
    expect(html).toContain('clamp(2.25rem,5.2cqw,3.8rem)');
    expect(html).toContain('clamp(2.5rem,6cqw,4.3rem)');
    expect(html).not.toMatch(/\dvw\b/);

    // Width-based customCss @media rules convert to @container cz-site while preserving prefers-reduced-motion
    expect(html).toContain('@container cz-site (min-width: 768px){[data-cuzmify-template="editorial-atelier"] .custom-card');
    expect(html).toContain('@media (prefers-reduced-motion: reduce){[data-cuzmify-template="editorial-atelier"] .custom-card');
  });

  it('respects per-section display modes & item limits across gallery, services, products, testimonials, FAQ, and countdown timer', () => {
    const bp = createDefaultBlueprint({
      name: 'Studio Lumiere',
      nicheId: 'photography',
      whatsapp: '2348012345678',
      services: [
        { id: 's1', name: 'Package One', price: 25000, priceMode: 'fixed', locationType: 'in_studio', description: 'First', enabled: true },
        { id: 's2', name: 'Package Two', price: 45000, priceMode: 'fixed', locationType: 'in_studio', description: 'Second', enabled: true },
        { id: 's3', name: 'Package Three', price: 75000, priceMode: 'fixed', locationType: 'in_studio', description: 'Third', enabled: true },
      ],
    });
    bp.mediaVault = [
      { id: 'm0', url: 'https://example.com/hero.jpg', name: 'Hero', type: 'hero', source: 'upload', addedAt: '' },
      { id: 'm1', url: 'https://example.com/g1.jpg', name: 'Frame 1', type: 'gallery', source: 'upload', addedAt: '' },
      { id: 'm2', url: 'https://example.com/g2.jpg', name: 'Frame 2', type: 'gallery', source: 'upload', addedAt: '' },
      { id: 'm3', url: 'https://example.com/g3.jpg', name: 'Frame 3', type: 'gallery', source: 'upload', addedAt: '' },
      { id: 'm4', url: 'https://example.com/g4.jpg', name: 'Frame 4', type: 'gallery', source: 'upload', addedAt: '' },
    ];
    bp.modules.products.items = [
      { id: 'p1', name: 'Print A', price: 15000, description: 'Fine art print', inStock: true, enabled: true },
      { id: 'p2', name: 'Print B', price: 25000, description: 'Canvas print', inStock: true, enabled: true },
      { id: 'p3', name: 'Print C', price: 35000, description: 'Framed print', inStock: true, enabled: true },
    ];
    bp.testimonials = [
      { id: 't1', clientName: 'Ada', quote: 'Amazing work!' },
      { id: 't2', clientName: 'Bola', quote: 'Loved every frame!' },
      { id: 't3', clientName: 'Chidi', quote: 'Super fast delivery!' },
    ];
    bp.faqs = [
      { id: 'f1', question: 'Q1?', answer: 'A1' },
      { id: 'f2', question: 'Q2?', answer: 'A2' },
      { id: 'f3', question: 'Q3?', answer: 'A3' },
    ];
    bp.customSections = [
      {
        id: 'sec-timer',
        layout: 'countdown_banner',
        title: 'Holiday Booking Window',
        countdownTargetIso: '2027-01-01T18:00:00.000Z',
        countdownExpiredText: 'Holiday slots filled!',
        ctaText: 'Claim Slot',
      },
    ];
    bp.templateDesignOverrides = {
      'noir-showcase': {
        galleryLayout: 'list',
        galleryLimit: 2,
        galleryAspect: '16/9',
        gallerySize: 'compact',
        servicesLimit: 2,
        servicesSize: 'compact',
        productsLayout: 'list',
        productsLimit: 1,
        productsSize: 'compact',
        testimonialsLimit: 2,
        testimonialsSize: 'compact',
        faqLimit: 1,
        faqSize: 'compact',
        bookingSize: 'compact',
      },
    };

    const html = renderToStaticMarkup(
      <BlueprintSiteRenderer blueprint={bp} templateId="noir-showcase" enableTelemetry={false} />
    );

    // Gallery list layout + limit of 2 + compact size scale
    expect(html).toContain('cz-gallery--list');
    expect(html).toContain('data-cuzmify-gallery-layout="list"');
    expect(html).toContain('data-cuzmify-type="gallery" data-cz-size="compact"');
    expect(html).toContain('data-cuzmify-type="services" data-cz-size="compact"');
    expect(html).toContain('data-cuzmify-type="booking" data-cz-size="compact"');
    expect(html).toContain('Frame 1');
    expect(html).toContain('Frame 2');
    expect(html).not.toContain('Frame 3');

    // Services section limit of 2 (while Booking dropdown keeps all bookable packages)
    const servicesSectionHtml = html.match(/<section id="services"[\s\S]*?<\/section>/)?.[0] || '';
    expect(servicesSectionHtml).toContain('Package One');
    expect(servicesSectionHtml).toContain('Package Two');
    expect(servicesSectionHtml).not.toContain('Package Three');

    // Products list layout + limit of 1
    expect(html).toContain('data-cuzmify-products-layout="list"');
    expect(html).toContain('Print A');
    expect(html).not.toContain('Print B');

    // Testimonials limit of 2
    expect(html).toContain('Ada');
    expect(html).toContain('Bola');
    expect(html).not.toContain('Chidi');

    // FAQ limit of 1
    expect(html).toContain('Q1?');
    expect(html).not.toContain('Q2?');

    // Countdown target ISO + custom expired text rendered live
    expect(html).toContain('data-cz-countdown="2027-01-01T18:00:00.000Z"');
    expect(html).toContain('data-expired-text="Holiday slots filled!"');
  });

  it('automatically wraps custom footer slot HTML in the active template container when it lacks container classes', () => {
    const bp = createDefaultBlueprint({
      name: 'Matamat',
      nicheId: 'beauty_salon',
      whatsapp: '2348012345678',
    });
    bp.templateInjections = {
      'noir-showcase': {
        footer: '<div style="padding:36px 0;"><strong>MATAMAT</strong><p>Lagos, Nigeria</p></div>',
      },
    };

    const html = renderToStaticMarkup(
      <BlueprintSiteRenderer blueprint={bp} templateId="noir-showcase" enableTelemetry={false} />
    );

    const footerHtml = html.match(/<footer[\s\S]*?<\/footer>/)?.[0] || '';
    expect(footerHtml).toContain('class="cz-nr-container"');
    expect(footerHtml).toContain('MATAMAT');
  });
});
