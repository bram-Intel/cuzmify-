import { prisma } from '@/lib/prisma';

const RESERVED_SUBDOMAINS = new Set([
  'www',
  'api',
  'app',
  'studio',
  'admin',
  'mail',
  'smtp',
  'cuzmify',
  'support',
  'billing',
  'docs',
  'help',
  'auth',
  'login',
  'dashboard',
  'onboarding',
  'editor',
  'mcp',
  'static',
  'assets',
  'cdn',
]);

/**
 * Normalizes an arbitrary business name or user-provided slug into a DNS-safe
 * lowercase subdomain label (max 28 chars, alphanumeric + single internal hyphens).
 */
export function sanitizeSubdomainSlug(raw?: string | null): string {
  const cleaned = (raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28)
    .replace(/-$/g, '');

  if (!cleaned) return 'studio';
  if (RESERVED_SUBDOMAINS.has(cleaned)) {
    return `${cleaned}-site`.slice(0, 28);
  }
  return cleaned;
}

function randomSuffix(length = 4): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

/**
 * Resolves a guaranteed-available subdomain slug against the Site table.
 * When `excludeSiteId` is provided (updating an existing site), the site's own
 * current subdomain is treated as available so normal saves never rename it.
 */
export async function resolveUniqueSubdomain(
  desired: string,
  excludeSiteId?: string
): Promise<string> {
  const base = sanitizeSubdomainSlug(desired);

  const isTaken = async (candidate: string): Promise<boolean> => {
    const existing = await prisma.site.findUnique({
      where: { subdomain: candidate },
      select: { id: true },
    });
    if (!existing) return false;
    if (excludeSiteId && existing.id === excludeSiteId) return false;
    return true;
  };

  if (!(await isTaken(base))) {
    return base;
  }

  const trimmedBase = base.slice(0, 23).replace(/-$/g, '') || 'studio';
  for (let i = 2; i <= 10; i++) {
    const candidate = `${trimmedBase}-${i}`;
    if (!(await isTaken(candidate))) {
      return candidate;
    }
  }

  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = `${trimmedBase}-${randomSuffix(4)}`;
    if (!(await isTaken(candidate))) {
      return candidate;
    }
  }

  return `${trimmedBase.slice(0, 18)}-${Date.now().toString(36).slice(-6)}`;
}

/**
 * Returns true if a Prisma error is a P2002 unique constraint error on `subdomain`.
 */
export function isSubdomainUniqueError(err: unknown): boolean {
  const e = err as { code?: string; meta?: { target?: unknown } } | null;
  if (!e || e.code !== 'P2002') return false;
  const target = e.meta?.target;
  if (Array.isArray(target)) return target.includes('subdomain');
  if (typeof target === 'string') return target.includes('subdomain');
  return true;
}
