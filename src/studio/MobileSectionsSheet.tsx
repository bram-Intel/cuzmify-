'use client';

import React, { useEffect, useState } from 'react';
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
  buildPageSectionsForSlug,
  getInsertBlocksForPage,
  isInsertBlockActive,
  type CanonicalSectionItem,
  type InsertableSectionDef,
} from './sections-catalog';
import { SectionSettingsPanel } from './SectionSettingsPanel';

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
  initialSectionKey = null,
  initialTab = 'flow',
  activePageSlug = null,
}: {
  isOpen: boolean;
  onClose: () => void;
  initialSectionKey?: string | null;
  initialTab?: 'flow' | 'add';
  activePageSlug?: string | null;
}) {
  const {
    service,
    blueprint,
    activePageSlug: ctxActivePageSlug,
    setActivePageSlug,
    handleSave,
  } = useEditor();
  const [tab, setTab] = useState<'flow' | 'add'>(initialTab);
  const [editingSectionKey, setEditingSectionKey] = useState<string | null>(initialSectionKey);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [addingPage, setAddingPage] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState('');

  useEffect(() => {
    if (isOpen) {
      setEditingSectionKey(initialSectionKey || null);
      setTab(initialSectionKey ? 'flow' : initialTab);
      setAddingPage(false);
    } else {
      setEditingSectionKey(null);
      setAddingPage(false);
    }
  }, [isOpen, initialSectionKey, initialTab]);

  if (!isOpen) return null;

  const resolvedPageSlug = ctxActivePageSlug ?? activePageSlug;
  const subPages = blueprint?.pages || [];
  const activePageObj = resolvedPageSlug
    ? subPages.find((p) => p.slug.toLowerCase() === resolvedPageSlug.toLowerCase()) || null
    : null;
  const activeSections = buildPageSectionsForSlug(blueprint, resolvedPageSlug);
  const reorderableSections = activeSections.filter((s) => s.reorderable);
  const activeKeySet = new Set(activeSections.map((s) => s.sectionKey));
  const insertBlocks = getInsertBlocksForPage(resolvedPageSlug);

  const editingSection: CanonicalSectionItem | null = (() => {
    if (!editingSectionKey) return null;
    const match = activeSections.find(
      (s) =>
        s.key === editingSectionKey ||
        s.sectionKey === editingSectionKey ||
        s.customSectionId === editingSectionKey ||
        s.domId === editingSectionKey
    );
    if (match) return match;
    if (editingSectionKey.startsWith('subpage-hero')) {
      return activeSections.find((s) => s.sectionKey === 'subpage-hero') || null;
    }
    return null;
  })();

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2200);
  };

  const handleCreatePage = (rawTitle: string) => {
    if (!service) return;
    const created = service.addSubPage(rawTitle);
    if (!created) return;
    setActivePageSlug(created.slug);
    setEditingSectionKey(null);
    setNewPageTitle('');
    setAddingPage(false);
    setTab('flow');
    flash(`Created ${created.title} page`);
    requestAnimationFrame(() => void handleSave(true));
  };

  const moveSection = (sec: CanonicalSectionItem, dir: -1 | 1) => {
    if (!service || !sec.reorderable) return;
    const rIdx = reorderableSections.findIndex((s) => s.key === sec.key);
    const target = reorderableSections[rIdx + dir];
    if (!target) return;
    if (resolvedPageSlug) {
      service.moveSubPageSection(resolvedPageSlug, sec.key, target.key);
    } else {
      service.moveCanonicalSection(sec.key, target.key);
    }
    flash(`Moved ${sec.label}`);
  };

  const removeSection = (sec: CanonicalSectionItem) => {
    if (!service || sec.sectionKey === 'subpage-hero') return;
    service.removeSectionByDescriptor({
      sectionKey: sec.sectionKey,
      customSectionId: sec.customSectionId,
      slotId: sec.slotId,
      pageSlug: resolvedPageSlug || undefined,
    });
    flash(`Removed ${sec.label}`);
  };

  const insertBlock = (blockId: string, label: string) => {
    if (!service) return;
    const beforeBp = service.getBlueprint();
    const beforeList = resolvedPageSlug
      ? (beforeBp.pages || []).find((p) => p.slug.toLowerCase() === resolvedPageSlug.toLowerCase())?.sections || []
      : beforeBp.customSections || [];
    const beforeIds = new Set(beforeList.map((c) => c.id));

    service.addBlock(blockId, resolvedPageSlug);

    const afterBp = service.getBlueprint();
    const afterList = resolvedPageSlug
      ? (afterBp.pages || []).find((p) => p.slug.toLowerCase() === resolvedPageSlug.toLowerCase())?.sections || []
      : afterBp.customSections || [];
    const addedCustom = afterList.find((c) => !beforeIds.has(c.id));

    flash(`Added ${label}`);
    setTab('flow');
    if (
      addedCustom &&
      (addedCustom.layout === 'countdown_banner' ||
        addedCustom.layout === 'before_after' ||
        addedCustom.layout === 'media_embed' ||
        addedCustom.layout === 'split_feature')
    ) {
      setEditingSectionKey(`custom:${addedCustom.id}`);
    }
  };

  return (
    <div className="lg:hidden fixed inset-0 z-[90] flex flex-col justify-end bg-slate-950/45 backdrop-blur-[2px] animate-in fade-in duration-150">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Page Sections"
        className="w-full max-h-[84dvh] bg-white rounded-t-[28px] shadow-[0_-16px_50px_rgba(15,23,42,0.24)] border-t border-slate-200 flex flex-col overflow-hidden"
      >
        {/* Steady Header (closes only via explicit X / Done button) */}
        <div className={`px-4 border-b border-slate-100 shrink-0 ${editingSection ? 'pt-3 pb-0 border-b-0' : 'pt-4 pb-3'}`}>
          {!editingSection && (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#0D5771]/10 flex items-center justify-center text-[#0D5771]">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[#0F172A] leading-tight">
                      {activePageObj ? `${activePageObj.title} Page` : 'Home Page Sections'}
                    </h2>
                    <p className="text-[11px] text-slate-500 leading-tight">
                      Switch pages, tap any section for settings, reorder, or add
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

              {/* Unified Pages Switcher + Quick Add Page */}
              <div className="mt-3 space-y-2">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActivePageSlug(null);
                      setEditingSectionKey(null);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 cursor-pointer transition-all ${
                      !resolvedPageSlug
                        ? 'bg-[#0D5771] text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    Home
                  </button>
                  {subPages.map((pg) => {
                    const isCurrent = resolvedPageSlug?.toLowerCase() === pg.slug.toLowerCase();
                    return (
                      <button
                        key={pg.id || pg.slug}
                        type="button"
                        onClick={() => {
                          setActivePageSlug(pg.slug);
                          setEditingSectionKey(null);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 cursor-pointer transition-all ${
                          isCurrent
                            ? 'bg-[#0D5771] text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {pg.navLabel || pg.title}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setAddingPage((v) => !v)}
                    className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold shrink-0 cursor-pointer border border-dashed border-[#0D5771]/40 text-[#0D5771] bg-[#0D5771]/5 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>New Page</span>
                  </button>
                </div>

                {addingPage && (
                  <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (newPageTitle.trim()) handleCreatePage(newPageTitle);
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        value={newPageTitle}
                        onChange={(e) => setNewPageTitle(e.target.value)}
                        placeholder="Page name (e.g. About, Pricing)"
                        autoFocus
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#0D5771]"
                      />
                      <button
                        type="submit"
                        disabled={!newPageTitle.trim()}
                        className="px-3 py-1.5 rounded-xl bg-[#0D5771] text-white text-[11px] font-bold disabled:opacity-40 cursor-pointer shrink-0"
                      >
                        Create
                      </button>
                    </form>
                    <div className="flex flex-wrap gap-1">
                      {['About', 'Pricing', 'Policies', 'Lookbook'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleCreatePage(preset)}
                          className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] font-semibold text-slate-600 hover:border-[#0D5771]/40 hover:text-[#0D5771] cursor-pointer"
                        >
                          + {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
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
            </>
          )}

          {feedback && (
            <div className="mt-2.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-3 pb-8 space-y-2 bg-slate-50/40">
          {editingSection ? (
            <SectionSettingsPanel
              section={editingSection}
              activePageSlug={resolvedPageSlug}
              variant="mobile"
              onBack={() => setEditingSectionKey(null)}
              onClose={onClose}
            />
          ) : tab === 'flow' ? (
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
                    className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-white border border-slate-200/90 shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() => setEditingSectionKey(sec.key)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span className="w-6 h-6 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono font-bold text-[#0D5771] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F172A] truncate">{sec.label}</p>
                        <p className="text-[10px] text-slate-400 font-mono uppercase">{sec.badge} · Tap for settings</p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingSectionKey(sec.key)}
                        aria-label={`Settings for ${sec.label}`}
                        className="w-8 h-8 rounded-xl bg-[#0D5771]/10 border border-[#0D5771]/25 flex items-center justify-center text-[#0D5771] cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>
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
                      {sec.sectionKey !== 'subpage-hero' ? (
                        <button
                          type="button"
                          onClick={() => removeSection(sec)}
                          aria-label={`Remove ${sec.label}`}
                          className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-rose-500 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {insertBlocks.map((block) => {
                const active = isInsertBlockActive(block, blueprint, activeKeySet, resolvedPageSlug);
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
