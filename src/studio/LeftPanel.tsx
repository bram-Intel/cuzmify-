'use client';

import React, { useState } from 'react';
import {
  LayoutTemplate,
  Puzzle,
  Image as ImageIcon,
  ChevronUp,
  ChevronDown,
  Trash2,
  Plus,
  Globe,
  GripVertical,
  Layers,
  CheckCircle2,
  Zap,
  PhoneCall,
  Star,
  Cpu,
  X,
  Sliders,
  Instagram,
  Scissors,
  Share2,
  Store,
  HelpCircle,
} from 'lucide-react';
import { CuzmifyAiIcon } from '@/components/ui/CuzmifyLogo';
import { useEditor } from './engine/EditorContext';
import type { PanelTab } from './engine/EditorContext';
import { AIPanel } from './ai/AIPanel';
import {
  buildPageSectionsForSlug,
  getInsertBlocksForPage,
  isInsertBlockActive,
  type CanonicalSectionItem,
} from './sections-catalog';

const TABS: { id: PanelTab; label: string; icon: React.ReactNode }[] = [
  { id: 'add', label: 'AI', icon: <CuzmifyAiIcon className="w-3.5 h-3.5" /> },
  { id: 'pages', label: 'Sections', icon: <Layers className="w-3.5 h-3.5" /> },
  { id: 'modules', label: 'Business', icon: <Puzzle className="w-3.5 h-3.5" /> },
];

function SectionReorderManager({ service }: { service: ReturnType<typeof useEditor>['service'] }) {
  const { blueprint, activePageSlug } = useEditor();
  const [draggedKey, setDraggedKey] = useState<string | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState<'above' | 'below'>('below');
  const [lastAction, setLastAction] = useState<string | null>(null);

  const sections = buildPageSectionsForSlug(blueprint, activePageSlug);
  const reorderableSections = sections.filter((s) => s.reorderable);

  const flash = React.useCallback((msg: string) => {
    setLastAction(msg);
    setTimeout(() => setLastAction(null), 2000);
  }, []);

  const handleMove = React.useCallback(
    (sec: CanonicalSectionItem, dir: -1 | 1, e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      if (!service || !sec.reorderable) return;
      const rIdx = reorderableSections.findIndex((s) => s.key === sec.key);
      const target = reorderableSections[rIdx + dir];
      if (!target) return;
      if (activePageSlug) {
        service.moveSubPageSection(activePageSlug, sec.key, target.key);
      } else {
        service.moveCanonicalSection(sec.key, target.key);
      }
      flash(`Moved "${sec.label}" ${dir < 0 ? 'up' : 'down'}`);
    },
    [service, reorderableSections, activePageSlug, flash]
  );

  const handleRemove = React.useCallback(
    (sec: CanonicalSectionItem, e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      if (!service || sec.sectionKey === 'subpage-hero') return;
      service.removeSectionByDescriptor({
        sectionKey: sec.sectionKey,
        customSectionId: sec.customSectionId,
        slotId: sec.slotId,
        pageSlug: activePageSlug || undefined,
      });
      flash(`Removed "${sec.label}"`);
    },
    [service, activePageSlug, flash]
  );

  const handleSelectSection = React.useCallback(
    (sec: CanonicalSectionItem, openSettings = false) => {
      service?.selectSectionByDomId(sec.domId, sec.sectionKey);
      if (openSettings && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cuzmify:open-section-settings'));
      }
    },
    [service]
  );

  const handleListDragStart = React.useCallback((sec: CanonicalSectionItem, e: React.DragEvent) => {
    if (!sec.reorderable) return;
    setDraggedKey(sec.key);
    e.dataTransfer.setData('text/plain', sec.key);
    e.dataTransfer.effectAllowed = 'move';
  }, []);

  const handleListDragOver = React.useCallback((sec: CanonicalSectionItem, e: React.DragEvent) => {
    if (!sec.reorderable) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    setDragOverKey(sec.key);
    setDragPos(e.clientY < rect.top + rect.height / 2 ? 'above' : 'below');
  }, []);

  const handleListDrop = React.useCallback(
    (targetSec: CanonicalSectionItem, e: React.DragEvent) => {
      e.preventDefault();
      if (!draggedKey || draggedKey === targetSec.key || !targetSec.reorderable || !service) {
        setDraggedKey(null);
        setDragOverKey(null);
        return;
      }
      const draggedSec = reorderableSections.find((s) => s.key === draggedKey);
      if (draggedSec) {
        if (activePageSlug) {
          service.moveSubPageSection(activePageSlug, draggedSec.key, targetSec.key);
        } else {
          service.moveCanonicalSection(draggedSec.key, targetSec.key);
        }
        flash(`Reordered "${draggedSec.label}"`);
      }
      setDraggedKey(null);
      setDragOverKey(null);
    },
    [draggedKey, service, reorderableSections, activePageSlug, flash]
  );

  if (sections.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#0D5771] font-mono flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5" /> Page Sections ({sections.length})
        </span>
        <span className="text-[10px] font-mono font-bold text-slate-400">
          {activePageSlug ? `/${activePageSlug}` : 'Home'}
        </span>
      </div>

      {lastAction && (
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="truncate">{lastAction}</span>
        </div>
      )}

      <div
        className="space-y-1.5"
        onDragEnd={() => {
          setDraggedKey(null);
          setDragOverKey(null);
        }}
      >
        {sections.map((sec, idx) => {
          const isDragging = draggedKey === sec.key;
          const isDragOver = dragOverKey === sec.key;
          const rIdx = sec.reorderable ? reorderableSections.findIndex((s) => s.key === sec.key) : -1;
          const canMoveUp = sec.reorderable && rIdx > 0;
          const canMoveDown = sec.reorderable && rIdx >= 0 && rIdx < reorderableSections.length - 1;

          return (
            <div
              key={sec.key}
              draggable={sec.reorderable}
              onDragStart={(e) => handleListDragStart(sec, e)}
              onDragOver={(e) => handleListDragOver(sec, e)}
              onDragLeave={() => setDragOverKey(null)}
              onDrop={(e) => handleListDrop(sec, e)}
              className={`group flex items-center justify-between p-2.5 rounded-xl bg-white border transition-all ${
                isDragging ? 'opacity-40 border-dashed border-[#0D5771]' : 'border-slate-200 hover:border-[#0D5771]/50'
              } ${isDragOver && dragPos === 'above' ? 'border-t-2 border-t-[#0D5771]' : ''} ${
                isDragOver && dragPos === 'below' ? 'border-b-2 border-b-[#0D5771]' : ''
              }`}
            >
              <div
                onClick={() => handleSelectSection(sec)}
                className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer select-none"
                title="Select section on canvas"
              >
                <GripVertical
                  className={`w-3.5 h-3.5 shrink-0 ${
                    sec.reorderable ? 'text-slate-400 group-hover:text-[#0D5771] cursor-grab' : 'text-slate-200'
                  }`}
                />
                <span className="w-5 h-5 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-center text-[10px] font-bold font-mono text-[#0D5771] shrink-0">
                  {idx + 1}
                </span>
                <span className="text-xs font-semibold text-[#0F172A] truncate group-hover:text-[#0D5771]">
                  {sec.label}
                </span>
              </div>

              <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectSection(sec, true);
                  }}
                  title={`Settings for ${sec.label}`}
                  className="p-1 rounded-md hover:bg-[#0D5771]/10 text-slate-500 hover:text-[#0D5771] cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!canMoveUp}
                  onClick={(e) => handleMove(sec, -1, e)}
                  title={sec.reorderable ? 'Move Up' : 'Pinned position'}
                  className="p-1 rounded-md hover:bg-slate-100 text-slate-500 hover:text-[#0D5771] disabled:opacity-25 cursor-pointer"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!canMoveDown}
                  onClick={(e) => handleMove(sec, 1, e)}
                  title={sec.reorderable ? 'Move Down' : 'Pinned position'}
                  className="p-1 rounded-md hover:bg-slate-100 text-slate-500 hover:text-[#0D5771] disabled:opacity-25 cursor-pointer"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {sec.sectionKey !== 'subpage-hero' ? (
                  <button
                    type="button"
                    onClick={(e) => handleRemove(sec, e)}
                    title="Remove Section"
                    className="p-1 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AddTab() {
  return (
    <div className="h-full w-full flex flex-col min-h-0 overflow-hidden">
      <AIPanel variant="desktop" />
    </div>
  );
}

function SectionsTab({
  service,
  scrollToInsertTick = 0,
}: {
  service: ReturnType<typeof useEditor>['service'];
  scrollToInsertTick?: number;
}) {
  const { blueprint, activePageSlug, setActivePageSlug, setSaveToast, handleSave } = useEditor();
  const [addingPage, setAddingPage] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState('');
  const insertSectionRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!scrollToInsertTick) return;
    const tid = window.setTimeout(() => {
      insertSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return () => window.clearTimeout(tid);
  }, [scrollToInsertTick]);

  const subPages = blueprint?.pages || [];
  const currentSections = buildPageSectionsForSlug(blueprint, activePageSlug);
  const activeKeySet = new Set(currentSections.map((s) => s.sectionKey));
  const insertBlocks = getInsertBlocksForPage(activePageSlug);

  const handleAddPageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!service) return;
    const created = service.addSubPage(newPageTitle);
    if (!created) return;
    service.deselect();
    setActivePageSlug(created.slug);
    setNewPageTitle('');
    setAddingPage(false);
    setSaveToast(`✓ Added /${created.slug} page`);
    setTimeout(() => setSaveToast(null), 2200);
    requestAnimationFrame(() => void handleSave(true));
  };

  return (
    <div className="space-y-4 w-full max-w-full overflow-hidden">
      {/* Compact Page Selector so sections & inserts clearly match the active page */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 font-mono">
            Editing Page
          </span>
          <button
            type="button"
            onClick={() => setAddingPage((v) => !v)}
            className="text-[10px] font-bold text-[#0D5771] hover:underline flex items-center gap-0.5 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> New Page
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              service?.deselect();
              setActivePageSlug(null);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
              !activePageSlug
                ? 'bg-[#0D5771] text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Home
          </button>
          {subPages.map((pg) => {
            const active = activePageSlug?.toLowerCase() === pg.slug.toLowerCase();
            return (
              <button
                key={pg.id || pg.slug}
                type="button"
                onClick={() => {
                  service?.deselect();
                  setActivePageSlug(pg.slug);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer truncate max-w-[130px] ${
                  active
                    ? 'bg-[#0D5771] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
                title={`/${pg.slug}`}
              >
                {pg.navLabel || pg.title}
              </button>
            );
          })}
        </div>
        {addingPage && (
          <form onSubmit={handleAddPageSubmit} className="flex items-center gap-1 pt-1">
            <input
              type="text"
              value={newPageTitle}
              onChange={(e) => setNewPageTitle(e.target.value)}
              placeholder="e.g. About, Pricing, Policies"
              autoFocus
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-900 bg-white focus:outline-none focus:border-[#0D5771]"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-lg bg-[#0D5771] text-white text-[11px] font-bold cursor-pointer shrink-0"
            >
              Add
            </button>
          </form>
        )}
      </div>

      <div className="h-px bg-slate-200" />

      <SectionReorderManager service={service} />

      <div className="h-px bg-slate-200" />

      <div ref={insertSectionRef} className="space-y-2 scroll-mt-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 font-mono">
            + Insert Section
          </span>
          {activePageSlug ? (
            <span className="text-[10px] font-mono text-[#0D5771] font-semibold">
              into /{activePageSlug}
            </span>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {insertBlocks.map((block) => {
            const isActive = isInsertBlockActive(block, blueprint, activeKeySet, activePageSlug);
            return (
              <button
                key={block.id}
                type="button"
                onClick={() => service?.addBlock(block.id, activePageSlug)}
                title={block.desc}
                className={`flex items-center justify-between gap-1 p-2 rounded-xl border text-[11px] font-semibold transition-all text-left cursor-pointer ${
                  isActive
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 hover:bg-emerald-50'
                    : 'bg-slate-50 hover:bg-white border-slate-200 hover:border-[#0D5771] text-[#0F172A]'
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  {isActive ? (
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                  ) : (
                    <Plus className="w-3 h-3 text-[#0D5771] shrink-0" />
                  )}
                  <span className="truncate">{block.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function BusinessSetupTab() {
  const { setActiveModuleModal, blueprint } = useEditor();
  const mediaCount = blueprint?.mediaVault?.length || 0;
  const serviceCount = blueprint?.modules?.services?.items?.length || 0;
  const socialPlatformSet = new Set<string>(
    (blueprint?.profile?.socialLinks || []).map((l) => l.platform.toLowerCase())
  );
  if (blueprint?.profile?.instagramHandle || blueprint?.profile?.instagram) socialPlatformSet.add('instagram');
  if (blueprint?.modules?.whatsapp?.phoneNumber || blueprint?.profile?.whatsapp) socialPlatformSet.add('whatsapp');
  const socialCount = socialPlatformSet.size;

  const ITEMS = [
    {
      id: 'media' as const,
      title: `Instagram & Photos (${mediaCount})`,
      desc: 'Sync real IG posts, carousels & Reels or upload from device',
      icon: <Instagram className="w-4 h-4 text-pink-600" />,
      bg: 'bg-pink-50 border-pink-100',
    },
    {
      id: 'services' as const,
      title: `Services & Rates (${serviceCount})`,
      desc: 'Manage packages with Fixed, Starting From, or Custom Quote pricing',
      icon: <Scissors className="w-4 h-4 text-amber-600" />,
      bg: 'bg-amber-50 border-amber-100',
    },
    {
      id: 'whatsapp' as const,
      title: 'WhatsApp Enquiries',
      desc: 'Set your booking WhatsApp number & pre-filled message format',
      icon: <PhoneCall className="w-4 h-4 text-emerald-600" />,
      bg: 'bg-emerald-50 border-emerald-100',
    },
    {
      id: 'socials' as const,
      title: `Logo & Socials (${socialCount})`,
      desc: 'Upload your brand logo & add TikTok, IG, YouTube, X — AI auto-links them',
      icon: <Share2 className="w-4 h-4 text-indigo-600" />,
      bg: 'bg-indigo-50 border-indigo-100',
    },
    {
      id: 'profile' as const,
      title: 'Brand, Niche & Bio',
      desc: 'Update business name, vendor niche, city & currency',
      icon: <Store className="w-4 h-4 text-[#0D5771]" />,
      bg: 'bg-sky-50 border-sky-100',
    },
    {
      id: 'payments' as const,
      title: 'Custom Domain & Pro',
      desc: 'Connect your .com / .com.ng domain & remove platform badge',
      icon: <Globe className="w-4 h-4 text-[#0D5771]" />,
      bg: 'bg-slate-100 border-slate-200',
    },
  ];

  return (
    <div className="space-y-2.5 w-full max-w-full overflow-hidden">
      <div className="px-1 space-y-0.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 font-mono block">
          Business Content &amp; Setup
        </span>
        <p className="text-[11px] text-slate-500 leading-snug">
          Edit your real business data once—every website style updates automatically.
        </p>
      </div>

      {ITEMS.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => setActiveModuleModal(item.id)}
          className="w-full p-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 hover:border-[#0D5771]/50 text-left flex items-start gap-3 transition-all cursor-pointer shadow-2xs"
        >
          <div className={`p-2 rounded-xl border shrink-0 ${item.bg}`}>{item.icon}</div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[#0F172A]">{item.title}</p>
            <p className="text-[11px] text-slate-500 leading-snug mt-0.5">{item.desc}</p>
          </div>
        </button>
      ))}
    </div>
  );
}

export function LeftPanel() {
  const { leftPanelTab, setLeftPanelTab, service, setIsLeftPanelOpen } = useEditor();
  const [scrollToInsertTick, setScrollToInsertTick] = useState(0);

  React.useEffect(() => {
    const onOpenInsert = () => {
      setScrollToInsertTick((n) => n + 1);
    };
    window.addEventListener('cuzmify:open-insert-sections', onOpenInsert);
    return () => window.removeEventListener('cuzmify:open-insert-sections', onOpenInsert);
  }, []);

  return (
    <aside
      style={{ width: '296px', minWidth: '296px', maxWidth: '296px' }}
      className="shrink-0 bg-white border-r border-slate-200 flex flex-col overflow-hidden z-30"
      suppressHydrationWarning
    >
      <div className="px-3 pt-3 pb-2 border-b border-slate-200 bg-slate-50/60 shrink-0 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider font-mono flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-[#0D5771]" /> Studio Tools
          </span>
          <button
            type="button"
            onClick={() => setIsLeftPanelOpen(false)}
            className="w-6 h-6 rounded-md hover:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
            title="Collapse Sidebar"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-3 w-full gap-1 bg-slate-200/70 p-0.5 rounded-lg">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-tour={
                tab.id === 'add'
                  ? 'ai-trigger'
                  : tab.id === 'pages'
                    ? 'sections-trigger'
                    : 'business-setup'
              }
              onClick={() => setLeftPanelTab(tab.id)}
              className={`w-full flex items-center justify-center gap-1 py-1.5 rounded-md text-[11px] font-semibold transition-all truncate cursor-pointer ${
                leftPanelTab === tab.id
                  ? 'bg-white text-[#0D5771] shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.icon}
              <span className="truncate">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div
        className={
          leftPanelTab === 'add'
            ? 'flex-1 min-h-0 overflow-hidden p-2.5 flex flex-col'
            : 'flex-1 overflow-y-auto p-3 scrollbar-thin'
        }
      >
        {leftPanelTab === 'add' && <AddTab />}
        {leftPanelTab === 'pages' && (
          <SectionsTab service={service} scrollToInsertTick={scrollToInsertTick} />
        )}
        {leftPanelTab === 'modules' && <BusinessSetupTab />}
      </div>
    </aside>
  );
}
