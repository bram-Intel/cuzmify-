'use client';

import React, { useState, useRef } from 'react';
import {
  Layers,
  Plus,
  X,
  ChevronUp,
  ChevronDown,
  Trash2,
  LayoutTemplate,
  Image as ImageIcon,
  Scissors,
  PhoneCall,
  Star,
  Zap,
  Store,
  HelpCircle,
  Check,
  Share2,
  BarChart3,
  Columns2,
  SlidersHorizontal,
  Timer,
  PanelTop,
  PanelBottom,
} from 'lucide-react';
import { useEditor } from './engine/EditorContext';
import {
  buildCanonicalPageSections,
  CANONICAL_INSERT_BLOCKS,
  type CanonicalSectionItem,
  type InsertableSectionDef,
} from './sections-catalog';

const TONE_BG: Record<InsertableSectionDef['tone'], string> = {
  slate: 'bg-slate-100',
  sky: 'bg-sky-50',
  amber: 'bg-amber-50',
  emerald: 'bg-emerald-50',
  indigo: 'bg-indigo-50',
  teal: 'bg-teal-50',
  rose: 'bg-rose-50',
};

function renderBlockIcon(name: InsertableSectionDef['iconName']) {
  switch (name) {
    case 'navbar':
      return <PanelTop className="w-4 h-4 text-slate-600" />;
    case 'hero':
      return <LayoutTemplate className="w-4 h-4 text-[#0D5771]" />;
    case 'gallery':
      return <ImageIcon className="w-4 h-4 text-sky-600" />;
    case 'services':
      return <Scissors className="w-4 h-4 text-amber-600" />;
    case 'booking':
      return <PhoneCall className="w-4 h-4 text-emerald-600" />;
    case 'testimonials':
      return <Star className="w-4 h-4 text-amber-500" />;
    case 'faq':
      return <HelpCircle className="w-4 h-4 text-emerald-600" />;
    case 'products':
      return <Store className="w-4 h-4 text-indigo-600" />;
    case 'social':
      return <Share2 className="w-4 h-4 text-indigo-600" />;
    case 'stats':
      return <BarChart3 className="w-4 h-4 text-teal-600" />;
    case 'tabs':
      return <Columns2 className="w-4 h-4 text-sky-600" />;
    case 'compare':
      return <SlidersHorizontal className="w-4 h-4 text-rose-600" />;
    case 'countdown':
      return <Timer className="w-4 h-4 text-amber-600" />;
    case 'cta':
      return <Zap className="w-4 h-4 text-[#0D5771]" />;
    case 'footer':
      return <PanelBottom className="w-4 h-4 text-slate-600" />;
  }
}

export function MobileSectionsSheet({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { service, blueprint } = useEditor();
  const [tab, setTab] = useState<'flow' | 'add'>('flow');
  const [feedback, setFeedback] = useState<string | null>(null);
  const touchStartY = useRef<number | null>(null);

  if (!isOpen) return null;

  const activeSections = buildCanonicalPageSections(blueprint);
  const reorderableSections = activeSections.filter((s) => s.reorderable);
  const activeKeySet = new Set(activeSections.map((s) => s.sectionKey));

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2200);
  };

  const moveSection = (sec: CanonicalSectionItem, dir: -1 | 1) => {
    if (!service || !sec.reorderable) return;
    const rIdx = reorderableSections.findIndex((s) => s.key === sec.key);
    const target = reorderableSections[rIdx + dir];
    if (!target) return;
    service.moveCanonicalSection(sec.key, target.key);
    flash(`Moved ${sec.label}`);
  };

  const removeSection = (sec: CanonicalSectionItem) => {
    if (!service) return;
    service.removeSectionByDescriptor({
      sectionKey: sec.sectionKey,
      customSectionId: sec.customSectionId,
    });
    flash(`Removed ${sec.label}`);
  };

  const insertBlock = (blockId: string, label: string) => {
    if (!service) return;
    service.addBlock(blockId);
    flash(`Added ${label}`);
    setTab('flow');
  };

  return (
    <div
      className="lg:hidden fixed inset-0 z-[90] flex flex-col justify-end bg-slate-950/45 backdrop-blur-[2px] animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Page Sections"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchStartY.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartY.current === null) return;
          const delta = (e.changedTouches[0]?.clientY ?? 0) - touchStartY.current;
          touchStartY.current = null;
          if (delta > 75) onClose();
        }}
        className="w-full max-h-[82dvh] bg-white rounded-t-[28px] shadow-[0_-16px_50px_rgba(15,23,42,0.24)] border-t border-slate-200 flex flex-col overflow-hidden"
      >
        {/* Drag Handle + Header */}
        <div className="pt-2.5 pb-3 px-4 border-b border-slate-100 shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 mx-auto mb-3" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#0D5771]/10 flex items-center justify-center text-[#0D5771]">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#0F172A] leading-tight">Page Sections</h2>
                <p className="text-[11px] text-slate-500 leading-tight">
                  Reorder, hide, or insert sections live
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sections sheet"
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Segmented Pill Control */}
          <div className="mt-3 grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100">
            <button
              type="button"
              onClick={() => setTab('flow')}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                tab === 'flow' ? 'bg-white text-[#0D5771] shadow-sm' : 'text-slate-600'
              }`}
            >
              Page Sections ({activeSections.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('add')}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                tab === 'add' ? 'bg-white text-[#0D5771] shadow-sm' : 'text-slate-600'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Insert Section</span>
            </button>
          </div>

          {feedback && (
            <div className="mt-2.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-3 pb-6 space-y-2">
          {tab === 'flow' ? (
            activeSections.length === 0 ? (
              <div className="text-center py-8 space-y-3">
                <p className="text-xs text-slate-500">No sections are currently active.</p>
                <button
                  type="button"
                  onClick={() => setTab('add')}
                  className="px-4 py-2 rounded-xl bg-[#0D5771] text-white text-xs font-bold cursor-pointer"
                >
                  + Add Your First Section
                </button>
              </div>
            ) : (
              activeSections.map((sec, idx) => {
                const rIdx = sec.reorderable ? reorderableSections.findIndex((s) => s.key === sec.key) : -1;
                const canMoveUp = sec.reorderable && rIdx > 0;
                const canMoveDown = sec.reorderable && rIdx >= 0 && rIdx < reorderableSections.length - 1;
                return (
                  <div
                    key={sec.key}
                    className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200/90"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-[11px] font-mono font-bold text-[#0D5771] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F172A] truncate">{sec.label}</p>
                        <p className="text-[10px] text-slate-400 font-mono uppercase">{sec.badge}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveSection(sec, -1)}
                        disabled={!canMoveUp}
                        aria-label={`Move ${sec.label} up`}
                        className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(sec, 1)}
                        disabled={!canMoveDown}
                        aria-label={`Move ${sec.label} down`}
                        className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSection(sec)}
                        aria-label={`Remove ${sec.label}`}
                        className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-rose-500 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {CANONICAL_INSERT_BLOCKS.map((block) => {
                const isSingleBuiltin = block.sectionKey !== 'custom';
                const active = isSingleBuiltin && activeKeySet.has(block.sectionKey);
                return (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => insertBlock(block.id, block.label)}
                    className="flex flex-col items-start gap-2 p-3 rounded-2xl bg-slate-50 hover:bg-white border border-slate-200 active:scale-[0.98] transition-all text-left cursor-pointer"
                  >
                    <div className="w-full flex items-center justify-between">
                      <div className={`p-2 rounded-xl ${TONE_BG[block.tone]} border border-slate-200/70`}>
                        {renderBlockIcon(block.iconName)}
                      </div>
                      {active ? (
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Active
                        </span>
                      ) : (
                        <span className="w-6 h-6 rounded-full bg-[#0D5771]/10 text-[#0D5771] flex items-center justify-center">
                          <Plus className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 w-full">
                      <p className="text-xs font-bold text-[#0F172A] truncate">{block.label}</p>
                      <p className="text-[10px] text-slate-500 truncate">{block.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
