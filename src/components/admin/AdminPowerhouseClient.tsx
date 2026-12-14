'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { resolveCanonicalSiteUrl } from '@/lib/public-url';
import Link from 'next/link';
import {
  Users,
  Globe,
  Crown,
  Tag,
  Gift,
  ShieldCheck,
  RefreshCw,
  Search,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Wallet,
  Eye,
  Power,
  Building2,
  Loader2,
  Megaphone,
} from 'lucide-react';
import { AdminBroadcastPanel } from './AdminBroadcastPanel';

interface AdminOverviewData {
  admin: { id: string; email: string; name: string | null };
  kpis: {
    totalUsers: number;
    proUsers: number;
    totalSites: number;
    liveSites: number;
    totalEnquiries: number;
    views30d: number;
    whatsappClicks30d: number;
    totalRevenueNgn: number;
    pendingReferralPayoutNgn: number;
    pendingKycCount: number;
    koraConfigured: boolean;
    blobConfigured: boolean;
  };
  users: Array<{
    id: string;
    name: string | null;
    email: string;
    role: string;
    plan: string;
    referredByCode: string | null;
    createdAt: string;
    sites: Array<{
      id: string;
      name: string;
      subdomain: string | null;
      customDomain: string | null;
      status: string;
      plan: string;
      category: string;
      _count: { enquiries: number; events: number };
    }>;
  }>;
  payments: Array<{
    id: string;
    reference: string;
    provider: string;
    amountMinor: number;
    discountMinor: number;
    promoCode: string | null;
    currency: string;
    status: string;
    createdAt: string;
    user?: { id: string; name: string | null; email: string };
    site?: { id: string; name: string; subdomain: string | null } | null;
  }>;
  promos: Array<{
    id: string;
    code: string;
    description: string | null;
    discountType: string;
    discountValue: number;
    maxUses: number | null;
    usedCount: number;
    active: boolean;
    expiresAt: string | null;
    createdAt: string;
  }>;
  referrals: Array<{
    id: string;
    referrerSlug: string;
    paymentReference: string | null;
    commissionMinor: number;
    currency: string;
    status: string;
    payoutNote: string | null;
    paidAt: string | null;
    createdAt: string;
    referrer?: { id: string; name: string | null; email: string; referralPayoutAccount: string | null };
    referred?: { id: string; name: string | null; email: string };
  }>;
  kycProfiles: Array<{
    id: string;
    legalFullName: string;
    businessName: string;
    idType: string;
    idLast4: string | null;
    bankName: string | null;
    accountNumber: string | null;
    accountName: string | null;
    virtualAccountNumber: string | null;
    virtualBankName: string | null;
    status: string;
    reviewNote: string | null;
    createdAt: string;
    user?: { id: string; name: string | null; email: string; plan: string };
  }>;
}

type TabId = 'overview' | 'users' | 'promos' | 'referrals' | 'broadcasts' | 'kyc';

export function AdminPowerhouseClient({ adminEmail }: { adminEmail: string }) {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // New promo form state
  const [promoCode, setPromoCode] = useState('');
  const [promoType, setPromoType] = useState<'percent' | 'fixed_ngn' | 'free_pro'>('percent');
  const [promoValue, setPromoValue] = useState('20');
  const [promoMaxUses, setPromoMaxUses] = useState('');
  const [promoDesc, setPromoDesc] = useState('');
  const [creatingPromo, setCreatingPromo] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const fetchOverview = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as AdminOverviewData;
        setData(json);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchOverview(false);
  }, [fetchOverview]);

  const filteredUsers = useMemo(() => {
    if (!data?.users) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.users;
    return data.users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        (u.name || '').toLowerCase().includes(q) ||
        u.sites.some(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            (s.subdomain || '').toLowerCase().includes(q)
        )
    );
  }, [data?.users, searchQuery]);

  const handleToggleUserPlan = async (userId: string, nextPlan: 'pro' | 'free') => {
    setBusyId(userId);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, plan: nextPlan }),
      });
      if (res.ok) {
        showToast(nextPlan === 'pro' ? '✓ Granted Cuzmify Pro access' : '✓ Reverted user to Free plan');
        await fetchOverview(true);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCode.trim()) return;
    setCreatingPromo(true);
    try {
      const res = await fetch('/api/admin/promos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: promoCode.trim(),
          discountType: promoType,
          discountValue: promoType === 'free_pro' ? 100 : Number(promoValue || 20),
          maxUses: promoMaxUses ? Number(promoMaxUses) : undefined,
          description: promoDesc.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Could not create promo code');
        return;
      }
      setPromoCode('');
      setPromoDesc('');
      setPromoMaxUses('');
      showToast(`✓ Promo code ${json.promo.code} created`);
      await fetchOverview(true);
    } finally {
      setCreatingPromo(false);
    }
  };

  const handleTogglePromo = async (id: string, active: boolean) => {
    setBusyId(id);
    try {
      const res = await fetch('/api/admin/promos', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, active }),
      });
      if (res.ok) {
        showToast(active ? '✓ Promo code activated' : '✓ Promo code paused');
        await fetchOverview(true);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePromo = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/promos?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('✓ Promo code deleted');
        await fetchOverview(true);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReferralStatus = async (id: string, status: 'approved' | 'paid' | 'rejected') => {
    setBusyId(id);
    try {
      const res = await fetch('/api/admin/referrals', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) {
        showToast(`✓ Referral marked ${status}`);
        await fetchOverview(true);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleKycStatus = async (id: string, status: 'verified' | 'rejected' | 'suspended') => {
    setBusyId(id);
    try {
      const res = await fetch('/api/admin/kyc', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) {
        showToast(`✓ Vendor KYC marked ${status}`);
        await fetchOverview(true);
      }
    } finally {
      setBusyId(null);
    }
  };

  if (loading || !data) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 text-[#0D5771] animate-spin" />
          <p className="text-xs font-mono text-[#64748B]">Loading Cuzmify Admin Powerhouse…</p>
        </div>
      </div>
    );
  }

  const { kpis } = data;

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: <Wallet className="w-3.5 h-3.5" /> },
    { id: 'users', label: 'Users & Sites', icon: <Users className="w-3.5 h-3.5" />, badge: kpis.totalUsers },
    { id: 'promos', label: 'Promo Codes', icon: <Tag className="w-3.5 h-3.5" />, badge: data.promos.length },
    {
      id: 'referrals',
      label: 'Referrals & Payouts',
      icon: <Gift className="w-3.5 h-3.5" />,
      badge: data.referrals.filter((r) => r.status === 'pending' || r.status === 'approved').length,
    },
    {
      id: 'broadcasts',
      label: 'Broadcasts & Emails',
      icon: <Megaphone className="w-3.5 h-3.5" />,
    },
    {
      id: 'kyc',
      label: 'Vendor KYC & Pay',
      icon: <Building2 className="w-3.5 h-3.5" />,
      badge: kpis.pendingKycCount,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] pb-24">
      {/* Executive Dark Command Header */}
      <div className="bg-[#071A24] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-sky-400/15 border border-sky-400/30 text-[10px] font-mono font-bold uppercase tracking-widest text-sky-300">
                <ShieldCheck className="w-3 h-3" />
                <span>Cuzmify Admin Powerhouse</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold font-display tracking-tight">
                Platform Command Center
              </h1>
              <p className="text-xs text-slate-400 font-mono">
                Founder session: {adminEmail} • KoraPay {kpis.koraConfigured ? 'LIVE' : 'OFF'} • Vercel Blob{' '}
                {kpis.blobConfigured ? 'LIVE' : 'OFF'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void fetchOverview(true)}
                disabled={refreshing}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>{refreshing ? 'Syncing…' : 'Refresh'}</span>
              </button>
              <Link
                href="/dashboard"
                className="px-3.5 py-2 rounded-xl bg-[#0D5771] hover:bg-[#116e8f] text-white text-xs font-bold transition-colors"
              >
                Creator View →
              </Link>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-[#071A24] shadow-sm'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                        active ? 'bg-[#0D5771]/15 text-[#0D5771]' : 'bg-white/15 text-white'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* ═══ TAB 1: OVERVIEW ═══ */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <KpiCard
                label="Total Creators"
                value={kpis.totalUsers.toLocaleString()}
                sub={`${kpis.proUsers} Pro subscribers`}
                icon={<Users className="w-4 h-4 text-[#0D5771]" />}
              />
              <KpiCard
                label="Published Sites"
                value={kpis.liveSites.toLocaleString()}
                sub={`${kpis.totalSites} total sites created`}
                icon={<Globe className="w-4 h-4 text-sky-600" />}
              />
              <KpiCard
                label="Pro Revenue (NGN)"
                value={`₦${kpis.totalRevenueNgn.toLocaleString()}`}
                sub={`₦${kpis.pendingReferralPayoutNgn.toLocaleString()} pending payouts`}
                icon={<Crown className="w-4 h-4 text-amber-600" />}
              />
              <KpiCard
                label="Network Traffic (30d)"
                value={kpis.views30d.toLocaleString()}
                sub={`${kpis.whatsappClicks30d} WA taps • ${kpis.totalEnquiries} leads`}
                icon={<Eye className="w-4 h-4 text-emerald-600" />}
              />
            </div>

            {/* Recent Payments & Recent Signups */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold font-display text-[#0F172A]">Recent Billing Transactions</h2>
                  <span className="text-[10px] font-mono text-[#64748B]">{data.payments.length} latest</span>
                </div>
                {data.payments.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-6 text-center">No KoraPay transactions yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.payments.slice(0, 8).map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#F1F5F9] text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#0F172A] truncate">
                            {p.user?.email || 'Unknown user'}
                          </p>
                          <p className="text-[11px] text-[#64748B] font-mono truncate">
                            {p.provider} • {p.reference}
                            {p.promoCode ? ` • ${p.promoCode}` : ''}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-extrabold font-mono text-[#0F172A]">
                            ₦{Math.round((p.amountMinor || 0) / 100).toLocaleString()}
                          </p>
                          <span
                            className={`inline-block text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                              p.status === 'success'
                                ? 'bg-emerald-50 text-emerald-700'
                                : p.status === 'failed'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {p.status.toUpperCase()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold font-display text-[#0F172A]">Latest Signups</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('users')}
                    className="text-[11px] font-bold text-[#0D5771] hover:underline cursor-pointer"
                  >
                    Manage all →
                  </button>
                </div>
                <div className="space-y-2">
                  {data.users.slice(0, 8).map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#F1F5F9] text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#0F172A] truncate">{u.name || u.email}</p>
                        <p className="text-[11px] text-[#64748B] font-mono truncate">
                          {u.email}
                          {u.referredByCode ? ` • ref: ${u.referredByCode}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] font-mono text-[#64748B]">
                          {u.sites.length} {u.sites.length === 1 ? 'site' : 'sites'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                            u.plan === 'pro' ? 'bg-[#0D5771] text-white' : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {u.plan.toUpperCase()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ═══ TAB 2: USERS & SITES ═══ */}
        {activeTab === 'users' && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold font-display text-[#0F172A]">Creators &amp; Websites</h2>
                <p className="text-xs text-[#64748B]">
                  Search creators, open their live sites, or comp/revoke Cuzmify Pro in 1 click.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search email, brand, subdomain…"
                  className="w-full pl-8 pr-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredUsers.map((u) => (
                <div
                  key={u.id}
                  className="p-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-[#0F172A]">{u.name || 'Creator'}</span>
                      <span className="text-xs font-mono text-[#64748B]">{u.email}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                          u.plan === 'pro' ? 'bg-[#0D5771] text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {u.plan.toUpperCase()}
                      </span>
                      {u.referredByCode && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          ref: {u.referredByCode}
                        </span>
                      )}
                    </div>

                    {u.sites.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        {u.sites.map((s) => (
                          <a
                            key={s.id}
                            href={
                              resolveCanonicalSiteUrl({
                                subdomain: s.subdomain,
                                customDomain: s.customDomain,
                                fallbackId: s.id,
                              }) || '/'
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#0D5771]/40 text-[11px] font-medium text-[#334155]"
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                s.status === 'live' ? 'bg-emerald-500' : 'bg-amber-400'
                              }`}
                            />
                            <span className="font-bold text-[#0F172A]">{s.name}</span>
                            <span className="font-mono text-[#64748B] text-[10px]">
                              ({s._count.events} ev • {s._count.enquiries} leads)
                            </span>
                            <ExternalLink className="w-3 h-3 text-[#0D5771]" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {u.plan === 'pro' ? (
                      <button
                        type="button"
                        disabled={busyId === u.id}
                        onClick={() => handleToggleUserPlan(u.id, 'free')}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        Revoke Pro
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === u.id}
                        onClick={() => handleToggleUserPlan(u.id, 'pro')}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Crown className="w-3.5 h-3.5 text-amber-300" />
                        <span>Grant Pro</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ═══ TAB 3: PROMO & DISCOUNT CODES ═══ */}
        {activeTab === 'promos' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleCreatePromo}
              className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4 shadow-2xs h-fit"
            >
              <div>
                <h2 className="text-base font-extrabold font-display text-[#0F172A]">Create Promo Code</h2>
                <p className="text-xs text-[#64748B]">
                  Codes automatically discount live KoraPay checkout (or unlock Pro free for VIPs).
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-[#334155] block mb-1">Code</label>
                  <input
                    type="text"
                    required
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="e.g. LAUNCH20 or FOUNDERVIP"
                    className="w-full px-3 py-2 text-xs font-mono uppercase bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-[#334155] block mb-1">Discount Type</label>
                    <select
                      value={promoType}
                      onChange={(e) => setPromoType(e.target.value as 'percent' | 'fixed_ngn' | 'free_pro')}
                      className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771]"
                    >
                      <option value="percent">Percent Off (%)</option>
                      <option value="fixed_ngn">Fixed NGN Off (₦)</option>
                      <option value="free_pro">100% Free Pro VIP</option>
                    </select>
                  </div>

                  {promoType !== 'free_pro' && (
                    <div>
                      <label className="text-[11px] font-bold text-[#334155] block mb-1">
                        {promoType === 'percent' ? 'Percent (1–100)' : 'Amount (₦)'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={promoType === 'percent' ? 100 : 100000}
                        value={promoValue}
                        onChange={(e) => setPromoValue(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771]"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-[#334155] block mb-1">Max Uses (optional)</label>
                    <input
                      type="number"
                      min={1}
                      value={promoMaxUses}
                      onChange={(e) => setPromoMaxUses(e.target.value)}
                      placeholder="Unlimited"
                      className="w-full px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#334155] block mb-1">Internal Note</label>
                    <input
                      type="text"
                      value={promoDesc}
                      onChange={(e) => setPromoDesc(e.target.value)}
                      placeholder="Launch campaign"
                      className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771]"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingPromo || !promoCode.trim()}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{creatingPromo ? 'Creating…' : 'Create Promo Code'}</span>
              </button>
            </form>

            <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3.5 shadow-2xs">
              <h2 className="text-base font-extrabold font-display text-[#0F172A]">
                Active &amp; Past Promo Codes ({data.promos.length})
              </h2>
              {data.promos.length === 0 ? (
                <p className="text-xs text-[#64748B] py-8 text-center">
                  No promo codes yet. Create your first code like <code className="font-mono font-bold">LAUNCH20</code> on the left.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.promos.map((p) => (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3 flex-wrap"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-extrabold text-sm text-[#0D5771]">{p.code}</span>
                          <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[10px] font-bold text-[#334155]">
                            {p.discountType === 'free_pro'
                              ? '100% Free Pro'
                              : p.discountType === 'fixed_ngn'
                                ? `₦${p.discountValue.toLocaleString()} off`
                                : `${p.discountValue}% off`}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                              p.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {p.active ? 'ACTIVE' : 'PAUSED'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#64748B]">
                          Used <strong>{p.usedCount}</strong>
                          {p.maxUses ? ` / ${p.maxUses}` : ' times'}
                          {p.description ? ` • ${p.description}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => handleTogglePromo(p.id, !p.active)}
                          className="p-2 rounded-lg bg-white border border-[#E2E8F0] hover:bg-slate-100 text-slate-600 cursor-pointer"
                          title={p.active ? 'Pause promo' : 'Activate promo'}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => handleDeletePromo(p.id)}
                          className="p-2 rounded-lg bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                          title="Delete promo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ═══ TAB 4: REFERRALS & PAYOUTS ═══ */}
        {activeTab === 'referrals' && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold font-display text-[#0F172A]">
                  Creator Referral Commissions (20%)
                </h2>
                <p className="text-xs text-[#64748B]">
                  Automatically credited whenever a creator referred via <code className="font-mono">/onboarding?ref=slug</code> upgrades to Cuzmify Pro.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-mono font-bold">
                Pending Payouts: ₦{kpis.pendingReferralPayoutNgn.toLocaleString()}
              </span>
            </div>

            {data.referrals.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-center space-y-1.5">
                <p className="text-xs font-bold text-[#0F172A]">No referral commissions earned yet</p>
                <p className="text-[11px] text-[#64748B] max-w-md mx-auto">
                  Every free published site carries the viral &ldquo;Built with CUZMIFY&rdquo; badge linking to <code className="font-mono">/onboarding?ref=&lt;subdomain&gt;</code>. When those signups upgrade to Pro via KoraPay, their 20% commission appears right here for approval and payout.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.referrals.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-[#0F172A]">
                          {r.referrer?.email || r.referrerSlug}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#0D5771]/10 text-[#0D5771] font-mono text-[10px] font-bold">
                          @{r.referrerSlug}
                        </span>
                        <span className="font-mono font-extrabold text-sm text-emerald-700">
                          ₦{Math.round((r.commissionMinor || 0) / 100).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] font-mono">
                        Referred: {r.referred?.email || 'user'} • Ref: {r.paymentReference || 'n/a'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
                          r.status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : r.status === 'approved'
                              ? 'bg-sky-50 text-sky-700 border border-sky-200'
                              : r.status === 'rejected'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {r.status.toUpperCase()}
                      </span>

                      {r.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => handleReferralStatus(r.id, 'approved')}
                          className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      {(r.status === 'pending' || r.status === 'approved') && (
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => handleReferralStatus(r.id, 'paid')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Mark Paid
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ═══ TAB 5: BROADCASTS, PUSH & PROMO EMAILS ═══ */}
        {activeTab === 'broadcasts' && (
          <AdminBroadcastPanel
            users={data.users.map((u) => ({
              id: u.id,
              name: u.name,
              email: u.email,
              plan: u.plan,
            }))}
            onToast={showToast}
          />
        )}

        {/* ═══ TAB 6: VENDOR KYC & CUZMIFY PAY ═══ */}
        {activeTab === 'kyc' && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold font-display text-[#0F172A]">
                  Vendor KYC &amp; Fixed Virtual Accounts (Cuzmify Pay)
                </h2>
                <p className="text-xs text-[#64748B]">
                  Review Pro creator KYC applications before issuing Kora Fixed Virtual Accounts &amp; automated payouts.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-sky-50 text-[#0D5771] border border-sky-200 text-xs font-mono font-bold">
                {kpis.pendingKycCount} Pending Review
              </span>
            </div>

            {data.kycProfiles.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-center space-y-2">
                <p className="text-xs font-bold text-[#0F172A]">Cuzmify Pay KYC Queue Ready</p>
                <p className="text-[11px] text-[#64748B] max-w-lg mx-auto leading-relaxed">
                  Your database schema and review queue are live. Once Kora finishes approving your merchant KYC for Fixed Virtual Accounts &amp; Payouts, we&apos;ll unlock the vendor KYC submission form for Pro users and every submission will land right here for 1-click verification and virtual account issuance.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.kycProfiles.map((k) => (
                  <div
                    key={k.id}
                    className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-[#0F172A]">{k.businessName}</span>
                        <span className="text-xs text-[#475569]">({k.legalFullName})</span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] font-mono text-[10px] uppercase">
                          {k.idType} ••••{k.idLast4 || '0000'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] font-mono">
                        {k.user?.email} • Payout: {k.bankName || 'Pending'} {k.accountNumber || ''} ({k.accountName || ''})
                        {k.virtualAccountNumber ? ` • VBA: ${k.virtualBankName} ${k.virtualAccountNumber}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-slate-200 text-slate-800 uppercase">
                        {k.status}
                      </span>
                      {k.status !== 'verified' && (
                        <button
                          type="button"
                          disabled={busyId === k.id}
                          onClick={() => handleKycStatus(k.id, 'verified')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Verify</span>
                        </button>
                      )}
                      {k.status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={busyId === k.id}
                          onClick={() => handleKycStatus(k.id, 'rejected')}
                          className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Admin Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-2xl bg-[#071A24] text-white text-xs font-bold shadow-2xl border border-white/15">
          {toast}
        </div>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-2xs space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-[#64748B]">{label}</span>
        <div className="w-7 h-7 rounded-lg bg-[#F1F5F9] flex items-center justify-center">{icon}</div>
      </div>
      <div className="text-2xl font-black text-[#0F172A] font-display tabular-nums">{value}</div>
      <p className="text-[11px] text-[#64748B] font-mono truncate">{sub}</p>
    </div>
  );
}
