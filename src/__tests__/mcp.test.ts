import { describe, expect, it } from 'vitest';
import { createDefaultBlueprint } from '@/core/blueprint-schema';
import { renderTemplateEngine } from '@/core/template-engines';
import { FREE_PLAN_SERVICE_LIMIT } from '@/lib/billing-constants';
import {
  CUZMIFY_MCP_TOOLS,
  executeBlueprintMcpTool,
  toGeminiFunctionDeclarations,
  validateMcpToolArguments,
} from '@/lib/mcp/cuzmify-tools';
import {
  extractExplicitMcpToken,
  generateUserMcpToken,
  isAllowedMcpOrigin,
  verifyUserMcpToken,
} from '@/lib/mcp/mcp-auth';
import {
  inferClientDisplayName,
  issueMcpOAuthAccessToken,
  issueMcpOAuthCode,
  issueMcpOAuthRefreshToken,
  registerDynamicMcpClient,
  verifyAndConsumeMcpOAuthCode,
  verifyMcpOAuthRefreshToken,
  verifyPkceS256,
  verifyRegisteredMcpClient,
} from '@/lib/mcp/mcp-oauth';
import { createHash } from 'crypto';
import { buildPublicSiteJsonLd, buildPublicSiteMetadata } from '@/lib/seo-metadata';
import {
  getAssetPosterUrl,
  getAssetRenderSource,
  isVideoMediaUrl,
  resolveAssetMediaKind,
} from '@/core/media-utils';
import { BlueprintManager } from '@/studio/engine/BlueprintManager';

describe('Cuzmify MCP Tool Registry & Execution', () => {
  it('exposes full autonomous MCP schemas and Gemini function declarations including publish & enquiries', () => {
    expect(CUZMIFY_MCP_TOOLS.length).toBeGreaterThanOrEqual(16);
    const decls = toGeminiFunctionDeclarations(true);
    expect(decls.some((d) => d.name === 'upsert_service_package')).toBe(true);
    expect(decls.some((d) => d.name === 'customize_template_copy')).toBe(true);
    expect(decls.some((d) => d.name === 'customize_template_design')).toBe(true);
    expect(decls.some((d) => d.name === 'toggle_section_visibility')).toBe(true);
    expect(decls.some((d) => d.name === 'publish_site')).toBe(true);
    expect(decls.some((d) => d.name === 'list_enquiries')).toBe(true);
  });

  it('adds and updates services without inventing prices and respects free tier limits', () => {
    let bp = createDefaultBlueprint({ name: 'Tolu Artistry', currency: 'NGN', nicheId: 'beauty_makeup' });

    // Quote service (no price)
    const r1 = executeBlueprintMcpTool(
      'upsert_service_package',
      { name: 'Destination Bridal Quote', price: 0, priceMode: 'quote' },
      bp,
      { plan: 'free' }
    );
    expect(r1.ok).toBe(true);
    expect(r1.blueprint.modules.services.items[0].priceMode).toBe('quote');
    bp = r1.blueprint;

    // Fill up to FREE_PLAN_SERVICE_LIMIT
    for (let i = 2; i <= FREE_PLAN_SERVICE_LIMIT; i++) {
      const res = executeBlueprintMcpTool(
        'upsert_service_package',
        { name: `Package ${i}`, price: 25000 * i, priceMode: 'starting_at' },
        bp,
        { plan: 'free' }
      );
      expect(res.ok).toBe(true);
      bp = res.blueprint;
    }

    // Exceeding free tier fails cleanly on free plan, succeeds on pro
    const blocked = executeBlueprintMcpTool(
      'upsert_service_package',
      { name: 'VIP Package 5', price: 150000 },
      bp,
      { plan: 'free' }
    );
    expect(blocked.ok).toBe(false);

    const allowedPro = executeBlueprintMcpTool(
      'upsert_service_package',
      { name: 'VIP Package 5', price: 150000 },
      bp,
      { plan: 'pro' }
    );
    expect(allowedPro.ok).toBe(true);
  });

  it('switches template styles losslessly while keeping services and promotes hero photo', () => {
    let bp = createDefaultBlueprint({
      name: 'Kemi Events',
      currency: 'NGN',
      mediaVault: [
        { id: 'img-1', url: 'https://example.com/1.webp', name: 'Shot 1', type: 'hero', source: 'upload', addedAt: '' },
        { id: 'img-2', url: 'https://example.com/2.webp', name: 'Shot 2', type: 'gallery', source: 'upload', addedAt: '' },
      ],
    });
    bp = executeBlueprintMcpTool('upsert_service_package', { name: 'Full Decor', price: 450000 }, bp).blueprint;

    const switched = executeBlueprintMcpTool('switch_template_style', { templateId: 'noir-showcase' }, bp);
    expect(switched.ok).toBe(true);
    expect(switched.blueprint.templateId).toBe('noir-showcase');
    expect(switched.blueprint.modules.services.items).toHaveLength(1);

    const promoted = executeBlueprintMcpTool('promote_media_to_hero', { photoNumber: 2 }, switched.blueprint);
    expect(promoted.ok).toBe(true);
    expect(promoted.blueprint.mediaVault[0].id).toBe('img-2');
    expect(promoted.blueprint.mediaVault[0].type).toBe('hero');
  });

  it('customizes template copy, design tokens, section visibility, testimonials, and FAQs cleanly across engines', () => {
    let bp = createDefaultBlueprint({
      name: 'Zainab Atelier',
      templateId: 'editorial-atelier',
      mediaVault: [
        { id: 'img-1', url: 'https://example.com/hero.webp', name: 'Hero', type: 'hero', source: 'upload', addedAt: '' },
        { id: 'img-2', url: 'https://example.com/work.webp', name: 'Work', type: 'gallery', source: 'upload', addedAt: '' },
      ],
    });

    bp = executeBlueprintMcpTool(
      'upsert_service_package',
      { name: 'Soft Bridal Glam', price: 85000, priceMode: 'fixed' },
      bp
    ).blueprint;
    bp = executeBlueprintMcpTool(
      'customize_template_copy',
      { primaryCta: 'Reserve Your Slot', servicesHeading: 'Curated Rate Card' },
      bp
    ).blueprint;
    bp = executeBlueprintMcpTool(
      'customize_template_design',
      {
        accentColor: '#D97706',
        buttonRadius: 'sharp',
        fontMood: 'bold_display',
        pagePaddingX: 'spacious',
        sectionSpacing: 'compact',
        heroImageAspect: 'square',
        heroImageMaxHeight: 340,
        heroImageShape: 'rounded',
        heroImageFit: 'contain',
        galleryColumns: 2,
      },
      bp
    ).blueprint;
    bp = executeBlueprintMcpTool(
      'upsert_testimonial',
      { clientName: 'Amaka O.', quote: 'Flawless bridal morning glam!', roleOrEvent: 'Lagos Wedding' },
      bp
    ).blueprint;
    bp = executeBlueprintMcpTool(
      'upsert_faq',
      { question: 'Do you travel outside Lagos?', answer: 'Yes, worldwide bridal travel is available.' },
      bp
    ).blueprint;
    bp = executeBlueprintMcpTool(
      'toggle_section_visibility',
      { section: 'portfolio', visible: false },
      bp
    ).blueprint;

    const rendered = renderTemplateEngine('editorial-atelier', bp);
    expect(rendered.fullHtml).toContain('Reserve Your Slot');
    expect(rendered.fullHtml).toContain('Curated Rate Card');
    expect(rendered.css).toContain('--cz-accent:#D97706');
    expect(rendered.css).toContain('border-radius:4px');
    expect(rendered.css).toContain('padding-left:32px');
    expect(rendered.css).toContain('padding-top:32px');
    expect(rendered.css).toContain('max-height:340px');
    expect(rendered.css).toContain('object-fit:contain');
    expect(rendered.css).toContain('grid-template-columns:repeat(2,1fr)');
    expect(rendered.css).not.toContain('padding:40px 0 56px');
    expect(rendered.fullHtml).toContain('cz-hero-media');
    expect(rendered.fullHtml).toContain('Flawless bridal morning glam!');
    expect(rendered.fullHtml).toContain('Do you travel outside Lagos?');
    expect(rendered.fullHtml).not.toContain('id="portfolio"');
  });

  it('isolates designOverrides per template and preserves custom tweaks when switching or resetting', () => {
    let bp = createDefaultBlueprint({ name: 'Brandy Queen', templateId: 'editorial-atelier' });

    bp = executeBlueprintMcpTool(
      'customize_template_design',
      { accentColor: '#9A6B4C', heroImageMaxHeight: 280, heroImageFit: 'contain' },
      bp
    ).blueprint;

    // Switching to modern-studio loads native clean defaults without leaking editorial overrides
    bp = executeBlueprintMcpTool('switch_template_style', { templateId: 'modern-studio' }, bp).blueprint;
    expect(bp.designOverrides).toEqual({});
    const modernRendered = renderTemplateEngine('modern-studio', bp);
    expect(modernRendered.css).not.toContain('max-height:280px');

    // Resetting modern-studio does NOT wipe editorial-atelier's saved tweaks
    bp = executeBlueprintMcpTool('customize_template_design', { resetToDefaults: true }, bp).blueprint;
    bp = executeBlueprintMcpTool('switch_template_style', { templateId: 'editorial-atelier' }, bp).blueprint;
    expect(bp.designOverrides?.heroImageMaxHeight).toBe(280);
    expect(bp.designOverrides?.heroImageFit).toBe('contain');
    const editorialRendered = renderTemplateEngine('editorial-atelier', bp);
    expect(editorialRendered.css).toContain('max-height:280px');
  });

  it('isolates mobile/tablet/desktop overrides cleanly and supports heroLayout, servicesLayout, reorder_sections, and custom sections', () => {
    let bp = createDefaultBlueprint({
      name: 'Zara Glam',
      templateId: 'editorial-atelier',
      mediaVault: [
        { id: 'img-1', url: 'https://example.com/hero.webp', name: 'Hero', type: 'hero', source: 'upload', addedAt: '' },
        { id: 'img-2', url: 'https://example.com/work.webp', name: 'Work', type: 'gallery', source: 'upload', addedAt: '' },
      ],
    });
    bp = executeBlueprintMcpTool('upsert_service_package', { name: 'Bridal Look', price: 120000 }, bp).blueprint;

    // Isolated Mobile override
    bp = executeBlueprintMcpTool(
      'customize_template_design',
      {
        device: 'mobile',
        heroTextAlign: 'center',
        heroImageMaxHeight: 220,
        galleryColumns: 1,
        fontScale: 'compact',
      },
      bp
    ).blueprint;

    // Isolated Desktop override
    bp = executeBlueprintMcpTool(
      'customize_template_design',
      {
        device: 'desktop',
        heroTextAlign: 'left',
        galleryColumns: 4,
      },
      bp
    ).blueprint;

    // Structural layouts + section reorder + custom info section
    bp = executeBlueprintMcpTool(
      'customize_template_design',
      { heroLayout: 'centered', servicesLayout: 'compact_menu' },
      bp
    ).blueprint;
    bp = executeBlueprintMcpTool(
      'upsert_custom_section',
      {
        title: 'Studio Hours & Policy',
        layout: 'hours_info',
        items: [
          { label: 'Tue – Sat', detail: '9:00 AM – 7:00 PM' },
          { label: 'Booking Deposit', detail: '50% secures appointment date' },
        ],
      },
      bp
    ).blueprint;
    bp = executeBlueprintMcpTool(
      'reorder_sections',
      { order: ['hero', 'custom', 'portfolio', 'services', 'booking'] },
      bp
    ).blueprint;

    const rendered = renderTemplateEngine('editorial-atelier', bp);
    expect(rendered.css).toContain('@media (max-width:767px){');
    expect(rendered.css).toContain('max-height:220px');
    expect(rendered.css).toContain('@media (min-width:1024px){');
    expect(rendered.css).toContain('grid-template-columns:repeat(4,1fr)');
    expect(rendered.fullHtml).toContain('Studio Hours &amp; Policy');
    expect(rendered.fullHtml).toContain('9:00 AM – 7:00 PM');
    // Verify custom order puts custom-section before portfolio & services
    const customIdx = rendered.fullHtml.indexOf('data-cuzmify-type="custom-section"');
    const portfolioIdx = rendered.fullHtml.indexOf('id="portfolio"');
    const servicesIdx = rendered.fullHtml.indexOf('id="services"');
    expect(customIdx).toBeGreaterThan(-1);
    expect(portfolioIdx).toBeGreaterThan(customIdx);
    expect(servicesIdx).toBeGreaterThan(portfolioIdx);
  });

  it('provides full zero-browser visual & structural inspection (contrast, breakpoints, rendered/skipped sections & QA findings)', () => {
    let bp = createDefaultBlueprint({
      name: 'Brandy Queen',
      templateId: 'editorial-atelier',
      mediaVault: [
        {
          id: 'img-1',
          url: 'data:image/png;base64,iVBORw0KGgo=',
          name: 'Cuzmify meta icon 1024',
          type: 'hero',
          source: 'upload',
          width: 1024,
          height: 1024,
          addedAt: '',
        },
      ],
    });
    bp = executeBlueprintMcpTool(
      'customize_template_design',
      { device: 'mobile', servicesColumns: 2, heroImageFit: 'cover' },
      bp
    ).blueprint;
    bp = executeBlueprintMcpTool('upsert_service_package', { name: 'Bridal Look', price: 0 }, bp).blueprint;

    const inspected = executeBlueprintMcpTool(
      'inspect_rendered_page',
      { includeHtml: true, includeCss: true },
      bp,
      {
        siteMeta: {
          id: 'site_1',
          status: 'draft',
          subdomain: 'brandyqueen',
          enquiriesCount: 2,
          accountSites: [{ id: 'site_1', name: 'Brandy Queen', subdomain: 'brandyqueen', status: 'draft', templateId: 'editorial-atelier' }],
        },
      }
    );

    expect(inspected.ok).toBe(true);
    const d: any = inspected.data;
    expect(d.contrastAudit.textOnBackground).toBeGreaterThan(10);
    expect(d.effectiveDesign.mobile.servicesColumns).toBe(2);
    expect(d.effectiveDesign.desktop.servicesColumns).toBe(1);
    expect(d.renderedSections.map((s: any) => s.id)).toEqual(['hero', 'services', 'portfolio', 'booking']);
    expect(d.skippedSections.some((s: any) => s.section === 'testimonials')).toBe(true);
    expect(d.mediaInventory[0].orientation).toBe('square');
    expect(d.mediaInventory[0].assignedRole).toBe('hero_cover');
    expect(d.qaFindings.some((f: any) => f.area === 'mobile_layout')).toBe(true);
    expect(d.qaFindings.some((f: any) => f.area === 'media')).toBe(true);
    expect(d.account.accountSites).toHaveLength(1);
    expect(d.html).toContain('Brandy Queen');
    expect(d.css).toContain('@media (max-width:767px)');

    // Also verify WhatsApp button displays the WhatsApp brand SVG once WhatsApp is linked
    const bpWithWa = executeBlueprintMcpTool('configure_whatsapp', { phoneNumber: '2348031234567' }, bp).blueprint;
    const renderedWithWa = renderTemplateEngine('editorial-atelier', bpWithWa);
    expect(renderedWithWa.html).toContain('<svg width="18" height="18"');
    expect(renderedWithWa.html).toContain('via WhatsApp');

    // Verify submitButtonIcon="whatsapp", submitButtonText, submitButtonColor, customCss & custom_html autonomy
    let freeBp = executeBlueprintMcpTool(
      'customize_template_design',
      {
        submitButtonIcon: 'whatsapp',
        submitButtonColor: '#128C7E',
        customCss: '.cz-submit-btn { letter-spacing: 0.04em; }</style><script>alert(1)</script>',
      },
      bp
    ).blueprint;
    freeBp = executeBlueprintMcpTool(
      'customize_template_copy',
      { submitButtonText: 'Send Enquiry Now' },
      freeBp
    ).blueprint;
    freeBp = executeBlueprintMcpTool(
      'upsert_custom_section',
      {
        title: 'Custom Trust Bar',
        layout: 'custom_html',
        html: '<div class="custom-trust">Same-Day Replies <script>bad()</script></div>',
      },
      freeBp
    ).blueprint;

    const freeRendered = renderTemplateEngine('editorial-atelier', freeBp);
    expect(freeRendered.html).toContain('<svg width="18" height="18"');
    expect(freeRendered.html).toContain('Send Enquiry Now');
    expect(freeRendered.html).toContain('background:#128C7E');
    expect(freeRendered.css).toContain('letter-spacing: 0.04em;');
    expect(freeRendered.css).not.toContain('</style>');
    expect(freeRendered.html).toContain('Same-Day Replies');
    expect(freeRendered.html).not.toContain('<script>');
  });

  it('supports generic immutable slot injections (inject_slot) and SEO configuration + JSON-LD SSR (configure_seo)', () => {
    let bp = createDefaultBlueprint({
      name: 'Zuri Atelier',
      city: 'Lagos',
      country: 'Nigeria',
      templateId: 'editorial-atelier',
    });

    bp = executeBlueprintMcpTool(
      'inject_slot',
      {
        slot: 'top_bar',
        html: '<div style="text-align:center;padding:6px;font-size:12px;">December Bookings Open</div><script>evil()</script>',
      },
      bp
    ).blueprint;

    bp = executeBlueprintMcpTool(
      'inject_slot',
      {
        slot: 'submit_button_prefix',
        html: '<svg width="16" height="16" viewBox="0 0 24 24"><path d="M12 2L2 22h20z"/></svg>',
      },
      bp
    ).blueprint;

    bp = executeBlueprintMcpTool(
      'inject_slot',
      {
        slot: 'footer',
        html: '<p style="text-align:center;padding:24px;">© Zuri Atelier Lagos</p>',
      },
      bp
    ).blueprint;

    bp = executeBlueprintMcpTool(
      'configure_seo',
      {
        metaTitle: 'Zuri Atelier — Bridal & Editorial Glam in Lagos',
        metaDescription: 'Book luxury bridal makeup and editorial beauty sessions with Zuri Atelier in Lagos.',
        keywords: ['bridal makeup lagos', 'luxury beauty studio'],
        schemaType: 'BeautySalon',
        priceRange: '₦₦',
        openingHours: 'Tu-Sa 09:00-19:00',
        areaServed: 'Lagos, Nigeria',
      },
      bp
    ).blueprint;

    const rendered = renderTemplateEngine('editorial-atelier', bp);
    expect(rendered.html).toContain('data-cuzmify-slot="top_bar"');
    expect(rendered.html).toContain('December Bookings Open');
    expect(rendered.html).not.toContain('<script>');
    expect(rendered.html).toContain('M12 2L2 22h20z');
    expect(rendered.html).toContain('data-cuzmify-slot="footer"');
    expect(rendered.html).toContain('© Zuri Atelier Lagos');

    const siteRec = {
      id: 'site_seo_1',
      name: 'Zuri Atelier',
      subdomain: 'zuriatelier',
      blueprintData: JSON.stringify(bp),
    };
    const meta = buildPublicSiteMetadata(siteRec);
    expect(meta.title).toBe('Zuri Atelier — Bridal & Editorial Glam in Lagos');
    expect(meta.keywords).toEqual(['bridal makeup lagos', 'luxury beauty studio']);

    const jsonLd = buildPublicSiteJsonLd(siteRec);
    expect(jsonLd['@type']).toBe('BeautySalon');
    expect(jsonLd.areaServed).toBe('Lagos, Nigeria');
    expect(jsonLd.openingHours).toBe('Tu-Sa 09:00-19:00');
  });

  it('attaches and renders service images across templates and card_grid/compact_menu/editorial_list layouts', () => {
    let bp = createDefaultBlueprint({
      name: 'Brandy Queen Studio',
      templateId: 'editorial-atelier',
      mediaVault: [
        { id: 'mv-1', url: 'https://example.com/bridal.webp', name: 'Bridal Look', type: 'service', source: 'upload', addedAt: '' },
        { id: 'mv-2', url: 'https://example.com/editorial.webp', name: 'Editorial', type: 'gallery', source: 'upload', addedAt: '' },
      ],
    });

    // Attach via photoNumber on create
    const r1 = executeBlueprintMcpTool(
      'upsert_service_package',
      { name: 'Bridal Glam', price: 150000, photoNumber: 1 },
      bp
    );
    expect(r1.ok).toBe(true);
    expect(r1.blueprint.modules.services.items[0].imageUrl).toBe('https://example.com/bridal.webp');
    bp = r1.blueprint;

    // Attach via explicit https URL on update
    const r2 = executeBlueprintMcpTool(
      'upsert_service_package',
      { name: 'Bridal Glam', imageUrl: 'https://example.com/custom-bridal.webp' },
      bp
    );
    expect(r2.ok).toBe(true);
    expect(r2.blueprint.modules.services.items[0].imageUrl).toBe('https://example.com/custom-bridal.webp');
    bp = r2.blueprint;

    // Verify rendering under card_grid, compact_menu, and editorial_list overrides
    for (const layout of ['card_grid', 'compact_menu', 'editorial_list'] as const) {
      bp = executeBlueprintMcpTool('customize_template_design', { servicesLayout: layout }, bp).blueprint;
      const rendered = renderTemplateEngine('editorial-atelier', bp);
      expect(rendered.html).toContain('https://example.com/custom-bridal.webp');
    }

    // Verify get_site_blueprint surfaces service image state
    const inspected = executeBlueprintMcpTool('get_site_blueprint', {}, bp);
    expect((inspected.data?.services as any[])[0].hasImage).toBe(true);
    expect((inspected.data?.services as any[])[0].imageUrl).toBe('https://example.com/custom-bridal.webp');

    // Clear service image cleanly
    const cleared = executeBlueprintMcpTool('upsert_service_package', { name: 'Bridal Glam', imageUrl: '' }, bp);
    expect(cleared.blueprint.modules.services.items[0].imageUrl).toBeUndefined();
  });

  it('signs and verifies user-scoped MCP Bearer tokens safely', () => {
    const token = generateUserMcpToken('user_abc_123');
    expect(verifyUserMcpToken(token)).toBe('user_abc_123');
    expect(verifyUserMcpToken(`${token}tampered`)).toBeNull();
  });

  it('enforces strict inputSchema validation, origin DNS-rebinding checks, explicit invalid-token detection, annotations, and blueprint projection', () => {
    // 1. Strict schema validation blocks type mismatches (e.g. siteId: 12345) & bad enums
    const bp = createDefaultBlueprint({ name: 'Brandy Queen', whatsapp: '2348031234567' });
    const badSiteId = executeBlueprintMcpTool('get_site_blueprint', { siteId: 12345 as any }, bp);
    expect(badSiteId.ok).toBe(false);
    expect(badSiteId.error).toContain('expected string');

    const badEnum = validateMcpToolArguments('switch_template_style', { templateId: 'nonexistent-tpl' });
    expect(badEnum.valid).toBe(false);

    const missingReq = validateMcpToolArguments('upsert_service_package', { price: 5000 });
    expect(missingReq.valid).toBe(false);

    // 2. Default get_site_blueprint({}) masks contact phone digits; explicit siteId returns full contact & uses base36 IDs
    const defaultProj = executeBlueprintMcpTool('get_site_blueprint', {}, bp);
    expect(defaultProj.ok).toBe(true);
    expect(defaultProj.data?.whatsapp).toBe('***4567');
    expect(defaultProj.data?.renderedSections).toBeUndefined(); // clean separation from inspect_rendered_page

    const explicitProj = executeBlueprintMcpTool('get_site_blueprint', { siteId: 'site_explicit_1' }, bp);
    expect(explicitProj.ok).toBe(true);
    expect(explicitProj.data?.whatsapp).toBe('2348031234567');

    // Newly generated service IDs do not emit 13-digit decimal timestamps
    const addedSrv = executeBlueprintMcpTool('upsert_service_package', { name: 'Studio Glam', price: 40000 }, bp);
    expect(addedSrv.blueprint.modules.services.items[0].id).not.toMatch(/\d{13,}/);

    // 3. MCP annotations accurately tag read-only vs destructive vs unpublish_site
    const bpTool = CUZMIFY_MCP_TOOLS.find((t) => t.name === 'get_site_blueprint');
    const inspectTool = CUZMIFY_MCP_TOOLS.find((t) => t.name === 'inspect_rendered_page');
    const delSrvTool = CUZMIFY_MCP_TOOLS.find((t) => t.name === 'delete_service_package');
    const unpubTool = CUZMIFY_MCP_TOOLS.find((t) => t.name === 'unpublish_site');
    expect(bpTool?.annotations.readOnlyHint).toBe(true);
    expect(inspectTool?.annotations.readOnlyHint).toBe(true);
    expect(delSrvTool?.annotations.destructiveHint).toBe(true);
    for (const toolName of [
      'update_business_profile',
      'customize_template_copy',
      'customize_template_design',
      'upsert_page',
      'configure_booking_form',
      'configure_seo',
      'configure_whatsapp',
    ]) {
      const t = CUZMIFY_MCP_TOOLS.find((x) => x.name === toolName);
      expect(t?.annotations.destructiveHint).toBe(true);
    }
    expect(unpubTool).toBeDefined();

    // 4. Origin validation & explicit token detection
    expect(isAllowedMcpOrigin('https://evil.example', 'https://cuzmify.vercel.app/api/mcp')).toBe(false);
    expect(isAllowedMcpOrigin('https://cuzmify.vercel.app', 'https://cuzmify.vercel.app/api/mcp')).toBe(true);
    expect(isAllowedMcpOrigin('https://mcpplaygroundonline.com', 'https://cuzmify.vercel.app/api/mcp')).toBe(true);
    expect(isAllowedMcpOrigin(null, 'https://cuzmify.vercel.app/api/mcp')).toBe(true);

    const badAuthReq = new Request('https://cuzmify.vercel.app/api/mcp', {
      headers: { Authorization: 'Bearer not_a_valid_token' },
    });
    const extracted = extractExplicitMcpToken(badAuthReq);
    expect(extracted.present).toBe(true);
    expect(verifyUserMcpToken(extracted.token)).toBeNull();
  });

  it('distinguishes video vs image assets across template engines, BlueprintManager hero promotion, and MCP tools', () => {
    expect(isVideoMediaUrl('/api/media/ig?mediaId=777&kind=video')).toBe(true);
    expect(isVideoMediaUrl('data:video/mp4;base64,AAAA')).toBe(true);
    expect(isVideoMediaUrl('https://cdn.example.com/reel.mp4?token=1')).toBe(true);
    expect(isVideoMediaUrl('https://cdn.example.com/photo.webp')).toBe(false);

    let bp = createDefaultBlueprint({
      name: 'Velvet Frame Studio',
      templateId: 'editorial-atelier',
      mediaVault: [
        {
          id: 'mv-img-1',
          url: 'https://cdn.example.com/hero-photo.jpg',
          name: 'Hero Still',
          type: 'hero',
          mediaKind: 'image',
          source: 'upload',
          addedAt: '',
        },
        {
          id: 'mv-vid-ig',
          url: '/api/media/ig?mediaId=888&kind=video',
          thumbnailUrl: '/api/media/ig?mediaId=888',
          name: 'Runway Reel',
          type: 'video',
          mediaKind: 'video',
          source: 'instagram',
          addedAt: '',
        },
        {
          id: 'mv-vid-mp4',
          url: 'data:video/mp4;base64,AAAAIGZ0eXBpc29t',
          name: 'Uploaded Clip',
          type: 'video',
          mediaKind: 'video',
          mimeType: 'video/mp4',
          source: 'upload',
          addedAt: '',
        },
      ],
    });

    // Helper resolves playable source vs poster properly
    expect(resolveAssetMediaKind(bp.mediaVault[1])).toBe('video');
    expect(getAssetRenderSource(bp.mediaVault[1])).toBe('/api/media/ig?mediaId=888&kind=video');
    expect(getAssetPosterUrl(bp.mediaVault[1])).toBe('/api/media/ig?mediaId=888');

    // Attach video reel from Media Vault to service via MCP (stores playable video URL, not thumbnail image)
    const srvRes = executeBlueprintMcpTool(
      'upsert_service_package',
      { name: 'Backstage Film Coverage', price: 250000, mediaAssetId: 'mv-vid-ig' },
      bp
    );
    expect(srvRes.ok).toBe(true);
    expect(srvRes.changeSummary).toContain('(with video)');
    expect(srvRes.blueprint.modules.services.items[0].imageUrl).toBe('/api/media/ig?mediaId=888&kind=video');
    bp = srvRes.blueprint;

    // Also allow direct data:video/ URLs and /api/media/ig proxy paths on upsert_service_package
    const srvDirectVid = executeBlueprintMcpTool(
      'upsert_service_package',
      { name: 'Highlight Reel Edit', price: 120000, imageUrl: 'https://cdn.example.com/demo.mp4' },
      bp
    );
    expect(srvDirectVid.ok).toBe(true);
    expect(srvDirectVid.blueprint.modules.services.items[1].imageUrl).toBe('https://cdn.example.com/demo.mp4');
    bp = srvDirectVid.blueprint;

    // Promote video asset to hero via MCP and preserve mediaKind: 'video'
    const promo = executeBlueprintMcpTool('promote_media_to_hero', { assetId: 'mv-vid-ig' }, bp);
    expect(promo.ok).toBe(true);
    expect(promo.data?.heroMediaKind).toBe('video');
    expect(promo.data?.hasPoster).toBe(true);
    expect(promo.blueprint.mediaVault[0].type).toBe('hero');
    expect(promo.blueprint.mediaVault[0].mediaKind).toBe('video');
    expect(promo.blueprint.mediaVault[1].type).toBe('gallery');
    bp = promo.blueprint;

    // Inspect reports mediaKind, hasPoster, and mediaSummary accurately
    const inspected = executeBlueprintMcpTool('inspect_rendered_page', { includeHtml: false }, bp);
    expect(inspected.ok).toBe(true);
    expect((inspected.data as any).mediaSummary).toEqual({
      totalCount: 3,
      imageCount: 1,
      videoCount: 2,
      heroMediaKind: 'video',
    });
    expect((inspected.data as any).mediaInventory[0].mediaKind).toBe('video');
    expect((inspected.data as any).mediaInventory[0].hasPoster).toBe(true);

    const bpInfo = executeBlueprintMcpTool('get_site_blueprint', {}, bp);
    expect(bpInfo.ok).toBe(true);
    expect((bpInfo.data as any).services[0].mediaKind).toBe('video');
    expect((bpInfo.data as any).mediaSummary.videoCount).toBe(2);

    // All three template engines render <video> for video hero/gallery/service slots
    for (const tplId of ['editorial-atelier', 'noir-showcase', 'modern-studio'] as const) {
      const rendered = renderTemplateEngine(tplId, bp);
      expect(rendered.fullHtml).toContain('<video ');
      expect(rendered.fullHtml).toContain('data-cuzmify-media-kind="video"');
      expect(rendered.fullHtml).toContain('/api/media/ig?mediaId=888&amp;kind=video');
      expect(rendered.fullHtml).toContain('https://cdn.example.com/demo.mp4');
    }

    // BlueprintManager.promoteMediaToHero preserves mediaKind for videos as well
    const mgr = new BlueprintManager(bp.profile.name, bp);
    const promotedMp4 = mgr.promoteMediaToHero('mv-vid-mp4');
    expect(promotedMp4?.type).toBe('hero');
    expect(promotedMp4?.mediaKind).toBe('video');
    expect(mgr.getMediaVault()[1].type).toBe('video');
  });

  it('scopes inject_slot HTML and CSS per template so AI footers never leak unstyled across templates', () => {
    let bp = createDefaultBlueprint({ name: 'Brammy Care', templateId: 'editorial-atelier' });

    const injRes = executeBlueprintMcpTool(
      'inject_slot',
      {
        slot: 'footer',
        html: '<div class="custom-ea-footer">Custom Ivory Footer</div>',
        css: '.custom-ea-footer { background: #FAF7F2; padding: 32px; border-top: 1px solid #E7E0D6; }',
      },
      bp
    );
    expect(injRes.ok).toBe(true);
    bp = injRes.blueprint;

    // Editorial renders BOTH the footer HTML and its companion CSS
    const editorialRender = renderTemplateEngine('editorial-atelier', bp);
    expect(editorialRender.fullHtml).toContain('Custom Ivory Footer');
    expect(editorialRender.css).toContain('.custom-ea-footer');

    // Noir and Modern must NOT receive Editorial's bespoke footer HTML or unstyled markup
    expect(renderTemplateEngine('noir-showcase', bp).fullHtml).not.toContain('Custom Ivory Footer');
    expect(renderTemplateEngine('modern-studio', bp).fullHtml).not.toContain('Custom Ivory Footer');

    // Switching to Noir via MCP clears active slot cleanly and switching back restores Editorial footer + CSS
    const switchedNoir = executeBlueprintMcpTool('switch_template_style', { templateId: 'noir-showcase' }, bp);
    expect(switchedNoir.ok).toBe(true);
    expect(switchedNoir.blueprint.injections).toEqual({});
    expect(renderTemplateEngine('noir-showcase', switchedNoir.blueprint).fullHtml).not.toContain('Custom Ivory Footer');

    const switchedBack = executeBlueprintMcpTool(
      'switch_template_style',
      { templateId: 'editorial-atelier' },
      switchedNoir.blueprint
    );
    expect(switchedBack.ok).toBe(true);
    const restoredEditorial = renderTemplateEngine('editorial-atelier', switchedBack.blueprint);
    expect(restoredEditorial.fullHtml).toContain('Custom Ivory Footer');
    expect(restoredEditorial.css).toContain('.custom-ea-footer');

    // Legacy blueprints (bp.injections set without bp.templateInjections) also stay isolated to their authored template
    const legacyBp = createDefaultBlueprint({ name: 'Legacy Studio', templateId: 'editorial-atelier' });
    legacyBp.injections = { footer: '<div>Legacy Ivory Footer</div>' };
    expect(renderTemplateEngine('editorial-atelier', legacyBp).fullHtml).toContain('Legacy Ivory Footer');
    expect(renderTemplateEngine('noir-showcase', legacyBp).fullHtml).not.toContain('Legacy Ivory Footer');
  });

  it('supports MCP OAuth 2.1 Dynamic Client Registration, PKCE S256, code exchange, refresh tokens, and ChatGPT/Claude origins', () => {
    const dcr = registerDynamicMcpClient({
      client_name: 'ChatGPT Connector',
      redirect_uris: ['https://chatgpt.com/connector_platform_oauth_redirect'],
    });
    expect(dcr.ok).toBe(true);
    if (!dcr.ok) return;

    const meta = verifyRegisteredMcpClient(dcr.clientId);
    expect(meta?.clientName).toBe('ChatGPT Connector');
    expect(meta?.redirectUris).toContain('https://chatgpt.com/connector_platform_oauth_redirect');

    const verifier = 'cuzmify_pkce_verifier_secret_value_1234567890';
    const challenge = createHash('sha256')
      .update(verifier)
      .digest('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');

    expect(verifyPkceS256(verifier, challenge)).toBe(true);
    expect(verifyPkceS256('wrong_verifier', challenge)).toBe(false);

    const code = issueMcpOAuthCode({
      userId: 'user_oauth_99',
      clientId: dcr.clientId,
      redirectUri: 'https://chatgpt.com/connector_platform_oauth_redirect',
      codeChallenge: challenge,
      scope: 'mcp:read mcp:write',
    });

    const badExchange = verifyAndConsumeMcpOAuthCode({
      code,
      clientId: dcr.clientId,
      redirectUri: 'https://chatgpt.com/connector_platform_oauth_redirect',
      codeVerifier: 'wrong_verifier',
    });
    expect(badExchange).toBeNull();

    const okExchange = verifyAndConsumeMcpOAuthCode({
      code,
      clientId: dcr.clientId,
      redirectUri: 'https://chatgpt.com/connector_platform_oauth_redirect',
      codeVerifier: verifier,
    });
    expect(okExchange?.userId).toBe('user_oauth_99');

    const oauthAccess = issueMcpOAuthAccessToken(okExchange!.userId, okExchange!.scope, okExchange!.clientId);
    expect(verifyUserMcpToken(oauthAccess)).toBe('user_oauth_99');

    const oauthRefresh = issueMcpOAuthRefreshToken(okExchange!.userId, okExchange!.scope, okExchange!.clientId);
    expect(verifyMcpOAuthRefreshToken(oauthRefresh)?.userId).toBe('user_oauth_99');

    expect(isAllowedMcpOrigin('https://claude.ai', 'https://cuzmify.com/api/mcp')).toBe(true);
    expect(isAllowedMcpOrigin('https://platform.openai.com', 'https://cuzmify.com/api/mcp')).toBe(true);
    expect(isAllowedMcpOrigin('https://gemini.google.com', 'https://cuzmify.com/api/mcp')).toBe(true);
    expect(isAllowedMcpOrigin('https://developers.google.com', 'https://cuzmify.com/api/mcp')).toBe(true);
    expect(isAllowedMcpOrigin('https://cuzmify.com', 'https://cuzmify.com/api/mcp')).toBe(true);
    expect(inferClientDisplayName('https://gemini.google.com/callback')).toBe('Google Gemini');

    // Confidential DCR client (e.g. Google Account Linking with client_secret_basic)
    const confDcr = registerDynamicMcpClient({
      client_name: 'Google Gemini Account Linking',
      redirect_uris: ['https://oauth-redirect.googleusercontent.com/r/cuzmify'],
      token_endpoint_auth_method: 'client_secret_basic',
    });
    expect(confDcr.ok).toBe(true);
    if (!confDcr.ok) return;
    expect(confDcr.clientSecret).toMatch(/^czs_/);
    const confCode = issueMcpOAuthCode({
      userId: 'user_gemini_1',
      clientId: confDcr.clientId,
      redirectUri: 'https://oauth-redirect.googleusercontent.com/r/cuzmify',
    });
    expect(
      verifyAndConsumeMcpOAuthCode({
        code: confCode,
        clientId: confDcr.clientId,
        clientSecret: 'czs_wrong_secret',
        redirectUri: 'https://oauth-redirect.googleusercontent.com/r/cuzmify',
      })
    ).toBeNull();
    expect(
      verifyAndConsumeMcpOAuthCode({
        code: confCode,
        clientId: confDcr.clientId,
        clientSecret: confDcr.clientSecret,
        redirectUri: 'https://oauth-redirect.googleusercontent.com/r/cuzmify',
      })?.userId
    ).toBe('user_gemini_1');
  });

  it('supports manage_media_vault (set_gallery_limit, reorder, remove) natively via MCP', () => {
    const bp = createDefaultBlueprint({
      name: 'How',
      templateId: 'noir-showcase',
      mediaVault: [
        { id: 'm1', url: 'https://example.com/1.jpg', name: 'One', type: 'hero', source: 'upload', addedAt: '' },
        { id: 'm2', url: 'https://example.com/2.jpg', name: 'Two', type: 'gallery', source: 'upload', addedAt: '' },
        { id: 'm3', url: 'https://example.com/3.jpg', name: 'Three', type: 'gallery', source: 'upload', addedAt: '' },
      ],
    });

    const limRes = executeBlueprintMcpTool('manage_media_vault', { action: 'set_gallery_limit', galleryLimit: 6 }, bp);
    expect(limRes.ok).toBe(true);
    expect(limRes.blueprint.designOverrides?.galleryLimit).toBe(6);

    const reordRes = executeBlueprintMcpTool(
      'manage_media_vault',
      { action: 'reorder', orderedIds: ['m1', 'm3', 'm2'] },
      limRes.blueprint
    );
    expect(reordRes.ok).toBe(true);
    expect(reordRes.blueprint.mediaVault.map((m) => m.id)).toEqual(['m1', 'm3', 'm2']);

    const remRes = executeBlueprintMcpTool('manage_media_vault', { action: 'remove', assetId: 'm2' }, reordRes.blueprint);
    expect(remRes.ok).toBe(true);
    expect(remRes.blueprint.mediaVault.map((m) => m.id)).toEqual(['m1', 'm3']);
  });

  it('unlocks curated presets, keepBrandColors, 10 hero shells, headerless navbar sync, textures, card archetypes, and brandColor via MCP', () => {
    // Verify exact 28 tool count (no surprise new tool names) and destructiveHint compliance on all 7 OpenAI-flagged tools
    expect(CUZMIFY_MCP_TOOLS).toHaveLength(28);
    for (const flagged of [
      'update_business_profile',
      'customize_template_copy',
      'customize_template_design',
      'upsert_page',
      'configure_booking_form',
      'configure_seo',
      'configure_whatsapp',
    ]) {
      const def = CUZMIFY_MCP_TOOLS.find((t) => t.name === flagged);
      expect(def?.annotations.destructiveHint).toBe(true);
    }

    let bp = createDefaultBlueprint({
      name: 'Kemi Atelier',
      templateId: 'editorial-atelier',
      mediaVault: [
        { id: 'img-1', url: 'https://example.com/1.jpg', name: 'One', type: 'hero', source: 'upload', addedAt: '' },
        { id: 'img-2', url: 'https://example.com/2.jpg', name: 'Two', type: 'gallery', source: 'upload', addedAt: '' },
      ],
    });
    bp.bespokeHero = { id: 'bh-1', title: 'Old Bespoke', html: '<div>Old</div>' };

    // 1. Set owner signature brandColor via update_business_profile
    const profRes = executeBlueprintMcpTool('update_business_profile', { brandColor: '#0d5771' }, bp);
    expect(profRes.ok).toBe(true);
    expect(profRes.blueprint.profile.brandColor).toBe('#0D5771');
    bp = profRes.blueprint;

    // 2. get_site_blueprint exposes brandColor & all 12 curated presets
    const readRes = executeBlueprintMcpTool('get_site_blueprint', {}, bp);
    expect(readRes.ok).toBe(true);
    expect((readRes.data as any).brandColor).toBe('#0D5771');
    expect((readRes.data as any).enginePrimitives.templatePresets).toHaveLength(12);

    // 3. Apply a curated headerless preset (blush-velvet) with keepBrandColors: true
    const presetRes = executeBlueprintMcpTool(
      'switch_template_style',
      { templateId: 'blush-velvet', keepBrandColors: true },
      bp
    );
    expect(presetRes.ok).toBe(true);
    expect(presetRes.blueprint.templatePresetId).toBe('blush-velvet');
    expect(presetRes.blueprint.designOverrides?.heroLayout).toBe('split_bleed');
    expect(presetRes.blueprint.designOverrides?.navStyle).toBe('none');
    expect(presetRes.blueprint.sectionVisibility?.navbar).toBe(false);
    expect(presetRes.blueprint.designOverrides?.accentColor).toBe('#0D5771');
    expect(presetRes.blueprint.bespokeHero).toBeUndefined();
    bp = presetRes.blueprint;

    // 4. Re-show navbar via toggle_section_visibility and verify navStyle restores automatically
    const showNav = executeBlueprintMcpTool('toggle_section_visibility', { section: 'navbar', visible: true }, bp);
    expect(showNav.ok).toBe(true);
    expect(showNav.blueprint.sectionVisibility?.navbar).toBe(true);
    expect(showNav.blueprint.designOverrides?.navStyle).toBe('classic');
    bp = showNav.blueprint;

    // 5. Customize with all newly unlocked design tokens (avatar_glass, tech_mono, brutalist, wave_lines, heroSlideshow, testimonialsLayout, productsMobileColumns, navStyle=none)
    const desRes = executeBlueprintMcpTool(
      'customize_template_design',
      {
        heroLayout: 'avatar_glass',
        fontMood: 'tech_mono',
        cardStyle: 'brutalist',
        backgroundPattern: 'wave_lines',
        navStyle: 'none',
        heroSlideshow: true,
        heroSlideshowIntervalSec: 5,
        testimonialsLayout: 'marquee',
        productsMobileColumns: 2,
      },
      bp
    );
    expect(desRes.ok).toBe(true);
    expect(desRes.blueprint.designOverrides?.heroLayout).toBe('avatar_glass');
    expect(desRes.blueprint.designOverrides?.fontMood).toBe('tech_mono');
    expect(desRes.blueprint.designOverrides?.cardStyle).toBe('brutalist');
    expect(desRes.blueprint.designOverrides?.backgroundPattern).toBe('wave_lines');
    expect(desRes.blueprint.designOverrides?.navStyle).toBe('none');
    expect(desRes.blueprint.sectionVisibility?.navbar).toBe(false);
    expect(desRes.blueprint.designOverrides?.heroSlideshow).toBe(true);
    expect(desRes.blueprint.designOverrides?.heroSlideshowIntervalSec).toBe(5);
    expect(desRes.blueprint.designOverrides?.testimonialsLayout).toBe('marquee');
    expect(desRes.blueprint.designOverrides?.productsMobileColumns).toBe(2);

    // 6. reorder_sections supports products & toggle_section_visibility supports footer
    const reord = executeBlueprintMcpTool(
      'reorder_sections',
      { order: ['hero', 'products', 'services', 'portfolio', 'booking'] },
      desRes.blueprint
    );
    expect(reord.ok).toBe(true);
    expect(reord.blueprint.designOverrides?.sectionOrder).toEqual(['hero', 'products', 'services', 'portfolio', 'booking']);

    const hideFooter = executeBlueprintMcpTool('toggle_section_visibility', { section: 'footer', visible: false }, reord.blueprint);
    expect(hideFooter.ok).toBe(true);
    expect(hideFooter.blueprint.sectionVisibility?.footer).toBe(false);

    // 7. Clear brandColor with empty string
    const clearBrand = executeBlueprintMcpTool('update_business_profile', { brandColor: '' }, hideFooter.blueprint);
    expect(clearBrand.ok).toBe(true);
    expect(clearBrand.blueprint.profile.brandColor).toBeUndefined();
  });
});
