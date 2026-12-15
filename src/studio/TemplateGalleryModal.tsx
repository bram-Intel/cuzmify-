'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, Loader2, Palette, Play, Star, X } from 'lucide-react';
import {
  TEMPLATE_PRESET_CATEGORIES,
  TEMPLATE_PRESETS,
  type TemplatePreset,
  type TemplatePresetCategory,
} from '@/core/template-presets';
import { resolveNicheBlueprint } from '@/core/niche-blueprints';
import { TemplateMiniPreview } from '@/components/templates/TemplateMiniPreview';
import { CuzmifyAiIcon } from '@/components/ui/CuzmifyLogo';
import { useEditor } from './engine/EditorContext';

const ARCHITECT_QUICK_PROMPTS = [
  {
    label: '50/50 Split • No Nav',
    prompt:
      'Headerless 50/50 edge-to-edge photo split with subtle wave lines, circular social icons, and crisp clean typography',
  },
  {
    label: 'Glass Profile Card',
    prompt:
      'Atmospheric blurred backdrop with circular portrait, frosted glass CTA & social dock, no navbar, and hide FAQ & testimonials',
  },
  {
    label: 'Bold Typo Poster',
    prompt:
      'Zero-photo bold kinetic typographic launch poster, no navbar, dot-matrix canvas, and crisp brutalist cards',
  },
  {
    label: 'Moody Editorial Cover',
    prompt:
      'Headerless moody full-bleed cover with bold left uppercase display typography, monospace subtitle, inline socials, and focus on portfolio & booking',
  },
];

interface TemplateGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function getHeroShapeTag(preset: TemplatePreset): string {
  const layout = preset.previewMeta.heroStyle;
  if (layout === 'split_bleed') return '50/50 Split';
  if (layout === 'avatar_glass') return 'Glass Profile';
  if (layout === 'typo_poster') return 'Typo Poster';
  if (layout === 'editorial_cover') return 'Editorial Cover';
  if (layout === 'full_bleed') return 'Full Cover';
  if (layout === 'centered') return 'Magazine Cover';
  if (layout === 'asymmetric') return 'Editorial Offset';
  if (layout === 'poster') return 'Poster Art';
  if (layout === 'minimal_card') return 'Zen Minimal';
  return 'Side by Side';
}

/**
 * Full-screen responsive Template Gallery Modal/Sheet for Desktop & Mobile Studio.
 * - Closes explicitly via X, Escape, or selecting a preset (never accidentally dismisses on backdrop tap).
 * - Supports Category Filtering, Niche Badges, and Optional "Keep My Brand Colors" mode.
 */
export function TemplateGalleryModal({ isOpen, onClose }: TemplateGalleryModalProps) {
  const {
    service,
    blueprint,
    activePreset,
    nicheId,
    projectId,
    theme,
    handleTemplateSwitch,
    handleSave,
    setSaveToast,
  } = useEditor();
  const savedBrandColor = blueprint?.profile?.brandColor;
  const [selectedCategory, setSelectedCategory] = useState<TemplatePresetCategory>('all');
  const [keepBrandColors, setKeepBrandColors] = useState<boolean>(Boolean(savedBrandColor));
  const [mounted, setMounted] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [isArchitecting, setIsArchitecting] = useState(false);
  const [architectError, setArchitectError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const activeNiche = useMemo(() => resolveNicheBlueprint(nicheId), [nicheId]);

  const filteredPresets = useMemo(() => {
    const base =
      selectedCategory === 'all'
        ? TEMPLATE_PRESETS
        : TEMPLATE_PRESETS.filter((p) => p.category === selectedCategory);
    // Float niche-recommended templates higher inside "All" so users spot top fits first
    return [...base].sort((a, b) => {
      const aActive = a.id === activePreset.id ? 2 : 0;
      const bActive = b.id === activePreset.id ? 2 : 0;
      if (aActive !== bActive) return bActive - aActive;
      const aRec = a.recommendedNiches.includes(activeNiche.id) ? 1 : 0;
      const bRec = b.recommendedNiches.includes(activeNiche.id) ? 1 : 0;
      return bRec - aRec;
    });
  }, [selectedCategory, activePreset.id, activeNiche.id]);

  if (!isOpen || !mounted || typeof document === 'undefined') return null;

  const handleSelectPreset = (preset: TemplatePreset) => {
    handleTemplateSwitch(preset.id, { keepBrandColors });
    onClose();
  };

  const handleDesignWithAi = async (promptOverride?: string) => {
    const cleanPrompt = (promptOverride ?? aiPrompt).trim();
    if (!cleanPrompt || isArchitecting || !service) return;
    setIsArchitecting(true);
    setArchitectError(null);
    try {
      const res = await fetch('/api/ai/architect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteId: projectId,
          prompt: cleanPrompt,
          keepBrandColor: keepBrandColors,
          blueprint: service.getBlueprint(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.updatedBlueprint) {
        throw new Error(data?.error || 'Could not design layout right now. Please try again.');
      }
      service.applyExternalBlueprint(data.updatedBlueprint, data?.savedSiteId || projectId);
      service.saveToLocalStorage(projectId, theme);
      if (!data.savedToAccount) {
        void handleSave(true);
      }
      setSaveToast(
        `✓ AI designed "${data.archetypeName || 'Custom Layout'}" — edit or toggle any section in Sections`
      );
      setTimeout(() => setSaveToast(null), 4200);
      setAiPrompt('');
      onClose();
    } catch (err: any) {
      setArchitectError(err?.message || 'Could not generate layout right now. Try again.');
    } finally {
      setIsArchitecting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] bg-slate-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Choose a Website Template"
    >
      <div className="w-full max-w-5xl h-[92dvh] sm:h-auto sm:max-h-[88dvh] bg-white rounded-t-[28px] sm:rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-white flex items-start sm:items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] font-display tracking-tight">
                Website Templates
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-[#0D5771]/10 text-[#0D5771] text-[10px] font-mono font-bold">
                12 Designer Styles • Zero Data Loss
              </span>
            </div>
            <p className="text-xs text-slate-500 leading-snug">
              Switch anytime in 1 tap. All your photos, services, WhatsApp, and pages stay intact.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close templates gallery"
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Tabs & Color Preservation Toggle */}
        <div className="px-4 sm:px-6 py-3 bg-[#F8FAFC] border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
            {TEMPLATE_PRESET_CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-[#0D5771] text-white border-[#0D5771] shadow-2xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setKeepBrandColors((v) => !v)}
            className={`inline-flex items-center justify-between sm:justify-start gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${
              keepBrandColors
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
            title="Switch layout, fonts, and hero style while keeping your brand accent color"
          >
            <span className="inline-flex items-center gap-1.5">
              {savedBrandColor ? (
                <span
                  className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                  style={{ backgroundColor: savedBrandColor }}
                />
              ) : (
                <Palette className="w-3.5 h-3.5" />
              )}
              <span>{savedBrandColor ? 'Keep my brand color' : 'Keep my brand colors'}</span>
            </span>
            <span
              className={`w-7 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                keepBrandColors ? 'bg-emerald-600 justify-end' : 'bg-slate-300 justify-start'
              }`}
            >
              <span className="w-3 h-3 rounded-full bg-white block" />
            </span>
          </button>
        </div>

        {/* Cards Grid + AI Composable Blueprint Architect */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#F8FAFC]/60 space-y-5">
          {/* Design With AI — Composable Blueprint Architect */}
          <div className="rounded-2xl bg-gradient-to-br from-[#071C26] via-[#0A2E3D] to-[#0D5771] p-4 sm:p-5 text-white shadow-lg border border-sky-400/20 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                  <CuzmifyAiIcon className="w-4 h-4 text-sky-200" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xs sm:text-sm font-extrabold font-display tracking-tight">
                      Design Your Own Layout With AI
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-white/15 text-sky-100 text-[9.5px] font-mono font-bold">
                      100% Composable Sections
                    </span>
                  </div>
                  <p className="text-[11px] text-sky-100/80 leading-snug mt-0.5">
                    Describe your vibe, hero style, or which sections to show/hide — AI builds it on our native engine (never broken code).
                  </p>
                </div>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleDesignWithAi();
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                disabled={isArchitecting}
                placeholder="e.g. Headerless 50/50 split with my portrait, soft minimal tone, hide FAQ & testimonials..."
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs text-white placeholder:text-sky-100/55 focus:outline-none focus:ring-2 focus:ring-sky-300/60"
              />
              <button
                type="submit"
                disabled={isArchitecting || !aiPrompt.trim()}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-sky-50 disabled:opacity-55 text-[#071C26] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              >
                {isArchitecting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Designing…</span>
                  </>
                ) : (
                  <>
                    <span>Build Layout</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-semibold text-sky-200/75 mr-1">Try:</span>
              {ARCHITECT_QUICK_PROMPTS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={isArchitecting}
                  onClick={() => {
                    setAiPrompt(chip.prompt);
                    void handleDesignWithAi(chip.prompt);
                  }}
                  className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[10.5px] font-semibold text-sky-50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {architectError && (
              <p className="text-[11px] font-semibold text-amber-200 bg-amber-950/50 border border-amber-400/30 rounded-lg px-3 py-1.5">
                {architectError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPresets.map((preset) => {
              const isActive = preset.id === activePreset.id;
              const isBestForNiche = preset.recommendedNiches.includes(activeNiche.id);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`group text-left rounded-2xl bg-white border overflow-hidden transition-all cursor-pointer flex flex-col justify-between ${
                    isActive
                      ? 'border-[#0D5771] ring-2 ring-[#0D5771]/25 shadow-md'
                      : 'border-slate-200 hover:border-[#0D5771]/55 hover:shadow-lg'
                  }`}
                >
                  <div>
                    <div className="relative border-b border-slate-100">
                      <TemplateMiniPreview
                        preset={preset}
                        heightClass="h-32 sm:h-36"
                        overrideAccent={keepBrandColors ? savedBrandColor : undefined}
                      />

                      {/* Archetype Personality Pill (Top Left) */}
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-slate-950/75 backdrop-blur-xs text-white text-[9.5px] font-bold tracking-wide">
                        {preset.previewMeta.archetypeBadge}
                      </span>

                      {/* Top Status Badge */}
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0D5771] text-white text-[10px] font-bold shadow-sm">
                            <Check className="w-3 h-3" />
                            Active
                          </span>
                        ) : isBestForNiche ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100/95 text-amber-900 border border-amber-300/70 text-[10px] font-bold shadow-2xs">
                            <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-600" />
                            For {activeNiche.shortLabel}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-[#0F172A] font-display truncate">
                          {preset.name}
                        </h3>
                        <div className="flex items-center gap-1 shrink-0" aria-label="Color palette">
                          {[preset.swatches[0], preset.swatches[2], preset.swatches[3]].map((hex, i) => (
                            <span
                              key={`${preset.id}-sw-${i}`}
                              className="w-3 h-3 rounded-full border border-black/15"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {preset.tagline}
                      </p>
                    </div>
                  </div>

                  <div className="px-3.5 pb-3.5 pt-1 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">
                        {getHeroShapeTag(preset)}
                      </span>
                      {preset.previewMeta.navStyle === 'none' && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-semibold">
                          Headerless
                        </span>
                      )}
                      {preset.previewMeta.slideshow && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-sky-50 text-[#0D5771] text-[10px] font-semibold">
                          <Play className="w-2.5 h-2.5" />
                          Slideshow
                        </span>
                      )}
                    </div>

                    <span
                      className={`text-[11px] font-bold transition-colors shrink-0 ${
                        isActive
                          ? 'text-[#0D5771]'
                          : 'text-slate-500 group-hover:text-[#0D5771]'
                      }`}
                    >
                      {isActive ? 'Using' : 'Apply →'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
