import { describe, it, expect } from 'vitest';
import {
  buildPublicSiteFaqJsonLd,
  buildPublicSiteJsonLd,
  buildPublicSiteMetadata,
  buildPublicSubPageJsonLd,
  serializeJsonLd,
} from '@/lib/seo-metadata';
import { createDefaultBlueprint } from '@/core/blueprint-schema';

describe('Dynamic WhatsApp / Instagram OG Share Metadata', () => {
  it('always includes a 1200x630 dynamic preview-image OG card even when mediaVault is empty or base64', () => {
    const bp = {
      profile: {
        name: 'Tolu Artistry',
        city: 'Lagos',
        tagline: 'Bridal & editorial makeup artistry',
      },
      mediaVault: [
        {
          id: 'mv-1',
          url: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
          type: 'hero',
        },
      ],
    };

    const meta = buildPublicSiteMetadata({
      id: 'site_abc123',
      name: 'Tolu Artistry',
      subdomain: 'tolu-artistry',
      category: 'Beauty & Makeup',
      blueprintData: JSON.stringify(bp),
      updatedAt: new Date('2026-12-08T10:00:00Z'),
    });

    const ogImages = (meta.openGraph?.images ?? []) as Array<{ url: string; width?: number; height?: number }>;
    expect(ogImages.length).toBe(1);
    expect(ogImages[0].url).toContain('/api/sites/site_abc123/preview-image?v=');
    expect(ogImages[0].width).toBe(1200);
    expect(ogImages[0].height).toBe(630);
    expect((meta.twitter as { card?: string } | undefined)?.card).toBe('summary_large_image');
  });

  it('respects an explicit user-supplied seo.ogImageUrl override when configured', () => {
    const bp = {
      seo: {
        ogImageUrl: 'https://cdn.example.com/custom-share-card.png',
      },
    };

    const meta = buildPublicSiteMetadata({
      id: 'site_xyz789',
      name: 'Studio Noir',
      subdomain: 'studio-noir',
      blueprintData: JSON.stringify(bp),
    });

    const ogImages = (meta.openGraph?.images ?? []) as Array<{ url: string }>;
    expect(ogImages[0].url).toBe('https://cdn.example.com/custom-share-card.png');
  });
});

describe('Automatic Rich JSON-LD Structured Data for User Sites', () => {
  it('auto-infers niche schema type, emits service & product offers, socials sameAs, reviews, and FAQPage', () => {
    const bp = createDefaultBlueprint({
      name: 'Nivea Visuals',
      nicheId: 'photography_media',
      currency: 'NGN',
    });
    bp.profile.city = 'Lagos';
    bp.profile.country = 'Nigeria';
    bp.profile.email = 'hello@niveavisuals.com';
    bp.profile.logoUrl = 'https://cdn.example.com/nivea-logo.png';
    bp.profile.socialLinks = [
      { platform: 'instagram', url: 'https://instagram.com/niveavisuals' },
      { platform: 'tiktok', url: 'https://tiktok.com/@niveavisuals' },
    ];
    bp.modules.services.items = [
      {
        id: 'srv_1',
        name: 'Signature Shoot',
        description: '2-hour editorial session',
        price: 45000,
        priceMode: 'fixed',
        durationMinutes: 120,
        locationType: 'in_studio',
        enabled: true,
      },
    ];
    bp.modules.products = {
      enabled: true,
      currency: 'NGN',
      items: [
        {
          id: 'prod_1',
          name: 'LUT Pack Vol. 1',
          description: 'Cinema color grading pack',
          price: 15000,
          inStock: true,
          enabled: true,
        },
      ],
    };
    bp.testimonials = [
      {
        id: 't_1',
        clientName: 'Amara O.',
        roleOrEvent: 'Bridal Client',
        quote: 'Every single frame looked like cinema.',
      },
    ];
    bp.faqs = [
      {
        id: 'f_1',
        question: 'How far ahead should I book?',
        answer: 'At least 48 hours before your shoot date.',
      },
    ];

    const siteRec = {
      id: 'site_nivea',
      name: 'Nivea Visuals',
      subdomain: 'nivea',
      category: 'Photography & Videography',
      blueprintData: JSON.stringify(bp),
    };

    const businessLd = buildPublicSiteJsonLd(siteRec);
    expect(businessLd['@type']).toBe('PhotographyBusiness');
    expect(businessLd.logo).toBe('https://cdn.example.com/nivea-logo.png');
    expect(businessLd.sameAs).toContain('https://instagram.com/niveavisuals');
    expect(businessLd.sameAs).toContain('https://tiktok.com/@niveavisuals');
    expect(businessLd.hasOfferCatalog.itemListElement).toHaveLength(2);
    expect(businessLd.hasOfferCatalog.itemListElement[0].price).toBe(45000);
    expect(businessLd.hasOfferCatalog.itemListElement[1].itemOffered['@type']).toBe('Product');
    expect(businessLd.review).toHaveLength(1);
    expect(businessLd.review[0].author.name).toBe('Amara O.');
    // Never fabricates aggregateRating when testimonials have no numeric rating
    expect(businessLd.aggregateRating).toBeUndefined();

    const faqLd = buildPublicSiteFaqJsonLd(siteRec);
    expect(faqLd?.['@type']).toBe('FAQPage');
    expect(faqLd?.mainEntity).toHaveLength(1);
    expect(faqLd?.mainEntity[0].name).toBe('How far ahead should I book?');

    const subPageLd = buildPublicSubPageJsonLd(siteRec, {
      id: 'pg_about',
      slug: 'about',
      title: 'About Us',
      navLabel: 'About',
      showInNav: true,
      sections: [],
    });
    expect(subPageLd['@graph'][0]['@type']).toBe('WebPage');
    expect(subPageLd['@graph'][1]['@type']).toBe('BreadcrumbList');

    // Safely escapes closing script characters
    expect(serializeJsonLd({ text: '</script><alert>' })).not.toContain('</script>');
  });
});
