'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  Link2,
  Plus,
  Share2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { SocialLinkItem } from '@/core/blueprint-schema';
import {
  buildSocialPlatformUrl,
  getSocialPlatformLabel,
  renderCzIcon,
  type SocialPlatform,
} from '@/core/icon-registry';
import { useEditor } from '../engine/EditorContext';

interface PlatformMeta {
  id: SocialPlatform;
  label: string;
  placeholder: string;
}

const PLATFORM_CATALOG: PlatformMeta[] = [
  { id: 'instagram', label: 'Instagram', placeholder: '@yourstudio or https://instagram.com/yourstudio' },
  { id: 'tiktok', label: 'TikTok', placeholder: '@yourstudio or https://tiktok.com/@yourstudio' },
  { id: 'youtube', label: 'YouTube', placeholder: '@yourchannel or https://youtube.com/@yourchannel' },
  { id: 'x', label: 'X (Twitter)', placeholder: '@yourhandle or https://x.com/yourhandle' },
  { id: 'facebook', label: 'Facebook', placeholder: 'yourpage or https://facebook.com/yourpage' },
  { id: 'whatsapp', label: 'WhatsApp', placeholder: '2348012345678 or https://wa.me/...' },
  { id: 'snapchat', label: 'Snapchat', placeholder: 'username or https://snapchat.com/add/...' },
  { id: 'threads', label: 'Threads', placeholder: '@yourhandle or https://threads.net/@...' },
  { id: 'pinterest', label: 'Pinterest', placeholder: 'username or https://pinterest.com/...' },
  { id: 'linkedin', label: 'LinkedIn', placeholder: 'company/yourbrand or https://linkedin.com/in/...' },
  { id: 'telegram', label: 'Telegram', placeholder: 'yourchannel or https://t.me/...' },
  { id: 'googlemaps', label: 'Google Maps', placeholder: 'https://maps.google.com/?q=...' },
  { id: 'linktree', label: 'Linktree', placeholder: 'yourname or https://linktr.ee/...' },
  { id: 'spotify', label: 'Spotify', placeholder: 'https://open.spotify.com/...' },
  { id: 'behance', label: 'Behance', placeholder: 'yourportfolio or https://behance.net/...' },
  { id: 'dribbble', label: 'Dribbble', placeholder: 'yourname or https://dribbble.com/...' },
  { id: 'website', label: 'Website', placeholder: 'https://yourwebsite.com' },
];

export function SocialLinksPanel() {
  const { service, setSaveToast, handleSave } = useEditor();
  const [draftPlatform, setDraftPlatform] = useState<SocialPlatform>('tiktok');
  const [draftValue, setDraftValue] = useState('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');

  if (!service) return null;

  const bp = service.getBlueprint();
  const profile = bp.profile;
  const savedLinks: SocialLinkItem[] = profile.socialLinks || [];
  const legacyIg = (profile.instagramHandle || profile.instagram || '').replace(/^@/, '').trim();
  const waPhone = (bp.modules?.whatsapp?.phoneNumber || profile.whatsapp || '').replace(/[^\d]/g, '');

  const configuredPlatformSet = useMemo(() => {
    const set = new Set<string>(savedLinks.map((l) => l.platform.toLowerCase()));
    if (legacyIg) set.add('instagram');
    if (waPhone) set.add('whatsapp');
    return set;
  }, [savedLinks, legacyIg, waPhone]);

  const commitSocialLinks = (nextLinks: SocialLinkItem[], toastMsg: string, syncIgHandle?: string) => {
    const updates: Partial<typeof profile> = { socialLinks: nextLinks };
    if (syncIgHandle !== undefined) {
      updates.instagramHandle = syncIgHandle;
      updates.instagram = syncIgHandle;
    }
    service.updateProfile(updates);
    service.syncCanvasWithBlueprint();
    setSaveToast(toastMsg);
    setTimeout(() => setSaveToast(null), 2600);
    requestAnimationFrame(() => void handleSave(true));
  };

  const extractHandle = (platform: SocialPlatform, raw: string): string | undefined => {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    if (!/^https?:\/\//i.test(trimmed)) {
      if (platform === 'whatsapp' || platform === 'website' || platform === 'googlemaps' || platform === 'spotify') {
        return trimmed;
      }
      return `@${trimmed.replace(/^@/, '')}`;
    }
    return undefined;
  };

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = draftValue.trim();
    if (!raw) return;
    const normalizedUrl = buildSocialPlatformUrl(draftPlatform, raw);
    if (!normalizedUrl) {
      setSaveToast('Please enter a valid handle or https:// link');
      setTimeout(() => setSaveToast(null), 2400);
      return;
    }

    const handle = extractHandle(draftPlatform, raw);
    const nextItem: SocialLinkItem = {
      platform: draftPlatform,
      url: normalizedUrl,
      ...(handle ? { handle } : {}),
    };

    const existingIdx = savedLinks.findIndex((l) => l.platform === draftPlatform);
    const nextLinks =
      existingIdx >= 0
        ? savedLinks.map((l, idx) => (idx === existingIdx ? nextItem : l))
        : [...savedLinks, nextItem];

    const igSync =
      draftPlatform === 'instagram'
        ? raw
            .replace(/^https?:\/\/(?:www\.)?instagram\.com\//i, '')
            .replace(/^@/, '')
            .split(/[/?#]/)[0]
            .trim()
        : undefined;

    commitSocialLinks(nextLinks, `✓ Saved ${getSocialPlatformLabel(draftPlatform)} link`, igSync);
    setDraftValue('');
  };

  const handleSaveInlineEdit = (idx: number, platform: SocialPlatform) => {
    const raw = editingValue.trim();
    if (!raw) return;
    const normalizedUrl = buildSocialPlatformUrl(platform, raw);
    if (!normalizedUrl) return;
    const handle = extractHandle(platform, raw);
    const nextLinks = savedLinks.map((item, i) =>
      i === idx
        ? {
            ...item,
            url: normalizedUrl,
            handle,
          }
        : item
    );
    const igSync =
      platform === 'instagram'
        ? raw
            .replace(/^https?:\/\/(?:www\.)?instagram\.com\//i, '')
            .replace(/^@/, '')
            .split(/[/?#]/)[0]
            .trim()
        : undefined;

    setEditingIdx(null);
    commitSocialLinks(nextLinks, `✓ Updated ${getSocialPlatformLabel(platform)} link`, igSync);
  };

  const handleRemoveLink = (idx: number) => {
    const target = savedLinks[idx];
    const nextLinks = savedLinks.filter((_, i) => i !== idx);
    commitSocialLinks(nextLinks, `Removed ${getSocialPlatformLabel(target?.platform || 'social')} link`);
  };

  const activePlatformMeta = PLATFORM_CATALOG.find((p) => p.id === draftPlatform) || PLATFORM_CATALOG[0];
  const draftPreviewUrl = draftValue.trim() ? buildSocialPlatformUrl(draftPlatform, draftValue.trim()) : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 font-display flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#0D5771]" />
            Social Media Links
          </h2>
          <p className="text-xs text-slate-500">
            Connect your social profiles once — they sync automatically to your footer, social bars, and AI-added icons.
          </p>
        </div>
        <span className="self-start sm:self-auto px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#0D5771]/10 text-[#0D5771] border border-[#0D5771]/20 shrink-0">
          {configuredPlatformSet.size} Connected
        </span>
      </div>

      {/* AI Auto-Link Explainer Banner */}
      <div className="p-4 rounded-2xl bg-sky-50/80 border border-sky-200/80 flex items-start gap-3">
        <div className="w-8 h-8 rounded-xl bg-white border border-sky-200 flex items-center justify-center text-[#0D5771] shrink-0">
          <ShieldCheck className="w-4 h-4" />
        </div>
        <div className="text-xs text-slate-700 leading-relaxed">
          <strong className="text-slate-900">Smart AI Auto-Linking:</strong> When you ask Cuzmify AI to add any social icon (TikTok, Instagram, YouTube, X, etc.), it automatically links to the profile saved here. If you haven&apos;t set a platform yet, it safely uses <code className="px-1 py-0.5 rounded bg-white border border-slate-200 text-[11px]">#</code> and connects live the moment you add it here.
        </div>
      </div>

      {/* Quick Platform Picker + Add Form */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 font-mono block">
            1. Choose a Platform
          </label>
          <div className="flex flex-wrap gap-2">
            {PLATFORM_CATALOG.map((p) => {
              const isSelected = draftPlatform === p.id;
              const isConnected = configuredPlatformSet.has(p.id);
              const iconMarkup =
                renderCzIcon(p.id, { size: 15, color: isSelected ? '#FFFFFF' : 'brand' }) ||
                renderCzIcon('globe', { size: 15, color: isSelected ? '#FFFFFF' : '#0D5771' });
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setDraftPlatform(p.id);
                    const existing = savedLinks.find((l) => l.platform === p.id);
                    if (existing) {
                      setDraftValue(existing.handle || existing.url);
                    } else if (p.id === 'instagram' && legacyIg) {
                      setDraftValue(`@${legacyIg}`);
                    } else {
                      setDraftValue('');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#0D5771] text-white border-[#0D5771] shadow-xs'
                      : isConnected
                        ? 'bg-emerald-50/70 text-emerald-900 border-emerald-200 hover:border-emerald-300'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span dangerouslySetInnerHTML={{ __html: iconMarkup }} />
                  <span>{p.label}</span>
                  {isConnected && !isSelected && <Check className="w-3 h-3 text-emerald-600" />}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleAddLink} className="space-y-2.5 pt-2 border-t border-slate-100">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 font-mono block">
            2. Paste Your {activePlatformMeta.label} Handle or Profile Link
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex-1 relative">
              <input
                type="text"
                value={draftValue}
                onChange={(e) => setDraftValue(e.target.value)}
                placeholder={activePlatformMeta.placeholder}
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={!draftValue.trim()}
              className="px-4 py-2.5 rounded-xl bg-[#0D5771] hover:bg-[#083D50] disabled:opacity-45 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{savedLinks.some((l) => l.platform === draftPlatform) ? 'Update Link' : 'Save Link'}</span>
            </button>
          </div>
          {draftPreviewUrl && (
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <Link2 className="w-3 h-3 text-emerald-600 shrink-0" />
              <span className="truncate">
                Will link to: <strong className="text-slate-700 font-mono">{draftPreviewUrl}</strong>
              </span>
            </p>
          )}
        </form>
      </div>

      {/* Connected Social Links List */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 font-mono">
            Your Connected Links
          </h3>
          <span className="text-[11px] text-slate-400">Rendered automatically in your site footer</span>
        </div>

        {savedLinks.length === 0 && !legacyIg && !waPhone ? (
          <div className="py-8 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4">
            <p className="text-xs font-bold text-slate-700">No social links added yet</p>
            <p className="text-[11px] text-slate-500 mt-1">
              Pick a platform above and paste your handle or link so visitors can follow you from your website.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {savedLinks.map((item, idx) => {
              const iconMarkup =
                renderCzIcon(item.platform, { size: 17, color: 'brand' }) ||
                renderCzIcon('globe', { size: 17, color: '#0D5771' });
              const isEditing = editingIdx === idx;
              return (
                <div
                  key={`${item.platform}-${idx}`}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <span dangerouslySetInnerHTML={{ __html: iconMarkup }} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900">
                        {getSocialPlatformLabel(item.platform)}
                        {item.handle ? <span className="text-slate-500 font-normal ml-1.5">{item.handle}</span> : null}
                      </p>
                      {isEditing ? (
                        <div className="flex items-center gap-1.5 mt-1">
                          <input
                            type="text"
                            value={editingValue}
                            onChange={(e) => setEditingValue(e.target.value)}
                            className="flex-1 min-w-0 px-2.5 py-1 text-xs bg-white border border-[#0D5771] rounded-lg focus:outline-none"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveInlineEdit(idx, item.platform)}
                            className="px-2.5 py-1 rounded-lg bg-[#0D5771] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingIdx(null)}
                            className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500 font-mono truncate">{item.url}</p>
                      )}
                    </div>
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingIdx(idx);
                          setEditingValue(item.handle || item.url);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
                      >
                        Edit
                      </button>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Open ${getSocialPlatformLabel(item.platform)}`}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-500"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleRemoveLink(idx)}
                        title="Remove link"
                        className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-red-50 hover:text-red-600 text-slate-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Auto-synced Instagram fallback row (if connected in IG module but not explicitly in socialLinks) */}
            {legacyIg && !savedLinks.some((l) => l.platform === 'instagram') && (
              <div className="p-3 rounded-xl border border-emerald-200/80 bg-emerald-50/40 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white border border-emerald-200 flex items-center justify-center shrink-0">
                    <span dangerouslySetInnerHTML={{ __html: renderCzIcon('instagram', { size: 17, color: 'brand' }) }} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">
                      Instagram <span className="text-slate-500 font-normal">@{legacyIg}</span>
                    </p>
                    <p className="text-[11px] text-emerald-700 font-medium">Auto-synced from Instagram Portfolio</p>
                  </div>
                </div>
                <a
                  href={`https://instagram.com/${legacyIg}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-700"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            {/* Auto-synced WhatsApp fallback row (if configured in WhatsApp Enquiries module) */}
            {waPhone && !savedLinks.some((l) => l.platform === 'whatsapp') && (
              <div className="p-3 rounded-xl border border-emerald-200/80 bg-emerald-50/40 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white border border-emerald-200 flex items-center justify-center shrink-0">
                    <span dangerouslySetInnerHTML={{ __html: renderCzIcon('whatsapp', { size: 17, color: 'brand' }) }} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">WhatsApp</p>
                    <p className="text-[11px] text-emerald-700 font-medium">Auto-synced from WhatsApp Enquiries</p>
                  </div>
                </div>
                <a
                  href={`https://wa.me/${waPhone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-700"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
