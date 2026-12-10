import { prisma } from '@/lib/prisma';
import { notifyCreatorEvent } from '@/lib/push-server';

export const VERCEL_FALLBACK_APEX_IP = '76.76.21.21';
export const VERCEL_FALLBACK_CNAME = 'cname.vercel-dns.com';
export const VERCEL_NAMESERVERS = ['ns1.vercel-dns.com', 'ns2.vercel-dns.com'] as const;

export const POPULAR_SEARCH_TLDS = ['com', 'studio', 'co', 'shop', 'art', 'online', 'net'] as const;

export interface DomainPricingConfig {
  markupUsd: number;
  fxRateNgn: number;
}

export interface ComputedDomainPrice {
  wholesaleUsd: number;
  markupUsd: number;
  fxRateNgn: number;
  retailUsd: number;
  retailNgn: number;
  renewalUsd: number | null;
  renewalNgn: number | null;
}

export interface DomainSearchResultItem {
  domain: string;
  available: boolean;
  premium: boolean;
  years: number;
  wholesaleUsd: number | null;
  retailUsd: number | null;
  retailNgn: number | null;
  renewalNgn: number | null;
  isNigerianTld: boolean;
}

export interface DnsRecordSpec {
  type: 'A' | 'CNAME' | 'TXT';
  host: string;
  value: string;
  note: string;
}

export interface RegistrantContactInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address1: string;
  city: string;
  state: string;
  zip: string;
  country: string; // 2-letter ISO code e.g. NG, US, GB
}

export function getDomainPricingConfig(): DomainPricingConfig {
  const rawMarkup = Number(process.env.DOMAIN_MARKUP_USD);
  const rawFx = Number(process.env.DOMAIN_USD_NGN_RATE);
  return {
    markupUsd: Number.isFinite(rawMarkup) && rawMarkup >= 0 ? rawMarkup : 4,
    fxRateNgn: Number.isFinite(rawFx) && rawFx >= 500 ? rawFx : 1650,
  };
}

/**
 * Computes transparent Cuzmify retail pricing (USD + NGN rounded to nearest ₦100)
 * from a live Vercel Registrar wholesale USD quote.
 */
export function computeCuzmifyDomainPrice(
  wholesaleUsd: number,
  renewalUsd?: number | null,
  cfg: DomainPricingConfig = getDomainPricingConfig()
): ComputedDomainPrice {
  const safeWholesale = Math.max(0, Number(wholesaleUsd) || 0);
  const retailUsd = Number((safeWholesale + cfg.markupUsd).toFixed(2));
  const retailNgn = Math.ceil((retailUsd * cfg.fxRateNgn) / 100) * 100;

  const hasRenewal = typeof renewalUsd === 'number' && Number.isFinite(renewalUsd) && renewalUsd > 0;
  const renewalNgn = hasRenewal
    ? Math.ceil(((renewalUsd! + cfg.markupUsd) * cfg.fxRateNgn) / 100) * 100
    : null;

  return {
    wholesaleUsd: safeWholesale,
    markupUsd: cfg.markupUsd,
    fxRateNgn: cfg.fxRateNgn,
    retailUsd,
    retailNgn,
    renewalUsd: hasRenewal ? renewalUsd! : null,
    renewalNgn,
  };
}

export function normalizeDomainInput(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '')
    .replace(/\s+/g, '');
}

export function isNigerianTldDomain(domain: string): boolean {
  const d = normalizeDomainInput(domain);
  return d.endsWith('.ng') || d.endsWith('.com.ng') || d.endsWith('.org.ng') || d.endsWith('.net.ng');
}

/**
 * Generates up to 8 exact candidate domain names for Vercel Registrar batch search.
 */
export function buildCandidateDomains(rawQuery: string): {
  exactRequested: string | null;
  candidates: string[];
  nigerianTldRequested: string | null;
} {
  const cleaned = normalizeDomainInput(rawQuery);
  if (!cleaned) {
    return { exactRequested: null, candidates: [], nigerianTldRequested: null };
  }

  let nigerianTldRequested: string | null = null;
  let exactRequested: string | null = null;
  let baseLabel = '';

  if (cleaned.includes('.')) {
    const parts = cleaned.split('.').filter(Boolean);
    baseLabel = (parts[0] || '').replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '').slice(0, 48);
    if (isNigerianTldDomain(cleaned)) {
      nigerianTldRequested = cleaned;
    } else if (/^[a-z0-9-]+(\.[a-z]{2,})+$/.test(cleaned)) {
      exactRequested = cleaned;
    }
  } else {
    baseLabel = cleaned.replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '').slice(0, 48);
  }

  if (!baseLabel || baseLabel.length < 2) {
    return { exactRequested, candidates: exactRequested ? [exactRequested] : [], nigerianTldRequested };
  }

  const seen = new Set<string>();
  const out: string[] = [];
  const push = (d: string) => {
    if (d && !seen.has(d)) {
      seen.add(d);
      out.push(d);
    }
  };

  if (exactRequested) push(exactRequested);
  for (const tld of POPULAR_SEARCH_TLDS) {
    push(`${baseLabel}.${tld}`);
  }

  return {
    exactRequested,
    candidates: out.slice(0, 8),
    nigerianTldRequested,
  };
}

export function getVercelApiCredentials() {
  return {
    token: (process.env.VERCEL_TOKEN || process.env.VERCEL_AUTH_TOKEN || '').trim(),
    projectId: (process.env.VERCEL_PROJECT_ID || '').trim(),
    teamId: (process.env.VERCEL_TEAM_ID || '').trim(),
  };
}

function teamQuerySuffix(teamId: string): string {
  return teamId ? `?teamId=${encodeURIComponent(teamId)}` : '';
}

/**
 * Public unauthenticated domain availability + live pricing via Vercel Registrar API.
 */
export async function searchVercelRegistrarDomains(
  domains: string[]
): Promise<DomainSearchResultItem[]> {
  if (!domains || domains.length === 0) return [];
  const cfg = getDomainPricingConfig();

  const res = await fetch('https://api.vercel.com/v1/registrar/domains/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ domains: domains.slice(0, 20) }),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Domain search service unavailable (${res.status}).`);
  }

  const data = await res.json();
  const rows: any[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.domains)
      ? data.domains
      : Array.isArray(data?.results)
        ? data.results
        : [];

  return rows.map((row) => {
    const dom = String(row?.domain || row?.name || '').toLowerCase();
    const available = Boolean(row?.available);
    const premium = Boolean(row?.premium);
    const years = typeof row?.years === 'number' && row.years >= 1 ? row.years : 1;
    const rawPrice = typeof row?.price === 'number' ? row.price : Number(row?.price);
    const rawRenewal = typeof row?.renewalPrice === 'number' ? row.renewalPrice : Number(row?.renewalPrice);
    const hasPrice = Number.isFinite(rawPrice) && rawPrice > 0;
    const pricing = hasPrice
      ? computeCuzmifyDomainPrice(rawPrice, Number.isFinite(rawRenewal) && rawRenewal > 0 ? rawRenewal : null, cfg)
      : null;

    return {
      domain: dom,
      available,
      premium,
      years,
      wholesaleUsd: pricing ? pricing.wholesaleUsd : null,
      retailUsd: pricing ? pricing.retailUsd : null,
      retailNgn: pricing ? pricing.retailNgn : null,
      renewalNgn: pricing ? pricing.renewalNgn : null,
      isNigerianTld: isNigerianTldDomain(dom),
    };
  });
}

/**
 * Fetches authoritative DNS records & ownership verification records directly from Vercel
 * for a connected project domain (never blindly relying on a hardcoded IP when Vercel returns one).
 */
export async function fetchVercelDomainRecordsAndStatus(domain: string): Promise<{
  verifiedOnVercel: boolean;
  misconfigured: boolean | null;
  dnsRecords: DnsRecordSpec[];
  nameservers: string[];
}> {
  const { token, projectId, teamId } = getVercelApiCredentials();
  const defaultRecords: DnsRecordSpec[] = [
    { type: 'A', host: '@', value: VERCEL_FALLBACK_APEX_IP, note: 'Root domain' },
    { type: 'CNAME', host: 'www', value: VERCEL_FALLBACK_CNAME, note: 'www subdomain' },
  ];

  if (!token) {
    return {
      verifiedOnVercel: false,
      misconfigured: null,
      dnsRecords: defaultRecords,
      nameservers: [...VERCEL_NAMESERVERS],
    };
  }

  const tq = teamQuerySuffix(teamId);
  let verifiedOnVercel = false;
  let misconfigured: boolean | null = null;
  let recommendedIp = VERCEL_FALLBACK_APEX_IP;
  let recommendedCname = VERCEL_FALLBACK_CNAME;
  const extraTxtRecords: DnsRecordSpec[] = [];

  try {
    const cfgRes = await fetch(
      `https://api.vercel.com/v6/domains/${encodeURIComponent(domain)}/config${tq}`,
      { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' }
    );
    if (cfgRes.ok) {
      const cfg = await cfgRes.json();
      if (typeof cfg?.misconfigured === 'boolean') {
        misconfigured = cfg.misconfigured;
        if (!cfg.misconfigured) verifiedOnVercel = true;
      }
      const ipv4 = cfg?.recommendedIPv4?.[0]?.value?.[0];
      if (typeof ipv4 === 'string' && ipv4.trim()) {
        recommendedIp = ipv4.trim();
      }
      const cname = cfg?.recommendedCNAME?.[0]?.value;
      if (typeof cname === 'string' && cname.trim()) {
        recommendedCname = cname.trim().replace(/\.$/, '');
      }
    }
  } catch {}

  if (projectId) {
    try {
      const projDomRes = await fetch(
        `https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}/domains/${encodeURIComponent(domain)}${tq}`,
        { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' }
      );
      if (projDomRes.ok) {
        const pd = await projDomRes.json();
        if (pd?.verified === true && misconfigured !== true) {
          verifiedOnVercel = true;
        }
        if (Array.isArray(pd?.verification)) {
          for (const v of pd.verification) {
            if (v?.type === 'TXT' && v?.domain && v?.value) {
              extraTxtRecords.push({
                type: 'TXT',
                host: String(v.domain).replace(`.${domain}`, '') || '_vercel',
                value: String(v.value),
                note: 'Ownership verification',
              });
            }
          }
        }
      }
    } catch {}
  }

  return {
    verifiedOnVercel,
    misconfigured,
    dnsRecords: [
      { type: 'A', host: '@', value: recommendedIp, note: 'Root domain (keeps your email safe)' },
      { type: 'CNAME', host: 'www', value: recommendedCname, note: 'www subdomain' },
      ...extraTxtRecords,
    ],
    nameservers: [...VERCEL_NAMESERVERS],
  };
}

export async function addDomainToVercelProject(domain: string): Promise<{ ok: boolean; verificationRecords: DnsRecordSpec[] }> {
  const { token, projectId, teamId } = getVercelApiCredentials();
  if (!token || !projectId) return { ok: false, verificationRecords: [] };
  const tq = teamQuerySuffix(teamId);
  let ok = false;
  const verificationRecords: DnsRecordSpec[] = [];

  for (const dom of [domain, `www.${domain}`]) {
    try {
      const vRes = await fetch(
        `https://api.vercel.com/v10/projects/${encodeURIComponent(projectId)}/domains${tq}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ name: dom }),
        }
      );
      if (vRes.ok || vRes.status === 409) {
        ok = true;
      }
      if (vRes.ok && dom === domain) {
        const body = await vRes.json().catch(() => null);
        if (Array.isArray(body?.verification)) {
          for (const v of body.verification) {
            if (v?.type === 'TXT' && v?.domain && v?.value) {
              verificationRecords.push({
                type: 'TXT',
                host: String(v.domain).replace(`.${domain}`, '') || '_vercel',
                value: String(v.value),
                note: 'Ownership verification',
              });
            }
          }
        }
      }
    } catch {}
  }

  return { ok, verificationRecords };
}

export async function removeDomainFromVercelProject(domain: string): Promise<boolean> {
  const { token, projectId, teamId } = getVercelApiCredentials();
  if (!token || !projectId) return false;
  const tq = teamQuerySuffix(teamId);
  let removed = false;
  for (const dom of [domain, `www.${domain}`]) {
    try {
      const res = await fetch(
        `https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}/domains/${encodeURIComponent(dom)}${tq}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.ok || res.status === 404) removed = true;
    } catch {}
  }
  return removed;
}

/**
 * Purchases a domain via Vercel Registrar API (`POST /v1/registrar/domains/{domain}/buy`)
 * with strict `expectedPrice` quote lock and `autoRenew: false` so Cuzmify controls renewals.
 */
export async function purchaseDomainOnVercelRegistrar(params: {
  domain: string;
  expectedPriceUsd: number;
  years?: number;
  contact: RegistrantContactInfo;
}): Promise<{ ok: boolean; orderId?: string; error?: string }> {
  const { token, teamId } = getVercelApiCredentials();
  if (!token) {
    return {
      ok: false,
      error: 'VERCEL_TOKEN is not configured on the server for automated registrar provisioning.',
    };
  }

  const tq = teamQuerySuffix(teamId);
  try {
    const res = await fetch(
      `https://api.vercel.com/v1/registrar/domains/${encodeURIComponent(params.domain)}/buy${tq}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          autoRenew: false,
          years: params.years || 1,
          expectedPrice: params.expectedPriceUsd,
          contactInformation: {
            firstName: params.contact.firstName,
            lastName: params.contact.lastName,
            email: params.contact.email,
            phone: params.contact.phone,
            address1: params.contact.address1,
            city: params.contact.city,
            state: params.contact.state,
            zip: params.contact.zip,
            country: params.contact.country.toUpperCase().slice(0, 2),
          },
        }),
      }
    );

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        ok: false,
        error: data?.error?.message || data?.message || `Registrar purchase rejected (${res.status}).`,
      };
    }

    const orderId = String(data?.orderId || data?.id || data?.order?.id || '');
    return { ok: true, orderId: orderId || undefined };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Network error while calling Vercel Registrar API.' };
  }
}

/**
 * Idempotent fulfillment called once KoraPay confirms payment for a DomainOrder (`czdom_*`).
 * Locks status pending_payment -> provisioning so duplicate webhooks can NEVER double-buy.
 */
export async function fulfillDomainOrderPayment(reference: string): Promise<{
  handled: boolean;
  status?: string;
  domain?: string;
  siteId?: string;
  error?: string;
}> {
  const existing = await prisma.domainOrder.findUnique({ where: { reference } });
  if (!existing) return { handled: false };

  if (existing.status === 'active') {
    return { handled: true, status: 'active', domain: existing.domain, siteId: existing.siteId };
  }

  // Atomic lock: only one worker transitions pending_payment -> provisioning
  const lock = await prisma.domainOrder.updateMany({
    where: { id: existing.id, status: 'pending_payment' },
    data: { status: 'provisioning' },
  });
  if (lock.count === 0) {
    return { handled: true, status: existing.status, domain: existing.domain, siteId: existing.siteId };
  }

  let contact: RegistrantContactInfo;
  try {
    contact = JSON.parse(existing.registrantJson) as RegistrantContactInfo;
  } catch {
    contact = {
      firstName: 'Cuzmify',
      lastName: 'Creator',
      email: 'support@cuzmify.com',
      phone: '+2348000000000',
      address1: '1 Creator Way',
      city: 'Lagos',
      state: 'LA',
      zip: '100001',
      country: 'NG',
    };
  }

  const buy = await purchaseDomainOnVercelRegistrar({
    domain: existing.domain,
    expectedPriceUsd: existing.wholesaleUsd,
    years: existing.years,
    contact,
  });

  if (!buy.ok) {
    await prisma.domainOrder.update({
      where: { id: existing.id },
      data: {
        status: 'provisioning_failed',
        errorMessage: buy.error || 'Domain registrar provisioning failed.',
      },
    });
    await notifyCreatorEvent({
      userId: existing.userId,
      type: 'billing',
      title: `Domain Setup Needs Attention — ${existing.domain}`,
      message: `Your payment for ${existing.domain} was received, but registrar provisioning paused (${buy.error || 'temporarily unavailable'}). Our team has been alerted to complete or refund your order.`,
      actionUrl: `/studio?siteId=${encodeURIComponent(existing.siteId)}`,
      actionText: 'View Status',
    }).catch(() => {});
    return {
      handled: true,
      status: 'provisioning_failed',
      domain: existing.domain,
      siteId: existing.siteId,
      error: buy.error,
    };
  }

  // Attach purchased domain to Cuzmify Vercel project & link to user's site
  await addDomainToVercelProject(existing.domain);

  const now = new Date();
  const expiresAt = new Date(now.getTime() + existing.years * 365 * 24 * 60 * 60 * 1000);

  await prisma.$transaction([
    prisma.domainOrder.update({
      where: { id: existing.id },
      data: {
        status: 'active',
        vercelOrderId: buy.orderId || null,
        provisionedAt: now,
        expiresAt,
        errorMessage: null,
      },
    }),
    prisma.site.update({
      where: { id: existing.siteId },
      data: {
        customDomain: existing.domain,
        domain: existing.domain,
        domainVerified: true,
        liveUrl: `https://${existing.domain}`,
        status: 'live',
      },
    }),
  ]);

  await notifyCreatorEvent({
    userId: existing.userId,
    type: 'billing',
    title: `${existing.domain} is Now Live!`,
    message: `Your new custom domain ${existing.domain} has been registered, SSL-secured, and connected to your Cuzmify website automatically.`,
    actionUrl: `https://${existing.domain}`,
    actionText: 'Visit Live Site',
  }).catch(() => {});

  return {
    handled: true,
    status: 'active',
    domain: existing.domain,
    siteId: existing.siteId,
  };
}
