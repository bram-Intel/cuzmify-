import { describe, expect, it } from 'vitest';
import {
  buildSocialPlatformUrl,
  expandCzIconTokens,
  isKnownCzIcon,
  renderCzIcon,
} from '@/core/icon-registry';
import { createDefaultBlueprint } from '@/core/blueprint-schema';
import { renderTemplateEngine } from '@/core/template-engines';
import { executeBlueprintMcpTool } from '@/lib/mcp/cuzmify-tools';

describe('Cuzmify Engine Primitives (Path 1)', () => {
  it('renders official social brand icons, UI icons, aliases, and expands HTML tokens safely', () => {
    const igSvg = renderCzIcon('instagram', { size: 20, color: 'brand' });
    expect(igSvg).toContain('<svg');
    expect(igSvg).toContain('width="20"');
    expect(igSvg).toContain('data-cz-rendered-icon="instagram"');
    expect(igSvg).toContain('fill="#');

    // Aliases resolve cleanly
    expect(isKnownCzIcon('twitter')).toBe(true);
    expect(renderCzIcon('twitter')).toContain('data-cz-rendered-icon="x"');
    expect(renderCzIcon('dropdown')).toContain('data-cz-rendered-icon="chevron-down"');
    expect(renderCzIcon('linkedin')).toContain('data-cz-rendered-icon="linkedin"');
    expect(renderCzIcon('unknown-made-up-icon')).toBe('');

    // Token expansion handles both {{icon:...}} and <span data-cz-icon="...">
    const expanded = expandCzIconTokens(
      '<a href="#">{{icon:tiktok:18:brand}} TikTok</a><span data-cz-icon="chevron-down" data-size="16" class="my-chev"></span>'
    );
    expect(expanded).toContain('data-cz-rendered-icon="tiktok"');
    expect(expanded).toContain('data-cz-rendered-icon="chevron-down"');
    expect(expanded).toContain('class="my-chev"');
    expect(expanded).not.toContain('{{icon:tiktok');
  });

  it('normalizes social platform URLs safely and rejects javascript: links', () => {
    expect(buildSocialPlatformUrl('instagram', '@glambysara')).toBe('https://instagram.com/glambysara');
    expect(buildSocialPlatformUrl('tiktok', 'glambysara')).toBe('https://tiktok.com/@glambysara');
    expect(buildSocialPlatformUrl('whatsapp', '+234 801 234 5678')).toBe('https://wa.me/2348012345678');
    expect(buildSocialPlatformUrl('youtube', 'https://youtube.com/@studio')).toBe('https://youtube.com/@studio');
    expect(buildSocialPlatformUrl('instagram', 'javascript:alert(1)')).toBe('');
  });

  it('renders SVG FAQ chevrons, social icon footer, and all 5 new structured custom section layouts', () => {
    const bp = createDefaultBlueprint({
      name: 'House of Zuri',
      city: 'Lagos',
      country: 'Nigeria',
      instagramHandle: 'houseofzuri',
      whatsapp: '2348012345678',
    });

    bp.profile.socialLinks = [
      { platform: 'instagram', url: 'https://instagram.com/houseofzuri', handle: '@houseofzuri' },
      { platform: 'tiktok', url: 'https://tiktok.com/@houseofzuri', handle: '@houseofzuri' },
      { platform: 'youtube', url: 'https://youtube.com/@houseofzuri' },
    ];
    bp.faqs = [
      { id: 'faq-1', question: 'Do you travel for weddings?', answer: 'Yes, nationwide and international.' },
    ];
    bp.customSections = [
      {
        id: 'sec-social',
        title: 'Follow Our Work',
        layout: 'social_bar',
        items: [],
      },
      {
        id: 'sec-compare',
        title: 'Bridal Transformation',
        layout: 'before_after',
        beforeImageUrl: 'https://example.com/before.jpg',
        afterImageUrl: 'https://example.com/after.jpg',
        beforeLabel: 'Bare Skin',
        afterLabel: 'Final Glam',
      },
      {
        id: 'sec-stats',
        title: 'By The Numbers',
        layout: 'stats_strip',
        items: [
          { label: '500+', detail: 'Brides Styled', icon: 'award' },
          { label: '4.9/5', detail: 'Client Rating', icon: 'star' },
        ],
      },
      {
        id: 'sec-tabs',
        title: 'Booking Process',
        layout: 'tabs',
        items: [
          { label: 'In-Studio', detail: 'Visit our Lekki studio.', icon: 'home' },
          { label: 'Home Service', detail: 'We travel to your venue.', icon: 'map-pin' },
        ],
      },
      {
        id: 'sec-countdown',
        title: 'December Slots Closing Soon',
        layout: 'countdown_banner',
        countdownTargetIso: '2027-12-20T18:00:00Z',
        ctaText: 'Reserve Slot',
        ctaHref: '#booking',
      },
    ];

    const rendered = renderTemplateEngine('editorial-atelier', bp);

    // Upgraded SVG chevron & single-open FAQ accordion
    expect(rendered.html).toContain('cz-faq-chevron-svg');
    expect(rendered.html).toContain('data-cz-accordion="single"');
    expect(rendered.html).not.toContain('>▾<');

    // Auto social footer renders official brand icons even with zero slot injections
    expect(rendered.html).toContain('data-cuzmify-type="footer"');
    expect(rendered.html).toContain('data-cz-rendered-icon="tiktok"');
    expect(rendered.html).toContain('data-cz-rendered-icon="youtube"');

    // All 5 structured layouts rendered cleanly
    expect(rendered.html).toContain('data-cz-compare');
    expect(rendered.html).toContain('Bare Skin');
    expect(rendered.html).toContain('Final Glam');
    expect(rendered.html).toContain('cz-stats-grid');
    expect(rendered.html).toContain('data-cz-rendered-icon="award"');
    expect(rendered.html).toContain('data-cz-tabs');
    expect(rendered.html).toContain('data-cz-tab-panel="tab-0"');
    expect(rendered.html).toContain('data-cz-countdown="2027-12-20T18:00:00Z"');

    // Engine primitives CSS included and zero <script> tags leaked
    expect(rendered.css).toContain('.cz-faq-chevron-svg');
    expect(rendered.css).toContain('[data-cz-compare]');
    expect(rendered.html).not.toContain('<script');
  });

  it('expands icon tokens in inject_slot while stripping XSS scripts', () => {
    const bp = createDefaultBlueprint({ name: 'Luxe Studio', templateId: 'modern-studio' });
    const res = executeBlueprintMcpTool('inject_slot', {
      slot: 'top_bar',
      html: '<div style="text-align:center;">{{icon:sparkles:14}} Book now! <script>alert(1)</script><button data-cz-copy="SAVE20" onclick="evil()">Copy Code {{icon:copy:14}}</button></div>',
    }, bp);

    expect(res.ok).toBe(true);
    const rendered = renderTemplateEngine('modern-studio', res.blueprint);
    expect(rendered.html).toContain('data-cz-rendered-icon="sparkles"');
    expect(rendered.html).toContain('data-cz-rendered-icon="copy"');
    expect(rendered.html).toContain('data-cz-copy="SAVE20"');
    expect(rendered.html).not.toContain('<script');
    expect(rendered.html).not.toContain('onclick=');
  });

  it('supports socialLinks, before_after photo numbers, and enginePrimitives discovery via MCP tools', () => {
    let bp = createDefaultBlueprint({
      name: 'Glow Atelier',
      mediaVault: [
        { id: 'm1', url: 'https://example.com/1.jpg', name: 'Before', type: 'gallery', source: 'upload', addedAt: new Date().toISOString() },
        { id: 'm2', url: 'https://example.com/2.jpg', name: 'After', type: 'gallery', source: 'upload', addedAt: new Date().toISOString() },
      ],
    });

    const profRes = executeBlueprintMcpTool('update_business_profile', {
      socialLinks: [
        { platform: 'tiktok', handle: '@glowatelier' },
        { platform: 'twitter', url: 'https://x.com/glowatelier' },
      ],
    }, bp);
    expect(profRes.ok).toBe(true);
    bp = profRes.blueprint;
    expect(bp.profile.socialLinks).toHaveLength(2);
    expect(bp.profile.socialLinks?.[0].url).toBe('https://tiktok.com/@glowatelier');
    expect(bp.profile.socialLinks?.[1].platform).toBe('x');

    const secRes = executeBlueprintMcpTool('upsert_custom_section', {
      title: 'Before & After Magic',
      layout: 'before_after',
      beforePhotoNumber: 1,
      afterPhotoNumber: 2,
    }, bp);
    expect(secRes.ok).toBe(true);
    bp = secRes.blueprint;
    expect(bp.customSections?.[0].beforeImageUrl).toBe('https://example.com/1.jpg');
    expect(bp.customSections?.[0].afterImageUrl).toBe('https://example.com/2.jpg');

    const infoRes = executeBlueprintMcpTool('get_site_blueprint', {}, bp);
    expect(infoRes.ok).toBe(true);
    expect((infoRes.data as any).socialLinks).toHaveLength(2);
    expect((infoRes.data as any).resolvedSocialUrls.tiktok).toBe('https://tiktok.com/@glowatelier');
    expect((infoRes.data as any).enginePrimitives.socialIcons).toContain('tiktok');
    expect((infoRes.data as any).enginePrimitives.customSectionLayouts).toContain('before_after');
  });

  it('auto-links configured socials, defaults unset socials to "#", and reconnects automatically when saved later', () => {
    let bp = createDefaultBlueprint({
      name: 'Velvet Studio',
      instagramHandle: 'velvetstudio',
      templateId: 'editorial-atelier',
    });

    // 1. AI injects social icons using {{social_url:...}} when TikTok is NOT configured yet
    const slotRes = executeBlueprintMcpTool(
      'inject_slot',
      {
        slot: 'nav_actions',
        html: '<a href="{{social_url:instagram}}">{{icon:instagram:16}}</a><a href="{{social_url:tiktok}}">{{icon:tiktok:16}}</a>',
      },
      bp
    );
    expect(slotRes.ok).toBe(true);
    expect((slotRes.data as any).unsetPlatforms).toEqual(['tiktok']);
    expect(slotRes.changeSummary).toContain('tiktok');
    bp = slotRes.blueprint;

    const beforeRender = renderTemplateEngine('editorial-atelier', bp);
    expect(beforeRender.html).toContain('href="https://instagram.com/velvetstudio"');
    expect(beforeRender.html).toContain('href="#"');
    expect(beforeRender.html).toContain('data-cz-rendered-icon="tiktok"');

    // 2. AI adds a social_bar with Instagram (configured) + YouTube (unset)
    const barRes = executeBlueprintMcpTool(
      'upsert_custom_section',
      {
        title: 'Connect With Us',
        layout: 'social_bar',
        items: [
          { label: 'Instagram', icon: 'instagram', detail: '' },
          { label: 'YouTube', icon: 'youtube', detail: '' },
        ],
      },
      bp
    );
    expect(barRes.ok).toBe(true);
    expect((barRes.data as any).unsetPlatforms).toEqual(['youtube']);
    bp = barRes.blueprint;

    const barRender = renderTemplateEngine('editorial-atelier', bp);
    expect(barRender.html).toContain('data-cz-unset-social="youtube"');

    // 3. Creator later adds TikTok & YouTube in Social Links module -> existing icons auto-connect with zero AI re-edit!
    const saveSocials = executeBlueprintMcpTool(
      'update_business_profile',
      {
        socialLinks: [
          { platform: 'tiktok', handle: '@velvetstudio' },
          { platform: 'youtube', handle: '@velvettv' },
        ],
      },
      bp
    );
    expect(saveSocials.ok).toBe(true);
    const afterRender = renderTemplateEngine('editorial-atelier', saveSocials.blueprint);
    expect(afterRender.html).toContain('href="https://tiktok.com/@velvetstudio"');
    expect(afterRender.html).toContain('href="https://youtube.com/@velvettv"');
    expect(afterRender.html).not.toContain('data-cz-unset-social="youtube"');
  });

  it('renders uploaded brand logo across all 3 templates, footer, and {{brand_logo}} slot tokens', () => {
    let bp = createDefaultBlueprint({
      name: 'Crown Beauty',
      templateId: 'noir-showcase',
      mediaVault: [
        { id: 'logo-1', url: 'https://example.com/crown-logo.png', name: 'Crown Logo', type: 'gallery', source: 'upload', addedAt: new Date().toISOString() },
      ],
    });

    // Set brand logo from Media Vault photo #1 via MCP tool
    const logoRes = executeBlueprintMcpTool('update_business_profile', { logoPhotoNumber: 1 }, bp);
    expect(logoRes.ok).toBe(true);
    bp = logoRes.blueprint;
    expect(bp.profile.logoUrl).toBe('https://example.com/crown-logo.png');

    // Inject {{brand_logo:44}} into hero_above
    const slotRes = executeBlueprintMcpTool('inject_slot', { slot: 'hero_above', html: '<div>{{brand_logo:44}}</div>' }, bp);
    expect(slotRes.ok).toBe(true);
    bp = slotRes.blueprint;

    for (const tpl of ['editorial-atelier', 'noir-showcase', 'modern-studio'] as const) {
      const rendered = renderTemplateEngine(tpl, bp);
      expect(rendered.html).toContain('https://example.com/crown-logo.png');
      expect(rendered.html).toContain('data-cuzmify-img-role="logo"');
    }

    const noirRender = renderTemplateEngine('noir-showcase', bp);
    expect(noirRender.html).toContain('height:44px;');

    // Removing logoUrl clears it cleanly
    const clearRes = executeBlueprintMcpTool('update_business_profile', { logoUrl: '' }, bp);
    expect(clearRes.ok).toBe(true);
    expect(clearRes.blueprint.profile.logoUrl).toBeUndefined();
  });
});
