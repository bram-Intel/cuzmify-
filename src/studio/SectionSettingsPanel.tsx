'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Settings,
  Sliders,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CuzmifyAiIcon } from '@/components/ui/CuzmifyLogo';
import type {
  BlueprintCustomSection,
  BlueprintCustomSectionLayout,
  BusinessBlueprint,
  TemplateDesignOverrides,
} from '@/core/blueprint-schema';
import { resolveTemplateEngineId } from '@/core/template-engines';
import { getAssetRenderSource, resolveAssetMediaKind } from '@/core/media-utils';
import { uploadMediaFile } from '@/lib/media-upload';
import { resolveSafeEmbedIframeUrl } from '@/components/site-renderer/blocks/CustomSectionsBlock';
import { useEditor } from './engine/EditorContext';
import type { CanonicalSectionItem } from './sections-catalog';

// ── Shared Helpers ──────────────────────────────────────────────────────────

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(val: string): string {
  if (!val) return '';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

function addHoursIso(hours: number): string {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}

function ensureTemplateOverrides(bp: BusinessBlueprint, templateId: string): TemplateDesignOverrides {
  if (!bp.templateDesignOverrides) {
    bp.templateDesignOverrides = {};
  }
  if (!bp.templateDesignOverrides[templateId]) {
    bp.templateDesignOverrides[templateId] = bp.designOverrides
      ? JSON.parse(JSON.stringify(bp.designOverrides))
      : {};
  }
  return bp.templateDesignOverrides[templateId];
}

function findCustomSectionMutable(
  bp: BusinessBlueprint,
  sectionId: string,
  activePageSlug?: string | null
): BlueprintCustomSection | null {
  if (activePageSlug) {
    const pg = (bp.pages || []).find((p) => p.slug === activePageSlug);
    const inPage = pg?.sections?.find((s) => s.id === sectionId);
    if (inPage) return inPage;
  }
  const inHome = (bp.customSections || []).find((s) => s.id === sectionId);
  if (inHome) return inHome;
  for (const pg of bp.pages || []) {
    const found = (pg.sections || []).find((s) => s.id === sectionId);
    if (found) return found;
  }
  return null;
}

// ── Clean Reusable Controls (Desktop + Mobile Touch Native) ─────────────────

function SettingGroup({
  title,
  badge,
  collapsible = false,
  defaultOpen = true,
  children,
}: {
  title: string;
  badge?: string;
  collapsible?: boolean;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-2xs space-y-3">
      {collapsible ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={`w-full flex items-center justify-between gap-2 text-left cursor-pointer ${
            open ? 'pb-2 border-b border-slate-100' : ''
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700 font-mono">
            {title}
          </span>
          <span className="inline-flex items-center gap-1.5 shrink-0">
            {badge ? (
              <span className="text-[9px] font-bold font-mono uppercase px-2 py-0.5 rounded-full bg-[#0D5771]/10 text-[#0D5771]">
                {badge}
              </span>
            ) : null}
            {open ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </span>
        </button>
      ) : (
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700 font-mono">
            {title}
          </span>
          {badge ? (
            <span className="text-[9px] font-bold font-mono uppercase px-2 py-0.5 rounded-full bg-[#0D5771]/10 text-[#0D5771]">
              {badge}
            </span>
          ) : null}
        </div>
      )}
      {(!collapsible || open) ? children : null}
    </div>
  );
}

function moveArrayItem<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  const [moved] = copy.splice(index, 1);
  copy.splice(target, 0, moved);
  return copy;
}

function SegmentedChoice<T extends string | number>({
  label,
  value,
  options,
  onChange,
  columns = 3,
}: {
  label?: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (val: T) => void;
  columns?: 2 | 3 | 4 | 5;
}) {
  const gridCls =
    columns === 2
      ? 'grid-cols-2'
      : columns === 4
        ? 'grid-cols-4'
        : columns === 5
          ? 'grid-cols-5'
          : 'grid-cols-3';
  return (
    <div className="space-y-1.5">
      {label ? <label className="text-[11px] font-bold text-slate-700 block">{label}</label> : null}
      <div className={`grid ${gridCls} gap-1.5`}>
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`min-h-[34px] px-2 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer truncate ${
                active
                  ? 'bg-[#0D5771] text-white border-[#0D5771] shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#0D5771]/40 hover:bg-white'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-3 py-1.5 text-left cursor-pointer"
    >
      <div className="min-w-0">
        <p className="text-[11px] font-bold text-slate-800 leading-tight">{label}</p>
        {hint ? <p className="text-[10px] text-slate-500 leading-snug mt-0.5">{hint}</p> : null}
      </div>
      <span
        className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
          checked ? 'bg-[#0D5771] justify-end' : 'bg-slate-300 justify-start'
        }`}
      >
        <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
      </span>
    </button>
  );
}

function NumberStepper({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  presets,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  presets?: Array<{ label: string; value: number }>;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-slate-700">{label}</span>
        <span className="text-[11px] font-mono font-bold text-[#0D5771] bg-[#0D5771]/10 px-2 py-0.5 rounded-lg">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#0D5771]"
      />
      {presets && presets.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {presets.map((p) => {
            const active = value === p.value;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => onChange(p.value)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold font-mono border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0D5771] text-white border-[#0D5771]'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-white'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function TextField({
  label,
  value,
  placeholder,
  multiline = false,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  multiline?: boolean;
  onChange: (val: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="text-[11px] font-bold text-slate-700 block">{label}</label>
      {multiline ? (
        <textarea
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0D5771] focus:bg-white resize-y"
        />
      ) : (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0D5771] focus:bg-white"
        />
      )}
    </div>
  );
}

function VaultImagePicker({
  label,
  value,
  blueprint,
  onSelect,
  onUploadComplete,
}: {
  label: string;
  value?: string;
  blueprint: BusinessBlueprint;
  onSelect: (url: string) => void;
  onUploadComplete?: (url: string, name: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const vault = (blueprint.mediaVault || []).filter((m) => Boolean(getAssetRenderSource(m) || m.url));

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await uploadMediaFile(file, { maxDimension: 1400, quality: 0.84 });
      if (url) {
        onSelect(url);
        onUploadComplete?.(url, file.name.replace(/\.[^/.]+$/, ''));
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-slate-700">{label}</span>
        <div className="flex items-center gap-1">
          <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="px-2 py-1 rounded-lg bg-[#0D5771] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
          >
            <Upload className="w-3 h-3" />
            <span>{uploading ? 'Uploading...' : 'Upload'}</span>
          </button>
          {vault.length > 0 ? (
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
            >
              {pickerOpen ? 'Hide Vault' : `Vault (${vault.length})`}
            </button>
          ) : null}
        </div>
      </div>

      {value ? (
        <div className="relative h-24 rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
          <img src={value} alt={label} className="w-full h-full object-cover" />
        </div>
      ) : (
        <div className="h-16 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-[11px] text-slate-400">
          No image selected
        </div>
      )}

      {pickerOpen && vault.length > 0 ? (
        <div className="grid grid-cols-4 gap-1.5 pt-1">
          {vault.slice(0, 12).map((m) => {
            const src = getAssetRenderSource(m) || m.url;
            const active = value === src || value === m.url;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onSelect(src);
                  setPickerOpen(false);
                }}
                className={`relative aspect-square rounded-lg overflow-hidden border-2 cursor-pointer ${
                  active ? 'border-[#0D5771] ring-2 ring-[#0D5771]/20' : 'border-slate-200'
                }`}
              >
                <img src={m.thumbnailUrl || src} alt={m.name} className="w-full h-full object-cover" />
                {active ? (
                  <span className="absolute inset-0 bg-[#0D5771]/35 flex items-center justify-center text-white">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function ButtonDestinationField({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  const presets = [
    { label: 'Booking Form', value: '#booking' },
    { label: 'Services', value: '#services' },
    { label: 'Gallery', value: '#portfolio' },
  ];
  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-bold text-slate-700 block">Where Button Goes</label>
      <div className="grid grid-cols-3 gap-1">
        {presets.map((p) => {
          const active = value === p.value;
          return (
            <button
              key={p.value}
              type="button"
              onClick={() => onChange(p.value)}
              className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border cursor-pointer transition-colors ${
                active
                  ? 'bg-[#0D5771] text-white border-[#0D5771]'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-white'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Or paste any website / WhatsApp link"
        className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 focus:outline-none focus:border-[#0D5771] focus:bg-white"
      />
    </div>
  );
}

// ── Main Universal SectionSettingsPanel ─────────────────────────────────────

export interface SectionSettingsPanelProps {
  section: CanonicalSectionItem;
  activePageSlug?: string | null;
  variant?: 'desktop' | 'mobile';
  onBack?: () => void;
  onClose?: () => void;
  onOpenAiForSection?: () => void;
}

const ITEM_LAYOUT_OPTIONS: Array<{ value: BlueprintCustomSectionLayout; label: string }> = [
  { value: 'cards', label: 'Cards' },
  { value: 'checklist', label: 'Checklist' },
  { value: 'process_steps', label: 'Steps' },
  { value: 'tabs', label: 'Tabs' },
  { value: 'stats_strip', label: 'Stats' },
  { value: 'hours_info', label: 'Hours' },
  { value: 'ticker_strip', label: 'Ticker' },
];

export function SectionSettingsPanel({
  section,
  activePageSlug = null,
  variant = 'desktop',
  onBack,
  onClose,
  onOpenAiForSection,
}: SectionSettingsPanelProps) {
  const {
    blueprint,
    templateId,
    service,
    projectId,
    handleSave,
    setActiveModuleModal,
    setSaveToast,
    activePageSlug: ctxActivePageSlug,
    setActivePageSlug,
  } = useEditor();

  const resolvedPageSlug = activePageSlug ?? ctxActivePageSlug;
  const saveDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [confirmDeletePage, setConfirmDeletePage] = useState(false);

  // Local draft forms for inline Testimonials / FAQ / Booking Field / Custom Item additions
  const [newReview, setNewReview] = useState({ clientName: '', roleOrEvent: '', quote: '' });
  const [newFaq, setNewFaq] = useState({ question: '', answer: '' });
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<'text' | 'textarea' | 'date'>('text');
  const [expandedCardIdx, setExpandedCardIdx] = useState<number | null>(null);

  useEffect(() => {
    return () => {
      if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
    };
  }, []);

  if (!blueprint || !service) return null;

  const activeTpl = resolveTemplateEngineId(templateId || blueprint.templateId);
  const overrides: TemplateDesignOverrides =
    blueprint.templateDesignOverrides?.[activeTpl] || blueprint.designOverrides || {};

  const commitBlueprint = (mutator: (draft: BusinessBlueprint) => void, toastMsg?: string) => {
    const latest = service.getBlueprint();
    const draft: BusinessBlueprint = JSON.parse(JSON.stringify(latest));
    mutator(draft);
    draft.updatedAt = new Date().toISOString();
    service.applyExternalBlueprint(draft, projectId);
    if (toastMsg) {
      setSaveToast(toastMsg);
      setTimeout(() => setSaveToast(null), 2000);
    }
    if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
    saveDebounceRef.current = setTimeout(() => {
      void handleSave(true);
    }, 650);
  };

  const patchDesign = (patch: Partial<TemplateDesignOverrides>, toastMsg?: string) => {
    commitBlueprint((draft) => {
      const ov = ensureTemplateOverrides(draft, activeTpl);
      Object.assign(ov, patch);
    }, toastMsg);
  };

  const patchMobileDesign = (patch: Partial<NonNullable<TemplateDesignOverrides['responsive']>['mobile']>) => {
    commitBlueprint((draft) => {
      const ov = ensureTemplateOverrides(draft, activeTpl);
      if (!ov.responsive) ov.responsive = {};
      ov.responsive.mobile = { ...(ov.responsive.mobile || {}), ...patch };
    });
  };

  const patchCopy = (key: keyof NonNullable<BusinessBlueprint['customCopy']>, value: string) => {
    commitBlueprint((draft) => {
      if (!draft.customCopy) draft.customCopy = {};
      draft.customCopy[key] = value;
    });
  };

  const patchCustomSection = (
    sectionId: string,
    mutator: (sec: BlueprintCustomSection) => void,
    toastMsg?: string
  ) => {
    commitBlueprint((draft) => {
      const sec = findCustomSectionMutable(draft, sectionId, resolvedPageSlug);
      if (sec) mutator(sec);
    }, toastMsg);
  };

  const handleRemoveThisSection = () => {
    service.removeSectionByDescriptor({
      sectionKey: section.sectionKey,
      customSectionId: section.customSectionId,
      slotId: section.slotId,
      pageSlug: resolvedPageSlug || undefined,
    });
    setSaveToast(`Removed "${section.label}"`);
    setTimeout(() => setSaveToast(null), 2000);
    onBack?.();
  };

  // ── Per-Section Renderers ─────────────────────────────────────────────────

  const renderHeroSettings = () => {
    const bespoke = blueprint.bespokeHero;
    const heroLayout = overrides.heroLayout || (activeTpl === 'editorial-atelier' ? 'split' : 'full_bleed');

    return (
      <>
        {bespoke ? (
          <SettingGroup title="Bespoke AI Hero Active" badge="Bespoke">
            <p className="text-[11px] text-slate-600 leading-relaxed">
              This hero uses a custom AI-composed layout with live Cuzmify media &amp; WhatsApp bindings.
            </p>
            <TextField
              label="Hero Label"
              value={bespoke.title || ''}
              onChange={(val) =>
                commitBlueprint((draft) => {
                  if (draft.bespokeHero) draft.bespokeHero.title = val;
                })
              }
            />
            <button
              type="button"
              onClick={() =>
                commitBlueprint((draft) => {
                  delete draft.bespokeHero;
                }, '✓ Reverted to standard template Hero')
              }
              className="w-full py-2 px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Revert to Standard Hero</span>
            </button>
          </SettingGroup>
        ) : (
          <>
            <SettingGroup title="Hero Look & Title">
              <SegmentedChoice
                label="Hero Style"
                columns={2}
                value={heroLayout}
                options={[
                  { value: 'split_bleed', label: '50/50 Bleed' },
                  { value: 'avatar_glass', label: 'Glass Profile' },
                  { value: 'typo_poster', label: 'Typo Poster' },
                  { value: 'editorial_cover', label: 'Moody Cover' },
                  { value: 'full_bleed', label: 'Full Photo' },
                  { value: 'split', label: 'Side by Side' },
                  { value: 'centered', label: 'Centered' },
                  { value: 'asymmetric', label: 'Offset' },
                  { value: 'minimal_card', label: 'Minimal' },
                  { value: 'poster', label: 'Poster Art' },
                ]}
                onChange={(val) => patchDesign({ heroLayout: val })}
              />
              <SegmentedChoice
                label="Top Navigation Bar"
                columns={4}
                value={blueprint.sectionVisibility?.navbar === false ? 'none' : overrides.navStyle || 'classic'}
                options={[
                  { value: 'classic', label: 'Classic' },
                  { value: 'centered', label: 'Centered' },
                  { value: 'floating_pill', label: 'Pill' },
                  { value: 'none', label: 'Hidden' },
                ]}
                onChange={(val) =>
                  commitBlueprint((draft) => {
                    const ov = ensureTemplateOverrides(draft, activeTpl);
                    ov.navStyle = val;
                    draft.sectionVisibility = {
                      ...(draft.sectionVisibility || {}),
                      navbar: val !== 'none',
                    };
                  })
                }
              />
              <SegmentedChoice
                label="Text Position"
                columns={2}
                value={overrides.heroTextAlign || (heroLayout === 'centered' ? 'center' : 'left')}
                options={[
                  { value: 'left', label: 'Left' },
                  { value: 'center', label: 'Center' },
                ]}
                onChange={(val) => patchDesign({ heroTextAlign: val })}
              />
              <SegmentedChoice
                label="Title Size"
                columns={3}
                value={overrides.fontScale || 'normal'}
                options={[
                  { value: 'compact', label: 'Small' },
                  { value: 'normal', label: 'Medium' },
                  { value: 'large', label: 'Big' },
                ]}
                onChange={(val) => patchDesign({ fontScale: val })}
              />
              <SegmentedChoice
                label="Title Style"
                columns={2}
                value={overrides.headlineStyle || 'solid'}
                options={[
                  { value: 'solid', label: 'Classic' },
                  { value: 'gradient', label: 'Color Glow' },
                ]}
                onChange={(val) => patchDesign({ headlineStyle: val })}
              />
            </SettingGroup>

            <SettingGroup title="Typography, Motion & Texture" collapsible defaultOpen={false}>
              <SegmentedChoice
                label="Site Scroll Animation"
                columns={2}
                value={overrides.motionPreset || 'subtle'}
                options={[
                  { value: 'none', label: 'Off (Instant)' },
                  { value: 'subtle', label: 'Crisp Fade' },
                  { value: 'editorial', label: 'Editorial Glide' },
                  { value: 'cinematic', label: 'Cinematic Flow' },
                ]}
                onChange={(val) => patchDesign({ motionPreset: val })}
              />
              <SegmentedChoice
                label="Section Flow Dividers"
                columns={3}
                value={overrides.sectionTransition || 'flat'}
                options={[
                  { value: 'flat', label: 'Clean' },
                  { value: 'curve', label: 'Curve' },
                  { value: 'wave', label: 'Wave' },
                  { value: 'diagonal', label: 'Angle' },
                  { value: 'glow_blend', label: 'Soft Glow' },
                ]}
                onChange={(val) => patchDesign({ sectionTransition: val })}
              />
              <ToggleRow
                label="Photo Hover Zoom"
                hint="Smoothly zoom portfolio photos on hover (live site)"
                checked={Boolean(overrides.imageHoverZoom)}
                onChange={(enabled) => patchDesign({ imageHoverZoom: enabled })}
              />
              <SegmentedChoice
                label="Font Personality"
                columns={3}
                value={overrides.fontMood || 'editorial_serif'}
                options={[
                  { value: 'editorial_serif', label: 'Editorial' },
                  { value: 'soft_luxe', label: 'Soft Luxe' },
                  { value: 'modern_sans', label: 'Modern' },
                  { value: 'tech_mono', label: 'Tech Mono' },
                  { value: 'artistic_grotesk', label: 'Artistic' },
                  { value: 'corporate_serif', label: 'Corporate' },
                ]}
                onChange={(val) => patchDesign({ fontMood: val })}
              />
              <SegmentedChoice
                label="Canvas Texture"
                columns={3}
                value={overrides.backgroundPattern || 'none'}
                options={[
                  { value: 'none', label: 'Clean' },
                  { value: 'wave_lines', label: 'Silk Waves' },
                  { value: 'iso_grid', label: 'Iso Mesh' },
                  { value: 'silk_mesh', label: 'Silk Glow' },
                  { value: 'tech_grid', label: 'Tech Grid' },
                  { value: 'dot_matrix', label: 'Dot Grid' },
                  { value: 'editorial_lines', label: 'Columns' },
                ]}
                onChange={(val) => patchDesign({ backgroundPattern: val })}
              />
              <SegmentedChoice
                label="Button Shape"
                columns={3}
                value={overrides.buttonRadius || 'pill'}
                options={[
                  { value: 'pill', label: 'Pill' },
                  { value: 'rounded', label: 'Rounded' },
                  { value: 'sharp', label: 'Sharp' },
                ]}
                onChange={(val) => patchDesign({ buttonRadius: val })}
              />
              <TextField
                label="Main Button Text"
                value={blueprint.customCopy?.primaryCta || ''}
                placeholder="e.g. Book a Session"
                onChange={(val) => patchCopy('primaryCta', val)}
              />
              <TextField
                label="Small Top Badge"
                value={blueprint.customCopy?.heroBadge || ''}
                placeholder="e.g. Lagos • Bridal Artistry"
                onChange={(val) => patchCopy('heroBadge', val)}
              />
            </SettingGroup>

            <SettingGroup title="Cover Photo / Video">
              <ToggleRow
                label="Show Cover Photo / Video"
                hint="Turn off for a clean text-only top section"
                checked={!overrides.hideHeroImage}
                onChange={(show) => patchDesign({ hideHeroImage: !show })}
              />
              {!overrides.hideHeroImage ? (
                <>
                  <ToggleRow
                    label="Auto-Play Photo Slideshow"
                    hint="Smoothly fade between up to 5 portfolio photos in your cover"
                    checked={Boolean(overrides.heroSlideshow)}
                    onChange={(enabled) => patchDesign({ heroSlideshow: enabled })}
                  />
                  {overrides.heroSlideshow ? (() => {
                    const eligiblePhotos = (blueprint.mediaVault || []).filter(
                      (m) =>
                        Boolean(getAssetRenderSource(m)) &&
                        m.type !== 'logo' &&
                        m.type !== 'testimonial' &&
                        m.type !== 'service' &&
                        m.type !== 'product' &&
                        resolveAssetMediaKind(m) === 'image'
                    );
                    const pickedIds = Array.isArray(overrides.heroSlideshowAssetIds)
                      ? overrides.heroSlideshowAssetIds
                      : [];
                    return (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                        <SegmentedChoice
                          label="Slide Speed"
                          columns={3}
                          value={overrides.heroSlideshowIntervalSec || 4}
                          options={[
                            { value: 3, label: 'Fast (3s)' },
                            { value: 4, label: 'Balanced' },
                            { value: 7, label: 'Slow (7s)' },
                          ]}
                          onChange={(val) => patchDesign({ heroSlideshowIntervalSec: val })}
                        />
                        {eligiblePhotos.length < 2 ? (
                          <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 leading-snug">
                            Add at least 2 photos in Media Vault to animate multiple cover slides.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold text-slate-600">
                                {pickedIds.length > 0
                                  ? `${pickedIds.length} slides selected (max 5)`
                                  : `Using top ${Math.min(5, eligiblePhotos.length)} photos automatically`}
                              </span>
                              {pickedIds.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => patchDesign({ heroSlideshowAssetIds: [] })}
                                  className="text-[10px] font-bold text-[#0D5771] hover:underline cursor-pointer"
                                >
                                  Auto
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-5 gap-1.5">
                              {eligiblePhotos.slice(0, 10).map((m) => {
                                const src = m.thumbnailUrl || getAssetRenderSource(m);
                                const isPicked = pickedIds.includes(m.id);
                                return (
                                  <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => {
                                      const nextIds = isPicked
                                        ? pickedIds.filter((id) => id !== m.id)
                                        : [...pickedIds, m.id].slice(0, 5);
                                      patchDesign({ heroSlideshowAssetIds: nextIds });
                                    }}
                                    className={`relative aspect-square rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                                      isPicked
                                        ? 'border-[#0D5771] ring-2 ring-[#0D5771]/25'
                                        : 'border-slate-200 opacity-80 hover:opacity-100'
                                    }`}
                                    title={m.name || 'Select slide photo'}
                                  >
                                    <img src={src} alt={m.name || 'Slide'} className="w-full h-full object-cover" />
                                    {isPicked && (
                                      <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#0D5771] text-white text-[9px] font-bold flex items-center justify-center">
                                        {pickedIds.indexOf(m.id) + 1}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })() : null}
                  <SegmentedChoice
                    label="Corner Shape"
                    columns={4}
                    value={overrides.heroImageShape || 'rounded'}
                    options={[
                      { value: 'arch', label: 'Arch' },
                      { value: 'rounded', label: 'Soft' },
                      { value: 'card', label: 'Square' },
                      { value: 'circle', label: 'Circle' },
                    ]}
                    onChange={(val) => patchDesign({ heroImageShape: val })}
                  />
                  <SegmentedChoice
                    label="Photo Shape"
                    columns={3}
                    value={overrides.heroImageAspect || 'auto'}
                    options={[
                      { value: 'auto', label: 'Auto' },
                      { value: 'portrait', label: 'Tall' },
                      { value: 'square', label: 'Square' },
                      { value: 'landscape', label: 'Wide' },
                      { value: 'wide', label: 'Cinema' },
                    ]}
                    onChange={(val) => patchDesign({ heroImageAspect: val })}
                  />
                  <NumberStepper
                    label="Photo Height"
                    value={overrides.heroImageMaxHeight || 520}
                    min={200}
                    max={680}
                    step={20}
                    unit="px"
                    presets={[
                      { label: 'Short', value: 300 },
                      { label: 'Medium', value: 440 },
                      { label: 'Tall', value: 580 },
                    ]}
                    onChange={(val) => patchDesign({ heroImageMaxHeight: val })}
                  />
                </>
              ) : null}
              <button
                type="button"
                onClick={() => setActiveModuleModal('media')}
                className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#0D5771]" />
                <span>Change Cover Photo / Video</span>
              </button>
            </SettingGroup>
          </>
        )}
      </>
    );
  };

  const renderPortfolioSettings = () => {
    const galleryCount = Math.max(1, (blueprint.mediaVault || []).length - 1);
    const currentLimit = overrides.galleryLimit || 12;
    const currentLayout = overrides.galleryLayout || 'grid';
    const desktopCols = overrides.galleryColumns || 3;
    const mobileCols = overrides.responsive?.mobile?.galleryColumns || 2;

    return (
      <>
        <SettingGroup title="Gallery Look" badge={`${galleryCount} photos`}>
          <SegmentedChoice
            label="Layout Style"
            columns={3}
            value={currentLayout}
            options={[
              { value: 'grid', label: 'Grid' },
              { value: 'list', label: 'List' },
              { value: 'bento', label: 'Feature Mix' },
              { value: 'staggered', label: 'Editorial' },
              { value: 'filmstrip', label: 'Swipe Reel' },
            ]}
            onChange={(val) => patchDesign({ galleryLayout: val })}
          />

          <SegmentedChoice
            label="Photo Size"
            columns={3}
            value={overrides.gallerySize || 'normal'}
            options={[
              { value: 'compact', label: 'Small' },
              { value: 'normal', label: 'Medium' },
              { value: 'large', label: 'Large' },
            ]}
            onChange={(val) => patchDesign({ gallerySize: val })}
          />

          <NumberStepper
            label="How Many Photos to Show"
            value={currentLimit}
            min={1}
            max={24}
            presets={[
              { label: '3', value: 3 },
              { label: '6', value: 6 },
              { label: '9', value: 9 },
              { label: '12', value: 12 },
              { label: 'All', value: 24 },
            ]}
            onChange={(val) => patchDesign({ galleryLimit: val })}
          />

          {currentLayout === 'grid' ? (
            <>
              <SegmentedChoice
                label="Photos Per Row (Desktop)"
                columns={4}
                value={desktopCols}
                options={[
                  { value: 1, label: '1' },
                  { value: 2, label: '2' },
                  { value: 3, label: '3' },
                  { value: 4, label: '4' },
                ]}
                onChange={(val) => patchDesign({ galleryColumns: val })}
              />
              <SegmentedChoice
                label="Photos Per Row (Phone)"
                columns={3}
                value={mobileCols}
                options={[
                  { value: 1, label: '1' },
                  { value: 2, label: '2' },
                  { value: 3, label: '3' },
                ]}
                onChange={(val) => patchMobileDesign({ galleryColumns: val })}
              />
            </>
          ) : null}

          {currentLayout !== 'bento' && currentLayout !== 'list' ? (
            <SegmentedChoice
              label="Photo Shape"
              columns={3}
              value={overrides.galleryAspect || 'auto'}
              options={[
                { value: 'auto', label: 'Auto' },
                { value: '3/4', label: 'Tall' },
                { value: '1/1', label: 'Square' },
                { value: '4/3', label: 'Classic' },
                { value: '16/9', label: 'Wide' },
              ]}
              onChange={(val) => patchDesign({ galleryAspect: val })}
            />
          ) : null}

          <ToggleRow
            label="Zoom on Hover"
            hint="Gently zooms photos when visitors point at them"
            checked={Boolean(overrides.imageHoverZoom)}
            onChange={(v) => patchDesign({ imageHoverZoom: v })}
          />
        </SettingGroup>

        <SettingGroup title="Section Title" collapsible defaultOpen={false}>
          <TextField
            label="Small Top Label"
            value={blueprint.customCopy?.portfolioEyebrow || ''}
            placeholder="e.g. SELECTED WORK"
            onChange={(val) => patchCopy('portfolioEyebrow', val)}
          />
          <TextField
            label="Section Heading"
            value={blueprint.customCopy?.portfolioHeading || ''}
            placeholder="e.g. Recent Projects"
            onChange={(val) => patchCopy('portfolioHeading', val)}
          />
        </SettingGroup>

        <SettingGroup title="Your Photos & Videos">
          <button
            type="button"
            onClick={() => setActiveModuleModal('media')}
            className="w-full py-2.5 px-3 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Add, Reorder, or Delete Photos</span>
          </button>
        </SettingGroup>
      </>
    );
  };

  const renderServicesSettings = () => {
    const totalServices = (blueprint.modules?.services?.items || []).filter((s) => s.enabled !== false).length;
    const currentLayout =
      overrides.servicesLayout || (activeTpl === 'editorial-atelier' ? 'editorial_list' : 'card_grid');
    const currentCols = overrides.servicesColumns || (activeTpl === 'modern-studio' ? 3 : 2);
    const mobileServiceCols = overrides.responsive?.mobile?.servicesColumns || 1;
    const currentLimit = overrides.servicesLimit || Math.max(6, totalServices || 6);

    return (
      <>
        <SettingGroup title="Services Look" badge={`${totalServices} listed`}>
          <SegmentedChoice
            label="Layout Style"
            columns={3}
            value={currentLayout}
            options={[
              { value: 'editorial_list', label: 'Editorial' },
              { value: 'card_grid', label: 'Cards' },
              { value: 'compact_menu', label: 'Price List' },
            ]}
            onChange={(val) => patchDesign({ servicesLayout: val })}
          />

          <SegmentedChoice
            label="Card Size"
            columns={3}
            value={overrides.servicesSize || 'normal'}
            options={[
              { value: 'compact', label: 'Small' },
              { value: 'normal', label: 'Medium' },
              { value: 'large', label: 'Large' },
            ]}
            onChange={(val) => patchDesign({ servicesSize: val })}
          />

          {currentLayout === 'card_grid' ? (
            <>
              <SegmentedChoice
                label="Cards Per Row (Desktop)"
                columns={3}
                value={currentCols}
                options={[
                  { value: 1, label: '1' },
                  { value: 2, label: '2' },
                  { value: 3, label: '3' },
                ]}
                onChange={(val) => patchDesign({ servicesColumns: val })}
              />
              <SegmentedChoice
                label="Cards Per Row (Phone)"
                columns={3}
                value={mobileServiceCols}
                options={[
                  { value: 1, label: '1' },
                  { value: 2, label: '2' },
                  { value: 3, label: '3' },
                ]}
                onChange={(val) => patchMobileDesign({ servicesColumns: val })}
              />
            </>
          ) : null}

          <ToggleRow
            label="Show Service Photos"
            hint="Turn off for smaller, cleaner price cards"
            checked={!overrides.hideServiceImages}
            onChange={(show) => patchDesign({ hideServiceImages: !show })}
          />

          <NumberStepper
            label="How Many Services to Show"
            value={currentLimit}
            min={1}
            max={20}
            presets={[
              { label: '3', value: 3 },
              { label: '6', value: 6 },
              { label: '10', value: 10 },
              { label: 'All', value: 20 },
            ]}
            onChange={(val) => patchDesign({ servicesLimit: val })}
          />

          <SegmentedChoice
            label="Card Style"
            columns={4}
            value={overrides.cardStyle || 'solid'}
            options={[
              { value: 'solid', label: 'Clean' },
              { value: 'glass', label: 'Glass' },
              { value: 'elevated', label: 'Shadow' },
              { value: 'editorial', label: 'Minimal' },
              { value: 'soft_pill', label: 'Soft Pill' },
              { value: 'framed', label: 'Framed' },
              { value: 'brutalist', label: 'Brutalist' },
              { value: 'corporate', label: 'Corporate' },
            ]}
            onChange={(val) => patchDesign({ cardStyle: val })}
          />
        </SettingGroup>

        <SettingGroup title="Section Title & Button" collapsible defaultOpen={false}>
          <TextField
            label="Small Top Label"
            value={blueprint.customCopy?.servicesEyebrow || ''}
            placeholder="e.g. PACKAGES & RATES"
            onChange={(val) => patchCopy('servicesEyebrow', val)}
          />
          <TextField
            label="Section Heading"
            value={blueprint.customCopy?.servicesHeading || ''}
            placeholder="e.g. Services & Pricing"
            onChange={(val) => patchCopy('servicesHeading', val)}
          />
          <TextField
            label="Button Label on Cards"
            value={blueprint.customCopy?.serviceItemCta || ''}
            placeholder="e.g. Book Session"
            onChange={(val) => patchCopy('serviceItemCta', val)}
          />
        </SettingGroup>

        <SettingGroup title="Your Packages & Prices">
          <button
            type="button"
            onClick={() => setActiveModuleModal('services')}
            className="w-full py-2.5 px-3 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Edit Services &amp; Prices</span>
          </button>
        </SettingGroup>
      </>
    );
  };

  const renderProductsSettings = () => {
    const totalProducts = (blueprint.modules?.products?.items || []).length;
    const currentLayout = overrides.productsLayout || 'grid';
    const currentLimit = overrides.productsLimit || 12;
    const currentCols = overrides.productsColumns || 3;

    return (
      <>
        <SettingGroup title="Shop Look" badge={`${totalProducts} items`}>
          <SegmentedChoice
            label="Layout Style"
            columns={2}
            value={currentLayout}
            options={[
              { value: 'grid', label: 'Cards' },
              { value: 'list', label: 'List' },
            ]}
            onChange={(val) => patchDesign({ productsLayout: val })}
          />

          <SegmentedChoice
            label="Card Size"
            columns={3}
            value={overrides.productsSize || 'normal'}
            options={[
              { value: 'compact', label: 'Small' },
              { value: 'normal', label: 'Medium' },
              { value: 'large', label: 'Large' },
            ]}
            onChange={(val) => patchDesign({ productsSize: val })}
          />

          {currentLayout === 'grid' ? (
            <>
              <SegmentedChoice
                label="Items Per Row (Desktop)"
                columns={4}
                value={currentCols}
                options={[
                  { value: 1, label: '1' },
                  { value: 2, label: '2' },
                  { value: 3, label: '3' },
                  { value: 4, label: '4' },
                ]}
                onChange={(val) => patchDesign({ productsColumns: val })}
              />
              <SegmentedChoice
                label="Items Per Row (Phone)"
                columns={2}
                value={overrides.productsMobileColumns || 1}
                options={[
                  { value: 1, label: '1 per row' },
                  { value: 2, label: '2 per row' },
                ]}
                onChange={(val) => patchDesign({ productsMobileColumns: val })}
              />
            </>
          ) : null}

          <NumberStepper
            label="How Many Products to Show"
            value={currentLimit}
            min={1}
            max={24}
            presets={[
              { label: '4', value: 4 },
              { label: '8', value: 8 },
              { label: '12', value: 12 },
              { label: 'All', value: 24 },
            ]}
            onChange={(val) => patchDesign({ productsLimit: val })}
          />
        </SettingGroup>

        <SettingGroup title="Section Title" collapsible defaultOpen={false}>
          <TextField
            label="Small Top Label"
            value={blueprint.customCopy?.productsEyebrow || ''}
            placeholder="e.g. CURATED STORE"
            onChange={(val) => patchCopy('productsEyebrow', val)}
          />
          <TextField
            label="Section Heading"
            value={blueprint.customCopy?.productsHeading || ''}
            placeholder="e.g. Shop & Products"
            onChange={(val) => patchCopy('productsHeading', val)}
          />
        </SettingGroup>

        <SettingGroup title="Product Catalog">
          <button
            type="button"
            onClick={() => setActiveModuleModal('products')}
            className="w-full py-2.5 px-3 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Manage Products &amp; Stock</span>
          </button>
        </SettingGroup>
      </>
    );
  };

  const renderTestimonialsSettings = () => {
    const list = blueprint.testimonials || [];
    const currentLayout = overrides.testimonialsLayout || 'grid';
    const currentLimit = overrides.testimonialsLimit || 6;

    return (
      <>
        <SettingGroup title="Reviews Look" badge={`${list.length} reviews`}>
          <SegmentedChoice
            label="Layout Style"
            columns={3}
            value={currentLayout}
            options={[
              { value: 'grid', label: 'Grid' },
              { value: 'carousel', label: 'Swipe' },
              { value: 'marquee', label: 'Auto-Scroll' },
            ]}
            onChange={(val) => patchDesign({ testimonialsLayout: val })}
          />
          <SegmentedChoice
            label="Card Size"
            columns={3}
            value={overrides.testimonialsSize || 'normal'}
            options={[
              { value: 'compact', label: 'Small' },
              { value: 'normal', label: 'Medium' },
              { value: 'large', label: 'Large' },
            ]}
            onChange={(val) => patchDesign({ testimonialsSize: val })}
          />
          <NumberStepper
            label="How Many Reviews to Show"
            value={currentLimit}
            min={1}
            max={12}
            presets={[
              { label: '3', value: 3 },
              { label: '6', value: 6 },
              { label: '9', value: 9 },
              { label: 'All', value: 12 },
            ]}
            onChange={(val) => patchDesign({ testimonialsLimit: val })}
          />
        </SettingGroup>

        <SettingGroup title="Section Title" collapsible defaultOpen={false}>
          <TextField
            label="Section Heading"
            value={blueprint.customCopy?.testimonialsHeading || ''}
            placeholder="e.g. What Clients Say"
            onChange={(val) => patchCopy('testimonialsHeading', val)}
          />
        </SettingGroup>

        <SettingGroup title="Manage Client Reviews">
          <div className="space-y-2">
            {list.map((t, idx) => (
              <div key={t.id || idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between gap-1.5">
                  <input
                    type="text"
                    value={t.clientName}
                    onChange={(e) =>
                      commitBlueprint((draft) => {
                        if (draft.testimonials?.[idx]) draft.testimonials[idx].clientName = e.target.value;
                      })
                    }
                    placeholder="Client name"
                    className="flex-1 min-w-0 bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#0D5771]"
                  />
                  <button
                    type="button"
                    disabled={idx === 0}
                    aria-label="Move review up"
                    onClick={() =>
                      commitBlueprint((draft) => {
                        draft.testimonials = moveArrayItem(draft.testimonials || [], idx, -1);
                      })
                    }
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === list.length - 1}
                    aria-label="Move review down"
                    onClick={() =>
                      commitBlueprint((draft) => {
                        draft.testimonials = moveArrayItem(draft.testimonials || [], idx, 1);
                      })
                    }
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete review"
                    onClick={() =>
                      commitBlueprint((draft) => {
                        draft.testimonials = (draft.testimonials || []).filter((_, i) => i !== idx);
                      }, 'Removed review')
                    }
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={t.roleOrEvent || ''}
                  onChange={(e) =>
                    commitBlueprint((draft) => {
                      if (draft.testimonials?.[idx]) draft.testimonials[idx].roleOrEvent = e.target.value;
                    })
                  }
                  placeholder="Role or event (optional)"
                  className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[10px] text-slate-600 focus:outline-none focus:border-[#0D5771]"
                />
                <textarea
                  rows={2}
                  value={t.quote}
                  onChange={(e) =>
                    commitBlueprint((draft) => {
                      if (draft.testimonials?.[idx]) draft.testimonials[idx].quote = e.target.value;
                    })
                  }
                  placeholder="Client quote..."
                  className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:border-[#0D5771] resize-none"
                />
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 font-mono">
              + Add New Review
            </p>
            <input
              type="text"
              value={newReview.clientName}
              onChange={(e) => setNewReview((r) => ({ ...r, clientName: e.target.value }))}
              placeholder="Client name (e.g. Amara O.)"
              className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#0D5771]"
            />
            <input
              type="text"
              value={newReview.roleOrEvent}
              onChange={(e) => setNewReview((r) => ({ ...r, roleOrEvent: e.target.value }))}
              placeholder="Event or role (e.g. Bridal Session)"
              className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#0D5771]"
            />
            <textarea
              rows={2}
              value={newReview.quote}
              onChange={(e) => setNewReview((r) => ({ ...r, quote: e.target.value }))}
              placeholder="What did the client love?"
              className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#0D5771] resize-none"
            />
            <button
              type="button"
              disabled={!newReview.clientName.trim() || !newReview.quote.trim()}
              onClick={() => {
                const name = newReview.clientName.trim();
                const quote = newReview.quote.trim();
                if (!name || !quote) return;
                commitBlueprint((draft) => {
                  draft.testimonials = [
                    ...(draft.testimonials || []),
                    {
                      id: `rev-${Date.now().toString(36)}`,
                      clientName: name,
                      roleOrEvent: newReview.roleOrEvent.trim() || undefined,
                      quote,
                    },
                  ];
                }, `✓ Added review from ${name}`);
                setNewReview({ clientName: '', roleOrEvent: '', quote: '' });
              }}
              className="w-full py-2 rounded-xl bg-[#0D5771] hover:bg-[#083D50] disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Review</span>
            </button>
          </div>
        </SettingGroup>
      </>
    );
  };

  const renderFaqSettings = () => {
    const list = blueprint.faqs || [];
    const currentLimit = overrides.faqLimit || 10;

    return (
      <>
        <SettingGroup title="FAQ Look" badge={`${list.length} questions`}>
          <SegmentedChoice
            label="Card Size"
            columns={3}
            value={overrides.faqSize || 'normal'}
            options={[
              { value: 'compact', label: 'Small' },
              { value: 'normal', label: 'Medium' },
              { value: 'large', label: 'Large' },
            ]}
            onChange={(val) => patchDesign({ faqSize: val })}
          />
          <NumberStepper
            label="How Many Questions to Show"
            value={currentLimit}
            min={1}
            max={15}
            presets={[
              { label: '3', value: 3 },
              { label: '5', value: 5 },
              { label: '10', value: 10 },
              { label: 'All', value: 15 },
            ]}
            onChange={(val) => patchDesign({ faqLimit: val })}
          />
        </SettingGroup>

        <SettingGroup title="Section Title" collapsible defaultOpen={false}>
          <TextField
            label="Section Heading"
            value={blueprint.customCopy?.faqHeading || ''}
            placeholder="e.g. Frequently Asked Questions"
            onChange={(val) => patchCopy('faqHeading', val)}
          />
        </SettingGroup>

        <SettingGroup title="Questions & Answers">
          <div className="space-y-2">
            {list.map((f, idx) => (
              <div key={f.id || idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={f.question}
                    onChange={(e) =>
                      commitBlueprint((draft) => {
                        if (draft.faqs?.[idx]) draft.faqs[idx].question = e.target.value;
                      })
                    }
                    placeholder="Question"
                    className="flex-1 min-w-0 bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#0D5771]"
                  />
                  <button
                    type="button"
                    disabled={idx === 0}
                    aria-label="Move FAQ up"
                    onClick={() =>
                      commitBlueprint((draft) => {
                        draft.faqs = moveArrayItem(draft.faqs || [], idx, -1);
                      })
                    }
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === list.length - 1}
                    aria-label="Move FAQ down"
                    onClick={() =>
                      commitBlueprint((draft) => {
                        draft.faqs = moveArrayItem(draft.faqs || [], idx, 1);
                      })
                    }
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete FAQ"
                    onClick={() =>
                      commitBlueprint((draft) => {
                        draft.faqs = (draft.faqs || []).filter((_, i) => i !== idx);
                      }, 'Removed FAQ')
                    }
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={f.answer}
                  onChange={(e) =>
                    commitBlueprint((draft) => {
                      if (draft.faqs?.[idx]) draft.faqs[idx].answer = e.target.value;
                    })
                  }
                  placeholder="Answer"
                  className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:border-[#0D5771] resize-none"
                />
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 font-mono">
              + Add FAQ Question
            </p>
            <input
              type="text"
              value={newFaq.question}
              onChange={(e) => setNewFaq((q) => ({ ...q, question: e.target.value }))}
              placeholder="e.g. How far in advance should I book?"
              className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#0D5771]"
            />
            <textarea
              rows={2}
              value={newFaq.answer}
              onChange={(e) => setNewFaq((q) => ({ ...q, answer: e.target.value }))}
              placeholder="Write a clear, helpful answer..."
              className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#0D5771] resize-none"
            />
            <button
              type="button"
              disabled={!newFaq.question.trim() || !newFaq.answer.trim()}
              onClick={() => {
                const q = newFaq.question.trim();
                const a = newFaq.answer.trim();
                if (!q || !a) return;
                commitBlueprint((draft) => {
                  draft.faqs = [
                    ...(draft.faqs || []),
                    { id: `faq-${Date.now().toString(36)}`, question: q, answer: a },
                  ];
                }, '✓ Added FAQ');
                setNewFaq({ question: '', answer: '' });
              }}
              className="w-full py-2 rounded-xl bg-[#0D5771] hover:bg-[#083D50] disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add FAQ</span>
            </button>
          </div>
        </SettingGroup>
      </>
    );
  };

  const renderBookingSettings = () => {
    const btnSwatches = ['#25D366', '#0D5771', '#0F172A', '#D4A84F', '#E11D48', '#7C3AED'];
    const currentColor = overrides.submitButtonColor || '#25D366';
    const customFields = blueprint.customEnquiryFields || [];

    return (
      <>
        <SettingGroup title="Booking Form Look & Button">
          <SegmentedChoice
            label="Form Size"
            columns={3}
            value={overrides.bookingSize || 'normal'}
            options={[
              { value: 'compact', label: 'Small' },
              { value: 'normal', label: 'Medium' },
              { value: 'large', label: 'Large' },
            ]}
            onChange={(val) => patchDesign({ bookingSize: val })}
          />
          <TextField
            label="Button Text"
            value={blueprint.customCopy?.submitButtonText || ''}
            placeholder="e.g. Send Booking on WhatsApp →"
            onChange={(val) => patchCopy('submitButtonText', val)}
          />
          <SegmentedChoice
            label="Icon on Button"
            columns={3}
            value={overrides.submitButtonIcon || 'auto'}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'whatsapp', label: 'WhatsApp' },
              { value: 'calendar', label: 'Calendar' },
              { value: 'sparkles', label: 'Star / Shine' },
              { value: 'none', label: 'No Icon' },
            ]}
            onChange={(val) => patchDesign({ submitButtonIcon: val })}
          />
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-slate-700">Button Color</label>
              <div className="flex items-center gap-1.5">
                {overrides.submitButtonColor ? (
                  <button
                    type="button"
                    onClick={() => patchDesign({ submitButtonColor: undefined })}
                    className="text-[10px] font-bold text-slate-500 hover:text-[#0D5771] cursor-pointer"
                  >
                    Reset
                  </button>
                ) : null}
                <input
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(currentColor) ? currentColor : '#25D366'}
                  onChange={(e) => patchDesign({ submitButtonColor: e.target.value })}
                  className="w-7 h-6 rounded border border-slate-200 cursor-pointer bg-transparent"
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {btnSwatches.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => patchDesign({ submitButtonColor: hex })}
                  className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                    currentColor.toLowerCase() === hex.toLowerCase()
                      ? 'border-slate-900 scale-110'
                      : 'border-white shadow-xs'
                  }`}
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
              ))}
            </div>
          </div>
        </SettingGroup>

        <SettingGroup title="Section Title & Intro" collapsible defaultOpen={false}>
          <TextField
            label="Small Top Label"
            value={blueprint.customCopy?.enquiryEyebrow || ''}
            placeholder="e.g. CHECK AVAILABILITY"
            onChange={(val) => patchCopy('enquiryEyebrow', val)}
          />
          <TextField
            label="Section Heading"
            value={blueprint.customCopy?.enquiryHeading || ''}
            placeholder="e.g. Reserve Your Date"
            onChange={(val) => patchCopy('enquiryHeading', val)}
          />
          <TextField
            label="Short Intro"
            multiline
            value={blueprint.customCopy?.enquirySubheading || ''}
            placeholder="Tell clients how quickly you reply..."
            onChange={(val) => patchCopy('enquirySubheading', val)}
          />
        </SettingGroup>

        <SettingGroup title="Extra Booking Form Fields" badge={`${customFields.length} custom`}>
          {customFields.length > 0 ? (
            <div className="space-y-1.5">
              {customFields.map((f, idx) => (
                <div
                  key={`${f.name}-${idx}`}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-slate-800 truncate">{f.label}</p>
                    <p className="text-[10px] text-slate-400 font-mono uppercase">{f.type}</p>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label="Move field up"
                      onClick={() =>
                        commitBlueprint((draft) => {
                          draft.customEnquiryFields = moveArrayItem(draft.customEnquiryFields || [], idx, -1);
                        })
                      }
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === customFields.length - 1}
                      aria-label="Move field down"
                      onClick={() =>
                        commitBlueprint((draft) => {
                          draft.customEnquiryFields = moveArrayItem(draft.customEnquiryFields || [], idx, 1);
                        })
                      }
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Remove form field"
                      onClick={() =>
                        commitBlueprint((draft) => {
                          draft.customEnquiryFields = (draft.customEnquiryFields || []).filter((_, i) => i !== idx);
                        }, 'Removed form field')
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">
              Using default niche fields (Name, Email, Date, Service, Notes). Add extra custom questions below.
            </p>
          )}

          <div className="space-y-2 pt-1">
            <input
              type="text"
              value={newFieldLabel}
              onChange={(e) => setNewFieldLabel(e.target.value)}
              placeholder="e.g. Event Location or Guest Count"
              className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#0D5771]"
            />
            <div className="flex gap-1.5">
              <select
                value={newFieldType}
                onChange={(e) => setNewFieldType(e.target.value as 'text' | 'textarea' | 'date')}
                className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
              >
                <option value="text">Short Text</option>
                <option value="textarea">Long Note</option>
                <option value="date">Date</option>
              </select>
              <button
                type="button"
                disabled={!newFieldLabel.trim()}
                onClick={() => {
                  const label = newFieldLabel.trim();
                  if (!label) return;
                  const slug = label
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '_')
                    .replace(/^_|_$/g, '');
                  commitBlueprint((draft) => {
                    draft.customEnquiryFields = [
                      ...(draft.customEnquiryFields || []),
                      {
                        name: slug || `field_${Date.now().toString(36)}`,
                        label,
                        type: newFieldType,
                        placeholder: `Enter ${label.toLowerCase()}`,
                      },
                    ];
                  }, `✓ Added "${label}" field`);
                  setNewFieldLabel('');
                }}
                className="flex-1 py-1.5 px-3 rounded-xl bg-[#0D5771] hover:bg-[#083D50] disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Field</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveModuleModal('whatsapp')}
            className="w-full py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Configure WhatsApp Routing</span>
          </button>
        </SettingGroup>
      </>
    );
  };

  const renderNavbarSettings = () => (
    <SettingGroup title="Navigation Bar Style">
      <SegmentedChoice
        label="Header Style"
        columns={2}
        value={blueprint.sectionVisibility?.navbar === false ? 'none' : overrides.navStyle || 'classic'}
        options={[
          { value: 'classic', label: 'Classic' },
          { value: 'centered', label: 'Centered' },
          { value: 'floating_pill', label: 'Floating Pill' },
          { value: 'none', label: 'Hidden (Clean)' },
        ]}
        onChange={(val) =>
          commitBlueprint((draft) => {
            const ov = ensureTemplateOverrides(draft, activeTpl);
            ov.navStyle = val;
            draft.sectionVisibility = {
              ...(draft.sectionVisibility || {}),
              navbar: val !== 'none',
            };
          })
        }
      />
      <TextField
        label="Header Button Text"
        value={blueprint.customCopy?.primaryCta || ''}
        placeholder="e.g. Book a Session"
        onChange={(val) => patchCopy('primaryCta', val)}
      />
      <button
        type="button"
        onClick={() => setActiveModuleModal('socials')}
        className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <ImageIcon className="w-3.5 h-3.5 text-[#0D5771]" />
        <span>Upload / Change Brand Logo</span>
      </button>
    </SettingGroup>
  );

  const renderFooterSettings = () => (
    <SettingGroup title="Footer Contact & Brand Info">
      <TextField
        label="Short Brand Tagline"
        value={blueprint.profile?.tagline || ''}
        placeholder="e.g. Bespoke photography & visual storytelling"
        onChange={(val) =>
          commitBlueprint((draft) => {
            draft.profile.tagline = val;
          })
        }
      />
      <TextField
        label="Public Email"
        value={blueprint.profile?.email || ''}
        placeholder="hello@yourbrand.com"
        onChange={(val) =>
          commitBlueprint((draft) => {
            draft.profile.email = val;
          })
        }
      />
      <div className="grid grid-cols-2 gap-2">
        <TextField
          label="City"
          value={blueprint.profile?.city || ''}
          placeholder="Lagos"
          onChange={(val) =>
            commitBlueprint((draft) => {
              draft.profile.city = val;
            })
          }
        />
        <TextField
          label="Country"
          value={blueprint.profile?.country || ''}
          placeholder="Nigeria"
          onChange={(val) =>
            commitBlueprint((draft) => {
              draft.profile.country = val;
            })
          }
        />
      </div>
      <button
        type="button"
        onClick={() => setActiveModuleModal('socials')}
        className="w-full py-2.5 px-3 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Settings className="w-3.5 h-3.5" />
        <span>Manage Social Links &amp; Logo</span>
      </button>
    </SettingGroup>
  );

  const renderSubpageHeroSettings = () => {
    const pg = resolvedPageSlug
      ? (blueprint.pages || []).find((p) => p.slug.toLowerCase() === resolvedPageSlug.toLowerCase())
      : null;
    if (!pg) return null;

    return (
      <>
        <SettingGroup title={`Page Header & Menu (/${pg.slug})`} badge="Page">
          <TextField
            label="Menu Label"
            value={pg.navLabel || pg.title || ''}
            placeholder="About"
            onChange={(val) =>
              commitBlueprint((draft) => {
                const target = (draft.pages || []).find((p) => p.slug === pg.slug);
                if (target) target.navLabel = val;
              })
            }
          />
          <TextField
            label="Small Top Label"
            value={pg.eyebrow || ''}
            placeholder={blueprint.profile?.name || 'Our Brand'}
            onChange={(val) =>
              commitBlueprint((draft) => {
                const target = (draft.pages || []).find((p) => p.slug === pg.slug);
                if (target) target.eyebrow = val;
              })
            }
          />
          <TextField
            label="Page Title"
            value={pg.title || ''}
            placeholder="About Us"
            onChange={(val) =>
              commitBlueprint((draft) => {
                const target = (draft.pages || []).find((p) => p.slug === pg.slug);
                if (target) target.title = val;
              })
            }
          />
          <TextField
            label="Short Intro"
            multiline
            value={pg.subtitle || ''}
            placeholder="Tell visitors what this page is about..."
            onChange={(val) =>
              commitBlueprint((draft) => {
                const target = (draft.pages || []).find((p) => p.slug === pg.slug);
                if (target) target.subtitle = val;
              })
            }
          />
          <ToggleRow
            label="Show in Top Menu"
            hint="Display this page link in your navigation bar"
            checked={pg.showInNav !== false}
            onChange={(v) =>
              commitBlueprint((draft) => {
                const target = (draft.pages || []).find((p) => p.slug === pg.slug);
                if (target) target.showInNav = v;
              })
            }
          />
          <ToggleRow
            label="Show Booking Form at Bottom"
            hint="Let visitors enquire directly from this page"
            checked={Boolean(pg.includeBookingForm)}
            onChange={(v) =>
              commitBlueprint((draft) => {
                const target = (draft.pages || []).find((p) => p.slug === pg.slug);
                if (target) target.includeBookingForm = v;
              })
            }
          />
        </SettingGroup>

        <SettingGroup title="Google & Link Preview (SEO)">
          <TextField
            label="Page Search Title"
            value={pg.seo?.metaTitle || ''}
            placeholder={`${pg.title || 'Page'} | ${blueprint.profile?.name || 'Your Brand'}`}
            onChange={(val) =>
              commitBlueprint((draft) => {
                const target = (draft.pages || []).find((p) => p.slug === pg.slug);
                if (target) {
                  target.seo = { ...(target.seo || {}), metaTitle: val };
                }
              })
            }
          />
          <TextField
            label="Page Search Description"
            multiline
            value={pg.seo?.metaDescription || ''}
            placeholder="Short summary shown when someone shares this page link on WhatsApp or finds it on Google."
            onChange={(val) =>
              commitBlueprint((draft) => {
                const target = (draft.pages || []).find((p) => p.slug === pg.slug);
                if (target) {
                  target.seo = { ...(target.seo || {}), metaDescription: val };
                }
              })
            }
          />
        </SettingGroup>

        <SettingGroup title="Danger Zone">
          {confirmDeletePage ? (
            <div className="space-y-2">
              <p className="text-[11px] text-rose-700 font-medium leading-relaxed">
                Delete <strong>{pg.title}</strong> (/{pg.slug}) and all sections on this page?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeletePage(false)}
                  className="py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 text-[11px] font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    service.deleteSubPage(pg.slug);
                    setActivePageSlug(null);
                    setConfirmDeletePage(false);
                    setSaveToast(`Deleted "${pg.title}" page`);
                    setTimeout(() => setSaveToast(null), 2200);
                    void handleSave(true);
                    onBack?.();
                  }}
                  className="py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                >
                  Yes, Delete Page
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDeletePage(true)}
              className="w-full py-2 px-3 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete {pg.title} Page</span>
            </button>
          )}
        </SettingGroup>
      </>
    );
  };

  const renderCustomSectionSettings = () => {
    const secId = section.customSectionId || section.domId;
    if (!secId) return null;
    const sec = findCustomSectionMutable(blueprint, secId, resolvedPageSlug);
    if (!sec) return null;

    const layout = sec.layout;

    // 1. Countdown Timer Banner
    if (layout === 'countdown_banner') {
      const localVal = toDatetimeLocalValue(sec.countdownTargetIso);
      const formattedDeadline = sec.countdownTargetIso
        ? (() => {
            const dt = new Date(sec.countdownTargetIso);
            if (Number.isNaN(dt.getTime())) return '';
            return dt.toLocaleString(undefined, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            });
          })()
        : '';
      return (
        <>
          <SettingGroup title="Countdown Timer Schedule" badge="Live Timer">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#0D5771]" />
                <span>Closing Date &amp; Time</span>
              </label>
              <input
                type="datetime-local"
                value={localVal}
                onChange={(e) => {
                  const iso = fromDatetimeLocalValue(e.target.value);
                  if (iso) {
                    patchCustomSection(sec.id, (s) => {
                      s.countdownTargetIso = iso;
                    });
                  }
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-bold text-slate-800 focus:outline-none focus:border-[#0D5771] focus:bg-white"
              />
              {formattedDeadline ? (
                <p className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Counting down until {formattedDeadline}</span>
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 font-mono block">
                Quick Set Countdown From Now
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: '+24 Hours', hrs: 24 },
                  { label: '+3 Days', hrs: 72 },
                  { label: '+7 Days', hrs: 168 },
                  { label: '+14 Days', hrs: 336 },
                  { label: '+30 Days', hrs: 720 },
                  { label: 'End Today', hrs: Math.max(1, 23 - new Date().getHours()) },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      patchCustomSection(
                        sec.id,
                        (s) => {
                          s.countdownTargetIso = addHoursIso(preset.hrs);
                        },
                        `✓ Timer set to ${preset.label}`
                      )
                    }
                    className="py-1.5 px-2 rounded-xl bg-slate-50 hover:bg-[#0D5771] hover:text-white border border-slate-200 text-[10px] font-bold text-slate-700 transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <TextField
              label="Message After Timer Expires"
              value={sec.countdownExpiredText || ''}
              placeholder="Booking window closed"
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.countdownExpiredText = val;
                })
              }
            />
          </SettingGroup>

          <SettingGroup title="Banner Text & Button">
            <TextField
              label="Small Top Label"
              value={sec.eyebrow || ''}
              placeholder="LIMITED TIME"
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.eyebrow = val;
                })
              }
            />
            <TextField
              label="Headline"
              value={sec.title || ''}
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.title = val;
                })
              }
            />
            <TextField
              label="Short Description"
              multiline
              value={sec.subtitle || ''}
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.subtitle = val;
                })
              }
            />
            <TextField
              label="Button Text"
              value={sec.ctaText || ''}
              placeholder="Book Now"
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.ctaText = val;
                })
              }
            />
            <ButtonDestinationField
              value={sec.ctaHref || '#booking'}
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.ctaHref = val;
                })
              }
            />
          </SettingGroup>
        </>
      );
    }

    // 2. Before & After Slider
    if (layout === 'before_after') {
      return (
        <>
          <SettingGroup title="Before & After Photos" badge="Slider">
            <div className="grid grid-cols-2 gap-2">
              <TextField
                label="Before Label"
                value={sec.beforeLabel || 'Before'}
                onChange={(val) =>
                  patchCustomSection(sec.id, (s) => {
                    s.beforeLabel = val;
                  })
                }
              />
              <TextField
                label="After Label"
                value={sec.afterLabel || 'After'}
                onChange={(val) =>
                  patchCustomSection(sec.id, (s) => {
                    s.afterLabel = val;
                  })
                }
              />
            </div>

            <VaultImagePicker
              label="Before Photo"
              value={sec.beforeImageUrl}
              blueprint={blueprint}
              onSelect={(url) =>
                patchCustomSection(
                  sec.id,
                  (s) => {
                    s.beforeImageUrl = url;
                  },
                  '✓ Updated Before photo'
                )
              }
            />
            <VaultImagePicker
              label="After Photo"
              value={sec.afterImageUrl}
              blueprint={blueprint}
              onSelect={(url) =>
                patchCustomSection(
                  sec.id,
                  (s) => {
                    s.afterImageUrl = url;
                  },
                  '✓ Updated After photo'
                )
              }
            />

            <NumberStepper
              label="Starting Divider Position"
              value={sec.beforeAfterInitialPos ?? 50}
              min={15}
              max={85}
              step={5}
              unit="%"
              presets={[
                { label: 'More After (25%)', value: 25 },
                { label: 'Center (50%)', value: 50 },
                { label: 'More Before (75%)', value: 75 },
              ]}
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.beforeAfterInitialPos = val;
                })
              }
            />
          </SettingGroup>

          <SettingGroup title="Section Copy">
            <TextField
              label="Headline"
              value={sec.title || ''}
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.title = val;
                })
              }
            />
            <TextField
              label="Subtitle"
              multiline
              value={sec.subtitle || ''}
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.subtitle = val;
                })
              }
            />
          </SettingGroup>
        </>
      );
    }

    // 3. Split Feature / About Story
    if (layout === 'split_feature') {
      return (
        <>
          <SettingGroup title="Story Layout & Photo">
            <SegmentedChoice
              label="Photo Side"
              columns={2}
              value={sec.mediaSide || 'left'}
              options={[
                { value: 'left', label: 'Photo Left' },
                { value: 'right', label: 'Photo Right' },
              ]}
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.mediaSide = val;
                })
              }
            />
            <VaultImagePicker
              label="Feature Photo"
              value={sec.imageUrl}
              blueprint={blueprint}
              onSelect={(url) =>
                patchCustomSection(
                  sec.id,
                  (s) => {
                    s.imageUrl = url;
                  },
                  '✓ Updated story photo'
                )
              }
            />
          </SettingGroup>

          <SettingGroup title="Story Content & CTA">
            <TextField
              label="Headline"
              value={sec.title || ''}
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.title = val;
                })
              }
            />
            <TextField
              label="Subtitle"
              value={sec.subtitle || ''}
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.subtitle = val;
                })
              }
            />
            <TextField
              label="Body Paragraph"
              multiline
              value={sec.body || ''}
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.body = val;
                })
              }
            />
            <TextField
              label="Button Text"
              value={sec.ctaText || ''}
              placeholder="Book Now"
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.ctaText = val;
                })
              }
            />
            <ButtonDestinationField
              value={sec.ctaHref || '#booking'}
              onChange={(val) =>
                patchCustomSection(sec.id, (s) => {
                  s.ctaHref = val;
                })
              }
            />
          </SettingGroup>

          <SettingGroup
            title="Highlight Bullet Points"
            badge={`${(sec.items || []).length}`}
            collapsible
            defaultOpen={(sec.items || []).length > 0}
          >
            <div className="space-y-2">
              {(sec.items || []).map((it, idx, arr) => (
                <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={it.label}
                      onChange={(e) =>
                        patchCustomSection(sec.id, (s) => {
                          if (s.items?.[idx]) s.items[idx].label = e.target.value;
                        })
                      }
                      placeholder="Highlight title (e.g. 5+ Years Experience)"
                      className="flex-1 min-w-0 bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#0D5771]"
                    />
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label="Move highlight up"
                      onClick={() =>
                        patchCustomSection(sec.id, (s) => {
                          s.items = moveArrayItem(s.items || [], idx, -1);
                        })
                      }
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === arr.length - 1}
                      aria-label="Move highlight down"
                      onClick={() =>
                        patchCustomSection(sec.id, (s) => {
                          s.items = moveArrayItem(s.items || [], idx, 1);
                        })
                      }
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Remove highlight"
                      onClick={() =>
                        patchCustomSection(sec.id, (s) => {
                          s.items = (s.items || []).filter((_, i) => i !== idx);
                        })
                      }
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={it.detail || ''}
                    onChange={(e) =>
                      patchCustomSection(sec.id, (s) => {
                        if (s.items?.[idx]) s.items[idx].detail = e.target.value;
                      })
                    }
                    placeholder="Short optional note..."
                    className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:border-[#0D5771]"
                  />
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                patchCustomSection(
                  sec.id,
                  (s) => {
                    s.items = [
                      ...(s.items || []),
                      { label: 'Signature Quality', detail: 'Tailored to every client.' },
                    ];
                  },
                  '✓ Added bullet highlight'
                )
              }
              className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#0D5771]" />
              <span>Add Highlight Bullet</span>
            </button>
          </SettingGroup>
        </>
      );
    }

    // 4. Video / Map Embed
    if (layout === 'media_embed') {
      const validEmbed = Boolean(resolveSafeEmbedIframeUrl(sec.embedUrl || ''));
      return (
        <SettingGroup title="Video or Map" badge={validEmbed ? 'Ready' : 'Paste Link'}>
          <TextField
            label="Paste Video or Map Link"
            value={sec.embedUrl || ''}
            placeholder="https://youtube.com/watch?v=... or Google Maps embed URL"
            onChange={(val) =>
              patchCustomSection(sec.id, (s) => {
                s.embedUrl = val;
              })
            }
          />
          {validEmbed ? (
            <p className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Valid embed detected — rendering live on your site.</span>
            </p>
          ) : sec.embedUrl ? (
            <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 leading-snug">
              Paste a full https:// link from YouTube, Vimeo, Spotify Embed, or Google Maps (Share → Embed a map → copy the https:// link).
            </p>
          ) : (
            <p className="text-[10px] text-slate-500 leading-snug">
              Supports YouTube videos/Shorts, Vimeo reels, Spotify embeds, and Google Maps embeds.
            </p>
          )}
          <SegmentedChoice
            label="Frame Shape"
            columns={4}
            value={sec.aspectRatio || '16:9'}
            options={[
              { value: '16:9', label: 'Wide' },
              { value: '4:3', label: 'Classic' },
              { value: '21:9', label: 'Cinema' },
              { value: '1:1', label: 'Square' },
            ]}
            onChange={(val) =>
              patchCustomSection(sec.id, (s) => {
                s.aspectRatio = val;
              })
            }
          />
          <TextField
            label="Title"
            value={sec.title || ''}
            onChange={(val) =>
              patchCustomSection(sec.id, (s) => {
                s.title = val;
              })
            }
          />
          <TextField
            label="Subtitle"
            value={sec.subtitle || ''}
            onChange={(val) =>
              patchCustomSection(sec.id, (s) => {
                s.subtitle = val;
              })
            }
          />
        </SettingGroup>
      );
    }

    // 5. Banner CTA
    if (layout === 'banner_cta') {
      return (
        <SettingGroup title="Promo Banner CTA">
          <TextField
            label="Small Top Label"
            value={sec.eyebrow || ''}
            placeholder="e.g. LIMITED OFFER"
            onChange={(val) =>
              patchCustomSection(sec.id, (s) => {
                s.eyebrow = val;
              })
            }
          />
          <TextField
            label="Headline"
            value={sec.title || ''}
            onChange={(val) =>
              patchCustomSection(sec.id, (s) => {
                s.title = val;
              })
            }
          />
          <TextField
            label="Subtitle"
            multiline
            value={sec.subtitle || ''}
            onChange={(val) =>
              patchCustomSection(sec.id, (s) => {
                s.subtitle = val;
              })
            }
          />
          <TextField
            label="Button Text"
            value={sec.ctaText || ''}
            onChange={(val) =>
              patchCustomSection(sec.id, (s) => {
                s.ctaText = val;
              })
            }
          />
          <ButtonDestinationField
            value={sec.ctaHref || '#booking'}
            onChange={(val) =>
              patchCustomSection(sec.id, (s) => {
                s.ctaHref = val;
              })
            }
          />
        </SettingGroup>
      );
    }

    // 6. Social Links Bar
    if (layout === 'social_bar') {
      return (
        <SettingGroup title="Social Links Bar">
          <TextField
            label="Section Title"
            value={sec.title || ''}
            onChange={(val) =>
              patchCustomSection(sec.id, (s) => {
                s.title = val;
              })
            }
          />
          <TextField
            label="Subtitle"
            value={sec.subtitle || ''}
            onChange={(val) =>
              patchCustomSection(sec.id, (s) => {
                s.subtitle = val;
              })
            }
          />
          <button
            type="button"
            onClick={() => setActiveModuleModal('socials')}
            className="w-full py-2.5 px-3 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Edit Social Accounts &amp; Links</span>
          </button>
        </SettingGroup>
      );
    }

    // 7. Bespoke AI / Custom HTML Section
    if (layout === 'bespoke' || layout === 'custom_html') {
      return (
        <SettingGroup title="Bespoke AI Section" badge="Bespoke">
          <TextField
            label="Section Label"
            value={sec.title || ''}
            onChange={(val) =>
              patchCustomSection(sec.id, (s) => {
                s.title = val;
              })
            }
          />
          <ToggleRow
            label="Stretch Full Width"
            hint="Let this custom block span edge-to-edge"
            checked={Boolean(sec.fullBleed)}
            onChange={(v) =>
              patchCustomSection(sec.id, (s) => {
                s.fullBleed = v;
              })
            }
          />
          {onOpenAiForSection ? (
            <button
              type="button"
              onClick={onOpenAiForSection}
              className="w-full py-2.5 px-3 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CuzmifyAiIcon className="w-3.5 h-3.5 text-sky-300" />
              <span>Refine Bespoke Design with AI</span>
            </button>
          ) : null}
        </SettingGroup>
      );
    }

    // 8. Item-driven sections: cards, checklist, process_steps, tabs, stats_strip, hours_info, ticker_strip
    const items = sec.items || [];
    const itemPlaceholders: Record<string, { label: string; detail: string; addText: string }> = {
      stats_strip: { label: 'Metric (e.g. 500+)', detail: 'Caption (e.g. Happy Clients)', addText: 'Add Stat' },
      hours_info: { label: 'Days (e.g. Mon – Fri)', detail: 'Hours (e.g. 9:00 AM – 6:00 PM)', addText: 'Add Hours Row' },
      process_steps: { label: 'Step Title (e.g. Enquire)', detail: 'What happens in this step...', addText: 'Add Step' },
      tabs: { label: 'Tab Title', detail: 'Content shown when visitors tap this tab...', addText: 'Add Tab' },
      ticker_strip: { label: 'Short highlight (e.g. Bridal · Editorial)', detail: '', addText: 'Add Ticker Word' },
      checklist: { label: 'Highlight or Benefit', detail: 'Optional short explanation', addText: 'Add Bullet' },
      cards: { label: 'Card Title', detail: 'Card description', addText: 'Add Card' },
    };
    const ph = itemPlaceholders[layout] || itemPlaceholders.cards;
    const isTicker = layout === 'ticker_strip';
    const isCards = layout === 'cards';

    return (
      <>
        <SettingGroup title="Section Style & Heading" badge={layout.replace(/_/g, ' ')}>
          <SegmentedChoice
            label="Display Format"
            columns={3}
            value={layout}
            options={ITEM_LAYOUT_OPTIONS}
            onChange={(val) =>
              patchCustomSection(sec.id, (s) => {
                s.layout = val;
              })
            }
          />
          {!isTicker ? (
            <>
              <TextField
                label="Headline"
                value={sec.title || ''}
                onChange={(val) =>
                  patchCustomSection(sec.id, (s) => {
                    s.title = val;
                  })
                }
              />
              <TextField
                label="Subtitle"
                value={sec.subtitle || ''}
                onChange={(val) =>
                  patchCustomSection(sec.id, (s) => {
                    s.subtitle = val;
                  })
                }
              />
            </>
          ) : null}
        </SettingGroup>

        <SettingGroup title={isTicker ? 'Ticker Highlights' : 'Section Items'} badge={`${items.length}`}>
          <div className="space-y-2">
            {items.map((it, idx) => {
              const cardExtrasOpen = isCards && expandedCardIdx === idx;
              return (
                <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={it.label}
                      onChange={(e) =>
                        patchCustomSection(sec.id, (s) => {
                          if (s.items?.[idx]) s.items[idx].label = e.target.value;
                        })
                      }
                      placeholder={ph.label}
                      className="flex-1 min-w-0 bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#0D5771]"
                    />
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label="Move item up"
                      onClick={() =>
                        patchCustomSection(sec.id, (s) => {
                          s.items = moveArrayItem(s.items || [], idx, -1);
                        })
                      }
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      aria-label="Move item down"
                      onClick={() =>
                        patchCustomSection(sec.id, (s) => {
                          s.items = moveArrayItem(s.items || [], idx, 1);
                        })
                      }
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Remove item"
                      onClick={() =>
                        patchCustomSection(sec.id, (s) => {
                          s.items = (s.items || []).filter((_, i) => i !== idx);
                        })
                      }
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {!isTicker ? (
                    <textarea
                      rows={2}
                      value={it.detail}
                      onChange={(e) =>
                        patchCustomSection(sec.id, (s) => {
                          if (s.items?.[idx]) s.items[idx].detail = e.target.value;
                        })
                      }
                      placeholder={ph.detail}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:border-[#0D5771] resize-none"
                    />
                  ) : null}

                  {isCards ? (
                    <div className="pt-0.5">
                      <button
                        type="button"
                        onClick={() => setExpandedCardIdx(cardExtrasOpen ? null : idx)}
                        className="text-[10px] font-bold text-[#0D5771] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>
                          {cardExtrasOpen
                            ? 'Hide Photo, Tag & Link'
                            : it.imageUrl || it.tag || it.price || it.url
                              ? 'Edit Photo, Tag, Price or Link'
                              : '+ Add Photo, Tag, Price or Link'}
                        </span>
                        {cardExtrasOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>

                      {cardExtrasOpen ? (
                        <div className="mt-2 pt-2 border-t border-slate-200/80 space-y-2">
                          <VaultImagePicker
                            label="Card Photo (Optional)"
                            value={it.imageUrl}
                            blueprint={blueprint}
                            onSelect={(url) =>
                              patchCustomSection(sec.id, (s) => {
                                if (s.items?.[idx]) s.items[idx].imageUrl = url;
                              })
                            }
                          />
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              value={it.tag || ''}
                              onChange={(e) =>
                                patchCustomSection(sec.id, (s) => {
                                  if (s.items?.[idx]) s.items[idx].tag = e.target.value;
                                })
                              }
                              placeholder="Badge (e.g. Popular)"
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[10px] text-slate-700 focus:outline-none focus:border-[#0D5771]"
                            />
                            <input
                              type="text"
                              value={it.price || ''}
                              onChange={(e) =>
                                patchCustomSection(sec.id, (s) => {
                                  if (s.items?.[idx]) s.items[idx].price = e.target.value;
                                })
                              }
                              placeholder="Price/Stat (e.g. ₦25k)"
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[10px] text-slate-700 focus:outline-none focus:border-[#0D5771]"
                            />
                          </div>
                          <input
                            type="text"
                            value={it.url || ''}
                            onChange={(e) =>
                              patchCustomSection(sec.id, (s) => {
                                if (s.items?.[idx]) s.items[idx].url = e.target.value;
                              })
                            }
                            placeholder="Optional link (e.g. #booking or https://...)"
                            className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-[10px] text-slate-700 focus:outline-none focus:border-[#0D5771]"
                          />
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              patchCustomSection(
                sec.id,
                (s) => {
                  s.items = [
                    ...(s.items || []),
                    {
                      label:
                        layout === 'stats_strip'
                          ? '100%'
                          : layout === 'hours_info'
                            ? 'Saturday'
                            : layout === 'ticker_strip'
                              ? 'New Highlight'
                              : `Item ${(s.items?.length || 0) + 1}`,
                      detail:
                        layout === 'stats_strip'
                          ? 'Client Satisfaction'
                          : layout === 'hours_info'
                            ? '10:00 AM – 4:00 PM'
                            : isTicker
                              ? ''
                              : 'Describe this item here.',
                    },
                  ];
                },
                '✓ Added item'
              )
            }
            className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#0D5771]" />
            <span>{ph.addText}</span>
          </button>
        </SettingGroup>
      </>
    );
  };

  const renderSlotSettings = () => (
    <SettingGroup title="AI Injected Strip" badge="Slot">
      <p className="text-[11px] text-slate-600 leading-relaxed">
        This strip is anchored to slot <code className="font-mono text-[#0D5771]">{section.slotId}</code>.
        Double-click any text on the canvas to edit inline, refine it with AI, or remove it below.
      </p>
      {onOpenAiForSection ? (
        <button
          type="button"
          onClick={onOpenAiForSection}
          className="w-full py-2 px-3 rounded-xl bg-[#0D5771] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <CuzmifyAiIcon className="w-3.5 h-3.5 text-sky-300" />
          <span>Edit Strip with AI</span>
        </button>
      ) : null}
    </SettingGroup>
  );

  // ── Route to exact section inspector ──────────────────────────────────────
  let bodyContent: React.ReactNode = null;
  if (section.sectionKey === 'hero') bodyContent = renderHeroSettings();
  else if (section.sectionKey === 'portfolio') bodyContent = renderPortfolioSettings();
  else if (section.sectionKey === 'services') bodyContent = renderServicesSettings();
  else if (section.sectionKey === 'products') bodyContent = renderProductsSettings();
  else if (section.sectionKey === 'testimonials') bodyContent = renderTestimonialsSettings();
  else if (section.sectionKey === 'faq') bodyContent = renderFaqSettings();
  else if (section.sectionKey === 'booking') bodyContent = renderBookingSettings();
  else if (section.sectionKey === 'navbar') bodyContent = renderNavbarSettings();
  else if (section.sectionKey === 'footer') bodyContent = renderFooterSettings();
  else if (section.sectionKey === 'subpage-hero') bodyContent = renderSubpageHeroSettings();
  else if (section.sectionKey === 'custom') bodyContent = renderCustomSectionSettings();
  else if (section.sectionKey === 'slot') bodyContent = renderSlotSettings();

  const isBodySection =
    section.sectionKey !== 'navbar' &&
    section.sectionKey !== 'footer' &&
    section.sectionKey !== 'subpage-hero';

  return (
    <div className="space-y-3">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 pb-1">
        <div className="flex items-center gap-2 min-w-0">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to sections"
              className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : (
            <div className="w-7 h-7 rounded-lg bg-[#0D5771]/10 text-[#0D5771] flex items-center justify-center shrink-0">
              <Sliders className="w-3.5 h-3.5" />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-[#0F172A] truncate leading-tight">
              {section.label} Settings
            </h3>
            <p className="text-[10px] text-slate-500 truncate leading-tight">
              Changes save automatically
            </p>
          </div>
        </div>
        {variant === 'mobile' && onClose ? (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl bg-[#0D5771] text-white text-[11px] font-bold cursor-pointer"
            >
              Done
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close section settings"
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : null}
      </div>

      {/* Section-Specific Controls */}
      {bodyContent}

      {/* Custom Section Scale Control (applies directly to this custom block: Countdown, Before/After, Split, Cards, etc.) */}
      {section.sectionKey === 'custom' && (section.customSectionId || section.domId) ? (() => {
        const secId = section.customSectionId || section.domId || '';
        const customSec = findCustomSectionMutable(blueprint, secId, resolvedPageSlug);
        if (!customSec) return null;
        return (
          <SettingGroup title="Section Size">
            <SegmentedChoice
              label="Card & Content Size"
              columns={3}
              value={customSec.size || 'normal'}
              options={[
                { value: 'compact', label: 'Small' },
                { value: 'normal', label: 'Medium' },
                { value: 'large', label: 'Large' },
              ]}
              onChange={(val) =>
                patchCustomSection(customSec.id, (s) => {
                  s.size = val;
                })
              }
            />
          </SettingGroup>
        );
      })() : null}

      {/* Shared Section Spacing & Divider Controls */}
      {isBodySection ? (
        <SettingGroup title="Space & Divider Style">
          <SegmentedChoice
            label="Breathing Room"
            columns={3}
            value={overrides.sectionSpacing || 'normal'}
            options={[
              { value: 'compact', label: 'Tight' },
              { value: 'normal', label: 'Balanced' },
              { value: 'airy', label: 'Spacious' },
            ]}
            onChange={(val) => patchDesign({ sectionSpacing: val })}
          />
          <SegmentedChoice
            label="Section Edge Shape"
            columns={3}
            value={overrides.sectionTransition || 'flat'}
            options={[
              { value: 'flat', label: 'Straight' },
              { value: 'curve', label: 'Curved' },
              { value: 'wave', label: 'Wave' },
              { value: 'diagonal', label: 'Angled' },
              { value: 'glow_blend', label: 'Soft Glow' },
            ]}
            onChange={(val) => patchDesign({ sectionTransition: val })}
          />
        </SettingGroup>
      ) : null}

      {/* Quick Remove Section */}
      {section.sectionKey !== 'subpage-hero' ? (
        <button
          type="button"
          onClick={handleRemoveThisSection}
          className="w-full py-2 px-3 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Remove {section.label}</span>
        </button>
      ) : null}
    </div>
  );
}
