export interface CachedDnsRecordItem {
  type: 'A' | 'CNAME' | 'TXT';
  host: string;
  value: string;
  note?: string;
}

export interface CachedDomainOrderRow {
  id: string;
  reference: string;
  domain: string;
  orderType?: string;
  status: string;
  chargedNgnMajor: number;
  expiresAt?: string | null;
  errorMessage?: string | null;
  createdAt: string;
}

export interface CachedActiveDomainRegistrationInfo {
  orderId: string;
  domain: string;
  expiresAt: string | null;
  daysLeft: number | null;
  estimatedRenewalNgn: number;
  isExpiringSoon: boolean;
  isUrgent: boolean;
  isExpired: boolean;
}

export interface DomainPanelCacheEntry {
  plan: 'free' | 'pro';
  siteId: string;
  customDomain: string | null;
  verified: boolean;
  dnsRecords?: CachedDnsRecordItem[];
  nameservers?: string[];
  orders?: CachedDomainOrderRow[];
  activeRegistration?: CachedActiveDomainRegistrationInfo | null;
}

export const domainPanelCache = new Map<string, DomainPanelCacheEntry>();

export function getCachedDomainPlan(siteId: string): 'free' | 'pro' | undefined {
  return domainPanelCache.get(siteId)?.plan;
}

export function primeDomainPanelCache(
  siteId: string,
  patch: Partial<DomainPanelCacheEntry> & { plan?: 'free' | 'pro' }
): void {
  if (!siteId) return;
  const prev = domainPanelCache.get(siteId);
  const next: DomainPanelCacheEntry = {
    plan: patch.plan ?? prev?.plan ?? 'free',
    siteId: patch.siteId ?? prev?.siteId ?? siteId,
    customDomain: patch.customDomain !== undefined ? patch.customDomain : prev?.customDomain ?? null,
    verified: patch.verified !== undefined ? patch.verified : prev?.verified ?? false,
    dnsRecords: patch.dnsRecords ?? prev?.dnsRecords,
    nameservers: patch.nameservers ?? prev?.nameservers,
    orders: patch.orders ?? prev?.orders,
    activeRegistration:
      patch.activeRegistration !== undefined ? patch.activeRegistration : prev?.activeRegistration,
  };
  domainPanelCache.set(siteId, next);
  if (next.siteId && next.siteId !== siteId) {
    domainPanelCache.set(next.siteId, next);
  }
}
