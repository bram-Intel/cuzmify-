'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Palette, Play, Star, X } from 'lucide-react';
import {
  TEMPLATE_PRESET_CATEGORIES,
  TEMPLATE_PRESETS,
  type TemplatePreset,
  type TemplatePresetCategory,
} from '@/core/template-presets';
import { resolveNicheBlueprint } from '@/core/niche-blueprints';
import { TemplateMiniPreview } from '@/components/templates/TemplateMiniPreview';
import { useEditor } from './engine/EditorContext';

interface TemplateGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function getHeroShapeTag(preset: TemplatePreset): string {
  const layout = preset.previewMeta.heroStyle;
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
  const { blueprint, activePreset, nicheId, handleTemplateSwitch } = useEditor();
  const savedBrandColor = blueprint?.profile?.brandColor;
  const [selectedCategory, setSelectedCategory] = useState<TemplatePresetCategory>('all');
  const [keepBrandColors, setKeepBrandColors] = useState<boolean>(Boolean(savedBrandColor));
  const [mounted, setMounted] = useState(false);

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

        {/* Cards Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#F8FAFC]/60">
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
