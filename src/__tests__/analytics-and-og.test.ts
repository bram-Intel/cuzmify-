import { describe, it, expect } from 'vitest';
import { buildPublicSiteMetadata } from '@/lib/seo-metadata';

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
