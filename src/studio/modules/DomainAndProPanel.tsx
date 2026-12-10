'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Globe,
  ShieldCheck,
  CheckCircle2,
  Crown,
  Loader2,
  Copy,
  RefreshCw,
  Tag,
  X,
  Search,
  ShoppingBag,
  Link2,
  AlertTriangle,
  ExternalLink,
  Trash2,
  Clock,
  RotateCcw,
} from 'lucide-react';
import { PRO_PRICING } from '@/lib/billing-constants';

interface DnsRecordItem {
  type: 'A' | 'CNAME' | 'TXT';
  host: string;
  value: string;
  note?: string;
}

interface DnsCheckDiagnostics {
  checkedAt: string;
  detectedIps: string[];
  detectedCnames: string[];
  detectedNs: string[];
  message: string;
}

interface SearchResultRow {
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

interface DomainOrderRow {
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

interface ActiveDomainRegistrationInfo {
  orderId: string;
  domain: string;
  expiresAt: string | null;
  daysLeft: number | null;
  estimatedRenewalNgn: number;
  isExpiringSoon: boolean;
  isUrgent: boolean;
  isExpired: boolean;
}

interface DomainPanelCacheEntry {
  plan: 'free' | 'pro';
  siteId: string;
  customDomain: string | null;
  verified: boolean;
  dnsRecords?: DnsRecordItem[];
  nameservers?: string[];
  orders?: DomainOrderRow[];
  activeRegistration?: ActiveDomainRegistrationInfo | null;
}

const domainPanelCache = new Map<string, DomainPanelCacheEntry>();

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

export function DomainAndProPanel({
  siteId,
  businessName,
  initialPlan,
  onToast,
  onPlanChange,
}: {
  siteId: string;
  businessName: string;
  initialPlan?: 'free' | 'pro';
  onToast: (msg: string) => void;
  onPlanChange?: (plan: 'free' | 'pro') => void;
}) {
  const cached = domainPanelCache.get(siteId);
  const initialResolvedPlan: 'free' | 'pro' =
    initialPlan === 'pro' || cached?.plan === 'pro' ? 'pro' : 'free';

  const [plan, setPlan] = useState<'free' | 'pro'>(initialResolvedPlan);
  const [planHydrated, setPlanHydrated] = useState<boolean>(
    initialPlan !== undefined || Boolean(cached)
  );
  const [resolvedSiteId, setResolvedSiteId] = useState<string>(cached?.siteId || siteId);
  const [billingCycle, setBillingCycle] = useState<'annual' | 'monthly'>('annual');
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPromoInput, setShowPromoInput] = useState(false);
  const [promoDraft, setPromoDraft] = useState('');
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    label: string;
    finalAmountMajor: number;
    isFreeUnlock: boolean;
  } | null>(null);

  // Domain mode tabs: Buy new domain vs Connect existing (BYOD)
  const [domainTab, setDomainTab] = useState<'buy' | 'connect'>(cached?.customDomain ? 'connect' : 'buy');
  const [byodMethod, setByodMethod] = useState<'dns' | 'nameservers'>('dns');

  // Connected BYOD state
  const [domainInput, setDomainInput] = useState(cached?.customDomain || '');
  const [connectedDomain, setConnectedDomain] = useState<string | null>(cached?.customDomain || null);
  const [domainVerified, setDomainVerified] = useState(Boolean(cached?.verified));
  const [dnsRecords, setDnsRecords] = useState<DnsRecordItem[]>(
    cached?.dnsRecords && cached.dnsRecords.length > 0
      ? cached.dnsRecords
      : [
          { type: 'A', host: '@', value: '76.76.21.21', note: 'Root domain' },
          { type: 'CNAME', host: 'www', value: 'cname.vercel-dns.com', note: 'www subdomain' },
        ]
  );
  const [nameservers, setNameservers] = useState<string[]>(
    cached?.nameservers && cached.nameservers.length > 0
      ? cached.nameservers
      : ['ns1.vercel-dns.com', 'ns2.vercel-dns.com']
  );
  const [dnsCheck, setDnsCheck] = useState<DnsCheckDiagnostics | null>(null);
  const [recentOrders, setRecentOrders] = useState<DomainOrderRow[]>(cached?.orders || []);
  const [activeRegistration, setActiveRegistration] = useState<ActiveDomainRegistrationInfo | null>(
    cached?.activeRegistration || null
  );
  const [isRenewingDomain, setIsRenewingDomain] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [isConnectingDomain, setIsConnectingDomain] = useState(false);
  const [isDisconnectingDomain, setIsDisconnectingDomain] = useState(false);
  const [isCheckingDns, setIsCheckingDns] = useState(false);

  // Live Domain Store Search & Focused Checkout Sheet state
  const defaultSlug = (businessName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 24);
  const [searchQuery, setSearchQuery] = useState(defaultSlug);
  const [isSearchingDomains, setIsSearchingDomains] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResultRow[]>([]);
  const [nigerianTldNotice, setNigerianTldNotice] = useState<string | null>(null);
  const [selectedBuyDomain, setSelectedBuyDomain] = useState<SearchResultRow | null>(null);
  const [isCheckingOutDomain, setIsCheckingOutDomain] = useState(false);

  // ICANN Registrant form (auto-prefilled from signed-in owner profile)
  const [regFirstName, setRegFirstName] = useState('');
  const [regLastName, setRegLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regCity, setRegCity] = useState('Lagos');
  const [regState, setRegState] = useState('Lagos');
  const [regCountry, setRegCountry] = useState('NG');

  useEffect(() => {
    if (initialPlan !== undefined) {
      setPlan(initialPlan);
      setPlanHydrated(true);
    }
  }, [initialPlan]);

  const fetchDomainAndPlan = async (showUserFeedback = false) => {
    setIsCheckingDns(true);
    setErrorMsg(null);
    try {
      const qs = showUserFeedback
        ? `siteId=${encodeURIComponent(siteId)}`
        : `siteId=${encodeURIComponent(siteId)}&skipDnsLookup=1`;
      const res = await fetch(`/api/domains?${qs}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        const nextPlan: 'free' | 'pro' = data.plan === 'pro' ? 'pro' : 'free';
        setPlan(nextPlan);
        setPlanHydrated(true);
        if (nextPlan === 'pro') {
          onPlanChange?.('pro');
        }
        if (data.siteId) setResolvedSiteId(data.siteId);
        if (data.customDomain) {
          setConnectedDomain(data.customDomain);
          setDomainInput(data.customDomain);
          if (!showUserFeedback && !cached?.customDomain) setDomainTab('connect');
        } else {
          setConnectedDomain(null);
        }
        if (Array.isArray(data.dnsRecords) && data.dnsRecords.length > 0) {
          setDnsRecords(data.dnsRecords);
        }
        if (Array.isArray(data.nameservers) && data.nameservers.length > 0) {
          setNameservers(data.nameservers);
        }
        if (Array.isArray(data.orders)) {
          setRecentOrders(data.orders);
        }
        const nextActiveReg: ActiveDomainRegistrationInfo | null = data.activeDomainRegistration || null;
        setActiveRegistration(nextActiveReg);
        primeDomainPanelCache(siteId, {
          plan: nextPlan,
          siteId: data.siteId || siteId,
          customDomain: data.customDomain || null,
          verified: Boolean(data.verified),
          dnsRecords: Array.isArray(data.dnsRecords) ? data.dnsRecords : undefined,
          nameservers: Array.isArray(data.nameservers) ? data.nameservers : undefined,
          orders: Array.isArray(data.orders) ? data.orders : undefined,
          activeRegistration: nextActiveReg,
        });
        if (data.ownerDefaults) {
          const fullName = String(data.ownerDefaults.name || '').trim();
          const parts = fullName.split(/\s+/);
          setRegFirstName((prev) => prev || parts[0] || '');
          setRegLastName((prev) => prev || parts.slice(1).join(' ') || '');
          setRegEmail((prev) => prev || data.ownerDefaults.email || '');
          setRegPhone((prev) =>
            prev || (data.ownerDefaults.phone ? `+${String(data.ownerDefaults.phone).replace(/^\+/, '')}` : '')
          );
        }
        const isNowVerified = Boolean(data.verified);
        setDomainVerified(isNowVerified);
        if (data.dnsCheck) {
          setDnsCheck(data.dnsCheck);
        }
        if (showUserFeedback && data.customDomain) {
          onToast(
            isNowVerified
              ? `✓ ${data.customDomain} DNS verified & SSL active!`
              : `DNS checked: not live on ${data.customDomain} yet — see status below.`
          );
        }
      } else if (showUserFeedback) {
        onToast('Could not verify DNS right now. Try again in a moment.');
      }
    } catch {
      if (showUserFeedback) {
        onToast('Network error while checking DNS.');
      }
    } finally {
      setIsCheckingDns(false);
      setPlanHydrated(true);
    }
  };

  useEffect(() => {
    void fetchDomainAndPlan(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteId]);

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = promoDraft.trim().toUpperCase();
    if (!clean) return;
    setErrorMsg(null);
    setIsValidatingPromo(true);
    try {
      const res = await fetch('/api/billing/promo/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: clean, cycle: billingCycle }),
      });
      const data = await res.json();
      if (!res.ok || !data?.valid) {
        setAppliedPromo(null);
        setErrorMsg(data?.reason || 'Invalid or expired promo code.');
        return;
      }
      setAppliedPromo({
        code: data.code,
        label: data.label,
        finalAmountMajor: data.finalAmountMajor,
        isFreeUnlock: Boolean(data.isFreeUnlock),
      });
      onToast(`✓ Promo ${data.code} applied (${data.label})`);
    } catch {
      setErrorMsg('Could not validate promo code.');
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const handleKoraUpgrade = async () => {
    setErrorMsg(null);
    setIsUpgrading(true);
    try {
      const res = await fetch('/api/billing/upgrade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteId: resolvedSiteId,
          cycle: billingCycle,
          currency: 'NGN',
          action: 'kora',
          ...(appliedPromo ? { promoCode: appliedPromo.code } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not start upgrade.');
        return;
      }
      if (data.unlockedImmediately) {
        setPlan('pro');
        onPlanChange?.('pro');
        setAppliedPromo(null);
        setPromoDraft('');
        onToast(data.message || '✓ Cuzmify Pro unlocked!');
        return;
      }
      if (data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
        return;
      }
      if (data.gatewayConfigured === false || data.paystackConfigured === false) {
        setErrorMsg(data.message || 'Online checkout is temporarily unavailable. Please try again shortly.');
      }
    } catch {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setIsUpgrading(false);
    }
  };

  const handleConnectDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainInput.trim()) return;
    setErrorMsg(null);
    setIsConnectingDomain(true);
    try {
      const res = await fetch('/api/domains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteId: resolvedSiteId,
          customDomain: domainInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not connect domain.');
        return;
      }
      setConnectedDomain(data.customDomain);
      setDomainVerified(Boolean(data.verified));
      setDnsCheck(null);
      if (Array.isArray(data.dnsRecords) && data.dnsRecords.length > 0) {
        setDnsRecords(data.dnsRecords);
      }
      if (Array.isArray(data.nameservers) && data.nameservers.length > 0) {
        setNameservers(data.nameservers);
      }
      onToast(`✓ Added ${data.customDomain}! Point your DNS records below.`);
    } catch {
      setErrorMsg('Failed to connect domain.');
    } finally {
      setIsConnectingDomain(false);
    }
  };

  const handleDisconnectDomain = async () => {
    if (!connectedDomain || isDisconnectingDomain) return;
    setErrorMsg(null);
    setIsDisconnectingDomain(true);
    try {
      const res = await fetch(`/api/domains?siteId=${encodeURIComponent(resolvedSiteId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data.error || 'Could not disconnect domain.');
        return;
      }
      onToast(`Disconnected ${connectedDomain}`);
      setConnectedDomain(null);
      setDomainInput('');
      setDomainVerified(false);
      setDnsCheck(null);
    } catch {
      setErrorMsg('Network error disconnecting domain.');
    } finally {
      setIsDisconnectingDomain(false);
    }
  };

  const handleSearchDomains = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setErrorMsg(null);
    setSelectedBuyDomain(null);
    setIsSearchingDomains(true);
    try {
      const res = await fetch('/api/domains/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Domain search failed.');
        return;
      }
      setSearchResults(Array.isArray(data.results) ? data.results : []);
      setNigerianTldNotice(data.nigerianTldRequested || null);
    } catch {
      setErrorMsg('Could not reach domain search right now. Please try again.');
    } finally {
      setIsSearchingDomains(false);
    }
  };

  const handleBuyDomainCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBuyDomain) return;
    setErrorMsg(null);
    setIsCheckingOutDomain(true);
    try {
      const res = await fetch('/api/domains/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteId: resolvedSiteId,
          domain: selectedBuyDomain.domain,
          contact: {
            firstName: regFirstName.trim(),
            lastName: regLastName.trim(),
            email: regEmail.trim(),
            phone: regPhone.trim(),
            address1: regAddress.trim(),
            city: regCity.trim(),
            state: regState.trim(),
            country: regCountry.trim().toUpperCase() || 'NG',
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not start domain checkout.');
        return;
      }
      if (data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
      }
    } catch {
      setErrorMsg('Network error starting domain checkout.');
    } finally {
      setIsCheckingOutDomain(false);
    }
  };

  const handleOrderAction = async (order: DomainOrderRow, action: 'verify' | 'retry') => {
    setBusyOrderId(order.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/domains/orders/${encodeURIComponent(order.id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (data?.message) {
        onToast(data.message);
      } else if (!res.ok) {
        setErrorMsg(data?.error || 'Could not verify order right now.');
      }
      await fetchDomainAndPlan(false);
    } catch {
      onToast('Network error checking order.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCancelOrder = async (order: DomainOrderRow) => {
    setBusyOrderId(order.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/domains/orders/${encodeURIComponent(order.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data?.error || 'Could not cancel order.');
        return;
      }
      setRecentOrders((prev) => prev.filter((o) => o.id !== order.id));
      onToast(`Removed order for ${order.domain}`);
    } catch {
      onToast('Network error cancelling order.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleRenewDomain = async (domainName?: string) => {
    const targetDomain = domainName || activeRegistration?.domain;
    if (!targetDomain || isRenewingDomain) return;
    setIsRenewingDomain(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/domains/renew', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteId: resolvedSiteId || siteId,
          domain: targetDomain,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not start domain renewal checkout.');
        return;
      }
      if (data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
      }
    } catch {
      setErrorMsg('Network error starting domain renewal. Please try again.');
    } finally {
      setIsRenewingDomain(false);
    }
  };

  const activePrice = PRO_PRICING.NGN[billingCycle];

  const checkoutModal =
    selectedBuyDomain && selectedBuyDomain.retailNgn && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[100020] bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
            onClick={() => !isCheckingOutDomain && setSelectedBuyDomain(null)}
          >
            <form
              onSubmit={handleBuyDomainCheckout}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col animate-in slide-in-from-bottom duration-200"
            >
              {/* Modal Header */}
              <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#0D5771]">
                    Domain Registration • 1 Year + Free SSL
                  </p>
                  <h3 className="text-base font-extrabold text-slate-900 font-display truncate mt-0.5">
                    Register <span className="font-mono text-[#0D5771]">{selectedBuyDomain.domain}</span>
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={isCheckingOutDomain}
                  onClick={() => setSelectedBuyDomain(null)}
                  aria-label="Close registration sheet"
                  className="p-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Form Body */}
              <div className="p-5 overflow-y-auto space-y-4">
                <div className="p-3.5 rounded-2xl bg-[#0D5771]/5 border border-[#0D5771]/15 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-slate-900">Zero-Config Auto-Connect</p>
                    <p className="text-[11px] text-slate-600">
                      Paid in Naira via Kora · DNS &amp; HTTPS configured automatically
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-extrabold text-[#0D5771] font-display">
                      ₦{selectedBuyDomain.retailNgn.toLocaleString()}
                    </p>
                    <p className="text-[10px] font-mono text-slate-400">1st year</p>
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
                    {errorMsg}
                  </div>
                )}

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  ICANN requires real owner contact details to register your domain name legally in your name.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      First Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={regFirstName}
                      onChange={(e) => setRegFirstName(e.target.value)}
                      placeholder="First name"
                      className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Last Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={regLastName}
                      onChange={(e) => setRegLastName(e.target.value)}
                      placeholder="Last name"
                      className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Owner Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="+2348031234567"
                      className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Street Address *
                    </label>
                    <input
                      type="text"
                      required
                      value={regAddress}
                      onChange={(e) => setRegAddress(e.target.value)}
                      placeholder="e.g. 14 Admiralty Way, Lekki Phase 1"
                      className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      City *
                    </label>
                    <input
                      type="text"
                      required
                      value={regCity}
                      onChange={(e) => setRegCity(e.target.value)}
                      placeholder="Lagos"
                      className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        State *
                      </label>
                      <input
                        type="text"
                        required
                        value={regState}
                        onChange={(e) => setRegState(e.target.value)}
                        placeholder="Lagos"
                        className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Country *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={2}
                        value={regCountry}
                        onChange={(e) => setRegCountry(e.target.value.toUpperCase())}
                        placeholder="NG"
                        className="w-full px-3 py-2.5 text-xs font-mono uppercase bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Sticky Footer CTA */}
              <div className="p-4 bg-white border-t border-slate-200 shrink-0">
                <button
                  type="submit"
                  disabled={isCheckingOutDomain}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
                >
                  {isCheckingOutDomain ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-emerald-300" />
                  )}
                  <span>
                    {isCheckingOutDomain
                      ? 'Opening Secure Kora Checkout…'
                      : `Pay ₦${selectedBuyDomain.retailNgn.toLocaleString()} & Register ${selectedBuyDomain.domain}`}
                  </span>
                </button>
              </div>
            </form>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="space-y-6">
      {checkoutModal}

      <div>
        <h2 className="text-base font-extrabold text-slate-900 font-display">
          Custom Domain &amp; Cuzmify Pro
        </h2>
        <p className="text-xs text-slate-500 font-mono">
          Buy a brand-new domain in Naira with zero DNS setup, or connect a domain you already own
        </p>
      </div>

      {errorMsg && !selectedBuyDomain && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
          {errorMsg}
        </div>
      )}

      {/* 1. PLAN STATUS / PRO UPGRADE CARD */}
      {!planHydrated ? (
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3 animate-pulse">
          <div className="w-10 h-10 rounded-xl bg-slate-200 shrink-0" />
          <div className="space-y-2 flex-1">
            <div className="h-3.5 w-36 rounded bg-slate-200" />
            <div className="h-3 w-64 max-w-full rounded bg-slate-200/80" />
          </div>
        </div>
      ) : plan === 'pro' ? (
        <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-emerald-950 font-display">
                Cuzmify Pro Active
              </h3>
              <p className="text-xs text-emerald-800">
                Custom domain unlocked • &ldquo;Built with Cuzmify&rdquo; badge removed • Unlimited services
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-mono font-bold">
            PRO
          </span>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-mono font-bold mb-1.5">
                <Crown className="w-3 h-3" /> UPGRADE TO PRO
              </span>
              <h3 className="text-base font-extrabold text-slate-900 font-display">
                Look Like an Established Brand
              </h3>
              <p className="text-xs text-slate-500">
                Your site is free forever on <code className="font-mono text-[#0D5771]">yourname.cuzmify.com</code>. Upgrade anytime for your own domain.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(['annual', 'monthly'] as const).map((cyc) => {
              const info = PRO_PRICING.NGN[cyc];
              const active = billingCycle === cyc;
              return (
                <button
                  key={cyc}
                  type="button"
                  onClick={() => {
                    setBillingCycle(cyc);
                    setAppliedPromo(null);
                  }}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                    active ? 'border-2 border-[#0D5771] bg-[#0D5771]/4' : 'border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase font-mono text-slate-600">{cyc}</span>
                    {cyc === 'annual' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        Best Value
                      </span>
                    )}
                  </div>
                  <p className="text-lg font-extrabold text-slate-900 mt-1 font-display">{info.label}</p>
                </button>
              );
            })}
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> Connect or buy a custom .com / .com.ng domain + free SSL</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> Remove &ldquo;Built with Cuzmify&rdquo; badge</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> Unlimited services &amp; portfolio photos</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> Priority WhatsApp concierge setup help</li>
          </ul>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={isUpgrading}
              onClick={handleKoraUpgrade}
              className="w-full py-3.5 px-5 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-colors disabled:opacity-50"
            >
              {isUpgrading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crown className="w-4 h-4 text-amber-300" />}
              <span>
                {appliedPromo
                  ? appliedPromo.isFreeUnlock
                    ? `Unlock Pro Free (${appliedPromo.code})`
                    : `Upgrade to Pro — ₦${appliedPromo.finalAmountMajor.toLocaleString()} (${appliedPromo.label})`
                  : `Upgrade to Pro (${activePrice.label})`}
              </span>
            </button>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
              <p className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Instant activation via Card or Bank Transfer • Secured by Kora</span>
              </p>

              {appliedPromo ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono font-bold text-[10px]">
                  <Tag className="w-3 h-3" />
                  {appliedPromo.code} ({appliedPromo.label})
                  <button
                    type="button"
                    onClick={() => setAppliedPromo(null)}
                    aria-label="Remove promo code"
                    className="hover:text-emerald-950 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowPromoInput((v) => !v)}
                  className="text-[#0D5771] hover:underline font-semibold cursor-pointer"
                >
                  {showPromoInput ? 'Hide promo code' : 'Have a promo code?'}
                </button>
              )}
            </div>

            {showPromoInput && !appliedPromo && (
              <form onSubmit={handleApplyPromo} className="flex items-center gap-2 pt-1">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={promoDraft}
                    onChange={(e) => setPromoDraft(e.target.value)}
                    placeholder="Enter promo code (e.g. LAUNCH20)"
                    className="w-full pl-8 pr-3 py-2 text-xs font-mono uppercase bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isValidatingPromo || !promoDraft.trim()}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isValidatingPromo ? 'Checking…' : 'Apply'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* 2. UNIFIED CUSTOM DOMAIN CENTER (BUY NEW OR CONNECT EXISTING) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-[#0D5771] shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 font-display">Custom Domain Center</h3>
              <p className="text-[11px] text-slate-500">
                Register a new domain with instant SSL or connect one you already own
              </p>
            </div>
          </div>

          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setDomainTab('buy')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all flex items-center gap-1.5 ${
                domainTab === 'buy' ? 'bg-white text-[#0D5771] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Buy Domain</span>
            </button>
            <button
              type="button"
              onClick={() => setDomainTab('connect')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all flex items-center gap-1.5 ${
                domainTab === 'connect' ? 'bg-white text-[#0D5771] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Connect Existing</span>
            </button>
          </div>
        </div>

        {/* ── ACTIVE CUZMIFY-MANAGED DOMAIN RENEWAL & RETENTION CARD ── */}
        {activeRegistration && (
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 ${
              activeRegistration.isExpired || activeRegistration.isUrgent
                ? 'bg-rose-50 border-rose-200'
                : activeRegistration.isExpiringSoon
                  ? 'bg-amber-50 border-amber-200'
                  : 'bg-emerald-50/70 border-emerald-200'
            }`}
          >
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                {activeRegistration.isExpired || activeRegistration.isUrgent ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                ) : activeRegistration.isExpiringSoon ? (
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
                <span className="text-xs font-mono font-bold text-slate-900">
                  {activeRegistration.domain}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                    activeRegistration.isExpired || activeRegistration.isUrgent
                      ? 'bg-rose-100 text-rose-800'
                      : activeRegistration.isExpiringSoon
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {activeRegistration.isExpired
                    ? 'EXPIRED — GRACE PERIOD'
                    : activeRegistration.daysLeft !== null && activeRegistration.daysLeft <= 30
                      ? `EXPIRES IN ${Math.max(1, activeRegistration.daysLeft)}D`
                      : 'REGISTERED & LIVE'}
                </span>
              </div>
              <p className="text-[11px] text-slate-600">
                {activeRegistration.expiresAt
                  ? activeRegistration.isExpired
                    ? `Expired on ${new Date(activeRegistration.expiresAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}. Renew immediately to keep your domain.`
                    : `Active through ${new Date(activeRegistration.expiresAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}. Renewing adds +1 full year with zero downtime.`
                  : 'Managed by Cuzmify with automatic DNS & HTTPS SSL.'}
              </p>
            </div>

            <button
              type="button"
              disabled={isRenewingDomain}
              onClick={() => void handleRenewDomain(activeRegistration.domain)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors disabled:opacity-50 ${
                activeRegistration.isExpired || activeRegistration.isUrgent
                  ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
                  : activeRegistration.isExpiringSoon
                    ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-xs'
                    : 'bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300'
              }`}
            >
              {isRenewingDomain ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>
                {isRenewingDomain
                  ? 'Starting Renewal…'
                  : activeRegistration.isExpiringSoon || activeRegistration.isExpired
                    ? `Renew 1 Year · ₦${activeRegistration.estimatedRenewalNgn.toLocaleString()}`
                    : `Extend +1 Yr · ₦${activeRegistration.estimatedRenewalNgn.toLocaleString()}`}
              </span>
            </button>
          </div>
        )}

        {/* ── TAB A: BUY A NEW DOMAIN DIRECTLY VIA CUZMIFY ── */}
        {domainTab === 'buy' && (
          <div className="space-y-4">
            <form onSubmit={handleSearchDomains} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search your brand name (e.g. niveacinema or toluglam.com)"
                  className="w-full pl-9 pr-3.5 py-2.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={isSearchingDomains || searchQuery.trim().length < 2}
                className="px-5 py-2.5 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
              >
                {isSearchingDomains ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                <span>{isSearchingDomains ? 'Searching…' : 'Check Availability'}</span>
              </button>
            </form>

            {nigerianTldNotice && (
              <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-sky-950">
                <span>
                  Looking for <strong>{nigerianTldNotice}</strong>? Register `.com.ng`/`.ng` on QServers or Whogohost, then connect it here in 60 seconds with free SSL.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDomainInput(nigerianTldNotice);
                    setDomainTab('connect');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#0D5771] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                >
                  Connect {nigerianTldNotice} →
                </button>
              </div>
            )}

            {searchResults.length > 0 && (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                {searchResults.map((item) => (
                  <div
                    key={item.domain}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-extrabold font-mono text-slate-900">{item.domain}</span>
                        {item.available ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                            Available
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold">
                            Taken
                          </span>
                        )}
                        {item.premium && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                            Premium
                          </span>
                        )}
                      </div>
                      {item.available && item.retailNgn && (
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          1st year • Instant DNS + HTTPS SSL
                          {item.renewalNgn ? ` · Renews ~₦${item.renewalNgn.toLocaleString()}/yr` : ''}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      {item.available && item.retailNgn ? (
                        <>
                          <div className="text-left sm:text-right">
                            <p className="text-xs font-extrabold text-slate-900 font-display">
                              ₦{item.retailNgn.toLocaleString()}/yr
                            </p>
                            {item.retailUsd && (
                              <p className="text-[10px] font-mono text-slate-400">~${item.retailUsd.toFixed(2)} USD</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setErrorMsg(null);
                              setSelectedBuyDomain(item);
                            }}
                            className="px-3.5 py-2 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-[11px] font-bold cursor-pointer transition-colors"
                          >
                            Buy &amp; Connect
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] text-slate-400 font-mono">Unavailable</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Actionable Domain Orders History (with Verify, Retry, Cancel, & Copy Support Ref) */}
            {recentOrders.length > 0 && (
              <div className="pt-2 space-y-2.5">
                <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                  Your Domain Orders
                </p>
                {recentOrders.map((ord) => {
                  const isBusy = busyOrderId === ord.id;
                  return (
                    <div
                      key={ord.id}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-slate-900">{ord.domain}</span>
                            {ord.orderType === 'renewal' && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[9px] font-mono font-bold uppercase">
                                Renewal
                              </span>
                            )}
                            <span className="text-[11px] text-slate-500 font-semibold">
                              ₦{ord.chargedNgnMajor.toLocaleString()}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 text-[10px] font-mono text-slate-500">
                            <span>Ref: {ord.reference}</span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(ord.reference);
                                onToast(`Copied order ref ${ord.reference}`);
                              }}
                              title="Copy order reference for support"
                              className="text-slate-400 hover:text-[#0D5771] cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                          {ord.errorMessage && (
                            <p className="text-[11px] text-rose-600 mt-1">{ord.errorMessage}</p>
                          )}
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                            ord.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ord.status === 'provisioning'
                                ? 'bg-sky-100 text-sky-800'
                                : ord.status === 'provisioning_failed' || ord.status === 'payment_failed'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {ord.status.replace('_', ' ').toUpperCase()}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/70">
                        {ord.status === 'pending_payment' && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleOrderAction(ord, 'verify')}
                              className="px-2.5 py-1.5 rounded-lg bg-[#0D5771] hover:bg-[#083D50] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                              <span>Check Payment</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleCancelOrder(ord)}
                              className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-600 border border-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Cancel</span>
                            </button>
                          </>
                        )}

                        {ord.status === 'provisioning_failed' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleOrderAction(ord, 'retry')}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0D5771] hover:bg-[#083D50] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />}
                            <span>Retry Registration</span>
                          </button>
                        )}

                        {ord.status === 'payment_failed' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleCancelOrder(ord)}
                            className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Dismiss</span>
                          </button>
                        )}

                        {ord.status === 'active' && (
                          <a
                            href={`https://${ord.domain}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <span>Visit Live Site</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── TAB B: CONNECT EXISTING DOMAIN (BYOD — DNS RECORDS + OPTIONAL NAMESERVERS) ── */}
        {domainTab === 'connect' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-slate-500">
                Works with Namecheap, GoDaddy, QServers (.com.ng / .ng), Whogohost, Porkbun &amp; Cloudflare
              </p>
              {connectedDomain && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border shrink-0 ${
                    domainVerified
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {domainVerified ? '✓ SSL LIVE' : 'PENDING DNS'}
                </span>
              )}
            </div>

            <form onSubmit={handleConnectDomain} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                disabled={plan !== 'pro'}
                placeholder={
                  plan === 'pro'
                    ? 'e.g. toluglam.com or toluglam.com.ng'
                    : 'Upgrade to Pro above to connect a custom domain'
                }
                className="flex-1 px-3.5 py-2.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={plan !== 'pro' || isConnectingDomain || !domainInput.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isConnectingDomain ? 'Connecting…' : connectedDomain ? 'Update Domain' : 'Connect Domain'}
              </button>
            </form>

            {connectedDomain && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      Setup for <span className="font-mono text-[#0D5771]">{connectedDomain}</span>
                    </span>
                    {domainVerified && (
                      <a
                        href={`https://${connectedDomain}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void fetchDomainAndPlan(true)}
                      disabled={isCheckingDns}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#0D5771]/40 flex items-center gap-1.5 text-[11px] font-bold text-[#0D5771] cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${isCheckingDns ? 'animate-spin' : ''}`} />
                      <span>{isCheckingDns ? 'Checking…' : 'Verify DNS'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDisconnectDomain}
                      disabled={isDisconnectingDomain}
                      className="flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Disconnect</span>
                    </button>
                  </div>
                </div>

                {/* Live Verify DNS Feedback Banner */}
                {dnsCheck && (
                  <div
                    className={`p-3 rounded-xl border text-[11px] leading-relaxed flex items-start gap-2 ${
                      domainVerified
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-200 text-amber-950'
                    }`}
                  >
                    {domainVerified ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold">{dnsCheck.message}</p>
                      <p className="text-[10px] opacity-75 font-mono mt-0.5">
                        Last checked at{' '}
                        {new Date(dnsCheck.checkedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                )}

                {/* DNS vs Nameservers Toggle */}
                <div className="grid grid-cols-2 p-1 rounded-xl bg-white border border-slate-200 gap-1">
                  <button
                    type="button"
                    onClick={() => setByodMethod('dns')}
                    className={`px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                      byodMethod === 'dns'
                        ? 'bg-[#0D5771] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    DNS Records (Safe)
                  </button>
                  <button
                    type="button"
                    onClick={() => setByodMethod('nameservers')}
                    className={`px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                      byodMethod === 'nameservers'
                        ? 'bg-[#0D5771] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Nameservers
                  </button>
                </div>

                {byodMethod === 'dns' ? (
                  <div className="space-y-2.5 text-xs">
                    <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-3 py-2 rounded-lg">
                      ✓ Keeps your existing business email (Google Workspace, Zoho, Namecheap Email) untouched.
                    </p>
                    {dnsRecords.map((rec, i) => (
                      <div
                        key={`${rec.type}-${rec.host}-${i}`}
                        className="bg-white p-3 rounded-xl border border-slate-200 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-mono text-[11px]">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-extrabold">
                              {rec.type}
                            </span>
                            <span className="text-slate-500">
                              Host: <strong className="text-slate-900">{rec.host}</strong>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(rec.value);
                              onToast(`Copied ${rec.value}`);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </button>
                        </div>
                        <p className="font-mono text-xs text-[#0D5771] font-bold break-all select-all">
                          {rec.value}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    <div className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg flex items-start gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        Only switch Nameservers if you do <strong>not</strong> host email on this domain — changing nameservers replaces existing MX email records.
                      </span>
                    </div>
                    {nameservers.map((ns, idx) => (
                      <div
                        key={ns}
                        className="bg-white p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">
                            Nameserver {idx + 1}
                          </span>
                          <span className="font-mono text-xs font-bold text-[#0D5771] break-all select-all">
                            {ns}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(ns);
                            onToast(`Copied ${ns}`);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
