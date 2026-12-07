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
} from 'lucide-react';
import { useEditor } from './engine/EditorContext';

const DEFAULT_SECTION_ORDER = ['hero', 'services', 'products', 'portfolio', 'custom', 'testimonials', 'faq', 'booking'];

const SECTION_META: Record<string, { label: string; badge: string }> = {
  hero: { label: 'Hero Banner', badge: 'Top' },
  services: { label: 'Services & Rates', badge: 'Booking' },
  products: { label: 'Products & Shop', badge: 'Store' },
  portfolio: { label: 'Portfolio Gallery', badge: 'Media' },
  custom: { label: 'Closing CTA / Custom', badge: 'CTA' },
  testimonials: { label: 'Client Reviews', badge: 'Proof' },
  faq: { label: 'FAQ Accordion', badge: 'Help' },
  booking: { label: 'WhatsApp Booking', badge: 'Lead' },
};

const INSERTABLE_BLOCKS = [
  {
    id: 'cuzmify-hero',
    key: 'hero',
    label: 'Hero Banner',
    desc: 'Headline & cover photo',
    icon: <LayoutTemplate className="w-4 h-4 text-[#0D5771]" />,
    bg: 'bg-slate-100',
  },
  {
    id: 'cuzmify-services',
    key: 'services',
    label: 'Services & Rates',
    desc: 'Bookable packages',
    icon: <Scissors className="w-4 h-4 text-amber-600" />,
    bg: 'bg-amber-50',
  },
  {
    id: 'cuzmify-products',
    key: 'products',
    label: 'Products & Shop',
    desc: 'Items + WhatsApp order',
    icon: <Store className="w-4 h-4 text-indigo-600" />,
    bg: 'bg-indigo-50',
  },
  {
    id: 'cuzmify-gallery',
    key: 'portfolio',
    label: 'Portfolio Grid',
    desc: 'Photos & Reels',
    icon: <ImageIcon className="w-4 h-4 text-sky-600" />,
    bg: 'bg-sky-50',
  },
  {
    id: 'cuzmify-testimonials',
    key: 'testimonials',
    label: 'Client Reviews',
    desc: 'Quotes & social proof',
    icon: <Star className="w-4 h-4 text-amber-500" />,
    bg: 'bg-amber-50',
  },
  {
    id: 'cuzmify-faq',
    key: 'faq',
    label: 'FAQ Accordion',
    desc: 'Collapsible Q&A',
    icon: <HelpCircle className="w-4 h-4 text-emerald-600" />,
    bg: 'bg-emerald-50',
  },
  {
    id: 'cuzmify-cta',
    key: 'custom',
    label: 'Closing CTA',
    desc: 'Bottom action banner',
    icon: <Zap className="w-4 h-4 text-[#0D5771]" />,
    bg: 'bg-teal-50',
  },
  {
    id: 'cuzmify-booking',
    key: 'booking',
    label: 'WhatsApp Booking',
    desc: 'Direct enquiry form',
    icon: <PhoneCall className="w-4 h-4 text-emerald-600" />,
    bg: 'bg-emerald-50',
  },
];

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

  const tplId = blueprint?.templateId || 'editorial-atelier';
  const rawOrder =
    blueprint?.templateDesignOverrides?.[tplId]?.sectionOrder ||
    blueprint?.designOverrides?.sectionOrder ||
    DEFAULT_SECTION_ORDER;

  // Ensure all known keys exist in order so newly added sections appear in flow
  const normalizedOrder = [
    ...rawOrder.filter((k) => k in SECTION_META),
    ...DEFAULT_SECTION_ORDER.filter((k) => !rawOrder.includes(k)),
  ];

  const isKeyActive = (key: string): boolean => {
    const vis = blueprint?.sectionVisibility?.[key];
    if (vis === false) return false;
    if (key === 'services') return (blueprint?.modules?.services?.items?.length || 0) > 0;
    if (key === 'products') return (blueprint?.modules?.products?.items?.length || 0) > 0;
    if (key === 'portfolio') return (blueprint?.mediaVault?.length || 0) > 0;
    if (key === 'testimonials') return (blueprint?.testimonials?.length || 0) > 0;
    if (key === 'faq') return (blueprint?.faqs?.length || 0) > 0;
    if (key === 'custom') return (blueprint?.customSections?.length || 0) > 0;
    return true;
  };

  const activeSections = normalizedOrder.filter(isKeyActive);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2200);
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= activeSections.length || !service) return;
    const nextActive = [...activeSections];
    const [moved] = nextActive.splice(idx, 1);
    nextActive.splice(targetIdx, 0, moved);
    const inactive = normalizedOrder.filter((k) => !activeSections.includes(k));
    service.reorderBlueprintSections([...nextActive, ...inactive]);
    flash(`Moved ${SECTION_META[moved]?.label || moved}`);
  };

  const removeSection = (key: string) => {
    if (!service) return;
    service.setSectionVisible(key, false);
    flash(`Removed ${SECTION_META[key]?.label || key}`);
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
              Page Flow ({activeSections.length})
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
              activeSections.map((key, idx) => {
                const meta = SECTION_META[key] || { label: key, badge: 'Block' };
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200/90"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-[11px] font-mono font-bold text-[#0D5771] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F172A] truncate">{meta.label}</p>
                        <p className="text-[10px] text-slate-400 font-mono uppercase">{meta.badge}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Move ${meta.label} up`}
                        className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 disabled:opacity-35 cursor-pointer"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === activeSections.length - 1}
                        aria-label={`Move ${meta.label} down`}
                        className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 disabled:opacity-35 cursor-pointer"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSection(key)}
                        aria-label={`Remove ${meta.label}`}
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
              {INSERTABLE_BLOCKS.map((block) => {
                const active = isKeyActive(block.key);
                return (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => insertBlock(block.id, block.label)}
                    className="flex flex-col items-start gap-2 p-3 rounded-2xl bg-slate-50 hover:bg-white border border-slate-200 active:scale-[0.98] transition-all text-left cursor-pointer"
                  >
                    <div className="w-full flex items-center justify-between">
                      <div className={`p-2 rounded-xl ${block.bg} border border-slate-200/70`}>
                        {block.icon}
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
