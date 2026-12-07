import { describe, it, expect, vi, beforeEach } from 'vitest';

const findUniqueMock = vi.fn();

vi.mock('@/lib/prisma', () => ({
  prisma: {
    site: {
      findUnique: (...args: unknown[]) => findUniqueMock(...args),
    },
  },
}));

import {
  sanitizeSubdomainSlug,
  resolveUniqueSubdomain,
  isSubdomainUniqueError,
} from '@/lib/subdomain';

describe('Subdomain Slug & Collision Resolution', () => {
  beforeEach(() => {
    findUniqueMock.mockReset();
  });

  it('sanitizes business names into clean DNS-safe slugs', () => {
    expect(sanitizeSubdomainSlug('Hope Luxury Artistry!')).toBe('hope-luxury-artistry');
    expect(sanitizeSubdomainSlug('   Tolu   &  Co.  ')).toBe('tolu-co');
    expect(sanitizeSubdomainSlug('###')).toBe('studio');
    expect(sanitizeSubdomainSlug('api')).toBe('api-site');
    expect(sanitizeSubdomainSlug('www')).toBe('www-site');
  });

  it('returns the clean base slug when unclaimed', async () => {
    findUniqueMock.mockResolvedValueOnce(null);
    const sub = await resolveUniqueSubdomain('Glam Studio');
    expect(sub).toBe('glam-studio');
  });

  it('auto-appends numeric suffixes when subdomain is already owned by another site', async () => {
    findUniqueMock
      .mockResolvedValueOnce({ id: 'site_other_1' }) // glam-studio taken
      .mockResolvedValueOnce({ id: 'site_other_2' }) // glam-studio-2 taken
      .mockResolvedValueOnce(null); // glam-studio-3 free

    const sub = await resolveUniqueSubdomain('Glam Studio');
    expect(sub).toBe('glam-studio-3');
  });

  it('preserves a site’s own subdomain when excludeSiteId matches', async () => {
    findUniqueMock.mockResolvedValueOnce({ id: 'site_mine' });
    const sub = await resolveUniqueSubdomain('Glam Studio', 'site_mine');
    expect(sub).toBe('glam-studio');
  });

  it('detects Prisma P2002 subdomain unique errors accurately', () => {
    expect(isSubdomainUniqueError({ code: 'P2002', meta: { target: ['subdomain'] } })).toBe(true);
    expect(isSubdomainUniqueError({ code: 'P2002', meta: { target: ['email'] } })).toBe(false);
    expect(isSubdomainUniqueError({ code: 'P2025' })).toBe(false);
  });
});
