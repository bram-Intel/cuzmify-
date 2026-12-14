/**
 * Single source of truth for canonical public website URLs shown to users,
 * SEO metadata, Studio preview bars, Dashboard cards, and AI / MCP responses.
 *
 * Always prefers `customDomain` (when configured) or `<subdomain>.cuzmify.com`
 * instead of exposing internal `/s/<subdomain>` rewrite paths.
 */

export const DEFAULT_PUBLIC_ROOT_DOMAIN = 'cuzmify.com';

export function getPublicRootDomain(): string {
  const configured = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
  return configured || DEFAULT_PUBLIC_ROOT_DOMAIN;
}

export function normalizePublicSubdomain(raw?: string | null): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function resolveDisplaySiteDomain(opts: {
  subdomain?: string | null;
  customDomain?: string | null;
  domainVerified?: boolean | null;
  fallbackName?: string | null;
  fallbackId?: string | null;
}): string {
  const custom = (opts.customDomain || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
  if (custom && opts.domainVerified !== false) {
    return custom;
  }

  const rootDomain = getPublicRootDomain();
  const sub =
    normalizePublicSubdomain(opts.subdomain) ||
    normalizePublicSubdomain(opts.fallbackName?.replace(/[^a-z0-9]/gi, ''));
  if (sub) {
    return `${sub}.${rootDomain}`;
  }

  if (opts.fallbackId?.trim()) {
    return `${rootDomain}/site/${encodeURIComponent(opts.fallbackId.trim())}`;
  }

  return rootDomain;
}

export function resolveCanonicalSiteUrl(opts: {
  subdomain?: string | null;
  customDomain?: string | null;
  domainVerified?: boolean | null;
  fallbackName?: string | null;
  fallbackId?: string | null;
}): string | null {
  const custom = (opts.customDomain || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
  if (custom && opts.domainVerified !== false) {
    return `https://${custom}`;
  }

  const rootDomain = getPublicRootDomain();
  const sub =
    normalizePublicSubdomain(opts.subdomain) ||
    normalizePublicSubdomain(opts.fallbackName?.replace(/[^a-z0-9]/gi, ''));
  if (sub) {
    return `https://${sub}.${rootDomain}`;
  }

  if (opts.fallbackId?.trim()) {
    return `https://${rootDomain}/site/${encodeURIComponent(opts.fallbackId.trim())}`;
  }

  return null;
}
