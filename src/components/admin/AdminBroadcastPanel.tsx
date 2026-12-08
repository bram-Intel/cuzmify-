'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  Mail,
  Send,
  Smartphone,
  Monitor,
  Upload,
  CheckCircle2,
  Loader2,
  Users,
  Eye,
} from 'lucide-react';
import { uploadMediaFile } from '@/lib/media-upload';

interface BroadcastCampaign {
  id: string;
  title: string;
  message: string;
  channels: string[];
  audiencePlan: string;
  targetCount: number;
  inAppSent: number;
  pushSent: number;
  pushFailed: number;
  emailSent: number;
  emailFailed: number;
  readCount?: number;
  actionUrl: string | null;
  actionText: string | null;
  imageUrl: string | null;
  sentByEmail: string;
  createdAt: string;
}

interface AdminUserOption {
  id: string;
  name: string | null;
  email: string;
  plan: string;
}

export function AdminBroadcastPanel({
  users,
  onToast,
}: {
  users: AdminUserOption[];
  onToast: (msg: string) => void;
}) {
  const [campaigns, setCampaigns] = useState<BroadcastCampaign[]>([]);
  const [subscribedDevices, setSubscribedDevices] = useState(0);
  const [pushConfigured, setPushConfigured] = useState(false);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);

  // Composer state (modeled on Jureb's unified multi-channel broadcast studio)
  const [channels, setChannels] = useState<string[]>(['IN_APP', 'PUSH', 'EMAIL']);
  const [audiencePlan, setAudiencePlan] = useState<'ALL' | 'free' | 'pro' | 'SPECIFIC'>('ALL');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [actionUrl, setActionUrl] = useState('/dashboard');
  const [actionText, setActionText] = useState('Open Cuzmify');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [sending, setSending] = useState(false);
  const [previewMode, setPreviewMode] = useState<'push_desktop' | 'push_mobile' | 'email'>('push_desktop');

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch('/api/admin/broadcasts', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setCampaigns(Array.isArray(data.campaigns) ? data.campaigns : []);
        setSubscribedDevices(Number(data.subscribedDeviceCount || 0));
        setPushConfigured(Boolean(data.pushConfigured));
        setEmailConfigured(Boolean(data.emailConfigured));
      }
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const toggleChannel = (ch: string) => {
    setChannels((prev) => (prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]));
  };

  const toggleSpecificUser = (userId: string) => {
    setSelectedUserIds((prev) => (prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]));
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setUploadingImage(true);
    try {
      const { url } = await uploadMediaFile(file, { maxDimension: 1200, quality: 0.82 });
      setImageUrl(url);
      onToast('✓ Campaign banner uploaded');
    } catch {
      onToast('Could not upload image');
    } finally {
      setUploadingImage(false);
    }
  };

  const estimatedAudience =
    audiencePlan === 'SPECIFIC'
      ? selectedUserIds.length
      : audiencePlan === 'free'
        ? users.filter((u) => u.plan !== 'pro').length
        : audiencePlan === 'pro'
          ? users.filter((u) => u.plan === 'pro').length
          : users.length;

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim() || channels.length === 0) return;
    if (audiencePlan === 'SPECIFIC' && selectedUserIds.length === 0) {
      onToast('Select at least one creator for Specific targeting.');
      return;
    }

    setSending(true);
    try {
      const res = await fetch('/api/admin/broadcasts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          channels,
          audiencePlan,
          userIds: audiencePlan === 'SPECIFIC' ? selectedUserIds : undefined,
          actionUrl: actionUrl.trim() || '/dashboard',
          actionText: actionText.trim() || 'Open Cuzmify',
          imageUrl: imageUrl.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        onToast(json.error || 'Broadcast failed');
        return;
      }

      const c = json.campaign as BroadcastCampaign;
      onToast(
        `✓ Broadcast sent! In-App: ${c.inAppSent} • Push: ${c.pushSent} • Email: ${c.emailSent}`
      );
      setTitle('');
      setMessage('');
      setImageUrl('');
      await loadHistory();
    } finally {
      setSending(false);
    }
  };

  const wordCount = message.trim() ? message.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-6">
      {/* Status Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-[#64748B]">Web Push Devices</p>
            <p className="text-xl font-black font-display text-[#0F172A]">{subscribedDevices}</p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
              pushConfigured ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
            }`}
          >
            VAPID {pushConfigured ? 'LIVE' : 'SETUP'}
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-[#64748B]">Zoho Promo Email</p>
            <p className="text-sm font-bold font-mono text-[#0F172A]">hello@cuzmify.com</p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
              emailConfigured ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
            }`}
          >
            SMTP {emailConfigured ? 'LIVE' : 'OFF'}
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-[#64748B]">Campaigns Sent</p>
            <p className="text-xl font-black font-display text-[#0F172A]">{campaigns.length}</p>
          </div>
          <Users className="w-5 h-5 text-[#0D5771]" />
        </div>
      </div>

      {/* Unified Multi-Channel Composer + Live Previewer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSendBroadcast}
          className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4 shadow-2xs"
        >
          <div>
            <h2 className="text-base font-extrabold font-display text-[#0F172A]">
              Create Multi-Channel Broadcast
            </h2>
            <p className="text-xs text-[#64748B]">
              Reach creators simultaneously via In-App Bell, Browser Web Push, and Branded Zoho Promo Email.
            </p>
          </div>

          {/* 1. Delivery Channels */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-[#334155] uppercase tracking-wider font-mono">
              1. Delivery Channels
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'IN_APP', label: 'In-App Bell', icon: <Bell className="w-4 h-4" /> },
                { id: 'PUSH', label: 'Web Push', icon: <BellRing className="w-4 h-4" /> },
                { id: 'EMAIL', label: 'Promo Email', icon: <Mail className="w-4 h-4" /> },
              ].map((ch) => {
                const active = channels.includes(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => toggleChannel(ch.id)}
                    className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      active
                        ? 'bg-[#0D5771] text-white border-[#0D5771] shadow-xs'
                        : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1]'
                    }`}
                  >
                    {ch.icon}
                    <span>{ch.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Audience Targeting */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-[#334155] uppercase tracking-wider font-mono">
                2. Target Creators
              </label>
              <span className="text-[11px] font-mono font-bold text-[#0D5771]">
                ~{estimatedAudience} {estimatedAudience === 1 ? 'creator' : 'creators'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'ALL', label: 'All Creators' },
                { id: 'free', label: 'Free Plan' },
                { id: 'pro', label: 'Pro Only' },
                { id: 'SPECIFIC', label: 'Pick Specific' },
              ].map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => setAudiencePlan(seg.id as 'ALL' | 'free' | 'pro' | 'SPECIFIC')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                    audiencePlan === seg.id
                      ? 'bg-[#071A24] text-white border-[#071A24]'
                      : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {seg.label}
                </button>
              ))}
            </div>

            {audiencePlan === 'SPECIFIC' && (
              <div className="max-h-36 overflow-y-auto p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
                {users.map((u) => {
                  const checked = selectedUserIds.includes(u.id);
                  return (
                    <label
                      key={u.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white text-xs cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSpecificUser(u.id)}
                          className="accent-[#0D5771]"
                        />
                        <span className="truncate font-semibold text-[#0F172A]">{u.name || u.email}</span>
                        <span className="truncate font-mono text-[10px] text-[#64748B]">{u.email}</span>
                      </span>
                      <span className="text-[10px] font-mono uppercase text-[#64748B]">{u.plan}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. Message Details */}
          <div className="space-y-3">
            <div>
              <label className="text-[11px] font-bold text-[#334155] block mb-1">
                Title / Email Subject *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Unlock 20% off Cuzmify Pro this week with LAUNCH20"
                className="w-full px-3.5 py-2.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-[#334155]">Message Body *</label>
                <span className="text-[10px] font-mono text-[#64748B]">
                  {channels.includes('EMAIL') ? `${wordCount} words` : `${message.length} chars`}
                </span>
              </div>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write a clear, helpful announcement or promo offer for your creators…"
                className="w-full px-3.5 py-2.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white resize-y"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-[#334155] block mb-1">Action URL</label>
                <input
                  type="text"
                  value={actionUrl}
                  onChange={(e) => setActionUrl(e.target.value)}
                  placeholder="/studio or /dashboard"
                  className="w-full px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771]"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#334155] block mb-1">Button Label</label>
                <input
                  type="text"
                  value={actionText}
                  onChange={(e) => setActionText(e.target.value)}
                  placeholder="Claim Offer →"
                  className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771]"
                />
              </div>
            </div>

            {/* Optional Banner Image (URL or Vercel Blob Upload) */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-[#334155] block">
                Optional Banner Image (shown in Email &amp; Rich Push)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://… or upload to Vercel Blob"
                  className="flex-1 px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771]"
                />
                <label className="px-3 py-2 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0">
                  {uploadingImage ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>Upload</span>
                  <input type="file" accept="image/*" onChange={handleBannerUpload} className="hidden" />
                </label>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={sending || !title.trim() || !message.trim() || channels.length === 0}
            className="w-full py-3 px-5 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>
              {sending
                ? 'Dispatching Campaign…'
                : `Send via ${channels.join(' + ')} to ${estimatedAudience} ${estimatedAudience === 1 ? 'Creator' : 'Creators'}`}
            </span>
          </button>
        </form>

        {/* Live Multi-Channel Previewer (Jureb-inspired Desktop Push / Mobile Push / Branded Email) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold font-display text-[#0F172A] flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-[#0D5771]" />
              <span>Live Preview</span>
            </h3>
            <div className="flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setPreviewMode('push_desktop')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                  previewMode === 'push_desktop' ? 'bg-white text-[#0D5771] shadow-2xs' : 'text-[#64748B]'
                }`}
              >
                <Monitor className="w-3 h-3" /> Web
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('push_mobile')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                  previewMode === 'push_mobile' ? 'bg-white text-[#0D5771] shadow-2xs' : 'text-[#64748B]'
                }`}
              >
                <Smartphone className="w-3 h-3" /> Mobile
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('email')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                  previewMode === 'email' ? 'bg-white text-[#0D5771] shadow-2xs' : 'text-[#64748B]'
                }`}
              >
                <Mail className="w-3 h-3" /> Email
              </button>
            </div>
          </div>

          <div className="flex-1 rounded-2xl bg-[#F1F5F9] border border-[#E2E8F0] p-4 flex items-center justify-center min-h-[280px]">
            {previewMode === 'push_desktop' && (
              <div className="w-full max-w-[320px] bg-white rounded-2xl border border-slate-200 shadow-lg p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-semibold">
                  <span className="flex items-center gap-1.5 text-[#0D5771] font-bold">
                    <span className="w-2 h-2 rounded-full bg-[#0D5771]" />
                    cuzmify.com • now
                  </span>
                  <span>✕</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="text-xs font-extrabold text-slate-900 truncate">
                      {title.trim() || 'Your Notification Title'}
                    </p>
                    <p className="text-[11px] text-slate-600 line-clamp-3 leading-relaxed">
                      {message.trim() || 'Your message preview will appear here as you type.'}
                    </p>
                  </div>
                  {imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageUrl} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
                  )}
                </div>
              </div>
            )}

            {previewMode === 'push_mobile' && (
              <div className="w-[260px] rounded-[28px] bg-[#071A24] p-3 border-4 border-slate-800 shadow-xl space-y-3">
                <div className="text-center text-white/80 font-mono text-lg font-bold pt-2">09:41</div>
                <div className="bg-white/95 rounded-2xl p-3 space-y-1.5 shadow-md">
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span className="font-bold text-[#0D5771]">CUZMIFY</span>
                    <span>now</span>
                  </div>
                  <p className="text-xs font-extrabold text-slate-900 line-clamp-1">
                    {title.trim() || 'Your Notification Title'}
                  </p>
                  <p className="text-[11px] text-slate-600 line-clamp-2 leading-snug">
                    {message.trim() || 'Your mobile lock-screen alert preview.'}
                  </p>
                  {imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageUrl} alt="" className="w-full h-24 rounded-xl object-cover mt-1" />
                  )}
                </div>
              </div>
            )}

            {previewMode === 'email' && (
              <div className="w-full bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-black tracking-tight text-slate-900">
                    CUZM<span className="text-[#0D5771]">IFY</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">hello@cuzmify.com</span>
                </div>
                <div className="p-4 space-y-2.5">
                  {imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageUrl} alt="" className="w-full h-28 rounded-xl object-cover" />
                  )}
                  <h4 className="text-sm font-extrabold text-slate-900">
                    {title.trim() || 'Your Promotional Email Subject'}
                  </h4>
                  <p className="text-[11px] text-slate-600 whitespace-pre-line leading-relaxed">
                    {message.trim() || 'Hi Creator,\n\nYour branded promotional email body renders here.'}
                  </p>
                  <span className="inline-block px-3.5 py-2 rounded-xl bg-[#0D5771] text-white text-[11px] font-bold">
                    {actionText.trim() || 'Open Cuzmify'} →
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Campaign History & Delivery Analytics */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3.5 shadow-2xs">
        <h3 className="text-sm font-extrabold font-display text-[#0F172A]">
          Sent Campaigns &amp; Delivery Analytics ({campaigns.length})
        </h3>
        {loadingHistory ? (
          <div className="py-8 flex justify-center">
            <Loader2 className="w-5 h-5 text-[#0D5771] animate-spin" />
          </div>
        ) : campaigns.length === 0 ? (
          <p className="text-xs text-[#64748B] py-6 text-center">
            No broadcasts sent yet. Compose your first announcement or promotional offer above.
          </p>
        ) : (
          <div className="space-y-2.5">
            {campaigns.map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-[#0F172A]">{c.title}</span>
                    {c.channels.map((ch) => (
                      <span
                        key={ch}
                        className="px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[10px] font-mono font-bold text-[#0D5771]"
                      >
                        {ch}
                      </span>
                    ))}
                    <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-mono font-bold uppercase">
                      {c.audiencePlan} ({c.targetCount})
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] line-clamp-2">{c.message}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0 font-mono text-[11px] flex-wrap">
                  {c.channels.includes('IN_APP') && (
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[#0F172A]">
                      In-App: <strong>{c.inAppSent}</strong> ({c.readCount || 0} read)
                    </span>
                  )}
                  {c.channels.includes('PUSH') && (
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[#0D5771]">
                      Push: <strong>{c.pushSent}</strong>
                    </span>
                  )}
                  {c.channels.includes('EMAIL') && (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Email: <strong>{c.emailSent}</strong>
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
