'use client';

import React, { useState, useEffect } from 'react';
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
  Sparkles,
  Server,
  AlertTriangle,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import { PRO_PRICING } from '@/lib/billing-constants';

interface DnsRecordItem {
  type: 'A' | 'CNAME' | 'TXT';
  host: string;
  value: string;
  note?: string;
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
  domain: string;
  status: string;
  chargedNgnMajor: number;
  expiresAt?: string | null;
  errorMessage?: string | null;
  createdAt: string;
}

export function DomainAndProPanel({
  siteId,
  businessName,
  onToast,
  onPlanChange,
}: {
  siteId: string;
  businessName: string;
  onToast: (msg: string) => void;
  onPlanChange?: (plan: 'free' | 'pro') => void;
}) {
  const [plan, setPlan] = useState<'free' | 'pro'>('free');
  const [resolvedSiteId, setResolvedSiteId] = useState<string>(siteId);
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
  const [domainTab, setDomainTab] = useState<'buy' | 'connect'>('buy');
  const [byodMethod, setByodMethod] = useState<'dns' | 'nameservers'>('dns');

  // Connected BYOD state
  const [domainInput, setDomainInput] = useState('');
  const [connectedDomain, setConnectedDomain] = useState<string | null>(null);
  const [domainVerified, setDomainVerified] = useState(false);
  const [dnsRecords, setDnsRecords] = useState<DnsRecordItem[]>([
    { type: 'A', host: '@', value: '76.76.21.21', note: 'Root domain' },
    { type: 'CNAME', host: 'www', value: 'cname.vercel-dns.com', note: 'www subdomain' },
  ]);
  const [nameservers, setNameservers] = useState<string[]>(['ns1.vercel-dns.com', 'ns2.vercel-dns.com']);
  const [recentOrders, setRecentOrders] = useState<DomainOrderRow[]>([]);
  const [isConnectingDomain, setIsConnectingDomain] = useState(false);
  const [isDisconnectingDomain, setIsDisconnectingDomain] = useState(false);
  const [isCheckingDns, setIsCheckingDns] = useState(false);

  // Live Domain Store Search & Checkout state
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

  // ICANN Registrant form
  const [regFirstName, setRegFirstName] = useState('');
  const [regLastName, setRegLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regCity, setRegCity] = useState('Lagos');
  const [regState, setRegState] = useState('Lagos');
  const [regCountry, setRegCountry] = useState('NG');

  const fetchDomainAndPlan = async () => {
    setIsCheckingDns(true);
    try {
      const res = await fetch(`/api/domains?siteId=${encodeURIComponent(siteId)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.plan === 'pro') {
          setPlan('pro');
          onPlanChange?.('pro');
        }
        if (data.siteId) setResolvedSiteId(data.siteId);
        if (data.customDomain) {
          setConnectedDomain(data.customDomain);
          setDomainInput(data.customDomain);
          setDomainTab('connect');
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
        setDomainVerified(Boolean(data.verified));
      }
    } catch {
      // ignore offline
    } finally {
      setIsCheckingDns(false);
    }
  };

  useEffect(() => {
    fetchDomainAndPlan();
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

  const activePrice = PRO_PRICING.NGN[billingCycle];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-extrabold text-slate-900 font-display">
          Custom Domain &amp; Cuzmify Pro
        </h2>
        <p className="text-xs text-slate-500 font-mono">
          Buy a brand-new domain in Naira with zero DNS setup, or connect a domain you already own
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
          {errorMsg}
        </div>
      )}

      {/* 1. PLAN STATUS / PRO UPGRADE CARD */}
      {plan === 'pro' ? (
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
                Buy a new domain with automatic SSL or bring an existing domain from any registrar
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
              <Sparkles className="w-3.5 h-3.5" />
              <span>Buy Domain</span>
            </button>
            <button
              type="button"
              onClick={() => setDomainTab('connect')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all flex items-center gap-1.5 ${
                domainTab === 'connect' ? 'bg-white text-[#0D5771] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Server className="w-3.5 h-3.5" />
              <span>Connect Existing</span>
            </button>
          </div>
        </div>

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
                  Looking for <strong>{nigerianTldNotice}</strong>? Register `.com.ng`/`.ng` on QServers or Whogohost, then connect it here in 60 seconds with free SSL!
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
                {searchResults.map((item) => {
                  const isSelected = selectedBuyDomain?.domain === item.domain;
                  return (
                    <div
                      key={item.domain}
                      className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors ${
                        isSelected ? 'bg-[#0D5771]/5' : 'bg-white'
                      }`}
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
                            1st year • Instant DNS + HTTPS SSL included
                            {item.renewalNgn ? ` · Renews at ~₦${item.renewalNgn.toLocaleString()}/yr` : ''}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {item.available && item.retailNgn ? (
                          <>
                            <div className="text-right">
                              <p className="text-xs font-extrabold text-slate-900 font-display">
                                ₦{item.retailNgn.toLocaleString()}/yr
                              </p>
                              {item.retailUsd && (
                                <p className="text-[10px] font-mono text-slate-400">~${item.retailUsd.toFixed(2)} USD</p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedBuyDomain(isSelected ? null : item)}
                              className={`px-3.5 py-2 rounded-xl text-[11px] font-bold cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-slate-900 text-white'
                                  : 'bg-[#0D5771] hover:bg-[#083D50] text-white'
                              }`}
                            >
                              {isSelected ? 'Selected' : 'Buy & Connect'}
                            </button>
                          </>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-mono">Unavailable</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Inline ICANN Registrant Checkout Form */}
            {selectedBuyDomain && selectedBuyDomain.retailNgn && (
              <form
                onSubmit={handleBuyDomainCheckout}
                className="p-4 sm:p-5 rounded-2xl bg-slate-50 border-2 border-[#0D5771]/30 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#0D5771]">
                      Zero-Config Auto-Provisioning
                    </p>
                    <h4 className="text-sm font-extrabold text-slate-900 font-display">
                      Register <span className="font-mono text-[#0D5771]">{selectedBuyDomain.domain}</span> — ₦
                      {selectedBuyDomain.retailNgn.toLocaleString()}/yr
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedBuyDomain(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-[11px] text-slate-600">
                  ICANN requires real domain owner contact info. Once paid in Naira via Kora, Cuzmify automatically registers the domain, configures DNS &amp; HTTPS SSL, and connects it to your live site.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={regFirstName}
                    onChange={(e) => setRegFirstName(e.target.value)}
                    placeholder="First Name *"
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                  />
                  <input
                    type="text"
                    required
                    value={regLastName}
                    onChange={(e) => setRegLastName(e.target.value)}
                    placeholder="Last Name *"
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                  />
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="Owner Email (for ICANN verification) *"
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                  />
                  <input
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="Phone (e.g. +2348031234567) *"
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                  />
                  <input
                    type="text"
                    required
                    value={regAddress}
                    onChange={(e) => setRegAddress(e.target.value)}
                    placeholder="Street Address *"
                    className="sm:col-span-2 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                  />
                  <input
                    type="text"
                    required
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    placeholder="City *"
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={regState}
                      onChange={(e) => setRegState(e.target.value)}
                      placeholder="State *"
                      className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                    />
                    <input
                      type="text"
                      required
                      maxLength={2}
                      value={regCountry}
                      onChange={(e) => setRegCountry(e.target.value.toUpperCase())}
                      placeholder="NG"
                      className="px-3 py-2 text-xs font-mono uppercase bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isCheckingOutDomain}
                  className="w-full py-3 px-4 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isCheckingOutDomain ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4 text-emerald-300" />}
                  <span>
                    {isCheckingOutDomain
                      ? 'Opening Secure Kora Checkout…'
                      : `Pay ₦${selectedBuyDomain.retailNgn.toLocaleString()} & Auto-Connect ${selectedBuyDomain.domain}`}
                  </span>
                </button>
              </form>
            )}

            {/* Recent Domain Purchase Orders */}
            {recentOrders.length > 0 && (
              <div className="pt-2 space-y-2">
                <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                  Your Domain Orders
                </p>
                {recentOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-slate-900">{ord.domain}</span>
                      <span className="text-[11px] text-slate-500 ml-2">₦{ord.chargedNgnMajor.toLocaleString()}</span>
                      {ord.errorMessage && (
                        <p className="text-[10px] text-rose-600 mt-0.5 truncate">{ord.errorMessage}</p>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                        ord.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : ord.status === 'provisioning'
                            ? 'bg-sky-100 text-sky-800'
                            : ord.status === 'provisioning_failed'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {ord.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>
                ))}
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
                      onClick={fetchDomainAndPlan}
                      disabled={isCheckingDns}
                      className="flex items-center gap-1 text-[11px] font-bold text-[#0D5771] hover:underline cursor-pointer"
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

                {/* DNS vs Nameservers Toggle */}
                <div className="inline-flex p-0.5 rounded-xl bg-white border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setByodMethod('dns')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                      byodMethod === 'dns'
                        ? 'bg-[#0D5771] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    DNS Records (Recommended)
                  </button>
                  <button
                    type="button"
                    onClick={() => setByodMethod('nameservers')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                      byodMethod === 'nameservers'
                        ? 'bg-[#0D5771] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Nameservers
                  </button>
                </div>

                {byodMethod === 'dns' ? (
                  <div className="space-y-2 font-mono text-xs">
                    <p className="font-sans text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-3 py-2 rounded-lg">
                      ✓ Safe option — keeps your existing business email (Google Workspace, Zoho, Namecheap Email) untouched.
                    </p>
                    {dnsRecords.map((rec, i) => (
                      <div
                        key={`${rec.type}-${rec.host}-${i}`}
                        className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-slate-200"
                      >
                        <div className="min-w-0 truncate">
                          <strong>{rec.type}</strong> &nbsp; Host: <strong>{rec.host}</strong> &nbsp;→&nbsp;{' '}
                          <span className="text-[#0D5771]">{rec.value}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(rec.value);
                            onToast(`Copied ${rec.value}`);
                          }}
                          className="text-slate-400 hover:text-slate-800 cursor-pointer shrink-0"
                          title="Copy value"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2 font-mono text-xs">
                    <div className="font-sans text-[11px] text-amber-900 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg flex items-start gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        Only switch Nameservers if you do <strong>not</strong> host email on this domain — changing nameservers replaces existing MX email records.
                      </span>
                    </div>
                    {nameservers.map((ns, idx) => (
                      <div
                        key={ns}
                        className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-slate-200"
                      >
                        <span>
                          <strong>NS {idx + 1}</strong> &nbsp;→&nbsp; <span className="text-[#0D5771]">{ns}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(ns);
                            onToast(`Copied ${ns}`);
                          }}
                          className="text-slate-400 hover:text-slate-800 cursor-pointer"
                          title="Copy nameserver"
                        >
                          <Copy className="w-3.5 h-3.5" />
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
